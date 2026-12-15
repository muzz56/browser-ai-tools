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
              className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition ${
                value === o.key ? 'border-accent bg-surface-2' : 'border-line hover:border-line-strong'
              }`}
            >
              <input type="radio" name={`picker-${label}`} className="mt-1 accent-[var(--accent)]" checked={value === o.key} onChange={() => onChange(o.key)} />
              <span className="min-w-0">
                <span className="flex flex-wrap items-baseline gap-x-2 font-semibold">
                  {o.model.name}
                  <span className="text-xs font-normal text-faint">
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
