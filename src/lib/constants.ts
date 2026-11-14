// ── 选项常量 & 客户端洋葱温感带 ──────────────────────────────
import type { Cold, Gender } from './types';

export const GENDER_OPTIONS: { id: Gender; label: string; note: string }[] = [
  { id: 'female', label: '女士', note: 'Femme' },
  { id: 'male', label: '男士', note: 'Homme' },
  { id: 'unisex', label: '中性', note: 'Unisex' },
];

export const COLD_OPTIONS: { id: Cold; label: string; note: string }[] = [
  { id: 'cold_sensitive', label: '怕冷星人', note: '体感自动 +3°C 防护' },
  { id: 'normal', label: '正常体质', note: '标准体感' },
  { id: 'heat_sensitive', label: '怕热星人', note: '体感 −3°C 轻盈' },
];

export const STYLE_OPTIONS: { id: string; label: string }[] = [
  { id: 'commute', label: '通勤职场' },
  { id: 'minimalist', label: '极简日系' },
  { id: 'french', label: '复古法式' },
  { id: 'gorpcore', label: '户外山系' },
  { id: 'street', label: '美式高街' },
  { id: 'lazy', label: '舒适慵懒' },
];

export const SCENE_OPTIONS: { id: string; label: string }[] = [
  { id: 'work', label: '日常上班' },
  { id: 'date', label: '周末约会' },
  { id: 'outdoor', label: '轻户外运动' },
  { id: 'home', label: '居家休闲' },
];

export const BLACKLIST_PRESETS: string[] = [
  '裙子', '高跟鞋', '紧身裤', '羊毛', '荧光色', '短裤', '凉鞋', '皮草', '亮片', '破洞',
];

// ── 客户端洋葱温感带(与后端 onion.ts 同步)───────────────────

export interface Band {
  key: string;
  label: string;
  tempLabel: string;
  headline: string;
  advice: string;
  accent: string; // tailwind color class for chip
}

const BANDS: Band[] = [
  { key: 'scorching', label: '盛夏酷暑', tempLabel: '≥28°C', headline: '清凉透气 · 防晒控温', advice: '无袖/短袖打底,亚麻真丝优先;浅色反射阳光,防晒衣随身', accent: 'bg-apricot-faint text-apricot' },
  { key: 'late-summer', label: '夏末初秋', tempLabel: '24~27°C', headline: '短袖 + 薄衬衫随行', advice: '短袖为主,薄衬衫护住肩颈;早晚温差留一件外层', accent: 'bg-apricot-faint text-apricot' },
  { key: 'early-autumn', label: '初秋微凉', tempLabel: '20~23°C', headline: '长袖针织初登场', advice: '长袖T恤+薄针织;下装换长裤,午后可披肩外搭', accent: 'bg-camel-faint text-camel-deep' },
  { key: 'golden-autumn', label: '金秋层次', tempLabel: '15~19°C', headline: '风衣与牛仔外套主场', advice: '衬衫+针织中层,风衣收束比例;围巾作点缀', accent: 'bg-camel-faint text-camel-deep' },
  { key: 'deep-autumn', label: '深秋降温', tempLabel: '10~14°C', headline: '夹克薄羽绒渐进加厚', advice: '毛衣+夹克/薄羽绒双层锁温;高领打底护住颈椎', accent: 'bg-mist-faint text-mist' },
  { key: 'early-winter', label: '初冬御寒', tempLabel: '5~9°C', headline: '羊毛大衣正式登场', advice: '厚毛衣+羊毛大衣,围巾手套全套;下装加厚', accent: 'bg-mist-faint text-mist' },
  { key: 'deep-winter', label: '隆冬保暖', tempLabel: '<5°C', headline: '厚羽绒 + 保暖内层', advice: '保暖内衣+羊绒毛衣+长款厚羽绒;防风第一', accent: 'bg-ink text-oat' },
];

export function bandFor(t: number): Band {
  if (t >= 28) return BANDS[0];
  if (t >= 24) return BANDS[1];
  if (t >= 20) return BANDS[2];
  if (t >= 15) return BANDS[3];
  if (t >= 10) return BANDS[4];
  if (t >= 5) return BANDS[5];
  return BANDS[6];
}

export const BAND_LIST = BANDS;

/** 体质修正(前端预览用) */
export function adjustTemp(t: number, cold: Cold): number {
  if (cold === 'cold_sensitive') return t + 3;
  if (cold === 'heat_sensitive') return t - 3;
  return t;
}
