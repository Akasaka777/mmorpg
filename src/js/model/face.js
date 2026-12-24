// Anime face textures (2 frames: eyes open / closed for blinking) projected on a curved face shell.
// v0.9: the head is no longer a ball: a round skull, soft cheeks and a small chin (headWarp); the eyes are drawn wider apart,
// with a heavy upper lash line, an iris that runs from dark to light and a clear highlight; nose and mouth are kept small.
import * as THREE from 'three';
import { shadeOf, lightOf, mixHex } from '../core/util.js';
import { gradientMap } from '../render/toon.js';
import { curve } from './shapes.js';
const INK = '#33202e';
const cache = new Map();
export const FACE = { w: 1.7, t0: 1.22, th: 1.47 }; // the part of the head the human face covers (radians round / down from the crown)

// one eye. Local frame: u = -1 (nose side) .. 1 (temple side) in half widths, v = -1 (top) .. 1 (bottom) in half heights
function eye(g, cx, cy, hw, hh, iris, o) {
  const s = o.side, X = (u) => cx + s * u * hw, Y = (v) => cy + v * hh, fem = o.fem, st = o.stern; // side: -1 = the eye on the viewer's left
  const C = (t, c) => t.bezierCurveTo(X(c[0]), Y(c[1]), X(c[2]), Y(c[3]), X(c[4]), Y(c[5]));
  // the lid (inner corner -> top -> outer corner) and the lower rim
  const lid = st ? [[-0.94, -0.34, -0.5, -0.74, 0.06, -0.86], [0.52, -0.95, 0.86, -0.82, 1.0, -0.3]] : fem ? [[-0.92, -0.34, -0.52, -0.96, 0.04, -1.0], [0.52, -1.03, 0.92, -0.66, 1.0, 0.0]] : [[-0.92, -0.36, -0.52, -0.88, 0.04, -0.95], [0.5, -1.0, 0.88, -0.74, 1.0, -0.12]];
  const low = fem ? [[0.98, 0.5, 0.62, 0.93, 0.1, 0.96], [-0.42, 0.97, -0.86, 0.68, -1.0, 0.26]] : [[0.97, 0.42, 0.62, 0.9, 0.1, 0.93], [-0.4, 0.95, -0.84, 0.7, -1.0, 0.28]], in0 = fem ? 0.26 : 0.28, out0 = lid[1][5];
  g.save(); const white = new Path2D(); white.moveTo(X(-1), Y(in0)); for (const c of [...lid, ...low]) C(white, c); white.closePath(); g.clip(white);
  g.fillStyle = '#fbfaff'; g.fillRect(cx - hw * 1.2, cy - hh * 1.2, hw * 2.4, hh * 2.4);
  const wh = g.createLinearGradient(0, Y(-1), 0, Y(0.4)); wh.addColorStop(0, 'rgba(96,92,150,0.62)'); wh.addColorStop(0.55, 'rgba(120,116,170,0.26)'); wh.addColorStop(1, 'rgba(120,116,170,0)'); g.fillStyle = wh; g.fillRect(cx - hw * 1.2, cy - hh * 1.2, hw * 2.4, hh * 1.7);
  // iris: a tall oval, dark under the lid, light at the bottom
  const ix = X(-0.03), iy = Y(st ? -0.02 : 0.02), rx = hw * (fem ? 0.7 : 0.64), ry = hh * (fem ? 0.96 : 0.95), ell = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  const deep = mixHex(shadeOf(iris, 0.6), '#1a1030', 0.35); g.fillStyle = deep; ell(ix, iy, rx, ry);
  g.save(); g.beginPath(); g.ellipse(ix, iy, rx * 0.9, ry * 0.92, 0, 0, 7); g.clip();
  const gr = g.createLinearGradient(0, iy - ry, 0, iy + ry); gr.addColorStop(0, deep); gr.addColorStop(0.3, shadeOf(iris, 0.3)); gr.addColorStop(0.56, iris); gr.addColorStop(0.8, lightOf(iris, 0.34)); gr.addColorStop(1, lightOf(iris, 0.6)); g.fillStyle = gr; g.fillRect(ix - rx, iy - ry, rx * 2, ry * 2);
  g.fillStyle = mixHex(lightOf(iris, 0.6), '#ffffff', 0.3); g.globalAlpha = 0.62; g.beginPath(); g.ellipse(ix, iy + ry * 0.5, rx * 0.74, ry * 0.36, 0, 0, Math.PI); g.quadraticCurveTo(ix, iy + ry * 0.74, ix + rx * 0.74, iy + ry * 0.5); g.fill(); g.globalAlpha = 1; // light gathered at the bottom
  g.fillStyle = deep; ell(ix, iy - ry * 0.02, rx * 0.4, ry * 0.42); g.fillStyle = '#120a1a'; ell(ix, iy - ry * 0.04, rx * 0.27, ry * 0.31); // pupil
  g.strokeStyle = lightOf(iris, 0.3); g.globalAlpha = 0.55; g.lineWidth = hw * 0.035; g.beginPath(); g.ellipse(ix, iy, rx * 0.56, ry * 0.58, 0, 0.25, Math.PI - 0.25); g.stroke(); g.globalAlpha = 1; g.restore();
  const sh = g.createLinearGradient(0, Y(-1), 0, Y(-0.3)); sh.addColorStop(0, 'rgba(24,12,40,0.6)'); sh.addColorStop(1, 'rgba(24,12,40,0)'); g.fillStyle = sh; g.fillRect(cx - hw * 1.2, Y(-1.1), hw * 2.4, hh * 0.85); // the lash's shadow
  g.fillStyle = '#ffffff'; ell(ix - rx * 0.36, iy - ry * 0.4, rx * 0.34, ry * 0.22, -0.35); ell(ix + rx * 0.42, iy + ry * 0.34, rx * 0.15, ry * 0.095, -0.3); g.globalAlpha = 0.65; ell(ix - rx * 0.5, iy + ry * 0.02, rx * 0.09, ry * 0.055); g.globalAlpha = 1; // highlights
  g.restore();
  // the upper lash line: thin at the nose, heavy over the temple, drawn out to a point
  const lg = g.createLinearGradient(X(-1), 0, X(1), 0); lg.addColorStop(0, mixHex(INK, '#9a5a58', 0.45)); lg.addColorStop(0.3, INK); lg.addColorStop(1, INK); g.fillStyle = lg;
  const wx = fem ? 1.2 : st ? 1.16 : 1.12, wy = out0 - (fem ? 0.2 : 0.02), k = o.lash; g.beginPath(); g.moveTo(X(-1.05), Y(in0 + 0.05)); for (const c of lid) C(g, c); if (fem) g.quadraticCurveTo(X(1.05), Y(out0 + 0.12), X(1.03), Y(out0 + 0.2)); g.quadraticCurveTo(X(1.08), Y(out0 - 0.02), X(wx), Y(wy));
  g.bezierCurveTo(X(1.02), Y(lid[1][3] - 0.2 * k), X(0.6), Y(lid[1][1] - 0.3 * k), X(0.05), Y(lid[0][5] - 0.27 * k)); g.bezierCurveTo(X(-0.56), Y(lid[0][3] - 0.2 * k), X(-0.98), Y(lid[0][1] - 0.1 * k), X(-1.05), Y(in0 + 0.05)); g.closePath(); g.fill();
  if (fem) for (const [u, v, a, b, c, d] of [[0.94, -0.48, 1.16, -0.62, 1.32, -0.6], [0.72, -0.84, 0.94, -1.02, 1.12, -1.06]]) { g.beginPath(); g.moveTo(X(u - 0.08), Y(v - 0.1)); g.quadraticCurveTo(X(a), Y(b - 0.03), X(c), Y(d)); g.quadraticCurveTo(X(a + 0.03), Y(b + 0.12), X(u + 0.05), Y(v + 0.12)); g.closePath(); g.fill(); } // lashes
  // lower lash: only its outer part; the fold of the lid
  g.lineCap = 'round'; g.strokeStyle = mixHex(o.skin, '#5a2a3a', 0.8); g.lineWidth = hh * 0.055; g.beginPath(); g.moveTo(X(0.12), Y(1.0)); g.quadraticCurveTo(X(0.66), Y(0.98), X(0.95), Y(0.5)); g.stroke(); g.globalAlpha = 0.5; g.lineWidth = hh * 0.035; g.beginPath(); g.moveTo(X(-0.5), Y(0.94)); g.quadraticCurveTo(X(-0.2), Y(1.02), X(0.12), Y(1.0)); g.stroke(); g.globalAlpha = 1;
  g.strokeStyle = mixHex(o.skin, '#8a3f3c', 0.62); g.lineWidth = hh * 0.05; g.beginPath(); g.moveTo(X(-0.5), Y(lid[0][5] - 0.2 * k - 0.1)); g.quadraticCurveTo(X(0.32), Y(lid[1][1] - 0.36 * k - 0.16), X(0.96), Y(lid[1][3] - 0.24 * k - 0.04)); g.stroke();
}
function closedEye(g, cx, cy, hw, hh, o) {
  const s = o.side, X = (u) => cx + s * u * hw, Y = (v) => cy + v * hh; g.fillStyle = INK; g.beginPath(); g.moveTo(X(-1), Y(0.22)); g.quadraticCurveTo(X(0), Y(0.72), X(1.06), Y(0.12)); g.quadraticCurveTo(X(0.05), Y(0.98), X(-1), Y(0.22)); g.fill();
  if (o.fem) for (const u of [0.55, 0.85]) { g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = hh * 0.09; g.beginPath(); g.moveTo(X(u), Y(0.5 - (u - 0.5) * 0.4)); g.lineTo(X(u + 0.17), Y(0.72 - (u - 0.5) * 0.4)); g.stroke(); }
  g.strokeStyle = mixHex(o.skin, '#8a3f3c', 0.5); g.lineWidth = hh * 0.05; g.beginPath(); g.moveTo(X(-0.6), Y(-0.1)); g.quadraticCurveTo(X(0.1), Y(0.12), X(0.8), Y(-0.16)); g.stroke();
}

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
    const ex = W * 0.243, ey = H * 0.345, hw = W * (fem ? 0.133 : 0.127), hh = H * (fem ? 0.134 : 0.113) * (stern ? 0.82 : 1);
    for (const side of [-1, 1]) { const x = W / 2 + side * ex; if (f === 1 || style === 'closed') closedEye(g, x, ey, hw, hh, { fem, side, skin }); else eye(g, x, ey, hw, hh, iris, { side, skin, fem, stern, lash: fem ? 1.45 : 1.3 }); }
    // brows: thick at the nose, thin at the temple
    g.fillStyle = o.brow || '#3a3040'; const by = ey - H * (stern ? 0.17 : fem ? 0.206 : 0.186), bw = H * (fem ? 0.0095 : 0.0145);
    for (const s of [-1, 1]) { const x0 = W / 2 + s * (ex - hw * 0.86), x1 = W / 2 + s * (ex + hw * 1.02), y0 = by + H * (stern ? 0.036 : fem ? 0.004 : 0.012), y1 = by + H * (stern ? 0.004 : fem ? 0.018 : 0.008), m = W / 2 + s * (ex + hw * 0.24), my = by - H * (fem ? 0.02 : 0.012); g.beginPath(); g.moveTo(x0, y0 - bw); g.quadraticCurveTo(m, my - bw, x1, y1); g.quadraticCurveTo(m, my + bw * 0.9, x0 + s * W * 0.004, y0 + bw); g.closePath(); g.fill(); }
    // nose: the shadow under its tip
    g.fillStyle = mixHex(skin, '#c8685c', 0.5); g.beginPath(); g.moveTo(W * 0.489, H * 0.521); g.quadraticCurveTo(W * 0.5, H * 0.531, W * 0.513, H * 0.519); g.quadraticCurveTo(W * 0.502, H * 0.542, W * 0.489, H * 0.521); g.fill();
    // mouth
    const my = H * 0.668, lip = mixHex(skin, '#7a2834', 0.78); g.lineCap = 'round'; const L = (y0, y1, x, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(W * (0.5 - x), my + H * y0); g.quadraticCurveTo(W / 2, my + H * y1, W * (0.5 + x), my + H * y0); g.stroke(); };
    if (o.mouth === 'grin') { g.fillStyle = '#8a2f3c'; g.beginPath(); g.moveTo(W * 0.418, my - H * 0.012); g.quadraticCurveTo(W / 2, my + H * 0.016, W * 0.582, my - H * 0.012); g.quadraticCurveTo(W * 0.556, my + H * 0.05, W / 2, my + H * 0.053); g.quadraticCurveTo(W * 0.444, my + H * 0.05, W * 0.418, my - H * 0.012); g.fill(); g.fillStyle = '#fffaf5'; g.beginPath(); g.moveTo(W * 0.434, my - H * 0.004); g.quadraticCurveTo(W / 2, my + H * 0.02, W * 0.566, my - H * 0.004); g.lineTo(W * 0.554, my + H * 0.013); g.quadraticCurveTo(W / 2, my + H * 0.031, W * 0.446, my + H * 0.013); g.fill(); g.fillStyle = '#e8808a'; g.beginPath(); g.ellipse(W / 2, my + H * 0.043, W * 0.034, H * 0.0085, 0, 0, 7); g.fill(); g.strokeStyle = INK; L(-0.014, 0.017, 0.088, H * 0.0075); }
    else if (o.mouth === 'frown') { g.strokeStyle = lip; L(0.008, -0.009, 0.06, H * 0.0085); }
    else { g.strokeStyle = lip; L(-0.003, 0.0085, fem ? 0.05 : 0.058, H * 0.0078); if (fem) { g.globalAlpha = 0.42; g.fillStyle = '#e0606e'; g.beginPath(); g.ellipse(W / 2, my + H * 0.011, W * 0.03, H * 0.0068, 0, 0, 7); g.fill(); g.globalAlpha = 1; } }
    g.globalAlpha = 0.3; g.strokeStyle = mixHex(skin, '#c07060', 0.5); L(0.05, 0.057, 0.026, H * 0.006); g.globalAlpha = 1; // under the lip
    for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.31, y = H * 0.5; g.save(); g.translate(x, y); g.scale(1, 0.5); const r = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.095); r.addColorStop(0, `rgba(255,122,118,${fem ? 0.4 : 0.24})`); r.addColorStop(0.55, `rgba(255,132,124,${fem ? 0.24 : 0.14})`); r.addColorStop(1, 'rgba(255,130,120,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, W * 0.095, 0, 7); g.fill(); g.restore(); } // blush
    if (o.stubble) { g.fillStyle = 'rgba(60,40,40,0.4)'; for (let i = 0; i < 90; i++) { const a = (i * 2.399) % 6.283, r = Math.sqrt((i + 0.5) / 90); g.fillRect(W / 2 + Math.cos(a) * r * W * 0.24, H * 0.75 + Math.sin(a) * r * H * 0.09, 3, 3); } }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  cache.set(key, t); return t;
}
// The human head from a sphere: every ring of the sphere (height v = -1 chin .. 1 crown) gets its own half width, front, back and
// widest point, all in head radii. The face shell is bent the same way. o.jaw: width of the jaw (1 = slim, more = square)
const KX = [[-1, 0.62], [-0.97, 0.64], [-0.9, 0.675], [-0.8, 0.735], [-0.65, 0.82], [-0.45, 0.9], [-0.2, 0.94], [0, 0.95], [0.3, 0.965], [0.6, 0.98], [1, 0.98]];
const FR = [[-1, 0.6], [-0.97, 0.72], [-0.9, 0.8], [-0.8, 0.855], [-0.65, 0.89], [-0.45, 0.92], [-0.2, 0.945], [0, 0.955]], BK = [[-1, 0.6], [-0.97, 0.38], [-0.9, 0.2], [-0.8, -0.04], [-0.65, -0.42], [-0.45, -0.78], [-0.2, -0.97], [0, -1.02]], MD = [[-1, 0.6], [-0.97, 0.56], [-0.9, 0.48], [-0.8, 0.34], [-0.65, 0.15], [-0.45, 0.04], [-0.2, 0], [0, 0]];
export function headWarp(hr, o = {}) {
  const jaw = o.jaw || 1;
  return (x0, y0, z0) => {
    const R = Math.hypot(x0, y0, z0) || 1e-6, k = R / hr, v = Math.max(-1, Math.min(1, y0 / R)), w = Math.sqrt(Math.max(0, 1 - v * v)), a = Math.atan2(x0, z0), c = Math.cos(a), low = Math.max(0, -v);
    const X = w * curve(KX, v) * (1 + (jaw - 1) * Math.min(1, low * 1.6)), F = v < 0 ? curve(FR, v) : w * 0.955, K = v < 0 ? curve(BK, v) : -w * 1.02, m = v < 0 ? curve(MD, v) : 0;
    let x = X * Math.sin(a), z = c > 0 ? m + (F - m) * Math.pow(c, 0.86) : m + (m - K) * c;
    if (c > 0) { const e = Math.exp, ax = Math.abs(x); z += -0.03 * e(-Math.pow((v + 0.1) / 0.17, 2) - Math.pow((ax - 0.36) / 0.2, 2)) + 0.028 * e(-Math.pow((v + 0.44) / 0.17, 2) - Math.pow((ax - 0.4) / 0.24, 2)) + 0.02 * e(-Math.pow((v + 0.92) / 0.09, 2) - Math.pow(ax / 0.16, 2)); } // eye sockets, cheeks, the point of the chin
    return [x * k * hr, (v < 0 ? v * 1.045 : v) * k * hr, z * k * hr];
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
  const m = new THREE.Mesh(faceShell(r, opts), new THREE.MeshToonMaterial({ map: t, gradientMap: gradientMap(), transparent: true, alphaTest: 0.08, depthWrite: false }));
  m.position.set(...center); m.userData.face = t; m.userData.ownMap = true; m.renderOrder = 1; m.castShadow = false;
  return m;
}
