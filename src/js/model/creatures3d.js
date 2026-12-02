// 3D creatures built from rigid parts: quadrupeds (rabbit / wolf / boar / wolf king), slimes, bats and wisps.
import * as THREE from 'three';
import { ModelBuilder } from './builder.js';
import { limb, ellipsoid, sphere, rbox, cyl, cone, torus, at, warp, slab } from './shapes.js';
import { faceTexture, makeFaceMesh } from './face.js';
import { shadeOf, lightOf } from '../core/util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function spike(from, to, r, seg = 6, flat = 1) { const d = to.clone().sub(from); const len = d.length(); const g = new THREE.ConeGeometry(r, len, seg); g.translate(0, len / 2, 0); g.scale(1, 1, flat); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(from.x, from.y, from.z); return g; }
function eyes(B, bone, x, y, z, r, glow) {
  for (const s of [-1, 1]) {
    if (glow) { B.add(bone, at(sphere(r, 8, 6), s * x, y, z), glow, { glow: 1 }); continue; }
    B.add(bone, at(sphere(r, 8, 6), s * x, y, z), '#1c1424', { outline: false });
    B.add(bone, at(sphere(r * 0.35, 6, 4), s * x - s * r * 0.2, y + r * 0.35, z + r * 0.7), '#ffffff', { outline: false, glow: 1 });
  }
}

