// Static collision world: circles + oriented boxes in the XZ plane, bucketed in a uniform grid.
const CELL = 8;
export class CollisionWorld {
  constructor() { this.grid = new Map(); this.boxes = []; this.circles = []; this.bounds = null; this.camBoxes = []; this.camCircles = []; }
  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  _insert(obj, minX, minZ, maxX, maxZ) {
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++)
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
        const k = this._key(ix, iz); let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); } a.push(obj);
      }
  }
  addCircle(x, z, r, tag, camH = 0) { const o = { type: 'c', x, z, r, tag, h: camH }; this.circles.push(o); this._insert(o, x - r, z - r, x + r, z + r); if (camH > 0) this.camCircles.push(o); return o; }
  // box centred at (x,z) with half extents hx,hz rotated by angle (radians, around Y)
  addBox(x, z, hx, hz, angle = 0, opts = {}) {
    const o = { type: 'b', x, z, hx, hz, c: Math.cos(angle), s: Math.sin(angle), tag: opts.tag, h: opts.h ?? 10, y0: opts.y0 ?? -5 };
    const r = Math.hypot(hx, hz);
    if (opts.move !== false) { this.boxes.push(o); this._insert(o, x - r, z - r, x + r, z + r); } // move:false = camera only (lintels, ceilings)
    if (opts.camera !== false) this.camBoxes.push(o);
    return o;
  }
  query(x, z, r) {
    const out = new Set();
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) { const a = this.grid.get(this._key(ix, iz)); if (a) for (const o of a) out.add(o); }
    return out;
  }
  // push a circle (x,z,r) out of all static colliders; returns [x,z]
  resolve(x, z, r) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const o of this.query(x, z, r + 1)) {
        if (o.type === 'c') {
          const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
          if (d < m && d > 1e-5) { x = o.x + dx / d * m; z = o.z + dz / d * m; moved = true; }
        } else {
          // to box local
          const dx = x - o.x, dz = z - o.z;
          const lx = dx * o.c + dz * o.s, lz = -dx * o.s + dz * o.c;
          const cx = Math.max(-o.hx, Math.min(o.hx, lx)), cz = Math.max(-o.hz, Math.min(o.hz, lz));
          let px = lx - cx, pz = lz - cz; let d = Math.hypot(px, pz);
          if (d < r) {
            let nlx, nlz;
            if (d < 1e-5) { // centre inside box: push along smallest axis
              const ox = o.hx - Math.abs(lx), oz = o.hz - Math.abs(lz);
              if (ox < oz) { nlx = Math.sign(lx || 1) * (o.hx + r); nlz = lz; } else { nlx = lx; nlz = Math.sign(lz || 1) * (o.hz + r); }
            } else { nlx = cx + px / d * r; nlz = cz + pz / d * r; }
            x = o.x + nlx * o.c - nlz * o.s; z = o.z + nlx * o.s + nlz * o.c; moved = true;
          }
        }
      }
      if (this.bounds) {
        const b = this.bounds;
        if (b.type === 'circle') { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); if (d > b.r - r) { x = b.x + dx / d * (b.r - r); z = b.z + dz / d * (b.r - r); } }
        else if (b.type === 'circles') { // union of discs: stay inside at least one of them
          let best = null, bo = 1e9;
          for (const c of b.list) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), over = d - (c.r - r); if (over <= 0) { best = null; break; } if (over < bo) { bo = over; best = [c, dx, dz, d]; } }
          if (best) { const [c, dx, dz, d] = best; x = c.x + dx / d * (c.r - r); z = c.z + dz / d * (c.r - r); }
        }
      }
      if (!moved) break;
    }
    return [x, z];
  }
  // ray from (ox,oy,oz) along unit dir (dx,dy,dz) up to maxD against camera boxes (treated as finite-height OBBs)
  raycast(ox, oy, oz, dx, dy, dz, maxD) {
    let best = maxD;
    for (const o of this.camBoxes) {
      // quick reject
      const qx = o.x - ox, qz = o.z - oz; const rr = Math.hypot(o.hx, o.hz) + 1;
      const t0 = qx * dx + qz * dz; const hor = Math.hypot(dx, dz) || 1e-6;
      if (t0 < -rr || Math.hypot(qx, qz) - rr > maxD) continue;
      // local frame
      const lox = (ox - o.x) * o.c + (oz - o.z) * o.s, loz = -(ox - o.x) * o.s + (oz - o.z) * o.c;
      const ldx = dx * o.c + dz * o.s, ldz = -dx * o.s + dz * o.c;
      let tmin = 0, tmax = best;
      const slab = (p, d, lo, hi) => { if (Math.abs(d) < 1e-6) return p >= lo && p <= hi; let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; tmin = Math.max(tmin, a); tmax = Math.min(tmax, b); return tmin <= tmax; };
      if (slab(lox, ldx, -o.hx, o.hx) && slab(loz, ldz, -o.hz, o.hz) && slab(oy, dy, o.y0, o.y0 + o.h)) best = Math.min(best, tmin);
      void hor;
    }
    for (const o of this.camCircles) {
      // ray vs vertical cylinder (2D circle test, then height check)
      const fx = ox - o.x, fz = oz - o.z; const a = dx * dx + dz * dz; if (a < 1e-8) continue;
      const b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - o.r * o.r; const disc = b * b - 4 * a * c; if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a); if (t < 0 || t > best) continue;
      const y = oy + dy * t; if (y <= o.h) best = t;
    }
    return best;
  }
}
