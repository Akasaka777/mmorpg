// One floor's outdoor area: a large floating island to explore. The labyrinth tower leading to the next floor
// is hidden somewhere far from town; the map starts covered in fog and is revealed by exploring.
import * as THREE from 'three';
import { RNG, smoothstep, clamp } from '../core/util.js';
import { THEMES } from '../data/themes.js';
import { Terrain, islandUnderside, Scatter, distToPath } from './nature.js';
import { Builder } from './buildings.js';
import { CollisionWorld } from './collision.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

export const ISLAND_R = 400;
const WORLD = 860;

export function buildField(floor, quality = 'high') {
  const theme = THEMES[floor.theme];
  const rng = new RNG(floor.seed);
  const mx = floor.mirror ? -1 : 1;
  const P = (x, z) => [x * mx, z];
  const TC = P(0, 300), townR = 46;
  // ---------------- landmarks & hidden tower
  const hub = P(0, 175);
  const L = { camp: P(-235, 120), ruins: P(235, 80), lake: P(-40, -20), rocks: P(170, -190), bigtree: P(-210, -200), stones: P(60, 40) };
  const ta = rng.range(-2.55, -0.6), tr = rng.range(250, 320);
  const tower = [Math.cos(ta) * tr * mx, Math.sin(ta) * tr];
  const lakeR = 34;
  const roads = [
    [P(0, 254), hub],
    [hub, P(-110, 150), L.camp], [hub, P(110, 135), L.ruins], [hub, P(-10, 90), P(-30, 30)],
    [P(-46 * 1, 300), P(-120, 260), L.camp].map((q, i) => (i === 0 ? [TC[0] - townR * mx, TC[1]] : q)),
    [P(46, 300), P(120, 250), L.ruins].map((q, i) => (i === 0 ? [TC[0] + townR * mx, TC[1]] : q)),
  ];
  const trails = [[L.camp, P(-250, 0), L.bigtree], [L.ruins, P(240, -60), L.rocks], [P(-30, 30), L.stones]];
  const allPaths = [...roads, ...trails];
  // ---------------- zones: difficulty grows with distance from town
  const zones = [];
  const tryZone = (c, r, def) => { zones.push({ c, r, def }); };
  for (let i = 0; i < 60 && zones.length < 10; i++) {
    const a = rng.range(0, Math.PI * 2), rr = rng.range(70, ISLAND_R - 55); const c = [Math.cos(a) * rr, Math.sin(a) * rr];
    if (Math.hypot(c[0] - TC[0], c[1] - TC[1]) < townR + 55) continue;
    if (Math.hypot(c[0] - tower[0], c[1] - tower[1]) < 70) continue;
    if (Math.hypot(c[0] - L.lake[0], c[1] - L.lake[1]) < lakeR + 25) continue;
    if (zones.some((z) => Math.hypot(z.c[0] - c[0], z.c[1] - c[1]) < 95)) continue;
    const d = Math.hypot(c[0] - TC[0], c[1] - TC[1]); const def = clamp(Math.floor((d - 90) / 150), 0, 3);
    tryZone(c, rng.range(30, 40), def);
  }
  tryZone(P(-25, 225), 30, 0); // starter meadow just outside the north gate
  tryZone([tower[0] + Math.cos(ta + 2.5) * 45, tower[1] + Math.sin(ta + 2.5) * 45], 36, 3);
  const eliteAt = Math.hypot(L.ruins[0] - TC[0], L.ruins[1] - TC[1]) > Math.hypot(L.rocks[0] - TC[0], L.rocks[1] - TC[1]) ? L.ruins : L.rocks;
  tryZone([eliteAt[0], eliteAt[1] - 10], 32, 4);
  // ---------------- terrain
  const flatten = [{ x: TC[0], z: TC[1], r: townR + 6, h: 0, soft: 18 }, { x: tower[0], z: tower[1], r: 34, h: 0, soft: 18 }, { x: L.lake[0], z: L.lake[1], r: lakeR - 6, h: -3.6, soft: 14 }, { x: L.camp[0], z: L.camp[1], r: 18, h: 0.4, soft: 12 }, { x: L.ruins[0], z: L.ruins[1], r: 26, h: 0.2, soft: 12 }];
  const terrain = new Terrain({ size: WORLD, res: quality === 'low' ? 4 : 3.2, radius: ISLAND_R, seed: floor.seed, amp: floor.theme === 'canyon' ? 8 : floor.theme === 'snow' ? 6.5 : 5, theme, flatten, paths: allPaths, pathW: 3.2, paint: [] });
  const H = (x, z) => terrain.heightAt(x, z);
  const group = new THREE.Group(); group.name = 'field';
  group.add(terrain.mesh);
  group.add(islandUnderside(ISLAND_R, theme, floor.seed));
  const col = new CollisionWorld(); col.bounds = { type: 'circle', x: 0, z: 0, r: ISLAND_R - 4 };
  const B = new Builder(theme, rng);
  // lake
  const wt = T.waterTex().clone(); wt.needsUpdate = true; wt.repeat.set(8, 8);
  const water = new THREE.Mesh(new THREE.CircleGeometry(lakeR + 2, 48), new THREE.MeshToonMaterial({ map: wt, color: floor.theme === 'volcano' ? 0xff7a3a : floor.theme === 'snow' ? 0xcfeaff : 0xffffff, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(L.lake[0], -1.3, L.lake[1]); group.add(water);
  col.addCircle(L.lake[0], L.lake[1], lakeR - 4);
  // ---------------- town
  const cobT = (rep) => { const t = T.cobble(theme.stone).clone(); t.needsUpdate = true; t.repeat.set(rep, rep); return t; };
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(16, 48), toonMat({ map: cobT(6), noCache: true })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(TC[0], 0.04, TC[1]); plaza.receiveShadow = true; group.add(plaza);
  const streetM = toonMat({ map: (() => { const t = T.cobble(theme.stone).clone(); t.needsUpdate = true; t.repeat.set(2, 10); return t; })(), noCache: true });
  for (const [dx, dz, ang] of [[0, -31, 0], [31, 0, Math.PI / 2], [-31, 0, Math.PI / 2]]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(6, 32), streetM); st.rotation.set(-Math.PI / 2, 0, ang); st.position.set(TC[0] + dx * mx, 0.03, TC[1] + dz); st.receiveShadow = true; group.add(st); }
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
  const houses = [[-36, 6, 1.57], [36, 8, -1.57], [-30, 20, 2.0], [30, 22, -2.0], [-10, 33, 3.14], [10, 34, 3.14], [-24, 33, 2.6], [24, 34, -2.6], [-38, -10, 1.3], [38, -10, -1.3], [-12, -38, 0.2], [14, -38, -0.2], [-35, -26, 0.9], [37, 22, -1.9]];
  for (const [dx, dz, a] of houses) { const p = T2(dx, dz); B.house(p[0], 0, p[1], ang(a), { w: rng.range(6, 7.5), d: rng.range(5.5, 6.5), floors: rng.chance(0.45) ? 2 : 1 }); }
  B.wallRing(TC[0], TC[1], townR, [[-Math.PI / 2, 0.12], [0, 0.11], [Math.PI, 0.11]], 0, H);
  for (const [dx, dz] of [[-4, -16], [4, -16], [-4, -28], [4, -28], [-10, 6], [10, 6], [16, -4], [-16, -4], [18, 4], [-18, 4], [0, 22]]) { const p = T2(dx, dz); B.lamp(p[0], 0, p[1]); }
  for (const [dx, dz] of [[-11, -9], [13, 9], [17, 2], [-26, 12], [26, 14]]) { const p = T2(dx, dz); B.barrel(p[0], 0, p[1]); }
  for (const [dx, dz, a] of [[19, 3, 0.3], [-20, 9, 0.2], [20, 5.4, 0.8], [-27, 14, 0.5]]) { const p = T2(dx, dz); B.crate(p[0], 0, p[1], a); }
  const boardPos = T2(-12, -8); B.board(boardPos[0], 0, boardPos[1], ang(Math.PI / 2));
  for (const [dx, dz, a] of [[7, -6, 2.2], [-7, 6, -1.0], [9, 9, 0.6]]) { const p = T2(dx, dz); B.bench(p[0], 0, p[1], a); }
  { const p = T2(-26, -6); B.well(p[0], 0, p[1]); }
  // ---------------- landmarks outside
  B.spire(tower[0], 0, tower[1], Math.atan2(TC[1] - tower[1], TC[0] - tower[0]), { r: 13, h: 95, rings: 5 });
  const eAng = Math.atan2(TC[1] - tower[1], TC[0] - tower[0]);
  const entrance = [tower[0] + Math.cos(eAng) * 17, tower[1] + Math.sin(eAng) * 17];
  for (let i = 0; i < 4; i++) { const a = rng.range(0, Math.PI * 2); B.tent(L.camp[0] + Math.cos(a) * 8, H(L.camp[0], L.camp[1]), L.camp[1] + Math.sin(a) * 8, a, [0xc8a070, 0x9a7a5a, 0xb08a60][i % 3]); }
  B.campfire(L.camp[0], H(L.camp[0], L.camp[1]), L.camp[1]);
  for (let i = 0; i < 4; i++) B.crate(L.camp[0] + rng.range(-12, 12), H(L.camp[0], L.camp[1]), L.camp[1] + rng.range(-12, 12), rng.range(0, 3));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; const x = L.ruins[0] + Math.cos(a) * 14, z = L.ruins[1] + Math.sin(a) * 14; B.arch(x, H(x, z), z, a); }
  for (let i = 0; i < 10; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(6, 22); const x = L.ruins[0] + Math.cos(a) * r, z = L.ruins[1] + Math.sin(a) * r; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 6)); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const x = L.stones[0] + Math.cos(a) * 9, z = L.stones[1] + Math.sin(a) * 9; B.pillarRuin(x, H(x, z), z, rng.range(2.5, 4), 1.3); }
  for (let i = 0; i < 18; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); if (Math.hypot(x, z) > ISLAND_R - 20 || Math.hypot(x - TC[0], z - TC[1]) < 70 || distToPath(roads.flat().length ? roads[0] : [[0, 0]], x, z) < 6) continue; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 5)); }
  const statics = B.batch(); group.add(statics);
  for (const c of B.colliders) { if (c.t === 'b') col.addBox(c.x, c.z, c.hx, c.hz, c.a, c.opts || {}); else col.addCircle(c.x, c.z, c.r, null, c.h || 0); }
  // ---------------- vegetation
  const S = new Scatter(group, theme); const nz = terrain.noise;
  const near = (p, x, z, r) => Math.hypot(x - p[0], z - p[1]) < r;
  const okSpot = (x, z, pad = 0) => {
    const r = Math.hypot(x, z); if (r > ISLAND_R - 8) return false;
    if (near(TC, x, z, townR + 6 + pad) || near(tower, x, z, 36 + pad) || near(L.lake, x, z, lakeR + 4 + pad) || near(L.camp, x, z, 18) || near(L.ruins, x, z, 24) || near(L.stones, x, z, 13)) return false;
    for (const p of allPaths) if (distToPath(p, x, z) < 6 + pad) return false;
    if (near(entrance, x, z, 22)) return false;
    return true;
  };
  const maxTrees = quality === 'low' ? 380 : quality === 'mid' ? 560 : 720;
  let trees = 0;
  for (let i = 0; i < 9000 && trees < maxTrees; i++) {
    const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); if (!okSpot(x, z, 2)) continue;
    const dens = nz.fbm(x * 0.012 + 30, z * 0.012, 3); const inZone = zones.some((zn) => near(zn.c, x, z, zn.r * 0.7));
    if (dens < (inZone ? 0.22 : -0.02)) continue;
    const s = rng.range(0.85, 1.4); S.tree(x, H(x, z), z, s, rng.range(0, 6.28)); col.addCircle(x, z, 0.55 * s); trees++;
  }
  // giant landmark tree
  S.tree(L.bigtree[0], H(L.bigtree[0], L.bigtree[1]), L.bigtree[1], 4.2, 0.4); col.addCircle(L.bigtree[0], L.bigtree[1], 2.4);
  for (let i = 0; i < 30; i++) { const a = rng.range(0, Math.PI * 2); if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.4) continue; const r = townR + rng.range(6, 16); const x = TC[0] + Math.cos(a) * r, z = TC[1] + Math.sin(a) * r; if (Math.hypot(x, z) > ISLAND_R - 8) continue; let onRoad = false; for (const p of allPaths) if (distToPath(p, x, z) < 6) onRoad = true; if (onRoad) continue; const s = rng.range(0.9, 1.3); S.tree(x, H(x, z), z, s, rng.range(0, 6)); col.addCircle(x, z, 0.55 * s); }
  for (let i = 0; i < 300; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); if (!okSpot(x, z, 0)) continue; const big = near(L.rocks, x, z, 45); const s = big ? rng.range(2.5, 5.5) : rng.range(0.6, 2.2); S.rock(x, H(x, z), z, s, rng.range(0, 6), i); col.addCircle(x, z, 0.8 * s); }
  for (let i = 0; i < 14; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(0, 30); const x = L.rocks[0] + Math.cos(a) * r, z = L.rocks[1] + Math.sin(a) * r; S.rock(x, H(x, z), z, rng.range(3, 6), rng.range(0, 6), i); col.addCircle(x, z, 2.5); }
  const grassN = quality === 'low' ? 2500 : quality === 'mid' ? 5500 : 9000;
  for (let i = 0; i < grassN * 2 && S.grass.length < grassN; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); const r = Math.hypot(x, z); if (r > ISLAND_R - 4) continue; if (near(TC, x, z, townR + 1) || near(L.lake, x, z, lakeR + 1) || near(tower, x, z, 30)) continue; let onRoad = false; for (const p of roads) if (distToPath(p, x, z) < 3.5) onRoad = true; if (onRoad || nz.noise(x * 0.05, z * 0.05) < -0.1) continue; S.grassAt(x, H(x, z), z, rng.range(0.6, 1.1)); }
  for (let i = 0; i < 4000 && S.flowers.length < 1400; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); if (Math.hypot(x, z) > ISLAND_R - 6 || near(TC, x, z, townR + 2) || near(L.lake, x, z, lakeR + 2)) continue; if (nz.noise(x * 0.025 + 9, z * 0.025) < 0.15) continue; S.flowerAt(x, H(x, z), z, rng.range(0.6, 1.0)); }
  S.build();
  // ---------------- sky dressing
  const sea = T.cloudSea().clone(); sea.needsUpdate = true; sea.repeat.set(16, 16);
  const seaM = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), new THREE.MeshBasicMaterial({ map: sea, color: theme.sea, fog: true })); seaM.rotation.x = -Math.PI / 2; seaM.position.y = -110; group.add(seaM);
  for (let i = 0; i < 40; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(600, 1100), y = rng.range(-80, 90); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloudSprite(1 + (i % 4)), color: theme.cloud, fog: true, depthWrite: false, transparent: true })); const sc = rng.range(80, 180); s.scale.set(sc, sc * 0.5, 1); s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); group.add(s); }
  for (let i = 0; i < 6; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(650, 900), y = rng.range(-40, 60), s = rng.range(18, 36); const isl = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.85, 4, 12), toonMat({ color: theme.ground[0] })); isl.add(top); const bot = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.8, 12), toonMat({ color: theme.cliffDark })); bot.rotation.x = Math.PI; bot.position.y = -2 - s * 0.9; isl.add(bot); isl.position.set(Math.cos(a) * r, y, Math.sin(a) * r); group.add(isl); }
  // ---------------- interactables, NPC spots, chests
  const npcSpots = {
    mira: { pos: T2(-14, -4), face: TC }, garrd: { pos: smith.npc, face: smith.npcFace, work: true }, elna: { pos: T2(10.6, 11.6), face: TC },
    inn: { pos: T2(-11.6, 12.6), face: TC }, priest: { pos: T2(-24, -19.5), face: T2(-24, -5) }, trainer: { pos: T2(18.4, -15.6), face: T2(27, -24) },
    guardN: { pos: [TC[0] - 4.2, TC[1] - 50], face: [TC[0], TC[1] - 80] }, guardN2: { pos: [TC[0] + 4.2, TC[1] - 50], face: [TC[0], TC[1] - 80] },
    guardE: { pos: [TC[0] + 50 * mx, TC[1] - 4], face: [TC[0] + 80 * mx, TC[1]] }, guardW: { pos: [TC[0] - 50 * mx, TC[1] + 4], face: [TC[0] - 80 * mx, TC[1]] },
  };
  const interact = [
    { id: 'gate', type: 'gate', pos: tgPos, r: 3.6, label: '天輪門' },
    { id: 'board', type: 'board', pos: boardPos, r: 2.4, label: '掲示板' },
    { id: 'entrance', type: 'dungeon', pos: entrance, r: 7, label: '迷宮塔' },
    { id: 'arena', type: 'arena', pos: arPos, r: 6, label: '訓練場（決闘）' },
  ];
  const wander = []; for (let i = 0; i < 22; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(6, 14); wander.push(T2(Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i < 8; i++) wander.push([TC[0] + rng.range(-2, 2), TC[1] - rng.range(16, 40)]);
  for (let i = 0; i < 6; i++) wander.push([TC[0] + rng.range(18, 40) * mx, TC[1] + rng.range(-2, 2)]);
  const chestSpots = [];
  for (const zn of zones) { const a = rng.range(0, Math.PI * 2); const [rx, rz] = col.resolve(zn.c[0] + Math.cos(a) * zn.r * 0.7, zn.c[1] + Math.sin(a) * zn.r * 0.7, 1.2); chestSpots.push([rx, rz]); }
  for (const lm of [L.camp, L.ruins, L.bigtree, L.rocks]) { const [rx, rz] = col.resolve(lm[0] + 5, lm[1] + 5, 1.2); chestSpots.push([rx, rz]); }
  const landmarks = [{ name: '旅人の野営地', pos: L.camp }, { name: '古代の遺跡', pos: L.ruins }, { name: '鏡の湖', pos: L.lake }, { name: '巨岩群', pos: L.rocks }, { name: '千年樹', pos: L.bigtree }, { name: '環状列石', pos: L.stones }];
  const minimap = drawMap(theme, terrain, allPaths, TC, townR, B, S, L, lakeR);
  return {
    kind: 'field', floor, theme, group, terrain, col, heightAt: H, spawn: T2(0, -9), spawnFace: Math.PI, townCenter: TC, townR, entrance, tower, path: roads[0], zones, npcSpots, interact, wander, chestSpots, landmarks,
    minimap, anims: B.anims, sea, fogKey: 'f' + floor.id, fogWorld: WORLD, beaconSpots: [L.camp, L.ruins, L.stones],
    isTown: (x, z) => Math.hypot(x - TC[0], z - TC[1]) < townR + 1,
    areaName(x, z) {
      if (Math.hypot(x - TC[0], z - TC[1]) < townR + 2) return floor.town;
      if (Math.hypot(x - tower[0], z - tower[1]) < 60) return '迷宮塔';
      for (const lm of landmarks) if (Math.hypot(x - lm.pos[0], z - lm.pos[1]) < 40) return lm.name;
      let best = null, bd = 1e9; for (const zn of zones) { const d = Math.hypot(x - zn.c[0], z - zn.c[1]) - zn.r; if (d < bd) { bd = d; best = floor.zones[zn.def] ? floor.zones[zn.def].name : null; } }
      return bd < 25 && best ? best : floor.title;
    },
  };
}

function drawMap(theme, terrain, paths, TC, townR, B, S, L, lakeR) {
  const N = 1024, W = WORLD; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const t = (v) => (v + W / 2) / W * N;
  g.fillStyle = theme.cliff; g.beginPath(); g.arc(t(0), t(0), ISLAND_R / W * N + 3, 0, 7); g.fill();
  g.fillStyle = theme.ground[0]; g.beginPath(); g.arc(t(0), t(0), ISLAND_R / W * N - 1, 0, 7); g.fill();
  g.strokeStyle = theme.path; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 8;
  for (const p of paths) { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(t(q[0]), t(q[1])) : g.moveTo(t(q[0]), t(q[1])))); g.stroke(); }
  g.fillStyle = '#6ec3e8'; g.beginPath(); g.arc(t(L.lake[0]), t(L.lake[1]), lakeR / W * N, 0, 7); g.fill();
  g.fillStyle = 'rgba(40,70,40,0.42)'; for (const tr of S.trees) { g.beginPath(); g.arc(t(tr.x), t(tr.z), 2.2 * tr.s, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(90,80,80,0.5)'; for (const r of S.rocks) { g.beginPath(); g.arc(t(r.x), t(r.z), 1.2 * r.s, 0, 7); g.fill(); }
  g.fillStyle = theme.stone; g.beginPath(); g.arc(t(TC[0]), t(TC[1]), townR / W * N, 0, 7); g.fill(); g.strokeStyle = '#5a5060'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#7a6a60';
  for (const c2 of B.colliders) if (c2.t === 'b' && Math.hypot(c2.x - TC[0], c2.z - TC[1]) < townR - 2) { g.save(); g.translate(t(c2.x), t(c2.z)); g.rotate(c2.a); g.fillRect(-c2.hx / W * N, -c2.hz / W * N, c2.hx * 2 / W * N, c2.hz * 2 / W * N); g.restore(); }
  return { canvas: c, world: W };
}
void smoothstep;
