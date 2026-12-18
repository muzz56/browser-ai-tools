import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import meta, { MODEL } from './meta';
import { useModelWorker } from '../../lib/useModelWorker';
import { ModelGate } from '../../components/kit/ModelGate';
import { Alert, downloadBlob, fmtSeconds, useElapsed } from '../../components/kit/io';
import { IconDownload, IconStop } from '../../components/kit/icons';
import { encodeWav, joinClips } from '../../lib/audio';

const VOICES: [string, string][] = [
  ['af_heart', 'Heart · US'],
  ['af_bella', 'Bella · US'],
  ['af_nicole', 'Nicole · US, soft'],
  ['af_sarah', 'Sarah · US'],
  ['af_kore', 'Kore · US'],
  ['af_aoede', 'Aoede · US'],
  ['am_michael', 'Michael · US'],
  ['am_fenrir', 'Fenrir · US'],
  ['am_puck', 'Puck · US'],
  ['am_echo', 'Echo · US'],
  ['bf_emma', 'Emma · UK'],
  ['bf_isabella', 'Isabella · UK'],
  ['bm_george', 'George · UK'],
  ['bm_fable', 'Fable · UK'],
  ['bm_lewis', 'Lewis · UK'],
];
const CAST = ['af_heart', 'am_michael', 'bf_emma', 'bm_george', 'af_bella', 'am_puck'];

const SAMPLE = `Maya: Did you know this whole conversation is being spoken by your own computer?
Leo: Really? Nothing gets sent to a server?
Maya: Nothing. The voice model downloaded once, and now it runs right here in the browser.
Leo: Then let's record the podcast intro this way.`;

