// Items: consumables, materials, and procedurally generated equipment (bosses only).
import { RNG } from '../core/util.js';
import { gearFloor } from './levels.js';

export const RARITY = [
  { name: 'コモン', color: '#e8e8e8' }, { name: 'アンコモン', color: '#7fe08a' }, { name: 'レア', color: '#6ab8ff' }, { name: 'エピック', color: '#c58bff' }, { name: 'レジェンド', color: '#ffc94a' },
];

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
  iron: { name: '鉄鉱石', type: 'mat', tier: 2, price: 16, icon: 'ore', color: '#9aa4b4', desc: '峡谷で採れる良質な鉱石。' },
  wing: { name: '蝙蝠の翼膜', type: 'mat', tier: 2, price: 14, icon: 'wingm', color: '#8a6aa8', desc: '薄く丈夫な膜。' },
  core: { name: '岩の核', type: 'mat', tier: 2, price: 22, icon: 'gem', color: '#ffb347', desc: 'ゴーレムの動力源。' },
  bone: { name: '古びた骨片', type: 'mat', tier: 3, price: 24, icon: 'bone', color: '#e9e2cc', desc: '霧の森に眠る兵の骨。' },
  ecto: { name: '霊光の欠片', type: 'mat', tier: 3, price: 30, icon: 'gem', color: '#9fe0ff', desc: '淡く光る不思議な結晶。' },
  steel: { name: '黒鋼片', type: 'mat', tier: 3, price: 36, icon: 'ore', color: '#5a5470', desc: '亡霊騎士の鎧の欠片。' },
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
export const MAT_BY_TIER = { 1: ['jelly', 'fur', 'fang'], 2: ['iron', 'wing', 'core'], 3: ['bone', 'ecto', 'steel'], 4: ['star'], 5: ['scale'], 6: ['aether'], 7: ['mist_fur', 'frost_plume', 'frost_scale', 'silver_core', 'snow_jelly'] };
export const F50_MATS = MAT_BY_TIER[7];
export function tierOfFloor(f) { return f <= 1 ? 1 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 30 ? 4 : f <= 65 ? 5 : 6; }

