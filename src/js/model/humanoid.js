// 3D humanoid models (players, NPCs, humanoid enemies & bosses) built from independent rigid parts.
// Model faces +Z, the character's right side is -X. Limbs hang from their joints with rounded ends on the joint.
import * as THREE from 'three';
import { ModelBuilder } from './builder.js';
import { limb, limbP, arcPanel, ellipsoid, sphere, rbox, cyl, cone, torus, lathe, at, warp, cut, slab, chamf, tube, helix, shell, profR, lock, panel, curve } from './shapes.js';
import { faceTexture, makeFaceMesh, headWarp, faceLight, FACE } from './face.js';
import { buildHair, scalp, FRINGE } from './hair.js';
import { buildWeapon } from './weapons3d.js';
import { buildSheath, sheathKind } from './sheath.js';
import { shadeOf, lightOf, mixHex, smoothstep } from '../core/util.js';

const SKIN = '#ffe6d6', PI = Math.PI, H = Math.PI / 2;
const dim = (c, k) => mixHex(c, '#2a2230', k * 1.15); // darker metal, without the warm hue shift of shadeOf
const M = { m: 'metal', ot: 0.75 }, MF = { m: 'metal', fine: true }, LF = { m: 'leather', fine: true }, CF = { m: 'cloth', fine: true };
const stud = (r = 0.0055) => new THREE.OctahedronGeometry(r, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const latheDown = (pts, seg) => lathe(pts.slice().reverse(), seg); // (a profile written from the top down)
function spike(from, to, r, seg = 6, flat = 0.6) {
  const d = to.clone().sub(from); const len = d.length();
  const g = new THREE.ConeGeometry(r, len, seg); g.translate(0, len / 2, 0); g.scale(1, 1, flat);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate(from.x, from.y, from.z); return g;
}
const lerp = (a, b, t) => a + (b - a) * t;
// how far each point of a shape has gone over to the colour o.tip: fn(x, y, z) = 0..1
const grad = (g, fn) => { const p = g.attributes.position; g.setAttribute('tip', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => fn(p.getX(i), p.getY(i), p.getZ(i))), 1)); return g; };
// a rough stone: an icosahedron pushed in and out, flat faces
function boulder(r, seed = 1) {
  const g = new THREE.IcosahedronGeometry(r, 1), h = (x, y, z) => { const n = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 9.13) * 43758.55; return n - Math.floor(n); };
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.24 * h(Math.round(x / r * 50), Math.round(y / r * 50), Math.round(z / r * 50)); p.setXYZ(i, x * k, y * k, z * k); }
  g.deleteAttribute('normal'); g.computeVertexNormals(); return g;
}
// a small square buckle on a strap round a limb: angle a from the front, height y, distance r from the axis
const buckle = (a, y, r, s) => at(torus(s, s * 0.24, 4, 4), 0, 0, 0, 0, 0, PI / 4).scale(1.15, 0.95, 1).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r);
// four fingers curled into the palm (inn: the side the palm faces, -1 / +1)
function fingers(B, bone, inn, col, o = {}) {
  const r = o.r || 0.009, w = 0.0155;
  for (let i = 0; i < 4; i++) { const z = 0.027 - i * w, k = i === 3 ? 0.88 : i === 1 ? 1.05 : 1; B.add(bone, tube([[-inn * 0.017, -0.052, z], [-inn * 0.008, -0.064 * k, z], [inn * 0.011, -0.063 * k, z], [inn * 0.0225, -0.046, z], [inn * 0.0165, -0.033, z]], (t) => r * (1.02 - 0.2 * t), 6, { n: 7 }), col, { m: o.m, ot: o.ot }); }
}

