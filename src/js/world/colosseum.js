// The kingdom's colosseum (v3.0, original design): an elliptical arena of sand ringed by a podium wall, tiers of stone
// seats and a tall arcaded facade, entered through four passages cut through the seating. Duels can be fought on its
// sand in front of a crowd (the receptionist at the main gate arranges them).
import * as THREE from 'three';
import { RNG } from '../core/util.js';
import { Builder, box, cyl } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { stoneKit, pillar, sconce } from './labdeco.js';

// arena semi axes A x B; every tier of seats adds DEPTH to both axes; the facade stands just outside the last tier
export const COLO = { A: 26, B: 19, TIERS: 8, DEPTH: 2.6, H0: 3.2, RISE: 1.05, FH: 15.5, HW: 3.2 };
export const coloExtent = () => [COLO.A + COLO.TIERS * COLO.DEPTH + 1.4, COLO.B + COLO.TIERS * COLO.DEPTH + 1.4]; // outer semi axes

// o: { theme, col, x, z, y, mainSide (+1: main gate towards local +x, -1: towards -x) }
export function buildColosseum(o) {
  const { theme, col } = o, cx = o.x, cz = o.z, y = o.y, side = o.mainSide || -1;
  const { A, B, TIERS, DEPTH, H0, RISE, FH, HW } = COLO;
  const B_ = new Builder(theme, new RNG(4711)), group = new THREE.Group(); group.name = 'colosseum';
  const ra = (k) => A + k * DEPTH, rb = (k) => B + k * DEPTH; // ring k (0: the podium wall, TIERS: the facade)
  const ht = (k) => H0 + (k - 1) * RISE; // top of tier k (1..TIERS)
  const stoneM = toonMat({ map: T.stoneBlocks(theme.stone, 'colo') });
  const seatM = toonMat({ map: T.stoneBlocks('#' + new THREE.Color(theme.stone).lerp(new THREE.Color('#f4ecd8'), 0.4).getHexString(), 'coloseat') });
  const facHex = '#' + new THREE.Color(theme.stone).lerp(new THREE.Color('#f2e6cc'), 0.35).getHexString(), facM = toonMat({ map: T.arcadeTex(facHex), side: THREE.DoubleSide }), K = stoneKit(theme, facHex), paleD = toonMat({ map: T.stoneBlocks('#e8dfc8', 'colopod'), side: THREE.DoubleSide });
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
  const sandT = T.sandTex().clone(); sandT.needsUpdate = true; sandT.repeat.set(A / 3.4, B / 3.4);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 72), toonMat({ map: sandT, noCache: true })); sand.rotation.x = -Math.PI / 2; sand.scale.set(A, B, 1); sand.position.set(cx, y + 0.06, cz); sand.receiveShadow = true;
  strip(podM, 0, 0, 0, H0 + 1.0, true, 30, 3);
  // the podium's foot and coping stand out from the wall a little (a ring slightly inside the wall's)
  const lip = (d, y0, y1, m) => { strip(m, -d, -d, y0, y1, true, 30, 3); strip(m, -d, 0.02, y1, y1, false, 30, 3); }; lip(0.07, 0, 0.5, paleD); lip(0.08, H0 + 0.62, H0 + 1.04, paleD); lip(0.04, H0 * 0.62, H0 * 0.62 + 0.12, paleD); strip(paleD, 0, 0.14, H0 + 1.04, H0 + 1.04, false, 30, 3);
  for (let k = 1; k <= TIERS; k++) {
    strip(seatM, k - 1, k, ht(k), ht(k), false); // the seat
    if (k > 1) strip(stoneM, k - 1, k - 1, ht(k - 1), ht(k), true); // the riser in front of it
  }
  const facade = strip(facM, TIERS, TIERS, 0, FH, true, 34, FH / 3); facade.castShadow = true;
  // on the facade: an engaged column between the bays of every storey, and a cornice over each
  { const fg = new THREE.Group(), a = ra(TIERS), b = rb(TIERS), SH = FH / 3;
    for (const [t0, t1] of secs(a, b)) {
      const N0 = 200, pts = [P(a, b, t0)], ds = [0]; for (let i = 1; i <= N0; i++) { const q = P(a, b, t0 + (t1 - t0) * i / N0), o2 = pts[i - 1]; pts.push(q); ds.push(ds[i - 1] + Math.hypot(q[0] - o2[0], q[1] - o2[1])); }
      const at = (d) => { let i = 1; while (i < N0 && ds[i] < d) i++; const k = (d - ds[i - 1]) / (ds[i] - ds[i - 1] || 1), p0 = pts[i - 1], p1 = pts[i], x = p0[0] + (p1[0] - p0[0]) * k, z = p0[1] + (p1[1] - p0[1]) * k; let nx = p1[1] - p0[1], nz = p0[0] - p1[0]; const l = Math.hypot(nx, nz) * (nx * x + nz * z < 0 ? -1 : 1); nx /= l; nz /= l; return [x, z, nx, nz, Math.atan2(nx, nz)]; };
      for (let d = 0; d <= ds[N0] + 0.01; d += SH) { const [x, z, nx, nz, r] = at(Math.min(d, ds[N0])); for (let q = 0; q < 3; q++) { const y0 = q * SH; B_.piece(fg, cyl(0.34, 0.29, SH - 1.1, 10, 2), K.flute, x + nx * 0.12, y0 + 0.4 + (SH - 1.1) / 2, z + nz * 0.12, r, { ot: 0.025 }); B_.piece(fg, box(0.95, 0.42, 0.6, 2), K.pale, x + nx * 0.16, y0 + 0.21, z + nz * 0.16, r, { ot: 0.02 }); B_.piece(fg, box(0.9, 0.3, 0.58, 2), q === 1 ? goldM : K.pale, x + nx * 0.16, y0 + SH - 0.6, z + nz * 0.16, r, { ot: 0.02 }); } }
      const n = Math.max(4, Math.round(ds[N0] / 2.2)); for (let i = 0; i < n; i++) { const [x, z, nx, nz, r] = at(ds[N0] * (i + 0.5) / n), w = ds[N0] / n + 0.12; for (let q = 1; q <= 3; q++) { B_.piece(fg, box(w, 0.3, 0.9, 2), K.pale, x + nx * 0.2, q * SH - 0.16, z + nz * 0.2, r, { ot: 0.025 }); B_.piece(fg, box(0.3, 0.22, 0.3, 1), K.trim, x + nx * 0.4, q * SH - 0.42, z + nz * 0.4, r, { outline: false }); } if (i % 2) B_.piece(fg, box(1.0, 0.85, 0.6, 2), K.pale, x, FH + 0.42, z, r, { ot: 0.03 }); }
    }
    // stairs up through the seats, shields and torches on the podium wall
    for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * Math.PI * 2, [ux, uz] = P(a, b, t); if (Math.abs(ux) < HW + 2.5 || Math.abs(uz) < HW + 2.5) continue; for (let k = 2; k <= TIERS; k++) { const [x, z] = P(ra(k - 1) - 0.42, rb(k - 1) - 0.42, t); B_.piece(fg, box(1.3, RISE / 2, 0.8, 2), stoneM, x, ht(k - 1) + RISE / 4, z, Math.atan2(x / (a * a), z / (b * b)), { ot: 0.02 }); } }
    for (let i = 0; i < 24; i++) { const t = (i + 0.5) / 24 * Math.PI * 2, [x, z] = P(A - 0.06, B - 0.06, t); if (Math.abs(x) < HW + 1.6 || Math.abs(z) < HW + 1.6) continue; const r = Math.atan2(-x / (A * A), -z / (B * B)); if (i % 3 === 1) sconce(B_, fg, K, x, 2.3, z, r); else { const c = ['#b8352a', '#2f4a8a', '#3a7a4a', '#d2a84a'][i % 4], d = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 20); d.rotateX(Math.PI / 2); B_.piece(fg, d, goldM, x, 1.32, z, r, { ot: 0.02 }); const e = new THREE.SphereGeometry(0.5, 16, 6, 0, 6.2832, 0, 0.9); e.rotateX(Math.PI / 2); e.scale(1, 1, 0.45); B_.piece(fg, e, toonMat({ color: c }), x + Math.sin(r) * -0.06, 1.32, z + Math.cos(r) * -0.06, r, { outline: false }); } }
    B_.place(fg, cx, y, cz);
  }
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
      if (ax === 'x') pillar(B_, g2, K, sg * rp, 0, s2 * (HW + 0.2), 0.38, H0 + 1.9);
      else pillar(B_, g2, K, s2 * (HW + 0.2), 0, sg * rp, 0.38, H0 + 1.9);
    }
    // the great arch over the mouth in the facade
    const rf = ax === 'x' ? ra(TIERS) : rb(TIERS), ry = ax === 'x' ? Math.PI / 2 : 0;
    const ar = new THREE.Group();
    for (const s2 of [-1, 1]) B_.piece(ar, box(1.4, 9, 1.8, 2), stoneM, s2 * (HW + 0.6), 4.5, 0, 0, { ot: 0.04 });
    B_.piece(ar, new THREE.TorusGeometry(HW + 0.6, 0.7, 6, 18, Math.PI), stoneM, 0, 9, 0, 0, { ot: 0.04 });
    for (const s2 of [-1, 1]) { B_.piece(ar, box(1.8, 0.7, 2.2, 2), K.pale, s2 * (HW + 0.6), 0.35, 0, 0, { ot: 0.03 }); B_.piece(ar, box(1.75, 0.45, 2.15, 2), K.pale, s2 * (HW + 0.6), 8.85, 0, 0, { ot: 0.03 }); B_.piece(ar, box(1.55, 0.2, 1.95, 2), goldM, s2 * (HW + 0.6), 8.5, 0, 0, { ot: 0.02 }); }
    for (let i = 0; i < 13; i++) { const a = (i + 0.5) / 13 * Math.PI, v = box(0.62, i === 6 ? 1.9 : 1.35, 1.9, 2); v.translate(0, HW + 0.75, 0); v.rotateZ(a - Math.PI / 2); B_.piece(ar, v, i % 2 ? K.trim : K.pale, 0, 9, 0, 0, { ot: 0.025 }); } for (let i = -5; i <= 5; i++) B_.piece(ar, box(0.4, 0.34, 2.3, 1), K.pale, i * 0.82, 12.7, 0, 0, { ot: 0.02 });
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
  // the sand and the floors of the passages are drawn a little above y (see paveAt in field.js); null = outside
  const paveAt = (x, z) => { const lx = x - cx, lz = z - cz; if (Math.abs(lx) > outer[0] + 1 || Math.abs(lz) > outer[1] + 1) return null; if ((lx / A) ** 2 + (lz / B) ** 2 < 1) return 0.06; return inPass(lx, lz) ? 0.05 : null; };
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
    group, heightAt, paveAt, inArena, seats, x: cx, z: cz, y, A, B, extent: outer,
    c: [cx, cz], r: Math.min(A, B), duelStart: [[cx - side * 8, cz], [cx + side * 8, cz]], watch: [[cx + side * (A + 3), cz - 1.6], [cx + side * (A + 3), cz + 1.6]],
    receptionist: { pos: [gateX, cz - HW - 5.5], face: [gateX + side * 6, cz - HW - 5.5] }, gate: [gateX, cz],
  };
}
