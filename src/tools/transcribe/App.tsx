import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import meta, { MODELS } from './meta';
import type { Chunk, TranscribeOutput } from './worker';
import { toCues, toSRT, toTXT, toVTT, clock } from './subtitles';
import { useModelWorker } from '../../lib/useModelWorker';
import { decodeTo16kMono } from '../../lib/audio';
import { ModelGate, ProgressBar } from '../../components/kit/ModelGate';
import { ModelPicker } from '../../components/kit/ModelPicker';
import { Alert, baseName, CopyButton, DownloadButton, DropZone, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconRefresh, IconStop } from '../../components/kit/icons';

type ModelKey = keyof typeof MODELS;

const LANGUAGES: [string, string][] = [
  ['', 'Detect automatically'],
  ['en', 'English'],
  ['es', 'Spanish'],
  ['fr', 'French'],
  ['de', 'German'],
  ['pt', 'Portuguese'],
  ['it', 'Italian'],
  ['nl', 'Dutch'],
  ['hi', 'Hindi'],
  ['ur', 'Urdu'],
  ['ar', 'Arabic'],
  ['zh', 'Chinese'],
  ['ja', 'Japanese'],
  ['ko', 'Korean'],
  ['ru', 'Russian'],
  ['uk', 'Ukrainian'],
  ['pl', 'Polish'],
  ['tr', 'Turkish'],
  ['vi', 'Vietnamese'],
  ['id', 'Indonesian'],
  ['sv', 'Swedish'],
];

export default function App() {
  const [modelKey, setModelKey] = useState<ModelKey>('base');
  return <Transcriber key={modelKey} modelKey={modelKey} onModel={setModelKey} />;
}

