import { useCallback, useEffect, useState } from 'react';
import { deleteAllModels, deleteCachedModel, formatBytes, listCachedModels, requestPersistence, storageEstimate, type CachedModel } from '../lib/model-cache';
import { deleteTesseractData, listTesseractData, type TessEntry } from '../lib/idb';
import { allModels } from '../tools/registry';
import { IconRefresh, IconTrash } from './kit/icons';

const known = allModels();
function describe(repo: string) {
  const m = known.find((k) => k.id === repo || repo.endsWith(`/${k.id}`) || k.id.endsWith(repo.split('/').pop() ?? '~'));
  return m ? { name: m.name, tools: m.tools.join(', '), license: m.license } : null;
}

/** Height of the empty state; the loading placeholders use it too. Keep in step with models.astro. */
const EMPTY_H = 'min-h-[270px] min-[375px]:min-h-[222px] sm:min-h-[198px]';

export default function ModelManager() {
  const [items, setItems] = useState<CachedModel[] | null>(null);
  const [tess, setTess] = useState<TessEntry[]>([]);
  const [est, setEst] = useState({ usage: 0, quota: 0 });
  const [busy, setBusy] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  const refresh = useCallback(async () => {
    const [list, t, e] = await Promise.all([listCachedModels(), listTesseractData(), storageEstimate()]);
    setItems(list);
    setTess(t);
    setEst(e);
    setPersisted((await navigator.storage?.persisted?.()) ?? null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const remove = async (repo: string) => {
    setBusy(repo);
    await deleteCachedModel(repo);
    await refresh();
    setBusy(null);
  };

  const total = (items ?? []).reduce((s, i) => s + i.bytes, 0) + tess.reduce((s, t) => s + t.bytes, 0);
  const empty = items !== null && items.length === 0 && tess.length === 0;

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-4 p-5">
        {/* Fixed shape (also copied by the page's fallback) so nothing moves when the numbers arrive. */}
        <div className="min-w-0 flex-1 basis-64">
          <p className="font-mono text-3xl font-medium tracking-tight tabular-nums">{items === null ? '…' : formatBytes(total)}</p>
          <p className="text-sm text-muted">of AI models stored by this site in your browser</p>
          <p className="truncate text-xs text-faint">{est.quota ? `${formatBytes(est.usage)} used of ${formatBytes(est.quota)} available to this site` : '\u00a0'}</p>
        </div>
        <button type="button" className="btn-quiet" onClick={() => void refresh()}>
          <IconRefresh /> Refresh
        </button>
        <button
          type="button"
          className="btn-ghost text-danger"
          disabled={empty || busy !== null}
          onClick={async () => {
            if (!confirm('Delete every downloaded model? Tools will ask to download them again next time.')) return;
            setBusy('all');
            await deleteAllModels();
            await deleteTesseractData();
            await refresh();
            setBusy(null);
          }}
        >
          <IconTrash /> Delete all
        </button>
      </div>

      {persisted === false && !empty && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
          <p className="mr-auto text-muted">Browsers may clear cached models when storage runs low. Ask yours to keep them?</p>
          <button type="button" className="btn-ghost" onClick={async () => setPersisted(await requestPersistence())}>
            Keep models
          </button>
        </div>
      )}

      {items === null && <div className={`shimmer rounded-xl border border-line bg-surface ${EMPTY_H}`} aria-hidden />}

      {empty && (
        <div className={`card flex flex-col items-center justify-center p-8 text-center text-muted ${EMPTY_H}`}>
          <p className="font-display text-xl tracking-[-0.015em] text-fg">No models on this device yet.</p>
          <p className="mx-auto mt-1 max-w-md text-sm">When you use a tool, its model is cached here so it loads instantly next time. You can delete it whenever you like.</p>
          <a href={import.meta.env.BASE_URL} className="btn-primary mt-5 self-center">Browse the tools</a>
        </div>
      )}

      {items !== null && items.length > 0 && (
        <ul className="card divide-y divide-line">
          {items.map((m) => {
            const info = describe(m.repo);
            return (
              <li key={m.repo} className="flex flex-wrap items-center gap-3 p-4">
                <div className="mr-auto min-w-0">
                  <p className="font-semibold">{info?.name ?? m.repo}</p>
                  <p className="truncate text-xs text-faint">
                    <code className="font-mono">{m.repo}</code> · {m.files} file{m.files === 1 ? '' : 's'} · {m.source}
                    {info ? ` · ${info.license} · used by ${info.tools}` : ''}
                  </p>
                </div>
                <span className="font-mono text-sm text-muted tabular-nums">{formatBytes(m.bytes)}</span>
                <button type="button" className="btn-quiet text-danger" onClick={() => void remove(m.repo)} disabled={busy !== null} aria-label={`Delete ${info?.name ?? m.repo}`}>
                  <IconTrash width={16} height={16} /> {busy === m.repo ? 'Deleting…' : 'Delete'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {tess.length > 0 && (
        <ul className="card divide-y divide-line">
          {tess.map((t) => (
            <li key={t.key} className="flex flex-wrap items-center gap-3 p-4">
              <div className="mr-auto">
                <p className="font-semibold">Tesseract language data: {t.lang}</p>
                <p className="text-xs text-faint">tesseract.js · Apache-2.0 · used by Image to text (OCR)</p>
              </div>
              <span className="font-mono text-sm text-muted tabular-nums">{formatBytes(t.bytes)}</span>
              <button
                type="button"
                className="btn-quiet text-danger"
                onClick={async () => {
                  await deleteTesseractData([t.key]);
                  await refresh();
                }}
              >
                <IconTrash width={16} height={16} /> Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
