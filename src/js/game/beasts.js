// The ways of the beasts of 牙鳴りの草原 and its labyrinth (v0.14): what they do between their blows, and what each kind does of its own.
// - prowl: come up, go round the prey at a distance with an eye on it, close in when it sees an opening
// - soar: circle overhead, out of reach, and come down at a steady interval (the wasp)
// - flock: slow hops, drawing together on the way (the slimes)
// - hiding (grass, a leaf, a hole in the wall, the earth), hanging on to a leg, the three pups' bite, calling wolves, leaps, rushes
// An Enemy keeps its own state machine (enemy.js) and asks for these where its kind says so.
import * as THREE from 'three';
import { ENEMIES } from '../data/enemies.js';
import { clamp, wrapAngle, rand, TAU } from '../core/util.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EARTH = '#8a6a48', CEIL = 9.0; // the labyrinth's ceilings (labyrinth.js: WH)
const HIDE = {}, STATES = {}; // more hiding places and states (pasture.js)
export const WAYS_OF = { HIDE, STATES, LIE: {}, WAIT: {} }; // (LIE: what lying down in such a place does; WAIT: hidden from the start, forest.js)
const BUSY = ['attack', 'skill', 'drink', 'hurt'];
const facing = (e, p) => Math.abs(wrapAngle(e.angleTo(p) - e.face));
const say = (e, a) => { if (a.name) e.game.popText(e, a.name, a.big ? 'bigart' : 'art', 0.35 + Math.max(0, e.lift)); };

// ------------------------------------------------------------------ choosing a blow
// may a special be used now? (`when` of an attack)
export const WHEN = {
  brothers: (e) => { const b = alive(e.brood); return b.length === 3 && b.every((o) => o.state === 'chase' && !o.plan && !(o.hurtT > 0) && o.distTo(e) < 12); },
  hole: (e, p) => !!holeWay(e, p),
  roof: (e) => !!e.game.inTower,
  wolves: (e) => (e.calls || 0) < 2 && !e.game.enemies.some((o) => o.leader === e && !o.dead),
};
export const alive = (l) => (l || []).filter((o) => !o.dead && !o.remove);
// what it does next, whatever the distance is (it closes in first). A special more often than not once it is ready
export function planNext(e, p) {
  const A = e.kind.attacks, L = A.filter((a, i) => (e.cds[i] || 0) <= 0 && (!a.when || WHEN[a.when](e, p)));
  const sp = L.filter((a) => a.cd), from = sp.length && Math.random() < 0.6 ? sp : L.filter((a) => !a.cd); if (!from.length) return null;
  const a = from[Math.floor(Math.random() * from.length)]; if (a.cd) e.cds[A.indexOf(a)] = a.cd; return a;
}
// a leap or lunge as long as it has to be
const fit = (e, a, p) => (a.fit ? { ...a, lunge: clamp(e.distTo(p) + (a.pass || -(e.radius + p.radius + 0.1)), 0.8, a.lunge) } : a);
export function strike(e, a, p) { e.plan = null; if (a.how) HOW[a.how](e, a, p); else e.startAttack(fit(e, a, p)); }

