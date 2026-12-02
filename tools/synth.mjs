// Small offline synthesizer used to render all music and sound effects (original compositions).
export const SR = 44100;
let seed = 12345;
export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const noise = () => rnd() * 2 - 1;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function n2m(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }

export class Biquad {
  constructor(type, f, q = 0.707, gain = 0) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q, gain); }
  set(type, f, q = 0.707, gain = 0) {
    f = Math.min(Math.max(f, 10), SR * 0.45);
    const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q); let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else { const A = Math.pow(10, gain / 40); b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  p(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
function polyblep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
export class Osc { constructor(type) { this.type = type; this.ph = rnd(); } step(f) { const dt = f / SR; this.ph += dt; if (this.ph >= 1) this.ph -= 1; const t = this.ph; switch (this.type) { case 'sine': return Math.sin(2 * Math.PI * t); case 'tri': return 1 - 4 * Math.abs(t - 0.5); case 'saw': return 2 * t - 1 - polyblep(t, dt); case 'sq': { let v = t < 0.5 ? 1 : -1; v += polyblep(t, dt); v -= polyblep((t + 0.5) % 1, dt); return v; } } return 0; } }
export function adsr(t, dur, a, d, s, r) { if (t < a) return t / a; if (t < a + d) return 1 - (1 - s) * (t - a) / d; if (t < dur) return s; const k = 1 - (t - dur) / r; return k > 0 ? s * k : 0; }

// ---------------------------------------------------------------- instruments: render(freq, dur, vel) -> Float32Array (mono)
export const INST = {
  pluck(f, dur, vel, o = {}) { // Karplus-Strong lute/harp
    const len = Math.floor(SR * (dur + (o.ring || 1.4))); const out = new Float32Array(len); const N = Math.max(2, Math.round(SR / f)); const buf = new Float32Array(N);
    for (let i = 0; i < N; i++) buf[i] = noise() * (o.soft ? 0.6 : 1); const lp = new Biquad('lp', o.bright || 5200); for (let i = 0; i < N; i++) buf[i] = lp.p(buf[i]);
    let idx = 0; const damp = o.damp || 0.996;
    for (let i = 0; i < len; i++) { const a = buf[idx], b = buf[(idx + 1) % N]; const v = (a + b) * 0.5 * damp; buf[idx] = v; idx = (idx + 1) % N; const rel = i / SR > dur + 0.05 ? Math.max(0, 1 - (i / SR - dur - 0.05) / (o.ring || 1.4)) : 1; out[i] = a * vel * rel; }
    return out;
  },
  strings(f, dur, vel, o = {}) {
    const rel = o.rel || 0.7, len = Math.floor(SR * (dur + rel)); const out = new Float32Array(len); const oscs = [new Osc('saw'), new Osc('saw'), new Osc('saw')]; const det = [1, 1.004, 0.9965]; const lp = new Biquad('lp', o.cut || 2400, 0.7); const lp2 = new Biquad('lp', o.cut || 2400, 0.7);
    const a = o.att ?? 0.22;
    for (let i = 0; i < len; i++) { const t = i / SR; const vib = 1 + Math.sin(2 * Math.PI * 5.2 * t) * 0.0035 * Math.min(1, t / 0.5); let v = 0; for (let k = 0; k < 3; k++) v += oscs[k].step(f * det[k] * vib); v = lp2.p(lp.p(v / 3)); out[i] = v * adsr(t, dur, a, 0.3, 0.85, rel) * vel; }
    return out;
  },
  stacc(f, dur, vel) { return INST.strings(f, Math.min(dur, 0.12), vel, { att: 0.008, rel: 0.12, cut: 3200 }); },
  flute(f, dur, vel, o = {}) {
    const rel = 0.25, len = Math.floor(SR * (dur + rel)); const out = new Float32Array(len); const o1 = new Osc('sine'), o2 = new Osc('sine'), o3 = new Osc('tri'); const bp = new Biquad('bp', f * 2, 2.5);
    for (let i = 0; i < len; i++) { const t = i / SR; const vib = 1 + Math.sin(2 * Math.PI * 5.6 * t) * 0.006 * Math.min(1, Math.max(0, t - 0.25) / 0.4); const ff = f * vib; let v = o1.step(ff) * 0.8 + o2.step(ff * 2) * 0.12 + o3.step(ff) * 0.1 + bp.p(noise()) * 0.08; out[i] = v * adsr(t, dur, 0.05, 0.15, 0.82, rel) * vel; }
    return out;
  },
  brass(f, dur, vel, o = {}) {
    const rel = 0.2, len = Math.floor(SR * (dur + rel)); const out = new Float32Array(len); const s1 = new Osc('saw'), s2 = new Osc('saw'); const lp = new Biquad('lp', 800, 1.2);
    for (let i = 0; i < len; i++) { const t = i / SR; const fe = 600 + 2600 * Math.min(1, t / 0.06) * (0.65 + 0.35 * Math.exp(-t * 3)) * (o.bright || 1); if (i % 32 === 0) lp.set('lp', fe, 1.2); const vib = 1 + Math.sin(2 * Math.PI * 5 * t) * 0.004 * Math.min(1, t / 0.3); let v = (s1.step(f * vib) + s2.step(f * 1.003 * vib)) * 0.5; out[i] = Math.tanh(lp.p(v) * 1.6) * adsr(t, dur, 0.035, 0.1, 0.8, rel) * vel; }
    return out;
  },
  bell(f, dur, vel, o = {}) {
    const ring = o.ring || 2.4, len = Math.floor(SR * (dur + ring)); const out = new Float32Array(len); let pc = rnd(), pm = rnd(); const ratio = o.ratio || 3.5;
    for (let i = 0; i < len; i++) { const t = i / SR; pm += f * ratio / SR; pc += f / SR; const idx = (o.index || 3) * Math.exp(-t * 2.5); const v = Math.sin(2 * Math.PI * pc + idx * Math.sin(2 * Math.PI * pm)); out[i] = v * Math.exp(-t * (o.decay || 1.6)) * Math.min(1, t / 0.002) * vel; }
    return out;
  },
  epiano(f, dur, vel) {
    const len = Math.floor(SR * (dur + 1.2)); const out = new Float32Array(len); let pc = 0, pm = 0;
    for (let i = 0; i < len; i++) { const t = i / SR; pm += f / SR; pc += f / SR; const idx = 1.6 * Math.exp(-t * 4); const env = Math.exp(-t * 1.1) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.4) : 1) * Math.min(1, t / 0.003); out[i] = (Math.sin(2 * Math.PI * pc + idx * Math.sin(2 * Math.PI * pm)) + 0.25 * Math.sin(4 * Math.PI * pc)) * env * vel; }
    return out;
  },
  bass(f, dur, vel, o = {}) {
    const rel = 0.12, len = Math.floor(SR * (dur + rel)); const out = new Float32Array(len); const s = new Osc('saw'), sub = new Osc('sine'); const lp = new Biquad('lp', o.cut || 700, 1.0);
    for (let i = 0; i < len; i++) { const t = i / SR; if (i % 64 === 0) lp.set('lp', (o.cut || 700) * (0.5 + Math.exp(-t * 8)), 1.0); out[i] = (lp.p(s.step(f)) * 0.6 + sub.step(f) * 0.6) * adsr(t, dur, 0.005, 0.15, 0.7, rel) * vel; }
    return out;
  },
  choir(f, dur, vel, o = {}) {
    const rel = 0.9, len = Math.floor(SR * (dur + rel)); const out = new Float32Array(len); const oscs = [new Osc('saw'), new Osc('saw'), new Osc('saw')]; const det = [1, 1.006, 0.994];
    const forms = o.vowel === 'o' ? [[450, 8], [800, 9], [2830, 12]] : [[730, 8], [1090, 9], [2440, 12]]; const fb = forms.map(([fr, q]) => new Biquad('bp', fr, q));
    for (let i = 0; i < len; i++) { const t = i / SR; const vib = 1 + Math.sin(2 * Math.PI * 4.8 * t + 1) * 0.005; let v = 0; for (let k = 0; k < 3; k++) v += oscs[k].step(f * det[k] * vib); v /= 3; const y = fb[0].p(v) * 1.0 + fb[1].p(v) * 0.6 + fb[2].p(v) * 0.25; out[i] = y * 2.2 * adsr(t, dur, o.att || 0.5, 0.3, 0.9, rel) * vel; }
    return out;
  },
  // ---- drums
  kick(f, dur, vel) { const len = Math.floor(SR * 0.45); const out = new Float32Array(len); let ph = 0; for (let i = 0; i < len; i++) { const t = i / SR; const fr = 45 + 110 * Math.exp(-t * 32); ph += fr / SR; out[i] = (Math.sin(2 * Math.PI * ph) * Math.exp(-t * 7) + noise() * Math.exp(-t * 300) * 0.3) * vel; } return out; },
  snare(f, dur, vel) { const len = Math.floor(SR * 0.3); const out = new Float32Array(len); const bp = new Biquad('bp', 1900, 0.8); let ph = 0; for (let i = 0; i < len; i++) { const t = i / SR; ph += 190 / SR; out[i] = (bp.p(noise()) * Math.exp(-t * 16) * 1.3 + Math.sin(2 * Math.PI * ph) * Math.exp(-t * 22) * 0.5) * vel; } return out; },
  hat(f, dur, vel) { const len = Math.floor(SR * 0.08); const out = new Float32Array(len); const hp = new Biquad('hp', 7500, 0.9); for (let i = 0; i < len; i++) { const t = i / SR; out[i] = hp.p(noise()) * Math.exp(-t * 60) * vel * 0.6; } return out; },
  tom(f, dur, vel) { const len = Math.floor(SR * 0.6); const out = new Float32Array(len); let ph = 0; const lp = new Biquad('lp', 900); for (let i = 0; i < len; i++) { const t = i / SR; const fr = f * (1 + 0.6 * Math.exp(-t * 18)); ph += fr / SR; out[i] = (Math.sin(2 * Math.PI * ph) * Math.exp(-t * 6) + lp.p(noise()) * Math.exp(-t * 30) * 0.4) * vel; } return out; },
  taiko(f, dur, vel) { const len = Math.floor(SR * 0.9); const out = new Float32Array(len); let ph = 0; const lp = new Biquad('lp', 600); for (let i = 0; i < len; i++) { const t = i / SR; const fr = 70 * (1 + 0.8 * Math.exp(-t * 14)); ph += fr / SR; out[i] = (Math.sin(2 * Math.PI * ph) * Math.exp(-t * 4.5) * 1.2 + lp.p(noise()) * Math.exp(-t * 18) * 0.6) * vel; } return out; },
  crash(f, dur, vel) { const len = Math.floor(SR * 2.2); const out = new Float32Array(len); const hp = new Biquad('hp', 4000, 0.6); for (let i = 0; i < len; i++) { const t = i / SR; out[i] = hp.p(noise()) * Math.exp(-t * 1.8) * vel * 0.5; } return out; },
  shaker(f, dur, vel) { const len = Math.floor(SR * 0.12); const out = new Float32Array(len); const bp = new Biquad('bp', 6000, 1.5); for (let i = 0; i < len; i++) { const t = i / SR; out[i] = bp.p(noise()) * Math.sin(Math.PI * Math.min(1, t / 0.12)) * vel * 0.8; } return out; },
};

