// The ways of the beasts of 荒角の牧草地 and its labyrinth (floor 2, v0.15), on top of what beasts.js gives every beast:
// - sneak: the round beetles come from cover to cover, stand still while they are looked at, then close the ring from all sides
// - burrow: the mole swims through the ground as a running mound and bursts out from under its prey, claws first
// - the cage a bull is penned up in, until somebody comes near; the bat whose humming drives cattle mad (rouse); the keeper's bell
// - what a blow throws about: milk, gusts, feathers that hang in the air, a hooked chain, rubble (FX, by an attack's `fx`)
// - for タウルガン and ホーン・ザ・クラッシャー (boss.js): the axe that is hurled, the walls that are smashed
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOW, WHEN, WAYS_OF, alive, closeIn, planNext, strike, unhide } from './beasts.js';
import { clamp, wrapAngle, rand, TAU } from '../core/util.js';
import { toonMat, addOutline } from '../render/toon.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z), EARTH = '#8a6a48', rgb = (h) => new THREE.Color(h).toArray();
const { HIDE, STATES } = WAYS_OF;

// ------------------------------------------------------------------ coming from cover (the beetles)
export function sneak(e, dt, p, dP, seen, want) {
  const g = e.game, K = e.kind, sp = K.speed * e.speedMul, kin = alive(e.brood), n = Math.max(1, kin.length), i = Math.max(0, kin.indexOf(e)), L = kin[0] || e; e.look = 0;
  if (L.ringA === undefined || L === e) L.ringA = L.ringA === undefined ? Math.atan2(e.x - p.x, e.z - p.z) : L.ringA + dt * 0.22; // the ring turns slowly
  if (e.plan) return closeIn(e, dt, p, dP, seen, want);
  if (!seen) { e.turnTo(want, 8, dt); return sp; } // round the wall
  const a = L.ringA + i * TAU / n, r = dP > 8 ? dP * 0.72 : K.sneak, [tx, tz] = g.area.col.resolve(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, e.radius, e.y), d = Math.hypot(tx - e.x, tz - e.z);
  const watched = Math.abs(wrapAngle(p.angleTo(e) - p.face)) < 0.7 && dP > 6.5; // whoever is looked at from afar hardly stirs: the others go round meanwhile
  if (e.atkCd <= 0 && dP < 9 && !g.attackBusy(e)) { const q = planNext(e, p); if (q && dP <= q.range + e.radius + 3) { if (q.how) { strike(e, q, p); return 0; } e.plan = q; e.planT = 2.2; return 0; } }
  if (d < 0.45) { e.turnTo(e.angleTo(p), 9, dt); return 0; }
  e.turnTo(Math.atan2(tx - e.x, tz - e.z), 9, dt); e.look = clamp(wrapAngle(e.angleTo(p) - e.face), -1, 1); return sp * (watched ? 0.22 : dP > 8 ? 1.15 : 0.85);
}
// thrown on its back: legs in the air, its soft side open (what it is hit for goes through its armour)
export function flip(e, sec) {
  const g = e.game; if (e.dead) return; if (e.tele) { g.fx.removeTelegraph(e.tele); e.tele = null; } e.anim.stop(); e.cur = null; e.plan = null; e.leapTo = null; e.staggerT = sec; e.felled = true; e.state = 'stagger'; e.defBreakT = Math.max(e.defBreakT || 0, sec);
  g.popText(e, 'ひっくり返った！', 'break', 0.3); g.fx.dust(P3(e.x, e.y + 0.2, e.z), 10); g.audio.play('blip', { vol: 0.4, rate: 0.6 });
}

