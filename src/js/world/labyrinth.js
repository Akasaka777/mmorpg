// The labyrinth tower (v3.0): a roofless round tower standing in the field and rising to the underside of the floor above.
// A pair of great doors opens at its foot; inside, every level is a random maze and straight flights of stairs climb from
// one level to the next, all in the same scene (no loading). The top level holds the sanctuary and, behind a second pair of
// doors, the guardian's round arena, open to the shaft above.
// Layout: a square grid of 6 m cells inside the round wall, in a frame turned so that the gate is at local +z. Each level
// is a set of cells: walkable (maze), stair (a flight climbing to the next level), hole (the stairwell of the flight below)
// or void (solid). Walls stand on the edges between cells and only stop actors on their own level (height bands).
import * as THREE from 'three';
import { RNG, mixHex } from '../core/util.js';
import { Builder, box, cyl } from './buildings.js';
import { STEP_UP } from './collision.js';
import { toonMat, addOutline } from '../render/toon.js';
import * as T from '../render/textures.js';
import { stoneKit, dressWall, sconce, pillar, pedestal, crystalCluster, rubble, wallPiece, WALL_KINDS, lancetAt } from './labdeco.js';
import { TallGrass } from './tallgrass.js';
import { hallOfRoots } from './grove.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const LAB_R = 46; // outer radius of the tower wall
const WALL = 2.4, RIN = LAB_R - WALL; // wall thickness, inner radius
const CS = 6, N = 15, MID = 7, CELL_R = 39.5; // maze cell size, grid size, centre index, cells whose centre lies within CELL_R
const LH = 10, SLAB = 0.6, WT = 1, WH = LH - SLAB, FLOOR0 = 0.45; // level height, floor slab, maze wall thickness / height, raised ground floor
export const ARENA_R = 24; // the guardian's arena (inner radius of its wall; v0.5.3: 17.5 -> 24, almost twice the floor)
const SANCT_M = 5; // the sanctuary's first row of cells, counted from the centre along its axis (v0.5.3: one row further out)
const SANCT_IN = SANCT_M * CS - CS / 2, SANCT_C = SANCT_M * CS + CS / 2; // where the sanctuary begins (axis) and its middle
const GATE_HALF = 5, BAND = 9.6; // the gate opening (half width, height)
const RUN = 3 * CS, RISE = LH; // a flight of stairs: 3 cells long, one level high
const STEPS = 20, TREAD = RUN / STEPS;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export function towerLevels(floor) { return floor.id <= 3 ? 3 : Math.min(6, 3 + Math.floor(floor.id / 25)); }

const cx = (i) => (i - MID) * CS;
const idxOf = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? -1 : i + j * N);
const ij = (k) => [k % N, Math.floor(k / N)];
const VALID = (() => { const v = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) v[i + j * N] = Math.hypot(cx(i), cx(j)) <= CELL_R ? 1 : 0; return v; })();
const EK = (a, b) => (a < b ? a * 4096 + b : b * 4096 + a);
// how close a cell comes to the tower's axis (its nearest point): cells too close to the arena are left out on top
const nearO = (i, j) => Math.hypot(Math.max(0, Math.abs(cx(i)) - CS / 2), Math.max(0, Math.abs(cx(j)) - CS / 2));

