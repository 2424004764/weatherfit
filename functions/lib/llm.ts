// ── LLM 文字推理:统一走主站 AI 网关(OpenAI 兼容接口)─────────
import { fetchWithRetry } from './httpretry';
import { bandFor, adjustForConstitution, weatherHint } from './onion';
import { expandBlacklist, sanitizeLayers, violations } from './sanitize';
import type { Env, OutfitPlanRaw, UserProfile } from './types';

const DEFAULT_GATEWAY_BASE_URL = 'https://tool.fologde.com/api/ai-gateway/v1';
const DEFAULT_GATEWAY_LLM_GROUP = 'weatherfit:outfit';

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

function modelEthnicityForCity(city?: string | null): string {
  const c = (city ?? '').trim();
  if (!c) return 'young Chinese';
  if (/东京|大阪|京都|札幌|福冈|横滨|名古屋|冲绳|tokyo|osaka|kyoto|sapporo|fukuoka/i.test(c)) {
    return 'young Japanese';
  }
  if (/首尔|釜山|济州|仁川|seoul|busan|jeju/i.test(c)) {
    return 'young Korean';
  }
  if (/纽约|洛杉矶|旧金山|芝加哥|西雅图|伦敦|巴黎|柏林|罗马|米兰|马德里|悉尼|墨尔本|多伦多|温哥华|new york|london|paris|berlin|milan|sydney|toronto/i.test(c)) {
    return 'young local';
  }
  if (/[\u4e00-\u9fa5]/.test(c)) {
    return 'young Chinese';
  }
  return 'young local';
}