// The arm (v0.9.1) is one piece from inside the chest over a sloping shoulder down to the wrist. t = way along it in metres (from the
// joint down: the height below the joint), p = angle round it (0 = outwards and up, PI / 2 = front, PI = towards the body).
// S(t, p, off) is the point `off` above its surface, so straps, cuffs and guards can follow the same shape; weigh() shares every
// point between chest, upper arm and forearm.
function armShape(a, U, F, sd, s, fem) {
  const k = fem ? 0.97 : 1, keys = [[-1.6 * a, -1.7, -0.3, 1.36, 0.92, 1], [-0.7 * a, -0.78, -0.27, 1.18, 0.99, 1.04], [0, -0.17, -0.36, 0.8, 1.04 * k, 1.08], [0.5 * a, 0, -0.6, 0.35, 1.05 * k, 1.09], [a, 0.02, -1, 0.1, 1.02 * k, 1.07], [1.6 * a, 0, -1.6, 0, 0.98 * k, 1.05],
    ...[[0.45 * U, 0.93], [0.62 * U, 0.89], [0.86 * U, 0.79], [U, 0.765], [U + 0.1 * F, 0.8], [U + 0.25 * F, 0.86], [U + 0.55 * F, 0.75], [U + 0.86 * F, 0.61], [U + F, 0.57]].filter(([t]) => t > 1.75 * a).map(([t, r]) => [t, 0, -t / a, 0, r, 1.03])];
  const K = [1, 2, 3, 4, 5].map((i) => keys.map((q) => [q[0], q[i]])), ts = [-1.6, -1.1, -0.7, -0.35, 0, 0.25, 0.5, 0.75, 1, 1.35].map((q) => q * a).concat([0.42, 0.56, 0.7, 0.82, 0.91, 1].map((q) => q * U), [0.08, 0.17, 0.3, 0.5, 0.7, 0.86, 1].map((q) => U + q * F)).filter((t, i, A) => !i || t > A[i - 1] + 0.004);
  const S = (t, p, off = 0) => { const th = curve(K[2], t), r = curve(K[3], t) * a + off, c = Math.cos(p) * r; return [sd * (curve(K[0], t) * a + Math.cos(th) * c), curve(K[1], t) * a + Math.sin(th) * c, Math.sin(p) * r * curve(K[4], t)]; };
  const weigh = (x, y) => (-y < U * 0.5 ? ['chest', 'arm' + s, smoothstep(-0.95 * a, 0.6 * a, -y + sd * x)] : ['arm' + s, 'fore' + s, smoothstep(U - 0.6 * a, U + 0.6 * a, -y)]);
  const seam = (x, y) => smoothstep(-0.35 * a, 0.5 * a, -y + sd * x); // (no ink where it leaves the chest)
  const skin = (t1 = U + F, off = 0, t0) => { const T = ts.filter((t) => t < t1 - 0.004 && (t0 === undefined || t > t0 + 0.004)); if (t0 !== undefined) T.unshift(t0); T.push(t1); const n = 16, pos = [], idx = [];
    for (const t of T) for (let j = 0; j < n; j++) pos.push(...S(t, (j / n) * PI * 2, off)); for (let i = 0; i < T.length - 1; i++) for (let j = 0; j < n; j++) { const q = i * n + j, r = i * n + ((j + 1) % n); if (sd < 0) idx.push(q, q + n, r, r, q + n, r + n); else idx.push(q, r, q + n, r, r + n, q + n); }
    const e = (T.length - 1) * n, c = pos.length / 3; pos.push(0, -t1 - a * 0.1, 0); for (let j = 0; j < n; j++) { if (sd < 0) idx.push(c, e + ((j + 1) % n), e + j); else idx.push(c, e + j, e + ((j + 1) % n)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  // a plate on the arm between t0..t1 and p0..p1 (numbers or functions of u = 0..1 round the arm)
  const f = (v, u) => (typeof v === 'function' ? v(u) : v), wrap = (q) => panel((u, v, d) => S(f(q.t1, u) + (f(q.t0, u) - f(q.t1, u)) * v, q.p0 + (q.p1 - q.p0) * u, (q.off ?? 0.004) - d + (d ? 0 : q.bump ? q.bump(u, v) : 0)), q.th ?? 0.006, q.nu || 14, q.nv || 3);
  return { S, skin, wrap, weigh, seam };
}

export function buildHumanoid(name, sp) {
  const B = new ModelBuilder(name, 'cloth');
  const b = sp.body, o = sp.outfit || { type: 'coat', main: '#3a5a9a' };
  const hs = b.head || 1, T = b.torso;
  const HJ = 0.03; // hip joints sit a little below the pelvis centre; the rest pose puts the ankle at FH so standing legs are straight
  const L1 = b.thigh, FH = 0.06, L2 = b.shin - FH - HJ; const hipY = L1 + L2 + FH + HJ;
  const skin = sp.skin || SKIN; const legs = sp.legs || { pants: '#4c4462', boots: '#7a5644' };
  const eq = sp.equip || {};
  const W = (o.bulk || 1);
  const sleeve = o.sleeve || o.main, glove = (eq.hands && eq.hands.color) || o.handColor || skin;
  const robe = o.type === 'robe', bones = o.type === 'bones', rock = o.type === 'rock';
  const sheathed = !!(sp.sheath && sp.weapon && !robe && !bones && !rock), sheathL = sheathed && sheathKind(sp.weapon.type, sp.sheathPos) === 'hipL'; // a scabbard on the left hip moves the pouch to the right
  // ---------------- skeleton
  B.bone('root', null, [0, 0, 0]);
  B.bone('hips', 'root', [0, hipY, 0]);
  const hx = (b.legR || 0.065) * 1.28 * (rock ? 1.6 : 1);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('thigh' + s, 'hips', [side * hx, -HJ, 0]); B.bone('shin' + s, 'thigh' + s, [0, -L1, 0]); B.bone('foot' + s, 'shin' + s, [0, -L2, 0]);
    B.bone('toe' + s, 'foot' + s, [0, -FH + 0.016, 0.085 * (hipY / 0.765)]); // ball of the foot
  }
  B.bone('spine', 'hips', [0, 0.06, 0]);
  B.bone('chest', 'spine', [0, T * 0.45, 0]);
  B.bone('neck', 'chest', [0, T * 0.55, 0]); const shY = T * (bones || rock ? 0.47 : 0.415);
  const neckLen = b.neckL || (b.neck || 0.05) * 1.4;
  B.bone('head', 'neck', [0, neckLen, 0]);
  const sh = b.sh * W * (rock ? 1 : 1.05);
  for (const [s, side] of [['R', -1], ['L', 1]]) {
    B.bone('arm' + s, 'chest', [side * sh, shY, 0]); B.bone('fore' + s, 'arm' + s, [0, -b.armU, 0]); B.bone('hand' + s, 'fore' + s, [0, -b.armF, 0]);
  }
  B.bone('weapon', 'handR', [0, -0.04, 0.005]);
  if (sp.weapon2) B.bone('weapon2', 'handL', [0, -0.04, 0.005]); // 二刀流: the left hand's sword
  B.bone('shield', 'foreL', [b.armR * 1.6, -b.armF * 0.45, 0]);
  B.bone('cape', 'chest', [0, T * 0.5, -0.1 * W]);
  B.bone('tail', 'hips', [0, 0.04, -0.09 * W]);
  const tailL = o.tailLen || 0.42; B.bone('tail2', 'tail', [0, -tailL * 0.5, 0]);
  B.bone('skirt', 'hips', [0, 0.05, 0]);
  const hc = 0.135 * hs, hr = 0.145 * hs; // head centre & radius (head bone frame)
  const tied = !!sp.hair && sp.hair.style === 'pony'; B.bone('hair1', 'head', [0, hc + hr * (tied ? 0.5 : 0.35), -hr * (tied ? 1.12 : 0.9)]); B.bone('hair2', 'hair1', [0, -hr * (tied ? 1.25 : 1.6), -hr * 0.12]);
  // ---------------- legs
  const lr = b.legR || 0.065, plateLegs = legs.greave || (eq.legs && eq.legs.greave), legT = (eq.legs && eq.legs.tier) || 0;
  const pantsM = legs.bare ? 'skin' : legs.thighArmor ? 'metal' : 'cloth';
  for (const s of ['R', 'L']) {
    if (robe) continue;
    const sd = s === 'R' ? -1 : 1;
    if (bones) {
      const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.14), O = { m: 'bone' };
      const bone = (len, r) => limbP(len, [[0, r * 1.5], [0.1, r * 1.15], [0.3, r * 0.75], [0.7, r * 0.7], [0.9, r * 1.05], [1, r * 1.35]], 9);
      B.add('thigh' + s, bone(L1, lr * 0.42), bc, O); B.add('shin' + s, bone(L2, lr * 0.4), bc, O); B.add('shin' + s, at(limbP(L2 * 0.86, [[0, lr * 0.2], [0.5, lr * 0.16], [1, lr * 0.22]], 6), sd * lr * 0.5, -L2 * 0.06, -lr * 0.12), dk, { ...O, ot: 0.6 });
      B.add('shin' + s, at(ellipsoid(lr * 0.5, lr * 0.52, lr * 0.34, 10, 8), 0, 0.004, lr * 0.45), dk, { ...O, ot: 0.7 }); // knee cap
      B.add('foot' + s, at(rbox(0.05, 0.036, 0.075, 0.014), 0, -0.036, 0.0), bc, O); for (let i = 0; i < 4; i++) { B.add('foot' + s, at(limb(0.0085, 0.075, 0.007, 6), (i - 1.5) * 0.017, -0.036, 0.03, -1.36, 0, (i - 1.5) * 0.07), i % 2 ? dk : bc, { ...O, ot: 0.5 }); B.add('toe' + s, at(limb(0.0072, 0.035, 0.005, 5), (i - 1.5) * 0.021, 0.006, 0.02, -1.45), bc, { ...O, ot: 0.5 }); }
      continue;
    }
    if (rock) {
      const c = sp.rock || '#8d8a86', O = { m: 'rock' };
      B.add('thigh' + s, at(boulder(lr * 1.3, s === 'R' ? 3 : 4), 0, -L1 * 0.45, 0, 0, 0, 0, 1, 1.5, 1), c, O); B.add('thigh' + s, at(boulder(lr * 0.7, 5), sd * lr * 0.7, -L1 * 0.2, lr * 0.4), shadeOf(c, 0.08), O);
      B.add('shin' + s, at(boulder(lr * 1.25, s === 'R' ? 6 : 7), 0, -L2 * 0.4, 0, 0, 0, 0, 1, 1.4, 1), shadeOf(c, 0.06), O); B.add('shin' + s, at(boulder(lr * 0.62, 8), sd * -lr * 0.3, -L2 * 0.02, lr * 0.85), lightOf(c, 0.05), O);
      B.add('foot' + s, at(warp(boulder(lr * 1.35, 9), (x, y, z) => [x, Math.max(-0.045, y * 0.5), z * 1.35]), 0, -0.02, 0.04), shadeOf(c, 0.12), O); for (let i = -1; i <= 1; i++) B.add('foot' + s, at(boulder(lr * 0.46, 11 + i), i * lr * 0.75, -0.035, lr * 1.55), c, { ...O, ot: 0.7 });
      if (sp.eyeGlow) for (let i = 0; i < 2; i++) B.add('shin' + s, at(new THREE.BoxGeometry(0.008, lr * 0.75, 0.008), sd * (0.2 - i * 0.55) * lr, -L2 * (0.34 + i * 0.12), lr * 1.2, 0, 0, 0.5 - i * 1.1), sp.eyeGlow, { glow: 1, outline: false });
      if (sp.moss) B.add('shin' + s, at(ellipsoid(lr * 0.8, 0.03, lr * 0.75), 0, -L2 * 0.05, 0), sp.moss, { m: 'fur' });
      continue;
    }
    // thigh (quads in front, hamstrings behind) and shin with a calf
    const th1 = sp.female ? 1.16 : 1.1, thighP = [[lr * 0.72, -L1], [lr * 0.75, -L1 * 0.88], [lr * 0.93, -L1 * 0.55], [lr * th1, -L1 * 0.16], [lr * th1, 0]], TR = profR(thighP);
    const LL = L1 + L2, f1 = L1 / LL, f2 = L2 / LL, one = !legs.thighArmor; // trousers (or skin) in one piece that bends at the knee
    if (one) B.add('thigh' + s, limbP(LL, [[0, lr * th1], [0.16 * f1, lr * th1], [0.55 * f1, lr * 0.93], [0.88 * f1, lr * 0.76], [f1, lr * 0.73], [f1 + 0.24 * f2, lr * 0.77], [f1 + 0.55 * f2, lr * 0.63], [f1 + 0.85 * f2, lr * 0.5], [1, lr * 0.48]], 18, { n: 22, front: [[0, 1], [0.35 * f1, 1.12], [0.8 * f1, 1.02], [f1, 1.05], [f1 + 0.3 * f2, 0.95], [1, 1]], back: [[0, 1.14], [0.45 * f1, 1.05], [f1, 0.95], [f1 + 0.28 * f2, 1.26], [f1 + 0.6 * f2, 1.08], [1, 1.05]] }), legs.pants, { m: pantsM, weigh: (x, y) => ['thigh' + s, 'shin' + s, smoothstep(L1 - lr * 0.62, L1 + lr * 0.62, -y)] });
    else B.add('thigh' + s, limbP(L1, [[0, lr * th1], [0.16, lr * th1], [0.55, lr * 0.93], [0.88, lr * 0.75], [1, lr * 0.72]], 18, { front: [[0, 1], [0.35, 1.12], [0.8, 1.02], [1, 0.98]], back: [[0, 1.14], [0.45, 1.05], [1, 0.95]] }), (legs.thighArmor || legs.pants), { m: pantsM });
    // v0.5.2: bare legs (no leg armour) -> plain shorts over the top of the thigh
    if (legs.bare && legs.shorts) { B.add('thigh' + s, limbP(L1 * 0.32, [[0, lr * (th1 + 0.08)], [0.5, lr * (th1 + 0.1)], [1, lr * (th1 + 0.1)]], 18, { front: [[0, 1], [1, 1.1]], back: [[0, 1.12], [1, 1.06]] }), legs.shorts); B.add('thigh' + s, at(torus(lr * (th1 + 0.09), 0.004, 4, 20), 0, -L1 * 0.32 - 0.004, 0.001, H, 0, 0, 1, 1.08, 1), lightOf(legs.shorts, 0.12), CF); }
    if (one) B.add('shin' + s, ellipsoid(lr * 0.66, lr * 0.66, lr * 0.68, 12, 9), legs.pants, { m: pantsM, outline: false, noAo: true }); // (fills the knee when it is bent)
    else B.add('shin' + s, limbP(L2, [[0, lr * 0.72], [0.24, lr * 0.81], [0.55, lr * 0.66], [0.85, lr * 0.52], [1, lr * 0.5]], 18, { front: [[0, 1], [0.3, 0.94], [1, 1]], back: [[0, 1], [0.26, 1.3], [0.6, 1.08], [1, 1.05]] }), legs.pants, { m: legs.bare ? 'skin' : 'cloth' });
    if (!legs.bare && !plateLegs) { // an outer seam
      B.add('thigh' + s, shell({ R: TR, y0: -L1 * 0.95, y1: -L1 * 0.05, a0: sd * H - (legs.stripe ? 0.13 : 0.035), a1: sd * H + (legs.stripe ? 0.13 : 0.035), off: 0.0035, na: legs.stripe ? 3 : 1, ny: 5 }), legs.stripe || shadeOf(legs.pants, 0.16), CF);
    }
    // boot: shaft that follows the calf, folded cuff, then a heel part (foot) and a toe cap (toe) that bends at the ball
    const bootTop = -L2 * (legs.shoes ? 0.84 : 0.27), bc = legs.boots, sole = legs.bare ? shadeOf(bc, 0.08) : shadeOf(bc, 0.32), bm = legs.bare ? 'skin' : 'leather', met = o.trim || '#c8a45a';
    if (!legs.bare) { // (bare feet: no shaft, no cuff; shoes: a low collar at the ankle)
      const shaftP = legs.shoes ? [[0.0001, -L2 - 0.03], [lr * 0.74, -L2 - 0.03], [lr * 0.76, -L2 * 0.92], [lr * 0.74, bootTop + 0.004], [lr * 0.7, bootTop + 0.01]]
        : [[0.0001, -L2 - 0.03], [lr * 0.64, -L2 - 0.03], [lr * 0.6, -L2 * 0.9], [lr * 0.67, -L2 * 0.72], [lr * 0.79, -L2 * 0.52], [lr * 0.88, -L2 * 0.36], [lr * 0.92, bootTop + 0.004], [lr * 0.87, bootTop + 0.012]];
      const calf = (x, y, z) => [x, y, z * (z < 0 ? 1 + 0.12 * Math.max(0, 1 - Math.abs(y + L2 * 0.5) / (L2 * 0.3)) : 1)], shaft = lathe(shaftP, 18), SR = profR(shaftP.slice(1));
      if (!legs.shoes) warp(shaft, calf);
      B.add('shin' + s, shaft, bc, { m: bm });
      if (legs.shoes) { B.add('shin' + s, at(torus(lr * 0.74, 0.009, 5, 16), 0, bootTop, 0, H), lightOf(bc, 0.14), { m: bm }); for (let i = 0; i < 3; i++) B.add('foot' + s, at(new THREE.BoxGeometry(0.044, 0.004, 0.006), 0, -0.004 - i * 0.007, 0.036 + i * 0.013, 0.5, i % 2 ? 0.25 : -0.25, 0), '#d8cbb0', CF); }
      else {
        // turned-down cuff, a strap with a buckle over the shin and one at the ankle, a stitched seam up the front
        const CB = (y) => lr * (0.965 + 0.9 * Math.max(0, y - bootTop + 0.03)), pk = (u) => Math.exp(-Math.pow((u - 0.5) / 0.13, 2)), CU = (q, c, op) => B.add('shin' + s, shell({ R: CB, a0: -PI, a1: PI, na: 24, warp: calf, ...q }), c, op); // rises to a point over the shin, dips to one below
        CU({ y0: (u) => bootTop - 0.03 - 0.018 * pk(u), y1: (u) => bootTop + 0.008 + 0.022 * pk(u), off: 0.004, th: 0.012, ny: 2, back: true }, legs.cuff || lightOf(bc, 0.12), { m: bm, ot: 0.7 });
        CU({ y0: (u) => bootTop - 0.031 - 0.018 * pk(u), y1: (u) => bootTop - 0.025 - 0.018 * pk(u), off: 0.0065, th: 0.008, ny: 1 }, met, MF); CU({ y0: (u) => bootTop + 0.003 + 0.022 * pk(u), y1: (u) => bootTop + 0.009 + 0.022 * pk(u), off: 0.0065, th: 0.008, ny: 1 }, met, MF);
        if (!plateLegs) for (const k of [0.55, 0.88]) { const y = -L2 * k; B.add('shin' + s, shell({ R: SR, y0: y - 0.0085, y1: y + 0.0085, a0: -PI, a1: PI, off: 0.0065, th: 0.008, na: 18, ny: 1, warp: calf }), shadeOf(bc, 0.2), { m: 'leather', ot: 0.45 }); B.add('shin' + s, buckle(sd * 0.5, y, SR(y) + 0.008, 0.011), met, MF); }
        B.add('shin' + s, shell({ R: SR, y0: -L2 * 0.97, y1: bootTop - 0.04, a0: -0.05, a1: 0.05, off: 0.0045, na: 1, ny: 4 }), shadeOf(bc, 0.14), LF);
      }
    }
    const sc = hipY / 0.765, ball = 0.085 * sc, FW = Math.max(0.058, lr * (legs.bare ? 1.16 : 1.08));
    const heelPart = rbox(FW, 0.07, ball + 0.056, 0.03, 2);
    warp(heelPart, (x, y, z) => { const f = Math.min(1, Math.max(0, (z + 0.01) / (ball * 0.75))); return [x * (1 - 0.06 * f), y > -0.01 ? -0.01 + (y + 0.01) * (1 - 0.55 * f) : y, z]; }); // instep slopes down
    B.add('foot' + s, at(heelPart, 0, -FH + 0.035 + 0.007, ball / 2 - 0.03), bc, { m: bm });
    B.add('foot' + s, at(new THREE.BoxGeometry(FW + 0.002, 0.014, ball + 0.058), 0, -FH + 0.007, ball / 2 - 0.031), sole, { ot: 0.7, m: bm });
    if (!legs.bare) { B.add('foot' + s, at(chamf(FW - 0.004, 0.02, 0.05, 0.004), 0, -FH + 0.0105, -0.036), shadeOf(sole, 0.12), { m: 'leather', ot: 0.5 }); B.add('foot' + s, at(shell({ R: 0.047, zs: 1.05, y0: -0.018, y1: 0.018, a0: PI - 1.1, a1: PI + 1.1, off: 0.003, na: 8, ny: 1 }), 0, -FH + 0.032, -0.006), shadeOf(bc, 0.12), LF); } // heel block and counter
    const toeLen = 0.064 * sc, toeCap = rbox(FW - 0.002, 0.044, toeLen, 0.02, 2);
    warp(toeCap, (x, y, z) => { const f = Math.min(1, Math.max(0, (z + toeLen / 2) / toeLen)); return [x * (1 - (legs.bare ? 0.22 : 0.4) * f * f), y > 0 ? y * (1 - 0.5 * f) : y, z]; });
    B.add('toe' + s, at(toeCap, 0, 0.022 - 0.016 + 0.004, toeLen / 2 - 0.006), bc, { m: bm });
    B.add('toe' + s, at(warp(new THREE.BoxGeometry(FW - 0.006, 0.014, toeLen - 0.004, 1, 1, 2), (x, y, z) => [x * (1 - (legs.bare ? 0.25 : 0.4) * Math.max(0, z / (toeLen / 2))), y, z]), 0, -0.016 + 0.007, toeLen / 2 - 0.008), sole, { ot: 0.7, m: bm });
    if (legs.bare) for (let i = 0; i < 4; i++) B.add('toe' + s, at(new THREE.BoxGeometry(0.0025, 0.014, 0.022), (i - 1.5) * 0.015, 0.012, toeLen - 0.012, 0.5), mixHex(bc, '#a8604a', 0.35), { m: 'skin', fine: true });
    else B.add('toe' + s, at(torus(0.036, 0.0028, 4, 14, PI), 0, 0.0, 0.016, 0.0, 0, 0, 1.12, 0.72, 1), shadeOf(bc, 0.2), LF);
    if (plateLegs) { // greave with a ridge down the shin, a knee cop with a fan, a shoe of overlapping lames
      const gc = plateLegs, gl = lightOf(gc, 0.14), gd = dim(gc, 0.22), gR = (y) => lr * (0.86 + 0.2 * Math.max(0, 1 - Math.abs(y + L2 * 0.42) / (L2 * 0.42))), tr = legT >= 3 ? '#e8c462' : gl;
      B.add('shin' + s, shell({ R: gR, zs: 1.02, y0: (u) => -L2 * 0.97 + 0.02 * Math.abs(u - 0.5), y1: (u) => -L2 * 0.12 - 0.03 * Math.pow(Math.abs(u - 0.5) * 2, 2), a0: -1.9, a1: 1.9, off: 0.012, th: 0.012, na: 14, ny: 7, bump: (a) => 0.011 * Math.exp(-(a * a) / 0.05) }), gc, M);
      for (const [y, w2] of [[-L2 * 0.13, 0.008], [-L2 * 0.93, 0.007]]) B.add('shin' + s, shell({ R: gR, zs: 1.02, y0: y - w2 - 0.004, y1: y + w2 - 0.004, a0: -1.75, a1: 1.75, off: 0.0165, na: 12, ny: 1, bump: (a) => 0.011 * Math.exp(-(a * a) / 0.05) }), tr, MF);
      for (const k of [0.36, 0.72]) { B.add('shin' + s, shell({ R: gR, y0: -L2 * k - 0.008, y1: -L2 * k + 0.008, a0: 1.85, a1: PI * 2 - 1.85, off: 0.012, th: 0.012, na: 8, ny: 1 }), shadeOf(bc, 0.24), { m: 'leather', ot: 0.4 }); for (const k2 of [-1, 1]) B.add('shin' + s, at(stud(), k2 * (gR(-L2 * k) + 0.012), -L2 * k, 0.0), tr, MF); }
      B.add('shin' + s, at(warp(ellipsoid(lr * 0.92, lr * 0.86, lr * 0.66, 14, 10), (x, y, z) => [x, y, z + (z > 0 ? 0.013 * Math.exp(-(x * x) / 0.0004) : 0)]), 0, 0.004, lr * 0.42), gl, M); // poleyn
      B.add('shin' + s, slab([[0, 0.03], [0.034, 0.024], [0.046, 0], [0.034, -0.024], [0, -0.03]].map(([x, y]) => [x * 0.9, y * 0.95]), 0.006, 0.002).rotateY(sd > 0 ? -H * 0.55 : PI + H * 0.55).translate(sd * lr * 0.74, 0.004, lr * 0.32), gc, { ...M, ot: 0.5 });
      for (const y of [lr * 0.72, -lr * 0.66]) B.add('shin' + s, shell({ R: lr * 0.86, y0: y - 0.011, y1: y + 0.011, a0: -1.35, a1: 1.35, off: 0.012, th: 0.01, na: 9, ny: 1 }), gd, { ...M, ot: 0.45 });
      if (legT >= 3) B.add('shin' + s, at(new THREE.OctahedronGeometry(0.012, 0), 0, 0.006, lr * 1.1), (eq.legs && eq.legs.gem) || '#ffd36b', { glow: 0.6, outline: false, m: 'crystal' });
      for (let i = 0; i < 3; i++) B.add('foot' + s, at(shell({ R: 0.0535 - i * 0.002, zs: 1, y0: 0, y1: 0.034, a0: -1.35, a1: 1.35, off: 0.004, th: 0.006, na: 9, ny: 1 }), 0, 0, 0, -H, 0, 0).translate(0, -FH + 0.026 - i * 0.0115, 0.03 + i * 0.026), i % 2 ? gd : gc, { ...M, ot: 0.45 });
      B.add('toe' + s, at(warp(ellipsoid(0.0515, 0.037, 0.062, 14, 10), (x, y, z) => [x * (z > 0 ? 1 - z * 4 : 1), Math.max(-0.008, y), z]), 0, 0.001, 0.022), gc, M); B.add('toe' + s, at(torus(0.05, 0.0034, 4, 16, PI), 0, 0.0, 0.002, 0, 0, 0, 1, 0.76, 1), gl, MF);
    } else if (!legs.bare && s === 'R' && (o.type === 'coat' || o.type === 'leather') && !o.skirt && !sp.noKit) { // a strap round the thigh with a small case
      const y = -L1 * 0.36, r = TR(y) * 1.05; B.add('thighR', at(torus(r + 0.004, 0.0085, 4, 20), 0, y, 0.002, H, 0, 0, 1, 1.03, 1.3), o.strap || '#4a3226', { m: 'leather', ot: 0.5 }); B.add('thighR', at(rbox(0.024, 0.05, 0.04, 0.007), -r - 0.012, y - 0.012, 0.0), o.pouch || '#6b4a34', { m: 'leather', ot: 0.6 }); B.add('thighR', at(chamf(0.028, 0.02, 0.044, 0.003), -r - 0.012, y + 0.008, 0), shadeOf(o.pouch || '#6b4a34', 0.12), LF); B.add('thighR', at(stud(), -r - 0.028, y - 0.004, 0), met, MF);
    }
  }
  // ---------------- pelvis / waist
  const wp0 = b.waist * W * (sp.female ? 1.06 : 1), hipW = Math.max(wp0 * 1.2, hx + lr * (sp.female ? 0.92 : 0.82)), hipP = [[hipW * 0.93, -0.065], [hipW, -0.025], [lerp(hipW, wp0 * 1.12, 0.3), 0.018], [wp0 * 1.1, 0.055], [wp0 * 0.92, 0.074]], HR = profR(hipP); // as wide as the thighs that hang from it
  const skZ = robe ? 1 : 0.88, skP = (() => { const w0 = Math.max(b.waist * 1.3, wp0 * 1.17), L = robe ? hipY + 0.02 : (o.skirtLen || 0.26), w1 = robe ? b.waist * 2.7 : b.waist * 2.45, wh = Math.max(w0 * 1.1, hx + lr * 1.34, hipW + 0.012); return profR([[w1, -L], [Math.max(w1 * 0.92, wh * 1.04), -L * 0.85], [wh * 1.01, -0.1], [Math.max(w0 * 1.04, hipW + 0.01, robe ? 0 : hx + lr * 1.24), -0.062], [Math.max(w0 * 1.02, HR(0.018) + 0.007, robe ? 0 : hx + lr * 1.02), -0.03], [w0, 0.02]]); })(); // the skirt's outline (frame of its bone, 0.05 over the hips; clear of hips and thighs)
  const skirtW = { weigh: (x, y, z) => ['skirt', x > 0 ? 'thighL' : 'thighR', smoothstep(0.02, 0.42, -y / (o.skirtLen || 0.26)) * smoothstep(-hx * 0.3, hx * 0.5, Math.abs(x)) * (z > -0.02 ? 0.97 : 0.7)] }; // (a skirt gives way to the knees)
  if (bones) {
    const bc = sp.boneColor || '#e9e2cc', O = { m: 'bone' };
    B.add('hips', at(ellipsoid(0.05, 0.045, 0.045, 10, 8), 0, 0.01, -0.01), bc, O); for (const k of [-1, 1]) { B.add('hips', at(warp(ellipsoid(0.055, 0.062, 0.03, 12, 9), (x, y, z) => [x, y, z + x * x * 6]), k * 0.055, 0.004, -0.004, 0.25, k * 0.5, k * 0.25), bc, O); B.add('hips', at(sphere(0.02, 8, 6), k * 0.07, -0.028, 0.012), '#3a2f2a', { outline: false }); }
    if (o.armor) { B.add('hips', at(lathe([[0.105, -0.022], [0.122, -0.02], [0.118, 0.028], [0.1, 0.03]], 14), 0, 0.03, 0, 0, 0, 0, 1, 1, 0.8), shadeOf(o.armor, 0.1), { m: 'leather' }); B.add('hips', at(rbox(0.045, 0.038, 0.014, 0.004), 0, 0.032, 0.1), '#8a7a58', M);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2, l = 0.13 + ((i * 37) % 5) * 0.016; B.add('hips', slab([[-0.034, 0], [0.034, 0], [0.03, -l * 0.7], [0.012, -l], [0.002, -l * 0.8], [-0.018, -l * 0.96], [-0.032, -l * 0.62]], 0.006, 0.002).rotateX(0.16).translate(0, 0.02, 0.092).rotateY(a), i % 2 ? shadeOf(o.armor, 0.16) : shadeOf(o.armor, 0.05), { m: 'cloth', ot: 0.6 }); } }
  } else if (rock) { const c = sp.rock || '#8d8a86'; B.add('hips', at(boulder(b.waist * 1.2, 21), 0, 0, 0, 0, 0, 0, 1.2, 0.7, 0.9), shadeOf(c, 0.08), { m: 'rock' }); for (const k of [-1, 1]) B.add('hips', at(boulder(b.waist * 0.5, 22 + k), k * b.waist * 0.95, -0.02, b.waist * 0.5), shadeOf(c, 0.02), { m: 'rock' }); }
  else {
    const wp = wp0, belt = o.belt || '#5a3b2a', met = o.trim || '#d6b25a';
    B.add('hips', at(lathe([[0.0001, -0.105], [hipW * 0.5, -0.1], ...hipP, [0.0001, 0.078]], 24), 0, 0, 0, 0, 0, 0, 1, 1, 0.74), legs.shorts || legs.pants);
    if (legs.bare && !robe) B.add('hips', shell({ R: HR, zs: 0.74, y0: 0.06, y1: 0.078, a0: -PI, a1: PI, off: 0.004, na: 20, ny: 1 }), lightOf(legs.shorts || legs.pants, 0.18), { ot: 0.4 });
    if (o.belt !== false && !robe) {
      const BR = wp * 1.175; B.add('hips', at(lathe([[BR * 0.96, -0.019], [BR + 0.002, -0.017], [BR + 0.003, 0.017], [BR * 0.96, 0.019]], 24), 0, 0.062, 0, 0, 0, 0, 1, 1, 0.77), belt, { m: 'leather' });
      for (const y of [0.0495, 0.0745]) B.add('hips', at(torus(BR + 0.0035, 0.0018, 3, 28), 0, y, 0, H, 0, 0, 1, 0.77, 1), lightOf(belt, 0.16), LF); // edge stitching
      const bz = BR * 0.77 + 0.004; for (const [x, w2, h2] of [[-0.018, 0.006, 0.037], [0.018, 0.006, 0.037]]) B.add('hips', at(chamf(w2, h2, 0.009, 0.002), x, 0.063, bz), met, { ...M, ot: 0.5 });
      for (const y of [0.047, 0.079]) B.add('hips', at(chamf(0.042, 0.006, 0.009, 0.002), 0, y, bz), met, { ...M, ot: 0.5 }); B.add('hips', at(chamf(0.025, 0.0045, 0.006, 0.0015), 0.005, 0.063, bz + 0.005), lightOf(met, 0.14), MF);
      for (let i = 0; i < 4; i++) { const a = -0.42 - i * 0.16; B.add('hips', at(sphere(0.0036, 6, 4), Math.sin(a) * BR, 0.062, Math.cos(a) * BR * 0.77 + 0.004), '#1f1512', LF); }
      for (const a of [0.95, -1.05, 2.35, -2.35]) B.add('hips', shell({ R: BR, zs: 0.77, y0: 0.04, y1: 0.084, a0: a - 0.07, a1: a + 0.07, off: 0.006, th: 0.006, na: 2, ny: 1 }), shadeOf(belt, 0.16), { m: 'leather', ot: 0.35, fine: true });
    }
    if (o.type === 'coat' && o.strap && !plateLegs && !(eq.body && eq.body.plate)) { // a second belt, hanging askew
      const k = sheathL ? 1 : -1, yb = (u) => 0.02 - 0.03 * k * Math.sin((u - 0.5) * PI * 2 + 0.25), c = lightOf(belt, 0.04); const ho = o.skirt ? (y) => Math.max(0, skP(y - 0.05) * 1.1 - HR(Math.max(-0.02, y)) - 0.006) : () => 0; B.add('hips', shell({ R: (y) => HR(Math.max(-0.02, y)) + 0.004 + ho(y), zs: 0.79, y0: (u) => yb(u) - 0.01, y1: (u) => yb(u) + 0.01, a0: -PI, a1: PI, off: 0.02, th: 0.008, na: 30, ny: 1, bump: (a) => 0.015 * smoothstep(0.35, 0.75, Math.abs(a)) }), c, { m: 'leather', ot: 0.45 });
      const a = -0.5 * k, y = yb(0.5 + a / (PI * 2)), r = HR(y) + 0.033 + ho(y); B.add('hips', at(torus(0.0145, 0.0034, 4, 4), 0, 0, 0, 0, 0, PI / 4).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r * 0.8), met, MF);
    }
    if (o.pouch !== false && !robe && !sp.weapon2) { // a belt pouch: gusset, flap, strap and button, and a smaller one behind it
      const pc = o.pouch || '#7a5236', flap = o.type === 'coat' && o.coatTail && !o.skirt && !(eq.body && eq.body.plate), px = (sheathL ? -1 : 1) * Math.max(b.waist * 1.25 * W, hipW + (o.skirt ? 0.02 : flap ? 0.018 : 0.004)), k = px > 0 ? 1 : -1; const P = (g, c, op) => B.add('hips', g.rotateY(k * H * 0.82).translate(px, 0, 0.024), c, op);
      P(at(rbox(0.062, 0.064, 0.036, 0.012), 0, -0.004, 0), pc, { m: 'leather' }); P(at(rbox(0.066, 0.034, 0.012, 0.005), 0, 0.016, 0.018), lightOf(pc, 0.07), { m: 'leather', ot: 0.6 }); P(at(chamf(0.013, 0.05, 0.005, 0.0015), 0, 0.004, 0.027), shadeOf(pc, 0.2), LF); P(at(stud(0.0058), 0, -0.008, 0.031), met, MF); P(at(torus(0.029, 0.0016, 3, 12, PI), 0, 0.006, 0.0245, PI), lightOf(pc, 0.25), LF);
      if (!plateLegs && !flap && !o.skirt) { const P2 = (g, c, op) => B.add('hips', g.rotateY(k * 2.35).translate(k * wp * 0.86, 0, -wp * 0.72), c, op); P2(at(rbox(0.05, 0.048, 0.03, 0.01), 0, 0.002, 0), shadeOf(pc, 0.1), { m: 'leather', ot: 0.7 }); P2(at(rbox(0.053, 0.024, 0.01, 0.004), 0, 0.016, 0.014), pc, { m: 'leather', ot: 0.45 }); P2(at(stud(0.0048), 0, 0.007, 0.021), met, MF); }
    }
  }
  // ---------------- torso
  const main = o.main || '#3a5a9a', sub = o.sub || '#f2efe6', trim = o.trim || '#d6b25a';
  let strapOver = null; const chestZ = 0.75, plate = o.type === 'armor' || o.armorPlate || (eq.body && eq.body.plate), bodyT = (eq.body && eq.body.tier) || 0;
  if (bones) {
    const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.12), O = { m: 'bone' };
    for (let i = 0; i < 6; i++) { B.add('spine', at(cyl(0.022, 0.018, T * 0.07, 8), 0, T * (0.02 + i * 0.09), -0.02), i % 2 ? dk : bc, { ...O, ot: 0.6 }); B.add('spine', at(cone(0.01, 0.03, 5), 0, T * (0.02 + i * 0.09), -0.045, -H - 0.3), dk, { ...O, fine: true }); }
    for (let i = 0; i < 5; i++) { const r = 0.088 - Math.abs(i - 2) * 0.006, y = T * (0.04 + i * 0.095); for (const k of [-1, 1]) B.add('chest', tube([[k * 0.012, y + 0.02, -0.055], [k * r * 0.85, y + 0.012, -0.04], [k * r, y - 0.004, 0.01], [k * r * 0.62, y - 0.018, 0.062], [k * 0.014, y - 0.012 + i * 0.002, 0.072]], (t) => 0.0098 * (1 - t * 0.25), 6, { n: 10, flat: 0.75 }), i % 2 ? dk : bc, { ...O, ot: 0.6 }); }
    B.add('chest', at(rbox(0.03, T * 0.4, 0.014, 0.005), 0, T * 0.22, 0.07, -0.05), bc, { ...O, ot: 0.7 }); B.add('chest', at(cyl(0.02, 0.018, T * 0.52, 8), 0, T * 0.26, -0.052), dk, O);
    for (const k of [-1, 1]) { B.add('chest', tube([[k * 0.012, T * 0.42, 0.066], [k * sh * 0.5, T * 0.49, 0.045], [k * sh, T * 0.47, 0.0]], () => 0.0105, 7, { n: 6 }), bc, { ...O, ot: 0.7 }); B.add('chest', at(slab([[0, 0.05], [0.055, 0.04], [0.02, -0.06]].map(([x, y]) => [k * x, y]), 0.008, 0.003), k * 0.04, T * 0.34, -0.07, 0.1, k * 0.25), dk, { ...O, ot: 0.6 }); }
    if (o.armor) { // what is left of a breastplate: one shoulder strap, a dented half
      const R = (y) => 0.1 + 0.012 * Math.sin(Math.max(0, y) * 9); B.add('chest', shell({ R, zs: 0.82, y0: (u) => T * (0.02 + 0.05 * Math.sin(u * 17)), y1: (u) => T * (0.42 - 0.12 * u), a0: -1.15, a1: 0.72, off: 0.008, th: 0.01, na: 12, ny: 5, back: true, bump: (a) => 0.008 * Math.exp(-(a * a) / 0.05) }), o.armor, M); for (let i = 0; i < 4; i++) { const a = -0.95 + i * 0.42, y = T * 0.06; B.add('chest', at(stud(0.006), Math.sin(a) * 0.113, y + 0.012, Math.cos(a) * 0.096), '#b0a48a', MF); } B.add('chest', at(rbox(0.026, 0.19, 0.008, 0.003), -0.066, T * 0.46, 0.012, -H * 0.92, 0, 0.1), '#4a3a2a', { m: 'leather', ot: 0.5 }); }
  } else if (rock) {
    const c = sp.rock || '#8d8a86', O = { m: 'rock' };
    B.add('spine', at(boulder(b.waist * 1.2, 31), 0, T * 0.2, 0, 0, 0.3, 0, 1.1, 0.8, 0.9), c, O); B.add('chest', at(boulder(sh * 0.95, 32), 0, T * 0.32, 0, 0.2, 0, 0, 1.1, 0.85, 0.85), c, O);
    for (const k of [-1, 1]) { B.add('chest', at(boulder(sh * 0.48, 34 + k), k * sh * 0.5, T * 0.42, sh * 0.44), lightOf(c, 0.05), O); B.add('chest', at(boulder(sh * 0.42, 37 + k), k * sh * 0.72, T * 0.62, -sh * 0.1), shadeOf(c, 0.05), O); B.add('spine', at(boulder(b.waist * 0.5, 40 + k), k * b.waist * 0.72, T * 0.1, b.waist * 0.6), shadeOf(c, 0.05), O); }
    if (sp.moss) { B.add('chest', at(ellipsoid(sh * 0.85, 0.08, sh * 0.6, 14, 8), 0, T * 0.62, -0.02), sp.moss, { m: 'fur' }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = sh * (0.35 + (i % 3) * 0.2); B.add('chest', spike(V(Math.cos(a) * r, T * 0.66, Math.sin(a) * r * 0.7 - 0.02), V(Math.cos(a) * r * 1.25, T * 0.66 + 0.07, Math.sin(a) * r * 0.9 - 0.02), 0.018, 4, 0.5), i % 2 ? sp.moss : lightOf(sp.moss, 0.14), { m: 'fur', ot: 0.5, fine: true }); } }
    const gl = sp.eyeGlow || '#ffb347'; B.add('chest', at(new THREE.OctahedronGeometry(0.08, 0), 0, T * 0.35, sh * 0.72), gl, { glow: 1 }); B.add('chest', at(torus(0.098, 0.016, 5, 8), 0, T * 0.35, sh * 0.72), shadeOf(c, 0.3), { ...O, ot: 0.7 }); // the core in its setting, cracks of light running out of it
    for (const [a, l] of [[0.6, 0.15], [1.35, 0.1], [2.5, 0.16], [3.6, 0.12], [5.6, 0.15]]) for (let k = 0; k < 2; k++) { const r = 0.11 + k * l * 0.5; B.add('chest', at(new THREE.BoxGeometry(0.009 - k * 0.003, l * 0.55, 0.01), Math.cos(a) * r, T * 0.35 + Math.sin(a) * r, sh * (0.78 - k * 0.07) + 0.012, 0, 0, a - H + (k ? 0.45 : -0.25)), gl, { glow: 1, outline: false }); }
  } else {
    const waist = b.waist * W;
    // abdomen and rib cage: smooth lathe profiles, wider than deep, the upper chest a little fuller in front
    const nk = b.neck || 0.05, fem = !!sp.female, bodyM = o.type === 'leather' ? 'leather' : 'cloth';
    // (stomach and chest are one surface, in the frame of the chest: y = -T * 0.45 is the foot of the spine; points near the joint follow both)
    const y0s = -T * 0.45, keys = [[y0s - 0.03, waist * 1.03], [y0s + T * 0.1, waist * 0.97], [y0s + T * 0.22, waist * (fem ? 0.93 : 0.98)], [y0s + T * 0.36, waist * (fem ? 1.0 : 1.04)], [T * 0.05, waist * 1.13], [T * 0.2, sh * (fem ? 0.82 : 0.86)], [T * 0.33, sh * (fem ? 0.87 : 0.93)], [T * 0.41, sh * (fem ? 0.85 : 0.9)], [T * 0.48, sh * 0.7], [T * 0.535, lerp(sh * 0.7, nk * 1.3, 0.55)], [T * 0.6, nk * 1.3]];
    const torsoP = Array.from({ length: 21 }, (_, i) => { const y = lerp(y0s - 0.03, T * 0.6, i / 20); return [curve(keys, y), y]; }), RC = profR(torsoP), RS = (y) => RC(y + y0s);
    B.soft = { chest: (x, y) => ['spine', 'chest', smoothstep(-T * 0.2, T * 0.16, y)], spine: (x, y) => ['spine', 'chest', smoothstep(T * 0.25, T * 0.61, y)] };
    const ribs = lathe([[0.0001, y0s - 0.03], ...torsoP, [0.0001, T * 0.605]], 26);
    const rib = (x, y, z) => {
      const u = y / T; let dz = 0;
      if (z > 0) dz = z * 0.1 * Math.exp(-Math.pow((u - 0.33) / 0.13, 2)); // pectorals
      if (fem && z > 0) dz += 0.034 * Math.exp(-Math.pow((u - 0.29) / 0.1, 2)) * Math.exp(-Math.pow((Math.abs(x) - 0.045) / 0.035, 2));
      if (z < 0) dz = z * 0.06 * Math.exp(-Math.pow((u - 0.4) / 0.15, 2)); // shoulder blades
      return [x, y, (z + dz)];
    };
    warp(ribs, rib);
    B.add('chest', at(ribs, 0, 0, 0, 0, 0, 0, 1, 1, chestZ), main, { m: bodyM });
    // panels lying on the chest (CH) and the abdomen (SP), and points on them
    const ribW = (x, y, z) => { const r = rib(x, y, z / chestZ); return [r[0], r[1], r[2] * chestZ]; };
    const CH = (q) => shell({ R: RC, zs: chestZ, warp: ribW, ny: 6, ...q }), SP = (q) => shell({ R: RS, zs: chestZ, ...q });
    const cp = (a, y, off = 0.006) => ribW(Math.sin(a) * (RC(y) + off), y, Math.cos(a) * (RC(y) * chestZ + off)), spt = (a, y, off = 0.006) => [Math.sin(a) * (RS(y) + off), y, Math.cos(a) * (RS(y) * chestZ + off)];
    const fz = Math.max(waist, sh * 0.84) * chestZ + 0.004;
    const collar = (col, h, open, off, op = {}) => shell({ R: (y) => nk * 1.36 + Math.max(0, y - T * 0.53) * 0.28, zs: 0.95, y0: T * 0.52, y1: (u) => T * 0.52 + h * (1 - 0.35 * Math.pow(Math.abs(u - 0.5) * 2, 4)), a0: open, a1: PI * 2 - open, off, th: 0.009, na: 18, ny: 3, back: true, ...op });
    // a strap over the left (k = 1) or right shoulder to the opposite hip, front and back in one line; it lies on ribs and stomach
    const backStrap = sheathed && /^back[XSD]/.test(sheathKind(sp.weapon.type, sp.sheathPos)), Rb = RC;
    const baldric = (col, w, k, off = 0.013) => { for (const back of [0, 1]) { const path = (u, v, d) => { const x0 = lerp(0.6, -0.64, v) * sh * k, y0 = lerp(T * 0.545, -T * 0.4, v), q = Math.hypot(1.24 * sh, T * 0.945), x = x0 - (u - 0.5) * w * (T * 0.945 / q) * k, y = y0 - (u - 0.5) * w * (1.24 * sh / q) * -1, r = Rb(y), z = Math.sqrt(Math.max(0.02, 1 - Math.pow(x / (r + 0.002), 2))) * r * chestZ; return back ? [x, y, -z * 1.05 - off + d] : [x, y, ribW(x, y, z)[2] + off - d]; };
        B.add('chest', panel(path, 0.008, 2, 14), col, { m: 'leather', ot: 0.5 }); if (!back) { const a = path(0, 0, 0), b = path(1, 0, 0), h = a[2]; B.add('chest', panel((u, v, d) => { const q = PI * v, r = h - d; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.002 + Math.sin(q) * (0.016 - d), Math.cos(q) * r]; }, 0.008, 2, 8), col, { m: 'leather', ot: 0.5 }); } // (over the shoulder)
        if (!back) { const c = path(0.5, 0.3, 0); B.add('chest', at(torus(w * 0.56, 0.0034, 4, 4), 0, 0, 0, 0, 0, PI / 4).rotateZ(-0.55 * k).translate(c[0], c[1], c[2] + 0.004), trim, MF); } } };
    strapOver = (c, w, k, lift) => baldric(c, w, k, (plate ? 0.032 : o.type === 'leather' ? 0.02 : 0.021) + lift);
    if (o.type === 'coat' && !plate) { // an adventurer's coat worn open over a high-necked vest: a broad border in a second colour, two clasps, a strap over the shoulder
      const lum = new THREE.Color(main).getHSL({}).l, inn = o.inner || mixHex(shadeOf(main, 0.42), '#34324a', 0.6), bor = o.border || (lum > 0.72 ? mixHex(shadeOf(main, 0.4), '#4a5a86', 0.6) : mixHex(sub, main, 0.08)), VEST = { outline: false };
      const top = T * 0.555, yy = (v) => (y0s - 0.03 + (top - y0s + 0.03) * v) / top, op = (v) => { const q = yy(v); return q > 0 ? 0.33 + 0.36 * Math.pow(q, 1.4) : 0.33 + 0.1 * Math.pow(-q, 1.5); }, wd = (v) => 0.12 + 0.34 * Math.pow(Math.max(0, (yy(v) - 0.5) / 0.5), 1.6), ed = (fn, k) => (v) => k * fn(v);
      const FR0 = (q) => CH({ y0: y0s - 0.03, y1: top, ny: 16, ...q });
      B.add('chest', FR0({ a0: (v) => -op(v) - 0.06, a1: (v) => op(v) + 0.06, off: 0.0045, na: 12 }), inn, VEST); B.add('chest', FR0({ a0: -0.02, a1: 0.02, off: 0.0062, na: 1 }), lightOf(inn, 0.2), CF);
      for (const k of [-1, 1]) { const band = (f0, f1, off, th, c, opx) => B.add('chest', FR0({ a0: k > 0 ? ed(f0, 1) : ed(f1, -1), a1: k > 0 ? ed(f1, 1) : ed(f0, -1), off, th, na: 3 }), c, opx);
        band((v) => op(v) - 0.01, (v) => op(v) + wd(v), 0.0115, 0.011, bor, { ot: 0.55 }); band((v) => op(v) + wd(v) - 0.004, (v) => op(v) + wd(v) + 0.03, 0.0125, 0.012, trim, { ...CF, m: 'metal' });
        B.add('chest', CH({ y0: y0s - 0.02, y1: T * 0.36, a0: k * H - 0.025, a1: k * H + 0.025, off: 0.003, na: 1, ny: 10 }), shadeOf(main, 0.16), CF); } // side seams
      for (const y of [T * 0.19, T * 0.04]) { const a = op((y - y0s + 0.03) / (top - y0s + 0.03)) + 0.17, z = cp(0, y, 0.0185); B.add('chest', CH({ y0: y - 0.0065, y1: y + 0.0065, a0: -a, a1: a, off: 0.0155, th: 0.006, na: 10, ny: 1 }), o.strap || '#4a3226', { m: 'leather', ot: 0.4 }); B.add('chest', at(chamf(0.02, 0.02, 0.006, 0.003), ...z, 0, 0, PI / 4), trim, { ...M, ot: 0.45 }); for (const k of [-1, 1]) B.add('chest', at(stud(0.0045), ...cp(k * (a - 0.05), y, 0.0175)), trim, MF); }
      // the back: a darker middle panel that runs to a point between the shoulders, a yoke seam, a half belt
      B.add('chest', CH({ y0: y0s - 0.03, y1: (u) => T * (0.46 - 0.2 * Math.abs(u - 0.5) * 2), a0: PI - 0.5, a1: PI + 0.5, off: 0.0045, na: 8, ny: 14 }), shadeOf(main, 0.13), CF);
      for (const k of [-1, 1]) B.add('chest', CH({ y0: (u) => T * (0.445 - 0.2 * (k > 0 ? u : 1 - u)), y1: (u) => T * (0.462 - 0.2 * (k > 0 ? u : 1 - u)), a0: k > 0 ? PI : PI - 0.52, a1: k > 0 ? PI + 0.52 : PI, off: 0.0065, na: 5, ny: 1 }), trim, { ...CF, m: 'metal' });
      B.add('spine', SP({ y0: T * 0.05, y1: T * 0.12, a0: PI - 0.62, a1: PI + 0.62, off: 0.0075, na: 8, ny: 1 }), bor, { ...CF, ot: 0.4 }); for (const k of [-1, 1]) B.add('spine', at(stud(0.0055), ...spt(PI + k * 0.52, T * 0.085, 0.01)), trim, MF);
      // collars: the vest's, high round the neck, and the coat's, standing open and wide
      if (!o.scarf) { B.add('chest', collar(inn, 0.046, 0.001, -0.001, { th: 0.008 }), inn, { ot: 0.5 }); B.add('chest', collar(inn, 0.047, 0.001, 0.0025, { y0: T * 0.52 + 0.034, th: 0.0135, ny: 1 }), trim, { ...CF, m: 'metal' });
        const CR = (y) => nk * 1.52 + Math.max(0, y - T * 0.5) * 0.85, cy = (u, k = 1) => T * 0.5 + 0.056 * k * (1 - 0.55 * Math.pow(Math.abs(u - 0.5) * 2, 3)); B.add('chest', shell({ R: CR, zs: 0.96, y0: T * 0.49, y1: (u) => cy(u), a0: 0.72, a1: PI * 2 - 0.72, off: 0.006, th: 0.01, na: 20, ny: 3, back: true }), main, { ot: 0.6 }); B.add('chest', shell({ R: CR, zs: 0.96, y0: (u) => cy(u, 0.74), y1: (u) => cy(u) + 0.001, a0: 0.71, a1: PI * 2 - 0.71, off: 0.008, th: 0.0135, na: 20, ny: 1, back: true }), bor, { ot: 0.4 });
        B.add('chest', at(torus(0.0125, 0.0028, 4, 14), ...cp(0, T * 0.485, 0.012)), trim, MF); B.add('chest', at(new THREE.OctahedronGeometry(0.0105, 1), ...cp(0, T * 0.485, 0.013), 0, 0, 0, 1, 1.15, 0.6), o.gem || '#8fd0ff', { glow: 0.4, m: 'crystal', outline: false }); } // a stone at the throat
      if (o.strap && !backStrap) baldric(o.strap, 0.024, sheathL ? -1 : 1, 0.021);
    }
    if (o.type === 'uniform' && !plate) {
      // open front: a shirt showing in the V, lapels with a trimmed edge, a buttoned placket below, breast pocket and side seams
      const op = (v) => 0.07 + 0.56 * Math.pow(v, 1.25), top = T * 0.555;
      B.add('chest', CH({ y0: T * 0.03, y1: top, a0: (v) => -op(v) - 0.08, a1: (v) => op(v) + 0.08, off: 0.0065, na: 12, ny: 10 }), sub, { outline: false });
      B.add('chest', CH({ y0: T * 0.03, y1: top, a0: -0.014, a1: 0.014, off: 0.0085, na: 1, ny: 10 }), shadeOf(sub, 0.12), CF); for (let i = 0; i < 3; i++) B.add('chest', at(stud(0.0042), ...cp(0, T * (0.18 + i * 0.12), 0.0095)), shadeOf(sub, 0.3), CF);
      for (const k of [-1, 1]) {
        const m1 = (fn) => (v) => k * fn(v), lw = (v) => 0.1 + 0.44 * Math.sin(PI * Math.min(1, 0.12 + v * 0.8));
        const lap = (a, c, off, th, opx) => B.add('chest', CH({ y0: T * 0.05, y1: top, a0: k > 0 ? m1(a[0]) : m1(a[1]), a1: k > 0 ? m1(a[1]) : m1(a[0]), off, th, na: 4 }), c, opx);
        lap([op, (v) => op(v) + lw(v)], shadeOf(main, 0.12), 0.0105, 0.01, { ot: 0.55 });
        lap([(v) => op(v) - 0.012, (v) => op(v) + 0.045], trim, 0.0135, 0.006, { ...CF, m: 'metal' });
        lap([(v) => op(v) + lw(v) - 0.045, (v) => op(v) + lw(v) - 0.02], lightOf(main, 0.12), 0.0125, 0.004, CF);
        B.add('spine', SP({ y0: -0.02, y1: T * 0.5, a0: k * H - 0.03, a1: k * H + 0.03, off: 0.003, na: 1, ny: 4 }), shadeOf(main, 0.18), CF); B.add('chest', CH({ y0: 0, y1: T * 0.36, a0: k * H - 0.03, a1: k * H + 0.03, off: 0.003, na: 1 }), shadeOf(main, 0.18), CF); // side seams
      }
      B.add('chest', CH({ y0: (u) => T * (0.262 - 0.02 * Math.sin(u * PI)), y1: T * 0.31, a0: 0.98, a1: 1.42, off: 0.006, na: 4, ny: 1 }), shadeOf(main, 0.1), CF); B.add('chest', at(stud(0.0045), ...cp(1.2, T * 0.268, 0.009)), trim, MF);
      // placket: the coat closed over the stomach
      B.add('spine', SP({ y0: -0.02, y1: T * 0.52, a0: -0.07, a1: 0.24, off: 0.0065, th: 0.007, na: 3, ny: 4 }), shadeOf(main, 0.05), { ot: 0.5 }); B.add('spine', SP({ y0: -0.02, y1: T * 0.52, a0: 0.215, a1: 0.255, off: 0.0085, na: 1, ny: 4 }), trim, { ...CF, m: 'metal' });
      for (let i = 0; i < 3; i++) for (const a of o.type === 'uniform' ? [0.02, 0.14] : [0.08]) { const p = spt(a, T * (0.1 + i * 0.13), 0.0095); B.add('spine', at(cyl(0.0078, 0.0066, 0.005, 10), p[0], p[1], p[2], H, 0, 0), trim, MF); }
      B.add('spine', SP({ y0: -0.02, y1: T * 0.5, a0: PI - 0.02, a1: PI + 0.02, off: 0.003, na: 1, ny: 4 }), shadeOf(main, 0.2), CF); B.add('chest', CH({ y0: 0, y1: T * 0.52, a0: PI - 0.02, a1: PI + 0.02, off: 0.003, na: 1 }), shadeOf(main, 0.2), CF); // back seam
      B.add('spine', SP({ y0: T * 0.05, y1: T * 0.12, a0: PI - 0.5, a1: PI + 0.5, off: 0.006, na: 6, ny: 1 }), shadeOf(main, 0.12), { ...CF, ot: 0.4 }); for (const k of [-1, 1]) B.add('spine', at(stud(0.0055), ...spt(PI + k * 0.42, T * 0.085, 0.009)), trim, MF); // half belt
      if (!o.scarf) { B.add('chest', collar(main, 0.05, 0.55, 0.004), shadeOf(main, 0.05)); B.add('chest', shell({ R: (y) => nk * 1.32 + Math.max(0, y - T * 0.53) * 0.28, zs: 0.95, y0: (u) => T * 0.52 + 0.043 * (1 - 0.35 * Math.pow(Math.abs(u - 0.5) * 2, 4)), y1: (u) => T * 0.52 + 0.052 * (1 - 0.35 * Math.pow(Math.abs(u - 0.5) * 2, 4)), a0: 0.55, a1: PI * 2 - 0.55, off: 0.0065, na: 18, ny: 1 }), trim, { ...CF, m: 'metal' }); }
    }
    if (o.type === 'coat' && !plate) { /* (has its collars) */ } else if (o.type === 'uniform' && !plate) B.add('chest', collar(sub, 0.034, 0.16, -0.003, { th: 0.007 }), sub, { ot: 0.5 }); // the shirt's collar
    else if (!o.scarf && !robe) B.add('chest', collar(o.type === 'under' ? skin : main, o.type === 'under' ? 0.004 : 0.022, 0.001, o.type === 'under' ? -0.002 : 0.002), o.type === 'under' ? skin : lightOf(main, 0.08), { m: o.type === 'under' ? 'skin' : 'cloth', ot: o.type === 'under' ? 0.0 : 0.5 });
    if (o.type === 'uniform') { // ribbon tie, epaulettes, a badge
      for (const k of [-1, 1]) { B.add('chest', at(warp(ellipsoid(0.026, 0.017, 0.009, 10, 7), (x, y, z) => [x, y * (0.55 + Math.abs(x + k * 0.02) * 14), z]), k * 0.026, T * 0.455, fz + 0.008, 0, 0, k * 0.15), trim, { ot: 0.6 }); B.add('chest', slab([[k * 0.003, 0], [k * 0.02, -0.006], [k * 0.03, -0.062], [k * 0.02, -0.055], [k * 0.012, -0.066]], 0.005, 0.0015).translate(0, T * 0.45, fz + 0.006), shadeOf(trim, 0.08), { ot: 0.5 }); }
      B.add('chest', at(rbox(0.017, 0.017, 0.013, 0.004), 0, T * 0.455, fz + 0.013), lightOf(trim, 0.12), { ot: 0.5 });
      const bp = cp(-1.0, T * 0.3, 0.008); B.add('chest', at(new THREE.OctahedronGeometry(0.0105, 0), ...bp), trim, MF);
    }
    if (o.type === 'under') { B.add('chest', CH({ y0: T * 0.4, y1: T * 0.598, a0: -1.2, a1: 1.2, off: 0.0025, na: 14 }), skin, { m: 'skin', outline: false }); B.add('chest', CH({ y0: T * 0.385, y1: T * 0.4, a0: -1.25, a1: 1.25, off: 0.004, na: 12, ny: 1 }), shadeOf(main, 0.12), CF); for (const k of [-1, 1]) B.add('chest', CH({ y0: T * 0.39, y1: T * 0.56, a0: k * 0.92 - 0.1, a1: k * 0.92 + 0.1, off: 0.005, na: 2, ny: 4 }), main, { ot: 0.5 }); B.add('spine', SP({ y0: -0.025, y1: -0.012, a0: -PI, a1: PI, off: 0.004, na: 22, ny: 1 }), shadeOf(main, 0.14), CF); }
    if (o.type === 'leather' && !plate) { // jerkin: laced front, stitched yoke, shoulder caps, a strap with a buckle
      const lt = lightOf(main, 0.12), dk = shadeOf(main, 0.2);
      for (const k of [-1, 1]) { B.add('chest', CH({ y0: -0.01, y1: T * 0.5, a0: k > 0 ? 0.05 : -0.24, a1: k > 0 ? 0.24 : -0.05, off: 0.008, th: 0.009, na: 3 }), lt, { m: 'leather', ot: 0.5 }); B.add('spine', SP({ y0: -0.02, y1: T * 0.47, a0: k > 0 ? 0.05 : -0.24, a1: k > 0 ? 0.24 : -0.05, off: 0.008, th: 0.009, na: 3, ny: 4 }), lt, { m: 'leather', ot: 0.5 }); B.add('chest', CH({ y0: T * 0.34, y1: T * 0.36, a0: k > 0 ? 0.24 : -1.5, a1: k > 0 ? 1.5 : -0.24, off: 0.005, na: 8, ny: 1 }), lightOf(main, 0.26), LF); B.add('spine', SP({ y0: -0.02, y1: T * 0.5, a0: k * 0.95 - 0.02, a1: k * 0.95 + 0.02, off: 0.004, na: 1, ny: 4 }), dk, LF); }
      B.add('chest', CH({ y0: -0.01, y1: T * 0.48, a0: -0.06, a1: 0.06, off: 0.003, na: 1 }), shadeOf(main, 0.34), { m: 'leather', outline: false }); B.add('spine', SP({ y0: -0.02, y1: T * 0.47, a0: -0.06, a1: 0.06, off: 0.003, na: 1, ny: 4 }), shadeOf(main, 0.34), { m: 'leather', outline: false });
      const cord = '#d8c49a'; for (let i = 0; i < 4; i++) { const y = T * (0.08 + i * 0.1), z = cp(0, y, 0.011)[2]; for (const k of [-1, 1]) B.add('chest', at(new THREE.BoxGeometry(0.034, 0.0036, 0.0036), 0, y, z, 0, 0, k * 0.55), cord, CF); } for (let i = 0; i < 4; i++) { const y = T * (0.04 + i * 0.11), z = spt(0, y, 0.011)[2]; for (const k of [-1, 1]) B.add('spine', at(new THREE.BoxGeometry(0.034, 0.0036, 0.0036), 0, y, z, 0, 0, k * 0.55), cord, CF); }
      if (!backStrap) baldric(o.strap || '#3a2a20', 0.03, 1); // (a back scabbard has its own baldric)
      for (let i = 0; i < 7; i++) { const a = -2.6 + i * 0.87; if (Math.abs(a) < 0.3) continue; B.add('hips', shell({ R: (y) => HR(Math.max(-0.02, y)) + (0.05 - y) * 0.16, zs: 0.76, y0: (u) => -0.055 - 0.018 * Math.sin(u * PI), y1: 0.045, a0: a - 0.37, a1: a + 0.37, off: 0.008 + (i % 2) * 0.004, th: 0.008, na: 5, ny: 3, back: true }), i % 2 ? main : shadeOf(main, 0.07), { m: 'leather', ot: 0.55 }); } // skirt of leather flaps
    }
    if (o.type === 'apron') {
      const hem = shadeOf(sub, 0.14), a = 0.86;
      B.add('chest', CH({ y0: -0.02, y1: (u) => T * (0.42 - 0.03 * Math.cos((u - 0.5) * 5)), a0: (v) => -a + 0.12 * v, a1: (v) => a - 0.12 * v, off: 0.009, th: 0.008, na: 9 }), sub, { ot: 0.6 }); B.add('spine', SP({ y0: -0.03, y1: T * 0.47, a0: -a, a1: a, off: 0.011, th: 0.008, na: 9, ny: 4 }), sub, { ot: 0.6 });
      B.add('chest', CH({ y0: T * 0.375, y1: T * 0.392, a0: -a + 0.14, a1: a - 0.14, off: 0.0115, na: 8, ny: 1 }), hem, CF);
      for (const k of [-1, 1]) { B.add('chest', tube([cp(k * 0.62, T * 0.41, 0.01), cp(k * 0.72, T * 0.5, 0.012), cp(k * 1.0, T * 0.57, 0.012), cp(k * 2.4, T * 0.56, 0.012)], () => 0.0078, 5, { n: 8, flat: 0.5 }), shadeOf(sub, 0.2), { ot: 0.4 }); B.add('chest', at(stud(0.0065), ...cp(k * 0.62, T * 0.385, 0.0135)), trim, MF); }
      if (o.skirt) { const sL = (o.skirtLen || 0.26) - 0.045, AP = (q) => shell({ zs: skZ, na: 14, R: (y) => skP(y) + 0.008 + 0.036 * Math.min(1, Math.max(0, -y / sL * 1.3)), ...q }); B.add('skirt', AP({ y0: (u) => -sL - 0.012 * Math.sin(u * PI), y1: 0.02, a0: -0.62, a1: 0.62, off: 0.012, th: 0.007, ny: 6, back: true }), sub, { ot: 0.6, ...skirtW }); B.add('skirt', AP({ y0: -sL + 0.012, y1: -sL + 0.024, a0: -0.6, a1: 0.6, off: 0.0145, ny: 1 }), hem, { ...CF, ...skirtW }); }
      else {
      B.add('hips', shell({ R: (y) => (y > -0.02 ? HR(y) : HR(-0.02)) + Math.max(0, -y) * 0.14, zs: 0.76, y0: (u) => -0.25 - 0.012 * Math.sin(u * PI), y1: 0.085, a0: -a - 0.1, a1: a + 0.1, off: 0.016, th: 0.009, na: 11, ny: 6, back: true }), sub, { ot: 0.6 }); B.add('hips', shell({ R: (y) => HR(-0.02) + Math.max(0, -y) * 0.14, zs: 0.76, y0: -0.236, y1: -0.222, a0: -a - 0.06, a1: a + 0.06, off: 0.0185, na: 10, ny: 1 }), hem, CF);
      }
      B.add('hips', shell({ R: HR, zs: 0.76, y0: 0.05, y1: 0.076, a0: -PI, a1: PI, off: 0.02, th: 0.008, na: 22, ny: 1 }), hem, { ot: 0.4 }); // tie
      if (!o.skirt) { B.add('hips', shell({ R: (y) => HR(-0.02) + Math.max(0, -y) * 0.14, zs: 0.76, y0: (u) => -0.12 - 0.012 * Math.sin(u * PI), y1: -0.03, a0: -0.42, a1: 0.42, off: 0.021, th: 0.006, na: 6, ny: 2 }), shadeOf(sub, 0.06), { ot: 0.45 }); B.add('hips', shell({ R: (y) => HR(-0.02) + Math.max(0, -y) * 0.14, zs: 0.76, y0: -0.044, y1: -0.032, a0: -0.42, a1: 0.42, off: 0.0235, na: 6, ny: 1 }), hem, CF); } // pocket
      for (const k of [-1, 1]) B.add('hips', at(ellipsoid(0.03, 0.014, 0.01, 8, 6), k * 0.026, 0.066, -wp0 * 0.9 - 0.012, 0, 0, k * 0.35), hem, { ot: 0.4 });
    }
    if (plate) { // cuirass: a ridged breastplate and a backplate, lames over the stomach, shoulder straps and tassets
      const pc = (eq.body && eq.body.plate) || o.armorPlate || lightOf(main, 0.08), pd = dim(pc, 0.18), pl = lightOf(pc, 0.16), tr = o.type === 'armor' ? trim : bodyT >= 3 ? '#e8c462' : bodyT >= 1 ? pl : dim(pc, 0.3), tier = o.type === 'armor' ? 2 : bodyT;
      const ridge = (a) => 0.012 * Math.exp(-(a * a) / 0.045), side = (v) => 1.62 - 0.62 * Math.pow(Math.max(0, v - 0.35) / 0.65, 1.4), neck = (u) => T * (0.5 - 0.085 * Math.exp(-Math.pow((u - 0.5) / 0.2, 2)));
      B.add('chest', CH({ y0: T * -0.02, y1: neck, a0: (v) => -side(v), a1: side, off: 0.015, th: 0.014, na: 18, ny: 9, bump: (a, v) => ridge(a) * (0.4 + 0.6 * Math.sin(PI * Math.min(1, v + 0.15))) }), pc, M);
      B.add('chest', CH({ y0: T * -0.02, y1: T * 0.52, a0: (v) => PI - side(v), a1: (v) => PI + side(v), off: 0.014, th: 0.013, na: 14, ny: 7, bump: (a) => 0.006 * Math.exp(-Math.pow((a - PI) / 0.18, 2)) }), pc, M);
      B.add('chest', CH({ y0: (u) => neck(u) - 0.014, y1: (u) => neck(u) + 0.002, a0: -1.0, a1: 1.0, off: 0.0205, th: 0.009, na: 14, ny: 1, bump: (a) => ridge(a) * 0.5 }), tr, { ...M, ot: 0.4 }); // rolled neckline
      for (const k of [-1, 1]) B.add('chest', CH({ y0: T * -0.015, y1: T * 0.49, a0: (v) => (k > 0 ? side(v) - 0.09 : -side(v)), a1: (v) => (k > 0 ? side(v) : -side(v) + 0.09), off: 0.0205, th: 0.008, na: 1, ny: 8 }), tr, MF);
      B.add('chest', CH({ y0: T * 0.015, y1: T * 0.04, a0: -1.5, a1: 1.5, off: 0.0195, na: 14, ny: 1, bump: (a) => ridge(a) * 0.7 }), tr, MF);
      for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.5; B.add('chest', at(stud(0.0048), ...cp(a, T * 0.028, 0.023 + ridge(a) * 0.6)), pl, MF); }
      for (let i = 0; i < 3; i++) B.add('spine', SP({ y0: (u) => T * (0.32 - i * 0.135) - 0.012 * Math.exp(-Math.pow((u - 0.5) / 0.18, 2)), y1: T * (0.485 - i * 0.135), a0: -1.5, a1: 1.5, off: 0.013 - i * 0.0022, th: 0.01, na: 14, ny: 2, bump: (a, v) => ridge(a) * 0.7 + 0.003 * (1 - v) }), i % 2 ? pd : pc, { ...M, ot: 0.45 }); // plackart
      B.add('spine', SP({ y0: 0, y1: T * 0.48, a0: PI - 1.5, a1: PI + 1.5, off: 0.009, th: 0.009, na: 12, ny: 4 }), pd, { ...M, ot: 0.45 });
      for (const k of [-1, 1]) { // shoulder straps and side buckles
        B.add('chest', tube([cp(k * 0.86, T * 0.47, 0.02), cp(k * 0.95, T * 0.555, 0.02), cp(k * 1.5, T * 0.585, 0.022), cp(k * 2.3, T * 0.545, 0.02)], () => 0.013, 5, { n: 9, flat: 0.45 }), '#4a3226', { m: 'leather', ot: 0.5 }); B.add('chest', at(torus(0.0135, 0.003, 4, 4), 0, 0, 0, 0, 0, PI / 4).translate(...cp(k * 0.86, T * 0.475, 0.03)), pl, MF);
        for (const y of [T * 0.1, T * 0.2]) B.add('chest', CH({ y0: y - 0.007, y1: y + 0.007, a0: k > 0 ? 1.5 : -1.85, a1: k > 0 ? 1.85 : -1.5, off: 0.017, na: 3, ny: 1 }), '#4a3226', LF);
      }
      if (tier >= 1 || o.type === 'armor') { B.add('chest', collar(pc, 0.045, 0.001, 0.009, { zs: 1 }), pd, { ...M, ot: 0.5 }); B.add('chest', at(torus(nk * 1.32 + 0.021, 0.0042, 5, 24), 0, T * 0.52 + 0.044, 0, H), tr, MF); } // gorget
      if (tier >= 2) { const p = cp(0, T * 0.31, 0.03); B.add('chest', at(torus(0.022, 0.0045, 5, 18), p[0], p[1], p[2] - 0.001), tr, { ...M, ot: 0.4 }); B.add('chest', at(new THREE.OctahedronGeometry(0.016, 1), p[0], p[1], p[2], 0, 0, 0, 1, 1.15, 0.7), (eq.body && eq.body.gem) || o.gem || trim, { glow: 0.55, outline: false, m: 'crystal' }); } // crest
      if (tier >= 3) for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const y = T * (0.33 - i * 0.05), a1 = 0.95 - i * 0.16; B.add('chest', CH({ y0: (u) => y - 0.0035 + (k > 0 ? u : 1 - u) * T * 0.09, y1: (u) => y + 0.0045 + (k > 0 ? u : 1 - u) * T * 0.09 - Math.abs(u - (k > 0 ? 0 : 1)) * 0.006, a0: k > 0 ? 0.26 : -a1, a1: k > 0 ? a1 : -0.26, off: 0.0195, na: 6, ny: 1 }), tr, MF); } // engraved wings
      const nT = tier >= 3 ? 3 : 2; for (let r = 0; r < nT; r++) for (const a of [-0.62, 0.62, -1.62, 1.62, PI]) { const w2 = a === PI ? 0.62 : 0.5; if (r && a === PI) continue; B.add('hips', shell({ R: (y) => HR(Math.max(-0.02, y)) + Math.max(0, 0.04 - y) * 0.2, zs: 0.78, y0: (u) => -0.012 - r * 0.036 - 0.008 * Math.sin(u * PI), y1: 0.036 - r * 0.036, a0: a - w2, a1: a + w2, off: 0.013 + (nT - r) * 0.0028, th: 0.009, na: 6, ny: 2, back: true }), r % 2 ? pd : pc, { ...M, ot: 0.45 }); if (r === nT - 1) for (const k of [-0.7, 0.7]) { const an = a + k * w2, y = -0.004 - r * 0.036, R0 = HR(Math.max(-0.02, y)) + Math.max(0, 0.04 - y) * 0.2; B.add('hips', at(stud(0.0046), Math.sin(an) * (R0 + 0.018), y, Math.cos(an) * (R0 * 0.78 + 0.018)), tr, MF); } }
    }
    if (o.tabard) { const tc = o.tabard, tt = trim; B.add('chest', CH({ y0: -0.03, y1: T * 0.43, a0: -0.62, a1: 0.62, off: 0.031, th: 0.006, na: 14, ny: 8 }), tc, { ot: 0.55 }); B.add('spine', SP({ y0: -0.02, y1: T * 0.5, a0: -0.64, a1: 0.64, off: 0.03, th: 0.006, na: 14, ny: 4 }), tc, { ot: 0.55 });
      const TR2 = (y) => HR(Math.max(-0.02, y)) + Math.max(0, 0.04 - y) * 0.1; B.add('hips', shell({ R: TR2, zs: 0.78, y0: (u) => -0.24 - 0.03 * (1 - Math.abs(u - 0.5) * 2), y1: 0.08, a0: -0.64, a1: 0.64, off: 0.03, th: 0.006, na: 18, ny: 6, back: true, bump: (a, v) => 0.006 * Math.sin(a * 14) * (1 - v) }), tc, { ot: 0.55 }); for (const k of [-1, 1]) { B.add('hips', shell({ R: TR2, zs: 0.78, y0: -0.24, y1: 0.08, a0: k * 0.595 - 0.035, a1: k * 0.595 + 0.035, off: 0.034, na: 2, ny: 6, bump: (a, v) => 0.006 * Math.sin(a * 14) * (1 - v) }), tt, CF); B.add('chest', CH({ y0: -0.03, y1: T * 0.43, a0: k * 0.575 - 0.035, a1: k * 0.575 + 0.035, off: 0.0345, na: 2, ny: 8 }), tt, CF); }
      const p = cp(0, T * 0.22, 0.036); for (let i = 0; i < 8; i++) { const a = i * PI / 4; B.add('chest', at(new THREE.BoxGeometry(0.006, i % 2 ? 0.02 : 0.034, 0.004), p[0] + Math.sin(a) * 0.02, p[1] + Math.cos(a) * 0.02, p[2], 0, 0, -a), tt, MF); } B.add('chest', at(torus(0.012, 0.003, 4, 14), ...p), lightOf(tt, 0.15), MF); }
    if (o.scarf) { // a scarf wound twice, its end hanging down the back
      B.add('chest', at(torus(0.073, 0.027, 8, 20), 0, T * 0.52, 0.006, H - 0.22, 0, 0), o.scarf); B.add('chest', at(torus(0.066, 0.022, 7, 18), 0, T * 0.52 + 0.026, 0.0, H + 0.12, 0.1, 0), lightOf(o.scarf, 0.07), { ot: 0.7 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; B.add('chest', at(torus(0.026, 0.0028, 3, 10, PI), Math.sin(a) * 0.073, T * 0.52 + 0.004, Math.cos(a) * 0.073 + 0.006, 0, a + H, 0.5), shadeOf(o.scarf, 0.14), CF); }
      for (const [x, l, r] of [[-0.03, 0.17, 0.12], [0.012, 0.13, -0.1]]) B.add('chest', at(warp(rbox(0.044, l, 0.012, 0.005), (a, y, z) => [a * (1 + (0.5 - y / l) * 0.35), y, z]), x, T * 0.5 - l / 2, -RC(T * 0.4) * chestZ - 0.026, 0.1, 0, r), o.scarf, { ot: 0.6 });
    }
    if (o.spikes) for (let i = -1; i <= 1; i++) B.add('chest', spike(V(i * 0.08, T * 0.5, -0.05), V(i * 0.11, T * 0.68, -0.1), 0.025), o.spikes, { m: 'bone' });
    if (robe) { // a stole with embroidered hems over the front, a mantle round the shoulders
      const nm = (u) => T * (0.3 - 0.05 * Math.cos(u * PI * 12) * 0.35); B.add('chest', CH({ y0: nm, y1: T * 0.56, a0: -PI, a1: PI, off: 0.011, th: 0.008, na: 36, ny: 4 }), lightOf(main, 0.1)); B.add('chest', CH({ y0: (u) => nm(u) + 0.004, y1: (u) => nm(u) + 0.014, a0: -PI, a1: PI, off: 0.0135, na: 36, ny: 1 }), trim, { ...CF, m: 'metal' });
      B.add('chest', at(torus(nk * 1.6, 0.012, 6, 22), 0, T * 0.56, 0, H), trim, { ...M, ot: 0.5 }); B.add('chest', at(new THREE.OctahedronGeometry(0.017, 1), 0, T * 0.42, RC(T * 0.42) * chestZ + 0.022), '#7fb6ff', { glow: 0.6, m: 'crystal', outline: false }); B.add('chest', at(torus(0.021, 0.004, 5, 16), 0, T * 0.42, RC(T * 0.42) * chestZ + 0.018), trim, MF);
      B.add('spine', SP({ y0: -0.02, y1: T * 0.5, a0: -0.24, a1: 0.24, off: 0.008, na: 4, ny: 4 }), o.sub && o.sub !== '#1f2440' ? o.sub : lightOf(main, 0.12), { ot: 0.5 }); for (const k of [-1, 1]) B.add('spine', SP({ y0: -0.02, y1: T * 0.5, a0: k * 0.22 - 0.03, a1: k * 0.22 + 0.03, off: 0.0105, na: 1, ny: 4 }), trim, { ...CF, m: 'metal' });
      B.add('hips', at(lathe([[wp0 * 1.14, -0.018], [wp0 * 1.22, -0.014], [wp0 * 1.2, 0.02], [wp0 * 1.1, 0.024]], 22), 0, 0.07, 0, 0, 0, 0, 1, 1, 0.78), trim, { ...M, ot: 0.6 });
    }
  }
  // ---------------- neck & head
  if (!rock) { if (bones) { for (let i = 0; i < 3; i++) B.add('neck', at(cyl(0.019, 0.015, neckLen * 0.4, 8), 0, neckLen * (0.1 + i * 0.36), -0.01), i % 2 ? shadeOf(sp.boneColor || '#e9e2cc', 0.1) : sp.boneColor || '#e9e2cc', { m: 'bone', ot: 0.6 }); } else { const n0 = b.neck || 0.05, nl = neckLen + 0.024, g = lathe([[n0 * 1.2, -0.03], [n0 * 1.12, -0.005], [n0 * 1.0, nl * 0.2], [n0 * 0.92, nl * 0.5], [n0 * 0.9, nl * 0.78], [n0 * 0.98, nl]], 18), p = g.attributes.position; g.setAttribute('tip', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => smoothstep(nl * 0.25, nl * 0.5, p.getY(i))), 1)); B.add('neck', g, skin, { m: 'skin', noAo: true, ot: 0.8, tip: mixHex(skin, '#d5706e', 0.34) }); /* the head throws its shadow on the neck */ } }
  buildHead(B, sp, hc, hr, hs);
  // ---------------- arms
  const ar = b.armR, armT = (eq.arms && eq.arms.tier) || 0;
  for (const s of ['R', 'L']) {
    const sd = s === 'R' ? -1 : 1, inn = -sd;
    if (bones) {
      const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.12), O = { m: 'bone' }, bone = (len, r) => limbP(len, [[0, r * 1.5], [0.1, r * 1.1], [0.3, r * 0.75], [0.7, r * 0.7], [0.9, r * 1.0], [1, r * 1.3]], 8);
      B.add('arm' + s, bone(b.armU, ar * 0.52), bc, O); B.add('fore' + s, bone(b.armF, ar * 0.42), bc, O); B.add('fore' + s, at(limbP(b.armF * 0.94, [[0, ar * 0.42], [0.5, ar * 0.26], [1, ar * 0.32]], 6), sd * ar * 0.5, 0, -ar * 0.1), dk, { ...O, ot: 0.6 });
      B.add('hand' + s, at(rbox(0.03, 0.034, 0.044, 0.01), 0, -0.022, 0), bc, O); fingers(B, 'hand' + s, inn, bc, { m: 'bone', r: 0.0062, ot: 0.5 });
      if (o.armor && s === 'R') { B.add('armR', at(cut(sphere(ar * 2.2, 14, 10), (x, y) => y < -0.01), 0, 0.0, 0, 0, 0, 0.2, 1, 0.8, 1), o.armor, M); B.add('armR', at(torus(ar * 2.15, 0.007, 5, 18), 0, -0.006, 0, H, 0.2, 0), dim(o.armor, 0.25), { ...M, ot: 0.5 }); }
      continue;
    }
    if (rock) {
      const c = sp.rock || '#8d8a86', O = { m: 'rock' };
      B.add('arm' + s, at(boulder(ar * 1.15, 51), 0, -b.armU * 0.45, 0, 0, 0, 0, 1, 1.6, 1), c, O); B.add('arm' + s, at(boulder(ar * 0.95, 52), sd * ar * 0.25, -ar * 0.05, 0), shadeOf(c, 0.05), O); B.add('fore' + s, at(boulder(ar * 1.2, 53), 0, -b.armF * 0.45, 0, 0.3, 0, 0, 1, 1.5, 1), shadeOf(c, 0.05), O); B.add('fore' + s, at(boulder(ar * 0.6, 54), sd * ar * 0.75, -b.armF * 0.2, ar * 0.3), lightOf(c, 0.04), O);
      B.add('hand' + s, at(boulder(ar * 1.35, 55), 0, -ar * 0.75, 0, 0.5, 0.2, 0), shadeOf(c, 0.12), O); for (let i = 0; i < 3; i++) B.add('hand' + s, at(boulder(ar * 0.52, 56 + i), inn * ar * 0.55, -ar * 1.55, (i - 1) * ar * 0.85), shadeOf(c, 0.05), { ...O, ot: 0.8 }); B.add('hand' + s, at(boulder(ar * 0.5, 60), inn * ar * 0.9, -ar * 0.7, ar * 0.95), c, { ...O, ot: 0.8 });
      if (sp.eyeGlow) { B.add('fore' + s, at(new THREE.OctahedronGeometry(ar * 0.35, 0), 0, -b.armF * 0.45, ar * 1.05), sp.eyeGlow, { glow: 1 }); for (const k of [-1, 1]) B.add('fore' + s, at(new THREE.BoxGeometry(0.008, ar * 0.75, 0.01), k * ar * 0.42, -b.armF * (0.45 - k * 0.2), ar * 1.02, 0, 0, k * 0.6), sp.eyeGlow, { glow: 1, outline: false }); }
      if (sp.moss) B.add('arm' + s, at(ellipsoid(ar * 0.9, 0.035, ar * 0.8), sd * ar * 0.2, ar * 0.62, 0), sp.moss, { m: 'fur' }); continue;
    }
    const sleeveM = o.bareArms || sleeve === skin ? 'skin' : o.type === 'armor' ? 'metal' : 'cloth', cloth = sleeveM === 'cloth', lea = o.type === 'leather', SM = { m: sleeveM };
    const FR = profR([[ar * 0.58, -b.armF], [ar * 0.61, -b.armF * 0.86], [ar * 0.76, -b.armF * 0.55], [ar * 0.88, -b.armF * 0.24], [ar * 0.8, 0]]);
    const A = armShape(ar, b.armU, b.armF, sd, s, sp.female), AW = { weigh: A.weigh };
    B.add('arm' + s, A.skin(), sleeve, { ...SM, ...AW, otf: A.seam }); B.add('fore' + s, ellipsoid(ar * 0.72, ar * 0.72, ar * 0.74, 12, 9), sleeve, { ...SM, outline: false, noAo: true }); // (fills the elbow when it is bent)
    const bracer = (eq.arms && eq.arms.bracer) || o.bracer, plateArm = !!(eq.arms && eq.arms.bracer) || o.type === 'armor';
    if (o.cuff && !plateArm) { // a wide cuff turned back over the forearm, pointed on the outside; a fitted glove below it
      const w0 = -b.armF * 0.7, w1 = -b.armF * 0.4, CR = (y) => FR(y) + 0.006 + 0.014 * Math.max(0, (y - w0) / (w1 - w0)), out = (u) => Math.exp(-Math.pow((u - 0.5) / 0.15, 2)), Q = (q, c, op) => B.add('fore' + s, shell({ R: CR, a0: sd * H - PI, a1: sd * H + PI, na: 22, ...q }), c, op);
      B.add('fore' + s, shell({ R: FR, y0: -b.armF * 0.985, y1: w0 + 0.02, a0: -PI, a1: PI, off: 0.004, na: 16, ny: 3 }), o.glove || shadeOf(sleeve, 0.2), { m: 'leather', ot: 0.5 });
      Q({ y0: w0, y1: (u) => w1 + 0.026 * out(u), off: 0.003, th: 0.008, ny: 3, back: true }, o.cuff, { ot: 0.6 }); for (const [a, c2] of [[0.0, 0.0055], [0.012, 0.004]]) Q({ y0: (u) => w1 + 0.026 * out(u) - a - c2, y1: (u) => w1 + 0.026 * out(u) - a + 0.001, off: 0.0052, th: a ? 0.004 : 0.012, ny: 1, back: !a }, trim, { ...CF, m: 'metal' });
      for (let i = 0; i < 2; i++) { const y = lerp(w0, w1, 0.25 + i * 0.36); B.add('fore' + s, at(stud(0.0052), sd * (CR(y) + 0.007), y, 0), trim, MF); }
    } else if (bracer) {
      const bt = plateArm ? { ...M } : { m: 'leather' }, bl = lightOf(bracer, 0.16), bd = plateArm ? dim(bracer, 0.25) : shadeOf(bracer, 0.2), BRr = (y) => FR(y) * 1.02 + 0.002 + Math.max(0, y + b.armF * 0.5) * (plateArm ? 0.06 : 0.03);
      B.add('fore' + s, shell({ R: BRr, y0: (u) => -b.armF * 0.88 + 0.006 * Math.cos(u * PI * 2), y1: (u) => -b.armF * 0.3 + 0.012 * Math.cos(u * PI * 2 + (sd > 0 ? 0 : PI)), a0: -PI, a1: PI, off: plateArm ? 0.005 : 0.004, th: 0.01, na: 18, ny: 4, bump: plateArm ? (a) => 0.006 * Math.exp(-Math.pow((a - sd * H) / 0.22, 2)) : undefined }), bracer, bt);
      for (const y of [-b.armF * 0.86, -b.armF * 0.345]) B.add('fore' + s, at(torus(BRr(y) + 0.0065, 0.0036, 4, 20), 0, y, 0, H), plateArm ? (armT >= 3 ? '#e8c462' : bl) : bd, plateArm ? MF : LF);
      if (plateArm) { for (const y of [-b.armF * 0.45, -b.armF * 0.74]) for (const k of [-1, 1]) B.add('fore' + s, at(stud(0.0045), k * 0.45 * (BRr(y) + 0.008), y, 0.89 * (BRr(y) + 0.008)), bl, MF);
        // elbow cop with a fan
        B.add('fore' + s, at(warp(ellipsoid(ar * 0.98, ar * 0.95, ar * 0.95, 12, 9), (x, y, z) => [x, y, z - (z < 0 ? 0.012 * Math.exp(-(x * x) / 0.0004) : 0)]), 0, 0.002, -ar * 0.18), lightOf(bracer, 0.1), M); if (armT >= 1 || o.type === 'armor') B.add('fore' + s, at(slab([[0, 0.028], [0.03, 0.022], [0.04, 0], [0.03, -0.022], [0, -0.028]], 0.005, 0.002), 0, 0, 0, 0, sd > 0 ? 0.5 : PI - 0.5, 0).translate(sd * ar * 0.72, 0, -0.008), bracer, { ...M, ot: 0.45 }); }
      else for (let i = 0; i < 2; i++) { const y = -b.armF * (0.48 + i * 0.22); B.add('fore' + s, at(torus(BRr(y) + 0.006, 0.0042, 4, 18), 0, y, 0, H), bd, LF); B.add('fore' + s, buckle(sd * 1.0, y, BRr(y) + 0.008, 0.008), trim, MF); }
    } else if (!o.bareArms) { // a turned-back cuff with a trimmed edge and two buttons
      const cR = (y) => ar * 0.74 + (-y - b.armF * 0.62) * 0.1; B.add('fore' + s, shell({ R: cR, y0: -b.armF * 0.93, y1: -b.armF * 0.68, a0: -PI, a1: PI, off: 0.004, th: 0.012, na: 18, ny: 2, back: true }), shadeOf(sleeve, 0.12), { m: sleeveM === 'skin' ? 'leather' : sleeveM, ot: 0.7 }); B.add('fore' + s, at(torus(cR(-b.armF * 0.69) + 0.0045, 0.0034, 4, 20), 0, -b.armF * 0.69, 0, H), trim, { ...CF, m: 'metal' });
      for (const y of [0.76, 0.85]) B.add('fore' + s, at(stud(0.0048), sd * (cR(-b.armF * y) + 0.006), -b.armF * y, 0.0), trim, MF);
    }
    const pd = (eq.arms && eq.arms.pauldron) || (o.pauldron && (s === 'R' || o.bothPauldrons) ? o.pauldron : null) || (o.type === 'armor' ? lightOf(main, 0.05) : null);
    if (pd) { // pauldron: a domed cap over two lames, a rolled rim; better makes add a crest, gold edges and a stone
      const r = ar * 1.72, tr = armT >= 3 ? '#e8c462' : lightOf(pd, 0.18), dk = dim(pd, 0.2), PR = (k) => (y) => r * k * Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, y) / (r * 0.95), 2)));
      B.add('arm' + s, at(warp(cut(sphere(r, 18, 12), (x, y) => y < -r * 0.12), (x, y, z) => [x * (x * sd > 0 ? 1.08 : 0.9), y * 0.8, z]), 0, 0.012, 0), pd, M);
      for (let i = 0; i < 2; i++) B.add('arm' + s, shell({ R: r * (1.0 - i * 0.045), y0: (u) => -r * (0.52 + i * 0.36) - 0.01 * Math.sin(u * PI), y1: -r * (0.12 + i * 0.34), a0: sd > 0 ? -0.35 : -PI - 0.0 + 0.35 - 0.35, a1: sd > 0 ? PI + 0.35 : 0.35, off: 0.004 - i * 0.004, th: 0.009, na: 14, ny: 2, back: true, bump: (a, v) => 0.004 * (1 - v) }), i ? pd : dk, { ...M, ot: 0.5 });
      B.add('arm' + s, at(torus(r * 1.0, 0.0065, 5, 24), sd * r * 0.06, -r * 0.09 + 0.012, 0, H, 0, 0), tr, { ...M, ot: 0.45 });
      B.add('arm' + s, shell({ R: r * 0.955, y0: (u) => -r * 0.88 - 0.01 * Math.sin(u * PI), y1: (u) => -r * 0.88 + 0.009 - 0.01 * Math.sin(u * PI), a0: sd > 0 ? -0.3 : -PI - 0.3, a1: sd > 0 ? PI + 0.3 : 0.3, off: 0.0065, na: 14, ny: 1 }), tr, MF);
      for (let i = 0; i < 5; i++) { const a = sd * (0.15 + i * 0.71); B.add('arm' + s, at(stud(0.005), Math.sin(a) * r * 1.02 + sd * r * 0.04, r * 0.06 + 0.012, Math.cos(a) * r * 0.99), tr, MF); }
      B.add('arm' + s, at(torus(r * 0.86, 0.0055, 4, 20, PI), sd * r * 0.04, 0.012, 0, 0, H, 0, 1, 0.86, 1), tr, { ...MF }); void PR; // ridge over the top
      if (armT >= 2) { B.add('arm' + s, slab([[-0.012, 0], [0.03, 0], [0.055, 0.03], [0.05, 0.075], [0.03, 0.05], [0.0, 0.035]].map(([x, y]) => [x * inn, y]), 0.05, 0.004).translate(inn * r * 0.45, r * 0.52, 0), pd, { ...M, ot: 0.55 }); } // guard standing up beside the neck
      if (armT >= 3) { B.add('arm' + s, at(new THREE.OctahedronGeometry(0.016, 1), sd * r * 1.06, r * 0.28, 0, 0, 0, 0, 0.7, 1.2, 1), (eq.arms && eq.arms.gem) || '#d59bff', { glow: 0.6, m: 'crystal', outline: false }); B.add('arm' + s, at(torus(0.019, 0.0036, 4, 16), sd * r * 1.05, r * 0.28, 0, 0, H, 0), tr, MF); }
      if (armT >= 4) for (let i = 0; i < 2; i++) B.add('arm' + s, spike(V(sd * r * 0.75, r * (0.45 - i * 0.3), (i ? 0.02 : -0.015)), V(sd * r * (1.75 - i * 0.2), r * (0.95 - i * 0.45), (i ? 0.03 : -0.03)), 0.015, 6, 0.5), tr, { ...M, ot: 0.5 });
    } else if (o.type === 'coat' && !o.bareArms) { // a band round each sleeve; on the shield arm a guard of three plates over a pointed cloth
      const lum = new THREE.Color(main).getHSL({}).l, bor = o.border || (lum > 0.72 ? mixHex(shadeOf(main, 0.4), '#4a5a86', 0.6) : mixHex(sub, main, 0.08)), U = b.armU, W2 = (q, c, op) => B.add('arm' + s, A.wrap(q), c, { ...AW, ...op });
      W2({ t0: U * 0.6, t1: U * 0.7, p0: -PI, p1: PI, off: 0.0035, nu: 18, nv: 1 }, bor, { ot: 0.4 }); W2({ t0: U * 0.575, t1: U * 0.592, p0: -PI, p1: PI, off: 0.0035, nu: 18, nv: 1 }, trim, { ...CF, m: 'metal' });
      if (s === 'L' && o.guard) { const gc = o.guard, pt = (u) => 1 - Math.abs(u - 0.5) * 2;
        W2({ t0: ar * 0.3, t1: (u) => ar * (1.15 + 1.15 * pt(u)), p0: -1.25, p1: 1.25, off: 0.0075, th: 0.006, nv: 5 }, bor, { ot: 0.5 }); W2({ t0: (u) => ar * (1.0 + 1.15 * pt(u)), t1: (u) => ar * (1.1 + 1.15 * pt(u)), p0: -1.25, p1: 1.25, off: 0.009, nv: 1 }, trim, { ...CF, m: 'metal' });
        for (let i = 2; i >= 0; i--) { const q = { t0: ar * (-0.95 + i * 0.52), t1: (u) => ar * (-0.12 + i * 0.52 + 0.16 * pt(u)), p0: -1.32 + i * 0.05, p1: 1.32 - i * 0.05, off: 0.019 - i * 0.0032, th: 0.008, nv: 3 }; W2({ ...q, bump: (u) => 0.004 * Math.exp(-Math.pow((u - 0.5) / 0.1, 2)) }, i % 2 ? shadeOf(gc, 0.1) : gc, { m: o.guardM || 'leather', ot: 0.5 }); W2({ ...q, t0: (u) => q.t1(u) - ar * 0.12, off: q.off + 0.0018, nv: 1, bump: (u) => 0.004 * Math.exp(-Math.pow((u - 0.5) / 0.1, 2)) }, trim, { ...MF }); for (const pp of [-0.95, 0.95]) B.add('arm' + s, at(stud(0.0046), ...A.S(ar * (-0.4 + i * 0.52), pp, q.off + 0.001)), trim, { ...MF, ...AW }); } }
    } else if (lea) { const hem = (u) => ar * (0.95 + 0.3 * Math.sin(u * PI)), c = shadeOf(main, 0.1); B.add('arm' + s, A.wrap({ t0: ar * -0.8, t1: hem, p0: -1.5, p1: 1.5, off: 0.008, th: 0.009, nv: 6 }), c, { m: 'leather', ot: 0.6, ...AW }); B.add('arm' + s, A.wrap({ t0: (u) => hem(u) - ar * 0.2, t1: (u) => hem(u) - ar * 0.12, p0: -1.4, p1: 1.4, off: 0.0095, nv: 1 }), lightOf(main, 0.3), { ...LF, ...AW }); }
    else if (o.type === 'uniform') { B.add('arm' + s, A.wrap({ t0: ar * -1.1, t1: ar * 0.42, p0: -0.42, p1: 0.42, off: 0.007, th: 0.007, nu: 4, nv: 5 }), trim, { ...M, ot: 0.45, ...AW }); for (let i = 0; i < 5; i++) { const p = A.S(ar * 0.42, (i - 2) * 0.2, 0.004); B.add('arm' + s, at(cyl(0.0032, 0.0036, 0.022, 5), p[0], p[1] - 0.008, p[2]), lightOf(trim, 0.1), CF); } }
    const gl = (eq.hands && eq.hands.color) || o.glove, handT = (eq.hands && eq.hands.tier) || 0;
    // fist: back of the hand, four fingers curled into the palm, and a thumb wrapped over the front
    const hc2 = gl || glove, plateHand = !!(eq.hands && eq.hands.cuff) || o.type === 'armor', hm = hc2 === skin ? 'skin' : plateHand ? 'metal' : 'leather', HM = { m: hm };
    const fist = rbox(0.044, 0.058, 0.06, 0.02, 2); warp(fist, (x, y, z) => [x * (y > 0 ? 1 - 0.25 * (y / 0.03) : 1), y, z * (y > 0 ? 1 - 0.18 * (y / 0.03) : 1)]);
    B.add('hand' + s, at(fist, -inn * 0.002, -0.033, 0.004), hc2, HM);
    fingers(B, 'hand' + s, inn, hm === 'metal' ? dim(hc2, 0.12) : shadeOf(hc2, 0.03), { ...HM, r: 0.0092, ot: 0.4 });
    B.add('hand' + s, tube([[inn * 0.006, -0.018, 0.028], [inn * 0.021, -0.034, 0.034], [inn * 0.027, -0.05, 0.022]], (t) => 0.0105 - 0.0025 * t, 7, { n: 5 }), hc2, { ...HM, ot: 0.45 });
    if (plateHand) { // gauntlet: plates over the back of the hand, knuckle studs, a flared cuff
      const cc = (eq.hands && eq.hands.cuff) || hc2, tr = handT >= 3 ? '#e8c462' : lightOf(cc, 0.18);
      for (let i = 0; i < 3; i++) B.add('hand' + s, at(chamf(0.008, 0.021, 0.056 - i * 0.002, 0.003), -inn * (0.0245 + i * 0.0012), -0.016 - i * 0.016, 0.004, 0, 0, inn * -0.06), i % 2 ? hc2 : lightOf(hc2, 0.12), { ...M, ot: 0.4 });
      for (let i = 0; i < 4; i++) B.add('hand' + s, at(stud(0.0062), -inn * 0.026, -0.058, 0.026 - i * 0.0155), tr, MF);
      B.add('hand' + s, lathe([[0.034, -0.008], [0.038, -0.004], [0.05, 0.042], [0.046, 0.043], [0.036, 0.004]], 16), cc, { ...M, ot: 0.65 }); B.add('hand' + s, at(torus(0.049, 0.0036, 5, 20), 0, 0.041, 0, H), tr, MF);
    } else if (hm === 'leather') { B.add('hand' + s, at(lathe([[0.028, -0.004], [0.033, -0.002], [0.036, 0.018], [0.031, 0.02]], 14), 0, 0, 0), lightOf(hc2, 0.1), { m: 'leather', ot: 0.5 }); for (let i = -1; i <= 1; i++) B.add('hand' + s, at(new THREE.BoxGeometry(0.0022, 0.026, 0.0026), -inn * 0.0245, -0.03, 0.004 + i * 0.014), shadeOf(hc2, 0.22), LF); }
  }
  // ---------------- skirt / robe / coat tail / cape
  if (o.skirt || robe) { // pleated: the hem runs in and out
    const L = robe ? hipY + 0.02 : (o.skirtLen || 0.26), c = robe ? main : o.skirt || main, n = robe ? 15 : 17, P = skP; const pleat = (a, k) => (robe ? 0 : 0.012 * Math.max(0, Math.cos(a)) * Math.min(1, k * 4)) + (robe ? 0.034 * k * (0.5 + 0.5 * Math.cos(a * n)) : 0.03 * k * (0.5 + 0.5 * Math.cos(a * n)) + 0.006 * k * Math.cos(a * n * 2));
    const Sk = (y0, y1, off, th, ny) => shell({ zs: skZ, R: (y) => P(y), y0, y1, a0: -PI, a1: PI, off, th, na: n * 6, ny, back: true, bump: (a, v) => { const y = y0 + (y1 - y0) * v, k = Math.min(1, Math.max(0, -y / L)); return pleat(a, k) - 0.012 * k; } });
    const SW = robe ? {} : skirtW;
    B.add('skirt', Sk(-L, robe ? 0.02 : -0.006, 0, 0.007, robe ? 8 : 6), c, { m: 'cloth', ot: 0.7, ...SW }); const tc = o.skirtTrim || (robe ? trim : null);
    if (tc) { B.add('skirt', Sk(-L + 0.002, -L + (robe ? 0.035 : 0.02), 0.004, 0.006, 1), tc, { ot: 0.4, m: robe ? 'metal' : 'cloth', ...SW }); B.add('skirt', Sk(-L + (robe ? 0.05 : 0.028), -L + (robe ? 0.058 : 0.033), 0.004, 0.004, 1), tc, { ...CF, ...SW }); }
    if (robe) { B.add('skirt', shell({ R: P, y0: -L + 0.06, y1: 0.02, a0: -0.17, a1: 0.17, off: 0.022, th: 0.006, na: 4, ny: 8 }), lightOf(main, 0.12), { ot: 0.4 }); for (const k of [-1, 1]) B.add('skirt', shell({ R: P, y0: -L + 0.06, y1: 0.02, a0: k * 0.155 - 0.02, a1: k * 0.155 + 0.02, off: 0.025, na: 1, ny: 8 }), trim, { ...CF, m: 'metal' }); for (let i = 0; i < 5; i++) { const y = -L * (0.2 + i * 0.16); B.add('skirt', at(new THREE.OctahedronGeometry(0.012, 0), 0, y, P(y) + 0.029, 0, 0, 0, 1, 1.4, 0.4), trim, MF); } }
  }
  if (o.coatTail) {
    const L = tailL, c = shadeOf(main, 0.04), r0 = b.waist * W * 1.22, r1 = Math.max(r0, hipW * 1.05 + 0.006), cz = 0.09 * W;
    const rf0 = (t) => lerp(r0, r1, Math.min(1, t / 0.12) * (2 - Math.min(1, t / 0.12))) * (1 + 0.28 * Math.pow(t, 1.2)), rf = (t, a = 0) => (o.skirt ? Math.max(rf0(t), skP(Math.max(-(o.skirtLen || 0.26), -L * t - 0.01)) * 1.04 + 0.01 + 0.022 * Math.min(1, t * 1.5)) : rf0(t)) + 0.007 * t * Math.sin(a * 9), kick = (t) => 0.035 * t * t;
    const half = (a0, a1, t0, t1, off = 0, ny = 3, th = 0.013) => { const g = arcPanel(a0, a1, L * (t1 - t0), th, (t) => rf(t0 + (t1 - t0) * t) + off, { zs: 0.82, na: a1 - a0 > 0.5 ? 26 : 3, ny: Math.max(ny, 4), kick: (t) => kick(t0 + (t1 - t0) * t) }); return grad(at(warp(g, (x, y, z) => { const t = t0 + (t1 - t0) * (-y / (L * (t1 - t0) || 1)), a = Math.atan2(x, -z / 0.82), k = 1 + 0.035 * t * Math.sin(a * 9); return [x * k, y - L * t * t * (0.12 - 0.34 * Math.pow(Math.min(1, Math.abs(a) / 1.35), 1.5)), z * k]; }), 0, 0, cz), (x, y) => smoothstep(0.1, 1, t0 - y / L)); }, bor = o.border || lightOf(main, 0.2);
    for (const [a0, a1] of [[-1.35, -0.05], [0.05, 1.35]]) {
      const BD = [['tail2', -L * 0.34, -L * 0.66]]; B.add('tail', half(a0, a1, 0, 1, 0, 11), c, { tip: shadeOf(main, 0.2), bend: BD });
      const inner = a0 < 0 ? -0.05 : 0.05, outer = a0 < 0 ? a0 : a1, k = a0 < 0 ? -1 : 1, tr = o.trim || lightOf(main, 0.15), TF = { ...CF, m: o.trim ? 'metal' : 'cloth' };
      if (o.trim) B.add('tail2', at(half(a0, a1, 0.93, 1, 0.004, 1), 0, -L * 0.43, 0), bor, { ot: 0.4 });
      // edge piping and a second, thinner line; the lining shows inside
      for (const [e, d, th] of [[inner, -k, 0.012], [outer, k, 0.02]]) B.add('tail', half(Math.min(e + d * 0.012, e - d * 0.045), Math.max(e + d * 0.012, e - d * 0.045), 0, 0.95, 0.0045, 9, th), bor, { ...CF, bend: BD });
      B.add('tail2', at(half(a0 + 0.06, a1 - 0.06, 0.885, 0.9, 0.0035, 1), 0, -L * 0.385, 0), tr, TF);
    }
  }
  if (o.type === 'coat' && o.coatTail && !plate && !o.skirt) for (const k of [-1, 1]) { // the coat runs on over the hips, cut away in front
    const FP = (q) => shell({ zs: 0.8, R: (y) => HR(Math.max(-0.02, y)) + Math.max(0, 0.03 - y) * 0.32, a0: k > 0 ? 0.42 : -1.95, a1: k > 0 ? 1.95 : -0.42, na: 12, ...q }), cut0 = (u) => { const t = k > 0 ? u : 1 - u; return -0.045 - 0.125 * Math.pow(t, 0.7); };
    B.add('hips', FP({ y0: cut0, y1: 0.042, off: 0.012, th: 0.009, ny: 5, back: true, bump: (a, v) => 0.004 * Math.sin(a * 9) * (1 - v) }), shadeOf(main, 0.03)); B.add('hips', FP({ y0: cut0, y1: (u) => cut0(u) + 0.015, off: 0.0155, th: 0.006, ny: 1, bump: (a) => 0.004 * Math.sin(a * 9) }), o.border || lightOf(main, 0.2), { ot: 0.35 }); B.add('hips', FP({ y0: (u) => cut0(u) + 0.02, y1: (u) => cut0(u) + 0.026, off: 0.0145, th: 0.006, ny: 1, bump: (a) => 0.004 * Math.sin(a * 9) }), o.trim || lightOf(main, 0.15), { ...CF, m: o.trim ? 'metal' : 'cloth' });
  }
  if (sp.cape) { // falls in folds; bordered, lined, and pinned at both shoulders with a chain between
    const cp = sp.cape, L = cp.len || 0.8, Wd = (cp.w || 0.15) * 2, met = cp.lining || '#d6b25a', nx = 26, ny = 12;
    const F = (u, v, d) => { if (cp.half) { // over the left shoulder only: laid across its top, then down behind the arm
        const q = smoothstep(0, 0.17, v), w = sh * 1.12, x = lerp(-0.006, w, u) * (1 + 0.34 * v), f = Math.sin(u * 17 + 0.6) * (0.012 * v + 0.0015) * q, y0 = T * 0.082 - 0.02 * u * u, zb = 0.03 * u * u + 0.004 - 0.05 * v * v;
        return [x, y0 - L * (1 + 0.14 * (1 - u)) * v - d * (1 - q), lerp(0.1 * W + 0.012, zb, Math.sin(q * H)) + f + d * q - 0.008]; }
      const t = v, x = (u - 0.5) * Wd * (1 + t * 0.62), fold = Math.sin((u - 0.5) * 23) * (0.006 + 0.016 * t), wrap = -Math.pow(Math.abs(u - 0.5) * 2, 2.4) * -0.05 * (1 - t * 0.6), jag = cp.tattered ? -0.045 * Math.abs(Math.sin(u * 31)) * Math.max(0, t - 0.9) * 10 * ((Math.floor(u * 9) % 3) + 1) * 0.6 : 0.02 * Math.sin(u * PI) * t; return [x, 0.03 - L * t - jag, -0.01 - Math.pow(t, 1.5) * 0.06 + fold * (1 - Math.abs(u - 0.5) * 0.6) + wrap - 0.013 + d]; };
    const sheet = (u0, u1, v0, v1, d, th, m, n) => { const pos = [], idx = [], g = new THREE.BufferGeometry(); for (const z of [0, 1]) for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) pos.push(...F(u0 + (u1 - u0) * i / m, v0 + (v1 - v0) * j / n, d + z * th)); const w = m + 1, N = w * (n + 1); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, N + a, N + a + w, N + a + 1, N + a + 1, N + a + w, N + a + w + 1); } const e = (a, c) => idx.push(a, N + a, c, c, N + a, N + c); for (let i = 0; i < m; i++) { e(i + 1, i); e(n * w + i, n * w + i + 1); } for (let j = 0; j < n; j++) { e(j * w, (j + 1) * w); e((j + 1) * w + m, j * w + m); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const HW = cp.half ? { weigh: (x, y) => ['chest', 'cape', smoothstep(0.01, -0.17, y)] } : {}; // (a short cape stays put on the shoulder and swings below it)
    B.add('cape', sheet(0, 1, 0, 1, 0, cp.half ? 0.008 : 0.012, nx, ny), cp.color, HW); if (cp.lining) B.add('cape', sheet(cp.half ? 0.03 : 0.05, cp.half ? 0.97 : 0.95, cp.half ? 0.172 : 0.03, 0.955, cp.half ? 0.0085 : 0.0125, 0.0025, nx, ny), cp.inner || mixHex(cp.lining, cp.color, 0.25), { outline: false, ...HW });
    const bd = cp.lining || lightOf(cp.color, 0.22); if (!cp.tattered) { B.add('cape', sheet(0.0, 1, 0.945, 0.972, -0.003, 0.004, nx, 1), bd, { ...CF, m: 'metal', ...HW }); B.add('cape', sheet(0.0, 1, 0.915, 0.925, -0.0025, 0.0035, nx, 1), bd, { ...CF, m: 'metal', ...HW }); for (const u of [0.035, 0.94]) B.add('cape', sheet(u, u + 0.025, 0.02, 0.95, -0.003, 0.004, 1, ny), bd, { ...CF, m: 'metal', ...HW }); }
    if (!cp.half) for (const k of [-1, 1]) { B.add('cape', at(cyl(0.028, 0.024, 0.014, 14), k * Wd * 0.38, 0.0, 0.045, H), met, { ...M, ot: 0.6 }); B.add('cape', at(torus(0.027, 0.005, 5, 18), k * Wd * 0.38, 0.0, 0.05), lightOf(met, 0.16), MF); B.add('cape', at(stud(0.011), k * Wd * 0.38, 0.0, 0.055), cp.gem || '#8fd0ff', { glow: 0.45, m: 'crystal', outline: false }); }
  }
  // ---------------- weapon & shield
  if (sp.weapon) buildWeapon(B, 'weapon', sp.weapon);
  if (sp.weapon2) buildWeapon(B, 'weapon2', sp.weapon2);
  const shd = sp.shield || eq.shield;
  if (shd) buildShield(B, 'shield', shd);
  let sheath = null;
  let sheath2 = null;
  if (sheathed) {
    const waist = b.waist * W, dims = { wp: waist * (sp.female ? 1.06 : 1), T, sh, fz: Math.max(waist, sh * 0.84) * 0.75 + 0.004, W, strap: strapOver };
    sheath = buildSheath(B, sp.weapon, dims, { outfit: o.type, leather: o.sheathColor, cape: !!sp.cape, pos: sp.sheathPos }); // (sheathPos: where the player chose to carry it, v0.6.1)
    if (sp.weapon2) sheath2 = buildSheath(B, sp.weapon2, dims, { outfit: o.type, leather: o.sheathColor, cape: !!sp.cape, bone: 'sheath2', mirror: true, pos: sp.sheathPos }); // the left hand's sword: on the right hip
  }
  const height = hipY + T + neckLen + (hc + hr) + 0.02;
  return B.build({ rig: 'biped', hipY, thigh: L1, shin: L2, footH: FH, torso: T, sh: b.sh, shoulderY: 0.06 + T * 0.45 + shY, armU: b.armU, armF: b.armF, height, headY: hipY + T + neckLen + hc, headR: hr, hasWeapon: !!sp.weapon, hasWeapon2: !!sp.weapon2, sheath2, weaponType: sp.weapon && sp.weapon.type, weaponLen: sp.weapon ? (sp.weapon.len || 0.8) : 0, longSkirt: robe, spec: sp, hairChain: !!(sp.hair && (sp.hair.style === 'pony' || sp.hair.style === 'long')), hasCape: !!sp.cape, hasTail: !!o.coatTail, hasSkirt: !!(o.skirt || robe), sheath });
}

