import { useCallback, useEffect, useRef, useState } from 'react';
import meta, { EMBED } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate, useCapabilities } from '../../components/kit/ModelGate';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Markdown } from '../../components/kit/Markdown';
import { Alert, DropZone } from '../../components/kit/io';
import { IconRefresh, IconSend } from '../../components/kit/icons';
import { stripThinking, useWebLLM, type LlmModel } from '../../lib/webllm';
import { WRITING_MODELS, WRITING_MOBILE } from '../../lib/llm-models';
import { pdfPages } from '../../lib/pdf';

interface Passage {
  page: number;
  text: string;
}
interface Hit extends Passage {
  score: number;
}
interface QA {
  q: string;
  hits: Hit[];
  answer: string;
  done: boolean;
}

const WORDS = 140;
const OVERLAP = 35;

/** Overlapping windows of ~140 words, never crossing a page so citations stay exact. */
function chunk(pages: string[]): Passage[] {
  const out: Passage[] = [];
  pages.forEach((text, i) => {
    const words = text.split(/\s+/).filter(Boolean);
    for (let s = 0; s < words.length; s += WORDS - OVERLAP) {
      out.push({ page: i + 1, text: words.slice(s, s + WORDS).join(' ') });
      if (s + WORDS >= words.length) break;
    }
  });
  return out;
}

const terms = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);

/** Small LLM panel; remounted per model. */
function useAnswerer(model: LlmModel) {
  return useWebLLM(model);
}

function AnswerEngine({ model, onModel, onReady }: { model: LlmModel; onModel: (id: string) => void; onReady: (llm: ReturnType<typeof useWebLLM>) => void }) {
  const llm = useAnswerer(model);
  useEffect(() => onReady(llm), [llm.status, llm, onReady]);
  if (llm.status === 'ready') return null;
  return (
    <div className="card p-4 sm:p-5">
      <p className="mb-3 text-sm text-muted">Search works now. Add a local language model to get written answers with page citations:</p>
      <ModelGate
        models={[model]}
        gpu="required"
        status={llm.status}
        progress={llm.progress}
        cached={llm.cached}
        device="webgpu"
        error={llm.error}
        noun="answer model"
        onLoad={() => void llm.load()}
        onCancel={llm.cancel}
        picker={<ModelPicker value={model.id} onChange={onModel} options={WRITING_MODELS.map((m) => ({ key: m.id, model: m, blurb: m.blurb }))} label="Answer model" />}
      />
    </div>
  );
}

