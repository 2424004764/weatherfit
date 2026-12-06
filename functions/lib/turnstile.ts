// ── Cloudflare Turnstile 服务端 Siteverify 校验 ───────────────
import { json } from './auth';
import type { HandlerContext } from './types';

interface SiteverifyResponse {
  success?: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
}

/**
 * 校验一次性 Turnstile token。通过返回 null，失败返回 403 Response(fail-closed)。
 */
export async function verifyTurnstile(
  ctx: HandlerContext,
  token: unknown,
  expectedAction: 'outfit' | 'generate_image'
): Promise<Response | null> {
  const secret = ctx.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    // 仅在本地未配置密钥时放行;线上已配置 TURNSTILE_SECRET_KEY 必检
    return null;
  }

  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) {
    return json({ error: 'turnstile_required', message: '安全校验缺失，请刷新页面重试' }, 403);
  }

  const reqHost = new URL(ctx.request.url).hostname;
  const remoteip = ctx.request.headers.get('CF-Connecting-IP') || '';

  const form = new URLSearchParams({
    secret,
    response: token,
  });
  if (remoteip) form.set('remoteip', remoteip);

  let result: SiteverifyResponse;
  try {
    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) throw new Error(`siteverify HTTP ${resp.status}`);
    result = (await resp.json()) as SiteverifyResponse;
  } catch (err) {
    console.error('turnstile siteverify error:', err instanceof Error ? err.message : err);
    return json({ error: 'turnstile_error', message: '安全校验服务暂时不可用，请稍后重试' }, 403);
  }

  if (!result.success) {
    console.warn('turnstile rejected:', result['error-codes']);
    return json({ error: 'turnstile_failed', message: '安全校验未通过或请求已过期，请重新操作' }, 403);
  }

  if (result.action && result.action !== expectedAction) {
    console.warn('turnstile action mismatch:', result.action, 'expected:', expectedAction);
    return json({ error: 'turnstile_failed', message: '安全校验不匹配，请重新操作' }, 403);
  }

  if (result.hostname && result.hostname !== reqHost) {
    console.warn('turnstile hostname mismatch:', result.hostname, 'expected:', reqHost);
    return json({ error: 'turnstile_failed', message: '安全校验域名不匹配' }, 403);
  }

  return null;
}
