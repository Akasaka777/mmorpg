// Rigid-part 3D models. Every body part is an independent piece bound 100% to its own joint (bone),
// all merged into ONE SkinnedMesh (+1 outline hull) per character => cheap to draw, each part rotates freely.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { gradientMap } from '../render/toon.js';

const _c = new THREE.Color();
export class ModelBuilder {
  constructor(name) { this.name = name; this.bones = []; this.byName = {}; this.parts = []; this.attachments = []; }
  bone(name, parent, pos = [0, 0, 0]) {
    const p = parent ? this.byName[parent] : null;
    if (parent && !p) throw new Error('bone parent missing ' + parent);
    const world = p ? [p.world[0] + pos[0], p.world[1] + pos[1], p.world[2] + pos[2]] : [...pos];
    const b = { name, parent, pos: [...pos], world, idx: this.bones.length };
    this.bones.push(b); this.byName[name] = b; return b;
  }
  has(name) { return !!this.byName[name]; }
  // geometry is given in the bone's local frame (rest pose)
  add(boneName, geo, color, o = {}) {
    const b = this.byName[boneName]; if (!b) throw new Error('no bone ' + boneName);
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    g.translate(b.world[0], b.world[1], b.world[2]);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), glow = new Float32Array(n);
    _c.set(color);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; si[i * 4] = b.idx; sw[i * 4] = 1; glow[i] = o.glow || 0; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
    this.parts.push({ g, outline: o.outline !== false && !o.glow, bone: b.idx, ot: o.ot || 1 });
    return this;
  }
  attach(boneName, factory) { this.attachments.push({ bone: boneName, factory }); }
  build(meta = {}) {
    const geometry = mergeGeometries(this.parts.map((p) => p.g));
    geometry.computeBoundingSphere();
    // outline hull: smooth normals per part (no welding across parts)
    const hulls = [];
    for (const p of this.parts) {
      if (!p.outline) continue;
      const h = new THREE.BufferGeometry(); h.setAttribute('position', p.g.attributes.position.clone());
      const m = mergeVertices(h, 1e-4); m.computeVertexNormals();
      const n = m.attributes.position.count; const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), th = new Float32Array(n);
      for (let i = 0; i < n; i++) { si[i * 4] = p.bone; sw[i * 4] = 1; th[i] = p.ot; }
      m.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); m.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); m.setAttribute('aThick', new THREE.BufferAttribute(th, 1));
      hulls.push(m.index ? m.toNonIndexed() : m);
    }
    const hull = hulls.length ? mergeGeometries(hulls) : null;
    return new ModelType(this.name, geometry, hull, this.bones.map((b) => ({ name: b.name, parent: b.parent, pos: b.pos, world: b.world })), this.attachments, meta);
  }
}

