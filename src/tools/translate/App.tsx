import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import meta, { OPUS } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Alert, CopyButton, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconStop } from '../../components/kit/icons';

const LANGS: [string, string][] = [
  ['en', 'English'], ['ar', 'Arabic'], ['zh', 'Chinese'], ['cs', 'Czech'], ['da', 'Danish'], ['nl', 'Dutch'], ['fi', 'Finnish'], ['fr', 'French'],
  ['de', 'German'], ['hi', 'Hindi'], ['hu', 'Hungarian'], ['id', 'Indonesian'], ['it', 'Italian'], ['ja', 'Japanese'], ['ko', 'Korean'], ['pl', 'Polish'],
  ['ro', 'Romanian'], ['ru', 'Russian'], ['es', 'Spanish'], ['sv', 'Swedish'], ['th', 'Thai'], ['tr', 'Turkish'], ['uk', 'Ukrainian'], ['vi', 'Vietnamese'],
];
const NAME = Object.fromEntries(LANGS);

// Opus-MT pairs with browser (ONNX) builds by Xenova.
const PAIRS = new Set(
  'ar-en cs-en da-de da-en de-en de-es de-fr en-ar en-cs en-da en-de en-es en-fi en-fr en-hi en-hu en-id en-it en-jap en-nl en-ro en-ru en-sv en-uk en-vi en-zh es-de es-en es-fr es-it es-ru fi-de fi-en fr-de fr-en fr-es fr-ro fr-ru hi-en hu-en id-en it-en it-es it-fr ja-en ko-en nl-en nl-fr pl-en ro-fr ru-en ru-es ru-fr ru-uk sv-en th-en tr-en uk-en uk-ru vi-en zh-en'.split(' '),
);
const opusCode = (from: string, to: string) => `${from}-${to === 'ja' ? 'jap' : to}`;
/** Direct model if one exists, otherwise through English; null if impossible. */
function opusRoute(from: string, to: string): string[] | null {
  if (from === to) return [];
  if (PAIRS.has(opusCode(from, to))) return [`Xenova/opus-mt-${opusCode(from, to)}`];
  if (from !== 'en' && to !== 'en' && PAIRS.has(opusCode(from, 'en')) && PAIRS.has(opusCode('en', to))) return [`Xenova/opus-mt-${opusCode(from, 'en')}`, `Xenova/opus-mt-${opusCode('en', to)}`];
  return null;
}

declare global {
  // Chrome built-in AI (Chrome 138+).
  // eslint-disable-next-line no-var
  var Translator: any, LanguageDetector: any;
}
const hasChrome = () => typeof self !== 'undefined' && 'Translator' in self;
/** Some embedded Chromium builds expose the API but never answer: give up after a few seconds. */
const within = <T,>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

const SAMPLE = `Your files never leave this device. The model runs inside your browser, so nothing you type is uploaded, logged or used for training.

It works offline once it has been downloaded.`;

