// Player controller: movement, 3/4-hit combo, guard, parry, dodge, Arts (skills), potions.
import * as THREE from 'three';
import { Actor } from './actor.js';
import { playerType } from '../data/cast.js';
import { computeStats, equippedItem } from './stats.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEMS } from '../data/items.js';
import { clamp, wrapAngle, rand, damp } from '../core/util.js';
import { spawnAfterimage } from '../puppet/puppet.js';

const COMBO = [
  { anim: 'slash1', mul: 1.0, lunge: 0.9, knock: 0.5, poise: 1, stop: 0.05 },
  { anim: 'slash2', mul: 1.1, lunge: 0.8, knock: 0.5, poise: 1, stop: 0.05 },
  { anim: 'slash3', mul: 1.45, lunge: 1.4, knock: 1.1, poise: 2, stop: 0.08 },
  { anim: 'slash4', mul: 1.9, lunge: 1.6, knock: 2.0, poise: 3, stop: 0.1, aoe: 1.2 },
];
const RARITY_TRAIL = [0xbfe8ff, 0x9ef0a0, 0x8fd0ff, 0xd59bff, 0xffd36b];

export class Player extends Actor {
  constructor(game, save) {
    super(game, playerType(save.app, Player.gearOf(save)), { radius: 0.45 });
    this.save = save;
    this.buffs = {};
    this.recompute();
    this.hp = this.stats.maxHp;
    this.state = 'move'; this.combo = 0; this.comboWindow = 0; this.queued = false;
    this.parryT = 0; this.parryCd = 0; this.dodgeT = 0; this.dodgeCd = 0; this.iframe = 0; this.dodgeDir = [0, 1];
    this.cd = { sonic: 0, circle: 0, flurry: 0, smash: 0 };
    this.counterT = 0; this.lastStandCd = 0; this.hurtT = 0; this.dashT = 0; this.hitSet = new Set();
    this.moveDir = [0, 0]; this.ghostT = 0; this.stepT = 0; this.invuln = 0;
    this.refreshTrail();
  }
  static gearOf(save) { return { weapon: equippedItem(save, 'weapon'), armor: equippedItem(save, 'armor') }; }
  buffValues() { const o = {}; for (const k in this.buffs) if (this.buffs[k].t > 0) o[k] = this.buffs[k].amount; return o; }
  recompute() { const ratio = this.stats ? this.hp / this.stats.maxHp : 1; this.stats = computeStats(this.save, this.buffValues()); if (this.hp !== undefined) this.hp = Math.min(this.stats.maxHp, Math.max(1, Math.round(this.stats.maxHp * ratio))); }
  refreshTrail() { const w = this.stats.weapon; if (this.trail) this.trail.setColor(RARITY_TRAIL[w ? w.rarity : 0]); }
  refreshLook() {
    const g = this.game; const old = this.puppet;
    const type = playerType(this.save.app, Player.gearOf(this.save));
    if (type === this.type) return;
    const trailWas = this.trail;
    g.world.remove(this.root); old.dispose();
    const fresh = new Actor(g, type, { radius: 0.45 });
    this.type = type; this.puppet = fresh.puppet; this.anim = fresh.anim; this.root = fresh.root; this.trail = fresh.trail; this.trailPts = fresh.trailPts; this.height = fresh.height;
    if (trailWas) trailWas.mesh.removeFromParent();
    this.refreshTrail();
  }
  get alive() { return !this.dead; }
  heal(n) { const before = this.hp; this.hp = Math.min(this.stats.maxHp, this.hp + n); return this.hp - before; }

