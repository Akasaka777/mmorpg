// Procedural biped (humanoid) puppet definitions: proportions, layered parts and all their drawings.
import { shadeOf, lightOf, mixHex } from '../core/util.js';
import { INK, INNER } from './paint.js';
import { drawWeapon, weaponBounds } from './weapons.js';

// v0.9: about six and a half heads tall (it was five): a smaller head, longer legs, narrow waist and limbs, at nearly the same height as before.
// neckL = length of the neck (worked out from its radius when it is left out)
export const BODY = {
  hero:     { thigh: 0.42, shin: 0.435, torso: 0.385, sh: 0.116, waist: 0.083, armU: 0.25, armF: 0.235, armR: 0.046, legR: 0.0595, head: 0.79, neck: 0.038, neckL: 0.078 },
  female:   { thigh: 0.41, shin: 0.425, torso: 0.36, sh: 0.099, waist: 0.0705, armU: 0.236, armF: 0.222, armR: 0.0385, legR: 0.0565, head: 0.785, neck: 0.032, neckL: 0.076 },
  burly:    { thigh: 0.385, shin: 0.405, torso: 0.445, sh: 0.166, waist: 0.128, armU: 0.275, armF: 0.25, armR: 0.069, legR: 0.077, head: 0.8, neck: 0.058, neckL: 0.07 },
  thin:     { thigh: 0.42, shin: 0.44, torso: 0.39, sh: 0.11, waist: 0.07, armU: 0.26, armF: 0.25, armR: 0.031, legR: 0.037, head: 0.81, neck: 0.05 },
  golem:    { thigh: 0.25, shin: 0.27, torso: 0.56, sh: 0.25, waist: 0.19, armU: 0.36, armF: 0.36, armR: 0.11, legR: 0.12, head: 0.72, neck: 0.03 },
  hay:      { thigh: 0.24, shin: 0.27, torso: 0.6, sh: 0.23, waist: 0.2, armU: 0.34, armF: 0.4, armR: 0.1, legR: 0.115, head: 0.8, neck: 0.06, neckL: 0.03 },
  stump:    { thigh: 0.13, shin: 0.2, torso: 0.4, sh: 0.2, waist: 0.17, armU: 0.2, armF: 0.24, armR: 0.034, legR: 0.044, head: 0.7, neck: 0.04, neckL: 0.02 }, // (floor 3, v0.18)
  treant:   { thigh: 0.24, shin: 0.3, torso: 0.62, sh: 0.27, waist: 0.2, armU: 0.36, armF: 0.42, armR: 0.085, legR: 0.115, head: 1.0, neck: 0.06, neckL: 0.11 },
  taur:     { thigh: 0.41, shin: 0.46, torso: 0.52, sh: 0.215, waist: 0.135, armU: 0.31, armF: 0.3, armR: 0.078, legR: 0.088, head: 1.12, neck: 0.09, neckL: 0.08 },
  knight:   { thigh: 0.445, shin: 0.47, torso: 0.45, sh: 0.15, waist: 0.105, armU: 0.285, armF: 0.27, armR: 0.061, legR: 0.071, head: 0.77, neck: 0.045, neckL: 0.07 },
  robe:     { thigh: 0.425, shin: 0.44, torso: 0.425, sh: 0.122, waist: 0.092, armU: 0.265, armF: 0.25, armR: 0.05, legR: 0.057, head: 0.8, neck: 0.038, neckL: 0.074 },
};

const SKIN = '#ffe6d6';

// --------------------------------------------------------------- face & hair
function drawEye(p, cx, cy, w, h, iris, o) {
  const white = p.spline([[cx - w * 0.5, cy + h * 0.05], [cx - w * 0.1, cy + h * 0.5], [cx + w * 0.5, cy + h * 0.25], [cx + w * 0.45, cy - h * 0.4], [cx - w * 0.05, cy - h * 0.5], [cx - w * 0.48, cy - h * 0.25]]);
  p.fill(white, '#ffffff');
  const f = p.f; f.save(); f.clip(white);
  const ir = p.ellipse(cx + w * 0.06 * o.look, cy - h * 0.04, w * 0.36, h * 0.47);
  p.fill(ir, iris);
  p.fill(p.ellipse(cx + w * 0.06 * o.look, cy + h * 0.18, w * 0.4, h * 0.22), shadeOf(iris, 0.35));
  p.fill(p.ellipse(cx + w * 0.07 * o.look, cy - h * 0.05, w * 0.17, h * 0.25), shadeOf(iris, 0.55));
  p.fill(p.ellipse(cx + w * 0.06 * o.look, cy - h * 0.3, w * 0.24, h * 0.1), lightOf(iris, 0.35));
  f.restore();
  p.fill(p.ellipse(cx - w * 0.1, cy + h * 0.15, w * 0.12, h * 0.12), '#ffffff');
  p.fill(p.circle(cx + w * 0.18, cy - h * 0.22, w * 0.05), '#ffffff');
  // upper lash line (thick) with flick toward the outer corner
  const lw = o.lash || 0.013;
  const oc = o.outer; // -1 outer corner on left, +1 on right
  const lash = p.spline([[cx - w * 0.56, cy + h * (oc < 0 ? 0.0 : 0.15)], [cx - w * 0.1, cy + h * 0.56], [cx + w * 0.55, cy + h * (oc > 0 ? 0.05 : 0.25)]], false);
  p.stroke(lash, INK, lw);
  if (o.female) { const fl = oc < 0 ? p.open([[cx - w * 0.5, cy + h * 0.05], [cx - w * 0.72, cy + h * 0.2]]) : p.open([[cx + w * 0.5, cy + h * 0.12], [cx + w * 0.7, cy + h * 0.28]]); p.stroke(fl, INK, lw * 0.8); }
  p.stroke(p.open([[cx - w * 0.3, cy - h * 0.48], [cx + w * 0.35, cy - h * 0.42]]), shadeOf(o.skin, 0.4), INNER * 0.7);
}

function headShape(p, s) {
  return p.spline([[0.0, 0.31 * s], [-0.105 * s, 0.285 * s], [-0.148 * s, 0.19 * s], [-0.135 * s, 0.085 * s], [-0.075 * s, 0.035 * s], [0.015 * s, 0.002 * s], [0.08 * s, 0.006 * s], [0.128 * s, 0.06 * s], [0.146 * s, 0.15 * s], [0.135 * s, 0.25 * s], [0.075 * s, 0.302 * s]]);
}

export const HAIR_STYLES = ['spiky', 'pony', 'bob', 'long', 'bald', 'swept'];

