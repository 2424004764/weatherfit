// POST /api/ai/generate-image — 从后端 D1 读取今日方案的 imagePrompt,走主站 AI 网关生图并落盘 R2
// body: { city: string, planIndex: number, ratio?: string }
import { json, requireUserId } from '../../lib/auth';
import {
  clearUserOAuthTokens,
  getDailyCityOutfit,
  normalizeCityName,
  todayKey,
  updateDailyCityPlanImage,
} from '../../lib/db';
import { generateAndStoreImage } from '../../lib/image';
import { InsufficientCreditsError, OAuthReauthError } from '../../lib/llm';
import { getValidOAuthAccessToken } from '../../lib/oauth-token';
import { verifyTurnstile } from '../../lib/turnstile';
import type { HandlerContext } from '../../lib/types';

export async function onRequestPost(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  let body: { city?: string; planIndex?: number; ratio?: string; turnstileToken?: string };
  try {
    body = (await ctx.request.json()) as { city?: string; planIndex?: number; ratio?: string; turnstileToken?: string };
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  // 强制校验一次性 Turnstile token(防 curl 重放与脚本刷量)
  const turnstileErr = await verifyTurnstile(ctx, body.turnstileToken, 'generate_image');
  if (turnstileErr) return turnstileErr;

  const city = normalizeCityName(body.city || '模拟温度');
  const planIndex = Number(body.planIndex);
  if (!Number.isInteger(planIndex) || planIndex < 0 || planIndex > 5) {
    return json({ error: 'bad_request', message: '无效的方案索引' }, 400);
  }
  const ratio = body.ratio && /^\d{1,2}:\d{1,2}$/.test(body.ratio) ? body.ratio : '3:4';

  // 严格从后端 D1 读取 LLM 生成的 imagePrompt,不信任前端提交的自由文本
  const dayKey = todayKey();
  const row = await getDailyCityOutfit(ctx.env, uid, city, dayKey);
  let prompt = '';
  if (row) {
    try {
      const plans = JSON.parse(row.plans_json) as { imagePrompt?: string }[];
      prompt = String(plans?.[planIndex]?.imagePrompt ?? '').trim();
    } catch {
      prompt = '';
    }
  }
  if (prompt.length < 8) {
    return json(
      { error: 'plan_not_found', message: '未找到今日该城市的穿搭方案，请先生成穿搭' },
      404
    );
  }

  const oauthAccessToken = await getValidOAuthAccessToken(ctx.env, uid);
  if (!oauthAccessToken) {
    return json(
      {
        error: 'reauth_required',
        message: '请重新登录以授权主站 AI 生图能力',
      },
      401
    );
  }

  try {
    const result = await generateAndStoreImage(ctx.env, uid, prompt.slice(0, 1500), oauthAccessToken, ratio);
    // 生图成功后直接由后端写回今日该城市记录
    await updateDailyCityPlanImage(ctx.env, uid, city, planIndex, result.imageUrl, dayKey);
    return json(result);
  } catch (err) {
    if (err instanceof OAuthReauthError) {
      await clearUserOAuthTokens(ctx.env, uid);
      return json({ error: 'reauth_required', message: err.message }, 401);
    }
    if (err instanceof InsufficientCreditsError) {
      return json({ error: 'insufficient_credits', message: err.message }, 402);
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error('generate-image failed:', msg);
    const timedOut = /timeout|abort/i.test(msg) || err instanceof DOMException;
    const rateLimited = /429|1015/.test(msg);
    return json(
      {
        error: 'image_generation_failed',
        retryable: timedOut || rateLimited,
        message: timedOut
          ? '生图超时，可稍后重试'
          : rateLimited
            ? '生图服务限流中，请稍后再试'
            : '生图失败，请稍后重试',
        detail: msg.slice(0, 300),
      },
      502
    );
  }
}
