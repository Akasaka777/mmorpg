// Passing showers (floor 2, v0.15): the sky over 荒角の牧草地 is clear, but now and then it clouds over for a minute and rain comes
// down. `k` (0..1) is how much of the shower is there: the colours of the sky and the air follow it (game.js: updateTower), the
// rain, its sound and the drops on the ground too. Nothing else changes: it is weather, not a hazard.
import * as THREE from 'three';
import { clamp, rand } from '../core/util.js';

export const RAIN_SKY = { skyTop: '#64809f', skyHorizon: '#aebfcd', skyBottom: '#c6d0d6', fog: '#aebdc8', fogNear: 45, fogFar: 290, hemiSky: '#cfd9e6', hemiGround: '#8c9080', hemiInt: 1.2, sunLight: '#dfe7f0', sunInt: 0.85 };
const BOX = 34, TALL = 17, N = { low: 700, mid: 1300, high: 2000 };

// the rain itself: thin streaks in a box that goes with the camera; each keeps its own place in the world while one walks
function rainMesh(n) {
  const p = new Float32Array(n * 12), q = new Float32Array(n * 12), id = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = rand(0, BOX), y = rand(0, TALL), z = rand(0, BOX), v = rand(0.82, 1.2); for (let c = 0; c < 4; c++) { const o = (i * 4 + c) * 3; p.set([x, y, z], o); q.set([c & 1 ? 1 : -1, c >> 1, v], o); } id.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 3)); g.setIndex(new THREE.BufferAttribute(id, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec3 q; uniform float t, k; uniform vec3 c; varying float a; void main() {
      vec3 w = position; float s = 19.0 * q.z; w.y = mod(w.y - t * s, ${TALL.toFixed(1)}) - 3.0 + c.y; w.x += t * 2.2; w.xz = mod(w.xz - c.xz + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)} + c.xz;
      w += vec3(-0.075, 0.68, 0.0) * q.y * q.z; vec4 v = viewMatrix * vec4(w, 1.0); v.x += q.x * (0.006 + 0.00045 * -v.z); a = (0.12 + 0.3 * (1.0 - q.y)) * step(fract(position.x * 7.31), k) * smoothstep(0.6, 2.4, -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying float a; void main() { if (a < 0.01) discard; gl_FragColor = vec4(0.88, 0.94, 1.0, a); }',
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; o.name = 'rain'; return o;
}

export class Showers {
  constructor(game) { this.game = game; this.k = 0; this.on = false; this.t = rand(60, 130); this.mesh = null; }
  start(sec = rand(40, 70)) { this.on = true; this.t = sec; }
  stop() { this.on = false; this.t = rand(130, 240); }
  update(dt) {
    const g = this.game, p = g.player; this.t -= dt; if (this.t <= 0) { if (this.on) this.stop(); else this.start(); }
    this.k = clamp(this.k + (this.on ? dt / 7 : -dt / 10), 0, 1); const under = g.inTower || !!(g.area.roomAt && g.area.roomAt(p.x, p.z)), wet = this.k > 0.02 && !under;
    g.audio.rain(this.k * (under ? 0.22 : 1));
    if (wet && !this.mesh) { this.mesh = rainMesh(N[g.settings.quality] || N.high); g.scene.add(this.mesh); }
    if (!this.mesh) return; this.mesh.visible = wet; if (!wet) return;
    const u = this.mesh.material.uniforms, c = g.R.camera.position; u.t.value += dt; u.k.value = this.k; u.c.value.set(c.x, Math.min(c.y, p.y + 6), c.z);
    this.spl = (this.spl || 0) + dt * 70 * this.k; // drops that burst on the ground
    while (this.spl > 1) { this.spl--; const x = p.x + rand(-11, 11), z = p.z + rand(-11, 11), y = g.area.heightAt(x, z, p.y) + (g.area.paveAt ? g.area.paveAt(x, z, p.y) : 0) + 0.05; g.fx.alpha.spawn({ x, y, z, vx: rand(-0.4, 0.4), vy: rand(0.9, 1.7), vz: rand(-0.4, 0.4), life: 0.24, size: 0.07, size1: 0.14, color: [0.9, 0.95, 1], alpha: 0.6, frame: 0, gravity: 9, drag: 0 }); }
  }
  dispose() { this.game.audio.rain(0); if (this.mesh) { this.game.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } }
}