function hairFront(style, s) {
  const S = (pts) => pts.map((q) => [q[0] * s, q[1] * s, q[2]]);
  switch (style) {
    case 'pony': case 'long': return S([[0.162, 0.17, 1], [0.142, 0.235], [0.118, 0.155, 1], [0.088, 0.222], [0.06, 0.145, 1], [0.03, 0.212], [0.0, 0.16, 1], [-0.035, 0.175], [-0.05, 0.06], [-0.08, -0.02, 1], [-0.12, 0.05], [-0.16, 0.14], [-0.165, 0.24], [-0.12, 0.315], [-0.03, 0.352], [0.07, 0.345], [0.14, 0.3], [0.172, 0.235]]);
    case 'bob': return S([[0.165, 0.11, 1], [0.15, 0.2], [0.12, 0.15, 1], [0.085, 0.225], [0.05, 0.16, 1], [0.015, 0.22], [-0.015, 0.165, 1], [-0.04, 0.17], [-0.045, 0.06], [-0.035, -0.02, 1], [-0.11, 0.0], [-0.165, 0.08], [-0.175, 0.2], [-0.13, 0.31], [-0.03, 0.355], [0.08, 0.345], [0.15, 0.29], [0.178, 0.2]]);
    case 'swept': return S([[0.17, 0.215, 1], [0.13, 0.265], [0.09, 0.22], [0.04, 0.24], [-0.01, 0.2], [-0.04, 0.17], [-0.05, 0.1], [-0.09, 0.03, 1], [-0.13, 0.08], [-0.17, 0.15], [-0.19, 0.25, 1], [-0.14, 0.29], [-0.06, 0.345], [0.04, 0.36], [0.12, 0.335], [0.175, 0.28]]);
    case 'bald': return S([[0.12, 0.27], [0.05, 0.31], [-0.06, 0.305], [-0.13, 0.25], [-0.14, 0.2], [-0.05, 0.27], [0.06, 0.285]]);
    default: // spiky
      return S([[0.168, 0.172, 1], [0.142, 0.238], [0.12, 0.162, 1], [0.09, 0.226], [0.064, 0.148, 1], [0.034, 0.214], [0.004, 0.158, 1], [-0.03, 0.172], [-0.042, 0.1], [-0.07, 0.035, 1], [-0.092, 0.09], [-0.135, 0.03, 1], [-0.152, 0.12], [-0.208, 0.118, 1], [-0.178, 0.198], [-0.218, 0.262, 1], [-0.152, 0.292], [-0.13, 0.362, 1], [-0.062, 0.348], [-0.005, 0.398, 1], [0.04, 0.352], [0.122, 0.338], [0.178, 0.272]]);
  }
}
function hairBackView(style, s) {
  const S = (pts) => pts.map((q) => [q[0] * s, q[1] * s, q[2]]);
  switch (style) {
    case 'bob': return S([[0.16, 0.06], [0.175, 0.2], [0.12, 0.31], [0.0, 0.355], [-0.12, 0.32], [-0.175, 0.2], [-0.165, 0.06], [-0.1, -0.02, 1], [-0.03, 0.02], [0.05, -0.02, 1], [0.12, 0.0]]);
    case 'bald': return S([[0.13, 0.25], [0.0, 0.31], [-0.13, 0.25], [-0.05, 0.27]]);
    case 'pony': case 'long': return S([[0.15, 0.08], [0.168, 0.2], [0.12, 0.31], [0.0, 0.352], [-0.12, 0.315], [-0.168, 0.2], [-0.15, 0.08], [-0.09, 0.03, 1], [-0.02, 0.06], [0.06, 0.03, 1], [0.11, 0.06]]);
    case 'swept': return S([[0.15, 0.08], [0.18, 0.22], [0.12, 0.33], [0.0, 0.36], [-0.13, 0.31], [-0.19, 0.24, 1], [-0.16, 0.1], [-0.1, 0.03, 1], [0.0, 0.07], [0.08, 0.03, 1]]);
    default: return S([[0.16, 0.06, 1], [0.17, 0.17], [0.215, 0.26, 1], [0.14, 0.3], [0.12, 0.37, 1], [0.03, 0.35], [-0.01, 0.4, 1], [-0.06, 0.35], [-0.15, 0.33], [-0.2, 0.25, 1], [-0.16, 0.18], [-0.2, 0.1, 1], [-0.13, 0.07], [-0.11, 0.0, 1], [-0.05, 0.05], [0.02, -0.01, 1], [0.07, 0.05], [0.12, 0.0, 1]]);
  }
}

function drawHumanHead(p, view, sp) {
  const s = sp.body.head;
  const skin = sp.skin || SKIN; const hair0 = sp.hair || { style: 'bald', color: '#4a4040' }; const hc = hair0.color; const style = hair0.style;
  const hs = shadeOf(hc, 0.2);
  p.joint(0, 0, 0.05);
  // neck stub drawn by torso; head shape
  const head = headShape(p, s);
  if (view === 'back') {
    p.shape(head, skin, { shadeW: 0.03 });
    p.shape(p.ellipse(0.1 * s, 0.13 * s, 0.025 * s, 0.04 * s), skin, { sil: false, shadeW: 0.008 });
    if (sp.helmet) { drawHelmet(p, sp, view); return; }
    if (sp.headwear === 'bandana') drawBandana(p, sp, view);
    const hb = p.spline(hairBackView(style, s));
    p.shape(hb, hc, { shadeW: 0.035, light: 0.012 });
    for (let i = 0; i < 4; i++) p.stroke(p.open([[(-0.1 + i * 0.06) * s, 0.31 * s], [(-0.12 + i * 0.07) * s, 0.12 * s]]), hs, INNER * 0.8, hb);
    if (sp.headwear === 'scarf') drawScarfHead(p, sp, view);
    return;
  }
  p.shape(head, skin, { shadeW: 0.018 });
  // hair shadow on forehead
  p.inside(head, p.spline([[0.16 * s, 0.2 * s], [0.06 * s, 0.17 * s], [-0.05 * s, 0.17 * s], [-0.1 * s, 0.32 * s], [0.15 * s, 0.32 * s]]), shadeOf(skin, 0.12));
  // ear
  if (style !== 'long' && style !== 'bob') {
    const ear = p.spline([[-0.03 * s, 0.155 * s], [-0.07 * s, 0.17 * s], [-0.085 * s, 0.12 * s], [-0.055 * s, 0.075 * s], [-0.025 * s, 0.09 * s]]);
    p.shape(ear, skin, { sil: false, shadeW: 0.01 });
    p.stroke(p.open([[-0.045 * s, 0.14 * s], [-0.06 * s, 0.115 * s], [-0.045 * s, 0.1 * s]]), shadeOf(skin, 0.3), INNER * 0.7);
  }
  // blush
  p.f.globalAlpha = 0.35; p.fill(p.ellipse(0.105 * s, 0.075 * s, 0.025 * s, 0.012 * s), '#ff8f8f'); p.fill(p.ellipse(0.02 * s, 0.075 * s, 0.03 * s, 0.013 * s), '#ff8f8f'); p.f.globalAlpha = 1;
  const eyeC = sp.eyes || '#3a6fc4';
  const fem = !!sp.female;
  const eh = (fem ? 0.068 : 0.06) * s;
  if (sp.eyeStyle === 'closed') {
    p.stroke(p.open([[0.015 * s, 0.11 * s], [0.04 * s, 0.098 * s], [0.07 * s, 0.11 * s]]), INK, 0.011);
    p.stroke(p.open([[0.1 * s, 0.11 * s], [0.118 * s, 0.1 * s], [0.135 * s, 0.11 * s]]), INK, 0.01);
  } else if (sp.eyeStyle === 'stern') {
    drawEye(p, 0.038 * s, 0.112 * s, 0.05 * s, eh * 0.75, eyeC, { look: 1, outer: -1, skin, female: false, lash: 0.014 });
    drawEye(p, 0.116 * s, 0.112 * s, 0.03 * s, eh * 0.72, eyeC, { look: 1, outer: 1, skin, female: false, lash: 0.012 });
  } else {
    drawEye(p, 0.036 * s, 0.112 * s, 0.054 * s, eh, eyeC, { look: 1, outer: -1, skin, female: fem, lash: fem ? 0.015 : 0.012 });
    drawEye(p, 0.116 * s, 0.112 * s, 0.032 * s, eh * 0.95, eyeC, { look: 1, outer: 1, skin, female: fem, lash: fem ? 0.013 : 0.011 });
  }
  // brows
  const bc = shadeOf(hc, 0.25);
  p.stroke(p.open([[0.01 * s, 0.168 * s], [0.04 * s, 0.176 * s], [0.07 * s, 0.17 * s]]), bc, 0.009);
  p.stroke(p.open([[0.105 * s, 0.17 * s], [0.13 * s, 0.168 * s]]), bc, 0.008);
  // nose and mouth
  p.stroke(p.open([[0.142 * s, 0.092 * s], [0.147 * s, 0.078 * s], [0.14 * s, 0.074 * s]]), shadeOf(skin, 0.35), INNER * 0.8);
  if (sp.mouth === 'grin') { const m = p.spline([[0.085 * s, 0.05 * s], [0.108 * s, 0.032 * s], [0.128 * s, 0.05 * s]], false); p.fill(p.spline([[0.085 * s, 0.05 * s], [0.108 * s, 0.03 * s], [0.128 * s, 0.05 * s], [0.108 * s, 0.052 * s]]), '#a8424a'); p.stroke(m, INK, INNER * 0.8); }
  else if (sp.mouth === 'frown') p.stroke(p.open([[0.092 * s, 0.04 * s], [0.108 * s, 0.046 * s], [0.124 * s, 0.04 * s]]), '#7a3b3b', INNER * 0.9);
  else p.stroke(p.spline([[0.093 * s, 0.047 * s], [0.108 * s, 0.04 * s], [0.123 * s, 0.046 * s]], false), '#8a4040', INNER * 0.9);
  if (sp.beard) {
    const beard = p.spline([[0.14 * s, 0.07 * s], [0.13 * s, 0.0], [0.08 * s, -0.06 * s], [0.0, -0.05 * s], [-0.07 * s, 0.03 * s], [-0.06 * s, 0.1 * s], [0.0, 0.06 * s], [0.07 * s, 0.035 * s], [0.12 * s, 0.075 * s]]);
    p.shape(beard, sp.beard, { shadeW: 0.02 });
    p.stroke(p.spline([[0.075 * s, 0.06 * s], [0.11 * s, 0.07 * s], [0.14 * s, 0.065 * s]], false), shadeOf(sp.beard, 0.25), 0.014);
  }
  if (sp.helmet) { drawHelmet(p, sp, view); return; }
  if (sp.headwear === 'bandana') drawBandana(p, sp, view);
  const hair = p.spline(hairFront(style, s));
  p.shape(hair, hc, { shadeW: 0.028, light: 0.011 });
  // strand lines & highlight band
  const f = p.f; f.save(); f.clip(hair);
  f.globalAlpha = 0.55; f.strokeStyle = lightOf(hc, 0.4); f.lineWidth = 0.012;
  f.beginPath(); f.arc(-0.01 * s, 0.17 * s, 0.13 * s, 0.35, 1.9); f.stroke(); f.globalAlpha = 1; f.restore();
  for (const q of [[0.1, 0.32, 0.12, 0.2], [0.03, 0.33, 0.06, 0.2], [-0.08, 0.31, -0.12, 0.17]]) p.stroke(p.open([[q[0] * s, q[1] * s], [q[2] * s, q[3] * s]]), hs, INNER * 0.75, hair);
  if (sp.headwear === 'scarf') drawScarfHead(p, sp, view);
  if (sp.hairpin) { p.shape(p.poly([[0.07 * s, 0.27 * s], [0.12 * s, 0.25 * s], [0.115 * s, 0.235 * s], [0.065 * s, 0.255 * s]]), sp.hairpin, { shadeW: 0.005 }); p.shape(p.circle(0.125 * s, 0.245 * s, 0.017 * s), lightOf(sp.hairpin, 0.3), { shadeW: 0.006 }); }
}

