// ── 会话签名 / Cookie / 鉴权助手(Web Crypto,无第三方依赖)─────
import type { Env, HandlerContext } from './types';

const SESSION_COOKIE = 'wf_session';
const OAUTH_STATE_COOKIE = 'wf_oauth_state';
const SESSION_DAYS = 30;
const STATE_TTL_SECONDS = 600; // 授权码 10 分钟有效,state 同步过期

function secretOf(env: Env): string {
  return env.SESSION_SECRET || env.OAUTH_CLIENT_SECRET || 'weatherfit-dev-secret';
}

async function hmacHex(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ── Session Token: v1.<uid>.<exp>.<hmac> ────────────────────

export async function createSessionToken(userId: string, env: Env): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const payload = `v1.${userId}.${exp}`;
  const sig = await hmacHex(payload, secretOf(env));
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string, env: Env): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  const [, uid, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return null;
  const expect = await hmacHex(`v1.${uid}.${expStr}`, secretOf(env));
  // 恒定时间比较
  if (expect.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? uid : null;
}

// ── OAuth State: <state>.<exp>.<hmac> ───────────────────────

export async function createOAuthState(env: Env): Promise<{ state: string; cookie: string }> {
  const state = randomHex(16);
  const exp = Math.floor(Date.now() / 1000) + STATE_TTL_SECONDS;
  const payload = `${state}.${exp}`;
  const sig = await hmacHex(payload, secretOf(env));
  const cookieValue = `${payload}.${sig}`;
  return {
    state,
    cookie: `${OAUTH_STATE_COOKIE}=${cookieValue}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${STATE_TTL_SECONDS}`,
  };
}

export async function readOAuthState(request: Request, env: Env): Promise<string | null> {
  const raw = parseCookies(request)[OAUTH_STATE_COOKIE];
  if (!raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  const [state, expStr, sig] = parts;
  if (Number(expStr) * 1000 < Date.now()) return null;
  const expect = await hmacHex(`${state}.${expStr}`, secretOf(env));
  if (expect.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? state : null;
}

// ── Cookie / Request 助手 ────────────────────────────────────

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('Cookie') || '';
  const out: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > -1) out[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  return out;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function sessionCookieName(): string {
  return SESSION_COOKIE;
}

/** 从请求中解析会话,返回 userId 或 null(不抛错) */
export async function getUserId(request: Request, env: Env): Promise<string | null> {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  return verifySessionToken(token, env);
}

/** 保护端点:未登录返回 401 JSON */
export async function requireUserId(ctx: HandlerContext): Promise<string | Response> {
  const uid = await getUserId(ctx.request, ctx.env);
  if (!uid) {
    return json({ error: 'unauthorized', message: '请先登录' }, 401);
  }
  return uid;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export function redirect(location: string, headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 302, headers: { Location: location, ...headers } });
}

export function callbackUrl(request: Request): string {
  return `${new URL(request.url).origin}/api/auth/callback`;
}
