// Procedural animators. Every part gets its own phase / amplitude so nothing moves in lock-step.
// Actions are keyframe tracks blended over the procedural base (idle / locomotion), with events (hit, release...).
import { clamp, lerp, damp, TAU } from '../core/util.js';
import { evalTrack } from './puppet.js';

// ------------------------------------------------------------------ shared helpers
class Spring { constructor(k = 70, d = 9) { this.k = k; this.d = d; this.x = 0; this.v = 0; } step(target, dt) { const a = (target - this.x) * this.k - this.v * this.d; this.v += a * dt; this.x += this.v * dt; return this.x; } }

class ActionRunner {
  constructor() { this.cur = null; }
  start(def, opts = {}) {
    let dur = def.dur, map = null;
    if (def.phased) {
      const w = opts.windup ?? def.windup ?? 0.5, a = opts.active ?? def.active ?? 0.15, r = opts.recover ?? def.recover ?? 0.5;
      dur = w + a + r; map = [w / dur, (w + a) / dur];
    }
    dur /= (opts.speed || 1);
    this.cur = { def, t: 0, dur, map, onEvent: opts.onEvent, fired: new Set(), loop: !!opts.loop || !!def.loop, hold: opts.hold };
    return this.cur;
  }
  // phase-time (0..3) -> normalised u
  u2(c, pt) { if (!c.map) return pt; if (pt <= 1) return pt * c.map[0]; if (pt <= 2) return c.map[0] + (pt - 1) * (c.map[1] - c.map[0]); return c.map[1] + (pt - 2) * (1 - c.map[1]); }
  // normalised u -> phase-time
  pt(c, u) { if (!c.map) return u; const [a, b] = c.map; if (u <= a) return u / a; if (u <= b) return 1 + (u - a) / (b - a); return 2 + (u - b) / (1 - b); }
  update(dt) {
    const c = this.cur; if (!c) return null;
    const prev = c.t / c.dur;
    c.t += dt;
    let u = c.t / c.dur;
    if (c.hold !== undefined && u > c.hold) { u = c.hold; c.t = u * c.dur; }
    const ev = c.def.events;
    if (ev) for (const k in ev) { const evs = Array.isArray(ev[k]) ? ev[k] : [ev[k]]; evs.forEach((e, i) => { const eu = this.u2(c, e); const id = k + i; if (!c.fired.has(id) && prev <= eu && u >= eu) { c.fired.add(id); c.onEvent && c.onEvent(k, i); } }); }
    if (u >= 1) {
      if (c.loop) { c.t -= c.dur; c.fired.clear(); u = c.t / c.dur; }
      else { this.cur = null; c.onEvent && c.onEvent('end'); return null; }
    }
    c.u = u;
    return c;
  }
  weight(c) { const d = c.def; if (c.loop) return 1; const fi = d.blendIn ?? 0.06, fo = d.blendOut ?? 0.16; return clamp(Math.min(c.u / fi, (1 - c.u) / fo), 0, 1); }
  sample(c, track) { return evalTrack(track, c.map ? this.pt(c, c.u) : c.u); }
}

// ------------------------------------------------------------------ biped
const IDLE = { torso: -0.03, head: 0.03, upperArmF: 0.2, foreArmF: 0.75, upperArmB: -0.08, foreArmB: 0.3, weapon: 0 };

