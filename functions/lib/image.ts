// ── 文生图:调用生图 API 并落盘 R2 ────────────────────────────
import { fetchWithRetry } from './httpretry';
import type { Env } from './types';

const QUALITY_TAIL =
  'Editorial fashion magazine aesthetic, shot on 85mm lens, soft natural light, clean composition, photorealistic, ultra detailed fabric texture, vertical portrait orientation, no text, no watermark, no logo.';

export interface ImageResult {
  imageUrl: string;
  key: string;
  revisedPrompt?: string | null;
}

export function imageAiConfigured(env: Env): boolean {
  return Boolean(env.IMAGE_AI_BASE_URL?.trim() && env.IMAGE_AI_API_KEY?.trim() && env.IMAGE_AI_MODEL?.trim());
}

export function apiBase(base: string): string {
  const b = base.trim().replace(/\/+$/, '');
  return /\/v\d+$/.test(b) ? b : `${b}/v1`;
}

function extFromContentType(ct: string | null): string {
  if (!ct) return 'png';
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
  if (ct.includes('webp')) return 'webp';
  return 'png';
}

export async function generateAndStoreImage(
  env: Env,
  userId: string,
  prompt: string,
  ratio = '3:4'
): Promise<ImageResult> {
  if (!imageAiConfigured(env)) {
    throw Object.assign(new Error('IMAGE_AI_NOT_CONFIGURED'), { code: 'IMAGE_AI_NOT_CONFIGURED' });
  }

  const url = `${apiBase(env.IMAGE_AI_BASE_URL!)}/images/generations`;
  const resp = await fetchWithRetry(
    url,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.IMAGE_AI_API_KEY!.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.IMAGE_AI_MODEL!.trim(),
        prompt: `${prompt.trim()} ${QUALITY_TAIL}`,
        size: '1K',
        ratio,
        extra_body: { response_format: 'url' },
      }),
    },
    { attempts: 2, baseDelayMs: 1600, timeoutMs: 55_000 }
  );

  if (!resp.ok) {
    const body = await resp.text();
    throw Object.assign(new Error(`IMAGE_API_HTTP_${resp.status}: ${body.slice(0, 240)}`), {
      code: 'IMAGE_API_ERROR',
    });
  }

  const data = (await resp.json()) as {
    data?: { url?: string | null; b64_json?: string | null; revised_prompt?: string | null }[];
  };
  const item = data.data?.[0];
  if (!item) throw Object.assign(new Error('IMAGE_API_EMPTY'), { code: 'IMAGE_API_ERROR' });

  let bytes: Uint8Array;
  let contentType = 'image/png';
  if (item.url) {
    const imgResp = await fetchWithRetry(
      item.url,
      { signal: undefined },
      { attempts: 2, baseDelayMs: 1200, timeoutMs: 60_000, retryOn: (s) => s === 429 || s >= 500 }
    );
    if (!imgResp.ok) throw Object.assign(new Error(`IMAGE_FETCH_HTTP_${imgResp.status}`), { code: 'IMAGE_FETCH_ERROR' });
    contentType = imgResp.headers.get('Content-Type') || 'image/png';
    bytes = new Uint8Array(await imgResp.arrayBuffer());
  } else if (item.b64_json) {
    bytes = base64ToBytes(item.b64_json);
  } else {
    throw Object.assign(new Error('IMAGE_API_NO_CONTENT'), { code: 'IMAGE_API_ERROR' });
  }

  if (bytes.byteLength < 1024) {
    throw Object.assign(new Error('IMAGE_TOO_SMALL'), { code: 'IMAGE_API_ERROR' });
  }

  const ext = extFromContentType(contentType);
  const key = `wf_${userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await env.IMAGES.put(key, bytes, {
    httpMetadata: { contentType: contentType.startsWith('image/') ? contentType : `image/${ext}` },
  });

  return { imageUrl: `/api/image/${key}`, key, revisedPrompt: item.revised_prompt ?? null };
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/^data:image\/\w+;base64,/, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
