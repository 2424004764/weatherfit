# OOTD · 气温穿搭镜 / WeatherFit

> 不再为换季乱穿衣烦恼,精准匹配气温与体感,一键生成专属穿搭大片。

**天气 × 洋葱穿搭法 × 双 AI(文案推理 + 文生图)** 的智能穿搭 Web 应用,基于
Cloudflare Pages + Pages Functions + D1 + R2 全 Serverless 架构。

![Stack](https://img.shields.io/badge/React%2018-Vite%205-Tailwind3) ![Backend](https://img.shields.io/badge/CF%20Pages-Functions-D1%20%7C%20R2) ![Auth](https://img.shields.io/badge/OAuth%202.0-Authorization%20Code-1A1A1A)

---

## 📸 界面预览

### 首页 · 温感对照与画册预览
![WeatherFit 首页](./docs/screenshots/landing-hero.png)

### AI 穿搭推荐 · 盛夏三套方案与实景大片
![AI 穿搭大片](./docs/screenshots/lookbook-ai.jpg)

### 核心特性一览
![核心特性](./docs/screenshots/landing-features.png)

---

## ✨ 功能总览

| 模块 | 说明 |
| --- | --- |
| 🔐 OAuth 强制登录 | 对接 `tool.fologde.com` Authorization Code 流程,HttpOnly Session Cookie |
| 🌡 双模气温输入 | Open-Meteo 免 Key 实时定位天气 + 城市搜索 + **−20°C~40°C 温度刻度尺自由模拟** |
| 🧅 洋葱穿衣算法 | 7 档温感带科学分层;怕冷/怕热体质体感 ±3°C 自动修正 |
| 👤 风格画像 | 性别身材 / 耐寒体质 / 偏好风格 / 场景 / **穿搭黑名单(同义词展开 + 强约束注入 AI 提示词,输出后再过一道 sanitizer)** |
| 🤖 双 AI 流水线 | LLM 输出 3 套结构化方案(职场通勤/休闲日常/极简利落)+ 英文生图 Prompt → 文生图实时生成 3:4 编辑级上身大片 |
| 🖼 优雅降级 | LLM 挂了 → 内置规则引擎直出方案;生图挂了/未配置 → 高质感占位卡片,核心建议永不中断 |
| 📖 衣橱灵感库 | 一键收藏到 D1,R2 永久存图;画册浏览、取消收藏、删除 |
| 🎞 OOTD 海报 | Canvas 杂志封面式渲染分享卡片(气温大字 + 穿搭大片 + 六层拆解),支持下载/复制 |

## 🧱 技术架构

```
React 18 + Vite + TS + Tailwind + Framer Motion + Lucide   ← SPA(dist/)
                 │  同源 fetch
                 ▼
Cloudflare Pages Functions(/functions/api/*)
  ├─ /api/auth/login|callback|me|logout   OAuth 2.0 + HMAC 签名会话
  ├─ /api/profile                          画像 CRUD(D1)
  ├─ /api/ai/outfit                        LLM 结构化推荐(OpenAI 兼容)
  ├─ /api/ai/generate-image                文生图(OpenAI 兼容 /v1/images/generations)
  ├─ /api/image/:key                       R2 图片服务(immutable 长缓存)
  └─ /api/outfits(+:id)                   收藏/历史 CRUD(D1)
                 │
        ┌────────┴────────┐
       D1 weatherfit-db   R2 weatherfit-images
```

## 🚀 部署(已完成的部分)

```bash
# 资源创建(已执行 ✓)
npx wrangler d1 create weatherfit-db            # → 55f0a484-d209-4235-8a16-3c4c3adcc6a6
npx wrangler d1 execute weatherfit-db --remote --file=./schema.sql -y
npx wrangler r2 bucket create weatherfit-images
npx wrangler pages project create weatherfit --production-branch=main

# 构建 & 部署
pnpm run build
pnpm exec wrangler pages deploy
```

> 多账号环境请在命令前加 `set CLOUDFLARE_ACCOUNT_ID=<你的账号ID>`

## 🔑 环境变量 / Secrets

非敏感变量在 `wrangler.toml [vars]`(OAuth 端点 URL),其余均为 secrets:

```bash
npx wrangler pages secret put SESSION_SECRET        # 随机 48+ 位 hex(会话签名)
npx wrangler pages secret put OAUTH_CLIENT_ID       # tc_xxxx(tool.fologde.com 后台)
npx wrangler pages secret put OAUTH_CLIENT_SECRET   # tcs_xxxx
npx wrangler pages secret put TURNSTILE_SECRET_KEY  # Cloudflare Turnstile Secret Key(防重放)
```

> AI 生文与生图全部经由后端代理调用主站统一 AI 网关（`tool.fologde.com/api/ai-gateway`），子站无需配置任何厂商 API Key；调度组与动态价格均由主站后台统一管理。

### OAuth 应用注册(tool.fologde.com)

1. 登录工具站 → 管理后台「系统 → OAuth 应用 → 新建应用」
2. 回调地址白名单填:**`https://weatherfit.pages.dev/api/auth/callback`**(每行一个,精确匹配;绑定自定义域名后记得追加对应回调)
3. scope 勾选/使用默认 `profile`
4. 把得到的 `client_id`(tc_xxx)与 `client_secret`(tcs_xxx)填入上面的 secrets

> 本地开发时复制 `.dev.vars.example` 为 `.dev.vars`,并把回调白名单加上 `http://localhost:8788/api/auth/callback`。

## 💻 本地开发

```bash
pnpm install
pnpm run dev        # 纯前端(无后端)
pnpm run preview    # wrangler pages dev:Functions + D1/R2 本地模拟 + .dev.vars
pnpm run build      # typecheck(前端+Functions) + vite build
```

## 🧬 数据库

见 `schema.sql`:`users` / `user_profiles` / `outfit_logs`(+收藏索引),已通过
`wrangler d1 execute weatherfit-db --remote --file=./schema.sql` 初始化。

## 📁 目录速览

```
├─ functions/
│  ├─ lib/        auth(会话签名) db onion(温感引擎) llm image sanitize(黑名单) fallback(规则引擎)
│  └─ api/        auth/* profile outfits/* ai/outfit ai/generate-image image/[key]
├─ src/
│  ├─ lib/        api weather(Open-Meteo) constants(洋葱温感带/选项)
│  └─ components/ Landing TempSlider WeatherPanel ProfileStrip ProfileSheet
│                 Lookbook FashionLoader Favorites ShareCard(Canvas 海报) Header Toast
├─ schema.sql / wrangler.toml
```

## ⚠️ 已知限制:生图上游频控(重要)

`apihub.agnes-ai.com` 前置的 Cloudflare 防火墙对 `/v1/images/generations` 路径启用了**按 IP 的严格频控**
(error 1015),而 Cloudflare Workers 的出口 IP 是全网共享池,配额常年被其他租户占用。
因此**服务端代理生图**在高峰期可能连续 429(文字 LLM 路径不受影响,chat 端点畅通)。

应用内已内建三层对策:

1. 服务端快速尝试 ×2(失败快速返回,不吊请求);
2. 前端识别 `retryable` 标记后**自动排队重试**(22s / 45s 各一次,每次请求都可能命中不同出口 IP);
3. 最终失败 → 优雅降级为高质感图示卡片,穿搭建议永远可读,「重试生成」按钮随时可手动再试。

### 彻底解决:更换生图渠道(代码零改动)

`IMAGE_AI_*` 三个变量只要指向任意**对服务端友好**的 OpenAI 兼容生图服务即可,
自动适配 `/v1/images/generations` + `data[0].url / b64_json` 两种返回:

```bash
npx wrangler pages secret put IMAGE_AI_BASE_URL   # 如 OpenAI: https://api.openai.com/v1
npx wrangler pages secret put IMAGE_AI_API_KEY
npx wrangler pages secret put IMAGE_AI_MODEL      # 如 dall-e-3
```

候选:OpenAI dall-e-3 / 火山引擎 doubao-image / 阿里通义万相 / fal.ai / Replicate (兼容层)。
诊断工具:登录后访问 `/api/ai/probe` 可从 Workers 环境探测上游连通性。

## License

MIT
