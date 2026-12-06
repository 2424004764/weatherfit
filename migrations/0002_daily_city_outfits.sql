-- 当日按城市缓存穿搭记录（每个用户每天每个城市只保留 1 条）
-- 执行:
--   npx wrangler d1 execute weatherfit-db --remote --file=./migrations/0002_daily_city_outfits.sql --yes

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
