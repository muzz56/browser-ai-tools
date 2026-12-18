import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'onnx-community/Qwen2.5-0.5B-Instruct',
  name: 'Qwen2.5 0.5B Instruct',
  sizeMB: 512,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct',
  author: 'Qwen team, Alibaba Cloud',
  runtime: 'transformers.js',
  note: 'ONNX export by onnx-community, 8-bit, runs on the CPU with WebAssembly',
} as const satisfies ToolMeta['models'][number];

export const PDFJS = {
  id: 'pdfjs-dist',
  name: 'PDF.js',
  license: 'Apache-2.0',
  licenseUrl: 'https://github.com/mozilla/pdf.js/blob/master/LICENSE',
};

const meta: ToolMeta = {
  slug: 'summarize',
  name: 'Summarizer',
  title: 'Summarize text and PDFs, privately',
  blurb: 'Key points, a paragraph or a TL;DR of text and PDFs.',
  description: 'Get key points, a short summary or a one-line TL;DR of any text or PDF from a small language model running in your browser. Nothing is uploaded.',
  intro:
    'A compact instruction-tuned language model (Qwen2.5, 0.5 billion parameters) runs in a background worker. PDFs are read with Mozilla\'s PDF.js on your device. Long documents are summarised in parts, and those notes are then merged into one summary, so even reports far longer than the model\'s attention span can be condensed.',
  category: 'docs',
  keywords: ['summary', 'tldr', 'key points', 'pdf summary', 'article summarizer', 'meeting notes', 'qwen', 'llm'],
  icon: 'summary',
  gpu: 'none',
  models: [MODEL],
  howItWorks: [
    'Paste text, or drop a PDF or text file. PDFs are parsed locally with PDF.js; nothing is uploaded.',
    'Choose a style: key points, a short paragraph or a one-sentence TL;DR.',
    'Download the model once (about 500 MB). It runs on your CPU with multi-threaded WebAssembly, so no GPU is needed.',
    'Long documents are split into parts; each part is condensed, then the notes are combined into the final summary, streamed as it is written.',
  ],
  faq: [
    { q: 'Is my document uploaded?', a: 'No. Both the PDF parsing and the language model run on your device. You can disconnect from the internet after the model has downloaded and it keeps working.' },
    { q: 'How long a document can it summarise?', a: 'There is no fixed limit, but each part takes several seconds on a laptop CPU. A 20-page report usually takes a minute or two.' },
    { q: 'Does it work with scanned PDFs?', a: 'Only PDFs that contain real text. For scans, run the pages through the Image to text (OCR) tool first, then paste the text here.' },
    { q: 'How accurate are the summaries?', a: 'Good for getting the gist, but a 0.5B model can miss nuance or occasionally get details wrong. Check facts and figures against the source before relying on them.' },
    { q: 'Which languages are supported?', a: 'Qwen2.5 handles English best and also works for many other languages, including Chinese, Spanish, French, German and Portuguese.' },
  ],
  order: 5,
  preview: 'summary',
};

export default meta;
