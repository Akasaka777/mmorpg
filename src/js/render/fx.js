// Visual effects: pooled GPU billboard particles (additive + alpha), expanding rings, attack telegraph decals,
// projectile visuals and ambient weather particles.
import * as THREE from 'three';
import { particleAtlas, blobShadow } from './textures.js';
import { rand, TAU } from '../core/util.js';

const MAXP = 2400;
class ParticlePool {
  constructor(scene, blending) {
    this.n = 0; this.max = MAXP;
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    geo.index = q.index; geo.attributes.position = q.attributes.position; geo.attributes.uv = q.attributes.uv;
    this.aPos = new Float32Array(MAXP * 3); this.aCol = new Float32Array(MAXP * 4); this.aData = new Float32Array(MAXP * 4); // size, rot, frame, unused
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(this.aPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(this.aCol, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('iData', new THREE.InstancedBufferAttribute(this.aData, 4).setUsage(THREE.DynamicDrawUsage));
    geo.instanceCount = 0;
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: particleAtlas() } },
      vertexShader: `attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iData; varying vec2 vUv; varying vec4 vCol;
        void main(){ float f = iData.z; vec2 cell = vec2(mod(f, 4.0), floor(f / 4.0)); vUv = (uv + cell) * 0.25; vUv.y = 1.0 - ((1.0 - uv.y) + cell.y) * 0.25; vCol = iCol;
          vec4 mv = modelViewMatrix * vec4(iPos, 1.0); float c = cos(iData.y), s = sin(iData.y); vec2 p = position.xy * iData.x; mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, t.a * vCol.a); if (gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false, blending,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = blending === THREE.AdditiveBlending ? 8 : 6;
    scene.add(this.mesh);
    this.p = [];
  }
  spawn(o) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, life: o.life || 1, t: 0, s0: o.size || 0.3, s1: o.size1 ?? (o.size || 0.3) * 0.2, r: o.rot ?? rand(0, TAU), vr: o.vr || 0, c: o.color || [1, 1, 1], a: o.alpha ?? 1, f: o.frame || 0, g: o.gravity || 0, drag: o.drag ?? 1.5, fade: o.fadeIn || 0 });
  }
  update(dt) {
    const P = this.p; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; p.t += dt; if (p.t >= p.life) continue;
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      P[w++] = p;
    }
    P.length = w;
    for (let i = 0; i < w; i++) {
      const p = P[i], u = p.t / p.life;
      this.aPos[i * 3] = p.x; this.aPos[i * 3 + 1] = p.y; this.aPos[i * 3 + 2] = p.z;
      let a = p.a * (1 - u * u); if (p.fade) a *= Math.min(1, p.t / p.fade);
      this.aCol[i * 4] = p.c[0]; this.aCol[i * 4 + 1] = p.c[1]; this.aCol[i * 4 + 2] = p.c[2]; this.aCol[i * 4 + 3] = a;
      this.aData[i * 4] = p.s0 + (p.s1 - p.s0) * u; this.aData[i * 4 + 1] = p.r; this.aData[i * 4 + 2] = p.f;
    }
    this.geo.instanceCount = w;
    this.geo.attributes.iPos.needsUpdate = true; this.geo.attributes.iCol.needsUpdate = true; this.geo.attributes.iData.needsUpdate = true;
  }
  clear() { this.p.length = 0; this.geo.instanceCount = 0; }
}

const hex3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// telegraph decal shader: fills from centre to edge as the windup progresses
function decalMat() {
  return new THREE.ShaderMaterial({
    uniforms: { prog: { value: 0 }, color: { value: new THREE.Color(0xff3b3b) }, arc: { value: Math.PI * 2 }, kind: { value: 0 }, alpha: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float prog; uniform vec3 color; uniform float arc; uniform float kind; uniform float alpha; varying vec2 vUv;
      void main(){ vec2 p = vUv * 2.0 - 1.0; float r; float inside;
        if (kind < 0.5) { r = length(p); float a = atan(p.x, p.y); inside = step(r, 1.0) * step(abs(a), arc * 0.5); }
        else { r = vUv.y; inside = step(abs(p.x), 1.0); }
        if (inside < 0.5) discard;
        float edge = smoothstep(0.9, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
        float fill = step(r, prog) * 0.38 + (1.0 - step(r, prog)) * 0.12;
        float ring = smoothstep(prog - 0.04, prog, r) * (1.0 - step(prog, r)) * 0.6;
        gl_FragColor = vec4(color, (fill + ring + edge * 0.9) * alpha); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
  });
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.add = new ParticlePool(scene, THREE.AdditiveBlending);
    this.alpha = new ParticlePool(scene, THREE.NormalBlending);
    this.rings = []; this.decals = []; this.ambient = null; this.ambT = 0;
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 48, 1);
    this.discGeo = new THREE.CircleGeometry(1, 48);
    this.shadowTex = blobShadow();
    // blob shadows (instanced)
    this.shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 160);
    this.shadowMesh.count = 0; this.shadowMesh.frustumCulled = false; this.shadowMesh.renderOrder = 1; scene.add(this.shadowMesh);
    this._m = new THREE.Matrix4(); this._s = 0;
  }
  // ---- blob shadows (call beginShadows, shadow(...) for each actor, endShadows)
  beginShadows() { this._s = 0; }
  shadow(x, y, z, r) { if (this._s >= 160) return; this._m.makeScale(r * 2, 1, r * 2).setPosition(x, y + 0.04, z); this.shadowMesh.setMatrixAt(this._s++, this._m); }
  endShadows() { this.shadowMesh.count = this._s; this.shadowMesh.instanceMatrix.needsUpdate = true; }

  burst(pos, o = {}) {
    const n = o.n || 12, col = hex3(o.color || '#ffffff'); const pool = o.alpha ? this.alpha : this.add;
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), up = o.up ?? 0.6, sp = rand(o.speed0 ?? 2, o.speed ?? 6);
      const dx = Math.cos(a), dz = Math.sin(a);
      pool.spawn({ x: pos.x + rand(-0.1, 0.1), y: pos.y + rand(-0.1, 0.1), z: pos.z + rand(-0.1, 0.1), vx: dx * sp, vy: rand(-0.2, 1) * sp * up + (o.vy || 0), vz: dz * sp, life: rand(0.6, 1) * (o.life || 0.5), size: (o.size || 0.25) * rand(0.6, 1.3), size1: o.size1, color: col, frame: o.frame ?? 0, gravity: o.gravity ?? 6, drag: o.drag ?? 3, vr: rand(-8, 8), alpha: o.a ?? 1 });
    }
  }
  hitSpark(pos, color = '#fff2b0', big = false) {
    this.add.spawn({ x: pos.x, y: pos.y, z: pos.z, life: big ? 0.22 : 0.15, size: big ? 2.4 : 1.5, size1: big ? 3.2 : 2.0, color: hex3('#ffffff'), frame: 5, rot: rand(0, 1), alpha: 1, drag: 0 });
    this.add.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.25, size: big ? 1.8 : 1.1, size1: 0.2, color: hex3(color), frame: 0, alpha: 0.9, drag: 0 });
    this.burst(pos, { n: big ? 18 : 10, color, speed: big ? 9 : 7, size: 0.18, frame: 1, gravity: 9, life: 0.45 });
  }
  guardSpark(pos) { this.hitSpark(pos, '#9fd8ff'); this.burst(pos, { n: 8, color: '#ffffff', speed: 6, size: 0.12, frame: 7, life: 0.3 }); }
  parryFlash(pos) {
    this.add.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.35, size: 1, size1: 5, color: hex3('#ffe9a0'), frame: 2, alpha: 1, drag: 0 });
    this.add.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.3, size: 3.5, size1: 4.5, color: hex3('#ffffff'), frame: 5, alpha: 1, drag: 0 });
    this.burst(pos, { n: 26, color: '#ffe08a', speed: 11, size: 0.2, frame: 1, gravity: 5, life: 0.6 });
  }
  deathMotes(pos, color = '#bfefff', n = 26, scale = 1) {
    for (let i = 0; i < n; i++) this.add.spawn({ x: pos.x + rand(-0.5, 0.5) * scale, y: pos.y + rand(0, 1.2) * scale, z: pos.z + rand(-0.5, 0.5) * scale, vx: rand(-1, 1), vy: rand(1.5, 4), vz: rand(-1, 1), life: rand(0.6, 1.2), size: rand(0.1, 0.25) * scale, size1: 0.02, color: hex3(color), frame: i % 3 === 0 ? 5 : 0, gravity: -1, drag: 1.2, vr: rand(-4, 4) });
  }
  expOrbs(from, to, n = 6) {
    for (let i = 0; i < n; i++) this.add.spawn({ x: from.x + rand(-0.6, 0.6), y: from.y + rand(0.3, 1.2), z: from.z + rand(-0.6, 0.6), vx: (to.x - from.x) * rand(1.5, 2.2) + rand(-2, 2), vy: rand(3, 6), vz: (to.z - from.z) * rand(1.5, 2.2) + rand(-2, 2), life: rand(0.45, 0.65), size: 0.22, size1: 0.08, color: hex3(i % 2 ? '#9fffb0' : '#ffe68a'), frame: 0, gravity: 9, drag: 2.5 });
  }
  leaves(pos, n = 20, scale = 1) { for (let i = 0; i < n; i++) { const a = rand(0, TAU), sp = rand(1.5, 4.5) * (0.7 + scale * 0.3); this.alpha.spawn({ x: pos.x + rand(-0.5, 0.5) * scale, y: pos.y + rand(-0.5, 0.5), z: pos.z + rand(-0.5, 0.5) * scale, vx: Math.cos(a) * sp, vy: rand(1.5, 4.5), vz: Math.sin(a) * sp, life: rand(0.7, 1.3), size: rand(0.14, 0.26), size1: 0.12, color: hex3(['#8ccb52', '#b4e070', '#6fae44', '#e0d880'][i % 4]), frame: 3, gravity: 5, drag: 2.4, vr: rand(-9, 9), alpha: 1 }); } }
  dust(pos, n = 6, color = '#d8ccb0') { this.burst(pos, { n, color, speed: 2.5, size: 0.5, size1: 0.9, frame: 6, alpha: true, gravity: -0.5, up: 0.3, life: 0.6, a: 0.55 }); }
  levelUp(pos) {
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; this.add.spawn({ x: pos.x + Math.cos(a) * 0.9, y: pos.y + 0.1, z: pos.z + Math.sin(a) * 0.9, vx: 0, vy: rand(3, 7), vz: 0, life: rand(0.7, 1.1), size: 0.25, size1: 0.05, color: hex3(i % 2 ? '#ffe68a' : '#9fffb0'), frame: i % 4 === 0 ? 5 : 0, drag: 0.5 }); }
    this.ring(pos, { color: '#ffe68a', r0: 0.3, r1: 3.2, life: 0.6, y: 0.1 });
  }
  heal(pos) { for (let i = 0; i < 16; i++) this.add.spawn({ x: pos.x + rand(-0.5, 0.5), y: pos.y + rand(0, 1.4), z: pos.z + rand(-0.5, 0.5), vy: rand(1, 2.5), life: rand(0.6, 1), size: 0.2, size1: 0.05, color: hex3('#8fffb0'), frame: i % 2 ? 5 : 0, drag: 0.8 }); }
  // flat expanding ring on the ground (shockwaves, skill circles)
  ring(pos, o = {}) {
    const m = new THREE.Mesh(o.filled ? this.discGeo : this.ringGeo, new THREE.MeshBasicMaterial({ color: o.color || '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, (o.y ?? 0.15) + pos.y, pos.z); m.renderOrder = 7;
    this.scene.add(m); this.rings.push({ m, t: 0, life: o.life || 0.45, r0: o.r0 || 0.5, r1: o.r1 || 4, a: o.alpha || 0.9 });
  }
  // vertical slash arc ring (circle blade etc.)
  slashRing(pos, r = 3.2, color = '#bfe8ff') {
    const geo = new THREE.TorusGeometry(r, 0.12, 4, 48);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = Math.PI / 2; m.position.set(pos.x, pos.y + 1.0, pos.z); this.scene.add(m);
    this.rings.push({ m, t: 0, life: 0.35, r0: 0.6, r1: 1.15, a: 1, torus: true });
  }
  // attack telegraph: kind 'circle' | 'arc' | 'line'
  telegraph(o) {
    const mat = decalMat(); mat.uniforms.color.value.set(o.color || 0xff3b3b);
    let geo, m;
    const cut = (l) => Math.min(18, Math.max(2, Math.ceil(l / 0.9)));
    if (o.kind === 'line') { geo = new THREE.PlaneGeometry(o.width * 2, o.length, cut(o.width * 2), cut(o.length)); geo.translate(0, o.length / 2, 0); mat.uniforms.kind.value = 1; }
    else { geo = new THREE.PlaneGeometry(o.r * 2, o.r * 2, cut(o.r * 2), cut(o.r * 2)); mat.uniforms.arc.value = o.kind === 'arc' ? (o.arc || 90) * Math.PI / 180 : Math.PI * 2; }
    m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = (o.angle || 0) + Math.PI;
    m.position.set(o.x, o.y + 0.08, o.z); m.renderOrder = 4; m.frustumCulled = false; this.drape(m);
    this.scene.add(m);
    const d = { m, t: 0, dur: o.dur, follow: o.follow, done: false, linger: 0 };
    this.decals.push(d); return d;
  }
  // the mark follows the lie of the land (v0.18): on a slope a flat one would vanish into the hill. ground(x, z, y): set by the game
  drape(m) {
    if (!this.ground) return; const p = m.position, u = m.userData, a = m.rotation.z; if (u.at && Math.hypot(p.x - u.at[0], p.z - u.at[2]) < 0.04 && Math.abs(p.y - u.at[1]) < 0.02 && Math.abs(a - u.at[3]) < 0.01) return; u.at = [p.x, p.y, p.z, a];
    const q = m.geometry.attributes.position, c = Math.cos(a), s = Math.sin(a), y = p.y - 0.08, h0 = this.ground(p.x, p.z, y + 0.3), near = Math.abs(h0 - y) < 1.2; let bent = false;
    for (let i = 0; i < q.count; i++) { const lx = q.getX(i), ly = q.getY(i), h = this.ground(p.x + lx * c - ly * s, p.z - lx * s - ly * c, y + 0.3), d = h - y, on = near && Math.abs(d) > 0.02 && Math.abs(h - h0) < 0.5 + Math.hypot(lx, ly) * 0.9; q.setZ(i, on ? d + 0.03 : 0); if (on) bent = true; } // (another storey, a cliff: it stays flat there)
    if (bent || u.bent) q.needsUpdate = true; u.bent = bent;
  }
  removeTelegraph(d) { if (d && !d.done) { d.done = true; d.linger = 0.12; } }
  setAmbient(kind) { this.ambient = kind; }
  ambientTick(dt, center) {
    if (!this.ambient) return; this.ambT += dt;
    const rate = { pollen: 0.05, dust: 0.04, firefly: 0.06, snow: 0.012, petal: 0.03, ember: 0.04, breeze: 0.045, komorebi: 0.05 }[this.ambient] || 0.05;
    while (this.ambT > rate) {
      this.ambT -= rate;
      const x = center.x + rand(-26, 26), z = center.z + rand(-26, 26), y = center.y + rand(0.5, 9);
      switch (this.ambient) {
        case 'pollen': this.add.spawn({ x, y, z, vx: rand(-0.4, 0.4), vy: rand(-0.1, 0.2), vz: rand(-0.4, 0.4), life: rand(3, 5), size: 0.08, size1: 0.08, color: hex3('#fff6c0'), alpha: 0.7, frame: 0, drag: 0, fadeIn: 1 }); break;
        case 'breeze': // v0.11: a light wind from the west carries pollen and now and then a leaf
          if (Math.random() < 0.22) this.alpha.spawn({ x: x - 6, y: center.y + rand(1.2, 6), z, vx: rand(1.8, 3.2), vy: rand(-0.5, 0.15), vz: rand(-0.5, 0.7), life: rand(4, 6.5), size: rand(0.12, 0.2), size1: 0.14, color: hex3(['#9ad45c', '#c2e27c', '#e8dc84'][(Math.random() * 3) | 0]), alpha: 0.95, frame: 3, vr: rand(-2.6, 2.6), drag: 0, fadeIn: 0.6 });
          else this.add.spawn({ x, y, z, vx: rand(0.7, 1.5), vy: rand(-0.1, 0.2), vz: rand(-0.2, 0.4), life: rand(3, 5), size: 0.08, size1: 0.08, color: hex3('#fff6c0'), alpha: 0.7, frame: 0, drag: 0, fadeIn: 1 }); break;
        case 'komorebi': // v0.18: motes of light hanging between the trees, and a leaf that sails down
          if (Math.random() < 0.16) this.alpha.spawn({ x, y: center.y + rand(4, 9), z, vx: rand(-0.5, 0.8), vy: -rand(0.5, 0.95), vz: rand(-0.4, 0.4), life: rand(6, 9), size: rand(0.13, 0.2), size1: 0.15, color: hex3(['#a9d85e', '#e2c95e', '#d9a24e'][(Math.random() * 3) | 0]), alpha: 0.95, frame: 3, vr: rand(-2.2, 2.2), drag: 0, fadeIn: 0.6 });
          else this.add.spawn({ x, y: center.y + rand(0.4, 6), z, vx: rand(-0.2, 0.3), vy: rand(-0.08, 0.14), vz: rand(-0.2, 0.2), life: rand(3, 5.5), size: 0.09, size1: 0.07, color: hex3('#fff2a8'), alpha: 0.75, frame: 0, drag: 0, fadeIn: 1.2 }); break;
        case 'dust': this.alpha.spawn({ x, y: y * 0.4, z, vx: rand(0.8, 1.6), vy: rand(-0.05, 0.1), vz: rand(-0.3, 0.3), life: rand(3, 5), size: 0.6, size1: 1.4, color: hex3('#e8d2b0'), alpha: 0.18, frame: 6, drag: 0, fadeIn: 1 }); break;
        case 'firefly': this.add.spawn({ x, y: center.y + rand(0.4, 3), z, vx: rand(-0.4, 0.4), vy: rand(-0.2, 0.3), vz: rand(-0.4, 0.4), life: rand(2.5, 4.5), size: 0.16, size1: 0.12, color: hex3(Math.random() < 0.5 ? '#c8ff8a' : '#9fe8ff'), alpha: 1, frame: 0, drag: 0, fadeIn: 0.8 }); break;
        case 'snow': for (let k = 0; k < 3; k++) this.alpha.spawn({ x: x + rand(-8, 8), y: center.y + rand(6, 14), z: z + rand(-8, 8), vx: rand(-0.5, 0.5), vy: -rand(1, 1.8), vz: rand(-0.3, 0.3), life: 7, size: 0.12, size1: 0.12, color: hex3('#ffffff'), alpha: 0.9, frame: 0, drag: 0, fadeIn: 0.5 }); break;
        case 'petal': this.alpha.spawn({ x, y: center.y + rand(4, 10), z, vx: rand(0.5, 1.2), vy: -rand(0.5, 1.0), vz: rand(-0.3, 0.3), life: 7, size: 0.18, size1: 0.18, color: hex3('#ffc0d8'), alpha: 0.95, frame: 4, vr: rand(-2, 2), drag: 0, fadeIn: 0.5 }); break;
        case 'ember': this.add.spawn({ x, y: center.y + rand(0, 3), z, vx: rand(-0.3, 0.3), vy: rand(0.8, 1.8), vz: rand(-0.3, 0.3), life: rand(2, 3.5), size: 0.1, size1: 0.04, color: hex3('#ff9a4a'), alpha: 1, frame: 0, drag: 0 }); break;
      }
    }
  }
  update(dt) {
    this.add.update(dt); this.alpha.update(dt);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt; const u = r.t / r.life;
      if (u >= 1) { this.scene.remove(r.m); r.m.material.dispose(); if (r.torus) r.m.geometry.dispose(); this.rings.splice(i, 1); continue; }
      const s = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - u, 3));
      if (r.torus) r.m.scale.setScalar(s); else r.m.scale.set(s, s, s);
      r.m.material.opacity = r.a * (1 - u);
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i]; d.t += dt;
      if (d.follow) { const f = d.follow(); if (f) { d.m.position.set(f.x, f.y + 0.08, f.z); if (f.angle !== undefined) d.m.rotation.z = f.angle + Math.PI; this.drape(d.m); } }
      d.m.material.uniforms.prog.value = Math.min(1, d.t / d.dur);
      if (d.done) { d.linger -= dt; d.m.material.uniforms.alpha.value = Math.max(0, d.linger / 0.12); if (d.linger <= 0) { this.scene.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); this.decals.splice(i, 1); } }
    }
  }
  clearAll() { this.add.clear(); this.alpha.clear(); for (const r of this.rings) this.scene.remove(r.m); this.rings = []; for (const d of this.decals) this.scene.remove(d.m); this.decals = []; }
}
