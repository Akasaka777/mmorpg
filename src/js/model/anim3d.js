// 3D animators for rigid-part models. Sagittal motion comes from the authored keyframes (a 2D angle θ maps to
// rotation.x = -θ); 3D-only motion (torso twist, arm roll, wing flaps, tail wag) is layered on top.
// Every joint uses its own phase/amplitude so no two parts ever move in lock-step.
import { clamp, lerp, damp, TAU } from '../core/util.js';
import { evalTrack } from '../puppet/puppet.js';
import { BIPED_ACTIONS, QUAD_ACTIONS, BLOB_ACTIONS, FLYER_ACTIONS } from '../puppet/anim.js';

class Spring { constructor(k = 70, d = 9) { this.k = k; this.d = d; this.x = 0; this.v = 0; } step(t, dt) { const a = (t - this.x) * this.k - this.v * this.d; this.v += a * dt; this.x += this.v * dt; return this.x; } }
class Runner {
  constructor() { this.cur = null; }
  start(def, o = {}) {
    let dur = def.dur, map = null;
    if (def.phased) { const w = o.windup ?? def.windup ?? 0.5, a = o.active ?? def.active ?? 0.15, r = o.recover ?? def.recover ?? 0.5; dur = w + a + r; map = [w / dur, (w + a) / dur]; }
    dur /= (o.speed || 1);
    this.cur = { def, t: 0, dur, map, onEvent: o.onEvent, fired: new Set(), loop: !!o.loop || !!def.loop, hold: o.hold ?? def.hold, holdFor: o.holdFor ?? def.holdFor, held: 0, name: o.name, u: 0 };
    return this.cur;
  }
  u2(c, pt) { if (!c.map) return pt; if (pt <= 1) return pt * c.map[0]; if (pt <= 2) return c.map[0] + (pt - 1) * (c.map[1] - c.map[0]); return c.map[1] + (pt - 2) * (1 - c.map[1]); }
  pt(c, u) { if (!c.map) return u; const [a, b] = c.map; if (u <= a) return u / a; if (u <= b) return 1 + (u - a) / (b - a); return 2 + (u - b) / (1 - b); }
  update(dt) {
    const c = this.cur; if (!c) return null;
    const prev = c.t / c.dur; c.t += dt; let u = c.t / c.dur;
    // hold: freeze the pose at u = hold. holdFor (seconds): release the pose after that long and finish the motion
    if (c.hold !== undefined && u > c.hold) { c.held += dt; if (c.holdFor !== undefined && c.held >= c.holdFor) c.hold = undefined; else { u = c.hold; c.t = u * c.dur; } }
    const ev = c.def.events;
    if (ev) for (const k in ev) { const evs = Array.isArray(ev[k]) ? ev[k] : [ev[k]]; evs.forEach((e, i) => { const eu = this.u2(c, e); const id = k + i; if (!c.fired.has(id) && prev <= eu && u >= eu) { c.fired.add(id); c.onEvent && c.onEvent(k, i); } }); }
    if (u >= 1) { if (c.loop) { c.t -= c.dur; c.fired.clear(); u = c.t / c.dur; } else { this.cur = null; c.onEvent && c.onEvent('end'); return null; } }
    c.u = u; return c;
  }
  weight(c) { if (c.loop) return 1; const d = c.def; return clamp(Math.min(c.u / (d.blendIn ?? 0.06), (1 - c.u) / (d.blendOut ?? 0.16)), 0, 1); }
  sample(c, tr) { return evalTrack(tr, c.map ? this.pt(c, c.u) : c.u); }
}

