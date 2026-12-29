// The ways of the folk of 樹王の森 and its labyrinth (floor 3, v0.18), on top of what beasts.js and pasture.js give:
// - trunks: a spider clings to one and drops on whoever passes below (bark); a squirrel runs up one and throws nuts (perch)
// - what lies in wait: the viper under a heap of leaves (litter), the snake that plays a root of the floor (root); both wind round a leg
// - shy: the pixie keeps behind its friends; casting is broken off by any blow
// - the slime that goes up to the ceiling, drips and comes down (ceiling), the pool of sap it leaves
// - what a blow brings about (FX): whips of vine that stay stretched out, a sweeping bough, roots out of the ground, seeds that sprout,
//   a ledge torn out of the floor, the warden's wall of year rings
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOW, WHEN, WAYS_OF, lie, unhide } from './beasts.js';
import { FX, later, flip } from './pasture.js';
import { tube, lock, cone } from '../model/shapes.js';
import { clamp, damp, wrapAngle, rand, TAU } from '../core/util.js';
import { toonMat, addOutline } from '../render/toon.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z), LEAFY = ['#8a6a34', '#b07a34', '#7f8a3a', '#96702c', '#c2913e'], CEIL = 9;
const { HIDE, STATES, LIE, WAIT } = WAYS_OF;
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); return g; };
const fuse = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g)));
let _mat = null; const vmat = () => _mat || (_mat = toonMat({ vertexColors: true, side: THREE.DoubleSide }));
const meshOf = (geo, ot = 0.02, ink = 0x3a2a1c) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, vmat()); m.castShadow = m.receiveShadow = true; g.add(m); if (ot) addOutline(m, ot, ink); return g; };
const foes = (e) => { const g = e.game; return [g.player, ...(g.party || [])].filter((p) => p && !p.dead); };
export const cache = {};

// ------------------------------------------------------------------ trunks
const UP = 2.6; // how high they hang: a leap and a blow reach them there
// the nearest trunk to climb: within `far` of the beast and between lo and hi of its prey
export function trunkFor(e, p, far, lo, hi) {
  const g = e.game, col = g.area.col; if (g.inTower || !col || !p) return null; let best = null, bd = far; for (const o of col.query(e.x, e.z, far)) { if (o.type !== 'c' || o.tag !== 'tree' || o.r < 0.4) continue; const d = Math.hypot(o.x - e.x, o.z - e.z), q = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd && q >= lo && q <= hi && !g.enemies.some((k) => k !== e && k.trunk === o && !k.dead)) { bd = d; best = o; } } return best;
}
WHEN.trunk = (e, p) => !!trunkFor(e, p, 11, 0, 8); WHEN.perch = (e, p) => !!trunkFor(e, p, 10, 3.2, 11);
// flat against the trunk o on the side that looks at (x, z), `up` metres above the ground
const hug = (e, o, a, up) => { const r = o.r * 0.66 + e.type.meta.hipY * e.scale * 0.8; e.x = o.x + Math.sin(a) * r; e.z = o.z + Math.cos(a) * r; e.lift = up; };
const beside = (e, o, p) => { const a = Math.atan2(p.x - o.x, p.z - o.z), r = o.r + e.radius + 0.1; return [o.x + Math.sin(a) * r, o.z + Math.cos(a) * r]; };
HOW.bark = (e, a, p) => { const o = trunkFor(e, p, 11, 0, 8); if (!o) return; e.state = 'slip'; e.slip = { to: beside(e, o, p), t: 3.4, hide: { kind: 'bark', t: 7, a, o } }; };
// a spider that is a piece of bark from the start; false: no tree near
WAIT.bark = (e) => { barkUp(e); };
export function barkUp(e) { const g = e.game, o = trunkFor(e, e, 14, 0, 14); if (!o) return false; const a = rand(0, TAU); e.lair = true; e.trunk = o; lie(e, { kind: 'bark', t: 1e9, wait: true, a: e.kind.attacks.find((q) => q.how === 'bark'), o, k: 1, face: g.player ? Math.atan2(g.player.x - o.x, g.player.z - o.z) : a }); e.lift = UP; return true; }
LIE.bark = (e, H) => { e.trunk = H.o; H.up = UP; H.face = H.face ?? Math.atan2(e.x - H.o.x, e.z - H.o.z); e.game.audio.play('rustle', { vol: 0.4, rate: 1.4 }); };
HIDE.bark = (e, dt, p, dP) => {
  const g = e.game, H = e.hide, o = H.o; H.k = Math.min(1, (H.k || 0) + dt / 0.7); const under = Math.hypot(p.x - o.x, p.z - o.z); e.pose = { cling: 1 };
  if (H.k >= 1 && under < 14) H.face += clamp(wrapAngle(Math.atan2(p.x - o.x, p.z - o.z) - H.face), -0.6 * dt, 0.6 * dt); // (it creeps round the trunk after whoever goes by)
  hug(e, o, H.face, H.k * H.up); e.face = H.face; if (H.wait && (e.brood || []).some((q) => q !== e && !q.dead && !q.hide && ['chase', 'windup', 'active'].includes(q.state))) { H.wait = false; H.t = rand(0.3, 1.6); } // (one has dropped: the others come after it)
  if (H.k < 1 || Math.abs(p.y - e.y) > 3 || p.dead || g.cutscene) return;
  if (under < 3.1 || (H.t <= 0 && dP < 6.5)) { const a = H.a, first = H.wait; unhide(e); e.trunk = null; g.fx.burst(P3(e.x, e.y + e.lift, e.z), { n: 12, color: '#a88a62', speed: 2.5, size: 0.16, frame: 7, gravity: 9, life: 0.6, alpha: true }); g.audio.play('rustle', { vol: 0.8, rate: 1.3 }); e.state = 'idle'; if (first) { e.lair = false; g.onAmbush(e); } e.aggro(); e.pose = { cling: 1 }; e.diving = true; e.startAttack({ ...a, how: null, dive: true, windup: 0.5 }); }
  else if (H.t <= 0) { unhide(e); e.lair = false; fallDown(e, 0, Math.sin(H.face) * 2.6, Math.cos(H.face) * 2.6); }
};
// off a trunk: a blow has shaken it loose (hurt: it lies on its back for a while) or it jumps
export function fallDown(e, hurt, vx = 0, vz = 0) { e.trunk = null; e.pose = null; e.state = 'tumble'; e.vy = hurt ? 0 : 3; e.tum = { hurt, vx, vz }; if (e.tele) { e.game.fx.removeTelegraph(e.tele); e.tele = null; } e.anim.stop(); e.cur = null; e.leapTo = null; }
STATES.tumble = (e, dt) => {
  const g = e.game, T = e.tum; e.vy -= 26 * dt; e.lift += e.vy * dt; if (T.vx || T.vz) e.moveBy(T.vx * dt, T.vz * dt); if (e.lift > 0) return 0; e.lift = 0; e.vy = 0; g.fx.dust(P3(e.x, e.y + 0.1, e.z), 8); g.audio.play('slam', { vol: 0.3, rate: 1.6 });
  if (T.hurt && e.kind.brood) flip(e, 2.4); else if (T.hurt) e.reel(1.6); else { e.state = 'reface'; e.wt = 0; e.landed = true; e.openT = e.kind.miss || 0.6; } return 0;
};
// 木の実投げ: up a trunk, one nut after the other, and down again
HOW.perch = (e, a, p) => { const o = trunkFor(e, p, 10, 3.2, 11); if (!o) return; e.state = 'slip'; e.slip = { to: beside(e, o, e), t: 3, k: 1.5, go: () => { if (Math.hypot(e.x - o.x, e.z - o.z) > o.r + 1.4) return; e.state = 'perch'; e.wt = 0; e.trunk = o; e.perA = a; e.shots = a.count; e.face = e.angleTo(o); } }; e.game.popText(e, a.name, 'art', 0.35); };
STATES.perch = (e, dt, p, dP, ok) => {
  const g = e.game, o = e.trunk, a = e.perA; e.wt += dt; const up = clamp(e.wt / 0.55, 0, 1), to = Math.atan2(p.x - o.x, p.z - o.z); if (e.seat === undefined || e.wt <= dt * 1.5) e.seat = Math.atan2(e.x - o.x, e.z - o.z);
  if (up < 1) { hug(e, o, e.seat, up * UP); e.face = e.seat + Math.PI; e.pose = { cling: -1 }; if (Math.random() < 0.3) g.fx.leaves(P3(e.x, e.y + e.lift, e.z), 1, 0.3); return 0; }
  e.seat += clamp(wrapAngle(to - e.seat), -3 * dt, 3 * dt); hug(e, o, e.seat, UP); e.face = e.seat; e.pose = { cling: 1 }; if (!ok || dP > 17) { fallDown(e, 0); return 0; }
  if (e.wt > 1.0 && e.shots > 0) { e.wt = 1.0 - a.every; e.shots--; const w = 0.24; e.anim.play('q_lob', { windup: w, active: 0.12, recover: 0.12 }); later(g, w, () => { if (e.dead || e.state !== 'perch') return; g.throwFrom(e, { kind: 'nut', at: p, y: e.y + e.lift + 0.1, speed: 13, dmg: a.dmg, lead: 0.12 }); g.audio.play('throw', { vol: 0.45, rate: 1.4 }); }); }
  else if (e.shots <= 0 && e.wt > 1.0 - a.every + 0.5) { fallDown(e, 0, Math.sin(e.seat) * 3.4, Math.cos(e.seat) * 3.4); e.atkCd = rand(1, 1.6); }
  return 0;
};

