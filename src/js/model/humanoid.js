// 3D humanoid models (players, NPCs, humanoid enemies & bosses) built from independent rigid parts.
// Model faces +Z, the character's right side is -X. Limbs hang from their joints with rounded ends on the joint.
import * as THREE from 'three';
import { ModelBuilder } from './builder.js';
import { limb, limbP, arcPanel, curve, ellipsoid, sphere, rbox, cyl, cone, torus, lathe, at, warp, cut, slab } from './shapes.js';
import { faceTexture, makeFaceMesh } from './face.js';
import { buildWeapon } from './weapons3d.js';
import { buildSheath, sheathKind } from './sheath.js';
import { shadeOf, lightOf } from '../core/util.js';

const SKIN = '#f6d6bf';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function spike(from, to, r, seg = 6, flat = 0.6) {
  const d = to.clone().sub(from); const len = d.length();
  const g = new THREE.ConeGeometry(r, len, seg); g.translate(0, len / 2, 0); g.scale(1, 1, flat);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate(from.x, from.y, from.z); return g;
}

export function buildHumanoid(name, sp) {
  const B = new ModelBuilder(name);
  const b = sp.body, o = sp.outfit || { type: 'coat', main: '#3a5a9a' };
  const hs = b.head || 1, T = b.torso;
  const HJ = 0.03; // hip joints sit a little below the pelvis centre; the rest pose puts the ankle at FH so standing legs are straight
  const L1 = b.thigh, FH = 0.06, L2 = b.shin - FH - HJ; const hipY = L1 + L2 + FH + HJ;
  const skin = sp.skin || SKIN; const legs = sp.legs || { pants: '#3b3346', boots: '#5a3f33' };
  const eq = sp.equip || {};
  const W = (o.bulk || 1);
  const sleeve = o.sleeve || o.main, glove = (eq.hands && eq.hands.color) || o.handColor || skin;
  const robe = o.type === 'robe', bones = o.type === 'bones', rock = o.type === 'rock';
  const sheathed = !!(sp.sheath && sp.weapon && !robe && !bones && !rock), sheathL = sheathed && sheathKind(sp.weapon.type, sp.sheathPos) === 'hipL'; // a scabbard on the left hip moves the pouch to the right
  // ---------------- skeleton
  B.bone('root', null, [0, 0, 0]);
  B.bone('hips', 'root', [0, hipY, 0]);
  const hx = (b.legR || 0.065) * 1.35 * (rock ? 1.6 : 1);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('thigh' + s, 'hips', [side * hx, -HJ, 0]); B.bone('shin' + s, 'thigh' + s, [0, -L1, 0]); B.bone('foot' + s, 'shin' + s, [0, -L2, 0]);
    B.bone('toe' + s, 'foot' + s, [0, -FH + 0.016, 0.085 * (hipY / 0.765)]); // ball of the foot
  }
  B.bone('spine', 'hips', [0, 0.06, 0]);
  B.bone('chest', 'spine', [0, T * 0.45, 0]);
  B.bone('neck', 'chest', [0, T * 0.55, 0]);
  const neckLen = (b.neck || 0.05) * 1.4;
  B.bone('head', 'neck', [0, neckLen, 0]);
  const sh = b.sh * W * (rock ? 1 : 1.05);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('arm' + s, 'chest', [side * sh, T * 0.47, 0]); B.bone('fore' + s, 'arm' + s, [0, -b.armU, 0]); B.bone('hand' + s, 'fore' + s, [0, -b.armF, 0]);
  }
  B.bone('weapon', 'handR', [0, -0.04, 0.005]);
  if (sp.weapon2) B.bone('weapon2', 'handL', [0, -0.04, 0.005]); // 二刀流: the left hand's sword
  B.bone('shield', 'foreL', [b.armR * 1.6, -b.armF * 0.45, 0]);
  B.bone('cape', 'chest', [0, T * 0.5, -0.1 * W]);
  B.bone('tail', 'hips', [0, 0.04, -0.09 * W]);
  const tailL = o.tailLen || 0.42; B.bone('tail2', 'tail', [0, -tailL * 0.5, 0]);
  B.bone('skirt', 'hips', [0, 0.05, 0]);
  const hc = 0.135 * hs, hr = 0.145 * hs; // head centre & radius (head bone frame)
  B.bone('hair1', 'head', [0, hc + hr * 0.35, -hr * 0.9]); B.bone('hair2', 'hair1', [0, -0.17 * hs, -0.02]);

  // ---------------- legs
  const lr = b.legR || 0.065;
  for (const s of ['R', 'L']) {
    if (robe) continue;
    if (bones) { B.add('thigh' + s, limb(lr * 0.42, L1, lr * 0.35, 8), sp.boneColor || '#e9e2cc'); B.add('shin' + s, limb(lr * 0.4, L2, lr * 0.32, 8), sp.boneColor || '#e9e2cc'); B.add('foot' + s, at(rbox(0.07, 0.05, 0.17, 0.02), 0, -0.035, 0.04), sp.boneColor || '#e9e2cc'); continue; }
    if (rock) { const c = sp.rock || '#8d8a86'; B.add('thigh' + s, at(new THREE.IcosahedronGeometry(lr * 1.3, 0), 0, -L1 * 0.45, 0, 0, 0, 0, 1, 1.5, 1), c, { flat: true }); B.add('shin' + s, at(new THREE.IcosahedronGeometry(lr * 1.25, 0), 0, -L2 * 0.4, 0, 0, 0, 0, 1, 1.4, 1), shadeOf(c, 0.06), { flat: true }); B.add('foot' + s, at(rbox(lr * 2.4, 0.09, lr * 3.2, 0.02), 0, -0.02, 0.04), shadeOf(c, 0.12)); continue; }
    // thigh (quads in front, hamstrings behind) and shin with a calf
    B.add('thigh' + s, limbP(L1, [[0, lr * 1.1], [0.16, lr * 1.1], [0.55, lr * 0.94], [0.88, lr * 0.78], [1, lr * 0.75]], 14, { front: [[0, 1], [0.35, 1.07], [0.8, 1], [1, 0.95]], back: [[0, 1.08], [0.5, 1.04], [1, 0.97]] }), (legs.thighArmor || legs.pants));
    // v0.5.2: bare legs (no leg armour) -> plain shorts over the top of the thigh
    if (legs.bare && legs.shorts) B.add('thigh' + s, limbP(L1 * 0.32, [[0, lr * 1.2], [0.5, lr * 1.21], [1, lr * 1.2]], 14, { front: [[0, 1], [1, 1.08]] }), legs.shorts);
    B.add('shin' + s, limbP(L2, [[0, lr * 0.75], [0.24, lr * 0.84], [0.55, lr * 0.7], [0.85, lr * 0.58], [1, lr * 0.55]], 14, { back: [[0, 1], [0.26, 1.22], [0.6, 1.04], [1, 1]] }), legs.pants);
    // boot: shaft that follows the calf, folded cuff, then a heel part (foot) and a toe cap (toe) that bends at the ball
    const bootTop = -L2 * (legs.shoes ? 0.84 : 0.38), bc = legs.boots, sole = legs.bare ? shadeOf(bc, 0.08) : shadeOf(bc, 0.32);
    if (!legs.bare) { // (bare feet: no shaft, no cuff; shoes: a low collar at the ankle)
      const shaft = legs.shoes ? lathe([[0.0001, -L2 - 0.03], [lr * 0.74, -L2 - 0.03], [lr * 0.76, -L2 * 0.92], [lr * 0.74, bootTop + 0.004], [lr * 0.7, bootTop + 0.01]], 14)
        : lathe([[0.0001, -L2 - 0.03], [lr * 0.74, -L2 - 0.03], [lr * 0.76, -L2 * 0.9], [lr * 0.8, -L2 * 0.7], [lr * 0.9, -L2 * 0.5], [lr * 0.95, bootTop + 0.004], [lr * 0.9, bootTop + 0.012]], 14);
      if (!legs.shoes) warp(shaft, (x, y, z) => [x, y, z * (z < 0 ? 1 + 0.12 * Math.max(0, 1 - Math.abs(y + L2 * 0.5) / (L2 * 0.3)) : 1)]);
      B.add('shin' + s, shaft, bc);
      B.add('shin' + s, at(torus(lr * (legs.shoes ? 0.74 : 0.95), legs.shoes ? 0.009 : 0.014, 5, 16), 0, bootTop, 0, Math.PI / 2, 0, 0, 1, 1, 1), lightOf(bc, 0.14));
    }
    const sc = hipY / 0.765, ball = 0.085 * sc;
    const heelPart = rbox(0.09, 0.07, ball + 0.06, 0.03, 2);
    warp(heelPart, (x, y, z) => { const f = Math.min(1, Math.max(0, (z + 0.01) / (ball * 0.75))); return [x * (1 - 0.06 * f), y > -0.01 ? -0.01 + (y + 0.01) * (1 - 0.55 * f) : y, z]; }); // instep slopes down
    B.add('foot' + s, at(heelPart, 0, -FH + 0.035 + 0.007, ball / 2 - 0.03), bc);
    B.add('foot' + s, at(new THREE.BoxGeometry(0.092, 0.014, ball + 0.062), 0, -FH + 0.007, ball / 2 - 0.031), sole, { ot: 0.7 });
    const toeLen = 0.07 * sc, toeCap = rbox(0.088, 0.044, toeLen, 0.02, 2);
    warp(toeCap, (x, y, z) => { const f = Math.min(1, Math.max(0, (z + toeLen / 2) / toeLen)); return [x * (1 - 0.22 * f * f), y > 0 ? y * (1 - 0.5 * f) : y, z]; });
    B.add('toe' + s, at(toeCap, 0, 0.022 - 0.016 + 0.004, toeLen / 2 - 0.006), bc);
    B.add('toe' + s, at(warp(new THREE.BoxGeometry(0.084, 0.014, toeLen - 0.004, 1, 1, 2), (x, y, z) => [x * (1 - 0.25 * Math.max(0, z / (toeLen / 2))), y, z]), 0, -0.016 + 0.007, toeLen / 2 - 0.008), sole, { ot: 0.7 });
    if (legs.greave || (eq.legs && eq.legs.greave)) { const gc = (eq.legs && eq.legs.greave) || legs.greave; B.add('shin' + s, at(cyl(lr * 0.8, lr * 0.9, L2 * 0.55, 10), 0, -L2 * 0.42, 0.006), gc); B.add('shin' + s, at(ellipsoid(lr * 0.7, lr * 0.65, lr * 0.5), 0, 0, lr * 0.55), lightOf(gc, 0.1)); }
  }
  // ---------------- pelvis / waist
  if (bones) { B.add('hips', at(ellipsoid(0.1, 0.05, 0.06), 0, 0, 0), sp.boneColor || '#e9e2cc'); if (o.armor) B.add('hips', at(cyl(0.14, 0.12, 0.12, 8), 0, -0.02, 0), o.armor); }
  else if (rock) B.add('hips', at(new THREE.IcosahedronGeometry(b.waist * 1.2, 0), 0, 0, 0, 0, 0, 0, 1.2, 0.7, 0.9), shadeOf(sp.rock || '#8d8a86', 0.08), { flat: true });
  else {
    const wp = b.waist * W * (sp.female ? 1.06 : 1);
    B.add('hips', at(lathe([[0.0001, -0.105], [wp * 0.62, -0.1], [wp * 1.12, -0.065], [wp * 1.27, -0.02], [wp * 1.25, 0.02], [wp * 1.12, 0.07], [wp * 1.02, 0.1], [0.0001, 0.105]], 18), 0, 0, 0, 0, 0, 0, 1, 1, 0.74), legs.shorts || legs.pants);
    if (o.belt !== false && !robe) { B.add('hips', at(cyl(wp * 1.19, wp * 1.16, 0.045, 18), 0, 0.062, 0, 0, 0, 0, 1, 1, 0.77), o.belt || '#5a3b2a'); B.add('hips', at(rbox(0.05, 0.04, 0.02, 0.006), 0, 0.065, 0.09 * W), o.trim || '#d6b25a'); }
    if (o.pouch !== false && !robe && !sp.weapon2) B.add('hips', at(rbox(0.06, 0.07, 0.05, 0.015), (sheathL ? -1 : 1) * b.waist * 1.25 * W, 0.0, 0.02), o.pouch || '#7a5236');
  }
  // ---------------- torso
  const main = o.main || '#3a5a9a', sub = o.sub || '#f2efe6', trim = o.trim || '#d6b25a';
  const chestZ = 0.75;
  if (bones) {
    const bc = sp.boneColor || '#e9e2cc';
    B.add('spine', at(cyl(0.022, 0.022, T * 0.5, 6), 0, T * 0.25, -0.02), bc);
    for (let i = 0; i < 4; i++) B.add('chest', at(torus(0.085 - i * 0.004, 0.014, 4, 12, Math.PI * 1.4), 0, T * (0.05 + i * 0.11), 0.0, Math.PI / 2, 0, Math.PI * 0.8, 1, 1, 0.8), bc);
    B.add('chest', at(cyl(0.02, 0.02, sh * 2, 6), 0, T * 0.46, 0, 0, 0, Math.PI / 2), bc);
    if (o.armor) B.add('chest', at(ellipsoid(0.11, 0.12, 0.08), 0.0, T * 0.32, 0.03), o.armor);
  } else if (rock) {
    const c = sp.rock || '#8d8a86';
    B.add('spine', at(new THREE.IcosahedronGeometry(b.waist * 1.2, 0), 0, T * 0.2, 0, 0, 0.3, 0, 1.1, 0.8, 0.9), c, { flat: true });
    B.add('chest', at(new THREE.IcosahedronGeometry(sh * 0.95, 1), 0, T * 0.32, 0, 0.2, 0, 0, 1.1, 0.85, 0.85), c, { flat: true });
    if (sp.moss) B.add('chest', at(ellipsoid(sh * 0.85, 0.08, sh * 0.6), 0, T * 0.62, -0.02), sp.moss, { flat: true });
    B.add('chest', at(new THREE.OctahedronGeometry(0.08, 0), 0, T * 0.35, sh * 0.72), sp.eyeGlow || '#ffb347', { glow: 1 });
  } else {
    const waist = b.waist * W;
    // abdomen and rib cage: smooth lathe profiles, wider than deep, the upper chest a little fuller in front
    const nk = b.neck || 0.05, fem = !!sp.female;
    B.add('spine', at(lathe([[0.0001, -0.03], [waist * 1.0, -0.03], [waist * 0.96, T * 0.12], [waist * (fem ? 0.9 : 0.97), T * 0.28], [waist * 1.02, T * 0.44], [waist * 0.98, T * 0.5], [0.0001, T * 0.52]], 24), 0, 0, 0, 0, 0, 0, 1, 1, chestZ), main);
    const ribs = lathe([[0.0001, -0.03], [waist * 1.04, -0.03], [waist * 1.08, T * 0.06], [sh * (fem ? 0.8 : 0.84), T * 0.22], [sh * (fem ? 0.86 : 0.92), T * 0.38], [sh * (fem ? 0.84 : 0.88), T * 0.45], [sh * 0.72, T * 0.52], [sh * 0.5, T * 0.57], [nk * 1.3, T * 0.6], [0.0001, T * 0.61]], 24);
    warp(ribs, (x, y, z) => {
      const u = y / T; let dz = 0;
      if (z > 0) dz = z * 0.1 * Math.exp(-Math.pow((u - 0.33) / 0.13, 2)); // pectorals
      if (fem && z > 0) dz += 0.028 * Math.exp(-Math.pow((u - 0.3) / 0.1, 2)) * Math.exp(-Math.pow((Math.abs(x) - 0.045) / 0.035, 2));
      if (z < 0) dz = z * 0.06 * Math.exp(-Math.pow((u - 0.4) / 0.15, 2)); // shoulder blades
      return [x, y, (z + dz)];
    });
    B.add('chest', at(ribs, 0, 0, 0, 0, 0, 0, 1, 1, chestZ), main);
    const fz = Math.max(waist, sh * 0.84) * chestZ + 0.004;
    if (o.type === 'coat' || o.type === 'uniform') { B.add('chest', at(rbox(0.07, T * 0.42, 0.03, 0.01), 0, T * 0.22, fz), sub); B.add('spine', at(rbox(0.07, T * 0.42, 0.03, 0.01), 0, T * 0.22, fz - 0.002), sub); for (const s of [-1, 1]) B.add('chest', at(rbox(0.03, T * 0.38, 0.02, 0.006), s * 0.045, T * 0.26, fz + 0.012, 0, 0, s * -0.12), shadeOf(main, 0.08)); }
    if (o.type === 'uniform') { for (const s of [-1, 1]) B.add('chest', at(cone(0.03, 0.06, 6), s * 0.03, T * 0.42, fz + 0.02, 0, 0, s * 1.2), trim); }
    if (o.type === 'leather') B.add('chest', at(rbox(0.04, T * 0.95, 0.03, 0.01), 0, T * 0.2, fz + 0.005, 0, 0, 0.55), o.strap || '#3a2a20');
    if (o.type === 'apron') { B.add('chest', at(rbox(sh * 1.1, T * 0.5, 0.025, 0.01), 0, T * 0.15, fz + 0.012), sub); B.add('spine', at(rbox(waist * 2.0, T * 0.55, 0.025, 0.01), 0, T * 0.15, fz + 0.012), sub); B.add('hips', at(rbox(waist * 2.0, 0.28, 0.022, 0.01), 0, -0.1, 0.1 * W), sub, { ot: 0.7 }); }
    if (o.type === 'armor' || o.armorPlate || (eq.body && eq.body.plate)) { const pc = (eq.body && eq.body.plate) || o.armorPlate || lightOf(main, 0.08); B.add('chest', at(ellipsoid(sh * 0.8, T * 0.3, waist * 0.95), 0, T * 0.26, 0.012), pc); B.add('chest', at(torus(sh * 0.62, 0.012, 4, 16, Math.PI), 0, T * 0.2, 0.06, 0, 0, 0, 1, 1, 0.8), trim); }
    if (o.tabard) B.add('spine', at(rbox(0.13, T * 0.75, 0.02, 0.008), 0, T * 0.02, fz + 0.03), o.tabard, { ot: 0.7 });
    if (o.scarf) B.add('chest', at(torus(0.075, 0.035, 8, 16), 0, T * 0.52, 0.01, Math.PI / 2 - 0.25, 0, 0), o.scarf);
    else if (o.type === 'coat' || o.type === 'uniform') B.add('chest', at(torus(0.07, 0.022, 6, 14, Math.PI * 1.3), 0, T * 0.5, 0.0, Math.PI / 2 - 0.2, 0, Math.PI * 1.35), shadeOf(main, 0.05));
    if (o.spikes) for (let i = -1; i <= 1; i++) B.add('chest', spike(V(i * 0.08, T * 0.5, -0.05), V(i * 0.11, T * 0.68, -0.1), 0.025), o.spikes);
    if (robe) { B.add('chest', at(torus(sh * 0.7, 0.025, 6, 18), 0, T * 0.44, 0, Math.PI / 2), trim); B.add('spine', at(rbox(0.05, T * 0.9, 0.02, 0.008), 0, T * 0.2, fz + 0.004), trim); }
  }
  // ---------------- neck & head
  if (!rock) B.add('neck', at(cyl((b.neck || 0.05), (b.neck || 0.05) * 0.92, neckLen + 0.02, 10), 0, neckLen / 2, 0), bones ? (sp.boneColor || '#e9e2cc') : skin);
  buildHead(B, sp, hc, hr, hs);
  // ---------------- arms
  const ar = b.armR;
  for (const s of ['R', 'L']) {
    const far = s === 'L';
    if (bones) { const bc = sp.boneColor || '#e9e2cc'; B.add('arm' + s, limb(ar * 0.55, b.armU, ar * 0.45, 8), bc); B.add('fore' + s, limb(ar * 0.5, b.armF, ar * 0.4, 8), bc); B.add('hand' + s, at(ellipsoid(0.035, 0.045, 0.03), 0, -0.035, 0), bc); continue; }
    if (rock) { const c = sp.rock || '#8d8a86'; B.add('arm' + s, at(new THREE.IcosahedronGeometry(ar * 1.15, 0), 0, -b.armU * 0.45, 0, 0, 0, 0, 1, 1.6, 1), c, { flat: true }); B.add('fore' + s, at(new THREE.IcosahedronGeometry(ar * 1.2, 0), 0, -b.armF * 0.45, 0, 0.3, 0, 0, 1, 1.5, 1), shadeOf(c, 0.05), { flat: true }); B.add('hand' + s, at(new THREE.IcosahedronGeometry(ar * 1.5, 0), 0, -ar * 0.8, 0, 0.5, 0.2, 0), shadeOf(c, 0.12), { flat: true }); if (sp.eyeGlow) B.add('fore' + s, at(new THREE.OctahedronGeometry(ar * 0.35, 0), 0, -b.armF * 0.45, ar * 1.05), sp.eyeGlow, { glow: 1 }); continue; }
    const sd = s === 'R' ? -1 : 1;
    B.add('arm' + s, at(ellipsoid(ar * 1.12, ar * 1.3, ar * 1.1, 14, 10), sd * ar * 0.04, -ar * 0.42, 0), sleeve); // deltoid
    B.add('arm' + s, limbP(b.armU, [[0, ar * 1.04], [0.3, ar * 1.0], [0.6, ar * 0.93], [0.88, ar * 0.8], [1, ar * 0.78]], 12, { front: [[0, 1], [0.5, 1.12], [0.85, 1], [1, 1]] }), sleeve);
    B.add('fore' + s, limbP(b.armF, [[0, ar * 0.8], [0.24, ar * 0.9], [0.55, ar * 0.78], [0.86, ar * 0.62], [1, ar * 0.6]], 12, { sx: 1.06 }), sleeve);
    const bracer = (eq.arms && eq.arms.bracer) || o.bracer;
    if (bracer) B.add('fore' + s, at(cyl(ar * 0.86, ar * 1.0, b.armF * 0.5, 10), 0, -b.armF * 0.62, 0), bracer);
    else if (!o.bareArms) B.add('fore' + s, at(torus(ar * 0.72, 0.014, 5, 14), 0, -b.armF * 0.86, 0, Math.PI / 2), shadeOf(sleeve, 0.12));
    const pd = (eq.arms && eq.arms.pauldron) || (o.pauldron && (s === 'R' || o.bothPauldrons) ? o.pauldron : null);
    if (pd) { B.add('arm' + s, at(sphere(ar * 1.75, 12, 8), 0, 0.012, 0, 0, 0, 0, 1, 0.75, 1), pd); B.add('arm' + s, at(torus(ar * 1.55, 0.012, 4, 14), 0, -ar * 0.6, 0, Math.PI / 2), lightOf(pd, 0.15)); }
    const gl = (eq.hands && eq.hands.color) || o.glove;
    // fist: back of the hand, a curled row of fingers on the palm side, and a thumb wrapped over the front
    const hc2 = gl || glove, inn = -sd;
    const fist = rbox(0.046, 0.066, 0.06, 0.021, 2); warp(fist, (x, y, z) => [x * (y > 0 ? 1 - 0.25 * (y / 0.033) : 1), y, z * (y > 0 ? 1 - 0.18 * (y / 0.033) : 1)]);
    B.add('hand' + s, at(fist, 0, -0.036, 0.004), hc2);
    B.add('hand' + s, at(ellipsoid(0.014, 0.021, 0.031, 10, 6), inn * 0.018, -0.054, 0.004), shadeOf(hc2, 0.04));
    B.add('hand' + s, at(ellipsoid(0.014, 0.027, 0.015, 8, 6), inn * 0.019, -0.034, 0.03, -0.55, 0, 0), hc2);
    if (eq.hands && eq.hands.cuff) B.add('hand' + s, at(cyl(0.046, 0.052, 0.04, 10), 0, 0.005, 0), eq.hands.cuff);
    void far;
  }
  // ---------------- skirt / robe / coat tail / cape
  if (o.skirt || robe) {
    const L = robe ? hipY + 0.02 : (o.skirtLen || 0.26); const w0 = b.waist * 1.3, w1 = robe ? b.waist * 2.6 : b.waist * 2.2;
    B.add('skirt', lathe([[w0, 0.02], [w0 * 1.08, -L * 0.15], [w1 * 0.92, -L * 0.85], [w1, -L]], 16), robe ? main : o.skirt || main);
    if (o.skirtTrim || robe) B.add('skirt', at(torus(w1 * 0.99, 0.012, 4, 20), 0, -L + 0.012, 0, Math.PI / 2), o.skirtTrim || trim);
  }
  if (o.coatTail) {
    const L = tailL, c = shadeOf(main, 0.04), r0 = b.waist * W * 1.3, cz = 0.09 * W;
    const rf = (t) => r0 * (1 + 0.4 * Math.pow(t, 1.2)), kick = (t) => 0.035 * t * t;
    const half = (a0, a1, t0, t1, off = 0, ny = 3) => { const g = arcPanel(a0, a1, L * (t1 - t0), 0.013, (t) => rf(t0 + (t1 - t0) * t) + off, { zs: 0.82, na: 9, ny, kick: (t) => kick(t0 + (t1 - t0) * t) }); return at(g, 0, 0, cz); };
    for (const [a0, a1] of [[-1.35, -0.05], [0.05, 1.35]]) {
      B.add('tail', half(a0, a1, 0, 0.5), c);
      B.add('tail2', half(a0, a1, 0.5, 1), c);
      if (o.trim) B.add('tail2', at(half(a0, a1, 0.93, 1, 0.004, 1), 0, -L * 0.43, 0), o.trim, { ot: 0.6 });
    }
  }
  if (sp.cape) {
    const cp = sp.cape, L = cp.len || 0.8, Wd = (cp.w || 0.15) * 2;
    const g = rbox(Wd, L, 0.025, 0.01, 2); warp(g, (px, py, pz) => { const t = Math.min(1, Math.max(0, (L / 2 - py) / L)); return [px * (1 + t * 0.55), py, pz - Math.pow(t, 1.5) * 0.06]; });
    B.add('cape', at(g, 0, -L / 2 + 0.03, -0.01), cp.color);
    if (cp.lining) B.add('cape', at(rbox(Wd * 0.9, L * 0.9, 0.01, 0.004, 1), 0, -L / 2, 0.016), cp.lining, { outline: false });
    B.add('cape', at(torus(0.035, 0.015, 5, 10), -Wd * 0.38, 0.0, 0.04), cp.lining || '#d6b25a'); B.add('cape', at(torus(0.035, 0.015, 5, 10), Wd * 0.38, 0.0, 0.04), cp.lining || '#d6b25a');
  }
  // ---------------- weapon & shield
  if (sp.weapon) buildWeapon(B, 'weapon', sp.weapon);
  if (sp.weapon2) buildWeapon(B, 'weapon2', sp.weapon2);
  const shd = sp.shield || eq.shield;
  if (shd) buildShield(B, 'shield', shd);
  let sheath = null;
  let sheath2 = null;
  if (sheathed) {
    const waist = b.waist * W, dims = { wp: waist * (sp.female ? 1.06 : 1), T, sh, fz: Math.max(waist, sh * 0.84) * 0.75 + 0.004, W };
    sheath = buildSheath(B, sp.weapon, dims, { outfit: o.type, leather: o.sheathColor, pos: sp.sheathPos }); // (sheathPos: where the player chose to carry it, v0.6.1)
    if (sp.weapon2) sheath2 = buildSheath(B, sp.weapon2, dims, { outfit: o.type, leather: o.sheathColor, bone: 'sheath2', mirror: true, pos: sp.sheathPos }); // the left hand's sword: on the right hip
  }
  const height = hipY + T + neckLen + (hc + hr) + 0.02;
  return B.build({ rig: 'biped', hipY, thigh: L1, shin: L2, footH: FH, torso: T, armU: b.armU, armF: b.armF, height, hasWeapon: !!sp.weapon, hasWeapon2: !!sp.weapon2, sheath2, weaponType: sp.weapon && sp.weapon.type, weaponLen: sp.weapon ? (sp.weapon.len || 0.8) : 0, longSkirt: robe, spec: sp, hairChain: !!(sp.hair && (sp.hair.style === 'pony' || sp.hair.style === 'long')), hasCape: !!sp.cape, hasTail: !!o.coatTail, hasSkirt: !!(o.skirt || robe), sheath });
}

