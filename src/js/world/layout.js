// Where everything stands on a floor, worked out from its number alone before anything is built (v0.17):
// - every floor's kingdom has a place of its own on the island, looks out over the wild on one of four sides, and is
//   large, middling or small (100 / 75 / 50 % across; the smallest is still far bigger than a village);
// - the landmarks and the roads of the wild are laid out around it; the hidden labyrinth tower and its exit upstairs follow.
// A floor is always described in its kingdom's own coordinates: its centre is the origin and its only gate looks towards -z.
// Where that lies on the island, and which way it is turned on the map (always north-up), is `isle` and `turn`:
// toIsle / fromIsle go from one to the other. The storeys of the castle stand right above each other in the island's frame.
import { RNG, Noise2D, clamp, lerp } from '../core/util.js';
import { getFloor, MAX_FLOOR } from '../data/floors.js';
import { coloExtent } from './colosseum.js';

export const ISLAND_R = 1200; // the island (diameter 2.4 km)
export const GRID = 58; // the streets of a kingdom (m)
export const TOWN_R = 46; // the ring wall round the central square

// cols: blocks either side of the royal avenue; tc / mk / castle: the central square, the market, the castle on the avenue (z);
// lake, colo: the lake park and the colosseum (x is mirrored on every other floor)
export const SIZES = {
  L: { key: 'L', label: '大規模', R: 400, wallZ: -162, cols: 6, mk: 40, castle: 322, castleW: 62, lake: [-175, 120], lakeR: 34, colo: [174, 114] },
  M: { key: 'M', label: '中規模', R: 300, wallZ: -120, cols: 5, mk: 82, castle: 222, castleW: 57, lake: [-175, 98], lakeR: 34, colo: [174, 98] },
  S: { key: 'S', label: '小規模', R: 200, wallZ: -120, cols: 3, mk: 49, castle: 122, castleW: 57, lake: [-145, 11], lakeR: 18, colo: [116, -18] },
};
export const rotQ = (t, x, z) => (t === 1 ? [-z, x] : t === 2 ? [-x, -z] : t === 3 ? [z, -x] : [x, z]); // a quarter turns clockwise (seen on the map)
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- which kingdom, where, looking which way
let plans = null;
function planKingdoms() {
  const out = [null], rng = new RNG(170017); let prev = null;
  for (let ten = 0; ten < Math.ceil(MAX_FLOOR / 10); ten++) { // of every ten floors three are large, four middling, three small, in no order
    const bag = ['L', 'L', 'L', 'M', 'M', 'M', 'M', 'S', 'S', 'S']; for (let i = 9; i > 0; i--) { const j = rng.int(0, i); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (ten === 0) { const j = bag.indexOf('L'); [bag[0], bag[j]] = [bag[j], bag[0]]; } // (the very first one is as large as it always was)
    for (const key of bag) {
      const S = SIZES[key], lim = ISLAND_R - S.R - 15; let c = [0, 0];
      for (let k = 0; k < 60; k++) { const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * lim; c = [Math.cos(a) * d, Math.sin(a) * d]; if (!prev || Math.hypot(c[0] - prev[0], c[1] - prev[1]) > 420) break; } // never where the last floor's was
      prev = c;
      // the gate looks towards open country: how much of it lies before each of the four sides?
      const free = [0, 1, 2, 3].map((t) => { const [dx, dz] = rotQ(t, 0, -1), b = c[0] * dx + c[1] * dz; return Math.sqrt(b * b + ISLAND_R ** 2 - c[0] ** 2 - c[1] ** 2) - b + S.wallZ; });
      const w = free.map((f) => (f > 520 ? f : 0)); let r = rng.next() * w.reduce((p, q) => p + q, 0), turn = free.indexOf(Math.max(...free));
      for (let t = 0; t < 4; t++) { if (!w[t]) continue; r -= w[t]; if (r <= 0) { turn = t; break; } }
      out.push({ size: S, at: c, turn });
    }
  }
  return out;
}
const memo = new Map();
export function layoutOf(n) {
  if (memo.has(n)) return memo.get(n);
  if (!plans) plans = planKingdoms();
  const { size: S, at, turn } = plans[clamp(n, 1, MAX_FLOOR)], f = getFloor(n), mx = f.mirror ? -1 : 1, back = (4 - turn) % 4;
  const [ix, iz] = rotQ(back, -at[0], -at[1]); // the middle of the island, seen from the kingdom
  const R = S.R, wallR = R - 2, WZ = S.wallZ;
  const L = {
    n, size: S.key, sizeLabel: S.label, S, at, turn, mx, R, wallR, wallZ: WZ, isle: [ix, iz], cols: S.cols,
    TC: [0, WZ + 100], townR: TOWN_R, gate: [0, WZ], MK: [0, S.mk], mkR: 20, castle: [0, S.castle], castleRect: { x0: -S.castleW, x1: S.castleW, z0: S.castle - 52, z1: S.castle + 62 },
    lake: [S.lake[0] * mx, S.lake[1]], lakeR: S.lakeR, colo: [S.colo[0] * mx, S.colo[1]],
    islandEdge: (x, z) => Math.hypot(x - ix, z - iz) - ISLAND_R, // distance outside the coast (negative inside)
    countryEdge: (x, z) => Math.max(Math.hypot(x, z) - wallR, WZ - z), // distance outside the outer wall (negative inside)
    toIsle: (x, z) => rotQ(turn, x - ix, z - iz), // to the map: metres east and south of the island's centre
    fromIsle: (u, v) => { const [x, z] = rotQ(back, u, v); return [x + ix, z + iz]; },
    toMap: (dx, dz) => rotQ(turn, dx, dz), // a direction as it is on the map (-z = north)
  };
  memo.set(n, L); return L;
}

// ---------------------------------------------------------------- the city: its blocks between the streets, and who has a hall in them
// The guild, the smithy, the general store, the inn and the chapel stand here and there in the city (v0.17), each in a row of
// houses with its door to the street (`cell.hall`); nothing but the main square and the market has a fixed place.
export const HALLS = { shop: { w: 12, d: 9 }, smithy: { w: 14, d: 11 }, inn: { w: 14, d: 10 }, guild: { w: 16, d: 12 }, chapel: { w: 9.6, d: 14.4 } }; // width and depth (m)
// the edges of a block, inside its streets (the royal avenue is wider, the row at the outer wall narrower)
export const padOf = (c) => [c.xa + (c.xa === 0 ? 14 : 5), c.xb - (c.xb === 0 ? 14 : 5), c.za + (c.j === 0 ? 7 : 5), c.zb - 5];
const cityMemo = new Map();
export function planCity(n) {
  if (cityMemo.has(n)) return cityMemo.get(n);
  const A = layoutOf(n), { R, wallZ: WZ, TC, townR, MK, mkR, castleRect: K, lake, lakeR, colo } = A, seed = getFloor(n).seed, rng = new RNG(seed * 31 + 9), CE = coloExtent();
  const inCountry = (x, z, pad = 0) => Math.hypot(x, z) < R - pad, inColo = (x, z, pad = 0) => Math.abs(x - colo[0]) < CE[0] + pad && Math.abs(z - colo[1]) < CE[1] + pad;
  const xs = []; for (let k = -A.cols; k <= A.cols; k++) xs.push(k * GRID);
  const zs = [WZ]; for (let z = WZ + 44; z < R; z += GRID) zs.push(z); zs.push(zs[zs.length - 1] + GRID);
  const rectDist = (c, px, pz) => Math.hypot(Math.max(c.xa - px, 0, px - c.xb), Math.max(c.za - pz, 0, pz - c.zb));
  const cells = [], cellMap = new Map(), meets = (c, x0, x1, z0, z1) => c.xb > x0 && c.xa < x1 && c.zb > z0 && c.za < z1;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const c = { i, j, xa: xs[i], xb: xs[i + 1], za: zs[j], zb: zs[j + 1] }; c.cx = (c.xa + c.xb) / 2; c.cz = (c.za + c.zb) / 2;
    if (!inCountry(c.cx, c.cz, 12) || rectDist(c, TC[0], TC[1]) < townR + 6 || meets(c, K.x0, K.x1, K.z0, K.z1)) continue;
    if (rectDist(c, lake[0], lake[1]) < lakeR + 8) c.type = 'lakepark';
    else if (meets(c, colo[0] - CE[0] - 1, colo[0] + CE[0] + 1, colo[1] - CE[1] - 1, colo[1] + CE[1] + 1)) c.type = 'colo'; // (it fills four blocks on one side of the avenue)
    else if (j === 0 && Math.abs(c.cx) < GRID) c.type = 'square';
    else c.type = 'houses';
    cells.push(c); cellMap.set(i + ',' + j, c);
  }
  // ---- the halls: any side of any block of houses that has a street along it, well apart from each other, never two in one block
  const open = (x, z) => inCountry(x, z, 14) && z > WZ + 6 && !inColo(x, z, 2) && !(x > K.x0 - 2 && x < K.x1 + 2 && z > K.z0 - 2 && z < K.z1 + 2) && Math.hypot(x - TC[0], z - TC[1]) > townR + 3 && Math.hypot(x - lake[0], z - lake[1]) > lakeR + 3 && Math.hypot(x - MK[0], z - MK[1]) > mkR + 6;
  const spots = [], halls = [], kinds = Object.keys(HALLS);
  for (const c of cells) {
    if (c.type !== 'houses') continue; const [xa, xb, za, zb] = padOf(c);
    for (const [side, ex, ez, ry] of [['N', 0, -1, Math.PI], ['S', 0, 1, 0], ['W', -1, 0, -Math.PI / 2], ['E', 1, 0, Math.PI / 2]]) {
      const e = [ex ? (ex < 0 ? xa : xb) : (xa + xb) / 2, ez ? (ez < 0 ? za : zb) : (za + zb) / 2], hw = ex ? (zb - za) / 2 : (xb - xa) / 2, dp = ex ? xb - xa : zb - za; // the middle of the side, half its length, the block's depth behind it
      if (hw < 19 || dp < 28 || ![-hw, 0, hw].every((u) => [-9, 0, 5, 9].every((q) => open(e[0] + ex * q + (ex ? 0 : u), e[1] + ez * q + (ez ? 0 : u))))) continue;
      spots.push({ c, side, ry, ex, ez, e, hw });
    }
  }
  for (let i = kinds.length - 1; i > 0; i--) { const j = rng.int(0, i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  let apart = R * 0.55;
  for (const kind of kinds) for (; ; apart *= 0.88) { // (no block that far from the others: a little nearer)
    const ok = spots.filter((s) => !s.c.hall && halls.every((h) => Math.hypot(h.edge[0] - s.e[0], h.edge[1] - s.e[1]) > apart)); if (!ok.length) { if (apart < 1) throw new Error(`floor ${n}: no room for ${kind}`); continue; }
    const s = rng.pick(ok), { w, d } = HALLS[kind], sh = rng.range(-1, 1) * Math.min(5, s.hw - w / 2 - 9), at = (back) => [s.e[0] - s.ex * back + (s.ex ? 0 : sh), s.e[1] - s.ez * back + (s.ez ? 0 : sh)], [x, z] = at(kind === 'chapel' ? 8.6 : 1.3 + d / 2);
    s.c.hall = { kind, side: s.side, ry: s.ry, x, z, w, d, sh, edge: s.e, door: at(-1.5) }; halls.push(s.c.hall); break;
  }
  for (const c of cells) if (c.type === 'houses' && !c.hall && rng.chance(0.14)) c.type = 'park';
  const cellAt = (x, z) => { const i = Math.floor((x - xs[0]) / GRID); let j = -1; for (let k = 0; k < zs.length - 1; k++) if (z >= zs[k] && z < zs[k + 1]) j = k; return cellMap.get(i + ',' + j); };
  const C = { xs, zs, cells, cellMap, cellAt, inCountry, inColo, colo, halls }; cityMemo.set(n, C); return C;
}

// ---------------------------------------------------------------- distances to many paths at once
export function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
const CELL = 40, REACH = 90;
export class PathField { // right up to REACH metres away; beyond that only "far" (1e9)
  constructor(paths = []) { this.cells = new Map(); for (const p of paths) this.add(p); }
  add(p) {
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], s = [ax, az, bx, bz];
      for (let u = Math.floor((Math.min(ax, bx) - REACH) / CELL); u <= Math.floor((Math.max(ax, bx) + REACH) / CELL); u++) for (let v = Math.floor((Math.min(az, bz) - REACH) / CELL); v <= Math.floor((Math.max(az, bz) + REACH) / CELL); v++) {
        if (distToSeg((u + 0.5) * CELL, (v + 0.5) * CELL, ax, az, bx, bz) > REACH + CELL * 0.71) continue;
        const k = (u + 500) * 1000 + v + 500; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push(s);
      }
    }
  }
  dist(x, z) { const c = this.cells.get((Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500); if (!c) return 1e9; let d = 1e9; for (const s of c) { const q = distToSeg(x, z, s[0], s[1], s[2], s[3]); if (q < d) d = q; } return d > REACH ? 1e9 : d; }
}

// ---------------------------------------------------------------- the wild: landmarks and roads
const G = 48, N = Math.ceil(ISLAND_R * 2 / G) + 2, NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
// cheapest ways over a grid of ground costs, from many cells at once ([cell, start value]); prev leads back
function spread(cost, from) {
  const D = new Float64Array(N * N).fill(1e9), prev = new Int32Array(N * N).fill(-1), hk = [], hv = [];
  const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hv[p] <= v) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => { const k = hk[0], v = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hv[c + 1] < hv[c]) c++; if (hv[c] >= lv) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = lk; hv[i] = lv; } return [k, v]; };
  for (const [k, v] of from) if (v < D[k]) { D[k] = v; push(k, v); }
  while (hk.length) {
    const [k, v] = pop(); if (v > D[k]) continue; const i = k % N, j = (k / N) | 0;
    for (const [di, dj, w] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = b * N + a, c = cost[q]; if (c >= 1e6) continue; const nv = v + w * (c + cost[k]) / 2; if (nv < D[q]) { D[q] = nv; prev[q] = k; push(q, nv); } }
  }
  return { D, prev };
}
// fewer points on a line, none of them more than `tol` away from it
function thin(p, tol) {
  if (p.length < 3) return p; let m = 0, at = 0; const a = p[0], b = p[p.length - 1];
  for (let i = 1; i < p.length - 1; i++) { const d = distToSeg(p[i][0], p[i][1], a[0], a[1], b[0], b[1]); if (d > m) { m = d; at = i; } }
  return m <= tol ? [a, b] : [...thin(p.slice(0, at + 1), tol).slice(0, -1), ...thin(p.slice(at), tol)];
}
const soften = (p) => { if (p.length < 3) return p; const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i) o.push([lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)]); if (i < p.length - 2) o.push([lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]); } o.push(p[p.length - 1]); return o; };
const wildMemo = new Map();
export function planWild(n) {
  if (wildMemo.has(n)) return wildMemo.get(n);
  const A = layoutOf(n), rng = new RNG(getFloor(n).seed * 23 + 171), nz = new Noise2D(getFloor(n).seed + 61), [ix, iz] = A.isle, gate = A.gate;
  // ---- the landmarks: the camp and the ring of stones before the gate, the others all over the island, well apart
  const marks = [], far = (p, d) => marks.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > d), side = rng.sign();
  for (const s of [side, -side]) { let p = null; for (let k = 0; k < 400; k++) { const a = s * rng.range(0.3, 1.1 + k / 800), d = rng.range(250, 390), q = [Math.sin(a) * d, gate[1] - Math.cos(a) * d]; if (A.islandEdge(...q) < -70 && A.countryEdge(...q) > 70 && far(q, 230)) { p = q; break; } } marks.push(p || [s * 170, gate[1] - 250]); }
  for (let i = 0; i < 7; i++) {
    let best = null, bs = -1;
    for (let k = 0, got = 0; k < 600 && got < 12; k++) { const q = A.fromIsle(rng.range(-ISLAND_R, ISLAND_R), rng.range(-ISLAND_R, ISLAND_R)); if (A.islandEdge(...q) > -100 || A.countryEdge(...q) < 120 || Math.hypot(q[0], q[1] - gate[1]) < 380) continue; got++; const sc = Math.min(...marks.map((m) => Math.hypot(m[0] - q[0], m[1] - q[1])), 460) + rng.range(0, 60); if (sc > bs) { bs = sc; best = q; } }
    marks.push(best);
  }
  // ---- the ground of the roads: they keep off the coast and the outer wall, go round the other landmarks and wind a little
  const cellAt = (x, z) => clamp(Math.floor((z - iz + ISLAND_R) / G) + 1, 0, N - 1) * N + clamp(Math.floor((x - ix + ISLAND_R) / G) + 1, 0, N - 1), mid = (k) => [ix - ISLAND_R + ((k % N) - 0.5) * G, iz - ISLAND_R + (((k / N) | 0) - 0.5) * G];
  const cost = new Float32Array(N * N), pts = new Map();
  for (let k = 0; k < N * N; k++) {
    const [x, z] = mid(k), e = -A.islandEdge(x, z), c = A.countryEdge(x, z); let v = 1 + 1.5 * clamp(nz.noise(x * 0.0052, z * 0.0052) + 0.45, 0, 1.2); if (e < 85) v += 4; if (c < 45) v += 3;
    for (const m of marks) if (Math.hypot(m[0] - x, m[1] - z) < 62) v += 6;
    cost[k] = e < 34 || c < 26 ? 1e6 : v; pts.set(k, [x + rng.range(-13, 13), z + rng.range(-13, 13)]);
  }
  const hub = [0, gate[1] - 40], kh = cellAt(...hub), at = marks.map((m) => cellAt(...m)); pts.set(kh, hub); marks.forEach((m, i) => pts.set(at[i], m)); for (const k of [kh, ...at]) if (cost[k] >= 1e6) cost[k] = 6;
  const from0 = spread(cost, [[kh, 0]]).D, order = marks.map((_, i) => i).sort((a, b) => from0[at[a]] - from0[at[b]]);
  // ---- which is which: the nearest two are the camp and the stones, the farthest the stone gate, then the lords' two hunting grounds
  const rest = order.filter((i) => i > 1), deep = [rest[5], rest[4]], names = {}; if (rng.chance(0.5)) deep.reverse();
  names.camp = side > 0 ? 0 : 1; names.stones = 1 - names.camp; names.stonegate = rest[6]; [names.ruins, names.rocks] = deep;
  { const o = rest.slice(0, 4); for (let i = 3; i > 0; i--) { const j = rng.int(0, i); [o[i], o[j]] = [o[j], o[i]]; } [names.bigtree, names.spring, names.watch, names.hunters] = o; }
  const L = { lake: A.lake }; for (const k in names) L[k] = marks[names[k]];
  // ---- the roads: each landmark joins the net where it is cheapest, but not by a long way round
  const roads = [[[0, gate[1] + 2], hub]], net = new Map([[kh, 0]]), trails = [], roadTo = {};
  const nearest = (p, k) => { let b = null, bd = 1e9; for (const r of roads) for (let i = 0; i < r.length - 1; i++) { const [a, c] = [r[i], r[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; b = q; } } return k === kh ? hub : b; };
  const line = (cells, start, end) => { const p = cells.map((k) => pts.get(k)); if (start) p[0] = start; p[p.length - 1] = end; return thin(soften(soften(p)), 2.5); };
  const back = (R, k) => { const c = [k]; while (R.prev[k] >= 0) { k = R.prev[k]; c.push(k); } return c.reverse(); };
  for (const i of order) {
    const R = spread(cost, [...net].map(([k, v]) => [k, v * 0.45])), c = back(R, at[i]); if (c.length < 2) continue;
    const r = line(c, nearest(pts.get(c[0]), c[0]), marks[i]); roads.push(r); roadTo[i] = r;
    for (const [q, k] of c.entries()) { const v = (net.get(c[0]) || 0) + (R.D[k] - R.D[c[0]]); if (q && (!net.has(k) || v < net.get(k))) net.set(k, v); }
  }
  // ---- and a few trails between neighbours that the roads join only by a detour
  const used = new Set(net.keys()), pairs = [], tc = cost.map((v, k) => (used.has(k) ? v + 1.6 : v));
  for (let a = 0; a < marks.length; a++) { const D = spread(cost, [[at[a], 0]]).D; for (let b = a + 1; b < marks.length; b++) { const d = D[at[b]], way = net.get(at[a]) + net.get(at[b]); if (d < 26 && way > d * 1.35) pairs.push([way / d, a, b]); } }
  const deg = new Map();
  for (const [, a, b] of pairs.sort((p, q) => q[0] - p[0])) {
    if (trails.length >= 4) break; if ((deg.get(a) || 0) > 1 || (deg.get(b) || 0) > 1) continue;
    const c = back(spread(tc, [[at[a], 0]]), at[b]); if (c.length < 3 || c.filter((k) => used.has(k)).length > c.length * 0.5) continue;
    trails.push(line(c, marks[a], marks[b])); for (const k of c) used.add(k); deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1);
  }
  const allPaths = [...roads, ...trails], W = { mx: A.mx, L, hub, roads, trails, allPaths, field: new PathField(allPaths), wildMarks: marks, deepRoad: roadTo[names.stonegate] || roads[roads.length - 1] };
  wildMemo.set(n, W); return W;
}

