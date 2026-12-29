// Vector UI icons (items, equipment, skills, stats) rendered to data URLs, same ink/flat style as the characters.
import { shadeOf, lightOf } from '../core/util.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { gradeOf } from '../data/items.js';
const INK = '#2b1d29';
const cache = new Map();
function mk(key, fn, size = 96) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.scale(size / 96, size / 96); g.lineJoin = 'round'; g.lineCap = 'round';
  fn(g); const url = c.toDataURL(); cache.set(key, url); return url;
}
function fs(g, col, lw = 5) { g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); g.fill(); }
function shine(g, x, y, w, h, r = 0) { g.fillStyle = 'rgba(255,255,255,0.65)'; g.beginPath(); g.ellipse(x, y, w, h, r, 0, 7); g.fill(); }

// what draw paints, moved so that it sits in the very middle of the 96 x 96 picture (v0.16: a weapon is longer to one side of its hilt)
function centred(g, draw) {
  const N = 160, o = (N - 96) / 2, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d', { willReadFrequently: true });
  q.lineJoin = 'round'; q.lineCap = 'round'; q.translate(o, o); draw(q);
  const d = q.getImageData(0, 0, N, N).data; let x0 = N, x1 = -1, y0 = N, y1 = -1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  g.drawImage(c, x1 < 0 ? -o : Math.round(48 - (x0 + x1 + 1) / 2), y1 < 0 ? -o : Math.round(48 - (y0 + y1 + 1) / 2));
}

