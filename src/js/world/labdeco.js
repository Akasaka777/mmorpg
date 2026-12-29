// Dressing for the labyrinth tower and other old stone places (v0.7): mouldings and buttresses on the walls, sconces, fluted
// pillars, clusters of crystal, pedestals, rubble, and what hangs on the walls (banners, chains, barred openings, niches ...).
// Only looks: nothing in here adds a collider, and nothing stands out from a wall by more than a hand's breadth.
import * as THREE from 'three';
import { box, cyl, lathe, bannerAt } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { mixHex, lightOf, shadeOf } from '../core/util.js';

const NO = { outline: false, shadow: false };
export function stoneKit(theme, wall = theme.dungeon.wall) {
  const D = theme.dungeon;
  return {
    D, theme, wall: toonMat({ map: T.stoneBlocks(wall, 'labwall') }), trim: toonMat({ map: T.stoneBlocks(wall, 'labtrim') }), pale: toonMat({ map: T.stoneBlocks(lightOf(wall, 0.14), 'labtrim') }), flute: toonMat({ map: T.fluteTex(lightOf(wall, 0.1)) }),
    gold: toonMat({ color: 0xd2a84a }), iron: toonMat({ color: 0x34323c }), steel: toonMat({ color: 0x8a8c98 }), dark: toonMat({ color: mixHex(wall, '#0a0812', 0.86) }), wood: toonMat({ map: T.woodPlanks('#5e3e2a') }), stone: toonMat({ color: mixHex(wall, '#6a6470', 0.2) }), rough: toonMat({ color: shadeOf(wall, 0.12) }),
    banner: toonMat({ map: T.bannerTex(mixHex(D.crystal, '#2a2050', 0.62), '#d9b04a'), side: THREE.DoubleSide }), crystal: toonMat({ color: D.crystal, emissive: D.crystal, emissiveIntensity: 0.55 }), crystal2: toonMat({ color: lightOf(D.crystal, 0.35), emissive: D.crystal, emissiveIntensity: 0.7 }), glow: toonMat({ color: 0xffe2a0, emissive: D.light, emissiveIntensity: 1 }),
    glass: toonMat({ map: T.glassTex(false), emissive: '#28345a', emissiveIntensity: 0.6 }), bone: toonMat({ color: 0xd8ccb0 }), clay: toonMat({ color: 0xa86a4a }),
  };
}
// a sub-group standing at (x, y, z) turned by ry, and the call that puts pieces into it
export function spot(B, g, x, y, z, ry = 0) { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); return (geo, m, dx = 0, dy = 0, dz = 0, op = {}) => B.piece(q, geo, m, dx, dy, dz, op.ry || 0, op); }

