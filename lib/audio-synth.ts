// Server-only: sound effects (whoosh, pop) synthesized in code, so they are
// copyright-free by construction. Output is 16-bit mono PCM WAV.

const SR = 22_050;

function wav(samples: Float32Array): Buffer {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVEfmt ", 8, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(samples.length * 2, 40);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const k = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * k)) * 32767), 44 + i * 2);
  return buf;
}

const TAU = Math.PI * 2;

function noise(out: Float32Array, start: number, dur: number, gain: number, shape: (p: number) => number, smooth = 0.5) {
  const s0 = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  let y = 0;
  let seed = 12345;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const x = seed / 0x3fffffff - 1;
    const p = i / n;
    const k = smooth * (1 - p) + 0.05; // a one-pole low-pass that opens up over time
    y += (x - y) * k;
    out[s0 + i] += y * shape(p) * gain;
  }
}

function whoosh() {
  const out = new Float32Array(Math.floor(0.7 * SR));
  noise(out, 0, 0.7, 0.8, (p) => Math.sin(Math.PI * p) ** 2, 0.08);
  return out;
}

function pop() {
  const out = new Float32Array(Math.floor(0.25 * SR));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = Math.sin(TAU * (520 + 680 * Math.exp(-t * 40)) * t) * Math.exp(-t * 28);
  }
  return out;
}

const MAKERS: Record<string, () => Float32Array> = {
  "sfx-whoosh": whoosh,
  "sfx-pop": pop,
};

const cache = new Map<string, Buffer>();

export function synthAudio(name: string): Buffer | null {
  const make = MAKERS[name];
  if (!make) return null;
  let buf = cache.get(name);
  if (!buf) {
    buf = wav(make());
    cache.set(name, buf);
  }
  return buf;
}
