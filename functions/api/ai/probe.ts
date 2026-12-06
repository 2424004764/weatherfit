// GET /api/ai/probe — 探测主站统一 AI 网关配置与当前用户 OAuth 授权状态
import { json, requireUserId } from '../../lib/auth';
import { getValidOAuthAccessToken } from '../../lib/oauth-token';
import type { HandlerContext } from '../../lib/types';

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const uid = await requireUserId(ctx);
  if (typeof uid !== 'string') return uid;

  const token = await getValidOAuthAccessToken(ctx.env, uid);
  return json({
    ok: Boolean(token),
    hasOAuthToken: Boolean(token),
    gatewayBaseUrl: ctx.env.AI_GATEWAY_BASE_URL || 'https://tool.fologde.com/api/ai-gateway/v1',
    gatewayNativeUrl: ctx.env.AI_GATEWAY_NATIVE_URL || 'https://tool.fologde.com/api/ai-gateway',
    llmGroup: ctx.env.AI_GATEWAY_LLM_GROUP || 'weatherfit:outfit',
    imageGroup: ctx.env.AI_GATEWAY_IMAGE_GROUP || 'weatherfit:image',
  });
}
