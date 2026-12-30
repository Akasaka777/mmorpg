// Joins the many small pieces of buildings and props into a few meshes (v0.7). A detailed house has some 150 pieces, so:
//  - the colour of a material is baked into the points, and so is which painting it wears (pack.js, v0.17.1): one mesh serves nearly all;
//  - pieces are gathered by place, so what is behind the camera is not drawn at all;
//  - pieces are gathered by size: hinges and flower pots are drawn up close only, and outlines not beyond what the eye can see.
//  - what throws a shadow and what does not share a mesh: its casters come first, and the shadows are drawn from those alone (v0.17.1).
// Several roots can be joined together. coarse: large pieces are gathered over tiles that many times as wide; far: they too are shown
// within the range of the settings only (instead of always).
// The returned group carries userData.lod = [{ g, x0, x1, z0, z1, d }]: the game shows g while the player is within d metres.
import * as THREE from 'three';
import { outlineMat, addOutline, gradientMap } from '../render/toon.js';
import { inkOf, meanOf } from '../render/cel.js';
import { skin } from '../model/mesh.js';
import { packed } from '../render/pack.js';

//             radius up to, tile, seen up to, outline seen up to (metres)
const SIZES = [[0.25, 48, 38, 38], [0.6, 72, 70, 70], [1.3, 96, 135, 95], [14, 150, 0, 170], [1e9, 0, 0, 0]];
const looks = new Map(), own = THREE.Material.prototype.onBeforeCompile;
const plain = (m) => m.onBeforeCompile === own && !m.vertexColors && !m.userData.live;
function lookKey(m) { return plain(m) ? [m.map ? m.map.uuid : '', m.emissive.getHex(), m.emissiveIntensity, m.transparent ? m.opacity : 1, m.side, m.alphaTest, m.depthWrite ? 1 : 0, m.polygonOffset ? m.polygonOffsetFactor : ''].join() : m.uuid; }
function lookMat(m, key) { if (!plain(m)) return m; if (!looks.has(key)) { const c = m.clone(); c.color.set(0xffffff); c.vertexColors = true; c.gradientMap = gradientMap(); looks.set(key, c); } return looks.get(key); }

let hullMaterial = null;
function hullMat() { // the outline of toon.js, with the thickness given per point
  if (hullMaterial) return hullMaterial; const m = hullMaterial = outlineMat(0x2a1f2b, 1).clone(); m.vertexShader = m.vertexShader.replace('uniform float thickness;', 'uniform float thickness; attribute float aThick; attribute vec3 aInk; varying vec3 vInk;').replace('void main() {', 'void main() { vInk = aInk;').replace('float t = thickness *', 'float t = thickness * aThick *'); m.fragmentShader = m.fragmentShader.replace('uniform vec3 color;', 'varying vec3 vInk;').replace('vec4(color, 1.0)', 'vec4(vInk, 1.0)'); return m;
}