// ------------------------------------------------------------------ heads
function buildHead(B, sp, hc, hr, hs) {
  const skin = sp.skin || SKIN; const ht = sp.headType || 'human';
  if (ht === 'skull') {
    const bc = sp.boneColor || '#e9e2cc';
    B.add('head', at(warp(sphere(hr * 0.95, 14, 10), (x, y, z) => [x * (y < 0 ? 0.85 : 1), y, z]), 0, hc, 0), bc);
    B.add('head', at(rbox(hr * 1.1, hr * 0.45, hr * 0.9, 0.03), 0, hc - hr * 0.85, 0.02), shadeOf(bc, 0.06));
    for (const s of [-1, 1]) { B.add('head', at(sphere(hr * 0.26, 8, 6), s * hr * 0.36, hc + hr * 0.02, hr * 0.74), '#2a1a26', { outline: false }); B.add('head', at(sphere(hr * 0.1, 8, 6), s * hr * 0.36, hc + hr * 0.02, hr * 0.86), sp.eyeGlow || '#7fe3ff', { glow: 1 }); }
    if (sp.helmet) B.add('head', at(lathe([[hr * 1.1, 0], [hr * 1.08, hr * 0.5], [hr * 0.7, hr * 1.0], [0.001, hr * 1.12]], 14), 0, hc + hr * 0.15, 0), sp.helmetColor || '#7a7a80');
    return;
  }
  if (ht === 'golem') {
    const c = sp.rock || '#8d8a86';
    B.add('head', at(new THREE.IcosahedronGeometry(hr * 1.1, 0), 0, hc, 0, 0.3, 0.2, 0, 1.15, 0.9, 1.0), c, { flat: true });
    B.add('head', at(rbox(hr * 1.3, hr * 0.22, 0.03, 0.01), 0, hc + hr * 0.05, hr * 0.95), sp.eyeGlow || '#ffb347', { glow: 1 });
    if (sp.moss) B.add('head', at(ellipsoid(hr * 1.0, hr * 0.3, hr * 0.9), 0, hc + hr * 0.75, 0), sp.moss, { flat: true });
    return;
  }
  // head sphere with an anime-style narrower chin
  const head = warp(sphere(hr, 24, 18), (x, y, z) => { const t = Math.max(0, -y / hr); return [x * (1 - 0.3 * t * t), y * (y < 0 ? 1.05 : 1), z + (y < 0 ? t * t * hr * 0.12 : 0) - 0.04 * hr * Math.min(1, Math.max(0, -z / (0.6 * hr)))]; }); // (the back of the head is flattened smoothly; a step here showed as a line down the cheek)
  if (ht === 'hood') {
    const hcCol = sp.hoodColor || '#3d3446';
    B.add('head', at(sphere(hr * 0.98, 14, 10), 0, hc, 0), '#1a1220', { outline: false });
    const hood = cut(sphere(hr * 1.28, 18, 14), (x, y, z) => z > hr * 0.55 && y > -hr * 0.85 && Math.abs(x) < hr * 0.82);
    B.add('head', at(hood, 0, hc + hr * 0.08, -hr * 0.05), hcCol);
    B.add('head', at(cone(hr * 0.5, hr * 0.8, 8), 0, hc + hr * 0.6, -hr * 0.9, -1.0), hcCol);
    if (sp.mask) { B.add('head', at(ellipsoid(hr * 0.72, hr * 0.85, hr * 0.4), 0, hc - hr * 0.05, hr * 0.62), sp.mask); for (const s of [-1, 1]) B.add('head', at(ellipsoid(hr * 0.16, hr * 0.07, 0.02), s * hr * 0.3, hc + hr * 0.08, hr * 0.98), '#140c18', { outline: false }); B.add('head', at(rbox(0.012, hr * 1.2, 0.012, 0.004), 0, hc - hr * 0.05, hr * 1.0), sp.maskLine || '#d9b24c', { outline: false }); }
    else { for (const s of [-1, 1]) B.add('head', at(sphere(hr * 0.11, 8, 6), s * hr * 0.32, hc + hr * 0.05, hr * 0.85, 0, 0, 0, 1, 0.6, 1), sp.eyeGlow || '#ffd166', { glow: 1 }); if (sp.scarf) B.add('head', at(ellipsoid(hr * 0.8, hr * 0.45, hr * 0.55), 0, hc - hr * 0.5, hr * 0.45), sp.scarf); }
    return;
  }
  B.add('head', at(head, 0, hc, 0.005), skin);
  // face (texture shell) and ears
  const tex = faceTexture({ skin, eyes: sp.eyes, female: sp.female, style: sp.eyeStyle, mouth: sp.mouth, brow: sp.hair ? shadeOf(sp.hair.color, 0.25) : '#3a3040' });
  B.attach('head', () => makeFaceMesh(tex, hr * 1.006, [0, hc, 0.005]));
  for (const s of [-1, 1]) B.add('head', at(ellipsoid(hr * 0.14, hr * 0.22, hr * 0.1), s * hr * 0.97, hc - hr * 0.05, -hr * 0.05), skin);
  if (sp.beard) { B.add('head', at(ellipsoid(hr * 0.75, hr * 0.55, hr * 0.5), 0, hc - hr * 0.62, hr * 0.42), sp.beard); B.add('head', at(ellipsoid(hr * 0.45, hr * 0.12, hr * 0.12), 0, hc - hr * 0.28, hr * 0.9), shadeOf(sp.beard, 0.1)); }
  const helm = sp.helmet || (sp.equip && sp.equip.head && sp.equip.head.kind === 'helm' ? 'great' : null);
  if (helm) { buildHelmet(B, sp, hc, hr, helm); return; }
  if (sp.hair && sp.hair.style !== 'bald') buildHair(B, sp, hc, hr, hs);
  if (sp.headwear === 'bandana') { const c = sp.headwearColor || '#c0453a'; B.add('head', at(torus(hr * 1.06, hr * 0.12, 6, 18), 0, hc + hr * 0.35, 0, Math.PI / 2 + 0.15), c); B.add('head', at(sphere(hr * 0.16), 0, hc + hr * 0.3, -hr * 1.1), c); B.add('head', at(rbox(hr * 0.2, hr * 0.6, 0.02, 0.006), hr * 0.12, hc - hr * 0.05, -hr * 1.12, 0.2, 0, 0.3), c); if (!sp.hair || sp.hair.style === 'bald') B.add('head', at(cut(sphere(hr * 1.04, 14, 10), (x, y) => y < hr * 0.3), 0, hc, 0), c); }
  if (sp.headwear === 'scarf') { const c = sp.headwearColor || '#e7c45a'; B.add('head', at(cut(sphere(hr * 1.14, 16, 12), (x, y, z) => y < hr * 0.15 && z > -hr * 0.2), 0, hc + 0.01, -0.01), c); B.add('head', at(sphere(hr * 0.18), hr * 0.2, hc - hr * 0.1, -hr * 1.1), c); }
  if (sp.hairpin) B.add('head', at(rbox(hr * 0.35, hr * 0.08, 0.02, 0.008), -hr * 0.5, hc + hr * 0.62, hr * 0.62, 0, 0.5, 0.3), sp.hairpin);
  const eqh = sp.equip && sp.equip.head;
  if (eqh && eqh.kind === 'circlet') { B.add('head', at(torus(hr * 1.1, 0.012, 5, 20), 0, hc + hr * 0.45, 0, Math.PI / 2 + 0.2), eqh.color); B.add('head', at(new THREE.OctahedronGeometry(0.022, 0), 0, hc + hr * 0.6, hr * 1.08), eqh.gem || '#8fd0ff', { glow: 0.6 }); }
  if (eqh && eqh.kind === 'cap') { B.add('head', at(cut(sphere(hr * 1.2, 16, 12), (x, y) => y < hr * 0.15), 0, hc + 0.01, 0), eqh.color); B.add('head', at(cyl(hr * 1.22, hr * 1.22, 0.02, 18), 0, hc + hr * 0.18, 0), shadeOf(eqh.color, 0.15)); }
}