  // ------------------------------------------------------------------ main update
  update(dt, input) {
    const g = this.game, S = this.stats;
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    for (const k in this.buffs) { const b = this.buffs[k]; if (b.t > 0) { b.t -= dt; if (b.t <= 0) { delete this.buffs[k]; this.recompute(); } } }
    this.parryT = Math.max(0, this.parryT - dt); this.parryCd = Math.max(0, this.parryCd - dt); this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.iframe = Math.max(0, this.iframe - dt); this.counterT = Math.max(0, this.counterT - dt); this.lastStandCd = Math.max(0, this.lastStandCd - dt);
    this.comboWindow = Math.max(0, this.comboWindow - dt); this.invuln = Math.max(0, this.invuln - dt);
    if (this.dead) { this.syncPuppet(dt, { speed: 0 }); return; }
    // camera-relative movement input
    const mv = input ? input.moveVector() : [0, 0];
    const yaw = g.cam.yaw;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let wx = rx * mv[0] + fx * mv[1], wz = rz * mv[0] + fz * mv[1];
    const has = Math.hypot(wx, wz) > 0.01; if (has) { const l = Math.hypot(wx, wz); wx /= l; wz /= l; }
    this.moveDir = has ? [wx, wz] : [0, 0];
    const I = input && input.enabled ? input : null;
    const atkPressed = I && I.mouse.leftPressed, guardHeld = I && I.mouse.right;
    let targetSpeed = 0, speedMul = 1, allowTurn = true;

    switch (this.state) {
      case 'move': {
        if (atkPressed) { this.startAttack(this.comboWindow > 0 ? this.combo : 0); break; }
        if (I && I.hit('space')) { this.startDodge(); break; }
        if (guardHeld) { this.state = 'guard'; break; }
        const sk = I && this.skillKey(I); if (sk) { this.startSkill(sk); break; }
        if (I && I.hit('keyq')) { this.drinkBest(); break; }
        targetSpeed = has ? S.moveSpeed : 0;
        break;
      }
      case 'guard': {
        if (!guardHeld && this.parryT <= 0 && !this.anim.acting) { this.state = 'move'; break; }
        if (atkPressed && this.parryCd <= 0) { this.parryT = S.parryWin; this.parryCd = 0.55; this.anim.play('parry', { speed: 1 }); g.audio.play('swing', { vol: 0.5, rate: 1.3 }); }
        if (I && I.hit('space')) { this.startDodge(); break; }
        targetSpeed = has ? S.moveSpeed * 0.38 : 0; allowTurn = true;
        break;
      }
      case 'attack': case 'skill': {
        const c = this.anim.act.cur;
        if (!c) { this.state = 'move'; if (this.stateWas === 'attack') this.comboWindow = 0.35; break; }
        const u = c.u || 0;
        if (atkPressed && this.state === 'attack') this.queued = true;
        if (this.state === 'attack') {
          const step = COMBO[this.combo];
          if (u < 0.5) { const sp = step.lunge / (c.dur * 0.5); this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); }
          if (u < 0.3 && has) this.turnTo(Math.atan2(wx, wz), 6, dt);
          if (u > 0.58 && this.queued && this.combo + 1 < S.combo) { this.startAttack(this.combo + 1); break; }
          if (u > 0.55 && I && I.hit('space')) { this.startDodge(); break; }
          if (u > 0.6 && guardHeld) { this.anim.stop(); this.state = 'guard'; break; }
          if (u > 0.62) { const sk = I && this.skillKey(I); if (sk) { this.startSkill(sk); break; } }
        } else {
          this.updateSkill(dt, u, has, wx, wz);
        }
        allowTurn = false;
        break;
      }
      case 'dodge': {
        this.dodgeT -= dt;
        const k = clamp(this.dodgeT / 0.3, 0, 1);
        const sp = 15 * (0.35 + k * 0.9);
        this.moveBy(this.dodgeDir[0] * sp * dt, this.dodgeDir[1] * sp * dt);
        this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.06; g.addGhost(spawnAfterimage(g.world, this.puppet, 0x7fd8ff, 0.3)); }
        if (this.dodgeT <= 0) { this.state = 'move'; this.anim.stop(); }
        allowTurn = false;
        break;
      }
      case 'drink': {
        targetSpeed = has ? S.moveSpeed * 0.45 : 0;
        if (!this.anim.act.cur) this.state = 'move';
        break;
      }
      case 'hurt': {
        this.hurtT -= dt; if (this.hurtT <= 0) this.state = guardHeld ? 'guard' : 'move';
        allowTurn = false;
        break;
      }
    }
    // velocity smoothing (snappy but not instant)
    const tvx = this.moveDir[0] * targetSpeed * speedMul, tvz = this.moveDir[1] * targetSpeed * speedMul;
    this.vx = damp(this.vx, tvx, 16, dt); this.vz = damp(this.vz, tvz, 16, dt);
    if (this.state === 'move' || this.state === 'guard' || this.state === 'drink') this.moveBy(this.vx * dt, this.vz * dt);
    else { this.vx *= 0.8; this.vz *= 0.8; }
    this.speed = (this.state === 'move' || this.state === 'guard' || this.state === 'drink') ? Math.hypot(this.vx, this.vz) : 0;
    if (allowTurn && has && (this.state === 'move' || this.state === 'drink')) this.turnTo(Math.atan2(wx, wz), 14, dt);
    if (this.state === 'guard') { const t = g.nearestEnemy(this, 9); if (t) this.turnTo(this.angleTo(t), 10, dt); else if (has) this.turnTo(Math.atan2(wx, wz), 10, dt); }
    // footstep dust
    if (this.speed > 3) { this.stepT -= dt * this.speed; if (this.stepT <= 0) { this.stepT = 2.2; g.fx.dust(new THREE.Vector3(this.x, this.y + 0.05, this.z), 2, g.area && g.area.theme ? g.area.theme.path : '#d8ccb0'); g.audio.play('step', { vol: 0.18, rate: rand(0.9, 1.15) }); } }
    this.syncPuppet(dt, { speed: this.speed, guard: this.state === 'guard' && !this.anim.acting });
  }
  skillKey(I) {
    const map = { digit1: 1, digit2: 2, digit3: 3, digit4: 4 };
    for (const k in map) if (I.hit(k)) { const s = Object.values(SKILL_BY_ID).find((q) => q.key === map[k]); if (!s) return null; if (!(this.save.skills[s.id] > 0)) { this.game.ui.toast('スキルツリーで習得すると使用できます', 'warn'); return null; } if (this.cd[s.id] > 0) { this.game.audio.play('deny', { vol: 0.4 }); return null; } return s; }
    return null;
  }
  // auto-aim toward the best enemy near the intended direction
  autoAim(maxD = 5.5) {
    const g = this.game; const want = Math.hypot(this.moveDir[0], this.moveDir[1]) > 0 ? Math.atan2(this.moveDir[0], this.moveDir[1]) : this.face;
    let best = null, bs = 1e9;
    for (const e of g.enemies) { if (e.dead) continue; const d = this.distTo(e) - e.radius; if (d > maxD) continue; const da = Math.abs(wrapAngle(this.angleTo(e) - want)); if (da > 1.9) continue; const s = d + da * 2.2; if (s < bs) { bs = s; best = e; } }
    if (best) this.face = this.angleTo(best); else this.face = want;
    return best;
  }
  startAttack(i) {
    const S = this.stats; const step = COMBO[i];
    this.state = 'attack'; this.stateWas = 'attack'; this.combo = i; this.queued = false; this.hitSet.clear();
    this.autoAim();
    this.anim.play(step.anim, { speed: S.aspd, onEvent: (ev) => { if (ev === 'hit') this.meleeHit({ mul: step.mul, knock: step.knock, poise: step.poise, stop: step.stop, aoe: step.aoe }); } });
    this.game.audio.play(i >= 2 ? 'swing_heavy' : 'swing', { rate: rand(0.95, 1.1) * Math.min(1.25, S.aspd) });
  }
  startDodge() {
    if (this.dodgeCd > 0) return;
    const d = Math.hypot(this.moveDir[0], this.moveDir[1]) > 0 ? this.moveDir : [-this.dirX(), -this.dirZ()];
    this.dodgeDir = [d[0], d[1]]; if (Math.hypot(this.moveDir[0], this.moveDir[1]) > 0) this.face = Math.atan2(d[0], d[1]);
    this.state = 'dodge'; this.dodgeT = 0.3; this.iframe = this.stats.iframe; this.dodgeCd = 0.42; this.ghostT = 0;
    this.anim.play('dodge', { speed: 1 });
    this.game.audio.play('dodge', { rate: rand(0.95, 1.1) });
  }
  startSkill(s) {
    const g = this.game; this.state = 'skill'; this.stateWas = 'skill'; this.skill = s; this.cd[s.id] = s.cd; this.hitSet.clear(); this.flurryN = 0;
    this.autoAim(s.id === 'sonic' ? 9 : 6);
    const S = this.stats; const sp = Math.min(1.5, 0.85 + (S.aspd - 1) * 0.6 + 0.15);
    const anim = { sonic: 'arts_thrust', circle: 'arts_spin', flurry: 'arts_flurry', smash: 'arts_smash' }[s.id];
    g.fx.burst(new THREE.Vector3(this.x, this.y + 1, this.z), { n: 14, color: '#9fd8ff', speed: 4, size: 0.2, frame: 5, gravity: -2, life: 0.5 });
    g.audio.play('art', { rate: 1 });
    g.ui.artName(s.name);
    this.anim.play(anim, { speed: sp, onEvent: (ev, idx) => this.skillEvent(ev, idx) });
  }
  skillEvent(ev, idx) {
    const g = this.game, s = this.skill;
    if (s.id === 'sonic' && ev === 'dash') { this.dashT = 0.2; this.iframe = Math.max(this.iframe, 0.25); g.audio.play('dash'); }
    if (s.id === 'circle' && ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 360, range: 3.6, knock: 1.2, poise: 3, stop: 0.06 }); g.fx.slashRing(new THREE.Vector3(this.x, this.y, this.z), 3.3, '#bfe8ff'); g.audio.play('swing_heavy', { rate: 1.15 }); }
    if (s.id === 'flurry' && ev === 'hit') { this.hitSet.clear(); const last = idx === 4; this.meleeHit({ mul: last ? s.mul * 1.8 : s.mul, knock: last ? 1.6 : 0.3, poise: 2, stop: last ? 0.08 : 0.03, range: this.stats.range + 0.3 }); g.audio.play('swing', { rate: 1.2 + idx * 0.05 }); }
    if (s.id === 'smash' && ev === 'jump') { this.iframe = Math.max(this.iframe, 0.45); g.audio.play('dodge', { rate: 0.8 }); }
    if (s.id === 'smash' && ev === 'hit') {
      const p = new THREE.Vector3(this.x + this.dirX() * 1.2, this.y, this.z + this.dirZ() * 1.2);
      this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 360, range: 4.6, knock: 3.0, poise: 6, stop: 0.12, center: p });
      g.fx.ring(p, { color: '#9fd8ff', r0: 0.5, r1: 5.2, life: 0.5 }); g.fx.ring(p, { color: '#ffffff', r0: 0.3, r1: 3.4, life: 0.35 }); g.fx.dust(p, 16); g.shake(0.35); g.audio.play('slam');
    }
  }
  updateSkill(dt, u, has, wx, wz) {
    const s = this.skill;
    if (s.id === 'sonic') {
      if (this.dashT > 0) {
        this.dashT -= dt; const sp = 36; this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt);
        this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.035; this.game.addGhost(spawnAfterimage(this.game.world, this.puppet, 0x9fd0ff, 0.25)); }
        for (const e of this.game.enemies) { if (e.dead || this.hitSet.has(e)) continue; if (this.distTo(e) < e.radius + 1.6) { this.hitSet.add(e); this.dealDamage(e, { mul: s.mul, knock: 1.6, poise: 4, stop: 0.07 }); } }
      }
    } else if (s.id === 'smash') {
      if (u > 0.16 && u < 0.56) { const sp = 3.2 / (this.anim.act.cur.dur * 0.4); this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); }
    } else if (s.id === 'flurry') {
      if (has) this.turnTo(Math.atan2(wx, wz), 3, dt);
      this.moveBy(this.dirX() * 1.2 * dt, this.dirZ() * 1.2 * dt);
    }
  }
  meleeHit(o) {
    const g = this.game, S = this.stats;
    const range = o.range || S.range, arc = (o.arc || S.arc * 2) * Math.PI / 180 / 2;
    const cx = o.center ? o.center.x : this.x, cz = o.center ? o.center.z : this.z;
    let n = 0;
    for (const e of g.enemies) {
      if (e.dead || this.hitSet.has(e)) continue;
      const d = Math.hypot(e.x - cx, e.z - cz) - e.radius;
      if (d > range + (o.aoe || 0)) continue;
      if (arc < Math.PI && d > 0.4) { const da = Math.abs(wrapAngle(Math.atan2(e.x - cx, e.z - cz) - this.face)); if (da > arc) continue; }
      this.hitSet.add(e); this.dealDamage(e, o); n++;
    }
    // breakables / beacons can also be struck
    if (n === 0) g.audio.play('whiff', { vol: 0.25 });
    return n;
  }
  dealDamage(e, o) {
    const g = this.game, S = this.stats;
    let crit = Math.random() < S.crit || this.counterT > 0;
    let dmg = S.atk * (o.mul || 1) * rand(0.93, 1.07);
    if (crit) dmg *= S.critDmg;
    if (e.staggerT > 0) dmg *= 1.3;
    dmg *= 60 / (60 + e.def);
    dmg = Math.max(1, Math.round(dmg));
    const dir = [e.x - this.x, e.z - this.z]; const l = Math.hypot(dir[0], dir[1]) || 1;
    e.takeDamage(dmg, { crit, knock: o.knock || 0.5, dir: [dir[0] / l, dir[1] / l], poise: o.poise || 1 });
    if (S.leech > 0) this.heal(dmg * S.leech);
    g.onPlayerHit(e, dmg, crit);
    g.hitstop(o.stop || 0.05);
    const hp = new THREE.Vector3(e.x - dir[0] / l * e.radius * 0.6, e.y + Math.min(1.4, e.height * 0.5), e.z - dir[1] / l * e.radius * 0.6);
    g.fx.hitSpark(hp, crit ? '#ffd36b' : '#fff2b0', crit);
    g.audio.play(crit ? 'hit_crit' : 'hit', { rate: rand(0.9, 1.1) });
  }
  drinkBest() {
    const inv = this.save.inv; const miss = this.stats.maxHp - this.hp;
    if (miss <= 0) { this.game.ui.toast('HPは満タンです'); return; }
    const opts = ['potion_s', 'potion_m', 'potion_l'].filter((id) => inv[id] > 0);
    if (!opts.length) { this.game.ui.toast('回復薬がありません', 'warn'); this.game.audio.play('deny'); return; }
    let pickId = opts[opts.length - 1];
    for (const id of opts) { const it = ITEMS[id]; if (it.heal * this.stats.maxHp + it.flat >= miss * 0.9) { pickId = id; break; } }
    this.drink(pickId);
  }
  drink(id) {
    const it = ITEMS[id]; if (!it || !(this.save.inv[id] > 0)) return false;
    if (this.state !== 'move' && this.state !== 'guard') return false;
    this.state = 'drink';
    this.anim.play('drink', { speed: 1.1, onEvent: (ev) => {
      if (ev !== 'use' || this.dead) return;
      if (!(this.save.inv[id] > 0)) return;
      this.save.inv[id]--; if (this.save.inv[id] <= 0) delete this.save.inv[id];
      const amt = Math.round(this.heal(it.heal * this.stats.maxHp + it.flat));
      this.game.fx.heal(new THREE.Vector3(this.x, this.y, this.z)); this.game.audio.play('potion');
      this.game.popText(this, '+' + amt, 'heal');
    } });
    return true;
  }
  useBuff(id) {
    const it = ITEMS[id]; if (!it || !(this.save.inv[id] > 0)) return false;
    this.save.inv[id]--; if (this.save.inv[id] <= 0) delete this.save.inv[id];
    this.buffs[it.buff] = { amount: it.amount, t: it.dur, name: it.name };
    this.recompute(); this.game.fx.heal(new THREE.Vector3(this.x, this.y, this.z)); this.game.audio.play('potion', { rate: 0.8 });
    return true;
  }
  // ------------------------------------------------------------------ incoming damage
  takeHit(info) {
    const g = this.game, S = this.stats;
    if (this.dead || this.invuln > 0) return 'none';
    const src = info.src;
    const facingSrc = src ? Math.abs(wrapAngle(Math.atan2(src.x - this.x, src.z - this.z) - this.face)) < 1.9 : true;
    if (this.iframe > 0) { g.popText(this, '回避', 'dodge'); if (S.dodgeCrit) this.counterT = 1.2; return 'dodged'; }
    if (this.parryT > 0 && info.parryable !== false && !info.unblockable && facingSrc) { this.parrySuccess(info); return 'parried'; }
    let dmg = info.dmg;
    let guarded = false;
    if (this.state === 'guard' && !info.unblockable && facingSrc && !this.anim.acting) { dmg *= (1 - S.guard); guarded = true; }
    dmg = Math.max(1, Math.round(dmg * 60 / (60 + S.def)));
    this.hp -= dmg;
    const kd = info.dir || (src ? [this.x - src.x, this.z - src.z] : [0, 0]); const l = Math.hypot(kd[0], kd[1]) || 1;
    const kb = (info.knock || 0.6) * (guarded ? 0.4 : 1);
    this.moveBy(kd[0] / l * kb, kd[1] / l * kb);
    const p = new THREE.Vector3(this.x, this.y + 1.1, this.z);
    if (guarded) { g.fx.guardSpark(p); g.audio.play('guard', { rate: rand(0.95, 1.08) }); this.anim.hurt(0.35); g.popText(this, String(dmg), 'guard'); }
    else {
      g.fx.hitSpark(p, '#ff7a6a'); g.audio.play('hurt', { rate: rand(0.95, 1.05) }); this.flash(0.14, '#ff5a5a'); this.anim.hurt(1);
      g.popText(this, String(dmg), 'hurt'); g.shake(info.heavy ? 0.3 : 0.12); g.ui.hurtFlash();
      const armor = this.state === 'skill' && this.skill && (this.skill.id === 'smash' || this.skill.id === 'flurry');
      if (!armor && (info.heavy || this.state !== 'skill')) { this.anim.stop(); this.state = 'hurt'; this.hurtT = info.heavy ? 0.45 : 0.26; }
    }
    if (this.hp <= 0) {
      if (S.lastStand && this.lastStandCd <= 0) { this.hp = 1; this.lastStandCd = 60; g.popText(this, '不屈!', 'parry'); g.fx.parryFlash(p); this.invuln = 1.0; }
      else { this.hp = 0; this.die(); }
    }
    return guarded ? 'guarded' : 'hit';
  }
  parrySuccess(info) {
    const g = this.game, S = this.stats, src = info.src;
    const p = new THREE.Vector3(this.x + this.dirX() * 0.6, this.y + 1.2, this.z + this.dirZ() * 0.6);
    g.fx.parryFlash(p); g.audio.play('parry'); g.slowmo(0.4, 0.22); g.popText(this, 'PARRY!', 'parry'); g.shake(0.2);
    this.counterT = 2.0; this.parryT = 0; this.parryCd = 0.15; this.invuln = 0.3;
    if (S.parryHeal) { const h = this.heal(S.maxHp * S.parryHeal); if (h > 0) g.popText(this, '+' + Math.round(h), 'heal'); }
    if (info.projectile) { info.projectile.reflect(this); }
    else if (src && src.onParried) { src.onParried(); if (S.parryDmg) this.dealDamage(src, { mul: 1.5, knock: 1.5, poise: 4, stop: 0.08 }); }
    g.stats.parries = (g.stats.parries || 0) + 1;
  }
  die() {
    this.dead = true; this.state = 'dead'; this.anim.die(); this.game.audio.play('down'); this.game.onPlayerDeath();
  }
  revive() { this.dead = false; this.state = 'move'; this.hp = this.stats.maxHp; this.anim = new (this.anim.constructor)(this.puppet); this.cd = { sonic: 0, circle: 0, flurry: 0, smash: 0 }; this.invuln = 2; }
}
