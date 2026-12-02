// Medieval town architecture, landmarks (spire, gates) and props. Built from simple solids + procedural textures,
// then batched per material so a whole town costs only a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, addOutline, hullGeometry, outlineMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { RNG, shadeOf } from '../core/util.js';

// box with UVs scaled to world size (1 texture tile = `tile` metres)
export function box(w, h, d, tile = 4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}
function cyl(r0, r1, h, seg = 12, tile = 4) {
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
  collideCircle(x, z, r, camH = 0) { this.colliders.push({ t: 'c', x, z, r, h: camH }); }

  house(x, y, z, ry, o = {}) {
    const th = this.theme; const g = new THREE.Group();
    const w = o.w || 7, d = o.d || 6, h = o.h || 4.2, floors = o.floors || 1;
    const H = h * floors;
    const wallM = toonMat({ map: T.plasterTimber(o.wall || th.wall, th.beam) });
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    const roofCol = o.roof || th.roofs[this.rng.int(0, th.roofs.length - 1)];
    const roofM = toonMat({ map: T.roofTiles(roofCol) });
    this.piece(g, box(w + 0.3, 1.0, d + 0.3, 3), stoneM, 0, 0.5, 0);
    this.piece(g, box(w, H, d, 4.2), wallM, 0, 1 + H / 2 - 0.02, 0);
    const rh = o.roofH || w * 0.42;
    const { roof, gable } = gableRoof(d, w, rh, 0.6);
    this.piece(g, roof, roofM, 0, 1 + H, 0, Math.PI / 2, { ot: 0.06 });
    this.piece(g, gable, wallM, 0, 1 + H, 0, Math.PI / 2, { outline: false });
    const doorM = toonMat({ map: T.doorTex(), noCache: false });
    const winM = toonMat({ map: T.windowTex(), emissive: 0x2a1a00 });
    this.piece(g, new THREE.PlaneGeometry(1.5, 2.3), doorM, o.doorX || 0, 1 + 1.15, d / 2 + 0.03, 0, { outline: false, shadow: false });
    for (let f = 0; f < floors; f++) for (const wx of [-w * 0.3, w * 0.3]) { if (f === 0 && Math.abs(wx - (o.doorX || 0)) < 1.3) continue; this.piece(g, new THREE.PlaneGeometry(1.1, 1.3), winM, wx, 1 + f * h + 2.2, d / 2 + 0.03, 0, { outline: false, shadow: false }); }
    for (let f = 0; f < floors; f++) for (const s of [-1, 1]) this.piece(g, new THREE.PlaneGeometry(1.1, 1.3), winM, s * (w / 2 + 0.03), 1 + f * h + 2.2, 0, s * Math.PI / 2, { outline: false, shadow: false });
    if (o.chimney !== false) { this.piece(g, box(0.9, rh + 1.4, 0.9, 2), stoneM, w * 0.25, 1 + H + rh * 0.5 + 0.2, -d * 0.2); }
    this.place(g, x, y, z, ry);
    this.collideBox(x, z, (w + 0.4) / 2, (d + 0.4) / 2, ry, { h: H + rh + 2 });
    return g;
  }
  sign(group, text, icon, color, x, y, z, ry = 0) {
    const tex = T.signTex(text, icon, color);
    const m = toonMat({ map: tex, noCache: true });
    const s = this.piece(group, new THREE.BoxGeometry(2.6, 0.98, 0.12), [m, m, m, m, m, m].map((mm, i) => (i === 4 || i === 5 ? mm : toonMat({ color: 0x3a2a22 }))), x, y, z, ry, { ot: 0.03 });
    return s;
  }
  guild(x, y, z, ry) {
    const g = this.house(0, 0, 0, 0, { w: 12, d: 9, h: 4.4, floors: 2, roof: '#3d5a9a', roofH: 4.6 });
    this.root.remove(g); this.colliders.pop();
    const stoneM = toonMat({ map: T.stoneBlocks(this.theme.stone) });
    // porch with pillars
    for (const px of [-3.2, 3.2]) this.piece(g, cyl(0.35, 0.3, 3.6, 10, 2), stoneM, px, 2.8, 5.6);
    const roofM = toonMat({ map: T.roofTiles('#3d5a9a') });
    const pr = gableRoof(3.4, 8.4, 1.3, 0.3); this.piece(g, pr.roof, roofM, 0, 4.6, 5.4, 0);
    this.sign(g, '冒険者ギルド', 'crest', '#2f4a8a', 0, 6.1, 4.62);
    const banner = toonMat({ map: T.bannerTex('#2f4a8a'), side: THREE.DoubleSide, noCache: true });
    for (const bx of [-5, 5]) this.piece(g, new THREE.PlaneGeometry(1.2, 3), banner, bx, 6.6, 4.56, 0, { outline: false });
    this.place(g, x, y, z, ry);
    this.collideBox(x, z, 6.3, 4.8, ry, { h: 14 });
    return g;
  }
  smithy(x, y, z, ry) {
    const th = this.theme; const g = new THREE.Group();
    const stoneM = toonMat({ map: T.stoneBlocks(shadeOf(th.stone, 0.06), 'dark') });
    const roofM = toonMat({ map: T.roofTiles('#7a4a3a') });
    const woodM = toonMat({ map: T.woodPlanks('#8a5a3a') });
    this.piece(g, box(8, 4.6, 7, 3), stoneM, 0, 2.3, -1.5);
    const r = gableRoof(7, 8, 3, 0.6); this.piece(g, r.roof, roofM, 0, 4.6, -1.5, Math.PI / 2, { ot: 0.06 }); this.piece(g, r.gable, stoneM, 0, 4.6, -1.5, Math.PI / 2, { outline: false });
    this.piece(g, box(1.4, 5, 1.4, 2), stoneM, 2.6, 6.4, -3);
    // open-front workshop canopy
    for (const px of [-3.6, 3.6]) this.piece(g, box(0.35, 3.4, 0.35, 2), woodM, px, 1.7, 3.4);
    const cr = gableRoof(4.2, 8, 1.1, 0.3); this.piece(g, cr.roof, roofM, 0, 3.4, 3.2, 0);
    // forge + anvil
    this.piece(g, box(2.2, 1.3, 1.6, 2), stoneM, -2.2, 0.65, 1.2);
    const fire = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 1.0), new THREE.MeshBasicMaterial({ color: 0xff8a3a })); fire.position.set(-2.2, 1.35, 1.2); g.add(fire);
    const anvilM = toonMat({ color: 0x4a4e58 });
    this.piece(g, box(0.5, 0.6, 0.5, 1), woodM, 1.2, 0.3, 2.0);
    this.piece(g, box(1.1, 0.35, 0.5, 1), anvilM, 1.2, 0.78, 2.0);
    this.sign(g, '鍛冶屋', 'hammer', '#7a3a2a', 0, 4.9, 5.3 - 0.0);
    this.anims.push({ type: 'forge', pos: new THREE.Vector3(-2.2, 1.5, 1.2), group: g });
    this.place(g, x, y, z, ry);
    this.collideBox(x - Math.sin(ry) * -1.5, z - Math.cos(ry) * -1.5, 4.2, 3.7, ry, { h: 12 });
    // forge collider
    const fx = x + Math.cos(ry) * -2.2 + Math.sin(ry) * 1.2, fz = z - Math.sin(ry) * -2.2 + Math.cos(ry) * 1.2;
    this.collideCircle(fx, fz, 1.2);
    return g;
  }
  shop(x, y, z, ry) {
    const g = this.house(0, 0, 0, 0, { w: 8, d: 6.5, h: 4.2, roof: '#c87a3a', chimney: false });
    this.root.remove(g); this.colliders.pop();
    const woodM = toonMat({ map: T.woodPlanks('#9a6a45') });
    const awnA = toonMat({ color: 0xe8505a }), awnB = toonMat({ color: 0xfff4e0 });
    for (let i = 0; i < 6; i++) this.piece(g, box(1.33, 0.12, 2.4, 1), i % 2 ? awnB : awnA, -3.33 + i * 1.33, 3.5, 4.3, 0, { rx: 0.35, ot: 0.03 });
    this.piece(g, box(6, 1.1, 1.2, 2), woodM, 0, 0.55, 4.2);
    // goods on the counter
    const colors = [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050];
    for (let i = 0; i < 6; i++) { const b = this.piece(g, new THREE.CylinderGeometry(0.16, 0.2, 0.42, 8), toonMat({ color: colors[i % 4] }), -2.3 + i * 0.9, 1.32, 4.1, 0, { ot: 0.02 }); b.castShadow = false; }
    this.sign(g, 'よろず屋', 'potion', '#8a3a4a', 0, 5.6, 3.35);
    this.place(g, x, y, z, ry);
    this.collideBox(x, z, 4.2, 3.5, ry, { h: 10 });
    this.collideBox(x + Math.sin(ry) * 4.2, z + Math.cos(ry) * 4.2, 3.1, 0.7, ry, { h: 2, camera: false });
    return g;
  }
  inn(x, y, z, ry) {
    const g = this.house(0, 0, 0, 0, { w: 10, d: 7, h: 4.2, floors: 2, roof: '#5a8a4a' });
    this.root.remove(g); this.colliders.pop();
    this.sign(g, '宿屋', 'bed', '#3a6a4a', 0, 4.4, 3.62);
    this.place(g, x, y, z, ry);
    this.collideBox(x, z, 5.2, 3.7, ry, { h: 14 });
    return g;
  }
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
    const baseR = opts.r || 20;
    this.piece(g, new THREE.CylinderGeometry(baseR + 2.5, baseR + 4, 2.2, 40), baseM, 0, 1.1, 0, 0, { ot: 0.08 });
    this.piece(g, new THREE.CylinderGeometry(baseR, baseR + 1, 16, 40), baseM, 0, 9, 0, 0, { ot: 0.08 });
    this.piece(g, new THREE.TorusGeometry(baseR + 0.2, 0.7, 6, 48), goldM, 0, 17, 0, 0, { rx: Math.PI / 2, ot: 0.06 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - entranceAngle), Math.cos(a - entranceAngle))) < 0.3) continue; this.piece(g, box(2.2, 20, 3.4, 4), baseM, Math.cos(a) * (baseR + 0.8), 10, Math.sin(a) * (baseR + 0.8), -a, { ot: 0.06 }); }
    const shaftR = baseR * 0.72;
    this.piece(g, new THREE.CylinderGeometry(shaftR * 0.86, shaftR, 300, 36, 1, true), shaftM, 0, 18 + 150, 0, 0, { ot: 0.1, shadow: true });
    for (let k = 1; k < 8; k++) this.piece(g, new THREE.TorusGeometry(shaftR * (1 - k * 0.018) + 0.3, 0.9, 6, 48), goldM, 0, 18 + k * 36, 0, 0, { rx: Math.PI / 2, ot: 0.08 });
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
      const ring = new THREE.Mesh(new THREE.TorusGeometry(shaftR + 8 + k * 5, 0.5, 6, 64), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.55 }));
      ring.position.y = 60 + k * 40; ring.rotation.x = Math.PI / 2 + (k - 1) * 0.12; g.add(ring);
      this.anims.push({ type: 'ring', mesh: ring, speed: 0.05 + k * 0.03 });
    }
    this.place(g, x, y, z, 0);
    this.collideCircle(x, z, baseR + 3.5, 300);
    return { group: g, entrance: [x + ex * (baseR + 4), z + ez * (baseR + 4)] };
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
