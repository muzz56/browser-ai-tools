import { LlmTool, firstCodeBlock } from '../../components/kit/LlmTool';
import { CODE_MODELS, CODE_MOBILE } from '../../lib/llm-models';

const SAMPLE = `diff --git a/src/cart.js b/src/cart.js
@@ -12,7 +12,10 @@ export function total(items) {
-  return items.reduce((s, i) => s + i.price, 0);
+  return items.reduce((s, i) => s + i.price * (i.qty ?? 1), 0);
 }
+
+export const isEmpty = (items) => items.length === 0;`;

export default function App() {
  return (
    <LlmTool
      config={{
        models: CODE_MODELS,
        mobileModel: CODE_MOBILE,
        input: { label: 'Diff', mono: true, rows: 12, placeholder: 'Paste the output of git diff --staged…', sample: SAMPLE },
        choices: [
          {
            key: 'style',
            label: 'Style',
            options: [
              { value: 'conventional', label: 'Conventional Commits' },
              { value: 'plain', label: 'Plain' },
            ],
          },
        ],
        system: 'You write git commit messages. Reply with only the message inside one ``` code block: a subject line under 70 characters in the imperative mood, a blank line, then 1–3 short bullet points on what changed and why. No preamble.',
        prompt: (diff, v) => `${v.style === 'conventional' ? 'Use the Conventional Commits format (feat:, fix:, refactor:, docs:, chore: …) for the subject.' : 'Use a plain, capitalised subject line without a type prefix.'}\n\n${diff.slice(0, 12000)}`,
        runLabel: 'Write message',
        output: { label: 'Commit message', format: 'code', clean: firstCodeBlock },
        temperature: 0.2,
        maxTokens: 300,
      }}
    />
  );
}