function buildHair(B, sp, hc, hr, hs) {
  const hcol = sp.hair.color, st = sp.hair.style; const C = V(0, hc + 0.008, 0);
  const dark = shadeOf(hcol, 0.08);
  const rr = hr * 1.085;
  // cap: open in front of the face
  const capCut = st === 'bob' || st === 'long' ? (x, y, z) => z > hr * 0.15 && y < hr * 0.42 : (x, y, z) => (z > hr * 0.15 && y < hr * 0.42) || (y < -hr * 0.45 && z > -hr * 0.35) || y < -hr * 0.8;
  B.add('head', at(cut(sphere(rr, 22, 16), capCut), C.x, C.y, C.z - 0.004), hcol);
  // bangs over the forehead
  const nB = st === 'bob' ? 9 : 8;
  for (let i = 0; i < nB; i++) {
    const a = -1.0 + (i / (nB - 1)) * 2.0; const len = (st === 'bob' ? 0.085 : 0.1 + (i % 2) * 0.02) * hs;
    const from = V(Math.sin(a) * rr * 0.9, C.y + hr * 0.66, Math.cos(a) * rr * 0.76);
    const to = V(Math.sin(a) * rr * 0.98 + (st === 'swept' ? 0.04 : 0) + (i % 3 - 1) * 0.008, C.y + hr * 0.66 - len, Math.cos(a) * rr * 0.97 + 0.012);
    B.add('head', spike(from, to, 0.03 * hs, 6, 0.42), i % 2 ? dark : hcol);
  }
  if (st === 'spiky' || st === 'swept') {
    const pts = [[-0.8, 0.5], [0, 0.95], [0.8, 0.5], [-1.5, 0.2], [1.5, 0.2], [-2.2, 0.1], [2.2, 0.1], [3.14, 0.25], [2.7, -0.1], [-2.7, -0.1]];
    for (const [a, el] of pts) { const n = V(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).normalize(); if (n.z > 0.5 && el < 0.6) continue; const from = C.clone().addScaledVector(n, rr * 0.75); const to = C.clone().addScaledVector(n, rr * (st === 'swept' ? 1.32 : 1.5)).add(V(0, -0.04, -0.02)); B.add('head', spike(from, to, 0.05 * hs, 6, 0.7), (Math.round(a * 3) % 2) ? dark : hcol); }
    for (const s of [-1, 1]) B.add('head', spike(V(s * rr * 0.86, C.y + hr * 0.1, hr * 0.25), V(s * rr * 0.95, C.y - hr * 0.55, hr * 0.32), 0.035 * hs, 6, 0.5), hcol);
    // nape: a few strands falling over the back of the neck
    for (const [a, l] of [[-0.45, 0.5], [0, 0.62], [0.45, 0.5], [-0.9, 0.4], [0.9, 0.4]]) { const n = V(Math.sin(Math.PI + a), -0.15, Math.cos(Math.PI + a)).normalize(); const from = C.clone().addScaledVector(n, rr * 0.8).add(V(0, hr * 0.2, 0)); const to = C.clone().addScaledVector(n, rr * 1.02).add(V(0, -hr * l - hr * 0.25, -0.01)); B.add('head', spike(from, to, 0.045 * hs, 6, 0.55), Math.abs(a) > 0.6 ? dark : hcol); }
  }
  if (st === 'bob') { for (const s of [-1, 1]) B.add('head', at(ellipsoid(hr * 0.42, hr * 0.75, hr * 0.6), s * hr * 0.82, C.y - hr * 0.35, -hr * 0.05), hcol); B.add('head', at(ellipsoid(hr * 1.0, hr * 0.6, hr * 0.55), 0, C.y - hr * 0.45, -hr * 0.55), hcol); }
  if (st === 'pony' || st === 'long') { for (const s of [-1, 1]) B.add('head', spike(V(s * rr * 0.84, C.y + hr * 0.25, hr * 0.3), V(s * rr * 0.92, C.y - hr * (st === 'long' ? 0.95 : 0.6), hr * 0.38), 0.04 * hs, 6, 0.5), hcol); }
  if (st === 'pony') {
    B.add('hair1', at(torus(0.03, 0.014, 5, 10), 0, 0, 0, Math.PI / 2), sp.hairTie || '#e04a5a');
    B.add('hair1', limb(0.052 * hs, 0.17 * hs, 0.045 * hs, 8), hcol);
    B.add('hair2', limb(0.045 * hs, 0.17 * hs, 0.012, 8), hcol);
  }
  if (st === 'long') {
    B.add('hair1', at(rbox(hr * 1.7, 0.2 * hs, 0.07, 0.03), 0, -0.08 * hs, 0.02), hcol);
    const g = rbox(hr * 1.6, 0.22 * hs, 0.06, 0.03); warp(g, (x, y, z) => [x * (1 - Math.max(0, (0.11 * hs - y) / (0.22 * hs)) * 0.5), y, z]);
    B.add('hair2', at(g, 0, -0.1 * hs, 0.02), dark);
    if (sp.braid) for (let i = 0; i < 4; i++) B.add('hair2', at(torus(0.03, 0.01, 4, 8), 0, -0.04 - i * 0.045, 0.06, Math.PI / 2), shadeOf(hcol, 0.2), { outline: false });
  }
  // glossy highlight band on the hair (front-top)
  const arcL = Math.PI * 0.6; const hy = rr * 0.5; const hrad = Math.sqrt(rr * rr - hy * hy) * 1.012;
  const hl = torus(hrad, 0.0075, 3, 20, arcL); hl.rotateX(Math.PI / 2); hl.rotateY(arcL / 2 - Math.PI / 2); hl.translate(C.x, C.y + hy, C.z - 0.004);
  B.add('head', hl, lightOf(hcol, 0.45), { outline: false });
}

