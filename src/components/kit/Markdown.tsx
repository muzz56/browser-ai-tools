import { Fragment, type ReactNode } from 'react';

/** A tiny, safe Markdown subset for model output: code fences, lists, headings, **bold**, `code`. No HTML. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const parts = text.split(/```/);
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const nl = part.indexOf('\n');
      const lang = nl > -1 ? part.slice(0, nl).trim() : '';
      const code = nl > -1 ? part.slice(nl + 1) : part;
      blocks.push(
        <pre key={`c${i}`} className="my-3 overflow-x-auto rounded-xl border border-line bg-bg p-3 font-mono text-[13px] leading-relaxed">
          {lang && <span className="mb-1 block text-xs text-faint">{lang}</span>}
          <code>{code.replace(/\n$/, '')}</code>
        </pre>,
      );
      return;
    }
    const lines = part.split('\n');
    let list: { ordered: boolean; items: string[] } | null = null;
    let para: string[] = [];
    const flushPara = () => {
      if (para.length) blocks.push(<p key={`p${i}-${blocks.length}`} className="my-2 first:mt-0 last:mb-0">{inline(para.join(' '))}</p>);
      para = [];
    };
    const flushList = () => {
      if (!list) return;
      const Tag = list.ordered ? 'ol' : 'ul';
      blocks.push(
        <Tag key={`l${i}-${blocks.length}`} className={`my-2 space-y-1 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc'} marker:text-accent`}>
          {list.items.map((it, j) => (
            <li key={j}>{inline(it)}</li>
          ))}
        </Tag>,
      );
      list = null;
    };
    for (const raw of lines) {
      const line = raw.trimEnd();
      const ul = line.match(/^\s*[-*•]\s+(.*)$/);
      const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      const h = line.match(/^#{1,4}\s+(.*)$/);
      if (ul || ol) {
        flushPara();
        const ordered = !!ol;
        if (list && list.ordered !== ordered) flushList();
        list ??= { ordered, items: [] };
        list.items.push((ul ?? ol)![1]);
      } else if (h) {
        flushPara();
        flushList();
        blocks.push(<p key={`h${i}-${blocks.length}`} className="mt-3 mb-1 font-semibold">{inline(h[1])}</p>);
      } else if (!line.trim()) {
        flushPara();
        flushList();
      } else {
        flushList();
        para.push(line);
      }
    }
    flushPara();
    flushList();
  });
  return <>{blocks}</>;
}

function inline(s: string): ReactNode {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(<Fragment key={k++}>{s.slice(last, m.index)}</Fragment>);
    const tok = m[0];
    out.push(
      tok.startsWith('**') ? (
        <strong key={k++} className="font-semibold text-fg">
          {tok.slice(2, -2)}
        </strong>
      ) : (
        <code key={k++} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em]">
          {tok.slice(1, -1)}
        </code>
      ),
    );
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(<Fragment key={k++}>{s.slice(last)}</Fragment>);
  return out;
}