// ------------------------------------------------------------------ going about
// each returns the speed to move at (along the way it faces)
export function prowl(e, dt, p, dP, seen, want) {
  const g = e.game, K = e.kind, sp = K.speed * e.speedMul; e.look = 0;
  // it watches for an opening: a turned back, a swing, a blow taken
  if (seen && dP < K.prowl + 3.5) e.atkCd -= dt * ((Math.abs(wrapAngle(p.angleTo(e) - p.face)) > 1.8 ? 0.7 : 0) + (BUSY.includes(p.state) ? 0.7 : 0));
  if (e.plan) return closeIn(e, dt, p, dP, seen, want);
  if (!seen || dP > K.prowl + 2.4) { e.turnTo(want, 7, dt); return sp; }
  if (e.atkCd <= 0 && !g.attackBusy(e)) { const a = planNext(e, p); if (a) { if (a.how) { strike(e, a, p); return 0; } e.plan = a; e.planT = 2.6; } }
  return circle(e, dt, p, dP, K.prowl, sp * (K.pace || 0.55), 6);
}
// closing in for the blow it has in mind
export function closeIn(e, dt, p, dP, seen, want) {
  const g = e.game, K = e.kind, sp = K.speed * e.speedMul;
    const a = e.plan; e.planT -= dt; e.turnTo(want, 10, dt);
    if (e.planT <= 0) { e.plan = null; e.atkCd = rand(0.3, 0.8); if (a.cd) e.cds[K.attacks.indexOf(a)] = 1.5; return 0; }
    if (seen && dP <= a.range + e.radius) {
      if (dP < (a.minRange || 0)) return -sp * 0.8;
      if (facing(e, p) < 0.45) { if (!g.attackBusy(e)) { strike(e, a, p); return 0; } e.planT -= dt * 2; }
      return 0;
    }
    return sp * 1.12;
}
// round the prey at a distance r, now one way, now the other (and back again when something is in the way)
function circle(e, dt, p, dP, r, sp, turn) {
  if (!e.side) { e.side = Math.random() < 0.5 ? -1 : 1; e.sideT = rand(2.4, 5); }
  if (e.cx !== undefined && Math.hypot(e.x - e.cx, e.z - e.cz) < e.cs * 0.35) e.stuckT = (e.stuckT || 0) + dt; else e.stuckT = 0;
  e.sideT -= dt; if (e.sideT <= 0 || e.stuckT > 0.3) { if (e.stuckT > 0.3 || Math.random() < 0.6) e.side = -e.side; e.sideT = rand(2.4, 5); e.stuckT = 0; }
  const a = Math.atan2(e.x - p.x, e.z - p.z), k = clamp((dP - r) / 1.5, -1, 1), t = (1 - Math.abs(k) * 0.6) * e.side;
  e.turnTo(Math.atan2(Math.cos(a) * t - Math.sin(a) * k, -Math.sin(a) * t - Math.cos(a) * k), turn, dt);
  e.look = wrapAngle(e.angleTo(p) - e.face); e.cx = e.x; e.cz = e.z; e.cs = sp * dt; return sp;
}
export function soar(e, dt, p, dP, seen, want) {
  const S = e.kind.soar, sp = e.kind.speed * e.speedMul; e.downT = e.downT ?? S.every * 0.7;
  if (dP < S.r + 3) e.downT -= dt;
  if (e.downT <= 0 && seen && e.lift > S.h * 0.75 && dP < S.r + 2.5 && !e.game.attackBusy(e)) { const a = planNext(e, p); if (a) { e.downT = S.every; strike(e, a, p); return 0; } }
  if (!seen || dP > S.r + 2.4) { e.turnTo(want, 7, dt); return sp; }
  return circle(e, dt, p, dP, S.r, sp * 0.72, 5);
}
// how high it flies now (above its own hovering height; below it when worn out)
export function altitude(e) { const S = e.kind.soar; if (e.openT > 0) return -0.42; if (e.dead || e.staggerT > 0 || e.state === 'lurk') return 0; if (e.cur) return (e.cur.dive && e.state === 'windup') || e.cur.high ? S.h : 0; return e.state === 'slip' ? (Math.hypot(e.slip.to[0] - e.x, e.slip.to[1] - e.z) < 3 ? 0 : S.h * 0.7) : S.h; }
// the way a slime goes: at the prey, but towards the others while it is still some way off
export function gatherWay(e, want, dP) {
  if (dP < 4) return want; let x = 0, z = 0, n = 0; for (const o of e.game.enemies) if (o !== e && !o.dead && o.kindId === e.kindId && o.distTo(e) < 13) { x += o.x; z += o.z; n++; } if (!n) return want;
  const dx = x / n - e.x, dz = z / n - e.z, l = Math.hypot(dx, dz), k = clamp((l - 1.6) / 4, 0, 1) * 0.85; if (l < 0.01) return want;
  return Math.atan2(Math.sin(want) + dx / l * k, Math.cos(want) + dz / l * k);
}
// slow hops: it only gets on while it is off the ground
export const hopPace = (e) => { const h = e.anim.hop ?? 0.4; return h >= 0.18 && h < 0.75 ? 1.75 : 0; };
// near its den a wolf strikes faster (寝床守り)
export function guardDen(e, dt) {
  const D = e.kind.den, near = Math.hypot(e.x - e.home[0], e.z - e.home[1]) < D.r, up = ['idle', 'return'].includes(e.state) === false;
  if (near !== e.denOn) { e.denOn = near; e.windMul = near ? D.quick : 1; e.recMul = near ? D.quick : 1; e.speedMul = near ? 1.18 : 1; e.denSaid = false; }
  if (!near || !up) return; if (!e.denSaid) { e.denSaid = true; say(e, D); }
  e.atkCd -= dt * 0.7; if (Math.random() < dt * 9) e.game.fx.add.spawn({ x: e.x + rand(-0.5, 0.5), y: e.y + rand(0.2, 0.9), z: e.z + rand(-0.5, 0.5), vy: rand(0.8, 1.8), life: 0.6, size: 0.22, size1: 0.04, color: [1, 0.42, 0.2], frame: 0, drag: 1 });
}