// ------------------------------------------------------------------ heads
function buildHead(B, sp, hc, hr, hs) {
  const skin = sp.skin || SKIN; const ht = sp.headType || 'human';
  const add = (g, c, o) => B.add('head', g, c, o);
  if (ht === 'skull') {
    const bc = sp.boneColor || '#e9e2cc', dk = shadeOf(bc, 0.14), O = { m: 'bone' };
    add(at(warp(sphere(hr * 0.95, 20, 14), (x, y, z) => { const t = Math.max(0, -y / hr); return [x * (1 - 0.32 * t) * (z > 0 && y < hr * 0.2 && y > -hr * 0.35 ? 0.96 : 1), y, z - (z > 0 ? t * hr * 0.12 : 0)]; }), 0, hc, 0), bc, O);
    for (const s of [-1, 1]) {
      add(at(ellipsoid(hr * 0.25, hr * 0.27, hr * 0.16, 12, 9), s * hr * 0.36, hc + hr * 0.0, hr * 0.79, 0, s * 0.36, s * -0.12), '#1d121b', { outline: false });
      add(at(torus(hr * 0.27, hr * 0.052, 5, 16), s * hr * 0.36, hc + hr * 0.0, hr * 0.81, 0, s * 0.36, 0), dk, { ...O, ot: 0.4 });
      add(at(ellipsoid(hr * 0.3, hr * 0.085, hr * 0.13, 10, 6), s * hr * 0.36, hc + hr * 0.29, hr * 0.8, 0, s * 0.35, s * 0.2), bc, { ...O, ot: 0.6 }); // brow
      add(tube([[s * hr * 0.88, hc - hr * 0.12, hr * 0.1], [s * hr * 0.76, hc - hr * 0.27, hr * 0.46], [s * hr * 0.42, hc - hr * 0.33, hr * 0.8]], (t) => hr * (0.06 + 0.05 * t), 6, { n: 6 }), bc, { ...O, ot: 0.5 }); // cheekbone
      add(at(sphere(hr * 0.085, 8, 6), s * hr * 0.36, hc + hr * 0.0, hr * 0.92), sp.eyeGlow || '#7fe3ff', { glow: 1 });
    }
    add(at(slab([[0, hr * 0.14], [hr * 0.1, -hr * 0.08], [hr * 0.03, -hr * 0.05], [0, -hr * 0.1], [-hr * 0.03, -hr * 0.05], [-hr * 0.1, -hr * 0.08]], 0.012, 0), 0, hc - hr * 0.26, hr * 0.86, -0.1), '#1d121b', { outline: false });
    add(at(rbox(hr * 0.86, hr * 0.3, hr * 0.62, 0.02), 0, hc - hr * 0.56, hr * 0.38), bc, { ...O, ot: 0.7 });
    add(tube([[-hr * 0.68, hc - hr * 0.42, -hr * 0.02], [-hr * 0.6, hc - hr * 0.86, hr * 0.14], [-hr * 0.24, hc - hr * 1.02, hr * 0.64], [hr * 0.24, hc - hr * 1.02, hr * 0.64], [hr * 0.6, hc - hr * 0.86, hr * 0.14], [hr * 0.68, hc - hr * 0.42, -hr * 0.02]], () => hr * 0.12, 7, { n: 16, flat: 1.25 }), dk, O); // jaw
    for (let i = 0; i < 8; i++) { const a = (i - 3.5) * 0.17, x = Math.sin(a) * hr * 0.6, z = hr * 0.13 + Math.cos(a) * hr * 0.6; add(at(rbox(hr * 0.085, hr * 0.15, hr * 0.07, 0.004), x, hc - hr * 0.72, z, 0, a), '#fbf6e6', { ...O, ot: 0.3 }); add(at(rbox(hr * 0.08, hr * 0.13, hr * 0.065, 0.004), x, hc - hr * 0.865, z, 0, a), '#efe6cc', { ...O, fine: true }); }
    add(at(new THREE.BoxGeometry(0.003, hr * 0.42, 0.004), hr * 0.3, hc + hr * 0.62, hr * 0.68, -0.72, 0.3, 0.5), '#3a2a2a', { m: 'bone', fine: true }); add(at(new THREE.BoxGeometry(0.003, hr * 0.22, 0.004), hr * 0.2, hc + hr * 0.7, hr * 0.66, -0.8, 0.3, -0.6), '#3a2a2a', { m: 'bone', fine: true }); // a crack
    if (sp.helmet) { add(at(lathe([[hr * 1.1, 0], [hr * 1.08, hr * 0.5], [hr * 0.7, hr * 1.0], [0.001, hr * 1.12]], 18), 0, hc + hr * 0.15, 0), sp.helmetColor || '#7a7a80', M); add(at(torus(hr * 1.1, 0.011, 5, 22), 0, hc + hr * 0.17, 0, H), dim(sp.helmetColor || '#7a7a80', 0.2), { ...M, ot: 0.5 }); }
    return;
  }
  if (ht === 'golem') {
    const c = sp.rock || '#8d8a86', O = { m: 'rock' }, gl = sp.eyeGlow || '#ffb347';
    add(at(boulder(hr * 1.1, 71), 0, hc, 0, 0.3, 0.2, 0, 1.15, 0.9, 1.0), c, O); add(at(boulder(hr * 0.62, 72), 0, hc - hr * 0.62, hr * 0.42, 0, 0, 0, 1.35, 0.62, 1), shadeOf(c, 0.08), O); // jaw
    add(at(warp(rbox(hr * 1.75, hr * 0.32, hr * 0.5, 0.02), (x, y, z) => [x, y - Math.abs(x) * 0.12, z - x * x * 1.6]), 0, hc + hr * 0.34, hr * 0.86), shadeOf(c, 0.05), O); // brow
    add(at(rbox(hr * 1.35, hr * 0.3, 0.05, 0.01), 0, hc + hr * 0.06, hr * 0.88), '#241a1c', { outline: false }); for (const s of [-1, 1]) add(at(rbox(hr * 0.42, hr * 0.15, 0.03, 0.008), s * hr * 0.36, hc + hr * 0.06, hr * 1.0, 0, 0, s * 0.12), gl, { glow: 1 });
    for (const s of [-1, 1]) add(at(boulder(hr * 0.36, 74 + s), s * hr * 1.08, hc - hr * 0.05, -hr * 0.05), shadeOf(c, 0.12), O);
    if (sp.moss) { add(at(ellipsoid(hr * 1.05, hr * 0.32, hr * 0.92, 14, 8), 0, hc + hr * 0.78, -hr * 0.04), sp.moss, { m: 'fur' }); for (let i = 0; i < 8; i++) { const a = i * 0.785; add(spike(V(Math.sin(a) * hr * 0.86, hc + hr * 0.74, Math.cos(a) * hr * 0.76), V(Math.sin(a) * hr * 1.08, hc + hr * (0.3 - (i % 3) * 0.12), Math.cos(a) * hr * 0.98), 0.026, 5, 0.6), i % 2 ? sp.moss : shadeOf(sp.moss, 0.1), { m: 'fur', ot: 0.5 }); } }
    return;
  }
  if (ht === 'hood') { buildHood(B, sp, hc, hr); return; }
  const W1 = headWarp(hr, { jaw: sp.female ? 0.95 : sp.beard ? 1.16 : 1.04 });
  const light = faceLight(hr); add(at(warp(sphere(hr, 48, 44), W1), 0, hc, 0), skin, { m: 'skin', noAo: true, ot: 0.8, nrm: (x, y, z) => light(x, y - hc, z) });
  // face (texture shell) and ears
  const tex = faceTexture({ skin, eyes: sp.eyes, female: sp.female, style: sp.eyeStyle, mouth: sp.mouth, brow: sp.hair ? mixHex(sp.hair.color, '#5a3448', 0.5) : '#5a4458', stubble: !!sp.beard || undefined, fringe: sp.hair && !sp.helmet && !(sp.equip && sp.equip.head && sp.equip.head.kind === 'helm') ? FRINGE[sp.hair.style] : undefined });
  B.attach('head', () => makeFaceMesh(tex, hr * 1.006, [0, hc, 0], { ...FACE, seg: 34, warp: W1, light }));
  for (const s of [-1, 1]) {
    add(at(warp(ellipsoid(hr * 0.1, hr * 0.235, hr * 0.15, 12, 10), (x, y, z) => [x, y, z * (y < 0 ? 1 + y / hr * 1.6 : 1)]), s * hr * 0.975, hc - hr * 0.06, -hr * 0.06, 0, s * 0.3, s * -0.12), skin, { m: 'skin', ot: 0.75 });
    add(at(torus(hr * 0.115, hr * 0.022, 4, 12, PI * 1.35), s * hr * 1.055, hc - hr * 0.02, -hr * 0.05, 0, s * (H + 0.3), 0.9), mixHex(skin, '#a8564a', 0.35), { m: 'skin', fine: true });
    if (sp.female && !sp.helmet) add(at(stud(0.0062), s * hr * 1.0, hc - hr * 0.33, -hr * 0.02), '#ffe08a', MF); // earrings
  }
  if (sp.beard) {
    const c = sp.beard, dk = shadeOf(c, 0.12), ax = (p) => V(0, p.y, -hr * 0.2);
    add(at(warp(ellipsoid(hr * 0.74, hr * 0.5, hr * 0.5, 16, 12), (x, y, z) => [x * (y < 0 ? 1 + y / hr * 0.5 : 1), y, z]), 0, hc - hr * 0.66, hr * 0.34), dk, { m: 'hair' });
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9 - r; i++) { const a = (i - (8 - r) / 2) * (0.27 - r * 0.03), l = 0.32 + 0.2 * Math.cos(a * 1.4) - r * 0.06; add(lock([[Math.sin(a) * hr * 0.88, hc - hr * (0.42 + r * 0.16), Math.cos(a) * hr * 0.86 - hr * 0.04], [Math.sin(a) * hr * 0.8, hc - hr * (0.72 + r * 0.14), Math.cos(a) * hr * 0.95 - hr * 0.03], [Math.sin(a) * hr * 0.5, hc - hr * (0.78 + l + r * 0.12), Math.cos(a) * hr * 0.84]], hr * 0.135, ax, { n: 5 }), (i + r) % 2 ? c : lightOf(c, 0.06), { m: 'hair', ot: 0.5 }); }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) add(lock([[s * hr * 0.02, hc - hr * (0.39 + k * 0.05), hr * 1.0], [s * hr * 0.26, hc - hr * (0.4 + k * 0.05), hr * 0.98], [s * hr * 0.52, hc - hr * (0.56 + k * 0.08), hr * 0.8]], hr * 0.085, ax, { n: 5, thick: 0.6 }), k ? c : dk, { m: 'hair', ot: 0.55 });
  }
  const eqh = sp.equip && sp.equip.head;
  const helm = sp.helmet || (eqh && eqh.kind === 'helm' ? 'great' : null);
  if (helm) { buildHelmet(B, sp, hc, hr, helm, hs); return; }
  const cap = !!(eqh && eqh.kind === 'cap') || sp.headwear === 'scarf' || sp.headwear === 'bandana';
  if (sp.hair && sp.hair.style !== 'bald') buildHair(B, sp, hc, hr, cap);
  if (sp.headwear === 'bandana') {
    const c = sp.headwearColor || '#c0453a', bald = !sp.hair || sp.hair.style === 'bald', R = hr * (bald ? 1.06 : 1.24), dk = shadeOf(c, 0.12), at3 = (g) => at(g, 0, hc, 0, 0.16);
    if (bald) add(at3(scalp(R, (a) => 0.26 + 0.06 * Math.cos(a), { th: 0.012 })), c); // a cloth tied right over the head
    add(at3(shell({ R: (y) => Math.sqrt(Math.max(0.01, R * R - y * y)), y0: hr * 0.2, y1: hr * 0.46, a0: -PI, a1: PI, off: 0.007, th: 0.012, na: 26, ny: 3, bump: (a) => 0.003 * Math.sin(a * 7) })), bald ? dk : c); for (const y of [0.235, 0.42]) add(at3(torus(Math.sqrt(R * R - y * y * hr * hr) + 0.008, 0.0026, 4, 28)).rotateX(0) && at(torus(Math.sqrt(R * R - y * y * hr * hr) + 0.0075, 0.0026, 4, 28), 0, 0, 0, H).translate(0, hr * y, 0).rotateX(0.16).translate(0, hc, 0), lightOf(c, 0.16), CF);
    add(at(rbox(hr * 0.24, hr * 0.2, hr * 0.18, 0.012), 0, hc + hr * 0.2, -R * 1.02), dk, { ot: 0.7 }); for (const [x, r, l] of [[0.1, 0.3, 0.62], [-0.08, -0.22, 0.5]]) add(at(warp(rbox(hr * 0.22, hr * l, 0.01, 0.004), (a, y, z) => [a * (1 - y / (hr * l) * 0.6), y, z + Math.sin(y * 40) * 0.004]), x * hr, hc + hr * (0.14 - l / 2), -R * 1.08, 0.22, 0, r), c, { ot: 0.7 });
  }
  if (sp.headwear === 'scarf') { // a kerchief tied at the nape
    const c = sp.headwearColor || '#e7c45a', R = hr * 1.205, line = (a) => { const k = Math.abs(a); return k < 1.5 ? 0.72 - k * 0.22 : 0.39 - (k - 1.5) * 0.42; };
    add(at(scalp(R, line, { th: 0.012, rib: (a, e) => 0.004 * Math.sin(a * 9) * (1 - e / H) }), 0, hc + 0.006, -0.006), c); add(at(scalp(R + 0.002, line, { th: 0.004, from: (a) => line(a) + 0.1 }), 0, hc + 0.006, -0.006), lightOf(c, 0.22), CF);
    add(at(rbox(hr * 0.24, hr * 0.18, hr * 0.16, 0.012), 0, hc - hr * 0.28, -hr * 1.06), shadeOf(c, 0.12), { ot: 0.7 }); for (const s of [-1, 1]) add(at(warp(rbox(hr * 0.24, hr * 0.5, 0.01, 0.004), (x, y, z) => [x * (1 - y / hr * 1.1), y, z]), s * hr * 0.16, hc - hr * 0.55, -hr * 1.08, 0.12, 0, s * 0.35), c, { ot: 0.7 });
    for (let i = 0; i < 9; i++) { const a = -2 + i * 0.5, e = 0.95 + (i % 2) * 0.25; add(at(stud(0.007), Math.sin(a) * Math.cos(e) * (R + 0.003), hc + 0.006 + Math.sin(e) * (R + 0.003), Math.cos(a) * Math.cos(e) * (R + 0.003) - 0.006, 0, 0, 0, 1, 0.6, 1), lightOf(c, 0.4), CF); }
  }
  if (sp.hairpin) { const p = V(-hr * 0.72, hc + hr * 0.42, hr * 0.86); add(at(chamf(hr * 0.4, hr * 0.07, 0.012, 0.003), p.x, p.y, p.z, 0, -0.68, 0.35), sp.hairpin, { ...M, ot: 0.6 }); for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; add(at(ellipsoid(hr * 0.075, hr * 0.055, 0.007, 7, 5), Math.cos(a) * hr * 0.09, Math.sin(a) * hr * 0.09, 0.008, 0, 0, a).rotateY(-0.68).translate(p.x - hr * 0.08, p.y - hr * 0.02, p.z), lightOf(sp.hairpin, 0.2), { ...M, ot: 0.4 }); } add(at(stud(0.008), 0, 0, 0.014).rotateY(-0.68).translate(p.x - hr * 0.08, p.y - hr * 0.02, p.z), '#ff8a9a', { glow: 0.35, outline: false }); }
  if (eqh && eqh.kind === 'circlet') {
    const c = eqh.color, R = hr * 1.34, tilt = (g) => at(g, 0, hc, 0, -0.12), gem = eqh.gem || '#8fd0ff', yb = hr * 0.5, // (worn over the hair)
      Rb = Math.sqrt(R * R - yb * yb);
    add(tilt(shell({ R: Rb, y0: (u) => yb - 0.007 - 0.012 * Math.exp(-Math.pow((u - 0.5) / 0.05, 2)), y1: (u) => yb + 0.007 + 0.022 * Math.exp(-Math.pow((u - 0.5) / 0.045, 2)), a0: -PI, a1: PI, off: 0.006, th: 0.009, na: 40, ny: 1 })), c, { ...M, ot: 0.6 });
    for (const y of [-0.0065, 0.0065]) add(at(torus(Rb + 0.0068, 0.0022, 4, 34, PI * 1.86), 0, 0, 0, 0, 0, 0).rotateZ(-H + PI * 0.07).rotateX(H).rotateY(PI).translate(0, yb + y, 0).rotateX(-0.12).translate(0, hc, 0), lightOf(c, 0.25), MF);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(tilt(slab([[0, -0.005], [s * (0.05 - i * 0.008), 0.012 + i * 0.014], [s * (0.056 - i * 0.008), 0.022 + i * 0.016], [0, 0.008]], 0.004, 0.0016).rotateY(s * 1.05).translate(s * Rb * 0.78, yb + i * 0.004, Rb * 0.66)), i % 2 ? lightOf(c, 0.14) : c, { ...M, ot: 0.45 }); // little wings at the temples
    add(tilt(at(new THREE.OctahedronGeometry(0.017, 1), 0, yb + 0.004, Rb + 0.014, 0, 0, 0, 0.85, 1.35, 0.7)), gem, { glow: 0.6, m: 'crystal', outline: false }); add(tilt(at(torus(0.018, 0.0032, 4, 14), 0, yb + 0.004, Rb + 0.01, 0, 0, 0, 0.9, 1.3, 1)), lightOf(c, 0.2), MF);
  }
  if (eqh && eqh.kind === 'cap') { // leather cap: four panels, a turned-up brim, ear flaps, a button on top
    const c = eqh.color, R = hr * 1.215, dk = shadeOf(c, 0.16), y = hc + 0.012;
    add(at(scalp(R, () => 0.36, { th: 0.012, rib: (a, e) => -0.006 * Math.exp(-Math.pow(Math.sin(a * 2) / 0.12, 2)) * Math.cos(e) }), 0, y, 0), c, { m: 'leather' });
    for (let i = 0; i < 4; i++) { const a = i * H; const pts = []; for (let k = 0; k <= 6; k++) { const e = 0.36 + (H - 0.36) * k / 6; pts.push([Math.sin(a) * Math.cos(e) * (R - 0.001), Math.sin(e) * (R - 0.001), Math.cos(a) * Math.cos(e) * (R - 0.001)]); } add(at(tube(pts, () => 0.0032, 4, { n: 8 }), 0, y, 0), lightOf(c, 0.25), LF); }
    const Rb = R * Math.cos(0.36), yb = R * Math.sin(0.36); add(at(shell({ R: (v) => Rb + (v - yb) * 0.2, y0: yb - 0.02, y1: (u) => yb + 0.026 + 0.01 * Math.cos((u - 0.5) * PI * 2), a0: -PI, a1: PI, off: 0.006, th: 0.012, na: 30, ny: 2, back: true }), 0, y, 0), dk, { m: 'leather', ot: 0.8 }); add(at(torus(Rb + 0.0095, 0.0026, 4, 30), 0, y + yb - 0.013, 0, H), lightOf(c, 0.3), LF);
    add(at(sphere(0.012, 10, 7), 0, y + R, 0, 0, 0, 0, 1, 0.6, 1), dk, { m: 'leather', ot: 0.5 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.2; add(at(stud(0.005), Math.sin(a) * (Rb + 0.009), y + yb + 0.012, Math.cos(a) * (Rb + 0.009)), '#d6b25a', MF); }
  }
}

