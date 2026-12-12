// Turns edge-tts sentence cues into short one-line caption chunks (timed by character share).
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(import.meta.dirname, '..', 'public', 'voice');
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
const toSec = (s) => { const [h, m, r] = s.split(':'); return +h * 3600 + +m * 60 + parseFloat(r.replace(',', '.')); };
const MAX = 52;

function chunk(text) {
  // split at clause punctuation first, then by words to stay under MAX
  const parts = text.split(/(?<=[,:;.])\s+/);
  const out = [];
  for (const p of parts) {
    if (p.length <= MAX) { out.push(p); continue; }
    const words = p.split(' ');
    const n = Math.ceil(p.length / MAX);
    const target = p.length / n;
    let cur = '';
    for (const w of words) {
      if (cur && (cur.length + w.length / 2) > target && out.length < 1e9) { out.push(cur.trim()); cur = w; } else cur += ' ' + w;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  // merge very short fragments into neighbour
  const merged = [];
  for (const p of out) {
    const last = merged[merged.length - 1];
    if (last && (last + ' ' + p).length <= MAX && (p.length < 18 || last.length < 18)) merged[merged.length - 1] = last + ' ' + p;
    else merged.push(p);
  }
  return merged;
}

const out = {};
for (const k of Object.keys(meta)) {
  const raw = fs.readFileSync(path.join(dir, `s${k}.vtt`), 'utf8').replace(/\r/g, '');
  const cues = [];
  for (const block of raw.split(/\n\n+/)) {
    const m = block.match(/(\d+:\d+:\d+[,.]\d+) --> (\d+:\d+:\d+[,.]\d+)\n([\s\S]+)/);
    if (!m) continue;
    const start = toSec(m[1]), end = toSec(m[2]);
    let text = m[3].replace(/\n/g, ' ').trim();
    for (const [a, b] of [[/twenty percent/gi, '20%'], [/four garments/g, '4 garments'], [/fifteen point six/g, '15.6'], [/eighteen point oh/g, '18.0'], [/twenty-four point four seconds/g, '24.4 seconds'], [/Sixty point seven seconds/g, '60.7 seconds'], [/three out of three/g, '3/3'], [/twenty-four hours/g, '24 hours'], [/twenty-four hour/g, '24-hour'], [/up to three/g, 'up to 3']]) text = text.replace(a, b);
    const pieces = chunk(text);
    const total = pieces.reduce((a, p) => a + p.length, 0);
    let t = start;
    for (const p of pieces) {
      const d = ((end - start) * p.length) / total;
      cues.push({ start: +t.toFixed(3), end: +(t + d).toFixed(3), text: p.replace(/[,;]$/, '') });
      t += d;
    }
  }
  out[k] = cues;
}
fs.writeFileSync(path.join(import.meta.dirname, '..', 'src', 'cues.json'), JSON.stringify(out, null, 1));
console.log(Object.entries(out).map(([k, v]) => `${k}:${v.length}`).join(' '));
