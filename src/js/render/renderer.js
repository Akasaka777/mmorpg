// WebGL renderer, scene, lights, sky dome and per-theme atmosphere.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { bodyDetail } from '../model/builder.js';

export class Renderer {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'gl';
    container.appendChild(this.canvas);
    this.scene = new THREE.Scene();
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
    this.quality = q; bodyDetail.value = q === 'low' ? 0 : 1; // (the weave, grain and scratches of materials)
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
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
        void main(){ float y = vDir.y; vec3 c = y > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.75, y), 0.8)) : mix(horizon, bottom, smoothstep(0.0, -0.35, y));
          float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          c += sunColor * (pow(s, 600.0) * 1.2 + pow(s, 24.0) * 0.22);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; m.renderOrder = -10;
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
  render() { this.renderer.render(this.scene, this.camera); }
}
