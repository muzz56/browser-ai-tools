/**
 * Inspect and delete downloaded models. Transformers.js stores files in the Cache API under
 * "transformers-cache"; WebLLM uses caches whose names start with "webllm/".
 * Everything is keyed by URL, so we group entries by Hugging Face repo.
 */

export interface CachedModel {
  /** "org/repo" */
  repo: string;
  cacheNames: string[];
  files: number;
  bytes: number;
  source: 'transformers.js' | 'web-llm' | 'runtime';
}

const HF_RE = /huggingface\.co\/([^/]+\/[^/]+)\/resolve\//;

function repoOf(url: string): string | null {
  const m = url.match(HF_RE);
  if (m) return m[1];
  return null;
}

async function sizeOf(res: Response | undefined): Promise<number> {
  if (!res) return 0;
  const len = Number(res.headers.get('content-length'));
  if (len > 0) return len;
  try {
    return (await res.blob()).size;
  } catch {
    return 0;
  }
}

export async function listCachedModels(): Promise<CachedModel[]> {
  if (typeof caches === 'undefined') return [];
  const names = await caches.keys();
  const byRepo = new Map<string, CachedModel>();
  for (const name of names) {
    const source: CachedModel['source'] = name.startsWith('webllm') ? 'web-llm' : 'transformers.js';
    if (!name.startsWith('webllm') && name !== 'transformers-cache') continue;
    const cache = await caches.open(name);
    const reqs = await cache.keys();
    for (const req of reqs) {
      const repo = repoOf(req.url) ?? (source === 'web-llm' ? 'WebLLM runtime (shaders & wasm)' : 'ONNX runtime');
      const key = repo;
      const entry = byRepo.get(key) ?? {
        repo,
        cacheNames: [],
        files: 0,
        bytes: 0,
        source: repoOf(req.url) ? source : 'runtime',
      };
      if (!entry.cacheNames.includes(name)) entry.cacheNames.push(name);
      entry.files += 1;
      entry.bytes += await sizeOf(await cache.match(req));
      byRepo.set(key, entry);
    }
  }
  return [...byRepo.values()].sort((a, b) => b.bytes - a.bytes);
}

export async function deleteCachedModel(repo: string): Promise<number> {
  let removed = 0;
  for (const name of await caches.keys()) {
    if (!name.startsWith('webllm') && name !== 'transformers-cache') continue;
    const cache = await caches.open(name);
    for (const req of await cache.keys()) {
      const r = repoOf(req.url) ?? (name.startsWith('webllm') ? 'WebLLM runtime (shaders & wasm)' : 'ONNX runtime');
      if (r === repo && (await cache.delete(req))) removed++;
    }
  }
  return removed;
}

export async function deleteAllModels(): Promise<void> {
  for (const name of await caches.keys()) {
    if (name.startsWith('webllm') || name === 'transformers-cache') await caches.delete(name);
  }
  // WebLLM can also keep model records in IndexedDB when configured to.
  try {
    const dbs = (await (indexedDB as any).databases?.()) ?? [];
    for (const db of dbs) if (db.name?.startsWith('webllm')) indexedDB.deleteDatabase(db.name);
  } catch {
    /* not supported everywhere */
  }
}

/** True if any file for every given repo is already in the cache. */
export async function isCached(repos: string[]): Promise<boolean> {
  if (typeof caches === 'undefined' || repos.length === 0) return false;
  const found = new Set<string>();
  for (const name of await caches.keys()) {
    if (!name.startsWith('webllm') && name !== 'transformers-cache') continue;
    const cache = await caches.open(name);
    for (const req of await cache.keys()) {
      for (const repo of repos) if (req.url.includes(`/${repo}/resolve/`)) found.add(repo);
    }
  }
  return repos.every((r) => found.has(r));
}

export async function storageEstimate() {
  try {
    const est = await navigator.storage?.estimate?.();
    return { usage: est?.usage ?? 0, quota: est?.quota ?? 0 };
  } catch {
    return { usage: 0, quota: 0 };
  }
}

export async function requestPersistence(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
