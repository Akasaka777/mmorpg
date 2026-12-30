// Field enemies: generic data-driven AI (idle -> chase -> telegraphed attack -> recover), poise, stagger, death dissolve.
// Also projectiles (guardable, parry-reflectable).
import * as THREE from 'three';
import { Actor } from './actor.js';
import { getType, variantType } from '../data/cast.js';
import { enemyStats } from '../data/enemies.js';
import { mitigate } from '../data/levels.js';
import { clamp, damp, wrapAngle, rand, TAU } from '../core/util.js';
import { softCircle } from '../render/textures.js';
import { addOutline } from '../render/toon.js';
import { WHEN, prowl, soar, altitude, gatherWay, hopPace, guardDen, hidden, unhide, layLow, wild, latch, letGo, callPack, leadOn, aimLeap, leapStep, chargeStep, strike } from './beasts.js';
import { FX, sneak, flip, raging, rouse, ringBell } from './pasture.js';
import { shy, rooted, breakOff, fallDown, mend, warded, seedMesh } from './forest.js';
import { baleGeo, hayMat } from '../world/ranch.js';

export class Enemy extends Actor {
  constructor(game, kind, lv, o = {}) {
    const scale = (kind.scale || 1) * (o.scale || 1);
    const type = o.hue ? variantType(kind.cast, o.hue, o.hueKey || String(o.hue), scale) : getType(kind.cast, null, scale);
    super(game, type, { x: o.x, z: o.z, radius: (kind.radius || 0.5) * scale, scale, face: rand(0, TAU), trailColor: 0xff9a7a });
    this.kind = kind; this.lv = lv; this.name = o.name || kind.name; this.elite = !!(o.elite || kind.elite);
    const st = enemyStats(kind, lv);
    this.maxHp = o.hp || st.hp; this.hp = this.maxHp; this.atk = st.atk; this.def = st.def; this.exp = st.exp; this.cr = st.cr;
    if (this.elite && !kind.elite) { this.maxHp = this.hp = Math.round(this.maxHp * 4); this.atk *= 1.35; this.def *= 1.3; this.exp *= 4; this.cr *= 5; }
    this.home = [this.x, this.z]; this.zone = o.zone;
    this.state = 'idle'; this.t = rand(0, 2); this.atkCd = rand(0.6, 1.4); this.cds = {}; this.poiseAcc = 0; this.staggerT = 0; this.hurtT = 0;
    this.wanderTarget = null; this.cur = null; this.tele = null; this.hitDone = false; this.dissolve = 0; this.alertT = 0; this.lastHitT = 0;
    this.speedMul = 1; this.windMul = 1; this.isBoss = false;
    if (o.lurk) { this.state = 'lurk'; this.rustleT = rand(0.5, 3); } // v0.11: hidden in the tall grass
  }
  get alive() { return !this.dead; }
  // whom it goes for: the player, or for a while the one its pack has been set on (v0.14: a companion may be that one)
  playerRef() { const q = this.prey; return q && this.preyT > 0 && !q.dead && !q.remove && q.root.parent ? q : this.game.player; }
  victims() { const p = this.playerRef(), q = this.game.player; return (p === q ? [q] : [p, q]).filter((v) => v && !v.dead); }
  // v0.12: is the player in sight (no wall between)? Asked again every 0.15 s. Guardians and area bosses fight on open ground
  sees(p) { if (this.isBoss || this.duelist) return true; if (!(this.seeT > this.game.time)) { this.seeT = this.game.time + 0.15; this.seeP = this.game.clearLine(this, p); } return this.seeP; }
  get lurking() { return this.state === 'lurk'; }
  // v0.11: out of the tall grass with a leap (its telegraph shows as always); the others of the pack that lie near follow
  spring(b) {
    const g = this.game, a = b || (this.kind.attacks || []).find((q) => q.out || q.anim === 'q_pounce');
    g.fx.leaves(new THREE.Vector3(this.x, this.y + 0.7, this.z), 22, 1); g.audio.play('rustle', { vol: 0.9 });
    if (!b) { this.state = 'idle'; this.aggro(); g.onAmbush(this); }
    if (a) { if (a.cd) this.cds[this.kind.attacks.indexOf(a)] = a.cd; const d = this.playerRef() ? this.distTo(this.playerRef()) : 5; if (a.name) g.popText(this, a.name, 'art', 0.35); this.startAttack({ ...a, windup: Math.min(a.windup, 0.62), lunge: clamp(d - 0.8, 2.5, 6.5) }); }
  }
  update(dt) {
    const g = this.game, p = this.playerRef();
    if (this.dead) { this.updateDeath(dt); return; }
    this.t += dt; this.atkCd -= dt; for (const k in this.cds) this.cds[k] -= dt; this.alertT -= dt; this.lastHitT += dt;
    if (this.defBreakT > 0) this.defBreakT -= dt; if (this.openT > 0) this.openT -= dt; if (this.flatT > 0) this.flatT -= dt;
    if (this.preyT > 0) { this.preyT -= dt; if (this.preyT <= 0) this.unmark(); }
    if (this.kind.den) guardDen(this, dt); if (this.rageT > 0) raging(this, dt);
    if (this.diving && this.state !== 'windup' && this.state !== 'active') { this.diving = false; this.pose = null; this.risen = true; } // (a dive that was broken off)
    if (this.risen && this.state !== 'active') { this.lift = damp(this.lift, 0, 14, dt); if (this.lift < 0.02) { this.lift = 0; this.risen = false; } }
    if (this.kind.soar && !(this.state === 'active' && this.cur && this.cur.dive)) this.lift = damp(this.lift, altitude(this), altitude(this) < this.lift ? 5 : 2.2, dt);
    const open = this.openT > 0 ? { pulse: 0.16 + Math.sin(this.t * 14) * 0.08, pulseColor: '#ffe08a', flat: this.flatT > 0 } : null; // (v0.14: an opening shows)
    if (this.staggerT > 0) { this.staggerT -= dt; if (this.lift && !this.kind.soar) this.lift = damp(this.lift, 0, 12, dt); this.syncPuppet(dt, { speed: 0, pulse: 0.25 + Math.sin(this.t * 20) * 0.1, pulseColor: '#ffe08a', down: this.felled && this.staggerT > 0.45, ...this.pose }); if (this.staggerT <= 0) { this.state = 'chase'; this.felled = false; } return; }
    if (this.hurtT > 0) { this.hurtT -= dt; this.syncPuppet(dt, { speed: 0, ...open, ...this.pose }); return; }
    if (this.vault) { this.syncPuppet(dt, { speed: this.kind.speed, ...open }); return; } // (in the middle of a leap over a fence, v0.15)
    const dP = p ? this.distTo(p) : 1e9, dY = p ? Math.abs(p.y - this.y) : 0; // dY: another level of the tower (v3.0)
    // monsters never fight inside town; a duel opponent is the exception (the arena is in town)
    const pAlive = p && !p.dead && (this.duelist || !(g.area.isTown && g.area.isTown(p.x, p.z))) && !g.cutscene;
    let moveSpeed = 0, pulse = 0, legs = null, k = null; this.look = 0;
    switch (this.state) {
      case 'idle': {
        if (pAlive && dY < 3 && dP < this.kind.aggro * (this.elite ? 1.3 : 1) && this.sees(p)) { this.aggro(); break; }
        if (this.post !== undefined) { const dx = this.home[0] - this.x, dz = this.home[1] - this.z; if (Math.hypot(dx, dz) > 0.6) { this.turnTo(Math.atan2(dx, dz), 5, dt); moveSpeed = 1.6; } else this.turnTo(this.post, 3, dt); break; } // (it stands guard)
        if (this.kind.still) break; // (v0.18: it stands where it has grown)
        if (!this.wanderTarget || this.t > 4) { this.t = 0; const a = rand(0, TAU), r = rand(0, 6); this.wanderTarget = [this.home[0] + Math.cos(a) * r, this.home[1] + Math.sin(a) * r]; }
        const dx = this.wanderTarget[0] - this.x, dz = this.wanderTarget[1] - this.z, d = Math.hypot(dx, dz);
        if (d > 0.5 && this.t > 1.2) { this.turnTo(Math.atan2(dx, dz), 4, dt); moveSpeed = 1.3; if (this.kind.hop) { legs = 1.3; moveSpeed *= hopPace(this); } }
        break;
      }
      case 'lurk': { // crouched in the tall grass, unseen; only the grass moves now and then
        if (this.hide) { hidden(this, dt, p, dP, pAlive); break; } // (v0.14: hidden some other way, or in the middle of a fight)
        if (pAlive && dY < 3 && dP < (this.kind.ambush || 7)) { this.spring(); break; }
        this.rustleT = (this.rustleT ?? 2) - dt;
        if (this.rustleT <= 0) { this.rustleT = rand(2.6, 5.5); if (p && dP < 30) { g.fx.leaves(new THREE.Vector3(this.x, this.y + 1.1, this.z), 5, 0.5); if (dP < 22) g.audio.play('rustle', { vol: 0.6 * (1 - dP / 26) + 0.08, rate: rand(0.9, 1.2) }); } }
        if (p) this.turnTo(this.angleTo(p), dP < 24 ? 2 : 0, dt);
        break;
      }
      case 'return': {
        const dx = this.home[0] - this.x, dz = this.home[1] - this.z, d = Math.hypot(dx, dz);
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.25 * dt);
        if (d < 1.5) { this.state = this.lair ? 'lurk' : 'idle'; if (this.lair && (this.kind.disguise || this.kind.wait)) layLow(this); break; }
        this.turnTo(Math.atan2(dx, dz), 8, dt); moveSpeed = this.kind.speed; if (this.kind.hop) { legs = moveSpeed; moveSpeed *= hopPace(this); }
        break;
      }
      case 'chase': {
        if (!pAlive) { this.state = 'return'; break; }
        if ((Math.hypot(this.x - this.home[0], this.z - this.home[1]) > (this.isBoss ? 1e9 : this.kind.guard ? 22 : 48) || dY > 12) && this.lastHitT > 4) { this.state = 'return'; break; }
        // through the labyrinth: head for the next cell on the way to the player rather than straight into a wall
        const seen = this.sees(p); let want = this.angleTo(p); // (v0.12: with a wall between them it goes on round it)
        if (g.area.mazeRoute) { this.routeT = (this.routeT || 0) - dt; if (this.routeT <= 0) { this.routeT = 0.3; this.wp = g.area.mazeRoute(this.x, this.z, p.x, p.z, this.y, p.y); } if (this.wp && (dP > 2.6 || dY > 1.5 || !seen)) want = Math.atan2(this.wp[0] - this.x, this.wp[1] - this.z); }
        if (this.asideT > 0) { this.asideT -= dt; want += this.asideS * 1.25; } // (round whatever it was held up by)
        if (this.kind.soar) { moveSpeed = soar(this, dt, p, dP, seen && dY < 2.5, want); break; }
        if (this.kind.sneak) { moveSpeed = sneak(this, dt, p, dP, seen && dY < 2.5, want); break; }
        if (this.kind.prowl) { moveSpeed = prowl(this, dt, p, dP, seen && dY < 2.5, want); break; }
        if (this.kind.shy) { moveSpeed = shy(this, dt, p, dP, seen && dY < 2.5, want); break; }
        if (this.kind.still) { moveSpeed = rooted(this, dt, p, dP, seen && dY < 2.5, want); break; }
        this.turnTo(this.kind.hop ? gatherWay(this, want, dP) : want, 7, dt);
        if (this.atkCd <= 0 && dY < 2.5 && !this.game.attackBusy(this) && seen) { const a = this.chooseAttack(dP); if (a) { if (a.how) strike(this, a, p); else this.startAttack(a); break; } }
        const keep = this.kind.keep;
        const stopAt = keep ? keep : Math.max(1.3, this.radius + p.radius + 0.9);
        if (dP > stopAt + 0.4 || dY > 2.5 || (!seen && g.area.mazeRoute && this.wp)) { moveSpeed = this.kind.speed * this.speedMul; if (this.kind.hop) { legs = moveSpeed; moveSpeed *= hopPace(this); } }
        else if (this.kind.hop) { /* it waits where it is */ }
        else if (keep && dP < keep - 1.5) { moveSpeed = -this.kind.speed * 0.6; }
        else { // circle-strafe slightly while waiting
          const sx = Math.cos(this.face), sz = -Math.sin(this.face), dir = Math.sin(this.t * 0.7 + this.x) > 0 ? 1 : -1;
          this.moveBy(sx * dir * 1.2 * dt, sz * dir * 1.2 * dt);
        }
        break;
      }
      case 'windup': {
        const a = this.cur; const T = a.windup * this.windMul; this.t += 0;
        this.wt += dt;
        if (this.wt < T * 0.7 && p && a.track !== false && !this.leapTo) { this.turnTo(this.aimAt(p, a), a.pass || a.fit || a.charge ? 9 : 6, dt); }
        pulse = this.wt > T * 0.5 ? (0.35 + Math.sin(this.wt * 30) * 0.15) : 0;
        if (this.wt >= T) this.beginActive();
        break;
      }
      case 'active': {
        const a = this.cur; if (this.leapTo) { leapStep(this, a, dt); break; }
        this.wt += dt; let over = false;
        if (a.lunge && this.wt < a.active) { const sp = a.lunge / a.active; this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); }
        if (a.side && this.wt < a.active) { const s = this.passS * a.side / a.active * dt; this.moveBy(Math.cos(this.face) * s, -Math.sin(this.face) * s); if (Math.random() < 0.5) g.fx.dust(new THREE.Vector3(this.x, this.y, this.z), 1); }
        if (a.rise) { this.lift = Math.sin(Math.min(1, this.wt / a.active) * Math.PI) * a.rise; this.risen = true; }
        if (a.charge) { over = chargeStep(this, a, dt); legs = Math.min(a.charge, 9.5); } // (its legs run with it)
        if ((a.lunge || a.charge || a.side || a.beam) && !this.hitDone && this.state === 'active') this.checkHit(a, true);
        if (this.state === 'active' && (over || this.wt >= a.active)) { if (a.roll && !this.bit) { flip(this, a.roll); break; } this.state = 'recover'; this.wt = 0; if (a.open) this.openT = a.open; if (a.flat) this.flatT = this.openT = a.flat; if (a.tumble && !this.landed) flip(this, a.tumble); if (this.tele) { g.fx.removeTelegraph(this.tele); this.tele = null; } }
        break;
      }
      case 'recover': {
        this.wt += dt; if (this.wt >= this.cur.recover * (this.recMul || 1)) this.afterBlow();
        break;
      }
      default: moveSpeed = wild(this, dt, p, dP, pAlive); // (beasts.js: turning about, slipping off, digging, hanging on to a leg...)
    }
    const x0 = this.x, z0 = this.z;
    if (moveSpeed !== 0) this[this.state === 'idle' || moveSpeed < 0 ? 'moveBy' : 'walkBy'](this.dirX() * moveSpeed * dt, this.dirZ() * moveSpeed * dt); // (on its way somewhere it leaps over low walls)
    if (this.state === 'chase') this.heldUp(dt, moveSpeed, Math.hypot(this.x - x0, this.z - z0));
    if (!this.gone && !this.trunk && !this.pose && !(this.state === 'active' && this.leapTo) && this.state !== 'latch' && this.state !== 'dig') this.separate(dt);
    if (g.area.townClamp && !this.duelist) { const c = g.area.townClamp(this.x, this.z); if (c) { this.x = c[0]; this.z = c[1]; } }
    this.speed = Math.abs(moveSpeed); k = pulse ? null : open;
    this.syncPuppet(dt, { speed: legs ?? this.speed, pulse, pulseColor: '#ff3a3a', crouch: this.state === 'lurk', look: this.look, gnaw: this.state === 'latch', wrap: this.state === 'latch' && !!this.grip.wrap, hop: this.kind.hop, flat: this.flatT > 0, ...k, ...this.pose });
  }
  // something stands right in its way (the crystal of the sanctuary, a rock) and it does not slide off: a few steps to one side, then on;
  // held up again soon, it tries the other side and goes farther
  heldUp(dt, sp, got) {
    this.freeT = (this.freeT || 0) + dt; if (sp <= 0 || this.vault || got > sp * dt * 0.35) { this.heldT = 0; return; }
    this.heldT = (this.heldT || 0) + dt; if (this.heldT < 0.25) return;
    this.heldN = this.freeT < 3 ? Math.min(4, (this.heldN || 0) + 1) : 1; this.heldT = this.freeT = 0; this.asideS = this.asideS ? -this.asideS : Math.random() < 0.5 ? -1 : 1; this.asideT = 0.5 * this.heldN;
  }
  // which way to strike: at its prey, or (a.pass) just past it on one side
  aimAt(p, a = {}) { return this.angleTo(p) + (a.pass ? (this.passS || 1) * Math.asin(clamp((this.radius + p.radius) * 0.75 / Math.max(1, this.distTo(p)), 0, 0.8)) : 0); }
  // a blow is over. One that met nobody leaves the beasts of floor 1 facing the wrong way for a moment (v0.14)
  afterBlow() {
    const a = this.cur || {}, K = this.kind, p = this.playerRef(); this.cur = null; this.leapTo = null;
    if (a.lead && p && !p.dead) { leadOn(this, a, p); return; }
    if (a.then && !this.isBoss && p && !p.dead && Math.abs(p.y - this.y) < 2.5) { strike(this, a.then, p); return; } // (v0.15: a second blow out of the first)
    if (a.dmg !== undefined && (K.soar || (K.miss && !this.landed))) { this.state = 'reface'; this.wt = 0; this.openT = K.miss; return; }
    this.state = 'chase'; this.atkCd = (this.isBoss ? rand(0.4, 1.0) : rand(0.7, 1.6)) * this.windMul;
  }
  // what came of a blow: whether it met its mark at all, and what else it does to it (a.slow: [pace, seconds])
  noteHit(res, a, p) { if (res !== 'dodged') this.landed = true; if (res === 'hit' || res === 'guardbreak') { this.bit = true; if (a && a.pull && !p.dead) this.reelIn(p, a.pull); } if ((res === 'hit' || res === 'guardbreak') && a && a.slow && p.applySlow && !p.dead) { p.applySlow(a.slow[0], a.slow[1]); if (a.latch && this.state === 'active') latch(this, a, p); } return res; }
  // whoever its chain has hold of is dragged towards it (v0.15)
  reelIn(p, far) { const self = this; let t = 0.3; this.game.addHazard({ type: 'step', step(dt) { t -= dt; const dx = self.x - p.x, dz = self.z - p.z, d = Math.hypot(dx, dz), s = far / 0.3 * dt; if (d > self.radius + p.radius + 0.5 && !p.dead) p.moveBy(dx / d * s, dz / d * s); return t > 0; } }); }
  // knocked over (it ran into a wall): sec seconds of lying about
  reel(sec, text) {
    const g = this.game; if (this.tele) { g.fx.removeTelegraph(this.tele); this.tele = null; }
    this.anim.stop(); this.anim.hurt(1); this.cur = null; this.leapTo = null; this.lift = 0; this.staggerT = sec; this.state = 'stagger'; this.felled = sec >= 1.5; if (this.queue) this.queue = [];
    g.popText(this, text || (sec >= 3 ? '転倒！' : 'ひるんだ！'), 'break', 0.4); g.fx.dust(new THREE.Vector3(this.x + this.dirX() * this.radius, this.y + 0.3, this.z + this.dirZ() * this.radius), this.isBoss ? 34 : 14); g.audio.play('slam', { vol: this.isBoss ? 1 : 0.5, rate: 0.85 }); if (this.isBoss) g.shake(0.6);
  }
  unmark() { this.prey = null; this.preyT = 0; if (this.mark) { this.game.fx.removeTelegraph(this.mark); this.mark = null; } }
  separate(dt) {
    let px = 0, pz = 0;
    for (const o of this.game.enemies) { if (o === this || o.dead || o.gone || o.trunk) continue; const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), m = this.radius + o.radius; if (d < m && d > 1e-4) { const k = (m - d) * 0.5; px += dx / d * k; pz += dz / d * k; } }
    const p = this.playerRef(); if (p && !p.dead && this.lift < 1.6) { const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz), m = this.radius + p.radius; if (d < m && d > 1e-4) { px += dx / d * (m - d); pz += dz / d * (m - d); } }
    for (const a of this.game.allies) { const dx = this.x - a.x, dz = this.z - a.z, d = Math.hypot(dx, dz), m = this.radius + 0.45; if (d < m && d > 1e-4) { px += dx / d * (m - d) * 0.5; pz += dz / d * (m - d) * 0.5; } }
    if (px || pz) this.moveBy(px, pz); // collision-resolved, so crowding never pushes anyone into a wall
  }
  aggro() {
    if (this.state === 'chase') return;
    this.state = 'chase'; this.alertT = 1.0; this.atkCd = Math.max(this.atkCd, rand(0.5, 1.0));
    this.game.onAggro(this);
    if (this.kind.pack) for (const o of this.game.enemies) if (!o.dead && o !== this && !o.hide && o.kindId !== 'fang_guard' && (o.state === 'idle' || o.state === 'lurk') && o.distTo(this) < 14 && Math.abs(o.y - this.y) < 3) { o.state = 'chase'; o.alertT = 1; o.atkCd = rand(0.8, 1.8); }
  }
  chooseAttack(d) {
    if (this.kind.mix) return this.nextBlow(d);
    const opts = (this.kind.attacks || []).filter((a, i) => (this.cds[i] || 0) <= 0 && d <= a.range + this.radius && d >= (a.minRange || 0) && (!a.how || !a.when || !this.playerRef() || WHEN[a.when](this, this.playerRef())));
    if (!opts.length) return null;
    // prefer special (cooldown) attacks when available
    const special = opts.filter((a) => a.cd); const pickFrom = special.length && Math.random() < 0.6 ? special : opts;
    const a = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    const i = this.kind.attacks.indexOf(a); if (a.cd) this.cds[i] = a.cd;
    return a;
  }
  // a slow, heavy one (`mix`) makes up its mind first and then comes as close as that blow needs; never the same plain blow twice running
  nextBlow(d) {
    const A = this.kind.attacks, g = this.game, p = this.playerRef(), near = (a) => d <= a.range + this.radius;
    if (!this.mind || g.time > this.mindT || d < (this.mind.minRange || 0)) {
      const L = A.filter((a, i) => (this.cds[i] || 0) <= 0 && d >= (a.minRange || 0) && a !== this.lastA && (!a.when || !p || WHEN[a.when](this, p))), sp = L.filter((a) => a.cd), pl = L.filter((a) => !a.cd), from = sp.length && (Math.random() < 0.6 || !pl.some(near)) ? sp : pl;
      this.mind = from.length ? from[Math.floor(Math.random() * from.length)] : null; this.mindT = g.time + 3; if (!this.mind) return null;
    }
    const a = this.mind; if (!near(a)) return null; this.mind = null; if (a.cd) this.cds[A.indexOf(a)] = a.cd; else this.lastA = a; return a;
  }
  startAttack(a) {
    const g = this.game;
    this.cur = a; this.state = 'windup'; this.wt = 0; this.hitDone = false; this.landed = false; this.bit = false; this.struck = new Set(); this.leapTo = null; this.blockT = 0; this.passS = Math.random() < 0.5 ? -1 : 1; if (a.name && !a.quiet) g.popText(this, a.name, a.big ? 'bigart' : 'art', 0.35 + Math.max(0, this.lift));
    const p = this.playerRef(); if (p) this.face = this.aimAt(p, a);
    const W = a.windup * this.windMul;
    this.anim.play(a.anim, { windup: W, active: a.active, recover: a.recover * (this.recMul || 1), onEvent: (ev) => { if (ev === 'release' && a.projectile) this.fireProjectiles(a); } });
    // telegraph
    const sc = this.scale; if (a.special === 'leap' && p) { aimLeap(this, a, p); const [x, z] = this.leapTo; this.face = Math.atan2(x - this.x, z - this.z); this.tele = g.fx.telegraph({ kind: 'circle', r: a.reach, x, y: g.area.heightAt(x, z, this.y), z, dur: W, color: 0xff3b3b }); }
    else if (a.shape) {
      const self = this;
      const reach = (a.reach || 2) + (a.lunge || 0) * 0.7 + (a.shape === 'circle' ? 0 : this.radius);
      const off = a.offset || 0;
      if (a.side) this.tele = g.fx.telegraph({ kind: 'line', x: this.x, y: this.y, z: this.z, width: this.radius + 0.25, length: a.side + this.radius, angle: this.face + this.passS * Math.PI / 2, dur: W, follow: () => ({ x: self.x, y: self.y, z: self.z, angle: self.face + self.passS * Math.PI / 2 }), color: 0xff3b3b });
      else if (a.shape === 'line') {
        const len = a.beam ? a.beam + this.radius : a.len || (a.lunge ? a.lunge : (a.charge || 10) * a.active) + 1;
        this.tele = g.fx.telegraph({ kind: 'line', x: this.x, y: this.y, z: this.z, width: a.beam ? 0.6 : this.radius + 0.6, length: len, angle: this.face, dur: W, follow: () => ({ x: self.x, y: self.y, z: self.z, angle: self.face }), color: a.unblockable ? 0xff2a6a : 0xff3b3b });
      } else {
        this.tele = g.fx.telegraph({ kind: a.shape === 'arc' ? 'arc' : 'circle', arc: a.arc || 90, r: reach, x: this.x, y: this.y, z: this.z, angle: this.face, dur: W, follow: () => ({ x: self.x + self.dirX() * off, y: self.y, z: self.z + self.dirZ() * off, angle: self.face }), color: a.unblockable ? 0xff2a6a : 0xff3b3b });
      }
    }
    void sc;
    g.audio.play(this.isBoss ? 'boss_windup' : 'windup', { vol: this.isBoss ? 0.7 : 0.35, rate: rand(0.9, 1.1) });
  }
  beginActive() {
    const a = this.cur; this.state = 'active'; this.wt = 0;
    if (a.call) callPack(this, a); if (a.rouse) rouse(this, a.rouse); if (a.bell) ringBell(this, this.playerRef()); if (a.mend) mend(this, a); if (this.pose && this.leapTo) this.pose = null; if (a.fx && FX[a.fx]) FX[a.fx](this, a);
    if (!a.lunge && !a.charge && !a.side && !a.beam && !a.projectile && !this.leapTo && !a.mute) { this.checkHit(a, false); if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; } }
    if (a.shape === 'circle' && a.reach > 2.4) { const c = new THREE.Vector3(this.x + this.dirX() * (a.offset || 0), this.y, this.z + this.dirZ() * (a.offset || 0)); this.game.fx.ring(c, { color: '#ffb08a', r0: 0.5, r1: a.reach, life: 0.35 }); this.game.fx.dust(c, 10); this.game.audio.play('slam', { vol: 0.6 }); if (this.isBoss || this.scale > 1.2) this.game.shake(0.25); }
    this.game.audio.play('enemy_swing', { vol: 0.45, rate: rand(0.85, 1.1) * (this.scale > 1.5 ? 0.7 : 1) });
  }
  checkHit(a, continuous) {
    for (const p of this.victims()) if (!this.struck || !this.struck.has(p)) this.strikeAt(p, a, continuous);
  }
  strikeAt(p, a, continuous) {
    if (Math.abs(p.y - this.y) > 2.6) return;
    const off = a.offset || 0;
    const cx = this.x + this.dirX() * off, cz = this.z + this.dirZ() * off;
    const d = Math.hypot(p.x - cx, p.z - cz) - p.radius;
    let hit = false;
    if (a.shape === 'circle') hit = d <= (a.reach || 2) + (continuous ? this.radius * 0.5 : 0);
    else if (a.beam) { const dx = p.x - this.x, dz = p.z - this.z, u = dx * this.dirX() + dz * this.dirZ(), far = this.radius + a.beam * Math.min(1, this.wt / 0.19); hit = u > 0 && u < far + p.radius && Math.abs(dx * this.dirZ() - dz * this.dirX()) < 0.5 + p.radius; }
    else if (a.shape === 'line') hit = this.distTo(p) <= this.radius + p.radius + 0.4;
    else { const reach = (a.reach || 2) + this.radius; if (d <= reach) { const da = Math.abs(wrapAngle(Math.atan2(p.x - cx, p.z - cz) - this.face)); hit = da <= ((a.arc || 90) * Math.PI / 180) / 2 + 0.15 || d < this.radius * 0.6; } }
    if (!hit || (!this.isBoss && !this.duelist && !this.game.clearLine(this, p))) return; // (v0.12: a wall between them stops the blow)
    if (this.struck) this.struck.add(p); if (p === this.playerRef()) this.hitDone = true;
    const res = p.takeHit({ dmg: this.atk * (a.dmg || 1) * (this.rageK || 1), src: this, knock: a.knock ?? (a.charge ? 2.2 : 0.8), heavy: !!(a.heavy || a.charge || (a.dmg || 1) >= 1.4), unblockable: a.unblockable, parryable: !a.unblockable, ground: !!a.ground || (a.shape === 'circle' && (a.reach || 0) > 2.5 && a.fx !== 'feathers'), ail: a.ail }); this.noteHit(res, a, p); if ((a.roll || a.tip) && res === 'guarded') { flip(this, a.roll || a.tip); return; }
    if (res === 'parried' && (a.lunge || a.charge) && this.cur) { this.state = 'recover'; this.wt = 0; }
  }
  fireProjectiles(a) {
    const g = this.game, p = this.playerRef(); if (!p) return;
    const n = a.count || 1; const base = this.angleTo(p);
    for (let i = 0; i < n; i++) {
      const ang = base + (i - (n - 1) / 2) * (a.fan || 0.28);
      g.addProjectile(new Projectile(g, { kind: a.projectile, x: this.x + Math.sin(ang) * this.radius, y: this.y + (this.kind.fly ? this.type.meta.height * this.scale * 0.8 : 1.1 * this.scale), z: this.z + Math.cos(ang) * this.radius, ang, speed: a.projSpeed || (a.projectile === 'knife' ? 14 : a.projectile === 'ice' ? 15 : a.projectile === 'rock' ? 13 : a.projectile === 'leaf' ? 12 : 9), color: a.color, dmg: this.atk * (a.dmg || 1), owner: this, ail: a.ail, knock: a.projectile === 'bale' ? 2 : undefined, heavy: a.projectile === 'bale' || undefined, homing: a.projectile === 'orb' || a.projectile === 'silver' ? 1.2 : a.homing || 0 }));
    }
    g.audio.play(['knife', 'rock', 'ice', 'leaf', 'bale', 'seed', 'nut', 'arrow'].includes(a.projectile) ? 'throw' : 'magic', { vol: 0.5 });
  }
  takeDamage(dmg, info) {
    const g = this.game;
    if (this.dead || this.gone) return; if (!info.ally) { const k = warded(g, this, g.player); if (k < 1) { dmg = Math.max(1, Math.round(dmg * k)); g.popText(this, '年輪の守り', 'guard', 0.5); } } if (this.trunk) { if (this.hide) unhide(this); fallDown(this, 1); } if (this.hide) unhide(this); if (this.state === 'latch') letGo(this, true);
    if (g.devFlag && g.devFlag('oneHit') && !this.duelist) dmg = Math.max(dmg, this.hp);
    this.hp -= dmg; this.lastHitT = 0;
    this.flash(0.1, info.crit ? '#fff4c0' : '#ffffff');
    if (['idle', 'return', 'lurk', 'slip'].includes(this.state)) this.aggro();
    const kb = (info.knock || 0.5) / Math.max(1, this.scale * (this.isBoss ? 2.5 : this.elite ? 1.6 : 1));
    if (info.dir) this.moveBy(info.dir[0] * kb, info.dir[1] * kb);
    g.popText(this, String(dmg), info.ally ? 'ally' : info.crit ? 'crit' : 'dmg');
    this.poiseAcc += info.poise || 1;
    const poise = this.isBoss ? this.kind.poise : (this.kind.poise || 1) * (this.elite ? 2 : 1);
    if (this.hp > 0 && breakOff(this)) this.poiseAcc = 0; // (v0.18: a spell broken off)
    else if (this.poiseAcc >= poise) {
      this.poiseAcc = 0;
      if (!this.isBoss || this.state !== 'active') {
        this.anim.hurt(1);
        if (['windup', 'chase', 'recover', 'reface', 'gather', 'heel'].includes(this.state)) { if (this.tele) { g.fx.removeTelegraph(this.tele); this.tele = null; } if (this.state === 'windup') { this.anim.stop(); this.state = 'chase'; this.atkCd = 0.5; this.cur = null; this.leapTo = null; } this.hurtT = this.isBoss ? 0.15 : 0.28; }
      }
    } else this.anim.hurt(0.4);
    if (this.hp <= 0) { if (this.duelist) { this.hp = 1; g.endDuel(true); return; } this.hp = 0; this.die(); }
  }
  // run down by the herd (v0.15): hurt and thrown aside, but it takes the player to finish it off
  trample(d) { if (this.dead || this.gone) return; this.hp -= d; this.game.popText(this, String(d), 'ally'); this.flash(0.12, '#ffd0a0'); this.anim.hurt(1); if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; } this.anim.stop(); this.cur = null; this.leapTo = null; this.plan = null; if (this.hide) unhide(this); this.staggerT = 1.4; this.felled = true; this.state = 'stagger'; }
  onParried() {
    if (this.dead) return;
    if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; }
    this.anim.stop(); this.anim.hurt(1);
    this.felled = !!(this.cur && (this.cur.roll || this.cur.tip || this.cur.tumble)); if (this.felled) this.defBreakT = 2; this.staggerT = this.isBoss ? 1.3 : 2.0; this.state = 'stagger'; this.cur = null; this.leapTo = null; this.plan = null;
    this.game.popText(this, 'BREAK', 'break');
  }
  die() {
    if (this.dead) return;
    this.dead = true; this.state = 'dead'; this.deathT = 0; if (this.hide) unhide(this); this.pose = null; this.unmark();
    if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; }
    this.anim.die();
    this.game.onEnemyKilled(this);
  }
  moveBy(dx, dz) { if (!(this.kind && this.kind.pin)) super.moveBy(dx, dz); } // (v0.18: what is rooted stays where it is)
  updateDeath(dt) {
    this.deathT += this.isBoss && this.kind.pin ? dt * 0.42 : dt; // (a great tree falls slowly)
    if (this.deathT > 0.45) { this.dissolve = clamp((this.deathT - 0.45) / 0.6, 0, 1); this.puppet.u.uDissolve.value = this.dissolve * 1.05; if (!this.motes) { this.motes = true; this.game.fx.deathMotes(new THREE.Vector3(this.x, this.y + 0.3, this.z), this.isBoss ? '#ffe9a0' : '#bfefff', this.isBoss ? 80 : 26, this.scale); this.game.audio.play('vanish', { vol: 0.5 }); } }
    if (this.deathT > 1.2) this.remove = true; if (this.lift) this.lift = damp(this.lift, 0, 7, dt);
    this.syncPuppet(dt, { speed: 0 });
  }
  dispose() { if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; } if (this.hide && this.hide.out) this.hide.out.glow.visible = false; if (this.hide && this.hide.tele) this.game.fx.removeTelegraph(this.hide.tele); if (this.mound) this.game.world.remove(this.mound); if (this.leaf) this.game.world.remove(this.leaf); this.unmark(); super.dispose(); }
}

