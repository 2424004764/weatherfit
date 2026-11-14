// ── 身形与风格画像设置(底部抽屉弹层)─────────────────────────
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, Check, Plus, X } from 'lucide-react';
import { BLACKLIST_PRESETS, COLD_OPTIONS, GENDER_OPTIONS, STYLE_OPTIONS } from '../lib/constants';
import { api } from '../lib/api';
import type { Cold, Gender, Profile } from '../lib/types';

interface Props {
  open: boolean;
  profile: Profile;
  onClose: () => void;
  onSaved: (p: Profile) => void;
  onError: (msg: string) => void;
}

export default function ProfileSheet({ open, profile, onClose, onSaved, onError }: Props) {
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [cold, setCold] = useState<Cold>(profile.coldSensitivity);
  const [styles, setStyles] = useState<string[]>(profile.preferredStyles);
  const [blacklist, setBlacklist] = useState<string[]>(profile.blacklistTags);
  const [customTag, setCustomTag] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setGender(profile.gender);
      setCold(profile.coldSensitivity);
      setStyles(profile.preferredStyles);
      setBlacklist(profile.blacklistTags);
      setCustomTag('');
    }
  }, [open, profile]);

  const toggleStyle = (id: string) =>
    setStyles((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(0, 6)));

  const addTag = (t: string) => {
    const tag = t.trim().slice(0, 20);
    if (tag && !blacklist.includes(tag)) setBlacklist((b) => [...b, tag]);
    setCustomTag('');
  };

  const save = async () => {
    setSaving(true);
    try {
      const { profile: saved } = await api.saveProfile({
        gender,
        coldSensitivity: cold,
        preferredStyles: styles,
        blacklistTags: blacklist,
      });
      onSaved(saved);
      onClose();
    } catch (e) {
      onError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-oat shadow-lift md:bottom-4 md:rounded-[28px]"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-oat/95 px-6 py-4 backdrop-blur md:px-8">
              <div>
                <p className="kicker">Personal Profile</p>
                <h2 className="font-display text-lg font-bold">身形与风格设置</h2>
              </div>
              <button onClick={onClose} aria-label="关闭" className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/12 bg-ivory">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-7 px-6 py-6 md:px-8">
              {/* 性别身材 */}
              <section>
                <p className="kicker-ink mb-2.5">性别与身材</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {GENDER_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setGender(g.id)}
                      className={`rounded-2xl border px-3 py-3.5 text-center transition-all ${
                        gender === g.id ? 'border-camel bg-camel-faint' : 'border-ink/12 bg-ivory hover:border-ink/30'
                      }`}
                    >
                      <p className="text-sm font-semibold">{g.label}</p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-widest text-ink/40">{g.note}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* 耐寒体质 */}
              <section>
                <p className="kicker-ink mb-2.5">耐寒体质(体感自动修正)</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {COLD_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCold(c.id)}
                      className={`rounded-2xl border px-3 py-3.5 text-center transition-all ${
                        cold === c.id ? 'border-camel bg-camel-faint' : 'border-ink/12 bg-ivory hover:border-ink/30'
                      }`}
                    >
                      <p className="text-sm font-semibold">{c.label}</p>
                      <p className="mt-0.5 text-[11px] text-ink/45">{c.note}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* 偏好风格 */}
              <section>
                <p className="kicker-ink mb-2.5">偏好风格(可多选)</p>
                <div className="flex flex-wrap gap-2">
                  {STYLE_OPTIONS.map((s) => (
                    <button key={s.id} onClick={() => toggleStyle(s.id)} className={`chip ${styles.includes(s.id) ? 'chip-active' : ''}`}>
                      {styles.includes(s.id) && <Check size={12} />}
                      {s.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* 黑名单 */}
              <section>
                <p className="kicker-ink mb-2.5">穿搭禁忌 / 黑名单(强约束注入 AI 提示词)</p>
                <div className="flex flex-wrap gap-2">
                  {blacklist.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700/85">
                      <Ban size={12} />
                      {t}
                      <button onClick={() => setBlacklist((b) => b.filter((x) => x !== t))} aria-label={`移除 ${t}`}>
                        <X size={12} className="opacity-60 hover:opacity-100" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {BLACKLIST_PRESETS.filter((p) => !blacklist.includes(p)).map((p) => (
                    <button key={p} onClick={() => addTag(p)} className="chip !border-dashed">
                      <Plus size={12} /> {p}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex h-10 items-center gap-2 rounded-full border border-ink/12 bg-ivory px-4 focus-within:border-camel">
                  <input
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addTag(customTag)}
                    placeholder="自定义禁忌,如:不穿皮草、拒绝logo…"
                    className="w-full bg-transparent text-[13px] outline-none placeholder:text-ink/35"
                  />
                  <button onClick={() => addTag(customTag)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-oat" aria-label="添加禁忌">
                    <Plus size={14} />
                  </button>
                </div>
              </section>

              <button onClick={save} disabled={saving} className="btn-primary w-full !py-4">
                {saving ? '保存中…' : '保存画像'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
