// Animators of the floor-3 folk (v0.18) whose bones are not those of a man, a beast, a drop or a flyer: snakes (a chain along the
// ground), rooted trees and their vines. Same interface as the animators of anim3d.js.
import { clamp, lerp, damp, TAU } from '../core/util.js';
import { Runner, Spring } from './anim3d.js';

// lift: the fore part raised (1 = as high as it goes), reach: stretched out ahead, back: drawn back before the strike, tailSw: the tail
// swept to a side, str: the coils straightened, spin: the whole body turns
export const SNAKE_ACTIONS = {
  s_bite: { phased: true, events: { hit: 1.35 }, tracks: { lift: [[0, 0.7], [1, 1.12, 1], [1.35, 0.3, 4], [2.35, 0.26], [3, 0.6]], back: [[0, 0], [1, 1, 1], [1.2, 0, 4], [3, 0]], reach: [[0, 0], [1, 0], [1.35, 1, 4], [2.4, 0.94], [3, 0]], jaw: [[0, 0.05], [0.7, 0.3], [1.1, 1.05], [1.36, 0.15, 4], [2.3, 0.35], [3, 0.05]], str: [[0, 0], [1, 0.1], [1.35, 1, 4], [2.4, 1], [3, 0]] } },
  s_tail: { phased: true, events: { hit: 1.5 }, tracks: { spin: [[0, 0], [1, -0.8, 1], [1.95, 6.2832, 1], [3, 6.2832]], lift: [[0, 0.5], [1, 0.25], [2, 0.4], [3, 0.6]], tailSw: [[0, 0], [1, -0.55], [1.5, 0.75], [2.1, 0.2], [3, 0]], str: [[0, 0], [1, 0.8], [2.2, 0.8], [3, 0]], jaw: [[0, 0.05], [1, 0.5], [3, 0.05]] } },
  s_burst: { phased: true, events: { hit: 1.3 }, tracks: { lift: [[0, 1.2], [1, 1.35], [1.2, 1.5, 1], [1.5, 0.35, 4], [2.2, 0.3], [3, 0.6]], back: [[0, 0], [1, 0.3], [1.3, 0], [3, 0]], reach: [[0, 0], [1, 0], [1.5, 0.8, 4], [2.2, 0.6], [3, 0]], jaw: [[0, 0.3], [1, 1.1], [1.5, 0.2, 4], [3, 0.05]], str: [[0, 1], [2.2, 1], [3, 0]] } },
  s_coil: { phased: true, events: { hit: 1.4 }, tracks: { lift: [[0, 0.6], [1, 1.25, 1], [1.4, 0.4, 4], [2.2, 0.5], [3, 0.6]], back: [[0, 0], [1, 0.7, 1], [1.3, 0], [3, 0]], reach: [[0, 0], [1, 0], [1.4, 0.75, 4], [2, 0.6], [3, 0]], roll: [[0, 0], [1, -0.3], [1.4, 0.7, 4], [2.2, 0], [3, 0]], jaw: [[0, 0.05], [1, 0.7], [1.6, 0.4], [3, 0.05]], str: [[0, 0], [1, 0], [1.4, 0.9, 4], [3, 0]] } },
  s_hiss: { phased: true, events: { hit: 1.2 }, tracks: { lift: [[0, 0.6], [1, 1.2, 1], [2.4, 1.2], [3, 0.6]], back: [[0, 0], [1, 0.4], [2.4, 0.5], [3, 0]], jaw: [[0, 0.05], [0.8, 0.9], [2.3, 0.8], [3, 0.05]] } },
};
class Base {
  constructor(model, acts) { this.m = model; this.meta = model.type.meta; this.b = model.b; this.acts = acts; this.t = Math.random() * 10; this.act = new Runner(); this.hurtT = 0; this.deadT = -1; this.yaw = 0; this.spinFlip = 1; this.ch = {}; }
  play(name, o = {}) { const d = this.acts[name]; if (!d) return null; const c = this.act.start(d, o); c.name = name; return c; }
  stop() { this.act.cur = null; } get acting() { return !!this.act.cur; }
  hurt(k = 1) { this.hurtT = Math.min(1, k); } die() { this.deadT = 0; this.act.cur = null; } trailActive() { return false; }
  // the resting pose `ch` overlaid with what the running action asks for
  blend(ch, dt) { const c = this.act.update(dt); this.spin = null; if (c) { const w = this.act.weight(c); for (const k in c.def.tracks) { const v = this.act.sample(c, c.def.tracks[k]); if (k === 'spin') { this.spin = v; continue; } ch[k] = lerp(ch[k] || 0, v, w); } } this.yaw = this.spin === null ? damp(this.yaw, 0, 16, dt) : ((this.spin + Math.PI) % TAU + TAU) % TAU - Math.PI; return c; }
}