// 3D-only extra channels per action (torso twist / weapon-arm roll) for diagonal & horizontal swings
const EXTRA = {
  slash1: { twist: [[0, 0], [0.3, 0.45], [0.48, -0.5, 4], [0.7, -0.42], [1, 0]], armZ: [[0, 0.12], [0.3, 0.55], [0.48, -0.3, 4], [1, 0.12]] },
  slash2: { twist: [[0, 0], [0.26, -0.45], [0.46, 0.5, 4], [0.7, 0.4], [1, 0]], armZ: [[0, 0.12], [0.26, -0.15], [0.46, 0.65, 4], [1, 0.12]] },
  slash3: { twist: [[0, 0], [0.3, 0.55], [0.44, -0.25, 4], [1, 0]], armZ: [[0, 0.12], [0.3, 0.3], [0.44, 0.05], [1, 0.12]] },
  slash4: { twist: [[0, 0], [0.35, 0.35], [0.55, -0.4, 4], [1, 0]], armZ: [[0, 0.12], [0.35, 0.4], [0.55, -0.2, 4], [1, 0.12]] },
  arts_flurry: { twist: [[0, 0], [0.1, 0.4], [0.2, -0.4], [0.3, 0.4], [0.4, -0.4], [0.5, 0.4], [0.6, -0.4], [0.7, 0.4], [0.8, -0.3], [1, 0]] },
  arts_thrust: { twist: [[0, 0], [0.26, 0.6], [0.32, -0.2, 4], [1, 0]] },
  arts_smash: { twist: [[0, 0], [0.42, 0.2], [0.56, -0.2], [1, 0]] },
  e_slash: { twist: [[0, 0], [1, 0.45], [1.5, -0.45, 4], [3, 0]], armZ: [[0, 0.12], [1, 0.5], [1.5, -0.25, 4], [3, 0.12]] },
  e_sweep: { twist: [[0, 0], [1, 0.8], [1.4, -0.7, 4], [3, 0]], armZ: [[0, 0.12], [1, 0.9], [1.4, 0.9], [3, 0.12]] },
  e_stab: { twist: [[0, 0], [1, 0.5], [1.4, -0.2, 4], [3, 0]] },
  e_punch: { twist: [[0, 0], [1, 0.55], [1.4, -0.35, 4], [3, 0]] },
  e_throw: { twist: [[0, 0], [1, 0.6], [1.3, -0.4, 4], [3, 0]] },
};

