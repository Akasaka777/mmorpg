// Town NPCs (story characters, shopkeepers, guards) and wandering "other players" for the online atmosphere.
import { Actor } from './actor.js';
import { getType, townsfolkType } from '../data/cast.js';
import { rand, pick, TAU } from '../core/util.js';

const PLAYER_NAMES = ['ユキト', 'Ren', 'ミナ', 'カケル', 'Sora', 'リリィ', 'ハヤテ', 'Noa', 'アオイ', 'ジン', 'Kanon', 'ルカ', 'セツナ', 'Tomo', 'ヒナタ', 'Aster', 'マコト', 'シオン', 'Leo', 'ツバサ'];
const CROWD = ['いけー！', 'そこだ、斬り込め！', 'うおおお！', 'いい勝負だ！', '負けるなー！', 'すごい剣さばき！', 'もう一押し！'];
const CHATTER = [
  'パーティ募集中〜！', 'ボス部屋どこだろ？', '回復薬、多めに持っていこう', 'この街の噴水、きれいだね', 'パリィ決まると気持ちいい！',
  '鍛冶屋で+3にしたよ', 'いい武器ドロップした！', 'ログアウトできないの、本当なのかな…', '次の層まで一緒に行かない？', '塔の上には何があるんだろう',
  'スキルツリーどう振った？', '狼の群れに囲まれた…', 'ガードは右クリック長押しだよ', '今日はレベル上げだ', '宿屋で休むと全回復するよ',
];

export class NPC extends Actor {
  constructor(game, o) {
    const type = o.cast === 'folk' ? townsfolkType(o.seed || Math.floor(Math.random() * 99999), o.civ) : getType(o.cast, null, o.scale || 1);
    super(game, type, { x: o.pos[0], z: o.pos[1], radius: 0.45, scale: o.scale || 1, trail: false });
    this.calm = true; this.id = o.id; this.name = o.name || (o.cast === 'folk' ? pick(PLAYER_NAMES) : ''); this.role = o.role; this.isPlayer = o.cast === 'folk' && !o.staff; this.vendor = o.vendor; this.station = o.station; this.village = o.village; // staff: townsfolk who work here (no adventurer chatter)
    this.home = [...o.pos]; this.wander = o.wander || null; this.target = null; this.waitT = rand(0, 4);
    if (o.face) this.face = Math.atan2(o.face[0] - o.pos[0], o.face[1] - o.pos[1]);
    this.baseFace = this.face; this.talkR = o.talkR || 2.6; this.bubble = null; this.bubbleT = 0; this.chatT = rand(6, 20);
    this.work = o.work; this.interactable = o.interactable !== false; this.marker = null; this.mood = o.mood;
    if (this.work === 'hammer') this.anim.play('hammer', { loop: true, onEvent: (ev) => { if (ev === 'hit' && game.player && this.distTo(game.player) < 18) { game.audio.play('anvil', { vol: 0.25, rate: rand(0.95, 1.05) }); game.fx.burst({ x: this.x + this.dirX() * 0.9, y: this.y + 0.9, z: this.z + this.dirZ() * 0.9 }, { n: 6, color: '#ffb347', speed: 3, size: 0.1, frame: 1, life: 0.35 }); } } });
    if (this.work === 'wave') this.anim.play('wave', { loop: true });
    if (this.isPlayer && this.anim.setArmed) this.anim.setArmed(false); // townsfolk walk the streets with their weapons put away
    this.armT = 0;
  }
  say(text, t = 3.5) { this.bubble = text; this.bubbleT = t; }
  update(dt) {
    const p = this.game.player;
    let speed = 0;
    this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble = null;
    if (this.role === 'spectator') { // the colosseum's crowd: on their feet, waving and shouting while a duel is fought below
      const D = this.game.duel, on = !!(D && D.venue === 'colo');
      if (on !== !!this.cheering) { this.cheering = on; if (on) this.anim.play('wave', { loop: true }); else this.anim.stop(); }
      if (on) { this.chatT -= dt; if (this.chatT <= 0) { this.chatT = rand(5, 14); if (p && this.distTo(p) < 45) this.say(pick(CROWD), 2.2); } }
    }
    if (this.isPlayer) { this.chatT -= dt; if (this.chatT <= 0) { this.chatT = rand(14, 32); if (p && this.distTo(p) < 22) this.say(pick(CHATTER), 4); } }
    if (this.wander && !this.talking) {
      if (!this.target) { this.waitT -= dt; if (this.waitT <= 0) { this.target = pick(this.wander); } }
      else {
        const dx = this.target[0] - this.x, dz = this.target[1] - this.z, d = Math.hypot(dx, dz);
        if (d < 0.6) { this.target = null; this.waitT = rand(2, 7); }
        else { this.turnTo(Math.atan2(dx, dz), 6, dt); speed = 2.2; this.moveBy(this.dirX() * speed * dt, this.dirZ() * speed * dt); }
      }
    } else if (p && this.distTo(p) < 5 && !this.work) { this.turnTo(this.angleTo(p), 5, dt); }
    else if (!this.work) this.turnTo(this.baseFace, 3, dt);
    // now and then a resting adventurer draws their weapon, looks it over and puts it away again
    const A = this.anim;
    if (this.isPlayer && A.canSheathe && !A.acting) {
      if (A.armed) { this.armT += dt; if (this.armT > 4 + (this.seedT || (this.seedT = rand(0, 3)))) { A.sheathe(); this.armT = 0; } }
      else if (speed === 0 && !this.talking && Math.random() < dt * 0.012) { A.draw(); this.armT = 0; }
    }
    this.speed = speed;
    this.syncPuppet(dt, { speed });
  }
}
export { TAU };
