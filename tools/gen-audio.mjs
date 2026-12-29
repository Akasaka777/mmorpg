// Renders all original music & SFX to static/assets/audio (*.ogg + *.mp3) and writes manifest.json with loop points.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { SR, Song, INST, Biquad, Osc, noise, mtof, n2m, wav, normalize, reverb, rnd } from './synth.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'static/assets/audio'); const tmp = path.join(root, '.audio-tmp');
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
const only = process.argv[2];
const manifest = { music: {}, sfx: [] };
function encode(name, chs, kind) {
  const w = path.join(tmp, name + '.wav'); fs.writeFileSync(w, wav(chs));
  const q = kind === 'music' ? ['-q:a', '4'] : ['-q:a', '3'];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', ...q, path.join(out, name + '.ogg')]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', kind === 'music' ? '128k' : '96k', path.join(out, name + '.mp3')]);
}

// ===================================================================== MUSIC (original compositions)
const songs = {
  title() {
    const s = new Song(84, 16);
    const ch = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'Am', 'Dm', 'Bb', 'C', 'Dsus4', 'D'];
    s.pads(s.track('strings', { vol: 0.32, rev: 0.45, pan: -0.2 }), ch, 3, 0.8);
    s.pads(s.track('choir', { vol: 0.22, rev: 0.6, pan: 0.2 }), ch, 4, 0.6);
    s.arp(s.track('pluck', { vol: 0.32, rev: 0.4, pan: 0.35, opts: { bright: 4200 } }), ch, [0, 1, 2, 3, 4, 3, 2, 1], 0.5, 3, 0.7);
    s.bassline(s.track('bass', { vol: 0.42, rev: 0.15 }), ch, [[0, 2, 1], [2, 2, 5]], 2, 0.8);
    const lead = s.track('flute', { vol: 0.5, rev: 0.45, pan: 0.05 });
    s.mel(lead, 'A4:1.5 D5:0.5 E5:1 F5:1 | D5:2 F5:1 G5:1 | A5:1.5 G5:0.5 F5:1 C5:1 | E5:3 r:1 | A4:1.5 D5:0.5 E5:1 F5:1 | G5:1.5 F5:0.5 D5:2 | Bb5:1 A5:1 G5:1 F5:1 | E5:3 C#5:1 | D5:1 F5:1 Bb5:2 | A5:1 G5:1 E5:2 | C6:1.5 A5:0.5 E5:2 | F5:1.5 E5:0.5 D5:2 | D5:1 F5:1 Bb5:1.5 A5:0.5 | G5:1 E5:1 C6:2 | A5:2 G5:2 | F#5:4', 0.85);
    const brass = s.track('brass', { vol: 0.22, rev: 0.4, pan: -0.3 });
    s.mel(brass, 'r:32 F4:4 | G4:4 | E4:4 | F4:4 | F4:4 | G4:4 | A4:4 | F#4:4');
    const tp = s.track('tom', { vol: 0.5, rev: 0.4 }); for (let b = 0; b < 16; b++) { s.note(tp, b * 4, 0.1, 43, b % 4 === 3 ? 1 : 0.6); if (b >= 8) s.note(tp, b * 4 + 3.5, 0.1, 43, 0.4); }
    s.note(s.track('crash', { vol: 0.35, rev: 0.5 }), 32, 1, 60, 0.7);
    return s;
  },
  town() {
    const s = new Song(104, 16);
    const ch = ['G', 'D', 'Em', 'C', 'G', 'C', 'D', 'D', 'Em', 'C', 'G', 'D', 'C', 'D', 'G', 'G'];
    s.arp(s.track('pluck', { vol: 0.42, rev: 0.25, pan: -0.3, opts: { bright: 5200 } }), ch, [0, 2, 1, 2, 3, 2, 1, 2], 0.5, 3, 0.75);
    s.pads(s.track('strings', { vol: 0.16, rev: 0.4, pan: 0.3, opts: { cut: 1800 } }), ch, 3, 0.7);
    s.bassline(s.track('bass', { vol: 0.38, opts: { cut: 600 } }), ch, [[0, 1, 1], [1.5, 0.5, 5], [2, 1, 8], [3, 1, 5]], 2, 0.8);
    s.mel(s.track('flute', { vol: 0.48, rev: 0.32, pan: 0.15 }), 'B4:0.5 D5:0.5 G5:1 F#5:0.5 E5:0.5 D5:1 | A4:0.5 D5:0.5 F#5:1 E5:0.5 D5:0.5 A4:1 | G4:0.5 B4:0.5 E5:1 D5:0.5 B4:0.5 G4:1 | E5:1.5 D5:0.5 C5:1 B4:1 | B4:0.5 D5:0.5 G5:1 A5:0.5 B5:0.5 G5:1 | E5:0.5 G5:0.5 C6:1 B5:0.5 A5:0.5 G5:1 | F#5:1 A5:1 D6:1 C6:0.5 A5:0.5 | F#5:3 r:1 | E5:1 G5:0.5 F#5:0.5 E5:1 B4:1 | C5:1 E5:0.5 D5:0.5 C5:1 G4:1 | B4:1 D5:0.5 C5:0.5 B4:1 G4:1 | A4:1 D5:1 F#5:2 | G5:1 E5:0.5 F#5:0.5 G5:1 C5:1 | A5:1 F#5:0.5 G5:0.5 A5:1 D5:1 | G5:1.5 D5:0.5 B4:1 D5:1 | G5:3 r:1', 0.8);
    s.drums(s.track('tom', { vol: 0.32, rev: 0.2, opts: {} }), 16, 'X.....x.x.......', 0.7);
    s.drums(s.track('shaker', { vol: 0.3, pan: 0.4 }), 16, '..x...x...x...x.', 0.7);
    return s;
  },
  field() {
    const s = new Song(132, 32);
    const A = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'], B = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A'], C = ['G', 'A', 'F#m', 'Bm', 'G', 'A', 'Bm', 'A'];
    const ch = [...A, ...B, ...A, ...C];
    s.arp(s.track('stacc', { vol: 0.3, rev: 0.25, pan: -0.35 }), ch, [0, 1, 2, 1], 0.5, 3, 0.8);
    s.pads(s.track('strings', { vol: 0.2, rev: 0.4, pan: 0.3 }), ch, 3, 0.7);
    s.bassline(s.track('bass', { vol: 0.42 }), ch, [[0, 0.5, 1], [0.5, 0.5, 1], [1, 0.5, 8], [1.5, 0.5, 1], [2, 0.5, 1], [2.5, 0.5, 5], [3, 0.5, 8], [3.5, 0.5, 5]], 2, 0.75);
    const lead = s.track('brass', { vol: 0.36, rev: 0.32, pan: 0.1 });
    const a1 = 'D5:1 F#5:0.5 A5:0.5 D6:1.5 C#6:0.5 | B5:0.5 A5:0.5 E5:1 A5:2 | F#5:1 B5:0.5 A5:0.5 F#5:1 D5:1 | E5:1 G5:1 B5:2 | D5:1 F#5:0.5 A5:0.5 D6:1 F#6:1 | E6:1.5 D6:0.5 C#6:1 A5:1 | B5:1 G5:0.5 A5:0.5 B5:1 D6:1 | C#6:3 r:1';
    const b1 = 'B5:1.5 A5:0.5 F#5:2 | G5:1 A5:0.5 B5:0.5 G5:2 | A5:1.5 F#5:0.5 D5:2 | E5:1 F#5:0.5 G5:0.5 A5:2 | B5:1 D6:1 C#6:1 B5:1 | A5:1 G5:1 F#5:1 G5:1 | E5:1 G5:1 B5:1 E6:1 | C#6:2 A5:2';
    const a2 = a1.replace('C#6:3 r:1', 'A5:1 C#6:1 E6:2');
    const c1 = 'D6:2 B5:1 G5:1 | C#6:2 A5:1 E5:1 | A5:1.5 F#5:0.5 C#6:2 | B5:2 F#5:2 | G5:1 B5:1 D6:1 G6:1 | F#6:1 E6:1 C#6:1 A5:1 | B5:1 F#5:1 D6:1 B5:1 | A5:2 C#6:1 E6:1';
    s.mel(lead, a1, 0.8, 0); s.mel(s.track('flute', { vol: 0.4, rev: 0.35, pan: -0.1 }), b1, 0.85, 32); s.mel(lead, a2, 0.8, 64); s.mel(lead, c1, 0.85, 96);
    s.drums(s.track('snare', { vol: 0.28, rev: 0.25 }), 32, '....X.......X..x', 0.7);
    s.drums(s.track('kick', { vol: 0.5 }), 32, 'X.......X.x.....', 0.8);
    s.drums(s.track('hat', { vol: 0.3, pan: 0.3 }), 32, 'x.x.x.x.x.x.x.x.', 0.5);
    for (const b of [0, 32, 64, 96]) s.note(s.track('crash', { vol: 0.3, rev: 0.4 }), b, 1, 60, 0.6);
    return s;
  },
  dungeon() {
    const s = new Song(84, 16);
    const ch = ['Am', 'Am', 'F', 'E', 'Am', 'Dm', 'E', 'E', 'F', 'G', 'Em', 'Am', 'F', 'Dm', 'E', 'E'];
    s.pads(s.track('strings', { vol: 0.3, rev: 0.55, opts: { cut: 1300, att: 0.8 } }), ch, 2, 0.8);
    s.pads(s.track('choir', { vol: 0.18, rev: 0.7, opts: { vowel: 'o', att: 1.2 } }), ch, 3, 0.6);
    s.mel(s.track('bell', { vol: 0.36, rev: 0.7, pan: 0.25, opts: { ratio: 3.5, index: 2.5, decay: 1.2 } }), 'r:2 E5:1 A5:1 | C6:2 B5:1 A5:1 | r:1 A5:1 F5:2 | G#5:3 r:1 | E5:2 A5:1 C6:1 | D6:2 F5:2 | E5:1 G#5:1 B5:2 | r:4 | C6:2 A5:2 | B5:2 D6:2 | B5:1 G5:1 E5:2 | A5:3 r:1 | F5:1 A5:1 C6:2 | D6:1 C6:1 A5:2 | G#5:2 B5:2 | E6:3 r:1', 0.7);
    s.bassline(s.track('bass', { vol: 0.32, opts: { cut: 300 } }), ch, [[0, 3.5, 1]], 1, 0.9);
    const hb = s.track('tom', { vol: 0.45, rev: 0.4 }); for (let b = 0; b < 16; b++) { s.note(hb, b * 4, 0.1, 38, 0.8); s.note(hb, b * 4 + 0.5, 0.1, 38, 0.5); }
    return s;
  },
  boss(intense) {
    const s = new Song(150, 32);
    const h1 = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B', 'Am', 'C', 'D', 'B', 'Em', 'C', 'D', 'B'];
    const h2 = ['Em', 'G', 'D', 'B', 'C', 'D', 'Em', 'B', 'Am', 'C', 'G', 'D', 'C', 'D', 'B', 'B'];
    const ch = [...h1, ...h2];
    s.bassline(s.track('bass', { vol: 0.5, opts: { cut: 900 } }), ch, [[0, 0.5, 1], [0.5, 0.5, 1], [1, 0.5, 8], [1.5, 0.5, 1], [2, 0.5, 3], [2.5, 0.5, 1], [3, 0.5, 5], [3.5, 0.5, 1]], 1, 0.85);
    s.arp(s.track('stacc', { vol: 0.26, rev: 0.25, pan: -0.4 }), ch, [0, 1, 2, 3, 2, 1, 2, 1], 0.25, 4, 0.7);
    s.pads(s.track('strings', { vol: 0.2, rev: 0.4, pan: 0.35 }), ch, 3, 0.7);
    if (intense) s.pads(s.track('choir', { vol: 0.22, rev: 0.5 }), ch, 4, 0.7);
    const lead = s.track('brass', { vol: 0.4, rev: 0.3, opts: { bright: 1.2 } });
    s.mel(lead, 'E5:1.5 B4:0.5 E5:1 G5:1 | F#5:1 E5:1 D5:1 B4:1 | C5:1.5 E5:0.5 G5:1 C6:1 | B5:2 A5:2 | E5:1.5 B4:0.5 E5:1 G5:1 | B5:2 A5:1 G5:1 | G5:1 E5:1 C6:1 B5:1 | F#5:3 D#5:1 | A5:1.5 C6:0.5 B5:1 A5:1 | G5:1.5 E5:0.5 G5:2 | F#5:1 A5:1 D6:1 C6:1 | B5:3 r:1 | E6:1.5 D6:0.5 B5:2 | C6:1.5 B5:0.5 G5:2 | A5:1 B5:1 C6:1 D6:1 | D#6:2 F#5:2', 0.85, 0);
    s.mel(lead, 'B4:2 E5:2 | D5:1.5 B4:0.5 G4:2 | A4:1 D5:1 F#5:2 | F#5:2 D#5:2 | E5:1 C5:1 G4:2 | F#5:1 D5:1 A4:2 | G5:2 E5:2 | D#5:4 | C5:1 E5:1 A5:2 | G5:2 E5:2 | D5:1 G5:1 B5:2 | A5:2 F#5:2 | E5:1.5 D5:0.5 C5:2 | D5:1.5 C5:0.5 A4:2 | B4:2 D#5:2 | F#5:4', 0.85, 64);
    s.drums(s.track('kick', { vol: 0.55 }), 32, intense ? 'X...X...X...X.x.' : 'X.......X.x.....', 0.9);
    s.drums(s.track('snare', { vol: 0.32, rev: 0.2 }), 32, intense ? '....X..x....X.xx' : '....X.......X...', 0.8);
    s.drums(s.track('hat', { vol: 0.28 }), 32, 'xxxxxxxxxxxxxxxx', 0.45);
    s.drums(s.track('taiko', { vol: 0.5, rev: 0.35 }), 32, 'X.....X.....X...', 0.8);
    for (const b of [0, 32, 64, 96]) s.note(s.track('crash', { vol: 0.35, rev: 0.4 }), b, 1, 60, 0.7);
    return s;
  },
  ordo() {
    const s = new Song(68, 8);
    const ch = ['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Ab', 'Db', 'G'];
    s.pads(s.track('choir', { vol: 0.32, rev: 0.75, opts: { att: 1.5 } }), ch, 3, 0.8);
    s.pads(s.track('strings', { vol: 0.25, rev: 0.6, opts: { cut: 1000, att: 1.0 } }), ch, 2, 0.8);
    s.mel(s.track('bell', { vol: 0.32, rev: 0.8, pan: 0.2, opts: { ratio: 2.76, index: 3, decay: 0.8 } }), 'G5:2 Eb5:1 C5:1 | Eb5:2 Ab5:2 | F5:2 C5:1 Ab4:1 | B4:4 | G5:2 Eb5:1 C5:1 | C6:2 Ab5:2 | Db6:2 F5:2 | B5:4', 0.6);
    s.bassline(s.track('bass', { vol: 0.3, opts: { cut: 250 } }), ch, [[0, 4, 1]], 1, 0.8);
    return s;
  },
  ending() {
    const s = new Song(76, 24);
    const ch = ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C', 'Dm', 'Am', 'Bb', 'F', 'Gm', 'C', 'F', 'F', 'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'];
    s.arp(s.track('epiano', { vol: 0.4, rev: 0.4, pan: -0.15 }), ch, [0, 1, 2, 4, 2, 1, 2, 1], 0.5, 3, 0.65);
    s.pads(s.track('strings', { vol: 0.26, rev: 0.5, pan: 0.25 }), ch, 3, 0.75);
    s.bassline(s.track('bass', { vol: 0.32, opts: { cut: 400 } }), ch, [[0, 2, 1], [2, 2, 5]], 2, 0.7);
    s.mel(s.track('flute', { vol: 0.45, rev: 0.5 }), 'A5:1.5 G5:0.5 F5:1 C5:1 | E5:1.5 F5:0.5 G5:2 | F5:1.5 E5:0.5 D5:1 A4:1 | D5:1 F5:1 Bb5:2 | A5:1.5 G5:0.5 F5:1 A5:1 | G5:1 E5:1 C5:2 | D5:1 F5:1 A5:1 G5:1 | G5:4 | A5:1.5 F5:0.5 D6:2 | C6:1.5 A5:0.5 E5:2 | F5:1 Bb5:1 D6:1 C6:1 | A5:3 r:1', 0.8, 0);
    s.mel(s.track('strings', { vol: 0.34, rev: 0.5, pan: -0.1, opts: { att: 0.15 } }), 'Bb5:1.5 A5:0.5 G5:1 D5:1 | E5:1 G5:1 C6:2 | A5:2 F5:2 | F5:4 | D6:1.5 C6:0.5 Bb5:2 | C6:1.5 Bb5:0.5 A5:1 G5:1 | A5:1.5 G5:0.5 E5:2 | F5:1 A5:1 D6:2 | D6:1 C6:1 Bb5:1 A5:1 | G5:2 E5:1 G5:1 | F5:2 A5:1 C6:1 | F6:4', 0.75, 48);
    return s;
  },
  victory() {
    const s = new Song(120, 4);
    const b = s.track('brass', { vol: 0.5, rev: 0.4 });
    s.mel(b, 'C5:0.33 E5:0.33 G5:0.34 C6:1 r:0.5 A5:0.5 B5:0.5 | C6:3', 0.9);
    s.pads(s.track('strings', { vol: 0.3, rev: 0.5 }), ['F', 'C', 'C', 'C'], 4, 0.8);
    const t = s.track('tom', { vol: 0.5 }); [0, 0.33, 0.66, 1, 3].forEach((x) => s.note(t, x, 0.1, 45, 0.8));
    s.note(s.track('crash', { vol: 0.4, rev: 0.5 }), 4, 1, 60, 0.8);
    return s;
  },
};
// ===================================================================== SFX
function buf(sec) { return new Float32Array(Math.floor(SR * sec)); }
function env(t, a, d) { return t < a ? t / a : Math.exp(-(t - a) * d); }
function whoosh(sec, f0, f1, q = 1.2, amp = 0.8) { const o = buf(sec); const bp = new Biquad('bp', f0, q); for (let i = 0; i < o.length; i++) { const t = i / SR, u = t / sec; if (i % 32 === 0) bp.set('bp', f0 + (f1 - f0) * u, q); o[i] = bp.p(noise()) * Math.sin(Math.PI * Math.pow(u, 0.7)) * amp; } return o; }
function add(a, b, g = 1, off = 0) { const n = Math.max(a.length, b.length + off); const o = new Float32Array(n); o.set(a); for (let i = 0; i < b.length; i++) o[i + off] += b[i] * g; return o; }
function tone(sec, f, type = 'sine', a = 0.002, d = 8, amp = 0.6, glide = 1) { const o = buf(sec); const os = new Osc(type); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = os.step(f * Math.pow(glide, t / sec)) * env(t, a, d) * amp; } return o; }
function metal(sec, freqs, decay = 6, amp = 0.5) { const o = buf(sec); const ph = freqs.map(() => rnd()); for (let i = 0; i < o.length; i++) { const t = i / SR; let v = 0; freqs.forEach((f, k) => { ph[k] += f / SR; v += Math.sin(2 * Math.PI * ph[k]) * Math.exp(-t * decay * (1 + k * 0.4)); }); o[i] = v / freqs.length * amp * Math.min(1, t / 0.001); } return o; }
function thump(sec, f0, f1, d = 14, amp = 0.9) { const o = buf(sec); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += (f1 + (f0 - f1) * Math.exp(-t * 30)) / SR; o[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * d) * amp; } return o; }
function noiseBurst(sec, type, f, d, amp = 0.6) { const o = buf(sec); const flt = new Biquad(type, f, 0.8); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = flt.p(noise()) * Math.exp(-t * d) * amp; } return o; }
function arpBell(notes, step, ratio = 3.5, decay = 2.5, amp = 0.4) { let o = buf(step * notes.length + 1.2); notes.forEach((n, i) => { o = add(o, INST.bell(mtof(n2m(n)), 0.1, amp, { ratio, decay, ring: 1.2 }), 1, Math.floor(i * step * SR)); }); return o; }
function revMono(x, wet = 0.25) { const [l] = reverb(x, x, 0.8, 0.3, wet); return l; }
const sfx = {
  swing: () => whoosh(0.2, 3200, 700, 1.0, 0.9),
  swing_heavy: () => add(whoosh(0.3, 2200, 400, 0.9, 1), thump(0.3, 90, 50, 10, 0.2)),
  whiff: () => whoosh(0.14, 2600, 1200, 1.4, 0.4),
  hit: () => add(add(noiseBurst(0.18, 'lp', 2600, 30, 0.8), thump(0.2, 160, 60, 18, 0.8)), noiseBurst(0.02, 'hp', 4000, 200, 0.5)),
  hit_crit: () => add(add(sfx.hit(), metal(0.5, [1320, 2120, 3350], 9, 0.45)), whoosh(0.15, 5000, 2000, 1.5, 0.3)),
  guard: () => add(metal(0.7, [523, 1310, 2471, 3803, 5120], 5, 0.7), noiseBurst(0.05, 'hp', 3000, 80, 0.6)),
  parry: () => revMono(add(add(metal(1.2, [1046, 1568, 2637, 3951], 2.5, 0.6), whoosh(0.35, 1500, 6000, 1.5, 0.4)), arpBell(['E6', 'B6'], 0.08, 3.5, 3, 0.3), 1, 2000), 0.35),
  hurt: () => add(thump(0.25, 140, 55, 12, 0.9), noiseBurst(0.2, 'lp', 900, 18, 0.5)),
  dodge: () => whoosh(0.26, 1200, 4800, 1.0, 0.7),
  dash: () => add(whoosh(0.3, 800, 5200, 0.8, 0.9), tone(0.3, 300, 'saw', 0.01, 10, 0.08, 3)),
  art: () => revMono(add(arpBell(['A5', 'C#6', 'E6', 'A6'], 0.05, 3.5, 3, 0.3), whoosh(0.5, 2000, 8000, 2, 0.3)), 0.3),
  slam: () => add(thump(0.8, 90, 30, 4, 1.0), noiseBurst(0.7, 'lp', 600, 5, 0.7)),
  roar: () => { const o = buf(1.6); const s1 = new Osc('saw'), s2 = new Osc('saw'); const f1 = new Biquad('bp', 600, 3), f2 = new Biquad('bp', 1100, 4), lp = new Biquad('lp', 1800); for (let i = 0; i < o.length; i++) { const t = i / SR; const f = 85 + 40 * Math.sin(t * 9) * Math.exp(-t) + 30 * (1 - t / 1.6); const v = s1.step(f) + s2.step(f * 1.5) * 0.5 + noise() * 0.6; o[i] = lp.p(f1.p(v) + f2.p(v) * 0.6) * Math.min(1, t / 0.15) * Math.max(0, 1 - Math.pow(t / 1.6, 2)) * 1.6; } return revMono(o, 0.3); },
  boss_intro: () => revMono(add(thump(1.5, 70, 35, 2.5, 1), noiseBurst(1.2, 'lp', 400, 3, 0.5)), 0.5),
  windup: () => tone(0.18, 500, 'tri', 0.01, 12, 0.18, 1.8),
  boss_windup: () => add(tone(0.4, 180, 'saw', 0.02, 6, 0.12, 2), whoosh(0.4, 400, 1800, 1, 0.3)),
  enemy_swing: () => whoosh(0.22, 2000, 500, 1.0, 0.7),
  throw: () => whoosh(0.18, 4000, 2500, 2, 0.6),
  magic: () => { const o = buf(0.5); let pc = 0, pm = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; const f = 1400 * Math.exp(-t * 3); pc += f / SR; pm += f * 2 / SR; o[i] = Math.sin(2 * Math.PI * pc + 2 * Math.sin(2 * Math.PI * pm)) * Math.exp(-t * 6) * 0.4; } return o; },
  kill: () => add(thump(0.12, 300, 120, 30, 0.5), arpBell(['E6', 'G#6'], 0.05, 2, 6, 0.18)),
  vanish: () => revMono(add(whoosh(0.7, 6000, 1500, 2, 0.3), arpBell(['B6', 'G#6', 'E6'], 0.06, 3.5, 5, 0.12)), 0.3),
  levelup: () => revMono(add(arpBell(['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.07, 2, 1.8, 0.35), INST.brass(mtof(n2m('C5')), 0.6, 0.25), 1, Math.floor(0.42 * SR)), 0.35),
  quest: () => revMono(arpBell(['G5', 'D6'], 0.12, 2, 2.5, 0.35), 0.3),
  fanfare: () => revMono(add(add(INST.brass(mtof(n2m('G4')), 0.18, 0.35), INST.brass(mtof(n2m('C5')), 0.18, 0.35), 1, Math.floor(0.2 * SR)), INST.brass(mtof(n2m('E5')), 0.7, 0.4), 1, Math.floor(0.4 * SR)), 0.35),
  potion: () => { let o = buf(0.7); for (let k = 0; k < 6; k++) o = add(o, tone(0.08, 500 + rnd() * 600, 'sine', 0.002, 40, 0.25, 1.6), 1, Math.floor(k * 0.07 * SR)); return add(o, arpBell(['C6', 'G6'], 0.08, 2, 4, 0.2), 1, Math.floor(0.45 * SR)); },
  heal: () => revMono(arpBell(['C6', 'E6', 'G6', 'C7'], 0.06, 2, 3, 0.25), 0.4),
  coin: () => add(metal(0.3, [1975, 2960], 10, 0.4), metal(0.4, [2637, 3951], 9, 0.4), 1, Math.floor(0.07 * SR)),
  equip: () => add(noiseBurst(0.15, 'bp', 2500, 25, 0.5), metal(0.25, [880, 1760], 18, 0.3), 1, 1500),
  upgrade: () => revMono(add(arpBell(['G5', 'C6', 'E6', 'G6', 'C7'], 0.045, 3, 3, 0.25), whoosh(0.4, 1500, 7000, 2, 0.25)), 0.35),
  anvil: () => add(metal(0.6, [800, 1650, 2790, 4120], 7, 0.75), noiseBurst(0.03, 'hp', 2500, 150, 0.6)),
  chest: () => add(add(tone(0.25, 180, 'saw', 0.02, 6, 0.08, 1.4), noiseBurst(0.2, 'bp', 800, 15, 0.3)), arpBell(['E6', 'G#6', 'B6', 'E7'], 0.05, 3.5, 3, 0.22), 1, Math.floor(0.2 * SR)),
  fire: () => { const o = add(whoosh(0.6, 400, 1600, 0.8, 0.8), noiseBurst(0.8, 'lp', 1200, 3, 0.3)); for (let k = 0; k < 10; k++) { const p = Math.floor(rnd() * o.length * 0.9); for (let i = 0; i < 200; i++) o[p + i] += noise() * Math.exp(-i / 40) * 0.5; } return o; },
  ui_ok: () => tone(0.07, 1320, 'tri', 0.002, 40, 0.25),
  ui_open: () => add(tone(0.12, 660, 'tri', 0.004, 20, 0.2, 1.5), whoosh(0.12, 1500, 4000, 2, 0.15)),
  ui_close: () => add(tone(0.12, 990, 'tri', 0.004, 20, 0.2, 0.66), whoosh(0.12, 4000, 1500, 2, 0.15)),
  deny: () => add(tone(0.09, 160, 'sq', 0.002, 20, 0.15), tone(0.09, 140, 'sq', 0.002, 20, 0.15), 1, Math.floor(0.1 * SR)),
  rustle: () => { const o = add(whoosh(0.34, 3400, 5600, 0.7, 0.55), whoosh(0.26, 5200, 2600, 0.9, 0.45), 1, Math.floor(0.16 * SR)); for (let i = 0; i < o.length; i++) o[i] *= 0.62 + 0.38 * Math.sin(i / SR * 2 * Math.PI * 17 + Math.sin(i / SR * 40)); return o; }, // tall grass (v0.11)
  creak: () => { const o = buf(0.95), bp = new Biquad('bp', 420, 9), b2 = new Biquad('bp', 980, 7); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, f = 26 + 34 * Math.sin(t * 3.1) + 9 * Math.sin(t * 23); ph += f / SR; const click = ph >= 1 ? 1 : 0; if (click) ph -= 1; const x = click * (0.7 + 0.3 * Math.sin(t * 61)); if (i % 64 === 0) { bp.set('bp', 380 + 160 * Math.sin(t * 4.2), 9); b2.set('bp', 900 + 340 * Math.sin(t * 3.4), 7); } o[i] = (bp.p(x) * 5 + b2.p(x) * 3.2) * Math.sin(Math.PI * Math.min(1, t / 0.95)); } return revMono(o, 0.22); }, // wood under strain (v0.18)
  bow: () => add(tone(0.16, 190, 'tri', 0.002, 26, 0.5, 0.7), whoosh(0.2, 2600, 900, 1.2, 0.6)), // a bowstring let go (v0.18)
  step: () => add(noiseBurst(0.08, 'lp', 700, 40, 0.6), thump(0.06, 120, 60, 40, 0.3)),
  blip: () => tone(0.035, 900, 'sq', 0.001, 60, 0.12),
  bell: () => revMono(add(INST.bell(mtof(n2m('G3')), 0.1, 0.6, { ratio: 2.76, index: 4, decay: 0.45, ring: 3.5 }), INST.bell(mtof(n2m('G4')), 0.1, 0.25, { ratio: 2.76, index: 2, decay: 0.7, ring: 3.5 })), 0.45),
  ordo_appear: () => { const o = buf(3.2); const os = [new Osc('saw'), new Osc('saw'), new Osc('sine')]; const lp = new Biquad('lp', 400, 2); for (let i = 0; i < o.length; i++) { const t = i / SR; if (i % 64 === 0) lp.set('lp', 300 + 1600 * Math.sin(Math.PI * t / 3.2), 3); const v = os[0].step(55) + os[1].step(55.4) + os[2].step(110) * 0.5; o[i] = lp.p(v) * Math.sin(Math.PI * Math.min(1, t / 3.2)) * 0.45; } return revMono(add(o, arpBell(['C6', 'G6', 'D7'], 0.3, 2.76, 1.5, 0.15), 1, Math.floor(0.8 * SR)), 0.5); },
  down: () => revMono(add(add(tone(0.5, 440, 'tri', 0.01, 3, 0.3), tone(0.5, 330, 'tri', 0.01, 3, 0.3), 1, Math.floor(0.3 * SR)), tone(1.2, 220, 'tri', 0.01, 2, 0.3, 0.8), 1, Math.floor(0.6 * SR)), 0.4),
  result: () => arpBell(['A5', 'E6'], 0.07, 2, 5, 0.22),
  warp: () => revMono(add(whoosh(0.8, 500, 6000, 1.2, 0.6), arpBell(['C6', 'F6', 'A6', 'C7'], 0.08, 3.5, 3, 0.2), 1, 3000), 0.4),
};
// ===================================================================== run
const t0 = Date.now();
for (const [name, fn] of Object.entries(sfx)) { if (only && only !== name && only !== 'sfx') continue; let x = fn(); x = Float32Array.from(x); normalize([x], name === 'step' || name === 'blip' ? 0.6 : 0.85); const pad = new Float32Array(x.length + 600); pad.set(x); encode('sfx_' + name, [pad], 'sfx'); manifest.sfx.push(name); }
for (const [name, fn] of Object.entries({ ...songs, boss2: () => songs.boss(true) })) {
  if (only && only !== name && only !== 'music') continue;
  const loop = name !== 'victory';
  const s = name === 'boss' ? songs.boss(false) : fn();
  const [L, R] = s.render(loop);
  encode('bgm_' + name, [L, R], 'music');
  manifest.music[name] = { loop, len: L.length / SR };
  console.log('rendered', name, (L.length / SR).toFixed(1) + 's');
}
if (!only) fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('audio done in', ((Date.now() - t0) / 1000).toFixed(1), 's');
