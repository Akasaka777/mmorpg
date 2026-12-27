// Head: the back of the head (skull and ears), the face parts, hair and hats.
import * as THREE from 'three';
import { mixHex, shadeOf, lightOf } from '../../core/util.js';
import { sphere, ellipsoid, torus, warp, at as put, lock } from '../shapes.js';
import { faceTexture, makeFaceMesh, headWarp, faceLight, FACE } from '../face.js';
import { buildHair, FRINGE } from '../hair.js';
import { HATS } from './hats.js';
const PI = Math.PI, H = PI / 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
export { HATS };
export function head(F) {
  const { B, M, sp } = F, { hc, hr } = M, P = sp.parts, f = P.face || {}, skin = sp.skin, hat = P.hat, H1 = hat ? HATS[hat.k] : null, C = { met: '#d6b25a', lea: '#5b4650', ...sp.pal, ...hat }, how = H1 ? H1(F, C, hat) || {} : {}; // (how: { cap: the hair lies flat, noHair, noFace, noEars })
  const add = (g, c, o) => B.add('head', g, c, { noAo: true, ...o });
  if (!how.noFace) {
    const W1 = headWarp(hr, { jaw: M.fem ? 0.95 : f.beard ? 1.16 : 1.04 }), light = faceLight(hr); add(put(warp(sphere(hr, 48, 44), W1), 0, hc, 0), skin, { m: 'skin', ot: 0.75, nrm: (x, y, z) => light(x, y - hc, z) });
    const tex = faceTexture({ skin, eyes: f.eyes, female: M.fem, style: f.style, mouth: f.mouth, brow: P.hair ? mixHex(P.hair.color, '#5a3448', 0.5) : '#5a4458', stubble: !!f.beard || undefined, fringe: P.hair && !how.noHair ? FRINGE[P.hair.style] : undefined });
    B.attach('head', () => makeFaceMesh(tex, hr * 1.006, [0, hc, 0], { ...FACE, seg: 34, warp: W1, light }));
    if (!how.noEars) for (const s of [-1, 1]) { add(put(warp(ellipsoid(hr * 0.1, hr * 0.235, hr * 0.15, 12, 10), (x, y, z) => [x, y, z * (y < 0 ? 1 + y / hr * 1.6 : 1)]), s * hr * 0.975, hc - hr * 0.06, -hr * 0.06, 0, s * 0.3, s * -0.12), skin, { m: 'skin', ot: 0.7 }); add(put(torus(hr * 0.115, hr * 0.022, 4, 12, PI * 1.35), s * hr * 1.055, hc - hr * 0.02, -hr * 0.05, 0, s * (H + 0.3), 0.9), mixHex(skin, '#a8564a', 0.45), { m: 'skin', fine: true }); }
    if (f.beard) beard(add, f.beard, hc, hr);
  }
  if (P.hair && P.hair.style !== 'bald' && !how.noHair) buildHair(B, { hair: P.hair, braid: P.hair.braid, hairTie: P.hair.tie, F }, hc, hr, how.cap);
}
function beard(add, c, hc, hr) {
  const dk = shadeOf(c, 0.12), ax = (p) => V(0, p.y, -hr * 0.2);
  add(put(warp(ellipsoid(hr * 0.74, hr * 0.5, hr * 0.5, 16, 12), (x, y, z) => [x * (y < 0 ? 1 + y / hr * 0.5 : 1), y, z]), 0, hc - hr * 0.66, hr * 0.34), dk, { m: 'hair' });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7 - r; i++) { const a = (i - (6 - r) / 2) * (0.34 - r * 0.03), l = 0.32 + 0.2 * Math.cos(a * 1.4) - r * 0.06; add(lock([[Math.sin(a) * hr * 0.88, hc - hr * (0.42 + r * 0.16), Math.cos(a) * hr * 0.86 - hr * 0.04], [Math.sin(a) * hr * 0.8, hc - hr * (0.72 + r * 0.14), Math.cos(a) * hr * 0.95 - hr * 0.03], [Math.sin(a) * hr * 0.5, hc - hr * (0.78 + l + r * 0.12), Math.cos(a) * hr * 0.84]], hr * 0.17, ax, { n: 5 }), (i + r) % 2 ? c : lightOf(c, 0.05), { m: 'hair', ot: 0.5 }); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) add(lock([[s * hr * 0.02, hc - hr * (0.39 + k * 0.05), hr * 1.0], [s * hr * 0.26, hc - hr * (0.4 + k * 0.05), hr * 0.98], [s * hr * 0.52, hc - hr * (0.56 + k * 0.08), hr * 0.8]], hr * 0.085, ax, { n: 5, thick: 0.6 }), k ? c : dk, { m: 'hair', ot: 0.55 });
}
