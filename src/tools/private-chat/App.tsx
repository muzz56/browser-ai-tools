import { useCallback, useEffect, useRef, useState } from 'react';
import type { WebWorkerMLCEngine, InitProgressReport } from '@mlc-ai/web-llm';
import meta, { CHAT_MODELS, type ChatModel } from './meta';
import type { DownloadProgress, ModelStatus } from '../../lib/useModelWorker';
import { ModelGate, useCapabilities } from '../../components/kit/ModelGate';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Markdown } from '../../components/kit/Markdown';
import { CopyButton } from '../../components/kit/io';
import { IconSend, IconShield, IconStop, IconTrash } from '../../components/kit/icons';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  stats?: string;
}

const DEFAULT_SYSTEM = 'You are a helpful, concise assistant running privately on the user\'s own device. Answer clearly. Use Markdown lists and code blocks when they help.';
const MAX_CONTEXT_CHARS = 9000;

const STARTERS = [
  'Rewrite this to sound friendlier: "Per my last email, the report is late."',
  'Give me three ideas for a 20-minute dinner with chickpeas.',
  'Explain WebGPU to a 10-year-old in four sentences.',
  'Write a regex that matches Canadian postal codes, with a short explanation.',
];

function stripThinking(s: string) {
  return s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
}

/**
 * Mirrors WebLLM's hasModelInCache without importing the 6 MB library: the model's tensor-cache.json
 * and every weight shard it lists must be in the "webllm/model" Cache Storage bucket.
 */
async function webllmHasModel(id: string) {
  if (!('caches' in self) || !(await caches.keys()).includes('webllm/model')) return false;
  const cache = await caches.open('webllm/model');
  const keys = await cache.keys();
  const index = keys.find((r) => r.url.includes(`/${id}/`) && r.url.endsWith('/tensor-cache.json'));
  if (!index) return false;
  const records: { dataPath: string }[] = (await (await cache.match(index))!.json()).records ?? [];
  const have = new Set(keys.map((r) => r.url));
  return records.every((rec) => have.has(new URL(rec.dataPath, index.url).href));
}

function useWebLLM(model: ChatModel) {
  const engineRef = useRef<WebWorkerMLCEngine | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const [status, setStatus] = useState<ModelStatus>('idle');
  const [progress, setProgress] = useState<DownloadProgress>({ loaded: 0, total: 0, files: 0, text: '' });
  const [cached, setCached] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // Look in WebLLM's own cache directly instead of importing the 6 MB library just to ask.
    webllmHasModel(model.id)
      .then((c) => alive && setCached(c))
      .catch(() => alive && setCached(false));
    return () => {
      alive = false;
    };
  }, [model.id]);

  const load = useCallback(async () => {
    setError(null);
    setStatus('loading');
    const total = model.sizeMB * 1e6;
    setProgress({ loaded: 0, total, files: 1, text: 'Starting…' });
    try {
      const webllm = await import('@mlc-ai/web-llm');
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      engineRef.current = await webllm.CreateWebWorkerMLCEngine(worker, model.id, {
        initProgressCallback: (r: InitProgressReport) => {
          const fetching = /Fetching param cache|Loading model from cache/i.test(r.text);
          setProgress({ loaded: r.progress * total, total, files: 1, text: fetching ? '' : r.text.replace(/\[.*?\]\s*/, '').slice(0, 80) });
        },
      });
      setStatus('ready');
      setCached(true);
    } catch (e) {
      workerRef.current?.terminate();
      workerRef.current = null;
      setStatus('error');
      const msg = e instanceof Error ? e.message : String(e);
      setError(/webgpu|adapter|gpu/i.test(msg) ? `${msg} Try a smaller model, or a browser with WebGPU enabled.` : msg);
    }
  }, [model.id, model.sizeMB]);

  const cancel = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    engineRef.current = null;
    setStatus('idle');
  }, []);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
    },
    [],
  );

  return { status, progress, cached, error, load, cancel, engineRef };
}