function buildHood(B, sp, hc, hr) {
  const c = sp.hoodColor || '#3d3446', dk = shadeOf(c, 0.16), add = (g, col, o) => B.add('head', g, col, o);
  add(at(warp(sphere(hr * 0.98, 16, 12), headWarp(hr)), 0, hc, 0), '#171019', { outline: false });
  // the hood: folds run back from its edge, a peak at the crown; the opening is an upright oval
  const R = hr * 1.24, pos = [], idx = [], nu = 34, nv = 12;
  const F = (u, v, d) => { const t = u * PI * 2, ex = Math.cos(t) * 0.86, ey = Math.sin(t) * 1.08 + 0.02; // the rim -> back over the head
    const k = v * v * (3 - 2 * v), ang = lerp(0.62, PI, v), r = Math.sin(ang) * (R - d) * (1 + 0.012 * Math.sin(t * 9) * (1 - v)), z = Math.cos(ang) * (R - d); const nx = Math.cos(t), ny = Math.sin(t); let x = lerp(ex * hr * 0.9, nx * r * 1.02, Math.min(1, v * 3.2)), y = lerp(ey * hr * 0.92, ny * r * (ny > 0 ? 1.07 : 0.98), Math.min(1, v * 3.2)); const peak = Math.max(0, ny) * k * (1 - k) * 4; y += peak * hr * 0.16; return [x * (1 - d * 1.2), y * (1 - d * 1.2), z * (z < 0 ? 1.03 : 1) + hr * 0.02 - peak * hr * 0.1 + (v < 0.1 ? (0.1 - v) * hr * 0.6 * (0.6 + 0.4 * ny) : 0)]; };
  for (const z of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...F(i / nu, j / nv, z * 0.018));
  const w = nu + 1, N = w * (nv + 1); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1, N + a, N + a + 1, N + a + w, N + a + 1, N + a + w + 1, N + a + w); } for (let i = 0; i < nu; i++) idx.push(i, i + 1, N + i, i + 1, N + i + 1, N + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(at(g, 0, hc, 0), c);
  const rim = []; for (let i = 0; i <= 28; i++) rim.push(V(...F(i / 28, 0.0, 0.006)).add(V(0, hc, 0.002))); add(tube(rim, () => 0.0085, 6, { n: 44 }), sp.mask ? sp.maskLine || '#d9b24c' : dk, { ot: 0.45, m: sp.mask ? 'metal' : 'cloth' });
  add(spike(V(0, hc + hr * 0.62, -hr * 0.7), V(0, hc + hr * 0.36, -hr * 1.72), hr * 0.42, 10, 0.9), c); // the point of the hood, hanging back
  add(at(torus(hr * 0.72, hr * 0.2, 7, 20), 0, hc - hr * 1.02, -hr * 0.06, H - 0.1), dk, { ot: 0.8 }); // gathered at the neck
  if (sp.mask) {
    const mc = sp.mask, ln = sp.maskLine || '#d9b24c', mz = (x, y) => hr * (0.62 + 0.42 * Math.sqrt(Math.max(0, 1 - Math.pow(x / 0.74, 2) - Math.pow(y / 0.9, 2)))); const cz = (x, y) => hc - hr * 0.05 + y * hr;
    add(at(warp(ellipsoid(hr * 0.72, hr * 0.87, hr * 0.42, 22, 18), (x, y, z) => [x * (y < 0 ? 1 + y / hr * 0.22 : 1), y, z + (z > 0 ? hr * 0.05 * Math.exp(-Math.pow(x / (hr * 0.09), 2)) * (y < hr * 0.2 && y > -hr * 0.4 ? 1 : 0.2) : 0)]), 0, hc - hr * 0.05, hr * 0.62), mc, { m: 'bone' });
    for (const s of [-1, 1]) {
      add(at(ellipsoid(hr * 0.17, hr * 0.062, 0.014, 12, 7), s * hr * 0.3, cz(0, 0.12), mz(0.3, 0.12) + 0.001, 0, s * 0.42, s * 0.16), '#140c18', { outline: false }); add(at(torus(hr * 0.165, 0.0035, 4, 18), s * hr * 0.3, cz(0, 0.12), mz(0.3, 0.12) + 0.003, 0, s * 0.42, s * 0.16, 1.06, 0.5, 1), ln, MF);
      add(at(new THREE.BoxGeometry(0.006, hr * 0.34, 0.005), s * hr * 0.31, cz(0, -0.24), mz(0.31, -0.24) + 0.001, 0.16, s * 0.42, s * 0.05), ln, MF); add(at(ellipsoid(hr * 0.022, hr * 0.05, 0.005, 6, 5), s * hr * 0.3, cz(0, -0.47), mz(0.3, -0.47) + 0.002, 0.2, s * 0.42), ln, MF); // a tear line
    }
    add(at(new THREE.BoxGeometry(0.007, hr * 0.62, 0.006), 0, cz(0, 0.5), mz(0, 0.5) - 0.0, -0.28), ln, MF); add(at(stud(0.012), 0, cz(0, 0.32), mz(0, 0.32) + 0.007, 0, 0, 0, 1, 1.5, 0.6), '#7fb6ff', { glow: 0.6, outline: false }); add(at(new THREE.BoxGeometry(hr * 0.2, 0.005, 0.005), 0, cz(0, -0.5), mz(0, -0.5) + 0.001, 0.2), '#8a7a6a', { fine: true });
  } else {
    const gl = sp.eyeGlow || '#ffd166'; for (const s of [-1, 1]) add(at(warp(sphere(hr * 0.12, 10, 7), (x, y, z) => [x * 1.25, y * 0.48 + x * s * 0.35, z * 0.5]), s * hr * 0.33, hc + hr * 0.05, hr * 0.92, 0, s * 0.3), gl, { glow: 1 });
    if (sp.scarf) { const f = sp.scarf; add(at(warp(ellipsoid(hr * 0.86, hr * 0.5, hr * 0.62, 20, 12), (x, y, z) => [x, y, z + 0.004 * Math.sin(y * 160 + x * 30)]), 0, hc - hr * 0.52, hr * 0.4), f); for (let i = 0; i < 3; i++) add(at(torus(hr * (0.74 - i * 0.02), 0.0048, 4, 18, PI * 0.8), 0, hc - hr * (0.32 + i * 0.18), hr * 0.32, H + 0.14 - i * 0.1, 0, PI * 0.1), shadeOf(f, 0.12), CF); }
  }
}

