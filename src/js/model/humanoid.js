// 3D figures of bone and of stone (skeletons, golems), built from independent rigid parts. People are made in avatar/.
// Model faces +Z, the character's right side is -X. Limbs hang from their joints with rounded ends on the joint.
import * as THREE from 'three';
import { ModelBuilder } from './builder.js';
import { limb, limbP, ellipsoid, sphere, rbox, cyl, cone, torus, lathe, at, warp, cut, slab, tube, shell } from './shapes.js';
import { buildWeapon } from './weapons3d.js';
import { KEEPERS as KEEP } from './keepers.js';
import { WOODKEEPERS } from './treefolk.js';
import { buildShield } from './shield.js';
import { shadeOf, lightOf, mixHex } from '../core/util.js';

const KEEPERS = { ...KEEP, ...WOODKEEPERS }, PI = Math.PI, H = Math.PI / 2;
const dim = (c, k) => mixHex(c, '#2a2230', k * 1.15); // darker metal, without the warm hue shift of shadeOf
const M = { m: 'metal', ot: 0.75 }, MF = { m: 'metal', fine: true };
const stud = (r = 0.0055) => new THREE.OctahedronGeometry(r, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function spike(from, to, r, seg = 6, flat = 0.6) {
  const d = to.clone().sub(from); const len = d.length();
  const g = new THREE.ConeGeometry(r, len, seg); g.translate(0, len / 2, 0); g.scale(1, 1, flat);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate(from.x, from.y, from.z); return g;
}
// a rough stone: an icosahedron pushed in and out, flat faces
function boulder(r, seed = 1) {
  const g = new THREE.IcosahedronGeometry(r, 1), h = (x, y, z) => { const n = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 9.13) * 43758.55; return n - Math.floor(n); };
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.24 * h(Math.round(x / r * 50), Math.round(y / r * 50), Math.round(z / r * 50)); p.setXYZ(i, x * k, y * k, z * k); }
  g.deleteAttribute('normal'); g.computeVertexNormals(); return g;
}
// four fingers curled into the palm (inn: the side the palm faces, -1 / +1)
function fingers(B, bone, inn, col, o = {}) {
  const r = o.r || 0.009, w = 0.0155;
  for (let i = 0; i < 4; i++) { const z = 0.027 - i * w, k = i === 3 ? 0.88 : i === 1 ? 1.05 : 1; B.add(bone, tube([[-inn * 0.017, -0.052, z], [-inn * 0.008, -0.064 * k, z], [inn * 0.011, -0.063 * k, z], [inn * 0.0225, -0.046, z], [inn * 0.0165, -0.033, z]], (t) => r * (1.02 - 0.2 * t), 6, { n: 7 }), col, { m: o.m, ot: o.ot }); }
}

