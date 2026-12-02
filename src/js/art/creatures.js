// Procedural creature puppets: quadrupeds (rabbit / wolf / boar / wolf-king), blobs (slimes), flyers (bat / wisp).
import { shadeOf, lightOf } from '../core/util.js';
import { INK, INNER } from './paint.js';

// ---------------------------------------------------------------- quadruped
export function quadDef(name, sp) {
  const L = sp.bodyL, H = sp.bodyH, up = sp.legUp, lo = sp.legLo;
  const hipY = up + lo + H * 0.15;
  const parts = [];
  const legR = sp.legR || 0.045;
  const leg = (nm, parent, x, layer, far, back) => {
    const dark = far ? 0.12 : 0;
    parts.push({ name: nm + 'U', parent, pivot: [x, -H * 0.12], layer, bounds: [-legR * 2.2, -up - legR, legR * 2.2, legR * 2.2], draw: (p) => drawLegUp(p, sp, dark, back) });
    parts.push({ name: nm + 'L', parent: nm + 'U', pivot: [0, -up], layer: layer + 0.5, bounds: [-legR * 1.8, -lo - legR * 1.2, legR * 2.8, legR * 1.6], draw: (p) => drawLegLo(p, sp, dark, back) });
  };
  parts.push({ name: 'body', parent: null, pivot: [0, hipY], layer: 6, bounds: [-L * 0.62, -H * 0.62, L * 0.62, H * 0.75], draw: (p) => drawQuadBody(p, sp) });
  leg('legFF', 'body', L * 0.3, 0, true, false);
  leg('legBF', 'body', -L * 0.3, 2, true, true);
  parts.push({ name: 'tail1', parent: 'body', pivot: [-L * 0.46, H * 0.2], layer: 5, bounds: [-sp.tailL * 0.7 - 0.06, -0.12, 0.06, 0.14], draw: (p) => drawTail(p, sp, 0) });
  parts.push({ name: 'tail2', parent: 'tail1', pivot: [-sp.tailL * 0.55, 0.0], layer: 4, bounds: [-sp.tailL * 0.7 - 0.1, -0.14, 0.06, 0.16], draw: (p) => drawTail(p, sp, 1) });
  const hb = sp.headB || [-0.12, -0.16, 0.34, 0.24];
  parts.push({ name: 'head', parent: 'body', pivot: [L * 0.42, H * 0.22], layer: 7, bounds: hb, draw: (p) => drawQuadHead(p, sp) });
  leg('legBN', 'body', -L * 0.26, 8, false, true);
  leg('legFN', 'body', L * 0.34, 10, false, false);
  return { name, parts, meta: { rig: 'quad', hipY, height: hipY + H * 0.6, L, H, up, lo, spec: sp } };
}

function furEdge(p, pts, jag) { return p.spline(pts.map((q, i) => (jag && i % 2 ? [q[0], q[1], 1] : q))); }