export function buildQuad(name, sp) {
  const B = new ModelBuilder(name);
  const L = sp.bodyL, H = sp.bodyH, up = sp.legUp, lo = sp.legLo, lr = sp.legR || 0.045;
  const hipY = up + lo + H * 0.12;
  const Wd = sp.width || H * 0.78;
  const c = sp.main, belly = sp.belly || lightOf(c, 0.3), dark = sp.dark || shadeOf(c, 0.2);
  B.bone('root', null, [0, 0, 0]);
  B.bone('body', 'root', [0, hipY, 0]);
  B.bone('neck', 'body', [0, H * 0.22, L * 0.4]);
  B.bone('head', 'neck', [0, H * 0.12, L * 0.12]);
  B.bone('jaw', 'head', [0, -H * 0.12, L * 0.05]);
  B.bone('earR', 'head', [-Wd * 0.28, H * 0.22, -0.02]); B.bone('earL', 'head', [Wd * 0.28, H * 0.22, -0.02]);
  B.bone('tail1', 'body', [0, H * 0.18, -L * 0.48]); B.bone('tail2', 'tail1', [0, 0, -(sp.tailL || 0.3) * 0.5]);
  const legs = { FR: [-1, 1], FL: [1, 1], BR: [-1, -1], BL: [1, -1] };
  for (const k in legs) { const [sx, sz] = legs[k]; B.bone('leg' + k, 'body', [sx * Wd * 0.38, -H * 0.15, sz * L * 0.32]); B.bone('low' + k, 'leg' + k, [0, -up, 0]); }
  // body
  if (sp.kind === 'rabbit') {
    B.add('body', ellipsoid(Wd * 0.62, H * 0.55, L * 0.55), c);
    B.add('body', at(ellipsoid(Wd * 0.5, H * 0.35, L * 0.4), 0, -H * 0.18, L * 0.05), belly, { outline: false });
    B.add('tail1', at(sphere(0.06, 8, 6), 0, 0.02, 0), lightOf(c, 0.25));
  } else if (sp.kind === 'boar') {
    B.add('body', warp(ellipsoid(Wd * 0.6, H * 0.55, L * 0.55, 16, 12), (x, y, z) => [x, y * (z > 0 ? 1.08 : 0.95), z]), c);
    B.add('body', at(ellipsoid(Wd * 0.5, H * 0.3, L * 0.45), 0, -H * 0.25, 0), belly, { outline: false });
    for (let i = 0; i < 9; i++) { const z = L * (0.35 - i * 0.09); B.add('body', spike(V(0, H * 0.4, z), V(0, H * 0.72 + (i % 2) * 0.05, z - 0.06), 0.05, 5, 0.5), dark); }
    B.add('tail1', at(torus(0.035, 0.012, 4, 10, Math.PI * 1.6), 0, 0, -0.02, 0, Math.PI / 2), dark);
  } else {
    B.add('body', warp(ellipsoid(Wd * 0.55, H * 0.5, L * 0.55, 16, 12), (x, y, z) => [x * (z > 0 ? 1.1 : 0.9), y * (z > 0 ? 1.12 : 0.92), z]), c);
    B.add('body', at(ellipsoid(Wd * 0.45, H * 0.28, L * 0.45), 0, -H * 0.22, L * 0.05), belly, { outline: false });
    B.add('body', at(ellipsoid(Wd * 0.4, H * 0.2, L * 0.48), 0, H * 0.3, -L * 0.02), dark, { outline: false });
    for (let i = 0; i < 6; i++) { const z = L * (0.3 - i * 0.12); B.add('body', spike(V(0, H * 0.38, z), V(0, H * 0.58, z - 0.1), 0.045, 4, 0.5), dark); }
    if (sp.mane) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const n = V(Math.cos(a), Math.sin(a) * 0.9 + 0.2, 0.3).normalize(); B.add('neck', spike(V(n.x * Wd * 0.35, n.y * H * 0.35, -0.02), V(n.x * Wd * 0.75, n.y * H * 0.75, -0.12), 0.07, 5, 0.6), i % 2 ? sp.mane : lightOf(sp.mane, 0.1)); }
    if (sp.armor) { B.add('body', at(rbox(Wd * 0.85, 0.05, L * 0.5, 0.02), 0, H * 0.46, 0.02), sp.armor); for (let i = -1; i <= 1; i++) B.add('body', at(rbox(Wd * 0.9, 0.04, 0.03, 0.01), 0, H * 0.48, L * 0.16 * i), shadeOf(sp.armor, 0.3)); }
    if (sp.scar) B.add('body', at(rbox(0.012, 0.12, 0.03, 0.004), Wd * 0.5, H * 0.1, 0.05, 0, 0, 0.6), lightOf(c, 0.5), { outline: false });
    // bushy tail
    const T = sp.tailL || 0.5, tw = sp.tailW || 0.075;
    B.add('tail1', at(ellipsoid(tw * 1.0, tw * 1.0, T * 0.32), 0, 0, -T * 0.25, 0.4), c);
    B.add('tail2', at(ellipsoid(tw * 1.25, tw * 1.2, T * 0.35), 0, 0, -T * 0.25, 0.3), lightOf(c, 0.05));
    if (sp.tailTip) B.add('tail2', at(ellipsoid(tw * 0.8, tw * 0.8, T * 0.15), 0, -0.02, -T * 0.52, 0.3), sp.tailTip);
  }
  // neck & head
  const hs = sp.headS || 1;
  if (sp.kind === 'rabbit') {
    B.add('head', at(sphere(0.13 * hs, 14, 10), 0, 0, 0.02), c);
    B.add('head', at(ellipsoid(0.07, 0.06, 0.06), 0, -0.04, 0.1), lightOf(c, 0.2), { outline: false });
    B.add('head', at(sphere(0.018, 6, 5), 0, -0.01, 0.14), '#e98a9a', { outline: false });
    for (const s of ['R', 'L']) { B.add('ear' + s, at(limb(0.03, 0.2, 0.026, 8), 0, -0.02, -0.02, Math.PI), sp.earColor || c); B.add('ear' + s, at(ellipsoid(0.014, 0.075, 0.008), 0, 0.1, 0.004), '#ffb3c1', { outline: false }); }
    if (sp.horn) B.add('head', spike(V(0, 0.1, 0.06), V(0, 0.28, 0.12), 0.025, 6, 1), sp.horn);
    eyes(B, 'head', 0.075, 0.03, 0.09, 0.024, sp.eyeGlow);
  } else if (sp.kind === 'boar') {
    B.add('neck', at(ellipsoid(Wd * 0.4, H * 0.32, 0.14), 0, -0.02, 0), c);
    B.add('head', at(ellipsoid(Wd * 0.38, H * 0.32, 0.16), 0, 0, 0.06), c);
    B.add('head', at(cyl(0.06, 0.07, 0.12, 10), 0, -0.04, 0.2, Math.PI / 2), sp.snout || '#d88f87');
    B.add('head', at(cyl(0.062, 0.062, 0.01, 10), 0, -0.04, 0.265, Math.PI / 2), shadeOf(sp.snout || '#d88f87', 0.15), { outline: false });
    for (const s of [-1, 1]) B.add('jaw', spike(V(s * 0.06, 0.02, 0.12), V(s * 0.09, 0.14, 0.2), 0.02, 5, 1), sp.tusk || '#f3ead2');
    for (const s of ['R', 'L']) B.add('ear' + s, at(cone(0.04, 0.08, 5), 0, 0.03, 0, -0.4), shadeOf(c, 0.1));
    eyes(B, 'head', 0.09, 0.05, 0.14, 0.02, sp.eyeGlow);
  } else {
    B.add('neck', at(limb(Wd * 0.32, 0.16, Wd * 0.28, 10), 0, 0, 0, -1.1), c);
    B.add('head', at(ellipsoid(0.13 * hs, 0.11 * hs, 0.13 * hs), 0, 0.02, 0.02), c);
    B.add('head', at(warp(rbox(0.11 * hs, 0.08 * hs, 0.2 * hs, 0.03), (x, y, z) => [x * (1 - Math.max(0, z) * 2.2), y * (1 - Math.max(0, z) * 1.5), z]), 0, 0.0, 0.16 * hs), lightOf(c, 0.12));
    B.add('head', at(sphere(0.025 * hs, 8, 6), 0, 0.02 * hs, 0.26 * hs), '#2a1d29', { outline: false });
    B.add('jaw', at(warp(rbox(0.09 * hs, 0.04 * hs, 0.17 * hs, 0.015), (x, y, z) => [x * (1 - Math.max(0, z) * 2), y, z]), 0, 0, 0.12 * hs), belly);
    for (const s of [-1, 1]) B.add('jaw', spike(V(s * 0.03 * hs, 0.01, 0.18 * hs), V(s * 0.032 * hs, 0.05 * hs, 0.19 * hs), 0.009 * hs, 4, 1), '#ffffff', { outline: false });
    for (const s of ['R', 'L']) B.add('ear' + s, at(cone(0.045 * hs, 0.12 * hs, 4), 0, 0.05, 0, -0.2), c);
    eyes(B, 'head', 0.065 * hs, 0.06 * hs, 0.12 * hs, 0.02 * hs, sp.eyeGlow || '#e8c040');
  }
  // legs
  for (const k in legs) {
    const back = k[0] === 'B', farSide = k[1] === 'L';
    const col = shadeOf(c, farSide ? 0.03 : 0);
    if (sp.kind === 'rabbit' && back) B.add('leg' + k, at(ellipsoid(lr * 1.9, up * 0.7, lr * 2.4), 0, -up * 0.35, -0.02), col);
    else B.add('leg' + k, limb(lr * (back ? 1.5 : 1.3), up, lr, 8), col);
    B.add('low' + k, limb(lr * 0.95, lo - lr, lr * 0.8, 8), col);
    B.add('low' + k, at(ellipsoid(lr * 1.15, lr * 0.8, lr * 1.6), 0, -lo + lr * 0.6, lr * 0.6), sp.kind === 'boar' ? '#3a2a24' : shadeOf(sp.paw || c, 0.05));
    if (sp.claws) for (let i = -1; i <= 1; i++) B.add('low' + k, at(cone(lr * 0.18, lr * 0.5, 4), i * lr * 0.5, -lo + lr * 0.3, lr * 2.1, Math.PI / 2), '#f2eee2', { outline: false });
  }
  return B.build({ rig: 'quad', hipY, height: hipY + H * 0.6, L, H, up, lo, spec: sp });
}