export function buildHumanoid(name, sp) {
  const B = new ModelBuilder(name, 'cloth');
  const b = sp.body, o = sp.outfit;
  const hs = b.head || 1, T = b.torso;
  const HJ = 0.03; // hip joints sit a little below the pelvis centre; the rest pose puts the ankle at FH so standing legs are straight
  const L1 = b.thigh, FH = 0.06, L2 = b.shin - FH - HJ; const hipY = L1 + L2 + FH + HJ;
  const W = 1, bones = o.type === 'bones', rock = o.type === 'rock', keeper = KEEPERS[o.type]; // (v0.15: straw, or the horned lord: keepers.js)
  // ---------------- skeleton
  B.bone('root', null, [0, 0, 0]);
  B.bone('hips', 'root', [0, hipY, 0]);
  const hx = (b.legR || 0.065) * 1.28 * (rock ? 1.6 : keeper ? 1.35 : 1);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('thigh' + s, 'hips', [side * hx, -HJ, 0]); B.bone('shin' + s, 'thigh' + s, [0, -L1, 0]); B.bone('foot' + s, 'shin' + s, [0, -L2, 0]);
    B.bone('toe' + s, 'foot' + s, [0, -FH + 0.016, 0.085 * (hipY / 0.765)]); // ball of the foot
  }
  B.bone('spine', 'hips', [0, 0.06, 0]);
  B.bone('chest', 'spine', [0, T * 0.45, 0]);
  B.bone('neck', 'chest', [0, T * 0.55, 0]); const shY = T * ((0.47));
  const neckLen = b.neckL || (b.neck || 0.05) * 1.4;
  B.bone('head', 'neck', [0, neckLen, 0]);
  const sh = b.sh * W * (rock ? 1 : 1.05);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('arm' + s, 'chest', [side * sh, shY, 0]); B.bone('fore' + s, 'arm' + s, [0, -b.armU, 0]); B.bone('hand' + s, 'fore' + s, [0, -b.armF, 0]);
  }
  B.bone('weapon', 'handR', [0, -0.04, 0.005]);
   // 二刀流: the left hand's sword
  B.bone('shield', 'foreL', [b.armR * 1.6, -b.armF * 0.45, 0]);
  B.bone('cape', 'chest', [0, T * 0.5, -0.1 * W]);
  B.bone('tail', 'hips', [0, 0.04, -0.09 * W]);
  B.bone('tail2', 'tail', [0, -0.21, 0]);
  B.bone('skirt', 'hips', [0, 0.05, 0]);
  const hc = 0.135 * hs, hr = 0.145 * hs; // head centre & radius (head bone frame)
  B.bone('hair1', 'head', [0, hc + hr * 0.35, -hr * 0.9]); B.bone('hair2', 'hair1', [0, -hr * 1.6, -hr * 0.12]);
  if (keeper) keeper(B, sp, { b, L1, L2, T, sh, hc, hr, hs, seed: 1 });
  // ---------------- legs
  const lr = b.legR || 0.065;
  for (const s of ['R', 'L']) {
    const sd = s === 'R' ? -1 : 1;
    if (bones) {
      const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.14), O = { m: 'bone' };
      const bone = (len, r) => limbP(len, [[0, r * 1.5], [0.1, r * 1.15], [0.3, r * 0.75], [0.7, r * 0.7], [0.9, r * 1.05], [1, r * 1.35]], 9);
      B.add('thigh' + s, bone(L1, lr * 0.42), bc, O); B.add('shin' + s, bone(L2, lr * 0.4), bc, O); B.add('shin' + s, at(limbP(L2 * 0.86, [[0, lr * 0.2], [0.5, lr * 0.16], [1, lr * 0.22]], 6), sd * lr * 0.5, -L2 * 0.06, -lr * 0.12), dk, { ...O, ot: 0.6 });
      B.add('shin' + s, at(ellipsoid(lr * 0.5, lr * 0.52, lr * 0.34, 10, 8), 0, 0.004, lr * 0.45), dk, { ...O, ot: 0.7 }); // knee cap
      B.add('foot' + s, at(rbox(0.05, 0.036, 0.075, 0.014), 0, -0.036, 0.0), bc, O); for (let i = 0; i < 4; i++) { B.add('foot' + s, at(limb(0.0085, 0.075, 0.007, 6), (i - 1.5) * 0.017, -0.036, 0.03, -1.36, 0, (i - 1.5) * 0.07), i % 2 ? dk : bc, { ...O, ot: 0.5 }); B.add('toe' + s, at(limb(0.0072, 0.035, 0.005, 5), (i - 1.5) * 0.021, 0.006, 0.02, -1.45), bc, { ...O, ot: 0.5 }); }
      continue;
    }
    if (rock) {
      const c = sp.rock || '#8d8a86', O = { m: 'rock' };
      B.add('thigh' + s, at(boulder(lr * 1.3, s === 'R' ? 3 : 4), 0, -L1 * 0.45, 0, 0, 0, 0, 1, 1.5, 1), c, O); B.add('thigh' + s, at(boulder(lr * 0.7, 5), sd * lr * 0.7, -L1 * 0.2, lr * 0.4), shadeOf(c, 0.08), O);
      B.add('shin' + s, at(boulder(lr * 1.25, s === 'R' ? 6 : 7), 0, -L2 * 0.4, 0, 0, 0, 0, 1, 1.4, 1), shadeOf(c, 0.06), O); B.add('shin' + s, at(boulder(lr * 0.62, 8), sd * -lr * 0.3, -L2 * 0.02, lr * 0.85), lightOf(c, 0.05), O);
      B.add('foot' + s, at(warp(boulder(lr * 1.35, 9), (x, y, z) => [x, Math.max(-0.045, y * 0.5), z * 1.35]), 0, -0.02, 0.04), shadeOf(c, 0.12), O); for (let i = -1; i <= 1; i++) B.add('foot' + s, at(boulder(lr * 0.46, 11 + i), i * lr * 0.75, -0.035, lr * 1.55), c, { ...O, ot: 0.7 });
      if (sp.eyeGlow) for (let i = 0; i < 2; i++) B.add('shin' + s, at(new THREE.BoxGeometry(0.008, lr * 0.75, 0.008), sd * (0.2 - i * 0.55) * lr, -L2 * (0.34 + i * 0.12), lr * 1.2, 0, 0, 0.5 - i * 1.1), sp.eyeGlow, { glow: 1, outline: false });
      if (sp.moss) B.add('shin' + s, at(ellipsoid(lr * 0.8, 0.03, lr * 0.75), 0, -L2 * 0.05, 0), sp.moss, { m: 'fur' });
      continue;
    }
  }
  // ---------------- pelvis / waist
  if (bones) {
    const bc = sp.boneColor || '#e9e2cc', O = { m: 'bone' };
    B.add('hips', at(ellipsoid(0.05, 0.045, 0.045, 10, 8), 0, 0.01, -0.01), bc, O); for (const k of [-1, 1]) { B.add('hips', at(warp(ellipsoid(0.055, 0.062, 0.03, 12, 9), (x, y, z) => [x, y, z + x * x * 6]), k * 0.055, 0.004, -0.004, 0.25, k * 0.5, k * 0.25), bc, O); B.add('hips', at(sphere(0.02, 8, 6), k * 0.07, -0.028, 0.012), '#3a2f2a', { outline: false }); }
    if (o.armor) { B.add('hips', at(lathe([[0.105, -0.022], [0.122, -0.02], [0.118, 0.028], [0.1, 0.03]], 14), 0, 0.03, 0, 0, 0, 0, 1, 1, 0.8), shadeOf(o.armor, 0.1), { m: 'leather' }); B.add('hips', at(rbox(0.045, 0.038, 0.014, 0.004), 0, 0.032, 0.1), '#8a7a58', M);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2, l = 0.13 + ((i * 37) % 5) * 0.016; B.add('hips', slab([[-0.034, 0], [0.034, 0], [0.03, -l * 0.7], [0.012, -l], [0.002, -l * 0.8], [-0.018, -l * 0.96], [-0.032, -l * 0.62]], 0.006, 0.002).rotateX(0.16).translate(0, 0.02, 0.092).rotateY(a), i % 2 ? shadeOf(o.armor, 0.16) : shadeOf(o.armor, 0.05), { m: 'cloth', ot: 0.6 }); } }
  } else if (rock) { const c = sp.rock || '#8d8a86'; B.add('hips', at(boulder(b.waist * 1.2, 21), 0, 0, 0, 0, 0, 0, 1.2, 0.7, 0.9), shadeOf(c, 0.08), { m: 'rock' }); for (const k of [-1, 1]) B.add('hips', at(boulder(b.waist * 0.5, 22 + k), k * b.waist * 0.95, -0.02, b.waist * 0.5), shadeOf(c, 0.02), { m: 'rock' }); }
  // ---------------- torso
  if (bones) {
    const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.12), O = { m: 'bone' };
    for (let i = 0; i < 6; i++) { B.add('spine', at(cyl(0.022, 0.018, T * 0.07, 8), 0, T * (0.02 + i * 0.09), -0.02), i % 2 ? dk : bc, { ...O, ot: 0.6 }); B.add('spine', at(cone(0.01, 0.03, 5), 0, T * (0.02 + i * 0.09), -0.045, -H - 0.3), dk, { ...O, fine: true }); }
    for (let i = 0; i < 5; i++) { const r = 0.088 - Math.abs(i - 2) * 0.006, y = T * (0.04 + i * 0.095); for (const k of [-1, 1]) B.add('chest', tube([[k * 0.012, y + 0.02, -0.055], [k * r * 0.85, y + 0.012, -0.04], [k * r, y - 0.004, 0.01], [k * r * 0.62, y - 0.018, 0.062], [k * 0.014, y - 0.012 + i * 0.002, 0.072]], (t) => 0.0098 * (1 - t * 0.25), 6, { n: 10, flat: 0.75 }), i % 2 ? dk : bc, { ...O, ot: 0.6 }); }
    B.add('chest', at(rbox(0.03, T * 0.4, 0.014, 0.005), 0, T * 0.22, 0.07, -0.05), bc, { ...O, ot: 0.7 }); B.add('chest', at(cyl(0.02, 0.018, T * 0.52, 8), 0, T * 0.26, -0.052), dk, O);
    for (const k of [-1, 1]) { B.add('chest', tube([[k * 0.012, T * 0.42, 0.066], [k * sh * 0.5, T * 0.49, 0.045], [k * sh, T * 0.47, 0.0]], () => 0.0105, 7, { n: 6 }), bc, { ...O, ot: 0.7 }); B.add('chest', at(slab([[0, 0.05], [0.055, 0.04], [0.02, -0.06]].map(([x, y]) => [k * x, y]), 0.008, 0.003), k * 0.04, T * 0.34, -0.07, 0.1, k * 0.25), dk, { ...O, ot: 0.6 }); }
    if (o.armor) { // what is left of a breastplate: one shoulder strap, a dented half
      const R = (y) => 0.1 + 0.012 * Math.sin(Math.max(0, y) * 9); B.add('chest', shell({ R, zs: 0.82, y0: (u) => T * (0.02 + 0.05 * Math.sin(u * 17)), y1: (u) => T * (0.42 - 0.12 * u), a0: -1.15, a1: 0.72, off: 0.008, th: 0.01, na: 12, ny: 5, back: true, bump: (a) => 0.008 * Math.exp(-(a * a) / 0.05) }), o.armor, M); for (let i = 0; i < 4; i++) { const a = -0.95 + i * 0.42, y = T * 0.06; B.add('chest', at(stud(0.006), Math.sin(a) * 0.113, y + 0.012, Math.cos(a) * 0.096), '#b0a48a', MF); } B.add('chest', at(rbox(0.026, 0.19, 0.008, 0.003), -0.066, T * 0.46, 0.012, -H * 0.92, 0, 0.1), '#4a3a2a', { m: 'leather', ot: 0.5 }); }
  } else if (rock) {
    const c = sp.rock || '#8d8a86', O = { m: 'rock' };
    B.add('spine', at(boulder(b.waist * 1.2, 31), 0, T * 0.2, 0, 0, 0.3, 0, 1.1, 0.8, 0.9), c, O); B.add('chest', at(boulder(sh * 0.95, 32), 0, T * 0.32, 0, 0.2, 0, 0, 1.1, 0.85, 0.85), c, O);
    for (const k of [-1, 1]) { B.add('chest', at(boulder(sh * 0.48, 34 + k), k * sh * 0.5, T * 0.42, sh * 0.44), lightOf(c, 0.05), O); B.add('chest', at(boulder(sh * 0.42, 37 + k), k * sh * 0.72, T * 0.62, -sh * 0.1), shadeOf(c, 0.05), O); B.add('spine', at(boulder(b.waist * 0.5, 40 + k), k * b.waist * 0.72, T * 0.1, b.waist * 0.6), shadeOf(c, 0.05), O); }
    if (sp.moss) { B.add('chest', at(ellipsoid(sh * 0.85, 0.08, sh * 0.6, 14, 8), 0, T * 0.62, -0.02), sp.moss, { m: 'fur' }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = sh * (0.35 + (i % 3) * 0.2); B.add('chest', spike(V(Math.cos(a) * r, T * 0.66, Math.sin(a) * r * 0.7 - 0.02), V(Math.cos(a) * r * 1.25, T * 0.66 + 0.07, Math.sin(a) * r * 0.9 - 0.02), 0.018, 4, 0.5), i % 2 ? sp.moss : lightOf(sp.moss, 0.14), { m: 'fur', ot: 0.5, fine: true }); } }
    const gl = sp.eyeGlow || '#ffb347'; B.add('chest', at(new THREE.OctahedronGeometry(0.08, 0), 0, T * 0.35, sh * 0.72), gl, { glow: 1 }); B.add('chest', at(torus(0.098, 0.016, 5, 8), 0, T * 0.35, sh * 0.72), shadeOf(c, 0.3), { ...O, ot: 0.7 }); // the core in its setting, cracks of light running out of it
    for (const [a, l] of [[0.6, 0.15], [1.35, 0.1], [2.5, 0.16], [3.6, 0.12], [5.6, 0.15]]) for (let k = 0; k < 2; k++) { const r = 0.11 + k * l * 0.5; B.add('chest', at(new THREE.BoxGeometry(0.009 - k * 0.003, l * 0.55, 0.01), Math.cos(a) * r, T * 0.35 + Math.sin(a) * r, sh * (0.78 - k * 0.07) + 0.012, 0, 0, a - H + (k ? 0.45 : -0.25)), gl, { glow: 1, outline: false }); }
  }
  // ---------------- neck & head
  if (!rock && !keeper) { if (bones) { for (let i = 0; i < 3; i++) B.add('neck', at(cyl(0.019, 0.015, neckLen * 0.4, 8), 0, neckLen * (0.1 + i * 0.36), -0.01), i % 2 ? shadeOf(sp.boneColor || '#e9e2cc', 0.1) : sp.boneColor || '#e9e2cc', { m: 'bone', ot: 0.6 }); } }
  buildHead(B, sp, hc, hr, hs);
  // ---------------- arms
  const ar = b.armR;
  for (const s of ['R', 'L']) {
    const sd = s === 'R' ? -1 : 1, inn = -sd;
    if (bones) {
      const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.12), O = { m: 'bone' }, bone = (len, r) => limbP(len, [[0, r * 1.5], [0.1, r * 1.1], [0.3, r * 0.75], [0.7, r * 0.7], [0.9, r * 1.0], [1, r * 1.3]], 8);
      B.add('arm' + s, bone(b.armU, ar * 0.52), bc, O); B.add('fore' + s, bone(b.armF, ar * 0.42), bc, O); B.add('fore' + s, at(limbP(b.armF * 0.94, [[0, ar * 0.42], [0.5, ar * 0.26], [1, ar * 0.32]], 6), sd * ar * 0.5, 0, -ar * 0.1), dk, { ...O, ot: 0.6 });
      B.add('hand' + s, at(rbox(0.03, 0.034, 0.044, 0.01), 0, -0.022, 0), bc, O); fingers(B, 'hand' + s, inn, bc, { m: 'bone', r: 0.0062, ot: 0.5 });
      if (o.armor && s === 'R') { B.add('armR', at(cut(sphere(ar * 2.2, 14, 10), (x, y) => y < -0.01), 0, 0.0, 0, 0, 0, 0.2, 1, 0.8, 1), o.armor, M); B.add('armR', at(torus(ar * 2.15, 0.007, 5, 18), 0, -0.006, 0, H, 0.2, 0), dim(o.armor, 0.25), { ...M, ot: 0.5 }); }
      continue;
    }
    if (rock) {
      const c = sp.rock || '#8d8a86', O = { m: 'rock' };
      B.add('arm' + s, at(boulder(ar * 1.15, 51), 0, -b.armU * 0.45, 0, 0, 0, 0, 1, 1.6, 1), c, O); B.add('arm' + s, at(boulder(ar * 0.95, 52), sd * ar * 0.25, -ar * 0.05, 0), shadeOf(c, 0.05), O); B.add('fore' + s, at(boulder(ar * 1.2, 53), 0, -b.armF * 0.45, 0, 0.3, 0, 0, 1, 1.5, 1), shadeOf(c, 0.05), O); B.add('fore' + s, at(boulder(ar * 0.6, 54), sd * ar * 0.75, -b.armF * 0.2, ar * 0.3), lightOf(c, 0.04), O);
      B.add('hand' + s, at(boulder(ar * 1.35, 55), 0, -ar * 0.75, 0, 0.5, 0.2, 0), shadeOf(c, 0.12), O); for (let i = 0; i < 3; i++) B.add('hand' + s, at(boulder(ar * 0.52, 56 + i), inn * ar * 0.55, -ar * 1.55, (i - 1) * ar * 0.85), shadeOf(c, 0.05), { ...O, ot: 0.8 }); B.add('hand' + s, at(boulder(ar * 0.5, 60), inn * ar * 0.9, -ar * 0.7, ar * 0.95), c, { ...O, ot: 0.8 });
      if (sp.eyeGlow) { B.add('fore' + s, at(new THREE.OctahedronGeometry(ar * 0.35, 0), 0, -b.armF * 0.45, ar * 1.05), sp.eyeGlow, { glow: 1 }); for (const k of [-1, 1]) B.add('fore' + s, at(new THREE.BoxGeometry(0.008, ar * 0.75, 0.01), k * ar * 0.42, -b.armF * (0.45 - k * 0.2), ar * 1.02, 0, 0, k * 0.6), sp.eyeGlow, { glow: 1, outline: false }); }
      if (sp.moss) B.add('arm' + s, at(ellipsoid(ar * 0.9, 0.035, ar * 0.8), sd * ar * 0.2, ar * 0.62, 0), sp.moss, { m: 'fur' }); continue;
    }
  }
  // ---------------- weapon & shield
  if (sp.weapon) buildWeapon(B, 'weapon', sp.weapon);

  if (sp.shield) buildShield(B, 'shield', sp.shield);
  const height = hipY + T + neckLen + (hc + hr) + 0.02;
  return B.build({ rig: 'biped', hipY, thigh: L1, shin: L2, footH: FH, torso: T, sh: b.sh, shoulderY: 0.06 + T * 0.45 + shY, armU: b.armU, armF: b.armF, height, headY: hipY + T + neckLen + hc, headR: hr, hasWeapon: !!sp.weapon, hasWeapon2: false, sheath2: null, weaponType: sp.weapon && sp.weapon.type, weaponLen: sp.weapon ? (sp.weapon.len || 0.8) : 0, longSkirt: false, spec: sp, hairChain: false, hasCape: false, hasTail: false, hasSkirt: false, sheath: null });
}

