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
