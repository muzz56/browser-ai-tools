import { useCallback, useEffect, useMemo, useState } from 'react';
import meta, { MODEL } from './meta';
import type { Detail } from './worker';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Alert, CopyButton, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconRefresh, IconStop } from '../../components/kit/icons';

const LEVELS: { key: Detail; label: string; hint: string }[] = [
  { key: '<CAPTION>', label: 'Alt text', hint: 'One short sentence' },
  { key: '<DETAILED_CAPTION>', label: 'Detailed', hint: 'A few sentences' },
  { key: '<MORE_DETAILED_CAPTION>', label: 'Full description', hint: 'A paragraph' },
];

function tidy(s: string) {
  const t = s
    .replace(/^(the image (shows|is|depicts)|this image (shows|is|depicts)|an image of|a picture of)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const cap = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(cap) ? cap : `${cap}.`;
}

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id] });
  const [url, setUrl] = useState<string | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [level, setLevel] = useState<Detail>('<CAPTION>');
  const [results, setResults] = useState<Partial<Record<Detail, string>>>({});
  const [edited, setEdited] = useState<Partial<Record<Detail, string>>>({});
  const [ms, setMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Detail | null>(null);
  const elapsed = useElapsed(w.busy);

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const caption = useCallback(
    async (bmp: ImageBitmap, task: Detail) => {
      setError(null);
      try {
        const copy = await createImageBitmap(bmp);
        const r = await w.run<{ text: string; ms: number }>({ bitmap: copy, task }, undefined, [copy]);
        setResults((p) => ({ ...p, [task]: tidy(r.text) }));
        setMs(r.ms);
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run],
  );

  // Run whenever there is an image + a level without a result, once the model is available.
  useEffect(() => {
    if (!bitmap || results[level] || w.busy) return;
    let alive = true;
    (async () => {
      if (await w.ensure().catch(() => false)) {
        if (alive) void caption(bitmap, level);
      } else setPending(level);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitmap, level, results, w.status]);

  useEffect(() => {
    if (w.status === 'ready') setPending(null);
  }, [w.status]);

  const onFile = useCallback(async (f: File) => {
    try {
      const bmp = await createImageBitmap(f);
      setBitmap(bmp);
      setUrl(URL.createObjectURL(f));
      setResults({});
      setEdited({});
      setError(null);
    } catch {
      setError('Could not read that image. Try PNG, JPG or WebP.');
    }
  }, []);

  const value = edited[level] ?? results[level] ?? '';
  const len = value.length;
  const snippet = useMemo(() => `<img src="…" alt="${value.replace(/"/g, '&quot;')}">`, [value]);

  return (
    <div className="space-y-4">
      <ModelGate models={[MODEL]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />

      {!bitmap && <DropZone accept="image/*" label="Choose an image" onFile={onFile} hint="Photos, illustrations, charts or screenshots." />}
      {error && <Alert>{error}</Alert>}

      {bitmap && url && (
        <div className="card grid overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="checker relative grid place-items-center border-b border-line p-3 md:border-r md:border-b-0">
            <img src={url} alt={value || 'Your image'} className="max-h-[420px] max-w-full rounded-lg object-contain" />
            <button
              type="button"
              className="btn-ghost absolute top-3 right-3 min-h-8 py-1"
              onClick={() => {
                setBitmap(null);
                setUrl(null);
              }}
            >
              <IconRefresh width={16} height={16} /> New
            </button>
          </div>
          <div className="flex flex-col p-4">
            <div className="flex flex-wrap gap-1 rounded-xl border border-line p-1" role="tablist" aria-label="Level of detail">
              {LEVELS.map((l) => (
                <button key={l.key} role="tab" type="button" aria-selected={level === l.key} onClick={() => setLevel(l.key)} disabled={w.busy && level !== l.key} className={`flex-1 rounded-lg px-3 py-1.5 text-left text-sm ${level === l.key ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg'}`}>
                  <span className="block font-semibold">{l.label}</span>
                  <span className="block text-xs text-faint">{l.hint}</span>
                </button>
              ))}
            </div>

            <div className="relative mt-4 flex-1">
              <label htmlFor="alt-out" className="label">
                {LEVELS.find((l) => l.key === level)?.label}
              </label>
              <textarea id="alt-out" className="field min-h-36 resize-y leading-relaxed" value={value} onChange={(e) => setEdited((p) => ({ ...p, [level]: e.target.value }))} placeholder={pending && w.status !== 'loading' ? 'Download the model above to describe this image.' : 'Writing a description…'} />
              {w.busy && (
                <div className="mt-2 flex items-center gap-2 text-sm text-muted" aria-live="polite">
                  <span className="inline-block h-4 w-1.5 animate-pulse bg-accent-fill" aria-hidden /> <span className="font-mono text-xs tabular-nums">Looking at your image · {fmtSeconds(elapsed)}</span>
                  <button type="button" className="btn-quiet ml-auto min-h-8 py-1" onClick={w.cancelRun}>
                    <IconStop width={16} height={16} /> Stop
                  </button>
                </div>
              )}
            </div>

            {value && (
              <>
                <p className={`mt-2 text-xs ${level === '<CAPTION>' && len > 125 ? 'text-warn' : 'text-faint'}`}>
                  {len} characters{level === '<CAPTION>' ? (len > 125 ? ' · consider trimming: screen readers work best under ~125' : ' · a good length for alt text') : ''} · written on your {w.device === 'webgpu' ? 'GPU' : 'CPU'} in {fmtSeconds(ms / 1000)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={value} label="Copy text" className="btn-primary" />
                  <CopyButton text={snippet} label="Copy <img> tag" />
                  <button type="button" className="btn-quiet" onClick={() => { setResults((p) => ({ ...p, [level]: undefined })); setEdited((p) => ({ ...p, [level]: undefined })); }} disabled={w.busy}>
                    <IconRefresh /> Regenerate
                  </button>
                </div>
              </>
            )}
            <p className="mt-4 text-xs text-faint">AI descriptions can be wrong. Check names, text and numbers before publishing.</p>
          </div>
        </div>
      )}
    </div>
  );
}
