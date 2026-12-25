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
  const r0 = prof[0][1], r1 = prof[prof.length - 1][1], pts = [], C = 4, N = o.n || 9;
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

// ---------------------------------------------------------------- v0.7: finer shapes
// chamfered box: 6 faces + bevels, flat shaded (crisp metal edges; far fewer triangles than rbox)
export const chamf = (w, h, d, c = 0.004) => { const k = Math.min(c, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const x = w / 2, y = h / 2; return slab([[-x + k, -y], [x - k, -y], [x, -y + k], [x, y - k], [x - k, y], [-x + k, y], [-x, y - k], [-x, -y + k]].map(([a, b]) => [a * (1 - k / x), b * (1 - k / y)]), Math.max(1e-4, d - 2 * k), k); };
// tube along points with a radius per point (tapering quillons, horns, branches); round ends
export function tube(points, r, seg = 8, o = {}) {
  const P = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), c = P.length > 2 ? new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.5) : new THREE.LineCurve3(P[0], P[1]);
  const n = o.n || Math.max(1, (P.length - 1) * 4), rad = typeof r === 'function' ? r : (t) => r, pos = [], idx = [], fr = c.computeFrenetFrames(n, false);
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), R = Math.max(1e-4, rad(t)), N = fr.normals[i], Bn = fr.binormals[i]; for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, u = Math.cos(a) * R, v = Math.sin(a) * R * (o.flat || 1); pos.push(p.x + N.x * u + Bn.x * v, p.y + N.y * u + Bn.y * v, p.z + N.z * u + Bn.z * v); } }
  const w = seg + 1; for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [i, s] of [[0, 1], [n, -1]]) { const p = c.getPointAt(i / n), k = pos.length / 3; pos.push(p.x, p.y, p.z); for (let j = 0; j < seg; j++) { const a = i * w + j; if (s > 0) idx.push(k, a + 1, a); else idx.push(k, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// raised thread wound around the y axis (grip wraps, bindings): radius rf(y), from y0 to y1
export function helix(rf, y0, y1, turns, t, o = {}) {
  const n = Math.round(turns * (o.seg || 9)), pts = []; for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * Math.PI * 2 * (o.dir || 1), y = y0 + (y1 - y0) * u, r = typeof rf === 'function' ? rf(y) : rf; pts.push([Math.cos(a) * r, y, Math.sin(a) * r * (o.flat || 1)]); }
  const pos = [], idx = []; const k = 3; // a triangular ridge: cheap, and it catches the light
  pts.forEach((p, i) => { const l = Math.hypot(p[0], p[2]) || 1, nx = p[0] / l, nz = p[2] / l; void i; pos.push(p[0], p[1] - t * 1.3, p[2], p[0] + nx * t, p[1], p[2] + nz * t, p[0], p[1] + t * 1.3, p[2]); });
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 2; j++) { const a = i * k + j, b = a + k; if ((o.dir || 1) > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// blade lofted along y. secs = [{ y, w: half width, t: half thickness, x: offset, k: 0..1 depth of the fuller }]; prof(sec) = the front
// face from one edge to the other, [[u, v, tag], ...] (u in half widths, v in half thicknesses, tag = name of the strip after the point).
// Returns { tag: geometry } (one crisp facet per strip) and the closed outline shape
export function loftBlade(secs, prof) {
  const strips = {}, push = (tag, rowsF, flip) => { const s = strips[tag] || (strips[tag] = { pos: [], idx: [] }), b = s.pos.length / 3; rowsF.forEach(([A, B]) => s.pos.push(...A, ...B)); for (let i = 0; i < rowsF.length - 1; i++) { const a = b + i * 2, c = a + 1, d = a + 2, e = a + 3; if (flip) s.idx.push(a, c, d, c, e, d); else s.idx.push(a, d, c, c, d, e); } };
  const P = secs.map((s) => prof(s)), pt = (s, q, z) => [(s.x || 0) + q[0] * s.w, s.y + (q[3] || 0), q[1] * s.t * z], n = P[0].length;
  for (let j = 0; j < n - 1; j++) for (const z of [1, -1]) push(P[0][j][2], secs.map((s, i) => [pt(s, P[i][j], z), pt(s, P[i][j + 1], z)]), z < 0);
  if (P[0][0][1] > 0.02) push(P[0][0][2], secs.map((s, i) => [pt(s, P[i][0], -1), pt(s, P[i][0], 1)]), false);
  if (P[0][n - 1][1] > 0.02) push(P[0][n - 2][2], secs.map((s, i) => [pt(s, P[i][n - 1], 1), pt(s, P[i][n - 1], -1)]), false);
  const out = {}; for (const k in strips) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(strips[k].pos, 3)); g.setIndex(strips[k].idx); g.computeVertexNormals(); out[k] = g; }
  // closed lens-shaped hull
  const ring = [[1, 0], [0.5, 1], [-0.5, 1], [-1, 0], [-0.5, -1], [0.5, -1]], pos = [], idx = [], m = ring.length;
  secs.forEach((s) => ring.forEach(([u, v]) => pos.push((s.x || 0) + u * s.w, s.y, v * s.t)));
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; idx.push(a, c, b, b, c, d); }
  for (let j = 1; j < m - 1; j++) { idx.push(0, j, j + 1); const e = (secs.length - 1) * m; idx.push(e, e + j + 1, e + j); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals();
  return { strips: out, hull: h };
}
// panel lying on a body of revolution (lapels, plates, straps, aprons): angle a from the front (0 = +z, + = towards +x), R(y) the
// radius underneath, zs its depth scale. y0 / y1 may depend on u (0..1 across), a0 / a1 on v (0..1 upwards). off = how far the
// outside stands off the body, th = thickness, bump(a, v) = extra height, warp(x, y, z) = the deformation of the body underneath.
export function shell(o) {
  const f = (v, ...a) => (typeof v === 'function' ? v(...a) : v), na = o.na || 8, ny = o.ny || 3, zs = o.zs ?? 1, th = o.th ?? 0.006, off = o.off ?? 0.004, pos = [], idx = [];
  const P = (u, v, d) => {
    const y = f(o.y0, u) + (f(o.y1, u) - f(o.y0, u)) * v, a = f(o.a0, v) + (f(o.a1, v) - f(o.a0, v)) * u, h = off - d + (d ? 0 : o.bump ? o.bump(a, v) : 0), r = f(o.R, y);
    let p = [Math.sin(a) * (r + h) + (o.x || 0), y, Math.cos(a) * (r * zs + h) + (o.z || 0)]; if (o.warp) p = o.warp(...p); return p;
  };
  const surf = (nu, nv, fn, ref) => {
    const b = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
    const q = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = b + j * (nu + 1) + i; q.push(A, A + 1, A + nu + 1, A + 1, A + nu + 2, A + nu + 1); }
    if (ref) { const at3 = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]), m = b + Math.floor(nu / 2), n = at3(m + 1).sub(at3(m)).cross(at3(m + nu + 1).sub(at3(m))); if (n.dot(ref) < 0) for (let k = 0; k < q.length; k += 3) { const t = q[k + 1]; q[k + 1] = q[k + 2]; q[k + 2] = t; } }
    idx.push(...q);
  };
  surf(na, ny, (u, v) => P(u, v, 0));
  const A0 = f(o.a0, 0.5), A1 = f(o.a1, 0.5);
  surf(na, 1, (u, v) => P(u, 1, (1 - v) * 0 + v * th), new THREE.Vector3(0, 1, 0)); surf(na, 1, (u, v) => P(u, 0, v * th), new THREE.Vector3(0, -1, 0));
  surf(1, ny, (u, v) => P(0, v, u * th), new THREE.Vector3(-Math.cos(A0), 0, Math.sin(A0))); surf(1, ny, (u, v) => P(1, v, u * th), new THREE.Vector3(Math.cos(A1), 0, -Math.sin(A1)));
  if (o.back) surf(na, ny, (u, v) => P(u, v, th), new THREE.Vector3(-Math.sin((A0 + A1) / 2), 0, -Math.cos((A0 + A1) / 2)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a plate lying on any surface: at(u, v, d) = the point at u, v (0..1) and d below its outside, th = thickness; outside and rims only
export function panel(at, th, nu = 6, nv = 4) {
  const pos = [], idx = [], P = (u, v, d) => new THREE.Vector3(...at(u, v, d)), surf = (n, m, fn, ref) => {
    const b = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) pos.push(...fn(i / n, j / m)); const q = [], g = (i, j) => new THREE.Vector3().fromArray(pos, (b + j * (n + 1) + i) * 3);
    const i = n >> 1, j = m >> 1, A = g(i, j), sw = g(Math.min(n, i + 1), j).sub(A).cross(g(i, Math.min(m, j + 1)).sub(A)); const flip = (i < n && j < m ? sw : g(1, 0).sub(g(0, 0)).cross(g(0, 1).sub(g(0, 0)))).dot(ref) < 0;
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const a = b + y * (n + 1) + x, w = n + 1; if (flip) q.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); else q.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } idx.push(...q);
  }, D = (u, v, u2, v2) => P(u, v, 0).sub(P(u2, v2, 0));
  surf(nu, nv, (u, v) => at(u, v, 0), P(0.5, 0.5, 0).sub(P(0.5, 0.5, th)));
  surf(nu, 1, (u, v) => at(u, 1, v * th), D(0.5, 1, 0.5, 0.8)); surf(nu, 1, (u, v) => at(u, 0, v * th), D(0.5, 0, 0.5, 0.2)); surf(1, nv, (u, v) => at(0, v, u * th), D(0, 0.5, 0.2, 0.5)); surf(1, nv, (u, v) => at(1, v, u * th), D(1, 0.5, 0.8, 0.5));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// radius of a lathe profile [[r, y], ...] (y rising) at height y