export const BIPED_ACTIONS = {
  slash1: { dur: 0.42, events: { hit: 0.45 }, trail: [0.3, 0.62], tracks: {
    torso: [[0, -0.03], [0.3, 0.14], [0.48, -0.32, 4], [0.68, -0.26], [1, -0.03]],
    head: [[0, 0.03], [0.3, 0.12], [0.48, -0.12, 1], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.3, 3.0], [0.48, 0.7, 4], [0.66, 0.38, 0], [1, 0.2]],
    foreArmF: [[0, 0.75], [0.3, 0.9], [0.48, 0.3, 4], [0.66, 0.35], [1, 0.75]],
    weapon: [[0, 0], [0.3, 0.0], [0.48, -1.28, 4], [0.66, -1.4], [1, 0]],
    upperArmB: [[0, -0.08], [0.3, -0.7], [0.48, 0.7, 1], [1, -0.08]],
    foreArmB: [[0, 0.3], [0.3, 0.9], [0.5, 0.4], [1, 0.3]],
    rootX: [[0, 0], [0.3, -0.04], [0.5, 0.1, 1], [1, 0]], rootY: [[0, 0], [0.3, -0.02], [0.5, -0.06], [1, 0]],
    footF: [[0, 0.08], [0.45, 0.3, 1], [1, 0.08]], footB: [[0, -0.08], [0.45, -0.14], [1, -0.08]] } },
  slash2: { dur: 0.4, events: { hit: 0.44 }, trail: [0.26, 0.6], tracks: {
    torso: [[0, -0.03], [0.26, -0.24], [0.46, 0.18, 4], [0.66, 0.1], [1, -0.03]],
    head: [[0, 0.03], [0.26, -0.08], [0.46, 0.15, 1], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.26, -0.6], [0.46, 2.6, 4], [0.66, 2.35], [1, 0.2]],
    foreArmF: [[0, 0.75], [0.26, 0.4], [0.46, 0.2, 4], [1, 0.75]],
    weapon: [[0, 0], [0.26, -1.76], [0.46, -0.73, 4], [0.66, -0.6], [1, 0]],
    upperArmB: [[0, -0.08], [0.26, 0.6], [0.46, -0.6, 1], [1, -0.08]],
    rootX: [[0, 0], [0.26, 0.04], [0.48, 0.12, 1], [1, 0]], rootY: [[0, 0], [0.26, -0.06], [0.46, 0.02], [1, 0]],
    footF: [[0, 0.08], [0.3, 0.24, 1], [1, 0.08]], footB: [[0, -0.08], [1, -0.08]] } },
  slash3: { dur: 0.5, events: { hit: 0.42 }, trail: [0.32, 0.62], tracks: {
    torso: [[0, -0.03], [0.3, 0.12], [0.44, -0.28, 4], [0.7, -0.22], [1, -0.03]],
    head: [[0, 0.03], [0.3, 0.06], [0.44, 0.1], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.3, -0.35], [0.44, 1.45, 4], [0.72, 1.4], [1, 0.2]],
    foreArmF: [[0, 0.75], [0.3, 2.2], [0.44, 0.02, 4], [0.72, 0.05], [1, 0.75]],
    weapon: [[0, 0], [0.3, -1.95], [0.44, -1.15, 4], [0.72, -1.15], [1, 0]],
    upperArmB: [[0, -0.08], [0.3, 0.5], [0.44, -0.9, 1], [1, -0.08]],
    rootX: [[0, 0], [0.3, -0.06], [0.46, 0.22, 4], [0.75, 0.18], [1, 0]], rootY: [[0, 0], [0.3, -0.05], [0.46, -0.09], [1, 0]],
    footF: [[0, 0.08], [0.3, 0.06], [0.46, 0.42, 4], [0.75, 0.38], [1, 0.08]], footB: [[0, -0.08], [0.46, -0.2], [1, -0.08]] } },
  slash4: { dur: 0.62, events: { hit: 0.55 }, trail: [0.38, 0.7], tracks: {
    torso: [[0, -0.03], [0.32, 0.25], [0.55, -0.45, 4], [0.78, -0.35], [1, -0.03]],
    head: [[0, 0.03], [0.32, 0.18], [0.55, -0.2, 1], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.35, 3.25], [0.55, 0.5, 4], [0.78, 0.3], [1, 0.2]],
    foreArmF: [[0, 0.75], [0.35, 1.1], [0.55, 0.2, 4], [1, 0.75]],
    weapon: [[0, 0], [0.35, 0.3], [0.55, -1.4, 4], [0.78, -1.5], [1, 0]],
    upperArmB: [[0, -0.08], [0.35, 2.6], [0.55, 0.9, 1], [1, -0.08]],
    foreArmB: [[0, 0.3], [0.35, 1.2], [0.55, 0.3], [1, 0.3]],
    rootX: [[0, 0], [0.35, 0.05], [0.55, 0.2, 1], [1, 0]], rootY: [[0, 0], [0.15, -0.08], [0.38, 0.42, 1], [0.55, -0.1, 3], [0.75, -0.08], [1, 0]],
    footF: [[0, 0.08], [0.38, 0.14], [0.55, 0.32], [1, 0.08]], footB: [[0, -0.08], [0.38, -0.02], [0.55, -0.16], [1, -0.08]], liftF: [[0, 0], [0.2, 0], [0.38, 0.3], [0.55, 0], [1, 0]], liftB: [[0, 0], [0.2, 0], [0.38, 0.22], [0.55, 0], [1, 0]] } },
  parry: { dur: 0.36, events: { hit: 0.3 }, trail: [0.12, 0.45], blendIn: 0.02, tracks: {
    torso: [[0, -0.05], [0.25, 0.12, 4], [0.6, 0.0], [1, -0.03]],
    upperArmF: [[0, 1.25], [0.25, 2.5, 4], [0.6, 1.4], [1, 0.2]],
    foreArmF: [[0, 1.5], [0.25, 0.5, 4], [1, 0.75]],
    weapon: [[0, -2.38], [0.25, -0.5, 4], [0.6, -0.6], [1, 0]],
    upperArmB: [[0, 0.8], [0.25, -0.6], [1, -0.08]], rootX: [[0, 0], [0.25, -0.06], [1, 0]] } },
  dodge: { dur: 0.34, blendIn: 0.02, tracks: {
    torso: [[0, -0.03], [0.2, -0.5, 1], [0.7, -0.4], [1, -0.03]], head: [[0, 0.03], [0.2, 0.3], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.2, -0.5, 1], [0.7, -0.4], [1, 0.2]], foreArmF: [[0, 0.75], [0.2, 1.3], [1, 0.75]],
    upperArmB: [[0, -0.08], [0.2, -0.9, 1], [1, -0.08]], foreArmB: [[0, 0.3], [0.2, 1.0], [1, 0.3]],
    rootY: [[0, 0], [0.2, -0.13, 1], [0.7, -0.1], [1, 0]],
    footF: [[0, 0.08], [0.2, 0.28, 1], [0.7, 0.24], [1, 0.08]], footB: [[0, -0.08], [0.2, -0.3, 1], [0.7, -0.26], [1, -0.08]] } },
  drink: { dur: 0.7, events: { use: 0.55 }, tracks: {
    torso: [[0, -0.03], [0.4, 0.1], [1, -0.03]], head: [[0, 0.03], [0.45, 0.32], [0.8, 0.3], [1, 0.03]],
    upperArmB: [[0, -0.08], [0.35, 2.3, 1], [0.8, 2.4], [1, -0.08]], foreArmB: [[0, 0.3], [0.35, 2.0, 1], [0.8, 2.1], [1, 0.3]] } },
  arts_thrust: { dur: 0.64, events: { dash: 0.3, hit: 0.34 }, trail: [0.3, 0.72], blendOut: 0.2, tracks: {
    torso: [[0, -0.03], [0.26, 0.2], [0.32, -0.45, 4], [0.72, -0.4], [1, -0.03]], head: [[0, 0.03], [0.26, 0.0], [0.32, 0.25], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.26, -0.5], [0.32, 1.6, 4], [0.72, 1.55], [1, 0.2]], foreArmF: [[0, 0.75], [0.26, 2.3], [0.32, 0.0, 4], [0.72, 0.0], [1, 0.75]],
    weapon: [[0, 0], [0.26, -2.0], [0.32, -1.2, 4], [0.72, -1.2], [1, 0]], upperArmB: [[0, -0.08], [0.26, 0.8], [0.32, -1.2, 1], [1, -0.08]],
    rootY: [[0, 0], [0.26, -0.14], [0.35, -0.1], [0.72, -0.1], [1, 0]], footF: [[0, 0.08], [0.26, 0.12], [0.34, 0.45, 4], [0.72, 0.42], [1, 0.08]], footB: [[0, -0.08], [0.34, -0.32], [0.72, -0.3], [1, -0.08]] } },
  arts_spin: { dur: 0.72, events: { hit: [0.3, 0.58] }, trail: [0.18, 0.8], spin: [0.18, 0.8, 4], tracks: {
    torso: [[0, -0.03], [0.15, 0.1], [0.25, -0.2], [0.8, -0.2], [1, -0.03]],
    upperArmF: [[0, 0.2], [0.15, -0.6], [0.25, 1.5, 4], [0.8, 1.5], [1, 0.2]], foreArmF: [[0, 0.75], [0.25, 0.1], [0.8, 0.1], [1, 0.75]],
    weapon: [[0, 0], [0.15, -1.6], [0.25, -1.3], [0.8, -1.3], [1, 0]], upperArmB: [[0, -0.08], [0.25, -1.4], [0.8, -1.4], [1, -0.08]],
    rootY: [[0, 0], [0.15, -0.1], [0.3, 0.06], [0.8, -0.04], [1, 0]] } },
  arts_smash: { dur: 0.92, events: { jump: 0.16, hit: 0.56 }, trail: [0.42, 0.66], tracks: {
    torso: [[0, -0.03], [0.15, -0.2], [0.42, 0.3], [0.56, -0.5, 4], [0.8, -0.4], [1, -0.03]], head: [[0, 0.03], [0.42, 0.25], [0.56, -0.1], [1, 0.03]],
    upperArmF: [[0, 0.2], [0.15, -0.4], [0.42, 3.3], [0.56, 0.45, 4], [0.85, 0.35], [1, 0.2]], foreArmF: [[0, 0.75], [0.42, 1.1], [0.56, 0.1, 4], [1, 0.75]],
    weapon: [[0, 0], [0.42, 0.25], [0.56, -1.45, 4], [0.85, -1.5], [1, 0]], upperArmB: [[0, -0.08], [0.42, 2.8], [0.56, 0.6], [1, -0.08]],
    rootY: [[0, 0], [0.15, -0.14], [0.4, 0.95, 1], [0.56, -0.14, 3], [0.82, -0.12], [1, 0]],
    footF: [[0, 0.08], [0.56, 0.3], [0.85, 0.28], [1, 0.08]], footB: [[0, -0.08], [0.56, -0.24], [1, -0.08]], liftF: [[0, 0], [0.16, 0], [0.4, 0.6], [0.56, 0], [1, 0]], liftB: [[0, 0], [0.16, 0], [0.4, 0.5], [0.56, 0], [1, 0]] } },
  victory: { dur: 1.2, hold: 0.6, holdFor: 1.6, tracks: {
    torso: [[0, -0.03], [0.4, 0.08]], head: [[0, 0.03], [0.4, 0.18]], upperArmF: [[0, 0.2], [0.4, 2.9, 1]], foreArmF: [[0, 0.75], [0.4, 0.25]], weapon: [[0, 0], [0.4, 0.15]],
    upperArmB: [[0, -0.08], [0.4, -0.4]], foreArmB: [[0, 0.3], [0.4, 0.9]] } },
  talk: { dur: 1.6, loop: true, tracks: { upperArmB: [[0, 0.9], [0.25, 1.15], [0.5, 0.9], [0.75, 1.1], [1, 0.9]], foreArmB: [[0, 1.0], [0.25, 1.3], [0.5, 1.0], [0.75, 1.25], [1, 1.0]], head: [[0, 0.04], [0.5, 0.09], [1, 0.04]] } },
  wave: { dur: 1.0, loop: true, tracks: { upperArmB: [[0, 2.7], [0.5, 2.9], [1, 2.7]], foreArmB: [[0, 0.5], [0.25, 1.0], [0.5, 0.4], [0.75, 1.0], [1, 0.5]], head: [[0, 0.1], [1, 0.1]] } },
  hammer: { dur: 0.9, loop: true, events: { hit: 0.45 }, tracks: {
    torso: [[0, 0.05], [0.35, 0.15], [0.45, -0.22, 4], [0.7, -0.15], [1, 0.05]],
    upperArmF: [[0, 0.6], [0.35, 2.7], [0.45, 0.9, 4], [0.7, 0.8], [1, 0.6]], foreArmF: [[0, 0.8], [0.35, 0.9], [0.45, 0.6, 4], [1, 0.8]],
    weapon: [[0, 0], [0.35, 0.4], [0.45, -0.6, 4], [1, 0]], head: [[0, -0.05], [0.45, -0.12], [1, -0.05]] } },
  cast: { dur: 1.0, hold: 0.5, tracks: { upperArmF: [[0, 0.2], [0.5, 2.6, 1]], foreArmF: [[0, 0.75], [0.5, 0.3]], upperArmB: [[0, -0.08], [0.5, 2.4, 1]], foreArmB: [[0, 0.3], [0.5, 0.4]], torso: [[0, -0.03], [0.5, 0.15]], head: [[0, 0.03], [0.5, 0.25]] } },
  // ---------------- enemy (phased: 0-1 windup, 1-2 active, 2-3 recover)
  e_slash: { phased: true, events: { hit: 1.3 }, trail: [0.9, 2.2], tracks: {
    torso: [[0, -0.03], [1, 0.2], [1.5, -0.35, 4], [2.2, -0.3], [3, -0.03]], head: [[0, 0.03], [1, 0.15], [1.5, -0.1], [3, 0.03]],
    upperArmF: [[0, 0.2], [1, 3.0], [1.5, 0.6, 4], [2.2, 0.45], [3, 0.2]], foreArmF: [[0, 0.75], [1, 1.0], [1.5, 0.3, 4], [3, 0.75]],
    weapon: [[0, 0], [1, 0.1], [1.5, -1.3, 4], [2.2, -1.4], [3, 0]], upperArmB: [[0, -0.08], [1, -0.8], [1.5, 0.6], [3, -0.08]],
    rootX: [[0, 0], [1, -0.06], [1.5, 0.12, 1], [3, 0]], footF: [[0, 0.08], [1, 0.04], [1.5, 0.28, 1], [3, 0.08]], footB: [[0, -0.08], [3, -0.08]] } },
  e_stab: { phased: true, events: { hit: 1.4 }, trail: [1.0, 2.2], tracks: {
    torso: [[0, -0.03], [1, 0.15], [1.4, -0.32, 4], [2.3, -0.25], [3, -0.03]],
    upperArmF: [[0, 0.2], [1, -0.4], [1.4, 1.5, 4], [2.3, 1.4], [3, 0.2]], foreArmF: [[0, 0.75], [1, 2.2], [1.4, 0.0, 4], [2.3, 0.05], [3, 0.75]],
    weapon: [[0, 0], [1, -1.95], [1.4, -1.15, 4], [2.3, -1.15], [3, 0]],
    rootX: [[0, 0], [1, -0.05], [1.4, 0.2, 4], [2.3, 0.15], [3, 0]], footF: [[0, 0.08], [1, 0.05], [1.4, 0.38, 4], [2.3, 0.34], [3, 0.08]], footB: [[0, -0.08], [1.4, -0.2], [3, -0.08]] } },
  e_sweep: { phased: true, events: { hit: 1.4 }, trail: [1.0, 2.1], tracks: {
    torso: [[0, -0.03], [1, 0.25], [1.4, -0.3, 4], [3, -0.03]],
    upperArmF: [[0, 0.2], [1, -1.0], [1.4, 1.8, 4], [2.2, 2.0], [3, 0.2]], foreArmF: [[0, 0.75], [1, 0.3], [1.4, 0.1], [3, 0.75]],
    weapon: [[0, 0], [1, -1.3], [1.4, -1.0, 4], [2.2, -0.9], [3, 0]], upperArmB: [[0, -0.08], [1, 1.0], [1.4, -0.8], [3, -0.08]],
    rootY: [[0, 0], [1, -0.08], [1.4, -0.04], [3, 0]] } },
  e_throw: { phased: true, events: { release: 1.15 }, tracks: {
    torso: [[0, -0.03], [1, 0.25], [1.3, -0.3, 4], [3, -0.03]], upperArmF: [[0, 0.2], [1, 2.8], [1.3, 1.2, 4], [2.2, 0.9], [3, 0.2]], foreArmF: [[0, 0.75], [1, 1.4], [1.3, 0.2, 4], [3, 0.75]],
    weapon: [[0, 0], [1, 0.3], [1.3, -1.0], [3, 0]], upperArmB: [[0, -0.08], [1, 1.2], [1.3, -0.5], [3, -0.08]] } },
  e_slam: { phased: true, events: { hit: 1.5 }, tracks: {
    torso: [[0, -0.03], [1, 0.3], [1.5, -0.5, 4], [2.3, -0.45], [3, -0.03]], head: [[0, 0.03], [1, 0.2], [1.5, -0.15], [3, 0.03]],
    upperArmF: [[0, 0.2], [1, 3.1], [1.5, 0.7, 4], [2.3, 0.6], [3, 0.2]], foreArmF: [[0, 0.75], [1, 0.4], [1.5, 0.1, 4], [3, 0.75]],
    upperArmB: [[0, -0.08], [1, 3.0], [1.5, 0.8, 4], [2.3, 0.7], [3, -0.08]], foreArmB: [[0, 0.3], [1, 0.4], [1.5, 0.1, 4], [3, 0.3]],
    rootY: [[0, 0], [1, 0.06], [1.5, -0.16, 4], [2.3, -0.14], [3, 0]], footF: [[0, 0.1], [1.5, 0.22], [3, 0.1]], footB: [[0, -0.1], [1.5, -0.2], [3, -0.1]] } },
  e_punch: { phased: true, events: { hit: 1.4 }, tracks: {
    torso: [[0, -0.03], [1, 0.25], [1.4, -0.4, 4], [2.2, -0.3], [3, -0.03]],
    upperArmF: [[0, 0.2], [1, -0.7], [1.4, 1.6, 4], [2.2, 1.5], [3, 0.2]], foreArmF: [[0, 0.75], [1, 1.6], [1.4, 0.05, 4], [2.2, 0.1], [3, 0.75]],
    upperArmB: [[0, -0.08], [1, 0.8], [1.4, -0.6], [3, -0.08]], rootX: [[0, 0], [1, -0.08], [1.4, 0.18, 4], [3, 0]], footF: [[0, 0.1], [1.4, 0.32, 4], [3, 0.1]], footB: [[0, -0.1], [3, -0.1]] } },
  e_roar: { phased: true, events: { hit: 1.2 }, tracks: {
    torso: [[0, -0.03], [1, -0.2], [1.3, 0.2, 1], [2.5, 0.18], [3, -0.03]], head: [[0, 0.03], [1, -0.15], [1.3, 0.35, 1], [2.5, 0.3], [3, 0.03]],
    upperArmF: [[0, 0.2], [1, 0.6], [1.3, 2.0, 1], [2.5, 1.9], [3, 0.2]], upperArmB: [[0, -0.08], [1, 0.4], [1.3, 1.8, 1], [2.5, 1.7], [3, -0.08]],
    foreArmF: [[0, 0.75], [1.3, 0.6], [3, 0.75]], foreArmB: [[0, 0.3], [1.3, 0.6], [3, 0.3]], rootY: [[0, 0], [1, -0.08], [1.3, 0.02], [3, 0]] } },
};
// chained skills built from the basic slashes (flurry 5 hits, cross / twin 2 hits, meteor 6 thrusts)
function chain(seq, dur) {
  const tracks = {}; const hits = [];
  seq.forEach((nm, i) => {
    const src = BIPED_ACTIONS[nm].tracks; const t0 = i / seq.length, span = 1 / seq.length;
    hits.push(t0 + span * (nm === 'slash3' ? 0.42 : 0.45));
    for (const ch in src) { tracks[ch] = tracks[ch] || []; for (const k of src[ch]) { if (i > 0 && k[0] === 0) continue; tracks[ch].push([t0 + k[0] * span, k[1], k[2]]); } }
  });
  return { dur, events: { hit: hits }, trail: [0.04, 0.98], tracks };
}
BIPED_ACTIONS.arts_flurry = chain(['slash1', 'slash2', 'slash1', 'slash2', 'slash3'], 1.2);
BIPED_ACTIONS.arts_cross = chain(['slash1', 'slash2'], 0.62);
BIPED_ACTIONS.arts_twin = chain(['slash2', 'slash1'], 0.52);
BIPED_ACTIONS.arts_meteor = chain(['slash3', 'slash3', 'slash3', 'slash3', 'slash3', 'slash3'], 1.15);
BIPED_ACTIONS.arts_iai = { dur: 0.95, events: { hit: 0.62 }, trail: [0.56, 0.78], tracks: {
  torso: [[0, -0.03], [0.5, 0.2], [0.62, -0.4, 4], [0.85, -0.35], [1, -0.03]], head: [[0, 0.03], [0.5, -0.05], [1, 0.03]],
  upperArmF: [[0, 0.2], [0.5, -0.9], [0.62, 1.9, 4], [0.85, 1.8], [1, 0.2]], foreArmF: [[0, 0.75], [0.5, 0.6], [0.62, 0.1, 4], [1, 0.75]],
  weapon: [[0, 0], [0.5, -1.4], [0.62, -1.0, 4], [1, 0]], upperArmB: [[0, -0.08], [0.5, 0.9], [0.62, -0.8], [1, -0.08]],
  rootY: [[0, 0], [0.45, -0.16], [0.62, -0.08], [1, 0]], rootX: [[0, 0], [0.5, -0.05], [0.64, 0.3, 4], [1, 0]],
  footF: [[0, 0.08], [0.5, 0.22], [0.64, 0.45, 4], [1, 0.08]], footB: [[0, -0.08], [0.5, -0.25], [1, -0.08]] } };
