import { AutoProcessor, RawImage, SamModel, Tensor } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';

type Input =
  | { op: 'embed'; bitmap: ImageBitmap }
  | { op: 'decode'; points: { x: number; y: number; positive: boolean }[] };

interface State {
  model: SamModel;
  processor: any;
  dtype: string;
  embeddings?: any;
  inputs?: any;
}

defineWorker<State, Input, unknown>({
  async load({ device, progress }) {
    const dtype = device === 'webgpu' ? 'fp16' : 'q8';
    const [model, processor] = await Promise.all([
      SamModel.from_pretrained(MODEL.id, { device, dtype, progress_callback: progress }),
      AutoProcessor.from_pretrained(MODEL.id, { progress_callback: progress }),
    ]);
    return { model: model as SamModel, processor, dtype };
  },
  describe: (s) => s.dtype,
  async run(state, input) {
    const t0 = performance.now();
    if (input.op === 'embed') {
      const { bitmap } = input;
      const c = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height);
      state.inputs = await state.processor(new RawImage(d.data, d.width, d.height, 4).rgb());
      state.embeddings = await (state.model as any).get_image_embeddings(state.inputs);
      return { ms: performance.now() - t0 };
    }
    if (!state.embeddings) throw new Error('No image yet.');
    // Points arrive normalised (0–1); the decoder wants them in the resized input's pixel space.
    const [rh, rw] = state.inputs.reshaped_input_sizes[0];
    const pts = input.points.flatMap((p) => [p.x * rw, p.y * rh]);
    const input_points = new Tensor('float32', Float32Array.from(pts), [1, 1, input.points.length, 2]);
    const input_labels = new Tensor('int64', BigInt64Array.from(input.points.map((p) => (p.positive ? 1n : 0n))), [1, 1, input.points.length]);
    const out: any = await (state.model as any)({ ...state.embeddings, input_points, input_labels });
    const masks = await state.processor.post_process_masks(out.pred_masks, state.inputs.original_sizes, state.inputs.reshaped_input_sizes);
    const scores = out.iou_scores.data as Float32Array;
    let best = 0;
    for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;
    const m = masks[0][0]; // [3, H, W]
    const [, h, w] = m.dims;
    const src = m.data as Uint8Array | boolean[];
    const mask = new Uint8ClampedArray(w * h);
    const off = best * w * h;
    for (let i = 0; i < mask.length; i++) mask[i] = src[off + i] ? 255 : 0;
    return { mask, width: w, height: h, score: scores[best], ms: performance.now() - t0 };
  },
  transfer: (o: any) => (o?.mask ? [o.mask.buffer] : []),
  noFallback: true,
});
