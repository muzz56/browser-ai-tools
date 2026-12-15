/** Pattern-based PII detection. Runs instantly on the main thread; the NER model adds names, places and organisations. */

export type PiiType = 'PERSON' | 'LOCATION' | 'ORG' | 'EMAIL' | 'PHONE' | 'CARD' | 'ID' | 'IBAN' | 'IP' | 'ADDRESS' | 'POSTCODE' | 'URL' | 'DATE';

export interface Span {
  start: number;
  end: number;
  type: PiiType;
  text: string;
  source: 'pattern' | 'ai';
  score?: number;
}

export const TYPE_INFO: Record<PiiType, { label: string; color: string; ai?: boolean; defaultOn: boolean }> = {
  PERSON: { label: 'Names', color: '#ff8a4c', ai: true, defaultOn: true },
  LOCATION: { label: 'Places', color: '#e0a3ff', ai: true, defaultOn: true },
  ORG: { label: 'Organisations', color: '#8ab4ff', ai: true, defaultOn: false },
  EMAIL: { label: 'Emails', color: '#7fd6a4', defaultOn: true },
  PHONE: { label: 'Phone numbers', color: '#ffcf70', defaultOn: true },
  CARD: { label: 'Card numbers', color: '#ff8f8f', defaultOn: true },
  ID: { label: 'SSN / SIN', color: '#ff8f8f', defaultOn: true },
  IBAN: { label: 'IBANs', color: '#ff8f8f', defaultOn: true },
  ADDRESS: { label: 'Street addresses', color: '#e0a3ff', defaultOn: true },
  POSTCODE: { label: 'Postal codes', color: '#e0a3ff', defaultOn: true },
  IP: { label: 'IP addresses', color: '#8ad8e8', defaultOn: true },
  URL: { label: 'Links', color: '#8ad8e8', defaultOn: false },
  DATE: { label: 'Dates', color: '#c9b8a6', defaultOn: false },
};

