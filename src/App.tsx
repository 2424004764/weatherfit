// ── App:鉴权门控 + 温感输入 + 双 AI 生成 + 衣橱画册编排 ───────
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import Landing from './components/Landing';
import Header from './components/Header';
import WeatherPanel from './components/WeatherPanel';
import ProfileStrip from './components/ProfileStrip';
import ProfileSheet from './components/ProfileSheet';
import Lookbook from './components/Lookbook';
import FashionLoader from './components/FashionLoader';
import Favorites from './components/Favorites';
import ShareCard from './components/ShareCard';
import Toast, { type ToastData } from './components/Toast';
import { api, ApiError, weatherPayloadFrom } from './lib/api';
import { fetchLiveWeather } from './lib/weather';
import type { OutfitRecord, Plan, PricingResponse, Profile, User, WeatherCtx } from './lib/types';

const GEN_COPY = [
  '正在解读温差与体感…',
  '正在按洋葱穿搭法分层…',
  '正在为模特整理衣领…',
  '正在挑选适合今天气质的配色…',
  '正在检查你的穿搭黑名单…',
];

interface GenMeta {
  degraded: boolean;
  model: string | null;
  bandLabel: string;
  adjustedFeelsLike: number;
}

const AUTH_ERROR_MAP: Record<string, string> = {
  access_denied: '你取消了授权,随时可以重新登录',
  state_mismatch: '安全校验未通过,请重新登录',
  missing_code: '登录回调缺少授权码,请重试',
  not_configured: 'OAuth 尚未配置,请查阅部署文档',
  oauth_not_configured: 'OAuth 尚未配置,请查阅部署文档',
  token_failed: '授权码交换失败,请重试',
  userinfo_failed: '获取用户信息失败,请重试',
  no_sub: 'OAuth 返回数据异常,请重试',
};

