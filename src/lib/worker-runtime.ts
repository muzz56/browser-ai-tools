/**
 * Shared scaffolding for model workers. A tool's worker.ts calls defineWorker() with a `load`
 * and a `run` function; this file handles the message protocol, download progress, errors and
 * the transformers.js environment (browser Cache API, no local model lookups).
 */
import { env } from '@huggingface/transformers';
import type { Device, FromWorker, ToWorker } from './protocol';

env.allowLocalModels = false;
env.allowRemoteModels = true;
env.useBrowserCache = true;

export interface WorkerContext {
  device: Device;
  options: Record<string, unknown>;
  /** Pass as `progress_callback` to from_pretrained / pipeline. */
  progress: (p: any) => void;
  /** Free-text status shown under the progress bar ("Compiling shaders…"). */
  status: (text: string) => void;
}

export interface RunContext {
  /** Stream a partial result back to the UI. */
  partial: (data: unknown) => void;
}

export interface WorkerDefinition<S, I, O> {
  load: (ctx: WorkerContext) => Promise<S>;
  run: (state: S, input: I, ctx: RunContext) => Promise<O>;
  /** Optional transfer list for large results (ImageBitmap, ArrayBuffer…). */
  transfer?: (output: O) => Transferable[];
  /** Short text for the "ready" chip, e.g. the precision used. */
  describe?: (state: S, device: Device) => string;
  /** Don't retry on the CPU when WebGPU fails (e.g. when the input is consumed by run). */
  noFallback?: boolean;
}

function isGpuError(e: unknown) {
  const m = errorMessage(e);
  return /OrtRun|webgpu|WebGPU|GPU|storage buffer|shader/i.test(m);
}

const post = (msg: FromWorker, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(msg, transfer);

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  if (typeof e === 'number') return `Runtime error (code ${e}). The model may be too large for this device's memory.`;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

export function defineWorker<S, I, O>(def: WorkerDefinition<S, I, O>) {
  let state: S | null = null;
  let loading: Promise<S> | null = null;
  let device: Device = 'wasm';
  let lastOptions: Record<string, unknown> = {};

  const makeCtx = (dev: Device, options: Record<string, unknown>): WorkerContext => ({
    device: dev,
    options,
    progress: (p: any) => {
      if (p?.status === 'progress' && p.file) {
        post({ type: 'progress', file: `${p.name ?? ''}/${p.file}`, loaded: p.loaded ?? 0, total: p.total ?? 0 });
      } else if (p?.status === 'done' && p.file) {
        post({ type: 'status', text: `Loaded ${p.file}` });
      }
    },
    status: (text) => post({ type: 'status', text }),
  });

  /** Some GPUs can't run every kernel (e.g. buffer limits). Reload on the CPU and carry on. */
  const fallbackToWasm = async (reason: unknown) => {
    console.warn('[hearthbench] WebGPU failed, falling back to WebAssembly:', errorMessage(reason));
    post({ type: 'status', text: 'Your GPU could not run this model, switching to the CPU…' });
    device = 'wasm';
    loading = def.load(makeCtx('wasm', lastOptions));
    state = await loading;
    post({ type: 'ready', device, info: `${def.describe?.(state, device) ?? ''} · GPU fallback`.replace(/^ · /, '') });
  };

  self.addEventListener('message', async (ev: MessageEvent<ToWorker>) => {
    const msg = ev.data;
    if (msg.type === 'load') {
      try {
        device = msg.device;
        lastOptions = msg.options ?? {};
        loading ??= def.load(makeCtx(device, lastOptions)).catch(async (e) => {
          if (device !== 'webgpu' || def.noFallback) throw e;
          console.warn('[hearthbench] WebGPU load failed, using WebAssembly:', errorMessage(e));
          device = 'wasm';
          return def.load(makeCtx('wasm', lastOptions));
        });
        state = await loading;
        post({ type: 'ready', device, info: def.describe?.(state, device) });
      } catch (e) {
        loading = null;
        post({ type: 'error', message: errorMessage(e) });
      }
      return;
    }
    if (msg.type === 'run') {
      if (!state) {
        post({ type: 'error', id: msg.id, message: 'Model is not loaded yet.' });
        return;
      }
      const runCtx: RunContext = { partial: (data) => post({ type: 'partial', id: msg.id, data }) };
      try {
        let out: O;
        try {
          out = await def.run(state, msg.input as I, runCtx);
        } catch (e) {
          if (device !== 'webgpu' || def.noFallback || !isGpuError(e)) throw e;
          await fallbackToWasm(e);
          out = await def.run(state!, msg.input as I, runCtx);
        }
        post({ type: 'result', id: msg.id, data: out }, def.transfer?.(out) ?? []);
      } catch (e) {
        post({ type: 'error', id: msg.id, message: errorMessage(e) });
      }
    }
  });
}
