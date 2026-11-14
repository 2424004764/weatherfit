// GET /api/auth/logout — 清除本地会话 Cookie
import { clearedSessionCookie, redirect } from '../../lib/auth';
import type { HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const origin = new URL(ctx.request.url).origin;
  return redirect(origin, { 'Set-Cookie': clearedSessionCookie() });
}