export class SnakeAnimator3D extends Base {
  constructor(model) { super(model, SNAKE_ACTIONS); this.phase = Math.random(); this.walkW = 0; this.side = Math.random() < 0.5 ? 1 : -1; this.root = !!this.meta.spec.root; }
  // st.still: lies like a root (or a vine) on the ground; st.wrap: wound round a leg, climbing; st.down: thrown on its back
  update(dt, st = {}) {
    const b = this.b, m = this.meta, N = m.NB; this.t += dt; const speed = st.speed || 0; this.walkW = damp(this.walkW, clamp(speed / 1.2, 0, 1), 8, dt); this.phase = (this.phase + speed * dt / (m.len * 0.62)) % 1; const ww = this.walkW;
    const sl = this.sl = damp(this.sl ?? (st.still ? 1 : 0), st.still ? 1 : 0, 9, dt), wr = this.wr = damp(this.wr || 0, st.wrap ? 1 : 0, 9, dt), dn = this.dn = damp(this.dn || 0, st.down ? 1 : 0, 8, dt), br = Math.sin(this.t * 2.3);
    const ch = { lift: lerp(0.62 + br * 0.03, 0.4, ww) * (1 - sl), back: 0, reach: 0, jaw: 0.04, tailSw: 0, str: 0, roll: 0, sway: Math.sin(this.t * 0.9) * 0.16 * (1 - ww) * (1 - sl) }; this.blend(ch, dt);
    if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.back += 0.6 * k; ch.lift += 0.2 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.6); dead = 1 - Math.pow(1 - this.deadT, 3); ch.lift *= 1 - dead; ch.jaw = lerp(ch.jaw, 0.6, dead); }
    ch.lift *= 1 - dn; const L = ch.lift * (1 - wr), back = ch.back;
    b.root.rotation.set(0, 0, 2.6 * dead + (2.7 + Math.sin(this.t * 15) * 0.2) * dn * (1 - dead) + ch.roll); b.root.position.set(0, (dead + dn * (1 - dead)) * m.R * 0.6, 0);
    b.body.position.set(0, b.body.userData.rest.y, ch.reach * m.len * 0.2 - back * m.len * 0.12); b.body.rotation.set(0, Math.sin(this.phase * TAU) * 0.16 * ww + wr * 0.4 * this.side, 0);
    // the raised part: up at n1, over at n2, the head level; drawn back into an S before a strike, straight ahead at the end of it
    const wv = Math.sin(this.phase * TAU + 0.9) * 0.2 * ww; b.n1.rotation.set(-L * 1.05 - back * 0.35 - wr * 0.5, wv + ch.sway + wr * 0.55 * this.side, 0); b.n2.rotation.set(L * 0.2 + back * 0.95 - wr * 0.2, wv * 0.8 - ch.sway * 0.4 + wr * 0.6 * this.side, 0); b.head.rotation.set(L * 0.8 - back * 0.62 + wr * 0.5 - ch.reach * 0.06, -ch.sway * 0.8 - wv, 0); b.jaw.rotation.set(ch.jaw, 0, 0);
    { const fl = Math.max(0, Math.sin(this.t * 1.3)) > 0.86 && sl < 0.5 ? 1 : 0; this.tg = damp(this.tg || 0, fl, 22, dt); b.tongue.scale.set(1, 1, 0.05 + this.tg * 1.3); b.tongue.rotation.set(Math.sin(this.t * 38) * 0.25 * this.tg, 0, 0); }
    // the coils behind: wound up when it waits, waves when it creeps, stretched when it strikes, a slack line when it plays the root
    const rest = (1 - ww) * (1 - sl) * (1 - clamp(ch.str, 0, 1)) * (1 - dead) * (1 - dn * 0.6), wave = ww * (1 - clamp(ch.str, 0, 1) * 0.8);
    for (let i = 1; i <= N; i++) { const s = b['s' + i], k = i / N; let y = rest * this.side * (0.5 + 0.34 * k) + wave * Math.sin(this.phase * TAU - i * 0.95) * 0.52 + ch.tailSw * 0.36 * (0.5 + k) + sl * Math.sin(i * 1.7 + 0.6) * 0.24 + dn * Math.sin(this.t * 14 + i) * 0.3 + dead * Math.sin(i * 2.1) * 0.25; let x = 0; if (wr > 0.01) { y = lerp(y, this.side * m.sl / 0.27, wr); x = 0.16 * wr; } s.rotation.set(x, y, 0); }
  }
}

