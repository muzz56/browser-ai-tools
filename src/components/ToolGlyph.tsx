import { AudioLines, Eraser, EyeOff, ListCollapse, MessageSquare, Scaling, ScanEye, ScanText, type LucideIcon } from 'lucide-react';

const GLYPHS: Record<string, LucideIcon> = {
  cutout: Eraser,
  waveform: AudioLines,
  scan: ScanText,
  caption: ScanEye,
  summary: ListCollapse,
  chat: MessageSquare,
  redact: EyeOff,
  upscale: Scaling,
};

/** A tool's icon from the shared Lucide family. Rendered to static SVG on Astro pages. */
export default function ToolGlyph({ name, size = 20 }: { name: string; size?: number }) {
  const I = GLYPHS[name] ?? ListCollapse;
  return <I size={size} strokeWidth={1.6} absoluteStrokeWidth aria-hidden="true" />;
}