function drawBandana(p, sp, view) {
  const s = sp.body.head; const c = sp.headwearColor || '#c0453a';
  const b = p.spline([[0.15 * s, 0.22 * s], [0.12 * s, 0.31 * s], [0.0, 0.345 * s], [-0.13 * s, 0.3 * s], [-0.165 * s, 0.2 * s], [-0.12 * s, 0.22 * s], [0.0, 0.25 * s], [0.12 * s, 0.24 * s]]);
  p.shape(b, c, { shadeW: 0.02 });
  p.shape(p.spline([[-0.15 * s, 0.22 * s], [-0.22 * s, 0.17 * s], [-0.24 * s, 0.1 * s, 1], [-0.19 * s, 0.15 * s], [-0.17 * s, 0.12 * s, 1], [-0.16 * s, 0.2 * s]]), c, { shadeW: 0.015 });
  for (let i = 0; i < 4; i++) p.fill(p.circle((-0.08 + i * 0.06) * s, 0.29 * s, 0.009 * s), '#ffffff');
}
function drawScarfHead(p, sp, view) {
  const s = sp.body.head; const c = sp.headwearColor || '#e7c45a';
  const b = p.spline([[0.16 * s, 0.2 * s], [0.14 * s, 0.31 * s], [0.02 * s, 0.37 * s], [-0.13 * s, 0.33 * s], [-0.19 * s, 0.2 * s], [-0.17 * s, 0.06 * s], [-0.12 * s, 0.13 * s], [-0.05 * s, 0.25 * s], [0.08 * s, 0.26 * s]]);
  p.shape(b, c, { shadeW: 0.025 });
  p.shape(p.spline([[-0.15 * s, 0.1 * s], [-0.22 * s, 0.02 * s], [-0.2 * s, -0.06 * s, 1], [-0.16 * s, 0.0], [-0.12 * s, -0.04 * s, 1], [-0.12 * s, 0.07 * s]]), c, { shadeW: 0.015 });
  for (let i = 0; i < 3; i++) p.fill(p.circle((-0.06 + i * 0.07) * s, 0.31 * s, 0.012 * s), '#ffffff');
}
function drawHelmet(p, sp, view) {
  const s = sp.body.head; const m = sp.helmetColor || '#9aa6b5';
  if (sp.helmet === 'kettle') {
    const brim = p.spline([[0.22 * s, 0.2 * s], [0.0, 0.215 * s], [-0.22 * s, 0.2 * s], [-0.2 * s, 0.17 * s], [0.0, 0.18 * s], [0.2 * s, 0.17 * s]]);
    const dome = p.spline([[0.15 * s, 0.2 * s], [0.13 * s, 0.32 * s], [0.0, 0.37 * s], [-0.13 * s, 0.32 * s], [-0.15 * s, 0.2 * s]]);
    p.shape(dome, m, { light: 0.012 }); p.shape(brim, shadeOf(m, 0.05), { light: 0.008 });
    return;
  }
  // great helm (knight / guards)
  const helm = p.spline([[0.165 * s, 0.02 * s], [0.175 * s, 0.2 * s], [0.13 * s, 0.33 * s], [0.0, 0.38 * s], [-0.13 * s, 0.33 * s], [-0.17 * s, 0.18 * s], [-0.15 * s, 0.0], [0.0, -0.03 * s]]);
  p.shape(helm, m, { light: 0.014, shadeW: 0.04 });
  if (view === 'front') {
    const visor = p.spline([[0.175 * s, 0.17 * s], [0.03 * s, 0.155 * s], [0.03 * s, 0.13 * s], [0.172 * s, 0.135 * s]]);
    p.fill(visor, '#140c18');
    if (sp.visorGlow) { p.glow(0.11 * s, 0.15 * s, 0.07 * s, sp.visorGlow); p.fill(p.ellipse(0.12 * s, 0.148 * s, 0.03 * s, 0.009 * s), lightOf(sp.visorGlow, 0.5)); }
    for (let i = 0; i < 3; i++) p.fill(p.circle(0.14 * s, (0.06 + i * 0.025) * s, 0.006 * s), '#140c18');
  }
  p.stroke(p.open([[0.0, 0.38 * s], [0.02 * s, 0.02 * s]]), shadeOf(m, 0.3), INNER);
  if (sp.horns) {
    const hc = sp.horns;
    p.shape(p.spline([[-0.08 * s, 0.33 * s], [-0.18 * s, 0.42 * s], [-0.22 * s, 0.56 * s, 1], [-0.12 * s, 0.45 * s], [-0.03 * s, 0.36 * s]]), hc, { light: 0.01 });
    p.shape(p.spline([[0.06 * s, 0.35 * s], [0.14 * s, 0.46 * s], [0.13 * s, 0.6 * s, 1], [0.2 * s, 0.45 * s], [0.12 * s, 0.33 * s]]), hc, { light: 0.01 });
  }
  if (sp.plume) p.shape(p.spline([[0.0, 0.37 * s], [-0.1 * s, 0.45 * s], [-0.25 * s, 0.42 * s], [-0.33 * s, 0.3 * s, 1], [-0.2 * s, 0.36 * s], [-0.08 * s, 0.36 * s]]), sp.plume, { shadeW: 0.02 });
}

function drawSkullHead(p, view, sp) {
  const s = sp.body.head; const bone = sp.boneColor || '#e9e2cc';
  p.joint(0, 0, 0.04);
  const sk = p.spline([[0.0, 0.3 * s], [-0.12 * s, 0.26 * s], [-0.14 * s, 0.15 * s], [-0.09 * s, 0.07 * s], [-0.02 * s, 0.07 * s], [0.02 * s, 0.0], [0.11 * s, 0.0], [0.12 * s, 0.06 * s], [0.145 * s, 0.12 * s], [0.13 * s, 0.24 * s], [0.07 * s, 0.295 * s]]);
  p.shape(sk, bone, { shadeW: 0.03 });
  if (view === 'front') {
    p.fill(p.spline([[0.03 * s, 0.17 * s], [0.07 * s, 0.19 * s], [0.08 * s, 0.13 * s], [0.04 * s, 0.11 * s]]), '#2a1a26');
    p.fill(p.spline([[0.105 * s, 0.17 * s], [0.135 * s, 0.18 * s], [0.135 * s, 0.13 * s], [0.11 * s, 0.12 * s]]), '#2a1a26');
    const g = sp.eyeGlow || '#7fe3ff';
    p.glow(0.06 * s, 0.15 * s, 0.05 * s, g); p.fill(p.circle(0.058 * s, 0.15 * s, 0.012 * s), lightOf(g, 0.6));
    p.glow(0.122 * s, 0.15 * s, 0.035 * s, g); p.fill(p.circle(0.122 * s, 0.15 * s, 0.009 * s), lightOf(g, 0.6));
    p.fill(p.poly([[0.13 * s, 0.11 * s], [0.12 * s, 0.085 * s], [0.14 * s, 0.085 * s]]), '#2a1a26');
    for (let i = 0; i < 4; i++) p.stroke(p.open([[(0.04 + i * 0.022) * s, 0.06 * s], [(0.04 + i * 0.022) * s, 0.025 * s]]), '#5a4a46', INNER * 0.8);
    p.stroke(p.open([[0.03 * s, 0.045 * s], [0.12 * s, 0.045 * s]]), '#5a4a46', INNER * 0.8);
  }
  p.stroke(p.open([[-0.06 * s, 0.27 * s], [-0.03 * s, 0.22 * s], [-0.05 * s, 0.19 * s]]), shadeOf(bone, 0.3), INNER * 0.8);
  if (sp.helmet) drawHelmet(p, { ...sp, helmet: 'kettle' }, view);
}