function luhn(digits: string) {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

function ibanValid(raw: string) {
  const s = raw.replace(/\s+/g, '').toUpperCase();
  if (s.length < 15 || s.length > 34) return false;
  const moved = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = ch >= 'A' ? (ch.charCodeAt(0) - 55).toString() : ch;
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}

const STREET = '(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Crescent|Cres|Place|Pl|Terrace|Terr|Highway|Hwy|Parkway|Pkwy|Circle|Cir|Square|Sq|Trail|Trl)';

const RULES: { type: PiiType; re: RegExp; check?: (m: string) => boolean }[] = [
  { type: 'EMAIL', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { type: 'URL', re: /\bhttps?:\/\/[^\s<>"')]+/g },
  { type: 'IBAN', re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g, check: ibanValid },
  {
    type: 'CARD',
    re: /\b(?:\d[ -]?){12,18}\d\b/g,
    check: (m) => {
      const d = m.replace(/\D/g, '');
      return d.length >= 13 && d.length <= 19 && luhn(d);
    },
  },
  { type: 'ID', re: /\b\d{3}-\d{2}-\d{4}\b/g },
  { type: 'ID', re: /\b\d{3}[ -]\d{3}[ -]\d{3}\b/g, check: (m) => luhn(m.replace(/\D/g, '')) },
  { type: 'IP', re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { type: 'IP', re: /\b(?:[A-Fa-f0-9]{1,4}:){7}[A-Fa-f0-9]{1,4}\b/g },
  {
    type: 'PHONE',
    re: /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\b\d{2,4}[\s.-])\d{3,4}[\s.-]\d{3,4}\b/g,
    check: (m) => {
      const n = m.replace(/\D/g, '').length;
      return n >= 9 && n <= 15;
    },
  },
  {
    type: 'ADDRESS',
    re: new RegExp(
      `\\b\\d{1,6}[A-Za-z]?\\s+(?:[A-Z][\\w'.-]*\\s+){1,4}${STREET}\\b\\.?(?:\\s+(?:North|South|East|West|N|S|E|W|NE|NW|SE|SW)\\b\\.?)?(?:,?\\s+(?:Apt|Unit|Suite|Ste|Floor|Fl|#)\\.?\\s*[\\w-]+)?`,
      'g',
    ),
  },
  { type: 'POSTCODE', re: /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d\b/g },
  { type: 'POSTCODE', re: /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g },
  { type: 'POSTCODE', re: /(?<=\b(?:[A-Z]{2}|[A-Z][a-z]+)\s)\d{5}(?:-\d{4})?\b/g },
  {
    type: 'DATE',
    re: /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/g,
  },
];

export function detectPatterns(text: string): Span[] {
  const spans: Span[] = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    for (const m of text.matchAll(rule.re)) {
      const t = m[0].replace(/[\s.,;:]+$/, '');
      if (rule.check && !rule.check(t)) continue;
      spans.push({ start: m.index!, end: m.index! + t.length, type: rule.type, text: t, source: 'pattern' });
    }
  }
  return spans;
}

/** When two detectors claim the same text, the more specific one wins. */
const PRIORITY: PiiType[] = ['EMAIL', 'URL', 'IBAN', 'CARD', 'ID', 'IP', 'ADDRESS', 'POSTCODE', 'PHONE', 'DATE', 'PERSON', 'ORG', 'LOCATION'];

/** Sort and drop overlaps, preferring longer spans, then specific types, then pattern matches over AI ones. */
export function resolve(spans: Span[]): Span[] {
  const sorted = [...spans].sort(
    (a, b) =>
      a.start - b.start ||
      b.end - b.start - (a.end - a.start) ||
      PRIORITY.indexOf(a.type) - PRIORITY.indexOf(b.type) ||
      (a.source === 'pattern' ? -1 : 1),
  );
  const out: Span[] = [];
  for (const s of sorted) {
    const prev = out[out.length - 1];
    if (prev && s.start < prev.end) {
      // A pattern match that fully covers an AI guess (e.g. an address containing a place name) wins.
      if (s.end - s.start > prev.end - prev.start && (s.source === prev.source || s.source === 'pattern')) out[out.length - 1] = s;
      continue;
    }
    out.push(s);
  }
  return out;
}

export type MaskStyle = 'label' | 'block' | 'partial';

export function maskOf(s: Span, style: MaskStyle, counters: Map<string, Map<string, number>>) {
  if (style === 'block') return '█'.repeat(Math.max(4, Math.min(12, s.text.length)));
  if (style === 'partial') {
    if (s.type === 'EMAIL') {
      const [u, d] = s.text.split('@');
      return `${u[0]}***@${d[0]}***${d.slice(d.lastIndexOf('.'))}`;
    }
    if (s.type === 'CARD' || s.type === 'PHONE' || s.type === 'IBAN' || s.type === 'ID') {
      const digits = s.text.replace(/[^A-Za-z0-9]/g, '');
      return `•••• ${digits.slice(-4)}`;
    }
    return s.text
      .split(/(\s+)/)
      .map((w) => (/\s/.test(w) || !w ? w : w[0] + '*'.repeat(Math.max(2, w.length - 1))))
      .join('');
  }
  // Consistent numbered labels: the same value always gets the same placeholder.
  const byType = counters.get(s.type) ?? new Map<string, number>();
  counters.set(s.type, byType);
  const key = s.text.toLowerCase();
  if (!byType.has(key)) byType.set(key, byType.size + 1);
  return `[${s.type}_${byType.get(key)}]`;
}

export function redact(text: string, spans: Span[], style: MaskStyle) {
  const counters = new Map<string, Map<string, number>>();
  let out = '';
  let last = 0;
  for (const s of spans) {
    out += text.slice(last, s.start) + maskOf(s, style, counters);
    last = s.end;
  }
  return out + text.slice(last);
}
