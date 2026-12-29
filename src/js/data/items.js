// Items: consumables, materials, and procedurally generated equipment (bosses only).
import { RNG } from '../core/util.js';
import { gearFloor } from './levels.js';

// v5: no rarity. Every piece has a hidden individual value (IV, 1..100) that sets its base numbers; how it looks
// (colours, trim) follows the floor it came from (gradeOf) or its named set.
export const IV_MIN = 1, IV_MAX = 100;
export const ivMul = (iv) => 0.9 + 0.005 * iv; // attack / defence / HP: x0.905 .. x1.4
// v0.5.2: a better piece is heavier (x0.804 .. x1.2; IV 50 = x1.0). Before: lighter (x1.078 .. x0.92)
export const ivWeight = (iv) => 0.8 + 0.004 * iv;
export const ivWeightOld = (iv) => 1.08 - 0.0016 * iv;
const ivDur = (iv) => 0.9 + 0.003 * iv; // and lasts a little longer (x0.903 .. x1.2)
export function rollIV(rng = { next: Math.random }, luck = 0, min = IV_MIN) {
  const lo = Math.max(IV_MIN, Math.min(IV_MAX, Math.round(min))), r = () => lo + Math.floor(rng.next() * (IV_MAX - lo + 1));
  let v = r(); if (luck > 0 && rng.next() < luck) v = Math.max(v, r()); // LUK: sometimes a second roll, the better one is kept
  return Math.min(IV_MAX, v);
}
const floorGrade = (f) => (f <= 1 ? 0 : f <= 2 ? 1 : f <= 9 ? 2 : f <= 39 ? 3 : 4);
// look grade 0..4 (colours of the blade, the trim of armour): the floor it came from, or its named set
export function gradeOf(it) { if (!it) return 0; if (it.named && NAMED[it.named]) return NAMED[it.named].grade; return it.grade ?? floorGrade(it.floor || 1); }

export const ITEMS = {
  potion_s: { name: '回復薬', type: 'potion', heal: 0.32, flat: 30, price: 30, icon: 'potion', color: '#e8505a', desc: '最大HPの32%+30を回復する。' },
  potion_m: { name: 'ハイ回復薬', type: 'potion', heal: 0.55, flat: 60, price: 90, icon: 'potion', color: '#ff7a3a', desc: '最大HPの55%+60を回復する。' },
  potion_l: { name: 'エリクシル', type: 'potion', heal: 1.0, flat: 0, price: 260, icon: 'potion', color: '#ffd34a', desc: 'HPを完全に回復する。' },
  tonic_atk: { name: '剛力の秘薬', type: 'buff', buff: 'atk', amount: 0.25, dur: 90, price: 120, icon: 'flask', color: '#ff6a3a', desc: '90秒間、攻撃力+25%。' },
  tonic_spd: { name: '疾風の秘薬', type: 'buff', buff: 'aspd', amount: 0.2, dur: 90, price: 120, icon: 'flask', color: '#5ad0ff', desc: '90秒間、攻撃速度+20%。' },
  feather: { name: '帰還の羽根', type: 'warp', price: 60, icon: 'feather', color: '#ffffff', desc: '使用すると即座に街へ帰還する。' },
  // materials (tier 1..6)
  jelly: { name: 'ぷるぷるゼリー', type: 'mat', tier: 1, price: 6, icon: 'jelly', color: '#7fd36a', desc: 'スライムの体の一部。' },
  fur: { name: '獣の毛皮', type: 'mat', tier: 1, price: 8, icon: 'fur', color: '#c9b9a0', desc: 'やわらかな毛皮。防具の強化に。' },
  fang: { name: '鋭い牙', type: 'mat', tier: 1, price: 10, icon: 'fang', color: '#f2eee2', desc: '武器の強化素材。' },
  stinger: { name: '葉蜂の針', type: 'mat', tier: 1, price: 9, icon: 'fang', color: '#a8d06a', desc: 'リーフ・ワスプの細く鋭い針。先がほのかに緑を帯びている。' },
  iron: { name: '鉄鉱石', type: 'mat', tier: 2, price: 16, icon: 'ore', color: '#9aa4b4', desc: '岩場で採れる良質な鉱石。' },
  wing: { name: '蝙蝠の翼膜', type: 'mat', tier: 2, price: 14, icon: 'wingm', color: '#8a6aa8', desc: '薄く丈夫な膜。' },
  core: { name: '岩の核', type: 'mat', tier: 2, price: 22, icon: 'gem', color: '#ffb347', desc: 'ゴーレムの動力源。' },
  // floor 2 (v0.15): what the beasts of the pastures leave
  bull_hide: { name: '荒牛の革', type: 'mat', tier: 2, price: 17, icon: 'fur', color: '#a0644a', desc: '荒ぶる牛の厚い革。鎧の裏打ちによい。' },
  bull_horn: { name: '荒牛の角', type: 'mat', tier: 2, price: 20, icon: 'fang', color: '#e6d2a4', desc: '太く反った角。削れば武器の柄にも刃にもなる。' },
  goat_milk: { name: '山羊の濃乳', type: 'mat', tier: 2, price: 13, icon: 'flask', color: '#fbf6ea', desc: 'ミルク・ゴートの濃い乳。革をなめすのに使う。' },
  beetle_shell: { name: '丸甲虫の甲殻', type: 'mat', tier: 2, price: 18, icon: 'gem', color: '#5aa07a', desc: '軽くて硬い、つやのある甲殻。' },
  mole_claw: { name: '掘り爪', type: 'mat', tier: 2, price: 18, icon: 'fang', color: '#c4ccd8', desc: 'クロー・モールの爪。石をも削る。' },
  down: { name: '水鴨の羽毛', type: 'mat', tier: 2, price: 14, icon: 'feather', color: '#d8c4a4', desc: '水をはじく、ふかふかの羽毛。' },
  gold_hay: { name: '黄金の干し草', type: 'mat', tier: 2, price: 16, icon: 'fur', color: '#e4be5a', desc: '固く編まれた干し草。ほのかに魔力を帯びる。' },
  bone: { name: '古びた骨片', type: 'mat', tier: 3, price: 24, icon: 'bone', color: '#e9e2cc', desc: '長い年月に洗われた、軽くて硬い骨。' },
  ecto: { name: '霊光の欠片', type: 'mat', tier: 3, price: 30, icon: 'gem', color: '#9fe0ff', desc: '淡く光る不思議な結晶。' },
  steel: { name: '黒鋼片', type: 'mat', tier: 3, price: 36, icon: 'ore', color: '#5a5470', desc: '黒くにぶく光る、鍛え抜かれた鋼の欠片。' },
  // floor 3 (v0.18): what the folk of the tree king's forest leave
  moss_antler: { name: '苔むした枝角', type: 'mat', tier: 3, price: 25, icon: 'bone', color: '#a3b56a', desc: 'モス・ディアの角。苔がしっとりと息づいている。' },
  bark_shell: { name: '樹皮の殻', type: 'mat', tier: 3, price: 26, icon: 'fur', color: '#8a6546', desc: '樹皮そっくりの硬い殻。鎧の裏打ちによい。' },
  treant_twig: { name: '樹精の小枝', type: 'mat', tier: 3, price: 28, icon: 'fang', color: '#a8794c', desc: '折ってもまだ動く枝。柄や弓の材になる。' },
  hard_nut: { name: '鉄割りの木の実', type: 'mat', tier: 3, price: 22, icon: 'gem', color: '#b5793e', desc: '槌でも割れないほど硬い木の実。磨くと飾りになる。' },
  viper_fang: { name: 'とげ蛇の牙', type: 'mat', tier: 3, price: 27, icon: 'fang', color: '#d8e0a8', desc: '細く反った牙。刃先に鋭さを足す。' },
  sprout_seed: { name: '芽吹きの種', type: 'mat', tier: 3, price: 30, icon: 'jelly', color: '#a8d85a', desc: 'シード・ピクシーがまく種。手の中でほのかに温かい。' },
  amber_sap: { name: '琥珀の樹液', type: 'mat', tier: 3, price: 29, icon: 'jelly', color: '#f0a838', desc: '透きとおった樹液のかたまり。固まると革より丈夫になる。' },
  heart_wood: { name: '黄金の心材', type: 'mat', tier: 3, price: 48, icon: 'ore', color: '#ffc83a', desc: 'ハート・トレントの胸の木目。金色の年輪が渦を巻く。' },
  star: { name: '星鉄', type: 'mat', tier: 4, price: 60, icon: 'ore', color: '#cfe3ff', desc: '空の高みで採れる金属。' },
  scale: { name: '竜鱗', type: 'mat', tier: 5, price: 110, icon: 'gem', color: '#7fe0c0', desc: '伝説の竜の鱗。' },
  aether: { name: '天銀', type: 'mat', tier: 6, price: 200, icon: 'gem', color: '#ffe9a6', desc: '神域の輝きを宿す銀。' },
  // floor 50 (v4.2): the snowfield's own materials, used to upgrade the named gear of its two dragons
  mist_fur: { name: '白霧熊の毛皮', type: 'mat', tier: 7, price: 120, icon: 'fur', color: '#eef2f6', desc: '白霧ベアの分厚い毛皮。霧のように軽い。' },
  frost_plume: { name: '凍て梟の風切羽', type: 'mat', tier: 7, price: 110, icon: 'wingm', color: '#cfe4f2', desc: '凍オウルの羽。触れると指先が凍える。' },
  frost_scale: { name: '霜トカゲの鱗', type: 'mat', tier: 7, price: 130, icon: 'gem', color: '#8fc8e8', desc: '霜リザードの鱗。氷のように硬い。' },
  silver_core: { name: '銀晶核', type: 'mat', tier: 7, price: 170, icon: 'gem', color: '#e6edf6', desc: '銀エレメンタルの核。淡い銀の光を宿す。' },
  snow_jelly: { name: '雪解けゼリー', type: 'mat', tier: 7, price: 90, icon: 'jelly', color: '#f4f8ff', desc: '雪スライムの体の一部。ひんやり冷たい。' },
  gem: { name: '輝石', type: 'mat', tier: 0, rare: true, price: 150, icon: 'gem', color: '#ff7ad0', desc: '強化値+5以上に必要な希少な石。強敵が落とす。' },
  memory: { name: '記憶の欠片', type: 'key', price: 0, icon: 'gem', color: '#d9b24c', desc: '塔の守護者が遺した光。誰かの記憶が宿っている。' },
};
// v0.5.1: the item belt holds recovery and buff items (switched in battle with the next / prev keys, used with the use key)
export const BELT_TYPES = ['potion', 'buff'];
export const BELT_MAX = 8;
export const MAT_BY_TIER = { 1: ['jelly', 'fur', 'fang', 'stinger'], 2: ['iron', 'wing', 'core', 'bull_hide', 'bull_horn', 'goat_milk', 'beetle_shell', 'mole_claw', 'down', 'gold_hay'], 3: ['bone', 'ecto', 'steel', 'moss_antler', 'bark_shell', 'treant_twig', 'hard_nut', 'viper_fang', 'sprout_seed', 'amber_sap'], 4: ['star'], 5: ['scale'], 6: ['aether'], 7: ['mist_fur', 'frost_plume', 'frost_scale', 'silver_core', 'snow_jelly'] };
export const F50_MATS = MAT_BY_TIER[7];
export function tierOfFloor(f) { return f <= 1 ? 1 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 30 ? 4 : f <= 65 ? 5 : 6; }

