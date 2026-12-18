import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'onnx-community/distilbert-NER-ONNX',
  name: 'DistilBERT NER',
  sizeMB: 66,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/dslim/distilbert-NER',
  author: 'David S. Lim',
  runtime: 'transformers.js',
  note: 'ONNX export by onnx-community, 8-bit; trained on CoNLL-2003',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'redact-pii',
  name: 'PII redactor',
  title: 'Redact personal information from text, privately',
  blurb: 'Mask names, emails, cards and addresses before you share.',
  description: 'Find and mask names, emails, phone numbers, addresses and card numbers in any text, using AI plus pattern matching in your browser. Nothing is uploaded.',
  intro:
    'Two detectors work together. Pattern rules instantly catch structured data: emails, phone numbers, card numbers (checked with the Luhn algorithm), SSNs and SINs, IBANs (checksum-validated), IP addresses, postal codes and street addresses. A named-entity recognition model then finds the things patterns can\'t: people\'s names, places and organisations. Everything runs in this tab, which is the point: you shouldn\'t have to upload sensitive text to find out what is sensitive in it.',
  category: 'privacy',
  keywords: ['pii', 'anonymize', 'anonymise', 'redaction', 'gdpr', 'hipaa', 'mask', 'scrub', 'sanitize', 'privacy', 'ner', 'personal data'],
  icon: 'redact',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Paste text or open a .txt, .csv, .md or .json file. Pattern matches are highlighted as you type.',
    'Optionally download the 66 MB NER model to also catch names, places and organisations.',
    'Choose which kinds of data to redact and how: numbered labels like [PERSON_1], solid blocks, or partial masks like •••• 4242.',
    'Click any highlight to keep that item. Then copy or download the redacted text.',
  ],
  faq: [
    { q: 'Is my text sent anywhere?', a: 'No. Detection runs entirely in your browser, both the pattern rules and the AI model. It is designed for exactly the kind of text you should not paste into an online tool.' },
    { q: 'Will it catch everything?', a: 'No automated redactor is perfect. Patterns are reliable for structured data like emails and card numbers; the AI model catches most names and places but can miss unusual names or flag ordinary words. Always review the result before sharing.' },
    { q: 'Why are labels numbered?', a: 'Numbered labels keep the text readable: the same person becomes [PERSON_1] everywhere, so you can still follow who said what without knowing who they are.' },
    { q: 'Which languages does the AI part support?', a: 'The NER model was trained on English news text, so it works best on English. The pattern rules work on any language.' },
    { q: 'Can I use it for GDPR or HIPAA compliance?', a: 'It is a helpful first pass, not a compliance guarantee. Use it to reduce exposure, and keep a human review step for regulated data.' },
  ],
  order: 7,
  preview: 'redact',
};

export default meta;
