import type { ToolMeta } from '../types';

export const MODELS = {
  ormbg: {
    id: 'onnx-community/ormbg-ONNX',
    name: 'ORMBG',
    sizeMB: 44,
    webgpuSizeMB: 88,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/schirrmacher/ormbg',
    author: 'Maximilian Schirrmacher',
    runtime: 'transformers.js',
    note: 'ONNX export by onnx-community; 8-bit on CPU, fp16 on WebGPU',
  },
  modnet: {
    id: 'Xenova/modnet',
    name: 'MODNet',
    sizeMB: 7,
    webgpuSizeMB: 13,
    license: 'Apache-2.0',
    licenseUrl: 'https://github.com/ZHKKKe/MODNet',
    author: 'Zhanghan Ke et al.',
    runtime: 'transformers.js',
    note: 'ONNX export by Xenova',
  },
} as const satisfies Record<string, ToolMeta['models'][number]>;

const meta: ToolMeta = {
  slug: 'remove-background',
  name: 'Background remover',
  title: 'Remove image backgrounds, privately',
  blurb: 'Cut-outs to a transparent PNG or a solid colour.',
  description: 'Cut out people, products and pets to a transparent PNG with an AI model that runs in your browser. Your photo is never uploaded.',
  intro:
    'A segmentation model looks at every pixel and predicts how likely it is to belong to the foreground. That soft mask becomes the alpha channel of your image, so hair and edges stay smooth. The model and your photo both stay in this tab.',
  category: 'image',
  keywords: ['remove bg', 'transparent png', 'cutout', 'background eraser', 'product photo', 'portrait', 'selfie'],
  icon: 'cutout',
  gpu: 'optional',
  models: [MODELS.ormbg, MODELS.modnet],
  howItWorks: [
    'Pick a model: ORMBG for people, products and pets, or the tiny MODNet for portraits and selfies.',
    'The model downloads once from Hugging Face and is cached by your browser.',
    'Drop, paste or choose an image. It is decoded locally and never sent anywhere.',
    'The model predicts a foreground mask on your GPU (WebGPU) or CPU (WebAssembly).',
    'Download a transparent PNG, or fill the background with a solid colour.',
  ],
  faq: [
    { q: 'Is my image uploaded to a server?', a: 'No. The image is read by your browser and processed by a model running on your device. You can confirm this in your browser\'s network tab: after the model has downloaded, processing an image makes no network requests.' },
    { q: 'Which model should I choose?', a: 'ORMBG (Apache-2.0, 44 MB, or 88 MB at higher precision on WebGPU) handles people, products and animals. MODNet (Apache-2.0, 7 MB) is a portrait-matting model: it is tiny and very fast, and shines on selfies and headshots.' },
    { q: 'Can I use the results commercially?', a: 'Both models are Apache-2.0 licensed, which that allow commercial use. Make sure you have the rights to the photos you edit.' },
    { q: 'What resolution is the output?', a: 'The output keeps your original resolution. The model predicts the mask at a lower resolution and it is scaled up to fit your image.' },
    { q: 'Does it work offline?', a: 'Once the model is cached, yes: the page and model load from your browser cache. The first visit needs a connection to download the model.' },
  ],
  order: 1,
  tile: 'hero',
  preview: 'cutout',
};

export default meta;