// ------------------------------------------------------------------ through the ground (the mole)
HOW.burrow = (e, a) => { e.state = 'dig'; e.wt = 0; e.digA = a; e.anim.play('q_dig', { windup: 0.9, active: 0.4, recover: 0.1 }); e.game.popText(e, a.name, 'art', 0.35); e.game.audio.play('rustle', { vol: 0.6, rate: 0.6 }); };
let _mound = null;
function moundMesh() {
  if (!_mound) { const P = [], M = new THREE.Matrix4(); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i / 15) * 0.62, s = 0.3 - r * 0.24 + 0.04 * Math.sin(i * 7); const q = new THREE.DodecahedronGeometry(s, 0); q.applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(i, i * 2, 0))); q.translate(Math.cos(a) * r, 0.16 - r * 0.18, Math.sin(a) * r * 1.25); const c = new THREE.Color([EARTH, '#9c7a54', '#76583a'][i % 3]), n = q.attributes.position.count, k = new Float32Array(n * 3); for (let j = 0; j < n; j++) c.toArray(k, j * 3); q.setAttribute('color', new THREE.BufferAttribute(k, 3)); P.push(q); } _mound = mergeGeometries(P); }
  const g = new THREE.Group(), m = new THREE.Mesh(_mound, toonMat({ vertexColors: true })); m.castShadow = m.receiveShadow = true; addOutline(m, 0.025, 0x4a3426); g.add(m); return g;
}
HIDE.mound = (e, dt, p, dP) => {
  const g = e.game, H = e.hide, a = H.a, clods = (n) => g.fx.burst(P3(e.x, e.y + 0.2, e.z), { n, color: EARTH, speed: 2.6, size: 0.2, frame: 7, gravity: 12, vy: 2.6, life: 0.5, alpha: true });
  if (!e.mound) { e.mound = moundMesh(); g.world.add(e.mound); } const M = e.mound; M.visible = true; H.r = (H.r || 0) - dt; H.w = (H.w || 0) + dt * 13;
  if (!H.up) { // on its way: it follows whoever it is after; nobody can touch it down there, but its mound shows
    e.turnTo(e.angleTo(p), 6, dt); const s = 5.6 * dt; [e.x, e.z] = g.area.col.resolve(e.x + e.dirX() * s, e.z + e.dirZ() * s, e.radius, e.y, 2); // (below the fences)
    if (H.r <= 0) { H.r = 0.09; clods(3); if ((H.k = (H.k || 0) + 1) % 3 === 0) g.audio.play('rustle', { vol: 0.35, rate: 0.55 }); }
    if (dP < 0.8 || H.t <= 0) { H.up = 0.6; H.tele = g.fx.telegraph({ kind: 'circle', r: a.reach + e.radius * 0.3, x: e.x, y: e.y, z: e.z, dur: H.up, color: 0xff3b3b }); g.audio.play('windup', { vol: 0.4, rate: 0.7 }); }
  } else { // right underneath: the ground swells
    H.up -= dt; if (H.r <= 0) { H.r = 0.05; clods(2); } M.scale.setScalar(1 + (0.6 - H.up) * 0.9);
    if (H.up <= 0) { g.fx.removeTelegraph(H.tele); M.scale.setScalar(1); clods(22); g.fx.dust(P3(e.x, e.y + 0.3, e.z), 14); g.audio.play('slam', { vol: 0.5, rate: 1.3 }); unhide(e); e.state = 'chase'; e.face = e.angleTo(p); e.startAttack({ ...a, how: null, name: null }); return; }
  }
  M.position.set(e.x, g.area.heightAt(e.x, e.z, e.y) + 0.02 + Math.sin(H.w) * 0.03, e.z); M.rotation.y = e.face;
};

