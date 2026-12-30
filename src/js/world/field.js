// One floor's outdoor area: a round floating island about 2.4 km across (v2.4, enlarged in v3.0), one storey of the
// floating castle (v3.0: the underside of the floor above hangs over it, see castle.js).
// - The walled country (v2.2) is a disc around the origin, cut off on one side by a straight wall (z = WALL_Z) with the main
//   gate, the only way in or out: a city of streets and blocks around the central square, a market and the royal castle.
//   Where it lies on the island, which way its gate looks and how large it is differs from floor to floor (v0.17, layout.js);
//   the guild, the smithy, the store, the inn and the chapel stand somewhere in its streets.
// - Everything else is the wild: the hunting grounds, the landmarks, the villages (v3.0) and the hidden labyrinth tower that
//   climbs to the floor above (labyrinth.js). Where the tower of the floor below comes up stands its exit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, clamp, smoothstep, lerp } from '../core/util.js';
import { THEMES } from '../data/themes.js';
import { styleOf } from './styles.js';
import { Terrain, islandUnderside, Scatter, distToPath } from './nature.js';
import { layoutOf, planCity, padOf, planWild, towerSpot, exitSpot, PathField, dirName, ISLAND_R, GRID } from './layout.js';
import { GroundCover } from './flora.js';
import { TallGrass } from './tallgrass.js';
import { planRanch, lairWalls } from './ranch.js';
import { planGrove, planWalkers, planLamps, Walkers, Shafts } from './grove.js';
import { Builder } from './buildings.js';
import { Halls } from './interiors.js';
import { batchPieces } from './batch.js';
import { freshPacks } from '../render/pack.js';
import { CollisionWorld, STEP_UP } from './collision.js';
import { makeRelief } from './relief.js';
import { planTerraces } from './terraces.js';
import { toonMat } from '../render/toon.js';
import { buildLabyrinth, buildExit, LAB_R } from './labyrinth.js';
import { buildCastle, CEIL_H } from './castle.js';
import { buildColosseum } from './colosseum.js';
import { placeLair, buildLair, LAIR_R } from './lair.js';
import { MAX_FLOOR } from '../data/floors.js';
import * as T from '../render/textures.js';

const VNAMES = ['ハルナ村', 'ミルトの里', 'カロ村', 'セレン村', 'トゥーリ村', 'フェンネル村', 'オルガ村', 'リンデ村', 'ソラの里', 'ポルカ村', 'エルム村', 'ノーラ村', 'ヴェスタ村', 'キール村', 'アッシュ村', 'ルピナの里', 'マロウ村', 'ティモ村'];
const HALL_NAMES = { shop: ['よろず屋', '店'], smithy: ['鍛冶屋', '鍛'], inn: ['宿屋', '宿'], guild: ['冒険者ギルド', 'ギ'], chapel: ['聖堂', '聖'] }; // on the map: name and sign
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function countryName(f) { const t = f.town.includes(' ') ? f.town.split(' ').pop() : f.town; return t + '王国'; }