function buildHelmet(B, sp, hc, hr, kind) {
  const eqh = sp.equip && sp.equip.head; const m = (eqh && eqh.color) || sp.helmetColor || '#9aa6b5';
  if (kind === 'kettle') { B.add('head', at(cut(sphere(hr * 1.15, 16, 12), (x, y) => y < hr * 0.1), 0, hc, 0), m); B.add('head', at(cyl(hr * 1.6, hr * 1.5, 0.025, 20), 0, hc + hr * 0.12, 0), shadeOf(m, 0.08)); return; }
  B.add('head', at(warp(sphere(hr * 1.2, 18, 14), (x, y, z) => [x, y * (y < 0 ? 1.15 : 1.05), z]), 0, hc + 0.005, 0), m);
  B.add('head', at(rbox(hr * 1.5, hr * 0.14, 0.03, 0.01), 0, hc + hr * 0.08, hr * 1.12, 0, 0, 0), '#140c18', { outline: false });
  if (sp.visorGlow) B.add('head', at(rbox(hr * 1.1, hr * 0.06, 0.02, 0.005), 0, hc + hr * 0.08, hr * 1.14), sp.visorGlow, { glow: 1 });
  B.add('head', at(rbox(0.016, hr * 1.4, hr * 2.2, 0.006), 0, hc + hr * 0.4, 0), lightOf(m, 0.12));
  if (sp.horns) for (const s of [-1, 1]) B.add('head', spike(V(s * hr * 0.8, hc + hr * 0.6, 0), V(s * hr * 1.7, hc + hr * 1.9, -hr * 0.3), 0.045, 7, 1), sp.horns);
  if (sp.plume) B.add('head', at(ellipsoid(0.04, 0.12, 0.2), 0, hc + hr * 1.35, -hr * 0.4, 0.5), sp.plume);
  if (eqh && eqh.trim) B.add('head', at(torus(hr * 1.2, 0.012, 4, 20), 0, hc - hr * 0.1, 0, Math.PI / 2), eqh.trim);
}

