// The ground of an area boss (v0.5.3): a wide round hollow out in the wild, walled all round by cliffs and entered through a
// single stone gate that looks towards the deepest hunting zone. Its lord sleeps in the middle and nothing else lives there:
// the fight has the whole floor to itself, and running out through the gate is the way to break it off.
import * as THREE from 'three';
import { Noise2D, RNG } from '../core/util.js';
import { Builder, box } from './buildings.js';
import { toonMat } from '../render/toon.js';
import * as T from '../render/textures.js';
import { stoneKit, crystalCluster, rubble } from './labdeco.js';

export const LAIR_R = 40; // the open floor inside the cliffs
const GATE_HALF = 6; // half the width of the way in
const CLIFF = 10.2; // how far the cliffs reach out from the floor's edge
// the cliff's cross-section, from the foot inside to the foot outside: [out from the edge, share of the height (-1: buried)]
const PROF = [[0.4, -1], [0.9, 0.28], [1.7, 0.6], [2.7, 0.88], [3.8, 1.0], [5.4, 0.95], [7.0, 0.66], [8.6, 0.3], [CLIFF, -1]];

// where the lair goes: beside the deepest zone z4 with its gate facing it. ok(c) says whether the ground around c is free
// (field.js knows the roads, villages and the tower), okTrail(trail) whether the trail to the gate may run there, and
// deep(c) how far into the wild c lies (the deeper the better)
export function placeLair(z4, ok, okTrail, deep) {
  let best = null, bs = -1e9;
  for (const d of [z4.r + LAIR_R + 45, z4.r + LAIR_R + 70, z4.r + LAIR_R + 100]) for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, c = [z4.c[0] + Math.cos(a) * d, z4.c[1] + Math.sin(a) * d];
    if (!ok(c)) continue;
    const ga = Math.atan2(z4.c[0] - c[0], z4.c[1] - c[1]); // the gate's direction from the middle (x = sin, z = cos)
    const gate = [c[0] + Math.sin(ga) * (LAIR_R + 12), c[1] + Math.cos(ga) * (LAIR_R + 12)];
    const mid = [(gate[0] + z4.c[0]) / 2 + Math.cos(ga) * 9, (gate[1] + z4.c[1]) / 2 - Math.sin(ga) * 9]; // a gentle bend
    const trail = [[z4.c[0], z4.c[1]], mid, gate];
    if (!okTrail(trail)) continue;
    const sc = deep(c) - d * 0.5; if (sc > bs) { bs = sc; best = { c, ga, gate, trail }; }
  }
  return best;
}