// ------------------------------------------------------------------ the cage
const BOX = (w, h, d, x, y, z, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.deleteAttribute('uv'); return g; };
let _cage = null;
function cageGeo() { // [whole, broken]: a crate of beams and iron bars, open to the sky but for two beams; its gate is at the front (+z)
  if (_cage) return _cage; const W = 1.05, L = 1.75, H = 1.95, wood = ['#8a5f3c', '#7a5234', '#976a45'], iron = '#767e8a', A = [], B = [], both = (g, c) => { A.push(tint(g, c)); B.push(tint(g.clone(), c)); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) both(BOX(0.18, H, 0.18, sx * W, H / 2, sz * L), wood[0]); both(BOX(W * 2 + 0.3, 0.1, L * 2 + 0.3, 0, 0.05, 0), wood[1]);
  for (const sx of [-1, 1]) { for (const y of [0.45, 1.8]) both(BOX(0.12, 0.16, L * 2, sx * W, y, 0), wood[2]); for (let i = 0; i < 7; i++) both(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 7).translate(sx * W, 1.12, -L + 0.44 + i * 0.44), iron); }
  for (const y of [0.45, 1.8]) both(BOX(W * 2, 0.16, 0.12, 0, y, -L), wood[2]); for (let i = 0; i < 4; i++) both(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 7).translate(-0.63 + i * 0.42, 1.12, -L), iron); for (const z of [-0.6, 0.6]) A.push(tint(BOX(W * 2, 0.14, 0.14, 0, H - 0.06, z), wood[0]));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.9; both(BOX(0.03, 0.02, 0.5, Math.cos(a) * r, 0.12 + (i % 3) * 0.012, Math.sin(a) * r * 1.5, i * 1.7), ['#e2c069', '#cda54e'][i % 2]); } // straw
  for (const y of [0.5, 0.95, 1.4, 1.8]) A.push(tint(BOX(W * 2, 0.2, 0.1, 0, y, L), wood[y > 1 ? 2 : 1])); A.push(tint(BOX(0.14, 1.75, 0.08, -0.4, 1.1, L + 0.08, 0, 0.35), wood[0])); // the gate
  for (const [x, z, l, ry, rx, c] of [[-0.9, L + 0.7, 1.5, 0.5, 0, 1], [0.7, L + 1.0, 1.2, -0.9, 0, 2], [0.2, L + 0.45, 1.7, 1.4, 0, 0], [-0.3, L + 1.5, 0.8, 2.2, 0, 2], [1.3, L + 0.3, 1.0, 0.2, 0, 1], [0.9, L - 0.1, 1.1, 1.2, 0, 0]]) B.push(tint(BOX(l, 0.09, 0.2, x, 0.07 + (c ? 0 : 0.08), z, ry, rx), wood[c])); // its boards, flung about
  const m = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))); return (_cage = [m(A), m(B)]);
}
class Cage {
  constructor(g, x, y, z, face) {
    this.g = g; this.x = x; this.y = y; this.z = z; this.face = face; this.group = new THREE.Group(); const M = toonMat({ vertexColors: true });
    this.parts = cageGeo().map((geo) => { const m = new THREE.Mesh(geo, M); m.castShadow = m.receiveShadow = true; addOutline(m, 0.024, 0x3f2a1e); this.group.add(m); return m; }); this.group.position.set(x, y, z); this.group.rotation.y = face; this.mend();
  }
  mend() { this.up = true; this.parts[0].visible = true; this.parts[1].visible = false; this.group.rotation.z = 0; }
  shake(k) { this.group.rotation.z = Math.sin(this.g.time * 41) * 0.03 * k; }
  burst() {
    if (!this.up) return; this.up = false; this.parts[0].visible = false; this.parts[1].visible = true; this.group.rotation.z = 0; const g = this.g, f = P3(this.x + Math.sin(this.face) * 1.9, this.y + 1.0, this.z + Math.cos(this.face) * 1.9);
    for (const c of ['#8a5f3c', '#976a45', '#e2c069']) g.fx.burst(f, { n: 14, color: c, speed: 9, size: 0.3, frame: 7, gravity: 14, vy: 4, life: 0.9, alpha: true }); g.fx.dust(f, 20); g.audio.play('slam', { vol: 0.9, rate: 1.1 }); g.audio.play('hit_crit', { vol: 0.5, rate: 0.6 }); g.shake(0.3);
  }
}
// put a bull into its cage: at its post in the labyrinth, facing the way that is open longest (the cage stays there and is mended for the next one)
export function penUp(e) {
  const g = e.game, lab = g.area.lab; if (!lab) return; const K = Math.round(e.x) + ',' + Math.round(e.z) + ',' + Math.round(e.y); lab.cages = lab.cages || {}; let c = lab.cages[K];
  if (!c) { let best = 0, bd = -1; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, d = Math.min(...[-0.12, 0, 0.12].map((q) => g.area.col.raycast(e.x, e.y + 1, e.z, Math.sin(a + q), 0, Math.cos(a + q), 24))); if (d > bd + 0.4) { bd = d; best = a; } } c = lab.cages[K] = new Cage(g, e.x, e.y, e.z, best); lab.lv[lab.levelOf(e.y)].add(c.group); }
  c.mend(); e.cage = c; e.face = c.face; e.x = c.x; e.z = c.z; e.lair = true; e.state = 'lurk'; e.hide = { kind: 'cage', t: 1e9, wait: true };
}
HIDE.cage = (e, dt, p, dP) => { // it stamps about in there; somebody near, or a bat's humming, and it comes out through the gate
  const g = e.game, H = e.hide, c = e.cage, K = e.kind, near = p && !p.dead && dP < K.cage && Math.abs(p.y - e.y) < 3 && !g.cutscene && g.clearLine(e, p); e.x = c.x; e.z = c.z;
  H.r = (H.r ?? rand(1, 3)) - dt; if (H.r <= 0) { H.r = rand(2.2, 4.5); if (dP < 20) { e.anim.play('q_stomp', { windup: 0.5, active: 0.4, recover: 0.4 }); g.audio.play('slam', { vol: 0.2 * (1 - dP / 24), rate: 1.2 }); } }
  if (!H.go && (near || e.rageT > 0)) { H.go = 0.75; e.anim.play('q_howl', { windup: 0.3, active: 0.4, recover: 0.1 }); g.audio.play('roar', { vol: 0.5, rate: 1.25 }); g.popText(e, '！', 'break', 0.4); }
  if (H.go) { H.go -= dt; c.shake(1); e.turnTo(Math.abs(wrapAngle(e.angleTo(p) - c.face)) < 0.9 ? e.angleTo(p) : c.face, 6, dt); if (H.go <= 0) { const a = K.attacks.find((q) => q.out); e.lair = false; unhide(e); e.state = 'idle'; e.aggro(); e.startAttack({ ...a, cd: 0, windup: 0.42 }); } }
};
WHEN.caged = () => false; // (only on its way out)