// ------------------------------------------------------------------ lying in wait on the ground
// a heap of fallen leaves; what lies beneath bursts out of it
function heapGeo() { if (cache.heap) return cache.heap; const L = [], R = (i, k) => { const n = Math.sin(i * 91.7 + k * 37.3) * 9973; return n - Math.floor(n); }; const d = new THREE.SphereGeometry(0.62, 16, 7, 0, TAU, 0, Math.PI * 0.5); d.scale(1, 0.4, 1); L.push(tint(d, '#7a5c2c')); for (let i = 0; i < 74; i++) { const a = i * 2.39996, r = 0.86 * Math.sqrt((i + 0.5) / 74), y = Math.max(0.02, 0.25 * Math.sqrt(Math.max(0, 1 - (r / 0.62) ** 2))) + 0.02, l = 0.13 + 0.07 * R(i, 1), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, l, l * 0.42, 0.035, 0, -l * 0.42, 0.035, 0, 0, 0, -l, -l * 0.42, 0.035, 0, l * 0.42, 0.035, 0], 3)); g.computeVertexNormals(); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((R(i, 2) - 0.5) * 1.1, R(i, 3) * 6.3, (R(i, 4) - 0.5) * 1.1))); g.translate(Math.cos(a) * r, y, Math.sin(a) * r); L.push(tint(g, LEAFY[i % 5])); } return (cache.heap = fuse(L)); }
WAIT.litter = (e) => { e.lair = true; lie(e, { kind: 'litter', t: 1e9, wait: true }); };
LIE.litter = (e) => { const g = e.game; e.hidden = true; if (!e.leaf) { e.leaf = meshOf(heapGeo(), 0); g.world.add(e.leaf); } e.leaf.visible = true; e.leaf.position.set(e.x, g.area.heightAt(e.x, e.z, e.y), e.z); };
HIDE.litter = (e, dt, p, dP) => {
  const g = e.game, H = e.hide; H.r = (H.r ?? rand(1, 3)) - dt; const s = Math.max(0, 1 - Math.abs((H.w = Math.max(0, (H.w || 0) - dt)) - 0.25) * 4); e.leaf.rotation.set(Math.sin(g.time * 31) * 0.05 * s, 0, Math.cos(g.time * 27) * 0.05 * s); e.leaf.scale.y = 1 + 0.16 * s;
  if (H.r <= 0) { H.r = rand(2, 4); if (dP < 18) { H.w = 0.5; g.audio.play('rustle', { vol: 0.4 * (1 - dP / 20), rate: 1.3 }); } } // now and then something stirs beneath
  if (dP < (e.kind.ambush || 3.2) && !p.dead && !g.cutscene && Math.abs(p.y - e.y) < 2 && g.clearLine(e, p)) { unhide(e); e.lair = false; g.fx.leaves(P3(e.x, e.y + 0.4, e.z), 26, 0.8); g.audio.play('rustle', { vol: 0.9 }); e.state = 'idle'; e.aggro(); g.onAmbush(e); e.face = e.angleTo(p); e.startAttack(e.kind.attacks.find((a) => a.out)); }
};
// 根に紛れる: a root among the roots of the floor, until a foot is set beside it
WAIT.root = (e) => { e.lair = true; lie(e, { kind: 'root', t: 1e9, wait: true, a: e.kind.attacks.find((q) => q.how === 'root') }); };
HOW.root = (e, a, p) => { const g = e.game, h = Math.atan2(p.vx || e.x - p.x, p.vz || e.z - p.z) + rand(-0.7, 0.7), r = rand(3.4, 4.6), to = g.area.col.resolve(p.x + Math.sin(h) * r, p.z + Math.cos(h) * r, 0.5, e.y); e.state = 'slip'; e.slip = { to, t: 2.6, k: 1.4, hide: { kind: 'root', t: 5.5, a } }; };
LIE.root = (e) => { e.pose = { still: 1 }; e.hold = [e.x, e.z]; e.game.audio.play('rustle', { vol: 0.35, rate: 0.7 }); };
HIDE.root = (e, dt, p, dP) => {
  const g = e.game, H = e.hide; e.pose = { still: 1 }; [e.x, e.z] = e.hold; H.lay = (H.lay || 0) + dt; if (H.lay < 0.35 || p.dead || g.cutscene) return;
  if (!H.wait && H.lay > 0.9 && dP > 1.6) { const s = 1.05 * dt, a = e.angleTo(p); e.turnTo(a, 1.6, dt); e.hold = g.area.col.resolve(e.x + Math.sin(a) * s, e.z + Math.cos(a) * s, e.radius * 0.6, e.y); if (Math.random() < dt * 5) g.fx.dust(P3(e.x, e.y + 0.05, e.z), 1); } // (and now that nobody is looking, that root lies a little nearer)
  if (dP < 2.1 && Math.abs(p.y - e.y) < 2) { const a = H.a, first = H.wait; unhide(e); e.lair = false; e.state = 'idle'; e.aggro(); if (first) g.onAmbush(e); e.face = e.angleTo(p); e.startAttack({ ...a, how: null }); }
  else if (H.t <= 0) { unhide(e); e.state = 'chase'; e.atkCd = 0.4; }
};
WAYS_OF.leave = (e, H) => { e.trunk = null; if (H.kind === 'bark' || H.kind === 'root') e.pose = null; };
// a leap that met nobody ends on its back
WAYS_OF.land = (e, a) => { if (a.tumble && !e.landed && !e.dead) flip(e, a.tumble); };
// wound round a leg: where the body has to be so that its coil goes round the prey (anim_wood.js: a circle of 0.27 m to its side)
WAYS_OF.coil = (e, p) => { const s = e.anim.side || 1, r = 0.27 * e.scale; e.face = e.gripFace ?? (e.gripFace = e.angleTo(p)); e.gripFace += 0.012; e.x = p.x + s * r * Math.cos(e.face); e.z = p.z - s * r * Math.sin(e.face); };

