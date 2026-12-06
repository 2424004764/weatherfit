// GET /api/auth/callback — OAuth 回调:校验 state → 换 token → 拉用户 → 建会话
import {
  callbackUrl,
  clearedSessionCookie,
  createSessionToken,
  parseCookies,
  readOAuthState,
  redirect,
  sessionCookie,
} from '../../lib/auth';
import { saveUserOAuthTokens, upsertUser } from '../../lib/db';
import type { Env, HandlerContext } from '../../lib/types';

interface TokenResponse {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface UserinfoResponse {
  sub?: string;
  id?: string | number;
  username?: string;
  email?: string;
  avatar?: string;
}

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const { env, request } = ctx;
  const url = new URL(request.url);
  const origin = url.origin;

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return redirect(`${origin}/?auth_error=${encodeURIComponent(oauthError)}`, {
      'Set-Cookie': clearedStateCookie(),
    });
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return redirect(`${origin}/?auth_error=missing_code`, { 'Set-Cookie': clearedStateCookie() });

  // 防 CSRF:state 必须与 HttpOnly Cookie 中签发的一致
  const expectedState = await readOAuthState(request, env);
  if (!expectedState || expectedState !== state) {
    return redirect(`${origin}/?auth_error=state_mismatch`, { 'Set-Cookie': clearedStateCookie() });
  }

  if (!env.OAUTH_CLIENT_ID || !env.OAUTH_CLIENT_SECRET) {
    return redirect(`${origin}/?auth_error=not_configured`, { 'Set-Cookie': clearedStateCookie() });
  }

  // 1) 授权码换 access_token
  const tokenResp = await fetch(env.OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: callbackUrl(request),
      client_id: env.OAUTH_CLIENT_ID,
      client_secret: env.OAUTH_CLIENT_SECRET,
    }).toString(),
    signal: AbortSignal.timeout(20_000),
  });
  const tokenData = (await tokenResp.json().catch(() => ({}))) as TokenResponse;
  if (!tokenResp.ok || !tokenData.access_token) {
    console.error('token exchange failed:', tokenData.error, tokenData.error_description);
    return redirect(`${origin}/?auth_error=${encodeURIComponent(tokenData.error || 'token_failed')}`, {
      'Set-Cookie': clearedStateCookie(),
    });
  }

  // 2) 拉取用户信息
  const userinfoResp = await fetch(env.OAUTH_USERINFO_URL, {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!userinfoResp.ok) {
    return redirect(`${origin}/?auth_error=userinfo_failed`, { 'Set-Cookie': clearedStateCookie() });
  }
  const userinfo = (await userinfoResp.json().catch(() => ({}))) as UserinfoResponse;
  const oauthId = String(userinfo.sub ?? userinfo.id ?? '');
  if (!oauthId) return redirect(`${origin}/?auth_error=no_sub`, { 'Set-Cookie': clearedStateCookie() });

  // 3) 本地建档 + 保存 OAuth 令牌(供后端代理调用主站统一 AI 网关) + 签发会话
  const user = await upsertUser(env, {
    oauthId,
    username: userinfo.username ?? null,
    avatar: userinfo.avatar ?? null,
    email: userinfo.email ?? null,
  });
  const expiresIn = typeof tokenData.expires_in === 'number' && tokenData.expires_in > 0 ? tokenData.expires_in : 7200;
  await saveUserOAuthTokens(env, user.id, {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token ?? null,
    expiresAt: Date.now() + expiresIn * 1000,
  });
  const sessionToken = await createSessionToken(user.id, env);

  return redirect(`${origin}/?welcome=1`, {
    'Set-Cookie': sessionCookie(sessionToken),
  });
}

function clearedStateCookie(): string {
  return `wf_oauth_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

// parseCookies 引用保持(供未来扩展使用)
void parseCookies;
