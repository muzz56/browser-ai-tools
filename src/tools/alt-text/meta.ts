import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'onnx-community/Florence-2-base-ft',
  name: 'Florence-2 base',
  sizeMB: 275,
  webgpuSizeMB: 357,
  license: 'MIT',
  licenseUrl: 'https://huggingface.co/microsoft/Florence-2-base-ft',
  author: 'Microsoft',
  runtime: 'transformers.js',
  note: 'ONNX export by onnx-community; 8-bit on CPU, fp16/4-bit mix on WebGPU',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'alt-text',
  name: 'Alt text generator',
  title: 'Generate alt text and image captions, privately',
  blurb: 'Alt text and detailed descriptions for any image.',
  description: 'Write accessible alt text and detailed image descriptions with a vision-language model that runs in your browser. Your images are never uploaded.',
  intro:
    'Florence-2 is a compact vision-language model from Microsoft. It encodes your image into visual tokens and writes a caption one word at a time, at the level of detail you choose. Short captions make good alt text; detailed ones work for product listings, image archives or describing a chart to someone who can\'t see it.',
  category: 'image',
  keywords: ['alt text', 'image caption', 'describe image', 'accessibility', 'a11y', 'wcag', 'florence', 'image description', 'seo'],
  icon: 'caption',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Download Florence-2 once (about 275 MB) and it is cached for next time.',
    'Drop, paste or choose an image. It is resized to 768 × 768 on your device.',
    'Pick how detailed the description should be. The model writes it word by word in a background worker.',
    'Edit the text, check the length guide (alt text works best under about 125 characters), then copy it or an <img> snippet.',
  ],
  faq: [
    { q: 'Are my images uploaded?', a: 'No. The image is processed by a model running in your browser. After the model downloads, captioning makes no network requests.' },
    { q: 'What makes good alt text?', a: 'Describe what matters in context, briefly. Skip "image of", keep it under about 125 characters, and leave alt empty (alt="") for purely decorative images. Treat the AI caption as a first draft, especially for people, text in images and charts.' },
    { q: 'Can I use the captions commercially?', a: 'Florence-2 is MIT-licensed, so yes. You are responsible for checking the output is accurate.' },
    { q: 'Which languages does it write in?', a: 'English only. Florence-2 was trained to produce English captions.' },
    { q: 'Why is the first caption slow?', a: 'The first run compiles the model for your hardware. Later captions on the same page take a second or two with WebGPU, or several seconds on the CPU.' },
  ],
  order: 4,
  preview: 'caption',
};

export default meta;
