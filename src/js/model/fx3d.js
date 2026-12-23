// World-space weapon trails and dodge afterimages for 3D models.
import * as THREE from 'three';

export class Trail3D {
  constructor(scene, color = 0xbfe8ff, max = 16) {
    this.max = max; this.pts = []; this.active = false; this.fade = 0; this.scene = scene;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 2 * 3); this.alpha = new Float32Array(max * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, core: { value: new THREE.Color(0xffffff) } },
      vertexShader: 'attribute float alpha; varying float vA; varying float vS; void main(){ vA = alpha; vS = float(gl_VertexID % 2); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 color; uniform vec3 core; varying float vA; varying float vS; void main(){ vec3 c = mix(color, core, pow(vS, 3.0) * vA); gl_FragColor = vec4(c * vA, vA); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  setColor(c) { this.mat.uniforms.color.value.set(c); }
  push(base, tip) { this.pts.unshift([base.clone(), tip.clone()]); if (this.pts.length > this.max) this.pts.pop(); }
  update(dt) {
    if (!this.active) { this.fade += dt; const drop = Math.floor(this.fade / 0.016); for (let k = 0; k < drop && this.pts.length; k++) this.pts.pop(); if (drop) this.fade = 0; } else this.fade = 0;
    const n = this.pts.length;
    for (let i = 0; i < this.max; i++) {
      const p = this.pts[Math.min(i, n - 1)]; const o = i * 6;
      if (!p) { this.pos.fill(0, o, o + 6); this.alpha[i * 2] = this.alpha[i * 2 + 1] = 0; continue; }
      this.pos[o] = p[0].x; this.pos[o + 1] = p[0].y; this.pos[o + 2] = p[0].z; this.pos[o + 3] = p[1].x; this.pos[o + 4] = p[1].y; this.pos[o + 5] = p[1].z;
      const a = i < n ? Math.pow(1 - i / this.max, 1.5) * (this.active ? 1 : 0.7) : 0; this.alpha[i * 2] = a * 0.2; this.alpha[i * 2 + 1] = a;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

// snapshot the current skinned pose into a fading translucent copy
const ghostMat = new Map();
export function afterimage3D(scene, model, color = 0x7fd8ff, life = 0.32) {
  // (the light build of the model: a ghost needs no stitches)
  const sm = model.mesh, g = model.type.meta.farGeometry || sm.geometry, src = g.attributes.position.array, bone = g.attributes.skinIndex.array, n = src.length / 3, arr = new Float32Array(n * 3);
  sm.updateMatrixWorld(true); sm.skeleton.update(); const M = sm.skeleton.bones.map((_, b) => new THREE.Matrix4().fromArray(sm.skeleton.boneMatrices, b * 16).premultiply(sm.bindMatrixInverse).multiply(sm.bindMatrix).elements);
  for (let i = 0; i < n; i++) { const e = M[bone[i * 4]], a = i * 3, x = src[a], y = src[a + 1], z = src[a + 2]; arr[a] = e[0] * x + e[4] * y + e[8] * z + e[12]; arr[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; arr[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3)); if (g.index) geo.setIndex(new THREE.BufferAttribute(g.index.array.slice(), 1));
  let m = ghostMat.get(color); if (!m) { m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }); ghostMat.set(color, m); }
  const mesh = new THREE.Mesh(geo, m.clone()); mesh.matrixAutoUpdate = false; mesh.matrix.copy(sm.matrixWorld); mesh.matrixWorldNeedsUpdate = true; mesh.frustumCulled = false; mesh.renderOrder = 3;
  scene.add(mesh);
  return { t: 0, update(dt) { this.t += dt; const k = 1 - this.t / life; mesh.material.opacity = Math.max(0, k) * 0.35; if (k <= 0) { scene.remove(mesh); geo.dispose(); mesh.material.dispose(); return false; } return true; } };
}