// ---------------------------------------------------------------- trees
// bend: the trunk leans forward, tw: it turns, side: it leans sideways; R1 L1: the arms forward / up, Ro Lo: away from the side, R2 L2: elbows,
// R3 L3: wrists; lid: 1 = eyes wide open; shake: the crown trembles
export const TREE_ACTIONS = {
  t_roots: { phased: true, events: { hit: 1.15 }, tracks: { bend: [[0, 0], [0.6, -0.12], [1, -0.16, 1], [1.15, 0.3, 4], [2.2, 0.26], [3, 0]], R1: [[0, 0.2], [1, 2.5, 1], [1.15, 0.62, 4], [2.2, 0.6], [3, 0.2]], L1: [[0, 0.2], [1, 2.5, 1], [1.15, 0.62, 4], [2.2, 0.6], [3, 0.2]], R2: [[0, 0.5], [1, 0.9], [1.15, 0.1, 4], [2.2, 0.15], [3, 0.5]], L2: [[0, 0.5], [1, 0.9], [1.15, 0.1, 4], [2.2, 0.15], [3, 0.5]], R3: [[0, 0], [1, 1.2], [1.15, -0.3, 4], [2.2, -0.3], [3, 0]], L3: [[0, 0], [1.15, 0.2], [3, 0]], jaw: [[0, 0.05], [1, 0.4], [1.2, 0.15], [3, 0.05]], lid: [[0, 0.4], [0.5, 1], [2.4, 1], [3, 0.4]], shake: [[0, 0], [1.1, 0], [1.2, 1, 4], [2.2, 0.2], [3, 0]] } },
  t_mace: { phased: true, events: { hit: 1.2 }, tracks: { bend: [[0, 0], [1, -0.2, 1], [1.2, 0.42, 4], [2.2, 0.34], [3, 0]], tw: [[0, 0], [1, -0.4, 1], [1.2, 0.2, 4], [2.2, 0.15], [3, 0]], R1: [[0, 0.2], [0.5, 1.2], [1, 2.95, 1], [1.2, 0.95, 4], [2.2, 0.85], [3, 0.2]], Ro: [[0, 0.2], [1, 0.1], [1.2, 0.0], [3, 0.2]], R2: [[0, 0.5], [1, 1.1], [1.2, 0.05, 4], [2.2, 0.1], [3, 0.5]], R3: [[0, 0], [1, 1.1, 1], [1.2, -1.15, 4], [2.2, -1.1], [3, 0]], L1: [[0, 0.2], [1, 0.9], [1.2, -0.3, 4], [3, 0.2]], Lo: [[0, 0.2], [1, 0.7], [1.2, 0.5], [3, 0.2]], jaw: [[0, 0.05], [1, 0.5], [1.3, 0.2], [3, 0.05]], lid: [[0, 0.4], [0.5, 1], [2.4, 1], [3, 0.4]], shake: [[0, 0], [1.15, 0], [1.25, 1, 4], [2, 0.2], [3, 0]] } },
  t_slam: { phased: true, events: { hit: 1.25 }, tracks: { bend: [[0, 0], [1, -0.14, 1], [1.25, 0.34, 4], [2.3, 0.28], [3, 0]], tw: [[0, 0], [1, -0.5, 1], [1.25, 0.32, 4], [2.2, 0.25], [3, 0]], side: [[0, 0], [1, 0.1], [1.25, -0.08], [3, 0]], R1: [[0, 0.2], [1, 2.9, 1], [1.25, 1.0, 4], [2.3, 0.85], [3, 0.2]], Ro: [[0, 0.2], [1, 0.45], [1.25, 0.05], [3, 0.2]], R2: [[0, 0.5], [1, 0.7], [1.25, 0.0, 4], [2.3, 0.05], [3, 0.5]], R3: [[0, 0], [1, 0.6], [1.25, -0.4, 4], [3, 0]], L1: [[0, 0.2], [1, 0.5], [1.25, -0.3], [3, 0.2]], jaw: [[0, 0.05], [1, 0.45], [1.3, 0.2], [3, 0.05]], lid: [[0, 0.4], [0.5, 0.95], [2.4, 0.9], [3, 0.4]], shake: [[0, 0], [1.2, 0], [1.3, 0.9, 4], [2.2, 0.2], [3, 0]] } },
  t_slamL: { phased: true, events: { hit: 1.25 }, tracks: { bend: [[0, 0], [1, -0.14, 1], [1.25, 0.34, 4], [2.3, 0.28], [3, 0]], tw: [[0, 0], [1, 0.5, 1], [1.25, -0.32, 4], [2.2, -0.25], [3, 0]], side: [[0, 0], [1, -0.1], [1.25, 0.08], [3, 0]], L1: [[0, 0.2], [1, 2.9, 1], [1.25, 1.0, 4], [2.3, 0.85], [3, 0.2]], Lo: [[0, 0.2], [1, 0.45], [1.25, 0.05], [3, 0.2]], L2: [[0, 0.5], [1, 0.7], [1.25, 0.0, 4], [2.3, 0.05], [3, 0.5]], L3: [[0, 0], [1, 0.6], [1.25, -0.4, 4], [3, 0]], R1: [[0, 0.2], [1, 0.5], [1.25, -0.3], [3, 0.2]], jaw: [[0, 0.05], [1, 0.45], [1.3, 0.2], [3, 0.05]], lid: [[0, 0.4], [0.5, 0.95], [2.4, 0.9], [3, 0.4]], shake: [[0, 0], [1.2, 0], [1.3, 0.9, 4], [2.2, 0.2], [3, 0]] } },
  t_spit: { phased: true, events: { release: 1.1 }, tracks: { bend: [[0, 0], [1, -0.22, 1], [1.12, 0.2, 4], [2, 0.12], [3, 0]], head: [[0, 0], [1, -0.22, 1], [1.12, 0.12, 4], [3, 0]], R1: [[0, 0.2], [1, 0.75], [1.15, 0.2], [3, 0.2]], L1: [[0, 0.2], [1, 0.75], [1.15, 0.2], [3, 0.2]], Ro: [[0, 0.2], [1, 0.75], [1.2, 0.5], [3, 0.2]], Lo: [[0, 0.2], [1, 0.75], [1.2, 0.5], [3, 0.2]], jaw: [[0, 0.05], [0.6, 0.15], [1, 0.3], [1.1, 0.85, 4], [2, 0.6], [3, 0.05]], lid: [[0, 0.4], [0.5, 1], [2.4, 0.8], [3, 0.4]] } },
  t_spore: { phased: true, events: { release: 1.05 }, tracks: { bend: [[0, 0], [1, 0.16, 1], [1.2, -0.1, 4], [2, -0.06], [3, 0]], R1: [[0, 0.2], [1, 0.4], [1.2, 1.3, 4], [2.2, 1.2], [3, 0.2]], L1: [[0, 0.2], [1, 0.4], [1.2, 1.3, 4], [2.2, 1.2], [3, 0.2]], Ro: [[0, 0.2], [1, 0.2], [1.2, 1.2, 4], [2.2, 1.1], [3, 0.2]], Lo: [[0, 0.2], [1, 0.2], [1.2, 1.2, 4], [2.2, 1.1], [3, 0.2]], jaw: [[0, 0.05], [1, 0.3], [1.1, 0.7], [2.2, 0.5], [3, 0.05]], lid: [[0, 0.4], [0.5, 1], [2.4, 0.8], [3, 0.4]], shake: [[0, 0], [0.4, 0.5], [1, 1.5], [2.1, 1.4], [3, 0]] } },
  // arms thrown wide while everybody is drawn in, then closed over the middle
  t_embrace: { phased: true, events: { pull: 0.2, hit: 1.5 }, tracks: { bend: [[0, 0], [0.2, -0.16, 1], [1, -0.2], [1.5, 0.46, 4], [2.3, 0.4], [3, 0]], R1: [[0, 0.2], [0.2, 1.5, 1], [1, 1.75], [1.5, 1.15, 4], [2.3, 1.0], [3, 0.2]], L1: [[0, 0.2], [0.2, 1.5, 1], [1, 1.75], [1.5, 1.15, 4], [2.3, 1.0], [3, 0.2]], Ro: [[0, 0.2], [0.2, 1.35, 1], [1, 1.5], [1.5, -0.25, 4], [2.3, -0.2], [3, 0.2]], Lo: [[0, 0.2], [0.2, 1.35, 1], [1, 1.5], [1.5, -0.25, 4], [2.3, -0.2], [3, 0.2]], R2: [[0, 0.5], [0.2, 0.3], [1.5, 0.7, 4], [3, 0.5]], L2: [[0, 0.5], [0.2, 0.3], [1.5, 0.7, 4], [3, 0.5]], jaw: [[0, 0.05], [0.2, 0.7], [1.5, 0.8], [2.2, 0.3], [3, 0.05]], lid: [[0, 0.4], [0.2, 1.05], [2.4, 1], [3, 0.4]], shake: [[0, 0], [0.2, 0.7], [1.4, 0.9], [1.6, 1.4], [2.4, 0.2], [3, 0]] } },
  t_roar: { phased: true, events: { hit: 1.2 }, tracks: { bend: [[0, 0], [1, 0.2], [1.3, -0.2, 1], [2.5, -0.18], [3, 0]], head: [[0, 0], [1, 0.1], [1.3, -0.25, 1], [2.5, -0.2], [3, 0]], R1: [[0, 0.2], [1, 0.5], [1.3, 2.2, 1], [2.5, 2.1], [3, 0.2]], L1: [[0, 0.2], [1, 0.5], [1.3, 2.2, 1], [2.5, 2.1], [3, 0.2]], Ro: [[0, 0.2], [1.3, 0.8], [2.5, 0.7], [3, 0.2]], Lo: [[0, 0.2], [1.3, 0.8], [2.5, 0.7], [3, 0.2]], jaw: [[0, 0.05], [1, 0.2], [1.25, 0.95], [2.4, 0.85], [3, 0.05]], lid: [[0, 0.1], [0.8, 0.3], [1.2, 1.1], [2.6, 1], [3, 0.4]], shake: [[0, 0], [1, 0.4], [1.3, 1.5], [2.5, 1.0], [3, 0]] } },
};
export class TreeAnimator3D extends Base {
  constructor(model) { super(model, TREE_ACTIONS); this.king = !!this.meta.king; this.look = 0; this.wake = 0; }
  // st.down: its roots asleep, it slumps; st.look: the bearing of the one it watches; st.asleep: before the fight
  update(dt, st = {}) {
    const b = this.b, K = this.king; this.t += dt; const t = this.t, dn = this.dn = damp(this.dn || 0, st.down ? 1 : 0, st.down ? 4 : 2.6, dt), as = this.as = damp(this.as ?? (st.asleep ? 1 : 0), st.asleep ? 1 : 0, 2, dt); this.look = damp(this.look, clamp(st.look || 0, -1.1, 1.1) * (1 - dn) * (1 - as), 2.6, dt);
    const sw = Math.sin(t * 0.72), s2 = Math.sin(t * 1.13 + 1), ch = { bend: 0.02 + sw * 0.022, tw: 0, side: s2 * 0.018, head: Math.sin(t * 0.6) * 0.04, jaw: 0.05 + Math.max(0, Math.sin(t * 0.9)) * 0.05, lid: K ? 0.75 : 0.42, shake: 0, R1: (K ? 0.28 : 0.2) + sw * 0.05, L1: 0.2 + s2 * 0.06, Ro: 0.24 + s2 * 0.03, Lo: 0.24 - sw * 0.03, R2: 0.42 + sw * 0.05, L2: 0.5 + s2 * 0.06, R3: K ? 0.34 : 0, L3: 0 };
    this.blend(ch, dt); if (this.hurtT > 0) { const k = Math.pow(this.hurtT, 1.4); ch.bend -= 0.1 * k; ch.side += 0.06 * k; ch.shake += 0.8 * k; ch.lid += 0.3 * k; this.hurtT = Math.max(0, this.hurtT - dt / 0.35); }
    const slump = Math.max(dn, as * 0.35); if (slump > 0.005) { const q = (k, v) => { ch[k] = lerp(ch[k], v, slump); }; q('bend', 0.44 + sw * 0.02); q('R1', 0.1); q('L1', 0.06); q('Ro', 0.08); q('Lo', 0.08); q('R2', 0.1); q('L2', 0.12); q('R3', K ? 0.8 : 0); q('jaw', 0.34); q('head', 0.32); } if (dn > 0.01) ch.lid = lerp(ch.lid, 0.12, dn); if (as > 0.01) ch.lid = lerp(ch.lid, -0.08, as);
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 1.6); dead = this.deadT * this.deadT * (3 - 2 * this.deadT); ch.bend = lerp(ch.bend, 0.95, dead); ch.side += 0.2 * dead; ch.lid = lerp(ch.lid, -0.1, dead); ch.R1 = lerp(ch.R1, 0.7, dead); ch.L1 = lerp(ch.L1, 0.7, dead); }
    const j = ch.shake, jx = Math.sin(t * 31) * 0.022 * j, jz = Math.sin(t * 27 + 1) * 0.026 * j; b.body.position.set(0, -0.12 * dead, 0);
    b.trunk.rotation.set(ch.bend, ch.tw + this.look * (K ? 0.75 : 0.55), ch.side + jz * 0.3); b.head.rotation.set(K ? ch.head + ch.bend * -0.35 : ch.head * 0.2, K ? this.look * 0.4 : 0, 0); b.jaw.rotation.set(K ? ch.jaw : 0, 0, 0); if (!K) b.jaw.position.y = b.jaw.userData.rest.y - ch.jaw * 0.085;
    b.crown.rotation.set(jx + sw * 0.018 - ch.bend * 0.12, 0, jz + s2 * 0.02); { this.bl = (this.bl ?? 2) - dt; if (this.bl < -0.16) this.bl = 2.4 + Math.random() * 3.5; const bk = this.bl < 0 ? Math.sin(-this.bl / 0.16 * Math.PI) : 0, o = clamp(ch.lid, -0.1, 1.1) * (1 - bk); for (const s of ['R', 'L']) b['lid' + s].rotation.set(1.62 - o * 1.55, 0, 0); }
    for (const [s, d] of [['R', -1], ['L', 1]]) { b['arm' + s].rotation.set(-ch[s + '1'], 0, d * ch[s + 'o']); b['fore' + s].rotation.set(-ch[s + '2'], 0, 0); b['hand' + s].rotation.set(-ch[s + '3'], 0, 0); }
  }
}

