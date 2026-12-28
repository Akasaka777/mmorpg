// The wild herd of 荒角の牧草地 (floor 2, v0.15): every couple of minutes, out in the open, the ground begins to rumble and a herd of
// raging bulls thunders across the way ahead. Fences and stone walls do not stop them: they leap over. Whoever stands in their lane is
// trampled, the monsters no less than the player, so one can lead a foe into it. The lane shows on the ground beforehand.
// The same run serves the bell of ホーン・キーパー (a single bull) and タウルガン, whose herd crosses his arena.
import * as THREE from 'three';
import { Actor } from './actor.js';
import { getType } from '../data/cast.js';
import { clamp, rand } from '../core/util.js';

const SPEED = 13.5, V = (x, y, z) => new THREE.Vector3(x, y, z);

// the lane on the ground: a strip that follows the slopes, brightest where they will come from
const laneMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { t: { value: 0 }, a: { value: 0 } },
  vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float t, a; varying vec2 v; void main() { float e = abs(v.x - 0.5) * 2.0, edge = smoothstep(0.9, 0.97, e), chev = smoothstep(0.62, 0.7, fract((v.y - e * 1.6) * 0.16 - t * 0.9)), k = 0.16 + edge * 0.75 + chev * 0.3 * (1.0 - edge); float ends = smoothstep(0.0, 6.0, v.y); gl_FragColor = vec4(1.0, 0.27 + chev * 0.15, 0.2, k * a * ends); }' });
function lane(H, x, z, ux, uz, len, half) {
  const n = Math.ceil(len / 1.5), W = 4, pos = [], uv = [], id = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= W; j++) { const s = len * i / n, w = (j / W - 0.5) * 2 * half, px = x + ux * s + uz * w, pz = z + uz * s - ux * w; pos.push(px, H(px, pz) + 0.09, pz); uv.push(j / W, s); }
  for (let i = 0; i < n; i++) for (let j = 0; j < W; j++) { const k = i * (W + 1) + j; id.push(k, k + 1, k + W + 1, k + 1, k + W + 2, k + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); const m = new THREE.Mesh(g, laneMat()); m.renderOrder = 4; m.frustumCulled = false; return m;
}

class Runner extends Actor {
  constructor(game, x, z, face, o) { super(game, getType(o.cast), { x, z, face, radius: 0.85, scale: o.scale * rand(0.94, 1.08), trail: false }); this.name = '暴れ牛'; this.lv = o.lv; this.runs = true; this.speedK = rand(0.92, 1.08); this.hits = new Map(); this.off = 0; }
  onParried() {}
}

