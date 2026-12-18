import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GpuNeed, ModelInfo } from '../../tools/types';
import type { DownloadProgress, ModelStatus } from '../../lib/useModelWorker';
import { getCapabilities, type Capabilities } from '../../lib/capabilities';
import { formatBytes } from '../../lib/model-cache';
import { IconCheck, IconChip, IconDownload, IconModel, IconShield, IconWarn, IconX } from './icons';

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
      <div className="rise flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl bg-ok-soft px-3.5 py-2 text-sm" aria-live="polite">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ok">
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

  const authors = [...new Set(p.models.map((m) => m.author.split(' (')[0]))].join(', ');
  return (
    <div className="card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cat-soft text-cat" aria-hidden>
          <IconModel width={20} />
        </span>
        <div className="min-w-[10rem] flex-1">
          <p className="font-semibold leading-snug">{p.models.map((m) => m.name).join(' + ')}</p>
          <p className="text-xs text-muted">{authors}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">
          <IconShield width={14} /> Runs on your device
        </span>
      </div>
      {p.picker}
      {gpuMissing ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-2 px-4 py-6 text-center sm:flex-row sm:text-left" role="alert">
          <SleepyChip />
          <div>
            <p className="text-lg font-bold">This one needs WebGPU, and your browser is napping on it.</p>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Open this page in a recent desktop Chrome or Edge (113+), or Safari 26, to wake the GPU up. Most other tools here run fine on the CPU,{' '}
              <a className="font-medium text-fg underline underline-offset-2" href={BASE}>
                so pick another
              </a>{' '}
              meanwhile.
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
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-warn-soft p-3 text-sm">
          <BigParcel />
          <p className="text-muted">
            <span className="font-semibold text-fg">That's a hefty parcel: {fmtMB(totalMB)}.</span> On a phone it needs Wi-Fi and plenty of free memory. A laptop handles it
            more comfortably.
          </p>
        </div>
      )}
      {caps && !caps.webgpu && p.gpu === 'optional' && (
        <p className="mt-3 text-xs text-faint">No WebGPU in this browser, so this runs on the CPU with WebAssembly. Same results, just slower.</p>
      )}
      {p.error && (
        <div className="mt-3 flex gap-2 rounded-2xl bg-danger-soft p-3 text-sm" role="alert">
          <IconWarn width={16} className="mt-0.5 shrink-0 text-danger" />
          <div>
            <p className="font-semibold text-fg">Oops, the {noun} tripped on the way in.</p>
            <p className="mt-0.5 text-muted">{p.error} Check your connection and try again.</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Friendly illustrations for the empty states (decorative). */
function SleepyChip() {
  return (
    <svg width="88" height="72" viewBox="0 0 88 72" fill="none" aria-hidden className="shrink-0">
      <rect x="14" y="16" width="44" height="44" rx="12" fill="var(--cat-soft)" stroke="var(--cat)" strokeWidth="2.5" />
      {[24, 34, 44].map((x) => (
        <g key={x} stroke="var(--cat)" strokeWidth="2.5" strokeLinecap="round">
          <path d={`M${x} 16v-6`} />
          <path d={`M${x} 60v6`} />
        </g>
      ))}
      <path d="M26 38q4 3 8 0M40 38q4 3 8 0" stroke="var(--fg)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M33 48q3 2 6 0" stroke="var(--fg)" strokeWidth="2.5" strokeLinecap="round" />
      <text x="62" y="22" fill="var(--muted)" fontSize="13" fontWeight="700">z</text>
      <text x="70" y="12" fill="var(--faint)" fontSize="10" fontWeight="700">z</text>
    </svg>
  );
}

function BigParcel() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden className="shrink-0">
      <path d="M6 14 22 6l16 8v18l-16 8-16-8z" fill="var(--surface)" stroke="var(--warn)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M6 14l16 8 16-8M22 22v18" stroke="var(--warn)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M14 10l16 8" stroke="var(--warn)" strokeWidth="2.5" />
    </svg>
  );
}