// ------------------------------------------------------------------ leaps
// where a run or leap from here along (ux, uz) comes up against something, at most `far` metres on: [x, z, stopped]
export function runTo(e, ux, uz, far, from = 1) {
  const col = e.game.area.col; if (!col) return [e.x + ux * far, e.z + uz * far, false];
  for (let s = Math.min(far, from); ; s = Math.min(far, s + 0.6)) { const x = e.x + ux * s, z = e.z + uz * s, [rx, rz] = col.resolve(x, z, e.radius * 0.8, e.y); if (Math.hypot(rx - x, rz - z) > 0.35) return [rx, rz, true]; if (s >= far) return [x, z, false]; }
}
// `over`: it aims that far past the prey, and runs into whatever stands there (a.reel: that knocks it over)
export function aimLeap(e, a, p) {
  const k = a.lead ?? 0.35, tx = p.x + (p.vx || 0) * k, tz = p.z + (p.vz || 0) * k, dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 1, col = e.game.area.col;
  e.leapFrom = [e.x, e.z]; e.liftFrom = e.lift; e.crash = false;
  if (a.over === undefined) { const m = a.far && d > a.far ? a.far / d : 1; e.leapTo = col ? col.resolve(e.x + dx * m, e.z + dz * m, e.radius, e.y) : [tx, tz]; return; }
  const [x, z, hit] = runTo(e, dx / d, dz / d, d + a.over, Math.min(2, d)); e.leapTo = [x, z]; e.crash = hit;
}
export function leapStep(e, a, dt) {
  const g = e.game; e.wt += dt; const u = clamp(e.wt / a.active, 0, 1), [x0, z0] = e.leapFrom, [x1, z1] = e.leapTo;
  e.x = x0 + (x1 - x0) * u; e.z = z0 + (z1 - z0) * u; e.lift = a.dive ? e.liftFrom * (1 - u * u) : Math.sin(u * Math.PI) * (a.lift || 3.5); if (u < 1) return;
  e.lift = 0; e.leapTo = null; const c = P3(e.x, e.y, e.z), big = e.isBoss; g.fx.ring(c, { color: '#ffb08a', r0: 0.5, r1: a.reach + 0.5, life: 0.4 }); g.fx.dust(c, big ? 18 : 7); if (big) g.shake(0.35); g.audio.play('slam', { vol: big ? 0.8 : 0.4, rate: big ? 1 : 1.35 });
  if (e.tele) { g.fx.removeTelegraph(e.tele); e.tele = null; }
  for (const p of e.victims()) if (Math.abs(p.y - e.y) < 2.6 && Math.hypot(p.x - e.x, p.z - e.z) < a.reach + p.radius && (big || g.clearLine(e, p))) e.noteHit(p.takeHit({ dmg: e.atk * a.dmg, src: e, knock: a.knock || (big ? 2.5 : 1.2), heavy: big || a.dmg >= 1.4, ground: !!a.ground, ail: a.ail }), a, p);
  if (e.state !== 'active') return; // (parried)
  e.state = 'recover'; e.wt = 0; if (a.tumble) WAYS_OF.land(e, a); if (a.ring) g.addHazard({ type: 'ring', x: e.x, y: e.y, z: e.z, r0: e.radius + 1, r1: a.ring, dur: 1.0, width: 1.1, dmg: e.atk * (a.ringDmg || 1), src: e, color: '#ff7a5a' });
  if (a.flat) { e.flatT = e.openT = a.flat; } else if (a.open) e.openT = a.open;
  if (e.crash && a.reel && !e.landed) e.reel(a.reel); e.crash = false;
}
// how fast a ball rolls here: faster down a slope, slower up it
const rollPace = (e, ux, uz) => { const H = e.game.area.heightAt; return clamp(1 - (H(e.x + ux, e.z + uz, e.y) - H(e.x - ux, e.z - uz, e.y)) * 0.8, 0.45, 1.5); };
// a straight charge: true once it is over (it ran into something, struck, or came to the end of its ground)
export function chargeStep(e, a, dt) {
  const g = e.game, x0 = e.x, z0 = e.z, ux = e.dirX(), uz = e.dirZ(), k = a.roll ? rollPace(e, ux, uz) : 1, sp = a.charge * k * dt; if (a.smash && WAYS_OF.smash) WAYS_OF.smash(e, a, ux, uz); e.moveBy(ux * sp, uz * sp);
  if (Math.random() < 0.5 || e.isBoss) g.fx.dust(P3(e.x - ux * e.radius, e.y, e.z - uz * e.radius), e.isBoss ? 2 : 1);
  if (!a.reel && !a.roll) return false; // (a.through: it tramples on over whoever stands in its way)
  const gone = (e.x - x0) * ux + (e.z - z0) * uz, B = e.bounds; e.blockT = gone < sp * 0.5 ? (e.blockT || 0) + dt : 0;
  if (e.landed && !a.through) return true; // it struck: it stops there
  if (e.blockT > 0.04 && e.wt > 0.1) { if (a.roll) e.wt = 9; else e.reel(a.reel); return true; }
  return !!B && Math.hypot(e.x - B.x, e.z - B.z) > B.r - 0.5 && (e.x - B.x) * ux + (e.z - B.z) * uz > 0; // (at the gate of its ground: it pulls up)
}

