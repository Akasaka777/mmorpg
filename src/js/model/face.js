// Anime face textures (2 frames: eyes open / closed for blinking) projected on a curved face shell.
// v0.9: the head is no longer a ball: a round skull, soft cheeks and a small chin (headWarp); the eyes are drawn wider apart,
// with a heavy upper lash line, an iris that runs from dark to light and a clear highlight; nose and mouth are kept small.
import * as THREE from 'three';
import { shadeOf, lightOf, mixHex, smoothstep } from '../core/util.js';
import { gradientMap } from '../render/toon.js';
import { curve } from './shapes.js';
const INK = '#33202e';
const cache = new Map();
export const FACE = { w: 1.7, t0: 1.22, th: 1.47 }; // the part of the head the human face covers (radians round / down from the crown)

// one eye. Local frame: u = -1 (nose side) .. 1 (temple side) in half widths, v = -1 (top) .. 1 (bottom) in half heights.
// The eye is wider than tall and the iris is taller than the opening: the lids cut it off above and below, so the look is calm.
function eye(g, cx, cy, hw, hh, iris, o) {
  const s = o.side, X = (u) => cx + s * u * hw, Y = (v) => cy + v * hh, fem = o.fem, st = o.stern; // side: -1 = the eye on the viewer's left
  const C = (t, c) => t.bezierCurveTo(X(c[0]), Y(c[1]), X(c[2]), Y(c[3]), X(c[4]), Y(c[5])), ink = o.ink;
  // the lid (inner corner -> top -> outer corner) and the lower rim
  const lid = st ? [[-0.9, -0.2, -0.56, -0.66, 0.02, -0.8], [0.44, -0.9, 0.8, -0.72, 1.0, -0.22]] : fem ? [[-0.9, -0.24, -0.66, -0.84, -0.06, -0.92], [0.46, -1.0, 0.88, -0.72, 1.0, 0.04]] : [[-0.9, -0.24, -0.6, -0.72, -0.02, -0.8], [0.46, -0.88, 0.84, -0.7, 1.0, -0.08]];
  const low = fem ? [[0.94, 0.5, 0.62, 0.92, 0.12, 0.98], [-0.36, 1.0, -0.8, 0.82, -1.0, 0.3]] : [[0.95, 0.42, 0.6, 0.86, 0.1, 0.94], [-0.36, 0.98, -0.8, 0.8, -1.0, 0.3]], in0 = 0.3, out0 = lid[1][5];
  g.save(); const white = new Path2D(); white.moveTo(X(-1), Y(in0)); for (const c of [...lid, ...low]) C(white, c); white.closePath(); g.clip(white);
  const box = (y0, y1) => g.fillRect(cx - hw * 1.2, Y(y0), hw * 2.4, Y(y1) - Y(y0));
  const wh = g.createLinearGradient(0, Y(-1), 0, Y(0.9)); wh.addColorStop(0, '#b9b2d6'); wh.addColorStop(0.42, '#ded9ee'); wh.addColorStop(0.75, '#fbf8ff'); wh.addColorStop(1, '#fffdfb'); g.fillStyle = wh; box(-1.2, 1.2);
  // the iris in layers: a deep rim, a body running from dark through full colour to a light, slightly warmer foot
  const ix = X(-0.02), iy = Y(st ? -0.04 : fem ? -0.02 : 0.0), rx = hw * (fem ? 0.7 : 0.62), ry = hh * (fem ? 1.14 : 1.16), ell = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  const deep = mixHex(shadeOf(iris, 0.62), '#1c1236', 0.4), glow = mixHex(lightOf(iris, 0.55), '#fff2c8', 0.22); g.fillStyle = deep; ell(ix, iy, rx, ry);
  g.save(); g.beginPath(); g.ellipse(ix, iy, rx * 0.91, ry * 0.93, 0, 0, 7); g.clip();
  const gr = g.createLinearGradient(0, iy - ry, 0, iy + ry); gr.addColorStop(0, deep); gr.addColorStop(0.28, mixHex(deep, iris, 0.45)); gr.addColorStop(0.5, iris); gr.addColorStop(0.74, lightOf(iris, 0.3)); gr.addColorStop(1, glow); g.fillStyle = gr; g.fillRect(ix - rx, iy - ry, rx * 2, ry * 2);
  const lt = g.createRadialGradient(ix, iy + ry * 0.62, 0, ix, iy + ry * 0.62, rx * 0.95); lt.addColorStop(0, glow); lt.addColorStop(1, mixHex(iris, glow, 0.2) + '00'); g.globalAlpha = 0.75; g.fillStyle = lt; g.fillRect(ix - rx, iy - ry, rx * 2, ry * 2); g.globalAlpha = 1;
  g.strokeStyle = glow; g.globalAlpha = 0.2; g.lineWidth = hw * 0.022; for (let i = 0; i < 11; i++) { const a = 0.12 + i * 0.29; g.beginPath(); g.moveTo(ix + Math.cos(a) * rx * 0.42, iy + Math.sin(a) * ry * 0.42); g.lineTo(ix + Math.cos(a) * rx * 0.8, iy + Math.sin(a) * ry * 0.8); g.stroke(); } g.globalAlpha = 1; // fine rays
  const pp = g.createRadialGradient(ix, iy - ry * 0.05, 0, ix, iy - ry * 0.05, ry * 0.46); pp.addColorStop(0, mixHex(deep, '#140a24', 0.6)); pp.addColorStop(0.72, mixHex(deep, '#140a24', 0.4)); pp.addColorStop(1, deep + '00'); g.fillStyle = pp; ell(ix, iy - ry * 0.05, rx * 0.44, ry * 0.46); // pupil with a soft edge
  g.restore();
  const sh = g.createLinearGradient(0, Y(-1), 0, Y(-0.12)); sh.addColorStop(0, 'rgba(38,18,58,0.72)'); sh.addColorStop(0.5, 'rgba(38,18,58,0.34)'); sh.addColorStop(1, 'rgba(38,18,58,0)'); g.fillStyle = sh; box(-1.1, -0.1); // the shadow of the lid
  g.fillStyle = '#ffffff'; ell(ix - rx * 0.34, iy - ry * 0.34, rx * 0.25, ry * 0.2, -0.3); g.globalAlpha = 0.9; ell(ix + rx * 0.4, iy + ry * 0.36, rx * 0.12, ry * 0.085, -0.3); g.globalAlpha = 0.5; ell(ix + rx * 0.24, iy + ry * 0.56, rx * 0.07, ry * 0.045); g.globalAlpha = 1;
  g.restore();
  // the upper lash line: fine at the nose, broad over the temple, ending in a short flick; it warms up towards the skin
  const lg = g.createLinearGradient(X(-1), Y(0.2), X(1), Y(-0.6)); lg.addColorStop(0, mixHex(ink, o.skin, 0.42)); lg.addColorStop(0.32, ink); lg.addColorStop(1, ink); g.fillStyle = lg;
  const wx = fem ? 1.2 : 1.12, wy = out0 - (fem ? 0.2 : 0.06), k = o.lash; g.beginPath(); g.moveTo(X(-1.04), Y(in0 + 0.03)); for (const c of lid) C(g, c); g.quadraticCurveTo(X(1.04), Y(out0 + 0.12), X(fem ? 0.99 : 1.0), Y(out0 + (fem ? 0.3 : 0.16))); g.quadraticCurveTo(X(1.09), Y(out0 + 0.04), X(wx), Y(wy));
  g.bezierCurveTo(X(1.03), Y(lid[1][3] - 0.16 * k), X(0.6), Y(lid[1][1] - 0.27 * k), X(0.02), Y(lid[0][5] - 0.23 * k)); g.bezierCurveTo(X(-0.62), Y(lid[0][3] - 0.12 * k), X(-0.98), Y(lid[0][1] - 0.04 * k), X(-1.04), Y(in0 + 0.03)); g.closePath(); g.fill();
  if (fem) for (const [u, v, a, b, c, d] of [[0.9, -0.42, 1.1, -0.52, 1.24, -0.52]]) { g.beginPath(); g.moveTo(X(u - 0.08), Y(v - 0.12)); g.quadraticCurveTo(X(a), Y(b - 0.03), X(c), Y(d)); g.quadraticCurveTo(X(a + 0.02), Y(b + 0.13), X(u + 0.06), Y(v + 0.14)); g.closePath(); g.fill(); } // one more lash
  // lower rim: a soft reddish line, darker at the temple; the fold of the lid above
  g.lineCap = 'round'; const L = (c, w, al, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.globalAlpha = al; g.beginPath(); g.moveTo(X(q[0]), Y(q[1])); g.quadraticCurveTo(X(q[2]), Y(q[3]), X(q[4]), Y(q[5])); g.stroke(); g.globalAlpha = 1; };
  L(mixHex(o.skin, '#7a3a48', 0.72), hh * 0.06, 0.95, 0.28, 0.98, 0.76, 0.86, 0.97, 0.36); L(mixHex(o.skin, '#a85a5c', 0.6), hh * 0.045, 0.7, -0.62, 0.84, -0.2, 1.05, 0.28, 0.98);
  L(mixHex(o.skin, '#a8564e', 0.62), hh * 0.05, 0.85, -0.52, lid[0][5] - 0.2 * k - 0.06, 0.3, lid[1][1] - 0.36 * k - 0.16, 0.98, lid[1][3] - 0.2 * k - 0.02);
}
function closedEye(g, cx, cy, hw, hh, o) {
  const s = o.side, X = (u) => cx + s * u * hw, Y = (v) => cy + v * hh; g.fillStyle = o.ink; g.beginPath(); g.moveTo(X(-1), Y(0.4)); g.quadraticCurveTo(X(0), Y(0.98), X(1.08), Y(0.3)); g.quadraticCurveTo(X(0.05), Y(1.26), X(-1), Y(0.4)); g.fill();
  if (o.fem) for (const u of [0.55, 0.85]) { g.strokeStyle = o.ink; g.lineCap = 'round'; g.lineWidth = hh * 0.09; g.beginPath(); g.moveTo(X(u), Y(0.7 - (u - 0.5) * 0.4)); g.lineTo(X(u + 0.17), Y(0.94 - (u - 0.5) * 0.4)); g.stroke(); }
  g.strokeStyle = mixHex(o.skin, '#a8564e', 0.55); g.lineWidth = hh * 0.05; g.beginPath(); g.moveTo(X(-0.6), Y(-0.1)); g.quadraticCurveTo(X(0.1), Y(0.12), X(0.8), Y(-0.16)); g.stroke();
}
// the shadow the fringe throws on the forehead: o.fringe = the clumps of the hair [angle, elevation of the tip, width, swing of the tip]
function fringeShadow(g, W, H, list, skin) {
  const X = (a) => W * (0.5 + a / FACE.w), Y = (e) => Math.max(H * 0.03, H * ((Math.PI / 2 - e - FACE.t0) / FACE.th)), dx = 0.035, dy = -0.1; g.fillStyle = shadeSkin(skin);
  for (const [a, e, w, l] of list) { const h = w * 0.8, x0 = a - l * 0.1 + dx, x1 = a + l + dx, y1 = e + dy; g.beginPath(); g.moveTo(X(x0 - h), Y(1.2)); g.lineTo(X(x0 - h), Y(y1 + 0.42)); g.quadraticCurveTo(X(x0 - h * 0.92), Y(y1 + 0.16), X(x1), Y(y1)); g.quadraticCurveTo(X(x0 + h * 0.98), Y(y1 + 0.18), X(x0 + h), Y(y1 + 0.42)); g.lineTo(X(x0 + h), Y(1.2)); g.closePath(); g.fill(); }
}
const shadeSkin = (skin) => mixHex(skin, '#dd7c7c', 0.36); // skin in the shade (the same tone the body shader gives it)

