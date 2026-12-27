// The figure under the clothes (v0.10): trunk, arms, legs and feet as smooth surfaces S(x, y, off) = the point at the angle x and the
// height / length y, `off` metres above the skin. Skin, underwear and every garment are cut from these same surfaces (sheet), which is
// what lets any upper body, lower body, pair of gloves, shoes and hat be worn with any other.
import * as THREE from 'three';
import { curve } from '../shapes.js';
import { smoothstep } from '../../core/util.js';
const PI = Math.PI;
export const lerp = (a, b, t) => a + (b - a) * t;

// all measures of a figure (sp.body = the lengths of its bones); frames: trunk = the hips' (y up), arm = its joint's (t metres down), leg = the hip joint's
export function metrics(sp) {
  const b = sp.body, W = sp.bulk || 1, fem = !!sp.female, HJ = 0.03, FH = 0.06, L1 = b.thigh, L2 = b.shin - FH - HJ, hipY = L1 + L2 + FH + HJ, T = b.torso, lr = b.legR || 0.06, hx = lr * 1.27, ar = b.armR, hs = b.head || 1;
  const sh = b.sh * W * 1.05, shY = T * 0.388, nk = b.neck || 0.04, neckLen = b.neckL || nk * 1.6, hc = 0.135 * hs, hr = 0.145 * hs, waist = b.waist * W, q = (k) => 0.06 + T * k, hipW = hx + lr * (fem ? 1.06 : 1.0);
  const M = { b, W, fem, HJ, FH, L1, L2, hipY, T, lr, hx, ar, hs, sh, shY, nk, neckLen, hc, hr, waist, q, hipW, U: b.armU, F: b.armF, sc: hipY / 0.765 };
  M.trunk = trunk(M); M.arm = { R: arm(M, -1), L: arm(M, 1) }; M.leg = { R: leg(M, -1), L: leg(M, 1) }; return M;
}

