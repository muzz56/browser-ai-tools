import { useCallback, useEffect, useRef, useState } from 'react';
import meta, { LARGE, SMALL } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Markdown } from '../../components/kit/Markdown';
import { Alert, CopyButton, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconRefresh, IconSend, IconStop } from '../../components/kit/icons';

const MAX_SIDE = 1024;
const SUGGEST = ['Describe this image in detail.', 'What text is in this image?', 'What does this chart show?', 'What is unusual about this picture?'];

interface Turn {
  role: 'user' | 'assistant';
  text: string;
}

function Workspace({ modelKey, onModel }: { modelKey: 'small' | 'large'; onModel: (k: 'small' | 'large') => void }) {
  const model = modelKey === 'large' ? LARGE : SMALL;
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [model.id], options: { model: model.id } });
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [stream, setStream] = useState('');
  const [ms, setMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const queued = useRef<string | null>(null);
  const elapsed = useElapsed(w.busy);

  const onFile = useCallback(async (f: Blob) => {
    try {
      const src = await createImageBitmap(f);
      const s = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
      setBitmap(s < 1 ? await createImageBitmap(src, { resizeWidth: Math.round(src.width * s), resizeHeight: Math.round(src.height * s), resizeQuality: 'high' }) : src);
      setUrl((u) => (u && URL.revokeObjectURL(u), URL.createObjectURL(f)));
      setTurns([]);
      setStream('');
    } catch {
      setError('Could not read that image. Try a JPG, PNG or WebP.');
    }
  }, []);

  // Paste a screenshot anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) void onFile(f);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onFile]);

  const ask = async (q: string) => {
    if (!q.trim() || !bitmap || w.busy) return;
    setError(null);
    const next: Turn[] = [...turns, { role: 'user', text: q.trim() }];
    setTurns(next);
    setDraft('');
    setStream('');
    try {
      if (!(await w.ensure())) return void (queued.current = q);
      const copy = await createImageBitmap(bitmap);
      const r = await w.run<{ text: string; ms: number }>({ bitmap: copy, turns: next }, (p: { text: string }) => setStream(p.text), [copy]);
      setTurns([...next, { role: 'assistant', text: r.text || '(No answer. Try rephrasing the question.)' }]);
      setStream('');
      setMs(r.ms);
    } catch (e) {
      if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      setTurns(turns);
    }
  };

  // Asked before downloading: answer once the model is ready.
  useEffect(() => {
    if (w.status === 'ready' && queued.current && turns.at(-1)?.role === 'user') {
      const q = queued.current;
      queued.current = null;
      setTurns((t) => t.slice(0, -1));
      setTimeout(() => void ask(q), 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status]);

  const picker =
    w.status === 'idle' || w.status === 'error' ? (
      <ModelPicker
        value={modelKey}
        onChange={(k) => onModel(k as 'small' | 'large')}
        options={[
          { key: 'small', model: SMALL, blurb: 'Fast. Good for describing photos and short text.' },
          { key: 'large', model: LARGE, blurb: 'Slower, reads text and charts better.' },
        ]}
      />
    ) : null;

  return (
    <div className="space-y-4">
      <ModelGate models={[model]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} picker={picker} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      {!bitmap ? (
        <DropZone accept="image/*" label="Choose an image" onFile={onFile} hint="Or paste a screenshot with Ctrl+V / ⌘V. Photos, charts, receipts and UI screenshots all work." />
      ) : (
        <div className="card overflow-hidden">
          <div className="grid gap-0 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="relative grid place-items-center md:items-start border-b border-line bg-surface-2 p-3 md:border-r md:border-b-0">
              <img src={url!} alt="Your image" className="max-h-80 rounded-xl object-contain md:sticky md:top-20 md:max-h-[28rem]" />
              <button type="button" className="btn-quiet absolute top-2 right-2 bg-surface/80" onClick={() => (setBitmap(null), setTurns([]))}>
                <IconRefresh width={16} height={16} /> New image
              </button>
            </div>
            <div className="flex min-h-72 flex-col">
              <div className="flex-1 space-y-3 p-4" aria-live="polite">
                {turns.length === 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-muted">Ask anything about this image, or start with:</p>
                    <div className="flex flex-wrap gap-2">
                      {SUGGEST.map((s) => (
                        <button key={s} type="button" className="choice" onClick={() => void ask(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {turns.map((t, i) => (
                  t.role === 'user' ? (
                    <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent/15 px-3.5 py-2 text-sm">
                      {t.text}
                    </div>
                  ) : (
                    <div key={i} className="pop-in max-w-[95%] leading-relaxed">
                      <Markdown text={t.text} />
                    </div>
                  )
                ))}
                {w.busy && <div className="max-w-[95%] whitespace-pre-wrap leading-relaxed text-muted">{stream || 'Looking at the image…'}</div>}
              </div>
              {error && (
                <div className="px-4">
                  <Alert>{error}</Alert>
                </div>
              )}
              <form
                className="flex items-center gap-2 border-t border-line p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void ask(draft);
                }}
              >
                <label htmlFor="ask-q" className="sr-only">
                  Question
                </label>
                <input id="ask-q" className="field flex-1" placeholder={turns.length ? 'Ask a follow-up…' : 'Ask about the image…'} value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
                {w.busy ? (
                  <button type="button" className="btn-ghost" onClick={w.cancelRun} aria-label="Stop">
                    <IconStop /> {fmtSeconds(elapsed)}
                  </button>
                ) : (
                  <button type="submit" className="btn-primary" disabled={!draft.trim()} aria-label="Ask">
                    <IconSend />
                  </button>
                )}
              </form>
              {turns.at(-1)?.role === 'assistant' && (
                <div className="flex items-center gap-3 px-4 pb-3 text-xs text-faint">
                  <span className="mr-auto font-mono">{(ms / 1000).toFixed(1)} s</span>
                  <CopyButton text={turns.at(-1)!.text} className="btn-quiet text-xs" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {error && !bitmap && <Alert>{error}</Alert>}
    </div>
  );
}

export default function App() {
  const [modelKey, setModelKey] = useState<'small' | 'large'>('small');
  return <Workspace key={modelKey} modelKey={modelKey} onModel={setModelKey} />;
}
