// Medieval town architecture, landmarks (spire, gates) and props. Built from simple solids + procedural textures,
// then batched per material so a whole town costs only a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, addOutline, hullGeometry, outlineMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { RNG, shadeOf, lightOf } from '../core/util.js';

// box with UVs scaled to world size (1 texture tile = `tile` metres)
export function box(w, h, d, tile = 4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}
export function cyl(r0, r1, h, seg = 12, tile = 4) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.PI * 2 * Math.max(r0, r1)) / tile, uv.getY(i) * h / tile);
  return g;
}
// gable roof built from two closed slabs (so inverted-hull outlines stay clean); ridge along z
export function gableRoof(w, d, h, over = 0.5, tile = 2.5) {
  const half = w / 2 + over;
  const ang = Math.atan2(h, w / 2);
  const slope = half / Math.cos(ang);
  const th = 0.28;
  const parts = [];
  for (const s of [-1, 1]) {
    const g = box(slope, th, d + over * 2, tile);
    g.translate(-s * slope / 2, th / 2, 0); // hinge at ridge
    g.rotateZ(s * ang);
    g.translate(0, h + 0.02, 0);
    parts.push(g.toNonIndexed());
  }
  const roof = mergeGeometries(parts);
  const gable = new THREE.BufferGeometry();
  const gv = [-w / 2, 0, -d / 2, w / 2, 0, -d / 2, 0, h, -d / 2, w / 2, 0, d / 2, -w / 2, 0, d / 2, 0, h, d / 2];
  gable.setAttribute('position', new THREE.Float32BufferAttribute(gv, 3));
  gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 4, 0, w / 8, h / 4, 0, 0, w / 4, 0, w / 8, h / 4], 2));
  gable.setIndex([0, 2, 1, 3, 5, 4]); gable.computeVertexNormals();
  return { roof, gable };
}

// v2.11: the cheap outside details of a building style, on a box building (walls from y = base to base + H, front = +z, a gable
// roof of height rh over the width d with overhang `over`): log ends under the eaves (adobe), icicles (log), lacquered corner
// posts (lacquer), iron corner straps (basalt), and a light beside the door (a blue lantern, a paper lantern, an ember basket)
const trimMats = new Map();
function tm(key, fn) { if (!trimMats.has(key)) trimMats.set(key, fn()); return trimMats.get(key); }
export function styleTrim(B, g, st, o) {
  const { w, d, H, base, rh, over, doorX = 0, doorW = 1.4, seed = 0, light = true, skip = 0, flames, cheap = false } = o, ex = st.extras || [], top = base + H;
  const P = (geo, m, px, py, pz, r = 0, op = {}) => B.piece(g, geo, m, px, py, pz, r, op);
  const hs = (i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
  if (ex.includes('vigas')) { // log ends of the roof beams poke out under the eaves, front and back
    const m = tm('viga', () => toonMat({ map: T.barkTex('#7a5236') })), n = Math.max(3, Math.round(w / (cheap ? 2.2 : 1.5)));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * (w / n); if (s > 0 && skip && Math.abs(u - doorX) < skip) continue; P(cheap ? box(0.24, 0.24, 0.7, 1) : cyl(0.13, 0.13, 0.7, 7, 1), m, u, top - 0.32, s * (d / 2 + 0.22), 0, cheap ? { outline: false, shadow: false } : { rx: Math.PI / 2, ot: 0.02 }); }
  }
  if (ex.includes('icicles')) { // icicles hang from the eaves
    const m = tm('ice', () => toonMat({ color: 0xdff2ff, emissive: 0x4a6a8a, emissiveIntensity: 0.25 })), u = over - 0.12, ey = top + 0.02 - u * rh / (d / 2), n = Math.round(w / (cheap ? 1.3 : 0.8));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { if (hs(i + s * 50) < 0.3) continue; const len = 0.25 + hs(i * 3 + s) * 0.55; P(new THREE.ConeGeometry(0.07, len, 5), m, -w / 2 + (i + 0.5) * (w / n), ey - len / 2, s * (d / 2 + u), 0, { rx: Math.PI, outline: false, shadow: false }); }
  }
  if (ex.includes('posts')) { const m = tm('lac' + st.beam, () => toonMat({ color: st.beam })); for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(box(0.34, H + 0.1, 0.34, 1), m, sx * w / 2, base + H / 2, sz * d / 2, 0, { ot: 0.025 }); P(box(w + 0.2, 0.22, 0.12, 1), m, 0, top - 0.11, d / 2 + 0.04, 0, { ot: 0.02 }); }
  if (ex.includes('iron')) {
    const m = tm('strap', () => toonMat({ color: 0x2a2628 })), rv = tm('rivet', () => toonMat({ color: 0x6a5a50 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P(box(0.1, H, 0.5, 1), m, sx * (w / 2 + 0.03), base + H / 2, sz * (d / 2 - 0.22), 0, { ot: 0.015 }); P(box(0.5, H, 0.1, 1), m, sx * (w / 2 - 0.22), base + H / 2, sz * (d / 2 + 0.03), 0, { ot: 0.015 }); }
    for (const sz of [-1, 1]) { P(box(w + 0.08, 0.14, 0.08, 1), m, 0, base + Math.min(H - 0.3, 3.5), sz * (d / 2 + 0.04), 0, { ot: 0.012 }); if (!cheap) for (let i = 0; i < Math.round(w / 1.2); i++) P(new THREE.SphereGeometry(0.05, 5, 4), rv, -w / 2 + 0.6 + i * 1.2, base + Math.min(H - 0.3, 3.5), sz * (d / 2 + 0.09), 0, { outline: false, shadow: false }); }
  }
  if (!light) return;
  for (const s of [-1, 1]) {
    const lx = doorX + s * (doorW / 2 + 0.55), ly = base + 2.2, lz = d / 2 + 0.06, iron = tm('liron', () => toonMat({ color: 0x3a3440 }));
    if (ex.includes('lanterns')) { // blue lanterns on brackets: they show the way home through the mist
      P(box(0.06, 0.06, 0.42, 1), iron, lx, ly + 0.42, lz + 0.18, 0, { outline: false }); P(box(0.04, 0.2, 0.04, 1), iron, lx, ly + 0.3, lz + 0.36, 0, { outline: false });
      P(box(0.24, 0.32, 0.24, 1), tm('blue', () => toonMat({ color: 0xcfe0ff, emissive: 0x6a9aff, emissiveIntensity: 0.9 })), lx, ly, lz + 0.36, 0, { ot: 0.015 }); P(new THREE.ConeGeometry(0.2, 0.16, 4), iron, lx, ly + 0.24, lz + 0.36, Math.PI / 4, { outline: false });
    } else if (ex.includes('paper')) { // red paper lanterns under the eaves of the door
      P(box(0.05, 0.3, 0.05, 1), iron, lx, ly + 0.5, lz + 0.3, 0, { outline: false });
      const lm = tm('paperL', () => toonMat({ color: 0xf0603a, emissive: 0xd83a20, emissiveIntensity: 0.7 })), cap = tm('paperC', () => toonMat({ color: 0x2a2222 }));
      P(new THREE.SphereGeometry(0.24, 10, 8), lm, lx, ly + 0.12, lz + 0.3, 0, { ot: 0.015 }); for (const k of [-1, 1]) P(cyl(0.12, 0.12, 0.06, 8, 1), cap, lx, ly + 0.12 + k * 0.27, lz + 0.3, 0, { outline: false });
    } else if (ex.includes('braziers')) { // an iron basket of glowing coals on each side of the door
      P(box(0.06, 0.06, 0.4, 1), iron, lx, ly - 0.1, lz + 0.17, 0, { outline: false });
      P(cyl(0.14, 0.26, 0.26, 8, 1), iron, lx, ly, lz + 0.4, 0, { ot: 0.015 }); P(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 8), tm('coal', () => toonMat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1 })), lx, ly + 0.13, lz + 0.4, 0, { outline: false, shadow: false });
      // a flickering flame only where someone animates it (the walk-in halls); on the many town houses it stays batched
      if (flames) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 6), tm('flame', () => new THREE.MeshBasicMaterial({ color: 0xffb050 }))); f.position.set(lx, ly + 0.36, lz + 0.4); g.add(f); flames.push(f); }
      else P(new THREE.ConeGeometry(0.15, 0.42, 6), tm('flameT', () => toonMat({ color: 0xffb050, emissive: 0xff9a30, emissiveIntensity: 1 })), lx, ly + 0.36, lz + 0.4, 0, { outline: false, shadow: false });
    }
  }
}