// ------------------------------------------------------------------ driving cattle mad
WHEN.cattle = (e) => e.game.enemies.some((o) => o.kind.cattle && !o.dead && !(o.rageT > 0) && o.distTo(e) < 18 && Math.abs(o.y - e.y) < 3);
export function rouse(e, [r, sec]) {
  const g = e.game; g.audio.play('magic', { vol: 0.5, rate: 2.1 }); g.fx.ring(P3(e.x, e.y + 1.6, e.z), { color: '#ff8a5a', r0: 0.5, r1: 8, life: 0.6 }); g.fx.ring(P3(e.x, e.y + 1.6, e.z), { color: '#ffb08a', r0: 0.3, r1: 5, life: 0.8 });
  for (const o of g.enemies) if (o.kind.cattle && !o.dead && o.distTo(e) < r && Math.abs(o.y - e.y) < 3) { o.rageT = sec; o.speedMul = 1.32; o.windMul = o.recMul = 0.7; o.rageK = 1.22; g.popText(o, '激昂！', 'break', 0.5); g.audio.play('roar', { vol: 0.5, rate: 1.1 }); if (o.state === 'idle') o.aggro(); }
}
export function raging(e, dt) { // red steam about it while it lasts
  e.rageT -= dt; if (e.rageT <= 0) { e.speedMul = 1; e.windMul = e.recMul = 1; e.rageK = 1; return; }
  if (Math.random() < dt * 16) e.game.fx.add.spawn({ x: e.x + rand(-0.6, 0.6) * e.radius, y: e.y + rand(0.5, 1) * e.height, z: e.z + rand(-0.6, 0.6) * e.radius, vy: rand(1, 2.2), life: 0.6, size: 0.26, size1: 0.05, color: [1, 0.32, 0.2], frame: 0, drag: 1 });
}

