// ── 洋葱穿衣算法:科学温感对照带 ──────────────────────────────

export interface OnionBand {
  key: string;
  label: string; // 季节带名称
  tempLabel: string; // 温度区间文案
  headline: string; // 该温度的关键词
  advice: string; // 分层要点(中文,给用户)
  palette: string; // 英文色板(注入生图 prompt)
  keyOuter: string; // 安全默认外套(黑名单替换用)
}

export const BANDS: OnionBand[] = [
  {
    key: 'scorching',
    label: '盛夏酷暑',
    tempLabel: '28°C 以上',
    headline: '清凉透气 · 防晒控温',
    advice: '无袖/短袖打底,亚麻与真丝优先;防晒衣随身,浅色反射阳光',
    palette: 'ivory linen, sand beige and cool white tones',
    keyOuter: '轻量防晒开衫',
  },
  {
    key: 'late-summer',
    label: '夏末初秋',
    tempLabel: '24 ~ 27°C',
    headline: '短袖 + 薄衬衫随行',
    advice: '短袖为主,薄衬衫/防晒衫护住肩颈;早晚温差留一件外层',
    palette: 'oat milk, olive and light camel tones',
    keyOuter: '薄衬衫外套',
  },
  {
    key: 'early-autumn',
    label: '初秋微凉',
    tempLabel: '20 ~ 23°C',
    headline: '长袖针织初登场',
    advice: '长袖T恤+薄针织/卫衣;下装换长裤,披肩式外搭应对午后',
    palette: 'warm taupe, cream knit and muted caramel tones',
    keyOuter: '针织开衫',
  },
  {
    key: 'golden-autumn',
    label: '金秋层次',
    tempLabel: '15 ~ 19°C',
    headline: '风衣与牛仔外套主场',
    advice: '衬衫+针织中层,风衣/牛仔外套收束比例;围巾可作点缀',
    palette: 'camel trench, olive twill and cream tones',
    keyOuter: '经典驼色风衣',
  },
  {
    key: 'deep-autumn',
    label: '深秋降温',
    tempLabel: '10 ~ 14°C',
    headline: '夹克薄羽绒渐进加厚',
    advice: '毛衣+夹克/薄羽绒双层锁温;高领打底护住颈椎',
    palette: 'charcoal wool, espresso leather and deep camel tones',
    keyOuter: '薄羽绒/西装呢外套',
  },
  {
    key: 'early-winter',
    label: '初冬御寒',
    tempLabel: '5 ~ 9°C',
    headline: '羊毛大衣正式登场',
    advice: '厚毛衣+羊毛大衣/棉服,围巾手套全套;下装加绒或加厚',
    palette: 'wool camel coat, charcoal scarf and cream sweater tones',
    keyOuter: '羊毛呢大衣',
  },
  {
    key: 'deep-winter',
    label: '隆冬硬核保暖',
    tempLabel: '5°C 以下',
    headline: '厚羽绒 + 保暖内层',
    advice: '保暖内衣+羊绒毛衣+长款厚羽绒;三层锁温,防风为第一要务',
    palette: 'long black down coat, grey cashmere and ivory snow tones',
    keyOuter: '长款厚羽绒服',
  },
];

export function bandFor(tempCelsius: number): OnionBand {
  if (tempCelsius >= 28) return BANDS[0];
  if (tempCelsius >= 24) return BANDS[1];
  if (tempCelsius >= 20) return BANDS[2];
  if (tempCelsius >= 15) return BANDS[3];
  if (tempCelsius >= 10) return BANDS[4];
  if (tempCelsius >= 5) return BANDS[5];
  return BANDS[6];
}

/** 体质对体感温度的修正 */
export function adjustForConstitution(temp: number, coldSensitivity: string): number {
  if (coldSensitivity === 'cold_sensitive') return temp + 3; // 怕冷 → 按更暖规划(等效体感更冷)
  if (coldSensitivity === 'heat_sensitive') return temp - 3;
  return temp;
}

/** 生成温感贴士片段 */
export function weatherHint(humidity: number, windSpeed: number, weatherDesc: string): string {
  const parts: string[] = [];
  if (windSpeed >= 25) parts.push('风力较大,外层务必防风');
  else if (windSpeed >= 12) parts.push('有微风,建议防风外套');
  if (humidity >= 75) parts.push('湿度偏高,选透气面料');
  if (/雨|Rain|Drizzle|雪|Snow/i.test(weatherDesc)) parts.push('有降水可能,记得防水');
  return parts.join(' · ');
}
