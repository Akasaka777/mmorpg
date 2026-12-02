// Anime face textures (2 frames: eyes open / closed for blinking) projected on a curved face shell.
import * as THREE from 'three';
import { shadeOf, lightOf } from '../core/util.js';
const INK = '#2b1d29';
const cache = new Map();

function eye(g, cx, cy, w, h, iris, o) {
  g.save();
  const white = new Path2D(); white.ellipse(cx, cy, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  g.fillStyle = '#ffffff'; g.fill(white); g.clip(white);
  g.fillStyle = iris; g.beginPath(); g.ellipse(cx + o.look * w * 0.06, cy + h * 0.05, w * 0.38, h * 0.46, 0, 0, 7); g.fill();
  g.fillStyle = shadeOf(iris, 0.38); g.beginPath(); g.ellipse(cx + o.look * w * 0.06, cy - h * 0.15, w * 0.4, h * 0.22, 0, 0, 7); g.fill();
  g.fillStyle = shadeOf(iris, 0.6); g.beginPath(); g.ellipse(cx + o.look * w * 0.06, cy + h * 0.05, w * 0.18, h * 0.25, 0, 0, 7); g.fill();
  g.fillStyle = lightOf(iris, 0.4); g.beginPath(); g.ellipse(cx + o.look * w * 0.06, cy + h * 0.33, w * 0.24, h * 0.1, 0, 0, 7); g.fill();
  g.restore();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - w * 0.14, cy - h * 0.16, w * 0.12, 0, 7); g.fill(); g.beginPath(); g.arc(cx + w * 0.16, cy + h * 0.2, w * 0.05, 0, 7); g.fill();
  // upper lash with a flick on the outer side
  const s = o.side; // -1 = viewer-left eye (character's right), +1 = viewer-right eye
  g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = o.lash;
  g.beginPath(); g.moveTo(cx - s * w * 0.48, cy - h * 0.05); g.quadraticCurveTo(cx - s * w * 0.05, cy - h * 0.66, cx + s * w * 0.56, cy - h * (o.fem ? 0.2 : 0.08)); g.stroke();
  if (o.fem) { g.beginPath(); g.moveTo(cx + s * w * 0.5, cy - h * 0.18); g.lineTo(cx + s * w * 0.72, cy - h * 0.34); g.stroke(); }
  g.lineWidth = o.lash * 0.35; g.strokeStyle = shadeOf(o.skin, 0.4); g.beginPath(); g.moveTo(cx - w * 0.28, cy + h * 0.5); g.quadraticCurveTo(cx, cy + h * 0.56, cx + w * 0.28, cy + h * 0.5); g.stroke();
}
function closedEye(g, cx, cy, w, h, o) { g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = o.lash * 0.8; g.beginPath(); g.moveTo(cx - w * 0.45, cy); g.quadraticCurveTo(cx, cy + h * 0.28, cx + w * 0.45, cy); g.stroke(); }

