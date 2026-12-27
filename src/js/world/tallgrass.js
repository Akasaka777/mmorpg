// Tall grass (v0.11): patches of waist- to chest-high blades out on the plains of 牙鳴りの草原, where the wolves lie in wait.
// A patch is a rough disc with a ragged edge (density at(x, z), 0..1). It is drawn as clumps of blades with a few ears among
// them, richer close to the player and lighter far away; all of it leans with the same wind, and parts around whoever walks in it.
import * as THREE from 'three';
import { RNG, Noise2D, clamp, smoothstep } from '../core/util.js';
import { toonMat } from '../render/toon.js';
import { windU } from './flora.js';

const PUSH = 5; // how many walkers part the grass (the player and the nearest monsters)

// n blades (and `ears` stalks with a seed head) standing within `spread` of the origin
function clump(seed, o) {
  const rng = new RNG(seed), pos = [], col = [];
  const put = (x, y, z, k, w = 0) => { pos.push(x, y, z); col.push(k * (1 + w * 0.5), k * (1 - w * 0.02), k * (0.95 + w * 0.75)); }; // w: from green towards straw (1.6 = a ripe ear)
  const strip = (pts, sx, sz) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], q = (p, s) => put(p[0] + sx * p[3] * s, p[1], p[2] + sz * p[3] * s, p[4], p[5] || 0); q(a, -1); q(a, 1); q(b, 1); if (b[3] > 0) { q(a, -1); q(b, 1); q(b, -1); } } };
  const root = () => { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * o.spread; return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < o.n; i++) {
    const [x, z] = root(), h = o.h * rng.range(0.62, 1.05), w = o.w * rng.range(0.8, 1.25), d = rng.range(0, 6.283), l = h * o.lean * rng.range(0.3, 1.25), tn = rng.range(0.9, 1.1), T = o.lite ? [0, 0.6, 1] : [0, 0.35, 0.68, 0.88, 1];
    strip(T.map((t) => [x + Math.cos(d) * l * t * t, h * t * (1 - 0.16 * t * t), z + Math.sin(d) * l * t * t, w * (t < 0.99 ? 1 - 0.55 * t * t : 0), (0.46 + 0.62 * t) * tn, t * t * 0.28]), -Math.sin(d + 0.4), Math.cos(d + 0.4));
  }
  for (let i = 0; i < (o.ears || 0); i++) { // a thin stalk with a nodding seed head
    const [x, z] = root(), h = o.h * rng.range(1.0, 1.25), d = rng.range(0, 6.283), l = h * 0.2, P = (t) => [x + Math.cos(d) * l * t * t, h * t * (1 - 0.06 * t * t), z + Math.sin(d) * l * t * t];
    for (const e of [0, 1.57]) { const sx = -Math.sin(d + e), sz = Math.cos(d + e); strip([0, 0.45, 0.8].map((t) => [...P(t), 0.006, 0.66 + 0.3 * t, 0.5 + t * 0.4]), sx, sz); strip([[0.8, 0.005], [0.85, 0.015], [0.92, 0.016], [1, 0]].map(([t, w]) => [...P(t), w, 0.92 + (t - 0.8), 1.7]), sx, sz); }
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
// the wind bends every blade the same way (in the world, whatever way its clump is turned); walkers press it aside and down
function bladeMat(push) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonMat({}).gradientMap, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = windU; s.uniforms.uPush = push;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uWind; uniform vec4 uPush[${PUSH}];`).replace('#include <project_vertex>', `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition; vec3 ip = instanceMatrix[3].xyz; float hh = position.y / 1.45, h2 = hh * hh;
        float ph = uWind * 1.5 + ip.x * 0.16 + ip.z * 0.11, gust = 0.55 + 0.45 * sin(uWind * 0.55 - ip.x * 0.035 + ip.z * 0.018);
        mvPosition.xz += vec2(0.12 + 0.13 * sin(ph) + 0.05 * sin(ph * 2.7 + position.x * 6.0), 0.05 * cos(ph * 0.9)) * h2 * (0.45 + gust);
        for (int i = 0; i < ${PUSH}; i++) { vec2 dv = mvPosition.xz - uPush[i].xy; float d = length(dv), k = uPush[i].w * (1.0 - smoothstep(uPush[i].z * 0.45, uPush[i].z, d)) * hh; mvPosition.xz += dv / max(d, 0.05) * k * 0.55; mvPosition.y -= k * position.y * 0.62; }
      #endif
      mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
  }; m.customProgramCacheKey = () => 'tallgrass'; return m;
}