export function itemIcon(id, def) {
  const col = (def && def.color) || '#cccccc';
  return mk('item:' + id, (g) => {
    const ic = def ? def.icon : 'gem';
    switch (ic) {
      case 'potion': case 'flask': {
        g.beginPath(); g.roundRect(38, 12, 20, 16, 4); fs(g, '#c79a5a');
        if (ic === 'potion') { g.beginPath(); g.arc(48, 58, 26, 0, 7); fs(g, '#e9f4ff'); g.save(); g.beginPath(); g.arc(48, 58, 23.5, 0, 7); g.clip(); g.fillStyle = col; g.fillRect(20, 52, 60, 40); g.fillStyle = shadeOf(col, 0.2); g.fillRect(20, 76, 60, 20); g.restore(); }
        else { g.beginPath(); g.moveTo(40, 28); g.lineTo(40, 40); g.lineTo(22, 78); g.quadraticCurveTo(20, 86, 30, 86); g.lineTo(66, 86); g.quadraticCurveTo(76, 86, 74, 78); g.lineTo(56, 40); g.lineTo(56, 28); g.closePath(); fs(g, '#e9f4ff'); g.save(); g.clip(); g.fillStyle = col; g.fillRect(10, 58, 80, 40); g.restore(); }
        shine(g, 38, 50, 5, 9, 0.4); break;
      }
      case 'feather': { g.beginPath(); g.moveTo(24, 80); g.quadraticCurveTo(30, 30, 74, 14); g.quadraticCurveTo(70, 56, 24, 80); fs(g, '#ffffff'); g.strokeStyle = '#9ab0d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(24, 80); g.quadraticCurveTo(44, 48, 72, 16); g.stroke(); break; }
      case 'jelly': { g.beginPath(); g.moveTo(48, 16); g.quadraticCurveTo(84, 60, 70, 78); g.quadraticCurveTo(48, 92, 26, 78); g.quadraticCurveTo(12, 60, 48, 16); fs(g, col); shine(g, 38, 48, 6, 10, 0.5); break; }
      case 'fur': { g.beginPath(); for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; const r = i % 2 ? 26 : 34; g.lineTo(48 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.8); } g.closePath(); fs(g, col); break; }
      case 'fang': { g.beginPath(); g.moveTo(30, 20); g.quadraticCurveTo(70, 24, 62, 84); g.quadraticCurveTo(52, 50, 30, 20); fs(g, col); break; }
      case 'ore': { g.beginPath(); g.moveTo(20, 62); g.lineTo(30, 30); g.lineTo(58, 18); g.lineTo(78, 40); g.lineTo(72, 72); g.lineTo(40, 82); g.closePath(); fs(g, col); g.fillStyle = lightOf(col, 0.3); g.beginPath(); g.moveTo(32, 34); g.lineTo(56, 24); g.lineTo(50, 44); g.closePath(); g.fill(); break; }
      case 'bone': { g.save(); g.translate(48, 48); g.rotate(-0.7); g.beginPath(); g.roundRect(-26, -7, 52, 14, 6); fs(g, col); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 28, -7, 9, 0, 7); g.arc(s * 28, 7, 9, 0, 7); fs(g, col); } g.restore(); break; }
      case 'wingm': { g.beginPath(); g.moveTo(16, 30); g.quadraticCurveTo(50, 10, 82, 22); g.lineTo(76, 46); g.lineTo(66, 40); g.lineTo(60, 66); g.lineTo(46, 52); g.lineTo(36, 78); g.closePath(); fs(g, col); break; }
      default: { g.beginPath(); g.moveTo(48, 12); g.lineTo(78, 40); g.lineTo(48, 86); g.lineTo(18, 40); g.closePath(); fs(g, col); g.fillStyle = lightOf(col, 0.35); g.beginPath(); g.moveTo(48, 12); g.lineTo(62, 40); g.lineTo(48, 50); g.lineTo(34, 40); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(18, 40); g.lineTo(78, 40); g.stroke(); }
    }
  });
}
const RCOL = ['#c8ccd4', '#9ef0a0', '#8fd0ff', '#d59bff', '#ffd36b'];
export function gearIcon(it) {
  const gr = gradeOf(it);
  return mk('gear:' + it.slot + (it.wtype || '') + (it.look || '') + (it.slot === 'lower' ? it.kind || '' : '') + gr, (g) => {
    const rc = RCOL[gr]; const metal = '#dfe6ef', dark = shadeOf(rc, 0.35);
    const glow = g.createRadialGradient(48, 48, 6, 48, 48, 46); glow.addColorStop(0, rc + '88'); glow.addColorStop(1, rc + '00'); g.fillStyle = glow; g.fillRect(0, 0, 96, 96);
    const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    switch (it.slot) {
      case 'weapon': centred(g, (g) => {
        const wt = it.wtype || 'sword', P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
        if (wt === 'holy') { // 神聖剣 (v0.6.1): the white sword behind its white-and-gold shield with the sun
          g.save(); g.translate(58, 50); g.rotate(0.62); P([[-5, -6], [-5, -42], [0, -50], [5, -42], [5, -6]]); fs(g, '#f6f1e2', 4); g.beginPath(); g.roundRect(-14, -9, 28, 6, 3); fs(g, '#e0b040', 3.5); g.beginPath(); g.roundRect(-3, -3, 6, 16, 2); fs(g, '#f4ecd8', 3.5); g.restore();
          g.beginPath(); g.moveTo(16, 34); g.lineTo(37, 27); g.lineTo(58, 34); g.lineTo(56, 60); g.quadraticCurveTo(50, 78, 37, 88); g.quadraticCurveTo(24, 78, 18, 60); g.closePath(); fs(g, '#f2efe6', 5);
          g.strokeStyle = '#e0b040'; g.lineWidth = 3; g.beginPath(); g.moveTo(20, 37); g.lineTo(37, 31); g.lineTo(54, 37); g.lineTo(52, 59); g.quadraticCurveTo(47, 74, 37, 82); g.quadraticCurveTo(27, 74, 22, 59); g.closePath(); g.stroke();
          g.beginPath(); g.arc(37, 54, 7, 0, 7); fs(g, '#ffd36b', 3); g.strokeStyle = '#e0a830'; g.lineWidth = 2.5; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(37 + Math.cos(a) * 10, 54 + Math.sin(a) * 10); g.lineTo(37 + Math.cos(a) * 14, 54 + Math.sin(a) * 14); g.stroke(); }
          return;
        }
        g.save(); g.translate(48, 50); g.rotate(-0.78);
        if (wt === 'spear') { g.beginPath(); g.roundRect(-3, -30, 6, 76, 3); fs(g, '#8a5a3a', 4); P([[0, -50], [9, -30], [0, -24], [-9, -30]]); fs(g, metal, 4); g.beginPath(); g.roundRect(-7, -27, 14, 5, 2); fs(g, rc, 3); }
        else if (wt === 'mace') { g.beginPath(); g.roundRect(-3.5, -14, 7, 46, 3); fs(g, '#6a4a3a', 4); g.beginPath(); g.arc(0, -26, 15, 0, 7); fs(g, metal, 4.5); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; P([[Math.cos(a) * 13, -26 + Math.sin(a) * 13], [Math.cos(a + 0.25) * 22, -26 + Math.sin(a + 0.25) * 22], [Math.cos(a + 0.5) * 13, -26 + Math.sin(a + 0.5) * 13]]); fs(g, rc, 3); } }
        else if (wt === 'dagger') { P([[-6, -8], [-6, -32], [0, -44], [6, -32], [6, -8]]); fs(g, metal, 4.5); g.beginPath(); g.roundRect(-14, -9, 28, 7, 3); fs(g, rc, 4); g.beginPath(); g.roundRect(-3.5, -2, 7, 18, 2); fs(g, '#5a3a3a', 4); }
        else if (wt === 'katana') { g.beginPath(); g.moveTo(-3, -8); g.quadraticCurveTo(8, -34, 4, -58); g.lineTo(-1, -50); g.quadraticCurveTo(2, -30, -6, -8); g.closePath(); fs(g, metal, 4); g.beginPath(); g.ellipse(0, -5, 10, 4, 0, 0, 7); fs(g, rc, 4); g.beginPath(); g.roundRect(-3.5, -2, 7, 26, 2); fs(g, '#3a2a3a', 4); }
        else if (wt === 'rapier') { P([[-2.5, -8], [-2.5, -54], [0, -62], [2.5, -54], [2.5, -8]]); fs(g, metal, 3.5); g.beginPath(); g.arc(0, -6, 11, Math.PI * 0.1, Math.PI * 0.9, true); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4.5; g.strokeStyle = rc; g.stroke(); g.beginPath(); g.roundRect(-3, -4, 6, 20, 2); fs(g, '#6a4a3a', 4); }
        else { const blade = () => { const L = wt === 'great' ? 64 : 58, W = wt === 'great' ? 9.5 : 6; P([[-W, -8], [-W, -L + 10], [0, -L], [W, -L + 10], [W, -8]]); fs(g, metal, 4.5); g.strokeStyle = 'rgba(150,170,200,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, -L + 8); g.stroke(); g.beginPath(); g.roundRect(-16 - (wt === 'great' ? 4 : 0), -9, 32 + (wt === 'great' ? 8 : 0), 7, 3); fs(g, rc, 4); g.beginPath(); g.roundRect(-3.5, -2, 7, wt === 'great' ? 28 : 20, 2); fs(g, '#6a4a3a', 4); }; blade(); if (wt === 'dual') { g.restore(); g.save(); g.translate(48, 50); g.rotate(0.78); blade(); } } // (二刀流: two swords crossed)
        g.restore();
      }); break;
      case 'head':
        if (it.look === 'flower' || it.look === 'acorn') { // wreaths (v0.11)
          g.beginPath(); g.ellipse(48, 54, 32, 14, 0, 0, 7); g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = it.look === 'flower' ? '#6d9a45' : '#c98a3c'; g.stroke();
          for (const [x, y, r, c] of it.look === 'flower' ? [[18, 50, 9, '#ff9ab4'], [78, 50, 9, '#a9b8ff'], [31, 64, 10, '#ffd85a'], [65, 64, 10, '#ffffff'], [48, 66, 13, '#ffffff']] : [[24, 60, 8, '#86a048'], [72, 60, 8, '#86a048'], [36, 67, 9, '#c98a3c'], [60, 67, 9, '#c98a3c'], [48, 64, 11, '#a8682e']]) { if (it.look === 'flower') { for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, 0, 7); fs(g, c, 3); } g.beginPath(); g.arc(x, y, r * 0.42, 0, 7); fs(g, '#ffd23f', 2); } else { g.beginPath(); g.ellipse(x, y, r * 0.8, r * 1.1, (x - 48) * 0.03, 0, 7); fs(g, c, 3.5); } }
        } else if (it.look === 'twig') { // floor 2 (v0.15)
          for (const s of [-1, 1]) { g.lineCap = 'round'; for (const [w, c] of [[11, INK], [6, '#8a6238']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(48 + s * 12, 56); g.quadraticCurveTo(48 + s * 22, 36, 48 + s * 26, 14); g.moveTo(48 + s * 20, 40); g.lineTo(48 + s * 38, 28); g.stroke(); } for (const [x, y, a] of [[27, 12, 0.3], [40, 26, 1.0], [15, 36, -0.7]]) { g.beginPath(); g.ellipse(48 + s * x, y, 5, 9, s * a, 0, 7); fs(g, '#8fc650', 3); } }
          g.beginPath(); g.ellipse(48, 62, 32, 13, 0, 0, 7); g.lineWidth = 13; g.strokeStyle = INK; g.stroke(); g.lineWidth = 8; g.strokeStyle = '#8a6238'; g.stroke(); g.setLineDash([7, 7]); g.lineWidth = 3; g.strokeStyle = '#b98f5a'; g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(48, 74, 6, 0, 7); fs(g, '#a6e27a', 3);
        } else if (it.look === 'diadem') {
          for (const s of [-1, 1]) { g.beginPath(); g.moveTo(48 + s * 26, 56); g.quadraticCurveTo(48 + s * 44, 40, 48 + s * 30, 14); g.quadraticCurveTo(48 + s * 28, 36, 48 + s * 16, 52); g.closePath(); fs(g, '#43293a', 4); }
          g.beginPath(); g.ellipse(48, 62, 31, 12, 0, 0, 7); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#d0a04a'; g.stroke(); for (const [x, h] of [[-22, 14], [22, 14], [-12, 24], [12, 24], [0, 36]]) { P([[48 + x - 6, 70 - Math.abs(x) * 0.12], [48 + x, 70 - h], [48 + x + 6, 70 - Math.abs(x) * 0.12]]); fs(g, '#e2b65a', 3.5); } P([[48, 48], [54, 58], [48, 68], [42, 58]]); fs(g, '#ff5a44', 3);
        } else if (it.look === 'guan') {
          g.beginPath(); g.ellipse(48, 72, 32, 11, 0, 0, 7); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#e8c044'; g.stroke(); g.beginPath(); g.arc(48, 42, 14, 0, 7); fs(g, '#3a2c2a', 4); P([[30, 58], [26, 32], [37, 42], [48, 20], [59, 42], [70, 32], [66, 58]]); fs(g, '#e0b648', 4.5); g.beginPath(); g.roundRect(14, 43, 68, 6, 3); fs(g, '#f4dc8a', 3); for (const x of [14, 82]) { g.beginPath(); g.arc(x, 46, 6, 0, 7); fs(g, '#c23a30', 3); } P([[48, 36], [53, 46], [48, 56], [43, 46]]); fs(g, '#ff7a4a', 3);
        } else if (it.look === 'maedate') { // floor 3 (v0.18)
          for (const s of [-1, 1]) { P([[48 + s * 20, 58], [48 + s * 40, 62], [48 + s * 38, 84], [48 + s * 22, 78]]); fs(g, '#c23a30', 4); g.beginPath(); g.moveTo(48 + s * 5, 44); g.quadraticCurveTo(48 + s * 24, 34, 48 + s * 27, 6); g.quadraticCurveTo(48 + s * 40, 32, 48 + s * 12, 52); g.closePath(); fs(g, '#ffd45a', 3.5); } g.beginPath(); g.arc(48, 62, 28, Math.PI, 0); g.closePath(); fs(g, '#4a3c50', 4.5); g.beginPath(); g.roundRect(18, 58, 60, 9, 3); fs(g, '#e8bc4e', 3.5); for (const x of [32, 40, 56, 64]) { g.beginPath(); g.moveTo(x, 57); g.lineTo(48 + (x - 48) * 0.4, 37); g.strokeStyle = '#e8bc4e'; g.lineWidth = 2; g.stroke(); } g.beginPath(); g.arc(48, 50, 9, 0, 7); fs(g, '#d8412f', 3.5); g.beginPath(); g.arc(48, 50, 3, 0, 7); g.fillStyle = '#ffe08a'; g.fill();
        } else if (it.look === 'eboshi') {
          g.beginPath(); g.moveTo(24, 66); g.quadraticCurveTo(26, 28, 44, 14); g.quadraticCurveTo(66, 4, 78, 26); g.quadraticCurveTo(70, 30, 72, 66); g.closePath(); fs(g, '#35415a', 5); g.strokeStyle = '#a9c6d8'; g.lineWidth = 2; for (const [x, y] of [[36, 52], [50, 52], [64, 52], [43, 42], [57, 42]]) for (const r of [6, 3]) { g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.stroke(); } g.beginPath(); g.ellipse(48, 68, 26, 8, 0, 0, 7); fs(g, '#eef2f2', 4); g.beginPath(); g.moveTo(30, 74); g.quadraticCurveTo(48, 98, 66, 74); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(48, 66, 6, 0, 7); fs(g, '#e0705a', 3);
        } else if (it.look === 'pastoral') {
          for (const s of [-1, 1]) { for (const [w, c] of [[17, INK], [11, '#dcc99c']]) { g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30, a = -2.2 + t * 5.4, r = 17 * (1 - t * 0.7), x = 48 + s * (31 - Math.cos(a) * r * 0.9), y = 50 + Math.sin(a) * r; g[i ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); } for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(48 + s * (6 + i * 5), 44 - i * 5, 3.6, 8, s * 0.4, 0, 7); fs(g, i % 2 ? '#c4a6e4' : '#a98fd0', 2.5); } } g.beginPath(); g.ellipse(48, 62, 30, 11, 0, 0, 7); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#a9c465'; g.stroke(); g.setLineDash([6, 6]); g.lineWidth = 5; g.strokeStyle = '#f2ead2'; g.stroke(); g.setLineDash([]); g.beginPath(); g.ellipse(48, 72, 9, 7, 0, 0, 7); fs(g, '#a9aaa2', 3.5);
        } else if (it.look === 'circlet') { g.beginPath(); g.ellipse(48, 54, 30, 12, 0, 0, 7); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#e0b040'; g.stroke(); P([[48, 30], [57, 42], [48, 52], [39, 42]]); fs(g, rc, 4); }
        else { g.beginPath(); g.moveTo(20, 66); g.quadraticCurveTo(18, 18, 48, 16); g.quadraticCurveTo(78, 18, 76, 66); g.lineTo(62, 70); g.lineTo(60, 52); g.lineTo(36, 52); g.lineTo(34, 70); g.closePath(); fs(g, metal, 4.5); g.beginPath(); g.roundRect(30, 44, 36, 6, 2); fs(g, '#3a3a48', 3); g.beginPath(); g.moveTo(48, 16); g.lineTo(48, 44); g.strokeStyle = rc; g.lineWidth = 5; g.stroke(); }
        break;
      case 'body': P([[30, 18], [48, 26], [66, 18], [84, 32], [74, 48], [70, 44], [68, 82], [28, 82], [26, 44], [22, 48], [12, 32]]); fs(g, rc); g.strokeStyle = dark; g.lineWidth = 3; g.beginPath(); g.moveTo(48, 28); g.lineTo(48, 80); g.stroke(); g.beginPath(); g.roundRect(28, 60, 40, 7, 2); fs(g, '#6a4a3a', 3); break;
      case 'lower': { const kd = it.kind === 'metal', lea = it.kind === 'leather'; P([[27, 14], [69, 14], [75, 84], [54, 84], [48, 42], [42, 84], [21, 84]]); fs(g, kd ? dark : rc, 4.5); if (kd) for (const x of [-1, 1]) { P([[48 + x * 7, 28], [48 + x * 22, 24], [48 + x * 24, 52], [48 + x * 10, 54]]); fs(g, metal, 3.5); g.beginPath(); g.ellipse(48 + x * 17, 62, 9, 7, 0, 0, 7); fs(g, metal, 3.5); } else if (lea) for (const x of [-1, 1]) { P([[48 + x * 9, 50], [48 + x * 24, 48], [48 + x * 25, 68], [48 + x * 9, 68]]); fs(g, dark, 3); } g.beginPath(); g.roundRect(26, 13, 44, 9, 2); fs(g, '#6a4a3a', 3.5); g.beginPath(); g.roundRect(43, 12, 10, 11, 2); fs(g, '#e0b040', 2.5); break; }
      case 'hands': g.beginPath(); g.moveTo(30, 84); g.lineTo(30, 46); g.quadraticCurveTo(30, 34, 38, 34); g.lineTo(38, 22); g.quadraticCurveTo(44, 16, 48, 22); g.lineTo(48, 18); g.quadraticCurveTo(54, 12, 58, 20); g.lineTo(60, 26); g.quadraticCurveTo(66, 22, 68, 30); g.lineTo(68, 56); g.quadraticCurveTo(80, 44, 82, 52); g.lineTo(66, 84); g.closePath(); fs(g, rc, 4.5); g.beginPath(); g.roundRect(28, 70, 40, 12, 3); fs(g, dark, 3.5); break;
      case 'feet': g.beginPath(); g.moveTo(32, 12); g.lineTo(54, 12); g.lineTo(54, 58); g.lineTo(80, 68); g.quadraticCurveTo(84, 82, 74, 84); g.lineTo(28, 84); g.closePath(); fs(g, rc, 4.5); g.beginPath(); g.roundRect(30, 30, 26, 7, 2); fs(g, metal, 3); break;
      case 'shield': {
        if (it.look === 'round') { g.beginPath(); g.arc(48, 48, 34, 0, 7); fs(g, rc, 5); g.beginPath(); g.arc(48, 48, 24, 0, 7); g.strokeStyle = dark; g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(48, 48, 9, 0, 7); fs(g, metal, 4); }
        else if (it.look === 'sunflower') { for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; g.save(); g.translate(48, 48); g.rotate(a); g.beginPath(); g.ellipse(0, -30, 7, 14, 0, 0, 7); fs(g, k % 2 ? '#f2b92e' : '#ffd24a', 3.5); g.restore(); } g.beginPath(); g.arc(48, 48, 20, 0, 7); fs(g, '#6a4526', 4); g.fillStyle = '#c08a3c'; for (let i = 1; i < 26; i++) { const a = i * 2.4, r = 16 * Math.sqrt(i / 26); g.beginPath(); g.arc(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 1.6, 0, 7); g.fill(); } }
        else if (it.look === 'oak') { g.beginPath(); g.arc(48, 48, 35, 0, 7); fs(g, '#6a4a2c', 5); g.beginPath(); g.arc(48, 48, 29, 0, 7); fs(g, '#c99a62', 2.5); g.strokeStyle = '#a87845'; g.lineWidth = 2; for (const r of [22, 15, 8]) { g.beginPath(); g.arc(50, 47, r, 0, 7); g.stroke(); } for (const [x, y, a] of [[40, 40, -0.9], [58, 38, 0.6], [44, 58, -2.2], [62, 54, 1.5]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, -7, 7, 13, 0, 0, 7); fs(g, '#86b850', 3); g.restore(); } g.beginPath(); g.ellipse(51, 54, 5, 7, 0, 0, 7); fs(g, '#d29a52', 3); }
        else if (it.look === 'rattan') { g.beginPath(); g.arc(48, 48, 35, 0, 7); fs(g, '#c99e5a', 5); g.strokeStyle = '#8a5a30'; g.lineWidth = 2.5; for (const r of [30, 25, 20, 15]) { g.beginPath(); g.arc(48, 48, r, 0, 7); g.stroke(); } for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.strokeStyle = i % 3 ? '#a87a40' : '#a8332c'; g.lineWidth = 3; g.beginPath(); g.moveTo(48 + Math.cos(a) * 12, 48 + Math.sin(a) * 12); g.quadraticCurveTo(48 + Math.cos(a + 0.4) * 22, 48 + Math.sin(a + 0.4) * 22, 48 + Math.cos(a + 0.5) * 33, 48 + Math.sin(a + 0.5) * 33); g.stroke(); } g.beginPath(); g.arc(48, 48, 10, 0, 7); fs(g, '#d8b04a', 4); }
        else if (it.look === 'bamboo') { for (let i = 0; i < 5; i++) { const x = 14 + i * 14, d = 3 * Math.sin(i * 2.7); g.beginPath(); g.roundRect(x, 12 + d, 13, 72 - d, 4); fs(g, i % 2 ? '#b9c866' : '#9fb050', 4); g.strokeStyle = '#6f7d34'; g.lineWidth = 2; for (const y of [30, 52, 70]) { g.beginPath(); g.moveTo(x + 2, y + d * 2); g.lineTo(x + 11, y + d * 2); g.stroke(); } } for (const y of [26, 62]) { g.beginPath(); g.roundRect(10, y, 76, 9, 4); fs(g, '#dcc07c', 3.5); } g.beginPath(); g.roundRect(39, 38, 17, 21, 2); fs(g, '#d8412f', 3); }
        else if (it.look === 'pavise') { P([[22, 22], [48, 8], [74, 22], [74, 88], [22, 88]]); fs(g, '#3f7fa6', 5); for (let i = 0; i < 6; i++) { P([[24 + i * 8, 24], [32 + i * 8, 24], [28 + i * 8, 36]]); fs(g, '#ffffff', 2); } for (const [x, y] of [[35, 86], [61, 86], [48, 76], [30, 66], [66, 66]]) for (const [r, c] of [[12, '#f2f5f0'], [8, '#4f9cc0'], [4, '#f2f5f0']]) { g.beginPath(); g.arc(Math.min(66, Math.max(30, x)), y, Math.min(r, 8 + r * 0.2), Math.PI, 0); g.closePath(); g.fillStyle = c; g.fill(); } g.beginPath(); g.arc(48, 49, 9, 0, 7); g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.stroke(); g.beginPath(); g.arc(48, 49, 3.5, 0, 7); g.fillStyle = '#e0705a'; g.fill(); }
        else if (it.look === 'cairn') { g.beginPath(); g.arc(48, 48, 36, 0, 7); fs(g, '#b8944e', 5); g.beginPath(); g.arc(48, 48, 30, 0, 7); fs(g, '#6f8a40', 2.5); for (const [x, y, a, b, c] of [[48, 48, 13, 11, '#bdbcb0'], [48, 27, 10, 7, '#a9aaa2'], [67, 38, 8, 8, '#94968e'], [66, 59, 9, 8, '#b0a898'], [48, 69, 11, 7, '#a9aaa2'], [29, 59, 9, 8, '#85898a'], [29, 37, 8, 8, '#bdbcb0']]) { g.beginPath(); g.ellipse(x, y, a, b, 0.2, 0, 7); fs(g, c, 3); } for (const [x, y] of [[38, 34], [60, 71], [73, 48]]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); fs(g, '#c4a6e4', 2); } }
        else if (it.look === 'tower') { g.beginPath(); g.roundRect(24, 10, 48, 76, 8); fs(g, rc, 5); g.beginPath(); g.moveTo(48, 16); g.lineTo(48, 80); g.moveTo(30, 40); g.lineTo(66, 40); g.strokeStyle = metal; g.lineWidth = 5; g.stroke(); }
        else { g.beginPath(); g.moveTo(48, 10); g.lineTo(80, 22); g.lineTo(76, 54); g.quadraticCurveTo(68, 78, 48, 88); g.quadraticCurveTo(28, 78, 20, 54); g.lineTo(16, 22); g.closePath(); fs(g, rc, 5); P([[48, 24], [62, 44], [48, 70], [34, 44]]); fs(g, metal, 3.5); }
        shine(g, 36, 30, 7, 4, -0.5); break;
      }
      default: g.beginPath(); g.arc(48, 56, 22, 0, 7); g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#e0b040'; g.stroke();
    }
  });
}
export function skillIcon(skillId) {
  const def = SKILL_BY_ID[skillId]; const id = (def && def.icon) || skillId;
  return mk('skill:' + id, (g) => {
    const bg = g.createLinearGradient(0, 0, 96, 96); bg.addColorStop(0, '#2a3a6a'); bg.addColorStop(1, '#151c3a'); g.fillStyle = bg; g.fillRect(0, 0, 96, 96);
    g.strokeStyle = '#ffffff'; g.fillStyle = '#9fd8ff'; g.lineWidth = 6;
    const sword = (x, y, r, s = 1) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); g.beginPath(); g.moveTo(-4, 10); g.lineTo(-4, -30); g.lineTo(0, -38); g.lineTo(4, -30); g.lineTo(4, 10); g.closePath(); g.fillStyle = '#e8f2ff'; g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fill(); g.beginPath(); g.roundRect(-12, 9, 24, 5, 2); g.fillStyle = '#d9b24c'; g.stroke(); g.fill(); g.restore(); };
    switch (id) {
      case 'sonic': g.strokeStyle = '#7fd0ff'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(14, 30 + i * 18); g.lineTo(44, 30 + i * 18); g.stroke(); } sword(62, 48, Math.PI / 2, 1.1); break;
      case 'circle': g.strokeStyle = '#7fd0ff'; g.lineWidth = 7; g.beginPath(); g.arc(48, 48, 30, 0.3, Math.PI * 1.8); g.stroke(); sword(48, 48, 0.8); break;
      case 'flurry': g.strokeStyle = '#9ff0c8'; g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(18 + i * 8, 20 + i * 4); g.lineTo(70 + i * 4, 70 - i * 6); g.stroke(); } sword(70, 60, 0.6, 0.8); break;
      case 'smash': g.strokeStyle = '#ffd36b'; g.lineWidth = 6; g.beginPath(); g.ellipse(48, 78, 34, 10, 0, 0, 7); g.stroke(); for (const a of [-0.8, 0, 0.8]) { g.beginPath(); g.moveTo(48 + Math.sin(a) * 20, 70); g.lineTo(48 + Math.sin(a) * 34, 58); g.stroke(); } sword(48, 44, Math.PI, 1.0); break;
      case 'atk_up': sword(48, 52, 0, 1.2); g.fillStyle = '#ff7a5a'; g.beginPath(); g.moveTo(70, 26); g.lineTo(80, 40); g.lineTo(60, 40); g.closePath(); g.fill(); break;
      case 'crit_up': g.fillStyle = '#ffd36b'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 14 : 34; g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r); } g.closePath(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fill(); break;
      case 'hp_up': heart(g, '#ff6a7a'); break;
      case 'parry_up': case 'guard_up': g.beginPath(); g.moveTo(48, 14); g.lineTo(78, 26); g.lineTo(74, 56); g.quadraticCurveTo(66, 76, 48, 84); g.quadraticCurveTo(30, 76, 22, 56); g.lineTo(18, 26); g.closePath(); g.fillStyle = id === 'guard_up' ? '#9aa6b5' : '#8fd0ff'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); if (id === 'parry_up') { g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(34, 50); g.lineTo(46, 60); g.lineTo(64, 36); g.stroke(); } break;
      case 'parry_heal': heart(g, '#8fffb0'); sword(62, 50, 0.6, 0.7); break;
      case 'last_stand': g.fillStyle = '#ff5a5a'; g.font = '900 56px sans-serif'; g.textAlign = 'center'; g.fillText('不', 48, 66); break;
      case 'spd_up': boot(g); break;
      // 体術 (v0.12): a fist and the way it goes round
      case 'martial_root': swoosh(g, 48, 48, 36, -2.7, 0.2, '#9ff0d8'); swoosh(g, 48, 48, 36, 0.5, 3.3, '#5fc8b0'); centred(g, (q) => { q.translate(12, 12); q.scale(0.8, 0.8); fistGlyph(q, 1, false); }); break;
      case 'm_head': g.strokeStyle = '#ffd36b'; g.lineWidth = 6; g.lineCap = 'round'; for (const a of [-1.0, -0.5, 0, 0.5, 1.0]) { g.beginPath(); g.moveTo(66 + Math.cos(a) * 8, 40 + Math.sin(a) * 10); g.lineTo(66 + Math.cos(a) * 20, 40 + Math.sin(a) * 26); g.stroke(); } g.lineCap = 'butt'; headGlyph(g, 40, 50); break;
      case 'm_fist_r': fistGlyph(g, 1); break;
      case 'm_fist_l': fistGlyph(g, -1); break;
      case 'm_foot_r': case 'm_foot_l': g.save(); if (id === 'm_foot_l') { g.translate(96, 0); g.scale(-1, 1); } swoosh(g, 40, 62, 38, -2.2, -0.35, '#9ff0d8'); kickBoot(g, 50, 50, -1.0, 0.8); g.restore(); break;
      case 'aspd_up': bolt(g); break;
      case 'combo4': sword(30, 54, -0.4, 0.75); sword(48, 50, 0, 0.75); sword(66, 54, 0.4, 0.75); break;
      case 'dodge_up': g.globalAlpha = 0.35; boot(g, -14); g.globalAlpha = 0.65; boot(g, -7); g.globalAlpha = 1; boot(g, 0); break;
      case 'core': g.strokeStyle = '#ffe7a6'; g.lineWidth = 5; g.beginPath(); g.arc(48, 48, 32, 0, 7); g.stroke(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(48 + Math.cos(a) * 14, 48 + Math.sin(a) * 14); g.lineTo(48 + Math.cos(a) * 30, 48 + Math.sin(a) * 30); g.stroke(); } sword(48, 54, 0, 0.75); break;
      case 'cross': sword(48, 50, 0.75, 0.95); sword(48, 50, -0.75, 0.95); g.strokeStyle = '#ffb07a'; g.lineWidth = 4; g.beginPath(); g.arc(48, 48, 36, -0.3, 0.3); g.stroke(); break;
      case 'heavy': g.fillStyle = '#c0a080'; g.beginPath(); g.roundRect(28, 20, 40, 28, 6); g.fill(); g.strokeStyle = INK; g.stroke(); g.beginPath(); g.roundRect(44, 48, 8, 34, 3); g.fillStyle = '#8a5a3a'; g.fill(); g.stroke(); break;
      case 'breaker': sword(48, 40, 0, 0.9); g.strokeStyle = '#ffd36b'; g.lineWidth = 5; for (const dx of [-26, -12, 12, 26]) { g.beginPath(); g.moveTo(48 + dx * 0.4, 78); g.lineTo(48 + dx, 88); g.stroke(); } g.beginPath(); g.moveTo(14, 80); g.lineTo(82, 80); g.stroke(); break;
      case 'atk_up2': sword(40, 52, -0.2, 1.05); sword(58, 52, 0.2, 1.05); g.fillStyle = '#ff7a5a'; g.beginPath(); g.moveTo(48, 10); g.lineTo(56, 22); g.lineTo(40, 22); g.closePath(); g.fill(); break;
      case 'skyfall': g.strokeStyle = '#ffd36b'; g.lineWidth = 6; g.beginPath(); g.ellipse(48, 80, 36, 9, 0, 0, 7); g.stroke(); sword(48, 44, Math.PI, 1.05); g.strokeStyle = '#fff'; g.lineWidth = 3; for (const dx of [-18, 18]) { g.beginPath(); g.moveTo(48 + dx, 10); g.lineTo(48 + dx * 0.6, 34); g.stroke(); } break;
      case 'twin': sword(36, 52, -0.5, 0.85); sword(60, 52, 0.5, 0.85); g.strokeStyle = '#ffe06b'; g.lineWidth = 4; g.beginPath(); g.moveTo(16, 30); g.lineTo(80, 70); g.stroke(); break;
      case 'critdmg': g.strokeStyle = '#ff6a6a'; g.lineWidth = 5; g.beginPath(); g.arc(48, 48, 26, 0, 7); g.stroke(); g.beginPath(); g.arc(48, 48, 12, 0, 7); g.stroke(); g.beginPath(); g.moveTo(48, 10); g.lineTo(48, 86); g.moveTo(10, 48); g.lineTo(86, 48); g.stroke(); break;
      case 'iai': g.strokeStyle = '#bfe8ff'; g.lineWidth = 7; g.beginPath(); g.arc(48, 70, 46, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.fillStyle = '#e8f2ff'; g.beginPath(); g.moveTo(14, 66); g.quadraticCurveTo(48, 50, 84, 40); g.lineTo(82, 46); g.quadraticCurveTo(48, 58, 16, 72); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); break;
      case 'meteor': g.strokeStyle = '#9ff0ff'; g.lineWidth = 4; for (let k = 0; k < 6; k++) { const y = 18 + k * 12; g.beginPath(); g.moveTo(14 + (k % 2) * 8, y); g.lineTo(64, y + 2); g.stroke(); } g.fillStyle = '#ffffff'; g.beginPath(); g.arc(72, 48, 10, 0, 7); g.fill(); break;
      case 'dodge_crit': g.globalAlpha = 0.3; sword(30, 52, 0.3, 0.8); g.globalAlpha = 0.6; sword(42, 52, 0.3, 0.8); g.globalAlpha = 1; sword(56, 52, 0.3, 0.8); break;
      case 'flash': g.strokeStyle = '#7fd0ff'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(14, 30 + i * 18); g.lineTo(40, 30 + i * 18); g.stroke(); } sword(62, 48, Math.PI / 2, 1.1); break;
      case 'gale': g.strokeStyle = '#9ff0c8'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(14 + i * 9, 18 + i * 3); g.lineTo(66 + i * 4, 76 - i * 7); g.stroke(); } sword(72, 62, 0.6, 0.75); break;
      case 'shadow': g.fillStyle = '#6a4a9a'; g.beginPath(); g.ellipse(36, 50, 18, 30, 0, 0, 7); g.fill(); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(26, 50, 14, 26, 0, 0, 7); g.fill(); g.globalAlpha = 1; sword(62, 50, -0.5, 0.9); break;
      case 'bash': g.beginPath(); g.moveTo(40, 14); g.lineTo(68, 24); g.lineTo(64, 54); g.quadraticCurveTo(56, 74, 40, 82); g.quadraticCurveTo(24, 74, 16, 54); g.lineTo(12, 24); g.closePath(); g.fillStyle = '#7fc8ff'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); g.strokeStyle = '#ffd36b'; g.lineWidth = 4; for (const y of [30, 48, 66]) { g.beginPath(); g.moveTo(72, y); g.lineTo(88, y); g.stroke(); } break;
      case 'fortress': g.beginPath(); g.moveTo(48, 12); g.lineTo(80, 24); g.lineTo(76, 56); g.quadraticCurveTo(68, 78, 48, 86); g.quadraticCurveTo(28, 78, 20, 56); g.lineTo(16, 24); g.closePath(); g.fillStyle = '#5a8adf'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); g.strokeStyle = '#ffe7a6'; g.lineWidth = 4; g.beginPath(); g.arc(48, 48, 40, 0, 7); g.stroke(); sword(48, 50, 0, 0.6); break;
      case 'warcry': g.strokeStyle = '#ff9a6a'; g.lineWidth = 5; for (let r = 14; r < 44; r += 10) { g.beginPath(); g.arc(30, 48, r, -0.7, 0.7); g.stroke(); } g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(24, 48, 10, 0, 7); g.fill(); break;
      case 'pharma': g.beginPath(); g.moveTo(40, 14); g.lineTo(56, 14); g.lineTo(56, 30); g.lineTo(72, 56); g.quadraticCurveTo(76, 84, 48, 84); g.quadraticCurveTo(20, 84, 24, 56); g.lineTo(40, 30); g.closePath(); g.fillStyle = '#ff7a8a'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); shine(g, 38, 60, 5, 9, 0.3); break;
      case 'regen': heart(g, '#8fffb0'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(48, 40); g.lineTo(48, 64); g.moveTo(36, 52); g.lineTo(60, 52); g.stroke(); break;
      case 'leech': heart(g, '#c04a6a'); sword(64, 46, 0.7, 0.65); break;
      case 'valor': g.fillStyle = '#ff6a3a'; g.beginPath(); g.moveTo(48, 10); g.quadraticCurveTo(78, 40, 66, 70); g.quadraticCurveTo(48, 90, 30, 70); g.quadraticCurveTo(18, 40, 48, 10); g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = '#ffd36b'; g.beginPath(); g.ellipse(48, 62, 10, 16, 0, 0, 7); g.fill(); break;
      case 'wave': g.strokeStyle = '#7fd0ff'; g.lineWidth = 7; g.beginPath(); g.arc(30, 48, 36, -0.8, 0.8); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(46, 48, 30, -0.7, 0.7); g.stroke(); sword(20, 54, 0.9, 0.7); break;
      case 'mastery': sword(48, 52, 0, 1.05); g.strokeStyle = '#ffd36b'; g.lineWidth = 4; g.beginPath(); g.arc(48, 48, 36, 0, 7); g.stroke(); break;
      case 'nova': g.fillStyle = '#ffd36b'; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, r = k % 2 ? 18 : 40; g.lineTo(48 + Math.cos(a) * r, 52 + Math.sin(a) * r * 0.6); } g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.beginPath(); g.roundRect(44, 10, 8, 34, 3); g.fillStyle = '#8a8f9a'; g.fill(); g.stroke(); break;
      case 'cyclone': g.strokeStyle = '#9ff0c8'; g.lineWidth = 5; for (let r = 10; r < 40; r += 9) { g.beginPath(); g.arc(48, 48, r, r * 0.1, r * 0.1 + 4.2); g.stroke(); } g.save(); g.translate(48, 48); g.rotate(0.6); g.fillStyle = '#e8f2ff'; g.beginPath(); g.moveTo(0, -42); g.lineTo(6, -28); g.lineTo(-6, -28); g.closePath(); g.fill(); g.restore(); break;
      case 'ultimate': g.strokeStyle = '#ffe7a6'; g.lineWidth = 3; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(48 + Math.cos(a) * 20, 48 + Math.sin(a) * 20); g.lineTo(48 + Math.cos(a) * 44, 48 + Math.sin(a) * 44); g.stroke(); } sword(48, 52, 0, 1.15); break;
      default: sword(48, 50, 0, 1);
    }
  });
}
function heart(g, col) { g.beginPath(); g.moveTo(48, 80); g.bezierCurveTo(10, 56, 16, 18, 48, 34); g.bezierCurveTo(80, 18, 86, 56, 48, 80); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); shine(g, 34, 40, 6, 4, -0.5); }
function boot(g, dx = 0) { g.beginPath(); g.moveTo(34 + dx, 16); g.lineTo(56 + dx, 16); g.lineTo(56 + dx, 56); g.lineTo(80 + dx, 66); g.lineTo(80 + dx, 80); g.lineTo(30 + dx, 80); g.closePath(); g.fillStyle = '#b07a4a'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); }
function swoosh(g, x, y, r, a0, a1, col) { g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.lineCap = 'butt'; }
// (v0.13) a closed fist flying to the side (d = 1: right, -1: left), and a head bowed into its blow
function fistGlyph(g, d, lines = true) {
  g.save(); if (d < 0) { g.translate(96, 0); g.scale(-1, 1); } g.lineCap = 'round';
  if (lines) for (const [y, x0] of [[34, 12], [50, 6], [66, 14]]) { g.strokeStyle = '#9ff0d8'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y); g.lineTo(28, y); g.stroke(); } g.lineCap = 'butt';
  g.beginPath(); g.roundRect(32, 36, 18, 28, 5); g.fillStyle = '#5b4650'; g.strokeStyle = INK; g.lineWidth = 5; g.fill(); g.stroke();
  g.beginPath(); g.roundRect(46, 28, 28, 44, 10); g.fillStyle = '#f6d3b8'; g.fill(); g.stroke();
  for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(64, 28 + i * 11, 18, 11, 5); g.fillStyle = '#fbe0c8'; g.fill(); g.lineWidth = 3.5; g.stroke(); }
  g.beginPath(); g.roundRect(48, 48, 24, 11, 5.5); g.fillStyle = '#f0c6a6'; g.fill(); g.stroke(); g.restore();
}
function headGlyph(g, x, y) {
  g.save(); g.translate(x, y); g.rotate(0.5); g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 23, 27, 0, 0, 7); g.fillStyle = '#fbe0c8'; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-24, 4); g.quadraticCurveTo(-30, -30, 2, -32); g.quadraticCurveTo(28, -30, 24, -4); g.quadraticCurveTo(14, -12, 6, -13); g.quadraticCurveTo(-10, -12, -12, 6); g.closePath(); g.fillStyle = '#3a3446'; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-23, -10); g.quadraticCurveTo(2, -26, 24, -9); g.lineWidth = 7; g.strokeStyle = '#d8404a'; g.stroke(); g.restore();
}
function kickBoot(g, x, y, rot, s = 0.8) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.translate(-48, -48); boot(g); g.restore(); }
// stamina: a ring gauge, mostly full, with a gust of wind through it
function stamina(g) {
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 17; g.beginPath(); g.arc(48, 50, 30, -Math.PI * 0.5, Math.PI * 1.15); g.stroke();
  g.strokeStyle = '#c8e84a'; g.lineWidth = 9; g.beginPath(); g.arc(48, 50, 30, -Math.PI * 0.5, Math.PI * 1.15); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 11; for (const [y, w] of [[42, 26], [56, 18]]) { g.beginPath(); g.moveTo(48 - w / 2, y); g.lineTo(48 + w / 2, y); g.stroke(); }
  g.strokeStyle = '#f4ffd0'; g.lineWidth = 5; for (const [y, w] of [[42, 26], [56, 18]]) { g.beginPath(); g.moveTo(48 - w / 2, y); g.lineTo(48 + w / 2, y); g.stroke(); }
  g.lineCap = 'butt';
}
function bolt(g) { g.beginPath(); g.moveTo(56, 10); g.lineTo(24, 54); g.lineTo(46, 54); g.lineTo(38, 86); g.lineTo(74, 38); g.lineTo(52, 38); g.closePath(); g.fillStyle = '#ffe06b'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); }
export function statIcon(id) {
  return mk('stat:' + id, (g) => {
    if (id === 'str') id = 'atk'; else if (id === 'agi') id = 'aspd'; else if (id === 'vit') id = 'hp';
    if (id === 'dex') { g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.arc(48, 48, 28, 0, 7); g.stroke(); g.strokeStyle = '#ffd36b'; g.lineWidth = 6; g.beginPath(); g.arc(48, 48, 28, 0, 7); g.stroke(); for (const [x0, y0, x1, y1] of [[48, 8, 48, 30], [48, 66, 48, 88], [8, 48, 30, 48], [66, 48, 88, 48]]) { g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = '#fff2c0'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.beginPath(); g.arc(48, 48, 7, 0, 7); g.fillStyle = '#ff6a5a'; g.fill(); return; }
    if (id === 'luk') { g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = '#7fe08a'; for (const a of [0, 1, 2, 3]) { const ang = a * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(48 + Math.cos(ang) * 16, 44 + Math.sin(ang) * 16, 15, 0, 7); g.stroke(); g.fill(); } g.beginPath(); g.moveTo(48, 48); g.quadraticCurveTo(52, 72, 40, 88); g.lineWidth = 6; g.stroke(); return; }
    if (id === 'atk') { g.save(); g.translate(48, 50); g.rotate(-0.78); g.beginPath(); g.moveTo(-6, 6); g.lineTo(-6, -32); g.lineTo(0, -40); g.lineTo(6, -32); g.lineTo(6, 6); g.closePath(); g.fillStyle = '#e8f2ff'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); g.beginPath(); g.roundRect(-16, 6, 32, 7, 3); g.fillStyle = '#d9b24c'; g.stroke(); g.fill(); g.beginPath(); g.roundRect(-4, 13, 8, 18, 3); g.fillStyle = '#6a4a3a'; g.stroke(); g.fill(); g.restore(); }
    else if (id === 'aspd') bolt(g); else if (id === 'mspd') boot(g); else if (id === 'sta') stamina(g); else heart(g, '#ff6a7a');
  });
}
// market food (v2.9): a plate with the dish on it
export function mealIcon(id, col = '#e8b45a') {
  return mk('meal:' + id, (g) => {
    g.beginPath(); g.ellipse(48, 70, 38, 14, 0, 0, 7); fs(g, '#f4f0e6'); g.beginPath(); g.ellipse(48, 68, 26, 8, 0, 0, 7); g.fillStyle = '#e2dccc'; g.fill();
    switch (id) {
      case 'bread': g.beginPath(); g.ellipse(48, 52, 28, 18, 0, Math.PI, 0); g.lineTo(76, 62); g.lineTo(20, 62); g.closePath(); fs(g, col); g.strokeStyle = shadeOf(col, 0.35); g.lineWidth = 4; for (const x of [36, 48, 60]) { g.beginPath(); g.moveTo(x - 4, 42); g.lineTo(x + 4, 52); g.stroke(); } shine(g, 38, 42, 6, 3, -0.3); break;
      case 'soup': case 'stew': g.beginPath(); g.moveTo(18, 44); g.lineTo(78, 44); g.quadraticCurveTo(76, 72, 48, 72); g.quadraticCurveTo(20, 72, 18, 44); fs(g, id === 'stew' ? '#8a5a3a' : '#e8e2d0'); g.beginPath(); g.ellipse(48, 44, 30, 7, 0, 0, 7); fs(g, col, 4); for (const [x, y, c] of [[38, 43, '#f0c050'], [54, 45, '#7ac050'], [47, 41, '#e8704a']]) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fillStyle = c; g.fill(); } g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; for (const x of [40, 52]) { g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x + 5, 26, x, 20); g.stroke(); } break;
      case 'tart': g.beginPath(); g.moveTo(22, 62); g.lineTo(74, 62); g.lineTo(48, 30); g.closePath(); fs(g, '#e8c890'); g.beginPath(); g.moveTo(30, 56); g.lineTo(66, 56); g.lineTo(48, 36); g.closePath(); g.fillStyle = col; g.fill(); for (const [x, y] of [[44, 50], [52, 50], [48, 42]]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); fs(g, '#c8304a', 2); } break;
      case 'skewer': g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(14, 70); g.lineTo(82, 30); g.stroke(); g.strokeStyle = '#c8a070'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 70); g.lineTo(82, 30); g.stroke(); for (const [x, y, c] of [[30, 61, col], [46, 52, '#7ac050'], [62, 42, col]]) { g.beginPath(); g.roundRect(x - 8, y - 8, 16, 16, 4); fs(g, c, 4); } break;
      case 'fish': g.beginPath(); g.ellipse(44, 56, 24, 11, -0.1, 0, 7); fs(g, col); g.beginPath(); g.moveTo(66, 54); g.lineTo(82, 44); g.lineTo(80, 66); g.closePath(); fs(g, shadeOf(col, 0.15), 4); g.beginPath(); g.arc(30, 54, 2.6, 0, 7); g.fillStyle = INK; g.fill(); g.strokeStyle = '#5a9a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 46); g.lineTo(50, 40); g.moveTo(48, 47); g.lineTo(58, 42); g.stroke(); shine(g, 40, 50, 6, 2.5, -0.1); break;
      default: g.beginPath(); g.arc(48, 52, 18, 0, 7); fs(g, col);
    }
  });
}
