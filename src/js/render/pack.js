// One material for nearly everything a town is built of (v0.17.1). A street shows some sixty painted surfaces (plaster, planks,
// slates, windows, doors, signs …), and with a texture each they had to be drawn one after the other. Here the paintings lie on top
// of each other as the layers of one texture; every point says which layer it is painted with (and whether it glows), so all pieces
// of a place are drawn in one go. What is seen stays the same: the layers are the very same paintings, at the same scale.
//  - a painting that repeats and is smaller than a layer is laid side by side until the layer is full;
//  - a painting that is used once from edge to edge (a window, a door, a sign) is stretched over its layer.
import * as THREE from 'three';
import { gradientMap } from './toon.js';

const GLOWS = 48, glow = { value: Array.from({ length: GLOWS }, () => new THREE.Vector3()) }, glowAt = new Map([['0,0,0', 0]]); // the glows there are: colour x strength
let scratch = null;

class Pack {
  constructor(size) {
    this.size = size; this.layers = [null]; this.at = new Map(); this.mats = new Map(); this.sent = false; const pack = this; // (layer 0 is plain white, for what has a colour only)
    const t = this.tex = new THREE.DataArrayTexture(null, size, size, 1);
    t.image = { width: size, height: size, get depth() { return pack.layers.length; }, get data() { return pack.paint(); } }; // (painted only when the graphics card asks for it, and not kept)
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.onUpdate = () => { this.sent = true; }; t.needsUpdate = true;
  }
  clear() { this.layers.length = 1; this.at.clear(); this.renew(); }
  renew() { if (this.sent) { this.tex.dispose(); this.sent = false; } this.tex.needsUpdate = true; } // (its number of layers is settled when it is sent; a new one makes a new texture)
  layer(img, repeats) {
    let q = this.at.get(img); if (!q) this.at.set(img, (q = {})); const k = repeats ? 'r' : 'c'; if (q[k] !== undefined) return q[k];
    if (this.layers.length > 250) return -1; if (this.sent) this.renew();
    this.layers.push({ img, repeats }); return (q[k] = this.layers.length - 1);
  }
  paint() {
    const S = this.size, L = S * S * 4, out = new Uint8Array(L * this.layers.length); out.fill(255, 0, L);
    if (!scratch) scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); scratch.canvas.width = scratch.canvas.height = S; const g = scratch; g.imageSmoothingQuality = 'high';
    for (let i = 1; i < this.layers.length; i++) {
      const { img, repeats } = this.layers[i], w = repeats ? img.width : S, h = repeats ? img.height : S; g.setTransform(1, 0, 0, -1, 0, S); g.clearRect(0, 0, S, S); // (row 0 of a texture is its lower edge)
      for (let y = 0; y < S; y += h) for (let x = 0; x < S; x += w) g.drawImage(img, x, y, w, h);
      out.set(g.getImageData(0, 0, S, S).data, L * i);
    }
    return out;
  }
  // cut: with see-through corners; side as in three.js
  mat(cut, side) {
    const k = cut + ',' + side; if (this.mats.has(k)) return this.mats.get(k);
    const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradientMap(), vertexColors: true, alphaTest: cut, side }), tex = { value: this.tex }; m.userData.pack = this;
    m.onBeforeCompile = (s) => {
      s.uniforms.agPack = tex; s.uniforms.agGlow = glow;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aPack; uniform vec3 agGlow[${GLOWS}]; varying vec4 vPack; varying vec3 vGlow;`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvPack = vec4( uv, aPack.x, aPack.z ); vGlow = agGlow[ int( aPack.y + 0.5 ) ];');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2DArray agPack; varying vec4 vPack; varying vec3 vGlow;')
        .replace('#include <map_fragment>', `vec2 agUv = vPack.w > 0.5 ? clamp( vPack.xy, ${(0.5 / this.size).toFixed(6)}, ${(1 - 0.5 / this.size).toFixed(6)} ) : vPack.xy;\ndiffuseColor *= texture( agPack, vec3( agUv, vPack.z ) );`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow;');
    };
    m.customProgramCacheKey = () => 'ag-pack' + this.size; this.mats.set(k, m); return m;
  }
}
const packs = { 512: new Pack(512), 1024: new Pack(1024) }, own = THREE.Material.prototype.onBeforeCompile;

// a new floor starts with empty layers (the one before it is gone by then)
export function freshPacks() { for (const p of Object.values(packs)) p.clear(); glowAt.clear(); glowAt.set('0,0,0', 0); for (const v of glow.value) v.set(0, 0, 0); }

// how a toon material is drawn from the layers: { mat, layer, glow, once, ku, kv, ou, ov }, or null if it cannot be
export function packed(m, casts) {
  if (m.onBeforeCompile !== own || m.userData.live || m.transparent || !m.depthWrite || m.polygonOffset || (m.alphaTest && casts) || m.alphaMap || m.lightMap || m.emissiveMap || m.normalMap || m.bumpMap) return null;
  const e = m.emissive, s = m.emissiveIntensity, gk = e.getHex() && s ? [e.r * s, e.g * s, e.b * s].map((v) => v.toFixed(4)).join() : '0,0,0';
  let gi = glowAt.get(gk); if (gi === undefined) { if (glowAt.size >= GLOWS) return null; gi = glowAt.size; glowAt.set(gk, gi); glow.value[gi].set(e.r * s, e.g * s, e.b * s); }
  const t = m.map; if (!t) return { mat: packs[512].mat(0, m.side), layer: 0, glow: gi, once: 0, ku: 1, kv: 1, ou: 0, ov: 0 };
  const img = t.image; if (!img || !img.getContext || t.rotation || t.userData.live || t.colorSpace !== THREE.SRGBColorSpace || t.wrapS !== t.wrapT || t.channel || t.flipY !== true) return null;
  const { width: w, height: h } = img, once = t.wrapS === THREE.ClampToEdgeWrapping, S = Math.max(w, h) <= 512 ? 512 : 1024; if ((!once && t.wrapS !== THREE.RepeatWrapping) || Math.max(w, h) > 1024 || (!once && (S % w || S % h))) return null;
  const p = packs[S], layer = p.layer(img, !once); if (layer < 0) return null; const nu = once ? 1 : S / w, nv = once ? 1 : S / h;
  return { mat: p.mat(m.alphaTest, m.side), layer, glow: gi, once: once ? 1 : 0, ku: t.repeat.x / nu, kv: t.repeat.y / nv, ou: t.offset.x / nu, ov: t.offset.y / nv };
}
