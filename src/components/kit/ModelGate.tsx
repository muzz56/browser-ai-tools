import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GpuNeed, ModelInfo } from '../../tools/types';
import type { DownloadProgress, ModelStatus } from '../../lib/useModelWorker';
import { getCapabilities, type Capabilities } from '../../lib/capabilities';
import { formatBytes } from '../../lib/model-cache';
import { IconCheck, IconChip, IconDownload, IconWarn, IconX } from './icons';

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

function fmtEta(s: number) {
  if (!isFinite(s) || s <= 0) return '';
  if (s < 60) return `${Math.max(1, Math.round(s))} s left`;
  if (s < 90 * 60) return `${Math.round(s / 60)} min left`;
  return ''; // a guess this long (usually a stalled start) is noise, not information
}

/** A thin, square-ended bar. `null` means "working, size unknown". */
export function ProgressBar({ value, label }: { value: number | null; label: string }) {
  const pct = value == null ? null : Math.max(0, Math.min(100, value * 100));
  return (
    <div
      className="relative h-1.5 overflow-hidden rounded-[2px] bg-surface-2"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct == null ? undefined : Math.round(pct)}
    >
      {pct == null ? (
        <div className="shimmer absolute inset-0" />
      ) : (
        <div className="h-full origin-left bg-accent-fill transition-transform duration-200 ease-out" style={{ transform: `scaleX(${pct / 100})` }} />
      )}
    </div>
  );
}

