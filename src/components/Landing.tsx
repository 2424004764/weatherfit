// ── Landing:访客时尚 Hero(轮播大片 + 温感带 + 特性)──────────
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bookmark, Sparkles, ThermometerSun } from 'lucide-react';
import { api } from '../lib/api';
import { BAND_LIST } from '../lib/constants';

const SLIDES = [
  { src: '/lookbook/hero-trench.jpg', temp: '17°', label: '金秋 · 驼色风衣与阔檐帽' },
  { src: '/lookbook/winter-blue.jpg', temp: '3°', label: '隆冬 · 大衣与围巾的蓝调' },
  { src: '/lookbook/camel-man.jpg', temp: '8°', label: '初冬 · 男士驼色大衣' },
  { src: '/lookbook/autumn-man.jpg', temp: '18°', label: '深秋 · 通勤西装层次' },
  { src: '/lookbook/beige-commute.jpg', temp: '15°', label: '金秋 · 米色通勤日记' },
  { src: '/lookbook/summer-white.webp', temp: '31°', label: '盛夏 · 一袭白色轻盈' },
];

const FEATURES = [
  {
    icon: ThermometerSun,
    title: '科学温感引擎',
    desc: '洋葱穿搭法 × 体质修正,从 −20°C 到 40°C 逐度拆解该穿什么',
  },
  {
    icon: Sparkles,
    title: 'AI 穿搭大片',
    desc: 'LLM 拆解层次、文生图实时生成杂志级上身效果图,一键换装重拍',
  },
  {
    icon: Bookmark,
    title: '衣橱灵感画册',
    desc: '收藏每一套心动搭配,自动渲染 OOTD 分享海报,长按即存',
  },
];

export default function Landing() {
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    SLIDES.forEach((s) => {
      const img = new Image();
      img.src = s.src;
    });
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSlide((i) => (i + 1) % SLIDES.length), 4000);
    return () => clearInterval(t);
  }, []);

  const cur = SLIDES[slide];

  return (
    <div className="paper-grain min-h-screen bg-oat">
      {/* 顶栏 */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-xl font-bold tracking-tight">OOTD</span>
          <span className="hidden text-sm text-ink/70 sm:inline">气温穿搭镜</span>
          <span className="kicker hidden md:inline">WeatherFit</span>
        </div>
        <button onClick={api.login} className="btn-primary !px-6 !py-2.5 text-[13px]">
          登录 / 注册
        </button>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 md:grid-cols-2 md:px-8 md:pt-12 lg:gap-16">
        {/* 左:文案 */}
        <div className="order-2 md:order-1">
          <p className="kicker">WeatherFit · Editorial OOTD Mirror</p>
          <h1 className="mt-5 font-display text-[40px] font-bold leading-[1.12] tracking-tightest md:text-[56px]">
            不再为换季
            <br />
            乱穿衣烦恼
            <span className="text-camel">。</span>
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ink/65">
            精准匹配气温与体感,洋葱穿搭法逐层拆解;
            <br className="hidden md:block" />
            一键生成专属穿搭大片,把每一天穿成杂志封面。
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button onClick={api.login} className="btn-primary group">
              立即登录体验定制穿搭
              <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
            </button>
            <span className="text-xs text-ink/45">OAuth 安全登录 · 数据云端同步</span>
          </div>

          {/* 温感带 */}
          <div className="mt-12 hidden md:block">
            <p className="kicker-ink mb-3">科学温感对照 · Onion Layers</p>
            <div className="flex flex-wrap gap-2">
              {BAND_LIST.map((b) => (
                <span
                  key={b.key}
                  className="rounded-full border border-ink/10 bg-ivory px-3 py-1.5 text-[11px] text-ink/60"
                >
                  <span className="font-semibold text-ink/85">{b.tempLabel}</span>
                  <span className="mx-1.5 text-hairline">|</span>
                  {b.headline}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 右:轮播大片 */}
        <div className="order-1 md:order-2">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[520px]">
            {/* 背景装饰 */}
            <div className="absolute -left-4 -top-4 h-full w-full rounded-[28px] bg-camel-faint" />
            <div className="absolute -bottom-4 -right-4 h-full w-full rounded-[28px] bg-mist-faint" />

            <div className="card absolute inset-0 overflow-hidden !rounded-[24px]">
              <AnimatePresence mode="popLayout">
                <motion.img
                  key={cur.src}
                  src={cur.src}
                  alt={cur.label}
                  initial={{ opacity: 0, scale: 1.04 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.1, ease: [0.32, 0.72, 0, 1] }}
                  className="kenburns absolute inset-0 h-full w-full object-cover"
                />
              </AnimatePresence>

              {/* 温度角标 */}
              <div className="absolute left-5 top-5 flex items-baseline gap-1 rounded-full bg-ivory/90 px-4 py-2 shadow-card backdrop-blur">
                <span className="font-display text-2xl font-bold">{cur.temp}</span>
                <span className="text-[11px] text-ink/60">{cur.label}</span>
              </div>

              {/* 轮播指示器 */}
              <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-1.5">
                {SLIDES.map((s, i) => (
                  <button
                    key={s.src}
                    onClick={() => setSlide(i)}
                    aria-label={`查看第${i + 1}张`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === slide ? 'w-6 bg-ivory' : 'w-1.5 bg-ivory/50'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 特性 */}
      <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-20 md:grid-cols-3 md:px-8">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ delay: i * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="card p-7"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-camel-faint text-camel-deep">
              <f.icon size={20} strokeWidth={1.8} />
            </div>
            <h3 className="mt-5 font-display text-lg font-bold">{f.title}</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-ink/60">{f.desc}</p>
          </motion.div>
        ))}
      </section>

      <footer className="border-t border-hairline py-8 text-center text-xs text-ink/40">
        OOTD · 气温穿搭镜 WeatherFit — 洋葱穿搭法 × AI 视觉生成 · OAuth Secured
      </footer>
    </div>
  );
}
