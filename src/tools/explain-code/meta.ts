import type { ToolMeta } from '../types';
import { CODE_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'explain-code',
  name: 'Code explainer',
  title: 'Explain any code in plain English, on your own machine',
  blurb: 'Paste code, get a walkthrough. Your source stays local.',
  description: 'Paste a function, a config file or a stack trace and get a clear explanation from a code model running on your GPU. Safe for private and proprietary code.',
  intro:
    'Qwen2.5 Coder is a small model trained on source code. Paste a snippet, choose the depth (overview, line by line, or "what could go wrong"), and it explains the code on your GPU. Because nothing is uploaded, it is fine for work code that must not end up in someone else\'s logs.',
  category: 'dev',
  keywords: ['explain code', 'code review', 'what does this code do', 'stack trace', 'learn programming', 'code reader'],
  icon: 'code',
  gpu: 'required',
  models: CODE_MODELS,
  howItWorks: ['Download Qwen2.5 Coder once (278–869 MB). The other developer tools share it.', 'Paste code in any common language and choose the kind of explanation.', 'The answer streams in as Markdown with code references.'],
  faq: [
    { q: 'Is my code uploaded?', a: 'No. It is processed by a model on your GPU in this tab, so it is suitable for private repositories.' },
    { q: 'How long can the code be?', a: 'Up to roughly 150 lines works well. The model has a 4,000-token window, so very long files get cut off.' },
    { q: 'Can I trust the explanation?', a: 'Treat it like a helpful colleague who reads fast: usually right on structure, sometimes wrong on details. Verify anything important.' },
  ],
  order: 30,
  isNew: true,
  tile: 'wide',
  preview: 'code',
};
export default meta;