// ------------------------------------------------------------------ heads
function buildHead(B, sp, hc, hr, hs) {
  const ht = sp.headType;
  const add = (g, c, o) => B.add('head', g, c, o);
  if (ht === 'skull') {
    const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.14), O = { m: 'bone' };
    add(at(warp(sphere(hr * 0.95, 20, 14), (x, y, z) => { const t = Math.max(0, -y / hr); return [x * (1 - 0.32 * t) * (z > 0 && y < hr * 0.2 && y > -hr * 0.35 ? 0.96 : 1), y, z - (z > 0 ? t * hr * 0.12 : 0)]; }), 0, hc, 0), bc, O);
    for (const s of [-1, 1]) {
      add(at(ellipsoid(hr * 0.25, hr * 0.27, hr * 0.16, 12, 9), s * hr * 0.36, hc + hr * 0.0, hr * 0.79, 0, s * 0.36, s * -0.12), '#1d121b', { outline: false });
      add(at(torus(hr * 0.27, hr * 0.052, 5, 16), s * hr * 0.36, hc + hr * 0.0, hr * 0.81, 0, s * 0.36, 0), dk, { ...O, ot: 0.4 });
      add(at(ellipsoid(hr * 0.3, hr * 0.085, hr * 0.13, 10, 6), s * hr * 0.36, hc + hr * 0.29, hr * 0.8, 0, s * 0.35, s * 0.2), bc, { ...O, ot: 0.6 }); // brow
      add(tube([[s * hr * 0.88, hc - hr * 0.12, hr * 0.1], [s * hr * 0.76, hc - hr * 0.27, hr * 0.46], [s * hr * 0.42, hc - hr * 0.33, hr * 0.8]], (t) => hr * (0.06 + 0.05 * t), 6, { n: 6 }), bc, { ...O, ot: 0.5 }); // cheekbone
      add(at(sphere(hr * 0.085, 8, 6), s * hr * 0.36, hc + hr * 0.0, hr * 0.92), sp.eyeGlow || '#7fe3ff', { glow: 1 });
    }
    add(at(slab([[0, hr * 0.14], [hr * 0.1, -hr * 0.08], [hr * 0.03, -hr * 0.05], [0, -hr * 0.1], [-hr * 0.03, -hr * 0.05], [-hr * 0.1, -hr * 0.08]], 0.012, 0), 0, hc - hr * 0.26, hr * 0.86, -0.1), '#1d121b', { outline: false });
    add(at(rbox(hr * 0.86, hr * 0.3, hr * 0.62, 0.02), 0, hc - hr * 0.56, hr * 0.38), bc, { ...O, ot: 0.7 });
    add(tube([[-hr * 0.68, hc - hr * 0.42, -hr * 0.02], [-hr * 0.6, hc - hr * 0.86, hr * 0.14], [-hr * 0.24, hc - hr * 1.02, hr * 0.64], [hr * 0.24, hc - hr * 1.02, hr * 0.64], [hr * 0.6, hc - hr * 0.86, hr * 0.14], [hr * 0.68, hc - hr * 0.42, -hr * 0.02]], () => hr * 0.12, 7, { n: 16, flat: 1.25 }), dk, O); // jaw
    for (let i = 0; i < 8; i++) { const a = (i - 3.5) * 0.17, x = Math.sin(a) * hr * 0.6, z = hr * 0.13 + Math.cos(a) * hr * 0.6; add(at(rbox(hr * 0.085, hr * 0.15, hr * 0.07, 0.004), x, hc - hr * 0.72, z, 0, a), '#fbf6e6', { ...O, ot: 0.3 }); add(at(rbox(hr * 0.08, hr * 0.13, hr * 0.065, 0.004), x, hc - hr * 0.865, z, 0, a), '#efe6cc', { ...O, fine: true }); }
    add(at(new THREE.BoxGeometry(0.003, hr * 0.42, 0.004), hr * 0.3, hc + hr * 0.62, hr * 0.68, -0.72, 0.3, 0.5), '#3a2a2a', { m: 'bone', fine: true }); add(at(new THREE.BoxGeometry(0.003, hr * 0.22, 0.004), hr * 0.2, hc + hr * 0.7, hr * 0.66, -0.8, 0.3, -0.6), '#3a2a2a', { m: 'bone', fine: true }); // a crack
    return;
  }
  if (ht === 'golem') {
    const c = sp.rock || '#8d8a86', O = { m: 'rock' }, gl = sp.eyeGlow || '#ffb347';
    add(at(boulder(hr * 1.1, 71), 0, hc, 0, 0.3, 0.2, 0, 1.15, 0.9, 1.0), c, O); add(at(boulder(hr * 0.62, 72), 0, hc - hr * 0.62, hr * 0.42, 0, 0, 0, 1.35, 0.62, 1), shadeOf(c, 0.08), O); // jaw
    add(at(warp(rbox(hr * 1.75, hr * 0.32, hr * 0.5, 0.02), (x, y, z) => [x, y - Math.abs(x) * 0.12, z - x * x * 1.6]), 0, hc + hr * 0.34, hr * 0.86), shadeOf(c, 0.05), O); // brow
    add(at(rbox(hr * 1.35, hr * 0.3, 0.05, 0.01), 0, hc + hr * 0.06, hr * 0.88), '#241a1c', { outline: false }); for (const s of [-1, 1]) add(at(rbox(hr * 0.42, hr * 0.15, 0.03, 0.008), s * hr * 0.36, hc + hr * 0.06, hr * 1.0, 0, 0, s * 0.12), gl, { glow: 1 });
    for (const s of [-1, 1]) add(at(boulder(hr * 0.36, 74 + s), s * hr * 1.08, hc - hr * 0.05, -hr * 0.05), shadeOf(c, 0.12), O);
    if (sp.moss) { add(at(ellipsoid(hr * 1.05, hr * 0.32, hr * 0.92, 14, 8), 0, hc + hr * 0.78, -hr * 0.04), sp.moss, { m: 'fur' }); for (let i = 0; i < 8; i++) { const a = i * 0.785; add(spike(V(Math.sin(a) * hr * 0.86, hc + hr * 0.74, Math.cos(a) * hr * 0.76), V(Math.sin(a) * hr * 1.08, hc + hr * (0.3 - (i % 3) * 0.12), Math.cos(a) * hr * 0.98), 0.026, 5, 0.6), i % 2 ? sp.moss : shadeOf(sp.moss, 0.1), { m: 'fur', ot: 0.5 }); } }
    return;
  }
}
