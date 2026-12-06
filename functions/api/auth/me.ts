// GET /api/auth/me — 当前用户与画像(含主站积分余额,未登录返回 401)
import { getUserId, json } from '../../lib/auth';
import { getProfile, getUserById } from '../../lib/db';
import { getValidOAuthAccessToken } from '../../lib/oauth-token';
import type { HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const { env, request } = ctx;
  const uid = await getUserId(request, env);
  if (!uid) return json({ error: 'unauthorized' }, 401);

  const [user, profile, accessToken] = await Promise.all([
    getUserById(env, uid),
    getProfile(env, uid),
    getValidOAuthAccessToken(env, uid),
  ]);
  if (!user) return json({ error: 'unauthorized' }, 401);

  let credits: number | null = null;
  if (accessToken && env.OAUTH_USERINFO_URL) {
    try {
      const resp = await fetch(env.OAUTH_USERINFO_URL, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(4000),
      });
      if (resp.ok) {
        const info = (await resp.json().catch(() => ({}))) as {
          credits?: number | { balance?: number | string } | null;
        };
        const raw =
          typeof info.credits === 'object' && info.credits !== null
            ? info.credits.balance
            : info.credits;
        if (typeof raw === 'number' && Number.isFinite(raw)) {
          credits = raw;
        } else if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) {
          credits = Number(raw);
        }
      }
    } catch {
      /* 主站 userinfo 超时不影响登录态 */
    }
  }

  return json({
    user: {
      id: user.id,
      username: user.username || '时尚旅人',
      avatarUrl: user.avatar_url,
      email: user.email,
      credits,
    },
    profile,
  });
}
