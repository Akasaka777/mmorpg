// Floor guardians: pattern-based bosses with telegraphed moves, special mechanics and an enraged second phase.
import * as THREE from 'three';
import { Enemy, Projectile } from './enemy.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { killExp } from '../data/levels.js';
import { clamp, rand, wrapAngle } from '../core/util.js';
import { afterimage3D } from '../model/fx3d.js';
import { Model3D } from '../model/builder.js';
import { makeAnimator3D } from '../model/anim3d.js';
import { stalk, singleOut, WAYS_OF } from './beasts.js';
import { FlyingAxe, rubbleFan, wallRun } from './pasture.js';
import { LORDS, LORD_WAYS, PHASE_TEXT, lordWakes, lordStep, lordHurt, lordTurn, lordStrikes, lordGone } from './grovelords.js';
import { getType } from '../data/cast.js';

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
// Floor 1 (v0.14): the three lords of 牙鳴りの草原 fight in turns: a normal blow or two, a pause, and every so often the big move.
// ザ・グリーン・ボア and ウルフ・オブ・メドウ: from half their HP the big move comes round sooner and every turn has one blow more.
// ガルヴォルグ: from half its HP it slips into the grass and comes at its prey from behind; from a fifth its howl quickens every
// blow and its chain of bites grows from three to five. Whoever makes one of them run or leap into a wall has it reeling (`reel`).
// (then: what follows at once; q: only as part of a chain; big: the big move; label / name: what the 図鑑 and the game call it)
M.boar = {
  rush: { label: '低く構えて突進', anim: 'q_rush', range: 17, minRange: 2.4, windup: 0.95, active: 0.85, recover: 0.85, dmg: 1.35, shape: 'line', charge: 21, reel: 2.2, heavy: true, w: 3 },
  claws: { label: '前足の2連ひっかき', anim: 'q_swipe', range: 4.6, windup: 0.66, active: 0.2, recover: 0.22, dmg: 0.9, shape: 'arc', arc: 120, reach: 2.7, lunge: 1.2, then: ['clawL'], w: 3 },
  clawL: { anim: 'q_swipeL', windup: 0.42, active: 0.2, recover: 0.85, dmg: 1.0, shape: 'arc', arc: 120, reach: 2.7, lunge: 1.8, q: true },
  leap: { label: '跳びかかり', anim: 'q_pounce', special: 'leap', range: 13, minRange: 2.4, windup: 0.9, active: 0.55, recover: 0.9, dmg: 1.4, reach: 3.2, lift: 2.6, heavy: true, w: 2 },
  grand: { name: '草原突進', big: true, anim: 'q_rush', range: 60, windup: 1.35, active: 3.4, recover: 1.1, dmg: 1.85, shape: 'line', charge: 24, len: 30, through: true, reel: 4.2, heavy: true, knock: 3, q: true },
  enrage: { anim: 'q_rear', windup: 0.5, active: 0.9, recover: 0.5, mute: true },
};
M.meadow = {
  claws: { label: '前足の2連ひっかき', anim: 'q_swipe', range: 4.4, windup: 0.56, active: 0.18, recover: 0.2, dmg: 0.85, shape: 'arc', arc: 120, reach: 2.5, lunge: 1.6, then: ['clawL'], w: 3 },
  clawL: { anim: 'q_swipeL', windup: 0.34, active: 0.18, recover: 0.7, dmg: 0.95, shape: 'arc', arc: 120, reach: 2.5, lunge: 2.0, q: true },
  leap: { label: '跳びかかり', anim: 'q_pounce', special: 'leap', range: 16, minRange: 2, windup: 0.75, active: 0.5, recover: 0.75, dmg: 1.3, reach: 3.0, lift: 3, over: 2.4, reel: 3, heavy: true, w: 3 },
  kick: { label: '後ろ足の蹴り上げ', anim: 'q_hindkick', range: 4.2, windup: 0.74, active: 0.24, recover: 0.8, dmg: 1.25, shape: 'arc', arc: 84, reach: 2.9, knock: 3, heavy: true, w: 2 },
  pack: { name: '群狼の遠吠え', big: true, anim: 'q_howl', range: 60, windup: 0.6, active: 1.2, recover: 0.4, mute: true, call: ['meadow_cub', 3], single: 14, q: true },
  enrage: { anim: 'q_howl', windup: 0.4, active: 1.4, recover: 0.4, mute: true },
};
M.fang = {
  leap: { label: '跳びかかり', anim: 'q_pounce', special: 'leap', range: 18, minRange: 2, windup: 0.8, active: 0.52, recover: 0.8, dmg: 1.4, reach: 3.3, over: 2.4, reel: 3.2, heavy: true, w: 3 },
  kick: { label: '後ろ足の蹴り上げ', anim: 'q_hindkick', range: 4.8, windup: 0.72, active: 0.24, recover: 0.8, dmg: 1.25, shape: 'arc', arc: 84, reach: 3.1, knock: 3, heavy: true, w: 3 },
  whirl: { label: 'その場で体を回す体当たり', anim: 'q_whirl', range: 4.8, windup: 0.85, active: 0.36, recover: 0.85, dmg: 1.3, shape: 'circle', reach: 4.4, heavy: true, w: 2 },
  // 牙嵐: at up to three of those who face it, one after the other; the last landing sends out a shockwave
  storm: { name: '牙嵐', big: true, special: 'storm', range: 60, q: true },
  stormA: { anim: 'q_pounce', special: 'leap', windup: 0.9, active: 0.5, recover: 0.2, dmg: 1.3, reach: 3.3, over: 1.5, heavy: true, q: true },
  stormZ: { anim: 'q_pounce', special: 'leap', windup: 0.72, active: 0.56, recover: 1.2, dmg: 1.45, reach: 3.5, lift: 5, ring: 13, ringDmg: 1.1, heavy: true, q: true },
  // 草隠れ: into the tall grass of its hall and out of it again behind its prey, with a chain of bites
  stalk: { name: '草隠れの奇襲', special: 'stalk', phase: 2, hide: 1.9, q: true },
  spring: { anim: 'q_snatch', windup: 0.5, active: 0.24, recover: 0.22, dmg: 1.0, shape: 'arc', arc: 90, reach: 2.6, lunge: 4.5, bites: 2, q: true },
  bites: { label: '連続噛みつき', anim: 'q_bite', range: 5.4, phase: 3, windup: 0.5, active: 0.18, recover: 0.2, dmg: 0.75, shape: 'arc', arc: 90, reach: 2.6, lunge: 2.4, bites: 2, cd: 7, w: 4 },
  biteQ: { anim: 'q_bite', windup: 0.36, active: 0.18, recover: 0.18, dmg: 0.75, shape: 'arc', arc: 90, reach: 2.6, lunge: 2.4, q: true },
  biteZ: { anim: 'q_bite', windup: 0.4, active: 0.2, recover: 0.9, dmg: 0.95, shape: 'arc', arc: 90, reach: 2.8, lunge: 2.8, q: true },
  enrage: { anim: 'q_howl', windup: 0.4, active: 1.4, recover: 0.4, mute: true },
};
// Floor 2 (v0.15): the bulls of 荒角の牧草地. All of them can be made to run into a wall, and then lie there for some seconds.
// ザ・レイジング・ブル: its big move is a row of stomps whose shockwaves throw everybody off their feet (jump over them).
// ホーン・ザ・クラッシャー: it gets behind one of the walls that stand in its ground and comes through it, stones and all.
// タウルガン・ザ・ホーン: a great axe first (after its heavy blow the arms rest: strike then); from half its HP it throws the axe
// away and fights on all fours, one charge after the other; from a fifth it calls the herd, which runs right across the arena.
const RUSH = { label: '低く構えて突進', anim: 'q_rush', range: 19, minRange: 2.6, windup: 0.95, active: 0.95, recover: 0.85, dmg: 1.35, shape: 'line', charge: 21, reel: 3.2, heavy: true, w: 3 };
const WHIRL = { label: 'その場で体を回す体当たり', anim: 'q_whirl', range: 5, windup: 0.85, active: 0.36, recover: 0.9, dmg: 1.25, shape: 'circle', reach: 4.5, heavy: true, w: 2 };
M.raging = {
  kick: { label: '後ろ足の蹴り上げ', anim: 'q_hindkick', range: 4.8, windup: 0.76, active: 0.24, recover: 0.85, dmg: 1.25, shape: 'arc', arc: 84, reach: 3.2, knock: 3, heavy: true, w: 3 },
  whirl: WHIRL, rush: RUSH,
  grand: { name: '怒りの蹄', big: true, special: 'hooves', anim: 'q_stomp', range: 60, windup: 1.15, active: 0.4, recover: 0.25, dmg: 1.1, shape: 'circle', reach: 4.6, ring: 14, ringDmg: 0.9, ail: { trip: 1.1 }, q: true },
  hoof: { anim: 'q_stomp', windup: 0.66, active: 0.4, recover: 0.25, dmg: 1.0, shape: 'circle', reach: 4.6, ring: 14, ringDmg: 0.9, ail: { trip: 1.1 }, q: true },
  hoofZ: { anim: 'q_stomp', windup: 0.8, active: 0.4, recover: 1.3, dmg: 1.2, shape: 'circle', reach: 5.0, ring: 18, ringDmg: 1.05, ail: { trip: 1.2 }, q: true },
  enrage: { anim: 'q_rear', windup: 0.5, active: 0.9, recover: 0.5, mute: true },
};
M.crusher = {
  whirl: WHIRL, rush: RUSH,
  claws: { label: '前足の2連ひっかき', anim: 'q_swipe', range: 4.8, windup: 0.68, active: 0.2, recover: 0.22, dmg: 0.9, shape: 'arc', arc: 120, reach: 2.9, lunge: 1.2, then: ['clawL'], w: 3 },
  clawL: { anim: 'q_swipeL', windup: 0.44, active: 0.2, recover: 0.9, dmg: 1.0, shape: 'arc', arc: 120, reach: 2.9, lunge: 1.8, q: true },
  // 柵砕き: from behind a wall and through it; without a wall that still stands, its horns tear up the ground
  grand: { name: '柵砕き', big: true, special: 'breakwall', range: 60, q: true },
  crash: { anim: 'q_rush', windup: 1.15, active: 1.5, recover: 1.2, dmg: 1.6, shape: 'line', charge: 23, len: 20, through: true, smash: true, reel: 3.6, heavy: true, knock: 3, big: true, q: true },
  tear: { anim: 'q_break', windup: 1.15, active: 0.25, recover: 1.3, dmg: 1.4, shape: 'circle', reach: 3.4, offset: 2.4, debris: true, heavy: true, big: true, q: true },
  enrage: { anim: 'q_rear', windup: 0.5, active: 0.9, recover: 0.5, mute: true },
};
M.taurgan = {
  chop: { label: '大振りの叩きつけ', anim: 'e_chop', range: 6.0, windup: 1.2, active: 0.2, recover: 2.1, open: 1.8, dmg: 1.6, shape: 'circle', reach: 3.5, offset: 3.0, heavy: true, knock: 2, w: 3 },
  mow: { label: '横なぎ', anim: 'e_mow', range: 5.0, windup: 0.95, active: 0.2, recover: 1.35, open: 1.0, dmg: 1.25, shape: 'arc', arc: 180, reach: 4.0, knock: 2, w: 3 },
  stomp: { label: '足踏みの衝撃波', anim: 'e_stomp', range: 12, windup: 0.95, active: 0.2, recover: 1.1, dmg: 1.05, shape: 'circle', reach: 3.6, ring: 14, ringDmg: 0.95, w: 2, cd: 6 },
  // 角落とし: first the axe comes whirling, then he himself, horns down
  grand: { name: '角落とし', big: true, special: 'hurl', anim: 'e_hurl', range: 60, windup: 1.15, active: 0.3, recover: 0.2, dmg: 1.35, shape: 'line', len: 24, mute: true, then: ['gore'], q: true },
  gore: { anim: 'e_gore', windup: 0.62, active: 0.95, recover: 1.5, open: 1.2, dmg: 1.55, shape: 'line', charge: 22, reel: 3, heavy: true, knock: 3, q: true },
  enrage: { anim: 'e_roar', windup: 0.5, active: 1.3, recover: 0.4, mute: true },
};
M.taurganBeast = {
  rush: { ...RUSH, windup: 0.85, active: 1.0, charge: 22, reel: 3, w: 4 },
  whirl: { ...WHIRL, label: '角の横なぎ', windup: 0.8, reach: 4.7 },
  stomp: { label: '足踏みの衝撃波', anim: 'q_stomp', range: 11, windup: 0.85, active: 0.4, recover: 1.0, dmg: 1.05, shape: 'circle', reach: 4.2, ring: 14, ringDmg: 0.95, w: 2, cd: 6 },
  serial: { name: '四つ足の連続突進', big: true, special: 'serial', anim: 'q_rush', range: 60, windup: 1.05, active: 1.0, recover: 0.3, dmg: 1.3, shape: 'line', charge: 23, reel: 3, heavy: true, q: true },
  serialQ: { anim: 'q_rush', windup: 0.58, active: 0.95, recover: 0.3, dmg: 1.2, shape: 'line', charge: 24, reel: 3, heavy: true, q: true },
  serialZ: { anim: 'q_rush', windup: 0.64, active: 1.0, recover: 1.6, open: 1.4, dmg: 1.4, shape: 'line', charge: 25, reel: 3.4, heavy: true, q: true },
  enrage: { anim: 'q_howl', windup: 0.5, active: 1.3, recover: 0.4, mute: true },
};
Object.assign(M, LORDS); // floor 3 (v0.18): grovelords.js
// how those of the lower floors go about it, per phase (from half the HP, from a fifth): seconds between the big moves, blows per turn
const WAYS = {
  boar: { big: 'grand', every: [16, 10], chain: [1, 2] },
  meadow: { big: 'pack', every: [24, 15], chain: [1, 2], ready: (b) => b.game.enemies.filter((e) => e.leader === b && !e.dead).length < 3 },
  fang: { big: 'storm', every: [15, 15, 13], chain: [1, 1, 1], stalk: [0, 14, 12] },
  raging: { big: 'grand', every: [16, 10], chain: [1, 2] },
  crusher: { big: 'grand', every: [16, 10], chain: [1, 2] },
  taurgan: { big: 'grand', every: [15, 12], chain: [1, 1] },
  taurganBeast: { big: 'serial', every: [13, 13, 12], chain: [1, 2, 2] },
  ...LORD_WAYS,
};
// the crusher's way through a wall (beasts.js, chargeStep): the stones fly on ahead of it
WAYS_OF.smash = (e, a, ux, uz) => {
  const w = e.walls && e.walls.at(e.x + ux * (e.radius + 0.9), e.z + uz * (e.radius + 0.9), 0.7); if (!w) return; e.walls.smash(w); e.wt = Math.max(e.wt, a.active - 0.42);
  rubbleFan(e, (o) => new Projectile(e.game, o), { x: e.x + ux * (e.radius + 1), y: e.y, z: e.z + uz * (e.radius + 1), ang: e.face, n: e.phase > 1 ? 9 : 7, arc: 84, dmg: e.atk * 0.95 });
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
    this.tree = this.ai === 'elder' || this.ai === 'treeking'; if (this.tree) { this.kind.still = 0.001; this.kind.pin = true; } else if (this.ai === 'hunter') this.kind.keep = 9; // (v0.18)
    this.way = WAYS[this.ai] || null; this.bigT = 7; this.stalkT = 3; this.more = 0; this.turns = 0; // (v0.14: the lords of floor 1)
    this.state = 'dormant';
  }
  wake() { this.state = 'chase'; this.atkCd = 1.2; lordWakes(this); }
  roarAnim() { return this.tree ? 't_roar' : this.beast ? 'q_howl' : ['raging', 'crusher'].includes(this.ai) ? 'q_rear' : ['beast', 'dragon', 'icedragon', 'fang', 'meadow'].includes(this.ai) ? 'q_howl' : this.ai === 'boar' ? 'q_rear' : this.ai === 'slime' ? 'b_slam' : 'e_roar'; }
  chooseAttack(d) {
    if (this.queue.length) return this.moves[this.queue.shift()];
    const hpK = this.hp / this.maxHp; if (this.way) return this.nextMove(d, hpK);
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
  // the turns of the lords of floor 1
  nextMove(d, hpK) {
    const W = this.way, g = this.game, i = this.phase - 1;
    if (this.phase === 1 && hpK <= 0.5) { this.phase = 2; this.bigT = Math.min(this.bigT, 4); const T = this.ai === 'taurgan'; g.onBossPhase(this, T ? `${this.name}は斧を投げ捨て、四つ足で駆けだした！` : PHASE_TEXT[this.ai]); if (LORDS[this.ai]) this.windMul = 0.9; return { ...this.moves.enrage, _enrage: true, beast: T }; }
    if (this.beast && this.phase === 2 && hpK <= 0.2) { this.phase = 3; this.speedMul = 1.12; this.windMul = this.recMul = 0.9; this.herdT = 1.6; g.onBossPhase(this, `${this.name}の咆哮が、牛の群れを呼び寄せる！`); return { ...this.moves.enrage, _enrage: true }; }
    if (this.ai === 'fang' && this.phase === 2 && hpK <= 0.2) { this.phase = 3; this.speedMul = 1.2; this.windMul = this.recMul = 0.66; g.onBossPhase(this, `${this.name}の遠吠えが響く。攻撃が速くなった！`); return { ...this.moves.enrage, _enrage: true }; }
    { const q = lordTurn(this, hpK); if (q) return q; }
    if (this.linked) this.linked = false; else {
      if (this.bigT <= 0 && this.turns > 0 && (!W.ready || W.ready(this))) { this.bigT = W.every[i]; this.turns = 0; // (never two of them without a turn between)
        return this.moves[W.big]; }
      if (W.stalk && W.stalk[i] && this.stalkT <= 0) { this.stalkT = W.stalk[i]; return this.moves.stalk; }
      this.more = W.chain[i] - 1; this.fresh = true;
    }
    const L = Object.entries(this.moves).filter(([k, m]) => m.label && !m.q && (m.phase || 1) <= this.phase && (this.cds[k] || 0) <= 0 && d <= m.range + this.radius && d >= (m.minRange || 0)); if (!L.length) { if (this.more < W.chain[i] - 1) this.linked = true; return null; }
    let x = Math.random() * L.reduce((s, [k, m]) => s + m.w * (k === this.lastMove ? 0.4 : 1), 0); // (rather not the same one twice running)
    for (const [k, m] of L) { x -= m.w * (k === this.lastMove ? 0.4 : 1); if (x <= 0) { this.lastMove = k; if (this.fresh) { this.turns++; this.fresh = false; } if (m.cd) this.cds[k] = m.cd; return m; } }
    return L[0][1];
  }
  // one blow more in the same turn, or a breath between two turns
  afterBlow() { const a = this.cur || {}; super.afterBlow(); if (!this.way) return; if (this.queue.length) { this.atkCd = 0; return; } if (!a.big && !a._enrage && this.more > 0) { this.more--; this.linked = true; this.atkCd = 0.1; } else this.atkCd = rand(0.9, 1.5) * this.windMul; if (this.stormOn && !this.queue.length) { this.stormOn = false; this.unmark(); } }
  // 牙嵐: the player and up to two more of those who stand against it, in turn
  fangStorm(a) {
    const g = this.game, near = (c) => !c.dead && c.takeHit && c.distTo(this) < 40 && Math.abs(c.y - this.y) < 3, more = [...(g.party || []), ...(g.allies || []).filter((c) => c.fighting)].filter(near).sort(() => Math.random() - 0.5).slice(0, 2);
    this.storm = [g.player, ...more].sort(() => Math.random() - 0.5); this.queue = this.storm.map((c, i) => (i === this.storm.length - 1 ? 'stormZ' : 'stormA')); this.stormOn = true;
    const first = this.moves[this.queue.shift()]; this.startAttack({ ...first, name: a.name, big: true, windup: 0.95 });
  }
  startAttack(a) {
    const g = this.game;
    if (a.special === 'storm') { this.fangStorm(a); return; }
    if (a.special === 'stalk') { stalk(this, { ...a, big: true, out: this.moves.spring }); return; }
    if (this.stormOn && this.storm.length && a.special === 'leap') { this.prey = this.storm.shift(); this.preyT = 4; }
    if (a.then) this.queue = [...a.then]; if (a.bites) this.queue = [...Array((this.phase >= 3 ? 5 : 3) - 2).fill('biteQ'), 'biteZ'];
    if (a.single) singleOut(this, a.single);
    if (a.special === 'hooves') this.queue = [...Array(this.phase > 1 ? 2 : 1).fill('hoof'), 'hoofZ']; if (a.special === 'serial') this.queue = [...Array(this.phase > 2 ? 2 : 1).fill('serialQ'), 'serialZ'];
    if (a.special === 'breakwall') { const p = this.playerRef(), C = { ...this.moves.crash, name: a.name }; if (p && wallRun(this, p, () => this.startAttack(C))) return; a = { ...this.moves.tear, name: a.name }; }
    if (a.special === 'teleport') { this.cur = { ...a, windup: 0.45, active: 0.25, recover: 0.05 }; this.state = 'windup'; this.wt = 0; this.tp = true; if (a.leaves) { g.audio.play('rustle', { vol: 0.9 }); g.fx.leaves(new THREE.Vector3(this.x, this.y + 0.8, this.z), 40, this.scale); } else g.audio.play('magic', { rate: 0.6 }); return; }
    if (a._enrage) { this.invulnT = 1.6; }
    super.startAttack(a);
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
    if (a.ring && a.special !== 'leap') g.addHazard({ type: 'ring', x: this.x, y: this.y, z: this.z, r0: (a.reach || this.radius) * 0.8, r1: a.ring, dur: a.ring / 14, width: 1.1, dmg: this.atk * (a.ringDmg || 1), src: this, color: '#ff8a5a', ail: a.ail });
    if (a.debris) rubbleFan(this, (o) => new Projectile(g, o), { x: this.x + this.dirX() * 3, y: this.y, z: this.z + this.dirZ() * 3, ang: this.face, n: this.phase > 1 ? 9 : 7, arc: 90, dmg: this.atk * 0.9 });
    if (a.special === 'hurl') { this.axe = new FlyingAxe(this, this.face, this.atk * a.dmg); }
    if (LORDS[this.ai]) lordStrikes(this, a);
    if (a.beast) this.becomeBeast();
    if (a.special === 'fan') this.fireProjectiles({ ...a, count: a.projectile === 'wave' && this.phase === 2 ? 3 : a.count, projSpeed: a.projectile === 'wave' ? 11 : undefined });
    if (a.special === 'shock') g.addHazard({ type: 'ring', x: this.x, y: this.y, z: this.z, r0: this.radius + 1, r1: a.r1, dur: 1.0, width: 1.1, dmg: this.atk * a.dmg, unblockable: true, src: this, color: a.color || '#ff8a5a' });
    if (a.special === 'pillars') { for (let i = 0; i < a.count; i++) g.addHazard({ type: 'burst', delay: i * 0.42, follow: true, r: a.reach, windup: 0.85, dmg: this.atk * a.dmg, unblockable: true, src: this, color: a.color || '#ffb36b' }); }
    if (a.special === 'breath') { g.audio.play('roar', { rate: 0.7, vol: 0.8 }); g.shake(0.2); }
    if (a.special === 'summon') this.summon(a);
  }
  // タウルガン: the axe comes back to his hand
  catchAxe() { const g = this.game; this.axe.recall(); this.axe = null; g.fx.ring(new THREE.Vector3(this.x, this.y + 1.5, this.z), { color: '#ffd98a', r0: 2.4, r1: 0.3, life: 0.35 }); g.audio.play('equip', { vol: 0.9, rate: 0.7 }); this.flash(0.2, '#ffd98a'); }
  // half beaten he throws it away and goes down on all fours: another body, other moves
  becomeBeast() {
    const g = this.game, b = this.model.b.weapon; void b; if (this.axe) { this.axe.recall(); this.axe = null; } this.model.root.updateMatrixWorld(true);
    { const A = new FlyingAxe(this, this.face + 1.9, 0), [x, z] = g.area.col.resolve(this.x + Math.sin(this.face + 1.9) * 5, this.z + Math.cos(this.face + 1.9) * 5, 1, this.y); A.x = x; A.z = z; A.stick(); }
    g.fx.dust(new THREE.Vector3(this.x, this.y + 0.6, this.z), 40); g.shake(0.7); if (this.trail) { this.trail.dispose(); this.trail = null; } this.model.dispose(); g.world.remove(this.root);
    const T = getType('taurgan_beast', null, this.scale); this.type = T; this.model = this.puppet = new Model3D(T, { scale: this.scale }); this.anim = makeAnimator3D(this.model); this.root = this.model.root; this.root.rotation.order = 'YXZ'; g.world.add(this.root); this.height = T.meta.height * this.scale;
    this.beast = true; this.kind = { ...this.kind, cast: 'taurgan_beast', speed: 6.2 }; this.radius *= 1.18; this.moves = M.taurganBeast; this.way = WAYS.taurganBeast; this.cds = {}; this.anim.play('q_howl', { windup: 0.15, active: 1.0, recover: 0.4 }); this.syncPuppet(0.001, { speed: 0 });
  }
  // a fifth left: the herd answers him and runs across the arena, over the place where the player stands
  callHerd() {
    const g = this.game, A = this.arena, p = g.player; if (!A || !p || g.stampedes.length) return false; const R = A.r - 1.6; let L = null;
    for (let i = 0; i < 14; i++) { const a = rand(0, Math.PI * 2), sx = Math.sin(a), sz = Math.cos(a), k = i < 7 ? 1 : 0.5, px = (p.x - A.x) * k, pz = (p.z - A.z) * k, b = px * sx + pz * sz, q = b * b - (px * px + pz * pz - R * R); if (q <= 0) continue; const s = Math.sqrt(q), len = 2 * s; if (!L || len > L.len + 4) L = { x: A.x + px + sx * (-b - s), z: A.z + pz + sz * (-b - s), ang: a, len }; }
    if (!L || L.len < 16) return false; g.audio.play('roar', { vol: 0.8, rate: 0.7 }); g.ui.toast('牛の群れが、戦場を横切る！', 'warn');
    g.addStampede({ ...L, y: A.y, half: 3.4, n: 6, warn: 2.9, lv: this.lv, dmg: this.atk * 1.25, cast: 'herd_bull', scale: 1.15, walls: true, friendly: true }); return true;
  }
  summon(a) {
    const g = this.game; const kind = ENEMIES[a.summon]; if (!kind) return;
    for (let i = 0; i < a.count; i++) { const ang = this.face + (i - (a.count - 1) / 2) * 1.2 + Math.PI; const x = this.x + Math.sin(ang) * (this.radius + 2.5), z = this.z + Math.cos(ang) * (this.radius + 2.5); const e = g.spawnEnemy(kind, Math.max(1, this.lv - 3), x, z, { minion: true, y: this.y }); if (e) { e.aggro(); g.fx.deathMotes(new THREE.Vector3(x, e.y + 0.5, z), '#ff9a9a', 14); } }
  }
  update(dt) {
    if (this.state === 'dormant') { this.syncPuppet(dt, { speed: 0, asleep: this.tree }); return; }
    if (LORDS[this.ai] && !this.dead) lordStep(this, dt);
    if (this.invulnT > 0) this.invulnT -= dt;
    const a = this.cur; if (this.way) { this.bigT -= dt; this.stalkT -= dt; }
    // teleport fade
    if (this.state === 'windup' && this.tp) { this.wt += dt; this.puppet.u.uDissolve.value = clamp(this.wt / 0.35, 0, 1); if (this.wt >= a.windup) { this.beginActive(); } this.syncPuppet(dt, { speed: 0 }); return; }
    if (!this.tp && this.puppet.u.uDissolve.value > 0 && !this.dead) this.puppet.u.uDissolve.value = Math.max(0, this.puppet.u.uDissolve.value - dt * 4);
    // combos chain quickly
    if (this.state === 'recover' && this.queue.length && this.wt > Math.min(0.2, (a && a.recover) || 0.2)) { this.state = 'chase'; this.atkCd = 0; }
    if (this.state === 'active' && a && a.special === 'breath') this.breathFx(dt, a);
    if (this.slipT > 0) { const k = Math.min(dt, this.slipT); this.slipT -= dt; this.moveBy(this.slipV[0] * k, this.slipV[1] * k); }
    super.update(dt);
    if (this.herdT !== undefined && !this.dead && !g0(this)) { this.herdT -= dt; if (this.herdT <= 0) this.herdT = this.callHerd() ? 19 : 2; }
    if (this.axe && !this.axe.fly && this.axe.t > 1 && !this.dead && !this.queue.length && this.state === 'chase') this.catchAxe();
    if (this.ai === 'taurgan' && !this.beast && this.model.b.weapon) this.model.b.weapon.scale.setScalar(this.axe ? 0.001 : 1);
    if (this.phase >= 2 && !this.gone && Math.random() < dt * (this.phase > 2 ? 26 : 14)) this.game.fx.add.spawn({ x: this.x + rand(-1, 1) * this.radius, y: this.y + rand(0.2, 1) * this.height, z: this.z + rand(-1, 1) * this.radius, vy: rand(1, 2.5), life: 0.8, size: 0.3, size1: 0.05, color: [1, 0.35, 0.3], frame: 0, drag: 1 });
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
  takeDamage(dmg, info) { if (this.invulnT > 0 || this.state === 'dormant') { this.game.popText(this, 'GUARD', 'guard'); return; } if (LORDS[this.ai]) dmg = lordHurt(this, dmg, info); super.takeDamage(dmg, info); }
  // v0.18: a rooted lord aims at once, but its trunk turns slowly; its face and arms make up the rest
  syncPuppet(dt, st = {}) {
    if (!this.tree) { super.syncPuppet(dt, st); return; } const d = wrapAngle(this.face - (this.trunkF ?? (this.trunkF = this.face))); if (Math.abs(d) > 0.35 && !(this.staggerT > 0) && !this.dead && this.state !== 'dormant') { this.trunkF += clamp(d, -1, 1) * Math.min(1, dt * (this.state === 'windup' ? 2.4 : 1.4)); if (Math.random() < dt * 6) { const a = rand(0, 6.28); this.game.fx.dust(new THREE.Vector3(this.x + Math.sin(a) * this.radius * 1.3, this.y + 0.1, this.z + Math.cos(a) * this.radius * 1.3), 1); } }
    super.syncPuppet(dt, { ...st, look: d }); this.root.rotation.y = this.trunkF + (this.anim.yaw || 0);
  }
  die() { lordGone(this); super.die(); }
  dispose() { lordGone(this); super.dispose(); }
  // 慣れ (v0.12): a boss that has got used to a weapon slips some of its blows: light ones step aside, heavy ones turn them
  // away. Never while it strikes, reels or gathers itself: those are the openings
  canSlip() { return !(this.staggerT > 0) && ['chase', 'recover', 'idle'].includes(this.state) && !(this.hurtT > 0); }
  slip(from) {
    const g = this.game, heavy = HEAVY.includes(this.ai), p = new THREE.Vector3(this.x, this.y + Math.min(1.4, this.height * 0.5), this.z);
    g.popText(this, heavy ? '受け流し' : '見切り', 'dodge');
    if (heavy) { g.fx.guardSpark(p.set(p.x + (from.x - this.x) * 0.4, p.y, p.z + (from.z - this.z) * 0.4)); g.audio.play('guard', { rate: 0.75, vol: 0.7 }); return; }
    g.audio.play('dodge', { rate: 0.85 }); if (this.slipT > 0) return;
    const a = Math.atan2(this.x - from.x, this.z - from.z) + (Math.random() < 0.5 ? 1 : -1) * 1.25; this.slipT = 0.22; this.slipV = [Math.sin(a) * 11, Math.cos(a) * 11];
    g.addGhost(afterimage3D(g.world, this.model, 0xffffff, 0.22));
  }
  onParried() { if (this.cur && this.cur.special === 'leap') return; super.onParried(); this.queue = []; this.more = 0; this.linked = false; }
  reel(sec, text) { super.reel(sec, text); this.more = 0; this.linked = false; if (this.stormOn) { this.stormOn = false; this.unmark(); } this.bigT = Math.max(this.bigT, 1.5); }
}
const _hv = new THREE.Vector3();
const g0 = (b) => !!b.game.cutscene || b.game.player.dead;
const HEAVY = ['golem', 'slime', 'dragon', 'icedragon', 'crusher', 'taurgan', 'elder', 'treeking'];