export function buildBlob(name, sp) {
  const B = new ModelBuilder(name); const R = sp.r || 0.36;
  B.bone('root', null, [0, 0, 0]); B.bone('body', 'root', [0, 0, 0]); B.bone('sprout', 'body', [0, R * 1.5, 0]);
  const body = warp(sphere(R, 20, 14), (x, y, z) => { const yy = y < -R * 0.55 ? -R * 0.55 - (y + R * 0.55) * 0.2 : y; const t = (yy + R) / (2 * R); return [x * (1.05 - t * 0.25), yy + (t > 0.7 ? (t - 0.7) * R * 0.6 : 0), z * (1.05 - t * 0.25)]; });
  B.add('body', at(body, 0, R * 0.58, 0), sp.main);
  B.add('body', at(ellipsoid(R * 0.22, R * 0.12, R * 0.08), -R * 0.38, R * 1.05, R * 0.6, 0, 0, 0.6), '#ffffff', { outline: false, glow: 0.9 });
  const tex = faceTexture({ style: 'slime', eyes: '#1c1424', skin: sp.main });
  B.attach('body', () => makeFaceMesh(tex, R * 1.01, [0, R * 0.55, 0], { w: 1.3, t0: 1.2, th: 1.0 }));
  if (sp.crown) { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; B.add('sprout', spike(V(Math.cos(a) * R * 0.32, -0.02, Math.sin(a) * R * 0.32), V(Math.cos(a) * R * 0.38, R * 0.35, Math.sin(a) * R * 0.38), R * 0.08, 4, 1), sp.crown); } B.add('sprout', at(cyl(R * 0.36, R * 0.34, R * 0.1, 12), 0, 0, 0), sp.crown); }
  else { const lc = sp.leaf || '#6cc04a'; B.add('sprout', at(cyl(0.012, 0.012, R * 0.25, 5), 0, R * 0.1, 0), shadeOf(lc, 0.2)); B.add('sprout', at(slab([[0, 0], [0.12, 0.05], [0.2, 0.01], [0.1, -0.04]], 0.01, 0.003), 0, R * 0.2, 0, 0, 0.3, 0.3), lc); B.add('sprout', at(slab([[0, 0], [-0.12, 0.05], [-0.18, 0.0], [-0.08, -0.04]], 0.01, 0.003), 0, R * 0.2, 0, 0, -0.4, -0.2), shadeOf(lc, 0.08)); }
  if (sp.core) B.add('body', at(new THREE.OctahedronGeometry(R * 0.18, 0), 0, R * 0.55, R * 0.3), sp.core, { glow: 1 });
  return B.build({ rig: 'blob', R, height: R * 1.7, spec: sp });
}

