import { pipeline, RawImage, type ImageToImagePipeline } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';

const TILE = 128;
const PAD = 12;

defineWorker({
  async load({ device, options, progress }) {
    const up = (await pipeline('image-to-image', String(options.model), {
      device,
      dtype: 'fp32',
      progress_callback: progress,
    })) as ImageToImagePipeline;
    return { up, scale: Number(options.scale ?? 2) };
  },
  describe: () => 'fp32',
  async run({ up, scale: SCALE }, input: { bitmap: ImageBitmap }, { partial }) {
    const t0 = performance.now();
    const { width: W, height: H } = input.bitmap;
    const src = new OffscreenCanvas(W, H);
    const sctx = src.getContext('2d', { willReadFrequently: true })!;
    sctx.drawImage(input.bitmap, 0, 0);
    const out = new OffscreenCanvas(W * SCALE, H * SCALE);
    const octx = out.getContext('2d')!;

    const cols = Math.ceil(W / TILE);
    const rows = Math.ceil(H / TILE);
    const total = cols * rows;
    let done = 0;
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        // Core tile plus a margin of context on every side; the margin is trimmed after upscaling.
        const x0 = tx * TILE;
        const y0 = ty * TILE;
        const x1 = Math.min(W, x0 + TILE);
        const y1 = Math.min(H, y0 + TILE);
        const px0 = Math.max(0, x0 - PAD);
        const py0 = Math.max(0, y0 - PAD);
        const px1 = Math.min(W, x1 + PAD);
        const py1 = Math.min(H, y1 + PAD);
        const d = sctx.getImageData(px0, py0, px1 - px0, py1 - py0);
        const tile = new RawImage(d.data, d.width, d.height, 4).rgb();
        const res = (await up(tile)) as RawImage | RawImage[];
        const img = (Array.isArray(res) ? res[0] : res).rgba();
        const tileCanvas = new OffscreenCanvas(img.width, img.height);
        tileCanvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
        // The model may pad its input to a multiple of its window size; crop by position, not by size.
        const sx = (x0 - px0) * SCALE;
        const sy = (y0 - py0) * SCALE;
        octx.drawImage(tileCanvas, sx, sy, (x1 - x0) * SCALE, (y1 - y0) * SCALE, x0 * SCALE, y0 * SCALE, (x1 - x0) * SCALE, (y1 - y0) * SCALE);
        done++;
        partial({ done, total });
      }
    }
    // Preserve transparency from the original (the model only sees RGB).
    const alpha = sctx.getImageData(0, 0, W, H).data;
    let hasAlpha = false;
    for (let i = 3; i < alpha.length; i += 4) if (alpha[i] < 255) { hasAlpha = true; break; }
    if (hasAlpha) {
      const mask = new OffscreenCanvas(W * SCALE, H * SCALE);
      const mctx = mask.getContext('2d')!;
      mctx.imageSmoothingQuality = 'high';
      mctx.drawImage(input.bitmap, 0, 0, W * SCALE, H * SCALE);
      octx.globalCompositeOperation = 'destination-in';
      octx.drawImage(mask, 0, 0);
    }
    const blob = await out.convertToBlob({ type: 'image/png' });
    return { blob, width: W * SCALE, height: H * SCALE, ms: performance.now() - t0 };
  },
});
