// The floating castle (v3.0): every floor is one storey of a single giant castle. Above the field hangs the underside of
// the floor above (a vaulted rock ceiling with ribs and hanging stone), carried by a few colossal pillars inside the floor
// and by a colonnade of giant columns and arches along the rim. The topmost floor (100) is open to the sky.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, mixHex } from '../core/util.js';
import { Builder, box, cyl, lathe } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

export const CEIL_H = 150; // height of the floor above (its underside)

// o: { theme, seed, R (island radius), cx, cz (island centre), ceilY (null: open sky), H (ground height),
//      free(x, z, r) -> true where a pillar may stand, rimFree(x, z) -> true where a rim column may stand }
export function buildCastle(o) {
  const { theme, R, cx, cz, H } = o; const ceilY = o.ceilY; const rng = new RNG(o.seed * 5 + 1717);
  const group = new THREE.Group(); group.name = 'castle';
  const colliders = []; const pillars = [];
  if (!ceilY) return { group, colliders, pillars };
  const stoneTex = (rx, ry) => { const t = T.stoneBlocks(theme.stone, 'castle').clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  // ---------------- the ceiling: the rock underside of the floor above, vaulted by radial ribs, with hanging stone
  const rockT = T.rockTex(theme.cliffDark).clone(); rockT.needsUpdate = true; rockT.wrapS = rockT.wrapT = THREE.RepeatWrapping; rockT.repeat.set(70, 70);
  // (so far up everything is steeped in the colour of the air, like distant mountains)
  const air = mixHex(theme.skyTop, theme.skyHorizon, 0.5), haze = (k, side = THREE.FrontSide) => new THREE.MeshToonMaterial({ map: rockT, color: mixHex('#ffffff', air, k), emissive: air, emissiveIntensity: k * 0.72, side });
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R + 60, 128), haze(0.62));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, ceilY, cz); group.add(ceil);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(R + 60, R + 60, 34, 128, 1, true), haze(0.5, THREE.DoubleSide));
  edge.position.set(cx, ceilY + 17, cz); group.add(edge);
  const ribM = toonMat({ map: stoneTex(1, 60), noCache: true, color: mixHex('#ffffff', air, 0.4), emissive: air, emissiveIntensity: 0.3 });
  const ribs = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const g = box(7, 5, R + 50, 6); g.translate(0, -2.5, (R + 50) / 2); g.rotateY(a); ribs.push(g); }
  for (const rr of [R * 0.35, R * 0.68, R - 6]) { const g = new THREE.TorusGeometry(rr, 3, 6, 160); g.rotateX(Math.PI / 2); g.translate(0, -3, 0); ribs.push(g.toNonIndexed()); }
  { const m = new THREE.Mesh(mergeGeometries(ribs.map((g) => (g.index ? g.toNonIndexed() : g))), ribM); m.position.set(cx, ceilY, cz); group.add(m); }
  const drips = [];
  for (let i = 0; i < 160; i++) { const a = rng.range(0, Math.PI * 2), rr = Math.sqrt(rng.next()) * (R - 20); const h = rng.range(8, 42), r0 = h * rng.range(0.16, 0.3); const g = new THREE.ConeGeometry(r0, h, 6); g.rotateX(Math.PI); g.translate(cx + Math.cos(a) * rr, ceilY - h / 2, cz + Math.sin(a) * rr); drips.push(g.toNonIndexed()); }
  { const m = new THREE.Mesh(mergeGeometries(drips), haze(0.46)); group.add(m); }
  // ---------------- colossal pillars standing in the wild
  const B = new Builder(theme, rng); const pg = new THREE.Group();
  const pM = toonMat({ map: stoneTex(14, 40), noCache: true }), capM = toonMat({ map: stoneTex(10, 3), noCache: true }), goldM = toonMat({ color: 0xc9a24a });
  for (let k = 0; k < 900 && pillars.length < 7; k++) {
    const a = rng.range(0, Math.PI * 2), rr = Math.sqrt(rng.next()) * (R - 150); const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, r = rng.range(10, 15);
    if (!o.free(x, z, r) || pillars.some((p) => Math.hypot(p.x - x, p.z - z) < 380)) continue;
    pillars.push({ x, z, r });
  }
  for (const p of pillars) {
    const y = H(p.x, p.z) - 1, h = ceilY - y;
    const g = new THREE.Group();
    B.piece(g, cyl(p.r * 1.45, p.r * 1.3, 7, 20, 4), capM, 0, 3.5, 0, 0, { ot: 0.08 });
    B.piece(g, cyl(p.r * 1.3, p.r, 4, 20, 4), capM, 0, 9, 0, 0, { ot: 0.08 });
    B.piece(g, cyl(p.r, p.r * 0.94, h - 50, 20, 6), pM, 0, 11 + (h - 50) / 2, 0, 0, { ot: 0.1 });
    B.piece(g, new THREE.TorusGeometry(p.r * 0.97, 0.9, 6, 32), goldM, 0, h * 0.45, 0, 0, { rx: Math.PI / 2, ot: 0.06 });
    // engaged shafts all round, mouldings and panels at the foot, brackets under the capital
    const r = p.r, nS = 12, m2 = toonMat({ map: T.stoneBlocks(theme.stone, 'castle') }), pale = toonMat({ map: T.stoneBlocks(theme.stone, 'labband') });
    B.piece(g, lathe([[r * 1.52, 0], [r * 1.52, 1.1], [r * 1.44, 1.5], [r * 1.44, 1.9]], 32, 4), pale, 0, 0, 0, 0, { ot: 0.06 }); B.piece(g, lathe([[r * 1.3, 6.4], [r * 1.42, 6.7], [r * 1.42, 7.4], [r * 1.3, 7.8]], 32, 4), pale, 0, 0, 0, 0, { ot: 0.05 }); B.piece(g, lathe([[r * 1.0, 10.6], [r * 1.12, 10.9], [r * 1.12, 11.6], [r * 0.99, 12.1]], 32, 4), pale, 0, 0, 0, 0, { ot: 0.05 });
    for (let i = 0; i < nS; i++) { const a = i / nS * Math.PI * 2, b = (i + 0.5) / nS * Math.PI * 2, sx = Math.sin(a), cz2 = Math.cos(a); B.piece(g, cyl(r * 0.115, r * 0.1, h - 50, 9, 4), m2, sx * r * 0.99, 11 + (h - 50) / 2, cz2 * r * 0.99, a, { ot: 0.06 }); B.piece(g, box(r * 0.34, 1.0, r * 0.3, 2), pale, sx * r * 1.02, 12.3, cz2 * r * 1.02, a, { ot: 0.04 }); B.piece(g, box(r * 0.3, 3.4, r * 0.7, 3), m2, sx * r * 1.18, h - 37, cz2 * r * 1.18, a, { ot: 0.06, shadow: false });
      const w = r * 0.5; B.piece(g, box(w, 3.6, 0.3, 2), m2, Math.sin(b) * r * 1.36, 4.1, Math.cos(b) * r * 1.36, b, { ot: 0.04 }); const e = new THREE.OctahedronGeometry(0.85, 0); e.scale(0.72, 1.5, 0.35); B.piece(g, e, goldM, Math.sin(b) * (r * 1.36 + 0.2), 4.1, Math.cos(b) * (r * 1.36 + 0.2), b, { ot: 0.03 }); }
    B.piece(g, cyl(p.r * 0.94, p.r * 2.3, 36, 20, 6), capM, 0, h - 21, 0, 0, { ot: 0.1, shadow: false });
    B.piece(g, cyl(p.r * 2.3, p.r * 2.5, 3, 20, 4), capM, 0, h - 1.5, 0, 0, { ot: 0.06, shadow: false });
    B.place(g, p.x, y, p.z);
    colliders.push({ x: p.x, z: p.z, r: p.r * 1.45 + 0.3, h: ceilY });
  }
  // ---------------- the rim: giant columns joined by arches under a ring beam
  const rimR = R - 9, n = Math.round((Math.PI * 2 * rimR) / 120), step = (Math.PI * 2) / n, arcR = Math.PI * rimR / n - 4.5;
  const beamY = ceilY - 16;
  const colAt = [];
  for (let i = 0; i < n; i++) { const a = i * step + 0.11; const x = cx + Math.cos(a) * rimR, z = cz + Math.sin(a) * rimR; colAt.push(o.rimFree(x, z) ? [x, z, a] : null); }
  colAt.forEach((c, i) => {
    if (!c) return; const [x, z] = c; const y = H(x, z) - 1, h = ceilY - y; const g = new THREE.Group();
    B.piece(g, box(11, 4, 11, 4), capM, 0, 2, 0, 0, { ot: 0.07 });
    B.piece(g, cyl(4.2, 3.8, h - 12, 14, 5), pM, 0, 4 + (h - 12) / 2, 0, 0, { ot: 0.08 });
    B.piece(g, cyl(3.8, 6.5, 8, 14, 4), capM, 0, h - 12, 0, 0, { ot: 0.07, shadow: false });
    B.place(g, x, y, z);
    colliders.push({ x, z, r: 5.6, h: ceilY });
    const nx = colAt[(i + 1) % n]; if (!nx) return; // the arch to the next column
    const a = c[2] + step / 2, mx = cx + Math.cos(a) * rimR, mz = cz + Math.sin(a) * rimR;
    const ag = new THREE.Group(); B.piece(ag, new THREE.TorusGeometry(arcR, 2.2, 6, 20, Math.PI), capM, 0, 0, 0, 0, { ot: 0.07, shadow: false });
    B.place(ag, mx, beamY - arcR, mz, -a - Math.PI / 2);
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(rimR + 4, rimR + 4, 16, 160, 1, true), toonMat({ map: stoneTex(240, 2), noCache: true, side: THREE.DoubleSide }));
  beam.position.set(cx, beamY + 8, cz); group.add(beam);
  B.root.add(pg);
  group.add(B.batch({ coarse: 4 })); // (few and huge pieces all round the island)
  return { group, colliders, pillars };
}
