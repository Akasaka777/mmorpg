// 2D cut-out puppet system rendered in the 3D world.
// A PuppetType bakes all part drawings into one atlas; a Puppet instance is ONE dynamic mesh (one draw call)
// whose quads are re-positioned every frame from 2D forward kinematics (+ analytic 2-bone IK for legs).
import * as THREE from 'three';
import { Painter, PPU } from '../art/paint.js';

const DZ_FILL = 0.0011, Z_FILL0 = 0.0045, DZ_SIL = 0.00012;

export class PuppetType {
  constructor(def) {
    this.def = def;
    this.name = def.name;
    this.parts = def.parts;
    this.meta = def.meta || {};
    this.index = {};
    this.parts.forEach((p, i) => { this.index[p.name] = i; p.parentIdx = p.parent ? this.index[p.parent] : -1; if (p.parent && p.parentIdx === undefined) throw new Error('parent order ' + p.name); });
    this._bake();
  }
  _bake() {
    const ppu = this.def.ppu || PPU;
    const rects = [];
    for (const part of this.parts) {
      part.views = {};
      for (const view of part.back ? ['front', 'back'] : ['front']) {
        const b = part.bounds;
        const pt = new Painter(b[0], b[1], b[2], b[3], ppu, this.def.lineScale || 1);
        part.draw(pt, view);
        const r = pt.done();
        part.views[view] = r;
        rects.push({ part, view, kind: 'fill', c: r.fill, w: r.w, h: r.h });
        rects.push({ part, view, kind: 'sil', c: r.sil, w: r.w, h: r.h });
      }
    }
    // shelf packing
    rects.sort((a, b) => b.h - a.h);
    const W = rects.reduce((m, r) => Math.max(m, r.w), 0) > 900 ? 2048 : 1024;
    let x = 2, y = 2, rowH = 0; const pad = 3;
    for (const r of rects) {
      if (x + r.w + pad > W) { x = 2; y += rowH + pad; rowH = 0; }
      r.x = x; r.y = y; x += r.w + pad; rowH = Math.max(rowH, r.h);
    }
    let H = 64; while (H < y + rowH + 2) H *= 2;
    const atlas = document.createElement('canvas'); atlas.width = W; atlas.height = H;
    const ctx = atlas.getContext('2d');
    for (const r of rects) {
      ctx.drawImage(r.c, r.x, r.y);
      const v = r.part.views[r.view];
      v[r.kind + 'UV'] = [r.x / W, 1 - (r.y + r.h) / H, (r.x + r.w) / W, 1 - r.y / H];
    }
    this.atlas = atlas;
    const tex = new THREE.CanvasTexture(atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture = tex;
    // layer orders for each view
    const n = this.parts.length;
    this.order = {};
    for (const view of ['front', 'back']) {
      const ids = [...Array(n).keys()].sort((a, b) => {
        const pa = this.parts[a], pb = this.parts[b];
        const la = view === 'back' && pa.layerBack !== undefined ? pa.layerBack : pa.layer;
        const lb = view === 'back' && pb.layerBack !== undefined ? pb.layerBack : pb.layer;
        return la - lb;
      });
      this.order[view] = ids;
    }
  }
  dispose() { this.texture.dispose(); }
}

let sharedMatCount = 0;
function makeMaterial(tex) {
  const uniforms = { uFade: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uDissolve: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uEdgeColor: { value: new THREE.Color(0.7, 0.95, 1.0) } };
  const m = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, fog: true });
  m.alphaToCoverage = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'varying vec2 vLoc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLoc = position.xy;');
    sh.fragmentShader = `uniform float uFade; uniform float uFlash; uniform vec3 uFlashColor; uniform float uDissolve; uniform vec3 uTint; uniform vec3 uEdgeColor; varying vec2 vLoc;
      float agH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float agN(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(agH(i),agH(i+vec2(1,0)),f.x), mix(agH(i+vec2(0,1)),agH(i+vec2(1,1)),f.x), f.y); }
      ` + sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        if (uFade > 0.0 && agH(floor(gl_FragCoord.xy)) < uFade) discard;
        float dn = agN(vLoc*7.0)*0.65 + agN(vLoc*21.0)*0.35;
        if (uDissolve > 0.0 && dn < uDissolve) discard;
        diffuseColor.rgb *= uTint;
        diffuseColor.rgb = mix(diffuseColor.rgb, uFlashColor, uFlash);
        if (uDissolve > 0.0 && dn < uDissolve + 0.07) diffuseColor.rgb = uEdgeColor;`);
  };
  m.customProgramCacheKey = () => 'ag-puppet';
  m.userData.u = uniforms;
  sharedMatCount++;
  return m;
}

export class Puppet {
  constructor(type, opts = {}) {
    this.type = type;
    const n = type.parts.length;
    this.n = n;
    this.root = new THREE.Group();
    this.root.name = 'puppet:' + type.name;
    this.scale = opts.scale || 1;
    this.pose = { rot: new Float32Array(n), x: new Float32Array(n), y: new Float32Array(n), sx: new Float32Array(n).fill(1), sy: new Float32Array(n).fill(1), hide: new Uint8Array(n) };
    this.ik = [];  // {thigh, shin, fx, fy, L1, L2}
    this.view = 'front';
    this.facing = 1; // 1 right, -1 left
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 4 * 3);
    this.uv = new Float32Array(n * 2 * 4 * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    this.geo = geo;
    this.mat = makeMaterial(type.texture);
    this.u = this.mat.userData.u;
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.root.add(this.mesh);
    this.root.scale.setScalar(this.scale);
    this.world = new Float32Array(n * 6);   // a b c d tx ty (no scale) per part
    this._setView('front', true);
    this.update();
  }
  _setView(view, force) {
    if (!force && view === this.view) return;
    if (view === 'back' && !this.type.parts.some((p) => p.back || p.layerBack !== undefined)) view = 'front';
    this.view = view;
    const parts = this.type.parts, n = this.n;
    const order = this.type.order[view];
    // quad slot k: first n = silhouettes (by layer), next n = fills (by layer)
    this.slots = new Int32Array(n * 2);
    const idx = new Uint16Array(n * 2 * 6);
    for (let k = 0; k < n; k++) { this.slots[k] = order[k]; this.slots[n + k] = order[k]; }
    for (let q = 0; q < n * 2; q++) {
      const base = q * 4, o = q * 6;
      idx[o] = base; idx[o + 1] = base + 1; idx[o + 2] = base + 2; idx[o + 3] = base; idx[o + 4] = base + 2; idx[o + 5] = base + 3;
      const part = parts[this.slots[q]];
      const v = part.views[view] || part.views.front;
      const uvr = q < n ? v.silUV : v.fillUV;
      const u = this.uv; const b = q * 8;
      u[b] = uvr[0]; u[b + 1] = uvr[1]; u[b + 2] = uvr[2]; u[b + 3] = uvr[1]; u[b + 4] = uvr[2]; u[b + 5] = uvr[3]; u[b + 6] = uvr[0]; u[b + 7] = uvr[3];
    }
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo.attributes.uv.needsUpdate = true;
  }
  setView(view) { this._setView(view, false); }
  setFacing(f) { this.facing = f >= 0 ? 1 : -1; this.root.scale.set(this.scale * this.facing, this.scale, this.scale); }
  setScale(s) { this.scale = s; this.setFacing(this.facing); }
  resetPose() { const p = this.pose; p.rot.fill(0); p.x.fill(0); p.y.fill(0); p.sx.fill(1); p.sy.fill(1); }
  // world-of-puppet position of a local point on a part (after update)
  pointOn(partIdx, lx, ly, out = [0, 0]) {
    const w = this.world, o = partIdx * 6;
    out[0] = w[o] * lx + w[o + 2] * ly + w[o + 4];
    out[1] = w[o + 1] * lx + w[o + 3] * ly + w[o + 5];
    return out;
  }
  update() {
    const parts = this.type.parts, n = this.n, P = this.pose, W = this.world;
    // forward kinematics
    for (let i = 0; i < n; i++) {
      const part = parts[i];
      if (part.ikThigh) this._solveIK(i);
      const pi = part.parentIdx;
      const px = part.pivot[0] + P.x[i], py = part.pivot[1] + P.y[i];
      const ang = (part.rest || 0) + P.rot[i];
      const c = Math.cos(ang), s = Math.sin(ang);
      const o = i * 6;
      if (pi < 0) { W[o] = c; W[o + 1] = s; W[o + 2] = -s; W[o + 3] = c; W[o + 4] = px; W[o + 5] = py; }
      else {
        const q = pi * 6, a = W[q], b = W[q + 1], cc = W[q + 2], d = W[q + 3];
        W[o] = a * c + cc * s; W[o + 1] = b * c + d * s; W[o + 2] = a * -s + cc * c; W[o + 3] = b * -s + d * c;
        W[o + 4] = a * px + cc * py + W[q + 4]; W[o + 5] = b * px + d * py + W[q + 5];
      }
    }
    // write quads
    const pos = this.pos, slots = this.slots, view = this.view;
    for (let q = 0; q < n * 2; q++) {
      const i = slots[q]; const part = parts[i];
      const v = part.views[view] || part.views.front;
      const o = i * 6; const b = q * 12;
      const hidden = P.hide[i];
      const sx = P.sx[i], sy = P.sy[i];
      const a = W[o] * sx, bb = W[o + 1] * sx, c = W[o + 2] * sy, d = W[o + 3] * sy, tx = W[o + 4], ty = W[o + 5];
      const z = q < n ? q * DZ_SIL : Z_FILL0 + (q - n) * DZ_FILL;
      const xs = [v.x0, v.x1, v.x1, v.x0], ys = [v.y0, v.y0, v.y1, v.y1];
      for (let k = 0; k < 4; k++) {
        const lx = hidden ? 0 : xs[k], ly = hidden ? 0 : ys[k];
        pos[b + k * 3] = a * lx + c * ly + tx;
        pos[b + k * 3 + 1] = bb * lx + d * ly + ty;
        pos[b + k * 3 + 2] = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
  _solveIK(i) {
    const parts = this.type.parts, P = this.pose, W = this.world;
    const thigh = parts[i]; const ik = thigh.ikThigh; const si = this.type.index[ik.shin];
    const pi = thigh.parentIdx, q = pi * 6;
    // hip joint position in puppet space
    const px = thigh.pivot[0] + P.x[i], py = thigh.pivot[1] + P.y[i];
    const hx = W[q] * px + W[q + 2] * py + W[q + 4], hy = W[q + 1] * px + W[q + 3] * py + W[q + 5];
    const parentAng = Math.atan2(W[q + 1], W[q]);
    const fx = ik.target[0], fy = ik.target[1];
    const L1 = ik.L1, L2 = ik.L2;
    let dx = fx - hx, dy = fy - hy; let D = Math.hypot(dx, dy);
    const maxD = (L1 + L2) * 0.999, minD = Math.abs(L1 - L2) + 0.01;
    if (D > maxD) { dx *= maxD / D; dy *= maxD / D; D = maxD; }
    if (D < minD) { D = minD; }
    const ux = dx / D, uy = dy / D;
    const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a)) * (ik.bend || 1);
    const kx = hx + ux * a - uy * h, ky = hy + uy * a + ux * h;  // knee bends toward +x (forward)
    const thighWorld = Math.atan2(ky - hy, kx - hx) + Math.PI / 2;
    const shinWorld = Math.atan2(hy + uy * D - ky, hx + ux * D - kx) + Math.PI / 2;
    P.rot[i] = thighWorld - parentAng - (thigh.rest || 0);
    P.rot[si] = shinWorld - thighWorld - (parts[si].rest || 0);
  }
  flash(v, color) { this.u.uFlash.value = v; if (color) this.u.uFlashColor.value.set(color); }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// ---------- keyframe helpers ----------
const EASES = [
  (t) => t * t * (3 - 2 * t),                // 0 smooth
  (t) => 1 - Math.pow(1 - t, 3),             // 1 snap (ease out) - fast swings
  (t) => t,                                  // 2 linear
  (t) => t * t * t,                          // 3 ease in (anticipation)
  (t) => 1 - Math.pow(1 - t, 5),             // 4 very snappy
];
export function evalTrack(track, u) {
  if (u <= track[0][0]) return track[0][1];
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i], b = track[i + 1];
    if (u <= b[0]) { const s = (u - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * EASES[b[2] || 0](s); }
  }
  return track[track.length - 1][1];
}

// ---------- weapon trail (ribbon in puppet space, additive) ----------
export class Trail {
  constructor(parent, color = 0xbfe8ff, max = 14) {
    this.max = max; this.pts = []; this.active = false;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 2 * 3); this.alpha = new Float32Array(max * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, core: { value: new THREE.Color(0xffffff) } },
      vertexShader: 'attribute float alpha; varying float vA; varying float vS; void main(){ vA = alpha; vS = float(gl_VertexID % 2); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 color; uniform vec3 core; varying float vA; varying float vS; void main(){ float edge = smoothstep(0.0, 1.0, vS); vec3 c = mix(color, core, pow(edge, 3.0) * vA); gl_FragColor = vec4(c * vA, vA); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.mesh.position.z = 0.22;
    parent.add(this.mesh);
    this.fade = 0;
  }
  setColor(c) { this.mat.uniforms.color.value.set(c); }
  push(bx, by, tx, ty) { this.pts.unshift([bx, by, tx, ty]); if (this.pts.length > this.max) this.pts.pop(); }
  update(dt) {
    if (!this.active) { this.fade += dt; const drop = Math.ceil(this.fade / 0.018); for (let k = 0; k < drop && this.pts.length; k++) this.pts.pop(); if (drop) this.fade = 0; }
    else this.fade = 0;
    const n = this.pts.length;
    for (let i = 0; i < this.max; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      const o = i * 6;
      if (!p) { this.pos.fill(0, o, o + 6); this.alpha[i * 2] = this.alpha[i * 2 + 1] = 0; continue; }
      this.pos[o] = p[0]; this.pos[o + 1] = p[1]; this.pos[o + 2] = 0; this.pos[o + 3] = p[2]; this.pos[o + 4] = p[3]; this.pos[o + 5] = 0;
      const a = i < n ? Math.pow(1 - i / this.max, 1.6) * (this.active ? 1 : 0.7) : 0;
      this.alpha[i * 2] = a * 0.25; this.alpha[i * 2 + 1] = a;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
  clear() { this.pts.length = 0; }
}

// ---------- afterimages (dodge / dash) ----------
const ghostMats = new Map();
export function spawnAfterimage(scene, puppet, color = 0x7fd8ff, life = 0.35) {
  let mat = ghostMats.get(puppet.type);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: puppet.type.texture, transparent: true, depthWrite: false, color, opacity: 0.5, blending: THREE.AdditiveBlending, alphaTest: 0.3 });
    ghostMats.set(puppet.type, mat);
  }
  const geo = new THREE.BufferGeometry();
  const n = puppet.n;
  // only the fill quads (second half)
  geo.setAttribute('position', new THREE.BufferAttribute(puppet.pos.slice(n * 12), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(puppet.uv.slice(n * 8), 2));
  const idx = []; for (let q = 0; q < n; q++) { const b = q * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat.clone());
  m.material.color.set(color);
  puppet.root.updateMatrixWorld();
  m.matrixAutoUpdate = false; m.matrix.copy(puppet.root.matrixWorld); m.matrixWorldNeedsUpdate = true;
  m.renderOrder = 3; m.frustumCulled = false;
  scene.add(m);
  return { mesh: m, life, t: 0, update(dt) { this.t += dt; const k = 1 - this.t / this.life; this.mesh.material.opacity = Math.max(0, k) * 0.45; if (k <= 0) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); return false; } return true; } };
}
