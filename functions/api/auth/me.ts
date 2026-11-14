// GET /api/auth/me — 当前用户与画像(未登录返回 401)
import { getUserId, json } from '../../lib/auth';
import { getProfile, getUserById } from '../../lib/db';
import type { Env, HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const { env, request } = ctx;
  const uid = await getUserId(request, env);
  if (!uid) return json({ error: 'unauthorized' }, 401);

  const [user, profile] = await Promise.all([getUserById(env, uid), getProfile(env, uid)]);
  if (!user) return json({ error: 'unauthorized' }, 401);

  return json({
    user: {
      id: user.id,
      username: user.username || '时尚旅人',
      avatarUrl: user.avatar_url,
      email: user.email,
    },
    profile,
  });
}
