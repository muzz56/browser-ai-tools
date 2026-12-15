import type { Chunk } from './worker';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Two lines of at most 42 characters, the usual broadcast subtitle limit. */
const LINE = 42;
const MAX_CHARS = LINE * 2;
const MAX_DURATION = 6;
const PAUSE = 0.7;

/** Group word-level chunks into subtitle cues; segment-level chunks pass through. */
export function toCues(chunks: Chunk[], words: boolean): Cue[] {
  if (!words) return chunks.map((c) => ({ start: c.start, end: Math.max(c.end, c.start + 0.3), text: c.text.trim() }));
  const cues: Cue[] = [];
  let cur: Cue | null = null;
  for (const w of chunks) {
    const word = w.text;
    if (cur) {
      const joined = (cur.text + word).trim();
      const gap = w.start - cur.end;
      const sentenceEnd = /[.!?…]["')\]]?$/.test(cur.text.trim());
      const clauseEnd = /[,;:]$/.test(cur.text.trim()) && cur.text.length > LINE;
      if (joined.length > MAX_CHARS || w.end - cur.start > MAX_DURATION || gap > PAUSE || sentenceEnd || clauseEnd) {
        cues.push({ ...cur, text: cur.text.trim() });
        cur = null;
      }
    }
    if (!cur) cur = { start: w.start, end: w.end, text: word };
    else {
      cur.text += word;
      cur.end = w.end;
    }
  }
  if (cur) cues.push({ ...cur, text: cur.text.trim() });
  // Give each cue at least ~0.5 s on screen without overlapping the next.
  for (let i = 0; i < cues.length; i++) {
    const next = cues[i + 1]?.start ?? Infinity;
    if (cues[i].end - cues[i].start < 0.5) cues[i].end = Math.min(cues[i].start + 0.5, next);
  }
  return cues.filter((c) => c.text);
}

/** Break a cue into two balanced lines when it is longer than one line. */
export function wrap(text: string) {
  if (text.length <= LINE) return text;
  const mid = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

function stamp(t: number, sep: ',' | '.') {
  const ms = Math.max(0, Math.round(t * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(s)}${sep}${p(r, 3)}`;
}

export function toSRT(cues: Cue[]) {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${wrap(c.text)}\n`).join('\n');
}

export function toVTT(cues: Cue[]) {
  return `WEBVTT\n\n${cues.map((c) => `${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${wrap(c.text)}\n`).join('\n')}`;
}

/** Plain text, one paragraph per long pause. */
export function toTXT(chunks: Chunk[]) {
  let out = '';
  let prevEnd = 0;
  for (const c of chunks) {
    if (out && c.start - prevEnd > 2.5) out = out.trimEnd() + '\n\n';
    out += c.text;
    prevEnd = c.end;
  }
  return out.replace(/[ \t]+/g, ' ').replace(/\n /g, '\n').trim() + '\n';
}

export function clock(t: number) {
  const s = Math.floor(t);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}
