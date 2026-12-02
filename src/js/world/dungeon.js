// Labyrinth inside the spire: grid of rooms joined by corridors, pre-boss sanctuary and boss arena.
import * as THREE from 'three';
import { RNG } from '../core/util.js';
import { THEMES } from '../data/themes.js';
import { CollisionWorld } from './collision.js';
import { Builder, box } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

const CELL = 2; // tile size (m)

export function buildDungeon(floor, quality) {
  const theme = THEMES[floor.theme]; const D = theme.dungeon; const rng = new RNG(floor.seed + 555);
  // room layout on a coarse grid (34m pitch). Path heads "north" (-z) toward the boss.
  const P = 34;
  const rooms = [];
  let gx = 0, gz = 0;
  rooms.push({ gx, gz, w: 18, d: 18, kind: 'entry' });
  const nNormal = 4;
  for (let i = 0; i < nNormal; i++) {
    const turn = rng.next(); if (turn < 0.3 && gx > -1) gx--; else if (turn < 0.6 && gx < 1) gx++; else gz--;
    if (rooms.some((r) => r.gx === gx && r.gz === gz)) gz--;
    rooms.push({ gx, gz, w: rng.int(18, 24), d: rng.int(18, 24), kind: 'battle' });
  }
  gz--; rooms.push({ gx, gz, w: 16, d: 14, kind: 'sanctuary' });
  gz--; rooms.push({ gx, gz: gz - 0.35, w: 36, d: 36, kind: 'boss' });
  // optional treasure side room
  const side = rooms[2]; const tx = side.gx + (side.gx >= 0 ? -1 : 1);
  if (!rooms.some((r) => r.gx === tx && r.gz === side.gz)) rooms.push({ gx: tx, gz: side.gz, w: 14, d: 14, kind: 'treasure', link: 2 });
  for (const r of rooms) { r.x = r.gx * P; r.z = r.gz * P; }
  // rasterise floor cells
  const cells = new Set(); const key = (i, j) => i + ',' + j;
  const fillRect = (x0, z0, x1, z1) => { for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j < Math.ceil(z1 / CELL); j++) cells.add(key(i, j)); };
  for (const r of rooms) fillRect(r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2);
  const corridor = (a, b) => { const W = 7; if (Math.abs(a.x - b.x) > 1) { const z = a.z; fillRect(Math.min(a.x, b.x), z - W / 2, Math.max(a.x, b.x), z + W / 2); } else { const x = a.x; fillRect(x - W / 2, Math.min(a.z, b.z), x + W / 2, Math.max(a.z, b.z)); } };
  const main = rooms.filter((r) => r.kind !== 'treasure');
  for (let i = 0; i < main.length - 1; i++) { const a = main[i], b = main[i + 1]; if (a.gx !== b.gx && a.gz !== b.gz) { const mid = { x: b.x, z: a.z }; corridor(a, mid); corridor(mid, b); } else corridor(a, b); }
  const tr = rooms.find((r) => r.kind === 'treasure'); if (tr) corridor(rooms[tr.link], tr);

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
  // boss doorway (closes behind player) & sanctuary crystal
  const boss = rooms.find((r) => r.kind === 'boss'), sanct = rooms.find((r) => r.kind === 'sanctuary');
  const doorZ = boss.z + boss.d / 2;
  const doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.4, H), new THREE.MeshBasicMaterial({ map: barrierTex(), color: 0xff8a7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  doorMesh.position.set(boss.x, H / 2, doorZ + 2.0); group.add(doorMesh);
  const statics = B.batch(); group.add(statics);
  // torch flames (sprites) — cheap glow without dynamic lights
  const flameM = new THREE.SpriteMaterial({ map: flameTex(), color: D.light, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flames = [];
  for (const [x, y, z] of torches) { const s = new THREE.Sprite(flameM); s.position.set(x, y, z); s.scale.setScalar(1.2); group.add(s); flames.push(s); const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.6, 6), toonMat({ color: 0x3a3030 })); holder.position.set(x, y - 0.5, z); group.add(holder); }
  const light = new THREE.PointLight(D.light, 7, 24, 1.4); light.position.set(0, 4, 0); group.add(light);
  const entry = rooms[0];
  const spawns = [];
  rooms.forEach((r, i) => { if (r.kind === 'battle') { const n = 3 + Math.min(2, Math.floor(i / 2)); for (let k = 0; k < n; k++) spawns.push({ x: r.x + rng.range(-r.w / 2 + 3, r.w / 2 - 3), z: r.z + rng.range(-r.d / 2 + 3, r.d / 2 - 3), room: i }); } });
  // minimap
  const minimap = (() => { const N = 512; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const W = 260; const ox = rooms.reduce((s, r) => s + r.x, 0) / rooms.length, oz = rooms.reduce((s, r) => s + r.z, 0) / rooms.length;
    g.fillStyle = D.floor; for (const k of cells) { const [i, j] = k.split(',').map(Number); g.fillRect((i * CELL - ox + W / 2) / W * N, (j * CELL - oz + W / 2) / W * N, CELL / W * N + 0.6, CELL / W * N + 0.6); }
    return { canvas: c, world: W, ox, oz, entrance: [entry.x, entry.z + entry.d / 2 - 2] }; })();
  return {
    kind: 'dungeon', floor, theme, D, group, col, heightAt: () => 0, rooms, spawns, boss, sanct, doorZ, doorMesh, light, flames,
    spawn: [entry.x, entry.z + entry.d / 2 - 3], spawnFace: Math.PI, exitPos: [entry.x, entry.z + entry.d / 2 - 1], minimap,
    interact: [
      { id: 'exit', type: 'exit', pos: [entry.x, entry.z + entry.d / 2 - 1.2], r: 3, label: '外へ出る' },
      { id: 'crystal', type: 'crystal', pos: [sanct.x, sanct.z], r: 3, label: '安息の結晶' },
    ],
    chestSpots: tr ? [[tr.x, tr.z]] : [],
    areaName(x, z) { if (Math.hypot(x - boss.x, z - boss.z) < boss.w / 2) return floor.boss.name + 'の間'; if (Math.abs(x - sanct.x) < sanct.w / 2 && Math.abs(z - sanct.z) < sanct.d / 2) return '安息の間'; return '塔の迷宮'; },
    inBossRoom(x, z) { return Math.abs(x - boss.x) < boss.w / 2 - 1 && Math.abs(z - boss.z) < boss.d / 2 - 1.5; },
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
