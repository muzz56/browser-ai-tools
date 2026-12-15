import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import meta, { MODELS } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate, useCapabilities } from '../../components/kit/ModelGate';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Alert, baseName, downloadBlob, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconStop } from '../../components/kit/icons';

type ModelKey = keyof typeof MODELS;
const FILLS = [
  { key: 'none', label: 'Transparent' },
  { key: '#ffffff', label: 'White' },
  { key: '#000000', label: 'Black' },
  { key: '#f3d9c4', label: 'Sand' },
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
  const [view, setView] = useState<'result' | 'original'>('result');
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
        setView('result');
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message || 'Something went wrong.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run],
  );

  // Paint the preview whenever the result, fill or view changes.
  useEffect(() => {
    const c = previewRef.current;
    const src = view === 'original' ? original : cutout;
    if (!c || !src) return;
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (view === 'result' && fill !== 'none') {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(src as CanvasImageSource, 0, 0);
  }, [cutout, original, fill, view]);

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

      {showPreview && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="Preview">
              {(['result', 'original'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1 text-sm font-medium capitalize ${view === v ? 'bg-surface-2 text-fg' : 'text-muted'}`} disabled={!cutout}>
                  {v}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5" role="group" aria-label="Background fill">
              {FILLS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  title={f.label}
                  aria-label={`${f.label} background`}
                  aria-pressed={fill === f.key}
                  onClick={() => setFill(f.key)}
                  disabled={!cutout}
                  className={`size-7 rounded-full border-2 ${fill === f.key ? 'border-accent' : 'border-line'} ${f.key === 'none' ? 'checker' : ''}`}
                  style={f.key === 'none' ? undefined : { background: f.key }}
                />
              ))}
              <label
                className={`relative size-7 cursor-pointer overflow-hidden rounded-full border-2 ${fill.startsWith('#') && !FILLS.some((f) => f.key === fill) ? 'border-accent' : 'border-line'}`}
                title="Custom colour"
                style={{ background: 'conic-gradient(#ff6b6b, #ffd93d, #6bcb77, #4d96ff, #c77dff, #ff6b6b)' }}
              >
                <span className="sr-only">Custom background colour</span>
                <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" onChange={(e) => setFill(e.target.value)} disabled={!cutout} />
              </label>
            </div>
            <div className="ml-auto flex gap-2">
              <button type="button" className="btn-quiet" onClick={() => { setOriginal(null); setCutout(null); setFile(null); setQueued(null); }}>
                <IconRefresh /> New image
              </button>
              <button type="button" className="btn-primary" onClick={exportImage} disabled={!cutout}>
                <IconDownload /> Download {fill === 'none' ? 'PNG' : 'JPG'}
              </button>
            </div>
          </div>
          <div className="checker relative grid min-h-64 place-items-center p-3 sm:p-6">
            <canvas ref={previewRef} className={`max-h-[65vh] max-w-full rounded-lg object-contain ${!cutout ? 'opacity-40' : ''}`} aria-label={cutout ? 'Image with background removed' : 'Original image'} role="img" />
            {!cutout && (
              <div className="absolute inset-0 grid place-items-center">
                <div className="card flex items-center gap-3 px-4 py-3 text-sm shadow-lg" aria-live="polite">
                  <span className="size-2 animate-pulse rounded-full bg-accent" />
                  {queued && w.status !== 'loading'
                    ? 'Download the model above to remove the background.'
                    : w.status === 'loading'
                      ? 'Preparing the model…'
                      : w.busy
                        ? `Removing background… ${fmtSeconds(elapsed)}`
                        : error
                          ? 'Something went wrong.'
                          : 'Starting…'}
                  {w.busy && (
                    <button type="button" className="btn-quiet min-h-8 py-1" onClick={w.cancelRun}>
                      <IconStop width={16} height={16} /> Stop
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
          {cutout && (
            <p className="border-t border-line px-4 py-2 text-xs text-faint">
              {cutout.width}×{cutout.height}px · processed on your {w.device === 'webgpu' ? 'GPU' : 'CPU'} in {fmtSeconds(ms / 1000)} · nothing uploaded
            </p>
          )}
        </div>
      )}
    </div>
  );
}
