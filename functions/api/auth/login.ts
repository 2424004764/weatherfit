// GET /api/auth/login — 发起 OAuth 授权码登录
import { callbackUrl, createOAuthState, json, redirect } from '../../lib/auth';
import type { Env, HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const { env, request } = ctx;
  if (!env.OAUTH_CLIENT_ID || !env.OAUTH_CLIENT_SECRET) {
    return json(
      {
        error: 'oauth_not_configured',
        message:
          'OAuth 尚未配置:请在 tool.fologde.com 管理后台创建 OAuth 应用,回调地址填 <站点域名>/api/auth/callback,然后运行 wrangler pages secret put OAUTH_CLIENT_ID / OAUTH_CLIENT_SECRET。',
      },
      500
    );
  }

  const { state, cookie } = await createOAuthState(env);
  const params = new URLSearchParams({
    client_id: env.OAUTH_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    state,
    scope: 'profile ai',
  });
  return redirect(`${env.OAUTH_AUTHORIZE_URL}?${params.toString()}`, { 'Set-Cookie': cookie });
}
