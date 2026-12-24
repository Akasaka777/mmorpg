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
    this.root = this.model.root; game.world.add(this.root);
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
      [this.x, this.z] = col.resolve(this.x + dx / n, this.z + dz / n, this.radius, this.y);
      if (n > 1 && this.game.area.heightAt) this.y = this.groundY(); // keep the storey band right on stairs
    }
  }
  syncPuppet(dt, st = {}) {
    this.y = this.groundY();
    const A = this.game.area, pv = A && A.paveAt ? A.paveAt(this.x, this.z, this.y) : 0; // stand on the paving, not in it
    this.pave = this.pave === null ? pv : damp(this.pave, pv, 18, dt);
    this.root.position.set(this.x, this.y + this.pave + this.lift, this.z);
    this.root.rotation.set(0, this.face + (this.anim.yaw || 0), 0);
    this.anim.update(dt, st);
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
  weaponTip(out = new THREE.Vector3()) { const wb = this.model.b.weapon; out.set(0, (this.weaponLen || 0.7), 0); return wb.localToWorld(out); }
  shadowR() { return this.radius * 1.1; }
  dispose() { this.game.world.remove(this.root); this.model.dispose(); if (this.trail) this.trail.dispose(); if (this.trail2) this.trail2.dispose(); }
}
export { damp };
