// Enemy archetypes. Stats are base values at level 1 and scale with level (see enemyStats).
import { MAX_LEVEL, killExp, ENEMY_GROWTH } from './levels.js';
// attacks: anim = animator action, windup/active/recover = telegraph timings, shape = hit shape.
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
  grass_rabbit: { name: 'グラス・ラビット', cast: 'grass_rabbit', hp: 36, atk: 9, def: 1, speed: 4.4, radius: 0.45, aggro: 8, poise: 1, exp: 1.0, cr: 1.0, drops: [['fur', 0.4], ['potion_s', 0.06]],
    attacks: [{ anim: 'q_bite', range: 2.4, windup: 0.55, active: 0.25, recover: 0.75, dmg: 1.0, lunge: 3.2, shape: 'arc', arc: 60, reach: 1.5 }] },
  horn_rat: { name: 'ホーン・ラット', cast: 'horn_rat', hp: 34, atk: 9, def: 1, speed: 4.8, radius: 0.42, aggro: 9, poise: 1, exp: 1.0, cr: 1.0, drops: [['fang', 0.4], ['fur', 0.2]],
    attacks: [{ anim: 'q_bite', range: 2.2, windup: 0.5, active: 0.2, recover: 0.7, dmg: 0.9, lunge: 1.8, shape: 'arc', arc: 65, reach: 1.5 }, { anim: 'q_charge', range: 7, minRange: 2.8, windup: 0.8, active: 0.5, recover: 0.9, dmg: 1.25, charge: 10, shape: 'line', reach: 1.0, cd: 4 }] },
  slalim: { name: 'スラリム', cast: 'slalim', hp: 42, atk: 8, def: 1, speed: 2.6, radius: 0.5, aggro: 9, poise: 1, exp: 1.0, cr: 1.0, drops: [['jelly', 0.5], ['potion_s', 0.06]],
    attacks: [{ anim: 'b_tackle', range: 2.0, windup: 0.75, active: 0.3, recover: 0.8, dmg: 1.0, lunge: 3.0, shape: 'arc', arc: 70, reach: 1.6 }, { anim: 'b_slam', range: 2.6, windup: 1.05, active: 0.25, recover: 0.95, dmg: 1.3, shape: 'circle', reach: 2.4, cd: 6 }] },
  leaf_wasp: { name: 'リーフ・ワスプ', cast: 'leaf_wasp', fly: true, hp: 32, atk: 9, def: 1, speed: 5.0, radius: 0.45, aggro: 11, poise: 1, exp: 1.05, cr: 1.0, drops: [['stinger', 0.45]],
    attacks: [{ anim: 'f_swoop', range: 3.4, windup: 0.65, active: 0.35, recover: 0.8, dmg: 1.05, lunge: 3.6, shape: 'arc', arc: 65, reach: 1.6 }, { anim: 'f_spit', range: 9.5, minRange: 4, windup: 0.8, active: 0.15, recover: 0.85, dmg: 0.6, projectile: 'leaf', count: 2, cd: 4.5 }] },
  bite_wolf: { name: 'バイト・ウルフ', cast: 'bite_wolf', hp: 62, atk: 12, def: 2, speed: 5.4, radius: 0.6, aggro: 12, poise: 2, exp: 1.25, cr: 1.1, pack: true, ambush: 7.5, drops: [['fang', 0.4], ['fur', 0.35]],
    attacks: [{ anim: 'q_bite', range: 2.3, windup: 0.5, active: 0.2, recover: 0.6, dmg: 1.05, lunge: 1.8, shape: 'arc', arc: 70, reach: 1.9 }, { anim: 'q_pounce', range: 7, minRange: 3.2, windup: 0.75, active: 0.45, recover: 0.8, dmg: 1.3, lunge: 5.5, shape: 'circle', reach: 1.8, cd: 5 }] },
  // elites
  bandit_boss: { name: '黒鴉団首領', cast: 'bandit_boss', hp: 140, atk: 16, def: 7, speed: 4.4, radius: 0.7, aggro: 14, poise: 6, exp: 5, cr: 6, elite: true, drops: [['gem', 0.6], ['iron', 1], ['potion_m', 0.6]],
    attacks: [{ anim: 'e_slash', range: 2.9, windup: 0.8, active: 0.15, recover: 0.7, dmg: 1.3, lunge: 1.4, shape: 'arc', arc: 90, reach: 2.8 }, { anim: 'e_sweep', range: 3.2, windup: 0.95, active: 0.2, recover: 0.9, dmg: 1.4, shape: 'circle', reach: 3.2, cd: 4 }, { anim: 'e_throw', range: 12, minRange: 5, windup: 0.7, active: 0.15, recover: 0.6, dmg: 0.8, projectile: 'knife', count: 3, cd: 4 }] },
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
};
