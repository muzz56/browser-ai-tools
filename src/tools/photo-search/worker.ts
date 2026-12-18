import { AutoProcessor, AutoTokenizer, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';

type Input = { op: 'images'; bitmaps: ImageBitmap[] } | { op: 'text'; query: string };

const norm = (v: Float32Array) => {
  let s = 0;
  for (const x of v) s += x * x;
  s = Math.sqrt(s) || 1;
  return v.map((x) => x / s);
};

defineWorker({
  async load({ device, progress }) {
    const dtype = 'q8';
    const [processor, tokenizer, vision, text] = await Promise.all([
      AutoProcessor.from_pretrained(MODEL.id, { progress_callback: progress }),
      AutoTokenizer.from_pretrained(MODEL.id, { progress_callback: progress }),
      CLIPVisionModelWithProjection.from_pretrained(MODEL.id, { device, dtype, progress_callback: progress }),
      CLIPTextModelWithProjection.from_pretrained(MODEL.id, { device, dtype, progress_callback: progress }),
    ]);
    return { processor, tokenizer, vision, text };
  },
  describe: () => '8-bit',
  async run(s: any, input: Input) {
    if (input.op === 'text') {
      const inputs = s.tokenizer([input.query], { padding: true, truncation: true });
      const { text_embeds } = await s.text(inputs);
      return { vectors: [norm(text_embeds.data as Float32Array)] };
    }
    const images = input.bitmaps.map((b) => {
      const c = new OffscreenCanvas(b.width, b.height);
      c.getContext('2d')!.drawImage(b, 0, 0);
      const d = c.getContext('2d')!.getImageData(0, 0, b.width, b.height);
      b.close();
      return new RawImage(d.data, d.width, d.height, 4).rgb();
    });
    const inputs = await s.processor(images);
    const { image_embeds } = await s.vision(inputs);
    const dim = image_embeds.dims.at(-1);
    const data = image_embeds.data as Float32Array;
    return { vectors: images.map((_, i) => norm(data.slice(i * dim, (i + 1) * dim))) };
  },
});
