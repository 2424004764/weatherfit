// ── D1 数据访问层 ────────────────────────────────────────────
import { DEFAULT_PROFILE } from './types';
import type { Env, UserProfile } from './types';

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

// ── users ────────────────────────────────────────────────────

export interface UserRow {
  id: string;
  oauth_id: string;
  username: string | null;
  avatar_url: string | null;
  email: string | null;
  oauth_access_token?: string | null;
  oauth_refresh_token?: string | null;
  oauth_token_expires_at?: number | null;
}

export async function upsertUser(
  env: Env,
  info: { oauthId: string; username?: string | null; avatar?: string | null; email?: string | null }
): Promise<UserRow> {
  const existing = await env.DB.prepare('SELECT * FROM users WHERE oauth_id = ?')
    .bind(info.oauthId)
    .first<UserRow>();
  if (existing) {
    await env.DB.prepare(
      `UPDATE users SET username = COALESCE(?1, username), avatar_url = COALESCE(?2, avatar_url),
       email = COALESCE(?3, email), updated_at = CURRENT_TIMESTAMP WHERE id = ?4`
    )
      .bind(info.username ?? null, info.avatar ?? null, info.email ?? null, existing.id)
      .run();
    return { ...existing, username: info.username ?? existing.username };
  }
  const id = newId('u');
  await env.DB.prepare(
    'INSERT INTO users (id, oauth_id, username, avatar_url, email) VALUES (?1, ?2, ?3, ?4, ?5)'
  )
    .bind(id, info.oauthId, info.username ?? null, info.avatar ?? null, info.email ?? null)
    .run();
  return { id, oauth_id: info.oauthId, username: info.username ?? null, avatar_url: info.avatar ?? null, email: info.email ?? null };
}

export async function getUserById(env: Env, id: string): Promise<UserRow | null> {
  return env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
}

export async function saveUserOAuthTokens(
  env: Env,
  userId: string,
  tokens: { accessToken: string; refreshToken?: string | null; expiresAt: number }
): Promise<void> {
  await env.DB.prepare(
    `UPDATE users
     SET oauth_access_token = ?1,
         oauth_refresh_token = COALESCE(?2, oauth_refresh_token),
         oauth_token_expires_at = ?3,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?4`
  )
    .bind(tokens.accessToken, tokens.refreshToken ?? null, tokens.expiresAt, userId)
    .run();
}

