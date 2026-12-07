// ── 前端业务类型 ─────────────────────────────────────────────

export type Gender = 'female' | 'male' | 'unisex';
export type Cold = 'cold_sensitive' | 'normal' | 'heat_sensitive';

export interface User {
  id: string;
  username: string;
  avatarUrl: string | null;
  email: string | null;
  credits?: number | null;
}

export interface Profile {
  gender: Gender;
  coldSensitivity: Cold;
  preferredStyles: string[];
  blacklistTags: string[];
}

export interface Layers {
  base: string;
  mid: string;
  outer: string;
  bottom: string;
  shoes: string;
  accessories: string;
}

export type ImageState = 'idle' | 'loading' | 'done' | 'failed';

export interface Plan {
  id: string;
  scene: string;
  title: string;
  concept: string;
  layers: Layers;
  tips: string;
  imagePrompt: string;
  violations?: string[];
  imageUrl: string | null;
  imageState: ImageState;
}

export interface WeatherCtx {
  city: string;
  temperature: number;
  feelsLike: number | null;
  tempMax: number | null;
  tempMin: number | null;
  humidity: number | null;
  windSpeed: number | null;
  desc: string;
  source: 'live' | 'search' | 'manual';
}

export interface OutfitRecord {
  id: string;
  cityName: string | null;
  temperature: number;
  tempMax: number | null;
  tempMin: number | null;
  weatherDesc: string | null;
  styleScene: string | null;
  title: string;
  layers: Layers;
  tips: string | null;
  imagePrompt: string | null;
  imageUrl: string | null;
  isFavorite: boolean;
  createdAt: string;
}

export interface OutfitGenResponse {
  plans: {
    scene: string;
    title: string;
    concept: string;
    layers: Layers;
    tips: string;
    imagePrompt: string;
    imageUrl?: string | null;
    violations?: string[];
  }[];
  degraded: boolean;
  model: string | null;
  adjustedFeelsLike: number;
  bandLabel: string;
  bandAdvice: string;
  cached?: boolean;
  dayKey?: string;
  city?: string | null;
}

export interface DailyCityResponse {
  dayKey: string;
  cities: { city: string; temperature: number; weatherDesc: string | null; updatedAt: string }[];
  current: (OutfitGenResponse & { id: string; city: string; temperature: number; updatedAt: string }) | null;
}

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

export interface PricingResponse {
  ok: boolean;
  unit?: string | null;
  outfit: ScenePrice | null;
  image: ScenePrice | null;
}
