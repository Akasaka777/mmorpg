// Vector "painter" used to draw every character part procedurally.
// Each part produces two canvases:
//   fill: flat colours + restrained cel shade + thin inner edge line (masked at joints so seams vanish)
//   sil : dilated silhouette in ink colour. All silhouettes of a puppet are drawn *behind* all fills,
//         which yields one thick unified outline around the whole character with no joint seams.
import { shadeOf, lightOf } from '../core/util.js';

export const PPU = 200;          // texture pixels per world unit (shared by ALL characters -> uniform resolution)
export const OUT = 0.024;        // silhouette outline thickness (world units)
export const INNER = 0.0105;     // inner edge line thickness
export const INK = '#2b1d29';
export const LIGHT = [-0.55, 0.83]; // light comes from upper-left in the facing-right drawing

const M = (a, b, c, d, e, f) => new DOMMatrix([a, b, c, d, e, f]);

export class Painter {
  constructor(x0, y0, x1, y1, ppu = PPU, lineScale = 1) {
    const pad = OUT * lineScale + 0.016;
    this.ppu = ppu; this.ls = lineScale;
    this.x0 = x0 - pad; this.y0 = y0 - pad; this.x1 = x1 + pad; this.y1 = y1 + pad;
    this.w = Math.max(4, Math.ceil((this.x1 - this.x0) * ppu));
    this.h = Math.max(4, Math.ceil((this.y1 - this.y0) * ppu));
    // snap bounds to the pixel grid so UVs map 1:1
    this.x1 = this.x0 + this.w / ppu; this.y1 = this.y0 + this.h / ppu;
    this.fillC = document.createElement('canvas'); this.fillC.width = this.w; this.fillC.height = this.h;
    this.silC = document.createElement('canvas'); this.silC.width = this.w; this.silC.height = this.h;
    this.f = this.fillC.getContext('2d'); this.s = this.silC.getContext('2d');
    for (const c of [this.f, this.s]) { c.setTransform(ppu, 0, 0, -ppu, -this.x0 * ppu, this.y1 * ppu); c.lineJoin = 'round'; c.lineCap = 'round'; }
    this.joints = [];
  }
  // ---------- path builders (local units, y up) ----------
  capsule(x0, y0, x1, y1, r0, r1 = r0) {
    const p = new Path2D(); const a = Math.atan2(y1 - y0, x1 - x0); const nx = -Math.sin(a), ny = Math.cos(a);
    p.moveTo(x0 + nx * r0, y0 + ny * r0); p.lineTo(x1 + nx * r1, y1 + ny * r1);
    p.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2, true);
    p.lineTo(x0 - nx * r0, y0 - ny * r0);
    p.arc(x0, y0, r0, a - Math.PI / 2, a + Math.PI / 2, true);
    p.closePath(); return p;
  }
  // Catmull-Rom spline through points; a point [x,y,1] is a sharp corner
  spline(pts, closed = true, k = 1) {
    const p = new Path2D(); const n = pts.length;
    const P = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    p.moveTo(pts[0][0], pts[0][1]);
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const s1 = p1[2] ? 0 : k / 6, s2 = p2[2] ? 0 : k / 6;
      p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * s1, p1[1] + (p2[1] - p0[1]) * s1, p2[0] - (p3[0] - p1[0]) * s2, p2[1] - (p3[1] - p1[1]) * s2, p2[0], p2[1]);
    }
    if (closed) p.closePath();
    return p;
  }
  ellipse(cx, cy, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); return p; }
  circle(cx, cy, r) { return this.ellipse(cx, cy, r, r); }
  poly(pts) { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; }
  rrect(x, y, w, h, r) { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; }
  line(pts, closed = false, k = 1) { return pts.length > 2 ? this.spline(pts, closed, k) : this.poly(pts); }
  open(pts) { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); return p; }
  moved(path, dx, dy) { const p = new Path2D(); p.addPath(path, M(1, 0, 0, 1, dx, dy)); return p; }
  scaled(path, sx, sy, cx = 0, cy = 0) { const p = new Path2D(); p.addPath(path, M(sx, 0, 0, sy, cx - cx * sx, cy - cy * sy)); return p; }
  joint(x, y, r) { this.joints.push([x, y, r]); }

  // ---------- drawing ----------
  sil(path) { const s = this.s; s.fillStyle = INK; s.strokeStyle = INK; s.lineWidth = OUT * 2 * this.ls; s.fill(path); s.stroke(path); }
  // main shape: fill + cel shade rim + inner edge line + silhouette
  shape(path, color, o = {}) {
    if (o.sil !== false) this.sil(path);
    const f = this.f;
    f.fillStyle = color; f.fill(path);
    if (o.shade !== false) this.cel(path, color, o.shadeColor || shadeOf(color, o.shadeAmt || 0.17), o.shadeW !== undefined ? o.shadeW : 0.022);
    if (o.light) this.rim(path, o.lightColor || lightOf(color, 0.22), o.light);
    if (o.edge !== false) this.edge(path, o.edgeW || INNER, o.edgeColor);
    return path;
  }
  // restrained cel shading: the rim away from the light becomes the shade tone
  cel(path, base, shade, w = 0.022) {
    if (w <= 0) return;
    const f = this.f; f.save(); f.clip(path);
    f.fillStyle = shade; f.fill(path);
    f.fillStyle = base; f.fill(this.moved(path, LIGHT[0] * w, LIGHT[1] * w));
    f.restore();
  }
  // thin highlight crescent on the lit side
  rim(path, col, w = 0.012) {
    const f = this.f; f.save(); f.clip(path);
    const m = new Path2D(); m.rect(this.x0, this.y0, this.x1 - this.x0, this.y1 - this.y0);
    m.addPath(this.moved(path, -LIGHT[0] * w, -LIGHT[1] * w));
    f.clip(m, 'evenodd');
    f.fillStyle = col; f.fill(path);
    f.restore();
  }
  // detail fill clipped inside a parent shape (no silhouette contribution)
  inside(clipPath, path, color, o = {}) {
    const f = this.f; f.save(); if (clipPath) f.clip(clipPath);
    f.fillStyle = color; f.fill(path);
    if (o.shade) this.cel(path, color, o.shadeColor || shadeOf(color, 0.17), o.shadeW || 0.016);
    if (o.edge) this.edge(path, o.edgeW || INNER * 0.8, o.edgeColor);
    f.restore();
  }
  fill(path, color) { this.f.fillStyle = color; this.f.fill(path); }
  stroke(path, color = INK, w = INNER, clipPath = null) {
    const f = this.f; f.save(); if (clipPath) f.clip(clipPath);
    f.strokeStyle = color; f.lineWidth = w * this.ls; f.stroke(path); f.restore();
  }
  edge(path, w = INNER, color = INK) {
    const f = this.f; f.save();
    if (this.joints.length) {
      const m = new Path2D(); m.rect(this.x0, this.y0, this.x1 - this.x0, this.y1 - this.y0);
      for (const [x, y, r] of this.joints) { m.moveTo(x + r, y); m.arc(x, y, r, 0, Math.PI * 2); }
      f.clip(m, 'evenodd');
    }
    f.strokeStyle = color || INK; f.lineWidth = w * this.ls; f.stroke(path); f.restore();
  }
  glow(cx, cy, r, color) { const f = this.f; const g = f.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.fill(this.circle(cx, cy, r)); }
  done() { return { fill: this.fillC, sil: this.silC, x0: this.x0, y0: this.y0, x1: this.x1, y1: this.y1, w: this.w, h: this.h }; }
}
