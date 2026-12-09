// Terrain heightfield, island underside, instanced vegetation and rocks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Noise2D, RNG, clamp, smoothstep, lerp, mixHex } from '../core/util.js';
import { toonMat, addOutline } from '../render/toon.js';
import { groundDetail, rockTex, barkTex, grassTuft, flowerTex } from '../render/textures.js';

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
export function distToPath(path, x, z) { let d = 1e9; for (let i = 0; i < path.length - 1; i++) d = Math.min(d, distToSeg(x, z, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1])); return d; }

// Heightfield over a rectangle (o.box = {x0, x1, z0, z1}; defaults to a square of o.size around the origin).
// o.edge(x, z) = distance outside the island coastline (negative inside); defaults to a circle of o.radius.
export class Terrain {
  constructor(o) {
    this.o = o; this.R = o.radius;
    const b = o.box || { x0: -o.size / 2, x1: o.size / 2, z0: -o.size / 2, z1: o.size / 2 };
    this.box = b; this.edge = o.edge || ((x, z) => Math.hypot(x, z) - o.radius);
    this.noise = new Noise2D(o.seed); this.noise2 = new Noise2D(o.seed + 99);
    this.nx = Math.round((b.x1 - b.x0) / o.res) + 1; this.nz = Math.round((b.z1 - b.z0) / o.res) + 1;
    this.rx = (b.x1 - b.x0) / (this.nx - 1); this.rz = (b.z1 - b.z0) / (this.nz - 1);
    this.h = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.h[j * this.nx + i] = this.rawHeight(b.x0 + i * this.rx, b.z0 + j * this.rz);
    this.mesh = this._build();
  }
  rawHeight(x, z) {
    const o = this.o;
    let h = this.noise.fbm(x * 0.012, z * 0.012, 4) * o.amp + this.noise2.noise(x * 0.004, z * 0.004) * o.amp * 1.4;
    if (o.flatK) { const k = o.flatK(x, z); if (k > 0) h = lerp(h, 0, k); } // the walled country is level ground
    for (const f of o.flatten) { const d = Math.hypot(x - f.x, z - f.z); const k = 1 - smoothstep(f.r, f.r + (f.soft || 12), d); h = lerp(h, f.h ?? 0, k); }
    if (o.paths) { const d = this._pathD(x, z); const k = 1 - smoothstep(4, 14, d); if (k > 0) h = lerp(h, h * 0.3, k); }
    const e = this.edge(x, z);
    if (e > 0) h -= Math.pow(e, 1.35) * 2.2;
    return h;
  }
  _pathD(x, z) { let d = 1e9; for (const p of this.o.paths) d = Math.min(d, distToPath(p, x, z)); return d; }
  heightAt(x, z) {
    const b = this.box; const fx = (x - b.x0) / this.rx, fz = (z - b.z0) / this.rz;
    const i = Math.floor(fx), j = Math.floor(fz); const nx = this.nx;
    if (i < 0 || j < 0 || i >= nx - 1 || j >= this.nz - 1) return -50;
    const tx = fx - i, tz = fz - j; const H = this.h;
    const a = H[j * nx + i], c1 = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
    return lerp(lerp(a, c1, tx), lerp(c, d, tx), tz);
  }
  _build() {
    const o = this.o, th = o.theme, b = this.box, nx = this.nx, nz = this.nz;
    const sx = b.x1 - b.x0, sz = b.z1 - b.z0;
    const geo = new THREE.PlaneGeometry(sx, sz, nx - 1, nz - 1);
    geo.rotateX(-Math.PI / 2); geo.translate((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
    const pos = geo.attributes.position; const col = new Float32Array(pos.count * 3);
    const g0 = new THREE.Color(th.ground[0]), g1 = new THREE.Color(th.ground[1]), g2 = new THREE.Color(th.ground[2]);
    const pc = new THREE.Color(th.path), cl = new THREE.Color(th.cliff), cd = new THREE.Color(th.cliffDark);
    const tmp = new THREE.Color();
    const nzs = this.noise2;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), z = pos.getZ(v);
      const i = Math.round((x - b.x0) / this.rx), j = Math.round((z - b.z0) / this.rz);
      const y = this.h[j * nx + i]; pos.setY(v, y);
      if (y < -30) { col[v * 3] = cd.r; col[v * 3 + 1] = cd.g; col[v * 3 + 2] = cd.b; continue; } // deep cliff
      const k1 = clamp(nzs.fbm(x * 0.02 + 5, z * 0.02, 3) * 2 + 0.5, 0, 1), k2 = clamp(nzs.noise(x * 0.05, z * 0.05 + 7) * 2 + 0.3, 0, 1);
      tmp.copy(g0).lerp(g1, k1).lerp(g2, k2 * 0.6);
      if (o.paths) { const d = this._pathD(x, z); const wob = nzs.noise(x * 0.15, z * 0.15) * 1.6; const k = 1 - smoothstep(o.pathW - 1 + wob, o.pathW + 1.2 + wob, d); if (k > 0) tmp.lerp(pc, k * 0.92); }
      if (o.cityK) { const k = o.cityK(x, z); if (k > 0) tmp.lerp(o.cityCol, k * (0.55 + k1 * 0.15)); }
      for (const pz of o.paint || []) { const d = Math.hypot(x - pz.x, z - pz.z); const k = 1 - smoothstep(pz.r, pz.r + 3, d); if (k > 0) tmp.lerp(new THREE.Color(pz.color), k); }
      const e = this.edge(x, z);
      if (e > -1) { const k = smoothstep(-1, 3, e); tmp.lerp(cl, k); if (y < -6) tmp.lerp(cd, smoothstep(-6, -30, y)); }
      col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // drop triangles far below the rim
    const idx = geo.index.array; const keep = [];
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b2 = idx[t + 1], c = idx[t + 2]; if (pos.getY(a) < -48 && pos.getY(b2) < -48 && pos.getY(c) < -48) continue; keep.push(a, b2, c); }
    geo.setIndex(keep);
    geo.computeVertexNormals();
    const tex = groundDetail().clone(); tex.needsUpdate = true; tex.repeat.set(sx / 14, sz / 14);
    const mat = toonMat({ vertexColors: true, map: tex, noCache: true });
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.name = 'terrain';
    return m;
  }
}