function drawQuadBody(p, sp) {
  const L = sp.bodyL, H = sp.bodyH, c = sp.main, belly = sp.belly || lightOf(c, 0.3);
  if (sp.kind === 'rabbit') {
    const b = p.spline([[L * 0.45, H * 0.35], [L * 0.2, H * 0.62], [-L * 0.3, H * 0.6], [-L * 0.58, H * 0.15], [-L * 0.45, -H * 0.42], [0.0, -H * 0.5], [L * 0.42, -H * 0.3]]);
    p.shape(b, c, { shadeW: 0.04 });
    p.inside(b, p.spline([[L * 0.5, H * 0.0], [L * 0.1, -H * 0.2], [-L * 0.3, -H * 0.35], [-L * 0.2, -H * 0.7], [L * 0.5, -H * 0.6]]), belly);
    for (const q of [[0.0, 0.5], [-0.25, 0.45], [0.2, 0.42]]) p.stroke(p.open([[L * q[0], H * q[1]], [L * (q[0] - 0.05), H * (q[1] - 0.12)]]), shadeOf(c, 0.25), INNER * 0.8, b);
    return;
  }
  if (sp.kind === 'boar') {
    const b = p.spline([[L * 0.5, H * 0.3], [L * 0.3, H * 0.62], [-L * 0.1, H * 0.66], [-L * 0.5, H * 0.45], [-L * 0.58, -H * 0.05], [-L * 0.42, -H * 0.5], [0.0, -H * 0.56], [L * 0.45, -H * 0.42]]);
    p.shape(b, c, { shadeW: 0.06 });
    p.inside(b, p.spline([[L * 0.5, -H * 0.15], [0.0, -H * 0.3], [-L * 0.5, -H * 0.25], [-L * 0.5, -H * 0.8], [L * 0.5, -H * 0.8]]), belly);
    const ridge = []; for (let i = 0; i <= 10; i++) { const t = i / 10; const x = L * (0.35 - t * 0.85); const y = H * (0.6 + Math.sin(t * Math.PI) * 0.12) + (i % 2 ? 0.09 : 0); ridge.push([x, y, i % 2]); }
    ridge.push([-L * 0.5, H * 0.35]); ridge.push([L * 0.3, H * 0.45]);
    p.shape(p.spline(ridge), sp.dark || shadeOf(c, 0.25), { shadeW: 0.02 });
    for (let i = 0; i < 6; i++) p.stroke(p.open([[L * (0.25 - i * 0.13), H * 0.3], [L * (0.2 - i * 0.13), H * 0.0]]), shadeOf(c, 0.22), INNER * 0.8, b);
    return;
  }
  // wolf / wolf king
  const pts = [[L * 0.5, H * 0.32], [L * 0.38, H * 0.62], [L * 0.2, H * 0.55], [L * 0.08, H * 0.7], [-L * 0.05, H * 0.56], [-L * 0.2, H * 0.62], [-L * 0.32, H * 0.48], [-L * 0.45, H * 0.5], [-L * 0.55, H * 0.2], [-L * 0.5, -H * 0.2], [-L * 0.38, -H * 0.42], [-L * 0.1, -H * 0.3], [L * 0.12, -H * 0.42], [L * 0.38, -H * 0.5], [L * 0.52, -H * 0.15]];
  const b = furEdge(p, pts, true);
  p.shape(b, c, { shadeW: 0.05 });
  p.inside(b, p.spline([[L * 0.6, -H * 0.05], [L * 0.2, -H * 0.18], [-L * 0.2, -H * 0.12], [-L * 0.45, -H * 0.2], [-L * 0.5, -H * 0.8], [L * 0.6, -H * 0.8]]), belly);
  p.inside(b, p.spline([[L * 0.45, H * 0.85], [L * 0.3, H * 0.38], [0.0, H * 0.32], [-L * 0.4, H * 0.36], [-L * 0.6, H * 0.85]]), sp.dark || shadeOf(c, 0.2));
  if (sp.mane) {
    const m = furEdge(p, [[L * 0.62, H * 0.5], [L * 0.52, H * 0.9], [L * 0.38, H * 0.72], [L * 0.28, H * 1.0], [L * 0.16, H * 0.7], [L * 0.04, H * 0.85], [L * 0.0, H * 0.3], [L * 0.1, -H * 0.1], [L * 0.3, -H * 0.4], [L * 0.45, -H * 0.2], [L * 0.6, -H * 0.3]], true);
    p.shape(m, sp.mane, { shadeW: 0.05, light: 0.015 });
  }
  if (sp.armor) {
    const a = p.spline([[L * 0.2, H * 0.6], [-L * 0.25, H * 0.66], [-L * 0.35, H * 0.38], [L * 0.15, H * 0.32]]);
    p.shape(a, sp.armor, { sil: false, light: 0.015, shadeW: 0.03 });
    for (let i = 0; i < 3; i++) p.stroke(p.open([[L * (0.12 - i * 0.15), H * 0.62], [L * (0.1 - i * 0.15), H * 0.36]]), shadeOf(sp.armor, 0.3), INNER, a);
  }
  if (sp.scar) p.stroke(p.open([[-L * 0.1, H * 0.35], [-L * 0.02, H * 0.05], [L * 0.04, H * 0.2]]), lightOf(c, 0.4), 0.012, b);
}

