// Procedural weapon drawings. Local space: pivot = grip centre, blade points toward +Y.
import { shadeOf, lightOf } from '../core/util.js';
import { INK, INNER } from './paint.js';

export function weaponBounds(w) {
  const L = w.len || 0.8;
  switch (w.type) {
    case 'spear': return [-0.08, -0.62, 0.08, L + 0.3];
    case 'staff': return [-0.09, -0.6, 0.09, L + 0.2];
    case 'hammer': return [-0.16, -0.14, 0.16, L + 0.14];
    case 'axe': return [-0.08, -0.14, 0.24, L + 0.08];
    case 'great': return [-0.16, -0.24, 0.16, L + 0.14];
    case 'cursed': return [-0.2, -0.26, 0.2, L + 0.16];
    case 'katana': return [-0.08, -0.22, 0.12, L + 0.08];
    case 'dagger': return [-0.08, -0.1, 0.08, L + 0.06];
    case 'club': return [-0.1, -0.12, 0.1, L + 0.1];
    default: return [-0.12, -0.16, 0.12, L + 0.1];
  }
}

function blade(p, pts, metal, edgeC, glow) {
  const b = p.spline(pts);
  p.shape(b, metal, { shadeW: 0.016, shadeColor: shadeOf(metal, 0.22) });
  return b;
}

