// Fog of war: a coarse grid of explored cells (saved per floor) + a soft mask canvas for the minimap / map.
export class Fog {
  constructor(world, N = 96, data = null, ox = 0, oz = 0) {
    this.world = world; this.N = N; this.ox = ox; this.oz = oz; this.cells = new Uint8Array(N * N);
    if (data) { try { const bin = atob(data); for (let i = 0; i < this.cells.length && i < bin.length * 8; i++) this.cells[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1; } catch (e) { /* ignore corrupt data */ } }
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = N; this.g = this.canvas.getContext('2d');
    this.redraw(); this.dirty = false; this.shut = null; // (shut(x, z): ground that stays dark however near the player comes, v0.16)
  }
  idx(x, z) { const N = this.N; const i = Math.floor(((x - this.ox) / this.world + 0.5) * N), j = Math.floor(((z - this.oz) / this.world + 0.5) * N); if (i < 0 || j < 0 || i >= N || j >= N) return -1; return j * N + i; }
  explored(x, z) { const k = this.idx(x, z); return k >= 0 && this.cells[k] === 1; }
  reveal(x, z, r) {
    const N = this.N, cs = this.world / N; let changed = false;
    const i0 = Math.floor(((x - r - this.ox) / this.world + 0.5) * N), i1 = Math.floor(((x + r - this.ox) / this.world + 0.5) * N);
    const j0 = Math.floor(((z - r - this.oz) / this.world + 0.5) * N), j1 = Math.floor(((z + r - this.oz) / this.world + 0.5) * N);
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
      const cx = (i + 0.5) / N * this.world - this.world / 2 + this.ox, cz = (j + 0.5) / N * this.world - this.world / 2 + this.oz;
      if ((cx - x) ** 2 + (cz - z) ** 2 > r * r) continue;
      const k = j * N + i; if (!this.cells[k] && !(this.shut && this.shut(cx, cz))) { this.cells[k] = 1; changed = true; this.g.clearRect(i, j, 1, 1); }
    }
    void cs; if (changed) this.dirty = true; return changed;
  }
  redraw() { const N = this.N, g = this.g; g.clearRect(0, 0, N, N); g.fillStyle = '#1b2036'; for (let k = 0; k < N * N; k++) if (!this.cells[k]) g.fillRect(k % N, Math.floor(k / N), 1, 1); }
  // reveal every cell whose centre satisfies fn(x, z) (e.g. the whole walled country)
  revealWhere(fn) {
    const N = this.N; let changed = false;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i; if (this.cells[k]) continue;
      const cx = (i + 0.5) / N * this.world - this.world / 2 + this.ox, cz = (j + 0.5) / N * this.world - this.world / 2 + this.oz;
      if (fn(cx, cz)) { this.cells[k] = 1; changed = true; this.g.clearRect(i, j, 1, 1); }
    }
    if (changed) this.dirty = true; return changed;
  }
  revealAll() { this.cells.fill(1); this.redraw(); this.dirty = true; }
  // explored share; with mask(x, z) only the cells whose centre passes the mask count (e.g. only the island)
  ratio(mask = null) {
    if (!mask) { let n = 0; for (const c of this.cells) n += c; return n / this.cells.length; }
    if (!this._mask || this._maskFn !== mask) {
      const N = this.N; this._maskFn = mask; this._mask = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const cx = (i + 0.5) / N * this.world - this.world / 2 + this.ox, cz = (j + 0.5) / N * this.world - this.world / 2 + this.oz; if (mask(cx, cz)) this._mask.push(j * N + i); }
    }
    let n = 0; for (const k of this._mask) n += this.cells[k]; return this._mask.length ? n / this._mask.length : 0;
  }
  serialize() { const bytes = new Uint8Array(Math.ceil(this.cells.length / 8)); for (let i = 0; i < this.cells.length; i++) if (this.cells[i]) bytes[i >> 3] |= 1 << (i & 7); let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
}