export function buildFlyer(name, sp) {
  const B = new ModelBuilder(name); const R = sp.r || 0.22, W = sp.wing || 0.42, hover = sp.hover || 1.35;
  const ghost = sp.kind === 'wisp';
  B.bone('root', null, [0, 0, 0]); B.bone('body', 'root', [0, hover, 0]); B.bone('head', 'body', [0, R * 0.55, R * 0.25]);
  for (const [s, side] of [['R', -1], ['L', 1]]) { B.bone('wing' + s, 'body', [side * R * 0.7, R * 0.25, 0]); B.bone('wtip' + s, 'wing' + s, [side * W * 0.5, 0, 0]); }
  B.bone('tail1', 'body', [0, -R * 0.9, -R * 0.2]); B.bone('tail2', 'tail1', [0, -R * 0.55, 0]);
  if (ghost) {
    const c = sp.main;
    B.add('body', warp(sphere(R * 1.05, 16, 12), (x, y, z) => [x * (y < 0 ? 1 + y / R * 0.2 : 1), y, z * (y < 0 ? 1 + y / R * 0.2 : 1)]), c, { glow: 0.55 });
    B.add('tail1', at(cone(R * 0.65, R * 0.9, 10), 0, -R * 0.2, 0, Math.PI), c, { glow: 0.55 });
    B.add('tail2', at(cone(R * 0.35, R * 0.7, 8), 0, -R * 0.25, 0, Math.PI), lightOf(c, 0.1), { glow: 0.55 });
    for (const s of [-1, 1]) { B.add('head', at(ellipsoid(R * 0.16, R * 0.24, 0.02), s * R * 0.32, 0.02, R * 0.78), '#1a2340', { outline: false }); B.add('head', at(sphere(R * 0.06, 6, 4), s * R * 0.3, R * 0.1, R * 0.82), '#ffffff', { glow: 1, outline: false }); }
    B.add('head', at(ellipsoid(R * 0.12, R * 0.14, 0.02), 0, -R * 0.3, R * 0.85), '#1a2340', { outline: false });
    for (const s of ['R', 'L']) { B.add('wing' + s, at(limb(R * 0.16, R * 0.4, R * 0.12, 8), 0, 0, 0, 0, 0, (s === 'R' ? -1 : 1) * 0.8), lightOf(c, 0.15), { glow: 0.5 }); }
  } else {
    const c = sp.main;
    B.add('body', ellipsoid(R * 0.95, R * 1.0, R * 0.85), c);
    B.add('body', at(ellipsoid(R * 0.6, R * 0.7, R * 0.4), 0, -R * 0.1, R * 0.5), sp.belly || lightOf(c, 0.2), { outline: false });
    B.add('head', at(sphere(R * 0.62, 12, 10), 0, 0, 0.02), c);
    for (const s of [-1, 1]) { B.add('head', spike(V(s * R * 0.35, R * 0.3, 0), V(s * R * 0.65, R * 1.15, -0.02), R * 0.22, 5, 0.5), shadeOf(c, 0.05)); B.add('head', at(sphere(R * 0.12, 8, 6), s * R * 0.25, R * 0.06, R * 0.52), sp.eyeGlow || '#ffe46b', { glow: 1 }); B.add('head', spike(V(s * R * 0.12, -R * 0.25, R * 0.5), V(s * R * 0.12, -R * 0.45, R * 0.52), R * 0.05, 4, 1), '#ffffff', { outline: false }); }
    for (const s of ['R', 'L']) {
      const sd = s === 'R' ? -1 : 1; const mem = sp.membrane || lightOf(c, 0.12);
      B.add('wing' + s, at(slab([[0, 0.04], [sd * W * 0.5, 0.06], [sd * W * 0.45, -W * 0.18], [sd * W * 0.2, -W * 0.08], [0, -0.05]], 0.012, 0.004), 0, 0, 0, Math.PI / 2), mem);
      B.add('wing' + s, at(cyl(0.012, 0.012, W * 0.5, 5), sd * W * 0.25, 0.05, 0, 0, 0, Math.PI / 2), shadeOf(sp.wingColor || c, 0.1));
      B.add('wtip' + s, at(slab([[0, 0.06], [sd * W * 0.6, 0.0], [sd * W * 0.45, -W * 0.15], [sd * W * 0.25, -W * 0.05], [sd * W * 0.12, -W * 0.18], [0, -0.04]], 0.012, 0.004), 0, 0, 0, Math.PI / 2), mem);
    }
    for (const s of [-1, 1]) B.add('tail1', at(limb(0.018, R * 0.4, 0.014, 5), s * R * 0.25, R * 0.4, 0), shadeOf(c, 0.2));
  }
  return B.build({ rig: 'flyer', hover, height: hover + R, R, spec: sp });
}
