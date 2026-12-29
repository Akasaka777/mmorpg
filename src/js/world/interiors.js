// Enterable service buildings (v2.10): the guild, the smithy, the general store and the inn are hollow shells with an
// open doorway and a furnished room inside, so the player walks straight in from the plaza with no loading screen.
// Each shell is batched on its own (it is hidden while the camera is inside it); all rooms share one batch.
// Local frame of a building: x = width, z = depth, +z = the front with the door; the floor is at ground level.
// v2.10.1: a hall may have an upper storey (`o.upper`) reached by stairs through an opening in the ceiling; colliders of each
// storey only stop the actors standing on it (see CollisionWorld `ly` / `ramp`).
// v2.11: the guild has an upper storey too (stairs from stairPlan()/stairs() on either side wall); shells, linings, lamps,
// rugs and ornaments follow the floor's building style (world/styles.js).
import * as THREE from 'three';
import { Builder, box, cyl, lathe, gableRoof, styleTrim, windowAt, roofTrim, chimneyAt } from './buildings.js';
import { STYLES } from './styles.js';
import { baleGeo, hayMat } from './ranch.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { shadeOf, lightOf } from '../core/util.js';
import * as F from './furniture.js';

const T_WALL = 0.36; // wall thickness
const glowMat = (c) => new THREE.MeshBasicMaterial({ color: c });
const lampMat = (f = [0xffe7a8, 0xffc860]) => toonMat({ color: f[0], emissive: f[1], emissiveIntensity: 0.95 });
export const GROUND = [-5, 3.0], UPPER = [3.0, 40]; // height bands of the two storeys (an actor's feet)
// a straight flight against the left (side -1) or right (+1) inner wall, `n` steps of 0.3 m rising from z = zBot (front) to the back;
// the stairwell opens the ceiling over the whole flight (head room, and room for the camera)
export function stairPlan(w, d, side, n, zBot) {
  const iw = w / 2 - T_WALL, id = d / 2 - T_WALL, sx0 = side < 0 ? -iw : iw - 1.4, sx1 = sx0 + 1.4, run = 0.3, zTop = zBot - n * run;
  return { side, sx0, sx1, sxC: (sx0 + sx1) / 2, n, run, zBot, zTop, hole: side < 0 ? [-iw, sx1 + 0.04, zTop, id] : [sx0 - 0.04, iw, zTop, id] };
}

