// ── Lookbook 穿搭画册:三方案手势滑动手风琴 + 分层拆解 ────────
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  MessageCircleHeart,
  RefreshCw,
  Share2,
  Shuffle,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { Plan } from '../lib/types';
import FashionLoader from './FashionLoader';

interface Meta {
  degraded: boolean;
  model: string | null;
  bandLabel: string;
  adjustedFeelsLike: number;
}

interface Props {
  plans: Plan[];
  meta: Meta;
  activeIdx: number;
  onActive: (i: number) => void;
  onGenerateImage: (idx: number) => void;
  onFavorite: (plan: Plan) => void;
  savedIds: Record<string, string>;
  onShare: (plan: Plan) => void;
  onRegenerate: () => void;
  regenerating: boolean;
}

const LAYER_ROWS: { key: keyof Plan['layers']; label: string; en: string }[] = [
  { key: 'base', label: '内搭', en: 'BASE' },
  { key: 'mid', label: '中层保暖', en: 'MID LAYER' },
  { key: 'outer', label: '外套', en: 'OUTER' },
  { key: 'bottom', label: '下装', en: 'BOTTOM' },
  { key: 'shoes', label: '鞋包', en: 'SHOES & BAG' },
  { key: 'accessories', label: '配饰', en: 'ACCESSORIES' },
];

