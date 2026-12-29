// Rigid-part 3D models. Every body part is an independent piece bound 100% to its own joint (bone),
// all merged into ONE SkinnedMesh (+1 outline hull) per character => cheap to draw, each part rotates freely.
// v0.7: every part also names what it is made of (o.m, see MAT): the body shader draws the weave of cloth, the grain of leather,
// the reflections of metal, strands of hair and so on. Small parts are marked o.fine and are only drawn up close (setDetail).
import * as THREE from 'three';
import { gradientMap } from '../render/toon.js';
import { fromGeometry, skin, simplify, join } from './mesh.js';

// what a part is made of (o.m of ModelBuilder.add); the numbers are used by the body shader below
export const MAT = { plain: 0, skin: 1, cloth: 2, leather: 3, metal: 4, hair: 5, fur: 6, scale: 7, rock: 8, wood: 9, bone: 10, slime: 11, feather: 12, membrane: 13, crystal: 14 };
const _c = new THREE.Color();
export class ModelBuilder {
  constructor(name, m = 'plain') { this.name = name; this.m = m; this.bones = []; this.byName = {}; this.parts = []; this.attachments = []; } // m: the material of parts that do not name one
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
    const [bx, by, bz] = b.world, g = fromGeometry(geo, bx, by, bz, o.flat); let tip = null; if (o.tip) { _c.set(o.tip); tip = [_c.r, _c.g, _c.b]; } _c.set(color); // (o.tip: the colour the part runs out to, see clump)
    if (o.nrm) for (let i = 0; i < g.P.length; i += 3) { const n = o.nrm(g.P[i] - bx, g.P[i + 1] - by, g.P[i + 2] - bz), l = Math.hypot(...n) || 1; g.N[i] = n[0] / l; g.N[i + 1] = n[1] / l; g.N[i + 2] = n[2] / l; } // light falls on a simpler shape than the one that is drawn (faces)
    this.parts.push({ g, tip, rgb: [_c.r, _c.g, _c.b], mat: MAT[o.m || this.m] || 0, outline: o.hullOnly || (o.outline !== false && !o.glow && !(o.fine && !o.ot)), bone: b.idx, ot: o.ot || 1, fine: !!o.fine, hullOnly: !!o.hullOnly, glow: o.glow ? +o.glow : 0, noAo: !!o.noAo, lods: o.lods && o.lods.map((q) => fromGeometry(q, bx, by, bz)), otf: o.otf && ((x, y, z) => o.otf(x - bx, y - by, z - bz)), bend: o.bend && o.bend.map(([n, y0, y1]) => [this.byName[n].idx, b.world[1] + y0, b.world[1] + y1]), weigh: (o.weigh || (!o.bend && this.soft && this.soft[boneName])) && ((x, y, z) => { const [p, q, t] = (o.weigh || this.soft[boneName])(x - bx, y - by, z - bz); return [this.byName[p].idx, this.byName[q].idx, t]; }) }); // (bend: heights in the frame of boneName; this.soft: how parts of a bone share their points with its neighbour)
    return this;
  }
  // only the outline of a shape (blades: one closed outline around several open facets)
  hull(boneName, geo, ot = 1, o = {}) { return this.add(boneName, geo, '#000000', { ...o, hullOnly: true, ot }); }
  // contact shading baked into the vertex colours: a point next to another part (its own bone, or the bones joined to it) that
  // faces that part is darker. The parts are taken as their bounding ellipsoids: rough, but smooth, and free at run time.
  _shade() {
    const bones = this.bones, near = (a, b) => a === b || bones[a].parent === bones[b].name || bones[b].parent === bones[a].name;
    const occ = [];
    for (const p of this.parts) {
      if (p.hullOnly || p.glow) continue; const P = p.g.P; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      p.c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; p.h = [Math.max(1e-6, (x1 - x0) / 2), Math.max(1e-6, (y1 - y0) / 2), Math.max(1e-6, (z1 - z0) / 2)]; p.r = Math.cbrt(Math.max(1e-9, p.h[0] * p.h[1] * p.h[2])); if (p.r > 0.02) occ.push(p);
    }
    for (const p of this.parts) {
      if (!p.c || p.noAo) continue; const own = p.g.K; // (shade a shape brings along itself, see clump)
      // only the parts whose reach (1.7 times their ellipsoid) touches this one
      const list = occ.filter((q) => q !== p && q.r > p.r * 0.35 && near(q.bone, p.bone) && [0, 1, 2].every((k) => Math.abs(q.c[k] - p.c[k]) < q.h[k] * 1.7 + p.h[k])); if (!list.length) continue;
      const { P, N } = p.g, n = P.length / 3, K = p.g.K = new Float32Array(n), L = new Float32Array(list.length * 6); list.forEach((q, a) => L.set([q.c[0], q.c[1], q.c[2], 1 / q.h[0], 1 / q.h[1], 1 / q.h[2]], a * 6));
      for (let v = 0; v < n; v++) {
        const i = v * 3, px = P[i], py = P[i + 1], pz = P[i + 2]; let k = 0;
        for (let a = 0; a < L.length; a += 6) {
          const dx = L[a] - px, dy = L[a + 1] - py, dz = L[a + 2] - pz, ex = dx * L[a + 3], ey = dy * L[a + 4], ez = dz * L[a + 5], e2 = ex * ex + ey * ey + ez * ez; if (e2 > 2.89) continue;
          const f = (N[i] * dx + N[i + 1] * dy + N[i + 2] * dz) / (Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6); if (f < -0.15) continue;
          const w = Math.min(1, (1.7 - Math.max(1, Math.sqrt(e2))) / 0.7) * Math.min(1, (f + 0.15) * 1.3); if (w > k) k = w;
        }
        K[v] = own ? Math.max(k, own[v]) : k;
      }
    }
  }
  attach(boneName, factory) { this.attachments.push({ bone: boneName, factory }); }
  build(meta = {}) {
    this._shade();
    const solid = this.parts.filter((p) => !p.hullOnly), geometry = join(solid.map((p) => [p.g, p])); geometry.computeBoundingSphere();
    const big = Math.min(3.4, Math.max(1, geometry.boundingSphere.radius / 1.25)); // (a dragon is seen from further away than a wolf: coarser steps)
    // outline hull: smooth normals per part (no welding across parts)
    const hulls = this.parts.filter((p) => p.outline).map((p) => [skin(p.g), p]), hull = join(hulls, true);
    // what is drawn further away: without the fine parts, the others with nearby points joined; and once more, coarser, for the distance
    const far = solid.filter((p) => !p.fine).map((p) => [p.lods ? p.lods[0] : simplify(p.g, false, big), p]).filter((l) => l[0]), farH = hulls.filter(([, p]) => !p.fine).map(([g, p]) => [p.lods ? skin(p.lods[0]) : simplify(g, true, big), p]).filter((l) => l[0]);
    meta.farGeometry = join(far) || geometry; meta.farHull = hull && (join(farH, true) || hull);
    meta.lowGeometry = join(far.map(([g, p]) => [p.lods ? p.lods[1] : simplify(g, false, big, true), p])) || meta.farGeometry; meta.lowHull = hull && (join(farH.map(([g, p]) => [p.lods ? skin(p.lods[1]) : simplify(g, true, big, true), p]), true) || meta.farHull);
    meta.lowGeometry.boundingSphere = geometry.boundingSphere;
    meta.farGeometry.boundingSphere = geometry.boundingSphere; this.parts.length = 0; meta.map = this.map || null; meta.mapScale = this.mapScale || 0; // (map: the painted picture of the figure, see avatar/atlas.js)
    return new ModelType(this.name, geometry, hull, this.bones.map((b) => ({ name: b.name, parent: b.parent, pos: b.pos, world: b.world })), this.attachments, meta);
  }
}


