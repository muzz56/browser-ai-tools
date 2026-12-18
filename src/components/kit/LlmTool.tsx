import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { stripThinking, useWebLLM, type LlmModel } from '../../lib/webllm';
import { ModelGate, useCapabilities } from './ModelGate';
import { ModelPicker } from './ModelPicker';
import { Markdown } from './Markdown';
import { CopyButton } from './io';
import { IconRefresh, IconStop } from './icons';

export interface LlmChoice {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

export interface LlmToolConfig {
  models: LlmModel[];
  /** Model to preselect on phones (smaller), defaults to the last model. */
  mobileModel?: string;
  input: { label: string; placeholder: string; sample?: string; mono?: boolean; rows?: number };
  /** Optional second text box (e.g. a database schema, or a list of fields). */
  extra?: { key: string; label: string; placeholder: string; mono?: boolean; optional?: boolean };
  choices?: LlmChoice[];
  system: string;
  /** Builds the user message from the inputs. */
  prompt: (text: string, values: Record<string, string>) => string;
  runLabel: string;
  runIcon?: ReactNode;
  output: {
    label: string;
    /** Markdown rendering (explanations) or plain text (rewrites, code). */
    format: 'markdown' | 'text' | 'code';
    /** Pull the useful part out of the raw reply, e.g. the first code block. */
    clean?: (raw: string) => string;
  };
  temperature?: number;
  maxTokens?: number;
  /** Rendered under the output once there is a result (e.g. a regex tester). */
  after?: (output: string, values: Record<string, string>) => ReactNode;
}

/** First fenced code block, or the whole reply when there is none. */
export function firstCodeBlock(raw: string) {
  const m = raw.match(/```[\w+-]*\n([\s\S]*?)(```|$)/);
  return (m ? m[1] : raw).trim();
}

