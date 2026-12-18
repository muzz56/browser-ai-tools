import { pipeline, RawImage } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';

defineWorker({
  async load({ device, progress }) {
    const dtype = device === 'webgpu' ? 'fp16' : 'q8';
    const depth = await pipeline('depth-estimation', MODEL.id, { device, dtype, progress_callback: progress });
    return { depth, dtype };
  },
  describe: (s) => s.dtype,
  async run({ depth }, input: { bitmap: ImageBitmap }) {
    const t0 = performance.now();
    const { bitmap } = input;
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    const res: any = await depth(new RawImage(d.data, d.width, d.height, 4));
    const out = (Array.isArray(res) ? res[0] : res).depth as RawImage;
    // Back to the photo's size so pixels line up with the image.
    const resized = await out.resize(bitmap.width, bitmap.height);
    const map = new Uint8ClampedArray(resized.data as Uint8Array);
    return { map, width: resized.width, height: resized.height, ms: performance.now() - t0 };
  },
  transfer: (o: { map: Uint8ClampedArray }) => [o.map.buffer as ArrayBuffer],
});
