// Floor guardians: pattern-based bosses with telegraphed moves, special mechanics and an enraged second phase.
import * as THREE from 'three';
import { Enemy } from './enemy.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { killExp } from '../data/levels.js';
import { clamp, rand, wrapAngle } from '../core/util.js';
import { afterimage3D } from '../model/fx3d.js';

const M = {
  beast: {
    bite: { anim: 'q_bite', range: 5.2, windup: 0.55, active: 0.22, recover: 0.55, dmg: 1.0, shape: 'arc', arc: 80, reach: 2.4, lunge: 2.2, w: 3 },
    claw: { anim: 'q_swipe', range: 5.2, windup: 0.72, active: 0.2, recover: 0.7, dmg: 1.2, shape: 'arc', arc: 130, reach: 3.0, w: 2 },
    pounce: { anim: 'q_pounce', special: 'leap', range: 18, minRange: 5, windup: 0.85, active: 0.55, recover: 0.75, dmg: 1.5, reach: 3.4, heavy: true, w: 2, cd: 5 },
    charge: { anim: 'q_charge', range: 22, minRange: 7, windup: 1.0, active: 0.85, recover: 1.0, dmg: 1.4, shape: 'line', charge: 22, heavy: true, w: 2, cd: 6 },
    howl: { anim: 'q_howl', special: 'summon', summon: 'wolf', count: 2, windup: 0.5, active: 1.3, recover: 0.5 },
    frenzy: { special: 'combo', seq: ['pounce', 'pounce', 'pounce'], phase: 2, w: 2, cd: 11, range: 20 },
    enrage: { anim: 'q_howl', windup: 0.4, active: 1.4, recover: 0.4 },
  },
  golem: {
    punch: { anim: 'e_punch', range: 5.8, windup: 0.85, active: 0.2, recover: 0.8, dmg: 1.2, shape: 'arc', arc: 70, reach: 4.0, lunge: 1.0, w: 3 },
    slam: { anim: 'e_slam', range: 6.5, windup: 1.2, active: 0.25, recover: 1.7, dmg: 1.6, shape: 'circle', reach: 4.0, offset: 2.8, heavy: true, w: 3 },
    quake: { anim: 'e_slam', special: 'shock', range: 13, windup: 1.3, active: 0.2, recover: 1.2, dmg: 1.3, r1: 13, unblockable: true, w: 2, cd: 7 },
    rocks: { anim: 'e_throw', special: 'fan', projectile: 'rock', count: 3, range: 26, minRange: 6, windup: 0.9, active: 0.2, recover: 0.8, dmg: 1.0, w: 2, cd: 5 },
    pillars: { anim: 'e_roar', special: 'pillars', count: 6, range: 40, windup: 0.8, active: 2.8, recover: 0.6, dmg: 1.4, reach: 2.3, phase: 2, w: 3, cd: 9 },
    enrage: { anim: 'e_roar', windup: 0.4, active: 1.4, recover: 0.4 },
  },
  knight: {
    slash: { anim: 'e_slash', range: 5.2, windup: 0.7, active: 0.15, recover: 0.6, dmg: 1.1, shape: 'arc', arc: 100, reach: 3.2, lunge: 1.2, w: 3 },
    slashQ: { anim: 'e_slash', range: 6, windup: 0.5, active: 0.15, recover: 0.25, dmg: 1.0, shape: 'arc', arc: 100, reach: 3.2, lunge: 1.4 },
    sweepQ: { anim: 'e_sweep', range: 6, windup: 0.55, active: 0.2, recover: 0.25, dmg: 1.1, shape: 'circle', reach: 3.6 },
    stabQ: { anim: 'e_stab', range: 6, windup: 0.5, active: 0.18, recover: 0.7, dmg: 1.2, shape: 'arc', arc: 50, reach: 4.0, lunge: 3.0 },
    combo3: { special: 'combo', seq: ['slashQ', 'sweepQ', 'stabQ'], range: 5.5, w: 3, cd: 6 },
    dash: { anim: 'e_stab', range: 18, minRange: 6, windup: 0.8, active: 0.5, recover: 0.8, dmg: 1.3, shape: 'line', charge: 24, heavy: true, w: 2, cd: 5 },
    wave: { anim: 'e_sweep', special: 'fan', projectile: 'wave', count: 1, range: 22, minRange: 5, windup: 0.8, active: 0.2, recover: 0.7, dmg: 1.1, w: 2, cd: 4 },
    summon: { anim: 'e_roar', special: 'summon', summon: 'skeleton', count: 2, windup: 0.5, active: 1.2, recover: 0.5 },
    teleport: { special: 'teleport', range: 40, phase: 2, w: 2, cd: 8, then: 'slashQ' },
    nova: { anim: 'e_roar', range: 9, windup: 1.6, active: 0.2, recover: 1.2, dmg: 1.7, shape: 'circle', reach: 7.5, unblockable: true, phase: 2, w: 1, cd: 11 },
    enrage: { anim: 'e_roar', windup: 0.4, active: 1.4, recover: 0.4 },
  },
  slime: {
    tackle: { anim: 'b_tackle', range: 6, windup: 0.7, active: 0.3, recover: 0.7, dmg: 1.1, shape: 'arc', arc: 80, reach: 3.0, lunge: 4, w: 3 },
    leap: { anim: 'b_slam', special: 'leap', range: 20, minRange: 4, windup: 0.9, active: 0.6, recover: 0.9, dmg: 1.5, reach: 4.2, heavy: true, w: 3, cd: 4 },
    quake: { anim: 'b_slam', special: 'shock', range: 12, windup: 1.2, active: 0.2, recover: 1.0, dmg: 1.2, r1: 12, unblockable: true, w: 2, cd: 7 },
    split: { anim: 'b_slam', special: 'summon', summon: 'slime_blue', count: 3, windup: 0.6, active: 0.6, recover: 0.6 },
    enrage: { anim: 'b_slam', windup: 0.4, active: 1.0, recover: 0.4 },
  },
};
// v4.2 (floor 50): the ancient dragon (floor guardian) and the ice-core dragon (the snowfield's area boss)
M.dragon = {
  bite: { anim: 'q_bite', range: 6.5, windup: 0.6, active: 0.22, recover: 0.6, dmg: 1.1, shape: 'arc', arc: 70, reach: 3.6, lunge: 2.4, w: 3 },
  claw: { anim: 'q_swipe', range: 6, windup: 0.75, active: 0.2, recover: 0.7, dmg: 1.25, shape: 'arc', arc: 130, reach: 3.8, w: 3 },
  tail: { anim: 'q_tail', range: 7, windup: 0.85, active: 0.45, recover: 0.8, dmg: 1.3, shape: 'circle', reach: 6.0, heavy: true, w: 2, cd: 5 },
  breath: { anim: 'q_breath', special: 'breath', range: 15, minRange: 3, windup: 1.15, active: 0.9, recover: 0.9, dmg: 1.5, shape: 'arc', arc: 55, reach: 13, color: '#ffe6a8', track: false, w: 2, cd: 6 },
  soar: { anim: 'q_soar', special: 'leap', range: 24, minRange: 8, windup: 0.95, active: 0.75, recover: 0.95, dmg: 1.6, reach: 5.0, lift: 7, heavy: true, w: 2, cd: 7 },
  quake: { anim: 'q_rear', special: 'shock', range: 14, windup: 1.3, active: 0.2, recover: 1.2, dmg: 1.35, r1: 15, unblockable: true, color: '#ffcf8a', w: 2, cd: 8 },
  pillars: { anim: 'q_howl', special: 'pillars', count: 7, range: 40, windup: 0.8, active: 3.0, recover: 0.6, dmg: 1.4, reach: 2.4, color: '#ffcf8a', phase: 2, w: 3, cd: 9 },
  summon: { anim: 'q_howl', special: 'summon', summon: 'frost_lizard', count: 2, windup: 0.5, active: 1.3, recover: 0.5 },
  frenzy: { special: 'combo', seq: ['bite', 'claw', 'tail'], phase: 2, w: 2, cd: 10, range: 7 },
  enrage: { anim: 'q_howl', windup: 0.4, active: 1.4, recover: 0.4 },
};
M.icedragon = {
  ...M.dragon,
  breath: { ...M.dragon.breath, color: '#bfeaff', dmg: 1.4 },
  shards: { anim: 'q_breath', special: 'fan', projectile: 'ice', count: 5, range: 24, minRange: 5, windup: 0.85, active: 0.2, recover: 0.75, dmg: 0.9, w: 2, cd: 5 },
  quake: { ...M.dragon.quake, color: '#9fe0ff' },
  pillars: { ...M.dragon.pillars, count: 6, color: '#9fe0ff' },
  summon: { ...M.dragon.summon, summon: 'silver_elemental' },
};
// v0.11 (floor 1): ガルヴォルグ rends with its long fangs and, once enraged, hurls claw waves; ザ・グリーン・ボア gores, stamps and
// charges again and again; ウルフ・オブ・メドウ vanishes into the grass and comes out behind its prey. (q: only used inside a sequence)
M.fang = {
  ...M.beast,
  bite: { ...M.beast.bite, w: 2 },
  jawQ: { anim: 'q_bite', range: 7, windup: 0.42, active: 0.2, recover: 0.2, dmg: 0.85, shape: 'arc', arc: 85, reach: 2.6, lunge: 2.6, q: true },
  rendQ: { anim: 'q_maul', range: 8, windup: 0.7, active: 0.25, recover: 1.1, dmg: 1.45, shape: 'circle', reach: 3.6, offset: 2.0, heavy: true, q: true },
  rend: { special: 'combo', seq: ['jawQ', 'jawQ', 'rendQ'], range: 6, w: 3, cd: 8 },
  claws: { anim: 'q_swipe', special: 'fan', projectile: 'wave', color: '#ff7a5a', count: 1, range: 22, minRange: 5, windup: 0.8, active: 0.2, recover: 0.75, dmg: 1.05, phase: 2, w: 2, cd: 5 },
  howl: { ...M.beast.howl, summon: 'bite_wolf' },
};
M.boar = {
  tusk: { anim: 'q_bite', range: 5, windup: 0.6, active: 0.22, recover: 0.65, dmg: 1.0, shape: 'arc', arc: 95, reach: 2.6, lunge: 1.8, w: 3 },
  gore: { anim: 'q_gore', range: 5, windup: 0.85, active: 0.22, recover: 0.85, dmg: 1.35, shape: 'arc', arc: 75, reach: 3.2, lunge: 1.6, heavy: true, w: 2, cd: 3 },
  charge: { anim: 'q_charge', range: 24, minRange: 6, windup: 1.05, active: 0.95, recover: 1.1, dmg: 1.45, shape: 'line', charge: 21, heavy: true, w: 3, cd: 5 },
  stomp: { anim: 'q_rear', special: 'shock', range: 11, windup: 1.2, active: 0.2, recover: 1.2, dmg: 1.15, r1: 11, unblockable: true, color: '#a8e070', w: 2, cd: 8 },
  chargeQ: { anim: 'q_charge', range: 40, windup: 0.62, active: 0.8, recover: 0.3, dmg: 1.2, shape: 'line', charge: 21, heavy: true, q: true },
  rampage: { special: 'combo', seq: ['chargeQ', 'chargeQ', 'chargeQ'], phase: 2, range: 26, minRange: 4, w: 2, cd: 12 },
  enrage: { anim: 'q_rear', windup: 0.5, active: 0.9, recover: 0.5 },
};
M.meadow = {
  bite: { anim: 'q_bite', range: 4.8, windup: 0.5, active: 0.2, recover: 0.5, dmg: 0.95, shape: 'arc', arc: 80, reach: 2.3, lunge: 2.2, w: 3 },
  claw: { anim: 'q_swipe', range: 4.8, windup: 0.66, active: 0.2, recover: 0.65, dmg: 1.1, shape: 'arc', arc: 130, reach: 2.8, w: 2 },
  pounce: { anim: 'q_pounce', special: 'leap', range: 17, minRange: 4.5, windup: 0.75, active: 0.5, recover: 0.7, dmg: 1.3, reach: 3.0, heavy: true, w: 2, cd: 4 },
  gale: { anim: 'q_tail', special: 'fan', projectile: 'leaf', count: 5, range: 20, minRange: 5, windup: 0.8, active: 0.35, recover: 0.7, dmg: 0.6, w: 2, cd: 6 },
  hide: { special: 'teleport', range: 30, w: 2, cd: 9, then: 'biteQ', leaves: true },
  biteQ: { anim: 'q_bite', range: 7, windup: 0.5, active: 0.2, recover: 0.6, dmg: 1.1, shape: 'arc', arc: 80, reach: 2.4, lunge: 2.6, q: true },
  dance: { special: 'combo', seq: ['pounce', 'pounce', 'claw'], phase: 2, range: 17, w: 2, cd: 11 },
  howl: { anim: 'q_howl', special: 'summon', summon: 'bite_wolf', count: 2, windup: 0.5, active: 1.3, recover: 0.5 },
  enrage: { anim: 'q_howl', windup: 0.4, active: 1.4, recover: 0.4 },
};
M.final = { ...M.knight, quake: { ...M.golem.quake, anim: 'e_slam' }, pillars: { ...M.golem.pillars, anim: 'e_roar' }, orbs: { anim: 'e_throw', special: 'fan', projectile: 'orb', count: 5, range: 24, minRange: 4, windup: 0.8, active: 0.2, recover: 0.7, dmg: 0.8, w: 2, cd: 5 } };

