import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconCheck, IconCopy, IconDownload, IconUpload, IconWarn } from './icons';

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

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const open = () => !disabled && inputRef.current?.click();
  const corner = 'pointer-events-none absolute size-3 border-fg/50 transition-colors group-hover:border-accent group-focus-visible:border-accent';

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`${label}. Or drop a file here, or paste one.`}
      aria-disabled={disabled || undefined}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border text-center transition-colors duration-150 outline-none focus-visible:border-accent ${
        over ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong'
      } ${compact ? 'gap-1.5 px-4 py-7' : 'min-h-64 gap-2 px-6 py-14 sm:min-h-80'} ${disabled ? 'pointer-events-none opacity-50' : ''}`}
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
      {!compact && (
        <>
          <span className={`${corner} top-3 left-3 border-t border-l`} aria-hidden />
          <span className={`${corner} top-3 right-3 border-t border-r`} aria-hidden />
          <span className={`${corner} bottom-3 left-3 border-b border-l`} aria-hidden />
          <span className={`${corner} right-3 bottom-3 border-r border-b`} aria-hidden />
        </>
      )}
      <span
        className={`grid place-items-center rounded-lg border transition-colors duration-150 ${compact ? 'size-9' : 'mb-2 size-12'} ${
          over ? 'border-accent bg-accent-fill text-accent-ink' : 'border-line-strong bg-bg text-fg group-hover:border-fg'
        }`}
        aria-hidden
      >
        <IconUpload width={compact ? 16 : 20} />
      </span>
      <p className={`font-display font-semibold tracking-[-0.015em] ${compact ? 'text-base' : 'text-xl'}`}>{over ? 'Release to open' : label}</p>
      <p className="text-sm text-muted">
        or drop it here{!compact && <> · paste with <kbd className="kbd">{isMac ? '⌘' : 'Ctrl'}</kbd> <kbd className="kbd">V</kbd></>}
      </p>
      {hint && <p className={`font-mono text-xs text-faint ${compact ? '' : 'mt-2'}`}>{hint}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onClick={(e) => e.stopPropagation()}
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
  const box = tone === 'danger' ? 'border-danger/30 bg-danger-soft' : tone === 'warn' ? 'border-warn/30 bg-warn-soft' : 'border-line bg-surface-2';
  const icon = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-faint';
  return (
    <div className={`rise flex gap-2.5 rounded-lg border p-3 text-sm text-fg ${box}`} role={tone === 'info' ? 'status' : 'alert'}>
      <IconWarn width={16} className={`mt-0.5 shrink-0 ${icon}`} />
      <div className="min-w-0">{children}</div>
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
