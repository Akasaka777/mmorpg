// Builds one floor's outdoor area: floating island terrain, town, central spire, vegetation, zones and minimap.
import * as THREE from 'three';
import { RNG, smoothstep, clamp } from '../core/util.js';
import { THEMES } from '../data/themes.js';
import { Terrain, islandUnderside, Scatter, distToPath } from './nature.js';
import { Builder } from './buildings.js';
import { CollisionWorld } from './collision.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

export const ISLAND_R = 185;

export function buildField(floor, quality = 'high') {
  const theme = THEMES[floor.theme];
  const rng = new RNG(floor.seed);
  const mx = floor.mirror ? -1 : 1;
  const P = (x, z) => [x * mx, z];
  const TC = P(0, 132), townR = 30;
  const path = [P(0, 98), P(-38, 80), P(-86, 46), P(-112, -6), P(-98, -60), P(-54, -90), P(-8, -66), P(0, -30)];
  const side = [P(-86, 46), P(-40, 30), P(10, 48), P(60, 40), P(100, 10), P(110, -40)];
  const zones = [
    { c: P(-40, 66), r: 22 }, { c: P(-104, 18), r: 24 }, { c: P(-92, -68), r: 24 }, { c: P(-30, -96), r: 18 }, { c: P(96, -6), r: 30, elite: true },
  ];
  const flatten = [{ x: TC[0], z: TC[1], r: townR + 6, h: 0, soft: 16 }, { x: 0, z: 0, r: 32, h: 0, soft: 14 }];
  const terrain = new Terrain({ size: 420, res: 2.2, radius: ISLAND_R, seed: floor.seed, amp: floor.theme === 'canyon' ? 7 : 4.5, theme, flatten, paths: [path, side], pathW: 3.2, paint: [] });
  const H = (x, z) => terrain.heightAt(x, z);
  const group = new THREE.Group(); group.name = 'field';
  group.add(terrain.mesh);
  const under = islandUnderside(ISLAND_R, theme, floor.seed); group.add(under);
  const col = new CollisionWorld();
  col.bounds = { type: 'circle', x: 0, z: 0, r: ISLAND_R - 4 };
  const B = new Builder(theme, rng);

  // ---------------- town
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(13, 40), toonMat({ map: (() => { const t = T.cobble(theme.stone).clone(); t.needsUpdate = true; t.repeat.set(5, 5); return t; })(), noCache: true }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(TC[0], 0.04, TC[1]); plaza.receiveShadow = true; group.add(plaza);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 22), toonMat({ map: (() => { const t = T.cobble(theme.stone).clone(); t.needsUpdate = true; t.repeat.set(2, 7); return t; })(), noCache: true }));
  road.rotation.x = -Math.PI / 2; road.position.set(TC[0], 0.03, TC[1] - 22); road.receiveShadow = true; group.add(road);
  B.fountain(TC[0], 0, TC[1]);
  const T2 = (dx, dz) => [TC[0] + dx * mx, TC[1] + dz];
  const ang = (a) => (mx < 0 ? -a : a);
  const gPos = T2(-15, -1), sPos = T2(15, -3), shPos = T2(11, 13), innPos = T2(-12, 13), tgPos = T2(0, 9);
  B.guild(gPos[0], 0, gPos[1], ang(Math.PI / 2));
  B.smithy(sPos[0], 0, sPos[1], ang(-Math.PI / 2));
  B.shop(shPos[0], 0, shPos[1], ang(-Math.PI * 0.78));
  B.inn(innPos[0], 0, innPos[1], ang(Math.PI * 0.78));
  B.teleportGate(tgPos[0], 0, tgPos[1], 0);
  const houses = [[-20, -16, 0.4], [20, -18, -0.4], [-24, 4, 1.57], [24, 6, -1.57], [-6, 23, 3.14], [6, 24, 3.14], [-20, 22, 2.3], [21, 21, -2.3]];
  for (const [dx, dz, a] of houses) { const p = T2(dx, dz); B.house(p[0], 0, p[1], ang(a), { w: rng.range(6, 7.5), d: rng.range(5.5, 6.5), floors: rng.chance(0.4) ? 2 : 1 }); }
  B.wallRing(TC[0], TC[1], townR, [[-Math.PI / 2, 0.17]], 0, H);
  for (const [dx, dz] of [[-4, -12], [4, -12], [-9, 5], [9, 5], [-4, -24], [4, -24]]) { const p = T2(dx, dz); B.lamp(p[0], 0, p[1]); }
  for (const [dx, dz] of [[-9, -8], [12, 8], [16, 2]]) { const p = T2(dx, dz); B.barrel(p[0], 0, p[1]); }
  for (const [dx, dz, a] of [[18, 4, 0.3], [-18, 8, 0.2], [19, 5.4, 0.8]]) { const p = T2(dx, dz); B.crate(p[0], 0, p[1], a); }
  const boardPos = T2(-9.5, -6); B.board(boardPos[0], 0, boardPos[1], ang(Math.PI / 2));
  for (const [dx, dz, a] of [[6, -6, 2.2], [-6, 6, -1.0]]) { const p = T2(dx, dz); B.bench(p[0], 0, p[1], a); }
  // fences near the town gate along the road
  B.fence(TC[0] - 5 * mx, TC[1] - 36, TC[0] - 7 * mx, TC[1] - 52, H); B.fence(TC[0] + 5 * mx, TC[1] - 36, TC[0] + 7 * mx, TC[1] - 52, H);

  // ---------------- spire
  const entranceAngle = -Math.PI / 2;
  const sp = B.spire(0, 0, 0, entranceAngle, { r: 20 });
  const entrance = sp.entrance;
  // ruins & landmarks in the field
  for (let i = 0; i < 14; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(40, 160); const x = Math.cos(a) * r, z = Math.sin(a) * r; if (distToPath(path, x, z) < 8 || Math.hypot(x - TC[0], z - TC[1]) < 40) continue; B.pillarRuin(x, H(x, z), z, rng.range(1.5, 5)); }

  const statics = B.batch(); group.add(statics);
  for (const c of B.colliders) { if (c.t === 'b') col.addBox(c.x, c.z, c.hx, c.hz, c.a, c.opts || {}); else col.addCircle(c.x, c.z, c.r, null, c.h || 0); }

  // ---------------- vegetation
  const S = new Scatter(group, theme);
  const nz = terrain.noise;
  const okSpot = (x, z, pad = 0) => {
    const r = Math.hypot(x, z); if (r > ISLAND_R - 8 || r < 30 + pad) return false;
    if (Math.hypot(x - TC[0], z - TC[1]) < townR + 6 + pad) return false;
    if (distToPath(path, x, z) < 6 + pad || distToPath(side, x, z) < 5 + pad) return false;
    if (Math.hypot(x - entrance[0], z - entrance[1]) < 16) return false;
    return true;
  };
  let trees = 0;
  for (let i = 0; i < 2600 && trees < 300; i++) {
    const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R);
    if (!okSpot(x, z, 2)) continue;
    const dens = nz.fbm(x * 0.018 + 30, z * 0.018, 3);
    const inZone = zones.some((zn) => Math.hypot(x - zn.c[0], z - zn.c[1]) < zn.r * 0.75);
    if (dens < (inZone ? 0.2 : 0.02)) continue;
    const s = rng.range(0.85, 1.35); S.tree(x, H(x, z), z, s, rng.range(0, 6.28)); col.addCircle(x, z, 0.55 * s); trees++;
  }
  // trees just outside the town walls for framing
  for (let i = 0; i < 26; i++) { const a = rng.range(0, Math.PI * 2); if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.5) continue; const r = townR + rng.range(6, 14); const x = TC[0] + Math.cos(a) * r, z = TC[1] + Math.sin(a) * r; if (Math.hypot(x, z) > ISLAND_R - 8) continue; const s = rng.range(0.9, 1.3); S.tree(x, H(x, z), z, s, rng.range(0, 6)); col.addCircle(x, z, 0.55 * s); }
  for (let i = 0; i < 110; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); if (!okSpot(x, z, 0)) continue; const s = rng.range(0.6, 2.2); S.rock(x, H(x, z), z, s, rng.range(0, 6), i); col.addCircle(x, z, 0.8 * s); }
  const grassN = quality === 'low' ? 1200 : quality === 'mid' ? 2600 : 4200;
  for (let i = 0; i < grassN * 2 && S.grass.length < grassN; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); const r = Math.hypot(x, z); if (r > ISLAND_R - 4 || r < 25) continue; if (Math.hypot(x - TC[0], z - TC[1]) < townR + 1) continue; if (distToPath(path, x, z) < 3.5) continue; if (nz.noise(x * 0.06, z * 0.06) < -0.1) continue; S.grassAt(x, H(x, z), z, rng.range(0.6, 1.1)); }
  for (let i = 0; i < 1600 && S.flowers.length < 700; i++) { const x = rng.range(-ISLAND_R, ISLAND_R), z = rng.range(-ISLAND_R, ISLAND_R); const r = Math.hypot(x, z); if (r > ISLAND_R - 6 || r < 28) continue; if (Math.hypot(x - TC[0], z - TC[1]) < townR + 2) continue; if (distToPath(path, x, z) < 4) continue; if (nz.noise(x * 0.03 + 9, z * 0.03) < 0.15) continue; S.flowerAt(x, H(x, z), z, rng.range(0.6, 1.0)); }
  S.build();

  // ---------------- sky dressing: cloud sea, cloud sprites, distant islands
  const sea = T.cloudSea().clone(); sea.needsUpdate = true; sea.repeat.set(14, 14);
  const seaM = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), new THREE.MeshBasicMaterial({ map: sea, color: theme.sea, fog: true }));
  seaM.rotation.x = -Math.PI / 2; seaM.position.y = -95; group.add(seaM);
  const clouds = new THREE.Group();
  for (let i = 0; i < 38; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(380, 820), y = rng.range(-70, 70);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloudSprite(1 + (i % 4)), color: theme.cloud, fog: true, depthWrite: false, transparent: true }));
    const sc = rng.range(60, 150); s.scale.set(sc, sc * 0.5, 1); s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); clouds.add(s);
  }
  group.add(clouds);
  for (let i = 0; i < 6; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(420, 650), y = rng.range(-40, 60), s = rng.range(14, 30);
    const isl = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.85, 4, 12), toonMat({ color: theme.ground[0] })); isl.add(top);
    const bot = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.8, 12), toonMat({ color: theme.cliffDark })); bot.rotation.x = Math.PI; bot.position.y = -2 - s * 0.9; isl.add(bot);
    isl.position.set(Math.cos(a) * r, y, Math.sin(a) * r); group.add(isl);
  }

  // ---------------- interactables & NPC spots
  const yaw = (p, q) => Math.atan2(q[0] - p[0], q[1] - p[1]);
  const npcSpots = {
    mira: { pos: T2(-9.6, -1), face: TC }, garrd: { pos: T2(13.6, -0.5), face: TC, work: true }, elna: { pos: T2(9.2, 10.4), face: TC },
    inn: { pos: T2(-9.4, 10.2), face: TC }, guardL: { pos: [TC[0] - 4.5, TC[1] - 33], face: [TC[0], TC[1] - 60] }, guardR: { pos: [TC[0] + 4.5, TC[1] - 33], face: [TC[0], TC[1] - 60] },
  };
  const interact = [
    { id: 'gate', type: 'gate', pos: tgPos, r: 3.6, label: '天輪門' },
    { id: 'board', type: 'board', pos: boardPos, r: 2.4, label: '掲示板' },
    { id: 'entrance', type: 'dungeon', pos: entrance, r: 6, label: '塔の迷宮' },
  ];
  const wander = []; for (let i = 0; i < 16; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(5, 12); wander.push(T2(Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i < 6; i++) wander.push([TC[0] + rng.range(-2.5, 2.5), TC[1] - rng.range(14, 28)]);

  // chests scattered in the field (consumables / materials only)
  const chestSpots = [];
  for (const zn of zones) { const a = rng.range(0, Math.PI * 2); const x = zn.c[0] + Math.cos(a) * zn.r * 0.7, z = zn.c[1] + Math.sin(a) * zn.r * 0.7; const [rx, rz] = col.resolve(x, z, 1.2); chestSpots.push([rx, rz]); }

  const minimap = drawMinimap(theme, terrain, path, side, TC, townR, entrance, B, S);
  void yaw; void clamp; void smoothstep;
  return {
    kind: 'field', floor, theme, group, terrain, col, heightAt: H, spawn: T2(0, -7), spawnFace: Math.PI, townCenter: TC, townR, entrance, path, zones, npcSpots, interact, wander, chestSpots,
    minimap, anims: B.anims, clouds, sea,
    isTown: (x, z) => Math.hypot(x - TC[0], z - TC[1]) < townR + 1,
    areaName(x, z) { if (Math.hypot(x - TC[0], z - TC[1]) < townR + 2) return floor.town; let best = null, bd = 1e9; floor.zones.forEach((zz, i) => { const zn = zones[i]; if (!zn) return; const d = Math.hypot(x - zn.c[0], z - zn.c[1]) - zn.r; if (d < bd) { bd = d; best = zz.name; } }); if (Math.hypot(x, z) < 45) return '白亜の塔《アルス・スパイア》'; return bd < 30 ? best : floor.title; },
  };
}

function drawMinimap(theme, terrain, path, side, TC, townR, entrance, B, S) {
  const N = 512, W = 420; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const tx = (x) => (x + W / 2) / W * N, tz = (z) => (z + W / 2) / W * N;
  g.fillStyle = 'rgba(20,24,40,0)'; g.fillRect(0, 0, N, N);
  g.fillStyle = theme.cliff; g.beginPath(); g.arc(tx(0), tz(0), ISLAND_R / W * N + 3, 0, 7); g.fill();
  g.fillStyle = theme.ground[0]; g.beginPath(); g.arc(tx(0), tz(0), ISLAND_R / W * N - 1, 0, 7); g.fill();
  g.strokeStyle = theme.path; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 7;
  for (const p of [path, side]) { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(tx(q[0]), tz(q[1])) : g.moveTo(tx(q[0]), tz(q[1])))); g.stroke(); }
  g.fillStyle = 'rgba(40,70,40,0.45)'; for (const t of S.trees) { g.beginPath(); g.arc(tx(t.x), tz(t.z), 2.6 * t.s, 0, 7); g.fill(); }
  g.fillStyle = theme.stone; g.beginPath(); g.arc(tx(TC[0]), tz(TC[1]), townR / W * N, 0, 7); g.fill();
  g.strokeStyle = '#5a5060'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#7a6a60';
  for (const c2 of B.colliders) if (c2.t === 'b' && Math.hypot(c2.x - TC[0], c2.z - TC[1]) < townR - 2) { g.save(); g.translate(tx(c2.x), tz(c2.z)); g.rotate(c2.a); g.fillRect(-c2.hx / W * N, -c2.hz / W * N, c2.hx * 2 / W * N, c2.hz * 2 / W * N); g.restore(); }
  g.fillStyle = '#eef0f6'; g.beginPath(); g.arc(tx(0), tz(0), 22 / W * N, 0, 7); g.fill(); g.strokeStyle = '#d9b24c'; g.lineWidth = 3; g.stroke();
  return { canvas: c, world: W, entrance };
}
