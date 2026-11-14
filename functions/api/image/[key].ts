// GET /api/image/:key — 从 R2 提供生成的穿搭大片(长缓存)
import type { HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const key = ctx.params.key;
  if (!key || key.length > 200) return new Response('Not found', { status: 404 });

  const obj = await ctx.env.IMAGES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  const ct = obj.httpMetadata?.contentType || 'image/png';
  headers.set('Content-Type', ct);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);

  return new Response(obj.body, { status: 200, headers });
}
