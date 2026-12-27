// The painted textures of a character (v0.10). Every part of an avatar (coat, trousers, skin, boots ...) asks for a piece of one
// shared picture, sized in metres; the pieces are packed, then drawn with a small set of brushes: flat colours, thin ink lines that
// swell and taper, folds as clean shapes of shade. Coordinates are those of the body part itself (angle round it, height on it), so
// a seam is drawn where it is on the body.
import * as THREE from 'three';
import { mixHex, shadeOf } from '../../core/util.js';

export const inkC = (c, k = 0.74) => mixHex(c, '#1a1420', k); // the line round and on a colour
// how large the pictures are: the player and bosses, the people of the story and enemies, townsfolk (setTexSize: by graphics quality)
export const texSize = { main: 2048, cast: 1024, folk: 640 };
export function setTexSize(q) { Object.assign(texSize, q === 'low' ? { main: 1024, cast: 640, folk: 448 } : q === 'mid' ? { main: 1536, cast: 896, folk: 576 } : { main: 2048, cast: 1024, folk: 640 }); }

export class Atlas {
  constructor(size) { this.size = size; this.list = []; this.by = {}; this.scale = 0; }
  // w, h: size in metres; x, y: body coordinates -> 0..1 across / down the piece; wrap: the left edge meets the right one
  region(key, o) { if (this.by[key]) return this.by[key]; const r = { wrap: false, base: '#ffffff', ...o, key, q: o.q || 1 }; this.by[key] = r; this.list.push(r); return r; }
  // the tallest pieces first, each as high up as it will go (a skyline); the largest scale at which everything fits
  pack() {
    const N = this.size, pad = Math.max(3, N / 340), L = [...this.list].sort((a, b) => b.h * b.q - a.h * a.q || b.w * b.q - a.w * a.q), fit = (s) => {
      let sky = [[0, 0, N]]; // [x, y, width]
      for (const r of L) {
        const w = Math.ceil(r.w * r.q * s + pad * 2), h = Math.ceil(r.h * r.q * s + pad * 2); let best = null; if (w > N) return false;
        for (let i = 0; i < sky.length; i++) { const x = sky[i][0]; if (x + w > N) break; let y = 0, left = w; for (let j = i; left > 0; j++) { y = Math.max(y, sky[j][1]); left -= sky[j][2]; } if (y + h <= N && (!best || y < best[1])) best = [x, y]; }
        if (!best) return false; const [x, y] = best; r.X = x + pad; r.Y = y + pad; r.PW = w - pad * 2; r.PH = h - pad * 2;
        const out = []; let put = false; for (const [a, b, c] of sky) { const e = a + c; if (e <= x || a >= x + w) { if (a >= x + w && !put) { out.push([x, y + h, w]); put = true; } out.push([a, b, c]); continue; } if (a < x) out.push([a, b, x - a]); if (!put) { out.push([x, y + h, w]); put = true; } if (e > x + w) out.push([x + w, b, e - x - w]); } if (!put) out.push([x, y + h, w]); sky = out;
      }
      return true; };
    let lo = 100, hi = 3200; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (fit(m)) lo = m; else hi = m; } if (!fit(lo)) throw new Error('atlas: ' + L.filter((r) => !(r.w * r.h * r.q > 0)).map((r) => r.key + ' ' + r.w + 'x' + r.h)); this.scale = lo; this.pad = pad;
  }
  uv(r, x, y) { return [(r.X + r.PW * r.x(x, y)) / this.size, (r.Y + r.PH * r.y(y, x)) / this.size]; }
  paint() {
    const c = document.createElement('canvas'); c.width = c.height = this.size; const g = c.getContext('2d'), p = this.pad; g.lineJoin = g.lineCap = 'round';
    for (const r of this.list) { g.save(); g.beginPath(); g.rect(r.X - p, r.Y - p, r.PW + p * 2, r.PH + p * 2); g.clip(); g.fillStyle = r.base; g.fillRect(r.X - p, r.Y - p, r.PW + p * 2, r.PH + p * 2);
      for (const d of r.wrap ? [-1, 1, 0] : [0]) { const pen = new Pen(g, r, r.X + d * r.PW, this.scale * r.q); if (d) { g.save(); g.beginPath(); g.rect(r.X - p, r.Y - p, r.PW + p * 2, r.PH + p * 2); g.clip(); } r.paint(pen); if (d) g.restore(); }
      g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.texture = t; return t;
  }
}

