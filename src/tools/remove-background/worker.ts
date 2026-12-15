import { pipeline, RawImage } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';

interface Input {
  bitmap: ImageBitmap;
}
interface Output {
  /** Foreground mask, same size as the input, one byte per pixel. */
  mask: Uint8ClampedArray;
  width: number;
  height: number;
  ms: number;
}

defineWorker({
  async load({ device, options, progress, status }) {
    const model = String(options.model);
    // 8-bit weights are smallest and fast on the CPU; WebGPU prefers fp16.
    const dtype = device === 'webgpu' ? 'fp16' : 'q8';
    status('Downloading model…');
    const seg = await pipeline('background-removal', model, {
      device,
      dtype,
      progress_callback: progress,
    });
    return { seg, dtype };
  },
  describe: (s) => s.dtype,
  async run({ seg }, input) {
    const { bitmap } = input as Input;
    const t0 = performance.now();
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const image = new RawImage(data.data, data.width, data.height, 4);
    const res = (await seg(image)) as RawImage | RawImage[];
    const out = Array.isArray(res) ? res[0] : res;
    // The pipeline returns RGBA at the input size; keep only the alpha channel.
    const mask = new Uint8ClampedArray(out.width * out.height);
    const src = out.data as Uint8ClampedArray;
    for (let i = 0, j = 3; i < mask.length; i++, j += 4) mask[i] = src[j];
    return { mask, width: out.width, height: out.height, ms: performance.now() - t0 };
  },
  transfer: (o: Output) => [o.mask.buffer as ArrayBuffer],
});
