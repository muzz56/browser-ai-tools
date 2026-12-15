import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';

export interface TranscribeInput {
  audio: Float32Array;
  language: string | null;
  task: 'transcribe' | 'translate';
  words: boolean;
}
export interface Chunk {
  text: string;
  start: number;
  end: number;
}
export interface TranscribeOutput {
  chunks: Chunk[];
  words: boolean;
  ms: number;
}

const SR = 16000;
const MAX_WIN = 30 * SR;
const MIN_WIN = 22 * SR;

/** Cut points: windows ≤ 30 s, ending at the quietest 100 ms frame in the last ~8 s of the window. */
function windows(audio: Float32Array): [number, number][] {
  const out: [number, number][] = [];
  let start = 0;
  const frame = SR / 10;
  while (start < audio.length) {
    if (audio.length - start <= MAX_WIN) {
      out.push([start, audio.length]);
      break;
    }
    let best = start + MAX_WIN;
    let bestEnergy = Infinity;
    for (let f = start + MIN_WIN; f + frame <= start + MAX_WIN; f += frame) {
      let e = 0;
      for (let i = f; i < f + frame; i++) e += audio[i] * audio[i];
      if (e < bestEnergy) {
        bestEnergy = e;
        best = f + frame / 2;
      }
    }
    out.push([start, best]);
    start = best;
  }
  return out;
}

defineWorker({
  async load({ device, options, progress }) {
    const asr = (await pipeline('automatic-speech-recognition', String(options.model), {
      device,
      dtype: 'q8',
      progress_callback: progress,
    })) as AutomaticSpeechRecognitionPipeline;
    return { asr };
  },
  describe: () => '8-bit',
  async run({ asr }, input: TranscribeInput, { partial }) {
    const t0 = performance.now();
    const wins = windows(input.audio);
    const chunks: Chunk[] = [];
    for (let w = 0; w < wins.length; w++) {
      const [a, b] = wins[w];
      const offset = a / SR;
      const segment = input.audio.subarray(a, b);
      const res: any = await asr(segment, {
        return_timestamps: input.words ? 'word' : true,
        language: input.language ?? undefined,
        task: input.task,
        chunk_length_s: 30,
      } as any);
      const segEnd = (b - a) / SR;
      for (const c of res.chunks ?? [{ text: res.text, timestamp: [0, segEnd] }]) {
        const [s, e] = c.timestamp ?? [0, segEnd];
        const text = String(c.text ?? '');
        if (!text.trim()) continue;
        chunks.push({ text, start: offset + (s ?? 0), end: offset + Math.min(e ?? segEnd, segEnd) });
      }
      partial({ done: w + 1, total: wins.length, chunks: chunks.slice() });
    }
    return { chunks, words: input.words, ms: performance.now() - t0 } satisfies TranscribeOutput;
  },
});