function buildHelmet(B, sp, hc, hr, kind, hs) {
  const eqh = sp.equip && sp.equip.head, m = (eqh && eqh.color) || sp.helmetColor || '#9aa6b5', tier = eqh ? eqh.tier ?? 3 : 2, dk = dim(m, 0.2), lt = lightOf(m, 0.16), tr = (eqh && eqh.trim) || sp.plume || (sp.horns ? '#8a6ac0' : lt);
  const add = (g, c, o) => B.add('head', g, c, o);
  if (kind === 'kettle') {
    if (sp.hair && sp.hair.style !== 'bald') for (let i = 0; i < 13; i++) { const a = 1.0 + (i / 12) * (PI * 2 - 2.0), R = hr * 1.05; add(lock([[Math.sin(a) * R, hc + hr * 0.2, Math.cos(a) * R], [Math.sin(a) * R * 1.03, hc - hr * 0.2, Math.cos(a) * R * 1.03], [Math.sin(a) * R * 0.98, hc - hr * (0.52 + (i % 2) * 0.1 + (Math.cos(a) < 0 ? 0.15 : 0)), Math.cos(a) * R * 0.98]], 0.036 * hs, (p) => V(0, p.y, 0), { n: 5 }), i % 2 ? shadeOf(sp.hair.color, 0.1) : sp.hair.color, { m: 'hair', ot: 0.5 }); }
    const y = hc + hr * 0.16; add(at(warp(lathe([[hr * 1.17, 0], [hr * 1.17, hr * 0.25], [hr * 1.04, hr * 0.62], [hr * 0.7, hr * 0.92], [hr * 0.3, hr * 1.06], [0.0001, hr * 1.09]], 26), (x, q, z) => [x * (1 + 0.03 * Math.exp(-Math.pow(z / 0.02, 2)) * (q / hr)), q + 0.012 * Math.exp(-Math.pow(x / 0.012, 2)) * Math.min(1, q / hr * 2), z]), 0, y, 0), m, M);
    add(at(lathe([[hr * 1.1, 0.004], [hr * 1.62, -0.036], [hr * 1.65, -0.031], [hr * 1.2, 0.018], [hr * 1.15, 0.02]], 28), 0, y, 0), dk, M); add(at(torus(hr * 1.635, 0.006, 5, 32), 0, y - 0.033, 0, H), lt, { ...M, ot: 0.5 }); add(at(lathe([[hr * 1.185, 0.012], [hr * 1.2, 0.014], [hr * 1.2, 0.036], [hr * 1.18, 0.038]], 26), 0, y, 0), '#5a4030', { m: 'leather', ot: 0.4 });
    for (let i = 0; i < 10; i++) { const a = i * PI / 5; add(at(stud(0.0055), Math.sin(a) * hr * 1.2, y + 0.025, Math.cos(a) * hr * 1.2), lt, MF); }
    for (const s of [-1, 1]) add(tube([[s * hr * 1.08, y, hr * 0.12], [s * hr * 0.98, hc - hr * 0.45, hr * 0.26], [s * hr * 0.4, hc - hr * 0.98, hr * 0.4], [0, hc - hr * 1.07, hr * 0.42]], () => 0.0062, 5, { n: 10, flat: 0.6 }), '#4a3226', { m: 'leather', ot: 0.4 }); // chin strap
    return;
  }
  // great helm: a skull cap with a comb, a brow plate and a hinged visor with a sight and breaths, lames over the neck
  const R = hr * 1.1, prof = [[R * 0.74, -hr * 1.06], [R * 0.87, -hr * 0.78], [R * 0.98, -hr * 0.3], [R * 1.0, hr * 0.15], [R * 0.95, hr * 0.5], [R * 0.78, hr * 0.82], [R * 0.45, hr * 1.04], [0.0001, hr * 1.13]], RR = profR(prof), Q = (o) => at(shell({ R: RR, zs: 1.08, ...o }), 0, hc, 0);
  add(at(warp(sphere(hr * 1.02, 18, 12), headWarp(hr)), 0, hc, 0.004), '#120c16', { outline: false });
  const sight = hr * 0.07, comb = (a) => 0.013 * Math.exp(-Math.pow(a / 0.13, 2));
  add(Q({ y0: hr * 0.42, y1: hr * 1.115, a0: -PI, a1: PI, off: 0, th: 0.01, na: 40, ny: 8, bump: (a, v) => (comb(a) + 0.012 * Math.exp(-Math.pow((Math.abs(a) - PI) / 0.13, 2))) * (1 - v * 0.9) }), m, M);
  add(Q({ y0: -hr * 1.05, y1: hr * 0.44, a0: 1.28, a1: PI * 2 - 1.28, off: 0, th: 0.01, na: 26, ny: 6 }), m, M);
  add(tube([[0, hc + hr * 0.46, -R * 1.07], [0, hc + hr * 0.91, -R * 0.7], [0, hc + hr * 1.17, 0], [0, hc + hr * 0.91, R * 0.75], [0, hc + hr * 0.5, R * 1.06]], (t) => 0.0085 + 0.004 * Math.sin(t * PI), 6, { n: 18, flat: 1.5 }), tr, { ...M, ot: 0.5 }); // comb
  add(Q({ y0: (u) => sight + hr * 0.05 - 0.01 * Math.exp(-Math.pow((u - 0.5) / 0.07, 2)), y1: (u) => hr * 0.44 + hr * 0.12 * Math.exp(-Math.pow((u - 0.5) / 0.16, 2)), a0: -1.34, a1: 1.34, off: 0.011, th: 0.011, na: 24, ny: 3, bump: comb }), lt, { ...M, ot: 0.6 }); // brow plate
  add(Q({ y0: (u) => -hr * 1.05 - 0.016 * Math.exp(-Math.pow((u - 0.5) / 0.2, 2)), y1: (u) => sight - hr * 0.06 - 0.008 * Math.exp(-Math.pow((u - 0.5) / 0.08, 2)), a0: -1.36, a1: 1.36, off: 0.011, th: 0.012, na: 28, ny: 8, bump: (a, v) => 0.032 * Math.exp(-Math.pow(a / 0.42, 2)) * Math.sin(PI * Math.min(1, 0.2 + v * 0.85)) + comb(a) * 0.6 }), m, M); // visor, coming to a keel
  add(Q({ y0: sight - hr * 0.095, y1: sight - hr * 0.055, a0: -1.3, a1: 1.3, off: 0.016, th: 0.008, na: 24, ny: 1, bump: (a) => 0.026 * Math.exp(-Math.pow(a / 0.42, 2)) }), tr, { ...M, ot: 0.4 });
  const fz = (a, y) => { const v = (y + hr * 0.98) / (hr * 0.99), r = RR(y) + 0.0135 + 0.032 * Math.exp(-Math.pow(a / 0.42, 2)) * Math.sin(PI * Math.min(1, 0.2 + v * 0.85)); return [Math.sin(a) * r, hc + y, Math.cos(a) * r * 1.05]; };
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r % 2; i++) add(at(ellipsoid(0.0042, 0.0085, 0.005, 6, 5), ...fz(s * (0.22 + i * 0.16 + (r % 2) * 0.08), -hr * (0.34 + r * 0.17)), 0, s * 0.4, 0), '#1a1220', { m: 'plain', fine: true }); // breaths
  if (sp.visorGlow) add(Q({ y0: sight - hr * 0.03, y1: sight + hr * 0.035, a0: -0.85, a1: 0.85, off: -0.016, th: 0.004, na: 12, ny: 1 }), sp.visorGlow, { glow: 1 });
  else if (!eqh || tier >= 3) for (const s of [-1, 1]) add(at(ellipsoid(hr * 0.12, hr * 0.035, 0.006, 8, 5), s * hr * 0.36, hc + sight, hr * 1.03, 0, s * 0.32, s * 0.1), eqh ? '#dfeaf6' : '#cfd8e2', { glow: 0.35, outline: false }); // the eyes catching the light
  for (const s of [-1, 1]) { add(at(cyl(hr * 0.19, hr * 0.165, 0.016, 16), s * (R + 0.012), hc + hr * 0.12, hr * 0.12, 0, 0, s * -H), dk, { ...M, ot: 0.6 }); add(at(torus(hr * 0.175, 0.0042, 5, 18), s * (R + 0.018), hc + hr * 0.12, hr * 0.12, 0, H, 0), tr, MF); add(at(stud(0.011), s * (R + 0.02), hc + hr * 0.12, hr * 0.12), lt, MF); } // hinges
  for (let i = 0; i < 3; i++) add(at(shell({ R: (y) => R * (0.8 + i * 0.05) - (y + hr * 1.1 + i * hr * 0.09) * 0.4, zs: 1.02, y0: -hr * (1.1 + i * 0.1), y1: -hr * (0.93 + i * 0.1), a0: 1.0, a1: PI * 2 - 1.0, off: 0.004 + i * 0.003, th: 0.009, na: 22, ny: 1, back: true }), 0, hc, 0), i % 2 ? m : dk, { ...M, ot: 0.5 }); // tail lames
  for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * 0.36, y = hr * 0.48; add(at(stud(0.0052), Math.sin(a) * (RR(y) + 0.002), hc + y, Math.cos(a) * (RR(y) + 0.002) * 1.06), tr, MF); }
  add(Q({ y0: hr * 0.425, y1: hr * 0.47, a0: 1.3, a1: PI * 2 - 1.3, off: 0.004, na: 24, ny: 1 }), tr, MF);
  if (eqh && eqh.trim && tier >= 3) { // crest for the best makes: wings at the hinges, a stone on the brow
    for (const s of [-1, 1]) for (let i = 0; i < (tier >= 4 ? 4 : 3); i++) add(slab([[0, 0], [0.018, 0.02], [0.105 - i * 0.016, 0.075 - i * 0.02], [0.125 - i * 0.02, 0.066 - i * 0.022], [0.075 - i * 0.01, 0.03 - i * 0.014], [0.012, -0.014]].map(([z, y]) => [z, y]), 0.004, 0.002).rotateY(H + s * 0.24).translate(s * (R + 0.024 + i * 0.003), hc + hr * 0.16 - i * 0.012, hr * 0.06), i % 2 ? lt : tr, { ...M, ot: 0.5 });
    const p = [0, hc + hr * 0.55, R * 1.05 + 0.022]; add(at(new THREE.OctahedronGeometry(0.017, 1), ...p, -0.3, 0, 0, 0.85, 1.3, 0.7), eqh.gem || '#d59bff', { glow: 0.6, m: 'crystal', outline: false }); add(at(torus(0.019, 0.0036, 4, 14), p[0], p[1], p[2] - 0.003, -0.3, 0, 0, 0.9, 1.25, 1), tr, MF);
  }
  if (sp.horns) for (const s of [-1, 1]) { const pts = [[s * hr * 0.92, hc + hr * 0.5, 0], [s * hr * 1.5, hc + hr * 0.78, -hr * 0.1], [s * hr * 1.82, hc + hr * 1.35, -hr * 0.22], [s * hr * 1.62, hc + hr * 2.05, -hr * 0.1]]; add(tube(pts, (t) => 0.042 * Math.pow(1 - t, 0.75) + 0.002, 9, { n: 16 }), sp.horns, { m: 'bone' }); for (let i = 0; i < 4; i++) { const t = 0.06 + i * 0.12, c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.5), p = c.getPointAt(t), d = c.getTangentAt(t), g = torus(0.042 * Math.pow(1 - t, 0.75) + 0.002, 0.0045, 4, 14); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d)); g.translate(p.x, p.y, p.z); add(g, i ? lightOf(sp.horns, 0.1) : tr, { m: i ? 'bone' : 'metal', ot: 0.35, fine: i > 0 }); } }
  if (sp.plume) { add(at(cyl(0.013, 0.017, 0.05, 10), 0, hc + hr * 1.16, -hr * 0.12, -0.2), tr, { ...M, ot: 0.5 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const t = i / 5; add(lock([[(r - 1) * 0.012, hc + hr * 1.3, -hr * 0.12], [(r - 1) * 0.03, hc + hr * (1.95 - t * 0.22), -hr * (0.1 + t * 0.55)], [(r - 1) * 0.036, hc + hr * (1.75 - t * 0.6), -hr * (0.8 + t * 0.7)], [(r - 1) * 0.026, hc + hr * (1.0 - t * 0.55), -hr * (1.2 + t * 0.62)]], 0.026, (p) => V(0, hc + hr * 0.8, p.z * 0.4), { n: 8, thick: 0.5 }), (i + r) % 2 ? sp.plume : shadeOf(sp.plume, 0.1), { m: 'hair', ot: 0.55 }); } }
}

