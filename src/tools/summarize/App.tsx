import { useCallback, useEffect, useState } from 'react';
import meta, { MODEL } from './meta';
import type { Style } from './worker';
import { useModelWorker } from '../../lib/useModelWorker';
import { pdfToText } from '../../lib/pdf';
import { ModelGate, ProgressBar } from '../../components/kit/ModelGate';
import { Alert, CopyButton, DownloadButton, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconSummary, IconStop } from '../../components/kit/icons';

const STYLES: { key: Style; label: string }[] = [
  { key: 'bullets', label: 'Key points' },
  { key: 'paragraph', label: 'Paragraph' },
  { key: 'tldr', label: 'TL;DR' },
];

const SAMPLE = `Team update: moving our weekly planning to a written-first format

Starting next month, the Monday planning meeting will change. Instead of a 60-minute call where each team reads out its status, every team lead will post a short written update in the shared planning doc by Friday at 3 pm. The update should cover what shipped last week, what is planned for the coming week, and any blockers that need help from another team.

The Monday call itself will shrink to 25 minutes and will only cover decisions and blockers. Anyone can add an item to the agenda by Sunday evening. If there are no agenda items, the call is cancelled and everyone gets the time back.

We are making this change for three reasons. First, people in other time zones have struggled to attend a live meeting at 9 am Eastern. Second, written updates are searchable, so new hires can catch up on the history of a project without asking around. Third, last quarter's survey showed that most people felt the status portion of the meeting was not a good use of their time.

We will try this for six weeks and then review it. Please send feedback to your team lead, or add comments directly in the planning doc.`;

function renderSummary(text: string) {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length && lines.filter((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l)).length >= lines.length - 1) {
    return (
      <ul className="list-disc space-y-2 pl-5 marker:text-accent">
        {lines.map((l, i) => (
          <li key={i}>{l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').replace(/\*\*/g, '')}</li>
        ))}
      </ul>
    );
  }
  return lines.map((l, i) => (
    <p key={i} className="mb-3 last:mb-0">
      {l.replace(/\*\*/g, '')}
    </p>
  ));
}

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id], device: 'wasm' });
  const [text, setText] = useState('');
  const [style, setStyle] = useState<Style>('bullets');
  const [summary, setSummary] = useState('');
  const [phase, setPhase] = useState<{ phase: string; done: number; total: number } | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const elapsed = useElapsed(w.busy);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  const summarize = useCallback(async () => {
    if (!text.trim()) return;
    setError(null);
    setSummary('');
    setMs(null);
    try {
      const out = await w.run<{ text: string; ms: number }>({ text, style }, (p: { phase: string; done: number; total: number; text: string }) => {
        setPhase(p);
        if (p.text) setSummary(p.text);
      });
      setSummary(out.text);
      setMs(out.ms);
    } catch (e) {
      if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
    } finally {
      setPhase(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.run, text, style]);

  const start = async () => {
    if (await w.ensure().catch(() => false)) void summarize();
    else setQueued(true);
  };

  useEffect(() => {
    if (queued && w.status === 'ready') {
      setQueued(false);
      void summarize();
    }
  }, [queued, w.status, summarize]);

  const onFile = useCallback(async (f: File) => {
    setError(null);
    try {
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
        setReading(`Reading ${f.name}…`);
        const t = await pdfToText(f, (d, n) => setReading(`Reading page ${d} of ${n}…`));
        if (!t.trim()) throw new Error('This PDF has no selectable text (it may be a scan). Try the Image to text tool first.');
        setText(t);
      } else {
        setText(await f.text());
      }
    } catch (e) {
      setError((e as Error).message || 'Could not read that file.');
    } finally {
      setReading(null);
    }
  }, []);

  return (
    <div className="space-y-4">
      <ModelGate models={[MODEL]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card flex flex-col p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="sum-in" className="label mb-0">
              Text to summarise
            </label>
            <span className="text-xs text-faint tabular-nums">{words.toLocaleString()} words</span>
          </div>
          <textarea id="sum-in" className="field min-h-64 flex-1 resize-y leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste an article, report, email thread or notes…" />
          <div className="mt-3">
            <DropZone compact accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" label="Open a PDF or text file" onFile={onFile} hint="PDF, TXT or Markdown." />
          </div>
          {reading && <p className="mt-2 text-sm text-muted" aria-live="polite">{reading}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-line p-0.5" role="radiogroup" aria-label="Summary style">
              {STYLES.map((s) => (
                <button key={s.key} type="button" role="radio" aria-checked={style === s.key} onClick={() => setStyle(s.key)} className={`min-h-11 rounded-lg px-3 py-1 text-sm font-medium sm:min-h-0 ${style === s.key ? 'bg-surface-2 text-fg' : 'text-muted'}`}>
                  {s.label}
                </button>
              ))}
            </div>
            {!text && (
              <button type="button" className="btn-quiet" onClick={() => setText(SAMPLE)}>
                Try a sample
              </button>
            )}
            <button type="button" className="btn-primary ml-auto" onClick={start} disabled={!text.trim() || w.busy || w.status === 'loading'}>
              <IconSummary /> Summarise
            </button>
          </div>
        </div>

        <div className="card flex flex-col p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="label mb-0 font-sans">Summary</h2>
            {summary && !w.busy && (
              <div className="flex gap-2">
                <CopyButton text={summary} className="btn-quiet" />
                <DownloadButton data={summary} filename="summary.txt" label=".txt" className="btn-quiet" />
              </div>
            )}
          </div>
          <div className="min-h-64 flex-1 rounded-xl border border-line bg-bg p-4 text-[15px] leading-relaxed" aria-live="polite" aria-busy={w.busy}>
            {summary ? renderSummary(summary) : <p className="text-faint">{queued && w.status !== 'loading' ? 'Download the model above to start.' : w.status === 'loading' ? 'Preparing the model…' : 'Your summary appears here, written word by word.'}</p>}
          </div>
          {w.busy && phase && (
            <div className="mt-3 space-y-2 text-sm text-muted">
              <div className="flex items-center justify-between gap-2">
                <span>
                  {phase.phase === 'parts' ? `Reading part ${phase.done + 1} of ${phase.total}` : phase.total > 1 ? 'Combining the notes' : 'Writing'} · {fmtSeconds(elapsed)}
                </span>
                <button type="button" className="btn-quiet min-h-8 py-1" onClick={w.cancelRun}>
                  <IconStop width={16} height={16} /> Stop
                </button>
              </div>
              {phase.total > 1 && <ProgressBar value={phase.done / (phase.total + 1)} label="Summary progress" />}
            </div>
          )}
          {ms != null && !w.busy && <p className="mt-3 text-xs text-faint">Written on your {w.device === 'webgpu' ? 'GPU' : 'CPU'} in {fmtSeconds(ms / 1000)} · nothing uploaded · AI summaries can miss details</p>}
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
        </div>
      </div>
    </div>
  );
}
