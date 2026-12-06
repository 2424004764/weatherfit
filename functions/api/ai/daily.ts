// GET /api/ai/daily?city=深圳 — 获取今日该城市已保存的穿搭方案(及今日城市列表)
// PATCH /api/ai/daily — 将生图结果写回今日该城市记录
import { json, requireUserId } from '../../lib/auth';
import {
  getDailyCityOutfit,
  listTodayCityOutfits,
  normalizeCityName,
  todayKey,
  updateDailyCityPlanImage,
  type DailyCityOutfitRow,
} from '../../lib/db';
import type { HandlerContext } from '../../lib/types';

function serializeRow(row: DailyCityOutfitRow) {
  let plans: unknown[] = [];
  let meta: Record<string, unknown> = {};
  try {
    plans = JSON.parse(row.plans_json);
  } catch {
    plans = [];
  }
  try {
    meta = JSON.parse(row.meta_json);
  } catch {
    meta = {};
  }
  return {
    id: row.id,
    dayKey: row.day_key,
    city: row.city_name,
    temperature: row.temperature,
    weatherDesc: row.weather_desc,
    scene: row.scene,
    plans,
    degraded: Boolean(meta.degraded),
    model: (meta.model as string | null) ?? null,
    adjustedFeelsLike: Number(meta.adjustedFeelsLike ?? row.temperature),
    bandLabel: String(meta.bandLabel ?? ''),
    bandAdvice: String(meta.bandAdvice ?? ''),
    updatedAt: row.updated_at,
  };
}

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  const dayKey = todayKey();
  const cityParam = new URL(ctx.request.url).searchParams.get('city');
  const rows = await listTodayCityOutfits(ctx.env, uid, dayKey);

  let current = null;
  if (cityParam && cityParam.trim()) {
    const norm = normalizeCityName(cityParam);
    const hit = rows.find((r) => r.city_name === norm) ?? (await getDailyCityOutfit(ctx.env, uid, norm, dayKey));
    if (hit) current = serializeRow(hit);
  }

  return json({
    dayKey,
    cities: rows.map((r) => ({
      city: r.city_name,
      temperature: r.temperature,
      weatherDesc: r.weather_desc,
      updatedAt: r.updated_at,
    })),
    current,
  });
}

export async function onRequestPatch(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  let body: { city?: string; planIndex?: number; imageUrl?: string };
  try {
    body = (await ctx.request.json()) as { city?: string; planIndex?: number; imageUrl?: string };
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const city = (body.city ?? '').trim();
  const planIndex = Number(body.planIndex);
  const imageUrl = (body.imageUrl ?? '').trim();
  if (!city || !Number.isInteger(planIndex) || planIndex < 0 || planIndex > 5 || !imageUrl) {
    return json({ error: 'bad_request' }, 400);
  }

  const ok = await updateDailyCityPlanImage(ctx.env, uid, city, planIndex, imageUrl);
  return json({ ok });
}
