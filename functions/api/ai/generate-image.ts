// POST /api/ai/generate-image — 文生图并落盘 R2
// body: { prompt: string, ratio?: string }
import { json, requireUserId } from '../../lib/auth';
import { generateAndStoreImage, imageAiConfigured } from '../../lib/image';
import type { HandlerContext } from '../../lib/types';

export async function onRequestPost(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  if (!imageAiConfigured(ctx.env)) {
    return json(
      {
        degraded: true,
        error: 'image_ai_not_configured',
        message: '文生图未配置:请设置 IMAGE_AI_BASE_URL / IMAGE_AI_API_KEY / IMAGE_AI_MODEL',
      },
      503
    );
  }

  let body: { prompt?: string; ratio?: string };
  try {
    body = (await ctx.request.json()) as { prompt?: string; ratio?: string };
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const prompt = (body.prompt ?? '').trim();
  if (prompt.length < 8) {
    return json({ error: 'bad_request', message: 'prompt 过短' }, 400);
  }
  const ratio = body.ratio && /^\d{1,2}:\d{1,2}$/.test(body.ratio) ? body.ratio : '3:4';

  try {
    const result = await generateAndStoreImage(ctx.env, uid, prompt.slice(0, 1500), ratio);
    return json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('generate-image failed:', msg);
    const timedOut = /timeout|abort/i.test(msg) || err instanceof DOMException;
    const rateLimited = /429|1015/.test(msg);
    return json(
      {
        degraded: true,
        error: 'image_generation_failed',
        retryable: timedOut || rateLimited, // 前端可自动排队重试(换出口 IP)
        message: timedOut
          ? '生图超时,可稍后重试'
          : rateLimited
            ? '生图服务限流中(上游 IP 频控),已优雅降级 — 请稍后再试'
            : '生图服务暂时不可用,已优雅降级为图示卡片',
        detail: msg.slice(0, 300), // 运维排障:上游真实错误(不含密钥)
      },
      502
    );
  }
}