function drawGolemHead(p, view, sp) {
  const s = sp.body.head; const c = sp.rock || '#8d8a86';
  p.joint(0, 0, 0.06);
  const h = p.poly([[-0.17 * s, 0.02 * s], [-0.19 * s, 0.2 * s], [-0.1 * s, 0.3 * s], [0.08 * s, 0.31 * s], [0.2 * s, 0.22 * s], [0.21 * s, 0.05 * s], [0.08 * s, -0.02 * s]]);
  p.shape(h, c, { shadeW: 0.05, light: 0.016 });
  if (view === 'front') {
    const g = sp.eyeGlow || '#ffb347';
    p.fill(p.poly([[0.03 * s, 0.16 * s], [0.2 * s, 0.17 * s], [0.19 * s, 0.12 * s], [0.04 * s, 0.12 * s]]), '#1d1418');
    p.glow(0.12 * s, 0.145 * s, 0.09 * s, g);
    p.fill(p.ellipse(0.14 * s, 0.145 * s, 0.045 * s, 0.013 * s), lightOf(g, 0.5));
  }
  p.stroke(p.open([[-0.1 * s, 0.25 * s], [-0.04 * s, 0.18 * s], [-0.09 * s, 0.1 * s]]), shadeOf(c, 0.3), INNER);
  if (sp.moss) p.inside(h, p.spline([[-0.2 * s, 0.22 * s], [-0.05 * s, 0.33 * s], [0.12 * s, 0.32 * s], [0.06 * s, 0.26 * s], [-0.08 * s, 0.25 * s]]), sp.moss);
}

function drawHoodHead(p, view, sp) {
  const s = sp.body.head; const c = sp.hoodColor || '#3d3446';
  p.joint(0, 0, 0.05);
  const hood = p.spline([[0.17 * s, 0.12 * s], [0.16 * s, 0.27 * s], [0.06 * s, 0.37 * s], [-0.08 * s, 0.37 * s], [-0.18 * s, 0.26 * s], [-0.2 * s, 0.1 * s], [-0.14 * s, -0.02 * s], [0.0, -0.04 * s], [0.12 * s, 0.0]]);
  p.shape(hood, c, { shadeW: 0.035, light: 0.01 });
  if (view === 'front') {
    const face = p.spline([[0.16 * s, 0.05 * s], [0.155 * s, 0.24 * s], [0.08 * s, 0.29 * s], [0.0, 0.25 * s], [-0.02 * s, 0.1 * s], [0.04 * s, 0.02 * s]]);
    p.fill(face, sp.mask ? '#1a1220' : '#2a2030');
    if (sp.mask) {
      const mk = p.spline([[0.15 * s, 0.06 * s], [0.15 * s, 0.22 * s], [0.09 * s, 0.27 * s], [0.02 * s, 0.24 * s], [0.0, 0.12 * s], [0.05 * s, 0.03 * s]]);
      p.shape(mk, sp.mask, { sil: false, shadeW: 0.02, light: 0.01 });
      p.fill(p.ellipse(0.06 * s, 0.16 * s, 0.022 * s, 0.01 * s), '#140c18');
      p.fill(p.ellipse(0.125 * s, 0.16 * s, 0.014 * s, 0.009 * s), '#140c18');
      p.stroke(p.open([[0.08 * s, 0.26 * s], [0.08 * s, 0.2 * s], [0.09 * s, 0.05 * s]]), sp.maskLine || '#d9b24c', 0.008, mk);
      p.stroke(p.open([[0.02 * s, 0.13 * s], [0.15 * s, 0.13 * s]]), sp.maskLine || '#d9b24c', 0.006, mk);
    } else {
      const g = sp.eyeGlow || '#ffd166';
      p.glow(0.06 * s, 0.15 * s, 0.04 * s, g); p.glow(0.125 * s, 0.15 * s, 0.03 * s, g);
      p.fill(p.ellipse(0.06 * s, 0.15 * s, 0.016 * s, 0.009 * s), lightOf(g, 0.6));
      p.fill(p.ellipse(0.125 * s, 0.15 * s, 0.011 * s, 0.008 * s), lightOf(g, 0.6));
      if (sp.scarf) p.shape(p.spline([[0.17 * s, 0.11 * s], [0.17 * s, 0.0], [0.02 * s, -0.03 * s], [-0.03 * s, 0.07 * s], [0.06 * s, 0.11 * s]]), sp.scarf, { sil: false, shadeW: 0.015 });
    }
  }
  p.stroke(p.open([[-0.05 * s, 0.35 * s], [-0.12 * s, 0.2 * s], [-0.1 * s, 0.05 * s]]), shadeOf(c, 0.25), INNER);
}

// --------------------------------------------------------------- torso & outfits
function torsoShape(p, b, bulk = 1) {
  const T = b.torso, sh = b.sh * bulk, w = b.waist * bulk;
  return p.spline([[0.0, -0.035], [-w * 1.05, -0.01], [-sh * 0.98, T * 0.55], [-sh * 1.05, T * 0.86], [-sh * 0.55, T * 1.02], [0.02, T * 1.04], [sh * 0.82, T * 0.99], [sh * 1.08, T * 0.8], [sh * 1.02, T * 0.5], [w * 1.08, T * 0.18], [w * 1.0, -0.01]]);
}

