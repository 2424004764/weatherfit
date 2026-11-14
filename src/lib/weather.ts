// ── 天气引擎:Open-Meteo(免 Key)+ 定位 + 城市搜索 ─────────────
import type { WeatherCtx } from './types';

const WMO: Record<number, string> = {
  0: '晴', 1: '基本晴', 2: '局部多云', 3: '阴',
  45: '雾', 48: '雾凇',
  51: '毛毛雨', 53: '毛毛雨', 55: '密集毛毛雨',
  56: '冻毛毛雨', 57: '强冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨',
  66: '冻雨', 67: '强冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒',
  80: '阵雨', 81: '阵性中雨', 82: '强阵雨',
  85: '阵雪', 86: '强阵雪',
  95: '雷阵雨', 96: '雷阵雨伴冰雹', 99: '强雷雨冰雹',
};

export function windLabel(kmh: number | null | undefined): string {
  if (kmh == null) return '微风';
  if (kmh < 6) return '静风';
  if (kmh < 12) return '微风';
  if (kmh < 25) return '和风';
  if (kmh < 40) return '强风';
  return '大风';
}

export function describeWeather(code: number, windKmh: number | null): string {
  const w = WMO[code] ?? '多云';
  return `${w} · ${windLabel(windKmh)}`;
}

// ── 定位 ─────────────────────────────────────────────────────

export function getCurrentPosition(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('浏览器不支持定位'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(new Error(err.code === 1 ? '定位权限被拒绝' : '定位失败')),
      { timeout: 10_000, maximumAge: 300_000 }
    );
  });
}

interface BdcResp {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const r = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!r.ok) throw new Error('reverse geocode failed');
    const d = (await r.json()) as BdcResp;
    return d.city || d.locality || d.principalSubdivision || '当前位置';
  } catch {
    return '当前位置';
  }
}

interface OpenMeteoResp {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

export async function fetchWeatherAt(lat: number, lon: number, city?: string): Promise<WeatherCtx> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`;
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error('天气服务暂不可用');
  const d = (await r.json()) as OpenMeteoResp;
  const cur = d.current ?? {};
  const temperature = cur.temperature_2m ?? 0;
  const wind = cur.wind_speed_10m ?? null;
  return {
    city: city ?? '',
    temperature,
    feelsLike: cur.apparent_temperature ?? null,
    tempMax: d.daily?.temperature_2m_max?.[0] ?? null,
    tempMin: d.daily?.temperature_2m_min?.[0] ?? null,
    humidity: cur.relative_humidity_2m ?? null,
    windSpeed: wind,
    desc: describeWeather(cur.weather_code ?? 2, wind),
    source: city ? 'search' : 'live',
  };
}

export async function fetchLiveWeather(): Promise<WeatherCtx> {
  const { lat, lon } = await getCurrentPosition();
  const [weather, city] = await Promise.all([
    fetchWeatherAt(lat, lon),
    reverseGeocode(lat, lon),
  ]);
  return { ...weather, city, source: 'live' };
}

// ── 城市搜索(Open-Meteo Geocoding,免 Key)───────────────────

export interface CityResult {
  name: string;
  country: string;
  admin: string;
  lat: number;
  lon: number;
}

interface GeoResp {
  results?: { name: string; country?: string; admin1?: string; latitude: number; longitude: number }[];
}

export async function searchCity(q: string): Promise<CityResult[]> {
  if (!q.trim()) return [];
  const r = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=5&language=zh&format=json`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!r.ok) return [];
  const d = (await r.json()) as GeoResp;
  return (d.results ?? []).map((x) => ({
    name: x.name,
    country: x.country ?? '',
    admin: x.admin1 ?? '',
    lat: x.latitude,
    lon: x.longitude,
  }));
}