BIPED_ACTIONS.arts_bash = { dur: 0.5, events: { hit: 0.4 }, tracks: {
  torso: [[0, -0.03], [0.3, 0.15], [0.42, -0.3, 4], [1, -0.03]], upperArmB: [[0, -0.08], [0.3, 0.4], [0.42, 1.5, 4], [0.7, 1.4], [1, -0.08]], foreArmB: [[0, 0.3], [0.3, 1.2], [0.42, 0.2, 4], [1, 0.3]],
  rootX: [[0, 0], [0.42, 0.25, 4], [1, 0]], footF: [[0, 0.08], [0.42, 0.35, 4], [1, 0.08]] } };
BIPED_ACTIONS.guard_hold = { dur: 1.6, tracks: { torso: [[0, -0.06], [1, -0.06]], upperArmF: [[0, 1.2], [1, 1.2]], foreArmF: [[0, 1.45], [1, 1.45]], weapon: [[0, -2.2], [1, -2.2]], upperArmB: [[0, 0.9], [1, 0.9]], foreArmB: [[0, 1.2], [1, 1.2]], rootY: [[0, -0.06], [1, -0.06]] } };

export class BipedAnimator {
  constructor(puppet) {
    this.p = puppet; this.m = puppet.type.meta;
    const ix = puppet.type.index; this.ix = ix;
    this.t = Math.random() * 10; this.phase = Math.random(); this.walkW = 0; this.runAmt = 0;
    this.act = new ActionRunner(); this.hurtT = 0; this.deadT = -1; this.guardW = 0;
    this.sHair = new Spring(55, 7); this.sCape = new Spring(40, 6); this.sTail = new Spring(50, 7); this.sSkirt = new Spring(60, 8); this.sWeap = new Spring(90, 10);
    this.ampSeed = [0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2];
    this.breathRate = 0.28 + Math.random() * 0.08;
    this.s = this.m.hipY / 0.76;
    this.lastX = 0; this.vx = 0; this.spinFlip = 1;
    this.liftF = 0; this.liftB = 0;
  }
  play(name, opts) { const d = BIPED_ACTIONS[name]; if (!d) return null; return this.act.start(d, opts); }
  stop() { this.act.cur = null; }
  get acting() { return !!this.act.cur; }
  get actionName() { return this.act.cur ? Object.keys(BIPED_ACTIONS).find((k) => BIPED_ACTIONS[k] === this.act.cur.def) : null; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); }
  die() { this.deadT = 0; this.act.cur = null; }
  trailActive() { const c = this.act.cur; if (!c || !c.def.trail) return false; const u = c.map ? this.act.pt(c, c.u) : c.u; return u >= c.def.trail[0] && u <= c.def.trail[1]; }
  update(dt, st = {}) {
    const P = this.p.pose, ix = this.ix, s = this.s;
    this.t += dt;
    const speed = st.speed || 0;
    const runAmt = clamp((speed - 2.6) / 3.0, 0, 1);
    this.runAmt = damp(this.runAmt, runAmt, 8, dt);
    this.walkW = damp(this.walkW, clamp(speed / 1.6, 0, 1), 10, dt);
    const ra = this.runAmt, ww = this.walkW;
    const stride = (1.35 + 0.75 * ra) * s;  // metres per full gait cycle (two steps)
    this.phase = (this.phase + speed * dt / stride) % 1;
    const ph = this.phase * TAU;
    const w = this.t * TAU * this.breathRate;
    const br = Math.sin(w);
    const a = this.ampSeed;
    const set = (name, v) => { const i = ix[name]; if (i !== undefined) P.rot[i] = v; };
    const ch = {};
    // ---- idle
    const idle = {
      torso: IDLE.torso + br * 0.012 * a[0], head: IDLE.head + Math.sin(w - 0.7) * 0.026 * a[1],
      upperArmF: IDLE.upperArmF + Math.sin(w - 0.35) * 0.032, foreArmF: IDLE.foreArmF + Math.sin(w - 0.6) * 0.035 * a[2],
      upperArmB: IDLE.upperArmB + Math.sin(w - 0.15) * 0.04 * a[1], foreArmB: IDLE.foreArmB + Math.sin(w - 0.45) * 0.045,
      weapon: Math.sin(w - 1.0) * 0.045, rootY: -0.012 * s + br * 0.0065 * s, rootX: 0, pelvis: br * 0.006, torsoY: br * 0.0035 * s,
      footF: 0.075 * s, footB: -0.075 * s, liftF: 0, liftB: 0,
    };
    // ---- locomotion
    const sw = Math.sin(ph), sw2 = Math.cos(ph * 2);
    const loc = {
      torso: -(0.07 + 0.15 * ra) + Math.sin(ph) * 0.028, head: 0.06 + 0.1 * ra + Math.sin(ph * 2 - 0.9) * 0.024,
      upperArmF: 0.22 + 0.2 * ra - sw * (0.22 + 0.22 * ra), foreArmF: 0.85 + 0.5 * ra + Math.max(0, -sw) * 0.2,
      upperArmB: sw * (0.48 + 0.42 * ra), foreArmB: 0.4 + 0.75 * ra + Math.max(0, sw) * 0.35,
      weapon: Math.sin(ph + Math.PI - 0.7) * 0.09, rootY: (-(0.03 + 0.045 * ra) + (-sw2 * 0.5 + 0.5) * (0.022 + 0.03 * ra)) * s,
      rootX: 0, pelvis: Math.sin(ph) * 0.045, torsoY: 0,
    };
    const A = (0.2 + 0.14 * ra) * s;
    const foot = (off) => { const q = (this.phase + off) % 1; if (q < 0.5) return [lerp(A, -A, q / 0.5), 0]; const k = (q - 0.5) / 0.5; return [lerp(-A, A, k * k * (3 - 2 * k)), Math.sin(k * Math.PI) * (0.07 + 0.12 * ra) * s]; };
    const fF = foot(0), fB = foot(0.5);
    loc.footF = fF[0] + 0.02 * s; loc.footB = fB[0] - 0.02 * s; loc.liftF = fF[1]; loc.liftB = fB[1];
    for (const k in idle) ch[k] = lerp(idle[k], loc[k], ww);
    // ---- guard
    this.guardW = damp(this.guardW, st.guard ? 1 : 0, 18, dt);
    if (this.guardW > 0.001) {
      const g = this.guardW;
      const gp = { torso: -0.06 + br * 0.008, upperArmF: 1.25 + Math.sin(w) * 0.02, foreArmF: 1.5, weapon: -2.38 + Math.sin(w - 0.5) * 0.02, upperArmB: 0.85, foreArmB: 1.35, rootY: ch.rootY - 0.05 * s, footF: Math.max(ch.footF, 0.13 * s), footB: Math.min(ch.footB, -0.12 * s) };
      for (const k in gp) ch[k] = lerp(ch[k], gp[k], g);
    }
    // ---- action overlay
    const c = this.act.update(dt);
    let spinFlip = 1;
    if (c) {
      const wgt = this.act.weight(c);
      const T = c.def.tracks;
      for (const k in T) {
        const v = this.act.sample(c, T[k]);
        const val = (k === 'rootX' || k === 'rootY' || k.startsWith('foot') || k.startsWith('lift')) ? v * s : v;
        ch[k] = lerp(ch[k] ?? 0, val, wgt);
      }
      if (c.def.spin) { const [s0, s1, n] = c.def.spin; const u = c.u; if (u > s0 && u < s1) { const k = Math.floor((u - s0) / (s1 - s0) * n * 2); spinFlip = k % 2 ? -1 : 1; } }
    }
    this.spinFlip = spinFlip;
    // ---- hurt (additive, decays)
    if (this.hurtT > 0) {
      const k = Math.pow(this.hurtT, 1.4);
      ch.torso += 0.28 * k; ch.head += 0.38 * k; ch.upperArmF -= 0.25 * k; ch.upperArmB += 0.45 * k; ch.rootX -= 0.06 * k * s; ch.rootY -= 0.03 * k * s;
      this.hurtT = Math.max(0, this.hurtT - dt / 0.32);
    }
    // ---- death
    if (this.deadT >= 0) {
      this.deadT = Math.min(1, this.deadT + dt / 0.55);
      const e = 1 - Math.pow(1 - this.deadT, 3);
      ch.torso += 0.9 * e; ch.head += 0.4 * e; ch.upperArmF += 1.2 * e; ch.upperArmB += 1.6 * e; ch.foreArmF -= 0.4 * e;
      ch.rootY -= this.m.hipY * 0.42 * e; ch.rootX -= 0.12 * e * s; ch.footF += 0.12 * e * s; ch.footB -= 0.05 * e * s;
    }
    // ---- write pose
    const pi = ix.pelvis;
    P.x[pi] = ch.rootX; P.y[pi] = ch.rootY; P.rot[pi] = ch.pelvis;
    set('torso', ch.torso); if (ix.torso !== undefined) P.y[ix.torso] = ch.torsoY;
    set('head', ch.head);
    set('upperArmF', ch.upperArmF); set('foreArmF', ch.foreArmF); set('upperArmB', ch.upperArmB); set('foreArmB', ch.foreArmB);
    // secondary motion (springs lag behind body motion)
    const vxTarget = clamp(speed / 6, 0, 1);
    this.vx = damp(this.vx, vxTarget, 6, dt);
    const flutter = Math.sin(this.t * 9.5) * 0.06 * this.vx + Math.sin(this.t * 1.9) * 0.03;
    const bodyRot = ch.torso + ch.pelvis;
    set('hairBack', this.sHair.step(-0.15 - 0.45 * this.vx - (ch.head - 0.03) * 0.8 + flutter - ch.rootY * 2, dt));
    set('cape', this.sCape.step(-0.05 - 0.75 * this.vx - bodyRot * 0.9 + flutter * 1.4 + (this.deadT >= 0 ? 0.6 : 0), dt));
    set('coatTail', this.sTail.step(-0.04 - 0.5 * this.vx - ch.pelvis * 0.8 + flutter + (c ? -ch.torso * 0.4 : 0), dt));
    set('skirt', this.sSkirt.step(-0.12 * this.vx + flutter * 0.5 - ch.pelvis * 0.5, dt));
    set('weapon', ch.weapon + this.sWeap.step(-(ch.upperArmF - IDLE.upperArmF) * 0.0, dt));
    // legs via IK
    const parts = this.p.type.parts;
    const tF = ix.thighF, tB = ix.thighB;
    if (tF !== undefined) { parts[tF].ikThigh.target = [ch.footF + ch.rootX, ch.liftF]; parts[tB].ikThigh.target = [ch.footB + ch.rootX, ch.liftB]; }
    if (ix.thighF !== undefined && parts[tF].hiddenAlways) { P.hide[tF] = 1; P.hide[tB] = 1; P.hide[ix.shinF] = 1; P.hide[ix.shinB] = 1; }
    this.p.update();
  }
}