// smooth points through a list (Catmull-Rom), n per span
function smooth(P, closed, n = 8) {
  const m = P.length; if (m < 3) return P; const at = (i) => (closed ? P[((i % m) + m) % m] : P[Math.max(0, Math.min(m - 1, i))]), out = [];
  for (let i = 0; i < (closed ? m : m - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  if (!closed) out.push(P[m - 1]); return out;
}

// brushes. Points are [x, y] in body coordinates; widths and small sizes are in millimetres
export class Pen {
  constructor(g, r, X, scale) { this.g = g; this.r = r; this.X = X; this.k = scale / 1000; this.base = r.base; this.tone = r.tone || '#b7b0d0'; }
  p(q) { const r = this.r; return [this.X + r.PW * r.x(q[0], q[1]), r.Y + r.PH * r.y(q[1], q[0])]; }
  mm(p, x, y) { const q = this.p(p); return [q[0] + x * this.k, q[1] + y * this.k]; } // a point x mm to the right and y mm below p
  trace(P, closed) { const g = this.g; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (closed) g.closePath(); }
  shape(pts, o = {}) { let P = pts.map((q) => this.p(q)); if (o.smooth) P = smooth(P, true); this.trace(P, true); }
  fill(pts, c, o = {}) { this.shape(pts, o); this.g.fillStyle = c; this.g.fill(); if (o.ink) this.ink(pts, o.ink, { closed: true, taper: '', smooth: !!o.smooth, c: o.inkc }); }
  all(c) { this.g.fillStyle = c; const r = this.r; this.g.fillRect(this.X - 20, r.Y - 20, r.PW + 40, r.PH + 40); }
  // a line that swells in the middle; taper: which ends run out ('both', 'start', 'end' or '')
  ink(pts, w = 1.6, o = {}) {
    let P = pts.map((q) => this.p(q)); if (o.smooth !== false) P = smooth(P, o.closed); else if (o.closed) P = [...P, P[0]]; if (o.closed && o.smooth !== false) P = [...P, P[0]];
    this.line(P, w * this.k, o);
  }
  line(P, w, o = {}) {
    const g = this.g, n = P.length, L = [0], tp = o.taper ?? 'both'; w = Math.max(w, 0.7); for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[n - 1] || 1;
    g.globalAlpha = o.a ?? 1; g.strokeStyle = g.fillStyle = o.c || inkC(this.base);
    if (!tp) { this.trace(P, false); g.lineWidth = w; if (o.dash) g.setLineDash(o.dash.map((d) => d * this.k)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; return; }
    const A = [], B = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = L[i] / T, h = 0.5 * w * (tp === 'both' ? Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))), 0.6) : tp === 'end' ? Math.pow(Math.max(0.02, 1 - t), 0.55) : Math.pow(Math.max(0.02, t), 0.55)), nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h; A.push([P[i][0] + nx, P[i][1] + ny]); B.push([P[i][0] - nx, P[i][1] - ny]); }
    this.trace([...A, ...B.reverse()], true); g.fill(); g.globalAlpha = 1;
  }
  // shade as one clean shape, laid over what is there; light: the same with a lighter tone
  shade(pts, a = 1, o = {}) { const g = this.g; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; this.fill(pts, o.c || this.tone, { smooth: o.smooth !== false }); g.restore(); }
  light(pts, a = 0.3, o = {}) { const g = this.g; g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = a; this.fill(pts, o.c || '#fff4e2', { smooth: o.smooth !== false }); g.restore(); }
  // a fold: a crescent of shade from a to b (bend and width in mm), with a line along its sharp side
  fold(a, b, bend = 6, w = 7, o = {}) {
    const A = this.p(a), B = this.p(b), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, C = (h) => { const P = []; for (let i = 0; i <= 14; i++) { const t = i / 14, q = 4 * t * (1 - t) * h * this.k, u = Math.pow(t, o.lean || 1); P.push([A[0] + dx * u + nx * q, A[1] + dy * u + ny * q]); } return P; }, g = this.g, o1 = C(bend), i1 = C(bend - w);
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = o.a ?? 0.85; g.fillStyle = o.c || this.tone; this.trace([...o1, ...i1.reverse()], true); g.fill(); g.restore(); if (o.ink !== 0) this.line(o1, (o.ink || 1.3) * this.k, { a: o.ia ?? 0.8, taper: o.taper || 'both', c: o.ic });
  }
  // soft shade running from y0 (full) to y1 (none)
  fade(y0, y1, a = 0.5, c = this.tone) { const g = this.g, r = this.r, A = r.Y + r.PH * r.y(y0, 0), B = r.Y + r.PH * r.y(y1, 0), q = g.createLinearGradient(0, A, 0, B); q.addColorStop(0, c); q.addColorStop(1, '#ffffff'); g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.fillStyle = q; g.fillRect(this.X, Math.min(A, B), r.PW, Math.abs(B - A)); g.restore(); }
  // the shadow something throws below a line y (hard edge), d mm deep
  drop(line, d = 7, a = 0.8) { const P = line.map((q) => this.p(q)), g = this.g; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.fillStyle = this.tone; this.trace([...P, ...P.map((q, i) => [q[0], q[1] + d * this.k * (0.8 + 0.2 * Math.sin(i * 1.7))]).reverse()], true); g.fill(); g.restore(); }
  // a band between two lines given as functions of x (or numbers), with ink on both edges
  band(x0, x1, y0, y1, c, o = {}) { const n = o.n || 24, f = (y, x) => (typeof y === 'function' ? y(x) : y), U = [], D = []; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; U.push([x, f(y1, x)]); D.push([x, f(y0, x)]); } this.fill([...U, ...D.slice().reverse()], c); if (o.ink !== 0) for (const l of [U, D]) this.ink(l, o.ink || 1.5, { taper: '', c: o.inkc || inkC(c), smooth: false }); if (o.drop) this.drop(D, o.drop); return { U, D }; }
  stitch(pts, c, w = 0.9, o = {}) { this.ink(pts, w, { taper: '', c, dash: [3.2, 2.4], a: 0.85, ...o }); }
  dot(q, r, c, o = {}) { const P = this.p(q), g = this.g, k = this.k; g.beginPath(); g.ellipse(P[0], P[1], r * k, r * k * (o.sq || 1), 0, 0, 7); g.fillStyle = c; g.fill(); if (o.ink !== 0) { g.lineWidth = Math.max(0.7, (o.ink || 1) * k); g.strokeStyle = o.inkc || inkC(c); g.stroke(); } if (o.shine !== 0) { g.beginPath(); g.ellipse(P[0] - r * 0.3 * k, P[1] - r * 0.35 * k, r * 0.32 * k, r * 0.26 * k, 0, 0, 7); g.fillStyle = '#ffffff'; g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 1; } }
  // a rectangle w x h mm centred at q, turned by r
  tab(q, w, h, c, o = {}) { const P = this.p(q), g = this.g, k = this.k; g.save(); g.translate(P[0], P[1]); g.rotate(o.r || 0); g.beginPath(); g.roundRect(-w * k / 2, -h * k / 2, w * k, h * k, (o.round || 1.5) * k); if (c) { g.fillStyle = c; g.fill(); } if (o.ink !== 0) { g.lineWidth = Math.max(0.7, (o.ink || 1.3) * k); g.strokeStyle = o.inkc || inkC(c || this.base); g.stroke(); } if (o.in) { g.beginPath(); g.roundRect(-w * k / 2 + 2.2 * k, -h * k / 2 + 2.2 * k, (w - 4.4) * k, (h - 4.4) * k, k); g.lineWidth = Math.max(0.6, 0.8 * k); g.strokeStyle = o.in; g.setLineDash([2.6 * k, 2 * k]); g.stroke(); g.setLineDash([]); } g.restore(); }
  // free drawing around q in millimetres (emblems)
  free(q, fn, o = {}) { const P = this.p(q), g = this.g; g.save(); g.translate(P[0], P[1]); g.scale(this.k * (o.s || 1), this.k * (o.s || 1)); if (o.r) g.rotate(o.r); fn(g); g.restore(); }
}
// a compass star, the badge of the adventurers
export function star(g, c, r = 14, ink = '#2a2230') { g.lineJoin = 'round'; for (const [n, R, q, a0] of [[4, r * 0.72, 0.2, Math.PI / 4], [4, r, 0.24, 0]]) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, l = i % 2 ? R * q * 1.3 : R; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * l, -Math.cos(a) * l); } g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.07; g.strokeStyle = ink; g.stroke(); } g.beginPath(); g.arc(0, 0, r * 0.13, 0, 7); g.fillStyle = shadeOf(c, 0.3); g.fill(); }