// a shield's board: half width hw(v) and height y(u, v) (u -1..1 across, v 0 bottom .. 1 top), bulging forward (+z) by k
function board(y0, y1, hw, k, th, o = {}) {
  const nu = o.nu || 12, nv = o.nv || 14, pos = [], idx = [], top = o.top || (() => 0), Z = (u, v) => k * (1 - u * u) + (o.kv || 0) * (1 - Math.pow(v * 2 - 1, 2));
  const P = (u, v, d) => { const w = hw(v); return [u * w, y0 + (y1 - y0) * v + top(u) * Math.max(0, (v - 0.8) / 0.2), Z(u, v) - d]; };
  for (const d of [0, th]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...P((i / nu) * 2 - 1, j / nv, d));
  const w = nu + 1, N = w * (nv + 1); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, N + a, N + a + w, N + a + 1, N + a + 1, N + a + w, N + a + w + 1); }
  const e = (a, b) => idx.push(a, N + a, b, b, N + a, N + b); for (let i = 0; i < nu; i++) { e(i + 1, i); e(nv * w + i, nv * w + i + 1); } for (let j = 0; j < nv; j++) { e(j * w, (j + 1) * w); e((j + 1) * w + nu, j * w + nu); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.P = P; return g;
}
// seen from the outside, the face is towards +x of the bone; tier (0-4): the make
export function buildShield(B, bone, s) {
  const c = s.color || '#6a4a32', m = s.metal || '#a9b0bb', t = s.tier ?? (s.type === 'tower' ? 4 : s.type === 'kite' ? 2 : 0), md = dim(m, 0.24), ml = lightOf(m, 0.2);
  const S = (g, col, o) => B.add(bone, g.rotateY(H), col, o), nd = (x, y, z, r = 0.0062) => S(at(stud(r), x, y, z), ml, MF); // built facing +z
  const strap = (y0, y1, z) => { for (const y of [y0, y1]) { S(at(torus(0.036, 0.0075, 5, 14, PI), 0, y, z, 0, H, H).rotateX(0), '#4a3226', { m: 'leather', ot: 0.5 }); for (const k of [-1, 1]) S(at(stud(0.006), 0, y + k * 0.036, z - 0.002), m, MF); } };
  if (s.type === 'round' || !s.type) {
    const R = 0.172, dome = (r) => 0.034 * (1 - Math.pow(r / R, 2)), n = 7, wood = (i) => (i % 3 === 0 ? shadeOf(c, 0.1) : i % 3 === 1 ? c : lightOf(c, 0.07));
    for (let i = 0; i < n; i++) { const x0 = -R + (2 * R * i) / n + 0.0012, x1 = -R + (2 * R * (i + 1)) / n - 0.0012, h = (x) => Math.sqrt(Math.max(0.0004, R * R - x * x)), xs = (u) => lerp(x0, x1, (u + 1) / 2); // planks
      const g = new THREE.BufferGeometry(), pos = [], idx = [], nu = 3, nv = 10; for (const d of [0, 0.016]) for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++) { const x = xs((k / nu) * 2 - 1), y = h(x) * ((j / nv) * 2 - 1); pos.push(x, y, dome(Math.hypot(x, y)) - d); } const w = nu + 1, N = w * (nv + 1); for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const a = j * w + k; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, N + a, N + a + w, N + a + 1, N + a + 1, N + a + w, N + a + w + 1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); S(g, wood(i), { m: 'wood', outline: false }); }
    S(at(cyl(R * 0.985, R * 0.985, 0.012, 28), 0, 0, 0.004, H), shadeOf(c, 0.36), { m: 'wood', outline: false });
    S(at(torus(R, 0.0115, 7, 36), 0, 0, -0.002), m, M); S(at(latheDown([[R * 0.86, 0.0125], [R * 0.87, 0.016], [R * 1.0, 0.008], [R * 1.0, 0.0]], 36), 0, 0, 0, H), md, { ...M, ot: 0.4 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; nd(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, 0.0135); }
    if (t >= 1) for (let i = 0; i < 4; i++) { const a = i * H + PI / 4; S(at(chamf(0.02, R * 0.72, 0.006, 0.002), 0, R * 0.52, 0.026, -0.2).rotateZ(a), md, { ...M, ot: 0.4 }); for (const r of [0.42, 0.72]) nd(Math.cos(a + H) * R * r, Math.sin(a + H) * R * r, dome(R * r) + 0.0075, 0.005); }
    S(at(latheDown([[0.0, 0.034], [0.022, 0.03], [0.038, 0.018], [0.045, 0.002], [0.064, -0.001], [0.066, -0.005]], 24), 0, 0, 0.034, H), m, M); S(at(torus(0.0465, 0.004, 5, 24), 0, 0, 0.037), ml, MF); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; nd(Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.0345, 0.0048); } S(at(cone(0.008, 0.022, 8), 0, 0, 0.074, H), ml, { ...M, ot: 0.4 });
    S(at(chamf(0.026, R * 1.7, 0.01, 0.003), 0, 0, -0.017), shadeOf(c, 0.28), { m: 'wood', ot: 0.5 }); strap(0.055, -0.055, -0.02); return;
  }
  if (s.type === 'holy') { // 神聖剣's shield (v0.6.1): white, edged in gold, a golden sun on its face
    const gold = s.gem || '#ffd36b', hw = (v) => 0.165 * Math.pow(Math.min(1, v / 0.62), 0.62) * (1 - 0.06 * Math.max(0, (v - 0.62) / 0.38)), top = (u) => 0.03 * (1 - Math.abs(u)) - 0.012 * Math.sin(Math.abs(u) * PI), y0 = -0.32, y1 = 0.21, K = 0.034, g = board(y0, y1, hw, K, 0.016, { top, nu: 16, nv: 18, kv: 0.008 }), P = g.userData.P; S(g, c, { m: 'metal' });
    const edge = (e, d, k = 1) => { const pts = []; for (let i = 0; i <= 14; i++) pts.push(V(...P(-e, lerp(1 - (1 - e) * 0.6, 0.015 / e, i / 14), 0))); for (let i = 1; i <= 14; i++) pts.push(V(...P(e, lerp(0.015 / e, 1 - (1 - e) * 0.6, i / 14), 0))); for (let i = 1; i <= 12; i++) pts.push(V(...P(lerp(e, -e, i / 12), 1 - (1 - e) * 0.6, 0))); return tube(pts.map((p) => p.add(V(0, 0, d))), () => 0.0095 * k, 6, { n: 74, flat: 0.8 }); };
    S(edge(1, -0.006), m, { ...M, ot: 0.6 }); S(edge(0.84, 0.0015, 0.34), m, MF); S(edge(0.78, 0.001, 0.22), lightOf(m, 0.2), MF);
    const cy = -0.0, cz = K + 0.008; S(at(latheDown([[0.0, 0.02], [0.03, 0.016], [0.047, 0.006], [0.054, 0.0], [0.056, -0.006]], 28), 0, cy, cz, H), gold, { glow: 0.25, m: 'metal' }); S(at(torus(0.06, 0.0065, 6, 30), 0, cy, cz - 0.002), m, { ...M, ot: 0.4 }); S(at(stud(0.018), 0, cy, cz + 0.019, 0, 0, 0, 1, 1, 0.6), '#fff6cf', { glow: 0.8, outline: false });
    for (let k = 0; k < 16; k++) { const a = k * PI / 8, l = k % 4 === 0 ? 0.075 : k % 2 ? 0.026 : 0.045, w2 = k % 2 ? 0.0055 : 0.0085; S(at(slab([[-w2, 0], [w2, 0], [0, l]], 0.004, 0.0015), 0, 0.068, 0).rotateZ(a).translate(0, cy, cz - 0.006 - (k % 4 === 0 ? 0.0035 : 0)), gold, { glow: 0.2, m: 'metal', outline: false }); }
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const v = 0.86 - i * 0.045, p = P(k * (0.36 + i * 0.02), v, -0.003), q = P(k * (0.7 - i * 0.07), v + 0.05 - i * 0.02, -0.003); S(tube([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.006, (p[2] + q[2]) / 2 + 0.001], q], (r) => 0.0038 * (1 - r * 0.7), 5, { n: 5, flat: 0.5 }), m, MF); } // wings above the sun
    { const p = P(0, 0.12, -0.004); S(at(new THREE.OctahedronGeometry(0.015, 1), p[0], p[1] + 0.02, p[2] + 0.002, 0, 0, 0, 0.9, 1.4, 0.6), '#8fd0ff', { glow: 0.6, m: 'crystal', outline: false }); S(at(torus(0.017, 0.0034, 4, 14), p[0], p[1] + 0.02, p[2], 0, 0, 0, 0.9, 1.35, 1), m, MF); }
    strap(0.06, -0.06, -0.006); return;
  }
  // kite / tower
  const tower = s.type === 'tower', hw = tower ? (v) => 0.158 * Math.pow(Math.min(1, v / 0.3), 0.42) : (v) => 0.15 * Math.pow(Math.min(1, v / 0.66), 0.72) * (1 - 0.05 * Math.max(0, (v - 0.66) / 0.34)), y0 = tower ? -0.36 : -0.29, y1 = tower ? 0.25 : 0.18, K = tower ? 0.045 : 0.036, top = tower ? (u) => 0.022 * (1 - u * u) : (u) => 0.022 * Math.pow(1 - Math.abs(u), 0.8);
  const g = board(y0, y1, hw, K, 0.016, { top, nu: 16, nv: 18 }), P = g.userData.P; S(g, c, { m: tower ? 'metal' : 'leather' });
  const edge = (e, d, k, col, o) => { const pts = [], v1 = 1 - (1 - e) * 0.5; for (let i = 0; i <= 14; i++) pts.push(V(...P(-e, lerp(v1, 0.012 + (1 - e) * 0.35, i / 14), 0))); for (let i = 1; i <= 14; i++) pts.push(V(...P(e, lerp(0.012 + (1 - e) * 0.35, v1, i / 14), 0))); for (let i = 1; i <= 12; i++) pts.push(V(...P(lerp(e, -e, i / 12), v1, 0))); S(tube(pts.map((p) => p.add(V(0, 0, d))), () => 0.0092 * k, 6, { n: 74, flat: 0.85 }), col, o); };
  edge(1, -0.006, 1, m, { ...M, ot: 0.6 }); edge(0.85, 0.001, 0.36, t >= 3 ? ml : md, MF);
  for (const u of [-1, 1]) for (let i = 0; i < 6; i++) { const p = P(u * 0.925, 0.2 + i * 0.145, 0); nd(p[0], p[1], p[2] + 0.001, 0.0055); } for (const u of [-0.55, 0, 0.55]) { const p = P(u, 0.965, 0); nd(p[0], p[1], p[2] + 0.001, 0.0055); }
  // the bars: an upright rib and a cross bar following the curve, a boss (with a stone on the better makes) where they meet
  const rib = []; for (let i = 0; i <= 10; i++) rib.push(V(...P(0, lerp(0.05, 0.97, i / 10), -0.003))); S(tube(rib, () => 0.0135, 6, { n: 14, flat: 0.5 }), m, { ...M, ot: 0.4 }); const vb = tower ? 0.6 : 0.66, bar = []; for (let i = 0; i <= 10; i++) bar.push(V(...P(lerp(-0.96, 0.96, i / 10), vb, -0.003))); S(tube(bar, () => 0.0125, 6, { n: 14, flat: 0.5 }), m, { ...M, ot: 0.4 });
  const cp = P(0, vb, 0); S(at(latheDown([[0.0, 0.026], [0.02, 0.023], [0.034, 0.012], [0.04, 0.0], [0.042, -0.006]], 22), cp[0], cp[1], cp[2] + 0.003, H), t >= 3 ? ml : m, { ...M, ot: 0.55 }); S(at(torus(0.0415, 0.0045, 5, 22), cp[0], cp[1], cp[2] + 0.004), md, MF);
  if (s.gem) { S(at(new THREE.OctahedronGeometry(0.02, 1), cp[0], cp[1], cp[2] + 0.028, 0, 0, 0, 1, 1, 0.7), s.gem, { glow: 0.55, m: 'crystal', outline: false }); S(at(torus(0.0205, 0.004, 5, 18), cp[0], cp[1], cp[2] + 0.025), ml, MF); }
  const em = lightOf(c, t >= 4 ? -0.0 : 0.26), ec = t >= 4 ? m : em; // emblems in the quarters
  for (const k of [-1, 1]) {
    { const p = P(k * 0.5, tower ? 0.82 : 0.84, -0.001); S(at(slab([[0, 0.022], [0.008, 0.007], [0.022, 0], [0.008, -0.007], [0, -0.022], [-0.008, -0.007], [-0.022, 0], [-0.008, 0.007]], 0.003, 0.0012), 0, 0, 0, 0, k * 0.24).translate(...p), ec, { ...MF, m: t >= 3 ? 'metal' : 'leather' }); }
    for (let i = 0; i < 3; i++) { const v = (tower ? 0.42 : 0.5) - i * 0.085, p = P(k * 0.16, v - 0.05, -0.002), q = P(k * (0.72 - i * 0.1), v + 0.03, -0.002); S(tube([p, [(p[0] * 1.1 + q[0]) / 2, (p[1] + q[1]) / 2 - 0.007, (p[2] + q[2]) / 2 + 0.001], q], () => 0.0044, 5, { n: 5, flat: 0.45 }), ec, { ...MF, m: t >= 3 ? 'metal' : 'leather' }); }
  }
  if (tower) for (const v of [0.13, 0.86]) { const b2 = []; for (let i = 0; i <= 10; i++) b2.push(V(...P(lerp(-0.96, 0.96, i / 10), v, -0.002))); S(tube(b2, () => 0.0095, 5, { n: 12, flat: 0.5 }), md, { ...M, ot: 0.35 }); }
  for (const x of [-0.05, 0.05]) S(at(chamf(0.018, tower ? 0.4 : 0.28, 0.008, 0.002), x, tower ? -0.03 : 0.0, K * 0.86 - 0.021), shadeOf(tower ? '#6a5a4a' : c, 0.3), { m: 'wood', ot: 0.4 }); strap(0.06, -0.06, K * 0.8 - 0.022);
}
