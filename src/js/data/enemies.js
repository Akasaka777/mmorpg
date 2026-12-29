// Enemy archetypes. Stats are base values at level 1 and scale with level (see enemyStats).
import { MAX_LEVEL, killExp, ENEMY_GROWTH } from './levels.js';
// attacks: anim = animator action, windup/active/recover = telegraph timings, shape = hit shape.
const PROWL = '相手を見つけると近づき、周りを回って隙をうかがう', TURN = '攻撃を外した直後に向きを直す間'; // (floor 1, v0.14)
const SLOW = 'ゆっくり近づき、のけぞりにくい', REST = '大振りのあと、腕が止まる間'; // (floor 2, v0.15)
const SWARM = '壁や物陰から近づき、数で囲む', BELLY = 'ひっくり返って腹が見えた時', ROOTED = 'ほとんど動かず、近づく相手を攻撃する', STRETCH = 'つるを伸ばしきった時', LURK = '地面や物陰から不意に現れる', NECK = '噛みつきで体が伸びた時'; // (floor 3, v0.18)
// the plain blows the beasts of floor 1 share: a short shove, a blow while turning about, a short hop
const ram = (dmg, range = 2.0) => ({ label: '短い体当たり', anim: 'q_ram', range, windup: 0.5, active: 0.2, recover: 0.5, dmg, lunge: range, fit: true, shape: 'arc', arc: 76, reach: 0.75 });
const turn = (dmg, reach = 1.35) => ({ label: '向きを変えての一撃', anim: 'q_turn', range: reach - 0.1, windup: 0.62, active: 0.24, recover: 0.55, dmg, lunge: 0.7, shape: 'arc', arc: 120, reach });
const hop = (dmg, range = 3.5) => ({ label: '小さく跳んで襲う', anim: 'q_hop', range, minRange: 1.6, windup: 0.55, active: 0.36, recover: 0.55, dmg, lunge: range, fit: true, shape: 'arc', arc: 70, reach: 0.85 });
export const ENEMIES = {
  slime: { name: 'グリーンジェル', cast: 'slime', hp: 42, atk: 8, def: 1, speed: 2.6, radius: 0.5, aggro: 9, poise: 1, exp: 1.0, cr: 1.0, drops: [['jelly', 0.5], ['potion_s', 0.06]],
    attacks: [{ anim: 'b_tackle', range: 2.0, windup: 0.75, active: 0.3, recover: 0.8, dmg: 1.0, lunge: 3.0, shape: 'arc', arc: 70, reach: 1.6 }] },
  slime_blue: { name: 'アクアジェル', cast: 'slime_blue', hp: 70, atk: 11, def: 2, speed: 2.8, radius: 0.5, aggro: 9, poise: 1, exp: 1.1, cr: 1.0, drops: [['jelly', 0.5], ['potion_s', 0.08]],
    attacks: [{ anim: 'b_tackle', range: 2.2, windup: 0.65, active: 0.3, recover: 0.7, dmg: 1.0, lunge: 3.4, shape: 'arc', arc: 70, reach: 1.6 }, { anim: 'b_slam', range: 2.8, windup: 1.0, active: 0.25, recover: 0.9, dmg: 1.4, shape: 'circle', reach: 2.6, cd: 4 }] },
  slime_red: { name: 'フレアジェル', cast: 'slime_red', hp: 90, atk: 14, def: 3, speed: 3.0, radius: 0.55, aggro: 10, poise: 2, exp: 1.2, cr: 1.1, drops: [['jelly', 0.4], ['potion_m', 0.05]],
    attacks: [{ anim: 'b_slam', range: 2.8, windup: 0.9, active: 0.25, recover: 0.8, dmg: 1.4, shape: 'circle', reach: 2.8 }] },
  rabbit: { name: 'ツノウサギ', cast: 'rabbit', hp: 36, atk: 9, def: 1, speed: 4.4, radius: 0.45, aggro: 8, poise: 1, exp: 1.0, cr: 1.0, drops: [['fur', 0.4], ['fang', 0.2]],
    attacks: [{ anim: 'q_bite', range: 2.4, windup: 0.55, active: 0.25, recover: 0.75, dmg: 1.0, lunge: 3.2, shape: 'arc', arc: 60, reach: 1.5 }] },
  wolf: { name: 'グレイウルフ', cast: 'wolf', hp: 62, atk: 12, def: 2, speed: 5.4, radius: 0.6, aggro: 12, poise: 2, exp: 1.25, cr: 1.1, pack: true, drops: [['fur', 0.4], ['fang', 0.35]],
    attacks: [{ anim: 'q_bite', range: 2.3, windup: 0.5, active: 0.2, recover: 0.6, dmg: 1.0, lunge: 1.8, shape: 'arc', arc: 70, reach: 1.9 }, { anim: 'q_pounce', range: 6, minRange: 3.2, windup: 0.75, active: 0.45, recover: 0.8, dmg: 1.35, lunge: 5.5, shape: 'circle', reach: 1.8, cd: 5 }] },
  shadow_wolf: { name: 'シャドウウルフ', cast: 'shadow_wolf', hp: 70, atk: 13, def: 3, speed: 6.0, radius: 0.6, aggro: 14, poise: 2, exp: 1.3, cr: 1.2, pack: true, drops: [['bone', 0.3], ['ecto', 0.25]],
    attacks: [{ anim: 'q_bite', range: 2.3, windup: 0.45, active: 0.2, recover: 0.55, dmg: 1.0, lunge: 2, shape: 'arc', arc: 70, reach: 1.9 }, { anim: 'q_pounce', range: 6.5, minRange: 3, windup: 0.65, active: 0.45, recover: 0.7, dmg: 1.4, lunge: 6, shape: 'circle', reach: 1.9, cd: 4 }] },
  boar: { name: 'ワイルドボア', cast: 'boar', hp: 115, atk: 15, def: 4, speed: 3.8, radius: 0.85, aggro: 10, poise: 4, exp: 1.5, cr: 1.4, drops: [['fur', 0.5], ['fang', 0.3], ['potion_s', 0.1]],
    attacks: [{ anim: 'q_charge', range: 10, minRange: 3.5, windup: 0.95, active: 0.85, recover: 0.9, dmg: 1.4, charge: 12, shape: 'line', reach: 1.2, cd: 3 }, { anim: 'q_bite', range: 2.6, windup: 0.6, active: 0.2, recover: 0.7, dmg: 1.0, lunge: 1.2, shape: 'arc', arc: 80, reach: 2.2 }] },
  iron_boar: { name: 'アイアンボア', cast: 'iron_boar', hp: 120, atk: 15, def: 7, speed: 4.0, radius: 0.85, aggro: 10, poise: 5, exp: 1.5, cr: 1.4, drops: [['iron', 0.45], ['fang', 0.3]],
    attacks: [{ anim: 'q_charge', range: 11, minRange: 3.5, windup: 0.9, active: 0.9, recover: 0.9, dmg: 1.45, charge: 13, shape: 'line', reach: 1.2, cd: 3 }, { anim: 'q_bite', range: 2.6, windup: 0.6, active: 0.2, recover: 0.7, dmg: 1.0, lunge: 1.2, shape: 'arc', arc: 80, reach: 2.2 }] },
  bat: { name: 'ケイブバット', cast: 'bat', fly: true, hp: 48, atk: 11, def: 1, speed: 4.8, radius: 0.5, aggro: 12, poise: 1, exp: 1.0, cr: 1.0, drops: [['wing', 0.45]],
    attacks: [{ anim: 'f_swoop', range: 3.4, windup: 0.7, active: 0.35, recover: 0.8, dmg: 1.0, lunge: 3.6, shape: 'arc', arc: 70, reach: 1.7 }] },
  fire_bat: { name: 'フレイムバット', cast: 'fire_bat', fly: true, hp: 55, atk: 12, def: 2, speed: 5.0, radius: 0.5, aggro: 12, poise: 1, exp: 1.1, cr: 1.0, drops: [['wing', 0.4]],
    attacks: [{ anim: 'f_swoop', range: 3.4, windup: 0.6, active: 0.35, recover: 0.7, dmg: 1.0, lunge: 3.6, shape: 'arc', arc: 70, reach: 1.7 }, { anim: 'f_spit', range: 10, minRange: 4, windup: 0.8, active: 0.15, recover: 0.8, dmg: 1.0, projectile: 'fire', count: 1, cd: 3.5 }] },
  bandit: { name: '黒鴉団の盗賊', cast: 'bandit', hp: 92, atk: 15, def: 5, speed: 4.4, radius: 0.5, aggro: 12, poise: 2, exp: 1.3, cr: 1.8, drops: [['iron', 0.3], ['potion_s', 0.15], ['feather', 0.04]],
    attacks: [{ anim: 'e_stab', range: 2.3, windup: 0.55, active: 0.15, recover: 0.6, dmg: 1.0, lunge: 1.6, shape: 'arc', arc: 60, reach: 2.2 }, { anim: 'e_throw', range: 11, minRange: 5, windup: 0.65, active: 0.15, recover: 0.6, dmg: 0.8, projectile: 'knife', count: 1, cd: 3.2 }] },
  golem_small: { name: 'ストーンゴーレム', cast: 'golem_small', hp: 190, atk: 19, def: 10, speed: 2.4, radius: 0.9, aggro: 9, poise: 7, exp: 1.8, cr: 1.6, scale: 0.78, drops: [['core', 0.35], ['iron', 0.4], ['gem', 0.02]],
    attacks: [{ anim: 'e_slam', range: 3.0, windup: 1.05, active: 0.2, recover: 1.0, dmg: 1.5, shape: 'circle', reach: 3.0, offset: 1.4 }, { anim: 'e_punch', range: 2.8, windup: 0.75, active: 0.2, recover: 0.8, dmg: 1.1, lunge: 1.2, shape: 'arc', arc: 60, reach: 2.8 }] },
  wisp: { name: 'ウィスプ', cast: 'wisp', fly: true, hp: 66, atk: 15, def: 2, speed: 3.2, radius: 0.5, aggro: 13, poise: 1, exp: 1.2, cr: 1.1, keep: 6, drops: [['ecto', 0.45]],
    attacks: [{ anim: 'f_spit', range: 11, windup: 0.85, active: 0.15, recover: 0.9, dmg: 1.0, projectile: 'orb', count: 1 }] },
  wisp_dark: { name: 'ナイトウィスプ', cast: 'wisp_dark', fly: true, hp: 80, atk: 16, def: 3, speed: 3.4, radius: 0.5, aggro: 14, poise: 1, exp: 1.3, cr: 1.2, keep: 6.5, drops: [['ecto', 0.5], ['gem', 0.015]],
    attacks: [{ anim: 'f_spit', range: 11, windup: 0.9, active: 0.15, recover: 1.0, dmg: 0.85, projectile: 'orb', count: 3 }] },
  skeleton: { name: 'スケルトン兵', cast: 'skeleton', hp: 140, atk: 18, def: 7, speed: 3.6, radius: 0.5, aggro: 12, poise: 3, exp: 1.5, cr: 1.5, drops: [['bone', 0.5], ['steel', 0.2], ['potion_m', 0.05]],
    attacks: [{ anim: 'e_slash', range: 2.6, windup: 0.75, active: 0.15, recover: 0.7, dmg: 1.0, lunge: 1.0, shape: 'arc', arc: 80, reach: 2.5 }, { anim: 'e_stab', range: 2.8, windup: 0.6, active: 0.15, recover: 0.6, dmg: 0.9, lunge: 1.6, shape: 'arc', arc: 50, reach: 2.6 }] },
  // floor 50 (v4.2): the frozen snowfield 氷結の雪原
  mist_bear: { name: '白霧ベア', cast: 'mist_bear', hp: 175, atk: 19, def: 8, speed: 4.2, radius: 0.95, aggro: 11, poise: 6, exp: 1.8, cr: 1.6, drops: [['mist_fur', 0.45], ['potion_m', 0.06]],
    attacks: [{ anim: 'q_swipe', range: 2.8, windup: 0.7, active: 0.2, recover: 0.75, dmg: 1.15, lunge: 1.2, shape: 'arc', arc: 110, reach: 2.6 }, { anim: 'q_maul', range: 3.2, windup: 1.05, active: 0.25, recover: 1.0, dmg: 1.5, shape: 'circle', reach: 2.9, offset: 1.2, cd: 4.5 }, { anim: 'q_charge', range: 10, minRange: 4, windup: 0.9, active: 0.8, recover: 0.9, dmg: 1.3, charge: 11, shape: 'line', reach: 1.2, cd: 5 }] },
  frost_owl: { name: '凍オウル', cast: 'frost_owl', fly: true, hp: 58, atk: 14, def: 2, speed: 5.6, radius: 0.5, aggro: 13, poise: 1, exp: 1.15, cr: 1.1, drops: [['frost_plume', 0.45]],
    attacks: [{ anim: 'f_swoop', range: 3.6, windup: 0.6, active: 0.35, recover: 0.75, dmg: 1.0, lunge: 4.0, shape: 'arc', arc: 70, reach: 1.8 }, { anim: 'f_spit', range: 11, minRange: 4, windup: 0.75, active: 0.15, recover: 0.8, dmg: 0.7, projectile: 'ice', count: 3, cd: 4 }] },
  frost_lizard: { name: '霜リザード', cast: 'frost_lizard', hp: 120, atk: 16, def: 7, speed: 5.2, radius: 0.7, aggro: 11, poise: 3, exp: 1.4, cr: 1.3, pack: true, drops: [['frost_scale', 0.45], ['potion_s', 0.08]],
    attacks: [{ anim: 'q_bite', range: 2.4, windup: 0.5, active: 0.2, recover: 0.6, dmg: 1.0, lunge: 1.6, shape: 'arc', arc: 70, reach: 2.0 }, { anim: 'q_tail', range: 2.8, windup: 0.75, active: 0.3, recover: 0.7, dmg: 1.15, shape: 'circle', reach: 2.6, cd: 4 }, { anim: 'q_spit', range: 10, minRange: 4, windup: 0.8, active: 0.15, recover: 0.8, dmg: 0.9, projectile: 'ice', count: 1, cd: 4 }] },
  silver_elemental: { name: '銀エレメンタル', cast: 'silver_elemental', fly: true, hp: 85, atk: 17, def: 6, speed: 3.2, radius: 0.6, aggro: 13, poise: 2, exp: 1.4, cr: 1.4, keep: 6.5, drops: [['silver_core', 0.4], ['gem', 0.015]],
    attacks: [{ anim: 'f_spit', range: 11, windup: 0.9, active: 0.15, recover: 0.9, dmg: 0.8, projectile: 'silver', count: 3 }, { anim: 'f_spit', range: 3.5, windup: 1.1, active: 0.2, recover: 0.9, dmg: 1.3, shape: 'circle', reach: 3.2, cd: 5 }] },
  snow_slime: { name: '雪スライム', cast: 'snow_slime', hp: 80, atk: 13, def: 3, speed: 2.9, radius: 0.55, aggro: 9, poise: 1, exp: 1.1, cr: 1.0, drops: [['snow_jelly', 0.5], ['potion_s', 0.08]],
    attacks: [{ anim: 'b_tackle', range: 2.2, windup: 0.65, active: 0.3, recover: 0.7, dmg: 1.0, lunge: 3.4, shape: 'arc', arc: 70, reach: 1.6 }, { anim: 'b_slam', range: 2.8, windup: 1.0, active: 0.25, recover: 0.9, dmg: 1.35, shape: 'circle', reach: 2.7, cd: 4 }] },
  // floor 1 (v0.11): the plains 牙鳴りの草原. `ambush`: lies hidden in the tall grass and leaps at whoever comes near
  // v0.14: prowl = the distance at which it goes round its prey, miss = how long it takes to turn about after a blow at nothing
  // (the opening), `how` / `when` / fit / pass / flat / latch / call: see game/beasts.js. `info`: what the 図鑑 tells about it.
  grass_rabbit: { name: 'グラス・ラビット', cast: 'grass_rabbit', hp: 36, atk: 9, def: 1, speed: 4.6, radius: 0.45, aggro: 8, poise: 1, exp: 1.0, cr: 1.0, prowl: 4.0, miss: 1.15, ambush: 6, ambushP: 0.6, drops: [['fur', 0.4], ['potion_s', 0.06]],
    info: ['前歯と後ろ足', '草隠れ跳び', '草むらに身を隠し、跳び出して蹴る', PROWL, TURN],
    attacks: [ram(1.0), turn(1.05), { name: '草隠れ跳び', how: 'grass', out: true, anim: 'q_kick', range: 5.4, windup: 0.62, active: 0.45, recover: 0.7, dmg: 1.35, lunge: 5.4, fit: true, shape: 'line', cd: 8 }] },
  horn_rat: { name: 'ホーン・ラット', cast: 'horn_rat', hp: 34, atk: 9, def: 1, speed: 4.8, radius: 0.42, aggro: 9, poise: 1, exp: 1.0, cr: 1.0, prowl: 4.2, miss: 1.15, drops: [['fang', 0.4], ['fur', 0.2]],
    info: ['額の小さな角', '角突き走り', '短い距離をまっすぐ突く', PROWL, TURN],
    attacks: [turn(1.0), hop(1.1), { name: '角突き走り', anim: 'q_rush', range: 4.2, minRange: 1.8, windup: 0.72, active: 0.46, recover: 0.7, dmg: 1.3, charge: 10.5, shape: 'line', cd: 6 }] },
  slalim: { name: 'スラリム', cast: 'slalim', hp: 42, atk: 8, def: 1, speed: 2.4, radius: 0.5, aggro: 9, poise: 1, exp: 1.0, cr: 1.0, hop: 1.25, drops: [['jelly', 0.5], ['potion_s', 0.06]],
    info: ['粘る体', 'ぷるぷる弾み', '高く跳ねてのしかかる', 'ゆっくり跳ねて、集まりながら近づく', '着地して体がつぶれた時'],
    attacks: [{ label: '体当たり', anim: 'b_tackle', range: 1.9, windup: 0.75, active: 0.3, recover: 0.8, dmg: 1.0, lunge: 2.6, shape: 'arc', arc: 70, reach: 1.3 }, { label: '体を伸ばす打撃', anim: 'b_stretch', range: 2.2, windup: 0.7, active: 0.24, recover: 0.7, dmg: 1.05, shape: 'arc', arc: 42, reach: 2.4 },
      { name: 'ぷるぷる弾み', anim: 'b_bounce', special: 'leap', range: 6.5, windup: 1.0, active: 0.72, recover: 1.5, dmg: 1.45, reach: 1.5, lift: 3.2, far: 7, flat: 1.5, cd: 8 }] },
  leaf_wasp: { name: 'リーフ・ワスプ', cast: 'leaf_wasp', fly: true, hp: 32, atk: 9, def: 1, speed: 5.0, radius: 0.45, aggro: 11, poise: 1, exp: 1.05, cr: 1.0, soar: { h: 2.6, r: 4.2, every: 3.4 }, miss: 1.5, disguise: 0.4, drops: [['stinger', 0.45]],
    info: ['葉の形の羽と針', '葉隠れ針', '葉に化けて止まり、近づくと刺す', '頭上を飛び回り、一定の間隔で降りてくる', '降りてきた直後'],
    attacks: [{ label: '急降下の一撃', anim: 'f_dive', special: 'leap', dive: true, range: 9, windup: 0.7, active: 0.36, recover: 0.25, dmg: 1.1, reach: 0.9, far: 8 }, { label: 'すれ違いざまの体当たり', anim: 'f_ram', range: 9, windup: 0.7, active: 0.5, recover: 0.2, dmg: 1.0, lunge: 8.5, fit: true, pass: 2.4, shape: 'line' },
      { name: '葉隠れ針', how: 'leaf', anim: 'f_sting', range: 9, windup: 0.32, active: 0.22, recover: 0.4, dmg: 1.4, lunge: 1.7, shape: 'arc', arc: 70, reach: 1.1, cd: 22 }] },
  bite_wolf: { name: 'バイト・ウルフ', cast: 'bite_wolf', hp: 62, atk: 12, def: 2, speed: 5.4, radius: 0.6, aggro: 12, poise: 2, exp: 1.25, cr: 1.1, pack: true, prowl: 4.6, miss: 1.2, ambush: 7.5, drops: [['fang', 0.4], ['fur', 0.35]],
    info: ['牙', '食らいつき', '足に噛みついて動きを遅くする', PROWL, TURN],
    attacks: [{ ...hop(1.2, 4.2), out: true }, ram(1.0, 2.3), { name: '食らいつき', anim: 'q_snatch', range: 2.5, windup: 0.6, active: 0.22, recover: 0.6, dmg: 0.75, lunge: 2.1, fit: true, shape: 'arc', arc: 64, reach: 0.8, slow: [0.5, 2.0], latch: 1.4, cd: 8 }] },
  // the labyrinth of floor 1 (v0.14)
  dart_mole: { name: 'ダート・モール', cast: 'dart_mole', hp: 60, atk: 11, def: 3, speed: 3.6, radius: 0.55, aggro: 9, poise: 2, exp: 1.2, cr: 1.1, prowl: 3.6, miss: 1.3, drops: [['fur', 0.4], ['fang', 0.15], ['potion_s', 0.08]],
    info: ['泥の付いた爪', '天井掘り', '天井から土を落とす', PROWL, TURN],
    attacks: [ram(1.05), turn(1.1), { name: '天井掘り', how: 'earth', when: 'roof', range: 14, clods: 3, dmg: 0.95, cd: 12 }] },
  ritter_pup: { name: 'リッター・パップ', cast: 'ritter_pup', hp: 27, atk: 8.5, def: 1, speed: 5.0, radius: 0.36, aggro: 10, poise: 1, exp: 0.6, cr: 0.6, pack: true, brood: 3, prowl: 3.8, miss: 1.0, drops: [['fang', 0.2], ['fur', 0.2]],
    info: ['小さな牙', '兄弟噛み', '3匹で同時に足へ噛みつく', PROWL, TURN],
    attacks: [turn(1.0), hop(1.05), { name: '兄弟噛み', how: 'brothers', when: 'brothers', anim: 'q_snatch', range: 12, windup: 0.55, active: 0.24, recover: 0.6, dmg: 0.6, lunge: 2.6, fit: true, shape: 'arc', arc: 64, reach: 0.8, slow: [0.55, 1.6], latch: 1.0, cd: 10 }] },
  den_wolf: { name: 'デン・ウルフ', cast: 'den_wolf', hp: 68, atk: 12.5, def: 2.5, speed: 5.3, radius: 0.6, aggro: 10, poise: 2, exp: 1.3, cr: 1.15, prowl: 4.2, miss: 1.2, den: { r: 8, quick: 0.62, name: '寝床守り' }, drops: [['fang', 0.4], ['fur', 0.4]],
    info: ['泥まみれの牙', '寝床守り', '巣の近くでは攻撃が速くなる', PROWL, TURN],
    attacks: [hop(1.2, 4.2), ram(1.0, 2.3)] },
  barrow_rat: { name: 'バロウ・ラット', cast: 'barrow_rat', hp: 42, atk: 10.5, def: 1.5, speed: 5.2, radius: 0.42, aggro: 10, poise: 1, exp: 1.05, cr: 1.0, prowl: 4.0, miss: 1.15, burrow: true, drops: [['fur', 0.35], ['fang', 0.3]],
    info: ['前歯', '横穴抜け', '壁の穴から穴へ移って噛む', PROWL, TURN],
    attacks: [ram(1.0), turn(1.05), { name: '横穴抜け', how: 'hole', when: 'hole', anim: 'q_snatch', range: 14, windup: 0.45, active: 0.26, recover: 0.65, dmg: 1.25, lunge: 6, fit: true, shape: 'line', cd: 9 }] },
  fang_guard: { name: 'ファング・ガード', cast: 'fang_guard', hp: 200, atk: 15, def: 4, speed: 5.5, radius: 0.8, aggro: 12, poise: 5, exp: 3.4, cr: 3.2, prowl: 5.0, miss: 1.3, guard: true, drops: [['fang', 1], ['fur', 0.8], ['potion_s', 0.5]],
    info: ['二本の長い牙', '王の露払い', '吠えて狼を2体呼び、先頭で飛びかかる', 'ボス部屋の手前を守る。' + PROWL, TURN],
    attacks: [turn(1.1, 2.0), hop(1.25, 4.6), ram(1.05, 2.6), { name: '王の露払い', when: 'wolves', anim: 'q_howl', range: 30, windup: 0.45, active: 0.9, recover: 0.25, mute: true, call: ['bite_wolf', 2], cd: 14, lead: { label: '先頭の跳びかかり', anim: 'q_hop', range: 9, windup: 0.75, active: 0.45, recover: 0.7, dmg: 1.5, lunge: 8, fit: true, shape: 'line' } }] },
  // the pastures of floor 2 and their labyrinth (v0.15): see game/pasture.js. `cattle`: what the bat of the stalls can rouse; `sneak`: it
  // comes from the cover of the walls and closes the ring with its litter; `cage`: it waits in a cage and breaks out; open: the seconds
  // its arms rest after a heavy blow (the opening); then: what follows at once; ail: what a blow that lands does besides (player.js)
  stomp_bull: { name: 'ストンプ・ブル', cast: 'stomp_bull', hp: 118, atk: 14.5, def: 5, speed: 4.7, radius: 0.78, aggro: 10, poise: 4, exp: 1.5, cr: 1.45, prowl: 5.0, miss: 1.35, cattle: true, drops: [['bull_hide', 0.45], ['bull_horn', 0.3], ['potion_s', 0.08]],
    info: ['ひづめ', '地ならし', '足踏みで近くの相手をよろめかせる', PROWL, TURN],
    attacks: [ram(1.0, 2.6), turn(1.1, 1.9), { name: '地ならし', anim: 'q_stomp', range: 2.6, windup: 0.95, active: 0.5, recover: 0.75, dmg: 0.85, shape: 'circle', reach: 3.3, ail: { stagger: 0.9 }, cd: 8 }] },
  milk_goat: { name: 'ミルク・ゴート', cast: 'milk_goat', hp: 66, atk: 12, def: 2, speed: 5.0, radius: 0.55, aggro: 10, poise: 2, exp: 1.15, cr: 1.1, prowl: 4.4, miss: 1.2, drops: [['goat_milk', 0.45], ['fur', 0.25]],
    info: ['巻いた角', '乳しぶき', '白い液を飛ばし、視界を悪くする', PROWL, TURN],
    attacks: [turn(1.05, 1.6), hop(1.15, 3.9), { name: '乳しぶき', anim: 'q_spray', fx: 'milk', range: 4.0, windup: 0.85, active: 0.2, recover: 0.8, dmg: 0.5, shape: 'arc', arc: 66, reach: 4.4, ail: { milk: 5 }, cd: 9 }] },
  beetlass: { name: 'ビートラス', cast: 'beetlass', hp: 46, atk: 11.5, def: 7, speed: 4.4, radius: 0.5, aggro: 13, poise: 3, exp: 0.75, cr: 0.8, pack: true, brood: 3, sneak: 3.4, drops: [['beetle_shell', 0.35], ['iron', 0.2]],
    info: ['丸い甲殻', '転がり体当たり', '丸まって坂を転がる', '壁や物陰から近づき、数で囲む', 'ひっくり返って腹が見えた時'],
    attacks: [{ label: '前脚での突き', anim: 'q_jab', range: 1.9, windup: 0.5, active: 0.18, recover: 0.55, dmg: 1.0, lunge: 1.7, fit: true, shape: 'arc', arc: 60, reach: 0.75 },
      { label: '横へのすばやい移動', anim: 'q_side', range: 2.8, windup: 0.32, active: 0.24, recover: 0.06, dmg: 0.6, side: 2.6, shape: 'circle', reach: 0.3, then: { label: '回り込んでの突き', anim: 'q_jab', range: 9, windup: 0.3, active: 0.18, recover: 0.6, dmg: 0.95, lunge: 3.0, fit: true, shape: 'arc', arc: 60, reach: 0.75 }, cd: 3 },
      { name: '転がり体当たり', anim: 'q_roll', range: 9.5, minRange: 2.2, windup: 0.8, active: 1.35, recover: 0.4, dmg: 1.4, charge: 10.5, roll: 2.6, len: 12, shape: 'line', heavy: true, cd: 9 }] },
  claw_mole: { name: 'クロー・モール', cast: 'claw_mole', hp: 78, atk: 13.5, def: 3, speed: 4.0, radius: 0.55, aggro: 9, poise: 2, exp: 1.25, cr: 1.2, prowl: 3.8, miss: 1.3, drops: [['mole_claw', 0.4], ['fur', 0.25], ['iron', 0.15]],
    info: ['掘る爪', '土もぐり', '地中を進み、足元から切り上げる', PROWL, TURN],
    attacks: [hop(1.15, 3.6), ram(1.0, 2.2), { name: '土もぐり', how: 'burrow', under: 4.2, anim: 'q_burst', range: 13, windup: 0.02, active: 0.5, recover: 0.6, dmg: 1.4, shape: 'circle', reach: 1.15, rise: 1.3, quiet: true, knock: 1.4, ail: { stagger: 0.5 }, cd: 9 }] },
  feather_duck: { name: 'フェザー・ダック', cast: 'feather_duck', fly: true, hp: 48, atk: 11, def: 1, speed: 5.4, radius: 0.5, aggro: 12, poise: 1, exp: 1.1, cr: 1.05, soar: { h: 2.7, r: 4.6, every: 3.4 }, miss: 1.6, drops: [['down', 0.45]],
    info: ['くちばしと羽', '羽毛まき', '羽毛をまき、狙いを外させる', '頭上を飛び回り、一定の間隔で降りてくる', '降りてきた直後'],
    attacks: [{ label: 'すれ違いざまの体当たり', anim: 'f_ram', range: 9, windup: 0.7, active: 0.5, recover: 0.2, dmg: 1.0, lunge: 8.5, fit: true, pass: 2.4, shape: 'line' }, { label: '羽ばたきの風', anim: 'f_gust', fx: 'gust', range: 4.4, windup: 0.75, active: 0.25, recover: 0.3, dmg: 0.6, shape: 'arc', arc: 74, reach: 5.0, knock: 4.2 },
      { name: '羽毛まき', anim: 'f_feather', fx: 'feathers', range: 4.2, windup: 0.7, active: 0.5, recover: 0.3, dmg: 0.45, shape: 'circle', reach: 5.0, ail: { feather: 4 }, cd: 11 }] },
  hay_golem: { name: 'ヘイ・ゴーレム', mix: true, cast: 'hay_golem', hp: 190, atk: 17.5, def: 7, speed: 2.5, radius: 0.85, aggro: 11, poise: 9, exp: 1.9, cr: 1.7, drops: [['gold_hay', 0.5], ['core', 0.25], ['potion_s', 0.08]],
    info: ['干し草の腕', '草束転がし', '干し草の束を転がす', SLOW, REST],
    attacks: [{ label: '叩きつけ', anim: 'e_slam', range: 2.9, windup: 1.05, active: 0.2, recover: 1.7, open: 1.45, dmg: 1.5, shape: 'circle', reach: 2.6, offset: 1.6, heavy: true }, { label: '横なぎ', anim: 'e_sweep', range: 2.7, windup: 0.85, active: 0.2, recover: 1.5, open: 1.25, dmg: 1.2, shape: 'arc', arc: 170, reach: 2.5, knock: 1.6 },
      { name: '草束転がし', anim: 'e_bowl', range: 13, minRange: 4, windup: 1.0, active: 0.15, recover: 1.3, open: 1.0, dmg: 1.25, projectile: 'bale', projSpeed: 8.5, count: 1, cd: 6 }] },
  stall_bat: { name: 'ストール・バット', cast: 'stall_bat', fly: true, hp: 52, atk: 12, def: 1.5, speed: 5.4, radius: 0.45, aggro: 12, poise: 1, exp: 1.1, cr: 1.05, soar: { h: 2.6, r: 4.4, every: 3.2 }, miss: 1.5, drops: [['wing', 0.45], ['potion_s', 0.06]],
    info: ['かぎ爪の翼', '牛追い', '羽音で牛を怒らせる', '頭上を飛び回り、一定の間隔で降りてくる', '降りてきた直後'],
    attacks: [{ label: '急降下の一撃', anim: 'f_dive', special: 'leap', dive: true, range: 9, windup: 0.68, active: 0.36, recover: 0.25, dmg: 1.1, reach: 0.95, far: 8 }, { label: 'すれ違いざまの体当たり', anim: 'f_ram', range: 9, windup: 0.68, active: 0.5, recover: 0.2, dmg: 1.0, lunge: 8.5, fit: true, pass: 2.4, shape: 'line' },
      { name: '牛追い', when: 'cattle', anim: 'f_buzz', range: 30, high: true, windup: 0.8, active: 0.6, recover: 0.3, mute: true, rouse: [18, 11], cd: 14 }] },
  pen_bull: { name: 'ペン・ブル', cast: 'pen_bull', hp: 128, atk: 15, def: 5, speed: 4.8, radius: 0.8, aggro: 10, poise: 4, exp: 1.6, cr: 1.5, prowl: 5.0, miss: 1.4, cattle: true, cage: 7.5, drops: [['bull_hide', 0.45], ['bull_horn', 0.35], ['iron', 0.2]],
    info: ['鎖の付いた角', '檻破り', '檻を壊して飛び出す', PROWL, TURN],
    attacks: [hop(1.2, 4.2), ram(1.05, 2.8), { name: '檻破り', out: true, when: 'caged', anim: 'q_rush', range: 12, windup: 0.55, active: 0.75, recover: 0.8, dmg: 1.5, charge: 13, shape: 'line', heavy: true, reel: 1.6, cd: 9 }] },
  chain_goat: { name: 'チェイン・ゴート', cast: 'chain_goat', hp: 82, atk: 13, def: 3, speed: 5.0, radius: 0.55, aggro: 10, poise: 2, exp: 1.3, cr: 1.2, prowl: 4.6, miss: 1.2, drops: [['bull_horn', 0.2], ['iron', 0.4], ['fur', 0.2]],
    info: ['鎖と巻き角', '鎖引っかけ', '鎖で足を転ばせる', PROWL, TURN],
    attacks: [ram(1.0, 2.4), turn(1.1, 1.65), { name: '鎖引っかけ', anim: 'q_chain', fx: 'chain', range: 5.2, minRange: 1.6, windup: 0.85, active: 0.24, recover: 0.95, dmg: 0.7, beam: 6.2, shape: 'line', ground: true, knock: 0, pull: 1.6, ail: { trip: 1.1 }, cd: 8 }] },
  horn_keeper: { name: 'ホーン・キーパー', mix: true, cast: 'horn_keeper', hp: 265, atk: 18.5, def: 7, speed: 3.0, radius: 0.72, scale: 1.36, aggro: 13, poise: 10, exp: 3.8, cr: 3.6, guard: true, drops: [['bull_horn', 1], ['iron', 0.8], ['potion_m', 0.4]],
    info: ['角飾りの大槌', '放牛の鐘', '鐘を鳴らして暴れ牛を1頭走らせる', 'ボス部屋の手前を守る。' + SLOW, REST],
    attacks: [{ label: '横なぎ', anim: 'e_mow', range: 2.9, windup: 0.9, active: 0.2, recover: 1.5, open: 1.2, dmg: 1.25, shape: 'arc', arc: 170, reach: 2.7, knock: 1.8 }, { label: '足踏み', anim: 'e_stomp', range: 2.6, windup: 0.75, active: 0.2, recover: 1.0, dmg: 0.95, shape: 'circle', reach: 3.0, ail: { stagger: 0.6 } }, { label: '叩きつけ', anim: 'e_chop', range: 3.1, windup: 1.1, active: 0.2, recover: 1.9, open: 1.6, dmg: 1.6, shape: 'circle', reach: 2.6, offset: 2.0, heavy: true },
      { name: '放牛の鐘', when: 'lane', anim: 'e_bell', range: 30, windup: 0.6, active: 0.9, recover: 0.6, mute: true, bell: 1, cd: 15 }] },
  // called by ウルフ・オブ・メドウ (not a kind of its own: no entry in the 図鑑)
  meadow_cub: { name: '子狼', cast: 'meadow_cub', hp: 26, atk: 8, def: 1, speed: 6.0, radius: 0.36, aggro: 30, poise: 1, exp: 0.3, cr: 0.3, prowl: 3.6, miss: 1.0, called: true, drops: [], attacks: [hop(1.0), ram(0.9)] },
  // elites
  bandit_boss: { name: '黒鴉団首領', cast: 'bandit_boss', hp: 140, atk: 16, def: 7, speed: 4.4, radius: 0.7, aggro: 14, poise: 6, exp: 5, cr: 6, elite: true, drops: [['gem', 0.6], ['iron', 1], ['potion_m', 0.6]],
    attacks: [{ anim: 'e_slash', range: 2.9, windup: 0.8, active: 0.15, recover: 0.7, dmg: 1.3, lunge: 1.4, shape: 'arc', arc: 90, reach: 2.8 }, { anim: 'e_sweep', range: 3.2, windup: 0.95, active: 0.2, recover: 0.9, dmg: 1.4, shape: 'circle', reach: 3.2, cd: 4 }, { anim: 'e_throw', range: 12, minRange: 5, windup: 0.7, active: 0.15, recover: 0.6, dmg: 0.8, projectile: 'knife', count: 3, cd: 4 }] },
  // ---- floor 3 (v0.18): the forest 樹王の森 and its labyrinth. Its ways are in game/forest.js.
  // wait: hidden from the start (a heap of leaves, a trunk, a root of the floor), waitP: how many of them; still: hardly leaves its place;
  // cast: a blow breaks it off; tip / tumble: guarded / missed it ends on its back; open: how long the arm (the neck) stays stretched out
  moss_deer: { name: 'モス・ディア', cast: 'moss_deer', hp: 64, atk: 12, def: 5, speed: 5.2, radius: 0.5, aggro: 13, poise: 3, exp: 1.0, cr: 0.95, prowl: 4.4, miss: 1.2, drops: [['moss_antler', 0.4], ['bone', 0.15], ['bark_shell', 0.1]],
    info: ['苔むした角', '苔の癒やし', '立ち止まって体力を少し治す', PROWL, TURN],
    attacks: [ram(1.05, 2.2), turn(1.1, 1.6), { name: '苔の癒やし', anim: 'q_mend', when: 'hurt', range: 20, minRange: 3, windup: 0.5, active: 2.6, recover: 0.4, mend: 0.16, cast: true, mute: true, cd: 16 }] },
  bark_spider: { name: 'バーク・スパイダー', cast: 'bark_spider', hp: 44, atk: 12, def: 7, speed: 4.6, radius: 0.52, scale: 0.86, aggro: 14, poise: 3, exp: 0.75, cr: 0.8, pack: true, brood: 3, sneak: 3.3, wait: 'bark', waitP: 0.7, drops: [['bark_shell', 0.35], ['viper_fang', 0.08]],
    info: ['樹皮の殻と牙', '樹皮化け', '幹に張り付き、下を通る相手へ落ちる', SWARM, BELLY],
    attacks: [{ label: '横へのすばやい移動', anim: 'q_side', range: 2.8, windup: 0.32, active: 0.24, recover: 0.06, dmg: 0.6, side: 2.6, shape: 'circle', reach: 0.3, then: { label: '回り込んでの噛みつき', anim: 'q_jab', range: 9, windup: 0.3, active: 0.18, recover: 0.6, dmg: 0.9, lunge: 2.8, fit: true, shape: 'arc', arc: 60, reach: 0.7, tip: 1.6 }, cd: 3 },
      { label: 'のしかかり', anim: 'q_press', special: 'leap', range: 4.6, windup: 0.65, active: 0.46, recover: 0.7, dmg: 1.15, reach: 1.05, lift: 1.2, far: 5, tumble: 1.9 },
      { name: '樹皮化け', anim: 'q_press', how: 'bark', when: 'trunk', special: 'leap', range: 9, windup: 0.5, active: 0.36, recover: 0.7, dmg: 1.45, reach: 1.2, far: 5, tumble: 2.4, cd: 11 }] },
  trentis: { name: 'トレンティス', mix: true, cast: 'trentis', hp: 98, atk: 13.5, def: 7, speed: 0.9, radius: 0.45, aggro: 12, poise: 5, exp: 1.25, cr: 1.2, still: 3, drops: [['treant_twig', 0.45], ['bark_shell', 0.15], ['potion_m', 0.05]],
    info: ['枝の腕', '小枝打ち', '枝を伸ばして足を払う', ROOTED, STRETCH],
    attacks: [{ label: 'つるの打撃', anim: 'e_vine', range: 3.5, windup: 0.8, active: 0.3, recover: 1.35, dmg: 1.1, shape: 'line', beam: 3.7, open: 1.2, fx: 'vine' },
      { label: '種や胞子の弾', anim: 'e_seed', range: 12, minRange: 3, windup: 0.75, active: 0.3, recover: 0.7, dmg: 0.8, projectile: 'seed', count: 3, projSpeed: 11.5, fan: 0.24 },
      { name: '小枝打ち', anim: 'e_twig', range: 2.5, windup: 0.85, active: 0.3, recover: 1.1, dmg: 1.0, shape: 'arc', arc: 150, reach: 2.6, fx: 'sweep', wood: true, open: 0.95, ground: true, ail: { trip: 0.9 }, cd: 8 }] },
  nuts_squirrel: { name: 'ナッツ・スクワレル', cast: 'nuts_squirrel', hp: 38, atk: 10.5, def: 2, speed: 5.6, radius: 0.32, aggro: 13, poise: 1, exp: 0.85, cr: 0.9, prowl: 3.8, miss: 1.1, drops: [['hard_nut', 0.5], ['fur', 0.15]],
    info: ['硬い木の実', '木の実投げ', '樹上から木の実を続けて投げる', PROWL, TURN],
    attacks: [turn(0.95, 1.15), hop(1.0, 3.4), { name: '木の実投げ', anim: 'q_lob', how: 'perch', when: 'perch', range: 12, windup: 0.2, active: 0.2, recover: 0.2, dmg: 0.7, count: 5, every: 0.55, cd: 11 }] },
  thorn_viper: { name: 'ソーン・バイパー', mix: true, cast: 'thorn_viper', hp: 60, atk: 13, def: 5, speed: 3.9, radius: 0.4, aggro: 11, poise: 2.5, exp: 1.05, cr: 1.0, wait: 'litter', waitP: 0.75, ambush: 3.3, drops: [['viper_fang', 0.4], ['potion_s', 0.1]],
    info: ['とげの生えた尾', 'とげ巻き', '巻き付いて出血させる', LURK, NECK],
    attacks: [{ label: '噛みつき', anim: 's_bite', range: 2.6, windup: 0.55, active: 0.3, recover: 1.2, dmg: 1.15, shape: 'line', beam: 2.2, lunge: 0.5, fit: true, open: 1.05 }, { label: '尾の打撃', anim: 's_tail', range: 2.3, windup: 0.6, active: 0.4, recover: 0.6, dmg: 0.95, shape: 'circle', reach: 1.75, lunge: 0.6, fit: true },
      { name: 'とげ巻き', anim: 's_coil', range: 2.9, windup: 0.75, active: 0.35, recover: 0.8, dmg: 0.7, lunge: 2.6, fit: true, shape: 'arc', arc: 70, reach: 0.75, slow: [0.5, 2.3], latch: 2.3, wrap: true, ail: { bleed: 7 }, cd: 9 },
      { label: '不意打ちの噛みつき', anim: 's_burst', out: true, when: 'caged', range: 4, windup: 0.42, active: 0.3, recover: 1.2, dmg: 1.2, lunge: 2.2, shape: 'arc', arc: 70, reach: 1.1, open: 1.0 }] },
  // in the labyrinth
  ring_beetle: { name: 'リング・ビートル', cast: 'ring_beetle', hp: 66, atk: 13, def: 9, speed: 4.2, radius: 0.48, aggro: 13, poise: 3.5, exp: 0.9, cr: 0.9, pack: true, brood: 3, sneak: 3.3, drops: [['bark_shell', 0.35], ['steel', 0.15]],
    info: ['年輪模様の殻', '幹削り', '床を削って段差を作る', SWARM, BELLY],
    attacks: [{ label: '前脚での突き', anim: 'q_jab', range: 1.9, windup: 0.5, active: 0.18, recover: 0.55, dmg: 1.0, lunge: 1.7, fit: true, shape: 'arc', arc: 60, reach: 0.75, tip: 1.7 },
      { label: '横へのすばやい移動', anim: 'q_side', range: 2.8, windup: 0.32, active: 0.24, recover: 0.06, dmg: 0.6, side: 2.6, shape: 'circle', reach: 0.3, then: { label: '回り込んでの突き', anim: 'q_jab', range: 9, windup: 0.3, active: 0.18, recover: 0.6, dmg: 0.95, lunge: 3.0, fit: true, shape: 'arc', arc: 60, reach: 0.75, tip: 1.7 }, cd: 3 },
      { name: '幹削り', anim: 'q_carve', range: 2.6, when: 'floor', windup: 0.95, active: 0.24, recover: 0.6, dmg: 1.2, shape: 'arc', arc: 80, reach: 1.6, fx: 'carve', ail: { trip: 0.8 }, tumble: 2.2, cd: 10 }] },
  seed_pixie: { name: 'シード・ピクシー', cast: 'seed_pixie', fly: true, hp: 42, atk: 12.5, def: 2, speed: 4.4, radius: 0.32, aggro: 14, poise: 1, exp: 1.05, cr: 1.05, shy: 6.5, drops: [['sprout_seed', 0.5], ['ecto', 0.15]],
    info: ['どんぐりの杖', '芽吹きの種', '種から小さな根を出す', '距離を取り、仲間の後ろから使う', '詠唱中。攻撃すると止まる'],
    attacks: [{ label: '追尾する弾', anim: 'f_cast', range: 12, windup: 1.05, active: 0.3, recover: 0.6, dmg: 0.95, cast: true, projectile: 'sprite', projSpeed: 6.5, homing: 2.0 }, { label: '足元の爆発', anim: 'f_burst', range: 11, windup: 1.15, active: 0.3, recover: 0.7, dmg: 1.15, cast: true, mute: true, fx: 'blast', reach: 1.6 },
      { name: '芽吹きの種', anim: 'f_seed', range: 11, windup: 1.25, active: 0.5, recover: 0.7, dmg: 0.6, count: 4, cast: true, mute: true, fx: 'sprout', cd: 10 }] },
  sap_slime: { name: 'サップ・スライム', cast: 'sap_slime', hp: 92, atk: 13, def: 4, speed: 1.9, radius: 0.5, scale: 0.88, aggro: 12, poise: 4, exp: 1.1, cr: 1.05, hop: 1.2, drops: [['amber_sap', 0.5], ['jelly', 0.2]],
    info: ['樹液の体', '樹液垂らし', '天井から落ちて動きを遅くする', 'ゆっくり跳ねて、集まりながら近づく', '着地して体がつぶれた時'],
    attacks: [{ label: '体当たり', anim: 'b_tackle', range: 2.3, windup: 0.7, active: 0.34, recover: 1.05, dmg: 1.0, lunge: 2.6, shape: 'arc', arc: 70, reach: 1.0, flat: 0.95 }, { label: '体を伸ばす打撃', anim: 'b_stretch', range: 2.4, windup: 0.8, active: 0.3, recover: 0.8, dmg: 1.05, shape: 'line', beam: 2.3 },
      { name: '樹液垂らし', anim: 'b_drop', how: 'ceiling', when: 'ceiling', range: 10, windup: 0.5, active: 0.4, recover: 1.75, dmg: 1.4, reach: 1.5, flat: 1.65, cd: 12 }] },
  root_snake: { name: 'ルート・スネーク', mix: true, cast: 'root_snake', hp: 80, atk: 13.5, def: 6, speed: 3.3, radius: 0.4, aggro: 11, poise: 3, exp: 1.15, cr: 1.1, wait: 'root', waitP: 0.8, drops: [['treant_twig', 0.3], ['viper_fang', 0.25]],
    info: ['根の体', '根に紛れる', '床の根のふりをして足を縛る', LURK, NECK],
    attacks: [{ label: '噛みつき', anim: 's_bite', range: 2.6, windup: 0.55, active: 0.3, recover: 1.2, dmg: 1.15, shape: 'line', beam: 2.1, lunge: 0.5, fit: true, open: 1.05 }, { label: '尾の打撃', anim: 's_tail', range: 2.3, windup: 0.6, active: 0.4, recover: 0.6, dmg: 0.95, shape: 'circle', reach: 1.7, lunge: 0.6, fit: true },
      { name: '根に紛れる', anim: 's_coil', how: 'root', range: 8, windup: 0.42, active: 0.3, recover: 0.95, dmg: 0.85, shape: 'circle', reach: 1.7, ail: { root: 2.2 }, cd: 17 }] },
  bind_vine: { name: '縛りつる', cast: 'bind_vine', hp: 60, atk: 15, def: 5, speed: 0, radius: 0.34, scale: 1.45, aggro: 60, poise: 5, exp: 0.25, cr: 0.2, still: 0.001, pin: true, drops: [],
    attacks: [{ label: 'つるの叩きつけ', anim: 'v_slam', range: 4.2, windup: 0.95, active: 0.24, recover: 1.1, open: 0.8, dmg: 1.0, shape: 'line', beam: 4.0, heavy: true, ground: true }, { label: 'つるのなぎ払い', anim: 'v_lash', range: 3.0, windup: 1.0, active: 0.3, recover: 1.0, dmg: 0.85, shape: 'circle', reach: 3.2, cd: 5 }] },
  heart_treant: { name: 'ハート・トレント', mix: true, cast: 'heart_treant', hp: 330, atk: 19, def: 8, speed: 1.0, radius: 0.66, scale: 1.45, aggro: 13, poise: 14, exp: 4.4, cr: 4.0, still: 4, guard: true, with: ['seed_pixie', 'ring_beetle'], drops: [['heart_wood', 1], ['treant_twig', 0.8], ['potion_m', 0.5]],
    info: ['太い根の腕', '年輪の守り', '輪の形の壁で仲間を守る', 'ボス部屋の手前を守る。' + ROOTED, STRETCH],
    attacks: [{ label: 'つるの打撃', anim: 'e_vine', range: 5.2, windup: 0.9, active: 0.3, recover: 1.5, dmg: 1.15, shape: 'line', beam: 5.4, open: 1.35, fx: 'vine' },
      { label: '種や胞子の弾', anim: 'e_seed', range: 13, minRange: 3.6, windup: 0.85, active: 0.3, recover: 0.8, dmg: 0.8, projectile: 'seed', count: 5, projSpeed: 12, fan: 0.2 },
      { label: '根の突き上げ', anim: 'e_root', range: 12, windup: 0.9, active: 0.4, recover: 1.2, dmg: 1.05, fx: 'roots', roots: 3, reach: 1.3, mute: true },
      { name: '年輪の守り', anim: 'e_ring', range: 13, when: 'ward', windup: 1.0, active: 0.4, recover: 0.8, ward: 9, fx: 'ward', mute: true, cd: 21 }] },
};
// field elites reuse a base archetype with boosted stats
export function eliteOf(type) { const b = ENEMIES[type]; return { ...b, hp: b.hp * 4, atk: b.atk * 1.35, def: b.def * 1.4, poise: b.poise + 4, exp: b.exp * 4, cr: b.cr * 5, elite: true, drops: [...b.drops.map(([i, r]) => [i, Math.min(1, r * 2.5)]), ['gem', 0.5], ['potion_m', 0.5]] }; }

