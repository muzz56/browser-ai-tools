import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceDetector } from '@mediapipe/tasks-vision';
import { createFaceDetector } from '../../lib/mediapipe';
import { Alert, baseName, downloadBlob, DropZone } from '../../components/kit/io';
import { IconDownload, IconRefresh } from '../../components/kit/icons';

type Style = 'blur' | 'pixel' | 'block';
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  on: boolean;
}

const iou = (a: Box, b: Box) => {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / (a.w * a.h + b.w * b.h - inter || 1);
};

/** Whole image, then a 2×2 and 3×3 grid of overlapping tiles, merged with non-max suppression. */
function findFaces(det: FaceDetector, img: ImageBitmap): Box[] {
  const boxes: (Box & { s: number })[] = [];
  const run = (sx: number, sy: number, sw: number, sh: number) => {
    const c = new OffscreenCanvas(Math.round(sw), Math.round(sh));
    c.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    for (const d of det.detect(c as unknown as HTMLCanvasElement).detections) {
      const b = d.boundingBox!;
      boxes.push({ x: sx + b.originX, y: sy + b.originY, w: b.width, h: b.height, on: true, s: d.categories[0]?.score ?? 0.5 });
    }
  };
  run(0, 0, img.width, img.height);
  for (const n of [2, 3]) {
    const tw = img.width / n, th = img.height / n;
    if (Math.min(tw, th) < 160) continue;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) run(Math.max(0, i * tw - tw * 0.15), Math.max(0, j * th - th * 0.15), Math.min(img.width - i * tw, tw * 1.3), Math.min(img.height - j * th, th * 1.3));
  }
  boxes.sort((a, b) => b.s - a.s);
  const keep: Box[] = [];
  for (const b of boxes) if (keep.every((k) => iou(k, b) < 0.3)) keep.push(b);
  // Pad each face a little so hairlines and chins are covered.
  return keep.map((b) => ({ x: b.x - b.w * 0.15, y: b.y - b.h * 0.25, w: b.w * 1.3, h: b.h * 1.4, on: true }));
}

function render(ctx: CanvasRenderingContext2D, img: ImageBitmap, boxes: Box[], style: Style, outline: boolean) {
  const { width: W, height: H } = img;
  ctx.drawImage(img, 0, 0);
  for (const b of boxes) {
    if (!b.on) continue;
    const x = Math.max(0, b.x), y = Math.max(0, b.y), w = Math.min(W - x, b.w), h = Math.min(H - y, b.h);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.clip();
    if (style === 'block') {
      ctx.fillStyle = '#14110e';
      ctx.fillRect(x, y, w, h);
    } else {
      const k = style === 'pixel' ? Math.max(6, Math.round(Math.max(w, h) / 9)) : Math.max(4, Math.round(Math.max(w, h) / 5));
      const small = new OffscreenCanvas(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)));
      small.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, small.width, small.height);
      ctx.imageSmoothingEnabled = style === 'blur';
      if (style === 'blur') ctx.filter = `blur(${Math.round(Math.max(w, h) / 14)}px)`;
      ctx.drawImage(small, x, y, w, h);
    }
    ctx.restore();
  }
  if (outline)
    for (const b of boxes) {
      ctx.save();
      ctx.setLineDash(b.on ? [] : [8, 6]);
      ctx.lineWidth = Math.max(2, W / 500);
      ctx.strokeStyle = b.on ? '#74e2b5' : '#ff8579';
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
}

