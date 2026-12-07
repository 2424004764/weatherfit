// ── 文生图:统一走主站 AI 网关(原生 image_gen 端点)并落盘 R2 ──
import { fetchWithRetry } from './httpretry';
import { InsufficientCreditsError, OAuthReauthError } from './llm';
import type { Env } from './types';

const DEFAULT_GATEWAY_NATIVE_URL = 'https://tool.fologde.com/api/ai-gateway';
const DEFAULT_GATEWAY_IMAGE_GROUP = 'weatherfit:image';

const QUALITY_TAIL =
  'Editorial fashion magazine aesthetic, shot on 85mm lens, soft natural light, clean composition, photorealistic, ultra detailed fabric texture, vertical portrait orientation, no text, no watermark, no logo.';

export interface ImageResult {
  imageUrl: string;
  key: string;
  revisedPrompt?: string | null;
}

function extFromContentType(ct: string | null): string {
  if (!ct) return 'png';
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
  if (ct.includes('webp')) return 'webp';
  return 'png';
}

function sizeForRatio(ratio: string): string {
  switch (ratio) {
    case '1:1':
      return '1024x1024';
    case '16:9':
      return '1280x720';
    case '9:16':
      return '720x1280';
    case '3:4':
    default:
      return '768x1024';
  }
}

export async function generateAndStoreImage(
  env: Env,
  userId: string,
  prompt: string,
  oauthAccessToken: string,
  ratio = '3:4'
): Promise<ImageResult> {
  const url = env.AI_GATEWAY_NATIVE_URL?.trim() || DEFAULT_GATEWAY_NATIVE_URL;
  const group = env.AI_GATEWAY_IMAGE_GROUP?.trim() || DEFAULT_GATEWAY_IMAGE_GROUP;

  const resp = await fetchWithRetry(
    url,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${oauthAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        capability: 'image_gen',
        group,
        payload: {
          prompt: `${prompt.trim()} ${QUALITY_TAIL}`,
          size: sizeForRatio(ratio),
          ratio,
        },
        timeout_ms: 60_000,
      }),
    },
    { attempts: 2, baseDelayMs: 1600, timeoutMs: 65_000 }
  );

  if (resp.status === 401 || resp.status === 403) {
    const bodyText = (await resp.text().catch(() => '')).slice(0, 200);
    throw new OAuthReauthError(`AI 网关生图鉴权失败(${resp.status})，请重新登录授权${bodyText ? `: ${bodyText}` : ''}`);
  }
  if (resp.status === 402) {
    throw new InsufficientCreditsError('积分余额不足，请前往主站（tool.fologde.com）获取或充值积分');
  }

  if (!resp.ok) {
    const body = await resp.text();
    throw Object.assign(new Error(`IMAGE_GATEWAY_HTTP_${resp.status}: ${body.slice(0, 240)}`), {
      code: 'IMAGE_API_ERROR',
    });
  }

  const resJson = (await resp.json()) as {
    ok?: boolean;
    error?: string;
    message?: string;
    data?: { image_url?: string | null; b64_json?: string | null; revised_prompt?: string | null };
  };

  if (resJson.ok === false) {
    throw Object.assign(new Error(`IMAGE_GATEWAY_ERR: ${resJson.message || resJson.error || 'unknown'}`), {
      code: 'IMAGE_API_ERROR',
    });
  }

  const imageUrlOrData = resJson.data?.image_url ?? null;
  const b64Json = resJson.data?.b64_json ?? null;

  let bytes: Uint8Array;
  let contentType = 'image/png';

  if (imageUrlOrData && imageUrlOrData.startsWith('data:image/')) {
    const m = imageUrlOrData.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
    if (m) contentType = m[1];
    bytes = base64ToBytes(imageUrlOrData);
  } else if (imageUrlOrData) {
    const imgResp = await fetchWithRetry(
      imageUrlOrData,
      { signal: undefined },
      { attempts: 2, baseDelayMs: 1200, timeoutMs: 60_000, retryOn: (s) => s === 429 || s >= 500 }
    );
    if (!imgResp.ok) throw Object.assign(new Error(`IMAGE_FETCH_HTTP_${imgResp.status}`), { code: 'IMAGE_FETCH_ERROR' });
    contentType = imgResp.headers.get('Content-Type') || 'image/png';
    bytes = new Uint8Array(await imgResp.arrayBuffer());
  } else if (b64Json) {
    bytes = base64ToBytes(b64Json);
  } else {
    throw Object.assign(new Error('IMAGE_GATEWAY_NO_CONTENT'), { code: 'IMAGE_API_ERROR' });
  }

  if (bytes.byteLength < 1024) {
    throw Object.assign(new Error('IMAGE_TOO_SMALL'), { code: 'IMAGE_API_ERROR' });
  }

  const ext = extFromContentType(contentType);
  const key = `wf_${userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await env.IMAGES.put(key, bytes, {
    httpMetadata: { contentType: contentType.startsWith('image/') ? contentType : `image/${ext}` },
  });

  return { imageUrl: `/api/image/${key}`, key, revisedPrompt: resJson.data?.revised_prompt ?? null };
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