// ---------------------------------------------------------------- reverb (Freeverb-style)
class Comb { constructor(n, fb, damp) { this.b = new Float32Array(n); this.i = 0; this.fb = fb; this.d = damp; this.f = 0; } p(x) { const y = this.b[this.i]; this.f = y * (1 - this.d) + this.f * this.d; this.b[this.i] = x + this.f * this.fb; this.i = (this.i + 1) % this.b.length; return y; } }
class AP { constructor(n) { this.b = new Float32Array(n); this.i = 0; } p(x) { const y = this.b[this.i]; const o = -x + y; this.b[this.i] = x + y * 0.5; this.i = (this.i + 1) % this.b.length; return o; } }
export function reverb(L, R, room = 0.84, damp = 0.25, wet = 0.3) {
  const CT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], AT = [556, 441, 341, 225];
  const mk = (sp) => ({ c: CT.map((n) => new Comb(n + sp, room, damp)), a: AT.map((n) => new AP(n + sp)) });
  const l = mk(0), r = mk(23); const n = L.length; const oL = new Float32Array(n), oR = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (L[i] + R[i]) * 0.015; let yl = 0, yr = 0; for (let k = 0; k < 8; k++) { yl += l.c[k].p(x); yr += r.c[k].p(x); } for (let k = 0; k < 4; k++) { yl = l.a[k].p(yl); yr = r.a[k].p(yr); } oL[i] = L[i] + yl * wet * 3; oR[i] = R[i] + yr * wet * 3; }
  return [oL, oR];
}

