// Enterable service buildings (v2.10): the guild, the smithy, the general store and the inn are hollow shells with an
// open doorway and a furnished room inside, so the player walks straight in from the plaza with no loading screen.
// Each shell is batched on its own (it is hidden while the camera is inside it); all rooms share one batch.
// Local frame of a building: x = width, z = depth, +z = the front with the door; the floor is at ground level.
import * as THREE from 'three';
import { Builder, box, cyl, gableRoof } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { shadeOf, lightOf } from '../core/util.js';

const T_WALL = 0.36; // wall thickness
const glowMat = (c) => new THREE.MeshBasicMaterial({ color: c });
const lampM = () => toonMat({ color: 0xffe7a8, emissive: 0xffc860, emissiveIntensity: 0.95 });

export class Halls {
  constructor(theme, rng) {
    this.theme = theme; this.rng = rng; this.inner = new Builder(theme, rng);
    this.list = []; this.rooms = []; this.flames = []; this.patrons = []; this.spots = {}; this.interact = []; this.foot = [];
  }
  // ------------------------------------------------------------------ the hollow shell + the room's walls, floor and ceiling
  hall(name, x, z, ry, o) {
    const th = this.theme, BS = new Builder(th, this.rng), BI = this.inner;
    const w = o.w, d = o.d, t = T_WALL, h1 = o.h, H = o.H || h1, rh = o.roofH, dw = o.door.w, dh = o.door.h, dx = o.door.x || 0;
    const iw = w / 2 - t, id = d / 2 - t, ceil = h1, top = H + rh;
    const gs = new THREE.Group(), gi = new THREE.Group();
    const S = (g, geo, m, px, py, pz, r = 0, op = {}) => BS.piece(g, geo, m, px, py, pz, r, op);
    const I = (geo, m, px, py, pz, r = 0, op = {}) => BI.piece(gi, geo, m, px, py, pz, r, { shadow: false, ...op });
    const wallM = o.stoneShell ? toonMat({ map: T.stoneBlocks(o.stone || shadeOf(th.stone, 0.06), 'dark') }) : toonMat({ map: T.plasterTimber(o.wall || th.wall, th.beam) });
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    const roofM = toonMat({ map: T.roofTiles(o.roof) });
    const frameM = toonMat({ map: T.woodPlanks('#6a4a32') });
    // --- shell walls (front split around the doorway)
    const fl = dx - dw / 2 + w / 2, fr = w / 2 - (dx + dw / 2);
    S(gs, box(w, H, t, 4.2), wallM, 0, H / 2, -d / 2 + t / 2);
    for (const s of [-1, 1]) S(gs, box(t, H, d - 2 * t, 4.2), wallM, s * (w / 2 - t / 2), H / 2, 0);
    S(gs, box(fl, H, t, 4.2), wallM, -w / 2 + fl / 2, H / 2, d / 2 - t / 2);
    S(gs, box(fr, H, t, 4.2), wallM, w / 2 - fr / 2, H / 2, d / 2 - t / 2);
    S(gs, box(dw, H - dh, t, 4.2), wallM, dx, dh + (H - dh) / 2, d / 2 - t / 2);
    // stone footing around the outside
    S(gs, box(w + 0.24, 0.5, 0.22, 3), stoneM, 0, 0.25, -d / 2, 0, { ot: 0.03 });
    for (const s of [-1, 1]) S(gs, box(0.22, 0.5, d + 0.24, 3), stoneM, s * w / 2, 0.25, 0, 0, { ot: 0.03 });
    { const a0 = -w / 2 - 0.12, a1 = dx - dw / 2 - 0.2, b0 = dx + dw / 2 + 0.2, b1 = w / 2 + 0.12; S(gs, box(a1 - a0, 0.5, 0.22, 3), stoneM, (a0 + a1) / 2, 0.25, d / 2, 0, { ot: 0.03 }); S(gs, box(b1 - b0, 0.5, 0.22, 3), stoneM, (b0 + b1) / 2, 0.25, d / 2, 0, { ot: 0.03 }); }
    if (H > h1) S(gs, box(w + 0.16, 0.22, d + 0.16, 2), frameM, 0, h1 + 0.1, 0, 0, { ot: 0.03 }); // floor band between the storeys
    // roof (ridge along x) and gables
    const { roof, gable } = gableRoof(d, w, rh, 0.6);
    S(gs, roof, roofM, 0, H, 0, Math.PI / 2, { ot: 0.06 });
    S(gs, gable, wallM, 0, H, 0, Math.PI / 2, { outline: false });
    if (o.chimney) { const [cx, cz] = o.chimney; S(gs, box(1.1, rh + 2.2, 1.1, 2), stoneM, cx, H + rh * 0.5 + 0.3, cz); }
    // doorway: frame, step, two leaves swung open into the room
    for (const s of [-1, 1]) S(gs, box(0.22, dh + 0.12, t + 0.14, 1), frameM, dx + s * (dw / 2 + 0.11), (dh + 0.12) / 2, d / 2 - t / 2, 0, { ot: 0.03 });
    S(gs, box(dw + 0.7, 0.26, t + 0.16, 1), frameM, dx, dh + 0.13, d / 2 - t / 2, 0, { ot: 0.03 });
    S(gs, box(dw + 0.8, 0.1, 1.0, 1.5), stoneM, dx, 0.05, d / 2 + 0.45, 0, { ot: 0.025 });
    const doorM = toonMat({ map: T.doorTex() });
    for (const s of [-1, 1]) S(gs, box(0.08, dh - 0.08, dw / 2 - 0.04, 1), doorM, dx + s * (dw / 2 - 0.07), (dh - 0.08) / 2, id - dw / 4 - 0.02, 0, { ot: 0.025 });
    // windows: outside glow panes and sills; inside daylight panes with frames
    const winM = toonMat({ map: T.windowTex(), emissive: 0x2a1a00 });
    const paneM = toonMat({ color: 0xd4eafb, emissive: 0x9fc8ea, emissiveIntensity: 0.85 });
    const wallAt = (side, u, off) => side === 'f' ? [u, d / 2 + off, 0] : side === 'b' ? [u, -d / 2 - off, Math.PI] : side === 'l' ? [-w / 2 - off, u, -Math.PI / 2] : [w / 2 + off, u, Math.PI / 2];
    const inAt = (side, u, off) => side === 'f' ? [u, id - off, Math.PI] : side === 'b' ? [u, -id + off, 0] : side === 'l' ? [-iw + off, u, Math.PI / 2] : [iw - off, u, -Math.PI / 2];
    for (const [side, u, y, ww, wh, upper] of o.win || []) {
      const [px, pz, r] = wallAt(side, u, 0.03);
      const g = new THREE.Group(); g.position.set(px, y, pz); g.rotation.y = r; gs.add(g);
      S(g, new THREE.PlaneGeometry(ww, wh), winM, 0, 0, 0, 0, { outline: false, shadow: false });
      S(g, box(ww + 0.3, 0.12, 0.24, 1), frameM, 0, -wh / 2 - 0.06, 0.1, 0, { ot: 0.02 });
      if (upper) continue;
      const [qx, qz, q] = inAt(side, u, 0.075);
      const gw = new THREE.Group(); gw.position.set(qx, y, qz); gw.rotation.y = q; gi.add(gw);
      BI.piece(gw, new THREE.PlaneGeometry(ww, wh), paneM, 0, 0, 0, 0, { outline: false, shadow: false });
      for (const s of [-1, 1]) { BI.piece(gw, box(ww + 0.24, 0.12, 0.1, 1), frameM, 0, s * (wh / 2 + 0.06), 0.02, 0, { shadow: false, ot: 0.02 }); BI.piece(gw, box(0.12, wh, 0.1, 1), frameM, s * (ww / 2 + 0.06), 0, 0.02, 0, { shadow: false, ot: 0.02 }); }
      BI.piece(gw, box(0.06, wh, 0.05, 1), frameM, 0, 0, 0.02, 0, { shadow: false, outline: false }); BI.piece(gw, box(ww, 0.06, 0.05, 1), frameM, 0, wh * 0.08, 0.02, 0, { shadow: false, outline: false });
    }
    // --- room: floor, wall linings (wainscot + plaster or stone), beamed ceiling
    const inWallM = o.inWallM || toonMat({ map: T.plasterTimber(lightOf(o.wall || th.wall, 0.03), th.beam) });
    const wainM = toonMat({ map: T.woodPlanks(o.wain || '#7a5236') }), beamM = toonMat({ map: T.woodPlanks('#5a3c2a') });
    const floorM = o.floorM || toonMat({ map: T.woodPlanks(o.floor || '#a47a50') }), ceilM = toonMat({ map: T.woodPlanks(o.ceilC || '#8a6242') });
    I(box(2 * iw, 0.1, 2 * id, 2), floorM, 0, 0.05, 0, 0, { outline: false });
    I(box(dw, 0.1, t + 0.04, 1.5), stoneM, dx, 0.05, d / 2 - t / 2, 0, { outline: false });
    const wy = o.wainscot === 0 ? 0 : 1.15;
    const segs = [[-iw, iw, 'x', -id, 1], [-id + 0.1, id - 0.1, 'z', -iw, 1], [-id + 0.1, id - 0.1, 'z', iw, -1], [-iw + 0.1, dx - dw / 2, 'x', id, -1], [dx + dw / 2, iw - 0.1, 'x', id, -1]];
    const lining = (a, b, ax, at, n, y0, y1, thk, m, op) => { const L = b - a, c = (a + b) / 2, off = at + n * thk / 2, hh = y1 - y0; if (L <= 0.01 || hh <= 0.01) return; if (ax === 'x') I(box(L, hh, thk, 3), m, c, (y0 + y1) / 2, off, 0, op); else I(box(thk, hh, L, 3), m, off, (y0 + y1) / 2, c, 0, op); };
    for (const [a, b, ax, at, n] of segs) {
      lining(a, b, ax, at, n, wy, ceil, 0.06, inWallM, { outline: false });
      if (wy) { lining(a, b, ax, at, n, 0, wy, 0.1, wainM, { outline: false }); lining(a, b, ax, at, n, wy - 0.03, wy + 0.07, 0.14, beamM, { ot: 0.015 }); }
    }
    lining(dx - dw / 2, dx + dw / 2, 'x', id, -1, dh, ceil, 0.06, inWallM, { outline: false });
    const hole = o.hole; // [x0, x1, z0, z1]: a stairwell opening in the ceiling
    const ceilBox = (x0, x1, z0, z1) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) I(box(x1 - x0, 0.14, z1 - z0, 2.5), ceilM, (x0 + x1) / 2, ceil + 0.07, (z0 + z1) / 2, 0, { outline: false }); };
    if (hole) { ceilBox(-iw, hole[0], -id, id); ceilBox(hole[1], iw, -id, id); ceilBox(hole[0], hole[1], -id, hole[2]); ceilBox(hole[0], hole[1], hole[3], id); I(box(hole[1] - hole[0] + 0.4, 0.1, hole[3] - hole[2] + 0.4, 2), toonMat({ color: 0x1c1612 }), (hole[0] + hole[1]) / 2, ceil + 1.9, (hole[2] + hole[3]) / 2, 0, { outline: false }); }
    else ceilBox(-iw, iw, -id, id);
    const nb = Math.max(2, Math.round(w / 2.6));
    for (let i = 1; i < nb; i++) { const bx = -iw + (2 * iw) * i / nb; if (hole && bx > hole[0] - 0.2 && bx < hole[1] + 0.2) continue; I(box(0.24, 0.3, 2 * id, 1), beamM, bx, ceil - 0.15, 0, 0, { ot: 0.02 }); }
    // --- colliders: walls (movement + camera), the lintel and the ceiling (camera only)
    const C = (lx, lz, hx, hz, op) => { const [cx, cz] = BS.lw(x, z, ry, lx, lz); BS.collideBox(cx, cz, hx, hz, ry, op); };
    const k = 0.14;
    C(0, -d / 2 + t / 2, w / 2, t / 2 + k, { h: top });
    for (const s of [-1, 1]) C(s * (w / 2 - t / 2), 0, t / 2 + k, d / 2, { h: top });
    C(-w / 2 + fl / 2, d / 2 - t / 2, fl / 2, t / 2 + k, { h: top });
    C(w / 2 - fr / 2, d / 2 - t / 2, fr / 2, t / 2 + k, { h: top });
    C(dx, d / 2 - t / 2, dw / 2, t / 2 + k, { y0: dh - 0.1, h: top - dh + 0.1, move: false });
    C(0, 0, iw, id, { y0: ceil - 0.3, h: 40, move: false });
    BS.place(gs, x, 0, z, ry);
    const L = (lx, lz) => BS.lw(x, z, ry, lx, lz);
    const room = { name, x, z, ry, c: Math.cos(ry), s: Math.sin(ry), hw: iw, hd: id, w, d, ceil, top, dx, dw, door: L(dx, d / 2), doorIn: L(dx, id - 1.2), doorOut: L(dx, d / 2 + 1.6), light: [...L(o.lightAt ? o.lightAt[0] : 0, o.lightAt ? o.lightAt[1] : 0), ceil - 0.7], lightC: o.lightC || 0xffc890, shell: null };
    const hb = { name, BS, gs, gi, room, x, z, ry, w, d, iw, id, ceil, L };
    this.list.push(hb); this.rooms.push(room); this.foot.push({ x, z, hx: w / 2, hz: d / 2, a: -ry });
    return hb;
  }
  finish(hb) { this.inner.place(hb.gi, hb.x, 0, hb.z, hb.ry); }
  // ------------------------------------------------------------------ furniture (local coords of the hall `hb`)
  P(hb, geo, m, lx, ly, lz, r = 0, op = {}) { return this.inner.piece(hb.gi, geo, m, lx, ly, lz, r, { shadow: false, ...op }); }
  col(hb, lx, lz, hx, hz, rr = 0, h = 2.2) { const [cx, cz] = hb.L(lx, lz); this.inner.collideBox(cx, cz, hx, hz, hb.ry + rr, { h, camera: false }); }
  colC(hb, lx, lz, r) { const [cx, cz] = hb.L(lx, lz); this.inner.collideCircle(cx, cz, r); }
  sub(hb, lx, ly, lz, rr = 0) { const g = new THREE.Group(); g.position.set(lx, ly, lz); g.rotation.y = rr; hb.gi.add(g); return g; }
  Q(g, geo, m, x, y, z, r = 0, op = {}) { return this.inner.piece(g, geo, m, x, y, z, r, { shadow: false, ...op }); }
  counter(hb, lx, lz, len, rr = 0, dep = 0.85) {
    const g = this.sub(hb, lx, 0, lz, rr);
    this.Q(g, box(len, 1.0, dep, 1.5), toonMat({ map: T.woodPlanks('#7a5236') }), 0, 0.5, 0);
    this.Q(g, box(len + 0.14, 0.09, dep + 0.16, 1.5), toonMat({ map: T.woodPlanks('#c0905e') }), 0, 1.04, 0, 0, { ot: 0.025 });
    for (let i = 0; i <= Math.floor(len / 1.4); i++) this.Q(g, box(0.1, 0.86, 0.04, 1), toonMat({ map: T.woodPlanks('#5a3c2a') }), -len / 2 + 0.2 + i * (len - 0.4) / Math.max(1, Math.floor(len / 1.4)), 0.47, dep / 2 + 0.02, 0, { outline: false });
    this.col(hb, lx, lz, len / 2 + 0.07, dep / 2 + 0.08, rr, 1.2);
    return g;
  }
  // wall shelf with rows of goods; front faces local +z of the shelf (rotate with rr)
  shelf(hb, lx, lz, len, hgt, rr = 0, kind = 'bottles') {
    const g = this.sub(hb, lx, 0, lz, rr), wd = toonMat({ map: T.woodPlanks('#6e4a30') }), rng = this.rng;
    this.Q(g, box(len, hgt, 0.06, 2), wd, 0, hgt / 2, -0.2);
    for (const s of [-1, 1]) this.Q(g, box(0.08, hgt, 0.46, 1), wd, s * (len / 2 - 0.04), hgt / 2, 0);
    const rows = Math.max(2, Math.round(hgt / 0.62));
    const cols = { bottles: [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050, 0xb070e0, 0x7fd8d0], books: [0x8a3a3a, 0x3a5a8a, 0x5a7a3a, 0x8a6a2a, 0x4a3a5a], goods: [0xc8a070, 0x9a6a45, 0xe0d0a8, 0x7a8a5a] }[kind] || [0xcccccc];
    const mats = cols.map((c) => toonMat({ color: c }));
    for (let r = 0; r < rows; r++) {
      const y = 0.12 + r * (hgt - 0.2) / rows; this.Q(g, box(len - 0.1, 0.05, 0.44, 1), wd, 0, y, 0, 0, { ot: 0.015 });
      if (r === 0 && kind !== 'books') continue;
      let u = -len / 2 + 0.18;
      while (u < len / 2 - 0.2) {
        const m = mats[rng.int(0, mats.length - 1)];
        if (kind === 'bottles') { const hh = rng.range(0.2, 0.32), rr2 = rng.range(0.06, 0.09); this.Q(g, cyl(rr2, rr2 * 0.9, hh, 7, 1), m, u, y + 0.03 + hh / 2, rng.range(-0.06, 0.08), 0, { ot: 0.012 }); this.Q(g, new THREE.CylinderGeometry(0.025, 0.035, 0.08, 5), mats[0] === m ? mats[1] : mats[0], u, y + 0.07 + hh, 0, 0, { outline: false }); u += rr2 * 2 + rng.range(0.05, 0.14); }
        else if (kind === 'books') { const bw = rng.range(0.06, 0.11), bh = rng.range(0.26, 0.38); this.Q(g, box(bw, bh, 0.3, 1), m, u, y + 0.03 + bh / 2, 0, 0, { rz: rng.chance(0.15) ? 0.25 : 0, ot: 0.01 }); u += bw + 0.01 + (rng.chance(0.1) ? 0.2 : 0); }
        else { const s = rng.range(0.22, 0.34); this.Q(g, rng.chance(0.5) ? box(s, s * 0.8, s, 1) : cyl(s * 0.5, s * 0.45, s * 0.9, 8, 1), m, u + s / 2, y + 0.03 + s * 0.42, 0, rng.range(-0.3, 0.3), { ot: 0.015 }); u += s + rng.range(0.06, 0.16); }
      }
    }
    this.col(hb, lx, lz, len / 2, 0.28, rr, 2.4);
    return g;
  }
  table(hb, lx, lz, len = 1.9, dep = 0.95, rr = 0, benches = true, items = 'mugs') {
    const g = this.sub(hb, lx, 0, lz, rr), wd = toonMat({ map: T.woodPlanks('#9a6a45') }), dk = toonMat({ map: T.woodPlanks('#6e4a30') });
    this.Q(g, box(len, 0.1, dep, 1.5), wd, 0, 0.8, 0, 0, { ot: 0.025 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.Q(g, box(0.1, 0.76, 0.1, 1), dk, sx * (len / 2 - 0.12), 0.38, sz * (dep / 2 - 0.12), 0, { ot: 0.015 });
    if (benches) for (const sz of [-1, 1]) { this.Q(g, box(len, 0.08, 0.34, 1.5), wd, 0, 0.46, sz * (dep / 2 + 0.32), 0, { ot: 0.02 }); for (const sx of [-1, 1]) this.Q(g, box(0.08, 0.42, 0.28, 1), dk, sx * (len / 2 - 0.15), 0.21, sz * (dep / 2 + 0.32), 0, { outline: false }); }
    // mugs and a plate
    const mug = toonMat({ color: 0xb08a5a }), foam = toonMat({ color: 0xfff6e0 }), steel = toonMat({ color: 0xd8dee8 }), grip = toonMat({ color: 0x5a3a2a });
    if (items === 'mugs') for (let i = 0; i < 3; i++) { const ux = (i - 1) * len * 0.3 + this.rng.range(-0.1, 0.1), uz = this.rng.range(-0.2, 0.2); this.Q(g, cyl(0.07, 0.07, 0.16, 8, 1), mug, ux, 0.93, uz, 0, { ot: 0.012 }); this.Q(g, new THREE.CylinderGeometry(0.065, 0.065, 0.03, 8), foam, ux, 1.02, uz, 0, { outline: false }); }
    else if (items === 'weapons') for (let i = 0; i < 3; i++) { const uz = (i - 1) * dep * 0.28; this.Q(g, box(len * 0.55, 0.025, 0.08, 1), steel, 0.1, 0.87, uz, 0, { ot: 0.01 }); this.Q(g, box(0.06, 0.05, 0.32, 1), grip, -len * 0.18, 0.88, uz, 0, { outline: false }); this.Q(g, box(0.26, 0.05, 0.06, 1), grip, -len * 0.33, 0.88, uz, 0, { outline: false }); }
    else if (items === 'goods') { const cs = [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050]; for (let i = 0; i < 5; i++) { const ux = -len / 2 + 0.3 + i * (len - 0.6) / 4; this.Q(g, cyl(0.08, 0.1, 0.26, 7, 1), toonMat({ color: cs[i % 4] }), ux, 0.98, this.rng.range(-0.2, 0.2), 0, { ot: 0.012 }); } this.Q(g, box(0.5, 0.3, 0.4, 1), toonMat({ map: T.woodPlanks('#b07a4a') }), len * 0.25, 1.0, 0.1, 0.3, { ot: 0.015 }); }
    else if (items === 'tools') { const iron = toonMat({ color: 0x4a4e58 }); for (let i = 0; i < 4; i++) { const ux = -len / 2 + 0.35 + i * (len - 0.7) / 3; this.Q(g, box(0.07, 0.05, 0.42, 1), grip, ux, 0.88, 0.05, 0.3 * (i - 1.5), { outline: false }); this.Q(g, box(0.2, 0.1, 0.1, 1), iron, ux, 0.9, -0.17, 0.3 * (i - 1.5), { outline: false }); } }
    this.col(hb, lx, lz, len / 2 + 0.02, benches ? dep / 2 + 0.5 : dep / 2 + 0.05, rr, 1);
    return g;
  }
  roundTable(hb, lx, lz, r = 0.75) {
    const g = this.sub(hb, lx, 0, lz), wd = toonMat({ map: T.woodPlanks('#9a6a45') }), dk = toonMat({ map: T.woodPlanks('#6e4a30') });
    this.Q(g, cyl(r, r, 0.1, 18, 1.5), wd, 0, 0.8, 0, 0, { ot: 0.025 }); this.Q(g, cyl(0.1, 0.14, 0.76, 8, 1), dk, 0, 0.38, 0); this.Q(g, cyl(0.4, 0.45, 0.06, 12, 1), dk, 0, 0.03, 0, 0, { outline: false });
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, sx = Math.cos(a) * (r + 0.45), sz = Math.sin(a) * (r + 0.45); this.Q(g, cyl(0.2, 0.2, 0.08, 10, 1), wd, sx, 0.46, sz, 0, { ot: 0.02 }); this.Q(g, cyl(0.05, 0.07, 0.42, 6, 1), dk, sx, 0.21, sz, 0, { outline: false }); }
    const mug = toonMat({ color: 0xb08a5a }); this.Q(g, cyl(0.07, 0.07, 0.16, 8, 1), mug, 0.2, 0.93, 0.1, 0, { ot: 0.012 }); this.Q(g, cyl(0.07, 0.07, 0.16, 8, 1), mug, -0.25, 0.93, -0.05, 0, { ot: 0.012 });
    this.colC(hb, lx, lz, r + 0.1);
    return g;
  }
  chandelier(hb, lx, lz, y, r = 0.7) {
    const g = this.sub(hb, lx, y, lz), iron = toonMat({ color: 0x3a3440 }), lm = lampM();
    const ring = this.Q(g, new THREE.TorusGeometry(r, 0.05, 6, 20), iron, 0, 0, 0, 0, { rx: Math.PI / 2, ot: 0.015 }); void ring;
    this.Q(g, new THREE.CylinderGeometry(0.025, 0.025, hb.ceil - y, 4), iron, 0, (hb.ceil - y) / 2, 0, 0, { outline: false });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; this.Q(g, cyl(0.045, 0.045, 0.16, 6, 1), toonMat({ color: 0xf6efdc }), Math.cos(a) * r, 0.1, Math.sin(a) * r, 0, { outline: false }); this.Q(g, new THREE.SphereGeometry(0.06, 6, 4), lm, Math.cos(a) * r, 0.22, Math.sin(a) * r, 0, { outline: false }); }
  }
  // wall sconce at a wall position (side + u along that wall)
  sconce(hb, side, u, y = 2.5) {
    const { iw, id } = hb; const [px, pz, r] = side === 'b' ? [u, -id + 0.06, 0] : side === 'f' ? [u, id - 0.06, Math.PI] : side === 'l' ? [-iw + 0.06, u, Math.PI / 2] : [iw - 0.06, u, -Math.PI / 2];
    const g = this.sub(hb, px, y, pz, r); const iron = toonMat({ color: 0x3a3440 });
    this.Q(g, box(0.16, 0.3, 0.06, 1), iron, 0, 0, 0.03, 0, { outline: false }); this.Q(g, box(0.06, 0.06, 0.3, 1), iron, 0, -0.08, 0.18, 0, { outline: false });
    this.Q(g, box(0.2, 0.26, 0.2, 1), lampM(), 0, 0.06, 0.34, 0, { ot: 0.015 });
  }
  rug(hb, lx, lz, w, d, color, rr = 0) { this.P(hb, box(w, 0.02, d, 1), toonMat({ color }), lx, 0.11, lz, rr, { outline: false }); this.P(hb, box(w - 0.3, 0.022, d - 0.3, 1), toonMat({ color: lightOf('#' + color.toString(16).padStart(6, '0'), 0.12) }), lx, 0.112, lz, rr, { outline: false }); }
  banner(hb, lx, ly, lz, rr, color, bw = 1.2, bh = 2.8) { this.P(hb, new THREE.PlaneGeometry(bw, bh), toonMat({ map: T.bannerTex(color), side: THREE.DoubleSide, noCache: true }), lx, ly, lz, rr, { outline: false }); }
  barrel(hb, lx, lz) { const [cx, cz] = hb.L(lx, lz); this.inner.barrel(cx, 0.05, cz); }
  crate(hb, lx, lz, rr = 0, s = 1) { const [cx, cz] = hb.L(lx, lz); this.inner.crate(cx, 0.05, cz, hb.ry + rr, s); }
  // stone hearth against a wall: opening faces local +z of the group
  hearth(hb, lx, lz, rr, wide = 2.4, flue = true) {
    const g = this.sub(hb, lx, 0, lz, rr), st = toonMat({ map: T.stoneBlocks(shadeOf(this.theme.stone, 0.04), 'hearth') }), dark = toonMat({ color: 0x1e1612 });
    this.Q(g, box(wide, 1.7, 0.9, 2), st, 0, 0.85, 0); this.Q(g, box(wide * 0.6, 1.0, 0.2, 1), dark, 0, 0.62, 0.38, 0, { outline: false });
    this.Q(g, box(wide + 0.3, 0.16, 1.1, 1), toonMat({ map: T.woodPlanks('#5a3c2a') }), 0, 1.78, 0.08, 0, { ot: 0.02 });
    if (flue) this.Q(g, box(wide * 0.62, hb.ceil - 1.86, 0.7, 2), st, 0, 1.86 + (hb.ceil - 1.86) / 2, -0.1);
    for (let i = 0; i < 3; i++) this.Q(g, box(0.12, 0.12, 0.6, 1), toonMat({ color: 0x6a4a32 }), (i - 1) * 0.24, 0.24, 0.3, 0, { rz: 0.4 * (i - 1), outline: false });
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 6), glowMat(0xffa040)); fire.position.set(0, 0.5, 0.3); g.add(fire); this.flames.push(fire);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), glowMat(0xffe08a)); core.position.set(0, 0.42, 0.36); g.add(core); this.flames.push(core);
    this.inner.anims.push({ type: 'forge', pos: new THREE.Vector3(0, 0.7, 0.35), group: g, slow: true });
    this.col(hb, lx, lz, wide / 2 + 0.05, 0.5, rr, 3);
    return g;
  }
  stand(hb, lx, lz, rr) { // armour on a stand
    const g = this.sub(hb, lx, 0, lz, rr), wd = toonMat({ map: T.woodPlanks('#6e4a30') }), steel = toonMat({ color: 0xaeb6c4 }), dk = toonMat({ color: 0x6a7280 });
    this.Q(g, cyl(0.3, 0.34, 0.08, 10, 1), wd, 0, 0.04, 0); this.Q(g, cyl(0.04, 0.04, 1.2, 6, 1), wd, 0, 0.64, 0, 0, { outline: false });
    this.Q(g, cyl(0.26, 0.2, 0.62, 10, 1), steel, 0, 1.32, 0, 0, { ot: 0.02 }); for (const s of [-1, 1]) this.Q(g, new THREE.SphereGeometry(0.15, 8, 6), dk, s * 0.3, 1.58, 0, 0, { ot: 0.015 });
    this.Q(g, new THREE.SphereGeometry(0.16, 10, 8), steel, 0, 1.86, 0, 0, { ot: 0.015 });
    this.colC(hb, lx, lz, 0.4);
  }
  // weapons hung on a wall rack (front faces +z of the group)
  rack(hb, lx, lz, rr, len = 2.4, kinds = ['sword', 'sword', 'spear', 'axe', 'sword']) {
    const g = this.sub(hb, lx, 0, lz, rr), wd = toonMat({ map: T.woodPlanks('#5a3c2a') }), steel = toonMat({ color: 0xd8dee8 }), grip = toonMat({ color: 0x5a3a2a }), gold = toonMat({ color: 0xd9b24c });
    for (const y of [1.1, 2.1]) this.Q(g, box(len, 0.12, 0.1, 1), wd, 0, y, -0.12, 0, { ot: 0.015 });
    kinds.forEach((k, i) => {
      const u = -len / 2 + 0.3 + i * (len - 0.6) / Math.max(1, kinds.length - 1);
      if (k === 'sword') { this.Q(g, box(0.08, 1.15, 0.025, 1), steel, u, 1.5, -0.04, 0, { ot: 0.012 }); this.Q(g, box(0.34, 0.06, 0.06, 1), gold, u, 0.94, -0.04, 0, { outline: false }); this.Q(g, box(0.05, 0.28, 0.05, 1), grip, u, 0.78, -0.04, 0, { outline: false }); }
      else if (k === 'spear') { this.Q(g, cyl(0.03, 0.03, 2.3, 5, 1), grip, u, 1.35, -0.04, 0, { outline: false }); this.Q(g, new THREE.ConeGeometry(0.07, 0.36, 4), steel, u, 2.66, -0.04, 0, { ot: 0.012 }); }
      else { this.Q(g, cyl(0.03, 0.03, 1.3, 5, 1), grip, u, 1.4, -0.04, 0, { outline: false }); this.Q(g, box(0.36, 0.3, 0.04, 1), steel, u + 0.14, 1.92, -0.04, 0, { ot: 0.012 }); }
    });
    this.col(hb, lx, lz, len / 2, 0.22, rr, 2.4);
  }
  // ------------------------------------------------------------------ the four service buildings
  guild(x, z, ry) {
    const th = this.theme, w = 16, d = 12;
    const hb = this.hall('冒険者ギルド', x, z, ry, { w, d, h: 4.6, H: 8.8, roofH: 5.2, roof: '#3d5a9a', door: { w: 2.6, h: 3.3 }, chimney: [4.8, -2.4], lightAt: [0, 0.5],
      win: [['f', -5.2, 2.2, 1.4, 1.6], ['f', 5.2, 2.2, 1.4, 1.6], ['l', -2.6, 2.3, 1.2, 1.5], ['l', 2.6, 2.3, 1.2, 1.5], ['r', -2.6, 2.3, 1.2, 1.5], ['r', 2.6, 2.3, 1.2, 1.5], ['b', -5.2, 2.5, 1.2, 1.4], ['b', 5.2, 2.5, 1.2, 1.4],
        ...[-6.4, -3.4, 3.4, 6.4].map((u) => ['f', u, 6.7, 1.1, 1.3, true]), ...[-2.6, 2.6].flatMap((u) => [['l', u, 6.7, 1.1, 1.3, true], ['r', u, 6.7, 1.1, 1.3, true]]), ['b', -4.6, 6.7, 1.1, 1.3, true], ['b', 4.6, 6.7, 1.1, 1.3, true]] });
    const BS = hb.BS, gs = hb.gs, stoneM = toonMat({ map: T.stoneBlocks(th.stone) }), roofM = toonMat({ map: T.roofTiles('#3d5a9a') }), wallM = toonMat({ map: T.plasterTimber(th.wall, th.beam) }), wd = toonMat({ map: T.woodPlanks('#6a4a32') });
    // porch: two pillars and a small gabled roof over the door
    for (const s of [-1, 1]) { BS.piece(gs, cyl(0.3, 0.26, 3.7, 10, 2), stoneM, s * 2.3, 1.85, d / 2 + 2.4); BS.piece(gs, box(0.8, 0.3, 0.8, 1), stoneM, s * 2.3, 0.15, d / 2 + 2.4, 0, { ot: 0.025 }); const [px, pz] = hb.L(s * 2.3, d / 2 + 2.4); BS.collideCircle(px, pz, 0.36); }
    BS.piece(gs, box(5.2, 0.26, 0.32, 1), wd, 0, 3.6, d / 2 + 2.4, 0, { ot: 0.025 });
    const pr = gableRoof(5.4, 2.6, 1.1, 0.3); BS.piece(gs, pr.roof, roofM, 0, 3.72, d / 2 + 1.3, 0, { ot: 0.04 }); BS.piece(gs, pr.gable, wallM, 0, 3.72, d / 2 + 1.3, 0, { outline: false });
    BS.sign(gs, '冒険者ギルド', 'crest', '#2f4a8a', 0, 5.8, d / 2 + 0.1);
    const banner = toonMat({ map: T.bannerTex('#2f4a8a'), side: THREE.DoubleSide, noCache: true });
    for (const bx of [-5, 5]) BS.piece(gs, new THREE.PlaneGeometry(1.2, 3), banner, bx, 6.7, d / 2 + 0.05, 0, { outline: false });
    // inside: reception counter with Mira, the request board, tables for the adventurers
    const iw = hb.iw, id = hb.id;
    this.rug(hb, 0, 1.6, 2.4, 7.0, 0x3d5a9a);
    this.counter(hb, 0, -2.3, 6.4);
    this.spots.mira = { pos: hb.L(0, -3.35), face: hb.L(0, 3) };
    for (const s of [-1, 1]) this.shelf(hb, s * 3.1, -id + 0.26, 3.2, 2.6, 0, 'books');
    this.banner(hb, 0, 2.7, -id + 0.09, 0, '#2f4a8a', 1.6, 3.0);
    { // the request board on the left wall
      const g = this.sub(hb, -iw + 0.08, 0, 0.2, Math.PI / 2), wb = toonMat({ map: T.woodPlanks('#8a5a3a') }), paper = toonMat({ color: 0xf6efdc }), pin = toonMat({ color: 0xc8553d });
      this.Q(g, box(3.4, 1.9, 0.1, 2), wb, 0, 1.95, 0.05, 0, { ot: 0.02 }); this.Q(g, box(3.6, 0.14, 0.16, 1), toonMat({ map: T.woodPlanks('#5a3c2a') }), 0, 2.96, 0.07, 0, { ot: 0.015 });
      for (let i = 0; i < 7; i++) { const u = -1.35 + (i % 4) * 0.9 + (i >= 4 ? 0.45 : 0), v = i >= 4 ? 1.5 : 2.3; this.Q(g, new THREE.PlaneGeometry(0.55, 0.65), paper, u, v + (i % 2) * 0.08, 0.11, (i - 3) * 0.05, { outline: false }); this.Q(g, new THREE.SphereGeometry(0.03, 5, 4), pin, u, v + 0.28 + (i % 2) * 0.08, 0.13, 0, { outline: false }); }
      this.col(hb, -iw + 0.15, 0.2, 0.12, 1.7, 0, 3);
      this.interact.push({ id: 'board', type: 'board', pos: hb.L(-iw + 1.3, 0.2), r: 2.4, label: '掲示板' });
    }
    this.roundTable(hb, 4.6, 2.4, 0.8); this.roundTable(hb, 5.0, -1.0, 0.75);
    this.table(hb, -5.2, -3.6, 2.0, 0.95, Math.PI / 2);
    this.rack(hb, iw - 0.14, -4.0, -Math.PI / 2, 2.4);
    this.barrel(hb, 6.7, -4.9); this.barrel(hb, -6.8, 4.8); this.crate(hb, -6.7, 3.7, 0.2, 0.9);
    this.chandelier(hb, 0, 1.8, 3.4, 0.8); this.chandelier(hb, 4.8, 0.7, 3.55, 0.5);
    for (const [s, u] of [['l', -3.2], ['l', 3.6], ['r', 0.7], ['f', -3.0], ['f', 3.0], ['b', -1.2], ['b', 1.2]]) this.sconce(hb, s, u, 2.6);
    this.patrons.push({ pos: hb.L(5.9, 3.0), face: hb.L(4.6, 2.4) }, { pos: hb.L(3.5, -0.4), face: hb.L(5.0, -1.0) }, { pos: hb.L(-6.0, 1.6), face: hb.L(-iw, 0.6) });
    this.finish(hb); return hb;
  }
  smithy(x, z, ry) {
    const th = this.theme, w = 14, d = 11, dark = shadeOf(th.stone, 0.06);
    const hb = this.hall('鍛冶屋', x, z, ry, { w, d, h: 5.0, roofH: 3.6, roof: '#7a4a3a', stoneShell: true, stone: dark, door: { w: 3.4, h: 3.5 }, chimney: [-4.4, -3.9], lightAt: [-1.6, -1.6], lightC: 0xffb070,
      wainscot: 0, inWallM: toonMat({ map: T.stoneBlocks(lightOf(th.stone, 0.02), 'smithIn') }), floorM: toonMat({ map: T.stoneBlocks(shadeOf(th.stone, 0.1), 'smithFloor') }),
      win: [['f', -4.4, 2.5, 1.2, 1.4], ['f', 4.4, 2.5, 1.2, 1.4], ['l', -0.6, 2.9, 1.0, 1.2], ['r', -0.4, 3.0, 1.0, 1.2], ['b', 2.8, 3.0, 1.1, 1.2]] });
    hb.BS.sign(hb.gs, '鍛冶屋', 'hammer', '#7a3a2a', 0, 4.35, d / 2 + 0.1);
    const iw = hb.iw, id = hb.id, st = toonMat({ map: T.stoneBlocks(dark, 'forge') }), iron = toonMat({ color: 0x4a4e58 }), wd = toonMat({ map: T.woodPlanks('#6e4a30') });
    { // forge with its hood and flue (back left), bellows beside it
      const g = this.sub(hb, -4.4, 0, -id + 0.95);
      this.Q(g, box(2.8, 1.0, 1.8, 2), st, 0, 0.5, 0); this.Q(g, box(2.9, 0.12, 1.9, 1), iron, 0, 1.04, 0, 0, { ot: 0.02 });
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.2), glowMat(0xff8a3a)); bed.position.set(0, 1.12, 0.1); g.add(bed);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 6), glowMat(0xffb050)); flame.position.set(0, 1.5, 0.1); g.add(flame); this.flames.push(flame);
      this.Q(g, box(2.6, 0.9, 1.9, 2), st, 0, 3.0, -0.05); this.Q(g, box(1.2, hb.ceil - 3.45, 1.0, 2), st, 0, 3.45 + (hb.ceil - 3.45) / 2, -0.3);
      for (const s of [-1, 1]) this.Q(g, box(0.22, 1.5, 0.22, 1), st, s * 1.2, 1.8, 0.75);
      this.inner.anims.push({ type: 'forge', pos: new THREE.Vector3(0, 1.3, 0.1), group: g });
      this.col(hb, -4.4, -id + 0.95, 1.45, 0.95, 0, 3);
      const b = this.sub(hb, -2.55, 0, -id + 0.7, 0.3); this.Q(b, box(0.6, 0.5, 1.0, 1), toonMat({ color: 0x6a4a32 }), 0, 0.55, 0, 0, { rx: 0.15, ot: 0.02 }); this.Q(b, box(0.4, 0.5, 0.4, 1), wd, 0, 0.25, 0); this.col(hb, -2.55, -id + 0.7, 0.35, 0.55, 0.3, 1);
    }
    { // quench trough
      const g = this.sub(hb, -4.6, 0, -1.7); this.Q(g, box(1.7, 0.62, 0.75, 1), wd, 0, 0.31, 0); this.Q(g, box(1.5, 0.04, 0.58, 1), toonMat({ color: 0x4a7aa8, emissive: 0x10283a }), 0, 0.6, 0, 0, { outline: false });
      this.col(hb, -4.6, -1.7, 0.9, 0.42, 0, 1);
    }
    { // anvil on its stump in front of Garrd
      const g = this.sub(hb, 0, 0, -0.25); this.Q(g, cyl(0.34, 0.38, 0.55, 10, 1), toonMat({ map: T.barkTex('#6a4a32') }), 0, 0.28, 0); this.Q(g, box(0.95, 0.3, 0.42, 1), iron, 0, 0.7, 0, 0, { ot: 0.02 }); this.Q(g, box(0.5, 0.18, 0.3, 1), iron, 0, 0.47, 0, 0, { outline: false });
      this.Q(g, new THREE.ConeGeometry(0.13, 0.42, 6), iron, 0.66, 0.74, 0, 0, { rz: -Math.PI / 2, ot: 0.015 });
      this.colC(hb, 0, -0.25, 0.55);
    }
    this.spots.garrd = { pos: hb.L(0, -1.15), face: hb.L(0, 6), work: true };
    this.rack(hb, iw - 0.14, -2.4, -Math.PI / 2, 2.6, ['sword', 'sword', 'sword', 'sword', 'sword']);
    this.rack(hb, iw - 0.14, 1.6, -Math.PI / 2, 2.4, ['spear', 'axe', 'spear', 'axe']);
    this.table(hb, 3.1, -id + 0.6, 2.8, 0.9, 0, false, 'tools');
    { // tool board on the back wall above the bench
      const g = this.sub(hb, 3.1, 0, -id + 0.06); this.Q(g, box(2.6, 1.2, 0.06, 2), wd, 0, 2.3, 0.03, 0, { ot: 0.015 });
      for (let i = 0; i < 5; i++) { const u = -1.0 + i * 0.5; this.Q(g, box(0.06, 0.6, 0.05, 1), toonMat({ color: 0x5a3a2a }), u, 2.2, 0.1, 0, { outline: false }); this.Q(g, box(i % 2 ? 0.26 : 0.12, 0.14, 0.08, 1), iron, u, 2.55, 0.1, 0, { outline: false }); }
    }
    this.table(hb, 3.0, 1.1, 1.9, 0.9, 0, false, 'weapons');
    this.stand(hb, 5.0, 3.9, -Math.PI / 2); this.stand(hb, 3.6, 4.1, -2.6);
    { // grindstone
      const g = this.sub(hb, -5.3, 0, 2.0, 0.4); this.Q(g, cyl(0.48, 0.48, 0.16, 16, 1), toonMat({ map: T.stoneBlocks('#b8b0a0', 'grind') }), 0, 0.8, 0, 0, { rx: Math.PI / 2, ot: 0.015 });
      for (const s of [-1, 1]) this.Q(g, box(0.1, 0.8, 0.1, 1), wd, 0, 0.4, s * 0.16, 0, { outline: false });
      this.Q(g, box(0.7, 0.1, 0.5, 1), wd, 0, 0.08, 0, 0, { outline: false }); this.colC(hb, -5.3, 2.0, 0.55);
    }
    this.barrel(hb, -5.9, 4.3); this.crate(hb, -4.8, 4.5, 0.3, 0.85); this.barrel(hb, 5.9, -4.4);
    for (const [s, u] of [['l', 2.6], ['r', -0.4], ['f', -2.6], ['f', 2.6]]) this.sconce(hb, s, u, 2.8);
    this.finish(hb); return hb;
  }
  shop(x, z, ry) {
    const th = this.theme, w = 12, d = 9;
    const hb = this.hall('よろず屋', x, z, ry, { w, d, h: 4.4, roofH: 4.0, roof: '#c87a3a', door: { w: 2.2, h: 3.0 }, lightAt: [0, 0],
      win: [['f', -3.6, 1.9, 1.9, 1.5], ['f', 3.6, 1.9, 1.9, 1.5], ['l', 2.4, 2.2, 1.1, 1.3], ['r', 2.4, 2.2, 1.1, 1.3]] });
    const BS = hb.BS, gs = hb.gs;
    const awA = toonMat({ color: 0xe8505a }), awB = toonMat({ color: 0xfff4e0 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) BS.piece(gs, box(0.96, 0.1, 1.5, 1), i % 2 ? awB : awA, s * (2.07 + i * 0.96), 3.05, d / 2 + 0.6, 0, { rx: 0.42, ot: 0.03 });
    BS.sign(gs, 'よろず屋', 'potion', '#8a3a4a', 0, 3.8, d / 2 + 0.1);
    void th;
    const iw = hb.iw, id = hb.id;
    this.rug(hb, 0, 1.4, 2.0, 4.6, 0x8a3a4a);
    this.counter(hb, 0, -1.5, 4.6);
    this.spots.elna = { pos: hb.L(0, -2.5), face: hb.L(0, 3) };
    { const g = this.sub(hb, 0, 0, -1.5); const cs = [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050]; for (let i = 0; i < 5; i++) this.Q(g, cyl(0.08, 0.1, 0.28, 7, 1), toonMat({ color: cs[i % 4] }), -1.8 + i * 0.5, 1.23, 0.1, 0, { ot: 0.012 }); this.Q(g, box(0.36, 0.24, 0.3, 1), toonMat({ color: 0xd9b24c }), 1.6, 1.2, 0, 0.2, { ot: 0.015 }); }
    for (const s of [-1, 1]) this.shelf(hb, s * 2.85, -id + 0.26, 2.6, 2.7, 0, 'bottles');
    this.shelf(hb, -iw + 0.26, -0.6, 2.6, 2.5, Math.PI / 2, 'goods');
    this.shelf(hb, iw - 0.26, -0.6, 2.6, 2.5, -Math.PI / 2, 'bottles');
    this.table(hb, 3.2, 2.0, 1.6, 0.85, 0, false, 'goods');
    this.barrel(hb, -4.9, 3.3); this.crate(hb, -4.0, 3.5, 0.4, 0.7); this.barrel(hb, 5.0, -3.4); this.crate(hb, -5.0, -3.4, 0.1, 0.8);
    this.chandelier(hb, 0, 0.9, 3.4, 0.5);
    for (const [s, u] of [['f', -1.7], ['f', 1.7], ['b', 0]]) this.sconce(hb, s, u, 2.5);
    this.patrons.push({ pos: hb.L(-4.3, -0.4), face: hb.L(-iw, -0.6) });
    this.finish(hb); return hb;
  }
  inn(x, z, ry) {
    const th = this.theme, w = 14, d = 10;
    const iw0 = w / 2 - T_WALL;
    const hb = this.hall('宿屋', x, z, ry, { w, d, h: 4.4, H: 8.6, roofH: 5.0, roof: '#5a8a4a', door: { w: 2.2, h: 3.0 }, chimney: [w / 2 - 0.85, -0.6], lightAt: [1.0, 0], hole: [-iw0, -iw0 + 1.3, -0.5, 1.7],
      win: [['f', -4.4, 2.2, 1.3, 1.5], ['f', 4.4, 2.2, 1.3, 1.5], ['r', 2.7, 2.3, 1.1, 1.3], ['b', 2.0, 2.4, 1.2, 1.4], ['b', 5.0, 2.4, 1.2, 1.4],
        ...[-4.4, -1.6, 1.6, 4.4].map((u) => ['f', u, 6.5, 1.1, 1.3, true]), ...[-2.4, 2.4].flatMap((u) => [['l', u, 6.5, 1.1, 1.3, true], ['r', u, 6.5, 1.1, 1.3, true]]), ['b', -3, 6.5, 1.1, 1.3, true], ['b', 3, 6.5, 1.1, 1.3, true]] });
    const BS = hb.BS, gs = hb.gs;
    BS.sign(gs, '宿屋', 'bed', '#3a6a4a', 0, 3.8, d / 2 + 0.1);
    for (const s of [-1, 1]) { BS.piece(gs, box(0.08, 0.08, 0.4, 1), toonMat({ color: 0x3a3440 }), s * 1.8, 2.9, d / 2 + 0.2, 0, { outline: false }); BS.piece(gs, box(0.22, 0.3, 0.22, 1), lampM(), s * 1.8, 2.7, d / 2 + 0.36, 0, { ot: 0.02 }); }
    const green = toonMat({ color: 0x6aa84a }), pink = toonMat({ color: 0xf08aa8 });
    for (const s of [-1, 1]) { BS.piece(gs, box(1.5, 0.26, 0.32, 1), toonMat({ map: T.woodPlanks('#8a5a3a') }), s * 4.4, 1.35, d / 2 + 0.2, 0, { ot: 0.02 }); for (let i = 0; i < 4; i++) BS.piece(gs, new THREE.SphereGeometry(0.17, 6, 5), i % 2 ? pink : green, s * 4.4 - 0.55 + i * 0.37, 1.55, d / 2 + 0.22, 0, { ot: 0.015 }); }
    void th;
    const iw = hb.iw, id = hb.id;
    this.counter(hb, -3.8, -2.0, 4.0);
    this.spots.inn = { pos: hb.L(-3.8, -3.0), face: hb.L(-3.8, 3) };
    this.shelf(hb, -3.8, -id + 0.26, 3.6, 2.4, 0, 'bottles');
    this.barrel(hb, -6.0, -3.9);
    this.hearth(hb, iw - 0.45, -0.6, -Math.PI / 2, 2.4);
    this.rug(hb, 4.5, -0.6, 1.6, 2.6, 0x8a3a3a, 0);
    this.table(hb, 2.9, 1.7, 2.0); this.table(hb, 2.6, -2.6, 2.0); // an aisle stays clear from the door to the counter
    this.roundTable(hb, -3.0, 2.6, 0.7);
    { // stairs up along the left wall to the guest rooms
      const g = this.sub(hb, -iw + 0.62, 0, 0), wd = toonMat({ map: T.woodPlanks('#7a5236') }), dk = toonMat({ map: T.woodPlanks('#5a3c2a') });
      for (let i = 0; i < 12; i++) { const hh = (i + 1) * 0.3, zz = 3.4 - i * 0.32; this.Q(g, box(1.2, hh, 0.32, 1.5), wd, 0, hh / 2, zz, 0, { ot: 0.015 }); }
      for (let i = 0; i < 4; i++) { const zz = 3.4 - i * 1.15, hh = 1.0 + (i * 1.15 / 0.32) * 0.3; this.Q(g, box(0.08, hh, 0.08, 1), dk, 0.62, hh / 2, zz, 0, { outline: false }); }
      const rl = Math.hypot(3.6, 3.4); this.Q(g, box(0.08, 0.08, rl, 1), dk, 0.62, 1.0 + 1.75, 1.6, 0, { rx: Math.atan2(3.4, 3.6), outline: false });
      this.col(hb, -iw + 0.62, 1.6, 0.68, 2.0, 0, 4);
    }
    this.chandelier(hb, 2.9, 1.7, 3.3, 0.6); this.chandelier(hb, 2.6, -2.6, 3.3, 0.5);
    for (const [s, u] of [['f', -2.6], ['f', 2.6], ['b', 3.5], ['r', 3.4]]) this.sconce(hb, s, u, 2.5);
    this.patrons.push({ pos: hb.L(4.2, 0.7), face: hb.L(iw, -0.6) }, { pos: hb.L(4.5, 2.1), face: hb.L(2.9, 1.7) });
    this.finish(hb); return hb;
  }
}