function drawTorso(p, view, sp) {
  const b = sp.body, T = b.torso, o = sp.outfit, skin = sp.skin || SKIN;
  p.joint(0, 0, 0.09);
  // neck (behind collar)
  if (o.type !== 'rock' && o.type !== 'robe') {
    const nk = p.capsule(0.01, T * 0.9, 0.012, T * 1.14, b.neck, b.neck * 0.92);
    p.shape(nk, o.type === 'bones' ? (sp.boneColor || '#e9e2cc') : skin, { shadeW: 0.02 });
  }
  const main = o.main, sub = o.sub || '#f2efe6', trim = o.trim || '#d6b25a';
  const body = torsoShape(p, b, o.bulk || 1);
  switch (o.type) {
    case 'bones': {
      const bone = sp.boneColor || '#e9e2cc';
      p.shape(p.capsule(-0.02, -0.02, -0.01, T * 0.95, 0.02, 0.022), bone);
      const rib = p.spline([[0.0, T * 0.35], [-0.09, T * 0.45], [-0.1, T * 0.75], [-0.05, T * 0.95], [0.06, T * 0.97], [0.11, T * 0.78], [0.1, T * 0.5]]);
      p.shape(rib, bone, { shadeW: 0.02 });
      const f = p.f; f.save(); f.clip(rib);
      for (let i = 0; i < 4; i++) p.fill(p.ellipse(0.0, T * (0.47 + i * 0.12), 0.08, 0.017), '#3b2a35');
      f.restore();
      p.shape(p.capsule(-sp.body.sh * 0.95, T * 0.92, sp.body.sh * 0.9, T * 0.92, 0.024, 0.024), bone);
      if (o.armor) { const pl = p.spline([[0.11, T * 0.9], [0.13, T * 0.6], [0.07, T * 0.42], [-0.02, T * 0.5], [-0.01, T * 0.88]]); p.shape(pl, o.armor, { light: 0.01 }); p.stroke(p.open([[0.02, T * 0.8], [0.1, T * 0.75]]), shadeOf(o.armor, 0.3), INNER, pl); }
      return;
    }
    case 'rock': {
      const c = sp.rock || '#8d8a86';
      const rb = p.poly([[-0.05, -0.04], [-b.waist, 0.03], [-b.sh * 1.0, T * 0.45], [-b.sh * 1.1, T * 0.8], [-b.sh * 0.6, T * 1.02], [0.08, T * 1.06], [b.sh * 0.95, T * 0.95], [b.sh * 1.08, T * 0.6], [b.waist * 1.1, T * 0.2], [b.waist * 0.8, -0.03]]);
      p.shape(rb, c, { shadeW: 0.07, light: 0.02 });
      const sc = shadeOf(c, 0.3);
      for (const l of [[[-0.15, T * 0.9], [-0.05, T * 0.7], [-0.12, T * 0.5]], [[0.1, T * 0.95], [0.04, T * 0.75], [0.12, T * 0.55], [0.06, T * 0.35]], [[-0.1, T * 0.25], [0.02, T * 0.18]]]) p.stroke(p.open(l), sc, INNER * 1.3, rb);
      if (sp.moss) p.inside(rb, p.spline([[-b.sh * 1.2, T * 0.85], [-b.sh * 0.5, T * 1.1], [b.sh * 0.6, T * 1.1], [b.sh * 0.3, T * 0.92], [-b.sh * 0.4, T * 0.88]]), sp.moss);
      const g = sp.eyeGlow || '#ffb347';
      p.glow(0.03, T * 0.6, 0.12, g);
      p.shape(p.poly([[0.03, T * 0.72], [0.08, T * 0.6], [0.03, T * 0.48], [-0.02, T * 0.6]]), lightOf(g, 0.3), { sil: false, shade: false });
      return;
    }
    case 'robe': {
      const rb = p.spline([[0.0, -0.05], [-b.waist * 1.3, 0.0], [-b.sh * 1.05, T * 0.6], [-b.sh * 1.1, T * 0.9], [-b.sh * 0.5, T * 1.05], [0.04, T * 1.08], [b.sh * 0.85, T * 1.0], [b.sh * 1.1, T * 0.75], [b.sh * 1.0, T * 0.45], [b.waist * 1.2, 0.0]]);
      p.shape(rb, main, { shadeW: 0.04, light: 0.012 });
      if (view === 'front') {
        p.inside(rb, p.poly([[0.03, T * 1.1], [0.11, T * 1.1], [0.06, -0.06], [0.0, -0.06]]), sub, { edge: true });
        p.stroke(p.open([[0.03, T * 1.08], [0.0, -0.05]]), trim, 0.012, rb);
        p.stroke(p.open([[0.11, T * 1.08], [0.06, -0.05]]), trim, 0.012, rb);
        p.shape(p.circle(0.05, T * 0.62, 0.035), trim, { light: 0.008 });
      } else {
        p.stroke(p.open([[0.0, T * 1.0], [0.0, -0.04]]), shadeOf(main, 0.25), INNER, rb);
      }
      p.shape(p.spline([[-b.sh * 1.15, T * 0.95], [-b.sh * 0.3, T * 1.13], [b.sh * 0.6, T * 1.1], [b.sh * 1.1, T * 0.9], [b.sh * 0.4, T * 0.92], [-b.sh * 0.5, T * 0.9]]), trim, { light: 0.01 });
      return;
    }
  }
  // cloth / armour outfits
  p.shape(body, main, { shadeW: 0.04, light: o.type === 'armor' ? 0.014 : 0 });
  const f = p.f;
  if (view === 'back') {
    p.stroke(p.open([[0.0, T * 0.98], [0.0, 0.0]]), shadeOf(main, 0.25), INNER, body);
    if (o.type === 'coat' || o.type === 'leather') p.inside(body, p.spline([[-0.1, T * 1.0], [0.0, T * 0.9], [0.1, T * 1.0], [0.08, T * 1.1], [-0.08, T * 1.1]]), shadeOf(main, 0.12));
    if (o.belt !== false) p.inside(body, p.rrect(-0.2, -0.04, 0.4, 0.06, 0.01), o.belt || '#5a3b2a');
    if (o.emblem) p.shape(p.circle(0.0, T * 0.6, 0.045), trim, { sil: false, light: 0.008 });
    return;
  }
  switch (o.type) {
    case 'coat': {
      // open coat over a shirt; lapels and collar
      const shirt = p.spline([[0.03, T * 0.98], [b.sh * 0.75, T * 0.96], [b.sh * 1.0, T * 0.6], [b.waist * 1.0, 0.0], [0.03, 0.0]]);
      p.inside(body, shirt, sub, { shade: true });
      const lapel = p.spline([[0.02, T * 1.0], [0.09, T * 0.82], [0.075, T * 0.5], [0.06, 0.0, 1], [-0.02, 0.0, 1], [-0.01, T * 0.8]]);
      p.inside(body, lapel, main);
      p.stroke(p.open([[0.09, T * 0.82], [0.075, T * 0.5], [0.06, 0.0]]), INK, INNER, body);
      p.inside(body, p.poly([[0.02, T * 1.0], [0.11, T * 0.86], [0.07, T * 0.76], [0.0, T * 0.9]]), shadeOf(main, 0.1), { edge: true });
      p.stroke(p.open([[0.075, T * 0.6], [0.06, T * 0.1]]), trim, 0.01, body);
      p.inside(body, p.rrect(-0.2, -0.04, 0.4, 0.06, 0.01), o.belt || '#5a3b2a');
      p.shape(p.rrect(0.05, -0.035, 0.05, 0.05, 0.008), trim, { sil: false, shadeW: 0.006 });
      // collar
      p.shape(p.spline([[-0.09, T * 0.93], [-0.05, T * 1.12], [0.02, T * 1.08], [0.05, T * 0.97], [-0.02, T * 0.96]]), shadeOf(main, 0.05), { sil: false, shadeW: 0.012 });
      if (o.armorPlate) { const pl = p.spline([[0.11, T * 0.92], [0.13, T * 0.62], [0.08, T * 0.5], [0.02, T * 0.62], [0.03, T * 0.9]]); p.shape(pl, o.armorPlate, { light: 0.01, sil: false }); }
      break;
    }
    case 'leather': {
      const strap = p.poly([[-0.1, T * 0.95], [-0.05, T * 0.98], [0.12, T * 0.15], [0.07, T * 0.1]]);
      p.inside(body, strap, o.strap || '#3a2a20', { edge: true });
      p.inside(body, p.rrect(-0.2, -0.04, 0.4, 0.065, 0.01), o.belt || '#2f2219');
      for (let i = 0; i < 3; i++) p.fill(p.circle(-0.04 + i * 0.05, T * (0.75 - i * 0.22), 0.01), trim);
      p.stroke(p.open([[0.1, T * 0.9], [0.09, T * 0.3]]), shadeOf(main, 0.25), INNER, body);
      break;
    }
    case 'uniform': {
      const blouse = p.spline([[0.0, T * 1.0], [b.sh * 0.8, T * 0.97], [b.sh * 0.95, T * 0.6], [0.04, T * 0.52]]);
      p.inside(body, blouse, sub, { shade: true });
      p.inside(body, p.poly([[0.02, T * 0.98], [0.1, T * 0.9], [0.09, T * 0.45], [0.02, T * 0.4]]), sub);
      const rib = p.spline([[0.06, T * 0.92], [0.12, T * 0.86], [0.13, T * 0.78, 1], [0.07, T * 0.85], [0.04, T * 0.78, 1], [0.03, T * 0.87]]);
      p.shape(rib, trim, { sil: false, shadeW: 0.008 });
      p.inside(body, p.rrect(-0.2, -0.03, 0.4, 0.045, 0.01), shadeOf(main, 0.2));
      for (let i = 0; i < 3; i++) p.fill(p.circle(0.06, T * (0.62 - i * 0.16), 0.009), trim);
      break;
    }
    case 'apron': {
      const ap = p.spline([[-0.02, T * 0.75], [b.sh * 0.9, T * 0.78], [b.waist * 1.15, 0.05], [b.waist * 1.2, -0.06], [-0.03, -0.06]]);
      p.inside(body, ap, sub, { shade: true, edge: true });
      p.stroke(p.open([[-0.02, T * 0.75], [-0.07, T * 1.0]]), shadeOf(sub, 0.3), 0.014, body);
      p.inside(body, p.rrect(-0.2, T * 0.25, 0.4, 0.04, 0.01), shadeOf(sub, 0.2));
      if (o.pocket) p.inside(body, p.rrect(0.02, T * 0.38, 0.08, 0.07, 0.01), shadeOf(sub, 0.1), { edge: true });
      break;
    }
    case 'armor': {
      const plate = p.spline([[0.0, T * 0.98], [b.sh * 0.95, T * 0.92], [b.sh * 1.05, T * 0.55], [b.waist * 1.05, T * 0.12], [-b.waist * 0.8, T * 0.12], [-b.sh * 0.9, T * 0.6], [-b.sh * 0.7, T * 0.95]]);
      p.inside(body, plate, lightOf(main, 0.08), { edge: true });
      p.stroke(p.open([[0.05, T * 0.95], [0.08, T * 0.6], [0.04, T * 0.15]]), shadeOf(main, 0.3), INNER, body);
      p.inside(body, p.rrect(-0.2, -0.04, 0.4, 0.07, 0.01), o.belt || '#4a3226');
      p.inside(body, p.rrect(-0.2, T * 0.12, 0.4, 0.03, 0.005), trim);
      if (o.tabard) p.inside(body, p.poly([[0.0, T * 0.85], [0.1, T * 0.85], [0.09, -0.05], [0.01, -0.05]]), o.tabard, { edge: true });
      if (o.spikes) for (let i = 0; i < 3; i++) p.shape(p.poly([[-0.1 + i * 0.07, T * 0.98], [-0.08 + i * 0.07, T * 1.1], [-0.06 + i * 0.07, T * 0.98]]), o.spikes, { shadeW: 0.005 });
      break;
    }
  }
  if (o.scarf) {
    const sc = p.spline([[-0.1, T * 0.95], [0.0, T * 1.08], [0.12, T * 1.02], [0.12, T * 0.88], [0.0, T * 0.88], [-0.08, T * 0.86]]);
    p.shape(sc, o.scarf, { shadeW: 0.02 });
  }
}