function trunk(M) {
  const { q, waist: w, sh, nk, hipW: hw, fem, T, lr } = M, bk = lr * (fem ? 1.6 : 1.5);
  const X = [[-0.12, 0.0001], [-0.114, hw * 0.42], [-0.094, hw * 0.78], [-0.062, hw * 0.96], [-0.03, hw], [0.01, hw * 0.955], [0.05, lerp(hw, w * 1.12, 0.62)], [q(0.17), w * (fem ? 1.06 : 1.13)], [q(0.32), w * (fem ? 1.08 : 1.15)], [q(0.5), w * (fem ? 1.24 : 1.29)], [q(0.66), sh * (fem ? 0.93 : 0.98)], [q(0.79), sh * (fem ? 0.92 : 0.97)], [q(0.88), sh * 0.85], [q(0.945), sh * 0.64], [q(0.995), nk * 1.62], [q(1.05), nk * 1.24], [q(1.12), nk * 1.12]];
  const F = [[-0.12, 0.0001], [-0.114, bk * 0.32], [-0.09, bk * 0.62], [-0.05, bk * 0.8], [0.0, bk * 0.82], [0.05, w * 0.84], [q(0.2), w * 0.75], [q(0.36), w * (fem ? 0.82 : 0.86)], [q(0.52), w * (fem ? 0.98 : 1.0)], [q(0.7), sh * (fem ? 0.74 : 0.73)], [q(0.83), sh * 0.62], [q(0.92), sh * 0.47], [q(0.99), nk * 1.25], [q(1.05), nk * 1.05], [q(1.12), nk]];
  const Bk = [[-0.12, 0.0001], [-0.114, bk * 0.36], [-0.09, bk * 0.74], [-0.05, bk * 0.97], [-0.015, bk], [0.03, bk * 0.84], [q(0.12), w * 0.8], [q(0.26), w * 0.72], [q(0.42), w * 0.82], [q(0.6), sh * 0.6], [q(0.76), sh * 0.665], [q(0.87), sh * 0.58], [q(0.95), sh * 0.44], [q(1.0), nk * 1.22], [q(1.06), nk * 1.06], [q(1.12), nk]];
  const G = (u, w2) => Math.exp(-u * u / (w2 * w2)), cz = (h) => -0.004 - 0.012 * smoothstep(q(0.86), q(1.08), h);
  let lh = NaN, x, f, bb, sl, k, zh; // (a row of points shares its height: what depends on it is worked out once)
  const S = (a, h, off = 0, flat = 0) => {
    if (h !== lh) { lh = h; x = Math.max(1e-4, curve(X, h)); f = Math.max(1e-4, curve(F, h)); bb = Math.max(1e-4, curve(Bk, h)); sl = (curve(X, h + 0.004) - curve(X, h - 0.004)) / 0.008; k = 1 / Math.sqrt(1 + sl * sl * 0.8); zh = cz(h); }
    const s = Math.sin(a), c = Math.cos(a), d = c > 0 ? f : bb, u = (h - 0.06) / T;
    let px = x * s, pz = d * c; const nx = s / x, nz = c / d, nl = Math.hypot(nx, nz) || 1;
    if (c > 0) { pz += flat ? 0.017 * G(u - 0.7, 0.16) * G(px, 0.085) : fem ? 0.024 * G(u - 0.7, 0.115) * G(Math.abs(px) - 0.043, 0.034) - 0.006 * G(u - 0.72, 0.09) * G(px, 0.016) : 0.005 * G(u - 0.72, 0.1) * G(Math.abs(px) - 0.045, 0.04) - 0.0035 * G(u - 0.7, 0.14) * G(px, 0.012); pz -= 0.003 * G(u - 0.35, 0.2) * G(px, 0.012); }
    else { pz -= 0.005 * G(u - 0.76, 0.12) * G(Math.abs(px) - 0.05, 0.03); pz += 0.005 * G(u - 0.45, 0.32) * G(px, 0.014); }
    return [px + nx / nl * off * k, h - sl * k * off * 0.8, pz + nz / nl * off * k + zh];
  };
  const y1 = 0.06 + 0.23 * T, weigh = (x, y) => (y < y1 ? ['hips', 'spine', smoothstep(0.0, 0.06 + 0.2 * T, y)] : ['spine', 'chest', smoothstep(0.06 + 0.26 * T, 0.06 + 0.62 * T, y)]);
  return { S, weigh, bone: 'hips', W: PI * 2 * M.sh * 0.92, X: (h) => curve(X, h), F: (h) => curve(F, h), B: (h) => curve(Bk, h) };
}

// The arm is one piece from inside the chest over a sloping shoulder down to the wrist. y = way along it in metres (from the joint
// down: the height below the joint), x = angle round it (0 = outwards and up, PI / 2 = front, PI = towards the body)
function arm(M, sd) {
  const { ar: a, U, F, fem } = M, s = sd < 0 ? 'R' : 'L', k = fem ? 0.97 : 1.02;
  const keys = [[-1.6 * a, -1.7, -0.3, 1.36, 0.92, 1], [-0.7 * a, -0.78, -0.27, 1.18, 0.99, 1.04], [0, -0.17, -0.36, 0.8, 1.05 * k, 1.08], [0.5 * a, 0, -0.6, 0.35, 1.07 * k, 1.1], [a, 0.02, -1, 0.1, 1.04 * k, 1.09], [1.6 * a, 0, -1.6, 0, 1.0 * k, 1.07],
    ...[[0.45 * U, 0.95], [0.62 * U, 0.91], [0.86 * U, 0.8], [U, 0.78], [U + 0.1 * F, 0.83], [U + 0.25 * F, 0.88], [U + 0.55 * F, 0.75], [U + 0.86 * F, 0.59], [U + F, 0.56]].filter(([t]) => t > 1.75 * a).map(([t, r]) => [t, 0, -t / a, 0, r, 1.04])];
  const K = [1, 2, 3, 4, 5].map((i) => keys.map((q) => [q[0], q[i]]));
  let lt = NaN, q0, q1, ct, st, q3, q4; const S = (p, t, off = 0) => { if (t !== lt) { lt = t; const th = curve(K[2], t); ct = Math.cos(th); st = Math.sin(th); q0 = curve(K[0], t) * a; q1 = curve(K[1], t) * a - (t > U + F ? t - U - F : 0); q3 = curve(K[3], t) * a; q4 = curve(K[4], t); } const r = q3 + off, c = Math.cos(p) * r; return [sd * (q0 + ct * c), q1 + st * c, Math.sin(p) * r * q4]; };
  const weigh = (x, y) => (-y < U * 0.5 ? ['chest', 'arm' + s, smoothstep(-0.95 * a, 0.6 * a, -y + sd * x)] : ['arm' + s, 'fore' + s, smoothstep(U - 0.6 * a, U + 0.6 * a, -y)]);
  return { S, weigh, sd, s, bone: 'arm' + s, W: PI * 2 * a * 0.9, y0: -1.6 * a, y1: U + F, seam: (x, y) => smoothstep(-0.35 * a, 0.5 * a, -y + sd * x) };
}

