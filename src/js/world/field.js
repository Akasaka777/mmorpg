// One floor's outdoor area: a large floating island made of two discs that meet at the north wall.
// - South disc (r 400): the walled country (v2.2): a city of streets and blocks around the old town (guild, smithy,
//   shops), a market square and the royal castle.
// - North disc (r 500, v2.3): the wild beyond the north gate with the hunting grounds, the landmarks and the hidden
//   labyrinth tower. The north gate is the only way between the two.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, clamp } from '../core/util.js';
import { THEMES } from '../data/themes.js';
import { Terrain, islandUnderside, Scatter, distToPath } from './nature.js';
import { Builder } from './buildings.js';
import { CollisionWorld } from './collision.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

export const ISLAND_R = 400; // the country disc
export const WALL_Z = -162; // the country is the part of the south disc south of this wall
export const WILD_R = 500; // the wild disc
export const WILD_Z = WALL_Z - Math.sqrt(WALL_Z * WALL_Z - ISLAND_R * ISLAND_R + WILD_R * WILD_R); // ≈ -503: the discs cross exactly at the wall
const DISCS = [{ x: 0, z: 0, r: ISLAND_R }, { x: 0, z: WILD_Z, r: WILD_R }];
// distance outside the coastline (negative inside)
export const islandEdge = (x, z) => Math.min(Math.hypot(x, z) - ISLAND_R, Math.hypot(x, z - WILD_Z) - WILD_R);
const BOX = { x0: -524, x1: 524, z0: Math.floor(WILD_Z - WILD_R - 24), z1: ISLAND_R + 24 }; // terrain rectangle
const MAP = { w: Math.ceil(BOX.z1 - BOX.z0), ox: 0, oz: (BOX.z0 + BOX.z1) / 2 }; // square world of the map / fog
const MID = [0, MAP.oz];
// outline of the two discs as one closed path (canvas coordinates through tx / tz, s = pixels per metre)
export function islandPath(g, tx, tz, s, grow = 0) {
  const a0 = Math.asin(WALL_Z / ISLAND_R), a1 = Math.asin((WALL_Z - WILD_Z) / WILD_R);
  g.beginPath();
  g.arc(tx(0), tz(0), (ISLAND_R + grow) * s, a0, Math.PI - a0); // the country (south)
  g.arc(tx(0), tz(WILD_Z), (WILD_R + grow) * s, Math.PI - a1, Math.PI * 2 + a1); // the wild (north)
  g.closePath();
}
const GRID = 58; // city street grid (m)
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function countryName(f) { const t = f.town.includes(' ') ? f.town.split(' ').pop() : f.town; return t + '王国'; }