export class HumanoidAnimator {
  constructor(model) {
    this.m = model; this.meta = model.type.meta; this.b = model.b;
    this.t = Math.random() * 10; this.phase = Math.random(); this.walkW = 0; this.runAmt = 0;
    this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.guardW = 0; this.airW = 0; this.yaw = 0;
    this.sHair = new Spring(55, 7); this.sHair2 = new Spring(45, 6); this.sCape = new Spring(40, 6); this.sTail = new Spring(50, 7); this.sSkirt = new Spring(60, 8);
    this.amp = [0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2];
    this.breath = 0.27 + Math.random() * 0.08; this.s = this.meta.hipY / 0.765; this.vx = 0; this.spinFlip = 1; this.look = 0; this.lookT = 2;
    this.weaponRest = this.meta.weaponType === 'spear' || this.meta.weaponType === 'staff' ? 1.62 : 1.62;
    this.shield = !!(this.meta.spec && (this.meta.spec.shield || (this.meta.spec.equip && this.meta.spec.equip.shield)));
  }
  play(name, o = {}) { const d = BIPED_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; }
  get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); }
  die() { this.deadT = 0; this.act.cur = null; }
  trailActive() { const c = this.act.cur; if (!c || !c.def.trail) return false; const u = c.map ? this.act.pt(c, c.u) : c.u; return u >= c.def.trail[0] && u <= c.def.trail[1]; }
  update(dt, st = {}) {
    const b = this.b, s = this.s; this.t += dt;
    const speed = st.speed || 0;
    this.runAmt = damp(this.runAmt, clamp((speed - 2.6) / 3, 0, 1), 8, dt);
    this.walkW = damp(this.walkW, clamp(speed / 1.6, 0, 1), 10, dt);
    this.airW = damp(this.airW, st.air ? 1 : 0, 14, dt);
    const ra = this.runAmt, ww = this.walkW;
    const stride = (1.35 + 0.75 * ra) * s; this.phase = (this.phase + speed * dt / stride) % 1;
    const ph = this.phase * TAU, w = this.t * TAU * this.breath, br = Math.sin(w), a = this.amp;
    this.lookT -= dt; if (this.lookT <= 0) { this.lookT = 2 + Math.random() * 4; this.lookTarget = (Math.random() - 0.5) * 0.7; }
    this.look = damp(this.look, (this.lookTarget || 0) * (1 - ww), 2, dt);
    const ch = {
      torso: -0.03 + br * 0.012 * a[0], head: 0.03 + Math.sin(w - 0.7) * 0.026 * a[1],
      upperArmF: 0.2 + Math.sin(w - 0.35) * 0.032, foreArmF: 0.75 + Math.sin(w - 0.6) * 0.035 * a[2],
      upperArmB: -0.08 + Math.sin(w - 0.15) * 0.04 * a[1], foreArmB: 0.3 + Math.sin(w - 0.45) * 0.045,
      weapon: Math.sin(w - 1.0) * 0.045, rootY: -0.012 * s + br * 0.0065 * s, rootX: 0, pelvis: br * 0.006,
      footF: 0.06 * s, footB: -0.06 * s, liftF: 0, liftB: 0, twist: 0, armZ: 0.12 + Math.sin(w - 0.2) * 0.02, armLZ: 0.12 + Math.sin(w - 0.9) * 0.02,
    };
    // locomotion
    const sw = Math.sin(ph), sw2 = Math.cos(ph * 2);
    const A = (0.2 + 0.14 * ra) * s;
    const foot = (off) => { const q = (this.phase + off) % 1; if (q < 0.5) return [lerp(A, -A, q / 0.5), 0]; const k = (q - 0.5) / 0.5; return [lerp(-A, A, k * k * (3 - 2 * k)), Math.sin(k * Math.PI) * (0.07 + 0.12 * ra) * s]; };
    const fF = foot(0), fB = foot(0.5);
    const loc = {
      torso: -(0.07 + 0.15 * ra) + sw * 0.028, head: 0.06 + 0.1 * ra + Math.sin(ph * 2 - 0.9) * 0.024,
      upperArmF: 0.22 + 0.2 * ra - sw * (0.22 + 0.22 * ra), foreArmF: 0.85 + 0.5 * ra + Math.max(0, -sw) * 0.2,
      upperArmB: sw * (0.48 + 0.42 * ra), foreArmB: 0.4 + 0.75 * ra + Math.max(0, sw) * 0.35, weapon: Math.sin(ph + Math.PI - 0.7) * 0.09,
      rootY: (-(0.03 + 0.045 * ra) + (-sw2 * 0.5 + 0.5) * (0.022 + 0.03 * ra)) * s, rootX: 0, pelvis: 0,
      footF: fF[0], footB: fB[0], liftF: fF[1], liftB: fB[1], twist: 0, armZ: 0.16, armLZ: 0.16,
    };
    for (const k in ch) ch[k] = lerp(ch[k], loc[k], ww);
    const walkTwist = Math.sin(ph) * (0.1 + 0.08 * ra) * ww;
    // guard (sword held across, shield raised)
    this.guardW = damp(this.guardW, st.guard ? 1 : 0, 18, dt);
    if (this.guardW > 0.001) { const g = this.guardW; const gp = { torso: -0.06, upperArmF: 1.2 + Math.sin(w) * 0.02, foreArmF: 1.45, weapon: -2.2, upperArmB: this.shield ? 1.25 : 0.85, foreArmB: this.shield ? 0.55 : 1.35, rootY: ch.rootY - 0.05 * s, footF: Math.max(ch.footF, 0.12 * s), footB: Math.min(ch.footB, -0.11 * s), armZ: -0.15, armLZ: this.shield ? -0.1 : 0.1 }; for (const k in gp) ch[k] = lerp(ch[k], gp[k], g); }
    // airborne (jump)
    if (this.airW > 0.001) { const g = this.airW; const ap = { torso: -0.12, upperArmF: 0.7, foreArmF: 0.9, upperArmB: 0.9, foreArmB: 0.8, footF: 0.12 * s, footB: -0.08 * s, liftF: 0.3 * s, liftB: 0.2 * s, rootY: 0 }; for (const k in ap) ch[k] = lerp(ch[k], ap[k], g); }
    // actions
    const c = this.act.update(dt);
    let yaw = 0;
    if (c) {
      const wg = this.act.weight(c); const T = c.def.tracks;
      for (const k in T) { const v = this.act.sample(c, T[k]); const val = (k === 'rootX' || k === 'rootY' || k.startsWith('foot') || k.startsWith('lift')) ? v * s : v; ch[k] = lerp(ch[k] ?? 0, val, wg); }
      const X = EXTRA[c.name]; if (X) for (const k in X) ch[k] = lerp(ch[k] ?? 0, this.act.sample(c, X[k]), wg);
      if (c.def.spin) { const [s0, s1, n] = c.def.spin; const u = c.u; if (u > s0 && u < s1) yaw = ((u - s0) / (s1 - s0)) * TAU * Math.ceil(n / 2); }
    }
    this.yaw = yaw;
    if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.torso += 0.28 * k; ch.head += 0.38 * k; ch.upperArmF -= 0.25 * k; ch.upperArmB += 0.45 * k; ch.rootX -= 0.06 * k * s; ch.rootY -= 0.03 * k * s; ch.twist += 0.25 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.32); }
    let dead = 0;
    if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = 1 - Math.pow(1 - this.deadT, 3); ch.torso += 0.5 * dead; ch.head += 0.4 * dead; ch.upperArmF += 1.0 * dead; ch.upperArmB += 1.3 * dead; }
    // ---- apply to joints
    const R = (bone) => bone.userData.rest;
    b.root.rotation.set(-1.35 * dead, 0, 0);
    b.hips.position.set(0, R(b.hips).y + ch.rootY, ch.rootX);
    b.hips.rotation.set(-ch.pelvis, walkTwist, Math.sin(ph) * 0.03 * ww);
    b.spine.rotation.set(-ch.torso * 0.55, -walkTwist * 1.6 + ch.twist * 0.6, -Math.sin(ph) * 0.025 * ww);
    b.chest.rotation.set(-ch.torso * 0.45, ch.twist * 0.4, 0);
    b.neck.rotation.set(-ch.head * 0.35, -ch.twist * 0.3 + this.look * 0.4, 0);
    b.head.rotation.set(-ch.head * 0.65 + (1 - ww) * Math.sin(w * 0.5) * 0.02, -ch.twist * 0.3 + this.look * 0.6 + walkTwist * 0.5, Math.sin(w * 0.7 + 1) * 0.02);
    b.armR.rotation.set(-ch.upperArmF, 0, -ch.armZ); b.foreR.rotation.set(-ch.foreArmF, 0, 0); b.handR.rotation.set(0, 0, 0);
    b.weapon.rotation.set(this.weaponRest - ch.weapon, 0, 0);
    b.armL.rotation.set(-ch.upperArmB, 0, ch.armLZ); b.foreL.rotation.set(-ch.foreArmB, 0, 0);
    // legs: 2-bone IK in the sagittal (z, y) plane, feet kept flat
    if (!this.meta.longSkirt) {
      const hipH = R(b.hips).y + ch.rootY + (b.thighR.userData.rest.y);
      for (const [side, f, lift] of [['R', ch.footF, ch.liftF], ['L', ch.footB, ch.liftB]]) {
        const th = b['thigh' + side], sn = b['shin' + side], ft = b['foot' + side];
        const L1 = this.meta.thigh, L2 = this.meta.shin;
        let dz = f + ch.rootX * 0 - ch.rootX, dy = (lift + this.meta.footH) - hipH; // relative to hip joint
        dz = f - ch.rootX * 0; // foot targets are in model space; hip is at z = rootX
        dz = f - ch.rootX;
        let D = Math.hypot(dz, dy); const maxD = (L1 + L2) * 0.999; if (D > maxD) { dz *= maxD / D; dy *= maxD / D; D = maxD; } D = Math.max(D, Math.abs(L1 - L2) + 0.01);
        const ux = dz / D, uy = dy / D; const aa = (L1 * L1 - L2 * L2 + D * D) / (2 * D); const hh = Math.sqrt(Math.max(0, L1 * L1 - aa * aa));
        const kz = ux * aa - uy * hh, ky = uy * aa + ux * hh; // knee forward
        const thighAng = Math.atan2(kz, -ky); // angle from straight down, forward positive
        const shinAng = Math.atan2(dz - kz, -(dy - ky)) - thighAng;
        const hipPitch = -ch.pelvis;
        th.rotation.set(-thighAng - hipPitch, 0, (side === 'R' ? -1 : 1) * 0.02);
        sn.rotation.set(-shinAng, 0, 0);
        ft.rotation.set(thighAng + shinAng, 0, 0);
        if (dead) { th.rotation.x -= 0.6 * dead; sn.rotation.x += 0.9 * dead; }
      }
    }
    // secondary motion
    this.vx = damp(this.vx, clamp(speed / 6, 0, 1), 6, dt);
    const flutter = Math.sin(this.t * 9.5) * 0.06 * this.vx + Math.sin(this.t * 1.9) * 0.03;
    const body = ch.torso + ch.pelvis;
    b.hair1.rotation.set(this.sHair.step(0.15 + 0.45 * this.vx + (ch.head - 0.03) * 0.8 - flutter + ch.rootY * 2 + this.airW * 0.3, dt), Math.sin(this.t * 1.3) * 0.05, 0);
    b.hair2.rotation.set(this.sHair2.step(0.1 + 0.3 * this.vx - flutter * 0.8, dt), 0, 0);
    b.cape.rotation.set(this.sCape.step(0.05 + 0.75 * this.vx + body * 0.9 - flutter * 1.4 + this.airW * 0.4 + dead * 0.4, dt), 0, 0);
    b.tail.rotation.set(this.sTail.step(0.04 + 0.5 * this.vx + ch.pelvis * 0.8 - flutter + (c ? ch.torso * 0.4 : 0), dt), walkTwist * 0.5, 0);
    b.skirt.rotation.set(this.sSkirt.step(0.12 * this.vx - flutter * 0.5 + ch.pelvis * 0.5, dt), 0, 0);
  }
}

