// ── 衣橱灵感画册:右侧抽屉 ───────────────────────────────────
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, ImageOff, Share2, Shirt, Trash2, X } from 'lucide-react';
import type { OutfitRecord } from '../lib/types';

interface Props {
  open: boolean;
  loading: boolean;
  records: OutfitRecord[];
  onClose: () => void;
  onShare: (r: OutfitRecord) => void;
  onUnfavorite: (r: OutfitRecord) => void;
  onDelete: (r: OutfitRecord) => void;
}

function fmtDate(iso: string): string {
  try {
    const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export default function Favorites({ open, loading, records, onClose, onShare, onUnfavorite, onDelete }: Props) {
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
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-oat shadow-lift"
          >
            <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
              <div>
                <p className="kicker">My Wardrobe</p>
                <h2 className="font-display text-lg font-bold">衣橱灵感画册 · {records.length}</h2>
              </div>
              <button onClick={onClose} aria-label="关闭" className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/12 bg-ivory">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {loading ? (
                <div className="grid grid-cols-2 gap-3.5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="shimmer aspect-[3/4] rounded-2xl" />
                  ))}
                </div>
              ) : records.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-camel-faint text-camel-deep">
                    <Heart size={24} />
                  </div>
                  <p className="mt-4 font-display text-base font-bold">画册还空着</p>
                  <p className="mt-1.5 max-w-[240px] text-[12.5px] leading-relaxed text-ink/50">
                    生成穿搭后点击「收藏搭配」,心仪的 Look 就会归档于此
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5">
                  {records.map((r) => (
                    <div key={r.id} className="card group overflow-hidden !p-0">
                      <div className="relative aspect-[3/4] overflow-hidden bg-camel-faint">
                        {r.imageUrl ? (
                          <img src={r.imageUrl} alt={r.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-camel/50">
                            <ImageOff size={28} strokeWidth={1.4} />
                          </div>
                        )}
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-ivory/90 px-2.5 py-1 font-display text-[12px] font-bold shadow-card">
                          {Math.round(r.temperature)}°C
                        </span>
                        {/* hover 操作 */}
                        <div className="absolute inset-x-2.5 bottom-2.5 flex justify-end gap-1.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <button onClick={() => onShare(r)} aria-label="生成海报" className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/85 text-oat backdrop-blur hover:bg-ink">
                            <Share2 size={13} />
                          </button>
                          <button onClick={() => onUnfavorite(r)} aria-label="取消收藏" className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/85 text-oat backdrop-blur hover:bg-ink">
                            <Heart size={13} />
                          </button>
                          <button onClick={() => onDelete(r)} aria-label="删除" className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600/85 text-white backdrop-blur hover:bg-red-600">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      <div className="px-3.5 py-3">
                        <p className="truncate text-[13px] font-semibold" title={r.title}>{r.title}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink/45">
                          <Shirt size={11} /> {[r.cityName, fmtDate(r.createdAt)].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