// patches: [{ c: [x, z], r, zone }]; build() makes the meshes once the ground, trees and rocks are in place
export class TallGrass {
  constructor(patches, seed) {
    this.patches = patches; this.seed = seed; this.nz = new Noise2D(seed + 91); this.grid = new Map(); this.CELL = 48;
    patches.forEach((p) => { const C = this.CELL, R = p.r * 1.25; for (let i = Math.floor((p.c[0] - R) / C); i <= Math.floor((p.c[0] + R) / C); i++) for (let j = Math.floor((p.c[1] - R) / C); j <= Math.floor((p.c[1] + R) / C); j++) { const k = i + ',' + j; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(p); } });
    this.push = { value: Array.from({ length: PUSH }, () => new THREE.Vector4(0, -1e4, 1, 0)) }; this.group = new THREE.Group(); this.group.name = 'tallgrass';
  }
  at(x, z) {
    const l = this.grid.get(Math.floor(x / this.CELL) + ',' + Math.floor(z / this.CELL)); if (!l) return 0; let v = 0;
    for (const p of l) { const d = Math.hypot(x - p.c[0], z - p.c[1]) / p.r; if (d < 1.25) v = Math.max(v, 1 - smoothstep(0.78, 1.0, d + this.nz.noise(x * 0.17, z * 0.17) * 0.26 + this.nz.noise(x * 0.6, z * 0.6) * 0.07)); }
    return v;
  }
  build({ H, free, colour, quality }) {
    const low = quality === 'low', step = low ? 1.25 : quality === 'mid' ? 0.95 : 0.78, rng = new RNG(this.seed + 17), mat = bladeMat(this.push), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), c2 = new THREE.Color('#9ccb62'), done = new Set();
    const near = clump(5, { n: low ? 10 : 15, ears: low ? 1 : 2, spread: step * 0.72, h: 1.42, w: 0.03, lean: 0.34 }), far = clump(9, { n: 7, spread: 0.75, h: 1.4, w: 0.07, lean: 0.3, lite: true });
    for (const p of this.patches) {
      const pts = []; const R = p.r * 1.2, n = Math.ceil(R / step);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const x = p.c[0] + (i + rng.range(-0.45, 0.45)) * step, z = p.c[1] + (j + rng.range(-0.45, 0.45)) * step, k = Math.floor(x / step) + ',' + Math.floor(z / step), a = this.at(x, z), r1 = rng.next(), r2 = rng.next(), r3 = rng.next();
        if (a < 0.12 || done.has(k) || !free(x, z)) continue; done.add(k); pts.push([x, z, (0.62 + 0.38 * a) * (0.84 + r1 * 0.32), r2 * 6.283, r3]);
      }
      if (!pts.length) { p.near = p.far = null; continue; }
      const mk = (geo, l) => { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((t, i) => { e.set(0, t[3], 0); q.setFromEuler(e); v.set(t[0], H(t[0], t[1]) - 0.04, t[1]); s.set(1, t[2], 1); m4.compose(v, q, s); m.setMatrixAt(i, m4); colour(t[0], t[1], c); c.lerp(c2, 0.35 + 0.35 * clamp(this.nz.noise(t[0] * 0.08, t[1] * 0.08) + 0.5, 0, 1)).multiplyScalar(0.92 + t[4] * 0.16); m.setColorAt(i, c); }); m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere.radius += 2; this.group.add(m); m.visible = false; return m; };
      p.near = mk(near, pts); p.far = mk(far, pts.filter((t, i) => i % 2 === 0)); p.n = pts.length;
    }
    this.nearD = low ? 34 : quality === 'mid' ? 52 : 70; this.farD = low ? 170 : quality === 'mid' ? 240 : 320; return this.group;
  }
  // walkers: actors that part the grass (the first PUSH of them)
  update(x, z, walkers) {
    for (const p of this.patches) if (p.near) { const d = Math.hypot(x - p.c[0], z - p.c[1]) - p.r, on = d < this.nearD; p.near.visible = on; p.far.visible = !on && d < this.farD; }
    for (let i = 0; i < PUSH; i++) { const w = walkers[i], u = this.push.value[i]; if (w) u.set(w.x, w.z, w.radius + 0.75, w.lurking ? 0.35 : 1); else u.w = 0; }
  }
  // a random place in the grass within r of c where a beast can lie (null: none found)
  spot(c, r, rnd = Math.random) { for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d; if (this.at(x, z) > 0.75) return [x, z]; } return null; }
  // on the map: darker, tufted green
  draw(g, t, tz, u) {
    for (const p of this.patches) {
      g.fillStyle = 'rgba(44,112,34,0.74)'; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, r = p.r * (0.94 - this.nz.noise(p.c[0] * 0.17 + Math.cos(a) * 1.6, p.c[1] * 0.17 + Math.sin(a) * 1.6) * 0.24); g[i ? 'lineTo' : 'moveTo'](t(p.c[0] + Math.cos(a) * r), tz(p.c[1] + Math.sin(a) * r)); } g.closePath(); g.fill();
      g.strokeStyle = 'rgba(196,222,112,0.85)'; g.lineWidth = 1.3; const s = u(p.r) * 0.2; for (let i = 0; i < 6; i++) { const a = i * 2.4, r = Math.sqrt(i / 6) * 0.72 * p.r, x = t(p.c[0] + Math.cos(a) * r), z = tz(p.c[1] + Math.sin(a) * r); g.beginPath(); g.moveTo(x - s * 0.7, z - s); g.lineTo(x, z + s * 0.5); g.lineTo(x + s * 0.7, z - s); g.stroke(); }
    }
  }
}