// ---------------------------------------------------------------------------------------------------------------- plan
// st[k][cell]: 0 void, 1 walkable, 2 hole (stairwell of the flight below), 3 stair (the flight up to the next level)
function plan(floor, L, seed) {
  const r = new RNG(seed); const top = L - 1;
  const st = [], res = [], open = [], rooms = [];
  for (let k = 0; k < L; k++) { st.push(Uint8Array.from(VALID)); res.push(new Uint8Array(N * N)); open.push(new Set()); rooms.push([]); }
  const center = (c) => { const [i, j] = ij(c); return [cx(i), cx(j)]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // the entrance hall (level 0, at the gate) and, on top, the sanctuary before the arena
  const hall = []; for (let m = 5; m <= 6; m++) for (let q = -1; q <= 1; q++) hall.push(idxOf(MID + q, MID + m));
  for (const c of hall) res[0][c] = 1; rooms[0].push({ kind: 'hall', cells: hall });
  for (let c = 0; c < N * N; c++) { const [i, j] = ij(c); if (VALID[c] && nearO(i, j) < ARENA_R + 2) st[top][c] = 0; }
  const sa = r.int(0, 3), [ai, aj] = DIRS[sa], li = -aj, lj = ai;
  const sanct = []; for (let m = SANCT_M; m <= SANCT_M + 1; m++) for (let q = -1; q <= 1; q++) sanct.push(idxOf(MID + ai * m + li * q, MID + aj * m + lj * q));
  for (const c of sanct) res[top][c] = 1; rooms[top].push({ kind: 'sanct', cells: sanct });
  const sanctC = [ai * SANCT_C, aj * SANCT_C];
  // stairs: each flight climbs from level k (cells s1..s3, entered from s0) to level k+1 (arriving on s4); the next one
  // starts far from where the last one arrived
  const stairs = []; let arrive = [0, 33];
  for (let k = 0; k < top; k++) {
    let best = null, bs = -1;
    for (let c = 0; c < N * N; c++) for (let d = 0; d < 4; d++) {
      const [i, j] = ij(c), [di, dj] = DIRS[d], s = [];
      for (let m = 0; m <= 4; m++) s.push(idxOf(i + di * m, j + dj * m));
      if (s.some((x) => x < 0 || !VALID[x])) continue;
      if (!(st[k][s[0]] === 1 && !res[k][s[0]])) continue;
      if ([s[1], s[2], s[3]].some((x) => st[k][x] !== 1 || res[k][x] || st[k + 1][x] !== 1 || res[k + 1][x])) continue;
      if (st[k + 1][s[4]] !== 1 || res[k + 1][s[4]]) continue;
      const sc = dist(arrive, center(s[0])) + (k + 1 === top ? 0.8 * dist(center(s[4]), sanctC) : 0) + r.range(0, 14);
      if (sc > bs) { bs = sc; best = { k, d, s }; }
    }
    if (!best) return null;
    const s = best.s;
    for (let m = 1; m <= 3; m++) { st[k][s[m]] = 3; st[k + 1][s[m]] = 2; res[k + 1][s[m]] = 1; }
    for (let m = 0; m <= 3; m++) res[k][s[m]] = 1; res[k + 1][s[4]] = 1;
    stairs.push(best); arrive = center(s[4]);
  }
  // rooms: 2 x 2 cells, for fights and for treasure
  for (let k = 0; k < L; k++) {
    const want = k === top ? ['battle'] : k === 0 ? ['battle', 'treasure'] : ['battle', 'battle', 'treasure'];
    for (const kind of want) {
      for (let tries = 0; tries < (k === top ? 400 : 60); tries++) { // the top level is a narrow ring round the arena (v0.5.3)
        const i = r.int(0, N - 2), j = r.int(0, N - 2); const cells = [idxOf(i, j), idxOf(i + 1, j), idxOf(i, j + 1), idxOf(i + 1, j + 1)];
        if (cells.some((c) => st[k][c] !== 1 || res[k][c])) continue;
        for (const c of cells) res[k][c] = 1; rooms[k].push({ kind, cells }); break;
      }
    }
  }
  // the maze of each level: randomized depth-first search from where the level is entered, then a few loops
  for (let k = 0; k < L; k++) {
    const S = st[k], O = open[k], start = k === 0 ? hall[4] : stairs[k - 1].s[4];
    const seen = new Uint8Array(N * N); const stack = [start]; seen[start] = 1;
    while (stack.length) {
      const c = stack[stack.length - 1], [i, j] = ij(c); const nb = [];
      for (const [di, dj] of DIRS) { const n = idxOf(i + di, j + dj); if (n >= 0 && S[n] === 1 && !seen[n]) nb.push(n); }
      if (!nb.length) { stack.pop(); continue; }
      const n = nb[Math.floor(r.next() * nb.length)]; seen[n] = 1; O.add(EK(c, n)); stack.push(n);
    }
    const need = [start, ...(k < top ? [stairs[k].s[0]] : []), ...rooms[k].flatMap((rm) => rm.cells)];
    if (need.some((c) => !seen[c])) return null;
    for (let c = 0; c < N * N; c++) if (S[c] === 1 && !seen[c]) S[c] = 0; // cut-off pockets become solid
    for (const rm of rooms[k]) for (const a of rm.cells) for (const b of rm.cells) { const [ia, ja] = ij(a), [ib, jb] = ij(b); if (Math.abs(ia - ib) + Math.abs(ja - jb) === 1) O.add(EK(a, b)); }
    if (k < top) { const s = stairs[k].s; O.add(EK(s[0], s[1])); O.add(EK(s[1], s[2])); O.add(EK(s[2], s[3])); }
    for (let c = 0; c < N * N; c++) {
      if (S[c] !== 1) continue; const [i, j] = ij(c);
      for (const [di, dj] of [[1, 0], [0, 1]]) { const n = idxOf(i + di, j + dj); if (n >= 0 && S[n] === 1 && !O.has(EK(c, n)) && r.chance(0.08)) O.add(EK(c, n)); }
    }
  }
  return { st, open, rooms, stairs, sanct, sa, hall, top };
}

// -------------------------------------------------------------------------------------------------------------- build
// o: { floor, theme, col, x, z, y0 (ground height), gateAng (direction from the tower towards the gate), ceilY (null: open top) }
export function buildLabyrinth(o) {
  const { floor, theme, col } = o; const tx = o.x, tz = o.z, y0 = o.y0;
  const D = theme.dungeon; const L = towerLevels(floor); const top = L - 1;
  let P = null; for (let a = 0; a < 60 && !P; a++) P = plan(floor, L, floor.seed * 7 + 9001 + a * 7919);
  const { st, open, rooms, stairs, sa } = P;
  const rng = new RNG(floor.seed * 3 + 4242);
  // local frame: the gate at local +z, turned to the grid direction nearest the wanted one
  const gi = ((Math.round(o.gateAng / (Math.PI / 2)) % 4) + 4) % 4, [gx, gz] = DIRS[gi];
  const th = Math.atan2(gx, gz), cT = Math.cos(th), sT = Math.sin(th);
  const toWorld = (lx, lz) => [tx + lx * cT + lz * sT, tz - lx * sT + lz * cT];
  const toLocal = (x, z) => { const dx = x - tx, dz = z - tz; return [dx * cT - dz * sT, dx * sT + dz * cT]; };
  const base = (k) => y0 + FLOOR0 + k * LH;
  const topY = o.ceilY ? o.ceilY : base(L) + 26;
  const cellAt = (lx, lz) => idxOf(Math.round(lx / CS) + MID, Math.round(lz / CS) + MID);
  const cc = (c) => { const [i, j] = ij(c); return [cx(i), cx(j)]; };
  const cw = (c, y = 0) => { const [lx, lz] = cc(c); const [x, z] = toWorld(lx, lz); return [x, z, y]; };
  // colliders (local box -> world)
  const colBox = (lx, lz, hx, hz, opts) => { const [x, z] = toWorld(lx, lz); return col.addBox(x, z, hx, hz, -th, opts); };
  const band = (k, lo = -0.5) => [base(k) + lo, base(k) + LH - 1.0];

  // ---------------------------------------------------------------- materials
  const tex = (t, rx, ry) => { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); return c; };
  const wallM = toonMat({ map: T.stoneBlocks(D.wall, 'labwall') });
  const floorM = toonMat({ map: tex(T.dungeonFloor(D.floor), 0.25, 0.25), noCache: true });
  const trimM = toonMat({ map: T.stoneBlocks(D.wall, 'labtrim') }), goldM = toonMat({ color: 0xd2a84a }), ironM = toonMat({ color: 0x34323c });
  const outerH = topY - (y0 + BAND), shellTex = tex(T.spireTex(), 36, Math.max(1, Math.round(outerH / 16)));
  const shellM = toonMat({ map: shellTex, noCache: true });
  const bandM = toonMat({ map: tex(T.stoneBlocks('#dfe3ec', 'labband'), 64, 2.4), noCache: true });
  const flameM = new THREE.SpriteMaterial({ map: flameTex(), color: D.light, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

  const K = stoneKit(theme), deco = new RNG(floor.seed * 5 + 77), rnd = () => deco.next(); // (the looks have their own dice: mazes, monsters and chests stay as they were)
  const group = new THREE.Group(); group.name = 'labyrinth';
  const paleFlute = toonMat({ map: T.fluteTex('#dfe3ec') }), sigilM = toonMat({ map: T.sigilTex('#c89a4a', '#3a3450'), transparent: true, noCache: true }); sigilM.polygonOffset = true; sigilM.polygonOffsetFactor = -2; sigilM.polygonOffsetUnits = -2; sigilM.depthWrite = false;
  const inlay = (B, g, x, y, z, r) => { const pl = new THREE.CircleGeometry(r, 48); B.piece(g, pl, sigilM, x, y + 0.025, z, 0, { rx: -Math.PI / 2, outline: false, shadow: false }); }; // a round inlay in the floor
  const jewelM = (c) => toonMat({ color: c, emissive: c, emissiveIntensity: 0.62 });
  const flames = [], anims = [];
  const sprite = (x, y, z, s = 1.2) => { const sp = new THREE.Sprite(flameM); sp.position.set(x, y, z); sp.scale.setScalar(s); flames.push(sp); return sp; };

  // ---------------------------------------------------------------- the shell (always shown with the tower)
  const BS = new Builder(theme, rng); const sg = new THREE.Group();
  const gapO = Math.asin(GATE_HALF / LAB_R);
  BS.piece(sg, new THREE.CylinderGeometry(LAB_R, LAB_R, BAND, 96, 1, true, gapO, Math.PI * 2 - gapO * 2), bandM, 0, y0 + BAND / 2, 0, 0, { ot: 0.09 });
  BS.piece(sg, new THREE.CylinderGeometry(LAB_R, LAB_R, outerH, 96, 1, true), shellM, 0, y0 + BAND + outerH / 2, 0, 0, { ot: 0.1 });
  const shaftH = topY - base(L) + 0.6; // the open shaft above the top level
  BS.piece(sg, new THREE.CylinderGeometry(RIN, RIN, shaftH, 96, 1, true), toonMat({ map: shellTex, side: THREE.BackSide }), 0, base(L) - 0.6 + shaftH / 2, 0, 0, { outline: false, shadow: false });
  BS.piece(sg, new THREE.RingGeometry(LAB_R, LAB_R + 3, 96), trimM, 0, y0 + FLOOR0, 0, 0, { rx: -Math.PI / 2, outline: false }); // plinth
  BS.piece(sg, new THREE.CylinderGeometry(LAB_R + 3, LAB_R + 3, FLOOR0 + 0.6, 96, 1, true), trimM, 0, y0 + FLOOR0 / 2 - 0.3, 0, 0, { ot: 0.05 });
  for (const sx of [-1, 1]) BS.piece(sg, box(1, 10.4, 7.4, 3), wallM, sx * 5.5, y0 + 5.2, 42.6); // the doorway's side walls (into the vestibule)
  BS.piece(sg, box(12, 0.8, 3.2, 3), bandM, 0, y0 + BAND + 0.4, 44.6, 0, { ot: 0.05 });
  // ledges at every level, gold bands higher up, pilasters, and a flared collar where the tower meets the floor above
  for (let k = 1; k <= L; k++) BS.piece(sg, new THREE.TorusGeometry(LAB_R + 0.3, 0.55, 6, 120), k === L ? goldM : trimM, 0, base(k), 0, 0, { rx: Math.PI / 2, ot: 0.05 });
  for (let y = base(L) + 20; y < topY - 12; y += 22) BS.piece(sg, new THREE.TorusGeometry(LAB_R + 0.3, 0.7, 6, 120), goldM, 0, y, 0, 0, { rx: Math.PI / 2, ot: 0.06 });
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) / 16 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.32) continue; // not over the gate
    const h = topY - y0; BS.piece(sg, box(2.6, h, 1.6, 4), trimM, Math.sin(a) * (LAB_R + 0.6), y0 + h / 2, Math.cos(a) * (LAB_R + 0.6), a, { ot: 0.06 });
  }
  if (o.ceilY) BS.piece(sg, new THREE.CylinderGeometry(LAB_R + 12, LAB_R, 18, 96, 1, true), shellM, 0, topY - 9, 0, 0, { ot: 0.1 });
  else for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; BS.piece(sg, box(3.4, 3.2, WALL, 2), bandM, Math.sin(a) * (LAB_R - WALL / 2), topY + 1.6, Math.cos(a) * (LAB_R - WALL / 2), a); } // floor 100: an open crown
  // rows of tall windows between the pilasters, storey by storey and on up the shaft
  { const rows = []; for (let k = 1; k < L; k++) rows.push(base(k) + 5.4); for (let y = base(L) + 9; y < topY - 16; y += 22) rows.push(y);
    for (const y of rows) for (let i = 0; i < 16; i++) for (const q of [-1, 0, 1]) lancetAt(BS, sg, K, i / 16 * Math.PI * 2 + q * 0.105, LAB_R + 0.02, y, q ? 1.3 : 1.7, q ? 4.2 : 5.6);
    for (let i = 0; i < 64; i++) { const a = (i + 0.5) / 64 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.24) continue; BS.piece(sg, box(1.1, 0.9, 1.0, 2), K.pale, Math.sin(a) * (LAB_R + 0.4), y0 + BAND + 0.1, Math.cos(a) * (LAB_R + 0.4), a, { ot: 0.03 }); } }
  // the gate frame: twin pillars, lintel, gold crest, braziers
  for (const sx of [-1, 1]) { BS.piece(sg, box(2.8, 15, 2.8, 3), bandM, sx * 7.4, y0 + 7.5, 47, 0, { ot: 0.07 }); BS.piece(sg, box(3.4, 0.8, 3.4, 2), goldM, sx * 7.4, y0 + 15.2, 47); }
  BS.piece(sg, box(18.4, 2.6, 3.4, 3), bandM, 0, y0 + 16.6, 47, 0, { ot: 0.07 }); BS.piece(sg, box(19, 0.5, 3.8, 3), goldM, 0, y0 + 18.1, 47);
  BS.piece(sg, new THREE.TorusGeometry(2.4, 0.35, 6, 32), goldM, 0, y0 + 21, 47.2, 0, { ot: 0.04 });
  { const eye = new THREE.OctahedronGeometry(1.25, 0); eye.scale(0.8, 1.35, 0.5); BS.piece(sg, eye, K.crystal2, 0, y0 + 21, 47.3, 0, { ot: 0.04 }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = new THREE.ConeGeometry(0.26, i % 3 ? 1.3 : 2.1, 4); c.translate(0, 2.8 + (i % 3 ? 0.55 : 0.95), 0); c.rotateZ(-a); BS.piece(sg, c, goldM, 0, y0 + 21, 47.2, 0, { ot: 0.03 }); } }
  for (const sx of [-1, 1]) { // mouldings, inlays and rings on the twin pillars
    const px = sx * 7.4; BS.piece(sg, box(3.7, 0.9, 3.7, 2), trimM, px, y0 + 0.75, 47, 0, { ot: 0.05 }); BS.piece(sg, box(3.3, 0.4, 3.3, 2), K.pale, px, y0 + 1.4, 47, 0, { ot: 0.03 }); for (const yy of [5.2, 10.4]) BS.piece(sg, box(3.0, 0.34, 3.0, 2), goldM, px, y0 + yy, 47, 0, { ot: 0.03 }); BS.piece(sg, box(3.1, 0.5, 3.1, 2), K.pale, px, y0 + 14.6, 47, 0, { ot: 0.03 });
    for (const [yy, hh] of [[3.4, 2.7], [7.8, 4.2], [12.4, 2.9]]) { BS.piece(sg, box(1.6, hh, 0.12, 2), trimM, px, y0 + yy, 48.42, 0, { ot: 0.02 }); const rh = new THREE.OctahedronGeometry(0.5, 0); rh.scale(0.75, 1.5, 0.3); BS.piece(sg, rh, K.crystal, px, y0 + yy, 48.5, 0, { ot: 0.02 }); }
  }
  for (let i = -8; i <= 8; i++) BS.piece(sg, box(0.55, 0.5, 0.5, 1), K.pale, i * 1.06, y0 + 15.55, 48.75, 0, { ot: 0.02 }); for (let i = -3; i <= 3; i++) { const o8 = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 8); o8.rotateX(Math.PI / 2); BS.piece(sg, o8, i % 2 ? goldM : K.crystal, i * 2.4, y0 + 16.7, 48.75, 0, { ot: 0.025 }); }
  for (const sx of [-1, 1]) { BS.piece(sg, new THREE.CylinderGeometry(0.9, 0.6, 1.4, 10), trimM, sx * 11, y0 + 0.7 + FLOOR0, 50.5); BS.piece(sg, new THREE.CylinderGeometry(1.2, 0.9, 0.5, 12), ironM, sx * 11, y0 + 1.6 + FLOOR0, 50.5); }
  BS.place(sg, tx, 0, tz, th);
  const shell = BS.batch(); group.add(shell);
  for (const sx of [-1, 1]) { const [x, z] = toWorld(sx * 11, 50.5); group.add(sprite(x, y0 + 2.5 + FLOOR0, z, 2.2)); col.addCircle(x, z, 1.1, null, 3); }
  for (const sx of [-1, 1]) { const [x, z] = toWorld(sx * 7.4, 47); col.addCircle(x, z, 1.8, null, 15); }
  // the round wall: a ring of boxes with the doorway left open (stops actors and the camera at any height)
  for (let i = 0; i < 96; i++) {
    const a = (i + 0.5) / 96 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < gapO + 0.02) continue;
    const rr = LAB_R - WALL / 2, [x, z] = toWorld(Math.sin(a) * rr, Math.cos(a) * rr); col.addBox(x, z, (2 * Math.PI * LAB_R / 96) / 2 + 0.15, WALL / 2, -(th + a), { h: topY - y0 + 10, y0: y0 - 5 });
  }

  // ---------------------------------------------------------------- doors (animated, not batched)
  const doorPair = (lz, hw, h, y, mats) => {
    const leaves = [];
    for (const sx of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(sx * hw, y, lz);
      const w = hw, add = (geo, m, x, yy, z, opt = {}) => { const me = new THREE.Mesh(geo, m); me.position.set(x, yy, z); if (opt.rx) me.rotation.x = opt.rx; me.castShadow = true; me.receiveShadow = true; if (opt.ot !== 0) addOutline(me, opt.ot || 0.04); piv.add(me); return me; };
      add(box(w, h, 0.5, 2), mats.leaf, -sx * w / 2, h / 2, 0);
      for (const yy of [h * 0.18, h * 0.5, h * 0.82]) add(box(w - 0.2, 0.32, 0.62, 1), mats.band, -sx * w / 2, yy, 0, { ot: 0.02 });
      add(box(0.36, h, 0.62, 1), mats.band, -sx * (w - 0.18), h / 2, 0, { ot: 0.02 });
      for (const zz of [0.36, -0.36]) add(new THREE.TorusGeometry(0.42, 0.08, 6, 16), mats.ring, -sx * (w - 0.8), h * 0.45, zz, { ot: 0 });
      // on both faces: studs along the bands, raised panels, the plate of the ring, and a sign in gold
      const studs = [], pan = [], pl = []; for (const zz of [1, -1]) {
        for (const yy of [h * 0.18, h * 0.5, h * 0.82]) for (let i = 0; i < 7; i++) { const s2 = new THREE.ConeGeometry(0.09, 0.12, 6); s2.rotateX(zz * Math.PI / 2); s2.translate(-sx * (0.35 + i * (w - 0.7) / 6), yy, zz * 0.36); studs.push(s2); }
        for (const [y0b, y1b] of [[0.02, 0.16], [0.21, 0.47], [0.53, 0.79], [0.85, 0.98]]) for (const q of [0.29, 0.71]) { const p2 = box(w * 0.34, (y1b - y0b) * h - 0.16, 0.08, 2); p2.translate(-sx * w * q * 0.94, (y0b + y1b) / 2 * h, zz * 0.27); pan.push(p2); }
        const pt = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10); pt.rotateX(Math.PI / 2); pt.translate(-sx * (w - 0.8), h * 0.5, zz * 0.33); pl.push(pt.toNonIndexed()); const di = new THREE.OctahedronGeometry(0.55, 0); di.scale(0.62, 1.35, 0.16); di.translate(-sx * w * 0.48, h * 0.655, zz * 0.32); pl.push(di);
      } add(mergeGeometries(studs), mats.ring, 0, 0, 0, { ot: 0 }); add(mergeGeometries(pan), mats.leaf, 0, 0, 0, { ot: 0.014 }); add(mergeGeometries(pl), mats.ring, 0, 0, 0, { ot: 0.014 });
      leaves.push({ piv, sx });
    }
    return leaves;
  };
  const doorRoot = new THREE.Group(); doorRoot.position.set(tx, 0, tz); doorRoot.rotation.y = th; group.add(doorRoot);
  const gateLeaves = doorPair(44.4, 4.6, 9.0, base(0), { leaf: toonMat({ map: T.woodPlanks('#5e3e2a') }), band: ironM, ring: goldM });
  for (const lf of gateLeaves) doorRoot.add(lf.piv);
  const gateCol = colBox(0, 44.4, 4.9, 0.45, { h: 12, y0: y0 - 1 });
  const gate = { leaves: gateLeaves, col: gateCol, t: 0, want: 0, swing: 1 };

  // ---------------------------------------------------------------- levels
  const yT = base(top), arenaC = toWorld(0, 0);
  const lv = [], railM = trimM, stairM = toonMat({ map: T.stoneBlocks(D.wall, 'labstair') });
  const holeRect = (s) => { const a = cc(s[1]), b = cc(s[3]); return [Math.min(a[0], b[0]) - CS / 2, Math.max(a[0], b[0]) + CS / 2, Math.min(a[1], b[1]) - CS / 2, Math.max(a[1], b[1]) + CS / 2]; };
  const flights = stairs.map((S) => { const [di, dj] = DIRS[S.d]; const c1 = cc(S.s[1]); return { k: S.k, d: S.d, di, dj, sx: c1[0] - di * CS / 2, sz: c1[1] - dj * CS / 2, rect: holeRect(S.s), s: S.s }; });
  const flightAt = (lx, lz) => { for (const f of flights) { const u = (lx - f.sx) * f.di + (lz - f.sz) * f.dj, v = (lx - f.sx) * -f.dj + (lz - f.sz) * f.di; if (u >= -0.05 && u <= RUN + 0.05 && Math.abs(v) <= CS / 2) return [f, u]; } return null; };
  const rampY = (f, u) => Math.max(base(f.k), Math.min(base(f.k + 1), base(f.k) + (u / TREAD) * (RISE / STEPS) + 0.25));
  const sanctRoom = rooms[top].find((rm) => rm.kind === 'sanct');
  const [ai, aj] = DIRS[sa], ali = -aj, alj = ai; // sanctuary axis and its lateral
  let tall = null; // v0.14: beds of tall grass in the hall of the guardian (floor.boss.grass), none in front of its doors
  if (floor.boss.grass) {
    const gr = new RNG(floor.seed * 11 + 5), beds = [], door = Math.atan2(ai, aj); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; if (Math.cos(a - door) > 0.88) continue; const r = gr.range(3.3, 4.0), [x, z] = toWorld(Math.sin(a) * ARENA_R * 0.72, Math.cos(a) * ARENA_R * 0.72); beds.push({ c: [x, z], r, zone: -3 }); }
    tall = new TallGrass(beds, floor.seed + 7);
  }
  // v0.18: the hall of the tree king (floor.boss.stumps): roots over the floor, three broad stumps one can step onto, bowls of fire
  const stumps = !floor.boss.stumps ? null : [Math.PI / 3, Math.PI, -Math.PI / 3].map((q) => { const a = Math.atan2(ai, aj) + q, [x, z] = toWorld(Math.sin(a) * 12.2, Math.cos(a) * 12.2); return { x, z, r: 2.5, h: 0.56 }; });
  const bowls = !floor.boss.stumps ? [] : [0.25, 0.75, 1.25, 1.75].map((q) => { const a = Math.atan2(ai, aj) + q * Math.PI, [x, z] = toWorld(Math.sin(a) * 20.6, Math.cos(a) * 20.6); return { x, z, y: yT, r: 0.72 }; });
  const sanctEdge = new Set(); for (let q = -1; q <= 1; q++) sanctEdge.add(EK(idxOf(MID + ai * SANCT_M + ali * q, MID + aj * SANCT_M + alj * q), idxOf(MID + ai * (SANCT_M - 1) + ali * q, MID + aj * (SANCT_M - 1) + alj * q)));
  const hallEdge = new Set(); for (let q = -1; q <= 1; q++) hallEdge.add(EK(idxOf(MID + q, MID + 6), idxOf(MID + q, MID + 7)));
  const stairTop = new Set(stairs.map((S) => EK(S.s[3], S.s[4])));
  // what stands on each cell edge of a level: 'full' wall, 'rail' (around a stairwell) or nothing
  const edgeKind = (k, a, b) => {
    const S = st[k], O = open[k], sa2 = a >= 0 ? S[a] : 0, sb = b >= 0 ? S[b] : 0; if (!sa2 && !sb) return null;
    const e = a >= 0 && b >= 0 ? EK(a, b) : -1, walk = (v) => v === 1 || v === 3;
    if ((k === 0 && hallEdge.has(e)) || (k === top && sanctEdge.has(e))) return null;
    if (sa2 === 3 || sb === 3 || (walk(sa2) && walk(sb))) return O.has(e) ? null : 'full';
    if ((walk(sa2) && sb === 2) || (walk(sb) && sa2 === 2)) return stairTop.has(e) ? null : 'rail';
    if (sa2 === 2 && sb === 2) return null;
    return 'full'; // walkable or stairwell against solid
  };
  const forEdges = (k, fn) => { for (let j = -1; j < N; j++) for (let i = -1; i < N; i++) for (const [di, dj, o2] of [[1, 0, 'v'], [0, 1, 'h']]) { const a = idxOf(i, j), b = idxOf(i + di, j + dj); if (a < 0 && b < 0) continue; const kind = edgeKind(k, a, b); if (kind) fn(kind, o2, i, j); } };
  const maps = [], spawns = [], chests = [], interact = [], arrivals = [];
  const torchesAll = [];
  for (let k = 0; k < L; k++) {
    const S = st[k], O = open[k], B = new Builder(theme, rng), g = new THREE.Group(), y = base(k);
    const lo = band(k);
    // floor: the ground floor is a plain disc; higher floors are slabs with the stairwell cut out
    if (k === 0) { const cg = new THREE.CircleGeometry(RIN, 72), uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * RIN * 2, uv.getY(i) * RIN * 2); B.piece(g, cg, floorM, 0, y, 0, 0, { rx: -Math.PI / 2, outline: false, shadow: false }); }
    else {
      const sh = new THREE.Shape(); sh.absarc(0, 0, RIN, 0, Math.PI * 2, false);
      const f = flights[k - 1], [x0, x1, z0, z1] = f.rect; const hp = new THREE.Path(); hp.moveTo(x0, -z0); hp.lineTo(x0, -z1); hp.lineTo(x1, -z1); hp.lineTo(x1, -z0); hp.lineTo(x0, -z0); sh.holes.push(hp);
      const eg = new THREE.ExtrudeGeometry(sh, { depth: SLAB, bevelEnabled: false, curveSegments: 48 }); eg.rotateX(-Math.PI / 2); eg.translate(0, y - SLAB, 0);
      B.piece(g, eg, floorM, 0, 0, 0, 0, { outline: false });
      // the slab stops the camera (row strips around the stairwell)
      for (let j = 0; j < N; j++) {
        let run = null; const flush = () => { if (!run) return; const [a, b] = run; colBox((cx(a) + cx(b)) / 2, cx(j), (b - a + 1) * CS / 2, CS / 2, { h: SLAB, y0: y - SLAB, move: false }); run = null; };
        for (let i = 0; i < N; i++) { const c = idxOf(i, j); const solid = VALID[c] && S[c] !== 2; if (solid) { if (run) run[1] = i; else run = [i, i]; } else flush(); }
        flush();
      }
    }
    if (k === top) { // the roof over the top level, open above the arena
      const sh = new THREE.Shape(); sh.absarc(0, 0, RIN, 0, Math.PI * 2, false); const hp = new THREE.Path(); hp.absarc(0, 0, ARENA_R + 1.1, 0, Math.PI * 2, true); sh.holes.push(hp);
      const eg = new THREE.ExtrudeGeometry(sh, { depth: SLAB, bevelEnabled: false, curveSegments: 48 }); eg.rotateX(-Math.PI / 2); eg.translate(0, base(L) - SLAB, 0);
      B.piece(g, eg, floorM, 0, 0, 0, 0, { outline: false });
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = idxOf(i, j); if (VALID[c] && Math.hypot(cx(i), cx(j)) > ARENA_R + 4.5) colBox(cx(i), cx(j), CS / 2, CS / 2, { h: SLAB, y0: base(L) - SLAB, move: false }); }
    }
    // walls on cell edges, merged into runs
    const runs = { full: new Map(), rail: new Map() };
    const push = (kind, o2, line, t) => { const key = o2 + ':' + line, m = runs[kind]; if (!m.has(key)) m.set(key, []); m.get(key).push(t); };
    forEdges(k, (kind, o2, i, j) => { if (o2 === 'v') push(kind, 'v', i, j); else push(kind, 'h', j, i); });
    const walls = [];
    const wallBox = (lx, lz, w, d, h, yy, m, colOpts) => { if (h === WH && Math.max(w, d) > 2) walls.push(w > d ? { x: lx, z: lz, len: w, t: d, v: false } : { x: lx, z: lz, len: d, t: w, v: true }); B.piece(g, box(w, h, d, 4), m, lx, yy + h / 2, lz, 0, { ot: 0.05 }); if (colOpts) colBox(lx, lz, w / 2, d / 2, { h, y0: yy, ...colOpts }); };
    for (const kind of ['full', 'rail']) for (const [key, ts] of runs[kind]) {
      const [o2, ls] = key.split(':'); const line = Number(ls); ts.sort((p, q) => p - q);
      let s0 = ts[0], prev = ts[0];
      const flush = (a, b) => {
        const t0 = cx(a) - CS / 2, t1 = cx(b) + CS / 2, pos = cx(line) + CS / 2, len = t1 - t0;
        const th2 = kind === 'full' ? WT : 0.4, h = kind === 'full' ? WH : 1.15, yy = y;
        const opts = kind === 'full' ? { ly: lo } : { ly: [y - 1.0, y + LH - 1.0] };
        if (o2 === 'v') wallBox(pos, (t0 + t1) / 2, th2, len + th2, h, yy, kind === 'full' ? wallM : railM, opts);
        else wallBox((t0 + t1) / 2, pos, len + th2, th2, h, yy, kind === 'full' ? wallM : railM, opts);
      };
      for (let n = 1; n < ts.length; n++) { if (ts[n] !== prev + 1) { flush(s0, prev); s0 = ts[n]; } prev = ts[n]; }
      flush(s0, prev);
    }
    // the hall's doorway towards the gate, and on top the corridor from the sanctuary to the arena doors
    if (k === 0) {
      for (const sx of [-1, 1]) wallBox(sx * 7.25, 39, 4.5, WT, WH, y, wallM, { ly: lo });
      for (const sx of [-1, 1]) colBox(sx * 5.5, 42.5, 0.5, 4.0, { h: 10.4, y0: y0 });
    }
    if (k === top) { // v0.5.3: the vestibule spans the sanctuary's width, from the arena wall to the sanctuary
      const lw = (lat, ax) => [ali * lat + ai * ax, alj * lat + aj * ax], LAT = CS * 1.5;
      const a0 = Math.sqrt((ARENA_R + 1) ** 2 - LAT * LAT) - 0.4, len = SANCT_IN + 0.5 - a0, xw = LAT - 4.0;
      for (const sx of [-1, 1]) {
        // (wallBox takes the local x / z extents: along the axis is x when the sanctuary lies along x)
        const [px, pz] = lw(sx * LAT, a0 + len / 2); wallBox(px, pz, Math.abs(ai) ? len : WT, Math.abs(ai) ? WT : len, WH, y, wallM, { ly: lo });
        const [qx, qz] = lw(sx * (4.0 + xw / 2), ARENA_R + 1.3); wallBox(qx, qz, Math.abs(ai) ? WT : xw, Math.abs(ai) ? xw : WT, WH, y, wallM, { ly: lo });
      }
    }
    // stairs: a flight of solid steps inside cells s1..s3
    if (k < top) {
      const f = flights[k];
      for (let m = 0; m < STEPS; m++) { const u = (m + 0.5) * TREAD, h = (m + 1) * (RISE / STEPS); const lx = f.sx + f.di * u, lz = f.sz + f.dj * u; B.piece(g, box(f.di ? TREAD : CS - WT, h, f.di ? CS - WT : TREAD, 2), stairM, lx, y + h / 2, lz, 0, { ot: 0.03, shadow: false }); B.piece(g, box(f.di ? 0.12 : CS - WT, 0.1, f.di ? CS - WT : 0.12, 2), K.pale, lx - f.di * TREAD / 2, y + h - 0.045, lz - f.dj * TREAD / 2, 0, { outline: false, shadow: false }); }
    }
    // torches on the walls, glowing crystals, rubble
    const walk = (c) => c >= 0 && (S[c] === 1 || S[c] === 3);
    const cells = []; for (let c = 0; c < N * N; c++) if (S[c] === 1) cells.push(c);
    const torches = [];
    for (let t = 0; t < 400 && torches.length < 16; t++) {
      const c = cells[Math.floor(rng.next() * cells.length)], [i, j] = ij(c), d = rng.int(0, 3), [di, dj] = DIRS[d], n = idxOf(i + di, j + dj);
      if (n >= 0 && (walk(n) || S[n] === 2) && O.has(EK(c, n))) continue; if (n >= 0 && S[n] === 2) continue; // only against a wall
      if (torches.some((p) => p.c === c)) continue;
      const [lx, lz] = cc(c); const wx = lx + di * (CS / 2 - WT / 2 - 0.25), wz = lz + dj * (CS / 2 - WT / 2 - 0.25);
      sconce(B, g, K, lx + di * (CS / 2 - WT / 2 - 0.02), y + 3.45, lz + dj * (CS / 2 - WT / 2 - 0.02), Math.atan2(-di, -dj));
      torches.push({ c, x: wx - di * 0.07, z: wz - dj * 0.07 });
    }
    for (let t = 0; t < 14; t++) { const c = cells[Math.floor(rng.next() * cells.length)], [lx, lz] = cc(c); const a = rng.range(0, 6.28), rr = rng.range(1.2, 2.2); const cs = rng.range(0.25, 0.55); rng.range(0.25, 0.6); rng.range(0, 1); rng.range(0, 3); crystalCluster(B, g, K, lx + Math.cos(a) * rr, y, lz + Math.sin(a) * rr, 0.55 + cs * 1.5, rnd); }
    // mouldings on every wall, and things to look at between the torches
    { const onHole = (x, z) => { const c = cellAt(x, z); return c < 0 || !(S[c] === 1 || S[c] === 3); };
      for (const w of walls) {
        dressWall(B, g, K, w, y, WH, CS); const n = Math.round((w.len - w.t) / CS);
        for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = -w.len / 2 + w.t / 2 + (i + 0.5) * CS, x = w.x + (w.v ? s * w.t / 2 : u), z = w.z + (w.v ? u : s * w.t / 2), ox = w.v ? s : 0, oz = w.v ? 0 : s; if (deco.next() > 0.36 || onHole(x + ox * 2, z + oz * 2) || torches.some((t) => Math.hypot(t.x - x, t.z - z) < 2.2)) continue; wallPiece(B, g, K, WALL_KINDS[Math.floor(rnd() * WALL_KINDS.length)], x, y, z, Math.atan2(ox, oz), rnd); }
      }
      for (let t = 0; t < 34; t++) { const c = cells[Math.floor(rnd() * cells.length)], [lx, lz] = cc(c), sx = rnd() < 0.5 ? -1 : 1, sz = rnd() < 0.5 ? -1 : 1; rubble(B, g, K, lx + sx * 2.05, y, lz + sz * 2.05, rnd); } }
    // rooms: pillars at the corners of the fight rooms, the entrance hall, the sanctuary
    for (const rm of rooms[k]) {
      const pts = rm.cells.map(cc), mnx = Math.min(...pts.map((p) => p[0])), mxx = Math.max(...pts.map((p) => p[0])), mnz = Math.min(...pts.map((p) => p[1])), mxz = Math.max(...pts.map((p) => p[1]));
      const rcx = (mnx + mxx) / 2, rcz = (mnz + mxz) / 2;
      if (rm.kind === 'battle' || rm.kind === 'treasure') {
        pillar(B, g, K, rcx, y, rcz, 0.72, WH); { const [x, z] = toWorld(rcx, rcz); col.addCircle(x, z, 0.95, null, 0, [y - 0.5, y + LH - 1]); }
        const n = rm.kind === 'treasure' ? 1 : (floor.id <= 3 ? 2 : 3) + (k >= 2 ? 1 : 0);
        for (let q = 0; q < n; q++) { const a = (q / n) * Math.PI * 2 + rng.range(0, 1), rr = rng.range(2.8, 4.2); const [x, z] = toWorld(rcx + Math.cos(a) * rr, rcz + Math.sin(a) * rr); spawns.push({ x, z, y, k }); }
        if (rm.kind === 'treasure') { const [x, z] = toWorld(rcx + 2.2, rcz + 2.2); chests.push([x, z, y]); }
      }
      if (rm.kind === 'hall') {
        inlay(B, g, 0, y, 33, 5.2);
        for (const [px, pz] of [[-6.5, 29.5], [6.5, 29.5], [-6.5, 36.5], [6.5, 36.5]]) { pillar(B, g, K, px, y, pz, 0.7, WH, { flute: paleFlute }); const [x, z] = toWorld(px, pz); col.addCircle(x, z, 0.9, null, 0, [y - 0.5, y + LH - 1]); torches.push({ c: -1, x: px * 0.84, z: pz }); }
        // the transfer crystal and the rest crystal
        for (const [px, pz, id, label] of [[-3.2, 31.5, 'warp', '転移結晶'], [3.2, 31.5, 'crystal', '安息の結晶']]) {
          pedestal(B, g, K, px, y, pz, 0.86, 0.6);
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(id === 'warp' ? 0.8 : 0.65, 0), jewelM(id === 'warp' ? 0x9fd8ff : D.crystal)); const [x, z] = toWorld(px, pz); m.position.set(x, y + 1.8, z); m.userData.spin = true; g.userData.extra = g.userData.extra || []; g.userData.extra.push(m); anims.push({ type: 'spin', mesh: m, y: y + 1.8 });
          interact.push({ id: 'lab_' + id + k, type: id, pos: [x, z], y, r: 2.6, label, level: k }); col.addCircle(x, z, 1.0, null, 0, [y - 0.5, y + LH - 1]);
        }
      }
      if (rm.kind === 'sanct') {
        const [sx, sz] = [ai * SANCT_C, aj * SANCT_C];
        pedestal(B, g, K, sx, y, sz, 0.94, 0.6); inlay(B, g, sx, y, sz, 4.6);
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), jewelM(D.crystal)); const [x, z] = toWorld(sx, sz); m.position.set(x, y + 1.8, z); g.userData.extra = g.userData.extra || []; g.userData.extra.push(m); anims.push({ type: 'spin', mesh: m, y: y + 1.8 });
        interact.push({ id: 'lab_crystal_top', type: 'crystal', pos: [x, z], y, r: 2.6, label: '安息の結晶', level: k }); col.addCircle(x, z, 1.0, null, 0, [y - 0.5, y + LH - 1]);
        for (const q of [-1, 1]) for (const ax of [SANCT_IN + 1.5, SANCT_IN + 10.5]) { const px = ali * q * 7 + ai * ax, pz = alj * q * 7 + aj * ax; torches.push({ c: -1, x: px, z: pz }); pillar(B, g, K, px, y, pz, 0.4, 2.4, { bands: false, flute: paleFlute }); const [wx, wz] = toWorld(px, pz); col.addCircle(wx, wz, 0.6, null, 0, [y - 0.5, y + LH - 1]); }
      }
    }
    // dead ends far from the way in hold a lone monster now and then
    const deg = (c) => { const [i, j] = ij(c); let n = 0; for (const [di, dj] of DIRS) { const m = idxOf(i + di, j + dj); if (m >= 0 && O.has(EK(c, m))) n++; } return n; };
    const entryC = k === 0 ? P.hall[4] : stairs[k - 1].s[4], ec = cc(entryC);
    const inRoom = new Set(rooms[k].flatMap((rm) => rm.cells));
    const ends = cells.filter((c) => deg(c) === 1 && !inRoom.has(c) && Math.hypot(cc(c)[0] - ec[0], cc(c)[1] - ec[1]) > 14);
    for (let q = 0; q < Math.min(ends.length, floor.id <= 3 ? 2 : 3); q++) { const c = ends.splice(Math.floor(rng.next() * ends.length), 1)[0]; const [x, z] = cw(c); spawns.push({ x, z, y, k }); }
    if (!rooms[k].some((rm) => rm.kind === 'treasure') && ends.length) { const c = ends[Math.floor(rng.next() * ends.length)]; const [x, z] = cw(c); chests.push([x, z, y]); }
    // the transfer crystal where each upper level is entered
    if (k > 0) {
      const s4 = stairs[k - 1].s[4], [lx, lz] = cc(s4), f = flights[k - 1], px = lx + f.di * 1.6 - f.dj * 1.9, pz = lz + f.dj * 1.6 + f.di * 1.9;
      pedestal(B, g, K, px, y, pz, 0.7, 0.5);
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), jewelM(0x9fd8ff)); const [x, z] = toWorld(px, pz); m.position.set(x, y + 1.6, z); g.userData.extra = g.userData.extra || []; g.userData.extra.push(m); anims.push({ type: 'spin', mesh: m, y: y + 1.6 });
      interact.push({ id: 'lab_warp' + k, type: 'warp', pos: [x, z], y, r: 2.4, label: '転移結晶', level: k }); col.addCircle(x, z, 0.8, null, 0, [y - 0.5, y + LH - 1]);
      const [ax2, az2] = toWorld(lx + f.di * 2.6, lz + f.dj * 2.6); arrivals.push([ax2, az2, y]);
    } else { const [x, z] = toWorld(0, 34); arrivals.push([x, z, y]); }
    torchesAll.push(torches);
    B.place(g, tx, 0, tz, th);
    const lg = B.batch(); lg.name = 'lab-level-' + k;
    for (const m of g.userData.extra || []) lg.add(m);
    for (const t of torches) { const [x, z] = toWorld(t.x, t.z); lg.add(sprite(x, y + 4.1, z, 1.1)); }
    group.add(lg); lv.push(lg);
    // map of the level (north-up, world coordinates)
    maps.push(drawLevel(k));
  }

  // ---------------------------------------------------------------- the guardian's arena (top level)
  const BA = new Builder(theme, rng), ag = new THREE.Group();
  const gapA = Math.asin(4.0 / (ARENA_R + 0.5)); // the boss doors face the sanctuary
  const aAng = Math.atan2(ai, aj); // the sanctuary axis as a cylinder angle (from +z towards +x)
  const ringH = LH + 6;
  const ringUV = (geo, w, h) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(w / 4), uv.getY(i) * h / 4); return geo; }; // stones of the same size as in the maze
  for (const [rr, side] of [[ARENA_R + 1, THREE.FrontSide], [ARENA_R, THREE.BackSide]]) BA.piece(ag, ringUV(new THREE.CylinderGeometry(rr, rr, ringH, 72, 1, true, aAng + gapA, Math.PI * 2 - gapA * 2), (Math.PI * 2 - gapA * 2) * rr, ringH), toonMat({ map: stumps ? T.barkTex('#a07c54') : T.stoneBlocks(D.wall, 'labwall'), side }), 0, yT + ringH / 2, 0, 0, { ot: 0.05, outline: side === THREE.FrontSide });
  BA.piece(ag, new THREE.RingGeometry(ARENA_R, ARENA_R + 1, 72, 1, aAng + gapA - Math.PI / 2, Math.PI * 2 - gapA * 2), trimM, 0, yT + ringH, 0, 0, { rx: -Math.PI / 2, outline: false });
  for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * Math.PI * 2; const d2 = Math.atan2(Math.sin(a - aAng), Math.cos(a - aAng)); if (Math.abs(d2) < gapA + 0.1) continue; BA.piece(ag, box(1.6, 1.4, 1.3, 2), trimM, Math.sin(a) * (ARENA_R + 0.5), yT + ringH + 0.7, Math.cos(a) * (ARENA_R + 0.5), a, { ot: 0.03 }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const px = Math.sin(a) * ARENA_R * 0.8, pz = Math.cos(a) * ARENA_R * 0.8; pillar(BA, ag, K, px, yT, pz, 0.84, WH + 2.2, { ry: a }); const [x, z] = toWorld(px, pz); col.addCircle(x, z, 1.1, null, 0, [yT - 0.5, yT + LH - 1]); const [fx, fz] = toWorld(px * 0.9, pz * 0.9); lv[top].add(sprite(fx, yT + 4.6, fz, 1.3)); }
  if (!stumps) inlay(BA, ag, 0, yT, 0, ARENA_R * 0.5);
  { const P = (a, r) => [Math.sin(a) * r, Math.cos(a) * r], open2 = (a, w) => Math.abs(Math.atan2(Math.sin(a - aAng), Math.cos(a - aAng))) < gapA + w; // the ring wall: skirting, string courses, buttresses, banners and shields
    for (const [yy, hh, t, m] of [[0.3, 0.6, 0.36, K.trim], [5.2, 0.26, 0.24, K.pale], [ringH - 0.3, 0.5, 0.36, K.trim]]) for (let i = 0; i < 72; i++) { const a = (i + 0.5) / 72 * Math.PI * 2; if (open2(a, 0.03)) continue; const [x, z] = P(a, ARENA_R - t / 2 + 0.04); BA.piece(ag, box(2 * Math.PI * ARENA_R / 72 + 0.02, hh, t, 2), m, x, yT + yy, z, a, { ot: 0.02 }); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, b = (i + 0.5) / 24 * Math.PI * 2; if (!open2(a, 0.07)) { const [x, z] = P(a, ARENA_R - 0.18); BA.piece(ag, box(1.0, ringH - 0.4, 0.5, 2), K.trim, x, yT + (ringH - 0.4) / 2, z, a, { ot: 0.03 }); BA.piece(ag, box(1.3, 0.4, 0.8, 2), K.pale, x, yT + 5.2, z, a, { ot: 0.02 }); BA.piece(ag, box(1.3, 0.8, 0.8, 2), K.pale, x, yT + 0.4, z, a, { ot: 0.02 }); } if (!open2(b, 0.12)) { const [x, z] = P(b, ARENA_R - 0.02); wallPiece(BA, ag, K, stumps ? (i % 3 === 2 ? 'niche' : 'ivy') : i % 3 === 0 ? 'arms' : i % 3 === 1 ? 'banner' : 'niche', x, yT + (i % 3 === 1 ? 1.4 : 0.6), z, b + Math.PI, rnd); } }
  }
  BA.place(ag, tx, 0, tz, th);
  const arenaG = BA.batch(); lv[top].add(arenaG);
  if (!stumps) { const sig = new THREE.Mesh(new THREE.RingGeometry(ARENA_R * 0.52, ARENA_R * 0.52 + 0.6, 72), new THREE.MeshBasicMaterial({ color: D.crystal, transparent: true, opacity: 0.45, depthWrite: false })); sig.rotation.x = -Math.PI / 2; sig.position.set(arenaC[0], yT + 0.05, arenaC[1]); lv[top].add(sig); }
  for (let i = 0; i < 60; i++) { const a = (i + 0.5) / 60 * Math.PI * 2; const d2 = Math.atan2(Math.sin(a - aAng), Math.cos(a - aAng)); if (Math.abs(d2) < gapA + 0.06) continue; const rr = ARENA_R + 0.5; const [x, z] = toWorld(Math.sin(a) * rr, Math.cos(a) * rr); col.addBox(x, z, (2 * Math.PI * rr / 60) / 2 + 0.1, 0.5, -(th + a), { h: ringH, y0: yT, ly: [yT - 0.5, yT + LH - 1] }); }
  // the tall grass of the hall, on beds of earth between the pillars
  if (tall) {
    const beds = tall.patches, soil = toonMat({ color: '#6d6a3c' }), turf = toonMat({ color: '#7fa64a' }), up = yT + 0.02;
    for (const b of beds) [[1.06, soil, 0], [0.92, turf, 0.02]].forEach(([k, m, y]) => { const sh = new THREE.Shape(); for (let q = 0; q <= 40; q++) { const a = q / 40 * Math.PI * 2, r = b.r * k * (1 + 0.05 * Math.sin(a * 5 + b.c[0]) + 0.035 * Math.sin(a * 9 + b.c[1])); sh[q ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const d = new THREE.Mesh(new THREE.ShapeGeometry(sh), m); d.rotation.x = -Math.PI / 2; d.position.set(b.c[0], up + y, b.c[1]); d.receiveShadow = true; lv[top].add(d); });
    const g0 = new THREE.Color('#6f9c3a'), g1 = new THREE.Color('#a9c95a'); lv[top].add(tall.build({ H: () => yT + 0.04, quality: o.quality, free: () => true, colour: (x, z, c) => c.copy(g0).lerp(g1, 0.5 + 0.5 * Math.sin(x * 0.7) * Math.cos(z * 0.6)) }));
  }
  if (stumps) {
    { const g = new THREE.CircleGeometry(ARENA_R - 0.05, 64), n = g.attributes.uv; for (let i = 0; i < n.count; i++) n.setXY(i, (n.getX(i) - 0.5) * 8, (n.getY(i) - 0.5) * 8); const m = new THREE.Mesh(g, toonMat({ color: mixHex(theme.ground[2], '#8a7048', 0.42), map: T.groundDetail(), noCache: true })); m.rotation.x = -Math.PI / 2; m.position.set(arenaC[0], yT + 0.03, arenaC[1]); m.receiveShadow = true; lv[top].add(m); } // moss and earth over the stones
    hallOfRoots({ theme, x: arenaC[0], z: arenaC[1], y: yT, R: ARENA_R, stumps, door: th + aAng, seed: floor.seed, put: (g) => lv[top].add(g) });
    const iron = toonMat({ color: '#5c5248' }), coal = toonMat({ color: '#3a2c28', emissive: '#a8401a' }), base = toonMat({ map: T.barkTex(theme.trunk) });
    for (const b of bowls) { // a dish of iron on a stem of wood, coals and a flame
      const g = new THREE.Group(), P = (geo, m, y, ot) => { const q = new THREE.Mesh(geo, m); q.position.y = y; q.castShadow = q.receiveShadow = true; g.add(q); if (ot) g.add(addOutline(q, ot, 0x2c2420)); };
      P(new THREE.CylinderGeometry(0.24, 0.42, 0.9, 9), base, 0.45, 0.024); P(new THREE.CylinderGeometry(0.72, 0.34, 0.42, 16, 1, true), iron, 1.08, 0.026); P(new THREE.TorusGeometry(0.72, 0.06, 6, 20).rotateX(Math.PI / 2), iron, 1.29, 0.02); P(new THREE.SphereGeometry(0.64, 14, 6, 0, 6.283, 0, 1.2).scale(1, 0.34, 1), coal, 1.16, 0); g.position.set(b.x, yT, b.z); lv[top].add(g);
      const f = sprite(b.x, yT + 1.86, b.z, 1.9); lv[top].add(f); b.flame = f; col.addCircle(b.x, b.z, b.r, null, 0, [yT - 0.5, yT + LH - 1]);
    }
  }
  // boss doors in the arena wall
  const bossRoot = new THREE.Group(); bossRoot.position.set(tx, 0, tz); bossRoot.rotation.y = th + aAng; group.add(bossRoot);
  const bossLeaves = doorPair(ARENA_R + 0.5, 3.7, 8.0, yT, { leaf: toonMat({ color: 0x3a3440 }), band: goldM, ring: goldM });
  for (const lf of bossLeaves) bossRoot.add(lf.piv);
  const bossColLocal = [Math.sin(aAng) * (ARENA_R + 0.5), Math.cos(aAng) * (ARENA_R + 0.5)];
  const bossCol = (() => { const [x, z] = toWorld(...bossColLocal); return col.addBox(x, z, 3.9, 0.45, -(th + aAng), { h: 9, y0: yT, ly: [yT - 0.5, yT + LH - 1] }); })();
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 8), new THREE.MeshBasicMaterial({ map: barrierTex(), color: 0xff8a7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  barrier.position.set(0, yT + 4, ARENA_R - 0.4); bossRoot.add(barrier);
  const bossDoor = { leaves: bossLeaves, col: bossCol, t: 0, want: 0, swing: 1, barrier };
  const bdPos = toWorld(ai * (ARENA_R + 4), aj * (ARENA_R + 4));
  interact.push({ id: 'bossdoor', type: 'bossdoor', pos: bdPos, y: yT, r: 4.2, label: '守護者の扉', level: top });
  const gatePos = toWorld(0, 51.5);
  interact.push({ id: 'entrance', type: 'labgate', pos: gatePos, y: y0, r: 7, label: '迷宮楼の大扉', level: -1 });

  // the point light that follows the player inside
  const light = new THREE.PointLight(D.light, 0, 26, 1.3); light.position.set(tx, base(0) + 4, tz); group.add(light);

  // ---------------------------------------------------------------- queries
  const levelOf = (y) => Math.max(0, Math.min(top, Math.floor((y - base(0) + 1.2) / LH)));
  const inside = (x, z, pad = 0) => { const dx = x - tx, dz = z - tz; return dx * dx + dz * dz < (RIN + pad) * (RIN + pad); };
  // the floor under (x, z) for an actor standing at height y (null: not the tower's business)
  const heightAt = (x, z, y) => {
    const dx = x - tx, dz = z - tz; if (Math.abs(dx) > LAB_R + 3.2 || Math.abs(dz) > LAB_R + 3.2) return null;
    const r2 = dx * dx + dz * dz; if (r2 > (LAB_R + 3) * (LAB_R + 3)) return null;
    if (y === undefined || r2 > RIN * RIN) return base(0); // the plinth / the ground floor
    const [lx, lz] = toLocal(x, z), lim = y + STEP_UP; let h = base(0);
    const c = cellAt(lx, lz);
    for (let k = 1; k < L; k++) { const yk = base(k); if (yk > lim) break; if (c < 0 || st[k][c] !== 2) h = yk; }
    const fl = flightAt(lx, lz); if (fl) { const ry = rampY(fl[0], fl[1]); if (ry <= lim && ry > h) h = ry; }
    if (stumps && h === yT) for (const s of stumps) if (yT + s.h <= lim && (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z) < s.r * s.r) return yT + s.h; // (v0.18: up on a stump)
    return h;
  };
  // the node an actor stands on for routes: a level's cell (stairs count as the level they climb from), or -1 outside the
  // tower / in the doorway; null somewhere unreachable
  const outside = -1, hallOut = idxOf(MID, MID + 6);
  const nodeOf = (x, z, y) => {
    const [lx, lz] = toLocal(x, z); if (lx * lx + lz * lz > (RIN + 0.5) * (RIN + 0.5) || (lz > 38.5 && Math.abs(lx) < 5.2)) return outside;
    const c = cellAt(lx, lz); if (c < 0) return null;
    for (let k = top; k >= 0; k--) if (y >= base(k) - 1.4 && (st[k][c] === 1 || st[k][c] === 3)) return k * 1000 + c;
    return null;
  };
  const links = (node) => {
    if (node === outside) return [hallOut];
    const k = Math.floor(node / 1000), c = node % 1000, [i, j] = ij(c), out = [];
    for (const [di, dj] of DIRS) { const n = idxOf(i + di, j + dj); if (n >= 0 && open[k].has(EK(c, n))) out.push(k * 1000 + n); }
    if (k < top && c === stairs[k].s[3]) out.push((k + 1) * 1000 + stairs[k].s[4]);
    if (k > 0 && c === stairs[k - 1].s[4]) out.push((k - 1) * 1000 + stairs[k - 1].s[3]);
    if (node === hallOut) out.push(outside);
    return out;
  };
  let bfsKey = null, bfs = null;
  const distFrom = (tn) => {
    if (bfsKey === tn) return bfs; const m = new Map([[tn, 0]]), q = [tn];
    for (let h = 0; h < q.length; h++) { const d = m.get(q[h]); for (const n of links(q[h])) if (!m.has(n)) { m.set(n, d + 1); q.push(n); } }
    bfsKey = tn; bfs = m; return m;
  };
  // next waypoint from (x, z, y) towards (tx2, tz2, ty) through the maze; null when the tower has nothing to do with it
  const route = (x, z, tx2, tz2, y = 0, ty = y) => {
    const a = nodeOf(x, z, y), b = nodeOf(tx2, tz2, ty);
    if (a === null || b === null || (a === outside && b === outside)) return null;
    if (a === b) return [tx2, tz2];
    const m = distFrom(b), da = m.get(a); if (da === undefined) return null;
    const [lx, lz] = toLocal(x, z);
    for (const n of links(a)) {
      if (m.get(n) !== da - 1) continue;
      if (n === outside) return lz < 38.5 ? toWorld(0, 40) : toWorld(0, 53);
      if (a === outside) return lz < 47 && Math.abs(lx) < 5 ? toWorld(0, 36) : toWorld(0, 52);
      return cw(n % 1000);
    }
    return null;
  };
  const arenaAt = (x, z, y, pad = 0) => y > yT - 1.5 && y < yT + LH - 1 && Math.hypot(x - arenaC[0], z - arenaC[1]) < ARENA_R - pad;
  const sanctAt = (x, z, y) => { if (y < yT - 1.5 || y > yT + LH - 1) return false; const [lx, lz] = toLocal(x, z), c = cellAt(lx, lz); return sanctRoom.cells.includes(c); };
  const areaName = (x, z, y) => {
    if (!inside(x, z, 0.5) || y > base(L) + 2) return null;
    if (arenaAt(x, z, y)) return floor.boss.name + 'の間';
    if (sanctAt(x, z, y)) return '安息の間';
    return `迷宮楼 ${levelOf(y) + 1}階`;
  };
  // stairs of a level for the map and the objective: the way up (foot of the flight) and the way down (its top)
  const upAt = (k) => { if (k >= top) return null; const f = flights[k]; const [x, z] = toWorld(f.sx - f.di * 1.2, f.sz - f.dj * 1.2); return [x, z]; };
  const downAt = (k) => { if (k <= 0) return null; const f = flights[k - 1]; const [x, z] = toWorld(f.sx + f.di * (RUN + 1.5), f.sz + f.dj * (RUN + 1.5)); return [x, z]; };

  // visibility: the shell always; inside, the player's level and the ones above and below; outside near the open gate, level 0
  const update = (px, pz, py) => {
    const inT = inside(px, pz, 0.5) && py < base(L) + 2, k = levelOf(py);
    const nearGate = Math.hypot(px - gatePos[0], pz - gatePos[1]) < 70 && gate.t > 0.02;
    for (let i = 0; i < L; i++) lv[i].visible = inT ? Math.abs(i - k) <= 1 : i === 0 && nearGate;
    return inT;
  };
  const animDoor = (d, dt) => {
    if (d.t === d.want) return false;
    d.t = d.want > d.t ? Math.min(d.want, d.t + dt / 1.6) : Math.max(d.want, d.t - dt / 1.1);
    const e = d.t * d.t * (3 - 2 * d.t), a = e * Math.PI * 0.52;
    for (const lf of d.leaves) lf.piv.rotation.y = d.swing * lf.sx * -a;
    return true;
  };
  const setDoor = (d, on) => { d.want = on ? 1 : 0; d.col.off = !!on; };

  function drawLevel(k) {
    const Wm = 104, NPX = 512, s = NPX / Wm; const cv = document.createElement('canvas'); cv.width = cv.height = NPX; const g = cv.getContext('2d');
    const px = (x) => (x - tx + Wm / 2) * s, pz = (z) => (z - tz + Wm / 2) * s; const S = st[k];
    g.fillStyle = '#211e2a'; g.beginPath(); g.arc(px(tx), pz(tz), LAB_R * s, 0, 7); g.fill();
    g.strokeStyle = '#8a8296'; g.lineWidth = WALL * s; g.beginPath(); g.arc(px(tx), pz(tz), (LAB_R - WALL / 2) * s, 0, 7); g.stroke();
    const rect = (lx0, lz0, lx1, lz1, col2) => { const a = toWorld(lx0, lz0), b = toWorld(lx1, lz1); g.fillStyle = col2; g.fillRect(px(Math.min(a[0], b[0])), pz(Math.min(a[1], b[1])), Math.abs(b[0] - a[0]) * s + 0.5, Math.abs(b[1] - a[1]) * s + 0.5); };
    const fl = D.floor; const light2 = '#c9c2b2';
    for (let c = 0; c < N * N; c++) { const [lx, lz] = cc(c); if (S[c] === 1 || S[c] === 3) rect(lx - CS / 2, lz - CS / 2, lx + CS / 2, lz + CS / 2, S[c] === 3 ? '#e6dcc4' : light2); else if (S[c] === 2) rect(lx - CS / 2, lz - CS / 2, lx + CS / 2, lz + CS / 2, '#0d0b12'); }
    for (const rm of rooms[k]) for (const c of rm.cells) { const [lx, lz] = cc(c); rect(lx - CS / 2, lz - CS / 2, lx + CS / 2, lz + CS / 2, rm.kind === 'hall' ? '#d8e6f0' : rm.kind === 'sanct' ? '#cdeedb' : rm.kind === 'treasure' ? '#efe0b0' : '#d6cbb6'); }
    if (k === 0) rect(-5, 39, 5, 46, light2);
    if (k === top) { rect(ali * -4 + ai * (ARENA_R + 0.5), alj * -4 + aj * (ARENA_R + 0.5), ali * 4 + ai * SANCT_IN, alj * 4 + aj * SANCT_IN, light2); g.fillStyle = '#e8c0b0'; g.beginPath(); g.arc(px(arenaC[0]), pz(arenaC[1]), ARENA_R * s, 0, 7); g.fill(); g.strokeStyle = '#3a2a30'; g.lineWidth = 1 * s; g.stroke(); if (tall) tall.draw(g, px, pz, (r) => r * s); if (stumps) for (const q of stumps) { g.fillStyle = '#c9986a'; g.beginPath(); g.arc(px(q.x), pz(q.z), q.r * s, 0, 7); g.fill(); g.lineWidth = 0.5 * s; g.strokeStyle = '#6e4e36'; g.stroke(); } for (const q of bowls) { g.fillStyle = '#ff9a3a'; g.beginPath(); g.arc(px(q.x), pz(q.z), 0.9 * s, 0, 7); g.fill(); } }
    void fl;
    // walls (rails dashed)
    g.strokeStyle = '#2a2230'; g.lineCap = 'square'; g.lineWidth = Math.max(2, WT * s);
    forEdges(k, (kind, o2, i, j) => {
      let p0, p1; if (o2 === 'v') { const x = cx(i) + CS / 2; p0 = toWorld(x, cx(j) - CS / 2); p1 = toWorld(x, cx(j) + CS / 2); } else { const z = cx(j) + CS / 2; p0 = toWorld(cx(i) - CS / 2, z); p1 = toWorld(cx(i) + CS / 2, z); }
      g.setLineDash(kind === 'rail' ? [3, 3] : []); g.beginPath(); g.moveTo(px(p0[0]), pz(p0[1])); g.lineTo(px(p1[0]), pz(p1[1])); g.stroke();
    });
    g.setLineDash([]);
    if (k < top) { const f = flights[k]; g.strokeStyle = 'rgba(60,50,40,0.6)'; g.lineWidth = 1.2; for (let m = 1; m < STEPS; m += 2) { const u = m * TREAD; const a = toWorld(f.sx + f.di * u - f.dj * 2.5, f.sz + f.dj * u + f.di * 2.5), b = toWorld(f.sx + f.di * u + f.dj * 2.5, f.sz + f.dj * u - f.di * 2.5); g.beginPath(); g.moveTo(px(a[0]), pz(a[1])); g.lineTo(px(b[0]), pz(b[1])); g.stroke(); } }
    if (k === 0) { const a = toWorld(-4.6, 45), b = toWorld(4.6, 45); g.strokeStyle = '#7fd8ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(px(a[0]), pz(a[1])); g.lineTo(px(b[0]), pz(b[1])); g.stroke(); }
    return { canvas: cv, world: Wm, ox: tx, oz: tz, level: k };
  }

  return {
    group, shell, lv, levels: L, top, x: tx, z: tz, y0, base, LH, R: LAB_R, rin: RIN, topY, th, toWorld, toLocal, levelOf, inside, heightAt, route, nodeOf,
    gate, bossDoor, setDoor, animDoor, gatePos, sealPos: toWorld(0, 46.9), sealY: base(0) + 4.6, sealRot: th, bdPos,
    arena: { x: arenaC[0], z: arenaC[1], y: yT, r: ARENA_R }, arenaAt, tall, stumps, bowls, sanctAt, sanct: (() => { const [x, z] = toWorld(ai * SANCT_C, aj * SANCT_C); return { x, z, y: yT }; })(),
    spawns, chests, interact, arrivals, maps, light, flames, anims, areaName, upAt, downAt, update,
    fogKey: (k) => 'v17t' + floor.id + '_' + k, // v0.17: the towers stand elsewhere, so the explored maps start afresh
  };
}

let _flame = null, _barrier = null;
export function flameTex() {
  if (_flame) return _flame;
  const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 62, 2, 32, 58, 32); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.35, 'rgba(255,200,120,0.9)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(58, 50, 50, 70); g.quadraticCurveTo(32, 96, 14, 70); g.quadraticCurveTo(6, 50, 32, 4); g.fill();
  _flame = new THREE.CanvasTexture(c); _flame.colorSpace = THREE.SRGBColorSpace; return _flame;
}
export function barrierTex() {
  if (_barrier) return _barrier;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; for (let x = 4; x < 64; x += 12) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 6, 0); g.stroke(); }
  _barrier = new THREE.CanvasTexture(c); _barrier.colorSpace = THREE.SRGBColorSpace; return _barrier;
}