// ------------------------------------------------------------------ quadruped
export const QUAD_ACTIONS = {
  q_bite: { phased: true, events: { hit: 1.4 }, tracks: { body: [[0, 0], [1, 0.12], [1.4, -0.12, 4], [2.2, -0.08], [3, 0]], head: [[0, 0], [1, 0.25], [1.4, -0.3, 4], [2.2, -0.2], [3, 0]], rootX: [[0, 0], [1, -0.08], [1.4, 0.2, 4], [2.4, 0.12], [3, 0]], rootY: [[0, 0], [1, -0.04], [1.4, 0.02], [3, 0]], legs: [[0, 0], [1, -0.2], [1.4, 0.4], [3, 0]] } },
  q_pounce: { phased: true, events: { hit: 1.85 }, tracks: { body: [[0, 0], [1, 0.12], [1.3, 0.3, 1], [1.85, -0.2], [2.4, -0.05], [3, 0]], head: [[0, 0], [1, 0.1], [1.3, -0.1], [3, 0]], rootY: [[0, 0], [1, -0.1], [1.4, 0.55, 1], [1.85, 0.0, 3], [2.2, -0.05], [3, 0]], legs: [[0, 0], [1, -0.4], [1.3, 0.8], [1.85, 0.3], [3, 0]] } },
  q_howl: { phased: true, events: { hit: 1.2 }, tracks: { body: [[0, 0], [1, 0.35, 1], [2.5, 0.35], [3, 0]], head: [[0, 0], [1, 0.75, 1], [2.5, 0.7], [3, 0]], rootY: [[0, 0], [1, -0.08], [3, 0]], legs: [[0, 0], [1, 0.3], [3, 0]] } },
  q_charge: { phased: true, events: { hit: 1.1 }, tracks: { body: [[0, 0], [1, 0.08], [1.1, -0.12], [2.0, -0.1], [3, 0]], head: [[0, 0], [1, 0.1], [1.1, -0.35, 1], [2.1, -0.3], [3, 0]], rootY: [[0, 0], [1, -0.06], [1.2, -0.03], [3, 0]] } },
  q_swipe: { phased: true, events: { hit: 1.35 }, tracks: { body: [[0, 0], [1, 0.3], [1.35, -0.25, 4], [3, 0]], head: [[0, 0], [1, 0.15], [1.35, -0.2], [3, 0]], legFNU: [[0, 0], [1, 2.2], [1.35, -0.4, 4], [2.2, -0.2], [3, 0]], legFNL: [[0, 0], [1, -0.8], [1.35, 0.1], [3, 0]], rootY: [[0, 0], [1, 0.12], [1.35, -0.04], [3, 0]] } },
};
export class QuadAnimator {
  constructor(puppet) { this.p = puppet; this.m = puppet.type.meta; this.ix = puppet.type.index; this.t = Math.random() * 10; this.phase = 0; this.walkW = 0; this.act = new ActionRunner(); this.hurtT = 0; this.deadT = -1; this.sT1 = new Spring(40, 6); this.sT2 = new Spring(30, 5); this.spinFlip = 1; this.liftF = 0; }
  play(name, opts) { const d = QUAD_ACTIONS[name]; if (!d) return null; return this.act.start(d, opts); }
  stop() { this.act.cur = null; }
  get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); }
  die() { this.deadT = 0; this.act.cur = null; }
  trailActive() { return false; }
  update(dt, st = {}) {
    const P = this.p.pose, ix = this.ix, m = this.m; const s = m.H / 0.4;
    this.t += dt;
    const speed = st.speed || 0;
    this.walkW = damp(this.walkW, clamp(speed / 1.5, 0, 1), 9, dt);
    const fast = clamp((speed - 4) / 4, 0, 1);
    const stride = (m.L * 2.2 + fast * m.L) ;
    this.phase = (this.phase + speed * dt / stride) % 1;
    const ph = this.phase * TAU, ww = this.walkW;
    const br = Math.sin(this.t * TAU * 0.4);
    const ch = { body: Math.sin(ph * 2) * 0.03 * ww - 0.04 * fast, head: Math.sin(this.t * 0.8) * 0.06 * (1 - ww) + Math.sin(ph * 2 + 1) * 0.06 * ww, rootX: 0, rootY: br * 0.006 * (1 - ww) + Math.abs(Math.sin(ph)) * 0.05 * ww * s - 0.02 * ww * s, legs: 0 };
    const c = this.act.update(dt);
    const extra = {};
    if (c) { const wg = this.act.weight(c); for (const k in c.def.tracks) { const v = this.act.sample(c, c.def.tracks[k]); if (ch[k] !== undefined) ch[k] = lerp(ch[k], (k === 'rootX' || k === 'rootY') ? v * s : v, wg); else extra[k] = v * wg; } }
    if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.body += 0.18 * k; ch.head += 0.3 * k; ch.rootX -= 0.08 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.55); dead = 1 - Math.pow(1 - this.deadT, 3); ch.body += 0.4 * dead; ch.rootY -= m.hipY * 0.45 * dead; ch.head += 0.5 * dead; }
    P.x[ix.body] = ch.rootX; P.y[ix.body] = ch.rootY; P.rot[ix.body] = ch.body;
    P.sy[ix.body] = 1 + br * 0.015 * (1 - ww); P.sx[ix.body] = 1 - br * 0.008 * (1 - ww);
    P.rot[ix.head] = ch.head;
    const amp = 0.55 + 0.25 * fast;
    const legs = [['legFN', 0, 1], ['legBF', 0.0, -1], ['legFF', 0.5, 1], ['legBN', 0.5, -1]];
    for (const [nm, off, fr] of legs) {
      const q = (this.phase + off + (fr < 0 ? fast * 0.15 : 0)) * TAU;
      let u = Math.sin(q) * amp * ww, l = (fr > 0 ? -1 : 1) * Math.max(0, Math.sin(q + 1.3)) * 0.7 * ww;
      u += ch.legs * fr * 0.8 + (fr > 0 ? -1 : 1) * 0.0;
      if (dead) { u += (fr > 0 ? 0.9 : -0.9) * dead; l += (fr > 0 ? -1.2 : 1.2) * dead; }
      if (ix[nm + 'U'] !== undefined) { P.rot[ix[nm + 'U']] = u - ch.body * 0.9 + (extra[nm + 'U'] || 0); P.rot[ix[nm + 'L']] = l + (extra[nm + 'L'] || 0); }
    }
    const wag = Math.sin(this.t * (3 + ww * 5)) * (0.18 + 0.1 * ww);
    P.rot[ix.tail1] = this.sT1.step(0.25 + wag - ch.body * 0.6 + ww * 0.2 - dead * 0.6, dt);
    P.rot[ix.tail2] = this.sT2.step(0.15 + wag * 0.8 + ww * 0.15, dt);
    this.p.update();
  }
}

