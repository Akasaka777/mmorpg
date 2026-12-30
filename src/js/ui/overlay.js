// 2D canvas overlay for world-attached UI: enemy HP bars, damage numbers, NPC names/markers, speech bubbles.
// Everything is projected from world coordinates each frame, so it stays correct at any window size.
import * as THREE from 'three';
const v = new THREE.Vector3();
const POP_STYLE = {
  dmg: { col: '#ffffff', size: 22, stroke: '#2b1d29' }, crit: { col: '#ffd84a', size: 32, stroke: '#5a1a10' }, hurt: { col: '#ff6a5a', size: 24, stroke: '#2b0a10' },
  heal: { col: '#7fff9a', size: 24, stroke: '#0a2b14' }, guard: { col: '#9fd8ff', size: 20, stroke: '#0a1a2b' }, parry: { col: '#ffe9a0', size: 34, stroke: '#4a2a00' },
  dodge: { col: '#bfe8ff', size: 22, stroke: '#0a1a2b' }, break: { col: '#ffb347', size: 30, stroke: '#4a1a00' }, ally: { col: '#ffc0b0', size: 18, stroke: '#2b1d29' },
  art: { col: '#ffe2a8', size: 19, stroke: '#5a2410' }, bigart: { col: '#ffb27a', size: 34, stroke: '#4a0f10' }, // (v0.14: the name of what a beast is about to do)
};
export class Overlay {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.pops = []; this.words = new Map(); this.used = true; if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => this.words.clear()); // (a font that comes late)
    this.dpr = 1; this.resize(); window.addEventListener('resize', () => this.resize()); }
  resize() { if (this.words) this.words.clear(); this.used = true; this.dpr = Math.min(2, window.devicePixelRatio || 1); this.c.width = Math.round(innerWidth * this.dpr); this.c.height = Math.round(innerHeight * this.dpr); this.w = innerWidth; this.h = innerHeight; this.k = Math.min(this.w / 1280, this.h / 720); }
  pop(x, y, z, text, kind = 'dmg') { this.pops.push({ x: x + (Math.random() - 0.5) * 0.5, y, z: z + (Math.random() - 0.5) * 0.5, text, kind, t: 0, life: kind === 'bigart' ? 1.9 : kind === 'art' ? 1.35 : kind === 'parry' || kind === 'break' ? 1.1 : 0.85 }); if (this.pops.length > 60) this.pops.shift(); }
  project(cam, x, y, z) { v.set(x, y, z).project(cam); if (v.z > 1) return null; return [(v.x * 0.5 + 0.5) * this.w, (-v.y * 0.5 + 0.5) * this.h, v.z]; }
  // (v0.17.1: with nothing written on it, the layer is taken off the screen instead of being wiped and laid over the picture each time)
  clear() { const on = this.used; this.used = false; if (!on) { if (this.shown !== false) { this.shown = false; this.c.style.visibility = 'hidden'; } return; } this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.c.width, this.c.height); }
  use() { this.used = true; if (this.shown === false) { this.shown = true; this.c.style.visibility = 'visible'; } }
  // words with a dark edge, painted once and then only laid in place (a name stays the same for minutes). zoom: drawn that much larger or smaller
  word(t, x, y, px, weight, fill, edge, lw, zoom = 1) {
    const D = this.dpr, key = `${t}|${px}|${weight}|${fill}|${edge}|${lw}`; let c = this.words.get(key);
    if (!c) {
      if (this.words.size > 240) for (const k of [...this.words.keys()].slice(0, 120)) this.words.delete(k); if (!this.ruler) this.ruler = document.createElement('canvas').getContext('2d');
      const font = `${weight} ${px}px AGRound, sans-serif`; this.ruler.font = font; const w = Math.ceil(this.ruler.measureText(t).width + lw * 2 + 4), h = Math.ceil(px * 1.5 + lw * 2); c = document.createElement('canvas'); c.width = Math.ceil(w * D); c.height = Math.ceil(h * D);
      const g = c.getContext('2d'); g.scale(D, D); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = lw; g.strokeText(t, w / 2, h / 2); g.fillStyle = fill; g.fillText(t, w / 2, h / 2); c._w = w; c._h = h; this.words.set(key, c);
    }
    const w = c._w * zoom, h = c._h * zoom, X = zoom === 1 ? Math.round((x - w / 2) * D) / D : x - w / 2, Y = zoom === 1 ? Math.round((y - h / 2) * D) / D : y - h / 2; this.use(); this.g.drawImage(c, X, Y, c.width / D * zoom, c.height / D * zoom);
  }
  draw(game, dt) {
    const g = this.g; this.clear(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (!game || !game.running || !game.area) { this.pops.length = 0; return; }
    const cam = game.R.camera, k = this.k;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const p = game.player;
    // enemy bars
    if (!game.cutscene) for (const e of game.enemies) {
      if (e.dead || e.isBoss || e.state === 'dormant' || e.state === 'lurk' || e.gone) continue;
      const d = p ? Math.hypot(e.x - p.x, e.z - p.z) : 99; if (d > 32) continue;
      if (game.inTower && p && Math.abs(e.y - p.y) > 4) continue; // v3.0: not through the floors of the tower
      const show = e.hp < e.maxHp || !['idle', 'return'].includes(e.state) || e.elite;
      if (!show || game.hiddenFromCam(e)) continue; // v0.12: not through a wall
      const s = this.project(cam, e.x, e.y + e.height + 0.35 + Math.max(0, e.lift || 0), e.z); if (!s) continue;
      const y = s[1], w = (e.elite ? 86 : 54) * k; this.bar(s, e, dt, w, (e.elite ? 8 : 6) * k, e.elite ? '#ff8a3a' : '#ff4a5a');
      this.word(`Lv${e.lv} ${e.name}`, s[0], y - 9 * k, Math.round((e.elite ? 13 : 11) * k), 700, e.elite ? '#ffcf7a' : '#ffffff', 'rgba(20,14,26,0.9)', 3.5 * k);
      if (e.state === 'windup' && e.cur && e.cur.unblockable) this.word('！', s[0] + w / 2 + 12 * k, y, Math.round(20 * k), 900, '#ff2a6a', 'rgba(20,14,26,0.9)', 3.5 * k);
      if (e.alertT > 0) this.word('!', s[0], y - 28 * k, Math.round(26 * k), 900, '#ffdd44', 'rgba(20,14,26,0.9)', 3.5 * k);
    }
    // the trees that are awake (v0.18.1.1): once struck
    if (!game.cutscene && !game.inTower && game.area.walkers) for (const w of game.area.walkers.list) {
      if (w.hp >= w.maxHp) { w._shown = 1; continue; } if (!p || Math.hypot(w.x - p.x, w.z - p.z) > 32) continue;
      const s = this.project(cam, w.x, w.y + 3.1 * w.s, w.z); if (!s) continue; this.bar(s, w, dt, 70 * k, 6 * k, '#ff4a5a'); this.word('動き出す木', s[0], s[1] - 9 * k, Math.round(11 * k), 700, '#ffffff', 'rgba(20,14,26,0.9)', 3.5 * k);
    }
    // npcs / allies
    const pRoom = p && game.area.roomAt ? game.area.roomAt(p.x, p.z) : null;
    for (const n of [...game.npcs, ...game.allies, ...(game.party || []), ...Object.values(game.storyActors)]) {
      if (n.giant || n.hidden) continue;
      const d = p ? Math.hypot(n.x - p.x, n.z - p.z) : 99; if (d > 24) continue;
      if (pRoom) { // indoors: no names through the floor, the outer walls or the walls between rooms
        if (Math.abs(n.y - p.y) > 2.4 || game.area.roomAt(n.x, n.z) !== pRoom || !game.canSee(n.x, n.y, n.z)) continue;
      }
      const s = this.project(cam, n.x, n.y + n.height + 0.25, n.z); if (!s) continue;
      if (this.hudBlocked(s[0], s[1])) continue;
      if (n.name && !game.cutscene && n.role !== 'spectator') {
        this.word(n.name, s[0], s[1], Math.round(12 * k), 700, n.isCompanion ? '#8fffc0' : n.isPlayer ? '#9fe0ff' : n.role === 'guard' ? '#d0d6e0' : '#fff2b0', 'rgba(20,14,26,0.85)', 3.5 * k);
        const mark = game.ui.npcMarker(n);
        if (mark) this.word(mark, s[0], s[1] - 22 * k + Math.sin(game.time * 4) * 3 * k, Math.round(24 * k), 900, mark === '？' ? '#7fffb0' : '#ffd84a', 'rgba(20,14,26,0.85)', 4 * k);
      }
      if (n.bubble) this.bubble(g, s[0], s[1] - 30 * k, n.bubble, k);
    }
    // pop numbers
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const q = this.pops[i]; q.t += dt; if (q.t > q.life) { this.pops.splice(i, 1); continue; }
      const u = q.t / q.life;
      const s = this.project(cam, q.x, q.y + u * 0.9, q.z); if (!s) continue;
      const st = POP_STYLE[q.kind] || POP_STYLE.dmg;
      const sc = u < 0.15 ? 0.6 + (u / 0.15) * 0.7 : u < 0.3 ? 1.3 - (u - 0.15) / 0.15 * 0.3 : 1;
      g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      this.word(q.text, s[0], s[1], Math.round(st.size * k), 900, st.col, st.stroke, 5 * k, sc);
      g.globalAlpha = 1;
    }
  }
  // what is left of e, under its name: s: where on the screen, w x h: how large
  bar(s, e, dt, w, h, fill) {
    const g = this.g, k = this.k, x = s[0] - w / 2, y = s[1], r = Math.max(0, e.hp / e.maxHp); this.use(); g.fillStyle = 'rgba(20,14,26,0.8)'; g.beginPath(); g.roundRect(x - 2 * k, y - 2 * k, w + 4 * k, h + 4 * k, 4 * k); g.fill();
    g.fillStyle = '#4a1a24'; g.fillRect(x, y, w, h); e._shown = e._shown === undefined ? r : Math.max(r, e._shown - dt * 0.8); g.fillStyle = '#ffd0a0'; g.fillRect(x, y, w * e._shown, h); g.fillStyle = fill; g.fillRect(x, y, w * r, h);
  }
  // keep world labels out of the fixed HUD panels (minimap + quest column, player panel)
  hudBlocked(x, y) { const k = this.k; return (x > this.w - 290 * k && y < 380 * k) || (x < 370 * k && y < 150 * k); }
  bubble(g, x, y, text, k) {
    this.use();
    g.font = `700 ${Math.round(12 * k)}px AGRound, sans-serif`;
    const w = Math.min(260 * k, g.measureText(text).width + 20 * k), h = 24 * k;
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.strokeStyle = '#2b1d29'; g.lineWidth = 2.5 * k;
    g.beginPath(); g.roundRect(x - w / 2, y - h, w, h, 10 * k); g.moveTo(x - 6 * k, y); g.lineTo(x, y + 8 * k); g.lineTo(x + 6 * k, y); g.fill(); g.stroke();
    g.fillStyle = '#2b1d29'; g.fillText(text, x, y - h / 2, w - 12 * k);
  }
}
