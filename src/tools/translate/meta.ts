import type { ToolMeta } from '../types';

export const OPUS = {
  id: 'Xenova/opus-mt-en-de',
  name: 'Opus-MT (one model per language pair)',
  sizeMB: 106,
  license: 'CC-BY-4.0',
  licenseUrl: 'https://huggingface.co/Helsinki-NLP/opus-mt-en-de',
  author: 'Helsinki-NLP (University of Helsinki)',
  runtime: 'transformers.js',
  note: '8-bit ONNX exports by Xenova. Used when your browser has no built-in translator; about 106 MB per language pair, two pairs when translating through English.',
} as const satisfies ToolMeta['models'][number];

export const CHROME = {
  id: 'chrome-built-in-translator',
  name: "Your browser's built-in translator",
  sizeMB: 0,
  license: 'Browser-provided',
  licenseUrl: 'https://developer.chrome.com/docs/ai/translator-api',
  author: 'Google Chrome (Translator and Language Detector APIs)',
  runtime: 'chrome-ai',
  note: 'Chrome 138+ downloads and manages its own on-device language packs; Hearthbench does not download anything in that case.',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'translate',
  name: 'Translator',
  title: 'Translate text privately, on your device',
  blurb: 'Translate between 20+ languages without sending text anywhere.',
  description: "Translate text between more than 20 languages on your own device, with automatic language detection. Uses your browser's built-in on-device translator when it has one, or an open model otherwise.",
  intro:
    'Online translators keep what you paste. This one cannot: in Chrome it uses the browser\'s own on-device Translator and Language Detector, and everywhere else it downloads a compact Opus-MT model for your language pair and runs it in a background worker. Pairs without a direct model are translated through English.',
  category: 'writing',
  keywords: ['translate', 'translator', 'offline translation', 'private translation', 'language detection', 'opus-mt', 'machine translation'],
  icon: 'translate',
  gpu: 'optional',
  models: [CHROME, OPUS],
  howItWorks: [
    'Paste text. The language is detected automatically where your browser supports it.',
    'Choose the language to translate into.',
    "If your browser has a built-in on-device translator it is used, with no download from us. Otherwise the Opus-MT model for that pair (about 106 MB) is downloaded once and cached.",
    'Copy the translation. Nothing is sent to a translation service.',
  ],
  faq: [
    { q: 'Which browsers have the built-in translator?', a: 'Chrome 138 and later on desktop. Other browsers use the open Opus-MT models instead, which work offline once downloaded.' },
    { q: 'How good is it?', a: 'Good for everyday text, emails and articles. Like any machine translation it can miss idioms and tone, so have important documents checked by a person.' },
    { q: 'Why is there no direct model for my pair?', a: 'Opus-MT publishes one model per pair, and not every pair exists. Hearthbench then translates through English, which takes two models.' },
  ],
  order: 23,
  isNew: true,
  preview: 'translate',
};
export default meta;
