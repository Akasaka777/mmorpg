// Player controller: movement, jump, dodge, dash, weapon-specific combos, guard/parry, four selectable sword skills,
// the item belt (recovery / buff items: switch and use). Keys come from the rebindable actions (core/input.js).
import * as THREE from 'three';
import { Actor } from './actor.js';
import { playerType } from '../data/cast.js';
import { computeStats, equippedItem, STA, dualOff, sheathPosOf } from './stats.js';
import { SKILL_BY_ID, artUsable, artBlockReason, handBlock, MARTIAL, ART_SLOTS, slotCount } from '../data/skills.js';
import { styleOfBlow, levelOf, dmgMul, evadeP, learnBlow } from './habit.js';
import { ITEMS, SLOTS, WEAR_SLOTS, maxDurOf, addProf, profStage, PROF_XP, AFFIXES, BELT_TYPES, BELT_MAX, weaponTypeDef, HOLY_DRAIN } from '../data/items.js';
import { clamp, wrapAngle, rand, damp } from '../core/util.js';
import { afterimage3D } from '../model/fx3d.js';
import { Projectile } from './enemy.js';
import { mitigate } from '../data/levels.js';
import { boundFeet } from './forest.js';
import { swingAt, flameOn } from './grovelords.js';

const STEP = { slash1: { mul: 1.0, lunge: 0.9, knock: 0.5, poise: 1, stop: 0.05 }, slash2: { mul: 1.1, lunge: 0.8, knock: 0.5, poise: 1, stop: 0.05 }, slash3: { mul: 1.3, lunge: 1.4, knock: 1.0, poise: 2, stop: 0.07 }, slash4: { mul: 1.8, lunge: 1.6, knock: 2.0, poise: 3, stop: 0.1, aoe: 1.2 },
  thrust: { mul: 1.6, lunge: 1.9, knock: 1.3, poise: 2.5, stop: 0.08 }, // v0.5.2: the held attack (one lunging thrust)
  // v0.6 二刀流: hand = which sword strikes (R / L / B: both, one hit each: multi)
  dual1: { mul: 1.0, lunge: 0.8, knock: 0.4, poise: 1, stop: 0.04, hand: 'R' }, dual2: { mul: 1.0, lunge: 0.8, knock: 0.4, poise: 1, stop: 0.04, hand: 'L' },
  dual3: { mul: 0.75, lunge: 1.1, knock: 0.8, poise: 1.5, stop: 0.05, hand: 'B', multi: true }, dual4: { mul: 0.95, lunge: 0.9, knock: 2.0, poise: 2.5, stop: 0.09, aoe: 1.2, hand: 'B', multi: true },
  dual_thrust: { mul: 1.0, lunge: 1.9, knock: 1.2, poise: 2, stop: 0.06, hand: 'R' } };
const HOLD_T = 0.3; // v0.5.2: the attack button held this long = a thrust (let go sooner = the next slash of the combo)
const SPRINT = 1.45; // sprint speed multiplier
// dodges: t = how long the body travels (s), v = top speed, [a, b] = speeding up until a, full speed until b, then braking;
// land = when the leading foot touches down (dust). anim = its motion (puppet/anim.js); its timing matches these keys.
const DODGE = {
  f: { anim: 'dodge', t: 0.32, v: 17.1, a: 0.12, b: 0.5, land: 0.72 },
  b: { anim: 'dodge_b', t: 0.28, v: 17.3, a: 0.15, b: 0.45, land: 0.78 },
  l: { anim: 'dodge_l', t: 0.3, v: 16.5, a: 0.12, b: 0.48, land: 0.74 },
  r: { anim: 'dodge_r', t: 0.3, v: 16.5, a: 0.12, b: 0.48, land: 0.74 },
};
const dodgeSpeed = (P, x) => (x < P.a ? 0.3 + 0.7 * (x / P.a) : x < P.b ? 1 : Math.pow(Math.max(0, 1 - (x - P.b) / (1 - P.b)), 1.5));
const KICK_COL = '#9ff0d8'; // 体術 (v0.12)
const PROF_TRAIL = [0xbfe8ff, 0x9ef0a0, 0x8fd0ff, 0xd59bff, 0xffd36b]; // the slash trail takes the weapon's proficiency colour (v5)
const TIRED_AT = 0.3; // out of stamina until 30% is back
const TIRED_MOVE = 0.4, TIRED_ATK = 0.5; // v0.5.1: out of stamina = moving at 40% and swinging at half speed (no dodge / jump / dash / skills)
const SKILL_ANIM = { mhead: 'arts_mhead', mfistR: 'arts_mfistR', mfistL: 'arts_mfistL', mfootR: 'arts_mfootR', mfootL: 'arts_mfootL', dcross: 'arts_dcross', dspin: 'arts_dspin', drush: 'arts_drush', dguard: 'arts_dguard', dult: 'arts_dult', thrust: 'arts_thrust', spin: 'arts_spin', flurry: 'arts_flurry', smash: 'arts_smash', cross: 'arts_cross', twin: 'arts_twin', breaker: 'slash4', iai: 'arts_iai', meteor: 'arts_meteor', shadow: 'slash1', bash: 'arts_bash', sram: 'arts_sram', fortress: 'guard_hold', warcry: 'victory', wave: 'slash1', nova: 'arts_smash', cyclone: 'arts_spin', ultimate: 'arts_flurry' };

