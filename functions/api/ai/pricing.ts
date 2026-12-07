// GET /api/ai/pricing — 代理主站公开定价接口,按场景返回当前价格(无鉴权,主站改价自动生效)
import { json } from '../../lib/auth';
import type { HandlerContext } from '../../lib/types';

export interface ScenePrice {
  group_key: string;
  app_key: string;
  scene_key: string;
  name: string;
  available: boolean;
  billing_mode: 'free' | 'per_call' | 'per_token';
  price_per_call?: number;
  input_price_per_m?: number;
  output_price_per_m?: number;
  display_price: string;
}

export async function onRequestGet(ctx: HandlerContext): Promise<Response> {
  const llmGroup = ctx.env.AI_GATEWAY_LLM_GROUP?.trim() || 'weatherfit:outfit';
  const imageGroup = ctx.env.AI_GATEWAY_IMAGE_GROUP?.trim() || 'weatherfit:image';
  const appKey = llmGroup.split(':')[0] || 'weatherfit';

  try {
    const resp = await fetch(
      `https://tool.fologde.com/api/ai-gateway/pricing?app=${encodeURIComponent(appKey)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!resp.ok) {
      return json({ ok: false, outfit: null, image: null }, 200);
    }
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      unit?: string;
      items?: ScenePrice[];
    };
    const items = Array.isArray(data.items) ? data.items : [];
    const outfit = items.find((x) => x.group_key === llmGroup) ?? null;
    const image = items.find((x) => x.group_key === imageGroup) ?? null;
    return json({ ok: true, unit: data.unit ?? null, outfit, image });
  } catch {
    return json({ ok: false, outfit: null, image: null }, 200);
  }
}
