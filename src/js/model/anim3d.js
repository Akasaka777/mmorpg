// 3D animators for rigid-part models. Sagittal motion comes from the authored keyframes (a 2D angle θ maps to
// rotation.x = -θ); 3D-only motion (torso twist, arm roll, wing flaps, tail wag) is layered on top.
// Every joint uses its own phase/amplitude so no two parts ever move in lock-step.
import * as THREE from 'three';
import { clamp, lerp, damp, smoothstep, TAU } from '../core/util.js';
import { evalTrack } from '../puppet/puppet.js';
import { BIPED_ACTIONS, QUAD_ACTIONS, BLOB_ACTIONS, FLYER_ACTIONS } from '../puppet/anim.js';
import { SnakeAnimator3D, TreeAnimator3D, VineAnimator3D } from './anim_wood.js';

export class Spring { constructor(k = 70, d = 9) { this.k = k; this.d = d; this.x = 0; this.v = 0; } step(t, dt) { const a = (t - this.x) * this.k - this.v * this.d; this.v += a * dt; this.x += this.v * dt; return this.x; } }
export class Runner {
  constructor() { this.cur = null; }
  start(def, o = {}) {
    let dur = def.dur, map = null;
    if (def.phased) { const w = o.windup ?? def.windup ?? 0.5, a = o.active ?? def.active ?? 0.15, r = o.recover ?? def.recover ?? 0.5; dur = w + a + r; map = [w / dur, (w + a) / dur]; }
    dur /= (o.speed || 1);
    this.cur = { def, t: 0, dur, map, onEvent: o.onEvent, fired: new Set(), loop: !!o.loop || !!def.loop, hold: o.hold ?? def.hold, holdFor: o.holdFor ?? def.holdFor, held: 0, name: o.name, u: 0 };
    return this.cur;
  }
  u2(c, pt) { if (!c.map) return pt; if (pt <= 1) return pt * c.map[0]; if (pt <= 2) return c.map[0] + (pt - 1) * (c.map[1] - c.map[0]); return c.map[1] + (pt - 2) * (1 - c.map[1]); }
  pt(c, u) { if (!c.map) return u; const [a, b] = c.map; if (u <= a) return u / a; if (u <= b) return 1 + (u - a) / (b - a); return 2 + (u - b) / (1 - b); }
  update(dt) {
    const c = this.cur; if (!c) return null;
    const prev = c.t / c.dur; c.t += dt; let u = c.t / c.dur;
    // hold: freeze the pose at u = hold. holdFor (seconds): release the pose after that long and finish the motion
    if (c.hold !== undefined && u > c.hold) { c.held += dt; if (c.holdFor !== undefined && c.held >= c.holdFor) c.hold = undefined; else { u = c.hold; c.t = u * c.dur; } }
    const ev = c.def.events;
    if (ev) for (const k in ev) { const evs = Array.isArray(ev[k]) ? ev[k] : [ev[k]]; evs.forEach((e, i) => { const eu = this.u2(c, e); const id = k + i; if (!c.fired.has(id) && prev <= eu && u >= eu) { c.fired.add(id); c.onEvent && c.onEvent(k, i); } }); }
    if (u >= 1) { if (c.loop) { c.t -= c.dur; c.fired.clear(); u = c.t / c.dur; } else { this.cur = null; c.onEvent && c.onEvent('end'); return null; } }
    if (c.fade) { c.fadeT -= dt; if (c.fadeT <= 0) { this.cur = null; c.onEvent && c.onEvent('end'); return null; } }
    c.u = u; return c;
  }
  // an action that starts from the pose it interrupts (c.from) needs no blend-in: its first key is that pose
  weight(c) { if (c.loop) return 1; const d = c.def; return clamp(Math.min(c.from ? 1 : c.u / (d.blendIn ?? 0.06), (1 - c.u) / (d.blendOut ?? 0.16)), 0, 1) * (c.fade ? EASE[0](clamp(c.fadeT / c.fade, 0, 1)) : 1); }
  sample(c, tr) { return evalTrack(tr, c.map ? this.pt(c, c.u) : c.u); }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m4 = new THREE.Matrix4();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _v6 = new THREE.Vector3(), _v7 = new THREE.Vector3(), _v8 = new THREE.Vector3(), _v9 = new THREE.Vector3();
const EASE = [(t) => t * t * (3 - 2 * t), (t) => 1 - Math.pow(1 - t, 3), (t) => t, (t) => t * t * t, (t) => 1 - Math.pow(1 - t, 5)];
// keyframe track whose first / last key value can be replaced: actions start from the pose they interrupt and end in
// the current base pose (idle, walk, run...), so nothing snaps
function evalK(tr, u, v0, vN) {
  const n = tr.length; const val = (i) => (i === 0 && v0 !== undefined ? v0 : i === n - 1 && vN !== undefined ? vN : tr[i][1]);
  if (u <= tr[0][0]) return val(0);
  for (let i = 0; i < n - 1; i++) { const b = tr[i + 1]; if (u <= b[0]) { const a = tr[i]; const k = (u - a[0]) / Math.max(1e-6, b[0] - a[0]); const va = val(i); return va + (val(i + 1) - va) * EASE[b[2] || 0](k); } }
  return val(n - 1);
}
const SCALED = (k) => k === 'rootX' || k === 'rootY' || k.startsWith('foot') || k.startsWith('lift') || k.startsWith('side');
const SPECIAL = { aim: 1, ik: 1, ikL: 1, two: 1, shR: 1, shF: 1, shU: 1, aimL: 1, ik2: 1 };
// sheathe / draw motion set per weapon type, the off hand's place on a two-handed grip (weapon-local y)
const MOTION_SET = { sword: 'sword', katana: 'katana', rapier: 'rapier', dagger: 'dagger', mace: 'mace', hammer: 'mace', axe: 'mace', club: 'mace', great: 'great', cursed: 'great', greataxe: 'great', maul: 'great', spear: 'spear', staff: 'spear' };
const TWO_HAND = { great: -0.135, cursed: -0.135, greataxe: -0.3, maul: -0.24, katana: -0.125, spear: 0.36 };
// relaxed armed stance per weapon (right arm, wrist yaw, blade pitch); two-handed weapons are held in front of the body
// dir / edge: the blade's direction and its edge in model space (+Z forward) for two-handed guards
const STANCE = {
  default: { uF: 0.16, fF: 0.55, z: 0.12, yaw: -0.32, W: 2.05 },
  great: { uF: 0.42, fF: 0.95, z: -0.32, yaw: -0.1, W: 1.9, dir: [0.12, -0.55, 1], edge: [0, -1, -0.3] },
  katana: { uF: 0.45, fF: 1.05, z: -0.34, yaw: -0.1, W: 1.5, dir: [0.1, -0.12, 1], edge: [0, -1, 0] },
  spear: { uF: -0.3, fF: 1.4, z: 0.04, yaw: -0.3, W: 1.2, dir: [0.7, 0.35, 0.8], edge: [1, 0, 0] },
};
// ---- the hand on a one-handed weapon's grip. The handle lies across the fist: in at the heel of the hand, out by the
// thumb, slanting toward the knuckles like a handshake (GRIP_A: the blade's angle about the hand's x, from the wrist's
// side), the true edge (the one leading a cut) toward the knuckles. The hand keeps that hold and turns on the wrist
// instead: forearm twist (about y, + turns the thumb in), deviation (about x, + toward the little finger: the tip
// drops), flexion (about z, + bends the palm in), each only as far as an arm goes. What it cannot reach, the handle
// slips in the fist.
const GRIP_A = 2.15;
const WRIST = [[-2.1, 2.0], [-0.4, 0.7], [-1.1, 1.2]]; // twist (with the shoulder's share), deviation, flexion (radians)
// per weapon: roll = the blade turned about its own line in the hand (-PI/2: an edge to the knuckles; a rapier, 0: its
// knuckle-bow over the knuckles); ew = how much the way the edge faces matters (a round blade or head: little, the hand
// takes the easiest turn); flip = it lies the other way round in its scabbard, so the hand meets it the right way up
const HOLD = { default: { roll: -Math.PI / 2, ew: 1, flip: false }, sword: { flip: true }, dagger: { flip: true }, rapier: { roll: 0, ew: 0.15 }, mace: { ew: 0.3 }, staff: { ew: 0.15 } };
const _holds = {};
function holdOf(type) {
  if (_holds[type]) return _holds[type];
  const o = { ...HOLD.default, ...(HOLD[type] || {}) };
  const roll = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, o.roll, 0)), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(GRIP_A, 0, 0)).multiply(roll);
  return (_holds[type] = { flip: o.flip, ew: o.ew, roll, q, qi: q.clone().invert(), b: new THREE.Vector3(0, 1, 0).applyQuaternion(q), e: new THREE.Vector3(1, 0, 0).applyQuaternion(q) });
}
const _wT = new THREE.Quaternion(), _wH = new THREE.Quaternion(), _wS = new THREE.Quaternion(), _wE = new THREE.Euler(0, 0, 0, 'YXZ'), _wd = new THREE.Vector3(), _we = new THREE.Vector3(), _wv = new THREE.Vector3(), _wX = [0, 0, 0], _wP = [0, 0, 0], _wA = new THREE.Vector3(1, 0, 0), _wY = new THREE.Vector3(0, 1, 0), _wZ = new THREE.Vector3(0, 0, 1);
function wristQ(x, out) { _wE.set(x[1], x[0], x[2], 'YXZ'); return out.setFromEuler(_wE); }
// how far a wrist pose x is from holding the blade along d with its edge along e (the blade's line counts most)
function wristCost(x, d, e, G) { wristQ(x, _wS); return 4 * (1 - _wv.copy(G.b).applyQuaternion(_wS).dot(d)) + G.ew * (1 - _wv.copy(G.e).applyQuaternion(_wS).dot(e)); }
// the wrist pose within reach nearest to that (from x, in place); returns its cost
function wristFit(x, d, e, G) {
  let best = wristCost(x, d, e, G);
  for (let it = 0, st = 0.3; it < 7; it++, st *= 0.5) for (let k = 0; k < 3; k++) for (let sg = -1; sg <= 1; sg += 2) {
    const v = x[k]; x[k] = clamp(v + sg * st, WRIST[k][0], WRIST[k][1]); const c = wristCost(x, d, e, G); if (c < best - 1e-9) best = c; else x[k] = v;
  }
  return best;
}
function frameQ(dir, edge) { const Y = new THREE.Vector3(...dir).normalize(), X = new THREE.Vector3(...edge); X.addScaledVector(Y, -X.dot(Y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y))); }
for (const k in STANCE) if (STANCE[k].dir) STANCE[k].q = frameQ(STANCE[k].dir, STANCE[k].edge);
// ---- held guard (right mouse button), one per weapon: h = the wrist ([right, forward, up], hips-relative like the swings),
// d / e = the blade's direction and the way its edge faces, p = the elbow's pole (chest space). The off hand rests its palm
// on the blade's back (palm: share of the weapon's length), holds the grip (two-handed weapons, see TWO_HAND), or reaches
// a point (off: the shield raised in front / a guarding fist) with its own pole (offP). body: the stance channels (knees
// bent, feet staggered, shoulders turned); the arm channels only matter while the IK fades in or out.
const GUARD = {
  // one-handed blade or mace: held across the face, tip up and to the left, the left palm braced against its back
  sword: { h: [0.2, 0.3, 0.33], d: [-0.74, 0.24, 0.63], e: [0.1, 1, 0.25], p: [0.85, -0.1, -0.5], palm: 0.55, offP: [-0.6, -0.3, -0.75],
    body: { torso: -0.1, head: 0.06, twist: 0.18, hipTurn: 0.1, rootY: -0.075, footF: 0.15, footB: -0.17, pitchB: -0.22, toeB: 0.22, upperArmF: 1.1, foreArmF: 1.3, armZ: -0.2, upperArmB: 1.1, foreArmB: 1.5, armLZ: -0.25 } },
  // shield raised in front of the chest, the sword cocked by the right ear with its tip forward over the rim
  shield: { h: [0.24, 0.1, 0.44], d: [-0.2, 0.9, 0.38], e: [0, 0.3, -1], p: [0.9, -0.3, -0.3], off: [0.08, 0.32, 0.3], offP: [-0.9, -0.2, -0.4],
    body: { torso: -0.12, head: 0.05, twist: -0.32, hipTurn: -0.18, rootY: -0.08, footF: -0.12, footB: 0.17, pitchF: -0.2, toeF: 0.2, upperArmF: 0.9, foreArmF: 1.6, armZ: -0.3, upperArmB: 1.3, foreArmB: 1.4, armLZ: -0.4 } },
  // 神聖剣 (v0.16): behind a shield as large as the body, the sword held back beside it, its point past the rim
  holy: { h: [0.4, 0.05, 0.08], d: [0.34, 0.42, 0.84], e: [0.1, -0.9, 0.42], p: [0.9, -0.3, -0.5], off: [0.02, 0.27, 0.3], offP: [-0.9, -0.2, -0.4],
    body: { torso: -0.12, head: 0.05, twist: -0.3, hipTurn: -0.18, rootY: -0.1, footF: -0.14, footB: 0.18, pitchF: -0.2, toeF: 0.2, upperArmF: 0.3, foreArmF: 1.2, armZ: 0.3, upperArmB: 1.3, foreArmB: 1.4, armLZ: -0.4 } },
  // rapier: side-on fencing guard, sword arm forward with the point at the foe's eyes, the left hand raised behind
  rapier: { h: [0.13, 0.36, 0.25], d: [-0.12, 0.92, 0.37], e: [1, 0, 0.2], p: [0.6, -0.2, -0.75],
    body: { torso: -0.04, head: 0.04, twist: 0.5, hipTurn: 0.32, rootY: -0.085, footF: 0.21, footB: -0.17, pitchB: -0.15, toeB: 0.15, upperArmF: 1.2, foreArmF: 0.5, armZ: 0, upperArmB: -0.35, foreArmB: 1.7, armLZ: 1.0 } },
  // dagger: low crouch, the blade up in front of the face, the left fist raised to cover the body
  dagger: { h: [0.17, 0.27, 0.33], d: [-0.4, 0.62, 0.68], e: [0.3, 1, -0.2], p: [0.8, -0.3, -0.5], off: [-0.06, 0.3, 0.26], offP: [-0.7, -0.3, -0.65],
    body: { torso: -0.2, head: 0.12, twist: -0.12, hipTurn: -0.08, rootY: -0.12, footF: 0.1, footB: -0.18, pitchB: -0.3, toeB: 0.3, upperArmF: 1.2, foreArmF: 1.6, armZ: -0.2, upperArmB: 1.2, foreArmB: 1.7, armLZ: -0.3 } },
  // great sword: both hands at the chest, the broad blade raised steeply across the body with its flat to the front
  great: { h: [0.12, 0.3, 0.2], d: [-0.42, 0.2, 0.88], e: [-0.9, 0.1, 0.42], p: [0.8, -0.3, -0.5],
    body: { torso: -0.1, head: 0.05, twist: -0.1, hipTurn: -0.08, rootY: -0.1, footF: -0.12, footB: 0.16, pitchF: -0.25, toeF: 0.25, upperArmF: 1.0, foreArmF: 1.4, armZ: -0.1, upperArmB: 1.0, foreArmB: 1.3, armLZ: -0.3 } },
  // katana: both hands before the right shoulder, the blade slanted up and across with the edge to the front
  katana: { h: [0.17, 0.3, 0.32], d: [-0.62, 0.3, 0.72], e: [0.15, 1, 0.1], p: [0.8, -0.3, -0.5],
    body: { torso: -0.08, head: 0.05, twist: 0.08, hipTurn: 0.05, rootY: -0.09, footF: 0.15, footB: -0.15, pitchB: -0.3, toeB: 0.3, upperArmF: 1.1, foreArmF: 1.3, armZ: -0.15, upperArmB: 1.1, foreArmB: 1.3, armLZ: -0.3 } },
  // spear: the shaft held up across the front of the body like a bar, the rear hand by the right hip
  spear: { h: [0.2, 0.22, 0.12], d: [-0.55, 0.4, 0.73], e: [0, 1, -0.3], p: [0.6, -0.4, -0.6],
    body: { torso: -0.1, head: 0.05, twist: -0.25, hipTurn: -0.18, rootY: -0.1, footF: -0.12, footB: 0.17, pitchF: -0.25, toeF: 0.25, upperArmF: 0.6, foreArmF: 1.2, armZ: -0.1, upperArmB: 1.1, foreArmB: 1.2, armLZ: -0.2 } },
};
// 二刀流 (v0.6): the two blades crossed before the face. dual = the right hand; dualL = the left hand, written as the
// right hand would hold it (the animator mirrors it): a little lower and nearer the chest, so the blades cross clear
GUARD.dual = { h: [0.11, 0.34, 0.36], d: [-0.6, 0.28, 0.75], e: [0.12, 1, 0.22], p: [0.85, -0.1, -0.5], body: { ...GUARD.sword.body, twist: 0.04, hipTurn: 0.02 } };
GUARD.dualL = { h: [0.11, 0.27, 0.33], d: [-0.62, 0.2, 0.76], e: [0.12, 1, 0.22], p: [0.85, -0.1, -0.5] };
const GUARD_SET = { sword: 'sword', mace: 'sword', hammer: 'sword', axe: 'sword', club: 'sword', rapier: 'rapier', dagger: 'dagger', great: 'great', cursed: 'great', greataxe: 'great', maul: 'great', katana: 'katana', spear: 'spear', staff: 'spear' };
function guardFrame(G) {
  if (G._k) return G._k;
  const d = toM(G.d).normalize(), e = toM(G.e); e.addScaledVector(d, -e.dot(d)).normalize();
  return (G._k = { h: toM(G.h), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, d, new THREE.Vector3().crossVectors(e, d))), p: toM(G.p).normalize(), off: G.off ? toM(G.off) : null, offP: G.offP ? toM(G.offP).normalize() : null });
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
// elbow directions (chest space) for the hand reaching the carry point
const POLE = { hipL: [-0.5, -0.35, 0.8], back: [-0.85, 0.1, -0.5], hipR: [-0.55, -0.1, -0.83], backX: [-0.35, 0.8, 0.5], backS: [-0.35, 0.8, 0.5], backD: [-0.45, 0.75, 0.5] };

