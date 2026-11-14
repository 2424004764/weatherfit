// ── 上游 fetch 重试:针对 Cloudflare 边缘 IP 频控(429/1015)与 5xx ──
// Workers 出口 IP 为共享池,每次请求可能命中不同 IP;
// 对 429/5xx 做指数退避重试 = 换 IP 重试,显著提高通过率。

export interface RetryOptions {
  attempts?: number; // 总尝试次数(含首次)
  baseDelayMs?: number; // 首次重试前的基础等待
  timeoutMs?: number; // 单次尝试超时
  retryOn?: (status: number) => boolean;
}

const defaultRetryOn = (status: number) => status === 429 || status === 403 || status >= 500;

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: RetryOptions = {}
): Promise<Response> {
  const attempts = options.attempts ?? 3;
  const baseDelay = options.baseDelayMs ?? 1500;
  const timeoutMs = options.timeoutMs ?? 110_000;
  const retryOn = options.retryOn ?? defaultRetryOn;

  let lastError: Error = new Error('fetch failed without attempts');

  for (let i = 0; i < attempts; i++) {
    if (i > 0) {
      // 指数退避 + 抖动:~1.5s, ~4s, ~9s ...
      const delay = baseDelay * Math.pow(2.4, i - 1) + Math.random() * 900;
      await new Promise((r) => setTimeout(r, delay));
    }
    try {
      const resp = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (retryOn(resp.status) && i < attempts - 1) {
        const body = await resp.text().catch(() => '');
        lastError = new Error(`HTTP_${resp.status}: ${body.slice(0, 200)}`);
        continue;
      }
      return resp;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (/timeout|abort/i.test(lastError.message) && i < attempts - 1) continue;
      throw lastError; // 超时类错误不重试(生图昂贵,重试浪费额度)
    }
  }
  throw lastError;
}