export async function clearUserOAuthTokens(env: Env, userId: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE users
     SET oauth_access_token = NULL,
         oauth_refresh_token = NULL,
         oauth_token_expires_at = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?1`
  )
    .bind(userId)
    .run();
}

// ── user_profiles ────────────────────────────────────────────

export async function getProfile(env: Env, userId: string): Promise<UserProfile> {
  const row = await env.DB.prepare('SELECT * FROM user_profiles WHERE user_id = ?')
    .bind(userId)
    .first<{ gender: string; cold_sensitivity: string; preferred_styles: string; blacklist_tags: string }>();
  if (!row) {
    // 首次访问自动建档
    await env.DB.prepare(
      'INSERT INTO user_profiles (id, user_id, gender, cold_sensitivity, preferred_styles, blacklist_tags) VALUES (?1, ?2, ?3, ?4, ?5, ?6)'
    )
      .bind(newId('p'), userId, DEFAULT_PROFILE.gender, DEFAULT_PROFILE.coldSensitivity, JSON.stringify(DEFAULT_PROFILE.preferredStyles), JSON.stringify(DEFAULT_PROFILE.blacklistTags))
      .run();
    return { ...DEFAULT_PROFILE };
  }
  return {
    gender: (row.gender as UserProfile['gender']) || 'female',
    coldSensitivity: (row.cold_sensitivity as UserProfile['coldSensitivity']) || 'normal',
    preferredStyles: safeParseArr(row.preferred_styles),
    blacklistTags: safeParseArr(row.blacklist_tags),
  };
}

const GENDERS = ['female', 'male', 'unisex'];
const COLD = ['cold_sensitive', 'normal', 'heat_sensitive'];

export async function saveProfile(env: Env, userId: string, patch: Partial<UserProfile>): Promise<UserProfile> {
  const current = await getProfile(env, userId);
  const next: UserProfile = {
    gender: GENDERS.includes(patch.gender || '') ? (patch.gender as UserProfile['gender']) : current.gender,
    coldSensitivity: COLD.includes(patch.coldSensitivity || '') ? (patch.coldSensitivity as UserProfile['coldSensitivity']) : current.coldSensitivity,
    preferredStyles: Array.isArray(patch.preferredStyles) ? patch.preferredStyles.slice(0, 8).map(String) : current.preferredStyles,
    blacklistTags: Array.isArray(patch.blacklistTags) ? patch.blacklistTags.slice(0, 30).map((t) => String(t).slice(0, 20)) : current.blacklistTags,
  };
  await env.DB.prepare(
    `UPDATE user_profiles SET gender = ?1, cold_sensitivity = ?2, preferred_styles = ?3, blacklist_tags = ?4, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?5`
  )
    .bind(next.gender, next.coldSensitivity, JSON.stringify(next.preferredStyles), JSON.stringify(next.blacklistTags), userId)
    .run();
  return next;
}

// ── outfit_logs ──────────────────────────────────────────────

export interface OutfitLogRow {
  id: string;
  user_id: string;
  city_name: string | null;
  temperature: number;
  temp_max: number | null;
  temp_min: number | null;
  weather_desc: string | null;
  style_scene: string | null;
  title: string;
  layers_json: string;
  tips: string | null;
  image_prompt: string | null;
  image_url: string | null;
  is_favorite: number;
  created_at: string;
}

export interface OutfitLogInput {
  cityName?: string | null;
  temperature: number;
  tempMax?: number | null;
  tempMin?: number | null;
  weatherDesc?: string | null;
  styleScene?: string | null;
  title: string;
  layers: unknown;
  tips?: string | null;
  imagePrompt?: string | null;
  imageUrl?: string | null;
  isFavorite?: boolean;
}

export async function insertOutfit(env: Env, userId: string, input: OutfitLogInput): Promise<OutfitLogRow> {
  const id = newId('o');
  await env.DB.prepare(
    `INSERT INTO outfit_logs
     (id, user_id, city_name, temperature, temp_max, temp_min, weather_desc, style_scene, title, layers_json, tips, image_prompt, image_url, is_favorite)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)`
  )
    .bind(
      id,
      userId,
      input.cityName ?? null,
      input.temperature,
      input.tempMax ?? null,
      input.tempMin ?? null,
      input.weatherDesc ?? null,
      input.styleScene ?? null,
      input.title,
      JSON.stringify(input.layers),
      input.tips ?? null,
      input.imagePrompt ?? null,
      input.imageUrl ?? null,
      input.isFavorite ? 1 : 0
    )
    .run();
  const row = await env.DB.prepare('SELECT * FROM outfit_logs WHERE id = ?').bind(id).first<OutfitLogRow>();
  return row!;
}

export async function listOutfits(env: Env, userId: string, onlyFavorite: boolean, limit = 60): Promise<OutfitLogRow[]> {
  const sql = onlyFavorite
    ? 'SELECT * FROM outfit_logs WHERE user_id = ?1 AND is_favorite = 1 ORDER BY created_at DESC LIMIT ?2'
    : 'SELECT * FROM outfit_logs WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ?2';
  const { results } = await env.DB.prepare(sql).bind(userId, limit).all<OutfitLogRow>();
  return results || [];
}

export async function setFavorite(env: Env, userId: string, outfitId: string, favorite: boolean): Promise<boolean> {
  const result = await env.DB.prepare('UPDATE outfit_logs SET is_favorite = ?1 WHERE user_id = ?2 AND id = ?3')
    .bind(favorite ? 1 : 0, userId, outfitId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}

export async function deleteOutfit(env: Env, userId: string, outfitId: string): Promise<boolean> {
  const result = await env.DB.prepare('DELETE FROM outfit_logs WHERE user_id = ?1 AND id = ?2')
    .bind(userId, outfitId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}

// ── daily_city_outfits (当日按城市唯一缓存)────────────────────

export interface DailyCityOutfitRow {
  id: string;
  user_id: string;
  day_key: string;
  city_name: string;
  temperature: number;
  weather_desc: string | null;
  scene: string | null;
  plans_json: string;
  meta_json: string;
  created_at: string;
  updated_at: string;
}

/** 北京时间当日键 YYYY-MM-DD */
export function todayKey(): string {
  const d = new Date(Date.now() + 8 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/** 城市名归一化(去空白与末尾"市") */
export function normalizeCityName(city?: string | null): string {
  const s = (city ?? '').trim().replace(/市$/, '');
  return s || '未知城市';
}

export async function getDailyCityOutfit(
  env: Env,
  userId: string,
  cityName: string,
  dayKey = todayKey()
): Promise<DailyCityOutfitRow | null> {
  const norm = normalizeCityName(cityName);
  return env.DB.prepare(
    'SELECT * FROM daily_city_outfits WHERE user_id = ?1 AND day_key = ?2 AND city_name = ?3'
  )
    .bind(userId, dayKey, norm)
    .first<DailyCityOutfitRow>();
}

export async function listTodayCityOutfits(
  env: Env,
  userId: string,
  dayKey = todayKey()
): Promise<DailyCityOutfitRow[]> {
  const { results } = await env.DB.prepare(
    'SELECT * FROM daily_city_outfits WHERE user_id = ?1 AND day_key = ?2 ORDER BY updated_at DESC'
  )
    .bind(userId, dayKey)
    .all<DailyCityOutfitRow>();
  return results || [];
}

export async function upsertDailyCityOutfit(
  env: Env,
  userId: string,
  input: {
    cityName: string;
    temperature: number;
    weatherDesc?: string | null;
    scene?: string | null;
    plans: unknown[];
    meta: Record<string, unknown>;
    dayKey?: string;
  }
): Promise<DailyCityOutfitRow> {
  const dayKey = input.dayKey || todayKey();
  const norm = normalizeCityName(input.cityName);
  const id = newId('dc');

  // 只保留今天的记录,顺手清理往日缓存
  await env.DB.prepare('DELETE FROM daily_city_outfits WHERE user_id = ?1 AND day_key < ?2')
    .bind(userId, dayKey)
    .run();

  await env.DB.prepare(
    `INSERT INTO daily_city_outfits
       (id, user_id, day_key, city_name, temperature, weather_desc, scene, plans_json, meta_json, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, CURRENT_TIMESTAMP)
     ON CONFLICT(user_id, day_key, city_name) DO UPDATE SET
       temperature = excluded.temperature,
       weather_desc = excluded.weather_desc,
       scene = excluded.scene,
       plans_json = excluded.plans_json,
       meta_json = excluded.meta_json,
       updated_at = CURRENT_TIMESTAMP`
  )
    .bind(
      id,
      userId,
      dayKey,
      norm,
      input.temperature,
      input.weatherDesc ?? null,
      input.scene ?? null,
      JSON.stringify(input.plans),
      JSON.stringify(input.meta)
    )
    .run();

  return (await getDailyCityOutfit(env, userId, norm, dayKey))!;
}

export async function updateDailyCityPlanImage(
  env: Env,
  userId: string,
  cityName: string,
  planIndex: number,
  imageUrl: string,
  dayKey = todayKey()
): Promise<boolean> {
  const row = await getDailyCityOutfit(env, userId, cityName, dayKey);
  if (!row) return false;
  let plans: any[];
  try {
    plans = JSON.parse(row.plans_json);
  } catch {
    return false;
  }
  if (!Array.isArray(plans) || !plans[planIndex]) return false;
  plans[planIndex] = { ...plans[planIndex], imageUrl };
  await env.DB.prepare(
    'UPDATE daily_city_outfits SET plans_json = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2'
  )
    .bind(JSON.stringify(plans), row.id)
    .run();
  return true;
}

// ── utils ────────────────────────────────────────────────────

function safeParseArr(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