export class Builder {
  constructor(theme, rng) { this.theme = theme; this.rng = rng || new RNG(1); this.root = new THREE.Group(); this.items = []; this.colliders = []; this.lights = []; this.anims = []; }
  // add a mesh piece (geometry in local coords of the building) with material key
  piece(group, geo, mat, x = 0, y = 0, z = 0, ry = 0, opts = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; if (opts.rx) m.rotation.x = opts.rx; if (opts.rz) m.rotation.z = opts.rz;
    m.castShadow = opts.shadow !== false; m.receiveShadow = true; m.userData.outline = opts.outline !== false; m.userData.ot = opts.ot || 0.045;
    group.add(m); return m;
  }
  place(group, x, y, z, ry = 0) { group.position.set(x, y, z); group.rotation.y = ry; this.root.add(group); return group; }
  collideBox(x, z, hx, hz, ry, opts) { this.colliders.push({ t: 'b', x, z, hx, hz, a: -ry, opts }); }
  collideCircle(x, z, r, camH = 0, ly) { this.colliders.push({ t: 'c', x, z, r, h: camH, ly }); }

  house(x, y, z, ry, o = {}) {
    const th = this.theme, st = th.style; const g = new THREE.Group();
    const w = o.w || 7, d = o.d || 6, h = o.h || 4.2, floors = o.floors || 1;
    const H = h * floors;
    const { wallM, roofM, winM, roofK } = this.facade(o, x, z);
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    this.piece(g, box(w + 0.3, 1.0, d + 0.3, 3), stoneM, 0, 0.5, 0);
    this.piece(g, box(w, H, d, 4.2), wallM, 0, 1 + H / 2 - 0.02, 0);
    const rh = (o.roofH || w * 0.42) * roofK;
    const { roof, gable } = gableRoof(d, w, rh, 0.6);
    this.piece(g, roof, roofM, 0, 1 + H, 0, Math.PI / 2, { ot: 0.06 });
    this.piece(g, gable, wallM, 0, 1 + H, 0, Math.PI / 2, { outline: false });
    const doorM = toonMat({ map: T.doorTex(), noCache: false });
    this.piece(g, new THREE.PlaneGeometry(1.5, 2.3), doorM, o.doorX || 0, 1 + 1.15, d / 2 + 0.03, 0, { outline: false, shadow: false });
    for (let f = 0; f < floors; f++) for (const wx of [-w * 0.3, w * 0.3]) { if (f === 0 && Math.abs(wx - (o.doorX || 0)) < 1.3) continue; this.piece(g, new THREE.PlaneGeometry(1.1, 1.3), winM, wx, 1 + f * h + 2.2, d / 2 + 0.03, 0, { outline: false, shadow: false }); }
    for (let f = 0; f < floors; f++) for (const s of [-1, 1]) this.piece(g, new THREE.PlaneGeometry(1.1, 1.3), winM, s * (w / 2 + 0.03), 1 + f * h + 2.2, 0, s * Math.PI / 2, { outline: false, shadow: false });
    if (o.chimney !== false) { this.piece(g, box(0.9, rh + 1.4, 0.9, 2), stoneM, w * 0.25, 1 + H + rh * 0.5 + 0.2, -d * 0.2); }
    if (st) styleTrim(this, g, st, { w, d, H, base: 1, rh, over: 0.6, doorX: o.doorX || 0, doorW: 1.5, seed: x * 7 + z * 13 });
    this.place(g, x, y, z, ry);
    this.collideBox(x, z, (w + 0.4) / 2, (d + 0.4) / 2, ry, { h: 1 + H + rh + 5 }); // from y = -5 (the default) up to the ridge
    return g;
  }
  // v2.11: walls, roof and windows of a town house in the floor's building style (world/styles.js); without a style
  // (dungeons, older callers) the timber-framed plaster and clay tiles of before. The wall colour is picked from the
  // position (not the shared rng), so the layout of a town does not change with its style.
  facade(o, x, z) {
    const th = this.theme, st = th.style, k = Math.abs(Math.round(x * 7 + z * 13));
    if (!st) { const roofCol = o.roof || th.roofs[this.rng.int(0, th.roofs.length - 1)]; return { wallM: toonMat({ map: T.plasterTimber(o.wall || th.wall, th.beam) }), roofM: toonMat({ map: T.roofTiles(roofCol) }), winM: toonMat({ map: T.windowTex(), emissive: 0x2a1a00 }), roofK: 1 }; }
    const wall = o.wall || st.walls[k % st.walls.length], roofCol = o.roof || st.roofs[this.rng.int(0, st.roofs.length - 1)];
    return { wallM: toonMat({ map: st.wallTex(wall, st) }), roofM: toonMat({ map: st.roofTex(roofCol, st) }), winM: toonMat({ map: T.windowTex(), emissive: st.winGlow }), roofK: st.roofK };
  }
  sign(group, text, icon, color, x, y, z, ry = 0) {
    const tex = T.signTex(text, icon, color);
    const m = toonMat({ map: tex, noCache: true });
    const s = this.piece(group, new THREE.BoxGeometry(2.6, 0.98, 0.12), [m, m, m, m, m, m].map((mm, i) => (i === 4 || i === 5 ? mm : toonMat({ color: 0x3a2a22 }))), x, y, z, ry, { ot: 0.03 });
    return s;
  }
  // local -> world helper for rotated buildings
  lw(x, z, ry, dx, dz) { const c = Math.cos(ry), s = Math.sin(ry); return [x + dx * c + dz * s, z - dx * s + dz * c]; }
  chapel(x, y, z, ry) {
    const th = this.theme; const g = new THREE.Group();
    const wallM = toonMat({ map: T.stoneBlocks(lightOf(th.stone, 0.08), 'chapel') }); const roofM = toonMat({ map: T.roofTiles('#4a5a8a') });
    this.piece(g, box(8, 6, 12, 4), wallM, 0, 3, 0);
    const r = gableRoof(8, 12, 3.6, 0.5); this.piece(g, r.roof, roofM, 0, 6, 0, Math.PI / 2, { ot: 0.06 }); this.piece(g, r.gable, wallM, 0, 6, 0, Math.PI / 2, { outline: false });
    this.piece(g, box(3.4, 13, 3.4, 3), wallM, 0, 6.5, -6.5);
    this.piece(g, new THREE.ConeGeometry(2.6, 5, 4), roofM, 0, 15.5, -6.5, Math.PI / 4, { ot: 0.06 });
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.75, 1.0, 10, 1, true), toonMat({ color: 0xd9b24c, side: THREE.DoubleSide })); bell.position.set(0, 11.6, -6.5); g.add(bell);
    const winM = toonMat({ color: 0x7fa6e0, emissive: 0x1a2a5a });
    this.piece(g, new THREE.CircleGeometry(1.2, 16), winM, 0, 7.2, 6.03, 0, { outline: false, shadow: false });
    for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) this.piece(g, new THREE.PlaneGeometry(0.9, 2.2), winM, sz * 4.03, 3.4, -3 + i * 3, sz * Math.PI / 2, { outline: false, shadow: false });
    this.piece(g, new THREE.PlaneGeometry(1.8, 3), toonMat({ map: T.doorTex() }), 0, 1.5, 6.03, 0, { outline: false, shadow: false });
    this.place(g, x, y, z, ry); this.collideBox(x, z, 4.2, 6.2, ry, { h: 16 }); const [tx, tz] = this.lw(x, z, ry, 0, -6.5); this.collideBox(tx, tz, 1.8, 1.8, ry, { h: 20 });
    return g;
  }
  stall(x, y, z, ry, color = 0xe8505a) {
    const g = new THREE.Group(); const woodM = toonMat({ map: T.woodPlanks('#9a6a45') }); const clothM = toonMat({ color }); const whiteM = toonMat({ color: 0xfff4e0 });
    for (const [px, pz] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) this.piece(g, box(0.15, 2.4, 0.15, 1), woodM, px, 1.2, pz, 0, { ot: 0.02 });
    for (let i = 0; i < 4; i++) this.piece(g, box(0.75, 0.08, 2.2, 1), i % 2 ? whiteM : clothM, -1.12 + i * 0.75, 2.5, 0, 0, { rx: 0, rz: 0.08, ot: 0.02 });
    this.piece(g, box(3.0, 0.9, 1.4, 1), woodM, 0, 0.45, 0.2);
    const goods = [0xf0c050, 0x7ad06a, 0xe86a4a, 0x9a6ad0];
    for (let i = 0; i < 5; i++) { const b = this.piece(g, new THREE.SphereGeometry(0.16, 8, 6), toonMat({ color: goods[i % 4] }), -1.1 + i * 0.55, 1.05, 0.25, 0, { ot: 0.015 }); b.castShadow = false; }
    this.place(g, x, y, z, ry); this.collideBox(x, z, 1.6, 1.0, ry, { h: 2.5, camera: false });
  }
  arena(x, y, z, w, d) {
    const g = new THREE.Group(); const woodM = toonMat({ map: T.woodPlanks('#9a7048') }); const sandM = toonMat({ color: 0xd8c8a0 });
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sandM); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0.03, 0); sand.receiveShadow = true; g.add(sand);
    const posts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; posts.push([-w / 2 + w * t, -d / 2], [-w / 2 + w * t, d / 2]); }
    for (let i = 1; i < 6; i++) { const t = i / 6; posts.push([-w / 2, -d / 2 + d * t], [w / 2, -d / 2 + d * t]); }
    for (const [px, pz] of posts) { if (Math.abs(pz) > d / 2 - 0.1 && Math.abs(px) < 1.6 && pz > 0) continue; this.piece(g, box(0.2, 1.1, 0.2, 1), woodM, px, 0.55, pz, 0, { ot: 0.02 }); }
    // rails: the south side (+z) leaves a 3.2 m opening as the entrance
    const gateHalf = 1.6, segLen = w / 2 - gateHalf;
    this.piece(g, box(w, 0.12, 0.1, 2), woodM, 0, 0.85, -d / 2, 0, { ot: 0.02 });
    for (const sx of [-1, 1]) this.piece(g, box(segLen, 0.12, 0.1, 2), woodM, sx * (gateHalf + segLen / 2), 0.85, d / 2, 0, { ot: 0.02 });
    for (const sx of [-1, 1]) this.piece(g, box(0.1, 0.12, d, 2), woodM, sx * w / 2, 0.85, 0, 0, { ot: 0.02 });
    const ban = toonMat({ map: T.bannerTex('#a83a3a', '#f2d27a'), side: THREE.DoubleSide, noCache: true });
    for (const sx of [-1, 1]) { this.piece(g, box(0.18, 4, 0.18, 1), woodM, sx * (w / 2), 2, -d / 2); this.piece(g, new THREE.PlaneGeometry(1, 2.4), ban, sx * (w / 2), 2.6, -d / 2 + 0.12, 0, { outline: false }); }
    this.place(g, x, y, z, 0);
    this.collideBox(x, z - d / 2, w / 2, 0.15, 0, { h: 1.2, camera: false });
    for (const sx of [-1, 1]) this.collideBox(x + sx * (gateHalf + segLen / 2), z + d / 2, segLen / 2, 0.15, 0, { h: 1.2, camera: false });
    for (const sx of [-1, 1]) this.collideBox(x + sx * w / 2, z, 0.15, d / 2, 0, { h: 1.2, camera: false });
  }
  well(x, y, z) { const g = new THREE.Group(); const st = toonMat({ map: T.stoneBlocks(this.theme.stone, 'well') }); const wd = toonMat({ map: T.woodPlanks('#8a5a3a') }); this.piece(g, cyl(1.1, 1.1, 1.0, 14, 2), st, 0, 0.5, 0); for (const s of [-1, 1]) this.piece(g, box(0.15, 2.2, 0.15, 1), wd, s * 0.95, 1.6, 0); const r = gableRoof(2.4, 1.8, 0.6, 0.2); this.piece(g, r.roof, toonMat({ map: T.roofTiles('#8a4a3a') }), 0, 2.6, 0, Math.PI / 2); this.place(g, x, y, z); this.collideCircle(x, z, 1.2); }
  tent(x, y, z, ry, color = 0xc8a070) { const g = new THREE.Group(); const m = toonMat({ color }); const geo = new THREE.ConeGeometry(2.2, 2.6, 4); this.piece(g, geo, m, 0, 1.3, 0, Math.PI / 4); this.place(g, x, y, z, ry); this.collideCircle(x, z, 1.7); }
  campfire(x, y, z) { const g = new THREE.Group(); const st = toonMat({ color: 0x7a7a80 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; this.piece(g, new THREE.IcosahedronGeometry(0.22, 0), st, Math.cos(a) * 0.7, 0.12, Math.sin(a) * 0.7, 0, { ot: 0.02 }); } const logM = toonMat({ color: 0x6a4a32 }); for (let i = 0; i < 3; i++) this.piece(g, box(0.15, 0.15, 1.1, 1), logM, 0, 0.15, 0, i * 1.05, { ot: 0.02 }); this.anims.push({ type: 'forge', pos: new THREE.Vector3(0, 0.4, 0), group: g }); const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 })); f.position.y = 0.55; g.add(f); this.place(g, x, y, z); this.collideCircle(x, z, 0.9); }
  arch(x, y, z, ry) { const g = new THREE.Group(); const m = toonMat({ map: T.stoneBlocks(this.theme.stone, 'ruin') }); for (const s of [-1, 1]) this.piece(g, box(1.2, 5, 1.2, 2), m, s * 2.2, 2.5, 0); this.piece(g, box(5.8, 1.0, 1.4, 2), m, 0, 5.4, 0, 0, { rz: 0.05 }); this.place(g, x, y, z, ry); for (const s of [-1, 1]) { const [qx, qz] = this.lw(x, z, ry, s * 2.2, 0); this.collideBox(qx, qz, 0.6, 0.6, ry, { h: 6 }); } }
  fountain(x, y, z) {
    const g = new THREE.Group(); const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone) });
    this.piece(g, cyl(3.4, 3.4, 0.8, 24, 2), stoneM, 0, 0.4, 0);
    const wt = T.waterTex().clone(); wt.needsUpdate = true; wt.repeat.set(3, 3);
    const water = new THREE.Mesh(new THREE.CircleGeometry(3.0, 24), new THREE.MeshBasicMaterial({ map: wt, color: 0xffffff })); water.rotation.x = -Math.PI / 2; water.position.y = 0.72; g.add(water);
    this.piece(g, cyl(0.6, 0.45, 2.4, 12, 2), stoneM, 0, 1.6, 0);
    this.piece(g, cyl(1.4, 1.4, 0.3, 16, 2), stoneM, 0, 2.6, 0);
    // statue: stylised sword planted on the top
    const swordM = toonMat({ color: 0xdfe6ef }), goldM = toonMat({ color: 0xd9b24c });
    this.piece(g, box(0.28, 2.6, 0.12, 1), swordM, 0, 4.2, 0, 0, { ot: 0.03 });
    this.piece(g, box(1.2, 0.2, 0.25, 1), goldM, 0, 3.1, 0, 0, { ot: 0.03 });
    this.anims.push({ type: 'water', tex: wt });
    this.place(g, x, y, z, 0); this.collideCircle(x, z, 3.5, 5.6);
    return g;
  }
  teleportGate(x, y, z, ry) {
    const g = new THREE.Group(); const stoneM = toonMat({ map: T.stoneBlocks('#dfe2ea', 'gate') }); const goldM = toonMat({ color: 0xd9b24c });
    this.piece(g, cyl(3.2, 3.4, 0.5, 24, 2), stoneM, 0, 0.25, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.32, 10, 40), stoneM); ring.position.y = 3.3; ring.castShadow = true; g.add(ring); ring.userData.outline = true; ring.userData.ot = 0.05;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 6, 40), goldM); ring2.position.set(0, 3.3, 0.22); g.add(ring2);
    for (const s of [-1, 1]) this.piece(g, box(0.7, 1.4, 0.7, 1), stoneM, s * 2.6, 0.9, 0);
    const portal = new THREE.Mesh(new THREE.CircleGeometry(2.35, 32), new THREE.MeshBasicMaterial({ map: T.portalTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    portal.position.y = 3.3; g.add(portal);
    this.anims.push({ type: 'portal', mesh: portal });
    this.place(g, x, y, z, ry);
    this.collideCircle(x + Math.cos(ry) * 2.6, z - Math.sin(ry) * 2.6, 0.6); this.collideCircle(x - Math.cos(ry) * 2.6, z + Math.sin(ry) * 2.6, 0.6);
    return g;
  }
  wallRing(cx, cz, r, gaps, y = 0, heightAt) {
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone, 'wall') });
    const seg = 36;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
      if (gaps.some((gp) => Math.abs(Math.atan2(Math.sin(am - gp[0]), Math.cos(am - gp[0]))) < gp[1])) continue;
      const x = cx + Math.cos(am) * r, z = cz + Math.sin(am) * r; const len = 2 * r * Math.sin(Math.PI / seg) + 0.4;
      const gy = heightAt ? heightAt(x, z) : y;
      const g = new THREE.Group();
      this.piece(g, box(len, 4.2, 1.6, 3), stoneM, 0, 2.1 - 1, 0);
      for (let k = -1; k <= 1; k += 2) this.piece(g, box(len * 0.3, 0.8, 1.7, 2), stoneM, k * len * 0.25, 3.5, 0);
      this.place(g, x, gy, z, -am + Math.PI / 2);
      this.collideBox(x, z, len / 2, 0.9, -am + Math.PI / 2, { h: 6 });
      if (i % 4 === 0) { const t = new THREE.Group(); this.piece(t, cyl(1.5, 1.5, 6.5, 12, 3), stoneM, 0, 2.2, 0); const rm = toonMat({ map: T.roofTiles('#3d5a9a') }); this.piece(t, new THREE.ConeGeometry(1.9, 2.6, 12), rm, 0, 6.7, 0); this.place(t, x, gy, z, 0); this.collideCircle(x, z, 1.6); }
    }
    // gate towers
    for (const gp of gaps) for (const s of [-1, 1]) {
      const a = gp[0] + s * gp[1]; const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const gy = heightAt ? heightAt(x, z) : y;
      const t = new THREE.Group(); this.piece(t, cyl(1.8, 1.8, 7.5, 12, 3), stoneM, 0, 2.7, 0); const rm = toonMat({ map: T.roofTiles('#c8553d') }); this.piece(t, new THREE.ConeGeometry(2.3, 3.0, 12), rm, 0, 7.9, 0);
      const ban = toonMat({ map: T.bannerTex('#c8553d', '#f2d27a'), side: THREE.DoubleSide, noCache: true }); this.piece(t, new THREE.PlaneGeometry(1.1, 2.6), ban, 0, 4.5, 1.85, 0, { outline: false });
      this.place(t, x, gy, z, -a + Math.PI / 2 + Math.PI / 2); this.collideCircle(x, z, 1.9, 10);
    }
  }
  lamp(x, y, z) {
    const g = new THREE.Group(); const m = toonMat({ color: 0x3a3440 });
    this.piece(g, new THREE.CylinderGeometry(0.09, 0.13, 3.2, 6), m, 0, 1.6, 0, 0, { ot: 0.025 });
    this.piece(g, box(0.5, 0.6, 0.5, 1), toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.9 }), 0, 3.4, 0, 0, { ot: 0.025 });
    this.piece(g, new THREE.ConeGeometry(0.45, 0.35, 4), m, 0, 3.85, 0, Math.PI / 4, { ot: 0.025 });
    this.place(g, x, y, z); this.collideCircle(x, z, 0.25);
  }
  // coach station (v2.9): a covered wagon with its horse, a hitching post and a lantern sign. Local +z = the horse's end.
  coach(x, y, z, ry, cloth = 0xf2e6c8) {
    const g = new THREE.Group(); const woodM = toonMat({ map: T.woodPlanks('#8a5a3a') }); const darkM = toonMat({ color: 0x5a3a26 }); const clothM = toonMat({ color: cloth }); const ironM = toonMat({ color: 0x4a4a50 });
    for (const [wx, wz] of [[-1.15, -1.1], [1.15, -1.1], [-1.15, 1.0], [1.15, 1.0]]) { this.piece(g, new THREE.CylinderGeometry(0.62, 0.62, 0.14, 14), darkM, wx, 0.62, wz, 0, { rz: Math.PI / 2, ot: 0.025 }); this.piece(g, new THREE.CylinderGeometry(0.16, 0.16, 0.2, 8), ironM, wx, 0.62, wz, 0, { rz: Math.PI / 2, ot: 0.02 }); }
    this.piece(g, box(0.12, 0.12, 2.8, 1), darkM, 0, 0.62, -0.05, 0, { ot: 0.02 });
    this.piece(g, box(2.0, 0.7, 3.4, 1), woodM, 0, 1.25, 0, 0, { ot: 0.03 });
    this.piece(g, box(2.1, 0.1, 3.5, 1), darkM, 0, 1.62, 0, 0, { ot: 0.02 });
    const canopy = new THREE.CylinderGeometry(1.05, 1.05, 2.9, 12, 1, false, Math.PI / 2, Math.PI); canopy.rotateX(Math.PI / 2);
    this.piece(g, canopy, clothM, 0, 1.66, -0.15, 0, { ot: 0.03 });
    for (const hz of [-1.5, -0.15, 1.2]) this.piece(g, new THREE.TorusGeometry(1.07, 0.05, 4, 12, Math.PI), darkM, 0, 1.66, hz, 0, { ot: 0.015 });
    this.piece(g, box(1.8, 0.12, 0.5, 1), woodM, 0, 1.9, 1.85, 0, { ot: 0.02 }); // driver's bench
    for (const sx of [-0.55, 0.55]) this.piece(g, box(0.09, 0.09, 2.6, 1), darkM, sx, 1.05, 2.9, 0, { rx: 0.06, ot: 0.015 }); // shafts
    // the horse (stands between the shafts)
    const coat = toonMat({ color: 0x8a5a38 }), mane = toonMat({ color: 0x3a2618 });
    const H0 = 3.4;
    this.piece(g, box(0.62, 0.7, 1.7, 1), coat, 0, 1.45, H0, 0, { ot: 0.03 });
    for (const [lx, lz] of [[-0.2, -0.6], [0.2, -0.6], [-0.2, 0.6], [0.2, 0.6]]) { this.piece(g, new THREE.CylinderGeometry(0.09, 0.07, 1.15, 6), coat, lx, 0.62, H0 + lz, 0, { ot: 0.02 }); this.piece(g, box(0.16, 0.12, 0.2, 1), mane, lx, 0.06, H0 + lz + 0.02, 0, { ot: 0.015 }); }
    this.piece(g, box(0.34, 0.85, 0.42, 1), coat, 0, 2.0, H0 + 0.95, 0, { rx: 0.55, ot: 0.03 }); // neck
    this.piece(g, box(0.3, 0.32, 0.72, 1), coat, 0, 2.38, H0 + 1.42, 0, { rx: 0.35, ot: 0.03 }); // head
    this.piece(g, box(0.08, 0.5, 0.5, 1), mane, 0, 2.15, H0 + 0.82, 0, { rx: 0.55, ot: 0.015 });
    for (const ex of [-0.1, 0.1]) this.piece(g, new THREE.ConeGeometry(0.06, 0.18, 4), coat, ex, 2.6, H0 + 1.18, 0, { ot: 0.01 });
    this.piece(g, box(0.1, 0.7, 0.12, 1), mane, 0, 1.25, H0 - 0.9, 0, { rx: -0.35, ot: 0.015 }); // tail
    // hitching post with a lantern sign
    this.piece(g, box(0.16, 2.8, 0.16, 1), darkM, -1.9, 1.4, 2.2, 0, { ot: 0.02 });
    this.piece(g, box(0.9, 0.08, 0.08, 1), darkM, -1.55, 2.7, 2.2, 0, { ot: 0.015 });
    this.piece(g, box(0.7, 0.45, 0.06, 1), toonMat({ color: 0x2a5a8a }), -1.4, 2.35, 2.2, 0, { ot: 0.02 });
    this.piece(g, box(0.28, 0.34, 0.28, 1), toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.9 }), -1.9, 3.0, 2.2, 0, { ot: 0.02 });
    this.place(g, x, y, z, ry);
    const c = Math.cos(ry), sn = Math.sin(ry); const at = (lz) => [x + lz * sn, z + lz * c];
    const [ax, az] = at(1.3); this.collideBox(ax, az, 1.15, 3.1, ry, { h: 2.8 });
    this.collideCircle(x - 1.9 * c + 2.2 * sn, z + 1.9 * sn + 2.2 * c, 0.2);
  }
  barrel(x, y, z) { const g = new THREE.Group(); this.piece(g, cyl(0.45, 0.45, 1.0, 10, 1), toonMat({ map: T.woodPlanks('#9a6a45') }), 0, 0.5, 0, 0, { ot: 0.03 }); this.piece(g, new THREE.TorusGeometry(0.46, 0.05, 4, 12), toonMat({ color: 0x4a4a50 }), 0, 0.75, 0, 0, { rx: Math.PI / 2, outline: false }); this.place(g, x, y, z); this.collideCircle(x, z, 0.5); }
  crate(x, y, z, ry = 0, s = 1) { const g = new THREE.Group(); this.piece(g, box(1 * s, 1 * s, 1 * s, 1), toonMat({ map: T.woodPlanks('#b07a4a') }), 0, 0.5 * s, 0, 0, { ot: 0.03 }); this.place(g, x, y, z, ry); this.collideBox(x, z, 0.55 * s, 0.55 * s, ry, { h: s, camera: false }); }
  board(x, y, z, ry) { const g = new THREE.Group(); const w = toonMat({ map: T.woodPlanks('#8a5a3a') }); for (const s of [-1, 1]) this.piece(g, box(0.18, 2.6, 0.18, 1), w, s * 1.1, 1.3, 0); this.piece(g, box(2.6, 1.6, 0.14, 2), w, 0, 1.75, 0); const p = toonMat({ color: 0xf6efdc }); for (let i = 0; i < 4; i++) this.piece(g, new THREE.PlaneGeometry(0.5, 0.6), p, -0.8 + i * 0.55, 1.75 + (i % 2) * 0.15, 0.09, (i - 1.5) * 0.08, { outline: false, shadow: false }); this.place(g, x, y, z, ry); this.collideBox(x, z, 1.3, 0.2, ry, { h: 3, camera: false }); }
  bench(x, y, z, ry) { const g = new THREE.Group(); const w = toonMat({ map: T.woodPlanks('#9a6a45') }); this.piece(g, box(2.0, 0.12, 0.6, 1), w, 0, 0.55, 0); for (const s of [-1, 1]) this.piece(g, box(0.12, 0.55, 0.5, 1), w, s * 0.85, 0.27, 0); this.place(g, x, y, z, ry); this.collideBox(x, z, 1.0, 0.35, ry, { h: 1, camera: false }); }
  fence(x0, z0, x1, z1, heightAt) {
    const w = toonMat({ map: T.woodPlanks('#9a7048') }); const len = Math.hypot(x1 - x0, z1 - z0); const n = Math.max(1, Math.round(len / 2.4)); const ang = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; const g = new THREE.Group(); this.piece(g, box(0.2, 1.2, 0.2, 1), w, 0, 0.6, 0, 0, { ot: 0.025 }); if (i < n) { this.piece(g, box(len / n, 0.14, 0.1, 2), w, len / n / 2, 0.85, 0, 0, { ot: 0.02 }); this.piece(g, box(len / n, 0.14, 0.1, 2), w, len / n / 2, 0.45, 0, 0, { ot: 0.02 }); } this.place(g, x, heightAt(x, z), z, -ang); }
  }
  pillarRuin(x, y, z, h, s = 1) { const g = new THREE.Group(); const m = toonMat({ map: T.stoneBlocks(this.theme.stone, 'ruin') }); this.piece(g, box(1.3 * s, 0.4, 1.3 * s, 2), m, 0, 0.2, 0); this.piece(g, cyl(0.45 * s, 0.45 * s, h, 10, 2), m, 0, 0.4 + h / 2, 0); this.place(g, x, y, z, Math.random() * 3); this.collideCircle(x, z, 0.65 * s); }

  // ---------------- landmark: the central spire
  spire(x, y, z, entranceAngle, opts = {}) {
    const g = new THREE.Group();
    const st = T.spireTex(); const shaftTex = st.clone(); shaftTex.needsUpdate = true; shaftTex.repeat.set(10, 30);
    const baseTex = T.stoneBlocks('#dfe3ec', 'spirebase').clone(); baseTex.needsUpdate = true; baseTex.repeat.set(16, 2);
    const shaftM = toonMat({ map: shaftTex, noCache: true }); const baseM = toonMat({ map: baseTex, noCache: true }); const goldM = toonMat({ color: 0xd9b24c });
    const baseR = opts.r || 20; const shaftH = opts.h || 300; const nRings = opts.rings || 8;
    this.piece(g, new THREE.CylinderGeometry(baseR + 2.5, baseR + 4, 2.2, 40), baseM, 0, 1.1, 0, 0, { ot: 0.08 });
    this.piece(g, new THREE.CylinderGeometry(baseR, baseR + 1, 16, 40), baseM, 0, 9, 0, 0, { ot: 0.08 });
    this.piece(g, new THREE.TorusGeometry(baseR + 0.2, 0.7, 6, 48), goldM, 0, 17, 0, 0, { rx: Math.PI / 2, ot: 0.06 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - entranceAngle), Math.cos(a - entranceAngle))) < 0.3) continue; this.piece(g, box(2.2, 20, 3.4, 4), baseM, Math.cos(a) * (baseR + 0.8), 10, Math.sin(a) * (baseR + 0.8), -a, { ot: 0.06 }); }
    const shaftR = baseR * 0.72;
    this.piece(g, new THREE.CylinderGeometry(shaftR * 0.8, shaftR, shaftH, 36, 1, false), shaftM, 0, 18 + shaftH / 2, 0, 0, { ot: 0.1, shadow: true });
    for (let k = 1; k < nRings; k++) this.piece(g, new THREE.TorusGeometry(shaftR * (1 - k * (0.2 / nRings)) + 0.3, 0.7, 6, 48), goldM, 0, 18 + k * (shaftH / nRings), 0, 0, { rx: Math.PI / 2, ot: 0.08 });
    this.piece(g, new THREE.ConeGeometry(shaftR * 0.95, shaftR * 1.6, 24), toonMat({ map: T.roofTiles('#3d5a9a') }), 0, 18 + shaftH + shaftR * 0.8, 0, 0, { ot: 0.08 });
    // entrance arch facing entranceAngle
    const ex = Math.cos(entranceAngle), ez = Math.sin(entranceAngle);
    const arch = new THREE.Group();
    this.piece(arch, box(3, 12, 3, 3), baseM, -6, 6, 0); this.piece(arch, box(3, 12, 3, 3), baseM, 6, 6, 0);
    this.piece(arch, box(15, 3, 3.4, 3), baseM, 0, 13, 0); this.piece(arch, box(15.6, 0.6, 3.8, 3), goldM, 0, 14.6, 0);
    const doorM = new THREE.MeshBasicMaterial({ map: T.portalTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: opts.doorColor || 0x9fd0ff });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(9, 11.4), doorM); door.position.set(0, 5.8, 0.2); arch.add(door);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(9, 11.4), new THREE.MeshBasicMaterial({ color: 0x1a1830 })); dark.position.set(0, 5.8, -0.4); arch.add(dark);
    arch.position.set(ex * (baseR + 1.6), 0, ez * (baseR + 1.6)); arch.rotation.y = -entranceAngle + Math.PI / 2;
    g.add(arch);
    this.anims.push({ type: 'portal', mesh: door, slow: true });
    // floating rings
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(shaftR + 5 + k * 3.5, 0.35, 6, 64), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.55 }));
      ring.position.y = 30 + k * Math.max(14, shaftH * 0.25); ring.rotation.x = Math.PI / 2 + (k - 1) * 0.12; g.add(ring);
      this.anims.push({ type: 'ring', mesh: ring, speed: 0.05 + k * 0.03 });
    }
    this.place(g, x, y, z, 0);
    this.collideCircle(x, z, baseR + 3.5, shaftH + 40);
    return { group: g, door, entrance: [x + ex * (baseR + 4), z + ez * (baseR + 4)] };
  }

  // ---------------- the country (v2.2): row houses, the outer wall and the royal castle
  // simplified town house for the city blocks (no collider of its own: each block gets one box); front = local +z
  rowHouse(x, y, z, ry, o = {}) {
    const th = this.theme, st = th.style; const g = new THREE.Group();
    const w = o.w || 10, d = o.d || 8, h = 4, floors = o.floors || 2, H = h * floors;
    const { wallM, roofM, winM, roofK } = this.facade(o, x, z);
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    const doorM = toonMat({ map: T.doorTex() });
    this.piece(g, box(w + 0.2, 0.8, d + 0.2, 3), stoneM, 0, 0.4, 0, 0, { ot: 0.03 });
    this.piece(g, box(w, H, d, 4.2), wallM, 0, 0.8 + H / 2, 0);
    const rh = (o.roofH || d * 0.42) * roofK; const { roof, gable } = gableRoof(d, w, rh, 0.5);
    this.piece(g, roof, roofM, 0, 0.8 + H, 0, Math.PI / 2, { ot: 0.06 });
    this.piece(g, gable, wallM, 0, 0.8 + H, 0, Math.PI / 2, { outline: false });
    const n = Math.max(2, Math.round(w / 3.4)); const doorAt = this.rng.int(0, n - 1);
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / n);
      if (f === 0 && i === doorAt) this.piece(g, new THREE.PlaneGeometry(1.4, 2.3), doorM, wx, 0.8 + 1.15, d / 2 + 0.03, 0, { outline: false, shadow: false });
      else this.piece(g, new THREE.PlaneGeometry(1.1, 1.3), winM, wx, 0.8 + f * h + 2.2, d / 2 + 0.03, 0, { outline: false, shadow: false });
    }
    if (o.chimney) this.piece(g, box(0.9, rh + 1.2, 0.9, 2), stoneM, w * 0.3, 0.8 + H + rh * 0.5, -d * 0.15);
    if (st) styleTrim(this, g, st, { w, d, H, base: 0.8, rh, over: 0.5, doorX: -w / 2 + (doorAt + 0.5) * (w / n), doorW: 1.4, seed: x * 7 + z * 13, light: false, cheap: true });
    this.place(g, x, y, z, ry);
    return 0.8 + H + rh;
  }
  // straight curtain wall along x (at fixed z) with towers; gaps = [[centreX, halfWidth]] get a gatehouse
  wallLine(x0, x1, z, gaps, heightAt) {
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone, 'wall') }); const H = 7.5, TH = 2.6;
    const roofA = toonMat({ map: T.roofTiles('#3d5a9a') }), roofB = toonMat({ map: T.roofTiles('#c8553d') });
    const cuts = [x0]; for (const [gx, hw] of gaps) cuts.push(gx - hw, gx + hw); cuts.push(x1); cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) {
      const a = cuts[i], b = cuts[i + 1]; const n = Math.max(1, Math.round((b - a) / 14));
      for (let k = 0; k < n; k++) {
        const sa = a + (b - a) * k / n, sb = a + (b - a) * (k + 1) / n, len = sb - sa + 0.3, cx = (sa + sb) / 2; const gy = heightAt ? Math.min(heightAt(cx, z), 0.5) : 0;
        const g = new THREE.Group();
        this.piece(g, box(len, H + 2, TH, 3), stoneM, 0, H / 2 - 1, 0, 0, { ot: 0.06 });
        for (let c = 0; c < Math.floor(len / 2.6); c++) for (const sz of [-1, 1]) this.piece(g, box(1.2, 1.1, 0.6, 2), stoneM, -len / 2 + 1.3 + c * 2.6, H + 0.5, sz * (TH / 2 - 0.3), 0, { ot: 0.03 });
        this.place(g, cx, gy, z, 0);
        this.collideBox(cx, z, len / 2, TH / 2 + 0.2, 0, { h: H + 2 });
        if ((k % 4 === 0 && k > 0) || (k === 0 && i > 0)) { const t = new THREE.Group(); this.piece(t, cyl(3.0, 3.0, H + 5, 14, 3), stoneM, 0, (H + 5) / 2 - 1, 0, 0, { ot: 0.06 }); this.piece(t, new THREE.ConeGeometry(3.8, 4.4, 14), roofA, 0, H + 6.2, 0, 0, { ot: 0.06 }); this.place(t, sa, gy, z, 0); this.collideCircle(sa, z, 3.1, H + 8); }
      }
    }
    for (const [gx, hw] of gaps) {
      const gy = heightAt ? Math.min(heightAt(gx, z), 0.5) : 0;
      const g = new THREE.Group();
      for (const sx of [-1, 1]) {
        this.piece(g, cyl(3.6, 3.6, H + 8, 16, 3), stoneM, sx * (hw + 2.2), (H + 8) / 2 - 1, 0, 0, { ot: 0.07 });
        this.piece(g, new THREE.ConeGeometry(4.5, 5.2, 16), roofB, sx * (hw + 2.2), H + 9.6, 0, 0, { ot: 0.07 });
        const ban = toonMat({ map: T.bannerTex('#c8553d', '#f2d27a'), side: THREE.DoubleSide, noCache: true });
        for (const sz of [-1, 1]) this.piece(g, new THREE.PlaneGeometry(1.6, 4), ban, sx * (hw + 2.2), 6.5, sz * 3.7, 0, { outline: false });
      }
      this.piece(g, box(hw * 2 + 2, 3.2, TH + 1.2, 3), stoneM, 0, H + 1.6, 0, 0, { ot: 0.07 });
      for (let c = 0; c < 5; c++) for (const sz of [-1, 1]) this.piece(g, box(1.1, 1.1, 0.7, 2), stoneM, -hw + c * (hw / 2), H + 3.7, sz * (TH / 2 + 0.3), 0, { ot: 0.03 });
      this.place(g, gx, gy, z, 0);
      for (const sx of [-1, 1]) this.collideCircle(gx + sx * (hw + 2.2), z, 3.7, H + 12);
    }
  }
  // curved curtain wall: straight segments along a circle (centre cx, cz, radius r) from angle a0 to a1 (radians,
  // measured from +x towards +z), with a tower at both ends and every 4th joint
  wallArc(cx, cz, r, a0, a1, heightAt) {
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone, 'wall') }); const H = 7.5, TH = 2.6;
    const roofA = toonMat({ map: T.roofTiles('#3d5a9a') });
    const n = Math.max(1, Math.round(Math.abs(a1 - a0) * r / 14));
    const pt = (k) => { const a = a0 + (a1 - a0) * k / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
    const tower = (x, z) => { const gy = heightAt ? Math.min(heightAt(x, z), 0.5) : 0; const t = new THREE.Group(); this.piece(t, cyl(3.0, 3.0, H + 5, 14, 3), stoneM, 0, (H + 5) / 2 - 1, 0, 0, { ot: 0.06 }); this.piece(t, new THREE.ConeGeometry(3.8, 4.4, 14), roofA, 0, H + 6.2, 0, 0, { ot: 0.06 }); this.place(t, x, gy, z, 0); this.collideCircle(x, z, 3.1, H + 8); };
    for (let k = 0; k < n; k++) {
      const [ax, az] = pt(k), [bx, bz] = pt(k + 1); const len = Math.hypot(bx - ax, bz - az) + 0.5, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const ry = Math.atan2(-(bz - az), bx - ax); const gy = heightAt ? Math.min(heightAt(mx, mz), 0.5) : 0;
      const g = new THREE.Group();
      this.piece(g, box(len, H + 2, TH, 3), stoneM, 0, H / 2 - 1, 0, 0, { ot: 0.06 });
      for (let c = 0; c < Math.floor(len / 2.6); c++) for (const sz of [-1, 1]) this.piece(g, box(1.2, 1.1, 0.6, 2), stoneM, -len / 2 + 1.3 + c * 2.6, H + 0.5, sz * (TH / 2 - 0.3), 0, { ot: 0.03 });
      this.place(g, mx, gy, mz, ry);
      this.collideBox(mx, mz, len / 2, TH / 2 + 0.2, ry, { h: H + 2 });
      if (k % 4 === 0) tower(ax, az);
    }
    const [ex, ez] = pt(n); tower(ex, ez);
  }
  // the royal castle: curtain wall with corner towers, gatehouse and a tall keep; front (gate) = local +z
  castle(x, y, z, ry) {
    const th = this.theme; const g = new THREE.Group();
    const stoneM = toonMat({ map: T.stoneBlocks('#dcd6cc', 'castle') }); const darkM = toonMat({ map: T.stoneBlocks(th.stone, 'castle2') });
    const roofM = toonMat({ map: T.roofTiles('#3d5a9a') }), roofR = toonMat({ map: T.roofTiles('#c8553d') }), goldM = toonMat({ color: 0xd9b24c });
    const winM = toonMat({ map: T.windowTex(), emissive: 0x2a1a00 });
    const W = 92, D = 72, WH = 10, gateHW = 5;
    const cos = Math.cos(ry), sin = Math.sin(ry); const wp = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    const wall = (lx, lz, len, rot) => {
      this.piece(g, box(len, WH, 3, 3), darkM, lx, WH / 2, lz, rot, { ot: 0.07 });
      for (let c = 0; c < Math.floor(len / 3); c++) { const o = -len / 2 + 1.5 + c * 3; const ox = rot ? 0 : o, oz = rot ? o : 0; this.piece(g, box(1.4, 1.2, 3.4, 2), darkM, lx + ox, WH + 0.6, lz + oz, rot, { ot: 0.03 }); }
      const [cx, cz] = wp(lx, lz); this.collideBox(cx, cz, len / 2, 1.7, ry + rot, { h: WH + 2 });
    };
    wall(0, -D / 2, W, 0); wall(-W / 2, 0, D, Math.PI / 2); wall(W / 2, 0, D, Math.PI / 2);
    const seg = (W / 2 - gateHW - 4); for (const sx of [-1, 1]) wall(sx * (gateHW + 4 + seg / 2), D / 2, seg, 0);
    for (const [cx, cz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
      this.piece(g, cyl(5, 5, WH + 8, 18, 3), stoneM, cx, (WH + 8) / 2, cz, 0, { ot: 0.07 }); this.piece(g, new THREE.ConeGeometry(6.2, 7, 18), roofM, cx, WH + 11.5, cz, 0, { ot: 0.07 });
      const [px, pz] = wp(cx, cz); this.collideCircle(px, pz, 5.2, WH + 14);
    }
    // gatehouse
    for (const sx of [-1, 1]) { this.piece(g, cyl(3.8, 3.8, WH + 6, 16, 3), stoneM, sx * (gateHW + 2), (WH + 6) / 2, D / 2, 0, { ot: 0.07 }); this.piece(g, new THREE.ConeGeometry(4.7, 5.5, 16), roofR, sx * (gateHW + 2), WH + 8.7, D / 2, 0, { ot: 0.07 }); const [px, pz] = wp(sx * (gateHW + 2), D / 2); this.collideCircle(px, pz, 3.9, WH + 10); }
    this.piece(g, box(gateHW * 2 + 2, 4, 4, 3), stoneM, 0, WH + 0.5, D / 2, 0, { ot: 0.07 });
    const ban = toonMat({ map: T.bannerTex('#3d5a9a', '#f2d27a'), side: THREE.DoubleSide, noCache: true });
    for (const sx of [-1, 1]) this.piece(g, new THREE.PlaneGeometry(2, 5.5), ban, sx * (gateHW + 2), 8, D / 2 + 4, 0, { outline: false });
    // keep
    const kz = -8;
    this.piece(g, box(40, 20, 26, 4), stoneM, 0, 10, kz, 0, { ot: 0.08 });
    this.piece(g, box(26, 12, 18, 4), stoneM, 0, 26, kz, 0, { ot: 0.08 });
    const r1 = gableRoof(18, 26, 7, 0.6); this.piece(g, r1.roof, roofM, 0, 32, kz, Math.PI / 2, { ot: 0.08 }); this.piece(g, r1.gable, stoneM, 0, 32, kz, Math.PI / 2, { outline: false });
    for (const [cx, cz] of [[-20, kz - 13], [20, kz - 13], [-20, kz + 13], [20, kz + 13]]) { this.piece(g, cyl(3.2, 3.2, 28, 14, 3), stoneM, cx, 14, cz, 0, { ot: 0.07 }); this.piece(g, new THREE.ConeGeometry(4, 8, 14), roofM, cx, 32, cz, 0, { ot: 0.07 }); }
    this.piece(g, cyl(5.5, 5.5, 22, 18, 3), stoneM, 0, 41, kz, 0, { ot: 0.08 }); this.piece(g, new THREE.ConeGeometry(7, 14, 18), roofR, 0, 59, kz, 0, { ot: 0.08 });
    this.piece(g, new THREE.TorusGeometry(5.7, 0.4, 6, 32), goldM, 0, 52, kz, 0, { rx: Math.PI / 2, ot: 0.04 });
    for (let i = 0; i < 6; i++) for (const f of [0, 1]) this.piece(g, new THREE.PlaneGeometry(1.4, 2.6), winM, -15 + i * 6, 6 + f * 8, kz + 13.03, 0, { outline: false, shadow: false });
    this.piece(g, new THREE.PlaneGeometry(4.5, 6), toonMat({ map: T.doorTex() }), 0, 3, kz + 13.04, 0, { outline: false, shadow: false });
    { const [px, pz] = wp(0, kz); this.collideBox(px, pz, 22, 15, ry, { h: 40 }); }
    this.place(g, x, y, z, ry);
    return { gate: wp(0, D / 2 + 6), keepFront: wp(0, kz + 18) };
  }
  // finalise: merge static meshes per material, add outlines
  batch() {
    const groups = new Map();
    this.root.updateMatrixWorld(true);
    const keep = [];
    this.root.traverse((o) => {
      if (!o.isMesh || o.userData.noBatch) return;
      if (Array.isArray(o.material) || !(o.material.isMeshToonMaterial)) { keep.push(o); return; }
      const key = o.material.uuid + (o.userData.outline ? '_o' + o.userData.ot : '') + (o.castShadow ? 's' : '');
      if (!groups.has(key)) groups.set(key, { mat: o.material, geos: [], outline: o.userData.outline, ot: o.userData.ot, shadow: o.castShadow });
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(o.matrixWorld);
      groups.get(key).geos.push(geo);
    });
    const out = new THREE.Group(); out.name = 'static';
    for (const gp of groups.values()) {
      const geo = mergeGeometries(gp.geos); if (!geo) continue;
      const m = new THREE.Mesh(geo, gp.mat); m.castShadow = gp.shadow; m.receiveShadow = true; out.add(m);
      if (gp.outline) { const o = new THREE.Mesh(hullGeometry(geo), outlineMat(0x2a1f2b, gp.ot)); o.raycast = () => {}; out.add(o); }
    }
    // keep non-toon meshes (water, portals, multi-material signs) as they are
    for (const k of keep) { const wm = k.matrixWorld.clone(); k.parent.remove(k); k.matrix.copy(wm); k.matrix.decompose(k.position, k.quaternion, k.scale); out.add(k); if (Array.isArray(k.material) && k.userData.outline) addOutline(k, k.userData.ot); }
    return out;
  }
}
