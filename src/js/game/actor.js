// Base actor: world position + billboarded 2D puppet + facing/view selection + flash & blob shadow.
import * as THREE from 'three';
import { Puppet, Trail } from '../puppet/puppet.js';
import { makeAnimator } from '../puppet/anim.js';
import { damp, clamp, wrapAngle } from '../core/util.js';

export class Actor {
  constructor(game, type, o = {}) {
    this.game = game;
    this.type = type;
    this.puppet = new Puppet(type, { scale: o.scale || 1 });
    this.anim = makeAnimator(this.puppet);
    this.x = o.x || 0; this.z = o.z || 0; this.y = 0; this.lift = 0;
    this.vx = 0; this.vz = 0; this.speed = 0;
    this.face = o.face ?? 0;           // facing angle: direction (sin a, cos a)
    this.radius = (o.radius || 0.45);
    this.scale = o.scale || 1;
    this.flashT = 0; this.flashColor = '#ffffff';
    this.dead = false; this.remove = false;
    this.side = 1; this.backView = false;
    this.root = this.puppet.root;
    game.world.add(this.root);
    if (type.meta.hasWeapon && o.trail !== false) {
      this.trail = new Trail(this.root, o.trailColor || 0xbfe8ff);
      const wi = type.index.weapon; const len = type.meta.weaponLen || 0.75;
      this.trailPts = [wi, len * 0.25, len + 0.05];
    }
    this.height = type.meta.height * this.scale;
  }
  get pos() { return new THREE.Vector3(this.x, this.y, this.z); }
  dirX() { return Math.sin(this.face); }
  dirZ() { return Math.cos(this.face); }
  distTo(o) { return Math.hypot(o.x - this.x, o.z - this.z); }
  angleTo(o) { return Math.atan2(o.x - this.x, o.z - this.z); }
  turnTo(a, k, dt) { this.face = this.face + wrapAngle(a - this.face) * (1 - Math.exp(-k * dt)); }
  flash(t = 0.12, color = '#ffffff') { this.flashT = t; this.flashTotal = t; this.flashColor = color; }
  groundY() { return this.game.area ? this.game.area.heightAt(this.x, this.z) : 0; }
  // move with collision against static world
  moveBy(dx, dz) {
    const col = this.game.area && this.game.area.col;
    let nx = this.x + dx, nz = this.z + dz;
    if (col) [nx, nz] = col.resolve(nx, nz, this.radius);
    this.x = nx; this.z = nz;
  }
  syncPuppet(dt, st = {}) {
    const g = this.game, cam = g.cam;
    this.y = this.groundY();
    const yaw = cam.yaw, pitch = cam.pitch;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const dx = this.dirX(), dz = this.dirZ();
    const side = dx * rx + dz * rz, depth = dx * fx + dz * fz;
    if (side > 0.12) this.side = 1; else if (side < -0.12) this.side = -1;
    if (depth > 0.35) this.backView = true; else if (depth < 0.05) this.backView = false;
    const flip = this.side * (this.anim.spinFlip || 1);
    this.puppet.setFacing(flip);
    this.puppet.setView(this.backView && !st.noBack ? 'back' : 'front');
    this.root.position.set(this.x, this.y + this.lift, this.z);
    this.root.rotation.set(-pitch * 0.55, yaw, 0, 'YXZ');
    this.anim.update(dt, st);
    if (this.flashT > 0) { this.flashT -= dt; this.puppet.flash(clamp(this.flashT / (this.flashTotal || 0.12), 0, 1) * 0.85, this.flashColor); } else this.puppet.flash(st.pulse || 0, st.pulseColor || '#ff4040');
    if (this.trail) {
      const on = this.anim.trailActive();
      this.trail.active = on;
      if (on) { const [wi, a, b] = this.trailPts; const p0 = this.puppet.pointOn(wi, 0, a), p1 = this.puppet.pointOn(wi, 0, b); this.trail.push(p0[0], p0[1], p1[0], p1[1]); }
      this.trail.update(dt);
    }
  }
  shadowR() { return this.radius * 1.25; }
  dispose() { this.game.world.remove(this.root); this.puppet.dispose(); }
}
export { damp };