// combo: the 4 slashes of a tapped combo (v0.5.2: slashes only; the thrust is the held attack). cmul: each step's damage
// multiplier, the same as before v0.5.2 (the clips changed, the weapon's damage per step did not)
export const WEAPON_TYPES = {
  sword: { label: '片手直剣', speed: 1.0, range: 2.7, mul: 1.0, arc: 75, shield: true, combo: ['slash1', 'slash2', 'slash1', 'slash4'], cmul: [1.0, 1.1, 1.3, 1.8] },
  dagger: { label: '短剣', speed: 1.4, range: 2.2, mul: 0.7, arc: 70, crit: 0.1, shield: true, combo: ['slash2', 'slash1', 'slash2', 'slash4'], cmul: [1.1, 1.0, 1.1, 1.3] },
  great: { label: '両手剣', speed: 0.78, range: 3.3, mul: 1.45, arc: 100, poise: 1.5, combo: ['slash1', 'slash2', 'slash4', 'slash4'], cmul: [1.0, 1.1, 1.8, 1.8] },
  katana: { label: '刀剣', speed: 1.12, range: 2.9, mul: 0.95, arc: 85, critDmg: 0.3, combo: ['slash2', 'slash1', 'slash2', 'slash4'], cmul: [1.1, 1.0, 1.1, 1.3] },
  rapier: { label: '細剣', speed: 1.25, range: 3.0, mul: 0.82, arc: 45, crit: 0.06, shield: true, thrust: 1.2, combo: ['slash2', 'slash1', 'slash2', 'slash4'], cmul: [1.3, 1.0, 1.3, 1.3] },
  mace: { label: '片手棍', speed: 0.92, range: 2.5, mul: 1.15, arc: 80, poise: 2, shield: true, combo: ['slash1', 'slash2', 'slash4', 'slash4'], cmul: [1.0, 1.1, 1.8, 1.8] },
  spear: { label: '槍', speed: 0.95, range: 3.7, mul: 1.05, arc: 40, thrust: 1.2, combo: ['slash2', 'slash1', 'slash2', 'slash4'], cmul: [1.3, 1.3, 1.1, 1.8] },
};
export const WTYPE_IDS = Object.keys(WEAPON_TYPES);
// 二刀流 (v0.6, unique skill): a one-handed sword in each hand. Not an item type: the player's weapon type while holding
// two swords. Its combo alternates the hands (right, left, both crossing, both overhead); no shield.
export const DUAL_TYPE = { label: '二刀流', speed: 1.1, range: 2.7, mul: 0.9, arc: 95, dual: true, combo: ['dual1', 'dual2', 'dual3', 'dual4'], cmul: [1.0, 1.0, 0.75, 0.95] }; // steps 3-4 strike with both blades (two hits each)
export const OFF_ATK = 0.5; // the left-hand sword adds half its attack (and half its effects)
// 神聖剣 (v0.6.1, unique skill): a sword and a shield made as one. One item in the weapon slot (its shield comes with it;
// the shield slot is not used). It never breaks: its durability comes back from the life it draws out of the foes it
// strikes. Its strength follows the highest floor reached. Swings: the one-handed sword's with a shield.
export const HOLY_TYPE = { label: '神聖剣', speed: 0.95, range: 2.7, mul: 1.05, arc: 80, poise: 1.4, shield: true, holy: true, combo: ['slash1', 'slash2', 'slash1', 'slash4'], cmul: [1.0, 1.1, 1.3, 1.8] };
export const HOLY_IV = 80, HOLY_DRAIN = 0.04; // its make; durability regained per point of damage dealt
export const HOLY_TINT = { metal: '#f6f1e2', glow: '#ffe9a0', hilt: '#e0b040', grip: '#f4ecd8', gem: '#ffe680', guard: 'wing' };
export const HOLY_SHIELD = { uid: 'holy_shield', slot: 'shield', look: 'holy', color: '#f2efe6', grade: 4 }; // (its look only)
export const weaponTypeDef = (wt) => WEAPON_TYPES[wt] || (wt === 'dual' ? DUAL_TYPE : wt === 'holy' ? HOLY_TYPE : WEAPON_TYPES.sword);
export const weaponTypeLabel = (wt) => weaponTypeDef(wt).label;
// v0.10: what is worn = the exchangeable parts of the avatar: hat, upper body, lower body, hands, feet (before: head, body, arms, hands, legs)
export const SLOTS = ['weapon', 'shield', 'head', 'body', 'lower', 'hands', 'feet'];
export const WEAR_SLOTS = ['head', 'body', 'lower', 'hands', 'feet'];
export const SLOT_LABEL = { weapon: '武器', shield: '盾', head: '頭', body: '上半身', lower: '下半身', hands: '手', feet: '足' };
const SLOT_W = { head: 0.16, body: 0.36, lower: 0.18, hands: 0.1, feet: 0.12, shield: 0.12 };
// v4: weight (compared with the player's strength), durability (0 = the item breaks and is lost) and upgrade parameters
export const WEAPON_WEIGHT = { dagger: 20, rapier: 30, sword: 50, katana: 60, mace: 80, spear: 90, great: 130 }; // v4.1: x10 (strength 5 -> 50)
export const ARMOR_WEIGHT = { head: 20, body: 50, lower: 30, hands: 10, feet: 20, shield: 40 };
export const UP_IDS = ['sharp', 'speed', 'acc', 'heavy', 'sturdy'];
export const ARMOR_UP_IDS = ['speed', 'heavy', 'sturdy']; // v5: armour has its own three
export const upIdsOf = (it) => (it && it.slot === 'weapon' ? UP_IDS : ARMOR_UP_IDS);
// v5: one upgrade gives 1..10 points, each to a random parameter. Effect of one point:
export const UP_PT = { sharp: 0.02, speedW: 0.006, speedA: 0.003, accCrit: 0.004, accMul: 0.01, heavyInt: 0.012, heavyBrk: 0.01, sturdy: 0.03,
  armDmg: 0.003, armMove: 0.002, armDodge: 0.0025, armSta: 0.004 };