// ------------------------------------------------------------------ the specials that are more than a blow
const tallHere = (g) => (g.inTower ? g.area.lab && g.area.lab.tall : g.area.tall);
export const HOW = {
  // 草隠れ跳び: into the tall grass if there is some near, else it crouches where it is; then it leaps out and kicks
  grass(e, a, p) {
    const g = e.game, T = tallHere(g); let s = null; if (T) for (let i = 0; i < 5 && !s; i++) { const q = T.spot([e.x, e.z], 9); if (q && Math.hypot(q[0] - p.x, q[1] - p.z) > 2.6 && Math.hypot(q[0] - p.x, q[1] - p.z) < 9) s = q; }
    if (s) { e.state = 'slip'; e.slip = { to: s, t: 3, hide: { kind: 'grass', t: rand(0.9, 1.7), a } }; return; }
    g.fx.leaves(P3(e.x, e.y + 0.3, e.z), 10, 0.5); g.audio.play('rustle', { vol: 0.5 }); e.startAttack(fit(e, a, p));
  },
  // 葉隠れ針: off a little way, down on the ground, and a leaf is all there is to see
  leaf(e, a, p) {
    const h = Math.atan2(e.x - p.x, e.z - p.z) + rand(-0.9, 0.9), r = rand(6, 8), to = e.game.area.col.resolve(p.x + Math.sin(h) * r, p.z + Math.cos(h) * r, 0.6, e.y);
    e.state = 'slip'; e.slip = { to, t: 4, hide: { kind: 'leaf', t: 5, a } };
  },
  hole(e, a, p) { const w = holeWay(e, p); if (!w) return; e.state = 'slip'; e.slip = { to: [w.in.x + w.in.nx * 0.55, w.in.z + w.in.nz * 0.55], t: 3.2, hide: { kind: 'hole', t: 1.05, out: w.out, a } }; say(e, a); },
  earth(e, a) { e.state = 'dig'; e.wt = 0; e.digA = a; e.anim.play('q_dig', { windup: 0.9, active: 0.4, recover: 0.1 }); say(e, a); e.game.audio.play('rustle', { vol: 0.6, rate: 0.6 }); },
  // 兄弟噛み: the three take their places round the prey and snap at its legs in the same moment
  brothers(e, a) { const who = alive(e.brood), C = { a, who, t: 0, base: rand(0, TAU) }, n = e.kind.attacks.indexOf(a); who.forEach((o, i) => { o.cds[n] = a.cd; o.state = 'gather'; o.plan = null; o.call = C; o.callI = i; o.placed = false; }); say(e, a); e.game.audio.play('windup', { vol: 0.5, rate: 1.6 }); },
};
// ---- hiding places
export function lie(e, H) {
  const g = e.game, c = P3(e.x, e.y + 0.5, e.z); e.hide = H; e.state = 'lurk'; e.rustleT = rand(0.8, 2); e.look = 0;
  if (WAYS_OF.LIE[H.kind]) WAYS_OF.LIE[H.kind](e, H);
  else if (H.kind === 'leaf') { e.lift = 0; e.hidden = true; g.fx.leaves(c, 14, 0.5); g.audio.play('rustle', { vol: 0.4 }); if (!e.leaf) { e.leaf = leafPlant(); g.world.add(e.leaf); } e.leaf.visible = true; e.leaf.position.set(e.x, g.area.heightAt(e.x, e.z, e.y), e.z); e.leaf.rotation.y = rand(0, TAU); }
  else if (H.kind === 'grass') { g.fx.leaves(c, 12, 0.6); g.audio.play('rustle', { vol: 0.6 }); }
  else { e.hidden = e.gone = true; g.fx.dust(c, 8, H.kind === 'ambush' ? undefined : EARTH); if (H.kind === 'ambush') { g.fx.leaves(c, 36, e.scale); g.audio.play('rustle', { vol: 0.9 }); } }
}
export function unhide(e) { if (e.hide && WAYS_OF.leave) WAYS_OF.leave(e, e.hide); e.hide = null; e.hidden = e.gone = false; if (e.leaf) e.leaf.visible = false; if (e.mound) e.mound.visible = false; if (e.cage && e.cage.up) { e.lair = false; e.cage.burst(); } }
// a wasp that waits as a leaf from the start (or again, back at its place)
export function layLow(e) { if (e.kind.wait) WAYS_OF.WAIT[e.kind.wait](e); else if (e.kind.disguise) lie(e, { kind: 'leaf', t: 1e9, wait: true, a: e.kind.attacks.find((a) => a.how === 'leaf') }); }
// lying hidden in the middle of a fight (or, a leaf, until somebody comes by)
export function hidden(e, dt, p, dP, ok) {
  const g = e.game, H = e.hide; H.t -= dt; if (!ok && !H.wait) { unhide(e); e.lift = 0; e.state = e.isBoss ? 'chase' : 'return'; return; }
  switch (H.kind) {
    case 'grass': e.turnTo(e.angleTo(p), 5, dt); if (H.t <= 0 && dP < H.a.range + e.radius) { const a = H.a; unhide(e); e.spring(a); } else if (H.t < -5) { unhide(e); e.state = 'chase'; } break;
    case 'leaf': if (e.leaf) e.leaf.rotation.z = Math.sin(g.time * 1.7 + e.x) * 0.05;
      if (ok && dP < 2.5 && Math.abs(p.y - e.y) < 3) { const a = H.a; unhide(e); g.fx.leaves(P3(e.x, e.y + 0.6, e.z), 20, 0.7); g.audio.play('rustle', { vol: 0.8, rate: 1.2 }); e.state = 'idle'; e.aggro(); e.downT = e.kind.soar.every; e.startAttack({ ...a, how: null }); }
      else if (H.t <= 0) { unhide(e); g.fx.leaves(P3(e.x, e.y + 0.6, e.z), 10, 0.5); e.state = 'chase'; } break;
    case 'hole': if (H.t < 0.55 && !H.warn) { H.warn = true; const o = H.out; e.x = o.x + o.nx * 0.5; e.z = o.z + o.nz * 0.5; g.fx.dust(P3(o.x + o.nx * 0.3, o.y + 0.3, o.z + o.nz * 0.3), 10, EARTH); g.audio.play('rustle', { vol: 0.7, rate: 0.75 }); o.glow.visible = true; } // two eyes in the dark: that is where it comes out
      if (H.t <= 0) { const a = H.a; H.out.glow.visible = false; unhide(e); e.face = e.angleTo(p); e.state = 'chase'; e.startAttack(fit(e, { ...a, how: null, name: null }, p)); } break;
    case 'earth': if (Math.random() < dt * 14) g.fx.alpha.spawn({ x: p.x + rand(-1.6, 1.6), y: p.y + CEIL - 0.5, z: p.z + rand(-1.6, 1.6), vy: -1, life: 1.2, size: 0.16, size1: 0.12, color: [0.54, 0.42, 0.28], frame: 6, gravity: 9, drag: 0 });
      if (H.t <= 0) { // down through the ceiling, not on top of the prey
        let to = null; for (let i = 0; i < 12 && !to; i++) { const a = rand(0, TAU), r = rand(2.8, 4.2), [x, z] = g.area.col.resolve(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, e.radius, p.y); if (Math.hypot(x - p.x, z - p.z) > 2.2 && !g.area.col.walled(p.x, p.y + 1, p.z, x, p.y + 1, z)) to = [x, z]; }
        if (to) [e.x, e.z] = to; e.y = p.y; unhide(e); e.lift = CEIL - 1; e.vy = 0; e.state = 'drop'; e.face = e.angleTo(p); } break;
    case 'ambush': { // the guardian in the grass of its own hall: the patch behind the prey stirs, then it is there
      if (H.t < 0.8 && !H.warn) { H.warn = true; const s = behind(tallHere(g), p, e) || g.area.col.resolve(p.x - p.dirX() * 4, p.z - p.dirZ() * 4, e.radius, e.y); [e.x, e.z] = s; }
      if (H.warn && (H.r = (H.r || 0) - dt) <= 0) { H.r = 0.22; g.fx.leaves(P3(e.x, e.y + 1.1, e.z), 8, 0.8); g.audio.play('rustle', { vol: 0.8, rate: rand(0.8, 1.1) }); }
      if (H.t <= 0) { const a = H.a; unhide(e); g.fx.leaves(P3(e.x, e.y + 1, e.z), 40, e.scale); e.face = e.angleTo(p); e.state = 'chase'; e.startAttack(a); } break; }
    default: HIDE[H.kind](e, dt, p, dP);
  }
}
// the patch of grass that lies most behind the prey's back
function behind(T, p, e) { if (!T) return null; let best = null, bs = -1e9; for (const q of T.patches) { const d = Math.hypot(q.c[0] - p.x, q.c[1] - p.z); if (d < 3 || d > 24) continue; const sc = Math.abs(wrapAngle(Math.atan2(q.c[0] - p.x, q.c[1] - p.z) - p.face)) * 6 - Math.abs(d - 8) * 0.5; if (sc > bs) { bs = sc; best = q.c; } } return best ? e.game.area.col.resolve(best[0], best[1], e.radius, e.y) : null; }
// off to the nearest patch, to vanish in it (a.after: what follows the leap out of it)
export function stalk(e, a) {
  const T = tallHere(e.game), L = T ? [...T.patches].sort((q, r) => Math.hypot(q.c[0] - e.x, q.c[1] - e.z) - Math.hypot(r.c[0] - e.x, r.c[1] - e.z)) : []; const H = { kind: 'ambush', t: a.hide || 1.9, a: a.out };
  say(e, a); if (!L.length) { lie(e, H); return; } e.state = 'slip'; e.slip = { to: L[0].c, t: 2.6, hide: H, k: 2.2 };
}

