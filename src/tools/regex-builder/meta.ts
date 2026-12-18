import type { ToolMeta } from '../types';
import { CODE_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'regex-builder',
  name: 'Regex builder',
  title: 'Describe a pattern, get a regex you can test right away',
  blurb: 'Plain English in, tested regular expression out.',
  description: 'Describe what you want to match and get a regular expression with an explanation, plus a live tester that highlights matches. Runs entirely in your browser.',
  intro:
    'Describe the pattern in words ("UK postcodes", "dates like 2026-12-18", "lines that start with TODO") and a code model writes the regular expression and explains each part. Then test it against your own examples in the live tester below, which uses your browser\'s regex engine, so what you see is exactly what JavaScript will do.',
  category: 'dev',
  keywords: ['regex generator', 'regular expression', 'regex tester', 'pattern matching', 'regexp', 'validate'],
  icon: 'regex',
  gpu: 'required',
  models: CODE_MODELS,
  howItWorks: ['Download Qwen2.5 Coder once; the other developer tools share it.', 'Describe the pattern, with examples if you have them.', 'Paste test text below the result: matches are highlighted live.'],
  faq: [
    { q: 'Which regex flavour does it write?', a: 'JavaScript (ECMAScript) syntax, which is close to PCRE, Python and Java for common patterns. The tester runs it with JavaScript\'s engine.' },
    { q: 'Is the regex always right?', a: 'Not always, which is why the tester is there. Try your edge cases before you rely on it.' },
  ],
  order: 31,
  isNew: true,
  preview: 'regex',
};
export default meta;
