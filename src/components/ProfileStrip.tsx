// ── 风格画像摘要卡 + 场景选择 + 生成 CTA ────────────────────
import { Pencil, Sparkles, Ban } from 'lucide-react';
import { COLD_OPTIONS, GENDER_OPTIONS, SCENE_OPTIONS, STYLE_OPTIONS } from '../lib/constants';
import type { Profile } from '../lib/types';

interface Props {
  profile: Profile;
  scene: string;
  onScene: (s: string) => void;
  onEdit: () => void;
  onGenerate: () => void;
  generating: boolean;
  canGenerate: boolean;
}

export default function ProfileStrip({ profile, scene, onScene, onEdit, onGenerate, generating, canGenerate }: Props) {
  const gender = GENDER_OPTIONS.find((g) => g.id === profile.gender)?.label ?? '—';
  const cold = COLD_OPTIONS.find((c) => c.id === profile.coldSensitivity)?.label ?? '—';
  const styles = profile.preferredStyles
    .map((s) => STYLE_OPTIONS.find((o) => o.id === s)?.label ?? s)
    .join(' / ');

  return (
    <div className="card flex h-full flex-col p-6 md:p-8">
      <div className="flex items-start justify-between">
        <div>
          <p className="kicker">Personal Profile</p>
          <h2 className="mt-1.5 font-display text-xl font-bold">你的风格画像</h2>
        </div>
        <button
          onClick={onEdit}
          className="flex h-9 items-center gap-1.5 rounded-full border border-ink/12 px-3.5 text-[12px] font-medium transition-all hover:border-camel hover:text-camel-deep"
        >
          <Pencil size={13} /> 编辑
        </button>
      </div>

      <div className="mt-5 space-y-3.5 text-[13px] leading-relaxed">
        <div className="flex gap-3">
          <span className="w-16 shrink-0 text-ink/45">身形风格</span>
          <span className="font-medium">
            {gender} · {cold}
          </span>
        </div>
        <div className="flex gap-3">
          <span className="w-16 shrink-0 text-ink/45">偏好风格</span>
          <span className="font-medium">{styles || '未设置'}</span>
        </div>
        <div className="flex gap-3">
          <span className="w-16 shrink-0 text-ink/45">穿搭禁忌</span>
          <span className="flex flex-wrap items-center gap-1.5">
            {profile.blacklistTags.length ? (
              profile.blacklistTags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700/85">
                  <Ban size={11} /> {t}
                </span>
              ))
            ) : (
              <span className="text-ink/45">无(黑名单将强约束注入 AI)</span>
            )}
          </span>
        </div>
      </div>

      <div className="my-5 border-t border-hairline" />

      <p className="kicker-ink">今日场景</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {SCENE_OPTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => onScene(s.id)}
            className={`chip ${scene === s.id ? 'chip-active' : ''}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <button onClick={onGenerate} disabled={generating || !canGenerate} className="btn-primary w-full !py-4">
          {generating ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-oat/40 border-t-oat" />
              正在生成穿搭方案…
            </>
          ) : (
            <>
              <Sparkles size={16} />
              生成今日穿搭方案
            </>
          )}
        </button>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-ink/40">
          LLM 洋葱分层推理 + AI 试衣大片 · 三方案随手切换
        </p>
      </div>
    </div>
  );
}
