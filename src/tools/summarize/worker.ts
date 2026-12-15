import { pipeline, TextStreamer, type TextGenerationPipeline } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';

export type Style = 'bullets' | 'paragraph' | 'tldr';

const STYLE_PROMPT: Record<Style, string> = {
  bullets:
    'List the most important points of the whole text as 3 to 6 short bullet points. The first bullet must state the main point. Start every bullet with "- ". Output only the bullets.',
  paragraph: 'Summarize the whole text in one short paragraph of 3 to 5 sentences, starting with the main point. Output only the paragraph.',
  tldr: 'State the main point of the whole text in one sentence. Output only that sentence.',
};

const CHUNK = 5000;

/** Split on paragraph, then sentence boundaries into pieces of at most ~CHUNK characters. */
function split(text: string): string[] {
  const paras = text.split(/\n\s*\n/);
  const out: string[] = [];
  let cur = '';
  const push = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = '';
  };
  for (const p of paras) {
    if (p.length > CHUNK) {
      for (const s of p.split(/(?<=[.!?])\s+/)) {
        if (cur.length + s.length > CHUNK) push();
        cur += s + ' ';
      }
    } else {
      if (cur.length + p.length > CHUNK) push();
      cur += p + '\n\n';
    }
  }
  push();
  return out;
}

defineWorker({
  async load({ progress }) {
    const generator = (await pipeline('text-generation', MODEL.id, {
      // The 4-bit WebGPU build of this model currently produces garbage on some GPUs, and the
      // 8-bit CPU build is quick enough for summaries, so this tool always runs on the CPU.
      device: 'wasm',
      dtype: 'q8',
      progress_callback: progress,
    })) as TextGenerationPipeline;
    return { generator };
  },
  describe: () => '8-bit',
  async run({ generator }, input: { text: string; style: Style }, { partial }) {
    const t0 = performance.now();
    const ask = async (system: string, user: string, maxTokens: number, onText?: (t: string) => void) => {
      let acc = '';
      const streamer = onText
        ? new TextStreamer(generator.tokenizer, {
            skip_prompt: true,
            skip_special_tokens: true,
            callback_function: (t: string) => {
              acc += t;
              onText(acc);
            },
          })
        : undefined;
      const out: any = await generator(
        [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        { max_new_tokens: maxTokens, do_sample: false, repetition_penalty: 1.1, streamer } as any,
      );
      const msgs = out[0].generated_text;
      return String(Array.isArray(msgs) ? msgs.at(-1).content : msgs).trim();
    };

    const parts = split(input.text);
    const system = 'You are a careful assistant that writes faithful, concise summaries. Never add facts that are not in the text.';
    let source = input.text;
    if (parts.length > 1) {
      const notes: string[] = [];
      for (let i = 0; i < parts.length; i++) {
        partial({ phase: 'parts', done: i, total: parts.length, text: '' });
        notes.push(await ask(system, `Summarize this part of a longer document as 2 to 4 bullet points. Output only the bullets.\n\n"""\n${parts[i]}\n"""`, 160));
      }
      source = notes.join('\n');
    }
    partial({ phase: 'final', done: parts.length, total: parts.length, text: '' });
    const lead = parts.length > 1 ? 'These are notes taken from each part of a long document. ' : '';
    const text = await ask(system, `${lead}${STYLE_PROMPT[input.style]}\n\n"""\n${source}\n"""`, input.style === 'tldr' ? 80 : 320, (t) =>
      partial({ phase: 'final', done: parts.length, total: parts.length, text: t }),
    );
    return { text, parts: parts.length, ms: performance.now() - t0 };
  },
});
