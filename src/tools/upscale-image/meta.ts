import type { ToolMeta } from '../types';

export const MODELS = {
  light: {
    id: 'Xenova/swin2SR-lightweight-x2-64',
    name: 'Swin2SR lightweight ×2',
    sizeMB: 8,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/caidas/swin2SR-lightweight-x2-64',
    author: 'Marcos V. Conde et al.',
    runtime: 'transformers.js',
    note: 'ONNX export by Xenova, fp32',
  },
  classical: {
    id: 'Xenova/swin2SR-classical-sr-x2-64',
    name: 'Swin2SR classical ×2',
    sizeMB: 54,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/caidas/swin2SR-classical-sr-x2-64',
    author: 'Marcos V. Conde et al.',
    runtime: 'transformers.js',
    note: 'ONNX export by Xenova, fp32',
  },
} as const satisfies Record<string, ToolMeta['models'][number]>;

const meta: ToolMeta = {
  slug: 'upscale-image',
  name: 'Image upscaler 2×',
  title: 'Upscale images 2× with AI, privately',
  blurb: 'Twice the resolution for photos and screenshots.',
  description: 'Double the resolution of photos, screenshots and artwork with a super-resolution model running in your browser. Your images are never uploaded.',
  intro:
    'Swin2SR is a super-resolution transformer: instead of just stretching pixels, it predicts the detail a sharper version of the image would have. Your image is cut into overlapping tiles, each tile is upscaled on your device, and the tiles are blended back together, so even large images fit in memory.',
  category: 'image',
  keywords: ['upscale', 'super resolution', 'enlarge image', 'enhance', 'increase resolution', 'swin2sr', '2x', 'sharpen'],
  icon: 'upscale',
  gpu: 'optional',
  models: [MODELS.light, MODELS.classical],
  howItWorks: [
    'Choose the 8 MB lightweight model (fast) or the 54 MB classical model (finer detail).',
    'Drop, paste or choose an image. It never leaves your device.',
    'The image is split into overlapping 128 px tiles; each one is upscaled 2× in a background worker on your GPU or CPU.',
    'Tiles are stitched together with the overlaps trimmed, and you can compare before and after with a slider.',
    'Download the result as a PNG.',
  ],
  faq: [
    { q: 'Is my image uploaded?', a: 'No. The model downloads once, then all processing happens on your device. You can verify there is no upload in your browser\'s network panel.' },
    { q: 'What is the largest image I can upscale?', a: 'Inputs are capped at 2,048 px on the longest side (a 4,096 px result). Big images take longer, especially without WebGPU, but tiling keeps memory use steady.' },
    { q: 'Which model should I use?', a: 'The lightweight model is great for screenshots, illustrations and quick jobs. The classical model is about 7× larger and recovers more texture in photos.' },
    { q: 'Can it fix blurry photos?', a: 'It sharpens and adds plausible detail, but it can\'t recover information that was never captured. It works best on images that are clean but small.' },
    { q: 'Can I use the results commercially?', a: 'The Swin2SR models are Apache-2.0 licensed, which allows commercial use. Make sure you own the rights to the image itself.' },
  ],
  order: 8,
  preview: 'upscale',
};

export default meta;