// ------------------------------------------------------------------ the bell of the keeper
// the longest free way over the prey's place, for a bull to run: { x, z, ang, len }
export function laneAt(g, p, min = 14, max = 46) {
  let best = null; const ray = (a) => Math.min(...[-1.1, 0, 1.1].map((o) => g.area.col.raycast(p.x + Math.cos(a) * o, p.y + 1, p.z - Math.sin(a) * o, Math.sin(a), 0, Math.cos(a), max / 2)));
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI, f = ray(a), b = ray(a + Math.PI), len = f + b - 2.2; if (len > min && (!best || len > best.len)) best = Math.random() < 0.5 ? { x: p.x - Math.sin(a) * (b - 1.1), z: p.z - Math.cos(a) * (b - 1.1), ang: a, len } : { x: p.x + Math.sin(a) * (f - 1.1), z: p.z + Math.cos(a) * (f - 1.1), ang: a + Math.PI, len }; }
  return best;
}
WHEN.lane = (e, p) => !e.game.stampedes.length && !!laneAt(e.game, p, 12);
export function ringBell(e, p) {
  const g = e.game, L = laneAt(g, p, 10); for (let i = 0; i < 3; i++) later(g, i * 0.34, () => { g.audio.play('bell', { vol: 0.9, rate: 0.8 }); g.fx.ring(P3(e.x, e.y + e.height, e.z), { color: '#ffd98a', r0: 0.3, r1: 5, life: 0.6 }); });
  if (!L) return; g.addStampede({ ...L, y: p.y, half: 1.5, n: 1, warn: 1.9, lv: e.lv, dmg: e.atk * 1.5, cast: 'pen_bull', scale: 1.18, walls: true, friendly: true }); g.ui.toast('鐘の音に、暴れ牛が駆けてくる！', 'warn');
}

// ------------------------------------------------------------------ things that go on for a while: a hazard with its own step(dt) (false: it is over)
export const later = (g, sec, fn) => g.addHazard({ type: 'step', step(dt) { sec -= dt; if (sec > 0) return true; fn(); return false; } });