// o: { theme, col, S (scatter), c, ga, H (ground height), seed, name }
export function buildLair(o) {
  const { theme, col, S, c, ga, H } = o; const [cx, cz] = c, R = LAIR_R;
  const rng = new RNG(o.seed), nz = new Noise2D(o.seed + 7);
  const B = new Builder(theme, rng), g = new THREE.Group();
  const at = (a, r) => [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
  const gap = Math.asin((GATE_HALF + 1.4) / (R + 1)); // the cliffs stop this far (an angle) either side of the gate
  const a0 = ga + gap, a1 = ga + Math.PI * 2 - gap;
  // ---- the cliffs: one ring of rock with a rough top, open at the gate (its two ends capped)
  const tex = T.cliffTex(theme.cliff).clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const rockM = toonMat({ map: tex, noCache: true }), capM = toonMat({ map: tex, noCache: true, side: THREE.DoubleSide });
  const seg = 180, rows = PROF.length, pos = [], uv = [], idx = [], ends = [[], []];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * (i / seg);
    const hA = 11 + 4.5 * nz.noise(a * 3.1 + 0.37, 0.5) + 2.6 * nz.noise(a * 9.7 + 0.11, 3.3); // 7 to 16 m, ridges and dips
    for (let k = 0; k < rows; k++) {
      const [dr, fy] = PROF[k], inner = k > 0 && k < rows - 1, j = inner ? nz.noise(a * 13.3 + k * 0.71, k * 1.93 + 0.4) : 0;
      const [x, z] = at(a, R + dr + j * 1.1), gy = H(x, z), y = fy < 0 ? gy - 2.4 : gy + fy * hA + j * 0.8;
      pos.push(x, y, z); uv.push(a * (R + 4) / 13, y / 13);
      if (i === 0) ends[0].push([x, y, z]); if (i === seg) ends[1].push([x, y, z]);
    }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < rows - 1; k++) { const p = i * rows + k, q = p + rows; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  B.piece(g, geo, rockM, 0, 0, 0, 0, { ot: 0.09 });
  for (const ring of ends) { // a fan over each end of the ring, from the middle of its cross-section
    const m = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length, s[2] + p[2] / ring.length], [0, 0, 0]);
    const cp = []; for (let k = 0; k < ring.length - 1; k++) cp.push(...m, ...ring[k], ...ring[k + 1]);
    cp.push(...m, ...ring[ring.length - 1], ...ring[0]);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); { const cu = []; for (let q = 0; q < cp.length; q += 3) cu.push((cp[q] + cp[q + 2]) / 13, cp[q + 1] / 13); cg.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); } cg.computeVertexNormals();
    B.piece(g, cg, capM, 0, 0, 0, 0, { ot: 0.06 });
  }
  // nobody climbs the cliffs, from inside or out (actors, the camera): a ring of boxes over the rock, up to where its outer
  // slope runs low
  const nC = 96;
  for (let i = 0; i < nC; i++) {
    const a = a0 + (a1 - a0) * ((i + 0.5) / nC), rr = R + 4.7, [x, z] = at(a, rr), gy = H(x, z);
    col.addBox(x, z, ((a1 - a0) * rr / nC) / 2 + 0.25, 4.3, -a, { h: 26, y0: gy - 6 });
  }
  // ---- the gate: two standing stones and a lintel across the way in, ice-blue crystals on either side
  const gateM = toonMat({ map: T.stoneBlocks(theme.stone, 'lairgate') }), K = stoneKit(theme, theme.stone), deco = new RNG(o.seed + 5), rnd = () => deco.next(); // (its own dice: the places of the boulders stay as they were)
  const gg = new THREE.Group(), gr = R + 3.2, [gx, gz] = at(ga, gr), gy = H(gx, gz);
  for (const s of [-1, 1]) {
    B.piece(gg, box(3.4, 15, 3.4, 3), gateM, s * (GATE_HALF + 1.7), 6.5, 0, s * 0.04, { ot: 0.07 });
    B.piece(gg, box(4.2, 1.2, 4.2, 2), gateM, s * (GATE_HALF + 1.7), 0.4, 0, 0, { ot: 0.05 });
    for (let q = 0; q < 3; q++) crystalCluster(B, gg, K, s * (GATE_HALF + 2.6 + q * 1.4), -0.2, 8.6 + q * 0.9, 2.6 + q * 0.9, rnd); // outside, flanking the approach
    const px = s * (GATE_HALF + 1.7); for (const yy of [4.2, 9.4]) B.piece(gg, box(3.8, 0.5, 3.8, 2), K.pale, px, yy, 0, s * 0.04, { ot: 0.04 }); B.piece(gg, box(4.4, 0.9, 4.4, 2), K.pale, px, 13.0, 0, 0, { ot: 0.05 });
    for (const [yy, sg] of [[2.6, 0], [6.8, 1], [11.2, 2]]) { const rune = [[[0, 0, 0.16, 1.7, 0], [0.24, 0.3, 0.16, 0.75, -0.8], [0.24, -0.2, 0.16, 0.75, -0.8]], [[-0.3, 0, 0.16, 1.7, 0], [0.3, 0, 0.16, 1.7, 0], [0, 0, 0.16, 0.8, 0.9]], [[0, 0, 0.16, 1.7, 0], [-0.24, 0.45, 0.16, 0.75, 0.8], [0.24, 0.45, 0.16, 0.75, -0.8]]][sg]; for (const [rx, ry, w, h, rz] of rune) { const b = box(w, h, 0.08, 1); b.rotateZ(rz); B.piece(gg, b, K.crystal2, px + rx * s, yy + ry, 1.76, 0, { outline: false, shadow: false }); } } // signs cut into the stone, faintly glowing
    for (let q = 0; q < 5; q++) rubble(B, gg, K, px + (rnd() - 0.5) * 6, 0, 2.6 + rnd() * 3, rnd, 1.8);
  }
  B.piece(gg, box((GATE_HALF + 1.7) * 2 + 5, 2.4, 3.8, 3), gateM, 0, 14.6, 0, 0, { ot: 0.07 });
  B.piece(gg, box(4.6, 3.0, 0.9, 2), gateM, 0, 12.0, 1.9, 0, { ot: 0.04 }); // the plaque over the way in
  B.piece(gg, box((GATE_HALF + 1.7) * 2 + 5.6, 0.5, 4.4, 2), K.pale, 0, 16.0, 0, 0, { ot: 0.04 }); B.piece(gg, box((GATE_HALF + 1.7) * 2 + 5.2, 0.34, 4.1, 2), K.pale, 0, 13.5, 0, 0, { ot: 0.03 }); for (let i = -7; i <= 7; i++) B.piece(gg, box(0.62, 0.6, 0.4, 1), K.pale, i * 1.28, 14.7, 2.0, 0, { ot: 0.03 });
  { const m = new THREE.CircleGeometry(1.32, 32), sm = toonMat({ map: T.sigilTex('#d2a84a', '#2c2840') , alphaTest: 0.4 }); B.piece(gg, m, sm, 0, 12.0, 2.38, 0, { outline: false, shadow: false }); B.piece(gg, new THREE.TorusGeometry(1.36, 0.12, 6, 28), K.gold, 0, 12.0, 2.38, 0, { ot: 0.03 }); } // the seal of the lord
  B.place(gg, gx, gy, gz, ga);
  for (const s of [-1, 1]) { const [px, pz] = B.lw(gx, gz, ga, s * (GATE_HALF + 1.7), 0); col.addCircle(px, pz, 2.2, null, gy + 15); const [qx, qz] = B.lw(gx, gz, ga, s * (GATE_HALF + 4.0), 9.5); col.addCircle(qx, qz, 1.9); }
  // ---- inside: boulders and crystals along the foot of the cliffs, a pale ring round the lord's sleeping place
  for (let i = 0; i < 26; i++) {
    const a = a0 + rng.range(0.05, 0.95) * (a1 - a0), r = R - rng.range(0.2, 1.6), [x, z] = at(a, r), s = rng.range(1.6, 3.0);
    if (rng.chance(0.55)) { S.rock(x, H(x, z), z, s, rng.range(0, 6), i); col.addCircle(x, z, 0.75 * s); }
    else { const h = rng.range(2.4, 5.5); rng.range(0, 6); rng.range(-0.25, 0.25); crystalCluster(B, g, K, x, H(x, z) - 0.15, z, h * 0.92, rnd); col.addCircle(x, z, h * 0.2); }
  }
  for (let i = 0; i < 54; i++) { const a = a0 + rnd() * (a1 - a0), r = R - 1.5 - rnd() * rnd() * 24, [x, z] = at(a, r); rubble(B, g, K, x, H(x, z), z, rnd, 1.2 + rnd() * 0.8); }
  B.place(g, 0, 0, 0);
  const group = new THREE.Group(); group.name = 'lair'; group.add(B.batch());
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.dungeon.crystal), transparent: true, opacity: 0.32, depthWrite: false });
  for (const [r0, r1] of [[11.2, 11.8], [13.4, 13.7]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96), ringM); m.rotation.x = -Math.PI / 2; m.position.set(cx, H(cx, cz) + 0.06, cz); m.renderOrder = 1; group.add(m); }
  const name = o.name, label = name.includes('　') ? name.split('　').pop() : name;
  return {
    group, c: [cx, cz], r: R, ga, gate: at(ga, R + 12), name, label, gap,
    inside: (x, z, pad = 0) => Math.hypot(x - cx, z - cz) < R + pad,
    // on the map: the cliffs as a dark ring, the floor inside, the gap of the gate
    draw(g2, t, tz, u, theme2) {
      g2.fillStyle = '#6f6a78'; g2.beginPath(); g2.arc(t(cx), tz(cz), u(R + CLIFF - 1), 0, 7); g2.fill();
      g2.fillStyle = theme2.ground[2] || theme2.ground[0]; g2.beginPath(); g2.arc(t(cx), tz(cz), u(R), 0, 7); g2.fill();
      g2.save(); g2.translate(t(cx), tz(cz)); g2.rotate(-ga); g2.fillRect(-u(GATE_HALF), u(R - 2), u(GATE_HALF * 2), u(CLIFF + 4)); g2.restore();
      g2.strokeStyle = 'rgba(160,220,255,0.7)'; g2.lineWidth = 2; g2.beginPath(); g2.arc(t(cx), tz(cz), u(11.5), 0, 7); g2.stroke();
    },
  };
}