/** Download speed over the last ~2 seconds, in bytes per second. */
function useSpeed(loaded: number, active: boolean) {
  const samples = useRef<{ t: number; b: number }[]>([]);
  const [speed, setSpeed] = useState(0);
  useEffect(() => {
    if (!active) {
      samples.current = [];
      setSpeed(0);
      return;
    }
    const now = performance.now();
    const list = samples.current;
    list.push({ t: now, b: loaded });
    while (list.length > 2 && now - list[0].t > 2500) list.shift();
    const first = list[0];
    const dt = (now - first.t) / 1000;
    if (dt > 1.5) setSpeed(Math.max(0, (loaded - first.b) / dt));
  }, [loaded, active]);
  return speed;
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

function Fact({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="label mb-0.5">{k}</dt>
      <dd className="truncate font-mono text-sm text-fg tabular-nums">{children}</dd>
    </div>
  );
}

/**
 * The consent gate: nothing is fetched until the user presses "Download model · xx MB".
 * Shows size, licence, where it runs and whether it's cached; then live progress with speed,
 * time left and cancel; then a compact "ready" line.
 */
export function ModelGate(p: ModelGateProps) {
  const caps = useCapabilities();
  const onGpu = !!caps?.webgpu && p.gpu !== 'none';
  const sizeOf = (m: ModelInfo) => (onGpu && m.webgpuSizeMB ? m.webgpuSizeMB : m.sizeMB);
  const totalMB = p.models.reduce((s, m) => s + sizeOf(m), 0);
  const noun = p.noun ?? (p.models.length > 1 ? 'models' : 'model');
  const gpuMissing = p.gpu === 'required' && caps && !caps.webgpu;
  const mobileHeavy = caps?.mobile && totalMB > 150;
  const loading = p.status === 'loading';
  const speed = useSpeed(p.progress.loaded, loading && !p.cached);
  const licences = [...new Set(p.models.map((m) => m.license))].join(', ');
  const where = p.gpu === 'none' ? 'CPU' : onGpu ? 'GPU · WebGPU' : caps ? 'CPU · WebAssembly' : '…';

  if (p.status === 'ready') {
    return (
      <div className="rise flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm" aria-live="polite">
        <span className="inline-flex items-center gap-1.5 font-medium text-ok">
          <IconCheck width={16} /> Model ready
        </span>
        <span className="inline-flex items-center gap-1.5 text-muted">
          <IconChip width={14} />
          <span className="font-mono text-xs">
            {p.device === 'webgpu' ? 'WebGPU' : 'WebAssembly · CPU'}
            {p.info ? ` · ${p.info}` : ''}
          </span>
        </span>
        <span className="text-xs text-faint">{p.models.map((m) => m.name).join(' + ')} · cached on this device</span>
      </div>
    );
  }

  if (loading) {
    const { loaded, text } = p.progress;
    // Files are discovered one by one, so the reported total grows during the download.
    // Use the expected model size as a floor so the bar doesn't jump back and forth.
    const total = Math.max(p.progress.total, p.cached ? 0 : totalMB * 1e6 * 0.97);
    const frac = total > 0 ? Math.min(1, loaded / total) : null;
    const fromCache = !!p.cached;
    const preparing = frac != null && frac >= 1;
    const eta = speed > 0 && frac != null && !preparing ? fmtEta((total - loaded) / speed) : '';
    return (
      <div className="card rise p-4 sm:p-5" aria-live="polite">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {preparing ? `Preparing the ${noun}…` : fromCache ? `Loading the ${noun} from this device…` : `Downloading the ${noun}…`}
            </p>
            <p className="mt-0.5 truncate text-xs text-faint">
              {preparing ? 'The first run compiles GPU shaders; later runs start faster.' : text || p.models.map((m) => m.name).join(' + ')}
            </p>
          </div>
          <button type="button" className="btn-ghost min-h-9 shrink-0 px-3 py-1" onClick={p.onCancel}>
            <IconX width={16} /> Cancel
          </button>
        </div>
        <ProgressBar value={frac != null && !preparing ? frac : null} label={`Downloading ${noun}`} />
        <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 font-mono text-xs text-muted tabular-nums">
          <span>
            {loaded > 0 ? (
              <>
                <span className="text-fg">{formatBytes(loaded)}</span> / {formatBytes(total)}
                {frac != null && !preparing ? ` · ${Math.floor(frac * 100)}%` : ''}
              </>
            ) : fromCache ? (
              'Reading from cache'
            ) : (
              'Connecting'
            )}
          </span>
          {!fromCache && !preparing && (
            <span>
              {speed > 0 ? `${formatBytes(speed)}/s` : ''}
              {eta ? ` · ${eta}` : ''}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card p-4 sm:p-5">
      {p.picker}
      {gpuMissing ? (
        <div className="flex gap-3 rounded-lg border border-warn/30 bg-warn-soft p-3 text-sm" role="alert">
          <IconWarn width={18} className="mt-0.5 shrink-0 text-warn" />
          <div>
            <p className="font-semibold">This tool needs WebGPU, which this browser doesn't offer.</p>
            <p className="mt-1 text-muted">
              Try a recent desktop Chrome or Edge (version 113 or newer), or Safari 26. Every other tool on this site works without WebGPU.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 lg:gap-x-8">
            <Fact k="Download">{p.cached ? '0 MB' : fmtMB(totalMB)}</Fact>
            <Fact k="Runs on">{where}</Fact>
            <Fact k="Licence">{licences}</Fact>
            <div className="min-w-0">
              <dt className="label mb-0.5">Status</dt>
              <dd className="text-sm">
                {p.cached ? (
                  <span className="inline-flex items-center gap-1 font-medium text-ok">
                    <IconCheck width={14} /> Cached
                  </span>
                ) : p.cached === false ? (
                  <span className="text-muted">Not downloaded</span>
                ) : (
                  <span className="text-faint">Checking…</span>
                )}
              </dd>
            </div>
          </dl>
          <button type="button" className="btn-primary h-11 shrink-0 px-5" onClick={p.onLoad} disabled={!caps}>
            {p.cached ? <IconCheck /> : <IconDownload />}
            {p.cached ? `Load ${noun}` : `Download ${noun} · ${fmtMB(totalMB)}`}
          </button>
        </div>
      )}
      {!gpuMissing && (
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
          {p.cached
            ? 'Already on this device, so it loads from your browser cache without downloading again.'
            : 'Downloaded once from Hugging Face, then cached in your browser. Your own files are never sent anywhere.'}{' '}
          <a className="text-fg underline decoration-line-strong underline-offset-2 hover:decoration-fg" href={`${BASE}models/`}>
            Manage models
          </a>
        </p>
      )}
      {mobileHeavy && !p.cached && !gpuMissing && (
        <p className="mt-3 flex gap-2 rounded-lg border border-warn/30 bg-warn-soft p-3 text-xs text-muted">
          <IconWarn width={16} className="shrink-0 text-warn" />
          <span>
            You're on a phone or tablet. {fmtMB(totalMB)} is a large download and needs a lot of memory, so Wi-Fi and a desktop browser
            work best.
          </span>
        </p>
      )}
      {caps && !caps.webgpu && p.gpu === 'optional' && (
        <p className="mt-3 text-xs text-faint">No WebGPU in this browser, so this runs on the CPU with WebAssembly. Same results, just slower.</p>
      )}
      {p.error && (
        <div className="mt-3 flex gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm" role="alert">
          <IconWarn width={16} className="mt-0.5 shrink-0 text-danger" />
          <div>
            <p className="font-medium text-fg">The {noun} couldn't load.</p>
            <p className="mt-0.5 text-muted">{p.error} Check your connection and try again.</p>
          </div>
        </div>
      )}
    </div>
  );
}
