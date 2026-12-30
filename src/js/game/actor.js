// Base actor: world position + 3D rigid-part model + facing + flash/fade + world-space weapon trail.
import * as THREE from 'three';
import { Model3D } from '../model/builder.js';
import { makeAnimator3D } from '../model/anim3d.js';
import { Trail3D } from '../model/fx3d.js';
import { damp, clamp, wrapAngle } from '../core/util.js';

const _b = new THREE.Vector3(), _t = new THREE.Vector3();
export class Actor {
  constructor(game, type, o = {}) {
    this.game = game; this.type = type;
    this.model = new Model3D(type, { scale: o.scale || 1, shadow: o.shadow });
    this.puppet = this.model; // legacy alias
    this.anim = makeAnimator3D(this.model);
    this.x = o.x || 0; this.z = o.z || 0; this.y = 0; this.lift = 0; this.vy = 0; this.pave = null;
    this.vx = 0; this.vz = 0; this.speed = 0;
    this.face = o.face ?? 0; this.radius = o.radius || 0.45; this.scale = o.scale || 1;
    this.flashT = 0; this.flashColor = '#ffffff'; this.dead = false; this.remove = false;
    this.root = this.model.root; this.root.rotation.order = 'YXZ'; game.world.add(this.root); this.vault = null;
    if (type.meta.hasWeapon && o.trail !== false) { this.trail = new Trail3D(game.world, o.trailColor || 0xbfe8ff); this.weaponLen = type.meta.weaponLen || 0.75; }
    if (type.meta.hasWeapon2 && o.trail !== false) this.trail2 = new Trail3D(game.world, o.trailColor || 0xbfe8ff); // 二刀流: the left blade's trail
    this.height = type.meta.height * this.scale;
  }
  get pos() { return new THREE.Vector3(this.x, this.y, this.z); }
  dirX() { return Math.sin(this.face); }
  dirZ() { return Math.cos(this.face); }
  distTo(o) { return Math.hypot(o.x - this.x, o.z - this.z); }
  angleTo(o) { return Math.atan2(o.x - this.x, o.z - this.z); }
  turnTo(a, k, dt) { this.face = this.face + wrapAngle(a - this.face) * (1 - Math.exp(-k * dt)); }
  flash(t = 0.12, color = '#ffffff') { this.flashT = t; this.flashTotal = t; this.flashColor = color; }
  groundY() { return this.game.area ? this.game.area.heightAt(this.x, this.z, this.y) : 0; } // the floor under the actor's own storey
  moveBy(dx, dz) {
    const col = this.game.area && this.game.area.col;
    if (!col) { this.x += dx; this.z += dz; return; }
    // sub-step fast moves (dodges, knock-backs, low frame rates) so no step reaches past the middle of a thin wall
    const n = Math.min(12, Math.ceil(Math.hypot(dx, dz) / Math.max(0.08, Math.min(0.25, this.radius * 0.5))) || 1);
    for (let i = 0; i < n; i++) {
      [this.x, this.z] = col.resolve(this.x + dx / n, this.z + dz / n, this.radius, this.y, this.lift);
      if (n > 1 && this.game.area.heightAt) this.y = this.groundY(); // keep the storey band right on stairs
    }
  }
  // v0.15: walking up to a low fence or wall it leaps over it (beasts, companions; the player jumps by hand)
  walkBy(dx, dz) {
    if (this.vault) return; const col = this.game.area && this.game.area.col, x0 = this.x, z0 = this.z; if (col) col.hitLow = null;
    this.moveBy(dx, dz); const o = col && col.hitLow, want = Math.hypot(dx, dz); if (!o || this.lift > 0.3 || want < 1e-4 || ((this.x - x0) * dx + (this.z - z0) * dz) / want > want * 0.55) return;
    const lx = (this.x - o.x) * o.c + (this.z - o.z) * o.s, lz = -(this.x - o.x) * o.s + (this.z - o.z) * o.c, sg = Math.sign(lz) || 1; if (Math.abs(lx) > o.hx + 0.1) return; // at the end of it one simply goes round
    const over = Math.abs(lz) + o.hz + this.radius + 0.3, tx = this.x + o.s * sg * over, tz = this.z - o.c * sg * over; if (col.covers(tx, tz, 0.1)) return;
    this.vault = { t: 0, T: 0.4 + this.radius * 0.12, x0: this.x, z0: this.z, x1: tx, z1: tz, h: o.low + 0.42 };
  }
  vaultStep(dt) {
    const v = this.vault; if (!v) return 0; v.t += dt; const k = Math.min(1, v.t / v.T); this.x = v.x0 + (v.x1 - v.x0) * k; this.z = v.z0 + (v.z1 - v.z0) * k; this.vaultK = k;
    if (k >= 1) { this.vault = null; [this.x, this.z] = this.game.area.col.resolve(this.x, this.z, this.radius, this.y); } return Math.sin(k * Math.PI) * v.h;
  }
  // knocked off its feet (v0.15): down on the back, a moment on the ground, up again
  fall(sec) { this.fallen = { t: 0, T: sec }; }
  syncPuppet(dt, st = {}) {
    const hop = this.vault ? this.vaultStep(dt) : 0, A = this.game.area, G = this.ground || (this.ground = {}), here = this.calm && G.A === A && G.x === this.x && G.z === this.z && G.y === this.y; if (!here) this.y = this.groundY(); // (whoever stands about in town stands where they stood a moment ago)
    const pv = here ? G.pv : A && A.paveAt ? A.paveAt(this.x, this.z, this.y) : 0; if (this.calm && !here) { G.A = A; G.x = this.x; G.z = this.z; G.y = this.y; G.pv = pv; } // stand on the paving, not in it
    this.pave = this.pave === null ? pv : damp(this.pave, pv, 18, dt);
    this.root.position.set(this.x, this.y + this.pave + this.lift + hop, this.z);
    let lay = 0; if (this.fallen) { const f = this.fallen; f.t += dt; const u = clamp(f.t / 0.22, 0, 1), v = clamp((f.T - f.t) / 0.34, 0, 1); lay = Math.min(1 - (1 - u) * (1 - u), v * v * (3 - 2 * v)); if (f.t >= f.T) this.fallen = null; this.root.position.y += lay * 0.13 * this.scale; }
    this.root.rotation.set(lay > 0 ? -1.5 * lay : hop > 0 ? -Math.cos(this.vaultK * Math.PI) * 0.3 : 0, this.face + (this.anim.yaw || 0), 0);
    if (this.calm) this.idleStep(dt, st); else this.anim.update(dt, st);
    const u = this.model.u;
    if (this.flashT > 0) { this.flashT -= dt; this.model.flash(clamp(this.flashT / (this.flashTotal || 0.12), 0, 1) * 0.8, this.flashColor); }
    else this.model.flash(st.pulse || 0, st.pulseColor || '#ff4040');
    void u;
    if (this.trail) {
      const on = this.anim.trailActive(); this.trail.active = on;
      if (on) { const wb = this.model.b.weapon; this.root.updateMatrixWorld(true); _b.set(0, this.weaponLen * 0.2, 0); _t.set(0, this.weaponLen + 0.05, 0); wb.localToWorld(_b); wb.localToWorld(_t); this.trail.push(_b, _t); }
      this.trail.update(dt);
    }
    if (this.trail2) {
      const on = this.anim.trailActiveL(); this.trail2.active = on;
      if (on) { const wb = this.model.b.weapon2; this.root.updateMatrixWorld(true); _b.set(0, this.weaponLen * 0.2, 0); _t.set(0, this.weaponLen + 0.05, 0); wb.localToWorld(_b); wb.localToWorld(_t); this.trail2.push(_b, _t); }
      this.trail2.update(dt);
    }
  }
  // townsfolk (v0.17.1): who is out of sight does not move, and who is far off no more often than the eye can tell
  idleStep(dt, st) {
    this.lag = Math.min(0.2, (this.lag || 0) + dt); const d = this.camD; if (d !== undefined && !this.talking && (!this.root.visible || this.lag < (this.behind ? 0.1 : d > 55 ? 0.028 : d > 28 ? 0.0125 : 0))) return;
    const t = this.lag; this.lag = 0; this.anim.update(t, st);
  }
  weaponTip(out = new THREE.Vector3()) { const wb = this.model.b.weapon; out.set(0, (this.weaponLen || 0.7), 0); return wb.localToWorld(out); }
  shadowR() { return this.radius * 1.1; }
  dispose() { this.game.world.remove(this.root); this.model.dispose(); if (this.trail) this.trail.dispose(); if (this.trail2) this.trail2.dispose(); }
}
export { damp };
