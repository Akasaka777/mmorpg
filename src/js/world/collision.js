// Static collision world: circles + oriented boxes in the XZ plane, bucketed in a uniform grid.
// Storeys (v2.10.1): a collider may belong to a height band (`ly: [y0, y1]`) and only stops actors standing in it, and a
// stair collider (`ramp(lx, lz)` = tread height under a box-local point) only stops actors too low to step onto it.
// Low ones (v0.15, `low`: a fence, a dry-stone wall): an actor that is higher off the ground than that passes over them.
const CELL = 8;
export const STEP_UP = 0.62; // the highest step an actor walks up without jumping
export class CollisionWorld {
  constructor() { this.grid = new Map(); this.boxes = []; this.circles = []; this.bounds = null; this.camBoxes = []; this.camCircles = []; this.hitLow = null; }
  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  _insert(obj, minX, minZ, maxX, maxZ) {
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++)
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
        const k = this._key(ix, iz); let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); } a.push(obj);
      }
  }
  addCircle(x, z, r, tag, camH = 0, ly) { const o = { type: 'c', x, z, r, tag, h: camH }; if (ly) { o.ly0 = ly[0]; o.ly1 = ly[1]; } this.circles.push(o); this._insert(o, x - r, z - r, x + r, z + r); if (camH > 0) this.camCircles.push(o); return o; }
  // take a box out again (v0.18: what grew out of the floor and is gone)
  drop(o) { const r = Math.hypot(o.hx, o.hz); for (let ix = Math.floor((o.x - r) / CELL); ix <= Math.floor((o.x + r) / CELL); ix++) for (let iz = Math.floor((o.z - r) / CELL); iz <= Math.floor((o.z + r) / CELL); iz++) { const a = this.grid.get(this._key(ix, iz)), i = a ? a.indexOf(o) : -1; if (i >= 0) a.splice(i, 1); } for (const L of [this.boxes, this.camBoxes]) { const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); } }
  // a circle that has moved (v0.18: the trees that walk)
  moveCircle(o, x, z) {
    for (let ix = Math.floor((o.x - o.r) / CELL); ix <= Math.floor((o.x + o.r) / CELL); ix++) for (let iz = Math.floor((o.z - o.r) / CELL); iz <= Math.floor((o.z + o.r) / CELL); iz++) { const a = this.grid.get(this._key(ix, iz)), i = a ? a.indexOf(o) : -1; if (i >= 0) a.splice(i, 1); }
    o.x = x; o.z = z; this._insert(o, x - o.r, z - o.r, x + o.r, z + o.r);
  }
  // box centred at (x,z) with half extents hx,hz rotated by angle (radians, around Y)
  addBox(x, z, hx, hz, angle = 0, opts = {}) {
    const o = { type: 'b', x, z, hx, hz, c: Math.cos(angle), s: Math.sin(angle), tag: opts.tag, h: opts.h ?? 10, y0: opts.y0 ?? -5, cam: opts.camera !== false };
    if (opts.ly) { o.ly0 = opts.ly[0]; o.ly1 = opts.ly[1]; }
    if (opts.ramp) o.ramp = opts.ramp; if (opts.low) o.low = opts.low;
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
  // is the ground at a point covered by something solid?
  covers(x, z, pad = 0) {
    const a = this.grid.get(this._key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!a) return false;
    for (const o of a) { const dx = x - o.x, dz = z - o.z; if (o.type === 'c') { if (dx * dx + dz * dz < (o.r + pad) ** 2) return true; } else if (Math.abs(dx * o.c + dz * o.s) < o.hx + pad && Math.abs(-dx * o.s + dz * o.c) < o.hz + pad) return true; }
    return false;
  }
  // push a circle (x,z,r) out of all static colliders; returns [x,z]. `y` = the height the actor stands at (default: ground),
  // `up` = how far it is off the ground (a jump, wings)
  resolve(x, z, r, y, up = 0) {
    const yy = y ?? 0;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const o of this.query(x, z, r + 1)) {
        if (o.off || (o.ly0 !== undefined && (yy < o.ly0 || yy > o.ly1))) continue; // switched off (an open door) / another storey
        if (o.low && up > o.low) continue;
        if (o.type === 'c') {
          const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
          if (d < m && d > 1e-5) { x = o.x + dx / d * m; z = o.z + dz / d * m; moved = true; }
        } else {
          // to box local
          const dx = x - o.x, dz = z - o.z;
          const lx = dx * o.c + dz * o.s, lz = -dx * o.s + dz * o.c;
          const cx = Math.max(-o.hx, Math.min(o.hx, lx)), cz = Math.max(-o.hz, Math.min(o.hz, lz));
          if (o.ramp && o.ramp(cx, cz) <= yy + STEP_UP) continue; // a stair low enough here to step onto (or already on it)
          let px = lx - cx, pz = lz - cz; let d = Math.hypot(px, pz);
          if (d < r) {
            let nlx, nlz;
            if (d < 1e-5) { // centre inside box: push along smallest axis (out of a stair flight: off its foot, local +z)
              const ox = o.hx - Math.abs(lx), oz = o.hz - Math.abs(lz);
              if (o.ramp) { nlx = lx; nlz = o.hz + r; } else if (ox < oz) { nlx = Math.sign(lx || 1) * (o.hx + r); nlz = lz; } else { nlx = lx; nlz = Math.sign(lz || 1) * (o.hz + r); }
            } else { nlx = cx + px / d * r; nlz = cz + pz / d * r; }
            x = o.x + nlx * o.c - nlz * o.s; z = o.z + nlx * o.s + nlz * o.c; moved = true; if (o.low) this.hitLow = o;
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
  // v0.12: does a wall stand between two points? (walls only: boxes the camera sees too, no stairs, no pillars; an open door does
  // not count). Looks only at the cells along the way, so it can be asked for every monster several times a second
  walled(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dz = bz - az, dy = by - ay, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL * 0.5))), seen = new Set(); let last = null;
    for (let i = 0; i <= n; i++) {
      const cell = this.grid.get(this._key(Math.floor((ax + dx * i / n) / CELL), Math.floor((az + dz * i / n) / CELL))); if (!cell || cell === last) continue; last = cell;
      for (const o of cell) {
        if (o.type !== 'b' || !o.cam || o.off || o.ramp || seen.has(o)) continue; seen.add(o);
        const px = ax - o.x, pz = az - o.z, lx = px * o.c + pz * o.s, lz = -px * o.s + pz * o.c, ex = dx * o.c + dz * o.s, ez = -dx * o.s + dz * o.c;
        let t0 = 0, t1 = 1;
        for (const [p, d, lo, hi] of [[lx, ex, -o.hx, o.hx], [lz, ez, -o.hz, o.hz], [ay, dy, o.y0, o.y0 + o.h]]) {
          if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { t0 = 2; break; } continue; }
          const a = (lo - p) / d, b = (hi - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) break;
        }
        if (t0 <= t1) return true;
      }
    }
    return false;
  }
  // ray from (ox,oy,oz) along unit dir (dx,dy,dz) up to maxD against camera boxes (treated as finite-height OBBs)
  raycast(ox, oy, oz, dx, dy, dz, maxD) {
    let best = maxD;
    for (const o of this.camBoxes) {
      if (o.off) continue;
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
