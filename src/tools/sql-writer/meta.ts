import type { ToolMeta } from '../types';
import { CODE_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'sql-writer',
  name: 'SQL writer',
  title: 'Turn a question into SQL for your own schema, privately',
  blurb: 'Ask in English, get SQL for your tables.',
  description: 'Paste your table definitions, ask a question in plain English and get a SQL query for PostgreSQL, MySQL or SQLite, written by a model on your device.',
  intro:
    'Paste your CREATE TABLE statements (or just list the columns), then ask a question such as "top five customers by revenue last quarter". A code model writes the query for your database dialect on your GPU. Your schema, which often says a lot about a business, never leaves your machine.',
  category: 'dev',
  keywords: ['text to sql', 'sql generator', 'query builder', 'postgres', 'mysql', 'sqlite', 'database'],
  icon: 'sql',
  gpu: 'required',
  models: CODE_MODELS,
  howItWorks: ['Download Qwen2.5 Coder once; the other developer tools share it.', 'Paste your schema and choose a dialect.', 'Ask your question and copy the query.'],
  faq: [
    { q: 'Does it connect to my database?', a: 'No. It only writes the query text. Run it yourself, ideally on a copy or with a LIMIT first.' },
    { q: 'Do I need to paste a schema?', a: 'It works without one, but with your real table and column names the query is far more likely to run first time.' },
  ],
  order: 32,
  isNew: true,
  preview: 'sql',
};
export default meta;