// returns a THREE.Texture with 2 vertical frames (top: open, bottom: closed)
export function faceTexture(o = {}) {
  const key = JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const W = 512, H = 512; const c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d');
  const skin = o.skin || '#ffe6d6', iris = o.eyes || '#3a6fc4', fem = !!o.female, style = o.style || 'normal', stern = style === 'stern';
  for (let f = 0; f < 2; f++) {
    g.save(); g.translate(0, f * H);
    if (style === 'slime') {
      const ink = '#1c1424'; for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.15; g.fillStyle = ink; g.beginPath(); g.ellipse(x, H * 0.48, W * 0.048, f ? H * 0.012 : H * 0.08, 0, 0, 7); g.fill(); if (!f) { g.fillStyle = 'rgba(120,110,190,0.55)'; g.beginPath(); g.ellipse(x, H * 0.52, W * 0.032, H * 0.03, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - W * 0.013, H * 0.45, W * 0.015, H * 0.02, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + W * 0.016, H * 0.5, W * 0.006, 0, 7); g.fill(); } if (o.angry) { g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = W * 0.02; g.beginPath(); g.moveTo(x - s * W * 0.075, H * 0.4); g.lineTo(x + s * W * 0.055, H * 0.345); g.stroke(); } }
      g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = W * 0.012; g.beginPath(); if (o.angry) { g.moveTo(W / 2 - W * 0.045, H * 0.625); g.quadraticCurveTo(W / 2, H * 0.585, W / 2 + W * 0.045, H * 0.625); } else { g.moveTo(W / 2 - W * 0.036, H * 0.59); g.quadraticCurveTo(W / 2, H * 0.64, W / 2 + W * 0.036, H * 0.59); } g.stroke();
      g.globalAlpha = 0.42; g.fillStyle = '#ff7a9a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + s * W * 0.26, H * 0.58, W * 0.052, H * 0.026, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.restore(); continue;
    }
    if (o.fringe) fringeShadow(g, W, H, o.fringe, skin);
    const ex = W * (fem ? 0.228 : 0.226), ey = H * (fem ? 0.408 : 0.4), hw = W * (fem ? 0.15 : 0.138), hh = H * (fem ? 0.113 : 0.097) * (stern ? 0.84 : 1), ink = mixHex(INK, o.brow || INK, 0.22);
    for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.27, y = H * 0.558; g.save(); g.translate(x, y); g.scale(1, 0.5); const r = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.12); r.addColorStop(0, `rgba(255,120,120,${fem ? 0.3 : 0.13})`); r.addColorStop(0.5, `rgba(255,128,124,${fem ? 0.16 : 0.07})`); r.addColorStop(1, 'rgba(255,130,120,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, W * 0.12, 0, 7); g.fill(); g.restore(); } // blush
    for (const side of [-1, 1]) { const x = W / 2 + side * ex; if (f === 1 || style === 'closed') closedEye(g, x, ey, hw, hh, { fem, side, skin, ink }); else eye(g, x, ey, hw, hh, iris, { side, skin, fem, stern, ink, lash: fem ? 1.6 : 1.35 }); }
    // brows: a calm, slender arch, a little fuller towards the nose
    g.fillStyle = o.brow || '#3a3040'; const by = ey - H * (stern ? 0.15 : fem ? 0.198 : 0.168), bw = H * (fem ? 0.0075 : 0.011);
    for (const s of [-1, 1]) { const x0 = W / 2 + s * (ex - hw * 0.84), x1 = W / 2 + s * (ex + hw * 1.0), y0 = by + H * (stern ? 0.032 : fem ? 0.008 : 0.016), y1 = by + H * (stern ? 0.002 : fem ? 0.016 : 0.008), m = W / 2 + s * (ex + hw * 0.2), my = by - H * (fem ? 0.017 : 0.012); g.beginPath(); g.moveTo(x0, y0 - bw * 0.8); g.quadraticCurveTo(m, my - bw, x1, y1); g.quadraticCurveTo(m, my + bw * 0.9, x0 + s * W * 0.004, y0 + bw); g.closePath(); g.fill(); }
    // nose: a touch of shade beside its tip, a touch of light on it
    g.fillStyle = mixHex(skin, '#cf7468', 0.5); g.beginPath(); g.moveTo(W * 0.491, H * 0.571); g.quadraticCurveTo(W * 0.5, H * 0.58, W * 0.512, H * 0.57); g.quadraticCurveTo(W * 0.502, H * 0.589, W * 0.491, H * 0.571); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(W * 0.497, H * 0.555, W * 0.006, H * 0.0075, 0, 0, 7); g.fill();
    // mouth
    const my = H * 0.676, lip = mixHex(skin, '#8a3440', 0.74); g.lineCap = 'round'; const L = (y0, y1, x, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(W * (0.5 - x), my + H * y0); g.quadraticCurveTo(W / 2, my + H * y1, W * (0.5 + x), my + H * y0); g.stroke(); };
    if (o.mouth === 'grin') { g.fillStyle = '#8a2f3c'; g.beginPath(); g.moveTo(W * 0.418, my - H * 0.012); g.quadraticCurveTo(W / 2, my + H * 0.016, W * 0.582, my - H * 0.012); g.quadraticCurveTo(W * 0.556, my + H * 0.05, W / 2, my + H * 0.053); g.quadraticCurveTo(W * 0.444, my + H * 0.05, W * 0.418, my - H * 0.012); g.fill(); g.fillStyle = '#fffaf5'; g.beginPath(); g.moveTo(W * 0.434, my - H * 0.004); g.quadraticCurveTo(W / 2, my + H * 0.02, W * 0.566, my - H * 0.004); g.lineTo(W * 0.554, my + H * 0.013); g.quadraticCurveTo(W / 2, my + H * 0.031, W * 0.446, my + H * 0.013); g.fill(); g.fillStyle = '#e8808a'; g.beginPath(); g.ellipse(W / 2, my + H * 0.043, W * 0.034, H * 0.0085, 0, 0, 7); g.fill(); g.strokeStyle = INK; L(-0.014, 0.017, 0.088, H * 0.0075); }
    else if (o.mouth === 'frown') { g.strokeStyle = lip; L(0.008, -0.009, 0.06, H * 0.0085); }
    else { g.strokeStyle = lip; L(-0.004, 0.0085, fem ? 0.037 : 0.045, H * 0.0072); g.fillStyle = lip; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W * (0.5 + s * (fem ? 0.037 : 0.045)), my - H * 0.004, W * 0.005, H * 0.005, 0, 0, 7); g.fill(); } if (fem) { g.globalAlpha = 0.34; g.fillStyle = '#e8606e'; g.beginPath(); g.ellipse(W / 2, my + H * 0.0125, W * 0.024, H * 0.0075, 0, 0, 7); g.fill(); g.globalAlpha = 1; } }
    g.globalAlpha = 0.4; g.strokeStyle = mixHex(skin, '#c87a6a', 0.5); L(0.04, 0.046, 0.02, H * 0.006); g.globalAlpha = 1; // under the lip
    if (o.stubble) { g.fillStyle = 'rgba(60,40,40,0.4)'; for (let i = 0; i < 90; i++) { const a = (i * 2.399) % 6.283, r = Math.sqrt((i + 0.5) / 90); g.fillRect(W / 2 + Math.cos(a) * r * W * 0.24, H * 0.75 + Math.sin(a) * r * H * 0.09, 3, 3); } }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  cache.set(key, t); return t;
}
// The human head from a sphere: every ring of the sphere (height v = -1 chin .. 1 crown) gets its own half width, front, back and
// widest point, all in head radii. The face shell is bent the same way. o.jaw: width of the jaw (1 = slim, more = square)
const KX = [[-1, 0.7], [-0.97, 0.66], [-0.9, 0.715], [-0.8, 0.785], [-0.65, 0.86], [-0.45, 0.91], [-0.2, 0.925], [0, 0.93], [0.3, 0.95], [0.6, 0.975], [1, 0.98]];
const FR = [[-1, 0.6], [-0.97, 0.745], [-0.9, 0.83], [-0.8, 0.868], [-0.65, 0.895], [-0.45, 0.92], [-0.2, 0.94], [0, 0.955]], BK = [[-1, 0.6], [-0.97, 0.38], [-0.9, 0.2], [-0.8, -0.04], [-0.65, -0.42], [-0.45, -0.78], [-0.2, -0.97], [0, -1.02]], MD = [[-1, 0.6], [-0.97, 0.56], [-0.9, 0.48], [-0.8, 0.34], [-0.65, 0.15], [-0.45, 0.04], [-0.2, 0], [0, 0]];
// the light on a face falls on a much simpler shape than the face itself, so the shade stays one clean form (used for the head and the drawn face)
// (no jumps in it: the line between front and back runs across the grid of the head and would show as a jagged edge behind the jaw)
export const faceLight = (hr) => (x, y, z) => { const v = y / hr, low = smoothstep(-0.84, -1.06, v); return [x * 1.05, y * 0.22 - low * hr * 1.6, z + 0.32 * hr * smoothstep(-0.45, 0.12, z / hr)]; };
export function headWarp(hr, o = {}) {
  const jaw = o.jaw || 1;
  return (x0, y0, z0) => {
    const R = Math.hypot(x0, y0, z0) || 1e-6, k = R / hr, v = Math.max(-1, Math.min(1, y0 / R)), w = Math.sqrt(Math.max(0, 1 - v * v)), a = Math.atan2(x0, z0), c = Math.cos(a), low = Math.max(0, -v);
    const X = w * curve(KX, v) * (1 + (jaw - 1) * Math.min(1, low * 1.6)), F = v < 0 ? curve(FR, v) : w * 0.955, K = v < 0 ? curve(BK, v) : -w * 1.02, m = v < 0 ? curve(MD, v) : 0;
    let x = X * Math.sin(a), z = c > 0 ? m + (F - m) * Math.pow(c, 0.86) : m + (m - K) * c;
    if (c > 0) { // profile: the bridge of the nose, its small tip, the lips, the chin; eye sockets and cheeks
      const e = Math.exp, ax = Math.abs(x), G = (y, h, w) => e(-Math.pow((v - y) / h, 2) - Math.pow(ax / w, 2)), z0 = z; z += -0.034 * e(-Math.pow((v + 0.17) / 0.16, 2) - Math.pow((ax - 0.35) / 0.19, 2)) + 0.03 * e(-Math.pow((v + 0.46) / 0.18, 2) - Math.pow((ax - 0.4) / 0.24, 2));
      z += -0.022 * G(-0.14, 0.12, 0.13) + 0.07 * G(-0.405, 0.075, 0.062) + 0.022 * G(-0.3, 0.12, 0.06) + 0.018 * G(-0.6, 0.05, 0.12) - 0.012 * G(-0.7, 0.05, 0.14) + 0.03 * G(-0.92, 0.09, 0.17);
      z = z0 + (z - z0) * smoothstep(0, 0.4, c) * smoothstep(0, 0.2, w); // (fades out towards the side of the head and under the chin, so front and back meet without a step)
    }
    return [x * k * hr, (v < -0.3 ? -0.3 + (v + 0.3) * 0.9 : v) * k * hr, z * k * hr]; // (a short chin: big eyes need little face below them)
  };
}
// curved shell matching the head sphere (front region); radius r, centred at the head centre
export function faceShell(r, opts = {}) {
  const w = opts.w || 1.3, t0 = opts.t0 || 1.12, th = opts.th || 1.2;
  const g = new THREE.SphereGeometry(r, opts.seg || 22, opts.seg || 16, Math.PI / 2 - w / 2, w, t0, th);
  if (opts.warp) { const f = opts.warp, p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); }
  return g;
}
export function makeFaceMesh(tex, r, center, opts) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  const g = faceShell(r, opts); if (opts.light) { const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(...opts.light(p.getX(i), p.getY(i), p.getZ(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  const mat = new THREE.MeshToonMaterial({ map: t, gradientMap: gradientMap(), transparent: true, alphaTest: opts.light ? 0.02 : 0.08, depthWrite: false }), m = new THREE.Mesh(g, mat);
  if (opts.light) { mat.color.setRGB(1.1, 1.15, 1.32); mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() { agBand = vec2(-0.03, 0.1); agShade = vec3(0.94, 0.85, 0.88); agTurn = vec3(1.0);'); }; mat.customProgramCacheKey = () => 'ag-face1'; } // eyes stay clear in the shade
  m.position.set(...center); m.userData.face = t; m.userData.ownMap = true; m.renderOrder = 1; m.castShadow = false;
  return m;
}