export class QuadAnimator3D {
  constructor(model) { this.m = model; this.meta = model.type.meta; this.b = model.b; this.t = Math.random() * 10; this.phase = 0; this.walkW = 0; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.sT1 = new Spring(40, 6); this.sT2 = new Spring(30, 5); this.yaw = 0; this.spinFlip = 1; }
  play(name, o = {}) { const d = QUAD_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  update(dt, st = {}) {
    const b = this.b, m = this.meta; const s = m.H / 0.4; this.t += dt;
    const speed = st.speed || 0; this.walkW = damp(this.walkW, clamp(speed / 1.5, 0, 1), 9, dt);
    const fast = clamp((speed - 4) / 4, 0, 1); const stride = m.L * 2.2 + fast * m.L;
    this.phase = (this.phase + speed * dt / stride) % 1; const ph = this.phase * TAU, ww = this.walkW;
    const br = Math.sin(this.t * TAU * 0.4);
    const ch = { body: Math.sin(ph * 2) * 0.03 * ww - 0.04 * fast, head: Math.sin(this.t * 0.8) * 0.06 * (1 - ww) + Math.sin(ph * 2 + 1) * 0.06 * ww, rootX: 0, rootY: br * 0.006 * (1 - ww) + Math.abs(Math.sin(ph)) * 0.05 * ww * s - 0.02 * ww * s, legs: 0, jaw: 0.05 + Math.max(0, Math.sin(this.t * 1.7)) * 0.05 };
    const c = this.act.update(dt); const extra = {};
    if (c) { const wg = this.act.weight(c); for (const k in c.def.tracks) { const v = this.act.sample(c, c.def.tracks[k]); if (ch[k] !== undefined) ch[k] = lerp(ch[k], (k === 'rootX' || k === 'rootY') ? v * s : v, wg); else extra[k] = v * wg; } if (c.name === 'q_bite' || c.name === 'q_howl') { const pu = this.act.pt(c, c.u); ch.jaw = lerp(ch.jaw, pu > 0.8 && pu < 1.4 ? 0.7 : pu < 2.2 ? 0.35 : 0.05, wg); } }
    if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.body += 0.18 * k; ch.head += 0.3 * k; ch.rootX -= 0.08 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = 1 - Math.pow(1 - this.deadT, 3); }
    b.root.rotation.set(0, 0, 1.4 * dead); b.root.position.y = 0;
    b.body.position.set(0, b.body.userData.rest.y + ch.rootY - dead * m.hipY * 0.3, ch.rootX);
    b.body.rotation.set(-ch.body, Math.sin(ph) * 0.04 * ww, Math.sin(ph * 2) * 0.03 * ww);
    b.neck.rotation.set(-ch.head * 0.5, 0, 0); b.head.rotation.set(-ch.head * 0.6, Math.sin(this.t * 0.6) * 0.12 * (1 - ww), 0);
    b.jaw.rotation.set(ch.jaw, 0, 0);
    b.earR.rotation.set(0, 0, -0.1 - Math.max(0, Math.sin(this.t * 3.1)) * 0.15); b.earL.rotation.set(0, 0, 0.1 + Math.max(0, Math.sin(this.t * 2.7 + 1)) * 0.15);
    const amp = 0.55 + 0.25 * fast;
    const legs = [['FR', 0, 1], ['BL', 0.0, -1], ['FL', 0.5, 1], ['BR', 0.5, -1]];
    for (const [k, off, fr] of legs) {
      const q = (this.phase + off + (fr < 0 ? fast * 0.15 : 0)) * TAU;
      let u = Math.sin(q) * amp * ww, l = (fr > 0 ? -1 : 1) * Math.max(0, Math.sin(q + 1.3)) * 0.7 * ww;
      u += ch.legs * fr * 0.8; const nm = k[0] === 'F' ? (k[1] === 'R' ? 'legFNU' : 'legFFU') : (k[1] === 'R' ? 'legBNU' : 'legBFU');
      b['leg' + k].rotation.set(-(u - ch.body * 0.9 + (extra[nm] || 0)), 0, 0); b['low' + k].rotation.set(-(l + (extra[nm.replace('U', 'L')] || 0)), 0, 0);
    }
    const wag = Math.sin(this.t * (3 + ww * 5)) * (0.25 + 0.15 * ww);
    b.tail1.rotation.set(this.sT1.step(-0.35 - ww * 0.2 + ch.body * 0.6 + dead * 0.6, dt), wag, 0);
    b.tail2.rotation.set(this.sT2.step(-0.15 - ww * 0.15, dt), wag * 0.9, 0);
  }
}

