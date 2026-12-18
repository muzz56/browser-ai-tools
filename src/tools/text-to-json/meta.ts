import type { ToolMeta } from '../types';
import { CODE_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'text-to-json',
  name: 'Text to JSON',
  title: 'Extract structured JSON from messy text, privately',
  blurb: 'Pull named fields out of emails, notes or listings.',
  description: 'List the fields you want, paste messy text such as an email, invoice or listing, and get valid JSON back from a model running in your browser.',
  intro:
    'Tell it which fields you want (name, date, total, address…) and paste any unstructured text. A code model fills the fields and the result is checked as valid JSON before you copy or download it. Useful for invoices, sign-up emails or scraped listings you would rather not send to a cloud API.',
  category: 'dev',
  keywords: ['extract data', 'json', 'structured data', 'parse email', 'invoice parser', 'data entry'],
  icon: 'json',
  gpu: 'required',
  models: CODE_MODELS,
  howItWorks: ['Download Qwen2.5 Coder once; the other developer tools share it.', 'List your fields, one per line or separated by commas.', 'Paste the text. The JSON is validated before you copy or download it.'],
  faq: [
    { q: 'What if a field is missing from the text?', a: 'The model is told to use null rather than invent a value. Still check anything that matters.' },
    { q: 'Can it handle several records?', a: 'Yes: ask for a field like "items" or paste several entries, and it returns an array.' },
  ],
  order: 34,
  isNew: true,
  preview: 'json',
};
export default meta;
