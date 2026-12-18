import { useEffect, useRef, useState } from 'react';
import type { ImageSegmenter } from '@mediapipe/tasks-vision';
import { createSegmenter } from '../../lib/mediapipe';
import { CameraStart, recorderType, useCamera } from '../../components/kit/Camera';
import { Alert, downloadBlob } from '../../components/kit/io';
import { IconDownload, IconRefresh, IconStop } from '../../components/kit/icons';

type Mode = 'blur' | 'color' | 'image' | 'clear';
const COLORS = ['#ff7a3d', '#1d1915', '#f4ede5', '#3a7d5c', '#2f5bd3'];
const M = 256;

export default function App() {
  const cam = useCamera();
  const [seg, setSeg] = useState<ImageSegmenter | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>('blur');
  const [color, setColor] = useState(COLORS[0]);
  const [bgImage, setBgImage] = useState<ImageBitmap | null>(null);
  const [fps, setFps] = useState(0);
  const [recording, setRecording] = useState<MediaRecorder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const opts = useRef({ mode, color, bgImage });
  opts.current = { mode, color, bgImage };

  const start = async () => {
    setError(null);
    if (!seg) {
      setLoading(true);
      try {
        setSeg(await createSegmenter());
      } catch (e) {
        setError(`The segmentation model couldn't start: ${(e as Error).message}`);
        setLoading(false);
        return;
      }
      setLoading(false);
    }
    await cam.start();
  };

  useEffect(() => () => seg?.close(), [seg]);

  // Frame loop: segment → compose. Runs only while the camera is on.
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!cam.stream || !seg || !video || !canvas) return;
    video.srcObject = cam.stream;
    let alive = true;
    let handle = 0;
    const ctx = canvas.getContext('2d')!;
    const maskCanvas = new OffscreenCanvas(M, M);
    const mctx = maskCanvas.getContext('2d')!;
    const maskData = new ImageData(M, M);
    const prev = new Float32Array(M * M);
    const small = new OffscreenCanvas(64, 36);
    const sctx = small.getContext('2d')!;
    const person = new OffscreenCanvas(16, 16);
    const pctx = person.getContext('2d')!;
    let frames = 0;
    let lastFps = performance.now();

    const draw = () => {
      if (!alive) return;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (vw && vh) {
        if (canvas.width !== vw) (canvas.width = vw), (canvas.height = vh), (person.width = vw), (person.height = vh), (small.width = Math.round(vw / 16)), (small.height = Math.round(vh / 16));
        seg.segmentForVideo(video, performance.now(), (res) => {
          const m = res.confidenceMasks?.[0];
          if (!m) return;
          const f = m.getAsFloat32Array();
          // Light temporal smoothing keeps edges from flickering.
          for (let i = 0, j = 3; i < f.length; i++, j += 4) {
            const v = prev[i] * 0.35 + f[i] * 0.65;
            prev[i] = v;
            maskData.data[j] = v * 255;
          }
        });
        mctx.putImageData(maskData, 0, 0);
        const o = opts.current;
        // Person layer: the frame, keeping only where the mask says "person".
        pctx.globalCompositeOperation = 'source-over';
        pctx.clearRect(0, 0, vw, vh);
        pctx.drawImage(maskCanvas, 0, 0, vw, vh);
        pctx.globalCompositeOperation = 'source-in';
        pctx.drawImage(video, 0, 0, vw, vh);
        // Background layer.
        ctx.clearRect(0, 0, vw, vh);
        if (o.mode === 'blur') {
          // Cheap, strong blur: shrink 16× and scale back up with smoothing.
          sctx.drawImage(video, 0, 0, small.width, small.height);
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(small, 0, 0, vw, vh);
        } else if (o.mode === 'color') {
          ctx.fillStyle = o.color;
          ctx.fillRect(0, 0, vw, vh);
        } else if (o.mode === 'image' && o.bgImage) {
          const s = Math.max(vw / o.bgImage.width, vh / o.bgImage.height);
          const w = o.bgImage.width * s;
          const h = o.bgImage.height * s;
          ctx.drawImage(o.bgImage, (vw - w) / 2, (vh - h) / 2, w, h);
        }
        ctx.drawImage(person, 0, 0);
        frames++;
        const now = performance.now();
        if (now - lastFps > 1000) {
          setFps(Math.round((frames * 1000) / (now - lastFps)));
          frames = 0;
          lastFps = now;
        }
      }
      handle = 'requestVideoFrameCallback' in video ? (video as any).requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    };
    video.play().then(draw).catch((e) => setError(e.message));
    return () => {
      alive = false;
      if ('cancelVideoFrameCallback' in video) (video as any).cancelVideoFrameCallback(handle);
      cancelAnimationFrame(handle);
    };
  }, [cam.stream, seg]);

  const snapshot = () => canvasRef.current?.toBlob((b) => b && downloadBlob(b, 'hearthbench-camera.png'), 'image/png');

  const toggleRecord = () => {
    if (recording) return recording.stop();
    const type = recorderType();
    if (!type || !canvasRef.current) return;
    const rec = new MediaRecorder(canvasRef.current.captureStream(30), { mimeType: type, videoBitsPerSecond: 5_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      setRecording(null);
      downloadBlob(new Blob(chunks, { type }), `hearthbench-camera.${type.includes('mp4') ? 'mp4' : 'webm'}`);
    };
    rec.start(500);
    setRecording(rec);
  };

  if (!cam.stream)
    return (
      <div className="space-y-4">
        <CameraStart onStart={() => void start()} starting={cam.starting || loading} error={cam.error ?? error} label={loading ? 'Loading the model…' : 'Turn on camera'} />
      </div>
    );

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="card overflow-hidden">
        <div className="checker relative grid place-items-center">
          <video ref={videoRef} playsInline muted className="hidden" />
          <canvas ref={canvasRef} className={`pop-in block max-h-[70vh] w-full object-contain ${cam.facing === 'user' ? '-scale-x-100' : ''}`} role="img" aria-label="Live camera preview with your background changed" />
          <span className="absolute top-3 left-3 rounded-full bg-surface/90 px-2.5 py-1 font-mono text-xs text-muted">{fps} fps · live</span>
          {recording && <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-danger px-2.5 py-1 text-xs font-bold text-white"><span className="size-2 animate-pulse rounded-full bg-white" /> REC</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Background">
            {(
              [
                ['blur', 'Blur'],
                ['color', 'Colour'],
                ['image', 'Picture'],
                ['clear', 'Transparent'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" className={`choice ${mode === k ? 'choice-on' : ''}`} aria-pressed={mode === k} onClick={() => setMode(k)}>
                {l}
              </button>
            ))}
          </div>
          {mode === 'color' && (
            <div className="flex gap-1.5" role="group" aria-label="Colour">
              {COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className={`size-11 rounded-full border-2 sm:size-9 ${color === c ? 'border-fg' : 'border-line'}`} style={{ background: c }} />
              ))}
            </div>
          )}
          {mode === 'image' && (
            <label className="btn-ghost cursor-pointer">
              {bgImage ? 'Change picture' : 'Choose picture'}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => e.target.files?.[0] && setBgImage(await createImageBitmap(e.target.files[0]))} />
            </label>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className="btn-quiet" onClick={cam.flip} aria-label="Switch camera">
              <IconRefresh width={16} height={16} /> Flip
            </button>
            <button type="button" className="btn-quiet" onClick={cam.stop}>
              <IconStop width={16} height={16} /> Stop
            </button>
            {recorderType() && (
              <button type="button" className="btn-ghost" onClick={toggleRecord}>
                {recording ? 'Stop & save' : 'Record'}
              </button>
            )}
            <button type="button" className="btn-primary" onClick={snapshot}>
              <IconDownload /> Photo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
