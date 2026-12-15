import { useRef, useState, type ReactNode } from 'react';

/**
 * Before/after comparison. "after" fills the frame; "before" sits on top, clipped to the left of the split.
 * Drag anywhere on the image, or focus the handle and use the arrow keys (Shift for bigger steps).
 */
export function Compare({
  before,
  after,
  aspect,
  labels = ['Before', 'After'],
  className = '',
  enabled = true,
}: {
  before: ReactNode;
  after: ReactNode;
  /** width / height */
  aspect: number;
  labels?: [string, string];
  className?: string;
  /** When false, only "after" is shown and there is no handle. */
  enabled?: boolean;
}) {
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);
  const frame = useRef<HTMLDivElement>(null);

  const moveTo = (clientX: number) => {
    const r = frame.current?.getBoundingClientRect();
    if (!r) return;
    setSplit(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <div
      ref={frame}
      className={`relative overflow-hidden rounded-md select-none ${enabled ? 'cursor-ew-resize touch-none' : ''} ${className}`}
      style={{ aspectRatio: String(aspect), width: `min(100%, calc(68vh * ${aspect}))` }}
      onPointerDown={(e) => {
        if (!enabled) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDragging(true);
        moveTo(e.clientX);
      }}
      onPointerMove={(e) => dragging && moveTo(e.clientX)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <div className="absolute inset-0">{after}</div>
      {enabled && (
        <>
          <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
            {before}
          </div>
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[11px] tracking-wide text-white uppercase">
            {labels[0]}
          </span>
          <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[11px] tracking-wide text-white uppercase">
            {labels[1]}
          </span>
          <div className="pointer-events-none absolute inset-y-0 w-px bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" style={{ left: `${split}%` }} aria-hidden />
          <button
            type="button"
            role="slider"
            aria-label={`${labels[0]} and ${labels[1]} comparison`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(split)}
            aria-valuetext={`${Math.round(split)}% ${labels[0].toLowerCase()}`}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 10 : 2;
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setSplit((s) => Math.max(0, s - step));
              else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setSplit((s) => Math.min(100, s + step));
              else if (e.key === 'Home') setSplit(0);
              else if (e.key === 'End') setSplit(100);
              else return;
              e.preventDefault();
            }}
            className={`absolute top-1/2 grid h-10 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md border border-black/10 bg-white text-[#0b0d12] shadow-[0_2px_10px_rgb(0_0_0/0.3)] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-fill)] ${
              dragging ? 'scale-105' : ''
            }`}
            style={{ left: `${split}%` }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
