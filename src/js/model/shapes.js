// Geometry helpers for building toon models. All "limb" shapes hang downward from their joint (origin),
// with a rounded end centred on the joint so rotating parts never open gaps.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const limb = (r0, len, r1 = r0, seg = 10) => {
  // tapered capsule from y=0 (sphere centred on the joint) down to y=-len
  const pts = [];
  const steps = 5;
  for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.cos(a) * r1, -len + Math.sin(a) * r1)); }
  for (let i = 0; i <= steps; i++) { const a = (i / steps) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
  pts[0].x = 0.0001; pts[pts.length - 1].x = 0.0001;
  return new THREE.LatheGeometry(pts, seg);
};
export const ellipsoid = (rx, ry, rz, w = 14, h = 10) => { const g = new THREE.SphereGeometry(1, w, h); g.scale(rx, ry, rz); return g; };
export const sphere = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
export const rbox = (w, h, d, r = 0.02, seg = 2) => new RoundedBoxGeometry(w, h, d, Math.max(2, seg), Math.max(0.0005, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r0, r1, h, seg = 12, open = false) => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); // r0 bottom, r1 top
export const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
export const torus = (r, t, rs = 6, ts = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc);
export const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y)), seg);
export function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  if (rx || ry || rz) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ')); g.applyMatrix4(m); }
  g.translate(x, y, z); return g;
}
// extruded flat 2D shape (blades, shields, wings). pts in x/y, thickness along z
export function slab(pts, depth = 0.02, bevel = 0.004) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2); return g;
}
// smooth closed curve -> slab
export function curveSlab(pts, depth, bevel = 0.004, div = 6) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5);
  return slab(curve.getPoints(pts.length * div).map((v) => [v.x, v.y]), depth, bevel);
}
// deform vertices with a function (x,y,z)->[x,y,z]
export function warp(g, fn) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = fn(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, r[0], r[1], r[2]); } g.computeVertexNormals(); return g; }
// remove triangles whose centroid matches predicate (for open shells like hair caps)
export function cut(g, pred) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; const keepP = [], keepN = [];
  for (let t = 0; t < p.count; t += 3) { const cx = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3, cz = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3; if (pred(cx, cy, cz)) continue; for (let k = 0; k < 3; k++) { keepP.push(p.getX(t + k), p.getY(t + k), p.getZ(t + k)); if (n) keepN.push(n.getX(t + k), n.getY(t + k), n.getZ(t + k)); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(keepP, 3)); if (n) o.setAttribute('normal', new THREE.Float32BufferAttribute(keepN, 3)); else o.computeVertexNormals(); return o;
}

// smooth curve through keys [[t, v], ...] (cubic Hermite with finite-difference tangents)
export function curve(P, t) {
  const n = P.length; if (t <= P[0][0]) return P[0][1]; if (t >= P[n - 1][0]) return P[n - 1][1];
  let i = 0; while (t > P[i + 1][0]) i++;
  const sl = (j) => (j <= 0 ? (P[1][1] - P[0][1]) / (P[1][0] - P[0][0]) : j >= n - 1 ? (P[n - 1][1] - P[n - 2][1]) / (P[n - 1][0] - P[n - 2][0]) : (P[j + 1][1] - P[j - 1][1]) / (P[j + 1][0] - P[j - 1][0]));
  const [t0, v0] = P[i], [t1, v1] = P[i + 1]; const h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * sl(i) * h + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * sl(i + 1) * h;
}
// muscled limb hanging from its joint: prof = [[t, r], ...] radius along the length (t = 0 at the joint, 1 at y = -len),
// rounded caps on both joints. o.front / o.back = [[t, k], ...] scale the depth (z) in front of / behind the bone
// (biceps, calves), o.sx scales the width.
export function limbP(len, prof, seg = 14, o = {}) {
  const r0 = prof[0][1], r1 = prof[prof.length - 1][1], pts = [], C = 4, N = 9;
  for (let i = 0; i <= C; i++) { const a = -Math.PI / 2 + (i / C) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.cos(a) * r1, -len + Math.sin(a) * r1)); }
  for (let i = N - 1; i >= 1; i--) { const t = i / N; pts.push(new THREE.Vector2(curve(prof, t), -t * len)); }
  for (let i = 0; i <= C; i++) { const a = (i / C) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
  pts[0].x = 0.0001; pts[pts.length - 1].x = 0.0001;
  const g = new THREE.LatheGeometry(pts, seg);
  if (o.front || o.back || o.sx) warp(g, (x, y, z) => { const t = Math.min(1, Math.max(0, -y / len)); const k = z > 0 ? (o.front ? curve(o.front, t) : 1) : (o.back ? curve(o.back, t) : 1); return [x * (o.sx || 1), y, z * k]; });
  return g;
}
// thick curved panel around the vertical axis (coat tails, skirts): angle a0..a1 (0 = straight back, + towards +X),
// from y = 0 down to y = -h, radius rf(t) and outward kick kf(t) (t = 0 top .. 1 bottom), depth squashed by o.zs
export function arcPanel(a0, a1, h, th, rf, o = {}) {
  const na = o.na || 10, ny = o.ny || 4, zs = o.zs || 1, kf = o.kick || (() => 0);
  const pos = [], idx = [];
  const P = (a, t, off) => { const r = rf(t) + off; return [Math.sin(a) * r, -t * h, -Math.cos(a) * r * zs - kf(t)]; };
  const surf = (nu, nv, f, ref) => {
    const b = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
    const q = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = b + j * (nu + 1) + i, B = A + 1, Cc = A + nu + 1, D = Cc + 1; q.push(A, Cc, B, B, Cc, D); }
    // orient the faces so the first one points along ref
    const v = (k) => new THREE.Vector3(pos[q[k] * 3], pos[q[k] * 3 + 1], pos[q[k] * 3 + 2]);
    const n = v(1).sub(v(0)).cross(v(2).sub(v(0)));
    if (n.dot(ref) < 0) for (let k = 0; k < q.length; k += 3) { const t = q[k + 1]; q[k + 1] = q[k + 2]; q[k + 2] = t; }
    idx.push(...q);
  };
  const A = (u) => a0 + (a1 - a0) * u;
  surf(na, ny, (u, v) => P(A(u), v, th), new THREE.Vector3(Math.sin(a0), 0, -Math.cos(a0)));
  surf(na, ny, (u, v) => P(A(u), v, 0), new THREE.Vector3(-Math.sin(a0), 0, Math.cos(a0)));
  surf(na, 1, (u, v) => P(A(u), 0, v * th), new THREE.Vector3(0, 1, 0));
  surf(na, 1, (u, v) => P(A(u), 1, v * th), new THREE.Vector3(0, -1, 0));
  surf(1, ny, (u, v) => P(a0, v, u * th), new THREE.Vector3(-Math.cos(a0), 0, -Math.sin(a0)));
  surf(1, ny, (u, v) => P(a1, v, u * th), new THREE.Vector3(Math.cos(a1), 0, Math.sin(a1)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
