/** Decode any audio/video file the browser can play into 16 kHz mono Float32 samples. */
export async function decodeTo16kMono(file: Blob): Promise<{ audio: Float32Array; duration: number }> {
  const buf = await file.arrayBuffer();
  const Ctx: typeof AudioContext = window.AudioContext ?? (window as any).webkitAudioContext;
  const ctx = new Ctx({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(buf);
    const { numberOfChannels: n, length } = decoded;
    let audio: Float32Array;
    if (n === 1) audio = decoded.getChannelData(0).slice();
    else {
      audio = new Float32Array(length);
      for (let c = 0; c < n; c++) {
        const ch = decoded.getChannelData(c);
        for (let i = 0; i < length; i++) audio[i] += ch[i] / n;
      }
    }
    return { audio, duration: decoded.duration };
  } finally {
    void ctx.close();
  }
}

/** 16-bit PCM WAV from mono Float32 samples. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Join clips with a short silence between them. */
export function joinClips(clips: Float32Array[], sampleRate: number, gapSeconds: number[]): Float32Array {
  const gaps = clips.map((_, i) => (i < clips.length - 1 ? Math.round((gapSeconds[i] ?? 0) * sampleRate) : 0));
  const out = new Float32Array(clips.reduce((s, c, i) => s + c.length + gaps[i], 0));
  let o = 0;
  clips.forEach((c, i) => {
    out.set(c, o);
    o += c.length + gaps[i];
  });
  return out;
}