// levels up to 22 (floors 1-3) scale as they always have; above that enemies also grow by tier (ENEMY_GROWTH) and
// their EXP follows the EXP table (killExp), up to the level cap
export const enemyHpMul = (lv) => Math.min(2.0, 1.5 + 0.07 * (lv - 1));
export const enemyAtkMul = (lv) => 1.7 + 0.17 * (lv - 1);
export function enemyStats(def, lv) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv)); const x = Math.max(0, lv - 22), n = lv - 1;
  // v4: far stronger than before, growing faster later on (to keep up with the v4 player curve)
  return {
    hp: Math.round(def.hp * (1 + 0.32 * n) * (1 + ENEMY_GROWTH.hp * x) * enemyHpMul(lv)),
    atk: def.atk * (1 + 0.16 * n) * (1 + ENEMY_GROWTH.atk * x) * enemyAtkMul(lv),
    def: def.def * (1 + 0.12 * n + 0.004 * n * n),
    exp: Math.max(1, Math.round(killExp(lv) * def.exp)),
    cr: Math.round((4 + 2.2 * lv) * def.cr),
  };
}
// a floor guardian's HP: the story guardians keep their own values, the generated ones follow their level
export const bossV4 = (lv) => Math.max(1.15, 1.6 / (1 + 0.012 * Math.max(0, lv - 29))); // v4: guardians got much tougher (never below +15%)
export function bossHp(lv, n) { lv = Math.min(MAX_LEVEL, lv); return Math.round(BOSS_HP_BASE * (1 + 0.32 * (lv - 1)) * (1 + ENEMY_GROWTH.hp * Math.max(0, lv - 22)) * (1 + 0.004 * Math.max(0, n - 3)) * bossV4(lv)); }
export const BOSS_HP_BASE = 1000;

