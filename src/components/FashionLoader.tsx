// ── 时尚等待态:骨架屏 + 轮换文案 ────────────────────────────
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const DEFAULT_LINES = [
  '正在解读温差与体感…',
  '正在按洋葱穿搭法分层…',
  '正在为模特整理衣领…',
  '正在选择街拍机位…',
  '正在渲染面料质感…',
  '上游偶尔限流,我们正在自动排队…',
];

export default function FashionLoader({ lines, aspect = 'aspect-[3/4]' }: { lines?: string[]; aspect?: string }) {
  const copy = lines ?? DEFAULT_LINES;
  const [i, setI] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % copy.length), 2400);
    return () => clearInterval(t);
  }, [copy.length]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl ${aspect}`}>
      <div className="shimmer absolute inset-0" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
        <div className="flex items-end gap-1.5">
          {[0, 1, 2].map((d) => (
            <motion.span
              key={d}
              className="h-2 w-2 rounded-full bg-camel"
              animate={{ y: [0, -8, 0], opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: d * 0.16, ease: 'easeInOut' }}
            />
          ))}
        </div>
        <motion.p
          key={i}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-8 text-center font-display text-[13px] italic text-ink/55"
        >
          {copy[i]}
        </motion.p>
      </div>
    </div>
  );
}