export const ARM_CAP = { dmg: 0.35, move: 0.25, dodge: 0.3, sta: 0.5 }; // armour weight: the limits of its pros and cons (all pieces together)
const f1 = (v) => (Math.round(v * 10) / 10).toString();
export const UP_DEFS = {
  sharp: { label: '鋭さ', desc: '通常攻撃・ソードスキルのダメージ上昇', fmt: (n) => `攻撃力 +${f1(n * UP_PT.sharp * 100)}%` },
  speed: { label: '速さ', desc: '通常攻撃・ソードスキルの発動速度上昇', fmt: (n, w) => `速度 +${f1(n * (w ? UP_PT.speedW : UP_PT.speedA) * 100)}%` },
  acc: { label: '正確さ', desc: 'クリティカル率・倍率の上昇', fmt: (n) => `クリ率 +${f1(n * UP_PT.accCrit * 100)}% / 倍率 +${(n * UP_PT.accMul).toFixed(2)}` },
  heavy: { label: '重さ', desc: '相手の攻撃を弾く・防御を砕く確率の上昇', descA: '受けるダメージが減る。ただし移動速度と回避性能が下がり、スタミナの消費が増える',
    fmt: (n, w) => (w ? `弾く +${f1(n * UP_PT.heavyInt * 100)}% / 砕く +${f1(n * UP_PT.heavyBrk * 100)}%` : `被ダメージ -${f1(n * UP_PT.armDmg * 100)}% / 移動 -${f1(n * UP_PT.armMove * 100)}% / 回避 -${f1(n * UP_PT.armDodge * 100)}% / スタミナ消費 +${f1(n * UP_PT.armSta * 100)}%`) },
  sturdy: { label: '丈夫さ', desc: '耐久力の上昇', descA: '防具の耐久力の上昇', fmt: (n) => `耐久力 +${f1(n * UP_PT.sturdy * 100)}%` },
};
export const upDesc = (k, w) => (!w && UP_DEFS[k].descA) || UP_DEFS[k].desc;
export function upOf(it) { return it.up || {}; }
export function gearWeight(it) { const b = it.weight != null ? it.weight : it.slot === 'weapon' ? WEAPON_WEIGHT[it.wtype] || 50 : ARMOR_WEIGHT[it.slot] || 20; const p = it.prof; return p && p.wt ? Math.max(1, Math.round(b * (1 - p.wt))) : b; }
export function maxDurOf(it) { const p = it.prof; return Math.round((it.durBase || 200) * (1 + (p && p.dur ? p.dur : 0)) * (1 + (upOf(it).sturdy || 0) * UP_PT.sturdy)); }
function baseDur(slot, gf) { return Math.round((slot === 'weapon' ? 900 : 500) + gf * (slot === 'weapon' ? 80 : 40)); }
function weightOf(slot, wtype, gf, iv = 50) { const b = slot === 'weapon' ? WEAPON_WEIGHT[wtype] || 50 : ARMOR_WEIGHT[slot] || 20; return Math.max(1, Math.round(b * (1 + 0.04 * (gf - 1)) * ivWeight(iv))); }
// older items (before v4) get weight, durability and their +N as upgrade parameters
export function initGearV4(g) {
  if (!g) return g;
  const gf = gearFloor(g.floor || 1);
  // v4.0.1: durability was raised -> items from v4.0.0 keep their wear ratio on the new maximum
  if (g.durBase) { const nb = baseDur(g.slot, gf) + (g.rarity || 0) * 60; if (g.iv != null) return g; if (g.durBase < nb) { const r = (g.dur ?? maxDurOf(g)) / maxDurOf(g); g.durBase = nb; g.dur = Math.max(1, Math.round(maxDurOf(g) * r)); } return g; }
  if (g.weight == null) g.weight = Math.max(1, Math.round((g.slot === 'weapon' ? WEAPON_WEIGHT[g.wtype] || 50 : ARMOR_WEIGHT[g.slot] || 20) * (1 + 0.04 * (gf - 1)) * (1 - (g.rarity || 0) * 0.03)));
  g.durBase = baseDur(g.slot, gf) + (g.rarity || 0) * 60;
  if (!g.up) { g.up = {}; if (g.plus) g.up[g.slot === 'weapon' ? 'sharp' : 'sturdy'] = g.plus; }
  g.dur = maxDurOf(g);
  return g;
}
// effects (v5): a weapon gains them with proficiency (one at a time, at random, up to 8); each grows a random amount
// every proficiency level. a / b: its value when it appears and about where it ends after ~95 levels (x up to 1.5 on high floors)
export const AFFIXES = [
  { id: 'atkP', label: '攻撃力', fmt: (v) => `+${Math.round(v * 100)}%`, a: 0.03, b: 0.25 },
  { id: 'aspd', label: '攻撃速度', fmt: (v) => `+${Math.round(v * 100)}%`, a: 0.02, b: 0.15 },
  { id: 'mspd', label: '移動速度', fmt: (v) => `+${Math.round(v * 100)}%`, a: 0.02, b: 0.12 },
  { id: 'hpP', label: '最大HP', fmt: (v) => `+${Math.round(v * 100)}%`, a: 0.04, b: 0.25 },
  { id: 'crit', label: 'クリティカル率', fmt: (v) => `+${Math.round(v * 100)}%`, a: 0.02, b: 0.12 },
  { id: 'critDmg', label: 'クリティカル威力', fmt: (v) => `+${Math.round(v * 100)}%`, a: 0.08, b: 0.5 },
  { id: 'leech', label: 'HP吸収', fmt: (v) => `${(v * 100).toFixed(1)}%`, a: 0.005, b: 0.03 },
  { id: 'cdr', label: 'スキル再使用短縮', fmt: (v) => `-${Math.round(v * 100)}%`, a: 0.02, b: 0.15 },
];
export const MAX_EFFECTS = 8;

