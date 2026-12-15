import { useCallback, useEffect, useRef, useState } from 'react';
import type { Worker as TessWorker } from 'tesseract.js';
import meta, { MODEL } from './meta';
import { hasTesseractLang } from '../../lib/idb';
import type { DownloadProgress, ModelStatus } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Alert, baseName, CopyButton, DownloadButton, DropZone, fmtSeconds } from '../../components/kit/io';
import { IconRefresh } from '../../components/kit/icons';

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const LANGS: [string, string][] = [
  ['eng', 'English'],
  ['spa', 'Spanish'],
  ['fra', 'French'],
  ['deu', 'German'],
  ['por', 'Portuguese'],
  ['ita', 'Italian'],
  ['nld', 'Dutch'],
  ['tur', 'Turkish'],
  ['rus', 'Russian'],
  ['ara', 'Arabic'],
  ['hin', 'Hindi'],
  ['chi_sim', 'Chinese (simplified)'],
  ['jpn', 'Japanese'],
];

interface WordBox {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/** tesseract.js manages its own worker; this hook adapts it to the same consent/progress UI as the other tools. */
function useTesseract(lang: string) {
  const workerRef = useRef<TessWorker | null>(null);
  const [status, setStatus] = useState<ModelStatus>('idle');
  const [progress, setProgress] = useState<DownloadProgress>({ loaded: 0, total: 0, files: 0, text: '' });
  const [cached, setCached] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recognizing, setRecognizing] = useState<number | null>(null);
  const total = MODEL.sizeMB * 1e6;

  useEffect(() => {
    hasTesseractLang(lang).then(setCached);
  }, [lang]);

