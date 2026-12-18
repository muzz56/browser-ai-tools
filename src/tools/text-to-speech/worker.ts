import { KokoroTTS, TextSplitterStream } from 'kokoro-js';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';

export interface Segment {
  text: string;
  voice: string;
}

defineWorker({
  async load({ progress }) {
    const tts = await KokoroTTS.from_pretrained(MODEL.id, { dtype: 'q8', device: 'wasm', progress_callback: progress });
    return { tts };
  },
  describe: () => '8-bit',
  async run({ tts }, input: { segments: Segment[]; speed: number }, { partial }) {
    const t0 = performance.now();
    let n = 0;
    for (let s = 0; s < input.segments.length; s++) {
      const seg = input.segments[s];
      // kokoro-js never closes the splitter it makes from a plain string, so the last sentence would never come out.
      const splitter = new TextSplitterStream();
      splitter.push(seg.text);
      splitter.close();
      for await (const chunk of tts.stream(splitter, { voice: seg.voice as any, speed: input.speed })) {
        partial({ segment: s, index: n++, text: chunk.text, audio: chunk.audio.audio as Float32Array });
      }
    }
    return { ms: performance.now() - t0, sampleRate: 24000 };
  },
});
