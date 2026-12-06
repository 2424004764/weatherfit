// ── 温度刻度尺滑块(−20°C ~ 40°C)────────────────────────────
import { useCallback, useMemo, useRef } from 'react';
import { Snowflake, Sun } from 'lucide-react';

const MIN = -20;
const MAX = 40;

interface Props {
  value: number;
  liveTemp: number | null; // 今日实况标记
  onChange: (v: number) => void;
}

function clamp(v: number): number {
  return Math.min(MAX, Math.max(MIN, v));
}

export default function TempSlider({ value, liveTemp, onChange }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const pct = ((value - MIN) / (MAX - MIN)) * 100;
  const livePct = liveTemp != null ? ((clamp(liveTemp) - MIN) / (MAX - MIN)) * 100 : null;

  const valueFromClientX = useCallback(
    (clientX: number): number => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return value;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return Math.round((MIN + ratio * (MAX - MIN)) * 2) / 2;
    },
    [value]
  );

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    onChange(valueFromClientX(e.clientX));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    onChange(valueFromClientX(e.clientX));
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  const ticks = useMemo(() => {
    const arr: { v: number; major: boolean }[] = [];
    for (let v = MIN; v <= MAX; v += 2) arr.push({ v, major: v % 10 === 0 });
    return arr;
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 5 : 0.5;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(clamp(value - step));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(clamp(value + step));
    }
  };

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold text-white/85">
          <Snowflake size={13} /> −20°C
        </span>
        <span className="text-[11px] text-white/70">气温自由模拟 · 拖动即刻预览穿搭</span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-white/85">
          40°C <Sun size={13} />
        </span>
      </div>

      {/* 轨道 */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="模拟温度"
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={value}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="relative cursor-pointer touch-none py-6 outline-none"
      >
        {/* 刻度尺 */}
        <div className="absolute inset-x-0 top-1/2 h-8 -translate-y-1/2">
          {ticks.map((t) => (
            <div
              key={t.v}
              className="absolute bottom-1/2 w-px -translate-y-full bg-white"
              style={{
                left: `${((t.v - MIN) / (MAX - MIN)) * 100}%`,
                height: t.major ? 14 : 7,
                opacity: t.major ? 0.55 : 0.3,
              }}
            />
          ))}
          {ticks
            .filter((t) => t.major)
            .map((t) => (
              <span
                key={`label-${t.v}`}
                className="absolute top-full mt-1.5 -translate-x-1/2 text-[10px] font-medium text-white/75"
                style={{ left: `${((t.v - MIN) / (MAX - MIN)) * 100}%` }}
              >
                {t.v}°
              </span>
            ))}
        </div>

        {/* 渐变主轨:冷蓝 → 青 → 黄 → 橙 → 红 */}
        <div
          className="h-2.5 w-full rounded-full ring-1 ring-white/40"
          style={{
            background:
              'linear-gradient(90deg,#3D8BFF 0%,#00C2A8 30%,#FFD34D 55%,#FF9A3D 78%,#FF4D5E 100%)',
          }}
        />

        {/* 今日实况标记(与滑块值接近时自动隐藏,避免重叠) */}
        {livePct != null && Math.abs(value - (liveTemp ?? 0)) >= 3 && (
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${livePct}%` }}
          >
            <div className="h-4 w-4 rounded-full border-2 border-white bg-orange shadow" />
            <span className="absolute left-1/2 top-7 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-ink">
              实况 {liveTemp}°
            </span>
          </div>
        )}

        {/* 拖动滑块 */}
        <div
          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pct}%` }}
        >
          <div className="relative flex flex-col items-center">
            <div className="mb-2 rounded-full bg-orange px-3 py-1 text-sm font-bold text-white shadow-lift">
              {value % 1 === 0 ? value : value.toFixed(1)}°C
            </div>
            <div className="h-7 w-7 rounded-full border-[3px] border-orange bg-white shadow-lift ring-4 ring-white/30" />
          </div>
        </div>
      </div>
    </div>
  );
}
