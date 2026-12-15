import type { ModelInfo } from '../../tools/types';
import { useCapabilities } from './ModelGate';

export interface PickerOption {
  key: string;
  model: ModelInfo;
  blurb: string;
  sizeMB?: number;
}

/** Radio cards for choosing between models before downloading. */
export function ModelPicker({
  options,
  value,
  onChange,
  label = 'Model',
}: {
  options: PickerOption[];
  value: string;
  onChange: (key: string) => void;
  label?: string;
}) {
  const caps = useCapabilities();
  return (
    <fieldset className="mb-4">
      <legend className="label">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const size = o.sizeMB ?? (caps?.webgpu && o.model.webgpuSizeMB ? o.model.webgpuSizeMB : o.model.sizeMB);
          return (
            <label
              key={o.key}
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                value === o.key ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong'
              }`}
            >
              <input type="radio" name={`picker-${label}`} className="mt-0.5 size-4 accent-[var(--accent-fill)] focus-visible:outline-none" checked={value === o.key} onChange={() => onChange(o.key)} />
              <span className="min-w-0">
                <span className="flex flex-wrap items-baseline gap-x-2 font-semibold">
                  {o.model.name}
                  <span className="font-mono text-xs font-normal text-faint tabular-nums">
                    {size >= 1000 ? `${(size / 1000).toFixed(1)} GB` : `${Math.round(size)} MB`} · {o.model.license}
                  </span>
                </span>
                <span className="mt-0.5 block text-muted">{o.blurb}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