function drawPelvis(p, view, sp) {
  const b = sp.body, o = sp.outfit, legs = sp.legs;
  p.joint(0, 0.06, 0.09);
  if (o.type === 'rock') {
    const r = p.poly([[-b.waist * 1.0, 0.09], [b.waist * 1.0, 0.09], [b.waist * 1.1, -0.06], [0.0, -0.1], [-b.waist * 1.1, -0.06]]);
    p.shape(r, shadeOf(sp.rock || '#8d8a86', 0.08), { shadeW: 0.04 }); return;
  }
  if (o.type === 'bones') {
    const bone = sp.boneColor || '#e9e2cc';
    p.shape(p.spline([[-0.09, 0.05], [0.09, 0.05], [0.07, -0.04], [0.0, -0.06], [-0.07, -0.04]]), bone, { shadeW: 0.02 });
    p.fill(p.circle(0.0, 0.0, 0.025), '#3b2a35');
    if (o.armor) p.shape(p.poly([[-0.1, 0.09], [0.11, 0.09], [0.12, -0.08], [-0.1, -0.08]]), shadeOf(o.armor, 0.1), { light: 0.008 });
    return;
  }
  const w = b.waist * (o.bulk || 1);
  const hip = p.spline([[-w * 1.15, 0.085], [w * 1.12, 0.085], [w * 1.3, -0.02], [w * 1.0, -0.085], [0.0, -0.095], [-w * 1.0, -0.085], [-w * 1.3, -0.02]]);
  p.shape(hip, legs.pants, { shadeW: 0.025 });
  if (view === 'front') {
    p.stroke(p.open([[0.02, 0.05], [0.04, -0.06]]), shadeOf(legs.pants, 0.3), INNER * 0.8, hip);
    if (o.pouch !== false) p.shape(p.rrect(-w * 1.25, -0.06, 0.07, 0.08, 0.015), o.pouch || '#7a5236', { sil: false, shadeW: 0.01 });
  }
}

function drawSkirt(p, view, sp) {
  const b = sp.body, o = sp.outfit; const c = o.skirt || o.main; const L = o.skirtLen || 0.26;
  p.joint(0, 0, 0.0001);
  const w = b.waist * 1.15;
  const sk = p.spline([[-w, 0.03], [w, 0.03], [w * 1.7, -L * 0.6], [w * 1.95, -L, 1], [w * 0.9, -L * 1.08], [0.0, -L * 1.0], [-w * 0.9, -L * 1.08], [-w * 1.95, -L, 1], [-w * 1.7, -L * 0.6]]);
  p.shape(sk, c, { shadeW: 0.03 });
  for (const x of [-0.06, 0.03, 0.11]) p.stroke(p.open([[x * 0.6, 0.0], [x * 1.4, -L * 0.95]]), shadeOf(c, 0.22), INNER * 0.8, sk);
  if (o.skirtTrim) p.stroke(p.spline([[-w * 1.95, -L * 0.98], [-w * 0.9, -L * 1.03], [0.0, -L * 0.96], [w * 0.9, -L * 1.03], [w * 1.95, -L * 0.98]], false), o.skirtTrim, 0.014, sk);
}

function drawCoatTail(p, view, sp) {
  const o = sp.outfit; const c = o.main; const L = o.tailLen || 0.42;
  p.joint(0, 0, 0.0001);
  const t = p.spline([[-0.08, 0.04], [0.06, 0.04], [0.08, -L * 0.5], [0.03, -L * 1.02, 1], [-0.02, -L * 0.82], [-0.07, -L * 0.98, 1], [-0.13, -L * 0.5]]);
  p.shape(t, shadeOf(c, 0.06), { shadeW: 0.03 });
  p.stroke(p.open([[0.0, 0.0], [-0.02, -L * 0.8]]), shadeOf(c, 0.3), INNER * 0.8, t);
  if (o.trim) p.stroke(p.spline([[0.03, -L * 1.0], [-0.02, -L * 0.82], [-0.07, -L * 0.96]], false), o.trim, 0.01, t);
}

function drawCape(p, view, sp) {
  const c = sp.cape.color; const L = sp.cape.len || 0.8; const W = sp.cape.w || 0.15;
  p.joint(0, 0, 0.0001);
  const cape = p.spline([[-W * 0.7, 0.02], [W * 0.6, 0.02], [W * 1.0, -L * 0.5], [W * 1.25, -L, 1], [W * 0.4, -L * 0.93], [-W * 0.2, -L * 1.04], [-W * 0.8, -L * 0.94], [-W * 1.35, -L * 1.02, 1], [-W * 1.15, -L * 0.5]]);
  p.shape(cape, c, { shadeW: 0.04 });
  const lin = sp.cape.lining;
  if (lin && view === 'front') p.inside(cape, p.spline([[W * 0.3, -L * 0.1], [W * 1.0, -L * 0.5], [W * 1.25, -L, 1], [W * 0.5, -L * 0.9]]), lin);
  for (const x of [-0.6, 0.0, 0.5]) p.stroke(p.open([[x * W * 0.6, -L * 0.05], [x * W * 1.2, -L * 0.9]]), shadeOf(c, 0.25), INNER * 0.8, cape);
  if (sp.cape.tattered) for (let i = 0; i < 5; i++) { const x = -W * 1.2 + i * W * 0.55; p.f.save(); p.f.globalCompositeOperation = 'destination-out'; p.f.fill(p.poly([[x, -L * 1.1], [x + W * 0.15, -L * 0.8], [x + W * 0.3, -L * 1.1]])); p.f.restore(); }
}

function drawHairBack(p, view, sp) {
  const s = sp.body.head; const hc = sp.hair.color; const st = sp.hair.style;
  p.joint(0, 0, 0.03);
  if (st === 'pony') {
    const t = p.spline([[0.03 * s, 0.04 * s], [-0.03 * s, 0.05 * s], [-0.1 * s, -0.08 * s], [-0.12 * s, -0.26 * s], [-0.07 * s, -0.4 * s, 1], [-0.06 * s, -0.25 * s], [-0.02 * s, -0.33 * s, 1], [0.0, -0.12 * s], [0.05 * s, -0.02 * s]]);
    p.shape(t, hc, { shadeW: 0.025, light: 0.01 });
    p.shape(p.ellipse(0.0, 0.03 * s, 0.035 * s, 0.03 * s), sp.hairTie || '#d84a5a', { shadeW: 0.01 });
  } else if (st === 'long') {
    const t = p.spline([[0.06 * s, 0.06 * s], [-0.1 * s, 0.08 * s], [-0.16 * s, -0.15 * s], [-0.15 * s, -0.42 * s], [-0.08 * s, -0.5 * s, 1], [-0.05 * s, -0.4 * s], [0.0, -0.48 * s, 1], [0.04 * s, -0.3 * s], [0.08 * s, -0.08 * s]]);
    p.shape(t, hc, { shadeW: 0.03, light: 0.01 });
    if (sp.braid) for (let i = 0; i < 5; i++) p.stroke(p.open([[-0.12 * s, (-0.05 - i * 0.08) * s], [0.02 * s, (-0.1 - i * 0.08) * s]]), shadeOf(hc, 0.25), INNER, t);
  } else if (st === 'bob') {
    const t = p.spline([[0.05 * s, 0.05 * s], [-0.07 * s, 0.06 * s], [-0.11 * s, -0.05 * s], [-0.06 * s, -0.09 * s], [0.03 * s, -0.06 * s]]);
    p.shape(t, shadeOf(hc, 0.05), { shadeW: 0.02 });
  } else {
    const t = p.spline([[0.04 * s, 0.04 * s], [-0.06 * s, 0.05 * s], [-0.1 * s, -0.04 * s, 1], [-0.04 * s, -0.01 * s], [0.0, -0.08 * s, 1], [0.03 * s, -0.02 * s]]);
    p.shape(t, shadeOf(hc, 0.06), { shadeW: 0.015 });
  }
}

