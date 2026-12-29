// WebGL renderer, scene, lights, sky dome and per-theme atmosphere.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { anime } from './cel.js';
import { bodyDetail } from '../model/builder.js';
import { setTexSize } from '../model/avatar/atlas.js';
import { updateGraph, oneFrame } from './graph.js';

class CardClock {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.open = []; this.ms = null; this.sum = 0; this.n = 0; this.skip = 0; }
  begin() { if (!this.x || this.open.length > 3 || this.skip++ % 4) return null; const q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, q); return q; }
  end(q) {
    const gl = this.gl; gl.endQuery(this.x.TIME_ELAPSED_EXT); this.open.push(q); const bad = gl.getParameter(this.x.GPU_DISJOINT_EXT);
    while (this.open.length && gl.getQueryParameter(this.open[0], gl.QUERY_RESULT_AVAILABLE)) { const d = this.open.shift(); if (!bad) { this.sum += gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6; if (++this.n >= 8) { this.ms = this.sum / this.n; this.sum = this.n = 0; } } gl.deleteQuery(d); }
  }
}

export class Renderer {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    anime(this.renderer);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'gl';
    container.appendChild(this.canvas);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; // (graph.js does it)
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1400);
    this.quality = 'high';
    this.pixelRatioCap = 1.5;

    // lights
    this.hemi = new THREE.HemisphereLight(0xdfeeff, 0x8a7f6a, 1.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2dc, 1.9);
    this.sun.position.set(40, 80, 30);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.sunOffset = new THREE.Vector3(40, 80, 30);
    this.scene.add(this.sun); this.scene.add(this.sun.target);

    this.scene.fog = new THREE.Fog(0xcfe6f5, 60, 420);
    this.scene.background = new THREE.Color(0x9cc8ec);
    this.sky = this._makeSky();
    this.scene.add(this.sky);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  setQuality(q) {
    this.quality = q; bodyDetail.value = q === 'low' ? 0 : 1; setTexSize(q); // (the weave, grain and scratches of materials)
    this.pixelRatioCap = q === 'high' ? 1.5 : q === 'mid' ? 1.15 : 0.85;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.sun.castShadow = q !== 'low';
    this.sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
    this.resize();
  }
  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, 0.5, this.pixelRatioCap));
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.width = w; this.height = h;
  }
  _makeSky() {
    const geo = new THREE.SphereGeometry(1200, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x4f8fd8) }, horizon: { value: new THREE.Color(0xcfe8f7) }, bottom: { value: new THREE.Color(0xeaf3fa) },
        sunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3).normalize() }, sunColor: { value: new THREE.Color(0xfff6d8) }, time: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
        float h2(vec2 p){ p = fract(p * vec2(127.31, 311.77)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
        float puff(vec2 p){ return vn(p) * 0.56 + vn(p * 2.3 + 7.1) * 0.28 + vn(p * 5.1 + 3.7) * 0.16; }
        void main(){ vec3 d = normalize(vDir); float y = d.y;
          // a deep, clear blue that thins out in two steps towards a bright horizon
          vec3 c = y > 0.0 ? mix(mix(horizon, top, smoothstep(0.0, 0.34, y) * 0.74), top * 0.92, smoothstep(0.2, 0.9, y)) : mix(horizon, bottom, smoothstep(0.0, -0.35, y));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          if (y > 0.015) { // streaks of high cloud, painted in two tones
            vec2 q = d.xz / (y + 0.16); float n = puff(q * vec2(0.9, 1.7) + 4.0), k = smoothstep(0.54, 0.7, n) * smoothstep(0.015, 0.16, y); float lit = smoothstep(0.02, 0.14, n - puff(q * vec2(0.9, 1.7) + 4.0 + normalize(sunDir.xz) * 0.16) + 0.06);
            c = mix(c, mix(mix(horizon, top, 0.28), vec3(1.0), 0.4 + 0.6 * lit), k * 0.82);
          }
          c += sunColor * (smoothstep(0.9988, 0.9992, s) * 0.9 + pow(s, 90.0) * 0.3 + pow(s, 9.0) * 0.12);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; m.renderOrder = 100; // (after everything solid: only what is left open is painted, v0.17.1)
    return m;
  }
  applyTheme(t) {
    const u = this.sky.material.uniforms;
    u.top.value.set(t.skyTop); u.horizon.value.set(t.skyHorizon); u.bottom.value.set(t.skyBottom);
    u.sunColor.value.set(t.sunColor || 0xfff6d8);
    this.scene.fog.color.set(t.fog); this.scene.fog.near = t.fogNear; this.scene.fog.far = t.fogFar;
    this.scene.background.set(t.skyHorizon);
    this.hemi.color.set(t.hemiSky); this.hemi.groundColor.set(t.hemiGround); this.hemi.intensity = t.hemiInt;
    this.sun.color.set(t.sunLight); this.sun.intensity = t.sunInt;
    this.sunOffset.set(...(t.sunPos || [40, 80, 30]));
    u.sunDir.value.copy(this.sunOffset).normalize();
  }
  followShadow(target) {
    this.sun.position.copy(target).add(this.sunOffset);
    this.sun.target.position.copy(target);
    this.sky.position.copy(this.camera.position);
  }
  render() {
    // Every picture counts as a new one from its very start (v0.17.1.1). three.js takes over changed bones, trees and colours once per
    // counted picture and counts on only just before the shadows: left to itself, whatever was in the last shadows is drawn as it was then.
    // (v0.17.1.0 drew the shadows with every other picture only: above 72 pictures a second bodies lagged behind their faces, and trees that
    // came near in a picture without shadows stayed black, their colours never having been sent.)
    this.renderer.info.render.frame++;
    updateGraph(this.scene); const q = this.clock && this.clock.begin(); oneFrame(() => this.renderer.render(this.scene, this.camera)); if (q) this.clock.end(q);
  }
  // how long the graphics card takes for a picture (developer mode's display, v0.17.1); null where the browser does not tell
  timeCard(on) { if (!on) { this.clock = null; return null; } if (!this.clock) this.clock = new CardClock(this.renderer.getContext()); return this.clock.ms; }
  cardName() { if (this._card === undefined) { const gl = this.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), n = String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || ''), m = /^ANGLE \([^,]*, *([^,]*?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*| OpenGL.*)?(?:,.*)?\)$/i.exec(n); this._card = (m ? m[1] : n).trim() || '不明'; } return this._card; }
}
