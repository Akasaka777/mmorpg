// Procedural environment textures (flat cartoon look, low-frequency detail only).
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
const INK = '#3a2c34';

export function groundDetail() {
  return cached('ground', () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(7);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { const x = r.range(0, 256), y = r.range(0, 256), s = r.range(24, 60); g.fillStyle = `rgba(0,0,0,${r.range(0.008, 0.022)})`; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.7, r.range(0, 3), 0, 7); g.fill(); } }
    for (let i = 0; i < 260; i++) { const x = r.range(0, 256), y = r.range(0, 256); g.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)'; g.fillRect(x, y, r.range(1, 3), r.range(1, 2)); }
    return toTex(c, true, true);
  });
}
export function cobble(base = '#c9bfae') {
  return cached('cobble' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(3);
    g.fillStyle = shadeOf(base, 0.35); g.fillRect(0, 0, 256, 256);
    const n = 8, s = 256 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const ox = (y % 2) * s * 0.5;
      const cx = x * s + ox + r.range(-2, 2), cy = y * s + r.range(-2, 2);
      const col = mixHex(base, r.chance(0.5) ? lightOf(base, 0.15) : shadeOf(base, 0.08), r.next() * 0.7);
      for (const dx of [-256, 0, 256]) { g.fillStyle = col; g.beginPath(); g.roundRect(cx + dx + 2, cy + 2, s - 4, s - 4, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.roundRect(cx + dx + 5, cy + 4, s - 14, 5, 3); g.fill(); }
    }
    return toTex(c);
  });
}
export function plasterTimber(wall = '#f2e8d5', beam = '#6b4a35') {
  return cached('plaster' + wall + beam, () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(11);
    g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(120,90,60,${r.range(0.02, 0.05)})`; g.beginPath(); g.ellipse(r.range(0, 256), r.range(0, 256), r.range(8, 30), r.range(5, 16), 0, 0, 7); g.fill(); }
    g.fillStyle = beam; g.strokeStyle = shadeOf(beam, 0.3); g.lineWidth = 2;
    const bar = (x, y, w, h) => { g.fillRect(x, y, w, h); g.strokeRect(x + 1, y + 1, w - 2, h - 2); };
    bar(0, 0, 256, 18); bar(0, 238, 256, 18); bar(0, 0, 18, 256); bar(119, 0, 18, 256);
    g.save(); g.lineWidth = 16; g.strokeStyle = beam; g.beginPath(); g.moveTo(18, 238); g.lineTo(119, 18); g.moveTo(137, 18); g.lineTo(256, 238); g.stroke(); g.restore();
    bar(0, 120, 256, 14);
    return toTex(c);
  });
}
export function stoneBlocks(base = '#bdb5a6', key = '') {
  return cached('stone' + base + key, () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(5);
    g.fillStyle = shadeOf(base, 0.32); g.fillRect(0, 0, 256, 256);
    const rows = 6, h = 256 / rows;
    for (let y = 0; y < rows; y++) {
      let x = (y % 2) * -32; 
      while (x < 256) { const w = r.range(42, 76); const col = mixHex(base, r.chance(0.5) ? lightOf(base, 0.12) : shadeOf(base, 0.1), r.next() * 0.8);
        for (const dx of [0, 256]) { g.fillStyle = col; g.beginPath(); g.roundRect(x + dx + 2 - (dx ? 256 : 0) + (dx ? 256 : 0), y * h + 2, w - 4, h - 4, 4); g.fill(); }
        g.fillStyle = col; g.beginPath(); g.roundRect(x - 256 + 2, y * h + 2, w - 4, h - 4, 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 4, y * h + 4, w - 12, 4);
        x += w; }
    }
    return toTex(c);
  });
}
export function woodPlanks(base = '#9a6a45') {
  return cached('wood' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(9);
    const n = 6, w = 256 / n;
    for (let i = 0; i < n; i++) { g.fillStyle = mixHex(base, shadeOf(base, 0.15), r.next()); g.fillRect(i * w, 0, w, 256); g.fillStyle = shadeOf(base, 0.35); g.fillRect(i * w, 0, 3, 256); for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(i * w + r.range(6, w - 6), r.range(0, 256), 2, r.range(20, 60)); } }
    return toTex(c);
  });
}
export function roofTiles(base = '#ffffff') {
  return cached('roof' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = shadeOf(base, 0.25); g.fillRect(0, 0, 256, 256);
    const rows = 8, h = 256 / rows, cols = 8, w = 256 / cols;
    for (let y = 0; y < rows; y++) for (let x = -1; x <= cols; x++) {
      const ox = (y % 2) * w * 0.5; const cx = x * w + ox, cy = y * h;
      g.fillStyle = base; g.beginPath(); g.moveTo(cx + 1, cy); g.lineTo(cx + w - 1, cy); g.lineTo(cx + w - 1, cy + h * 0.6); g.quadraticCurveTo(cx + w * 0.5, cy + h * 1.15, cx + 1, cy + h * 0.6); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(cx + 4, cy + 3, w - 10, 4);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(cx + 2, cy + h * 0.75, w - 4, 3);
    }
    return toTex(c);
  });
}
export function rockTex(base = '#a9a49c') {
  return cached('rock' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(21);
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { g.fillStyle = r.chance(0.5) ? shadeOf(base, 0.1) : lightOf(base, 0.08); g.beginPath(); const x = r.range(0, 256), y = r.range(0, 256); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x + r.range(-30, 30), y + r.range(-20, 20)); g.fill(); }
    g.strokeStyle = shadeOf(base, 0.35); g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = r.range(0, 256), y = r.range(0, 256); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += r.range(-25, 25); y += r.range(5, 25); g.lineTo(x, y); } g.stroke(); }
    return toTex(c);
  });
}
export function barkTex(base = '#7a5a40') {
  return cached('bark' + base, () => {
    const c = canvas(64, 128), g = c.getContext('2d'); const r = new RNG(2);
    g.fillStyle = base; g.fillRect(0, 0, 64, 128);
    g.strokeStyle = shadeOf(base, 0.3); g.lineWidth = 2;
    for (let i = 0; i < 8; i++) { g.beginPath(); let x = r.range(0, 64); g.moveTo(x, 0); for (let y = 0; y <= 128; y += 16) g.lineTo(x + r.range(-3, 3), y); g.stroke(); }
    return toTex(c);
  });
}
export function spireTex() {
  return cached('spire', () => {
    const c = canvas(256, 512), g = c.getContext('2d'); const r = new RNG(31);
    const base = '#eef0f4';
    g.fillStyle = '#c9cfdc'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 16; y++) { let x = (y % 2) * -40; while (x < 256) { const w = r.range(60, 100); g.fillStyle = mixHex(base, '#dfe4ee', r.next()); g.fillRect(x + 2, y * 32 + 2, w - 4, 28); g.fillRect(x + 2 + 256, y * 32 + 2, w - 4, 28); x += w; } }
    // window column
    g.fillStyle = '#2e3a66'; g.beginPath(); g.roundRect(108, 140, 40, 90, [20, 20, 2, 2]); g.fill();
    g.fillStyle = '#7fb6ff'; g.globalAlpha = 0.7; g.beginPath(); g.roundRect(114, 148, 28, 76, [14, 14, 2, 2]); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = '#d9b24c'; g.lineWidth = 4; g.beginPath(); g.roundRect(106, 138, 44, 94, [22, 22, 2, 2]); g.stroke();
    g.fillStyle = '#d9b24c'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 500, 256, 12);
    g.fillStyle = '#b89634'; g.fillRect(0, 10, 256, 3);
    return toTex(c);
  });
}
export function dungeonFloor(base = '#5d6070') {
  return cached('dfloor' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'); const r = new RNG(41);
    g.fillStyle = shadeOf(base, 0.35); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = mixHex(base, shadeOf(base, 0.12), r.next()); g.beginPath(); g.roundRect(x * 64 + 2, y * 64 + 2, 60, 60, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x * 64 + 6, y * 64 + 5, 48, 4); if (r.chance(0.25)) { g.strokeStyle = shadeOf(base, 0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(x * 64 + r.range(10, 50), y * 64 + 4); g.lineTo(x * 64 + r.range(10, 50), y * 64 + r.range(30, 60)); g.stroke(); } }
    return toTex(c);
  });
}
export function doorTex() {
  return cached('door', () => {
    const c = canvas(128, 192), g = c.getContext('2d');
    g.fillStyle = '#3a2a22'; g.fillRect(0, 0, 128, 192);
    g.fillStyle = '#8a5a36'; g.beginPath(); g.roundRect(8, 8, 112, 184, [56, 56, 0, 0]); g.fill();
    g.strokeStyle = '#5a3a24'; g.lineWidth = 4; for (let x = 30; x < 120; x += 24) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 192); g.stroke(); }
    g.fillStyle = '#4a4a50'; g.fillRect(8, 60, 112, 10); g.fillRect(8, 140, 112, 10);
    g.fillStyle = '#e0b040'; g.beginPath(); g.arc(96, 110, 6, 0, 7); g.fill();
    return toTex(c, false);
  });
}
export function windowTex() {
  return cached('window', () => {
    const c = canvas(96, 112), g = c.getContext('2d');
    g.fillStyle = '#5a3a24'; g.beginPath(); g.roundRect(0, 0, 96, 112, [48, 48, 4, 4]); g.fill();
    g.fillStyle = '#ffe6a6'; g.beginPath(); g.roundRect(10, 10, 76, 92, [38, 38, 2, 2]); g.fill();
    g.fillStyle = '#ffd36b'; g.beginPath(); g.roundRect(10, 60, 76, 42, 2); g.fill();
    g.fillStyle = '#5a3a24'; g.fillRect(45, 10, 6, 92); g.fillRect(10, 54, 76, 6);
    return toTex(c, false);
  });
}
export function signTex(text, icon, color = '#2f4a8a') {
  return cached('sign' + text + icon, () => {
    const c = canvas(512, 192), g = c.getContext('2d');
    g.fillStyle = '#3a2a22'; g.beginPath(); g.roundRect(0, 0, 512, 192, 28); g.fill();
    g.fillStyle = '#d9b07a'; g.beginPath(); g.roundRect(10, 10, 492, 172, 22); g.fill();
    g.fillStyle = color; g.beginPath(); g.roundRect(22, 22, 468, 148, 16); g.fill();
    g.strokeStyle = '#f2d27a'; g.lineWidth = 4; g.beginPath(); g.roundRect(30, 30, 452, 132, 12); g.stroke();
    g.fillStyle = '#fff6dc'; g.font = '800 64px AGRound, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 290, 100);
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
    const c = canvas(256, 128), g = c.getContext('2d'); const r = new RNG(seed);
    const puffs = []; for (let i = 0; i < 7; i++) puffs.push([70 + i * 19 + r.range(-6, 6), r.range(58, 72) - Math.sin(i / 6 * Math.PI) * 18, r.range(22, 34) + Math.sin(i / 6 * Math.PI) * 10]);
    for (let i = 0; i < 6; i++) puffs.push([62 + i * 26, 88, 18]);
    g.fillStyle = '#c9d7ec'; for (const [x, y, s] of puffs) { g.beginPath(); g.arc(x, y + 7, s, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; for (const [x, y, s] of puffs) { g.beginPath(); g.arc(x - 3, y, s * 0.95, 0, 7); g.fill(); }
    return toTex(c, false);
  });
}
export function cloudSea() {
  return cached('cloudsea', () => {
    const c = canvas(512, 512), g = c.getContext('2d'); const r = new RNG(77);
    g.fillStyle = '#dfe8f5'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) { const x = r.range(0, 512), y = r.range(0, 512), s = r.range(25, 70); for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.fillStyle = '#c8d4e8'; g.beginPath(); g.arc(x + ox, y + oy + 6, s, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + ox, y + oy, s * 0.92, 0, 7); g.fill(); } }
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
    const c = canvas(128, 128), g = c.getContext('2d'); const r = new RNG(13);
    for (let i = 0; i < 9; i++) { const x = 20 + i * 11 + r.range(-4, 4); const h = r.range(60, 110); const bend = r.range(-18, 18);
      g.fillStyle = i % 2 ? shadeOf(color, 0.1) : color; g.beginPath(); g.moveTo(x - 6, 128); g.quadraticCurveTo(x + bend * 0.3, 128 - h * 0.5, x + bend, 128 - h); g.quadraticCurveTo(x + bend * 0.3 + 3, 128 - h * 0.5, x + 6, 128); g.fill(); }
    return toTex(c, false);
  });
}
export function flowerTex(colors) {
  return cached('flower' + colors.join(), () => {
    const c = canvas(128, 128), g = c.getContext('2d'); const r = new RNG(17);
    g.strokeStyle = '#4f8a3a'; g.lineWidth = 4;
    for (let i = 0; i < 4; i++) { const x = 24 + i * 26 + r.range(-6, 6), y = r.range(30, 70); g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 6, (128 + y) / 2, x, y); g.stroke();
      const col = colors[i % colors.length]; g.fillStyle = '#2b1d29'; for (let k = 0; k < 5; k++) { const a = k * 1.256; g.beginPath(); g.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 8.5, 0, 7); g.fill(); }
      g.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k * 1.256; g.beginPath(); g.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 6.5, 0, 7); g.fill(); }
      g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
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
    const c = canvas(128, 128), g = c.getContext('2d'); const r = new RNG(4);
    g.fillStyle = '#6ec3e8'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3;
    for (let i = 0; i < 10; i++) { const x = r.range(0, 128), y = r.range(0, 128); g.beginPath(); g.arc(x, y, r.range(6, 14), 3.6, 5.8); g.stroke(); }
    return toTex(c);
  });
}
export function bannerTex(color = '#2f4a8a', trim = '#e0b040') {
  return cached('banner' + color, () => {
    const c = canvas(64, 160), g = c.getContext('2d');
    g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 160); g.lineTo(32, 130); g.lineTo(0, 160); g.closePath(); g.fill();
    g.strokeStyle = trim; g.lineWidth = 5; g.stroke();
    g.fillStyle = trim; g.beginPath(); g.arc(32, 60, 14, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.moveTo(32, 48); g.lineTo(36, 60); g.lineTo(32, 72); g.lineTo(28, 60); g.fill();
    return toTex(c, false);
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
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(31);
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) { g.fillStyle = r.chance(0.5) ? `rgba(255,240,210,${r.range(0.05, 0.12)})` : `rgba(110,60,30,${r.range(0.04, 0.09)})`; g.beginPath(); g.ellipse(r.range(0, 256), r.range(0, 256), r.range(10, 40), r.range(6, 22), r.range(0, 3), 0, 7); g.fill(); }
    for (let k = 0; k < 3; k++) { const x0 = r.range(20, 200), y0 = r.range(20, 210); for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) { g.fillStyle = mixHex(shadeOf(base, 0.22), '#a8603a', r.next() * 0.5); g.fillRect(x0 + i * 22 + (j % 2) * 11, y0 + j * 11, 20, 9); } }
    g.strokeStyle = 'rgba(90,50,30,0.08)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { const y = r.range(0, 256); g.beginPath(); g.moveTo(r.range(0, 60), y); g.lineTo(r.range(160, 256), y + r.range(-6, 6)); g.stroke(); }
    return toTex(c);
  });
}
// vertical boards with battens over the joints
export function boardTex(base = '#3e3a44') {
  return cached('boards' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(33), n = 8, w = 256 / n;
    for (let i = 0; i < n; i++) { g.fillStyle = mixHex(base, lightOf(base, 0.1), r.next()); g.fillRect(i * w, 0, w, 256); for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(i * w + r.range(4, w - 4), r.range(0, 256), 1.5, r.range(30, 90)); } }
    for (let i = 0; i <= n; i++) { g.fillStyle = shadeOf(base, 0.3); g.fillRect(i * w - 4, 0, 8, 256); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(i * w - 4, 0, 2, 256); }
    return toTex(c);
  });
}
// stacked round logs with pale chinking between them
export function logTex(base = '#8a5a3a') {
  return cached('logs' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(35), rows = 8, h = 256 / rows;
    g.fillStyle = '#d8cfc0'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < rows; y++) {
      const gr = g.createLinearGradient(0, y * h, 0, y * h + h); gr.addColorStop(0, shadeOf(base, 0.3)); gr.addColorStop(0.35, lightOf(base, 0.08)); gr.addColorStop(0.7, base); gr.addColorStop(1, shadeOf(base, 0.35));
      g.fillStyle = gr; g.beginPath(); g.roundRect(-4, y * h + 2, 264, h - 4, 12); g.fill();
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(40,20,10,0.15)'; g.fillRect(r.range(0, 256), y * h + r.range(8, h - 10), r.range(20, 70), 1.5); }
    }
    return toTex(c);
  });
}
// white plaster panels between lacquered posts and rails (no braces)
export function panelTex(wall = '#f6f0e6', post = '#b8352a') {
  return cached('panel' + wall + post, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(37);
    g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(150,120,100,${r.range(0.02, 0.05)})`; g.beginPath(); g.ellipse(r.range(0, 256), r.range(0, 256), r.range(10, 30), r.range(6, 16), 0, 0, 7); g.fill(); }
    g.fillStyle = post; g.strokeStyle = shadeOf(post, 0.35); g.lineWidth = 2;
    const bar = (x, y, w, h) => { g.fillRect(x, y, w, h); g.strokeRect(x + 1, y + 1, w - 2, h - 2); };
    bar(0, 0, 16, 256); bar(120, 0, 16, 256); bar(0, 0, 256, 12); bar(0, 168, 256, 10); bar(0, 244, 256, 12);
    g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(16, 178, 104, 66); g.fillRect(136, 178, 120, 66);
    return toTex(c);
  });
}
// dark lava-stone blocks with a faint ember glow in the joints
export function basaltTex(base = '#4a4446') {
  return cached('basalt' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(39), rows = 5, h = 256 / rows;
    g.fillStyle = '#5a2a1a'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -40; while (x < 256) { const w = r.range(50, 90), col = mixHex(base, r.chance(0.5) ? lightOf(base, 0.08) : shadeOf(base, 0.12), r.next()); for (const dx of [0, 256, -256]) { g.fillStyle = col; g.beginPath(); g.roundRect(x + dx + 3, y * h + 3, w - 6, h - 6, 3); g.fill(); } g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 5, y * h + 5, w - 14, 3); x += w; } }
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(255,120,40,${r.range(0.15, 0.4)})`; g.fillRect(r.range(0, 256), r.range(0, 256), 2, 2); }
    return toTex(c);
  });
}
// flat overlapping shingles (or slates)
export function shingleTex(base = '#4a4a5a') {
  return cached('shingle' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(41), rows = 10, h = 256 / rows;
    g.fillStyle = shadeOf(base, 0.35); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < rows; y++) { let x = (y % 2) * -14; while (x < 256) { const w = r.range(22, 34); g.fillStyle = mixHex(base, lightOf(base, 0.1), r.next()); g.fillRect(x + 1, y * h, w - 2, h - 2); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 1, y * h + h - 5, w - 2, 3); x += w; } }
    return toTex(c);
  });
}
// tiles under a blanket of snow: mostly white, a few ridges and the odd dark gap
export function snowRoofTex() {
  return cached('snowRoof', () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(43);
    g.fillStyle = '#f4f8fc'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) { g.fillStyle = 'rgba(150,170,200,0.28)'; g.fillRect(0, y * 32 + 26, 256, 3); }
    for (let i = 0; i < 26; i++) { g.fillStyle = r.chance(0.3) ? 'rgba(90,70,70,0.35)' : 'rgba(170,190,220,0.35)'; g.beginPath(); g.ellipse(r.range(0, 256), r.range(0, 256), r.range(4, 14), r.range(2, 4), 0, 0, 7); g.fill(); }
    return toTex(c);
  });
}
// square floor tiles with grout
export function tileFloor(base = '#c07a50') {
  return cached('tiles' + base, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = new RNG(45), n = 4, w = 256 / n;
    g.fillStyle = shadeOf(base, 0.35); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = mixHex(base, r.chance(0.5) ? lightOf(base, 0.1) : shadeOf(base, 0.08), r.next()); g.fillRect(x * w + 3, y * w + 3, w - 6, w - 6); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x * w + 6, y * w + 6, w - 16, 4); }
    return toTex(c);
  });
}
