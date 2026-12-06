// ── Cloudflare Turnstile 前端无感一次性令牌获取 ───────────────
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGigZqE5_DSZTV1S';

interface TurnstileAPI {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action?: string;
      appearance?: 'always' | 'execute' | 'interaction-only';
      callback?: (token: string) => void;
      'error-callback'?: (code?: string) => void;
      'expired-callback'?: () => void;
    }
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileAPI;
  }
}

function waitForTurnstile(timeoutMs = 10_000): Promise<TurnstileAPI> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      if (window.turnstile) {
        window.clearInterval(timer);
        resolve(window.turnstile);
      } else if (Date.now() - start > timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('安全校验组件加载超时，请刷新页面重试'));
      }
    }, 100);
  });
}

/**
 * 每次调用生成一个新的、一次性的 Turnstile token(无感不可见模式)。
 */
export async function getTurnstileToken(action: 'outfit' | 'generate_image'): Promise<string> {
  const api = await waitForTurnstile();
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-9999px';
  host.style.top = '0';
  host.style.width = '1px';
  host.style.height = '1px';
  host.style.overflow = 'hidden';
  document.body.appendChild(host);

  return new Promise<string>((resolve, reject) => {
    let widgetId: string | null = null;
    let settled = false;

    const cleanup = () => {
      if (widgetId) {
        try {
          api.remove(widgetId);
        } catch {
          /* ignore */
        }
      }
      host.remove();
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('安全校验超时，请重试'));
    }, 15_000);

    try {
      widgetId = api.render(host, {
        sitekey: SITE_KEY,
        action,
        callback: (token: string) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          cleanup();
          resolve(token);
        },
        'error-callback': (code?: string) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          cleanup();
          reject(new Error(`安全校验失败${code ? `(${code})` : ''}，请重试`));
        },
        'expired-callback': () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          cleanup();
          reject(new Error('安全校验已过期，请重试'));
        },
      });
    } catch (err) {
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(err instanceof Error ? err : new Error('安全校验初始化失败'));
    }
  });
}