// one run of n bulls along a lane: { x, z (its start), ang, len, half (width), n, dmg, warn (seconds), y, src, cast, walls: it ends at a wall }
export class Stampede {
  constructor(game, o) {
    this.game = game; this.o = { n: 8, half: 4.5, warn: 3.6, dmg: 40, lv: 10, cast: 'stomp_bull', scale: 1.15, ...o }; this.t = 0; this.done = false; this.bulls = []; this.ux = Math.sin(o.ang); this.uz = Math.cos(o.ang);
    const H = (x, z) => game.area.heightAt(x, z, o.y) + (game.area.paveAt ? game.area.paveAt(x, z, o.y) : 0); this.H = H;
    this.mesh = lane(H, o.x, o.z, this.ux, this.uz, o.len, this.o.half); game.world.add(this.mesh); this.rumble = 0;
  }
  release() { // they burst out of a cloud of dust at the head of the lane
    const g = this.game, O = this.o, n = O.n; this.out = true;
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 3), w = n === 1 ? 0 : ((i % 3) - 1) * O.half * 0.6 + rand(-0.5, 0.5), s = 1 - row * 3.4 + rand(-0.7, 0.7); const b = new Runner(g, O.x + this.ux * Math.max(0.5, s) + this.uz * w, O.z + this.uz * Math.max(0.5, s) - this.ux * w, O.ang, O); b.y = O.y ?? 0; b.w = w; b.wait = row * 0.26 + (s < 0.5 ? 0.05 : 0); b.anim.phase = rand(0, 1); this.bulls.push(b); g.fx.dust(V(b.x, this.H(b.x, b.z) + 0.4, b.z), 9); }
    g.audio.play('roar', { vol: 0.8, rate: 0.62 }); g.audio.play('slam', { vol: 0.6, rate: 0.8 });
  }
  near(p, pad = 0) { const dx = p.x - this.o.x, dz = p.z - this.o.z, s = dx * this.ux + dz * this.uz, w = Math.abs(dx * this.uz - dz * this.ux); return s > -pad && s < this.o.len + pad && w < this.o.half + pad; }
  update(dt) {
    const g = this.game, O = this.o, u = this.mesh.material.uniforms, p = g.player; this.t += dt; u.t.value += dt; u.a.value = this.out ? Math.max(0, 1 - (this.t - O.warn) / 1.6) : clamp(this.t * 2, 0, 1) * (0.8 + 0.2 * Math.sin(this.t * 9)); this.mesh.visible = u.a.value > 0.01;
    const k = clamp(1 - Math.hypot(p.x - (O.x + this.ux * O.len / 2), p.z - (O.z + this.uz * O.len / 2)) / 90, 0.15, 1); this.rumble -= dt;
    if (this.rumble <= 0 && (!this.out || this.bulls.length)) { this.rumble = this.out ? 0.16 : 0.34; const w = this.out ? 1 : clamp(this.t / O.warn, 0.25, 1); g.audio.play('slam', { vol: 0.34 * w * k * (O.n > 2 ? 1 : 0.6), rate: rand(0.5, 0.66) }); g.shake((O.n > 2 ? 0.1 : 0.05) * w * k); }
    if (!this.out) { if (this.t > O.warn * 0.55 && Math.random() < dt * 20) { const w = rand(-1, 1) * O.half; const x = O.x + this.uz * w, z = O.z - this.ux * w; g.fx.dust(V(x, this.H(x, z) + 0.3, z), 2); } if (this.t >= O.warn) this.release(); return !this.done; }
    for (const b of this.bulls) this.run(b, dt); for (const b of this.bulls.filter((q) => q.over)) { g.fx.dust(V(b.x, b.y + 0.5, b.z), 12); b.dispose(); } this.bulls = this.bulls.filter((q) => !q.over);
    if (!this.bulls.length && this.t > O.warn + 1.6) this.end(); return !this.done;
  }
  run(b, dt) {
    const g = this.game, O = this.o; if (b.wait > 0) { b.wait -= dt; b.puppet.u.uFade.value = 0.85; b.syncPuppet(dt, { speed: 9 }); return; }
    const x0 = b.x, z0 = b.z, sp = SPEED * b.speedK * dt, s0 = (b.x - O.x) * this.ux + (b.z - O.z) * this.uz, off = (b.x - O.x) * this.uz - (b.z - O.z) * this.ux, side = clamp((b.w + b.off - off) * 0.8, -0.7, 0.7);
    const l = Math.hypot(1, side), dx = (this.ux + this.uz * side) / l, dz = (this.uz - this.ux * side) / l; b.walkBy(dx * sp, dz * sp); b.turnTo(Math.atan2(dx, dz), 8, dt);
    if (!b.vault && Math.hypot(b.x - x0, b.z - z0) < sp * 0.6) { b.stuck = (b.stuck || 0) + dt; b.off += (b.side || (b.side = Math.random() < 0.5 ? -1 : 1)) * dt * 14; } else b.stuck = Math.max(0, (b.stuck || 0) - dt); // round a tree or a rock
    b.syncPuppet(dt, { speed: 9.5 }); b.puppet.u.uFade.value = clamp(1 - s0 / 3, 0, 0.8) + clamp((s0 - O.len + 7) / 7, 0, 0.9); if (Math.random() < dt * 16) g.fx.dust(V(b.x - this.ux * 0.8, b.y + 0.15, b.z - this.uz * 0.8), 2);
    if (s0 >= O.len || b.stuck > (O.walls ? 0.12 : 0.9)) { if (O.walls && b.stuck > 0.12) { g.audio.play('slam', { vol: 0.8 }); g.shake(0.3); } b.over = true; return; }
    for (const [q, t] of b.hits) if (t <= dt) b.hits.delete(q); else b.hits.set(q, t - dt);
    if (b.vault && b.vaultK > 0.2 && b.vaultK < 0.8) return; // (one can duck under it as it leaps)
    for (const q of [g.player, ...(g.party || [])]) { if (q.dead || b.hits.has(q) || Math.abs(q.y - b.y) > 2 || (q.lift || 0) > 1.3 || Math.hypot(q.x - b.x, q.z - b.z) > b.radius + q.radius + 0.15) continue; b.hits.set(q, 1.2); const w = Math.sign((q.x - b.x) * this.uz - (q.z - b.z) * this.ux) || 1; q.takeHit({ dmg: O.dmg, src: b, knock: 2.6, heavy: true, parryable: false, dir: [this.ux * 0.5 + this.uz * w, this.uz * 0.5 - this.ux * w], ail: { trip: 1.0 } }); }
    if (O.friendly) return;
    for (const e of g.enemies) { if (e.dead || e.gone || e.isBoss || e.friendly || e.duelist || b.hits.has(e) || (e.lift || 0) > 1 || Math.abs(e.y - b.y) > 2 || Math.hypot(e.x - b.x, e.z - b.z) > b.radius + e.radius) continue; b.hits.set(e, 1.5); const w = Math.sign((e.x - b.x) * this.uz - (e.z - b.z) * this.ux) || 1; e.moveBy(this.uz * w * 1.6 + this.ux * 0.6, -this.ux * w * 1.6 + this.uz * 0.6); const d = Math.min(Math.round(e.maxHp * 0.3), Math.max(0, Math.ceil(e.hp) - 1)); if (d > 0) e.trample(d); }
  }
  end() { if (this.done) return; this.done = true; for (const b of this.bulls) b.dispose(); this.bulls = []; this.game.world.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// when and where the herd of the open country runs
export class Herd {
  constructor(game) { this.game = game; this.wait = rand(55, 90); this.passed = 0; }
  // out in the wild, with nothing going on that it would spoil
  allowed() {
    const g = this.game, A = g.area, p = g.player; if (!p || p.dead || g.inTower || g.cutscene || g.duel || g.bossFight || (g.areaBosses || []).some((q) => q.fight) || g.stampedes.length) return false;
    return A.countryEdge(p.x, p.z) > 60 && !A.villageAt(p.x, p.z, 25) && !(A.lairs || []).some((l) => l.inside(p.x, p.z, 26)) && Math.hypot(p.x - A.tower[0], p.z - A.tower[1]) > 100 && !(g.inTownNow && g.inTownNow());
  }
  // a lane across the way ahead, on open ground
  plan() {
    const g = this.game, A = g.area, p = g.player, col = A.col, sp = Math.hypot(p.vx, p.vz), h = sp > 1 ? Math.atan2(p.vx, p.vz) : p.face, len = 104, clear = (x, z) => A.onIsland(x, z) && A.countryEdge(x, z) > 14 && !A.villageAt(x, z, 12) && !(A.lairs || []).some((l) => l.inside(x, z, 14)) && Math.hypot(x - A.tower[0], z - A.tower[1]) > 62 && !(A.exitAt && Math.hypot(x - A.exitAt[0], z - A.exitAt[1]) < 26);
    let best = null, bs = 1e9; for (let i = 0; i < 26; i++) {
      const a = h + (i % 2 ? 1 : -1) * (1.571 + rand(-0.5, 0.5)), on = 4 + sp * 1.6 + rand(-3, 3), c = [p.x + Math.sin(h) * on, p.z + Math.cos(h) * on], x = c[0] - Math.sin(a) * len * 0.52, z = c[1] - Math.cos(a) * len * 0.52; let bad = 0;
      for (let s = 0; s <= len && bad < 50; s += 4) { const qx = x + Math.sin(a) * s, qz = z + Math.cos(a) * s; if (!clear(qx, qz)) { bad = 1e9; break; } for (const w of [-3, 0, 3]) { const wx = qx + Math.cos(a) * w, wz = qz - Math.sin(a) * w; for (const o of col.query(wx, wz, 0.5)) if (!o.low && !o.off && col.covers(wx, wz, 0.4)) { bad++; break; } } if (Math.abs(A.heightAt(qx, qz) - A.heightAt(qx + Math.sin(a) * 3, qz + Math.cos(a) * 3)) > 2.2) bad += 4; }
      if (bad < bs) { bs = bad; best = { x, z, ang: a, len }; }
    } return bs < 12 ? best : null;
  }
  start(o = {}) {
    const g = this.game, L = o.x !== undefined ? o : this.plan(); if (!L) return null; const lv = Math.round((g.floorDef.lv[0] + g.floorDef.lv[1]) / 2), S = new Stampede(g, { ...L, lv, dmg: 34 + lv * 3, n: 8, warn: 4.4, ...o }); g.stampedes.push(S); this.passed++;
    const d = ((Math.atan2(S.o.x - g.player.x, -(S.o.z - g.player.z)) / (Math.PI / 4)) + 8.5) % 8 | 0; g.ui.toast(`地鳴りが近づいてくる……${['北', '北東', '東', '南東', '南', '南西', '西', '北西'][d]}から猛牛の群れだ！`, 'warn');
    if (!g.save.flags.herdSeen) { g.save.flags.herdSeen = true; g.msg('system', '荒角の牧草地では、猛牛の群れが定期的に大地を横切る。地面の赤い帯が群れの通り道だ。巻き込まれる前に離れよう。魔物も踏みつぶされるので、うまく誘い込めば味方になる。'); }
    return S;
  }
  update(dt) { this.wait -= dt; if (this.wait > 0 || !this.allowed()) return; this.wait = this.start() ? rand(100, 150) : 12; }
}