// ------------------------------------------------------------------ what a blow throws about (an attack's `fx`)
export const FX = {
  // milk from the shaken cans: a fan of white drops
  milk(e, a) {
    const g = e.game, h = (a.arc || 60) * Math.PI / 360; g.audio.play('rustle', { vol: 0.8, rate: 1.6 });
    for (let i = 0; i < 70; i++) { const s = e.face + rand(-h, h), v = rand(3, 11); g.fx.alpha.spawn({ x: e.x + e.dirX() * e.radius, y: e.y + 0.9, z: e.z + e.dirZ() * e.radius, vx: Math.sin(s) * v, vy: rand(1, 4.5), vz: Math.cos(s) * v, life: rand(0.45, 0.8), size: rand(0.1, 0.3), size1: 0.08, color: [1, 0.99, 0.94], frame: 0, gravity: 11, drag: 1.2, alpha: 0.95 }); }
    later(g, 0.3, () => { for (let i = 0; i < 7; i++) { const s = e.face + rand(-h, h), r = rand(1.2, a.reach + 0.4); g.fx.ring(P3(e.x + Math.sin(s) * r, e.y, e.z + Math.cos(s) * r), { color: '#fffaf0', r0: 0.1, r1: rand(0.4, 0.8), life: 0.5, y: 0.06, filled: true, alpha: 0.5 }); } });
  },
  // both wings throw the air forward
  gust(e, a) {
    const g = e.game, h = (a.arc || 60) * Math.PI / 360; g.audio.play('whiff', { vol: 0.9, rate: 0.55 }); g.audio.play('dash', { vol: 0.5, rate: 0.7 });
    for (let i = 0; i < 46; i++) { const s = e.face + rand(-h, h), v = rand(9, 17), y = e.y + rand(0.3, 1.9); g.fx.alpha.spawn({ x: e.x + Math.sin(s) * 0.6, y, z: e.z + Math.cos(s) * 0.6, vx: Math.sin(s) * v, vy: rand(-0.3, 0.6), vz: Math.cos(s) * v, life: rand(0.28, 0.5), size: rand(0.35, 0.6), size1: 1.1, color: [0.95, 0.98, 1], frame: 6, drag: 1.5, alpha: 0.4 }); if (i % 4 === 0) feather(g, e.x + Math.sin(s), y, e.z + Math.cos(s), Math.sin(s) * v * 0.6, Math.cos(s) * v * 0.6); }
  },
  // feathers everywhere: they hang in the air for a while, and whoever stands among them finds no aim
  feathers(e, a) {
    const g = e.game, r = a.reach, x = e.x, z = e.z, y = e.y; g.audio.play('rustle', { vol: 0.8, rate: 1.3 }); for (let i = 0; i < 60; i++) { const s = rand(0, TAU), v = rand(2, 7); feather(g, x, y + rand(0.8, 2), z, Math.sin(s) * v, Math.cos(s) * v); }
    let t = 0, k = 0; g.addHazard({ type: 'step', step(dt) { t += dt; k -= dt; if (Math.random() < dt * 26) { const s = rand(0, TAU), q = Math.sqrt(Math.random()) * r; feather(g, x + Math.sin(s) * q, y + rand(1.6, 3), z + Math.cos(s) * q, 0, 0); } const p = g.player; if (k <= 0) { k = 0.5; if (!p.dead && Math.abs(p.y - y) < 3 && Math.hypot(p.x - x, p.z - z) < r) p.dazzle(1.6); } return t < 4.2; } });
  },
  // the hooked chain shoots out along the ground and comes back
  chain(e, a) {
    const g = e.game, face = e.face, m = chainMesh(a.beam), dx = Math.sin(face), dz = Math.cos(face); g.world.add(m); let t = 0; const T = 0.62, x = e.x + dx * e.radius, z = e.z + dz * e.radius; g.audio.play('throw', { vol: 0.7, rate: 0.7 }); g.audio.play('equip', { vol: 0.6, rate: 1.3 }); m.rotation.y = face; m.position.set(x, g.area.heightAt(x, z, e.y) + 0.28, z);
    g.addHazard({ type: 'step', step(dt) { t += dt; const u = t / T, k = u < 0.3 ? u / 0.3 : Math.max(0, 1 - (u - 0.3) / 0.7); m.scale.z = Math.max(0.02, 1 - Math.pow(1 - k, 2)); if (Math.random() < 0.5) g.fx.dust(P3(x + dx * a.beam * k, m.position.y, z + dz * a.beam * k), 1); if (u < 1) return true; g.world.remove(m); return false; } });
  },
};
const feather = (g, x, y, z, vx, vz) => g.fx.alpha.spawn({ x, y, z, vx, vy: rand(0.2, 2), vz, life: rand(1.2, 2.4), size: rand(0.2, 0.34), size1: 0.24, color: rgb(['#fff8ec', '#e8d8bc', '#c8a884'][(Math.random() * 3) | 0]), frame: 3, gravity: 1.3, drag: 2.6, vr: rand(-4, 4), alpha: 1 });
let _chain = null;
function chainMesh(len) {
  if (!_chain) { const P = [], n = 26; for (let i = 0; i < n; i++) { const g = new THREE.TorusGeometry(0.1, 0.028, 5, 10); g.scale(0.72, 1.5, 1); g.rotateX(Math.PI / 2); if (i % 2) g.rotateZ(Math.PI / 2); P.push(g.translate(0, 0, (i + 0.5) / n)); } const h = new THREE.TorusGeometry(0.2, 0.045, 6, 14, Math.PI * 1.3); h.rotateX(Math.PI / 2); P.push(h.translate(0.05, 0, 1)); _chain = mergeGeometries(P.map((g) => { const q = g.toNonIndexed(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const c = Math.min(1, (Math.floor(p.getZ(i) * n) + 0.5) / n); p.setZ(i, c + (p.getZ(i) - c) / 1); } return q; })); }
  const g = new THREE.Group(), m = new THREE.Mesh(_chain, toonMat({ color: 0x99a1ae })); m.scale.z = len; m.castShadow = true; g.add(m); return g;
}