// ---- swings: an attack is a path of the right wrist (hips-relative, character frame [right, forward, up], metres)
// and the blade's direction at each key; the arm follows by IK and the edge leads along the tip's own path.
// key: [u, hand, blade, ease, elbow pole (chest space, [r, f, up]), edge override]
const toM = (v) => new THREE.Vector3(-v[0], v[2], v[1]); // [right, forward, up] -> model space
const DEF_POLE = [0.6, -0.3, -0.75];
function swKeys(D) {
  if (D._sw) return D._sw;
  const K = D.sw.map((k) => ({ u: k[0], h: toM(k[1]), d: toM(k[2]).normalize(), e: k[3] || 0, p: toM(k[4] || DEF_POLE).normalize(), eo: k[5] ? toM(k[5]) : null }));
  K.forEach((k) => { k.h2 = new THREE.Vector3(k.h.x * 0.65, k.h.y, k.h.z + 0.03); }); // two hands on the grip: closer to the body's centre
  const tip = K.map((k) => k.h.clone().addScaledVector(k.d, 0.75));
  const edges = K.map((k, i) => {
    if (k.eo) return k.eo.clone().addScaledVector(k.d, -k.eo.dot(k.d)).normalize();
    const t = tip[Math.min(K.length - 1, i + 1)].clone().sub(tip[Math.max(0, i - 1)]); t.addScaledVector(k.d, -t.dot(k.d));
    return t.lengthSq() > 1e-6 ? t.normalize() : null;
  });
  // keep the edge's sign continuous outward from the strike (the key nearest the hit)
  const hit = D.events && D.events.hit !== undefined ? [].concat(D.events.hit)[0] : 0.5;
  let h = 0; K.forEach((k, i) => { if (Math.abs(k.u - hit) < Math.abs(K[h].u - hit)) h = i; });
  if (!edges[h]) edges[h] = new THREE.Vector3(1, 0, 0).addScaledVector(K[h].d, -K[h].d.x).normalize();
  for (const dir of [1, -1]) for (let i = h + dir; i >= 0 && i < K.length; i += dir) {
    const prev = edges[i - dir]; let e = edges[i];
    if (!e) e = prev.clone().addScaledVector(K[i].d, -prev.dot(K[i].d)); if (e.lengthSq() < 1e-6) e = new THREE.Vector3(1, 0, 0);
    e.normalize(); if (!K[i].eo && e.dot(prev) < 0) e.negate(); edges[i] = e;
  }
  K.forEach((k, i) => { k.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(edges[i], k.d, new THREE.Vector3().crossVectors(edges[i], k.d))); });
  return (D._sw = K);
}
// 二刀流: the left hand's swing is written as the right hand's (in the right hand's terms) and mirrored across the body
// (model x). A quaternion under that mirror: (x, -y, -z, w)
const mirQ = (q) => { q.y = -q.y; q.z = -q.z; return q; };
function swKeysL(D) {
  if (!D.swL) return swKeys(D); // no path of its own: the left hand mirrors the right
  if (D._swLK) return D._swLK;
  return (D._swLK = swKeys({ sw: D.swL, events: { hit: D.hitL !== undefined ? D.hitL : D.events && D.events.hit } }));
}
const _sh = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sp = new THREE.Vector3();
// a weapon that looks the same rolled half a turn about its blade (a spear: swSym) starts its swing from whichever of
// the two equal orientations is nearer the first key, so the tip never swings round the long way
const FLIP_Y = new THREE.Quaternion(0, 1, 0, 0);
const edgeDot = (a, b) => _v8.set(1, 0, 0).applyQuaternion(a).dot(_v9.set(1, 0, 0).applyQuaternion(b));
function catmull(out, p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return out.set(0, 0, 0).addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(p3, 0.5 * t3 - 0.5 * t2);
}

// 3D-only extra channels per action (torso twist / weapon-arm roll) for diagonal & horizontal swings
const EXTRA = {
  e_slash: { twist: [[0, 0], [1, -0.45], [1.5, 0.45, 4], [3, 0]], hipTurn: [[0, 0], [1, -0.2], [1.4, 0.2, 1], [3, 0]], armZ: [[0, 0.12], [1, 0.5], [1.5, -0.25, 4], [3, 0.12]] },
  e_sweep: { twist: [[0, 0], [1, -0.7], [1.4, 0.7, 4], [3, 0]], hipTurn: [[0, 0], [1, -0.3], [1.35, 0.3, 1], [3, 0]], armZ: [[0, 0.12], [1, 0.9], [1.4, 0.9], [3, 0.12]] },
  e_stab: { twist: [[0, 0], [1, -0.5], [1.4, 0.3, 4], [3, 0]], hipTurn: [[0, 0], [1, -0.2], [1.35, 0.2, 1], [3, 0]] },
  e_punch: { twist: [[0, 0], [1, -0.55], [1.4, 0.35, 4], [3, 0]], hipTurn: [[0, 0], [1, -0.25], [1.35, 0.2, 1], [3, 0]] },
  e_throw: { twist: [[0, 0], [1, -0.6], [1.3, 0.4, 4], [3, 0]], hipTurn: [[0, 0], [1, -0.25], [1.25, 0.2, 1], [3, 0]] },
  e_mow: { twist: [[0, 0], [1, -0.95, 1], [1.45, 0.95, 4], [2.2, 0.8], [3, 0]], hipTurn: [[0, 0], [1, -0.4], [1.4, 0.4, 1], [3, 0]], armZ: [[0, 0.12], [1, 1.0], [1.4, 0.5, 4], [2.2, -0.1], [3, 0.12]] }, // (v0.15)
  e_hurl: { twist: [[0, 0], [1, -0.7], [1.3, 0.5, 4], [3, 0]], hipTurn: [[0, 0], [1, -0.3], [1.25, 0.25, 1], [3, 0]] },
};