export function buildField(floor, quality = 'high') {
  const theme = THEMES[floor.theme];
  const rng = new RNG(floor.seed);
  const mx = floor.mirror ? -1 : 1;
  const P = (x, z) => [x * mx, z];
  const R = ISLAND_R;
  const inIsland = (x, z, pad = 0) => islandEdge(x, z) < -pad;
  const country = countryName(floor);
  // ---------------- the country: old town just inside the north gate, market square, castle, lake park
  const TC = P(0, -62), townR = 46;
  const GATE = [0, WALL_Z];
  const MK = [0, 40], mkR = 20;
  const CASTLE = [0, 322];
  const castleRect = { x0: -62, x1: 62, z0: 270, z1: 384 };
  const inCastle = (x, z, pad = 0) => x > castleRect.x0 - pad && x < castleRect.x1 + pad && z > castleRect.z0 - pad && z < castleRect.z1 + pad;
  const L = { camp: P(-205, -300), stones: P(125, -318), ruins: P(300, -505), bigtree: P(-300, -610), rocks: P(205, -790), spring: P(-150, -835), watch: P(-392, -420), lake: P(-175, 120) };
  const lakeR = 34, springR = 26;
  // ---------------- city layout (planned before the terrain so parks keep their grass)
  const xs = []; for (let k = -6; k <= 6; k++) xs.push(k * GRID);
  const zs = [WALL_Z]; for (let z = WALL_Z + 44; z < R; z += GRID) zs.push(z); zs.push(zs[zs.length - 1] + GRID);
  const rectDist = (c, px, pz) => Math.hypot(Math.max(c.xa - px, 0, px - c.xb), Math.max(c.za - pz, 0, pz - c.zb));
  const cells = []; const cellMap = new Map();
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const c = { i, j, xa: xs[i], xb: xs[i + 1], za: zs[j], zb: zs[j + 1] }; c.cx = (c.xa + c.xb) / 2; c.cz = (c.za + c.zb) / 2;
    if (!inIsland(c.cx, c.cz, 12)) continue;
    if (rectDist(c, TC[0], TC[1]) < townR + 6) continue;
    if (c.xb > castleRect.x0 && c.xa < castleRect.x1 && c.zb > castleRect.z0 && c.za < castleRect.z1) continue;
    if (rectDist(c, L.lake[0], L.lake[1]) < lakeR + 8) c.type = 'lakepark';
    else if (j === 0 && Math.abs(c.cx) < GRID) c.type = 'square';
    else c.type = rng.chance(0.13) ? 'park' : 'houses';
    cells.push(c); cellMap.set(i + ',' + j, c);
  }
  const cellAt = (x, z) => { const i = Math.floor((x - xs[0]) / GRID); let j = -1; for (let k = 0; k < zs.length - 1; k++) if (z >= zs[k] && z < zs[k + 1]) j = k; return cellMap.get(i + ',' + j); };
  const flatK = (x, z) => smooth(WALL_Z - 30, WALL_Z - 6, z);
  const cityK = (x, z) => {
    const k = smooth(WALL_Z - 6, WALL_Z + 2, z); if (k <= 0) return 0;
    if (Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + 14) return 0;
    const c = cellAt(x, z);
    if (c && (c.type === 'park' || c.type === 'lakepark') && x > c.xa + 6 && x < c.xb - 6 && z > c.za + 6 && z < c.zb - 6) return 0;
    return k;
  };
  // ---------------- the wild: roads from the north gate, the hidden tower, hunting zones
  const hub = [0, WALL_Z - 40], X = P(-15, -540);
  const roads = [[[0, WALL_Z + 2], hub], [hub, P(-110, -240), L.camp], [hub, P(70, -250), L.stones], [hub, P(-8, -380), X],
    [X, P(170, -520), L.ruins], [X, P(-170, -585), L.bigtree], [X, P(90, -680), L.rocks], [X, P(-60, -720), L.spring]];
  const trails = [[L.camp, P(-320, -352), L.watch], [L.ruins, P(300, -655), L.rocks], [L.bigtree, P(-262, -760), L.spring]];
  const allPaths = [...roads, ...trails];
  const wildMarks = [L.camp, L.stones, L.ruins, L.bigtree, L.rocks, L.spring, L.watch];
  // hidden tower: deep in the north, away from the roads and the landmarks
  let tower = null;
  for (let k = 0; k < 80 && !tower; k++) {
    const c = [rng.range(-260, 260), rng.range(-905, -640)];
    if (!inIsland(c[0], c[1], 70) || wildMarks.some((q) => Math.hypot(c[0] - q[0], c[1] - q[1]) < 95) || allPaths.some((pth) => distToPath(pth, c[0], c[1]) < 45)) continue;
    tower = c;
  }
  if (!tower) tower = P(140, -880);
  const zones = [];
  const nearAny = (c, list, r) => list.some((q) => Math.hypot(c[0] - q[0], c[1] - q[1]) < r);
  zones.push({ c: P(-30, WALL_Z - 48), r: 28, def: 0 }); // starter meadow just outside the north gate
  { // guardians around the tower
    let best = null, bs = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2; const c = [tower[0] + Math.cos(a) * 54, tower[1] + Math.sin(a) * 54];
      if (!inIsland(c[0], c[1], 40) || c[1] > WALL_Z - 60) continue;
      const sc = Math.min(...wildMarks.map((q) => Math.hypot(c[0] - q[0], c[1] - q[1])));
      if (sc > bs) { bs = sc; best = c; }
    }
    if (best) zones.push({ c: best, r: 32, def: 3 });
  }
  const eliteAt = Math.hypot(L.ruins[0] - GATE[0], L.ruins[1] - GATE[1]) > Math.hypot(L.rocks[0] - GATE[0], L.rocks[1] - GATE[1]) ? L.ruins : L.rocks;
  zones.push({ c: [eliteAt[0], eliteAt[1] + 8], r: 30, def: 4 });
  for (let i = 0; i < 400 && zones.length < 18; i++) {
    const c = [rng.range(-470, 470), rng.range(WILD_Z - 470, WALL_Z - 42)]; const r = rng.range(26, 34);
    if (!inIsland(c[0], c[1], r + 16) || Math.hypot(c[0] - tower[0], c[1] - tower[1]) < 62) continue;
    if (zones.some((z) => Math.hypot(z.c[0] - c[0], z.c[1] - c[1]) < 80) || nearAny(c, [L.camp, L.stones, L.spring, L.watch], 40)) continue;
    zones.push({ c, r, def: clamp(Math.floor((Math.hypot(c[0] - GATE[0], c[1] - GATE[1]) - 60) / 170), 0, 3) });
  }
  // ---------------- terrain
  const flatten = [{ x: tower[0], z: tower[1], r: 34, h: 0, soft: 18 }, { x: L.lake[0], z: L.lake[1], r: lakeR - 6, h: -3.6, soft: 14 }, { x: L.spring[0], z: L.spring[1], r: springR - 6, h: -3.6, soft: 14 }, { x: L.camp[0], z: L.camp[1], r: 18, h: 0.4, soft: 12 }, { x: L.ruins[0], z: L.ruins[1], r: 26, h: 0.2, soft: 12 }, { x: L.watch[0], z: L.watch[1], r: 18, h: 0.5, soft: 12 }];
  const cityCol = new THREE.Color(theme.stone).lerp(new THREE.Color('#ffffff'), 0.12);
  const terrain = new Terrain({ box: BOX, edge: islandEdge, res: quality === 'low' ? 4.6 : quality === 'mid' ? 4 : 3.6, seed: floor.seed, amp: floor.theme === 'canyon' ? 8 : floor.theme === 'snow' ? 6.5 : 5, theme, flatten, paths: allPaths, pathW: 3.2, paint: [], flatK, cityK, cityCol });
  const H = (x, z) => terrain.heightAt(x, z);
  const group = new THREE.Group(); group.name = 'field';
  group.add(terrain.mesh);
  for (const [k, d] of DISCS.entries()) group.add(islandUnderside(d.r, theme, floor.seed + k * 7, d.x, d.z));
  const col = new CollisionWorld(); col.bounds = { type: 'circles', list: DISCS.map((d) => ({ x: d.x, z: d.z, r: d.r - 4 })) };
  const B = new Builder(theme, rng);
  const S = new Scatter(group, theme);
  const tree = (x, z, s = 1) => { S.tree(x, H(x, z), z, s, rng.range(0, 6.28)); col.addCircle(x, z, 0.55 * s); };
  // lake (a park in the west of the city)
  const wt = T.waterTex().clone(); wt.needsUpdate = true; wt.repeat.set(8, 8);
  const water = new THREE.Mesh(new THREE.CircleGeometry(lakeR + 2, 48), new THREE.MeshToonMaterial({ map: wt, color: floor.theme === 'volcano' ? 0xff7a3a : floor.theme === 'snow' ? 0xcfeaff : 0xffffff, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(L.lake[0], -1.3, L.lake[1]); group.add(water);
  col.addCircle(L.lake[0], L.lake[1], lakeR - 4);
  { const w2 = water.clone(); w2.geometry = new THREE.CircleGeometry(springR + 2, 40); w2.position.set(L.spring[0], -1.3, L.spring[1]); group.add(w2); col.addCircle(L.spring[0], L.spring[1], springR - 4); }
  // ---------------- old town (services)
  const cobT = (rep) => { const t = T.cobble(theme.stone).clone(); t.needsUpdate = true; t.repeat.set(rep, rep); return t; };
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(16, 48), toonMat({ map: cobT(6), noCache: true })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(TC[0], 0.08, TC[1]); plaza.receiveShadow = true; group.add(plaza);
  B.fountain(TC[0], 0, TC[1]);
  const T2 = (dx, dz) => [TC[0] + dx * mx, TC[1] + dz];
  const ang = (a) => (mx < 0 ? -a : a);
  const gPos = T2(-19, -4), sPos = T2(20, -5), shPos = T2(14, 15), innPos = T2(-15, 16), tgPos = T2(0, 10), chPos = T2(-24, -27), arPos = T2(27, -24);
  B.guild(gPos[0], 0, gPos[1], ang(Math.PI / 2));
  const smith = B.smithy(sPos[0], 0, sPos[1], ang(-Math.PI / 2));
  B.shop(shPos[0], 0, shPos[1], ang(-Math.PI * 0.78));
  B.inn(innPos[0], 0, innPos[1], ang(Math.PI * 0.78));
  B.teleportGate(tgPos[0], 0, tgPos[1], 0);
  B.chapel(chPos[0], 0, chPos[1], ang(Math.PI / 2));
  B.arena(arPos[0], 0, arPos[1], 15, 13);
  for (const [dx, dz, c] of [[-6, -20, 0xe8505a], [6, -20, 0x5aa0e8], [-6, -12, 0x7ad06a], [6, -12, 0xf0c050]]) { const p = T2(dx, dz); B.stall(p[0], 0, p[1], ang(dx < 0 ? Math.PI / 2 : -Math.PI / 2), c); }
  const houses = [[-36, 6, 1.57], [36, 8, -1.57], [-30, 20, 2.0], [30, 22, -2.0], [-12, 33, 3.14], [12, 34, 3.14], [-25, 33, 2.6], [25, 34, -2.6], [-38, -10, 1.3], [38, -10, -1.3], [-12, -38, 0.2], [14, -38, -0.2], [-35, -26, 0.9], [37, 22, -1.9]];
  for (const [dx, dz, a] of houses) { const p = T2(dx, dz); B.house(p[0], 0, p[1], ang(a), { w: rng.range(6, 7.5), d: rng.range(5.5, 6.5), floors: rng.chance(0.45) ? 2 : 1 }); }
  B.wallRing(TC[0], TC[1], townR, [[-Math.PI / 2, 0.12], [0, 0.11], [Math.PI, 0.11], [Math.PI / 2, 0.12]], 0, H);
  for (const [dx, dz] of [[-4, -16], [4, -16], [-4, -28], [4, -28], [-10, 6], [10, 6], [16, -4], [-16, -4], [18, 4], [-18, 4], [4.5, 24]]) { const p = T2(dx, dz); B.lamp(p[0], 0, p[1]); }
  for (const [dx, dz] of [[-11, -9], [13, 9], [17, 2], [-26, 12], [26, 14]]) { const p = T2(dx, dz); B.barrel(p[0], 0, p[1]); }
  for (const [dx, dz, a] of [[19, 3, 0.3], [-20, 9, 0.2], [20, 5.4, 0.8], [-27, 14, 0.5]]) { const p = T2(dx, dz); B.crate(p[0], 0, p[1], a); }
  const boardPos = T2(-12, -8); B.board(boardPos[0], 0, boardPos[1], ang(Math.PI / 2));
  for (const [dx, dz, a] of [[7, -6, 2.2], [-7, 6, -1.0], [9, 9, 0.6]]) { const p = T2(dx, dz); B.bench(p[0], 0, p[1], a); }
  { const p = T2(-26, -6); B.well(p[0], 0, p[1]); }
  // ---------------- streets (merged cobble strips; UVs in metres so one texture tile = 4 m)
  const streets = [];
  const strip = (x0, z0, x1, z1, w, y) => { streets.push({ x0, z0, x1, z1, w, y }); };
  strip(0, WALL_Z - 8, 0, TC[1] - townR + 2, 12, 0.06); // north avenue: gate -> old town
  strip(0, TC[1] + townR - 2, 0, CASTLE[1] - 40, 12, 0.06); // royal avenue: old town -> market -> castle
  for (const [dx, dz, w] of [[0, -31, 6], [31, 0, 6], [-31, 0, 6], [0, 31, 6]]) { const p = T2(dx, dz); const v = dx === 0; strip(p[0] - (v ? 0 : 16), p[1] - (v ? 16 : 0), p[0] + (v ? 0 : 16), p[1] + (v ? 16 : 0), w, 0.05); }
  const blocked = (x, z, pad) => Math.hypot(x - TC[0], z - TC[1]) < townR + pad || inCastle(x, z, pad - 4) || Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + pad;
  const segOk = (x0, z0, x1, z1) => { for (let t = 0; t <= 1; t += 0.125) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (blocked(x, z, 4)) return false; } return true; };
  for (const x of xs) {
    if (x === 0) continue; const lim = Math.sqrt(Math.max(0, (R - 8) ** 2 - x * x)); if (lim <= 0) continue;
    for (let j = 0; j < zs.length - 1; j++) { const z0 = Math.max(zs[j] + (j === 0 ? 4 : 0), -lim), z1 = Math.min(zs[j + 1], lim); if (z1 - z0 < 6 || !segOk(x, z0, x, z1)) continue; strip(x, z0, x, z1, 8, 0.04); }
  }
  for (let j = 1; j < zs.length; j++) {
    const z = zs[j]; const lim = Math.sqrt(Math.max(0, (R - 8) ** 2 - z * z)); if (lim <= 0) continue;
    for (let i = 0; i < xs.length - 1; i++) { const x0 = Math.max(xs[i], -lim), x1 = Math.min(xs[i + 1], lim); if (x1 - x0 < 6 || !segOk(x0, z, x1, z)) continue; strip(x0, z, x1, z, 8, 0.05); }
  }
  {
    const geos = [];
    for (const s of streets) {
      const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) + (s.w > 8 ? 0 : 8); const g = new THREE.PlaneGeometry(s.w, len);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * s.w / 4, uv.getY(k) * len / 4);
      g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(s.x1 - s.x0, s.z1 - s.z0)); g.translate((s.x0 + s.x1) / 2, s.y, (s.z0 + s.z1) / 2); geos.push(g);
    }
    const mkp = new THREE.CircleGeometry(mkR, 40); const muv = mkp.attributes.uv; for (let k = 0; k < muv.count; k++) muv.setXY(k, muv.getX(k) * mkR / 2, muv.getY(k) * mkR / 2);
    mkp.rotateX(-Math.PI / 2); mkp.translate(MK[0], 0.08, MK[1]); geos.push(mkp);
    const gsq = new THREE.PlaneGeometry(GRID * 2 - 10, 34); const guv = gsq.attributes.uv; for (let k = 0; k < guv.count; k++) guv.setXY(k, guv.getX(k) * (GRID * 2 - 10) / 4, guv.getY(k) * 34 / 4);
    gsq.rotateX(-Math.PI / 2); gsq.translate(0, 0.03, WALL_Z + 22); geos.push(gsq);
    const tex = T.cobble(theme.stone).clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    const m = new THREE.Mesh(mergeGeometries(geos), toonMat({ map: tex, noCache: true })); m.receiveShadow = true; m.name = 'streets'; group.add(m);
  }
  // ---------------- outer wall with the north gate (the only way out to the wild quarter)
  const BW = new Builder(theme, rng);
  const wlim = Math.sqrt(R * R - WALL_Z * WALL_Z) + 6;
  BW.wallLine(-wlim, wlim, WALL_Z, [[0, 6]], H);
  // ---------------- royal castle, market square, avenue
  const BC = new Builder(theme, rng);
  const castle = BC.castle(CASTLE[0], 0, CASTLE[1], Math.PI);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; const x = MK[0] + Math.cos(a) * 14.5, z = MK[1] + Math.sin(a) * 14.5; B.stall(x, 0, z, -a - Math.PI / 2, [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050][k % 4]); }
  B.fountain(MK[0], 0, MK[1]);
  for (const [dx, dz] of [[-8, 0], [8, 0], [0, 8], [0, -8]]) B.lamp(MK[0] + dx * 1.9, 0, MK[1] + dz * 1.9);
  for (let z = TC[1] + townR + 6; z < CASTLE[1] - 44; z += 18) {
    if (Math.abs(z - MK[1]) < mkR + 5) continue;
    for (const sx of [-1, 1]) { tree(sx * 10.5, z, rng.range(0.9, 1.15)); if ((z | 0) % 36 < 18) B.lamp(sx * 7.2, 0, z + 9); }
  }
  for (const sx of [-1, 1]) for (const dz of [10, 26]) B.lamp(sx * 7.5, 0, WALL_Z + dz);
  for (const [x, z, a] of [[-18, WALL_Z + 14, 0], [18, WALL_Z + 14, Math.PI], [-26, WALL_Z + 30, 0.4], [26, WALL_Z + 30, -0.4]]) B.bench(x, 0, z, a);
  for (const [x, z] of [[-30, WALL_Z + 8], [-33, WALL_Z + 9.5], [31, WALL_Z + 8]]) B.barrel(x, 0, z);
  // ---------------- city blocks: row houses around each block (one collider per block), parks in between
  const chunkB = new Map(); const CW = (R * 2) / 3, CHZ = (R - WALL_Z) / 3;
  const chunkOf = (x, z) => { const ci = clamp(Math.floor((x + R) / CW), 0, 2), cj = clamp(Math.floor((z - WALL_Z) / CHZ), 0, 2); const k = ci + ',' + cj; if (!chunkB.has(k)) chunkB.set(k, { B: new Builder(theme, new RNG(floor.seed + ci * 7 + cj * 13)), x0: -R + ci * CW, x1: -R + (ci + 1) * CW, z0: WALL_Z + cj * CHZ, z1: WALL_Z + (cj + 1) * CHZ }); return chunkB.get(k).B; };
  const walls = [theme.wall, '#e6dccb'];
  const blocks = [];
  for (const c of cells) {
    const hw = 5; const xa = c.xa + (c.xa === 0 ? 14 : hw), xb = c.xb - (c.xb === 0 ? 14 : hw), za = c.za + (c.j === 0 ? 7 : hw), zb = c.zb - hw;
    if (c.type === 'park' || c.type === 'lakepark') {
      const n = c.type === 'park' ? rng.int(7, 11) : rng.int(5, 8);
      for (let k = 0; k < n * 3 && n > 0; k++) { const x = rng.range(xa + 3, xb - 3), z = rng.range(za + 3, zb - 3); if (!inIsland(x, z, 10) || Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + 4) continue; tree(x, z, rng.range(0.9, 1.35)); if (rng.chance(0.4)) k += 2; }
      if (c.type === 'park' && inIsland(c.cx, c.cz, 14)) { B.bench(c.cx - 3, 0, c.cz, Math.PI / 2); B.bench(c.cx + 3, 0, c.cz, -Math.PI / 2); B.lamp(c.cx, 0, c.cz + 4); }
      blocks.push({ ...c, bx0: xa, bx1: xb, bz0: za, bz1: zb });
      continue;
    }
    if (c.type === 'square') { blocks.push({ ...c, bx0: xa, bx1: xb, bz0: za, bz1: zb }); continue; }
    const Bk = chunkOf(c.cx, c.cz); let any = false;
    const put = (x, z, ry, w, d) => {
      const cs = Math.cos(ry), sn = Math.sin(ry); const ok = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => { const lx = a * w / 2, lz = b * d / 2; const px = x + lx * cs + lz * sn, pz = z - lx * sn + lz * cs; return inIsland(px, pz, 9) && Math.hypot(px - MK[0], pz - MK[1]) > mkR + 5; }); if (!ok) return;
      const fl = rng.chance(0.25) ? 3 : rng.chance(0.55) ? 2 : 1;
      const hh = Bk.rowHouse(x, 0, z, ry, { w, d, floors: fl, wall: walls[rng.int(0, 1)], chimney: rng.chance(0.3) }); any = true;
      Bk.collideBox(x, z, w / 2 + 0.1, d / 2 + 0.1, ry, { h: hh });
    };
    const row = (from, to, cb) => { let a = from; while (to - a > 7) { let w = rng.range(8, 13); if (to - a - w < 7) w = to - a; cb(a + w / 2, w - 0.15); a += w; } };
    const dN = rng.range(7.5, 9.5), dS = rng.range(7.5, 9.5), dW = rng.range(7.5, 9.5), dE = rng.range(7.5, 9.5);
    row(xa, xb, (x, w) => put(x, za + dN / 2, Math.PI, w, dN));
    row(xa, xb, (x, w) => put(x, zb - dS / 2, 0, w, dS));
    row(za + dN, zb - dS, (z, w) => put(xa + dW / 2, z, -Math.PI / 2, w, dW));
    row(za + dN, zb - dS, (z, w) => put(xb - dE / 2, z, Math.PI / 2, w, dE));
    if (!any) continue;
    blocks.push({ ...c, bx0: xa, bx1: xb, bz0: za, bz1: zb, built: true });
  }
  // ---------------- the tower (its own batch so it can stay hidden until the player is near)
  const BT = new Builder(theme, rng);
  const eAng = Math.atan2(GATE[1] - tower[1], GATE[0] - tower[0]);
  const sp = BT.spire(tower[0], 0, tower[1], eAng, { r: 13, h: 95, rings: 5 });
  const entrance = [tower[0] + Math.cos(eAng) * 17, tower[1] + Math.sin(eAng) * 17];
  // ---------------- wild landmarks
  for (let i = 0; i < 4; i++) { const a = rng.range(0, Math.PI * 2); B.tent(L.camp[0] + Math.cos(a) * 8, H(L.camp[0], L.camp[1]), L.camp[1] + Math.sin(a) * 8, a, [0xc8a070, 0x9a7a5a, 0xb08a60][i % 3]); }
  B.campfire(L.camp[0], H(L.camp[0], L.camp[1]), L.camp[1]);
  for (let i = 0; i < 4; i++) B.crate(L.camp[0] + rng.range(-12, 12), H(L.camp[0], L.camp[1]), L.camp[1] + rng.range(-12, 12), rng.range(0, 3));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; const x = L.ruins[0] + Math.cos(a) * 14, z = L.ruins[1] + Math.sin(a) * 14; B.arch(x, H(x, z), z, a); }
  for (let i = 0; i < 10; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(6, 22); const x = L.ruins[0] + Math.cos(a) * r, z = L.ruins[1] + Math.sin(a) * r; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 6)); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const x = L.stones[0] + Math.cos(a) * 9, z = L.stones[1] + Math.sin(a) * 9; B.pillarRuin(x, H(x, z), z, rng.range(2.5, 4), 1.3); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; const x = L.watch[0] + Math.cos(a) * 11, z = L.watch[1] + Math.sin(a) * 11; B.pillarRuin(x, H(x, z), z, rng.range(4.5, 8), 1.6); }
  for (let i = 0; i < 2; i++) { const a = i * Math.PI + 0.3; const x = L.watch[0] + Math.cos(a) * 11, z = L.watch[1] + Math.sin(a) * 11; B.arch(x, H(x, z), z, a); }
  for (let i = 0; i < 60; i++) { const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, WALL_Z - 30); if (!inIsland(x, z, 20) || distToPath(roads[0], x, z) < 6 || Math.hypot(x - tower[0], z - tower[1]) < 40 || nearAny([x, z], [L.spring], springR + 6)) continue; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 5)); }
  // ---------------- batching
  const statics = B.batch(); group.add(statics);
  const lod = [];
  const addBatch = (Bx, box) => { const g = Bx.batch(); group.add(g); for (const c of Bx.colliders) { if (c.t === 'b') col.addBox(c.x, c.z, c.hx, c.hz, c.a, c.opts || {}); else col.addCircle(c.x, c.z, c.r, null, c.h || 0); } if (box) lod.push({ g, ...box }); return g; };
  for (const c of B.colliders) { if (c.t === 'b') col.addBox(c.x, c.z, c.hx, c.hz, c.a, c.opts || {}); else col.addCircle(c.x, c.z, c.r, null, c.h || 0); }
  addBatch(BW); addBatch(BC, { x0: -70, x1: 70, z0: 260, z1: 400, far: true });
  for (const ch of chunkB.values()) addBatch(ch.B, { x0: ch.x0, x1: ch.x1, z0: ch.z0, z1: ch.z1 });
  const towerGroup = addBatch(BT);
  // ---------------- vegetation (wild quarter + city parks)
  const nz = terrain.noise;
  const near = (p, x, z, r) => Math.hypot(x - p[0], z - p[1]) < r;
  const okSpot = (x, z, pad = 0) => {
    if (!inIsland(x, z, 8) || z > WALL_Z - 10 - pad) return false;
    if (near(tower, x, z, 36 + pad) || near(L.camp, x, z, 18) || near(L.ruins, x, z, 24) || near(L.stones, x, z, 13) || near(L.spring, x, z, springR + 3) || near(L.watch, x, z, 16)) return false;
    for (const p of allPaths) if (distToPath(p, x, z) < 6 + pad) return false;
    if (near(entrance, x, z, 22)) return false;
    return true;
  };
  const maxTrees = quality === 'low' ? 720 : quality === 'mid' ? 1000 : 1350;
  let trees = 0;
  for (let i = 0; i < 36000 && trees < maxTrees; i++) {
    const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, WALL_Z); if (!okSpot(x, z, 2)) continue;
    const dens = nz.fbm(x * 0.012 + 30, z * 0.012, 3); const inZone = zones.some((zn) => near(zn.c, x, z, zn.r * 0.7));
    if (dens < (inZone ? 0.22 : -0.04)) continue;
    tree(x, z, rng.range(0.85, 1.4)); trees++;
  }
  S.tree(L.bigtree[0], H(L.bigtree[0], L.bigtree[1]), L.bigtree[1], 4.2, 0.4); col.addCircle(L.bigtree[0], L.bigtree[1], 2.4);
  for (let i = 0; i < 18; i++) { const a = rng.range(0, Math.PI * 2), r = springR + rng.range(5, 16); const x = L.spring[0] + Math.cos(a) * r, z = L.spring[1] + Math.sin(a) * r; if (!inIsland(x, z, 10) || allPaths.some((pth) => distToPath(pth, x, z) < 5)) continue; tree(x, z, rng.range(0.9, 1.3)); }
  for (let i = 0; i < 26; i++) { const a = rng.range(0, Math.PI * 2), r = lakeR + rng.range(6, 18); const x = L.lake[0] + Math.cos(a) * r, z = L.lake[1] + Math.sin(a) * r; const c = cellAt(x, z); if (!c || c.type !== 'lakepark' || !inIsland(x, z, 10)) continue; tree(x, z, rng.range(0.9, 1.3)); }
  for (let i = 0; i < 520; i++) { const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, WALL_Z); if (!okSpot(x, z, 0)) continue; const big = near(L.rocks, x, z, 45); const s = big ? rng.range(2.5, 5.5) : rng.range(0.6, 2.2); S.rock(x, H(x, z), z, s, rng.range(0, 6), i); col.addCircle(x, z, 0.8 * s); }
  for (let i = 0; i < 14; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(0, 30); const x = L.rocks[0] + Math.cos(a) * r, z = L.rocks[1] + Math.sin(a) * r; S.rock(x, H(x, z), z, rng.range(3, 6), rng.range(0, 6), i); col.addCircle(x, z, 2.5); }
  const parkSpot = (x, z) => { const c = cellAt(x, z); return c && (c.type === 'park' || c.type === 'lakepark') && cityK(x, z) === 0 && Math.hypot(x - L.lake[0], z - L.lake[1]) > lakeR + 1; };
  const grassN = quality === 'low' ? 6000 : quality === 'mid' ? 10000 : 15000;
  for (let i = 0; i < grassN * 4 && S.grass.length < grassN; i++) {
    const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!inIsland(x, z, 4)) continue;
    if (z > WALL_Z - 8) { if (!parkSpot(x, z)) continue; } else { if (near(tower, x, z, 30) || near(L.spring, x, z, springR)) continue; let onRoad = false; for (const p of roads) if (distToPath(p, x, z) < 3.5) onRoad = true; if (onRoad || nz.noise(x * 0.05, z * 0.05) < -0.1) continue; }
    S.grassAt(x, H(x, z), z, rng.range(0.6, 1.1));
  }
  for (let i = 0; i < 16000 && S.flowers.length < 3000; i++) { const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!inIsland(x, z, 6) || near(L.spring, x, z, springR)) continue; if (z > WALL_Z - 8 ? !parkSpot(x, z) : nz.noise(x * 0.025 + 9, z * 0.025) < 0.15) continue; S.flowerAt(x, H(x, z), z, rng.range(0.6, 1.0)); }
  for (const t of S.build({ tile: 240 })) lod.push({ ...t, k: t.small ? 0.45 : 1.25 });
  // ---------------- sky dressing
  const sea = T.cloudSea().clone(); sea.needsUpdate = true; sea.repeat.set(16, 16);
  const seaM = new THREE.Mesh(new THREE.PlaneGeometry(4600, 4600), new THREE.MeshBasicMaterial({ map: sea, color: theme.sea, fog: true })); seaM.rotation.x = -Math.PI / 2; seaM.position.set(MID[0], -110, MID[1]); group.add(seaM);
  for (let i = 0; i < 40; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(780, 1250), y = rng.range(-80, 90); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloudSprite(1 + (i % 4)), color: theme.cloud, fog: true, depthWrite: false, transparent: true })); const sc = rng.range(80, 180); s.scale.set(sc, sc * 0.5, 1); s.position.set(MID[0] + Math.cos(a) * r, y, MID[1] + Math.sin(a) * r); group.add(s); }
  for (let i = 0; i < 6; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(820, 1080), y = rng.range(-40, 60), s = rng.range(18, 36); const isl = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.85, 4, 12), toonMat({ color: theme.ground[0] })); isl.add(top); const bot = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.8, 12), toonMat({ color: theme.cliffDark })); bot.rotation.x = Math.PI; bot.position.y = -2 - s * 0.9; isl.add(bot); isl.position.set(MID[0] + Math.cos(a) * r, y, MID[1] + Math.sin(a) * r); group.add(isl); }
  // ---------------- interactables, NPC spots, chests
  const npcSpots = {
    mira: { pos: T2(-14, -4), face: TC }, garrd: { pos: smith.npc, face: smith.npcFace, work: true }, elna: { pos: T2(10.6, 11.6), face: TC },
    inn: { pos: T2(-11.6, 12.6), face: TC }, priest: { pos: T2(-24, -19.5), face: T2(-24, -5) }, trainer: { pos: T2(18.4, -15.6), face: T2(27, -24) },
    guardN: { pos: [-4.8, WALL_Z + 7], face: [0, WALL_Z - 40] }, guardN2: { pos: [4.8, WALL_Z + 7], face: [0, WALL_Z - 40] },
    guardE: { pos: [TC[0] + 50 * mx, TC[1] - 4], face: [TC[0] + 80 * mx, TC[1]] }, guardW: { pos: [TC[0] - 50 * mx, TC[1] + 4], face: [TC[0] - 80 * mx, TC[1]] },
    castleL: { pos: [castle.gate[0] - 7, castle.gate[1]], face: [castle.gate[0] - 7, castle.gate[1] - 30] }, castleR: { pos: [castle.gate[0] + 7, castle.gate[1]], face: [castle.gate[0] + 7, castle.gate[1] - 30] },
  };
  const interact = [
    { id: 'gate', type: 'gate', pos: tgPos, r: 3.6, label: '天輪門' },
    { id: 'board', type: 'board', pos: boardPos, r: 2.4, label: '掲示板' },
    { id: 'entrance', type: 'dungeon', pos: entrance, r: 7, label: '迷宮塔' },
    { id: 'arena', type: 'arena', pos: arPos, r: 6, label: '訓練場（決闘）' },
  ];
  // wandering townsfolk keep to open areas they can walk between in straight lines
  const wanderSets = [[], [], []];
  for (let i = 0; i < 22; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(6, 14); wanderSets[0].push(T2(Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i < 12; i++) wanderSets[1].push([rng.range(-34, 34), rng.range(WALL_Z + 10, WALL_Z + 36)]);
  for (let i = 0; i < 12; i++) wanderSets[2].push([rng.range(-4.5, 4.5), rng.range(TC[1] + townR + 6, CASTLE[1] - 48)]);
  const wander = wanderSets[0];
  const chestSpots = [];
  for (const zn of zones) { const a = rng.range(0, Math.PI * 2); const [rx, rz] = col.resolve(zn.c[0] + Math.cos(a) * zn.r * 0.7, zn.c[1] + Math.sin(a) * zn.r * 0.7, 1.2); chestSpots.push([rx, rz]); }
  for (const lm of [L.camp, L.ruins, L.bigtree, L.rocks, L.watch, [L.spring[0], L.spring[1] - springR - 8]]) { const [rx, rz] = col.resolve(lm[0] + 5, lm[1] + 5, 1.2); chestSpots.push([rx, rz]); }
  const landmarks = [{ name: '旅人の野営地', pos: L.camp }, { name: '古代の遺跡', pos: L.ruins }, { name: '鏡の湖', pos: L.lake }, { name: '巨岩群', pos: L.rocks }, { name: '千年樹', pos: L.bigtree }, { name: '環状列石', pos: L.stones }, { name: '翠の泉', pos: L.spring, r: springR + 36 }, { name: '見張り台の跡', pos: L.watch }];
  const city = { streets, blocks, castle: castleRect, lake: L.lake, lakeR, MK, mkR, TC, townR };
  const minimap = drawMap(theme, terrain, allPaths, B, S, L, lakeR, city, springR);
  const mapLabels = [
    { x: 0, z: 150, t: country, col: '#ffe7a6', size: 30 },
    { x: CASTLE[0], z: CASTLE[1] + 4, t: '王城', col: '#fff6dc', size: 22 },
    { x: MK[0], z: MK[1] + 4, t: '中央市場', col: '#fff6dc', size: 18 },
    { x: 0, z: WALL_Z + 26, t: '北門', col: '#fff6dc', size: 18 },
  ];
  const isTown = (x, z) => z > WALL_Z + 1 && x * x + z * z < R * R;
  return {
    kind: 'field', floor, theme, group, terrain, col, heightAt: H, spawn: T2(0, -9), spawnFace: Math.PI, townCenter: TC, townR, entrance, tower, path: roads[1], zones, npcSpots, interact, wander, wanderSets, chestSpots, landmarks,
    minimap, anims: [...B.anims, ...BT.anims, ...BC.anims], sea, fogKey: 'w' + floor.id, fogWorld: MAP.w, fogOrigin: [MAP.ox, MAP.oz], fogN: 200, beaconSpots: [L.camp, L.ruins, L.stones],
    countryName: country, wallZ: WALL_Z, gate: GATE, lod, towerGroup, towerDoor: sp.door, mapLabels,
    isTown, onIsland: (x, z) => islandEdge(x, z) < 0, drawOutline: islandPath, wildCenter: [0, WILD_Z], wildR: WILD_R,
    // keep monsters out of the country (they stop at the outer wall)
    townClamp: (x, z, pad = 3) => (z > WALL_Z - pad ? [x, WALL_Z - pad] : null),
    revealCountry: (fog) => fog.revealWhere((x, z) => z > WALL_Z - 12 && islandEdge(x, z) < 8),
    areaName(x, z) {
      if (Math.hypot(x - TC[0], z - TC[1]) < townR + 2) return floor.town;
      if (z > WALL_Z - 1) {
        if (inCastle(x, z)) return `${country}　王城`;
        if (Math.hypot(x - MK[0], z - MK[1]) < mkR + 10) return `${country}　中央市場`;
        if (Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + 25) return `${country}　鏡の湖公園`;
        if (z < TC[1] - townR + 4 && Math.abs(x) < GRID + 4) return `${country}　北門広場`;
        return `${country}　` + (z > 200 ? '南街区' : x < -GRID * 1.5 ? '西街区' : x > GRID * 1.5 ? '東街区' : '中央街区');
      }
      if (Math.hypot(x - tower[0], z - tower[1]) < 60) return '迷宮塔';
      for (const lm of landmarks) if (Math.hypot(x - lm.pos[0], z - lm.pos[1]) < (lm.r || 40)) return lm.name;
      let best = null, bd = 1e9; for (const zn of zones) { const d = Math.hypot(x - zn.c[0], z - zn.c[1]) - zn.r; if (d < bd) { bd = d; best = floor.zones[zn.def] ? floor.zones[zn.def].name : null; } }
      return bd < 25 && best ? best : floor.title;
    },
  };
}

function drawMap(theme, terrain, paths, B, S, L, lakeR, city, springR) {
  const N = 1536, W = MAP.w; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const t = (v) => (v - MAP.ox + W / 2) / W * N, tz = (v) => (v - MAP.oz + W / 2) / W * N; const u = (m) => m / W * N;
  g.fillStyle = theme.cliff; islandPath(g, t, tz, N / W, 3 * W / N); g.fill();
  g.fillStyle = theme.ground[0]; islandPath(g, t, tz, N / W, -1 * W / N); g.fill();
  // country ground
  g.save(); g.beginPath(); g.arc(t(0), tz(0), u(ISLAND_R) - 1, 0, 7); g.clip();
  g.fillStyle = 'rgba(214,204,186,0.55)'; g.fillRect(0, tz(WALL_Z), N, N);
  g.restore();
  g.strokeStyle = theme.path; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 7;
  for (const p of paths) { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(t(q[0]), tz(q[1])) : g.moveTo(t(q[0]), tz(q[1])))); g.stroke(); }
  // parks, blocks, streets
  for (const b of city.blocks) {
    if (b.type === 'park' || b.type === 'lakepark') { g.fillStyle = 'rgba(120,180,100,0.55)'; g.fillRect(t(b.bx0), tz(b.bz0), u(b.bx1 - b.bx0), u(b.bz1 - b.bz0)); }
    else if (b.built) { g.fillStyle = '#9a7f72'; g.fillRect(t(b.bx0), tz(b.bz0), u(b.bx1 - b.bx0), u(b.bz1 - b.bz0)); g.fillStyle = 'rgba(214,204,186,0.9)'; g.fillRect(t(b.bx0 + 10), tz(b.bz0 + 10), Math.max(0, u(b.bx1 - b.bx0 - 20)), Math.max(0, u(b.bz1 - b.bz0 - 20))); }
  }
  g.strokeStyle = '#efe6d2'; g.lineCap = 'butt';
  for (const s of city.streets) { g.lineWidth = Math.max(3, u(s.w)); g.beginPath(); g.moveTo(t(s.x0), tz(s.z0)); g.lineTo(t(s.x1), tz(s.z1)); g.stroke(); }
  g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(t(city.MK[0]), tz(city.MK[1]), u(city.mkR), 0, 7); g.fill();
  g.fillStyle = '#6ec3e8'; g.beginPath(); g.arc(t(L.lake[0]), tz(L.lake[1]), u(lakeR), 0, 7); g.fill(); g.beginPath(); g.arc(t(L.spring[0]), tz(L.spring[1]), u(springR), 0, 7); g.fill();
  g.fillStyle = 'rgba(40,70,40,0.42)'; for (const tr of S.trees) { g.beginPath(); g.arc(t(tr.x), tz(tr.z), u(1.9 * tr.s), 0, 7); g.fill(); }
  g.fillStyle = 'rgba(90,80,80,0.5)'; for (const r of S.rocks) { g.beginPath(); g.arc(t(r.x), tz(r.z), u(1.05 * r.s), 0, 7); g.fill(); }
  // old town
  g.fillStyle = theme.stone; g.beginPath(); g.arc(t(city.TC[0]), tz(city.TC[1]), u(city.townR), 0, 7); g.fill(); g.strokeStyle = '#5a5060'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#7a6a60';
  for (const c2 of B.colliders) if (c2.t === 'b' && Math.hypot(c2.x - city.TC[0], c2.z - city.TC[1]) < city.townR - 2) { g.save(); g.translate(t(c2.x), tz(c2.z)); g.rotate(c2.a); g.fillRect(-u(c2.hx), -u(c2.hz), u(c2.hx * 2), u(c2.hz * 2)); g.restore(); }
  // castle
  const K = city.castle; g.fillStyle = '#b8b0c4'; g.fillRect(t(-46), tz(286), u(92), u(72)); g.strokeStyle = '#5a5060'; g.lineWidth = 4; g.strokeRect(t(-46), tz(286), u(92), u(72)); g.fillStyle = '#8a7f96'; g.fillRect(t(-20), tz(317), u(40), u(26)); void K;
  // outer wall + gate
  const wl = Math.sqrt(ISLAND_R ** 2 - WALL_Z ** 2);
  g.strokeStyle = '#4a4050'; g.lineWidth = 6; g.lineCap = 'round';
  for (const [a, b] of [[-wl, -7], [7, wl]]) { g.beginPath(); g.moveTo(t(a), tz(WALL_Z)); g.lineTo(t(b), tz(WALL_Z)); g.stroke(); }
  return { canvas: c, world: W, ox: MAP.ox, oz: MAP.oz };
}