// returns a THREE.Texture with 2 vertical frames (top: open, bottom: closed)
export function faceTexture(o = {}) {
  const key = JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const W = 256, H = 256; const c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d');
  const skin = o.skin || '#f6d6bf', iris = o.eyes || '#3a6fc4', fem = !!o.female;
  for (let f = 0; f < 2; f++) {
    g.save(); g.translate(0, f * H);
    const ey = H * 0.5, ew = W * 0.25, eh = H * (fem ? 0.33 : 0.3), ex = W * 0.205;
    const lash = W * (fem ? 0.034 : 0.029);
    const style = o.style || 'normal';
    if (style === 'slime') { for (const s of [-1, 1]) { g.fillStyle = '#1c1424'; g.beginPath(); g.ellipse(W / 2 + s * W * 0.15, H * 0.48, W * 0.045, f ? H * 0.012 : H * 0.075, 0, 0, 7); g.fill(); if (!f) { g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2 + s * W * 0.15 - W * 0.012, H * 0.45, W * 0.014, 0, 7); g.fill(); } } g.strokeStyle = '#1c1424'; g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W / 2 - W * 0.03, H * 0.6); g.quadraticCurveTo(W / 2, H * 0.63, W / 2 + W * 0.03, H * 0.6); g.stroke(); g.globalAlpha = 0.35; g.fillStyle = '#ff7a9a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + s * W * 0.26, H * 0.58, W * 0.05, H * 0.022, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.restore(); continue; }
    if (f === 1 || style === 'closed') { closedEye(g, W / 2 - ex, ey + eh * 0.1, ew, eh, { lash }); closedEye(g, W / 2 + ex, ey + eh * 0.1, ew, eh, { lash }); }
    else if (style === 'stern') { eye(g, W / 2 - ex, ey, ew, eh * 0.72, iris, { look: 0, side: -1, skin, fem: false, lash: lash * 1.1 }); eye(g, W / 2 + ex, ey, ew, eh * 0.72, iris, { look: 0, side: 1, skin, fem: false, lash: lash * 1.1 }); }
    else { eye(g, W / 2 - ex, ey, ew, eh, iris, { look: 0, side: -1, skin, fem, lash }); eye(g, W / 2 + ex, ey, ew, eh, iris, { look: 0, side: 1, skin, fem, lash }); }
    // brows
    const bc = o.brow || '#3a3040'; g.strokeStyle = bc; g.lineWidth = W * 0.02; g.lineCap = 'round';
    const by = ey - eh * (style === 'stern' ? 0.6 : 0.72);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + s * ex - s * ew * 0.45, by + (style === 'stern' ? -H * 0.012 : 0)); g.quadraticCurveTo(W / 2 + s * ex, by - H * 0.02, W / 2 + s * ex + s * ew * 0.5, by + (style === 'stern' ? H * 0.022 : H * 0.008)); g.stroke(); }
    // nose & mouth
    g.strokeStyle = shadeOf(skin, 0.35); g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W / 2 + W * 0.004, H * 0.71); g.lineTo(W / 2 - W * 0.01, H * 0.745); g.stroke();
    const my = H * 0.84;
    if (o.mouth === 'grin') { g.fillStyle = '#a8424a'; g.beginPath(); g.moveTo(W / 2 - W * 0.05, my); g.quadraticCurveTo(W / 2, my + H * 0.06, W / 2 + W * 0.05, my); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = W * 0.01; g.stroke(); }
    else if (o.mouth === 'frown') { g.strokeStyle = '#7a3b3b'; g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W / 2 - W * 0.04, my + H * 0.012); g.quadraticCurveTo(W / 2, my - H * 0.012, W / 2 + W * 0.04, my + H * 0.012); g.stroke(); }
    else { g.strokeStyle = '#8a4040'; g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W / 2 - W * 0.035, my); g.quadraticCurveTo(W / 2, my + H * 0.02, W / 2 + W * 0.035, my); g.stroke(); }
    // blush
    g.globalAlpha = 0.33; g.fillStyle = '#ff8f8f'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + s * W * 0.27, H * 0.72, W * 0.07, H * 0.026, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  cache.set(key, t); return t;
}
// curved shell matching the head sphere (front region); radius r, centred at the head centre
export function faceShell(r, opts = {}) {
  const w = opts.w || 1.3, t0 = opts.t0 || 1.12, th = opts.th || 1.2;
  return new THREE.SphereGeometry(r, 18, 12, Math.PI / 2 - w / 2, w, t0, th);
}
export function makeFaceMesh(tex, r, center, opts) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, 0.5); t.offset.set(0, 0.5);
  const m = new THREE.Mesh(faceShell(r, opts), new THREE.MeshToonMaterial({ map: t, transparent: true, alphaTest: 0.35, depthWrite: true }));
  m.position.set(...center); m.userData.face = t; m.userData.ownMap = true; m.renderOrder = 1; m.castShadow = false;
  return m;
}