// ---- weapon proficiency (v5): Lv1..100 per weapon, raised only in battle (hits and kills with it)
export const PROF_MAX = 100;
export const PROF_EFFECT_LV = [5, 15, 25, 40, 55, 70, 85, 100]; // a new effect at these levels (while it has fewer than 8)
export const PROF_XP = { hit: 1, kill: 3, elite: 10, boss: 40 };
export const profNext = (lv) => Math.round(10 + 2.5 * lv + 0.07 * lv * lv); // points from lv to lv+1 (Lv1->100: ~36,000)
export const profStage = (it) => { const lv = (it && it.prof && it.prof.lv) || 1; return lv >= 80 ? 4 : lv >= 60 ? 3 : lv >= 40 ? 2 : lv >= 20 ? 1 : 0; };
const effScale = (floor) => 1 + Math.min(1, (floor || 1) / 40) * 0.5;
export function newProf() { return { lv: 1, xp: 0, atk: 0, wt: 0, dur: 0 }; }
function addEffect(it, rnd) {
  if ((it.affixes || []).length >= MAX_EFFECTS) return null;
  const pool = AFFIXES.filter((a) => !it.affixes.some((x) => x.id === a.id)); if (!pool.length) return null;
  const a = pool[Math.floor(rnd() * pool.length) % pool.length];
  const e = { id: a.id, v: Math.round(a.a * effScale(it.floor) * (0.85 + rnd() * 0.3) * 10000) / 10000 }; it.affixes.push(e); return e;
}
// one proficiency level: attack +0.4..1.0%, weight -0.1..0.5%, durability +0.5..1.5% (of the base), every effect grows a
// random step, and on the milestone levels a new effect (random) appears. Returns what changed (for the message).
export function profLevelUp(it, rnd = Math.random) {
  const P = it.prof = it.prof || newProf(); if (P.lv >= PROF_MAX) return null;
  const mx0 = maxDurOf(it);
  P.lv++; P.atk = +(P.atk + 0.004 + rnd() * 0.006).toFixed(4); P.wt = Math.min(0.5, +(P.wt + 0.001 + rnd() * 0.004).toFixed(4)); P.dur = +(P.dur + 0.005 + rnd() * 0.01).toFixed(4);
  if (it.dur != null) it.dur = Math.min(maxDurOf(it), it.dur + (maxDurOf(it) - mx0)); // the extra durability comes with the level
  const k = effScale(it.floor);
  for (const e of it.affixes) { const a = AFFIXES.find((x) => x.id === e.id); if (a) e.v = Math.round((e.v + (a.b - a.a) / 95 * k * (0.3 + rnd() * 1.4)) * 10000) / 10000; }
  const gained = PROF_EFFECT_LV.includes(P.lv) ? addEffect(it, rnd) : null;
  return { lv: P.lv, gained };
}
// battle points; returns the level-ups (empty if none)
export function addProf(it, n, rnd = Math.random) {
  if (!it || it.slot !== 'weapon') return [];
  const P = it.prof = it.prof || newProf(); const ups = [];
  if (P.lv >= PROF_MAX) { P.xp = 0; return ups; }
  P.xp += n;
  while (P.lv < PROF_MAX && P.xp >= profNext(P.lv)) { P.xp -= profNext(P.lv); const r = profLevelUp(it, rnd); if (r) ups.push(r); }
  if (P.lv >= PROF_MAX) P.xp = 0;
  return ups;
}
const NAME_PREFIX = { 1: ['牙鳴りの', '若草の', '草原の'], 2: ['荒角の', '牧野の', '石垣の'], 3: ['樹王の', '苔むした', '木漏れ日の'], 4: ['天空の', '星屑の', '蒼穹の'], 5: ['竜鱗の', '覇者の', '紅蓮の'], 6: ['神域の', '天頂の', '終焉の'] };
const NAME_BASE = {
  sword: ['ブレード', 'ソード', 'エッジ'], dagger: ['ダガー', 'スティレット', 'ファング'], great: ['クレイモア', 'グレートソード', 'バスター'], katana: ['太刀', '打刀', '月影'], rapier: ['レイピア', 'エストック', 'フルーレ'], mace: ['メイス', 'モーニングスター', 'ウォーハンマー'], spear: ['スピア', 'ランス', 'パイク'],
  head: ['サークレット', '兜'], body: ['外套', '軽鎧', '胸当て'], lower: ['ズボン', '革脚衣', '腿当て'], hands: ['手袋', '籠手', 'グローブ'], feet: ['脚絆', 'グリーヴ', 'ブーツ'], shield: ['バックラー', 'カイトシールド', 'タワーシールド'],
};
// armour kinds (v0.5.2): cloth / leather / metal, by the piece's name (外套 = cloth, 軽鎧 = leather, 胸当て = metal ...);
// the kind sets how it looks on the body (cloth: jacket, trousers, shoes; leather: jerkin, breeches, boots; metal: plate, cuisses, greaves)
export const ARMOR_KIND = { head: ['metal', 'metal'], body: ['cloth', 'leather', 'metal'], lower: ['cloth', 'leather', 'metal'], hands: ['cloth', 'metal', 'leather'], feet: ['cloth', 'metal', 'leather'], shield: ['leather', 'metal', 'metal'] };
export const KIND_LABEL = { cloth: '布', leather: '革', metal: '金属' };
export function armorKind(it) {
  if (!it || it.slot === 'weapon') return null; if (it.kind) return it.kind;
  if (it.name === '旅人の外套' || it.name === '旅人のズボン') return 'cloth'; if (it.name === '革のブーツ') return 'leather';
  const bases = NAME_BASE[it.slot] || []; const i = bases.findIndex((b) => it.name && it.name.endsWith(b));
  if (i >= 0) return ARMOR_KIND[it.slot][i];
  return 'metal';
}
let uidSeq = Date.now() % 100000;
export function newUid() { return 'g' + (uidSeq++).toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
// iv: 1..100 (hidden), or null to roll one. Weapons: attack, weight, durability (effects come with proficiency);
// armour: defence, HP, weight, durability (shields also guard). The name and look are picked at random.
export function genEquipment(floor, slot, iv, rng = new RNG(Math.random() * 1e9), wtype) {
  const tier = tierOfFloor(floor);
  if (!(iv >= IV_MIN)) iv = rollIV(rng); iv = Math.max(IV_MIN, Math.min(IV_MAX, Math.round(iv)));
  const pre = rng.pick(NAME_PREFIX[tier]);
  const gf = gearFloor(floor), scale = 1 + (gf - 1) * 0.55, sq = scale * scale; // strength follows the floor's level, faster later on
  const m = ivMul(iv);
  const item = { uid: newUid(), slot, iv, floor, tier, plus: 0, affixes: [] };
  if (slot === 'weapon') {
    const wt = wtype || rng.pick(WTYPE_IDS);
    item.wtype = wt; item.name = pre + rng.pick(NAME_BASE[wt]);
    item.atk = Math.round((8 + 7 * scale + 0.9 * sq) * m * WEAPON_TYPES[wt].mul);
    item.prof = newProf();
  } else {
    const k = SLOT_W[slot] || 0.15; const i = rng.int(0, NAME_BASE[slot].length - 1);
    item.name = pre + NAME_BASE[slot][i]; item.kind = (ARMOR_KIND[slot] || [])[i] || 'metal';
    item.def = Math.max(1, Math.round((4 + 4.2 * scale + 0.5 * sq) * m * 1.15 * k * 2.4)); item.hp = Math.round((20 + 22 * scale + 9 * sq) * m * 1.15 * k * 2.2);
    if (slot === 'head') item.look = ['circlet', 'helm'][i];
    if (slot === 'shield') { item.look = ['round', 'kite', 'tower'][i]; item.guard = Math.round((0.05 + iv * 0.001) * 100) / 100; }
  }
  item.weight = weightOf(slot, item.wtype, gf, iv); item.up = {}; item.durBase = Math.round(baseDur(slot, gf) * ivDur(iv)); item.dur = maxDurOf(item);
  item.value = Math.round((40 + gf * 30) * m * (slot === 'weapon' ? 1.2 : 0.7));
  return item;
}
// named gear (v4.2): the two dragons of floor 50 drop one of their 13 pieces (7 weapons + 6 armour) at random; v0.11: so do the
// three great beasts of floor 1 (v0.15: and of floor 2). tier: whose materials upgrade it; kinds / looks / cols: what
// the pieces are made of, how they look on the body and their colours (left out: metal, and the set's colour)
export const NAMED = {
  // ガルヴォルグ・ザ・ファング: the flowering meadow
  galvorg: { grade: 2, iv: 60, mul: 1.1, effects: 1, tier: 1, color: '#6fa653', tint: { metal: '#e4f2da', glow: '#b6f08a', hilt: '#5f8a42', gem: '#ffdf6a' },
    kinds: { body: 'cloth', lower: 'cloth', hands: 'leather', feet: 'leather' }, looks: { head: 'flower', shield: 'sunflower', lower: 'kilt' }, cols: { body: '#5f9a4e', lower: '#7fb262', hands: '#8a6a3e', feet: '#7a5f3c', head: '#e8c24a', shield: '#f2b92e' },
    names: { sword: 'プラテンシス', dagger: 'グラミナ', rapier: 'ウィンドステッチ', great: 'メドウスプリッター', mace: 'ヴィーゼンシュラーク', spear: 'グリーンホーン', katana: '青嵐薙',
      head: 'コロラフローラ', body: 'プレインズコート', lower: 'メドウキルト', hands: 'シードグリップ', feet: 'プレリアール', shield: 'サンフラワード' } },
  // ザ・グリーン・ボア: bronze, wine and reed pipes
  satyros: { grade: 1, iv: 40, mul: 1.05, effects: 1, tier: 1, color: '#b07a3e', tint: { metal: '#f0dcb4', glow: '#ffc27a', hilt: '#94602e', gem: '#b8385e' },
    kinds: { feet: 'leather' }, looks: { head: 'satyr', shield: 'kite', feet: 'sandal' }, cols: { feet: '#8a5a34', shield: '#7a3048' }, rim: '#c99a58',
    names: { sword: 'マルシュアス', dagger: 'シレノス', rapier: 'シュリンクス', great: 'アウロス', mace: 'テュルソス', spear: 'ナルテックス', katana: '水神切兼光',
      head: 'サテュロスヘルム', body: 'サテュロスキュイラス', lower: 'サテュロスクウィス', hands: 'サテュロスフィスト', feet: 'サテュロスサンダル', shield: 'サテュロスガード' } },
  // ウルフ・オブ・メドウ: the world tree, its harts and the squirrel that runs on it
  ratatosk: { grade: 1, iv: 40, mul: 1.05, effects: 1, tier: 1, color: '#b0643a', tint: { metal: '#dfeae6', glow: '#96e6c8', hilt: '#7d5232', gem: '#6fd8a4' },
    kinds: { body: 'cloth', lower: 'cloth', hands: 'leather' }, looks: { head: 'acorn', shield: 'tower' }, cols: { body: '#a85a34', lower: '#6f7d52', hands: '#7a4a2e', feet: '#8fa58a', head: '#d9a24a', shield: '#4f7a58' }, rim: '#c9b27a',
    names: { sword: 'ヴェズルフェルニル', dagger: 'ドゥネイル', rapier: 'ドヴァリン', great: 'ドゥラスロール', mace: 'レーラズ', spear: 'エイクスュルニル', katana: '若狭正宗',
      head: 'ラタトスクサークレット', body: 'ラタトスクローブ', lower: 'ラタトスクホーゼン', hands: 'ラタトスクグリップ', feet: 'ラタトスクソルレット', shield: 'ラタトスクランパート' } },
  // floor 2 (v0.15). タウルガン・ザ・ホーン: young wood, bark and leaves
  taurgan: { grade: 2, iv: 60, mul: 1.1, effects: 1, tier: 2, color: '#96703f', tint: { metal: '#ece2c2', glow: '#a6e27a', hilt: '#7b5732', grip: '#5c7a3a', gem: '#92d86a' },
    kinds: { body: 'leather', lower: 'cloth', hands: 'leather', feet: 'leather' }, looks: { head: 'twig', shield: 'oak', body: 'bark', lower: 'kilt' }, cols: { body: '#8c6238', lower: '#93ab62', hands: '#6f8f48', feet: '#6b5030', head: '#9a7444', shield: '#a87845' }, rim: '#8a6a3a',
    names: { sword: 'サプリングソード', dagger: 'バークピーラー', rapier: 'スルクルス', great: 'シルヴァティクス', mace: 'ノットウッド', spear: 'ラミフェル', katana: '若枝祓',
      head: 'トゥイッグクレスト', body: 'コルテクス', lower: 'サリクス', hands: 'フォリウム', feet: 'アンダーグロース', shield: 'アイヒェンシルト' } },
  // ザ・レイジング・ブル: the garb of the night demons, dark wine and old gold
  pishacha: { grade: 1, iv: 40, mul: 1.05, effects: 1, tier: 2, color: '#7c3048', tint: { metal: '#e6d2cc', glow: '#ff8a6a', hilt: '#6a2a3c', grip: '#33222e', gem: '#ff6a4a' },
    kinds: { body: 'leather', lower: 'cloth', hands: 'leather', feet: 'leather' }, looks: { head: 'diadem', shield: 'round', body: 'corset', lower: 'kilt' }, cols: { body: '#74283e', lower: '#4a3350', hands: '#5a2a3c', feet: '#43293a', head: '#c99a48', shield: '#6a2a40' }, rim: '#c79a4c',
    names: { sword: 'パイシャーチー', dagger: 'プレータ', rapier: 'カピシャ', great: 'クローダヴァシャ', mace: 'シュマシャーナ', spear: 'ブータ', katana: '新身藤四郎',
      head: 'ピシャーチャディアデム', body: 'ピシャーチャコルセット', lower: 'ピシャーチャキルト', hands: 'ピシャーチャグローブ', feet: 'ピシャーチャブーツ', shield: 'ピシャーチャシールド' } },
  // ホーン・ザ・クラッシャー: the general under the yellow sky: lamellar armour, a yellow war skirt, a rattan shield
  zhangjue: { grade: 1, iv: 40, mul: 1.05, effects: 1, tier: 2, color: '#d2a53a', tint: { metal: '#f2e6c0', glow: '#ffe07a', hilt: '#9a6f2a', grip: '#6a2f2a', gem: '#ffcf4a' },
    kinds: { lower: 'cloth' }, looks: { head: 'guan', shield: 'rattan', body: 'lamellar', lower: 'kilt' }, cols: { body: '#c89a3e', lower: '#dcb23c', hands: '#8d8a86', feet: '#7d7a78', head: '#e0b648', shield: '#c99e5a' }, rim: '#8a5a30',
    names: { sword: '太平道', dagger: '張梁', rapier: '黄天', great: '蒼天已死', mace: '九節杖', spear: '張宝', katana: '前田藤四郎',
      head: '張角の束髪冠', body: '張角の筒袖鎧', lower: '張角の戦裙', hands: '張角の鉄爪', feet: '張角の鉄靴', shield: '張角の藤牌' } },
  // floor 3 (v0.18). 〈〈樹王〉〉トレント・ザ・ガーディアン: rolling hills, wool, heather and stones piled up by wanderers
  pastoralis: { grade: 2, iv: 60, mul: 1.1, effects: 1, tier: 3, color: '#8a9a6a', tint: { metal: '#e6ead8', glow: '#c6f07a', hilt: '#7d7a62', grip: '#7a5f8a', gem: '#c9a8e8' },
    kinds: { body: 'cloth', lower: 'leather', feet: 'leather' }, looks: { head: 'pastoral', shield: 'cairn', body: 'tabard' }, cols: { body: '#8fb95a', lower: '#8a7650', hands: '#a9aaa2', feet: '#7d5f42', head: '#c9b37a', shield: '#a9aaa2' }, rim: '#b8944e',
    names: { sword: 'コリヌス', dagger: 'シレクス', rapier: 'ラークソング', great: 'ハイランダー', mace: 'ヒューゲルファウスト', spear: 'スロープランス', katana: '野分走',
      head: 'パストラリス', body: 'ダウンズタバード', lower: 'ダウンズブリーチズ', hands: 'ボルダーグラスプ', feet: 'ヴァンデラー', shield: 'ケルンシールド' } },
  // ハンター・イン・フォレスト: the dress of a great thief: red, black and gold
  goemon: { grade: 1, iv: 40, mul: 1.05, effects: 1, tier: 3, color: '#b03a34', tint: { metal: '#efe6d6', glow: '#ffb45a', hilt: '#a83a30', grip: '#2e2634', gem: '#ffcf5a', guard: '#e0b048' },
    kinds: { body: 'cloth', hands: 'leather' }, looks: { head: 'maedate', shield: 'bamboo', body: 'jinbaori', lower: 'haidate' }, cols: { body: '#b0322e', lower: '#c9a04a', hands: '#7a3a30', feet: '#b8883e', head: '#c9a04a', shield: '#a9b85a' }, rim: '#c9a860',
    names: { sword: '南禅寺', dagger: '千鳥香炉', rapier: '山門五三桐', great: '釜煎', mace: '葛籠', spear: '伏見城', katana: '五月雨江',
      head: '石川五右衛門の前立兜', body: '石川五右衛門の陣羽織', lower: '石川五右衛門の佩楯', hands: '石川五右衛門の弓懸', feet: '石川五右衛門の脛当', shield: '石川五右衛門の竹束' } },
  // ジ・エルダー・トレント: the shore of the old tale: white, the blues of the sea, a little coral
  wani: { grade: 1, iv: 40, mul: 1.05, effects: 1, tier: 3, color: '#4a9cc0', tint: { metal: '#e2f0f4', glow: '#8fe6f4', hilt: '#3f7fa6', grip: '#2b4a68', gem: '#ff9a7a' },
    kinds: { hands: 'cloth', feet: 'cloth' }, looks: { head: 'eboshi', shield: 'pavise', body: 'domaru', lower: 'kusazuri', feet: 'kyahan' }, cols: { body: '#5a9cba', lower: '#5a9cba', hands: '#7fc3d8', feet: '#dfeaec', head: '#2b3448', shield: '#3f7fa6' }, rim: '#d9e4e6',
    names: { sword: '気多之岬', dagger: '八上比売', rapier: '蒲黄', great: '淤岐島', mace: '袋負', spear: '八十神', katana: '波游ぎ兼光',
      head: '和邇の烏帽子', body: '和邇の胴丸', lower: '和邇の草摺', hands: '和邇の手覆', feet: '和邇の脚絆', shield: '和邇の持盾' } },
  valgrim: { grade: 4, iv: 70, mul: 1.15, effects: 2, color: '#d9b25a', tint: { metal: '#f2e2b0', glow: '#ffd36b', hilt: '#4e5a6e', gem: '#ffcf4a', guard: 'wing' },
    names: { sword: '始原竜鱗剣《プライモーディアル》', dagger: '眠れる古龍の爪《ドーマント・クロウ》', rapier: '星屑を貫く竜翼細剣《アストラル・ピアサー》', great: '大地を裂く古龍顎剣《アースシェイカー》', mace: '竜心核の戦棍《ドラゴンハート・メイス》', spear: '天を衝く古龍角槍《スカイピアサー》', katana: '星屑を断つ始原竜太刀《プライモーディアル・カタナ》',
      head: '太古竜の王冠《エンシェント・クラウン》', body: '始原竜鱗の鎧《プライモーディアル・メイル》', lower: '竜翼の腿甲《ドラゴンウィング・キュイス》', hands: '古龍爪の籠手《エンシェント・タロン》', feet: '大地を踏む竜脚甲《アースウォーカー》', shield: '不滅竜心盾《イモータル・ハート》' } },
  coaris: { grade: 3, iv: 50, mul: 1.08, effects: 1, color: '#8fd0f0', tint: { metal: '#dff4ff', glow: '#8fe8ff', hilt: '#5a8ab0', gem: '#7ff0ff', guard: 'wing' },
    names: { sword: '氷帝の騎士剣《コアリス・エッジ》', dagger: '氷帝のダガー《コアリス・ダガー》', rapier: '氷帝のレイピア《コアリス・レイピア》', great: '氷帝の大剣《コアリス・ブレード》', mace: '氷帝のメイス《コアリス・メイス》', spear: '氷帝のランス《コアリス・ランス》', katana: '氷帝の刀《コアリス・カタナ》',
      head: '氷帝の頭巾《コアリス・ヘルム》', body: '氷帝の胸当て《コアリス・アーマー》', lower: '氷帝の腿当て《コアリス・キュイス》', hands: '氷帝のグローブ《コアリス・ガントレット》', feet: '氷帝のグリーヴ《コアリス・グリーヴ》', shield: '氷帝のシールド《コアリス・シールド》' } },
};
// the 神聖剣 set at the given floor's strength (sword: a sword of that floor's make HOLY_IV; shield: a shield's defence, HP
// and guard). syncHoly raises an existing one to a new floor, keeping its proficiency, upgrades and wear ratio
export function holyStats(floor) {
  const sw = genEquipment(floor, 'weapon', HOLY_IV, new RNG(7), 'sword'), sh = genEquipment(floor, 'shield', HOLY_IV, new RNG(7));
  return { floor, tier: sw.tier, atk: Math.round(sw.atk * HOLY_TYPE.mul), def: sh.def, hp: sh.hp, guard: 0.12, weight: sw.weight + sh.weight, durBase: sw.durBase, value: sw.value + sh.value };
}
export const HOLY_NAME = '〈〈神聖剣〉〉セイクリッド・オース';
export function genHoly(floor) {
  const it = { uid: newUid(), slot: 'weapon', wtype: 'holy', name: HOLY_NAME, iv: HOLY_IV, plus: 0, affixes: [], up: {}, prof: newProf(), noBreak: true, bound: true, grade: 4, tint: { ...HOLY_TINT }, ...holyStats(floor) };
  it.dur = maxDurOf(it); return it;
}
export function syncHoly(it, floor) {
  if (!it || it.wtype !== 'holy' || (it.floor || 1) >= floor) return false;
  const r = (it.dur ?? maxDurOf(it)) / Math.max(1, maxDurOf(it)); Object.assign(it, holyStats(floor)); it.dur = Math.max(0, Math.round(maxDurOf(it) * r)); return true;
}
const NAMED_HEAD = { valgrim: 'circlet', coaris: 'helm' };
export const NAMED_KEYS = [...WTYPE_IDS, ...WEAR_SLOTS, 'shield']; // 13 pieces
// v0.12: gear is hard to come by. The first win over a guardian or an area boss is sure to give one piece; after that it is a
// rare find (again), and rarer still in the chests of the labyrinth tower (chest: weapons only). LUK raises both a little
export const DROP_RATE = { again: 0.02, chest: 0.01 };
// a boss's piece: any of the 13 kinds (7 weapons, 6 of armour) with the same chance. set: a named set's piece instead
export function genBossDrop(floor, set, iv, rng = new RNG(Math.random() * 1e9)) {
  if (set) return genNamed(set, null, rng, floor);
  const key = rng.pick(NAMED_KEYS), weapon = WTYPE_IDS.includes(key); return genEquipment(floor, weapon ? 'weapon' : key, iv, rng, weapon ? key : undefined);
}
export const namedKeys = (set) => (NAMED[set] ? NAMED_KEYS.filter((k) => NAMED[set].names[k]) : []); // the pieces a set really has
export function genNamed(set, key, rng = new RNG(Math.random() * 1e9), floor = 50) {
  const N = NAMED[set]; if (!N) return null;
  key = key || rng.pick(namedKeys(set)); if (!N.names[key]) return null;
  const weapon = WTYPE_IDS.includes(key);
  const it = genEquipment(floor, weapon ? 'weapon' : key, rollIV(rng, 0, N.iv), rng, weapon ? key : undefined); // a dragon's piece is never a poor one
  it.name = N.names[key]; it.named = set; it.tier = N.tier || 7; // (7: upgraded with the snowfield's materials)
  if (it.atk) it.atk = Math.round(it.atk * N.mul);
  if (it.def) it.def = Math.round(it.def * N.mul);
  if (it.hp) it.hp = Math.round(it.hp * N.mul);
  if (weapon) { const r = () => rng.next(); for (let i = 0; i < N.effects; i++) addEffect(it, r); it.tint = { ...N.tint }; } else it.color = (N.cols && N.cols[key]) || N.color; // its weapons start with effects of their own
  if (key === 'head') it.look = NAMED_HEAD[set];
  if (!weapon) it.kind = (N.kinds && N.kinds[key]) || 'metal';
  if (key === 'shield') it.look = set === 'valgrim' ? 'tower' : 'kite';
  if (N.looks && N.looks[key]) it.look = N.looks[key];
  if (key === 'shield' && N.rim) it.rim = N.rim;
  it.value = Math.round(it.value * 1.5);
  return it;
}
export function starterGear(wtype = 'sword') {
  const names = { sword: '旅立ちの片手剣', dagger: '旅立ちの短剣', great: '旅立ちの両手剣', katana: '旅立ちの刀', rapier: '旅立ちの細剣', mace: '旅立ちの片手棍', spear: '旅立ちの槍' };
  // light starter kit: weapon + coat + trousers + boots weigh at most 50 (the starting strength)
  const ww = Math.min(30, Math.max(10, Math.round((WEAPON_WEIGHT[wtype] || 50) * 0.35)));
  const d = (it) => { it.up = {}; it.dur = it.durBase; return it; };
  return [
    d({ uid: newUid(), slot: 'weapon', wtype, name: names[wtype] || names.sword, iv: 50, floor: 1, tier: 1, plus: 0, atk: Math.round(7 * WEAPON_TYPES[wtype].mul / (wtype === 'dagger' ? 0.85 : 1)), affixes: [], value: 20, weight: ww, durBase: baseDur('weapon', 1), prof: newProf() }),
    d({ uid: newUid(), slot: 'body', name: '旅人の外套', kind: 'cloth', iv: 50, floor: 1, tier: 1, plus: 0, def: 3, hp: 10, affixes: [], value: 15, weight: 10, durBase: baseDur('body', 1) }),
    starterTrousers(),
    d({ uid: newUid(), slot: 'feet', name: '革のブーツ', kind: 'leather', iv: 50, floor: 1, tier: 1, plus: 0, def: 1, hp: 2, affixes: [], value: 8, weight: 5, durBase: baseDur('feet', 1) }),
  ];
}
export function starterTrousers() { const it = { uid: newUid(), slot: 'lower', name: '旅人のズボン', kind: 'cloth', iv: 50, floor: 1, tier: 1, plus: 0, def: 1, hp: 2, affixes: [], value: 8, weight: 5, durBase: baseDur('lower', 1), up: {} }; it.dur = it.durBase; return it; }
// v0.10: older pieces: arm guards become lower-body gear of the same make (their numbers stay), leg gear becomes footwear
// v0.10.0.1: there are no more hats for the head (they had brims). One from an older save becomes a circlet of the same floor and
// numbers, the ice emperor's hood a helm; nothing happens to a piece that is no hat, so it can run on every load
export function convertHat(g) {
  if (!g || g.slot !== 'head' || !(g.look === 'cap' || g.kind === 'cloth' || /帽子$/.test(g.name || ''))) return;
  if (g.named) g.look = NAMED_HEAD[g.named] || 'helm'; else { g.name = (g.name || '').replace(/帽子$/, 'サークレット'); g.look = 'circlet'; }
  g.kind = 'metal';
}
export function convertSlot(g) {
  if (g.slot === 'arms') {
    const old = { 肩当て: ['革脚衣', 'leather'], 腕甲: ['腿当て', 'metal'], ガントレット: ['腿当て', 'metal'] }, k = Object.keys(old).find((n) => g.name && g.name.endsWith(n)); g.slot = 'lower';
    if (g.named && NAMED[g.named]) { g.name = NAMED[g.named].names.lower; g.kind = 'metal'; } else if (k) { g.name = g.name.slice(0, -k.length) + old[k][0]; g.kind = old[k][1]; } else g.kind = g.kind || 'metal';
  } else if (g.slot === 'legs') g.slot = 'feet';
  return g;
}
export function gearMain(item) {
  // weapons: proficiency and sharpness (+2% a point) raise attack; armour: every upgrade raises defence and HP (+10% each)
  const k = item.slot === 'weapon' ? (1 + ((item.prof && item.prof.atk) || 0)) * (1 + (upOf(item).sharp || 0) * UP_PT.sharp) : 1 + (item.plus || 0) * 0.1;
  return { atk: item.atk ? Math.round(item.atk * k) : 0, def: item.def ? Math.round(item.def * k) : 0, hp: item.hp ? Math.round(item.hp * k) : 0 };
}
// one upgrade (v5): +1, and 1..10 points go to random parameters (weapons: 5, armour: 3). Sturdiness also mends the item.
// one upgrade: 1-10 points, all of them into ONE parameter picked at random (v0.5.1; v5 spread them over several)
export function applyUpgrade(item, rnd = Math.random) {
  const ids = upIdsOf(item), n = 1 + Math.floor(rnd() * 10) % 10, id = ids[Math.floor(rnd() * ids.length) % ids.length];
  item.plus = (item.plus || 0) + 1; item.up = item.up || {}; item.up[id] = (item.up[id] || 0) + n;
  if (id === 'sturdy') { item.dur = maxDurOf(item); item.warned = 0; }
  return { n, id, gains: { [id]: n } };
}
export function repairCost(item) { const miss = Math.max(0, maxDurOf(item) - (item.dur ?? maxDurOf(item))); return Math.ceil(miss * (0.15 + gearFloor(item.floor || 1) * 0.04) * (0.9 + (item.iv || 50) * 0.004)); }
export function upgradeCost(item) {
  const n = item.plus + 1;
  const cr = Math.round((60 + gearFloor(item.floor || 1) * 45) * Math.pow(n, 1.45) * (0.9 + (item.iv || 50) * 0.004));
  const mats = MAT_BY_TIER[item.tier] || MAT_BY_TIER[1];
  const need = [{ id: mats[n % mats.length], n: 1 + Math.floor(n * 0.8) }];
  if (n >= 5) need.push({ id: 'gem', n: n >= 8 ? 2 : 1 });
  return { cr, mats: need };
}
export const MAX_PLUS = 10;
// items from before v5: the rarity becomes a hidden IV in its band (common 1-20 ... legend 81-100), each old upgrade level is
// worth 5 points now (the effect of a point is a fifth), armour's sharpness / accuracy go to sturdiness, weapons start at
// proficiency Lv1 keeping the effects they had, the 【伝説】 mark goes
export function initGearV5(g, rnd = Math.random) {
  if (!g || g.iv != null) return g;
  const r = g.rarity || 0; g.iv = r * 20 + 1 + Math.floor(rnd() * 20); g.grade = g.named ? undefined : Math.min(4, r);
  delete g.rarity; if (typeof g.name === 'string') g.name = g.name.replace(/^【伝説】/, '');
  const u = g.up || {}, nu = {};
  if (g.slot === 'weapon') for (const k of UP_IDS) { if (u[k]) nu[k] = u[k] * 5; }
  else { for (const k of ['speed', 'heavy', 'sturdy']) if (u[k]) nu[k] = u[k] * 5; const ex = (u.sharp || 0) + (u.acc || 0); if (ex) nu.sturdy = (nu.sturdy || 0) + ex * 5; }
  const r0 = g.dur != null ? Math.min(1, g.dur / Math.max(1, Math.round((g.durBase || 200) * (1 + (u.sturdy || 0) * 0.15)))) : 1; g.up = nu; // (the old maximum: +15% a level)
  if (g.dur != null) g.dur = Math.max(1, Math.round(maxDurOf(g) * r0));
  if (g.slot === 'weapon') { g.prof = g.prof || newProf(); g.affixes = (g.affixes || []).slice(0, MAX_EFFECTS); }
  g.affixes = g.affixes || [];
  return g;
}
