/**
 * Minimal helpers for the IndexedDB store tesseract.js uses to cache language data
 * (database "keyval-store", object store "keyval", keys like "./eng.traineddata").
 */
const DB = 'keyval-store';
const STORE = 'keyval';

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export interface TessEntry {
  key: string;
  lang: string;
  bytes: number;
}

export async function listTesseractData(): Promise<TessEntry[]> {
  const db = await open();
  if (!db || !db.objectStoreNames.contains(STORE)) return [];
  return new Promise((resolve) => {
    const out: TessEntry[] = [];
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) return;
      const key = String(cur.key);
      if (key.endsWith('.traineddata')) {
        const v = cur.value as ArrayBuffer | Uint8Array | string;
        const bytes = typeof v === 'string' ? v.length : (v as ArrayBuffer).byteLength ?? 0;
        out.push({ key, lang: key.replace(/^.*\//, '').replace('.traineddata', ''), bytes });
      }
      cur.continue();
    };
    tx.oncomplete = () => {
      db.close();
      resolve(out);
    };
    tx.onerror = () => resolve(out);
  });
}

export async function hasTesseractLang(lang: string) {
  return (await listTesseractData()).some((e) => e.lang === lang);
}

export async function deleteTesseractData(keys?: string[]) {
  const db = await open();
  if (!db || !db.objectStoreNames.contains(STORE)) return;
  const all = keys ?? (await listTesseractData()).map((e) => e.key);
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    for (const k of all) tx.objectStore(STORE).delete(k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}
