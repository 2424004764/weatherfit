// POST /api/ai/outfit — LLM 结构化穿搭推荐(洋葱穿搭法 + 黑名单强约束)
import { json, requireUserId } from '../../lib/auth';
import { getProfile } from '../../lib/db';
import { generatePlans } from '../../lib/llm';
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

  const profile = await getProfile(ctx.env, uid);
  const result = await generatePlans(
    ctx.env,
    {
      temperature,
      tempMax: body.tempMax != null ? Number(body.tempMax) : null,
      tempMin: body.tempMin != null ? Number(body.tempMin) : null,
      humidity: body.humidity != null ? Number(body.humidity) : null,
      windSpeed: body.windSpeed != null ? Number(body.windSpeed) : null,
      weatherDesc: (body.weatherDesc as string) ?? null,
      city: (body.city as string) ?? null,
      scene: (body.scene as string) ?? null,
      variationSeed: body.variationSeed != null ? Number(body.variationSeed) : null,
    },
    profile
  );

  return json({
    plans: result.plans,
    degraded: result.degraded,
    model: result.model ?? null,
    adjustedFeelsLike: result.adjustedFeelsLike,
    bandLabel: result.bandLabel,
    bandAdvice: result.bandAdvice,
  });
}