function drawQuadHead(p, sp) {
  const c = sp.main, eye = sp.eye || '#2a1b1b';
  p.joint(0, 0, 0.06);
  if (sp.kind === 'rabbit') {
    const ears = sp.earColor || shadeOf(c, 0.05);
    const ear1 = p.spline([[-0.05, 0.08], [-0.13, 0.22], [-0.12, 0.3, 1], [-0.06, 0.24], [0.0, 0.1]]);
    p.shape(ear1, shadeOf(ears, 0.1), { shadeW: 0.015 });
    const ear2 = p.spline([[-0.02, 0.09], [-0.06, 0.24], [-0.04, 0.32, 1], [0.01, 0.24], [0.04, 0.1]]);
    p.shape(ear2, ears, { shadeW: 0.015 }); p.inside(ear2, p.ellipse(-0.015, 0.2, 0.012, 0.06), '#ffb3c1');
    const h = p.spline([[0.17, 0.0], [0.15, 0.08], [0.06, 0.13], [-0.06, 0.1], [-0.1, 0.0], [-0.05, -0.08], [0.08, -0.08]]);
    p.shape(h, c, { shadeW: 0.025 });
    if (sp.horn) { const hn = p.spline([[0.05, 0.12], [0.1, 0.24], [0.13, 0.32, 1], [0.12, 0.2], [0.09, 0.1]]); p.shape(hn, sp.horn, { light: 0.006, shadeW: 0.01 }); for (let i = 0; i < 3; i++) p.stroke(p.open([[0.075 + i * 0.012, 0.15 + i * 0.04], [0.105 + i * 0.008, 0.14 + i * 0.04]]), shadeOf(sp.horn, 0.3), INNER * 0.7); }
    p.fill(p.ellipse(0.08, 0.035, 0.022, 0.026), eye); p.fill(p.circle(0.075, 0.045, 0.008), '#fff');
    p.fill(p.ellipse(0.16, -0.0, 0.014, 0.01), '#e98a9a');
    p.stroke(p.open([[0.15, -0.03], [0.13, -0.04], [0.11, -0.03]]), INK, INNER * 0.7);
    return;
  }
  if (sp.kind === 'boar') {
    const h = p.spline([[0.28, -0.02], [0.27, 0.06], [0.14, 0.13], [-0.02, 0.15], [-0.1, 0.05], [-0.06, -0.1], [0.12, -0.12], [0.24, -0.08]]);
    p.shape(h, c, { shadeW: 0.035 });
    const ear = p.spline([[-0.02, 0.12], [0.0, 0.24, 1], [0.06, 0.13]]);
    p.shape(ear, shadeOf(c, 0.1), { shadeW: 0.01 });
    p.shape(p.ellipse(0.28, -0.02, 0.035, 0.05), sp.snout || '#d88f87', { shadeW: 0.01 });
    p.fill(p.ellipse(0.29, -0.0, 0.008, 0.014), '#4a2a2a'); p.fill(p.ellipse(0.28, -0.04, 0.008, 0.012), '#4a2a2a');
    const tusk = p.spline([[0.2, -0.07], [0.27, -0.03], [0.3, 0.04, 1], [0.24, -0.02], [0.18, -0.04]]);
    p.shape(tusk, sp.tusk || '#f3ead2', { shadeW: 0.008 });
    p.fill(p.ellipse(0.1, 0.06, 0.016, 0.018), sp.eyeGlow || eye);
    if (sp.eyeGlow) p.glow(0.1, 0.06, 0.05, sp.eyeGlow);
    p.stroke(p.open([[0.06, 0.1], [0.13, 0.085]]), INK, 0.012);
    return;
  }
  // wolf
  const s = sp.headS || 1;
  const S = (pts) => pts.map((q) => [q[0] * s, q[1] * s, q[2]]);
  const earB = p.spline(S([[-0.04, 0.1], [-0.06, 0.26, 1], [0.04, 0.12]]));
  p.shape(earB, shadeOf(c, 0.15), { shadeW: 0.012 });
  const h = furEdge(p, S([[0.3, 0.02], [0.28, 0.06], [0.14, 0.1], [0.06, 0.16], [-0.04, 0.14], [-0.1, 0.1], [-0.12, -0.02], [-0.06, -0.1], [0.08, -0.08], [0.2, -0.06], [0.3, -0.03]]), false);
  p.shape(h, c, { shadeW: 0.03 });
  p.inside(h, p.spline(S([[0.31, -0.01], [0.1, -0.02], [-0.02, -0.06], [0.0, -0.2], [0.32, -0.2]])), sp.belly || lightOf(c, 0.3));
  const ear = p.spline(S([[0.0, 0.12], [0.02, 0.29, 1], [0.1, 0.12]]));
  p.shape(ear, c, { shadeW: 0.012 }); p.inside(ear, p.spline(S([[0.025, 0.14], [0.03, 0.24, 1], [0.075, 0.14]])), '#c98e8e');
  p.fill(p.ellipse(0.305 * s, 0.03 * s, 0.022 * s, 0.017 * s), INK);
  const eg = sp.eyeGlow;
  if (eg) p.glow(0.12 * s, 0.065 * s, 0.07 * s, eg);
  p.fill(p.spline(S([[0.08, 0.075], [0.15, 0.08], [0.16, 0.055], [0.09, 0.05]])), eg || '#e8c040');
  p.fill(p.ellipse(0.13 * s, 0.065 * s, 0.008 * s, 0.012 * s), INK);
  p.stroke(p.open(S([[0.06, 0.1], [0.165, 0.085]])), INK, 0.012);
  // open jaw with fangs
  p.fill(p.spline(S([[0.28, -0.04], [0.12, -0.06], [0.1, -0.09], [0.26, -0.08]])), '#5a2030');
  for (const x of [0.25, 0.2, 0.14]) p.fill(p.poly(S([[x, -0.045], [x + 0.012, -0.075], [x + 0.022, -0.045]])), '#ffffff');
}

