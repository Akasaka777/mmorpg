// Vector UI icons (items, equipment, skills, stats) rendered to data URLs, same ink/flat style as the characters.
import { shadeOf, lightOf } from '../core/util.js';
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
  return mk('gear:' + it.slot + (it.wtype || '') + it.rarity, (g) => {
    const rc = RCOL[it.rarity || 0];
    const glow = g.createRadialGradient(48, 48, 6, 48, 48, 46); glow.addColorStop(0, rc + '88'); glow.addColorStop(1, rc + '00'); g.fillStyle = glow; g.fillRect(0, 0, 96, 96);
    if (it.slot === 'weapon') {
      g.save(); g.translate(48, 50); g.rotate(-0.78);
      const L = it.wtype === 'great' ? 64 : it.wtype === 'rapier' ? 66 : 60, W = it.wtype === 'great' ? 9 : it.wtype === 'rapier' ? 3.5 : 6;
      g.beginPath(); if (it.wtype === 'katana') { g.moveTo(-4, -8); g.quadraticCurveTo(10, -30, 2, -L + 4); g.lineTo(-4, -8); } else { g.moveTo(-W, -8); g.lineTo(-W, -L + 10); g.lineTo(0, -L); g.lineTo(W, -L + 10); g.lineTo(W, -8); g.closePath(); } fs(g, lightOf(rc, 0.4), 4.5);
      g.beginPath(); g.roundRect(-16, -9, 32, 7, 3); fs(g, '#d9b24c', 4); g.beginPath(); g.roundRect(-3.5, -2, 7, 20, 2); fs(g, '#6a4a3a', 4); g.beginPath(); g.arc(0, 21, 5, 0, 7); fs(g, '#d9b24c', 4);
      g.restore();
    } else if (it.slot === 'armor') {
      g.beginPath(); g.moveTo(30, 18); g.lineTo(48, 26); g.lineTo(66, 18); g.lineTo(84, 32); g.lineTo(74, 48); g.lineTo(70, 44); g.lineTo(68, 82); g.lineTo(28, 82); g.lineTo(26, 44); g.lineTo(22, 48); g.lineTo(12, 32); g.closePath(); fs(g, rc);
      g.strokeStyle = shadeOf(rc, 0.35); g.lineWidth = 3; g.beginPath(); g.moveTo(48, 28); g.lineTo(48, 80); g.stroke();
    } else {
      g.beginPath(); g.arc(48, 56, 22, 0, 7); g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#e0b040'; g.stroke();
      g.beginPath(); g.moveTo(48, 18); g.lineTo(60, 32); g.lineTo(48, 44); g.lineTo(36, 32); g.closePath(); fs(g, rc, 4.5);
    }
  });
}
export function skillIcon(id) {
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
      case 'aspd_up': bolt(g); break;
      case 'combo4': sword(30, 54, -0.4, 0.75); sword(48, 50, 0, 0.75); sword(66, 54, 0.4, 0.75); break;
      case 'dodge_up': g.globalAlpha = 0.35; boot(g, -14); g.globalAlpha = 0.65; boot(g, -7); g.globalAlpha = 1; boot(g, 0); break;
      default: sword(48, 50, 0, 1);
    }
  });
}
function heart(g, col) { g.beginPath(); g.moveTo(48, 80); g.bezierCurveTo(10, 56, 16, 18, 48, 34); g.bezierCurveTo(80, 18, 86, 56, 48, 80); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); shine(g, 34, 40, 6, 4, -0.5); }
function boot(g, dx = 0) { g.beginPath(); g.moveTo(34 + dx, 16); g.lineTo(56 + dx, 16); g.lineTo(56 + dx, 56); g.lineTo(80 + dx, 66); g.lineTo(80 + dx, 80); g.lineTo(30 + dx, 80); g.closePath(); g.fillStyle = '#b07a4a'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); }
function bolt(g) { g.beginPath(); g.moveTo(56, 10); g.lineTo(24, 54); g.lineTo(46, 54); g.lineTo(38, 86); g.lineTo(74, 38); g.lineTo(52, 38); g.closePath(); g.fillStyle = '#ffe06b'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); }
export function statIcon(id) {
  return mk('stat:' + id, (g) => {
    if (id === 'atk') { g.save(); g.translate(48, 50); g.rotate(-0.78); g.beginPath(); g.moveTo(-6, 6); g.lineTo(-6, -32); g.lineTo(0, -40); g.lineTo(6, -32); g.lineTo(6, 6); g.closePath(); g.fillStyle = '#e8f2ff'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fill(); g.beginPath(); g.roundRect(-16, 6, 32, 7, 3); g.fillStyle = '#d9b24c'; g.stroke(); g.fill(); g.beginPath(); g.roundRect(-4, 13, 8, 18, 3); g.fillStyle = '#6a4a3a'; g.stroke(); g.fill(); g.restore(); }
    else if (id === 'aspd') bolt(g); else if (id === 'mspd') boot(g); else heart(g, '#ff6a7a');
  });
}
