// 3D weapons. Bone-local: grip centre at origin, blade/head toward +Y.
import * as THREE from 'three';
import { slab, cyl, sphere, rbox, cone, torus, at, ellipsoid } from './shapes.js';
import { shadeOf, lightOf } from '../core/util.js';

export function weaponLength(w) { return w.len || { dagger: 0.36, great: 1.05, spear: 1.1, katana: 0.85, rapier: 0.85, mace: 0.55 }[w.type] || 0.74; }

function grip(B, bone, len0, len1, r, col) {
  B.add(bone, at(cyl(r, r, len0 + len1, 8), 0, (len1 - len0) / 2, 0), col);
  for (let y = -len0 + 0.03; y < len1 - 0.02; y += 0.035) B.add(bone, at(torus(r * 1.02, r * 0.28, 3, 8), 0, y, 0, Math.PI / 2), shadeOf(col, 0.3), { outline: false });
}
function bladeShape(W, L, tip = 0.12, base = 0.09) { return [[-W, base], [W, base], [W * 0.92, L - tip], [0, L + 0.02], [-W * 0.92, L - tip]]; }

export function buildWeapon(B, bone, w) {
  const L = weaponLength(w);
  const metal = w.metal || '#cfd8e3', hilt = w.hilt || '#c79a3e', gripC = w.grip || '#5b3a2a', glow = w.glow;
  const edge = (W, y0, y1, z = 0.0) => { if (glow) B.add(bone, at(rbox(0.008, y1 - y0, 0.012, 0.003), W, (y0 + y1) / 2, z), glow, { glow: 1, outline: false }); };
  switch (w.type) {
    case 'dagger': {
      grip(B, bone, 0.06, 0.04, 0.017, gripC);
      B.add(bone, at(rbox(0.12, 0.022, 0.035, 0.008), 0, 0.045, 0), hilt);
      B.add(bone, slab(bladeShape(0.026, L, 0.08, 0.055), 0.012, 0.004), metal);
      edge(0.02, 0.07, L * 0.85); break;
    }
    case 'great': case 'cursed': {
      const cursed = w.type === 'cursed';
      grip(B, bone, 0.22, 0.06, 0.022, gripC);
      B.add(bone, at(sphere(0.034, 8, 6), 0, -0.25, 0), hilt);
      B.add(bone, at(rbox(cursed ? 0.34 : 0.3, 0.05, 0.06, 0.015), 0, 0.075, 0), hilt);
      if (cursed) for (const s of [-1, 1]) B.add(bone, at(cone(0.025, 0.12, 6), s * 0.17, 0.12, 0, 0, 0, -s * 0.6), hilt);
      const W = cursed ? 0.1 : 0.085;
      const pts = cursed ? [[-W * 0.8, 0.1], [W * 0.8, 0.1], [W, L * 0.35], [W * 1.3, L * 0.42], [W * 0.95, L * 0.5], [W * 0.9, L * 0.8], [W * 1.2, L * 0.86], [W * 0.6, L * 0.95], [0, L + 0.12], [-W * 0.8, L * 0.9], [-W, L * 0.6], [-W * 1.25, L * 0.55], [-W * 0.9, L * 0.45], [-W, L * 0.2]] : bladeShape(W, L, 0.16, 0.1);
      B.add(bone, slab(pts, 0.022, 0.006), metal);
      B.add(bone, at(rbox(0.028, L * 0.7, 0.026, 0.006), 0, L * 0.45, 0), shadeOf(metal, 0.2), { outline: false });
      if (glow) { B.add(bone, at(rbox(0.01, L * 0.75, 0.03, 0.003), 0, L * 0.45, 0), glow, { glow: 1, outline: false }); }
      break;
    }
    case 'katana': {
      B.add(bone, at(cyl(0.02, 0.022, 0.24, 8), 0, -0.08, 0), gripC);
      for (let y = -0.18; y < 0.03; y += 0.04) B.add(bone, at(new THREE.OctahedronGeometry(0.014, 0), 0, y, 0.016), w.wrap || '#e8e2d0', { outline: false });
      B.add(bone, at(cyl(0.062, 0.062, 0.014, 14), 0, 0.045, 0), hilt);
      const pts = []; const n = 10; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([0.018 + Math.sin(t * Math.PI * 0.5) * 0.02 * t, 0.06 + t * L]); }
      const back = []; for (let i = n; i >= 0; i--) { const t = i / n; back.push([-0.016 + Math.sin(t * Math.PI * 0.5) * 0.03 * t, 0.06 + t * L - (i === n ? 0.06 : 0)]); }
      B.add(bone, slab([...pts, [0.02, L + 0.1], ...back], 0.012, 0.003), metal);
      edge(0.035, 0.1, L * 0.95); break;
    }
    case 'rapier': {
      grip(B, bone, 0.11, 0.04, 0.016, gripC);
      B.add(bone, at(sphere(0.026, 8, 6), 0, -0.13, 0), hilt);
      B.add(bone, at(cyl(0.06, 0.02, 0.05, 12, true), 0, 0.065, 0), hilt);
      B.add(bone, at(torus(0.07, 0.009, 4, 14, Math.PI * 1.2), 0.0, -0.02, 0, 0, Math.PI / 2, 0.4), hilt);
      B.add(bone, at(cyl(0.008, 0.013, L, 6), 0, 0.09 + L / 2, 0), metal);
      B.add(bone, at(cone(0.008, 0.06, 6), 0, 0.09 + L + 0.03, 0), metal);
      if (glow) B.add(bone, at(cyl(0.003, 0.006, L * 0.8, 4), 0.006, 0.09 + L * 0.45, 0.004), glow, { glow: 1, outline: false });
      break;
    }
    case 'mace': {
      grip(B, bone, 0.1, L * 0.7, 0.019, w.shaft || '#6a4a32');
      B.add(bone, at(cyl(0.03, 0.03, 0.04, 10), 0, -0.12, 0), hilt);
      const head = new THREE.IcosahedronGeometry(0.075, 0); B.add(bone, at(head, 0, L * 0.78, 0), metal, { flat: true });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.add(bone, at(cone(0.022, 0.07, 5), Math.cos(a) * 0.08, L * 0.78, Math.sin(a) * 0.08, 0, -a, -Math.PI / 2), lightOf(metal, 0.1)); }
      B.add(bone, at(cone(0.022, 0.08, 5), 0, L * 0.78 + 0.1, 0), lightOf(metal, 0.1));
      if (glow) B.add(bone, at(torus(0.085, 0.008, 3, 16), 0, L * 0.78, 0, Math.PI / 2), glow, { glow: 1, outline: false });
      break;
    }
    case 'spear': {
      B.add(bone, at(cyl(0.017, 0.017, L + 0.6, 8), 0, (L - 0.6) / 2, 0), w.shaft || '#8a5a36');
      B.add(bone, at(cyl(0.024, 0.02, 0.06, 8), 0, L - 0.03, 0), hilt);
      B.add(bone, slab([[0, L + 0.3], [0.05, L + 0.1], [0.03, L], [-0.03, L], [-0.05, L + 0.1]], 0.016, 0.004), metal);
      B.add(bone, at(sphere(0.02, 6, 5), 0, -0.6, 0), hilt);
      if (w.tassel) B.add(bone, at(cone(0.03, 0.12, 6), 0.02, L - 0.1, 0, Math.PI), w.tassel);
      if (glow) B.add(bone, at(rbox(0.008, 0.2, 0.02, 0.003), 0, L + 0.12, 0), glow, { glow: 1, outline: false });
      break;
    }
    case 'staff': {
      B.add(bone, at(cyl(0.02, 0.02, L + 0.55, 8), 0, (L - 0.55) / 2, 0), w.shaft || '#7b5233');
      B.add(bone, at(new THREE.OctahedronGeometry(0.06, 0), 0, L + 0.1, 0), w.gem || '#7fd6ff', { glow: 0.8 });
      B.add(bone, at(torus(0.06, 0.012, 4, 12), 0, L + 0.02, 0, Math.PI / 2), hilt); break;
    }
    case 'hammer': {
      grip(B, bone, 0.1, L * 0.85, 0.02, gripC);
      B.add(bone, at(rbox(0.26, 0.12, 0.12, 0.02), 0, L * 0.9, 0), w.headColor || '#6e7178'); break;
    }
    case 'axe': {
      grip(B, bone, 0.1, L * 0.95, 0.019, gripC);
      B.add(bone, slab([[0.02, L - 0.02], [0.13, L + 0.06], [0.22, L + 0.02], [0.2, L - 0.18], [0.21, L - 0.3], [0.12, L - 0.24], [0.02, L - 0.18]], 0.018, 0.004), metal); break;
    }
    case 'club': {
      B.add(bone, at(cyl(0.025, 0.07, L + 0.1, 8), 0, L / 2 - 0.05, 0), w.shaft || '#7a5232'); break;
    }
    default: { // one-handed straight sword
      grip(B, bone, 0.11, 0.05, 0.019, gripC);
      B.add(bone, at(sphere(0.03, 8, 6), 0, -0.13, 0), hilt);
      if (w.guard === 'wing') { for (const s of [-1, 1]) B.add(bone, at(cone(0.022, 0.12, 6), s * 0.07, 0.075, 0, 0, 0, -s * 1.2), hilt); B.add(bone, at(rbox(0.08, 0.04, 0.05, 0.012), 0, 0.065, 0), hilt); }
      else B.add(bone, at(rbox(0.22, 0.035, 0.05, 0.012), 0, 0.065, 0), hilt);
      if (w.gem) B.add(bone, at(new THREE.OctahedronGeometry(0.018, 0), 0, 0.065, 0.026), w.gem, { glow: 0.7, outline: false });
      const W = w.width || 0.038;
      B.add(bone, slab(bladeShape(W, L, 0.12, 0.08), 0.014, 0.004), metal);
      B.add(bone, at(rbox(0.012, L * 0.62, 0.018, 0.004), 0, L * 0.42, 0), shadeOf(metal, 0.18), { outline: false });
      edge(W * 0.8, 0.1, L * 0.86);
    }
  }
}