// ------------------------------------------------------------------ rooted to its place (the tree folk)
// it hardly stirs: it turns after whoever comes near, takes a step or two at most (kind.still: how far it goes from its place), and strikes
export function rooted(e, dt, p, dP, seen, want) {
  const K = e.kind, g = e.game; e.turnTo(seen ? e.angleTo(p) : want, 2.6, dt); if (dP > K.aggro * 1.9) { e.state = 'return'; return 0; }
  if (seen && e.atkCd <= 0 && !g.attackBusy(e)) { const a = e.chooseAttack(dP); if (a) { e.startAttack(a); return 0; } }
  const gx = e.x + Math.sin(want) * 0.5 - e.home[0], gz = e.z + Math.cos(want) * 0.5 - e.home[1]; return dP > e.radius + 2.4 && Math.hypot(gx, gz) < K.still && Math.abs(wrapAngle(want - e.face)) < 0.8 ? K.speed * e.speedMul : 0;
}
// ------------------------------------------------------------------ keeping behind the others (the pixie)
export function shy(e, dt, p, dP, seen, want) {
  const g = e.game, K = e.kind, sp = K.speed * e.speedMul; e.look = 0;
  if (!(e.palT > g.time)) { e.palT = g.time + 0.7; let b = null, bd = 13; for (const o of g.enemies) if (o !== e && !o.dead && !o.hide && o.kindId !== e.kindId && Math.abs(o.y - e.y) < 2 && o.distTo(e) < 15) { const d = o.distTo(p); if (d < bd) { bd = d; b = o; } } e.pal = b; }
  if (seen && e.atkCd <= 0 && dP < 12 && !g.attackBusy(e)) { const a = e.chooseAttack(dP); if (a) { e.startAttack(a); return 0; } }
  if (!seen && dP > 5) { e.turnTo(want, 7, dt); return sp; }
  const q = e.pal && !e.pal.dead ? e.pal : null, a = q ? Math.atan2(q.x - p.x, q.z - p.z) : Math.atan2(e.x - p.x, e.z - p.z), r = q ? Math.max(K.shy * 0.7, q.distTo(p) + q.radius + 1.3) : K.shy, [tx, tz] = g.area.col.resolve(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, e.radius, e.y), d = Math.hypot(tx - e.x, tz - e.z);
  if (d < 0.7) { e.turnTo(e.angleTo(p), 9, dt); return 0; } const w = Math.atan2(tx - e.x, tz - e.z); if (dP < K.shy * 0.6) { e.turnTo(w, 9, dt); return sp * 1.15; } // (too near: away at once)
  e.turnTo(w, 6, dt); e.look = clamp(wrapAngle(e.angleTo(p) - e.face), -1, 1); return sp * (d > 2.5 ? 1 : 0.55);
}
// a blow in the middle of a spell (or of the deer's rest) and it is over
export function breakOff(e) {
  const g = e.game, a = e.cur; if (!a || !a.cast || !['windup', 'active'].includes(e.state) || e.wt < 0.08) return false; if (e.tele) { g.fx.removeTelegraph(e.tele); e.tele = null; } e.anim.stop(); e.anim.hurt(1); e.cur = null; e.staggerT = 1.3; e.state = 'stagger'; e.felled = false; g.popText(e, a.mend ? '癒やしを止めた！' : '詠唱を止めた！', 'break', 0.4); g.audio.play('deny', { vol: 0.4, rate: 1.4 }); return true;
}
// 苔の癒やし: it stands and mends, a share of its health in all
export function mend(e, a) { const g = e.game; let k = 0; g.audio.play('heal', { vol: 0.5, rate: 0.9 }); g.addHazard({ type: 'step', step(dt) { if (e.dead || e.cur !== a || e.state !== 'active') return false; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * a.mend / a.active * dt); k -= dt; if (k <= 0) { k = 0.4; g.popText(e, '+' + Math.max(1, Math.round(e.maxHp * a.mend / a.active * 0.4)), 'heal', 0.2); g.fx.heal(P3(e.x, e.y + 0.4, e.z)); } if (Math.random() < dt * 14) g.fx.alpha.spawn({ x: e.x + rand(-0.6, 0.6), y: e.y + rand(0.4, 1.1), z: e.z + rand(-0.6, 0.6), vy: rand(0.3, 0.9), life: 0.9, size: 0.16, size1: 0.1, color: [0.55, 0.8, 0.35], frame: 3, drag: 0.5 }); return true; } }); }
WHEN.hurt = (e) => e.hp < e.maxHp * 0.7;