export function buildField(floor, quality = 'high') {
  freshPacks();
  const theme = { ...THEMES[floor.theme], style: styleOf(floor) }; // v2.11: each floor builds its towns in its own style
  const rng = new RNG(floor.seed);
  const LAY = layoutOf(floor.id), { R, islandEdge, countryEdge, wallZ: WALL_Z, wallR: WALL_R } = LAY, [ICX, ICZ] = LAY.isle, MID = LAY.isle;
  const BOX = { x0: ICX - ISLAND_R - 24, x1: ICX + ISLAND_R + 24, z0: ICZ - ISLAND_R - 24, z1: ICZ + ISLAND_R + 24 }; // terrain square
  const MAP = { w: BOX.x1 - BOX.x0, ox: ICX, oz: ICZ }; // square world of the map / fog
  const mx = floor.mirror ? -1 : 1;
  const P = (x, z) => [x * mx, z];
  const inIsland = (x, z, pad = 0) => islandEdge(x, z) < -pad;
  const inCountry = (x, z, pad = 0) => Math.hypot(x, z) < R - pad;
  const country = countryName(floor);
  // ---------------- the country: the central square just inside the main gate, market, castle, lake park
  const { TC, townR, gate: GATE, MK, mkR, castle: CASTLE, castleRect } = LAY;
  const inCastle = (x, z, pad = 0) => x > castleRect.x0 - pad && x < castleRect.x1 + pad && z > castleRect.z0 - pad && z < castleRect.z1 + pad;
  const WP = planWild(floor.id), L = WP.L;
  const lakeR = LAY.lakeR, springR = 26;
  // ---------------- city layout (planned before the terrain so parks keep their grass)
  const { xs, zs, cells, cellMap, cellAt, inColo, colo: COLC, halls: hallAt } = planCity(floor.id);
  const flatK = (x, z) => 1 - smooth(6, 30, countryEdge(x, z)); // level inside the wall, easing out over ~25 m
  const cityK = (x, z) => {
    const k = 1 - smooth(-2, 6, countryEdge(x, z)); if (k <= 0) return 0;
    if (Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + 14) return 0;
    const c = cellAt(x, z);
    if (c && (c.type === 'park' || c.type === 'lakepark') && x > c.xa + 6 && x < c.xb - 6 && z > c.za + 6 && z < c.zb - 6) return 0;
    return k;
  };
  // ---------------- the wild: roads from the main gate, the hidden tower, hunting zones
  const { roads } = WP, trails = [...WP.trails], wildMarks = WP.wildMarks, allPaths = [...roads, ...trails], net = new PathField(allPaths), roadNet = new PathField(roads), addPath = (p) => { trails.push(p); allPaths.push(p); net.add(p); };
  // the hidden labyrinth tower, and the exit of the tower of the floor below
  const tower = towerSpot(floor.id);
  const exitAt = exitSpot(floor.id);
  // ---------------- villages (v3.0): two to four hamlets out in the wild, each joined to the roads by a trail
  const vrng = new RNG(floor.seed * 17 + 5);
  const villages = []; const nVill = vrng.int(2, 4), vn0 = vrng.int(0, VNAMES.length - 1);
  const roadPts = roads.flat();
  for (let k = 0; k < 4000 && villages.length < nVill; k++) {
    const c = LAY.fromIsle(vrng.range(-ISLAND_R, ISLAND_R), vrng.range(-ISLAND_R, ISLAND_R)), r = vrng.range(34, 42);
    if (!inIsland(c[0], c[1], r + 90) || countryEdge(c[0], c[1]) < r + 130) continue;
    if (Math.hypot(c[0] - tower[0], c[1] - tower[1]) < LAB_R + r + 120 || (exitAt && Math.hypot(c[0] - exitAt[0], c[1] - exitAt[1]) < r + 90)) continue;
    if (wildMarks.some((q) => Math.hypot(c[0] - q[0], c[1] - q[1]) < r + 90) || villages.some((v) => Math.hypot(c[0] - v.c[0], c[1] - v.c[1]) < 420)) continue;
    if (net.dist(c[0], c[1]) < r + 12) continue;
    let best = null, bd = 1e9; for (const q of roadPts) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < bd && d > 60) { bd = d; best = q; } }
    if (!best || bd > 560) continue;
    const mid = [(c[0] + best[0]) / 2 + vrng.range(-30, 30), (c[1] + best[1]) / 2 + vrng.range(-30, 30)], trail = [best, mid, c];
    if (distToPath(trail, tower[0], tower[1]) < LAB_R + 24 || wildMarks.some((q) => distToPath(trail, q[0], q[1]) < 26 && Math.hypot(q[0] - best[0], q[1] - best[1]) > 1)) continue;
    if ((exitAt && distToPath(trail, exitAt[0], exitAt[1]) < 30) || [0.2, 0.4, 0.6, 0.8].some((t) => countryEdge(lerp(best[0], c[0], t), lerp(best[1], c[1], t)) < 40 || !inIsland(lerp(best[0], c[0], t), lerp(best[1], c[1], t), 40)) || villages.some((v) => distToPath(trail, v.c[0], v.c[1]) < v.r + 14)) continue;
    villages.push({ c, r, name: VNAMES[(vn0 + villages.length * 5) % VNAMES.length], trail, seed: floor.seed + villages.length * 97 + 13 });
  }
  for (const v of villages) addPath(v.trail);
  const villageAt = (x, z, pad = 0) => villages.find((v) => Math.hypot(x - v.c[0], z - v.c[1]) < v.r + pad) || null;
  const zones = [];
  const nearAny = (c, list, r) => list.some((q) => Math.hypot(c[0] - q[0], c[1] - q[1]) < r);
  zones.push({ c: P(-30, WALL_Z - 48), r: 28, def: 0 }); // starter meadow just outside the main gate
  { // guardians around the tower
    let best = null, bs = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2; const c = [tower[0] + Math.cos(a) * (LAB_R + 40), tower[1] + Math.sin(a) * (LAB_R + 40)];
      if (!inIsland(c[0], c[1], 40)) continue;
      const sc = Math.min(...wildMarks.map((q) => Math.hypot(c[0] - q[0], c[1] - q[1])));
      if (sc > bs) { bs = sc; best = c; }
    }
    if (best) zones.push({ c: best, r: 32, def: 3 });
  }
  const eliteAt = Math.hypot(L.ruins[0] - GATE[0], L.ruins[1] - GATE[1]) > Math.hypot(L.rocks[0] - GATE[0], L.rocks[1] - GATE[1]) ? L.ruins : L.rocks;
  zones.push({ c: [eliteAt[0], eliteAt[1] + 8], r: 30, def: 4 });
  if (floor.zones[5]) { const o = eliteAt === L.ruins ? L.rocks : L.ruins; zones.push({ c: [o[0], o[1] + 8], r: 30, def: 5 }); } // v0.11: a second lord's hunting ground, at the other landmark
  // v0.5.3: an area boss lives on ground of its own (lair.js) beside its zone, a trail running from the zone to its gate
  const lairsAt = [];
  for (const zl of zones.filter((q) => q.def >= 4 && floor.zones[q.def].areaBoss)) {
    const at = placeLair(zl,
      (c) => inIsland(c[0], c[1], LAIR_R + 45) && countryEdge(c[0], c[1]) > LAIR_R + 160 && Math.hypot(c[0] - tower[0], c[1] - tower[1]) > LAB_R + LAIR_R + 60 && !(exitAt && Math.hypot(c[0] - exitAt[0], c[1] - exitAt[1]) < LAIR_R + 50)
        && !villages.some((v) => Math.hypot(c[0] - v.c[0], c[1] - v.c[1]) < v.r + LAIR_R + 50) && !wildMarks.some((q) => Math.hypot(c[0] - q[0], c[1] - q[1]) < LAIR_R + 45) && !nearAny(c, [L.lake], 34 + LAIR_R + 20)
        && net.dist(c[0], c[1]) >= LAIR_R + 16 && !zones.some((zn) => Math.hypot(c[0] - zn.c[0], c[1] - zn.c[1]) < zn.r + LAIR_R + 25) && !lairsAt.some((q) => Math.hypot(c[0] - q.c[0], c[1] - q.c[1]) < LAIR_R * 2 + 60),
      (tr) => distToPath(tr, tower[0], tower[1]) > LAB_R + 24 && !villages.some((v) => distToPath(tr, v.c[0], v.c[1]) < v.r + 12) && !(exitAt && distToPath(tr, exitAt[0], exitAt[1]) < 30) && !lairsAt.some((q) => distToPath(tr, q.c[0], q.c[1]) < LAIR_R + 16),
      (c) => Math.hypot(c[0] - GATE[0], c[1] - GATE[1]));
    if (at) { lairsAt.push({ ...at, def: zl.def }); addPath(at.trail); }
  }
  const nearLair = (x, z, pad = 0) => lairsAt.some((q) => Math.hypot(x - q.c[0], z - q.c[1]) < LAIR_R + 11 + pad); // the floor and its cliffs
  // how far from the gate each kind of ground begins: a quarter of the way to the far end of the island (v0.17: at most as before)
  const tierD = Math.min(360, (Math.hypot(ICX - GATE[0], ICZ - GATE[1]) + ISLAND_R - 60) / 4.6);
  for (let i = 0; i < 2200 && zones.length < 44; i++) {
    const c = LAY.fromIsle(rng.range(-ISLAND_R + 40, ISLAND_R - 40), rng.range(-ISLAND_R + 40, ISLAND_R - 40)); const r = rng.range(26, 34);
    if (!inIsland(c[0], c[1], r + 20) || countryEdge(c[0], c[1]) < r + 45 || Math.hypot(c[0] - tower[0], c[1] - tower[1]) < LAB_R + 50 || (exitAt && Math.hypot(c[0] - exitAt[0], c[1] - exitAt[1]) < 70)) continue;
    if (villages.some((v) => Math.hypot(c[0] - v.c[0], c[1] - v.c[1]) < v.r + r + 40) || nearLair(c[0], c[1], r + 20)) continue;
    if (zones.some((z) => Math.hypot(z.c[0] - c[0], z.c[1] - c[1]) < 105) || nearAny(c, [L.camp, L.stones, L.spring, L.watch, L.hunters, L.stonegate], 42)) continue;
    zones.push({ c, r, def: clamp(Math.floor((Math.hypot(c[0] - GATE[0], c[1] - GATE[1]) - 60) / tierD), 0, 3) });
  }
  // ---------------- relief (v2.8): random hills, valleys and terraces in the wild; none on meadow (草原) floors
  const relief = makeRelief(floor.relief || floor.theme, floor.seed);
  const pathD = (x, z) => net.dist(x, z);
  const wildRel = !relief ? null : (x, z, pd) => {
    const fade = smoothstep(30, 170, countryEdge(x, z)); if (fade <= 0) return 0; // level ground along the outer wall
    const coast = 1 - 0.6 * smoothstep(-160, -10, islandEdge(x, z)); // lower towards the coast
    const hs = relief.smooth(x, z); let h = hs;
    if (relief.terrace) { // terraces, but roads and hunting grounds keep the smooth slope
      h = relief.terr(hs); let k = 1 - smoothstep(6, 22, pd);
      for (const zn of zones) { const d = Math.hypot(x - zn.c[0], z - zn.c[1]); if (d < zn.r + 14) k = Math.max(k, 1 - smoothstep(zn.r * 0.5, zn.r + 14, d)); }
      if (k > 0) h = lerp(h, hs, k);
    }
    return h * fade * coast;
  };
  const relAt = (x, z) => (wildRel ? wildRel(x, z, pathD(x, z)) : 0);
  // the country: on some floors its blocks stand on terraces of their own (retaining walls, sloping streets, stairs)
  let rel0 = 0; // the relief around the main gate, the central square and the market (they stay at level 0)
  if (relief) { let n = 0; for (let x = -120; x <= 120; x += 20) for (let z = WALL_Z + 10; z <= MK[1] + 20; z += 20) { rel0 += relief.smooth(x, z); n++; } rel0 /= n; }
  const plan3 = relief && relief.cityAmp > 0 ? planTerraces({ xs, zs, cellMap, inCountry, countryEdge, rel: (x, z) => (relief.smooth(x, z) - rel0) * 0.45 * relief.cityAmp, seed: floor.seed, TC, townR, MK, mkR, castleRect, lake: L.lake, lakeR, wallZ: WALL_Z, wallR: WALL_R, flatCastle: LAY.size !== 'L' }) : null;
  const terr3 = plan3 && plan3.any ? plan3 : null;
  // ---------------- terrain
  const flatten = [{ x: tower[0], z: tower[1], r: LAB_R + 9, h: 0, soft: 24 }, ...(exitAt ? [{ x: exitAt[0], z: exitAt[1], r: 26, h: 0, soft: 16 }] : []), ...villages.map((v) => ({ x: v.c[0], z: v.c[1], r: v.r + 6, h: 0.1, soft: 22 })), { x: L.lake[0], z: L.lake[1], r: lakeR - 6, h: -3.6, soft: 14 }, { x: L.spring[0], z: L.spring[1], r: springR - 6, h: -3.6, soft: 14 }, { x: L.camp[0], z: L.camp[1], r: 18, h: 0.4, soft: 12 }, { x: L.ruins[0], z: L.ruins[1], r: 26, h: 0.2, soft: 12 }, { x: L.watch[0], z: L.watch[1], r: 18, h: 0.5, soft: 12 }, { x: L.hunters[0], z: L.hunters[1], r: 18, h: 0.4, soft: 12 }, { x: L.stonegate[0], z: L.stonegate[1], r: 22, h: 0.3, soft: 14 }, ...lairsAt.map((q) => ({ x: q.c[0], z: q.c[1], r: LAIR_R + 4, h: 0, soft: 22 }))];
  if (relief) for (const f of flatten) f.h += relAt(f.x, f.z); // landmarks sit level at the height of their hill
  const cityCol = new THREE.Color(theme.path).lerp(new THREE.Color(theme.stone), 0.3);
  const tres = quality === 'low' ? 4.6 : quality === 'mid' ? 4 : 3.6;
  const terrain = new Terrain({ box: BOX, edge: islandEdge, res: tres, tile: Math.round(256 / tres), seed: floor.seed, amp: floor.theme === 'canyon' ? 8 : floor.theme === 'snow' ? 6.5 : 5, theme, flatten, paths: allPaths, pathD, pathW: 3.2, paint: [], flatK, cityK, cityCol,
    relief: wildRel, rockSlope: !!relief, ...(terr3 ? { sink: (x, z) => smoothstep(0.2, 1.2, -countryEdge(x, z)), sinkH: -0.3, hide: (x, z) => countryEdge(x, z) < -4 } : {}) });
  // ground height: the terraced country has a ground of its own
  const H = terr3 ? (x, z) => (countryEdge(x, z) < -0.05 ? terr3.G(x, z) : terrain.heightAt(x, z)) : (x, z) => terrain.heightAt(x, z);
  const cy = terr3 ? H : () => 0; // height for things placed in the country
  const group = new THREE.Group(); group.name = 'field';
  group.add(terrain.mesh);
  group.add(islandUnderside(ISLAND_R, theme, floor.seed, ICX, ICZ));
  const col = new CollisionWorld(); col.bounds = { type: 'circle', x: ICX, z: ICZ, r: ISLAND_R - 4 };
  const B = new Builder(theme, rng);
  const S = new Scatter(group, theme);
  const tree = (x, z, s = 1) => { S.tree(x, H(x, z), z, s, rng.range(0, 6.28)); col.addCircle(x, z, 0.55 * s, 'tree'); };
  // lake (a park of the city)
  const wt = T.waterTex().clone(); wt.needsUpdate = true; wt.repeat.set(8, 8);
  const water = new THREE.Mesh(new THREE.CircleGeometry(lakeR + 2, 48), new THREE.MeshToonMaterial({ map: wt, color: floor.theme === 'volcano' ? 0xff7a3a : floor.theme === 'snow' ? 0xcfeaff : 0xffffff, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(L.lake[0], terr3 ? terr3.Lk * terr3.STEP - 1.3 : -1.3, L.lake[1]); group.add(water);
  col.addCircle(L.lake[0], L.lake[1], lakeR - 4);
  { const w2 = water.clone(); w2.geometry = new THREE.CircleGeometry(springR + 2, 40); w2.position.set(L.spring[0], relAt(L.spring[0], L.spring[1]) - 1.3, L.spring[1]); group.add(w2); col.addCircle(L.spring[0], L.spring[1], springR - 4); }
  // ---------------- the central square
  const cobT = (rep) => { const t = T.cobble(theme.stone).clone(); t.needsUpdate = true; t.repeat.set(rep, rep); return t; };
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(16, 48), toonMat({ map: cobT(6), noCache: true })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(TC[0], 0.08, TC[1]); plaza.receiveShadow = true; group.add(plaza);
  B.fountain(TC[0], 0, TC[1]);
  const T2 = (dx, dz) => [TC[0] + dx * mx, TC[1] + dz];
  const ang = (a) => (mx < 0 ? -a : a);
  const tgPos = T2(0, 10), arPos = T2(27, -24);
  // v2.10: the guild, the smithy, the general store and the inn are walk-in buildings; v0.17: in the streets of the city (hallAt)
  const halls = new Halls(theme, rng);
  for (const h of hallAt) if (h.kind !== 'chapel') halls[h.kind](h.x, h.z, h.ry);
  const chapel = hallAt.find((h) => h.kind === 'chapel'); B.chapel(chapel.x, 0, chapel.z, chapel.ry);
  B.teleportGate(tgPos[0], 0, tgPos[1], 0);
  B.arena(arPos[0], 0, arPos[1], 15, 13);
  for (const [dx, dz, c] of [[-6, -20, 0xe8505a], [6, -20, 0x5aa0e8], [-6, -12, 0x7ad06a], [6, -12, 0xf0c050]]) { const p = T2(dx, dz); B.stall(p[0], 0, p[1], ang(dx < 0 ? Math.PI / 2 : -Math.PI / 2), c); }
  const houses = [[-22, -5, 1.45, 9, 7.5], [22.5, -3, -1.6, 8.5, 7.5], [17, 15.5, -2.4, 7.5, 6.5], [-17.5, 16, 2.3, 7.5, 6.5], [-25, -24, 0.8, 8, 7], [-36, 6, 1.57], [36, 8, -1.57], [-30, 20, 2.0], [30, 22, -2.0], [-12, 33, 3.14], [12, 34, 3.14], [-25, 33, 2.6], [25, 34, -2.6], [-38, -10, 1.3], [38, -10, -1.3], [-12, -38, 0.2], [14, -38, -0.2], [-35, -26, 0.9], [37, 22, -1.9]];
  for (const [dx, dz, a, w, d] of houses) { const p = T2(dx, dz); B.house(p[0], 0, p[1], ang(a), { w: w || rng.range(6, 7.5), d: d || rng.range(5.5, 6.5), floors: w || rng.chance(0.45) ? 2 : 1 }); }
  B.wallRing(TC[0], TC[1], townR, [[-Math.PI / 2, 0.12], [0, 0.11], [Math.PI, 0.11], [Math.PI / 2, 0.12]], 0, H);
  for (const [dx, dz] of [[-4, -16], [4, -16], [-4, -28], [4, -28], [-10, 6], [10, 6], [12.6, -9.8], [-12.6, -9.8], [12.6, -0.2], [-12.6, 1.8], [4.5, 24]]) { const p = T2(dx, dz); B.lamp(p[0], 0, p[1]); }
  for (const [dx, dz] of [[-11, -10.5], [13, 9], [16.4, 3.4], [-26, 12], [26, 14]]) { const p = T2(dx, dz); B.barrel(p[0], 0, p[1]); }
  for (const [dx, dz, a] of [[19, 3.7, 0.3], [-20, 9, 0.2], [20, 5.4, 0.8], [-27, 14, 0.5]]) { const p = T2(dx, dz); B.crate(p[0], 0, p[1], a); }
  for (const [dx, dz, a] of [[7, -6, 2.2], [-7, 6, -1.0], [6.5, 13.5, 0.6]]) { const p = T2(dx, dz); B.bench(p[0], 0, p[1], a); }
  { const p = T2(-29.5, -8); B.well(p[0], 0, p[1]); }
  // ---------------- streets (merged cobble strips; UVs in metres so one texture tile = 4 m)
  const streets = [];
  const strip = (x0, z0, x1, z1, w, y) => { streets.push({ x0, z0, x1, z1, w, y }); };
  strip(0, WALL_Z - 8, 0, TC[1] - townR + 2, 12, 0.06); // north avenue: gate -> old town
  strip(0, TC[1] + townR - 2, 0, CASTLE[1] - 40, 12, 0.06); // royal avenue: old town -> market -> castle
  for (const [dx, dz, w] of [[0, -31, 6], [31, 0, 6], [-31, 0, 6], [0, 31, 6]]) { const p = T2(dx, dz); const v = dx === 0; strip(p[0] - (v ? 0 : 16), p[1] - (v ? 16 : 0), p[0] + (v ? 0 : 16), p[1] + (v ? 16 : 0), w, 0.05); }
  const blocked = (x, z, pad) => inColo(x, z, pad) || Math.hypot(x - TC[0], z - TC[1]) < townR + pad || inCastle(x, z, pad - 4) || Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + pad;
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
      const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) + (s.w > 8 ? 0 : 8); const g = new THREE.PlaneGeometry(s.w, len, 1, terr3 ? Math.ceil(len) : 1);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * s.w / 4, uv.getY(k) * len / 4);
      g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(s.x1 - s.x0, s.z1 - s.z0)); g.translate((s.x0 + s.x1) / 2, s.y, (s.z0 + s.z1) / 2);
      if (terr3) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); p.setY(k, terr3.G(x, z) + s.y - (terr3.onStairs(x, z) ? 0.6 : 0)); } g.computeVertexNormals(); } // slopes; hidden under stairs
      geos.push(g);
    }
    const mkp = new THREE.CircleGeometry(mkR, 40); const muv = mkp.attributes.uv; for (let k = 0; k < muv.count; k++) muv.setXY(k, muv.getX(k) * mkR / 2, muv.getY(k) * mkR / 2);
    mkp.rotateX(-Math.PI / 2); mkp.translate(MK[0], 0.08, MK[1]); geos.push(mkp);
    const gsq = new THREE.PlaneGeometry(GRID * 2 - 10, 34); const guv = gsq.attributes.uv; for (let k = 0; k < guv.count; k++) guv.setXY(k, guv.getX(k) * (GRID * 2 - 10) / 4, guv.getY(k) * 34 / 4);
    gsq.rotateX(-Math.PI / 2); gsq.translate(0, 0.03, WALL_Z + 22); geos.push(gsq);
    const tex = T.cobble(theme.stone).clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    const m = new THREE.Mesh(mergeGeometries(geos), toonMat({ map: tex, noCache: true })); m.receiveShadow = true; m.name = 'streets'; group.add(m);
  }
  // ---------------- outer wall with the main gate (the only way out to the wild)
  const BW = new Builder(theme, rng);
  const wa = Math.asin(WALL_Z / WALL_R), wlim = WALL_R * Math.cos(wa); // where the straight wall meets the curved wall
  BW.wallLine(-wlim - 1, wlim + 1, WALL_Z, [[0, 6]], H);
  BW.wallArc(0, 0, WALL_R, wa, Math.PI - wa, H); // round the east, the south (behind the castle) and the west
  // ---------------- royal castle, market square, avenue
  const BC = new Builder(theme, rng);
  const castle = BC.castle(CASTLE[0], cy(CASTLE[0], CASTLE[1]), CASTLE[1], Math.PI);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; const x = MK[0] + Math.cos(a) * 14.5, z = MK[1] + Math.sin(a) * 14.5; B.stall(x, cy(x, z), z, -a - Math.PI / 2, [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050][k % 4]); }
  B.fountain(MK[0], cy(MK[0], MK[1]), MK[1]);
  for (const [dx, dz] of [[-8, 0], [8, 0], [0, 8], [0, -8]]) B.lamp(MK[0] + dx * 1.9, cy(MK[0] + dx * 1.9, MK[1] + dz * 1.9), MK[1] + dz * 1.9);
  for (let z = TC[1] + townR + 6; z < CASTLE[1] - 44; z += 18) {
    if (Math.abs(z - MK[1]) < mkR + 5) continue;
    for (const sx of [-1, 1]) { tree(sx * 10.5, z, rng.range(0.9, 1.15)); if ((z | 0) % 36 < 18) B.lamp(sx * 7.2, cy(sx * 7.2, z + 9), z + 9); }
  }
  if (LAY.size === 'S') for (const sx of [-1, 1]) for (const [dx, dz] of [[33, -9], [46, -7], [39, 0], [50, 3], [34, 9], [45, 12], [22, 17]]) tree(sx * (dx + rng.range(-1, 1)), MK[1] + dz + rng.range(-1, 1), rng.range(0.9, 1.2)); // (a grove either side of the market, before the castle)
  for (const sx of [-1, 1]) for (const dz of [10, 26]) B.lamp(sx * 7.5, 0, WALL_Z + dz);
  for (const [x, z, a] of [[-18, WALL_Z + 14, 0], [18, WALL_Z + 14, Math.PI], [-26, WALL_Z + 30, 0.4], [26, WALL_Z + 30, -0.4]]) B.bench(x, 0, z, a);
  for (const [x, z] of [[-30, WALL_Z + 8], [-33, WALL_Z + 9.5], [31, WALL_Z + 8]]) B.barrel(x, 0, z);
  // ---------------- city blocks: row houses around each block (one collider per block), parks in between
  const chunkB = new Map(); const CW = (R * 2) / 3, CHZ = (R - WALL_Z) / 3;
  const chunkOf = (x, z) => { const ci = clamp(Math.floor((x + R) / CW), 0, 2), cj = clamp(Math.floor((z - WALL_Z) / CHZ), 0, 2); const k = ci + ',' + cj; if (!chunkB.has(k)) chunkB.set(k, { B: new Builder(theme, new RNG(floor.seed + ci * 7 + cj * 13)), x0: -R + ci * CW, x1: -R + (ci + 1) * CW, z0: WALL_Z + cj * CHZ, z1: WALL_Z + (cj + 1) * CHZ }); return chunkB.get(k).B; };
  const walls = theme.style.walls.slice(0, 2);
  const blocks = [];
  for (const c of cells) {
    const [xa, xb, za, zb] = padOf(c);
    if (c.type === 'park' || c.type === 'lakepark') {
      const n = c.type === 'park' ? rng.int(7, 11) : rng.int(5, 8);
      for (let k = 0; k < n * 3 && n > 0; k++) { const x = rng.range(xa + 3, xb - 3), z = rng.range(za + 3, zb - 3); if (!inCountry(x, z, 10) || Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + 4 || (terr3 && terr3.inNotch(x, z, 2))) continue; tree(x, z, rng.range(0.9, 1.35)); if (rng.chance(0.4)) k += 2; }
      if (c.type === 'park' && inCountry(c.cx, c.cz, 14)) { B.bench(c.cx - 3, cy(c.cx, c.cz), c.cz, Math.PI / 2); B.bench(c.cx + 3, cy(c.cx, c.cz), c.cz, -Math.PI / 2); B.lamp(c.cx, cy(c.cx, c.cz), c.cz + 4); }
      blocks.push({ ...c, bx0: xa, bx1: xb, bz0: za, bz1: zb });
      continue;
    }
    if (c.type === 'square' || c.type === 'colo') { blocks.push({ ...c, bx0: xa, bx1: xb, bz0: za, bz1: zb }); continue; }
    const Bk = chunkOf(c.cx, c.cz); let any = false;
    const put = (x, z, ry, w, d) => {
      const cs = Math.cos(ry), sn = Math.sin(ry); const ok = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => { const lx = a * w / 2, lz = b * d / 2; const px = x + lx * cs + lz * sn, pz = z - lx * sn + lz * cs; return inCountry(px, pz, 10) && Math.hypot(px - MK[0], pz - MK[1]) > mkR + 5; }); if (!ok) return;
      const fl = rng.chance(0.25) ? 3 : rng.chance(0.55) ? 2 : 1;
      const hh = Bk.rowHouse(x, cy(x, z), z, ry, { w, d, floors: fl, wall: walls[rng.int(0, 1)], chimney: rng.chance(0.3) }); any = true;
      Bk.collideBox(x, z, w / 2 + 0.1, d / 2 + 0.1, ry, { h: hh + 5 }); // boxes start at y = -5: the camera stops up to the ridge
    };
    const line = (from, to, cb, min = 7) => { let a = from; while (to - a > min) { let w = rng.range(8, 13); if (to - a - w < min) w = to - a; cb(a + w / 2, w - 0.15); a += w; } };
    const row = (side, from, to, cb) => { // (v0.17: a hall stands in the middle of one of the rows)
      const h = c.hall; if (!h || h.side !== side) return line(from, to, cb);
      const m = side === 'N' || side === 'S' ? h.x : h.z; line(from, m - h.w / 2 - 0.6, cb, 5.5); line(m + h.w / 2 + 0.6, to, cb, 5.5); any = true;
    };
    const dN = rng.range(7.5, 9.5), dS = rng.range(7.5, 9.5), dW = rng.range(7.5, 9.5), dE = rng.range(7.5, 9.5);
    row('N', xa, xb, (x, w) => put(x, za + dN / 2, Math.PI, w, dN));
    row('S', xa, xb, (x, w) => put(x, zb - dS / 2, 0, w, dS));
    row('W', za + dN, zb - dS, (z, w) => put(xa + dW / 2, z, -Math.PI / 2, w, dW));
    row('E', za + dN, zb - dS, (z, w) => put(xb - dE / 2, z, Math.PI / 2, w, dE));
    if (!any) continue;
    blocks.push({ ...c, bx0: xa, bx1: xb, bz0: za, bz1: zb, built: true });
  }
  // ---------------- the colosseum (v3.0): its main gate faces the middle of the city
  const colo = buildColosseum({ theme, col, x: COLC[0], z: COLC[1], y: cy(COLC[0], COLC[1]), mainSide: -mx, seed: floor.seed });
  group.add(colo.group);
  for (const sx of [-1, 1]) B.lamp(colo.gate[0] - mx * 1.5, cy(colo.gate[0], colo.gate[1]), colo.gate[1] + sx * 5.4);
  // ---------------- the labyrinth tower (v3.0: its own group, hidden until the player is near) and the exit from below
  const ceilY = floor.id < MAX_FLOOR ? CEIL_H : null;
  const eAng = Math.atan2(GATE[1] - tower[1], GATE[0] - tower[0]);
  const towerY = H(tower[0], tower[1]);
  const lab = buildLabyrinth({ floor, theme, col, x: tower[0], z: tower[1], y0: towerY, gateAng: eAng, ceilY, quality });
  const entrance = lab.gatePos;
  const exit = exitAt ? buildExit({ theme, col, x: exitAt[0], z: exitAt[1], y: H(exitAt[0], exitAt[1]), ang: Math.atan2(GATE[0] - exitAt[0], GATE[1] - exitAt[1]), seed: floor.seed + 31 }) : null;
  if (exit) group.add(exit.group);
  // the floating castle around this floor: the floor above as the ceiling, colossal pillars, the rim colonnade
  const castleShell = buildCastle({ theme, seed: floor.seed, R: ISLAND_R, cx: ICX, cz: ICZ, ceilY, H,
    free: (x, z, r) => inIsland(x, z, r + 60) && countryEdge(x, z) > r + 70 && pathD(x, z) > r + 26 && !wildMarks.some((q) => Math.hypot(x - q[0], z - q[1]) < r + 70) && Math.hypot(x - tower[0], z - tower[1]) > LAB_R + r + 70 && !(exitAt && Math.hypot(x - exitAt[0], z - exitAt[1]) < r + 60) && !zones.some((zn) => Math.hypot(x - zn.c[0], z - zn.c[1]) < zn.r + r + 12) && !villages.some((v) => Math.hypot(x - v.c[0], z - v.c[1]) < v.r + r + 50) && !nearLair(x, z, r + 30),
    rimFree: (x, z) => countryEdge(x, z) > 9 && pathD(x, z) > 12 });
  group.add(castleShell.group);
  for (const c of castleShell.colliders) col.addCircle(c.x, c.z, c.r, null, c.h);
  const pillars = castleShell.pillars;
  // ---------------- wild landmarks
  for (let i = 0; i < 4; i++) { const a = rng.range(0, Math.PI * 2); B.tent(L.camp[0] + Math.cos(a) * 8, H(L.camp[0], L.camp[1]), L.camp[1] + Math.sin(a) * 8, a, [0xc8a070, 0x9a7a5a, 0xb08a60][i % 3]); }
  B.campfire(L.camp[0], H(L.camp[0], L.camp[1]), L.camp[1]);
  for (let i = 0; i < 4; i++) B.crate(L.camp[0] + rng.range(-12, 12), H(L.camp[0], L.camp[1]), L.camp[1] + rng.range(-12, 12), rng.range(0, 3));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; const x = L.ruins[0] + Math.cos(a) * 14, z = L.ruins[1] + Math.sin(a) * 14; B.arch(x, H(x, z), z, a); }
  for (let i = 0; i < 10; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(6, 22); const x = L.ruins[0] + Math.cos(a) * r, z = L.ruins[1] + Math.sin(a) * r; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 6)); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const x = L.stones[0] + Math.cos(a) * 9, z = L.stones[1] + Math.sin(a) * 9; B.pillarRuin(x, H(x, z), z, rng.range(2.5, 4), 1.3); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; const x = L.watch[0] + Math.cos(a) * 11, z = L.watch[1] + Math.sin(a) * 11; B.pillarRuin(x, H(x, z), z, rng.range(4.5, 8), 1.6); }
  for (let i = 0; i < 2; i++) { const a = i * Math.PI + 0.3; const x = L.watch[0] + Math.cos(a) * 11, z = L.watch[1] + Math.sin(a) * 11; B.arch(x, H(x, z), z, a); }
  { const hy = H(L.hunters[0], L.hunters[1]); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.7; B.tent(L.hunters[0] + Math.cos(a) * 9, hy, L.hunters[1] + Math.sin(a) * 9, a, [0x8a6a4a, 0xa08060, 0x7a6a50][i]); } B.campfire(L.hunters[0], hy, L.hunters[1]); for (let i = 0; i < 5; i++) B.barrel(L.hunters[0] + rng.range(-13, 13), hy, L.hunters[1] + rng.range(-13, 13)); for (let i = 0; i < 3; i++) B.crate(L.hunters[0] + rng.range(-12, 12), hy, L.hunters[1] + rng.range(-12, 12), rng.range(0, 3)); }
  { // the stone gate: a row of arches across the road deep in the wild, with fallen pillars
    const rd = WP.deepRoad, wp = rd[rd.length - 2], ra = Math.atan2(L.stonegate[1] - wp[1], L.stonegate[0] - wp[0]), ga = ra + Math.PI / 2; // road direction, and across it
    for (let i = -1; i <= 1; i++) { const x = L.stonegate[0] + Math.cos(ga) * i * 9, z = L.stonegate[1] + Math.sin(ga) * i * 9; B.arch(x, H(x, z), z, Math.PI / 2 - ra); }
    for (let i = 0; i < 9; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(10, 24); const x = L.stonegate[0] + Math.cos(a) * r, z = L.stonegate[1] + Math.sin(a) * r; if (distToPath(rd, x, z) < 5) continue; B.pillarRuin(x, H(x, z), z, rng.range(2, 6.5), rng.chance(0.4) ? 1.4 : 1); }
  }
  // the area boss's ground (v0.5.3): cliffs, the gate, crystals; its name comes with the boss (floors.js)
  const lairs = lairsAt.map((q) => ({ ...buildLair({ theme, col, S, c: q.c, ga: q.ga, H, seed: floor.seed + 61 + (q.def - 4) * 40, name: floor.zones[q.def].areaBoss.lair || floor.zones[q.def].name }), def: q.def })), lair = lairs[0] || null;
  for (const q of lairs) { group.add(q.group); if (floor.zones[q.def].areaBoss.walls) { q.walls = lairWalls({ c: q.c, H, col, at: [1, 2, 3, 4, 5].map((k) => [q.ga + k * Math.PI / 3 + (k % 2 ? 0.12 : -0.12), k % 2 ? 23 : 18, k === 3 ? 2 : 1.5]) }); group.add(q.walls.group); } } // (v0.15: pieces of the pasture's walls stand inside)
  for (let i = 0; i < 240; i++) { const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!inIsland(x, z, 20) || countryEdge(x, z) < 30 || net.dist(x, z) < 6 || Math.hypot(x - tower[0], z - tower[1]) < LAB_R + 16 || (exitAt && Math.hypot(x - exitAt[0], z - exitAt[1]) < 30) || nearAny([x, z], [L.spring], springR + 6) || nearLair(x, z, 6)) continue; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 5)); }
  // ---------------- villages: houses round a plaza with a well, a fence with a gap towards the trail, a merchant's stall
  for (const v of villages) {
    const [vx, vz] = v.c, vy = H(vx, vz), vr = new RNG(v.seed);
    const pl = new THREE.Mesh(new THREE.CircleGeometry(9.5, 36), toonMat({ map: cobT(3), noCache: true })); pl.rotation.x = -Math.PI / 2; pl.position.set(vx, vy + 0.08, vz); pl.receiveShadow = true; group.add(pl);
    B.well(vx, vy, vz);
    const tA = Math.atan2(v.trail[1][1] - vz, v.trail[1][0] - vx); v.gateAng = tA;
    const at = (a, r) => [vx + Math.cos(a) * r, vz + Math.sin(a) * r];
    const nH = vr.int(6, 10); v.houses = [];
    for (let i = 0; i < nH; i++) {
      const a = tA + (i + 0.5) / nH * Math.PI * 2 + vr.range(-0.12, 0.12); if (Math.abs(Math.atan2(Math.sin(a - tA), Math.cos(a - tA))) < 0.42) continue;
      const rr = v.r * vr.range(0.58, 0.8), [hx, hz] = at(a, rr); const ry = Math.atan2(vx - hx, vz - hz);
      B.house(hx, H(hx, hz), hz, ry, { w: vr.range(6, 7.6), d: vr.range(5.4, 6.4), floors: vr.chance(0.3) ? 2 : 1 }); v.houses.push([hx, hz, ry]);
    }
    const fr = v.r + 3, nF = 28;
    for (let i = 0; i < nF; i++) { const a0 = tA + (i / nF) * Math.PI * 2, a1 = tA + ((i + 1) / nF) * Math.PI * 2; if (i === 0 || i === nF - 1) continue; const [x0, z0] = at(a0, fr), [x1, z1] = at(a1, fr); B.fence(x0, z0, x1, z1, H); }
    for (let i = 0; i < 4; i++) { const [lx, lz] = at(tA + Math.PI / 4 + i * Math.PI / 2, 12.5); B.lamp(lx, H(lx, lz), lz); }
    const sp = at(tA + Math.PI, 13.5); B.stall(sp[0], H(sp[0], sp[1]), sp[1], Math.atan2(vx - sp[0], vz - sp[1]), [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050][vr.int(0, 3)]);
    for (let i = 0; i < 6; i++) { const [bx, bz] = at(vr.range(0, Math.PI * 2), vr.range(10.5, v.r * 0.5)); if (vr.chance(0.5)) B.barrel(bx, H(bx, bz), bz); else B.crate(bx, H(bx, bz), bz, vr.range(0, 3)); }
    for (const da of [0.5, -0.5]) { const [bx, bz] = at(tA + da, 11); B.bench(bx, H(bx, bz), bz, Math.atan2(vx - bx, vz - bz)); }
    const mp = at(tA + Math.PI, 11.6), ep = at(tA + Math.PI * 0.5, 7.5);
    v.merchant = { pos: mp, face: [vx, vz] }; v.elder = { pos: ep, face: [vx, vz] };
    v.wander = []; for (let i = 0; i < 10; i++) v.wander.push(at(vr.range(0, Math.PI * 2), vr.range(3, 10)));
  }
  // ---------------- batching
  const lod = [];
  // colliders: their heights (used to stop the camera) are measured from the ground they stand on
  const addCols = (list) => { for (const c of list) { const gy = relief ? H(c.x, c.z) : 0; if (c.t === 'b') { const o = c.opts || {}; col.addBox(c.x, c.z, c.hx, c.hz, c.a, gy ? { ...o, y0: (o.y0 ?? -5) + gy } : o); } else col.addCircle(c.x, c.z, c.r, null, c.h && gy ? Math.max(0.1, c.h + gy) : c.h || 0, c.ly); } };
  const addBatch = (Bx, box) => { const g = Bx.batch(); group.add(g); addCols(Bx.colliders); if (box) lod.push({ g, ...box }); return g; };
  addCols(B.colliders);
  addBatch(BW); addBatch(BC, { x0: castleRect.x0 - 8, x1: castleRect.x1 + 8, z0: castleRect.z0 - 10, z1: castleRect.z1 + 16, far: true });
  // walk-in buildings: each shell on its own (hidden while the camera is inside it), each room on its own (from outside only
  // what is big enough to be seen through the doorway is drawn)
  halls.inner.root.updateMatrixWorld(true);
  for (const hb of halls.list) {
    hb.room.shell = addBatch(hb.BS); const g = batchPieces(hb.gi), r = Math.hypot(hb.w, hb.d) / 2; hb.gi.traverse((o) => { o.userData.noBatch = true; }); group.add(g);
    for (const c of g.userData.lod) if (c.d <= 135) Object.assign(c, { x0: hb.x - r, x1: hb.x + r, z0: hb.z - r, z1: hb.z + r, d: c.d <= 38 ? 11 : c.d <= 70 ? 15 : 32 });
    lod.push({ g, x0: hb.x - r, x1: hb.x + r, z0: hb.z - r, z1: hb.z + r, d: 100 });
    // what stands loose in this hall (barrels, crates)
    const loose = new THREE.Group(); for (const o of [...halls.inner.root.children]) if (!o.userData.noBatch && Math.hypot(o.position.x - hb.x, o.position.z - hb.z) < r) loose.add(o);
    const lg = batchPieces(loose); group.add(lg); lod.push({ g: lg, x0: hb.x - r, x1: hb.x + r, z0: hb.z - r, z1: hb.z + r, d: 60 });
  }
  addCols(halls.inner.colliders); // (batched together with B, below)
  const inLight = new THREE.PointLight(0xffc890, 0, 15, 1.2); inLight.position.set(TC[0], 3.5, TC[1]); group.add(inLight);
  for (const ch of chunkB.values()) addCols(ch.B.colliders); group.add(batchPieces([...chunkB.values()].map((ch) => ch.B.root), { far: true })); // (v0.17.1: the houses of all quarters together)
  const towerGroup = lab.group; group.add(towerGroup);
  let wallLines = [];
  if (terr3) {
    const gnd = terr3.buildGround(terrain, quality); group.add(gnd.group); for (const t of gnd.tiles) lod.push({ ...t, d: 560 });
    const tw = terr3.buildWalls(theme); group.add(tw.group); wallLines = tw.lines;
    for (const c of tw.colliders) col.addBox(c.x, c.z, c.hx, c.hz, 0, { h: c.h, camera: false });
  }
  // ---------------- vegetation (wild quarter + city parks)
  const nz = terrain.noise;
  const near = (p, x, z, r) => Math.hypot(x - p[0], z - p[1]) < r;
  const okSpot = (x, z, pad = 0) => {
    if (!inIsland(x, z, 8) || countryEdge(x, z) < 10 + pad) return false;
    if (near(tower, x, z, LAB_R + 14 + pad) || (exitAt && near(exitAt, x, z, 30 + pad)) || near(L.camp, x, z, 18) || near(L.ruins, x, z, 24) || near(L.stones, x, z, 13) || near(L.spring, x, z, springR + 3) || near(L.watch, x, z, 16) || near(L.hunters, x, z, 18) || near(L.stonegate, x, z, 20)) return false;
    if (net.dist(x, z) < 6 + pad) return false;
    if (near(entrance, x, z, 22)) return false;
    for (const pl of pillars) if (near([pl.x, pl.z], x, z, pl.r * 1.6 + pad)) return false;
    if (villageAt(x, z, 10 + pad) || nearLair(x, z, 4 + pad)) return false;
    return true;
  };
  // v0.11: patches of tall grass in the hunting grounds (wolves lie in some of them) and here and there beside the roads
  let tall = null;
  if (floor.tall) {
    const tr = new RNG(floor.seed * 5 + 23), patches = [], add = (x, z, r, zone) => { if (!okSpot(x, z, 1) || patches.some((p) => Math.hypot(p.c[0] - x, p.c[1] - z) < (p.r + r) * 0.72)) return false; patches.push({ c: [x, z], r, zone }); return true; };
    zones.forEach((zn, i) => { const n = [1, 2, 4, 3, 3, 3][zn.def]; for (let k = 0, got = 0; k < 40 && got < n; k++) { const a = tr.range(0, 6.283), d = Math.sqrt(tr.next()) * zn.r * 0.92; if (add(zn.c[0] + Math.cos(a) * d, zn.c[1] + Math.sin(a) * d, zn.def === 0 ? tr.range(5, 6.5) : tr.range(7, 11), i)) got++; } });
    for (let k = 0, got = 0; k < 2600 && got < 90; k++) { const x = tr.range(BOX.x0, BOX.x1), z = tr.range(BOX.z0, BOX.z1); if (add(x, z, tr.range(5, 12), -1)) got++; }
    for (const q of lairsAt) if (floor.zones[q.def].areaBoss.grass) for (let k = 0; k < 9; k++) { const a = q.ga + (k + 1) * 0.6283 + tr.range(-0.12, 0.12), d = tr.range(27, 31); patches.push({ c: [q.c[0] + Math.sin(a) * d, q.c[1] + Math.cos(a) * d], r: tr.range(4.5, 6.5), zone: -2 }); } // round the edge of the grass lord's own ground
    tall = new TallGrass(patches, floor.seed);
  }
  // v0.15: the old paddocks of the pastures, their fences and stone walls, hay and barns; nothing grows into them
  const ranch = floor.ranch ? planRanch({ seed: floor.seed, zones, area: BOX, free: (x, z) => okSpot(x, z, 0.5) && terrain.pathAt(x, z) > 5 && terrain.slopeAt(x, z) < 0.7 && !col.covers(x, z, 0.9) }) : null;
  if (ranch) { const bs = [], r = ranch.build({ H, col, quality, seed: floor.seed, barnB: (b) => { const q = new Builder(theme, rng); bs.push([q, b]); return q; } }); group.add(r.group); lod.push(...r.lod); for (const [q, b] of bs) addBatch(q, { x0: b.x - 7, x1: b.x + 7, z0: b.z - 7, z1: b.z + 7, k: 1.2 }); }
  // v0.18: the forest of the tree king: roots across the ways and trees that wake the further in they stand (world/grove.js)
  let grove = null, walkers = null, shafts = null, lamps = null;
  if (floor.grove) {
    const clear = (x, z, pad = 0) => inIsland(x, z, 10 + pad) && countryEdge(x, z) > 34 + pad && !near(tower, x, z, LAB_R + 16 + pad) && !(exitAt && near(exitAt, x, z, 32 + pad)) && !near(L.camp, x, z, 17 + pad) && !near(L.ruins, x, z, 14 + pad) && !near(L.stones, x, z, 13 + pad) && !near(L.spring, x, z, springR + 5 + pad) && !near(L.watch, x, z, 15 + pad) && !near(L.hunters, x, z, 17 + pad) && !near(L.stonegate, x, z, 20 + pad) && !near(L.bigtree, x, z, 9 + pad) && !near(entrance, x, z, 26 + pad)
      && !villageAt(x, z, 14 + pad) && !nearLair(x, z, 8 + pad) && !lairsAt.some((q) => near(q.gate, x, z, 12 + pad)) && !pillars.some((q) => near([q.x, q.z], x, z, q.r * 1.7 + pad)) && !col.covers(x, z, pad);
    grove = planGrove({ seed: floor.seed, paths: allPaths, zones, at: (x, z) => net.dist(x, z), free: (x, z, pad) => clear(x, z, pad) && terrain.slopeAt(x, z) < 0.75, area: BOX });
    const gb = grove.build({ H, col, theme, quality }); group.add(gb.group); lod.push(...gb.lod);
    const spots = planWalkers({ seed: floor.seed, paths: allPaths, gate: GATE, far: Math.hypot(ICX - GATE[0], ICZ - GATE[1]) + ISLAND_R - 330, at: (x, z) => net.dist(x, z), free: (x, z, pad) => clear(x, z, pad), grove });
    lamps = planLamps({ paths: allPaths, at: (x, z) => net.dist(x, z), free: (x, z, pad) => clear(x, z, pad), grove, trees: spots });
    walkers = new Walkers(spots, { H, col, theme }); group.add(walkers.group); lod.push(...walkers.lod);
    shafts = new Shafts(theme, H, (x, z) => countryEdge(x, z) > 24 && inIsland(x, z, 12) && !nearLair(x, z, 0) && !near(tower, x, z, LAB_R + 6) && !villageAt(x, z, 2)); group.add(shafts.group);
  }
  const inTall = (x, z) => (!!tall && tall.at(x, z) > 0.05) || (!!ranch && ranch.near(x, z, 1.6)) || (!!grove && (grove.near(x, z, 1.3) || walkers.list.some((w) => Math.hypot(w.hx - x, w.hz - z) < 5 || Math.hypot(w.wx - x, w.wz - z) < 4) || lamps.some((l) => Math.hypot(l[0] - x, l[1] - z) < 4))), treeK = floor.trees || 1; // trees: how wooded the floor is (the plains are open)
  const maxTrees = quality === 'low' ? 3100 : quality === 'mid' ? 4300 : 5800;
  let trees = 0;
  for (let i = 0; i < 170000 && trees < maxTrees * treeK; i++) {
    const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!okSpot(x, z, 2) || (relief && terrain.slopeAt(x, z) > 0.8) || inTall(x, z)) continue;
    const dens = nz.fbm(x * 0.012 + 30, z * 0.012, 3); const inZone = zones.some((zn) => near(zn.c, x, z, zn.r * 0.7));
    if (dens < (inZone ? (grove ? 0.06 : 0.22) : treeK < 1 ? 0.14 : grove ? -0.3 : -0.04)) continue;
    tree(x, z, rng.range(0.85, 1.4)); trees++;
  }
  S.tree(L.bigtree[0], H(L.bigtree[0], L.bigtree[1]), L.bigtree[1], 4.2, 0.4); col.addCircle(L.bigtree[0], L.bigtree[1], 2.4);
  for (let i = 0; i < 18; i++) { const a = rng.range(0, Math.PI * 2), r = springR + rng.range(5, 16); const x = L.spring[0] + Math.cos(a) * r, z = L.spring[1] + Math.sin(a) * r; if (!inIsland(x, z, 10) || net.dist(x, z) < 5) continue; tree(x, z, rng.range(0.9, 1.3)); }
  for (let i = 0; i < 26; i++) { const a = rng.range(0, Math.PI * 2), r = lakeR + rng.range(6, 18); const x = L.lake[0] + Math.cos(a) * r, z = L.lake[1] + Math.sin(a) * r; const c = cellAt(x, z); if (!c || c.type !== 'lakepark' || !inCountry(x, z, 10)) continue; tree(x, z, rng.range(0.9, 1.3)); }
  for (let i = 0; i < 1800; i++) { const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!okSpot(x, z, 0) || inTall(x, z)) continue; const big = near(L.rocks, x, z, 45); const s = big ? rng.range(2.5, 5.5) : rng.range(0.6, 2.2); S.rock(x, H(x, z), z, s, rng.range(0, 6), i); col.addCircle(x, z, 0.8 * s); }
  for (let i = 0; i < 14; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(0, 30); const x = L.rocks[0] + Math.cos(a) * r, z = L.rocks[1] + Math.sin(a) * r; S.rock(x, H(x, z), z, rng.range(3, 6), rng.range(0, 6), i); col.addCircle(x, z, 2.5); }
  const parkSpot = (x, z) => { const c = cellAt(x, z); return c && (c.type === 'park' || c.type === 'lakepark') && cityK(x, z) === 0 && Math.hypot(x - L.lake[0], z - L.lake[1]) > lakeR + 1; };
  const grassN = quality === 'low' ? 18000 : quality === 'mid' ? 30000 : 43000;
  for (let i = 0; i < grassN * 4 && S.grass.length < grassN; i++) {
    const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!inIsland(x, z, 4)) continue;
    if (countryEdge(x, z) < 8) { if (!parkSpot(x, z) || (terr3 && terr3.inNotch(x, z, 0.5))) continue; } else { if (near(tower, x, z, LAB_R + 4) || (exitAt && near(exitAt, x, z, 24)) || near(L.spring, x, z, springR)) continue; if (roadNet.dist(x, z) < 3.5 || nz.noise(x * 0.05, z * 0.05) < -0.1 || (relief && terrain.slopeAt(x, z) > 0.65)) continue; }
    S.grassAt(x, H(x, z), z, rng.range(0.6, 1.1));
  }
  for (let i = 0; i < 48000 && S.flowers.length < 8400; i++) { const x = rng.range(BOX.x0, BOX.x1), z = rng.range(BOX.z0, BOX.z1); if (!inIsland(x, z, 6) || near(L.spring, x, z, springR) || near(tower, x, z, LAB_R + 4) || (exitAt && near(exitAt, x, z, 24))) continue; if (countryEdge(x, z) < 8 ? (!parkSpot(x, z) || (terr3 && terr3.inNotch(x, z, 0.5))) : (nz.noise(x * 0.025 + 9, z * 0.025) < 0.15 || (relief && terrain.slopeAt(x, z) > 0.6))) continue; S.flowerAt(x, H(x, z), z, rng.range(0.6, 1.0)); }
  for (const t of S.build({ tile: grove ? 120 : 240, near: quality === 'low' ? 18 : quality === 'mid' ? 30 : 42, nearMax: quality === 'low' ? 24 : quality === 'mid' ? 60 : 110 })) lod.push({ ...t, k: t.small ? 0.45 : grove ? 0.78 : 1.25 }); // (between so many trees one does not see far)
  // v0.7: blades of grass, stones and small plants on the ground around the player (not on roads, floors, water or in the streets)
  const cover = new GroundCover({
    theme, seed: floor.seed, N: quality === 'low' ? 34 : quality === 'mid' ? 54 : 74, height: H,
    allow: (x, z) => {
      if (!inIsland(x, z, 3) || col.covers(x, z, 0.12)) return 0;
      if (countryEdge(x, z) < 8) return parkSpot(x, z) && !(terr3 && terr3.inNotch(x, z, 0.5)) ? 0.8 : 0;
      if (near(tower, x, z, LAB_R + 4) || (exitAt && near(exitAt, x, z, 24)) || near(L.spring, x, z, springR + 0.4) || nearLair(x, z)) return 0;
      const pd = terrain.pathAt(x, z); if (pd < 3.4) return 0; const v = villageAt(x, z, 0) ? 0.5 : 1; if (relief && terrain.slopeAt(x, z) > 0.65) return 0;
      return v * smoothstep(3.2, 6.5, pd + nz.noise(x * 0.3, z * 0.3) * 1.4);
    },
    colour: (x, z, c) => terrain.colorAt(x, z, 0, terrain.pathAt(x, z), 1, c),
  }); group.add(cover.group);
  if (tall) group.add(tall.build({ H, quality, free: (x, z) => !col.covers(x, z, 0.2), colour: (x, z, c) => terrain.colorAt(x, z, 0, terrain.pathAt(x, z), 1, c) }));
  for (const t of terrain.tiles) lod.push({ ...t, d: 560 }); // ground beyond the fog is not drawn
  // ---------------- sky dressing
  const sea = T.cloudSea().clone(); sea.needsUpdate = true; sea.repeat.set(25, 25);
  const seaM = new THREE.Mesh(new THREE.PlaneGeometry(7200, 7200), new THREE.MeshBasicMaterial({ map: sea, color: theme.sea, fog: true })); seaM.rotation.x = -Math.PI / 2; seaM.position.set(MID[0], -130, MID[1]); group.add(seaM);
  for (let i = 0; i < 48; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(ISLAND_R + 80, ISLAND_R + 650), y = rng.range(-80, 90); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloudSprite(1 + (i % 4)), color: theme.cloud, fog: true, depthWrite: false, transparent: true })); const sc = rng.range(80, 180); s.scale.set(sc, sc * 0.5, 1); s.position.set(MID[0] + Math.cos(a) * r, y, MID[1] + Math.sin(a) * r); group.add(s); }
  { const q = new RNG(floor.seed * 3 + 11); for (let i = 0; i < 44; i++) { const a = q.range(0, Math.PI * 2), r = Math.sqrt(q.next()) * ISLAND_R, sc = q.range(70, 150), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloudSprite(1 + (i % 4)), color: theme.cloud, fog: true, depthWrite: false, transparent: true, opacity: 0.94 })); s.scale.set(sc, sc * 0.5, 1); s.position.set(MID[0] + Math.cos(a) * r, q.range(88, 118), MID[1] + Math.sin(a) * r); group.add(s); } } // cumulus drifting below the vault
  for (let i = 0; i < 8; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(ISLAND_R + 150, ISLAND_R + 500), y = rng.range(-40, 60), s = rng.range(18, 36); const isl = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.85, 4, 12), toonMat({ color: theme.ground[0] })); isl.add(top); const bot = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.8, 12), toonMat({ color: theme.cliffDark })); bot.rotation.x = Math.PI; bot.position.y = -2 - s * 0.9; isl.add(bot); isl.position.set(MID[0] + Math.cos(a) * r, y, MID[1] + Math.sin(a) * r); group.add(isl); }
  // ---------------- kingdom services (v2.9): coach stations, the royal notice board, the market's food stalls
  // a spot is usable when nothing stands there and the ground is level (relief floors have terraces)
  const flatFree = (x, z, r) => {
    if (!inCountry(x, z, 16)) return false;
    const [rx, rz] = col.resolve(x, z, r); if (Math.hypot(rx - x, rz - z) > 0.05) return false;
    let lo = 1e9, hi = -1e9; for (let k = 0; k < 9; k++) { const a = k * Math.PI / 4, rr = k === 8 ? 0 : r; const y = H(x + Math.cos(a) * rr, z + Math.sin(a) * rr); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return hi - lo < 0.3;
  };
  const BS = new Builder(theme, rng);
  // the wagon runs north-south; the horse faces `dir` (+1 south / -1 north). The driver stands on the open side.
  const stationDefs = [
    { name: '正門広場', cands: [[16 * mx, WALL_Z + 26, 1], [-16 * mx, WALL_Z + 26, 1], [26 * mx, WALL_Z + 30, 1], [-26 * mx, WALL_Z + 30, 1]] },
    { name: '中央市場', cands: [[MK[0] + 27, MK[1] - 6, 1], [MK[0] - 27, MK[1] - 6, 1], [MK[0] + 27, MK[1] + 12, -1], [MK[0] - 27, MK[1] + 12, -1], [MK[0] + 12, MK[1] - 30, 1], [MK[0] - 12, MK[1] - 30, 1]] },
    { name: '王城前', cands: [[castle.gate[0] + 22, castle.gate[1] - 10, -1], [castle.gate[0] - 22, castle.gate[1] - 10, -1], [castle.gate[0] + 22, castle.gate[1] - 24, -1], [castle.gate[0] - 22, castle.gate[1] - 24, -1]] },
    { name: '鏡の湖公園', cands: [-0.5, -0.25, -0.75, 0, 1, 0.25, 0.75, 0.5].map((k) => [L.lake[0] + Math.cos(k * Math.PI) * (lakeR + 12), L.lake[1] + Math.sin(k * Math.PI) * (lakeR + 12), 1]) },
  ];
  const stations = [];
  const nearDoor = (x, z, r) => hallAt.some((h) => Math.hypot(h.door[0] - x, h.door[1] - z) < r);
  for (const st of stationDefs) {
    if (LAY.size === 'S' && st.name === '王城前') continue; // (the market of a small kingdom lies right before the castle)
    const side = (x) => (x >= 0 ? -1 : 1); // the driver stands on the side nearer the middle
    const c = st.cands.find(([x, z, d]) => !nearDoor(x, z, 11) && flatFree(x, z + 1.3 * d, 3.6) && flatFree(x + side(x) * 2.6, z - 0.4 * d, 1.0)) || st.cands.find(([x, z, d]) => flatFree(x, z + 1.3 * d, 3.2)) || st.cands[0];
    const [x, z, dir] = c; const ry = dir > 0 ? 0 : Math.PI; const sd = side(x);
    BS.coach(x, cy(x, z), z, ry, [0xf2e6c8, 0xd8e4f0, 0xf0d8c8, 0xd8f0d8][stations.length % 4]);
    stations.push({ name: st.name, cart: [x, z + 1.3 * dir], pos: [x + sd * 2.6, z - 0.4 * dir], drop: [x + sd * 2.6, z - 3.2 * dir], face: [x + sd * 12, z] });
  }
  // royal notice board and clerk beside the castle gate
  const royalBoard = [castle.gate[0] + 12, castle.gate[1] + 1.5]; const clerkPos = [castle.gate[0] + 15.5, castle.gate[1] - 0.5];
  BS.board(royalBoard[0], cy(royalBoard[0], royalBoard[1]), royalBoard[1], Math.PI);
  for (const c of BS.colliders) { const gy = relief ? H(c.x, c.z) : 0; if (c.t === 'b') { const o = c.opts || {}; col.addBox(c.x, c.z, c.hx, c.hz, c.a, gy ? { ...o, y0: (o.y0 ?? -5) + gy } : o); } else col.addCircle(c.x, c.z, c.r, null, c.h && gy ? Math.max(0.1, c.h + gy) : c.h || 0); }
  BS.colliders.length = 0; group.add(batchPieces([B.root, BS.root, halls.inner.root])); // (all that stands about, v0.17.1: together, so it takes few draw calls)
  // the market's food stalls: the two that face the avenue as one walks in from the north
  const stallAt = (k, r) => { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; return [MK[0] + Math.cos(a) * r, MK[1] + Math.sin(a) * r]; };
  // ---------------- interactables, NPC spots, chests
  const npcSpots = {
    mira: halls.spots.mira, garrd: halls.spots.garrd, elna: halls.spots.elna,
    inn: halls.spots.inn, priest: { pos: B.lw(chapel.x, chapel.z, chapel.ry, 2.9, 8.4), face: B.lw(chapel.x, chapel.z, chapel.ry, 2.9, 20) }, trainer: { pos: T2(18.4, -15.6), face: T2(27, -24) }, master: { pos: T2(13.2, -19.4), face: T2(4, -14) },
    guardN: { pos: [-4.8, WALL_Z + 7], face: [0, WALL_Z - 40] }, guardN2: { pos: [4.8, WALL_Z + 7], face: [0, WALL_Z - 40] },
    guardE: { pos: [TC[0] + 50 * mx, TC[1] - 4], face: [TC[0] + 80 * mx, TC[1]] }, guardW: { pos: [TC[0] - 50 * mx, TC[1] + 4], face: [TC[0] - 80 * mx, TC[1]] },
    castleL: { pos: [castle.gate[0] - 7, castle.gate[1]], face: [castle.gate[0] - 7, castle.gate[1] - 30] }, castleR: { pos: [castle.gate[0] + 7, castle.gate[1]], face: [castle.gate[0] + 7, castle.gate[1] - 30] },
    clerk: { pos: clerkPos, face: [clerkPos[0], clerkPos[1] - 30] },
    cook: { pos: stallAt(6, 16.4), face: MK }, baker: { pos: stallAt(5, 16.4), face: MK },
    colo: colo.receptionist,
  };
  const interact = [
    { id: 'gate', type: 'gate', pos: tgPos, r: 3.6, label: '天輪門' },
    ...halls.interact,
    ...lab.interact, ...(exit ? [exit.interact] : []),
    { id: 'arena', type: 'arena', pos: arPos, r: 6, label: '訓練場（決闘）' },
    { id: 'royalboard', type: 'royal', pos: royalBoard, r: 2.4, label: '王国の手配書' },
    ...stations.map((st, i) => ({ id: 'coach' + i, type: 'coach', station: i, pos: st.cart, r: 3.6, label: '乗合馬車（' + st.name + '）' })),
  ];
  // wandering townsfolk keep to open areas they can walk between in straight lines
  const wanderSets = [[], [], []];
  for (let i = 0; i < 22; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(6, 14); wanderSets[0].push(T2(Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i < 12; i++) wanderSets[1].push([rng.range(-34, 34), rng.range(WALL_Z + 10, WALL_Z + 36)]);
  for (let i = 0; i < 12; i++) wanderSets[2].push([rng.range(-4.5, 4.5), rng.range(TC[1] + townR + 6, CASTLE[1] - 48)]);
  for (const h of hallAt) { const s = [], [ex, ez] = [Math.sin(h.ry), Math.cos(h.ry)]; for (let i = 0; i < 8; i++) { const a = rng.range(-15, 15), o = rng.range(3, 7); s.push([h.edge[0] + ex * o + ez * a, h.edge[1] + ez * o + ex * a]); } wanderSets.push(s); } // up and down the street before each of the shops
  const wander = wanderSets[0];
  const chestSpots = [];
  for (const zn of zones) { const a = rng.range(0, Math.PI * 2); const [rx, rz] = col.resolve(zn.c[0] + Math.cos(a) * zn.r * 0.7, zn.c[1] + Math.sin(a) * zn.r * 0.7, 1.2); chestSpots.push([rx, rz]); }
  for (const lm of [L.camp, L.ruins, L.bigtree, L.rocks, L.watch, L.hunters, L.stonegate, [L.spring[0], L.spring[1] - springR - 8]]) { const [rx, rz] = col.resolve(lm[0] + 5, lm[1] + 5, 1.2); chestSpots.push([rx, rz]); }
  for (const c of lab.chests) chestSpots.push(c);
  const landmarks = [{ name: '旅人の野営地', pos: L.camp }, { name: '古代の遺跡', pos: L.ruins }, { name: '鏡の湖', pos: L.lake, city: true }, { name: '巨岩群', pos: L.rocks }, { name: '千年樹', pos: L.bigtree }, { name: '環状列石', pos: L.stones }, { name: '翠の泉', pos: L.spring, r: springR + 36 }, { name: '見張り台の跡', pos: L.watch }, { name: '狩人の宿営地', pos: L.hunters }, { name: '古の石門', pos: L.stonegate }];
  const city = { streets, blocks, castle: castleRect, lake: L.lake, lakeR, MK, mkR, TC, townR, foot: halls.foot, halls: hallAt };
  const minimap = drawMap(LAY, MAP, theme, terrain, allPaths, B, S, L, lakeR, city, springR, { H: relief ? H : null, walls: wallLines, lvAt: terr3 ? (x, z) => Math.round(terr3.levelAt(x, z) / terr3.STEP) : null, villages, pillars, exit, colo, lairs, tall, ranch, grove, walkers });
  const mapLabels = [
    // (v0.16) v: a village's name, shown once its ground is on the map; everything else belongs to the kingdom and waits until that is opened
    // (v0.17) in order of importance: a name that would lie over one before it waits until the map is zoomed in; dz: metres further
    // down on the map (whichever way the kingdom is turned); k: the sign of a shop, kept in sight without its name
    { x: 0, z: (MK[1] + CASTLE[1]) / 2 + (LAY.size === 'S' ? 4 : 0), t: country, col: '#ffe7a6', size: LAY.size === 'S' ? 24 : 30, c: true },
    { x: TC[0], z: TC[1], t: floor.town, col: '#ffe7a6', size: 24 },
    ...hallAt.map((h) => ({ x: h.x, z: h.z, t: HALL_NAMES[h.kind][0], k: HALL_NAMES[h.kind][1], col: '#ffe08a', size: 16 })),
    { x: CASTLE[0], z: CASTLE[1], t: '王城', col: '#fff6dc', size: 22 },
    { x: COLC[0], z: COLC[1], t: 'コロシアム', col: '#fff6dc', size: 20 },
    { x: 0, z: WALL_Z + 10, t: '正門', col: '#fff6dc', size: 18 },
    { x: MK[0], z: MK[1], t: '中央市場', col: '#fff6dc', size: 18 },
    ...stations.map((st) => ({ x: st.cart[0], z: st.cart[1], dz: 9, t: '乗合馬車', col: '#ffd9a0', size: 14 })),
    { x: royalBoard[0] + 4, z: royalBoard[1], dz: -9, t: '王国の手配書', col: '#ffd9a0', size: 14 },
    ...villages.map((v) => ({ x: v.c[0], z: v.c[1], dz: -v.r - 10, t: v.name, col: '#ffe7a6', size: 22, v: v.c })),
  ];
  // the quarters by the map's north, whichever way the kingdom is turned
  const quarter = (x, z) => { const [u, v] = LAY.toMap(x, z - (R + WALL_Z) / 2); return Math.hypot(u, v) < R * 0.36 ? '中央街区' : Math.abs(u) > Math.abs(v) ? (u < 0 ? '西街区' : '東街区') : v < 0 ? '北街区' : '南街区'; };
  const isTown = (x, z) => (z > WALL_Z + 1 && x * x + z * z < R * R) || !!villageAt(x, z, 4); // the villages are safe too (v3.0)
  // rooms of the walk-in buildings: lookup, a doorway waypoint for anyone walking in or out, and clamping into a room
  const toLocal = (r, x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * r.c - dz * r.s, dx * r.s + dz * r.c]; };
  const roomAt = (x, z, pad = 0) => { for (const r of halls.rooms) { const [lx, lz] = toLocal(r, x, z); if (Math.abs(lx) < r.hw + pad && Math.abs(lz) < r.hd + pad) return r; } return null; };
  // storeys (v2.10.1): the inn and the guild (v2.11) have an upper floor over a staircase; an actor's ground is the highest floor it can step onto
  const toWorld = (r, lx, lz) => [r.x + lx * r.c + lz * r.s, r.z - lx * r.s + lz * r.c];
  const layered = halls.rooms.filter((r) => r.levels);
  const upstairs = (r, y) => !!r.levels && y > r.levels.up - 0.8;
  const heightAt = (x, z, y) => {
    const lh = lab.heightAt(x, z, y); if (lh !== null) return lh; // the labyrinth tower (v3.0)
    if (exit) { const eh = exit.heightAt(x, z, y); if (eh !== null) return eh; }
    const ch = colo.heightAt(x, z); if (ch !== null) return ch; // the colosseum's sand, passages and tiers
    const b = H(x, z); if (y === undefined) return b;
    for (const r of layered) {
      const [lx, lz] = toLocal(r, x, z); if (Math.abs(lx) > r.hw || Math.abs(lz) > r.hd) continue;
      const L = r.levels, lim = y + STEP_UP; let h = b;
      const rh = L.rampH(lx, lz); if (rh !== null && rh <= lim && rh > h) h = rh;
      if (L.up <= lim && !L.inHole(lx, lz)) h = Math.max(h, L.up);
      return h;
    }
    return b;
  };
  // How far the floor that is drawn (paving, sand, boards) lies above the height people walk at. Actors and their shadows are
  // drawn that much higher, so feet stand on the stones and not in them; movement and collisions keep using heightAt.
  const pavedStreets = streets.map((s) => { const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) || 1; return { cx: (s.x0 + s.x1) / 2, cz: (s.z0 + s.z1) / 2, ux: (s.x1 - s.x0) / len, uz: (s.z1 - s.z0) / len, hl: (len + (s.w > 8 ? 0 : 8)) / 2, hw: s.w / 2, y: s.y }; });
  const villagePave = villages.map((v) => ({ x: v.c[0], z: v.c[1], y: H(v.c[0], v.c[1]) + 0.08 }));
  const paveAt = (x, z, y = 0) => {
    for (const r of halls.rooms) { // the walk-in buildings with their doorsteps
      const [lx, lz] = toLocal(r, x, z); if (Math.abs(lx) > r.w / 2 || lz < -r.d / 2 || lz > r.d / 2 + 0.95) continue;
      if (lz > r.d / 2 && Math.abs(lx - r.dx) > r.dw / 2 + 0.4) break;
      return y < 0.5 ? Math.max(0, 0.1 - y) : r.levels && Math.abs(y - r.levels.up) < 0.05 ? 0.03 : 0; // (the flight of stairs is drawn where it is walked)
    }
    for (const v of villagePave) if (Math.hypot(x - v.x, z - v.z) < 9.5) return clamp(v.y - y, 0, 0.1);
    if (countryEdge(x, z) > 0) return 0;
    const cp = colo.paveAt(x, z); if (cp !== null) return y < colo.y + 0.3 ? cp : 0;
    const b = H(x, z); if (Math.abs(y - b) > 0.05) return 0; // on something that stands on the ground
    let t = 0;
    if (Math.hypot(x - TC[0], z - TC[1]) < 16) t = 0.08 - b; else if (Math.hypot(x - MK[0], z - MK[1]) < mkR) t = 0.08 - b; else if (Math.abs(x) < GRID - 5 && Math.abs(z - WALL_Z - 22) < 17) t = 0.03 - b;
    if (t < 0.06 && !(terr3 && terr3.onStairs(x, z))) for (const s of pavedStreets) { const dx = x - s.cx, dz = z - s.cz; if (s.y > t && Math.abs(dx * s.ux + dz * s.uz) < s.hl && Math.abs(dx * s.uz - dz * s.ux) < s.hw) t = s.y; }
    return clamp(t, 0, 0.1);
  };
  const zoneOf = (L, lx, lz) => L.zones.findIndex((Z) => lx > Z.r[0] && lx < Z.r[1] && lz > Z.r[2] && lz < Z.r[3]);
  const nearL = (lx, lz, p, d) => Math.hypot(lx - p[0], lz - p[1]) < d;
  // upstairs: from one room to another through their doorways (null = straight there)
  const upRoute = (L, lx, lz, tlx, tlz) => {
    const zb = zoneOf(L, tlx, tlz);
    for (let i = 0; i < L.zones.length; i++) { // standing in a doorway: carry on through it (in, or out to the corridor)
      const Z = L.zones[i], z0 = Math.min(Z.inP[1], Z.outP[1]), z1 = Math.max(Z.inP[1], Z.outP[1]);
      if (Math.abs(lx - Z.inP[0]) > 0.6 || lz < z0 || lz > z1) continue;
      if (zb === i) return nearL(lx, lz, Z.inP, 0.45) ? null : Z.inP;
      if (!nearL(lx, lz, Z.outP, 0.45)) return Z.outP;
      break;
    }
    const za = zoneOf(L, lx, lz); if (za === zb) return null;
    if (za >= 0) { const Z = L.zones[za]; return nearL(lx, lz, Z.inP, 0.7) ? Z.outP : Z.inP; }
    const Z = L.zones[zb]; return nearL(lx, lz, Z.outP, 0.7) ? Z.inP : Z.outP;
  };
  // the next point on the way up or down the staircase
  const stairStep = (L, lx, lz, y, goUp) => {
    const inCol = L.inCol(lx, lz);
    if (goUp) return inCol ? L.landing : nearL(lx, lz, L.foot, 0.7) ? L.colBot : L.foot;
    if (inCol) return lz > L.zBot - 0.55 || nearL(lx, lz, L.colBot, 0.5) ? L.foot : L.colBot;
    if (y > L.up - 0.8) { const w = upRoute(L, lx, lz, ...L.landing); if (w) return w; return nearL(lx, lz, L.landing, 0.7) ? L.colTop : L.landing; }
    return L.foot;
  };
  const routeVia = (x, z, tx, tz, y = 0, ty = y) => {
    const lr = lab.route(x, z, tx, tz, y, ty); if (lr) return lr; // through the labyrinth's maze
    const a = roomAt(x, z, 0.3), b = roomAt(tx, tz, 0.3);
    if (a && a.levels) { // inside a storeyed hall: change floors first, then through the upstairs doorways
      const L = a.levels, [lx, lz] = toLocal(a, x, z), upA = upstairs(a, y), upB = b === a && upstairs(a, ty);
      const onStairs = L.rampH(lx, lz) !== null && y > 0.45 && y < L.up - 0.15;
      if (upA !== upB || onStairs) return toWorld(a, ...stairStep(L, lx, lz, y, upB));
      if (upA) { const w = upRoute(L, lx, lz, ...toLocal(a, tx, tz)); return w ? toWorld(a, ...w) : [tx, tz]; }
    }
    if (a === b) return [tx, tz];
    const r = a || b, [lx, lz] = toLocal(r, x, z);
    const inDoor = Math.abs(lx - r.dx) < r.dw / 2 - 0.3 && lz > r.hd - 1.6 && lz < r.d / 2 + 1.8;
    if (a === r) return inDoor || Math.hypot(x - r.doorIn[0], z - r.doorIn[1]) < 1.3 ? r.doorOut : r.doorIn;
    return inDoor || Math.hypot(x - r.doorOut[0], z - r.doorOut[1]) < 1.3 ? r.doorIn : r.doorOut;
  };
  // keep a point inside a room (upstairs: inside the same guest room / corridor as `ref`, never over the stairwell)
  const clampIn = (r, x, z, m = 0.6, y = 0, ref = null) => {
    const [lx, lz] = toLocal(r, x, z); let box = [-r.hw, r.hw, -r.hd, r.hd];
    if (upstairs(r, y)) { const L = r.levels, [rx, rz] = ref ? toLocal(r, ref[0], ref[1]) : [lx, lz], zi = zoneOf(L, rx, rz); box = zi >= 0 ? L.zones[zi].r : L.hall.find((h) => rx >= h[0] && rx <= h[1] && rz >= h[2] && rz <= h[3]) || L.hall[0]; }
    let cx = Math.max(box[0] + m, Math.min(box[1] - m, lx)), cz = Math.max(box[2] + m, Math.min(box[3] - m, lz));
    if (upstairs(r, y) && r.levels.inHole(cx, cz)) cx = r.levels.offHole(m);
    return toWorld(r, cx, cz);
  };
  // small parts and outlines of everything built above are only shown near the player (batch.js)
  group.updateMatrixWorld(true); const bx = new THREE.Box3();
  group.traverse((o) => { for (const c of o.userData.lod || []) { bx.min.set(c.x0, 0, c.z0); bx.max.set(c.x1, 0, c.z1); bx.applyMatrix4(o.matrixWorld); lod.push({ ...c, x0: bx.min.x, x1: bx.max.x, z0: bx.min.z, z1: bx.max.z }); } });
  return {
    kind: 'field', floor, theme, group, terrain, col, cover, nearTrees: S.near, heightAt, paveAt, lair, lairs, tall, ranch, grove, walkers, shafts, spawn: T2(0, -9), spawnFace: Math.PI, townCenter: TC, townR, entrance, tower, path: roads.reduce((a, b) => (b.length > a.length ? b : a)), lay: LAY, shops: hallAt.map((h) => ({ ...h, name: HALL_NAMES[h.kind][0], where: quarter(h.x, h.z) })), zones, npcSpots, interact, wander, wanderSets: wanderSets.map((s) => s.map(([x, z]) => col.resolve(...col.resolve(x, z, 0.6), 0.6))), // (nobody heads for a spot inside a lamp or a cart)
    chestSpots, landmarks,
    minimap, anims: [...B.anims, ...BC.anims, ...halls.inner.anims, ...lab.anims], flames: [...halls.flames, ...lab.flames], rooms: halls.rooms, patrons: halls.patrons, inLight, roomAt, route: routeVia, mazeRoute: lab.route, clampIn, sea, fogKey: 'v17r' + floor.id, fogWorld: MAP.w, fogOrigin: [MAP.ox, MAP.oz], fogN: 320, beaconSpots: lamps,
    countryName: country, wallZ: WALL_Z, gate: GATE, stations, lod, towerGroup, towerY, mapLabels, lab, exit, exitAt, pillars, ceilY, chestNS: 'v3', relief: !!relief, terraces: terr3 ? { STEP: terr3.STEP, Lc: terr3.Lc, Lk: terr3.Lk, notches: terr3.notches.length, stairs: terr3.stairs.length, walls: wallLines.length, plan: terr3 } : null,
    villages, villageAt, colo, isTown, onIsland: (x, z) => islandEdge(x, z) < 0, islandCenter: MID, islandR: ISLAND_R, countryEdge,
    // keep monsters out of the country (they stop at the outer wall)
    townClamp: (x, z, pad = 3) => {
      const v = villageAt(x, z, 8 + pad); if (v) { const dx = x - v.c[0], dz = z - v.c[1], d = Math.hypot(dx, dz) || 1, rr = v.r + 8 + pad; return [v.c[0] + dx / d * rr, v.c[1] + dz / d * rr]; }
      const r = Math.hypot(x, z); if (r >= WALL_R + pad || z <= WALL_Z - pad) return null;
      const dN = z - (WALL_Z - pad), dR = WALL_R + pad - r; // out through the straight wall or out through the curved wall
      return dN <= dR || r < 1e-3 ? [x, WALL_Z - pad] : [x / r * (WALL_R + pad), z / r * (WALL_R + pad)];
    },
    revealCountry: (fog) => fog.revealWhere((x, z) => countryEdge(x, z) < 12),
    areaName(x, z, y = 0) {
      const rm = roomAt(x, z); if (rm) return `${floor.town}　${rm.name}${upstairs(rm, y) ? '　2階' : ''}`;
      if (Math.hypot(x - TC[0], z - TC[1]) < townR + 2) return floor.town;
      if (countryEdge(x, z) < 1) {
        if (inCastle(x, z)) return `${country}　王城`;
        if (Math.hypot(x - MK[0], z - MK[1]) < mkR + 10) return `${country}　中央市場`;
        if (inColo(x, z, 6)) return `${country}　コロシアム`;
        if (Math.hypot(x - L.lake[0], z - L.lake[1]) < lakeR + 25) return `${country}　鏡の湖公園`;
        if (z < TC[1] - townR + 4 && Math.abs(x) < GRID + 4) return `${country}　正門広場`;
        return `${country}　${quarter(x, z)}`;
      }
      const ln = lab.areaName(x, z, y); if (ln) return ln;
      const vl = villageAt(x, z, 10); if (vl) return vl.name;
      if (Math.hypot(x - tower[0], z - tower[1]) < LAB_R + 22) return '迷宮楼';
      if (exitAt && Math.hypot(x - exitAt[0], z - exitAt[1]) < 30) return '迷宮楼の出口';
      for (const q of lairs) if (q.inside(x, z, 3)) return q.name; // v0.5.3: the area boss's own ground
      if (!lair) for (const zn of zones) if (floor.zones[zn.def] && floor.zones[zn.def].areaBoss && Math.hypot(x - zn.c[0], z - zn.c[1]) < zn.r + 12) return floor.zones[zn.def].name; // v4.2: an area boss's lair
      for (const lm of landmarks) if (Math.hypot(x - lm.pos[0], z - lm.pos[1]) < (lm.r || 40)) return lm.name;
      let best = null, bd = 1e9; for (const zn of zones) { const d = Math.hypot(x - zn.c[0], z - zn.c[1]) - zn.r; if (d < bd) { bd = d; best = floor.zones[zn.def] ? floor.zones[zn.def].name : null; } }
      return bd < 25 && best ? best : floor.fieldName || floor.title; // v4.2: a floor may name its wild (floor 50: 氷結の雪原)
    },
  };
}