function buildSystemPrompt(profile: UserProfile, bandLabel: string, tempLabel: string, city?: string | null): string {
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
  const ethnicity = modelEthnicityForCity(city);
  const genderWord = profile.gender === 'male' ? 'male' : profile.gender === 'unisex' ? 'androgynous' : 'female';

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
为一套天气输出 3 套风格迥异的完整搭配方案:
- 3 套方案的 scene 字段(4字以内短标签)必须互不重复,用于前端 Tab 区分风格!
  * 未指定场景时,分别为 "职场通勤"、"休闲日常"、"极简利落";
  * 若用户指定了场景(如"日常上班"/"周末约会"/"轻户外运动"/"居家休闲"),三套都服务该场景但 scene 标签必须写出不同风格细分(例如上班用 "干练通勤"、"松弛通勤"、"极简通勤";约会用 "氛围约会"、"清爽轻奢"、"松弛逛街"),严禁三套填一模一样的 scene!

每套方案必须:
- 严格按体感温度控制穿衣层数(严禁高温硬凑三层!):
  * ≥26°C(盛夏/炎热):只能单层清凉透气穿搭,mid 必须填 "无",outer 必须填 "无"(绝对不要推荐西装/夹克/开衫叠穿,空调房建议只写在 tips 里);
  * 22~25°C(温暖):最多两层,mid 必须填 "无",outer 可选极薄衬衫/防晒衣或填 "无";
  * 15~21°C(微凉):两层为主(内搭+风衣/薄外套/针织开衫),mid 通常填 "无";
  * 10~14°C(偏冷):内搭+中层/夹克或薄羽绒;
  * <10°C(寒冷):启用完整洋葱三层(保暖内搭+厚毛衣/抓绒中层+大衣/厚羽绒外套);
- 单品描述具体到「颜色 + 材质 + 版型」(如"燕麦色亚麻短袖衬衫"),单条不超过 22 字;
- tips:包含温差/体感、防风防雨或防晒提示,不超过 55 字;
- imagePrompt:用英文撰写 60~90 词的文生图提示词,固定句式开头 "Editorial fashion photography of a ${ethnicity} ${genderWord} model",模特长相与气质必须符合所在城市所属国家(例如中国城市必须是中国年轻模特,黑发自然东亚面孔,严禁生成欧美面孔),内容严格与 layers 一致(layers 中为"无"的层级绝不能画出来!),涵盖每件单品的英文翻译(颜色+材质+版型)、镜头(85mm)、光线(soft natural light / golden hour)、背景(符合当地城市气质的极简街景/影棚)、氛围(fashion magazine aesthetic)、结尾加 "photorealistic, ultra detailed fabric texture, vertical composition, no text, no watermark"。imagePrompt 中同样绝不能出现黑名单物品。

## 输出格式
只输出 JSON,不要任何多余文字或 markdown 代码块,结构如下:
{"plans":[{"scene":"职场通勤","title":"12字以内诗意标题","concept":"一句话风格概念(30字内)","layers":{"base":"…","mid":"…(不需要时填 无)","outer":"…(高温不需要时填 无)","bottom":"…","shoes":"…","accessories":"…"},"tips":"…","imagePrompt":"…"},{…},{…}]}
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

export class OAuthReauthError extends Error {
  code = 'reauth_required' as const;
  constructor(message = '主站 AI 网关授权已失效或缺少 ai 权限，请重新登录') {
    super(message);
    this.name = 'OAuthReauthError';
  }
}

export class InsufficientCreditsError extends Error {
  code = 'insufficient_credits' as const;
  constructor(message = '积分余额不足，请前往主站获取或充值积分') {
    super(message);
    this.name = 'InsufficientCreditsError';
  }
}

export async function generatePlans(
  env: Env,
  input: OutfitRequest,
  profile: UserProfile,
  oauthAccessToken: string
): Promise<OutfitResult> {
  const adjusted = adjustForConstitution(input.temperature, profile.coldSensitivity);
  const band = bandFor(adjusted);
  const baseMeta = {
    adjustedFeelsLike: adjusted,
    bandLabel: band.label,
    bandAdvice: band.advice,
  };

  const baseUrl = env.AI_GATEWAY_BASE_URL?.trim() || DEFAULT_GATEWAY_BASE_URL;
  const model = env.AI_GATEWAY_LLM_GROUP?.trim() || DEFAULT_GATEWAY_LLM_GROUP;
  const url = `${apiBase(baseUrl)}/chat/completions`;

  const resp = await fetchWithRetry(
    url,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${oauthAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: buildSystemPrompt(profile, band.label, band.tempLabel, input.city) },
          { role: 'user', content: buildUserPrompt(input, adjusted) },
        ],
        temperature: 0.85,
        max_tokens: 3600,
        response_format: { type: 'json_object' },
      }),
    },
    { attempts: 2, baseDelayMs: 1200, timeoutMs: 50_000 }
  );

  if (resp.status === 401 || resp.status === 403) {
    const bodyText = (await resp.text().catch(() => '')).slice(0, 200);
    throw new OAuthReauthError(`AI 网关鉴权失败(${resp.status})，请重新登录授权${bodyText ? `: ${bodyText}` : ''}`);
  }
  if (resp.status === 402) {
    throw new InsufficientCreditsError('积分余额不足，请前往主站（tool.fologde.com）获取或充值积分');
  }
  if (!resp.ok) {
    throw new Error(`AI 网关返回 HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
  }

  const data = (await resp.json()) as { choices?: ChatChoice[] };
  const content = data.choices?.[0]?.message?.content || '';
  const parsed = extractJson(content);
  if (!parsed || !Array.isArray(parsed.plans) || parsed.plans.length === 0) {
    throw new Error('AI 网关返回内容无法解析为 plans JSON');
  }

  const blacklist = expandBlacklist(profile.blacklistTags);
  const hint = weatherHint(input.humidity ?? 50, input.windSpeed ?? 5, input.weatherDesc ?? '');
  const FALLBACK_STYLES = ['干练利落', '松弛休闲', '极简质感'];
  const seenScenes = new Set<string>();
  const plans: (OutfitPlanRaw & { violations?: string[] })[] = parsed.plans.slice(0, 3).map((p: any, idx: number) => {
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
    let sceneLabel = String(p.scene ?? '').trim() || FALLBACK_STYLES[idx] || `方案${idx + 1}`;
    if (seenScenes.has(sceneLabel)) {
      sceneLabel = FALLBACK_STYLES[idx] || `${sceneLabel}${idx + 1}`;
    }
    seenScenes.add(sceneLabel);
    return {
      scene: sceneLabel,
      title: String(p.title ?? `${band.label}·层次穿搭`).slice(0, 30),
      concept: String(p.concept ?? '').slice(0, 60),
      layers: cleaned,
      tips: tips.slice(0, 120),
      imagePrompt: String(p.imagePrompt ?? '').slice(0, 900),
      violations: v.length ? v : undefined,
    };
  });

  return { plans, degraded: false, model, ...baseMeta };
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