/** Strip a leading "Here is…:" line and wrapping quotes that small models like to add. */
export function plainReply(raw: string) {
  return raw
    .replace(/^\s*(sure[,!.]?\s*)?(here('s| is| are)[^\n]*:\s*\n+)/i, '')
    .replace(/^"([\s\S]*)"$/, '$1')
    .trim();
}

/**
 * A WebLLM tool with one job: inputs and a few choices on the left, a streamed answer on the right.
 * The model is shared with the site's other WebLLM tools, so it downloads once.
 */
export function LlmTool({ config }: { config: LlmToolConfig }) {
  const caps = useCapabilities();
  const [modelId, setModelId] = useState<string | null>(null);
  useEffect(() => {
    if (caps && !modelId) setModelId(caps.mobile && config.mobileModel ? config.mobileModel : config.models[0].id);
  }, [caps, modelId, config]);
  if (!modelId) return null;
  const model = config.models.find((m) => m.id === modelId)!;
  return <Workspace key={model.id} config={config} model={model} onModel={setModelId} />;
}

function Workspace({ config, model, onModel }: { config: LlmToolConfig; model: LlmModel; onModel: (id: string) => void }) {
  const llm = useWebLLM(model);
  const [text, setText] = useState('');
  const [extra, setExtra] = useState('');
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries((config.choices ?? []).map((c) => [c.key, c.options[0].value])));
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState('');
  const [error, setError] = useState<string | null>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const ready = llm.status === 'ready';
  const allValues = config.extra ? { ...values, [config.extra.key]: extra } : values;
  const output = config.output.clean ? config.output.clean(raw) : raw.trim();
  const canRun = ready && !busy && text.trim().length > 0 && (!config.extra || config.extra.optional || extra.trim().length > 0);

  const run = useCallback(async () => {
    const engine = llm.engineRef.current;
    if (!engine) return;
    setBusy(true);
    setRaw('');
    setStats('');
    setError(null);
    const t0 = performance.now();
    let acc = '';
    let tokens = 0;
    try {
      const stream = await engine.chat.completions.create({
        messages: [
          { role: 'system', content: config.system },
          { role: 'user', content: config.prompt(text.trim(), allValues) },
        ],
        stream: true,
        stream_options: { include_usage: true },
        temperature: config.temperature ?? 0.3,
        max_tokens: config.maxTokens ?? 900,
        ...(model.thinking ? { extra_body: { enable_thinking: false } } : {}),
      } as any);
      for await (const chunk of stream as any) {
        const delta = chunk.choices?.[0]?.delta?.content ?? '';
        if (delta) {
          acc += delta;
          setRaw(stripThinking(acc));
        }
        if (chunk.usage) tokens = chunk.usage.completion_tokens;
      }
      const secs = (performance.now() - t0) / 1000;
      if (tokens) setStats(`${tokens} tokens in ${secs.toFixed(1)} s · ${(tokens / secs).toFixed(0)} tok/s on your GPU`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llm.engineRef, config, model.thinking, text, extra, values]);

  return (
    <div className="space-y-4">
      {!ready && (
        <ModelGate
          models={[model]}
          gpu="required"
          status={llm.status}
          progress={llm.progress}
          cached={llm.cached}
          device="webgpu"
          error={llm.error}
          onLoad={() => void llm.load()}
          onCancel={llm.cancel}
          picker={
            config.models.length > 1 ? (
              <ModelPicker value={model.id} onChange={onModel} options={config.models.map((m) => ({ key: m.id, model: m, blurb: m.blurb }))} />
            ) : undefined
          }
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="llm-in" className="label mb-0">
              {config.input.label}
            </label>
            {config.input.sample && !text && (
              <button type="button" className="btn-quiet py-1 sm:min-h-8" onClick={() => setText(config.input.sample!)}>
                Try a sample
              </button>
            )}
          </div>
          <textarea
            id="llm-in"
            className={`field min-h-44 flex-1 resize-y leading-relaxed ${config.input.mono ? 'font-mono text-[13px] sm:text-[13px]' : ''}`}
            rows={config.input.rows ?? 8}
            placeholder={config.input.placeholder}
            value={text}
            spellCheck={!config.input.mono}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canRun) {
                e.preventDefault();
                void run();
              }
            }}
          />
          {config.extra && (
            <label className="block">
              <span className="label">
                {config.extra.label}
                {config.extra.optional && <span className="ml-1 normal-case tracking-normal text-faint">(optional)</span>}
              </span>
              <textarea className={`field min-h-20 resize-y ${config.extra.mono ? 'font-mono text-[13px] sm:text-[13px]' : ''}`} placeholder={config.extra.placeholder} value={extra} onChange={(e) => setExtra(e.target.value)} />
            </label>
          )}
          {(config.choices ?? []).map((c) => (
            <fieldset key={c.key}>
              <legend className="label">{c.label}</legend>
              <div className="flex flex-wrap gap-1.5">
                {c.options.map((o) => (
                  <label key={o.value} className={`choice ${values[c.key] === o.value ? 'choice-on' : ''}`}>
                    <input type="radio" className="sr-only" name={c.key} checked={values[c.key] === o.value} onChange={() => setValues((v) => ({ ...v, [c.key]: o.value }))} />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            {busy ? (
              <button type="button" className="btn-ghost" onClick={() => void llm.engineRef.current?.interruptGenerate()}>
                <IconStop /> Stop
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={() => void run()} disabled={!canRun}>
                {config.runIcon} {config.runLabel}
              </button>
            )}
            <span className="text-xs text-faint">{ready ? (text.trim() ? 'Ctrl/⌘ + Enter also works' : '') : 'Load the model above first. You can type while it downloads.'}</span>
          </div>
        </div>

        <div className="card flex min-h-64 flex-col p-4" aria-live="polite" aria-busy={busy}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="label mb-0">{config.output.label}</p>
            {output && !busy && (
              <div className="flex gap-1">
                <button type="button" className="btn-quiet py-1 sm:min-h-8" onClick={() => void run()} disabled={!canRun}>
                  <IconRefresh width={16} height={16} /> Again
                </button>
                <CopyButton text={output} className="btn-quiet py-1 sm:min-h-8" />
              </div>
            )}
          </div>
          <div ref={outRef} className="min-h-0 flex-1">
            {!raw && !busy && !error && <p className="text-sm text-faint">The result appears here, written word by word on your device.</p>}
            {busy && !raw && (
              <p className="inline-flex items-center gap-2 text-sm text-faint" role="status">
                <span className="inline-block h-4 w-1.5 animate-pulse bg-accent-fill" aria-hidden /> Thinking…
              </p>
            )}
            {raw &&
              (config.output.format === 'markdown' ? (
                <div className="pop-in text-[15px] leading-relaxed">
                  <Markdown text={raw} />
                </div>
              ) : config.output.format === 'code' ? (
                <pre className="pop-in overflow-x-auto rounded-lg bg-surface-2 p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words">{output}</pre>
              ) : (
                <p className="pop-in text-[15px] leading-relaxed whitespace-pre-wrap">{output}</p>
              ))}
            {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
          </div>
          {stats && <p className="mt-3 font-mono text-xs text-faint tabular-nums">{stats}</p>}
          {output && !busy && config.after?.(output, allValues)}
        </div>
      </div>
    </div>
  );
}
