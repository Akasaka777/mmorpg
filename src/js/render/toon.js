// Toon (cel) materials and inverted-hull outlines shared by all 3D environment meshes.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let gradient = null;
export function gradientMap() {
  if (gradient) return gradient;
  // three soft bands -> restrained shading
  const data = new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter; gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const matCache = new Map();
export function toonMat(opts = {}) {
  const key = JSON.stringify({ c: opts.color, m: opts.map && opts.map.uuid, v: !!opts.vertexColors, e: opts.emissive, t: opts.transparent, s: opts.side });
  if (!opts.noCache && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({
    color: opts.color !== undefined ? opts.color : 0xffffff,
    map: opts.map || null,
    gradientMap: gradientMap(),
    vertexColors: !!opts.vertexColors,
    emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
    emissiveIntensity: opts.emissiveIntensity || 1,
    transparent: !!opts.transparent,
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side || THREE.FrontSide,
    alphaTest: opts.alphaTest || 0,
  });
  if (!opts.noCache) matCache.set(key, m);
  return m;
}

// Inverted-hull outline material. Thickness grows mildly with distance so far objects keep a readable contour.
const outlineCache = new Map();
export function outlineMat(color = 0x2a1f2b, thickness = 0.035) {
  const key = color + '_' + thickness;
  if (outlineCache.has(key)) return outlineCache.get(key);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(color) }, thickness: { value: thickness } }]),
    vertexShader: /* glsl */`
      uniform float thickness;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vec4 wp = m * vec4(position, 1.0);
        vec3 wn = normalize(mat3(m) * normal);
        vec4 vp0 = viewMatrix * wp;
        float d = -vp0.z;
        float t = thickness * clamp(d * 0.045, 1.0, 3.2);
        wp.xyz += wn * t;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 color;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.BackSide,
    fog: true,
  });
  outlineCache.set(key, m);
  return m;
}

const hullCache = new WeakMap();
export function hullGeometry(geo) {
  if (hullCache.has(geo)) return hullCache.get(geo);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.getAttribute('position').clone());
  if (geo.index) g.setIndex(geo.index.clone());
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  hullCache.set(geo, merged);
  return merged;
}

// attach an outline hull as a child (works for Mesh and InstancedMesh)
export function addOutline(mesh, thickness = 0.035, color = 0x2a1f2b) {
  const hg = hullGeometry(mesh.geometry);
  let o;
  if (mesh.isInstancedMesh) {
    o = new THREE.InstancedMesh(hg, outlineMat(color, thickness), mesh.count);
    o.instanceMatrix = mesh.instanceMatrix;
    o.count = mesh.count;
    o.frustumCulled = false;
    mesh.frustumCulled = false;
    o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
    mesh.userData.outline = o;
    return o; // caller adds to the same parent
  }
  o = new THREE.Mesh(hg, outlineMat(color, thickness));
  o.castShadow = false; o.receiveShadow = false;
  o.raycast = () => {};
  mesh.add(o);
  mesh.userData.outline = o;
  return o;
}
