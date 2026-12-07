// POST /api/ai/outfit — LLM 结构化穿搭推荐(洋葱穿搭法 + 黑名单强约束)
import { json, requireUserId } from '../../lib/auth';
import {
  clearUserOAuthTokens,
  getDailyCityOutfit,
  getProfile,
  normalizeCityName,
  todayKey,
  upsertDailyCityOutfit,
} from '../../lib/db';
import { generatePlans, InsufficientCreditsError, OAuthReauthError } from '../../lib/llm';
import { getValidOAuthAccessToken } from '../../lib/oauth-token';
import { verifyTurnstile } from '../../lib/turnstile';
import type { HandlerContext } from '../../lib/types';

export async function onRequestPost(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  let body: Record<string, unknown>;
  try {
    body = (await ctx.request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const temperature = Number(body.temperature);
  if (!Number.isFinite(temperature) || temperature < -60 || temperature > 60) {
    return json({ error: 'bad_request', message: 'temperature 需为 -60 ~ 60 之间的数值' }, 400);
  }

  const cityRaw = typeof body.city === 'string' ? body.city.trim() : '';
  const force = body.force === true;
  const dayKey = todayKey();

  // 非强制重生成且有城市名 → 优先命中今日该城市缓存(避免重复消耗 AI)
  if (!force && cityRaw) {
    const cached = await getDailyCityOutfit(ctx.env, uid, cityRaw, dayKey);
    if (cached) {
      try {
        const cachedPlans = JSON.parse(cached.plans_json);
        const cachedMeta = JSON.parse(cached.meta_json);
        if (Array.isArray(cachedPlans) && cachedPlans.length > 0) {
          return json({
            plans: cachedPlans,
            degraded: Boolean(cachedMeta.degraded),
            model: cachedMeta.model ?? null,
            adjustedFeelsLike: cachedMeta.adjustedFeelsLike ?? cached.temperature,
            bandLabel: cachedMeta.bandLabel ?? '',
            bandAdvice: cachedMeta.bandAdvice ?? '',
            cached: true,
            dayKey,
            city: cached.city_name,
          });
        }
      } catch {
        /* 缓存损坏则继续重新生成 */
      }
    }
  }

  // 真正调用主站 LLM 前强制校验一次性 Turnstile token(防 curl 重放与脚本刷量)
  const turnstileErr = await verifyTurnstile(ctx, body.turnstileToken, 'outfit');
  if (turnstileErr) return turnstileErr;

  const profile = await getProfile(ctx.env, uid);

  const oauthAccessToken = await getValidOAuthAccessToken(ctx.env, uid);
  if (!oauthAccessToken) {
    return json(
      {
        error: 'reauth_required',
        message: '请重新登录以授权主站 AI 穿搭能力',
      },
      401
    );
  }

  let result;
  try {
    result = await generatePlans(
      ctx.env,
      {
        temperature,
        tempMax: body.tempMax != null ? Number(body.tempMax) : null,
        tempMin: body.tempMin != null ? Number(body.tempMin) : null,
        humidity: body.humidity != null ? Number(body.humidity) : null,
        windSpeed: body.windSpeed != null ? Number(body.windSpeed) : null,
        weatherDesc: (body.weatherDesc as string) ?? null,
        city: cityRaw || null,
        scene: (body.scene as string) ?? null,
        variationSeed: body.variationSeed != null ? Number(body.variationSeed) : null,
      },
      profile,
      oauthAccessToken
    );
  } catch (err) {
    if (err instanceof OAuthReauthError) {
      await clearUserOAuthTokens(ctx.env, uid);
      return json({ error: 'reauth_required', message: err.message }, 401);
    }
    if (err instanceof InsufficientCreditsError) {
      return json({ error: 'insufficient_credits', message: err.message }, 402);
    }
    const detail = err instanceof Error ? err.message : String(err);
    console.error('generatePlans failed:', detail);
    return json(
      {
        error: 'llm_failed',
        message: 'AI 穿搭生成失败，请稍后重试',
        detail: detail.slice(0, 300),
      },
      502
    );
  }

  // 按当日城市保存(同一天同一城市覆盖为最新一条,不同城市各自保留一条;无城市名按"模拟温度"保存)
  const savedCity = normalizeCityName(cityRaw || '模拟温度');
  await upsertDailyCityOutfit(ctx.env, uid, {
    cityName: savedCity,
    temperature,
    weatherDesc: (body.weatherDesc as string) ?? null,
    scene: (body.scene as string) ?? null,
    plans: result.plans,
    meta: {
      degraded: result.degraded,
      model: result.model ?? null,
      adjustedFeelsLike: result.adjustedFeelsLike,
      bandLabel: result.bandLabel,
      bandAdvice: result.bandAdvice,
    },
    dayKey,
  });

  return json({
    plans: result.plans,
    degraded: result.degraded,
    model: result.model ?? null,
    adjustedFeelsLike: result.adjustedFeelsLike,
    bandLabel: result.bandLabel,
    bandAdvice: result.bandAdvice,
    cached: false,
    dayKey,
    city: savedCity,
  });
}
