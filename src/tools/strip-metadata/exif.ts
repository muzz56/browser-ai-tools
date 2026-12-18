/** Tiny EXIF reader and lossless metadata stripper for JPEG and PNG. */

export interface Found {
  gps?: { lat: number; lon: number };
  date?: string;
  camera?: string;
  software?: string;
  orientation?: number;
  other: number;
  /** Names of metadata blocks present (EXIF, XMP, IPTC, comments, PNG text…). */
  blocks: string[];
}

const TAGS: Record<number, string> = { 0x010f: 'make', 0x0110: 'model', 0x0131: 'software', 0x0112: 'orientation', 0x9003: 'date', 0x0132: 'date2', 0x8825: 'gps', 0x8769: 'exif' };

function readTiff(view: DataView, start: number, found: Found) {
  const le = view.getUint16(start) === 0x4949;
  const u16 = (o: number) => view.getUint16(start + o, le);
  const u32 = (o: number) => view.getUint32(start + o, le);
  const ascii = (o: number, n: number) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const c = view.getUint8(start + o + i);
      if (!c) break;
      s += String.fromCharCode(c);
    }
    return s.trim();
  };
  const vals: Record<string, string | number> = {};
  const gps: Record<number, number[] | string> = {};
  const ifd = (off: number, into: 'main' | 'gps', depth = 0) => {
    if (depth > 3 || off <= 0 || start + off + 2 > view.byteLength) return;
    const n = u16(off);
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12;
      if (start + e + 12 > view.byteLength) return;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 } as Record<number, number>)[type] ?? 1;
      const dataOff = size * count > 4 ? u32(e + 8) : e + 8;
      if (into === 'gps') {
        if (type === 2) gps[tag] = ascii(dataOff, count);
        else if (type === 5) gps[tag] = Array.from({ length: count }, (_, k) => u32(dataOff + k * 8) / (u32(dataOff + k * 8 + 4) || 1));
        continue;
      }
      const name = TAGS[tag];
      if (!name) {
        found.other++;
        continue;
      }
      if (name === 'exif') ifd(u32(e + 8), 'main', depth + 1);
      else if (name === 'gps') ifd(u32(e + 8), 'gps', depth + 1);
      else if (type === 2) vals[name] = ascii(dataOff, count);
      else if (type === 3) vals[name] = u16(dataOff);
    }
  };
  ifd(u32(4), 'main');
  const camera = [vals.make, vals.model].filter(Boolean).join(' ');
  if (camera) found.camera = camera;
  if (vals.software) found.software = String(vals.software);
  if (vals.date || vals.date2) found.date = String(vals.date || vals.date2).replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3');
  if (vals.orientation) found.orientation = Number(vals.orientation);
  const dms = (v: unknown) => (Array.isArray(v) && v.length === 3 ? v[0] + v[1] / 60 + v[2] / 3600 : null);
  const lat = dms(gps[2]), lon = dms(gps[4]);
  if (lat != null && lon != null && (lat || lon)) found.gps = { lat: gps[1] === 'S' ? -lat : lat, lon: gps[3] === 'W' ? -lon : lon };
}

export function inspect(buf: ArrayBuffer): Found {
  const v = new DataView(buf);
  const found: Found = { other: 0, blocks: [] };
  if (v.getUint16(0) === 0xffd8) {
    let o = 2;
    while (o + 4 < v.byteLength && v.getUint8(o) === 0xff) {
      const m = v.getUint8(o + 1);
      if (m === 0xda) break;
      const len = v.getUint16(o + 2);
      if (m === 0xe1) {
        const head = String.fromCharCode(...new Uint8Array(buf, o + 4, Math.min(29, len - 2)));
        if (head.startsWith('Exif')) {
          found.blocks.push('EXIF');
          try {
            readTiff(v, o + 10, found);
          } catch {
            /* corrupt EXIF: still strippable */
          }
        } else found.blocks.push('XMP');
      } else if (m === 0xed) found.blocks.push('IPTC / Photoshop');
      else if (m === 0xfe) found.blocks.push('Comment');
      else if (m === 0xe2) found.blocks.push('ICC / MPF');
      o += 2 + len;
    }
  } else if (v.getUint32(0) === 0x89504e47) {
    let o = 8;
    while (o + 8 <= v.byteLength) {
      const len = v.getUint32(o);
      const type = String.fromCharCode(...new Uint8Array(buf, o + 4, 4));
      if (type === 'eXIf') {
        found.blocks.push('EXIF');
        try {
          readTiff(v, o + 8, found);
        } catch {
          /* ignore */
        }
      } else if (['tEXt', 'iTXt', 'zTXt'].includes(type)) found.blocks.push('Text');
      else if (type === 'tIME') found.blocks.push('Timestamp');
      o += 12 + len;
    }
  }
  found.blocks = [...new Set(found.blocks)];
  return found;
}

/** Remove metadata without touching image data. Returns null for formats it can't do losslessly. */
export function strip(buf: ArrayBuffer): Uint8Array | null {
  const bytes = new Uint8Array(buf);
  const v = new DataView(buf);
  if (v.getUint16(0) === 0xffd8) {
    const parts: Uint8Array[] = [bytes.subarray(0, 2)];
    let o = 2;
    while (o + 4 < v.byteLength && v.getUint8(o) === 0xff) {
      const m = v.getUint8(o + 1);
      if (m === 0xda) break;
      const len = v.getUint16(o + 2);
      // Keep everything except APP1 (EXIF/XMP), APP13 (IPTC), comments and APP3–APP12/14-15 vendor blocks; keep ICC colour (APP2) and JFIF (APP0).
      const drop = m === 0xe1 || m === 0xed || m === 0xfe || (m >= 0xe3 && m <= 0xef && m !== 0xee);
      if (!drop) parts.push(bytes.subarray(o, o + 2 + len));
      o += 2 + len;
    }
    parts.push(bytes.subarray(o));
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let p = 0;
    for (const part of parts) out.set(part, p), (p += part.length);
    return out;
  }
  if (v.getUint32(0) === 0x89504e47) {
    const parts: Uint8Array[] = [bytes.subarray(0, 8)];
    let o = 8;
    while (o + 8 <= v.byteLength) {
      const len = v.getUint32(o);
      const type = String.fromCharCode(...bytes.subarray(o + 4, o + 8));
      if (!['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(type)) parts.push(bytes.subarray(o, o + 12 + len));
      o += 12 + len;
    }
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let p = 0;
    for (const part of parts) out.set(part, p), (p += part.length);
    return out;
  }
  return null;
}