// mouldings on both faces of a straight wall: w = { x, z, len, v (runs along z), t (thickness), ends }
export function dressWall(B, g, M, w, y, h, step) {
  const P = spot(B, g, w.x, y, w.z, w.v ? Math.PI / 2 : 0), L = w.len, t = w.t;
  P(box(L + 0.2, 0.5, t + 0.26, 3), M.trim, 0, 0.25, 0, { ot: 0.025 }); P(box(L + 0.14, 0.12, t + 0.18, 3), M.pale, 0, 0.56, 0, NO);
  P(box(L + 0.06, 0.2, t + 0.16, 3), M.pale, 0, 4.95, 0, { ot: 0.02 }); P(box(L + 0.1, 0.36, t + 0.32, 3), M.trim, 0, h - 0.2, 0, { ot: 0.025 }); P(box(L + 0.05, 0.16, t + 0.16, 3), M.pale, 0, h - 0.5, 0, NO);
  const n = Math.round(L / step), d = L / n; // buttresses where the cells meet
  for (let i = 0; i <= n; i++) { const u = -L / 2 + i * d; P(box(0.62, h - 0.7, t + 0.34, 3), M.trim, u, (h - 0.7) / 2, 0, { ot: 0.02 }); P(box(0.78, 0.22, t + 0.5, 2), M.pale, u, 4.95, 0, { ot: 0.016 }); P(box(0.8, 0.62, t + 0.46, 2), M.trim, u, 0.31, 0, { ot: 0.016 }); }
}
// a torch on an iron bracket; the wall is behind (-z side)
export function sconce(B, g, M, x, y, z, ry) {
  const P = spot(B, g, x, y, z, ry); P(box(0.2, 0.62, 0.05, 1), M.iron, 0, 0, 0.03, { ot: 0.012 }); for (const yy of [-0.24, 0.24]) P(new THREE.SphereGeometry(0.035, 6, 4), M.gold, 0, yy, 0.06, NO);
  P(cyl(0.03, 0.03, 0.3, 6, 1), M.iron, 0, -0.1, 0.17, { rx: Math.PI / 2 - 0.35, outline: false }); P(cyl(0.05, 0.075, 0.62, 8, 1), M.wood, 0, 0.12, 0.27, { rx: 0.12, ot: 0.014 });
  P(new THREE.TorusGeometry(0.085, 0.02, 5, 12), M.iron, 0, 0.12, 0.27, { rx: Math.PI / 2, outline: false }); P(lathe([[0.07, 0], [0.13, 0.06], [0.15, 0.18], [0.12, 0.18], [0.02, 0.1]], 10), M.iron, 0, 0.38, 0.3, { ot: 0.012 }); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; P(box(0.02, 0.17, 0.02, 1), M.iron, Math.sin(a) * 0.15, 0.6, 0.3 + Math.cos(a) * 0.15, NO); }
  P(new THREE.SphereGeometry(0.09, 8, 6), M.glow, 0, 0.54, 0.3, NO);
}
// a fluted pillar with a stepped base and a capital; r = radius of the shaft
export function pillar(B, g, M, x, y, z, r, h, o = {}) {
  const P = spot(B, g, x, y, z, o.ry || 0), s = r / 0.8, m = o.flute || M.flute, base = 0.72 * s, cap = 0.95 * s;
  P(box(r * 2.7, 0.3 * s, r * 2.7, 2), M.trim, 0, 0.15 * s, 0, { ot: 0.03 }); P(lathe([[r * 1.28, 0.3 * s], [r * 1.34, 0.4 * s], [r * 1.24, 0.5 * s], [r * 1.08, 0.54 * s], [r * 1.16, 0.62 * s], [r * 1.02, base]], 18), M.pale, 0, 0, 0, { ot: 0.02 });
  const sh = cyl(r, r * 0.88, h - base - cap, 18, 3); { const uv = sh.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (Math.PI * 2 * r / 3) * 3, uv.getY(i)); } P(sh, m, 0, base + (h - base - cap) / 2, 0, { ot: 0.04 });
  if (o.bands !== false) for (const k of [0.32, 0.68]) P(new THREE.TorusGeometry(r * (1 - 0.12 * k) + 0.02, 0.05 * s, 5, 20), M.gold, 0, base + (h - base - cap) * k, 0, { rx: Math.PI / 2, outline: false });
  P(lathe([[r * 0.88, 0], [r * 0.98, 0.06 * s], [r * 0.9, 0.14 * s], [r * 1.1, 0.4 * s], [r * 1.35, 0.6 * s]], 18), M.pale, 0, h - cap, 0, { ot: 0.02 }); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; P(box(0.16 * s, 0.4 * s, 0.1 * s, 1), M.gold, Math.sin(a) * r * 1.1, h - cap + 0.34 * s, Math.cos(a) * r * 1.1, { ry: a, rx: 0.42, outline: false }); }
  P(box(r * 2.8, 0.3 * s, r * 2.8, 2), M.trim, 0, h - 0.17 * s, 0, { ot: 0.03 });
}
// a round stepped stand (under the crystals)
export function pedestal(B, g, M, x, y, z, r, h) { const P = spot(B, g, x, y, z); P(lathe([[r * 1.28, 0], [r * 1.28, h * 0.28], [r * 1.16, h * 0.32], [r * 1.16, h * 0.56], [r, h * 0.62], [r * 0.9, h * 0.86], [r, h], [0.01, h]], 12), M.trim, 0, 0, 0, { ot: 0.026 }); P(new THREE.TorusGeometry(r * 0.93, 0.05, 5, 24), M.gold, 0, h + 0.01, 0, { rx: Math.PI / 2, outline: false }); for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + 0.785; P(new THREE.ConeGeometry(0.07, 0.55, 4), M.gold, Math.sin(a) * r * 0.78, h + 0.25, Math.cos(a) * r * 0.78, { ry: a, rx: -0.3, ot: 0.012 }); } }
const prism = (r, h) => { const g = new THREE.LatheGeometry([[0.01, 0], [r * 0.82, 0], [r, h * 0.62], [0.01, h]].map(([a, b]) => new THREE.Vector2(a, b)), 6).toNonIndexed(); g.computeVertexNormals(); return g; }; // one six-sided crystal, flat faces
export function crystalCluster(B, g, M, x, y, z, s, rnd) {
  const P = spot(B, g, x, y, z, rnd() * 6), n = 4 + Math.floor(rnd() * 3); P(prism(0.17 * s, 1.15 * s), M.crystal2, 0, 0, 0, { rz: (rnd() - 0.5) * 0.3, ot: 0.014 });
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(), k = 0.45 + rnd() * 0.45, d = 0.16 * s; P(prism(0.12 * s * k * 1.5, 0.95 * s * k), i % 2 ? M.crystal : M.crystal2, Math.cos(a) * d, 0, Math.sin(a) * d, { rz: -Math.cos(a) * 0.62, rx: Math.sin(a) * 0.62, ot: 0.012 }); }
  for (let i = 0; i < 5; i++) { const a = rnd() * 6.283, d = s * (0.3 + rnd() * 0.25); P(new THREE.DodecahedronGeometry(s * (0.07 + rnd() * 0.07), 0), M.rough, Math.cos(a) * d, s * 0.04, Math.sin(a) * d, NO); }
}
export function rubble(B, g, M, x, y, z, rnd, big = 1) {
  const P = spot(B, g, x, y, z, rnd() * 6), n = 4 + Math.floor(rnd() * 5); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = rnd() * 0.75 * big, s = (0.07 + rnd() * rnd() * 0.24) * big, r = rnd() < 0.4 ? new THREE.BoxGeometry(s * 2, s * 1.2, s * 1.4) : new THREE.DodecahedronGeometry(s, 0); P(r, rnd() < 0.5 ? M.rough : M.stone, Math.cos(a) * d, s * 0.45, Math.sin(a) * d, { ry: rnd() * 6, rx: rnd() * 0.5, ot: 0.012, outline: s > 0.12 }); }
  const q = rnd(); if (q < 0.22) { P(new THREE.SphereGeometry(0.13, 10, 8), M.bone, 0.5, 0.12, 0.2, { ot: 0.01 }); P(box(0.14, 0.08, 0.11, 1), M.bone, 0.5, 0.05, 0.29, NO); for (const s of [-1, 1]) P(new THREE.SphereGeometry(0.032, 6, 5), M.dark, 0.5 + s * 0.05, 0.13, 0.32, NO); for (let i = 0; i < 3; i++) P(cyl(0.018, 0.018, 0.42, 5, 1), M.bone, 0.1 + i * 0.12, 0.03, 0.42, { rz: Math.PI / 2, ry: i * 0.7, outline: false }); }
  else if (q < 0.44) { P(lathe([[0.12, 0], [0.2, 0.12], [0.22, 0.28], [0.13, 0.42], [0.15, 0.48], [0.12, 0.48]], 12), M.clay, -0.35, 0, 0.35, { ot: 0.014 }); P(new THREE.TorusGeometry(0.205, 0.012, 4, 14), M.dark, -0.35, 0.2, 0.35, { rx: Math.PI / 2, outline: false }); }
}
// something on the face of a wall; the wall is behind (-z side), y = the floor
export function wallPiece(B, g, M, kind, x, y, z, ry, rnd) {
  const P = spot(B, g, x, y, z, ry);
  if (kind === 'banner') { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); bannerAt(B, q, M.banner, 0, 6.9, 0.2, 1.35, 3.3); return; }
  if (kind === 'chains') { for (const s of [-0.45, 0.45]) { P(box(0.24, 0.24, 0.06, 1), M.iron, s, 3.6, 0.05, { ot: 0.012 }); const n = 9 + Math.floor(rnd() * 5); for (let i = 0; i < n; i++) P(new THREE.TorusGeometry(0.06, 0.018, 4, 8), M.steel, s, 3.46 - i * 0.105, 0.12, { ry: i % 2 ? Math.PI / 2 : 0, outline: false }); P(new THREE.TorusGeometry(0.12, 0.03, 5, 12), M.iron, s, 3.34 - n * 0.105, 0.13, { ot: 0.012 }); } return; }
  if (kind === 'bars') { P(new THREE.PlaneGeometry(1.5, 1.3), M.dark, 0, 2.9, 0.03, NO); for (const s of [-1, 1]) { P(box(0.2, 1.7, 0.2, 1), M.pale, s * 0.85, 2.9, 0.06, { ot: 0.014 }); P(box(1.9, 0.2, 0.24, 1), M.pale, 0, 2.9 + s * 0.75, 0.07, { ot: 0.014 }); } for (let i = 0; i < 5; i++) P(cyl(0.035, 0.035, 1.34, 6, 1), M.iron, -0.56 + i * 0.28, 2.9, 0.1, { outline: false }); P(box(1.5, 0.06, 0.05, 1), M.iron, 0, 2.9, 0.12, NO); return; }
  if (kind === 'niche') {
    P(new THREE.PlaneGeometry(1.2, 1.9), M.dark, 0, 2.15, 0.03, NO); P(new THREE.CircleGeometry(0.6, 14, 0, Math.PI), M.dark, 0, 3.1, 0.03, NO); for (const s of [-1, 1]) P(box(0.2, 1.9, 0.18, 1), M.pale, s * 0.68, 2.15, 0.07, { ot: 0.014 }); P(new THREE.TorusGeometry(0.68, 0.1, 5, 14, Math.PI), M.pale, 0, 3.1, 0.07, { ot: 0.014 }); P(box(0.24, 0.3, 0.24, 1), M.gold, 0, 3.8, 0.09, { ot: 0.012 }); P(box(1.7, 0.18, 0.34, 1), M.trim, 0, 1.12, 0.12, { ot: 0.014 });
    if (rnd() < 0.5) { P(lathe([[0.13, 0], [0.09, 0.08], [0.22, 0.3], [0.25, 0.5], [0.12, 0.72], [0.16, 0.8], [0.02, 0.8]], 12), M.clay, 0, 1.21, 0.16, { ot: 0.014 }); P(new THREE.TorusGeometry(0.245, 0.016, 4, 16), M.gold, 0, 1.68, 0.16, { rx: Math.PI / 2, outline: false }); }
    else for (let i = 0; i < 5; i++) { const hh = 0.14 + rnd() * 0.24, px = -0.4 + i * 0.2; P(cyl(0.045, 0.04, hh, 7, 1), M.bone, px, 1.21 + hh / 2, 0.17, { ot: 0.008 }); P(new THREE.ConeGeometry(0.03, 0.11, 6), M.glow, px, 1.28 + hh, 0.17, NO); } return;
  }
  if (kind === 'arms') { // a round shield over two crossed blades
    for (const s of [-1, 1]) { P(box(0.09, 1.7, 0.025, 1), M.steel, 0, 3.1, 0.08 + s * 0.012, { rz: s * 0.72, ot: 0.01 }); P(box(0.34, 0.06, 0.06, 1), M.gold, s * 0.5, 2.53, 0.08, { rz: s * 0.72, outline: false }); P(cyl(0.028, 0.028, 0.26, 6, 1), M.wood, s * 0.6, 2.42, 0.08, { rz: s * 0.72, outline: false }); }
    const d = new THREE.SphereGeometry(0.62, 22, 8, 0, 6.2832, 0, 1.0); d.rotateX(Math.PI / 2); d.scale(0.92, 0.92, 0.36); P(d, M.wood, 0, 3.1, 0.02, { ot: 0.014 }); P(new THREE.TorusGeometry(0.5, 0.05, 6, 24), M.iron, 0, 3.1, 0.13, { ot: 0.01 }); P(new THREE.SphereGeometry(0.13, 12, 8), M.gold, 0, 3.1, 0.23, { ot: 0.01 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; P(new THREE.SphereGeometry(0.026, 6, 4), M.gold, Math.sin(a) * 0.5, 3.1 + Math.cos(a) * 0.5, 0.18, NO); } return;
  }
  if (kind === 'breach') { // stones have fallen out of the wall
    for (let i = 0; i < 4; i++) { const w = 0.5 + rnd() * 0.6, hh = 0.3 + rnd() * 0.25; P(box(w, hh, 0.02, 1), M.dark, (rnd() - 0.5) * 1.1, 1.7 + i * 0.42, 0.02, NO); } for (let i = 0; i < 5; i++) P(box(0.24 + rnd() * 0.3, 0.2, 0.14, 1), M.trim, (rnd() - 0.5) * 1.7, 1.6 + rnd() * 1.9, 0.05, { rz: (rnd() - 0.5) * 0.35, ot: 0.012 }); return;
  }
  // ivy, roots, frost or glowing cracks, by the look of the floor
  const tr = M.theme.tree, spray = toonMat({ map: T.sprayTex(tr === 'pine' || tr === 'broad' ? 'round' : tr), color: mixHex(M.theme.leaves[0], M.D.wall, 0.25), side: THREE.DoubleSide, alphaTest: 0.5 }), n = 13;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, w = 0.5 + rnd() * 0.45, pl = new THREE.PlaneGeometry(w, w * 1.2); pl.rotateZ(Math.PI + (rnd() - 0.5) * 1.1); P(pl, spray, Math.sin(u * 9 + x) * 0.42 + (rnd() - 0.5) * 0.7, 4.8 - u * 3.6, 0.06 + rnd() * 0.12, { rx: 0.14, outline: false, shadow: false }); }
  for (let i = 0; i < 7; i++) P(cyl(0.03, 0.022, 0.62, 5, 1), M.wood, Math.sin(i * 1.28 + x) * 0.42, 4.6 - i * 0.52, 0.04, { rz: Math.cos(i * 1.28 + x) * 0.6, outline: false });
}
export const WALL_KINDS = ['ivy', 'banner', 'niche', 'chains', 'breach', 'bars', 'arms'];

// a tall window in a stone frame on the outside of a round tower; a = angle, r = radius
export function lancetAt(B, g, M, a, r, y, w, h, m = M.glass) {
  const P = spot(B, g, Math.sin(a) * r, y, Math.cos(a) * r, a); P(new THREE.PlaneGeometry(w, h), m, 0, 0, 0.06, NO);
  for (const s of [-1, 1]) P(box(0.26, h * 0.8, 0.34, 2), M.pale, s * (w / 2 + 0.1), -h * 0.1, 0.08, { ot: 0.03 }); P(box(w + 0.9, 0.3, 0.5, 2), M.pale, 0, -h / 2 - 0.1, 0.14, { ot: 0.03 });
  for (const s of [-1, 1]) P(box(0.26, w * 0.74, 0.34, 2), M.pale, s * (w * 0.3), h * 0.42, 0.08, { rz: s * 0.86, ot: 0.03 }); P(box(0.34, 0.5, 0.44, 2), M.gold, 0, h / 2 + 0.24, 0.1, { ot: 0.025 });
}
