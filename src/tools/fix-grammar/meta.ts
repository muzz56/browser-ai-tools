import type { ToolMeta } from '../types';
import { WRITING_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'fix-grammar',
  name: 'Grammar fixer',
  title: 'Fix grammar and spelling privately, with every change marked',
  blurb: 'Corrects grammar and spelling, then shows each change.',
  description: 'Correct grammar, spelling and punctuation with an on-device language model, and see every change highlighted. Your writing never leaves your browser.',
  intro:
    'Paste a draft and the model corrects grammar, spelling and punctuation without rewriting your voice. Every change is then highlighted word by word, so you can see what changed and why it might matter, rather than trusting a black box.',
  category: 'writing',
  keywords: ['grammar checker', 'spell check', 'proofread', 'punctuation', 'typos', 'proofreader'],
  icon: 'spell',
  gpu: 'required',
  models: WRITING_MODELS,
  howItWorks: [
    'Download the model once; the other writing tools share it.',
    'Paste your text and choose a light touch or a fuller polish.',
    'The corrected text streams in, then every edit is highlighted against your original.',
  ],
  faq: [
    { q: 'Is it as good as a paid grammar checker?', a: 'For typos, agreement and punctuation it does well. It is a small model, so it can miss subtle issues or occasionally over-correct. The highlighted changes make that easy to spot.' },
    { q: 'Is my writing uploaded?', a: 'No. Everything runs on your GPU in this tab.' },
  ],
  order: 21,
  isNew: true,
  preview: 'spell',
};
export default meta;
