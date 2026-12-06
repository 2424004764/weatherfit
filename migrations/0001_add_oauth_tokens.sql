-- 为现有 users 表补充 OAuth 令牌字段（用于调用主站统一 AI 网关）
-- 执行示例:
--   npx wrangler d1 execute weatherfit-db --remote --file=./migrations/0001_add_oauth_tokens.sql
--   npx wrangler d1 execute weatherfit-db --local  --file=./migrations/0001_add_oauth_tokens.sql

ALTER TABLE users ADD COLUMN oauth_access_token TEXT;
ALTER TABLE users ADD COLUMN oauth_refresh_token TEXT;
ALTER TABLE users ADD COLUMN oauth_token_expires_at INTEGER;
