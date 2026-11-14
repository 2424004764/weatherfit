// ── Pages Functions 共享类型 ──────────────────────────────────

export interface Env {
  DB: D1Database;
  IMAGES: R2Bucket;
  // OAuth(非敏感,wrangler.toml [vars])
  OAUTH_AUTHORIZE_URL: string;
  OAUTH_TOKEN_URL: string;
  OAUTH_USERINFO_URL: string;
  // 敏感(wrangler pages secret put)
  SESSION_SECRET?: string;
  OAUTH_CLIENT_ID?: string;
  OAUTH_CLIENT_SECRET?: string;
  AI_BASE_URL?: string;
  AI_API_KEY?: string;
  AI_MODEL?: string;
  IMAGE_AI_BASE_URL?: string;
  IMAGE_AI_API_KEY?: string;
  IMAGE_AI_MODEL?: string;
}

export interface HandlerContext {
  request: Request;
  env: Env;
  params: Record<string, string | undefined>;
  waitUntil: (promise: Promise<unknown>) => void;
}

export type Handler = (ctx: HandlerContext) => Promise<Response>;

// ── 业务模型 ─────────────────────────────────────────────────

export interface Layers {
  base: string;
  mid: string;
  outer: string;
  bottom: string;
  shoes: string;
  accessories: string;
}

export interface OutfitPlanRaw {
  scene: string;
  title: string;
  concept: string;
  layers: Layers;
  tips: string;
  imagePrompt: string;
}

export interface UserProfile {
  gender: 'female' | 'male' | 'unisex';
  coldSensitivity: 'cold_sensitive' | 'normal' | 'heat_sensitive';
  preferredStyles: string[];
  blacklistTags: string[];
}

export const DEFAULT_PROFILE: UserProfile = {
  gender: 'female',
  coldSensitivity: 'normal',
  preferredStyles: ['minimalist', 'casual'],
  blacklistTags: [],
};
