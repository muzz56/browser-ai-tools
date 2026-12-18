import { useCallback, useEffect, useRef, useState } from 'react';
import type { Device, FromWorker, ToWorker } from './protocol';
import { getCapabilities } from './capabilities';
import { isCached } from './model-cache';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface DownloadProgress {
  loaded: number;
  total: number;
  files: number;
  text: string;
}

interface Pending {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
  onPartial?: (d: any) => void;
}

export class CancelledError extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'CancelledError';
  }
}

export interface UseModelWorkerOptions {
  /** Factory for the worker, e.g. () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) */
  create: () => Worker;
  /** Repos to check in the cache so the button can say "Load (already downloaded)". */
  repos: string[];
  /** Force a device instead of auto-detecting (e.g. a model that is unreliable on WebGPU). */
  device?: Device;
  options?: Record<string, unknown>;
}

/**
 * Owns one model worker: consent-gated loading with aggregated progress, request/response with
 * streaming partials, and cancellation (terminating the worker; cached files survive).
 */
export function useModelWorker({ create, repos, device: forcedDevice, options }: UseModelWorkerOptions) {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const files = useRef(new Map<string, { loaded: number; total: number }>());
  const nextId = useRef(1);
  const loadWaiters = useRef<{ resolve: () => void; reject: (e: Error) => void }[]>([]);

  const [status, setStatus] = useState<ModelStatus>('idle');
  const [progress, setProgress] = useState<DownloadProgress>({ loaded: 0, total: 0, files: 0, text: '' });
  const [device, setDevice] = useState<Device | null>(null);
  const [info, setInfo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cached, setCached] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  /** Set once the app has handed us input (via ensure), so a reload would lose it. */
  const inputWaiting = useRef(false);
  const statusRef = useRef<ModelStatus>('idle');
  statusRef.current = status;
  const cachedRef = useRef<boolean | null>(null);
  cachedRef.current = cached;

  const reposKey = repos.join('|');
  useEffect(() => {
    let alive = true;
    isCached(repos).then((c) => alive && setCached(c));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reposKey]);

  const onMessage = useCallback((ev: MessageEvent<FromWorker>) => {
    const msg = ev.data;
    switch (msg.type) {
      case 'progress': {
        files.current.set(msg.file, { loaded: msg.loaded, total: msg.total });
        let loaded = 0;
        let total = 0;
        for (const f of files.current.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        setProgress((p) => ({ ...p, loaded, total, files: files.current.size }));
        break;
      }
      case 'status':
        setProgress((p) => ({ ...p, text: msg.text }));
        break;
      case 'ready':
        setDevice(msg.device);
        setInfo(msg.info ?? '');
        setStatus('ready');
        setCached(true);
        loadWaiters.current.splice(0).forEach((w) => w.resolve());
        break;
      case 'partial':
        pending.current.get(msg.id)?.onPartial?.(msg.data);
        break;
      case 'result': {
        const p = pending.current.get(msg.id);
        pending.current.delete(msg.id);
        if (pending.current.size === 0) setBusy(false);
        p?.resolve(msg.data);
        break;
      }
      case 'error': {
        if (msg.id != null) {
          const p = pending.current.get(msg.id);
          pending.current.delete(msg.id);
          if (pending.current.size === 0) setBusy(false);
          p?.reject(new Error(msg.message));
        } else {
          setError(msg.message);
          setStatus('error');
          loadWaiters.current.splice(0).forEach((w) => w.reject(new Error(msg.message)));
        }
        break;
      }
    }
  }, []);

  const spawn = useCallback(() => {
    const w = create();
    w.addEventListener('message', onMessage);
    w.addEventListener('error', (e) => {
      setError(e.message || 'The model worker crashed (possibly out of memory).');
      setStatus('error');
    });
    workerRef.current = w;
    return w;
  }, [create, onMessage]);

  const load = useCallback(async () => {
    setError(null);
    setStatus('loading');
    files.current.clear();
    setProgress({ loaded: 0, total: 0, files: 0, text: 'Starting…' });
    const caps = await getCapabilities();
    // ?device=wasm forces the CPU path (handy for debugging GPU driver issues).
    const urlDevice = new URLSearchParams(location.search).get('device');
    const dev: Device = forcedDevice ?? (urlDevice === 'wasm' ? 'wasm' : caps.webgpu ? 'webgpu' : 'wasm');
    // The CPU path is several times faster with threads, which need cross-origin isolation. A page
    // opened directly isn't isolated until the service worker controls it, so reload once here,
    // where the wait is expected, and resume the download. Pages reached by navigating within the
    // site are already isolated, and we never reload while the user's input is waiting.
    if (
      dev === 'wasm' &&
      !self.crossOriginIsolated &&
      navigator.serviceWorker?.controller &&
      !inputWaiting.current &&
      !sessionStorage.getItem('hb-coi-reload')
    ) {
      sessionStorage.setItem('hb-coi-reload', '1');
      sessionStorage.setItem('hb-resume', location.pathname);
      location.reload();
      return new Promise<void>(() => {});
    }
    const w = workerRef.current ?? spawn();
    const msg: ToWorker = { type: 'load', device: dev, options };
    w.postMessage(msg);
    return new Promise<void>((resolve, reject) => loadWaiters.current.push({ resolve, reject }));
  }, [forcedDevice, options, spawn]);

  const terminate = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    for (const p of pending.current.values()) p.reject(new CancelledError());
    pending.current.clear();
    loadWaiters.current.splice(0).forEach((w) => w.reject(new CancelledError()));
    setBusy(false);
  }, []);

  /** Cancel a download in progress. Completed files stay cached. */
  const cancelLoad = useCallback(() => {
    terminate();
    setStatus('idle');
    setProgress({ loaded: 0, total: 0, files: 0, text: '' });
    isCached(repos).then(setCached);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminate, reposKey]);

  /** Stop a running job. The worker restarts and reloads the model from cache. */
  const cancelRun = useCallback(() => {
    terminate();
    setStatus('idle');
    void load().catch(() => {});
  }, [terminate, load]);

  const run = useCallback(<O = unknown>(input: unknown, onPartial?: (d: any) => void, transfer: Transferable[] = []) => {
    const w = workerRef.current;
    if (!w) return Promise.reject(new Error('Model is not loaded.'));
    const id = nextId.current++;
    setBusy(true);
    return new Promise<O>((resolve, reject) => {
      pending.current.set(id, { resolve, reject, onPartial });
      const msg: ToWorker = { type: 'run', id, input };
      w.postMessage(msg, transfer);
    });
  }, []);

  /**
   * Make the model ready without asking again only when that needs no download (it is cached).
   * Returns false when the user still has to press the download button.
   */
  const ensure = useCallback(async () => {
    inputWaiting.current = true;
    if (statusRef.current === 'ready') return true;
    if (statusRef.current === 'loading' || cachedRef.current) {
      if (statusRef.current !== 'loading') await load();
      else await new Promise<void>((resolve, reject) => loadWaiters.current.push({ resolve, reject }));
      return true;
    }
    return false;
  }, [load]);

  useEffect(() => () => workerRef.current?.terminate(), []);

  // Resume a download that was interrupted by the one-time isolation reload above.
  useEffect(() => {
    if (sessionStorage.getItem('hb-resume') !== location.pathname) return;
    sessionStorage.removeItem('hb-resume');
    void load().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { status, progress, device, info, error, cached, busy, load, ensure, cancelLoad, cancelRun, run };
}

export type ModelWorker = ReturnType<typeof useModelWorker>;