export function islandUnderside(R, theme, seed, cx = 0, cz = 0) {
  const pts = []; const rng = new RNG(seed); const depth = 150 * Math.max(1, R / 400);
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.max(0.5, (R + 6) * Math.pow(1 - t, 0.8) * (0.9 + rng.next() * 0.15)), -30 - t * depth)); }
  const geo = new THREE.LatheGeometry(pts, 40);
  const p = geo.attributes.position; const nz = new Noise2D(seed);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + nz.noise(x * 0.05 + y * 0.03, z * 0.05) * 0.25; p.setX(i, x * k); p.setZ(i, z * k); }
  geo.computeVertexNormals();
  const tex = rockTex(theme.cliffDark).clone(); tex.needsUpdate = true; tex.repeat.set(10, 6);
  const m = new THREE.Mesh(geo, toonMat({ color: 0xffffff, map: tex, noCache: true, side: THREE.DoubleSide }));
  m.position.set(cx, 0, cz);
  return m;
}

// ---------------------------------------------------------------- geometry kits
function colorize(geo, hex) { const c = new THREE.Color(hex); const n = geo.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
function blob(r, detail = 1, seed = 1, squash = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail); const nz = new Noise2D(seed); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + nz.noise(x * 1.7 + y, z * 1.7 - y) * 0.18; p.setXYZ(i, x * k, y * k * squash, z * k); }
  g.computeVertexNormals(); return g;
}
const kits = new Map();
export function treeKit(kind) {
  if (kits.has(kind)) return kits.get(kind);
  let trunk, canopy;
  const tr = (h, r0, r1) => { const g = new THREE.CylinderGeometry(r1, r0, h, 7, 2); g.translate(0, h / 2, 0); return g; };
  switch (kind) {
    case 'pine': {
      trunk = tr(2.2, 0.32, 0.22);
      const parts = []; for (let i = 0; i < 4; i++) { const c = new THREE.ConeGeometry(2.3 - i * 0.48, 2.4, 8); c.translate(0, 2.2 + i * 1.45, 0); parts.push(c.toNonIndexed()); }
      canopy = mergeGeometries(parts); canopy.computeVertexNormals(); break;
    }
    case 'dead': {
      const b = [tr(4.2, 0.35, 0.16).toNonIndexed()];
      for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(0.06, 0.13, 1.8, 5); g.translate(0, 0.9, 0); g.rotateZ((i % 2 ? 1 : -1) * (0.6 + i * 0.12)); g.rotateY(i * 1.7); g.translate(0, 2.2 + i * 0.5, 0); b.push(g.toNonIndexed()); }
      trunk = mergeGeometries(b); canopy = null; break;
    }
    case 'dark': {
      trunk = tr(3.2, 0.38, 0.24);
      const parts = [blob(1.8, 1, 3, 0.8), blob(1.4, 1, 4, 0.9), blob(1.3, 1, 5, 0.9)].map((g) => (g.index ? g.toNonIndexed() : g));
      parts[0].translate(0, 4.4, 0); parts[1].translate(0.9, 3.6, 0.3); parts[2].translate(-0.8, 3.7, -0.4);
      canopy = mergeGeometries(parts); break;
    }
    case 'dry': {
      trunk = tr(2.6, 0.3, 0.2);
      const parts = [blob(1.4, 1, 7, 0.65), blob(1.0, 1, 8, 0.7)].map((g) => (g.index ? g.toNonIndexed() : g));
      parts[0].translate(0, 3.1, 0); parts[1].translate(0.8, 2.6, 0.2);
      canopy = mergeGeometries(parts); break;
    }
    default: { // round / blossom
      trunk = tr(2.4, 0.34, 0.24);
      const parts = [blob(1.6, 1, 1), blob(1.25, 1, 2), blob(1.2, 1, 9), blob(1.05, 1, 10)].map((g) => (g.index ? g.toNonIndexed() : g));
      parts[0].translate(0, 3.5, 0); parts[1].translate(1.0, 2.9, 0.4); parts[2].translate(-0.9, 3.0, -0.3); parts[3].translate(0.1, 2.8, -1.0);
      canopy = mergeGeometries(parts);
    }
  }
  const kit = { trunk, canopy };
  kits.set(kind, kit); return kit;
}
export function rockKit(i) {
  const k = 'rock' + i; if (kits.has(k)) return kits.get(k);
  const g = blob(1, i % 2, 20 + i, 0.7); g.translate(0, 0.35, 0);
  kits.set(k, g); return g;
}

