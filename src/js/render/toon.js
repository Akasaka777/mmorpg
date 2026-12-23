// Toon (cel) materials and inverted-hull outlines shared by all 3D environment meshes.
import * as THREE from 'three';
import { inkOf, meanOf } from './cel.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let gradient = null;
export function gradientMap() {
  if (gradient) return gradient;
  // (the tones themselves are worked out in cel.js; the map only switches the toon branch on)
  const N = 4, data = new Uint8Array(N * 4).fill(255);
  gradient = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.LinearFilter; gradient.magFilter = THREE.LinearFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const matCache = new Map(), NIGHT = new THREE.Color(0x635c80);
export function toonMat(opts = {}) {
  const key = JSON.stringify({ c: opts.color, m: opts.map && opts.map.uuid, v: !!opts.vertexColors, e: opts.emissive, t: opts.transparent, s: opts.side });
  if (!opts.noCache && matCache.has(key)) return matCache.get(key);
  const c = new THREE.Color(opts.color !== undefined ? opts.color : 0xffffff), l = 0.3 * c.r + 0.6 * c.g + 0.1 * c.b; if (!opts.map && l < 0.05) c.lerp(NIGHT, 0.5 * (1 - l / 0.05)); // iron and dark openings are a deep slate, never black
  const m = new THREE.MeshToonMaterial({
    color: c,
    map: opts.map || null,
    gradientMap: gradientMap(),
    vertexColors: !!opts.vertexColors,
    emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
    emissiveIntensity: opts.emissiveIntensity || 1,
    transparent: !!opts.transparent,
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side || THREE.FrontSide,
    alphaTest: opts.alphaTest ?? (opts.map && opts.map.userData.cut ? 0.5 : 0), // (doors, windows and banners are painted with see-through corners)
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
        float t = thickness * 0.5 * clamp(d * 0.04, 1.0, 2.2);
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

// the ink for a material: a deep shade of its own colour (tint: what instances are multiplied with)
export function inkFor(m, tint) { m = Array.isArray(m) ? m[0] : m; const c = tint ? new THREE.Color(tint) : m.color || { r: 1, g: 1, b: 1 }, t = meanOf(m.map), i = inkOf(c.r * t[0], c.g * t[1], c.b * t[2]); return new THREE.Color(...i).getHex(); }
// attach an outline hull as a child (works for Mesh and InstancedMesh)
export function addOutline(mesh, thickness = 0.035, color = inkFor(mesh.material)) {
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
