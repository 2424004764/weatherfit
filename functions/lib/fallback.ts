// ── 规则引擎降级:LLM 不可用时按洋葱算法直出 3 套方案 ──────────
import { bandFor, adjustForConstitution, weatherHint } from './onion';
import type { OnionBand } from './onion';
import { sanitizeLayers, expandBlacklist } from './sanitize';
import type { Env, OutfitPlanRaw, UserProfile } from './types';

interface SceneTemplate {
  scene: string;
  title: (band: OnionBand) => string;
  concept: string;
  layers: (band: OnionBand, gender: string) => {
    base: string; mid: string; outer: string; bottom: string; shoes: string; accessories: string;
  };
}

const FEMALE = ['女子', 'woman', 'her'];
const MALE = ['男子', 'man', 'his'];

const TEMPLATES: SceneTemplate[] = [
  {
    scene: '职场通勤',
    title: (b) => `${b.label}·通勤${b.keyOuter}`,
    concept: '以利落剪裁与大地色系,稳住会议室里的从容气场',
    layers: (b, g) => {
      const female = g === 'female';
      return {
        base: female ? '米白真丝衬衫' : '浅蓝牛津纺衬衫',
        mid: b.key === 'scorching' || b.key === 'late-summer' ? '无(单层通勤)' : '燕麦色羊绒针织背心',
        outer: b.keyOuter,
        bottom: female ? '九分烟管西裤' : '垂感直筒西裤',
        shoes: female ? '尖头乐福鞋' : '德比皮鞋',
        accessories: '极简钢带腕表 + 托特包',
      };
    },
  },
  {
    scene: '休闲日常',
    title: (b) => `${b.label}·周末漫走穿搭`,
    concept: '松弛有度的日常层次,逛街喝咖啡都自在出片',
    layers: (b, g) => {
      const female = g === 'female';
      return {
        base: female ? '白色宽松长袖T' : '重磅纯棉白T',
        mid: b.key === 'scorching' ? '无' : '燕麦色圆领针织',
        outer: b.key === 'scorching' ? 'UPF防晒衬衫(可收纳)' : '水洗牛仔夹克',
        bottom: female ? '高腰直筒牛仔裤' : '卡其工装休闲裤',
        shoes: '小白鞋 / 复古德训鞋',
        accessories: '帆布托特包 + 棒球帽',
      };
    },
  },
  {
    scene: '极简利落',
    title: (b) => `${b.label}·同色系极简穿搭`,
    concept: '一整套同色系高级质感,少即是多的编辑审美',
    layers: (b, g) => {
      const female = g === 'female';
      return {
        base: female ? '燕麦色高领针织' : '烟灰色高领针织',
        mid: b.key.startsWith('deep') || b.key === 'early-winter' ? '羊绒围巾(同色系)' : '无',
        outer: b.key === 'scorching' ? '亚麻薄外套(敞开穿)' : '极简长款呢大衣',
        bottom: female ? '阔腿垂感西装裤' : '锥形九分裤',
        shoes: '极简切尔西靴',
        accessories: '牛皮纸袋包 + 细框眼镜',
      };
    },
  },
];

export function generateFallbackPlans(
  env: Env,
  input: {
    temperature: number;
    humidity?: number;
    windSpeed?: number;
    weatherDesc?: string;
    profile: UserProfile;
    scene?: string;
  }
): { plans: OutfitPlanRaw[]; degraded: true; adjustedFeelsLike: number; band: string } {
  const { profile } = input;
  const adjusted = adjustForConstitution(input.temperature, profile.coldSensitivity);
  const band = bandFor(adjusted);
  const genderWord = profile.gender === 'male' ? 'male' : profile.gender === 'unisex' ? 'androgynous' : 'female';
  const genderAdj = profile.gender === 'male' ? MALE[1] : FEMALE[1];
  const g = profile.gender;

  const blacklist = expandBlacklist(profile.blacklistTags);
  const hint = weatherHint(input.humidity ?? 50, input.windSpeed ?? 5, input.weatherDesc ?? '');
  const styleNote = profile.preferredStyles.length
    ? `偏好风格:${profile.preferredStyles.join(' / ')}`
    : '偏好风格:极简日常';

  const plans: OutfitPlanRaw[] = TEMPLATES.map((t) => {
    const layers = sanitizeLayers(t.layers(band, g), blacklist);
    return {
      scene: t.scene,
      title: t.title(band),
      concept: t.concept,
      layers,
      tips: [`${band.tempLabel} ${band.headline}`, band.advice, hint].filter(Boolean).join(' · '),
      imagePrompt: `Editorial fashion photography of a ${genderWord} model, ${band.palette}, wearing layered outfit: ${layers.outer.toLowerCase()}, ${layers.mid === '无' ? layers.base.toLowerCase() : layers.base.toLowerCase() + ' layered under knit'}, ${layers.bottom.toLowerCase()}, ${layers.shoes.toLowerCase()}. Full body shot, natural light, clean minimalist city background, fashion magazine aesthetic, ultra detailed fabric texture, vertical composition, photorealistic, no text, no watermark`,
    };
  });

  void genderAdj; // 模板内已按性别分支
  void styleNote;
  return { plans, degraded: true, adjustedFeelsLike: adjusted, band: band.label };
}

export function fallbackNotConfigured(env: Env): boolean {
  return !env.AI_BASE_URL || !env.AI_API_KEY || !env.AI_MODEL;
}
