// The kingdom's colosseum (v3.0, original design): an elliptical arena of sand ringed by a podium wall, tiers of stone
// seats and a tall arcaded facade, entered through four passages cut through the seating. Duels can be fought on its
// sand in front of a crowd (the receptionist at the main gate arranges them).
import * as THREE from 'three';
import { RNG } from '../core/util.js';
import { Builder, box, cyl } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';

// arena semi axes A x B; every tier of seats adds DEPTH to both axes; the facade stands just outside the last tier
export const COLO = { A: 26, B: 19, TIERS: 8, DEPTH: 2.6, H0: 3.2, RISE: 1.05, FH: 15.5, HW: 3.2 };
export const coloExtent = () => [COLO.A + COLO.TIERS * COLO.DEPTH + 1.4, COLO.B + COLO.TIERS * COLO.DEPTH + 1.4]; // outer semi axes

let _arcade = null, _sand = null;
function arcadeTex(stone) {
  if (_arcade) return _arcade;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const base = new THREE.Color(stone).lerp(new THREE.Color('#f2e6cc'), 0.35), dark = base.clone().multiplyScalar(0.62);
  g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(60,40,30,0.18)'; g.lineWidth = 2; for (let y = 0; y < 256; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); for (let x = (y / 16) % 2 ? 0 : 24; x < 256; x += 48) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
  // three storeys of arches (the texture repeats once per bay); a cornice between storeys
  for (const [y0, h] of [[176, 74], [92, 70], [14, 64]]) {
    g.fillStyle = '#' + dark.getHexString(); g.fillRect(0, y0 + h + 2, 256, 6);
    g.fillStyle = 'rgba(255,250,235,0.5)'; g.fillRect(0, y0 + h, 256, 3);
    const aw = 74, ax = 128; g.fillStyle = '#2a2228'; g.beginPath(); g.moveTo(ax - aw / 2, y0 + h); g.lineTo(ax - aw / 2, y0 + aw / 2); g.arc(ax, y0 + aw / 2, aw / 2, Math.PI, 0); g.lineTo(ax + aw / 2, y0 + h); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,250,235,0.55)'; g.lineWidth = 5; g.beginPath(); g.arc(ax, y0 + aw / 2, aw / 2 + 3, Math.PI, 0); g.stroke();
    g.fillStyle = 'rgba(255,248,230,0.35)'; g.fillRect(8, y0 + 4, 18, h - 4); g.fillRect(230, y0 + 4, 18, h - 4); // pilasters
  }
  _arcade = new THREE.CanvasTexture(c); _arcade.colorSpace = THREE.SRGBColorSpace; _arcade.wrapS = _arcade.wrapT = THREE.RepeatWrapping; return _arcade;
}
function sandTex() {
  if (_sand) return _sand;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#dcc69a'; g.fillRect(0, 0, 128, 128);
  const r = new RNG(77); for (let i = 0; i < 900; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(160,120,70,0.16)' : 'rgba(255,245,215,0.22)'; g.fillRect(r.range(0, 128), r.range(0, 128), r.range(1, 3), r.range(1, 3)); }
  _sand = new THREE.CanvasTexture(c); _sand.colorSpace = THREE.SRGBColorSpace; _sand.wrapS = _sand.wrapT = THREE.RepeatWrapping; _sand.repeat.set(10, 8); return _sand;
}

// o: { theme, col, x, z, y, mainSide (+1: main gate towards local +x, -1: towards -x) }
export function buildColosseum(o) {
  const { theme, col } = o, cx = o.x, cz = o.z, y = o.y, side = o.mainSide || -1;
  const { A, B, TIERS, DEPTH, H0, RISE, FH, HW } = COLO;
  const B_ = new Builder(theme, new RNG(4711)), group = new THREE.Group(); group.name = 'colosseum';
  const ra = (k) => A + k * DEPTH, rb = (k) => B + k * DEPTH; // ring k (0: the podium wall, TIERS: the facade)
  const ht = (k) => H0 + (k - 1) * RISE; // top of tier k (1..TIERS)
  const stoneM = toonMat({ map: T.stoneBlocks(theme.stone, 'colo') });
  const seatM = toonMat({ map: T.stoneBlocks(new THREE.Color(theme.stone).lerp(new THREE.Color('#f4ecd8'), 0.4).getStyle(), 'coloseat') });
  const facT = arcadeTex(theme.stone).clone(); facT.needsUpdate = true;
  const facM = toonMat({ map: facT, noCache: true, side: THREE.DoubleSide });
  const podM = toonMat({ map: T.stoneBlocks('#cfc4b0', 'colopod'), side: THREE.DoubleSide });
  const goldM = toonMat({ color: 0xd2a84a }), clothM = toonMat({ color: 0xb8352a, side: THREE.DoubleSide });
  // the four sections of every ring between the passages: angles where the ring meets the passage walls
  const secs = (a, b) => { const al = Math.asin(Math.min(1, (HW) / b)), be = Math.acos(Math.min(1, (HW) / a)); return [[al, be], [Math.PI - be, Math.PI - al], [Math.PI + al, Math.PI + be], [2 * Math.PI - be, 2 * Math.PI - al]]; };
  const P = (a, b, t) => [a * Math.cos(t), b * Math.sin(t)];
  // a strip between two rings (or a vertical band when both are the same ring): M quads per section
  const strip = (mat, ka, kb, y0, y1, vertical, M = 26, uScale = 4) => {
    const pos = [], uv = [], idx = []; let base = 0;
    const sa = secs(ra(ka), rb(ka)), sb = secs(ra(kb), rb(kb));
    for (let q = 0; q < 4; q++) {
      let u = 0, prev = null;
      for (let i = 0; i <= M; i++) {
        const t = i / M, tA = sa[q][0] + (sa[q][1] - sa[q][0]) * t, tB = sb[q][0] + (sb[q][1] - sb[q][0]) * t;
        const pA = P(ra(ka), rb(ka), tA), pB = P(ra(kb), rb(kb), tB);
        if (prev) u += Math.hypot(pB[0] - prev[0], pB[1] - prev[1]) / uScale; prev = pB;
        if (vertical) { pos.push(pA[0], y0, pA[1], pA[0], y1, pA[1]); uv.push(u, 0, u, (y1 - y0) / uScale); }
        else { pos.push(pA[0], y0, pA[1], pB[0], y1, pB[1]); uv.push(u, 0, u, DEPTH / uScale); }
        if (i > 0) { const a0 = base + (i - 1) * 2, a1 = a0 + 1, b0 = a0 + 2, b1 = a0 + 3; idx.push(a0, b0, a1, a1, b0, b1); }
      }
      base += (M + 1) * 2;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.translate(cx, y, cz); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = !vertical; m.receiveShadow = true; group.add(m); return m;
  };
  // ---------------- the sand, the podium wall, the tiers, the facade
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 72), toonMat({ map: sandTex(), noCache: true })); sand.rotation.x = -Math.PI / 2; sand.scale.set(A, B, 1); sand.position.set(cx, y + 0.06, cz); sand.receiveShadow = true;
  const podium = strip(podM, 0, 0, 0, H0 + 1.0, true, 30, 3);
  for (let k = 1; k <= TIERS; k++) {
    strip(seatM, k - 1, k, ht(k), ht(k), false); // the seat
    if (k > 1) strip(stoneM, k - 1, k - 1, ht(k - 1), ht(k), true); // the riser in front of it
  }
  const facade = strip(facM, TIERS, TIERS, 0, FH, true, 34, FH / 2.9); facade.castShadow = true;
  strip(stoneM, TIERS, TIERS, ht(TIERS), ht(TIERS), false);
  // passages: walls along both sides, stepped with the seats above them, an arch at each mouth in the facade
  const pass = []; // [axis 'x'|'z', sign]
  for (const sg of [-1, 1]) { pass.push(['x', sg]); pass.push(['z', sg]); }
  const g2 = new THREE.Group();
  for (const [ax, sg] of pass) {
    for (const s2 of [-1, 1]) {
      for (let k = 1; k <= TIERS; k++) {
        const r0 = ax === 'x' ? ra(k - 1) * Math.cos(Math.asin(HW / rb(k - 1))) : rb(k - 1) * Math.sin(Math.acos(HW / ra(k - 1)));
        const r1 = ax === 'x' ? ra(k) * Math.cos(Math.asin(HW / rb(k))) : rb(k) * Math.sin(Math.acos(HW / ra(k)));
        const len = r1 - r0 + 0.2, mid = sg * (r0 + r1) / 2, h = ht(k);
        if (ax === 'x') B_.piece(g2, box(len, h, 0.5, 3), stoneM, mid, h / 2, s2 * (HW + 0.25), 0, { ot: 0.02 });
        else B_.piece(g2, box(0.5, h, len, 3), stoneM, s2 * (HW + 0.25), h / 2, mid, 0, { ot: 0.02 });
      }
      // the podium end of each passage
      const rp = ax === 'x' ? A * Math.cos(Math.asin(HW / B)) : B * Math.sin(Math.acos(HW / A));
      if (ax === 'x') B_.piece(g2, box(0.9, H0 + 1.4, 0.9, 1), goldM, sg * rp, (H0 + 1.4) / 2, s2 * (HW + 0.2), 0, { ot: 0.03 });
      else B_.piece(g2, box(0.9, H0 + 1.4, 0.9, 1), goldM, s2 * (HW + 0.2), (H0 + 1.4) / 2, sg * rp, 0, { ot: 0.03 });
    }
    // the great arch over the mouth in the facade
    const rf = ax === 'x' ? ra(TIERS) : rb(TIERS), ry = ax === 'x' ? Math.PI / 2 : 0;
    const ar = new THREE.Group();
    for (const s2 of [-1, 1]) B_.piece(ar, box(1.4, 9, 1.8, 2), stoneM, s2 * (HW + 0.6), 4.5, 0, 0, { ot: 0.04 });
    B_.piece(ar, new THREE.TorusGeometry(HW + 0.6, 0.7, 6, 18, Math.PI), stoneM, 0, 9, 0, 0, { ot: 0.04 });
    B_.piece(ar, box(2 * HW + 3.2, 1.2, 2.0, 3), stoneM, 0, 13.4, 0, 0, { ot: 0.04 });
    B_.piece(ar, box(2 * HW + 3.6, 0.3, 2.2, 1), goldM, 0, 14.1, 0, 0, { ot: 0.02 });
    const [px, pz] = ax === 'x' ? [sg * (rf + 0.4), 0] : [0, sg * (rf + 0.4)];
    B_.place(ar, cx + px, y, cz + pz, ry);
    // the passage floor
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * HW, rf - (ax === 'x' ? A : B) + 4), toonMat({ map: T.cobble(theme.stone) })); fl.rotation.x = -Math.PI / 2; fl.rotation.z = ax === 'x' ? Math.PI / 2 : 0;
    fl.position.set(cx + (ax === 'x' ? sg * ((rf + A) / 2) : 0), y + 0.05, cz + (ax === 'z' ? sg * ((rf + B) / 2) : 0)); fl.receiveShadow = true; group.add(fl);
  }
  B_.place(g2, cx, y, cz);
  // banners on poles round the top of the facade, an awning over the honour box on the north side
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) / 16 * Math.PI * 2; const [lx, lz] = P(ra(TIERS) + 0.3, rb(TIERS) + 0.3, t); const pg = new THREE.Group();
    B_.piece(pg, cyl(0.1, 0.1, 4.2, 6, 1), toonMat({ color: 0x3a3440 }), 0, 2.1, 0, 0, { ot: 0.02 });
    B_.piece(pg, new THREE.PlaneGeometry(1.2, 2.4), toonMat({ map: T.bannerTex(['#b8352a', '#2f4a8a', '#d2a84a', '#3a7a4a'][i % 4]), side: THREE.DoubleSide }), 0.62, 2.8, 0, 0, { outline: false });
    B_.place(pg, cx + lx, y + FH, cz + lz, Math.PI / 2 - t); // the cloth faces outwards
  }
  { const hb = new THREE.Group(), zz = -(rb(2)); for (const s2 of [-1, 1]) B_.piece(hb, box(0.4, 3.4, 0.4, 1), goldM, s2 * 6, ht(3) + 1.7, zz - 1, 0, { ot: 0.02 }); B_.piece(hb, box(13, 0.25, 4.5, 2), clothM, 0, ht(3) + 3.5, zz - 2.6, 0, { outline: false, rx: -0.18 }); B_.piece(hb, box(12, 1.1, 0.4, 2), toonMat({ color: 0xb8352a }), 0, ht(2) + 0.55, zz + 0.4, 0, { ot: 0.02 }); B_.place(hb, cx, y, cz); }
  // the sign over the main gate
  { const sg = new THREE.Group(); B_.piece(sg, new THREE.PlaneGeometry(6.4, 2.4), toonMat({ map: T.signTex('コロシアム', 'crest', '#7a2a22') }), 0, 0, 0, 0, { outline: false }); const rf = ra(TIERS) + 1.5; B_.place(sg, cx + side * rf, y + 11.2, cz, side * Math.PI / 2); }
  const statics = B_.batch(); group.add(statics); group.add(sand);
  // ---------------- colliders: podium wall, facade, passage walls
  const ring = (a, b, n, h, th) => {
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, [x0, z0] = P(a, b, t0), [x1, z1] = P(a, b, t1), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if ((Math.abs(mz) < HW + 0.3 && Math.abs(mx) > A * 0.5) || (Math.abs(mx) < HW + 0.3 && Math.abs(mz) > B * 0.5)) continue;
      col.addBox(cx + mx, cz + mz, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.06, th, -Math.atan2(z1 - z0, x1 - x0), { h: h + 5, y0: y - 5 });
    }
  };
  ring(A + 0.15, B + 0.15, 96, H0 + 1, 0.45);
  ring(ra(TIERS) + 0.3, rb(TIERS) + 0.3, 120, FH, 0.55);
  for (const [ax, sg] of pass) for (const s2 of [-1, 1]) {
    const r0 = ax === 'x' ? A * Math.cos(Math.asin(HW / B)) : B * Math.sin(Math.acos(HW / A)), r1 = ax === 'x' ? ra(TIERS) : rb(TIERS);
    const mid = sg * (r0 + r1) / 2, hl = (r1 - r0) / 2 + 0.6;
    if (ax === 'x') col.addBox(cx + mid, cz + s2 * (HW + 0.25), hl, 0.3, 0, { h: ht(TIERS) + 5, y0: y - 5 }); else col.addBox(cx + s2 * (HW + 0.25), cz + mid, 0.3, hl, 0, { h: ht(TIERS) + 5, y0: y - 5 });
  }
  // ---------------- queries
  // d: how far out (in "tier metres") a point lies; < 0 inside the arena
  const ringD = (lx, lz) => { let lo = -A + 0.5, hi = TIERS * DEPTH + 30; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, a = A + m, b = B + m; if ((lx / a) ** 2 + (lz / b) ** 2 > 1) lo = m; else hi = m; } return (lo + hi) / 2; };
  const inPass = (lx, lz) => (Math.abs(lz) < HW && Math.abs(lx) > A * 0.5) || (Math.abs(lx) < HW && Math.abs(lz) > B * 0.5);
  const outer = coloExtent();
  const heightAt = (x, z) => {
    const lx = x - cx, lz = z - cz; if (Math.abs(lx) > outer[0] + 1 || Math.abs(lz) > outer[1] + 1) return null;
    const d = ringD(lx, lz); if (d > TIERS * DEPTH + 0.2) return null; // beyond the facade: the ground of the city
    if (d <= 0.2 || inPass(lx, lz)) return y;
    return y + ht(Math.min(TIERS, Math.max(1, Math.ceil((d - 0.2) / DEPTH))));
  };
  const inArena = (x, z, pad = 0) => { const lx = x - cx, lz = z - cz; return (lx / (A - pad)) ** 2 + (lz / (B - pad)) ** 2 < 1; };
  // spectators' seats (facing the sand) and the receptionist by the main gate
  const rng = new RNG(o.seed || 99), seats = [];
  for (let t = 0; t < 400 && seats.length < 80; t++) {
    const k = rng.int(2, TIERS), th = rng.range(0, Math.PI * 2); const [lx, lz] = P(ra(k) - DEPTH * 0.55, rb(k) - DEPTH * 0.55, th);
    if (inPass(lx, lz) || Math.abs(lx) < HW + 1.4 && Math.abs(lz) > B || Math.abs(lz) < HW + 1.4 && Math.abs(lx) > A) continue;
    if (seats.some((s) => Math.hypot(s.x - cx - lx, s.z - cz - lz) < 1.6)) continue;
    seats.push({ x: cx + lx, z: cz + lz, y: y + ht(k), face: [cx, cz] });
  }
  const gateX = cx + side * (ra(TIERS) + 3.5);
  return {
    group, heightAt, inArena, seats, x: cx, z: cz, y, A, B, extent: outer,
    c: [cx, cz], r: Math.min(A, B), duelStart: [[cx - side * 8, cz], [cx + side * 8, cz]], watch: [[cx + side * (A + 3), cz - 1.6], [cx + side * (A + 3), cz + 1.6]],
    receptionist: { pos: [gateX, cz - HW - 5.5], face: [gateX + side * 6, cz - HW - 5.5] }, gate: [gateX, cz],
  };
}