export default function App() {
  const [det, setDet] = useState<FaceDetector | null>(null);
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<{ file: File; url: string; img: ImageBitmap; boxes: Box[] }[]>([]);
  const [idx, setIdx] = useState(0);
  const [style, setStyle] = useState<Style>('pixel');
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cur = files[idx];

  const ensure = useCallback(async () => {
    if (det) return det;
    setLoading(true);
    try {
      const d = await createFaceDetector();
      setDet(d);
      return d;
    } finally {
      setLoading(false);
    }
  }, [det]);

  useEffect(() => () => det?.close(), [det]);

  const add = async (list: File[]) => {
    setError(null);
    try {
      const d = await ensure();
      const out: { file: File; url: string; img: ImageBitmap; boxes: Box[] }[] = [];
      for (const f of list.filter((f) => f.type.startsWith('image/'))) {
        const img = await createImageBitmap(f);
        out.push({ file: f, url: URL.createObjectURL(f), img, boxes: findFaces(d, img) });
      }
      setFiles((p) => [...p, ...out]);
      setIdx((i) => (files.length ? i : 0));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !cur) return;
    c.width = cur.img.width;
    c.height = cur.img.height;
    render(c.getContext('2d')!, cur.img, cur.boxes, style, true);
  }, [cur, style]);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!cur) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * cur.img.width;
    const y = ((e.clientY - r.top) / r.height) * cur.img.height;
    const hit = cur.boxes.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    const size = Math.max(cur.img.width, cur.img.height) / 12;
    const boxes = hit >= 0 ? cur.boxes.map((b, i) => (i === hit ? { ...b, on: !b.on } : b)) : [...cur.boxes, { x: x - size / 2, y: y - size * 0.6, w: size, h: size * 1.2, on: true }];
    setFiles((p) => p.map((f, i) => (i === idx ? { ...f, boxes } : f)));
  };

  const save = async (f = cur) => {
    if (!f) return;
    const c = new OffscreenCanvas(f.img.width, f.img.height);
    render(c.getContext('2d') as unknown as CanvasRenderingContext2D, f.img, f.boxes, style, false);
    const type = f.file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    downloadBlob(await c.convertToBlob({ type, quality: 0.92 }), `${baseName(f.file.name)}-blurred.${type === 'image/png' ? 'png' : 'jpg'}`);
  };

  if (!cur)
    return (
      <div className="space-y-4">
        <DropZone accept="image/*" label={loading ? 'Loading the face detector…' : 'Choose photos'} onFile={(f) => void add([f])} hint="You can add more photos after the first one. The model is 230 KB." />
        {error && <Alert>{error}</Alert>}
      </div>
    );

  const on = cur.boxes.filter((b) => b.on).length;
  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Style">
            {(
              [
                ['pixel', 'Pixelate'],
                ['blur', 'Blur'],
                ['block', 'Block'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" className={`choice ${style === k ? 'choice-on' : ''}`} aria-pressed={style === k} onClick={() => setStyle(k)}>
                {l}
              </button>
            ))}
          </div>
          <label className="btn-quiet ml-auto cursor-pointer">
            + Add photos
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => e.target.files && void add([...e.target.files])} />
          </label>
          <button type="button" className="btn-quiet" onClick={() => (setFiles([]), setIdx(0))}>
            <IconRefresh width={16} height={16} /> Start over
          </button>
        </div>
        <div className="grid place-items-center bg-surface-2 p-3 sm:p-5">
          <canvas ref={canvasRef} onClick={click} className="pop-in max-h-[70vh] max-w-full cursor-pointer rounded-2xl" role="img" aria-label={`Photo with ${on} face${on === 1 ? '' : 's'} hidden`} />
        </div>
        {files.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-t border-line p-3" role="group" aria-label="Photos">
            {files.map((f, i) => (
              <button key={i} type="button" onClick={() => setIdx(i)} aria-pressed={i === idx} className={`shrink-0 rounded-xl border-2 p-0.5 ${i === idx ? 'border-accent' : 'border-transparent'}`} aria-label={`Photo ${i + 1}: ${f.file.name}`}>
                <img src={f.url} alt="" className="h-14 w-20 rounded-lg object-cover" />
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
          <p className="mr-auto text-sm text-muted" aria-live="polite">
            {cur.boxes.length ? `${on} of ${cur.boxes.length} faces hidden. Click a face to toggle it, or click elsewhere to add a blur.` : 'No faces found. Click anywhere to add a blur.'}
          </p>
          {files.length > 1 && (
            <button type="button" className="btn-ghost" onClick={() => void Promise.all(files.map((f) => save(f)))}>
              Save all {files.length}
            </button>
          )}
          <button type="button" className="btn-primary" onClick={() => void save()}>
            <IconDownload /> Save photo
          </button>
        </div>
      </div>
    </div>
  );
}