// ---------------------------------------------------------------- scatter helpers
export class Scatter {
  constructor(group, theme) { this.group = group; this.theme = theme; this.trees = []; this.rocks = []; this.grass = []; this.flowers = []; }
  tree(x, y, z, s = 1, rot = 0, col = null) { this.trees.push({ x, y, z, s, rot, col }); }
  rock(x, y, z, s = 1, rot = 0, v = 0) { this.rocks.push({ x, y, z, s, rot, v }); }
  grassAt(x, y, z, s = 1) { this.grass.push({ x, y, z, s }); }
  flowerAt(x, y, z, s = 1) { this.flowers.push({ x, y, z, s }); }
  // o.tile > 0: split everything into square tiles (own instanced meshes) so far tiles can be hidden.
  // Returns [{ g, x0, x1, z0, z1, small }] (small = grass / flowers only).
  build(o = {}) {
    const th = this.theme;
    const kit = treeKit(th.tree), rt = rockTex(th.rock);
    const quadGeo = () => { const a = new THREE.PlaneGeometry(1, 1); a.translate(0, 0.5, 0); const b = a.clone(); b.rotateY(Math.PI / 2); const geo = mergeGeometries([a.toNonIndexed(), b.toNonIndexed()]); return geo; };
    const M = {
      trunk: toonMat({ color: 0xffffff, map: barkTex(th.trunk) }), canopy: kit.canopy ? toonMat({ color: 0xffffff, noCache: true }) : null, rock: toonMat({ color: 0xffffff, map: rt }),
      quad: quadGeo(), grass: new THREE.MeshLambertMaterial({ map: grassTuft(th.grass), alphaTest: 0.5, side: THREE.DoubleSide, color: 0xffffff }),
      flower: new THREE.MeshLambertMaterial({ map: flowerTex(th.flowers), alphaTest: 0.5, side: THREE.DoubleSide }),
    };
    if (!o.tile) { this._buildSet(this.group, this.trees, this.rocks, this.grass, this.flowers, kit, M); return []; }
    const T = o.tile, tiles = new Map();
    const get = (x, z) => { const i = Math.floor(x / T), j = Math.floor(z / T), k = i + ',' + j; let t = tiles.get(k); if (!t) { t = { trees: [], rocks: [], grass: [], flowers: [], x0: i * T, x1: (i + 1) * T, z0: j * T, z1: (j + 1) * T }; tiles.set(k, t); } return t; };
    for (const t of this.trees) get(t.x, t.z).trees.push(t);
    for (const r of this.rocks) get(r.x, r.z).rocks.push(r);
    for (const q of this.grass) get(q.x, q.z).grass.push(q);
    for (const f of this.flowers) get(f.x, f.z).flowers.push(f);
    const out = [];
    for (const t of tiles.values()) {
      const box = { x0: t.x0 - 6, x1: t.x1 + 6, z0: t.z0 - 6, z1: t.z1 + 6 };
      const cull = (g) => g.traverse((m) => { if (m.isInstancedMesh) { m.computeBoundingSphere(); m.frustumCulled = true; } }); // per-tile culling (also in the shadow pass)
      if (t.trees.length || t.rocks.length) { const g = new THREE.Group(); this._buildSet(g, t.trees, t.rocks, [], [], kit, M); cull(g); this.group.add(g); out.push({ g, ...box }); }
      if (t.grass.length || t.flowers.length) { const g = new THREE.Group(); this._buildSet(g, [], [], t.grass, t.flowers, kit, M); cull(g); this.group.add(g); out.push({ g, ...box, small: true }); }
    }
    return out;
  }
  _buildSet(g, trees, rocks, grass, flowers, kit, M) {
    const th = this.theme, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    if (trees.length) {
      const tm = new THREE.InstancedMesh(kit.trunk, M.trunk, trees.length);
      let cm = null;
      if (kit.canopy) cm = new THREE.InstancedMesh(kit.canopy, M.canopy, trees.length);
      const c = new THREE.Color();
      trees.forEach((t, i) => {
        e.set(0, t.rot, 0); q.setFromEuler(e); sc.setScalar(t.s); v.set(t.x, t.y - 0.1, t.z); m4.compose(v, q, sc);
        tm.setMatrixAt(i, m4); if (cm) { cm.setMatrixAt(i, m4); c.set(t.col || th.leaves[Math.abs((t.x * 7 + t.z * 13) | 0) % th.leaves.length]); cm.setColorAt(i, c); }
      });
      tm.castShadow = true; tm.receiveShadow = true; g.add(tm); g.add(addOutline(tm, 0.05));
      if (cm) { cm.castShadow = true; cm.receiveShadow = true; g.add(cm); g.add(addOutline(cm, 0.06)); }
    }
    if (rocks.length) {
      for (let vi = 0; vi < 2; vi++) {
        const list = rocks.filter((r) => r.v % 2 === vi); if (!list.length) continue;
        const rm = new THREE.InstancedMesh(rockKit(vi), M.rock, list.length);
        list.forEach((r, i) => { e.set(0, r.rot, 0); q.setFromEuler(e); sc.set(r.s, r.s * 0.85, r.s); v.set(r.x, r.y - 0.15 * r.s, r.z); m4.compose(v, q, sc); rm.setMatrixAt(i, m4); });
        rm.castShadow = true; rm.receiveShadow = true; g.add(rm); g.add(addOutline(rm, 0.05));
      }
    }
    if (grass.length) {
      const gm = new THREE.InstancedMesh(M.quad, M.grass, grass.length);
      grass.forEach((t, i) => { e.set(0, ((t.x * 2.399 + t.z * 1.31) % 6.28), 0); q.setFromEuler(e); sc.set(t.s * 0.9, t.s * 0.75, t.s * 0.9); v.set(t.x, t.y - 0.05, t.z); m4.compose(v, q, sc); gm.setMatrixAt(i, m4); });
      gm.receiveShadow = true; g.add(gm);
    }
    if (flowers.length) {
      const fm = new THREE.InstancedMesh(M.quad, M.flower, flowers.length);
      flowers.forEach((t, i) => { e.set(0, ((t.x * 1.7 + t.z * 0.9) % 6.28), 0); q.setFromEuler(e); sc.set(t.s * 0.7, t.s * 0.6, t.s * 0.7); v.set(t.x, t.y - 0.05, t.z); m4.compose(v, q, sc); fm.setMatrixAt(i, m4); });
      g.add(fm);
    }
  }
}
void mixHex; void colorize;