// ------------------------------------------------------------------ the states of their own; returns the speed to move at
export function wild(e, dt, p, dP, ok) {
  const g = e.game, K = e.kind;
  switch (e.state) {
    case 'reface': // it struck at nothing, and has to turn about slowly: now is the time to strike
      e.wt += dt; if (e.wt < 0.28 && !e.landed && !K.soar) { const s = 3.4 * (1 - e.wt / 0.28) * dt; e.moveBy(e.dirX() * s, e.dirZ() * s); if (Math.random() < 0.4) g.fx.dust(P3(e.x, e.y, e.z), 1); } // (it slides on a little)
      e.face += clamp(wrapAngle(e.angleTo(p) - e.face), -2.1 * dt, 2.1 * dt); if (e.wt >= K.miss) { e.state = 'chase'; e.openT = 0; e.atkCd = rand(0.9, 1.7) * e.windMul; } return 0;
    case 'slip': { // off to a hiding place
      const near = Math.max(0.7, e.radius * 0.8), S = e.slip, dx = S.to[0] - e.x, dz = S.to[1] - e.z, d = Math.hypot(dx, dz); S.t -= dt; if (!ok) { e.state = e.isBoss ? 'chase' : 'return'; return 0; }
      if (S.go && (d < Math.max(near, 0.9) || S.t <= 0)) { if (S.via && S.via.length && S.t > 0) { S.to = S.via.shift(); return K.speed; } e.slip = null; e.state = 'chase'; S.go(); return 0; }
      if (d < near) { e.slip = null; lie(e, S.hide); return 0; } if (S.t <= 0) { e.slip = null; e.state = 'chase'; return 0; }
      e.turnTo(Math.atan2(dx, dz), 11, dt); return K.speed * (S.k || 1.35); }
    case 'gather': { const C = e.call; if (C.who[0] === e) C.t += dt;
      if (!ok || C.who.some((o) => o.dead || o.remove || o.staggerT > 0)) { for (const o of C.who) if (o.state === 'gather') { o.state = 'chase'; o.atkCd = rand(0.6, 1.4); } return 0; }
      const a = C.base + e.callI * TAU / 3, [tx, tz] = g.area.col.resolve(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3, e.radius, e.y), dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz); e.placed = d < 0.8;
      if (C.who[0] === e && ((C.who.every((o) => o.placed)) || C.t > 2.4)) { for (const o of C.who) { o.call = null; o.face = o.angleTo(p); o.startAttack(fit(o, { ...C.a, how: null, name: null }, p)); } return 0; }
      if (d < 0.35) { e.turnTo(e.angleTo(p), 12, dt); return 0; } e.turnTo(Math.atan2(dx, dz), 12, dt); return K.speed * 1.35; }
    case 'latch': { // its teeth in a leg: whoever it hangs on to can hardly walk; a dodge or a blow gets it off
      const G = e.grip, off = p.state === 'dodge'; e.wt += dt; if (!ok || off || e.wt > G.t) { letGo(e, off); return 0; } if (G.wrap) { WAYS_OF.coil(e, p); if (p.applySlow) p.applySlow(G.k, 0.3, 'ヘビに巻き付かれた'); return 0; }
      const r = e.radius + p.radius + 0.02; [e.x, e.z] = g.area.col.resolve(p.x + Math.sin(G.a) * r, p.z + Math.cos(G.a) * r, e.radius * 0.6, e.y); e.face = e.angleTo(p); if (p.applySlow) p.applySlow(G.k, 0.3); return 0; }
    case 'dig': { e.wt += dt; const s = clamp((e.wt - 0.55) / 0.6, 0, 1); e.lift = -s * (e.height + 0.2); if (Math.random() < dt * 30) g.fx.dust(P3(e.x + e.dirX() * 0.5, e.y + 0.1, e.z + e.dirZ() * 0.5), 2, EARTH);
      if (e.wt >= 1.2) { const a = e.digA; if (a.under) { lie(e, { kind: 'mound', t: a.under, a }); e.lift = 0; return 0; } lie(e, { kind: 'earth', t: 0.7 + a.clods * 0.62, a }); e.lift = 0; for (let i = 0; i < a.clods; i++) g.addHazard({ type: 'burst', delay: 0.2 + i * 0.62, r: 1.5, windup: 0.95, dmg: e.atk * a.dmg, soft: true, fall: CEIL, src: e, color: EARTH }); } return 0; }
    case 'drop': e.vy -= 30 * dt; e.lift += e.vy * dt; if (e.lift <= 0) { e.lift = 0; e.vy = 0; const c = P3(e.x, e.y + 0.1, e.z); g.fx.dust(c, 16, EARTH); g.fx.burst(c, { n: 10, color: EARTH, speed: 5, size: 0.24, frame: 7, gravity: 14, vy: 4, life: 0.7, alpha: true }); g.audio.play('slam', { vol: 0.45, rate: 1.3 }); e.state = 'reface'; e.wt = 0; e.openT = K.miss; } return 0;
    case 'heel': e.wt += dt; e.turnTo(e.angleTo(p), 9, dt); if (e.wt > e.heelT) { const a = K.attacks.find((q) => q.anim === 'q_hop') || K.attacks[0]; e.state = 'chase'; e.startAttack({ ...a, lunge: clamp(dP - 1, 1, 7) }); } return 0;
    default: if (STATES[e.state]) return STATES[e.state](e, dt, p, dP, ok);
  }
  return 0;
}
export function latch(e, a, p) { e.state = 'latch'; e.wt = 0; e.grip = { t: a.latch, k: a.slow[0], a: Math.atan2(e.x - p.x, e.z - p.z), wrap: a.wrap }; e.gripFace = null; e.anim.stop(); if (e.tele) { e.game.fx.removeTelegraph(e.tele); e.tele = null; } }
export function letGo(e, thrown) { e.grip = null; e.plan = null; e.cur = null; e.state = 'chase'; e.atkCd = rand(1.2, 2); if (thrown) { e.staggerT = 0.9; e.state = 'stagger'; } }