// how far what lies t metres below the hip joint follows the thigh (coats use the same, so the leg stays inside them)
export const hipBend = (t) => smoothstep(-0.055, 0.075, t);
// the leg: y = metres below the hip joint, x = angle round it (0 = front, PI / 2 = outwards)
function leg(M, sd) {
  const { lr, L1, L2, fem } = M, s = sd < 0 ? 'R' : 'L', LL = L1 + L2, at = (k, i) => (i ? L1 + L2 * k : L1 * k), t1 = fem ? 1.14 : 1.08;
  const R = [[-0.06, 0.7], [-0.03, 0.95], [at(0.05), t1], [at(0.2), t1 * 0.985], [at(0.55), 0.96], [at(0.86), 0.785], [at(0, 1), 0.745], [at(0.1, 1), 0.735], [at(0.27, 1), 0.79], [at(0.5, 1), 0.69], [at(0.8, 1), 0.5], [at(0.93, 1), 0.46], [LL + 0.02, 0.5]].map(([t, r]) => [t, r * lr]);
  const FR = [[-0.03, 1], [at(0.35), 1.12], [at(0.8), 1.03], [at(0, 1), 1.07], [at(0.14, 1), 0.98], [at(0.4, 1), 0.96], [LL, 1.04]], BK = [[-0.03, 1.1], [at(0.4), 1.08], [at(0.85), 0.98], [at(0, 1), 0.92], [at(0.1, 1), 1.02], [at(0.27, 1), 1.24], [at(0.55, 1), 1.1], [LL, 1.12]], CX = [[0, 0], [at(0.3), 0.05], [at(0, 1), -0.03], [at(0.3, 1), 0.06], [at(0.8, 1), 0], [LL, 0]].map(([t, r]) => [t, r * lr]);
  let lt = NaN, r, kf, kb, cx; const S = (a, t, off = 0) => { if (t !== lt) { lt = t; r = curve(R, t); kf = curve(FR, t); kb = curve(BK, t); cx = curve(CX, t); } const c = Math.cos(a); return [sd * (Math.sin(a) * (r + off) + cx), -t, c * (r * (c > 0 ? kf : kb) + off)]; };
  return { S, sd, s, bone: 'thigh' + s, W: PI * 2 * lr * 0.9, y0: -0.03, y1: LL, R: (t) => curve(R, t), weigh: (x, y) => (y > -0.09 ? ['hips', 'thigh' + s, hipBend(-y)] : ['thigh' + s, 'shin' + s, smoothstep(L1 - lr * 0.62, L1 + lr * 0.62, -y)]) };
}

