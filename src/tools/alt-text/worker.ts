import { AutoProcessor, Florence2ForConditionalGeneration, RawImage } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';
import { MODEL } from './meta';

export type Detail = '<CAPTION>' | '<DETAILED_CAPTION>' | '<MORE_DETAILED_CAPTION>';

defineWorker({
  async load({ device, progress }) {
    const dtype =
      device === 'webgpu'
        ? { embed_tokens: 'fp16', vision_encoder: 'fp16', encoder_model: 'q4', decoder_model_merged: 'q4' }
        : { embed_tokens: 'q8', vision_encoder: 'q8', encoder_model: 'q8', decoder_model_merged: 'q8' };
    const [model, processor] = await Promise.all([
      Florence2ForConditionalGeneration.from_pretrained(MODEL.id, { device, dtype: dtype as any, progress_callback: progress }),
      AutoProcessor.from_pretrained(MODEL.id, { progress_callback: progress }),
    ]);
    return { model, processor, device };
  },
  describe: (_s, device) => (device === 'webgpu' ? 'fp16 + 4-bit' : '8-bit'),
  async run({ model, processor }, input: { bitmap: ImageBitmap; task: Detail }) {
    const t0 = performance.now();
    const c = new OffscreenCanvas(input.bitmap.width, input.bitmap.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(input.bitmap, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    const image = new RawImage(d.data, d.width, d.height, 4).rgb();
    const p: any = processor;
    const prompts = p.construct_prompts(input.task);
    const inputs = await p(image, prompts);
    const ids: any = await (model as any).generate({ ...inputs, max_new_tokens: 160, num_beams: 1 });
    const decoded = p.batch_decode(ids, { skip_special_tokens: false })[0];
    const result = p.post_process_generation(decoded, input.task, image.size);
    const text = String(result[input.task] ?? '').trim();
    return { text, ms: performance.now() - t0 };
  },
});