export class Boss extends Enemy {
  constructor(game, fb, o = {}) {
    const base = BOSSES[fb.type] || BOSSES.knight_boss;
    const kind = { name: fb.name, cast: fb.type, hp: fb.hp, atk: base.atk, def: base.def, speed: base.speed, radius: base.radius, poise: base.poise, aggro: 60, exp: 1, cr: 1, scale: fb.scale, attacks: [] };
    super(game, kind, fb.lv, { x: o.x, z: o.z, hp: fb.hp, hue: fb.variant ? game.floorDef.variantHue : 0, hueKey: 'boss' + game.floorN });
    this.isBoss = true; this.fb = fb; this.ai = fb.final ? 'final' : fb.ai; this.moves = M[this.ai] || M.knight;
    this.radius = base.radius * (fb.scale / 2.5);
    this.maxHp = this.hp = fb.hp; this.exp = Math.round(killExp(fb.lv) * 18 * (fb.expMul || 1)); this.cr = Math.round((4 + 2.2 * fb.lv) * 25 * (fb.expMul || 1));
    this.phase = 1; this.queue = []; this.summoned = { a: false, b: false }; this.arena = o.arena; this.lift = 0; this.vanish = 0;
    this.state = 'dormant';
  }
  wake() { this.state = 'chase'; this.atkCd = 1.2; }
  roarAnim() { return ['beast', 'dragon', 'icedragon', 'fang', 'meadow'].includes(this.ai) ? 'q_howl' : this.ai === 'boar' ? 'q_rear' : this.ai === 'slime' ? 'b_slam' : 'e_roar'; }
  chooseAttack(d) {
    if (this.queue.length) return this.moves[this.queue.shift()];
    const hpK = this.hp / this.maxHp;
    // scripted moments
    if (this.phase === 1 && hpK <= 0.5) { this.phase = 2; this.speedMul = 1.18; this.windMul = 0.85; this.game.onBossPhase(this); return { ...this.moves.enrage, _enrage: true }; }
    const sm = this.moves.howl || this.moves.summon || this.moves.split;
    if (sm && ((!this.summoned.a && hpK < 0.7) || (!this.summoned.b && hpK < 0.35))) { if (!this.summoned.a) this.summoned.a = true; else this.summoned.b = true; return sm; }
    const list = Object.entries(this.moves).filter(([k, m]) => !['enrage', 'howl', 'summon', 'split', 'slashQ', 'sweepQ', 'stabQ'].includes(k) && !m.q && (m.phase || 1) <= this.phase && (this.cds[k] || 0) <= 0 && d <= (m.range || 6) + this.radius && d >= (m.minRange || 0));
    if (!list.length) return null;
    let tot = list.reduce((s, [, m]) => s + (m.w || 1), 0), x = Math.random() * tot;
    for (const [k, m] of list) { x -= (m.w || 1); if (x <= 0) { if (m.cd) this.cds[k] = m.cd; if (m.special === 'combo') { this.queue = m.seq.slice(1); return this.moves[m.seq[0]]; } return m; } }
    return null;
  }
  startAttack(a) {
    const g = this.game, p = this.playerRef();
    if (a.special === 'teleport') { this.cur = { ...a, windup: 0.45, active: 0.25, recover: 0.05 }; this.state = 'windup'; this.wt = 0; this.tp = true; if (a.leaves) { g.audio.play('rustle', { vol: 0.9 }); g.fx.leaves(new THREE.Vector3(this.x, this.y + 0.8, this.z), 40, this.scale); } else g.audio.play('magic', { rate: 0.6 }); return; }
    if (a._enrage) { this.invulnT = 1.6; }
    super.startAttack(a);
    if (a.special === 'leap' && p) {
      this.leapFrom = [this.x, this.z];
      const tx = p.x + p.vx * 0.35, tz = p.z + p.vz * 0.35; const [cx, cz] = g.area.col ? g.area.col.resolve(tx, tz, this.radius) : [tx, tz];
      this.leapTo = [cx, cz];
      this.tele = g.fx.telegraph({ kind: 'circle', r: a.reach, x: cx, y: g.area.heightAt(cx, cz, this.y), z: cz, dur: a.windup * this.windMul, color: 0xff3b3b });
    }
    if (a.special === 'shock') { const self = this; this.tele = g.fx.telegraph({ kind: 'circle', r: 3.5, x: this.x, y: this.y, z: this.z, dur: a.windup * this.windMul, follow: () => ({ x: self.x, y: self.y, z: self.z }), color: 0xff2a6a }); }
    if (a._enrage) { g.fx.ring(new THREE.Vector3(this.x, this.y, this.z), { color: '#ff5a5a', r0: 1, r1: 12, life: 0.8 }); g.audio.play('roar'); g.shake(0.4); }
    if (a.special === 'summon') g.audio.play('roar', { rate: 1.15, vol: 0.7 });
  }
  beginActive() {
    const g = this.game, a = this.cur;
    if (this.tp) { // reappear behind the player
      const p = this.playerRef(); this.tp = false;
      if (p) { const bx = p.x - p.dirX() * 3.6, bz = p.z - p.dirZ() * 3.6; const [rx, rz] = g.area.col ? g.area.col.resolve(bx, bz, this.radius) : [bx, bz]; this.x = rx; this.z = rz; this.face = this.angleTo(p); }
      if (a.leaves) { g.fx.leaves(new THREE.Vector3(this.x, this.y + 0.8, this.z), 40, this.scale); g.audio.play('rustle', { vol: 1, rate: 1.15 }); } else g.fx.deathMotes(new THREE.Vector3(this.x, this.y + 1, this.z), '#c77dff', 30, 1.5);
      this.state = 'recover'; this.wt = 0; this.cur = { recover: 0.05 }; this.queue.unshift(a.then); this.atkCd = 0; return;
    }
    super.beginActive();
    if (a.special === 'fan') this.fireProjectiles({ ...a, count: a.projectile === 'wave' && this.phase === 2 ? 3 : a.count, projSpeed: a.projectile === 'wave' ? 11 : undefined });
    if (a.special === 'shock') g.addHazard({ type: 'ring', x: this.x, y: this.y, z: this.z, r0: this.radius + 1, r1: a.r1, dur: 1.0, width: 1.1, dmg: this.atk * a.dmg, unblockable: true, src: this, color: a.color || '#ff8a5a' });
    if (a.special === 'pillars') { for (let i = 0; i < a.count; i++) g.addHazard({ type: 'burst', delay: i * 0.42, follow: true, r: a.reach, windup: 0.85, dmg: this.atk * a.dmg, unblockable: true, src: this, color: a.color || '#ffb36b' }); }
    if (a.special === 'breath') { g.audio.play('roar', { rate: 0.7, vol: 0.8 }); g.shake(0.2); }
    if (a.special === 'summon') this.summon(a);
  }
  summon(a) {
    const g = this.game; const kind = ENEMIES[a.summon]; if (!kind) return;
    for (let i = 0; i < a.count; i++) { const ang = this.face + (i - (a.count - 1) / 2) * 1.2 + Math.PI; const x = this.x + Math.sin(ang) * (this.radius + 2.5), z = this.z + Math.cos(ang) * (this.radius + 2.5); const e = g.spawnEnemy(kind, Math.max(1, this.lv - 3), x, z, { minion: true, y: this.y }); if (e) { e.aggro(); g.fx.deathMotes(new THREE.Vector3(x, e.y + 0.5, z), '#ff9a9a', 14); } }
  }
  update(dt) {
    if (this.state === 'dormant') { this.syncPuppet(dt, { speed: 0 }); return; }
    if (this.invulnT > 0) this.invulnT -= dt;
    const a = this.cur;
    // leap movement
    if (this.state === 'active' && a && a.special === 'leap') {
      this.wt += dt; const u = clamp(this.wt / a.active, 0, 1);
      this.x = this.leapFrom[0] + (this.leapTo[0] - this.leapFrom[0]) * u; this.z = this.leapFrom[1] + (this.leapTo[1] - this.leapFrom[1]) * u;
      this.lift = Math.sin(u * Math.PI) * (a.lift || 3.5);
      if (u >= 1) { this.lift = 0; const c = new THREE.Vector3(this.x, this.y, this.z); this.game.fx.ring(c, { color: '#ffb08a', r0: 0.5, r1: a.reach + 0.5, life: 0.4 }); this.game.fx.dust(c, 18); this.game.shake(0.35); this.game.audio.play('slam'); if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; } const p = this.playerRef(); if (p && !p.dead && Math.hypot(p.x - this.x, p.z - this.z) < a.reach + p.radius) p.takeHit({ dmg: this.atk * a.dmg, src: this, knock: 2.5, heavy: true }); this.state = 'recover'; this.wt = 0; }
      this.syncPuppet(dt, { speed: 0 }); return;
    }
    // teleport fade
    if (this.state === 'windup' && this.tp) { this.wt += dt; this.puppet.u.uDissolve.value = clamp(this.wt / 0.35, 0, 1); if (this.wt >= a.windup) { this.beginActive(); } this.syncPuppet(dt, { speed: 0 }); return; }
    if (!this.tp && this.puppet.u.uDissolve.value > 0 && !this.dead) this.puppet.u.uDissolve.value = Math.max(0, this.puppet.u.uDissolve.value - dt * 4);
    // combos chain quickly
    if (this.state === 'recover' && this.queue.length && this.wt > Math.min(0.2, (a && a.recover) || 0.2)) { this.state = 'chase'; this.atkCd = 0; }
    if (this.state === 'active' && a && a.special === 'breath') this.breathFx(dt, a);
    if (this.slipT > 0) { const k = Math.min(dt, this.slipT); this.slipT -= dt; this.moveBy(this.slipV[0] * k, this.slipV[1] * k); }
    super.update(dt);
    if (this.phase === 2 && Math.random() < dt * 14) this.game.fx.add.spawn({ x: this.x + rand(-1, 1) * this.radius, y: this.y + rand(0.2, 1) * this.height, z: this.z + rand(-1, 1) * this.radius, vy: rand(1, 2.5), life: 0.8, size: 0.3, size1: 0.05, color: [1, 0.35, 0.3], frame: 0, drag: 1 });
  }
  // a breath attack: a cone of light (the ancient dragon) or frost (the ice dragon) streams from the jaws while it lasts
  breathFx(dt, a) {
    const g = this.game, h = this.model.b.head; if (!h) return;
    h.getWorldPosition(_hv); const col = new THREE.Color(a.color || '#ffe6a8'), rgb = [col.r, col.g, col.b];
    // soft puffs that fill the cone (faint: they add up) and a brighter core along its middle
    const n = Math.min(8, Math.ceil(dt * 80)), half = ((a.arc || 50) * Math.PI / 180) / 2, sp0 = 16, s = this.scale;
    const ox = _hv.x + Math.sin(this.face) * 0.6 * s, oy = _hv.y - 0.2, oz = _hv.z + Math.cos(this.face) * 0.6 * s;
    for (let i = 0; i < n; i++) {
      const core = Math.random() < 0.3, ang = this.face + rand(-half, half) * (core ? 0.25 : 0.9), sp = rand(sp0 * 0.8, sp0 * 1.25), life = (a.reach || 12) / sp;
      g.fx.add.spawn({ x: ox, y: oy, z: oz, vx: Math.sin(ang) * sp, vy: (this.y + 0.8 - _hv.y) / life + rand(-0.6, 0.6), vz: Math.cos(ang) * sp, life, size: core ? 0.35 : 0.6, size1: core ? 1.0 : 2.0, color: rgb, alpha: core ? 0.8 : 0.32, frame: 0, drag: 0.3 });
    }
  }
  takeDamage(dmg, info) { if (this.invulnT > 0 || this.state === 'dormant') { this.game.popText(this, 'GUARD', 'guard'); return; } super.takeDamage(dmg, info); }
  // 慣れ (v0.12): a boss that has got used to a weapon slips some of its blows: light ones step aside, heavy ones turn them
  // away. Never while it strikes, reels or gathers itself: those are the openings
  canSlip() { return !(this.staggerT > 0) && ['chase', 'recover', 'idle'].includes(this.state) && !(this.hurtT > 0); }
  slip(from) {
    const g = this.game, heavy = HEAVY.includes(this.kind.ai), p = new THREE.Vector3(this.x, this.y + Math.min(1.4, this.height * 0.5), this.z);
    g.popText(this, heavy ? '受け流し' : '見切り', 'dodge');
    if (heavy) { g.fx.guardSpark(p.set(p.x + (from.x - this.x) * 0.4, p.y, p.z + (from.z - this.z) * 0.4)); g.audio.play('guard', { rate: 0.75, vol: 0.7 }); return; }
    g.audio.play('dodge', { rate: 0.85 }); if (this.slipT > 0) return;
    const a = Math.atan2(this.x - from.x, this.z - from.z) + (Math.random() < 0.5 ? 1 : -1) * 1.25; this.slipT = 0.22; this.slipV = [Math.sin(a) * 11, Math.cos(a) * 11];
    g.addGhost(afterimage3D(g.world, this.model, 0xffffff, 0.22));
  }
  onParried() { if (this.cur && this.cur.special === 'leap') return; super.onParried(); this.queue = []; }
}
const _hv = new THREE.Vector3();
const HEAVY = ['golem', 'slime', 'dragon', 'icedragon'];
void wrapAngle;