function Transcriber({ modelKey, onModel }: { modelKey: ModelKey; onModel: (k: ModelKey) => void }) {
  const model = MODELS[modelKey];
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const options = useMemo(() => ({ model: model.id }), [model.id]);
  const w = useModelWorker({ create, repos: [model.id], options });

  const [language, setLanguage] = useState('');
  const [task, setTask] = useState<'transcribe' | 'translate'>('transcribe');
  const [words, setWords] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [audio, setAudio] = useState<Float32Array | null>(null);
  const [duration, setDuration] = useState(0);
  const [decoding, setDecoding] = useState(false);
  const [queued, setQueued] = useState(false);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [isWords, setIsWords] = useState(true);
  const [step, setStep] = useState<{ done: number; total: number } | null>(null);
  const [finished, setFinished] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const elapsed = useElapsed(w.busy);

  const cues = useMemo(() => toCues(chunks, isWords), [chunks, isWords]);
  const vttUrl = useMemo(() => (cues.length ? URL.createObjectURL(new Blob([toVTT(cues)], { type: 'text/vtt' })) : null), [cues]);
  useEffect(() => () => void (vttUrl && URL.revokeObjectURL(vttUrl)), [vttUrl]);
  useEffect(() => () => void (mediaUrl && URL.revokeObjectURL(mediaUrl)), [mediaUrl]);

  const transcribe = useCallback(
    async (samples: Float32Array) => {
      setError(null);
      setChunks([]);
      setFinished(null);
      setStep({ done: 0, total: Math.max(1, Math.ceil(samples.length / (30 * 16000))) });
      setIsWords(words);
      try {
        const copy = samples.slice();
        const out = await w.run<TranscribeOutput>(
          { audio: copy, language: language || null, task, words },
          (p: { done: number; total: number; chunks: Chunk[] }) => {
            setStep({ done: p.done, total: p.total });
            setChunks(p.chunks);
          },
          [copy.buffer],
        );
        setChunks(out.chunks);
        setFinished(out.ms);
        if (!out.chunks.length) setError('No speech was found in this file.');
      } catch (e) {
        if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
      } finally {
        setStep(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w.run, language, task, words],
  );

  const onFile = useCallback(
    async (f: File) => {
      setError(null);
      setChunks([]);
      setFinished(null);
      setFile(f);
      setMediaUrl(URL.createObjectURL(f));
      setDecoding(true);
      try {
        const { audio: a, duration: d } = await decodeTo16kMono(f);
        setAudio(a);
        setDuration(d);
        setQueued(true);
      } catch {
        setError('Your browser could not decode the audio in this file. Try MP3, WAV, M4A or MP4.');
      } finally {
        setDecoding(false);
      }
    },
    [],
  );

  // Start as soon as both the audio and the model are ready (the model is never fetched without consent).
  useEffect(() => {
    if (!queued || !audio) return;
    let cancelled = false;
    (async () => {
      if (w.status === 'ready' || (await w.ensure().catch(() => false))) {
        if (cancelled) return;
        setQueued(false);
        void transcribe(audio);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, audio, w.status]);

  const reset = () => {
    setFile(null);
    setMediaUrl(null);
    setAudio(null);
    setChunks([]);
    setFinished(null);
    setQueued(false);
    setError(null);
  };

  const isVideo = file?.type.startsWith('video/') ?? false;
  const activeIdx = cues.findIndex((c) => now >= c.start && now < c.end);
  const name = file ? baseName(file.name) : 'transcript';
  const running = w.busy && step;

  return (
    <div className="space-y-4">
      <ModelGate
        models={[model]}
        gpu={meta.gpu}
        status={w.status}
        progress={w.progress}
        cached={w.cached}
        device={w.device}
        info={w.info}
        error={w.error}
        onLoad={() => void w.load().catch(() => {})}
        onCancel={w.cancelLoad}
        picker={
          <ModelPicker
            value={modelKey}
            onChange={(k) => onModel(k as ModelKey)}
            options={[
              { key: 'base', model: MODELS.base, blurb: 'More accurate, especially for accents and noisy audio.' },
              { key: 'tiny', model: MODELS.tiny, blurb: 'Half the size and about twice as fast.' },
            ]}
          />
        }
      />

      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <label className="block">
          <span className="label">Spoken language</span>
          <select className="field" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={!!running}>
            {LANGUAGES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Output</span>
          <select className="field" value={task} onChange={(e) => setTask(e.target.value as 'transcribe' | 'translate')} disabled={!!running}>
            <option value="transcribe">Original language</option>
            <option value="translate">Translate to English</option>
          </select>
        </label>
        <label className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm sm:mt-5">
          <input type="checkbox" className="size-4 accent-[var(--accent-fill)]" checked={words} onChange={(e) => setWords(e.target.checked)} disabled={!!running} />
          <span>
            <span className="font-medium">Word timestamps</span>
            <span className="block text-xs text-muted">Tighter subtitle timing</span>
          </span>
        </label>
      </div>

      {!file && <DropZone accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.webm,.ogg,.flac" label="Choose an audio or video file" onFile={onFile} hint="MP3, WAV, M4A, MP4, MOV, WebM…" />}

      {error && <Alert>{error}</Alert>}

      {file && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <p className="mr-auto min-w-0 truncate text-sm">
              <span className="font-semibold">{file.name}</span>
              {duration > 0 && <span className="text-faint"> · {clock(duration)}</span>}
            </p>
            {audio && !running && w.status === 'ready' && chunks.length > 0 && (
              <button type="button" className="btn-quiet" onClick={() => void transcribe(audio)}>
                <IconRefresh /> Run again
              </button>
            )}
            <button type="button" className="btn-quiet" onClick={reset} disabled={!!running}>
              New file
            </button>
          </div>

          <div className="grid gap-0 lg:grid-cols-[1fr_1.1fr]">
            <div className="border-b border-line p-3 lg:border-r lg:border-b-0">
              {mediaUrl &&
                (isVideo ? (
                  <video ref={(el) => void (mediaRef.current = el)} src={mediaUrl} controls className="w-full rounded-lg bg-black" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}>
                    {vttUrl && <track kind="subtitles" src={vttUrl} srcLang={language || 'en'} label="Transcript" default />}
                  </video>
                ) : (
                  <audio ref={(el) => void (mediaRef.current = el)} src={mediaUrl} controls className="w-full" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />
                ))}
              <div className="mt-3 space-y-2 text-sm" aria-live="polite">
                {decoding && <p className="text-muted">Decoding audio on your device…</p>}
                {queued && !decoding && w.status !== 'ready' && w.status !== 'loading' && <p className="text-muted">Download the model above to start transcribing.</p>}
                {w.status === 'loading' && <p className="text-muted">Preparing the model…</p>}
                {running && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">
                        Transcribing part {Math.min(step.done + 1, step.total)} of {step.total} · {fmtSeconds(elapsed)}
                      </span>
                      <button type="button" className="btn-quiet min-h-8 py-1" onClick={w.cancelRun}>
                        <IconStop width={16} height={16} /> Stop
                      </button>
                    </div>
                    <ProgressBar value={step.total ? step.done / step.total : null} label="Transcription progress" />
                  </>
                )}
                {finished != null && (
                  <p className="font-mono text-xs text-faint tabular-nums">
                    {cues.length} lines · {w.device === 'webgpu' ? 'GPU' : 'CPU'} · {fmtSeconds(finished / 1000)}
                    {duration ? ` · ${(duration / (finished / 1000)).toFixed(1)}× real time` : ''} · <span className="text-ok">nothing uploaded</span>
                  </p>
                )}
              </div>
              {cues.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <DownloadButton data={() => toSRT(cues)} filename={`${name}.srt`} label="SRT" type="application/x-subrip" />
                  <DownloadButton data={() => toVTT(cues)} filename={`${name}.vtt`} label="VTT" type="text/vtt" />
                  <DownloadButton data={() => toTXT(chunks)} filename={`${name}.txt`} label="TXT" />
                  <CopyButton text={() => toTXT(chunks)} label="Copy text" />
                </div>
              )}
            </div>
            <ol className="max-h-[480px] min-h-40 overflow-y-auto p-2" aria-label="Transcript">
              {cues.length === 0 && <li className="p-3 text-sm text-faint">The transcript appears here as it is written.</li>}
              {cues.map((c, i) => (
                <li key={`${c.start}-${i}`}>
                  <button
                    type="button"
                    className={`flex w-full gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-surface-2 ${i === activeIdx ? 'bg-surface-2 text-fg' : 'text-muted'}`}
                    onClick={() => {
                      const m = mediaRef.current;
                      if (m) {
                        m.currentTime = c.start;
                        void m.play();
                      }
                    }}
                  >
                    <span className="w-12 shrink-0 pt-px font-mono text-xs text-accent tabular-nums">{clock(c.start)}</span>
                    <span>{c.text}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