function drawLegUp(p, sp, dark, back) {
  const up = sp.legUp, r = sp.legR || 0.045; const c = shadeOf(sp.main, dark);
  p.joint(0, 0, r * 1.8);
  if (sp.kind === 'rabbit' && back) { const t = p.spline([[-r * 2.0, r * 1.5], [r * 1.6, r * 1.6], [r * 1.4, -up * 0.6], [0.0, -up - r * 0.5], [-r * 1.6, -up * 0.5]]); p.shape(t, c, { shadeW: 0.02 }); return; }
  const a = p.capsule(0, 0, 0, -up, r * (back ? 1.6 : 1.35), r * 0.95);
  p.shape(a, c, { shadeW: r * 0.6 });
}
function drawLegLo(p, sp, dark, back) {
  const lo = sp.legLo, r = (sp.legR || 0.045) * 0.85; const c = shadeOf(sp.main, dark);
  p.joint(0, 0, r * 1.4);
  const a = p.capsule(0, 0, 0, -lo + r, r, r * 0.85);
  p.shape(a, c, { shadeW: r * 0.6 });
  const paw = sp.kind === 'boar' ? p.spline([[-r * 1.0, -lo + r * 1.4], [r * 1.0, -lo + r * 1.4], [r * 1.2, -lo, 1], [-r * 1.1, -lo, 1]]) : p.spline([[-r * 1.1, -lo + r * 1.5], [r * 1.0, -lo + r * 1.6], [r * 2.2, -lo + r * 0.5], [r * 2.2, -lo, 1], [-r * 1.2, -lo, 1]]);
  p.shape(paw, sp.kind === 'boar' ? '#3a2a24' : shadeOf(sp.paw || sp.main, dark + 0.05), { shadeW: 0.01 });
  if (sp.claws) for (let i = 0; i < 3; i++) p.fill(p.poly([[r * (0.6 + i * 0.6), -lo + 0.005], [r * (0.9 + i * 0.6), -lo - 0.025], [r * (1.1 + i * 0.6), -lo + 0.01]]), '#f2eee2');
}
function drawTail(p, sp, seg) {
  const c = sp.main, T = sp.tailL;
  p.joint(0, 0, seg ? 0.05 : 0.0001);
  if (sp.kind === 'rabbit') { if (seg) return; p.shape(p.circle(-0.03, 0.02, 0.06), lightOf(c, 0.3), { shadeW: 0.015 }); return; }
  if (sp.kind === 'boar') { if (seg) return; p.stroke(p.spline([[0, 0], [-0.06, 0.03], [-0.09, -0.02], [-0.06, -0.05]], false), INK, 0.03); p.stroke(p.spline([[0, 0], [-0.06, 0.03], [-0.09, -0.02], [-0.06, -0.05]], false), shadeOf(c, 0.1), 0.014); return; }
  const w = sp.tailW || 0.07;
  const pts = seg === 0 ? [[0.03, w * 0.7], [-T * 0.3, w * 1.1], [-T * 0.6, w * 0.9], [-T * 0.62, -w * 0.9], [-T * 0.3, -w * 1.0], [0.03, -w * 0.6]] : [[0.04, w * 0.95], [-T * 0.25, w * 1.2, 1], [-T * 0.4, w * 0.8], [-T * 0.6, w * 0.5], [-T * 0.75, 0.0, 1], [-T * 0.5, -w * 0.7], [-T * 0.25, -w * 1.1, 1], [0.04, -w * 0.9]];
  const t = p.spline(pts);
  p.shape(t, seg ? lightOf(c, 0.05) : c, { shadeW: 0.025 });
  if (seg && sp.tailTip) p.inside(t, p.ellipse(-T * 0.6, 0, T * 0.22, w * 1.2), sp.tailTip);
}

