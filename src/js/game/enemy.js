// Field enemies: generic data-driven AI (idle -> chase -> telegraphed attack -> recover), poise, stagger, death dissolve.
// Also projectiles (guardable, parry-reflectable).
import * as THREE from 'three';
import { Actor } from './actor.js';
import { getType, variantType } from '../data/cast.js';
import { enemyStats } from '../data/enemies.js';
import { mitigate } from '../data/levels.js';
import { clamp, wrapAngle, rand, TAU } from '../core/util.js';
import { softCircle } from '../render/textures.js';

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
  playerRef() { return this.game.player; }
  // v0.12: is the player in sight (no wall between)? Asked again every 0.15 s. Guardians and area bosses fight on open ground
  sees(p) { if (this.isBoss || this.duelist) return true; if (!(this.seeT > this.game.time)) { this.seeT = this.game.time + 0.15; this.seeP = this.game.clearLine(this, p); } return this.seeP; }
  get lurking() { return this.state === 'lurk'; }
  // v0.11: out of the tall grass with a leap (its telegraph shows as always); the others of the pack that lie near follow
  spring() {
    const g = this.game, a = (this.kind.attacks || []).find((q) => q.anim === 'q_pounce');
    g.fx.leaves(new THREE.Vector3(this.x, this.y + 0.7, this.z), 22, 1); g.audio.play('rustle', { vol: 0.9 });
    this.state = 'idle'; this.aggro(); g.onAmbush(this);
    if (a) { this.cds[this.kind.attacks.indexOf(a)] = a.cd; const d = this.playerRef() ? this.distTo(this.playerRef()) : 5; this.startAttack({ ...a, windup: 0.62, lunge: clamp(d - 0.8, 2.5, 6.5) }); }
  }
  update(dt) {
    const g = this.game, p = this.playerRef();
    if (this.dead) { this.updateDeath(dt); return; }
    this.t += dt; this.atkCd -= dt; for (const k in this.cds) this.cds[k] -= dt; this.alertT -= dt; this.lastHitT += dt;
    if (this.defBreakT > 0) this.defBreakT -= dt;
    if (this.staggerT > 0) { this.staggerT -= dt; this.syncPuppet(dt, { speed: 0, pulse: 0.25 + Math.sin(this.t * 20) * 0.1, pulseColor: '#ffe08a' }); if (this.staggerT <= 0) this.state = 'chase'; return; }
    if (this.hurtT > 0) { this.hurtT -= dt; this.syncPuppet(dt, { speed: 0 }); return; }
    const dP = p ? this.distTo(p) : 1e9, dY = p ? Math.abs(p.y - this.y) : 0; // dY: another level of the tower (v3.0)
    // monsters never fight inside town; a duel opponent is the exception (the arena is in town)
    const pAlive = p && !p.dead && (this.duelist || !(g.area.isTown && g.area.isTown(p.x, p.z))) && !g.cutscene;
    let moveSpeed = 0, pulse = 0;
    switch (this.state) {
      case 'idle': {
        if (pAlive && dY < 3 && dP < this.kind.aggro * (this.elite ? 1.3 : 1) && this.sees(p)) { this.aggro(); break; }
        if (!this.wanderTarget || this.t > 4) { this.t = 0; const a = rand(0, TAU), r = rand(0, 6); this.wanderTarget = [this.home[0] + Math.cos(a) * r, this.home[1] + Math.sin(a) * r]; }
        const dx = this.wanderTarget[0] - this.x, dz = this.wanderTarget[1] - this.z, d = Math.hypot(dx, dz);
        if (d > 0.5 && this.t > 1.2) { this.turnTo(Math.atan2(dx, dz), 4, dt); moveSpeed = 1.3; }
        break;
      }
      case 'lurk': { // crouched in the tall grass, unseen; only the grass moves now and then
        if (pAlive && dY < 3 && dP < (this.kind.ambush || 7)) { this.spring(); break; }
        this.rustleT = (this.rustleT ?? 2) - dt;
        if (this.rustleT <= 0) { this.rustleT = rand(2.6, 5.5); if (p && dP < 30) { g.fx.leaves(new THREE.Vector3(this.x, this.y + 1.1, this.z), 5, 0.5); if (dP < 22) g.audio.play('rustle', { vol: 0.6 * (1 - dP / 26) + 0.08, rate: rand(0.9, 1.2) }); } }
        if (p) this.turnTo(this.angleTo(p), dP < 24 ? 2 : 0, dt);
        break;
      }
      case 'return': {
        const dx = this.home[0] - this.x, dz = this.home[1] - this.z, d = Math.hypot(dx, dz);
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.25 * dt);
        if (d < 1.5) { this.state = this.lair ? 'lurk' : 'idle'; break; }
        this.turnTo(Math.atan2(dx, dz), 8, dt); moveSpeed = this.kind.speed;
        break;
      }
      case 'chase': {
        if (!pAlive) { this.state = 'return'; break; }
        if ((Math.hypot(this.x - this.home[0], this.z - this.home[1]) > (this.isBoss ? 1e9 : 48) || dY > 12) && this.lastHitT > 4) { this.state = 'return'; break; }
        // through the labyrinth: head for the next cell on the way to the player rather than straight into a wall
        const seen = this.sees(p); let want = this.angleTo(p); // (v0.12: with a wall between them it goes on round it)
        if (g.area.mazeRoute) { this.routeT = (this.routeT || 0) - dt; if (this.routeT <= 0) { this.routeT = 0.3; this.wp = g.area.mazeRoute(this.x, this.z, p.x, p.z, this.y, p.y); } if (this.wp && (dP > 2.6 || dY > 1.5 || !seen)) want = Math.atan2(this.wp[0] - this.x, this.wp[1] - this.z); }
        this.turnTo(want, 7, dt);
        if (this.atkCd <= 0 && dY < 2.5 && !this.game.attackBusy(this) && seen) { const a = this.chooseAttack(dP); if (a) { this.startAttack(a); break; } }
        const keep = this.kind.keep;
        const stopAt = keep ? keep : Math.max(1.3, this.radius + p.radius + 0.9);
        if (dP > stopAt + 0.4 || dY > 2.5 || (!seen && g.area.mazeRoute && this.wp)) moveSpeed = this.kind.speed * this.speedMul;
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
        if (this.wt < T * 0.7 && p && a.track !== false) { this.turnTo(this.angleTo(p), 6, dt); }
        pulse = this.wt > T * 0.5 ? (0.35 + Math.sin(this.wt * 30) * 0.15) : 0;
        if (this.wt >= T) this.beginActive();
        break;
      }
      case 'active': {
        const a = this.cur; this.wt += dt;
        if (a.lunge && this.wt < a.active) { const sp = a.lunge / a.active; this.moveBy(this.dirX() * sp * dt, this.dirZ() * sp * dt); }
        if (a.charge) { this.moveBy(this.dirX() * a.charge * dt, this.dirZ() * a.charge * dt); if (Math.random() < 0.5) g.fx.dust(new THREE.Vector3(this.x, this.y, this.z), 1); }
        if ((a.lunge || a.charge) && !this.hitDone) this.checkHit(a, true);
        if (this.wt >= a.active) { this.state = 'recover'; this.wt = 0; if (this.tele) { g.fx.removeTelegraph(this.tele); this.tele = null; } }
        break;
      }
      case 'recover': {
        this.wt += dt; if (this.wt >= this.cur.recover) { this.state = 'chase'; this.atkCd = (this.isBoss ? rand(0.4, 1.0) : rand(0.7, 1.6)) * this.windMul; this.cur = null; }
        break;
      }
    }
    if (moveSpeed !== 0) this.moveBy(this.dirX() * moveSpeed * dt, this.dirZ() * moveSpeed * dt);
    this.separate(dt);
    if (g.area.townClamp && !this.duelist) { const c = g.area.townClamp(this.x, this.z); if (c) { this.x = c[0]; this.z = c[1]; } }
    this.speed = Math.abs(moveSpeed);
    this.syncPuppet(dt, { speed: this.speed, pulse, pulseColor: '#ff3a3a', crouch: this.state === 'lurk' });
  }
  separate(dt) {
    let px = 0, pz = 0;
    for (const o of this.game.enemies) { if (o === this || o.dead) continue; const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), m = this.radius + o.radius; if (d < m && d > 1e-4) { const k = (m - d) * 0.5; px += dx / d * k; pz += dz / d * k; } }
    const p = this.playerRef(); if (p && !p.dead) { const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz), m = this.radius + p.radius; if (d < m && d > 1e-4) { px += dx / d * (m - d); pz += dz / d * (m - d); } }
    for (const a of this.game.allies) { const dx = this.x - a.x, dz = this.z - a.z, d = Math.hypot(dx, dz), m = this.radius + 0.45; if (d < m && d > 1e-4) { px += dx / d * (m - d) * 0.5; pz += dz / d * (m - d) * 0.5; } }
    if (px || pz) this.moveBy(px, pz); // collision-resolved, so crowding never pushes anyone into a wall
  }
  aggro() {
    if (this.state === 'chase') return;
    this.state = 'chase'; this.alertT = 1.0; this.atkCd = Math.max(this.atkCd, rand(0.5, 1.0));
    this.game.onAggro(this);
    if (this.kind.pack) for (const o of this.game.enemies) if (!o.dead && o !== this && (o.state === 'idle' || o.state === 'lurk') && o.distTo(this) < 14) { o.state = 'chase'; o.alertT = 1; o.atkCd = rand(0.8, 1.8); }
  }
  chooseAttack(d) {
    const opts = (this.kind.attacks || []).filter((a, i) => (this.cds[i] || 0) <= 0 && d <= a.range + this.radius && d >= (a.minRange || 0));
    if (!opts.length) return null;
    // prefer special (cooldown) attacks when available
    const special = opts.filter((a) => a.cd); const pickFrom = special.length && Math.random() < 0.6 ? special : opts;
    const a = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    const i = this.kind.attacks.indexOf(a); if (a.cd) this.cds[i] = a.cd;
    return a;
  }
  startAttack(a) {
    const g = this.game;
    this.cur = a; this.state = 'windup'; this.wt = 0; this.hitDone = false;
    const p = this.playerRef(); if (p) this.face = this.angleTo(p);
    const W = a.windup * this.windMul;
    this.anim.play(a.anim, { windup: W, active: a.active, recover: a.recover, onEvent: (ev) => { if (ev === 'release' && a.projectile) this.fireProjectiles(a); } });
    // telegraph
    const sc = this.scale;
    if (a.shape) {
      const self = this;
      const reach = (a.reach || 2) + (a.lunge || 0) * 0.7 + (a.shape === 'circle' ? 0 : this.radius);
      const off = a.offset || 0;
      if (a.shape === 'line') {
        const len = (a.charge || 10) * a.active + 1;
        this.tele = g.fx.telegraph({ kind: 'line', x: this.x, y: this.y, z: this.z, width: this.radius + 0.6, length: len, angle: this.face, dur: W, follow: () => ({ x: self.x, y: self.y, z: self.z, angle: self.face }), color: a.unblockable ? 0xff2a6a : 0xff3b3b });
      } else {
        this.tele = g.fx.telegraph({ kind: a.shape === 'arc' ? 'arc' : 'circle', arc: a.arc || 90, r: reach, x: this.x, y: this.y, z: this.z, angle: this.face, dur: W, follow: () => ({ x: self.x + self.dirX() * off, y: self.y, z: self.z + self.dirZ() * off, angle: self.face }), color: a.unblockable ? 0xff2a6a : 0xff3b3b });
      }
    }
    void sc;
    g.audio.play(this.isBoss ? 'boss_windup' : 'windup', { vol: this.isBoss ? 0.7 : 0.35, rate: rand(0.9, 1.1) });
  }
  beginActive() {
    const a = this.cur; this.state = 'active'; this.wt = 0;
    if (!a.lunge && !a.charge && !a.projectile) { this.checkHit(a, false); if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; } }
    if (a.shape === 'circle' && a.reach > 2.4) { const c = new THREE.Vector3(this.x + this.dirX() * (a.offset || 0), this.y, this.z + this.dirZ() * (a.offset || 0)); this.game.fx.ring(c, { color: '#ffb08a', r0: 0.5, r1: a.reach, life: 0.35 }); this.game.fx.dust(c, 10); this.game.audio.play('slam', { vol: 0.6 }); if (this.isBoss || this.scale > 1.2) this.game.shake(0.25); }
    this.game.audio.play('enemy_swing', { vol: 0.45, rate: rand(0.85, 1.1) * (this.scale > 1.5 ? 0.7 : 1) });
  }
  checkHit(a, continuous) {
    const p = this.playerRef(); if (!p || p.dead || Math.abs(p.y - this.y) > 2.6) return;
    const off = a.offset || 0;
    const cx = this.x + this.dirX() * off, cz = this.z + this.dirZ() * off;
    const d = Math.hypot(p.x - cx, p.z - cz) - p.radius;
    let hit = false;
    if (a.shape === 'circle') hit = d <= (a.reach || 2) + (continuous ? this.radius * 0.5 : 0);
    else if (a.shape === 'line') hit = this.distTo(p) <= this.radius + p.radius + 0.4;
    else { const reach = (a.reach || 2) + this.radius; if (d <= reach) { const da = Math.abs(wrapAngle(Math.atan2(p.x - cx, p.z - cz) - this.face)); hit = da <= ((a.arc || 90) * Math.PI / 180) / 2 + 0.15 || d < this.radius * 0.6; } }
    if (!hit || (!this.isBoss && !this.duelist && !this.game.clearLine(this, p))) return; // (v0.12: a wall between them stops the blow)
    this.hitDone = true;
    const res = p.takeHit({ dmg: this.atk * (a.dmg || 1), src: this, knock: a.knock || (a.charge ? 2.2 : 0.8), heavy: !!(a.heavy || a.charge || (a.dmg || 1) >= 1.4), unblockable: a.unblockable, parryable: !a.unblockable, ground: a.shape === 'circle' && (a.reach || 0) > 2.5 });
    if (res === 'parried' && (a.lunge || a.charge)) { this.state = 'recover'; this.wt = 0; }
  }
  fireProjectiles(a) {
    const g = this.game, p = this.playerRef(); if (!p) return;
    const n = a.count || 1; const base = this.angleTo(p);
    for (let i = 0; i < n; i++) {
      const ang = base + (i - (n - 1) / 2) * 0.28;
      g.addProjectile(new Projectile(g, { kind: a.projectile, x: this.x + Math.sin(ang) * this.radius, y: this.y + (this.kind.fly ? this.type.meta.height * this.scale * 0.8 : 1.1 * this.scale), z: this.z + Math.cos(ang) * this.radius, ang, speed: a.projSpeed || (a.projectile === 'knife' ? 14 : a.projectile === 'ice' ? 15 : a.projectile === 'rock' ? 13 : a.projectile === 'leaf' ? 12 : 9), color: a.color, dmg: this.atk * (a.dmg || 1), owner: this, homing: a.projectile === 'orb' || a.projectile === 'silver' ? 1.2 : 0 }));
    }
    g.audio.play(['knife', 'rock', 'ice', 'leaf'].includes(a.projectile) ? 'throw' : 'magic', { vol: 0.5 });
  }
  takeDamage(dmg, info) {
    const g = this.game;
    if (this.dead) return;
    if (g.devFlag && g.devFlag('oneHit') && !this.duelist) dmg = Math.max(dmg, this.hp);
    this.hp -= dmg; this.lastHitT = 0;
    this.flash(0.1, info.crit ? '#fff4c0' : '#ffffff');
    if (this.state === 'idle' || this.state === 'return' || this.state === 'lurk') this.aggro();
    const kb = (info.knock || 0.5) / Math.max(1, this.scale * (this.isBoss ? 2.5 : this.elite ? 1.6 : 1));
    if (info.dir) this.moveBy(info.dir[0] * kb, info.dir[1] * kb);
    g.popText(this, String(dmg), info.ally ? 'ally' : info.crit ? 'crit' : 'dmg');
    this.poiseAcc += info.poise || 1;
    const poise = this.isBoss ? this.kind.poise : (this.kind.poise || 1) * (this.elite ? 2 : 1);
    if (this.poiseAcc >= poise) {
      this.poiseAcc = 0;
      if (!this.isBoss || this.state !== 'active') {
        this.anim.hurt(1);
        if (this.state === 'windup' || this.state === 'chase' || this.state === 'recover') { if (this.tele) { g.fx.removeTelegraph(this.tele); this.tele = null; } if (this.state === 'windup') { this.anim.stop(); this.state = 'chase'; this.atkCd = 0.5; } this.hurtT = this.isBoss ? 0.15 : 0.28; }
      }
    } else this.anim.hurt(0.4);
    if (this.hp <= 0) { if (this.duelist) { this.hp = 1; g.endDuel(true); return; } this.hp = 0; this.die(); }
  }
  onParried() {
    if (this.dead) return;
    if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; }
    this.anim.stop(); this.anim.hurt(1);
    this.staggerT = this.isBoss ? 1.3 : 2.0; this.state = 'stagger'; this.cur = null;
    this.game.popText(this, 'BREAK', 'break');
  }
  die() {
    if (this.dead) return;
    this.dead = true; this.state = 'dead'; this.deathT = 0;
    if (this.tele) { this.game.fx.removeTelegraph(this.tele); this.tele = null; }
    this.anim.die();
    this.game.onEnemyKilled(this);
  }
  updateDeath(dt) {
    this.deathT += dt;
    if (this.deathT > 0.45) { this.dissolve = clamp((this.deathT - 0.45) / 0.6, 0, 1); this.puppet.u.uDissolve.value = this.dissolve * 1.05; if (!this.motes) { this.motes = true; this.game.fx.deathMotes(new THREE.Vector3(this.x, this.y + 0.3, this.z), this.isBoss ? '#ffe9a0' : '#bfefff', this.isBoss ? 80 : 26, this.scale); this.game.audio.play('vanish', { vol: 0.5 }); } }
    if (this.deathT > 1.2) this.remove = true;
    this.syncPuppet(dt, { speed: 0 });
  }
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
    const colors = { knife: '#e8eef6', orb: '#9fe0ff', fire: '#ff9a4a', rock: '#c8a080', wave: o.color || '#c77dff', leaf: '#a8e070', dark: '#c77dff', ice: '#bfeaff', silver: '#e6edf8', pwave: o.color || '#9fd8ff' };
    this.color = colors[o.kind] || '#ffffff';
    this.group = new THREE.Group();
    if (o.kind === 'knife') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.5), new THREE.MeshBasicMaterial({ color: 0xe8eef6 })); this.group.add(m); this.spin = m; }
    else if (o.kind === 'ice') { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xdff6ff })); m.scale.set(0.7, 0.7, 2.6); this.group.add(m); }
    else if (o.kind === 'leaf') { const m = new THREE.Mesh(leafGeo(), new THREE.MeshBasicMaterial({ color: 0x9ddc62, side: THREE.DoubleSide })); this.group.add(m); this.whirl = m; }
    else if (o.kind === 'rock') { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshToonMaterial({ color: 0x9a8070 })); this.group.add(m); this.spin = m; this.radius = 0.7; }
    else if (o.kind === 'wave' || o.kind === 'pwave') { const sz = o.size || 1; const s = new THREE.Mesh(new THREE.TorusGeometry(1.4 * sz, 0.16 * sz, 4, 24, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); s.rotation.x = o.kind === 'pwave' ? 0 : -Math.PI / 2; s.rotation.z = o.kind === 'pwave' ? Math.PI * 0.05 : Math.PI * 0.05; if (o.kind === 'pwave') s.rotation.y = 0; this.group.add(s); this.waveMesh = s; this.radius = 1.3 * sz; this.hitSet = new Set(); }
    const glow = new THREE.Sprite(projMaterial(this.color)); glow.scale.setScalar(o.kind === 'knife' || o.kind === 'leaf' ? 0.6 : o.kind === 'wave' ? 2.2 : 1.1); this.group.add(glow);
    if (o.kind === 'orb' || o.kind === 'fire' || o.kind === 'silver') { const core = new THREE.Sprite(projMaterial('#ffffff')); core.scale.setScalar(0.45); this.group.add(core); }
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
    if (this.kind === 'wave') this.y = g.area.heightAt(this.x, this.z, this.y - 0.3) + 0.3;
    if (this.kind === 'pwave' && this.waveMesh) { this.waveMesh.material.opacity = Math.min(0.9, this.life * 2); }
    this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = Math.atan2(this.vx, this.vz);
    if (this.spin) this.spin.rotation.x += dt * 18; if (this.whirl) this.whirl.rotation.z += dt * 15;
    if ((this.kind === 'orb' || this.kind === 'fire' || this.kind === 'silver' || this.kind === 'ice') && Math.random() < 0.6) g.fx.add.spawn({ x: this.x, y: this.y, z: this.z, vx: 0, vy: 0.3, vz: 0, life: 0.35, size: 0.35, size1: 0.05, color: [1, 1, 1].map((v, i) => new THREE.Color(this.color).toArray()[i]), frame: 0 });
    if (this.done) { /* stopped by a wall */ } else if (this.hostile) {
      const p = g.player;
      if (p && !p.dead && Math.abs(p.y + 1 - this.y) < 2.2 && Math.hypot(p.x - this.x, p.z - this.z) < this.radius + p.radius) {
        const res = p.takeHit({ dmg: this.dmg, src: this.owner, knock: 0.7, projectile: this, unblockable: this.unblockable, parryable: !this.unblockable, ground: this.kind === 'wave' });
        if (res !== 'parried' && res !== 'dodged') this.done = true;
      }
    } else {
      for (const e of g.enemies) { if (e.dead || e.friendly || e.state === 'dormant' || (this.hitSet && this.hitSet.has(e)) || Math.abs(e.y + 1 - this.y) > 2.6) continue; if (Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius) { const raw = Math.max(1, Math.round(mitigate(this.dmg, e.def, g.player.stats.level))), dmg = this.pierce ? g.player.pastHabit(e, raw, null, this.move, this.swing) : raw; if (dmg === null) { this.hitSet.add(e); continue; } e.takeDamage(dmg, { crit: !this.pierce, knock: 1, dir: [this.vx, this.vz].map((v) => v / Math.hypot(this.vx, this.vz)), poise: 4 }); g.onPlayerHit(e, dmg); g.fx.hitSpark(new THREE.Vector3(e.x, e.y + 1, e.z), '#ffe08a', true); g.audio.play('hit_crit'); if (this.pierce) this.hitSet.add(e); else { this.done = true; break; } } }
    }
    const col = g.area.col; if (col && this.kind !== 'wave' && this.kind !== 'pwave') { const [rx, rz] = col.resolve(this.x, this.z, 0.1, this.y - 1); if (Math.abs(rx - this.x) + Math.abs(rz - this.z) > 0.01) this.done = true; }
    if (this.life <= 0) this.done = true;
    if (this.done) { g.fx.burst(new THREE.Vector3(this.x, this.y, this.z), { n: 8, color: this.color, speed: 4, size: 0.15, life: 0.3 }); g.world.remove(this.group); }
    return !this.done;
  }
  dispose() { this.game.world.remove(this.group); }
}
