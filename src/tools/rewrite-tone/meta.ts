import type { ToolMeta } from '../types';
import { WRITING_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'rewrite-tone',
  name: 'Tone rewriter',
  title: 'Rewrite text in a different tone, privately',
  blurb: 'Friendlier, firmer, shorter or plainer, in one click.',
  description: 'Rewrite an email, message or paragraph to sound friendlier, more formal, shorter or clearer with a language model running on your own GPU.',
  intro:
    'Paste something you wrote and pick how it should sound. A small Qwen3 model rewrites it on your graphics card, keeping your meaning and facts while changing the tone. Handy for that email you have rewritten four times already, and private enough for things you would never paste into a chatbot.',
  category: 'writing',
  keywords: ['paraphrase', 'rephrase', 'tone changer', 'make it polite', 'formal', 'concise', 'email tone', 'wording'],
  icon: 'tone',
  gpu: 'required',
  models: WRITING_MODELS,
  howItWorks: [
    'Download the model once (350 MB to 1 GB). The other writing tools reuse it.',
    'Paste your text and choose a tone.',
    'The rewrite streams in word by word, generated on your GPU.',
    'Not quite right? Press Again for another version.',
  ],
  faq: [
    { q: 'Is my text sent anywhere?', a: 'No. The model runs in this tab on your GPU; nothing you type leaves your device.' },
    { q: 'Will it change my facts?', a: 'It is told to keep names, numbers and meaning, and usually does. Small models can still slip, so read the result before you send it.' },
    { q: 'Which languages work?', a: 'English works best. Qwen3 also handles Spanish, French, German, Chinese and many other languages reasonably well.' },
  ],
  order: 20,
  isNew: true,
  preview: 'tone',
};
export default meta;
