// The walled country on floors with relief (v2.8). Every city block stands on a level terrace (a whole number of
// STEP-metre steps, taken from the floor's relief). The streets run between the blocks: each crossing lies at the
// lowest level of the blocks around it, and the street between two crossings climbs as a slope or as a flight of
// stairs. A block above its street stands on a stone retaining wall (with a collider); raised parks get stairs.
// The ground of the country is one mesh of its own whose grid has a pair of lines 4 cm apart at every wall, so each
// step in the ground is (almost exactly) vertical; the wall faces cover it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, clamp, lerp, smoothstep } from '../core/util.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

export const STEP = 3.5; // height of one terrace step (m)
const EPS = 0.02;
const RISE = 0.2; // stair riser height (m)

// o: { xs, zs, cellMap, inCountry, countryEdge, rel(x, z) (metres), seed, TC, townR, MK, mkR, castleRect, lake, lakeR, wallZ, wallR, flatCastle }
export function planTerraces(o) {
  const { xs, zs, cellMap, rel, countryEdge, TC, townR, MK, mkR, castleRect, lake, lakeR } = o;
  const NX = xs.length - 1, NZ = zs.length - 1, GRID = xs[1] - xs[0];
  const hwV = (i) => (xs[i] === 0 ? 14 : 5), hwH = (j) => (j === 0 ? 7 : 5); // half widths of the street bands (to the block edges)
  const rng = new RNG(o.seed * 3 + 71);
  const rectDist = (xa, xb, za, zb, px, pz) => Math.hypot(Math.max(xa - px, 0, px - xb), Math.max(za - pz, 0, pz - zb));
  const relAvg = (xa, xb, za, zb) => { let s = 0; for (const [u, v] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) s += rel(lerp(xa, xb, u), lerp(za, zb, v)); return s / 5; };
  // ---------------- block levels (in steps). Columns -1 and NX are the strips beyond the outermost streets.
  const W = NX + 2, cid = (i, j) => (i + 1) * NZ + j;
  const lv = new Int8Array(W * NZ), kind = new Array(W * NZ).fill('out'), fixed = new Uint8Array(W * NZ).fill(1);
  const lo = new Int8Array(W * NZ).fill(-1), hi = new Int8Array(W * NZ).fill(3);
  let lakeLo = -1; const castleCells = [], lakeCells = []; let castleRel = 0;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const k = cid(i, j), xa = xs[i], xb = xs[i + 1], za = zs[j], zb = zs[j + 1], cx = (xa + xb) / 2, cz = (za + zb) / 2;
    const c = cellMap.get(i + ',' + j);
    if (!c) {
      if (!o.inCountry(cx, cz, 12)) continue;
      if (rectDist(xa, xb, za, zb, TC[0], TC[1]) < townR + 6) { kind[k] = 'oldtown'; continue; }
      if (xb > castleRect.x0 && xa < castleRect.x1 && zb > castleRect.z0 && za < castleRect.z1) { kind[k] = 'castle'; castleCells.push(k); castleRel += relAvg(xa, xb, za, zb); }
      continue;
    }
    kind[k] = c.type;
    if (c.type === 'lakepark') { lakeCells.push(k); continue; }
    // the gate square, the old town and the market square stay level with the main gate
    // (v3.0: and the colosseum's blocks, which stand on one level ground)
    if (j === 0 || c.type === 'colo' || c.hall || rectDist(xa, xb, za, zb, TC[0], TC[1]) < townR + 40 || rectDist(xa, xb, za, zb, MK[0], MK[1]) < mkR + 12) continue;
    fixed[k] = 0;
    lv[k] = clamp(Math.round(relAvg(xa, xb, za, zb) / STEP), -1, 3);
    // next to the outer wall: at most one step up (the curtain wall must still stand above the blocks)
    if (Math.max(countryEdge(xa, za), countryEdge(xb, za), countryEdge(xa, zb), countryEdge(xb, zb)) > -24) { lo[k] = 0; hi[k] = 1; lv[k] = clamp(lv[k], 0, 1); }
  }
  // around the colosseum: never below it, so the streets that cross its blocks stay level
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    if (kind[cid(i, j)] !== 'colo') continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || a >= NX || b < 0 || b >= NZ) continue; const k = cid(a, b); if (fixed[k]) continue; lo[k] = Math.max(lo[k], 0); if (lv[k] < 0) lv[k] = 0; }
  }
  // v0.17: the same all round a block with a shop in it, and round the castle of the smaller kingdoms (it stands level there)
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const c = cellMap.get(i + ',' + j); if (!(c && c.hall) && !(o.flatCastle && kind[cid(i, j)] === 'castle')) continue;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { if (a < 0 || a >= NX || b < 0 || b >= NZ) continue; const k = cid(a, b); if (kind[k] === 'lakepark') lakeLo = 0; if (fixed[k]) continue; lo[k] = Math.max(lo[k], 0); if (lv[k] < 0) lv[k] = 0; }
  }
  // next to the strips outside the country (level 0, no retaining walls): never below them
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const k = cid(i, j); if (fixed[k] && kind[k] !== 'lakepark') continue; let nearOut = false;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if (b >= NZ || (b >= 0 && kind[cid(a, b)] === 'out')) nearOut = true;
    if (nearOut && kind[k] === 'lakepark') lakeLo = 0; else if (nearOut) { lo[k] = 0; if (lv[k] < 0) lv[k] = 0; }
  }
  const Lc = castleCells.length && !o.flatCastle ? clamp(Math.round(castleRel / castleCells.length / STEP), 0, 2) : 0;
  for (const k of castleCells) lv[k] = Lc;
  const Lk = clamp(Math.round(rel(lake[0], lake[1]) / STEP), lakeLo, 1);
  for (const k of lakeCells) lv[k] = Lk;
  // neighbouring blocks differ by one step at most
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let it = 0; it < 40; it++) {
    let changed = false;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const k = cid(i, j); if (fixed[k]) continue;
      let mn = 99, mx = -99;
      for (const [di, dj] of nb) { const a = i + di, b = j + dj; if (a < -1 || a > NX || b < 0 || b >= NZ) continue; const v = lv[cid(a, b)]; if (v < mn) mn = v; if (v > mx) mx = v; }
      let v = lv[k]; if (v > mn + 1) v = mn + 1; if (v < mx - 1) v = mx - 1; v = clamp(v, lo[k], hi[k]);
      if (v !== lv[k]) { lv[k] = v; changed = true; }
    }
    if (!changed) break;
  }
  let any = false; for (let k = 0; k < lv.length; k++) if (lv[k] !== 0 && kind[k] !== 'out') any = true;
  // ---------------- crossings and the streets between them
  const nodeH = new Float32Array((NX + 1) * (NZ + 1)), nid = (i, j) => i * (NZ + 1) + j;
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
    let mn = 99; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { if (b < 0 || b >= NZ) continue; mn = Math.min(mn, lv[cid(a, b)]); }
    nodeH[nid(i, j)] = (mn === 99 ? 0 : mn) * STEP;
  }
  const node = (i, j) => nodeH[nid(i, j)];
  // pt(u) = the point at u along the street (stairs only well inside the outer wall)
  const mkSeg = (a, b, s0, s1, mayStairs, pt) => {
    const sg = { a, b, s0, s1, st: false, Ls: 0 };
    if (a !== b && mayStairs) {
      const Ls = Math.abs(b - a) / 0.5, k0 = b > a ? s1 - Ls : s0, k1 = k0 + Ls;
      if (s1 - s0 - Ls > 8 && [k0, k1].every((u) => countryEdge(...pt(u)) < -16) && rng.chance(0.4)) Object.assign(sg, { st: true, Ls, k0, k1 });
    }
    return sg;
  };
  const vseg = [], hseg = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) vseg[i * NZ + j] = mkSeg(node(i, j), node(i, j + 1), zs[j] + hwH(j), zs[j + 1] - hwH(j + 1), xs[i] !== 0 && j > 0, (u) => [xs[i], u]);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) hseg[j * NX + i] = mkSeg(node(i, j), node(i + 1, j), xs[i] + hwV(i), xs[i + 1] - hwV(i + 1), j > 0, (u) => [u, zs[j]]);
  const prof = (sg, u) => {
    u = clamp(u, sg.s0, sg.s1);
    if (!sg.st) return sg.s1 > sg.s0 ? lerp(sg.a, sg.b, (u - sg.s0) / (sg.s1 - sg.s0)) : sg.a;
    if (sg.b > sg.a) return u <= sg.k0 ? sg.a : lerp(sg.a, sg.b, (u - sg.k0) / sg.Ls);
    return u >= sg.k1 ? sg.b : lerp(sg.a, sg.b, (u - sg.s0) / sg.Ls);
  };
  const colOf = (x) => clamp(Math.floor((x - xs[0]) / GRID), -1, NX);
  const rowOf = (z) => { for (let j = NZ - 1; j > 0; j--) if (z >= zs[j]) return j; return 0; };
  // street-band height at (x, z), or null inside a block
  const band = (x, z) => {
    const iv = clamp(Math.round((x - xs[0]) / GRID), 0, NX), inV = Math.abs(x - xs[iv]) <= hwV(iv);
    const j0 = rowOf(z), jh = Math.abs(z - zs[j0 + 1]) < Math.abs(z - zs[j0]) ? j0 + 1 : j0, inH = Math.abs(z - zs[jh]) <= hwH(jh);
    if (inV && inH) return node(iv, jh);
    if (inV) return prof(vseg[iv * NZ + j0], z);
    if (inH) { const i = colOf(x); if (i < 0) return node(0, jh); if (i >= NX) return node(NX, jh); return prof(hseg[jh * NX + i], x); }
    return null;
  };
  const stairsSegs = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) { const sg = vseg[i * NZ + j]; if (sg.st) stairsSegs.push({ v: true, c: xs[i], hw: hwV(i), ...sg }); }
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) { const sg = hseg[j * NX + i]; if (sg.st) stairsSegs.push({ v: false, c: zs[j], hw: hwH(j), ...sg }); }
  // ---------------- block pads and the stairs into raised parks
  const pad = (i, j) => ({ x0: xs[i] + hwV(i), x1: xs[i + 1] - hwV(i + 1), z0: zs[j] + hwH(j), z1: zs[j + 1] - hwH(j + 1) });
  // edges of a pad: line coordinate e, inward direction, along-axis range
  const edgesOf = (p) => [
    { dir: 'W', vert: true, e: p.x0, sgn: 1, a0: p.z0, a1: p.z1 }, { dir: 'E', vert: true, e: p.x1, sgn: -1, a0: p.z0, a1: p.z1 },
    { dir: 'N', vert: false, e: p.z0, sgn: 1, a0: p.x0, a1: p.x1 }, { dir: 'S', vert: false, e: p.z1, sgn: -1, a0: p.x0, a1: p.x1 }];
  const ptOf = (ed, along, d) => (ed.vert ? [ed.e + ed.sgn * d, along] : [along, ed.e + ed.sgn * d]); // d > 0 = into the block
  const notches = new Map(); const notchList = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const k = cid(i, j); if (kind[k] !== 'park' && kind[k] !== 'lakepark') continue;
    const p = pad(i, j), top = lv[k] * STEP;
    for (const ed of edgesOf(p)) {
      const m = (ed.a0 + ed.a1) / 2, out = ptOf(ed, m, -0.6);
      if (countryEdge(out[0], out[1]) > -8) continue;
      const b = band(out[0], out[1]); if (b === null) continue;
      const diff = top - b; if (diff < 1.2) continue;
      const D = diff / 0.5, depth = ed.vert ? p.x1 - p.x0 : p.z1 - p.z0; if (D > depth * 0.45 || ed.a1 - ed.a0 < 14) continue;
      if (kind[k] === 'lakepark') { const q = ptOf(ed, m, D); if (Math.hypot(q[0] - lake[0], q[1] - lake[1]) < lakeR + 10) continue; }
      const n = { ...ed, m, w: 6, D, b, top, k };
      n.at = (x, z) => { const d = (ed.vert ? x - ed.e : z - ed.e) * ed.sgn, a = (ed.vert ? z : x) - m; return d >= 0 && d <= D && Math.abs(a) <= 3 ? b + (top - b) * d / D : null; };
      if (!notches.has(k)) notches.set(k, []); notches.get(k).push(n); notchList.push(n);
    }
  }
  // ---------------- the height of the country's ground
  const G = (x, z) => {
    let h = band(x, z);
    if (h === null) {
      const k = cid(colOf(x), rowOf(z)); h = lv[k] * STEP;
      const ns = notches.get(k); if (ns) for (const n of ns) { const v = n.at(x, z); if (v !== null) { h = v; break; } }
    }
    const d = Math.hypot(x - lake[0], z - lake[1]);
    if (d < lakeR + 8) h = lerp(h, Lk * STEP - 3.6, 1 - smoothstep(lakeR - 6, lakeR + 8, d));
    return h;
  };
  const inNotch = (x, z, pad2 = 1) => notchList.some((n) => { const d = (n.vert ? x - n.e : z - n.e) * n.sgn, a = (n.vert ? z : x) - n.m; return d >= -pad2 && d <= n.D + pad2 && Math.abs(a) <= 3 + pad2; });
  const onStairs = (x, z) => stairsSegs.some((s) => { const a = s.v ? z : x, c = s.v ? x : z; return Math.abs(c - s.c) <= s.hw && a >= s.k0 - 0.5 && a <= s.k1 + 0.5; });
  const levelAt = (x, z) => { const k = cid(colOf(x), rowOf(z)); return lv[k] * STEP; };

  // ---------------- retaining walls, stairs and their colliders
  function buildWalls(theme) {
    const P = [], N = [], U = []; const colliders = [], lines = [];
    const quad = (a, b, c, d, n, uv) => { for (const [p, t] of [[a, uv[0]], [b, uv[1]], [c, uv[2]], [a, uv[0]], [c, uv[2]], [d, uv[3]]]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(t[0], t[1]); } };
    const S = 2.5; // texture tile (m)
    // one straight wall run along an edge: samples [{al, b}] (along coordinate, bottom), top height; outward normal
    // (towards the street) points to -sgn across the line
    const run = (ed, pts, top, endA, endB) => {
      const o2 = -ed.sgn, nOut = ed.vert ? [o2, 0, 0] : [0, 0, o2], nIn = ed.vert ? [-o2, 0, 0] : [0, 0, -o2];
      const P3 = (al, d, y) => { const [x, z] = ptOf(ed, al, d); return [x, y, z]; };
      const yt = top + 0.25;
      for (let q = 0; q < pts.length - 1; q++) {
        const A = pts[q], B = pts[q + 1]; const ua = A.al / S, ub = B.al / S;
        // the face is wound so that it faces the street
        const f0 = P3(A.al, -0.04, A.b - 0.5), f1 = P3(B.al, -0.04, B.b - 0.5), f2 = P3(B.al, -0.04, yt), f3 = P3(A.al, -0.04, yt);
        if (o2 * (ed.vert ? 1 : -1) > 0) quad(f0, f3, f2, f1, nOut, [[ua, (A.b - 0.5) / S], [ua, yt / S], [ub, yt / S], [ub, (B.b - 0.5) / S]]);
        else quad(f0, f1, f2, f3, nOut, [[ua, (A.b - 0.5) / S], [ub, (B.b - 0.5) / S], [ub, yt / S], [ua, yt / S]]);
        const c0 = P3(A.al, -0.04, yt), c1 = P3(B.al, -0.04, yt), c2 = P3(B.al, 0.55, yt), c3 = P3(A.al, 0.55, yt);
        const cu = [[c0[0] / S, c0[2] / S], [c1[0] / S, c1[2] / S], [c2[0] / S, c2[2] / S], [c3[0] / S, c3[2] / S]];
        if (o2 * (ed.vert ? 1 : -1) > 0) quad(c0, c3, c2, c1, [0, 1, 0], [cu[0], cu[3], cu[2], cu[1]]); else quad(c0, c1, c2, c3, [0, 1, 0], cu);
        const l0 = P3(A.al, 0.55, top - 0.05), l1 = P3(B.al, 0.55, top - 0.05), l2 = P3(B.al, 0.55, yt), l3 = P3(A.al, 0.55, yt);
        const lu = [[ua, 0], [ub, 0], [ub, 0.12], [ua, 0.12]];
        if (o2 * (ed.vert ? 1 : -1) > 0) quad(l0, l1, l2, l3, nIn, lu); else quad(l0, l3, l2, l1, nIn, [lu[0], lu[3], lu[2], lu[1]]);
      }
      // end faces
      for (const [A, isEnd] of [[pts[0], endA], [pts[pts.length - 1], endB]]) {
        if (!isEnd) continue;
        const sg = A === pts[0] ? -1 : 1; const nE = ed.vert ? [0, 0, sg] : [sg, 0, 0];
        const e0 = P3(A.al, -0.04, A.b - 0.5), e1 = P3(A.al, 0.55, A.b - 0.5), e2 = P3(A.al, 0.55, yt), e3 = P3(A.al, -0.04, yt);
        const eu = [[0, (A.b - 0.5) / S], [0.24, (A.b - 0.5) / S], [0.24, yt / S], [0, yt / S]];
        quad(e0, e1, e2, e3, nE, eu); quad(e0, e3, e2, e1, nE, [eu[0], eu[3], eu[2], eu[1]]);
      }
    };
    const collide = (ed, a0, a1, h) => {
      for (let a = a0; a < a1 - 0.01;) { const b = Math.min(a1, a + 12); const m = (a + b) / 2, hl = (b - a) / 2; const [x, z] = ptOf(ed, m, 0.1); colliders.push(ed.vert ? { x, z, hx: 0.35, hz: hl, h } : { x, z, hx: hl, hz: 0.35, h }); a = b; }
      const [x0, z0] = ptOf(ed, a0, 0), [x1, z1] = ptOf(ed, a1, 0); lines.push([x0, z0, x1, z1]);
    };
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const k = cid(i, j); if (kind[k] === 'out') continue;
      const p = pad(i, j), top = lv[k] * STEP, ns = notches.get(k) || [];
      for (const ed of edgesOf(p)) {
        const myN = ns.filter((n) => n.dir === ed.dir);
        const nAl = Math.max(2, Math.ceil(ed.a1 - ed.a0));
        let cur = [], cStart = null; let lastIn = false;
        const flush = (endB) => { if (cur.length > 1) run(ed, cur, top, true, endB); cur = []; };
        for (let q = 0; q <= nAl; q++) {
          const al = lerp(ed.a0, ed.a1, q / nAl); const [ox, oz] = ptOf(ed, al, -0.06), [ix, iz] = ptOf(ed, al, 0.5);
          const inside = countryEdge(ix, iz) < -1.6 && countryEdge(ox, oz) < -1.6;
          const b = inside ? band(ox, oz) : null; const inN = myN.some((n) => Math.abs(al - n.m) < 3);
          const ok = b !== null && !inN && top - b > 0.02;
          if (ok) cur.push({ al, b }); else flush(true);
          const high = ok && top - b > 0.45;
          if (high && cStart === null) cStart = al;
          if ((!high || q === nAl) && cStart !== null) { const endAl = high ? al : lerp(ed.a0, ed.a1, (q - 1) / nAl); if (endAl - cStart > 0.3) collide(ed, cStart, endAl, top + 1); cStart = null; }
          lastIn = ok;
        }
        flush(true); void lastIn;
      }
      // the side walls of the stairs into a park
      for (const n of ns) {
        for (const side of [-1, 1]) {
          const al = n.m + side * 3; // a line across the edge, at the side of the notch
          const sed = { vert: !n.vert, e: al, sgn: side, a0: n.e, a1: n.e + n.sgn * n.D }; // faces the stairs (the low side)
          const lo2 = Math.min(sed.a0, sed.a1), hi2 = Math.max(sed.a0, sed.a1); const sp = [];
          const cnt = Math.max(2, Math.ceil(hi2 - lo2));
          for (let q = 0; q <= cnt; q++) { const a = lerp(lo2, hi2, q / cnt); const d = Math.abs(a - n.e); sp.push({ al: a, b: n.b + (n.top - n.b) * d / n.D }); }
          run(sed, sp, n.top, true, true);
          const dm = n.D * (1 - 0.45 / Math.max(0.46, n.top - n.b)); const ca = n.e, cb = n.e + n.sgn * dm;
          collide(sed, Math.min(ca, cb), Math.max(ca, cb), n.top + 1);
        }
      }
    }
    // stairs: one box per step, from below the lower street up to the riser height
    const boxes = [];
    const stepBox = (cx, cz, sx, sz, y0, y1) => { const g = new THREE.BoxGeometry(sx, y1 - y0, sz); g.translate(cx, (y0 + y1) / 2, cz); boxes.push(g); };
    for (const n of notchList) {
      const cnt = Math.max(3, Math.round((n.top - n.b) / RISE)), rise = (n.top - n.b) / cnt, rn = n.D / cnt;
      for (let q = 0; q < cnt; q++) { const [x, z] = ptOf(n, n.m, (q + 0.5) * rn); stepBox(x, z, n.vert ? rn + 0.02 : 5.9, n.vert ? 5.9 : rn + 0.02, n.b - 0.5, n.b + (q + 1) * rise); }
    }
    for (const s of stairsSegs) {
      const lowA = s.b > s.a, base2 = Math.min(s.a, s.b), dh = Math.abs(s.b - s.a), cnt = Math.max(3, Math.round(dh / RISE)), rise = dh / cnt, rn = s.Ls / cnt;
      for (let q = 0; q < cnt; q++) {
        const at = lowA ? s.k0 + (q + 0.5) * rn : s.k1 - (q + 0.5) * rn; const y1 = base2 + (q + 1) * rise; const w = s.hw * 2 - 0.2;
        if (s.v) stepBox(s.c, at, w, rn + 0.02, base2 - 0.5, y1); else stepBox(at, s.c, rn + 0.02, w, base2 - 0.5, y1);
      }
    }
    const tex = T.stoneBlocks(theme.stone, 'wall').clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    const mat = toonMat({ map: tex, noCache: true });
    const group = new THREE.Group(); group.name = 'terraces';
    if (P.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = true; m.name = 'retainingWalls'; group.add(m);
    }
    if (boxes.length) {
      const st = T.stoneBlocks(theme.stone).clone(); st.needsUpdate = true;
      const m = new THREE.Mesh(mergeGeometries(boxes.map((b) => b.toNonIndexed())), toonMat({ map: st, noCache: true })); m.receiveShadow = true; m.castShadow = true; m.name = 'stairs'; group.add(m);
    }
    return { group, colliders, lines };
  }

  // ---------------- the ground mesh of the country
  function buildGround(terrain, quality) {
    const R = o.wallR, step = quality === 'low' ? 5 : quality === 'mid' ? 4 : 3.5; // the slopes are linear between grid lines, so a coarse grid is exact
    const special = [];
    const pair = (v) => special.push(v - EPS, v + EPS);
    const xsp = [], zsp = [];
    for (let i = 0; i <= NX; i++) { pair(xs[i] - hwV(i)); pair(xs[i] + hwV(i)); } xsp.push(...special.splice(0));
    for (let j = 0; j <= NZ; j++) { pair(zs[j] - hwH(j)); pair(zs[j] + hwH(j)); } zsp.push(...special.splice(0));
    for (const n of notchList) {
      const tgtA = n.vert ? zsp : xsp, tgtD = n.vert ? xsp : zsp;
      tgtA.push(n.m - 3 - EPS, n.m - 3 + EPS, n.m + 3 - EPS, n.m + 3 + EPS); tgtD.push(n.e + n.sgn * n.D);
    }
    for (const s of stairsSegs) (s.v ? zsp : xsp).push(s.k0, s.k1);
    const lines = (a0, a1, sp, f0, f1) => { // finer around the lake (its round bowl)
      const out = [...sp.filter((v) => v > a0 && v < a1)];
      for (let v = a0; v <= a1 + 1e-6; v += v > f0 && v < f1 ? 2 : step) if (!sp.some((q) => Math.abs(q - v) < 0.3)) out.push(v);
      out.sort((a, b) => a - b); return out.filter((v, i) => i === 0 || v - out[i - 1] > 0.004);
    };
    const lr = lakeR + 10, XL = lines(-R - 4, R + 4, xsp, lake[0] - lr, lake[0] + lr), ZL = lines(o.wallZ - 4, R + 4, zsp, lake[1] - lr, lake[1] + lr);
    const nx = XL.length, nz = ZL.length;
    const proj = (x, z) => { if (z < o.wallZ) z = o.wallZ; const r = Math.hypot(x, z); if (r > R) { x *= R / r; z *= R / r; } return [x, z]; };
    const inside = new Uint8Array(nx * nz), POS = new Float32Array(nx * nz * 3), NOR = new Float32Array(nx * nz * 3), COL = new Float32Array(nx * nz * 3);
    const tmp = new THREE.Color(), d = 0.3;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x0 = XL[i], z0 = ZL[j]; inside[k] = countryEdge(x0, z0) <= 0 ? 1 : 0;
      const [x, z] = proj(x0, z0); const y = G(x, z);
      const gx1 = (G(x + d, z) - y) / d, gx0 = (y - G(x - d, z)) / d, gz1 = (G(x, z + d) - y) / d, gz0 = (y - G(x, z - d)) / d;
      const gx = Math.abs(gx1) < Math.abs(gx0) ? gx1 : gx0, gz = Math.abs(gz1) < Math.abs(gz0) ? gz1 : gz0; const nl = Math.hypot(gx, 1, gz);
      POS[k * 3] = x; POS[k * 3 + 1] = y; POS[k * 3 + 2] = z; NOR[k * 3] = -gx / nl; NOR[k * 3 + 1] = 1 / nl; NOR[k * 3 + 2] = -gz / nl;
      terrain.colorAt(x, z, y, 1e9, 1, tmp); COL[k * 3] = tmp.r; COL[k * 3 + 1] = tmp.g; COL[k * 3 + 2] = tmp.b;
    }
    const group = new THREE.Group(); group.name = 'cityGround'; const tiles = [];
    const TX = 4, TZ = 3;
    for (let tj = 0; tj < TZ; tj++) for (let ti = 0; ti < TX; ti++) {
      const ia = Math.floor(ti * (nx - 1) / TX), ib = Math.floor((ti + 1) * (nx - 1) / TX), ja = Math.floor(tj * (nz - 1) / TZ), jb = Math.floor((tj + 1) * (nz - 1) / TZ);
      const w = ib - ia + 1, h = jb - ja + 1; const idx = [];
      for (let j = ja; j < jb; j++) for (let i = ia; i < ib; i++) {
        const a = j * nx + i; if (!inside[a] && !inside[a + 1] && !inside[a + nx] && !inside[a + nx + 1]) continue;
        const la = (j - ja) * w + (i - ia), lb = la + 1, lc = la + w, ld = lc + 1; idx.push(la, lc, lb, lb, lc, ld);
      }
      if (!idx.length) continue;
      const pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), col = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2);
      for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) {
        const k = j * nx + i, l = (j - ja) * w + (i - ia);
        for (let q = 0; q < 3; q++) { pos[l * 3 + q] = POS[k * 3 + q]; nor[l * 3 + q] = NOR[k * 3 + q]; col[l * 3 + q] = COL[k * 3 + q]; }
        uv[l * 2] = POS[k * 3] / 14; uv[l * 2 + 1] = -POS[k * 3 + 2] / 14;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(new THREE.BufferAttribute(w * h > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, terrain.mat); m.receiveShadow = true; group.add(m);
      tiles.push({ g: m, x0: XL[ia], x1: XL[ib], z0: ZL[ja], z1: ZL[jb] });
    }
    return { group, tiles };
  }

  const minLevel = Math.min(0, ...Array.from(lv)) * STEP;
  return { any, G, band, levelAt, inNotch, onStairs, Lc, Lk, STEP, minLevel, notches: notchList, stairs: stairsSegs, buildWalls, buildGround, levels: { lv, kind, cid } };
}
