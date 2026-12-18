import { LlmTool } from '../../components/kit/LlmTool';
import { CODE_MODELS, CODE_MOBILE } from '../../lib/llm-models';

const DEPTH: Record<string, string> = {
  overview: 'Give a short overview: what it does, its inputs and outputs, and how it works, in a few bullet points.',
  lines: 'Walk through it section by section, quoting the relevant lines in inline code, for someone learning the language.',
  risks: 'Point out bugs, edge cases, security or performance problems, each with a one-line suggested fix.',
};

export default function App() {
  return (
    <LlmTool
      config={{
        models: CODE_MODELS,
        mobileModel: CODE_MOBILE,
        input: {
          label: 'Code',
          mono: true,
          rows: 12,
          placeholder: 'Paste a function, file, query or stack trace…',
          sample: `function debounce(fn, ms) {\n  let t;\n  return (...args) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn.apply(this, args), ms);\n  };\n}`,
        },
        choices: [
          {
            key: 'depth',
            label: 'Explain',
            options: [
              { value: 'overview', label: 'Overview' },
              { value: 'lines', label: 'Step by step' },
              { value: 'risks', label: 'What could go wrong' },
            ],
          },
        ],
        system: 'You are a senior engineer explaining code to a colleague. Be accurate and concise. Use Markdown: short paragraphs, bullet lists and `inline code`. Do not repeat the whole code back.',
        prompt: (code, v) => `${DEPTH[v.depth]}\n\n\`\`\`\n${code}\n\`\`\``,
        runLabel: 'Explain',
        output: { label: 'Explanation', format: 'markdown' },
        temperature: 0.2,
        maxTokens: 1000,
      }}
    />
  );
}