// The way out at the top of the tower of the floor below (v3.0): it comes up through this floor as a raised round stone
// platform crowned by a ring of pillars. In its middle a stairwell leads back down; a broad flight of steps runs from the
// platform down to the ground (local +z, towards the kingdom). o: { theme, col, x, z, y (ground), ang, seed }
export function buildExit(o) {
  const { theme, col, x, z, y } = o; const rng = new RNG(o.seed); const D = theme.dungeon;
  const th = o.ang, cT = Math.cos(th), sT = Math.sin(th);
  const toWorld = (lx, lz) => [x + lx * cT + lz * sT, z - lx * sT + lz * cT];
  const toLocal = (wx, wz) => { const dx = wx - x, dz = wz - z; return [dx * cT - dz * sT, dx * sT + dz * cT]; };
  const PR = 15, TOP = 3.2, HW = 2.3, HL0 = -3.6, HL1 = 3.6, SW = 3.6, SRUN = 7.5; // platform radius / height, the well, the outer stair
  const B = new Builder(theme, rng), g = new THREE.Group();
  const stoneM = toonMat({ map: T.stoneBlocks('#dfe3ec', 'labband') }), trimM = toonMat({ map: T.stoneBlocks(D.wall, 'labtrim') }), goldM = toonMat({ color: 0xd2a84a });
  const darkM = new THREE.MeshBasicMaterial({ color: 0x07060c }), K = stoneKit(theme, '#cfd2dc'), paleFlute = toonMat({ map: T.fluteTex('#dfe3ec') });
  { // the platform with the well cut out
    const sh = new THREE.Shape(); sh.absarc(0, 0, PR, 0, Math.PI * 2, false);
    const hp = new THREE.Path(); hp.moveTo(-HW, -HL0); hp.lineTo(-HW, -HL1); hp.lineTo(HW, -HL1); hp.lineTo(HW, -HL0); hp.lineTo(-HW, -HL0); sh.holes.push(hp);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: TOP + 0.6, bevelEnabled: false, curveSegments: 40 }); eg.rotateX(-Math.PI / 2); eg.translate(0, y - 0.6, 0);
    const t = T.stoneBlocks('#dfe3ec', 'exitplat').clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25);
    B.piece(g, eg, toonMat({ map: t, noCache: true }), 0, 0, 0, 0, { ot: 0.06 });
  }
  B.piece(g, new THREE.TorusGeometry(PR, 0.3, 6, 72), goldM, 0, y + TOP, 0, 0, { rx: Math.PI / 2, ot: 0.03 });
  for (let i = 0; i < 40; i++) { const a = (i + 0.5) / 40 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.36) continue; const px = Math.sin(a) * PR, pz = Math.cos(a) * PR; B.piece(g, box(0.5, TOP - 0.3, 0.34, 2), trimM, px, y + TOP / 2 - 0.1, pz, a, { ot: 0.025 }); if (i % 2) { const j = new THREE.OctahedronGeometry(0.34, 0); j.scale(0.8, 1.4, 0.4); B.piece(g, j, K.crystal, Math.sin(a + 0.078) * (PR + 0.04), y + TOP * 0.52, Math.cos(a + 0.078) * (PR + 0.04), a + 0.078, { ot: 0.02 }); } }
  for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * Math.PI * 2; B.piece(g, box(0.62, 0.5, 0.5, 1), trimM, Math.sin(a) * 12.8, y + TOP + 9.5, Math.cos(a) * 12.8, a, { ot: 0.02 }); }
  // steps going down into the well (towards local -z), and darkness below
  for (let i = 0; i < 7; i++) { const top = y + TOP - (i + 1) * 0.45; B.piece(g, box(HW * 2, top - y + 0.6, 1.0, 2), trimM, 0, (top + y - 0.6) / 2, HL1 - 0.5 - i * 1.0, 0, { ot: 0.02, shadow: false }); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 1.4), darkM); m.rotation.x = -Math.PI / 2; m.position.set(0, y + 0.02, HL0 + 0.7); g.add(m); const w = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, TOP), darkM); w.position.set(0, y + TOP / 2, HL0 + 0.05); g.add(w); }
  // railings round the well (open at its head, local +z)
  for (const [lx, lz, w, d] of [[-HW - 0.2, 0, 0.4, HL1 - HL0], [HW + 0.2, 0, 0.4, HL1 - HL0], [0, HL0 - 0.2, HW * 2 + 0.8, 0.4]]) { B.piece(g, box(w, 1.1, d, 1), stoneM, lx, y + TOP + 0.55, lz, 0, { ot: 0.03 }); const [wx, wz] = toWorld(lx, lz); col.addBox(wx, wz, w / 2, d / 2, -th, { h: 1.1, y0: y + TOP, ly: [y + 2.4, y + TOP + 3] }); }
  { const [wx, wz] = toWorld(0, HL1 - 0.4); col.addBox(wx, wz, HW, 0.4, -th, { h: 1, y0: y + TOP, ly: [y + 2.4, y + TOP + 3], camera: false }); } // nobody steps into the well
  // the crown: eight pillars and a ring beam
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; const px = Math.sin(a) * 12.8, pz = Math.cos(a) * 12.8; pillar(B, g, K, px, y + TOP, pz, 0.78, 8.3, { flute: paleFlute, ry: a }); const [wx, wz] = toWorld(px, pz); col.addCircle(wx, wz, 0.9, null, 0, [y + 2.4, y + TOP + 3]); }
  const beamG = new THREE.TorusGeometry(12.8, 0.7, 6, 64); { const uv = beamG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 20, uv.getY(i) * 1.1); }
  B.piece(g, beamG, stoneM, 0, y + TOP + 8.8, 0, 0, { rx: Math.PI / 2, ot: 0.05 });
  // the broad stair from the platform edge down to the ground
  const nS = 8; for (let i = 0; i < nS; i++) { const top = y + TOP - (i + 0.5) * (TOP / nS); B.piece(g, box(SW * 2, top - y + 0.6, SRUN / nS + 0.02, 2), stoneM, 0, (top + y - 0.6) / 2, PR - 0.6 + (i + 0.5) * (SRUN / nS), 0, { ot: 0.03 }); }
  for (const sx of [-1, 1]) B.piece(g, box(0.8, 1.6, SRUN + 1.2, 2), trimM, sx * (SW + 0.4), y + 0.6, PR + SRUN / 2 - 0.4, 0, { ot: 0.04 });
  B.place(g, x, 0, z, th);
  const group = B.batch(); group.name = 'exit';
  // a column of soft light rising from the well
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 26, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.set(x, y + TOP + 13, z); group.add(beam);
  // the platform's edge stops anyone walking in from the ground (the stair aside); from the top one may step down
  const gapA = Math.asin((SW + 0.6) / PR);
  for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < gapA) continue; const [wx, wz] = toWorld(Math.sin(a) * (PR - 0.3), Math.cos(a) * (PR - 0.3)); col.addBox(wx, wz, (2 * Math.PI * PR / 48) / 2 + 0.1, 0.35, -(th + a), { h: TOP + 0.6, y0: y - 0.6, ly: [y - 5, y + 2.3] }); }
  for (const sx of [-1, 1]) { const [wx, wz] = toWorld(sx * (SW + 0.4), PR + SRUN / 2 - 0.4); col.addBox(wx, wz, 0.4, SRUN / 2 + 0.6, -th, { h: 1.6, y0: y - 0.2 }); }
  const heightAt = (wx, wz, yy) => {
    const dx = wx - x, dz = wz - z; if (Math.abs(dx) > PR + SRUN + 1 || Math.abs(dz) > PR + SRUN + 1) return null;
    const [lx, lz] = toLocal(wx, wz), r = Math.hypot(lx, lz);
    if (Math.abs(lx) <= SW + 0.1 && lz > PR - 1.2 && lz < PR + SRUN) return y + TOP * Math.max(0, Math.min(1, (PR + SRUN - lz) / SRUN)); // the broad stair
    if (r < PR) return yy === undefined || yy > y + 2.2 ? y + TOP : null;
    return null;
  };
  const [ix, iz] = toWorld(0, HL1 + 0.8), [sx2, sz2] = toWorld(0, HL1 + 3.2);
  return { group, beam, heightAt, x, z, y: y + TOP, spawn: [sx2, sz2], spawnFace: th, interact: { id: 'descend', type: 'descend', pos: [ix, iz], y: y + TOP, r: 2.8, label: '迷宮楼の出口（下の層へ戻る）' }, radius: PR + SRUN };
}