/** Opus-MT engine for one route; remounted (new worker) when the route changes. */
function OpusEngine({ route, text, onDone, go }: { route: string[]; text: string; onDone: (t: string, ms: number) => void; go: number }) {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const options = useMemo(() => ({ models: route }), [route]);
  const w = useModelWorker({ create, repos: route, options });
  const [out, setOut] = useState('');
  const [error, setError] = useState<string | null>(null);
  const elapsed = useElapsed(w.busy);
  const models = route.map((id) => ({ ...OPUS, id, name: `Opus-MT ${id.split('opus-mt-')[1]}`, licenseUrl: `https://huggingface.co/Helsinki-NLP/${id.split('/')[1]}` }));

  const pending = useRef(0);
  const doRun = async () => {
    setError(null);
    pending.current = 0;
    try {
      if (!(await w.ensure())) return void (pending.current = 1);
      const r = await w.run<{ text: string; ms: number }>({ paragraphs: text.split('\n') }, (p: { text: string }) => setOut(p.text));
      setOut(r.text);
      onDone(r.text, r.ms);
    } catch (e) {
      if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
    }
  };

  useEffect(() => {
    if (!go) return;
    void doRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);

  // The user pressed Translate before downloading: carry on once the model is ready.
  useEffect(() => {
    if (w.status === 'ready' && pending.current && !w.busy) void doRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.status]);

  return (
    <>
      <ModelGate models={models} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      {error && <Alert>{error}</Alert>}
      {w.busy && (
        <div className="flex items-center gap-3 text-sm text-muted" aria-live="polite">
          <button type="button" className="btn-ghost" onClick={w.cancelRun}>
            <IconStop /> Stop · {fmtSeconds(elapsed)}
          </button>
          {out ? 'Translating…' : 'Warming up…'}
        </div>
      )}
      {w.busy && out && <p className="card whitespace-pre-wrap p-4 leading-relaxed text-muted">{out}</p>}
    </>
  );
}

export default function App() {
  const [text, setText] = useState('');
  const [from, setFrom] = useState('auto');
  const [to, setTo] = useState('fr');
  const [detected, setDetected] = useState<string | null>(null);
  const [chrome, setChrome] = useState<boolean | null>(null);
  const [engine, setEngine] = useState<'chrome' | 'opus' | null>(null);
  const [result, setResult] = useState<{ text: string; ms: number; engine: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [go, setGo] = useState(0);
  const detectTimer = useRef<number>(0);

  useEffect(() => setChrome(hasChrome()), []);

  // Detect the source language as the user types (Chrome only), or guess English otherwise.
  useEffect(() => {
    if (from !== 'auto' || !text.trim()) return setDetected(null);
    clearTimeout(detectTimer.current);
    detectTimer.current = window.setTimeout(async () => {
      if (!('LanguageDetector' in self)) return setDetected(null);
      try {
        if ((await within(LanguageDetector.availability(), 3000, 'unavailable')) === 'unavailable') return setDetected(null);
        const d = await LanguageDetector.create();
        const [top] = await d.detect(text.slice(0, 2000));
        const code = top?.detectedLanguage?.split('-')[0];
        setDetected(code && NAME[code] ? code : null);
      } catch {
        setDetected(null);
      }
    }, 350);
  }, [text, from]);

  const source = from === 'auto' ? detected ?? 'en' : from;
  const route = useMemo(() => opusRoute(source, to), [source, to]);

  const translate = async () => {
    if (!text.trim()) return;
    setError(null);
    setResult(null);
    if (source === to) return setError('The text is already in that language. Pick a different target.');
    if (chrome) {
      setBusy(true);
      try {
        const avail = await within(Translator.availability({ sourceLanguage: source, targetLanguage: to }), 4000, 'timeout');
        if (avail === 'timeout') setChrome(false);
        else if (avail !== 'unavailable') {
          setEngine('chrome');
          const t0 = performance.now();
          const tr = await Translator.create({
            sourceLanguage: source,
            targetLanguage: to,
            monitor: (m: EventTarget) => m.addEventListener('downloadprogress', (e: any) => setProgress(e.loaded)),
          });
          setProgress(null);
          const paras = text.split('\n');
          const out: string[] = [];
          for (const p of paras) out.push(p.trim() ? await tr.translate(p) : p);
          setResult({ text: out.join('\n'), ms: performance.now() - t0, engine: "Your browser's on-device translator" });
          setBusy(false);
          tr.destroy?.();
          return;
        }
      } catch (e) {
        console.warn('[hearthbench] Built-in translator failed, using Opus-MT', e);
        setChrome(false);
      } finally {
        setBusy(false);
        setProgress(null);
      }
    }
    if (!route) return setError(`There is no open model for ${NAME[source]} → ${NAME[to]} yet. Try translating into English first.`);
    setEngine('opus');
    setGo((g) => g + 1);
  };

  const swap = () => {
    if (from === 'auto' && !detected) return;
    setFrom(to);
    setTo(source);
    if (result) setText(result.text), setResult(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`chip ${chrome ? 'text-ok' : ''}`}>{chrome == null ? 'Checking your browser…' : chrome ? "Using your browser's on-device translator" : 'Open Opus-MT models, downloaded per language pair'}</span>
      </div>
      <div className="card space-y-4 p-4 sm:p-5">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <label className="block">
            <span className="label mb-1.5 block">From</span>
            <select className="field" value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="auto">{detected ? `Detected: ${NAME[detected]}` : 'Detect language'}</option>
              {LANGS.map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn-ghost justify-self-center" onClick={swap} aria-label="Swap languages">
            ⇄
          </button>
          <label className="block">
            <span className="label mb-1.5 block">To</span>
            <select className="field" value={to} onChange={(e) => setTo(e.target.value)}>
              {LANGS.map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <div className="mb-1.5 flex items-end justify-between gap-2">
            <label htmlFor="tr-text" className="label">
              Text
            </label>
            <button type="button" className="btn-quiet min-h-11 text-sm sm:min-h-0" onClick={() => setText(SAMPLE)}>
              Try a sample
            </button>
          </div>
          <textarea id="tr-text" className="field min-h-36 resize-y leading-relaxed" rows={6} placeholder="Paste or type text to translate." value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && void translate()} />
          {from === 'auto' && !detected && text.trim() && chrome === false && <p className="mt-1 text-xs text-faint">Automatic detection isn't available in this browser, so English is assumed. Pick the language above if it is something else.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" disabled={!text.trim() || busy} onClick={() => void translate()}>
            {busy ? (progress != null ? `Getting the language pack… ${Math.round(progress * 100)}%` : 'Translating…') : `Translate to ${NAME[to]}`}
          </button>
          {!chrome && route && route.length === 2 && <span className="text-xs text-faint">Via English (two models)</span>}
        </div>
      </div>

      {engine === 'opus' && route && route.length > 0 && <OpusEngine key={route.join('|')} route={route} text={text} go={go} onDone={(t, ms) => setResult({ text: t, ms, engine: 'Opus-MT' })} />}
      {error && <Alert>{error}</Alert>}

      {result && (
        <div className="card pop-in space-y-3 p-4 sm:p-5">
          <p className="label">{NAME[to]}</p>
          <p className="whitespace-pre-wrap text-lg leading-relaxed" lang={to}>
            {result.text}
          </p>
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <p className="mr-auto font-mono text-xs text-muted">
              {result.engine} · {(result.ms / 1000).toFixed(1)} s
            </p>
            <button type="button" className="btn-ghost" onClick={swap}>
              Translate back
            </button>
            <CopyButton text={result.text} className="btn-primary" />
          </div>
        </div>
      )}
    </div>
  );
}
