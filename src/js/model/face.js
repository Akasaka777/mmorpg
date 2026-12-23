// Anime face textures (2 frames: eyes open / closed for blinking) projected on a curved face shell.
// v0.7: drawn at twice the size, with a layered iris, tapered lashes, an eyelid fold and shaped brows; the shell follows the
// narrowing of the jaw (before, the nose and the mouth lay under the skin and never showed).
import * as THREE from 'three';
import { shadeOf, lightOf, mixHex } from '../core/util.js';
import { gradientMap } from '../render/toon.js';
const INK = '#3a2434';
const cache = new Map();

function eye(g, cx, cy, w, h, iris, o) {
  const s = o.side; // -1 = viewer-left eye (character's right), +1 = viewer-right eye
  g.save();
  const white = new Path2D(); white.moveTo(cx - s * w * 0.47, cy + h * 0.06); white.bezierCurveTo(cx - s * w * 0.36, cy - h * 0.5, cx + s * w * 0.28, cy - h * 0.62, cx + s * w * 0.5, cy - h * 0.12); white.bezierCurveTo(cx + s * w * 0.5, cy + h * 0.34, cx + s * w * 0.2, cy + h * 0.52, cx - s * w * 0.04, cy + h * 0.5); white.bezierCurveTo(cx - s * w * 0.3, cy + h * 0.48, cx - s * w * 0.44, cy + h * 0.28, cx - s * w * 0.47, cy + h * 0.06); white.closePath();
  g.fillStyle = '#fdfdff'; g.fill(white); g.clip(white);
  g.fillStyle = 'rgba(70,70,120,0.28)'; g.fillRect(cx - w, cy - h * 0.7, w * 2, h * 0.42); // the lid's shadow on the white
  const ix = cx - s * w * 0.015, iy = cy + h * 0.03, iw = w * 0.37, ih = h * 0.475, ell = (k, kk = k, dy = 0) => { g.beginPath(); g.ellipse(ix, iy + dy * h, iw * k, ih * kk, 0, 0, 7); g.fill(); };
  g.fillStyle = shadeOf(iris, 0.62); ell(1.06);
  const gr = g.createLinearGradient(0, iy - ih, 0, iy + ih); gr.addColorStop(0, shadeOf(iris, 0.42)); gr.addColorStop(0.4, iris); gr.addColorStop(0.75, lightOf(iris, 0.24)); gr.addColorStop(1, lightOf(iris, 0.46)); g.fillStyle = gr; ell(0.94);
  g.save(); g.beginPath(); g.ellipse(ix, iy, iw * 0.92, ih * 0.92, 0, 0, 7); g.clip(); // rays of the iris
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,30,0.14)'; g.lineWidth = w * 0.024; g.beginPath(); g.moveTo(ix + Math.cos(a) * iw * 0.42, iy + Math.sin(a) * ih * 0.42); g.lineTo(ix + Math.cos(a) * iw * (0.8 + (i % 3) * 0.08), iy + Math.sin(a) * ih * (0.8 + (i % 3) * 0.08)); g.stroke(); }
  g.fillStyle = mixHex(lightOf(iris, 0.5), '#ffffff', 0.25); g.globalAlpha = 0.75; g.beginPath(); g.ellipse(ix, iy + ih * 0.68, iw * 0.62, ih * 0.26, 0, 0, 7); g.fill(); g.globalAlpha = 1; g.restore();
  g.fillStyle = shadeOf(iris, 0.78); ell(0.44, 0.5, -0.02); g.fillStyle = '#140c1c'; ell(0.3, 0.36, -0.02);
  g.fillStyle = 'rgba(20,14,40,0.42)'; g.fillRect(cx - w, iy - ih * 1.1, w * 2, ih * 0.5);
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ix - iw * 0.4, iy - ih * 0.36, iw * 0.3, ih * 0.24, -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(ix + iw * 0.42, iy + ih * 0.38, iw * 0.13, ih * 0.1, 0, 0, 7); g.fill(); g.globalAlpha = 0.7; g.beginPath(); g.ellipse(ix + iw * 0.12, iy - ih * 0.56, iw * 0.1, ih * 0.07, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  g.restore();
  // upper lash: a filled, tapering stroke with a flick on the outer side
  const oy = o.fem ? 0.2 : 0.1, L = o.lash; g.fillStyle = INK; g.beginPath(); g.moveTo(cx - s * w * 0.52, cy + h * 0.06); g.bezierCurveTo(cx - s * w * 0.34, cy - h * 0.56, cx + s * w * 0.26, cy - h * 0.68, cx + s * w * 0.6, cy - h * oy); g.lineTo(cx + s * w * (o.fem ? 0.68 : 0.62), cy - h * (oy + 0.05)); g.bezierCurveTo(cx + s * w * 0.3, cy - h * 0.62 - L * 1.25, cx - s * w * 0.36, cy - h * 0.6 - L * 0.7, cx - s * w * 0.52, cy + h * 0.06); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineCap = 'round';
  if (o.fem) { for (const [a, b, c, d, lw] of [[0.5, 0.24, 0.74, 0.36, 0.5], [0.56, 0.1, 0.74, 0.14, 0.34]]) { g.lineWidth = L * lw; g.beginPath(); g.moveTo(cx + s * w * a, cy - h * b); g.quadraticCurveTo(cx + s * w * (a + c) * 0.52, cy - h * (b + d) * 0.46, cx + s * w * c, cy - h * d); g.stroke(); } }
  g.lineWidth = L * 0.3; g.strokeStyle = mixHex(o.skin, '#7a3a3a', 0.62); g.beginPath(); g.moveTo(cx - s * w * 0.26, cy - h * 0.66); g.quadraticCurveTo(cx + s * w * 0.12, cy - h * 0.86, cx + s * w * 0.46, cy - h * 0.6); g.stroke(); // eyelid fold
  g.lineWidth = L * 0.36; g.strokeStyle = mixHex(o.skin, '#5a2a3a', 0.72); g.beginPath(); g.moveTo(cx - s * w * 0.2, cy + h * 0.52); g.quadraticCurveTo(cx + s * w * 0.14, cy + h * 0.58, cx + s * w * 0.42, cy + h * 0.36); g.stroke();
}
function closedEye(g, cx, cy, w, h, o) { const s = o.side || 1; g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = o.lash * 0.85; g.beginPath(); g.moveTo(cx - w * 0.47, cy); g.quadraticCurveTo(cx, cy + h * 0.32, cx + w * 0.47, cy); g.stroke(); if (o.fem) for (const k of [0.3, 0.46]) { g.lineWidth = o.lash * 0.5; g.beginPath(); g.moveTo(cx + s * w * k, cy + h * 0.1); g.lineTo(cx + s * w * (k + 0.14), cy + h * 0.24); g.stroke(); } }

