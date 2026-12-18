import { LlmTool, plainReply } from '../../components/kit/LlmTool';
import { WRITING_MODELS, WRITING_MOBILE } from '../../lib/llm-models';

const GIST: Record<string, string> = {
  yes: 'accept or agree, warmly',
  no: 'decline politely but clearly, without over-apologising',
  later: 'say you need a little more time and when they can expect an answer',
  ask: 'ask the questions needed before you can answer',
  thanks: 'thank them and confirm next steps',
};
const LENGTH: Record<string, string> = { short: 'two or three sentences', medium: 'one short paragraph', long: 'two or three short paragraphs' };

export default function App() {
  return (
    <LlmTool
      config={{
        models: WRITING_MODELS,
        mobileModel: WRITING_MOBILE,
        input: {
          label: 'The message you got',
          placeholder: 'Paste the email or message you want to answer…',
          sample: 'Hi! We loved your talk last month. Would you be up for speaking at our community meetup on 14 March? It is a 20-minute slot, evening, about 60 people. We can cover travel. Let me know! — Priya',
        },
        extra: { key: 'notes', label: 'Anything the reply should mention', placeholder: 'e.g. I am travelling that week; suggest April instead', optional: true },
        choices: [
          {
            key: 'gist',
            label: 'Your answer',
            options: [
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No, thanks' },
              { value: 'later', label: 'Need time' },
              { value: 'ask', label: 'Ask questions' },
              { value: 'thanks', label: 'Thank & confirm' },
            ],
          },
          {
            key: 'length',
            label: 'Length',
            options: [
              { value: 'short', label: 'Short' },
              { value: 'medium', label: 'Medium' },
              { value: 'long', label: 'Detailed' },
            ],
          },
        ],
        system: 'You write email and message replies on behalf of the user. Match the language of the original message. Reply with the reply text only, including a greeting and a sign-off placeholder like [Your name]. No subject line, no preamble.',
        prompt: (text, v) =>
          `Write a reply to the message below. The reply should ${GIST[v.gist]}. Length: ${LENGTH[v.length]}.${v.notes?.trim() ? `\nMake sure to mention: ${v.notes.trim()}` : ''}\n\nMessage:\n${text}`,
        runLabel: 'Draft reply',
        output: { label: 'Draft', format: 'text', clean: plainReply },
        temperature: 0.6,
      }}
    />
  );
}
