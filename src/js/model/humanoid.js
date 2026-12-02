// 3D humanoid models (players, NPCs, humanoid enemies & bosses) built from independent rigid parts.
// Model faces +Z, the character's right side is -X. Limbs hang from their joints with rounded ends on the joint.
import * as THREE from 'three';
import { ModelBuilder } from './builder.js';
import { limb, ellipsoid, sphere, rbox, cyl, cone, torus, lathe, at, warp, cut, slab } from './shapes.js';
import { faceTexture, makeFaceMesh } from './face.js';
import { buildWeapon } from './weapons3d.js';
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
  const L1 = b.thigh, FH = 0.06, L2 = b.shin - FH; const hipY = L1 + L2 + FH;
  const skin = sp.skin || SKIN; const legs = sp.legs || { pants: '#3b3346', boots: '#5a3f33' };
  const eq = sp.equip || {};
  const W = (o.bulk || 1);
  const sleeve = o.sleeve || o.main, glove = (eq.hands && eq.hands.color) || o.handColor || skin;
  const robe = o.type === 'robe', bones = o.type === 'bones', rock = o.type === 'rock';
  // ---------------- skeleton
  B.bone('root', null, [0, 0, 0]);
  B.bone('hips', 'root', [0, hipY, 0]);
  const hx = (b.legR || 0.065) * 1.35 * (rock ? 1.6 : 1);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('thigh' + s, 'hips', [side * hx, -0.03, 0]); B.bone('shin' + s, 'thigh' + s, [0, -L1, 0]); B.bone('foot' + s, 'shin' + s, [0, -L2, 0]);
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
  B.bone('shield', 'foreL', [b.armR * 1.6, -b.armF * 0.45, 0]);
  B.bone('cape', 'chest', [0, T * 0.5, -0.1 * W]);
  B.bone('tail', 'hips', [0, 0.04, -0.09 * W]);
  B.bone('skirt', 'hips', [0, 0.05, 0]);
  const hc = 0.135 * hs, hr = 0.145 * hs; // head centre & radius (head bone frame)
  B.bone('hair1', 'head', [0, hc + hr * 0.35, -hr * 0.9]); B.bone('hair2', 'hair1', [0, -0.17 * hs, -0.02]);

  // ---------------- legs
  const lr = b.legR || 0.065;
  for (const s of ['R', 'L']) {
    if (robe) continue;
    if (bones) { B.add('thigh' + s, limb(lr * 0.42, L1, lr * 0.35, 8), sp.boneColor || '#e9e2cc'); B.add('shin' + s, limb(lr * 0.4, L2, lr * 0.32, 8), sp.boneColor || '#e9e2cc'); B.add('foot' + s, at(rbox(0.07, 0.05, 0.17, 0.02), 0, -0.035, 0.04), sp.boneColor || '#e9e2cc'); continue; }
    if (rock) { const c = sp.rock || '#8d8a86'; B.add('thigh' + s, at(new THREE.IcosahedronGeometry(lr * 1.3, 0), 0, -L1 * 0.45, 0, 0, 0, 0, 1, 1.5, 1), c, { flat: true }); B.add('shin' + s, at(new THREE.IcosahedronGeometry(lr * 1.25, 0), 0, -L2 * 0.4, 0, 0, 0, 0, 1, 1.4, 1), shadeOf(c, 0.06), { flat: true }); B.add('foot' + s, at(rbox(lr * 2.4, 0.09, lr * 3.2, 0.02), 0, -0.02, 0.04), shadeOf(c, 0.12)); continue; }
    B.add('thigh' + s, limb(lr, L1, lr * 0.82, 10), (legs.thighArmor || legs.pants));
    B.add('shin' + s, limb(lr * 0.8, L2, lr * 0.66, 10), legs.pants);
    const bootTop = -L2 * 0.38;
    B.add('shin' + s, at(cyl(lr * 0.72, lr * 0.86, L2 + bootTop + 0.01, 12), 0, (bootTop - L2) / 2, 0), legs.boots);
    B.add('shin' + s, at(torus(lr * 0.86, 0.012, 5, 14), 0, bootTop, 0, Math.PI / 2), lightOf(legs.boots, 0.15));
    B.add('foot' + s, at(rbox(0.088, 0.07, 0.2, 0.028), 0, -0.027, 0.045), legs.boots);
    if (legs.greave || (eq.legs && eq.legs.greave)) { const gc = (eq.legs && eq.legs.greave) || legs.greave; B.add('shin' + s, at(cyl(lr * 0.8, lr * 0.9, L2 * 0.55, 10), 0, -L2 * 0.42, 0.006), gc); B.add('shin' + s, at(ellipsoid(lr * 0.7, lr * 0.65, lr * 0.5), 0, 0, lr * 0.55), lightOf(gc, 0.1)); }
  }
  // ---------------- pelvis / waist
  if (bones) { B.add('hips', at(ellipsoid(0.1, 0.05, 0.06), 0, 0, 0), sp.boneColor || '#e9e2cc'); if (o.armor) B.add('hips', at(cyl(0.14, 0.12, 0.12, 8), 0, -0.02, 0), o.armor); }
  else if (rock) B.add('hips', at(new THREE.IcosahedronGeometry(b.waist * 1.2, 0), 0, 0, 0, 0, 0, 0, 1.2, 0.7, 0.9), shadeOf(sp.rock || '#8d8a86', 0.08), { flat: true });
  else {
    B.add('hips', at(rbox(b.waist * 2.5 * W, 0.16, 0.17 * W, 0.05), 0, 0.0, 0), legs.pants);
    if (o.belt !== false && !robe) { B.add('hips', at(cyl(b.waist * 1.3 * W, b.waist * 1.3 * W, 0.045, 14), 0, 0.065, 0, 0, 0, 0, 1, 1, 0.72), o.belt || '#5a3b2a'); B.add('hips', at(rbox(0.05, 0.04, 0.02, 0.006), 0, 0.065, 0.09 * W), o.trim || '#d6b25a'); }
    if (o.pouch !== false && !robe) B.add('hips', at(rbox(0.06, 0.07, 0.05, 0.015), b.waist * 1.25 * W, 0.0, 0.02), o.pouch || '#7a5236');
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
    B.add('spine', at(cyl(waist * 1.0, waist * 1.08, T * 0.47, 14), 0, T * 0.22, 0, 0, 0, 0, 1, 1, chestZ), main);
    B.add('chest', at(cyl(waist * 1.08, sh * 0.82, T * 0.5, 14), 0, T * 0.24, 0, 0, 0, 0, 1, 1, chestZ), main);
    B.add('chest', at(ellipsoid(sh * 0.86, 0.075, sh * 0.62), 0, T * 0.48, 0), main);
    const fz = waist * chestZ + 0.002;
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
    B.add('arm' + s, sphere(ar * 1.18, 12, 8), sleeve);
    B.add('arm' + s, limb(ar, b.armU, ar * 0.88, 10), sleeve);
    B.add('fore' + s, limb(ar * 0.88, b.armF, ar * 0.76, 10), sleeve);
    const bracer = (eq.arms && eq.arms.bracer) || o.bracer;
    if (bracer) B.add('fore' + s, at(cyl(ar * 0.86, ar * 1.0, b.armF * 0.5, 10), 0, -b.armF * 0.62, 0), bracer);
    else B.add('fore' + s, at(torus(ar * 0.8, 0.014, 5, 12), 0, -b.armF * 0.86, 0, Math.PI / 2), shadeOf(sleeve, 0.12));
    const pd = (eq.arms && eq.arms.pauldron) || (o.pauldron && (s === 'R' || o.bothPauldrons) ? o.pauldron : null);
    if (pd) { B.add('arm' + s, at(sphere(ar * 1.75, 12, 8), 0, 0.012, 0, 0, 0, 0, 1, 0.75, 1), pd); B.add('arm' + s, at(torus(ar * 1.55, 0.012, 4, 14), 0, -ar * 0.6, 0, Math.PI / 2), lightOf(pd, 0.15)); }
    const gl = (eq.hands && eq.hands.color) || o.glove;
    B.add('hand' + s, at(ellipsoid(0.042, 0.05, 0.046), 0, -0.033, 0.004), gl || glove);
    B.add('hand' + s, at(sphere(0.018, 8, 6), (s === 'R' ? 1 : -1) * 0.03, -0.02, 0.03), gl || glove);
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
    const L = o.tailLen || 0.42; const c = shadeOf(main, 0.04);
    const panel = (x, ry) => { const g = rbox(0.13, L, 0.024, 0.01); warp(g, (px, py, pz) => [px * (1 + Math.max(0, (L / 2 - py) / L) * 0.35), py, pz]); return at(g, x, -L / 2, 0, -0.08, ry); };
    B.add('tail', panel(-0.075, 0.25), c); B.add('tail', panel(0.075, -0.25), c);
    if (o.trim) B.add('tail', at(rbox(0.3, 0.025, 0.03, 0.008), 0, -L + 0.012, -0.03), o.trim, { ot: 0.6 });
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
  const shd = sp.shield || eq.shield;
  if (shd) buildShield(B, 'shield', shd);
  const height = hipY + T + neckLen + (hc + hr) + 0.02;
  return B.build({ rig: 'biped', hipY, thigh: L1, shin: L2, footH: FH, torso: T, armU: b.armU, armF: b.armF, height, hasWeapon: !!sp.weapon, weaponType: sp.weapon && sp.weapon.type, weaponLen: sp.weapon ? (sp.weapon.len || 0.8) : 0, longSkirt: robe, spec: sp, hairChain: !!(sp.hair && (sp.hair.style === 'pony' || sp.hair.style === 'long')), hasCape: !!sp.cape, hasTail: !!o.coatTail, hasSkirt: !!(o.skirt || robe) });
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
  const head = warp(sphere(hr, 20, 16), (x, y, z) => { const t = Math.max(0, -y / hr); return [x * (1 - 0.3 * t * t), y * (y < 0 ? 1.05 : 1), z + (y < 0 ? t * t * hr * 0.12 : 0) - (z < 0 ? 0.04 * hr : 0)]; });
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
  if (s.type === 'kite' || s.type === 'tower') {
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
