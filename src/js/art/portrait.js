// Dialogue portraits and the character-creation preview, rendered from the real 3D models
// with a small offscreen renderer (same toon materials & outlines as in-game).
import * as THREE from 'three';
import { anime } from '../render/cel.js';
import { Model3D } from '../model/builder.js';
import { makeAnimator3D } from '../model/anim3d.js';
let R = null, scene, cam;
function setup() {
  if (R) return;
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.outputColorSpace = THREE.SRGBColorSpace; R.setPixelRatio(1); anime(R);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeef4ff, 0x9a8a7a, 1.4));
  const d = new THREE.DirectionalLight(0xfff4e0, 2.0); d.position.set(-1.5, 2.5, 3); scene.add(d);
  cam = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
}
const cache = new Map();
export function renderPortrait(type, key, size = 256, o = {}) {
  const k = key + ':' + size + (o.full ? 'f' : '');
  if (cache.has(k)) return cache.get(k);
  setup();
  const m = new Model3D(type, { shadow: false }); const an = makeAnimator3D(m);
  for (let i = 0; i < 6; i++) an.update(1 / 30, { speed: 0 });
  m.root.rotation.y = o.yaw ?? 0.35; scene.add(m.root);
  const meta = type.meta; const H = meta.height || 1.6;
  if (o.full) { cam.aspect = o.aspect || 0.75; cam.position.set(0, H * 0.55, H * 3.3); cam.lookAt(0, H * 0.5, 0); R.setSize(Math.round(size * cam.aspect), size); }
  else if (meta.rig === 'biped') { cam.aspect = 1; const hy = meta.headY || H - 0.2, k = (meta.headR || 0.14) / 0.14; cam.position.set(0, hy + 0.02 * k, 1.6 * k); cam.lookAt(0, hy - 0.045 * k, 0); R.setSize(size, size); }
  else { cam.aspect = 1; cam.position.set(0, H * 0.7, H * 2.6 + 1); cam.lookAt(0, H * 0.5, 0); R.setSize(size, size); }
  cam.updateProjectionMatrix();
  R.setClearColor(0x000000, 0); R.render(scene, cam);
  const url = R.domElement.toDataURL('image/png');
  scene.remove(m.root); m.dispose();
  cache.set(k, url); return url;
}
