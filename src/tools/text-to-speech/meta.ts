import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'onnx-community/Kokoro-82M-v1.0-ONNX',
  name: 'Kokoro 82M',
  sizeMB: 92,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/hexgrad/Kokoro-82M',
  author: 'hexgrad',
  runtime: 'kokoro-js',
  note: '8-bit ONNX export; each voice is a further ~0.5 MB file, fetched when first used. Text is turned into phonemes by the phonemizer package (Apache-2.0), which is built on eSpeak NG (GPL-3.0).',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'text-to-speech',
  name: 'Text to speech',
  title: 'Natural text to speech with 28 voices, free and private',
  blurb: 'Natural voices, even a two-person dialogue. No upload.',
  description: 'Turn text into natural-sounding speech with 28 American and British voices, or write a script and give each speaker a voice. Download a WAV. Runs on your device, so nothing is uploaded.',
  intro:
    'Kokoro is a small (82 million parameter) speech model whose voices rival much larger cloud services. Hearthbench runs it in a background worker, speaking each sentence as soon as it is ready. Write "Name: line" on each line to turn on dialogue mode and cast a different voice for each speaker: handy for podcast drafts, language practice or proofreading by ear.',
  category: 'audio',
  keywords: ['text to speech', 'tts', 'read aloud', 'ai voice', 'voice generator', 'kokoro', 'podcast', 'narration', 'wav'],
  icon: 'speak',
  gpu: 'none',
  models: [MODEL],
  howItWorks: [
    'Download the 92 MB model once; it is cached for next time.',
    'Type or paste text. For a dialogue, start each line with a speaker name and a colon.',
    'Pick a voice (or one per speaker) and a speed. Each sentence plays as soon as it is generated.',
    'Download the whole recording as a WAV file.',
  ],
  faq: [
    { q: 'Which languages are supported?', a: 'English, with American and British voices. Other languages are not supported by this build of the model yet.' },
    { q: 'Can I use the audio commercially?', a: 'The Kokoro model is Apache-2.0, which allows commercial use. Check your own requirements for disclosure when publishing synthetic voices.' },
    { q: 'Why does it run on the CPU?', a: 'The 8-bit model sounds best and stays small on the CPU path; it generates faster than real time on most laptops.' },
  ],
  order: 40,
  isNew: true,
  tile: 'wide',
  preview: 'speak',
};
export default meta;
