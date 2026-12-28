// The people of the game (v0.10). An avatar is put together from nine parts and accessories:
//   hair · upper body · lower body · hands · feet · hat · back of the head · face · underwear   + accessories (belts, capes, glasses ...)
// Upper body, lower body, hands, feet and hat are what can be worn and changed; where nothing is worn the underwear and the skin show.
// sp.parts = { hair, upper, lower, hands, feet, hat, face, under, acc: [...] }, each { k: kind, ...colours }; sp.pal = colours shared by all.
import { ModelBuilder } from '../builder.js';
import { buildWeapon } from '../weapons3d.js';
import { buildSheath } from '../sheath.js';
import { metrics } from './body.js';
import { Figure } from './figure.js';
import { under, neck } from './under.js';
import { UPPER } from './upper.js';
import { LOWER } from './lower.js';
import { HANDS, FEET } from './limbs.js';
import { ACC, strap } from './acc.js';
import { head } from './head.js';
import { texSize } from './atlas.js';
import { buildShield } from '../shield.js';

export function buildAvatar(name, sp) {
  const B = new ModelBuilder(name, 'cloth'), M = metrics(sp), P = sp.parts, { b, T, L1, L2, HJ, FH, hipY, hx, sh, shY, neckLen, hc, hr } = M;
  B.bone('root', null, [0, 0, 0]); B.bone('hips', 'root', [0, hipY, 0]);
  for (const [s, side] of [['R', -1], ['L', 1]]) { B.bone('thigh' + s, 'hips', [side * hx, -HJ, 0]); B.bone('shin' + s, 'thigh' + s, [0, -L1, 0]); B.bone('foot' + s, 'shin' + s, [0, -L2, 0]); B.bone('toe' + s, 'foot' + s, [0, -FH + 0.016, 0.085 * M.sc]); }
  B.bone('spine', 'hips', [0, 0.06, 0]); B.bone('chest', 'spine', [0, T * 0.45, 0]); B.bone('neck', 'chest', [0, T * 0.55, 0]); B.bone('head', 'neck', [0, neckLen, 0]);
  for (const [s, side] of [['R', -1], ['L', 1]]) { B.bone('arm' + s, 'chest', [side * sh, shY, 0]); B.bone('fore' + s, 'arm' + s, [0, -b.armU, 0]); B.bone('hand' + s, 'fore' + s, [0, -b.armF, 0]); }
  if (sp.fists) for (const s of ['R', 'L']) if (!(s === 'R' ? sp.weapon : sp.shield || sp.weapon2)) { B.bone('open' + s, 'hand' + s, [0, 0, 0]); B.bone('fist' + s, 'hand' + s, [0, 0, 0]); }
  B.bone('weapon', 'handR', [0, -0.04, 0.005]); if (sp.weapon2) B.bone('weapon2', 'handL', [0, -0.04, 0.005]);
  B.bone('shield', 'foreL', [b.armR * 1.6, -b.armF * 0.45, 0]); B.bone('cape', 'chest', [0, T * 0.5, -0.1 * M.W]); B.bone('tail', 'hips', [0, 0.04, -0.09 * M.W]); B.bone('tail2', 'tail', [0, -0.21, 0]); B.bone('skirt', 'hips', [0, 0.05, 0]);
  const tied = !!P.hair && P.hair.style === 'pony'; B.bone('hair1', 'head', [0, hc + hr * (tied ? 0.5 : 0.35), -hr * (tied ? 1.12 : 0.9)]); B.bone('hair2', 'hair1', [0, -hr * (tied ? 1.25 : 1.6), -hr * 0.12]);

  const F = new Figure(B, sp, M, texSize[sp.texture] || sp.texture || texSize.cast), C = { met: '#d6b25a', lea: '#5b4650', glove: '#4e4250', ...sp.pal }, pal = (g) => ({ ...C, ...g });
  const shd = sp.shield, grip = { R: !!sp.weapon, L: !!(shd || sp.weapon2) };
  neck(F);
  const lo = P.lower ? LOWER[P.lower.k](F, pal(P.lower), P.lower) : {}, up = P.upper ? UPPER[P.upper.k](F, pal(P.upper), { ...P.upper, lower: P.lower, below: lo, hands: P.hands && P.hands.k }) : {};
  const ha = HANDS[P.hands ? P.hands.k : 'bare'](F, pal(P.hands || {}), { ...P.hands, grip }), fe = FEET[P.feet ? P.feet.k : 'bare'](F, pal(P.feet || {}), { ...P.feet, below: lo });
  // what is left open shows the skin and the underwear
  const seg = [], shorts = !P.lower && !up.robe; if (!P.upper) seg.push([M.q(1.1), P.lower ? 0.045 : 0.03]); else { if (up.trunk !== undefined) seg.push([M.q(1.1), up.trunk - 0.02]);  }
  const L0 = lo.leg ?? (shorts ? L1 * 0.5 : -0.03), L3 = fe.leg ?? M.leg.R.y1 + 0.012;
  under(F, { trunk: seg.length > 0, trunks: seg, arm: up.arm === undefined ? M.arm.R.y0 : up.arm < (ha.arm ?? 9) - 0.004 ? up.arm - 0.012 : null, leg: L0 < L3 - 0.01 ? [Math.max(-0.045, L0 - 0.02), L3] : null }, { ...P.under, shorts, q: P.upper ? 0.35 : 1 });
  for (const a of P.acc || []) if (ACC[a.k]) ACC[a.k](F, pal(a), { ...a, up, lo, parts: P });
  head(F, { up });

  if (sp.weapon) buildWeapon(B, 'weapon', sp.weapon); if (sp.weapon2) buildWeapon(B, 'weapon2', sp.weapon2); if (shd) buildShield(B, 'shield', shd);
  let sheath = null, sheath2 = null; const caped = (P.acc || []).some((a) => a.k === 'cape');
  if (sp.sheath && sp.weapon && !up.robe) {
    const wp = M.waist * (M.fem ? 1.06 : 1) + (up.thick || 0), dims = { wp, T, sh, fz: Math.max(M.waist, sh * 0.84) * 0.75 + 0.004 + (up.thick || 0), W: M.W, strap: (c, w, k, lift) => strap(F, c, w, k, (up.off ?? 0.013) + 0.009 + lift, C.met) }, o = { outfit: 'coat', leather: sp.sheathColor || C.lea, cape: caped, pos: sp.sheathPos };
    sheath = buildSheath(B, sp.weapon, dims, o); if (sp.weapon2) sheath2 = buildSheath(B, sp.weapon2, dims, { ...o, bone: 'sheath2', mirror: true });
  }
  F.flush();
  // arms that hang down keep clear of a wide skirt, the tails of a coat and the thighs: how much further out than usual (radians, for the animator)
  let armOut = 0; { const side = (h) => Math.max(M.standsOut ? M.standsOut(h) : 0, h < 0 ? hx + M.lr * 1.1 + 0.012 : 0), ys = 0.06 + T * 0.45 + shY, l0 = b.armU + b.armF, inside = (a) => { for (const t of [l0 - 0.03, l0 + 0.03, l0 + 0.09, l0 + 0.13, l0 + 0.17]) if (sh + Math.sin(0.12 + a) * t - 0.04 < side(ys - Math.cos(0.12 + a) * t)) return true; return false; }; while (armOut < 0.24 && inside(armOut)) armOut += 0.01; }
  const height = hipY + T + neckLen + hc + hr + 0.02, hs = P.hair && P.hair.style;
  return B.build({ rig: 'biped', avatar: true, hipY, thigh: L1, shin: L2, footH: FH, torso: T, sh: b.sh, shoulderY: 0.06 + T * 0.45 + shY, armU: b.armU, armF: b.armF, height, headY: hipY + T + neckLen + hc, headR: hr, hasWeapon: !!sp.weapon, hasWeapon2: !!sp.weapon2, sheath2, weaponType: sp.weapon && sp.weapon.type, weaponLen: sp.weapon ? (sp.weapon.len || 0.8) : 0, longSkirt: !!up.robe, armOut, spec: sp, hairChain: hs === 'pony' || hs === 'long', hasCape: caped, hasTail: !!up.tail, hasSkirt: !!(up.skirt || lo.skirt), sheath });
}