export class BlobAnimator3D {
  constructor(model) { this.m = model; this.meta = model.type.meta; this.b = model.b; this.t = Math.random() * 10; this.hop = 0; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.sSp = new Spring(50, 5); this.moveW = 0; this.yaw = 0; this.spinFlip = 1; }
  play(name, o = {}) { const d = BLOB_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  update(dt, st = {}) {
    const b = this.b, R = this.meta.R; this.t += dt;
    const moving = (st.speed || 0) > 0.3; this.moveW = damp(this.moveW, moving ? 1 : 0, 8, dt); if (moving || this.hop > 0.01) this.hop = (this.hop + dt * 2.3) % 1;
    let sx = 1 + Math.sin(this.t * 3.1) * 0.035, sy = 1 - Math.sin(this.t * 3.1) * 0.035, ry = 0, rz = 0;
    if (this.moveW > 0.01) { const h = this.hop; let hsx = 1, hsy = 1, hy = 0; if (h < 0.18) { const k = h / 0.18; hsy = 1 - 0.25 * Math.sin(k * Math.PI * 0.5); hsx = 1 + 0.2 * Math.sin(k * Math.PI * 0.5); } else if (h < 0.75) { const k = (h - 0.18) / 0.57; hy = Math.sin(k * Math.PI) * 0.3 * R / 0.36; hsy = 1.12 - 0.12 * k; hsx = 0.9 + 0.1 * k; } else { const k = (h - 0.75) / 0.25; hsy = 1 - 0.22 * Math.sin(k * Math.PI); hsx = 1 + 0.18 * Math.sin(k * Math.PI); } sx = lerp(sx, hsx, this.moveW); sy = lerp(sy, hsy, this.moveW); ry = hy * this.moveW; }
    const c = this.act.update(dt);
    if (c) { const T = c.def.tracks, w = this.act.weight(c); sx = lerp(sx, this.act.sample(c, T.sx), w); sy = lerp(sy, this.act.sample(c, T.sy), w); ry = lerp(ry, this.act.sample(c, T.rootY) * R / 0.36, w); if (T.rootX) rz = lerp(rz, this.act.sample(c, T.rootX), w); }
    if (this.hurtT > 0) { const k = this.hurtT; sx += 0.25 * k; sy -= 0.25 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.5); sx += 0.5 * this.deadT; sy -= 0.55 * this.deadT; }
    b.body.scale.set(sx, sy, sx); b.body.position.set(0, ry, rz);
    b.sprout.rotation.set(this.sSp.step((1 - sy) * 2.2 + Math.sin(this.t * 2.2) * 0.1, dt), 0, Math.sin(this.t * 1.7) * 0.15);
  }
}

