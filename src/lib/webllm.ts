/**
 * Shared WebLLM plumbing: the engine lives in a worker, the 6 MB library is only imported when the
 * user presses Download, and the cache check reads WebLLM's Cache Storage directly. Every WebLLM
 * tool on the site shares the same downloaded weights.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WebWorkerMLCEngine, InitProgressReport } from '@mlc-ai/web-llm';
import type { DownloadProgress, ModelStatus } from './useModelWorker';
import type { ModelInfo } from '../tools/types';

export interface LlmModel extends ModelInfo {
  blurb: string;
  /** Qwen3 models think out loud unless told not to. */
  thinking?: boolean;
}

export type { WebWorkerMLCEngine };

export function stripThinking(s: string) {
  return s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
}

/**
 * Mirrors WebLLM's hasModelInCache without importing the 6 MB library: the model's tensor-cache.json
 * and every weight shard it lists must be in the "webllm/model" Cache Storage bucket.
 */
export async function webllmHasModel(id: string) {
  if (!('caches' in self) || !(await caches.keys()).includes('webllm/model')) return false;
  const cache = await caches.open('webllm/model');
  const keys = await cache.keys();
  const index = keys.find((r) => r.url.includes(`/${id}/`) && r.url.endsWith('/tensor-cache.json'));
  if (!index) return false;
  const records: { dataPath: string }[] = (await (await cache.match(index))!.json()).records ?? [];
  const have = new Set(keys.map((r) => r.url));
  return records.every((rec) => have.has(new URL(rec.dataPath, index.url).href));
}

export function useWebLLM(model: LlmModel) {
  const engineRef = useRef<WebWorkerMLCEngine | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const [status, setStatus] = useState<ModelStatus>('idle');
  const [progress, setProgress] = useState<DownloadProgress>({ loaded: 0, total: 0, files: 0, text: '' });
  const [cached, setCached] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // Look in WebLLM's own cache directly instead of importing the 6 MB library just to ask.
    webllmHasModel(model.id)
      .then((c) => alive && setCached(c))
      .catch(() => alive && setCached(false));
    return () => {
      alive = false;
    };
  }, [model.id]);

  const load = useCallback(async () => {
    setError(null);
    setStatus('loading');
    const total = model.sizeMB * 1e6;
    setProgress({ loaded: 0, total, files: 1, text: 'Starting…' });
    try {
      const webllm = await import('@mlc-ai/web-llm');
      const worker = new Worker(new URL('./webllm.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      engineRef.current = await webllm.CreateWebWorkerMLCEngine(worker, model.id, {
        initProgressCallback: (r: InitProgressReport) => {
          const fetching = /Fetching param cache|Loading model from cache/i.test(r.text);
          setProgress({ loaded: r.progress * total, total, files: 1, text: fetching ? '' : r.text.replace(/\[.*?\]\s*/, '').slice(0, 80) });
        },
      });
      setStatus('ready');
      setCached(true);
    } catch (e) {
      workerRef.current?.terminate();
      workerRef.current = null;
      setStatus('error');
      const msg = e instanceof Error ? e.message : String(e);
      setError(/webgpu|adapter|gpu/i.test(msg) ? `${msg} Try a smaller model, or a browser with WebGPU enabled.` : msg);
    }
  }, [model.id, model.sizeMB]);

  const cancel = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    engineRef.current = null;
    setStatus('idle');
  }, []);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
    },
    [],
  );

  return { status, progress, cached, error, load, cancel, engineRef };
}

