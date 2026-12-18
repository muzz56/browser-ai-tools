import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import meta, { MODELS } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate, useCapabilities } from '../../components/kit/ModelGate';
import { Compare } from '../../components/kit/Compare';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Alert, baseName, downloadBlob, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconStop } from '../../components/kit/icons';

type ModelKey = keyof typeof MODELS;
const FILLS = [
  { key: 'none', label: 'Transparent' },
  { key: '#ffffff', label: 'White' },
  { key: '#000000', label: 'Black' },
  { key: '#e6e8ec', label: 'Studio grey' },
] as const;

export default function App() {
  const caps = useCapabilities();
  const [modelKey, setModelKey] = useState<ModelKey | null>(null);
  useEffect(() => {
    if (caps && !modelKey) setModelKey('ormbg');
  }, [caps, modelKey]);
  if (!modelKey) return null;
  return <Remover key={modelKey} modelKey={modelKey} onModel={setModelKey} />;
}

function Remover({ modelKey, onModel }: { modelKey: ModelKey; onModel: (k: ModelKey) => void }) {
  const model = MODELS[modelKey];
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const options = useMemo(() => ({ model: model.id }), [model.id]);
  const w = useModelWorker({ create, repos: [model.id], options });

  const [file, setFile] = useState<File | null>(null);
  const [original, setOriginal] = useState<ImageBitmap | null>(null);
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null);
  const [fill, setFill] = useState<string>('none');
  const [view, setView] = useState<'compare' | 'result' | 'original'>('compare');
  const [error, setError] = useState<string | null>(null);
  const [ms, setMs] = useState(0);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const elapsed = useElapsed(w.busy);

  const [queued, setQueued] = useState<ImageBitmap | null>(null);

  const process = useCallback(
    async (f: File) => {
      setError(null);
      setCutout(null);
      setFile(f);
      let bmp: ImageBitmap;
      try {
        bmp = await createImageBitmap(f);
      } catch {
        setError('Could not read that image. Try a PNG, JPG or WebP file.');
        return;
      }
      setOriginal(bmp);
      if (await w.ensure().catch(() => false)) void removeBg(bmp);
      else setQueued(bmp);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.ensure],
  );

  useEffect(() => {
    if (w.status === 'ready' && queued) {
      setQueued(null);
      void removeBg(queued);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status, queued]);

  const removeBg = useCallback(
    async (bmp: ImageBitmap) => {
      try {
        const forWorker = await createImageBitmap(bmp);
        const out = await w.run<{ mask: Uint8ClampedArray; width: number; height: number; ms: number }>({ bitmap: forWorker }, undefined, [forWorker]);
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(bmp, 0, 0);
        const img = ctx.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < out.mask.length; i++) img.data[i * 4 + 3] = out.mask[i];
        ctx.putImageData(img, 0, 0);
        setCutout(c);
        setMs(out.ms);
        setView('compare');
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message || 'Something went wrong.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run],
  );

  // Paint the result (with the chosen fill) and the original into their canvases.
  const origRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = previewRef.current;
    if (!c || !cutout) return;
    c.width = cutout.width;
    c.height = cutout.height;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (fill !== 'none') {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(cutout, 0, 0);
  }, [cutout, fill, view]);
  useEffect(() => {
    const c = origRef.current;
    if (!c || !original) return;
    c.width = original.width;
    c.height = original.height;
    c.getContext('2d')!.drawImage(original, 0, 0);
  }, [original, cutout, view]);

  const exportImage = useCallback(async () => {
    if (!cutout || !file) return;
    const c = document.createElement('canvas');
    c.width = cutout.width;
    c.height = cutout.height;
    const ctx = c.getContext('2d')!;
    if (fill !== 'none') {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(cutout, 0, 0);
    const type = fill === 'none' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), type, 0.92));
    downloadBlob(blob, `${baseName(file.name)}-${fill === 'none' ? 'cutout.png' : 'background.jpg'}`);
  }, [cutout, file, fill]);

  const showPreview = !!original;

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
              { key: 'ormbg', model: MODELS.ormbg, blurb: 'People, products and pets. The all-rounder.' },
              { key: 'modnet', model: MODELS.modnet, blurb: 'Tiny and instant. Made for portraits and selfies.' },
            ]}
          />
        }
      />

      {!showPreview && <DropZone accept="image/*" label="Choose an image" onFile={process} hint="PNG, JPG, WebP or a pasted screenshot." disabled={w.status === 'loading'} />}

      {error && <Alert>{error}</Alert>}

      {showPreview && original && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line p-3">
            <div className="flex rounded-lg border border-line bg-bg p-0.5" role="group" aria-label="View">
              {(['compare', 'result', 'original'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`min-h-8 rounded-md px-3 text-sm font-medium capitalize transition ${view === v ? 'bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--line)]' : 'text-muted hover:text-fg'}`}
                  disabled={!cutout}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1" role="group" aria-label="Background fill">
              {FILLS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  title={f.label}
                  aria-label={`${f.label} background`}
                  aria-pressed={fill === f.key}
                  onClick={() => setFill(f.key)}
                  disabled={!cutout}
                  className={`grid size-11 place-items-center rounded-md transition disabled:opacity-40 sm:size-9 ${fill === f.key ? 'ring-2 ring-accent' : 'hover:bg-surface-2'}`}
                >
                  <span className={`size-6 rounded-[4px] border border-line-strong ${f.key === 'none' ? 'checker' : ''}`} style={f.key === 'none' ? undefined : { background: f.key }} />
                </button>
              ))}
              <label
                className={`relative grid size-11 cursor-pointer place-items-center rounded-md transition sm:size-9 ${fill.startsWith('#') && !FILLS.some((f) => f.key === fill) ? 'ring-2 ring-accent' : 'hover:bg-surface-2'} ${!cutout ? 'pointer-events-none opacity-40' : ''}`}
                title="Custom colour"
              >
                <span
                  className="size-6 rounded-[4px] border border-line-strong"
                  style={{ background: fill.startsWith('#') && !FILLS.some((f) => f.key === fill) ? fill : 'conic-gradient(from 90deg, #e5484d, #f5a524, #30a46c, #2f5bff, #e5484d)' }}
                />
                <span className="sr-only">Custom background colour</span>
                <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" onChange={(e) => setFill(e.target.value)} disabled={!cutout} />
              </label>
            </div>
            <div className="ml-auto flex gap-2">
              <button type="button" className="btn-quiet" onClick={() => { setOriginal(null); setCutout(null); setFile(null); setQueued(null); setError(null); }}>
                <IconRefresh /> New image
              </button>
              <button type="button" className="btn-primary" onClick={exportImage} disabled={!cutout}>
                <IconDownload /> Download {fill === 'none' ? 'PNG' : 'JPG'}
              </button>
            </div>
          </div>
          <div className="checker relative grid place-items-center p-3 sm:p-6">
            {cutout && view !== 'original' ? (
              <Compare
                aspect={original.width / original.height}
                enabled={view === 'compare'}
                labels={['Original', 'Cut-out']}
                before={<canvas ref={origRef} className="size-full" aria-hidden />}
                after={<canvas ref={previewRef} className="size-full" role="img" aria-label="Image with the background removed" />}
              />
            ) : (
              <div className="relative overflow-hidden rounded-md" style={{ aspectRatio: String(original.width / original.height), width: `min(100%, calc(68vh * ${original.width / original.height}))` }}>
                <canvas ref={origRef} className={`size-full transition-opacity duration-200 ${!cutout ? 'opacity-60' : ''}`} role="img" aria-label="Your original image" />
                {!cutout && <div className="shimmer absolute inset-0" aria-hidden />}
              </div>
            )}
            {!cutout && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                <div className="rise flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm shadow-[var(--shadow)]" aria-live="polite">
                  {queued && w.status !== 'loading'
                    ? 'Download the model above to remove the background.'
                    : w.status === 'loading'
                      ? 'Preparing the model…'
                      : w.busy
                        ? <span className="font-mono tabular-nums">Removing background · {fmtSeconds(elapsed)}</span>
                        : error
                          ? 'That didn’t work. See the message above.'
                          : 'Starting…'}
                  {w.busy && (
                    <button type="button" className="btn-quiet min-h-8 px-2 py-1" onClick={w.cancelRun}>
                      <IconStop width={16} /> Stop
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
          {cutout && (
            <p className="flex flex-wrap gap-x-3 border-t border-line px-4 py-2.5 font-mono text-xs text-faint tabular-nums">
              <span>{cutout.width}×{cutout.height}px</span>
              <span>{w.device === 'webgpu' ? 'GPU' : 'CPU'} · {fmtSeconds(ms / 1000)}</span>
              <span className="text-ok">nothing uploaded</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
