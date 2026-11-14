// GET/PUT /api/profile — 用户身形与风格画像
import { json, requireUserId } from '../lib/auth';
import { getProfile, saveProfile } from '../lib/db';
import type { HandlerContext, UserProfile } from '../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;
  const profile = await getProfile(ctx.env, uid);
  return json({ profile });
}

export async function onRequestPut(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  let body: Partial<UserProfile>;
  try {
    body = (await ctx.request.json()) as Partial<UserProfile>;
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const saved = await saveProfile(ctx.env, uid, body);
  return json({ profile: saved });
}
