import { pipeline, type TokenClassificationPipeline } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';
import type { PiiType, Span } from './detect';

const MAP: Record<string, PiiType> = { PER: 'PERSON', LOC: 'LOCATION', ORG: 'ORG' };

/** Split into ~1,200-character pieces on line or sentence boundaries, keeping offsets. */
function pieces(text: string): [number, string][] {
  const out: [number, string][] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + 1200);
    if (end < text.length) {
      const window = text.slice(start, end);
      const cut = Math.max(window.lastIndexOf('\n'), window.lastIndexOf('. '));
      if (cut > 300) end = start + cut + 1;
    }
    out.push([start, text.slice(start, end)]);
    start = end;
  }
  return out;
}

defineWorker({
  async load({ device, progress }) {
    const ner = (await pipeline('token-classification', MODEL.id, {
      device,
      dtype: 'q8',
      progress_callback: progress,
    })) as TokenClassificationPipeline;
    return { ner };
  },
  describe: () => '8-bit',
  async run({ ner }, input: { text: string }, { partial }) {
    const spans: Span[] = [];
    const parts = pieces(input.text);
    for (let i = 0; i < parts.length; i++) {
      const [offset, chunk] = parts[i];
      const ents = (await ner(chunk, { aggregation_strategy: 'simple' } as any)) as any[];
      let cursor = 0;
      for (const e of ents) {
        const type = MAP[e.entity_group ?? String(e.entity ?? '').replace(/^[BI]-/, '')];
        if (!type || e.score < 0.6) continue;
        let s: number = e.start;
        let en: number = e.end;
        if (typeof s !== 'number' || typeof en !== 'number') {
          // Older outputs have no offsets: find the word in the text after the previous match.
          const word = String(e.word).replace(/ ##/g, '').replace(/^##/, '');
          const idx = chunk.indexOf(word, cursor);
          if (idx < 0) continue;
          s = idx;
          en = idx + word.length;
        }
        // Grow to whole words (sub-word tokens can cut a name in half).
        while (s > 0 && /[\p{L}\p{N}'-]/u.test(chunk[s - 1])) s--;
        while (en < chunk.length && /[\p{L}\p{N}]/u.test(chunk[en])) en++;
        cursor = en;
        const text = input.text.slice(offset + s, offset + en);
        if (text.trim().length < 2) continue;
        spans.push({ start: offset + s, end: offset + en, type, text, source: 'ai', score: e.score });
      }
      partial({ done: i + 1, total: parts.length });
    }
    return { spans };
  },
});
