import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { openCamera } from '../../lib/mediapipe';
import { IconShield, IconWarn } from './icons';

/** Camera stream with start/stop/flip, stopped automatically on unmount and when the tab is hidden. */
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const start = useCallback(
    async (face = facing) => {
      setError(null);
      setStarting(true);
      try {
        stop();
        const s = await openCamera(face);
        streamRef.current = s;
        setStream(s);
        setFacing(face);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setStarting(false);
      }
    },
    [facing, stop],
  );

  useEffect(() => {
    const onHide = () => document.hidden && stop();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stop]);

  return { stream, start, stop, error, starting, facing, flip: () => void start(facing === 'user' ? 'environment' : 'user') };
}

/** The friendly "turn on your camera" card shown before the stream starts. */
export function CameraStart({ onStart, starting, error, label = 'Turn on camera', children }: { onStart: () => void; starting: boolean; error: string | null; label?: string; children?: ReactNode }) {
  return (
    <div className="card grid place-items-center gap-4 px-6 py-12 text-center">
      <svg width="96" height="72" viewBox="0 0 96 72" fill="none" aria-hidden="true" className="text-cat">
        <rect x="8" y="16" width="64" height="44" rx="12" fill="currentColor" opacity=".18" />
        <rect x="8" y="16" width="64" height="44" rx="12" stroke="currentColor" strokeWidth="3" />
        <path d="M72 30l16-9v30l-16-9z" fill="currentColor" opacity=".35" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="40" cy="38" r="11" stroke="currentColor" strokeWidth="3" />
        <circle cx="40" cy="38" r="4" fill="currentColor" />
      </svg>
      <div>
        <p className="font-display text-xl font-bold">Your camera stays on this device</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">Video frames are processed inside this tab and are never recorded or sent anywhere unless you save a file yourself.</p>
      </div>
      <button type="button" className="btn-primary h-12 px-6" onClick={onStart} disabled={starting}>
        {starting ? 'Starting camera…' : label}
      </button>
      {children}
      {error && (
        <p className="flex max-w-md items-start gap-2 rounded-xl border border-warn/30 bg-warn-soft p-3 text-left text-sm" role="alert">
          <IconWarn width={18} className="mt-0.5 shrink-0 text-warn" /> {error}
        </p>
      )}
      <p className="inline-flex items-center gap-1.5 text-xs text-faint">
        <IconShield width={14} className="text-ok" /> Models are a few MB and load from this site.
      </p>
    </div>
  );
}

/** Pick a recording format the browser supports. */
export function recorderType() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of ['video/webm;codecs=vp9', 'video/webm', 'video/mp4']) if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}
