// Procedural environment textures. v0.7: painted at twice the size, every stone, plank and tile with its own lit edge, shade, chips and grain.
import * as THREE from 'three';
import { RNG, shadeOf, lightOf, mixHex } from '../core/util.js';

const cache = new Map();
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function cached(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }
// a canvas of w x h units painted at k pixels per unit
function paint(w, h, k = 2) { const c = canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; return [c, g]; }
// draw fn at x and at every copy of it that wraps over the edges of a w x h tile (rad: its size); each copy gets the same dice
function wrap(g, w, h, x, y, rad, seed, fn) { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox + rad > 0 && x + ox - rad < w && y + oy + rad > 0 && y + oy - rad < h) { g.save(); g.translate(x + ox, y + oy); fn(new RNG(seed)); g.restore(); } }
const dabs = (g, r, n, x, y, w, h, s0, s1, a0, a1, dark = '40,24,50', light = '255,250,235') => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r.chance(0.5) ? dark : light},${r.range(a0, a1)})`; g.beginPath(); g.ellipse(x + r.range(0, w), y + r.range(0, h), r.range(s0, s1), r.range(s0, s1) * 0.6, r.range(0, 3), 0, 7); g.fill(); } };
function crack(g, r, x, y, len, a, w = 0.7, col = 'rgba(30,16,36,0.5)') { const P = [[x, y]]; for (let k = 0; k < 4; k++) { a += r.range(-0.7, 0.7); x += Math.cos(a) * len / 4; y += Math.sin(a) * len / 4; P.push([x, y]); } const go = (dx, dy, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); P.forEach(([px, py], i) => (i ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy))); g.stroke(); }; go(0.6, 0.7, 'rgba(255,255,255,0.16)', w); go(0, 0, col, w); if (len > 14) { const [bx, by] = P[2]; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + 1.1) * len * 0.3, by + Math.sin(a + 1.1) * len * 0.3); g.stroke(); } }
// one stone in units (0, 0)-(w, h): an uneven outline, a lit upper edge, a shaded foot, chisel marks, chips and the odd crack
function stone(g, r, w, h, col, o = {}) {
  const c = o.c ?? Math.min(w, h) * 0.14, j = o.j ?? 0.9, J = () => r.range(-j, j), P = [[c, 0], [w * 0.5, J() * 0.5], [w - c, 0], [w, c], [w + J() * 0.5, h * 0.5], [w, h - c], [w - c, h], [w * 0.5, h + J() * 0.5], [c, h], [0, h - c], [J() * 0.5, h * 0.5], [0, c]].map(([x, y]) => [x + J(), y + J()]);
  const path = () => { g.beginPath(); if (o.round) { const n = P.length; g.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2); P.forEach((p, i) => { const q = P[(i + 1) % n]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }); } else P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  if (o.drop !== 0) { g.save(); g.translate(0.4, 1.3); g.fillStyle = 'rgba(24,10,30,0.3)'; path(); g.fill(); g.restore(); }
  g.fillStyle = col; path(); g.fill(); g.save(); g.clip(); const k = o.k ?? 1;
  const gr = g.createLinearGradient(0, 0, w * 0.15, h); gr.addColorStop(0, `rgba(255,252,240,${0.2 * k})`); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(36,20,56,${0.2 * k})`); g.fillStyle = gr; g.fillRect(-3, -3, w + 6, h + 6);
  dabs(g, r, Math.round((w * h) / 110) + 2, 0, 0, w, h, 1.5, Math.min(w, h) * 0.28, 0.03 * k, 0.085 * k);
  for (let i = 0; i < (w * h) / 170; i++) { const x = r.range(1, w - 3), y = r.range(1, h - 2), l = r.range(1.5, 4.5); g.strokeStyle = r.chance(0.6) ? `rgba(36,20,46,${0.16 * k})` : `rgba(255,255,255,${0.17 * k})`; g.lineWidth = 0.55; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + r.range(-1.2, 1.2)); g.stroke(); }
  if (r.chance(o.cracks ?? 0.16)) crack(g, r, r.range(w * 0.2, w * 0.8), 0, h * r.range(0.5, 0.9), 1.5 + r.range(-0.3, 0.3));
  g.lineWidth = 1.7; g.strokeStyle = `rgba(255,252,238,${0.34 * k})`; g.save(); g.translate(0.9, 0.9); path(); g.stroke(); g.restore(); g.strokeStyle = `rgba(34,16,46,${0.3 * k})`; g.save(); g.translate(-0.8, -0.9); path(); g.stroke(); g.restore(); // (the lower right of the first line is painted over by the second)
  const e = g.createLinearGradient(0, 0, 0, h); e.addColorStop(0, 'rgba(255,252,238,0.16)'); e.addColorStop(Math.min(0.5, 3.4 / h), 'rgba(255,252,238,0)'); g.fillStyle = e; g.fillRect(-3, -3, w + 6, h + 6);
  if (o.moss && r.chance(o.moss)) { const mx = r.range(0, w), top = r.chance(0.6); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${r.chance(0.5) ? '96,128,62' : '126,152,78'},${r.range(0.35, 0.65)})`; g.beginPath(); g.ellipse(mx + r.range(-7, 7), top ? r.range(-1, 2.4) : h - r.range(-1, 2.2), r.range(1.4, 3.6), r.range(0.8, 1.9), 0, 0, 7); g.fill(); } }
  g.restore();
}
// wood grain in a board (0, 0)-(w, h) running along its length, with knots and worn edges
function grain(g, r, w, h, o = {}) {
  const v = h >= w, L = v ? h : w, D = v ? w : h, n = Math.round(D / (o.gap || 2.6)), kx = r.chance(o.knots ?? 0.5) ? r.range(L * 0.15, L * 0.85) : -999, ky = r.range(D * 0.3, D * 0.7), ph = r.range(0, 9), k = o.k ?? 1, pt = (a, b) => (v ? [b, a] : [a, b]);
  for (let i = 1; i < n; i++) { const b0 = (i / n) * D; g.strokeStyle = r.chance(0.68) ? `rgba(38,16,24,${r.range(0.1, 0.27) * k})` : `rgba(255,236,206,${r.range(0.1, 0.2) * k})`; g.lineWidth = r.range(0.4, 0.95); g.beginPath(); let on = false; const a0 = r.chance(0.4) ? r.range(0, L * 0.6) : -2, a1 = r.chance(0.4) ? r.range(L * 0.4, L) : L + 2; for (let a = a0; a <= a1; a += 5) { const d = a - kx, s = Math.exp((-d * d) / 60) * (b0 > ky ? 1 : -1) * Math.max(0, 3.2 - Math.abs(b0 - ky) * 0.28), [x, y] = pt(a, b0 + Math.sin(a * 0.045 + ph + i * 0.5) * 0.7 + s); on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } g.stroke(); }
  if (kx > 0) { const [x, y] = pt(kx, ky); for (const [q, c] of [[2.6, 'rgba(46,20,24,0.35)'], [1.7, 'rgba(46,20,24,0.4)'], [0.8, 'rgba(24,8,16,0.55)']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, v ? q * 0.72 : q * 1.3, v ? q * 1.3 : q * 0.72, 0, 0, 7); g.fill(); } }
}
const nail = (g, x, y, q = 1.1, col = '#3a3640') => { g.fillStyle = 'rgba(20,8,20,0.4)'; g.beginPath(); g.arc(x + 0.3, y + 0.6, q * 1.15, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x - q * 0.3, y - q * 0.35, q * 0.34, 0, 7); g.fill(); };
// a squared beam: body, grain, a lit edge and a dark edge, and the shadow it throws
function beamAt(g, r, x, y, w, h, col, o = {}) {
  const v = h >= w; g.fillStyle = 'rgba(40,20,30,0.2)'; g.fillRect(x + (v ? w : 0), y + (v ? 0 : h), v ? 2.6 : w, v ? h : 2.8); g.fillStyle = col; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); grain(g, r, w, h, { gap: 2.4, knots: 0.7, ...o }); g.restore();
  g.fillStyle = 'rgba(255,232,200,0.22)'; v ? g.fillRect(x, y, 1.4, h) : g.fillRect(x, y, w, 1.4); g.fillStyle = 'rgba(24,8,20,0.4)'; v ? g.fillRect(x + w - 1.5, y, 1.5, h) : g.fillRect(x, y + h - 1.6, w, 1.6);
}
function plaster(g, r, wall, w = 256, h = 256) {
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = r.range(0, w), y = r.range(0, h), a = r.range(-0.5, 0.5), l = r.range(8, 26), sd = i, col = r.chance(0.5) ? `rgba(120,86,60,${r.range(0.025, 0.06)})` : `rgba(255,255,250,${r.range(0.06, 0.16)})`, lw = r.range(3, 8); wrap(g, w, h, x, y, l + 8, sd, () => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, a * 8, l / 2, a * 5); g.stroke(); }); } // trowel strokes
  for (let i = 0; i < 160; i++) { g.fillStyle = r.chance(0.6) ? 'rgba(110,80,60,0.12)' : 'rgba(255,255,255,0.3)'; g.fillRect(r.range(0, w), r.range(0, h), r.range(0.5, 1.2), r.range(0.5, 1)); }
}

export function groundDetail() {
  return cached('ground', () => {
    const S = 256, [c, g] = paint(S, S, 4), r = new RNG(7); // (multiplied with the ground colour, so it stays close to white)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(16, 52), a = r.range(0.006, 0.02), rot = r.range(0, 3); wrap(g, S, S, x, y, q, i, () => { g.fillStyle = `rgba(20,34,40,${a})`; g.beginPath(); g.ellipse(0, 0, q, q * 0.62, rot, 0, 7); g.fill(); }); }
    // short brush strokes in tufts: read as cropped grass on green ground, as ripples and grit elsewhere
    for (let i = 0; i < 430; i++) { const x = r.range(0, S), y = r.range(0, S), n = 2 + Math.floor(r.next() * 4), lite = r.chance(0.42), a = r.range(0.07, 0.17), l = r.range(1.6, 4.2); wrap(g, S, S, x, y, 8, i + 9, (q) => { g.strokeStyle = lite ? `rgba(255,255,255,${a * 2.4})` : `rgba(26,22,58,${a})`; g.lineWidth = 0.55; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 1.25 + q.range(-0.3, 0.3); g.beginPath(); g.moveTo(u * 0.8, 0); g.quadraticCurveTo(u, -l * 0.5, u * 1.7 + q.range(-0.5, 0.5), -l * q.range(0.7, 1.1)); g.stroke(); } }); }
    for (let i = 0; i < 120; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(0.5, 1.7), rot = r.range(0, 3); wrap(g, S, S, x, y, 4, i, () => { g.fillStyle = 'rgba(26,18,50,0.17)'; g.beginPath(); g.ellipse(0.3, 0.6, q * 1.12, q * 0.8, rot, 0, 7); g.fill(); g.fillStyle = 'rgba(236,232,240,1)'; g.beginPath(); g.ellipse(0, 0, q, q * 0.7, rot, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(-q * 0.2, -q * 0.22, q * 0.5, q * 0.28, rot, 0, 7); g.fill(); }); } // pebbles
    for (let i = 0; i < 900; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,0.35)' : `rgba(30,22,56,${r.range(0.05, 0.13)})`; g.fillRect(r.range(0, S), r.range(0, S), r.range(0.3, 0.9), r.range(0.3, 0.7)); }
    return toTex(c, true, true);
  });
}
export function cobble(base = '#c9bfae') {
  return cached('cobble' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(3), n = 8, s = S / n;
    g.fillStyle = mixHex(shadeOf(base, 0.4), '#4a3a34', 0.35); g.fillRect(0, 0, S, S); dabs(g, r, 200, 0, 0, S, S, 0.6, 2.4, 0.08, 0.22);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${r.chance(0.5) ? '104,134,66' : '132,156,84'},${r.range(0.3, 0.6)})`; const x = r.range(0, S), y = (Math.floor(r.next() * n) + 0.98) * s + r.range(-1.5, 1.5); g.beginPath(); g.ellipse(x, y, r.range(1.5, 5), r.range(0.8, 1.8), 0, 0, 7); g.fill(); } // moss in the joints
    for (let y = 0; y < n; y++) { let x = (y % 2) * s * 0.5 - 6, end = x + S; while (x < end - 8) { let w = r.range(s * 0.72, s * 1.32); if (end - x - w < s * 0.6) w = end - x; const col = mixHex(base, r.pick ? r.pick([lightOf(base, 0.14), shadeOf(base, 0.12), mixHex(base, '#9a92a4', 0.6), mixHex(base, '#b08a6a', 0.5)]) : shadeOf(base, 0.1), r.next() * 0.75), h = s - 2.6 + r.range(-1.2, 1); wrap(g, S, S, x + 1.3, y * s + 1.3, s * 1.5, Math.floor(r.next() * 1e6), (q) => stone(g, q, w - 2.6, h, col, { c: 6.5, j: 1.5, round: true, cracks: 0.1, moss: 0.08 })); x += w; } }
    return toTex(c);
  });
}
export function plasterTimber(wall = '#f2e8d5', beam = '#6b4a35') {
  return cached('plaster' + wall + beam, () => {
    const [c, g] = paint(256, 256), r = new RNG(11); plaster(g, r, wall);
    for (const [x, y] of [[60, 60], [180, 190], [200, 70]]) crack(g, r, x, y, 34, r.range(0, 6), 0.5, 'rgba(110,80,60,0.35)');
    for (const x of [18, 137]) for (const y of [18, 134]) { const gr = g.createLinearGradient(0, y, 0, y + 14); gr.addColorStop(0, 'rgba(96,62,50,0.2)'); gr.addColorStop(1, 'rgba(96,62,50,0)'); g.fillStyle = gr; g.fillRect(x, y, x > 100 ? 119 : 101, 14); } // soot and shade under the rails
    const brace = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(a); beamAt(g, r, -6, -8, l + 12, 16, mixHex(beam, shadeOf(beam, 0.1), 0.5)); g.restore(); };
    g.save(); g.beginPath(); g.rect(18, 18, 101, 220); g.rect(137, 18, 119, 220); g.clip(); brace(18, 238, 119, 18); brace(137, 18, 256, 238); g.restore();
    beamAt(g, r, 0, 120, 256, 14, beam); beamAt(g, r, 0, 0, 18, 256, beam); beamAt(g, r, 119, 0, 18, 256, beam); beamAt(g, r, 0, 0, 256, 18, lightOf(beam, 0.03)); beamAt(g, r, 0, 238, 256, 18, shadeOf(beam, 0.05));
    for (const x of [9, 128]) for (const y of [9, 127, 247]) { nail(g, x - 3.4, y - 2.4, 1.5, '#4a3020'); nail(g, x + 3.4, y + 2.4, 1.5, '#4a3020'); } // pegs
    return toTex(c);
  });
}
export function stoneBlocks(base = '#bdb5a6', key = '') {
  return cached('stone' + base + key, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(5), rows = 6, h = S / rows;
    g.fillStyle = mixHex(shadeOf(base, 0.36), '#54464a', 0.3); g.fillRect(0, 0, S, S); dabs(g, r, 160, 0, 0, S, S, 0.5, 2.2, 0.06, 0.18);
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -32; const end = x + S; while (x < end - 4) { let w = r.range(42, 76); if (end - x - w < 36) w = end - x; const t = r.next(), col = mixHex(base, t < 0.3 ? lightOf(base, 0.13) : t < 0.62 ? shadeOf(base, 0.12) : t < 0.82 ? mixHex(base, '#a88e7c', 0.55) : mixHex(base, '#8c94a8', 0.45), r.range(0.3, 0.9)); wrap(g, S, S, x + 1.4, y * h + 1.4, 80, Math.floor(r.next() * 1e6), (q) => stone(g, q, w - 2.8, h - 2.8, col, { c: 2.6, cracks: 0.2, moss: 0.1 })); x += w; } }
    return toTex(c);
  });
}
export function woodPlanks(base = '#9a6a45') {
  return cached('wood' + base, () => {
    const [c, g] = paint(256, 256), r = new RNG(9), n = 6, w = 256 / n;
    for (let i = 0; i < n; i++) {
      const cut = r.range(60, 200); for (const [y0, y1] of [[0, cut], [cut, 256]]) { g.save(); g.beginPath(); g.rect(i * w, y0, w, y1 - y0); g.clip(); g.fillStyle = mixHex(mixHex(base, shadeOf(base, 0.14), r.next()), lightOf(base, 0.12), r.next() * 0.45); g.fillRect(i * w, y0, w, y1 - y0); g.translate(i * w, 0); grain(g, r, w, 256, { gap: 2.3, knots: 0.75 }); g.restore(); }
      g.fillStyle = 'rgba(28,10,20,0.6)'; g.fillRect(i * w, cut - 0.7, w, 1.4); g.fillStyle = 'rgba(255,236,206,0.2)'; g.fillRect(i * w, cut + 0.7, w, 1); for (const y of [cut - 6, cut + 6]) for (const x of [7, w - 7]) nail(g, i * w + x, y, 1.2);
      g.fillStyle = shadeOf(base, 0.42); g.fillRect(i * w, 0, 1.9, 256); g.fillStyle = 'rgba(255,236,206,0.26)'; g.fillRect(i * w + 1.9, 0, 1.2, 256); g.fillStyle = 'rgba(28,10,20,0.24)'; g.fillRect((i + 1) * w - 1.8, 0, 1.8, 256);
    }
    return toTex(c);
  });
}
export function roofTiles(base = '#ffffff') {
  return cached('roof' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(12), rows = 8, h = S / rows, cols = 8, w = S / cols;
    g.fillStyle = shadeOf(base, 0.38); g.fillRect(0, 0, S, S);
    for (let y = rows; y >= -1; y--) { const yy = (y + rows) % rows, off = (yy % 2) * w * 0.5; for (let x = 0; x < cols; x++) { const q = new RNG(yy * 31 + x * 7 + 3), t = q.next(), col = mixHex(base, t < 0.35 ? lightOf(base, 0.13) : t < 0.75 ? shadeOf(base, 0.12) : mixHex(base, '#5a4650', 0.32), q.range(0.2, 0.95)), sag = q.range(-1.1, 1.4), sd = Math.floor(q.next() * 1e6);
      for (const ox of [-S, 0, S]) { const px = x * w + off + ox; if (px > S || px + w < 0) continue; const e = new RNG(sd); g.save(); g.translate(px, y * h); const path = () => { g.beginPath(); g.moveTo(0.7, -4); g.lineTo(w - 0.7, -4); g.lineTo(w - 0.7, h * 0.66 + sag); g.quadraticCurveTo(w * 0.5, h * 1.24 + sag, 0.7, h * 0.66 + sag); g.closePath(); };
        g.save(); g.translate(0.5, 3); g.fillStyle = 'rgba(28,8,28,0.4)'; path(); g.fill(); g.restore(); g.fillStyle = col; path(); g.fill(); g.save(); g.clip(); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(30,10,40,0.2)'); gr.addColorStop(0.3, 'rgba(255,250,230,0.2)'); gr.addColorStop(0.62, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(30,10,40,0.26)'); g.fillStyle = gr; g.fillRect(0, -4, w, h * 1.4); const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(30,8,40,0.3)'); v.addColorStop(0.4, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, -4, w, h * 1.4);
        dabs(g, e, 5, 0, 4, w, h * 0.8, 1, 5, 0.03, 0.1); if (e.chance(0.12)) crack(g, e, e.range(8, w - 8), h * 0.4, 14, 1.4, 0.7); if (e.chance(0.12)) for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${e.chance(0.5) ? '104,132,70' : '140,156,92'},${e.range(0.3, 0.6)})`; g.beginPath(); g.ellipse(e.range(2, w - 2), h * e.range(0.7, 1.02), e.range(1, 3.2), e.range(0.7, 1.6), 0, 0, 7); g.fill(); }
        g.restore(); g.strokeStyle = 'rgba(255,250,232,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(2, h * 0.68 + sag); g.quadraticCurveTo(w * 0.5, h * 1.17 + sag, w - 2, h * 0.68 + sag); g.stroke(); g.restore(); } } }
    return toTex(c);
  });
}
export function rockTex(base = '#a9a49c') {
  return cached('rock' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(21); g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(14, 40), lite = r.chance(0.5), a = r.range(0.1, 0.26); wrap(g, S, S, x, y, q * 1.3, i * 13, (e) => { g.fillStyle = lite ? `rgba(255,250,236,${a})` : `rgba(48,32,64,${a * 0.8})`; g.beginPath(); for (let k = 0; k < 6; k++) { const t = (k / 6) * 6.283 + e.range(-0.3, 0.3), d = q * e.range(0.55, 1); g.lineTo(Math.cos(t) * d * 1.25, Math.sin(t) * d * 0.7); } g.fill(); }); } // broken planes
    for (let i = 0; i < 26; i++) { const x = r.range(0, S), y = r.range(0, S), l = r.range(18, 62), a = r.range(-0.35, 0.35) + (r.chance(0.4) ? 1.3 : 0); wrap(g, S, S, x, y, l, i * 7 + 1, (e) => crack(g, e, 0, 0, l, a, e.range(0.6, 1.3), 'rgba(44,28,52,0.5)')); }
    for (let i = 0; i < 22; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(3, 9), k = r.chance(0.5); wrap(g, S, S, x, y, q * 2, i * 5 + 2, (e) => { for (let j = 0; j < 9; j++) { g.fillStyle = `rgba(${k ? '168,176,120' : '214,206,176'},${e.range(0.16, 0.36)})`; g.beginPath(); g.ellipse(e.range(-q, q), e.range(-q, q) * 0.7, e.range(0.8, q * 0.45), e.range(0.7, q * 0.32), 0, 0, 7); g.fill(); } }); } // lichen
    for (let i = 0; i < 420; i++) { g.fillStyle = r.chance(0.55) ? `rgba(40,26,50,${r.range(0.1, 0.3)})` : `rgba(255,255,255,${r.range(0.1, 0.3)})`; g.fillRect(r.range(0, S), r.range(0, S), r.range(0.4, 1.3), r.range(0.4, 1)); }
    return toTex(c);
  });
}
export function barkTex(base = '#7a5a40') {
  return cached('bark' + base, () => {
    const W = 128, H = 256, [c, g] = paint(W, H), r = new RNG(2); g.fillStyle = mixHex(shadeOf(base, 0.3), '#3a2e34', 0.45); g.fillRect(0, 0, W, H);
    // long plates of bark with a lit left edge, split by dark fissures
    for (let col = 0; col < 9; col++) { let y = r.range(-30, 0); const x0 = (col + 0.5) * (W / 9); while (y < H) { const l = r.range(26, 70), w = r.range(13, 18), yy = y, tone = mixHex(base, r.chance(0.5) ? lightOf(base, 0.13) : shadeOf(base, 0.14), r.next()); wrap(g, W, H, x0 + r.range(-2, 2), yy, l + 6, Math.floor(r.next() * 1e6), (q) => { const L = [], R = []; for (let k = 0; k <= 6; k++) { const t = k / 6, b = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)) * w * 0.5; L.push([-b + q.range(-1.3, 1.3), t * l]); R.push([b + q.range(-1.3, 1.3), t * l]); } g.beginPath(); [...L, ...R.reverse()].forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fillStyle = tone; g.fill(); g.save(); g.clip(); for (let k = 0; k < 7; k++) { g.strokeStyle = q.chance(0.6) ? 'rgba(36,14,24,0.24)' : 'rgba(255,232,200,0.16)'; g.lineWidth = q.range(0.5, 1); const u = q.range(-w * 0.45, w * 0.45); g.beginPath(); g.moveTo(u, 0); g.quadraticCurveTo(u + q.range(-2, 2), l * 0.5, u + q.range(-1, 1), l); g.stroke(); } if (q.chance(0.4)) crack(g, q, -w * 0.5, l * q.range(0.3, 0.7), w, q.range(-0.3, 0.3), 0.8); g.restore(); g.strokeStyle = 'rgba(255,232,200,0.36)'; g.lineWidth = 1; g.beginPath(); L.forEach(([px, py], i) => (i ? g.lineTo(px + 0.7, py) : g.moveTo(px + 0.7, py))); g.stroke(); }); y += l * 0.94; } }
    for (const [x, y] of [[38, 70], [98, 190]]) { for (const [q, a] of [[9, 0.45], [6.4, 0.5], [3.6, 0.7]]) { g.fillStyle = `rgba(38,16,24,${a * 0.7})`; g.beginPath(); g.ellipse(x, y, q * 0.7, q * 1.15, 0.1, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,232,200,0.22)'; g.lineWidth = 0.9; g.stroke(); } }
    return toTex(c);
  });
}
export function spireTex() {
  return cached('spire', () => {
    const [c, g] = paint(256, 512), r = new RNG(31), base = '#eef0f4'; g.fillStyle = '#a9b2c8'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 16; y++) { let x = (y % 2) * -40; const end = x + 256; while (x < end - 4) { let w = r.range(56, 96); if (end - x - w < 44) w = end - x; const col = mixHex(base, r.chance(0.3) ? '#cfd8ea' : '#dfe4ee', r.next()); wrap(g, 256, 512, x + 1.2, y * 32 + 1.2, 100, Math.floor(r.next() * 1e6), (q) => stone(g, q, w - 2.4, 29.6, col, { c: 1.8, j: 0.4, k: 0.62, cracks: 0.1 })); x += w; } }
    for (const [y, h] of [[0, 11], [499, 13]]) { g.fillStyle = '#d9b24c'; g.fillRect(0, y, 256, h); g.fillStyle = '#f2da8c'; g.fillRect(0, y, 256, 2); g.fillStyle = '#9a7a28'; g.fillRect(0, y + h - 2, 256, 2.6); for (let x = 8; x < 256; x += 16) { g.fillStyle = '#9a7a28'; g.beginPath(); g.moveTo(x - 4, y + h / 2); g.lineTo(x, y + 2.6); g.lineTo(x + 4, y + h / 2); g.lineTo(x, y + h - 2.6); g.fill(); g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(x + 8, y + h / 2, 1.4, 0, 7); g.fill(); } }
    return toTex(c);
  });
}
export function dungeonFloor(base = '#5d6070') {
  return cached('dfloor' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(41); g.fillStyle = shadeOf(base, 0.42); g.fillRect(0, 0, S, S); dabs(g, r, 120, 0, 0, S, S, 0.6, 2.4, 0.06, 0.16);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const t = r.next(), col = mixHex(base, t < 0.3 ? lightOf(base, 0.09) : t < 0.7 ? shadeOf(base, 0.13) : mixHex(base, '#6a5a70', 0.5), r.next()); g.save(); g.translate(x * 64 + 1.6, y * 64 + 1.6); stone(g, new RNG(x * 17 + y * 5 + 2), 60.8, 60.8, col, { c: 3, j: 0.7, k: 0.8, cracks: 0.35 }); if ((x + y * 2) % 5 === 0) { g.strokeStyle = 'rgba(20,10,30,0.28)'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(8, 8, 45, 45, 3); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 0.9; g.beginPath(); g.roundRect(9, 9.2, 45, 45, 3); g.stroke(); } g.restore(); }
    return toTex(c);
  });
}
export function doorTex() {
  return cached('door', () => {
    const [c, g] = paint(128, 192, 3), r = new RNG(14); g.fillStyle = '#33241f'; g.fillRect(0, 0, 128, 192);
    // the dressed stones of the arch, then five boards, iron straps with rivets and a ring handle
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) * (Math.PI / 9); g.save(); g.translate(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.rotate(a + Math.PI / 2); g.translate(-10.6, -6); stone(g, new RNG(i + 3), 21.2, 12, i % 2 ? '#a89c90' : '#988c86', { c: 1.4, j: 0.4, drop: 0 }); g.restore(); } for (const x of [-1, 117]) for (let i = 0; i < 6; i++) { g.save(); g.translate(x, 66 + i * 21.4); stone(g, new RNG(i * 3 + x), 12, 20.4, i % 2 ? '#988c86' : '#a89c90', { c: 1.4, j: 0.4, drop: 0 }); g.restore(); }
    g.save(); g.beginPath(); g.roundRect(11, 11, 106, 190, [53, 53, 0, 0]); g.clip(); const W = 106 / 5; for (let i = 0; i < 5; i++) { g.save(); g.translate(11 + i * W, 0); g.beginPath(); g.rect(0, 0, W, 192); g.clip(); g.fillStyle = ['#8a5a36', '#94623c', '#805230', '#90603a', '#865634'][i]; g.fillRect(0, 0, W, 192); grain(g, r, W, 192, { gap: 2, knots: 0.8 }); g.fillStyle = 'rgba(30,10,16,0.62)'; g.fillRect(0, 0, 1.5, 192); g.fillStyle = 'rgba(255,226,190,0.26)'; g.fillRect(1.5, 0, 1, 192); g.restore(); }
    const sh = g.createLinearGradient(0, 11, 0, 48); sh.addColorStop(0, 'rgba(20,6,20,0.5)'); sh.addColorStop(1, 'rgba(20,6,20,0)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 60);
    for (const y of [58, 142]) { g.fillStyle = 'rgba(20,6,16,0.4)'; g.fillRect(11, y + 2.5, 106, 11); g.fillStyle = '#4a4a54'; g.fillRect(11, y, 106, 11); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(11, y, 106, 1.4); g.fillStyle = 'rgba(10,6,20,0.35)'; g.fillRect(11, y + 9.2, 106, 1.8); for (let x = 20; x < 116; x += 14.6) nail(g, x, y + 5.4, 2.1, '#6a6a78'); }
    g.restore(); g.strokeStyle = 'rgba(16,6,14,0.7)'; g.lineWidth = 2; g.beginPath(); g.roundRect(11, 11, 106, 190, [53, 53, 0, 0]); g.stroke();
    g.fillStyle = '#5a4420'; g.beginPath(); g.ellipse(97.6, 101.4, 6, 7, 0, 0, 7); g.fill(); g.fillStyle = '#d9a83c'; g.beginPath(); g.ellipse(97, 100, 5.4, 6.4, 0, 0, 7); g.fill(); g.fillStyle = '#fbe39a'; g.beginPath(); g.arc(95.4, 97.6, 1.6, 0, 7); g.fill(); g.strokeStyle = '#5a4420'; g.lineWidth = 3.6; g.beginPath(); g.arc(97, 109, 7, 0, 7); g.stroke(); g.strokeStyle = '#e8bc50'; g.lineWidth = 2.2; g.beginPath(); g.arc(97, 108.6, 7, 0, 7); g.stroke();
    g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.roundRect(0, -1, 128, 195, [65, 65, 0, 0]); g.fillStyle = '#000'; g.fill(); const t = toTex(c, false); t.userData.cut = true; return t;
  });
}
export function windowTex() {
  return cached('window', () => {
    const [c, g] = paint(96, 112, 3), r = new RNG(15), arch = (m) => { g.beginPath(); g.roundRect(m, m, 96 - m * 2, 112 - m * 2, [48 - m, 48 - m, 3, 3]); };
    g.fillStyle = '#5a3a24'; arch(0); g.fill(); g.save(); g.clip(); grain(g, r, 96, 112, { gap: 2.2, knots: 0 }); g.restore(); g.strokeStyle = 'rgba(255,226,190,0.4)'; g.lineWidth = 1.4; arch(1.4); g.stroke(); g.strokeStyle = 'rgba(24,8,14,0.65)'; g.lineWidth = 2.4; arch(9.4); g.stroke();
    g.save(); arch(10); g.clip(); const gl = g.createLinearGradient(0, 10, 0, 102); gl.addColorStop(0, '#fff0c0'); gl.addColorStop(0.5, '#ffdf8e'); gl.addColorStop(1, '#ffc254'); g.fillStyle = gl; g.fillRect(0, 0, 96, 112);
    const lamp = g.createRadialGradient(48, 62, 2, 48, 62, 40); lamp.addColorStop(0, 'rgba(255,255,236,0.85)'); lamp.addColorStop(1, 'rgba(255,255,220,0)'); g.fillStyle = lamp; g.fillRect(0, 0, 96, 112);
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(208,96,70,0.62)'; g.beginPath(); g.moveTo(48 + s * 40, 8); g.lineTo(48 + s * 10, 8); g.quadraticCurveTo(48 + s * 20, 50, 48 + s * 32, 62); g.quadraticCurveTo(48 + s * 29, 84, 48 + s * 34, 104); g.lineTo(48 + s * 40, 104); g.fill(); g.strokeStyle = 'rgba(120,40,40,0.35)'; g.lineWidth = 1.2; for (const k of [18, 25, 32]) { g.beginPath(); g.moveTo(48 + s * k, 8); g.quadraticCurveTo(48 + s * (k + 6), 46, 48 + s * 35, 62); g.stroke(); } } // drawn curtains
    g.strokeStyle = 'rgba(92,60,40,0.62)'; g.lineWidth = 1.1; for (let k = -10; k < 20; k++) { g.beginPath(); g.moveTo(k * 11, 0); g.lineTo(k * 11 + 72, 112); g.moveTo(k * 11, 112); g.lineTo(k * 11 + 72, 0); g.stroke(); } // leaded panes
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(16, 74); g.lineTo(34, 24); g.lineTo(41, 24); g.lineTo(20, 84); g.fill(); g.restore();
    for (const [x, y, w, h] of [[45, 10, 6, 92], [10, 54, 76, 6]]) { g.fillStyle = 'rgba(40,14,10,0.4)'; g.fillRect(x + 1, y + 1.4, w, h); g.fillStyle = '#5a3a24'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,226,190,0.36)'; g.fillRect(x, y, w > h ? w : 1.4, w > h ? 1.4 : h); }
    const t = toTex(c, false); t.userData.cut = true; return t;
  });
}
export function signTex(text, icon, color = '#2f4a8a') {
  return cached('sign' + text + icon, () => {
    const [c, g] = paint(512, 192), r = new RNG(18), rr = (m, q) => { g.beginPath(); g.roundRect(m, m, 512 - m * 2, 192 - m * 2, q); };
    g.fillStyle = '#3a2a22'; rr(0, 28); g.fill(); g.fillStyle = '#c4935c'; rr(6, 24); g.fill(); g.save(); g.clip(); grain(g, r, 512, 192, { gap: 5, knots: 0 }); g.restore(); g.strokeStyle = 'rgba(255,238,206,0.55)'; g.lineWidth = 2.4; rr(8, 22); g.stroke(); g.strokeStyle = 'rgba(40,14,12,0.6)'; g.lineWidth = 5; rr(21, 17); g.stroke(); // a carved frame round a painted board
    g.fillStyle = color; rr(22, 16); g.fill(); g.save(); g.clip(); for (let i = 0; i < 3; i++) { g.save(); g.translate(0, 22 + i * 50); grain(g, r, 512, 50, { gap: 5, knots: 0.4, k: 0.55 }); g.restore(); g.fillStyle = 'rgba(16,6,24,0.35)'; g.fillRect(0, 71 + i * 50, 512, 1.6); g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, 72.6 + i * 50, 512, 1.4); } const sh = g.createLinearGradient(0, 22, 0, 60); sh.addColorStop(0, 'rgba(10,4,20,0.4)'); sh.addColorStop(1, 'rgba(10,4,20,0)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 60); g.restore(); for (const x of [14, 498]) for (const y of [14, 178]) nail(g, x, y, 4.6, '#6a6068');
    g.strokeStyle = '#f2d27a'; g.lineWidth = 4; g.beginPath(); g.roundRect(30, 30, 452, 132, 12); g.stroke();
    g.fillStyle = '#fff6dc'; g.font = '800 64px AGRound, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(20,8,24,0.6)'; g.fillText(text, 292, 104); g.fillStyle = '#fff6dc'; g.fillText(text, 290, 100);
    drawIcon(g, icon, 92, 96, 52);
    return toTex(c, false);
  });
}
// tiny vector icons used on signs (hammer, potion, guild crest, bed)
export function drawIcon(g, icon, x, y, s) {
  g.save(); g.translate(x, y); g.lineWidth = s * 0.1; g.strokeStyle = '#2b1d29'; g.lineJoin = 'round';
  const fillStroke = (col) => { g.fillStyle = col; g.fill(); g.stroke(); };
  if (icon === 'hammer') { g.rotate(-0.6); g.beginPath(); g.roundRect(-s * 0.08, -s * 0.2, s * 0.16, s * 0.75, 4); fillStroke('#a87a4a'); g.beginPath(); g.roundRect(-s * 0.4, -s * 0.5, s * 0.8, s * 0.32, 5); fillStroke('#c8ccd4'); }
  else if (icon === 'potion') { g.beginPath(); g.roundRect(-s * 0.12, -s * 0.5, s * 0.24, s * 0.22, 3); fillStroke('#c79a5a'); g.beginPath(); g.arc(0, s * 0.12, s * 0.36, 0, 7); fillStroke('#e8505a'); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-s * 0.13, 0, s * 0.07, s * 0.12, 0.4, 0, 7); g.fill(); }
  else if (icon === 'crest') { g.beginPath(); g.moveTo(-s * 0.4, -s * 0.45); g.lineTo(s * 0.4, -s * 0.45); g.lineTo(s * 0.4, 0); g.quadraticCurveTo(s * 0.35, s * 0.4, 0, s * 0.55); g.quadraticCurveTo(-s * 0.35, s * 0.4, -s * 0.4, 0); g.closePath(); fillStroke('#e0b040'); g.beginPath(); g.moveTo(0, -s * 0.35); g.lineTo(0, s * 0.35); g.moveTo(-s * 0.22, -s * 0.05); g.lineTo(s * 0.22, -s * 0.05); g.stroke(); }
  else if (icon === 'bed') { g.beginPath(); g.roundRect(-s * 0.5, -s * 0.05, s, s * 0.32, 4); fillStroke('#7fa6e0'); g.beginPath(); g.roundRect(-s * 0.5, -s * 0.25, s * 0.35, s * 0.22, 6); fillStroke('#ffffff'); }
  else if (icon === 'gate') { g.beginPath(); g.arc(0, 0, s * 0.42, 0, 7); g.lineWidth = s * 0.14; g.strokeStyle = '#2b1d29'; g.stroke(); g.lineWidth = s * 0.08; g.strokeStyle = '#8fd0ff'; g.stroke(); }
  g.restore();
}
export function cloudSprite(seed = 1) {
  return cached('cloud' + seed, () => {
    const [c, g] = paint(256, 128), r = new RNG(seed), puffs = []; for (let i = 0; i < 9; i++) { const u = i / 8; puffs.push([58 + i * 17.5 + r.range(-6, 6), r.range(60, 74) - Math.sin(u * Math.PI) * 24, r.range(17, 27) + Math.sin(u * Math.PI) * 13]); } for (let i = 0; i < 8; i++) puffs.push([54 + i * 21, 90 + r.range(-3, 3), r.range(12, 18)]); for (let i = 0; i < 7; i++) puffs.push([80 + i * 16 + r.range(-5, 5), 46 - Math.sin((i / 6) * Math.PI) * 12 + r.range(-3, 5), r.range(9, 16)]);
    const all = (dx, dy, k, col) => { g.fillStyle = col; for (const [x, y, s] of puffs) { g.beginPath(); g.arc(x + dx, y + dy, Math.max(1, s * k), 0, 7); g.fill(); } }; all(0, 7, 1, '#b3c5e2'); all(-1, 3.5, 0.98, '#d3dff0'); all(-3, 0, 0.94, '#f2f6fc'); all(-6, -4, 0.72, '#ffffff');
    g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 60, 0, 112); gr.addColorStop(0, 'rgba(150,172,214,0)'); gr.addColorStop(1, 'rgba(150,172,214,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); g.strokeStyle = 'rgba(160,182,220,0.5)'; g.lineWidth = 1.6; for (const [x, y, s] of puffs.slice(0, 9)) { g.beginPath(); g.arc(x + 3, y + 5, s * 0.72, 0.4, 1.9); g.stroke(); }
    return toTex(c, false);
  });
}
export function cloudSea() {
  return cached('cloudsea', () => {
    const S = 512, c = canvas(S, S), g = c.getContext('2d'), r = new RNG(77); g.fillStyle = '#dfe8f5'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 110; i++) { const x = r.range(0, S), y = r.range(0, S), s = r.range(20, 62); wrap(g, S, S, x, y, s * 1.6, i * 3 + 1, (q) => { const P = [[0, 0, s]]; for (let k = 0; k < 6; k++) { const a = k * 1.05 + q.next(); P.push([Math.cos(a) * s * 0.72, Math.sin(a) * s * 0.55, s * q.range(0.34, 0.6)]); } for (const [dx, dy, k, col] of [[3, 9, 1, '#bccbe4'], [1, 4, 0.97, '#d8e3f2'], [0, 0, 0.92, '#f3f7fc'], [-3, -4, 0.62, '#ffffff']]) { g.fillStyle = col; for (const [px, py, ps] of P) { g.beginPath(); g.arc(px + dx, py + dy, ps * k, 0, 7); g.fill(); } } }); }
    return toTex(c);
  });
}
export function softCircle() {
  return cached('soft', () => { const c = canvas(64, 64), g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return toTex(c, false); });
}
export function blobShadow() {
  return cached('shadow', () => { const c = canvas(64, 64), g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(30,20,40,0.55)'); gr.addColorStop(0.6, 'rgba(30,20,40,0.35)'); gr.addColorStop(1, 'rgba(30,20,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return toTex(c, false); });
}
export function particleAtlas() {
  // 4x4 atlas: 0 soft dot, 1 star spark, 2 ring, 3 leaf, 4 petal, 5 cross sparkle, 6 smoke puff, 7 shard
  return cached('patlas', () => {
    const c = canvas(256, 256), g = c.getContext('2d');
    const cell = (i, fn) => { g.save(); g.translate((i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 32); fn(); g.restore(); };
    cell(0, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); });
    cell(1, () => { g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? 7 : 29; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); });
    cell(2, () => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.stroke(); });
    cell(3, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 10, 22, 0.5, 0, 7); g.fill(); });
    cell(4, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(16, -4, 0, 18); g.quadraticCurveTo(-16, -4, 0, -18); g.fill(); });
    cell(5, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -28); g.lineTo(4, -4); g.lineTo(28, 0); g.lineTo(4, 4); g.lineTo(0, 28); g.lineTo(-4, 4); g.lineTo(-28, 0); g.lineTo(-4, -4); g.fill(); });
    cell(6, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); });
    cell(7, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -26); g.lineTo(10, 0); g.lineTo(0, 26); g.lineTo(-10, 0); g.fill(); });
    const t = toTex(c, false); return t;
  });
}
export function grassTuft(color = '#7fae5a') {
  return cached('grass' + color, () => {
    const [c, g] = paint(128, 128), r = new RNG(13);
    for (let i = 0; i < 22; i++) { const back = i < 9, x = 14 + ((i * 47) % 100) + r.range(-3, 3), h = back ? r.range(74, 118) : r.range(38, 88), bend = r.range(-24, 24), w = r.range(2.6, 4.6), col = back ? shadeOf(color, 0.14 + r.next() * 0.06) : mixHex(color, r.chance(0.5) ? lightOf(color, 0.14) : shadeOf(color, 0.07), r.next());
      g.fillStyle = col; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x - w * 0.6 + bend * 0.25, 128 - h * 0.55, x + bend, 128 - h); g.quadraticCurveTo(x + w * 0.9 + bend * 0.3, 128 - h * 0.5, x + w, 128); g.fill(); g.strokeStyle = back ? 'rgba(255,255,230,0.1)' : 'rgba(255,255,220,0.3)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x - w * 0.3, 126); g.quadraticCurveTo(x + bend * 0.27, 128 - h * 0.52, x + bend * 0.94, 128 - h * 0.94); g.stroke(); }
    const n = 3; for (let i = 0; i < n; i++) { const x = 34 + i * 30 + r.range(-6, 6), h = r.range(92, 114), b = r.range(-10, 10); g.strokeStyle = shadeOf(color, 0.04); g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 128 - h * 0.5, x + b, 128 - h); g.stroke(); g.fillStyle = mixHex(color, '#e6d28a', 0.6); for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + b + (k % 2 ? 1.7 : -1.7) - b * k * 0.016, 128 - h + k * 3, 1.3, 2.6, k % 2 ? 0.5 : -0.5, 0, 7); g.fill(); } } // seed heads
    return toTex(c, false);
  });
}
export function flowerTex(colors) {
  return cached('flower' + colors.join(), () => {
    const [c, g] = paint(128, 128), r = new RNG(17), G = '#5a9a44';
    for (let i = 0; i < 14; i++) { const x = 12 + i * 8 + r.range(-3, 3), h = r.range(18, 44), b = r.range(-10, 10); g.fillStyle = i % 2 ? shadeOf(G, 0.12) : G; g.beginPath(); g.moveTo(x - 2.6, 128); g.quadraticCurveTo(x + b * 0.3, 128 - h * 0.6, x + b, 128 - h); g.quadraticCurveTo(x + b * 0.3 + 2, 128 - h * 0.5, x + 2.6, 128); g.fill(); }
    for (let i = 0; i < 5; i++) { const x = 20 + i * 22 + r.range(-5, 5), y = i % 2 ? r.range(26, 42) : r.range(50, 74), q = i % 2 ? 1.12 : 0.86, col = colors[i % colors.length], rot = r.range(0, 1.2);
      g.strokeStyle = shadeOf(G, 0.14); g.lineWidth = 2.8; g.beginPath(); g.moveTo(x - 2, 128); g.quadraticCurveTo(x + 6, (128 + y) / 2, x, y); g.stroke(); g.strokeStyle = lightOf(G, 0.1); g.lineWidth = 1; g.stroke(); for (const s of [-1, 1]) { const ly = y + (128 - y) * (s > 0 ? 0.5 : 0.68); g.fillStyle = s > 0 ? lightOf(G, 0.06) : G; g.beginPath(); g.moveTo(x + 2, ly); g.quadraticCurveTo(x + s * 8, ly - 12, x + s * 15, ly - 9); g.quadraticCurveTo(x + s * 9, ly, x + 2, ly); g.fill(); }
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(q, q); const petal = (k, grow, f) => { g.save(); g.rotate(k * 1.0472); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-7 - grow, -5, -6 - grow, -15 - grow, 0, -15.5 - grow); g.bezierCurveTo(6 + grow, -15 - grow, 7 + grow, -5, 0, 0); g.fill(); g.restore(); };
      for (let k = 0; k < 6; k++) petal(k, 1.5, '#2b1d29'); for (let k = 0; k < 6; k++) { petal(k, 0, k % 2 ? col : mixHex(col, '#ffffff', 0.18)); g.save(); g.rotate(k * 1.0472); g.strokeStyle = mixHex(col, '#4a1a3a', 0.35); g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, -12); g.stroke(); g.restore(); }
      g.fillStyle = '#8a4a1a'; g.beginPath(); g.arc(0, 0.6, 4.9, 0, 7); g.fill(); g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(0, 0, 4.2, 0, 7); g.fill(); g.fillStyle = '#fff0a8'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(k * 1.257) * 2.2, Math.sin(k * 1.257) * 2.2, 0.8, 0, 7); g.fill(); } g.restore(); }
    return toTex(c, false);
  });
}
export function portalTex() {
  return cached('portal', () => {
    const c = canvas(256, 256), g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(160,220,255,0.9)'); gr.addColorStop(0.75, 'rgba(90,140,255,0.55)'); gr.addColorStop(1, 'rgba(90,140,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 6;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let a = 0; a < 6; a += 0.1) { const rr = 20 + a * 16; const x = 128 + Math.cos(a + k * 1.256) * rr, y = 128 + Math.sin(a + k * 1.256) * rr; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    return toTex(c, false);
  });
}
export function waterTex() {
  return cached('water', () => {
    const S = 128, [c, g] = paint(S, S, 4), r = new RNG(4); g.fillStyle = '#62b8e2'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(8, 24), a = r.range(0.06, 0.16), lite = r.chance(0.55); wrap(g, S, S, x, y, q * 1.4, i, () => { g.fillStyle = lite ? `rgba(170,232,255,${a})` : `rgba(30,90,160,${a})`; g.beginPath(); g.ellipse(0, 0, q * 1.3, q * 0.5, 0, 0, 7); g.fill(); }); }
    // a net of light: the edges between scattered cells (worked out on half the points)
    const P = []; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) P.push([(x + 0.5 + r.range(-0.36, 0.36)) * S / 5, (y + 0.5 + r.range(-0.36, 0.36)) * S / 5]); const N = S * 2, net = document.createElement('canvas'); net.width = net.height = N; const ng = net.getContext('2d'), id = ng.createImageData(N, N), D = id.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let d0 = 1e9, d1 = 1e9; const px = x / 2 + 3 * Math.sin((y / N) * 12.566), py = y / 2 + 3 * Math.sin((x / N) * 12.566); for (const [qx, qy] of P) { let dx = Math.abs(px - qx) % S, dy = Math.abs(py - qy) % S; if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const d = Math.sqrt(dx * dx + dy * dy * 2.2); if (d < d0) { d1 = d0; d0 = d; } else if (d < d1) d1 = d; } const e = d1 - d0, a = e < 1.1 ? 0.6 : e < 2.4 ? 0.22 : 0; if (a) { const k = (y * N + x) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = a * 255; } } ng.putImageData(id, 0, 0); g.drawImage(net, 0, 0, S, S);
    for (let i = 0; i < 16; i++) { const x = r.range(4, S - 4), y = r.range(4, S - 4), q = r.range(0.6, 1.5); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(x, y - q * 2); g.lineTo(x + q * 0.6, y - q * 0.4); g.lineTo(x + q * 2.6, y); g.lineTo(x + q * 0.6, y + q * 0.4); g.lineTo(x, y + q * 2); g.lineTo(x - q * 0.6, y + q * 0.4); g.lineTo(x - q * 2.6, y); g.lineTo(x - q * 0.6, y - q * 0.4); g.fill(); }
    return toTex(c);
  });
}
export function bannerTex(color = '#2f4a8a', trim = '#e0b040') {
  return cached('banner' + color + trim, () => {
    const [c, g] = paint(64, 160, 4), path = (m) => { g.beginPath(); g.moveTo(1 + m, 0); g.lineTo(63 - m, 0); g.lineTo(63 - m, 152 - m * 1.9); g.lineTo(32, 126 - m * 0.4); g.lineTo(1 + m, 152 - m * 1.9); g.closePath(); };
    g.strokeStyle = trim; g.lineWidth = 1.1; for (let i = 0; i <= 30; i++) { const x = 1.6 + i * 2.03, y = 152 - 26 * (1 - Math.abs(x - 32) / 31); g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x, y + 7.5); g.stroke(); } // fringe
    g.fillStyle = color; path(0); g.fill(); g.save(); g.clip(); for (const x of [10, 24, 41, 55]) { const gr = g.createLinearGradient(x - 8, 0, x + 8, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.13)'); gr.addColorStop(0.55, 'rgba(10,4,30,0.2)'); gr.addColorStop(1, 'rgba(10,4,30,0)'); g.fillStyle = gr; g.fillRect(x - 8, 0, 16, 160); } g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 0.4; for (let y = 0; y < 160; y += 1.6) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); } // folds and weave
    g.strokeStyle = shadeOf(trim, 0.2); g.lineWidth = 7.4; path(0); g.stroke(); g.strokeStyle = trim; g.lineWidth = 5.4; path(0); g.stroke(); g.restore(); g.strokeStyle = trim; g.lineWidth = 0.8; path(6); g.stroke();
    // the crest: an open eye of light over a blade, stitched in gold
    const gold = lightOf(trim, 0.14); g.save(); g.translate(32, 60); for (let i = 0; i < 16; i++) { g.save(); g.rotate(i * Math.PI / 8); g.fillStyle = i % 2 ? trim : gold; g.beginPath(); g.moveTo(-1.6, -15); g.lineTo(0, i % 2 ? -20 : -24); g.lineTo(1.6, -15); g.fill(); g.restore(); } g.fillStyle = shadeOf(trim, 0.22); g.beginPath(); g.arc(0.5, 0.9, 14.6, 0, 7); g.fill(); g.fillStyle = trim; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.strokeStyle = gold; g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, 9.2, 0, 7); g.stroke(); g.fillStyle = gold; g.beginPath(); g.moveTo(0, -13); g.lineTo(2.6, 2); g.lineTo(0, 12); g.lineTo(-2.6, 2); g.fill(); g.fillStyle = shadeOf(trim, 0.16); g.beginPath(); g.moveTo(0, -13); g.lineTo(2.6, 2); g.lineTo(0, 12); g.fill(); g.fillStyle = gold; g.fillRect(-6.4, 2, 12.8, 1.9); g.restore();
    for (const y of [96, 106]) { g.fillStyle = trim; for (const x of [20, 32, 44]) { g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 2.4, y); g.lineTo(x, y + 3); g.lineTo(x - 2.4, y); g.fill(); } }
    const t = toTex(c, false); t.userData.cut = true; return t;
  });
}
// a hand-drawn map on parchment (the guild's campaign map): an island with roads, a walled town and the tower
export function mapParchment() {
  return cached('mapParch', () => {
    const c = canvas(256, 160), g = c.getContext('2d'), r = new RNG(21);
    g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, 256, 160);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(140,100,50,${r.range(0.03, 0.08)})`; g.beginPath(); g.ellipse(r.range(0, 256), r.range(0, 160), r.range(6, 26), r.range(4, 14), 0, 0, 7); g.fill(); }
    g.fillStyle = '#c8d8b0'; g.strokeStyle = '#6a5038'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = 58 + Math.sin(a * 3 + 1) * 6 + Math.sin(a * 7) * 3; g.lineTo(128 + Math.cos(a) * rr * 1.45, 80 + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#8a6a48'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(128, 112); g.quadraticCurveTo(90, 80, 120, 46); g.moveTo(128, 112); g.quadraticCurveTo(180, 90, 170, 50); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#b8a888'; g.strokeStyle = '#6a5038'; g.beginPath(); g.arc(128, 112, 16, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#7a5a40'; g.beginPath(); g.moveTo(166, 36); g.lineTo(172, 58); g.lineTo(160, 58); g.closePath(); g.fill();
    g.strokeStyle = '#c8553d'; g.lineWidth = 2.5; for (const [x, y] of [[100, 70], [150, 78], [120, 46]]) { g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
    g.strokeStyle = '#6a5038'; g.lineWidth = 1; g.beginPath(); g.arc(28, 132, 14, 0, 7); g.stroke(); g.beginPath(); g.moveTo(28, 116); g.lineTo(28, 148); g.moveTo(12, 132); g.lineTo(44, 132); g.stroke();
    g.strokeStyle = '#8a6a48'; g.lineWidth = 3; g.strokeRect(3, 3, 250, 154);
    return toTex(c, false);
  });
}
// ---------------------------------------------------------------- v2.11 building styles per floor (see world/styles.js)
// sun-dried stucco: smooth, blotchy, with a few bricks showing where the plaster has worn away
export function adobeTex(base = '#d8b48a') {
  return cached('adobe' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(31); plaster(g, r, base);
    for (let i = 0; i < 46; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(10, 36), a = r.range(0.04, 0.1), k = r.chance(0.5), rot = r.range(0, 3); wrap(g, S, S, x, y, q, i, () => { g.fillStyle = k ? `rgba(255,240,210,${a * 1.3})` : `rgba(110,60,30,${a})`; g.beginPath(); g.ellipse(0, 0, q, q * 0.55, rot, 0, 7); g.fill(); }); }
    for (let k = 0; k < 3; k++) { const x0 = r.range(26, 176), y0 = r.range(26, 196), sd = k * 7 + 5, rag = (m) => { const e = new RNG(sd); g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, d = 1 + e.range(-0.2, 0.16); g.lineTo(x0 + 28 + Math.cos(a) * (30 + m) * d, y0 + 16 + Math.sin(a) * (17 + m) * d); } g.closePath(); }; // bricks where the plaster has fallen away
      g.fillStyle = lightOf(base, 0.16); rag(2.4); g.fill(); g.fillStyle = shadeOf(base, 0.36); rag(0); g.fill(); g.save(); rag(0); g.clip(); for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { g.save(); g.translate(x0 + i * 20 + (j % 2) * 10, y0 - 2 + j * 10); stone(g, new RNG(i * 5 + j * 3 + sd), 18.4, 8.6, mixHex(shadeOf(base, 0.18), '#a8603a', 0.35 + r.next() * 0.4), { c: 1, j: 0.4, cracks: 0.1 }); g.restore(); } const sh = g.createLinearGradient(0, y0 - 2, 0, y0 + 9); sh.addColorStop(0, 'rgba(40,14,20,0.5)'); sh.addColorStop(1, 'rgba(40,14,20,0)'); g.fillStyle = sh; g.fillRect(x0 - 10, y0 - 6, 90, 20); g.restore(); }
    for (let i = 0; i < 9; i++) crack(g, r, r.range(20, 236), r.range(20, 220), r.range(18, 46), r.range(0, 6), 0.6, 'rgba(100,56,34,0.42)');
    return toTex(c);
  });
}
// vertical boards with battens over the joints
export function boardTex(base = '#3e3a44') {
  return cached('boards' + base, () => {
    const [c, g] = paint(256, 256), r = new RNG(33), n = 8, w = 256 / n;
    for (let i = 0; i < n; i++) { g.save(); g.beginPath(); g.rect(i * w, 0, w, 256); g.clip(); g.fillStyle = mixHex(base, r.chance(0.5) ? lightOf(base, 0.13) : shadeOf(base, 0.1), r.next()); g.fillRect(i * w, 0, w, 256); g.translate(i * w, 0); grain(g, r, w, 256, { gap: 2.2, knots: 0.8 }); g.restore(); }
    for (let i = 0; i <= n; i++) { const x = i * w; g.fillStyle = 'rgba(10,6,20,0.4)'; g.fillRect(x + 4, 0, 3, 256); g.fillStyle = mixHex(base, shadeOf(base, 0.24), 0.8); g.fillRect(x - 4.5, 0, 9, 256); g.save(); g.beginPath(); g.rect(x - 4.5, 0, 9, 256); g.clip(); g.translate(x - 4.5, 0); grain(g, new RNG(77), 9, 256, { gap: 2, knots: 0 }); g.restore(); g.fillStyle = 'rgba(255,250,240,0.2)'; g.fillRect(x - 4.5, 0, 1.1, 256); g.fillStyle = 'rgba(8,4,16,0.4)'; g.fillRect(x + 3.3, 0, 1.2, 256); for (const y of [30, 96, 160, 226]) nail(g, x, y, 1.3, '#5a5664'); }
    return toTex(c);
  });
}
// stacked round logs with pale chinking between them
export function logTex(base = '#8a5a3a') {
  return cached('logs' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(35), rows = 8, h = S / rows; g.fillStyle = '#d0c6b6'; g.fillRect(0, 0, S, S); dabs(g, r, 220, 0, 0, S, S, 0.6, 3, 0.05, 0.16);
    for (let y = 0; y < rows; y++) { const b = mixHex(base, r.chance(0.5) ? lightOf(base, 0.1) : shadeOf(base, 0.1), r.next()); g.save(); g.translate(0, y * h); g.beginPath(); g.moveTo(-4, 3); for (let x = -4; x <= 260; x += 12) g.lineTo(x, 2.4 + Math.sin(x * 0.0491 + y) * 0.8); for (let x = 260; x >= -4; x -= 12) g.lineTo(x, h - 2.2 + Math.sin(x * 0.0491 + y * 2) * 0.8); g.closePath(); g.save(); g.translate(0, 2.4); g.fillStyle = 'rgba(40,20,30,0.3)'; g.fill(); g.restore(); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shadeOf(b, 0.2)); gr.addColorStop(0.28, lightOf(b, 0.13)); gr.addColorStop(0.62, b); gr.addColorStop(1, shadeOf(b, 0.34)); g.fillStyle = gr; g.fill(); g.clip(); grain(g, r, S, h, { gap: 2.3, knots: 1 }); if (y % 2) { g.fillStyle = 'rgba(40,14,20,0.35)'; g.beginPath(); g.moveTo(40 + y * 17, h * 0.42); g.quadraticCurveTo(90 + y * 17, h * 0.34, 130 + y * 14, h * 0.45); g.quadraticCurveTo(90 + y * 17, h * 0.47, 40 + y * 17, h * 0.42); g.fill(); } g.restore(); } // (some logs have split along the grain)
    return toTex(c);
  });
}
// white plaster panels between lacquered posts and rails (no braces)
export function panelTex(wall = '#f6f0e6', post = '#b8352a') {
  return cached('panel' + wall + post, () => {
    const [c, g] = paint(256, 256), r = new RNG(37); plaster(g, r, wall);
    for (const [x, w] of [[16, 104], [136, 120]]) { const gr = g.createLinearGradient(0, 12, 0, 30); gr.addColorStop(0, 'rgba(110,60,60,0.22)'); gr.addColorStop(1, 'rgba(110,60,60,0)'); g.fillStyle = gr; g.fillRect(x, 12, w, 18); g.fillStyle = mixHex(wall, shadeOf(post, 0.1), 0.14); g.fillRect(x, 178, w, 66); const n = Math.round(w / 13); for (let i = 1; i < n; i++) { const px = x + (i * w) / n; g.fillStyle = 'rgba(90,40,40,0.2)'; g.fillRect(px, 178, 1, 66); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 1, 178, 0.8, 66); } } // wainscot
    const lac = { gap: 3.6, k: 0.5, knots: 0.3 }; beamAt(g, r, 0, 168, 256, 10, post, lac); beamAt(g, r, 0, 0, 16, 256, post, lac); beamAt(g, r, 120, 0, 16, 256, post, lac); beamAt(g, r, 0, 0, 256, 12, post, lac); beamAt(g, r, 0, 244, 256, 12, shadeOf(post, 0.06), lac);
    for (const x of [8, 128]) for (const y of [6, 173, 250]) { g.fillStyle = '#6a4a1a'; g.beginPath(); g.arc(x + 0.3, y + 0.7, 4, 0, 7); g.fill(); g.fillStyle = '#d8a83a'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.fillStyle = '#fbe6a0'; g.beginPath(); g.arc(x - 1, y - 1.1, 1.1, 0, 7); g.fill(); } // brass caps
    return toTex(c);
  });
}
// dark lava-stone blocks with a faint ember glow in the joints
export function basaltTex(base = '#4a4446') {
  return cached('basalt' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(39), rows = 5, h = S / rows; g.fillStyle = '#5a2414'; g.fillRect(0, 0, S, S); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,${110 + Math.floor(r.next() * 80)},40,${r.range(0.12, 0.4)})`; g.beginPath(); g.ellipse(r.range(0, S), Math.round(r.next() * rows) * h, r.range(4, 16), r.range(0.8, 2), 0, 0, 7); g.fill(); }
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -40; const end = x + S; while (x < end - 4) { let w = r.range(50, 90); if (end - x - w < 40) w = end - x; const col = mixHex(base, r.chance(0.5) ? lightOf(base, 0.1) : shadeOf(base, 0.14), r.next()); wrap(g, S, S, x + 1.6, y * h + 1.6, 95, Math.floor(r.next() * 1e6), (q) => { stone(g, q, w - 3.2, h - 3.2, col, { c: 3.4, j: 1.1, cracks: 0.3 }); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(14,6,14,0.4)'; const px = q.range(4, w - 8), py = q.range(4, h - 8), s = q.range(0.6, 1.6); g.beginPath(); g.ellipse(px, py, s, s * 0.8, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.ellipse(px + 0.3, py + s * 0.7, s * 0.8, s * 0.3, 0, 0, 7); g.fill(); } if (q.chance(0.22)) crack(g, q, w * q.range(0.2, 0.7), h * 0.2, h * 0.7, 1.4, 1, 'rgba(255,128,44,0.75)'); }); x += w; } }
    return toTex(c);
  });
}
// flat overlapping shingles (or slates)
export function shingleTex(base = '#4a4a5a') {
  return cached('shingle' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(41), rows = 10, h = S / rows; g.fillStyle = shadeOf(base, 0.42); g.fillRect(0, 0, S, S); const R = [];
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -14; const end = x + S, row = []; while (x < end - 2) { let w = r.range(20, 34); if (end - x - w < 15) w = end - x; row.push([x, w, mixHex(base, r.chance(0.55) ? lightOf(base, 0.14) : shadeOf(base, 0.14), r.next()), r.range(-1.2, 1.5), Math.floor(r.next() * 1e6)]); x += w; } R.push(row); }
    for (let y = rows; y >= -1; y--) for (const [x, w, col, sag, sd] of R[(y + rows) % rows]) for (const ox of [-S, 0, S]) { if (x + ox > S || x + ox + w < 0) continue; const q = new RNG(sd), L = h + 1.4 + sag; g.save(); g.translate(x + ox, y * h); g.fillStyle = 'rgba(14,6,24,0.42)'; g.fillRect(0.9, -3, w - 1, L + 5.4); g.fillStyle = col; const P = [[0.6, -3], [w - 0.6, -3], [w - 0.6, L - 1.4], [w - 2, L + q.range(-0.6, 0.6)], [w * 0.5, L + q.range(-0.9, 0.9)], [2, L + q.range(-0.6, 0.6)], [0.6, L - 1.4]]; g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); g.save(); g.clip(); const gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, 'rgba(14,6,30,0.34)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(255,255,250,0.1)'); g.fillStyle = gr; g.fillRect(0, -3, w, L + 4); for (let i = 0; i < 5; i++) { const u = q.range(2, w - 2); g.strokeStyle = q.chance(0.6) ? 'rgba(14,6,24,0.24)' : 'rgba(255,255,255,0.15)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(u, 0); g.lineTo(u + q.range(-1, 1), L); g.stroke(); } if (q.chance(0.1)) for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(${q.chance(0.5) ? '96,126,70' : '134,150,90'},${q.range(0.3, 0.6)})`; g.beginPath(); g.ellipse(q.range(1, w - 1), L - q.range(0, 5), q.range(1, 3), q.range(0.7, 1.5), 0, 0, 7); g.fill(); } g.restore(); g.fillStyle = 'rgba(255,255,250,0.26)'; g.fillRect(1.2, L - 2, w - 2.8, 0.9); g.restore(); }
    return toTex(c);
  });
}
// tiles under a blanket of snow: mostly white, a few ridges and the odd dark gap
export function snowRoofTex() {
  return cached('snowRoof', () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(43); g.fillStyle = '#f3f7fc'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < 8; y++) { const yy = y * 32 + 27; g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= S; x += 4) g.lineTo(x, yy + Math.sin(x * 0.1473 + y) * 1.6 + Math.sin(x * 0.3927 + y * 2) * 0.9); g.lineTo(S, yy + 6); g.lineTo(0, yy + 6); g.closePath(); const gr = g.createLinearGradient(0, yy - 2, 0, yy + 6); gr.addColorStop(0, 'rgba(120,150,200,0.42)'); gr.addColorStop(1, 'rgba(120,150,200,0)'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 1.4; g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x, yy - 1.4 + Math.sin(x * 0.1473 + y) * 1.6 + Math.sin(x * 0.3927 + y * 2) * 0.9); g.stroke(); } // drifts over the courses
    for (let i = 0; i < 60; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(6, 22); wrap(g, S, S, x, y, q, i, () => { g.fillStyle = i % 3 ? 'rgba(168,190,226,0.16)' : 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(0, 0, q, q * 0.4, 0, 0, 7); g.fill(); }); }
    for (let i = 0; i < 2; i++) { const x = r.range(16, 236), y = Math.floor(r.range(0, 8)) * 32 + 22; g.fillStyle = '#a2abc0'; g.beginPath(); g.roundRect(x, y, r.range(8, 20), 6, [1, 1, 3, 3]); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + 1, y + 4, 6, 0.8); } // a bare tile here and there
    for (let i = 0; i < 90; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,1)' : 'rgba(140,170,220,0.4)'; g.fillRect(r.range(0, S), r.range(0, S), r.range(0.5, 1.2), r.range(0.5, 1.2)); }
    return toTex(c);
  });
}
// square floor tiles with grout
export function tileFloor(base = '#c07a50') {
  return cached('tiles' + base, () => {
    const [c, g] = paint(256, 256), r = new RNG(45), n = 4, w = 256 / n; g.fillStyle = mixHex(shadeOf(base, 0.36), '#8a7468', 0.3); g.fillRect(0, 0, 256, 256); dabs(g, r, 100, 0, 0, 256, 256, 0.6, 2, 0.06, 0.16);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const col = mixHex(base, r.chance(0.5) ? lightOf(base, 0.12) : shadeOf(base, 0.1), r.next()); g.save(); g.translate(x * w + 1.8, y * w + 1.8); stone(g, new RNG(x * 7 + y * 13 + 4), w - 3.6, w - 3.6, col, { c: 2, j: 0.4, k: 0.8, cracks: 0.14 }); const q = (w - 3.6) / 2; g.translate(q, q); g.strokeStyle = 'rgba(60,20,24,0.2)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -q * 0.72); g.lineTo(q * 0.72, 0); g.lineTo(0, q * 0.72); g.lineTo(-q * 0.72, 0); g.closePath(); g.stroke(); g.fillStyle = (x + y) % 2 ? 'rgba(255,240,214,0.16)' : 'rgba(60,20,24,0.13)'; for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, -q * 0.3, q * 0.12, q * 0.24, 0, 0, 7); g.fill(); } g.restore(); }
    return toTex(c);
  });
}
// a window shutter: louvres, planks with a cut-out, a paper lattice or a riveted iron plate
export function shutterTex(color = '#4a7a5a', kind = 'slat') {
  return cached('shutter' + color + kind, () => {
    const W = 48, H = 96, [c, g] = paint(W, H, 3), r = new RNG(61), dk = shadeOf(color, 0.26), lt = lightOf(color, 0.16);
    g.fillStyle = color; g.fillRect(0, 0, W, H); grain(g, r, W, H, { gap: 2.4, knots: 0.3, k: 0.6 });
    if (kind === 'slat') { for (let y = 8; y < H - 8; y += 5.4) { if (Math.abs(y - 48) < 4) continue; g.fillStyle = 'rgba(16,8,24,0.55)'; g.fillRect(7, y, W - 14, 5.4); g.fillStyle = color; g.fillRect(7, y, W - 14, 3.8); g.fillStyle = lt; g.fillRect(7, y, W - 14, 1); } }
    else if (kind === 'plank') { for (const x of [0, 16, 32]) { g.fillStyle = 'rgba(20,8,20,0.45)'; g.fillRect(x, 0, 1.4, H); g.fillStyle = 'rgba(255,240,220,0.22)'; g.fillRect(x + 1.4, 0, 1, H); } for (const y of [14, 74]) { g.fillStyle = 'rgba(20,8,20,0.4)'; g.fillRect(2, y + 1.6, W - 4, 8); g.fillStyle = dk; g.fillRect(2, y, W - 4, 8); g.fillStyle = 'rgba(255,240,220,0.25)'; g.fillRect(2, y, W - 4, 1.2); for (const x of [8, 24, 40]) nail(g, x, y + 4, 1.4, '#6a6470'); } g.fillStyle = '#2a1a22'; g.beginPath(); g.moveTo(24, 54); g.bezierCurveTo(12, 46, 15, 36, 24, 42); g.bezierCurveTo(33, 36, 36, 46, 24, 54); g.fill(); } // (a heart cut out of the boards)
    else if (kind === 'lattice') { g.fillStyle = '#f6eedc'; g.fillRect(4, 4, W - 8, H - 8); g.fillStyle = 'rgba(255,214,150,0.5)'; g.fillRect(4, 4, W - 8, H - 8); g.fillStyle = color; for (const x of [14, 24, 34]) g.fillRect(x - 0.9, 4, 1.8, H - 8); for (let y = 14; y < H - 6; y += 11) g.fillRect(4, y, W - 8, 1.8); }
    else { for (const y of [22, 48, 74]) { g.fillStyle = 'rgba(8,4,12,0.5)'; g.fillRect(0, y + 1.6, W, 6); g.fillStyle = lt; g.fillRect(0, y, W, 6); for (const x of [6, 18, 30, 42]) nail(g, x, y + 3, 1.5, '#8a7e80'); } }
    g.strokeStyle = dk; g.lineWidth = 7; g.strokeRect(1, 1, W - 2, H - 2); g.strokeStyle = color; g.lineWidth = 5; g.strokeRect(1.6, 1.6, W - 3.2, H - 3.2); g.strokeStyle = 'rgba(255,245,225,0.35)'; g.lineWidth = 1; g.strokeRect(1, 1, W - 2, H - 2);
    return toTex(c, false);
  });
}
// what grows in a window box
export function boxPlantTex(colors) {
  return cached('boxplant' + colors.join(), () => {
    const W = 128, H = 48, [c, g] = paint(W, H, 3), r = new RNG(62), G = '#4f8f42';
    for (let i = 0; i < 90; i++) { const x = r.range(3, W - 3), y = H - r.range(0, 24) * (0.7 + 0.3 * Math.sin(x * 0.2)), q = r.range(3, 6); g.fillStyle = i < 30 ? shadeOf(G, 0.18) : mixHex(G, r.chance(0.5) ? lightOf(G, 0.16) : shadeOf(G, 0.08), r.next()); g.beginPath(); g.ellipse(x, y, q, q * 0.5, r.range(-1.2, 1.2), 0, 7); g.fill(); }
    for (let i = 0; i < 22; i++) { const x = r.range(6, W - 6), y = H - r.range(8, 32), col = colors[i % colors.length], q = r.range(1.6, 2.4); g.fillStyle = 'rgba(40,16,40,0.5)'; g.beginPath(); g.arc(x, y + 0.5, q * 1.9, 0, 7); g.fill(); g.fillStyle = col; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * q, y + Math.sin(k * 1.257) * q, q * 0.9, 0, 7); g.fill(); } g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(x, y, q * 0.6, 0, 7); g.fill(); }
    return toTex(c, false);
  });
}
// a rug or awning edge, a parchment notice
export function noticeTex(seed = 1) {
  return cached('notice' + seed, () => { const [c, g] = paint(40, 48, 3), r = new RNG(seed + 80); g.fillStyle = ['#f4ecd6', '#efe2c0', '#f8f2e2'][seed % 3]; g.beginPath(); g.moveTo(1, 2); for (let x = 1; x < 40; x += 4) g.lineTo(x, 1.5 + r.range(0, 1.4)); g.lineTo(39, 46); for (let x = 39; x > 1; x -= 4) g.lineTo(x, 46 + r.range(-1.4, 0.6)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(110,70,40,0.5)'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = '#5a3a2a'; g.fillRect(8, 6, 24, 2.6); g.fillStyle = 'rgba(70,46,36,0.55)'; for (let y = 13; y < 38; y += 3.6) g.fillRect(5, y, r.range(18, 30), 1.1); if (seed % 2) { g.fillStyle = '#b03a30'; g.beginPath(); g.arc(31, 39, 3.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(30, 38, 1.2, 0, 7); g.fill(); } else { g.strokeStyle = '#6a4a3a'; g.lineWidth = 1; g.strokeRect(11, 20, 18, 13); g.beginPath(); g.arc(20, 25, 3, 0, 7); g.stroke(); } nail(g, 20, 3.4, 1.5, '#b0463a'); return toTex(c, false); });
}
// fluted, weathered stone for column shafts (repeats once per five flutes)
export function fluteTex(color = '#c8c0b0') {
  return cached('flute' + color, () => { const W = 128, H = 256, [c, g] = paint(W, H, 2), r = new RNG(63); g.fillStyle = color; g.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { const x = i * W / 5, w = W / 5, q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, lightOf(color, 0.16)); q.addColorStop(0.16, color); q.addColorStop(0.26, shadeOf(color, 0.24)); q.addColorStop(0.5, shadeOf(color, 0.13)); q.addColorStop(0.8, lightOf(color, 0.05)); q.addColorStop(1, lightOf(color, 0.16)); g.fillStyle = q; g.fillRect(x, 0, w + 0.5, H); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${r.chance(0.5) ? '40,24,40' : '255,248,230'},${r.range(0.05, 0.14)})`; g.beginPath(); g.ellipse(r.range(0, W), r.range(0, H), r.range(2, 12), r.range(4, 26), 0, 0, 7); g.fill(); } for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(40,20,36,0.5)'; g.lineWidth = r.range(0.7, 1.5); g.beginPath(); let x = r.range(8, W - 8), y = r.range(0, H - 50); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += r.range(-7, 7); y += r.range(4, 11); g.lineTo(x, y); } g.stroke(); } return toTex(c); });
}
// one bay of an arcade: masonry with a deep round-arched opening, a parapet at its foot
export function arcadeTex(base = '#d8ccb0') {
  return cached('arcade' + base, () => {
    const S = 256, [c, g] = paint(S, S, 2), r = new RNG(83); g.fillStyle = shadeOf(base, 0.34); g.fillRect(0, 0, S, S);
    for (let y = 0; y < 12; y++) { let x = y % 2 ? -22 : 0; while (x < S) { const w = r.range(34, 52); g.save(); g.translate(x + 0.8, y * 21.33 + 0.8); stone(g, r, w - 1.6, 19.8, mixHex(base, r.chance(0.5) ? shadeOf(base, 0.12) : lightOf(base, 0.12), r.next()), { c: 1.6, j: 0.5, k: 0.6, cracks: 0.12 }); g.restore(); x += w; } }
    const path = (m) => { g.beginPath(); g.moveTo(66 - m, 232); g.lineTo(66 - m, 106); g.arc(128, 106, 62 + m, Math.PI, 0); g.lineTo(190 + m, 232); g.closePath(); };
    g.fillStyle = 'rgba(40,26,40,0.35)'; path(20); g.fill(); for (let i = 0; i < 13; i++) { const a = Math.PI * (1 + i / 13), b = Math.PI * (1 + (i + 1) / 13) - 0.02; g.fillStyle = mixHex(lightOf(base, 0.14), shadeOf(base, 0.08), r.next()); g.beginPath(); g.arc(128, 106, 80, a, b); g.arc(128, 106, 63, b, a, true); g.closePath(); g.fill(); g.strokeStyle = shadeOf(base, 0.36); g.lineWidth = 1.4; g.stroke(); }
    for (const x of [48, 190]) { g.fillStyle = lightOf(base, 0.1); g.fillRect(x, 106, 18, 126); g.fillStyle = shadeOf(base, 0.18); g.fillRect(x + 13, 106, 5, 126); g.fillStyle = lightOf(base, 0.2); g.fillRect(x - 4, 100, 26, 10); g.fillStyle = shadeOf(base, 0.3); g.fillRect(x - 4, 109, 26, 2.4); }
    path(0); const q = g.createLinearGradient(0, 44, 0, 232); q.addColorStop(0, '#1c1622'); q.addColorStop(0.7, '#2e2430'); q.addColorStop(1, '#46363c'); g.fillStyle = q; g.fill(); g.save(); g.clip(); g.fillStyle = shadeOf(base, 0.42); g.fillRect(66, 44, 15, 190); g.fillStyle = 'rgba(255,240,210,0.07)'; g.beginPath(); g.moveTo(190, 232); g.lineTo(190, 150); g.lineTo(110, 232); g.fill(); g.restore();
    g.fillStyle = shadeOf(base, 0.05); g.fillRect(64, 196, 128, 36); for (let i = 0; i < 6; i++) { g.fillStyle = '#2e2430'; g.beginPath(); g.roundRect(72 + i * 19.6, 204, 12, 26, [6, 6, 1, 1]); g.fill(); } g.fillStyle = lightOf(base, 0.2); g.fillRect(60, 192, 136, 7); g.fillStyle = shadeOf(base, 0.3); g.fillRect(60, 198, 136, 2.2);
    g.fillStyle = lightOf(base, 0.26); g.beginPath(); g.moveTo(118, 22); g.lineTo(138, 22); g.lineTo(135, 48); g.lineTo(121, 48); g.fill(); return toTex(c);
  });
}
// raked sand with footprints and a few pebbles
export function sandTex(base = '#dcc69a') {
  return cached('sand' + base, () => {
    const S = 256, [c, g] = paint(S, S, 2), r = new RNG(84); g.fillStyle = base; g.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { const x = r.range(0, S), y = r.range(0, S), R = r.range(20, 60), col = r.chance(0.5) ? '176,136,84' : '255,244,214'; for (const dx of [0, S, -S]) for (const dy of [0, S, -S]) { const q = g.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, R); q.addColorStop(0, `rgba(${col},0.2)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, S, S); } }
    for (let y = 0; y < 32; y++) for (const [o, col] of [[0, 'rgba(150,108,62,0.3)'], [1.8, 'rgba(255,248,222,0.42)']]) { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); for (let x = 0; x <= S; x += 8) { const v = y * 8 + o + Math.sin(x / S * 6.283 * 2 + y * 0.12) * 2.6 + Math.sin(x / S * 6.283 * 5) * 0.8; if (x) g.lineTo(x, v); else g.moveTo(x, v); } g.stroke(); }
    for (let i = 0; i < 9; i++) { g.save(); g.translate(r.range(16, S - 16), r.range(16, S - 16)); g.rotate(r.range(0, 6)); g.fillStyle = 'rgba(140,98,56,0.4)'; g.beginPath(); g.ellipse(0, 0, 4, 8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 11, 3.2, 4, 0, 0, 7); g.fill(); g.restore(); } for (let i = 0; i < 40; i++) { const x = r.range(3, S - 3), y = r.range(3, S - 3), k = r.range(0.8, 2.4); g.fillStyle = 'rgba(110,76,48,0.5)'; g.beginPath(); g.ellipse(x + 0.6, y + 0.8, k * 1.2, k, 0, 0, 7); g.fill(); g.fillStyle = r.chance(0.5) ? '#c8ae84' : '#eee0c0'; g.beginPath(); g.ellipse(x, y, k * 1.1, k * 0.9, 0, 0, 7); g.fill(); }
    return toTex(c);
  });
}
// a woven rug: a border of lozenges round a field with medallions; k = how many times longer than wide, wide: it lies across
export function rugTex(base = '#8a3a4a', k = 1, wide = false) {
  k = Math.round(k * 4) / 4;
  return cached('rug' + base + k + wide, () => {
    const W = 128, L = Math.round(W * k), [c, g] = wide ? paint(L, W, 2.5) : paint(W, L, 2.5), r = new RNG(91), lt = lightOf(base, 0.62), md = lightOf(base, 0.2), dk = shadeOf(base, 0.34), gd = '#d8b064'; if (wide) { g.translate(L, 0); g.rotate(Math.PI / 2); }
    const rect = (m, col) => { g.fillStyle = col; g.fillRect(m, m, W - 2 * m, L - 2 * m); }, dia = (x, y, a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.closePath(); g.fill(); };
    rect(0, dk); rect(4, md); rect(16, dk); rect(19, base); g.strokeStyle = gd; g.lineWidth = 1.1; g.strokeRect(17.5, 17.5, W - 35, L - 35); g.strokeRect(4, 4, W - 8, L - 8);
    for (let i = 0; i < 12; i++) { const u = 10 + (i + 0.5) * (W - 20) / 12; for (const y of [10, L - 10]) { dia(u, y, 4, 5, i % 2 ? gd : dk); dia(u, y, 1.8, 2.3, i % 2 ? dk : lt); } } { const n = Math.round((L - 20) / 9); for (let i = 0; i < n; i++) { const v = 10 + (i + 0.5) * (L - 20) / n; for (const x of [10, W - 10]) { dia(x, v, 4, 5, i % 2 ? gd : dk); dia(x, v, 1.8, 2.3, i % 2 ? dk : lt); } } }
    const m = Math.max(1, Math.round((L - 38) / 90)), st = (L - 38) / m; for (let i = 0; i < m; i++) { const y = 19 + (i + 0.5) * st, q = Math.min(1, st / 90); dia(64, y, 38 * q, 38 * q, dk); dia(64, y, 34 * q, 34 * q, md); dia(64, y, 25 * q, 25 * q, base); dia(64, y, 17 * q, 17 * q, gd); dia(64, y, 13 * q, 13 * q, dk); dia(64, y, 6 * q, 6 * q, lt); dia(27, y, 4, 4, lt); dia(101, y, 4, 4, lt); }
    for (let i = 0; i <= m; i++) for (const x of [36, 92]) { const y = 19 + i * st + (i === 0 ? 14 : i === m ? -14 : 0); dia(x, y, 10, 10, gd); dia(x, y, 8, 8, dk); dia(x, y, 4, 4, lt); }
    for (let y = 0; y < L; y += 1.1) { g.fillStyle = `rgba(${r.chance(0.5) ? '30,10,24' : '255,240,214'},${r.range(0.03, 0.1)})`; g.fillRect(0, y, W, 0.6); } for (let x = 0; x < W; x += 1.6) { g.fillStyle = 'rgba(30,10,24,0.05)'; g.fillRect(x, 0, 0.6, L); } return toTex(c);
  });
}
// small framed pictures: 0 a castle on a hill, 1 a sailing ship, 2 a portrait of an old knight, 3 a bowl of flowers
export function paintingTex(seed = 0) {
  return cached('paint' + seed % 4, () => {
    const W = 128, H = 96, [c, g] = paint(W, H, 3), r = new RNG(seed + 95), k = seed % 4, sky = g.createLinearGradient(0, 0, 0, H); if (k === 2) { sky.addColorStop(0, '#4a3a34'); sky.addColorStop(1, '#2a2024'); } else if (k === 3) { sky.addColorStop(0, '#6a7a68'); sky.addColorStop(1, '#3a4640'); } else { sky.addColorStop(0, k ? '#8ab0c8' : '#e8b080'); sky.addColorStop(1, k ? '#e8dcc0' : '#f4e0b0'); } g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }, el = (col, x, y, a, b, ro = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, ro, 0, 7); g.fill(); };
    if (k === 0) { el('#fff2c8', 96, 26, 9, 9); poly('#8a90b0', [0, 60], [28, 36], [54, 58], [82, 40], [128, 62], [128, 96], [0, 96]); poly('#5a7a4a', [0, 74], [40, 58], [80, 62], [128, 78], [128, 96], [0, 96]); for (const [x, y, w, h] of [[42, 34, 8, 28], [52, 40, 18, 22], [70, 30, 8, 32], [57, 26, 8, 22]]) { g.fillStyle = '#d8ccb4'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(60,40,60,0.35)'; g.fillRect(x + w * 0.6, y, w * 0.4, h); poly('#8a3a3a', [x - 1.5, y], [x + w / 2, y - 11], [x + w + 1.5, y]); } poly('#6e8e52', [0, 86], [60, 74], [128, 88], [128, 96], [0, 96]); }
    if (k === 1) { g.fillStyle = '#3a6a88'; g.fillRect(0, 62, W, 34); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(240,250,255,0.4)'; g.fillRect(r.range(0, W), r.range(64, 94), r.range(5, 16), 0.9); } poly('#6a4230', [34, 60], [96, 60], [86, 74], [44, 74]); g.fillStyle = '#4a2c24'; g.fillRect(63, 14, 2, 48); g.fillRect(47, 24, 1.6, 38); poly('#f4ecd8', [65, 16], [90, 52], [65, 56]); poly('#e0d4ba', [62, 18], [62, 56], [40, 54]); poly('#c8453d', [64, 14], [76, 10], [64, 7]); }
    if (k === 2) { el('#7a8296', 64, 98, 36, 30); el('#8f98ac', 48, 82, 14, 10, -0.4); el('#8f98ac', 80, 82, 14, 10, 0.4); el('#e0b898', 64, 44, 15, 19); el('#d8d4cc', 64, 62, 13, 14); el('#e0b898', 64, 44, 12, 14); el('#d8d4cc', 64, 29, 16, 8); for (const x of [58, 70]) { el('#2a2024', x, 43, 1.7, 2); g.fillStyle = '#d8d4cc'; g.fillRect(x - 4, 38, 8, 2.2); } el('#c89a7c', 64, 49, 2.2, 3.4); g.fillStyle = '#d2a84a'; g.fillRect(60, 80, 8, 10); }
    if (k === 3) { el('#6a4a34', 64, 92, 70, 14); poly('#3a5a8a', [48, 60], [80, 60], [75, 86], [53, 86]); for (let i = 0; i < 24; i++) { const a = r.range(0, 6.28), d = r.range(0, 24), x = 64 + Math.cos(a) * d * 1.2, y = 40 + Math.sin(a) * d * 0.8; el('#4a7a42', x + 3, y + 3, 5, 3, a); const col = ['#e87a8a', '#f4d06a', '#f6f0e6', '#c86ab0'][i % 4]; for (let q = 0; q < 5; q++) el(col, x + Math.cos(q * 1.257) * 3, y + Math.sin(q * 1.257) * 3, 2.4, 2.4); el('#d89a3a', x, y, 1.5, 1.5); } }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r.chance(0.5) ? '255,244,220' : '40,20,40'},${r.range(0.03, 0.1)})`; g.save(); g.translate(r.range(0, W), r.range(0, H)); g.rotate(r.range(-0.6, 0.6)); g.fillRect(0, 0, r.range(3, 9), r.range(0.8, 2)); g.restore(); } return toTex(c);
  });
}
// a great round inlay for the floor of a hall: rings, a compass star and small signs, on see-through ground
export function sigilTex(line = '#d2a84a', fill = '#3a3450') {
  return cached('sigil' + line + fill, () => {
    const S = 512, [c, g] = paint(S, S, 2), r = new RNG(81); g.translate(S / 2, S / 2); const ring = (R, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); }, dark = shadeOf(fill, 0.3);
    g.fillStyle = fill; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.arc(0, 0, 196, 0, 7, true); g.fill('evenodd'); g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill();
    for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283; g.strokeStyle = dark; g.lineWidth = 1.6; g.beginPath(); g.moveTo(Math.cos(a) * 197, Math.sin(a) * 197); g.lineTo(Math.cos(a) * 249, Math.sin(a) * 249); g.stroke(); }
    for (const [n, R, q, col] of [[8, 196, 0.5, mixHex(line, '#4a4658', 0.5)], [8, 190, 0, line]]) for (let i = 0; i < n; i++) { const a = (i + q) / n * 6.283; for (const h of [-1, 1]) { g.fillStyle = h > 0 ? col : lightOf(col, 0.22); g.beginPath(); g.moveTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a + h * 0.2) * 74, Math.sin(a + h * 0.2) * 74); g.lineTo(0, 0); g.fill(); } }
    ring(250, 5, line); ring(196, 5, line); ring(118, 4, line); ring(204, 1.6, line); ring(242, 1.6, line); g.fillStyle = fill; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); ring(44, 5, line); ring(34, 1.6, line); g.fillStyle = lightOf(line, 0.2); g.beginPath(); g.moveTo(0, -30); g.lineTo(9, 0); g.lineTo(0, 30); g.lineTo(-9, 0); g.fill();
    g.fillStyle = line; g.strokeStyle = line; g.lineWidth = 3.4; for (let i = 0; i < 16; i++) { g.save(); g.rotate((i + 0.5) / 16 * 6.283); g.translate(0, -223); const k = i % 4; g.beginPath(); if (k === 0) { g.moveTo(0, -12); g.lineTo(9, 0); g.lineTo(0, 12); g.lineTo(-9, 0); g.fill(); } else if (k === 1) { g.moveTo(-9, 10); g.lineTo(0, -11); g.lineTo(9, 10); g.moveTo(-5, 3); g.lineTo(5, 3); g.stroke(); } else if (k === 2) { g.arc(0, 0, 9, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill(); } else { g.moveTo(0, -12); g.lineTo(0, 12); g.moveTo(-8, -5); g.lineTo(8, -5); g.moveTo(-5, 5); g.lineTo(5, 5); g.stroke(); } g.restore(); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 70; i++) { const a = r.range(0, 7), d = r.range(20, 250); g.fillStyle = `rgba(0,0,0,${r.range(0.12, 0.45)})`; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, r.range(2, 16), r.range(1, 7), a, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
    return toTex(c, false);
  });
}
// leaded coloured glass: a tall lancet or a round rose
export function glassTex(rose = false) {
  return cached('glass' + rose, () => {
    const W = rose ? 160 : 72, H = 160, [c, g] = paint(W, H, 3), r = new RNG(64), P = ['#4f7fe0', '#7fb0f4', '#d8506a', '#f2c24a', '#5aa86a', '#8a5ad0', '#e88a3a', '#cfe4ff'], lead = '#241e30';
    g.save(); g.beginPath(); if (rose) g.arc(80, 80, 78, 0, 7); else { g.moveTo(2, H - 2); g.lineTo(2, 44); g.quadraticCurveTo(4, 14, W / 2, 2); g.quadraticCurveTo(W - 4, 14, W - 2, 44); g.lineTo(W - 2, H - 2); g.closePath(); } g.clip(); g.fillStyle = '#2f4a9a'; g.fillRect(0, 0, W, H);
    if (rose) { for (const [n, r0, r1, o] of [[16, 56, 78, 2], [8, 26, 56, 0], [8, 0, 26, 3]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; g.fillStyle = P[(i * 3 + o) % P.length]; g.beginPath(); g.arc(80, 80, r1, a, b); g.arc(80, 80, Math.max(0.1, r0), b, a, true); g.closePath(); g.fill(); g.strokeStyle = lead; g.lineWidth = 2.6; g.stroke(); } for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.283; g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(80 + Math.cos(a) * 42, 80 + Math.sin(a) * 42, 8.5, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#ffd257'; g.beginPath(); g.arc(80, 80, 11, 0, 7); g.fill(); g.stroke(); }
    else { for (let y = 0; y < H; y += 20) for (let k = 0; k < 4; k++) { const x = k * W / 4 + ((y / 20) % 2 ? 0 : -W / 8); g.fillStyle = mixHex(P[r.int(0, P.length - 1)], '#6a90e8', 0.35); g.beginPath(); g.moveTo(x + 9, y); g.lineTo(x + 18, y + 10); g.lineTo(x + 9, y + 20); g.lineTo(x, y + 10); g.closePath(); g.fill(); g.strokeStyle = lead; g.lineWidth = 1.5; g.stroke(); } g.fillStyle = '#ffd257'; g.beginPath(); g.arc(W / 2, 48, 13, 0, 7); g.fill(); g.strokeStyle = lead; g.lineWidth = 2.4; g.stroke(); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * 13, 48 + Math.sin(a) * 13); g.lineTo(W / 2 + Math.cos(a) * 24, 48 + Math.sin(a) * 24); g.stroke(); } g.fillStyle = '#e8f0ff'; g.beginPath(); g.moveTo(W / 2, 72); g.lineTo(W / 2 + 6, 128); g.lineTo(W / 2, 140); g.lineTo(W / 2 - 6, 128); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f2c24a'; g.fillRect(W / 2 - 13, 122, 26, 5); g.strokeRect(W / 2 - 13, 122, 26, 5); g.lineWidth = 3; for (const x of [W / 3, W * 2 / 3]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1; } }
    const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, 'rgba(255,255,255,0.35)'); q.addColorStop(0.5, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(20,10,60,0.25)'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore(); g.strokeStyle = lead; g.lineWidth = 5; g.beginPath(); if (rose) g.arc(80, 80, 77, 0, 7); else { g.moveTo(3, H - 3); g.lineTo(3, 44); g.quadraticCurveTo(5, 15, W / 2, 3); g.quadraticCurveTo(W - 5, 15, W - 3, 44); g.lineTo(W - 3, H - 3); g.closePath(); } g.stroke();
    const t = toTex(c, false); t.userData.cut = true; return t;
  });
}
// leaves for the crowns of trees, nearly white (they are multiplied with the colour of the tree): a tiling carpet and a single spray
const LEAF = {
  round: (g, s) => { g.moveTo(0, s); g.bezierCurveTo(-s * 0.62, s * 0.4, -s * 0.5, -s * 0.5, 0, -s); g.bezierCurveTo(s * 0.5, -s * 0.5, s * 0.62, s * 0.4, 0, s); },
  dark: (g, s) => { g.moveTo(0, s); for (let k = 0; k < 5; k++) { const y = s - (k + 0.5) * s * 0.4, w = s * [0.5, 0.62, 0.5, 0.34, 0.16][k]; g.lineTo(-w, y); g.lineTo(-w * 0.62, y - s * 0.2); } g.lineTo(0, -s); for (let k = 4; k >= 0; k--) { const y = s - (k + 0.5) * s * 0.4, w = s * [0.5, 0.62, 0.5, 0.34, 0.16][k]; g.lineTo(w * 0.62, y - s * 0.2); g.lineTo(w, y); } },
  dry: (g, s) => { g.ellipse(0, 0, s * 0.3, s, 0, 0, 7); },
  pine: (g, s) => { g.moveTo(-s * 0.1, s); g.lineTo(-s * 0.13, -s * 0.6); g.lineTo(0, -s * 1.1); g.lineTo(s * 0.13, -s * 0.6); g.lineTo(s * 0.1, s); },
  blossom: (g, s) => { for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.moveTo(0, 0); g.bezierCurveTo(Math.cos(a - 0.62) * s * 0.9, Math.sin(a - 0.62) * s * 0.9, Math.cos(a - 0.3) * s * 1.2, Math.sin(a - 0.3) * s * 1.2, Math.cos(a) * s * 0.92, Math.sin(a) * s * 0.92); g.bezierCurveTo(Math.cos(a + 0.3) * s * 1.2, Math.sin(a + 0.3) * s * 1.2, Math.cos(a + 0.62) * s * 0.9, Math.sin(a + 0.62) * s * 0.9, 0, 0); } },
};
const leafAt = (g, kind, x, y, s, a, v, edge = true) => { // v = tone 0..1
  const q = (k) => Math.round(255 * k), col = kind === 'blossom' ? `rgb(${q(0.88 + 0.12 * v)},${q(0.76 + 0.24 * v)},${q(0.86 + 0.14 * v)})` : `rgb(${q(0.62 + 0.38 * v)},${q(0.66 + 0.34 * v)},${q(0.72 + 0.2 * v)})`; g.save(); g.translate(x, y); g.rotate(a); if (edge) { g.fillStyle = kind === 'blossom' ? 'rgba(150,70,130,0.26)' : 'rgba(38,34,74,0.38)'; g.beginPath(); LEAF[kind](g, s * 1.1); g.translate(0, s * 0.12); g.fill(); g.translate(0, -s * 0.12); } g.fillStyle = col; g.beginPath(); LEAF[kind](g, s); g.fill();
  if (kind === 'blossom') { g.fillStyle = 'rgba(190,60,110,0.55)'; g.beginPath(); g.arc(0, 0, s * 0.2, 0, 7); g.fill(); } else if (kind !== 'pine') { g.strokeStyle = `rgba(255,255,235,${0.25 + v * 0.35})`; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(0, s * 0.8); g.lineTo(0, -s * 0.75); g.stroke(); } g.restore();
};
export function leafTex(kind = 'round') {
  if (!LEAF[kind]) kind = 'round';
  return cached('leaf' + kind, () => { const S = 128, [c, g] = paint(S, S, 3), r = new RNG(71); g.fillStyle = kind === 'blossom' ? '#dcc0d2' : '#9aa2b4'; g.fillRect(0, 0, S, S); const n = kind === 'pine' ? 900 : kind === 'dry' ? 760 : 420, s0 = { round: 6.2, dark: 7, dry: 4.6, pine: 8.5, blossom: 5.4 }[kind]; for (let i = 0; i < n; i++) { const x = r.range(0, S), y = r.range(0, S), s = s0 * r.range(0.75, 1.25), a = kind === 'pine' ? Math.PI + r.range(-0.55, 0.55) : r.range(0, 6.283), v = clampV(0.25 + 0.75 * (i / n) + r.range(-0.3, 0.2)); wrap(g, S, S, x, y, s * 1.4, i, () => leafAt(g, kind, 0, 0, s, a, v)); } return toTex(c); });
}
const clampV = (v) => Math.max(0, Math.min(1, v));
export function sprayTex(kind = 'round') {
  if (!LEAF[kind]) kind = 'round';
  return cached('spray' + kind, () => {
    const S = 128, [c, g] = paint(S, S, 2), r = new RNG(73); g.strokeStyle = '#8a7a78'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 126); g.quadraticCurveTo(60, 80, 66, 24); g.stroke();
    if (kind === 'pine') { for (const [x0, y0, x1, y1] of [[64, 126, 64, 10], [64, 96, 24, 46], [64, 96, 104, 46], [64, 70, 36, 20], [64, 70, 92, 20]]) { g.strokeStyle = '#9a8a7a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); for (let k = 0; k < L; k += 2.6) for (const s of [-1, 1]) leafAt(g, 'pine', x0 + Math.cos(a) * k + Math.cos(a + s * 0.8) * 6, y0 + Math.sin(a) * k + Math.sin(a + s * 0.8) * 6, 8, a + s * 0.8 + Math.PI / 2, clampV(0.35 + k / L * 0.6 + r.range(-0.15, 0.15)), k % 2 < 1); } }
    else { const L = []; for (let k = 0; k < 6; k++) { const y = 112 - k * 16; for (const s of [-1, 1]) L.push([64 + s * (10 + (5 - Math.abs(k - 2)) * 6.5), y - 8 - r.range(0, 8), s * (1.15 - k * 0.12)]); } L.push([66, 18, 0.05]); if (kind === 'blossom') for (let k = 0; k < 9; k++) L.push([r.range(28, 100), r.range(16, 100), 0]); const s0 = { round: 15, dark: 17, dry: 11, blossom: 12 }[kind]; for (const [x, y, a] of L) { const s = s0 * r.range(0.85, 1.18), v = clampV(0.35 + (112 - y) / 112 * 0.6 + r.range(-0.12, 0.12)); leafAt(g, kind, x, y, s, a, v); if (kind === 'dry') leafAt(g, kind, x + (a > 0 ? -9 : 9), y - 7, s * 0.9, a * 0.6, v); } }
    return toTex(c, false);
  });
}