export default function Lookbook(props: Props) {
  const { plans, meta, activeIdx, onActive } = props;
  const [dir, setDir] = useState(0);

  const go = (next: number, direction: number) => {
    if (next < 0 || next >= plans.length) return;
    setDir(direction);
    onActive(next);
  };

  const plan = plans[activeIdx];
  if (!plan) return null;

  return (
    <section>
      {/* 画册头部 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker">Today's Lookbook</p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">
            {meta.bandLabel} · 三套搭配方案
          </h2>
          <p className="mt-1 text-[12px] text-ink/50">
            体感按 {meta.adjustedFeelsLike}°C 规划 ·
            {meta.degraded ? (
              <span className="ml-1 font-semibold text-apricot">规则引擎模式(LLM 不可用)</span>
            ) : (
              <span className="ml-1 text-camel-deep">{meta.model} 双引擎生成</span>
            )}
          </p>
        </div>

        {/* 方案切换 tab */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => go(activeIdx - 1, -1)}
            disabled={activeIdx === 0}
            aria-label="上一套"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/12 bg-ivory transition-all hover:border-camel disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>
          {plans.map((p, i) => (
            <button
              key={p.id}
              onClick={() => go(i, i > activeIdx ? 1 : -1)}
              className={`relative rounded-full px-3.5 py-2 text-[12px] font-medium transition-all ${
                i === activeIdx ? 'text-oat' : 'text-ink/60 hover:text-ink'
              }`}
            >
              {i === activeIdx && (
                <motion.span
                  layoutId="plan-tab"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                />
              )}
              <span className="relative">方案{i + 1} · {p.scene}</span>
            </button>
          ))}
          <button
            onClick={() => go(activeIdx + 1, 1)}
            disabled={activeIdx === plans.length - 1}
            aria-label="下一套"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/12 bg-ivory transition-all hover:border-camel disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* 主卡片:左右手势滑动切换 */}
      <div className="relative mt-5 overflow-hidden">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={plan.id}
            custom={dir}
            initial="enter"
            animate="center"
            exit="exit"
            variants={{
              enter: (d: number) => ({ x: d >= 0 ? 72 : -72, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d >= 0 ? -72 : 72, opacity: 0 }),
            }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.14}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80) go(activeIdx + 1, 1);
              else if (info.offset.x > 80) go(activeIdx - 1, -1);
            }}
            className="card cursor-grab overflow-hidden p-5 active:cursor-grabbing md:p-7"
          >
            <div className="grid gap-6 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] md:gap-9">
              {/* 左:AI 大片 */}
              <div>
                {plan.imageState === 'loading' && <FashionLoader />}
                {plan.imageState === 'done' && plan.imageUrl && (
                  <motion.div
                    initial={{ opacity: 0, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.7 }}
                    className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-oat"
                  >
                    <img src={plan.imageUrl} alt={plan.title} className="h-full w-full object-cover" />
                    <button
                      onClick={() => props.onGenerateImage(props.activeIdx)}
                      className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 rounded-full bg-ink/80 px-4 py-2 text-[12px] font-medium text-oat opacity-0 backdrop-blur transition-all duration-300 hover:bg-ink group-hover:opacity-100"
                    >
                      <RefreshCw size={13} /> 重新生成
                    </button>
                  </motion.div>
                )}
                {(plan.imageState === 'idle' || plan.imageState === 'failed') && (
                  <div className="relative flex aspect-[3/4] flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-camel-faint via-oat to-mist-faint text-center">
                    <span
                      aria-hidden
                      className="pointer-events-none select-none font-display text-[120px] font-bold italic leading-none text-camel/25"
                    >
                      W
                    </span>
                    <p className="mt-1 px-8 text-[13px] font-medium text-ink/60">
                      {plan.imageState === 'failed' ? '大片生成失败,已优雅降级' : 'AI 试衣大片待生成'}
                    </p>
                    <button onClick={() => props.onGenerateImage(props.activeIdx)} className="btn-camel mt-4 !px-6 !py-2.5 text-[13px]">
                      <Wand2 size={14} />
                      {plan.imageState === 'failed' ? '重试生成' : '生成穿搭大片'}
                    </button>
                  </div>
                )}
              </div>

              {/* 右:标题 + 分层拆解 */}
              <div className="flex min-w-0 flex-col">
                <h3 className="font-display text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">
                  {plan.title}
                </h3>
                {plan.concept && <p className="mt-1.5 text-[13px] italic leading-relaxed text-ink/55">{plan.concept}</p>}

                {plan.violations && plan.violations.length > 0 && (
                  <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-2.5 text-[12px] text-red-700/85">
                    <Ban size={13} className="shrink-0" />
                    已按黑名单自动替换:关键词「{plan.violations.join('、')}」
                  </p>
                )}

                <div className="mt-5 divide-y divide-hairline">
                  {LAYER_ROWS.map((row, i) => (
                    <motion.div
                      key={row.key}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.08 + i * 0.05, duration: 0.45 }}
                      className="flex items-baseline gap-4 py-2.5"
                    >
                      <span className="font-display text-[13px] font-bold italic text-camel">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="w-[74px] shrink-0 text-[12px] font-semibold text-ink/75">
                        {row.label}
                        <span className="mt-0.5 block text-[9px] font-medium tracking-widest2 text-ink/35">{row.en}</span>
                      </span>
                      <span className="min-w-0 flex-1 text-right text-[13.5px] font-medium leading-snug md:text-left">
                        {plan.layers[row.key] || '—'}
                      </span>
                    </motion.div>
                  ))}
                </div>

                {plan.tips && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="mt-4 flex gap-2.5 rounded-2xl bg-mist-faint px-4 py-3.5"
                  >
                    <MessageCircleHeart size={16} className="mt-0.5 shrink-0 text-mist" />
                    <p className="text-[12.5px] leading-relaxed text-ink/70">{plan.tips}</p>
                  </motion.div>
                )}

                {/* 操作行 */}
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <button onClick={() => props.onGenerateImage(props.activeIdx)} className="btn-camel !px-5 !py-2.5 text-[12.5px]">
                    <Sparkles size={14} />
                    {plan.imageState === 'done' ? '重拍大片' : '生成大片'}
                  </button>
                  <button
                    onClick={() => props.onFavorite(plan)}
                    disabled={Boolean(props.savedIds[plan.id])}
                    className="btn-ghost !px-5 !py-2.5 text-[12.5px]"
                  >
                    {props.savedIds[plan.id] ? <BookmarkCheck size={14} className="text-camel-deep" /> : <Bookmark size={14} />}
                    {props.savedIds[plan.id] ? '已入衣橱' : '收藏搭配'}
                  </button>
                  <button onClick={() => props.onShare(plan)} className="btn-ghost !px-5 !py-2.5 text-[12.5px]">
                    <Share2 size={14} /> OOTD 海报
                  </button>
                  <button onClick={props.onRegenerate} disabled={props.regenerating} className="btn-ghost !px-5 !py-2.5 text-[12.5px]">
                    <Shuffle size={14} /> {props.regenerating ? '换装中…' : '换一套'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="mt-3 text-center text-[11px] text-ink/35 md:hidden">← 左右滑动切换方案 →</p>
    </section>
  );
}
