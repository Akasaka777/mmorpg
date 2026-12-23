// Medieval town architecture, landmarks (spire, gates) and props. Built from simple solids + procedural textures,
// then batched per material so a whole town costs only a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, addOutline } from '../render/toon.js';
import * as T from '../render/textures.js';
import { batchPieces } from './batch.js';
import { RNG, shadeOf, lightOf, mixHex } from '../core/util.js';

// box with UVs scaled to world size (1 texture tile = `tile` metres)
// (a town has thousands of them: the points of one unit box are scaled instead of building each box anew)
const UNIT = new THREE.BoxGeometry(1, 1, 1), UP = UNIT.attributes.position.array, UN = UNIT.attributes.normal.array, UU = UNIT.attributes.uv.array, UI = UNIT.index.array;
export function box(w, h, d, tile = 4) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(72), uv = new Float32Array(48);
  for (let i = 0; i < 72; i += 3) { P[i] = UP[i] * w; P[i + 1] = UP[i + 1] * h; P[i + 2] = UP[i + 2] * d; }
  for (let i = 0; i < 24; i++) { const f = i >> 2; uv[i * 2] = UU[i * 2] * (f < 2 ? d : w) / tile; uv[i * 2 + 1] = UU[i * 2 + 1] * (f === 2 || f === 3 ? d : h) / tile; }
  g.setIndex(new THREE.BufferAttribute(UI, 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(UN.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export function cyl(r0, r1, h, seg = 12, tile = 4) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.PI * 2 * Math.max(r0, r1)) / tile, uv.getY(i) * h / tile);
  return g;
}
// gable roof built from two closed slabs (so inverted-hull outlines stay clean); ridge along z
export function gableRoof(w, d, h, over = 0.5, tile = 2.5) {
  const half = w / 2 + over;
  const ang = Math.atan2(h, w / 2);
  const slope = half / Math.cos(ang);
  const th = 0.28;
  const parts = [];
  for (const s of [-1, 1]) {
    const g = box(slope, th, d + over * 2, tile);
    g.translate(-s * slope / 2, th / 2, 0); // hinge at ridge
    g.rotateZ(s * ang);
    g.translate(0, h + 0.02, 0);
    parts.push(g.toNonIndexed());
  }
  const roof = mergeGeometries(parts);
  const gable = new THREE.BufferGeometry();
  const gv = [-w / 2, 0, -d / 2, w / 2, 0, -d / 2, 0, h, -d / 2, w / 2, 0, d / 2, -w / 2, 0, d / 2, 0, h, d / 2];
  gable.setAttribute('position', new THREE.Float32BufferAttribute(gv, 3));
  gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 4, 0, w / 8, h / 4, 0, 0, w / 4, 0, w / 8, h / 4], 2));
  gable.setIndex([0, 2, 1, 3, 5, 4]); gable.computeVertexNormals();
  return { roof, gable };
}

// v2.11: the cheap outside details of a building style, on a box building (walls from y = base to base + H, front = +z, a gable
// roof of height rh over the width d with overhang `over`): log ends under the eaves (adobe), icicles (log), lacquered corner
// posts (lacquer), iron corner straps (basalt), and a light beside the door (a blue lantern, a paper lantern, an ember basket)
const trimMats = new Map();
function tm(key, fn) { if (!trimMats.has(key)) trimMats.set(key, fn()); return trimMats.get(key); }
export function styleTrim(B, g, st, o) {
  const { w, d, H, base, rh, over, doorX = 0, doorW = 1.4, seed = 0, light = true, skip = 0, flames, cheap = false } = o, ex = st.extras || [], top = base + H;
  const P = (geo, m, px, py, pz, r = 0, op = {}) => B.piece(g, geo, m, px, py, pz, r, op);
  const hs = (i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
  if (ex.includes('vigas')) { // log ends of the roof beams poke out under the eaves, front and back
    const m = tm('viga', () => toonMat({ map: T.barkTex('#7a5236') })), n = Math.max(3, Math.round(w / (cheap ? 2.2 : 1.5)));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * (w / n); if (s > 0 && skip && Math.abs(u - doorX) < skip) continue; P(cheap ? box(0.24, 0.24, 0.7, 1) : cyl(0.13, 0.13, 0.7, 7, 1), m, u, top - 0.32, s * (d / 2 + 0.22), 0, cheap ? { outline: false, shadow: false } : { rx: Math.PI / 2, ot: 0.02 }); }
  }
  if (ex.includes('icicles')) { // icicles hang from the eaves
    const m = tm('ice', () => toonMat({ color: 0xdff2ff, emissive: 0x4a6a8a, emissiveIntensity: 0.25 })), u = over - 0.12, ey = top + 0.02 - u * rh / (d / 2), n = Math.round(w / (cheap ? 1.3 : 0.8));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { if (hs(i + s * 50) < 0.3) continue; const len = 0.25 + hs(i * 3 + s) * 0.55; P(new THREE.ConeGeometry(0.07, len, 5), m, -w / 2 + (i + 0.5) * (w / n), ey - len / 2, s * (d / 2 + u), 0, { rx: Math.PI, outline: false, shadow: false }); }
  }
  if (ex.includes('posts')) { const m = tm('lac' + st.beam, () => toonMat({ color: st.beam })); for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(box(0.34, H + 0.1, 0.34, 1), m, sx * w / 2, base + H / 2, sz * d / 2, 0, { ot: 0.025 }); P(box(w + 0.2, 0.22, 0.12, 1), m, 0, top - 0.11, d / 2 + 0.04, 0, { ot: 0.02 }); }
  if (ex.includes('iron')) {
    const m = tm('strap', () => toonMat({ color: 0x2a2628 })), rv = tm('rivet', () => toonMat({ color: 0x6a5a50 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P(box(0.1, H, 0.5, 1), m, sx * (w / 2 + 0.03), base + H / 2, sz * (d / 2 - 0.22), 0, { ot: 0.015 }); P(box(0.5, H, 0.1, 1), m, sx * (w / 2 - 0.22), base + H / 2, sz * (d / 2 + 0.03), 0, { ot: 0.015 }); }
    for (const sz of [-1, 1]) { P(box(w + 0.08, 0.14, 0.08, 1), m, 0, base + Math.min(H - 0.3, 3.5), sz * (d / 2 + 0.04), 0, { ot: 0.012 }); if (!cheap) for (let i = 0; i < Math.round(w / 1.2); i++) P(new THREE.SphereGeometry(0.05, 5, 4), rv, -w / 2 + 0.6 + i * 1.2, base + Math.min(H - 0.3, 3.5), sz * (d / 2 + 0.09), 0, { outline: false, shadow: false }); }
  }
  if (!light) return;
  for (const s of [-1, 1]) {
    const lx = doorX + s * (doorW / 2 + 0.55), ly = base + 2.2, lz = d / 2 + 0.06, iron = tm('liron', () => toonMat({ color: 0x3a3440 }));
    if (ex.includes('lanterns')) { // blue lanterns on brackets: they show the way home through the mist
      P(box(0.06, 0.06, 0.42, 1), iron, lx, ly + 0.42, lz + 0.18, 0, { outline: false }); P(box(0.04, 0.2, 0.04, 1), iron, lx, ly + 0.3, lz + 0.36, 0, { outline: false });
      P(box(0.24, 0.32, 0.24, 1), tm('blue', () => toonMat({ color: 0xcfe0ff, emissive: 0x6a9aff, emissiveIntensity: 0.9 })), lx, ly, lz + 0.36, 0, { ot: 0.015 }); P(new THREE.ConeGeometry(0.2, 0.16, 4), iron, lx, ly + 0.24, lz + 0.36, Math.PI / 4, { outline: false });
    } else if (ex.includes('paper')) { // red paper lanterns under the eaves of the door
      P(box(0.05, 0.3, 0.05, 1), iron, lx, ly + 0.5, lz + 0.3, 0, { outline: false });
      const lm = tm('paperL', () => toonMat({ color: 0xf0603a, emissive: 0xd83a20, emissiveIntensity: 0.7 })), cap = tm('paperC', () => toonMat({ color: 0x2a2222 }));
      P(new THREE.SphereGeometry(0.24, 10, 8), lm, lx, ly + 0.12, lz + 0.3, 0, { ot: 0.015 }); for (const k of [-1, 1]) P(cyl(0.12, 0.12, 0.06, 8, 1), cap, lx, ly + 0.12 + k * 0.27, lz + 0.3, 0, { outline: false });
    } else if (ex.includes('braziers')) { // an iron basket of glowing coals on each side of the door
      P(box(0.06, 0.06, 0.4, 1), iron, lx, ly - 0.1, lz + 0.17, 0, { outline: false });
      P(cyl(0.14, 0.26, 0.26, 8, 1), iron, lx, ly, lz + 0.4, 0, { ot: 0.015 }); P(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 8), tm('coal', () => toonMat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1 })), lx, ly + 0.13, lz + 0.4, 0, { outline: false, shadow: false });
      // a flickering flame only where someone animates it (the walk-in halls); on the many town houses it stays batched
      if (flames) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 6), tm('flame', () => new THREE.MeshBasicMaterial({ color: 0xffb050 }))); f.position.set(lx, ly + 0.36, lz + 0.4); g.add(f); flames.push(f); }
      else P(new THREE.ConeGeometry(0.15, 0.42, 6), tm('flameT', () => toonMat({ color: 0xffb050, emissive: 0xff9a30, emissiveIntensity: 1 })), lx, ly + 0.36, lz + 0.4, 0, { outline: false, shadow: false });
    }
  }
}

