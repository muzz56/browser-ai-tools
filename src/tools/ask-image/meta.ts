import type { ToolMeta } from '../types';

export const SMALL = {
  id: 'HuggingFaceTB/SmolVLM-256M-Instruct',
  name: 'SmolVLM 256M',
  sizeMB: 180,
  webgpuSizeMB: 210,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct',
  author: 'Hugging Face (SmolLM team)',
  runtime: 'transformers.js',
  note: 'Official ONNX export; 4-bit vision encoder and decoder, 16-bit embeddings on WebGPU.',
} as const satisfies ToolMeta['models'][number];

export const LARGE = {
  id: 'HuggingFaceTB/SmolVLM-500M-Instruct',
  name: 'SmolVLM 500M',
  sizeMB: 345,
  webgpuSizeMB: 390,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/HuggingFaceTB/SmolVLM-500M-Instruct',
  author: 'Hugging Face (SmolLM team)',
  runtime: 'transformers.js',
  note: 'Official ONNX export; 4-bit vision encoder and decoder. Better at reading text and charts.',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'ask-image',
  name: 'Ask an image',
  title: 'Ask questions about any image or screenshot, privately',
  blurb: 'Chat with a photo, chart or screenshot. On your device.',
  description: 'Ask a vision language model about a photo, screenshot, chart or document: describe it, read the text, explain a chart. The model runs in your browser, so the image is never uploaded.',
  intro:
    'SmolVLM is a tiny vision language model: it looks at a picture and answers questions about it in plain English. Drop a screenshot and ask what an error says, a chart and ask for the trend, or a photo and ask for a description. It is small enough to run on your device, so private screenshots stay private. It is not as sharp as large cloud models, so check anything important.',
  category: 'image',
  keywords: ['vision language model', 'vlm', 'ask image', 'image question answering', 'screenshot to text', 'chart reader', 'describe image', 'smolvlm', 'visual chat'],
  icon: 'ask',
  gpu: 'optional',
  models: [SMALL, LARGE],
  howItWorks: [
    'Choose the small (about 200 MB) or better (about 370 MB) model. It is cached after the first download.',
    'Drop or paste an image: a photo, a screenshot or a chart.',
    'Ask a question, or tap a suggestion. The answer streams in as it is generated.',
    'Ask follow-ups about the same image, or copy the answer.',
  ],
  faq: [
    { q: 'Is the image uploaded?', a: 'No. The model is downloaded once and runs in a background worker in your browser.' },
    { q: 'How accurate is it?', a: 'It is good at descriptions and short text, weaker at dense documents, small print and counting. The 500M model reads text noticeably better.' },
    { q: 'Can I paste a screenshot?', a: 'Yes. Press Ctrl+V (⌘V on a Mac) anywhere on the page after copying an image.' },
  ],
  order: 6,
  isNew: true,
  tile: 'wide',
  preview: 'ask',
};
export default meta;
