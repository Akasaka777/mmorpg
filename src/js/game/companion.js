// Party companion: follows the player, engages nearby enemies, and chats now and then.
// Enemies keep targeting the player, so companions never die; their damage scales with the player's attack.
import { allyBlow } from './habit.js';
import * as THREE from 'three';
import { Actor } from './actor.js';
import { playerType } from '../data/cast.js';
import { rand, pick } from '../core/util.js';
import { mitigate } from '../data/levels.js';

const BARKS = ['そっちは任せた！', 'いい調子！', '囲まれないように！', '回復は早めにね！', 'まだいける！', 'ナイス！'];
const CHEERS = ['がんばれー！', 'そこだ！', '負けるな！', 'いい動き！', '落ち着いていこう！', '見てるよ！'];

export class Companion extends Actor {
  constructor(game, def, slot, x, z) {
    const gear = { weapon: { uid: 'cw_' + def.id, wtype: def.wtype, grade: 1 }, shield: def.shield ? { uid: 'cs_' + def.id, slot: 'shield', look: 'round', grade: 1 } : null };
    super(game, playerType(def.app, gear), { x, z, radius: 0.45, trailColor: 0xbfe8ff });
    this.def = def; this.slot = slot; this.name = def.name; this.isCompanion = true;
    this.atkT = rand(0.5, 1.2); this.combo = 0; this.target = null; this.barkT = rand(12, 25);
    this.bubble = null; this.bubbleT = 0;
  }
  // v0.14: a pack may be set on a companion: it flinches (and says so), but nobody of the party can fall
  takeHit(info) {
    const g = this.game; if (Math.random() < 0.3) { g.popText(this, '回避', 'dodge'); return 'dodged'; }
    this.anim.hurt(1); this.flash(0.14, '#ff5a5a'); g.popText(this, String(Math.max(1, Math.round(info.dmg * 0.6))), 'ally'); g.audio.play('hurt', { vol: 0.35, rate: 1.15 }); this.atkT = Math.max(this.atkT, 0.4);
    if (info.src) { const a = Math.atan2(this.x - info.src.x, this.z - info.src.z), k = (info.knock || 0.6) * 0.5; this.moveBy(Math.sin(a) * k, Math.cos(a) * k); } if (this.bubbleT <= 0 && Math.random() < 0.35) this.say(pick(['くっ…！', 'こっちに来た！', 'まだ平気！']), 1.6); return 'hit';
  }
  say(text, t = 3) { this.bubble = text; this.bubbleT = t; }
  pickTarget() {
    const g = this.game, p = g.player; let best = null, bd = 1e9;
    for (const e of g.enemies) {
      if (e.dead || e.gone || e.lift > 1.5 && !e.isBoss || e.state === 'dormant' || e.state === 'lurk' || e.duelist || e.friendly || Math.abs(e.y - p.y) > 3 || Math.abs(e.y - this.y) > 3) continue;
      const dp = Math.hypot(e.x - p.x, e.z - p.z); if (dp > 16) continue;
      const d = this.distTo(e); if (d < bd && (g.clearLine(this, e) || g.clearLine(p, e))) { bd = d; best = e; }
    }
    return best;
  }
  update(dt) {
    const g = this.game, p = g.player; if (!p) return;
    this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble = null;
    // duels are one-on-one: party members are not participants and watch from outside the arena
    if (g.duel && g.duel.c) return this.spectate(dt, g.duel);
    let speed = 0;
    // stay with the player (teleport if left far behind, e.g. after a dash or warp)
    const dP = this.distTo(p);
    const pr = g.area.roomAt ? g.area.roomAt(p.x, p.z) : null; // the player is inside a walk-in building (v2.10)
    const dY = Math.abs(p.y - this.y); // another storey (v2.10.1): give the stairs a little longer before catching up
    this.farT = dP > 9 || dY > 2 ? (this.farT || 0) + dt : 0; // stuck behind a wall for a while: catch up
    if (dP > 40 || this.farT > (dP > 9 ? 4 : 7)) { this.farT = 0; const a = p.face + Math.PI + (this.slot ? 0.7 : -0.7), k = pr ? 1.2 : 2.5; this.x = p.x + Math.sin(a) * k; this.z = p.z + Math.cos(a) * k; this.y = p.y; if (pr) [this.x, this.z] = g.area.clampIn(pr, this.x, this.z, 0.7, p.y, [p.x, p.z]); [this.x, this.z] = g.area.col.resolve(this.x, this.z, this.radius, this.y); }
    if (!this.target || this.target.dead || this.target.state === 'dormant' || Math.hypot(this.target.x - p.x, this.target.z - p.z) > 18) this.target = g.cutscene ? null : this.pickTarget();
    const t = this.target;
    // allies put their weapons away when nothing is around for 5 s and draw them again when a fight starts
    const A = this.anim; this.calmT = t && !g.cutscene ? 0 : (this.calmT || 0) + dt;
    if (A.canSheathe) {
      if (t && !g.cutscene && !A.armed && !A.acting) A.draw({ speed: 1.25 });
      else if (this.calmT > 5 && A.armed && !A.acting) A.sheathe();
    }
    if (t && !g.cutscene) {
      const want = t.radius + 1.6, d = this.distTo(t);
      let ta = this.angleTo(t); if (g.area.mazeRoute) { const w = g.area.mazeRoute(this.x, this.z, t.x, t.z, this.y, t.y); if (w) ta = Math.atan2(w[0] - this.x, w[1] - this.z); }
      if (d > want && !this.anim.acting) { this.turnTo(ta, 9, dt); speed = Math.min(this.def.slow ? 5.5 : 6.5, (d - want) * 4 + 1); this.moveBy(this.dirX() * speed * dt, this.dirZ() * speed * dt); }
      else if (!this.anim.acting) this.turnTo(this.angleTo(t), 9, dt);
      this.atkT -= dt;
      if (this.atkT <= 0 && d < want + 0.8 && !this.anim.acting && (A.armed || !A.canSheathe)) {
        this.atkT = this.def.fast ? rand(0.7, 1.1) : this.def.slow ? rand(1.6, 2.2) : rand(1.1, 1.6);
        this.face = this.angleTo(t); const anim = ['slash1', 'slash2', 'slash3'][this.combo++ % 3];
        this.anim.play(anim, { speed: this.def.fast ? 1.35 : this.def.slow ? 0.85 : 1.05, onEvent: (ev) => { if (ev === 'hit') this.strike(t); } });
      }
    } else {
      // follow formation behind the player
      const a = p.face + Math.PI + (this.slot ? 0.75 : -0.75); let fx = p.x + Math.sin(a) * 2.6, fz = p.z + Math.cos(a) * 2.6;
      if (pr) [fx, fz] = g.area.clampIn(pr, fx, fz, 0.7, p.y, [p.x, p.z]);
      let via = false; if (g.area.route) { const w = g.area.route(this.x, this.z, fx, fz, this.y, p.y); via = w[0] !== fx || w[1] !== fz; [fx, fz] = w; } // in and out through the doorway, up and down the stairs
      const dx = fx - this.x, dz = fz - this.z, d = Math.hypot(dx, dz);
      if (d > (via ? 0.3 : 1.2) && !this.anim.acting) { this.turnTo(Math.atan2(dx, dz), 8, dt); speed = Math.min(p.stats.moveSpeed * (p.sprinting ? 1.6 : 1.15), via ? Math.max(3, d * 2.4) : d * 2.4); this.moveBy(this.dirX() * speed * dt, this.dirZ() * speed * dt); }
      else this.turnTo(p.face, 3, dt);
    }
    this.barkT -= dt;
    if (this.barkT <= 0) { this.barkT = rand(18, 34); if (t) this.say(pick(BARKS), 2.5); }
    this.speed = speed; this.syncPuppet(dt, { speed });
  }
  // spectator spot just outside the arena's entrance (south side)
  static watchSpot(c, slot) { return [c[0] + (slot ? 3.4 : -3.4), c[1] + 9.6]; }
  spectate(dt, D) {
    const g = this.game; const [tx, tz] = D.watch ? D.watch[this.slot ? 1 : 0] : Companion.watchSpot(D.c, this.slot); let speed = 0;
    this.target = null;
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d > 30) { [this.x, this.z] = g.area.col.resolve(tx, tz, this.radius, this.y); }
    else if (d > 0.8 && !this.anim.acting) { this.turnTo(Math.atan2(dx, dz), 8, dt); speed = Math.min(5.5, d * 2.4); this.moveBy(this.dirX() * speed * dt, this.dirZ() * speed * dt); }
    else this.turnTo(Math.atan2(D.c[0] - this.x, D.c[1] - this.z), 5, dt);
    this.barkT -= dt;
    if (this.barkT <= 0 && !g.cutscene) { this.barkT = rand(7, 12); this.say(pick(CHEERS), 2.2); }
    this.speed = speed; this.syncPuppet(dt, { speed });
  }
  strike(t) {
    const g = this.game; if (!t || t.dead || t.gone || (t.lift > 1.5 && !t.isBoss) || t.state === 'dormant' || this.distTo(t) > t.radius + 3 || !g.clearLine(this, t)) return;
    const S = g.player.stats; const dmg = Math.max(1, Math.round(mitigate(S.atk * this.def.mul * rand(0.9, 1.1), t.def, S.level)));
    if (t.isBoss) allyBlow(t, dmg); // 慣れ (v0.12): the boss has to watch the companions too
    t.takeDamage(dmg, { dir: [Math.sin(this.face), Math.cos(this.face)], knock: 0.35, poise: this.def.slow ? 2 : 1, ally: true });
    g.fx.hitSpark(new THREE.Vector3(t.x, t.y + Math.min(1.6, (t.height || 1.4) * 0.6), t.z), '#bfe8ff');
    g.audio.play('hit', { vol: 0.3, rate: rand(1.1, 1.25) });
  }
}
