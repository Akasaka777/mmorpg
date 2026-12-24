// Scabbards / carry points for sheathed weapons. Every weapon type has its own carry spot:
//   sword / katana / rapier: left hip (cross draw)   dagger: across the small of the back
//   mace (and other hafted weapons): head down at the right hip   great sword: diagonal on the back
//   spear / staff: diagonal on the back, head over the right shoulder
// v0.6.1: some types can be carried elsewhere (o.pos, chosen in the equipment screen): a one-handed sword slung across
// the back (hilt over the right shoulder; 二刀流: both, crossed), a dagger at the left hip
// The 'sheath' bone sits where the weapon's grip centre rests; the weapon bone is re-parented onto it when sheathed.
import * as THREE from 'three';
import { cyl, cone, torus, rbox, at, chamf, ellipsoid, lathe, slab, tube, warp } from './shapes.js';
import { weaponLength } from './weapons3d.js';
import { shadeOf, lightOf, mixHex } from '../core/util.js';

const KIND = { sword: 'hipL', katana: 'hipL', rapier: 'hipL', dagger: 'back', mace: 'hipR', hammer: 'hipR', axe: 'hipR', club: 'hipR', great: 'backX', cursed: 'backX', spear: 'backS', staff: 'backS' };
export function sheathKind(type, pos) {
  if (pos === 'back' && type === 'sword') return 'backD';
  if (pos === 'hip' && type === 'dagger') return 'hipL';
  return KIND[type] || 'hipL';
}

const V = (x, y, z) => new THREE.Vector3(x, y, z), H = Math.PI / 2, lerp = (a, b, t) => a + (b - a) * t;
// orientation whose +Y is the blade direction and whose +Z follows zHint
function basis(yv, zHint) {
  const Y = yv.clone().normalize(); const Z = zHint.clone().sub(Y.clone().multiplyScalar(zHint.dot(Y))).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}

