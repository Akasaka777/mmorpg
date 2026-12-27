// Fast mesh plumbing for the model builder (v0.7): parts are kept as plain typed arrays { P, N, I, K } (points, normals, triangle
// indices, contact shade per point), joined once at the end. A townsperson has some 200 parts and 35,000 triangles, and a town
// builds twenty of them while it loads, so nothing in here goes through strings or per-vertex objects.
import * as THREE from 'three';
import { inkOf } from '../render/cel.js';

const WHITE = [1, 1, 1]; // (the colour of a painted part is in its picture)
// joins equal rows of whole numbers (w per row): returns the row's number among the different ones, and how many there are
function distinct(Q, w, n) {
  let size = 16; while (size < n * 2) size <<= 1; const mask = size - 1, table = new Int32Array(size).fill(-1), id = new Int32Array(n), first = new Int32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    const a = i * w; let h = 0; for (let k = 0; k < w; k++) h = Math.imul(h ^ Q[a + k], 0x5bd1e995) ^ (h >>> 13); h = (h ^ (h >>> 15)) & mask;
    for (;;) { const t = table[h]; if (t < 0) { table[h] = m; first[m] = i; id[i] = m++; break; } const b = first[t] * w; let k = 0; while (k < w && Q[a + k] === Q[b + k]) k++; if (k === w) { id[i] = t; break; } h = (h + 1) & mask; }
  }
  return { id, first, n: m };
}
export function faceNormals(P, I) { // area weighted normals of an indexed mesh
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x1 = P[c] - P[b], y1 = P[c + 1] - P[b + 1], z1 = P[c + 2] - P[b + 2], x2 = P[a] - P[b], y2 = P[a + 1] - P[b + 1], z2 = P[a + 2] - P[b + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const v of [a, b, c]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
const pick = (A, first, n, w = 3) => { const o = new Float32Array(n * w); for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) o[i * w + k] = A[first[i] * w + k]; return o; };
// a three.js geometry, moved by (x, y, z), as plain arrays with shared points
export function fromGeometry(geo, x, y, z, flat) {
  const pa = geo.attributes.position, src = pa.array, n = pa.count; let P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { P[i] = src[i] + x; P[i + 1] = src[i + 1] + y; P[i + 2] = src[i + 2] + z; }
  let I = geo.index ? Uint32Array.from(geo.index.array) : null, N = geo.attributes.normal ? geo.attributes.normal.array : null;
  if (flat && I) { const Q = new Float32Array(I.length * 3); for (let i = 0; i < I.length; i++) { const v = I[i] * 3; Q[i * 3] = P[v]; Q[i * 3 + 1] = P[v + 1]; Q[i * 3 + 2] = P[v + 2]; } P = Q; I = null; }
  if (I) return { P, N: N ? Float32Array.from(N) : faceNormals(P, I), I, T: geo.attributes.tip ? geo.attributes.tip.array : undefined, K: geo.attributes.dim ? geo.attributes.dim.array : undefined, U: geo.attributes.uv && geo.userData.painted ? geo.attributes.uv.array : undefined };
  const m = P.length / 3, own = new Uint32Array(m); for (let i = 0; i < m; i++) own[i] = i; if (flat || !N) N = faceNormals(P, own);
  const Q = new Int32Array(m * 6); for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) { Q[i * 6 + k] = Math.round(P[i * 3 + k] * 1e5); Q[i * 6 + 3 + k] = Math.round(N[i * 3 + k] * 500); }
  const d = distinct(Q, 6, m); return { P: pick(P, d.first, d.n), N: pick(N, d.first, d.n), I: Uint32Array.from(d.id) };
}
// the closed skin of a part for its outline: points at the same place become one, with one normal
export function skin(p) {
  const n = p.P.length / 3, Q = new Int32Array(n * 3); for (let i = 0; i < n * 3; i++) Q[i] = Math.round(p.P[i] * 1e4);
  const d = distinct(Q, 3, n), I = new Uint32Array(p.I.length); let m = 0; for (let t = 0; t < p.I.length; t += 3) { const a = d.id[p.I[t]], b = d.id[p.I[t + 1]], c = d.id[p.I[t + 2]]; if (a !== b && a !== c && b !== c) { I[m++] = a; I[m++] = b; I[m++] = c; } }
  const P = pick(p.P, d.first, d.n), J = I.subarray(0, m); return { P, N: faceNormals(P, J), I: J };
}
// a lighter copy of a part for the distance: the points inside each cell of a grid become one, triangles that shrink to nothing go
// away. `big` = coarser steps for models that are seen from further away.
export function simplify(p, hull, big = 1, coarse = false) { // coarse: the third and lightest model, a few dozen pixels tall on the screen
  const { P, N, I } = p, n = P.length / 3; if (I.length < (coarse ? 60 : 150)) return p;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const k = i % 3, v = P[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const d = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]].sort((a, b) => b - a), c = (coarse ? Math.min(0.078, Math.max(0.03, d[1] * 0.4 / big)) : Math.min(0.032, Math.max(0.012, d[1] * 0.24 / big))) * big;
  const Q = new Int32Array(n * 3); for (let i = 0; i < n * 3; i++) Q[i] = Math.floor((P[i] - lo[i % 3]) / c + 0.5);
  const g = distinct(Q, 3, n), nc = g.n, S = new Float32Array(nc * 4), T = new Float32Array(nc * 3), M = new Float32Array(nc * 18), F = new Int32Array(nc * 6).fill(-1), side = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const q = g.id[i], a = i * 3, x = N[a], y = N[a + 1], z = N[a + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5; side[i] = f;
    S[q * 4] += P[a]; S[q * 4 + 1] += P[a + 1]; S[q * 4 + 2] += P[a + 2]; S[q * 4 + 3]++; T[q * 3] += x; T[q * 3 + 1] += y; T[q * 3 + 2] += z; const m = (q * 6 + f) * 3; M[m] += x; M[m + 1] += y; M[m + 2] += z; if (F[q * 6 + f] < 0) F[q * 6 + f] = i;
  }
  const slot = new Int32Array(nc * 7).fill(-1), op = [], on = [], ok = [], ot = [], oi = [];
  const vert = (v) => {
    const q = g.id[v], one = hull && Math.hypot(T[q * 3], T[q * 3 + 1], T[q * 3 + 2]) > S[q * 4 + 3] * 0.45, f = one ? 6 : side[v], s = q * 7 + f; if (slot[s] >= 0) return slot[s]; // (an outline keeps one normal per point, unless the two faces of a plate met there)
    const m = one ? q * 3 : (q * 6 + f) * 3, A = one ? T : M, l = Math.hypot(A[m], A[m + 1], A[m + 2]), w = S[q * 4 + 3], e = one ? v : F[q * 6 + f]; op.push(S[q * 4] / w, S[q * 4 + 1] / w, S[q * 4 + 2] / w); if (l > 0.05) on.push(A[m] / l, A[m + 1] / l, A[m + 2] / l); else on.push(N[e * 3], N[e * 3 + 1], N[e * 3 + 2]); ok.push(p.K ? p.K[v] : 0); if (p.T) ot.push(p.T[v]); return (slot[s] = op.length / 3 - 1);
  };
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], e = I[t + 2]; if (g.id[a] !== g.id[b] && g.id[a] !== g.id[e] && g.id[b] !== g.id[e]) oi.push(vert(a), vert(b), vert(e)); }
  return oi.length ? { P: Float32Array.from(op), N: Float32Array.from(on), I: Uint32Array.from(oi), K: Float32Array.from(ok), T: p.T && Float32Array.from(ot) } : null;
}
// a part that bends over several bones (hair, coat tails): p.bend = [[bone, y0, y1], ...], the bone takes over between the heights y0 and y1
function bend(p, y, si, sw, at) {
  let cur = p.bone; for (const [b, y0, y1] of p.bend) { const t = (y0 - y) / (y0 - y1); if (t <= 0) break; if (t >= 1) { cur = b; continue; } const w = Math.round(t * t * (3 - 2 * t) * 255); si[at] = cur; sw[at] = 255 - w; si[at + 1] = b; sw[at + 1] = w; return; }
  si[at] = cur; sw[at] = 255;
}
// all parts [mesh, part description] in one skinned geometry; every point belongs wholly to its part's bone, except in parts that bend
// (p.bend) or that grow out of one bone into the next (p.weigh: point -> [bone, next bone, share of the next one])
export function join(list, outline) {
  list = list.filter((l) => l[0]); if (!list.length) return null; let nv = 0, ni = 0; for (const [m] of list) { nv += m.P.length / 3; ni += m.I.length; }
  const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), col = outline ? null : new Uint16Array(nv * 4), ink = outline ? new Uint16Array(nv * 4) : null, mat = outline ? null : new Uint8Array(nv), ex = new Float32Array(nv), tex = !outline && list.some(([m]) => m.U) ? new Uint16Array(nv * 2) : null; let v = 0, i = 0;
  for (const [m, p] of list) {
    const n = m.P.length / 3, q = outline ? inkOf(...p.rgb) : null; if (outline && p.mat === 1) for (let c = 0; c < 3; c++) q[c] = q[c] * 0.85 + p.rgb[c] * [0.2, 0.1, 0.09][c]; /* skin has a soft brown line */ pos.set(m.P, v * 3); for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) nor[(v + k) * 4 + c] = Math.round(m.N[k * 3 + c] * 32767); for (let k = 0; k < m.I.length; k++) idx[i + k] = m.I[k] + v;
    for (let k = 0; k < n; k++) { const j = v + k; if (p.bend) bend(p, m.P[k * 3 + 1], si, sw, j * 4); else if (p.weigh) { const [a, b, t] = p.weigh(m.P[k * 3], m.P[k * 3 + 1], m.P[k * 3 + 2]), w = Math.round(t * 255); si[j * 4] = a; sw[j * 4] = 255 - w; si[j * 4 + 1] = b; sw[j * 4 + 1] = w; } else { si[j * 4] = p.bone; sw[j * 4] = 255; } ex[j] = !outline ? p.glow : p.otf ? p.ot * p.otf(m.P[k * 3], m.P[k * 3 + 1], m.P[k * 3 + 2]) : p.ot; if (outline) { ink[j * 4] = q[0] * 65535; ink[j * 4 + 1] = q[1] * 65535; ink[j * 4 + 2] = q[2] * 65535; } else { const a = m.K ? m.K[k] : 0, u = m.T && p.tip ? m.T[k] : 0, R = m.U ? WHITE : p.rgb, t = p.tip || R; mat[j] = p.mat + (m.U ? 32 : 0); if (m.U) { tex[j * 2] = m.U[k * 2] * 65535; tex[j * 2 + 1] = m.U[k * 2 + 1] * 65535; } col[j * 4] = Math.min(1, (R[0] + (t[0] - R[0]) * u) * (1 - 0.46 * a)) * 65535; col[j * 4 + 1] = Math.min(1, (R[1] + (t[1] - R[1]) * u) * (1 - 0.48 * a)) * 65535; col[j * 4 + 2] = Math.min(1, (R[2] + (t[2] - R[2]) * u) * (1 - 0.38 * a)) * 65535; col[j * 4 + 3] = 65535; } }
    v += n; i += m.I.length;
  }
  const g = new THREE.BufferGeometry(), B = THREE.BufferAttribute; g.setIndex(new B(idx, 1)); g.setAttribute('position', new B(pos, 3)); g.setAttribute('normal', new B(nor, 4, true)); g.setAttribute('skinIndex', new B(si, 4)); g.setAttribute('skinWeight', new B(sw, 4, true));
  if (outline) { g.setAttribute('aThick', new B(ex, 1)); g.setAttribute('aInk', new B(ink, 4, true)); } else { g.setAttribute('color', new B(col, 4, true)); g.setAttribute('aMat', new B(mat, 1)); g.setAttribute('aGlow', new B(ex, 1)); if (tex) g.setAttribute('uv', new B(tex, 2, true)); }
  return g;
}
