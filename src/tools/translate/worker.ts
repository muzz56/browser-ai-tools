import { pipeline, type TranslationPipeline } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';

defineWorker({
  async load({ device, options, progress }) {
    const ids = options.models as string[];
    const steps: TranslationPipeline[] = [];
    for (const id of ids) steps.push((await pipeline('translation', id, { device, dtype: 'q8', progress_callback: progress })) as TranslationPipeline);
    return { steps };
  },
  describe: () => '8-bit',
  async run({ steps }, input: { paragraphs: string[] }, { partial }) {
    const t0 = performance.now();
    const out: string[] = [];
    for (const para of input.paragraphs) {
      if (!para.trim()) {
        out.push(para);
        continue;
      }
      // Marian models work best a few sentences at a time.
      const sentences = para.match(/[^.!?。！？]+[.!?。！？]*\s*/g) ?? [para];
      const parts: string[] = [];
      for (let i = 0; i < sentences.length; i += 3) {
        let text = sentences.slice(i, i + 3).join('').trim();
        for (const step of steps) text = ((await step(text, { max_new_tokens: 512 })) as any)[0].translation_text;
        parts.push(text);
        partial({ text: [...out, parts.join(' ')].join('\n') });
      }
      out.push(parts.join(' '));
    }
    return { text: out.join('\n'), ms: performance.now() - t0 };
  },
});
