// Procedural environment textures, painted like the background art of an anime: broad soft washes, few and tapered strokes, clear colours, room to rest the eye.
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
// v0.8: the brushes. Broad washes and a few tapered strokes; light is warm, shade is a clear violet, joints are a deeper tone of the stone itself and never black.
const SH = '74,52,124', LT = '255,250,232'; // the shade and the light every surface is painted with
// one tapered brush stroke from a over b to c, w wide in the middle
function brush(g, ax, ay, bx, by, cx, cy, w, col) { const dx = cx - ax, dy = cy - ay, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w; g.fillStyle = col; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(bx + nx, by + ny, cx, cy); g.quadraticCurveTo(bx - nx, by - ny, ax, ay); g.fill(); }
// a soft-edged blot of colour
function blot(g, x, y, rx, ry, rot, rgb, a) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.55, `rgba(${rgb},${a * 0.62})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }
// large soft patches of light and shade over a tile that repeats
function wash(g, r, w, h, n, q0, q1, a, cols = [SH, LT], flat = 0.6) { for (let i = 0; i < n; i++) { const x = r.range(0, w), y = r.range(0, h), q = r.range(q0, q1), rot = r.range(-0.5, 0.5), c = cols[i % cols.length]; wrap(g, w, h, x, y, q, 1, () => blot(g, 0, 0, q, q * flat, rot, c, a)); } }
const gapOf = (base, a = 0.23) => mixHex(shadeOf(base, a), '#7d6ca4', 0.22); // the colour of a joint
const vary = (r, base, k = 1) => { const t = r.next(); return mixHex(base, t < 0.3 ? lightOf(base, 0.1) : t < 0.52 ? shadeOf(base, 0.065) : t < 0.64 ? mixHex(base, '#eab890', 0.24) : t < 0.78 ? mixHex(base, '#a0acdc', 0.24) : base, (0.35 + r.next() * 0.6) * k); };
function crack(g, r, x, y, len, a, w = 0.7, col = `rgba(${SH},0.34)`) { const x1 = x + Math.cos(a) * len * 0.5, y1 = y + Math.sin(a) * len * 0.5, b = a + r.range(-0.7, 0.7), x2 = x1 + Math.cos(b) * len * 0.5, y2 = y1 + Math.sin(b) * len * 0.5; brush(g, x + 0.7, y + 0.8, x1 + 0.7, y1 + 0.8, x2 + 0.7, y2 + 0.8, w * 1.5, 'rgba(255,255,255,0.2)'); brush(g, x, y, x1, y1, x2, y2, w * 1.9, col); }
// one stone in units (0, 0)-(w, h): soft corners, one light and one shaded plane, a broken stroke of light along the upper edge
function stone(g, r, w, h, col, o = {}) {
  const c = o.round ? Math.min(w, h) * 0.42 : (o.c ?? Math.min(w, h) * 0.14) + 1.2, j = o.j ?? 0.9, J = () => r.range(-j, j), k = o.k ?? 1, C = [[J(), J()], [w + J(), J()], [w + J(), h + J()], [J(), h + J()]];
  const at = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(0.5, c / l); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }, cor = C.map((p, i) => [at(p, C[(i + 3) % 4]), p, at(p, C[(i + 1) % 4])]);
  const path = () => { g.beginPath(); cor.forEach(([a, p, b], i) => { i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]); g.quadraticCurveTo(p[0], p[1], b[0], b[1]); }); g.closePath(); };
  if (o.drop !== 0) { g.save(); g.translate(0.2, 1.1); g.fillStyle = `rgba(${SH},0.24)`; path(); g.fill(); g.restore(); }
  g.fillStyle = col; path(); g.fill(); g.save(); g.clip();
  const gr = g.createLinearGradient(0, 0, w * 0.12, h); gr.addColorStop(0, `rgba(${LT},${0.2 * k})`); gr.addColorStop(0.5, `rgba(${LT},0)`); gr.addColorStop(1, `rgba(${SH},${0.17 * k})`); g.fillStyle = gr; g.fillRect(-3, -3, w + 6, h + 6);
  if (r.chance(0.62)) { const y = h * r.range(0.24, 0.5), x = w * r.range(0.02, 0.24); brush(g, x, y + h * 0.1, x + w * 0.26, y - h * 0.06, x + w * r.range(0.42, 0.72), y + h * r.range(-0.08, 0.08), h * r.range(0.12, 0.26), `rgba(${LT},${0.17 * k})`); }
  if (r.chance(0.55)) { const y = h * r.range(0.6, 0.84), x = w * r.range(0.96, 0.8); brush(g, x, y - h * 0.08, x - w * 0.24, y + h * 0.05, x - w * r.range(0.36, 0.66), y + h * r.range(-0.06, 0.08), h * r.range(0.1, 0.22), `rgba(${SH},${0.13 * k})`); }
  g.lineWidth = 2.6; g.strokeStyle = `rgba(${SH},${0.17 * k})`; g.save(); g.translate(-0.7, -0.9); path(); g.stroke(); g.restore(); const u = w * r.range(0.04, 0.14); brush(g, u, 2, u + w * 0.3, 1, w * r.range(0.62, 0.95), 1.8, 1.5, `rgba(${LT},${0.62 * k})`); brush(g, 1.6, u * 0.5 + 1, 1, h * 0.4, 1.8, h * r.range(0.5, 0.8), 1.1, `rgba(${LT},${0.4 * k})`);
  if (r.chance((o.cracks ?? 0.16) * 0.55)) crack(g, r, r.range(w * 0.25, w * 0.8), -0.5, h * r.range(0.36, 0.62), 1.5 + r.range(-0.5, 0.5), 0.8);
  if (o.moss && r.chance(o.moss)) { const mx = r.range(w * 0.2, w * 0.8), top = r.chance(0.6), y = top ? 0 : h; for (let i = 0; i < 4; i++) { g.fillStyle = i < 2 ? 'rgba(112,152,84,0.6)' : 'rgba(156,190,104,0.62)'; g.beginPath(); g.ellipse(mx + r.range(-6, 6), y + (top ? -0.4 : 0.6) - (i < 2 ? 0 : 0.8), r.range(4, 8), r.range(1.6, 3.2), 0, 0, 7); g.fill(); } }
  g.restore();
}
// wood in a board (0, 0)-(w, h): a few long flowing strokes along its length and, now and then, a knot they part around
function grain(g, r, w, h, o = {}) {
  const v = h >= w, L = v ? h : w, D = v ? w : h, k = o.k ?? 1, n = Math.max(2, Math.round(D / (o.gap || 2.6) / 1.7)), m = Math.max(1, Math.round(L / 110)), pt = (a, b) => (v ? [b, a] : [a, b]), st = (a0, a1, b, bend, wd, c) => { const [ax, ay] = pt(a0, b), [bx, by] = pt((a0 + a1) / 2, b + bend), [cx, cy] = pt(a1, b + bend * 0.2); brush(g, ax, ay, bx, by, cx, cy, wd, c); };
  for (let i = 0; i < n * m; i++) { const l = r.range(0.4, 0.95) * Math.min(L, 150), a0 = r.range(-l * 0.3, L - l * 0.6), b = (((i % n) + r.range(0.15, 0.85)) / n) * D; st(a0, a0 + l, b, r.range(-1.6, 1.6), r.range(0.7, 1.7), r.chance(0.66) ? `rgba(96,34,52,${r.range(0.12, 0.24) * k})` : `rgba(255,226,176,${r.range(0.16, 0.3) * k})`); }
  if (r.chance((o.knots ?? 0.5) * 0.45)) { const a = r.range(L * 0.2, L * 0.8), b = D * r.range(0.38, 0.62), [x, y] = pt(a, b), q = Math.min(3, D * 0.16); for (const s of [-1, 1]) st(a - q * 5, a + q * 5, b + s * q * 0.6, s * q * 2.4, 0.9, `rgba(96,34,52,${0.26 * k})`); g.fillStyle = `rgba(96,34,52,${0.34 * k})`; g.beginPath(); g.ellipse(x, y, v ? q * 0.7 : q * 1.25, v ? q * 1.25 : q * 0.7, 0, 0, 7); g.fill(); g.fillStyle = `rgba(255,226,176,${0.24 * k})`; g.beginPath(); g.ellipse(x - q * 0.15, y - q * 0.2, q * 0.35, q * 0.35, 0, 0, 7); g.fill(); }
}
const nail = (g, x, y, q = 1.1, col = '#5a5468') => { g.fillStyle = `rgba(${SH},0.4)`; g.beginPath(); g.arc(x + 0.2, y + 0.6, q * 1.15, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(x - q * 0.3, y - q * 0.35, q * 0.4, 0, 7); g.fill(); };
// a squared beam: body, grain, a broad lit edge and a shaded one, and the soft shadow it throws
function beamAt(g, r, x, y, w, h, col, o = {}) {
  const v = h >= w; { const q = v ? g.createLinearGradient(x + w, 0, x + w + 5, 0) : g.createLinearGradient(0, y + h, 0, y + h + 6); q.addColorStop(0, `rgba(${SH},0.3)`); q.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = q; g.fillRect(x + (v ? w : 0), y + (v ? 0 : h), v ? 5 : w, v ? h : 6); } g.fillStyle = col; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); grain(g, r, w, h, { gap: 2.8, knots: 0.7, ...o }); g.restore();
  const D = v ? w : h, a = v ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h); a.addColorStop(0, 'rgba(255,222,176,0.42)'); a.addColorStop(Math.min(0.3, 2.4 / D), 'rgba(255,222,176,0.12)'); a.addColorStop(0.55, 'rgba(255,222,176,0)'); a.addColorStop(1 - Math.min(0.3, 2.8 / D), `rgba(${SH},0.1)`); a.addColorStop(1, `rgba(${SH},0.42)`); g.fillStyle = a; g.fillRect(x, y, w, h);
}
function plaster(g, r, wall, w = 256, h = 256) {
  g.fillStyle = wall; g.fillRect(0, 0, w, h); wash(g, r, w, h, 9, 40, 84, 0.13, ['178,150,196', '255,255,250', '236,190,140']);
  for (let i = 0; i < 26; i++) { const x = r.range(0, w), y = r.range(0, h), l = r.range(18, 52), a = r.range(-0.3, 0.3), wd = r.range(2.5, 7), col = i % 2 ? `rgba(255,255,252,${r.range(0.16, 0.34)})` : `rgba(150,112,150,${r.range(0.05, 0.1)})`; wrap(g, w, h, x, y, l, i, () => { g.rotate(a); brush(g, -l / 2, 0, 0, r.range(-3, 3), l / 2, 0, wd, col); }); } // broad strokes of the trowel
}

export function groundDetail() {
  return cached('ground', () => {
    const S = 256, [c, g] = paint(S, S, 4), r = new RNG(7); // (multiplied with the ground colour, so it stays close to white)
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, S, S); wash(g, r, S, S, 16, 34, 88, 0.09, ['60,92,150', '255,255,255'], 0.7);
    // tufts of three to five tapered strokes, gathered in drifts with clear ground between them: cropped grass on green, ripples and grit elsewhere
    for (let d = 0; d < 26; d++) { const cx = r.range(0, S), cy = r.range(0, S), R = r.range(12, 30), lite = d % 5 < 2, m = 5 + Math.floor(r.next() * 6); for (let i = 0; i < m; i++) { const x = cx + r.range(-R, R), y = cy + r.range(-R, R) * 0.7, l = r.range(1.7, 3.6), n = 3 + Math.floor(r.next() * 3), sd = d * 40 + i, xx = ((x % S) + S) % S, yy = ((y % S) + S) % S; wrap(g, S, S, xx, yy, 10, sd, (q) => { for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 0.9; brush(g, u * 0.7, 0, u, -l * 0.5, u * 1.8 + q.range(-0.6, 0.6), -l * q.range(0.75, 1.1), 0.45, lite ? 'rgba(255,255,255,0.75)' : 'rgba(44,78,120,0.11)'); } }); } }
    for (let i = 0; i < 26; i++) { const x = r.range(0, S), y = r.range(0, S), l = r.range(10, 26), a = r.range(-0.5, 0.5); wrap(g, S, S, x, y, l, i, () => { g.rotate(a); brush(g, -l / 2, 0, 0, 2, l / 2, 0, r.range(1.4, 3), i % 2 ? 'rgba(255,255,255,0.4)' : 'rgba(50,70,130,0.055)'); }); }
    return toTex(c, true, true);
  });
}
export function cobble(base = '#c9bfae') {
  return cached('cobble' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(3), n = 7, s = S / n;
    g.fillStyle = mixHex(gapOf(base, 0.2), '#8f9a6a', 0.3); g.fillRect(0, 0, S, S); wash(g, r, S, S, 10, 20, 50, 0.3, ['124,158,88', SH]); // moss and shade in the joints
    for (let y = 0; y < n; y++) { let x = y * s * 0.37 - 6, end = x + S; while (x < end - 8) { let w = r.range(s * 0.78, s * 1.5); if (end - x - w < s * 0.7) w = end - x; const col = vary(r, base), h = s - 2.4 + r.range(-1.6, 0.8), sd = Math.floor(r.next() * 1e6); wrap(g, S, S, ((x % S) + S) % S + 1.2, y * s + 1.2, s * 1.7, sd, (q) => stone(g, q, w - 2.4, h, col, { j: 1.8, round: true, cracks: 0.06, moss: 0.05 })); x += w; } }
    wash(g, r, S, S, 8, 40, 80, 0.1); return toTex(c);
  });
}
export function plasterTimber(wall = '#f2e8d5', beam = '#6b4a35') {
  return cached('plaster' + wall + beam, () => {
    const [c, g] = paint(256, 256), r = new RNG(11); plaster(g, r, wall); beam = mixHex(beam, '#a5683c', 0.34);
    for (const x of [18, 137]) for (const y of [18, 134]) { const gr = g.createLinearGradient(0, y, 0, y + 20); gr.addColorStop(0, `rgba(${SH},0.24)`); gr.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = gr; g.fillRect(x, y, x > 100 ? 119 : 101, 20); } // shade under the rails
    const brace = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(a); beamAt(g, r, -6, -8, l + 12, 16, mixHex(beam, shadeOf(beam, 0.1), 0.5)); g.restore(); };
    g.save(); g.beginPath(); g.rect(18, 18, 101, 220); g.rect(137, 18, 119, 220); g.clip(); brace(18, 238, 119, 18); brace(137, 18, 256, 238); g.restore();
    beamAt(g, r, 0, 120, 256, 14, beam); beamAt(g, r, 0, 0, 18, 256, beam); beamAt(g, r, 119, 0, 18, 256, beam); beamAt(g, r, 0, 0, 256, 18, lightOf(beam, 0.03)); beamAt(g, r, 0, 238, 256, 18, shadeOf(beam, 0.05));
    for (const x of [9, 128]) for (const y of [9, 127, 247]) { nail(g, x - 3.4, y - 2.4, 1.6, '#c08a56'); nail(g, x + 3.4, y + 2.4, 1.6, '#c08a56'); } // pegs
    return toTex(c);
  });
}
export function stoneBlocks(base = '#bdb5a6', key = '') {
  return cached('stone' + base + key, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(5), rows = 6, h = S / rows; g.fillStyle = gapOf(base); g.fillRect(0, 0, S, S);
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -32; const end = x + S; while (x < end - 4) { let w = r.range(42, 82); if (end - x - w < 38) w = end - x; const col = vary(r, base); wrap(g, S, S, x + 1.1, y * h + 1.1, 86, Math.floor(r.next() * 1e6), (q) => stone(g, q, w - 2.2, h - 2.2, col, { c: 3.6, cracks: 0.16, moss: 0.05 })); x += w; } }
    wash(g, r, S, S, 9, 40, 84, 0.12, [SH, LT, '232,176,130']); return toTex(c);
  });
}
export function woodPlanks(base = '#9a6a45') {
  return cached('wood' + base, () => {
    const [c, g] = paint(256, 256), r = new RNG(9), n = 6, w = 256 / n; base = mixHex(base, '#c98a4e', 0.24);
    for (let i = 0; i < n; i++) {
      const cut = r.range(60, 200); for (const [y0, y1] of [[0, cut], [cut, 256]]) { g.save(); g.beginPath(); g.rect(i * w, y0, w, y1 - y0); g.clip(); g.fillStyle = mixHex(mixHex(base, shadeOf(base, 0.13), r.next()), lightOf(base, 0.13), r.next() * 0.6); g.fillRect(i * w, y0, w, y1 - y0); g.translate(i * w, 0); grain(g, r, w, 256, { gap: 4.6, knots: 0.9 }); g.restore(); }
      g.fillStyle = 'rgba(96,40,60,0.55)'; g.fillRect(i * w, cut - 0.8, w, 1.6); g.fillStyle = 'rgba(255,230,190,0.35)'; g.fillRect(i * w, cut + 0.8, w, 1.4); for (const y of [cut - 6, cut + 7]) for (const x of [7, w - 7]) nail(g, i * w + x, y, 1.3, '#7a5a50');
      g.fillStyle = mixHex(shadeOf(base, 0.34), '#5a3a6a', 0.2); g.fillRect(i * w, 0, 2, 256); const e = g.createLinearGradient(i * w + 2, 0, i * w + 8, 0); e.addColorStop(0, 'rgba(255,230,190,0.42)'); e.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = e; g.fillRect(i * w + 2, 0, 6, 256); const d = g.createLinearGradient((i + 1) * w - 7, 0, (i + 1) * w, 0); d.addColorStop(0, `rgba(${SH},0)`); d.addColorStop(1, `rgba(${SH},0.26)`); g.fillStyle = d; g.fillRect((i + 1) * w - 7, 0, 7, 256);
    }
    return toTex(c);
  });
}
export function roofTiles(base = '#ffffff') {
  return cached('roof' + base, () => {
    const S = 256, [c, g] = paint(S, S), rows = 8, h = S / rows, cols = 8, w = S / cols; g.fillStyle = gapOf(base, 0.3); g.fillRect(0, 0, S, S);
    for (let y = rows; y >= -1; y--) { const yy = (y + rows) % rows, off = (yy % 2) * w * 0.5; for (let x = 0; x < cols; x++) { const q = new RNG(yy * 31 + x * 7 + 3), t = q.next(), col = mixHex(base, t < 0.34 ? lightOf(base, 0.16) : t < 0.6 ? shadeOf(base, 0.12) : t < 0.74 ? mixHex(base, '#f0b060', 0.3) : base, q.range(0.3, 0.9)), sag = q.range(-0.9, 1.1);
      for (const ox of [-S, 0, S]) { const px = x * w + off + ox; if (px > S || px + w < 0) continue; g.save(); g.translate(px, y * h); const path = () => { g.beginPath(); g.moveTo(0.4, -4); g.lineTo(w - 0.4, -4); g.lineTo(w - 0.4, h * 0.62 + sag); g.quadraticCurveTo(w * 0.5, h * 1.3 + sag, 0.4, h * 0.62 + sag); g.closePath(); };
        g.save(); g.translate(0, 2.6); g.fillStyle = `rgba(${SH},0.36)`; path(); g.fill(); g.restore(); g.fillStyle = col; path(); g.fill(); g.save(); g.clip(); const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, `rgba(${SH},0.4)`); v.addColorStop(0.42, `rgba(${SH},0.04)`); v.addColorStop(0.62, `rgba(${LT},0)`); v.addColorStop(1, `rgba(${LT},0.24)`); g.fillStyle = v; g.fillRect(0, -4, w, h * 1.4); const e = g.createLinearGradient(w * 0.62, 0, w, 0); e.addColorStop(0, `rgba(${SH},0)`); e.addColorStop(1, `rgba(${SH},0.2)`); g.fillStyle = e; g.fillRect(0, -4, w, h * 1.4);
        brush(g, w * 0.26, h * 0.26, w * 0.2, h * 0.5, w * 0.3, h * 0.8, 1.9, `rgba(${LT},0.34)`); g.restore(); g.strokeStyle = `rgba(${LT},0.5)`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(w * 0.16, h * 0.76 + sag); g.quadraticCurveTo(w * 0.42, h * 1.03 + sag, w * 0.72, h * 0.86 + sag); g.stroke(); g.restore(); } } }
    wash(g, new RNG(12), S, S, 7, 40, 80, 0.12); return toTex(c);
  });
}
export function rockTex(base = '#a9a49c') {
  return cached('rock' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(21); g.fillStyle = base; g.fillRect(0, 0, S, S); wash(g, r, S, S, 12, 40, 90, 0.26, [SH, LT, '226,170,120'], 0.7);
    for (let i = 0; i < 26; i++) { const x = r.range(0, S), y = r.range(0, S), q = r.range(20, 46), lite = i % 2, a = r.range(0.1, 0.2); wrap(g, S, S, x, y, q * 1.5, i * 13, (e) => { g.fillStyle = lite ? `rgba(${LT},${a * 1.15})` : `rgba(${SH},${a})`; const P = []; for (let k = 0; k < 5; k++) { const t = (k / 5) * 6.283 + e.range(-0.35, 0.35), d = q * e.range(0.6, 1); P.push([Math.cos(t) * d * 1.35, Math.sin(t) * d * 0.62]); } g.beginPath(); P.forEach(([px, py], k) => { const [nx, ny] = P[(k + 1) % 5]; k ? g.lineTo(px * 0.86 + nx * 0.14, py * 0.86 + ny * 0.14) : g.moveTo(px * 0.86 + nx * 0.14, py * 0.86 + ny * 0.14); g.lineTo(px * 0.14 + nx * 0.86, py * 0.14 + ny * 0.86); }); g.fill(); if (lite) brush(g, P[3][0], P[3][1], (P[3][0] + P[4][0]) / 2, (P[3][1] + P[4][1]) / 2 - 1, P[4][0], P[4][1], 1.6, `rgba(${LT},0.5)`); }); } // broad chiselled planes, the light ones with a bright edge
    for (let i = 0; i < 11; i++) { const x = r.range(0, S), y = r.range(0, S), l = r.range(26, 70), a = r.range(-0.3, 0.3) + (r.chance(0.35) ? 1.35 : 0); wrap(g, S, S, x, y, l, i * 7 + 1, (e) => crack(g, e, 0, 0, l, a, e.range(0.9, 1.7), `rgba(${SH},0.42)`)); }
    return toTex(c);
  });
}
// a cliff face: tall slabs side by side, each with a lit and a shaded side and a bright ledge where it breaks off
export function cliffTex(base = '#a9a49c') {
  return cached('cliff' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(53), deep = gapOf(base, 0.16), N = 5; g.fillStyle = deep; g.fillRect(0, 0, S, S);
    for (let col = 0; col < N; col++) { let y = r.range(-70, 0); const y0 = y, x = (col + 0.5) * (S / N); while (y < y0 + S - 30) { let l = r.range(90, 150); if (y0 + S - y - l < 60) l = y0 + S - y; const w = (S / N) * r.range(0.54, 0.64), tone = vary(r, base, 0.8), ridge = r.range(-0.25, 0.3) * w; wrap(g, S, S, x, ((y % S) + S) % S, l + w, Math.floor(r.next() * 1e6), (q) => {
      const e = () => q.range(-4, 4), P = [[-w + e(), 7 + e()], [ridge + e(), -5], [w + e(), 9 + e()], [w + e(), l * 0.55], [w * 0.92 + e(), l + 3], [ridge, l + 9], [-w * 0.94 + e(), l + 2], [-w + e(), l * 0.5]], M = [ridge * 0.6 + e(), l * 0.5], poly = (L, f) => { g.fillStyle = f; g.beginPath(); L.forEach(([px, py], n) => (n ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill(); };
      poly(P, tone); poly([P[1], P[2], P[3], P[4], P[5], M], `rgba(${SH},0.15)`); poly([P[0], P[1], [ridge * 0.8, l * 0.2], [-w * 0.7, l * 0.24]], `rgba(${LT},0.26)`);
      const s = g.createLinearGradient(0, l * 0.55, 0, l + 6); s.addColorStop(0, `rgba(${SH},0)`); s.addColorStop(1, `rgba(${SH},0.2)`); poly(P, s); brush(g, P[0][0] + 2, P[0][1] + 1, (P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, P[1][0], P[1][1] + 1, 1.7, `rgba(${LT},0.6)`);
      if (q.chance(0.5)) crack(g, q, q.range(-w * 0.5, w * 0.4), l * 0.4, l * 0.34, 1.5, 1.1, `rgba(${SH},0.3)`); }); y += l; } }
    wash(g, r, S, S, 6, 60, 110, 0.12, [SH, LT]);
    return toTex(c);
  });
}
export function barkTex(base = '#7a5a40') {
  return cached('bark' + base, () => {
    const W = 128, H = 256, [c, g] = paint(W, H), r = new RNG(2); base = mixHex(base, '#a8784e', 0.2); g.fillStyle = gapOf(base, 0.24); g.fillRect(0, 0, W, H);
    // long, smooth plates that run into one another, each with a warm lit side
    for (let col = 0; col < 7; col++) { let y = r.range(-60, 0); const x0 = (col + 0.5) * (W / 7); while (y < H) { const l = r.range(56, 120), w = r.range(16, 23), tone = mixHex(base, r.chance(0.5) ? lightOf(base, 0.12) : shadeOf(base, 0.09), r.next()), yy = y, dx = r.range(-2, 2); wrap(g, W, H, x0 + dx, ((yy % H) + H) % H, l + 6, Math.floor(r.next() * 1e6), (q) => { const b = q.range(-5, 5), p = () => { g.beginPath(); g.moveTo(b * 0.3, -4); g.bezierCurveTo(-w * 0.62, l * 0.12, -w * 0.5 + b, l * 0.7, b * 0.6, l + 4); g.bezierCurveTo(w * 0.5 + b, l * 0.7, w * 0.62, l * 0.12, b * 0.3, -4); }; g.fillStyle = tone; p(); g.fill(); g.save(); p(); g.clip(); const s = g.createLinearGradient(-w * 0.5, 0, w * 0.5, 0); s.addColorStop(0, 'rgba(255,224,176,0.34)'); s.addColorStop(0.4, 'rgba(255,224,176,0)'); s.addColorStop(1, `rgba(${SH},0.3)`); g.fillStyle = s; g.fillRect(-w, -5, w * 2, l + 10); g.restore(); brush(g, q.range(-2, 2), l * 0.16, b * 0.7 + q.range(-2, 2), l * 0.5, b * 0.8, l * 0.86, 1.3, `rgba(96,34,52,0.24)`); }); y += l * 0.86; } }
    for (const [x, y] of [[38, 80]]) { for (const [q, col] of [[9, `rgba(${SH},0.3)`], [6, shadeOf(base, 0.2)], [3.4, shadeOf(base, 0.34)]]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, q * 0.72, q * 1.15, 0.1, 0, 7); g.fill(); } }
    return toTex(c);
  });
}
export function spireTex() {
  return cached('spire', () => {
    const [c, g] = paint(256, 512), r = new RNG(31), base = '#eef1f7'; g.fillStyle = '#b4bfdc'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 16; y++) { let x = (y % 2) * -40; const end = x + 256; while (x < end - 4) { let w = r.range(56, 96); if (end - x - w < 44) w = end - x; const col = mixHex(base, r.chance(0.3) ? '#d2def4' : '#e6e6f4', r.next()); wrap(g, 256, 512, x + 0.9, y * 32 + 0.9, 100, Math.floor(r.next() * 1e6), (q) => stone(g, q, w - 1.8, 30.2, col, { c: 2, j: 0.3, k: 0.55, cracks: 0.04 })); x += w; } }
    wash(g, r, 256, 512, 10, 50, 100, 0.12, ['150,160,220', '255,255,255']);
    for (const [y, h] of [[0, 11], [499, 13]]) { g.fillStyle = '#e2b850'; g.fillRect(0, y, 256, h); g.fillStyle = '#fbe6a0'; g.fillRect(0, y, 256, 2.4); g.fillStyle = '#b08440'; g.fillRect(0, y + h - 2, 256, 2.6); for (let x = 8; x < 256; x += 16) { g.fillStyle = '#b08440'; g.beginPath(); g.moveTo(x - 4, y + h / 2); g.lineTo(x, y + 2.6); g.lineTo(x + 4, y + h / 2); g.lineTo(x, y + h - 2.6); g.fill(); g.fillStyle = '#fff4c8'; g.beginPath(); g.arc(x + 8, y + h / 2, 1.5, 0, 7); g.fill(); } }
    return toTex(c);
  });
}
export function dungeonFloor(base = '#5d6070') {
  return cached('dfloor' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(41); g.fillStyle = gapOf(base, 0.3); g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const col = vary(r, base, 0.8); g.save(); g.translate(x * 64 + 1.3, y * 64 + 1.3); stone(g, new RNG(x * 17 + y * 5 + 2), 61.4, 61.4, col, { c: 4, j: 0.6, k: 0.75, cracks: 0.3 }); if ((x + y * 2) % 5 === 0) { g.strokeStyle = `rgba(${SH},0.26)`; g.lineWidth = 2; g.beginPath(); g.roundRect(8, 8, 45, 45, 5); g.stroke(); g.strokeStyle = `rgba(${LT},0.2)`; g.lineWidth = 1.2; g.beginPath(); g.roundRect(9.2, 9.6, 45, 45, 5); g.stroke(); } g.restore(); }
    wash(g, r, S, S, 9, 40, 84, 0.13); return toTex(c);
  });
}
export function doorTex() {
  return cached('door', () => {
    const [c, g] = paint(128, 192, 3), r = new RNG(14); g.fillStyle = '#6a4a4e'; g.fillRect(0, 0, 128, 192);
    // the dressed stones of the arch, then five boards, iron straps with rivets and a ring handle
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) * (Math.PI / 9); g.save(); g.translate(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.rotate(a + Math.PI / 2); g.translate(-10.6, -6); stone(g, new RNG(i + 3), 21.2, 12, i % 2 ? '#d6c8b6' : '#c4b6ae', { c: 1.8, j: 0.4, drop: 0, cracks: 0 }); g.restore(); } for (const x of [-1, 117]) for (let i = 0; i < 6; i++) { g.save(); g.translate(x, 66 + i * 21.4); stone(g, new RNG(i * 3 + x), 12, 20.4, i % 2 ? '#c4b6ae' : '#d6c8b6', { c: 1.8, j: 0.4, drop: 0, cracks: 0 }); g.restore(); }
    g.save(); g.beginPath(); g.roundRect(11, 11, 106, 190, [53, 53, 0, 0]); g.clip(); const W = 106 / 5; for (let i = 0; i < 5; i++) { g.save(); g.translate(11 + i * W, 0); g.beginPath(); g.rect(0, 0, W, 192); g.clip(); g.fillStyle = ['#b0703c', '#bc7c46', '#a46636', '#b87642', '#aa6c3a'][i]; g.fillRect(0, 0, W, 192); grain(g, r, W, 192, { gap: 3.4, knots: 0.8 }); g.fillStyle = 'rgba(96,36,56,0.6)'; g.fillRect(0, 0, 1.5, 192); g.fillStyle = 'rgba(255,226,180,0.4)'; g.fillRect(1.5, 0, 1.6, 192); g.restore(); }
    const sh = g.createLinearGradient(0, 11, 0, 48); sh.addColorStop(0, `rgba(${SH},0.55)`); sh.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = sh; g.fillRect(0, 0, 128, 60);
    for (const y of [58, 142]) { g.fillStyle = `rgba(${SH},0.4)`; g.fillRect(11, y + 2.5, 106, 11); g.fillStyle = '#66647c'; g.fillRect(11, y, 106, 11); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(11, y, 106, 1.8); g.fillStyle = `rgba(${SH},0.4)`; g.fillRect(11, y + 9.2, 106, 1.8); for (let x = 20; x < 116; x += 14.6) nail(g, x, y + 5.4, 2.1, '#8c8aa4'); }
    g.restore(); g.strokeStyle = 'rgba(82,40,62,0.75)'; g.lineWidth = 2; g.beginPath(); g.roundRect(11, 11, 106, 190, [53, 53, 0, 0]); g.stroke();
    g.fillStyle = '#8a5a30'; g.beginPath(); g.ellipse(97.6, 101.4, 6, 7, 0, 0, 7); g.fill(); g.fillStyle = '#d9a83c'; g.beginPath(); g.ellipse(97, 100, 5.4, 6.4, 0, 0, 7); g.fill(); g.fillStyle = '#fbe39a'; g.beginPath(); g.arc(95.4, 97.6, 1.6, 0, 7); g.fill(); g.strokeStyle = '#8a5a30'; g.lineWidth = 3.6; g.beginPath(); g.arc(97, 109, 7, 0, 7); g.stroke(); g.strokeStyle = '#e8bc50'; g.lineWidth = 2.2; g.beginPath(); g.arc(97, 108.6, 7, 0, 7); g.stroke();
    g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.roundRect(0, -1, 128, 195, [65, 65, 0, 0]); g.fillStyle = '#000'; g.fill(); const t = toTex(c, false); t.userData.cut = true; return t;
  });
}
export function windowTex() {
  return cached('window', () => {
    const [c, g] = paint(96, 112, 3), r = new RNG(15), arch = (m) => { g.beginPath(); g.roundRect(m, m, 96 - m * 2, 112 - m * 2, [48 - m, 48 - m, 3, 3]); };
    g.fillStyle = '#9a6238'; arch(0); g.fill(); g.save(); g.clip(); grain(g, r, 96, 112, { gap: 5, knots: 0 }); g.restore(); g.strokeStyle = 'rgba(255,226,190,0.4)'; g.lineWidth = 1.4; arch(1.4); g.stroke(); g.strokeStyle = 'rgba(88,40,56,0.7)'; g.lineWidth = 2.2; arch(9.4); g.stroke();
    g.save(); arch(10); g.clip(); const gl = g.createLinearGradient(0, 10, 0, 102); gl.addColorStop(0, '#fff0c0'); gl.addColorStop(0.5, '#ffdf8e'); gl.addColorStop(1, '#ffc254'); g.fillStyle = gl; g.fillRect(0, 0, 96, 112);
    const lamp = g.createRadialGradient(48, 62, 2, 48, 62, 40); lamp.addColorStop(0, 'rgba(255,255,236,0.85)'); lamp.addColorStop(1, 'rgba(255,255,220,0)'); g.fillStyle = lamp; g.fillRect(0, 0, 96, 112);
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(208,96,70,0.62)'; g.beginPath(); g.moveTo(48 + s * 40, 8); g.lineTo(48 + s * 10, 8); g.quadraticCurveTo(48 + s * 20, 50, 48 + s * 32, 62); g.quadraticCurveTo(48 + s * 29, 84, 48 + s * 34, 104); g.lineTo(48 + s * 40, 104); g.fill(); g.strokeStyle = 'rgba(120,40,40,0.35)'; g.lineWidth = 1.2; for (const k of [18, 25, 32]) { g.beginPath(); g.moveTo(48 + s * k, 8); g.quadraticCurveTo(48 + s * (k + 6), 46, 48 + s * 35, 62); g.stroke(); } } // drawn curtains
    g.strokeStyle = 'rgba(176,104,62,0.5)'; g.lineWidth = 1.2; for (let k = -6; k < 8; k++) { g.beginPath(); g.moveTo(k * 17 + 4, 0); g.lineTo(k * 17 + 76, 112); g.moveTo(k * 17 + 4, 112); g.lineTo(k * 17 + 76, 0); g.stroke(); } // leaded panes
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(16, 74); g.lineTo(34, 24); g.lineTo(41, 24); g.lineTo(20, 84); g.fill(); g.restore();
    for (const [x, y, w, h] of [[45, 10, 6, 92], [10, 54, 76, 6]]) { g.fillStyle = 'rgba(150,70,50,0.4)'; g.fillRect(x + 1, y + 1.6, w, h); g.fillStyle = '#9a6238'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,226,190,0.36)'; g.fillRect(x, y, w > h ? w : 1.4, w > h ? 1.4 : h); }
    const t = toTex(c, false); t.userData.cut = true; return t;
  });
}
export function signTex(text, icon, color = '#2f4a8a') {
  return cached('sign' + text + icon, () => {
    const [c, g] = paint(512, 192), r = new RNG(18), rr = (m, q) => { g.beginPath(); g.roundRect(m, m, 512 - m * 2, 192 - m * 2, q); };
    g.fillStyle = '#6a4238'; rr(0, 28); g.fill(); g.fillStyle = '#dca866'; rr(6, 24); g.fill(); g.save(); g.clip(); grain(g, r, 512, 192, { gap: 5, knots: 0 }); g.restore(); g.strokeStyle = 'rgba(255,238,206,0.55)'; g.lineWidth = 2.4; rr(8, 22); g.stroke(); g.strokeStyle = 'rgba(96,40,48,0.6)'; g.lineWidth = 5; rr(21, 17); g.stroke(); // a carved frame round a painted board
    g.fillStyle = color; rr(22, 16); g.fill(); g.save(); g.clip(); for (let i = 0; i < 3; i++) { g.save(); g.translate(0, 22 + i * 50); grain(g, r, 512, 50, { gap: 9, knots: 0, k: 0.45 }); g.restore(); g.fillStyle = 'rgba(16,6,24,0.35)'; g.fillRect(0, 71 + i * 50, 512, 1.6); g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, 72.6 + i * 50, 512, 1.4); } const sh = g.createLinearGradient(0, 22, 0, 60); sh.addColorStop(0, 'rgba(10,4,20,0.4)'); sh.addColorStop(1, 'rgba(10,4,20,0)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 60); g.restore(); for (const x of [14, 498]) for (const y of [14, 178]) nail(g, x, y, 4.6, '#6a6068');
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
// a heap of cumulus painted the way an animator does: billows from the back to the front, each one shape with a bright crown that melts into a cool foot
export function cloudSprite(seed = 1) {
  return cached('cloud' + seed, () => {
    const [c, g] = paint(256, 128, 2), r = new RNG(seed * 17 + 3), hump = [r.range(0.32, 0.45), r.range(0.6, 0.72)], top = (u) => (15 + 50 * Math.exp(-(((u - hump[0]) / 0.17) ** 2)) + 32 * Math.exp(-(((u - hump[1]) / 0.15) ** 2))) * Math.min(1, Math.sin(Math.PI * u) * 2);
    const billow = (x, y, q) => { const P = [[0, q * 0.25, q * 0.8]]; for (let k = 0; k < 7; k++) { const a = Math.PI * (1.04 + (k / 6) * 0.92) + r.range(-0.12, 0.12), d = q * r.range(0.5, 0.68); P.push([Math.cos(a) * d * 1.25, Math.sin(a) * d * 0.9 + q * 0.12, q * r.range(0.26, 0.46)]); }
      const f = g.createLinearGradient(x - q * 0.2, y - q, x + q * 0.2, y + q * 1.05); f.addColorStop(0, '#ffffff'); f.addColorStop(0.42, '#ffffff'); f.addColorStop(0.72, '#e4eefc'); f.addColorStop(1, '#c6d8f5'); g.fillStyle = f; g.beginPath(); for (const [dx, dy, w] of P) { g.moveTo(x + dx + w, y + dy); g.arc(x + dx, y + dy, w, 0, 7); } g.fill(); };
    const L = []; for (let row = 0; row < 3; row++) for (let i = 0; i < 6 + row; i++) { const u = (i + 0.5 + r.range(-0.22, 0.22)) / (6 + row), h = top(u) * [1, 0.62, 0.26][row], q = [20, 19, 15][row] * r.range(0.8, 1.2) * Math.min(1, 0.55 + top(u) / 70); L.push([26 + u * 204, 102 - h + q * 0.35, q, row]); }
    for (const [x, y, q] of L) { g.fillStyle = '#d3e1f8'; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x + q, y); g.lineTo(x + q * 1.1, 112); g.lineTo(x - q * 1.1, 112); g.fill(); }
    L.forEach(([x, y, q, row]) => { if (row) { g.save(); g.globalCompositeOperation = 'source-atop'; blot(g, x + 3, y - q * 0.4, q * 1.55, q * 1.1, 0, '150,182,236', 0.36); g.restore(); } /* the shade it throws on the billow behind */ billow(x, y, q); });
    g.globalCompositeOperation = 'destination-in'; const f = g.createLinearGradient(0, 78, 0, 114); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 128);
    return toTex(c, false);
  });
}
export function cloudSea() {
  return cached('cloudsea', () => {
    const S = 512, c = canvas(S, S), g = c.getContext('2d'), r = new RNG(77); g.fillStyle = '#cfe0f6'; g.fillRect(0, 0, S, S); wash(g, r, S, S, 10, 80, 160, 0.3, ['150,184,236', '255,255,255']);
    for (let i = 0; i < 90; i++) { const x = r.range(0, S), y = r.range(0, S), s = r.range(22, 66); wrap(g, S, S, x, y, s * 1.7, i * 3 + 1, (q) => { const P = [[0, 0, s]]; for (let k = 0; k < 6; k++) { const a = k * 1.05 + q.next(); P.push([Math.cos(a) * s * 0.74, Math.sin(a) * s * 0.55, s * q.range(0.36, 0.62)]); } for (const [dx, dy, k, col] of [[2, 7, 1, '#b7cdef'], [0, 0, 0.95, '#eef5ff'], [-3, -5, 0.68, '#ffffff']]) { g.fillStyle = col; for (const [px, py, ps] of P) { g.beginPath(); g.arc(px + dx, py + dy, ps * k, 0, 7); g.fill(); } } }); }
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
    const [c, g] = paint(128, 128), r = new RNG(13), lo = shadeOf(color, 0.12), hi = mixHex(lightOf(color, 0.2), '#f2f59a', 0.24), lobe = (x, w, h, bend, a, b) => { const q = g.createLinearGradient(0, 128, 0, 128 - h); q.addColorStop(0, a); q.addColorStop(0.35, mixHex(a, b, 0.4)); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x - w * 0.9 + bend * 0.2, 128 - h * 0.55, x + bend, 128 - h); g.quadraticCurveTo(x + w * 1.1 + bend * 0.35, 128 - h * 0.5, x + w, 128); g.fill(); };
    for (let i = 0; i < 17; i++) { const back = i < 7, x = 16 + ((i * 47) % 98) + r.range(-3, 3), h = back ? r.range(80, 120) : r.range(44, 92), t = back ? 0.35 : r.range(0.7, 1); lobe(x, r.range(3.6, 5.8), h, (x - 64) * 0.22 + r.range(-14, 14), lo, mixHex(color, hi, t)); } // broad clean blades, from the tone of the ground to a sunlit tip
    return toTex(c, false);
  });
}
export function flowerTex(colors) {
  return cached('flower' + colors.join(), () => {
    const [c, g] = paint(128, 128), r = new RNG(17), G = '#6cb04e';
    for (let i = 0; i < 12; i++) { const x = 12 + i * 9 + r.range(-3, 3), h = r.range(20, 48), b = r.range(-10, 10), q = g.createLinearGradient(0, 128, 0, 128 - h); q.addColorStop(0, shadeOf(G, 0.14)); q.addColorStop(1, lightOf(G, 0.12)); g.fillStyle = q; g.beginPath(); g.moveTo(x - 3, 128); g.quadraticCurveTo(x + b * 0.3 - 1, 128 - h * 0.6, x + b, 128 - h); g.quadraticCurveTo(x + b * 0.3 + 3, 128 - h * 0.5, x + 3, 128); g.fill(); }
    for (let i = 0; i < 5; i++) { const x = 20 + i * 22 + r.range(-5, 5), y = i % 2 ? r.range(26, 42) : r.range(50, 74), q = i % 2 ? 1.18 : 0.92, col = colors[i % colors.length], rot = r.range(0, 1.2);
      g.strokeStyle = shadeOf(G, 0.06); g.lineWidth = 2; g.beginPath(); g.moveTo(x - 2, 128); g.quadraticCurveTo(x + 6, (128 + y) / 2, x, y); g.stroke(); for (const s of [-1, 1]) { const ly = y + (128 - y) * (s > 0 ? 0.5 : 0.68); g.fillStyle = s > 0 ? lightOf(G, 0.1) : G; g.beginPath(); g.moveTo(x + 2, ly); g.quadraticCurveTo(x + s * 8, ly - 12, x + s * 15, ly - 9); g.quadraticCurveTo(x + s * 9, ly, x + 2, ly); g.fill(); }
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(q, q); const petal = (k, f) => { g.save(); g.rotate(k * 1.2566); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-9, -5, -8.6, -15, -1.6, -15.6); g.quadraticCurveTo(0, -13.6, 1.6, -15.6); g.bezierCurveTo(8.6, -15, 9, -5, 0, 0); g.fill(); g.restore(); };
      const p = g.createRadialGradient(0, 0, 2, 0, 0, 16); p.addColorStop(0, mixHex(col, '#e07aa8', 0.34)); p.addColorStop(0.5, col); p.addColorStop(1, mixHex(col, '#ffffff', 0.45)); g.save(); g.translate(0.4, 1.4); for (let k = 0; k < 5; k++) petal(k, mixHex(col, '#7a5ab0', 0.42)); g.restore(); for (let k = 0; k < 5; k++) petal(k, p);
      g.fillStyle = '#f0a030'; g.beginPath(); g.arc(0, 0.6, 3.9, 0, 7); g.fill(); g.fillStyle = '#ffe068'; g.beginPath(); g.arc(-0.2, -0.2, 3.3, 0, 7); g.fill(); g.restore(); }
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
    const S = 128, [c, g] = paint(S, S, 4), r = new RNG(4); g.fillStyle = '#4fc0e4'; g.fillRect(0, 0, S, S); wash(g, r, S, S, 12, 18, 44, 0.32, ['36,120,206', '140,240,240'], 0.55);
    // a net of light: the edges between scattered cells (worked out on half the points), thick where the cells are wide apart
    const P = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) P.push([(x + 0.5 + r.range(-0.36, 0.36)) * S / 4, (y + 0.5 + r.range(-0.36, 0.36)) * S / 4]); const N = S * 2, net = document.createElement('canvas'); net.width = net.height = N; const ng = net.getContext('2d'), id = ng.createImageData(N, N), D = id.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let d0 = 1e9, d1 = 1e9; const px = x / 2 + 4 * Math.sin((y / N) * 12.566), py = y / 2 + 4 * Math.sin((x / N) * 12.566); for (const [qx, qy] of P) { let dx = Math.abs(px - qx) % S, dy = Math.abs(py - qy) % S; if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const d = Math.sqrt(dx * dx + dy * dy * 2.4); if (d < d0) { d1 = d0; d0 = d; } else if (d < d1) d1 = d; } const e = d1 - d0, w = 0.5 + 2.3 * (0.5 + 0.5 * Math.sin(px * 0.147 + py * 0.098)), a = e < w ? 0.55 : e < w + 2.2 ? 0.16 : 0; if (a) { const k = (y * N + x) * 4; D[k] = 236; D[k + 1] = D[k + 2] = 255; D[k + 3] = a * 255; } } ng.putImageData(id, 0, 0); g.drawImage(net, 0, 0, S, S);
    for (let i = 0; i < 7; i++) { const x = r.range(6, S - 6), y = r.range(4, S - 4), q = r.range(5, 12); brush(g, x - q, y, x, y - 1.2, x + q, y, 1.3, 'rgba(255,255,255,0.75)'); }
    return toTex(c);
  });
}
export function bannerTex(color = '#2f4a8a', trim = '#e0b040') {
  return cached('banner' + color + trim, () => {
    const [c, g] = paint(64, 160, 4), path = (m) => { g.beginPath(); g.moveTo(1 + m, 0); g.lineTo(63 - m, 0); g.lineTo(63 - m, 152 - m * 1.9); g.lineTo(32, 126 - m * 0.4); g.lineTo(1 + m, 152 - m * 1.9); g.closePath(); };
    g.strokeStyle = trim; g.lineWidth = 1.1; for (let i = 0; i <= 30; i++) { const x = 1.6 + i * 2.03, y = 152 - 26 * (1 - Math.abs(x - 32) / 31); g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x, y + 7.5); g.stroke(); } // fringe
    g.fillStyle = color; path(0); g.fill(); g.save(); g.clip(); for (const x of [10, 24, 41, 55]) { const gr = g.createLinearGradient(x - 8, 0, x + 8, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,0.22)'); gr.addColorStop(0.5, `rgba(${SH},0.3)`); gr.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = gr; g.fillRect(x - 8, 0, 16, 160); } // folds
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
    const S = 256, [c, g] = paint(S, S), r = new RNG(31); plaster(g, r, base); wash(g, r, S, S, 10, 36, 70, 0.2, ['196,112,80', '255,240,206']);
    for (let k = 0; k < 2; k++) { const x0 = r.range(26, 176), y0 = r.range(26, 196), sd = k * 7 + 5, rag = (m) => { const e = new RNG(sd), P = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, d = 1 + e.range(-0.16, 0.16); P.push([x0 + 28 + Math.cos(a) * (30 + m) * d, y0 + 16 + Math.sin(a) * (17 + m) * d]); } g.beginPath(); P.forEach((p, i) => { const q = P[(i + 1) % 9], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!i) { const z = P[8]; g.moveTo((z[0] + p[0]) / 2, (z[1] + p[1]) / 2); } g.quadraticCurveTo(p[0], p[1], mx, my); }); g.closePath(); }; // bricks where the plaster has fallen away
      g.fillStyle = lightOf(base, 0.22); rag(2.6); g.fill(); g.fillStyle = gapOf(base, 0.24); rag(0); g.fill(); g.save(); rag(0); g.clip(); for (let j = 0; j < 3; j++) for (let i = -1; i < 3; i++) { g.save(); g.translate(x0 + i * 26 + (j % 2) * 13, y0 - 4 + j * 13.4); stone(g, new RNG(i * 5 + j * 3 + sd), 24.4, 12, mixHex(shadeOf(base, 0.1), '#c8704a', 0.4 + r.next() * 0.35), { c: 1.4, j: 0.4, cracks: 0 }); g.restore(); } const sh = g.createLinearGradient(0, y0 - 2, 0, y0 + 10); sh.addColorStop(0, `rgba(${SH},0.42)`); sh.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = sh; g.fillRect(x0 - 10, y0 - 6, 90, 20); g.restore(); }
    for (let i = 0; i < 4; i++) crack(g, r, r.range(20, 236), r.range(20, 220), r.range(18, 40), r.range(0, 6), 0.8, 'rgba(170,90,90,0.32)');
    return toTex(c);
  });
}
// vertical boards with battens over the joints
export function boardTex(base = '#3e3a44') {
  return cached('boards' + base, () => {
    const [c, g] = paint(256, 256), r = new RNG(33), n = 8, w = 256 / n; base = lightOf(base, 0.06);
    for (let i = 0; i < n; i++) { g.save(); g.beginPath(); g.rect(i * w, 0, w, 256); g.clip(); g.fillStyle = mixHex(base, r.chance(0.5) ? lightOf(base, 0.12) : shadeOf(base, 0.08), r.next()); g.fillRect(i * w, 0, w, 256); g.translate(i * w, 0); grain(g, r, w, 256, { gap: 4.4, knots: 0.9 }); g.restore(); }
    for (let i = 0; i <= n; i++) { const x = i * w; const q = g.createLinearGradient(x + 4, 0, x + 10, 0); q.addColorStop(0, `rgba(${SH},0.5)`); q.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = q; g.fillRect(x + 4, 0, 6, 256); g.fillStyle = mixHex(base, shadeOf(base, 0.14), 0.8); g.fillRect(x - 4.5, 0, 9, 256); g.fillStyle = 'rgba(255,244,226,0.3)'; g.fillRect(x - 4.5, 0, 1.7, 256); g.fillStyle = `rgba(${SH},0.34)`; g.fillRect(x + 2.6, 0, 1.9, 256); for (const y of [30, 160]) nail(g, x, y, 1.5, '#8a849c'); }
    wash(g, r, 256, 256, 7, 40, 80, 0.12); return toTex(c);
  });
}
// stacked round logs with pale chinking between them
export function logTex(base = '#8a5a3a') {
  return cached('logs' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(35), rows = 8, h = S / rows; base = mixHex(base, '#c07a48', 0.26); g.fillStyle = '#e2d8d0'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < rows; y++) { const b = mixHex(base, r.chance(0.5) ? lightOf(base, 0.1) : shadeOf(base, 0.08), r.next()); g.save(); g.translate(0, y * h); g.beginPath(); g.moveTo(-4, 3); for (let x = -4; x <= 260; x += 12) g.lineTo(x, 2 + Math.sin(x * 0.0491 + y) * 0.9); for (let x = 260; x >= -4; x -= 12) g.lineTo(x, h - 2.4 + Math.sin(x * 0.0491 + y * 2) * 0.9); g.closePath(); g.save(); g.translate(0, 2.2); g.fillStyle = `rgba(${SH},0.32)`; g.fill(); g.restore(); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shadeOf(b, 0.04)); gr.addColorStop(0.18, lightOf(b, 0.2)); gr.addColorStop(0.42, lightOf(b, 0.04)); gr.addColorStop(0.7, shadeOf(b, 0.08)); gr.addColorStop(1, mixHex(shadeOf(b, 0.24), '#5a3a7a', 0.2)); g.fillStyle = gr; g.fill(); g.clip(); grain(g, r, S, h, { gap: 4.4, knots: 1 }); g.restore(); }
    return toTex(c);
  });
}
// white plaster panels between lacquered posts and rails (no braces)
export function panelTex(wall = '#f6f0e6', post = '#b8352a') {
  return cached('panel' + wall + post, () => {
    const [c, g] = paint(256, 256), r = new RNG(37); plaster(g, r, wall);
    for (const [x, w] of [[16, 104], [136, 120]]) { const gr = g.createLinearGradient(0, 12, 0, 30); gr.addColorStop(0, `rgba(${SH},0.24)`); gr.addColorStop(1, `rgba(${SH},0)`); g.fillStyle = gr; g.fillRect(x, 12, w, 18); g.fillStyle = mixHex(wall, shadeOf(post, 0.1), 0.14); g.fillRect(x, 178, w, 66); const n = Math.round(w / 13); for (let i = 1; i < n; i++) { const px = x + (i * w) / n; g.fillStyle = 'rgba(150,84,120,0.24)'; g.fillRect(px, 178, 1.2, 66); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 1, 178, 0.8, 66); } } // wainscot
    const lac = { gap: 6, k: 0.4, knots: 0 }; beamAt(g, r, 0, 168, 256, 10, post, lac); beamAt(g, r, 0, 0, 16, 256, post, lac); beamAt(g, r, 120, 0, 16, 256, post, lac); beamAt(g, r, 0, 0, 256, 12, post, lac); beamAt(g, r, 0, 244, 256, 12, shadeOf(post, 0.06), lac);
    for (const x of [8, 128]) for (const y of [6, 173, 250]) { g.fillStyle = '#6a4a1a'; g.beginPath(); g.arc(x + 0.3, y + 0.7, 4, 0, 7); g.fill(); g.fillStyle = '#d8a83a'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.fillStyle = '#fbe6a0'; g.beginPath(); g.arc(x - 1, y - 1.1, 1.1, 0, 7); g.fill(); } // brass caps
    return toTex(c);
  });
}
// dark lava-stone blocks with a faint ember glow in the joints
export function basaltTex(base = '#4a4446') {
  return cached('basalt' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(39), rows = 5, h = S / rows; base = mixHex(base, '#6a5a78', 0.3); g.fillStyle = '#8a3626'; g.fillRect(0, 0, S, S); wash(g, r, S, S, 14, 24, 50, 0.7, ['255,150,60', '120,40,60'], 0.4);
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -40; const end = x + S; while (x < end - 4) { let w = r.range(50, 90); if (end - x - w < 40) w = end - x; const col = mixHex(base, r.chance(0.5) ? lightOf(base, 0.1) : shadeOf(base, 0.1), r.next()); wrap(g, S, S, x + 1.4, y * h + 1.4, 95, Math.floor(r.next() * 1e6), (q) => { stone(g, q, w - 2.8, h - 2.8, col, { c: 4, j: 1, k: 0.85, cracks: 0.2, drop: 0 }); if (q.chance(0.18)) { const u = w * q.range(0.25, 0.7); crack(g, q, u, 2, h * 0.7, 1.4, 1.4, 'rgba(255,140,60,0.85)'); } }); x += w; } }
    return toTex(c);
  });
}
// flat overlapping shingles (or slates)
export function shingleTex(base = '#4a4a5a') {
  return cached('shingle' + base, () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(41), rows = 9, h = S / rows; base = lightOf(base, 0.04); g.fillStyle = gapOf(base, 0.3); g.fillRect(0, 0, S, S); const R = [];
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -14; const end = x + S, row = []; while (x < end - 2) { let w = r.range(22, 38); if (end - x - w < 17) w = end - x; row.push([x, w, vary(r, base), r.range(-1, 1.3), r.next()]); x += w; } R.push(row); }
    for (let y = rows; y >= -1; y--) for (const [x, w, col, sag, t] of R[(y + rows) % rows]) for (const ox of [-S, 0, S]) { if (x + ox > S || x + ox + w < 0) continue; const L = h + 1.4 + sag, p = () => { g.beginPath(); g.moveTo(0.4, -3); g.lineTo(w - 0.4, -3); g.lineTo(w - 0.4, L - 3); g.quadraticCurveTo(w - 0.6, L + 0.4, w - 4, L + 0.4); g.lineTo(4, L + 0.4); g.quadraticCurveTo(0.6, L + 0.4, 0.4, L - 3); g.closePath(); }; g.save(); g.translate(x + ox, y * h); g.save(); g.translate(0, 2.2); g.fillStyle = `rgba(${SH},0.36)`; p(); g.fill(); g.restore(); g.fillStyle = col; p(); g.fill(); g.save(); g.clip(); const gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, `rgba(${SH},0.42)`); gr.addColorStop(0.45, `rgba(${SH},0.03)`); gr.addColorStop(0.6, `rgba(${LT},0)`); gr.addColorStop(1, `rgba(${LT},0.2)`); g.fillStyle = gr; g.fillRect(0, -3, w, L + 4); const u = w * (0.2 + t * 0.5); brush(g, u, L * 0.3, u + 1, L * 0.6, u - 0.6, L * 0.95, 1.6, t > 0.5 ? `rgba(${LT},0.24)` : `rgba(${SH},0.2)`); g.restore(); brush(g, 2, L - 0.9, w * 0.4, L - 1.4, w * (0.6 + t * 0.34), L - 0.9, 1.3, `rgba(${LT},0.5)`); g.restore(); }
    wash(g, r, S, S, 7, 40, 80, 0.12); return toTex(c);
  });
}
// tiles under a blanket of snow: mostly white, a few ridges and the odd dark gap
export function snowRoofTex() {
  return cached('snowRoof', () => {
    const S = 256, [c, g] = paint(S, S), r = new RNG(43); g.fillStyle = '#f6fafe'; g.fillRect(0, 0, S, S); wash(g, r, S, S, 12, 30, 76, 0.2, ['150,182,236', '255,255,255', '196,190,240'], 0.45);
    for (let y = 0; y < 5; y++) { const yy = y * 51.2 + 34, f = (x) => Math.sin(x * 0.0491 + y * 2) * 4 + Math.sin(x * 0.0982 + y * 3) * 2; g.beginPath(); g.moveTo(0, yy + f(0)); for (let x = 0; x <= S; x += 4) g.lineTo(x, yy + f(x)); g.lineTo(S, yy + 16); g.lineTo(0, yy + 16); g.closePath(); const gr = g.createLinearGradient(0, yy - 5, 0, yy + 14); gr.addColorStop(0, 'rgba(138,172,232,0.42)'); gr.addColorStop(1, 'rgba(138,172,232,0)'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x, yy - 1.6 + f(x)); g.stroke(); } // soft drifts over the courses
    return toTex(c);
  });
}
// square floor tiles with grout
export function tileFloor(base = '#c07a50') {
  return cached('tiles' + base, () => {
    const [c, g] = paint(256, 256), r = new RNG(45), n = 4, w = 256 / n; g.fillStyle = gapOf(base, 0.2); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const col = vary(r, base, 0.8); g.save(); g.translate(x * w + 1.4, y * w + 1.4); stone(g, new RNG(x * 7 + y * 13 + 4), w - 2.8, w - 2.8, col, { c: 2.6, j: 0.3, k: 0.72, cracks: 0.05 }); const q = (w - 2.8) / 2; g.translate(q, q); g.strokeStyle = 'rgba(130,56,60,0.2)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -q * 0.72); g.lineTo(q * 0.72, 0); g.lineTo(0, q * 0.72); g.lineTo(-q * 0.72, 0); g.closePath(); g.stroke(); g.fillStyle = (x + y) % 2 ? 'rgba(255,240,214,0.26)' : 'rgba(130,56,60,0.15)'; for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, -q * 0.3, q * 0.13, q * 0.25, 0, 0, 7); g.fill(); } g.restore(); }
    wash(g, r, 256, 256, 7, 40, 80, 0.1); return toTex(c);
  });
}
// a window shutter: louvres, planks with a cut-out, a paper lattice or a riveted iron plate
export function shutterTex(color = '#4a7a5a', kind = 'slat') {
  return cached('shutter' + color + kind, () => {
    const W = 48, H = 96, [c, g] = paint(W, H, 3), r = new RNG(61), dk = shadeOf(color, 0.26), lt = lightOf(color, 0.16);
    g.fillStyle = color; g.fillRect(0, 0, W, H); grain(g, r, W, H, { gap: 4, knots: 0, k: 0.5 });
    if (kind === 'slat') { for (let y = 8; y < H - 9; y += 7.3) { if (Math.abs(y + 3 - 48) < 5) continue; g.fillStyle = mixHex(dk, '#5a3a8a', 0.2); g.fillRect(7, y, W - 14, 7.3); g.fillStyle = color; g.fillRect(7, y, W - 14, 5.4); g.fillStyle = lt; g.fillRect(7, y, W - 14, 1.7); } }
    else if (kind === 'plank') { for (const x of [0, 16, 32]) { g.fillStyle = `rgba(${SH},0.5)`; g.fillRect(x, 0, 1.5, H); g.fillStyle = 'rgba(255,240,220,0.32)'; g.fillRect(x + 1.5, 0, 1.4, H); } for (const y of [14, 74]) { g.fillStyle = `rgba(${SH},0.4)`; g.fillRect(2, y + 1.6, W - 4, 8); g.fillStyle = dk; g.fillRect(2, y, W - 4, 8); g.fillStyle = 'rgba(255,240,220,0.25)'; g.fillRect(2, y, W - 4, 1.2); for (const x of [8, 24, 40]) nail(g, x, y + 4, 1.4, '#6a6470'); } g.fillStyle = mixHex(dk, '#4a2a5a', 0.55); g.beginPath(); g.moveTo(24, 54); g.bezierCurveTo(12, 46, 15, 36, 24, 42); g.bezierCurveTo(33, 36, 36, 46, 24, 54); g.fill(); } // (a heart cut out of the boards)
    else if (kind === 'lattice') { g.fillStyle = '#f6eedc'; g.fillRect(4, 4, W - 8, H - 8); g.fillStyle = 'rgba(255,214,150,0.5)'; g.fillRect(4, 4, W - 8, H - 8); g.fillStyle = color; for (const x of [14, 24, 34]) g.fillRect(x - 0.9, 4, 1.8, H - 8); for (let y = 14; y < H - 6; y += 11) g.fillRect(4, y, W - 8, 1.8); }
    else { for (const y of [22, 48, 74]) { g.fillStyle = `rgba(${SH},0.5)`; g.fillRect(0, y + 1.6, W, 6); g.fillStyle = lt; g.fillRect(0, y, W, 6); for (const x of [6, 18, 30, 42]) nail(g, x, y + 3, 1.5, '#8a7e80'); } }
    g.strokeStyle = dk; g.lineWidth = 7; g.strokeRect(1, 1, W - 2, H - 2); g.strokeStyle = color; g.lineWidth = 5; g.strokeRect(1.6, 1.6, W - 3.2, H - 3.2); g.strokeStyle = 'rgba(255,245,225,0.35)'; g.lineWidth = 1; g.strokeRect(1, 1, W - 2, H - 2);
    return toTex(c, false);
  });
}
// what grows in a window box
export function boxPlantTex(colors) {
  return cached('boxplant' + colors.join(), () => {
    const W = 128, H = 48, [c, g] = paint(W, H, 3), r = new RNG(62), G = '#62a84c';
    for (let i = 0; i < 64; i++) { const x = r.range(3, W - 3), y = H - r.range(0, 24) * (0.7 + 0.3 * Math.sin(x * 0.2)), q = r.range(4, 7); g.fillStyle = i < 24 ? shadeOf(G, 0.16) : mixHex(G, r.chance(0.6) ? lightOf(G, 0.2) : shadeOf(G, 0.05), r.next()); g.beginPath(); g.ellipse(x, y, q, q * 0.52, r.range(-1.2, 1.2), 0, 7); g.fill(); }
    for (let i = 0; i < 18; i++) { const x = r.range(6, W - 6), y = H - r.range(8, 32), col = colors[i % colors.length], q = r.range(1.9, 2.8); for (const [d, f] of [[0.9, mixHex(col, '#7a5ab0', 0.4)], [0, col]]) { g.fillStyle = f; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * q, y + d + Math.sin(k * 1.257) * q, q * 0.9, 0, 7); g.fill(); } } g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(x, y, q * 0.6, 0, 7); g.fill(); }
    return toTex(c, false);
  });
}
// a rug or awning edge, a parchment notice
export function noticeTex(seed = 1) {
  return cached('notice' + seed, () => { const [c, g] = paint(40, 48, 3), r = new RNG(seed + 80); g.fillStyle = ['#f4ecd6', '#efe2c0', '#f8f2e2'][seed % 3]; g.beginPath(); g.moveTo(1, 2); for (let x = 1; x < 40; x += 4) g.lineTo(x, 1.5 + r.range(0, 1.4)); g.lineTo(39, 46); for (let x = 39; x > 1; x -= 4) g.lineTo(x, 46 + r.range(-1.4, 0.6)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(110,70,40,0.5)'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = '#5a3a2a'; g.fillRect(8, 6, 24, 2.6); g.fillStyle = 'rgba(70,46,36,0.55)'; for (let y = 13; y < 38; y += 3.6) g.fillRect(5, y, r.range(18, 30), 1.1); if (seed % 2) { g.fillStyle = '#b03a30'; g.beginPath(); g.arc(31, 39, 3.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(30, 38, 1.2, 0, 7); g.fill(); } else { g.strokeStyle = '#6a4a3a'; g.lineWidth = 1; g.strokeRect(11, 20, 18, 13); g.beginPath(); g.arc(20, 25, 3, 0, 7); g.stroke(); } nail(g, 20, 3.4, 1.5, '#b0463a'); return toTex(c, false); });
}
// fluted, weathered stone for column shafts (repeats once per five flutes)
export function fluteTex(color = '#c8c0b0') {
  return cached('flute' + color, () => { const W = 128, H = 256, [c, g] = paint(W, H, 2), r = new RNG(63); g.fillStyle = color; g.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { const x = i * W / 5, w = W / 5, q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, lightOf(color, 0.2)); q.addColorStop(0.16, color); q.addColorStop(0.24, mixHex(shadeOf(color, 0.18), '#6d5c94', 0.2)); q.addColorStop(0.5, shadeOf(color, 0.09)); q.addColorStop(0.8, lightOf(color, 0.06)); q.addColorStop(1, lightOf(color, 0.2)); g.fillStyle = q; g.fillRect(x, 0, w + 0.5, H); }
    wash(g, r, W, H, 7, 24, 60, 0.13); for (let i = 0; i < 3; i++) crack(g, r, r.range(12, W - 12), r.range(10, H - 60), r.range(24, 50), 1.5 + r.range(-0.4, 0.4), 1.1); return toTex(c); });
}
// one bay of an arcade: masonry with a deep round-arched opening, a parapet at its foot
export function arcadeTex(base = '#d8ccb0') {
  return cached('arcade' + base, () => {
    const S = 256, [c, g] = paint(S, S, 2), r = new RNG(83); g.fillStyle = gapOf(base, 0.22); g.fillRect(0, 0, S, S);
    for (let y = 0; y < 12; y++) { let x = y % 2 ? -22 : 0; while (x < S) { const w = r.range(34, 52); g.save(); g.translate(x + 0.8, y * 21.33 + 0.8); stone(g, r, w - 1.6, 19.8, vary(r, base, 0.8), { c: 2.2, j: 0.4, k: 0.6, cracks: 0.05 }); g.restore(); x += w; } }
    const path = (m) => { g.beginPath(); g.moveTo(66 - m, 232); g.lineTo(66 - m, 106); g.arc(128, 106, 62 + m, Math.PI, 0); g.lineTo(190 + m, 232); g.closePath(); };
    g.fillStyle = `rgba(${SH},0.3)`; path(20); g.fill(); for (let i = 0; i < 13; i++) { const a = Math.PI * (1 + i / 13), b = Math.PI * (1 + (i + 1) / 13) - 0.02; g.fillStyle = mixHex(lightOf(base, 0.14), shadeOf(base, 0.08), r.next()); g.beginPath(); g.arc(128, 106, 80, a, b); g.arc(128, 106, 63, b, a, true); g.closePath(); g.fill(); g.strokeStyle = gapOf(base, 0.24); g.lineWidth = 1.3; g.stroke(); }
    for (const x of [48, 190]) { g.fillStyle = lightOf(base, 0.1); g.fillRect(x, 106, 18, 126); g.fillStyle = shadeOf(base, 0.18); g.fillRect(x + 13, 106, 5, 126); g.fillStyle = lightOf(base, 0.2); g.fillRect(x - 4, 100, 26, 10); g.fillStyle = shadeOf(base, 0.3); g.fillRect(x - 4, 109, 26, 2.4); }
    path(0); const q = g.createLinearGradient(0, 44, 0, 232); q.addColorStop(0, '#3a3058'); q.addColorStop(0.7, '#54467a'); q.addColorStop(1, '#7a6690'); g.fillStyle = q; g.fill(); g.save(); g.clip(); g.fillStyle = shadeOf(base, 0.42); g.fillRect(66, 44, 15, 190); g.fillStyle = 'rgba(255,240,210,0.07)'; g.beginPath(); g.moveTo(190, 232); g.lineTo(190, 150); g.lineTo(110, 232); g.fill(); g.restore();
    g.fillStyle = shadeOf(base, 0.05); g.fillRect(64, 196, 128, 36); for (let i = 0; i < 6; i++) { g.fillStyle = '#54467a'; g.beginPath(); g.roundRect(72 + i * 19.6, 204, 12, 26, [6, 6, 1, 1]); g.fill(); } g.fillStyle = lightOf(base, 0.2); g.fillRect(60, 192, 136, 7); g.fillStyle = shadeOf(base, 0.3); g.fillRect(60, 198, 136, 2.2);
    g.fillStyle = lightOf(base, 0.26); g.beginPath(); g.moveTo(118, 22); g.lineTo(138, 22); g.lineTo(135, 48); g.lineTo(121, 48); g.fill(); return toTex(c);
  });
}
// raked sand with footprints and a few pebbles
export function sandTex(base = '#dcc69a') {
  return cached('sand' + base, () => {
    const S = 256, [c, g] = paint(S, S, 2), r = new RNG(84); g.fillStyle = mixHex(base, '#f2d69c', 0.4); g.fillRect(0, 0, S, S); wash(g, r, S, S, 14, 34, 80, 0.2, ['206,150,110', '255,248,220']);
    for (let i = 0; i < 46; i++) { const x = r.range(0, S), y = r.range(0, S), l = r.range(26, 74), a = r.range(-0.14, 0.14); wrap(g, S, S, x, y, l, i, () => { g.rotate(a); brush(g, -l / 2, 0, 0, 3.4, l / 2, 0, 1.6, 'rgba(180,122,92,0.26)'); brush(g, -l / 2 + 2, -1.8, 0, 1.4, l / 2 - 2, -1.8, 1.3, 'rgba(255,250,226,0.6)'); }); } // wind ripples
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
    wash(g, r, W, L, 5, 34, 64, 0.16); return toTex(c);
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
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 16; i++) { const a = r.range(0, 7), d = r.range(20, 250); g.fillStyle = `rgba(0,0,0,${r.range(0.12, 0.45)})`; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, r.range(2, 16), r.range(1, 7), a, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
    return toTex(c, false);
  });
}
// leaded coloured glass: a tall lancet or a round rose
export function glassTex(rose = false) {
  return cached('glass' + rose, () => {
    const W = rose ? 160 : 72, H = 160, [c, g] = paint(W, H, 3), r = new RNG(64), P = ['#4f7fe0', '#7fb0f4', '#d8506a', '#f2c24a', '#5aa86a', '#8a5ad0', '#e88a3a', '#cfe4ff'], lead = '#4a3c62';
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
const leafAt = (g, kind, x, y, s, a, v, edge = true) => { // v = tone 0..1: from the blue-green of the shade to a sunlit yellow-white
  const q = (k) => Math.round(255 * Math.min(1, k)), col = kind === 'blossom' ? `rgb(${q(0.9 + 0.1 * v)},${q(0.8 + 0.2 * v)},${q(0.92 + 0.08 * v)})` : `rgb(${q(0.6 + 0.4 * v)},${q(0.72 + 0.28 * v)},${q(0.78 + 0.06 * v)})`; g.save(); g.translate(x, y); g.rotate(a);
  if (edge) { g.fillStyle = kind === 'blossom' ? 'rgba(186,104,176,0.2)' : 'rgba(40,64,120,0.2)'; g.beginPath(); LEAF[kind](g, s * 1.06); g.translate(0, s * 0.14); g.fill(); g.translate(0, -s * 0.14); } g.fillStyle = col; g.beginPath(); LEAF[kind](g, s); g.fill();
  if (kind === 'blossom') { g.fillStyle = 'rgba(226,96,140,0.5)'; g.beginPath(); g.arc(0, 0, s * 0.2, 0, 7); g.fill(); } else if (kind !== 'pine' && v > 0.55) brush(g, 0, s * 0.7, -s * 0.3, 0, -s * 0.05, -s * 0.8, s * 0.16, 'rgba(255,255,226,0.4)'); g.restore();
};
export function leafTex(kind = 'round') {
  if (!LEAF[kind]) kind = 'round';
  return cached('leaf' + kind, () => { // leaves lie in clumps: each has a shaded foot and a bright crown, with calm darker ground between
    const S = 128, [c, g] = paint(S, S, 3), r = new RNG(71); g.fillStyle = kind === 'blossom' ? '#ecccea' : '#9cbcc8'; g.fillRect(0, 0, S, S); const m = { round: 15, dark: 17, dry: 20, pine: 26, blossom: 15 }[kind], per = { round: 15, dark: 12, dry: 20, pine: 16, blossom: 18 }[kind], s0 = { round: 7.6, dark: 8.4, dry: 5.6, pine: 10, blossom: 6.6 }[kind], fill = Math.round(m * per * 0.55);
    for (let i = 0; i < fill; i++) { const x = r.range(0, S), y = r.range(0, S), s = s0 * r.range(0.8, 1.2), a = kind === 'pine' ? Math.PI + r.range(-0.5, 0.5) : r.range(0, 6.283), v = r.range(0.1, 0.42); wrap(g, S, S, x, y, s * 1.4, i, () => leafAt(g, kind, 0, 0, s, a, v, false)); }
    for (let k = 0; k < m; k++) { const cx = r.range(0, S), cy = ((k + r.next()) / m) * S, R = r.range(13, 21); for (let i = 0; i < per; i++) { const t = i / per, a = r.range(0, 6.283), d = R * Math.sqrt(r.next()), x = cx + Math.cos(a) * d, y = cy + (1 - t) * R * 0.5 - t * R * 0.4 + Math.sin(a) * d * 0.5, s = s0 * r.range(0.8, 1.2), ro = kind === 'pine' ? Math.PI + r.range(-0.5, 0.5) : r.range(-1.3, 1.3), v = clampV(0.34 + t * 0.62 + r.range(-0.1, 0.1)); wrap(g, S, S, ((x % S) + S) % S, ((y % S) + S) % S, s * 1.4, i, () => leafAt(g, kind, 0, 0, s, ro, v)); } }
    return toTex(c);
  });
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
// (v0.18) the cut face of a stump: rings of growth round a heart a little off the middle, cracks running outwards, a rim of bark
export function stumpTex(base = '#d9b27c') {
  return cached('stump' + base, () => {
    const S = 128, [c, g] = paint(S, S, 3), r = new RNG(17), cx = 67, cy = 61, dark = shadeOf(base, 0.2); g.fillStyle = mixHex(base, '#7a563a', 0.55); g.fillRect(0, 0, S, S);
    const ring = (q) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, k = 1 + 0.035 * Math.sin(a * 3 + 1) + 0.022 * Math.sin(a * 7 + q * 0.2), u = q / 62, x = cx + (64 - cx) * u + Math.cos(a) * q * k, y = cy + (64 - cy) * u + Math.sin(a) * q * k; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
    ring(60); g.fillStyle = base; g.fill(); for (let q = 57, i = 0; q > 3; q -= r.range(2.6, 5.2), i++) { ring(q); g.fillStyle = i % 2 ? lightOf(base, 0.1) : mixHex(base, '#c98f52', 0.24); g.fill(); g.lineWidth = r.range(0.7, 1.5); g.strokeStyle = dark; g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1; }
    ring(3.4); g.fillStyle = dark; g.fill(); for (let i = 0; i < 6; i++) { const a = r.range(0, 6.283), l = r.range(24, 52); brush(g, cx, cy, cx + Math.cos(a + 0.1) * l * 0.5, cy + Math.sin(a + 0.1) * l * 0.5, cx + Math.cos(a) * l, cy + Math.sin(a) * l, 1.5, shadeOf(base, 0.36)); }
    wash(g, r, S, S, 4, 24, 44, 0.12); return toTex(c, false);
  });
}
