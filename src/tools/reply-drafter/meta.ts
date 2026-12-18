import type { ToolMeta } from '../types';
import { WRITING_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'reply-drafter',
  name: 'Reply drafter',
  title: 'Draft a reply to any email or message, privately',
  blurb: 'Paste a message, pick your answer, get a draft.',
  description: 'Paste an email or message, say how you want to answer, and get a ready-to-edit reply written by a language model on your own device.',
  intro:
    'Paste the message you received, choose the gist of your answer (yes, no, need more time, a question back) and how long it should be. The model drafts a reply in your choice of tone on your GPU. Your inbox stays your business.',
  category: 'writing',
  keywords: ['email reply', 'respond to email', 'message reply', 'decline politely', 'email writer', 'inbox'],
  icon: 'reply',
  gpu: 'required',
  models: WRITING_MODELS,
  howItWorks: ['Download the model once; the other writing tools share it.', 'Paste the message and choose your answer and length.', 'Edit the draft, then copy it into your mail app.'],
  faq: [
    { q: 'Does it read my mailbox?', a: 'No. It only sees what you paste into this page, and that never leaves your device.' },
    { q: 'Can I add details for the reply?', a: 'Yes. Use the optional notes box for facts to include, like a date or a price.' },
  ],
  order: 22,
  isNew: true,
  preview: 'reply',
};
export default meta;