// ------------------------------------------------------------------ through the ceiling (the slime)
HOW.ceiling = (e, a) => { e.state = 'rise'; e.wt = 0; e.digA = a; e.anim.play('b_rise', { windup: 0.55, active: 0.9, recover: 0.2 }); e.game.popText(e, a.name, 'art', 0.35); };
STATES.rise = (e, dt) => { const g = e.game; e.wt += dt; if (e.wt < 0.55) return 0; if (!e.lift) { g.audio.play('dash', { vol: 0.4, rate: 0.7 }); g.fx.burst(P3(e.x, e.y + 0.1, e.z), { n: 14, color: '#f0a838', speed: 3, size: 0.2, frame: 0, gravity: 10, life: 0.5, alpha: true }); } e.lift = Math.min(CEIL - 0.6, e.lift + 15 * dt); if (e.lift >= CEIL - 0.6) { lie(e, { kind: 'ceiling', t: 2.5, a: e.digA }); } return 0; };
LIE.ceiling = (e) => { e.hidden = e.gone = true; e.lift = 0; e.game.audio.play('slam', { vol: 0.2, rate: 1.8 }); };
HIDE.ceiling = (e, dt, p) => {
  const g = e.game, H = e.hide, a = H.a; if (!H.at) { e.x = p.x; e.z = p.z; } // it slides along up there over whoever it is after; its resin drips
  if (Math.random() < dt * 20) g.fx.alpha.spawn({ x: e.x + rand(-0.9, 0.9), y: p.y + CEIL - 0.8, z: e.z + rand(-0.9, 0.9), vy: -2, life: 1.1, size: 0.17, size1: 0.12, color: [0.95, 0.64, 0.2], frame: 0, gravity: 10, drag: 0 });
  if (H.t < 0.95 && !H.at) { H.at = true; [e.x, e.z] = g.area.col.resolve(p.x + (p.vx || 0) * 0.3, p.z + (p.vz || 0) * 0.3, e.radius, p.y); e.y = p.y; H.tele = g.fx.telegraph({ kind: 'circle', r: a.reach, x: e.x, y: p.y, z: e.z, dur: 1.25, color: 0xff3b3b }); g.audio.play('windup', { vol: 0.4, rate: 1.2 }); }
  if (H.t <= 0) { const T = H.tele; H.tele = null; unhide(e); e.lift = CEIL - 0.9; e.vy = -6; e.state = 'splash'; e.digA = a; e.tele = T; e.anim.play('b_drop', { windup: 0.01, active: 0.34, recover: 1.5 }); }
};
STATES.splash = (e, dt) => {
  const g = e.game, a = e.digA; e.vy -= 34 * dt; e.lift += e.vy * dt; if (e.lift > 0) return 0; e.lift = 0; e.vy = 0; if (e.tele) { g.fx.removeTelegraph(e.tele); e.tele = null; } const c = P3(e.x, e.y + 0.1, e.z); for (const k of ['#f0a838', '#ffd070', '#c97a1e']) g.fx.burst(c, { n: 12, color: k, speed: 6, size: 0.26, frame: 0, gravity: 14, vy: 3, life: 0.7, alpha: true }); g.fx.ring(c, { color: '#ffc060', r0: 0.4, r1: a.reach + 0.5, life: 0.4 }); g.audio.play('slam', { vol: 0.55, rate: 1.2 });
  e.landed = true; for (const p of foes(e)) if (Math.abs(p.y - e.y) < 2.6 && Math.hypot(p.x - e.x, p.z - e.z) < a.reach + p.radius) p.takeHit({ dmg: e.atk * a.dmg, src: e, knock: 0.8, heavy: true, ail: { sap: 3 } });
  pool(g, e.x, e.z, e.y, 1.9, 6.5); e.cur = a; e.state = 'recover'; e.wt = 0; e.flatT = e.openT = a.flat; return 0;
};
// a pool of sap on the floor: feet stick in it
export function pool(g, x, z, y, r, sec) {
  if (!cache.pool) { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = 1 + 0.12 * Math.sin(a * 5) + 0.07 * Math.sin(a * 3 + 1); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } cache.pool = new THREE.ShapeGeometry(s); }
  const m = new THREE.Mesh(cache.pool, new THREE.MeshBasicMaterial({ color: 0xf0a030, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })), m2 = new THREE.Mesh(cache.pool, new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); const G = new THREE.Group(); G.add(m, m2); G.rotation.x = -Math.PI / 2; m2.scale.setScalar(0.72); m2.position.set(-0.12, 0.1, 0.004); G.position.set(x, g.area.heightAt(x, z, y) + 0.05, z); g.world.add(G); let t = 0; const end = () => { g.world.remove(G); m.material.dispose(); m2.material.dispose(); };
  g.addHazard({ type: 'step', end, step(dt) { t += dt; const k = Math.min(1, t / 0.25) * clamp((sec - t) / 0.8, 0, 1); G.scale.setScalar(Math.max(0.01, r * (0.5 + 0.5 * k))); m.material.opacity = 0.8 * k; m2.material.opacity = 0.6 * k; const p = g.player; if (k > 0.4 && !p.dead && p.lift < 0.3 && Math.abs(p.y - y) < 1.5 && Math.hypot(p.x - x, p.z - z) < r) p.applySlow(0.5, 0.35, '樹液に足を取られた'); if (t < sec) return true; end(); return false; } });
}
WHEN.ceiling = (e) => !!e.game.inTower && !e.game.enemies.some((o) => o !== e && o.hide && o.hide.kind === 'ceiling');

