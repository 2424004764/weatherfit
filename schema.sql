-- WeatherFit · OOTD 气温穿搭镜 · D1 Schema
-- 执行: npx wrangler d1 execute weatherfit-db --remote --file=./schema.sql

-- 1. 用户表
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    oauth_id TEXT UNIQUE NOT NULL,
    username TEXT,
    avatar_url TEXT,
    email TEXT,
    oauth_access_token TEXT,
    oauth_refresh_token TEXT,
    oauth_token_expires_at INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. 用户偏好与身材画像表
CREATE TABLE IF NOT EXISTS user_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL,
    gender TEXT DEFAULT 'female',          -- female, male, unisex
    cold_sensitivity TEXT DEFAULT 'normal',-- cold_sensitive, normal, heat_sensitive
    preferred_styles TEXT DEFAULT '["minimalist", "casual"]', -- JSON array
    blacklist_tags TEXT DEFAULT '[]',      -- 穿搭黑名单/忌口 JSON array, 如 ["裙子", "高跟鞋"]
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. 穿搭历史与方案表
CREATE TABLE IF NOT EXISTS outfit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    city_name TEXT,
    temperature REAL NOT NULL,            -- 摄氏度
    temp_max REAL,
    temp_min REAL,
    weather_desc TEXT,                    -- 如 "多云 / 微风"
    style_scene TEXT,                     -- "通勤", "休闲" 等
    title TEXT NOT NULL,                  -- 方案标题，如 "初秋微风·燕麦色风衣层次穿搭"
    layers_json TEXT NOT NULL,            -- JSON: { base, mid, outer, bottom, shoes, accessories }
    tips TEXT,                            -- 温感/防风防雨小贴士
    image_prompt TEXT,                    -- 传递给生图 AI 的提示词
    image_url TEXT,                       -- R2 落盘后的图片链接
    is_favorite INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_outfits_user ON outfit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_outfits_fav ON outfit_logs(user_id, is_favorite);

-- 4. 当日按城市缓存穿搭记录(每天每城仅保留 1 条)
CREATE TABLE IF NOT EXISTS daily_city_outfits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    day_key TEXT NOT NULL,
    city_name TEXT NOT NULL,
    temperature REAL NOT NULL,
    weather_desc TEXT,
    scene TEXT,
    plans_json TEXT NOT NULL,
    meta_json TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, day_key, city_name),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_daily_city_user_day ON daily_city_outfits(user_id, day_key);
