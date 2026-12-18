import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'Xenova/swin2SR-realworld-sr-x4-64-bsrgan-psnr',
  name: 'Swin2SR real-world ×4',
  sizeMB: 53,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/caidas/swin2SR-realworld-sr-x4-64-bsrgan-psnr',
  author: 'Marcos V. Conde et al.',
  runtime: 'transformers.js',
  note: 'ONNX export by Xenova, fp32. Trained on real-world degradations (BSRGAN): blur, noise and JPEG artefacts.',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'restore-photo',
  name: 'Photo restorer',
  title: 'Restore old, blurry or compressed photos with AI, privately',
  blurb: 'Removes noise and JPEG blocks, sharpens old photos 4×.',
  description: 'Clean up old scans, blurry phone shots and over-compressed JPEGs: noise and blocky artefacts are removed and detail is rebuilt at 4× the size, or kept at the original size. Runs in your browser.',
  intro:
    'Unlike the 2× upscaler, this Swin2SR model was trained on photos that were degraded the way real ones are: blurred, noisy, shrunk and saved as low-quality JPEGs again and again. It removes those artefacts while rebuilding detail at four times the resolution. Tick "Keep original size" to just clean the photo up without enlarging it.',
  category: 'image',
  keywords: ['photo restoration', 'restore old photos', 'denoise', 'remove jpeg artifacts', 'deblur', 'enhance photo', 'swin2sr', '4x upscale', 'unblur'],
  icon: 'restore',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Download the 53 MB model once; it is cached for next time.',
    'Drop a photo. Large photos are reduced to 768 pixels first, because the result is four times bigger.',
    'The photo is restored tile by tile in a background worker, on your GPU when available.',
    'Drag the slider to compare, then save at 4× or at the original size.',
  ],
  faq: [
    { q: 'Will it fix scratches and tears?', a: 'No. It removes blur, noise and compression artefacts. Physical damage such as scratches, creases and missing pieces needs inpainting, which this tool does not do.' },
    { q: 'Does it colourise black-and-white photos?', a: 'No, colours are kept as they are.' },
    { q: 'Is my photo uploaded?', a: 'No. The model runs in your browser and the photo never leaves your device.' },
  ],
  order: 7,
  isNew: true,
  preview: 'restore',
};
export default meta;