export function drawWeapon(p, w) {
  const L = w.len || 0.8;
  const metal = w.metal || '#cfd8e3';
  const hilt = w.hilt || '#c79a3e';
  const grip = w.grip || '#5b3a2a';
  const glow = w.glow;
  p.joint(0, 0, 0.0001);
  const gripPath = (len0, len1, r) => { const g = p.rrect(-r, -len0, r * 2, len0 + len1, r * 0.8); p.shape(g, grip, { shadeW: r * 0.6 }); for (let y = -len0 + 0.02; y < len1 - 0.01; y += 0.028) p.stroke(p.open([[-r, y], [r, y + 0.016]]), shadeOf(grip, 0.35), INNER * 0.6, g); };
  switch (w.type) {
    case 'spear': {
      const sh = p.rrect(-0.018, -0.6, 0.036, L + 0.62, 0.015);
      p.shape(sh, w.shaft || '#8a5a36', { shadeW: 0.012 });
      const tip = blade(p, [[0.0, L + 0.28, 1], [0.05, L + 0.1], [0.03, L - 0.02], [-0.03, L - 0.02], [-0.05, L + 0.1]], metal);
      p.stroke(p.open([[0, L + 0.25], [0, L]]), shadeOf(metal, 0.3), INNER * 0.8, tip);
      p.shape(p.rrect(-0.03, L - 0.06, 0.06, 0.05, 0.01), hilt, { shadeW: 0.008 });
      if (w.tassel) p.shape(p.spline([[0.02, L - 0.07], [0.07, L - 0.15], [0.05, L - 0.28, 1], [0.0, L - 0.16]]), w.tassel, { shadeW: 0.01 });
      break;
    }
    case 'staff': {
      const sh = p.spline([[-0.018, -0.58], [0.018, -0.58], [0.02, L - 0.05], [0.05, L + 0.02], [0.0, L + 0.08], [-0.05, L + 0.02], [-0.02, L - 0.05]]);
      p.shape(sh, w.shaft || '#7b5233', { shadeW: 0.012 });
      if (glow) p.glow(0, L + 0.06, 0.13, glow);
      p.shape(p.poly([[0, L + 0.18], [0.045, L + 0.06], [0, L - 0.01], [-0.045, L + 0.06]]), w.gem || '#7fd6ff', { light: 0.01, shadeW: 0.01 });
      break;
    }
    case 'hammer': {
      gripPath(0.12, L * 0.85, 0.022);
      const head = p.rrect(-0.15, L * 0.82, 0.3, 0.14, 0.02);
      p.shape(head, w.headColor || '#6e7178', { light: 0.012, shadeW: 0.03 });
      p.stroke(p.open([[-0.15, L * 0.82 + 0.03], [0.15, L * 0.82 + 0.03]]), shadeOf('#6e7178', 0.3), INNER, head);
      break;
    }
    case 'axe': {
      gripPath(0.12, L * 0.95, 0.02);
      const ax = blade(p, [[0.02, L - 0.02], [0.13, L + 0.06], [0.22, L + 0.02, 1], [0.2, L - 0.18], [0.21, L - 0.3, 1], [0.12, L - 0.24], [0.02, L - 0.18]], metal);
      p.stroke(p.spline([[0.2, L + 0.0], [0.19, L - 0.15], [0.2, L - 0.28]], false), lightOf(metal, 0.4), 0.01, ax);
      break;
    }
    case 'club': {
      const c = p.spline([[-0.025, -0.1], [0.025, -0.1], [0.07, L * 0.7], [0.08, L + 0.05], [0.0, L + 0.09], [-0.08, L + 0.05], [-0.07, L * 0.7]]);
      p.shape(c, w.shaft || '#7a5232', { shadeW: 0.02 });
      for (let i = 0; i < 3; i++) p.shape(p.poly([[0.07, L * (0.6 + i * 0.15)], [0.12, L * (0.64 + i * 0.15)], [0.07, L * (0.68 + i * 0.15)]]), '#cfcfcf', { shadeW: 0.004 });
      break;
    }
    case 'dagger': {
      gripPath(0.07, 0.05, 0.02);
      p.shape(p.rrect(-0.07, 0.04, 0.14, 0.025, 0.01), hilt, { shadeW: 0.008 });
      blade(p, [[-0.025, 0.065], [0.025, 0.065], [0.022, L * 0.75], [0.0, L, 1], [-0.022, L * 0.75]], metal);
      break;
    }
    case 'rapier': {
      gripPath(0.11, 0.05, 0.018);
      p.shape(p.circle(0, -0.13, 0.026), hilt, { light: 0.006, shadeW: 0.008 });
      const cup = p.spline([[-0.08, 0.05], [0.0, 0.1], [0.08, 0.05], [0.06, 0.02], [0.0, 0.05], [-0.06, 0.02]]);
      p.shape(cup, hilt, { light: 0.008, shadeW: 0.01 });
      const loop = p.spline([[0.02, 0.06], [0.1, -0.02], [0.06, -0.12], [0.02, -0.1]], false);
      p.stroke(loop, INK, 0.03); p.stroke(loop, hilt, 0.016);
      const bl = blade(p, [[-0.014, 0.08], [0.014, 0.08], [0.01, L * 0.85], [0.0, L + 0.04, 1], [-0.01, L * 0.85]], metal);
      if (glow) p.stroke(p.open([[0, 0.1], [0, L * 0.9]]), lightOf(glow, 0.2), 0.006, bl);
      break;
    }
    case 'katana': {
      const g = p.rrect(-0.022, -0.2, 0.044, 0.2, 0.012);
      p.shape(g, grip, { shadeW: 0.01 });
      for (let y = -0.18; y < 0.0; y += 0.035) { p.fill(p.poly([[-0.02, y], [0.0, y + 0.017], [0.02, y], [0.0, y - 0.017]]), w.wrap || '#e8e2d0'); }
      p.shape(p.ellipse(0, 0.012, 0.06, 0.016), hilt, { light: 0.006, shadeW: 0.008 });
      const bl = blade(p, [[-0.02, 0.03], [0.022, 0.03], [0.045, L * 0.6], [0.06, L * 0.9], [0.03, L + 0.06, 1], [0.025, L * 0.85], [0.0, L * 0.5]], metal);
      p.stroke(p.spline([[0.02, 0.05], [0.035, L * 0.5], [0.045, L * 0.92]], false), lightOf(metal, 0.45), 0.008, bl);
      if (glow) p.stroke(p.spline([[0.005, 0.06], [0.02, L * 0.5], [0.035, L * 0.85]], false), glow, 0.006, bl);
      break;
    }
    case 'great': case 'cursed': {
      const cursed = w.type === 'cursed';
      gripPath(0.2, 0.06, 0.024);
      p.shape(p.circle(0, -0.22, 0.033), hilt, { light: 0.008, shadeW: 0.01 });
      const guard = cursed ? p.spline([[-0.19, 0.12, 1], [-0.1, 0.06], [0.0, 0.09], [0.1, 0.06], [0.19, 0.12, 1], [0.12, 0.03], [0.0, 0.04], [-0.12, 0.03]]) : p.rrect(-0.15, 0.05, 0.3, 0.05, 0.015);
      p.shape(guard, hilt, { light: 0.01, shadeW: 0.012 });
      const W = cursed ? 0.1 : 0.085;
      const pts = cursed ? [[-W * 0.8, 0.09], [W * 0.8, 0.09], [W, L * 0.35], [W * 1.25, L * 0.42, 1], [W * 0.95, L * 0.5], [W * 0.9, L * 0.8], [W * 1.15, L * 0.86, 1], [W * 0.6, L * 0.95], [0.0, L + 0.12, 1], [-W * 0.8, L * 0.9], [-W * 0.95, L * 0.6], [-W * 1.2, L * 0.55, 1], [-W * 0.9, L * 0.45], [-W, L * 0.2]]
        : [[-W, 0.09], [W, 0.09], [W * 0.95, L * 0.85], [0.0, L + 0.1, 1], [-W * 0.95, L * 0.85]];
      const bl = blade(p, pts, metal);
      p.inside(bl, p.rrect(-0.016, 0.12, 0.032, L * 0.7, 0.01), shadeOf(metal, 0.18));
      if (glow) { p.stroke(p.open([[0, 0.14], [0, L * 0.8]]), lightOf(glow, 0.3), 0.012, bl); if (cursed) for (let i = 0; i < 4; i++) p.fill(p.poly([[-0.03, L * (0.25 + i * 0.15)], [0.0, L * (0.3 + i * 0.15)], [0.03, L * (0.25 + i * 0.15)], [0.0, L * (0.2 + i * 0.15)]]), glow); }
      break;
    }
    default: { // one-handed sword
      gripPath(0.12, 0.06, 0.02);
      p.shape(p.circle(0, -0.14, 0.03), hilt, { light: 0.008, shadeW: 0.008 });
      const guard = w.guard === 'wing' ? p.spline([[-0.13, 0.11, 1], [-0.06, 0.06], [0.0, 0.08], [0.06, 0.06], [0.13, 0.11, 1], [0.08, 0.035], [0.0, 0.045], [-0.08, 0.035]]) : p.rrect(-0.11, 0.05, 0.22, 0.035, 0.012);
      p.shape(guard, hilt, { light: 0.008, shadeW: 0.01 });
      if (w.gem) p.shape(p.circle(0, 0.07, 0.018), w.gem, { sil: false, light: 0.005, shadeW: 0.006 });
      const W = w.width || 0.04;
      const bl = blade(p, [[-W, 0.085], [W, 0.085], [W * 0.95, L * 0.86], [0.0, L + 0.06, 1], [-W * 0.95, L * 0.86]], metal);
      p.inside(bl, p.rrect(-0.008, 0.11, 0.016, L * 0.68, 0.006), shadeOf(metal, 0.2));
      p.stroke(p.open([[-W * 0.8, 0.1], [-W * 0.75, L * 0.84]]), lightOf(metal, 0.45), 0.006, bl);
      if (glow) p.stroke(p.open([[W * 0.75, 0.1], [W * 0.7, L * 0.84]]), glow, 0.007, bl);
    }
  }
}
