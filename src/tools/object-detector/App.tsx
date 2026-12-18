import { useCallback, useEffect, useRef, useState } from 'react';
import type { Detection, ObjectDetector } from '@mediapipe/tasks-vision';
import { createObjectDetector } from '../../lib/mediapipe';
import { CameraStart, useCamera } from '../../components/kit/Camera';
import { Alert, downloadBlob, DropZone } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconStop } from '../../components/kit/icons';

const PALETTE = ['#ff7a3d', '#5fd6e2', '#f3d466', '#b0e37c', '#ff9bb6', '#a9b9ff', '#74e2b5'];
const colorFor = (label: string) => PALETTE[[...label].reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length];

function drawBoxes(ctx: CanvasRenderingContext2D, dets: Detection[], mirror: boolean) {
  const W = ctx.canvas.width;
  const lw = Math.max(2, W / 400);
  const fs = Math.max(13, Math.round(W / 55));
  ctx.lineWidth = lw;
  ctx.font = `700 ${fs}px "Inter Variable", system-ui, sans-serif`;
  for (const d of dets) {
    const b = d.boundingBox!;
    const c = d.categories[0];
    const x = mirror ? W - b.originX - b.width : b.originX;
    const col = colorFor(c.categoryName);
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.roundRect(x, b.originY, b.width, b.height, lw * 3);
    ctx.stroke();
    const text = `${c.categoryName} ${Math.round(c.score * 100)}%`;
    const tw = ctx.measureText(text).width + fs * 0.8;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x, Math.max(0, b.originY - fs * 1.5), tw, fs * 1.45, fs * 0.5);
    ctx.fill();
    ctx.fillStyle = '#1f0d03';
    ctx.fillText(text, x + fs * 0.4, Math.max(0, b.originY - fs * 1.5) + fs * 1.05);
  }
}