function drawMap(LAY, MAP, theme, terrain, paths, B, S, L, lakeR, city, springR, ex = {}) {
  const N = 2048, W = MAP.w; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const t = (v) => (v - MAP.ox + W / 2) / W * N, tz = (v) => (v - MAP.oz + W / 2) / W * N; const u = (m) => m / W * N;
  const { wallR: WALL_R, wallZ: WALL_Z, islandEdge } = LAY, isle = (px) => { g.beginPath(); g.arc(N / 2, N / 2, u(ISLAND_R) + px, 0, 7); };
  g.fillStyle = theme.cliff; isle(3); g.fill();
  g.fillStyle = theme.ground[0]; isle(-1); g.fill();
  // country ground
  g.save(); g.beginPath(); g.arc(t(0), tz(0), u(WALL_R), 0, 7); g.clip();
  g.fillStyle = 'rgba(214,204,186,0.55)'; g.fillRect(0, tz(WALL_Z), N, N);
  g.restore();
  if (ex.H) { // v2.8: hill shading and contour lines (every 8 m)
    const M = 400, sc = document.createElement('canvas'); sc.width = sc.height = M; const sg = sc.getContext('2d'); const img = sg.createImageData(M, M); const D = img.data;
    const wx = (i) => MAP.ox - W / 2 + (i + 0.5) / M * W, wz = (j) => MAP.oz - W / 2 + (j + 0.5) / M * W; const hs = new Float32Array(M * M);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = wx(i), z = wz(j); hs[j * M + i] = islandEdge(x, z) < 0 ? ex.H(x, z) : NaN; }
    const px = W / M;
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const k = j * M + i, h = hs[k]; if (Number.isNaN(h)) continue;
      const hl = hs[k - 1], hr = hs[k + 1], hu = hs[k - M], hd = hs[k + M]; if ([hl, hr, hu, hd].some(Number.isNaN)) continue;
      const dx = (hr - hl) / (2 * px), dz = (hd - hu) / (2 * px); const nl = Math.hypot(dx, 1, dz), [du, dv] = LAY.toMap(dx, dz), sh = ((du + dv) * 0.7 + 1) / nl - 1; // light from the map's north-west
      let r = 0, gg = 0, b = 0, a = 0;
      if (sh < 0) { a = Math.min(0.55, -sh * 1.6); } else { r = gg = b = 255; a = Math.min(0.3, sh * 1.2); }
      if (Math.floor(h / 8) !== Math.floor(hl / 8) || Math.floor(h / 8) !== Math.floor(hu / 8)) { r = 70; gg = 55; b = 40; a = Math.max(a, 0.28); }
      D[k * 4] = r; D[k * 4 + 1] = gg; D[k * 4 + 2] = b; D[k * 4 + 3] = a * 255;
    }
    sg.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(sc, 0, 0, N, N);
  }
  g.strokeStyle = theme.path; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 7;
  for (const p of paths) { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(t(q[0]), tz(q[1])) : g.moveTo(t(q[0]), tz(q[1])))); g.stroke(); }
  // parks, blocks, streets
  for (const b of city.blocks) {
    if (b.type === 'park' || b.type === 'lakepark') { g.fillStyle = 'rgba(120,180,100,0.55)'; g.fillRect(t(b.bx0), tz(b.bz0), u(b.bx1 - b.bx0), u(b.bz1 - b.bz0)); }
    else if (b.built) { g.fillStyle = '#9a7f72'; g.fillRect(t(b.bx0), tz(b.bz0), u(b.bx1 - b.bx0), u(b.bz1 - b.bz0)); g.fillStyle = 'rgba(214,204,186,0.9)'; g.fillRect(t(b.bx0 + 10), tz(b.bz0 + 10), Math.max(0, u(b.bx1 - b.bx0 - 20)), Math.max(0, u(b.bz1 - b.bz0 - 20))); }
  }
  if (ex.lvAt) for (const b of city.blocks) { // terraces: higher blocks lighter, lower blocks darker
    const v = ex.lvAt((b.bx0 + b.bx1) / 2, (b.bz0 + b.bz1) / 2); if (!v) continue;
    g.fillStyle = v > 0 ? `rgba(255,248,230,${Math.min(0.5, 0.17 * v)})` : `rgba(50,35,25,${Math.min(0.5, 0.22 * -v)})`; g.fillRect(t(b.bx0), tz(b.bz0), u(b.bx1 - b.bx0), u(b.bz1 - b.bz0));
  }
  g.strokeStyle = '#efe6d2'; g.lineCap = 'butt';
  for (const s of city.streets) { g.lineWidth = Math.max(3, u(s.w)); g.beginPath(); g.moveTo(t(s.x0), tz(s.z0)); g.lineTo(t(s.x1), tz(s.z1)); g.stroke(); }
  g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(t(city.MK[0]), tz(city.MK[1]), u(city.mkR), 0, 7); g.fill();
  if (ex.walls && ex.walls.length) { g.strokeStyle = '#4a3a32'; g.lineWidth = 4; g.lineCap = 'round'; for (const [x0, z0, x1, z1] of ex.walls) { g.beginPath(); g.moveTo(t(x0), tz(z0)); g.lineTo(t(x1), tz(z1)); g.stroke(); } g.lineCap = 'butt'; }
  g.fillStyle = '#6ec3e8'; g.beginPath(); g.arc(t(L.lake[0]), tz(L.lake[1]), u(lakeR), 0, 7); g.fill(); g.beginPath(); g.arc(t(L.spring[0]), tz(L.spring[1]), u(springR), 0, 7); g.fill();
  g.fillStyle = 'rgba(40,70,40,0.38)'; for (const tr of S.trees) { g.beginPath(); g.arc(t(tr.x), tz(tr.z), u(2.8 * tr.s), 0, 7); g.fill(); }
  g.fillStyle = 'rgba(90,80,80,0.5)'; for (const r of S.rocks) { g.beginPath(); g.arc(t(r.x), tz(r.z), u(1.4 * r.s), 0, 7); g.fill(); }
  // old town
  g.fillStyle = theme.stone; g.beginPath(); g.arc(t(city.TC[0]), tz(city.TC[1]), u(city.townR), 0, 7); g.fill(); g.strokeStyle = '#5a5060'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#7a6a60';
  for (const c2 of [...B.colliders, ...(city.foot || [])]) if ((c2.t === 'b' || !c2.t) && Math.hypot(c2.x - city.TC[0], c2.z - city.TC[1]) < city.townR - 2) { g.save(); g.translate(t(c2.x), tz(c2.z)); g.rotate(c2.a); g.fillRect(-u(c2.hx), -u(c2.hz), u(c2.hx * 2), u(c2.hz * 2)); g.restore(); }
  // the shops, the guild, the chapel (v0.17): a roof of a colour of its own, bordered in gold
  for (const h of city.halls || []) { g.save(); g.translate(t(h.x), tz(h.z)); g.rotate(-h.ry); g.fillStyle = h.kind === 'chapel' ? '#4a5a8a' : '#c0503a'; g.strokeStyle = '#ffe08a'; g.lineWidth = 2; g.fillRect(-u(h.w / 2), -u(h.d / 2), u(h.w), u(h.d)); g.strokeRect(-u(h.w / 2), -u(h.d / 2), u(h.w), u(h.d)); g.restore(); }
  // villages (v3.0): the ground, the houses; the castle's pillars; the exit from the floor below
  for (const v of ex.villages || []) {
    g.fillStyle = 'rgba(214,204,186,0.7)'; g.beginPath(); g.arc(t(v.c[0]), tz(v.c[1]), u(v.r + 3), 0, 7); g.fill(); g.strokeStyle = '#8a6a4a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#9a7f72'; for (const [hx, hz, ry] of v.houses || []) { g.save(); g.translate(t(hx), tz(hz)); g.rotate(-ry); g.fillRect(-u(3.6), -u(3.1), u(7.2), u(6.2)); g.restore(); }
  }
  if (ex.colo) { // the colosseum: the seats as a ring, the sand inside
    const k = ex.colo; g.save(); g.translate(t(k.x), tz(k.z));
    g.fillStyle = '#b8aa96'; g.beginPath(); g.ellipse(0, 0, u(k.extent[0]), u(k.extent[1]), 0, 0, 7); g.fill(); g.strokeStyle = '#5a4a40'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#e2cd9e'; g.beginPath(); g.ellipse(0, 0, u(k.A), u(k.B), 0, 0, 7); g.fill(); g.lineWidth = 2; g.stroke(); g.restore();
  }
  for (const p of ex.pillars || []) { g.fillStyle = '#5a5262'; g.beginPath(); g.arc(t(p.x), tz(p.z), u(p.r * 1.45), 0, 7); g.fill(); g.strokeStyle = '#2a2230'; g.lineWidth = 3; g.stroke(); }
  if (ex.tall) ex.tall.draw(g, t, tz, u);
  if (ex.ranch) ex.ranch.draw(g, t, tz, u);
  if (ex.grove) { ex.grove.draw(g, t, tz, u); ex.walkers.draw(g, t, tz, u); }
  for (const q of ex.lairs || []) q.draw(g, t, tz, u, theme);
  if (ex.exit) { g.fillStyle = '#e8ecf4'; g.beginPath(); g.arc(t(ex.exit.x), tz(ex.exit.z), u(15), 0, 7); g.fill(); g.strokeStyle = '#7fb6ff'; g.lineWidth = 3; g.stroke(); }
  // castle
  const kz = LAY.castle[1]; g.fillStyle = '#b8b0c4'; g.fillRect(t(-46), tz(kz - 36), u(92), u(72)); g.strokeStyle = '#5a5060'; g.lineWidth = 4; g.strokeRect(t(-46), tz(kz - 36), u(92), u(72)); g.fillStyle = '#8a7f96'; g.fillRect(t(-20), tz(kz - 5), u(40), u(26));
  // outer wall + gate
  const wa = Math.asin(WALL_Z / WALL_R), wl = WALL_R * Math.cos(wa);
  g.strokeStyle = '#4a4050'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(t(-7), tz(WALL_Z)); g.lineTo(t(-wl), tz(WALL_Z)); g.arc(t(0), tz(0), u(WALL_R), Math.PI - wa, wa, true); g.lineTo(t(7), tz(WALL_Z)); g.stroke();
  return { canvas: c, world: W, ox: MAP.ox, oz: MAP.oz };
}