// ------------------------------------------------------------------ vines, boughs, roots
// a whip of vine along +z, one metre long (stretched to its length)
function whipGeo(kind) {
  if (cache[kind]) return cache[kind]; const N = 30, L = [], c = kind === 'vine' ? ['#5f8a3c', '#4d7432'] : ['#8a6546', '#6b4a30'], P = (t, ph, k) => [Math.cos(ph + t * 15) * 0.05 * k * (1 - t * 0.6) + 0.05 * Math.sin(t * 9), Math.sin(ph + t * 15) * 0.05 * k * (1 - t * 0.6), t];
  const line = (ph, k) => Array.from({ length: N + 1 }, (_, i) => P(i / N, ph, k)); L.push(tint(tube(line(0, 1), (t) => 0.075 * (1 - t * 0.7), 8, { n: 60 }), c[0]), tint(tube(line(3.1, 1.1), (t) => 0.06 * (1 - t * 0.7), 7, { n: 60 }), c[1]));
  for (let i = 0; i < 26; i++) { const t = 0.08 + i / 28, a = i * 2.4, u = Math.cos(a), v = Math.sin(a), q = P(t, 0, 0.5), r = 0.08 * (1 - t * 0.6); if (i % 2) { const s = cone(0.024, 0.11, 5); s.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(P3(0, 1, 0), P3(u, v, 0))); s.scale(1, 1, 0.22); s.translate(q[0] + u * (r + 0.03), q[1] + v * (r + 0.03), t); L.push(tint(s, '#e8d9a8')); } else { const l = lock([[0, 0, 0], [u * 0.12, v * 0.12, 0.012], [u * 0.24, v * 0.2, 0.03]], 0.055, () => P3(0, 0, -1), { n: 5, thick: 0.2, tip: 1 }); l.scale(1, 1, 0.3); l.translate(q[0], q[1], t); L.push(tint(l, ['#7fbf4c', '#9ad464'][(i >> 1) % 2])); } }
  return (cache[kind] = fuse(L));
}
export const whip = (kind = 'vine') => meshOf(whipGeo(kind), 0.014, 0x2a3a1c);
FX.vine = (e, a) => {
  const g = e.game, m = whip(a.wood ? 'bough' : 'vine'), k = e.scale; g.world.add(m); m.scale.set(k * 1.15, k * 1.15, 0.01); let t = 0, out = 0; const y0 = e.height * 0.4, side = -e.radius * 0.5, end = () => g.world.remove(m); g.audio.play('swing', { vol: 0.7, rate: 0.75 }); g.audio.play('creak', { vol: 0.35, rate: 1.5 });
  g.addHazard({ type: 'step', end, step(dt) { t += dt; const hold = !e.dead && !(e.staggerT > 0) && t < 0.15 + a.active + (a.open || 0.6) * 0.92; out = hold ? Math.min(1, out + dt / 0.14) : out - dt / 0.26; if (out <= 0) { end(); return false; } const ux = Math.sin(e.face), uz = Math.cos(e.face), x = e.x + ux * e.radius * 0.7 + uz * side, z = e.z + uz * e.radius * 0.7 - ux * side, L = a.beam * out + e.radius * 0.3; m.position.set(x, e.y + y0, z); m.rotation.set(Math.atan2(y0 - 0.25, a.beam) + (hold && out >= 1 ? 0.03 * Math.sin(t * 7) : 0), e.face - Math.atan2(side, a.beam) * 0.9, t * 0.8, 'YXZ'); m.scale.z = L; if (hold && !m.hit && out > 0.95) { m.hit = true; g.fx.dust(P3(e.x + ux * (e.radius + a.beam), e.y + 0.1, e.z + uz * (e.radius + a.beam)), 8); g.audio.play('slam', { vol: 0.35, rate: 1.4 }); } return true; } });
};
// 小枝打ち: a long bough sweeps across at the height of the ankles
FX.sweep = (e, a) => {
  const g = e.game, m = whip('bough'), k = e.scale, h = (a.arc || 150) * Math.PI / 360, end = () => g.world.remove(m); g.world.add(m); let t = 0, out = 1; g.audio.play('swing', { vol: 0.7, rate: 0.6 });
  g.addHazard({ type: 'step', end, step(dt) { t += dt; const u = clamp(t / 0.22, 0, 1), hold = !e.dead && !(e.staggerT > 0) && t < 0.22 + (a.open || 0.6); if (!hold) out -= dt / 0.25; if (out <= 0) { end(); return false; } m.position.set(e.x, e.y + 0.24, e.z); m.rotation.set(0.02, e.face - h + 2 * h * u, 0, 'YXZ'); m.scale.set(k, k, (a.reach + e.radius) * out); if (u < 1) g.fx.dust(P3(e.x + Math.sin(m.rotation.y) * a.reach, e.y + 0.1, e.z + Math.cos(m.rotation.y) * a.reach), 2); return true; } });
};
// roots that stab up out of the ground
function spikesGeo() { if (cache.spikes) return cache.spikes; const L = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.42 + 0.22 * ((i * 7) % 3) / 2 : 0, u = Math.cos(a), v = Math.sin(a), h = i ? 0.95 + 0.25 * ((i * 5) % 3) : 1.75, b = i ? 0.22 : 0.05; L.push(tint(tube([[u * r * 0.7, -0.3, v * r * 0.7], [u * r, h * 0.35, v * r], [u * (r + b * 0.6), h * 0.75, v * (r + b * 0.6)], [u * (r - b * 0.1), h, v * (r - b * 0.1)]], (t) => (i ? 0.13 : 0.2) * Math.pow(1 - t, 0.7) + 0.004, 7, { n: 14 }), ['#8a6546', '#6f5038', '#9a7552'][i % 3])); for (let j = 0; j < 2; j++) { const s = tube([[0, 0, 0], [0.1, 0.05, 0], [0.16, 0.14, 0]], (t) => 0.03 * (1 - t), 5, { n: 5 }); s.rotateY(j * 2.6 + i); s.translate(u * r, h * (0.3 + 0.25 * j), v * r); L.push(tint(s, '#6f5038')); } } return (cache.spikes = fuse(L)); }
// o: { x, z, r, delay, dmg, ail, quiet }
export function thrust(e, o) {
  const g = e.game, y = g.area.heightAt(o.x, o.z, e.y); let t = 0, m = null; const T = g.fx.telegraph({ kind: 'circle', r: o.r, x: o.x, y, z: o.z, dur: o.delay, color: 0xff3b3b }), end = () => { g.fx.removeTelegraph(T); if (m) g.world.remove(m); };
  g.addHazard({ type: 'step', end, step(dt) {
    t += dt; if (e.dead && !m) { end(); return false; } if (!m) { if (Math.random() < dt * 16) g.fx.dust(P3(o.x + rand(-1, 1) * o.r * 0.7, y + 0.1, o.z + rand(-1, 1) * o.r * 0.7), 1); if (t < o.delay) return true; }
    if (!m) { m = meshOf(spikesGeo(), 0.02); m.rotation.y = rand(0, TAU); m.position.set(o.x, y, o.z); g.world.add(m); g.fx.removeTelegraph(T); g.fx.dust(P3(o.x, y + 0.2, o.z), 10); g.fx.burst(P3(o.x, y + 0.2, o.z), { n: 12, color: '#8a6a48', speed: 5, size: 0.24, frame: 7, gravity: 13, vy: 4, life: 0.7, alpha: true }); g.audio.play('slam', { vol: o.quiet ? 0.25 : 0.55, rate: 1.25 }); for (const p of foes(e)) if (Math.abs(p.y - y) < 2.5 && Math.hypot(p.x - o.x, p.z - o.z) < o.r + p.radius * 0.6) p.takeHit({ dmg: o.dmg, src: e, knock: o.ail ? 0.2 : 1.1, heavy: true, parryable: false, ground: true, dir: [p.x - o.x, p.z - o.z], ail: o.ail }); }
    const u = t - o.delay, k = o.r / 0.85, h = u < 0.1 ? u / 0.1 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.35; if (h <= 0) { end(); return false; } m.scale.set(k, Math.max(0.01, h) * (0.6 + k * 0.4), k); return true;
  } });
}
FX.roots = (e, a) => { const g = e.game, p = e.playerRef(), n = a.roots || 3; for (let i = 0; i < n; i++) later(g, i * 0.42, () => { if (e.dead || !p || p.dead) return; thrust(e, { x: p.x + (p.vx || 0) * 0.35, z: p.z + (p.vz || 0) * 0.35, r: a.reach || 1.25, delay: 0.8, dmg: e.atk * a.dmg, ail: a.ail }); }); };
// what holds the feet fast (player.js: rootT): roots wound about both legs for as long as it lasts
export function boundFeet(p) {
  if (p.bindOn) return; p.bindOn = true; const g = p.game; if (!cache.bind) { const L = []; for (let i = 0; i < 5; i++) { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = i * 1.26 + t * 5, r = 0.42 * (1 - t * 0.42); pts.push([Math.cos(a) * r, -0.08 + t * (0.5 + 0.1 * (i % 3)), Math.sin(a) * r]); } L.push(tint(tube(pts, (t) => 0.055 * (1 - t * 0.7), 7, { n: 26 }), ['#8a6546', '#6f5038', '#7d8a44'][i % 3])); } cache.bind = fuse(L); }
  const m = meshOf(cache.bind, 0.012); g.world.add(m); let k = 0; const end = () => { g.world.remove(m); p.bindOn = false; }; g.addHazard({ type: 'step', end, step(dt) { k = damp(k, p.rootT > 0 && !p.dead ? 1 : 0, p.rootT > 0 ? 16 : 9, dt); m.position.set(p.x, p.y + 0.02, p.z); m.scale.set(1, Math.max(0.01, k), 1); m.rotation.y = Math.sin(g.time * 30) * 0.08 * clamp((p.strug || 0) * 5, 0, 1); if (k > 0.03 || p.rootT > 0) return true; end(); return false; } });
}

