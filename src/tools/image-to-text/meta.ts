import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'tesseract.js/eng',
  name: 'Tesseract 5 LSTM (English)',
  sizeMB: 6,
  license: 'Apache-2.0',
  licenseUrl: 'https://github.com/naptha/tesseract.js/blob/master/LICENSE.md',
  author: 'Tesseract OCR contributors, tesseract.js by Naptha',
  runtime: 'tesseract.js',
  note: 'WebAssembly engine (about 4 MB) plus about 2 MB of trained data per language',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'image-to-text',
  name: 'Image to text (OCR)',
  title: 'Extract text from images and screenshots, privately',
  blurb: 'Copy text out of screenshots, scans and photos.',
  description: 'Copy text out of screenshots, scanned pages and photos with an OCR neural network that runs in your browser. Nothing is uploaded.',
  intro:
    'Optical character recognition finds lines of text in your image and reads them with a small LSTM neural network (Tesseract 5, compiled to WebAssembly). Small screenshots are upscaled first so tiny UI text reads cleanly. Everything happens inside this tab.',
  category: 'docs',
  keywords: ['ocr', 'screenshot to text', 'copy text from image', 'scan', 'tesseract', 'photo to text', 'extract text'],
  icon: 'scan',
  gpu: 'none',
  models: [MODEL],
  howItWorks: [
    'Pick the language of the text. The engine and that language\'s trained data download once (a few MB) and are cached.',
    'Drop, paste (Ctrl/⌘ + V) or choose an image. It is decoded on your device.',
    'Small images are upscaled 2× and the text is recognised line by line in a background worker.',
    'Edit the result, copy it, or download it as a .txt file. Low-confidence words are flagged so you know what to double-check.',
  ],
  faq: [
    { q: 'Are my screenshots uploaded?', a: 'No. Recognition runs in a Web Worker inside your browser. The only downloads are the OCR engine and language data, fetched once and then cached.' },
    { q: 'Which languages can it read?', a: 'English, Spanish, French, German, Portuguese, Italian, Dutch, Turkish, Russian, Arabic, Hindi, Simplified Chinese and Japanese are offered here. Each language is a separate small download.' },
    { q: 'Does it handle handwriting?', a: 'Not well. Tesseract is trained on printed text. It works best on screenshots, scans and clear photos of documents.' },
    { q: 'How do I get the best results?', a: 'Crop to the text you need, keep the text horizontal, and prefer screenshots over photos of screens. Higher-resolution images are more accurate.' },
    { q: 'Why does this tool not use WebGPU?', a: 'Tesseract is fast enough on the CPU, so it works the same on every device, including phones and older laptops.' },
  ],
  order: 3,
  preview: 'scan',
};

export default meta;