export class Halls {
  constructor(theme, rng) {
    this.theme = theme; this.rng = rng; this.inner = new Builder(theme, rng); this.st = theme.style || STYLES.meadow; // v2.11: the floor's building style
    this.list = []; this.rooms = []; this.flames = []; this.patrons = []; this.spots = {}; this.interact = []; this.foot = [];
    this.y0 = 0; this.ly = null; this.top = null; // furniture: floor height, storey band, ceiling (for hanging lamps)
  }
  // ------------------------------------------------------------------ the hollow shell + the room's walls, floor and ceiling
  hall(name, x, z, ry, o) {
    const th = this.theme, BS = new Builder(th, this.rng), BI = this.inner;
    const w = o.w, d = o.d, t = T_WALL, h1 = o.h, H = o.H || h1, rh = o.roofH * this.st.roofK, dw = o.door.w, dh = o.door.h, dx = o.door.x || 0;
    const iw = w / 2 - t, id = d / 2 - t, ceil = h1, top = H + rh;
    const gs = new THREE.Group(), gi = new THREE.Group();
    const S = (g, geo, m, px, py, pz, r = 0, op = {}) => BS.piece(g, geo, m, px, py, pz, r, op);
    const I = (geo, m, px, py, pz, r = 0, op = {}) => BI.piece(gi, geo, m, px, py, pz, r, { shadow: false, ...op });
    // v2.11: the shell, its roof (colour, covering and pitch), the frames and the room's linings follow the floor's style
    const st = this.st, SI = st.in;
    const wallM = o.stoneShell ? toonMat({ map: T.stoneBlocks(o.stone || shadeOf(th.stone, 0.06), 'dark') }) : toonMat({ map: st.wallTex(o.wall || st.walls[0], st) });
    const stoneM = toonMat({ map: T.stoneBlocks(th.stone) });
    const roofM = toonMat({ map: st.roofTex(st.hallRoof(o.roof), st) });
    const frameM = toonMat({ map: T.woodPlanks(st.trim) });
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
    roofTrim(BS, gs, st, roofM, w, d, rh, H, 0.6);
    if (o.chimney) { const [cx, cz] = o.chimney; chimneyAt(BS, gs, stoneM, cx, H - 0.8, cz, 1.1, rh + 2.2); }
    // doorway: frame, step, two leaves swung open into the room
    for (const s of [-1, 1]) S(gs, box(0.22, dh + 0.12, t + 0.14, 1), frameM, dx + s * (dw / 2 + 0.11), (dh + 0.12) / 2, d / 2 - t / 2, 0, { ot: 0.03 });
    S(gs, box(dw + 0.7, 0.26, t + 0.16, 1), frameM, dx, dh + 0.13, d / 2 - t / 2, 0, { ot: 0.03 });
    S(gs, box(dw + 0.8, 0.1, 1.0, 1.5), stoneM, dx, 0.05, d / 2 + 0.45, 0, { ot: 0.025 });
    const leafM = toonMat({ map: T.woodPlanks(this.st.in.wood('#8a5a3a')) }), leafD = toonMat({ map: T.woodPlanks(this.st.in.wood('#5e3c28')) });
    for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.set(dx + s * (dw / 2 - 0.07), 0.03, id - dw / 4 - 0.02); q.rotation.y = -Math.PI / 2; gs.add(q); F.doorLeaf((geo, m, px, py, pz, op) => S(q, geo, m, px, py, pz, op.ry || 0, op), dw / 2 - 0.04, dh - 0.1, leafM, leafD, 1); }
    // windows: outside glow panes and sills; inside daylight panes with frames
    const winM = toonMat({ map: T.windowTex(), emissive: st.winGlow });
    const paneM = toonMat({ color: 0xd4eafb, emissive: 0x9fc8ea, emissiveIntensity: 0.85 });
    const wallAt = (side, u, off) => side === 'f' ? [u, d / 2 + off, 0] : side === 'b' ? [u, -d / 2 - off, Math.PI] : side === 'l' ? [-w / 2 - off, u, -Math.PI / 2] : [w / 2 + off, u, Math.PI / 2];
    const inAt = (side, u, off) => side === 'f' ? [u, id - off, Math.PI] : side === 'b' ? [u, -id + off, 0] : side === 'l' ? [-iw + off, u, Math.PI / 2] : [iw - off, u, -Math.PI / 2];
    for (const [side, u, y, ww, wh, upper] of o.win || []) {
      const [px, pz, r] = wallAt(side, u, 0.03);
      windowAt(BS, gs, st, winM, px, y, pz, r, { w: ww, h: wh, house: x * 7.3 + z * 13.1, shut: ww < 1.8, flowers: side === 'f' && ((st.extras || []).includes('flowers') || st.key === 'lacquer') });
      if (upper && !o.upper) continue;
      const [qx, qz, q] = inAt(side, u, 0.075);
      const gw = new THREE.Group(); gw.position.set(qx, y, qz); gw.rotation.y = q; gi.add(gw);
      BI.piece(gw, new THREE.PlaneGeometry(ww, wh), paneM, 0, 0, 0, 0, { outline: false, shadow: false });
      for (const s of [-1, 1]) { BI.piece(gw, box(ww + 0.24, 0.12, 0.1, 1), frameM, 0, s * (wh / 2 + 0.06), 0.02, 0, { shadow: false, ot: 0.02 }); BI.piece(gw, box(0.12, wh, 0.1, 1), frameM, s * (ww / 2 + 0.06), 0, 0.02, 0, { shadow: false, ot: 0.02 }); }
      BI.piece(gw, box(0.06, wh, 0.05, 1), frameM, 0, 0, 0.02, 0, { shadow: false, outline: false }); BI.piece(gw, box(ww, 0.06, 0.05, 1), frameM, 0, wh * 0.08, 0.02, 0, { shadow: false, outline: false });
      { const P = this.put(gw); for (const s of [-1, 1]) for (const v of [-0.26, 0.32]) P(box(ww / 2, 0.025, 0.03, 1), frameM, s * ww / 4, wh * v, 0.02, { outline: false }); P(F.board(ww + 0.36, 0.06, 0.22), frameM, 0, -wh / 2 - 0.13, 0.08, { ot: 0.01 }); if (!o.stoneShell) F.curtains(P, ww, wh, o.cloth || SI.cloth || 0xa8483e); if (wh > 1.35 && !upper) F.jar(P, ww * 0.26, -wh / 2 - 0.1, 0.09, 0.2, 0x4a7a9a); }
    }
    // --- room: floor, wall linings (wainscot + plaster or stone), beamed ceiling
    const inWallM = o.inWallM || toonMat({ map: SI.wallTex(st) });
    const wainC = o.wain || SI.wain || '#7a5236', wainM = SI.wainTex ? toonMat({ map: SI.wainTex(wainC) }) : toonMat({ map: T.woodPlanks(wainC) }), beamM = toonMat({ map: T.woodPlanks(SI.beams) });
    const floorM = o.floorM || toonMat({ map: SI.floor() }), ceilM = toonMat({ map: T.woodPlanks(SI.ceil) });
    I(box(2 * iw, 0.1, 2 * id, 2), floorM, 0, 0.05, 0, 0, { outline: false });
    I(box(dw, 0.1, t + 0.04, 1.5), stoneM, dx, 0.05, d / 2 - t / 2, 0, { outline: false });
    const wy = o.wainscot === 0 || SI.wain === 0 ? 0 : 1.15; // log and stone walls go down to the floor
    const segs = [[-iw, iw, 'x', -id, 1], [-id + 0.1, id - 0.1, 'z', -iw, 1], [-id + 0.1, id - 0.1, 'z', iw, -1], [-iw + 0.1, dx - dw / 2, 'x', id, -1], [dx + dw / 2, iw - 0.1, 'x', id, -1]];
    const lining = (a, b, ax, at, n, y0, y1, thk, m, op) => { const L = b - a, c = (a + b) / 2, off = at + n * thk / 2, hh = y1 - y0; if (L <= 0.01 || hh <= 0.01) return; if (ax === 'x') I(box(L, hh, thk, 3), m, c, (y0 + y1) / 2, off, 0, op); else I(box(thk, hh, L, 3), m, off, (y0 + y1) / 2, c, 0, op); };
    const wTop = o.upper ? ceil + 0.18 : ceil; // with an upper storey the linings meet its floor (no gap over the stairwell)
    // plaster and wainscot run right into the corners (no slit to the outside); the rails keep their inset (no overlapping tops)
    const full = (a, b, ax) => { const lim = ax === 'x' ? iw : id; return [a <= -lim + 0.1001 ? -lim : a, b >= lim - 0.1001 ? lim : b]; };
    for (const [a, b, ax, at, n] of segs) {
      const [fa, fb] = full(a, b, ax);
      lining(fa, fb, ax, at, n, wy, wTop, 0.06, inWallM, { outline: false });
      if (wy) { lining(fa, fb, ax, at, n, 0, wy, 0.1, wainM, { outline: false }); lining(a, b, ax, at, n, wy - 0.03, wy + 0.07, 0.14, beamM, { ot: 0.015 }); }
    }
    lining(dx - dw / 2, dx + dw / 2, 'x', id, -1, dh, ceil, 0.06, inWallM, { outline: false });
    const hole = o.hole; // [x0, x1, z0, z1]: a stairwell opening in the ceiling
    const slab = (y, thk, m, x0, x1, z0, z1) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) I(box(x1 - x0, thk, z1 - z0, 2.5), m, (x0 + x1) / 2, y + thk / 2, (z0 + z1) / 2, 0, { outline: false }); };
    const around = (fn) => { if (!hole) return fn(-iw, iw, -id, id); fn(-iw, hole[0], -id, id); fn(hole[1], iw, -id, id); fn(hole[0], hole[1], -id, hole[2]); fn(hole[0], hole[1], hole[3], id); };
    around((x0, x1, z0, z1) => slab(ceil, 0.14, ceilM, x0, x1, z0, z1));
    if (hole && !o.upper) I(box(hole[1] - hole[0] + 0.4, 0.1, hole[3] - hole[2] + 0.4, 2), toonMat({ color: 0x1c1612 }), (hole[0] + hole[1]) / 2, ceil + 1.9, (hole[2] + hole[3]) / 2, 0, { outline: false });
    const beamEnds = (bx, y, zz) => { for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.5, 0); sh.quadraticCurveTo(0.4, -0.12, 0.26, -0.14); sh.quadraticCurveTo(0.2, -0.4, 0, -0.5); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false, curveSegments: 5 }); e.translate(0, 0, -0.08); e.rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); I(e, beamM, bx, y - 0.3, s * (zz - 0.05), 0, { ot: 0.014 }); } }; // carved brackets
    const mould = (a, b, ax, at, n, y) => { lining(a, b, ax, at, n, y - 0.14, y, 0.16, beamM, { ot: 0.012 }); lining(a, b, ax, at, n, y - 0.2, y - 0.14, 0.11, beamM, { outline: false }); };
    for (const [a, b, ax, at, n] of segs) { mould(a, b, ax, at, n, ceil); if (wy && !SI.wainTex) { const L = b - a, k = Math.max(1, Math.round(L / 0.85)), pw = L / k - 0.14; if (L > 0.5) for (let i = 0; i < k; i++) { const u = a + (i + 0.5) * L / k, g0 = F.soft(pw, 0.72, 0.03, 0.012, 1), wz = at + n * 0.108; if (ax !== 'x') g0.rotateY(Math.PI / 2); I(g0, wainM, ax === 'x' ? u : wz, 0.6, ax === 'x' ? wz : u, 0, { ot: 0.007 }); } } if (wy) lining(a, b, ax, at, n, 0.1, 0.24, 0.13, beamM, { outline: false }); }
    const nb = Math.max(2, Math.round(w / 2.6));
    for (let i = 1; i < nb; i++) { const bx = -iw + (2 * iw) * i / nb; if (hole && bx > hole[0] - 0.2 && bx < hole[1] + 0.2) continue; I(box(0.24, 0.3, 2 * id, 1), beamM, bx, ceil - 0.15, 0, 0, { ot: 0.02 }); beamEnds(bx, ceil, id); }
    // --- upper storey: plank floor on the ceiling, wainscot + plaster all round, its own beamed ceiling
    const up = o.upper ? ceil + 0.18 : 0, uc = o.upper ? o.upper.ceil : 0;
    if (o.upper) {
      around((x0, x1, z0, z1) => slab(ceil + 0.14, 0.04, floorM, x0, x1, z0, z1));
      const segs2 = [[-iw, iw, 'x', -id, 1], [-id + 0.1, id - 0.1, 'z', -iw, 1], [-id + 0.1, id - 0.1, 'z', iw, -1], [-iw + 0.1, iw - 0.1, 'x', id, -1]];
      for (const [a, b, ax, at, n] of segs2) { const [fa, fb] = full(a, b, ax); if (!wy) { lining(fa, fb, ax, at, n, up, uc, 0.06, inWallM, { outline: false }); continue; } lining(fa, fb, ax, at, n, up + 1.0, uc, 0.06, inWallM, { outline: false }); lining(fa, fb, ax, at, n, up, up + 1.0, 0.1, wainM, { outline: false }); lining(a, b, ax, at, n, up + 0.97, up + 1.07, 0.14, beamM, { ot: 0.015 }); }
      slab(uc, 0.14, ceilM, -iw, iw, -id, id);
      for (let i = 1; i < nb; i++) { const bx = -iw + (2 * iw) * i / nb; I(box(0.24, 0.3, 2 * id, 1), beamM, bx, uc - 0.15, 0, 0, { ot: 0.02 }); beamEnds(bx, uc, id); }
    }
    // --- colliders: walls (movement + camera), the lintel and the ceiling (camera only)
    const C = (lx, lz, hx, hz, op) => { const [cx, cz] = BS.lw(x, z, ry, lx, lz); BS.collideBox(cx, cz, hx, hz, ry, op); };
    const k = 0.14;
    C(0, -d / 2 + t / 2, w / 2, t / 2 + k, { h: top });
    for (const s of [-1, 1]) C(s * (w / 2 - t / 2), 0, t / 2 + k, d / 2, { h: top });
    C(-w / 2 + fl / 2, d / 2 - t / 2, fl / 2, t / 2 + k, { h: top });
    C(w / 2 - fr / 2, d / 2 - t / 2, fr / 2, t / 2 + k, { h: top });
    C(dx, d / 2 - t / 2, dw / 2, t / 2 + k, { y0: dh - 0.1, h: top - dh + 0.1, move: false });
    if (!o.upper) C(0, 0, iw, id, { y0: ceil - 0.3, h: 40, move: false });
    else { // the floor between the storeys stops the camera (except over the stairwell); so does the upper ceiling
      around((x0, x1, z0, z1) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) C((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, { y0: ceil - 0.3, h: 0.3 + 0.18 + 0.25, move: false }); });
      C(0, 0, iw, id, { y0: uc - 0.3, h: 40, move: false });
    }
    BS.place(gs, x, 0, z, ry);
    const L = (lx, lz) => BS.lw(x, z, ry, lx, lz);
    const room = { name, x, z, ry, c: Math.cos(ry), s: Math.sin(ry), hw: iw, hd: id, w, d, ceil, top, dx, dw, door: L(dx, d / 2), doorIn: L(dx, id - 1.2), doorOut: L(dx, d / 2 + 1.6), light: [...L(o.lightAt ? o.lightAt[0] : 0, o.lightAt ? o.lightAt[1] : 0), ceil - 0.7], lightC: o.lightC || SI.light, shell: null };
    if (o.upper) room.light2 = [...L(o.upper.lightAt[0], o.upper.lightAt[1]), uc - 0.8];
    styleTrim(BS, gs, st, { w, d, H, base: 0, rh, over: 0.6, doorX: dx, doorW: dw, seed: x * 7 + z * 13, light: o.doorLights !== false, skip: o.signW || 2.4, flames: this.flames });
    const hb = { name, BS, gs, gi, room, x, z, ry, w, d, iw, id, ceil, up, uc, L, wy, mats: { inWallM, wainM, beamM, frameM, floorM, leafM, leafD, wallM, roofM, stoneM } };
    this.list.push(hb); this.rooms.push(room); this.foot.push({ x, z, hx: w / 2, hz: d / 2, a: -ry });
    return hb;
  }
  finish(hb) { this.inner.place(hb.gi, hb.x, 0, hb.z, hb.ry); }
  wm(c) { return toonMat({ map: T.woodPlanks(this.st.in.wood(c)) }); } // furniture wood, toned to the style (pale, dark, reddish)
  lampM() { return lampMat(this.st.in.flame); } // a lamp's flame: warm, bluish candle, pale paper or ember orange
  // ------------------------------------------------------------------ furniture (local coords of the hall `hb`)
  P(hb, geo, m, lx, ly, lz, r = 0, op = {}) { return this.inner.piece(hb.gi, geo, m, lx, ly, lz, r, { shadow: false, ...op }); }
  col(hb, lx, lz, hx, hz, rr = 0, h = 2.2) { const [cx, cz] = hb.L(lx, lz); this.inner.collideBox(cx, cz, hx, hz, hb.ry + rr, { h, camera: false, ly: this.ly || undefined }); }
  colC(hb, lx, lz, r) { const [cx, cz] = hb.L(lx, lz); this.inner.collideCircle(cx, cz, r, 0, this.ly || undefined); }
  tagNew(n0) { if (!this.ly) return; const cs = this.inner.colliders; for (let i = n0; i < cs.length; i++) { const c = cs[i]; if (c.t === 'b') c.opts = { ...(c.opts || {}), ly: this.ly }; else c.ly = this.ly; } }
  sub(hb, lx, ly, lz, rr = 0) { const g = new THREE.Group(); g.position.set(lx, ly, lz); g.rotation.y = rr; hb.gi.add(g); return g; }
  Q(g, geo, m, x, y, z, r = 0, op = {}) { return this.inner.piece(g, geo, m, x, y, z, r, { shadow: false, ...op }); }
  put(g) { return (geo, m, x = 0, y = 0, z = 0, op = {}) => this.Q(g, geo, m, x, y, z, op.ry || 0, op); }
  counter(hb, lx, lz, len, rr = 0, dep = 0.85) {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#7a5236'), dk = this.wm('#5a3c2a'), lt = this.wm('#c0905e'), n = Math.max(2, Math.round(len / 0.95)), w = (len - 0.1) / n;
    P(box(len, 1.0, dep, 1.5), wd, 0, 0.5, 0, { outline: false }); P(box(len + 0.05, 0.16, dep + 0.06, 1.5), dk, 0, 0.08, 0, { ot: 0.014 }); P(box(len + 0.06, 0.07, dep + 0.08, 1.5), dk, 0, 0.95, 0, { ot: 0.01 });
    P(F.board(len + 0.18, 0.08, dep + 0.2), lt, 0, 1.045, 0, { ot: 0.018 }); P(new THREE.CylinderGeometry(0.018, 0.018, len, 8).rotateZ(Math.PI / 2), F.M.brass(), 0, 0.2, dep / 2 + 0.13, { ot: 0.006 });
    for (let i = 0; i <= n; i++) { const u = -len / 2 + 0.05 + i * w; P(F.baluster(0.76, 0.05), lt, u, 0.16, dep / 2 + 0.03, { ot: 0.01 }); if (i < n) F.panel(P, dk, wd, u + w / 2, 0.54, dep / 2, w - 0.16, 0.66); P(box(0.025, 0.05, 0.14, 1), F.M.iron(), u, 0.2, dep / 2 + 0.07, { outline: false }); }
    for (const s of [-1, 1]) { P(F.soft(0.06, 0.62, dep * 0.62, 0.02, 1), dk, s * (len / 2 + 0.01), 0.54, 0, { ot: 0.008 }); for (const q of [-1, 1]) P(new THREE.SphereGeometry(0.028, 8, 6), F.M.brass(), s * (len / 2 + 0.05), 1.045, q * dep * 0.42, { outline: false }); }
    this.col(hb, lx, lz, len / 2 + 0.07, dep / 2 + 0.08, rr, 1.2);
    return g;
  }
  // wall shelf with rows of goods; front faces local +z of the shelf (rotate with rr)
  shelf(hb, lx, lz, len, hgt, rr = 0, kind = 'bottles') {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#6e4a30'), dk = this.wm('#4e3424'), rng = this.rng;
    P(box(len, hgt, 0.05, 2), dk, 0, hgt / 2, -0.21, { outline: false });
    for (const s of [-1, 1]) { P(box(0.08, hgt, 0.46, 1), wd, s * (len / 2 - 0.04), hgt / 2, 0, { ot: 0.014 }); P(box(0.11, hgt - 0.3, 0.05, 1), wd, s * (len / 2 - 0.045), hgt / 2, 0.235, { ot: 0.008 }); P(F.soft(0.15, 0.16, 0.08, 0.02, 1), dk, s * (len / 2 - 0.045), hgt - 0.12, 0.24, { ot: 0.008 }); P(new THREE.SphereGeometry(0.03, 8, 6), F.M.brass(), s * (len / 2 - 0.045), hgt - 0.12, 0.29, { outline: false }); }
    P(box(len + 0.08, 0.12, 0.5, 1), dk, 0, 0.06, 0, { ot: 0.012 }); P(box(len + 0.06, 0.07, 0.5, 1), wd, 0, hgt - 0.02, 0, { ot: 0.01 }); P(box(len + 0.16, 0.08, 0.58, 1), dk, 0, hgt + 0.05, 0.01, { ot: 0.014 }); { const n = Math.round(len / 0.16); for (let i = 0; i < n; i++) P(box(0.07, 0.045, 0.03, 1), wd, -len / 2 + (i + 0.5) * len / n, hgt - 0.075, 0.25, { outline: false }); }
    const rows = Math.max(2, Math.round(hgt / 0.62));
    const cols = { bottles: [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050, 0xb070e0, 0x7fd8d0], books: [0x8a3a3a, 0x3a5a8a, 0x5a7a3a, 0x8a6a2a, 0x4a3a5a], goods: [0xc8a070, 0x9a6a45, 0xe0d0a8, 0x7a8a5a] }[kind] || [0xcccccc];
    let q = 0;
    for (let r = 0; r < rows; r++) {
      const y = 0.12 + r * (hgt - 0.2) / rows; P(box(len - 0.1, 0.045, 0.42, 1), wd, 0, y, 0, { ot: 0.01 }); P(box(len - 0.12, 0.065, 0.025, 1), dk, 0, y, 0.215, { outline: false });
      if (r === 0 && kind !== 'books') { // the lowest row: chests and sacks
        const n = Math.max(1, Math.floor((len - 0.2) / 0.52)); for (let i = 0; i < n; i++) { const u = -len / 2 + 0.1 + (i + 0.5) * (len - 0.2) / n; if ((i + (kind === 'goods')) % 2) F.sack(P, u, y + 0.02, 0.0, 0.4, i % 4 === 1 ? '#cdb084' : '#a89070'); else F.smallBox(P, this.wm('#9a6a45'), u, y + 0.02, 0.0, 0.36, 0.06); } continue; }
      let u = -len / 2 + 0.18;
      while (u < len / 2 - 0.2) {
        const ci = rng.int(0, cols.length - 1), c = cols[ci]; q++;
        if (kind === 'bottles') { const hh = rng.range(0.2, 0.32), rr2 = rng.range(0.06, 0.09); F.bottle(P, u, y + 0.025, rng.range(-0.06, 0.08), c, (q * 7 + ci) % 5 % 4, hh); u += rr2 * 2 + rng.range(0.05, 0.14); }
        else if (kind === 'books') { const bw = rng.range(0.06, 0.11), bh = rng.range(0.26, 0.38); F.book(P, u, y + 0.025, 0.02 + (q % 3) * 0.012, bw, bh, 0.26, c, { rz: rng.chance(0.15) ? 0.2 : 0, label: q % 2 }); u += bw + 0.01; const gap = rng.chance(0.1) ? 0.2 : 0; if (gap && u < len / 2 - 0.3) { if (q % 2) F.bookPile(P, u + 0.09 + 0.06, y + 0.025, 0.02, 2, q); else F.candle(P, u + 0.09, y + 0.025, 0.02, 0.12, this.lampM()); u += 0.12; } u += gap; }
        else { const s = rng.range(0.22, 0.34), bx = rng.chance(0.5), ry = rng.range(-0.3, 0.3), x = u + s / 2, y2 = y + 0.025, k = (q + ci) % 3; if (bx) { if (k === 0) F.basket(P, x, y2, 0, s * 1.0, q); else F.smallBox(P, this.wm(k === 1 ? '#9a6a45' : '#7a5236'), x, y2, 0, s, ry); } else if (k === 0) F.sack(P, x, y2, 0, s * 1.1, '#cdb084'); else F.jar(P, x, y2, 0, s * 1.15, c); u += s + rng.range(0.06, 0.16); }
      }
    }
    this.col(hb, lx, lz, len / 2, 0.28, rr, 2.4);
    return g;
  }
  table(hb, lx, lz, len = 1.9, dep = 0.95, rr = 0, benches = true, items = 'mugs') {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#9a6a45'), dk = this.wm('#6e4a30'), nb = Math.max(2, Math.round(dep / 0.24));
    for (let i = 0; i < nb; i++) P(F.board(len - 0.1, 0.07, dep / nb - 0.006), wd, 0, 0.815, -dep / 2 + (i + 0.5) * dep / nb, { ot: 0.01 }); for (const s of [-1, 1]) P(F.board(0.09, 0.08, dep + 0.03), dk, s * (len / 2 - 0.03), 0.813, 0, { ot: 0.012 }); // boards held by a cleat at both ends
    for (const s of [-1, 1]) { P(box(len - 0.26, 0.1, 0.035, 1), dk, 0, 0.73, s * (dep / 2 - 0.12), { ot: 0.008 }); P(box(0.035, 0.1, dep - 0.26, 1), dk, s * (len / 2 - 0.13), 0.73, 0, { outline: false }); P(box(0.05, 0.06, dep - 0.24, 1), dk, s * (len / 2 - 0.13), 0.17, 0, { ot: 0.008 }); for (const sz of [-1, 1]) P(F.leg(0.78, 0.055), dk, s * (len / 2 - 0.13), 0, sz * (dep / 2 - 0.12), { ot: 0.01 }); } P(box(len - 0.3, 0.05, 0.06, 1), dk, 0, 0.17, 0, { ot: 0.008 });
    if (benches) for (const sz of [-1, 1]) { const z = sz * (dep / 2 + 0.32); P(F.board(len, 0.06, 0.34), wd, 0, 0.47, z, { ot: 0.014 }); P(box(len - 0.4, 0.07, 0.03, 1), dk, 0, 0.41, z, { outline: false }); for (const sx of [-1, 1]) for (const q of [-1, 1]) P(F.leg(0.45, 0.034, 7), dk, sx * (len / 2 - 0.18), 0, z + q * 0.11, { ot: 0.008 }); }
    const T0 = 0.85;
    if (items === 'mugs') { for (let i = 0; i < 3; i++) { const ux = (i - 1) * len * 0.3 + this.rng.range(-0.1, 0.1), uz = this.rng.range(-0.2, 0.2); F.mug(P, ux, T0, uz, i * 2.1, i === 1); if (len > 1.4) F.plate(P, ux + 0.24, T0, uz > 0 ? uz - 0.26 : uz + 0.26, i + Math.round(Math.abs(lx) * 3)); } if (len > 1.4) { F.candle(P, len * 0.14, T0, 0, 0.16, this.lampM()); F.bottle(P, -len * 0.16, T0, 0.04, 0x4a7a4a, 1, 0.3); } }
    else if (items === 'weapons') { P(F.soft(len * 0.86, 0.012, dep * 0.86, 0.005, 1), toonMat({ color: 0x7a2f3a }), 0, T0 + 0.004, 0, { outline: false }); for (let i = 0; i < 3; i++) F.sword(P, -len * 0.2, T0 + 0.035, (i - 1) * dep * 0.28, { lay: -Math.PI / 2, l: 0.95 + i * 0.1, kind: i }); }
    else if (items === 'goods') { const cs = [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050]; for (let i = 0; i < 5; i++) { const ux = -len / 2 + 0.3 + i * (len - 0.6) / 4, uz = this.rng.range(-0.2, 0.2); if (i !== 3) F.bottle(P, ux, T0, uz, cs[i % 4], i, 0.28); } F.basket(P, len * 0.25, T0, 0.1, 0.42, 0); F.smallBox(P, this.wm('#b07a4a'), -len * 0.02, T0, -dep * 0.26, 0.24, 0.3); }
    else if (items === 'tools') { for (let i = 0; i < 4; i++) { const ux = -len / 2 + 0.35 + i * (len - 0.7) / 3, a = 0.3 * (i - 1.5); if (i === 2) F.tongs(P, ux, T0 + 0.02, 0.24, 0.9, a); else F.hammer(P, ux, T0 + 0.05, 0.26, [1, 0.8, 1, 1.25][i], a); } F.sword(P, -len * 0.06, T0 + 0.03, -0.3, { lay: -Math.PI / 2, l: 0.9 }); for (let i = 0; i < 4; i++) P(F.soft(0.2, 0.05, 0.07, 0.014, 1), F.M.steelD(), len * 0.38 + (i % 2) * 0.05 - 0.06, T0 + 0.026 + (i >> 1) * 0.052, -0.28 + (i % 2) * 0.09, { ot: 0.006 }); }
    this.col(hb, lx, lz, len / 2 + 0.02, benches ? dep / 2 + 0.5 : dep / 2 + 0.05, rr, 1);
    return g;
  }
  roundTable(hb, lx, lz, r = 0.75, stools = true) {
    const g = this.sub(hb, lx, this.y0, lz), P = this.put(g), wd = this.wm('#9a6a45'), dk = this.wm('#6e4a30');
    P(lathe([[0.02, -0.03], [r * 0.9, -0.03], [r * 0.97, 0], [r, 0.02], [r, 0.045], [r * 0.97, 0.06], [0.001, 0.06]], 30, 1.5), wd, 0, 0.79, 0, { ot: 0.016 }); P(new THREE.TorusGeometry(r * 0.985, 0.012, 5, 34), F.M.brass(), 0, 0.822, 0, { rx: Math.PI / 2, outline: false }); P(cyl(r * 0.45, r * 0.3, 0.06, 14, 1), dk, 0, 0.735, 0, { outline: false });
    P(lathe([[0.16, 0.08], [0.17, 0.12], [0.1, 0.18], [0.075, 0.24], [0.11, 0.36], [0.115, 0.42], [0.07, 0.52], [0.065, 0.6], [0.12, 0.7]], 14, 1), dk, 0, 0, 0, { ot: 0.012 }); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.5, f = F.soft(0.34, 0.07, 0.08, 0.025, 1); f.rotateZ(-0.22); f.translate(0.24, 0.08, 0); f.rotateY(a); P(f, dk, 0, 0, 0, { ot: 0.01 }); P(new THREE.SphereGeometry(0.045, 8, 6), dk, Math.cos(a) * 0.4, 0.045, -Math.sin(a) * 0.4, { ot: 0.008 }); }
    for (let i = 0; i < (stools ? 3 : 0); i++) { const a = i * 2.1 + 0.4, sx = Math.cos(a) * (r + 0.45), sz = Math.sin(a) * (r + 0.45); P(lathe([[0.02, -0.03], [0.18, -0.03], [0.205, 0], [0.205, 0.025], [0.18, 0.04], [0.001, 0.028]], 18, 1), wd, sx, 0.46, sz, { ot: 0.012 }); for (let k = 0; k < 3; k++) { const b = k * 2.094 + i, l = F.leg(0.46, 0.028, 7); l.rotateZ(0.17); l.translate(0.17, 0, 0); l.rotateY(b); P(l, dk, sx, 0, sz, { ot: 0.007 }); } P(new THREE.TorusGeometry(0.125, 0.012, 5, 16), dk, sx, 0.18, sz, { rx: Math.PI / 2, outline: false }); }
    F.mug(P, 0.2, 0.85, 0.1, 0.6); F.mug(P, -0.25 * Math.min(1, r / 0.6), 0.85, -0.05, 2.4, true); if (r > 0.6) { F.plate(P, -0.12, 0.85, 0.34, 0); F.plate(P, 0.3, 0.85, -0.28, 3); F.candle(P, 0, 0.85, -0.06, 0.15, this.lampM()); }
    this.colC(hb, lx, lz, r + 0.1);
    return g;
  }
  // hanging light over a table; its make follows the style: an iron ring of candles (timber), a tin ring with little lanterns
  // (adobe), an iron crown of tall pale candles (boards), a wreath of living roots with glowing acorns (grove), an antler ring (log), a paper lantern (lacquer), a hanging fire bowl (basalt)
  chandelier(hb, lx, lz, y, r = 0.7) {
    const g = this.sub(hb, lx, y, lz), kind = this.st.in.lamp, lm = this.lampM(), wax = toonMat({ color: 0xf6efdc });
    const top = this.top ?? hb.ceil, rod = (m, h = top - y, x = 0, z = 0) => this.Q(g, new THREE.CylinderGeometry(0.025, 0.025, h, 4), m, x, h / 2 + (top - y - h), z, 0, { outline: false });
    const ring = (m, rr, th, yy = 0) => this.Q(g, new THREE.TorusGeometry(rr, th, 6, 20), m, 0, yy, 0, 0, { rx: Math.PI / 2, ot: 0.015 });
    const candlesOn = (rr, n, hh = 0.16, yy = 0) => { const P = this.put(g), cup = F.M.brass(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr; P(lathe([[0.02, -0.05], [0.03, -0.01], [0.075, 0.02], [0.08, 0.04], [0.04, 0.03]], 10), cup, x, yy, z, { ot: 0.006 }); P(lathe([[0.042, 0], [0.036, hh * 0.3], [0.034, hh * 0.9], [0.02, hh], [0.001, hh * 0.96]], 8), wax, x, yy + 0.025, z, { outline: false }); P(lathe([[0.001, 0], [0.028, 0.022], [0.032, 0.045], [0.014, 0.1], [0.001, 0.14]], 7), lm, x, yy + 0.03 + hh, z, { outline: false }); } };
    const chains = (m, rr, n = 3) => { const h = Math.min(0.9, top - y - 0.05), P = this.put(g), hub = 0.05; P(lathe([[0.02, 0], [0.07, 0.03], [0.05, 0.08], [0.03, 0.12]], 10), m, 0, h - 0.04, 0, { ot: 0.007 }); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, k = Math.max(5, Math.round(Math.hypot(h, rr) / 0.085)); for (let q = 0; q < k; q++) { const t = (q + 0.5) / k, R = rr + (hub - rr) * t; P(new THREE.TorusGeometry(0.032, 0.008, 4, 7).scale(0.7, 1.25, 1), m, Math.cos(a) * R, h * t, Math.sin(a) * R, { ry: q % 2 ? a : a + Math.PI / 2, rx: 0, outline: false }); } } };
    if (kind === 'paper') { // one big round paper lantern
      const red = toonMat({ color: 0x2a2222 }), R = Math.min(0.5, 0.25 + r * 0.3); rod(red, top - y - R * 1.1);
      const p = this.Q(g, new THREE.SphereGeometry(R, 14, 10), lm, 0, 0, 0, 0, { ot: 0.015 }); p.scale.set(1, 1.15, 1);
      for (const k of [-1, 1]) this.Q(g, cyl(R * 0.45, R * 0.45, 0.08, 10, 1), red, 0, k * R * 1.1, 0, 0, { outline: false });
      for (let i = 0; i < 3; i++) this.Q(g, new THREE.TorusGeometry(R * (i === 1 ? 1.0 : 0.86), 0.012, 4, 20), red, 0, (i - 1) * R * 0.55, 0, 0, { rx: Math.PI / 2, outline: false });
      return;
    }
    if (kind === 'brazier') { // an iron fire bowl on three chains
      const iron = toonMat({ color: 0x2a2628 }), R = Math.min(0.55, 0.3 + r * 0.25);
      this.Q(g, cyl(R * 0.45, R, 0.3, 10, 1), iron, 0, 0, 0, 0, { ot: 0.02 }); ring(iron, R, 0.04, 0.15);
      this.Q(g, new THREE.CylinderGeometry(R * 0.92, R * 0.92, 0.04, 10), toonMat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1 }), 0, 0.14, 0, 0, { outline: false });
      const f = new THREE.Mesh(F.flame(R * 0.42, R * 1.1), glowMat(0xffa040)); f.position.set(0, 0.16 + R * 0.55, 0); g.add(f); this.flames.push(f);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, cx = Math.cos(a) * R * 0.9, cz = Math.sin(a) * R * 0.9, h = top - y - 0.15, c = this.Q(g, new THREE.CylinderGeometry(0.018, 0.018, Math.hypot(h, R * 0.9), 4), iron, cx / 2, 0.15 + h / 2, cz / 2, 0, { outline: false }); c.rotation.set(Math.atan2(cz, h) * 1, 0, -Math.atan2(cx, h)); }
      return;
    }
    const iron = toonMat({ color: kind === 'tin' ? 0xa8987a : kind === 'antler' ? 0x6a4a32 : kind === 'wreath' ? 0x6e4e36 : 0x3a3440 }); rod(iron);
    if (kind === 'tin') { chains(iron, r); ring(iron, r, 0.045); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, x = Math.cos(a) * r, z = Math.sin(a) * r; this.Q(g, new THREE.CylinderGeometry(0.012, 0.012, 0.2, 3), iron, x, -0.1, z, 0, { outline: false }); this.Q(g, cyl(0.09, 0.09, 0.2, 6, 1), lm, x, -0.3, z, 0, { ot: 0.01 }); this.Q(g, new THREE.ConeGeometry(0.11, 0.1, 6), iron, x, -0.16, z, 0, { outline: false }); } candlesOn(r * 0.4, 3); return; }
    if (kind === 'candle') { chains(iron, r); ring(iron, r, 0.04); ring(iron, r * 0.55, 0.035, 0.32); candlesOn(r, 6, 0.3); candlesOn(r * 0.55, 4, 0.24, 0.32); return; }
    if (kind === 'wreath') { // three roots wound into one another, acorns that glow, a few leaves
      const P = this.put(g), pale = toonMat({ color: 0x8c6644 }), leaf = toonMat({ color: 0x7fae4e, side: THREE.DoubleSide }); chains(iron, r);
      for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, u = a * 3 + k * 2.094; pts.push(new THREE.Vector3(Math.cos(a) * (r + Math.cos(u) * 0.05), Math.sin(u) * 0.055, Math.sin(a) * (r + Math.cos(u) * 0.05))); } P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 54, 0.032 - k * 0.004, 6, true), k === 1 ? pale : iron, 0, 0, 0, { ot: 0.008 }); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r; P(new THREE.CylinderGeometry(0.01, 0.014, 0.18, 4), iron, x, -0.12, z, { outline: false }); P(lathe([[0.001, -0.17], [0.045, -0.13], [0.078, -0.05], [0.08, 0.01], [0.001, 0.02]], 10), lm, x, -0.27, z, { ot: 0.006 }); P(lathe([[0.092, -0.01], [0.094, 0.03], [0.06, 0.075], [0.016, 0.09]], 10), pale, x, -0.27, z, { ot: 0.007 }); }
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.1, s = i % 2 ? 1 : 0.8; P(new THREE.CircleGeometry(0.075 * s, 6).scale(0.62, 1.4, 1), leaf, Math.cos(a) * (r + 0.05), 0.09, Math.sin(a) * (r + 0.05), { ry: -a + i, rx: -0.7, outline: false }); }
      candlesOn(r * 0.42, 3); return;
    }
    if (kind === 'antler') {
      const bone = toonMat({ color: 0xe8dcc4 }); ring(bone, r, 0.05); chains(iron, r);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.26, x = Math.cos(a) * r, z = Math.sin(a) * r; const t = this.Q(g, new THREE.ConeGeometry(0.04, 0.34, 5), bone, x * 1.12, 0.12, z * 1.12, 0, { ot: 0.01 }); t.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
      candlesOn(r, 6); return;
    }
    { const P = this.put(g), n = 12; ring(iron, r, 0.03, 0.03); ring(iron, r, 0.03, -0.05); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P(box(0.05, 0.07, 0.03, 1), iron, Math.cos(a) * r, -0.01, Math.sin(a) * r, { ry: -a + Math.PI / 2, outline: false }); } for (let i = 0; i < 3; i++) P(box(r * 2, 0.025, 0.03, 1), iron, 0, -0.01, 0, { ry: i / 3 * Math.PI, outline: false }); P(lathe([[0.001, -0.16], [0.04, -0.12], [0.03, -0.06], [0.09, 0], [0.05, 0.05]], 10), F.M.brass(), 0, 0, 0, { ot: 0.007 }); chains(iron, r); } candlesOn(r, 6);
  }
  // wall sconce at a wall position (side + u along that wall)
  sconce(hb, side, u, y = 2.5) {
    const { iw, id } = hb; const [px, pz, r] = side === 'b' ? [u, -id + 0.06, 0] : side === 'f' ? [u, id - 0.06, Math.PI] : side === 'l' ? [-iw + 0.06, u, Math.PI / 2] : [iw - 0.06, u, -Math.PI / 2];
    F.wallLamp(this.put(this.sub(hb, px, y, pz, r)), this.lampM());
  }
  rug(hb, lx, lz, w, d, color, rr = 0) { const rs = this.st.in.rugs; if (rs) color = rs[(color >>> 0) % rs.length]; F.rug(this.put(this.sub(hb, lx, this.y0 ? this.y0 : 0.1, lz, rr)), w, d, color); }
  banner(hb, lx, ly, lz, rr, color, bw = 1.2, bh = 2.8) { this.P(hb, new THREE.PlaneGeometry(bw, bh), toonMat({ map: T.bannerTex(color), side: THREE.DoubleSide, noCache: true }), lx, ly, lz, rr, { outline: false }); }
  barrel(hb, lx, lz) { const [cx, cz] = hb.L(lx, lz), n0 = this.inner.colliders.length; this.inner.barrel(cx, 0.05 + this.y0, cz); this.tagNew(n0); }
  crate(hb, lx, lz, rr = 0, s = 1) { const [cx, cz] = hb.L(lx, lz), n0 = this.inner.colliders.length; this.inner.crate(cx, 0.05 + this.y0, cz, hb.ry + rr, s); this.tagNew(n0); }
  // stone hearth against a wall: opening faces local +z of the group
  hearth(hb, lx, lz, rr, wide = 2.4, flue = true) {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), st = toonMat({ map: T.stoneBlocks(shadeOf(this.theme.stone, 0.04), 'hearth') }), pale = toonMat({ map: T.stoneBlocks(lightOf(this.theme.stone, 0.12), 'hearthband') }), dark = F.M.dark(), wd = this.wm('#5a3c2a'), iron = F.M.iron(), ow = wide * 0.31;
    P(box(wide, 1.7, 0.55, 2), st, 0, 0.85, -0.175); for (const s of [-1, 1]) { P(box(wide / 2 - ow, 1.7, 0.4, 2), st, s * (ow + (wide / 2 - ow) / 2), 0.85, 0.27, { ot: 0.02 }); P(box(wide / 2 - ow + 0.06, 0.16, 0.5, 1), pale, s * (ow + (wide / 2 - ow) / 2), 0.08, 0.3, { ot: 0.012 }); P(box(0.24, 0.32, 0.2, 1), wd, s * (wide / 2 - 0.16), 1.55, 0.52, { ot: 0.012 }); }
    { const q = new THREE.Shape(); q.moveTo(-ow - 0.02, 0.86); q.lineTo(-ow - 0.02, 1.7); q.lineTo(ow + 0.02, 1.7); q.lineTo(ow + 0.02, 0.86); q.lineTo(ow, 0.86); q.absellipse(0, 0.86, ow, 0.48, 0, Math.PI, false); const e = new THREE.ExtrudeGeometry(q, { depth: 0.38, bevelEnabled: false, curveSegments: 14 }), uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); P(e, st, 0, 0, 0.09, { outline: false }); } P(box(ow * 2, 1.3, 0.02, 1), dark, 0, 0.65, 0.105, { outline: false }); for (let i = 0; i < 11; i++) { const a = (i + 0.5) / 11 * Math.PI, nx = Math.cos(a) / ow, ny = Math.sin(a) / 0.48; P(box(0.185, i === 5 ? 0.25 : 0.17, 0.44, 1), i === 5 ? F.M.gold() : pale, Math.cos(a) * (ow + 0.07), 0.86 + Math.sin(a) * 0.55, 0.28, { rz: Math.atan2(ny, nx) - Math.PI / 2, ot: 0.008 }); }
    P(F.board(wide + 0.36, 0.12, 0.95), wd, 0, 1.79, 0.12, { ot: 0.02 }); P(box(wide + 0.22, 0.07, 0.86, 1), wd, 0, 1.7, 0.12, { outline: false }); P(box(wide + 0.3, 0.08, 0.62, 2), pale, 0, 0.12, 0.72, { ot: 0.012 }); // mantelpiece, hearthstone
    if (flue) { P(box(wide * 0.62, hb.ceil - 1.86, 0.7, 2), st, 0, 1.86 + (hb.ceil - 1.86) / 2, -0.1); P(box(wide * 0.68, 0.14, 0.78, 1), pale, 0, hb.ceil - 0.4, -0.1, { ot: 0.012 }); const pg = new THREE.Group(); pg.position.set(0, 2.72, 0.26); g.add(pg); F.painting(this.put(pg), 0.86, 0.64, 0); }
    F.candle(P, -wide * 0.42, 1.85, 0.3, 0.2, this.lampM()); F.candle(P, -wide * 0.33, 1.85, 0.36, 0.13, this.lampM()); F.jar(P, wide * 0.42, 1.85, 0.28, 0.28, 0x4a6a9a); F.bookPile(P, wide * 0.24, 1.85, 0.32, 2, 1); F.mug(P, wide * 0.05, 1.85, 0.4, 1, true);
    for (const s of [-1, 1]) { P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.12, 0.1], [0, 0.2, 0.3], [0, 0.17, 0.5], [0, 0.42, 0.54]].map((p) => new THREE.Vector3(...p))), 10, 0.016, 5), iron, s * 0.3, 0.02, 0, { outline: false }); P(new THREE.SphereGeometry(0.035, 8, 6), F.M.brass(), s * 0.3, 0.47, 0.54, { outline: false }); }
    for (let i = 0; i < 5; i++) { const lg = cyl(0.062, 0.07, 0.74, 9, 1); lg.rotateZ(Math.PI / 2); lg.rotateY([0.12, -0.2, 0.32, -0.42, 0.06][i]); P(lg, toonMat({ map: T.barkTex('#6a4a32') }), 0, [0.24, 0.24, 0.36, 0.36, 0.46][i], [0.2, 0.36, 0.24, 0.34, 0.28][i], { ot: 0.008 }); } P(new THREE.CylinderGeometry(0.42, 0.5, 0.05, 14), toonMat({ color: 0xff7a2a, emissive: 0xff5010, emissiveIntensity: 1 }), 0, 0.17, 0.28, { outline: false });
    { const k = wide / 2 + 0.22; P(cyl(0.012, 0.012, 0.86, 6, 1), iron, k, 0.45, 0.42, { outline: false }); P(cyl(0.13, 0.15, 0.04, 10, 1), iron, k, 0.04, 0.42, { ot: 0.008 }); for (const [u, l] of [[-0.09, 0.7], [0.09, 0.74], [0, 0.66]]) { P(cyl(0.009, 0.009, l, 5, 1), iron, k + u, 0.1 + l / 2, 0.42 + (u ? 0 : 0.09), { outline: false }); P(new THREE.SphereGeometry(0.022, 7, 5), F.M.brass(), k + u, 0.12 + l, 0.42 + (u ? 0 : 0.09), { outline: false }); } P(box(0.26, 0.015, 0.015, 1), iron, k, 0.72, 0.42, { outline: false }); } // andirons, logs, embers, the poker and the shovel
    const fire = new THREE.Mesh(F.flame(0.24, 0.74), glowMat(0xffa040)); fire.position.set(0, 0.56, 0.26); g.add(fire); this.flames.push(fire);
    const core = new THREE.Mesh(F.flame(0.13, 0.46), glowMat(0xffe08a)); core.position.set(0, 0.46, 0.36); g.add(core); this.flames.push(core);
    this.inner.anims.push({ type: 'forge', pos: new THREE.Vector3(0, 0.7, 0.35), group: g, slow: true });
    this.col(hb, lx, lz, wide / 2 + 0.05, 0.5, rr, 3);
    return g;
  }
  stand(hb, lx, lz, rr) { // armour on a stand
    F.armour(this.put(this.sub(hb, lx, this.y0, lz, rr)), this.wm('#6e4a30'), lx > 4.5 ? 0xb4bccb : 0x9aa4b8);
    this.colC(hb, lx, lz, 0.4);
  }
  // weapons hung on a wall rack (front faces +z of the group)
  rack(hb, lx, lz, rr, len = 2.4, kinds = ['sword', 'sword', 'spear', 'axe', 'sword']) {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#5a3c2a'), lt = this.wm('#7a5236');
    P(box(len + 0.1, 1.5, 0.04, 2), lt, 0, 1.6, -0.075, { ot: 0.01 }); for (const y of [0.9, 1.6, 2.3]) { P(F.soft(len + 0.2, 0.11, 0.07, 0.02, 1), wd, 0, y, -0.05, { ot: 0.012 }); for (const s of [-1, 1]) P(new THREE.SphereGeometry(0.024, 7, 5), F.M.iron2(), s * (len / 2 + 0.03), y, -0.012, { outline: false }); }
    kinds.forEach((k, i) => {
      const u = -len / 2 + 0.3 + i * (len - 0.6) / Math.max(1, kinds.length - 1); for (const s of [-1, 1]) { const p = cyl(0.014, 0.017, 0.12, 6, 1); p.rotateX(Math.PI / 2 - 0.2); P(p, wd, u + s * 0.055, k === 'spear' ? 1.62 : k === 'sword' ? 0.95 : 1.98, 0.035, { outline: false }); }
      if (k === 'sword') F.sword(P, u, 1.0, 0.045, { kind: i % 3, l: 1.12 + (i % 2) * 0.14, w: 0.046 + (i % 3) * 0.007 }); else if (k === 'spear') F.spear(P, u, 0.2, 0.045, 2.3); else F.axe(P, u, 0.78, 0.045, 1.35);
    });
    this.col(hb, lx, lz, len / 2, 0.22, rr, 2.4);
  }
  // ------------------------------------------------------------------ a straight staircase to the upper storey (v2.11: either side wall)
  // `P` from stairPlan(); `extra` = { zones, hall } of the upper storey. Builds the flight, its handrail, the railing round the
  // stairwell upstairs and the colliders, and returns the room's `levels` (used by field.js for heights and routes).
  stairs(hb, P, extra) {
    const { side, sx0, sx1, sxC, n, run, zBot, zTop, hole } = P, UP = hb.up, id = hb.id, rise = (UP - 0.1) / n, sw = sx1 - sx0;
    const open = side < 0 ? sx1 : sx0, o = -side; // the open edge of the flight and the direction from the wall into the room
    {
      const g = this.sub(hb, sxC, 0, 0), M = hb.mats, wd = M.stairM || this.wm('#7a5236'), tread = M.treadM || this.wm('#a47a50'), dk = M.beamM;
      for (let i = 0; i < n; i++) { const yt = 0.1 + (i + 1) * rise, zc = zBot - (i + 0.5) * run; this.Q(g, box(sw, yt - 0.05, run, 1.5), wd, 0, (yt - 0.05) / 2, zc, 0, { ot: 0.012 }); this.Q(g, box(sw + 0.02, 0.05, run + 0.04, 1.5), tread, 0, yt - 0.025, zc + 0.02, 0, { ot: 0.015 }); }
      const rx = o * (sw / 2 - 0.07), railH = 0.95;
      for (let i = 1; i < n; i += 2) { const yt = 0.1 + (i + 1) * rise, zc = zBot - (i + 0.5) * run; this.Q(g, F.baluster(railH, 0.042), dk, rx, yt, zc, 0, { ot: 0.008 }); }
      for (let i = 0; i < n; i++) { const yt = 0.1 + (i + 1) * rise, zc = zBot - (i + 0.5) * run; this.Q(g, box(0.03, rise + 0.16, run + 0.01, 1), dk, o * (sw / 2 + 0.012), yt - rise / 2 - 0.1, zc, 0, { outline: false }); this.Q(g, F.soft(0.02, 0.09, run * 0.5, 0.008, 1), tread, o * (sw / 2 + 0.03), yt - rise / 2 - 0.06, zc, 0, { outline: false }); }
      const zA = zBot - 1.5 * run, yA = 0.1 + 2 * rise + railH, zB = zTop, yB = UP + railH, rl = Math.hypot(zA - zB, yB - yA);
      this.Q(g, box(0.09, 0.08, rl, 1), dk, rx, (yA + yB) / 2, (zA + zB) / 2, 0, { rx: Math.atan2(yB - yA, zA - zB), ot: 0.012 });
      this.Q(g, box(0.14, railH + 0.75, 0.14, 1), dk, rx, (0.1 + 2 * rise + railH + 0.1) / 2, zA, 0, { ot: 0.015 }); { const ty = (0.1 + 2 * rise + railH + 0.1) / 2 + (railH + 0.75) / 2; this.Q(g, F.soft(0.19, 0.05, 0.19, 0.015, 1), tread, rx, ty + 0.02, zA, 0, { ot: 0.008 }); this.Q(g, new THREE.SphereGeometry(0.075, 12, 9), tread, rx, ty + 0.11, zA, 0, { ot: 0.01 }); }
    }
    { // railing round the stairwell upstairs (on the edge of the floor)
      const dk = hb.mats.beamM, y = UP, hx = open + o * 0.03, L = id - 0.04 - zTop, k = Math.max(1, Math.round(L / 0.42));
      this.P(hb, box(0.08, 0.07, L, 1), dk, hx, y + 0.95, (zTop + id - 0.04) / 2, 0, { ot: 0.012 }); this.P(hb, box(0.06, 0.06, L, 1), dk, hx, y + 0.12, (zTop + id - 0.04) / 2, 0, { outline: false });
      for (let i = 1; i < k; i++) this.P(hb, F.baluster(0.8, 0.036), dk, hx, y + 0.14, zTop + L * i / k, 0, { ot: 0.007 });
      for (const pz of [zTop, id - 0.08, (zTop + id) / 2]) { this.P(hb, box(0.13, 1.1, 0.13, 1), dk, hx, y + 0.55, pz, 0, { ot: 0.015 }); this.P(hb, F.soft(0.18, 0.05, 0.18, 0.015, 1), this.wm('#a47a50'), hx, y + 1.12, pz, 0, { ot: 0.008 }); this.P(hb, new THREE.SphereGeometry(0.068, 12, 9), this.wm('#a47a50'), hx, y + 1.2, pz, 0, { ot: 0.009 }); }
    }
    // colliders: the flight (only stops those too low to step on), its open side, the stairwell railing, camera boxes
    const C = this.inner, bc = hb.L(sxC, (zTop + zBot) / 2), hzR = (zBot - zTop) / 2, zc = (zTop + zBot) / 2;
    const rampH = (lz) => Math.min(UP, Math.max(0.1, 0.1 + ((zBot - lz) / run + 0.5) * rise));
    C.collideBox(bc[0], bc[1], sw / 2, hzR, hb.ry, { camera: false, ramp: (cx, cz) => rampH(zc + cz) });
    const railX = open + o * 0.02, rb = (z0, z1, ly) => { const p = hb.L(railX, (z0 + z1) / 2); C.collideBox(p[0], p[1], 0.06, (z1 - z0) / 2, hb.ry, { camera: false, h: 6, ly }); };
    rb(zTop, zBot - 0.45); rb(zBot - 0.45, id + 0.1, UPPER); // the foot of the flight stays open downstairs
    { const p = hb.L(railX, (zTop + id) / 2); C.collideBox(p[0], p[1], 0.08, (id - zTop) / 2, hb.ry, { y0: UP - 0.2, h: 1.25, move: false }); } // the railing upstairs stops the camera
    for (let k = 0; k * 3 < n; k++) { const c = Math.min(3, n - 3 * k), p = hb.L(sxC, zBot - (3 * k + c / 2) * run); C.collideBox(p[0], p[1], sw / 2, c / 2 * run, hb.ry, { y0: 0, h: 0.1 + (3 * k + 1) * rise - 0.05, move: false }); } // the flight stops the camera
    const inW = side < 0 ? (lx) => lx >= sx0 - 0.05 && lx <= sx1 : (lx) => lx >= sx0 && lx <= sx1 + 0.05;
    return {
      up: UP, ceil2: hb.uc, side, sx0, sx1, zTop, zBot, hole,
      rampH: (lx, lz) => (inW(lx) && lz >= zTop && lz <= zBot ? rampH(lz) : null),
      inHole: side < 0 ? (lx, lz) => lx < hole[1] && lz > hole[2] && lz < hole[3] : (lx, lz) => lx > hole[0] && lz > hole[2] && lz < hole[3],
      inCol: (lx, lz) => lx > sx0 - 0.05 && lx < sx1 + 0.05 && lz > zTop - 0.15 && lz < zBot + 0.2,
      offHole: (m) => (side < 0 ? hole[1] + m : hole[0] - m), // an x just beside the stairwell, on the floor
      foot: [open + o * 0.8, zBot - 0.2], colBot: [sxC, zBot - 0.25], colTop: [sxC, zTop + 0.4], landing: [sxC + o * 0.3, zTop - 0.6],
      ...extra,
    };
  }
  // ------------------------------------------------------------------ the four service buildings
  guild(x, z, ry) {
    const w = 16, d = 12;
    // v2.11: stairs along the right wall up to the upper storey (archive, office, lounge)
    const SP = stairPlan(w, d, 1, 16, 4.94), hole = SP.hole;
    const hb = this.hall('冒険者ギルド', x, z, ry, { w, d, h: 4.6, H: 8.8, roofH: 5.2, roof: '#3d5a9a', door: { w: 2.6, h: 3.3 }, chimney: [4.8, -2.4], lightAt: [0, 0.5], hole, upper: { ceil: 8.2, lightAt: [0, 1.6] },
      win: [['f', -5.2, 2.2, 1.4, 1.6], ['f', 5.2, 2.2, 1.4, 1.6], ['l', -2.6, 2.3, 1.2, 1.5], ['l', 2.6, 2.3, 1.2, 1.5], ['r', -2.6, 2.3, 1.2, 1.5], ['b', -5.2, 2.5, 1.2, 1.4], ['b', 5.2, 2.5, 1.2, 1.4],
        ...[-6.4, -3.4, 0, 3.4].map((u) => ['f', u, 6.7, 1.1, 1.3, true]), ...[-2.6, 2.6].flatMap((u) => [['l', u, 6.7, 1.1, 1.3, true], ['r', u, 6.7, 1.1, 1.3, true]]), ['b', -4.6, 6.7, 1.1, 1.3, true], ['b', 4.6, 6.7, 1.1, 1.3, true]] });
    const BS = hb.BS, gs = hb.gs, { stoneM, roofM, wallM, frameM: wd } = hb.mats;
    // porch: two pillars and a small gabled roof over the door
    for (const s of [-1, 1]) { BS.piece(gs, cyl(0.3, 0.26, 3.7, 10, 2), stoneM, s * 2.3, 1.85, d / 2 + 2.4); BS.piece(gs, box(0.8, 0.3, 0.8, 1), stoneM, s * 2.3, 0.15, d / 2 + 2.4, 0, { ot: 0.025 }); const [px, pz] = hb.L(s * 2.3, d / 2 + 2.4); BS.collideCircle(px, pz, 0.36); }
    BS.piece(gs, box(5.2, 0.26, 0.32, 1), wd, 0, 3.6, d / 2 + 2.4, 0, { ot: 0.025 });
    const pr = gableRoof(5.4, 2.6, 1.1, 0.3); BS.piece(gs, pr.roof, roofM, 0, 3.72, d / 2 + 1.3, 0, { ot: 0.04 }); BS.piece(gs, pr.gable, wallM, 0, 3.72, d / 2 + 1.3, 0, { outline: false });
    BS.sign(gs, '冒険者ギルド', 'crest', '#2f4a8a', 0, 5.8, d / 2 + 0.1);
    const banner = toonMat({ map: T.bannerTex('#2f4a8a'), side: THREE.DoubleSide, noCache: true });
    for (const bx of [-5, 5]) BS.piece(gs, new THREE.PlaneGeometry(1.2, 3), banner, bx, 6.7, d / 2 + 0.05, 0, { outline: false });
    const iw = hb.iw, id = hb.id, UP = hb.up, UC = hb.uc;
    // ---------------- ground floor: reception counter with Mira, the request board, tables for the adventurers
    this.ly = GROUND;
    this.rug(hb, 0, 1.6, 2.4, 7.0, 0x3d5a9a);
    this.counter(hb, 0, -2.3, 6.4);
    { const P = this.put(this.sub(hb, 0, 0, -2.3)); F.openBook(P, 0.0, 1.085, -0.05, Math.PI, 1.15); F.bookPile(P, 1.5, 1.085, 0.02, 4, 2); F.bookPile(P, -2.6, 1.085, 0.0, 3, 0); F.candle(P, -1.2, 1.085, 0.05, 0.2, this.lampM()); F.candle(P, 2.6, 1.085, 0.05, 0.16, this.lampM()); P(lathe([[0.05, 0], [0.065, 0.01], [0.06, 0.05], [0.03, 0.075], [0.035, 0.09]], 12), toonMat({ color: 0x2a2a3a }), 0.55, 1.085, 0.05, { ot: 0.007 }); for (let i = 0; i < 4; i++) { const r = cyl(0.028, 0.028, 0.34, 9, 1); r.rotateZ(Math.PI / 2); P(r, F.M.paper(), -1.9 + (i % 2) * 0.03, 1.113 + (i === 3 ? 0.05 : 0), -0.14 + (i % 3) * 0.06, { ry: 0.1 * i, ot: 0.006 }); } P(new THREE.CapsuleGeometry(0.05, 0.02, 4, 12), F.M.brass(), 0.95, 1.12, 0.18, { ot: 0.006 }); P(new THREE.SphereGeometry(0.014, 7, 5), F.M.brass(), 0.95, 1.19, 0.18, { outline: false }); } // the register, scrolls, a bell
    this.spots.mira = { pos: hb.L(0, -3.35), face: hb.L(0, 3) };
    for (const s of [-1, 1]) this.shelf(hb, s * 3.1, -id + 0.26, 3.2, 2.6, 0, 'books');
    this.banner(hb, 0, 2.7, -id + 0.09, 0, '#2f4a8a', 1.6, 3.0);
    { // the request board on the left wall
      const g = this.sub(hb, -iw + 0.08, 0, 0.2, Math.PI / 2), wb = this.wm('#8a5a3a'), pin = toonMat({ color: 0xc8553d });
      this.Q(g, box(3.4, 1.9, 0.1, 2), wb, 0, 1.95, 0.05, 0, { ot: 0.02 }); { const P = this.put(g), dk = this.wm('#5a3c2a'); P(F.soft(3.7, 0.16, 0.18, 0.03, 1), dk, 0, 2.96, 0.07, { ot: 0.012 }); P(F.soft(3.6, 0.12, 0.16, 0.03, 1), dk, 0, 0.98, 0.07, { ot: 0.012 }); for (const s of [-1, 1]) { P(box(0.14, 2.96, 0.16, 1), dk, s * 1.74, 1.48, 0.06, { ot: 0.012 }); P(new THREE.SphereGeometry(0.09, 10, 8), F.M.gold(), s * 1.74, 3.1, 0.07, { ot: 0.008 }); } { const a = new THREE.CylinderGeometry(0.7, 0.7, 0.07, 20, 1, false, 0, Math.PI); a.rotateY(Math.PI / 2); a.rotateX(-Math.PI / 2); a.scale(1, 0.5, 1); P(a, dk, 0, 3.02, 0.08, { ot: 0.01 }); P(new THREE.OctahedronGeometry(0.11, 0), F.M.gold(), 0, 3.17, 0.13, { ot: 0.006 }); } }
      for (let i = 0; i < 7; i++) { const u = -1.35 + (i % 4) * 0.9 + (i >= 4 ? 0.45 : 0), v = i >= 4 ? 1.5 : 2.3; { const np = new THREE.PlaneGeometry(0.55, 0.65, 3, 4), q = np.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.max(0, -q.getY(k)) * 0.09 + Math.abs(q.getX(k)) * 0.03); np.rotateZ((i - 3) * 0.03); np.computeVertexNormals(); this.Q(g, np, toonMat({ map: T.noticeTex(i % 4), alphaTest: 0.5, side: THREE.DoubleSide }), u, v + (i % 2) * 0.08, 0.108, 0, { outline: false }); } this.Q(g, new THREE.SphereGeometry(0.03, 5, 4), pin, u, v + 0.28 + (i % 2) * 0.08, 0.13, 0, { outline: false }); }
      this.col(hb, -iw + 0.15, 0.2, 0.12, 1.7, 0, 3);
      this.interact.push({ id: 'board', type: 'board', pos: hb.L(-iw + 1.3, 0.2), r: 2.4, label: '掲示板', y: 0 });
    }
    this.roundTable(hb, 3.8, 2.7, 0.8); this.roundTable(hb, 4.6, -1.0, 0.75);
    this.table(hb, -5.2, -3.6, 2.0, 0.95, Math.PI / 2);
    this.rack(hb, iw - 0.14, -4.0, -Math.PI / 2, 2.4);
    this.barrel(hb, 6.7, -4.9); this.barrel(hb, -6.8, 4.8); this.crate(hb, -6.7, 3.7, 0.2, 0.9);
    this.chandelier(hb, 0, 1.8, 3.4, 0.8); this.chandelier(hb, 4.2, 0.9, 3.55, 0.5);
    for (const [s, u] of [['l', -3.2], ['l', 3.6], ['r', -1.6], ['f', -3.0], ['f', 3.0], ['b', -1.2], ['b', 1.2]]) this.sconce(hb, s, u, 2.6);
    this.ly = null;
    // ---------------- the staircase; upstairs: the archive (back left) and the office (back right) open off a wide lounge
    hb.room.levels = this.stairs(hb, SP, {
      zones: [{ r: [-iw, -0.8, -id, -1.6], inP: [-2.8, -2.35], outP: [-2.8, -0.85] }, { r: [-0.8, iw, -id, -1.6], inP: [1.2, -2.35], outP: [1.2, -0.85] }],
      hall: [[-iw, iw, -1.6, id]],
    });
    this.y0 = UP; this.ly = UPPER; this.top = UC;
    this.partition(hb, 'x', -1.6, -iw, iw, [[-2.8, -1], [1.2, -1]]);
    this.partition(hb, 'z', -0.8, -id, -1.6);
    // archive: shelves of records, a reading table, a lectern with the old chronicle, a globe
    this.shelf(hb, -6.45, -id + 0.26, 1.9, 2.3, 0, 'books'); this.shelf(hb, -2.4, -id + 0.26, 2.4, 2.3, 0, 'books');
    this.shelf(hb, -iw + 0.26, -4.3, 1.4, 2.3, Math.PI / 2, 'books'); this.shelf(hb, -1.13, -3.8, 2.0, 2.3, -Math.PI / 2, 'books');
    this.table(hb, -5.0, -3.75, 1.6, 0.8, 0, false, 'none'); this.chair(hb, -5.45, -3.05, Math.PI); this.chair(hb, -4.55, -3.05, Math.PI); this.candles(hb, -5.0, -3.75);
    this.lectern(hb, -6.75, -2.35, Math.PI / 2 + 0.5);
    this.interact.push({ id: 'chronicle', type: 'books', pos: hb.L(-6.1, -2.4), y: UP, r: 1.7, label: 'ギルドの記録' });
    this.globe(hb, -2.0, -4.55); this.rug(hb, -4.4, -3.4, 3.2, 1.8, 0x5a6a3a); this.sconceAt(hb, -3.9, -1.6 - 0.08, Math.PI, UP + 2.3);
    // office of the guild's chief: a broad desk before the window, armchairs, a trophy cabinet, the campaign map on the wall
    this.table(hb, 4.6, -4.25, 2.2, 0.95, 0, false, 'none'); this.desk(hb, 4.6, -4.25); this.chair(hb, 4.6, -5.05, 0, true);
    this.armchair(hb, 3.7, -2.75, Math.PI, 0x3d5a9a); this.armchair(hb, 5.5, -2.75, Math.PI, 0x3d5a9a);
    this.rug(hb, 4.6, -3.5, 3.4, 2.4, 0x7a2f3a); this.shelf(hb, 1.6, -id + 0.26, 2.0, 2.3, 0, 'books');
    this.cabinet(hb, iw - 0.3, -4.4, -Math.PI / 2); this.plant(hb, -0.25, -5.15);
    this.wallMap(hb, -0.71, -3.6, Math.PI / 2);
    this.interact.push({ id: 'warmap', type: 'warmap', pos: hb.L(0.3, -3.6), y: UP, r: 1.6, label: '攻略地図' });
    this.banner(hb, 4.6, UP + 2.05, -1.6 - 0.09, Math.PI, '#2f4a8a', 1.1, 1.9); this.chandelier(hb, 4.6, -3.4, UC - 0.9, 0.45);
    // lounge: the strategy table, a fireside corner of armchairs, trophies on the wall
    this.table(hb, -3.8, 2.7, 3.4, 1.1, 0, true, 'none'); this.campaign(hb, -3.8, 2.7);
    this.armchair(hb, 1.55, 3.5, Math.PI / 2, 0x8a6a3a); this.armchair(hb, 3.65, 3.5, -Math.PI / 2, 0x8a6a3a); this.roundTable(hb, 2.6, 3.5, 0.45, false);
    this.trophies(hb, -iw + 0.06, 0.0, Math.PI / 2);
    this.plant(hb, -7.05, 5.05); this.plant(hb, 5.55, 5.05); this.plant(hb, -7.05, -1.05);
    this.rug(hb, 0.6, 1.4, 5.0, 2.6, 0x3d5a9a);
    this.chandelier(hb, -3.8, 2.7, UC - 0.9, 0.55); this.chandelier(hb, 2.4, 1.4, UC - 0.9, 0.5);
    this.sconceAt(hb, -1.6, id - 0.08, Math.PI, UP + 2.3); this.sconceAt(hb, 1.7, id - 0.08, Math.PI, UP + 2.3); this.sconceAt(hb, -5.0, -1.6 + 0.08, 0, UP + 2.3);
    this.y0 = 0; this.ly = null; this.top = null;
    this.patrons.push({ pos: hb.L(4.9, 3.7), face: hb.L(3.8, 2.7) }, { pos: hb.L(3.1, -0.4), face: hb.L(4.6, -1.0) }, { pos: hb.L(-6.0, 1.6), face: hb.L(-iw, 0.6) },
      { pos: hb.L(-2.0, -2.6), face: hb.L(-1.13, -3.8), y: UP }, { pos: hb.L(-4.6, 1.35), face: hb.L(-3.8, 2.7), y: UP }, { pos: hb.L(-2.3, 3.95), face: hb.L(-3.6, 2.7), y: UP });
    this.finish(hb); return hb;
  }
  smithy(x, z, ry) {
    const th = this.theme, w = 14, d = 11, dark = shadeOf(th.stone, 0.06);
    const hb = this.hall('鍛冶屋', x, z, ry, { w, d, h: 5.0, roofH: 3.6, roof: '#7a4a3a', stoneShell: true, stone: dark, door: { w: 3.4, h: 3.5 }, chimney: [-4.4, -3.9], lightAt: [-1.6, -1.6], lightC: 0xffb070,
      wainscot: 0, inWallM: toonMat({ map: T.stoneBlocks(lightOf(th.stone, 0.02), 'smithIn') }), floorM: toonMat({ map: T.stoneBlocks(shadeOf(th.stone, 0.1), 'smithFloor') }),
      win: [['f', -4.4, 2.5, 1.2, 1.4], ['f', 4.4, 2.5, 1.2, 1.4], ['l', -0.6, 2.9, 1.0, 1.2], ['r', -0.4, 3.0, 1.0, 1.2], ['b', 2.8, 3.0, 1.1, 1.2]] });
    hb.BS.sign(hb.gs, '鍛冶屋', 'hammer', '#7a3a2a', 0, 4.35, d / 2 + 0.1);
    const iw = hb.iw, id = hb.id, st = toonMat({ map: T.stoneBlocks(dark, 'forge') }), iron = toonMat({ color: 0x4a4e58 }), wd = this.wm('#6e4a30');
    { // forge with its hood and flue (back left), bellows beside it
      const g = this.sub(hb, -4.4, 0, -id + 0.95);
      this.Q(g, box(2.8, 1.0, 1.8, 2), st, 0, 0.5, 0); this.Q(g, box(2.9, 0.12, 1.9, 1), iron, 0, 1.04, 0, 0, { ot: 0.02 });
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.2), glowMat(0xff8a3a)); bed.position.set(0, 1.12, 0.1); g.add(bed);
      const flame = new THREE.Mesh(F.flame(0.32, 0.8), glowMat(0xffb050)); flame.position.set(0, 1.5, 0.1); g.add(flame); this.flames.push(flame);
      { const P = this.put(g), pale = toonMat({ map: T.stoneBlocks(lightOf(th.stone, 0.1), 'hearthband') }), ir2 = F.M.iron2(); { const hd = new THREE.CylinderGeometry(0.95, 1.84, 0.95, 4, 1, true); hd.rotateY(Math.PI / 4); hd.scale(1, 1, 0.73); { const uv = hd.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 0.55); } P(hd, st, 0, 3.02, -0.05, { ot: 0.02 }); } P(box(2.76, 0.16, 2.02, 2), pale, 0, 2.55, -0.05, { ot: 0.016 }); P(box(1.2, hb.ceil - 3.45, 1.0, 2), st, 0, 3.45 + (hb.ceil - 3.45) / 2, -0.3, { ot: 0.02 }); P(box(1.36, 0.14, 1.14, 1), pale, 0, 3.52, -0.3, { ot: 0.012 }); // the hood narrows to the flue
        P(box(2.96, 0.2, 1.96, 2), pale, 0, 0.1, 0, { ot: 0.014 }); { const a = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18, 1, false, 0, Math.PI); a.rotateY(Math.PI / 2); a.rotateX(-Math.PI / 2); P(a, F.M.dark(), 0, 0.36, 0.9, { outline: false }); for (let i = 0; i < 7; i++) { const v = box(0.17, 0.16, 0.12, 1), q = (i + 0.5) / 7 * Math.PI; v.translate(0, 0.5, 0); v.rotateZ(q - Math.PI / 2); P(v, pale, 0, 0.36, 0.9, { ot: 0.008 }); } }
        for (let i = 0; i < 42; i++) { const a = i * 2.4, r = Math.sqrt(i / 42), x = Math.cos(a) * r * 1.0, z = 0.1 + Math.sin(a) * r * 0.6; P(new THREE.DodecahedronGeometry(0.075 + (i % 3) * 0.022, 0), i % 4 === 0 ? toonMat({ color: 0xffa040, emissive: 0xff6010, emissiveIntensity: 1 }) : toonMat({ color: i % 3 ? 0x2a2226 : 0x7a2e1a, emissive: i % 3 ? 0x000000 : 0x7a1c06 }), x, 1.2 + (1 - r) * 0.1, z, { ry: i, outline: false }); } // the coals
        for (const s of [-1, 1]) { P(box(0.34, 0.14, 0.34, 1), pale, s * 1.2, 1.12, 0.75, { ot: 0.01 }); P(box(0.34, 0.14, 0.34, 1), pale, s * 1.2, 2.46, 0.75, { ot: 0.01 }); } P(cyl(0.014, 0.014, 2.2, 6, 1), ir2, 0, 2.38, 0.96, { rz: Math.PI / 2, outline: false }); for (let i = 0; i < 4; i++) { const tg = new THREE.Group(); tg.position.set(-0.75 + i * 0.5, 2.36, 0.99); tg.rotation.z = Math.PI; g.add(tg); if (i % 2) F.tongs(this.put(tg), 0, 0, 0, 1.1); else F.hammer(this.put(tg), 0, 0, 0, 1.05); } P(box(0.05, 0.02, 0.9, 1), toonMat({ color: 0xffb050, emissive: 0xff7020, emissiveIntensity: 1 }), 0.35, 1.3, 0.55, { outline: false }); }
      for (const s of [-1, 1]) this.Q(g, box(0.22, 1.5, 0.22, 1), st, s * 1.2, 1.8, 0.75);
      this.inner.anims.push({ type: 'forge', pos: new THREE.Vector3(0, 1.3, 0.1), group: g });
      this.col(hb, -4.4, -id + 0.95, 1.45, 0.95, 0, 3);
      const b = this.sub(hb, -2.55, 0, -id + 0.7, 0.3); { const P = this.put(b), lea = toonMat({ color: 0x7a5236 }), lea2 = toonMat({ color: 0x5a3a26 }), dr = (h, k, z0) => { const q = new THREE.Shape(); q.moveTo(-0.07 * k, -0.62); q.quadraticCurveTo(-0.38 * k, -0.2, -0.34 * k, 0.28); q.quadraticCurveTo(0, 0.52, 0.34 * k, 0.28); q.quadraticCurveTo(0.38 * k, -0.2, 0.07 * k, -0.62); const e = new THREE.ExtrudeGeometry(q, { depth: h, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 7 }); e.rotateX(Math.PI / 2); e.translate(0, z0, 0); return e; };
        const u = new THREE.Group(); u.position.set(0, 0.62, 0); u.rotation.x = 0.1; b.add(u); const U = this.put(u); U(dr(0.05, 1, 0), wd, 0, 0, 0, { ot: 0.01 }); for (let i = 0; i < 5; i++) U(dr(0.035, i % 2 ? 0.98 : 0.86, 0.065 + i * 0.052), i % 2 ? lea : lea2, 0, 0, 0, { ot: 0.006 }); U(dr(0.05, 1, 0.33), wd, 0, 0, 0, { ot: 0.01 }); U(cyl(0.035, 0.06, 0.42, 10, 1), F.M.iron2(), 0, 0.12, -0.8, { rx: -Math.PI / 2, ot: 0.008 }); U(cyl(0.02, 0.024, 0.5, 8, 1), wd, 0, 0.32, 0.62, { rx: Math.PI / 2, ot: 0.006 }); for (const s of [-1, 1]) { P(F.leg(0.6, 0.045), wd, s * 0.26, 0, 0.25, { ot: 0.008 }); P(F.leg(0.62, 0.045), wd, s * 0.14, 0, -0.35, { ot: 0.008 }); } } // pleated bellows on a trestle this.col(hb, -2.55, -id + 0.7, 0.35, 0.55, 0.3, 1);
    }
    { // quench trough
      const g = this.sub(hb, -4.6, 0, -1.7); const P = this.put(g); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) P(F.board(1.7, 0.19, 0.06), wd, 0, 0.12 + i * 0.2, s * 0.35, { ot: 0.008 }); for (let i = 0; i < 3; i++) P(F.board(0.06, 0.19, 0.66), wd, s * 0.82, 0.12 + i * 0.2, 0, { ot: 0.008 }); for (const u of [-0.6, 0, 0.6]) P(box(0.06, 0.62, 0.02, 1), iron, u, 0.32, s * 0.39, { outline: false }); }
      P(box(1.6, 0.04, 0.66, 1), toonMat({ color: 0x4a7aa8, emissive: 0x10283a }), 0, 0.54, 0, { outline: false }); for (const [x, z, r] of [[-0.35, 0.1, 0.09], [0.3, -0.08, 0.13], [0.3, -0.08, 0.07]]) P(new THREE.TorusGeometry(r, 0.006, 4, 18), toonMat({ color: 0xbfe0f4 }), x, 0.563, z, { rx: Math.PI / 2, outline: false }); { const q = this.sub(hb, -4.3, 0.36, -1.62); q.rotation.set(-0.3, 0, -0.35); F.tongs(this.put(q), 0, 0, 0, 1.5); }
      this.col(hb, -4.6, -1.7, 0.9, 0.42, 0, 1);
    }
    { // anvil on its stump in front of Garrd
      const g = this.sub(hb, 0, 0, -0.25); this.Q(g, cyl(0.34, 0.38, 0.55, 10, 1), toonMat({ map: T.barkTex('#6a4a32') }), 0, 0.28, 0); { const P = this.put(g), ir = F.M.iron2(), sh = new THREE.Shape(); sh.moveTo(-0.3, 0); sh.lineTo(0.3, 0); sh.lineTo(0.27, 0.07); sh.quadraticCurveTo(0.12, 0.1, 0.13, 0.19); sh.lineTo(0.44, 0.24); sh.lineTo(0.44, 0.36); sh.lineTo(-0.5, 0.36); sh.lineTo(-0.5, 0.28); sh.lineTo(-0.2, 0.2); sh.quadraticCurveTo(-0.12, 0.1, -0.27, 0.07); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 6 }); e.translate(0, 0, -0.13);
        P(e, ir, 0, 0.55, 0, { ot: 0.014 }); P(F.soft(0.9, 0.02, 0.27, 0.008, 1), F.M.steelD(), -0.03, 0.93, 0, { outline: false }); P(box(0.05, 0.02, 0.05, 1), F.M.dark(), -0.4, 0.936, 0, { outline: false }); for (const y of [0.12, 0.44]) P(new THREE.TorusGeometry(0.375 - y * 0.05, 0.02, 5, 22), F.M.iron(), 0, y, 0, { rx: Math.PI / 2, outline: false }); P(box(0.055, 0.02, 0.62, 1), toonMat({ color: 0xffa040, emissive: 0xff6010, emissiveIntensity: 1 }), 0.12, 0.95, 0.2, { ry: 0.5, outline: false }); F.hammer(P, -0.35, 0.95, 0.1, 0.9, 0.9); }
      this.Q(g, new THREE.ConeGeometry(0.1, 0.42, 14), F.M.iron2(), 0.64, 0.855, 0, 0, { rz: -Math.PI / 2 + 0.06, ot: 0.012 });
      this.colC(hb, 0, -0.25, 0.55);
    }
    this.spots.garrd = { pos: hb.L(0, -1.15), face: hb.L(0, 6), work: true };
    this.rack(hb, iw - 0.14, -2.4, -Math.PI / 2, 2.6, ['sword', 'sword', 'sword', 'sword', 'sword']);
    this.rack(hb, iw - 0.14, 1.6, -Math.PI / 2, 2.4, ['spear', 'axe', 'spear', 'axe']);
    this.table(hb, 3.1, -id + 0.6, 2.8, 0.9, 0, false, 'tools');
    { // tool board on the back wall above the bench
      const g = this.sub(hb, 3.1, 0, -id + 0.06); this.Q(g, box(2.6, 1.2, 0.06, 2), wd, 0, 1.76, 0.05, 0, { ot: 0.015 });
      for (const s of [-1, 1]) this.Q(g, F.soft(2.72, 0.08, 0.09, 0.02, 1), this.wm('#5a3c2a'), 0, 1.76 + s * 0.6, 0.06, 0, { ot: 0.01 }); for (let i = 0; i < 7; i++) { const u = -1.08 + i * 0.36, t = this.sub(hb, 3.1 + u, i % 2 ? 2.2 : 1.36, -id + 0.17), P = this.put(t); if (i % 2) t.rotation.z = Math.PI; if (i % 3 === 1) F.tongs(P, 0, 0, 0, 1.25); else if (i % 3 === 0) F.hammer(P, 0, 0.05, 0, 1.2 + (i % 4) * 0.12); else F.axe(P, 0, 0, 0, 0.75); this.Q(g, cyl(0.012, 0.012, 0.09, 5, 1), iron, u, 2.17, 0.12, 0, { rx: Math.PI / 2, outline: false }); }
    }
    this.table(hb, 3.0, 1.1, 1.9, 0.9, 0, false, 'weapons');
    this.stand(hb, 5.0, 3.9, -Math.PI / 2); this.stand(hb, 3.6, 4.1, -2.6);
    { // grindstone
      const g = this.sub(hb, -5.3, 0, 2.0, 0.4); this.Q(g, cyl(0.48, 0.48, 0.16, 16, 1), toonMat({ map: T.stoneBlocks('#b8b0a0', 'grind') }), 0, 0.8, 0, 0, { rx: Math.PI / 2, ot: 0.015 });
      { const P = this.put(g); for (const s of [-1, 1]) { for (const q of [-1, 1]) { const l = box(0.08, 0.92, 0.07, 1); l.rotateZ(q * 0.32); P(l, wd, -q * 0.15, 0.42, s * 0.17, { ot: 0.008 }); } P(F.soft(0.18, 0.1, 0.1, 0.025, 1), wd, 0, 0.82, s * 0.17, { ot: 0.008 }); P(box(0.72, 0.07, 0.07, 1), wd, 0, 0.14, s * 0.17, { ot: 0.008 }); } P(cyl(0.028, 0.028, 0.56, 10, 1), F.M.iron2(), 0, 0.8, 0.04, { rx: Math.PI / 2, outline: false }); P(box(0.05, 0.22, 0.03, 1), F.M.iron2(), 0, 0.9, 0.32, { ot: 0.006 }); P(cyl(0.022, 0.022, 0.14, 8, 1), wd, 0, 0.99, 0.39, { rx: Math.PI / 2, ot: 0.006 }); P(F.board(0.62, 0.04, 0.22), wd, 0.6, 0.5, 0, { ot: 0.01 }); for (const q of [-1, 1]) P(F.leg(0.48, 0.03, 7), wd, 0.8, 0, q * 0.08, { ot: 0.006 }); P(lathe([[0.02, 0], [0.09, 0.02], [0.11, 0.12], [0.1, 0.13]], 10), F.M.iron2(), -0.42, 1.12, 0, { ot: 0.007 }); P(box(0.03, 0.5, 0.03, 1), F.M.iron(), -0.46, 0.9, 0, { outline: false }); } this.colC(hb, -5.3, 2.0, 0.55);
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
    { const g = this.sub(hb, 0, 0, -1.5); const cs = [0xe8505a, 0x5aa0e8, 0x7ad06a, 0xf0c050], P = this.put(g); for (let i = 0; i < 5; i++) F.bottle(P, -1.9 + i * 0.26, 1.085, 0.12 - (i % 2) * 0.16, cs[i % 4], i, 0.28);
      P(F.soft(0.3, 0.05, 0.22, 0.015, 1), this.wm('#5a3c2a'), 0.85, 1.11, 0, { ot: 0.008 }); P(cyl(0.014, 0.02, 0.42, 8, 1), F.M.brass(), 0.85, 1.33, 0, { outline: false }); P(F.soft(0.56, 0.022, 0.03, 0.01, 1), F.M.brass(), 0.85, 1.52, 0, { rz: 0.09, ot: 0.006 }); P(new THREE.SphereGeometry(0.026, 9, 7), F.M.gold(), 0.85, 1.55, 0, { ot: 0.005 }); for (const s of [-1, 1]) { const x = 0.85 + s * 0.27, y = 1.52 + s * 0.024; for (let k = 0; k < 3; k++) { const a = k * 2.094; P(cyl(0.003, 0.003, 0.22, 3, 1), F.M.brass(), x + Math.cos(a) * 0.045, y - 0.11, Math.sin(a) * 0.045, { rz: Math.cos(a) * 0.42, rx: -Math.sin(a) * 0.42, outline: false }); } P(lathe([[0.02, 0], [0.08, 0.012], [0.1, 0.035], [0.09, 0.03], [0.001, 0.014]], 14), F.M.gold(), x, y - 0.245, 0, { ot: 0.006 }); } // scales
      F.smallBox(P, this.wm('#9a6a45'), 1.7, 1.085, -0.05, 0.3, 0.2); for (let i = 0; i < 9; i++) P(cyl(0.028, 0.028, 0.01, 10, 1), F.M.gold(), 1.36 + (i % 3) * 0.03 + (i > 5 ? 0.09 : 0), 1.092 + (i % 6) * 0.011, 0.2 + (i > 5 ? 0.04 : 0), { ot: 0.004 }); F.openBook(P, 0.25, 1.085, -0.12, Math.PI, 0.9); }
    for (const s of [-1, 1]) this.shelf(hb, s * 2.85, -id + 0.26, 2.6, 2.7, 0, 'bottles');
    this.shelf(hb, -iw + 0.26, -0.6, 2.6, 2.5, Math.PI / 2, 'goods');
    this.shelf(hb, iw - 0.26, -0.6, 2.6, 2.5, -Math.PI / 2, 'bottles');
    this.table(hb, 3.2, 2.0, 1.6, 0.85, 0, false, 'goods');
    this.barrel(hb, -4.9, 3.3); this.crate(hb, -4.0, 3.5, 0.4, 0.7); this.barrel(hb, 5.0, -3.4); this.crate(hb, -5.0, -3.4, 0.1, 0.8);
    { const P = this.put(this.sub(hb, 0, hb.ceil - 0.3, -1.5)); for (let i = 0; i < 7; i++) F.hanging(P, -1.9 + i * 0.63, 0, -0.55 + (i % 2) * 0.1, [2, 1, 2, 0, 2, 1, 2][i]); P(cyl(0.02, 0.02, 4.3, 8, 1), this.wm('#5a3c2a'), 0, -0.02, -0.5, { rz: Math.PI / 2, ot: 0.006 }); } // herbs and onions over the counter
    this.chandelier(hb, 0, 0.9, 3.4, 0.5);
    for (const [s, u] of [['f', -1.7], ['f', 1.7], ['b', 0]]) this.sconce(hb, s, u, 2.5);
    this.patrons.push({ pos: hb.L(-4.3, -0.4), face: hb.L(-iw, -0.6) });
    this.finish(hb); return hb;
  }
  // ------------------------------------------------------------------ upstairs furniture (v2.10.1)
  // bed with its headboard at local -z of the group (against a wall); `dbl` = a double bed
  bed(hb, lx, lz, rr, color = 0x6a8ac8, dbl = false) {
    const W = dbl ? 1.6 : 1.0, Lb = dbl ? 2.1 : 2.0, g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), hx = '#' + color.toString(16).padStart(6, '0');
    const wd = this.wm('#7a5236'), dk = this.wm('#5a3c2a'), sheet = toonMat({ color: 0xf4efe4 }), quilt = toonMat({ color }), quilt2 = toonMat({ color: shadeOf(hx, 0.16) }), quilt3 = toonMat({ color: lightOf(hx, 0.4) });
    for (const s of [-1, 1]) P(F.board(0.07, 0.24, Lb), wd, s * (W / 2 + 0.03), 0.33, 0, { ot: 0.014 }); P(box(W, 0.1, Lb - 0.1, 1.5), dk, 0, 0.3, 0, { outline: false });
    P(F.soft(W - 0.02, 0.24, Lb - 0.12, 0.07, 3), sheet, 0, 0.5, 0.02, { ot: 0.012 }); P(F.soft(W + 0.12, 0.2, Lb * 0.64, 0.08, 3), quilt, 0, 0.575, Lb * 0.17, { ot: 0.016 }); P(F.soft(W + 0.14, 0.07, 0.24, 0.035, 2), quilt3, 0, 0.665, Lb * 0.17 - Lb * 0.32 + 0.12, { ot: 0.01 });
    const nx = dbl ? 5 : 3, nz = 4; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * W / nx, z = Lb * 0.17 - Lb * 0.12 + j * Lb * 0.125; const d = F.soft(0.2, 0.012, 0.2, 0.006, 1); d.rotateY(Math.PI / 4); P(d, (i + j) % 2 ? quilt2 : quilt3, x, 0.677, z, { outline: false }); } // patchwork
    for (let i = 0; i < (dbl ? 2 : 1); i++) { const p = F.soft(0.58, 0.17, 0.36, 0.08, 4); P(p, sheet, dbl ? (i ? 0.38 : -0.38) : 0, 0.68, -Lb / 2 + 0.3, { rx: 0.16, ot: 0.012 }); P(F.soft(0.59, 0.018, 0.37, 0.009, 1), quilt3, dbl ? (i ? 0.38 : -0.38) : 0, 0.68, -Lb / 2 + 0.3, { rx: 0.16, outline: false }); }
    for (const [z, h] of [[-Lb / 2 - 0.02, 1.15], [Lb / 2 + 0.01, 0.62]]) { P(box(W + 0.1, h - 0.3, 0.05, 1.5), wd, 0, 0.26 + (h - 0.3) / 2, z, { ot: 0.012 }); P(F.soft(W + 0.18, 0.08, 0.1, 0.03, 2), dk, 0, h - 0.02, z, { ot: 0.012 }); for (const s of [-1, 1]) { P(lathe([[0.04, 0], [0.055, 0.03], [0.045, 0.1], [0.058, 0.2], [0.058, h - 0.12], [0.045, h - 0.06], [0.06, h], [0.06, h + 0.03], [0.035, h + 0.05], [0.055, h + 0.1], [0.03, h + 0.16], [0.001, h + 0.17]], 12, 1), dk, s * (W / 2 + 0.06), 0, z, { ot: 0.012 }); } const n = dbl ? 3 : 2; for (let i = 0; i < n; i++) for (const q of [-1, 1]) P(F.soft(W / n - 0.12, h * 0.42, 0.02, 0.008, 1), dk, (i - (n - 1) / 2) * W / n, 0.32 + (h - 0.3) * 0.5, z + q * 0.03, { outline: false }); }
    this.col(hb, lx, lz, (W + 0.16) / 2, Lb / 2 + 0.06, rr, 1.2);
    return g;
  }
  nightstand(hb, lx, lz, rr = 0) {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#8a5a3a'), dk = this.wm('#5a3c2a');
    P(box(0.46, 0.4, 0.38, 1), wd, 0, 0.33, 0, { ot: 0.012 }); P(F.board(0.54, 0.045, 0.46), dk, 0, 0.55, 0, { ot: 0.012 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(F.leg(0.16, 0.03, 7), dk, sx * 0.19, 0, sz * 0.15, { ot: 0.006 }); for (const y of [0.24, 0.42]) { P(F.soft(0.38, 0.14, 0.03, 0.012, 1), dk, 0, y, 0.19, { ot: 0.006 }); P(new THREE.SphereGeometry(0.018, 8, 6), F.M.brass(), 0, y, 0.215, { outline: false }); }
    F.candle(P, 0.1, 0.573, 0, 0.14, this.lampM()); const b = F.soft(0.17, 0.035, 0.12, 0.01, 1); P(b, toonMat({ color: 0x3a5a8a }), -0.1, 0.59, 0.04, { ry: 0.3, ot: 0.006 });
    this.col(hb, lx, lz, 0.27, 0.23, rr, 0.7);
  }
  wardrobe(hb, lx, lz, rr = 0) { // front faces local +z
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#6e4a30'), dk = this.wm('#4a3222');
    P(box(1.2, 1.88, 0.56, 2), wd, 0, 1.04, 0, { ot: 0.02 }); P(box(1.26, 0.14, 0.62, 1), dk, 0, 0.17, 0, { ot: 0.012 }); P(box(1.28, 0.08, 0.64, 1), dk, 0, 2.0, 0, { ot: 0.012 }); P(box(1.36, 0.06, 0.7, 1), dk, 0, 2.07, 0, { ot: 0.012 }); { const a = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 18, 1, false, 0, Math.PI); a.rotateY(Math.PI / 2); a.rotateX(-Math.PI / 2); a.scale(1, 0.42, 1); P(a, dk, 0, 2.1, 0.28, { ot: 0.01 }); P(new THREE.OctahedronGeometry(0.06, 0), F.M.gold(), 0, 2.19, 0.32, { ot: 0.006 }); }
    for (const sx of [-1, 1]) { for (const sz of [-1, 1]) P(new THREE.SphereGeometry(0.06, 9, 7), dk, sx * 0.54, 0.05, sz * 0.24, { ot: 0.008 }); P(cyl(0.035, 0.035, 1.66, 9, 1), dk, sx * 0.575, 1.1, 0.285, { ot: 0.008 }); for (const [y, h] of [[1.45, 0.86], [0.62, 0.62]]) F.panel(P, dk, wd, sx * 0.28, y, 0.28, 0.48, h); P(new THREE.TorusGeometry(0.035, 0.009, 5, 12), F.M.brass(), sx * 0.07, 1.05, 0.31, { outline: false }); P(new THREE.SphereGeometry(0.018, 7, 5), F.M.brass(), sx * 0.07, 1.085, 0.305, { outline: false }); }
    this.col(hb, lx, lz, 0.62, 0.32, rr, 2.1);
  }
  chest(hb, lx, lz, rr = 0) {
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#9a6a45'), dk = this.wm('#6e4a30'), iron = toonMat({ color: 0x4a4e58 }), lid = (r, w) => { const c = new THREE.CylinderGeometry(r, r, w, 12, 1, false, 0, Math.PI), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * w, uv.getX(i)); c.rotateZ(Math.PI / 2); c.rotateX(-Math.PI / 2); return c; };
    P(box(0.9, 0.36, 0.5, 1), wd, 0, 0.23, 0, { ot: 0.014 }); P(box(0.96, 0.07, 0.56, 1), dk, 0, 0.05, 0, { ot: 0.01 }); { const l = lid(0.25, 0.9); l.scale(1, 0.72, 1); P(l, wd, 0, 0.42, 0, { ot: 0.014 }); } P(box(0.94, 0.04, 0.54, 1), iron, 0, 0.415, 0, { ot: 0.008 });
    for (const s of [-1, 1]) { P(box(0.07, 0.36, 0.53, 1), iron, s * 0.31, 0.23, 0, { outline: false }); const l = lid(0.262, 0.07); l.scale(1, 0.72, 1); P(l, iron, s * 0.31, 0.42, 0, { outline: false }); for (const y of [0.13, 0.33]) P(new THREE.SphereGeometry(0.016, 6, 5), F.M.brass(), s * 0.31, y, 0.27, { outline: false }); P(new THREE.TorusGeometry(0.06, 0.012, 5, 12, Math.PI), iron, s * 0.47, 0.27, 0, { ry: Math.PI / 2, rx: Math.PI, outline: false }); }
    P(F.soft(0.13, 0.15, 0.035, 0.014, 1), F.M.gold(), 0, 0.39, 0.265, { ot: 0.007 }); P(cyl(0.014, 0.014, 0.02, 8, 1), F.M.dark(), 0, 0.38, 0.284, { rx: Math.PI / 2, outline: false });
    this.col(hb, lx, lz, 0.48, 0.28, rr, 0.6);
  }
  armchair(hb, lx, lz, rr = 0, color = 0x8a3a3a) { // seat faces local +z
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), fab = toonMat({ color }), lt = toonMat({ color: lightOf('#' + color.toString(16).padStart(6, '0'), 0.16) }), wd = this.wm('#5a3c2a'), gd = F.M.brass();
    P(F.soft(0.8, 0.16, 0.7, 0.03, 2), fab, 0, 0.33, 0.02, { ot: 0.014 }); P(F.soft(0.62, 0.17, 0.62, 0.075, 4), lt, 0, 0.45, 0.07, { ot: 0.012 }); P(F.soft(0.76, 0.86, 0.2, 0.09, 4), fab, 0, 0.8, -0.31, { rx: -0.1, ot: 0.015 }); P(F.soft(0.58, 0.6, 0.12, 0.055, 3), lt, 0, 0.82, -0.225, { rx: -0.1, ot: 0.008 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3 - j; i++) P(new THREE.SphereGeometry(0.017, 7, 5), gd, (i - (2 - j) / 2) * 0.17, 0.74 + j * 0.17, -0.168 - j * 0.018, { outline: false });
    for (const s of [-1, 1]) { P(F.soft(0.13, 0.28, 0.66, 0.05, 2), fab, s * 0.39, 0.49, 0.03, { ot: 0.012 }); const a = cyl(0.085, 0.085, 0.68, 12, 1); a.rotateX(Math.PI / 2); P(a, fab, s * 0.39, 0.65, 0.03, { ot: 0.012 }); P(new THREE.CircleGeometry(0.06, 12), wd, s * 0.39, 0.65, 0.372, { outline: false }); P(new THREE.SphereGeometry(0.016, 7, 5), gd, s * 0.39, 0.65, 0.375, { outline: false }); for (const z of [0.29, -0.3]) P(F.leg(0.27, 0.042, 9), wd, s * 0.34, 0, z, { ot: 0.008 }); }
    for (let i = 0; i < 9; i++) P(new THREE.SphereGeometry(0.011, 6, 4), gd, -0.32 + i * 0.08, 0.285, 0.372, { outline: false }); P(F.soft(0.72, 0.05, 0.09, 0.02, 1), wd, 0, 1.235, -0.355, { ot: 0.008 });
    this.col(hb, lx, lz, 0.46, 0.42, rr, 1.1);
  }
  // a standing ornament for a corner; each style has its own: a potted shrub (timber), a painted clay jar (adobe), a floor
  // candelabrum (boards), a stack of firewood (log), a vase of blossom branches (lacquer), a standing fire basket (basalt), bales of hay and a milk can (ranch), a stump with mushrooms (grove)
  plant(hb, lx, lz) {
    const g = this.sub(hb, lx, this.y0, lz), kind = this.st.in.decor;
    if (kind === 'pot') {
      const clay = toonMat({ color: 0xc0703e }), band = toonMat({ color: 0x2f7a7a });
      const b = this.Q(g, new THREE.SphereGeometry(0.3, 12, 9), clay, 0, 0.42, 0, 0, { ot: 0.02 }); b.scale.set(1, 1.3, 1);
      this.Q(g, cyl(0.12, 0.15, 0.22, 10, 1), clay, 0, 0.86, 0, 0, { ot: 0.015 }); this.Q(g, cyl(0.17, 0.17, 0.05, 10, 1), clay, 0, 0.98, 0, 0, { outline: false });
      this.Q(g, new THREE.TorusGeometry(0.295, 0.03, 4, 18), band, 0, 0.5, 0, 0, { rx: Math.PI / 2, outline: false }); this.Q(g, new THREE.TorusGeometry(0.25, 0.022, 4, 18), band, 0, 0.72, 0, 0, { rx: Math.PI / 2, outline: false });
      this.colC(hb, lx, lz, 0.32); return;
    }
    if (kind === 'candelabra') {
      const iron = toonMat({ color: 0x2e2a34 }), wax = toonMat({ color: 0xeef0f6 }), lm = this.lampM();
      this.Q(g, cyl(0.2, 0.24, 0.06, 8, 1), iron, 0, 0.03, 0); this.Q(g, cyl(0.03, 0.04, 1.4, 6, 1), iron, 0, 0.72, 0, 0, { outline: false }); this.Q(g, box(0.62, 0.04, 0.04, 1), iron, 0, 1.4, 0, 0, { outline: false });
      for (const u of [-0.3, 0, 0.3]) { const h = u ? 0.2 : 0.28; this.Q(g, cyl(0.035, 0.035, h, 6, 1), wax, u, 1.43 + h / 2, 0, 0, { outline: false }); this.Q(g, new THREE.SphereGeometry(0.045, 6, 4), lm, u, 1.47 + h, 0, 0, { outline: false }); }
      this.colC(hb, lx, lz, 0.28); return;
    }
    if (kind === 'hay') {
      const hay = hayMat(), tin = toonMat({ color: 0xc4ced6 }), dark = toonMat({ color: 0x8d99a6 }), red = toonMat({ color: 0xb8493c }), cx = 0.27, cz = 0.16;
      this.Q(g, baleGeo(), hay, -0.08, 0.24, -0.05, 0, { rx: Math.PI / 2, ot: 0.03 }).scale.setScalar(0.37); this.Q(g, baleGeo(), hay, -0.1, 0.66, -0.06, 0.5, { ot: 0.03 }).scale.setScalar(0.26);
      this.Q(g, lathe([[0, 0], [0.125, 0], [0.135, 0.03], [0.135, 0.33], [0.115, 0.4], [0.07, 0.45], [0.07, 0.51], [0.1, 0.53], [0.1, 0.56], [0.045, 0.585], [0, 0.59]], 16), tin, cx, 0, cz, 0, { ot: 0.012 });
      for (const y of [0.05, 0.31]) this.Q(g, new THREE.TorusGeometry(0.136, 0.009, 4, 18), y > 0.1 ? red : dark, cx, y, cz, 0, { rx: Math.PI / 2, outline: false }); for (const s of [-1, 1]) this.Q(g, new THREE.TorusGeometry(0.045, 0.01, 4, 10), dark, cx + s * 0.118, 0.42, cz, 0, { outline: false });
      this.colC(hb, lx, lz, 0.4); return;
    }
    if (kind === 'stump') { // (v0.18) a stump with its rings for a stand, and a cluster of mushrooms that glow a little
      const bark = toonMat({ map: T.barkTex('#86634a') }), ring = toonMat({ map: T.stumpTex() }), pale = toonMat({ color: 0xf2e6cc }), cap = toonMat({ color: 0xffc860, emissive: 0x7a4a10 });
      this.Q(g, cyl(0.27, 0.34, 0.5, 14, 2), bark, 0, 0.25, 0, 0, { ot: 0.016 }); this.Q(g, new THREE.CircleGeometry(0.262, 20), ring, 0, 0.503, 0, 0, { rx: -Math.PI / 2, outline: false });
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; this.Q(g, new THREE.ConeGeometry(0.09, 0.3, 6), bark, Math.sin(a) * 0.33, 0.08, Math.cos(a) * 0.33, a, { rx: 0.9, ot: 0.012 }); }
      for (const [px, pz, h, r] of [[0.04, 0.02, 0.26, 0.105], [-0.12, 0.07, 0.17, 0.075], [0.13, -0.1, 0.14, 0.066], [-0.04, -0.14, 0.2, 0.08]]) { this.Q(g, cyl(r * 0.26, r * 0.36, h, 8, 1), pale, px, 0.5 + h / 2, pz, 0, { ot: 0.008 }); const c = new THREE.SphereGeometry(r, 14, 7, 0, 6.283, 0, 1.6); c.scale(1, 0.78, 1); this.Q(g, c, cap, px, 0.49 + h, pz, 0, { ot: 0.008 }); }
      this.colC(hb, lx, lz, 0.38); return;
    }
    if (kind === 'firewood') {
      const bark = toonMat({ map: T.barkTex('#7a5a40') }), end = toonMat({ color: 0xd8b888 });
      for (const [u, v, n] of [[-0.21, 0.11, 3], [0, 0.29, 2], [0, 0.47, 1]]) for (let i = 0; i < n; i++) { const px = (n === 3 ? -0.21 : n === 2 ? -0.105 : 0) + i * 0.21; void u; this.Q(g, cyl(0.1, 0.1, 0.7, 7, 1), bark, px, v, 0, 0, { rx: Math.PI / 2, ot: 0.012 }); for (const k of [-1, 1]) this.Q(g, new THREE.CircleGeometry(0.09, 7), end, px, v, k * 0.351, k > 0 ? 0 : Math.PI, { outline: false }); }
      this.colC(hb, lx, lz, 0.38); return;
    }
    if (kind === 'blossom') {
      const vase = toonMat({ color: 0xeef2f8 }), blue = toonMat({ color: 0x3a5aa8 }), twig = toonMat({ color: 0x3a2a2a }), pink = toonMat({ color: 0xf4a8c4 }), pink2 = toonMat({ color: 0xffd0e0 });
      const v = this.Q(g, new THREE.SphereGeometry(0.22, 12, 9), vase, 0, 0.32, 0, 0, { ot: 0.015 }); v.scale.set(1, 1.4, 1); this.Q(g, cyl(0.08, 0.1, 0.24, 10, 1), vase, 0, 0.7, 0, 0, { ot: 0.012 });
      this.Q(g, new THREE.TorusGeometry(0.215, 0.02, 4, 16), blue, 0, 0.36, 0, 0, { rx: Math.PI / 2, outline: false });
      for (const [a, l, tilt] of [[0.3, 0.9, 0.35], [2.4, 0.75, 0.45], [4.3, 0.85, 0.3]]) { const dx = Math.cos(a) * Math.sin(tilt) * l / 2, dz = Math.sin(a) * Math.sin(tilt) * l / 2, t = this.Q(g, box(0.03, l, 0.03, 1), twig, dx, 0.8 + l / 2 * Math.cos(tilt), dz, 0, { outline: false }); t.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
        for (let k = 0; k < 4; k++) { const f = 0.45 + k * 0.17; this.Q(g, new THREE.IcosahedronGeometry(0.07 + (k % 2) * 0.02, 0), k % 2 ? pink : pink2, dx * 2 * f + Math.cos(a + k) * 0.05, 0.8 + l * Math.cos(tilt) * f, dz * 2 * f + Math.sin(a + k) * 0.05, 0, { outline: false }); } }
      this.colC(hb, lx, lz, 0.3); return;
    }
    if (kind === 'brazier') {
      const iron = toonMat({ color: 0x2a2628 });
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, l = this.Q(g, box(0.05, 0.95, 0.05, 1), iron, Math.cos(a) * 0.13, 0.45, Math.sin(a) * 0.13, 0, { outline: false }); l.rotation.set(-Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25); }
      this.Q(g, cyl(0.16, 0.3, 0.26, 10, 1), iron, 0, 0.98, 0, 0, { ot: 0.02 });
      this.Q(g, new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10), toonMat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1 }), 0, 1.1, 0, 0, { outline: false });
      const f = new THREE.Mesh(F.flame(0.14, 0.46), glowMat(0xffa040)); f.position.set(0, 1.35, 0); g.add(f); this.flames.push(f);
      this.colC(hb, lx, lz, 0.34); return;
    }
    F.pottedPlant(this.put(g), 1.05);
    this.colC(hb, lx, lz, 0.3);
  }
  sconceAt(hb, lx, lz, rr, y) { F.wallLamp(this.put(this.sub(hb, lx, y, lz, rr)), this.lampM()); } // on any wall: the lamp sticks out along local +z of the group
  // ------------------------------------------------------------------ guild upstairs props (v2.11)
  chair(hb, lx, lz, rr = 0, high = false) { // seat faces local +z
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#7a5236'), dk = this.wm('#5a3c2a'), bh = high ? 1.05 : 0.6, red = toonMat({ color: high ? 0x7a2f3a : 0x8a6a3a });
    P(F.board(0.48, 0.045, 0.46), wd, 0, 0.455, 0, { ot: 0.01 }); P(F.soft(0.42, 0.07, 0.4, 0.032, 3), red, 0, 0.5, 0.01, { ot: 0.008 }); for (const sx of [-1, 1]) { P(F.leg(0.44, 0.034), dk, sx * 0.2, 0, 0.18, { ot: 0.008 }); P(box(0.05, 0.5 + bh, 0.05, 1), dk, sx * 0.205, (0.5 + bh) / 2, -0.205, { ot: 0.008 }); P(new THREE.SphereGeometry(0.036, 9, 7), dk, sx * 0.205, 0.53 + bh, -0.205, { ot: 0.006 }); P(box(0.03, 0.03, 0.36, 1), dk, sx * 0.2, 0.17, 0, { outline: false }); } P(box(0.38, 0.03, 0.03, 1), dk, 0, 0.2, 0, { outline: false });
    if (high) { P(F.soft(0.36, bh - 0.22, 0.06, 0.028, 2), red, 0, 0.52 + bh / 2, -0.19, { ot: 0.008 }); P(F.soft(0.46, 0.14, 0.055, 0.025, 1), dk, 0, 0.45 + bh, -0.205, { ot: 0.01 }); P(new THREE.OctahedronGeometry(0.045, 0), F.M.gold(), 0, 0.47 + bh, -0.17, { ot: 0.005 }); for (const s of [-1, 1]) { P(F.soft(0.05, 0.04, 0.4, 0.018, 1), dk, s * 0.23, 0.74, 0, { ot: 0.008 }); P(F.baluster(0.24, 0.026), dk, s * 0.23, 0.49, 0.16, { ot: 0.006 }); } }
    else for (let k = 0; k < 3; k++) P(F.soft(0.38, 0.085, 0.028, 0.012, 1), wd, 0, 0.62 + k * 0.17, -0.205 - k * 0.004, { ot: 0.008 });
    this.colC(hb, lx, lz, 0.3);
  }
  candles(hb, lx, lz) { const P = this.put(this.sub(hb, lx, this.y0, lz)); for (const [u, v, h] of [[-0.3, 0.16, 0.22], [0.36, -0.12, 0.16], [0.52, 0.12, 0.12]]) F.candle(P, u, 0.85, v, h, this.lampM()); F.openBook(P, 0.02, 0.85, 0.05, 0.2); F.bookPile(P, -0.45, 0.85, -0.14, 3, 2); }
  lectern(hb, lx, lz, rr = 0) { // a reading stand with an open book; the reader stands at local +z
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#6e4a30'), dk = this.wm('#4e3424');
    P(lathe([[0.3, 0], [0.31, 0.05], [0.24, 0.09], [0.12, 0.13], [0.09, 0.2], [0.075, 0.3], [0.11, 0.5], [0.1, 0.62], [0.06, 0.8], [0.09, 0.9], [0.09, 0.98], [0.05, 1.04]], 14, 1), dk, 0, 0, 0, { ot: 0.012 });
    const t = new THREE.Group(); t.position.set(0, 1.09, 0); t.rotation.x = 0.35; g.add(t); const Q = this.put(t); Q(F.board(0.66, 0.05, 0.48), wd, 0, 0, 0, { ot: 0.012 }); Q(F.soft(0.66, 0.06, 0.04, 0.015, 1), dk, 0, 0.03, 0.24, { ot: 0.008 }); F.openBook(Q, 0, 0.028, 0, 0, 1.25); for (const s of [-1, 1]) Q(new THREE.SphereGeometry(0.026, 8, 6), F.M.brass(), s * 0.33, 0.03, 0.24, { outline: false });
    this.colC(hb, lx, lz, 0.35);
  }
  globe(hb, lx, lz) {
    const g = this.sub(hb, lx, this.y0, lz), P = this.put(g), wd = this.wm('#6e4a30'), brass = F.M.brass(), sea = toonMat({ color: 0x4a7ab0 }), land = [toonMat({ color: 0x8ab06a }), toonMat({ color: 0xc8b078 })];
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, l = F.leg(0.78, 0.04); l.rotateZ(0.12); l.translate(0.3, 0, 0); l.rotateY(a); P(l, wd, 0, 0, 0, { ot: 0.008 }); } P(new THREE.TorusGeometry(0.27, 0.018, 5, 22), wd, 0, 0.24, 0, { rx: Math.PI / 2, outline: false }); P(new THREE.TorusGeometry(0.42, 0.035, 6, 32), wd, 0, 0.98, 0, { rx: Math.PI / 2, ot: 0.01 }); P(new THREE.TorusGeometry(0.385, 0.014, 5, 32), brass, 0, 0.98, 0, { ry: 0.5, outline: false });
    P(new THREE.SphereGeometry(0.34, 26, 18), sea, 0, 0.98, 0, { ot: 0.012 }); for (const [a, b, r, k] of [[0.4, 0.5, 0.17, 0], [0.75, 0.2, 0.13, 0], [2.2, 0.3, 0.19, 1], [2.55, -0.1, 0.12, 0], [3.9, 0.6, 0.13, 1], [4.6, 0.0, 0.2, 0], [5.0, -0.5, 0.12, 1], [1.3, -0.6, 0.12, 0]]) { const c = new THREE.SphereGeometry(0.343, 10, 4, 0, Math.PI * 2, 0, r / 0.34); c.rotateX(Math.PI / 2 - b); c.rotateY(a); P(c, land[k], 0, 0.98, 0, { outline: false }); }
    for (const s of [-1, 1]) P(new THREE.SphereGeometry(0.026, 8, 6), brass, 0, 0.98 + s * 0.375, 0, { outline: false });
    this.colC(hb, lx, lz, 0.4);
  }
  desk(hb, lx, lz) { // the chief's desk: drawers under it; papers, an inkwell with a quill, a lamp, a stack of books on it
    const g = this.sub(hb, lx, this.y0, lz), P = this.put(g), paper = F.M.paper(), wd = this.wm('#7a5236'), dk = this.wm('#4e3424');
    for (const s of [-1, 1]) { P(box(0.52, 0.62, 0.78, 1.5), wd, s * 0.74, 0.42, 0, { ot: 0.012 }); for (const y of [0.22, 0.42, 0.62]) for (const z of [-1, 1]) { P(F.soft(0.44, 0.16, 0.03, 0.012, 1), dk, s * 0.74, y, z * 0.39, { ot: 0.006 }); P(new THREE.SphereGeometry(0.018, 8, 6), F.M.brass(), s * 0.74, y, z * 0.415, { outline: false }); } } P(box(1.0, 0.5, 0.03, 1.5), wd, 0, 0.5, 0.33, { ot: 0.01 }); P(F.soft(1.7, 0.006, 0.7, 0.003, 1), toonMat({ color: 0x3a4a3a }), 0, 0.853, 0, { outline: false });
    for (let i = 0; i < 3; i++) { P(box(0.3, 0.006, 0.4, 1), paper, -0.3 + i * 0.14, 0.86 + i * 0.006, 0.05, { ry: 0.15 * (i - 1), outline: false }); if (i === 2) for (let q = 0; q < 6; q++) P(box(0.2 - (q % 3) * 0.03, 0.002, 0.01, 1), toonMat({ color: 0x5a4a48 }), -0.03, 0.877, -0.08 + q * 0.045, { ry: 0.15, outline: false }); } P(cyl(0.032, 0.032, 0.012, 10, 1), toonMat({ color: 0xb8302a }), 0.04, 0.88, 0.2, { outline: false });
    P(lathe([[0.05, 0], [0.065, 0.01], [0.06, 0.05], [0.03, 0.075], [0.035, 0.09]], 12), toonMat({ color: 0x2a2a3a }), 0.42, 0.85, -0.15, { ot: 0.007 }); { const f = new THREE.PlaneGeometry(0.055, 0.32, 2, 6), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.32 + 0.5; p.setX(i, p.getX(i) * Math.sin(Math.min(1, t * 1.1 + 0.05) * Math.PI) + t * t * 0.08); } f.computeVertexNormals(); P(f, toonMat({ color: 0xf6f4ec, side: THREE.DoubleSide }), 0.43, 1.06, -0.15, { rz: -0.25, outline: false }); }
    P(lathe([[0.09, 0], [0.1, 0.015], [0.05, 0.04], [0.025, 0.08], [0.025, 0.2], [0.05, 0.22]], 12), F.M.brass(), -0.85, 0.85, -0.2, { ot: 0.008 }); P(lathe([[0.06, 0], [0.085, 0.05], [0.07, 0.12], [0.035, 0.17]], 12), this.lampM(), -0.85, 1.07, -0.2, { ot: 0.007 }); F.bookPile(P, 0.8, 0.85, 0.15, 4, 0);
  }
  cabinet(hb, lx, lz, rr = 0) { // a glass-fronted cabinet of trophies; front faces local +z
    const g = this.sub(hb, lx, this.y0, lz, rr), wd = this.wm('#5a3c2a'), glass = toonMat({ color: 0xcfe6f5, transparent: true, opacity: 0.25, noCache: true });
    { const P = this.put(g), dk = this.wm('#4a3222'); P(box(1.78, 0.07, 0.6, 1), dk, 0, 2.2, 0, { ot: 0.012 }); P(box(1.7, 0.1, 0.52, 1), dk, 0, 0.05, 0, { ot: 0.01 }); for (const s of [-1, 1]) { P(cyl(0.035, 0.035, 1.76, 9, 1), dk, s * 0.76, 1.18, 0.235, { ot: 0.008 }); P(box(0.05, 1.7, 0.03, 1), dk, s * 0.035, 1.18, 0.235, { outline: false }); P(new THREE.SphereGeometry(0.022, 8, 6), F.M.brass(), s * 0.04, 1.15, 0.262, { outline: false }); F.panel(P, dk, wd, s * 0.4, 0.17, 0.23, 0.7, 0.22); for (const y of [0.72, 1.42]) P(box(0.7, 0.022, 0.02, 1), dk, s * 0.4, y + 0.3, 0.235, { outline: false }); } }
    this.Q(g, box(1.6, 2.1, 0.06, 2), wd, 0, 1.05, -0.2); for (const s of [-1, 1]) this.Q(g, box(0.08, 2.1, 0.46, 1), wd, s * 0.76, 1.05, 0); this.Q(g, box(1.7, 0.1, 0.52, 1), wd, 0, 2.12, 0, 0, { ot: 0.02 }); this.Q(g, box(1.6, 0.3, 0.46, 1), wd, 0, 0.15, 0, 0, { ot: 0.02 });
    const items = [[0xd8dee8, 'fang'], [0x9fe0ff, 'gem'], [0xd9b24c, 'cup'], [0xc8553d, 'gem'], [0xe8e0d0, 'horn'], [0x7ad06a, 'gem']];
    for (let r = 0; r < 2; r++) { const y = 0.72 + r * 0.7; this.Q(g, box(1.5, 0.04, 0.42, 1), wd, 0, y - 0.04, 0, 0, { outline: false }); for (let i = 0; i < 3; i++) { const [c, k] = items[r * 3 + i], u = -0.45 + i * 0.45, m = toonMat({ color: c, emissive: k === 'gem' ? c : 0x000000, emissiveIntensity: k === 'gem' ? 0.35 : 0 }); if (k === 'gem') this.Q(g, new THREE.OctahedronGeometry(0.12, 0), m, u, y + 0.14, 0, 0, { ot: 0.012 }); else if (k === 'cup') { this.Q(g, cyl(0.1, 0.06, 0.16, 8, 1), m, u, y + 0.18, 0, 0, { ot: 0.012 }); this.Q(g, cyl(0.07, 0.08, 0.06, 8, 1), m, u, y + 0.03, 0, 0, { outline: false }); } else this.Q(g, new THREE.ConeGeometry(0.06, 0.34, 6), m, u, y + 0.1, 0, 0, { rz: k === 'horn' ? 1.1 : 1.4, ot: 0.012 }); } }
    this.Q(g, new THREE.PlaneGeometry(1.5, 1.6), glass, 0, 1.15, 0.22, 0, { outline: false, shadow: false });
    this.col(hb, lx, lz, 0.82, 0.28, rr, 2.2);
  }
  wallMap(hb, lx, lz, rr) { // the campaign map of the floor, framed on a wall (front faces local +z)
    const g = this.sub(hb, lx, this.y0, lz, rr), frame = this.wm('#5a3c2a'), parch = toonMat({ map: T.mapParchment(), noCache: true });
    this.Q(g, box(2.4, 1.6, 0.05, 1), frame, 0, 1.75, 0.0, 0, { ot: 0.015 }); this.Q(g, new THREE.PlaneGeometry(2.2, 1.4), parch, 0, 1.75, 0.03, 0, { outline: false, shadow: false });
    { const P = this.put(g); for (const s of [-1, 1]) { P(F.soft(2.46, 0.1, 0.07, 0.025, 1), frame, 0, 1.75 + s * 0.76, 0.02, { ot: 0.01 }); P(F.soft(0.1, 1.62, 0.07, 0.025, 1), frame, s * 1.18, 1.75, 0.02, { ot: 0.01 }); for (const q of [-1, 1]) { P(F.soft(0.17, 0.17, 0.08, 0.02, 1), F.M.gold(), s * 1.17, 1.75 + q * 0.75, 0.025, { ot: 0.008 }); } } for (const [u, v, c] of [[-0.5, 0.2, 0xc8453d], [0.3, -0.15, 0x3d6fa8], [0.72, 0.36, 0xc8453d], [-0.1, 0.42, 0xd2a84a]]) { P(new THREE.SphereGeometry(0.024, 8, 6), toonMat({ color: c }), u, 1.75 + v, 0.06, { outline: false }); P(cyl(0.004, 0.004, 0.05, 4, 1), F.M.steelD(), u, 1.75 + v, 0.04, { rx: Math.PI / 2, outline: false }); } }
  }
  campaign(hb, lx, lz) { // a map spread on the strategy table, with markers
    const g = this.sub(hb, lx, this.y0, lz), parch = toonMat({ map: T.mapParchment(), noCache: true });
    this.Q(g, box(2.2, 0.01, 0.8, 1), parch, 0, 0.856, 0, 0.04, { outline: false });
    const cs = [0xc8553d, 0x3d6fa8, 0xd9b24c, 0x3d6fa8, 0xc8553d]; for (let i = 0; i < 5; i++) this.Q(g, lathe([[0.045, 0], [0.05, 0.015], [0.025, 0.04], [0.018, 0.08], [0.034, 0.1], [0.03, 0.125], [0.001, 0.15]], 10), toonMat({ color: cs[i] }), -0.8 + i * 0.4, 0.862, ((i * 37) % 5 - 2) * 0.1, 0, { ot: 0.006 }); { const P = this.put(g); F.candle(P, -1.35, 0.85, 0.1, 0.18, this.lampM()); F.candle(P, 1.36, 0.85, -0.12, 0.13, this.lampM()); F.bookPile(P, 1.36, 0.85, 0.22, 3, 1); F.mug(P, -1.3, 0.85, -0.25, 1.2); F.mug(P, 1.2, 0.85, 0.02, 2.4, true); }
  }
  trophies(hb, lx, lz, rr) { // mounted trophies and crossed swords on a wall (front faces local +z)
    const g = this.sub(hb, lx, this.y0, lz, rr), P = this.put(g), wd = this.wm('#5a3c2a'), bone = toonMat({ color: 0xe8e0d0 }), bone2 = toonMat({ color: 0xcfc2a8 }), dark = F.M.dark();
    { const sh = new THREE.Shape(); sh.moveTo(-0.44, 0.42); sh.quadraticCurveTo(0, 0.56, 0.44, 0.42); sh.quadraticCurveTo(0.46, -0.16, 0, -0.52); sh.quadraticCurveTo(-0.46, -0.16, -0.44, 0.42); const b = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 8 }); P(b, wd, 0, 2.2, 0.01, { ot: 0.012 }); }
    { const c = new THREE.SphereGeometry(0.2, 18, 12); c.scale(0.95, 0.95, 1.05); P(c, bone, 0, 2.28, 0.24, { ot: 0.01 }); P(F.soft(0.2, 0.18, 0.42, 0.06, 3), bone, 0, 2.17, 0.46, { rx: 0.3, ot: 0.01 }); for (const s of [-1, 1]) { P(new THREE.SphereGeometry(0.058, 10, 8), dark, s * 0.105, 2.28, 0.385, { outline: false }); P(new THREE.SphereGeometry(0.022, 7, 5), dark, s * 0.045, 2.14, 0.68, { outline: false }); P(new THREE.TorusGeometry(0.075, 0.022, 5, 12, 3), bone2, s * 0.11, 2.3, 0.37, { ry: s * 0.35, outline: false }); P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.13, 0.1, 0.14], [0.34, 0.2, 0.1], [0.48, 0.42, 0.2], [0.42, 0.62, 0.34]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z))), 14, 0.035, 8), bone2, s * 0, 2.28, 0, { ot: 0.008 }); const tp = new THREE.ConeGeometry(0.036, 0.16, 8); P(tp, bone2, s * 0.405, 2.96, 0.39, { rz: s * 0.25, rx: 0.6, ot: 0.006 }); for (let i = 0; i < 4; i++) P(new THREE.ConeGeometry(0.018, 0.07, 5), bone, s * 0.085, 2.09 - i * 0.014, 0.36 + i * 0.085, { rx: Math.PI, outline: false }); } } // the skull of a horned beast
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const sg = new THREE.Group(); sg.position.set(s * 1.15 + q * 0.0, 2.05, 0.05 + (q > 0 ? 0.03 : 0)); sg.rotation.z = q * 0.7; g.add(sg); F.sword(this.put(sg), 0, -0.42, 0, { l: 1.05, kind: q > 0 ? 0 : 1 }); }
    for (const s of [-1, 1]) { const d = new THREE.SphereGeometry(0.4, 22, 8, 0, Math.PI * 2, 0, 0.95); d.rotateX(Math.PI / 2); d.scale(0.9, 0.9, 0.35); P(d, toonMat({ color: s < 0 ? 0x2f4a8a : 0x8a3a3a }), s * 1.15, 2.05, 0.0, { ot: 0.01 }); P(new THREE.TorusGeometry(0.295, 0.028, 6, 26), F.M.steelD(), s * 1.15, 2.05, 0.085, { ot: 0.007 }); P(new THREE.SphereGeometry(0.075, 12, 8), F.M.gold(), s * 1.15, 2.05, 0.14, { ot: 0.007 }); }
  }
  // an inner wall of the upper storey along local x (ax 'x', at z) or z (ax 'z', at x) from a0 to a1, with open doorways
  // doors: [[centre, side the leaf opens to (+1/-1)], ...]; the open leaf rests against the wall inside the room
  partition(hb, ax, at, a0, a1, doors = []) {
    const { inWallM, wainM, beamM, frameM, leafM, leafD } = hb.mats, y0 = hb.up, H2 = hb.uc - hb.up, T2 = 0.14, dw = 1.3, dh = 2.3;
    const put = (geo, m, a, y, n, op) => ax === 'x' ? this.P(hb, geo, m, a, y, at + n, 0, op) : this.P(hb, geo, m, at + n, y, a, Math.PI / 2, op);
    const cut = [a0]; for (const [c] of doors) cut.push(c - dw / 2, c + dw / 2); cut.push(a1);
    const colW = (c0, c1, yb, hh, move) => { const c = (c0 + c1) / 2, hl = (c1 - c0) / 2; const [px, pz] = ax === 'x' ? hb.L(c, at) : hb.L(at, c); this.inner.collideBox(px, pz, ax === 'x' ? hl : T2 / 2 + 0.05, ax === 'x' ? T2 / 2 + 0.05 : hl, hb.ry, move ? { y0: yb, h: hh, ly: UPPER } : { y0: yb, h: hh, move: false }); };
    for (let i = 0; i < cut.length; i += 2) {
      const c0 = cut[i], c1 = cut[i + 1], L = c1 - c0; if (L <= 0.02) continue;
      put(box(L, H2, T2, 3), inWallM, (c0 + c1) / 2, y0 + H2 / 2, 0, { outline: false });
      if (hb.wy) { put(box(L, 1.0, T2 + 0.08, 2), wainM, (c0 + c1) / 2, y0 + 0.5, 0, { outline: false }); put(box(L, 0.08, T2 + 0.14, 1), beamM, (c0 + c1) / 2, y0 + 1.02, 0, { ot: 0.012 }); }
      colW(c0, c1, y0, H2, true);
    }
    for (const [c, side] of doors) {
      put(box(dw, H2 - dh, T2, 2), inWallM, c, y0 + dh + (H2 - dh) / 2, 0, { outline: false });
      for (const s of [-1, 1]) put(box(0.12, dh, T2 + 0.1, 1), frameM, c + s * (dw / 2 + 0.06), y0 + dh / 2, 0, { ot: 0.015 });
      put(box(dw + 0.36, 0.14, T2 + 0.1, 1), frameM, c, y0 + dh + 0.07, 0, { ot: 0.015 });
      { const g = ax === 'x' ? this.sub(hb, c - dw + 0.02, y0 + 0.02, at + side * (T2 / 2 + 0.075)) : this.sub(hb, at + side * (T2 / 2 + 0.075), y0 + 0.02, c - dw + 0.02, Math.PI / 2); F.doorLeaf(this.put(g), dw - 0.1, dh - 0.08, leafM, leafD, ax === 'x' ? 1 : -1); }
      colW(c - dw / 2, c + dw / 2, y0 + dh - 0.05, H2 - dh + 0.05, false);
    }
  }
  inn(x, z, ry) {
    const th = this.theme, w = 14, d = 10;
    // stairs along the left wall, rising from the front (+z) to the back; the stairwell opens the ceiling above them
    const SP = stairPlan(w, d, -1, 15, 3.95), hole = SP.hole;
    const hb = this.hall('宿屋', x, z, ry, { w, d, h: 4.4, H: 8.6, roofH: 5.0, roof: '#5a8a4a', door: { w: 2.2, h: 3.0 }, doorLights: false, chimney: [w / 2 - 0.85, -0.6], lightAt: [1.0, 0], hole, upper: { ceil: 7.9, lightAt: [0.5, -0.7] },
      win: [['f', -4.4, 2.2, 1.3, 1.5], ['f', 4.4, 2.2, 1.3, 1.5], ['r', 2.7, 2.3, 1.1, 1.3], ['b', 2.0, 2.4, 1.2, 1.4], ['b', 5.0, 2.4, 1.2, 1.4],
        ...[-4.4, -1.6, 1.6, 4.4].map((u) => ['f', u, 6.5, 1.1, 1.3, true]), ...[-2.4, 2.4].flatMap((u) => [['l', u, 6.5, 1.1, 1.3, true], ['r', u, 6.5, 1.1, 1.3, true]]), ['b', -3, 6.5, 1.1, 1.3, true], ['b', 3, 6.5, 1.1, 1.3, true]] });
    const BS = hb.BS, gs = hb.gs, UP = hb.up, UC = hb.uc;
    BS.sign(gs, '宿屋', 'bed', '#3a6a4a', 0, 3.8, d / 2 + 0.1);
    for (const s of [-1, 1]) { BS.piece(gs, box(0.08, 0.08, 0.4, 1), toonMat({ color: 0x3a3440 }), s * 1.8, 2.9, d / 2 + 0.2, 0, { outline: false }); BS.piece(gs, box(0.22, 0.3, 0.22, 1), this.lampM(), s * 1.8, 2.7, d / 2 + 0.36, 0, { ot: 0.02 }); }
    const green = toonMat({ color: 0x6aa84a }), pink = toonMat({ color: 0xf08aa8 });
    for (const s of [-1, 1]) { BS.piece(gs, box(1.5, 0.26, 0.32, 1), this.wm('#8a5a3a'), s * 4.4, 1.35, d / 2 + 0.2, 0, { ot: 0.02 }); for (let i = 0; i < 4; i++) BS.piece(gs, new THREE.SphereGeometry(0.17, 6, 5), i % 2 ? pink : green, s * 4.4 - 0.55 + i * 0.37, 1.55, d / 2 + 0.22, 0, { ot: 0.015 }); }
    void th;
    const iw = hb.iw, id = hb.id;
    // ---------------- ground floor (its colliders only stop actors downstairs)
    this.ly = GROUND;
    this.counter(hb, -3.8, -2.0, 4.0);
    this.spots.inn = { pos: hb.L(-3.8, -3.0), face: hb.L(-3.8, 3) };
    this.shelf(hb, -3.8, -id + 0.26, 3.6, 2.4, 0, 'bottles');
    { const P = this.put(this.sub(hb, -3.8, 0, -2.0)); for (let i = 0; i < 3; i++) F.mug(P, 0.9 + i * 0.22, 1.085, -0.12 + (i % 2) * 0.16, i, i === 1); F.plate(P, -1.2, 1.085, 0.05, 2); F.plate(P, -0.75, 1.085, -0.1, 0); F.candle(P, 1.75, 1.085, 0.05, 0.18, this.lampM()); F.openBook(P, 0.1, 1.085, -0.08, Math.PI, 0.95); P(lathe([[0.001, 0.07], [0.02, 0.07], [0.03, 0.055], [0.05, 0.03], [0.055, 0]].reverse(), 12), F.M.gold(), -1.7, 1.085, 0.2, { ot: 0.006 }); const H = this.put(this.sub(hb, -3.8, hb.ceil - 0.02, -1.9)); for (let i = 0; i < 5; i++) F.hanging(H, -1.5 + i * 0.75, 0, -0.1, [0, 1, 0, 2, 1][i]); }
    this.barrel(hb, -6.0, -3.9);
    this.hearth(hb, iw - 0.45, -0.6, -Math.PI / 2, 2.4);
    this.rug(hb, 4.5, -0.6, 1.6, 2.6, 0x8a3a3a, 0);
    this.table(hb, 2.9, 1.7, 2.0); this.table(hb, 2.6, -2.6, 2.0); // an aisle stays clear from the door to the counter
    this.roundTable(hb, -2.9, 2.5, 0.7);
    this.chandelier(hb, 2.9, 1.7, 3.3, 0.6); this.chandelier(hb, 2.6, -2.6, 3.3, 0.5);
    for (const [s, u] of [['f', -2.6], ['f', 2.6], ['b', 3.5], ['r', 3.4]]) this.sconce(hb, s, u, 2.5);
    this.ly = null;
    // ---------------- the staircase; upstairs rooms: [x0, x1, z0, z1], a point inside the doorway and one outside it in the corridor
    hb.room.levels = this.stairs(hb, SP, {
      zones: [{ r: [-iw, 0, -id, -1.6], inP: [-3.0, -2.35], outP: [-3.0, -0.75] }, { r: [0, iw, -id, -1.6], inP: [3.4, -2.35], outP: [3.4, -0.75] },
        { r: [-3.0, 2.3, 0.2, id], inP: [-0.6, 0.95], outP: [-0.6, -0.65] }, { r: [2.3, iw, 0.2, id], inP: [4.2, 0.95], outP: [4.2, -0.65] }],
      hall: [[-iw, iw, -1.6, 0.2], [-iw, -3.0, 0.2, id]],
    });
    // ---------------- upper storey: a corridor, four guest rooms and a reading corner by the stairwell
    this.y0 = UP; this.ly = UPPER; this.top = UC;
    this.partition(hb, 'x', -1.6, -iw, iw, [[-3.0, -1], [3.4, -1]]);
    this.partition(hb, 'z', 0, -id, -1.6);
    this.partition(hb, 'x', 0.2, -3.0, iw, [[-0.6, 1], [4.2, 1]]);
    this.partition(hb, 'z', 2.3, 0.2, id);
    this.partition(hb, 'z', -3.0, 0.2, id);
    { // the chimney breast rises through the upper floor
      const st = toonMat({ map: T.stoneBlocks(shadeOf(this.theme.stone, 0.04), 'hearth') }), H2 = UC - UP;
      this.P(hb, box(0.7, H2, 1.5, 2), st, iw - 0.35, UP + H2 / 2, -0.6); const p = hb.L(iw - 0.35, -0.6); this.inner.collideBox(p[0], p[1], 0.4, 0.78, hb.ry, { y0: UP, h: H2, ly: UPPER });
    }
    // corridor: runner, lamps, a side table
    this.rug(hb, 0.3, -0.7, 10.6, 0.95, 0x3a6a4a);
    this.chandelier(hb, -1.6, -0.7, UC - 0.85, 0.42); this.chandelier(hb, 3.0, -0.7, UC - 0.85, 0.42);
    this.table(hb, 5.3, -0.45, 0.7, 0.5, Math.PI / 2, false, 'none'); this.plant(hb, 5.45, -1.2);
    this.sconceAt(hb, 1.2, -1.6 + 0.08, 0, UP + 2.2); this.sconceAt(hb, 1.0, 0.2 - 0.08, Math.PI, UP + 2.2);
    // room A (back left): two beds
    this.bed(hb, -5.3, -id + 1.05, 0, 0x6a8ac8); this.bed(hb, -1.3, -id + 1.05, 0, 0xc86a6a); this.nightstand(hb, -3.4, -id + 0.3);
    this.chest(hb, -5.3, -2.25); this.rug(hb, -3.3, -3.0, 1.6, 1.0, 0x5a7aa8); this.sconceAt(hb, -0.08, -3.1, -Math.PI / 2, UP + 2.2);
    // room B (back right): two beds and a wardrobe
    this.bed(hb, 1.45, -id + 1.05, 0, 0x7ab07a); this.bed(hb, 5.35, -id + 1.05, 0, 0xd8b45a); this.nightstand(hb, 3.0, -id + 0.3);
    this.wardrobe(hb, 0.4, -2.35, Math.PI / 2); this.rug(hb, 3.4, -3.0, 1.6, 1.0, 0xa86a3a); this.sconceAt(hb, iw - 0.08, -3.4, -Math.PI / 2, UP + 2.2);
    // room C (front middle): the player's room with a double bed
    this.bed(hb, 0.6, id - 1.1, Math.PI, 0x4a6ab0, true); this.nightstand(hb, -0.65, id - 0.3, Math.PI); this.chest(hb, 0.6, 1.95);
    this.table(hb, -2.55, 3.3, 1.3, 0.62, Math.PI / 2, false, 'none'); this.armchair(hb, -1.75, 3.3, -Math.PI / 2, 0x6a5a8a);
    this.wardrobe(hb, 1.92, 1.15, -Math.PI / 2); this.rug(hb, 0.2, 2.2, 2.6, 1.6, 0x8a5a9a); this.chandelier(hb, -0.6, 2.6, UC - 0.9, 0.45);
    this.interact.push({ id: 'bed', type: 'bed', pos: hb.L(-0.55, id - 1.4), y: UP, r: 1.9, label: 'ベッド' });
    // room D (front right): a single bed, a small table, a traveller at the window
    this.bed(hb, 5.65, id - 1.05, Math.PI, 0xb0704a); this.nightstand(hb, 4.75, id - 0.3, Math.PI); this.chest(hb, 5.65, 2.0);
    this.table(hb, 2.85, 2.4, 1.0, 0.6, Math.PI / 2, false, 'mugs'); this.sconceAt(hb, 2.38, 1.2, Math.PI / 2, UP + 2.2);
    // reading corner by the stairwell
    this.shelf(hb, -3.33, 1.6, 1.8, 2.1, -Math.PI / 2, 'books'); this.armchair(hb, -4.55, 3.7, Math.PI / 2, 0x8a3a3a);
    this.roundTable(hb, -3.65, 3.7, 0.38, false); this.plant(hb, -4.75, 0.6); this.sconceAt(hb, -3.4, id - 0.08, Math.PI, UP + 2.2);
    this.y0 = 0; this.ly = null; this.top = null;
    this.patrons.push({ pos: hb.L(4.2, 0.7), face: hb.L(iw, -0.6) }, { pos: hb.L(4.5, 2.1), face: hb.L(2.9, 1.7) },
      { pos: hb.L(5.9, 1.15), face: hb.L(iw, 2.4), y: UP }, { pos: hb.L(-4.25, 1.3), face: hb.L(-3.0, 1.6), y: UP });
    this.finish(hb); return hb;
  }
}