// ---------------------------------------------------------------- vines
export const VINE_ACTIONS = {
  v_slam: { phased: true, events: { hit: 1.2 }, tracks: { bow: [[0, 0.1], [1, -0.75, 1], [1.2, 1.55, 4], [2.1, 1.45], [3, 0.1]], curl: [[0, 0.3], [1, -0.5, 1], [1.2, 0.05, 4], [2.1, 0.1], [3, 0.3]] } },
  v_lash: { phased: true, events: { hit: 1.35 }, tracks: { spin: [[0, 0], [1, -1.1, 1], [1.7, 5.4, 1], [2.3, 6.2832], [3, 6.2832]], bow: [[0, 0.1], [1, 0.9], [1.7, 1.25], [2.3, 0.8], [3, 0.1]], curl: [[0, 0.3], [1, 0.2], [1.7, 0.05], [3, 0.3]] } },
};
export class VineAnimator3D extends Base {
  constructor(model) { super(model, VINE_ACTIONS); this.up = 0; this.sp = new Spring(26, 4); }
  update(dt, st = {}) {
    const b = this.b, n = this.meta.n; this.t += dt; this.up = Math.min(1, this.up + dt / 0.7); const ch = { bow: 0.12 + Math.sin(this.t * 0.9) * 0.1, curl: 0.32 + Math.sin(this.t * 1.3) * 0.08 }; this.blend(ch, dt); if (this.hurtT > 0) { ch.bow -= 0.5 * this.hurtT; this.hurtT = Math.max(0, this.hurtT - dt / 0.3); }
    let dead = 0; if (this.deadT >= 0) { this.deadT = Math.min(1, this.deadT + dt / 0.7); dead = this.deadT; } const e = 1 - Math.pow(1 - this.up, 3), bw = this.sp.step(ch.bow, dt), act = this.acting; b.root.position.set(0, -this.meta.height * (1 - e) * 0.98 - dead * 0.35, 0);
    for (let i = 0; i < n; i++) { const k = i / (n - 1), w = Math.sin(this.t * 1.7 - i * 0.7); b['v' + i].rotation.set((act ? ch.bow : bw) * (i < 3 ? 0.42 : 0.1) + ch.curl * k * 0.62 + w * 0.05 * (0.3 + k) + dead * 0.34, 0, (act ? 0.3 : 1) * Math.sin(this.t * 1.2 - i * 0.55) * 0.075 * (0.3 + k) + dead * 0.1 * Math.sin(i)); }
  }
}