function counts(dets: Detection[]) {
  const m = new Map<string, number>();
  for (const d of dets) m.set(d.categories[0].categoryName, (m.get(d.categories[0].categoryName) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export default function App() {
  const cam = useCamera();
  const [det, setDet] = useState<{ video: ObjectDetector | null; image: ObjectDetector | null }>({ video: null, image: null });
  const [loading, setLoading] = useState(false);
  const [threshold, setThreshold] = useState(0.45);
  const [found, setFound] = useState<[string, number][]>([]);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [fps, setFps] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const thr = useRef(threshold);
  thr.current = threshold;

  const get = useCallback(
    async (mode: 'video' | 'image') => {
      if (det[mode]) return det[mode]!;
      setLoading(true);
      try {
        const d = await createObjectDetector(mode === 'video' ? 'VIDEO' : 'IMAGE', 0.2);
        setDet((p) => ({ ...p, [mode]: d }));
        return d;
      } finally {
        setLoading(false);
      }
    },
    [det],
  );

  useEffect(() => () => (det.video?.close(), det.image?.close()), [det]);

  // Photo mode
  useEffect(() => {
    if (!photo || !det.image || !canvasRef.current) return;
    const c = canvasRef.current;
    c.width = photo.width;
    c.height = photo.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(photo, 0, 0);
    const dets = det.image.detect(photo).detections.filter((d) => d.categories[0].score >= threshold);
    drawBoxes(ctx, dets, false);
    setFound(counts(dets));
  }, [photo, det.image, threshold]);

  // Camera mode
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const d = det.video;
    if (!cam.stream || !d || !video || !canvas) return;
    video.srcObject = cam.stream;
    let alive = true;
    let handle = 0;
    let frames = 0;
    let last = performance.now();
    let lastCount = 0;
    const ctx = canvas.getContext('2d')!;
    const mirror = cam.facing === 'user';
    const loop = () => {
      if (!alive) return;
      if (video.videoWidth) {
        if (canvas.width !== video.videoWidth) (canvas.width = video.videoWidth), (canvas.height = video.videoHeight);
        const now = performance.now();
        const dets = d.detectForVideo(video, now).detections.filter((x) => x.categories[0].score >= thr.current);
        ctx.save();
        if (mirror) ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
        ctx.drawImage(video, 0, 0);
        ctx.restore();
        drawBoxes(ctx, dets, mirror);
        frames++;
        if (now - last > 1000) {
          setFps(Math.round((frames * 1000) / (now - last)));
          frames = 0;
          last = now;
        }
        if (now - lastCount > 400) {
          setFound(counts(dets));
          lastCount = now;
        }
      }
      handle = 'requestVideoFrameCallback' in video ? (video as any).requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
    };
    video.play().then(loop).catch((e) => setError(e.message));
    return () => {
      alive = false;
      cancelAnimationFrame(handle);
      if ('cancelVideoFrameCallback' in video) (video as any).cancelVideoFrameCallback(handle);
    };
  }, [cam.stream, det.video, cam.facing]);

  const startCamera = async () => {
    setError(null);
    try {
      await get('video');
      setPhoto(null);
      await cam.start('environment');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onFile = async (f: File) => {
    setError(null);
    try {
      await get('image');
      cam.stop();
      setPhoto(await createImageBitmap(f));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const active = !!cam.stream || !!photo;

  return (
    <div className="space-y-4">
      {!active && (
        <div className="grid gap-4 lg:grid-cols-2">
          <CameraStart onStart={() => void startCamera()} starting={cam.starting || loading} error={cam.error} label={loading ? 'Loading the model…' : 'Use the camera'} />
          <DropZone accept="image/*" label="Or choose a photo" onFile={(f) => void onFile(f)} hint="Street scenes, rooms and desks are fun." />
        </div>
      )}
      {error && <Alert>{error}</Alert>}
      {active && (
        <div className="card overflow-hidden">
          <div className="relative grid place-items-center bg-surface-2">
            <video ref={videoRef} playsInline muted className="hidden" />
            <canvas ref={canvasRef} className="pop-in block max-h-[70vh] w-full object-contain" role="img" aria-label={`Detected: ${found.map(([k, n]) => `${n} ${k}`).join(', ') || 'nothing yet'}`} />
            {cam.stream && <span className="absolute top-3 left-3 rounded-full bg-surface/90 px-2.5 py-1 font-mono text-xs text-muted">{fps} fps · live</span>}
          </div>
          <div className="grid gap-3 border-t border-line p-4 md:grid-cols-[1fr_auto] md:items-center">
            <div className="flex min-h-9 flex-wrap gap-1.5" aria-live="polite">
              {found.length ? (
                found.map(([k, n]) => (
                  <span key={k} className="chip text-sm text-fg" style={{ borderColor: colorFor(k) }}>
                    <span className="size-2 rounded-full" style={{ background: colorFor(k) }} aria-hidden /> {n} × {k}
                  </span>
                ))
              ) : (
                <span className="text-sm text-faint">Nothing above the threshold yet.</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-muted">
                Min. confidence
                <input type="range" min={0.2} max={0.9} step={0.05} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="h-11 w-28 accent-[var(--accent-fill)]" />
                <span className="w-9 font-mono text-xs tabular-nums">{Math.round(threshold * 100)}%</span>
              </label>
              {cam.stream ? (
                <>
                  <button type="button" className="btn-quiet" onClick={cam.flip}>
                    <IconRefresh width={16} height={16} /> Flip
                  </button>
                  <button type="button" className="btn-quiet" onClick={cam.stop}>
                    <IconStop width={16} height={16} /> Stop
                  </button>
                </>
              ) : (
                <button type="button" className="btn-quiet" onClick={() => setPhoto(null)}>
                  <IconRefresh width={16} height={16} /> New
                </button>
              )}
              <button type="button" className="btn-primary" onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, 'detections.png'), 'image/png')}>
                <IconDownload /> Snapshot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
