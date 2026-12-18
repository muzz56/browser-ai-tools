import { useMemo, useState } from 'react';
import { LlmTool } from '../../components/kit/LlmTool';
import { CODE_MODELS, CODE_MOBILE } from '../../lib/llm-models';

/** The model is asked for the pattern on a line starting with "REGEX:", then an explanation. */
function parse(raw: string) {
  const line = raw.match(/REGEX:\s*`*\/?(.+?)\/?([gimsuy]*)`*\s*$/m);
  let src = line?.[1]?.trim() ?? '';
  if (!src) {
    const code = raw.match(/```[\w]*\n([\s\S]*?)```/);
    src = code?.[1].trim().replace(/^\/(.*)\/[gimsuy]*$/, '$1') ?? '';
  }
  return src;
}

function Tester({ pattern }: { pattern: string }) {
  const [text, setText] = useState('');
  const [flags, setFlags] = useState('g');
  const { re, error } = useMemo(() => {
    try {
      return { re: new RegExp(pattern, flags.includes('g') ? flags : flags + 'g'), error: '' };
    } catch (e) {
      return { re: null, error: (e as Error).message };
    }
  }, [pattern, flags]);
  const parts = useMemo(() => {
    if (!re || !text) return [];
    const out: { m: boolean; t: string }[] = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (m[0] === '') continue;
      out.push({ m: false, t: text.slice(last, m.index) }, { m: true, t: m[0] });
      last = m.index! + m[0].length;
    }
    out.push({ m: false, t: text.slice(last) });
    return out;
  }, [re, text]);
  const count = parts.filter((p) => p.m).length;
  return (
    <div className="mt-4 space-y-2 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm whitespace-nowrap">/{pattern}/{flags}</code>
        {(['i', 'm'] as const).map((f) => (
          <label key={f} className={`choice ${flags.includes(f) ? 'choice-on' : ''}`} title={f === 'i' ? 'Ignore case' : 'Multiline (^ and $ match each line)'}>
            <input type="checkbox" className="sr-only" checked={flags.includes(f)} onChange={(e) => setFlags((x) => (e.target.checked ? x + f : x.replace(f, '')))} />
            {f === 'i' ? 'Ignore case' : 'Each line'}
          </label>
        ))}
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">That pattern doesn't compile in JavaScript: {error}</p>
      ) : (
        <>
          <label className="block">
            <span className="label">Test it {text && <span className="normal-case tracking-normal text-faint">· {count} match{count === 1 ? '' : 'es'}</span>}</span>
            <textarea className="field min-h-24 font-mono text-[13px] sm:text-[13px]" placeholder="Paste some text to try it on…" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          {text && (
            <p className="rounded-lg border border-line p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words" aria-label="Matches highlighted">
              {parts.map((p, i) => (p.m ? <mark key={i} className="rounded-sm bg-accent-soft px-0.5 text-fg ring-1 ring-accent/40">{p.t}</mark> : <span key={i}>{p.t}</span>))}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LlmTool
      config={{
        models: CODE_MODELS,
        mobileModel: CODE_MOBILE,
        input: { label: 'Describe the pattern', rows: 4, placeholder: 'e.g. Canadian postal codes like K1A 0B1, with or without the space', sample: 'Times in 24-hour format like 09:30 or 23:59, but not 24:00 or 7:5' },
        system: 'You write JavaScript regular expressions. First line: REGEX: followed by the pattern only, without slashes or flags. Then a blank line and a short Markdown bullet list explaining each part. Prefer simple, readable patterns.',
        prompt: (text) => `Write a regular expression for: ${text}`,
        runLabel: 'Build regex',
        output: { label: 'Regex', format: 'markdown' },
        temperature: 0.1,
        maxTokens: 500,
        after: (raw) => {
          const p = parse(raw);
          return p ? <Tester key={p} pattern={p} /> : <p className="mt-3 text-sm text-warn">Couldn't find a pattern in that answer. Try Again.</p>;
        },
      }}
    />
  );
}
