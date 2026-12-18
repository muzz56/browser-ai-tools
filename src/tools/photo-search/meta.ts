import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'Xenova/clip-vit-base-patch32',
  name: 'CLIP ViT-B/32',
  sizeMB: 154,
  license: 'MIT',
  licenseUrl: 'https://github.com/openai/CLIP/blob/main/LICENSE',
  author: 'OpenAI',
  runtime: 'transformers.js',
  note: '8-bit ONNX export by Xenova: 89 MB image encoder + 65 MB text encoder.',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'photo-search',
  name: 'Photo search',
  title: 'Search your photos by describing them, privately',
  blurb: 'Type "dog on a beach" and find it in hundreds of photos.',
  description: 'Search a folder of photos by describing what is in them, like "sunset over water" or "receipt", or find photos similar to one you pick. CLIP runs in your browser, so your photos stay on your device.',
  intro:
    'CLIP was trained to put pictures and the words that describe them in the same space. Hearthbench turns each of your photos into a vector on your device, then turns your search into a vector too and shows the closest matches. No tags, no captions, no cloud photo library: it understands "birthday cake with candles" out of the box. Click any photo to find ones that look like it.',
  category: 'image',
  keywords: ['photo search', 'semantic image search', 'search photos by text', 'clip', 'find similar images', 'image similarity', 'organize photos', 'private photo library'],
  icon: 'search',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Download the 154 MB model once; it is cached for next time.',
    'Choose photos or a whole folder. Each one is turned into a vector in a background worker; nothing is uploaded.',
    'Type what you are looking for. Results are ranked by how well they match.',
    'Click a photo to find visually similar ones.',
  ],
  faq: [
    { q: 'How many photos can I search?', a: 'Hundreds to a few thousand. Indexing takes about 20 to 50 photos a second on a GPU, slower on the CPU.' },
    { q: 'Is the index saved?', a: 'Not yet: it lives in this tab and is cleared when you close it. Your photos are never copied or uploaded.' },
    { q: 'Does it understand other languages?', a: 'CLIP was trained on English captions, so English searches work best.' },
  ],
  order: 8,
  isNew: true,
  preview: 'search',
};
export default meta;
