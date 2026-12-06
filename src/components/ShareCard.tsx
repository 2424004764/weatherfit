// ── OOTD 分享海报:Canvas 海报渲染 + 下载/复制 ────────────────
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
const H = 2220; // 加高画布:完整展示 3:4 竖版模特全身大片 + 正文
const PAD = 84;
// 系统中文字体栈(不依赖网络字体,国内直连可用)
const SANS = 'system-ui, "PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';

async function loadFonts(): Promise<void> {
  try {
    await document.fonts.ready;
  } catch {
    /* 就绪探测失败则直接渲染 */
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
  // 竖图优先保住顶部人物头部(纵向偏上对齐,避免裁掉头)
  const offsetY = dh > h ? (h - dh) * 0.1 : (h - dh) / 2;
  ctx.drawImage(img, x + (w - dw) / 2, y + offsetY, dw, dh);
}

function render(record: OutfitRecord, imgEl: HTMLImageElement | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const canTrack = 'letterSpacing' in ctx;

  // 底色
  ctx.fillStyle = '#F5F7FA';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  // ── 头部:天气蓝渐变卡(大温度 + 城市 + 标签)──
  const HEAD_X = 24;
  const HEAD_Y = 24;
  const HEAD_H = 360;
  const grad = ctx.createLinearGradient(HEAD_X, HEAD_Y, W - HEAD_X, HEAD_Y + HEAD_H);
  grad.addColorStop(0, '#5BA6FF');
  grad.addColorStop(0.55, '#3D8BFF');
  grad.addColorStop(1, '#2563EB');
  ctx.save();
  ctx.shadowColor = 'rgba(47,124,246,0.35)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = grad;
  roundRect(ctx, HEAD_X, HEAD_Y, W - HEAD_X * 2, HEAD_H, 32);
  ctx.fill();
  ctx.restore();

  // 刊头
  if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '6px';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `600 28px ${SANS}`;
  ctx.fillText('WEATHERFIT · OOTD 气温穿搭镜', PAD, HEAD_Y + 78);

  // 日期(右上)
  ctx.textAlign = 'right';
  const now = new Date();
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = `500 28px ${SANS}`;
  ctx.fillText(`${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`, W - PAD, HEAD_Y + 78);
  ctx.textAlign = 'left';

  // 大字号温度(白色加粗)
  if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 168px ${SANS}`;
  const tempText = `${Math.round(record.temperature)}°`;
  ctx.fillText(tempText, PAD - 6, HEAD_Y + 248);

  // 温度旁:城市与天气
  const tempW = ctx.measureText(tempText).width;
  ctx.font = `700 46px ${SANS}`;
  ctx.fillText(record.cityName || '今日穿搭', PAD + tempW + 36, HEAD_Y + 190);
  ctx.font = `400 30px ${SANS}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(record.weatherDesc || '', PAD + tempW + 36, HEAD_Y + 240);

  // 洋葱带标签胶囊(白色半透明)
  const bandText = '洋葱穿搭法 · 分层搭配';
  ctx.font = `600 26px ${SANS}`;
  const bw = ctx.measureText(bandText).width + 56;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, PAD, HEAD_Y + 282, bw, 60, 30);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(bandText, PAD + 28, HEAD_Y + 322);

  // ── 主图(圆角照片,3:4 竖版比例完整展示全身)──
  const imgY = HEAD_Y + HEAD_H + 44;
  const imgH = 1140;
  if (imgEl) {
    ctx.save();
    ctx.shadowColor = 'rgba(23,43,88,0.16)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, PAD, imgY, W - PAD * 2, imgH, 20);
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, PAD, imgY, W - PAD * 2, imgH, 20);
    ctx.clip();
    drawCover(ctx, imgEl, PAD, imgY, W - PAD * 2, imgH);
    ctx.restore();
  } else {
    ctx.fillStyle = '#EAF2FE';
    roundRect(ctx, PAD, imgY, W - PAD * 2, imgH, 20);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8AB4FF';
    ctx.font = `800 110px ${SANS}`;
    ctx.fillText('OOTD', W / 2, imgY + imgH / 2 + 12);
    ctx.font = `500 30px ${SANS}`;
    ctx.fillStyle = '#2F7CF6';
    ctx.fillText('AI 大片待生成 · 文字方案同样精彩', W / 2, imgY + imgH / 2 + 80);
    ctx.textAlign = 'left';
  }

  // ── 标题 ──
  ctx.fillStyle = '#182129';
  ctx.font = `700 58px ${SANS}`;
  ctx.textAlign = 'center';
  const titleLines = wrapText(ctx, record.title, W - PAD * 2);
  let ty = imgY + imgH + 88;
  titleLines.slice(0, 2).forEach((l) => {
    ctx.fillText(l, W / 2, ty);
    ty += 76;
  });

  // ── tips ──
  if (record.tips) {
    ctx.font = `400 30px ${SANS}`;
    ctx.fillStyle = '#7A8496';
    const tipLines = wrapText(ctx, record.tips, W - PAD * 2 - 60).slice(0, 2);
    tipLines.forEach((l) => {
      ctx.fillText(l, W / 2, ty + 4);
      ty += 46;
    });
  }

  // ── 六层拆解(双栏,橙色标签)──
  const rows: { label: string; value: string }[] = [
    { label: '内搭', value: record.layers.base },
    { label: '中层', value: record.layers.mid },
    { label: '外套', value: record.layers.outer },
    { label: '下装', value: record.layers.bottom },
    { label: '鞋包', value: record.layers.shoes },
    { label: '配饰', value: record.layers.accessories },
  ];
  const colW = (W - PAD * 2 - 40) / 2;
  const rowH = 84;
  const gridY = Math.max(ty + 52, H - 470);
  rows.forEach((row, i) => {
    const col = i % 2;
    const r = Math.floor(i / 2);
    const x = PAD + col * (colW + 40);
    const y = gridY + r * rowH;
    ctx.fillStyle = '#FF7A00';
    ctx.font = `700 26px ${SANS}`;
    if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '4px';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, x, y);
    if (canTrack) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
    ctx.fillStyle = '#182129';
    ctx.font = `500 31px ${SANS}`;
    const lines = wrapText(ctx, row.value, colW - 4).slice(0, 1);
    ctx.fillText(lines[0] ?? '', x, y + 44);
  });

  // ── 页脚 ──
  ctx.fillStyle = '#8A94A6';
  ctx.font = `500 26px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('OOTD · 气温穿搭镜 WeatherFit — 每天出门,穿搭不纠结', W / 2, H - 60);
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
            className="fixed inset-4 z-[60] mx-auto flex max-w-lg flex-col overflow-hidden rounded-[24px] bg-page shadow-lift sm:inset-y-6"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <p className="kicker">分享海报</p>
                <h3 className="text-base font-bold">穿搭分享卡片</h3>
              </div>
              <button onClick={onClose} aria-label="关闭" className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/12 bg-white">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-line/60 p-4">
              {rendering || !dataUrl ? (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3">
                  <Loader2 size={26} className="animate-spin text-orange" />
                  <p className="text-[13px] text-ink/55">正在生成分享海报…</p>
                </div>
              ) : (
                  <img src={dataUrl} alt="OOTD 分享海报" className="mx-auto w-full max-w-[400px] rounded-xl shadow-lift" />
              )}
            </div>

            <div className="flex gap-2.5 border-t border-line px-5 py-4">
              <button onClick={download} disabled={!dataUrl} className="btn-primary flex-1 !py-3 text-[13px]">
                <Download size={15} /> 保存海报
              </button>
              <button onClick={copy} disabled={!dataUrl} className="btn-ghost flex-1 !py-3 text-[13px]">
                <Copy size={15} /> 复制图片
              </button>
            </div>
            <p className="pb-4 text-center text-[12px] text-ink/50">
              <ImageOff size={12} className="mr-1 inline" />
              移动端长按海报图片也可直接保存
            </p>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
