import { LlmTool, firstCodeBlock } from '../../components/kit/LlmTool';
import { CODE_MODELS, CODE_MOBILE } from '../../lib/llm-models';

export default function App() {
  return (
    <LlmTool
      config={{
        models: CODE_MODELS,
        mobileModel: CODE_MOBILE,
        input: { label: 'Your question', rows: 3, placeholder: 'e.g. Which five customers spent the most in the last 90 days?', sample: 'Which five customers spent the most in the last 90 days, with their order count?' },
        extra: {
          key: 'schema',
          label: 'Schema',
          mono: true,
          optional: true,
          placeholder: 'CREATE TABLE customers (id int, name text, …);\nCREATE TABLE orders (id int, customer_id int, total numeric, created_at timestamp);',
        },
        choices: [
          {
            key: 'dialect',
            label: 'Database',
            options: [
              { value: 'PostgreSQL', label: 'PostgreSQL' },
              { value: 'MySQL', label: 'MySQL' },
              { value: 'SQLite', label: 'SQLite' },
              { value: 'SQL Server (T-SQL)', label: 'SQL Server' },
            ],
          },
        ],
        system: 'You write correct, readable SQL. Reply with a single ```sql code block containing the query, formatted with one clause per line, then one sentence explaining it. Use only tables and columns from the schema when one is given.',
        prompt: (q, v) => `Dialect: ${v.dialect}\n${v.schema?.trim() ? `Schema:\n${v.schema.trim()}\n` : 'No schema given: use sensible table names.\n'}\nQuestion: ${q}`,
        runLabel: 'Write SQL',
        output: { label: 'Query', format: 'code', clean: firstCodeBlock },
        temperature: 0.1,
        maxTokens: 600,
      }}
    />
  );
}