// ---------------------------------------------------------------- song rendering
const CHORD = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], dim: [0, 3, 6], add9: [0, 4, 7, 14] };
export function chordTones(sym) { const m = /^([A-G][#b]?)(.*)$/.exec(sym); const root = n2m(m[1] + '3') % 12; return { root, iv: CHORD[m[2]] || CHORD[''] }; }
export function parseMel(str, startBeat = 0) { const out = []; let b = startBeat; for (const tok of str.trim().split(/\s+/)) { if (tok === '|') continue; const [n, d] = tok.split(':'); const dur = Number(d); if (n !== 'r') out.push([b, dur, n2m(n)]); b += dur; } return out; }

export class Song {
  constructor(bpm, bars, beatsPerBar = 4) { this.bpm = bpm; this.bars = bars; this.bpb = beatsPerBar; this.spb = 60 / bpm; this.len = bars * beatsPerBar * this.spb; this.tracks = []; }
  track(inst, o = {}) { const t = { inst, notes: [], vol: o.vol ?? 0.5, pan: o.pan ?? 0, rev: o.rev ?? 0.25, opts: o.opts || {} }; this.tracks.push(t); return t; }
  note(t, beat, dur, midi, vel = 1) { t.notes.push([beat, dur, midi, vel]); }
  render(loop = true) {
    // render twice the length when looping so reverb tails wrap seamlessly; keep the second pass
    const total = Math.ceil(SR * this.len * (loop ? 2 : 1) + SR * 4);
    const dryL = new Float32Array(total), dryR = new Float32Array(total), sendL = new Float32Array(total), sendR = new Float32Array(total);
    const passes = loop ? [0, 1] : [0];
    for (const tr of this.tracks) {
      const gl = Math.cos((tr.pan + 1) * Math.PI / 4), gr = Math.sin((tr.pan + 1) * Math.PI / 4);
      for (const pass of passes) for (const [beat, dur, midi, vel] of tr.notes) {
        const t0 = (beat * this.spb + pass * this.len); const buf = INST[tr.inst](mtof(midi), dur * this.spb, vel * tr.vol, tr.opts);
        const s0 = Math.floor(t0 * SR);
        for (let i = 0; i < buf.length && s0 + i < total; i++) { const v = buf[i]; dryL[s0 + i] += v * gl; dryR[s0 + i] += v * gr; sendL[s0 + i] += v * gl * tr.rev; sendR[s0 + i] += v * gr * tr.rev; }
      }
    }
    const [wl, wr] = reverb(sendL, sendR, 0.86, 0.3, 0.35);
    for (let i = 0; i < total; i++) { dryL[i] += wl[i] - sendL[i]; dryR[i] += wr[i] - sendR[i]; }
    const start = loop ? Math.floor(SR * this.len) : 0, n = loop ? Math.floor(SR * this.len) : total - SR * 2;
    const L = dryL.slice(start, start + n), R = dryR.slice(start, start + n);
    normalize([L, R], 0.89);
    return [L, R];
  }
  // helpers
  pads(t, chords, octave = 4, vel = 0.5, beatsEach = this.bpb) { chords.forEach((c, bi) => { const { root, iv } = chordTones(c); for (const k of iv.slice(0, 3)) this.note(t, bi * beatsEach, beatsEach, 12 * (octave + 1) + root + k, vel); }); }
  arp(t, chords, pattern, step, octave = 4, vel = 0.6, beatsEach = this.bpb) {
    chords.forEach((c, bi) => { const { root, iv } = chordTones(c); const tones = []; for (let o = 0; o < 3; o++) for (const k of iv) tones.push(12 * (octave + 1) + root + k + 12 * o); const n = Math.round(beatsEach / step); for (let i = 0; i < n; i++) { const p = pattern[i % pattern.length]; if (p === null) continue; this.note(t, bi * beatsEach + i * step, step * 1.5, tones[p], vel * (i % 4 === 0 ? 1 : 0.8)); } });
  }
  bassline(t, chords, rhythm, octave = 2, vel = 0.8, beatsEach = this.bpb) { chords.forEach((c, bi) => { const { root, iv } = chordTones(c); for (const [b, d, deg] of rhythm) { const off = deg === 5 ? iv[2] : deg === 8 ? 12 : deg === 3 ? iv[1] : 0; this.note(t, bi * beatsEach + b, d, 12 * (octave + 1) + root + off, vel); } }); }
  drums(t, bars, pattern, vel = 0.8, from = 0) { const steps = pattern.length; for (let b = from; b < bars; b++) for (let i = 0; i < steps; i++) { const ch = pattern[i]; if (ch === '.') continue; this.note(t, b * this.bpb + i * this.bpb / steps, 0.1, 60, vel * (ch === 'X' ? 1 : 0.65)); } }
  mel(t, str, vel = 0.8, start = 0) { for (const [b, d, m] of parseMel(str, start)) this.note(t, b, d, m, vel); }
}
export function normalize(chs, peak = 0.9) { let m = 0; for (const c of chs) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i])); if (m > 0) { const k = peak / m; for (const c of chs) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] * k * 1.05) / Math.tanh(1.05); } }
export function wav(chs) {
  const n = chs[0].length, nc = chs.length; const buf = Buffer.alloc(44 + n * nc * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * nc * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(nc, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * nc * 2, 28); buf.writeUInt16LE(nc * 2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * nc * 2, 40);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(chs[c][i] * 32767))), o); o += 2; }
  return buf;
}
