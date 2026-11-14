// GET /api/ai/probe — 从 Workers 环境探测上游连通性(轻量 GET,不消耗生图额度)
import { json, requireUserId } from '../../lib/auth';
import { apiBase, imageAiConfigured } from '../../lib/image';
import type { Env, HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  // ?dl= 诊断:从 Workers 拉取 outputs 域图片(仅允许 agnes-ai.space 域)
  const dl = new URL(ctx.request.url).searchParams.get('dl');
  if (dl && /^https:\/\/[\w.-]*agnes-ai\.space\//.test(dl)) {
    const t = Date.now();
    try {
      const r = await fetch(dl, { signal: AbortSignal.timeout(30_000) });
      const buf = await r.arrayBuffer();
      return json({ dl: true, status: r.status, ms: Date.now() - t, bytes: buf.byteLength, ct: r.headers.get('content-type') });
    } catch (err) {
      return json({ dl: true, status: 0, ms: Date.now() - t, error: String(err).slice(0, 160) });
    }
  }

  const env = ctx.env;
  if (!imageAiConfigured(env)) return json({ error: 'not_configured' }, 503);

  const target = `${apiBase(env.IMAGE_AI_BASE_URL!)}/models`;
  const t0 = Date.now();
  try {
    const resp = await fetch(target, {
      headers: { Authorization: `Bearer ${env.IMAGE_AI_API_KEY!.trim()}` },
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await resp.text()).slice(0, 120).replace(/\s+/g, ' ');
    return json({
      status: resp.status,
      ms: Date.now() - t0,
      banned: resp.status === 403 || /1015/i.test(body),
      snippet: body,
      target: new URL(target).host + '/models',
    });
  } catch (err) {
    return json({ status: 0, ms: Date.now() - t0, error: String(err).slice(0, 160) });
  }
}