// ------------------------------------------------------------------ calling others
// `a.call` = [kind, how many]; those called go for whoever the caller goes for
export function callPack(e, a) {
  const g = e.game, [id, n] = a.call, K = ENEMIES[id], out = []; e.calls = (e.calls || 0) + 1;
  for (let i = 0; i < n; i++) {
    const h = e.face + (i - (n - 1) / 2) * 1.25 + (e.isBoss ? Math.PI : 0), r = e.radius + 1.9, [x, z] = g.area.col.resolve(e.x + Math.sin(h) * r, e.z + Math.cos(h) * r, K.radius, e.y);
    const o = g.spawnEnemy(K, Math.max(1, e.lv - (e.isBoss ? 3 : 1)), x, z, { id, minion: true, y: e.y }); o.leader = e; o.face = e.face; o.state = 'chase'; o.alertT = 1; o.atkCd = rand(0.8, 1.6) + i * 0.4; o.prey = e.prey; o.preyT = e.preyT; out.push(o); g.fx.dust(P3(x, o.y + 0.2, z), 8); g.fx.leaves(P3(x, o.y + 0.6, z), 8, 0.6);
  }
  g.audio.play('roar', { rate: e.isBoss ? 1.15 : 1.5, vol: 0.7 }); return out;
}
// 王の露払い: after its howl the guard leaps first and the two it called come right behind
export function leadOn(e, a, p) { e.game.enemies.filter((o) => o.leader === e && !o.dead).forEach((o, i) => { o.plan = null; o.state = 'heel'; o.wt = 0; o.heelT = a.lead.windup * 0.45 + 0.18 * (i + 1); }); e.startAttack(fit(e, a.lead, p)); }
// one prey among those who fight it (the player and the companions near): the caller and all it called go for that one alone
export function singleOut(e, sec) {
  const g = e.game, L = [g.player, ...(g.party || []).filter((c) => !c.dead && c.distTo(e) < 35 && Math.abs(c.y - e.y) < 3)], p = L[Math.floor(Math.random() * L.length)]; e.prey = p; e.preyT = sec;
  if (e.mark) g.fx.removeTelegraph(e.mark); e.mark = g.fx.telegraph({ kind: 'circle', r: 1.15, x: p.x, y: p.y, z: p.z, dur: sec, color: 0xffc040, follow: () => ({ x: p.x, y: p.y, z: p.z }) });
  g.ui.toast(p === g.player ? '群狼があなたに狙いを定めた！' : `群狼が${p.name}に狙いを定めた！`, 'warn'); return p;
}

