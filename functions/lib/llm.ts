// ── LLM 文字推理:结构化穿搭方案(OpenAI 兼容接口)─────────────
import { fetchWithRetry } from './httpretry';
import { generateFallbackPlans } from './fallback';
import { bandFor, adjustForConstitution, weatherHint } from './onion';
import { expandBlacklist, sanitizeLayers, violations } from './sanitize';
import type { Env, OutfitPlanRaw, UserProfile } from './types';

export interface OutfitRequest {
  temperature: number;
  tempMax?: number | null;
  tempMin?: number | null;
  humidity?: number | null;
  windSpeed?: number | null;
  weatherDesc?: string | null;
  city?: string | null;
  scene?: string | null;
  variationSeed?: number | null;
}

export interface OutfitResult {
  plans: (OutfitPlanRaw & { violations?: string[] })[];
  degraded: boolean;
  model?: string;
  adjustedFeelsLike: number;
  bandLabel: string;
  bandAdvice: string;
}

/** base url 归一化:允许带或不带 /v1 */
function apiBase(base: string): string {
  const b = base.replace(/\/+$/, '');
  return /\/v\d+$/.test(b) ? b : `${b}/v1`;
}

const SCENE_LABEL: Record<string, string> = {
  work: '职场通勤 / 日常上班',
  date: '周末约会 / 轻社交',
  outdoor: '轻户外运动 / 山野散步',
  home: '居家休闲 / 楼下买菜',
};

function buildSystemPrompt(profile: UserProfile, bandLabel: string, tempLabel: string): string {
  const styleNames: Record<string, string> = {
    commute: '通勤职场', minimalist: '极简日系', french: '复古法式',
    gorpcore: '户外山系 Gorpcore', street: '美式高街', lazy: '舒适慵懒',
  };
  const styles = profile.preferredStyles.map((s) => styleNames[s] || s).join('、') || '极简日系';
  const genderDesc = profile.gender === 'male' ? '男士' : profile.gender === 'unisex' ? '中性风' : '女士';
  const coldDesc =
    profile.coldSensitivity === 'cold_sensitive' ? '怕冷星人(体感偏冷,需要更保暖的层次)' :
    profile.coldSensitivity === 'heat_sensitive' ? '怕热星人(体感偏热,需要更清爽透气)' : '正常体质';
  const blacklist = profile.blacklistTags.length ? profile.blacklistTags.join('、') : '(无)';

  return `你是顶级时尚杂志《VOGUE》级别的穿搭总监,精通"洋葱穿搭法"(Onion Layering)与温感穿衣科学。
当前处于【${bandLabel}】(${tempLabel})。

## 客户画像
- 性别与风格: ${genderDesc}
- 体质: ${coldDesc}
- 偏好风格: ${styles}

## 穿搭黑名单(硬性禁忌,绝对不允许出现)
${blacklist}
> 上述每一项都必须严格规避:推荐单品、材质、颜色、鞋型中不得直接或变体出现黑名单条目。

## 输出要求
为一套天气输出 3 套风格迥异的完整搭配方案,场景定位分别为:
1. "职场通勤" 2. "休闲日常" 3. "极简利落"(若用户指定了场景,则三套都向该场景倾斜但保持风格差异)。

每套方案必须:
- 遵循洋葱穿搭法:内搭→中层→外套的层次逻辑,并给到下装/鞋/配饰完成整身 Look;
- 单品描述具体到「颜色 + 材质 + 版型」(如"燕麦色羊绒高领针织"),单条不超过 22 字;
- 温度对应分层原则参考:≥28°C 清凉透气防晒;22-27°C 短袖+薄衬衫;15-21°C 风衣/针织;10-14°C 夹克/薄羽绒;5-9°C 羊毛大衣+厚毛衣;<5°C 厚羽绒+保暖内层;
- tips:包含温差/体感、防风防雨或防晒提示,不超过 55 字;
- imagePrompt:用英文撰写 60~90 词的文生图提示词,固定句式开头 "Editorial fashion photography of a ${profile.gender === 'male' ? 'male' : profile.gender === 'unisex' ? 'androgynous' : 'female'} model",内容涵盖:每件单品的英文翻译(颜色+材质+版型)、镜头(85mm)、光线(soft natural light / golden hour)、背景(极简街景/影棚)、氛围(fashion magazine aesthetic)、结尾加 "photorealistic, ultra detailed fabric texture, vertical composition, no text, no watermark"。imagePrompt 中同样绝不能出现黑名单物品。

## 输出格式
只输出 JSON,不要任何多余文字或 markdown 代码块,结构如下:
{"plans":[{"scene":"职场通勤","title":"12字以内诗意标题","concept":"一句话风格概念(30字内)","layers":{"base":"…","mid":"…(不需要时填 无)","outer":"…","bottom":"…","shoes":"…","accessories":"…"},"tips":"…","imagePrompt":"…"},{…},{…}]}
titles 三套必须风格化且互不重复,可使用「·」分隔词,如"金秋微风·驼色风衣通勤记"。`;
}

