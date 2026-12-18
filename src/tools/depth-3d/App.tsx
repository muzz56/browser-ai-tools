import { useCallback, useEffect, useRef, useState } from 'react';
import meta, { MODEL } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Parallax, type ParallaxHandle } from '../../components/kit/Parallax';
import { Alert, baseName, downloadBlob, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconRefresh } from '../../components/kit/icons';

const MAX_SIDE = 1600;

type View = '3d' | 'depth' | 'photo';

function recorderType() {
  for (const t of ['video/webm;codecs=vp9', 'video/webm', 'video/mp4']) if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) return t;
  return null;
}

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id] });
  const [file, setFile] = useState<File | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [depth, setDepth] = useState<ImageData | null>(null);
  const [ms, setMs] = useState(0);
  const [view, setView] = useState<View>('3d');
  const [strength, setStrength] = useState(0.035);
  const [focus, setFocus] = useState(0.5);
  const [wiggle, setWiggle] = useState(() => typeof matchMedia !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const elapsed = useElapsed(w.busy);
  const px = useRef<ParallaxHandle>(null);
  const depthCanvas = useRef<HTMLCanvasElement>(null);
  const photoUrl = useRef<string | null>(null);

  const estimate = useCallback(
    async (bmp: ImageBitmap) => {
      setError(null);
      try {
        if (!(await w.ensure())) return;
        const copy = await createImageBitmap(bmp);
        const r = await w.run<{ map: Uint8ClampedArray; width: number; height: number; ms: number }>({ bitmap: copy }, undefined, [copy]);
        const rgba = new Uint8ClampedArray(r.width * r.height * 4);
        for (let i = 0, j = 0; i < r.map.length; i++, j += 4) rgba[j] = rgba[j + 1] = rgba[j + 2] = r.map[i], (rgba[j + 3] = 255);
        setDepth(new ImageData(rgba, r.width, r.height));
        setMs(r.ms);
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run, w.ensure],
  );

  useEffect(() => {
    if (bitmap && !depth && w.status === 'ready' && !w.busy) void estimate(bitmap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status]);

  useEffect(() => {
    const c = depthCanvas.current;
    if (c && depth) {
      c.width = depth.width;
      c.height = depth.height;
      c.getContext('2d')!.putImageData(depth, 0, 0);
    }
  }, [depth, view]);

  const onFile = useCallback(
    async (f: File) => {
      try {
        const src = await createImageBitmap(f);
        const scale = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
        const bmp = scale < 1 ? await createImageBitmap(src, { resizeWidth: Math.round(src.width * scale), resizeHeight: Math.round(src.height * scale), resizeQuality: 'high' }) : src;
        if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
        photoUrl.current = URL.createObjectURL(f);
        setFile(f);
        setBitmap(bmp);
        setDepth(null);
        setView('3d');
        if (w.status === 'ready') void estimate(bmp);
      } catch {
        setError('Could not read that image. Try a JPG, PNG or WebP photo.');
      }
    },
    [estimate, w.status],
  );

  const saveDepth = () =>
    depthCanvas.current?.toBlob((b) => b && downloadBlob(b, `${baseName(file?.name ?? 'photo')}-depth.png`), 'image/png') ??
    (() => {
      const c = document.createElement('canvas');
      c.width = depth!.width;
      c.height = depth!.height;
      c.getContext('2d')!.putImageData(depth!, 0, 0);
      c.toBlob((b) => b && downloadBlob(b, `${baseName(file?.name ?? 'photo')}-depth.png`), 'image/png');
    })();

  const record = async () => {
    const canvas = px.current?.canvas;
    const type = recorderType();
    if (!canvas || !type) return;
    setRecording(true);
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.start();
    await px.current!.loop(3000);
    rec.stop();
    await done;
    setRecording(false);
    downloadBlob(new Blob(chunks, { type }), `${baseName(file?.name ?? 'photo')}-3d.${type.includes('mp4') ? 'mp4' : 'webm'}`);
  };

  return (
    <div className="space-y-4">
      <ModelGate models={[MODEL]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      {!bitmap && <DropZone accept="image/*" label="Choose a photo" onFile={onFile} hint="People, streets and landscapes with some depth work best." />}
      {error && <Alert>{error}</Alert>}

      {bitmap && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="View">
              {(
                [
                  ['3d', '3D'],
                  ['depth', 'Depth map'],
                  ['photo', 'Original'],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" className={`choice ${view === k ? 'choice-on' : ''}`} aria-pressed={view === k} onClick={() => setView(k)} disabled={!depth && k !== 'photo'}>
                  {l}
                </button>
              ))}
            </div>
            <button type="button" className="btn-quiet ml-auto" onClick={() => (setBitmap(null), setDepth(null))}>
              <IconRefresh width={16} height={16} /> New photo
            </button>
          </div>

          <div className="checker grid min-h-72 place-items-center p-3 sm:p-5">
            {!depth && (
              <div className="grid place-items-center gap-3 py-10 text-center" aria-live="polite">
                <img src={photoUrl.current ?? ''} alt="" className="max-h-64 max-w-full rounded-2xl opacity-60" />
                <p className="text-sm font-medium">{w.busy ? `Measuring depth… ${fmtSeconds(elapsed)}` : w.status === 'ready' ? 'Starting…' : 'Load the model above to see your photo in 3D.'}</p>
              </div>
            )}
            {depth && view === '3d' && (
              <div className="pop-in">
                <Parallax ref={px} image={bitmap} depth={depth} strength={strength} wiggle={wiggle} focus={focus} />
              </div>
            )}
            {depth && view === 'depth' && <canvas ref={depthCanvas} className="pop-in max-h-[min(70vh,640px)] max-w-full rounded-2xl" role="img" aria-label="Depth map: lighter is closer" />}
            {depth && view === 'photo' && <img src={photoUrl.current ?? ''} alt="Your original photo" className="max-h-[min(70vh,640px)] max-w-full rounded-2xl" />}
          </div>

          {depth && (
            <div className="grid gap-4 border-t border-line p-4 md:grid-cols-[1fr_auto] md:items-end">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="label">Depth strength</span>
                  <input type="range" min={0.01} max={0.08} step={0.005} value={strength} onChange={(e) => setStrength(Number(e.target.value))} className="h-11 w-full accent-[var(--accent-fill)]" />
                </label>
                <label className="block">
                  <span className="label">Focus plane (what stays still)</span>
                  <input type="range" min={0} max={1} step={0.05} value={focus} onChange={(e) => setFocus(Number(e.target.value))} className="h-11 w-full accent-[var(--accent-fill)]" />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className={`choice ${wiggle ? 'choice-on' : ''}`}>
                  <input type="checkbox" className="sr-only" checked={wiggle} onChange={(e) => setWiggle(e.target.checked)} /> Auto-wiggle
                </label>
                {recorderType() && (
                  <button type="button" className="btn-ghost" onClick={() => (setView('3d'), void record())} disabled={recording}>
                    {recording ? 'Recording 3 s…' : 'Save video'}
                  </button>
                )}
                <button type="button" className="btn-primary" onClick={saveDepth}>
                  <IconDownload /> Depth map
                </button>
              </div>
              <p className="text-xs text-faint md:col-span-2">Depth measured in {(ms / 1000).toFixed(1)} s on your {w.device === 'webgpu' ? 'GPU' : 'CPU'}. Move the pointer over the picture to look around.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