// ------------------------------------------------------------------ holes in the labyrinth's walls, dens
const mats = {}; const M = (c, o) => mats[c] || (mats[c] = new THREE.MeshToonMaterial({ color: c, ...o }));
// some holes round a place, low in the walls about it: [{ x, z, y, nx, nz (away from the wall), glow }]
export function holesAt(g, x, z, y) {
  const lab = g.area.lab, col = g.area.col; lab.holes = lab.holes || []; const mine = []; if (lab.holes.filter((h) => Math.abs(h.y - y) < 2 && Math.hypot(h.x - x, h.z - z) < 9).length > 2) return;
  const cast = (a) => col.raycast(x, y + 1, z, Math.sin(a), 0, Math.cos(a), 12);
  for (let i = 0; i < 20 && mine.length < 5; i++) {
    const a = i * 2.39996, d = cast(a), d1 = cast(a - 0.05), d2 = cast(a + 0.05); if (d < 1.8 || d > 11 || d1 > 11.5 || d2 > 11.5) continue;
    const at = (b, r) => [x + Math.sin(b) * r, z + Math.cos(b) * r], [ax, az] = at(a - 0.05, d1), [bx, bz] = at(a + 0.05, d2), [hx, hz] = at(a, d), tl = Math.hypot(bx - ax, bz - az); if (tl > d * 0.3 || tl < 0.02) continue;
    let nx = (bz - az) / tl, nz = -(bx - ax) / tl; if ((x - hx) * nx + (z - hz) * nz < 0) { nx = -nx; nz = -nz; } if (Math.hypot((ax + bx) / 2 - hx, (az + bz) / 2 - hz) > 0.12) continue; // (a corner)
    const L = [...lab.holes, ...mine]; if (L.some((h) => Math.abs(h.y - y) < 2 && Math.hypot(h.x - hx, h.z - hz) < 3.4)) continue;
    const [fx, fz] = col.resolve(hx + nx * 0.6, hz + nz * 0.6, 0.42, y); if (Math.hypot(fx - hx - nx * 0.6, fz - hz - nz * 0.6) > 0.15) continue; // (a pillar or chest before it)
    const m = holeMesh(); m.position.set(hx, y, hz); m.rotation.y = Math.atan2(nx, nz); lab.lv[lab.levelOf(y)].add(m); mine.push({ x: hx, z: hz, y, nx, nz, mesh: m, glow: m.userData.glow });
  }
  lab.holes.push(...mine);
}
function holeMesh() {
  const g = new THREE.Group(), D = 0.2, dark = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20, 0, Math.PI), M('#140d10', { side: THREE.DoubleSide })); dark.position.z = D; g.add(dark);
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, s = 0.13 + 0.05 * Math.abs(Math.sin(i * 5.1)), m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M(i % 2 ? '#8d8172' : '#75695d')); m.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, D * 0.8); m.rotation.set(i, i * 2, 0); g.add(m); }
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07 + 0.04 * Math.abs(Math.sin(i * 3.7)), 0), M(EARTH)); m.position.set(-0.5 + i * 0.2, 0.05, 0.4 + 0.18 * Math.sin(i * 2.3)); m.rotation.set(i, i, i); g.add(m); }
  const glow = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), new THREE.MeshBasicMaterial({ color: 0xff6a4a })); e.position.set(s * 0.1, 0.2, D + 0.02); glow.add(e); } glow.visible = false; g.add(glow); g.userData.glow = glow; return g;
}
// the way through the walls: in by the hole nearest to the rat, out by one behind the prey
function holeWay(e, p) {
  const L = ((e.game.area.lab || {}).holes || []).filter((h) => Math.abs(h.y - e.y) < 1.5), col = e.game.area.col, open = (h, q) => !col.walled(q.x, q.y + 0.6, q.z, h.x + h.nx * 0.5, h.y + 0.6, h.z + h.nz * 0.5), D = (h, q) => Math.hypot(h.x - q.x, h.z - q.z);
  const a = L.filter((h) => D(h, e) < 9 && open(h, e)).sort((h, k) => D(h, e) - D(k, e))[0]; if (!a) return null;
  const off = (h) => Math.abs(wrapAngle(Math.atan2(h.x - p.x, h.z - p.z) - p.face)), b = L.filter((h) => h !== a && D(h, p) > 1.6 && D(h, p) < 8.5 && open(h, p)).sort((h, k) => off(k) - off(h))[0]; return b ? { in: a, out: b } : null;
}
// a wolf's den: trampled straw, sticks and bones
// a spot for a beast of the labyrinth with r metres of room: off the walls and off the chests (which stand in nobody's way, so `resolve` does not know them)
export function roomFor(g, sp, r) {
  const L = g.area.lab.chests.filter((c) => Math.abs(c[2] - sp.y) < 1), m = r + 0.85; let { x, z } = sp;
  for (let i = 0; i < 8; i++) { let ok = true; for (const c of L) { const dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz); if (d < m - 0.02) { ok = false; const a = d > 0.05 ? Math.atan2(dx, dz) + i * 0.3 : i; x = c[0] + Math.sin(a) * m; z = c[1] + Math.cos(a) * m; } } [x, z] = g.area.col.resolve(x, z, r, sp.y); if (ok) break; }
  return { ...sp, x, z };
}
export function denAt(g, x, z, y) {
  const lab = g.area.lab, K = Math.round(x) + ',' + Math.round(z) + ',' + Math.round(y); lab.dens = lab.dens || {}; if (lab.dens[K]) return;
  const d = new THREE.Group(), R = (i, k = 0) => { const n = Math.sin(i * 91.7 + k * 37.3) * 9973; return n - Math.floor(n); };
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.1, 22), M('#7d6238')); bed.position.y = 0.05; d.add(bed);
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU * 2 + R(i) * 0.4, r = 1.2 + 0.24 * R(i, 1), m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.75 + 0.5 * R(i, 2), 5), M(['#b8954e', '#9a7a3e', '#6a4c30', '#cbab62'][i % 4])); m.position.set(Math.sin(a) * r, 0.1 + 0.22 * R(i, 3), Math.cos(a) * r); m.rotation.set(1.45 + 0.35 * (R(i, 4) - 0.5), 0, a + 1.57 + (R(i, 5) - 0.5) * 0.9, 'ZYX'); m.rotation.set(0, a, 1.4 + 0.4 * (R(i, 4) - 0.5)); d.add(m); }
  for (let i = 0; i < 4; i++) { const b = new THREE.Group(), s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 7), M('#efe5cc')); b.add(s); for (const y1 of [-0.21, 0.21]) for (const x1 of [-0.035, 0.035]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#efe5cc')); q.position.set(x1, y1, 0); b.add(q); } const a = i * 1.9 + 0.4; b.position.set(Math.sin(a) * 0.65, 0.14, Math.cos(a) * 0.65); b.rotation.set(1.5, 0, a * 2.3); d.add(b); }
  d.position.set(x, y, z); d.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); lab.lv[lab.levelOf(y)].add(d); lab.dens[K] = d;
}
// what the wasp turns into: a little plant with a few broad leaves
let _leafGeo = null;
function leafPlant() {
  if (!_leafGeo) {
    const pos = [], col = [], idx = [], c0 = new THREE.Color('#5f9e3c'), c1 = new THREE.Color('#a6dd6c'), c = new THREE.Color();
    for (let i = 0; i < 7; i++) { const a = i * 2.4, L = 0.62 + 0.16 * Math.sin(i * 3.1), W = 0.17, up = i < 3 ? 1.1 : 0.55, n0 = pos.length / 3, N = 9;
      for (let u = 0; u <= N; u++) for (const v of [-1, 0, 1]) { const t = u / N, w = W * Math.pow(Math.sin(Math.PI * Math.min(0.99, 0.04 + t * 0.95)), 0.8) * v, r = 0.05 + t * L, y = 0.06 + Math.sin(t * 1.9) * L * up * 0.75 - Math.abs(v) * 0.05; pos.push(Math.sin(a) * r + Math.cos(a) * w, y, Math.cos(a) * r - Math.sin(a) * w); c.copy(c0).lerp(c1, 0.25 + t * 0.55 + (v ? 0 : 0.2)); col.push(c.r, c.g, c.b); }
      for (let u = 0; u < N; u++) for (let v = 0; v < 2; v++) { const k = n0 + u * 3 + v; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); } }
    _leafGeo = new THREE.BufferGeometry(); _leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); _leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); _leafGeo.setIndex(idx); _leafGeo.computeVertexNormals();
  }
  const m = new THREE.Mesh(_leafGeo, M('#ffffff', { vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; const g = new THREE.Group(); g.add(m); return g;
}
