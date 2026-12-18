import { useMemo } from 'react';
import { LlmTool, plainReply } from '../../components/kit/LlmTool';
import { WRITING_MODELS, WRITING_MOBILE } from '../../lib/llm-models';
import { wordDiff } from '../../lib/diff';

let lastInput = '';

function Changes({ before, after }: { before: string; after: string }) {
  const parts = useMemo(() => wordDiff(before, after), [before, after]);
  const edits = parts.filter((p) => p.kind !== 'same' && p.text.trim()).length;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="label">{edits ? `${edits} change${edits === 1 ? '' : 's'}` : 'No changes needed'}</p>
      <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
        {parts.map((p, i) =>
          p.kind === 'same' ? (
            <span key={i}>{p.text}</span>
          ) : p.kind === 'del' ? (
            <del key={i} className="rounded-sm bg-danger-soft text-danger decoration-danger/60">
              {p.text}
            </del>
          ) : (
            <ins key={i} className="rounded-sm bg-ok-soft text-ok no-underline">
              {p.text}
            </ins>
          ),
        )}
      </p>
    </div>
  );
}

export default function App() {
  return (
    <LlmTool
      config={{
        models: WRITING_MODELS,
        mobileModel: WRITING_MOBILE,
        input: {
          label: 'Your text',
          placeholder: 'Paste a draft to proofread…',
          sample: "Their going to announce the results tommorow, but me and Sam doesnt think its fair that the deadline was moved without telling no one. Lets discuss it at the meeting, if your free.",
        },
        choices: [
          {
            key: 'mode',
            label: 'How much to change',
            options: [
              { value: 'light', label: 'Errors only' },
              { value: 'polish', label: 'Errors + flow' },
            ],
          },
        ],
        system: 'You are a careful proofreader. Reply with the corrected text only, with no explanation, quotes or preamble. Keep the author\'s wording and language wherever it is already correct.',
        prompt: (text, v) => {
          lastInput = text;
          return v.mode === 'light'
            ? `Fix only spelling, grammar and punctuation mistakes in this text. Change nothing else.\n\n${text}`
            : `Fix spelling, grammar and punctuation, and smooth any awkward phrasing, keeping the meaning and tone.\n\n${text}`;
        },
        runLabel: 'Fix my text',
        output: { label: 'Corrected', format: 'text', clean: plainReply },
        temperature: 0.1,
        after: (out) => <Changes before={lastInput} after={out} />,
      }}
    />
  );
}
