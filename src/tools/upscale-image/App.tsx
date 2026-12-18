import { useCallback, useEffect, useMemo, useState } from 'react';
import meta, { MODELS } from './meta';
import type { GpuNeed, ModelInfo } from '../types';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate, ProgressBar } from '../../components/kit/ModelGate';
import { Compare } from '../../components/kit/Compare';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Alert, baseName, downloadBlob, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconStop } from '../../components/kit/icons';

export interface UpscaleConfig {
  models: { key: string; model: ModelInfo; blurb: string }[];
  scale: number;
  maxSide: number;
  hint: string;
  resultLabel: string;
  suffix: string;
  gpu: GpuNeed;
  /** Offer saving at the original size (for clean-up rather than enlarging). */
  keepSize?: boolean;
}

const UPSCALE: UpscaleConfig = {
  models: [
    { key: 'light', model: MODELS.light, blurb: 'Fast. Great for screenshots and illustrations.' },
    { key: 'classical', model: MODELS.classical, blurb: 'Slower, recovers finer texture in photos.' },
  ],
  scale: 2,
  maxSide: 2048,
  hint: 'Best for small images: icons, thumbnails, old photos, screenshots.',
  resultLabel: '2× model',
  suffix: '2x',
  gpu: meta.gpu,
};

export default function App() {
  return <UpscaleTool config={UPSCALE} />;
}

export function UpscaleTool({ config }: { config: UpscaleConfig }) {
  const [modelKey, setModelKey] = useState(config.models[0].key);
  return <Upscaler key={modelKey} config={config} modelKey={modelKey} onModel={setModelKey} />;
}

function Upscaler({ config, modelKey, onModel }: { config: UpscaleConfig; modelKey: string; onModel: (k: string) => void }) {
  const model = config.models.find((m) => m.key === modelKey)!.model;
  const { scale: SCALE, maxSide: MAX_SIDE } = config;
  const [keep, setKeep] = useState(!!config.keepSize);
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const options = useMemo(() => ({ model: model.id, scale: SCALE }), [model.id, SCALE]);
  const w = useModelWorker({ create, repos: [model.id], options });

  const [file, setFile] = useState<File | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; blob: Blob; width: number; height: number; ms: number } | null>(null);
  const [tiles, setTiles] = useState<{ done: number; total: number } | null>(null);
  const [queued, setQueued] = useState(false);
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

  const save = async (blob: Blob) => {
    let out = blob;
    if (keep && bitmap) {
      // Clean-up mode: the model's output scaled back down keeps the repairs at the original size.
      const big = await createImageBitmap(blob);
      const c = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(big, 0, 0, bitmap.width, bitmap.height);
      out = await c.convertToBlob({ type: 'image/png' });
    }
    downloadBlob(out, `${baseName(file?.name ?? 'image')}-${keep ? 'restored' : config.suffix}.png`);
  };

  const slow = bitmap && w.device !== 'webgpu' && bitmap.width * bitmap.height > 600_000;

  return (
    <div className="space-y-4">
      <ModelGate
        models={[model]}
        gpu={config.gpu}
        status={w.status}
        progress={w.progress}
        cached={w.cached}
        device={w.device}
        info={w.info}
        error={w.error}
        onLoad={() => void w.load().catch(() => {})}
        onCancel={w.cancelLoad}
        picker={config.models.length > 1 ? <ModelPicker value={modelKey} onChange={onModel} options={config.models} /> : undefined}
      />

      {!bitmap && <DropZone accept="image/*" label="Choose an image" onFile={onFile} hint={config.hint} />}
      {error && <Alert>{error}</Alert>}
      {note && <Alert tone="info">{note}</Alert>}

      {bitmap && srcUrl && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3 text-sm">
            <p className="mr-auto min-w-0 truncate">
              <span className="font-semibold">{file?.name}</span>{' '}
              <span className="font-mono text-xs text-faint tabular-nums">
                {bitmap.width}×{bitmap.height} → {keep ? `${bitmap.width}×${bitmap.height} cleaned` : `${bitmap.width * SCALE}×${bitmap.height * SCALE}`}
              </span>
            </p>
            <button type="button" className="btn-quiet" onClick={() => { setBitmap(null); setResult(null); setSrcUrl(null); setQueued(false); setNote(null); }} disabled={w.busy}>
              <IconRefresh /> New image
            </button>
            {config.keepSize !== undefined && (
              <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-0">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-[var(--accent-fill)]" />
                Keep original size
              </label>
            )}
            <button type="button" className="btn-primary" disabled={!result} onClick={() => result && void save(result.blob)}>
              <IconDownload /> Download PNG
            </button>
          </div>

          <div className="checker relative grid place-items-center p-3 sm:p-6">
            {result ? (
              <Compare
                aspect={bitmap.width / bitmap.height}
                labels={['Original', config.resultLabel]}
                before={<img src={srcUrl} alt="" className="size-full object-contain" style={{ imageRendering: 'pixelated' }} draggable={false} />}
                after={<img src={result.url} alt="Upscaled result" className="size-full object-contain" draggable={false} />}
              />
            ) : (
              <div className="relative overflow-hidden rounded-md" style={{ aspectRatio: `${bitmap.width} / ${bitmap.height}`, width: `min(100%, calc(68vh * ${bitmap.width / bitmap.height}))` }}>
                <img src={srcUrl} alt="Your original image" className="size-full object-contain opacity-60" style={{ imageRendering: 'pixelated' }} />
                <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                  <div className="rise w-72 space-y-2 rounded-lg border border-line bg-surface p-3.5 text-sm shadow-[var(--shadow)]" aria-live="polite">
                    {tiles ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs tabular-nums">
                            Tile {tiles.done}/{tiles.total} · {fmtSeconds(elapsed)}
                          </span>
                          <button type="button" className="btn-quiet min-h-8 px-2 py-0.5" onClick={w.cancelRun}>
                            <IconStop width={14} /> Stop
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
              </div>
            )}
          </div>
          {result && (
            <p className="flex flex-wrap gap-x-3 border-t border-line px-4 py-2.5 font-mono text-xs text-faint tabular-nums">
              <span>{result.width}×{result.height}px</span>
              <span>{w.device === 'webgpu' ? 'GPU' : 'CPU'} · {fmtSeconds(result.ms / 1000)}</span>
              <span className="text-ok">nothing uploaded</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