// ---------------------------------------------------------------- blob (slime)
export function blobDef(name, sp) {
  const R = sp.r || 0.36;
  const parts = [
    { name: 'body', parent: null, pivot: [0, 0], layer: 1, bounds: [-R * 1.15, -0.02, R * 1.15, R * 1.75], draw: (p) => drawBlobBody(p, sp, R) },
    { name: 'face', parent: 'body', pivot: [R * 0.25, R * 0.6], layer: 2, bounds: [-R * 0.6, -R * 0.45, R * 0.75, R * 0.45], draw: (p) => drawBlobFace(p, sp, R) },
    { name: 'sprout', parent: 'body', pivot: [-R * 0.05, R * 1.48], layer: 0, bounds: [-R * 0.55, -0.04, R * 0.55, R * 0.6], draw: (p) => drawSprout(p, sp, R) },
  ];
  return { name, parts, meta: { rig: 'blob', R, height: R * 1.6, spec: sp } };
}
function drawBlobBody(p, sp, R) {
  const c = sp.main;
  const b = p.spline([[0.0, R * 1.52], [-R * 0.55, R * 1.22], [-R * 1.0, R * 0.55], [-R * 1.05, R * 0.12], [-R * 0.7, 0.0], [R * 0.7, 0.0], [R * 1.05, R * 0.12], [R * 1.0, R * 0.55], [R * 0.55, R * 1.22]]);
  p.shape(b, c, { shadeW: R * 0.2, shadeAmt: 0.22 });
  p.inside(b, p.ellipse(R * 0.1, R * 0.45, R * 0.6, R * 0.35), lightOf(c, 0.18));
  if (sp.core) { p.glow(-R * 0.1, R * 0.5, R * 0.5, sp.core); p.fill(p.circle(-R * 0.1, R * 0.5, R * 0.14), lightOf(sp.core, 0.4)); }
  p.fill(p.ellipse(-R * 0.45, R * 1.0, R * 0.18, R * 0.1, 0.6), 'rgba(255,255,255,0.85)');
  p.fill(p.circle(-R * 0.68, R * 0.72, R * 0.06), 'rgba(255,255,255,0.8)');
}
function drawBlobFace(p, sp, R) {
  p.joint(0, 0, 0.0001);
  const e = sp.eye || '#1c1424';
  p.fill(p.ellipse(-R * 0.18, R * 0.05, R * 0.1, R * 0.15), e);
  p.fill(p.ellipse(R * 0.32, R * 0.05, R * 0.08, R * 0.14), e);
  p.fill(p.circle(-R * 0.2, R * 0.11, R * 0.04), '#fff'); p.fill(p.circle(R * 0.3, R * 0.11, R * 0.035), '#fff');
  if (sp.angry) { p.stroke(p.open([[-R * 0.32, R * 0.28], [-R * 0.06, R * 0.2]]), e, 0.016); p.stroke(p.open([[R * 0.45, R * 0.27], [R * 0.2, R * 0.2]]), e, 0.016); }
  p.stroke(p.spline([[R * 0.0, -R * 0.15], [R * 0.08, -R * 0.22], [R * 0.16, -R * 0.15]], false), e, 0.012);
  p.f.globalAlpha = 0.4; p.fill(p.ellipse(-R * 0.35, -R * 0.12, R * 0.09, R * 0.04), '#ff7a9a'); p.fill(p.ellipse(R * 0.48, -R * 0.12, R * 0.07, R * 0.04), '#ff7a9a'); p.f.globalAlpha = 1;
}
function drawSprout(p, sp, R) {
  p.joint(0, 0, 0.0001);
  if (sp.crown) {
    const c = p.poly([[-R * 0.32, 0.0], [-R * 0.38, R * 0.32], [-R * 0.18, R * 0.16], [0, R * 0.4], [R * 0.18, R * 0.16], [R * 0.38, R * 0.32], [R * 0.32, 0.0]]);
    p.shape(c, sp.crown, { light: 0.01, shadeW: 0.015 }); return;
  }
  const lc = sp.leaf || '#6cc04a';
  p.shape(p.capsule(0, 0, 0.0, R * 0.25, 0.012, 0.01), shadeOf(lc, 0.2));
  p.shape(p.spline([[0.0, R * 0.22], [R * 0.25, R * 0.42], [R * 0.48, R * 0.35, 1], [R * 0.25, R * 0.2]]), lc, { shadeW: 0.012 });
  p.shape(p.spline([[0.0, R * 0.2], [-R * 0.2, R * 0.36], [-R * 0.4, R * 0.28, 1], [-R * 0.2, R * 0.16]]), shadeOf(lc, 0.08), { shadeW: 0.012 });
}