// ------------------------------------------------------------------ projectiles
const projTex = new Map();
function projMaterial(color) { if (!projTex.has(color)) projTex.set(color, new THREE.SpriteMaterial({ map: softCircle(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); return projTex.get(color); }
// a thrown leaf: a folded blade as long as a hand
let _leaf = null;
function leafGeo() { if (_leaf) return _leaf; const g = new THREE.BufferGeometry(), P = [[0, 0, 0.34], [0.13, 0.05, 0.02], [0, 0, 0], [-0.13, 0.05, 0.02], [0, 0, -0.3]]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 4, 2, 1, 4, 3, 2].flatMap((i) => P[i]), 3)); g.computeVertexNormals(); return (_leaf = g); }
export class Projectile {
  constructor(game, o) {
    this.game = game; Object.assign(this, o);
    this.vx = Math.sin(o.ang) * o.speed; this.vz = Math.cos(o.ang) * o.speed; this.vy = o.vy || 0;
    this.life = o.life || 3.2; this.radius = o.radius || 0.45; this.hostile = true; this.done = false;
    const colors = { knife: '#e8eef6', orb: '#9fe0ff', fire: '#ff9a4a', rock: '#c8a080', bale: '#e2c069', wave: o.color || '#c77dff', leaf: '#a8e070', dark: '#c77dff', ice: '#bfeaff', silver: '#e6edf8', seed: '#c98a4a', nut: '#b5793e', spore: '#e6c23c', arrow: '#ffe2a0', sprite: '#c4ee6a', pwave: o.color || '#9fd8ff' };
    this.color = colors[o.kind] || '#ffffff';
    this.group = new THREE.Group();
    if (o.kind === 'knife') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.5), new THREE.MeshBasicMaterial({ color: 0xe8eef6 })); this.group.add(m); this.spin = m; }
    else if (o.kind === 'ice') { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xdff6ff })); m.scale.set(0.7, 0.7, 2.6); this.group.add(m); }
    else if (o.kind === 'leaf') { const m = new THREE.Mesh(leafGeo(), new THREE.MeshBasicMaterial({ color: 0x9ddc62, side: THREE.DoubleSide })); this.group.add(m); this.whirl = m; }
    else if (o.kind === 'rock') { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 * (o.size || 1), 0), new THREE.MeshToonMaterial({ color: 0x9a8070 })); this.group.add(m); this.spin = m; this.radius = 0.7 * (o.size || 1); }
    else if (o.kind === 'bale') { const m = new THREE.Mesh(baleGeo(), hayMat()); m.castShadow = true; addOutline(m, 0.03, 0x7a5a24); const k = (o.size || 1) * 0.85; m.scale.setScalar(k); this.group.add(m); this.roll = m; this.radius = 0.85 * k + 0.15; this.r0 = 0.75 * k; }
    else if (o.kind === 'wave' || o.kind === 'pwave') { const sz = o.size || 1; const s = new THREE.Mesh(new THREE.TorusGeometry(1.4 * sz, 0.16 * sz, 4, 24, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); s.rotation.x = o.kind === 'pwave' ? 0 : -Math.PI / 2; s.rotation.z = o.kind === 'pwave' ? Math.PI * 0.05 : Math.PI * 0.05; if (o.kind === 'pwave') s.rotation.y = 0; this.group.add(s); this.waveMesh = s; this.radius = 1.3 * sz; this.hitSet = new Set(); }
    if (o.kind !== 'bale') { const glow = new THREE.Sprite(projMaterial(this.color)); glow.scale.setScalar(['knife', 'leaf', 'seed', 'nut', 'arrow'].includes(o.kind) ? 0.6 : o.kind === 'wave' ? 2.2 : 1.1); this.group.add(glow); }
    if (['seed', 'nut', 'arrow'].includes(o.kind)) { const m = seedMesh(o.kind); this.group.add(m); if (o.kind === 'arrow') this.radius = 0.38; else this.spin = m; }
    if (o.kind === 'orb' || o.kind === 'fire' || o.kind === 'silver' || o.kind === 'sprite') { const core = new THREE.Sprite(projMaterial('#ffffff')); core.scale.setScalar(0.45); this.group.add(core); }
    this.group.position.set(o.x, o.y, o.z); this.group.rotation.y = o.ang;
    game.world.add(this.group);
  }
  reflect(player) {
    this.hostile = false; this.owner2 = player;
    const tgt = this.owner && !this.owner.dead ? this.owner : this.game.nearestEnemy(player, 20);
    const ang = tgt ? Math.atan2(tgt.x - this.x, tgt.z - this.z) : player.face;
    const sp = this.speed * 1.6; this.vx = Math.sin(ang) * sp; this.vz = Math.cos(ang) * sp; this.life = 2.5; this.homing = 0; this.target = tgt;
    this.dmg = player.stats.atk * 2.0;
  }
  update(dt) {
    const g = this.game; this.life -= dt;
    if (this.homing && this.hostile && g.player && !g.player.dead) { const want = Math.atan2(g.player.x - this.x, g.player.z - this.z); const cur = Math.atan2(this.vx, this.vz); const na = cur + wrapAngle(want - cur) * Math.min(1, this.homing * dt); const sp = Math.hypot(this.vx, this.vz); this.vx = Math.sin(na) * sp; this.vz = Math.cos(na) * sp; }
    const x0 = this.x, z0 = this.z; this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt;
    const wy = Math.max(this.y, g.area.heightAt(this.x, this.z, this.y) + 1); // v0.12: nothing flies on through a wall, the sword waves included
    if (g.area.col && g.area.col.walled && g.area.col.walled(x0, wy, z0, this.x, wy, this.z)) { this.x = x0; this.z = z0; this.done = true; }
    if (this.roll) { this.y = g.area.heightAt(this.x, this.z, this.y - 0.3) + this.r0; this.roll.rotation.x += this.speed / this.r0 * dt * (this.hostile ? 1 : 1.6); if (Math.random() < 0.6) g.fx.burst(new THREE.Vector3(this.x, this.y - this.r0 * 0.6, this.z), { n: 1, color: '#e2c069', speed: 2, size: 0.16, frame: 7, gravity: 8, life: 0.5, alpha: true }); }
    if (this.kind === 'wave') this.y = g.area.heightAt(this.x, this.z, this.y - 0.3) + 0.3;
    if (this.kind === 'pwave' && this.waveMesh) { this.waveMesh.material.opacity = Math.min(0.9, this.life * 2); }
    this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = Math.atan2(this.vx, this.vz); if (this.kind === 'arrow') this.group.rotation.x = -Math.atan2(this.vy, Math.hypot(this.vx, this.vz));
    if (this.spin) this.spin.rotation.x += dt * 18; if (this.whirl) this.whirl.rotation.z += dt * 15;
    if ((this.kind === 'orb' || this.kind === 'fire' || this.kind === 'silver' || this.kind === 'ice' || this.kind === 'sprite') && Math.random() < 0.6) g.fx.add.spawn({ x: this.x, y: this.y, z: this.z, vx: 0, vy: 0.3, vz: 0, life: 0.35, size: 0.35, size1: 0.05, color: [1, 1, 1].map((v, i) => new THREE.Color(this.color).toArray()[i]), frame: 0 });
    if (this.done) { /* stopped by a wall */ } else if (this.hostile) {
      const p = g.player;
      if (p && !p.dead && Math.abs(p.y + 1 - this.y) < 2.2 && Math.hypot(p.x - this.x, p.z - this.z) < this.radius + p.radius) {
        const res = p.takeHit({ dmg: this.dmg, src: this.owner, knock: this.knock ?? 0.7, heavy: !!this.heavy, projectile: this, unblockable: this.unblockable, parryable: !this.unblockable, ground: this.kind === 'wave', ail: this.ail });
        if (res !== 'parried' && res !== 'dodged') this.done = true;
      }
    } else {
      for (const e of g.enemies) { if (e.dead || e.friendly || e.state === 'dormant' || (this.hitSet && this.hitSet.has(e)) || Math.abs(e.y + 1 - this.y) > 2.6) continue; if (Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius) { const raw = Math.max(1, Math.round(mitigate(this.dmg, e.def, g.player.stats.level))), dmg = this.pierce ? g.player.pastHabit(e, raw, null, this.move, this.swing) : raw; if (dmg === null) { this.hitSet.add(e); continue; } if (g.bossFight && e === g.bossFight.boss) g.soloBlow(); e.takeDamage(dmg, { crit: !this.pierce, knock: 1, dir: [this.vx, this.vz].map((v) => v / Math.hypot(this.vx, this.vz)), poise: 4 }); g.onPlayerHit(e, dmg); g.fx.hitSpark(new THREE.Vector3(e.x, e.y + 1, e.z), '#ffe08a', true); g.audio.play('hit_crit'); if (this.pierce) this.hitSet.add(e); else { this.done = true; break; } } }
      if (!this.done) for (const w of g.player.trees()) { if ((this.hitSet && this.hitSet.has(w)) || this.y < w.y - 0.5 || this.y > w.y + 4.5 * w.s || Math.hypot(w.x - this.x, w.z - this.z) > this.radius + w.radius) continue; g.area.walkers.chop(w, g, this); if (this.pierce) this.hitSet.add(w); else { this.done = true; break; } } // (v0.18.1.1)
    }
    const col = g.area.col; if (col && this.kind !== 'wave' && this.kind !== 'pwave') { const [rx, rz] = col.resolve(this.x, this.z, 0.1, this.y - 1, this.y - g.area.heightAt(this.x, this.z, this.y - 1)); if (Math.abs(rx - this.x) + Math.abs(rz - this.z) > 0.01) this.done = true; }
    if (this.life <= 0) this.done = true;
    if (this.done && this.roll) { const c = new THREE.Vector3(this.x, this.y, this.z); for (const k of ['#e2c069', '#cda54e', '#f0d890']) g.fx.burst(c, { n: 14, color: k, speed: 6, size: 0.24, frame: 7, gravity: 9, vy: 2, life: 0.8, alpha: true }); g.audio.play('rustle', { vol: 0.8, rate: 0.7 }); }
    if (this.done) { g.fx.burst(new THREE.Vector3(this.x, this.y, this.z), { n: 8, color: this.color, speed: 4, size: 0.15, life: 0.3 }); g.world.remove(this.group); }
    return !this.done;
  }
  dispose() { this.game.world.remove(this.group); }
}