export class Player extends Actor {
  constructor(game, save) {
    super(game, playerType(save.app, Player.gearOf(save)), { radius: 0.45 });
    this.save = save; this.buffs = {}; this.recompute(); this.hp = this.stats.maxHp;
    this.state = 'move'; this.combo = 0; this.comboWindow = 0; this.queued = false;
    this.parryT = 0; this.parryCd = 0; this.dodgeT = 0; this.dodgeCd = 0; this.iframe = 0; this.dodgeDir = [0, 1];
    this.cd = {}; this.counterT = 0; this.openFoes = new Map(); this.lastStandCd = 0; this.hurtT = 0; this.dashT = 0; this.hitSet = new Set();
    this.moveDir = [0, 0]; this.ghostT = 0; this.invuln = 0; this.fortressT = 0; this.combatT = 99; this.milkT = 0; this.featherT = 0; this.rootT = 0; this.bleedT = 0; this.bleedK = 0;
    this.calmT = 0; this.pendAct = null; // seconds without attacking (5 s: the weapon is put away), action waiting for the draw
    this.sta = this.stats.maxSta; this.staDelay = 0; this.staFlash = 0; this.exhausted = false; this.sprinting = false; // stamina (v2.9)
    this.refreshTrail();
  }
  static gearOf(save) { const o = {}; for (const s of SLOTS) o[s] = equippedItem(save, s); const w2 = dualOff(save, o.weapon); if (w2) o.weapon2 = w2; const sp = sheathPosOf(save); if (sp) o.sheathPos = sp; return o; } // v0.6: 二刀流 = a second sword in the left hand
  buffValues() { const o = {}; for (const k in this.buffs) { const b = this.buffs[k]; if (!(b.t > 0)) continue; if (b.fx) { for (const f in b.fx) o[f] = (o[f] || 0) + b.fx[f]; } else o[k] = (o[k] || 0) + b.amount; } return o; }
  // a meal from the market stalls (one at a time; a new one replaces the old)
  eat(id, meal, dur) { const hadSta = this.stats.maxSta; this.buffs.meal = { t: dur, name: meal.name, fx: { ...meal.fx }, id }; this.recompute(); if (this.stats.maxSta > hadSta) this.sta += this.stats.maxSta - hadSta; this.game.fx.heal(new THREE.Vector3(this.x, this.y, this.z)); this.game.audio.play('potion', { rate: 0.7 }); }
  recompute() { const ratio = this.stats ? this.hp / this.stats.maxHp : 1; this.stats = computeStats(this.save, this.buffValues(), ratio); if (this.game.devFlag && this.game.devFlag('fast')) this.stats.moveSpeed *= 2; if (this.hp !== undefined) this.hp = Math.min(this.stats.maxHp, Math.max(1, Math.round(this.stats.maxHp * ratio))); if (this.sta !== undefined) this.sta = Math.min(this.sta, this.stats.maxSta); }
  // ---- stamina: dodging, jumping, sprinting and blocking use it; it returns after a short pause (slower while guarding)
  canSpend(n) { return this.game.godMode || (!this.exhausted && this.sta >= n * (this.stats.staCost || 1)); }
  useSta(n, delay = STA.delay) {
    if (this.game.godMode || n <= 0) return;
    this.sta = Math.max(0, this.sta - n * (this.stats.staCost || 1)); this.staDelay = Math.max(this.staDelay, delay); // heavy armour: everything costs more
    if (this.sta <= 0) this.exhaust();
  }
  // out of stamina -> until 30% has come back: slow steps and slow swings, no dodging, jumping, dashing or sword skills
  exhaust() {
    if (this.exhausted || this.game.godMode) return;
    this.exhausted = true; this.sprinting = false; this.staDelay = Math.max(this.staDelay, 0.5);
    this.game.popText(this, 'スタミナ切れ', 'hurt'); this.game.audio.play('deny', { vol: 0.4, rate: 0.8 });
    if (this.stats.over > 0 && !this.save.flags.staHintOver) { this.save.flags.staHintOver = true; this.game.ui.toast('重量超過中はスタミナが回復しない！ 装備を軽くしよう', 'warn'); }
    else if (!this.save.flags.staHint51) { this.save.flags.staHint51 = true; this.game.ui.toast('スタミナ切れ！ 30%回復するまで動きと攻撃が大きく鈍る', 'warn'); }
  }
  staDeny() { this.staFlash = 0.45; this.game.audio.play('deny', { vol: 0.35 }); }
  updateStamina(dt) {
    const S = this.stats; this.staDelay = Math.max(0, this.staDelay - dt); this.staFlash = Math.max(0, this.staFlash - dt);
    // overloaded (gear heavier than the strength): stamina keeps draining and never comes back, not even when it has
    // run out, until the load is lightened (v0.5.1)
    if (this.game.godMode) { this.exhausted = false; if (this.sta < S.maxSta) this.sta = Math.min(S.maxSta, this.sta + S.staRegen * dt); return; }
    if (S.staDrain > 0) { if (this.sta > 0) { this.sta = Math.max(0, this.sta - S.staDrain * dt); if (this.sta <= 0) this.exhaust(); } }
    else if (this.staDelay <= 0 && !this.sprinting && this.sta < S.maxSta) this.sta = Math.min(S.maxSta, this.sta + S.staRegen * (this.state === 'guard' ? 0.35 : 1) * dt);
    if (this.exhausted && this.sta >= S.maxSta * TIRED_AT) this.exhausted = false;
  }
  refreshTrail() { const w = this.stats.weapon, w2 = this.stats.weapon2; if (this.trail) this.trail.setColor(PROF_TRAIL[w ? profStage(w) : 0]); if (this.trail2) this.trail2.setColor(PROF_TRAIL[w2 ? profStage(w2) : 0]); }
  refreshLook() {
    const g = this.game; const type = playerType(this.save.app, Player.gearOf(this.save));
    if (type === this.type) return;
    g.world.remove(this.root); this.model.dispose(); if (this.trail) this.trail.dispose(); if (this.trail2) this.trail2.dispose();
    const fresh = new Actor(g, type, { radius: 0.45 });
    const wasArmed = this.anim.armed;
    this.type = type; this.model = this.puppet = fresh.model; this.anim = fresh.anim; this.root = fresh.root; this.trail = fresh.trail; this.trail2 = fresh.trail2; this.weaponLen = fresh.weaponLen; this.height = fresh.height;
    if (!wasArmed && this.anim.setArmed) this.anim.setArmed(false);
    this.refreshTrail();
  }
  get alive() { return !this.dead; }
  get airborne() { return this.lift > 0.02; }
  heal(n) { const b = this.hp; this.hp = Math.min(this.stats.maxHp, this.hp + n); return this.hp - b; }
  skillSlot(i) { const id = this.save.skillSet[i]; return id ? SKILL_BY_ID[id] : null; }
  skillReady(s) { return this.artOk(s) && !(this.cd[s.id] > 0); }
  // why a skill of the player's cannot be used as they stand now ('' if it can): the wrong weapon, or (体術, v0.13) a fist
  // that holds a weapon. A weapon that is being drawn counts as drawn
  artBlock(s) { const S = this.stats; return (artUsable(s, S.wtype, S.hasShield) ? '' : artBlockReason(s, S.wtype, S.hasShield)) || handBlock(s, S.wtype, !!S.weapon && (this.anim.armed || this.state === 'draw')); }
  artOk(s) { return !!s && this.save.skills[s.id] > 0 && !this.artBlock(s); }
  update(dt, input) {
    const g = this.game, S = this.stats;
    if (this.lookDirty && (this.state === 'move' || this.state === 'guard' || this.dead)) { this.lookDirty = false; this.refreshLook(); this.refreshTrail(); }
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (this.buffs.flame) flameOn(this.game, this, dt);
    for (const k in this.buffs) { const b = this.buffs[k]; if (b.t > 0) { b.t -= dt; if (b.t <= 0) { delete this.buffs[k]; this.recompute(); } } }
    this.parryT = Math.max(0, this.parryT - dt); this.parryCd = Math.max(0, this.parryCd - dt); this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.iframe = Math.max(0, this.iframe - dt); this.counterT = Math.max(0, this.counterT - dt); for (const [e, t] of this.openFoes) { if (t <= dt || e.dead) this.openFoes.delete(e); else this.openFoes.set(e, t - dt); } this.lastStandCd = Math.max(0, this.lastStandCd - dt);
    this.comboWindow = Math.max(0, this.comboWindow - dt); this.invuln = Math.max(0, this.invuln - dt); this.fortressT = Math.max(0, this.fortressT - dt); this.combatT += dt; this.calmT += dt; this.milkT = Math.max(0, this.milkT - dt); this.featherT = Math.max(0, this.featherT - dt); this.rootT = Math.max(0, this.rootT - dt); this.strug = Math.max(0, (this.strug || 0) - dt); if (this.bleedT > 0) this.bleed(dt);
    if (S.valor && ((this.hp / S.maxHp < 0.4) !== this._valorOn)) { this._valorOn = this.hp / S.maxHp < 0.4; this.recompute(); }
    if (S.regen && this.combatT > 4 && !this.dead && this.hp < S.maxHp) this.heal(S.maxHp * S.regen * dt);
    this.updateStamina(dt);
    // vertical motion (jump / gravity)
    if (this.lift > 0 || this.vy > 0) { this.vy -= 24 * dt; this.lift += this.vy * dt; if (this.lift <= 0) { this.lift = 0; this.vy = 0; g.fx.dust(new THREE.Vector3(this.x, this.y + 0.05, this.z), 5); g.audio.play('step', { vol: 0.35, rate: 0.8 }); } }
    if (this.dead) { this.syncPuppet(dt, { speed: 0 }); return; }
    const mv = input ? input.moveVector() : [0, 0];
    const yaw = g.cam.yaw; const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let wx = rx * mv[0] + fx * mv[1], wz = rz * mv[0] + fz * mv[1];
    const has = Math.hypot(wx, wz) > 0.01; if (has) { const l = Math.hypot(wx, wz); wx /= l; wz /= l; }
    this.moveDir = has ? [wx, wz] : [0, 0];
    const I = input && input.enabled ? input : null; this._input = input;
    const atkPressed = I && I.mouse.leftPressed, guardHeld = I && I.mouse.right;
    // v0.5.2: the attack button is read as a gesture: a tap (let go within HOLD_T) = the next slash, held = a thrust
    let atkTap = false, atkHold = false;
    if (!I) this.pressOn = false;
    else if (atkPressed) { this.pressT = 0; this.pressOn = !I.mouse.leftReleased && I.mouse.left; atkTap = !this.pressOn; }
    else if (this.pressOn) {
      if (!I.mouse.left) { this.pressOn = false; atkTap = true; }
      else if ((this.pressT += dt) >= HOLD_T) { this.pressOn = false; atkHold = true; }
    }
    const dodgePressed = I && I.act('dodge'), jumpPressed = I && I.act('jump'), dashHeld = I && I.held('dash');
    if (this.rootT > 0 && (dodgePressed || jumpPressed || (has && !this._had))) this.struggle(); this._had = has;
    let targetSpeed = 0, allowTurn = true;
    if (this.state === 'tired') this.state = 'move';
    const tired = this.exhausted && !g.godMode, slow = (tired ? TIRED_MOVE : 1) * (this.slowT > 0 ? this.slowK : 1); if (this.slowT > 0) this.slowT -= dt;
    if (I) this.beltKeys(I);
    switch (this.state) {
      case 'move': case 'draw': {
        // a victory pose (after a duel or a boss) ends as soon as the player moves
        if (has && this.anim.act.cur && this.anim.act.cur.name === 'victory') this.anim.stop();
        // a dodge's recovery plays out when standing still; moving (or guarding) blends it away at once
        if ((has || guardHeld) && this.anim.act.cur && this.anim.act.cur.name.startsWith('dodge')) this.anim.fade(0.12);
        const drawing = this.state === 'draw';
        if (drawing && !this.anim.drawing) { this.state = 'move'; this.runPending(); break; } // the draw finished (or was cut short)
        if (atkTap || atkHold) { const kind = atkHold ? 'thrust' : 'attack'; if (this.needDraw()) this.startDraw({ kind }); else if (atkHold) this.startThrust(); else this.startAttack(this.nextStep()); break; }
        if (dodgePressed) { this.pendAct = null; if (this.startDodge()) break; }
        if (jumpPressed && !this.airborne && !(this.rootT > 0)) { if (this.canSpend(STA.jump)) { this.useSta(STA.jump); this.jump(); } else this.staDeny(); }
        if (guardHeld && !this.airborne) { if (this.needDraw()) this.startDraw({ kind: 'guard' }); else { this.state = 'guard'; break; } }
        const sk = I && this.skillKey(I); if (sk && this.useSkill(sk)) break;
        if (!drawing && I && I.act('itemUse')) { if (this.useBelt()) break; }
        // put the weapon away after 5 s without attacking (each weapon type has its own motion; the legs keep walking)
        if (!drawing && this.calmT > 5 && this.anim.canSheathe && this.anim.armed && !this.anim.acting && !this.airborne) this.anim.sheathe();
        // dash: hold the dash key while moving (stamina drains; half as fast inside the country)
        if (dashHeld && has && !drawing && !this.sprinting && !tired && this.canSpend(1)) this.sprinting = true;
        if (this.sprinting && (!dashHeld || !has || this.exhausted || drawing)) this.sprinting = false;
        if (this.sprinting) this.useSta(STA.sprint * (g.inTownNow() ? 0.5 : 1) * dt, 0.5);
        targetSpeed = has ? S.moveSpeed * (this.sprinting ? SPRINT : this.airborne ? 0.9 : 1) * slow : 0;
        // out of breath and standing still: bent over the knees (any step or swing ends the pose)
        const pant = tired && !has && !this.airborne && !drawing, cur = this.anim.act.cur;
        if (pant && !cur) this.anim.play('tired'); else if (!pant && cur && cur.name === 'tired') this.anim.fade(0.15);
        break;
      }
      case 'guard': {
        this.calmT = 0;
        // letting go ends the guard at once, except during a parry's own beat (a parry_ok or a swing's tail just plays on)
        if (!guardHeld && this.parryT <= 0 && !(this.anim.act.cur && this.anim.act.cur.name === 'parry')) { this.state = 'move'; break; }
        if (atkPressed) this.pressOn = false; // the press is a parry here, not the start of a swing
        if (atkPressed && this.parryCd <= 0) { this.parryT = S.parryWin; this.parryCd = 0.55; this.anim.play('parry', { speed: 1 }); g.audio.play('swing', { vol: 0.5, rate: 1.3 }); }
        if (dodgePressed) { this.startDodge(); break; }
        targetSpeed = has ? S.moveSpeed * 0.38 * slow : 0;
        break;
      }
      case 'attack': case 'skill': {
        const c = this.anim.act.cur; this.calmT = 0;
        if (!c) { this.state = 'move'; if (this.stateWas === 'attack') this.comboWindow = 0.35; break; }
        const u = c.u || 0;
        if (this.state === 'attack' && (atkTap || atkHold)) this.queued = atkHold ? 'thrust' : 'slash';
        if (this.state === 'attack') {
          const step = STEP[this.stepAnim] || STEP.slash1;
          if (u < 0.5) { const sp = step.lunge / (c.dur * 0.5); this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); }
          if (u < 0.3 && has) this.turnTo(Math.atan2(wx, wz), 6, dt);
          // the next press chains on; after the 4th slash the combo starts again from the 1st (a thrust ends it)
          if (u > 0.58 && this.queued) { if (this.queued === 'thrust') this.startThrust(); else this.startAttack(this.nextStep()); break; }
          if (u > 0.5 && dodgePressed) { this.startDodge(); break; }
          if (u > 0.6 && guardHeld) { this.state = 'guard'; break; } // the swing's tail blends into the guard
          if (u > 0.6 && !tired) { const sk = I && this.skillKey(I); if (sk) { this.startSkill(sk); break; } }
        } else {
          this.updateSkill(dt, u, has, wx, wz);
          // the plain blows of 体術 run into one another (or into a dodge) as they end
          if (this.skill.base && u > 0.66) { if (dodgePressed && this.startDodge()) break; const sk = !tired && I && this.skillKey(I); if (sk && this.useSkill(sk)) break; }
        }
        allowTurn = false;
        break;
      }
      case 'dodge': {
        const P = DODGE[this.dodgeKind] || DODGE.f, x0 = this.dodgeT / P.t; this.dodgeT += dt; const x = Math.min(1, this.dodgeT / P.t);
        const sp = P.v * dodgeSpeed(P, x) * (S.dodgeMul || 1);
        this.moveBy(this.dodgeDir[0] * sp * dt, this.dodgeDir[1] * sp * dt);
        this.turnTo(this.dodgeFace, 22, dt);
        this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.06; g.addGhost(afterimage3D(g.world, this.model, 0x7fd8ff, 0.3)); }
        // dust where the foot pushes off and where the leading foot lands and brakes
        if (!this.airborne && x0 < 0.12 && x >= 0.12) g.fx.dust(new THREE.Vector3(this.x - this.dodgeDir[0] * 0.3, this.y + 0.05, this.z - this.dodgeDir[1] * 0.3), 3, g.area && g.area.theme ? g.area.theme.path : '#d8ccb0');
        if (!this.airborne && x0 < P.land && x >= P.land) { g.fx.dust(new THREE.Vector3(this.x + this.dodgeDir[0] * 0.3, this.y + 0.05, this.z + this.dodgeDir[1] * 0.3), 5, g.area && g.area.theme ? g.area.theme.path : '#d8ccb0'); g.audio.play('step', { vol: 0.3, rate: 0.85 }); }
        if (x >= 1) { this.state = 'move'; this.sprinting = !!(dashHeld && has && !this.exhausted); if (this.sprinting) this.anim.fade(0.1); }
        allowTurn = false; break;
      }
      case 'drink': { targetSpeed = has ? S.moveSpeed * 0.45 * slow : 0; if (!this.anim.act.cur) this.state = 'move'; break; }
      case 'hurt': { this.hurtT -= dt; if (this.hurtT <= 0) this.state = guardHeld ? 'guard' : 'move'; allowTurn = false; break; }
    }
    if (this.state !== 'move') this.sprinting = false;
    const tvx = this.moveDir[0] * targetSpeed, tvz = this.moveDir[1] * targetSpeed;
    this.vx = damp(this.vx, tvx, this.airborne ? 6 : 16, dt); this.vz = damp(this.vz, tvz, this.airborne ? 6 : 16, dt);
    const free = this.state === 'move' || this.state === 'guard' || this.state === 'drink' || this.state === 'draw';
    if (free || (this.airborne && this.state === 'attack')) this.moveBy(this.vx * dt, this.vz * dt); else { this.vx *= 0.8; this.vz *= 0.8; }
    this.speed = free && !this.airborne ? Math.hypot(this.vx, this.vz) : 0;
    if (allowTurn && has && (this.state === 'move' || this.state === 'drink' || this.state === 'draw')) this.turnTo(Math.atan2(wx, wz), 14, dt);
    if (this.state === 'guard') { const t = g.nearestEnemy(this, 9); if (t) this.turnTo(this.angleTo(t), 10, dt); else if (has) this.turnTo(Math.atan2(wx, wz), 10, dt); }
    this.syncPuppet(dt, { speed: this.speed, guard: this.state === 'guard' || this.fortressT > 0, air: this.airborne });
    // footfalls come from the run cycle itself: a puff of dust and a step sound each time a foot lands
    if (this.speed > 3 && this.anim.stepped) { g.fx.dust(new THREE.Vector3(this.x, this.y + 0.05, this.z), 2, g.area && g.area.theme ? g.area.theme.path : '#d8ccb0'); g.audio.play('step', { vol: 0.16, rate: rand(0.9, 1.15) }); }
  }
  // v0.18: roots about the feet: nothing moves them until they let go (each tug loosens them a little); arms and guard stay free
  moveBy(dx, dz) { if (this.rootT > 0 && !this.dead) return; super.moveBy(dx, dz); }
  struggle() { if (this.strug > 0.1) return; this.strug = 0.2; this.rootT = Math.max(0.05, this.rootT - 0.24); this.game.audio.play('rustle', { vol: 0.4, rate: 1.5 }); }
  bind(t) { if (this.rootT <= 0) { this.game.popText(this, '足が縛られた！', 'break', 0.4); this.game.audio.play('creak', { vol: 0.5, rate: 1.4 }); } this.rootT = Math.max(this.rootT, t); this.sprinting = false; this.vx = this.vz = 0; boundFeet(this); }
  // a wound that goes on bleeding: a little health every half second (it never kills)
  bleed(dt) { const w = this.bleedT; this.bleedT -= dt; if (Math.floor(w * 2) === Math.floor(this.bleedT * 2) || this.dead) return; const d = Math.min(this.hp - 1, Math.max(1, Math.round(this.stats.maxHp * 0.006))); if (d < 1) return; this.hp -= d; this.game.popText(this, String(Math.round(d)), 'hurt', 0.2); this.game.fx.burst(new THREE.Vector3(this.x, this.y + 0.8 + this.lift, this.z), { n: 4, color: '#c8323a', speed: 1.6, size: 0.12, frame: 0, gravity: 9, life: 0.5, alpha: true }); }
  jump() { this.vy = 7.4; this.lift = 0.01; this.game.audio.play('dodge', { vol: 0.5, rate: 1.3 }); this.game.fx.dust(new THREE.Vector3(this.x, this.y + 0.05, this.z), 4); }
  skillKey(I) {
    if (this.exhausted && !this.game.godMode) { for (let i = 1; i <= slotCount(this.save); i++) if (I.act('skill' + i)) { this.staDeny(); break; } return null; } // sword skills need stamina
    for (let i = 0; i < slotCount(this.save); i++) if (I.act('skill' + (i + 1))) { // (the 5th and the 6th: 体術's own, once it is learnt)
      const s = this.skillSlot(i);
      if (!s) { this.game.ui.toast(i < ART_SLOTS ? 'スキルセットが空です（メニュー → Skills でセット）' : '体術スロットが空です（メニュー → Skills の「体術」でセット）', 'warn'); return null; }
      const no = this.artBlock(s); if (no) { this.game.ui.toast(`《${s.name.replace(/《.*》/, '')}》は発動できません：${no}`, 'warn'); this.game.audio.play('deny'); return null; }
      if (this.cd[s.id] > 0) { this.game.audio.play('deny', { vol: 0.4 }); return null; }
      return s;
    }
    return null;
  }
  // on the player's own storey, and neither under the ground nor flying overhead (v0.14: the wasps; a guardian's leap is another matter)
  inReach(e) { return Math.abs(e.y - this.y) <= 3 && !e.gone && (e.isBoss || (e.lift || 0) - this.lift < 1.5); }
  // teeth in a leg (v0.14): the feet are slow for a while (k: what is left of the pace)
  applySlow(k, t, why = '足に噛みつかれた') { this.slowWhy = why; this.slowK = this.slowT > 0 ? Math.min(this.slowK, k) : k; this.slowT = Math.max(this.slowT || 0, t); }
  // what else a blow does (v0.15): trip (thrown off the feet), stagger (reeling), milk (in the eyes), feather (no steady aim); seconds each
  ailing(A) {
    const g = this.game;
    if (A.trip || A.stagger) { const t = A.trip || A.stagger; this.anim.stop(); this.anim.play('guard_break'); this.state = 'hurt'; this.hurtT = t; this.pendAct = null; if (A.trip) { this.fall(t + 0.1); g.fx.dust(new THREE.Vector3(this.x, this.y + 0.1, this.z), 10); this.invuln = Math.max(this.invuln, t + 0.35); } g.popText(this, A.trip ? '転倒！' : 'よろめき', 'break', 0.4); }
    if (A.milk) { this.milkT = Math.max(this.milkT, A.milk); g.ui.splash(this.milkT); g.popText(this, '視界が悪い！', 'break', 0.4); }
    if (A.feather) this.dazzle(A.feather);
    if (A.root) this.bind(A.root); if (A.sap) { this.applySlow(0.5, A.sap, '樹液が体にまとわりつく'); g.popText(this, '樹液まみれ！', 'break', 0.4); }
    if (A.bleed) { if (this.bleedT <= 0) g.popText(this, '出血！', 'break', 0.4); this.bleedT = Math.max(this.bleedT, A.bleed); }
  }
  dazzle(t) { if (this.featherT <= 0) this.game.popText(this, '狙いが定まらない！', 'break', 0.4); this.featherT = Math.max(this.featherT, t); }
  autoAim(maxD = 5.5) {
    const g = this.game; const want = Math.hypot(this.moveDir[0], this.moveDir[1]) > 0 ? Math.atan2(this.moveDir[0], this.moveDir[1]) : this.face;
    let best = null, bs = 1e9;
    for (const e of g.enemies) { if (e.dead || e.state === 'dormant' || e.state === 'lurk' || e.friendly || !this.inReach(e)) continue; const d = this.distTo(e) - e.radius; if (d > maxD) continue; const da = Math.abs(wrapAngle(this.angleTo(e) - want)); if (da > 1.9) continue; const s = d + da * 2.2; if (s < bs && g.clearLine(this, e)) { bs = s; best = e; } }
    const tree = best ? null : this.treeAhead(Math.min(maxD, this.stats.range + 1), want);
    if (this.featherT > 0) { this.face = want + rand(-0.75, 0.75); return Math.random() < 0.35 ? best : null; } // (feathers all about: the strike goes astray)
    this.face = best ? this.angleTo(best) : tree ? this.angleTo(tree) : want; return best;
  }
  // the trees that are awake (v0.18.1.1): no foes like the others (nothing is won from them), so they are looked for apart. The nearest one ahead
  trees() { const g = this.game, W = g.area && g.area.walkers; return W ? W.awake(g) : []; }
  treeAhead(maxD, want) { let best = null, bs = 1e9; for (const w of this.trees()) { const d = this.distTo(w) - w.radius, da = Math.abs(wrapAngle(this.angleTo(w) - want)); if (d > maxD || da > 1.2 || Math.abs(w.y - this.y) > 3 || d + da >= bs || !this.game.clearLine(this, w)) continue; bs = d + da; best = w; } return best; }
  // a blow that reaches some of them: 1 off each, whatever it would do to a foe
  chop(range, arc, x = this.x, z = this.z, o = {}) {
    const g = this.game; let n = 0;
    for (const w of this.trees()) {
      if (this.hitSet.has(w) || Math.abs(w.y - this.y) > 3) continue; const d = Math.hypot(w.x - x, w.z - z) - w.radius; if (d > range || (arc < Math.PI && d > 0.4 && Math.abs(wrapAngle(Math.atan2(w.x - x, w.z - z) - this.face)) > arc) || !g.clearLine(this, w)) continue;
      this.hitSet.add(w); g.area.walkers.chop(w, g, this); n++; this.combatT = 0; g.hitstop(o.stop || 0.05); if (!o.noWear && !o.art) this.wearSwing();
    }
    return n;
  }
  // the weapon is put away (or on its way into the scabbard): it has to be drawn before attacking / guarding
  needDraw() { return this.anim.canSheathe && !this.anim.armed; }
  // a skill's key: a weapon that is put away comes out first, but 体術 (v0.13) needs none and leaves it where it is. True: begun
  useSkill(s) {
    if (s.wt === MARTIAL && this.state === 'draw') { this.pendAct = { kind: 'skill', s }; return false; } // (as soon as the hand is done drawing)
    if (s.wt !== MARTIAL && this.needDraw()) { this.startDraw({ kind: 'skill', s }); return false; }
    this.startSkill(s); return true;
  }
  startDraw(p) {
    this.pendAct = p; this.calmT = 0;
    if (this.state === 'draw') return;
    if (!this.anim.draw({ speed: 1.35, onEvent: (ev) => { if (ev === 'ready' && this.state === 'draw') { this.state = 'move'; this.runPending(); } } })) { this.runPending(); return; }
    this.state = 'draw'; this.game.audio.play('swing', { vol: 0.25, rate: 1.5 });
  }
  runPending() {
    const p = this.pendAct; this.pendAct = null; if (!p || this.dead) return;
    const I = this._input && this._input.enabled ? this._input : null;
    if (p.kind === 'attack') this.startAttack(0);
    else if (p.kind === 'thrust') this.startThrust();
    else if (p.kind === 'guard') { if (I && I.mouse.right) this.state = 'guard'; }
    else if (p.kind === 'skill' && this.skillReady(p.s)) this.startSkill(p.s);
  }
  // v0.5.2: the combo loops (1-2-3-4-1-...): the step after the last one, or the 1st once the chance has passed
  nextStep() { const n = this.stats.combo || 4; return this.comboWindow > 0 || this.state === 'attack' ? (this.combo + 1) % n : 0; }
  startAttack(i) {
    this.calmT = 0;
    const S = this.stats, tired = this.exhausted && !this.game.godMode; // out of stamina: the swing still comes, at half speed
    const wt = weaponTypeDef(S.wtype);
    const anim = (wt.combo || [])[i] || 'slash1'; const step = STEP[anim];
    this.swingId = (this.swingId || 0) + 1; this.state = 'attack'; this.stateWas = 'attack'; this.combo = i; this.queued = false; this.hitSet.clear(); this.stepAnim = anim; this.strikeHand = step.hand || 'R';
    this.autoAim(S.range + 2.8);
    const air = this.airborne;
    this.useSta(S.atkSta, 0.6); // swings cost a little stamina (but are never refused)
    const fin = i === 3 ? 1 + (S.finisher || 0) : 1;
    this.anim.play(anim, { speed: S.aspd * (tired ? TIRED_ATK : 1), onEvent: (ev) => { if (ev === 'hit') { if (step.multi) this.hitSet.clear(); this.meleeHit({ mul: (wt.cmul ? wt.cmul[i] : step.mul) * fin * (air ? 1.2 : 1), knock: step.knock, poise: step.poise, stop: step.stop, aoe: step.aoe }); } } });
    this.game.audio.play(i >= 2 || S.wtype === 'great' ? 'swing_heavy' : 'swing', { rate: rand(0.95, 1.1) * Math.min(1.25, S.aspd) });
  }
  // v0.5.2: the held attack: one lunging thrust (the slash3 clip; a spear thrusts from the hip). Longer reach, a narrow
  // line, more damage and poise; rapier and spear (thrusting weapons) hit harder with it. It ends the combo.
  startThrust() {
    this.calmT = 0;
    const S = this.stats, tired = this.exhausted && !this.game.godMode, step = STEP.thrust;
    const wt = weaponTypeDef(S.wtype), tm = wt.thrust || 1, dual = !!wt.dual;
    this.swingId = (this.swingId || 0) + 1; this.state = 'attack'; this.stateWas = 'attack'; this.combo = -1; this.comboWindow = 0; this.queued = false; this.hitSet.clear(); this.stepAnim = 'thrust'; this.strikeHand = 'R'; // a tap after it starts the combo afresh
    this.autoAim(S.range + 3.4);
    const air = this.airborne;
    this.useSta(S.atkSta * 1.5, 0.6);
    // 二刀流: the right blade thrusts alone (v0.6.1), the left one held ready
    this.anim.play(dual ? 'dual_thrust' : 'slash3', { speed: S.aspd * (tired ? TIRED_ATK : 1), onEvent: (ev) => { if (ev === 'hit') { this.meleeHit({ mul: step.mul * tm * (air ? 1.2 : 1), knock: step.knock, poise: step.poise * tm, stop: step.stop, range: S.range + 0.6, arc: Math.min(S.arc * 2, 70) }); } } });
    this.game.audio.play('swing_heavy', { rate: rand(1.05, 1.18) * Math.min(1.25, S.aspd) });
  }
  // v5: weapon proficiency, from battle only: every blow that lands, more for the kill (elites and bosses much more)
  gainProf(e) {
    if (!e || e.friendly) return; const S = this.stats;
    // 二刀流 (v0.6): the sword that struck (both for a two-bladed blow)
    const hand = S.dual ? this.strikeHand || 'B' : 'R', ws = [hand !== 'L' && equippedItem(this.save, 'weapon'), hand !== 'R' && S.weapon2].filter(Boolean); if (!ws.length) return;
    let n = PROF_XP.hit; if (e.dead) n += e.isBoss || e.isAreaBoss ? PROF_XP.boss : e.isElite ? PROF_XP.elite : PROF_XP.kill;
    const g = this.game; let any = false;
    for (const w of ws) {
      const st0 = profStage(w), ups = addProf(w, n); if (!ups.length) continue;
      any = true; const lv = ups[ups.length - 1].lv; this.recompute();
      g.popText(this, `熟練度 Lv${lv}`, 'parry', 0.4); g.audio.play('upgrade', { vol: 0.45, rate: 1.2 });
      g.ui.toast(`${w.name} の熟練度が Lv${lv} に上がった！`, 'good');
      for (const u of ups) if (u.gained) { const a = AFFIXES.find((x) => x.id === u.gained.id); const t = `${w.name} に新しい効果「${a.label} ${a.fmt(u.gained.v)}」が付いた（熟練度Lv${u.lv}）`; g.ui.toast(t, 'good'); if (g.msg) g.msg('system', t); }
      if (profStage(w) !== st0) { this.lookDirty = true; this.refreshTrail(); } // the blade's glow follows the proficiency
    }
    if (any && g.checkUniques) g.checkUniques(); // a unique skill may unlock with the proficiency (二刀流: the second sword at Lv70)
  }
  startDodge() {
    if (this.rootT > 0) return false; // (v0.18: held fast)
    if (this.dodgeCd > 0) return false;
    if (!this.canSpend(STA.dodge)) { this.staDeny(); return false; }
    this.useSta(STA.dodge);
    // running free: a dash where the stick points (turning to it). From the guard, out of a swing or standing still: a
    // step that way keeping the eyes on the foe (forward, back, left or right; no direction = a hop back)
    const has = Math.hypot(this.moveDir[0], this.moveDir[1]) > 0, keep = !has || this.state === 'guard' || this.state === 'attack';
    const d = has ? this.moveDir : [-this.dirX(), -this.dirZ()];
    let kind = 'f';
    if (keep) { const a = wrapAngle(Math.atan2(d[0], d[1]) - this.face); kind = Math.abs(a) < Math.PI / 4 ? 'f' : Math.abs(a) > Math.PI * 0.75 ? 'b' : a > 0 ? 'l' : 'r'; }
    this.dodgeKind = kind; this.dodgeFace = kind === 'f' ? Math.atan2(d[0], d[1]) : this.face;
    this.dodgeDir = [d[0], d[1]];
    this.state = 'dodge'; this.dodgeT = 0; this.iframe = this.stats.iframe * (this.stats.dodgeMul || 1); this.dodgeCd = 0.42; this.ghostT = 0;
    this.anim.play(DODGE[kind].anim, { speed: 1 }); this.game.audio.play('dodge', { rate: rand(0.95, 1.1) });
    return true;
  }
  cdOf(s) { const S = this.stats; return s.cd * (1 - (S.cdr || 0)); }
  startSkill(s) {
    if (this.exhausted && !this.game.godMode) { this.staDeny(); this.state = 'move'; return; } // sword skills need stamina
    this.calmT = 0;
    const g = this.game; this.swingId = (this.swingId || 0) + 1; this.state = 'skill'; this.stateWas = 'skill'; this.skill = s; this.cd[s.id] = this.cdOf(s); this.hitSet.clear();
    const S = this.stats;
    if (s.kind === 'shadow') {
      const t = this.autoAim(11) || g.nearestEnemy(this, 11);
      if (t) { const bx = t.x - t.dirX() * (t.radius + 1.0), bz = t.z - t.dirZ() * (t.radius + 1.0); g.addGhost(afterimage3D(g.world, this.model, 0x9a7aff, 0.4)); const [rx, rz] = g.area.col.resolve(bx, bz, this.radius, this.y); this.x = rx; this.z = rz; this.face = this.angleTo(t); g.fx.deathMotes(new THREE.Vector3(this.x, this.y + 0.8, this.z), '#c9a0ff', 16); this.counterT = Math.max(this.counterT, 0.6); }
    } else this.autoAim(s.kind === 'thrust' || s.kind === 'sram' ? 9 : 6);
    this.useSta(s.wt === MARTIAL ? s.sta || STA.kick : S.atkSta * 2, 0.8); // (a kick costs the same whatever the weapon weighs)
    const sp = S.skillSpd;
    if (!s.base) g.fx.burst(new THREE.Vector3(this.x, this.y + 1, this.z), { n: 14, color: '#9fd8ff', speed: 4, size: 0.2, frame: 5, gravity: -2, life: 0.5 });
    if (!s.base) g.audio.play('art'); g.ui.artName(s.name);
    if (s.kind === 'warcry') { this.buffs.atk = { amount: 0.3, t: 12, name: '鼓舞' }; this.buffs.aspd = { amount: 0.1, t: 12, name: '鼓舞' }; this.recompute(); g.fx.ring(new THREE.Vector3(this.x, this.y, this.z), { color: '#ff9a5a', r0: 0.5, r1: 6, life: 0.6 }); g.audio.play('roar', { rate: 1.6, vol: 0.5 }); }
    if (s.kind === 'fortress') { const d = s.dur || 1.6; this.fortressT = d; this.invuln = 0; g.fx.ring(new THREE.Vector3(this.x, this.y, this.z), { color: S.holy ? '#ffe9a0' : '#7fc8ff', r0: 0.4, r1: 2.2, life: d }); }
    if (s.kind === 'dguard') { this.fortressT = 1.3; this.invuln = 0; g.fx.ring(new THREE.Vector3(this.x, this.y, this.z), { color: '#ffd9a0', r0: 0.4, r1: 2.0, life: 1.3 }); }
    this.strikeHand = 'B';
    this.anim.play(SKILL_ANIM[s.kind + (s.hand || s.foot || '')] || 'slash1', { speed: s.kind === 'meteor' || s.kind === 'twin' ? sp * 1.1 : sp, holdFor: s.kind === 'warcry' ? 0.35 : undefined, onEvent: (ev, idx) => this.skillEvent(ev, idx) });
  }
  skillEvent(ev, idx) {
    const g = this.game, s = this.skill; const P = new THREE.Vector3(this.x, this.y, this.z);
    switch (s.kind) {
      case 'thrust': if (ev === 'dash') { this.dashT = 0.2; this.iframe = Math.max(this.iframe, 0.25); g.audio.play('dash'); } break;
      case 'spin': case 'cyclone': if (ev === 'hit') { this.hitSet.clear(); if (s.kind === 'cyclone' && idx === 0) for (const e of g.enemies) { if (e.dead || e.isBoss || e.friendly) continue; const d = this.distTo(e); if (d < 6 && d > 1.4 && g.clearLine(this, e)) { const a = e.angleTo(this); e.moveBy(Math.sin(a) * (d - 1.5), Math.cos(a) * (d - 1.5)); } } this.meleeHit({ mul: s.mul, arc: 360, range: s.kind === 'cyclone' ? 4.4 : 3.6, knock: 1.2, poise: 3, stop: 0.06 }); g.fx.slashRing(P, s.kind === 'cyclone' ? 4.0 : 3.3, s.kind === 'cyclone' ? '#9ff0c8' : '#bfe8ff'); g.audio.play('swing_heavy', { rate: 1.15 }); } break;
      case 'flurry': case 'ultimate': case 'meteor': case 'twin': case 'cross': if (ev === 'hit') { this.hitSet.clear(); const n = BIP_HITS[s.kind] || 5; const last = idx === n - 1; const crit = s.kind === 'twin'; this.meleeHit({ mul: last && s.kind !== 'meteor' ? s.mul * 1.8 : s.mul, knock: last ? 1.6 : 0.3, poise: 2, stop: last ? 0.08 : 0.03, range: this.stats.range + 0.4, crit }); g.audio.play('swing', { rate: 1.2 + idx * 0.05 }); if (last && s.kind === 'ultimate') this.fireWave(3.0, s.color || '#ffe08a', 1.6); if (last && s.kind === 'cross') g.fx.parryFlash(new THREE.Vector3(this.x + this.dirX() * 1.6, this.y + 1.1, this.z + this.dirZ() * 1.6)); } break;
      case 'smash': case 'nova': if (ev === 'jump') { this.iframe = Math.max(this.iframe, 0.45); g.audio.play('dodge', { rate: 0.8 }); } if (ev === 'hit') { const c = new THREE.Vector3(this.x + this.dirX() * 1.2, this.y, this.z + this.dirZ() * 1.2); this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 360, range: s.kind === 'nova' ? 5.2 : 4.6, knock: 3.0, poise: 6, stop: 0.12, center: c, stun: s.kind === 'nova' ? 1.4 : 0 }); g.fx.ring(c, { color: s.kind === 'nova' ? '#ffd36b' : '#9fd8ff', r0: 0.5, r1: 5.4, life: 0.5 }); g.fx.ring(c, { color: '#ffffff', r0: 0.3, r1: 3.4, life: 0.35 }); g.fx.dust(c, 16); g.shake(0.35); g.audio.play('slam'); } break;
      case 'breaker': if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, knock: 2, poise: 5, stop: 0.1 }); g.shake(0.3); g.audio.play('slam'); this.fireWave(s.mul * 0.8, s.color || '#ff9a6a', 1.2, true); } break;
      // 神聖剣 (v0.6.1): the shield thrust. A charge behind the shield (whatever it runs into is struck on the way), then
      // the shield driven forward: a heavy blow that knocks the foes back and leaves them reeling
      case 'sram':
        if (ev === 'dash') { this.dashT = 0.22; this.iframe = Math.max(this.iframe, 0.3); g.audio.play('dash', { rate: 0.85 }); }
        if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 110, range: 2.3, knock: 3.2, poise: 10, stop: 0.1, stun: 1.4 }); g.audio.play('guard', { rate: 0.8 }); g.shake(0.22); g.fx.parryFlash(new THREE.Vector3(this.x + this.dirX() * 1.0, this.y + 1.1, this.z + this.dirZ() * 1.0)); g.fx.ring(new THREE.Vector3(this.x + this.dirX() * 1.1, this.y + 0.2, this.z + this.dirZ() * 1.1), { color: '#ffe9a0', r0: 0.3, r1: 2.0, life: 0.35 }); }
        break;
      case 'iai': if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 170, range: this.stats.range + 1.8, knock: 1.8, poise: 4, stop: 0.12 }); g.fx.parryFlash(new THREE.Vector3(this.x + this.dirX() * 2, this.y + 1.1, this.z + this.dirZ() * 2)); g.slowmo(0.25, 0.4); } break;
      case 'shadow': if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, knock: 1.2, poise: 3, stop: 0.08, crit: true }); } break;
      case 'bash': if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 120, range: 2.4, knock: 2.4, poise: 8, stop: 0.08, stun: 1.6 }); g.audio.play('guard'); } break;
      case 'wave': if (ev === 'hit') { this.fireWave(s.mul, '#9fd8ff', 1.0); g.audio.play('swing_heavy', { rate: 1.3 }); } break;
      // ---- 二刀流 (v0.6)
      case 'dcross': case 'drush': case 'dult': if (ev === 'hit') {
        this.hitSet.clear(); const n = BIP_HITS[s.kind], last = idx === n - 1;
        this.meleeHit({ mul: last ? s.mul * 1.8 : s.mul, knock: last ? 1.8 : 0.3, poise: 2, stop: last ? 0.09 : 0.03, range: this.stats.range + 0.4, arc: last ? 150 : undefined });
        g.audio.play(last ? 'swing_heavy' : 'swing', { rate: 1.15 + (idx % 4) * 0.05 });
        if (s.kind === 'dcross' && last) g.fx.parryFlash(new THREE.Vector3(this.x + this.dirX() * 1.5, this.y + 1.1, this.z + this.dirZ() * 1.5));
        if (last && s.kind !== 'dcross') { g.shake(0.25); g.fx.ring(new THREE.Vector3(this.x + this.dirX() * 1.2, this.y, this.z + this.dirZ() * 1.2), { color: s.color || '#ffe08a', r0: 0.4, r1: 3.6, life: 0.45 }); }
        if (last && s.kind === 'dult') { const c = s.color || '#ffd9a0'; this.fireWave(s.mul * 1.4, c, 1.3, false, { side: 0.75, turn: -0.22 }); this.fireWave(s.mul * 1.4, c, 1.3, false, { side: -0.75, turn: 0.22 }); g.slowmo(0.3, 0.35); }
      } break;
      // ---- 体術 (v0.13): the five plain blows. No blade in them: no wear, no proficiency, and a boss used to the weapon does not know them
      case 'mhead': if (ev === 'dash') this.dashT = 0.12; if (ev === 'hit') { this.kick({ mul: s.mul, arc: 90, range: 1.9, knock: 1.1, poise: 8, stop: 0.09, stun: 0.8, brk: 0.6 }); g.fx.burst(new THREE.Vector3(this.x + this.dirX() * 0.8, this.y + 1.45, this.z + this.dirZ() * 0.8), { n: 8, color: KICK_COL, speed: 4, size: 0.15, life: 0.25 }); g.shake(0.12); } break;
      case 'mfist': if (ev === 'hit') { this.kick({ mul: s.mul, arc: 80, range: 2.1, knock: 0.7, poise: 3, stop: 0.05 }); g.fx.burst(new THREE.Vector3(this.x + this.dirX() * 0.95, this.y + 1.3, this.z + this.dirZ() * 0.95), { n: 6, color: KICK_COL, speed: 4, size: 0.13, life: 0.22 }); } break;
      case 'mfoot': if (ev === 'hit') { this.kick({ mul: s.mul, arc: 140, range: 2.4, knock: 1.3, poise: 4.5, stop: 0.06 }); g.fx.burst(new THREE.Vector3(this.x + this.dirX() * 1.1, this.y + 1.0, this.z + this.dirZ() * 1.1), { n: 8, color: KICK_COL, speed: 5, size: 0.15, life: 0.25 }); } break;
      case 'dspin': if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 360, range: 3.8, knock: 1.0, poise: 2.5, stop: 0.05 }); g.fx.slashRing(P, 3.5, '#ffe0b0'); g.audio.play('swing_heavy', { rate: 1.2 + idx * 0.05 }); } break;
      case 'dguard': if (ev === 'hit') { this.hitSet.clear(); this.meleeHit({ mul: s.mul, arc: 200, range: this.stats.range + 0.9, knock: 2.2, poise: 5, stop: 0.1 }); g.fx.parryFlash(new THREE.Vector3(this.x + this.dirX() * 1.4, this.y + 1.2, this.z + this.dirZ() * 1.4)); g.audio.play('swing_heavy', { rate: 1.1 }); } break;
    }
  }
  // one blow of 体術
  kick(o) { this.hitSet.clear(); this.meleeHit({ ...o, art: MARTIAL }); this.game.audio.play('swing_heavy', { rate: 1.3 }); }
  fireWave(mul, color, size = 1, ground = false, o = {}) {
    const g = this.game; const S = this.stats; const sd = o.side || 0; // o.side: metres to the right, o.turn: radians (the two crossing blades of 双極星)
    const p = new Projectile(g, { kind: 'pwave', x: this.x + this.dirX() * 0.8 - this.dirZ() * sd, y: this.y + (ground ? 0.3 : 1.1), z: this.z + this.dirZ() * 0.8 + this.dirX() * sd, ang: this.face + (o.turn || 0), speed: ground ? 14 : 18, dmg: S.atk * mul, move: this.moveId(), swing: this.swingId, owner: this, life: 0.9, color, size });
    p.hostile = false; p.pierce = true; g.addProjectile(p);
  }
  updateSkill(dt, u, has, wx, wz) {
    const s = this.skill;
    if (s.kind === 'thrust') {
      if (this.dashT > 0) { this.dashT -= dt; const sp = 36; this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.035; this.game.addGhost(afterimage3D(this.game.world, this.model, 0x9fd0ff, 0.25)); }
        for (const e of this.game.enemies) { if (e.dead || this.hitSet.has(e) || e.friendly || !this.inReach(e)) continue; if (this.distTo(e) < e.radius + 1.6 && this.game.clearLine(this, e)) { this.hitSet.add(e); this.dealDamage(e, { mul: s.mul, knock: 1.6, poise: 4, stop: 0.07 }); } } this.chop(1.6, Math.PI); }
    } else if (s.kind === 'sram') {
      if (this.dashT > 0) { this.dashT -= dt; const sp = 22; this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.game.addGhost(afterimage3D(this.game.world, this.model, 0xffe9a0, 0.22)); }
        for (const e of this.game.enemies) { if (e.dead || this.hitSet.has(e) || e.friendly || !this.inReach(e)) continue; if (this.distTo(e) < e.radius + 1.2 && this.game.clearLine(this, e)) { this.hitSet.add(e); this.dealDamage(e, { mul: s.mul * 0.5, knock: 0.6, poise: 6, stop: 0.05, stun: 0.8 }); if ((e.x - this.x) * this.dirX() + (e.z - this.z) * this.dirZ() > 0.3 * this.distTo(e)) this.dashT = 0; } } if (this.chop(1.2, 1.2)) this.dashT = 0; } // (the shield meets one in front: the charge stops there and the bash lands on it)
    } else if (s.kind === 'mhead') { if (this.dashT > 0) { this.dashT -= dt; if (!this.game.nearestEnemy(this, 1.0)) this.moveBy(this.dirX() * 9 * dt, this.dirZ() * 9 * dt); }
    } else if (s.kind === 'mfist' || s.kind === 'mfoot') { if (u < 0.42 && !this.game.nearestEnemy(this, 1.0)) { const sp = (s.kind === 'mfist' ? 0.7 : 0.55) / (this.anim.act.cur.dur * 0.42); this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); }
    } else if (s.kind === 'smash' || s.kind === 'nova') { if (u > 0.16 && u < 0.56) { const sp = 3.2 / (this.anim.act.cur.dur * 0.4); this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); } }
    else if (s.kind === 'flurry' || s.kind === 'ultimate' || s.kind === 'meteor' || s.kind === 'drush' || s.kind === 'dult') { if (has) this.turnTo(Math.atan2(wx, wz), 3, dt); this.moveBy(this.dirX() * 1.2 * dt, this.dirZ() * 1.2 * dt); }
    else if (s.kind === 'dcross' && u < 0.6) this.moveBy(this.dirX() * 2.2 * dt, this.dirZ() * 2.2 * dt);
  }
  meleeHit(o) {
    const g = this.game, S = this.stats;
    const range = o.range || S.range, arc = (o.arc || S.arc * 2) * Math.PI / 180 / 2;
    const cx = o.center ? o.center.x : this.x, cz = o.center ? o.center.z : this.z;
    if (!o.art && S.weapon) swingAt(g, this, range + (o.aoe || 0), arc); // (v0.18: bowls of fire, hidden traps)
    let n = 0;
    for (const e of g.enemies) {
      if (e.dead || this.hitSet.has(e) || e.friendly || e.state === 'dormant' || !this.inReach(e)) continue; // not through a floor of the tower
      const d = Math.hypot(e.x - cx, e.z - cz) - e.radius; if (d > range + (o.aoe || 0)) continue;
      if (arc < Math.PI && d > 0.4) { const da = Math.abs(wrapAngle(Math.atan2(e.x - cx, e.z - cz) - this.face)); if (da > arc) continue; }
      if (!g.clearLine(this, e)) continue; // v0.12: nor through a wall
      this.hitSet.add(e); this.dealDamage(e, o); n++;
    }
    n += this.chop(range + (o.aoe || 0), arc, cx, cz, o);
    if (n === 0) g.audio.play('whiff', { vol: 0.25 });
    return n;
  }
  // ---- 慣れ (v0.12, game/habit.js): bosses get used to the weapon they are fought with (hidden: nothing on the screen tells how much, v0.12.0.1)
  moveId() { return this.state === 'skill' && this.skill ? this.skill.id : this.stepAnim === 'thrust' ? 'thrust' : 'slash'; }
  // what gets through to a boss of a blow of dmg; null: it slipped the blow
  pastHabit(e, dmg, art, move = this.moveId(), swing = this.swingId) {
    const g = this.game, S = this.stats; if (!e.isBoss || e.dead || e.invulnT > 0 || e.state === 'dormant' || g.devFlag('oneHit')) return dmg;
    const st = styleOfBlow(S, art), f = levelOf(e, st);
    if (e.canSlip() && Math.random() < evadeP(f)) { e.slip(this); return null; }
    learnBlow(e, st, dmg, { mates: g.matesNear(e), art, move, swing });
    return Math.max(1, Math.round(dmg * dmgMul(f)));
  }
  dealDamage(e, o) {
    const g = this.game, S = this.stats;
    const crit = o.crit || Math.random() < S.crit || this.counterT > 0 || this.openFoes.has(e); // (v0.13: a parry opens only the foe that was parried)
    // crit: x critMul, plus (critPow - 1) x attack on top; weak point (from behind or staggered): x weak (DEX)
    const base = S.atk * (o.mul || 1);
    let dmg = base * rand(0.93, 1.07); if (crit) dmg = dmg * S.critMul + (S.critPow - 1) * base;
    const behind = Math.abs(wrapAngle(Math.atan2(this.x - e.x, this.z - e.z) - e.face)) > 2.1;
    const weak = e.staggerT > 0 || e.openT > 0 || behind; if (weak) dmg *= S.weak;
    // heavy weapons: a chance to knock the foe's attack aside, and to crack its defence for a while
    const shut = e.dead || e.invulnT > 0 || e.state === 'dormant';
    if (!shut && this.canInterrupt(e) && Math.random() < Math.max(S.interrupt, o.brk || 0) * (e.isBoss ? 0.5 : 1)) this.interruptFoe(e);
    if (!shut && Math.random() < S.defBreak && !(e.defBreakT > 0)) { e.defBreakT = 10; g.popText(e, '防御破壊', 'break', 1.3); }
    const eDef = e.defBreakT > 0 ? e.def * 0.7 : e.def;
    dmg = this.pastHabit(e, Math.max(1, Math.round(mitigate(dmg, eDef, S.level))), o.art); if (dmg === null) { this.combatT = 0; return; }
    const dir = [e.x - this.x, e.z - this.z]; const l = Math.hypot(dir[0], dir[1]) || 1;
    e.takeDamage(dmg, { crit, knock: o.knock || 0.5, dir: [dir[0] / l, dir[1] / l], poise: (o.poise || 1) * S.poise, src: this });
    if (g.bossFight && e === g.bossFight.boss) g.soloBlow(o.art);
    if (!shut && !o.art) this.gainProf(e);
    if (o.stun && !e.isBoss && !e.dead) { e.staggerT = Math.max(e.staggerT, o.stun); e.state = 'stagger'; }
    if (S.leech > 0) this.heal(dmg * S.leech);
    if (S.holy && !shut && !o.art) this.holyDrain(dmg);
    if (!o.noWear && !o.art) this.wearSwing();
    g.onPlayerHit(e, dmg, crit); this.combatT = 0;
    g.hitstop(o.stop || 0.05);
    const hp = new THREE.Vector3(e.x - dir[0] / l * e.radius * 0.6, e.y + Math.min(1.4, e.height * 0.5), e.z - dir[1] / l * e.radius * 0.6);
    g.fx.hitSpark(hp, crit ? '#ffd36b' : '#fff2b0', crit);
    g.audio.play(crit ? 'hit_crit' : 'hit', { rate: rand(0.9, 1.1) * (S.wtype === 'mace' || S.wtype === 'great' ? 0.85 : 1) });
  }
  canInterrupt(e) {
    if (e.state !== 'windup' && (e.isBoss || e.state !== 'active')) return false;
    const a = e.cur; return !(e.tp || (a && (a.special === 'leap' || a.special === 'teleport' || a._enrage)));
  }
  interruptFoe(e) {
    const g = this.game; if (e.tele) { g.fx.removeTelegraph(e.tele); e.tele = null; }
    e.anim.stop(); e.anim.hurt(1); e.cur = null;
    if (e.isBoss) { e.state = 'chase'; e.atkCd = Math.max(e.atkCd || 0, 0.8); if (e.queue) e.queue = []; } else { e.staggerT = Math.max(e.staggerT || 0, 0.9); e.state = 'stagger'; }
    g.popText(e, '弾いた！', 'break', 0.7);
  }
  // durability: the weapon wears once per swing that lands, armour once per hit taken; at 0 the item breaks and is gone
  wearSwing() {
    if (this._worn === this.swingId) return; this._worn = this.swingId;
    const hand = this.stats.dual ? this.strikeHand || 'B' : 'R'; const w = equippedItem(this.save, 'weapon'), w2 = this.stats.dual ? this.stats.weapon2 : null; // (二刀流: the sword that struck)
    if (w && hand !== 'L') this.wear(w, 1); if (w2 && hand !== 'R') this.wear(w2, 1);
  }
  // 神聖剣 (v0.6.1): it draws on the life of the foe it strikes, and its durability comes back
  holyDrain(dmg) { const it = this.stats.weapon; if (!it || !it.noBreak || it.dur == null) return; const mx = maxDurOf(it); if (it.dur >= mx) return; it.dur = Math.min(mx, it.dur + Math.max(1, Math.round(dmg * HOLY_DRAIN))); if (it.dur > mx * 0.25) it.warned = 0; }
  wear(it, n) {
    if (this.game.godMode || !it || it.dur == null) return;
    it.dur = Math.max(0, it.dur - n); const mx = maxDurOf(it);
    if (it.noBreak) { if (it.dur <= 0 && !it.warned) { it.warned = 2; this.game.ui.toast(`${it.name} の耐久力が尽きた。神聖剣は壊れない。敵を斬れば耐久力が戻る`, 'warn'); } return; }
    if (it.dur <= 0) { this.breakItem(it); return; }
    const lvl = it.dur <= mx * 0.1 ? 2 : it.dur <= mx * 0.25 ? 1 : 0;
    if (lvl > (it.warned || 0)) { it.warned = lvl; this.game.ui.toast(`${it.name} の耐久力が${lvl === 2 ? '残りわずか' : '減ってきた'}！（${it.dur}/${mx}）${lvl === 2 ? '0になると壊れて失われる。' : ''}鍛冶屋で修理しよう`, 'warn'); }
  }
  breakItem(it) {
    const s = this.save, g = this.game;
    for (const k in s.equipped) if (s.equipped[k] === it.uid) s.equipped[k] = null;
    if (!s.equipped.weapon && s.equipped.weapon2) { s.equipped.weapon = s.equipped.weapon2; s.equipped.weapon2 = null; } // 二刀流: the left sword goes to the right hand
    const i = s.gear.indexOf(it); if (i >= 0) s.gear.splice(i, 1);
    g.audio.play('guard', { rate: 0.55 }); g.popText(this, '装備破損', 'hurt');
    g.ui.toast(`${it.name} が壊れて失われた…`, 'warn'); if (g.msg) g.msg('system', `${it.name} の耐久力が尽きて壊れた。`);
    this.recompute(); this.lookDirty = true;
  }
  wearArmor(guarded) {
    if (guarded) { const sh = this.stats.shield; if (sh) this.wear(sh, 1); else { const w = equippedItem(this.save, 'weapon'); if (w) this.wear(w, 1); } return; }
    for (const slot of WEAR_SLOTS) { const it = equippedItem(this.save, slot); if (it) this.wear(it, 1); }
  }
  // ---- item belt (v0.5.1): recovery / buff items set in the Items menu; switch with next / prev, use with the use key
  belt() {
    const s = this.save; if (!Array.isArray(s.belt)) s.belt = [];
    s.belt = s.belt.filter((id) => ITEMS[id] && BELT_TYPES.includes(ITEMS[id].type)).slice(0, BELT_MAX);
    if (!(s.beltI >= 0) || s.beltI >= s.belt.length) s.beltI = 0;
    return s.belt;
  }
  beltItem() { const b = this.belt(); return b.length ? b[this.save.beltI] : null; }
  beltKeys(I) {
    const n = I.act('itemNext') ? 1 : I.act('itemPrev') ? -1 : 0; if (!n) return;
    const b = this.belt(); if (b.length < 2) { if (!b.length) this.game.ui.toast('アイテムベルトが空です（メニュー → Items でセット）', 'warn'); this.game.audio.play('deny', { vol: 0.3 }); return; }
    this.save.beltI = (this.save.beltI + n + b.length) % b.length; this.game.audio.play('ui_ok', { vol: 0.25, rate: n > 0 ? 1.2 : 1.05 });
    this.game.ui.beltSwitched(this.beltItem(), n);
  }
  useBelt() {
    const id = this.beltItem(), g = this.game;
    if (!id) { g.ui.toast('アイテムベルトが空です（メニュー → Items でセット）', 'warn'); g.audio.play('deny'); return false; }
    const it = ITEMS[id];
    if (!(this.save.inv[id] > 0)) { g.ui.toast(`${it.name}を持っていない`, 'warn'); g.audio.play('deny'); return false; }
    if (it.type === 'potion') { if (this.hp >= this.stats.maxHp) { g.ui.toast('HPは満タンです'); return false; } return this.drink(id); }
    if (it.type === 'buff') { if (this.state !== 'move' && this.state !== 'guard') return false; this.useBuff(id); g.ui.toast(`${it.name}を使った`); g.popText(this, it.name, 'parry', 0.3); return true; }
    return false;
  }
  drinkBest() {
    const inv = this.save.inv; const miss = this.stats.maxHp - this.hp;
    if (miss <= 0) { this.game.ui.toast('HPは満タンです'); return; }
    const opts = ['potion_s', 'potion_m', 'potion_l'].filter((id) => inv[id] > 0);
    if (!opts.length) { this.game.ui.toast('回復薬がありません', 'warn'); this.game.audio.play('deny'); return; }
    let pickId = opts[opts.length - 1];
    for (const id of opts) { const it = ITEMS[id]; if ((it.heal * this.stats.maxHp + it.flat) * this.stats.potion >= miss * 0.9) { pickId = id; break; } }
    this.drink(pickId);
  }
  drink(id) {
    const it = ITEMS[id]; if (!it || !(this.save.inv[id] > 0)) return false;
    if (this.state !== 'move' && this.state !== 'guard') return false;
    this.state = 'drink';
    this.anim.play('drink', { speed: 1.1, onEvent: (ev) => {
      if (ev !== 'use' || this.dead || !(this.save.inv[id] > 0)) return;
      this.save.inv[id]--; if (this.save.inv[id] <= 0) delete this.save.inv[id];
      this.bleedT = 0; const amt = Math.round(this.heal((it.heal * this.stats.maxHp + it.flat) * this.stats.potion));
      this.game.fx.heal(new THREE.Vector3(this.x, this.y, this.z)); this.game.audio.play('potion'); this.game.popText(this, '+' + amt, 'heal');
    } });
    return true;
  }
  useBuff(id) {
    const it = ITEMS[id]; if (!it || !(this.save.inv[id] > 0)) return false;
    this.save.inv[id]--; if (this.save.inv[id] <= 0) delete this.save.inv[id];
    this.buffs[it.buff + '_item'] = { amount: it.amount, t: it.dur, name: it.name }; const b = this.buffs[it.buff + '_item']; this.buffs[it.buff + '_item'] = b;
    this.buffs[it.buff] = this.buffs[it.buff] || { amount: 0, t: 0 }; delete this.buffs[it.buff + '_item']; this.buffs[it.buff] = { amount: it.amount, t: it.dur, name: it.name };
    this.recompute(); this.game.fx.heal(new THREE.Vector3(this.x, this.y, this.z)); this.game.audio.play('potion', { rate: 0.8 });
    return true;
  }
  takeHit(info) {
    const g = this.game, S = this.stats;
    if (this.dead || this.invuln > 0 || g.godMode) { if (g.godMode && !this.dead) g.popText(this, '0', 'guard'); return 'none'; }
    const src = info.src;
    if (info.ground && this.lift > 0.55) return 'dodged';
    const facingSrc = src ? Math.abs(wrapAngle(Math.atan2(src.x - this.x, src.z - this.z) - this.face)) < 1.9 : true;
    if (this.iframe > 0) { g.popText(this, '回避', 'dodge'); if (S.dodgeCrit) this.counterT = 1.2; return 'dodged'; }
    if ((this.parryT > 0 || this.fortressT > 0) && info.parryable !== false && !info.unblockable && facingSrc) { this.parrySuccess(info); if (this.fortressT > 0 && src && src.takeDamage && !src.dead) this.dealDamage(src, { mul: this.skill ? this.skill.mul : 1.6, knock: 1.5, poise: 5, stop: 0.08 }); return 'parried'; }
    let dmg = info.dmg; let guarded = false, broke = false;
    const atkLv = src && src.lv ? src.lv : S.level;
    // (神聖剣, v0.16: nothing gets through its shield; a blow the stamina does not suffice for still breaks the guard)
    if (this.state === 'guard' && !info.unblockable && facingSrc && !this.parryOpen()) {
      // blocking costs stamina by how hard the hit is (better guard = cheaper); without enough stamina the guard breaks
      const cost = this.guardCost(info, atkLv);
      if (this.canSpend(cost)) { this.useSta(cost, 1.0); dmg *= (1 - S.guard); guarded = true; }
      else { this.sta = 0; this.exhaust(); this.staDelay = 1.3; this.staFlash = 0.6; dmg *= 1 - S.guard * 0.5; broke = true; }
    }
    dmg = S.holy && (guarded || broke) ? 0 : Math.max(1, Math.round(mitigate(dmg, S.def, atkLv) * (S.dmgTaken || 1))); // heavy armour (v5): less damage
    this.wearArmor(guarded || !dmg);
    this.hp -= dmg; this.combatT = 0; this.calmT = Math.min(this.calmT, 2);
    const kd = info.dir || (src ? [this.x - src.x, this.z - src.z] : [0, 0]); const l = Math.hypot(kd[0], kd[1]) || 1;
    const kb = (info.knock || 0.6) * (guarded ? 0.4 : 1);
    this.moveBy(kd[0] / l * kb, kd[1] / l * kb);
    const p = new THREE.Vector3(this.x, this.y + 1.1 + this.lift, this.z);
    if (guarded) { g.fx.guardSpark(this.guardPoint()); g.audio.play('guard', { rate: rand(0.95, 1.08) }); if (this.anim.block) this.anim.block(0.45 + info.dmg / Math.max(1, S.maxHp) * 2.5 + (info.heavy ? 0.3 : 0)); else this.anim.hurt(0.35); g.popText(this, String(dmg), 'guard'); }
    else if (broke) {
      g.fx.guardSpark(this.guardPoint()); g.fx.hitSpark(p, '#ffb06a', true); g.audio.play('guard', { rate: 0.7 }); g.audio.play('hurt', { vol: 0.8 }); this.flash(0.2, '#ffb06a');
      g.popText(this, 'ガードブレイク' + (dmg ? ' ' + dmg : ''), 'hurt'); g.shake(0.25); if (dmg) g.ui.hurtFlash();
      if (!this.anim.play('guard_break')) { this.anim.stop(); this.anim.hurt(1); } this.state = 'hurt'; this.hurtT = 0.85; this.pendAct = null;
    } else {
      g.fx.hitSpark(p, '#ff7a6a'); g.audio.play('hurt', { rate: rand(0.95, 1.05) }); this.flash(0.14, '#ff5a5a'); this.anim.hurt(1);
      g.popText(this, String(dmg), 'hurt'); g.shake(info.heavy ? 0.3 : 0.12); g.ui.hurtFlash();
      const armor = this.state === 'skill' && this.skill && ['smash', 'nova', 'flurry', 'ultimate', 'meteor'].includes(this.skill.kind);
      if (!armor) { this.anim.stop(); this.state = 'hurt'; this.hurtT = info.heavy ? 0.45 : 0.26; this.pendAct = null; }
    }
    if (this.hp <= 0) {
      if (S.lastStand && this.lastStandCd <= 0) { this.hp = 1; this.lastStandCd = 60; g.popText(this, '不屈!', 'parry'); g.fx.parryFlash(p); this.invuln = 1.0; }
      else if (g.duel) { this.hp = 1; g.endDuel(false); }
      else { this.hp = 0; this.die(); }
    }
    if (!guarded && dmg && info.ail && !this.dead) this.ailing(info.ail);
    return guarded ? 'guarded' : broke ? 'guardbreak' : 'hit';
  }
  // a failed parry leaves an opening: the guard does not block until the parry's motion is over
  parryOpen() { const c = this.anim.act && this.anim.act.cur; return !!(c && c.name === 'parry' && this.parryT <= 0); }
  // where a blocked blow lands: in front of the chest, on the raised weapon / shield
  guardPoint() { return new THREE.Vector3(this.x + this.dirX() * 0.5, this.y + 1.25 + this.lift, this.z + this.dirZ() * 0.5); }
  guardCost(info, atkLv) { const S = this.stats; const full = mitigate(info.dmg, S.def, atkLv || S.level); return clamp(10 + 70 * full / S.maxHp, 10, 60) * S.guardSta * (info.heavy ? 1.3 : 1); }
  parrySuccess(info) {
    const g = this.game, S = this.stats, src = info.src;
    const p = new THREE.Vector3(this.x + this.dirX() * 0.6, this.y + 1.2, this.z + this.dirZ() * 0.6);
    g.fx.parryFlash(p); g.audio.play('parry'); g.slowmo(0.4, 0.22); g.popText(this, 'PARRY!', 'parry'); g.shake(0.2);
    if (this.state === 'guard') this.anim.play('parry_ok'); // the blade (or shield) follows through, then settles back into the guard
    if (src && src.takeDamage && !src.dead) this.openFoes.set(src, 2.0); // every blow at this foe (nobody else) is a critical hit for 2 seconds
    this.parryT = 0; this.parryCd = 0.15; this.invuln = 0.3; this.sta = Math.min(S.maxSta, this.sta + 15);
    if (S.parryHeal) { const h = this.heal(S.maxHp * S.parryHeal); if (h > 0) g.popText(this, '+' + Math.round(h), 'heal'); }
    if (info.projectile) info.projectile.reflect(this);
    else if (src && src.onParried) { src.onParried(); if (S.parryDmg) this.dealDamage(src, { mul: 1.5, knock: 1.5, poise: 4, stop: 0.08 }); }
    g.stats.parries = (g.stats.parries || 0) + 1;
    if (S.hasShield && !S.holy && !g.duel) { const sv = this.save; sv.shieldParries = (sv.shieldParries || 0) + 1; if (src && (src.isBoss || src.isAreaBoss)) sv.bossParries = (sv.bossParries || 0) + 1; if (g.checkUniques) g.checkUniques(); } // (神聖剣's condition; v0.16.1: duels do not count)
  }
  die() { this.dead = true; this.state = 'dead'; this.anim.die(); this.game.audio.play('down'); this.game.onPlayerDeath(); }
  revive() { this.dead = false; this.rootT = this.bleedT = 0; this.openFoes.clear(); this.state = 'move'; this.hp = this.stats.maxHp; this.sta = this.stats.maxSta; this.exhausted = false; this.model.resetPose(); this.anim = new (this.anim.constructor)(this.model); this.cd = {}; this.invuln = 2; this.lift = 0; this.vy = 0; }
}
const BIP_HITS = { flurry: 5, ultimate: 5, meteor: 6, twin: 2, cross: 2, dcross: 2, drush: 9, dult: 10 };
