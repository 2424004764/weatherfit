// ── 轻量 Toast ───────────────────────────────────────────────
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ToastData {
  id: number;
  msg: string;
  tone: 'ok' | 'err';
}

export default function Toast({ toast }: { toast: ToastData | null }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-8 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2.5 rounded-full bg-ink/92 px-5 py-3 text-[13px] font-medium text-oat shadow-lift backdrop-blur"
        >
          {toast.tone === 'ok' ? (
            <CheckCircle2 size={16} className="shrink-0 text-camel" />
          ) : (
            <AlertCircle size={16} className="shrink-0 text-apricot" />
          )}
          <span className="max-w-[70vw] truncate">{toast.msg}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
