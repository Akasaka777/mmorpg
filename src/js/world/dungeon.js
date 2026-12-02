// Labyrinth inside the spire: grid of rooms joined by corridors, pre-boss sanctuary and boss arena.
import * as THREE from 'three';
import { RNG } from '../core/util.js';
import { THEMES } from '../data/themes.js';
import { CollisionWorld } from './collision.js';
import { Builder, box } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

const CELL = 2; // tile size (m)

export function towerLevels(floor) { return floor.id <= 3 ? 3 : Math.min(6, 3 + Math.floor(floor.id / 25)); }
// level: 0-based tower level; the top level holds the sanctuary and the guardian's arena
export function buildDungeon(floor, quality, level = 0) {
  const theme = THEMES[floor.theme]; const D = theme.dungeon; const rng = new RNG(floor.seed + 555 + level * 131);
  const levels = towerLevels(floor); const top = level === levels - 1;
  const P = 34;
  const rooms = [];
  let gx = 0, gz = 0;
  rooms.push({ gx, gz, w: 18, d: 18, kind: 'entry' });
  const early = floor.id <= 3;
  const nNormal = top ? 2 : (early ? 3 : 5) + Math.min(early ? 1 : 3, level);
  const used = new Set(['0,0']);
  for (let i = 0; i < nNormal; i++) {
    const opts = [[gx - 1, gz], [gx + 1, gz], [gx, gz - 1], [gx, gz - 1]].filter(([a, b]) => !used.has(a + ',' + b) && Math.abs(a) <= 2);
    const [na, nb] = opts.length ? rng.pick(opts) : [gx, gz - 1]; gx = na; gz = nb; used.add(gx + ',' + gz);
    rooms.push({ gx, gz, w: rng.int(18, 26), d: rng.int(18, 26), kind: 'battle' });
  }
  if (top) { gz--; rooms.push({ gx, gz, w: 16, d: 14, kind: 'sanctuary' }); gz--; rooms.push({ gx, gz: gz - 0.35, w: 36, d: 36, kind: 'boss' }); }
  else { gz--; rooms.push({ gx, gz, w: 16, d: 16, kind: 'stairs' }); }
  // side rooms: treasure + extra loops
  const sideCount = top ? 1 : 2;
  for (let k = 0; k < sideCount; k++) {
    const base = rooms[1 + rng.int(0, Math.max(0, nNormal - 1))]; const dirs = [[1, 0], [-1, 0], [0, 1]];
    for (const [dx, dz] of dirs) { const tx = base.gx + dx, tz = base.gz + dz; if (used.has(tx + ',' + tz) || Math.abs(tx) > 3) continue; used.add(tx + ',' + tz); rooms.push({ gx: tx, gz: tz, w: 14, d: 14, kind: k === 0 ? 'treasure' : 'battle', link: rooms.indexOf(base) }); break; }
  }
  for (const r of rooms) { r.x = r.gx * P; r.z = r.gz * P; }
  const cells = new Set(); const key = (i, j) => i + ',' + j;
  const fillRect = (x0, z0, x1, z1) => { for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j < Math.ceil(z1 / CELL); j++) cells.add(key(i, j)); };
  for (const r of rooms) fillRect(r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2);
  const corridor = (a, b) => { const W = 7; if (Math.abs(a.x - b.x) > 1) { const z = a.z; fillRect(Math.min(a.x, b.x), z - W / 2, Math.max(a.x, b.x), z + W / 2); } else { const x = a.x; fillRect(x - W / 2, Math.min(a.z, b.z), x + W / 2, Math.max(a.z, b.z)); } };
  const main = rooms.filter((r) => r.link === undefined);
  for (let i = 0; i < main.length - 1; i++) { const a = main[i], b = main[i + 1]; if (a.gx !== b.gx && a.gz !== b.gz) { const mid = { x: b.x, z: a.z }; corridor(a, mid); corridor(mid, b); } else corridor(a, b); }
  for (const r of rooms) if (r.link !== undefined) corridor(rooms[r.link], r);
  const tr = rooms.find((r) => r.kind === 'treasure');
  const group = new THREE.Group(); group.name = 'dungeon';
  const col = new CollisionWorld();
  const B = new Builder(theme, rng);
  const floorTex = T.dungeonFloor(D.floor).clone(); floorTex.needsUpdate = true; floorTex.repeat.set(1, 1);
  const wallTex = T.stoneBlocks(D.wall, 'dwall');
  // floor: one quad per cell merged
  const fpos = [], fuv = [];
  for (const k of cells) { const [i, j] = k.split(',').map(Number); const x0 = i * CELL, z0 = j * CELL, x1 = x0 + CELL, z1 = z0 + CELL; fpos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0); const u0 = x0 / 4, v0 = z0 / 4, u1 = x1 / 4, v1 = z1 / 4; fuv.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fg.computeVertexNormals();
  const fm = new THREE.Mesh(fg, toonMat({ map: floorTex, noCache: true })); fm.receiveShadow = true; group.add(fm);
  // walls along boundary edges, merged into runs
  const H = 7; const wallM = toonMat({ map: wallTex });
  const edges = [];
  for (const k of cells) { const [i, j] = k.split(',').map(Number);
    if (!cells.has(key(i, j - 1))) edges.push(['h', j, i]); if (!cells.has(key(i, j + 1))) edges.push(['h', j + 1, i]);
    if (!cells.has(key(i - 1, j))) edges.push(['v', i, j]); if (!cells.has(key(i + 1, j))) edges.push(['v', i + 1, j]); }
  const runs = new Map();
  for (const [o, line, t] of edges) { const k = o + line; if (!runs.has(k)) runs.set(k, []); runs.get(k).push(t); }
  const wallGeos = [];
  for (const [k, ts] of runs) { const o = k[0], line = Number(k.slice(1)); ts.sort((a, b) => a - b); let s = ts[0], prev = ts[0];
    const flush = (a, b) => { const len = (b - a + 1) * CELL; const th = 1.2; if (o === 'h') { const cx = (a * CELL + (b + 1) * CELL) / 2, cz = line * CELL; const g = box(len + th, H, th, 4); g.translate(cx, H / 2, cz); wallGeos.push(g); col.addBox(cx, cz, (len + th) / 2, th / 2, 0, { h: H, y0: 0 }); } else { const cz = (a * CELL + (b + 1) * CELL) / 2, cx = line * CELL; const g = box(th, H, len + th, 4); g.translate(cx, H / 2, cz); wallGeos.push(g); col.addBox(cx, cz, th / 2, (len + th) / 2, 0, { h: H, y0: 0 }); } };
    for (let n = 1; n < ts.length; n++) { if (ts[n] !== prev + 1) { flush(s, prev); s = ts[n]; } prev = ts[n]; } flush(s, prev); }
  for (const g of wallGeos) { const m = new THREE.Mesh(g, wallM); m.castShadow = true; m.receiveShadow = true; m.userData.outline = true; m.userData.ot = 0.05; B.root.add(m); }
  // decorations
  const pillarM = toonMat({ map: T.stoneBlocks(D.wall, 'dpillar') }); const goldM = toonMat({ color: 0xc9a24a });
  const torches = [];
  for (const r of rooms) {
    const cs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    if (r.kind !== 'boss') for (const [sx, sz] of cs) { const x = r.x + sx * (r.w / 2 - 2.2), z = r.z + sz * (r.d / 2 - 2.2); const g = new THREE.Group(); B.piece(g, box(1.6, H, 1.6, 3), pillarM, 0, H / 2, 0); B.piece(g, box(2.0, 0.5, 2.0, 2), goldM, 0, H - 0.6, 0, 0, { ot: 0.03 }); B.place(g, x, 0, z); col.addBox(x, z, 0.85, 0.85, 0, { h: H, y0: 0, camera: true }); torches.push([x + -sx * 1.0, 3.4, z + -sz * 1.0]); }
    if (r.kind === 'battle' || r.kind === 'entry') for (let i = 0; i < 4; i++) { const x = r.x + rng.range(-r.w / 2 + 3, r.w / 2 - 3), z = r.z + rng.range(-r.d / 2 + 3, r.d / 2 - 3); if (Math.hypot(x - r.x, z - r.z) < 3) continue; const g = new THREE.Group(); B.piece(g, new THREE.IcosahedronGeometry(rng.range(0.4, 0.8), 0), pillarM, 0, 0.3, 0, rng.range(0, 3)); B.place(g, x, 0, z); }
    if (r.kind === 'boss') { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; const x = r.x + Math.cos(a) * 14.5, z = r.z + Math.sin(a) * 14.5; const g = new THREE.Group(); B.piece(g, new THREE.CylinderGeometry(1.0, 1.2, H + 3, 12), pillarM, 0, (H + 3) / 2, 0); B.place(g, x, 0, z); col.addCircle(x, z, 1.2, null, H + 3); torches.push([x - Math.cos(a) * 1.4, 4.2, z - Math.sin(a) * 1.4]); }
      const sig = new THREE.Mesh(new THREE.RingGeometry(9, 9.6, 64), new THREE.MeshBasicMaterial({ color: D.crystal, transparent: true, opacity: 0.45, depthWrite: false })); sig.rotation.x = -Math.PI / 2; sig.position.set(r.x, 0.05, r.z); group.add(sig); }
  }
  // crystals (glow) along corridors
  const crystalM = new THREE.MeshBasicMaterial({ color: D.crystal });
  for (let i = 0; i < 26; i++) { const r = rng.pick(rooms); const x = r.x + rng.range(-r.w / 2 + 1.2, r.w / 2 - 1.2), z = r.z + (rng.chance(0.5) ? -1 : 1) * (r.d / 2 - 1.0); const c = new THREE.Mesh(new THREE.OctahedronGeometry(rng.range(0.3, 0.6), 0), crystalM); c.position.set(x, rng.range(0.3, 0.8), z); c.rotation.set(rng.range(0, 1), rng.range(0, 3), 0); group.add(c); }
  // stairs: down (entry) and up (stairs room); boss doorway on the top level
  const boss = rooms.find((r) => r.kind === 'boss'), sanct = rooms.find((r) => r.kind === 'sanctuary'), stairsRoom = rooms.find((r) => r.kind === 'stairs');
  const entry = rooms[0];
  // up: a flight of steps climbing to an arched landing (toward -z); down: an arched stairwell sinking into darkness
  const stoneM = toonMat({ map: T.stoneBlocks(D.wall, 'stairs') });
  const arch = (g, z0, h) => { for (const sx of [-1, 1]) B.piece(g, box(1.0, h, 1.0, 2), stoneM, sx * 3.0, h / 2, z0); B.piece(g, box(7.2, 1.0, 1.3, 2), stoneM, 0, h + 0.4, z0); };
  const stairsUp = (x, z) => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) B.piece(g, box(5, 0.45 * (i + 1), 1.0, 2), stoneM, 0, 0.225 * (i + 1), -1.0 - i * 1.0); B.piece(g, box(5, 2.7, 2.4, 2), stoneM, 0, 1.35, -7.7); arch(g, -8.4, 6.6); B.place(g, x, 0, z); };
  const stairsDown = (x, z) => { const g = new THREE.Group(); B.piece(g, box(6.2, 0.5, 6.6, 2), stoneM, 0, 0.25, -3.0); arch(g, 0.2, 5.2); B.piece(g, box(7.2, 5.6, 1.0, 2), stoneM, 0, 2.8, -6.6); B.place(g, x, 0, z, Math.PI);
    const well = new THREE.Mesh(new THREE.PlaneGeometry(5, 6.2), new THREE.MeshBasicMaterial({ color: 0x05060c })); well.rotation.x = -Math.PI / 2; well.position.set(x, 0.52, z + 3.2); group.add(well);
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.9), toonMat({ color: 0x3a3848 })); st.position.set(x, 0.53 + 0.001 * i, z + 0.8 + i * 1.0); st.scale.y = 1; group.add(st); st.material.color.multiplyScalar(1 - i * 0.22); } };
  const SU = stairsRoom ? stairsRoom.z + 1.5 : 0; // up-stairs base line
  if (stairsRoom) { stairsUp(stairsRoom.x, SU); col.addBox(stairsRoom.x, SU - 4.9, 3.0, 4.0, 0, { h: 3, y0: 0, camera: false }); }
  const SD = entry.z + 3; // down-stairwell front line (south side of the entry room: corridors never leave that way)
  if (level > 0) { stairsDown(entry.x, SD); for (const sx of [-1, 1]) col.addBox(entry.x + sx * 3.0, SD + 3.3, 0.55, 3.4, 0, { h: 5, y0: 0 }); col.addBox(entry.x, SD + 3.4, 2.5, 2.9, 0, { h: 2, y0: 0, camera: false }); }
  const portalUp = stairsRoom ? (() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.2), new THREE.MeshBasicMaterial({ map: T.portalTex(), color: 0x9fd8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(stairsRoom.x, 4.9, SU - 8.3); group.add(m); return m; })() : null;
  let doorZ = 0, doorMesh = null;
  if (boss) {
    doorZ = boss.z + boss.d / 2;
    doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.4, H), new THREE.MeshBasicMaterial({ map: barrierTex(), color: 0xff8a7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    doorMesh.position.set(boss.x, H / 2, doorZ + 2.0); group.add(doorMesh);
  }
  const statics = B.batch(); group.add(statics);
  const flameM = new THREE.SpriteMaterial({ map: flameTex(), color: D.light, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flames = [];
  for (const [x, y, z] of torches) { const sp = new THREE.Sprite(flameM); sp.position.set(x, y, z); sp.scale.setScalar(1.2); group.add(sp); flames.push(sp); const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.6, 6), toonMat({ color: 0x3a3030 })); holder.position.set(x, y - 0.5, z); group.add(holder); }
  const light = new THREE.PointLight(D.light, 7, 24, 1.4); light.position.set(0, 4, 0); group.add(light);
  const spawns = [];
  rooms.forEach((r, i) => { if (r.kind === 'battle') { const n = early ? 2 + Math.min(2, Math.floor((i + level) / 3)) : 3 + Math.min(3, Math.floor((i + level) / 2)); for (let k = 0; k < n; k++) spawns.push({ x: r.x + rng.range(-r.w / 2 + 3, r.w / 2 - 3), z: r.z + rng.range(-r.d / 2 + 3, r.d / 2 - 3), room: i }); } });
  // minimap
  const minimap = (() => { const N = 512; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const W = 300; const ox = rooms.reduce((s, r) => s + r.x, 0) / rooms.length, oz = rooms.reduce((s, r) => s + r.z, 0) / rooms.length;
    g.fillStyle = D.floor; for (const k of cells) { const [i, j] = k.split(',').map(Number); g.fillRect((i * CELL - ox + W / 2) / W * N, (j * CELL - oz + W / 2) / W * N, CELL / W * N + 0.6, CELL / W * N + 0.6); }
    return { canvas: c, world: W, ox, oz, entrance: [entry.x, entry.z + entry.d / 2 - 2] }; })();
  const interact = [];
  if (level === 0) interact.push({ id: 'exit', type: 'exit', pos: [entry.x, entry.z + entry.d / 2 - 1.2], r: 3, label: '外へ出る' });
  else interact.push({ id: 'down', type: 'down', pos: [entry.x, SD - 0.8], r: 2.6, label: `${level}階へ下りる` });
  if (stairsRoom) interact.push({ id: 'up', type: 'up', pos: [stairsRoom.x, SU + 0.2], r: 2.8, label: `${level + 2}階へ上る` });
  const crystalAt = sanct ? [sanct.x, sanct.z] : [entry.x + 6, entry.z - 3];
  interact.push({ id: 'crystal', type: 'crystal', pos: crystalAt, r: 2.6, label: '安息の結晶' });
  const cm = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: D.crystal })); cm.position.set(crystalAt[0], 1.4, crystalAt[1]); cm.userData.spin = true; group.add(cm);
  return {
    kind: 'dungeon', floor, theme, D, group, col, heightAt: () => 0, rooms, spawns, boss, sanct, doorZ, doorMesh, light, flames, level, levels, top, portalUp, crystal: cm,
    spawn: level > 0 ? [entry.x, entry.z - 1.5] : [entry.x, entry.z + entry.d / 2 - 3], spawnFace: Math.PI, exitPos: [entry.x, entry.z + entry.d / 2 - 1], upPos: stairsRoom ? [stairsRoom.x, SU + 4.5] : null, downPos: [entry.x, SD - 0.8], minimap,
    interact, fogKey: 'd' + floor.id + '_' + level, fogWorld: minimap.world, fogOrigin: [minimap.ox, minimap.oz],
    chestSpots: tr ? [[tr.x, tr.z]] : [],
    areaName(x, z) { if (boss && Math.hypot(x - boss.x, z - boss.z) < boss.w / 2) return floor.boss.name + 'の間'; if (sanct && Math.abs(x - sanct.x) < sanct.w / 2 && Math.abs(z - sanct.z) < sanct.d / 2) return '安息の間'; return `迷宮塔 ${level + 1}階`; },
    inBossRoom(x, z) { return !!boss && Math.abs(x - boss.x) < boss.w / 2 - 1 && Math.abs(z - boss.z) < boss.d / 2 - 1.5; },
  };
}

let _flame = null, _barrier = null;
function flameTex() {
  if (_flame) return _flame;
  const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 62, 2, 32, 58, 32); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.35, 'rgba(255,200,120,0.9)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(58, 50, 50, 70); g.quadraticCurveTo(32, 96, 14, 70); g.quadraticCurveTo(6, 50, 32, 4); g.fill();
  _flame = new THREE.CanvasTexture(c); _flame.colorSpace = THREE.SRGBColorSpace; return _flame;
}
function barrierTex() {
  if (_barrier) return _barrier;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; for (let x = 4; x < 64; x += 12) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 6, 0); g.stroke(); }
  _barrier = new THREE.CanvasTexture(c); _barrier.colorSpace = THREE.SRGBColorSpace; return _barrier;
}
export { flameTex };
