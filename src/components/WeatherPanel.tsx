// ── 实时温感定位卡:定位/城市搜索 + 大字号气温 + 模拟滑块 ─────
import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin, Search, X } from 'lucide-react';
import { searchCity, fetchWeatherAt } from '../lib/weather';
import type { CityResult } from '../lib/weather';
import type { WeatherCtx } from '../lib/types';
import TempSlider from './TempSlider';
import { bandFor } from '../lib/constants';

interface Props {
  weather: WeatherCtx | null;
  geoStatus: 'idle' | 'locating' | 'ready' | 'error';
  simTemp: number | null;
  onSimTemp: (v: number | null) => void;
  onLocate: () => void;
  onCityWeather: (w: WeatherCtx) => void;
}

export default function WeatherPanel({ weather, geoStatus, simTemp, onSimTemp, onLocate, onCityWeather }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // 城市搜索防抖
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        setResults(await searchCity(query));
        setSearchOpen(true);
      } catch {
        setResults([]);
      }
    }, 420);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pickCity = async (c: CityResult) => {
    setSearchOpen(false);
    setQuery('');
    try {
      const w = await fetchWeatherAt(c.lat, c.lon, c.name);
      onCityWeather(w);
    } catch {
      /* toast 由上层处理 */
    }
  };

  const displayTemp = simTemp ?? weather?.temperature;
  const band = displayTemp != null ? bandFor(displayTemp) : null;
  const isSim = simTemp != null && Math.abs(simTemp - (weather?.temperature ?? 999)) > 0.01;

  return (
    <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#5BA6FF] via-[#3D8BFF] to-[#2563EB] p-6 text-white shadow-[0_12px_32px_rgba(47,124,246,0.35)] md:p-8">
      {/* 装饰性大号温度水印 */}
      {displayTemp != null && (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-10 select-none text-[200px] font-bold leading-none text-white/10"
        >
          {Math.round(displayTemp)}°
        </span>
      )}

      {/* 顶行:城市 + 定位/搜索 */}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-white/90">
          <MapPin size={15} className="text-white" />
          <span className="max-w-[180px] truncate">{weather?.city || (geoStatus === 'locating' ? '定位中…' : '未获取位置')}</span>
          {weather?.source === 'live' && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white">实况</span>
          )}
          {isSim && (
            <span className="rounded-full bg-orange px-2 py-0.5 text-[10px] font-semibold text-white">模拟</span>
          )}
        </div>

        <div className="flex items-center gap-2" ref={boxRef}>
          <div className="relative">
            <div className="flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 backdrop-blur focus-within:border-white">
              <Search size={14} className="shrink-0 text-white/70" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => results.length && setSearchOpen(true)}
                placeholder="搜索城市"
                className="w-24 bg-transparent text-[13px] text-white outline-none placeholder:text-white/60"
              />
              {query && (
                <button onClick={() => setQuery('')} aria-label="清空">
                  <X size={13} className="text-white/70" />
                </button>
              )}
            </div>
            {searchOpen && results.length > 0 && (
              <div className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-2xl bg-white py-1 shadow-lift">
                {results.map((c) => (
                  <button
                    key={`${c.lat},${c.lon}`}
                    onClick={() => pickCity(c)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[13px] text-ink transition-colors hover:bg-page"
                  >
                    <span className="font-medium">{c.name}</span>
                    <span className="text-[11px] text-ink/45">
                      {[c.admin, c.country].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onLocate}
            disabled={geoStatus === 'locating'}
            aria-label="重新定位"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/15 backdrop-blur transition-all hover:bg-white/25 disabled:opacity-50"
          >
            <Crosshair size={15} className={`text-white/85 ${geoStatus === 'locating' ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 主区:大字号气温 */}
      <div className="relative mt-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        {displayTemp != null ? (
          <>
            <div className="flex items-start">
              <span className="text-[72px] font-bold leading-none tracking-tight md:text-[88px]">
                {displayTemp % 1 === 0 ? Math.round(displayTemp) : displayTemp.toFixed(1)}
              </span>
              <span className="mt-2 text-2xl font-medium text-white/60">°C</span>
            </div>
            <div className="pb-2">
              <p className="text-sm font-bold">{weather?.desc || '—'}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-white/75">
                {weather?.tempMin != null && weather?.tempMax != null && (
                  <>
                    最高 {Math.round(weather.tempMax)}° / 最低 {Math.round(weather.tempMin)}°
                    <span className="mx-1.5 text-white/40">|</span>
                  </>
                )}
                {weather?.humidity != null && <>湿度 {weather.humidity}%</>}
                {weather?.windSpeed != null && (
                  <>
                    <span className="mx-1.5 text-white/40">|</span>
                    风速 {Math.round(weather.windSpeed)} km/h
                  </>
                )}
              </p>
            </div>
          </>
        ) : (
          <div className="py-6">
            <p className="text-xl font-bold text-white/95">
              {geoStatus === 'error' ? '定位失败 — 搜索城市或拖动下方滑块' : '正在读取今日气温…'}
            </p>
            <p className="mt-1 text-xs text-white/70">也可以直接在下方刻度尺上模拟任意温度</p>
          </div>
        )}
      </div>

      {/* 温度刻度尺 */}
      <div className="mt-4">
        <TempSlider
          value={simTemp ?? weather?.temperature ?? 15}
          liveTemp={weather?.temperature ?? null}
          onChange={(v) => {
            // 拖回实况温度附近即解除模拟态
            if (weather && Math.abs(v - weather.temperature) < 0.26) onSimTemp(null);
            else onSimTemp(v);
          }}
        />
      </div>

      {/* 温感带提示 */}
      {band && (
        <div className="mt-2 rounded-2xl bg-white/95 px-5 py-4">
          <p className="text-[13px] font-bold text-ink">
            {band.label} · {band.tempLabel} — {band.headline}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink/60">{band.advice}</p>
        </div>
      )}
    </div>
  );
}