export function buildShield(B, bone, s) {
  const c = s.color || '#6a4a32', m = s.metal || '#a9b0bb';
  if (s.type === 'holy') { // 神聖剣's shield (v0.6.1): white, edged in gold, a golden sun on its face
    const H = 0.52, Wd = 0.32, pts = (k) => [[-Wd / 2 * k, H * 0.4 * k], [0, H * 0.47 * k], [Wd / 2 * k, H * 0.4 * k], [Wd / 2 * k, -H * 0.04 * k], [0, -H * 0.6 * k], [-Wd / 2 * k, -H * 0.04 * k]];
    B.add(bone, at(slab(pts(1.09), 0.024, 0.006), -0.004, 0, 0, 0, Math.PI / 2, 0), m); // the rim
    B.add(bone, at(slab(pts(1), 0.032, 0.006), 0, 0, 0, 0, Math.PI / 2, 0), c);
    const cy = H * 0.02, gold = s.gem || '#ffd36b';
    B.add(bone, at(cyl(0.058, 0.058, 0.014, 18), 0.022, cy, 0, 0, 0, Math.PI / 2), gold, { glow: 0.35 });
    B.add(bone, at(torus(0.078, 0.008, 4, 20), 0.02, cy, 0, 0, Math.PI / 2, 0), m);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r = k % 2 ? 0.1 : 0.115; B.add(bone, at(rbox(0.008, k % 2 ? 0.03 : 0.05, 0.014, 0.003), 0.021, cy + Math.sin(a) * r, Math.cos(a) * r, Math.PI / 2 - a, 0, 0), gold, { outline: false, glow: 0.25 }); }
  } else if (s.type === 'kite' || s.type === 'tower') {
    const H = s.type === 'tower' ? 0.62 : 0.46, Wd = s.type === 'tower' ? 0.34 : 0.3;
    const g = slab([[-Wd / 2, H * 0.4], [Wd / 2, H * 0.4], [Wd / 2, -H * 0.05], [0, -H * 0.6], [-Wd / 2, -H * 0.05]], 0.03, 0.006);
    B.add(bone, at(g, 0, 0, 0, 0, Math.PI / 2, 0), c);
    B.add(bone, at(rbox(0.012, H * 0.9, 0.05, 0.004), 0.022, -H * 0.05, 0), m);
    B.add(bone, at(sphere(0.035, 8, 6), 0.028, H * 0.05, 0), s.gem || m, { glow: s.gem ? 0.5 : 0 });
  } else {
    B.add(bone, at(cyl(0.17, 0.17, 0.035, 20), 0, 0, 0, 0, 0, Math.PI / 2), c);
    B.add(bone, at(torus(0.17, 0.018, 5, 22), 0.0, 0, 0, 0, Math.PI / 2), m);
    B.add(bone, at(sphere(0.045, 10, 8), 0.025, 0, 0, 0, 0, 0, 0.6, 1, 1), m);
  }
}