// the plain numbers of an attribute, w per point
const raw = (a, w) => { if (!a) return null; if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute && a.itemSize === w) return a.array; const A = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) for (let k = 0; k < w; k++) A[i * w + k] = a.getComponent(i, k); return A; };
const _v = new THREE.Vector3(), _n = new THREE.Matrix3();
export function batchPieces(roots, { lod = true, coarse = 1, far = false } = {}) {
  roots = Array.isArray(roots) ? roots : [roots]; for (const r of roots) r.updateMatrixWorld(true); const keep = [], cells = new Map();
  const cellAt = (s, T, cx, cz) => { const ck = s + ':' + (T ? T + ':' + Math.floor(cx / T) + ',' + Math.floor(cz / T) : ''); let c = cells.get(ck); if (!c) cells.set(ck, (c = { s, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, looks: new Map(), hulls: [] })); return c; };
  for (const root of roots) root.traverse((o) => {
    if (!o.isMesh || o.userData.noBatch) return; if (Array.isArray(o.material) || !o.material.isMeshToonMaterial) { keep.push(o); return; }
    const geo = o.geometry, pa = geo.attributes.position, n = pa.count, e = o.matrixWorld.elements, P = new Float32Array(n * 3), p0 = raw(pa, 3); if (!geo.attributes.normal) geo.computeVertexNormals();
    let I = geo.index ? geo.index.array : null; if (!I) { I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; }
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { const a = i * 3, x = p0[a], y = p0[a + 1], z = p0[a + 2], X = P[a] = e[0] * x + e[4] * y + e[8] * z + e[12], Y = P[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13], Z = P[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; }
    if (o.matrixWorld.determinant() < 0) { I = Uint32Array.from(I); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } }
    const r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let s = 0; while (r > SIZES[s][0]) s++; if (!lod) s = 4; else if (I.length <= 6 && s < 3 && r > 0.4) s = 3; // (a window is only two triangles: it stays)
    const T = SIZES[s][1], c = cellAt(s, s === 3 ? T * coarse : T, cx, cz), h = o.userData.outline ? cellAt(s, T, cx, cz) : c;
    for (const q of h === c ? [c] : [c, h]) { q.x0 = Math.min(q.x0, x0); q.x1 = Math.max(q.x1, x1); q.z0 = Math.min(q.z0, z0); q.z1 = Math.max(q.z1, z1); }
    const shadow = o.castShadow && r > 0.16, pk = packed(o.material, shadow), base = pk ? pk.mat.uuid : lookKey(o.material), key = base; if (!c.looks.has(key)) c.looks.set(key, { mat: pk ? pk.mat : lookMat(o.material, base), list: [] });
    c.looks.get(key).list.push({ P, I, pk, shadow, geo, normal: _n.getNormalMatrix(o.matrixWorld).clone(), color: o.material.color, own: o.material.vertexColors ? raw(geo.attributes.color, 3) : null }); // (own: colours painted on the points of the piece itself)
    if (o.userData.outline) { const S = skin({ P: pa.array.length === n * 3 && !pa.isInterleavedBufferAttribute ? pa.array : P, I }), W = new Float32Array(S.P.length), N = S.N, m = _n.elements; const loc = S.P; for (let i = 0; i < loc.length; i += 3) { const x = loc[i], y = loc[i + 1], z = loc[i + 2]; W[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; _v.set(m[0] * N[i] + m[3] * N[i + 1] + m[6] * N[i + 2], m[1] * N[i] + m[4] * N[i + 1] + m[7] * N[i + 2], m[2] * N[i] + m[5] * N[i + 1] + m[8] * N[i + 2]).normalize(); N[i] = _v.x; N[i + 1] = _v.y; N[i + 2] = _v.z; } const t = meanOf(o.material.map), q = o.material.color; h.hulls.push({ P: W, N, I: S.I, ot: o.userData.ot || 0.035, ink: inkOf(q.r * t[0], q.g * t[1], q.b * t[2]) }); }
  });
  const out = new THREE.Group(); out.name = 'static'; const L = out.userData.lod = [];
  const put = (c, meshes, d, range) => { if (!meshes.length) return; let g = out; if (range) { g = new THREE.Group(); g.name = 'place'; g.still = true; out.add(g); L.push({ g, x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 }); } else if (d) { g = new THREE.Group(); g.name = 'detail'; g.still = true; out.add(g); L.push({ g, x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, d, detail: true }); } for (const m of meshes) g.add(m); };
  for (const c of cells.values()) {
    const [, , d, dh] = SIZES[c.s], hull = c.hulls.length ? [hullMesh(c.hulls)] : [], solid = [...c.looks.values()].map(solidMesh);
    if (d && d === dh) put(c, [...solid, ...hull], d); else { put(c, solid, d, far && c.s === 3); put(c, hull, dh); }
  }
  // keep non-toon meshes (water, portals, multi-material signs) as they are
  for (const k of keep) { const wm = k.matrixWorld.clone(); k.parent.remove(k); k.matrix.copy(wm); k.matrix.decompose(k.position, k.quaternion, k.scale); out.add(k); if (Array.isArray(k.material) && k.userData.outline) addOutline(k, k.userData.ot); }
  return out;
}

const attr = (A, w, norm) => new THREE.BufferAttribute(A, w, norm);
function indices(list, nv, ni) { const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0; for (const p of list) { const J = p.I; for (let k = 0; k < J.length; k++) I[i + k] = J[k] + v; v += p.P.length / 3; i += J.length; } return attr(I, 1); }
const allOf = (_, __, ___, ____, g) => g.setDrawRange(0, Infinity);
function solidMesh({ mat, list }) {
  let nv = 0, ni = 0, ns = 0; list = [...list.filter((p) => p.shadow), ...list.filter((p) => !p.shadow)]; for (const p of list) { nv += p.P.length / 3; ni += p.I.length; if (p.shadow) ns += p.I.length; } const pack = !!mat.userData.pack, bake = pack || plainColour(mat), aPack = pack ? new Uint8Array(nv * 4) : null, pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), uv = new Float32Array(nv * 2), col = bake ? new Uint16Array(nv * 4) : null; let v = 0;
  for (const { P, pk, geo, normal, color, own } of list) {
    const n = P.length / 3, N = raw(geo.attributes.normal, 3), U = raw(geo.attributes.uv, 2), m = normal.elements, r = color.r * 65535, g = color.g * 65535, b = color.b * 65535; pos.set(P, v * 3);
    for (let i = 0; i < n; i++) { const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], X = m[0] * x + m[3] * y + m[6] * z, Y = m[1] * x + m[4] * y + m[7] * z, Z = m[2] * x + m[5] * y + m[8] * z, l = 32767 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1), a = (v + i) * 4; nor[a] = X * l; nor[a + 1] = Y * l; nor[a + 2] = Z * l; if (U) { uv[(v + i) * 2] = U[i * 2]; uv[(v + i) * 2 + 1] = U[i * 2 + 1]; if (pk) { uv[(v + i) * 2] = U[i * 2] * pk.ku + pk.ou; uv[(v + i) * 2 + 1] = U[i * 2 + 1] * pk.kv + pk.ov; } } if (pk) { aPack[a] = pk.layer; aPack[a + 1] = pk.glow; aPack[a + 2] = pk.once; } if (col) { const q = i * 3; col[a] = own ? Math.min(65535, r * own[q]) : r; col[a + 1] = own ? Math.min(65535, g * own[q + 1]) : g; col[a + 2] = own ? Math.min(65535, b * own[q + 2]) : b; col[a + 3] = 65535; } }
    v += n;
  }
  const g = new THREE.BufferGeometry(); g.setIndex(indices(list, nv, ni)); g.setAttribute('position', attr(pos, 3)); g.setAttribute('normal', attr(nor, 4, true)); g.setAttribute('uv', attr(uv, 2)); if (col) g.setAttribute('color', attr(col, 4, true)); if (pack) g.setAttribute('aPack', attr(aPack, 4));
  const m = new THREE.Mesh(g, mat); m.still = true; m.castShadow = ns > 0; m.receiveShadow = true; if (ns && ns < ni) { m.onBeforeShadow = (_, __, ___, ____, q) => q.setDrawRange(0, ns); m.onAfterShadow = allOf; } return m;
}
const plainColour = (m) => m.vertexColors && m.onBeforeCompile === own;
function hullMesh(list) {
  let nv = 0, ni = 0; for (const p of list) { nv += p.P.length / 3; ni += p.I.length; } const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), th = new Float32Array(nv), ink = new Uint16Array(nv * 4); let v = 0;
  for (const p of list) { const n = p.P.length / 3; pos.set(p.P, v * 3); for (let i = 0; i < n; i++) { const a = (v + i) * 4, b = i * 3; nor[a] = p.N[b] * 32767; nor[a + 1] = p.N[b + 1] * 32767; nor[a + 2] = p.N[b + 2] * 32767; th[v + i] = p.ot; ink[a] = p.ink[0] * 65535; ink[a + 1] = p.ink[1] * 65535; ink[a + 2] = p.ink[2] * 65535; } v += n; }
  const g = new THREE.BufferGeometry(); g.setIndex(indices(list, nv, ni)); g.setAttribute('position', attr(pos, 3)); g.setAttribute('normal', attr(nor, 4, true)); g.setAttribute('aThick', attr(th, 1)); g.setAttribute('aInk', attr(ink, 4, true)); const o = new THREE.Mesh(g, hullMat()); o.still = true; o.raycast = () => {}; return o;
}