// dims: { wp (pelvis half width), T (torso), sh (shoulder half width), fz (chest half depth), W (bulk) }
export function buildSheath(B, w, dims, o = {}) {
  const type = w.type || 'sword', kind = sheathKind(type, o.pos), L = weaponLength(w), alt = kind !== sheathKind(type) ? o.pos : '';
  const { wp, T, sh, fz } = dims, cape = !!o.cape; // (on the back: close along it, standing off further where a cape hangs between)
  const leather = o.leather || '#4a3326', fit = w.hilt || '#c79a3e';
  let parent, grip, d, zHint, ins, hold = 0, mouth = null, seat = -1;
  if (kind === 'hipL') {
    parent = 'hips'; zHint = V(-1, 0, 0);
    d = type === 'katana' ? V(0.1, -0.55, -0.83) : type === 'rapier' ? V(0.12, -0.72, -0.68) : V(0.12, -0.8, -0.58);
    const g = type === 'katana' ? 0.065 : type === 'rapier' ? 0.09 : 0.085;
    const m = type === 'katana' ? V(wp * 1.15 + 0.025, 0.065, 0.07) : V(wp * 1.2 + 0.03, 0.055, 0.045);
    d.normalize(); grip = m.clone().addScaledVector(d, -g); ins = L * 0.55; mouth = g + 0.02;
  } else if (kind === 'back') {
    parent = 'hips'; zHint = V(0, 0, -1); d = V(0.96, -0.28, 0).normalize();
    grip = V(-wp * 1.05, 0.05, -(wp * 0.9 + 0.045)); ins = L * 0.6; mouth = 0.07;
  } else if (kind === 'hipR') {
    parent = 'hips'; zHint = V(0, 0, 1); d = V(-0.16, -0.9, -0.42).normalize();
    grip = V(-(wp * 1.2 + 0.045), 0.045, 0.03); ins = 0.16;
  } else if (kind === 'backD') { // a one-handed sword slung across the back: hilt behind the right shoulder, tip at the left hip
    parent = 'chest'; zHint = V(0, 0, 1); d = V(0.42, -0.89, cape ? -0.12 : -0.06).normalize();
    const g = 0.085; grip = V(-sh * 0.82, T * 0.66 + 0.02, -(fz + (cape ? 0.055 : 0.043) + (o.mirror ? 0.04 : 0))).addScaledVector(d, -g); ins = L * 0.42; mouth = g + 0.02; // (the left hand's sword lies on top: the two cross)
  } else if (kind === 'backX') {
    parent = 'chest'; zHint = V(0, 0, 1); d = V(0.36, -0.91, cape ? -0.2 : -0.03).normalize();
    grip = V(-sh * 1.05, T * 0.62 + 0.06, -(fz + 0.06)); ins = 0.3;
  } else { // backS: head up over the right shoulder, the shaft's middle on the middle of the back
    parent = 'chest'; zHint = V(0, 0, 1); d = V(-0.36, 0.92, cape ? -0.12 : -0.05).normalize();
    const bot = type === 'staff' ? -0.55 : -0.6, top = type === 'staff' ? L + 0.16 : L + 0.3, mid = (bot + top) / 2;
    grip = V(0.0, T * 0.25, -(fz + 0.055)).addScaledVector(d, -mid); ins = 0.2; hold = mid + 0.28; seat = 1;
  }
  // o.mirror: the same carry on the other side (二刀流: the left hand's sword at the right hip, drawn across the body)
  if (o.mirror) { for (const v of [d, zHint, grip]) v.x = -v.x; }
  const q = basis(d, zHint), bone = o.bone || 'sheath';
  B.bone(bone, parent, [grip.x, grip.y, grip.z]);
  // geometry is authored in the sheathed weapon's own frame (grip at origin, blade along +Y)
  const put = (g, col, opt) => { g.applyQuaternion(q); B.add(bone, g, col, opt); };
  const LE = { m: 'leather', ot: 0.6 }, LF = { m: 'leather', fine: true }, ME = { m: 'metal', ot: 0.6 }, MF = { m: 'metal', fine: true }, dark = shadeOf(leather, 0.16), fitL = lightOf(fit, 0.18), fitD = mixHex(fit, '#2a2230', 0.28);
  // a strap across the body in short pieces that follow the chest: from the right shoulder to the left hip (side -1: the other way)
  const baldric = (w0, side, lift, front) => {
    const n = 7, A = (t, back) => { const x = lerp(-sh * 0.62, sh * 0.72, t) * side, y = lerp(T * 0.55, -T * 0.09, t), k = Math.sqrt(Math.max(0.12, 1 - Math.pow(x / (sh * 1.02), 2))), dep = y > T * 0.44 ? 1 - (y - T * 0.44) / (T * 0.3) : 1; return V(x, y, (back ? -(fz * 1.02) : fz * 1.04) * k * dep + (back ? -(0.012 + lift) : 0.012 + lift)); };
    for (const back of front ? [0, 1] : [1]) for (let i = 0; i < n; i++) {
      const p0 = A(i / n, back), p1 = A((i + 1.12) / n, back), dd = p1.clone().sub(p0), mid = p0.clone().add(p1).multiplyScalar(0.5), qq = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dd.clone().normalize());
      const piece = (g, c, op) => { g.applyQuaternion(qq); g.translate(mid.x, mid.y, mid.z); B.add('chest', g, c, op); };
      piece(chamf(w0, dd.length(), 0.01, 0.0025), shadeOf(leather, 0.05), LE); for (const e of [-1, 1]) piece(new THREE.BoxGeometry(0.0022, dd.length(), 0.0125).translate(e * (w0 / 2 - 0.004), 0, 0), lightOf(leather, 0.22), LF);
      if (!back && i === 2) { piece(at(torus(w0 * 0.62, 0.0038, 4, 4), 0, 0, 0.007, 0, 0, Math.PI / 4), fit, MF); piece(chamf(w0 * 0.9, 0.006, 0.006, 0.0015).translate(0, 0, 0.009), fitL, MF); }
    }
  };
  if (kind === 'hipL' || kind === 'back' || kind === 'backD') {
    const katana = type === 'katana', rapier = type === 'rapier', dagger = type === 'dagger';
    const g0 = katana ? 0.06 : rapier ? 0.09 : dagger ? 0.055 : 0.08, y1 = L + (rapier ? 0.11 : katana ? 0.09 : 0.03);
    const hw = katana ? 0.033 : rapier ? 0.02 : dagger ? 0.036 : Math.max(0.03, (w.width || 0.038)) + 0.013;
    const th = katana ? 0.018 : rapier ? 0.014 : 0.019, len = y1 - g0, xo = katana ? -0.004 : 0;
    const body = katana ? (w.saya || '#26222c') : leather, tip = rapier ? 0.55 : 0.8, wAt = (y) => lerp(1, tip, (y - g0) / len);
    const ring = (y, h, k, c, op) => put(at(cyl(k, k, h, 14), xo, y, 0, 0, 0, 0, hw * wAt(y), 1, th), c, op);
    // body: a flattened tube with a ridge down the middle
    put(at(warp(cyl(tip, 1, len, 16), (x, y, z) => [x, y, z * (katana ? 1 : 1 + 0.16 * Math.exp(-(x * x) / 0.04))]), xo, g0 + len / 2, 0, 0, 0, 0, hw, 1, th), body, { m: katana ? 'wood' : 'leather', ot: 0.8 });
    if (katana) {
      ring(g0 + 0.016, 0.03, 1.1, lightOf(body, 0.14), { m: 'bone', ot: 0.5 }); ring(g0 + 0.034, 0.005, 1.14, fit, MF); // koiguchi
      const cord = w.wrap || '#e8e2d0', yk = g0 + 0.11; put(at(torus(0.012, 0.0055, 5, 12), xo - hw * 1.0, yk, 0, 0, 0, 0), lightOf(body, 0.12), { m: 'bone', ot: 0.45 });
      for (let i = 0; i < 5; i++) ring(yk + 0.034 + i * 0.0095, 0.0085, 1.09 + (i % 2) * 0.03, i % 2 ? cord : shadeOf(cord, 0.12), { m: 'cloth', ot: i % 2 ? 0 : 0.35, fine: i % 2 > 0 }); // the sageo wound round the scabbard, its ends hanging
      put(tube([[xo - hw * 1.05, yk, 0], [xo - hw * 1.75, yk + 0.02, 0.012], [xo - hw * 1.3, yk + 0.04, 0.012]], () => 0.0048, 5, { n: 6 }), cord, { m: 'cloth', ot: 0.4 });
      for (const k of [0.012, -0.004]) put(tube([[xo - hw * 1.1, yk + 0.05, k], [xo - hw * 1.8, yk + 0.09, k + 0.006], [xo - hw * 1.55, yk + 0.15 + k, k]], () => 0.0044, 5, { n: 6 }), shadeOf(cord, 0.08), { m: 'cloth', ot: 0.4 });
      ring(y1 - 0.012, 0.036, 1.1, lightOf(body, 0.14), { m: 'bone', ot: 0.5 }); put(at(ellipsoid(1.08, 0.016, 1.08, 14, 8), xo, y1 + 0.004, 0, 0, 0, 0, hw * tip, 1, th), fit, ME); ring(g0 + len * 0.62, 0.006, 1.06, fit, MF);
    } else {
      // throat with a rolled lip, two suspension bands with rings, a shaped chape; stitches down the edge
      const c0 = fit; ring(g0 + 0.024, 0.045, 1.12, c0, ME); ring(g0 + 0.003, 0.007, 1.2, fitL, { ...ME, ot: 0.45 }); ring(g0 + 0.046, 0.004, 1.17, fitL, MF);
      for (const s of [-1, 1]) put(at(slab([[-0.4, 0], [0.4, 0], [0, 0.03]].map(([a, b]) => [a * hw * 1.4, b]), 0.004, 0.0012), 0, g0 + 0.048, s * (th * 1.16 + 0.0005)), c0, MF);
      const bands = dagger ? [0.42] : [0.2, 0.46]; for (const k of bands) { const y = g0 + len * k; ring(y, 0.022, 1.1, fitD, { ...ME, ot: 0.45 }); for (const e of [-1, 1]) ring(y + e * 0.0115, 0.0035, 1.15, fit, MF); put(at(torus(0.0095, 0.0026, 5, 12), hw * wAt(y) * 1.12 + 0.006, y, 0, 0, 0, 0), fitL, MF); }
      for (let i = 0; i < Math.floor(len / 0.034); i++) { const y = g0 + 0.07 + i * 0.034; if (y > y1 - 0.07 || bands.some((k) => Math.abs(y - g0 - len * k) < 0.02)) continue; for (const s of [-1, 1]) put(at(new THREE.BoxGeometry(0.0026, 0.015, 0.003), s * hw * wAt(y) * 0.74, y, th * wAt(y) * 0.82, 0, 0, 0), lightOf(leather, 0.34), LF); }
      if (!rapier && !dagger) for (let i = 0; i < 3; i++) { const y = g0 + len * (0.6 + i * 0.09); put(at(slab([[0, 0.014], [hw * 0.34, 0], [0, -0.014], [-hw * 0.34, 0]], 0.003, 0.001), 0, y, th * wAt(y) * 1.18), i === 1 && w.gem ? w.gem : fitD, i === 1 && w.gem ? { glow: 0.4, outline: false } : MF); }
      const kt = rapier ? 0.6 : 0.82; put(at(cone(1, 0.07, 14), xo, y1 + 0.02, 0, 0, 0, 0, hw * kt, 1, th), fit, ME); ring(y1 - 0.02, 0.04, 1.09, fit, { ...ME, ot: 0.5 }); ring(y1 - 0.042, 0.005, 1.17, fitL, MF); put(at(ellipsoid(0.008, 0.008, 0.008, 8, 6), xo, y1 + 0.056, 0), fitL, { ...ME, ot: 0.4 });
    }
    // hanger: a short strap from the belt to the throat
    const top = new THREE.Vector3(0, g0 + 0.03, 0).applyQuaternion(q).add(grip);
    const hang = (x, y, z, h, w1) => { const r = kind === 'back' ? 0 : H * (x > 0 ? 1 : -1); const put2 = (g, c, op) => B.add(parent, g.rotateY(kind === 'back' ? Math.PI : r).translate(x, y, z), c, op); put2(chamf(w1, h, 0.012, 0.003), dark, LE); put2(at(torus(w1 * 0.42, 0.0032, 4, 4), 0, h * 0.12, 0.0075, 0, 0, Math.PI / 4), fit, MF); for (const e of [-1, 1]) put2(new THREE.BoxGeometry(0.002, h * 0.92, 0.0135).translate(e * (w1 / 2 - 0.004), 0, 0), lightOf(leather, 0.24), LF); };
    if (kind === 'backD') { // a baldric from the right shoulder to the left hip (the left hand's: the other way, the two crossing), and two bands round the scabbard
      baldric(0.032, o.mirror ? -1 : 1, o.mirror ? 0.009 : 0, (o.outfit || '') !== 'leather' || o.mirror);
      for (const k of [0.1, 0.62]) { const y = g0 + len * k; put(at(rbox(hw * 2 + 0.03, 0.03, th * 2 + 0.012, 0.006), xo, y, 0), shadeOf(leather, 0.12), LE); put(at(torus(0.014, 0.0032, 4, 4), 0, y, -(th + 0.009), 0, 0, Math.PI / 4), fit, MF); }
    } else hang(top.x - (kind === 'back' ? 0 : o.mirror ? -0.004 : 0.004), top.y + 0.025, top.z, 0.07, 0.03);
    if (kind === 'back') { const t2 = new THREE.Vector3(0, g0 + len * 0.7, 0).applyQuaternion(q).add(grip); hang(t2.x, t2.y + 0.03, t2.z, 0.07, 0.026); }
  } else if (kind === 'hipR') { // a ring on a belt loop, just under the grip
    const yr = Math.min(0.13, L * 0.3); put(at(torus(0.03, 0.007, 6, 18), 0, yr, 0, Math.PI / 2), fit, ME);
    const top = new THREE.Vector3(0, yr, 0).applyQuaternion(q).add(grip), h = Math.max(0.04, 0.06 - top.y);
    B.add('hips', at(rbox(0.012, h, 0.03, 0.005), top.x + 0.03, (top.y + 0.06) / 2, top.z), dark, LE); B.add('hips', at(new THREE.OctahedronGeometry(0.006, 1), top.x + 0.022, (top.y + 0.06) / 2 + h * 0.25, top.z), fit, MF); B.add('hips', at(rbox(0.018, 0.034, 0.038, 0.005), top.x + 0.03, 0.062, top.z), shadeOf(leather, 0.05), LE);
  } else {
    // a leather harness: a strap from the right shoulder to the left hip, front and back, and loops holding the weapon
    baldric(0.036, 1, 0.002, (o.outfit || '') !== 'leather');
    // a leather band from each loop to the back it hangs on (the loops stand off the body: room for the hilt and for a cape)
    const tie = (y, w1) => { const a = d.clone().multiplyScalar(y).add(grip), e = V(Math.max(-sh * 0.5, Math.min(sh * 0.5, a.x)), Math.max(-T * 0.4, Math.min(T * 0.4, a.y)), -fz * 0.72), v = e.clone().sub(a), g = chamf(w1, v.length(), 0.014, 0.003).applyQuaternion(basis(v, V(1, 0, 0))); g.translate((a.x + e.x) / 2, (a.y + e.y) / 2, (a.z + e.z) / 2); B.add(parent, g, shadeOf(leather, 0.12), LE); };
    if (kind === 'backX') {
      for (const y of [0.24, 0.52]) { tie(y, 0.05); put(at(rbox(0.24, 0.045, 0.05, 0.012), 0, y, 0), leather, LE); for (const e of [-1, 1]) put(at(new THREE.BoxGeometry(0.232, 0.003, 0.0515), 0, y + e * 0.017, 0), lightOf(leather, 0.24), LF); put(at(chamf(0.052, 0.052, 0.056, 0.006), 0, y, 0), fit, { ...ME, ot: 0.4 }); for (const x of [-0.095, 0.095]) for (const z of [-1, 1]) put(at(new THREE.OctahedronGeometry(0.0075, 1), x, y, z * 0.025), fitL, MF); put(at(torus(0.017, 0.0032, 4, 14), 0, y, -0.0285), fitL, MF); }
    } else {
      for (const k of [-0.32, 0.18]) { const y = hold - 0.28 + k; tie(y, 0.034); put(at(lathe([[0.022, -0.018], [0.031, -0.017], [0.032, 0.017], [0.022, 0.018]], 14), 0, y, 0), leather, LE); for (const e of [-1, 1]) put(at(torus(0.032, 0.0022, 4, 16), 0, y + e * 0.012, 0, Math.PI / 2), lightOf(leather, 0.24), LF); put(at(torus(0.012, 0.0032, 4, 4), 0, 0, 0.033, 0, 0, Math.PI / 4).translate(0, y, 0), fit, MF); }
    }
  }
  return { kind, alt, parent, q: [q.x, q.y, q.z, q.w], ins, seat, hold, mouth, len: L };
}