// --------------------------------------------------------------- shared materials
let outlineMaterial = null;
export function skinnedOutlineMat() {
  if (outlineMaterial) return outlineMaterial;
  outlineMaterial = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(0x231a24) }, thickness: { value: 0.0135 } }]),
    vertexShader: /* glsl */`
      uniform float thickness; attribute float aThick;
      #include <common>
      #include <skinning_pars_vertex>
      #include <fog_pars_vertex>
      void main() {
        vec3 objectNormal = normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vec3 transformed = position;
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
        float d = -(viewMatrix * wp).z;
        wp.xyz += wn * thickness * aThick * clamp(d * 0.11, 0.8, 3.0);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 color;
      #include <common>
      #include <fog_pars_fragment>
      void main() { gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.BackSide, fog: true,
  });
  return outlineMaterial;
}

function makeBodyMaterial() {
  const u = { uFade: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uDissolve: { value: 0 }, uEdgeColor: { value: new THREE.Color(0.75, 0.95, 1.0) }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap() });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float aGlow; varying float vGlow; varying vec3 vLocal;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = aGlow; vLocal = position;');
    sh.fragmentShader = `uniform float uFade; uniform float uFlash; uniform vec3 uFlashColor; uniform float uDissolve; uniform vec3 uEdgeColor; uniform vec3 uTint; varying float vGlow; varying vec3 vLocal;
      float agH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float agN(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.-2.*f); float n = i.x + i.y*57. + i.z*113.;
        float a=fract(sin(n)*43758.5), b=fract(sin(n+1.)*43758.5), c=fract(sin(n+57.)*43758.5), d=fract(sin(n+58.)*43758.5);
        float e=fract(sin(n+113.)*43758.5), f2=fract(sin(n+114.)*43758.5), g=fract(sin(n+170.)*43758.5), h=fract(sin(n+171.)*43758.5);
        return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,f2,f.x),mix(g,h,f.x),f.y), f.z); }
      ` + sh.fragmentShader
      .replace('void main() {', `void main() {
        if (uFade > 0.0 && agH(floor(gl_FragCoord.xy)) < uFade) discard;
        float dn = agN(vLocal * 9.0);
        if (uDissolve > 0.0 && dn < uDissolve) discard;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vColor.rgb * 1.15, vGlow);
        // stepped rim light: a thin bright band along the silhouette, the way cel-shaded art separates a figure from the scene
        float agRim = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        gl_FragColor.rgb += smoothstep(0.7, 0.76, agRim) * 0.13 * vec3(1.0, 0.96, 0.88) * (1.0 - vGlow);
        gl_FragColor.rgb *= uTint;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFlashColor, uFlash);
        if (uDissolve > 0.0 && dn < uDissolve + 0.06) gl_FragColor.rgb = uEdgeColor;`);
  };
  m.customProgramCacheKey = () => 'ag-body';
  m.userData.u = u;
  return m;
}

export class ModelType {
  constructor(name, geometry, hull, bones, attachments, meta) { this.name = name; this.geometry = geometry; this.hull = hull; this.bones = bones; this.attachments = attachments; this.meta = meta; this.index = {}; bones.forEach((b, i) => (this.index[b.name] = i)); }
  dispose() { this.geometry.dispose(); if (this.hull) this.hull.dispose(); }
}

// One instance of a model in the scene
export class Model3D {
  constructor(type, o = {}) {
    this.type = type;
    this.root = new THREE.Group(); this.root.name = 'model:' + type.name;
    const bones = type.bones.map((b) => { const bone = new THREE.Bone(); bone.name = b.name; bone.position.set(...b.pos); return bone; });
    type.bones.forEach((b, i) => { if (b.parent) bones[type.index[b.parent]].add(bones[i]); });
    this.bones = bones; this.b = {}; type.bones.forEach((b, i) => { this.b[b.name] = bones[i]; bones[i].userData.rest = bones[i].position.clone(); });
    this.mat = makeBodyMaterial(); this.u = this.mat.userData.u;
    this.mesh = new THREE.SkinnedMesh(type.geometry, this.mat);
    this.mesh.add(bones[0]);
    const sk = new THREE.Skeleton(bones);
    this.mesh.bind(sk);
    this.mesh.castShadow = o.shadow !== false; this.mesh.receiveShadow = false; this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    if (type.hull) { this.outline = new THREE.SkinnedMesh(type.hull, skinnedOutlineMat()); this.outline.bind(sk); this.outline.frustumCulled = false; this.root.add(this.outline); }
    this.extras = [];
    for (const a of type.attachments) { const m = a.factory(); if (m) { this.b[a.bone].add(m); this.extras.push(m); } }
    this.scale = o.scale || 1; this.root.scale.setScalar(this.scale);
  }
  setScale(s) { this.scale = s; this.root.scale.setScalar(s); }
  flash(v, color) { this.u.uFlash.value = v; if (color) this.u.uFlashColor.value.set(color); }
  resetPose() { for (const b of this.bones) { b.rotation.set(0, 0, 0); b.position.copy(b.userData.rest); b.scale.set(1, 1, 1); } }
  worldOf(name, local, out = new THREE.Vector3()) { const b = this.b[name]; out.copy(local || _zero); this.root.updateMatrixWorld(); return b.localToWorld(out); }
  dispose() { this.mat.dispose(); for (const e of this.extras) { e.traverse((o) => { if (o.material) { if (o.material.map && o.userData.ownMap) o.material.map.dispose(); o.material.dispose(); } }); } }
}
const _zero = new THREE.Vector3();