// ------------------------------------------------------------------ the pixie's spells
FX.blast = (e, a) => { e.game.addHazard({ type: 'burst', delay: 0, r: a.reach || 1.5, windup: 0.85, dmg: e.atk * a.dmg, soft: true, src: e, color: '#b8e86a' }); };
// 芽吹きの種: seeds about the feet of the prey; a little root comes up from each and holds whoever steps on it
FX.sprout = (e, a) => {
  const g = e.game, p = e.playerRef(); g.audio.play('throw', { vol: 0.5, rate: 1.5 }); for (let i = 0; i < a.count; i++) { const h = i * TAU / a.count + rand(-0.4, 0.4), r = i ? rand(1.3, 2.6) : 0.1, [x, z] = g.area.col.resolve(p.x + Math.sin(h) * r, p.z + Math.cos(h) * r, 0.3, p.y), y = g.area.heightAt(x, z, p.y); let t = -i * 0.07, m = null, s = null, T = null; const x0 = e.x, y0 = e.y + 1.2, z0 = e.z, end = () => { if (m) g.world.remove(m); if (s) g.world.remove(s); g.fx.removeTelegraph(T); };
    g.addHazard({ type: 'step', end, step(dt) {
      t += dt; if (t < 0) return true; if (t < 0.55) { if (!s) { s = meshOf(cache.seed || (cache.seed = tint(new THREE.IcosahedronGeometry(0.09, 1), '#b8d85a')), 0.01); g.world.add(s); } const u = t / 0.55; s.position.set(x0 + (x - x0) * u, y0 + (y + 0.05 - y0) * u + Math.sin(u * Math.PI) * 1.6, z0 + (z - z0) * u); return true; }
      if (!T) { T = g.fx.telegraph({ kind: 'circle', r: 0.85, x, y, z, dur: 0.85, color: 0x9ad84a }); s.position.set(x, y + 0.05, z); } if (t < 1.4) return true; if (!m) { g.world.remove(s); s = null; m = meshOf(cache.sproutG || (cache.sproutG = sproutGeo()), 0.012); m.position.set(x, y, z); m.rotation.y = h; g.world.add(m); g.audio.play('rustle', { vol: 0.35, rate: 1.4 }); g.fx.removeTelegraph(T); }
      const u = t - 1.4, k = u < 0.18 ? u / 0.18 : clamp((6 - u) / 0.5, 0, 1); m.scale.set(1, Math.max(0.01, k), 1); if (u < 5.5 && !p.dead && p.lift < 0.45 && Math.abs(p.y - y) < 1.5 && Math.hypot(p.x - x, p.z - z) < 0.8 + p.radius * 0.4) { const w = p.takeHit({ dmg: e.atk * a.dmg, src: e, knock: 0, parryable: false, ground: true, ail: { root: 0.9 } }); if (w === 'hit' || w === 'guarded' || w === 'guardbreak' || w === 'none') t = 1.4 + 5.6; } if (u < 6) return true; end(); return false;
    } }); }
};
const sproutGeo = () => { const L = []; for (let i = 0; i < 6; i++) { const a = i * 1.05, u = Math.cos(a), v = Math.sin(a), h = 0.34 + 0.12 * (i % 3); L.push(tint(tube([[u * 0.5, -0.05, v * 0.5], [u * 0.55, h, v * 0.55], [u * 0.3, h * 1.35, v * 0.3], [u * 0.14, h * 1.0, v * 0.14]], (t) => 0.05 * (1 - t * 0.75), 6, { n: 12 }), ['#8a6546', '#6f5038'][i % 2])); const l = lock([[u * 0.55, h, v * 0.55], [u * 0.72, h + 0.1, v * 0.72], [u * 0.86, h + 0.06, v * 0.86]], 0.05, () => P3(0, 0, 0), { n: 5, thick: 0.2, tip: 1 }); L.push(tint(l, '#8fd04c')); } return fuse(L); };