// ------------------------------------------------------------------ blob
export const BLOB_ACTIONS = {
  b_tackle: { phased: true, events: { hit: 1.4 }, tracks: { sy: [[0, 1], [1, 0.65], [1.25, 1.35, 1], [1.7, 1.1], [2.2, 0.8], [3, 1]], sx: [[0, 1], [1, 1.3], [1.25, 0.8, 1], [1.7, 0.9], [2.2, 1.15], [3, 1]], rootY: [[0, 0], [1, 0], [1.35, 0.45, 1], [1.8, 0.0, 3], [3, 0]], rootX: [[0, 0], [1, -0.05], [1.5, 0.3], [3, 0]] } },
  b_slam: { phased: true, events: { hit: 1.6 }, tracks: { sy: [[0, 1], [1, 0.7], [1.3, 1.3, 1], [1.6, 0.6, 4], [2.2, 1.1], [3, 1]], sx: [[0, 1], [1, 1.25], [1.3, 0.85], [1.6, 1.5, 4], [2.2, 0.95], [3, 1]], rootY: [[0, 0], [1, 0], [1.35, 1.1, 1], [1.6, 0.0, 3], [3, 0]] } },
};
export class BlobAnimator {
  constructor(puppet) { this.p = puppet; this.m = puppet.type.meta; this.ix = puppet.type.index; this.t = Math.random() * 10; this.hop = 0; this.act = new ActionRunner(); this.hurtT = 0; this.deadT = -1; this.sSp = new Spring(50, 5); this.spinFlip = 1; this.moveW = 0; }
  play(name, opts) { const d = BLOB_ACTIONS[name]; if (!d) return null; return this.act.start(d, opts); }
  stop() { this.act.cur = null; }
  get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); }
  die() { this.deadT = 0; this.act.cur = null; }
  trailActive() { return false; }
  update(dt, st = {}) {
    const P = this.p.pose, ix = this.ix, R = this.m.R;
    this.t += dt;
    const moving = (st.speed || 0) > 0.3;
    this.moveW = damp(this.moveW, moving ? 1 : 0, 8, dt);
    if (moving || this.hop > 0.01) this.hop = (this.hop + dt * 2.3) % 1; 
    let sx = 1 + Math.sin(this.t * 3.1) * 0.035, sy = 1 - Math.sin(this.t * 3.1) * 0.035, ry = 0, rx = 0;
    if (this.moveW > 0.01) {
      const h = this.hop;
      let hsx = 1, hsy = 1, hy = 0;
      if (h < 0.18) { const k = h / 0.18; hsy = 1 - 0.25 * Math.sin(k * Math.PI * 0.5); hsx = 1 + 0.2 * Math.sin(k * Math.PI * 0.5); }
      else if (h < 0.75) { const k = (h - 0.18) / 0.57; hy = Math.sin(k * Math.PI) * 0.3 * R / 0.36; hsy = 1.12 - 0.12 * k; hsx = 0.9 + 0.1 * k; }
      else { const k = (h - 0.75) / 0.25; hsy = 1 - 0.22 * Math.sin(k * Math.PI); hsx = 1 + 0.18 * Math.sin(k * Math.PI); }
      sx = lerp(sx, hsx, this.moveW); sy = lerp(sy, hsy, this.moveW); ry = hy * this.moveW;
    }
    const c = this.act.update(dt);
    if (c) { const T = c.def.tracks, w = this.act.weight(c); sx = lerp(sx, this.act.sample(c, T.sx), w); sy = lerp(sy, this.act.sample(c, T.sy), w); ry = lerp(ry, this.act.sample(c, T.rootY) * R / 0.36, w); if (T.rootX) rx = lerp(rx, this.act.sample(c, T.rootX), w); }
    if (this.hurtT > 0) { const k = this.hurtT; sx += 0.25 * k; sy -= 0.25 * k; rx -= 0.05 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.5); const e = this.deadT; sx += 0.5 * e; sy -= 0.55 * e; }
    P.sx[ix.body] = sx; P.sy[ix.body] = sy; P.y[ix.body] = ry; P.x[ix.body] = rx;
    // face & sprout follow the squash (scale does not propagate to children)
    P.y[ix.face] = (sy - 1) * R * 0.62; P.x[ix.face] = (sx - 1) * R * 0.25;
    P.y[ix.sprout] = (sy - 1) * R * 1.48;
    P.rot[ix.sprout] = this.sSp.step((1 - sy) * 2.2 + Math.sin(this.t * 2.2) * 0.1, dt);
    this.p.update();
  }
}

