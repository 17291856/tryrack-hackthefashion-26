import fs from 'node:fs';
import path from 'node:path';

const sr = 44100;
const secs = 62;
const n = sr * secs;
const freqs = [110, 164.81, 220, 277.18, 329.63]; // Am-ish pad
const buf = Buffer.alloc(44 + n * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) {
  const t = i / sr;
  let l = 0, r = 0;
  freqs.forEach((f, k) => {
    const lfo = 0.6 + 0.4 * Math.sin(2 * Math.PI * (0.05 + k * 0.013) * t + k);
    l += Math.sin(2 * Math.PI * f * (1 + 0.0007) * t) * lfo;
    r += Math.sin(2 * Math.PI * f * (1 - 0.0007) * t) * lfo;
  });
  const env = Math.min(1, t / 2, (secs - t) / 2);
  const a = 0.12 * env / freqs.length;
  buf.writeInt16LE(Math.round(l * a * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * a * 32767), 46 + i * 4);
}
const out = path.join(import.meta.dirname, '..', 'public', 'music', 'pad.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buf);
console.log('wrote', out, buf.length);