export default function App() {
  const caps = useCapabilities();
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [EMBED.id] });
  const [file, setFile] = useState<File | null>(null);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [stage, setStage] = useState<string | null>(null);
  const [indexed, setIndexed] = useState(false);
  const [qas, setQas] = useState<QA[]>([]);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [llmId, setLlmId] = useState<string | null>(null);
  const llmRef = useRef<ReturnType<typeof useWebLLM> | null>(null);
  const [llmReady, setLlmReady] = useState(false);
  const pendingFile = useRef<File | null>(null);

  useEffect(() => {
    if (caps && !llmId) setLlmId(caps.mobile ? WRITING_MOBILE : WRITING_MODELS[0].id);
  }, [caps, llmId]);

  const onLlm = useCallback((llm: ReturnType<typeof useWebLLM>) => {
    llmRef.current = llm;
    setLlmReady(llm.status === 'ready');
  }, []);

  const index = useCallback(
    async (f: File) => {
      setError(null);
      setIndexed(false);
      setQas([]);
      try {
        setStage('Reading the document…');
        const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
        const pages = isPdf ? await pdfPages(f, (d, t) => setStage(`Reading page ${d} of ${t}…`)) : [await f.text()];
        const ps = chunk(pages);
        if (!ps.length) throw new Error(isPdf ? 'No text found. This looks like a scanned PDF: run it through Image to text first.' : 'The file is empty.');
        setPassages(ps);
        if (!(await w.ensure())) {
          pendingFile.current = f;
          return setStage(null);
        }
        setStage(`Indexing ${ps.length} passages…`);
        await w.run({ op: 'index', passages: ps.map((p) => p.text) }, (p: { done: number; total: number }) => setStage(`Indexing passages · ${p.done} of ${p.total}`));
        setIndexed(true);
        setStage(null);
      } catch (e) {
        setStage(null);
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.ensure, w.run],
  );

  useEffect(() => {
    if (w.status === 'ready' && pendingFile.current) {
      const f = pendingFile.current;
      pendingFile.current = null;
      void index(f);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status]);

  const ask = async (q: string) => {
    if (!q.trim() || !indexed) return;
    setDraft('');
    setError(null);
    const entry: QA = { q: q.trim(), hits: [], answer: '', done: false };
    setQas((x) => [...x, entry]);
    const update = (patch: Partial<QA>) => setQas((x) => x.map((e, i) => (i === x.length - 1 ? { ...e, ...patch } : e)));
    try {
      const { hits } = await w.run<{ hits: { i: number; score: number }[] }>({ op: 'search', query: q, k: 12 });
      // Blend in exact word matches so names and numbers aren't missed.
      const qt = terms(q);
      const ranked = hits
        .map((h) => {
          const pt = terms(passages[h.i].text);
          const overlap = qt.size ? [...qt].filter((t) => pt.has(t)).length / qt.size : 0;
          return { ...passages[h.i], score: h.score + 0.15 * overlap };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      update({ hits: ranked });
      const engine = llmRef.current?.status === 'ready' ? llmRef.current.engineRef.current : null;
      if (!engine) return update({ done: true });
      const context = ranked.map((h) => `[p. ${h.page}] ${h.text}`).join('\n\n');
      const model = WRITING_MODELS.find((m) => m.id === llmId)!;
      const stream = await engine.chat.completions.create({
        messages: [
          {
            role: 'system',
            content:
              'You are a helpful assistant that answers questions about a document. Read the excerpts carefully; the answer is usually in the first one. Each excerpt starts with its page number, like [p. 4]. Reply in one to three sentences and put the page in square brackets after each fact, like [p. 4]. Only if no excerpt is relevant, say the document does not seem to cover it.',
          },
          { role: 'user', content: `Document excerpts:\n\n${context}\n\nQuestion: ${q.trim()}\nAnswer:` },
        ],
        stream: true,
        temperature: 0.2,
        max_tokens: 600,
        ...(model.thinking ? { extra_body: { enable_thinking: false } } : {}),
      } as any);
      let acc = '';
      for await (const chunk of stream as any) {
        const d = chunk.choices?.[0]?.delta?.content ?? '';
        if (d) update({ answer: stripThinking((acc += d)) });
      }
      update({ done: true });
    } catch (e) {
      update({ done: true });
      setError((e as Error).message);
    }
  };

  const busy = qas.length > 0 && !qas.at(-1)!.done;
  const pagesCount = passages.length ? passages.at(-1)!.page : 0;
  const llmModel = llmId ? WRITING_MODELS.find((m) => m.id === llmId)! : null;

  return (
    <div className="space-y-4">
      <ModelGate models={[EMBED]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} noun="search model" onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      {!file ? (
        <DropZone accept="application/pdf,.pdf,.txt,.md,text/plain,text/markdown" label="Choose a PDF" onFile={(f) => (setFile(f), void index(f))} hint="PDF with selectable text, or a .txt / .md file. Stays on your device." />
      ) : (
        <div className="card flex flex-wrap items-center gap-3 p-4">
          <div className="mr-auto min-w-0">
            <p className="truncate font-medium">{file.name}</p>
            <p className="text-sm text-muted" aria-live="polite">
              {stage ?? (indexed ? `${pagesCount} page${pagesCount === 1 ? '' : 's'} · ${passages.length} passages indexed` : w.status === 'ready' ? '' : 'Download the search model above to index it.')}
            </p>
          </div>
          <button type="button" className="btn-quiet" onClick={() => (setFile(null), setPassages([]), setIndexed(false), setQas([]))}>
            <IconRefresh width={16} height={16} /> Another file
          </button>
        </div>
      )}
      {error && <Alert>{error}</Alert>}

      {indexed && caps?.webgpu && llmModel && <AnswerEngine key={llmModel.id} model={llmModel} onModel={setLlmId} onReady={onLlm} />}
      {indexed && caps && !caps.webgpu && <Alert tone="info">Your browser has no WebGPU, so you'll get the most relevant passages instead of a written answer. Chrome, Edge and Safari 26 support WebGPU.</Alert>}

      {indexed && (
        <div className="space-y-4">
          {qas.map((qa, n) => (
            <div key={n} className="card pop-in space-y-3 p-4 sm:p-5">
              <p className="font-semibold">{qa.q}</p>
              {qa.answer ? (
                <div className="leading-relaxed">
                  <Markdown text={qa.answer} />
                </div>
              ) : !qa.done ? (
                <p className="text-sm text-muted">{qa.hits.length ? 'Writing an answer…' : 'Searching…'}</p>
              ) : !llmReady && qa.hits.length ? (
                <p className="text-sm text-muted">Most relevant passages:</p>
              ) : null}
              {qa.hits.length > 0 && (
                <div className="space-y-2">
                  <p className="label">Sources</p>
                  <div className="flex flex-wrap gap-2">
                    {qa.hits.map((h, i) => {
                      const id = `${n}-${i}`;
                      return (
                        <button key={id} type="button" className={`choice ${open === id ? 'choice-on' : ''}`} aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
                          p. {h.page} <span className="text-xs opacity-70">{Math.round(h.score * 100)}%</span>
                        </button>
                      );
                    })}
                  </div>
                  {qa.hits.map((h, i) =>
                    open === `${n}-${i}` || (!llmReady && qa.done && i < 3) ? (
                      <blockquote key={i} className="rounded-xl border-l-4 border-accent/60 bg-surface-2 p-3 text-sm leading-relaxed text-muted">
                        <span className="mb-1 block font-mono text-xs text-faint">Page {h.page}</span>
                        {h.text}
                      </blockquote>
                    ) : null,
                  )}
                </div>
              )}
            </div>
          ))}
          <form
            className="card flex items-center gap-2 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
          >
            <label htmlFor="pdf-q" className="sr-only">
              Question
            </label>
            <input id="pdf-q" className="field flex-1" placeholder="Ask a question about the document…" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
            <button type="submit" className="btn-primary" disabled={!draft.trim() || busy} aria-label="Ask">
              <IconSend />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