// ------------------------------------------------------------------ flyer
export const FLYER_ACTIONS = {
  f_swoop: { phased: true, events: { hit: 1.5 }, tracks: { body: [[0, 0], [1, 0.35], [1.4, -0.5, 1], [2.2, -0.3], [3, 0]], rootY: [[0, 0], [1, 0.4], [1.5, -0.65, 1], [2.3, -0.4], [3, 0]], rootX: [[0, 0], [1, -0.2], [1.5, 0.3, 1], [3, 0]], flap: [[0, 1], [1, 0.4], [1.5, 2.2], [3, 1]] } },
  f_spit: { phased: true, events: { release: 1.1 }, tracks: { body: [[0, 0], [1, 0.3], [1.15, -0.25, 4], [3, 0]], rootX: [[0, 0], [1, -0.15], [1.2, 0.05], [3, 0]], rootY: [[0, 0], [1, 0.15], [3, 0]], flap: [[0, 1], [1, 1.6], [3, 1]] } },
};
export class FlyerAnimator {
  constructor(puppet) { this.p = puppet; this.m = puppet.type.meta; this.ix = puppet.type.index; this.t = Math.random() * 10; this.act = new ActionRunner(); this.hurtT = 0; this.deadT = -1; this.flapPh = Math.random() * 6; this.spinFlip = 1; this.ghost = this.m.spec.kind === 'wisp'; this.sT = new Spring(30, 5); }
  play(name, opts) { const d = FLYER_ACTIONS[name]; if (!d) return null; return this.act.start(d, opts); }
  stop() { this.act.cur = null; }
  get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); }
  die() { this.deadT = 0; this.act.cur = null; }
  trailActive() { return false; }
  update(dt, st = {}) {
    const P = this.p.pose, ix = this.ix;
    this.t += dt;
    const speed = st.speed || 0;
    let body = -clamp(speed / 6, 0, 1) * 0.25, ry = Math.sin(this.t * 3.4) * 0.07, rx = 0, flap = 1;
    const c = this.act.update(dt);
    if (c) { const T = c.def.tracks, w = this.act.weight(c); body = lerp(body, this.act.sample(c, T.body), w); ry = lerp(ry, this.act.sample(c, T.rootY), w); rx = lerp(rx, this.act.sample(c, T.rootX), w); flap = lerp(flap, this.act.sample(c, T.flap), w); }
    if (this.hurtT > 0) { const k = this.hurtT; body += 0.4 * k; rx -= 0.1 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = this.deadT; ry -= this.m.hover * 0.8 * dead * dead; body += 1.2 * dead; flap = 0.2; }
    P.rot[ix.body] = body; P.y[ix.body] = ry; P.x[ix.body] = rx;
    P.rot[ix.head] = Math.sin(this.t * 2.1 - 0.6) * 0.08 - body * 0.4;
    const rate = this.ghost ? 3.2 : 13;
    this.flapPh += dt * rate * flap;
    const f = this.flapPh;
    if (this.ghost) {
      P.rot[ix.wingNI] = 0.4 + Math.sin(f) * 0.35; P.rot[ix.wingNO] = Math.sin(f - 0.8) * 0.4;
      P.rot[ix.wingFI] = -0.3 + Math.sin(f + 1.3) * 0.3; P.rot[ix.wingFO] = Math.sin(f + 0.5) * 0.35;
      P.rot[ix.tail1] = this.sT.step(Math.sin(this.t * 2.6) * 0.35 + clamp(speed / 5, 0, 1) * -0.5, dt);
    } else {
      P.rot[ix.wingNI] = Math.sin(f) * 0.75 + 0.15; P.rot[ix.wingNO] = Math.sin(f - 0.7) * 0.55 + 0.1;
      P.rot[ix.wingFI] = Math.sin(f - 0.25) * 0.65 + 0.25; P.rot[ix.wingFO] = Math.sin(f - 0.95) * 0.5 + 0.1;
      if (ix.feet !== undefined) P.rot[ix.feet] = Math.sin(this.t * 3.4 - 1.2) * 0.12 - body * 0.5;
    }
    this.p.update();
  }
}

export function makeAnimator(puppet) {
  switch (puppet.type.meta.rig) {
    case 'quad': return new QuadAnimator(puppet);
    case 'blob': return new BlobAnimator(puppet);
    case 'flyer': return new FlyerAnimator(puppet);
    default: return new BipedAnimator(puppet);
  }
}
