import { AutoModelForVision2Seq, AutoProcessor, RawImage, TextStreamer } from '@huggingface/transformers';
import { defineWorker } from '../../lib/worker-runtime';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
}

defineWorker({
  async load({ device, options, progress }) {
    const id = String(options.model);
    const dtype = device === 'webgpu' ? { embed_tokens: 'fp16', vision_encoder: 'q4', decoder_model_merged: 'q4' } : { embed_tokens: 'q8', vision_encoder: 'q4', decoder_model_merged: 'q4' };
    const [processor, model] = await Promise.all([
      AutoProcessor.from_pretrained(id, { progress_callback: progress }),
      AutoModelForVision2Seq.from_pretrained(id, { device, dtype: dtype as any, progress_callback: progress }),
    ]);
    return { processor, model };
  },
  describe: (_s, d) => '4-bit',
  async run({ processor, model }, input: { bitmap: ImageBitmap; turns: Turn[] }, { partial }) {
    const t0 = performance.now();
    const c = new OffscreenCanvas(input.bitmap.width, input.bitmap.height);
    c.getContext('2d')!.drawImage(input.bitmap, 0, 0);
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    const image = new RawImage(d.data, d.width, d.height, 4).rgb();
    // The image goes with the first question; later turns are text only.
    const messages = input.turns.map((t, i) => ({ role: t.role, content: i === 0 ? [{ type: 'image' }, { type: 'text', text: t.text }] : [{ type: 'text', text: t.text }] }));
    const text = (processor as any).apply_chat_template(messages, { add_generation_prompt: true });
    const inputs = await (processor as any)(text, [image], { do_image_splitting: false });
    let out = '';
    const streamer = new TextStreamer((processor as any).tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (t: string) => {
        out += t;
        partial({ text: out });
      },
    });
    await (model as any).generate({ ...inputs, max_new_tokens: 384, do_sample: false, repetition_penalty: 1.1, streamer });
    return { text: out.trim(), ms: performance.now() - t0 };
  },
});
