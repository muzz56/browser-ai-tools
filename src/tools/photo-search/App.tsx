import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import meta, { MODEL } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate, ProgressBar } from '../../components/kit/ModelGate';
import { Alert, DropZone } from '../../components/kit/io';
import { IconRefresh, IconX } from '../../components/kit/icons';

interface Photo {
  file: File;
  url: string;
  vec?: Float32Array;
}

const BATCH = 8;
const SUGGEST = ['a dog', 'food on a plate', 'people smiling', 'a sunset', 'a screenshot', 'a document or receipt', 'a car on a street', 'a cat sleeping'];

const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

/** Small thumbnail for CLIP (it looks at 224 px anyway), which keeps worker transfers light. */
const thumb = async (f: File) => {
  const b = await createImageBitmap(f);
  const s = 256 / Math.min(b.width, b.height);
  return s < 1 ? createImageBitmap(b, { resizeWidth: Math.round(b.width * s), resizeHeight: Math.round(b.height * s), resizeQuality: 'medium' }) : b;
};

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id] });
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [query, setQuery] = useState('');
  const [qvec, setQvec] = useState<{ vec: Float32Array; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Photo[]>([]);
  const running = useRef(false);
  const timer = useRef(0);

  const indexQueue = useCallback(async () => {
    if (running.current) return;
    if (!(await w.ensure())) return;
    running.current = true;
    try {
      while (queue.current.length) {
        const batch = queue.current.splice(0, BATCH);
        const bitmaps = (await Promise.all(batch.map((p) => thumb(p.file).catch(() => null)))) as (ImageBitmap | null)[];
        const ok = batch.filter((_, i) => bitmaps[i]);
        const r = await w.run<{ vectors: Float32Array[] }>({ op: 'images', bitmaps: bitmaps.filter(Boolean) }, undefined, bitmaps.filter(Boolean) as ImageBitmap[]);
        ok.forEach((p, i) => (p.vec = r.vectors[i]));
        setPhotos((x) => [...x]);
        setProgress((p) => (p ? { ...p, done: p.done + batch.length } : p));
      }
    } catch (e) {
      if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
    } finally {
      running.current = false;
      setProgress(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.ensure, w.run]);

  useEffect(() => {
    if (w.status === 'ready' && queue.current.length) void indexQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status]);

  const add = (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return setError('No images found there.');
    setError(null);
    const ps = imgs.map((file) => ({ file, url: URL.createObjectURL(file) }));
    queue.current.push(...ps);
    setPhotos((x) => [...x, ...ps]);
    setProgress((p) => ({ done: p?.done ?? 0, total: (p?.total ?? 0) + ps.length }));
    void indexQueue();
  };

  // Debounced text search.
  useEffect(() => {
    clearTimeout(timer.current);
    if (!query.trim()) return setQvec((q) => (q && q.label.startsWith('Similar') ? q : null));
    timer.current = window.setTimeout(async () => {
      if (w.status !== 'ready') return;
      try {
        const r = await w.run<{ vectors: Float32Array[] }>({ op: 'text', query: `a photo of ${query.trim()}` });
        setQvec({ vec: r.vectors[0], label: query.trim() });
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      }
    }, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, w.status]);

  const ranked = useMemo(() => {
    if (!qvec) return photos.map((p) => ({ p, score: null as number | null }));
    return photos
      .filter((p) => p.vec)
      .map((p) => ({ p, score: dot(p.vec!, qvec.vec) }))
      .sort((a, b) => b.score! - a.score!);
  }, [photos, qvec]);
  const top = ranked[0]?.score ?? 0;
  const isText = qvec && !qvec.label.startsWith('Similar');

  return (
    <div className="space-y-4">
      <ModelGate models={[MODEL]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      {!photos.length ? (
        <div className="space-y-2">
          <DropZone accept="image/*" label="Choose photos" onFile={(f) => add([f])} hint="Pick a few or a few hundred. Use the folder button below for a whole folder." />
          <label className="btn-ghost w-fit cursor-pointer">
            Choose a folder
            <input type="file" className="sr-only" multiple {...({ webkitdirectory: '' } as object)} onChange={(e) => e.target.files && add([...e.target.files])} />
          </label>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="space-y-3 border-b border-line p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="ps-q" className="sr-only">
                Describe a photo
              </label>
              <input id="ps-q" className="field min-w-0 flex-1" placeholder={w.status === 'ready' ? 'Describe what you are looking for…' : 'Download the model to search'} value={query} onChange={(e) => setQuery(e.target.value)} disabled={w.status !== 'ready'} autoComplete="off" />
              {qvec && (
                <button type="button" className="btn-quiet" onClick={() => (setQuery(''), setQvec(null))}>
                  <IconX width={16} /> Clear
                </button>
              )}
              <label className="btn-quiet cursor-pointer">
                + Add
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => e.target.files && add([...e.target.files])} />
              </label>
              <button type="button" className="btn-quiet" onClick={() => (setPhotos([]), setQvec(null), setQuery(''), (queue.current = []))}>
                <IconRefresh width={16} height={16} /> Start over
              </button>
            </div>
            {!qvec && w.status === 'ready' && (
              <div className="flex flex-wrap gap-1.5">
                {SUGGEST.map((s) => (
                  <button key={s} type="button" className="choice" onClick={() => setQuery(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {progress && (
              <div className="space-y-1.5" aria-live="polite">
                <p className="font-mono text-xs text-muted tabular-nums">
                  Indexing {progress.done} of {progress.total} photos
                </p>
                <ProgressBar value={progress.total ? progress.done / progress.total : null} label="Indexing progress" />
              </div>
            )}
            {qvec && (
              <p className="text-sm text-muted" aria-live="polite">
                {isText ? <>Best matches for “{qvec.label}”</> : qvec.label}
              </p>
            )}
          </div>
          <ul className="grid grid-cols-3 gap-1.5 p-1.5 sm:grid-cols-4 lg:grid-cols-6">
            {ranked.slice(0, 120).map(({ p, score }, i) => {
              const dim = score != null && isText && score < top - 0.06;
              return (
                <li key={p.url} className={`pop-in relative ${dim ? 'opacity-40' : ''}`}>
                  <button
                    type="button"
                    className="block aspect-square w-full overflow-hidden rounded-xl"
                    disabled={!p.vec}
                    onClick={() => p.vec && (setQuery(''), setQvec({ vec: p.vec, label: `Similar to ${p.file.name}` }))}
                    aria-label={`Find photos similar to ${p.file.name}`}
                  >
                    <img src={p.url} alt={p.file.name} loading="lazy" className="size-full object-cover" />
                  </button>
                  {score != null && i < 3 && isText && <span className="absolute top-1.5 left-1.5 rounded-full bg-[var(--accent-fill)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">#{i + 1}</span>}
                  {!p.vec && <span className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-surface/80 px-2 py-0.5 text-center text-[11px] text-muted">indexing…</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
