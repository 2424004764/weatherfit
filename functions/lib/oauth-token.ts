// ── OAuth Access Token 获取与自动刷新(带并发合并锁)────────────
import { clearUserOAuthTokens, getUserById, saveUserOAuthTokens } from './db';
import type { Env } from './types';

const REFRESH_BUFFER_MS = 5 * 60_000; // 过期前 5 分钟主动刷新
const inflightRefresh = new Map<string, Promise<string | null>>();

interface RefreshResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

/**
 * 获取用户当前可用的 OAuth access_token(用于调用主站统一 AI 网关)。
 * 若已过期且存在 refresh_token 则自动刷新并落库；不可用时返回 null。
 */
export async function getValidOAuthAccessToken(env: Env, userId: string): Promise<string | null> {
  const user = await getUserById(env, userId);
  if (!user) return null;

  const now = Date.now();
  if (
    user.oauth_access_token &&
    typeof user.oauth_token_expires_at === 'number' &&
    user.oauth_token_expires_at - now > REFRESH_BUFFER_MS
  ) {
    return user.oauth_access_token;
  }

  if (!user.oauth_refresh_token || !env.OAUTH_CLIENT_ID || !env.OAUTH_CLIENT_SECRET) {
    return null;
  }

  const existing = inflightRefresh.get(userId);
  if (existing) return existing;

  const task = refreshUserToken(env, userId, user.oauth_refresh_token, user.oauth_access_token ?? null).finally(() => {
    inflightRefresh.delete(userId);
  });
  inflightRefresh.set(userId, task);
  return task;
}

async function refreshUserToken(
  env: Env,
  userId: string,
  refreshToken: string,
  prevAccessToken: string | null
): Promise<string | null> {
  try {
    const resp = await fetch(env.OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: env.OAUTH_CLIENT_ID!,
        client_secret: env.OAUTH_CLIENT_SECRET!,
      }).toString(),
      signal: AbortSignal.timeout(15_000),
    });

    const data = (await resp.json().catch(() => ({}))) as RefreshResponse;
    if (resp.ok && data.access_token) {
      const expiresIn = typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 7200;
      const expiresAt = Date.now() + expiresIn * 1000;
      await saveUserOAuthTokens(env, userId, {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? null,
        expiresAt,
      });
      return data.access_token;
    }

    // 跨 Worker 实例并发刷新时,旧 refresh_token 可能已被另一实例轮换掉:重读一次 D1 兜底
    if (data.error === 'invalid_grant') {
      const latest = await getUserById(env, userId);
      if (
        latest?.oauth_access_token &&
        latest.oauth_access_token !== prevAccessToken &&
        typeof latest.oauth_token_expires_at === 'number' &&
        latest.oauth_token_expires_at > Date.now() + 30_000
      ) {
        return latest.oauth_access_token;
      }
      await clearUserOAuthTokens(env, userId);
    }

    console.error('oauth token refresh failed:', resp.status, data.error, data.error_description);
    return null;
  } catch (err) {
    console.error('oauth token refresh error:', err instanceof Error ? err.message : err);
    return null;
  }
}
