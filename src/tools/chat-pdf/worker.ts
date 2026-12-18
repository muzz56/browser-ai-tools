import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { EMBED } from './meta';

type Input = { op: 'index'; passages: string[] } | { op: 'search'; query: string; k: number };

defineWorker({
  async load({ device, progress }) {
    const embed = (await pipeline('feature-extraction', EMBED.id, { device, dtype: device === 'webgpu' ? 'fp32' : 'q8', progress_callback: progress })) as FeatureExtractionPipeline;
    return { embed, vectors: null as Float32Array | null, dim: 384, count: 0 };
  },
  describe: (_s, d) => (d === 'webgpu' ? 'fp32' : '8-bit'),
  async run(state, input: Input, { partial }) {
    if (input.op === 'index') {
      const { passages } = input;
      const vectors = new Float32Array(passages.length * state.dim);
      const B = 16;
      for (let i = 0; i < passages.length; i += B) {
        const out = await state.embed(passages.slice(i, i + B), { pooling: 'mean', normalize: true });
        vectors.set(out.data as Float32Array, i * state.dim);
        partial({ done: Math.min(passages.length, i + B), total: passages.length });
      }
      state.vectors = vectors;
      state.count = passages.length;
      return { count: passages.length };
    }
    if (!state.vectors) throw new Error('Nothing indexed yet.');
    const q = (await state.embed(input.query, { pooling: 'mean', normalize: true })).data as Float32Array;
    const scores: { i: number; score: number }[] = [];
    for (let p = 0; p < state.count; p++) {
      let s = 0;
      const o = p * state.dim;
      for (let d = 0; d < state.dim; d++) s += q[d] * state.vectors[o + d];
      scores.push({ i: p, score: s });
    }
    scores.sort((a, b) => b.score - a.score);
    return { hits: scores.slice(0, input.k) };
  },
});