// --------------------------------------------------------------- shared materials
let outlineMaterial = null;
export function skinnedOutlineMat() {
  if (outlineMaterial) return outlineMaterial;
  outlineMaterial = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(0x231a24) }, thickness: { value: 0.0082 } }]),
    vertexShader: /* glsl */`
      uniform float thickness; attribute float aThick; attribute vec3 aInk; varying vec3 vInk;
      #include <common>
      #include <skinning_pars_vertex>
      #include <fog_pars_vertex>
      void main() {
        vec3 objectNormal = normal; vInk = aInk;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vec3 transformed = position;
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
        float d = -(viewMatrix * wp).z;
        wp.xyz += wn * thickness * aThick * clamp(d * 0.11, min(0.8, 0.1 + d * 0.21), 3.0); // thinner in close-ups
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vInk;
      #include <common>
      #include <fog_pars_fragment>
      void main() { gl_FragColor = vec4(vInk, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.BackSide, fog: true,
  });
  return outlineMaterial;
}

// surface detail shared by every model: 1 = on, 0 = off (graphics quality "low")
export const bodyDetail = { value: 1 };
const BODY_NOISE = /* glsl */`
      float agH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float agN(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.-2.*f); float n = i.x + i.y*57. + i.z*113.;
        float a=fract(sin(n)*43758.5), b=fract(sin(n+1.)*43758.5), c=fract(sin(n+57.)*43758.5), d=fract(sin(n+58.)*43758.5);
        float e=fract(sin(n+113.)*43758.5), f2=fract(sin(n+114.)*43758.5), g=fract(sin(n+170.)*43758.5), h=fract(sin(n+171.)*43758.5);
        return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,f2,f.x),mix(g,h,f.x),f.y), f.z); }`;
// the surface of each material (MAT) at the rest-pose point p (metres), n = rest-pose normal, w = metres per pixel. Every pattern
// fades out before it gets finer than a pixel, so nothing shimmers in the distance.
const BODY_SURFACE = /* glsl */`
      float agSee(float size, float w){ return 1.0 - smoothstep(0.22, 0.6, w / size); }
      vec2 agUv(vec3 p, vec3 n){ vec3 a = abs(n); return a.y > 0.75 ? p.xz : a.x > a.z ? p.zy : p.xy; }
      // overlapping rows (scales, feathers): x = shade across the plate, y = its dark lower edge
      vec2 agRows(vec2 u){ float r = floor(u.y); u.x += 0.5 * mod(r, 2.0); vec2 f = vec2(fract(u.x) - 0.5, fract(u.y)); float d = length(vec2(f.x, max(0.0, f.y - 0.42) * 1.15)); float e = f.y > 0.42 ? smoothstep(0.38, 0.5, d) : 0.35 * smoothstep(0.42, 0.5, abs(f.x)); return vec2(f.y, e); }
      // v0.8: broad, soft brush work instead of threads and scratches: a few large shapes per surface, the rest left clean
      float agSurface(int m, vec3 p, vec3 n, float w){
        if (m == 2) { // cloth: long soft folds
          float f = agN(vec3(p.x * 13.0, p.y * 4.2 + p.x * 4.0, p.z * 13.0)); return 1.0 - 0.1 * smoothstep(0.54, 0.66, f) + 0.05 * smoothstep(0.36, 0.24, f);
        }
        if (m == 3) { float a = agN(p * vec3(20.0, 12.0, 20.0)); return 1.0 - 0.1 * smoothstep(0.52, 0.66, a) + 0.07 * smoothstep(0.34, 0.2, a); } // leather: worn patches
        if (m == 4) { float a = agN(p * vec3(14.0, 5.0, 14.0)); return 1.0 - 0.05 * smoothstep(0.54, 0.7, a); } // metal: nearly clean, the reflections do the work
        if (m == 5) { // hair: broad locks
          float a = agN(vec3(p.x * 46.0, p.y * 4.0, p.z * 46.0)), c = agN(vec3(p.x * 120.0, p.y * 5.0, p.z * 120.0));
          return 1.0 - 0.08 * smoothstep(0.5, 0.66, a) + 0.05 * smoothstep(0.36, 0.22, a) - 0.05 * agSee(0.012, w) * smoothstep(0.58, 0.7, c);
        }
        if (m == 6) { // fur: large tufts lying back along the body
          vec3 q = vec3(p.x * 22.0, p.y * 14.0 + p.z * 7.0, p.z * 9.0); float a = agN(q); return 1.0 - 0.08 * smoothstep(0.52, 0.62, a) + 0.06 * smoothstep(0.36, 0.26, a);
        }
        if (m == 7) { // scales
          vec2 r = agRows(agUv(p, n) * vec2(15.0, 17.0)); float a = agN(p * 7.0);
          return 1.0 + (0.12 * r.x - 0.05 - 0.17 * r.y) * agSee(0.06, w) - 0.07 * smoothstep(0.52, 0.66, a);
        }
        if (m == 8) { // rock: broad chiselled planes
          float a = agN(p * vec3(6.0, 8.0, 6.0)), b = agN(p * 15.0 + 5.0); return 1.0 - 0.15 * smoothstep(0.52, 0.58, a) + 0.1 * smoothstep(0.36, 0.3, a) - 0.07 * smoothstep(0.62, 0.68, b);
        }
        if (m == 9) { float a = agN(vec3(p.x * 60.0, p.y * 4.0, p.z * 60.0)); return 1.0 - 0.12 * smoothstep(0.54, 0.68, a) + 0.07 * smoothstep(0.36, 0.24, a); } // wood: a few long streaks
        if (m == 10) { float a = agN(vec3(p.x * 34.0, p.y * 12.0, p.z * 34.0)); return 1.0 - 0.08 * smoothstep(0.56, 0.7, a); } // bone, horn
        if (m == 12) { vec2 u = agUv(p, n) * vec2(15.0, 11.0), r = agRows(u); return 1.0 + (0.13 * r.x - 0.05 - 0.15 * r.y) * agSee(0.07, w); } // feathers
        if (m == 13) { float a = agN(p * vec3(11.0)); return 1.0 - 0.13 * (1.0 - smoothstep(0.02, 0.07, abs(a - 0.5))) - 0.06 * smoothstep(0.55, 0.7, agN(p * 4.0)); } // wing membrane: veins
        return 1.0;
      }`;
function makeBodyMaterial(map) {
  const u = { uFade: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uDissolve: { value: 0 }, uEdgeColor: { value: new THREE.Color(0.75, 0.95, 1.0) }, uTint: { value: new THREE.Color(1, 1, 1) }, uDetail: bodyDetail };
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap(), map: map || null });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float aGlow; attribute float aMat; varying float vGlow; varying vec3 vLocal; varying vec3 vRestN; flat varying float vMat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = aGlow; vLocal = position; vRestN = normal; vMat = aMat;');
    sh.fragmentShader = `uniform float uFade; uniform float uFlash; uniform vec3 uFlashColor; uniform float uDissolve; uniform vec3 uEdgeColor; uniform vec3 uTint; uniform float uDetail; varying float vGlow; varying vec3 vLocal; varying vec3 vRestN; flat varying float vMat;
      ${BODY_NOISE}
      ${BODY_SURFACE}
      ` + sh.fragmentShader
      .replace('void main() {', `void main() {
        if (uFade > 0.0 && agH(floor(gl_FragCoord.xy)) < uFade) discard;
        float dn = uDissolve > 0.0 ? agN(vLocal * 9.0) : 1.0;
        if (uDissolve > 0.0 && dn < uDissolve) discard;
        int agM = int(vMat + 0.5); bool agP = agM > 31; if (agP) agM -= 32; float agW = length(fwidth(vLocal));
        // figures are cut in two clean tones; skin turns to a warm rose in the shade, everything else to a cool one
        agBand = vec2(-0.03, 0.09); agShade = vec3(0.60, 0.60, 0.79); agTurn = vec3(1.08, 0.94, 0.88);
        if (agM == 1) { agBand = vec2(-0.07, 0.15); agShade = vec3(1.0, 0.82, 0.81); agTurn = vec3(1.03, 0.94, 0.92); } else if (agM == 5) agShade = vec3(0.62, 0.58, 0.78); else if (agM == 11 || agM == 14) { agBand = vec2(-0.3, 0.5); agShade = vec3(0.5, 0.56, 0.72); }`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 agT = texture2D(map, vMapUv); if (agP) diffuseColor.rgb *= agT.rgb;
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (!agP) if (agM == 2 || agM == 3 || agM == 5) diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.88)); // (no cloth, leather or hair is black)
        if (agM == 1) diffuseColor.rgb *= vec3(1.1, 1.15, 1.32); // (the warm sun must not turn skin tan)
        if (uDetail > 0.0 && agM > 0 && !agP) { float k = agSurface(agM, vLocal, normalize(vRestN), agW); diffuseColor.rgb *= k > 1.0 ? vec3(k, k, 1.0 + (k - 1.0) * 0.6) : vec3(k * 0.97 + 0.03 * k * k, k * k * 0.35 + k * 0.65, k * 0.8 + 0.2); }`)
      .replace('#include <opaque_fragment>', `
        vec3 agVn = normalize(normal), agV = normalize(vViewPosition);
        if (uDetail > 0.0 && vGlow < 0.05) {
          float up = agVn.y * 0.8 + agVn.x * 0.25;
          #if NUM_DIR_LIGHTS > 0
          float agSp = max(0.0, dot(agVn, normalize(directionalLights[0].direction + agV)));
          #else
          float agSp = 0.0;
          #endif
          if (agM == 4) { // metal: a dark horizon, a bright sky and a hard glint
            outgoingLight *= 0.8 + 0.2 * smoothstep(-0.2, -0.08, up) + 0.16 * smoothstep(0.3, 0.36, up) - 0.14 * (smoothstep(0.02, 0.05, up) - smoothstep(0.13, 0.17, up));
            outgoingLight += (vec3(0.16) + diffuseColor.rgb * 0.34) * (smoothstep(0.935, 0.95, agSp) + 0.4 * (smoothstep(0.85, 0.865, agSp) - smoothstep(0.89, 0.905, agSp)));
          } else if (agM == 5) { // hair: the ring of light
            float st = agN(vec3(vLocal.x * 62.0, 1.0, vLocal.z * 62.0)), y = agVn.y - 0.56 - (st - 0.5) * 0.2; float ring = smoothstep(-0.075, -0.045, y) * (1.0 - smoothstep(0.03, 0.12, y)) + 0.3 * (1.0 - smoothstep(0.006, 0.03, abs(y + 0.13)));
            outgoingLight += (diffuseColor.rgb * 0.46 + vec3(0.045, 0.04, 0.055)) * ring;
          } else if (agM == 3 || agM == 10) outgoingLight += (diffuseColor.rgb * 0.22 + vec3(0.03)) * smoothstep(0.9, 0.93, agSp); // worn leather, horn
          else if (agM == 7) outgoingLight += (diffuseColor.rgb * 0.2 + vec3(0.04)) * smoothstep(0.86, 0.9, agSp); // scales
          else if (agM == 11) { // slime: light gathers low inside the jelly, bubbles, and a wet highlight
            float fr = 1.0 - max(0.0, dot(agVn, agV)); vec3 q = vLocal * 11.0; vec3 c = floor(q) + 0.5; float hh = agH(c.xy + c.z * 7.0); float bub = hh > 0.72 ? length(q - c - (hh - 0.86) * 1.5) : 9.0; float br = 0.1 + 0.16 * fract(hh * 37.0);
            outgoingLight *= 0.86 + 0.3 * smoothstep(0.75, 0.1, fr) * smoothstep(0.55, 0.05, vLocal.y) + 0.1 * smoothstep(0.55, 0.8, fr);
            outgoingLight += diffuseColor.rgb * (0.3 * (smoothstep(br, br - 0.03, bub) - 0.75 * smoothstep(br - 0.04, br - 0.07, bub)));
            outgoingLight += vec3(0.34) * smoothstep(0.982, 0.987, agSp);
          } else if (agM == 14) { // crystal: planes of light
            float b = fract(dot(agVn, vec3(1.7, 2.3, 0.9)) * 1.3 + vLocal.y * 2.0); outgoingLight += diffuseColor.rgb * (0.3 * smoothstep(0.62, 0.66, b) - 0.14 * smoothstep(0.28, 0.24, b)); outgoingLight += vec3(0.3) * smoothstep(0.94, 0.95, agSp);
          }
        }
        #include <opaque_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vColor.rgb * 1.15, vGlow);
        // stepped rim light: a thin bright band along the silhouette, the way cel-shaded art separates a figure from the scene
        float agRim = 1.0 - clamp(dot(agVn, agV), 0.0, 1.0);
        float agRk = 0.45 + 0.55 * smoothstep(-0.35, 0.55, agVn.y + 0.35 * abs(agVn.x)); // (it comes from the sky: strongest on shoulders and hair, faint low down; on skin it fades in softly)
        gl_FragColor.rgb += (agM == 1 ? 0.9 * smoothstep(0.58, 1.0, agRim) : smoothstep(0.66, 0.78, agRim)) * agRk * (diffuseColor.rgb * 0.46 + vec3(0.05, 0.05, 0.06)) * (1.0 - vGlow);
        gl_FragColor.rgb *= uTint;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFlashColor, uFlash);
        if (uDissolve > 0.0 && dn < uDissolve + 0.06) gl_FragColor.rgb = uEdgeColor;`);
  };
  m.customProgramCacheKey = () => 'ag-body8';
  m.userData.u = u;
  return m;
}