// ------------------------------------------------------------------ 幹削り: slabs torn up out of the floor: a step one has to leap over
function ledgeGeo() { if (cache.ledge) return cache.ledge; const L = []; for (let i = 0; i < 9; i++) { const g = new THREE.BoxGeometry(0.34 + 0.08 * (i % 3), 0.72, 0.34 + 0.06 * ((i * 2) % 3), 1, 1, 1); g.rotateY((i * 1.7) % 1 - 0.5); g.rotateZ(((i * 2.3) % 1 - 0.5) * 0.5); g.rotateX(-0.25 + ((i * 3.1) % 1) * 0.3); g.translate(-1.15 + i * 0.29, 0.16 + 0.07 * ((i * 5) % 3), 0.05 * Math.sin(i * 2)); L.push(tint(g, ['#8d8172', '#7a5a3e', '#a3917a', '#6d5238'][i % 4])); } for (let i = 0; i < 14; i++) { const g = new THREE.DodecahedronGeometry(0.07 + 0.04 * ((i * 3) % 4) / 3, 0); g.translate(-1.3 + i * 0.2, 0.04, 0.32 * Math.sin(i * 3.7)); L.push(tint(g, '#75695d')); } return (cache.ledge = fuse(L)); }
FX.carve = (e, a) => {
  const g = e.game, col = g.area.col, face = e.face, d = e.radius + 1.0, x = e.x + Math.sin(face) * d, z = e.z + Math.cos(face) * d, y = g.area.heightAt(x, z, e.y), L = (g.ledges = (g.ledges || []).filter((q) => !q.gone)); if (L.length > 3) L[0].t = 1e9;
  const box = col.addBox(x, z, 1.3, 0.2, -face, { h: 0.5, low: 0.42, camera: false, y0: y, ly: [y - 0.6, y + 2] }), m = meshOf(ledgeGeo(), 0.016), me = { t: 0, x, z }, end = () => { me.gone = true; g.world.remove(m); col.drop(box); }; box.cam = false; m.position.set(x, y, z); m.rotation.y = face; g.world.add(m); L.push(me); g.audio.play('slam', { vol: 0.5, rate: 1.3 }); g.fx.dust(P3(x, y + 0.3, z), 16);
  g.addHazard({ type: 'step', end, step(dt) { me.t += dt; const k = Math.min(1, me.t / 0.16) * clamp((16.5 - me.t) / 0.5, 0, 1); m.position.y = y - 0.62 * (1 - k); if (me.t < 16.5) return true; end(); return false; } });
};
WHEN.floor = (e, p) => !!e.game.inTower && e.distTo(p) < 4 && (e.game.ledges || []).filter((q) => !q.gone && Math.hypot(q.x - e.x, q.z - e.z) < 5).length < 2;