export class HumanoidAnimator {
  constructor(model) {
    this.m = model; this.meta = model.type.meta; this.b = model.b;
    this.t = Math.random() * 10; this.phase = Math.random(); this.walkW = 0; this.runAmt = 0;
    this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.guardW = 0; this.airW = 0; this.yaw = 0;
    this.sHair = new Spring(55, 7); this.sHair2 = new Spring(45, 6); this.sCape = new Spring(40, 6); this.sTail = new Spring(50, 7); this.sTail2 = new Spring(38, 5.5); this.sSkirt = new Spring(60, 8);
    this.amp = [0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2];
    this.breath = 0.27 + Math.random() * 0.08; this.s = this.meta.hipY / 0.765; const mt = this.meta;
    // the hands' paths are laid out round the shoulders of a body with arms of 0.4885 m: reach = this body's arms against those (wide shoulders
    // have to reach further across), handY = how much higher or lower its shoulders are
    this.reach = (mt.armU + mt.armF - Math.max(0, mt.sh - 0.116) * 1.7) / 0.4885; this.handY = mt.shoulderY - 0.431 * this.reach;
    this.vx = 0; this.spinFlip = 1; this.look = 0; this.lookT = 2;
    this.weaponRest = this.meta.weaponType === 'spear' || this.meta.weaponType === 'staff' ? 1.62 : 1.62;
    this.shield = !!(this.meta.spec && (this.meta.spec.shield || (this.meta.spec.equip && this.meta.spec.equip.shield)));
    // sheathing: where the weapon rests when put away (null: always in hand), whether it is in hand now
    const sh = this.meta.sheath; this.sh = sh && model.b.sheath ? { ...sh, q: new THREE.Quaternion(...sh.q) } : null;
    this.motionSet = MOTION_SET[this.meta.weaponType] || 'sword';
    this.armed = !!this.meta.hasWeapon; this.armW = this.armed ? 1 : 0; this.wb = null; this.pend = null; this.ikTarget = new THREE.Vector3(); this.lastCh = null;
    this.swW = 0; this.swH = new THREE.Vector3(); this.swQ = new THREE.Quaternion(); this.swP = new THREE.Vector3(); this.swNow = null; this.swBase = null;
    this.twoGrip = this.meta.hasWeapon ? TWO_HAND[this.meta.weaponType] : undefined; this.twoW = 0;
    this.oneGrip = !!this.meta.hasWeapon && this.twoGrip === undefined; this.hold = this.oneGrip ? holdOf(this.meta.weaponType) : null; if (this.hold && this.hold.flip && this.sh) this.sh.q.multiply(FLIP_Y); this.fitW = 0; this.wr = [0, 0, 0]; this.slip = 0; this.slipB = 0; this.spinW = 0; this.spinY = 0; // one hand on the grip: the wrist fits it (fitWrist)
    this.stance = STANCE[this.twoGrip !== undefined ? this.motionSet : 'default'] || STANCE.default;
    this.altSet = this.twoGrip !== undefined ? this.motionSet : null; // two-handed weapons may have their own swings (def.alt[set])
    { const sp = this.meta.spec, sh2 = sp && (sp.shield || (sp.equip && sp.equip.shield)); this.wall = !!(sh2 && sh2.type === 'holy'); } // 神聖剣's shield: a guard and parries of its own
    this.guard = GUARD[this.shield && this.twoGrip === undefined ? this.wall ? 'holy' : 'shield' : GUARD_SET[this.meta.weaponType] || 'sword'];
    this.blockT = 0; this.blockK = 0; this.offW = 0; this.offAdd = new THREE.Vector3(); this.gH = new THREE.Vector3(); this.gQ = new THREE.Quaternion(); this.gEnd = { h: new THREE.Vector3(), q: new THREE.Quaternion() };
    const b = this.b; if (b.weapon && b.handR && b.weapon.parent !== b.handR) { b.handR.add(b.weapon); b.weapon.position.copy(b.weapon.userData.rest); b.weapon.scale.set(1, 1, 1); }
    this.bow = !!this.meta.bow; // (v0.18: a bow in the left hand, see archery)
    // 二刀流 (v0.6): a second sword in the left hand. The left side keeps its own swing / guard / grip state (L), in the
    // right hand's terms, and is mirrored onto the left arm
    this.dual = !!(this.meta.hasWeapon2 && b.weapon2 && b.handL && this.oneGrip);
    if (this.dual) {
      const s2 = this.meta.sheath2; this.sh2 = s2 && b.sheath2 && this.sh ? { ...s2, q: new THREE.Quaternion(...s2.q) } : null; if (this.sh2 && this.hold.flip) this.sh2.q.multiply(FLIP_Y);
      this.L = { H: new THREE.Vector3(), Q: new THREE.Quaternion(), P: new THREE.Vector3(), W: 0, now: null, base: null, gEnd: { h: new THREE.Vector3(), q: new THREE.Quaternion() }, wr: [0, 0, 0], hj: null, fitW: 0, wb: null, pend: null, ikT: new THREE.Vector3(), spinW: 0, spinY: 0 };
      this.motionSet = 'dual'; this.guard = GUARD.dual; this.guardL = GUARD.dualL;
      if (b.weapon2.parent !== b.handL) { b.handL.add(b.weapon2); b.weapon2.position.copy(b.weapon2.userData.rest); b.weapon2.scale.set(1, 1, 1); }
    }
  }
  play(name, o = {}) {
    let d = BIPED_ACTIONS[name]; if (!d) return null;
    if (this.shield && d.alt && d.alt.shield) d = (this.wall && d.alt.holy) || d.alt.shield; // a shield has its own parry
    else if (this.altSet && d.alt && d.alt[this.altSet]) d = d.alt[this.altSet];
    if (d.bare && !this.armed) d = d.bare; // 体術 with the weapon put away (v0.13): its own arms
    const user = o.onEvent; let c = null;
    c = this.act.start(d, { ...o, onEvent: (ev, i) => { if (c) this.actEvent(c, ev); if (user) user(ev, i); } });
    c.name = name; c.from = !d.keep && !c.loop && this.lastCh ? { ...this.lastCh } : null;
    c.swFrom = d.sw && this.swNow ? { h: this.swNow.h.clone(), q: this.swNow.q.clone() } : null;
    if (c.swFrom && d.swSym) { const K = swKeys(d); if (edgeDot(c.swFrom.q, K[1].q) < 0) c.swFrom.q.multiply(FLIP_Y); }
    if (this.dual && this.sh2 && !d.stow && !d.grab && !this.L.wb && !this.L.pend && (this.b.weapon2.parent === this.b.sheath2) === this.armed) this.setArmedL(this.armed); // (a sheathe / draw cut short: the left sword catches up)
    c.swFromL = this.dual && (d.swL || d.sw) && this.L.now ? { h: this.L.now.h.clone(), q: this.L.now.q.clone() } : null;
    return c;
  }
  actEvent(c, ev) {
    if (!this.sh) return;
    if (ev === 'stow' && this.armed) this.pend = { mode: 'stow', c };
    else if (ev === 'grab' && !this.armed) this.pend = { mode: 'out', c };
    // the left hand's sword: its own beat (stow2 / grab2), or with the right one when the motion has none
    if (this.dual && this.sh2) {
      const L = this.L, w2 = this.b.weapon2, own = !!(c.def.stow2 || c.def.grab2);
      if ((ev === 'stow2' || (ev === 'stow' && !own)) && w2.parent !== this.b.sheath2) L.pend = { mode: 'stow', c };
      else if ((ev === 'grab2' || (ev === 'grab' && !own)) && w2.parent === this.b.sheath2) L.pend = { mode: 'out', c };
    }
  }
  // the player's empty hands (v0.13): closed for the blows of 体術, open otherwise
  setFists(on) { const b = this.b; for (const s of ['R', 'L']) if (b['fist' + s]) { b['fist' + s].scale.setScalar(on ? 1 : 1e-4); b['open' + s].scale.setScalar(on ? 1e-4 : 1); } }
  // put the weapon away / take it out with the weapon type's own motion; setArmed switches instantly (no motion)
  get canSheathe() { return !!this.sh; }
  get sheathing() { const c = this.act.cur; return !!(c && c.def.stow); }
  get drawing() { const c = this.act.cur; return !!(c && c.def.grab); }
  sheathe(o = {}) { if (!this.sh || !this.armed || this.wb) return null; return this.play(this.carryClip('sheathe_'), o); }
  draw(o = {}) { if (!this.sh || this.armed) return null; return this.play(this.carryClip('draw_'), o); }
  // the weapon type's own motion, or its variant for another carry spot (v0.6.1: e.g. 'draw_sword_back')
  carryClip(pre) { const n = pre + this.motionSet; return this.sh.alt && BIPED_ACTIONS[n + '_' + this.sh.alt] ? n + '_' + this.sh.alt : n; }
  setArmed(on) {
    if (!this.sh) return; const b = this.b, w = b.weapon;
    this.armed = on; this.armW = on ? 1 : 0; this.wb = null; this.pend = null; this.twoW = 0;
    if (on) { b.handR.add(w); w.position.copy(w.userData.rest); } else { b.sheath.add(w); w.position.set(0, 0, 0); w.quaternion.copy(this.sh.q); }
    w.scale.set(1, 1, 1);
    this.setArmedL(on);
  }
  setArmedL(on) {
    if (!this.dual || !this.sh2) return; const b = this.b, w2 = b.weapon2; this.L.wb = null; this.L.pend = null;
    if (on) { b.handL.add(w2); w2.position.copy(w2.userData.rest); } else { b.sheath2.add(w2); w2.position.set(0, 0, 0); w2.quaternion.copy(this.sh2.q); }
    w2.scale.set(1, 1, 1);
  }
  stop() { this.act.cur = null; }
  // let the current action go over t seconds (its pose blends into whatever the body does now)
  fade(t = 0.12) { const c = this.act.cur; if (c && !c.fade) { c.fade = t; c.fadeT = t; } }
  get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); }
  // a blow taken on the guard: the arms give a little and the body rocks back, then the guard settles again
  block(k = 1) { this.blockT = 1; this.blockK = clamp(k, 0.3, 1.4); }
  die() { this.deadT = 0; this.act.cur = null; }
  trailActive() { const c = this.act.cur; if (!c || !c.def.trail) return false; const u = c.map ? this.act.pt(c, c.u) : c.u; return u >= c.def.trail[0] && u <= c.def.trail[1]; }
  // the left hand's blade (二刀流): its own window, or the right one's when it mirrors the right hand
  trailActiveL() { const c = this.act.cur; if (!c || !this.dual) return false; const tr = c.def.trailL || (c.def.swL ? null : c.def.trail); if (!tr) return false; const u = c.map ? this.act.pt(c, c.u) : c.u; return u >= tr[0] && u <= tr[1]; }
  update(dt, st = {}) {
    const b = this.b, s = this.s, M = this.meta; this.t += dt;
    const speed = st.speed || 0;
    this.runAmt = damp(this.runAmt, st.guard ? 0 : clamp((speed - 1.8) / 1.0, 0, 1), 6, dt); // guarding: short shuffling steps
    this.walkW = damp(this.walkW, clamp(speed / 1.2, 0, 1), 10, dt);
    this.airW = damp(this.airW, st.air ? 1 : 0, 14, dt);
    const ra = this.runAmt, ww = this.walkW;
    const w = this.t * TAU * this.breath, br = Math.sin(w), a = this.amp;
    this.lookT -= dt; if (this.lookT <= 0) { this.lookT = 2 + Math.random() * 4; this.lookTarget = (Math.random() - 0.5) * 0.7; }
    this.look = damp(this.look, (this.lookTarget || 0) * (1 - ww), 2, dt);
    // weapon direction in model space (angle about x: 0 = up, PI/2 = forward, PI = down); the wrist keeps it there
    // weapon in hand (aw = 1) or put away (aw = 0: both hands free, the arms swing like an unarmed person's)
    this.armW = M.hasWeapon ? damp(this.armW, this.armed ? 1 : 0, 7, dt) : 0;
    const aw = this.armW, ST = this.stance;
    const aimWeapon = (c, W) => this.weaponRest - W - c.pelvis - c.torso - c.upperArmF - c.foreArmF;
    // ---- idle: relaxed ready stance, blade lowered forward (two-handed weapons held in front of the body)
    const out = this.meta.armOut || 0; // (hanging arms keep clear of a wide skirt or the tails of a coat)
    const ch = {
      torso: -0.03 + br * 0.012 * a[0], head: 0.03 + Math.sin(w - 0.7) * 0.026 * a[1],
      upperArmF: lerp(0.05, ST.uF, aw) + Math.sin(w - 0.35) * 0.03, foreArmF: lerp(0.2, ST.fF, aw) + Math.sin(w - 0.6) * 0.035 * a[2],
      upperArmB: -0.06 + Math.sin(w - 0.15) * 0.04 * a[1], foreArmB: 0.28 + Math.sin(w - 0.45) * 0.045,
      weapon: 0, rootY: -0.008 * s + br * 0.002 * s, rootX: 0, pelvis: br * 0.006, handYaw: ST.yaw * aw,
      footF: 0.06 * s, footB: -0.06 * s, liftF: 0, liftB: 0, pitchF: 0, pitchB: 0, toeF: 0, toeB: 0,
      twist: 0, armZ: lerp(0.12 + out, ST.z, aw) + Math.sin(w - 0.2) * 0.02, armLZ: 0.12 + out + Math.sin(w - 0.9) * 0.02, hipYaw: 0, hipRoll: 0, hipX: 0, hipTurn: 0, spinW: 0, spinY: 0,
      sideF: 0, sideB: 0, lean: 0, // feet out to the side (+ = to the right), the upper body leaning sideways (+ = to the right)
      handYawL: 0, weaponL: 0, spinWL: 0, spinYL: 0, // (二刀流: the left hand's wrist yaw / blade pitch / turns in the hand)
    };
    ch.weapon = aimWeapon(ch, ST.W + Math.sin(w - 1.0) * 0.04);
    // ---- locomotion: a gait cycle that blends from a walk (long stance, heel strike, rolling over the foot) to a run
    // (short stance, flight phase, heel kick, knee drive, forefoot landing). A planted foot moves back at exactly the
    // body's speed and rolls about its heel / the ball of the foot, so feet never slide.
    if (ww > 0.001) {
      const ri = clamp((speed - 2) / 4, 0, 1), fast = clamp((speed - 6.2) / 3.5, 0, 1); // jog .. sprint, faster still
      // walking: the stride is limited by the leg's reach (short legs => quick steps); running: 3.2..3.7 steps a second,
      // the stride grows with speed while the ground contact stays within reach, so faster running = longer flight
      const cad = lerp(3.2, 3.7, clamp((speed - 2.5) / 3.5, 0, 1)) + 0.3 * fast;
      const sRun = Math.max(1.1 * s, 2 * speed / cad), dRun = Math.min(0.42 * sRun, 0.6 * s);
      const stride = lerp(0.98 * s, sRun, ra); // metres per cycle (two steps)
      const duty = lerp(0.6, dRun / sRun, ra); // share of the cycle a foot is on the ground
      this.phase = (this.phase + speed * dt / stride) % 1;
      const p = this.phase, D = duty * stride, zOn = D * lerp(0.44, 0.38, ra), zOff = zOn - D;
      const ball = 0.085 * s, hb = 0.05 * s, FH = M.footH;
      // ankle offset (dz, dy) when the foot pitches about its heel (pitch > 0, toes up) or the ball (pitch < 0)
      const roll = (pt) => (pt >= 0 ? [-hb * (1 - Math.cos(pt)) - FH * Math.sin(pt), FH * (Math.cos(pt) - 1) + hb * Math.sin(pt)] : [ball * (1 - Math.cos(pt)) - FH * Math.sin(pt), FH * (Math.cos(pt) - 1) - ball * Math.sin(pt)]);
      const pOn = lerp(0.3, -0.06, ra), pOff = lerp(-0.6, lerp(-0.7, -0.85, ri), ra), pMid = lerp(-0.15, lerp(-0.3, -0.38, ri), ra);
      const rOn = roll(pOn), rOff = roll(pOff);
      const H = lerp(0.065, lerp(0.17, 0.34, ri), ra) * s, kH = lerp(0.9, lerp(0.75, 0.62, ri), ra);
      const leg = (q) => { // q = 0: this foot lands
        if (q < duty) {
          const u = q / duty;
          const pitch = pOn * (1 - smoothstep(0, lerp(0.18, 0.22, ra), u)) + pOff * smoothstep(lerp(0.62, 0.45, ra), 1, u);
          const r = roll(pitch);
          return [zOn - D * u + r[0], r[1], pitch, pitch < 0 ? -pitch : 0];
        }
        const u = (q - duty) / (1 - duty);
        const e = smoothstep(0.08 * ra, 1 - 0.04 * ra, u);
        const z = lerp(zOff + rOff[0], zOn + rOn[0], e) + ra * ri * 0.05 * s * Math.sin(Math.PI * smoothstep(0.55, 1, u));
        const y = rOff[1] * (1 - smoothstep(0, 0.35, u)) + H * Math.sin(Math.PI * Math.pow(u, kH)) + rOn[1] * smoothstep(0.7, 1, u);
        const pitch = lerp(lerp(pOff, pMid, smoothstep(0, 0.4, u)), pOn, smoothstep(0.62, 1, u));
        return [z, y, pitch, -pOff * (1 - smoothstep(0, 0.25, u))];
      };
      const R = leg(p), Lg = leg((p + 0.5) % 1);
      const c = TAU * p, cl = TAU * (p - 0.045); // arms follow the legs a moment later
      const step = (p * 2) % 1; // 0 = a foot lands
      const bounce = lerp(-Math.cos(TAU * (step - 0.06)) * 0.02, -Math.cos(TAU * (step - duty)) * lerp(0.024, 0.032, ri), ra) * s;
      const lean = lerp(0.04, lerp(0.09, 0.2, ri), ra) + 0.06 * fast;
      const swing = lerp(0.3, lerp(0.48, 0.68, ri), ra), elbow = lerp(0.3, lerp(1.2, 1.35, ri), ra);
      const shield = this.shield ? 0.6 : 1;
      const loc = {
        torso: -lean - ra * 0.03 * Math.cos(TAU * (step - duty)), head: lean * 0.75 + 0.02 + Math.sin(TAU * step - 0.9) * 0.015,
        upperArmB: lerp(0.02, 0.18, ra) + swing * shield * Math.cos(cl), foreArmB: (this.shield ? Math.max(elbow, 0.9) : elbow) + lerp(0.12, 0.35, ra) * Math.max(0, Math.cos(cl)),
        upperArmF: lerp(lerp(0.02, 0.18, ra) - swing * Math.cos(cl), lerp(-0.02, lerp(-0.18, -0.3, ri), ra) - lerp(0.16, 0.22, ra) * Math.cos(cl), aw),
        foreArmF: lerp(elbow + lerp(0.12, 0.35, ra) * Math.max(0, -Math.cos(cl)), lerp(0.32, 0.45, ra), aw),
        weapon: 0, rootY: lerp(-0.022, lerp(-0.035, -0.045, ri), ra) * s + bounce, handYaw: lerp(-0.22, -0.55, ra) * aw, rootX: 0, pelvis: 0,
        footF: R[0], footB: Lg[0], liftF: R[1], liftB: Lg[1], pitchF: R[2], pitchB: Lg[2], toeF: R[3], toeB: Lg[3],
        twist: 0, armZ: lerp(lerp(0.12 + out, 0.2 + out * 0.8, ra), lerp(0.15 + out, 0.3, ra), aw), armLZ: lerp(0.12 + out, 0.2 + out * 0.8, ra),
        hipYaw: lerp(0.1, lerp(0.12, 0.16, ri), ra) * Math.cos(c), hipRoll: -lerp(0.05, 0.03, ra) * Math.cos(TAU * (p - duty / 2)), hipX: -lerp(0.018, 0.007, ra) * s * Math.cos(TAU * (p - duty / 2)),
      };
      loc.weapon = aimWeapon(loc, lerp(2.2, lerp(2.3, 2.4, ri), ra)); // blade forward-down (running: turned out, clear of the legs)
      for (const k in loc) ch[k] = lerp(ch[k], loc[k], ww);
    }
    // guard: the stance (knees bent, feet staggered, shoulders turned); the weapon arm, the blade and the off hand are
    // placed by IK further down. Walking in guard keeps the gait's feet (short shuffling steps).
    this.guardW = damp(this.guardW, st.guard && this.armed ? 1 : 0, 16, dt);
    if (this.guardW > 0.001) {
      const g = this.guardW, GB = this.guard.body;
      for (const k in GB) {
        let v = GB[k] * (SCALED(k) ? s : 1);
        if (k.startsWith('foot') || k.startsWith('pitch') || k.startsWith('toe')) v = lerp(v, ch[k], ww); else if (k === 'rootY') v += ch.rootY * ww;
        ch[k] = lerp(ch[k], v, g);
      }
      ch.handYaw *= 1 - g; ch.torso += br * 0.012 * g; ch.head -= br * 0.008 * g;
    }
    // a blow taken on the guard: a quick push back, then the guard settles again (blockT runs 1 -> 0)
    let bk = 0;
    if (this.blockT > 0) {
      const t = 1 - this.blockT; bk = this.blockK * (t < 0.14 ? Math.sin((t / 0.14) * Math.PI / 2) : Math.pow(1 - (t - 0.14) / 0.86, 2));
      this.blockT = Math.max(0, this.blockT - dt / 0.34);
      ch.torso += 0.2 * bk; ch.head += 0.1 * bk; ch.rootX -= 0.06 * bk * s; ch.rootY -= 0.025 * bk * s; ch.twist -= 0.06 * bk;
    }
    // airborne (jump): one knee drawn up, toes pointed
    if (this.airW > 0.001) { const g = this.airW; const ap = { handYaw: -0.15 * aw, torso: -0.12, upperArmF: 0.7, foreArmF: 0.9, upperArmB: 0.9, foreArmB: 0.8, footF: 0.14 * s, footB: -0.1 * s, liftF: 0.32 * s, liftB: 0.16 * s, pitchF: -0.3, pitchB: -0.5, toeF: 0, toeB: 0, rootY: 0, hipYaw: 0, hipRoll: 0, hipX: 0 }; for (const k in ap) ch[k] = lerp(ch[k], ap[k], g); }
    // 二刀流: the left arm holds its sword the way the right one does (mirrored); the actions and the swings below
    // move it from there
    // (only with the swords in hand: put away, the arms swing in turn like anyone's, v0.6.1)
    if (this.dual) { const m = aw; ch.upperArmB = lerp(ch.upperArmB, ch.upperArmF, m); ch.foreArmB = lerp(ch.foreArmB, ch.foreArmF, m); ch.armLZ = lerp(ch.armLZ, ch.armZ, m); ch.handYawL = ch.handYaw * m; ch.weaponL = ch.weapon; }
    const aimWeaponL = (c, W) => this.weaponRest - W - c.pelvis - c.torso - c.upperArmB - c.foreArmB;
    // actions
    const c = this.act.update(dt); this.setFists(!!(c && c.def.fist && c.u > 0.04 && c.u < 0.9));
    let yaw = 0, ikR = 0, ikL = 0, ik2 = 0, twoOv;
    if (c) {
      const wg = this.act.weight(c), D = c.def, T = D.tracks, u = c.map ? this.act.pt(c, c.u) : c.u, end = c.map ? 3 : 1, from = D.keep ? null : c.from, add = D.add;
      const base = this._base || (this._base = {}); Object.assign(base, ch); base.aim = this.weaponRest - ch.weapon - ch.pelvis - ch.torso - ch.upperArmF - ch.foreArmF; base.aimL = this.weaponRest - ch.weaponL - ch.pelvis - ch.torso - ch.upperArmB - ch.foreArmB;
      // upper-body actions (sheathe, draw) leave the legs and hips to the gait
      if (!D.upper) for (const k of ['pitchF', 'pitchB', 'toeF', 'toeB', 'hipYaw', 'hipRoll', 'hipX']) ch[k] *= 1 - wg;
      if (!T.handYaw) ch.handYaw *= 1 - wg;
      const smp = (tr, k) => {
        if (add && add[k]) return evalK(tr, u);
        const sc = SCALED(k) ? s : 1; const v0 = from && from[k] !== undefined ? from[k] / sc : undefined;
        const vN = !D.keep && tr[tr.length - 1][0] >= end - 1e-6 && base[k] !== undefined ? base[k] / sc : undefined;
        return evalK(tr, u, v0, vN) * sc;
      };
      for (const k in T) { if (SPECIAL[k]) continue; const v = smp(T[k], k); if (add && add[k]) ch[k] = (ch[k] ?? 0) + (k.startsWith('spin') ? v : v * wg); else ch[k] = lerp(ch[k] ?? 0, v, wg); }
      const X = EXTRA[c.name]; if (X) for (const k in X) ch[k] = lerp(ch[k] ?? 0, smp(X[k], k), wg);
      // a shield stays up in front while the sword arm works (the off arm's counter-swing is kept small)
      if (this.shield && D.sw) { const k = 0.7 * wg; ch.upperArmB = lerp(ch.upperArmB, 0.95, k); ch.foreArmB = lerp(ch.foreArmB, 1.05, k); ch.armLZ = lerp(ch.armLZ, 0.02, k); }
      if (T.aim) ch.weapon = lerp(ch.weapon, aimWeapon(ch, smp(T.aim, 'aim')), wg);
      if (T.aimL) ch.weaponL = lerp(ch.weaponL, aimWeaponL(ch, smp(T.aimL, 'aimL')), wg);
      if (T.ik) ikR = evalK(T.ik, u) * wg; if (T.ikL) ikL = evalK(T.ikL, u) * wg; if (T.two) twoOv = evalK(T.two, u); if (T.ik2) ik2 = evalK(T.ik2, u) * wg;
      // a shield's parry moves the raised shield (offsets to the guard's off-hand target, [right, forward, up])
      if (T.shF) this.offAdd.set(-evalK(T.shR, u), evalK(T.shU, u), evalK(T.shF, u)).multiplyScalar(wg); else this.offAdd.set(0, 0, 0);
      if (D.sw) this.evalSwing(c, D, u, D.swArm ? wg * this.armW : wg); // swArm: only with the weapon in hand (put away, the arms swing free)
      if (this.dual && (D.swL || D.sw)) this.evalSwingL(c, D, u, D.swArm ? wg * this.armW : wg);
      if (D.spin) { const [s0, s1, n] = D.spin; const uu = c.u; if (uu > s0 && uu < s1) yaw = ((uu - s0) / (s1 - s0)) * TAU * Math.ceil(n / 2); }
    }
    if (!c || !c.def.sw) this.swW = 0;
    if (this.dual && (!c || !(c.def.sw || c.def.swL))) this.L.W = 0;
    if (!c) this.offAdd.set(0, 0, 0);
    // the guard's weapon arm and blade: a swing held still (IK), under any swing that plays over it (a parry)
    const actSw = this.swW, gw = b.weapon && this.armed && !this.wb ? this.guardW : 0;
    if (gw > 0.001) {
      const G = guardFrame(this.guard);
      this.gH.copy(G.h); this.gH.y += Math.sin(w - 0.5) * 0.006;
      if (bk) { this.gH.z -= 0.11 * bk; this.gH.y += 0.035 * bk; }
      if (actSw > 0.001) { _v.copy(this.swH); this.swH.copy(this.gH).lerp(_v, actSw); _qa.copy(this.swQ); this.swQ.copy(G.q).slerp(_qa, actSw); _v.copy(this.swP); this.swP.copy(G.p).lerp(_v, actSw).normalize(); this.swW = actSw + (1 - actSw) * gw; }
      else { this.swH.copy(this.gH); this.swQ.copy(G.q); this.swP.copy(G.p); this.swW = gw; }
    }
    // 二刀流: the left blade crossed over the right one (the left hand's guard, mirrored)
    const L = this.L, actSwL = this.dual ? L.W : 0, gwL = this.dual && b.weapon2.parent === b.handL && !L.wb ? this.guardW : 0;
    if (gwL > 0.001) {
      const G = guardFrame(this.guardL);
      _v.copy(G.h); _v.y += Math.sin(w - 0.8) * 0.006; if (bk) { _v.z -= 0.1 * bk; _v.y += 0.03 * bk; }
      if (actSwL > 0.001) { L.H.lerpVectors(_v, L.H, actSwL); _qa.copy(L.Q); L.Q.copy(G.q).slerp(_qa, actSwL); _v2.copy(L.P); L.P.copy(G.p).lerp(_v2, actSwL).normalize(); L.W = actSwL + (1 - actSwL) * gwL; }
      else { L.H.copy(_v); L.Q.copy(G.q); L.P.copy(G.p); L.W = gwL; }
    }
    this.yaw = yaw;
    const walkTwist = ch.hipYaw; // gait pelvis yaw (faded out during actions)
    if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.torso += 0.28 * k; ch.head += 0.38 * k; ch.upperArmF -= 0.25 * k; ch.upperArmB += 0.45 * k; ch.rootX -= 0.06 * k * s; ch.rootY -= 0.03 * k * s; ch.twist += 0.25 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.32); }
    let dead = 0;
    if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = 1 - Math.pow(1 - this.deadT, 3); ch.torso += 0.5 * dead; ch.head += 0.4 * dead; ch.upperArmF += 1.0 * dead; ch.upperArmB += 1.3 * dead; }
    // ---- apply to joints
    const R = (bone) => bone.userData.rest;
    b.root.rotation.set(-1.35 * dead, 0, 0);
    b.hips.position.set(ch.hipX, R(b.hips).y + ch.rootY, ch.rootX);
    // the pelvis turns first in a swing (hipTurn) and the chest follows (twist = the shoulders' total turn)
    const hipYaw = walkTwist + ch.hipTurn, tw = ch.twist - ch.hipTurn;
    b.hips.rotation.set(-ch.pelvis, hipYaw, ch.hipRoll);
    b.spine.rotation.set(-ch.torso * 0.55, -walkTwist * 1.5 + tw * 0.6, -ch.hipRoll * 0.6 + ch.lean * 0.55);
    b.chest.rotation.set(-ch.torso * 0.45, -walkTwist * 0.25 + tw * 0.4, -ch.hipRoll * 0.3 + ch.lean * 0.4);
    b.neck.rotation.set(-ch.head * 0.35, -ch.twist * 0.3 + this.look * 0.4 + walkTwist * 0.35, -ch.lean * 0.45);
    b.head.rotation.set(-ch.head * 0.65 + (1 - ww) * Math.sin(w * 0.5) * 0.02, -ch.twist * 0.3 + this.look * 0.6 + walkTwist * 0.4, Math.sin(w * 0.7 + 1) * 0.02 * (1 - ww));
    b.armR.rotation.set(-ch.upperArmF, 0, -ch.armZ); b.foreR.rotation.set(-ch.foreArmF, 0, 0); b.handR.rotation.set(0, ch.handYaw + (this.oneGrip ? 0 : ch.spinY), 0); this.spinW = ch.spinW; this.spinY = ch.spinY; // one hand on the grip: the weapon turns in the hand, not the hand
    b.armL.rotation.set(-ch.upperArmB, 0, ch.armLZ); b.foreL.rotation.set(-ch.foreArmB, 0, 0);
    if (this.dual) { b.handL.rotation.set(0, -ch.handYawL, 0); L.spinW = ch.spinWL; L.spinY = ch.spinYL; }
    // legs: 2-bone IK in the sagittal (z, y) plane; the foot pitches (heel strike / push-off) and the toes bend
    if (!M.longSkirt) {
      const hipH = R(b.hips).y + ch.rootY + (b.thighR.userData.rest.y);
      for (const [side, f, lift, pitch, toe, lat] of [['R', ch.footF, ch.liftF, ch.pitchF, ch.toeF, ch.sideF], ['L', ch.footB, ch.liftB, ch.pitchB, ch.toeB, ch.sideB]]) {
        const th = b['thigh' + side], sn = b['shin' + side], ft = b['foot' + side], tb = b['toe' + side];
        const L1 = M.thigh, L2 = M.shin;
        const sd = side === 'R' ? -1 : 1, hx = Math.abs(th.userData.rest.x);
        let dz = f - ch.rootX + sd * hx * Math.sin(hipYaw), dy = (lift + M.footH) - (hipH + sd * hx * Math.sin(ch.hipRoll)); // foot target relative to the (yawed, rolled) hip joint
        // a foot placed out to the side (sideF / sideB, + = right; model +x is the left): the leg's plane swings out about
        // the hip (abduction ab) and the sagittal IK below works within that plane
        const dx = -(lat || 0), ab = dx ? Math.atan2(dx, -dy) : 0; if (dx) dy = -Math.hypot(dx, dy);
        let D = Math.hypot(dz, dy); const maxD = (L1 + L2) * 0.999; if (D > maxD) { dz *= maxD / D; dy *= maxD / D; D = maxD; } D = Math.max(D, Math.abs(L1 - L2) + 0.01);
        const ux = dz / D, uy = dy / D; const aa = (L1 * L1 - L2 * L2 + D * D) / (2 * D); const hh = Math.sqrt(Math.max(0, L1 * L1 - aa * aa));
        const kz = ux * aa - uy * hh, ky = uy * aa + ux * hh; // knee forward
        const thighAng = Math.atan2(kz, -ky); // angle from straight down, forward positive
        const shinAng = Math.atan2(dz - kz, -(dy - ky)) - thighAng;
        const hipPitch = -ch.pelvis;
        const inward = (side === 'R' ? -1 : 1) * (0.02 - 0.05 * ra * ww); // running feet land closer to the midline
        th.rotation.order = 'ZXY'; th.rotation.set(-thighAng - hipPitch, -hipYaw * 0.6, inward - ch.hipRoll + ab);
        sn.rotation.set(-shinAng, 0, 0);
        ft.rotation.set(thighAng + shinAng - pitch, 0, -ab);
        if (tb) tb.rotation.set(-toe, 0, 0);
        if (dead) { th.rotation.x -= 0.6 * dead; sn.rotation.x += 0.9 * dead; }
      }
    }
    // weapon (in hand / sheathed / moving between), then the arm IK: the hand onto the hilt while sheathing / drawing,
    // the off hand on the scabbard's mouth or on a two-handed grip
    this.stanceW = ST.q ? aw * (1 - ww) * (1 - this.guardW) * (1 - this.airW) * (c ? 1 - (c.def.sw ? this.swW : this.act.weight(c)) : 1) : 0; // a swing hands the blade back to the guard as it fades
    this.placeWeapon(dt, ch);
    if (this.swW > 0.001) this.applySwing();
    if (ikR > 0.001 && this.sh) {
      this.ikRight(ikR, c);
      if (c && c.def.stow && b.weapon.parent === b.handR) { // line the blade up with the scabbard as the hand arrives
        b.handR.getWorldQuaternion(_qa).invert(); b.sheath.getWorldQuaternion(_qb).multiply(this.sh.q);
        b.weapon.quaternion.slerp(_qa.multiply(_qb), ikR * ikR);
      }
    }
    if (this.oneGrip && b.weapon) this.fitWrist(dt, this.sh ? ikR : 0);
    if (this.dual) { // the left hand and its sword: in its scabbard / on the way / in hand, its swing, its grip
      this.placeWeapon2(dt, ch);
      if (L.W > 0.001) this.applySwingL();
      if (ik2 > 0.001 && this.sh2) this.ikLeft2(ik2, c);
      this.fitWristL(dt, this.sh2 ? ik2 : 0);
    }
    // the off hand in guard: its palm against the blade's back, or the shield / a fist raised in front. A swing that
    // needs the arm (a parry's follow-through) takes it away; a shield's parry keeps it and moves it (offAdd)
    this.offW = gw * (c && c.def.keepOff ? 1 : 1 - actSw);
    if (this.offW > 0.001 && this.twoGrip === undefined && this.guard.offP) {
      const G = guardFrame(this.guard), pole = [G.offP.x, G.offP.y, G.offP.z];
      if (G.off) {
        _v2.copy(G.off).add(this.offAdd); if (bk) { _v2.z -= 0.09 * bk; _v2.y += 0.02 * bk; }
        b.root.updateWorldMatrix(true, false); b.root.localToWorld(this.fromPath(_v2));
        this.ik2(b.armL, b.foreL, _v2, pole, this.offW, 0.03);
      } else if (this.guard.palm) { b.weapon.updateWorldMatrix(true, false); _v2.set(-0.035, this.guard.palm * M.weaponLen, 0).applyMatrix4(b.weapon.matrixWorld); this.ik2(b.armL, b.foreL, _v2, pole, this.offW, 0.05, true); }
    }
    // a raised shield turns its face to the front (it swivels on the strap); a shield's parry turns it outward as it beats
    if (b.shield && this.shield) {
      const sf = Math.max(this.offW, ch.shieldF || 0); // (a clip can turn it to the front too: 聖盾突, v0.6.1)
      if (sf > 0.001) {
        _v2.set(this.offAdd.x * 2.4, 0.2, 1).normalize(); _v3.set(0, 1, 0).addScaledVector(_v2, -_v2.y).normalize(); _v4.crossVectors(_v2, _v3);
        _m4.makeBasis(_v2, _v3, _v4); _qb.setFromRotationMatrix(_m4); b.root.getWorldQuaternion(_qa).multiply(_qb);
        b.foreL.updateWorldMatrix(true, false); b.foreL.getWorldQuaternion(_sq).invert().multiply(_qa);
        b.shield.quaternion.identity().slerp(_sq, sf);
      } else b.shield.quaternion.identity();
    }
    if (this.twoGrip !== undefined) {
      const free = c && (c.def.free || c.def.stow || c.def.grab);
      const twoT = this.armed && !this.wb && !this.pend ? (twoOv !== undefined ? twoOv : free ? 0 : (1 - ww * 0.9 * (1 - this.guardW)) * (1 - this.airW)) : 0;
      this.twoW = damp(this.twoW, twoT, twoOv !== undefined ? 22 : 12, dt);
      if (this.twoW > 0.001) { b.weapon.updateWorldMatrix(true, false); _v2.set(0, this.twoGrip, 0).applyMatrix4(b.weapon.matrixWorld); this.ik2(b.armL, b.foreL, _v2, [0.45, -0.85, -0.1], this.twoW, 0.035, true); }
    }
    if (ikL > 0.001 && this.sh && this.sh.mouth != null) { b.sheath.updateWorldMatrix(true, false); _v2.set(0, this.sh.mouth, 0).applyQuaternion(this.sh.q).applyMatrix4(b.sheath.matrixWorld); this.ik2(b.armL, b.foreL, _v2, [0.75, -0.25, -0.6], ikL, 0.03); }
    const LC = this.lastCh || (this.lastCh = {}); Object.assign(LC, ch); LC.aim = this.weaponRest - ch.weapon - ch.pelvis - ch.torso - ch.upperArmF - ch.foreArmF; LC.aimL = this.weaponRest - ch.weaponL - ch.pelvis - ch.torso - ch.upperArmB - ch.foreArmB; LC.spinW = 0; LC.spinY = 0; LC.spinWL = 0; LC.spinYL = 0;
    if (this.bow) this.archery(ch);
    this.measureSwing(); if (this.dual) this.measureSwingL();
    // footsteps (for dust and sounds): a foot touches down
    const prevF = this._contactF ?? ch.liftF; this.stepped = ww > 0.5 && speed > 1 && ((prevF > 0.01 && ch.liftF <= 0.01) || ((this._contactB ?? ch.liftB) > 0.01 && ch.liftB <= 0.01)); this._contactF = ch.liftF; this._contactB = ch.liftB;
    // secondary motion
    this.vx = damp(this.vx, clamp(speed / 6, 0, 1), 6, dt);
    const flutter = Math.sin(this.t * 9.5) * 0.06 * this.vx + Math.sin(this.t * 1.9) * 0.03;
    const body = ch.torso + ch.pelvis;
    const bob = ch.rootY / s;
    b.hair1.rotation.set(this.sHair.step(0.15 + 0.45 * this.vx + (ch.head - 0.03) * 0.8 - flutter + bob * 2 + this.airW * 0.3, dt), Math.sin(this.t * 1.3) * 0.05 - walkTwist * 0.4, 0);
    b.hair2.rotation.set(this.sHair2.step(0.1 + 0.3 * this.vx - flutter * 0.8 - bob * 1.5, dt), 0, 0);
    b.cape.rotation.set(this.sCape.step(0.05 + 0.58 * this.vx + body * 0.45 - flutter * 1.4 + this.airW * 0.4 + dead * 0.4, dt), -walkTwist * 0.5, 0);
    b.tail.rotation.set(this.sTail.step(0.04 + 0.3 * this.vx + ch.pelvis * 0.8 - flutter * 0.7 - bob * 1.2 + (c ? ch.torso * 0.4 : 0), dt), walkTwist * 0.3, 0);
    if (b.tail2) b.tail2.rotation.set(this.sTail2.step(0.03 + 0.2 * this.vx - flutter * 0.9 - bob * 2 + this.airW * 0.3, dt), 0, 0);
    b.skirt.rotation.set(this.sSkirt.step(0.12 * this.vx - flutter * 0.5 + ch.pelvis * 0.5 - bob, dt), walkTwist * 0.4, 0);
  }
}