function buildUserPrompt(input: OutfitRequest, feelsLike: number): string {
  const scene = input.scene ? (SCENE_LABEL[input.scene] || input.scene) : '不指定(三套方案覆盖通勤/休闲/极简)';
  return `今日天气实况:
- 城市: ${input.city || '未知'}
- 当前气温: ${input.temperature}°C(体感修正后按 ${feelsLike}°C 规划)
- 最高/最低: ${input.tempMax ?? '?'}°C / ${input.tempMin ?? '?'}°C
- 湿度: ${input.humidity ?? '?'}% · 风速: ${input.windSpeed ?? '?'} km/h
- 天气: ${input.weatherDesc || '未知'}
- 场景: ${scene}
- 变化种子: ${input.variationSeed ?? Date.now()}(请让本次推荐与常见推荐有新鲜差异)

请输出 3 套方案的 JSON。`;
}

interface ChatChoice {
  message?: { content?: string };
}

export async function generatePlans(env: Env, input: OutfitRequest, profile: UserProfile): Promise<OutfitResult> {
  const adjusted = adjustForConstitution(input.temperature, profile.coldSensitivity);
  const band = bandFor(adjusted);
  const baseMeta = {
    adjustedFeelsLike: adjusted,
    bandLabel: band.label,
    bandAdvice: band.advice,
  };

  // LLM 未配置 → 直接规则引擎
  if (!env.AI_BASE_URL || !env.AI_API_KEY || !env.AI_MODEL) {
    const fb = generateFallbackPlans(env, {
      temperature: input.temperature,
      humidity: input.humidity ?? undefined,
      windSpeed: input.windSpeed ?? undefined,
      weatherDesc: input.weatherDesc ?? undefined,
      profile,
      scene: input.scene ?? undefined,
    });
    return { ...fb, adjustedFeelsLike: adjusted, bandLabel: band.label, bandAdvice: band.advice };
  }

  try {
    const url = `${apiBase(env.AI_BASE_URL)}/chat/completions`;
    const resp = await fetchWithRetry(
      url,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.AI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          messages: [
            { role: 'system', content: buildSystemPrompt(profile, band.label, band.tempLabel) },
            { role: 'user', content: buildUserPrompt(input, adjusted) },
          ],
          temperature: 0.85,
          max_tokens: 3600,
        }),
      },
      { attempts: 3, baseDelayMs: 1400, timeoutMs: 50_000 }
    );
    if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    const data = (await resp.json()) as { choices?: ChatChoice[] };
    const content = data.choices?.[0]?.message?.content || '';
    const parsed = extractJson(content);
    if (!parsed || !Array.isArray(parsed.plans) || parsed.plans.length === 0) {
      throw new Error('LLM 返回无法解析为 plans JSON');
    }

    const blacklist = expandBlacklist(profile.blacklistTags);
    const hint = weatherHint(input.humidity ?? 50, input.windSpeed ?? 5, input.weatherDesc ?? '');
    const plans: (OutfitPlanRaw & { violations?: string[] })[] = parsed.plans.slice(0, 3).map((p: any) => {
      const rawLayers = {
        base: String(p.layers?.base ?? '纯棉打底衫'),
        mid: String(p.layers?.mid ?? '无'),
        outer: String(p.layers?.outer ?? band.keyOuter),
        bottom: String(p.layers?.bottom ?? '直筒裤'),
        shoes: String(p.layers?.shoes ?? '白色运动鞋'),
        accessories: String(p.layers?.accessories ?? '极简腕表'),
      };
      const cleaned = sanitizeLayers(rawLayers, blacklist, input.temperature);
      const v = violations(rawLayers, blacklist);
      const tips = String(p.tips ?? '').slice(0, 90) + (hint && !String(p.tips ?? '').includes(hint.slice(0, 6)) ? (String(p.tips) ? ' · ' : '') + hint : '');
      return {
        scene: String(p.scene ?? '穿搭方案'),
        title: String(p.title ?? `${band.label}·层次穿搭`).slice(0, 30),
        concept: String(p.concept ?? '').slice(0, 60),
        layers: cleaned,
        tips: tips.slice(0, 120),
        imagePrompt: String(p.imagePrompt ?? '').slice(0, 900),
        violations: v.length ? v : undefined,
      };
    });

    return { plans, degraded: false, model: env.AI_MODEL, ...baseMeta };
  } catch (err) {
    console.error('generatePlans fallback:', err instanceof Error ? err.message : err);
    const fb = generateFallbackPlans(env, {
      temperature: input.temperature,
      humidity: input.humidity ?? undefined,
      windSpeed: input.windSpeed ?? undefined,
      weatherDesc: input.weatherDesc ?? undefined,
      profile,
      scene: input.scene ?? undefined,
    });
    return { ...fb, adjustedFeelsLike: adjusted, bandLabel: band.label, bandAdvice: band.advice };
  }
}

/** 从 LLM 输出中稳健抽取 JSON(容忍 markdown 围栏与前后缀文本) */
function extractJson(text: string): { plans?: any[] } | null {
  let t = text.trim();
  t = t.replace(/```(?:json)?/gi, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch {
    return null;
  }
}