// ---------------------------------------------------------------- flyer (bat / wisp)
export function flyerDef(name, sp) {
  const R = sp.r || 0.22, W = sp.wing || 0.4;
  const hover = sp.hover || 1.3;
  const ghost = sp.kind === 'wisp';
  const parts = [];
  parts.push({ name: 'body', parent: null, pivot: [0, hover], layer: 3, bounds: ghost ? [-R * 1.3, -R * 2.6, R * 1.3, R * 1.5] : [-R * 1.2, -R * 1.3, R * 1.2, R * 1.2], draw: (p) => drawFlyerBody(p, sp, R) });
  parts.push({ name: 'wingFI', parent: 'body', pivot: ghost ? [-R * 0.6, -R * 0.05] : [-R * 0.1, R * 0.35], layer: 0, bounds: ghost ? [-R * 0.5, -R * 1.2, R * 0.5, R * 0.3] : [-W * 0.65, -W * 0.15, 0.06, W * 0.55], draw: (p) => drawWing(p, sp, W, R, 0, true) });
  parts.push({ name: 'wingFO', parent: 'wingFI', pivot: ghost ? [0, -R * 0.5] : [-W * 0.5, W * 0.25], layer: 0.5, bounds: ghost ? [-R * 0.5, -R * 0.6, R * 0.5, R * 0.2] : [-W * 0.7, -W * 0.25, 0.06, W * 0.5], draw: (p) => drawWing(p, sp, W, R, 1, true) });
  if (ghost) {
    parts.push({ name: 'tail1', parent: 'body', pivot: [-R * 0.1, -R * 1.9], layer: 2, bounds: [-R * 0.9, -R * 1.3, R * 0.9, R * 0.3], draw: (p) => drawWispTail(p, sp, R) });
  } else {
    parts.push({ name: 'feet', parent: 'body', pivot: [-R * 0.05, -R * 0.75], layer: 2, bounds: [-R * 0.5, -R * 0.6, R * 0.5, R * 0.2], draw: (p) => drawBatFeet(p, sp, R) });
  }
  parts.push({ name: 'head', parent: 'body', pivot: [R * 0.35, R * 0.45], layer: 4, bounds: [-R * 0.9, -R * 0.75, R * 0.95, R * 1.4], draw: (p) => drawFlyerHead(p, sp, R) });
  parts.push({ name: 'wingNI', parent: 'body', pivot: ghost ? [R * 0.7, -R * 0.1] : [R * 0.05, R * 0.3], layer: 5, bounds: ghost ? [-R * 0.5, -R * 1.2, R * 0.5, R * 0.3] : [-W * 0.65, -W * 0.15, 0.06, W * 0.55], draw: (p) => drawWing(p, sp, W, R, 0, false) });
  parts.push({ name: 'wingNO', parent: 'wingNI', pivot: ghost ? [0, -R * 0.5] : [-W * 0.5, W * 0.25], layer: 5.5, bounds: ghost ? [-R * 0.5, -R * 0.6, R * 0.5, R * 0.2] : [-W * 0.7, -W * 0.25, 0.06, W * 0.5], draw: (p) => drawWing(p, sp, W, R, 1, false) });
  return { name, parts, meta: { rig: 'flyer', hover, height: hover + R, R, spec: sp } };
}
function drawFlyerBody(p, sp, R) {
  const c = sp.main;
  if (sp.kind === 'wisp') {
    const b = p.spline([[0.0, R * 1.35], [-R * 0.9, R * 0.8], [-R * 1.1, -R * 0.2], [-R * 0.7, -R * 1.2], [-R * 0.2, -R * 2.1], [R * 0.4, -R * 1.2], [R * 1.0, -R * 0.3], [R * 0.95, R * 0.7]]);
    p.glow(0, 0, R * 1.6, sp.glow || 'rgba(140,220,255,0.6)');
    p.shape(b, c, { shadeW: R * 0.2 });
    p.inside(b, p.ellipse(R * 0.1, R * 0.1, R * 0.55, R * 0.7), lightOf(c, 0.35));
    return;
  }
  const b = p.spline([[R * 0.5, R * 0.75], [-R * 0.4, R * 0.85], [-R * 0.85, R * 0.1], [-R * 0.55, -R * 0.75], [R * 0.2, -R * 0.85], [R * 0.75, -R * 0.1]]);
  p.shape(b, c, { shadeW: R * 0.25 });
  p.inside(b, p.ellipse(R * 0.25, -R * 0.15, R * 0.4, R * 0.5), sp.belly || lightOf(c, 0.2));
  for (let i = 0; i < 3; i++) p.stroke(p.open([[R * (0.05 + i * 0.15), -R * 0.5], [R * (0.15 + i * 0.15), -R * 0.1]]), shadeOf(sp.belly || c, 0.25), INNER * 0.7, b);
}
function drawFlyerHead(p, sp, R) {
  const c = sp.main;
  p.joint(0, 0, R * 0.4);
  if (sp.kind === 'wisp') {
    p.fill(p.ellipse(R * 0.05, R * 0.15, R * 0.14, R * 0.22), '#1a2340');
    p.fill(p.ellipse(R * 0.5, R * 0.15, R * 0.11, R * 0.2), '#1a2340');
    p.fill(p.circle(R * 0.03, R * 0.22, R * 0.05), '#ffffff'); p.fill(p.circle(R * 0.48, R * 0.22, R * 0.04), '#ffffff');
    p.fill(p.ellipse(R * 0.28, -R * 0.2, R * 0.1, R * 0.13), '#1a2340');
    return;
  }
  const ears = p.spline([[-R * 0.45, R * 0.35], [-R * 0.55, R * 1.25, 1], [-R * 0.1, R * 0.55], [R * 0.15, R * 1.3, 1], [R * 0.45, R * 0.4]]);
  p.shape(ears, shadeOf(c, 0.05), { shadeW: 0.02 });
  p.inside(ears, p.spline([[-R * 0.4, R * 0.45], [-R * 0.48, R * 1.05, 1], [-R * 0.2, R * 0.55]]), sp.inner || '#e48fb0');
  const h = p.spline([[R * 0.8, R * 0.0], [R * 0.6, R * 0.5], [0.0, R * 0.62], [-R * 0.55, R * 0.3], [-R * 0.5, -R * 0.35], [R * 0.2, -R * 0.55]]);
  p.shape(h, c, { shadeW: R * 0.2 });
  const eg = sp.eyeGlow || '#ffe46b';
  p.glow(R * 0.3, R * 0.15, R * 0.35, eg);
  p.fill(p.ellipse(R * 0.18, R * 0.15, R * 0.11, R * 0.13), eg); p.fill(p.ellipse(R * 0.55, R * 0.15, R * 0.08, R * 0.12), eg);
  p.fill(p.ellipse(R * 0.2, R * 0.14, R * 0.035, R * 0.08), INK); p.fill(p.ellipse(R * 0.56, R * 0.14, R * 0.025, R * 0.07), INK);
  p.fill(p.spline([[R * 0.15, -R * 0.2], [R * 0.6, -R * 0.2], [R * 0.4, -R * 0.38]]), '#5a1f35');
  p.fill(p.poly([[R * 0.22, -R * 0.2], [R * 0.27, -R * 0.36], [R * 0.32, -R * 0.2]]), '#fff');
  p.fill(p.poly([[R * 0.45, -R * 0.2], [R * 0.49, -R * 0.33], [R * 0.53, -R * 0.2]]), '#fff');
}
function drawWing(p, sp, W, R, seg, far) {
  const c = shadeOf(sp.wingColor || sp.main, far ? 0.15 : 0);
  p.joint(0, 0, seg ? 0.04 : 0.0001);
  if (sp.kind === 'wisp') {
    const a = seg ? p.spline([[-R * 0.16, R * 0.05], [R * 0.16, R * 0.05], [R * 0.2, -R * 0.2], [0, -R * 0.32, 1], [-R * 0.2, -R * 0.2]]) : p.capsule(0, 0, 0, -R * 0.5, R * 0.15, R * 0.13);
    p.shape(a, lightOf(sp.main, far ? 0.0 : 0.15), { shadeW: 0.02 });
    return;
  }
  const mem = sp.membrane || lightOf(c, 0.12);
  if (seg === 0) {
    const w = p.spline([[0.02, 0.04], [-W * 0.25, W * 0.22], [-W * 0.52, W * 0.3, 1], [-W * 0.42, W * 0.05], [-W * 0.3, -W * 0.08, 1], [-W * 0.12, 0.0], [0.03, -0.03]]);
    p.shape(w, mem, { shadeW: 0.025 });
    p.stroke(p.open([[0, 0], [-W * 0.52, W * 0.3]]), c, 0.02, w);
  } else {
    const w = p.spline([[0.03, 0.02], [-W * 0.3, W * 0.35], [-W * 0.62, W * 0.42, 1], [-W * 0.55, W * 0.15], [-W * 0.62, -W * 0.05, 1], [-W * 0.38, 0.0], [-W * 0.3, -W * 0.18, 1], [-W * 0.15, -W * 0.02], [0.02, -W * 0.15, 1]]);
    p.shape(w, mem, { shadeW: 0.025 });
    p.stroke(p.open([[0, 0], [-W * 0.62, W * 0.42]]), c, 0.018, w);
    p.stroke(p.open([[0, 0], [-W * 0.62, -W * 0.05]]), c, 0.014, w);
    p.stroke(p.open([[0, 0], [-W * 0.3, -W * 0.18]]), c, 0.012, w);
  }
}
function drawBatFeet(p, sp, R) {
  p.joint(0, 0, 0.0001);
  const c = shadeOf(sp.main, 0.2);
  for (const x of [-R * 0.15, R * 0.15]) { p.shape(p.capsule(x, 0, x + 0.01, -R * 0.35, 0.018, 0.014), c); p.stroke(p.spline([[x - 0.03, -R * 0.38], [x, -R * 0.45], [x + 0.03, -R * 0.38]], false), INK, 0.01); }
}
function drawWispTail(p, sp, R) {
  p.joint(0, 0, R * 0.3);
  const t = p.spline([[-R * 0.4, R * 0.2], [R * 0.4, R * 0.2], [R * 0.3, -R * 0.5], [R * 0.6, -R * 1.1, 1], [0.0, -R * 0.7], [-R * 0.5, -R * 1.2, 1], [-R * 0.3, -R * 0.4]]);
  p.shape(t, lightOf(sp.main, 0.05), { shadeW: 0.02 });
}