export const WEAPON_TYPES = {
  sword: { label: '片手直剣', speed: 1.0, range: 2.7, mul: 1.0, arc: 75, shield: true, combo: ['slash1', 'slash2', 'slash3', 'slash4'] },
  dagger: { label: '短剣', speed: 1.4, range: 2.2, mul: 0.7, arc: 70, crit: 0.1, shield: true, combo: ['slash2', 'slash1', 'slash2', 'slash3'] },
  great: { label: '両手剣', speed: 0.78, range: 3.3, mul: 1.45, arc: 100, poise: 1.5, combo: ['slash1', 'slash2', 'slash4', 'slash4'] },
  katana: { label: '刀剣', speed: 1.12, range: 2.9, mul: 0.95, arc: 85, critDmg: 0.3, combo: ['slash2', 'slash1', 'slash2', 'slash3'] },
  rapier: { label: '細剣', speed: 1.25, range: 3.0, mul: 0.82, arc: 45, crit: 0.06, shield: true, combo: ['slash3', 'slash1', 'slash3', 'slash3'] },
  mace: { label: '片手棍', speed: 0.92, range: 2.5, mul: 1.15, arc: 80, poise: 2, shield: true, combo: ['slash1', 'slash2', 'slash4', 'slash4'] },
  spear: { label: '槍', speed: 0.95, range: 3.7, mul: 1.05, arc: 40, combo: ['slash3', 'slash3', 'slash2', 'slash4'] },
};
export const WTYPE_IDS = Object.keys(WEAPON_TYPES);
export const SLOTS = ['weapon', 'shield', 'head', 'body', 'arms', 'hands', 'legs'];
export const SLOT_LABEL = { weapon: '武器', shield: '盾', head: '頭', body: '胴体', arms: '腕', hands: '手', legs: '脚' };
const SLOT_W = { head: 0.16, body: 0.36, arms: 0.12, hands: 0.1, legs: 0.18, shield: 0.12 };
// v4: weight (compared with the player's strength), durability (0 = the item breaks and is lost) and upgrade parameters
export const WEAPON_WEIGHT = { dagger: 20, rapier: 30, sword: 50, katana: 60, mace: 80, spear: 90, great: 130 }; // v4.1: x10 (strength 5 -> 50)
export const ARMOR_WEIGHT = { head: 20, body: 50, arms: 20, hands: 10, legs: 30, shield: 40 };
export const UP_IDS = ['sharp', 'speed', 'acc', 'heavy', 'sturdy'];
export const UP_DEFS = {
  sharp: { label: '鋭さ', desc: '通常攻撃・ソードスキルのダメージ上昇', fmt: (n, w) => (w ? `攻撃力 +${n * 10}%` : `ダメージ +${n * 3}%`) },
  speed: { label: '速さ', desc: '通常攻撃・ソードスキルの発動速度上昇', fmt: (n) => `速度 +${n * 3}%` },
  acc: { label: '正確さ', desc: 'クリティカル率・倍率の上昇', fmt: (n) => `クリ率 +${n * 2}% / 倍率 +${(n * 0.05).toFixed(2)}` },
  heavy: { label: '重さ', desc: '相手の攻撃を弾く・防御を砕く確率の上昇', fmt: (n) => `弾く +${n * 6}% / 砕く +${n * 5}%` },
  sturdy: { label: '丈夫さ', desc: '耐久力の上昇', fmt: (n) => `耐久力 +${n * 15}%` },
};
export function upOf(it) { return it.up || {}; }
export function gearWeight(it) { return it.weight != null ? it.weight : it.slot === 'weapon' ? WEAPON_WEIGHT[it.wtype] || 50 : ARMOR_WEIGHT[it.slot] || 20; }
export function maxDurOf(it) { return Math.round((it.durBase || 200) * (1 + (upOf(it).sturdy || 0) * 0.15)); }
function baseDur(slot, gf) { return Math.round((slot === 'weapon' ? 900 : 500) + gf * (slot === 'weapon' ? 80 : 40)); }
function weightOf(slot, wtype, gf, rarity) { const b = slot === 'weapon' ? WEAPON_WEIGHT[wtype] || 50 : ARMOR_WEIGHT[slot] || 20; return Math.max(1, Math.round(b * (1 + 0.04 * (gf - 1)) * (1 - rarity * 0.03))); }
// older items (before v4) get weight, durability and their +N as upgrade parameters
export function initGearV4(g) {
  if (!g) return g;
  const gf = gearFloor(g.floor || 1);
  // v4.0.1: durability was raised -> items from v4.0.0 keep their wear ratio on the new maximum
  if (g.durBase) { const nb = baseDur(g.slot, gf) + (g.rarity || 0) * 60; if (g.durBase < nb) { const r = (g.dur ?? maxDurOf(g)) / maxDurOf(g); g.durBase = nb; g.dur = Math.max(1, Math.round(maxDurOf(g) * r)); } return g; }
  if (g.weight == null) g.weight = weightOf(g.slot, g.wtype, gf, g.rarity || 0);
  g.durBase = baseDur(g.slot, gf) + (g.rarity || 0) * 60;
  if (!g.up) { g.up = {}; if (g.plus) g.up[g.slot === 'weapon' ? 'sharp' : 'sturdy'] = g.plus; }
  g.dur = maxDurOf(g);
  return g;
}
export const AFFIXES = [
  { id: 'atkP', label: '攻撃力', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.04, 0.12] },
  { id: 'aspd', label: '攻撃速度', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.03, 0.09] },
  { id: 'mspd', label: '移動速度', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.03, 0.08] },
  { id: 'hpP', label: '最大HP', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.05, 0.14] },
  { id: 'crit', label: 'クリティカル率', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.03, 0.08] },
  { id: 'critDmg', label: 'クリティカル威力', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.1, 0.3] },
  { id: 'leech', label: 'HP吸収', fmt: (v) => `${(v * 100).toFixed(1)}%`, roll: [0.01, 0.03] },
  { id: 'cdr', label: 'スキル再使用短縮', fmt: (v) => `-${Math.round(v * 100)}%`, roll: [0.03, 0.08] },
];
const NAME_PREFIX = { 1: ['灰狼の', '牙王の', '草原の'], 2: ['岩窟の', '紅岩の', '巨像の'], 3: ['霧影の', '亡霊王の', '月下の'], 4: ['天空の', '星屑の', '蒼穹の'], 5: ['竜鱗の', '覇者の', '紅蓮の'], 6: ['神域の', '天頂の', '終焉の'] };
const NAME_BASE = {
  sword: ['ブレード', 'ソード', 'エッジ'], dagger: ['ダガー', 'スティレット', 'ファング'], great: ['クレイモア', 'グレートソード', 'バスター'], katana: ['太刀', '打刀', '月影'], rapier: ['レイピア', 'エストック', 'フルーレ'], mace: ['メイス', 'モーニングスター', 'ウォーハンマー'], spear: ['スピア', 'ランス', 'パイク'],
  head: ['帽子', 'サークレット', '兜'], body: ['外套', '軽鎧', '胸当て'], arms: ['肩当て', '腕甲', 'ガントレット'], hands: ['手袋', '籠手', 'グローブ'], legs: ['脚絆', 'グリーヴ', 'ブーツ'], shield: ['バックラー', 'カイトシールド', 'タワーシールド'],
};
let uidSeq = Date.now() % 100000;
export function newUid() { return 'g' + (uidSeq++).toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
export function rollRarity(floor, rng, bonus = 0) {
  const f = floor + bonus * 4;
  const w = [Math.max(5, 50 - f * 3), 30 + f * 0.5, 14 + f * 1.4, 4 + f * 0.9, 0.6 + f * 0.35];
  const sum = w.reduce((a, b) => a + b, 0); let x = rng.next() * sum;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; }
  return 0;
}
export function genEquipment(floor, slot, rarity, rng = new RNG(Math.random() * 1e9), wtype) {
  const tier = tierOfFloor(floor);
  const pre = rng.pick(NAME_PREFIX[tier]);
  const gf = gearFloor(floor), scale = 1 + (gf - 1) * 0.55, sq = scale * scale; // strength follows the floor's level, faster later on
  const rMul = [1, 1.12, 1.26, 1.42, 1.62][rarity];
  const item = { uid: newUid(), slot, rarity, floor, tier, plus: 0, affixes: [] };
  if (slot === 'weapon') {
    const wt = wtype || rng.pick(WTYPE_IDS);
    item.wtype = wt; item.name = pre + rng.pick(NAME_BASE[wt]);
    item.atk = Math.round((8 + 7 * scale + 0.9 * sq) * rMul * WEAPON_TYPES[wt].mul);
  } else {
    const k = SLOT_W[slot] || 0.15; const i = rng.int(0, 2);
    item.name = pre + NAME_BASE[slot][Math.min(2, Math.max(i, rarity >= 3 ? 1 : 0))];
    item.def = Math.max(1, Math.round((4 + 4.2 * scale + 0.5 * sq) * rMul * k * 2.4)); item.hp = Math.round((20 + 22 * scale + 9 * sq) * rMul * k * 2.2);
    if (slot === 'head') item.look = rarity >= 3 ? 'helm' : ['cap', 'circlet', 'helm'][i];
    if (slot === 'shield') { item.look = ['round', 'kite', 'tower'][Math.min(2, i + (rarity >= 3 ? 1 : 0))]; item.guard = Math.round((0.05 + rarity * 0.025) * 100) / 100; }
  }
  const nAff = [0, 1, 2, 3, 3][rarity];
  const pool = [...AFFIXES];
  for (let i = 0; i < nAff && pool.length; i++) {
    const a = pool.splice(Math.floor(rng.next() * pool.length), 1)[0];
    const v = (a.roll[0] + (a.roll[1] - a.roll[0]) * rng.next()) * (1 + rarity * 0.15) * (1 + Math.min(1, floor / 40)) * (slot === 'weapon' || slot === 'body' ? 1 : 0.7);
    item.affixes.push({ id: a.id, v: Math.round(v * 1000) / 1000 });
  }
  if (rarity >= 4) item.name = '【伝説】' + item.name;
  item.weight = weightOf(slot, item.wtype, gf, rarity); item.up = {}; item.durBase = baseDur(slot, gf) + rarity * 60; item.dur = maxDurOf(item);
  item.value = Math.round((40 + gf * 30) * rMul * (1 + nAff * 0.3) * (slot === 'weapon' ? 1 : 0.6));
  return item;
}
// named gear (v4.2): the two dragons of floor 50 drop one of their 13 pieces (7 weapons + 6 armour) at random
export const NAMED = {
  valgrim: { rarity: 4, mul: 1.15, extraAff: 1, color: '#d9b25a', tint: { metal: '#f2e2b0', glow: '#ffd36b', hilt: '#4e5a6e', gem: '#ffcf4a', guard: 'wing' },
    names: { sword: '始原竜鱗剣《プライモーディアル》', dagger: '眠れる古龍の爪《ドーマント・クロウ》', rapier: '星屑を貫く竜翼細剣《アストラル・ピアサー》', great: '大地を裂く古龍顎剣《アースシェイカー》', mace: '竜心核の戦棍《ドラゴンハート・メイス》', spear: '天を衝く古龍角槍《スカイピアサー》', katana: '星屑を断つ始原竜太刀《プライモーディアル・カタナ》',
      head: '太古竜の王冠《エンシェント・クラウン》', body: '始原竜鱗の鎧《プライモーディアル・メイル》', arms: '竜翼の腕甲《ドラゴンウィング・ガード》', hands: '古龍爪の籠手《エンシェント・タロン》', legs: '大地を踏む竜脚甲《アースウォーカー》', shield: '不滅竜心盾《イモータル・ハート》' } },
  coaris: { rarity: 3, mul: 1.08, extraAff: 0, color: '#8fd0f0', tint: { metal: '#dff4ff', glow: '#8fe8ff', hilt: '#5a8ab0', gem: '#7ff0ff', guard: 'wing' },
    names: { sword: '氷帝の騎士剣《コアリス・エッジ》', dagger: '氷帝のダガー《コアリス・ダガー》', rapier: '氷帝のレイピア《コアリス・レイピア》', great: '氷帝の大剣《コアリス・ブレード》', mace: '氷帝のメイス《コアリス・メイス》', spear: '氷帝のランス《コアリス・ランス》', katana: '氷帝の刀《コアリス・カタナ》',
      head: '氷帝の頭巾《コアリス・ヘルム》', body: '氷帝の胸当て《コアリス・アーマー》', arms: '氷帝のアームガード《コアリス・ガード》', hands: '氷帝のグローブ《コアリス・ガントレット》', legs: '氷帝のグリーヴ《コアリス・グリーヴ》', shield: '氷帝のシールド《コアリス・シールド》' } },
};
export const NAMED_KEYS = [...WTYPE_IDS, 'head', 'body', 'arms', 'hands', 'legs', 'shield']; // 13 pieces
export function genNamed(set, key, rng = new RNG(Math.random() * 1e9), floor = 50) {
  const N = NAMED[set]; if (!N) return null;
  key = key || rng.pick(NAMED_KEYS);
  const weapon = WTYPE_IDS.includes(key);
  const it = genEquipment(floor, weapon ? 'weapon' : key, N.rarity, rng, weapon ? key : undefined);
  it.name = N.names[key]; it.named = set; it.tier = 7; // upgraded with the snowfield's materials
  if (it.atk) it.atk = Math.round(it.atk * N.mul);
  if (it.def) it.def = Math.round(it.def * N.mul);
  if (it.hp) it.hp = Math.round(it.hp * N.mul);
  const pool = AFFIXES.filter((a) => !it.affixes.some((x) => x.id === a.id));
  for (let i = 0; i < N.extraAff && pool.length; i++) { const a = pool.splice(Math.floor(rng.next() * pool.length), 1)[0]; const v = (a.roll[0] + (a.roll[1] - a.roll[0]) * rng.next()) * (1 + N.rarity * 0.15) * (1 + Math.min(1, floor / 40)) * (weapon || key === 'body' ? 1 : 0.7); it.affixes.push({ id: a.id, v: Math.round(v * 1000) / 1000 }); }
  if (weapon) it.tint = { ...N.tint }; else it.color = N.color;
  if (key === 'head') it.look = set === 'valgrim' ? 'circlet' : 'cap';
  if (key === 'shield') it.look = set === 'valgrim' ? 'tower' : 'kite';
  it.value = Math.round(it.value * 1.5);
  return it;
}
export function starterGear(wtype = 'sword') {
  const names = { sword: '旅立ちの片手剣', dagger: '旅立ちの短剣', great: '旅立ちの両手剣', katana: '旅立ちの刀', rapier: '旅立ちの細剣', mace: '旅立ちの片手棍', spear: '旅立ちの槍' };
  // light starter kit: weapon + coat + boots weigh at most 50 (the starting strength)
  const ww = Math.min(30, Math.max(10, Math.round((WEAPON_WEIGHT[wtype] || 50) * 0.35)));
  const d = (it) => { it.up = {}; it.dur = it.durBase; return it; };
  return [
    d({ uid: newUid(), slot: 'weapon', wtype, name: names[wtype] || names.sword, rarity: 0, floor: 1, tier: 1, plus: 0, atk: Math.round(7 * WEAPON_TYPES[wtype].mul / (wtype === 'dagger' ? 0.85 : 1)), affixes: [], value: 20, weight: ww, durBase: baseDur('weapon', 1) }),
    d({ uid: newUid(), slot: 'body', name: '旅人の外套', rarity: 0, floor: 1, tier: 1, plus: 0, def: 3, hp: 10, affixes: [], value: 15, weight: 10, durBase: baseDur('body', 1) }),
    d({ uid: newUid(), slot: 'legs', name: '革のブーツ', rarity: 0, floor: 1, tier: 1, plus: 0, def: 1, hp: 4, affixes: [], value: 10, weight: 10, durBase: baseDur('legs', 1) }),
  ];
}
export function gearMain(item) {
  // weapons: sharpness raises attack (+10% each); armour: every upgrade raises defence and HP (+10% each)
  const k = item.slot === 'weapon' ? 1 + (upOf(item).sharp || 0) * 0.1 : 1 + (item.plus || 0) * 0.1;
  return { atk: item.atk ? Math.round(item.atk * k) : 0, def: item.def ? Math.round(item.def * k) : 0, hp: item.hp ? Math.round(item.hp * k) : 0 };
}
// one upgrade: +1 and one random parameter goes up (sturdiness also mends the item)
export function applyUpgrade(item, rnd = Math.random) {
  const id = UP_IDS[Math.floor(rnd() * UP_IDS.length) % UP_IDS.length];
  item.plus = (item.plus || 0) + 1; item.up = item.up || {}; item.up[id] = (item.up[id] || 0) + 1;
  if (id === 'sturdy') { item.dur = maxDurOf(item); item.warned = 0; }
  return id;
}
export function repairCost(item) { const miss = Math.max(0, maxDurOf(item) - (item.dur ?? maxDurOf(item))); return Math.ceil(miss * (0.15 + gearFloor(item.floor || 1) * 0.04) * [1, 1.1, 1.25, 1.45, 1.7][item.rarity || 0]); }
export function upgradeCost(item) {
  const n = item.plus + 1;
  const cr = Math.round((60 + gearFloor(item.floor || 1) * 45) * Math.pow(n, 1.45) * [1, 1.1, 1.25, 1.45, 1.7][item.rarity]);
  const mats = MAT_BY_TIER[item.tier] || MAT_BY_TIER[1];
  const need = [{ id: mats[n % mats.length], n: 1 + Math.floor(n * 0.8) }];
  if (n >= 5) need.push({ id: 'gem', n: n >= 8 ? 2 : 1 });
  return { cr, mats: need };
}
export const MAX_PLUS = 10;
