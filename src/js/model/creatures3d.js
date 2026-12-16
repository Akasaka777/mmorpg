// 3D creatures built from rigid parts: quadrupeds (rabbit / wolf / boar / wolf king), slimes, bats and wisps.
import * as THREE from 'three';
import { ModelBuilder } from './builder.js';
import { limb, ellipsoid, sphere, rbox, cyl, cone, torus, at, warp, slab } from './shapes.js';
import { faceTexture, makeFaceMesh } from './face.js';
import { shadeOf, lightOf } from '../core/util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function spike(from, to, r, seg = 6, flat = 1) { const d = to.clone().sub(from); const len = d.length(); const g = new THREE.ConeGeometry(r, len, seg); g.translate(0, len / 2, 0); g.scale(1, 1, flat); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(from.x, from.y, from.z); return g; }
// a tapered capsule from point a to point b (radius r0 at a, r1 at b)
function seg(a, b, r0, r1 = r0, n = 10) { const d = b.clone().sub(a); const g = limb(r0, d.length(), r1, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; }
function shard(r, len, glow) { const g = new THREE.OctahedronGeometry(r, 0); g.scale(1, len / r / 2, 1); void glow; return g; }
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
  const liz = sp.kind === 'lizard', bear = sp.kind === 'bear';
  const hipY = (liz ? up * 0.8 : up) + lo + H * 0.12;
  const Wd = sp.width || H * (liz ? 1.15 : 0.78);
  const c = sp.main, belly = sp.belly || lightOf(c, 0.3), dark = sp.dark || shadeOf(c, 0.2);
  B.bone('root', null, [0, 0, 0]);
  B.bone('body', 'root', [0, hipY, 0]);
  B.bone('neck', 'body', [0, H * 0.22, L * 0.4]);
  B.bone('head', 'neck', [0, H * 0.12, L * 0.12]);
  B.bone('jaw', 'head', [0, -H * 0.12, L * 0.05]);
  B.bone('earR', 'head', [-Wd * 0.28, H * 0.22, -0.02]); B.bone('earL', 'head', [Wd * 0.28, H * 0.22, -0.02]);
  B.bone('tail1', 'body', [0, H * 0.18, -L * 0.48]); B.bone('tail2', 'tail1', [0, 0, -(sp.tailL || 0.3) * 0.5]);
  const legs = { FR: [-1, 1], FL: [1, 1], BR: [-1, -1], BL: [1, -1] };
  for (const k in legs) { const [sx, sz] = legs[k]; B.bone('leg' + k, 'body', [sx * Wd * (liz ? 0.42 : 0.38), -H * (liz ? 0.05 : 0.15), sz * L * 0.32]); B.bone('low' + k, 'leg' + k, liz ? [sx * up * 0.6, -up * 0.8, 0] : [0, -up, 0]); }
  // body
  if (sp.kind === 'rabbit') {
    B.add('body', ellipsoid(Wd * 0.62, H * 0.55, L * 0.55), c);
    B.add('body', at(ellipsoid(Wd * 0.5, H * 0.35, L * 0.4), 0, -H * 0.18, L * 0.05), belly, { outline: false });
    B.add('tail1', at(sphere(0.06, 8, 6), 0, 0.02, 0), lightOf(c, 0.25));
  } else if (bear) {
    B.add('body', warp(ellipsoid(Wd * 0.68, H * 0.52, L * 0.56, 18, 12), (x, y, z) => [x * (z > 0 ? 1.06 : 0.96), y * (z > 0 ? 1.1 : 0.96), z]), c);
    B.add('body', at(ellipsoid(Wd * 0.55, H * 0.3, L * 0.28), 0, H * 0.3, L * 0.16), lightOf(c, 0.04)); // shoulder hump
    B.add('body', at(ellipsoid(Wd * 0.52, H * 0.3, L * 0.45), 0, -H * 0.24, L * 0.02), belly, { outline: false });
    for (let i = 0; i < 10; i++) { const a = (i / 9 - 0.5) * 2.2, z = L * (0.32 - (i % 5) * 0.13); B.add('body', spike(V(Math.sin(a) * Wd * 0.5, H * 0.32 + Math.cos(a) * H * 0.12, z), V(Math.sin(a) * Wd * 0.74, H * 0.42 + Math.cos(a) * H * 0.2, z - 0.1), 0.05, 4, 0.5), i % 2 ? (sp.mist || '#ffffff') : dark); }
    B.add('tail1', at(sphere(0.07, 8, 6), 0, 0.02, -0.02), lightOf(c, 0.1));
  } else if (liz) {
    const T = sp.tailL || 0.9, tw = sp.tailW || 0.09;
    B.add('body', warp(ellipsoid(Wd * 0.5, H * 0.5, L * 0.56, 16, 10), (x, y, z) => [x * (1 - Math.abs(z) / L * 0.4), y * (y < 0 ? 0.8 : 1), z]), c);
    B.add('body', at(ellipsoid(Wd * 0.4, H * 0.3, L * 0.46), 0, -H * 0.2, L * 0.02), belly, { outline: false });
    for (let i = 0; i < 6; i++) { const z = L * (0.3 - i * 0.11); B.add('body', at(shard(0.045, 0.2 - Math.abs(i - 2) * 0.02), 0, H * 0.5 + 0.06, z, -0.35), sp.spikes || '#e6f8ff', { glow: 0.35 }); }
    B.add('tail1', at(limb(tw, T * 0.5, tw * 0.62, 10), 0, 0, 0, Math.PI / 2), c);
    B.add('tail2', at(limb(tw * 0.62, T * 0.5, 0.012, 10), 0, 0, 0, Math.PI / 2), c);
    for (let i = 0; i < 3; i++) B.add('tail1', at(shard(0.03, 0.12), 0, tw * 0.9, -T * (0.08 + i * 0.14), -0.5), sp.spikes || '#e6f8ff', { glow: 0.35 });
    B.add('tail2', at(shard(0.05, 0.22), 0, 0.02, -T * 0.5, Math.PI / 2), sp.spikes || '#e6f8ff', { glow: 0.5 });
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
  } else if (bear) {
    B.add('neck', at(ellipsoid(Wd * 0.48, H * 0.36, 0.18), 0, -0.02, -0.02), c);
    B.add('head', at(ellipsoid(0.15 * hs, 0.135 * hs, 0.15 * hs), 0, 0.02, 0.02), c);
    B.add('head', at(warp(ellipsoid(0.08 * hs, 0.065 * hs, 0.1 * hs), (x, y, z) => [x * (1 - Math.max(0, z) * 2), y, z]), 0, -0.03 * hs, 0.15 * hs), lightOf(c, 0.12));
    B.add('head', at(ellipsoid(0.032 * hs, 0.024 * hs, 0.02 * hs), 0, -0.01 * hs, 0.245 * hs), '#2a2630', { outline: false });
    B.add('jaw', at(ellipsoid(0.06 * hs, 0.03 * hs, 0.08 * hs), 0, -0.02, 0.1 * hs), belly);
    for (const s2 of [-1, 1]) B.add('jaw', spike(V(s2 * 0.035 * hs, 0.0, 0.15 * hs), V(s2 * 0.037 * hs, 0.045 * hs, 0.16 * hs), 0.01 * hs, 4, 1), '#ffffff', { outline: false });
    for (const s2 of ['R', 'L']) { B.add('ear' + s2, at(ellipsoid(0.05 * hs, 0.05 * hs, 0.025 * hs), 0, 0.03, 0), c); B.add('ear' + s2, at(ellipsoid(0.03 * hs, 0.03 * hs, 0.01 * hs), 0, 0.03, 0.018), dark, { outline: false }); }
    eyes(B, 'head', 0.065 * hs, 0.05 * hs, 0.13 * hs, 0.018 * hs, sp.eyeGlow);
  } else if (liz) {
    B.add('neck', at(limb(Wd * 0.3, 0.14, Wd * 0.26, 10), 0, -0.02, -0.02, -1.35), c);
    B.add('head', at(warp(rbox(0.16 * hs, 0.08 * hs, 0.26 * hs, 0.03), (x, y, z) => [x * (1 - Math.max(0, z) * 1.6), y * (1 - Math.max(0, z) * 1.2), z]), 0, 0, 0.08 * hs), c);
    B.add('jaw', at(warp(rbox(0.13 * hs, 0.035 * hs, 0.22 * hs, 0.012), (x, y, z) => [x * (1 - Math.max(0, z) * 1.8), y, z]), 0, -0.01, 0.1 * hs), belly);
    for (let i = 0; i < 3; i++) for (const s2 of [-1, 1]) B.add('jaw', spike(V(s2 * (0.04 - i * 0.008) * hs, 0.01, (0.1 + i * 0.05) * hs), V(s2 * (0.04 - i * 0.008) * hs, 0.035 * hs, (0.11 + i * 0.05) * hs), 0.008 * hs, 4, 1), '#ffffff', { outline: false });
    for (const s2 of ['R', 'L']) B.add('ear' + s2, at(shard(0.02, 0.1 * hs), 0, 0.02, -0.04, -0.9), sp.spikes || '#e6f8ff', { glow: 0.35 });
    eyes(B, 'head', 0.065 * hs, 0.045 * hs, 0.08 * hs, 0.02 * hs, sp.eyeGlow);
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
    else if (liz) B.add('leg' + k, seg(V(0, 0, 0), V((k[1] === 'R' ? -1 : 1) * up * 0.6, -up * 0.8, 0), lr * 1.5, lr, 8), col);
    else B.add('leg' + k, limb(lr * (back ? 1.5 : 1.3) * (bear ? 1.25 : 1), up, lr, 8), col);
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
  else if (sp.crystal) { for (const [x, ry, rz, h] of [[0, 0, 0, 0.2], [0.04, 0.6, -0.5, 0.13], [-0.04, -0.4, 0.55, 0.12]]) B.add('sprout', at(shard(0.03, h * R / 0.36), x, h * 0.4, 0, 0, ry, rz), sp.crystal, { glow: 0.5 }); B.add('body', at(warp(sphere(R * 0.7, 16, 8), (x, y, z) => [x, y < 0 ? y * 0.15 : y * 0.55, z]), 0, R * 1.22, 0), '#ffffff'); for (const sx of [-1, 1]) B.add('body', at(ellipsoid(R * 0.12, R * 0.07, R * 0.04), sx * R * 0.42, R * 0.5, R * 0.84, 0, sx * 0.45, 0), '#ffc2d2', { outline: false }); }
  else { const lc = sp.leaf || '#6cc04a'; B.add('sprout', at(cyl(0.012, 0.012, R * 0.25, 5), 0, R * 0.1, 0), shadeOf(lc, 0.2)); B.add('sprout', at(slab([[0, 0], [0.12, 0.05], [0.2, 0.01], [0.1, -0.04]], 0.01, 0.003), 0, R * 0.2, 0, 0, 0.3, 0.3), lc); B.add('sprout', at(slab([[0, 0], [-0.12, 0.05], [-0.18, 0.0], [-0.08, -0.04]], 0.01, 0.003), 0, R * 0.2, 0, 0, -0.4, -0.2), shadeOf(lc, 0.08)); }
  if (sp.core) B.add('body', at(new THREE.OctahedronGeometry(R * 0.18, 0), 0, R * 0.55, R * 0.3), sp.core, { glow: 1 });
  return B.build({ rig: 'blob', R, height: R * 1.7, spec: sp });
}

export function buildFlyer(name, sp) {
  const B = new ModelBuilder(name); const R = sp.r || 0.22, W = sp.wing || 0.42, hover = sp.hover || 1.35;
  const ghost = sp.kind === 'wisp';
  B.bone('root', null, [0, 0, 0]); B.bone('body', 'root', [0, hover, 0]); B.bone('head', 'body', [0, R * 0.55, R * 0.25]);
  if (sp.kind === 'crystal') { B.bone('orbit', 'body', [0, 0, 0]); B.bone('orbit2', 'body', [0, 0, 0]); }
  for (const [s, side] of [['R', -1], ['L', 1]]) { B.bone('wing' + s, 'body', [side * R * 0.7, R * 0.25, 0]); B.bone('wtip' + s, 'wing' + s, [side * W * 0.5, 0, 0]); }
  B.bone('tail1', 'body', [0, -R * 0.9, -R * 0.2]); B.bone('tail2', 'tail1', [0, -R * 0.55, 0]);
  if (sp.kind === 'crystal') {
    // silver elemental: a faceted core, a ring of orbiting shards and a crown of slivers
    const c = sp.main;
    B.add('body', at(shard(R * 0.62, R * 2.0), 0, 0, 0), c, { flat: true });
    B.add('body', at(shard(R * 0.4, R * 1.3), 0, R * 0.05, R * 0.3), sp.core || '#bfe4ff', { glow: 1 });
    for (const sx of [-1, 1]) B.add('body', at(shard(R * 0.3, R * 1.1), sx * R * 0.62, -R * 0.15, -R * 0.1, 0, 0, sx * 0.5), shadeOf(c, 0.18), { flat: true });
    B.add('body', at(torus(R * 1.15, R * 0.045, 4, 28), 0, -R * 0.1, 0, Math.PI / 2 + 0.25), lightOf(c, 0.1), { glow: 0.6 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.add('orbit', at(shard(R * 0.18, R * 0.8), Math.cos(a) * R * 1.7, Math.sin(i * 1.7) * R * 0.3, Math.sin(a) * R * 1.7, 0.3, a, 0.5), i % 2 ? c : shadeOf(c, 0.16), { flat: true }); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; B.add('orbit2', at(shard(R * 0.1, R * 0.5), Math.cos(a) * R * 2.3, -R * 0.5, Math.sin(a) * R * 2.3, 0, a, -0.4), sp.core || '#bfe4ff', { glow: 0.6 }); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; B.add('head', at(shard(R * 0.08, R * 0.5), Math.cos(a) * R * 0.3, R * 0.55, Math.sin(a) * R * 0.3 - R * 0.25, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5), c, { glow: 0.3 }); }
    for (const s2 of [-1, 1]) B.add('head', at(sphere(R * 0.07, 6, 4), s2 * R * 0.2, -R * 0.35, R * 0.5), '#ffffff', { glow: 1, outline: false });
  } else if (sp.kind === 'owl') {
    // frost owl: round body, a facial disc with large glowing eyes, ear tufts and broad feathered wings
    const c = sp.main, wc = sp.wingColor || shadeOf(c, 0.12);
    B.add('body', warp(ellipsoid(R * 0.95, R * 1.15, R * 0.9), (x, y, z) => [x * (y < 0 ? 1 + y / R * 0.15 : 1), y, z]), c);
    B.add('body', at(ellipsoid(R * 0.66, R * 0.8, R * 0.4), 0, -R * 0.18, R * 0.52), sp.belly || lightOf(c, 0.2), { outline: false });
    for (let i = 0; i < 6; i++) B.add('body', at(cone(R * 0.06, R * 0.14, 3), (i % 3 - 1) * R * 0.22, -R * (0.1 + Math.floor(i / 3) * 0.3), R * 0.9, Math.PI), shadeOf(sp.belly || c, 0.12), { outline: false });
    B.add('head', at(sphere(R * 0.78, 14, 10), 0, R * 0.12, 0), c);
    B.add('head', at(ellipsoid(R * 0.62, R * 0.5, R * 0.16), 0, R * 0.1, R * 0.62), lightOf(c, 0.25), { outline: false });
    for (const s2 of [-1, 1]) {
      B.add('head', at(cyl(R * 0.2, R * 0.2, R * 0.06, 12), s2 * R * 0.27, R * 0.16, R * 0.74, Math.PI / 2), '#20283a', { outline: false });
      B.add('head', at(sphere(R * 0.13, 10, 8), s2 * R * 0.27, R * 0.16, R * 0.76), sp.eyeGlow || '#8fe8ff', { glow: 1 });
      B.add('head', spike(V(s2 * R * 0.42, R * 0.62, R * 0.1), V(s2 * R * 0.66, R * 1.12, -R * 0.06), R * 0.13, 4, 0.5), sp.tuft || shadeOf(c, 0.08));
    }
    B.add('head', spike(V(0, R * 0.02, R * 0.72), V(0, -R * 0.2, R * 0.9), R * 0.08, 4, 1), sp.beak || '#d8b25a', { outline: false });
    for (const s2 of ['R', 'L']) {
      const sd = s2 === 'R' ? -1 : 1;
      B.add('wing' + s2, at(slab([[0, 0.05], [sd * W * 0.5, 0.06], [sd * W * 0.5, -W * 0.3], [sd * W * 0.25, -W * 0.36], [0, -W * 0.22]], 0.03, 0.006), 0, 0, 0, Math.PI / 2), wc);
      B.add('wtip' + s2, at(slab([[0, 0.06], [sd * W * 0.45, 0.02], [sd * W * 0.62, -W * 0.08], [sd * W * 0.55, -W * 0.18], [sd * W * 0.42, -W * 0.22], [sd * W * 0.3, -W * 0.3], [0, -W * 0.3]], 0.026, 0.006), 0, 0, 0, Math.PI / 2), shadeOf(wc, 0.06));
      for (let i = 0; i < 3; i++) B.add('wtip' + s2, at(rbox(W * 0.32, 0.012, 0.03, 0.005), sd * W * (0.3 + i * 0.07), 0.018, -W * (0.06 + i * 0.07), 0, sd * -0.5), lightOf(wc, 0.15), { outline: false });
    }
    B.add('tail1', at(slab([[-R * 0.35, 0], [R * 0.35, 0], [R * 0.5, -R * 0.9], [0, -R * 1.05], [-R * 0.5, -R * 0.9]], 0.025, 0.006), 0, R * 0.1, -R * 0.2, -0.5), shadeOf(c, 0.1));
    for (const s2 of [-1, 1]) B.add('tail1', at(cone(R * 0.05, R * 0.25, 4), s2 * R * 0.25, R * 0.5, R * 0.35, Math.PI), '#d8b25a', { outline: false });
  } else if (ghost) {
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

// Dragons (v4.2, floor 50): a quadruped rig with a two-part neck, a four-part tail and folding wings.
// sp.ancient: the floor guardian (horn crown, beard spikes, a bone club on the tail);
// sp.crystal: the ice-core dragon (ice crystals for spines, a glowing heart in the chest, a crystal tail tip)
export function buildDragon(name, sp) {
  const B = new ModelBuilder(name);
  const L = sp.bodyL || 1.25, H = sp.bodyH || 0.6, up = sp.legUp || 0.3, lo = sp.legLo || 0.27, lr = sp.legR || 0.085;
  const NL = sp.neckL || 0.55, T = sp.tailL || 1.6, W = sp.wing || 1.35;
  const hipY = up + lo + H * 0.12, Wd = H * 0.85;
  const c = sp.main, belly = sp.belly || lightOf(c, 0.3), dark = sp.dark || shadeOf(c, 0.25), horn = sp.horn || '#efe4c8', spine = sp.spine || horn, mem = sp.membrane || shadeOf(c, 0.1);
  const cry = sp.crystal, crys = (bone, g, k = 0.45) => B.add(bone, g, cry, { glow: k });
  B.bone('root', null, [0, 0, 0]);
  B.bone('body', 'root', [0, hipY, 0]);
  B.bone('neck', 'body', [0, H * 0.28, L * 0.42]); B.bone('neck2', 'neck', [0, NL * 0.38, NL * 0.32]); B.bone('head', 'neck2', [0, NL * 0.3, NL * 0.36]);
  B.bone('jaw', 'head', [0, -0.045, 0.04]);
  B.bone('earR', 'head', [-0.085, 0.05, -0.06]); B.bone('earL', 'head', [0.085, 0.05, -0.06]);
  B.bone('tail1', 'body', [0, H * 0.12, -L * 0.48]); B.bone('tail2', 'tail1', [0, 0, -T * 0.28]); B.bone('tail3', 'tail2', [0, 0, -T * 0.26]); B.bone('tail4', 'tail3', [0, 0, -T * 0.24]);
  B.bone('wingR', 'body', [-Wd * 0.55, H * 0.42, L * 0.16]); B.bone('wingL', 'body', [Wd * 0.55, H * 0.42, L * 0.16]);
  B.bone('wtipR', 'wingR', [-W * 0.48, 0.02, 0]); B.bone('wtipL', 'wingL', [W * 0.48, 0.02, 0]);
  const legs = { FR: [-1, 1], FL: [1, 1], BR: [-1, -1], BL: [1, -1] };
  for (const k in legs) { const [sx, sz] = legs[k]; B.bone('leg' + k, 'body', [sx * Wd * 0.44, -H * 0.12, sz * L * 0.32]); B.bone('low' + k, 'leg' + k, [0, -up, 0]); }
  // torso: deep chest, belly plates, flank and haunch muscles, a row of spines (or ice crystals)
  B.add('body', warp(ellipsoid(Wd * 0.62, H * 0.5, L * 0.56, 20, 14), (x, y, z) => [x * (z > 0 ? 1.08 : 0.92), y * (z > 0 ? 1.1 : 0.9) + (y < 0 && z > 0 ? -0.03 : 0), z]), c);
  for (let i = 0; i < 7; i++) { const z = L * (0.4 - i * 0.12), w = Wd * 0.7 * (1 - Math.abs(i - 2) * 0.07); B.add('body', at(rbox(w, 0.04, 0.11, 0.016), 0, -H * 0.44 + Math.abs(i - 2) * 0.012, z), belly, { outline: false }); }
  for (const sx of [-1, 1]) { B.add('body', at(ellipsoid(0.12, 0.17, 0.2), sx * Wd * 0.44, H * 0.02, L * 0.3), shadeOf(c, 0.07)); B.add('body', at(ellipsoid(0.14, 0.19, 0.22), sx * Wd * 0.4, -H * 0.02, -L * 0.3), shadeOf(c, 0.07)); }
  for (let i = 0; i < 7; i++) { const z = L * (0.36 - i * 0.12), h = 0.16 - Math.abs(i - 2) * 0.015;
    if (cry) crys('body', at(shard(0.05, h * 1.25), 0, H * 0.5 + h * 0.45, z, -0.4)); else B.add('body', spike(V(0, H * 0.46, z), V(0, H * 0.46 + h, z - 0.1), 0.055, 4, 0.45), spine); }
  if (sp.ancient) for (let i = 0; i < 5; i++) B.add('body', at(rbox(0.1, 0.012, 0.12, 0.005), (i % 2 ? 1 : -1) * Wd * 0.55, H * (0.05 - i * 0.04), L * (0.1 - i * 0.09), 0, 0, (i % 2 ? 1 : -1) * 1.1), lightOf(c, 0.18), { outline: false });
  if (sp.core) { B.add('body', at(sphere(0.11, 14, 10), 0, -H * 0.06, L * 0.55), sp.core, { glow: 1 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; crys('body', at(shard(0.03, 0.12), Math.cos(a) * 0.13, -H * 0.06 + Math.sin(a) * 0.13, L * 0.55, 0, 0, a - Math.PI / 2), 0.6); } }
  if (cry) for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) crys('body', at(shard(0.04, 0.16 - i * 0.03), sx * Wd * (0.5 + i * 0.04), H * (0.3 - i * 0.08), L * (0.28 - i * 0.1), 0.2, 0, sx * -0.9));
  // neck (two parts) and head
  const n2 = V(0, NL * 0.38, NL * 0.32), hd = V(0, NL * 0.3, NL * 0.36);
  B.add('neck', seg(V(0, -0.02, -0.06), n2, 0.17, 0.135, 12), c); B.add('neck2', seg(V(0, 0, 0), hd, 0.135, 0.11, 12), c);
  for (const [bone, d, r] of [['neck', n2, 0.13], ['neck2', hd, 0.1]]) { const nrm = V(0, -d.z, d.y).normalize().multiplyScalar(r * 0.42); B.add(bone, seg(nrm.clone(), d.clone().add(nrm), r * 0.78, r * 0.7, 10), belly, { outline: false }); }
  for (const [bone, d, r] of [['neck', n2, 0.13], ['neck2', hd, 0.1]]) for (let i = 0; i < 2; i++) { const p = d.clone().multiplyScalar(0.25 + i * 0.45);
    if (cry) crys(bone, at(shard(0.035, 0.12), p.x, p.y + r * 0.95, p.z - 0.02, -0.5)); else B.add(bone, spike(V(p.x, p.y + r * 0.85, p.z), V(p.x, p.y + r * 0.85 + 0.1, p.z - 0.08), 0.04, 4, 0.45), spine); }
  B.add('head', at(ellipsoid(0.13, 0.1, 0.15), 0, 0.02, 0), c);
  B.add('head', at(warp(rbox(0.17, 0.09, 0.27, 0.03), (x, y, z) => [x * (1 - Math.max(0, z) * 1.3), y * (1 - Math.max(0, z) * 0.9) + Math.max(0, z) * 0.06, z]), 0, -0.012, 0.17), c);
  for (const sx of [-1, 1]) {
    B.add('head', at(rbox(0.07, 0.03, 0.12, 0.012), sx * 0.07, 0.07, 0.06, 0.15, sx * 0.25), dark);
    B.add('head', at(sphere(0.024, 8, 6), sx * 0.074, 0.048, 0.09), sp.eyeGlow || '#ffcf4a', { glow: 1 });
    B.add('head', at(sphere(0.012, 6, 4), sx * 0.035, 0.035, 0.31), '#1c1424', { outline: false });
    for (let i = 0; i < 4; i++) B.add('head', spike(V(sx * (0.065 - i * 0.008), -0.05, 0.1 + i * 0.055), V(sx * (0.065 - i * 0.008), -0.085, 0.105 + i * 0.055), 0.011, 4, 1), '#fffdf4', { outline: false });
    // horns: a thick base curving back, then a sharp tip
    const h0 = V(sx * 0.06, 0.08, -0.04), h1 = V(sx * 0.11, 0.17, -0.2), h2 = V(sx * 0.09, 0.22, -0.38);
    if (cry) { crys('head', seg(h0, h1, 0.04, 0.028, 8), 0.3); crys('head', spike(h1, h2, 0.028, 6, 1), 0.5); }
    else { B.add('head', seg(h0, h1, 0.04, 0.028, 8), horn); B.add('head', spike(h1, h2, 0.028, 6, 1), horn); }
    if (sp.ancient) { B.add('head', spike(V(sx * 0.1, 0.02, -0.02), V(sx * 0.2, 0.05, -0.16), 0.022, 5, 1), horn); B.add('head', spike(V(sx * 0.09, -0.03, 0.0), V(sx * 0.18, -0.06, -0.12), 0.018, 5, 1), shadeOf(horn, 0.1)); }
    B.add('ear' + (sx < 0 ? 'R' : 'L'), at(slab([[0, 0], [0.16, 0.06], [0.2, -0.01], [0.1, -0.05]], 0.012, 0.003), 0, 0, 0, 0, Math.PI / 2, sx * 0.35), cry || mem, cry ? { glow: 0.3 } : {});
  }
  B.add('jaw', at(warp(rbox(0.14, 0.045, 0.25, 0.015), (x, y, z) => [x * (1 - Math.max(0, z) * 1.4), y, z]), 0, -0.02, 0.13), belly);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) B.add('jaw', spike(V(sx * (0.05 - i * 0.008), 0.0, 0.08 + i * 0.05), V(sx * (0.05 - i * 0.008), 0.03, 0.085 + i * 0.05), 0.01, 4, 1), '#fffdf4', { outline: false });
  if (sp.ancient) for (let i = 0; i < 4; i++) B.add('jaw', spike(V((i - 1.5) * 0.03, -0.03, 0.02 + i * 0.012), V((i - 1.5) * 0.04, -0.13, -0.04), 0.014, 4, 1), horn);
  if (cry) for (let i = 0; i < 3; i++) crys('jaw', at(shard(0.014, 0.09), (i - 1) * 0.04, -0.05, 0.08 + i * 0.03), 0.4);
  // tail: four tapering parts, spines (or crystals) along the top, a bone club or an ice crystal at the tip
  const tl = [T * 0.28, T * 0.26, T * 0.24, T * 0.26], tr = [0.15, 0.12, 0.09, 0.06, 0.018];
  ['tail1', 'tail2', 'tail3', 'tail4'].forEach((bn, i) => {
    B.add(bn, seg(V(0, 0, 0), V(0, 0, -tl[i]), tr[i], tr[i + 1], 10), c);
    const z = -tl[i] * 0.5, r = (tr[i] + tr[i + 1]) / 2;
    if (cry) crys(bn, at(shard(0.035, 0.1 + r * 0.4), 0, r + 0.03, z, -0.5)); else B.add(bn, spike(V(0, r * 0.8, z + 0.04), V(0, r * 0.8 + 0.06 + r * 0.3, z - 0.06), 0.035, 4, 0.45), spine);
    B.add(bn, at(rbox(r * 1.2, 0.025, tl[i] * 0.6, 0.01), 0, -r * 0.85, z), belly, { outline: false });
  });
  if (cry) { for (let i = 0; i < 4; i++) crys('tail4', at(shard(0.05, 0.3 - i * 0.04), Math.cos(i * 1.6) * 0.04, Math.sin(i * 1.6) * 0.04, -tl[3] - 0.04, Math.PI / 2 + (i - 1.5) * 0.25, 0, (i - 1.5) * 0.3), 0.6); }
  else { B.add('tail4', at(slab([[0, 0.02], [0.09, -0.1], [0, -0.26], [-0.09, -0.1]], 0.04, 0.008), 0, 0, -tl[3] + 0.02, Math.PI / 2), horn); }
  // wings: an arm, three fingers and membranes (they fold along the flanks at rest)
  for (const [s2, sd] of [['R', -1], ['L', 1]]) {
    B.add('wing' + s2, seg(V(0, 0, 0), V(sd * W * 0.48, 0.02, 0), 0.055, 0.04, 8), dark);
    B.add('wing' + s2, at(slab([[0, 0.06], [sd * W * 0.48, 0.03], [sd * W * 0.47, -W * 0.2], [sd * W * 0.25, -W * 0.3], [0, -W * 0.22]], 0.014, 0.003), 0, 0, 0, Math.PI / 2), mem);
    B.add('wtip' + s2, at(spike(V(0, 0, 0), V(sd * 0.04, 0.12, 0.03), 0.022, 4, 1), 0, 0.02, 0), horn); // the wing's thumb claw
    for (const p of [V(sd * W * 0.56, 0, 0.04), V(sd * W * 0.5, 0, -W * 0.16), V(sd * W * 0.34, 0, -W * 0.3)]) B.add('wtip' + s2, seg(V(0, 0, 0), p, 0.032, 0.012, 6), dark);
    B.add('wtip' + s2, at(slab([[0, 0.04], [sd * W * 0.56, 0.04], [sd * W * 0.46, -W * 0.08], [sd * W * 0.5, -W * 0.16], [sd * W * 0.38, -W * 0.21], [sd * W * 0.34, -W * 0.3], [sd * W * 0.17, -W * 0.28], [0, -W * 0.22]], 0.014, 0.003), 0, 0, 0, Math.PI / 2), mem);
    for (const p of [V(sd * W * 0.3, 0, -W * 0.06), V(sd * W * 0.24, 0, -W * 0.15)]) B.add('wing' + s2, seg(V(sd * W * 0.47, 0.012, 0), p, 0.012, 0.008, 5), shadeOf(mem, 0.2), { outline: false });
    if (cry) for (let i = 0; i < 3; i++) crys('wing' + s2, at(shard(0.03, 0.12), sd * W * (0.12 + i * 0.13), 0.05, 0.02, 0, 0, sd * -0.3));
  }
  // legs: heavy thighs, scaled shins, three claws
  for (const k in legs) {
    const back = k[0] === 'B', col = shadeOf(c, k[1] === 'L' ? 0.03 : 0);
    if (back) B.add('leg' + k, at(ellipsoid(lr * 1.8, up * 0.62, lr * 2.2), 0, -up * 0.32, -0.02), col); else B.add('leg' + k, limb(lr * 1.45, up, lr * 0.95, 10), col);
    B.add('low' + k, limb(lr * 0.98, lo - lr, lr * 0.8, 10), col);
    B.add('low' + k, at(ellipsoid(lr * 1.35, lr * 0.75, lr * 1.8), 0, -lo + lr * 0.55, lr * 0.7), dark);
    for (let i = -1; i <= 1; i++) B.add('low' + k, at(cone(lr * 0.22, lr * 0.75, 5), i * lr * 0.6, -lo + lr * 0.35, lr * 2.3, Math.PI / 2), cry || horn, cry ? { glow: 0.3 } : { outline: false });
  }
  return B.build({ rig: 'quad', hipY, height: hipY + H * 0.5 + NL * 0.9, L, H, up, lo, spec: { ...sp, kind: 'dragon' } });
}