// ------------------------------------------------------------------ cloth
// A piece cut from a surface: S(x, y, off), x from x0 to x1 (numbers or functions of v = 0..1), y from y0 to y1 (numbers or functions
// of u), nu x nv faces (ys / xs: uneven rows / columns, 0..1), off = a number or a function (x, y) in metres. closed: goes all the way
// round. th: its thickness at open edges; back: its inside is drawn too. uv(x, y) = where it is on the picture. k = 0, 1, 2: how coarse.
const thin = (A, k) => (k ? A.filter((_, i) => i === A.length - 1 || i % (1 << k) === 0) : A), steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n), val = (f, t) => (typeof f === 'function' ? f(t) : f);
export function sheet(o, k = 0) {
  const us = thin(o.xs || steps(o.nu || 24), k), vs = thin(o.ys || steps(o.nv || 12), Math.min(k, o.keep ? 0 : k)), nu = us.length, nv = vs.length, pos = [], uv = [], dim = [], idx = [], offAt = typeof o.off === 'function' ? o.off : () => o.off ?? 0, th = o.th ?? 0.003, closed = !!o.closed;
  const X = us.map((u) => vs.map((v) => lerp(val(o.x0, v), val(o.x1, v), u))), Y = us.map((u) => vs.map((v) => lerp(val(o.y0, u), val(o.y1, u), v)));
  const add = (i, j, d, q) => { const x = X[i][j], y = Y[i][j], p = o.S(x, y, offAt(x, y) - d), t = o.uv ? o.uv(x, y) : [0, 0]; pos.push(p[0], p[1], p[2]); uv.push(t[0], t[1]); dim.push(q + (o.dim ? o.dim(x, y) : 0)); return pos.length / 3 - 1; };
  const grid = (d, q, flip) => { const b = pos.length / 3; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) add(i, j, d, q); for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = b + j * nu + i, c = a + nu; if (flip) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, a + 1, c, a + 1, c + 1, c); } return b; };
  // which way is out
  const m = [nu >> 1, nv >> 1], mi = Math.min(nu - 2, m[0]), mj = Math.min(nv - 2, m[1]), V = (i, j, d = 0) => new THREE.Vector3(...o.S(X[i][j], Y[i][j], offAt(X[i][j], Y[i][j]) + d)), A = V(mi, mj), n = V(mi + 1, mj).sub(A).cross(V(mi, mj + 1).sub(A)), out = V(mi, mj, 0.01).sub(A), flip = o.flip ?? (n.dot(out) < 0);
  const first = grid(0, 0, flip), front = pos.length / 3; if (o.back) grid(th, o.inner ?? 0.5, !flip);
  // rims: a strip from the outside to the inside at every open edge
  const rim = (list, fl) => { const b = pos.length / 3; for (const [i, j] of list) { add(i, j, 0, 0.12); add(i, j, th, 0.45); } for (let e = 0; e < list.length - 1; e++) { const a = b + e * 2; if (fl) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }, row = (j) => us.map((_, i) => [i, j]), col = (i) => vs.map((_, j) => [i, j]);
  const E = o.edges ?? (closed ? 'tb' : 'tblr'); if (E.includes('t')) rim(row(0), flip); if (E.includes('b')) rim(row(nv - 1), !flip); if (E.includes('l')) rim(col(0), !flip); if (E.includes('r')) rim(col(nu - 1), flip);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('dim', new THREE.Float32BufferAttribute(dim, 1)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; if (closed) for (const b of o.back ? [first, front] : [first]) for (let j = 0; j < nv; j++) { const a = b + j * nu, c = a + nu - 1, x = N.getX(a) + N.getX(c), y = N.getY(a) + N.getY(c), z = N.getZ(a) + N.getZ(c), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(c, x / l, y / l, z / l); }
  if (o.nrm) for (let i = 0; i < N.count; i++) { const q = o.nrm(N.getX(i), N.getY(i), N.getZ(i), pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), l = Math.hypot(...q) || 1; N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); }
  return g;
}
// uneven rows: the sharp steps (cuffs, hems, straps) of a piece get their own rows; list = heights between y0 and y1
export function rows(y0, y1, n, list = []) { const S = new Set(steps(n)); for (const y of list) { const t = (y - y0) / (y1 - y0); if (t > 0 && t < 1) S.add(t); } return [...S].sort((a, b) => a - b).filter((t, i, A) => !i || t - A[i - 1] > 1e-4); }