// ------------------------------------------------------------------ 年輪の守り: a ring of roots about the warden and its friends
export const WARD = 3.5;
function wardGeo() {
  if (cache.ward) return cache.ward; const L = [], n = 60; for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = WARD + 0.12 * Math.sin(a * 9 + k * 2.1); pts.push([Math.cos(a) * r, 0.16 + k * 0.26 + 0.07 * Math.sin(a * 7 + k), Math.sin(a) * r]); } L.push(tint(tube(pts, (t) => 0.2 - k * 0.025 + 0.03 * Math.sin(t * 60), 8, { n: 150 }), ['#6f5038', '#8a6546', '#a07a54'][k])); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, u = Math.cos(a), v = Math.sin(a), q = tube([[u * WARD, -0.1, v * WARD], [u * (WARD + 0.2), 0.45, v * (WARD + 0.2)], [u * (WARD + 0.02), 0.95 + 0.12 * (i % 3), v * (WARD + 0.02)]], (t) => 0.09 * (1 - t * 0.75), 6, { n: 8 }); L.push(tint(q, i % 2 ? '#7d5c40' : '#94704c')); } return (cache.ward = fuse(L));
}
FX.ward = (e, a) => {
  const g = e.game, col = g.area.col, x = e.x, z = e.z, y = e.y, m = meshOf(wardGeo(), 0.02), boxes = [], n = 18, glow = []; for (let i = 0; i < n; i++) { const h = (i + 0.5) / n * TAU, bx = x + Math.sin(h) * WARD, bz = z + Math.cos(h) * WARD; boxes.push(col.addBox(bx, bz, WARD * Math.PI / n + 0.05, 0.2, -h, { h: 0.9, low: 0.72, camera: false, y0: y, ly: [y - 0.6, y + 2] })); }
  for (const b of boxes) b.cam = false; for (const r of [0.35, 0.62, 0.86, 1.0]) { const q = new THREE.Mesh(new THREE.RingGeometry(WARD * r - 0.05, WARD * r + 0.03, 60), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); q.rotation.x = -Math.PI / 2; q.position.y = 0.07; m.add(q); glow.push(q); }
  m.position.set(x, y, z); g.world.add(m); const W = { x, z, y, r: WARD, e }, end = () => { g.world.remove(m); for (const b of boxes) col.drop(b); for (const q of glow) { q.geometry.dispose(); q.material.dispose(); } g.wards = (g.wards || []).filter((q) => q !== W); }; g.wards = [...(g.wards || []), W]; let t = 0; g.audio.play('slam', { vol: 0.7, rate: 0.8 }); g.audio.play('magic', { vol: 0.5, rate: 0.7 }); g.shake(0.2); g.fx.ring(P3(x, y, z), { color: '#ffd24a', r0: 0.6, r1: WARD + 0.6, life: 0.6 });
  g.addHazard({ type: 'step', end, step(dt) { t += dt; const k = Math.min(1, t / 0.3) * clamp((a.ward - t) / 0.5, 0, 1); m.children[0].position.y = -1.1 * (1 - k); for (const o of m.children) if (o.isLineSegments || (o.isMesh && !glow.includes(o))) o.position.y = -1.1 * (1 - k); glow.forEach((q, i) => { q.material.opacity = k * (0.4 + 0.25 * Math.sin(t * 4 - i * 1.1)); }); if (t < a.ward && !e.dead) return true; end(); return false; } });
  if (!g.save.flags.wardSeen) { g.save.flags.wardSeen = true; g.ui.toast('年輪の壁が守りの力を張った！ 壁を跳び越えて、内側から攻めよう', 'warn'); }
};
WHEN.ward = (e) => !(e.game.wards || []).length;
// how much of a blow gets through to e: hardly any if it stands inside a ring and whoever strikes stands outside
export function warded(g, e, from) { for (const W of g.wards || []) if (Math.abs(W.y - e.y) < 2 && Math.hypot(e.x - W.x, e.z - W.z) < W.r && Math.hypot(from.x - W.x, from.z - W.z) > W.r) return 0.12; return 1; }
// what flies: a winged seed, a nut, an arrow
export function seedMesh(kind) {
  const K = 'm_' + kind; if (!cache[K]) {
    if (kind === 'nut') { const a = new THREE.SphereGeometry(0.1, 12, 9); a.scale(1, 1.15, 1); const b = new THREE.SphereGeometry(0.108, 12, 5, 0, TAU, 0, 1.25); b.translate(0, 0.018, 0); const c = cone(0.02, 0.06, 6); c.translate(0, 0.14, 0); cache[K] = fuse([tint(a, '#b5793e'), tint(b, '#6b4a30'), tint(c, '#6b4a30')]); }
    else if (kind === 'seed') { const a = new THREE.SphereGeometry(0.085, 10, 8); a.scale(0.8, 0.8, 1.5); const L = [tint(a, '#8a5a34')]; for (const s of [-1, 1]) L.push(tint(lock([[0, 0, -0.04], [s * 0.1, 0.02, -0.16], [s * 0.13, 0.05, -0.32]], 0.06, () => P3(0, -1, 0), { n: 6, thick: 0.1, tip: 1.4 }), '#d9b46a')); cache[K] = fuse(L); }
    else { const s = new THREE.CylinderGeometry(0.014, 0.014, 0.86, 7); s.rotateX(Math.PI / 2); const h = cone(0.04, 0.13, 6); h.rotateX(Math.PI / 2); h.scale(1, 0.5, 1); h.translate(0, 0, 0.42); const L = [tint(s, '#a07a4c'), tint(h, '#dfe6ee')]; for (let i = 0; i < 3; i++) { const f = new THREE.BoxGeometry(0.006, 0.075, 0.17); f.translate(0, 0.04, -0.34); f.rotateZ(i * TAU / 3); L.push(tint(f, i ? '#c9d8a0' : '#7a9a4a')); } cache[K] = fuse(L); }
  } const m = new THREE.Mesh(cache[K], vmat()), g = new THREE.Group(); m.castShadow = true; addOutline(m, 0.012, 0x3a2a1c); g.add(m); return g;
}