export const profR = (P) => (y) => { if (y <= P[0][1]) return P[0][0]; for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const t = (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1); return P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t; } return P[P.length - 1][0]; };
// a lock of hair (or a tuft of fur): a flattened, tapering strand through the points, turned so its flat side faces away from
// centre(p) ; w = half width at its widest, o.tip = how late it narrows, o.thick = thickness / width
export function lock(points, w, centre, o = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), false, 'catmullrom', 0.5), n = o.n || 7, pos = [], idx = [], ring = [[-1, 0], [-0.45, 1], [0.45, 1], [1, 0], [0, -0.5]], m = ring.length, th = o.thick ?? 0.34;
  const N = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPointAt(t), T = c.getTangentAt(t); N.copy(p).sub(centre(p)).addScaledVector(T, -N.dot(T)).normalize(); N.addScaledVector(T, -N.dot(T)).normalize(); S.crossVectors(T, N).normalize();
    const k = w * Math.pow(Math.max(0, 1 - Math.pow(t, o.tip || 2.4)), 0.75) * (0.62 + 0.38 * Math.min(1, t * 3.2)) + 0.0006;
    for (const [a, b] of ring) pos.push(p.x + S.x * a * k + N.x * b * k * th, p.y + S.y * a * k + N.y * b * k * th, p.z + S.z * a * k + N.z * b * k * th);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), d = a + m, e = b + m; idx.push(a, b, d, b, e, d); }
  for (let j = 1; j < m - 1; j++) idx.push(0, j + 1, j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a clump of hair (v0.9): a leaf-shaped strand with a rounded back, widest at o.peak, drawn out to a point; o.root = its width where it
// leaves the head, o.sharp = how late it narrows (1.4 a flame, 5 a blunt end), o.roll = how far it twists on its way (radians),
// o.thin = a slim strand with fewer edges, o.round(p) = the way out of the head at a point: the light then falls on the round mass of
// the hair and not on each strand; what tells the strands apart is the soft shade along their edges (attribute dim); o.tipAt(y) = how far the colour
// has turned at a height (so that clumps which cross each other have the same colour there)
const q0 = new THREE.Vector3(), T0 = new THREE.Vector3();
export function clump(points, w, centre, o = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), false, 'centripetal'), n = o.n || 10, th = o.thick ?? 0.42, peak = o.peak ?? 0.38, root = o.root ?? 0.6, sharp = o.sharp || 1.8, roll = o.roll || 0;
  const ring = o.thin ? [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.35]] : [[-1, 0], [-0.74, 0.55], [-0.36, 0.92], [0, 1.0], [0.36, 0.92], [0.74, 0.55], [1, 0], [0.42, -0.3], [-0.42, -0.3]], m = ring.length, pos = [], idx = [], tip = [], dim = [], N = new THREE.Vector3(), S = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i <= n; i++) {
    const t = i / n, tq = Math.max(0, (t - 0.45) / 0.55), p = c.getPointAt(t), T = c.getTangentAt(t); N.copy(p).sub(centre(p)); N.addScaledVector(T, -N.dot(T)).normalize(); if (roll) N.applyQuaternion(q.setFromAxisAngle(T, roll * t)); S.crossVectors(T, N).normalize();
    const u = Math.min(1, t / peak), v = Math.max(0, (t - peak) / (1 - peak)), k = w * (t < peak ? root + (1 - root) * u * u * (3 - 2 * u) : Math.pow(Math.max(0, 1 - Math.pow(v, sharp)), 0.9)) + 0.0005;
    for (const [a, b] of ring) { tip.push(o.tipAt ? o.tipAt(p.y) : tq * tq * (3 - 2 * tq)); dim.push(b < 0 ? 0.62 : (o.thin ? 0.3 : 0.5) * Math.pow(Math.abs(a), 2.4) * (1 - 0.6 * tq)); pos.push(p.x + S.x * a * k + N.x * b * k * th, p.y + S.y * a * k + N.y * b * k * th, p.z + S.z * a * k + N.z * b * k * th); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), d = a + m, e = b + m; idx.push(a, b, d, b, e, d); }
  for (let j = 1; j < m - 1; j++) idx.push(0, j + 1, j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setAttribute('dim', new THREE.Float32BufferAttribute(dim, 1)); g.setIndex(idx); g.computeVertexNormals();
  if (o.round) { const A = g.attributes.normal; for (let i = 0; i < A.count; i++) { const d = i * 3; o.round(q0.set(pos[d], pos[d + 1], pos[d + 2]), N); T0.fromBufferAttribute(A, i); const f = T0.dot(N), k = f < -0.1 ? 0 : Math.min(1, (f + 0.1) / 0.4) * 0.74; T0.lerp(N, k).normalize(); A.setXYZ(i, T0.x, T0.y, T0.z); } }
  return g;
}