// --------------------------------------------------------------- limbs
function drawUpperArm(p, view, sp, front) {
  const b = sp.body, o = sp.outfit; const L = b.armU, r = b.armR;
  p.joint(0, 0, r * 1.25);
  const dark = front ? 0 : 0.07;
  if (o.type === 'bones') { p.shape(p.capsule(0, 0, 0, -L, r * 0.75, r * 0.6), shadeOf(sp.boneColor || '#e9e2cc', dark)); p.shape(p.circle(0, -L, r * 0.9), shadeOf(sp.boneColor || '#e9e2cc', dark + 0.05), { sil: false }); return; }
  if (o.type === 'rock') { const c = shadeOf(sp.rock || '#8d8a86', dark); const a = p.poly([[-r * 1.1, r * 0.4], [r * 1.0, r * 0.6], [r * 1.05, -L], [-r * 0.9, -L - r * 0.3]]); p.shape(a, c, { shadeW: 0.05, light: 0.015 }); p.stroke(p.open([[-r * 0.5, -L * 0.3], [r * 0.3, -L * 0.5]]), shadeOf(c, 0.3), INNER * 1.2, a); return; }
  const sleeve = o.sleeve || o.main;
  const arm = p.capsule(0, 0, 0, -L, r, r * 0.88);
  p.shape(arm, shadeOf(sleeve, dark), { shadeW: r * 0.55 });
  if (front && o.pauldron) {
    const pd = p.spline([[-r * 1.5, r * 0.7], [0.0, r * 1.6], [r * 1.6, r * 0.6], [r * 1.5, -r * 1.2], [0.0, -r * 1.6], [-r * 1.5, -r * 0.9]]);
    p.shape(pd, o.pauldron, { light: 0.012, shadeW: 0.025 });
    p.stroke(p.open([[-r * 1.3, -r * 0.3], [r * 1.4, -r * 0.1]]), shadeOf(o.pauldron, 0.3), INNER, pd);
  }
}
function drawForeArm(p, view, sp, front) {
  const b = sp.body, o = sp.outfit; const L = b.armF, r = b.armR * 0.88;
  p.joint(0, 0, r * 1.2);
  const dark = front ? 0 : 0.07;
  const skin = sp.skin || SKIN;
  if (o.type === 'bones') { const bone = shadeOf(sp.boneColor || '#e9e2cc', dark); p.shape(p.capsule(0, 0, 0, -L, r * 0.6, r * 0.55), bone); p.shape(p.spline([[-r * 0.7, -L + 0.01], [r * 0.9, -L], [r * 1.0, -L - r * 1.6], [-r * 0.6, -L - r * 1.7]]), bone, { shadeW: 0.01 }); return; }
  if (o.type === 'rock') { const c = shadeOf(sp.rock || '#8d8a86', dark); const fist = p.poly([[-r * 1.2, r * 0.3], [r * 1.1, r * 0.4], [r * 1.5, -L], [r * 1.7, -L - r * 1.8], [-r * 1.4, -L - r * 2.0], [-r * 1.5, -L + r * 0.2]]); p.shape(fist, c, { shadeW: 0.06, light: 0.016 }); p.stroke(p.open([[-r * 1.3, -L - r * 0.4], [r * 1.5, -L - r * 0.2]]), shadeOf(c, 0.3), INNER * 1.3, fist); if (sp.eyeGlow) { p.glow(0, -L * 0.45, r * 1.1, sp.eyeGlow); } return; }
  const sleeve = o.sleeve || o.main;
  const arm = p.capsule(0, 0, 0, -L, r, r * 0.86);
  p.shape(arm, shadeOf(sleeve, dark), { shadeW: r * 0.5 });
  const glove = o.glove || shadeOf(sp.legs.boots, -0.0);
  // cuff / bracer
  const cuff = p.capsule(0, -L * 0.55, 0, -L * 0.95, r * 1.12, r * 1.0);
  p.shape(cuff, shadeOf(o.bracer || glove, dark), { sil: false, shadeW: r * 0.5 });
  // fist
  const fx = 0.006, fy = -L - r * 0.55;
  const fist = p.spline([[-r * 1.05, fy + r * 0.9], [r * 1.0, fy + r * 0.95], [r * 1.25, fy - r * 0.2], [r * 0.85, fy - r * 1.15], [-r * 0.6, fy - r * 1.2], [-r * 1.15, fy - r * 0.3]]);
  const handC = o.gloveHand === false ? skin : (o.handColor || skin);
  p.shape(fist, shadeOf(handC, dark), { shadeW: 0.012 });
  if (front) { p.stroke(p.open([[r * 0.2, fy + r * 0.6], [r * 0.9, fy + r * 0.2]]), shadeOf(handC, 0.35), INNER * 0.7); p.stroke(p.open([[-r * 0.2, fy - r * 0.2], [r * 0.9, fy - r * 0.4]]), shadeOf(handC, 0.35), INNER * 0.7); }
  void fx;
}
function drawThigh(p, view, sp, front) {
  const b = sp.body, L = b.thigh, r = b.legR, o = sp.outfit;
  p.joint(0, 0, r * 1.3);
  const dark = front ? 0 : 0.08;
  if (o.type === 'bones') { p.shape(p.capsule(0, 0, 0, -L, r * 0.7, r * 0.55), shadeOf(sp.boneColor || '#e9e2cc', dark)); return; }
  if (o.type === 'rock') { const c = shadeOf(sp.rock || '#8d8a86', dark + 0.05); p.shape(p.poly([[-r, r * 0.3], [r, r * 0.3], [r * 0.95, -L], [-r * 0.9, -L]]), c, { shadeW: 0.04 }); return; }
  const leg = p.capsule(0, 0, 0, -L, r, r * 0.8);
  p.shape(leg, shadeOf(sp.legs.pants, dark), { shadeW: r * 0.5 });
  if (sp.legs.thighArmor) p.inside(leg, p.capsule(0, -L * 0.15, 0, -L * 0.75, r * 1.1, r * 0.9), shadeOf(sp.legs.thighArmor, dark), { edge: true });
}
function drawShin(p, view, sp, front) {
  const b = sp.body, L = b.shin, r = b.legR * 0.78, o = sp.outfit;
  p.joint(0, 0, r * 1.3);
  const dark = front ? 0 : 0.08;
  if (o.type === 'bones') { const bone = shadeOf(sp.boneColor || '#e9e2cc', dark); p.shape(p.capsule(0, 0, 0, -L + 0.03, r * 0.65, r * 0.5), bone); p.shape(p.spline([[-r * 0.8, -L + 0.04], [r * 0.6, -L + 0.05], [r * 2.6, -L + 0.01], [r * 2.4, -L, 1], [-r * 0.9, -L, 1]]), bone, { shadeW: 0.008 }); return; }
  if (o.type === 'rock') { const c = shadeOf(sp.rock || '#8d8a86', dark + 0.05); p.shape(p.poly([[-r * 1.1, r * 0.3], [r * 1.1, r * 0.3], [r * 1.4, -L * 0.8], [r * 2.2, -L], [-r * 1.5, -L], [-r * 1.3, -L * 0.7]]), c, { shadeW: 0.04, light: 0.012 }); return; }
  const legC = shadeOf(sp.legs.pants, dark);
  const leg = p.capsule(0, 0, 0, -L * 0.5, r, r * 0.92);
  p.shape(leg, legC, { shadeW: r * 0.5 });
  const bc = shadeOf(sp.legs.boots, dark);
  const top = -L * 0.38;
  const boot = p.spline([[-r * 1.12, top], [r * 1.12, top], [r * 1.05, -L + 0.07], [r * 1.6, -L + 0.055], [r * 2.75, -L + 0.035], [r * 2.85, -L + 0.0, 1], [-r * 1.2, -L + 0.0, 1], [-r * 1.25, -L + 0.06]]);
  p.shape(boot, bc, { shadeW: 0.02, light: 0.008 });
  p.inside(boot, p.rrect(-r * 1.3, top - 0.035, r * 2.6, 0.04, 0.01), lightOf(bc, 0.12));
  p.stroke(p.open([[-r * 1.2, -L + 0.012], [r * 2.8, -L + 0.012]]), shadeOf(bc, 0.4), 0.012, boot);
  if (sp.legs.greave) p.inside(boot, p.capsule(r * 0.2, top - 0.02, r * 0.3, -L * 0.75, r * 0.9, r * 0.8), shadeOf(sp.legs.greave, dark), { edge: true });
}