export class FlyerAnimator3D {
  constructor(model) { this.m = model; this.meta = model.type.meta; this.b = model.b; this.t = Math.random() * 10; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.fp = Math.random() * 6; this.ghost = this.meta.spec.kind === 'wisp'; this.sT = new Spring(30, 5); this.yaw = 0; this.spinFlip = 1; }
  play(name, o = {}) { const d = FLYER_ACTIONS[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  update(dt, st = {}) {
    const b = this.b; this.t += dt; const speed = st.speed || 0;
    let tilt = clamp(speed / 6, 0, 1) * 0.3, ry = Math.sin(this.t * 3.4) * 0.07, rz = 0, flap = 1;
    const c = this.act.update(dt);
    if (c) { const T = c.def.tracks, w = this.act.weight(c); tilt = lerp(tilt, -this.act.sample(c, T.body), w); ry = lerp(ry, this.act.sample(c, T.rootY), w); rz = lerp(rz, this.act.sample(c, T.rootX), w); flap = lerp(flap, this.act.sample(c, T.flap), w); }
    if (this.hurtT > 0) { const k = this.hurtT; tilt -= 0.4 * k; rz -= 0.1 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = this.deadT; ry -= this.meta.hover * 0.85 * dead * dead; flap = 0.2; }
    b.body.position.set(0, b.body.userData.rest.y + ry, rz); b.body.rotation.set(tilt + dead * 1.0, 0, Math.sin(this.t * 1.9) * 0.08);
    b.head.rotation.set(-tilt * 0.4 + Math.sin(this.t * 2.1 - 0.6) * 0.08, Math.sin(this.t * 0.9) * 0.2, 0);
    this.fp += dt * (this.ghost ? 3.2 : 13) * flap; const f = this.fp;
    const a = this.ghost ? 0.35 : 0.75, bb = this.ghost ? 0.3 : 0.5;
    b.wingR.rotation.set(0, 0, -(Math.sin(f) * a + 0.1)); b.wingL.rotation.set(0, 0, Math.sin(f) * a + 0.1);
    b.wtipR.rotation.set(0, 0, -(Math.sin(f - 0.7) * bb)); b.wtipL.rotation.set(0, 0, Math.sin(f - 0.7) * bb);
    b.tail1.rotation.set(this.sT.step(-tilt * 0.8 + Math.sin(this.t * 2.6) * (this.ghost ? 0.3 : 0.1), dt), 0, Math.sin(this.t * 2.2) * 0.2);
    b.tail2.rotation.set(Math.sin(this.t * 2.6 - 0.8) * 0.3, 0, 0);
  }
}

export function makeAnimator3D(model) {
  switch (model.type.meta.rig) { case 'quad': return new QuadAnimator3D(model); case 'blob': return new BlobAnimator3D(model); case 'flyer': return new FlyerAnimator3D(model); default: return new HumanoidAnimator(model); }
}