// ------------------------------------------------------------------ 柵砕き: round to the far side of a wall that stands between it and its prey, then `go`
export function wallRun(e, p, go) {
  const W = e.walls, col = e.game.area.col; if (!W) return false; let best = null;
  for (const w of W.list) {
    if (!w.up) continue; const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, sp = Math.sign(dx * w.nx + dz * w.nz) || 1, sb = Math.sign((e.x - w.x) * w.nx + (e.z - w.z) * w.nz) || 1;
    if (Math.abs(ux * w.nx + uz * w.nz) < 0.5 || d < 2.5 || d > 24) continue; const r = e.radius + 4.6, at = [w.x - ux * r, w.z - uz * r], B = e.bounds; if (col.covers(at[0], at[1], e.radius * 0.9) || (B && Math.hypot(at[0] - B.x, at[1] - B.z) > B.r - e.radius - 1)) continue;
    const via = []; if (sb === sp) { const tx = w.nz, tz = -w.nx, s = Math.sign((e.x - w.x) * tx + (e.z - w.z) * tz) || 1, k = w.hx + e.radius + 1.1, m = e.radius + 0.8; for (const q of [sp, -sp]) via.push([w.x + tx * s * k + w.nx * q * m, w.z + tz * s * k + w.nz * q * m]); }
    let len = 0, x = e.x, z = e.z; for (const q of [...via, at]) { len += Math.hypot(q[0] - x, q[1] - z); [x, z] = q; } const cost = len + Math.abs(d - 7) * 0.5; if (!best || cost < best.cost) best = { cost, len, pts: [...via, at] };
  }
  if (!best) return false; const k = 2.1; e.state = 'slip'; e.slip = { to: best.pts.shift(), via: best.pts, t: best.len / (e.kind.speed * k) + 0.9, k, go: () => { e.face = e.angleTo(p); go(); } }; e.game.audio.play('roar', { vol: 0.5, rate: 0.9 }); return true;
}
// ------------------------------------------------------------------ rubble: `n` stones thrown in a fan of `arc` degrees from (x, y, z) towards ang
export function rubbleFan(e, make, o) {
  const g = e.game, h = o.arc * Math.PI / 360; for (let i = 0; i < o.n; i++) { const u = o.n > 1 ? i / (o.n - 1) * 2 - 1 : 0, ang = o.ang + u * h + rand(-0.04, 0.04); g.addProjectile(make({ kind: 'rock', x: o.x + Math.sin(ang) * 0.8, y: o.y + 1.1, z: o.z + Math.cos(ang) * 0.8, ang, speed: rand(11, 15), size: rand(0.75, 1.25), dmg: o.dmg, owner: e, life: 2.2 })); }
  const c = P3(o.x, o.y + 0.8, o.z); for (const k of ['#b9b0a2', '#a89f94', '#8f8a80']) g.fx.burst(c, { n: 16, color: k, speed: 10, size: 0.4, frame: 7, gravity: 14, vy: 5, life: 0.9, alpha: true }); g.fx.dust(c, 34); g.audio.play('slam', { vol: 1, rate: 0.8 }); g.shake(0.6);
}