  const load = useCallback(async () => {
    setError(null);
    setStatus('loading');
    setProgress({ loaded: 0, total, files: 1, text: 'Starting the OCR engine…' });
    try {
      const { createWorker } = await import('tesseract.js');
      await workerRef.current?.terminate();
      workerRef.current = await createWorker(lang, 1, {
        workerPath: `${BASE}vendor/tesseract/worker.min.js`,
        corePath: `${BASE}vendor/tesseract/`,
        workerBlobURL: false,
        logger: (m) => {
          if (m.status === 'recognizing text') setRecognizing(m.progress);
          else setProgress({ loaded: m.progress * total, total, files: 1, text: m.status.replace(/^./, (c) => c.toUpperCase()) });
        },
      });
      setStatus('ready');
      setCached(true);
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [lang, total]);

  const cancel = useCallback(() => {
    void workerRef.current?.terminate();
    workerRef.current = null;
    setStatus('idle');
  }, []);

  useEffect(
    () => () => {
      void workerRef.current?.terminate();
    },
    [],
  );

  const recognize = useCallback(async (image: HTMLCanvasElement) => {
    if (!workerRef.current) throw new Error('OCR engine not loaded');
    setRecognizing(0);
    try {
      const { data } = await workerRef.current.recognize(image, {}, { text: true, blocks: true });
      const words: WordBox[] = [];
      for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) words.push({ text: w.text, confidence: w.confidence, bbox: w.bbox });
      return { text: data.text, confidence: data.confidence, words };
    } finally {
      setRecognizing(null);
    }
  }, []);

  return { status, progress, cached, error, load, cancel, recognize, recognizing };
}

export default function App() {
  const [lang, setLang] = useState('eng');
  return <Ocr key={lang} lang={lang} onLang={setLang} />;
}

function Ocr({ lang, onLang }: { lang: string; onLang: (l: string) => void }) {
  const t = useTesseract(lang);
  const [file, setFile] = useState<File | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState(1);
  const [text, setText] = useState('');
  const [words, setWords] = useState<WordBox[]>([]);
  const [conf, setConf] = useState<number | null>(null);
  const [ms, setMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const [showBoxes, setShowBoxes] = useState(true);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const run = useCallback(
    async (c: HTMLCanvasElement) => {
      setError(null);
      const t0 = performance.now();
      try {
        const r = await t.recognize(c);
        setText(r.text.trim());
        setWords(r.words);
        setConf(r.confidence);
        setMs(performance.now() - t0);
        if (!r.text.trim()) setError('No text was found in this image.');
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [t],
  );

  const onFile = useCallback(
    async (f: File) => {
      setError(null);
      setText('');
      setWords([]);
      setConf(null);
      setFile(f);
      try {
        const bmp = await createImageBitmap(f);
        // Small screenshots read much better when upscaled before recognition.
        const s = Math.max(bmp.width, bmp.height) < 1400 ? 2 : 1;
        const c = document.createElement('canvas');
        c.width = bmp.width * s;
        c.height = bmp.height * s;
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bmp, 0, 0, c.width, c.height);
        setScale(s);
        setCanvas(c);
        if (t.status === 'ready') void run(c);
        else if (t.cached) {
          setQueued(true);
          void t.load();
        } else setQueued(true);
      } catch {
        setError('Could not read that image. Try PNG, JPG or WebP.');
      }
    },
    [run, t],
  );

  useEffect(() => {
    if (queued && canvas && t.status === 'ready') {
      setQueued(false);
      void run(canvas);
    }
  }, [queued, canvas, t.status, run]);

  useEffect(() => {
    const p = previewRef.current;
    if (!p || !canvas) return;
    p.width = canvas.width;
    p.height = canvas.height;
    const ctx = p.getContext('2d')!;
    ctx.drawImage(canvas, 0, 0);
    if (!showBoxes) return;
    for (const w of words) {
      const { x0, y0, x1, y1 } = w.bbox;
      const low = w.confidence < 60;
      ctx.fillStyle = low ? 'rgba(255, 191, 64, 0.28)' : 'rgba(255, 138, 76, 0.14)';
      ctx.strokeStyle = low ? 'rgba(255, 191, 64, 0.95)' : 'rgba(255, 138, 76, 0.7)';
      ctx.lineWidth = Math.max(1, scale);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
  }, [canvas, words, showBoxes, scale]);

  const lowCount = words.filter((w) => w.confidence < 60).length;

  return (
    <div className="space-y-4">
      <ModelGate
        models={[{ ...MODEL, name: `Tesseract 5 LSTM (${LANGS.find((l) => l[0] === lang)?.[1]})` }]}
        gpu={meta.gpu}
        status={t.status}
        progress={t.progress}
        cached={t.cached}
        device="wasm"
        info="LSTM"
        error={t.error}
        onLoad={() => void t.load()}
        onCancel={t.cancel}
        noun="OCR model"
        picker={
          <label className="mb-4 block max-w-xs">
            <span className="label">Language of the text</span>
            <select className="field" value={lang} onChange={(e) => onLang(e.target.value)}>
              {LANGS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        }
      />

      {!canvas && <DropZone accept="image/*" label="Choose an image" onFile={onFile} hint="Screenshots, scans and photos of documents. Paste with Ctrl/⌘ + V." />}
      {error && <Alert tone={text ? 'warn' : 'danger'}>{error}</Alert>}

      {canvas && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line p-3 text-sm">
              <span className="mr-auto truncate font-semibold">{file?.name}</span>
              <label className="flex items-center gap-2 text-muted">
                <input type="checkbox" className="accent-[var(--accent)]" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} /> Boxes
              </label>
              <button
                type="button"
                className="btn-quiet"
                onClick={() => {
                  setCanvas(null);
                  setFile(null);
                  setText('');
                  setWords([]);
                  setError(null);
                }}
              >
                <IconRefresh /> New
              </button>
            </div>
            <div className="checker grid max-h-[560px] place-items-center overflow-auto p-3">
              <canvas ref={previewRef} className="h-auto max-w-full rounded" role="img" aria-label="Your image with recognised words outlined" />
            </div>
          </div>

          <div className="card flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
              <p className="mr-auto text-sm text-muted" aria-live="polite">
                {t.recognizing != null
                  ? `Reading text… ${Math.round(t.recognizing * 100)}%`
                  : queued
                    ? t.status === 'loading'
                      ? 'Preparing the OCR engine…'
                      : 'Download the OCR model above to read this image.'
                    : conf != null
                      ? `${words.length} words · ${Math.round(conf)}% confidence · ${fmtSeconds(ms / 1000)}`
                      : ''}
              </p>
              <CopyButton text={text} />
              <DownloadButton data={text} filename={`${baseName(file?.name ?? 'image')}.txt`} label=".txt" />
            </div>
            <label className="sr-only" htmlFor="ocr-out">
              Recognised text
            </label>
            <textarea id="ocr-out" className="min-h-72 flex-1 resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-fg outline-none" value={text} onChange={(e) => setText(e.target.value)} placeholder="Recognised text appears here. You can edit it before copying." />
            {lowCount > 0 && (
              <p className="border-t border-line px-4 py-2 text-xs text-warn">
                {lowCount} word{lowCount === 1 ? '' : 's'} with low confidence highlighted in yellow on the image: worth a quick check.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