function drawShield(p, view, sp) {
  const c = sp.shield.color, m = sp.shield.metal || '#a9b0bb';
  p.joint(0, 0, 0.0001);
  if (sp.shield.type === 'kite') {
    const s = p.spline([[-0.13, 0.14], [0.13, 0.14], [0.13, -0.05], [0.0, -0.24, 1], [-0.13, -0.05]]);
    p.shape(s, c, { shadeW: 0.03, light: 0.01 });
    p.stroke(s, m, 0.02);
    p.shape(p.poly([[-0.02, 0.1], [0.02, 0.1], [0.02, -0.15], [-0.02, -0.15]]), m, { sil: false, shadeW: 0.005 });
  } else {
    const s = p.circle(0, 0, 0.15);
    p.shape(s, c, { shadeW: 0.03 });
    for (let i = -1; i <= 1; i++) p.stroke(p.open([[i * 0.05, 0.14], [i * 0.05, -0.14]]), shadeOf(c, 0.25), INNER * 0.8, s);
    p.stroke(p.circle(0, 0, 0.14), m, 0.022);
    p.shape(p.circle(0, 0, 0.04), m, { sil: false, light: 0.01 });
  }
}

// --------------------------------------------------------------- assembly
export function bipedDef(name, sp) {
  const b = sp.body;
  const hipY = b.thigh + b.shin;
  const T = b.torso;
  const parts = [];
  const add = (pt) => parts.push(pt);
  const longSkirt = sp.outfit.type === 'robe';
  add({ name: 'pelvis', parent: null, pivot: [0, hipY], layer: 6, layerBack: 4, bounds: [-b.waist * 1.6 - 0.08, -0.12, b.waist * 1.6 + 0.02, 0.13], draw: (p, v) => drawPelvis(p, v, sp), back: true });
  add({ name: 'thighB', parent: 'pelvis', pivot: [-0.03, -0.004], layer: 4, layerBack: 2, bounds: [-b.legR * 1.4, -b.thigh - b.legR, b.legR * 1.4, b.legR * 1.2], draw: (p, v) => drawThigh(p, v, sp, false), ikThigh: { shin: 'shinB', L1: b.thigh, L2: b.shin, target: [-0.08, 0] } });
  add({ name: 'shinB', parent: 'thighB', pivot: [0, -b.thigh], layer: 5, layerBack: 3, bounds: [-b.legR * 1.5, -b.shin - 0.02, b.legR * 3.0, b.legR * 1.1], draw: (p, v) => drawShin(p, v, sp, false) });
  add({ name: 'thighF', parent: 'pelvis', pivot: [0.035, -0.004], layer: 7, layerBack: 5, bounds: [-b.legR * 1.4, -b.thigh - b.legR, b.legR * 1.4, b.legR * 1.2], draw: (p, v) => drawThigh(p, v, sp, true), ikThigh: { shin: 'shinF', L1: b.thigh, L2: b.shin, target: [0.08, 0] } });
  add({ name: 'shinF', parent: 'thighF', pivot: [0, -b.thigh], layer: 8, layerBack: 6, bounds: [-b.legR * 1.5, -b.shin - 0.02, b.legR * 3.0, b.legR * 1.1], draw: (p, v) => drawShin(p, v, sp, true) });
  if (sp.outfit.coatTail) add({ name: 'coatTail', parent: 'pelvis', pivot: [-0.03, 0.05], layer: 3.8, layerBack: 7, bounds: [-0.16, -(sp.outfit.tailLen || 0.42) - 0.04, 0.1, 0.06], draw: (p, v) => drawCoatTail(p, v, sp) });
  if (sp.outfit.skirt || longSkirt) add({ name: 'skirt', parent: 'pelvis', pivot: [0, 0.03], layer: 8.5, layerBack: 6.5, bounds: [-b.waist * 2.3, -(sp.outfit.skirtLen || 0.26) * 1.12, b.waist * 2.3, 0.05], draw: (p, v) => drawSkirt(p, v, { ...sp, outfit: { ...sp.outfit, skirt: sp.outfit.skirt || sp.outfit.main } }), back: true });
  add({ name: 'torso', parent: 'pelvis', pivot: [0, 0.06], layer: 9, layerBack: 8, bounds: [-b.sh * 1.25 - 0.02, -0.08, b.sh * 1.25 + 0.02, T * 1.18], draw: (p, v) => drawTorso(p, v, sp), back: true });
  if (sp.cape) add({ name: 'cape', parent: 'torso', pivot: [-0.04, T * 0.97], layer: 0, layerBack: 10, bounds: [-(sp.cape.w || 0.15) * 1.45, -(sp.cape.len || 0.8) * 1.08, (sp.cape.w || 0.15) * 1.35, 0.05], draw: (p, v) => drawCape(p, v, sp), back: true });
  const hs = b.head;
  const headDraw = sp.headType === 'skull' ? drawSkullHead : sp.headType === 'golem' ? drawGolemHead : sp.headType === 'hood' ? drawHoodHead : drawHumanHead;
  add({ name: 'head', parent: 'torso', pivot: [0.015, T * 1.1], layer: 10, layerBack: 9, bounds: [-0.24 * hs, -0.08 * hs, 0.24 * hs, (sp.horns ? 0.62 : 0.42) * hs], draw: (p, v) => headDraw(p, v, sp), back: true });
  if (sp.hair && sp.headType !== 'skull' && sp.headType !== 'golem' && sp.headType !== 'hood' && !sp.helmet && sp.hair.style !== 'bald')
    add({ name: 'hairBack', parent: 'head', pivot: [-0.1 * hs, 0.2 * hs], layer: 1, layerBack: 11, bounds: [-0.18 * hs, -0.52 * hs, 0.1 * hs, 0.1 * hs], draw: (p, v) => drawHairBack(p, v, sp) });
  const shY = T * 0.9;
  add({ name: 'upperArmB', parent: 'torso', pivot: [-b.sh * 0.55, shY], layer: 2, layerBack: 0, bounds: [-b.armR * 1.8, -b.armU - b.armR * 1.2, b.armR * 1.8, b.armR * 1.8], draw: (p, v) => drawUpperArm(p, v, sp, false) });
  add({ name: 'foreArmB', parent: 'upperArmB', pivot: [0, -b.armU], layer: 3, layerBack: 1, bounds: [-b.armR * 1.8, -b.armF - b.armR * 2.4, b.armR * 1.8, b.armR * 1.3], draw: (p, v) => drawForeArm(p, v, sp, false) });
  if (sp.shield) add({ name: 'offhand', parent: 'foreArmB', pivot: [0.0, -b.armF - 0.02], rest: 0, layer: 3.5, layerBack: 1.5, bounds: [-0.17, -0.26, 0.17, 0.17], draw: (p, v) => drawShield(p, v, sp) });
  add({ name: 'upperArmF', parent: 'torso', pivot: [b.sh * 0.42, shY], layer: 11, layerBack: 12, bounds: [-b.armR * 1.8, -b.armU - b.armR * 1.2, b.armR * 1.8, b.armR * 1.8], draw: (p, v) => drawUpperArm(p, v, sp, true) });
  if (sp.weapon) {
    const wb = weaponBounds(sp.weapon);
    add({ name: 'weapon', parent: 'upperArmF', pivot: [0, -b.armU], rest: 0, layer: 12, layerBack: 13, bounds: wb, draw: (p, v) => drawWeapon(p, sp.weapon), weaponHand: true });
  }
  add({ name: 'foreArmF', parent: 'upperArmF', pivot: [0, -b.armU], layer: 13, layerBack: 14, bounds: [-b.armR * 1.8, -b.armF - b.armR * 2.4, b.armR * 1.8, b.armR * 1.3], draw: (p, v) => drawForeArm(p, v, sp, true) });
  // weapon must follow the forearm: re-parent after forearm exists (keep draw order independent from hierarchy)
  if (sp.weapon) {
    const wi = parts.findIndex((q) => q.name === 'weapon');
    const w = parts.splice(wi, 1)[0];
    w.parent = 'foreArmF'; w.pivot = [0, -b.armF - b.armR * 0.5]; w.rest = sp.weapon.rest !== undefined ? sp.weapon.rest : -1.62;
    parts.push(w);
  }
  if (longSkirt) { for (const q of parts) if (q.name.startsWith('thigh') || q.name.startsWith('shin')) q.hiddenAlways = true; }
  return {
    name, parts,
    meta: { rig: 'biped', hipY, thigh: b.thigh, shin: b.shin, torso: T, armU: b.armU, armF: b.armF, height: hipY + T * 1.1 + 0.33 * hs, hasWeapon: !!sp.weapon, weaponType: sp.weapon && sp.weapon.type, weaponLen: sp.weapon ? (sp.weapon.len || 0.8) : 0, longSkirt, spec: sp },
  };
}
export { SKIN };
export const lighten = lightOf; export const darken = shadeOf; export const mix = mixHex;