// Boss definitions (patterns implemented in game/boss.js). Stat block uses explicit hp.
export const BOSSES = {
  wolf_king: { atk: 15, def: 8, speed: 6.2, radius: 1.6, poise: 30 },
  golem_boss: { atk: 17, def: 14, speed: 3.0, radius: 1.9, poise: 40 },
  knight_boss: { atk: 17, def: 12, speed: 5.0, radius: 1.2, poise: 34 },
  slime_king: { atk: 16, def: 10, speed: 3.6, radius: 1.8, poise: 30 },
  ordo_boss: { atk: 18, def: 13, speed: 5.4, radius: 1.3, poise: 40 },
  // floor 50 (v4.2): the floor guardian (an ancient dragon) and the snowfield's area boss (an ice dragon)
  dragon_boss: { atk: 18, def: 14, speed: 5.0, radius: 2.3, poise: 44 },
  ice_dragon: { atk: 17, def: 13, speed: 5.2, radius: 2.1, poise: 40 },
  // floor 1 (v0.11): the floor guardian ガルヴォルグ (as strong as the wolf king it follows) and the two area bosses of the plains
  galvorg: { atk: 15, def: 8, speed: 6.2, radius: 1.6, poise: 30 },
  green_boar: { atk: 14, def: 9, speed: 4.8, radius: 1.7, poise: 32 },
  meadow_wolf: { atk: 13, def: 6, speed: 6.4, radius: 1.4, poise: 24 },
  // floor 2 (v0.15): the floor guardian タウルガン (as strong as the golem lord it follows) and the two bulls of the pastures
  taurgan: { atk: 17, def: 13, speed: 4.4, radius: 1.35, poise: 40 },
  raging_bull: { atk: 15, def: 9, speed: 5.4, radius: 1.75, poise: 34 },
  horn_crusher: { atk: 15.5, def: 12, speed: 4.9, radius: 1.8, poise: 36 },
  // floor 3 (v0.18): the tree king (rooted: speed 0) and the two lords of the forest, the archer and the old tree
  treant_guardian: { atk: 17.5, def: 13, speed: 0, radius: 1.2, poise: 46 },
  forest_hunter: { atk: 15.5, def: 9, speed: 4.6, radius: 1.05, poise: 26 },
  elder_treant: { atk: 16, def: 12, speed: 0, radius: 1.15, poise: 40 },
};
