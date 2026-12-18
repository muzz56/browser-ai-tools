import { LlmTool, firstCodeBlock } from '../../components/kit/LlmTool';
import { DownloadButton } from '../../components/kit/io';
import { CODE_MODELS, CODE_MOBILE } from '../../lib/llm-models';

function Check({ out }: { out: string }) {
  try {
    const pretty = JSON.stringify(JSON.parse(out), null, 2);
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-sm font-medium text-ok">Valid JSON</span>
        <DownloadButton data={pretty} type="application/json" filename="extracted.json" label=".json" className="btn-quiet py-1 sm:min-h-8" />
      </div>
    );
  } catch (e) {
    return <p className="mt-3 border-t border-line pt-3 text-sm text-warn">Not valid JSON ({(e as Error).message}). Press Again.</p>;
  }
}

export default function App() {
  return (
    <LlmTool
      config={{
        models: CODE_MODELS,
        mobileModel: CODE_MOBILE,
        input: {
          label: 'Text',
          rows: 9,
          placeholder: 'Paste an email, invoice, listing or notes…',
          sample: 'Hi, this is Jordan Lee from Northwind Ltd. Invoice INV-2291 for the March workshop comes to $1,840.00 incl. tax, due 30 April. Please pay to the usual account and send the receipt to accounts@northwind.example.',
        },
        extra: { key: 'fields', label: 'Fields to extract', placeholder: 'name, company, invoice_number, amount, currency, due_date, email' },
        system: 'You extract data. Reply with only valid JSON inside one ```json code block. Use exactly the requested keys. Use null when a value is not in the text; never invent values. Dates as YYYY-MM-DD when the year is known, numbers as numbers.',
        prompt: (text, v) => `Keys: ${v.fields}\n\nText:\n${text}`,
        runLabel: 'Extract JSON',
        output: { label: 'JSON', format: 'code', clean: firstCodeBlock },
        temperature: 0,
        maxTokens: 700,
        after: (out) => <Check out={out} />,
      }}
    />
  );
}
