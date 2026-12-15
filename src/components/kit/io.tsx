import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconCheck, IconCopy, IconDownload, IconUpload } from './icons';

/** Drag-and-drop, click-to-browse and paste (Ctrl/Cmd+V anywhere on the page). */
export function DropZone({
  accept,
  onFile,
  label,
  hint,
  compact,
  disabled,
}: {
  accept: string;
  onFile: (f: File) => void;
  label: string;
  hint?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const matches = useCallback(
    (f: File) =>
      accept
        .split(',')
        .map((s) => s.trim())
        .some((a) => (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a)),
    [accept],
  );

  useEffect(() => {
    if (disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) return;
      const file = [...(e.clipboardData?.files ?? [])].find(matches);
      if (file) {
        e.preventDefault();
        onFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [disabled, matches, onFile]);

  return (
    <div
      className={`group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition ${
        over ? 'border-accent bg-surface-2' : 'border-line-strong/70 bg-surface hover:border-accent/70'
      } ${compact ? 'gap-1 px-4 py-6' : 'gap-2 px-6 py-12 sm:py-16'} ${disabled ? 'pointer-events-none opacity-50' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = [...e.dataTransfer.files].find(matches) ?? e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
    >
      <span className="grid size-11 place-items-center rounded-full bg-surface-2 text-accent transition group-hover:scale-105">
        <IconUpload />
      </span>
      <p className="font-semibold">
        <button type="button" className="text-accent underline decoration-1 underline-offset-4" onClick={() => inputRef.current?.click()} disabled={disabled}>
          {label}
        </button>{' '}
        <span className="text-muted">or drop it here</span>
      </p>
      <p className="text-xs text-faint">{hint ?? 'You can also paste with Ctrl/⌘ + V.'} Stays on your device.</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

export function CopyButton({ text, label = 'Copy', className = 'btn-ghost' }: { text: string | (() => string); label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const value = typeof text === 'function' ? text() : text;
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = value;
          document.body.append(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
    >
      {done ? <IconCheck /> : <IconCopy />}
      <span aria-live="polite">{done ? 'Copied' : label}</span>
    </button>
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function DownloadButton({
  data,
  filename,
  label = 'Download',
  type = 'text/plain;charset=utf-8',
  className = 'btn-ghost',
}: {
  data: Blob | string | (() => Blob | string | Promise<Blob>);
  filename: string;
  label?: ReactNode;
  type?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const value = typeof data === 'function' ? await data() : data;
        downloadBlob(typeof value === 'string' ? new Blob([value], { type }) : value, filename);
      }}
    >
      <IconDownload /> {label}
    </button>
  );
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, '') || 'file';
}

export function Alert({ children, tone = 'danger' }: { children: ReactNode; tone?: 'danger' | 'warn' | 'info' }) {
  const color = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-muted';
  return (
    <div className={`rounded-xl border border-line bg-surface-2 p-3 text-sm ${color}`} role={tone === 'info' ? 'status' : 'alert'}>
      {children}
    </div>
  );
}

/** Elapsed-time counter for long jobs. */
export function useElapsed(running: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    setT(0);
    const id = setInterval(() => setT((performance.now() - start) / 1000), 250);
    return () => clearInterval(id);
  }, [running]);
  return t;
}

export function fmtSeconds(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return m ? `${m}m ${String(r).padStart(2, '0')}s` : `${s.toFixed(1)}s`;
}
