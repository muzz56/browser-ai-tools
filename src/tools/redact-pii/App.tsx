import { useCallback, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import meta, { MODEL } from './meta';
import { detectPatterns, redact, resolve, TYPE_INFO, type MaskStyle, type PiiType, type Span } from './detect';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Alert, CopyButton, DownloadButton, DropZone } from '../../components/kit/io';
import { IconModel } from '../../components/kit/icons';

const SAMPLE = `Hi Priya,

Following up on our call with Daniel Okafor from Northwind Logistics. He asked us to send the signed contract to daniel.okafor@northwind-logistics.com, or call him on +1 (416) 555-0173.

Billing details: Visa 4242 4242 4242 4242, exp 09/28. His SIN is 046 454 286 and the office is at 220 King Street West, Suite 1400, Toronto, ON M5H 1K4.

The server logs show logins from 203.0.113.42. Refunds go to IBAN GB82 WEST 1234 5698 7654 32.

Thanks,
Marta Lindqvist`;

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id] });
  const [text, setText] = useState('');
  const deferred = useDeferredValue(text);
  const [aiSpans, setAiSpans] = useState<Span[]>([]);
  const [aiFor, setAiFor] = useState<string | null>(null);
  const [enabled, setEnabled] = useState<Record<PiiType, boolean>>(() => Object.fromEntries(Object.entries(TYPE_INFO).map(([k, v]) => [k, v.defaultOn])) as Record<PiiType, boolean>);
  const [ignored, setIgnored] = useState<Set<string>>(new Set());
  const [style, setStyle] = useState<MaskStyle>('label');
  const [view, setView] = useState<'highlight' | 'redacted'>('highlight');
  const [error, setError] = useState<string | null>(null);

  const patternSpans = useMemo(() => detectPatterns(deferred), [deferred]);
  const stale = aiFor !== null && aiFor !== deferred;

  // Re-run the AI detector (debounced) when the text changes and the model is loaded.
  useEffect(() => {
    if (w.status !== 'ready' || !deferred.trim() || aiFor === deferred) return;
    const t = setTimeout(async () => {
      try {
        const r = await w.run<{ spans: Span[] }>({ text: deferred });
        setAiSpans(r.spans);
        setAiFor(deferred);
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      }
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferred, w.status]);

  const all = useMemo(() => resolve([...patternSpans, ...(stale ? [] : aiSpans)]), [patternSpans, aiSpans, stale]);
  const key = (s: Span) => `${s.start}:${s.end}`;
  const active = useMemo(() => all.filter((s) => enabled[s.type] && !ignored.has(key(s))), [all, enabled, ignored]);
  const output = useMemo(() => redact(deferred, active, style), [deferred, active, style]);
  const counts = useMemo(() => {
    const c = {} as Record<PiiType, number>;
    for (const s of all) c[s.type] = (c[s.type] ?? 0) + 1;
    return c;
  }, [all]);

  const highlighted = useMemo(() => {
    const nodes: ReactNode[] = [];
    let last = 0;
    for (const s of all) {
      if (!enabled[s.type]) continue;
      nodes.push(deferred.slice(last, s.start));
      const off = ignored.has(key(s));
      const color = TYPE_INFO[s.type].color;
      nodes.push(
        <button
          key={key(s)}
          type="button"
          onClick={() =>
            setIgnored((prev) => {
              const n = new Set(prev);
              if (n.has(key(s))) n.delete(key(s));
              else n.add(key(s));
              return n;
            })
          }
          className={`rounded px-0.5 transition ${off ? 'line-through opacity-50' : ''}`}
          style={{ background: off ? 'transparent' : `color-mix(in oklab, ${color} 22%, transparent)`, boxShadow: `inset 0 -2px 0 ${color}` }}
          title={`${TYPE_INFO[s.type].label}${s.source === 'ai' ? ` (AI, ${Math.round((s.score ?? 0) * 100)}%)` : ''}. Click to ${off ? 'redact' : 'keep'}.`}
          aria-pressed={!off}
        >
          {s.text}
        </button>,
      );
      last = s.end;
    }
    nodes.push(deferred.slice(last));
    return nodes;
  }, [all, deferred, enabled, ignored]);

  const onFile = useCallback(async (f: File) => {
    try {
      setText(await f.text());
      setIgnored(new Set());
    } catch {
      setError('Could not read that file as text.');
    }
  }, []);

  return (
    <div className="space-y-4">
      <ModelGate
        models={[MODEL]}
        gpu={meta.gpu}
        status={w.status}
        progress={w.progress}
        cached={w.cached}
        device={w.device}
        info={w.info}
        error={w.error}
        onLoad={() => void w.load().catch(() => {})}
        onCancel={w.cancelLoad}
        noun="NER model"
        picker={
          <p className="mb-3 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-muted">
            <strong className="text-fg">Pattern detection is already on</strong> (emails, phones, cards, IDs, IBANs, IPs, addresses). The optional AI model
            adds names, places and organisations.
          </p>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card flex flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="pii-in" className="label mb-0">
              Your text
            </label>
            {!text && (
              <button type="button" className="btn-quiet py-1 sm:min-h-8" onClick={() => setText(SAMPLE)}>
                Try a sample
              </button>
            )}
          </div>
          <textarea
            id="pii-in"
            className="field min-h-72 flex-1 resize-y font-mono text-[13px] leading-relaxed"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setIgnored(new Set());
            }}
            placeholder="Paste an email, chat log, support ticket, CSV…"
          />
          <div className="mt-3">
            <DropZone compact accept=".txt,.csv,.md,.json,.log,text/*,application/json" label="Open a text file" onFile={onFile} hint="TXT, CSV, Markdown, JSON or logs." />
          </div>
        </div>

        <div className="card flex flex-col p-4">
          <fieldset>
            <legend className="label">Redact</legend>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(TYPE_INFO) as PiiType[]).map((t) => {
                const info = TYPE_INFO[t];
                const needsAi = info.ai && w.status !== 'ready';
                return (
                  <label key={t} className={`chip cursor-pointer gap-2 py-1 ${enabled[t] ? 'border-line-strong text-fg' : ''} ${needsAi ? 'border-dashed' : ''}`} title={needsAi ? 'Needs the AI model' : undefined}>
                    <input type="checkbox" className="sr-only" checked={enabled[t]} onChange={(e) => setEnabled((p) => ({ ...p, [t]: e.target.checked }))} />
                    <span className={`size-2 rounded-full ${needsAi ? 'opacity-60' : ''}`} style={{ background: enabled[t] ? info.color : 'transparent', boxShadow: `inset 0 0 0 1.5px ${info.color}` }} aria-hidden />
                    {info.label}
                    {counts[t] ? <span className="tabular-nums text-faint">{counts[t]}</span> : null}
                    {info.ai && (
                      <span title="Found by the on-device model" className="inline-flex">
                        <IconModel width={12} className="text-faint" />
                        <span className="sr-only">(model)</span>
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-line p-0.5" role="tablist" aria-label="View">
              {(['highlight', 'redacted'] as const).map((v) => (
                <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={`min-h-11 rounded-lg px-3 py-1 text-sm font-medium sm:min-h-0 ${view === v ? 'bg-surface-2 text-fg' : 'text-muted'}`}>
                  {v === 'highlight' ? 'Review' : 'Redacted'}
                </button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-2 text-sm text-muted">
              Mask
              <select className="field w-auto py-1" value={style} onChange={(e) => setStyle(e.target.value as MaskStyle)}>
                <option value="label">[PERSON_1] labels</option>
                <option value="block">█████ blocks</option>
                <option value="partial">Partial (•••• 4242)</option>
              </select>
            </label>
          </div>

          <div className="mt-3 min-h-72 flex-1 overflow-auto rounded-xl border border-line bg-bg p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap" aria-live="polite">
            {!deferred ? <span className="text-faint">Detected items are highlighted here. Click one to keep it.</span> : view === 'highlight' ? highlighted : output}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-xs text-faint" aria-live="polite">
              {active.length} item{active.length === 1 ? '' : 's'} redacted
              {w.status === 'ready' ? (w.busy || stale ? ' · AI scanning…' : ' · AI + patterns') : ' · patterns only'}
            </p>
            <CopyButton text={output} label="Copy redacted" className="btn-primary" />
            <DownloadButton data={output} filename="redacted.txt" label=".txt" />
          </div>
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
        </div>
      </div>
    </div>
  );
}
