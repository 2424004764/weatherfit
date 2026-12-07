// ── API 封装(同源 /api/*)───────────────────────────────────
import type { DailyCityResponse, OutfitGenResponse, OutfitRecord, Plan, PricingResponse, Profile, User, WeatherCtx } from './types';
import { getTurnstileToken } from './turnstile';

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown> | null;
  constructor(message: string, status: number, data: Record<string, unknown> | null = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function j<T>(resp: Response): Promise<T> {
  let data: any = null;
  try {
    data = await resp.json();
  } catch {
    /* ignore */
  }
  if (!resp.ok) {
    throw new ApiError(data?.message || data?.error || `请求失败(${resp.status})`, resp.status, data ?? null);
  }
  return data as T;
}

function get<T>(url: string): Promise<T> {
  return fetch(url, { credentials: 'same-origin' }).then((r) => j<T>(r));
}
function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  return fetch(url, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: body != null ? JSON.stringify(body) : undefined,
  }).then((r) => j<T>(r));
}

export interface GenOutfitsPayload {
  temperature: number;
  tempMax?: number | null;
  tempMin?: number | null;
  humidity?: number | null;
  windSpeed?: number | null;
  weatherDesc?: string | null;
  city?: string | null;
  scene?: string | null;
  variationSeed?: number;
  force?: boolean;
}

export const api = {
  me: () => get<{ user: User; profile: Profile }>('/api/auth/me'),

  getPricing: () => get<PricingResponse>('/api/ai/pricing'),

  login: () => {
    window.location.href = '/api/auth/login';
  },
  logout: () => {
    window.location.href = '/api/auth/logout';
  },

  saveProfile: (profile: Partial<Profile>) => send<{ profile: Profile }>('PUT', '/api/profile', profile),

  generateOutfits: async (payload: GenOutfitsPayload) => {
    const turnstileToken = await getTurnstileToken('outfit');
    return send<OutfitGenResponse>('POST', '/api/ai/outfit', { ...payload, turnstileToken });
  },

  getDailyOutfits: (city?: string) =>
    get<DailyCityResponse>(`/api/ai/daily${city ? `?city=${encodeURIComponent(city)}` : ''}`),

  saveDailyImage: (city: string, planIndex: number, imageUrl: string) =>
    send<{ ok: boolean }>('PATCH', '/api/ai/daily', { city, planIndex, imageUrl }),

  generateImage: async (city: string, planIndex: number, ratio = '3:4') => {
    const turnstileToken = await getTurnstileToken('generate_image');
    return send<{ imageUrl: string; key: string }>('POST', '/api/ai/generate-image', {
      city,
      planIndex,
      ratio,
      turnstileToken,
    });
  },

  listOutfits: (favoriteOnly: boolean) =>
    get<{ outfits: OutfitRecord[] }>(`/api/outfits${favoriteOnly ? '?favorite=1' : ''}`),

  saveOutfit: (data: {
    cityName?: string | null;
    temperature: number;
    tempMax?: number | null;
    tempMin?: number | null;
    weatherDesc?: string | null;
    styleScene?: string | null;
    title: string;
    layers: Plan['layers'];
    tips?: string | null;
    imagePrompt?: string | null;
    imageUrl?: string | null;
  }) => send<{ outfit: OutfitRecord }>('POST', '/api/outfits', data),

  setFavorite: (id: string, isFavorite: boolean) =>
    send<{ ok: boolean }>('PATCH', `/api/outfits/${id}`, { isFavorite }),

  deleteOutfit: (id: string) => send<{ ok: boolean }>('DELETE', `/api/outfits/${id}`),
};

export function weatherPayloadFrom(weather: WeatherCtx, scene: string): GenOutfitsPayload {
  return {
    temperature: weather.temperature,
    tempMax: weather.tempMax,
    tempMin: weather.tempMin,
    humidity: weather.humidity,
    windSpeed: weather.windSpeed,
    weatherDesc: weather.desc,
    city: weather.city,
    scene,
    variationSeed: Date.now(),
  };
}
