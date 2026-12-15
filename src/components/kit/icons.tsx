/**
 * One icon family across the app: Lucide, at one stroke weight. Names stay semantic so call sites
 * read as intent ("IconStop") rather than glyph ("SquareStop").
 */
import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  ArrowUp,
  Check,
  CircleStop,
  Copy,
  Cpu,
  Download,
  ListCollapse,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Trash,
  TriangleExclamationPoint,
  Upload,
  X,
} from 'lucide-react';

const make = (I: LucideIcon) => {
  const C = ({ width = 16, height, ...p }: LucideProps & { width?: number | string; height?: number | string }) => (
    <I size={width} height={height ?? width} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" {...p} />
  );
  return C;
};

export const IconDownload = make(Download);
export const IconCopy = make(Copy);
export const IconCheck = make(Check);
export const IconUpload = make(Upload);
export const IconX = make(X);
export const IconChip = make(Cpu);
export const IconShield = make(ShieldCheck);
export const IconWarn = make(TriangleExclamationPoint);
export const IconStop = make(CircleStop);
export const IconTrash = make(Trash);
export const IconRefresh = make(RotateCcw);
export const IconSend = make(ArrowUp);
export const IconSummary = make(ListCollapse);
/** Marks something found by the on-device model rather than a pattern rule. */
export const IconModel = make(ScanSearch);