// ------------------------------------------------------------------ the great axe of タウルガン in flight: it whirls along the ground, cuts through
// everybody in its way and stays in the wall or the floor until he calls it back
let _axe = null;
function axeGeo() { const P = [new THREE.CylinderGeometry(0.05, 0.06, 2.3, 8)], S = new THREE.Shape(); S.moveTo(0.05, 0.3); S.quadraticCurveTo(0.45, 0.35, 0.78, 0.66); S.quadraticCurveTo(0.98, 0, 0.78, -0.66); S.quadraticCurveTo(0.45, -0.35, 0.05, -0.3); for (const s of [0, Math.PI]) { const g = new THREE.ExtrudeGeometry(S, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -0.035); g.rotateY(s); P.push(g.translate(0, 0.75, 0)); } const top = new THREE.ConeGeometry(0.1, 0.4, 7); P.push(top.translate(0, 1.4, 0)); return mergeGeometries(P.map((g, i) => tint((g.index ? g.toNonIndexed() : g), i === 0 ? '#4e362a' : i === 3 ? '#c79a3e' : '#a4acb8'))); }
export class FlyingAxe {
  constructor(boss, ang, dmg) {
    const g = boss.game; this.b = boss; this.g = g; this.x = boss.x + Math.sin(ang) * boss.radius; this.z = boss.z + Math.cos(ang) * boss.radius; this.y = boss.y; this.ux = Math.sin(ang); this.uz = Math.cos(ang); this.dmg = dmg; this.t = 0; this.fly = true; this.hit = new Set();
    this.mesh = new THREE.Group(); const m = new THREE.Mesh(_axe || (_axe = axeGeo()), toonMat({ vertexColors: true })); m.castShadow = true; addOutline(m, 0.03, 0x2a2430); m.rotation.x = Math.PI / 2; this.mesh.add(m); this.mesh.scale.setScalar(boss.scale * 0.62); g.world.add(this.mesh); this.m = m; g.audio.play('throw', { vol: 1, rate: 0.55 });
    g.addHazard({ type: 'step', step: (dt) => this.step(dt), end: () => g.world.remove(this.mesh) });
  }
  step(dt) {
    const g = this.g, S = 21; this.t += dt; if (this.gone || this.b.dead || this.b.remove) { g.fx.deathMotes(P3(this.x, this.y + 1, this.z), '#ffd98a', 24, 1.3); g.world.remove(this.mesh); return false; }
    if (this.fly) {
      const n = Math.ceil(S * dt / 0.4); for (let i = 0; i < n && this.fly; i++) { const x = this.x + this.ux * S * dt / n, z = this.z + this.uz * S * dt / n, [rx, rz] = g.area.col.resolve(x, z, 0.5, this.y); if (Math.hypot(rx - x, rz - z) > 0.05 || this.t > 2.2) this.stick(); else { this.x = x; this.z = z; } }
      this.m.rotation.z -= dt * 24; for (const p of [g.player, ...(g.party || [])]) if (p && !p.dead && !this.hit.has(p) && Math.abs(p.y - this.y) < 2.5 && Math.hypot(p.x - this.x, p.z - this.z) < 1.35 + p.radius) { this.hit.add(p); p.takeHit({ dmg: this.dmg, src: this.b, knock: 2.2, heavy: true, dir: [this.ux, this.uz] }); }
      if (Math.random() < 0.7) g.fx.add.spawn({ x: this.x, y: this.y + 1.1, z: this.z, vy: 0.4, life: 0.3, size: 1.1, size1: 0.2, color: [1, 0.8, 0.5], frame: 0, alpha: 0.5 });
      this.sw = (this.sw || 0) - dt; if (this.sw <= 0) { this.sw = 0.2; g.audio.play('swing_heavy', { vol: 0.4, rate: 0.8 }); }
    }
    this.mesh.position.set(this.x, this.y + (this.fly ? 1.15 : 1.0), this.z); return true;
  }
  stick() { const g = this.g; this.fly = false; this.m.rotation.set(0.35, 0, Math.PI - 0.25); this.mesh.rotation.y = Math.atan2(this.ux, this.uz); g.fx.dust(P3(this.x, this.y + 0.6, this.z), 16); g.audio.play('slam', { vol: 0.8, rate: 1.2 }); g.shake(0.2); }
  recall() { this.gone = true; }
}
