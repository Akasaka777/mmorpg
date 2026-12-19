// Scabbards / carry points for sheathed weapons. Every weapon type has its own carry spot:
//   sword / katana / rapier: left hip (cross draw)   dagger: across the small of the back
//   mace (and other hafted weapons): head down at the right hip   great sword: diagonal on the back
//   spear / staff: diagonal on the back, head over the right shoulder
// v0.6.1: some types can be carried elsewhere (o.pos, chosen in the equipment screen): a one-handed sword slung across
// the back (hilt over the right shoulder; 二刀流: both, crossed), a dagger at the left hip
// The 'sheath' bone sits where the weapon's grip centre rests; the weapon bone is re-parented onto it when sheathed.
import * as THREE from 'three';
import { cyl, cone, torus, rbox, at } from './shapes.js';
import { weaponLength } from './weapons3d.js';
import { shadeOf, lightOf } from '../core/util.js';

const KIND = { sword: 'hipL', katana: 'hipL', rapier: 'hipL', dagger: 'back', mace: 'hipR', hammer: 'hipR', axe: 'hipR', club: 'hipR', great: 'backX', cursed: 'backX', spear: 'backS', staff: 'backS' };
export function sheathKind(type, pos) {
  if (pos === 'back' && type === 'sword') return 'backD';
  if (pos === 'hip' && type === 'dagger') return 'hipL';
  return KIND[type] || 'hipL';
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// orientation whose +Y is the blade direction and whose +Z follows zHint
function basis(yv, zHint) {
  const Y = yv.clone().normalize(); const Z = zHint.clone().sub(Y.clone().multiplyScalar(zHint.dot(Y))).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}

// dims: { wp (pelvis half width), T (torso), sh (shoulder half width), fz (chest half depth), W (bulk) }
export function buildSheath(B, w, dims, o = {}) {
  const type = w.type || 'sword', kind = sheathKind(type, o.pos), L = weaponLength(w), alt = kind !== sheathKind(type) ? o.pos : '';
  const { wp, T, sh, fz } = dims;
  const leather = o.leather || '#4a3326', fit = w.hilt || '#c79a3e';
  let parent, grip, d, zHint, ins, hold = 0, mouth = null, seat = -1;
  if (kind === 'hipL') {
    parent = 'hips'; zHint = V(-1, 0, 0);
    d = type === 'katana' ? V(0.1, -0.55, -0.83) : type === 'rapier' ? V(0.12, -0.72, -0.68) : V(0.12, -0.8, -0.58);
    const g = type === 'katana' ? 0.065 : type === 'rapier' ? 0.09 : 0.085;
    const m = type === 'katana' ? V(wp * 1.15 + 0.025, 0.065, 0.07) : V(wp * 1.2 + 0.03, 0.055, 0.045);
    d.normalize(); grip = m.clone().addScaledVector(d, -g); ins = L * 0.55; mouth = g + 0.02;
  } else if (kind === 'back') {
    parent = 'hips'; zHint = V(0, 0, -1); d = V(0.96, -0.28, 0).normalize();
    grip = V(-wp * 1.05, 0.05, -(wp * 0.9 + 0.045)); ins = L * 0.6; mouth = 0.07;
  } else if (kind === 'hipR') {
    parent = 'hips'; zHint = V(0, 0, 1); d = V(-0.16, -0.9, -0.42).normalize();
    grip = V(-(wp * 1.2 + 0.045), 0.045, 0.03); ins = 0.16;
  } else if (kind === 'backD') { // a one-handed sword slung across the back: hilt behind the right shoulder, tip at the left hip
    parent = 'chest'; zHint = V(0, 0, 1); d = V(0.42, -0.89, -0.12).normalize();
    const g = 0.085; grip = V(-sh * 0.82, T * 0.66 + 0.02, -(fz + 0.055 + (o.mirror ? 0.04 : 0))).addScaledVector(d, -g); ins = L * 0.42; mouth = g + 0.02; // (the left hand's sword lies on top: the two cross)
  } else if (kind === 'backX') {
    parent = 'chest'; zHint = V(0, 0, 1); d = V(0.36, -0.91, -0.2).normalize();
    grip = V(-sh * 1.05, T * 0.62 + 0.06, -(fz + 0.06)); ins = 0.3;
  } else { // backS: head up over the right shoulder, the shaft's middle on the middle of the back
    parent = 'chest'; zHint = V(0, 0, 1); d = V(-0.36, 0.92, -0.12).normalize();
    const bot = type === 'staff' ? -0.55 : -0.6, top = type === 'staff' ? L + 0.16 : L + 0.3, mid = (bot + top) / 2;
    grip = V(0.0, T * 0.25, -(fz + 0.055)).addScaledVector(d, -mid); ins = 0.2; hold = mid + 0.28; seat = 1;
  }
  // o.mirror: the same carry on the other side (二刀流: the left hand's sword at the right hip, drawn across the body)
  if (o.mirror) { for (const v of [d, zHint, grip]) v.x = -v.x; }
  const q = basis(d, zHint), bone = o.bone || 'sheath';
  B.bone(bone, parent, [grip.x, grip.y, grip.z]);
  // geometry is authored in the sheathed weapon's own frame (grip at origin, blade along +Y)
  const put = (g, col, opt) => { g.applyQuaternion(q); B.add(bone, g, col, opt); };
  if (kind === 'hipL' || kind === 'back' || kind === 'backD') {
    const katana = type === 'katana', rapier = type === 'rapier', dagger = type === 'dagger';
    const g0 = katana ? 0.06 : rapier ? 0.09 : dagger ? 0.055 : 0.08, y1 = L + (rapier ? 0.11 : katana ? 0.09 : 0.03);
    const hw = katana ? 0.033 : rapier ? 0.02 : dagger ? 0.036 : Math.max(0.03, (w.width || 0.038)) + 0.013;
    const th = katana ? 0.018 : rapier ? 0.014 : 0.019, len = y1 - g0, xo = katana ? -0.004 : 0;
    const body = katana ? (w.saya || '#26222c') : leather;
    put(at(cyl(rapier ? 0.55 : 0.8, 1, len, 10), xo, g0 + len / 2, 0, 0, 0, 0, hw, 1, th), body);
    put(at(cyl(1.12, 1.12, 0.045, 10), xo, g0 + 0.024, 0, 0, 0, 0, hw, 1, th), katana ? lightOf(body, 0.12) : fit); // throat / koiguchi
    if (!katana) put(at(cyl(1.1, 1.1, 0.03, 10), xo, g0 + len * 0.42, 0, 0, 0, 0, hw * 0.95, 1, th), shadeOf(fit, 0.15), { outline: false });
    put(at(cone(1, 0.07, 10), xo, y1 + 0.02, 0, 0, 0, 0, hw * (rapier ? 0.6 : 0.82), 1, th), katana ? lightOf(body, 0.12) : fit); // chape / kojiri
    if (katana) put(at(torus(0.016, 0.006, 4, 8), -hw * 0.9, g0 + 0.11, 0, 0, Math.PI / 2, 0), w.wrap || '#e8e2d0', { outline: false }); // kurikata knot
    // hanger: a short strap from the belt to the throat
    const top = new THREE.Vector3(0, g0 + 0.03, 0).applyQuaternion(q).add(grip);
    if (kind === 'backD') { // a baldric from the right shoulder to the left hip (the left hand's: the other way, the two crossing), and two bands round the scabbard
      const sy = T * 0.22, sl = T * 0.95, rz = o.mirror ? -0.55 : 0.55, dz = o.mirror ? 0.008 : 0;
      if ((o.outfit || '') !== 'leather') B.add('chest', at(rbox(0.032, sl, 0.02, 0.008), 0, sy, fz + 0.012 + dz, 0, 0, rz), shadeOf(leather, 0.05));
      B.add('chest', at(rbox(0.032, sl, 0.02, 0.008), 0, sy, -(fz * 1.06 + 0.012 + dz), 0, 0, rz), shadeOf(leather, 0.05));
      for (const k of [0.1, 0.62]) put(at(rbox(hw * 2 + 0.03, 0.03, th * 2 + 0.012, 0.006), xo, g0 + len * k, 0), shadeOf(leather, 0.12));
    } else B.add(parent, at(rbox(0.03, 0.07, 0.012, 0.005), top.x - (kind === 'back' ? 0 : o.mirror ? -0.004 : 0.004), top.y + 0.025, top.z), shadeOf(leather, 0.1));
    if (kind === 'back') { const t2 = new THREE.Vector3(0, g0 + len * 0.7, 0).applyQuaternion(q).add(grip); B.add(parent, at(rbox(0.026, 0.07, 0.012, 0.005), t2.x, t2.y + 0.03, t2.z), shadeOf(leather, 0.1)); }
  } else if (kind === 'hipR') {
    put(at(torus(0.03, 0.009, 4, 10), 0, L * 0.62, 0, Math.PI / 2), leather);
    const top = new THREE.Vector3(0, L * 0.62, 0).applyQuaternion(q).add(grip);
    B.add('hips', at(rbox(0.026, Math.max(0.04, 0.06 - top.y), 0.012, 0.005), top.x + 0.01, (top.y + 0.06) / 2, top.z), shadeOf(leather, 0.1));
  } else {
    // a leather harness: a strap from the right shoulder to the left hip, front and back, and loops holding the weapon
    const sy = T * 0.22, sl = T * 0.95;
    if ((o.outfit || '') !== 'leather') B.add('chest', at(rbox(0.036, sl, 0.024, 0.01), 0, sy, fz + 0.012, 0, 0, 0.55), shadeOf(leather, 0.05));
    B.add('chest', at(rbox(0.036, sl, 0.024, 0.01), 0, sy, -(fz * 1.06 + 0.012), 0, 0, 0.55), shadeOf(leather, 0.05));
    if (kind === 'backX') {
      for (const y of [0.24, 0.52]) { put(at(rbox(0.24, 0.045, 0.05, 0.012), 0, y, 0), leather); put(at(rbox(0.05, 0.05, 0.056, 0.01), 0, y, 0), fit, { outline: false }); }
    } else {
      for (const k of [-0.32, 0.18]) put(at(torus(0.026, 0.009, 4, 10), 0, hold - 0.28 + k, 0, Math.PI / 2), leather);
    }
  }
  return { kind, alt, parent, q: [q.x, q.y, q.z, q.w], ins, seat, hold, mouth, len: L };
}
