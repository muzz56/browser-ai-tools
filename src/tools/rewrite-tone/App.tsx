import { LlmTool, plainReply } from '../../components/kit/LlmTool';
import { WRITING_MODELS, WRITING_MOBILE } from '../../lib/llm-models';

const TONES: Record<string, string> = {
  friendly: 'warmer and friendlier, while staying professional',
  formal: 'more formal and polished, suitable for a manager or client',
  short: 'much shorter: keep only what matters, at most half the length',
  clear: 'clearer and plainer: short sentences, everyday words, no jargon',
  confident: 'more confident and direct: no hedging, apologising or filler',
  kind: 'kinder and more tactful, softening anything that could sting',
};

export default function App() {
  return (
    <LlmTool
      config={{
        models: WRITING_MODELS,
        mobileModel: WRITING_MOBILE,
        input: {
          label: 'Your text',
          placeholder: 'Paste an email, message or paragraph…',
          sample: 'Per my last email, I still need the Q3 numbers. This is the third time I am asking and it is holding up the whole report. Please send them today.',
        },
        choices: [
          {
            key: 'tone',
            label: 'Make it',
            options: [
              { value: 'friendly', label: 'Friendlier' },
              { value: 'formal', label: 'More formal' },
              { value: 'short', label: 'Shorter' },
              { value: 'clear', label: 'Plainer' },
              { value: 'confident', label: 'More confident' },
              { value: 'kind', label: 'Kinder' },
            ],
          },
        ],
        system: 'You rewrite text. Keep the original meaning, facts, names, numbers and language. Reply with the rewritten text only: no preamble, no quotes, no notes.',
        prompt: (text, v) => `Rewrite the text below to be ${TONES[v.tone]}.\n\nText:\n${text}`,
        runLabel: 'Rewrite',
        output: { label: 'Rewritten', format: 'text', clean: plainReply },
        temperature: 0.6,
      }}
    />
  );
}
