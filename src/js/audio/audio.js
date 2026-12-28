// WebAudio playback of the pre-rendered original music (seamless loops) and sound effects.
export class Audio {
  constructor() { this.ctx = null; this.buffers = new Map(); this.manifest = null; this.cur = null; this.curName = null; this.bgmVol = 0.6; this.sfxVol = 0.8; this.ready = false; this.pendingMusic = undefined; this.lastPlay = new Map(); }
  async init() {
    try { const r = await fetch('assets/audio/manifest.json'); this.manifest = await r.json(); } catch (e) { console.warn('no audio manifest'); this.manifest = { music: {}, sfx: [] }; }
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.bgmVol; this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = this.sfxVol; this.sfxGain.connect(this.master);
    this.ext = new window.Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
    this.loadAll();
  }
  async load(name) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    const p = fetch(`assets/audio/${name}.${this.ext}`).then((r) => r.arrayBuffer()).then((a) => this.ctx.decodeAudioData(a)).catch(() => null);
    this.buffers.set(name, p); const b = await p; this.buffers.set(name, b); return b;
  }
  async loadAll() {
    const m = this.manifest || { music: {}, sfx: [] };
    await Promise.all(m.sfx.map((s) => this.load('sfx_' + s)));
    this.ready = true;
    if (this.pendingMusic !== undefined) { const n = this.pendingMusic; this.pendingMusic = undefined; this.curName = null; this.music(n); }
    for (const k of Object.keys(m.music)) this.load('bgm_' + k);
  }
  setVolumes(bgm, sfx) { this.bgmVol = bgm; this.sfxVol = sfx; if (this.ctx) { this.musicGain.gain.setTargetAtTime(bgm, this.ctx.currentTime, 0.05); this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05); } }
  play(name, o = {}) {
    if (!this.ctx) return;
    const b = this.buffers.get('sfx_' + name); if (!b || b instanceof Promise) return;
    const now = this.ctx.currentTime; const last = this.lastPlay.get(name) || 0; if (now - last < 0.03) return; this.lastPlay.set(name, now);
    const src = this.ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * 0.04);
    const g = this.ctx.createGain(); g.gain.value = o.vol ?? 0.8; src.connect(g); g.connect(this.sfxGain); src.start();
  }
  // the sound of rain (v0.15): soft noise made here, as loud as the shower is strong (0: none)
  rain(k) {
    if (!this.ctx) return; if (!this.wet) {
      if (k <= 0) return; const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(2, sr * 3, sr); // (crossfaded at its ends, so the loop does not click)
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), n = d.length, f = sr * 0.4; let lp = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * 0.22; d[i] = lp * 0.55 + w * 0.12 + (Math.random() < 0.0016 ? (Math.random() - 0.5) * 0.9 : 0); } for (let i = 0; i < f; i++) { const u = i / f; d[i] = d[i] * Math.sqrt(u) + d[n - f + i | 0] * Math.sqrt(1 - u); } }
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), q = this.ctx.createBiquadFilter(); s.buffer = b; s.loop = true; s.loopEnd = 2.6; q.type = 'lowpass'; q.frequency.value = 5200; g.gain.value = 0; s.connect(q); q.connect(g); g.connect(this.sfxGain); s.start(); this.wet = g; this.wetK = 0;
    }
    if (Math.abs(k - this.wetK) < 0.02 && !(k === 0 && this.wetK)) return; this.wetK = k; this.wet.gain.setTargetAtTime(k * 0.34, this.ctx.currentTime, 0.25);
  }
  async music(name) {
    if (name === this.curName) return;
    if (!this.ctx || !this.ready) { this.pendingMusic = name; return; }
    this.curName = name;
    const old = this.cur; this.cur = null;
    if (old) { old.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35); setTimeout(() => { try { old.src.stop(); } catch (e) {} }, 1600); }
    if (!name) return;
    const b = await this.load('bgm_' + name); if (!b || this.curName !== name) return;
    const meta = (this.manifest.music[name] || {});
    const src = this.ctx.createBufferSource(); src.buffer = b; src.loop = meta.loop !== false;
    if (src.loop && meta.len) { src.loopStart = 0; src.loopEnd = Math.min(b.duration, meta.len); }
    const g = this.ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4);
    src.connect(g); g.connect(this.musicGain); src.start();
    this.cur = { src, g };
  }
}
