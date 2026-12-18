import { useState } from 'react';
import { inspect, strip, type Found } from './exif';
import { Alert, baseName, downloadBlob, DropZone } from '../../components/kit/io';
import { IconCheck, IconDownload, IconRefresh, IconWarn } from '../../components/kit/icons';

interface Item {
  file: File;
  url: string;
  found: Found;
  clean?: Blob;
}

async function clean(file: File, found: Found): Promise<Blob> {
  const buf = await file.arrayBuffer();
  const lossless = !found.orientation || found.orientation === 1 ? strip(buf) : null;
  if (lossless) return new Blob([lossless as Uint8Array<ArrayBuffer>], { type: file.type });
  // Rotated JPEGs and other formats: re-save upright (the browser applies the rotation tag when decoding).
  const bmp = await createImageBitmap(file);
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  c.getContext('2d')!.drawImage(bmp, 0, 0);
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return c.convertToBlob({ type, quality: 0.95 });
}

const ext = (b: Blob, name: string) => (b.type === 'image/png' ? 'png' : b.type === 'image/jpeg' ? 'jpg' : name.split('.').pop() ?? 'img');

export default function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);

  const add = async (files: File[]) => {
    setError(null);
    const out: Item[] = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      try {
        const found = inspect(await f.arrayBuffer());
        const item: Item = { file: f, url: URL.createObjectURL(f), found };
        item.clean = await clean(f, found);
        out.push(item);
      } catch {
        setError(`Could not read ${f.name}.`);
      }
    }
    setItems((x) => [...x, ...out]);
  };

  const save = (it: Item) => it.clean && downloadBlob(it.clean, `${baseName(it.file.name)}-clean.${ext(it.clean, it.file.name)}`);

  if (!items.length)
    return (
      <div className="space-y-4">
        <DropZone accept="image/*" label="Choose photos" onFile={(f) => void add([f])} hint="JPEG, PNG, HEIC, WebP. Nothing is uploaded: the files are read in this tab." />
        {error && <Alert>{error}</Alert>}
      </div>
    );

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn-ghost cursor-pointer">
          + Add photos
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => e.target.files && void add([...e.target.files])} />
        </label>
        <button type="button" className="btn-quiet" onClick={() => setItems([])}>
          <IconRefresh width={16} height={16} /> Start over
        </button>
        {items.length > 1 && (
          <button type="button" className="btn-primary ml-auto" onClick={() => items.forEach(save)}>
            <IconDownload /> Save all {items.length} clean
          </button>
        )}
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((it, i) => {
          const f = it.found;
          const risky = !!(f.gps || f.camera || f.date);
          return (
            <li key={i} className="card pop-in overflow-hidden">
              <div className="flex gap-4 p-4">
                <img src={it.url} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{it.file.name}</p>
                  <p className={`mt-1 inline-flex items-center gap-1.5 text-sm ${risky ? 'text-warn' : 'text-ok'}`}>
                    {risky ? <IconWarn width={15} /> : <IconCheck width={15} />}
                    {f.gps ? 'Contains your location' : risky ? 'Contains identifying details' : f.blocks.length ? 'Minor metadata only' : 'No metadata found'}
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-sm">
                {f.gps && (
                  <>
                    <dt className="text-muted">Location</dt>
                    <dd className="min-w-0 font-mono text-xs">
                      {f.gps.lat.toFixed(5)}, {f.gps.lon.toFixed(5)}
                    </dd>
                  </>
                )}
                {f.date && (
                  <>
                    <dt className="text-muted">Taken</dt>
                    <dd className="font-mono text-xs">{f.date}</dd>
                  </>
                )}
                {f.camera && (
                  <>
                    <dt className="text-muted">Camera</dt>
                    <dd className="truncate">{f.camera}</dd>
                  </>
                )}
                {f.software && (
                  <>
                    <dt className="text-muted">Software</dt>
                    <dd className="truncate">{f.software}</dd>
                  </>
                )}
                <dt className="text-muted">Blocks</dt>
                <dd>{f.blocks.length ? f.blocks.join(', ') : 'None'}{f.other ? ` · ${f.other} more tags` : ''}</dd>
              </dl>
              <div className="flex items-center gap-3 border-t border-line px-4 py-3">
                <p className="mr-auto font-mono text-xs text-faint tabular-nums">
                  {(it.file.size / 1024).toFixed(0)} KB → {((it.clean?.size ?? 0) / 1024).toFixed(0)} KB
                </p>
                <button type="button" className="btn-primary" onClick={() => save(it)}>
                  <IconDownload /> Save clean copy
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