export default function App() {
  const [phase, setPhase] = useState<'boot' | 'ready'>('boot');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pricing, setPricing] = useState<PricingResponse | null>(null);

  const [weather, setWeather] = useState<WeatherCtx | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [simTemp, setSimTemp] = useState<number | null>(null);
  const [scene, setScene] = useState('work');

  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [plansLoading, setPlansLoading] = useState(false);
  const [genMeta, setGenMeta] = useState<GenMeta | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, string>>({});

  const [favorites, setFavorites] = useState<OutfitRecord[]>([]);
  const [favLoading, setFavLoading] = useState(false);
  const [favOpen, setFavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shareRecord, setShareRecord] = useState<OutfitRecord | null>(null);

  const [toast, setToast] = useState<ToastData | null>(null);

  const plansRef = useRef<Plan[] | null>(null);
  useEffect(() => {
    plansRef.current = plans;
  }, [plans]);

  const showToast = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ id: Date.now(), msg, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  // ── 启动:会话探测 + URL 参数处理 ──────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const { user: u, profile: p } = await api.me();
        setUser(u);
        setProfile(p);
        void api.getPricing().then(setPricing).catch(() => {});
        const params = new URLSearchParams(window.location.search);
        if (params.get('welcome')) {
          showToast(`欢迎回来,${u.username} — 先完善你的风格画像吧`);
          if (!localStorage.getItem('wf_profile_seen')) {
            setProfileOpen(true);
            localStorage.setItem('wf_profile_seen', '1');
          }
        }
        const err = params.get('auth_error');
        if (err) {
          showToast(AUTH_ERROR_MAP[err] ?? `登录失败:${err}`, 'err');
        }
        if (params.get('welcome') || err) {
          window.history.replaceState({}, '', '/');
        }
      } catch {
        /* 未登录 → Landing */
      }
      setPhase('ready');
    })();
  }, [showToast]);

  // ── 定位与天气 ────────────────────────────────────────────
  const loadTodayCityCache = useCallback(
    async (city: string) => {
      if (!city.trim()) return;
      try {
        const res = await api.getDailyOutfits(city);
        if (res.current && res.current.plans.length > 0) {
          const list: Plan[] = res.current.plans.map((p) => ({
            ...p,
            id: crypto.randomUUID(),
            imageUrl: p.imageUrl ?? null,
            imageState: p.imageUrl ? ('done' as const) : ('idle' as const),
          }));
          setGenMeta({
            degraded: res.current.degraded,
            model: res.current.model,
            bandLabel: res.current.bandLabel,
            adjustedFeelsLike: res.current.adjustedFeelsLike,
          });
          setPlans(list);
          plansRef.current = list;
          setActiveIdx(0);
          showToast(`已加载今日「${res.current.city}」穿搭记录`);
        }
      } catch {
        /* 静默 */
      }
    },
    [showToast]
  );

  const locate = useCallback(async () => {
    setGeoStatus('locating');
    try {
      const w = await fetchLiveWeather();
      setWeather(w);
      setSimTemp(null);
      setGeoStatus('ready');
      showToast(`${w.city} · 实况 ${Math.round(w.temperature)}°C ${w.desc}`);
      void loadTodayCityCache(w.city);
    } catch (e) {
      setGeoStatus('error');
      showToast(e instanceof Error ? `${e.message} — 可搜索城市或拖动刻度尺` : '定位失败', 'err');
    }
  }, [loadTodayCityCache, showToast]);

  useEffect(() => {
    if (user && weather == null && geoStatus === 'idle') {
      void locate();
    }
  }, [user, weather, geoStatus, locate]);

  // ── 收藏画册 ──────────────────────────────────────────────
  const refreshFavoritesQuiet = useCallback(async () => {
    try {
      const { outfits } = await api.listOutfits(true);
      setFavorites(outfits);
    } catch {
      /* 静默 */
    }
  }, []);

  useEffect(() => {
    if (user) void refreshFavoritesQuiet();
  }, [user, refreshFavoritesQuiet]);

  const openFavorites = useCallback(async () => {
    setFavOpen(true);
    setFavLoading(true);
    try {
      const { outfits } = await api.listOutfits(true);
      setFavorites(outfits);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '画册加载失败', 'err');
    } finally {
      setFavLoading(false);
    }
  }, [showToast]);

  // ── 图片生成(限流时前端自动排队重试,换出口 IP 命中解封窗口)──
  const updatePlan = useCallback((idx: number, patch: Partial<Plan>) => {
    setPlans((prev) => (prev ? prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)) : prev));
  }, []);

  const generateImageForPlan = useCallback(
    async (plan: Plan, idx: number, attempt = 1) => {
      if (!plan.imagePrompt || plan.imageState === 'loading') return;
      updatePlan(idx, { imageState: 'loading' });
      try {
        const cityKey = weather?.city || '模拟温度';
        const { imageUrl } = await api.generateImage(cityKey, idx, '3:4');
        updatePlan(idx, { imageState: 'done', imageUrl });
        void api.me().then(({ user: u }) => setUser(u)).catch(() => {});
      } catch (e) {
        if (e instanceof ApiError && e.data?.error === 'reauth_required') {
          updatePlan(idx, { imageState: 'idle' });
          showToast('授权已过期，正在重新登录…', 'err');
          setTimeout(() => api.login(), 1000);
          return;
        }
        if (e instanceof ApiError && (e.status === 402 || e.data?.error === 'insufficient_credits')) {
          updatePlan(idx, { imageState: 'idle' });
          showToast(e.message || '积分余额不足，请前往主站获取积分', 'err');
          void api.me().then(({ user: u }) => setUser(u)).catch(() => {});
          return;
        }
        const retryable = e instanceof ApiError && e.data?.retryable === true;
        if (retryable && attempt < 3) {
          // 上游 IP 频控:拉开间隔自动重试(每次请求都可能命中不同出口 IP)
          showToast(`上游限流,生图排队中(第 ${attempt + 1} 次尝试)…`);
          setTimeout(
            () => {
              const cur = plansRef.current?.[idx];
              // 方案未变且仍在加载态才继续重试
              if (cur && cur.id === plan.id && cur.imageState === 'loading') {
                void generateImageForPlan(cur, idx, attempt + 1);
              }
            },
            attempt === 1 ? 22_000 : 45_000
          );
          return; // 骨架屏保持旋转
        }
        updatePlan(idx, { imageState: 'failed' });
        showToast(e instanceof Error ? e.message : '生图失败,已优雅降级', 'err');
      }
    },
    [showToast, updatePlan, weather?.city]
  );

  const generateImageFor = useCallback(
    (idx: number) => {
      const plan = plansRef.current?.[idx];
      if (plan) void generateImageForPlan(plan, idx);
    },
    [generateImageForPlan]
  );

  // ── LLM 方案生成(默认优先命中今日该城市缓存;force=true 强制重新生成并覆盖保存)──
  const generate = useCallback(
    async (force = false) => {
      const t = simTemp ?? weather?.temperature;
      if (t == null) {
        showToast('请先定位、搜索城市,或拖动温度刻度尺', 'err');
        return;
      }
      setPlansLoading(true);
      try {
        const baseCtx: WeatherCtx =
          weather ??
          { city: '', temperature: t, feelsLike: null, tempMax: null, tempMin: null, humidity: null, windSpeed: null, desc: '', source: 'manual' };
        const ctx: WeatherCtx = { ...baseCtx, temperature: t };
        const resp = await api.generateOutfits({ ...weatherPayloadFrom(ctx, scene), force });
        const list: Plan[] = resp.plans.map((p) => ({
          ...p,
          id: crypto.randomUUID(),
          imageUrl: p.imageUrl ?? null,
          imageState: p.imageUrl ? ('done' as const) : ('idle' as const),
        }));
        setGenMeta({
          degraded: resp.degraded,
          model: resp.model,
          bandLabel: resp.bandLabel,
          adjustedFeelsLike: resp.adjustedFeelsLike,
        });
        setPlans(list);
        plansRef.current = list;
        setActiveIdx(0);
        setPlansLoading(false);
        if (resp.cached) {
          showToast(`已加载今日「${resp.city || ctx.city}」穿搭记录（点「换一套」可重新生成）`);
        } else {
          showToast(`三套方案已就绪 · 按 ${resp.adjustedFeelsLike}°C 体感规划`);
        }
        if (!resp.cached) {
          void api.me().then(({ user: u }) => setUser(u)).catch(() => {});
        }
        if (!list[0]?.imageUrl) {
          void generateImageForPlan(list[0], 0);
        }
      } catch (e) {
        setPlansLoading(false);
        if (e instanceof ApiError && e.data?.error === 'reauth_required') {
          showToast('授权已过期，正在重新登录…', 'err');
          setTimeout(() => api.login(), 1000);
          return;
        }
        showToast(e instanceof Error ? e.message : '生成失败,请稍后重试', 'err');
      }
    },
    [generateImageForPlan, scene, showToast, simTemp, weather]
  );

  // ── 收藏 / 分享 / 画册操作 ────────────────────────────────
  const favoritePlan = useCallback(
    async (plan: Plan) => {
      const t = simTemp ?? weather?.temperature;
      if (t == null) return;
      try {
        const { outfit } = await api.saveOutfit({
          cityName: weather?.city || '模拟温度',
          temperature: t,
          tempMax: weather?.tempMax ?? null,
          tempMin: weather?.tempMin ?? null,
          weatherDesc: weather?.desc ?? null,
          styleScene: plan.scene,
          title: plan.title,
          layers: plan.layers,
          tips: plan.tips,
          imagePrompt: plan.imagePrompt,
          imageUrl: plan.imageUrl,
        });
        setSavedIds((s) => ({ ...s, [plan.id]: outfit.id }));
        setFavorites((f) => [outfit, ...f]);
        showToast('已收藏到衣橱灵感库');
      } catch (e) {
        showToast(e instanceof Error ? e.message : '收藏失败', 'err');
      }
    },
    [showToast, simTemp, weather]
  );

  const sharePlan = useCallback(
    (plan: Plan) => {
      const t = simTemp ?? weather?.temperature ?? 0;
      const recId = savedIds[plan.id];
      const record: OutfitRecord = {
        id: recId ?? plan.id,
        cityName: weather?.city || '模拟',
        temperature: t,
        tempMax: weather?.tempMax ?? null,
        tempMin: weather?.tempMin ?? null,
        weatherDesc: weather?.desc ?? null,
        styleScene: plan.scene,
        title: plan.title,
        layers: plan.layers,
        tips: plan.tips,
        imagePrompt: plan.imagePrompt,
        imageUrl: plan.imageUrl,
        isFavorite: Boolean(recId),
        createdAt: new Date().toISOString(),
      };
      setShareRecord(record);
    },
    [savedIds, simTemp, weather]
  );

  const unfavorite = useCallback(
    async (r: OutfitRecord) => {
      try {
        await api.setFavorite(r.id, false);
        setFavorites((f) => f.filter((x) => x.id !== r.id));
        setSavedIds((s) => {
          const next = { ...s };
          for (const k of Object.keys(next)) if (next[k] === r.id) delete next[k];
          return next;
        });
        showToast('已从画册移除');
      } catch (e) {
        showToast(e instanceof Error ? e.message : '操作失败', 'err');
      }
    },
    [showToast]
  );

  const removeRecord = useCallback(
    async (r: OutfitRecord) => {
      try {
        await api.deleteOutfit(r.id);
        setFavorites((f) => f.filter((x) => x.id !== r.id));
        showToast('已删除该搭配');
      } catch (e) {
        showToast(e instanceof Error ? e.message : '删除失败', 'err');
      }
    },
    [showToast]
  );

  // ── 渲染 ──────────────────────────────────────────────────
  if (phase === 'boot') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <div className="text-center">
          <motion.p
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="text-3xl font-bold"
          >
            OOTD<span className="text-orange">·</span>气温穿搭镜
          </motion.p>
          <p className="kicker mt-2">WeatherFit</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <>
        <Landing />
        <Toast toast={toast} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-page">
      <Header user={user} favCount={favorites.length} onFavorites={openFavorites} onProfile={() => setProfileOpen(true)} />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 md:px-8 md:pt-8">
        {/* 温感输入区 */}
        <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
            <WeatherPanel
              weather={weather}
              geoStatus={geoStatus}
              simTemp={simTemp}
              onSimTemp={setSimTemp}
              onLocate={locate}
              onCityWeather={(w) => {
                setWeather(w);
                setSimTemp(null);
                setGeoStatus('ready');
                showToast(`${w.city} · 实况 ${Math.round(w.temperature)}°C ${w.desc}`);
                void loadTodayCityCache(w.city);
              }}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <ProfileStrip
              profile={profile}
              scene={scene}
              onScene={setScene}
              onEdit={() => setProfileOpen(true)}
              onGenerate={() => generate(false)}
              generating={plansLoading}
              canGenerate={simTemp != null || weather != null}
            />
          </motion.div>
        </div>

        {/* 画册区 */}
        <div className="mt-10">
          {plansLoading ? (
            <section>
              <p className="kicker">今日穿搭</p>
              <h2 className="mt-1 text-2xl font-bold">正在生成今日穿搭…</h2>
              <div className="card mt-5 p-5 md:p-7">
                <div className="grid gap-6 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] md:gap-9">
                  <FashionLoader lines={GEN_COPY} />
                  <div className="flex flex-col gap-3.5">
                    <div className="shimmer h-9 w-3/4 rounded-xl" />
                    <div className="shimmer h-4 w-1/2 rounded-lg" />
                    <div className="mt-3 space-y-3">
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="shimmer h-7 rounded-lg" style={{ width: `${92 - i * 6}%` }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          ) : plans && genMeta ? (
            <Lookbook
              plans={plans}
              meta={genMeta}
              activeIdx={activeIdx}
              onActive={setActiveIdx}
              onGenerateImage={generateImageFor}
              onFavorite={favoritePlan}
              savedIds={savedIds}
              onShare={sharePlan}
              onRegenerate={() => generate(true)}
              regenerating={plansLoading}
              imagePrice={pricing?.image ?? null}
              userCredits={user.credits ?? null}
            />
          ) : (
            <motion.section
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-card border border-dashed border-ink/15 bg-white/50 px-6 py-16 text-center"
            >
              <p className="text-xl font-bold text-ink/70">设定温度,一键生成今日穿搭</p>
              <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-ink/50">
                已为你读取实时天气,也可以拖动上方刻度尺模拟出差或旅行目的地温度
              </p>
              <div className="mt-5 inline-flex items-center gap-1.5 text-[12px] text-orange-deep">
                <ArrowDown size={14} /> 选择场景并生成今日穿搭
              </div>
            </motion.section>
          )}
        </div>
      </main>

      <ProfileSheet
        open={profileOpen}
        profile={profile}
        onClose={() => setProfileOpen(false)}
        onSaved={(p) => {
          setProfile(p);
          showToast('画像已更新,下次生成将按新偏好推荐');
        }}
        onError={(m) => showToast(m, 'err')}
      />

      <Favorites
        open={favOpen}
        loading={favLoading}
        records={favorites}
        onClose={() => setFavOpen(false)}
        onShare={(r) => setShareRecord(r)}
        onUnfavorite={unfavorite}
        onDelete={removeRecord}
      />

      <ShareCard record={shareRecord} onClose={() => setShareRecord(null)} onError={(m) => showToast(m, 'err')} />

      <Toast toast={toast} />
    </div>
  );
}