// ---------------------------------------------------------------- v0.7: relief on the outside of the houses
const beamM = (c) => tm('beam' + c, () => toonMat({ map: T.woodPlanks(c) }));
// a turned solid (profile bottom to top as [radius, y]); the texture runs along the profile's own length
export const lathe = (pts, seg = 14, tile = 2) => {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), seg), uv = g.attributes.uv, R = Math.max(...pts.map((p) => p[0])), n = pts.length, ru = Math.max(1, Math.round((Math.PI * 2 * R) / tile)), len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, len[i % n] / tile); return g;
};
// a heater shield of half width w and half height h, facing +z (half: only its left part, for a divided field)
function heater(w, h, d, half) {
  const f = new THREE.Shape(); f.moveTo(half ? 0 : w, h * 0.86); if (!half) f.quadraticCurveTo(w * 0.5, h * 0.8, 0, h); else f.lineTo(0, h); f.quadraticCurveTo(-w * 0.5, h * 0.8, -w, h * 0.86); f.lineTo(-w, h * 0.1); f.bezierCurveTo(-w * 0.98, -h * 0.5, -w * 0.45, -h * 0.82, 0, -h); if (!half) f.bezierCurveTo(w * 0.45, -h * 0.82, w * 0.98, -h * 0.5, w, h * 0.1); f.closePath();
  const g = new THREE.ExtrudeGeometry(f, { depth: d, bevelEnabled: false, curveSegments: 7 }); g.translate(0, 0, -d / 2); return g;
}
// a body drawn as ellipses along a line in the y-z plane: secs = [[y, z, half width, half height], ...], closed at both ends
function bodyLoft(secs, seg = 12) {
  const n = secs.length, p = [], id = [], uv = [];
  for (let i = 0; i < n; i++) {
    const a = secs[Math.max(0, i - 1)], b = secs[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ty = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, [y, z, rx, ry] = secs[i];
    for (let k = 0; k <= seg; k++) { const q = k / seg * Math.PI * 2, u = Math.cos(q) * rx, v = Math.sin(q) * ry; p.push(u, y + v * tz, z - v * ty); uv.push(k / seg * 2, i / n * 2); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; id.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const e of [0, n - 1]) { const c = p.length / 3; p.push(0, secs[e][0], secs[e][1]); uv.push(0, 0); for (let k = 0; k < seg; k++) { const a = e * (seg + 1) + k; if (e) id.push(c, a, a + 1); else id.push(c, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
const bump = (v) => { const q = Math.sin(v * 43.17) * 43758.5453; return q - Math.floor(q); }; // a repeatable die that leaves the town's own rng alone
// a window in relief: the lit pane, a sill, a head, jambs, a pair of open shutters and, here and there, a box of flowers.
// (x, y, z) = middle of the pane, ry = the way it faces; o.cheap: only what is seen from the street
export function windowAt(B, g, st, winM, x, y, z, ry, o = {}) {
  const w = o.w || 1.1, h = o.h || 1.3, c = Math.cos(ry), s = Math.sin(ry), tr = beamM((st && st.trim) || '#5a3a28');
  const P = (geo, m, dx, dy, dz, r = 0, op = {}) => B.piece(g, geo, m, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, ry + r, op);
  P(new THREE.PlaneGeometry(w, h), winM, 0, 0, 0, 0, { outline: false, shadow: false });
  P(box(w + 0.34, 0.11, 0.24, 1), tr, 0, -h / 2 - 0.05, 0.1, 0, { ot: 0.018 }); P(box(w + 0.28, 0.11, 0.16, 1), tr, 0, h / 2 + 0.05, 0.06, 0, { ot: 0.018 });
  if (!o.cheap) for (const q of [-1, 1]) { P(box(0.09, h, 0.12, 1), tr, q * (w / 2 + 0.045), 0, 0.045, 0, { outline: false }); P(box(0.1, 0.16, 0.13, 1), tr, q * (w / 2 - 0.1), -h / 2 - 0.18, 0.05, 0, { outline: false, shadow: false }); }
  if (st && st.shut && o.shut !== false) { const col = st.shut[Math.floor(bump(o.house || 0) * st.shut.length) % st.shut.length], m = tm('shut' + col, () => toonMat({ map: T.shutterTex(col, st.shutKind) })); for (const q of [-1, 1]) P(new THREE.BoxGeometry(w * 0.5, h * 0.98, 0.05), m, q * (w * 0.75 + 0.07), 0, 0.07, q * -0.16, o.cheap ? { outline: false } : { ot: 0.014 }); }
  if (o.flowers) { const f = ((B.theme && B.theme.flowers) || ['#f4d35e', '#ffffff', '#e86a8a']).slice(0, 3), pm = tm('boxp' + f.join(), () => toonMat({ map: T.boxPlantTex(f), alphaTest: 0.45, side: THREE.DoubleSide })); P(box(w + 0.1, 0.2, 0.26, 1), tr, 0, -h / 2 - 0.04, 0.28, 0, { ot: 0.016 }); P(new THREE.PlaneGeometry(w + 0.2, 0.46), pm, 0, -h / 2 + 0.26, 0.31, 0, { outline: false, shadow: false }); P(new THREE.PlaneGeometry(w + 0.1, 0.4), pm, 0, -h / 2 + 0.2, 0.4, 0, { outline: false, shadow: false }); }
}
// what a door gets: a stoop, side posts and a small roof (a plain lintel where houses are built of earth or stone)
export function doorAt(B, g, st, roofM, stoneM, x, y, z, w, h, o = {}) {
  const P = (geo, m, dx, dy, dz, r = 0, op = {}) => B.piece(g, geo, m, x + dx, y + dy, z + dz, r, op), tr = beamM((st && st.trim) || '#5a3a28'), kind = (st && st.key) || 'timber', n = o.steps ?? 3;
  for (let i = 0; i < n; i++) { const top = (y * (n - i)) / (n + 0.0001); P(box(w + 0.5 + i * 0.34, Math.max(0.1, y / n), 0.3 + i * 0.24, 1.6), stoneM, 0, top - y - y / n / 2 + 0.002 * i, 0.15 + i * 0.12, 0, { ot: 0.018 }); }
  for (const q of [-1, 1]) P(box(0.13, h + 0.08, 0.14, 1), tr, q * (w / 2 + 0.06), h / 2, 0.05, 0, { ot: 0.018 });
  if (kind === 'adobe' || kind === 'basalt') { P(box(w + 0.7, 0.24, 0.3, 1), kind === 'basalt' ? stoneM : tr, 0, h + 0.14, 0.1, 0, { ot: 0.022 }); return; }
  P(box(w + 0.42, 0.16, 0.18, 1), tr, 0, h + 0.1, 0.07, 0, { ot: 0.018 });
  const D = o.cheap ? 0.62 : 0.86, rf = box(w + 0.8, 0.1, D + 0.12, 2); P(rf, roofM, 0, h + 0.46, D / 2, 0, { rx: 0.42, ot: 0.02 });
  for (const q of [-1, 1]) { P(box(0.09, 0.09, D * 0.86, 1), tr, q * (w / 2 + 0.16), h + 0.24, D * 0.42, 0, { outline: false }); if (!o.cheap) P(box(0.08, 0.08, D * 0.95, 1), tr, q * (w / 2 + 0.16), h - 0.06, D * 0.36, 0, { rx: -0.8, outline: false }); }
}
// the edges of a gable roof (ridge along x, house w x d, walls up to y = top): ridge tiles, barge boards, rafter ends, a finial
export function roofTrim(B, g, st, roofM, w, d, rh, top, over, o = {}) {
  const P = (geo, m, x, y, z, r = 0, op = {}) => B.piece(g, geo, m, x, y, z, r, op), tr = beamM((st && st.trim) || '#5a3a28'), ang = Math.atan2(rh, d / 2), half = d / 2 + over, sl = half / Math.cos(ang), snow = st && st.key === 'log', L = w + over * 2;
  const ridge = new THREE.CylinderGeometry(0.17, 0.17, L + 0.1, o.cheap ? 6 : 8, 1); { const uv = ridge.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * L / 2.5); } ridge.rotateZ(Math.PI / 2); P(ridge, roofM, 0, top + rh + 0.27, 0, 0, { ot: 0.03 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(box(0.09, 0.34, sl + 0.05, 1.2), snow ? roofM : tr, sx * (L / 2 + 0.03), top + rh + 0.06 - Math.sin(ang) * sl / 2, sz * Math.cos(ang) * sl / 2, 0, { rx: sz * ang, ot: 0.02 });
  if (st && !(st.extras || []).includes('vigas')) { const n = Math.max(3, Math.round(w / (o.cheap ? 1.9 : 1.05))), ey = top - over * Math.tan(ang) * 0.62; for (const sz of o.cheap ? [1] : [-1, 1]) for (let i = 0; i < n; i++) P(box(0.11, 0.16, over + 0.1, 1), tr, -w / 2 + (i + 0.5) * (w / n), ey, sz * (d / 2 + over * 0.42), 0, { rx: sz * ang * 0.8, outline: false, shadow: false }); }
  if (!o.cheap) for (const sx of [-1, 1]) P(new THREE.ConeGeometry(0.1, 0.5, 6), tr, sx * (L / 2 + 0.03), top + rh + 0.62, 0, 0, { ot: 0.016 });
}
// a chimney with a corbelled head and clay pots
export function chimneyAt(B, g, stoneM, x, y0, z, s, h, o = {}) {
  const P = (geo, m, dy, dx = 0, op = {}) => B.piece(g, geo, m, x + dx, y0 + dy, z, 0, op); P(box(s, h, s, 2), stoneM, h / 2); P(box(s + 0.24, 0.18, s + 0.24, 1.6), stoneM, h - 0.24, 0, { ot: 0.025 }); P(box(s + 0.1, 0.12, s + 0.1, 1.6), stoneM, h - 0.42, 0, { outline: false });
  const pot = tm('pot', () => toonMat({ color: 0xb5694a })), hole = tm('soot', () => toonMat({ color: 0x241a20 })); for (const q of o.cheap ? [0] : [-1, 1]) { P(lathe([[s * 0.17, 0], [s * 0.15, 0.3], [s * 0.21, 0.34], [s * 0.21, 0.42]], 8, 1), pot, h - 0.02, q * s * 0.24, { ot: 0.018 }); P(new THREE.CylinderGeometry(s * 0.17, s * 0.17, 0.02, 8), hole, h + 0.4, q * s * 0.24, { outline: false, shadow: false }); }
}
// a dormer on the front slope: a small gabled window house
export function dormerAt(B, g, st, wallM, roofM, winM, x, d, rh, top, o = {}) {
  const w = 1.5, z = d * 0.25, y = top + rh * (1 - z / (d / 2)), P = (geo, m, px, py, pz, r = 0, op = {}) => B.piece(g, geo, m, px, py, pz, r, op), L = 1.9; P(box(w, 1.7, L, 4.2), wallM, x, y + 0.55, z - L / 2 + 0.62, 0, { ot: 0.03 });
  const r = gableRoof(w, L + 0.2, 0.62, 0.22, 2.5); P(r.roof, roofM, x, y + 1.38, z - L / 2 + 0.62, 0, { ot: 0.03 }); P(r.gable, wallM, x, y + 1.4, z - L / 2 + 0.72, 0, { outline: false }); windowAt(B, g, st, winM, x, y + 0.72, z + 0.65, 0, { w: 0.8, h: 0.95, cheap: true, shut: false, ...o });
}
// a small round-headed attic window in each gable end
function atticAt(B, g, st, winM, w, rh, top, seed) { if (rh < 1.7) return; for (const sx of [-1, 1]) windowAt(B, g, st, winM, sx * (w / 2 + 0.03), top + rh * 0.36, 0, sx * Math.PI / 2, { w: 0.72, h: 0.86, shut: false, seed }); }

// ---------------- castle walls and towers
// a pointed roof: flared eaves, tiles that keep their size, a gilded finial and, if asked, a pennon
export function spireRoof(B, g, m, x, y, z, r, h, o = {}) {
  const P = (geo, mt, dx, dy, dz, ry = 0, op = {}) => B.piece(g, geo, mt, x + dx, y + dy, z + dz, ry, op), gold = tm('gold', () => toonMat({ color: 0xd9b24c })), pole = tm('liron', () => toonMat({ color: 0x3a3440 })), seg = o.seg || 16;
  P(lathe([[r * 0.8, 0.06], [r * 1.04, 0], [r * 1.05, 0.1], [r * 0.82, h * 0.16], [r * 0.55, h * 0.42], [r * 0.26, h * 0.73], [0.02, h]], seg, 2.4), m, 0, 0, 0, 0, { ot: o.ot || 0.055 });
  P(new THREE.CylinderGeometry(0.05, 0.09, 0.8, 6), pole, 0, h + 0.2, 0, 0, { ot: 0.02 }); P(new THREE.SphereGeometry(0.17, 10, 8), gold, 0, h + 0.28, 0, 0, { ot: 0.025 }); P(new THREE.ConeGeometry(0.07, 0.6, 6), gold, 0, h + 0.8, 0, 0, { ot: 0.02 });
  if (o.flag) { P(new THREE.CylinderGeometry(0.035, 0.045, 2.6, 6), pole, 0, h + 1.5, 0, 0, { ot: 0.018 }); const n = 6, p = [], uv = [], id = []; for (let i = 0; i <= n; i++) { const t = i / n, w = 0.5 * (1 - t * 0.55), yy = -t * 0.16 + Math.sin(t * 6) * 0.05, zz = Math.sin(t * 5.2) * 0.2 * t; p.push(0.05 + t * 2.0, yy + w, zz, 0.05 + t * 2.0, yy - w, zz); uv.push(t, 1, t, 0); if (i < n) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(id); q.computeVertexNormals(); P(q, tm('flag' + o.flag, () => toonMat({ color: o.flag, side: THREE.DoubleSide })), 0, h + 2.2, 0, bump(x + z * 3) * 1.2, { outline: false }); }
}
// a round tower: battered foot, string courses, arrow loops, a corbelled head under a pointed roof (ground at y0)
export function towerAt(B, g, stM, x, y0, z, r, h, roofM, o = {}) {
  const seg = o.seg || 16, pale = o.pale || stM, dark = tm('loop', () => toonMat({ color: 0x1c1826 })), P = (geo, mt, dx, dy, dz, ry = 0, op = {}) => B.piece(g, geo, mt, x + dx, y0 + dy, z + dz, ry, op), out = r * 0.12 + 0.12;
  P(lathe([[r * 1.13, -2], [r * 1.13, 0.5], [r, 2.0], [r, h - 1.5], [r + out, h - 0.85], [r + out, h]], seg, 3), stM, 0, 0, 0, 0, { ot: o.ot || 0.055 });
  for (const yy of o.bands || [h * 0.42, h * 0.72]) P(lathe([[r, yy], [r + 0.13, yy + 0.05], [r + 0.13, yy + 0.25], [r, yy + 0.32]], seg, 3), pale, 0, 0, 0, 0, { ot: 0.025 });
  const nc = Math.round(r * 4.4); for (let i = 0; i < nc; i++) { const a = i / nc * Math.PI * 2; P(box(0.3, 0.62, out + 0.24, 1.6), pale, Math.sin(a) * (r + out * 0.4), h - 1.2, Math.cos(a) * (r + out * 0.4), a, { outline: false }); }
  for (const [k, yy] of [h * 0.24, h * 0.56, h * 0.56].entries()) for (let i = 0; i < 3; i++) { const a = (i / 3 + k * 0.17) * Math.PI * 2 + (o.turn || 0); P(box(0.52, 1.35, 0.12, 1.6), pale, Math.sin(a) * (r + 0.02), yy, Math.cos(a) * (r + 0.02), a, { ot: 0.018 }); P(box(0.14, 1.0, 0.14, 1), dark, Math.sin(a) * (r + 0.03), yy, Math.cos(a) * (r + 0.03), a, { outline: false, shadow: false }); P(box(0.36, 0.12, 0.14, 1), dark, Math.sin(a) * (r + 0.03), yy + 0.12, Math.cos(a) * (r + 0.03), a, { outline: false, shadow: false }); }
  if (roofM) spireRoof(B, g, roofM, x, y0 + h, z, r + out + 0.35, o.roofH || r * 1.55, { seg, flag: o.flag, ot: o.ot });
}
// one length of curtain wall along x (ground at y = 0): sloping foot, buttress, corbelled parapet, capped merlons, arrow loops
export function wallSeg(B, g, stM, len, H, TH, o = {}) {
  const pale = o.pale || stM, dark = tm('loop', () => toonMat({ color: 0x1c1826 })), x0 = o.x || 0, y0 = o.y || 0, z0 = o.z || 0, rot = o.rot || 0, c = Math.cos(rot), s = Math.sin(rot);
  const P = (geo, mt, dx, dy, dz, op = {}) => B.piece(g, geo, mt, x0 + dx * c + dz * s, y0 + dy, z0 - dx * s + dz * c, rot, op), sides = o.sides || [-1, 1];
  P(box(len, H + 2, TH, 3), stM, 0, H / 2 - 1, 0, { ot: 0.055 }); P(box(len + 0.04, 2.7, TH + 0.5, 3), stM, 0, -0.65, 0, { ot: 0.03 }); P(box(len, 0.22, TH + 0.62, 2), pale, 0, 0.72, 0, { outline: false });
  P(box(len + 0.02, 0.3, TH + 0.7, 2), pale, 0, H - 0.2, 0, { ot: 0.03 }); const nk = Math.max(2, Math.round(len / 1.3)); for (const sz of sides) for (let i = 0; i < nk; i++) P(box(0.28, 0.42, 0.4, 1.2), pale, -len / 2 + (i + 0.5) * (len / nk), H - 0.55, sz * (TH / 2 + 0.12), { outline: false });
  const pitch = 2.6, n = Math.max(1, Math.round(len / pitch)), st = len / n; for (const sz of sides) { P(box(len, 0.5, 0.45, 2), stM, 0, H + 0.2, sz * (TH / 2 + 0.1), { outline: false }); for (let i = 0; i < n; i++) { const mx = -len / 2 + (i + 0.5) * st; P(box(st * 0.55, 1.2, 0.5, 2), stM, mx, H + 0.75, sz * (TH / 2 + 0.1), { ot: 0.026 }); P(box(st * 0.55 + 0.16, 0.16, 0.68, 1.6), pale, mx, H + 1.42, sz * (TH / 2 + 0.1), { ot: 0.022 }); if (i % 2 === 0) P(box(0.13, 0.62, 0.54, 1), dark, mx, H + 0.86, sz * (TH / 2 + 0.1), { outline: false, shadow: false }); } }
  if (o.buttress !== false) for (const sz of sides) { P(box(1.0, H - 1.6, 0.6, 2), stM, 0, (H - 1.6) / 2, sz * (TH / 2 + 0.28), { ot: 0.03 }); P(box(1.14, 0.2, 0.95, 1.6), pale, 0, H - 1.5, sz * (TH / 2 + 0.22), { rx: sz * 0.5, ot: 0.02 }); for (const q of [-1, 1]) { P(box(0.42, 1.25, 0.1, 1.4), pale, q * len * 0.27, H * 0.52, sz * (TH / 2 + 0.01), { outline: false }); P(box(0.13, 0.95, 0.12, 1), dark, q * len * 0.27, H * 0.52, sz * (TH / 2 + 0.02), { outline: false, shadow: false }); } }
}
// the filling of a gateway: a stone arch, a drawn-up portcullis and a shield over it. half = half width, spring..top = heights
export function gateArch(B, g, stM, x, z, half, spring, top, depth, o = {}) {
  const pale = o.pale || stM, iron = tm('port', () => toonMat({ color: 0x3e3a48 })), gold = tm('gold', () => toonMat({ color: 0xd9b24c })), P = (geo, mt, dx, dy, dz, op = {}) => B.piece(g, geo, mt, x + dx, dy, z + dz, 0, op), rise = top - spring - 0.35;
  const sh = new THREE.Shape(); sh.moveTo(-half - 0.8, spring); sh.lineTo(-half, spring); for (let i = 1; i < 18; i++) { const a = Math.PI - i / 18 * Math.PI; sh.lineTo(Math.cos(a) * half, spring + Math.sin(a) * rise); } sh.lineTo(half, spring); sh.lineTo(half + 0.8, spring); sh.lineTo(half + 0.8, top + 0.2); sh.lineTo(-half - 0.8, top + 0.2); sh.closePath();
  const q = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); q.translate(0, 0, -depth / 2); { const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3); } P(q, stM, 0, 0, 0, { ot: 0.03 });
  for (const sz of [-1, 1]) for (let i = 0; i < 13; i++) { const a = Math.PI * (i + 0.5) / 13, ax = -Math.cos(a) * (half + 0.12), ay = spring + Math.sin(a) * (rise + 0.12), key = i === 6; P(box(0.5, key ? 0.95 : 0.62, 0.24, 1.6), pale, ax, ay, sz * (depth / 2 + 0.06), { rz: Math.atan2(Math.cos(a) * rise, Math.sin(a) * half), ot: 0.018 }); }
  const nb = Math.round(half * 1.6); for (let i = -nb; i <= nb; i++) { const bx = i * half / (nb + 0.5), yb = spring + rise * 0.42; P(box(0.12, top - yb, 0.12, 1), iron, bx, (top + yb) / 2, 0, { outline: false }); P(new THREE.ConeGeometry(0.1, 0.34, 4), iron, bx, yb - 0.16, 0, { rx: Math.PI, outline: false }); } for (const yy of [spring + rise * 0.55, spring + rise * 0.85]) P(box(half * 2, 0.1, 0.16, 1), iron, 0, yy, 0, { outline: false });
  if (o.crest) for (const sz of [-1, 1]) { // a shield with a sun, its face away from the wall
    const at = (geo, m, y, d, op) => { if (sz < 0) geo.rotateY(Math.PI); P(geo, m, 0, o.crest + y, sz * (depth / 2 + d), op); }, blue = tm('crest', () => toonMat({ color: 0x2f4a8a })), pale2 = tm('crestw', () => toonMat({ color: 0xe8e2d0 }));
    at(heater(0.98, 1.24, 0.16), gold, 0, 0.42, { ot: 0.03 }); at(heater(0.82, 1.06, 0.1), blue, 0.02, 0.53, { outline: false }); const half = heater(0.82, 1.06, 0.02, true); at(half, pale2, 0.02, 0.6, { outline: false });
    at(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 18).rotateX(Math.PI / 2), gold, 0.18, 0.65, { ot: 0.014 }); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, c = new THREE.ConeGeometry(0.075, 0.26, 4); c.translate(0, 0.42, 0); c.rotateZ(a); at(c, gold, 0.18, 0.62, { outline: false }); }
  }
}
// a banner on a pole with cords, hanging against a wall
export function bannerAt(B, g, m, x, y, z, w, h, ry = 0) { const iron = tm('liron', () => toonMat({ color: 0x3a3440 })), gold = tm('gold', () => toonMat({ color: 0xd9b24c })), c = Math.cos(ry), s = Math.sin(ry); B.piece(g, new THREE.PlaneGeometry(w, h, 1, 1), m, x, y, z, ry, { outline: false }); B.piece(g, new THREE.CylinderGeometry(0.05, 0.05, w + 0.4, 7).rotateZ(Math.PI / 2), iron, x, y + h / 2 + 0.02, z, ry, { ot: 0.016 }); for (const q of [-1, 1]) B.piece(g, new THREE.SphereGeometry(0.1, 8, 6), gold, x + q * (w / 2 + 0.22) * c, y + h / 2 + 0.02, z - q * (w / 2 + 0.22) * s, 0, { ot: 0.014 }); }

export class Builder {
  constructor(theme, rng) { this.theme = theme; this.rng = rng || new RNG(1); this.root = new THREE.Group(); this.items = []; this.colliders = []; this.lights = []; this.anims = []; }
  // add a mesh piece (geometry in local coords of the building) with material key
  piece(group, geo, mat, x = 0, y = 0, z = 0, ry = 0, opts = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; if (opts.rx) m.rotation.x = opts.rx; if (opts.rz) m.rotation.z = opts.rz;
    m.castShadow = opts.shadow !== false; m.receiveShadow = true; m.userData.outline = opts.outline !== false; m.userData.ot = opts.ot || 0.045;
    group.add(m); return m;
  }
  place(group, x, y, z, ry = 0) { group.position.set(x, y, z); group.rotation.y = ry; this.root.add(group); return group; }
  collideBox(x, z, hx, hz, ry, opts) { this.colliders.push({ t: 'b', x, z, hx, hz, a: -ry, opts }); }
  collideCircle(x, z, r, camH = 0, ly) { this.colliders.push({ t: 'c', x, z, r, h: camH, ly }); }

  house(x, y, z, ry, o = {}) {
    const th = this.theme, st = th.style; const g = new THREE.Group();
    const w = o.w || 7, d = o.d || 6, h = o.h || 4.2, floors = o.floors || 1;
    const H = h * floors;
    const { wallM, roofM, winM, roofK } = this.facade(o, x, z);
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    this.piece(g, box(w + 0.3, 1.0, d + 0.3, 3), stoneM, 0, 0.5, 0); this.piece(g, box(w + 0.46, 0.13, d + 0.46, 2), stoneM, 0, 1.0, 0, 0, { ot: 0.025 }); // (a weathered lip on the footing)
    this.piece(g, box(w, H, d, 4.2), wallM, 0, 1 + H / 2 - 0.02, 0);
    const rh = (o.roofH || w * 0.42) * roofK, top = 1 + H, hs = x * 7.3 + z * 13.1, fl = !!st && ((st.extras || []).includes('flowers') || st.key === 'lacquer');
    const { roof, gable } = gableRoof(d, w, rh, 0.6);
    this.piece(g, roof, roofM, 0, top, 0, Math.PI / 2, { ot: 0.06 });
    this.piece(g, gable, wallM, 0, top, 0, Math.PI / 2, { outline: false });
    const doorM = toonMat({ map: T.doorTex(), noCache: false });
    this.piece(g, new THREE.PlaneGeometry(1.5, 2.3), doorM, o.doorX || 0, 1 + 1.15, d / 2 + 0.03, 0, { outline: false, shadow: false }); doorAt(this, g, st, roofM, stoneM, o.doorX || 0, 1, d / 2, 1.5, 2.3);
    for (let f = 0; f < floors; f++) for (const wx of [-w * 0.3, w * 0.3]) { if (f === 0 && Math.abs(wx - (o.doorX || 0)) < 1.3) continue; windowAt(this, g, st, winM, wx, 1 + f * h + 2.2, d / 2 + 0.03, 0, { house: hs, flowers: fl && bump(hs + f * 3 + wx) < 0.6 }); }
    for (let f = 0; f < floors; f++) for (const s of [-1, 1]) windowAt(this, g, st, winM, s * (w / 2 + 0.03), 1 + f * h + 2.2, 0, s * Math.PI / 2, { house: hs, flowers: fl && bump(hs + f * 5 + s) < 0.35 });
    if (floors > 1 && st) { const bm = beamM(st.trim), n = Math.round(w / 0.75); for (const sz of [-1, 1]) { this.piece(g, box(w + 0.14, 0.2, 0.14, 1), bm, 0, 1 + h, sz * (d / 2 + 0.05), 0, { ot: 0.02 }); for (let k = 0; k < n; k++) this.piece(g, box(0.17, 0.17, 0.26, 1), bm, -w / 2 + (k + 0.5) * (w / n), 1 + h - 0.17, sz * (d / 2 + 0.08), 0, { outline: false, shadow: false }); } for (const sx of [-1, 1]) this.piece(g, box(0.14, 0.2, d + 0.14, 1), bm, sx * (w / 2 + 0.05), 1 + h, 0, 0, { ot: 0.02 }); } // the floor beam and its joist ends
    roofTrim(this, g, st, roofM, w, d, rh, top, 0.6); atticAt(this, g, st, winM, w, rh, top, hs);
    if (o.chimney !== false) chimneyAt(this, g, stoneM, w * 0.25, top, -d * 0.2, 0.9, rh + 0.9);
    if (st) styleTrim(this, g, st, { w, d, H, base: 1, rh, over: 0.6, doorX: o.doorX || 0, doorW: 1.5, seed: x * 7 + z * 13 });
    this.place(g, x, y, z, ry);
    this.collideBox(x, z, (w + 0.4) / 2, (d + 0.4) / 2, ry, { h: 1 + H + rh + 5 }); // from y = -5 (the default) up to the ridge
    return g;
  }
  // v2.11: walls, roof and windows of a town house in the floor's building style (world/styles.js); without a style
  // (dungeons, older callers) the timber-framed plaster and clay tiles of before. The wall colour is picked from the
  // position (not the shared rng), so the layout of a town does not change with its style.
  facade(o, x, z) {
    const th = this.theme, st = th.style, k = Math.abs(Math.round(x * 7 + z * 13));
    if (!st) { const roofCol = o.roof || th.roofs[this.rng.int(0, th.roofs.length - 1)]; return { wallM: toonMat({ map: T.plasterTimber(o.wall || th.wall, th.beam) }), roofM: toonMat({ map: T.roofTiles(roofCol) }), winM: toonMat({ map: T.windowTex(), emissive: 0x2a1a00 }), roofK: 1 }; }
    const wall = o.wall || st.walls[k % st.walls.length], roofCol = o.roof || st.roofs[this.rng.int(0, st.roofs.length - 1)];
    return { wallM: toonMat({ map: st.wallTex(wall, st) }), roofM: toonMat({ map: st.roofTex(roofCol, st) }), winM: toonMat({ map: T.windowTex(), emissive: st.winGlow }), roofK: st.roofK };
  }
  sign(group, text, icon, color, x, y, z, ry = 0) {
    const tex = T.signTex(text, icon, color);
    const m = toonMat({ map: tex, noCache: true });
    const s = this.piece(group, new THREE.BoxGeometry(2.6, 0.98, 0.12), [m, m, m, m, m, m].map((mm, i) => (i === 4 || i === 5 ? mm : toonMat({ color: 0x3a2a22 }))), x, y, z, ry, { ot: 0.03 });
    return s;
  }
  // local -> world helper for rotated buildings
  lw(x, z, ry, dx, dz) { const c = Math.cos(ry), s = Math.sin(ry); return [x + dx * c + dz * s, z - dx * s + dz * c]; }
  chapel(x, y, z, ry) {
    const th = this.theme, g = new THREE.Group(), wallM = toonMat({ map: T.stoneBlocks(lightOf(th.stone, 0.08), 'chapel') }), pale = toonMat({ map: T.stoneBlocks(lightOf(th.stone, 0.2), 'chapelT') }), roofM = toonMat({ map: T.roofTiles('#4a5a8a') }), goldM = toonMat({ color: 0xd9b24c }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    P(box(8.5, 0.7, 12.5, 3), pale, 0, 0.35, 0, 0, { ot: 0.03 }); P(box(8, 6, 12, 4), wallM, 0, 3, 0); P(box(8.24, 0.24, 12.24, 2), pale, 0, 5.9, 0, 0, { ot: 0.025 }); P(box(8.14, 0.16, 12.14, 2), pale, 0, 1.7, 0, 0, { outline: false });
    const r = gableRoof(8, 12, 3.6, 0.5); P(r.roof, roofM, 0, 6, 0, 0, { ot: 0.06 }); P(r.gable, wallM, 0, 6, 0, 0, { outline: false });
    P(new THREE.CylinderGeometry(0.2, 0.2, 13.1, 8).rotateX(Math.PI / 2), roofM, 0, 9.86, 0, 0, { ot: 0.03 }); const ang = Math.atan2(3.6, 4), sl = 4.5 / Math.cos(ang); for (const s of [-1, 1]) P(box(sl + 0.1, 0.4, 0.26, 1.6), pale, s * Math.cos(ang) * sl / 2, 9.72 - Math.sin(ang) * sl / 2, 6.44, 0, { rz: -s * ang, ot: 0.025 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const bz = -4.5 + i * 3; P(box(0.62, 4.6, 0.7, 2), wallM, s * 4.24, 2.3, bz, 0, { ot: 0.03 }); P(box(0.95, 0.2, 0.84, 1.6), pale, s * 4.24, 4.72, bz, 0, { rz: -s * 0.6, ot: 0.02 }); P(box(0.72, 1.0, 0.8, 2), pale, s * 4.3, 0.5, bz, 0, { ot: 0.025 }); }
    // the bell tower behind: open belfry with a bell, a sharp little roof
    P(box(3.4, 10.4, 3.4, 3), wallM, 0, 5.2, -6.5); for (const yy of [6.4, 10.4]) P(box(3.74, 0.28, 3.74, 2), pale, 0, yy, -6.5, 0, { ot: 0.025 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(box(0.62, 2.5, 0.62, 1.6), wallM, sx * 1.36, 11.7, -6.5 + sz * 1.36, 0, { ot: 0.03 }); P(box(3.5, 0.5, 3.5, 2), wallM, 0, 13.1, -6.5, 0, { ot: 0.03 }); P(box(3.9, 0.2, 3.9, 2), pale, 0, 13.4, -6.5, 0, { ot: 0.025 });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; P(new THREE.TorusGeometry(0.98, 0.16, 5, 12, Math.PI), pale, Math.sin(a) * 1.5, 11.9, -6.5 + Math.cos(a) * 1.5, a, { ot: 0.018 }); }
    P(lathe([[1.6, 0], [2.95, 0.02], [2.95, 0.14], [2.0, 1.1], [1.1, 2.9], [0.02, 5.4]], 4, 2.2), roofM, 0, 13.5, -6.5, Math.PI / 4, { ot: 0.05 }); P(new THREE.CylinderGeometry(0.05, 0.07, 1.4, 6), goldM, 0, 19.2, -6.5, 0, { ot: 0.018 }); P(new THREE.TorusGeometry(0.3, 0.06, 6, 16), goldM, 0, 20.1, -6.5, 0, { ot: 0.018 }); for (let i = 0; i < 8; i++) { const a = i * 0.785; P(new THREE.ConeGeometry(0.05, 0.26, 4), goldM, Math.cos(a) * 0.46, 20.1 + Math.sin(a) * 0.46, -6.5, 0, { rz: a - Math.PI / 2, outline: false }); }
    const bell = new THREE.Mesh(new THREE.LatheGeometry([[0.6, 0], [0.5, 0.14], [0.38, 0.5], [0.34, 0.74], [0.2, 0.9], [0.02, 0.94]].map(([a, b]) => new THREE.Vector2(a, b)), 14), toonMat({ color: 0xd9b24c, side: THREE.DoubleSide })); bell.position.set(0, 11.3, -6.5); g.add(bell); P(box(3.0, 0.16, 0.16, 1), beamM('#5a3a28'), 0, 12.34, -6.5, 0, { outline: false });
    // rose window, lancets, the porch
    const lanM = toonMat({ map: T.glassTex(false), emissive: 0x1a2446 }), roseM = toonMat({ map: T.glassTex(true), emissive: 0x1a2446 });
    P(new THREE.PlaneGeometry(2.5, 2.5), roseM, 0, 6.9, 6.05, 0, { outline: false, shadow: false }); P(new THREE.TorusGeometry(1.32, 0.15, 7, 28), pale, 0, 6.9, 6.05, 0, { ot: 0.02 });
    for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) { P(new THREE.PlaneGeometry(1.06, 2.5), lanM, sz * 4.04, 3.5, -3 + i * 3, sz * Math.PI / 2, { outline: false, shadow: false }); P(box(0.22, 0.16, 1.4, 1), pale, sz * 4.1, 2.2, -3 + i * 3, 0, { ot: 0.018 }); for (const q of [-1, 1]) P(box(0.14, 2.0, 0.14, 1), pale, sz * 4.06, 3.2, -3 + i * 3 + q * 0.6, 0, { outline: false }); for (const q of [-1, 1]) P(box(0.14, 0.86, 0.14, 1), pale, sz * 4.06, 4.52, -3 + i * 3 + q * 0.32, 0, { rx: -q * 0.8, outline: false }); }
    P(new THREE.PlaneGeometry(1.8, 3), toonMat({ map: T.doorTex() }), 0, 1.5, 6.07, 0, { outline: false, shadow: false }); for (let i = 0; i < 2; i++) P(box(3.4 - i * 0.6, 0.16, 1.3 - i * 0.4, 2), pale, 0, 0.08 + i * 0.16, 6.75 - i * 0.2, 0, { ot: 0.02 });
    for (const s of [-1, 1]) { P(lathe([[0.26, 0], [0.26, 0.2], [0.17, 0.3], [0.15, 2.7], [0.25, 2.85], [0.25, 3.05]], 10, 1.4), pale, s * 1.35, 0.1, 6.75, 0, { ot: 0.02 }); } const pr = gableRoof(3.0, 1.2, 1.1, 0.16); P(pr.roof, roofM, 0, 3.2, 6.55, 0, { ot: 0.03 }); P(pr.gable, wallM, 0, 3.2, 6.6, 0, { outline: false }); P(new THREE.OctahedronGeometry(0.2, 0), goldM, 0, 3.62, 7.24, 0, { ot: 0.014 });
    this.place(g, x, y, z, ry); this.collideBox(x, z, 4.2, 6.2, ry, { h: 16 }); const [tx, tz] = this.lw(x, z, ry, 0, -6.5); this.collideBox(tx, tz, 1.8, 1.8, ry, { h: 20 });
    return g;
  }
  stall(x, y, z, ry, color = 0xe8505a) {
    const g = new THREE.Group(), woodM = beamM('#9a6a45'), dark = beamM('#6e4a30'), clothM = toonMat({ color }), whiteM = toonMat({ color: 0xfff4e0 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op), hs = x * 3.7 + z * 9.1;
    for (const [px, pz] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) { P(box(0.13, pz > 0 ? 2.32 : 2.72, 0.13, 1), woodM, px, pz > 0 ? 1.16 : 1.36, pz, 0, { ot: 0.018 }); P(box(0.07, 0.07, 0.7, 1), woodM, px, pz > 0 ? 2.08 : 2.42, pz * 0.72, 0, { rx: pz > 0 ? -0.8 : 0.8, outline: false }); }
    // the awning: striped cloth sagging between the poles, with a scalloped valance in front
    const n = 8, W = 3.3, sag = (t) => 2.8 - t * 0.5 - Math.sin(t * Math.PI) * 0.07;
    for (let i = 0; i < n; i++) { const m = i % 2 ? whiteM : clothM, cx = -W / 2 + (i + 0.5) * (W / n); for (let k = 0; k < 3; k++) { const a = k / 3, b = (k + 1) / 3, z0 = -1.08 + a * 2.3, z1 = -1.08 + b * 2.3, y0 = sag(a), y1 = sag(b); P(box(W / n, 0.05, Math.hypot(z1 - z0, y1 - y0) + 0.01, 1), m, cx, (y0 + y1) / 2, (z0 + z1) / 2, 0, { rx: Math.atan2(y0 - y1, z1 - z0), ot: 0.016 }); } P(new THREE.CylinderGeometry(W / n / 2, W / n / 2, 0.045, 10, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), m, cx, 2.14, 1.24, 0, { rz: Math.PI, ot: 0.014 }); P(box(W / n, 0.18, 0.045, 1), m, cx, 2.22, 1.24, 0, { outline: false }); }
    // the counter: planks on a frame, a cloth hanging over the edge, baskets with rounded heaps of goods
    P(box(2.9, 0.78, 1.2, 1.4), woodM, 0, 0.42, 0.2, 0, { ot: 0.025 }); P(box(3.12, 0.09, 1.42, 1.4), dark, 0, 0.87, 0.2, 0, { ot: 0.02 }); for (const px of [-1.4, -0.47, 0.47, 1.4]) P(box(0.09, 0.8, 0.06, 1), dark, px, 0.41, 0.82, 0, { outline: false });
    P(box(1.0, 0.03, 1.46, 1), clothM, 0.1, 0.93, 0.2, 0, { outline: false }); P(box(1.0, 0.34, 0.03, 1), clothM, 0.1, 0.78, 0.94, 0, { ot: 0.012 }); P(box(1.0, 0.05, 0.035, 1), whiteM, 0.1, 0.65, 0.945, 0, { outline: false });
    const goods = [0xf0c050, 0x7ad06a, 0xe86a4a, 0x9a6ad0, 0xf2e0b0], bk = beamM('#b98a52');
    for (let i = 0; i < 4; i++) { const cx = -1.08 + i * 0.72, gm = toonMat({ color: goods[Math.floor(bump(hs + i) * 5) % 5] }), cz = i === 1 || i === 2 ? 0.34 : 0.28; P(lathe([[0.2, 0], [0.28, 0.16], [0.3, 0.18], [0.27, 0.2]], 10, 0.8), bk, cx, 0.94, cz, 0, { ot: 0.014 }); for (let k = 0; k < 7; k++) { const a = k * 1.047 + i, r = k === 6 ? 0 : 0.155; P(new THREE.SphereGeometry(0.09, 7, 5), gm, cx + Math.cos(a) * r, 1.13 + (k === 6 ? 0.08 : 0), cz + Math.sin(a) * r, 0, { outline: false, shadow: false }); } P(new THREE.SphereGeometry(0.2, 8, 5), gm, cx, 1.06, cz, 0, { ot: 0.014, shadow: false }); }
    for (let i = 0; i < 4; i++) { const hx = -1.0 + i * 0.66, hm = toonMat({ color: [0xc05a4a, 0xd8b070, 0x7a9a5a, 0xb0704a][i] }); P(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), dark, hx, 2.42, -0.5, 0, { outline: false, shadow: false }); P(lathe([[0.02, 0], [0.08, 0.05], [0.09, 0.16], [0.03, 0.26], [0.015, 0.3]], 7, 1), hm, hx, 2.04, -0.5, 0, { ot: 0.012, shadow: false }); } // sausages, onions, herbs and a jug under the awning
    P(box(3.0, 0.06, 0.06, 1), woodM, 0, 2.52, -0.5, 0, { outline: false });
    this.place(g, x, y, z, ry); this.collideBox(x, z, 1.6, 1.0, ry, { h: 2.5, camera: false });
  }
  arena(x, y, z, w, d) {
    const g = new THREE.Group(); const woodM = toonMat({ map: T.woodPlanks('#9a7048') }); const sandM = toonMat({ color: 0xd8c8a0 });
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sandM); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0.03, 0); sand.receiveShadow = true; g.add(sand);
    const posts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; posts.push([-w / 2 + w * t, -d / 2], [-w / 2 + w * t, d / 2]); }
    for (let i = 1; i < 6; i++) { const t = i / 6; posts.push([-w / 2, -d / 2 + d * t], [w / 2, -d / 2 + d * t]); }
    for (const [px, pz] of posts) { if (Math.abs(pz) > d / 2 - 0.1 && Math.abs(px) < 1.6 && pz > 0) continue; this.piece(g, box(0.2, 1.1, 0.2, 1), woodM, px, 0.55, pz, 0, { ot: 0.02 }); }
    // rails: the south side (+z) leaves a 3.2 m opening as the entrance
    const gateHalf = 1.6, segLen = w / 2 - gateHalf;
    this.piece(g, box(w, 0.12, 0.1, 2), woodM, 0, 0.85, -d / 2, 0, { ot: 0.02 });
    for (const sx of [-1, 1]) this.piece(g, box(segLen, 0.12, 0.1, 2), woodM, sx * (gateHalf + segLen / 2), 0.85, d / 2, 0, { ot: 0.02 });
    for (const sx of [-1, 1]) this.piece(g, box(0.1, 0.12, d, 2), woodM, sx * w / 2, 0.85, 0, 0, { ot: 0.02 });
    const ban = toonMat({ map: T.bannerTex('#a83a3a', '#f2d27a'), side: THREE.DoubleSide, noCache: true });
    for (const sx of [-1, 1]) { this.piece(g, box(0.18, 4, 0.18, 1), woodM, sx * (w / 2), 2, -d / 2); this.piece(g, new THREE.PlaneGeometry(1, 2.4), ban, sx * (w / 2), 2.6, -d / 2 + 0.12, 0, { outline: false }); }
    this.place(g, x, y, z, 0);
    this.collideBox(x, z - d / 2, w / 2, 0.15, 0, { h: 1.2, camera: false });
    for (const sx of [-1, 1]) this.collideBox(x + sx * (gateHalf + segLen / 2), z + d / 2, segLen / 2, 0.15, 0, { h: 1.2, camera: false });
    for (const sx of [-1, 1]) this.collideBox(x + sx * w / 2, z, 0.15, d / 2, 0, { h: 1.2, camera: false });
  }
  well(x, y, z) {
    const g = new THREE.Group(), st = toonMat({ map: T.stoneBlocks(this.theme.stone, 'well') }), wd = beamM('#8a5a3a'), iron = toonMat({ color: 0x4a4a54 }), dark = toonMat({ color: 0x16222e }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    P(lathe([[1.28, 0], [1.28, 0.16], [1.12, 0.2], [1.08, 0.86], [0.8, 0.86], [0.8, 0.4]], 18, 1.6), st, 0, 0, 0, 0, { ot: 0.03 }); P(new THREE.CylinderGeometry(0.82, 0.82, 0.02, 18), dark, 0, 0.5, 0, 0, { outline: false, shadow: false });
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; P(box(0.56 + bump(i) * 0.07, 0.17, 0.42, 1.2), st, Math.sin(a) * 0.97, 0.94, Math.cos(a) * 0.97, a, { ot: 0.018 }); } // the coping, stone by stone
    for (const s of [-1, 1]) { P(box(0.16, 2.3, 0.16, 1), wd, s * 0.98, 1.95, 0, 0, { ot: 0.02 }); P(box(0.08, 0.6, 0.08, 1), wd, s * 0.98, 2.75, 0.24, 0, { rx: -0.75, outline: false }); P(box(0.08, 0.6, 0.08, 1), wd, s * 0.98, 2.75, -0.24, 0, { rx: 0.75, outline: false }); }
    P(new THREE.CylinderGeometry(0.13, 0.13, 1.7, 10), wd, 0, 2.2, 0, 0, { rz: Math.PI / 2, ot: 0.016 }); for (let i = 0; i < 6; i++) P(new THREE.TorusGeometry(0.15, 0.022, 5, 12), toonMat({ color: 0xcbb084 }), -0.16 + i * 0.045, 2.2, 0, Math.PI / 2, { outline: false, shadow: false }); // windlass and rope
    P(new THREE.CylinderGeometry(0.014, 0.014, 0.8, 5), toonMat({ color: 0xcbb084 }), 0.02, 1.76, 0.14, 0, { outline: false }); P(lathe([[0.12, 0], [0.17, 0.3], [0.15, 0.3], [0.12, 0.06]], 10, 0.8), wd, 0.02, 1.04, 0.14, 0, { ot: 0.014 }); P(new THREE.TorusGeometry(0.165, 0.014, 5, 14), iron, 0.02, 1.27, 0.14, 0, { rx: Math.PI / 2, outline: false }); P(new THREE.TorusGeometry(0.15, 0.012, 5, 10, Math.PI), iron, 0.02, 1.33, 0.14, 0, { outline: false });
    P(box(0.05, 0.36, 0.05, 1), iron, 1.18, 2.06, 0, 0, { ot: 0.012 }); P(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 7), wd, 1.3, 1.9, 0, 0, { rz: Math.PI / 2, ot: 0.012 });
    const r = gableRoof(2.4, 1.9, 0.75, 0.24), rm = toonMat({ map: T.roofTiles('#8a4a3a') }); P(r.roof, rm, 0, 3.0, 0, Math.PI / 2, { ot: 0.04 }); roofTrim(this, g, this.theme.style, rm, 1.9, 2.4, 0.75, 3.0, 0.24, { cheap: true });
    this.place(g, x, y, z); this.collideCircle(x, z, 1.2);
  }
  tent(x, y, z, ry, color = 0xc8a070) {
    const g = new THREE.Group(), hx = '#' + color.toString(16).padStart(6, '0'), m = toonMat({ color, side: THREE.DoubleSide }), trim = toonMat({ color: shadeOf(hx, 0.22) }), lit = toonMat({ color: lightOf(hx, 0.2) }), wd = beamM('#7a5236'), rope = toonMat({ color: 0xd8c49a }), dark = toonMat({ color: 0x2a2028 }), P = (geo, mt, px, py, pz, r = 0, op = {}) => this.piece(g, geo, mt, px, py, pz, r, op);
    // a ridge tent: two sagging cloth slopes in panels, an open front with folded flaps, poles, guy ropes and pegs
    const W = 1.75, H = 2.35, L = 3.3, N = 5, M = 6, panel = (sx) => { const p = [], id = [], uv = []; for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) { const t = i / N, u = k / M, sg = Math.sin(t * Math.PI) * (0.14 + 0.07 * Math.cos(u * Math.PI * 4)), dip = Math.sin(u * Math.PI) * 0.12 * (1 - t); p.push(sx * (W * t - sg * 0.72), H * (1 - t) - dip - sg * 0.35 * (1 - t), -L / 2 + L * u); uv.push(u * 2, t * 2); } for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + M + 1; if (sx > 0) id.push(a, a + 1, b, b, a + 1, b + 1); else id.push(a, b, a + 1, b, b + 1, a + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(id); q.computeVertexNormals(); return q; };
    for (const sx of [-1, 1]) { P(panel(sx), m, 0, 0.02, 0, 0, { ot: 0.03 }); for (const u of [-0.5, 0.5]) P(box(0.05, Math.hypot(W, H) * 0.98, 0.1, 1), trim, sx * W * 0.47, H * 0.49, u * L, 0, { rz: sx * Math.atan2(W, H), outline: false }); P(box(0.035, Math.hypot(W, H) * 0.95, 0.05, 1), lit, sx * W * 0.47, H * 0.485, 0, 0, { rz: sx * Math.atan2(W, H), outline: false }); }
    const back = new THREE.BufferGeometry(); back.setAttribute('position', new THREE.Float32BufferAttribute([-W, 0, 0, W, 0, 0, 0, H, 0], 3)); back.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); back.setIndex([0, 2, 1]); back.computeVertexNormals(); P(back, m, 0, 0.02, -L / 2 + 0.06, 0, { outline: false }); const inside = back.clone(); inside.scale(0.86, 0.86, 1); inside.setIndex([0, 1, 2]); inside.computeVertexNormals(); P(inside, dark, 0, 0.02, L / 2 - 0.3, 0, { outline: false, shadow: false });
    for (const sx of [-1, 1]) { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([sx * W, 0, 0, sx * W * 0.42, 0, 0.3, sx * W * 0.3, H * 0.44, 0.12, 0, H, 0, sx * W * 0.7, 0, 0.16], 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 0.5, 0.5, 1, 0.5, 0], 2)); f.setIndex(sx > 0 ? [0, 3, 4, 4, 3, 2, 4, 2, 1] : [0, 4, 3, 4, 2, 3, 4, 1, 2]); f.computeVertexNormals(); P(f, m, 0, 0.02, L / 2 - 0.02, 0, { ot: 0.018 }); P(new THREE.TorusGeometry(0.12, 0.022, 5, 10), rope, sx * W * 0.5, H * 0.36, L / 2 + 0.12, 0, { outline: false }); }
    for (const sz of [-1, 1]) { P(new THREE.CylinderGeometry(0.045, 0.055, H + 0.36, 7), wd, 0, (H + 0.36) / 2, sz * (L / 2 + 0.04), 0, { ot: 0.014 }); P(new THREE.SphereGeometry(0.07, 8, 6), trim, 0, H + 0.38, sz * (L / 2 + 0.04), 0, { ot: 0.012 }); for (const sx of [-1, 1]) { const a = new THREE.Vector3(0, H + 0.12, sz * L / 2), b = new THREE.Vector3(sx * 1.5, 0.12, sz * (L / 2 + 1.0)), d = b.clone().sub(a), c = new THREE.CylinderGeometry(0.012, 0.012, d.length(), 4); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); P(c, rope, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, 0, { outline: false, shadow: false }); P(new THREE.CylinderGeometry(0.03, 0.02, 0.3, 5), wd, b.x, 0.1, b.z, 0, { rz: sx * -0.4, ot: 0.01 }); } }
    P(new THREE.CylinderGeometry(0.05, 0.05, L + 0.3, 6), wd, 0, H + 0.03, 0, 0, { rx: Math.PI / 2, ot: 0.014 });
    P(new THREE.CylinderGeometry(0.17, 0.17, 0.95, 10), toonMat({ color: 0x8a5a4a }), 1.1, 0.2, L / 2 + 0.75, 0.3, { rz: Math.PI / 2, ot: 0.016 }); for (const q of [-0.26, 0.26]) P(new THREE.TorusGeometry(0.175, 0.02, 5, 12), rope, 1.1 + q * Math.cos(0.3), 0.2, L / 2 + 0.75 - q * Math.sin(0.3), 0.3 + Math.PI / 2, { outline: false }); // a bedroll by the entrance
    this.place(g, x, y, z, ry); this.collideCircle(x, z, 1.7);
  }
  campfire(x, y, z) {
    const g = new THREE.Group(), st = toonMat({ map: T.rockTex('#8a8a90') }), logM = toonMat({ map: T.barkTex('#6a4a32') }), endM = toonMat({ color: 0xc89a66 }), iron = toonMat({ color: 0x3a3840 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    P(new THREE.CylinderGeometry(0.62, 0.7, 0.05, 14), toonMat({ color: 0x3a3034 }), 0, 0.03, 0, 0, { outline: false, shadow: false }); P(new THREE.CylinderGeometry(0.36, 0.44, 0.06, 10), toonMat({ color: 0xff7a2a, emissive: 0xff4a10, emissiveIntensity: 0.9 }), 0, 0.07, 0, 0, { outline: false, shadow: false });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, q = new THREE.IcosahedronGeometry(0.17 + bump(i + x) * 0.08, 1); q.scale(1.15, 0.8, 0.9); P(q, st, Math.cos(a) * 0.76, 0.1, Math.sin(a) * 0.76, a, { ot: 0.018 }); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, l = new THREE.CylinderGeometry(0.06, 0.075, 0.95, 7); P(l, logM, Math.cos(a) * 0.24, 0.32, Math.sin(a) * 0.24, -a, { rz: 0.72, ot: 0.014 }); P(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 7), endM, Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55, -a, { rz: 0.72, outline: false, shadow: false }); }
    for (const s of [-1, 1]) { P(new THREE.CylinderGeometry(0.035, 0.045, 1.6, 6), logM, s * 1.08, 0.8, 0, 0, { rz: s * 0.06, ot: 0.014 }); P(new THREE.CylinderGeometry(0.025, 0.03, 0.3, 5), logM, s * 1.0, 1.62, 0, 0, { rz: s * 0.7, ot: 0.012 }); } P(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), logM, 0, 1.52, 0, 0, { rz: Math.PI / 2, ot: 0.012 }); // spit
    P(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 4), iron, 0, 1.34, 0, 0, { outline: false }); P(lathe([[0.02, 0], [0.18, 0.05], [0.24, 0.16], [0.21, 0.3], [0.24, 0.33], [0.2, 0.33], [0.17, 0.26]], 12, 1), iron, 0, 0.94, 0, 0, { ot: 0.016 }); P(new THREE.TorusGeometry(0.21, 0.012, 4, 10, Math.PI), iron, 0, 1.25, 0, 0, { outline: false });
    for (const a of [0.7, 2.5]) { const lx = Math.cos(a) * 1.75, lz = Math.sin(a) * 1.75; P(new THREE.CylinderGeometry(0.2, 0.22, 1.3, 9), logM, lx, 0.2, lz, -a, { rx: Math.PI / 2, ot: 0.02 }); } // logs to sit on
    this.anims.push({ type: 'forge', pos: new THREE.Vector3(0, 0.4, 0), group: g });
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 7), new THREE.MeshBasicMaterial({ color: 0xffa040 })); f.position.y = 0.5; g.add(f); const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.52, 6), new THREE.MeshBasicMaterial({ color: 0xffe08a })); f2.position.set(0.02, 0.44, 0.06); g.add(f2);
    this.place(g, x, y, z); this.collideCircle(x, z, 0.9);
  }
  arch(x, y, z, ry) {
    const g = new THREE.Group(), m = toonMat({ map: T.stoneBlocks(this.theme.stone, 'ruin') }), moss = toonMat({ color: mixHex(this.theme.stone, '#6a8a4a', 0.62) }), P = (geo, mt, px, py, pz, r = 0, op = {}) => this.piece(g, geo, mt, px, py, pz, r, op), hs = x * 5.1 + z * 2.3;
    for (const s of [-1, 1]) { P(box(1.6, 0.4, 1.6, 2), m, s * 2.2, 0.2, 0, 0, { ot: 0.03 }); P(box(1.4, 0.2, 1.4, 2), m, s * 2.2, 0.48, 0, 0, { ot: 0.025 }); for (let i = 0; i < 4; i++) { const h = 0.92, j = (bump(hs + i + s * 9) - 0.5) * 0.07; P(box(1.16 + j, h - 0.02, 1.16 - j, 1.6), m, s * 2.2 + j * 0.6, 0.58 + h * (i + 0.5), j * 0.5, j * 0.7, { ot: 0.025 }); } P(box(1.46, 0.24, 1.46, 2), m, s * 2.2, 4.36, 0, 0, { ot: 0.025 }); }
    const n = 9, R0 = 1.72, y0 = 4.48; for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n, key = i === (n - 1) / 2, R = R0 + (key ? 0.5 : 0.42); if (i === 2 && bump(hs) < 0.4) continue; P(box(key ? 0.66 : 0.72, key ? 1.0 : 0.84, key ? 1.4 : 1.2, 1.4), m, -Math.cos(a) * R, y0 + Math.sin(a) * R * 0.62, 0, 0, { rz: Math.PI / 2 - a, ot: 0.024 }); } // the wedge stones of the arch (one may have fallen)
    P(new THREE.IcosahedronGeometry(0.5, 1).scale(1.3, 0.28, 1.1), moss, -2.2, 4.52, 0.1, 0, { outline: false }); P(new THREE.IcosahedronGeometry(0.4, 1).scale(1.4, 0.3, 1), moss, 0.7, 6.14, 0.1, 0, { outline: false });
    for (let i = 0; i < 4; i++) { const s = 0.3 + bump(hs + i * 3) * 0.32; P(box(s * 1.3, s, s, 1.4), m, (bump(hs + i) - 0.5) * 5.4, s * 0.36, 1.2 + bump(hs + i * 7) * 1.1, bump(hs + i * 2) * 3, { rz: 0.2, ot: 0.02 }); }
    this.place(g, x, y, z, ry); for (const s of [-1, 1]) { const [qx, qz] = this.lw(x, z, ry, s * 2.2, 0); this.collideBox(qx, qz, 0.6, 0.6, ry, { h: 6 }); }
  }
  fountain(x, y, z) {
    const g = new THREE.Group(), stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone) }), pale = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.12), 'ftn') }), swordM = toonMat({ color: 0xdfe6ef }), swordD = toonMat({ color: 0x9aa8c0 }), goldM = toonMat({ color: 0xd9b24c }), gemM = toonMat({ color: 0x7ad0ff, emissive: 0x3a90e0, emissiveIntensity: 0.6 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    P(lathe([[4.12, 0], [4.12, 0.1], [4.02, 0.16], [3.3, 0.165]], 40, 1.8), stoneM, 0, 0, 0, 0, { ot: 0.03 });
    P(lathe([[3.42, 0.16], [3.5, 0.2], [3.5, 0.3], [3.36, 0.36], [3.36, 0.7], [3.52, 0.76], [3.56, 0.84], [3.52, 0.92], [3.1, 0.92], [3.06, 0.86], [3.06, 0.3]], 40, 2), stoneM, 0, 0, 0, 0, { ot: 0.04 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P(box(0.34, 0.62, 0.14, 1.4), pale, Math.sin(a) * 3.42, 0.5, Math.cos(a) * 3.42, a, { ot: 0.02 }); P(new THREE.SphereGeometry(0.1, 8, 6), goldM, Math.sin(a) * 3.5, 0.56, Math.cos(a) * 3.5, 0, { outline: false, shadow: false }); }
    const wt = T.waterTex().clone(); wt.needsUpdate = true; wt.repeat.set(3, 3); const wm = new THREE.MeshBasicMaterial({ map: wt, color: 0xffffff });
    const water = new THREE.Mesh(new THREE.CircleGeometry(3.08, 32), wm); water.rotation.x = -Math.PI / 2; water.position.y = 0.74; g.add(water);
    P(lathe([[0.95, 0.5], [0.95, 0.86], [0.7, 0.96], [0.5, 1.15], [0.42, 1.6], [0.5, 1.95], [0.62, 2.05], [0.62, 2.12], [0.9, 2.18], [1.55, 2.48], [1.62, 2.56], [1.6, 2.66], [1.45, 2.68], [1.38, 2.58], [0.4, 2.46]], 28, 1.6), pale, 0, 0, 0, 0, { ot: 0.032 });
    const w2 = new THREE.Mesh(new THREE.CircleGeometry(1.42, 24), wm); w2.rotation.x = -Math.PI / 2; w2.position.y = 2.6; g.add(w2);
    // water falling from eight lips of the bowl
    const jet = new THREE.MeshBasicMaterial({ map: wt, color: 0xe8f6ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }), jp = [], juv = [], ji = [];
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2, b0 = jp.length / 3; for (let k = 0; k <= 7; k++) { const t = k / 7, r = 1.6 + t * 0.85, yy = 2.66 + 0.1 * Math.sin(t * 2.4) - t * t * 1.92, w = 0.11 + t * 0.07; for (const s of [-1, 1]) { jp.push(Math.sin(a) * r + Math.cos(a) * s * w, yy, Math.cos(a) * r - Math.sin(a) * s * w); juv.push(s * 0.08 + 0.5 + i * 0.13, t * 0.8); } if (k < 7) { const q = b0 + k * 2; ji.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } P(box(0.3, 0.1, 0.3, 1), goldM, Math.sin(a) * 1.56, 2.66, Math.cos(a) * 1.56, a, { ot: 0.014 }); const ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.3, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(Math.sin(a) * 2.45, 0.76, Math.cos(a) * 2.45); g.add(ring); }
    const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.Float32BufferAttribute(jp, 3)); jg.setAttribute('uv', new THREE.Float32BufferAttribute(juv, 2)); jg.setIndex(ji); jg.computeVertexNormals(); g.add(new THREE.Mesh(jg, jet));
    // statue: a stylised sword planted on a rock crown
    P(lathe([[0.62, 2.4], [0.6, 2.86], [0.44, 2.98], [0.4, 3.2], [0.5, 3.28], [0.34, 3.36]], 12, 1.4), pale, 0, 0, 0, 0, { ot: 0.025 });
    const bl = new THREE.CylinderGeometry(0.2, 0.05, 1.9, 4, 1); bl.scale(1, 1, 0.32); P(bl, swordM, 0, 4.1, 0, 0, { ot: 0.026 }); P(box(0.07, 1.7, 0.135, 1), swordD, 0, 4.18, 0, 0, { outline: false });
    P(box(1.05, 0.17, 0.22, 1), goldM, 0, 5.1, 0, 0, { ot: 0.024 }); for (const s of [-1, 1]) { P(new THREE.ConeGeometry(0.13, 0.36, 6), goldM, s * 0.6, 5.15, 0, 0, { rz: s * -1.2, ot: 0.018 }); } P(new THREE.OctahedronGeometry(0.17, 0), gemM, 0, 5.1, 0.1, 0, { ot: 0.014 }); P(new THREE.CylinderGeometry(0.07, 0.08, 0.58, 8), toonMat({ color: 0x3a4a7a }), 0, 5.46, 0, 0, { ot: 0.018 }); for (let k = 0; k < 4; k++) P(new THREE.TorusGeometry(0.08, 0.016, 5, 10), goldM, 0, 5.26 + k * 0.13, 0, 0, { rx: Math.PI / 2, outline: false }); P(new THREE.OctahedronGeometry(0.15, 0), goldM, 0, 5.86, 0, 0, { ot: 0.018 });
    this.anims.push({ type: 'water', tex: wt });
    this.place(g, x, y, z, 0); this.collideCircle(x, z, 3.5, 5.6);
    return g;
  }
  teleportGate(x, y, z, ry) {
    const g = new THREE.Group(), stoneM = toonMat({ map: T.stoneBlocks('#dfe2ea', 'gate') }), pale = toonMat({ color: 0xe8ebf4 }), goldM = toonMat({ color: 0xd9b24c }), run = toonMat({ color: 0xbfe6ff, emissive: 0x5ab4ff, emissiveIntensity: 0.9 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    for (const [r, h, yy] of [[3.75, 0.18, 0.09], [3.4, 0.18, 0.27], [3.05, 0.18, 0.45]]) P(lathe([[r + 0.05, -h / 2], [r + 0.05, h / 2 - 0.05], [r, h / 2], [0.01, h / 2]], 36, 2), stoneM, 0, yy, 0, 0, { ot: 0.025 }); P(new THREE.TorusGeometry(2.4, 0.05, 5, 40), goldM, 0, 0.54, 0, 0, { rx: Math.PI / 2, outline: false }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P(box(0.1, 0.02, 0.42, 1), run, Math.sin(a) * 2.75, 0.55, Math.cos(a) * 2.75, a, { outline: false, shadow: false }); }
    // the ring: cut stones with a rune on each, gold bands on both faces, crystals at the quarters
    const N = 20, R = 2.62, cy0 = 3.35; for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2, w = 2 * Math.PI * R / N; P(box(w * 0.965, 0.58, 0.62, 1.6), i % 5 === 2 ? pale : stoneM, Math.cos(a) * R, cy0 + Math.sin(a) * R, 0, 0, { rz: a - Math.PI / 2, ot: 0.022 }); for (const s of [-1, 1]) { P(box(0.07, 0.26, 0.03, 1), run, Math.cos(a) * R, cy0 + Math.sin(a) * R, s * 0.315, 0, { rz: a - Math.PI / 2 + (i % 3 - 1) * 0.5, outline: false, shadow: false }); P(box(0.2, 0.05, 0.03, 1), run, Math.cos(a) * R, cy0 + Math.sin(a) * R, s * 0.315, 0, { rz: a - Math.PI / 2 + (i % 2 ? 0.4 : -0.3), outline: false, shadow: false }); } }
    for (const s of [-1, 1]) for (const rr of [R - 0.27, R + 0.27]) P(new THREE.TorusGeometry(rr, 0.055, 6, 48), goldM, 0, cy0, s * 0.31, 0, { ot: 0.012 });
    for (const [ax, ay] of [[0, 1], [0.96, 0.28], [-0.96, 0.28]]) { const c = new THREE.OctahedronGeometry(0.3, 0); c.scale(0.7, ay === 1 ? 1.5 : 1.2, 0.7); P(c, run, ax * (R + 0.55), cy0 + ay * (R + 0.55), 0, 0, { rz: Math.atan2(-ax, ay), ot: 0.02 }); P(new THREE.TorusGeometry(0.2, 0.05, 5, 12), goldM, ax * (R + 0.34), cy0 + ay * (R + 0.34), 0, 0, { rx: Math.PI / 2, ot: 0.012 }); }
    for (const s of [-1, 1]) { P(box(1.0, 0.36, 1.1, 1.4), stoneM, s * 2.55, 0.7, 0, 0, { ot: 0.025 }); P(box(0.78, 0.9, 0.9, 1.4), stoneM, s * 2.62, 1.3, 0, 0, { ot: 0.025 }); P(box(0.96, 0.16, 1.06, 1.4), goldM, s * 2.62, 1.82, 0, 0, { ot: 0.018 }); for (const q of [-1, 1]) { P(lathe([[0.16, 0], [0.16, 0.12], [0.1, 0.2], [0.09, 1.5], [0.17, 1.62], [0.17, 1.72]], 8, 1), pale, s * 3.0, 0.5, q * 0.95, 0, { ot: 0.016 }); P(new THREE.OctahedronGeometry(0.17, 0).scale(0.8, 1.35, 0.8), run, s * 3.0, 2.48, q * 0.95, 0, { ot: 0.014 }); } }
    const portal = new THREE.Mesh(new THREE.CircleGeometry(2.35, 40), new THREE.MeshBasicMaterial({ map: T.portalTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    portal.position.y = cy0; g.add(portal);
    this.anims.push({ type: 'portal', mesh: portal });
    this.place(g, x, y, z, ry);
    this.collideCircle(x + Math.cos(ry) * 2.6, z - Math.sin(ry) * 2.6, 0.6); this.collideCircle(x - Math.cos(ry) * 2.6, z + Math.sin(ry) * 2.6, 0.6);
    return g;
  }
  wallRing(cx, cz, r, gaps, y = 0, heightAt) {
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone, 'wall') }), pale = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.14), 'wallT') }), rA = toonMat({ map: T.roofTiles('#3d5a9a') }), rB = toonMat({ map: T.roofTiles('#c8553d') });
    const seg = 36;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
      if (gaps.some((gp) => Math.abs(Math.atan2(Math.sin(am - gp[0]), Math.cos(am - gp[0]))) < gp[1])) continue;
      const x = cx + Math.cos(am) * r, z = cz + Math.sin(am) * r; const len = 2 * r * Math.sin(Math.PI / seg) + 0.4;
      const gy = heightAt ? heightAt(x, z) : y;
      const g = new THREE.Group(); wallSeg(this, g, stoneM, len, 3.1, 1.4, { pale, buttress: false });
      this.place(g, x, gy, z, -am + Math.PI / 2);
      this.collideBox(x, z, len / 2, 0.9, -am + Math.PI / 2, { h: 6 });
      if (i % 4 === 0) { const t = new THREE.Group(); towerAt(this, t, stoneM, 0, 0, 0, 1.5, 5.6, rA, { pale, seg: 12, roofH: 2.7, bands: [2.4] }); this.place(t, x, gy, z, 0); this.collideCircle(x, z, 1.6); }
    }
    // gate towers
    for (const gp of gaps) for (const s of [-1, 1]) {
      const a = gp[0] + s * gp[1]; const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const gy = heightAt ? heightAt(x, z) : y;
      const t = new THREE.Group(); towerAt(this, t, stoneM, 0, 0, 0, 1.75, 6.5, rB, { pale, seg: 14, roofH: 3.2, bands: [2.6], flag: '#c8553d' });
      const ban = toonMat({ map: T.bannerTex('#c8553d', '#f2d27a'), side: THREE.DoubleSide, noCache: true }); bannerAt(this, t, ban, 0, 4.2, 1.98, 1.1, 2.4);
      this.place(t, x, gy, z, -a + Math.PI / 2 + Math.PI / 2); this.collideCircle(x, z, 1.9, 10);
    }
  }
  lamp(x, y, z) {
    const g = new THREE.Group(), m = toonMat({ color: 0x3a3440 }), lt = toonMat({ color: 0x5a5264 }), gl = toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.9 }), st = toonMat({ map: T.stoneBlocks(this.theme.stone, 'well') }), P = (geo, mt, px, py, pz, r = 0, op = {}) => this.piece(g, geo, mt, px, py, pz, r, op);
    P(box(0.5, 0.24, 0.5, 1), st, 0, 0.12, 0, 0, { ot: 0.018 });
    P(lathe([[0.19, 0.24], [0.2, 0.34], [0.12, 0.44], [0.1, 0.6], [0.13, 0.66], [0.08, 0.74], [0.06, 2.7], [0.1, 2.78], [0.1, 2.86], [0.05, 2.92], [0.17, 3.06], [0.24, 3.1], [0.24, 3.15]], 10, 2), m, 0, 0, 0, 0, { ot: 0.02 });
    P(box(0.34, 0.5, 0.34, 1), gl, 0, 3.42, 0, 0, { outline: false, shadow: false }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(box(0.045, 0.54, 0.045, 1), m, sx * 0.18, 3.42, sz * 0.18, 0, { outline: false }); for (const yy of [3.2, 3.64]) for (const a of [0, 1, 2, 3]) P(box(0.42, 0.04, 0.045, 1), lt, Math.sin(a * Math.PI / 2) * 0.185, yy, Math.cos(a * Math.PI / 2) * 0.185, a * Math.PI / 2, { outline: false, shadow: false });
    P(new THREE.CylinderGeometry(0.1, 0.36, 0.2, 4), m, 0, 3.78, 0, Math.PI / 4, { ot: 0.018 }); P(new THREE.CylinderGeometry(0.04, 0.13, 0.1, 4), lt, 0, 3.92, 0, Math.PI / 4, { ot: 0.014 }); P(new THREE.SphereGeometry(0.055, 8, 6), m, 0, 4.0, 0, 0, { ot: 0.012 });
    P(box(0.7, 0.035, 0.035, 1), m, 0, 2.6, 0, 0, { ot: 0.01 }); for (const s of [-1, 1]) P(new THREE.TorusGeometry(0.1, 0.018, 5, 10, Math.PI * 1.5), m, s * 0.3, 2.51, 0, 0, { rz: s > 0 ? 0 : Math.PI / 2, outline: false, shadow: false });
    this.place(g, x, y, z); this.collideCircle(x, z, 0.25);
  }
  // a draught horse in harness, standing between the shafts; z0 = the middle of its body, head toward +z
  horse(g, z0) {
    const coat = toonMat({ color: 0x8a5a38 }), mane = toonMat({ color: 0x33221a }), hoof = toonMat({ color: 0x4a3c34 }), white = toonMat({ color: 0xf0e6d8 }), strap = toonMat({ color: 0x3a2822 }), brass = toonMat({ color: 0xc89a4a }), eye = toonMat({ color: 0x1a1214 });
    const P = (geo, m, px, py, pz, op = {}) => this.piece(g, geo, m, px, py, z0 + pz, op.ry || 0, op), NO = { outline: false };
    P(bodyLoft([[1.5, -0.98, 0.08, 0.1], [1.52, -0.9, 0.24, 0.27], [1.52, -0.66, 0.33, 0.36], [1.47, -0.3, 0.32, 0.36], [1.43, 0.08, 0.34, 0.39], [1.46, 0.42, 0.32, 0.4], [1.5, 0.68, 0.27, 0.36], [1.52, 0.84, 0.16, 0.22], [1.52, 0.9, 0.05, 0.08]], 16), coat, 0, 0, 0, { ot: 0.026 });
    P(bodyLoft([[1.44, 0.6, 0.2, 0.3], [1.72, 0.84, 0.165, 0.27], [2.0, 1.03, 0.13, 0.21], [2.24, 1.17, 0.11, 0.17], [2.36, 1.24, 0.08, 0.1]], 14), coat, 0, 0, 0, { ot: 0.024 }); // neck
    P(bodyLoft([[2.42, 1.08, 0.05, 0.07], [2.41, 1.17, 0.12, 0.15], [2.33, 1.32, 0.125, 0.165], [2.2, 1.5, 0.09, 0.115], [2.08, 1.67, 0.082, 0.09], [2.03, 1.76, 0.075, 0.075], [2.02, 1.8, 0.03, 0.03]], 14), coat, 0, 0, 0, { ot: 0.022 }); // head
    P(bodyLoft([[2.44, 1.3, 0.02, 0.01], [2.36, 1.42, 0.034, 0.012], [2.22, 1.58, 0.03, 0.012], [2.13, 1.68, 0.02, 0.008]], 8), white, 0, 0.045, 0.045, NO); // blaze
    for (const s of [-1, 1]) {
      P(new THREE.SphereGeometry(0.03, 10, 8), eye, s * 0.112, 2.37, 1.33, NO); P(new THREE.SphereGeometry(0.009, 6, 4), white, s * 0.136, 2.385, 1.345, NO); P(new THREE.SphereGeometry(0.016, 6, 5), eye, s * 0.058, 2.055, 1.77, NO);
      const e = new THREE.ConeGeometry(0.045, 0.17, 7); e.scale(1, 1, 0.6); P(e, coat, s * 0.075, 2.6, 1.13, { rz: -s * 0.18, rx: 0.12, ot: 0.01 });
      // legs: strong above, thin at the shank, long hair over the hooves
      for (const [lz, f] of [[0.55, 1], [-0.68, 0]]) {
        const k = f ? 0 : 0.09, L = [[1.5, lz + (f ? 0 : 0.06), f ? 0.12 : 0.16, f ? 0.15 : 0.25], [1.2, lz + (f ? 0.01 : 0.02), f ? 0.105 : 0.13, f ? 0.12 : 0.18], [0.92, lz - k * 0.4, 0.078, 0.092], [0.74, lz - k, 0.072, 0.085], [0.56, lz - k * 0.8, 0.052, 0.058], [0.3, lz - k * 0.5, 0.05, 0.055], [0.17, lz - k * 0.3, 0.07, 0.078], [0.1, lz + 0.02 - k * 0.3, 0.065, 0.07]]; const g1 = bodyLoft(L, 10); P(g1, coat, s * 0.2, 0, 0, { ot: 0.018 });
        P(lathe([[0.105, 0.05], [0.1, 0.13], [0.062, 0.3], [0.05, 0.3]], 9), white, s * 0.2, 0, lz + 0.01 - k * 0.3, { ot: 0.012 }); P(cyl(0.1, 0.075, 0.1, 10, 1), hoof, s * 0.2, 0.05, lz + 0.03 - k * 0.3, { ot: 0.012 });
      }
      // harness: traces along the flanks, blinkers and bridle
      P(box(0.02, 0.06, 1.75, 1), strap, s * 0.35, 1.4, -0.12, NO); P(box(0.02, 0.1, 0.1, 1), strap, s * 0.135, 2.38, 1.27, NO); P(box(0.014, 0.03, 0.4, 1), strap, s * 0.105, 2.2, 1.48, { rx: 0.72, outline: false }); P(new THREE.TorusGeometry(0.03, 0.008, 5, 10), brass, s * 0.095, 2.09, 1.62, { ry: Math.PI / 2, outline: false });
    }
    // mane and tail in locks, a lock between the ears
    for (let i = 0; i < 9; i++) { const u = i / 8, c = new THREE.ConeGeometry(0.062, 0.36 + 0.06 * Math.sin(i * 2.1), 5); c.scale(0.6, 1, 1.25); c.rotateX(Math.PI); P(c, mane, 0.075 + 0.03 * Math.sin(i * 1.7), 1.78 + u * 0.6, 0.62 + u * 0.44, { rz: 0.42, rx: 0.1, ot: 0.012 }); }
    P(bodyLoft([[1.72, 0.5, 0.03, 0.03], [1.98, 0.78, 0.04, 0.06], [2.26, 1.0, 0.04, 0.06], [2.5, 1.12, 0.035, 0.05], [2.56, 1.2, 0.02, 0.02]], 8), mane, 0, 0.05, -0.03, { ot: 0.012 }); { const c = new THREE.ConeGeometry(0.05, 0.24, 5); c.rotateX(Math.PI); P(c, mane, 0.01, 2.45, 1.27, { rx: -0.5, ot: 0.01 }); }
    P(bodyLoft([[1.66, -0.94, 0.045, 0.045], [1.62, -1.06, 0.07, 0.06], [1.36, -1.17, 0.1, 0.085], [1.02, -1.2, 0.1, 0.08], [0.74, -1.16, 0.05, 0.04], [0.62, -1.13, 0.01, 0.01]], 9), mane, 0, 0, 0, { ot: 0.016 });
    // collar, girth, saddle pad and breeching
    { const c = new THREE.TorusGeometry(0.31, 0.062, 7, 20); c.scale(0.86, 1.18, 1); P(c, strap, 0, 1.56, 0.7, { rx: -0.42, ot: 0.014 }); const b = new THREE.TorusGeometry(0.32, 0.02, 5, 20); b.scale(0.86, 1.2, 1); P(b, brass, 0, 1.58, 0.74, { rx: -0.42, outline: false }); }
    { const c = new THREE.TorusGeometry(0.35, 0.026, 5, 22); c.scale(0.98, 1.12, 2); P(c, strap, 0, 1.43, 0.12, { ot: 0.01 }); P(box(0.34, 0.08, 0.26, 1), strap, 0, 1.83, 0.12, { ot: 0.012 }); P(box(0.05, 0.03, 0.9, 1), strap, 0, 1.87, -0.42, { rx: -0.03, outline: false }); for (const s of [-1, 1]) P(new THREE.TorusGeometry(0.035, 0.009, 5, 10), brass, s * 0.1, 1.9, 0.12, NO); }
    P(box(0.23, 0.03, 0.05, 1), strap, 0, 2.52, 1.2, { rx: 0.5, outline: false }); P(box(0.2, 0.03, 0.03, 1), strap, 0, 2.31, 1.5, { rx: 0.7, outline: false }); for (const s of [-1, 1]) P(new THREE.CylinderGeometry(0.007, 0.007, 2.3, 4), strap, s * 0.16, 2.08, 0.5, { rx: Math.PI / 2 - 0.02, outline: false }); // reins
  }
  // coach station (v2.9): a covered wagon with its horse, a hitching post and a lantern sign. Local +z = the horse's end.
  coach(x, y, z, ry, cloth = 0xf2e6c8) {
    const g = new THREE.Group(), woodM = toonMat({ map: T.woodPlanks('#8a5a3a') }), darkM = beamM('#5a3a26'), clothM = toonMat({ color: cloth }), seam = toonMat({ color: shadeOf('#' + cloth.toString(16).padStart(6, '0'), 0.16) }), ironM = toonMat({ color: 0x4a4a50 }), brass = toonMat({ color: 0xc89a4a });
    const P = (geo, m, px, py, pz, op = {}) => this.piece(g, geo, m, px, py, pz, op.ry || 0, op), NO = { outline: false };
    // spoked wheels with iron tyres on two axles
    for (const wz of [-1.1, 1.0]) {
      P(cyl(0.06, 0.06, 2.5, 8, 1), darkM, 0, 0.62, wz, { rz: Math.PI / 2, ot: 0.015 });
      for (const sx of [-1, 1]) {
        const W = (geo, m, d = 0, op = {}) => { geo.rotateY(Math.PI / 2); P(geo, m, sx * (1.15 + d), 0.62, wz, op); };
        W(new THREE.TorusGeometry(0.55, 0.06, 6, 24), darkM, 0, { ot: 0.018 }); W(new THREE.TorusGeometry(0.61, 0.035, 5, 24), ironM, 0, { ot: 0.014 });
        for (let k = 0; k < 10; k++) { const sp = box(0.055, 0.44, 0.05, 1); sp.translate(0, 0.31, 0); sp.rotateZ(k / 10 * Math.PI * 2); W(sp, woodM, 0, { ot: 0.01 }); }
        const hub = new THREE.CylinderGeometry(0.12, 0.15, 0.26, 12); hub.rotateX(Math.PI / 2 * sx); W(hub, darkM, 0.02, { ot: 0.015 }); const cap = new THREE.SphereGeometry(0.075, 10, 6); cap.scale(1, 1, 0.7); W(cap, brass, 0.16, { ot: 0.01 });
      }
      for (const sx of [-0.72, 0.72]) for (let k = 0; k < 3; k++) P(box(0.1, 0.035, 0.95 - k * 0.24, 1), ironM, sx, 0.86 - k * 0.045, wz, NO); // leaf springs
    }
    P(box(0.14, 0.14, 3.0, 1), darkM, 0, 0.8, -0.05, { ot: 0.015 });
    // the box: planks between posts, iron corners, a step and a tailboard with chains
    P(box(1.96, 0.62, 3.34, 1), woodM, 0, 1.22, 0, { ot: 0.025 }); P(box(2.08, 0.1, 3.5, 1), darkM, 0, 0.93, 0, { ot: 0.018 }); P(box(2.12, 0.11, 3.54, 1), darkM, 0, 1.57, 0, { ot: 0.02 });
    for (const sx of [-1, 1]) { for (const pz of [-1.62, -0.8, 0, 0.8, 1.62]) { P(box(0.07, 0.62, 0.12, 1), darkM, sx * 1.0, 1.24, pz, { ot: 0.01 }); for (const by of [1.02, 1.46]) P(new THREE.SphereGeometry(0.022, 6, 4), ironM, sx * 1.045, by, pz, NO); } for (const pz of [-1.7, 1.7]) P(box(0.2, 0.3, 0.05, 1), ironM, sx * 0.93, 1.1, pz, NO); }
    P(box(1.5, 0.42, 0.07, 1), woodM, 0, 1.26, -1.73, { ot: 0.015 }); for (const sx of [-0.62, 0.62]) for (let k = 0; k < 4; k++) P(new THREE.TorusGeometry(0.035, 0.01, 4, 8), ironM, sx, 1.4 - k * 0.055, -1.79, { ry: k % 2 ? Math.PI / 2 : 0, outline: false });
    for (const sx of [-1, 1]) { P(box(0.36, 0.05, 0.3, 1), ironM, sx * 1.12, 0.62, 1.78, { ot: 0.01 }); P(box(0.04, 0.34, 0.04, 1), ironM, sx * 1.0, 0.78, 1.78, NO); }
    // the canvas roof: it sags a little between the hoops and is laced to the box
    { const nu = 16, nv = 20, p = [], uv = [], id = [], L = 3.1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * Math.PI, v = j / nv, sag = Math.abs(Math.sin(v * Math.PI * 3)) * 0.055, r = 1.08 - sag; p.push(Math.cos(a) * r, Math.sin(a) * r * 1.05, (v - 0.5) * L); uv.push(i / nu, v); if (i < nu && j < nv) { const q = j * (nu + 1) + i; id.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); } } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); c.setIndex(id); c.computeVertexNormals(); P(c, clothM, 0, 1.62, -0.12, { ot: 0.028 }); }
    { const back = new THREE.CircleGeometry(1.03, 20, 0, Math.PI); back.scale(1, 1.05, 1); back.rotateY(Math.PI); P(back, seam, 0, 1.62, -1.6, NO); const fr = new THREE.CircleGeometry(1.0, 20, 0, Math.PI); fr.scale(1, 1.04, 1); P(fr, tm('coachin', () => toonMat({ color: 0x3a2e2c })), 0, 1.62, 1.3, NO); }
    for (const hz of [-1.67, -0.64, 0.4, 1.43]) { const t = new THREE.TorusGeometry(1.09, 0.032, 5, 18, Math.PI); t.scale(1, 1.05, 1); P(t, seam, 0, 1.62, hz, { ot: 0.01 }); }
    for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) P(box(0.02, 0.16, 0.025, 1), darkM, sx * 1.075, 1.6, -1.5 + k * 0.35, NO);
    // the driver's seat, its back rest, foot board, whip and side lamps
    P(box(1.7, 0.1, 0.5, 1), woodM, 0, 1.92, 1.88, { ot: 0.018 }); P(box(1.6, 0.09, 0.42, 1), toonMat({ color: 0x8a3434 }), 0, 2.0, 1.88, { ot: 0.012 }); for (const sx of [-0.7, 0.7]) P(box(0.08, 0.36, 0.4, 1), darkM, sx, 1.72, 1.86, { ot: 0.012 }); P(box(1.7, 0.42, 0.06, 1), woodM, 0, 1.52, 2.32, { rx: -0.35, ot: 0.014 });
    for (const sx of [-1, 1]) { P(box(0.12, 0.18, 0.12, 1), toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.9 }), sx * 1.12, 1.86, 1.62, { ot: 0.014 }); P(new THREE.ConeGeometry(0.11, 0.1, 4), ironM, sx * 1.12, 2.0, 1.62, { ry: Math.PI / 4, outline: false }); }
    P(new THREE.CylinderGeometry(0.008, 0.018, 1.2, 5), darkM, 0.82, 2.4, 1.95, { rx: 0.25, outline: false });
    for (const sx of [-0.55, 0.55]) P(cyl(0.05, 0.035, 2.7, 7, 1), darkM, sx, 1.06, 3.05, { rx: Math.PI / 2 + 0.06, ot: 0.014 }); // shafts
    this.horse(g, 3.4);
    // hitching post with a lantern sign
    this.piece(g, box(0.16, 2.8, 0.16, 1), darkM, -1.9, 1.4, 2.2, 0, { ot: 0.02 });
    this.piece(g, box(0.9, 0.08, 0.08, 1), darkM, -1.55, 2.7, 2.2, 0, { ot: 0.015 });
    this.piece(g, box(0.7, 0.45, 0.06, 1), toonMat({ color: 0x2a5a8a }), -1.4, 2.35, 2.2, 0, { ot: 0.02 });
    this.piece(g, box(0.28, 0.34, 0.28, 1), toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.9 }), -1.9, 3.0, 2.2, 0, { ot: 0.02 });
    this.place(g, x, y, z, ry);
    const c = Math.cos(ry), sn = Math.sin(ry); const at = (lz) => [x + lz * sn, z + lz * c];
    const [ax, az] = at(1.3); this.collideBox(ax, az, 1.15, 3.1, ry, { h: 2.8 });
    this.collideCircle(x - 1.9 * c + 2.2 * sn, z + 1.9 * sn + 2.2 * c, 0.2);
  }
  barrel(x, y, z) {
    const g = new THREE.Group(), wd = beamM('#9a6a45'), iron = toonMat({ color: 0x4a4a54 }), P = (geo, m, py, op = {}) => this.piece(g, geo, m, 0, py, 0, 0, op);
    P(lathe([[0.37, 0], [0.42, 0.18], [0.455, 0.36], [0.47, 0.52], [0.455, 0.68], [0.42, 0.86], [0.37, 1.04], [0.33, 1.04], [0.33, 0.98]], 16, 1), wd, 0, { ot: 0.025 }); P(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 16), beamM('#7a5236'), 0.97, { outline: false }); for (const [yy, r] of [[0.14, 0.418], [0.32, 0.455], [0.72, 0.455], [0.9, 0.418]]) P(new THREE.CylinderGeometry(r, r, 0.06, 16, 1, true), iron, yy, { ot: 0.01 });
    this.place(g, x, y, z, x * 1.7 + z); this.collideCircle(x, z, 0.5);
  }
  crate(x, y, z, ry = 0, s = 1) {
    const g = new THREE.Group(), wd = beamM('#b07a4a'), fr = beamM('#8a5a3a'), nail = toonMat({ color: 0x4a4450 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    P(box(0.94 * s, 0.94 * s, 0.94 * s, 1), wd, 0, 0.49 * s, 0, 0, { ot: 0.02 }); const e = 0.46 * s, t = 0.11 * s, L = 1.0 * s, y0 = 0.5 * s;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { P(box(t, L, t, 1), fr, a * e, y0, b * e, 0, { ot: 0.014 }); P(box(L - t, t, t, 1), fr, 0, y0 + a * e, b * e, 0, { ot: 0.014 }); P(box(t, t, L - t, 1), fr, b * e, y0 + a * e, 0, 0, { ot: 0.014 }); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a), d = 0.475 * s; P(box(t * 0.9, 1.12 * s, 0.03 * s, 1), fr, sn * d, y0, c * d, a, { rz: k % 2 ? 0.78 : -0.78, outline: false }); for (const q of [-1, 1]) P(new THREE.SphereGeometry(0.022 * s, 5, 4), nail, sn * (e + t * 0.52) + c * q * 0.42 * s, y0 + q * 0.42 * s, c * (e + t * 0.52) - sn * q * 0.42 * s, 0, { outline: false, shadow: false }); }
    this.place(g, x, y, z, ry); this.collideBox(x, z, 0.55 * s, 0.55 * s, ry, { h: s, camera: false });
  }
  board(x, y, z, ry) {
    const g = new THREE.Group(), w = beamM('#8a5a3a'), dk = beamM('#5e3e2a'), rm = toonMat({ map: T.shingleTex('#7a4a3a') }), iron = toonMat({ color: 0x4a4450 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    for (const s of [-1, 1]) { P(box(0.17, 2.75, 0.17, 1), dk, s * 1.22, 1.37, 0, 0, { ot: 0.018 }); P(box(0.42, 0.22, 0.42, 1), toonMat({ map: T.stoneBlocks(this.theme.stone, 'well') }), s * 1.22, 0.1, 0, 0, { ot: 0.016 }); P(box(0.08, 0.6, 0.08, 1), dk, s * 1.02, 2.38, 0, 0, { rz: s * -0.75, outline: false }); }
    P(box(2.34, 1.42, 0.09, 1.6), w, 0, 1.68, 0, 0, { ot: 0.018 }); for (const yy of [0.95, 2.41]) P(box(2.5, 0.12, 0.15, 1), dk, 0, yy, 0, 0, { ot: 0.014 });
    for (const sz of [-1, 1]) P(box(2.95, 0.07, 0.56, 1.4), rm, 0, 2.82, sz * 0.2, 0, { rx: sz * 0.6, ot: 0.02 }); P(box(3.0, 0.1, 0.1, 1), dk, 0, 2.98, 0, 0, { ot: 0.014 });
    for (let i = 0; i < 7; i++) { const m = toonMat({ map: T.noticeTex(i), alphaTest: 0.4 }), px = -0.88 + (i % 4) * 0.58 + (i > 3 ? 0.27 : 0), py = i > 3 ? 1.32 : 1.98; P(new THREE.PlaneGeometry(0.42 + (i % 3) * 0.05, 0.52 + (i % 2) * 0.07), m, px, py + bump(i) * 0.06, 0.052 + i * 0.002, 0, { rz: (bump(i + 4) - 0.5) * 0.24, outline: false, shadow: false }); }
    P(box(0.05, 0.05, 0.3, 1), iron, 1.22, 2.0, 0.2, 0, { outline: false }); P(box(0.17, 0.24, 0.17, 1), toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.9 }), 1.22, 1.8, 0.34, 0, { ot: 0.014 }); P(new THREE.ConeGeometry(0.15, 0.12, 4), iron, 1.22, 1.98, 0.34, Math.PI / 4, { ot: 0.01 });
    this.place(g, x, y, z, ry); this.collideBox(x, z, 1.3, 0.2, ry, { h: 3, camera: false });
  }
  bench(x, y, z, ry) {
    const g = new THREE.Group(), w = beamM('#9a6a45'), iron = toonMat({ color: 0x3f3a48 }), P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    for (let i = 0; i < 4; i++) P(box(2.0, 0.055, 0.125, 1), w, 0, 0.55 - (i === 3 ? 0.012 : 0), -0.22 + i * 0.15, 0, { ot: 0.014 }); for (let i = 0; i < 3; i++) P(box(2.0, 0.115, 0.045, 1), w, 0, 0.76 + i * 0.15, -0.33 - i * 0.045, 0, { rx: -0.28, ot: 0.014 }); // slatted seat and back
    for (const s of [-1, 1]) { const q = s * 0.86; P(box(0.06, 0.55, 0.06, 1), iron, q, 0.27, 0.22, 0, { ot: 0.012 }); P(box(0.06, 1.18, 0.06, 1), iron, q, 0.58, -0.33, 0, { rx: -0.13, ot: 0.012 }); P(box(0.06, 0.05, 0.56, 1), iron, q, 0.5, -0.03, 0, { outline: false }); P(box(0.07, 0.05, 0.5, 1), w, q, 0.82, -0.02, 0, { ot: 0.012 }); P(box(0.05, 0.3, 0.05, 1), iron, q, 0.68, 0.2, 0, { outline: false }); P(new THREE.TorusGeometry(0.1, 0.02, 5, 10), iron, q, 0.3, -0.03, Math.PI / 2, { outline: false }); }
    this.place(g, x, y, z, ry); this.collideBox(x, z, 1.0, 0.35, ry, { h: 1, camera: false });
  }
  fence(x0, z0, x1, z1, heightAt) {
    const w = beamM('#9a7048'), rp = toonMat({ color: 0xc8ae80 }), len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.4)), ang = Math.atan2(z1 - z0, x1 - x0), sp = len / n, at = (i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n];
    for (let i = 0; i <= n; i++) {
      const [x, z] = at(i), y = heightAt(x, z), g = new THREE.Group(), v = bump(x * 3 + z), P = (geo, px, py, pz, op = {}, m = w) => this.piece(g, geo, m, px, py, pz, 0, op);
      P(new THREE.CylinderGeometry(0.095, 0.12, 1.24, 7), 0, 0.6, 0, { rz: (v - 0.5) * 0.08, ot: 0.02 }); P(new THREE.ConeGeometry(0.1, 0.12, 7), (0.5 - v) * 0.1, 1.27, 0, { rz: (v - 0.5) * 0.08, ot: 0.016 });
      if (i < n) { const [xb, zb] = at(i + 1), dy = heightAt(xb, zb) - y, a = Math.atan2(dy, sp), L = Math.hypot(sp, dy); for (const yy of [0.46, 0.92]) { P(new THREE.CylinderGeometry(0.05, 0.062, L + 0.16, 6).rotateZ(Math.PI / 2), sp / 2, yy + dy / 2 + (bump(x + yy) - 0.5) * 0.06, 0.09, { rz: a, ot: 0.016 }); P(new THREE.TorusGeometry(0.115, 0.022, 4, 8), 0, yy, 0.02, { rx: Math.PI / 2, outline: false, shadow: false }, rp); } }
      this.place(g, x, y, z, -ang);
    }
  }
  pillarRuin(x, y, z, h, s = 1) {
    const g = new THREE.Group(), m = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.05), 'ruin') }), plain = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.05), 'ruin') }), flu = toonMat({ map: T.fluteTex(lightOf(this.theme.stone, 0.06)) }), moss = toonMat({ color: mixHex(this.theme.stone, '#6a8a4a', 0.62) }), hs = x * 4.7 + z * 1.9, P = (geo, mt, px, py, pz, r = 0, op = {}) => this.piece(g, geo, mt, px, py, pz, r, op);
    P(box(1.36 * s, 0.26, 1.36 * s, 2), m, 0, 0.13, 0, 0, { ot: 0.025 }); P(lathe([[0.62 * s, 0.26], [0.64 * s, 0.34], [0.56 * s, 0.42], [0.52 * s, 0.46], [0.54 * s, 0.52], [0.46 * s, 0.58]], 14, 2), plain, 0, 0, 0, 0, { ot: 0.02 });
    // a fluted shaft in drums, each a little out of true; the top is broken off at a slant
    const n = Math.max(1, Math.round(h / 1.15)), dh = h / n; for (let i = 0; i < n; i++) { const q = new THREE.CylinderGeometry(0.43 * s, 0.45 * s, dh - 0.03, 20, 1), p = q.attributes.position, uv = q.attributes.uv, last = i === n - 1; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 3, uv.getY(k) * 0.5 + i * 0.31); for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)); if (last && p.getY(k) > 0) p.setY(k, p.getY(k) + Math.sin(a * 2 + hs) * 0.1 * s + (p.getX(k) + 0.3 * p.getZ(k)) * 0.75 - 0.12); } q.computeVertexNormals(); P(q, flu, (bump(hs + i) - 0.5) * 0.06 * s, 0.56 + dh * (i + 0.5), (bump(hs + i * 3) - 0.5) * 0.06 * s, bump(hs + i * 5) * 0.3, { ot: 0.024 }); }
    for (let i = 0; i < 3; i++) { const a = bump(hs + i) * 6.28, q = (0.18 + bump(hs + i * 7) * 0.2) * s; P(new THREE.IcosahedronGeometry(q, 0), plain, Math.cos(a) * 0.95 * s, q * 0.5, Math.sin(a) * 0.95 * s, a, { ot: 0.016 }); } P(new THREE.IcosahedronGeometry(0.34 * s, 1).scale(1.5, 0.3, 0.9), moss, 0.45 * s, 0.3, 0.42 * s, 0.6, { outline: false, shadow: false });
    this.place(g, x, y, z, bump(hs + 2) * 3); this.collideCircle(x, z, 0.65 * s);
  }

  // ---------------- landmark: the central spire
  spire(x, y, z, entranceAngle, opts = {}) {
    const g = new THREE.Group();
    const st = T.spireTex(); const shaftTex = st.clone(); shaftTex.needsUpdate = true; shaftTex.repeat.set(10, 30);
    const baseTex = T.stoneBlocks('#dfe3ec', 'spirebase').clone(); baseTex.needsUpdate = true; baseTex.repeat.set(16, 2);
    const shaftM = toonMat({ map: shaftTex, noCache: true }); const baseM = toonMat({ map: baseTex, noCache: true }); const goldM = toonMat({ color: 0xd9b24c });
    const baseR = opts.r || 20; const shaftH = opts.h || 300; const nRings = opts.rings || 8;
    this.piece(g, new THREE.CylinderGeometry(baseR + 2.5, baseR + 4, 2.2, 40), baseM, 0, 1.1, 0, 0, { ot: 0.08 });
    this.piece(g, new THREE.CylinderGeometry(baseR, baseR + 1, 16, 40), baseM, 0, 9, 0, 0, { ot: 0.08 });
    this.piece(g, new THREE.TorusGeometry(baseR + 0.2, 0.7, 6, 48), goldM, 0, 17, 0, 0, { rx: Math.PI / 2, ot: 0.06 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - entranceAngle), Math.cos(a - entranceAngle))) < 0.3) continue; this.piece(g, box(2.2, 20, 3.4, 4), baseM, Math.cos(a) * (baseR + 0.8), 10, Math.sin(a) * (baseR + 0.8), -a, { ot: 0.06 }); }
    const shaftR = baseR * 0.72;
    this.piece(g, new THREE.CylinderGeometry(shaftR * 0.8, shaftR, shaftH, 36, 1, false), shaftM, 0, 18 + shaftH / 2, 0, 0, { ot: 0.1, shadow: true });
    for (let k = 1; k < nRings; k++) this.piece(g, new THREE.TorusGeometry(shaftR * (1 - k * (0.2 / nRings)) + 0.3, 0.7, 6, 48), goldM, 0, 18 + k * (shaftH / nRings), 0, 0, { rx: Math.PI / 2, ot: 0.08 });
    this.piece(g, new THREE.ConeGeometry(shaftR * 0.95, shaftR * 1.6, 24), toonMat({ map: T.roofTiles('#3d5a9a') }), 0, 18 + shaftH + shaftR * 0.8, 0, 0, { ot: 0.08 });
    // entrance arch facing entranceAngle
    const ex = Math.cos(entranceAngle), ez = Math.sin(entranceAngle);
    const arch = new THREE.Group();
    this.piece(arch, box(3, 12, 3, 3), baseM, -6, 6, 0); this.piece(arch, box(3, 12, 3, 3), baseM, 6, 6, 0);
    this.piece(arch, box(15, 3, 3.4, 3), baseM, 0, 13, 0); this.piece(arch, box(15.6, 0.6, 3.8, 3), goldM, 0, 14.6, 0);
    const doorM = new THREE.MeshBasicMaterial({ map: T.portalTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: opts.doorColor || 0x9fd0ff });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(9, 11.4), doorM); door.position.set(0, 5.8, 0.2); arch.add(door);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(9, 11.4), new THREE.MeshBasicMaterial({ color: 0x1a1830 })); dark.position.set(0, 5.8, -0.4); arch.add(dark);
    arch.position.set(ex * (baseR + 1.6), 0, ez * (baseR + 1.6)); arch.rotation.y = -entranceAngle + Math.PI / 2;
    g.add(arch);
    this.anims.push({ type: 'portal', mesh: door, slow: true });
    // floating rings
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(shaftR + 5 + k * 3.5, 0.35, 6, 64), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.55 }));
      ring.position.y = 30 + k * Math.max(14, shaftH * 0.25); ring.rotation.x = Math.PI / 2 + (k - 1) * 0.12; g.add(ring);
      this.anims.push({ type: 'ring', mesh: ring, speed: 0.05 + k * 0.03 });
    }
    this.place(g, x, y, z, 0);
    this.collideCircle(x, z, baseR + 3.5, shaftH + 40);
    return { group: g, door, entrance: [x + ex * (baseR + 4), z + ez * (baseR + 4)] };
  }

  // ---------------- the country (v2.2): row houses, the outer wall and the royal castle
  // simplified town house for the city blocks (no collider of its own: each block gets one box); front = local +z
  rowHouse(x, y, z, ry, o = {}) {
    const th = this.theme, st = th.style; const g = new THREE.Group();
    const w = o.w || 10, d = o.d || 8, h = 4, floors = o.floors || 2, H = h * floors;
    const { wallM, roofM, winM, roofK } = this.facade(o, x, z);
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    const doorM = toonMat({ map: T.doorTex() });
    this.piece(g, box(w + 0.2, 0.8, d + 0.2, 3), stoneM, 0, 0.4, 0, 0, { ot: 0.03 });
    this.piece(g, box(w, H, d, 4.2), wallM, 0, 0.8 + H / 2, 0);
    const rh = (o.roofH || d * 0.42) * roofK, top = 0.8 + H, hs = x * 7.3 + z * 13.1, fl = !!st && ((st.extras || []).includes('flowers') || st.key === 'lacquer'); const { roof, gable } = gableRoof(d, w, rh, 0.5);
    this.piece(g, roof, roofM, 0, top, 0, Math.PI / 2, { ot: 0.06 });
    this.piece(g, gable, wallM, 0, top, 0, Math.PI / 2, { outline: false });
    const n = Math.max(2, Math.round(w / 3.4)); const doorAtI = this.rng.int(0, n - 1);
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / n);
      if (f === 0 && i === doorAtI) { this.piece(g, new THREE.PlaneGeometry(1.4, 2.3), doorM, wx, 0.8 + 1.15, d / 2 + 0.03, 0, { outline: false, shadow: false }); doorAt(this, g, st, roofM, stoneM, wx, 0.8, d / 2, 1.4, 2.3, { cheap: true, steps: 2 }); }
      else windowAt(this, g, st, winM, wx, 0.8 + f * h + 2.2, d / 2 + 0.03, 0, { cheap: true, house: hs, flowers: fl && bump(hs + f * 3 + i * 7) < 0.4 });
    }
    if (st) for (let f = 1; f < floors; f++) this.piece(g, box(w + 0.06, 0.2, 0.14, 1), beamM(st.trim), 0, 0.8 + f * h, d / 2 + 0.05, 0, { ot: 0.02 });
    roofTrim(this, g, st, roofM, w, d, rh, top, 0.5, { cheap: true });
    if (rh > 2.2 && bump(hs + 0.7) < 0.45) for (const q of w > 10.5 ? [-1, 1] : [0]) dormerAt(this, g, st, wallM, roofM, winM, q * w * 0.24, d, rh, top);
    if (o.chimney) chimneyAt(this, g, stoneM, w * 0.3, top - 0.4, -d * 0.15, 0.9, rh + 1.1, { cheap: true });
    if (st) styleTrim(this, g, st, { w, d, H, base: 0.8, rh, over: 0.5, doorX: -w / 2 + (doorAtI + 0.5) * (w / n), doorW: 1.4, seed: x * 7 + z * 13, light: false, cheap: true });
    this.place(g, x, y, z, ry);
    return 0.8 + H + rh;
  }
  // straight curtain wall along x (at fixed z) with towers; gaps = [[centreX, halfWidth]] get a gatehouse
  wallLine(x0, x1, z, gaps, heightAt) {
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone, 'wall') }), pale = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.14), 'wallT') }); const H = 7.5, TH = 2.6;
    const roofA = toonMat({ map: T.roofTiles('#3d5a9a') }), roofB = toonMat({ map: T.roofTiles('#c8553d') });
    const cuts = [x0]; for (const [gx, hw] of gaps) cuts.push(gx - hw, gx + hw); cuts.push(x1); cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) {
      const a = cuts[i], b = cuts[i + 1]; const n = Math.max(1, Math.round((b - a) / 14));
      for (let k = 0; k < n; k++) {
        const sa = a + (b - a) * k / n, sb = a + (b - a) * (k + 1) / n, len = sb - sa + 0.3, cx = (sa + sb) / 2; const gy = heightAt ? Math.min(heightAt(cx, z), 0.5) : 0;
        const g = new THREE.Group(); wallSeg(this, g, stoneM, len, H, TH, { pale }); this.place(g, cx, gy, z, 0);
        this.collideBox(cx, z, len / 2, TH / 2 + 0.2, 0, { h: H + 2 });
        if (k % 4 === 0 && k > 0) { const t = new THREE.Group(); towerAt(this, t, stoneM, 0, 0, 0, 3.0, H + 4, roofA, { pale }); this.place(t, sa, gy, z, 0); this.collideCircle(sa, z, 3.1, H + 8); }
      }
    }
    for (const [gx, hw] of gaps) {
      const gy = heightAt ? Math.min(heightAt(gx, z), 0.5) : 0;
      const g = new THREE.Group();
      for (const sx of [-1, 1]) {
        towerAt(this, g, stoneM, sx * (hw + 2.2), 0, 0, 3.55, H + 7, roofB, { pale, seg: 18, flag: '#c8553d', bands: [3.2, H + 1.2], turn: 0.5 });
        const ban = toonMat({ map: T.bannerTex('#c8553d', '#f2d27a'), side: THREE.DoubleSide, noCache: true });
        for (const sz of [-1, 1]) bannerAt(this, g, ban, sx * (hw + 2.2), 6.1, sz * 3.85, 1.6, 3.8);
      }
      this.piece(g, box(hw * 2 + 2, 3.2, TH + 1.2, 3), stoneM, 0, H + 1.6, 0, 0, { ot: 0.05 }); this.piece(g, box(hw * 2 - 1, 0.26, TH + 1.7, 2), pale, 0, H + 0.3, 0, 0, { ot: 0.025 }); this.piece(g, box(hw * 2 - 1, 0.3, TH + 1.8, 2), pale, 0, H + 2.95, 0, 0, { ot: 0.025 });
      for (let c = -2; c <= 2; c++) for (const sz of [-1, 1]) { if (Math.abs(c) === 2) continue; this.piece(g, box(1.15, 1.2, 0.6, 2), stoneM, c * 2.1, H + 3.7, sz * (TH / 2 + 0.45), 0, { ot: 0.026 }); this.piece(g, box(1.32, 0.17, 0.78, 1.6), pale, c * 2.1, H + 4.38, sz * (TH / 2 + 0.45), 0, { ot: 0.02 }); }
      gateArch(this, g, stoneM, 0, 0, hw - 1.45, 4.6, H + 0.1, TH + 0.8, { pale, crest: H + 1.7 });
      this.place(g, gx, gy, z, 0);
      for (const sx of [-1, 1]) this.collideCircle(gx + sx * (hw + 2.2), z, 3.7, H + 12);
    }
  }
  // curved curtain wall: straight segments along a circle (centre cx, cz, radius r) from angle a0 to a1 (radians,
  // measured from +x towards +z), with a tower at both ends and every 4th joint
  wallArc(cx, cz, r, a0, a1, heightAt) {
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone, 'wall') }), pale = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.14), 'wallT') }); const H = 7.5, TH = 2.6;
    const roofA = toonMat({ map: T.roofTiles('#3d5a9a') });
    const n = Math.max(1, Math.round(Math.abs(a1 - a0) * r / 14));
    const pt = (k) => { const a = a0 + (a1 - a0) * k / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
    const tower = (x, z) => { const gy = heightAt ? Math.min(heightAt(x, z), 0.5) : 0; const t = new THREE.Group(); towerAt(this, t, stoneM, 0, 0, 0, 3.0, H + 4, roofA, { pale }); this.place(t, x, gy, z, 0); this.collideCircle(x, z, 3.1, H + 8); };
    for (let k = 0; k < n; k++) {
      const [ax, az] = pt(k), [bx, bz] = pt(k + 1); const len = Math.hypot(bx - ax, bz - az) + 0.5, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const ry = Math.atan2(-(bz - az), bx - ax); const gy = heightAt ? Math.min(heightAt(mx, mz), 0.5) : 0;
      const g = new THREE.Group(); wallSeg(this, g, stoneM, len, H, TH, { pale });
      this.place(g, mx, gy, mz, ry);
      this.collideBox(mx, mz, len / 2, TH / 2 + 0.2, ry, { h: H + 2 });
      if (k % 4 === 0) tower(ax, az);
    }
    const [ex, ez] = pt(n); tower(ex, ez);
  }
  // the royal castle: curtain wall with corner towers, gatehouse and a tall keep; front (gate) = local +z
  castle(x, y, z, ry) {
    const th = this.theme; const g = new THREE.Group();
    const stoneM = toonMat({ map: T.stoneBlocks('#dcd6cc', 'castle') }), darkM = toonMat({ map: T.stoneBlocks(th.stone, 'castle2') }), pale = toonMat({ map: T.stoneBlocks('#eee9e0', 'castleT') });
    const roofM = toonMat({ map: T.roofTiles('#3d5a9a') }), roofR = toonMat({ map: T.roofTiles('#c8553d') }), goldM = toonMat({ color: 0xd9b24c });
    const winM = toonMat({ map: T.windowTex(), emissive: 0x2a1a00 }), lanM = toonMat({ map: T.glassTex(false), emissive: 0x1a2446 });
    const W = 92, D = 72, WH = 10, gateHW = 5, P = (geo, m, px, py, pz, r = 0, op = {}) => this.piece(g, geo, m, px, py, pz, r, op);
    const cos = Math.cos(ry), sin = Math.sin(ry); const wp = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    const wall = (lx, lz, len, rot) => {
      const n = Math.max(1, Math.round(len / 16)), sl = len / n; for (let k = 0; k < n; k++) { const o = -len / 2 + (k + 0.5) * sl; wallSeg(this, g, darkM, sl + 0.05, WH, 2.8, { pale, x: lx + (rot ? 0 : o), z: lz + (rot ? o : 0), rot }); }
      const [cx, cz] = wp(lx, lz); this.collideBox(cx, cz, len / 2, 1.7, ry + rot, { h: WH + 2 });
    };
    wall(0, -D / 2, W, 0); wall(-W / 2, 0, D, Math.PI / 2); wall(W / 2, 0, D, Math.PI / 2);
    const seg = (W / 2 - gateHW - 4); for (const sx of [-1, 1]) wall(sx * (gateHW + 4 + seg / 2), D / 2, seg, 0);
    for (const [cx, cz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
      towerAt(this, g, stoneM, cx, 0, cz, 4.8, WH + 8, roofM, { pale, seg: 22, roofH: 7.6, flag: '#3d5a9a', bands: [4, WH + 1.5] });
      const [px, pz] = wp(cx, cz); this.collideCircle(px, pz, 5.2, WH + 14);
    }
    // gatehouse
    const ban = toonMat({ map: T.bannerTex('#3d5a9a', '#f2d27a'), side: THREE.DoubleSide, noCache: true });
    for (const sx of [-1, 1]) { towerAt(this, g, stoneM, sx * (gateHW + 2), 0, D / 2, 3.65, WH + 6, roofR, { pale, seg: 18, roofH: 6, flag: '#c8553d', bands: [3.6, WH + 1] }); bannerAt(this, g, ban, sx * (gateHW + 2), 7.2, D / 2 + 4.0, 2, 5.2); const [px, pz] = wp(sx * (gateHW + 2), D / 2); this.collideCircle(px, pz, 3.9, WH + 10); }
    P(box(gateHW * 2 + 2, 4, 4, 3), stoneM, 0, WH + 0.5, D / 2, 0, { ot: 0.05 }); for (const yy of [WH - 0.9, WH + 2.4]) P(box(gateHW * 2 - 1.4, 0.3, 4.6, 2), pale, 0, yy, D / 2, 0, { ot: 0.025 }); for (const c of [-1, 0, 1]) for (const sz of [-1, 1]) { P(box(1.3, 1.3, 0.7, 2), stoneM, c * 2.4, WH + 3.2, D / 2 + sz * 1.95, 0, { ot: 0.026 }); P(box(1.5, 0.18, 0.9, 1.6), pale, c * 2.4, WH + 3.94, D / 2 + sz * 1.95, 0, { ot: 0.02 }); }
    gateArch(this, g, stoneM, 0, D / 2, gateHW - 1.75, 5.2, 8.6, 3.6, { pale, crest: WH + 0.8 });
    // keep
    const kz = -8;
    P(box(40, 20, 26, 4), stoneM, 0, 10, kz, 0, { ot: 0.07 }); P(box(41, 2.2, 27, 3), darkM, 0, 1.1, kz, 0, { ot: 0.04 }); P(box(41.2, 0.3, 27.2, 2), pale, 0, 2.3, kz, 0, { ot: 0.03 }); P(box(40.5, 0.35, 26.5, 2), pale, 0, 10.6, kz, 0, { ot: 0.03 }); P(box(41.2, 0.5, 27.2, 2), pale, 0, 19.7, kz, 0, { ot: 0.035 });
    for (const [n, lx, lz, r] of [[11, 34, 13.4, 0], [11, 34, -13.4, 0], [7, 20, 20.4, 1], [7, 20, -20.4, 1]]) for (let i = 0; i < n; i++) { const o = -lx / 2 + (i + 0.5) * lx / n, px = r ? lz : o, pz = r ? kz + o : kz + lz; P(box(1.5, 1.5, 0.7, 2), stoneM, px, 20.7, pz, r ? Math.PI / 2 : 0, { ot: 0.03 }); P(box(1.75, 0.2, 0.95, 1.6), pale, px, 21.55, pz, r ? Math.PI / 2 : 0, { ot: 0.022 }); } // the parapet of the lower hall
    for (let i = 0; i < 26; i++) P(box(0.5, 0.8, 0.6, 1.6), pale, -19 + i * 1.52, 19.1, kz + 13.2, 0, { outline: false });
    P(box(26, 12, 18, 4), stoneM, 0, 26, kz, 0, { ot: 0.07 }); P(box(26.7, 0.4, 18.7, 2), pale, 0, 31.6, kz, 0, { ot: 0.03 });
    const r1 = gableRoof(18, 26, 7, 0.6); P(r1.roof, roofM, 0, 32, kz, Math.PI / 2, { ot: 0.07 }); P(r1.gable, stoneM, 0, 32, kz, Math.PI / 2, { outline: false }); P(new THREE.CylinderGeometry(0.3, 0.3, 27.4, 8).rotateZ(Math.PI / 2), goldM, 0, 39.3, kz, 0, { ot: 0.03 });
    for (const [cx, cz] of [[-20, kz - 13], [20, kz - 13], [-20, kz + 13], [20, kz + 13]]) towerAt(this, g, stoneM, cx, 0, cz, 3.1, 28, roofM, { pale, seg: 16, roofH: 8.4, flag: '#3d5a9a', bands: [10.6, 19.6] });
    towerAt(this, g, stoneM, 0, 30, kz, 5.3, 22, roofR, { pale, seg: 22, roofH: 14.5, flag: '#c8553d', bands: [11, 16] }); P(new THREE.TorusGeometry(5.95, 0.3, 6, 36), goldM, 0, 51.4, kz, 0, { rx: Math.PI / 2, ot: 0.04 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4 * 0; P(new THREE.PlaneGeometry(1.7, 3.4), lanM, Math.sin(a) * 5.36, 44.4, kz + Math.cos(a) * 5.36, a, { outline: false, shadow: false }); for (const q of [-1, 1]) P(box(0.3, 3.4, 0.3, 1.4), pale, Math.sin(a) * 5.3 + Math.cos(a) * q * 0.98, 44.3, kz + Math.cos(a) * 5.3 - Math.sin(a) * q * 0.98, a, { ot: 0.02 }); }
    // buttresses between tall windows; the great door under a pointed porch, steps, and banners beside it
    for (let i = 0; i < 7; i++) { if (i === 3) continue; const bx = -18 + i * 6; P(box(1.1, 14, 1.2, 2.4), stoneM, bx, 7, kz + 13.5, 0, { ot: 0.035 }); P(box(1.3, 0.3, 1.9, 1.6), pale, bx, 14.2, kz + 13.4, 0, { rx: 0.62, ot: 0.024 }); P(box(1.4, 2.4, 1.6, 2), darkM, bx, 1.2, kz + 13.6, 0, { ot: 0.03 }); }
    for (let i = 0; i < 6; i++) { const wx = -15 + i * 6; P(new THREE.PlaneGeometry(1.5, 3.6), lanM, wx, 15.2, kz + 13.05, 0, { outline: false, shadow: false }); for (const q of [-1, 1]) P(box(0.26, 3.2, 0.26, 1.4), pale, wx + q * 0.86, 14.9, kz + 13.05, 0, { outline: false }); P(box(2.2, 0.26, 0.5, 1.4), pale, wx, 13.3, kz + 13.15, 0, { ot: 0.02 }); P(box(2.2, 0.3, 0.4, 1.4), pale, wx, 17.1, kz + 13.12, 0, { ot: 0.02 }); if (Math.abs(wx) > 4) windowAt(this, g, null, winM, wx, 6.6, kz + 13.04, 0, { w: 1.5, h: 2.4, shut: false }); }
    for (const sx of [-1, 1]) for (const zz of [-6, 0, 6]) for (const yy of [6.6, 15.2]) windowAt(this, g, null, winM, sx * 20.04, yy, kz + zz, sx * Math.PI / 2, { w: 1.4, h: 2.4, shut: false }); for (let i = 0; i < 5; i++) for (const sz of [-1, 1]) windowAt(this, g, null, winM, -10 + i * 5, 26.6, kz + sz * 9.04, sz > 0 ? 0 : Math.PI, { w: 1.4, h: 2.4, shut: false });
    P(new THREE.PlaneGeometry(4.5, 6), toonMat({ map: T.doorTex() }), 0, 3.5, kz + 13.56, 0, { outline: false, shadow: false }); P(box(5.6, 7.2, 1.0, 3), stoneM, 0, 3.6, kz + 13.04, 0, { ot: 0.03 }); for (const s of [-1, 1]) { P(lathe([[0.6, 0], [0.6, 0.5], [0.4, 0.8], [0.36, 6.0], [0.58, 6.4], [0.58, 6.9]], 12, 2), pale, s * 3.1, 0.4, kz + 14.6, 0, { ot: 0.03 }); P(new THREE.TorusGeometry(0.42, 0.07, 5, 14), goldM, s * 3.1, 1.3, kz + 14.6, 0, { rx: Math.PI / 2, ot: 0.012 }); bannerAt(this, g, ban, s * 6.0, 9.4, kz + 14.4, 1.7, 5.4); }
    { const pr = gableRoof(6.6, 2.6, 2.2, 0.3); P(pr.roof, roofM, 0, 7.4, kz + 14.2, 0, { ot: 0.05 }); P(pr.gable, stoneM, 0, 7.4, kz + 14.4, 0, { outline: false }); P(new THREE.OctahedronGeometry(0.42, 0), goldM, 0, 8.3, kz + 15.75, 0, { ot: 0.02 }); } for (let i = 0; i < 3; i++) P(box(9.4 - i * 1.1, 0.18, 4.2 - i * 0.9, 2.4), pale, 0, 0.09 + i * 0.18, kz + 15.2 - i * 0.3, 0, { ot: 0.025 });
    { const [px, pz] = wp(0, kz); this.collideBox(px, pz, 22, 15, ry, { h: 40 }); }
    this.place(g, x, y, z, ry);
    return { gate: wp(0, D / 2 + 6), keepFront: wp(0, kz + 18) };
  }
  // finalise: merge static meshes per material, add outlines
  batch(o) { return batchPieces(this.root, o); }
}