// ---------------------------------------------------------------- the hidden labyrinth tower
// random in the wild (v3.0), never where the tower of the floor below comes up (its exit), and clear of the next floor's kingdom,
// landmarks and roads, so that this tower's exit up there has room too. (The odd floors choose first, the even ones keep clear of
// both neighbours: so no floor has to wait for all the floors below it)
const towerMemo = new Map();
export function towerSpot(n) {
  if (towerMemo.has(n)) return towerMemo.get(n);
  const A = layoutOf(n), w = planWild(n), B = n < MAX_FLOOR ? layoutOf(n + 1) : null, up = B ? planWild(n + 1) : null, even = n % 2 === 0, below = even ? exitSpot(n) : null, above = even && B ? towerSpot(n + 1) : null;
  const rng = new RNG(getFloor(n).seed * 13 + 77), dMin = (list, x, z) => Math.min(...list.map((q) => Math.hypot(x - q[0], z - q[1]))); let best = null, bs = -1e9;
  for (let k = 0; k < 5000; k++) {
    const u = rng.range(-ISLAND_R, ISLAND_R), v = rng.range(-ISLAND_R, ISLAND_R); if (Math.hypot(u, v) > ISLAND_R - 150) continue;
    const [x, z] = A.fromIsle(u, v), q = B ? B.fromIsle(u, v) : null;
    // how well each demand is met (1 = fully)
    const s = Math.min(A.countryEdge(x, z) / 240, Math.hypot(x, z - A.wallZ) / 420, below ? Math.hypot(x - below[0], z - below[1]) / 360 : 9, dMin(w.wildMarks, x, z) / 150, w.field.dist(x, z) / 75, q ? Math.min(B.countryEdge(...q) / 90, dMin(up.wildMarks, ...q) / 90, up.field.dist(...q) / 34, above ? Math.hypot(q[0] - above[0], q[1] - above[1]) / 360 : 9) : 9);
    if (s > bs) { bs = s; best = [x, z]; } if (s >= 1 || (k > 2500 && bs > 0.8)) break;
  }
  towerMemo.set(n, best); return best;
}
// where the tower of the floor below comes up on floor n
export function exitSpot(n) { if (n < 2) return null; const [x, z] = towerSpot(n - 1); return layoutOf(n).fromIsle(...layoutOf(n - 1).toIsle(x, z)); }
// which way something lies, as it is on the map
const DIRS = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
export function dirName(L, dx, dz) { const [u, v] = L.toMap(dx, dz); return DIRS[((Math.round(Math.atan2(u, -v) / (Math.PI / 4)) % 8) + 8) % 8]; }
