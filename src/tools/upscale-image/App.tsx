import { useCallback, useEffect, useMemo, useState } from 'react';
import meta, { MODELS } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate, ProgressBar } from '../../components/kit/ModelGate';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Alert, baseName, downloadBlob, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconStop } from '../../components/kit/icons';

type ModelKey = keyof typeof MODELS;
const MAX_SIDE = 2048;

export default function App() {
  const [modelKey, setModelKey] = useState<ModelKey>('light');
  return <Upscaler key={modelKey} modelKey={modelKey} onModel={setModelKey} />;
}

function Upscaler({ modelKey, onModel }: { modelKey: ModelKey; onModel: (k: ModelKey) => void }) {
  const model = MODELS[modelKey];
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const options = useMemo(() => ({ model: model.id }), [model.id]);
  const w = useModelWorker({ create, repos: [model.id], options });

  const [file, setFile] = useState<File | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; blob: Blob; width: number; height: number; ms: number } | null>(null);
  const [tiles, setTiles] = useState<{ done: number; total: number } | null>(null);
  const [queued, setQueued] = useState(false);
  const [split, setSplit] = useState(50);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const elapsed = useElapsed(w.busy);

  useEffect(() => () => void (srcUrl && URL.revokeObjectURL(srcUrl)), [srcUrl]);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const upscale = useCallback(
    async (bmp: ImageBitmap) => {
      setError(null);
      setResult(null);
      setTiles({ done: 0, total: Math.ceil(bmp.width / 128) * Math.ceil(bmp.height / 128) });
      try {
        const copy = await createImageBitmap(bmp);
        const r = await w.run<{ blob: Blob; width: number; height: number; ms: number }>({ bitmap: copy }, (p: { done: number; total: number }) => setTiles(p), [copy]);
        setResult({ ...r, url: URL.createObjectURL(r.blob) });
        setSplit(50);
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      } finally {
        setTiles(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run],
  );

  const onFile = useCallback(
    async (f: File) => {
      setError(null);
      setResult(null);
      setNote(null);
      try {
        let bmp = await createImageBitmap(f);
        const side = Math.max(bmp.width, bmp.height);
        if (side > MAX_SIDE) {
          const s = MAX_SIDE / side;
          bmp = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * s), resizeHeight: Math.round(bmp.height * s), resizeQuality: 'high' });
          setNote(`Your image was larger than ${MAX_SIDE} px, so it was scaled to ${bmp.width}×${bmp.height} first.`);
        }
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext('2d')!.drawImage(bmp, 0, 0);
        setSrcUrl(c.toDataURL('image/png'));
        setBitmap(bmp);
        setFile(f);
        if (await w.ensure().catch(() => false)) void upscale(bmp);
        else setQueued(true);
      } catch {
        setError('Could not read that image. Try PNG, JPG or WebP.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.ensure, upscale],
  );

  useEffect(() => {
    if (queued && bitmap && w.status === 'ready') {
      setQueued(false);
      void upscale(bitmap);
    }
  }, [queued, bitmap, w.status, upscale]);

  const slow = bitmap && w.device !== 'webgpu' && bitmap.width * bitmap.height > 600_000;

  return (
    <div className="space-y-4">
      <ModelGate
        models={[model]}
        gpu={meta.gpu}
        status={w.status}
        progress={w.progress}
        cached={w.cached}
        device={w.device}
        info={w.info}
        error={w.error}
        onLoad={() => void w.load().catch(() => {})}
        onCancel={w.cancelLoad}
        picker={
          <ModelPicker
            value={modelKey}
            onChange={(k) => onModel(k as ModelKey)}
            options={[
              { key: 'light', model: MODELS.light, blurb: 'Fast. Great for screenshots and illustrations.' },
              { key: 'classical', model: MODELS.classical, blurb: 'Slower, recovers finer texture in photos.' },
            ]}
          />
        }
      />

      {!bitmap && <DropZone accept="image/*" label="Choose an image" onFile={onFile} hint="Best for small images: icons, thumbnails, old photos, screenshots." />}
      {error && <Alert>{error}</Alert>}
      {note && <Alert tone="info">{note}</Alert>}

      {bitmap && srcUrl && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3 text-sm">
            <p className="mr-auto min-w-0 truncate">
              <span className="font-semibold">{file?.name}</span>{' '}
              <span className="text-faint">
                {bitmap.width}×{bitmap.height} → {bitmap.width * 2}×{bitmap.height * 2}
              </span>
            </p>
            <button type="button" className="btn-quiet" onClick={() => { setBitmap(null); setResult(null); setSrcUrl(null); setQueued(false); setNote(null); }} disabled={w.busy}>
              <IconRefresh /> New image
            </button>
            <button type="button" className="btn-primary" disabled={!result} onClick={() => result && downloadBlob(result.blob, `${baseName(file?.name ?? 'image')}-2x.png`)}>
              <IconDownload /> Download PNG
            </button>
          </div>

          <div className="checker relative grid place-items-center p-3 sm:p-6">
            <div className="relative max-h-[70vh] overflow-hidden rounded-lg" style={{ aspectRatio: `${bitmap.width} / ${bitmap.height}`, width: `min(100%, calc(70vh * ${bitmap.width / bitmap.height}))` }}>
              <img src={result?.url ?? srcUrl} alt="Upscaled result" className="absolute inset-0 size-full object-contain" style={{ imageRendering: result ? 'auto' : 'pixelated' }} />
              {result && (
                <>
                  <img src={srcUrl} alt="Original, stretched for comparison" className="absolute inset-0 size-full object-contain" style={{ clipPath: `inset(0 ${100 - split}% 0 0)`, imageRendering: 'pixelated' }} />
                  <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow" style={{ left: `${split}%` }} aria-hidden />
                  <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">Original</span>
                  <span className="pointer-events-none absolute top-2 right-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">2× AI</span>
                </>
              )}
              {!result && (
                <div className="absolute inset-0 grid place-items-center bg-black/30">
                  <div className="card w-64 space-y-2 p-4 text-sm" aria-live="polite">
                    {tiles ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span>
                            Tile {tiles.done} of {tiles.total} · {fmtSeconds(elapsed)}
                          </span>
                          <button type="button" className="btn-quiet min-h-7 px-2 py-0.5" onClick={w.cancelRun}>
                            <IconStop width={14} height={14} /> Stop
                          </button>
                        </div>
                        <ProgressBar value={tiles.done / tiles.total} label="Upscaling progress" />
                        {slow && <p className="text-xs text-faint">Large image on the CPU: this can take a few minutes.</p>}
                      </>
                    ) : (
                      <p>{w.status === 'loading' ? 'Preparing the model…' : queued ? 'Download the model above to upscale.' : 'Starting…'}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          {result && (
            <div className="border-t border-line px-4 py-3">
              <label className="flex items-center gap-3 text-sm text-muted">
                <span className="shrink-0">Compare</span>
                <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="w-full accent-[var(--accent)]" aria-label="Before and after comparison" />
              </label>
              <p className="mt-1 text-xs text-faint">
                {result.width}×{result.height}px · upscaled on your {w.device === 'webgpu' ? 'GPU' : 'CPU'} in {fmtSeconds(result.ms / 1000)} · nothing uploaded
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