export class ModelType {
  constructor(name, geometry, hull, bones, attachments, meta) { this.name = name; this.geometry = geometry; this.hull = hull; this.bones = bones; this.attachments = attachments; this.meta = meta; this.index = {}; bones.forEach((b, i) => (this.index[b.name] = i)); }
  dispose() { for (const g of [this.geometry, this.hull, this.meta.farGeometry, this.meta.farHull, this.meta.lowGeometry, this.meta.lowHull, this.meta.map]) if (g) g.dispose(); }
}

// the room a figure may take up in any of its motions: a good deal more than it does standing still
function roomOf(type) { if (!type.room) { const g = type.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere; type.room = new THREE.Sphere(s.center.clone(), s.radius * 1.7 + 0.8); } return type.room; }
// One instance of a model in the scene
export class Model3D {
  constructor(type, o = {}) {
    this.type = type; type.users = (type.users || 0) + 1; // (how many figures use it now, see cast.js: trim)
    this.root = new THREE.Group(); this.root.name = 'model:' + type.name;
    const bones = type.bones.map((b) => { const bone = new THREE.Bone(); bone.name = b.name; bone.position.set(...b.pos); return bone; });
    type.bones.forEach((b, i) => { if (b.parent) bones[type.index[b.parent]].add(bones[i]); });
    this.bones = bones; this.b = {}; type.bones.forEach((b, i) => { this.b[b.name] = bones[i]; bones[i].userData.rest = bones[i].position.clone(); });
    this.mat = makeBodyMaterial(type.meta.map); this.u = this.mat.userData.u;
    this.mesh = new THREE.SkinnedMesh(type.geometry, this.mat);
    this.mesh.add(bones[0]);
    const sk = new THREE.Skeleton(bones);
    this.mesh.bind(sk);
    this.mesh.castShadow = o.shadow !== false; this.mesh.receiveShadow = false; this.mesh.boundingSphere = roomOf(type); // (out of sight it is not drawn, v0.17.1)
    this.root.add(this.mesh);
    if (type.hull) { this.outline = new THREE.SkinnedMesh(type.hull, skinnedOutlineMat()); this.outline.bind(sk); this.outline.boundingSphere = roomOf(type); this.root.add(this.outline); }
    this.extras = [];
    for (const a of type.attachments) { const m = a.factory(); if (m) { this.b[a.bone].add(m); this.extras.push(m); } }
    for (const b of bones) if (b.name.startsWith('fist')) b.scale.setScalar(1e-4); // (shown by the animator only; after the skeleton is bound at full size)
    this.scale = o.scale || 1; this.root.scale.setScalar(this.scale); this.detail = 2;
  }
  setScale(s) { this.scale = s; this.root.scale.setScalar(s); }
  // 2 = every part, 1 = without the small ones (stitches, rivets, laces ...), 0 = the light model for the distance
  setDetail(l) { if (this.detail === l) return; this.detail = l; const t = this.type, m = t.meta; this.mesh.geometry = l > 1 ? t.geometry : l ? m.farGeometry : m.lowGeometry; if (this.outline) this.outline.geometry = l > 1 ? t.hull : l ? m.farHull : m.lowHull; }
  flash(v, color) { if (!v && !this.u.uFlash.value) return; this.u.uFlash.value = v; if (color && color !== this.lit) { this.lit = color; this.u.uFlashColor.value.set(color); } }
  resetPose() { for (const b of this.bones) { b.rotation.set(0, 0, 0); b.position.copy(b.userData.rest); b.scale.setScalar(b.name.startsWith('fist') ? 1e-4 : 1); } } // (fists: shown by the animator only)
  worldOf(name, local, out = new THREE.Vector3()) { const b = this.b[name]; out.copy(local || _zero); this.root.updateMatrixWorld(); return b.localToWorld(out); }
  dispose() { if (!this.gone) { this.gone = true; this.type.users--; } this.mat.dispose(); for (const e of this.extras) { e.traverse((o) => { if (o.material) { if (o.material.map && o.userData.ownMap) o.material.map.dispose(); o.material.dispose(); } }); } }
}
const _zero = new THREE.Vector3();
