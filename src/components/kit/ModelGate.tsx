import { useEffect, useState, type ReactNode } from 'react';
import type { GpuNeed, ModelInfo } from '../../tools/types';
import type { DownloadProgress, ModelStatus } from '../../lib/useModelWorker';
import { getCapabilities, type Capabilities } from '../../lib/capabilities';
import { formatBytes } from '../../lib/model-cache';
import { IconChip, IconDownload, IconWarn, IconX } from './icons';

const BASE = import.meta.env.BASE_URL;

export function useCapabilities() {
  const [caps, setCaps] = useState<Capabilities | null>(null);
  useEffect(() => {
    getCapabilities().then(setCaps);
  }, []);
  return caps;
}

function fmtMB(mb: number) {
  return mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}

export function ProgressBar({ value, label }: { value: number | null; label: string }) {
  const pct = value == null ? null : Math.max(0, Math.min(100, value * 100));
  return (
    <div>
      <div
        className="relative h-2.5 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct == null ? undefined : Math.round(pct)}
      >
        {pct == null ? (
          <div className="shimmer absolute inset-0" />
        ) : (
          <div
            className="h-full rounded-full transition-[width] duration-200"
            style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }}
          />
        )}
      </div>
    </div>
  );
}

interface ModelGateProps {
  models: ModelInfo[];
  gpu: GpuNeed;
  status: ModelStatus;
  progress: DownloadProgress;
  cached: boolean | null;
  device: string | null;
  info?: string;
  error: string | null;
  onLoad: () => void;
  onCancel: () => void;
  /** Rendered above the button, e.g. a model picker. */
  picker?: ReactNode;
  /** Label for the thing being prepared, defaults to "model". */
  noun?: string;
}

/**
 * The consent gate: nothing is fetched until the user presses "Download model (xx MB)".
 * Shows streaming progress with cancel, cached state, WebGPU requirements and a mobile warning.
 */
export function ModelGate(p: ModelGateProps) {
  const caps = useCapabilities();
  const onGpu = !!caps?.webgpu && p.gpu !== 'none';
  const sizeOf = (m: ModelInfo) => (onGpu && m.webgpuSizeMB ? m.webgpuSizeMB : m.sizeMB);
  const totalMB = p.models.reduce((s, m) => s + sizeOf(m), 0);
  const noun = p.noun ?? (p.models.length > 1 ? 'models' : 'model');
  const gpuMissing = p.gpu === 'required' && caps && !caps.webgpu;
  const mobileHeavy = caps?.mobile && totalMB > 150;

  if (p.status === 'ready') {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted" aria-live="polite">
        <span className="chip border-transparent bg-surface-2 text-ok">
          <span className="size-1.5 rounded-full bg-ok" aria-hidden /> Model ready
        </span>
        <span className="chip">
          <IconChip width={14} height={14} />
          {p.device === 'webgpu' ? 'WebGPU' : 'WebAssembly (CPU)'}
          {p.info ? ` · ${p.info}` : ''}
        </span>
        <span className="text-xs text-faint">{p.models.map((m) => m.name).join(' + ')}</span>
      </div>
    );
  }

  if (p.status === 'loading') {
    const { loaded, text } = p.progress;
    // Files are discovered one by one, so the reported total grows during the download.
    // Use the expected model size as a floor so the bar doesn't jump back and forth.
    const total = Math.max(p.progress.total, p.cached ? 0 : totalMB * 1e6 * 0.97);
    const frac = total > 0 ? Math.min(1, loaded / total) : null;
    const fromCache = !!p.cached;
    return (
      <div className="card p-4 sm:p-5" aria-live="polite">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">
            {fromCache ? `Loading ${noun} from this device…` : `Downloading ${noun}…`}
          </p>
          <button type="button" className="btn-quiet min-h-8 py-1" onClick={p.onCancel}>
            <IconX width={16} height={16} /> Cancel
          </button>
        </div>
        <ProgressBar value={frac != null && frac < 1 ? frac : null} label={`Downloading ${noun}`} />
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-faint tabular-nums">
          <span>
            {loaded > 0 ? `${formatBytes(loaded)} of ${formatBytes(total)}` : fromCache ? 'Reading from cache' : 'Connecting'}
            {frac != null && frac >= 1 ? ' · preparing the model (first run compiles GPU shaders)…' : ''}
          </span>
          <span className="max-w-full truncate">{text}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-4 sm:p-5">
      {p.picker}
      {gpuMissing ? (
        <div className="flex gap-3 rounded-xl border border-line bg-surface-2 p-3 text-sm" role="alert">
          <IconWarn className="mt-0.5 shrink-0 text-warn" />
          <div>
            <p className="font-semibold">This tool needs WebGPU, which this browser doesn't offer.</p>
            <p className="mt-1 text-muted">
              Try a recent desktop Chrome or Edge (version 113 or newer), or Safari 26. The other tools on this site
              work without WebGPU.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm">
              <p className="font-semibold">
                {p.cached ? `The ${noun} is already on this device` : `This tool runs a ${fmtMB(totalMB)} AI ${noun} on your device`}
              </p>
              <p className="mt-0.5 text-muted">
                {p.cached
                  ? 'It loads from your browser cache: nothing is downloaded again.'
                  : 'It downloads once and is cached in your browser. Your files never leave your device.'}
              </p>
            </div>
            <button type="button" className="btn-primary shrink-0" onClick={p.onLoad} disabled={!caps}>
              <IconDownload />
              {p.cached ? 'Load model' : `Download ${noun} (${fmtMB(totalMB)})`}
            </button>
          </div>
          {mobileHeavy && !p.cached && (
            <p className="mt-3 flex gap-2 rounded-xl bg-surface-2 p-3 text-xs text-muted">
              <IconWarn width={16} height={16} className="shrink-0 text-warn" />
              <span>
                You seem to be on a phone or tablet. {fmtMB(totalMB)} is a big download and may use a lot of memory; Wi-Fi
                and a desktop browser are recommended.
              </span>
            </p>
          )}
          {caps && !caps.webgpu && p.gpu === 'optional' && (
            <p className="mt-3 text-xs text-faint">
              No WebGPU here, so this runs on the CPU with WebAssembly. It works, just slower.
            </p>
          )}
        </>
      )}
      {p.error && (
        <p className="mt-3 rounded-xl border border-line bg-surface-2 p-3 text-sm text-danger" role="alert">
          {p.error}
        </p>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-faint">
        {p.models.map((m) => (
          <li key={m.id}>
            <a className="underline decoration-dotted underline-offset-2 hover:text-fg" href={m.licenseUrl} target="_blank" rel="noopener noreferrer">
              {m.name}
            </a>{' '}
            · {m.license} · {fmtMB(sizeOf(m))}
          </li>
        ))}
        <li>
          <a className="underline decoration-dotted underline-offset-2 hover:text-fg" href={`${BASE}models/`}>
            Manage downloaded models
          </a>
        </li>
      </ul>
    </div>
  );
}
