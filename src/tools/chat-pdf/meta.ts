import type { ToolMeta } from '../types';
import { WRITING_MODELS } from '../../lib/llm-models';

export const EMBED = {
  id: 'Xenova/all-MiniLM-L6-v2',
  name: 'all-MiniLM-L6-v2',
  sizeMB: 23,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2',
  author: 'sentence-transformers',
  runtime: 'transformers.js',
  note: '8-bit ONNX export by Xenova. Turns each passage into a vector for semantic search.',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'chat-pdf',
  name: 'Chat with a PDF',
  title: 'Chat with a PDF privately, with cited answers',
  blurb: 'Ask a long PDF questions; get answers with page numbers.',
  description: 'Ask questions about a PDF and get answers that cite the pages they came from. Semantic search and the language model both run in your browser, so the document is never uploaded.',
  intro:
    'Hearthbench reads your PDF, splits it into passages and turns each one into a vector with a small embedding model, all on your device. When you ask a question it finds the most relevant passages and, if your browser has WebGPU, a local Qwen3 model writes an answer from them with page citations. Without WebGPU you still get the matching passages, ranked.',
  category: 'docs',
  keywords: ['chat with pdf', 'ask pdf', 'pdf ai', 'document q&a', 'rag', 'semantic search', 'local llm', 'embeddings', 'contract review'],
  icon: 'pdf',
  gpu: 'optional',
  models: [EMBED, ...WRITING_MODELS],
  howItWorks: [
    'Drop a PDF, text or Markdown file. Text is extracted on your device (scanned PDFs need OCR first).',
    'The 23 MB embedding model indexes every passage in a background worker.',
    'Ask a question. The closest passages are found by meaning, not just keywords.',
    'With WebGPU, a local Qwen3 model (350 MB or 982 MB) writes an answer citing the pages. Click a citation to read the passage.',
  ],
  faq: [
    { q: 'Is my document uploaded?', a: 'No. Text extraction, the search index and the language model all run in your browser. Nothing is sent to a server.' },
    { q: 'How long can the PDF be?', a: 'Hundreds of pages work. Indexing takes roughly a second per 10 pages on a laptop.' },
    { q: 'Can I trust the answers?', a: 'Treat them as a guide. Small models can misread passages, so check the cited pages, which are shown next to every answer.' },
    { q: 'My PDF has no text', a: 'Scanned PDFs are images. Run them through the Image to text tool first, then paste the text into a .txt file.' },
  ],
  order: 50,
  isNew: true,
  tile: 'wide',
  preview: 'pdf',
};
export default meta;
