// ── 黑名单强约束:同义词展开 + 层级清洗(LLM 输出的最后一道防线)─
import { bandFor } from './onion';
import type { Layers } from './types';

/** 常见黑名单词 → 同义展开词表(中英) */
const SYNONYM_MAP: Record<string, string[]> = {
  '裙子': ['裙', '连衣裙', '半身裙', '短裙', '长裙', '百褶裙', 'A字裙', 'dress', 'skirt'],
  '连衣裙': ['裙', '连衣裙', 'dress'],
  '半身裙': ['裙', '半身裙', 'skirt'],
  '高跟鞋': ['高跟', '细跟', '猫跟', 'heels', 'stiletto'],
  '紧身裤': ['紧身', 'legging', '打底裤', '骑行裤'],
  '羊毛': ['羊毛', '羊绒', 'wool', 'cashmere', '呢大衣', '毛呢'],
  '荧光色': ['荧光', 'neon', '荧光绿', '荧光橙', '荧光粉'],
  '皮草': ['皮草', 'fur', '貂'],
  '短裤': ['短裤', '热裤', 'shorts'],
  '凉鞋': ['凉鞋', 'sandals', '拖鞋'],
  '羽绒服': ['羽绒', 'puffer', 'down '],
  '亮片': ['亮片', 'sequin', 'bling'],
  '破洞': ['破洞', 'ripped', 'distressed'],
};

/** 把用户黑名单扩展成「关键词匹配表」 */
export function expandBlacklist(tags: string[]): string[] {
  const out = new Set<string>();
  for (const tag of tags) {
    const t = tag.trim();
    if (!t) continue;
    out.add(t);
    for (const [key, syns] of Object.entries(SYNONYM_MAP)) {
      if (t.includes(key)) syns.forEach((s) => out.add(s));
    }
    if (Object.keys(SYNONYM_MAP).some((k) => t.includes(k))) continue;
    // 通用词本身也作为匹配串(如 "logo", "粉色")
    out.add(t);
  }
  return [...out];
}

function hitsAny(text: string, keywords: string[]): string | null {
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    if (kw.length >= 2 && lower.includes(kw.toLowerCase())) return kw;
  }
  return null;
}

const LAYER_KEYS: (keyof Layers)[] = ['base', 'mid', 'outer', 'bottom', 'shoes', 'accessories'];

/**
 * 清洗 LLM(或模板)输出的层级清单:
 * 命中黑名单的层级替换为该温度带的安全默认单品。
 */
export function sanitizeLayers(layers: Layers, blacklistKeywords: string[], temperature?: number): Layers {
  if (!blacklistKeywords.length) return layers;
  const band = bandFor(temperature ?? 15);
  const safe: Layers = {
    base: '纯棉长袖打底衫',
    mid: '燕麦色圆领针织',
    outer: band.keyOuter,
    bottom: '高腰直筒牛仔裤',
    shoes: '极简白色运动鞋',
    accessories: '皮质单肩包',
  };
  const out = { ...layers };
  for (const key of LAYER_KEYS) {
    const text = out[key] || '';
    if (hitsAny(text, blacklistKeywords)) {
      out[key] = safe[key];
    }
  }
  return out;
}

/** 返回命中的黑名单词(用于告知前端降级情况) */
export function violations(layers: Layers, blacklistKeywords: string[]): string[] {
  const found: string[] = [];
  for (const key of LAYER_KEYS) {
    const hit = hitsAny(layers[key] || '', blacklistKeywords);
    if (hit && !found.includes(hit)) found.push(hit);
  }
  return found;
}
