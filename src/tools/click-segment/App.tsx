import { useCallback, useEffect, useRef, useState } from 'react';
import meta, { MODEL } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Alert, baseName, downloadBlob, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconTrash } from '../../components/kit/icons';

const MAX_SIDE = 2048;
interface Pt {
  x: number;
  y: number;
  positive: boolean;
}
interface Mask {
  mask: Uint8ClampedArray;
  width: number;
  height: number;
  score: number;
  ms: number;
}

/** Mask → canvas with the mask in alpha (soft 1px edge). */
function maskCanvas(m: Mask, w: number, h: number) {
  const small = new OffscreenCanvas(m.width, m.height);
  const id = new ImageData(m.width, m.height);
  for (let i = 0, j = 3; i < m.mask.length; i++, j += 4) id.data[j] = m.mask[i];
  small.getContext('2d')!.putImageData(id, 0, 0);
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.filter = 'blur(0.8px)';
  ctx.drawImage(small, 0, 0, w, h);
  return c;
}

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id] });
  const [file, setFile] = useState<File | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [embedded, setEmbedded] = useState(false);
  const [points, setPoints] = useState<Pt[]>([]);
  const [mask, setMask] = useState<Mask | null>(null);
  const [mode, setMode] = useState<'add' | 'remove'>('add');
  const [error, setError] = useState<string | null>(null);
  const elapsed = useElapsed(w.busy && !embedded);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const decoding = useRef<Pt[] | null>(null);

  const embed = useCallback(
    async (bmp: ImageBitmap) => {
      setError(null);
      try {
        if (!(await w.ensure())) return;
        const copy = await createImageBitmap(bmp);
        await w.run({ op: 'embed', bitmap: copy }, undefined, [copy]);
        setEmbedded(true);
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run, w.ensure],
  );

  useEffect(() => {
    if (bitmap && !embedded && w.status === 'ready' && !w.busy) void embed(bitmap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status, bitmap]);

  // Decode whenever the points change (latest wins; one decode in flight at a time).
  useEffect(() => {
    if (!embedded) return;
    if (!points.length) return setMask(null);
    if (decoding.current) {
      decoding.current = points;
      return;
    }
    const go = async (pts: Pt[]) => {
      decoding.current = pts;
      try {
        const r = await w.run<Mask>({ op: 'decode', points: pts });
        if (decoding.current === pts) setMask(r);
        const next = decoding.current;
        decoding.current = null;
        if (next !== pts) void go(next);
      } catch (e) {
        decoding.current = null;
        setError((e as Error).message);
      }
    };
    void go(points);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, embedded]);

  // Draw photo + tinted mask + click markers.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !bitmap) return;
    c.width = bitmap.width;
    c.height = bitmap.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    if (mask) {
      const mc = maskCanvas(mask, bitmap.width, bitmap.height);
      // Dim everything outside the selection, tint the selection.
      ctx.save();
      ctx.fillStyle = 'rgba(15,10,6,0.55)';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(mc, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.drawImage(bitmap, 0, 0);
      ctx.restore();
      const tint = new OffscreenCanvas(c.width, c.height);
      const tctx = tint.getContext('2d')!;
      tctx.drawImage(mc, 0, 0);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = 'rgba(255,122,61,0.28)';
      tctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(tint, 0, 0);
    }
    const r = Math.max(6, Math.round(Math.max(c.width, c.height) / 110));
    for (const p of points) {
      ctx.beginPath();
      ctx.arc(p.x * c.width, p.y * c.height, r, 0, Math.PI * 2);
      ctx.fillStyle = p.positive ? '#ff7a3d' : '#1d1915';
      ctx.fill();
      ctx.lineWidth = r / 2.5;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  }, [bitmap, mask, points]);

  const onFile = useCallback(async (f: File) => {
    try {
      const src = await createImageBitmap(f);
      const scale = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
      const bmp = scale < 1 ? await createImageBitmap(src, { resizeWidth: Math.round(src.width * scale), resizeHeight: Math.round(src.height * scale), resizeQuality: 'high' }) : src;
      setFile(f);
      setBitmap(bmp);
      setEmbedded(false);
      setPoints([]);
      setMask(null);
      setError(null);
    } catch {
      setError('Could not read that image. Try a JPG, PNG or WebP.');
    }
  }, []);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!embedded) return;
    const r = e.currentTarget.getBoundingClientRect();
    const positive = mode === 'add' && !e.altKey && !e.shiftKey;
    setPoints((p) => [...p, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, positive }]);
  };

  const save = async (kind: 'cutout' | 'mask') => {
    if (!bitmap || !mask) return;
    const mc = maskCanvas(mask, bitmap.width, bitmap.height);
    const out = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = out.getContext('2d')!;
    if (kind === 'mask') {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, out.width, out.height);
      const white = new OffscreenCanvas(out.width, out.height);
      const wctx = white.getContext('2d')!;
      wctx.drawImage(mc, 0, 0);
      wctx.globalCompositeOperation = 'source-in';
      wctx.fillStyle = '#fff';
      wctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(white, 0, 0);
    } else {
      ctx.drawImage(mc, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      ctx.drawImage(bitmap, 0, 0);
    }
    downloadBlob(await out.convertToBlob({ type: 'image/png' }), `${baseName(file?.name ?? 'image')}-${kind}.png`);
  };

  return (
    <div className="space-y-4">
      <ModelGate models={[MODEL]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      {!bitmap && <DropZone accept="image/*" label="Choose a photo" onFile={onFile} hint="Then click the thing you want to cut out." />}
      {error && <Alert>{error}</Alert>}
      {bitmap && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <div className="flex gap-1.5" role="group" aria-label="Click mode">
              <button type="button" className={`choice ${mode === 'add' ? 'choice-on' : ''}`} aria-pressed={mode === 'add'} onClick={() => setMode('add')}>
                <span className="size-2.5 rounded-full bg-accent-fill" aria-hidden /> Add
              </button>
              <button type="button" className={`choice ${mode === 'remove' ? 'choice-on' : ''}`} aria-pressed={mode === 'remove'} onClick={() => setMode('remove')}>
                <span className="size-2.5 rounded-full border-2 border-current" aria-hidden /> Remove
              </button>
            </div>
            <button type="button" className="btn-quiet" onClick={() => setPoints((p) => p.slice(0, -1))} disabled={!points.length}>
              Undo
            </button>
            <button type="button" className="btn-quiet" onClick={() => setPoints([])} disabled={!points.length}>
              <IconTrash width={16} height={16} /> Clear
            </button>
            <button type="button" className="btn-quiet ml-auto" onClick={() => setBitmap(null)}>
              <IconRefresh width={16} height={16} /> New photo
            </button>
          </div>
          <div className="checker relative grid place-items-center p-3 sm:p-5">
            <canvas
              ref={canvasRef}
              onClick={click}
              onContextMenu={(e) => {
                e.preventDefault();
                if (!embedded) return;
                const r = e.currentTarget.getBoundingClientRect();
                setPoints((p) => [...p, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, positive: false }]);
              }}
              className={`max-h-[min(70vh,680px)] max-w-full rounded-2xl ${embedded ? 'cursor-crosshair' : 'opacity-70'}`}
              role="img"
              aria-label={mask ? 'Your photo with the selected object highlighted' : 'Your photo. Click an object to select it.'}
            />
            {!embedded && (
              <p className="absolute inset-x-0 bottom-6 mx-auto w-fit rounded-full bg-surface px-4 py-2 text-sm font-medium shadow-[var(--shadow)]" aria-live="polite">
                {w.busy ? `Reading the photo… ${fmtSeconds(elapsed)}` : w.status === 'ready' ? 'Starting…' : 'Load the model above, then click an object.'}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
            <p className="mr-auto text-sm text-muted" aria-live="polite">
              {!embedded ? '' : !points.length ? 'Click an object to select it. Right-click, Shift-click or Remove mode trims the selection.' : mask ? `Selected · decoded in ${Math.round(mask.ms)} ms · confidence ${Math.round(mask.score * 100)}%` : 'Outlining…'}
            </p>
            <button type="button" className="btn-ghost" onClick={() => void save('mask')} disabled={!mask}>
              Mask
            </button>
            <button type="button" className="btn-primary" onClick={() => void save('cutout')} disabled={!mask}>
              <IconDownload /> Cut-out PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