// returns a THREE.Texture with 2 vertical frames (top: open, bottom: closed)
export function faceTexture(o = {}) {
  const key = JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const W = 512, H = 512; const c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d');
  const skin = o.skin || '#ffe6d6', iris = o.eyes || '#3a6fc4', fem = !!o.female;
  for (let f = 0; f < 2; f++) {
    g.save(); g.translate(0, f * H);
    const ey = H * 0.5, ew = W * 0.25, eh = H * (fem ? 0.33 : 0.3), ex = W * 0.205;
    const lash = W * (fem ? 0.034 : 0.029);
    const style = o.style || 'normal';
    if (style === 'slime') {
      const ink = '#1c1424'; for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.15; g.fillStyle = ink; g.beginPath(); g.ellipse(x, H * 0.48, W * 0.048, f ? H * 0.012 : H * 0.08, 0, 0, 7); g.fill(); if (!f) { g.fillStyle = 'rgba(120,110,190,0.55)'; g.beginPath(); g.ellipse(x, H * 0.52, W * 0.032, H * 0.03, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - W * 0.013, H * 0.45, W * 0.015, H * 0.02, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + W * 0.016, H * 0.5, W * 0.006, 0, 7); g.fill(); } if (o.angry) { g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = W * 0.02; g.beginPath(); g.moveTo(x - s * W * 0.075, H * 0.4); g.lineTo(x + s * W * 0.055, H * 0.345); g.stroke(); } }
      g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = W * 0.012; g.beginPath(); if (o.angry) { g.moveTo(W / 2 - W * 0.045, H * 0.625); g.quadraticCurveTo(W / 2, H * 0.585, W / 2 + W * 0.045, H * 0.625); } else { g.moveTo(W / 2 - W * 0.036, H * 0.59); g.quadraticCurveTo(W / 2, H * 0.64, W / 2 + W * 0.036, H * 0.59); } g.stroke();
      g.globalAlpha = 0.42; g.fillStyle = '#ff7a9a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + s * W * 0.26, H * 0.58, W * 0.052, H * 0.026, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.restore(); continue;
    }
    if (f === 1 || style === 'closed') { closedEye(g, W / 2 - ex, ey + eh * 0.1, ew, eh, { lash, fem, side: -1 }); closedEye(g, W / 2 + ex, ey + eh * 0.1, ew, eh, { lash, fem, side: 1 }); }
    else if (style === 'stern') { eye(g, W / 2 - ex, ey, ew, eh * 0.72, iris, { side: -1, skin, fem: false, lash: lash * 1.1 }); eye(g, W / 2 + ex, ey, ew, eh * 0.72, iris, { side: 1, skin, fem: false, lash: lash * 1.1 }); }
    else { eye(g, W / 2 - ex, ey, ew, eh, iris, { side: -1, skin, fem, lash }); eye(g, W / 2 + ex, ey, ew, eh, iris, { side: 1, skin, fem, lash }); }
    // brows: thick at the nose, thin at the temple
    g.fillStyle = o.brow || '#3a3040'; const stern = style === 'stern', by = ey - eh * (stern ? 0.66 : 0.8), bw = W * (fem ? 0.013 : 0.018);
    for (const s of [-1, 1]) { const x0 = W / 2 + s * ex - s * ew * 0.46, x1 = W / 2 + s * ex + s * ew * 0.54, y0 = by + (stern ? H * 0.02 : 0), y1 = by + (stern ? -H * 0.006 : H * 0.012), m = (x0 + x1) / 2, my = by - H * (stern ? 0.006 : 0.024); g.beginPath(); g.moveTo(x0, y0 - bw * 0.8); g.quadraticCurveTo(m, my - bw, x1, y1); g.quadraticCurveTo(m, my + bw * 0.7, x0, y0 + bw); g.closePath(); g.fill(); }
    // nose: a small shaded wedge and a point of light
    g.fillStyle = mixHex(skin, '#d8806c', 0.5); g.beginPath(); g.moveTo(W * 0.504, H * 0.7); g.quadraticCurveTo(W * 0.482, H * 0.735, W * 0.488, H * 0.748); g.quadraticCurveTo(W * 0.5, H * 0.758, W * 0.512, H * 0.746); g.quadraticCurveTo(W * 0.498, H * 0.735, W * 0.504, H * 0.7); g.fill();
    // mouth
    const my = H * 0.85, lip = mixHex(skin, '#8a2f3a', 0.72); g.lineCap = 'round';
    if (o.mouth === 'grin') { g.fillStyle = '#8a2f3c'; g.beginPath(); g.moveTo(W * 0.446, my - H * 0.006); g.quadraticCurveTo(W / 2, my + H * 0.012, W * 0.554, my - H * 0.006); g.quadraticCurveTo(W * 0.53, my + H * 0.056, W / 2, my + H * 0.058); g.quadraticCurveTo(W * 0.47, my + H * 0.056, W * 0.446, my - H * 0.006); g.fill(); g.fillStyle = '#fff8f2'; g.beginPath(); g.moveTo(W * 0.458, my + H * 0.002); g.quadraticCurveTo(W / 2, my + H * 0.016, W * 0.542, my + H * 0.002); g.lineTo(W * 0.532, my + H * 0.016); g.quadraticCurveTo(W / 2, my + H * 0.028, W * 0.468, my + H * 0.016); g.fill(); g.fillStyle = '#e8808a'; g.beginPath(); g.ellipse(W / 2, my + H * 0.047, W * 0.024, H * 0.01, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = W * 0.009; g.beginPath(); g.moveTo(W * 0.44, my - H * 0.01); g.quadraticCurveTo(W / 2, my + H * 0.012, W * 0.56, my - H * 0.01); g.stroke(); }
    else if (o.mouth === 'frown') { g.strokeStyle = lip; g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W * 0.458, my + H * 0.014); g.quadraticCurveTo(W / 2, my - H * 0.012, W * 0.542, my + H * 0.014); g.stroke(); }
    else { g.strokeStyle = lip; g.lineWidth = W * 0.0115; g.beginPath(); g.moveTo(W * 0.462, my - H * 0.004); g.quadraticCurveTo(W / 2, my + H * 0.018, W * 0.538, my - H * 0.004); g.stroke(); if (fem) { g.globalAlpha = 0.4; g.fillStyle = '#e0707a'; g.beginPath(); g.ellipse(W / 2, my + H * 0.022, W * 0.026, H * 0.0085, 0, 0, 7); g.fill(); g.globalAlpha = 1; } }
    g.globalAlpha = 0.35; g.strokeStyle = mixHex(skin, '#c88070', 0.4); g.lineWidth = W * 0.008; g.beginPath(); g.moveTo(W * 0.482, my + H * 0.075); g.quadraticCurveTo(W / 2, my + H * 0.083, W * 0.518, my + H * 0.075); g.stroke(); g.globalAlpha = 1; // under the lip
    // blush, with a few hatching lines
    for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.275, y = H * 0.735; const r = g.createRadialGradient(x, y, 0, x, y, W * 0.085); r.addColorStop(0, 'rgba(255,132,128,0.5)'); r.addColorStop(0.7, 'rgba(255,140,132,0.3)'); r.addColorStop(1, 'rgba(255,130,120,0)'); g.fillStyle = r; g.save(); g.translate(0, y * 0.6); g.scale(1, 0.4); g.beginPath(); g.arc(x, y, W * 0.085, 0, 7); g.fill(); g.restore(); if (fem) { g.strokeStyle = 'rgba(240,120,120,0.55)'; g.lineWidth = W * 0.006; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * W * 0.026 + W * 0.008, y - H * 0.012); g.lineTo(x + i * W * 0.026 - W * 0.008, y + H * 0.012); g.stroke(); } } }
    if (o.stubble) { g.fillStyle = 'rgba(60,40,40,0.4)'; for (let i = 0; i < 90; i++) { const a = (i * 2.399) % 6.283, r = Math.sqrt((i + 0.5) / 90); g.fillRect(W / 2 + Math.cos(a) * r * W * 0.2, H * 0.9 + Math.sin(a) * r * H * 0.075, 3, 3); } }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  cache.set(key, t); return t;
}
// the head: a sphere with an anime-style narrower chin (the back of the head is flattened smoothly; a step here showed as a line
// down the cheek). The face shell is bent the same way.
export function headWarp(hr) { return (x, y, z) => { const t = Math.max(0, -y / hr); return [x * (1 - 0.3 * t * t), y * (y < 0 ? 1.05 : 1), z + (y < 0 ? t * t * hr * 0.12 : 0) - 0.04 * hr * Math.min(1, Math.max(0, -z / (0.6 * hr)))]; }; }
// curved shell matching the head sphere (front region); radius r, centred at the head centre
export function faceShell(r, opts = {}) {
  const w = opts.w || 1.3, t0 = opts.t0 || 1.12, th = opts.th || 1.2;
  const g = new THREE.SphereGeometry(r, 22, 16, Math.PI / 2 - w / 2, w, t0, th);
  if (opts.warp) { const f = opts.warp, p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); }
  return g;
}
export function makeFaceMesh(tex, r, center, opts) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  const m = new THREE.Mesh(faceShell(r, opts), new THREE.MeshToonMaterial({ map: t, gradientMap: gradientMap(), transparent: true, alphaTest: 0.08, depthWrite: false }));
  m.position.set(...center); m.userData.face = t; m.userData.ownMap = true; m.renderOrder = 1; m.castShadow = false;
  return m;
}
