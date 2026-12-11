// Third-person orbit camera: smooth critically-damped follow, mouse look, collision pull-in, cutscene focus, subtle shake.
import * as THREE from 'three';
import { clamp, damp, dampAngle, rand } from '../core/util.js';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = Math.PI; this.pitch = 0.42; this.dist = 7.8; this.distTarget = 7.8; this.curDist = 7.8;
    this.target = new THREE.Vector3(); this.smooth = new THREE.Vector3(); this.inited = false;
    this.sens = 1; this.invertY = false; this.shakeAmt = 0; this.shakeScale = 1;
    this.focus = null; // cutscene override {pos, dist, yaw, pitch}
    this.minD = 1.6; this.maxD = 99; // indoors (v2.10) the camera comes closer
  }
  snap(pos, yaw) { this.smooth.copy(pos); if (yaw !== undefined) this.yaw = yaw; this.inited = true; this.curDist = this.dist; }
  input(input, dt) {
    const m = input.mouse; const s = 0.0026 * this.sens;
    this.yaw -= m.dx * s; this.pitch += (this.invertY ? -1 : 1) * m.dy * s;
    this.pitch = clamp(this.pitch, -0.62, 1.15);
    if (m.wheel) this.distTarget = clamp(this.distTarget + m.wheel * 0.8, 3.8, 12);
  }
  shake(a) { this.shakeAmt = Math.min(0.6, Math.max(this.shakeAmt, a * this.shakeScale)); }
  update(dt, followPos, col, heightAt) {
    const f = this.focus;
    const tgt = f ? f.pos : followPos;
    if (!this.inited) this.snap(tgt);
    // critically damped follow on the logical position (not the animated puppet) => no bobbing
    const k = f ? 3.2 : 11;
    this.smooth.x = damp(this.smooth.x, tgt.x, k, dt); this.smooth.z = damp(this.smooth.z, tgt.z, k, dt);
    this.smooth.y = damp(this.smooth.y, tgt.y, f ? 3 : 6, dt);
    let yaw = this.yaw, pitch = this.pitch, dist = f ? this.distTarget : Math.min(this.distTarget, this.maxD);
    // looking up: below ~0 the camera stops descending, comes closer and tilts its view upward instead
    let tilt = 0;
    if (!f && pitch < 0.02) { tilt = 0.02 - pitch; pitch = 0.02; dist *= 1 - Math.min(0.4, tilt * 0.6); }
    if (f) { if (f.yaw !== undefined) { this.yaw = dampAngle(this.yaw, f.yaw, 2.5, dt); yaw = this.yaw; } if (f.pitch !== undefined) { this.pitch = damp(this.pitch, f.pitch, 2.5, dt); pitch = this.pitch; } if (f.dist !== undefined) dist = f.dist; }
    const head = new THREE.Vector3(this.smooth.x, this.smooth.y + (f && f.height !== undefined ? f.height : 1.35), this.smooth.z);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    let want = dist;
    if (col) { const hit = col.raycast(head.x, head.y, head.z, dir.x, dir.y, dir.z, dist + 0.4); want = Math.max(f ? 1.6 : this.minD, Math.min(dist, hit - 0.4)); }
    // never clip into walls: pull in instantly, ease out slowly
    this.curDist = want < this.curDist ? want : damp(this.curDist, want, 3, dt); // snap in front of walls at once, ease back out
    const pos = head.clone().addScaledVector(dir, this.curDist);
    if (heightAt) { const gy = heightAt(pos.x, pos.z) + 0.6; if (pos.y < gy) pos.y = gy; }
    if (this.shakeAmt > 0.001) { pos.x += rand(-1, 1) * this.shakeAmt * 0.25; pos.y += rand(-1, 1) * this.shakeAmt * 0.25; this.shakeAmt = damp(this.shakeAmt, 0, 12, dt); }
    this.camera.position.copy(pos);
    this.camera.lookAt(head);
    this.tiltS = damp(this.tiltS || 0, tilt, 14, dt);
    if (this.tiltS > 0.001) this.camera.rotateX(this.tiltS * 1.05);
  }
}