HumanoidAnimator.GUARD = GUARD; // (tuning from the gallery)
// v0.18: an archer. The left arm holds the bow straight ahead (ch.bow), upright; the right hand comes to the string (ch.nock) and draws it back
// to the cheek (ch.draw); the arrow is on the string as long as the hand is. The knife is at the belt until a clip asks for it (ch.knife).
// this.pitch: how far up (+) or down the arrow points
HumanoidAnimator.prototype.archery = function (ch) {
  const b = this.b, M = this.meta, w = clamp(ch.bow || 0, 0, 1), n = clamp(ch.nock || 0, 0, 1), dr = clamp(ch.draw || 0, 0, 1.1), kn = (ch.knife || 0) > 0.5, up = clamp(this.pitch || 0, -0.5, 0.5);
  b.weapon.scale.setScalar(kn ? 1 : 0.001); b.hilt.scale.setScalar(kn ? 0.001 : 1); b.shaft.scale.setScalar(n > 0.55 && w > 0.5 ? 1 : 0.001); b.nock.position.y = b.nock.userData.rest.y + dr * 0.34;
  b.weapon2.rotation.set(-0.85 * (1 - w), 0, 0.25 * (1 - w)); if (w < 0.001) return;
  const S = b.hips.position; _v2.set(M.sh * 0.35, S.y + M.shoulderY + Math.sin(up) * 1.2 - 0.02, S.z + Math.cos(up) * 1.2); b.root.updateWorldMatrix(true, true); b.root.localToWorld(_v2); this.ik2(b.armL, b.foreL, _v2, [0.7, -0.6, 0], w, 0);
  // the hand on the grip: the arrow (-y of the hand) straight ahead, the bow upright (z of the hand), leaning a little to the right
  b.root.getWorldQuaternion(_qa).multiply(_qb.setFromEuler(_e.set(-Math.PI / 2 - up, 0, 0))).multiply(_sq.setFromAxisAngle(_wY, 0.16)); b.foreL.updateWorldMatrix(true, false); b.foreL.getWorldQuaternion(_qb).invert(); b.handL.quaternion.slerp(_qb.multiply(_qa), w); if (n < 0.001) return;
  b.handL.updateWorldMatrix(true, true); _v2.setFromMatrixPosition(b.nock.matrixWorld); this.ik2(b.armR, b.foreR, _v2, [-0.75, 0.35, -0.55], n * w, 0.05); b.handR.quaternion.slerp(_qb.identity(), n * w);
};
HumanoidAnimator.prototype.placeWeapon = function (dt, ch) {
  const b = this.b, wpn = b.weapon, sh = this.sh; if (!wpn) return;
  if (this.pend) {
    const p = this.pend, D = p.c.def, dur = p.c.dur; this.pend = null;
    if (p.mode === 'stow') { const [u0, u1, u2] = D.stow; this.reparent(b.sheath); this.wb = { mode: 'stow', t: 0, dA: Math.max(0.02, (u1 - u0) * dur), dB: Math.max(0.02, (u2 - u1) * dur), p0: wpn.position.clone(), q0: wpn.quaternion.clone(), ease: D.stowEase }; this.armed = false; }
    else { const [u0, u1, u2] = D.grab; this.wb = { mode: 'out', t: 0, dB: Math.max(0.02, (u1 - u0) * dur), dA: Math.max(0.02, (u2 - u1) * dur) }; this.armed = true; }
  }
  _e.set(this.weaponRest - ch.weapon + (this.oneGrip ? 0 : ch.spinW), 0, 0); _q.setFromEuler(_e); // the wrist's pose for the weapon in hand
  if (this.hold) _q.multiply(this.hold.roll); // (one hand on the grip: the blade turned as it is held; fitWrist turns the hand and adds the spin)
  const W = this.wb;
  if (!W) {
    if (wpn.parent !== b.handR) return;
    wpn.position.copy(wpn.userData.rest); wpn.quaternion.copy(_q);
    if (this.stanceW > 0.001) { b.handR.getWorldQuaternion(_qa).invert(); this.m.root.getWorldQuaternion(_qb).multiply(this.stance.q); wpn.quaternion.slerp(_qa.multiply(_qb), this.stanceW); } // two-handed guard: the blade points where the stance says
    return;
  }
  W.t += dt;
  const ext = _v.set(0, sh.seat * sh.ins, 0).applyQuaternion(sh.q); // grip position with the blade pulled out of the scabbard
  if (W.mode === 'stow') { // line the blade up with the scabbard's mouth, then slide it home
    if (W.t < W.dA) { const e = EASE[0](W.t / W.dA); wpn.position.lerpVectors(W.p0, ext, e); wpn.quaternion.slerpQuaternions(W.q0, sh.q, e); }
    else { const k = Math.min(1, (W.t - W.dA) / W.dB); const e = W.ease === 'in' ? k * k * k : EASE[0](k); wpn.position.copy(ext).multiplyScalar(1 - e); wpn.quaternion.copy(sh.q); if (k >= 1) this.wb = null; }
  } else if (W.mode === 'out') { // slide out along the scabbard, then the hand takes over
    const k = Math.min(1, W.t / W.dB); wpn.position.copy(ext).multiplyScalar(k * (2 - k)); wpn.quaternion.copy(sh.q);
    if (k >= 1) { this.reparent(b.handR); this.wb = { mode: 'hand', t: 0, dA: W.dA, p0: wpn.position.clone(), q0: wpn.quaternion.clone() }; }
  } else {
    const k = Math.min(1, W.t / W.dA); const e = EASE[0](k); wpn.position.lerpVectors(W.p0, wpn.userData.rest, e); wpn.quaternion.slerpQuaternions(W.q0, _q, e); if (k >= 1) this.wb = null;
  }
};
// the hand's turn on the wrist that holds a weapon at T (the weapon in the forearm's frame) as the hold G says: the exact
// hold, as far as the wrist reaches; beyond, the nearest pose it can take, following on from the last frame's (one found
// afresh is taken only when clearly nearer). st keeps one hand's state (wr: the last pose, hj: the jump smoothing)
function solveHold(st, T, G, w, dt) {
  const d = _wd.copy(_wY).applyQuaternion(T), e = _we.copy(_wA).applyQuaternion(T);
  _wE.setFromQuaternion(_wH.copy(T).multiply(G.qi), 'YXZ');
  const x = _wX; x[0] = _wE.y; x[1] = _wE.x; x[2] = _wE.z; let out = false;
  for (let k = 0; k < 3; k++) { const v = clamp(x[k], WRIST[k][0], WRIST[k][1]); if (v !== x[k]) { out = true; x[k] = v; } }
  if (out) {
    const P = _wP; P[0] = st.wr[0]; P[1] = st.wr[1]; P[2] = st.wr[2];
    if (wristFit(x, d, e, G) > wristFit(P, d, e, G) - 0.1) { x[0] = P[0]; x[1] = P[1]; x[2] = P[2]; }
  }
  st.wr[0] = x[0]; st.wr[1] = x[1]; st.wr[2] = x[2];
  // and the hand never jumps: a hold that changes much faster than the weapon turns is reached over a moment (the
  // handle slips meanwhile)
  wristQ(x, _wH); const F = st.hj || (st.hj = { t: 0, last: new THREE.Quaternion(), raw: new THREE.Quaternion(), lastT: new THREE.Quaternion() });
  const jump = _wH.angleTo(F.raw) - T.angleTo(F.lastT) > 0.4; F.raw.copy(_wH); F.lastT.copy(T);
  if (jump && w > 0.5) F.t = 0.12;
  if (F.t > 0) { const k = Math.min(1, dt / F.t); F.t = Math.max(0, F.t - dt); _wH.copy(_wS.copy(F.last).slerp(_wH, k)); } // (from where the hand is: no jump)
  F.last.copy(_wH); return _wH;
}
// one hand on the grip: the hand turns on the wrist (within reach) so the grip lies across the fist as its hold says, the
// blade staying where the pose put it; the rest is the handle slipping in the fist. Whole turns of the weapon in the
// hand (spinW: end over end, spinY: about the forearm) are added last. Fades in as the hand takes the weapon
HumanoidAnimator.prototype.fitWrist = function (dt, ikR) {
  const b = this.b, wpn = b.weapon, h = b.handR;
  const held = wpn.parent === h;
  this.fitW = damp(this.fitW, held && (!this.wb || this.wb.mode === 'hand') ? 1 : 0, 12, dt);
  const w = held ? this.fitW : Math.max(this.fitW, ikR); // (the hand on the hilt in its scabbard holds it the same way)
  let T = _wT; // the weapon in the forearm's frame
  if (held) T.copy(h.quaternion).multiply(wpn.quaternion);
  else { if (w < 0.001) return; wpn.getWorldQuaternion(_wH); b.foreR.getWorldQuaternion(T).invert().multiply(_wH); }
  if (w > 0.001) h.quaternion.slerp(solveHold(this, T, this.hold, w, dt), w);
  if (!held) return;
  // the weapon in the turned hand: its placement as before, plus the turns in the hand
  wpn.quaternion.copy(h.quaternion).invert().multiply(T);
  if (this.spinY) wpn.quaternion.premultiply(_wS.setFromAxisAngle(_wY, this.spinY));
  if (this.spinW) wpn.quaternion.multiply(_wS.setFromAxisAngle(_wZ, -this.spinW));
  _wS.copy(wpn.quaternion).multiply(this.hold.qi); this.slip = 2 * Math.acos(clamp(Math.abs(_wS.w), 0, 1)); // (how far the handle slipped: QA)
  this.slipB = Math.acos(clamp(_wv.copy(_wY).applyQuaternion(wpn.quaternion).dot(this.hold.b), -1, 1));
};
// move the weapon to another bone keeping its world placement
HumanoidAnimator.prototype.reparent = function (parent) { const w = this.b.weapon; this.m.root.updateWorldMatrix(true, true); parent.attach(w); w.scale.set(1, 1, 1); };
// right hand onto the weapon's hold point; before it is stowed: where that point will be once lined up with the scabbard
HumanoidAnimator.prototype.ikRight = function (w, c) {
  const b = this.b, sh = this.sh, wpn = b.weapon;
  if (wpn.parent === b.sheath) { wpn.updateWorldMatrix(true, false); this.ikTarget.set(0, sh.hold, 0).applyMatrix4(wpn.matrixWorld); }
  else if (c && c.def.stow) { b.sheath.updateWorldMatrix(true, false); this.ikTarget.set(0, sh.hold + sh.seat * sh.ins, 0).applyQuaternion(sh.q).applyMatrix4(b.sheath.matrixWorld); }
  this.ik2(b.armR, b.foreR, this.ikTarget, POLE[sh.kind] || POLE.hipL, w, 0.045);
};
// two-bone arm IK in chest space: the wrist stops endOff short of the target, the elbow bends toward pole
HumanoidAnimator.prototype.ik2 = function (arm, fore, tgtW, pole, w, endOff, fade) {
  const M = this.meta, chest = this.b.chest;
  chest.updateWorldMatrix(true, false); _m4.copy(chest.matrixWorld).invert();
  const T = _v3.copy(tgtW).applyMatrix4(_m4), S = arm.position;
  const dv = _v4.copy(T).sub(S); let L0 = dv.length(); if (L0 < 1e-5) return; dv.divideScalar(L0);
  const a = M.armU, c2 = M.armF; const D = clamp(L0 - endOff, Math.abs(a - c2) + 0.01, (a + c2) * 0.999);
  if (fade) w *= clamp(1 - (L0 - endOff - (a + c2)) / 0.08, 0, 1); // out of reach: let go rather than reach stiffly
  const cosA = clamp((a * a + D * D - c2 * c2) / (2 * a * D), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const n = _v5.set(pole[0], pole[1], pole[2]); n.addScaledVector(dv, -n.dot(dv)); if (n.lengthSq() < 1e-6) n.set(0, 0, 1).addScaledVector(dv, -dv.z); n.normalize();
  const E = _v6.copy(S).addScaledVector(dv, a * cosA).addScaledVector(n, a * sinA), Wr = _v7.copy(S).addScaledVector(dv, D);
  const Y = _v8.copy(S).sub(E).normalize(), Z = _v9.copy(Wr).sub(E); const fl = Z.length(); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  const flex = Math.acos(clamp(-Y.dot(_v5.copy(Wr).sub(E).divideScalar(fl)), -1, 1));
  _m4.makeBasis(_v3.crossVectors(Y, Z), Y, Z); _q.setFromRotationMatrix(_m4);
  arm.quaternion.slerp(_q, w); fore.rotation.set(lerp(fore.rotation.x, -flex, w), 0, 0);
};

// the swing's wrist target / blade orientation / elbow pole at u (the first key starts where the wrist and blade are)
HumanoidAnimator.prototype.evalSwing = function (c, D, u, wg) {
  const K = swKeys(D), n = K.length; let i = 0; while (i < n - 2 && u > K[i + 1].u) i++;
  const a = K[i], b = K[i + 1], f = c.swFrom;
  const k = EASE[b.e](clamp((u - a.u) / Math.max(1e-6, b.u - a.u), 0, 1));
  const two = this.twoGrip !== undefined && !D.swAbs; // swAbs: keys already placed for both hands
  const e = K[n - 1].u >= 1 - 1e-6 ? (D.toGuard ? this.guardEnd() : this.swBase) : null; // the swing settles into this weapon's own stance (a parry: into the guard while it is held)
  const H = (j) => (j === 0 && f ? f.h : j === n - 1 && e ? e.h : two ? K[j].h2 : K[j].h), Q = (j) => (j === 0 && f ? f.q : j === n - 1 && e ? e.q : K[j].q);
  catmull(this.swH, H(i - 1 < 0 ? 0 : i - 1), H(i), H(i + 1), H(i + 2 > n - 1 ? n - 1 : i + 2), k);
  this.swQ.slerpQuaternions(Q(i), Q(i + 1), k);
  this.swP.lerpVectors(a.p, b.p, k);
  const out = D.swOut ?? 0.76;
  this.swW = wg * (f ? 1 : clamp(u / 0.05, 0, 1)) * (u > out ? EASE[0](clamp((1 - u) / (1 - out), 0, 1)) : 1);
};
HumanoidAnimator.prototype.guardEnd = function () {
  const G = guardFrame(this.guard), B = this.swBase, E = this.gEnd;
  if (!B) { E.h.copy(G.h); E.q.copy(G.q); return E; }
  E.h.copy(B.h).lerp(G.h, this.guardW); E.q.copy(B.q).slerp(G.q, this.guardW); return E;
};
// a point of the hands' paths <-> a place on this body (frame of the root)
HumanoidAnimator.prototype.fromPath = function (v) { v.multiplyScalar(this.reach).add(this.b.hips.position); v.y += this.handY; return v; };
HumanoidAnimator.prototype.toPath = function (v) { v.sub(this.b.hips.position).y -= this.handY; return v.divideScalar(this.reach); };
HumanoidAnimator.prototype.applySwing = function () {
  const b = this.b, w = this.swW;
  b.root.updateWorldMatrix(true, false);
  b.root.localToWorld(this.fromPath(_sh.copy(this.swH)));
  if (this.twoGrip !== undefined && this.armed && !this.wb) this.fitTwoHands(_sh);
  _sp.copy(this.swP);
  this.ik2(b.armR, b.foreR, _sh, [_sp.x, _sp.y, _sp.z], w, 0);
  const wpn = b.weapon; if (!wpn || wpn.parent !== b.handR || this.wb) return;
  b.handR.updateWorldMatrix(true, false); b.handR.getWorldQuaternion(_qa).invert(); b.root.getWorldQuaternion(_qb).multiply(this.swQ);
  wpn.quaternion.slerp(_qa.multiply(_qb), w);
};
// two-handed weapons: the off hand holds the grip twoGrip along the blade's line from the wrist. Where that point is out
// of the off arm's reach (a spear's front hand, a thrust's full extension), the swing is drawn in toward the body until
// both hands fit, so the weapon never leaves the off hand; the blade keeps its direction
HumanoidAnimator.prototype.fitTwoHands = function (T) {
  const b = this.b, M = this.meta;
  const ws = _v5.setFromMatrixScale(b.root.matrixWorld).x, reach = (M.armU + M.armF) * ws * 0.96, g = this.twoGrip * ws;
  const SR = b.armR.getWorldPosition(_v2), SL = b.armL.getWorldPosition(_v3);
  const d = _v4.set(0, 1, 0).applyQuaternion(b.root.getWorldQuaternion(_sq).multiply(this.swQ));
  for (let i = 0; i < 4; i++) {
    const L = _v6.copy(T).addScaledVector(d, g).sub(SL), eL = L.length() - reach; if (eL > 0) T.addScaledVector(L, -eL / L.length());
    const R = _v7.copy(T).sub(SR), eR = R.length() - reach; if (eR > 0) T.addScaledVector(R, -eR / R.length());
  }
};
// ---- 二刀流 (v0.6): the left hand's sword. Everything is worked out as the right hand would do it and mirrored across
// the body (model x), so both hands hold, swing and sheathe alike
const _wT2 = new THREE.Quaternion();
HumanoidAnimator.prototype.placeWeapon2 = function (dt, ch) {
  const b = this.b, wpn = b.weapon2, L = this.L, sh = this.sh2;
  if (L.pend && sh) {
    const p = L.pend, D = p.c.def, dur = p.c.dur; L.pend = null;
    if (p.mode === 'stow') { const [u0, u1, u2] = D.stow2 || D.stow; this.reparent2(b.sheath2); L.wb = { mode: 'stow', t: 0, dA: Math.max(0.02, (u1 - u0) * dur), dB: Math.max(0.02, (u2 - u1) * dur), p0: wpn.position.clone(), q0: wpn.quaternion.clone(), ease: D.stowEase }; }
    else { const [u0, u1, u2] = D.grab2 || D.grab; L.wb = { mode: 'out', t: 0, dB: Math.max(0.02, (u1 - u0) * dur), dA: Math.max(0.02, (u2 - u1) * dur) }; }
  }
  _e.set(this.weaponRest - ch.weaponL, 0, 0); _q.setFromEuler(_e); _q.multiply(this.hold.roll); mirQ(_q); // the wrist's pose for the sword in hand
  const W = L.wb;
  if (!W) { if (wpn.parent !== b.handL) return; wpn.position.copy(wpn.userData.rest); wpn.quaternion.copy(_q); return; }
  W.t += dt;
  const ext = _v.set(0, sh.seat * sh.ins, 0).applyQuaternion(sh.q);
  if (W.mode === 'stow') {
    if (W.t < W.dA) { const e = EASE[0](W.t / W.dA); wpn.position.lerpVectors(W.p0, ext, e); wpn.quaternion.slerpQuaternions(W.q0, sh.q, e); }
    else { const k = Math.min(1, (W.t - W.dA) / W.dB); const e = W.ease === 'in' ? k * k * k : EASE[0](k); wpn.position.copy(ext).multiplyScalar(1 - e); wpn.quaternion.copy(sh.q); if (k >= 1) L.wb = null; }
  } else if (W.mode === 'out') {
    const k = Math.min(1, W.t / W.dB); wpn.position.copy(ext).multiplyScalar(k * (2 - k)); wpn.quaternion.copy(sh.q);
    if (k >= 1) { this.reparent2(b.handL); L.wb = { mode: 'hand', t: 0, dA: W.dA, p0: wpn.position.clone(), q0: wpn.quaternion.clone() }; }
  } else {
    const k = Math.min(1, W.t / W.dA); const e = EASE[0](k); wpn.position.lerpVectors(W.p0, wpn.userData.rest, e); wpn.quaternion.slerpQuaternions(W.q0, _q, e); if (k >= 1) L.wb = null;
  }
};
HumanoidAnimator.prototype.reparent2 = function (parent) { const w = this.b.weapon2; this.m.root.updateWorldMatrix(true, true); parent.attach(w); w.scale.set(1, 1, 1); };
// the left hand onto its sword's hilt at the right hip (the mirror of ikRight)
HumanoidAnimator.prototype.ikLeft2 = function (w, c) {
  const b = this.b, sh = this.sh2, wpn = b.weapon2, L = this.L;
  if (wpn.parent === b.sheath2) { wpn.updateWorldMatrix(true, false); L.ikT.set(0, sh.hold, 0).applyMatrix4(wpn.matrixWorld); }
  else if (c && (c.def.stow2 || c.def.stow)) { b.sheath2.updateWorldMatrix(true, false); L.ikT.set(0, sh.hold + sh.seat * sh.ins, 0).applyQuaternion(sh.q).applyMatrix4(b.sheath2.matrixWorld); }
  const P = POLE[sh.kind] || POLE.hipL;
  this.ik2(b.armL, b.foreL, L.ikT, [-P[0], P[1], P[2]], w, 0.045);
  if (c && (c.def.stow2 || c.def.stow) && wpn.parent === b.handL) { b.handL.getWorldQuaternion(_qa).invert(); b.sheath2.getWorldQuaternion(_qb).multiply(sh.q); wpn.quaternion.slerp(_qa.multiply(_qb), w * w); }
};
// the left grip, fitted in the right hand's terms (mirrored in and out)
HumanoidAnimator.prototype.fitWristL = function (dt, ikW) {
  const b = this.b, wpn = b.weapon2, h = b.handL, L = this.L;
  const held = wpn.parent === h;
  L.fitW = damp(L.fitW, held && (!L.wb || L.wb.mode === 'hand') ? 1 : 0, 12, dt);
  const w = held ? L.fitW : Math.max(L.fitW, ikW);
  const T = _wT2;
  if (held) T.copy(h.quaternion).multiply(wpn.quaternion);
  else { if (w < 0.001) return; wpn.getWorldQuaternion(_wH); b.foreL.getWorldQuaternion(T).invert().multiply(_wH); }
  if (w > 0.001) { mirQ(T); const H = mirQ(solveHold(L, T, this.hold, w, dt)); mirQ(T); h.quaternion.slerp(H, w); }
  if (!held) return;
  wpn.quaternion.copy(h.quaternion).invert().multiply(T);
  if (L.spinY) wpn.quaternion.premultiply(_wS.setFromAxisAngle(_wY, -L.spinY));
  if (L.spinW) wpn.quaternion.multiply(_wS.setFromAxisAngle(_wZ, L.spinW));
};
HumanoidAnimator.prototype.evalSwingL = function (c, D, u, wg) {
  const K = swKeysL(D), n = K.length, L = this.L; let i = 0; while (i < n - 2 && u > K[i + 1].u) i++;
  const a = K[i], b = K[i + 1], f = c.swFromL;
  const k = EASE[b.e](clamp((u - a.u) / Math.max(1e-6, b.u - a.u), 0, 1));
  const e = K[n - 1].u >= 1 - 1e-6 ? (D.toGuard ? this.guardEndL() : L.base) : null;
  const H = (j) => (j === 0 && f ? f.h : j === n - 1 && e ? e.h : K[j].h), Q = (j) => (j === 0 && f ? f.q : j === n - 1 && e ? e.q : K[j].q);
  catmull(L.H, H(i - 1 < 0 ? 0 : i - 1), H(i), H(i + 1), H(i + 2 > n - 1 ? n - 1 : i + 2), k);
  L.Q.slerpQuaternions(Q(i), Q(i + 1), k);
  L.P.lerpVectors(a.p, b.p, k);
  const out = D.swOutL ?? D.swOut ?? 0.76;
  L.W = wg * (f ? 1 : clamp(u / 0.05, 0, 1)) * (u > out ? EASE[0](clamp((1 - u) / (1 - out), 0, 1)) : 1);
};
HumanoidAnimator.prototype.guardEndL = function () {
  const G = guardFrame(this.guardL), L = this.L, B = L.base, E = L.gEnd;
  if (!B) { E.h.copy(G.h); E.q.copy(G.q); return E; }
  E.h.copy(B.h).lerp(G.h, this.guardW); E.q.copy(B.q).slerp(G.q, this.guardW); return E;
};
HumanoidAnimator.prototype.applySwingL = function () {
  const b = this.b, L = this.L, w = L.W;
  b.root.updateWorldMatrix(true, false);
  _sh.copy(L.H); _sh.x = -_sh.x; b.root.localToWorld(this.fromPath(_sh));
  this.ik2(b.armL, b.foreL, _sh, [-L.P.x, L.P.y, L.P.z], w, 0);
  const wpn = b.weapon2; if (wpn.parent !== b.handL || L.wb) return;
  b.handL.updateWorldMatrix(true, false); b.handL.getWorldQuaternion(_qa).invert(); _sq.copy(L.Q); mirQ(_sq); b.root.getWorldQuaternion(_qb).multiply(_sq);
  wpn.quaternion.slerp(_qa.multiply(_qb), w);
};
HumanoidAnimator.prototype.measureSwingL = function () {
  const b = this.b, L = this.L;
  const S = L.now || (L.now = { h: new THREE.Vector3(), q: new THREE.Quaternion() });
  b.handL.updateWorldMatrix(true, false); b.handL.getWorldPosition(S.h); this.toPath(b.root.worldToLocal(S.h)); S.h.x = -S.h.x;
  if (b.weapon2.parent === b.handL) { b.weapon2.updateWorldMatrix(true, false); b.root.getWorldQuaternion(_sq).invert(); b.weapon2.getWorldQuaternion(S.q).premultiply(_sq); mirQ(S.q); }
  if (!this.act.cur && this.armW > 0.99 && !L.wb && this.walkW < 0.05 && this.guardW < 0.05 && this.airW < 0.05 && this.hurtT <= 0) {
    const G = L.base || (L.base = { h: new THREE.Vector3(), q: new THREE.Quaternion() }); G.h.copy(S.h); G.q.copy(S.q);
  }
};
// where the wrist and the blade are now (the next swing starts from here)
HumanoidAnimator.prototype.measureSwing = function () {
  const b = this.b; if (!b.handR || !b.weapon) return;
  const S = this.swNow || (this.swNow = { h: new THREE.Vector3(), q: new THREE.Quaternion() });
  b.handR.updateWorldMatrix(true, false); b.handR.getWorldPosition(S.h); this.toPath(b.root.worldToLocal(S.h));
  if (b.weapon.parent === b.handR) { b.weapon.updateWorldMatrix(true, false); b.root.getWorldQuaternion(_sq).invert(); b.weapon.getWorldQuaternion(S.q).premultiply(_sq); }
  // the guard held when standing still with the weapon in hand: where a swing ends
  if (!this.act.cur && this.armW > 0.99 && !this.wb && this.walkW < 0.05 && this.guardW < 0.05 && this.airW < 0.05 && this.hurtT <= 0) {
    const G = this.swBase || (this.swBase = { h: new THREE.Vector3(), q: new THREE.Quaternion() }); G.h.copy(S.h); G.q.copy(S.q);
  }
};

const QUAD_LEGS = [['FR', 0, 1], ['BL', 0.0, -1], ['FL', 0.5, 1], ['BR', 0.5, -1]], BEETLE_LEGS = [['FR', 0, 1], ['ML', 0, 1], ['BR', 0, -1], ['FL', 0.5, 1], ['MR', 0.5, 1], ['BL', 0.5, -1]], SPIDER_LEGS = [['FR', 0, 1], ['ML', 0.05, 1], ['NR', 0.1, -1], ['BL', 0.15, -1], ['FL', 0.5, 1], ['MR', 0.55, 1], ['NL', 0.6, -1], ['BR', 0.65, -1]]; // (a beetle walks on three legs at a time)
export class QuadAnimator3D {
  constructor(model) {
    this.m = model; this.meta = model.type.meta; this.b = model.b; this.t = Math.random() * 10; this.phase = 0; this.walkW = 0; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.sT1 = new Spring(40, 6); this.sT2 = new Spring(30, 5); this.yaw = 0; this.spinFlip = 1;
    // v4.2: reptiles (lizard, dragons) carry their tails low and swing them slowly; dragons also have a second neck part, two more tail parts and wings
    const k = this.meta.spec.kind; this.reptile = k === 'lizard' || k === 'dragon'; this.dragon = k === 'dragon'; this.spider = k === 'spider'; this.beetle = k === 'beetle' || this.spider; this.ballA = 0; this.nk = this.meta.spec.neckK || 1; this.legs = this.spider ? SPIDER_LEGS : this.beetle ? BEETLE_LEGS : QUAD_LEGS; // (neckK: a long neck bends further)
    if (this.dragon) { this.sT3 = new Spring(24, 4.5); this.sT4 = new Spring(20, 4); this.fp = Math.random() * 6; for (const n of ['wingR', 'wingL', 'wtipR', 'wtipL']) this.b[n].rotation.order = 'YZX'; }
  }
  play(name, o = {}) { const d = QUAD_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  update(dt, st = {}) {
    const b = this.b, m = this.meta; const s = m.H / 0.4; this.t += dt;
    const speed = st.speed || 0; this.walkW = damp(this.walkW, clamp(speed / 1.5, 0, 1), 9, dt);
    const fast = clamp((speed - 4) / 4, 0, 1); const stride = m.L * 2.2 + fast * m.L;
    this.phase = (this.phase + speed * dt / stride) % 1; const ph = this.phase * TAU, ww = this.walkW;
    const br = Math.sin(this.t * TAU * 0.4);
    const ch = { body: Math.sin(ph * 2) * 0.03 * ww - 0.04 * fast, head: Math.sin(this.t * 0.8) * 0.06 * (1 - ww) + Math.sin(ph * 2 + 1) * 0.06 * ww, rootX: 0, rootY: br * 0.006 * (1 - ww) + Math.abs(Math.sin(ph)) * 0.05 * ww * s - 0.02 * ww * s, legs: 0, jaw: 0.05 + Math.max(0, Math.sin(this.t * 1.7)) * 0.05 };
    // v0.14: hanging on to a leg by the teeth (gnaw), thrown on its side (down), an eye kept on someone (look: an angle from straight ahead)
    const gn = this.gn = damp(this.gn || 0, st.gnaw ? 1 : 0, 12, dt), dn = this.dn = damp(this.dn || 0, st.down ? 1 : 0, st.down ? 11 : 5, dt), lk = this.lk = damp(this.lk || 0, clamp(st.look || 0, -1.3, 1.3), 7, dt);
    if (gn > 0.01) { ch.head = lerp(ch.head, -0.5 + Math.sin(this.t * 19) * 0.1, gn); ch.body = lerp(ch.body, -0.12, gn); ch.rootY -= 0.05 * s * gn; ch.jaw = lerp(ch.jaw, 0.16, gn); }
    const c = this.act.update(dt); const extra = {}; let spin = null;
    if (c) { const wg = this.act.weight(c); for (const k in c.def.tracks) { const v = this.act.sample(c, c.def.tracks[k]); if (k === 'spin') { spin = v; continue; } if (ch[k] !== undefined) ch[k] = lerp(ch[k], (k === 'rootX' || k === 'rootY') ? v * s : v, wg); else extra[k] = v * wg; } if (c.name === 'q_bite' || c.name === 'q_howl') { const pu = this.act.pt(c, c.u); ch.jaw = lerp(ch.jaw, pu > 0.8 && pu < 1.4 ? 0.7 : pu < 2.2 ? 0.35 : 0.05, wg); } }
    if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.body += 0.18 * k; ch.head += 0.3 * k; ch.rootX -= 0.08 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = 1 - Math.pow(1 - this.deadT, 3); }
    const cr = this.cr = damp(this.cr || 0, st.crouch ? 1 : 0, st.crouch ? 4 : 14, dt); if (cr > 0.01) { ch.rootY -= m.hipY * 0.44 * cr; ch.head -= 0.3 * cr; } // (v0.11: lying in wait in the grass)
    const cl = this.cl = damp(this.cl || 0, st.cling || 0, 10, dt); // (v0.18: flat against a trunk, head down; -1: running up it)
    b.root.rotation.set(1.5 * cl, 0, 1.4 * dead + 1.32 * dn * (1 - dead)); b.root.position.y = 0;
    b.body.position.set(0, b.body.userData.rest.y + ch.rootY - Math.max(dead, dn) * m.hipY * 0.3, ch.rootX);
    b.body.rotation.set(-ch.body, Math.sin(ph) * 0.04 * ww + Math.sin(this.t * 17) * 0.1 * gn, Math.sin(ph * 2) * 0.03 * ww + (extra.roll || 0));
    if (this.beetle) { // (v0.15) thrown on its back it rocks on its shell, all six legs in the air; rolled up it is a ball
      const over = Math.max(dn, dead), bl = clamp(extra.ball || 0, 0, 1), R = m.H * 0.86; this.ball = bl; b.root.rotation.z = (over > 0 ? Math.PI * over + Math.sin(this.t * 7) * 0.13 * dn : 0); b.root.position.y = over * (m.hipY + m.H * 0.8); if (over > 0) b.body.position.y = b.body.userData.rest.y;
      this.ballA = bl > 0.02 ? this.ballA + dt * (c ? lerp(5, 17, clamp(this.act.pt(c, c.u), 0, 1)) : 10) * bl : 0;
      if (bl > 0.02) { const A = this.ballA, k = m.shellY * bl; b.body.rotation.set(A * 1, 0, 0); b.body.position.set(0, lerp(b.body.position.y, R, bl) - Math.cos(A) * k, ch.rootX * (1 - bl) - Math.sin(A) * k); }
      const q = 1 - 0.94 * bl; if (!this.spider) for (const n of ['neck', 'legFR', 'legFL', 'legMR', 'legML', 'legBR', 'legBL']) b[n].scale.setScalar(q);
    }
    this.yaw = spin === null ? damp(this.yaw, 0, 16, dt) : ((spin + Math.PI) % TAU + TAU) % TAU - Math.PI; // a whole-body spin (tail sweep) turns the model, not the actor
    if (b.neck2) { const sw = (1 - ww) * (1 - dead); b.neck.rotation.set(-ch.head * 0.32, Math.sin(this.t * 0.45) * 0.08 * sw, 0); b.neck2.rotation.set(-ch.head * 0.36, Math.sin(this.t * 0.45 - 0.8) * 0.1 * sw, 0); b.head.rotation.set(-ch.head * 0.42, Math.sin(this.t * 0.6 - 1.4) * 0.1 * sw, 0); }
    else { b.neck.rotation.set(-ch.head * 0.5 * this.nk, lk * 0.5, 0); b.head.rotation.set(-ch.head * 0.6, Math.sin(this.t * 0.6) * 0.12 * (1 - ww) + lk * 0.4 + Math.sin(this.t * 19 + 0.6) * 0.3 * gn, 0); }
    b.jaw.rotation.set(ch.jaw, 0, 0);
    b.earR.rotation.set(0, 0, -0.1 - Math.max(0, Math.sin(this.t * 3.1)) * 0.15); b.earL.rotation.set(0, 0, 0.1 + Math.max(0, Math.sin(this.t * 2.7 + 1)) * 0.15);
    const amp = 0.55 + 0.25 * fast;
    const legs = this.legs;
    for (const [k, off, fr] of legs) {
      const q = (this.phase + off + (fr < 0 ? fast * 0.15 : 0)) * TAU;
      let u = Math.sin(q) * amp * ww, l = (fr > 0 ? -1 : 1) * Math.max(0, Math.sin(q + 1.3)) * 0.7 * ww;
      u += ch.legs * fr * 0.8; const nm = k[0] === 'M' ? 'legMU' : k[0] === 'N' ? 'legNU' : k[0] === 'F' ? (k[1] === 'R' ? 'legFNU' : 'legFFU') : (k[1] === 'R' ? 'legBNU' : 'legBFU'); if (this.beetle) { u *= 0.62; l *= 0.25; }
      if (cr > 0.01) { u += (fr > 0 ? 0.95 : 0.95) * cr; l -= 1.75 * cr; }
      if (dn > 0.01) { u += Math.sin(this.t * 13 + off * 7 + fr) * 0.55 * dn; l += (0.3 + 0.3 * Math.sin(this.t * 13 + off * 7)) * -dn; } // the legs thrash
      b['leg' + k].rotation.set(-(u - ch.body * 0.9 + (extra[nm] || 0)), 0, 0); b['low' + k].rotation.set(-(l + (extra[nm.replace('U', 'L')] || 0)), 0, 0);
    }
    if (this.reptile) {
      const wag = Math.sin(this.t * (1.1 + ww * 2.2)) * (0.16 + 0.12 * ww), sw = extra.tailSw || 0;
      b.tail1.rotation.set(this.sT1.step(-0.2 + ch.body * 0.7 + dead * 0.2, dt), wag + sw, 0);
      b.tail2.rotation.set(this.sT2.step(-0.15, dt), Math.sin(this.t * (1.1 + ww * 2.2) - 0.7) * (0.16 + 0.12 * ww) + sw * 0.8, 0);
      if (b.tail3) { b.tail3.rotation.set(this.sT3.step(-0.1, dt), Math.sin(this.t * (1.1 + ww * 2.2) - 1.4) * 0.2 + sw * 0.6, 0); b.tail4.rotation.set(this.sT4.step(0.12, dt), Math.sin(this.t * (1.1 + ww * 2.2) - 2.1) * 0.24 + sw * 0.4, 0); }
    } else {
      const wag = Math.sin(this.t * (3 + ww * 5)) * (0.25 + 0.15 * ww);
      b.tail1.rotation.set(this.sT1.step(-0.35 - ww * 0.2 + ch.body * 0.6 + dead * 0.6, dt), wag, 0);
      b.tail2.rotation.set(this.sT2.step(-0.15 - ww * 0.15, dt), wag * 0.9, 0);
    }
    // dragon wings: folded along the flanks at rest, spread (and beating) when an action asks for it
    if (this.dragon) {
      const ws = clamp((extra.wing || 0) + dead * 0.35, 0, 1), fl = clamp(extra.flap || 0, 0, 1);
      this.fp += dt * (7 + 3 * fl); const f = Math.sin(this.fp) * 0.6 * fl, breathe = Math.sin(this.t * 1.3) * 0.03 * (1 - ws);
      const roll = lerp(-1.6, -0.4, ws), lift = lerp(0.75, 0.7, ws) + f + breathe, sweep = lerp(1.25, 0.35, ws);
      b.wingL.rotation.set(roll, sweep, lift); b.wingR.rotation.set(roll, -sweep, -lift);
      const tf = lerp(2.75, 0.25, ws), tl = Math.sin(this.fp - 0.8) * 0.45 * fl + 0.12 * ws;
      b.wtipL.rotation.set(0, tf, tl); b.wtipR.rotation.set(0, -tf, -tl);
    }
  }
}

export class BlobAnimator3D {
  constructor(model) { this.m = model; this.meta = model.type.meta; this.b = model.b; this.t = Math.random() * 10; this.hop = 0; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.sSp = new Spring(50, 5); this.moveW = 0; this.yaw = 0; this.spinFlip = 1; }
  play(name, o = {}) { const d = BLOB_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  update(dt, st = {}) {
    const b = this.b, R = this.meta.R; this.t += dt;
    const moving = (st.speed || 0) > 0.3; this.moveW = damp(this.moveW, moving ? 1 : 0, 8, dt); if (moving || this.hop > 0.01) this.hop = (this.hop + dt * (st.hop || 2.3)) % 1;
    let sx = 1 + Math.sin(this.t * 3.1) * 0.035, sy = 1 - Math.sin(this.t * 3.1) * 0.035, ry = 0, rz = 0, sz = 1;
    if (this.moveW > 0.01) { const h = this.hop; let hsx = 1, hsy = 1, hy = 0; if (h < 0.18) { const k = h / 0.18; hsy = 1 - 0.25 * Math.sin(k * Math.PI * 0.5); hsx = 1 + 0.2 * Math.sin(k * Math.PI * 0.5); } else if (h < 0.75) { const k = (h - 0.18) / 0.57; hy = Math.sin(k * Math.PI) * (st.hop ? 0.62 : 0.3) * R / 0.36; hsy = 1.12 - 0.12 * k; hsx = 0.9 + 0.1 * k; } else { const k = (h - 0.75) / 0.25; hsy = 1 - 0.22 * Math.sin(k * Math.PI); hsx = 1 + 0.18 * Math.sin(k * Math.PI); } sx = lerp(sx, hsx, this.moveW); sy = lerp(sy, hsy, this.moveW); ry = hy * this.moveW; }
    const c = this.act.update(dt);
    if (c) { const T = c.def.tracks, w = this.act.weight(c); sx = lerp(sx, this.act.sample(c, T.sx), w); sy = lerp(sy, this.act.sample(c, T.sy), w); ry = lerp(ry, this.act.sample(c, T.rootY) * R / 0.36, w); if (T.rootX) rz = lerp(rz, this.act.sample(c, T.rootX), w); if (T.sz) sz = lerp(1, this.act.sample(c, T.sz) / Math.max(0.2, sx), w); }
    const fl = this.fl = damp(this.fl || 0, st.flat ? 1 : 0, st.flat ? 26 : 6, dt); if (fl > 0.01) { const j = Math.sin(this.t * 16) * 0.05; sx = lerp(sx, 1.55 + j, fl); sy = lerp(sy, 0.4 - j, fl); ry *= 1 - fl; } // (v0.14: squashed flat after a landing)
    if (this.hurtT > 0) { const k = this.hurtT; sx += 0.25 * k; sy -= 0.25 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.5); sx += 0.5 * this.deadT; sy -= 0.55 * this.deadT; }
    b.body.scale.set(sx, sy, sx * sz); b.body.position.set(0, ry, rz);
    b.sprout.rotation.set(this.sSp.step((1 - sy) * 2.2 + Math.sin(this.t * 2.2) * 0.1, dt), 0, Math.sin(this.t * 1.7) * 0.15);
  }
}

export class FlyerAnimator3D {
  constructor(model) { this.m = model; this.meta = model.type.meta; this.b = model.b; this.t = Math.random() * 10; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.fp = Math.random() * 6; const k = this.meta.spec.kind; this.ghost = k === 'wisp'; this.owl = k === 'owl'; this.crystal = k === 'crystal'; this.wasp = k === 'wasp'; this.duck = k === 'duck'; this.pixie = k === 'pixie'; this.sT = new Spring(30, 5); this.yaw = 0; this.spinFlip = 1; }
  play(name, o = {}) { const d = FLYER_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  update(dt, st = {}) {
    const b = this.b; this.t += dt; const speed = st.speed || 0;
    let tilt = clamp(speed / 6, 0, 1) * 0.3, ry = Math.sin(this.t * 3.4) * 0.07, rz = 0, flap = 1;
    const c = this.act.update(dt);
    if (c) { const T = c.def.tracks, w = this.act.weight(c); tilt = lerp(tilt, -this.act.sample(c, T.body), w); ry = lerp(ry, this.act.sample(c, T.rootY), w); rz = lerp(rz, this.act.sample(c, T.rootX), w); flap = lerp(flap, this.act.sample(c, T.flap), w); } { const sp = c && c.def.tracks.spin ? this.act.sample(c, c.def.tracks.spin) : null; this.yaw = sp === null ? damp(this.yaw, 0, 16, dt) : ((sp + Math.PI) % TAU + TAU) % TAU - Math.PI; } // (a whirl, v0.15)
    if (this.hurtT > 0) { const k = this.hurtT; tilt -= 0.4 * k; rz -= 0.1 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = this.deadT; ry -= this.meta.hover * 0.85 * dead * dead; flap = 0.2; }
    b.body.position.set(0, b.body.userData.rest.y + ry, rz); b.body.rotation.set(tilt + dead * 1.0, 0, Math.sin(this.t * 1.9) * 0.08);
    b.head.rotation.set(-tilt * 0.4 + Math.sin(this.t * 2.1 - 0.6) * 0.08, Math.sin(this.t * 0.9) * 0.2, 0);
    if (this.pixie) { // (v0.18) wings that whir, legs that dangle, the staff raised and pointed (track arm)
      this.fp += dt * 26 * Math.min(1.5, 0.6 + flap * 0.4) * (1 - dead); const w = Math.sin(this.fp) * 0.55 * (1 - dead) - dead * 0.6; b.wingR.rotation.set(0, 0.5 + w * 0.3, -w - 0.1); b.wingL.rotation.set(0, -0.5 - w * 0.3, w + 0.1); b.wtipR.rotation.set(0, 0, 0); b.wtipL.rotation.set(0, 0, 0);
      const T = c && c.def.tracks, aw = c ? this.act.weight(c) : 0, idle = Math.sin(this.t * 2.3) * 0.1; b.armR.rotation.set(-lerp(0.1 + idle, T && T.arm ? this.act.sample(c, T.arm) : 0.1, aw), 0, 0); b.armL.rotation.set(-lerp(-0.1 - idle, T && T.armL ? this.act.sample(c, T.armL) : 0.2, aw), 0, 0);
      b.tail1.rotation.set(this.sT.step(tilt * 0.6 + Math.sin(this.t * 2.6) * 0.12, dt), 0, 0); b.tail2.rotation.set(0.2 + Math.sin(this.t * 2.6 - 0.8) * 0.2, 0, 0); return;
    }
    if (this.crystal) { // the silver elemental's shards circle its core (faster while it attacks)
      this.fp += dt * (1.4 + flap * 1.2); b.orbit.rotation.set(0.15, this.fp, 0); b.orbit2.rotation.set(-0.2, -this.fp * 0.7, 0);
      b.tail1.rotation.set(0, 0, 0); b.tail2.rotation.set(0, 0, 0); return;
    }
    if (this.wasp) { // leaves for wings, beating fast; the abdomen curls forward for the sting
      this.fp += dt * 34 * Math.min(1.6, 0.6 + flap * 0.4) * (1 - dead); const w = Math.sin(this.fp) * 0.5 * (1 - dead) + 0.28 - dead * 0.7, cu = c ? this.act.weight(c) * clamp(this.act.pt(c, c.u) * 0.9, 0, 1) * (this.act.pt(c, c.u) > 2 ? 3 - this.act.pt(c, c.u) : 1) : 0;
      b.wingR.rotation.set(0, 0, -w); b.wingL.rotation.set(0, 0, w); b.wtipR.rotation.set(0, 0, 0); b.wtipL.rotation.set(0, 0, 0);
      b.tail1.rotation.set(this.sT.step(Math.sin(this.t * 2.6) * 0.07 - tilt * 0.5 - cu * 1.15, dt), 0, Math.sin(this.t * 1.7) * 0.05); b.tail2.rotation.set(-cu * 0.35, 0, 0); return;
    }
    this.fp += dt * (this.ghost ? 3.2 : this.owl ? 8.5 : this.duck ? 15 : 13) * flap; const f = this.fp;
    const a = this.ghost ? 0.35 : this.owl ? 0.62 : 0.75, bb = this.ghost ? 0.3 : this.owl ? 0.35 : 0.5;
    b.wingR.rotation.set(0, 0, -(Math.sin(f) * a + 0.1)); b.wingL.rotation.set(0, 0, Math.sin(f) * a + 0.1);
    b.wtipR.rotation.set(0, 0, -(Math.sin(f - 0.7) * bb)); b.wtipL.rotation.set(0, 0, Math.sin(f - 0.7) * bb);
    b.tail1.rotation.set(this.sT.step(-tilt * 0.8 + Math.sin(this.t * 2.6) * (this.ghost ? 0.3 : 0.1), dt), 0, Math.sin(this.t * 2.2) * 0.2);
    b.tail2.rotation.set(Math.sin(this.t * 2.6 - 0.8) * 0.3, 0, 0);
  }
}

export function makeAnimator3D(model) {
  switch (model.type.meta.rig) { case 'quad': return new QuadAnimator3D(model); case 'blob': return new BlobAnimator3D(model); case 'flyer': return new FlyerAnimator3D(model); case 'snake': return new SnakeAnimator3D(model); case 'tree': return new TreeAnimator3D(model); case 'vine': return new VineAnimator3D(model); default: return new HumanoidAnimator(model); }
}
