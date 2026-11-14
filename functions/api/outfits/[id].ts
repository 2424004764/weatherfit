// PATCH /api/outfits/:id  { isFavorite } — 收藏/取消收藏
// DELETE /api/outfits/:id — 删除一条穿搭记录
import { json, requireUserId } from '../../lib/auth';
import { deleteOutfit, setFavorite } from '../../lib/db';
import type { HandlerContext } from '../../lib/types';

export async function onRequestPatch(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;
  const id = ctx.params.id;
  if (!id) return json({ error: 'missing_id' }, 400);

  let body: { isFavorite?: boolean };
  try {
    body = (await ctx.request.json()) as { isFavorite?: boolean };
  } catch {
    return json({ error: 'bad_json' }, 400);
  }
  if (typeof body.isFavorite !== 'boolean') {
    return json({ error: 'bad_request', message: 'isFavorite 必须为布尔值' }, 400);
  }

  const ok = await setFavorite(ctx.env, uid, id, body.isFavorite);
  return ok ? json({ ok: true }) : json({ error: 'not_found' }, 404);
}

export async function onRequestDelete(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;
  const id = ctx.params.id;
  if (!id) return json({ error: 'missing_id' }, 400);

  const ok = await deleteOutfit(ctx.env, uid, id);
  return ok ? json({ ok: true }) : json({ error: 'not_found' }, 404);
}