export default function App() {
  const caps = useCapabilities();
  const [modelId, setModelId] = useState<string | null>(null);
  useEffect(() => {
    if (caps && !modelId) setModelId(caps.mobile ? 'SmolLM2-360M-Instruct-q4f16_1-MLC' : CHAT_MODELS[0].id);
  }, [caps, modelId]);
  if (!modelId) return null;
  const model = CHAT_MODELS.find((m) => m.id === modelId)!;
  return <Chat key={model.id} model={model} onModel={setModelId} />;
}

function Chat({ model, onModel }: { model: ChatModel; onModel: (id: string) => void }) {
  const llm = useWebLLM(model);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [system, setSystem] = useState(DEFAULT_SYSTEM);
  const [temperature, setTemperature] = useState(0.7);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    const el = logRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = useCallback(
    async (text: string) => {
      const engine = llm.engineRef.current;
      const content = text.trim();
      if (!engine || !content || busy) return;
      const history: Msg[] = [...messages, { role: 'user', content }];
      setMessages([...history, { role: 'assistant', content: '' }]);
      setInput('');
      setBusy(true);
      stickRef.current = true;
      // Keep the most recent turns that fit the model's 4k-token window.
      const ctx: Msg[] = [];
      let chars = system.length;
      for (let i = history.length - 1; i >= 0; i--) {
        chars += history[i].content.length;
        if (chars > MAX_CONTEXT_CHARS && ctx.length) break;
        ctx.unshift(history[i]);
      }
      const t0 = performance.now();
      let acc = '';
      let tokens = 0;
      try {
        const stream = await engine.chat.completions.create({
          messages: [{ role: 'system', content: system }, ...ctx.map(({ role, content: c }) => ({ role, content: c }))],
          stream: true,
          stream_options: { include_usage: true },
          temperature,
          max_tokens: 1024,
          ...(model.thinking ? { extra_body: { enable_thinking: false } } : {}),
        } as any);
        for await (const chunk of stream as any) {
          const delta = chunk.choices?.[0]?.delta?.content ?? '';
          if (delta) {
            acc += delta;
            const shown = stripThinking(acc);
            setMessages((m) => [...m.slice(0, -1), { role: 'assistant', content: shown }]);
          }
          if (chunk.usage) tokens = chunk.usage.completion_tokens;
        }
        const secs = (performance.now() - t0) / 1000;
        setMessages((m) => [...m.slice(0, -1), { role: 'assistant', content: stripThinking(acc), stats: tokens ? `${tokens} tokens · ${(tokens / secs).toFixed(1)} tok/s on your GPU` : undefined }]);
      } catch (e) {
        setMessages((m) => [...m.slice(0, -1), { role: 'assistant', content: `${stripThinking(acc)}\n\n_Error: ${e instanceof Error ? e.message : String(e)}_` }]);
      } finally {
        setBusy(false);
        inputRef.current?.focus({ preventScroll: true });
      }
    },
    [busy, llm.engineRef, messages, model.thinking, system, temperature],
  );

  const stop = () => void llm.engineRef.current?.interruptGenerate();
  const transcript = () => messages.map((m) => `${m.role === 'user' ? 'You' : model.name}: ${m.content}`).join('\n\n');
  const ready = llm.status === 'ready';

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm" role="note">
        <IconShield width={18} className="mt-px shrink-0 text-ok" />
        <p>
          <strong className="font-semibold text-fg">Your messages never leave this device.</strong>{' '}
          <span className="text-muted">The model runs on your GPU inside this tab. Nothing is sent or stored, and closing the tab clears the conversation.</span>
        </p>
      </div>

      {!ready && (
        <ModelGate
          models={[model]}
          gpu={meta.gpu}
          status={llm.status}
          progress={llm.progress}
          cached={llm.cached}
          device="webgpu"
          error={llm.error}
          onLoad={() => void llm.load()}
          onCancel={llm.cancel}
          picker={<ModelPicker value={model.id} onChange={onModel} options={CHAT_MODELS.map((m) => ({ key: m.id, model: m, blurb: m.blurb }))} />}
        />
      )}

      {ready && (
        <div className="card flex h-[min(72vh,720px)] min-h-[460px] flex-col overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 text-sm">
            <span className="inline-flex items-center gap-2 px-1 font-mono text-xs text-muted">
              <span className="size-1.5 rounded-full bg-ok" aria-hidden /> {model.name} · WebGPU
            </span>
            <details className="relative">
              <summary className="btn-quiet min-h-8 cursor-pointer list-none py-1">Settings</summary>
              <div className="absolute left-0 z-20 mt-2 w-[min(90vw,380px)] space-y-3 rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)]">
                <label className="block">
                  <span className="label">System prompt</span>
                  <textarea className="field min-h-24" value={system} onChange={(e) => setSystem(e.target.value)} />
                </label>
                <label className="block">
                  <span className="label">Creativity (temperature {temperature.toFixed(1)})</span>
                  <input type="range" min={0} max={1.5} step={0.1} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} className="w-full accent-[var(--accent-fill)]" />
                </label>
                <label className="block">
                  <span className="label">Model (switching clears the chat)</span>
                  <select className="field" value={model.id} onChange={(e) => onModel(e.target.value)} disabled={busy}>
                    {CHAT_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.sizeMB >= 1000 ? `${(m.sizeMB / 1000).toFixed(1)} GB` : `${m.sizeMB} MB`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </details>
            <div className="ml-auto flex gap-1">
              {messages.length > 0 && <CopyButton text={transcript} label="Copy chat" className="btn-quiet min-h-8 py-1" />}
              <button type="button" className="btn-quiet min-h-8 py-1" onClick={() => setMessages([])} disabled={busy || !messages.length}>
                <IconTrash width={16} height={16} /> Clear
              </button>
            </div>
          </div>

          <div
            ref={logRef}
            className="flex-1 space-y-4 overflow-y-auto p-4"
            aria-live="polite"
            aria-label="Conversation"
            onScroll={(e) => {
              const el = e.currentTarget;
              stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            }}
          >
            {messages.length === 0 && (
              <div className="mx-auto max-w-xl py-6 text-center">
                <p className="font-display text-2xl tracking-[-0.02em]">Ask anything.</p>
                <p className="mt-1 text-sm text-muted">Replies are written on your GPU, a few words at a time.</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {STARTERS.map((s) => (
                    <button key={s} type="button" className="rounded-lg border border-line bg-surface p-3 text-left text-sm text-muted transition hover:border-line-strong hover:text-fg" onClick={() => void send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`rise text-[15px] leading-relaxed ${m.role === 'user' ? 'max-w-[85%] rounded-lg bg-surface-2 px-3.5 py-2 text-fg' : 'w-full max-w-[44rem] border-l-2 border-line pl-4'}`}>
                  {m.role === 'assistant' && <p className="eyebrow mb-1">{model.name}</p>}
                  {m.role === 'assistant' ? (
                    m.content ? (
                      <Markdown text={m.content} />
                    ) : (
                      <span className="inline-flex items-center gap-2 py-0.5 text-sm text-faint" role="status">
                        <span className="inline-block h-4 w-1.5 animate-pulse bg-accent-fill" aria-hidden /> Reading your message…
                      </span>
                    )
                  ) : (
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  )}
                  {m.stats && <p className="mt-1.5 font-mono text-xs text-faint tabular-nums">{m.stats}</p>}
                </div>
              </div>
            ))}
          </div>

          <form
            className="flex items-end gap-2 border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <label htmlFor="chat-in" className="sr-only">
              Message
            </label>
            <textarea
              id="chat-in"
              ref={inputRef}
              rows={1}
              className="field max-h-40 min-h-11 resize-none"
              placeholder="Message (Enter to send, Shift+Enter for a new line)"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${Math.min(160, e.currentTarget.scrollHeight)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                }
              }}
            />
            {busy ? (
              <button type="button" className="btn-ghost min-h-11" onClick={stop} aria-label="Stop generating">
                <IconStop /> Stop
              </button>
            ) : (
              <button type="submit" className="btn-primary min-h-11" disabled={!input.trim()} aria-label="Send">
                <IconSend /> Send
              </button>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
