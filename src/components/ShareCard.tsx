// ── OOTD 分享海报:Canvas 杂志封面渲染 + 下载/复制 ────────────
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Copy, Download, ImageOff, Loader2, X } from 'lucide-react';
import type { OutfitRecord } from '../lib/types';

interface Props {
  record: OutfitRecord | null;
  onClose: () => void;
  onError: (msg: string) => void;
}

const W = 1080;
const H = 1720;
const PAD = 84;

async function loadFonts(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load('700 150px "Playfair Display"'),
      document.fonts.load('700 46px "Noto Serif SC"'),
      document.fonts.load('500 28px "Noto Sans SC"'),
      document.fonts.load('600 22px Inter'),
      document.fonts.ready,
    ]);
  } catch {
    /* 字体加载失败时用回退字体 */
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function render(record: OutfitRecord, imgEl: HTMLImageElement | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const canTrack = 'letterSpacing' in ctx;

  // 底色
  ctx.fillStyle = '#F9F8F6';
  ctx.fillRect(0, 0, W, H);

  // ── 刊头 ──
  ctx.textBaseline = 'alphabetic';
  if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '8px';
  ctx.fillStyle = '#A8895F';
  ctx.font = '600 24px Inter, "Noto Sans SC", sans-serif';
  ctx.fillText('WEATHERFIT · OOTD 气温穿搭镜', PAD, PAD + 30);

  // 日期(右上)
  ctx.textAlign = 'right';
  const now = new Date();
  ctx.fillStyle = '#8A867F';
  ctx.font = '500 24px Inter, sans-serif';
  ctx.fillText(`${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`, W - PAD, PAD + 30);
  ctx.textAlign = 'left';

  // 大字号温度
  ctx.fillStyle = '#1A1A1A';
  ctx.font = '700 168px "Playfair Display", Georgia, serif';
  const tempText = `${Math.round(record.temperature)}°`;
  ctx.fillText(tempText, PAD - 6, PAD + 250);

  // 温度旁:城市与天气
  const tempW = ctx.measureText(tempText).width;
  ctx.font = '700 40px "Noto Serif SC", serif';
  ctx.fillStyle = '#1A1A1A';
  ctx.fillText(record.cityName || '一日的温度', PAD + tempW + 36, PAD + 190);
  ctx.font = '500 26px "Noto Sans SC", sans-serif';
  ctx.fillStyle = '#8A867F';
  ctx.fillText(record.weatherDesc || '', PAD + tempW + 36, PAD + 236);

  // 洋葱带标签胶囊
  const bandText = '洋葱穿搭法 · 分层搭配';
  ctx.font = '600 22px "Noto Sans SC", sans-serif';
  const bw = ctx.measureText(bandText).width + 44;
  ctx.fillStyle = '#E9DCC6';
  roundRect(ctx, PAD, PAD + 286, bw, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#6B5335';
  ctx.fillText(bandText, PAD + 22, PAD + 320);

  // ── 主图(白框照片)──
  const imgY = PAD + 380;
  const imgH = 780;
  if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
  ctx.save();
  ctx.shadowColor = 'rgba(26,26,26,0.14)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, PAD - 18, imgY - 18, W - (PAD - 18) * 2, imgH + 36, 24);
  ctx.fill();
  ctx.restore();

  if (imgEl) {
    ctx.save();
    roundRect(ctx, PAD, imgY, W - PAD * 2, imgH, 14);
    ctx.clip();
    drawCover(ctx, imgEl, PAD, imgY, W - PAD * 2, imgH);
    ctx.restore();
  } else {
    ctx.fillStyle = '#F3EAD9';
    roundRect(ctx, PAD, imgY, W - PAD * 2, imgH, 14);
    ctx.fill();
    ctx.fillStyle = '#C5A880';
    ctx.font = 'italic 700 120px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('WF', W / 2, imgY + imgH / 2 + 20);
    ctx.font = '500 26px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#A8895F';
    ctx.fillText('AI 大片待生成 · 文字方案同样优雅', W / 2, imgY + imgH / 2 + 84);
    ctx.textAlign = 'left';
  }

  // ── 标题 ──
  ctx.fillStyle = '#1A1A1A';
  ctx.font = '700 50px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  const titleLines = wrapText(ctx, record.title, W - PAD * 2);
  let ty = imgY + imgH + 96;
  titleLines.slice(0, 2).forEach((l) => {
    ctx.fillText(l, W / 2, ty);
    ty += 66;
  });

  // ── tips ──
  if (record.tips) {
    ctx.font = '400 26px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#8A867F';
    const tipLines = wrapText(ctx, record.tips, W - PAD * 2 - 80).slice(0, 2);
    tipLines.forEach((l) => {
      ctx.fillText(l, W / 2, ty + 4);
      ty += 42;
    });
  }

  // ── 六层拆解(双栏)──
  const rows: { label: string; value: string }[] = [
    { label: '内搭', value: record.layers.base },
    { label: '中层', value: record.layers.mid },
    { label: '外套', value: record.layers.outer },
    { label: '下装', value: record.layers.bottom },
    { label: '鞋包', value: record.layers.shoes },
    { label: '配饰', value: record.layers.accessories },
  ];
  const colW = (W - PAD * 2 - 48) / 2;
  const rowH = 64;
  const gridY = Math.max(ty + 44, H - 380);
  rows.forEach((row, i) => {
    const col = i % 2;
    const r = Math.floor(i / 2);
    const x = PAD + col * (colW + 48);
    const y = gridY + r * rowH;
    ctx.fillStyle = '#A8895F';
    ctx.font = '600 20px "Noto Sans SC", sans-serif';
    if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '4px';
    ctx.fillText(row.label, x, y);
    if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
    ctx.fillStyle = '#1A1A1A';
    ctx.font = '500 26px "Noto Sans SC", sans-serif';
    const lines = wrapText(ctx, row.value, colW - 8).slice(0, 1);
    ctx.fillText(lines[0] ?? '', x, y + 36);
  });

  // ── 页脚 ──
  ctx.fillStyle = '#B9B4AC';
  ctx.font = '500 22px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OOTD · 气温穿搭镜 WeatherFit — 把每一天穿成杂志封面', W / 2, H - 52);
  ctx.textAlign = 'left';

  return canvas;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default function ShareCard({ record, onClose, onError }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!record) return;
    let cancelled = false;
    setRendering(true);
    setDataUrl(null);
    (async () => {
      await loadFonts();
      let imgEl: HTMLImageElement | null = null;
      if (record.imageUrl) {
        try {
          imgEl = await loadImage(record.imageUrl);
        } catch {
          imgEl = null;
        }
      }
      if (cancelled) return;
      const canvas = render(record, imgEl);
      canvasRef.current = canvas;
      setDataUrl(canvas.toDataURL('image/png'));
      setRendering(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [record]);

  const download = () => {
    if (!canvasRef.current || !record) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = `WF-OOTD-${record.temperature}deg-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  };

  const copy = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvasRef.current!.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('blob failed');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    } catch {
      onError('复制失败 — 请长按或右键海报图片保存');
    }
  };

  return (
    <AnimatePresence>
      {record && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 20 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-4 z-[60] mx-auto flex max-w-lg flex-col overflow-hidden rounded-[24px] bg-oat shadow-lift sm:inset-y-6"
          >
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <div>
                <p className="kicker">OOTD Poster</p>
                <h3 className="font-display text-base font-bold">穿搭分享卡片</h3>
              </div>
              <button onClick={onClose} aria-label="关闭" className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/12 bg-ivory">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-hairline/60 p-4">
              {rendering || !dataUrl ? (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3">
                  <Loader2 size={26} className="animate-spin text-camel" />
                  <p className="text-[13px] italic text-ink/55">正在排版你的杂志封面…</p>
                </div>
              ) : (
                <img src={dataUrl} alt="OOTD 分享海报" className="mx-auto w-full max-w-[380px] rounded-xl shadow-lift" />
              )}
            </div>

            <div className="flex gap-2.5 border-t border-hairline px-5 py-4">
              <button onClick={download} disabled={!dataUrl} className="btn-primary flex-1 !py-3 text-[13px]">
                <Download size={15} /> 保存海报
              </button>
              <button onClick={copy} disabled={!dataUrl} className="btn-ghost flex-1 !py-3 text-[13px]">
                <Copy size={15} /> 复制图片
              </button>
            </div>
            <p className="pb-4 text-center text-[11px] text-ink/40">
              <ImageOff size={11} className="mr-1 inline" />
              移动端长按海报图片也可直接保存
            </p>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