const SR = 24000;
const SPEAKER = /^\s*([\p{L}][\p{L}\p{N} .'-]{0,23}):\s+(.+)$/u;

/** Dialogue mode when at least two lines start with "Name:". */
function parse(text: string) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const tagged = lines.map((l) => l.match(SPEAKER));
  const speakers = [...new Set(tagged.filter(Boolean).map((m) => m![1].trim()))];
  if (tagged.filter(Boolean).length < 2 || speakers.length < 2) return { dialogue: false as const, speakers: [] as string[], lines: [{ speaker: '', text: text.trim() }] };
  let last = speakers[0];
  return {
    dialogue: true as const,
    speakers,
    lines: lines.map((l, i) => {
      const m = tagged[i];
      if (m) last = m[1].trim();
      return { speaker: last, text: m ? m[2] : l };
    }),
  };
}

export default function App() {
  const create = useCallback(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), []);
  const w = useModelWorker({ create, repos: [MODEL.id], device: 'wasm' });
  const [text, setText] = useState('');
  const [voice, setVoice] = useState('af_heart');
  const [cast, setCast] = useState<Record<string, string>>({});
  const [speed, setSpeed] = useState(1);
  const [live, setLive] = useState(true);
  const [clips, setClips] = useState<{ segment: number; text: string; audio: Float32Array }[]>([]);
  const [result, setResult] = useState<{ url: string; blob: Blob; seconds: number; ms: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const elapsed = useElapsed(w.busy);
  const ctxRef = useRef<AudioContext | null>(null);
  const playHead = useRef(0);
  const parsed = useMemo(() => parse(text), [text]);
  const voiceFor = (speaker: string) => cast[speaker] ?? CAST[parsed.speakers.indexOf(speaker) % CAST.length];

  useEffect(() => () => void ctxRef.current?.close(), []);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const stopPlayback = () => {
    void ctxRef.current?.close();
    ctxRef.current = null;
  };

  const speak = async () => {
    if (!text.trim()) return;
    setError(null);
    setResult(null);
    setClips([]);
    stopPlayback();
    if (live) {
      ctxRef.current = new AudioContext({ sampleRate: SR });
      playHead.current = ctxRef.current.currentTime + 0.1;
    }
    try {
      if (!(await w.ensure())) return;
      const segments = parsed.lines.map((l) => ({ text: l.text, voice: parsed.dialogue ? voiceFor(l.speaker) : voice }));
      const got: { segment: number; text: string; audio: Float32Array }[] = [];
      const r = await w.run<{ ms: number }>({ segments, speed }, (p: { segment: number; text: string; audio: Float32Array }) => {
        const prev = got.at(-1);
        got.push(p);
        setClips([...got]);
        const ctx = ctxRef.current;
        if (ctx) {
          const buf = ctx.createBuffer(1, p.audio.length, SR);
          buf.copyToChannel(p.audio as Float32Array<ArrayBuffer>, 0);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          const gap = prev ? (prev.segment !== p.segment ? 0.35 : 0.12) : 0;
          playHead.current = Math.max(playHead.current + gap, ctx.currentTime + 0.05);
          src.start(playHead.current);
          playHead.current += buf.duration;
        }
      });
      const gaps = got.map((c, i) => (got[i + 1] ? (got[i + 1].segment !== c.segment ? 0.35 : 0.12) : 0));
      const all = joinClips(got.map((c) => c.audio), SR, gaps);
      const blob = encodeWav(all, SR);
      setResult({ url: URL.createObjectURL(blob), blob, seconds: all.length / SR, ms: r.ms });
    } catch (e) {
      if ((e as Error).name !== 'CancelledError') setError((e as Error).message);
    }
  };

  const chars = text.trim().length;
  return (
    <div className="space-y-4">
      <ModelGate models={[MODEL]} gpu={meta.gpu} status={w.status} progress={w.progress} cached={w.cached} device={w.device} info={w.info} error={w.error} onLoad={() => void w.load().catch(() => {})} onCancel={w.cancelLoad} />
      <div className="card space-y-4 p-4 sm:p-5">
        <div>
          <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
            <label htmlFor="tts-text" className="label">
              Text {parsed.dialogue && <span className="ml-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">Dialogue · {parsed.speakers.length} speakers</span>}
            </label>
            <button type="button" className="btn-quiet min-h-11 text-sm sm:min-h-0" onClick={() => setText(SAMPLE)}>
              Try a dialogue
            </button>
          </div>
          <textarea
            id="tts-text"
            className="field min-h-40 resize-y leading-relaxed"
            rows={6}
            placeholder={'Type anything to hear it spoken.\n\nFor a dialogue, start lines with a name:\nAva: Hello!\nSam: Hi there.'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && void speak()}
          />
          <p className="mt-1 text-xs text-faint tabular-nums">{chars.toLocaleString()} characters</p>
        </div>

        {parsed.dialogue ? (
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="label mb-1.5">Cast</legend>
            {parsed.speakers.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <span className="w-24 truncate font-medium">{s}</span>
                <select className="field min-w-0 flex-1" value={voiceFor(s)} onChange={(e) => setCast((c) => ({ ...c, [s]: e.target.value }))}>
                  {VOICES.map(([id, l]) => (
                    <option key={id} value={id}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        ) : (
          <label className="block">
            <span className="label mb-1.5 block">Voice</span>
            <select className="field" value={voice} onChange={(e) => setVoice(e.target.value)}>
              {VOICES.map(([id, l]) => (
                <option key={id} value={id}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex min-w-48 flex-1 items-center gap-3 text-sm">
            <span className="label">Speed</span>
            <input type="range" min={0.6} max={1.6} step={0.05} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="flex-1 accent-[var(--accent-fill)]" />
            <span className="w-10 font-mono text-xs tabular-nums">{speed.toFixed(2)}×</span>
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} className="size-4 accent-[var(--accent-fill)]" />
            Play while generating
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {w.busy ? (
            <button type="button" className="btn-ghost" onClick={() => (w.cancelRun(), stopPlayback())}>
              <IconStop /> Stop · {fmtSeconds(elapsed)}
            </button>
          ) : (
            <button type="button" className="btn-primary" disabled={!chars || w.status === 'loading'} onClick={() => void speak()}>
              Speak
            </button>
          )}
          {w.busy && <span className="text-sm text-muted" aria-live="polite">{clips.length ? `${clips.length} sentence${clips.length === 1 ? '' : 's'} ready…` : 'Warming up the voice…'}</span>}
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      {result && (
        <div className="card pop-in space-y-3 p-4 sm:p-5">
          <audio controls src={result.url} className="w-full" aria-label="Generated speech" />
          <div className="flex flex-wrap items-center gap-3">
            <p className="mr-auto font-mono text-xs text-muted tabular-nums">
              {fmtSeconds(result.seconds)} of audio in {(result.ms / 1000).toFixed(1)} s · {(result.seconds / (result.ms / 1000)).toFixed(1)}× real time
            </p>
            <button type="button" className="btn-primary" onClick={() => downloadBlob(result.blob, 'speech.wav')}>
              <IconDownload /> Download WAV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
