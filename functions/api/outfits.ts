// GET /api/outfits?favorite=1 — 穿搭历史/收藏列表
// POST /api/outfits — 收藏(保存)一套穿搭
import { json, requireUserId } from '../lib/auth';
import { insertOutfit, listOutfits } from '../lib/db';
import type { HandlerContext, Layers } from '../lib/types';

function rowToDto(r: Record<string, unknown>) {
  let layers: Layers | null = null;
  try {
    layers = JSON.parse(String(r.layers_json ?? '{}'));
  } catch {
    layers = null;
  }
  return {
    id: r.id,
    cityName: r.city_name,
    temperature: r.temperature,
    tempMax: r.temp_max,
    tempMin: r.temp_min,
    weatherDesc: r.weather_desc,
    styleScene: r.style_scene,
    title: r.title,
    layers,
    tips: r.tips,
    imagePrompt: r.image_prompt,
    imageUrl: r.image_url,
    isFavorite: Number(r.is_favorite) === 1,
    createdAt: r.created_at,
  };
}

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  const favoriteOnly = new URL(ctx.request.url).searchParams.get('favorite') === '1';
  const rows = await listOutfits(ctx.env, uid, favoriteOnly);
  return json({ outfits: rows.map((r) => rowToDto(r as unknown as Record<string, unknown>)) });
}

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
  const title = String(body.title ?? '').trim();
  if (!Number.isFinite(temperature) || !title) {
    return json({ error: 'bad_request', message: 'temperature 与 title 必填' }, 400);
  }

  const row = await insertOutfit(ctx.env, uid, {
    cityName: (body.cityName as string) ?? null,
    temperature,
    tempMax: body.tempMax != null ? Number(body.tempMax) : null,
    tempMin: body.tempMin != null ? Number(body.tempMin) : null,
    weatherDesc: (body.weatherDesc as string) ?? null,
    styleScene: (body.styleScene as string) ?? null,
    title,
    layers: body.layers ?? {},
    tips: (body.tips as string) ?? null,
    imagePrompt: (body.imagePrompt as string) ?? null,
    imageUrl: (body.imageUrl as string) ?? null,
    isFavorite: true, // 保存即收藏进衣橱灵感库
  });

  return json({ outfit: rowToDto(row as unknown as Record<string, unknown>) }, 201);
}
