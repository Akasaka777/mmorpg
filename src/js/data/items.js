// Items: consumables, materials, and procedurally generated equipment (bosses only).
import { RNG } from '../core/util.js';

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
  gem: { name: '輝石', type: 'mat', tier: 0, rare: true, price: 150, icon: 'gem', color: '#ff7ad0', desc: '強化値+5以上に必要な希少な石。強敵が落とす。' },
  memory: { name: '記憶の欠片', type: 'key', price: 0, icon: 'gem', color: '#d9b24c', desc: '塔の守護者が遺した光。誰かの記憶が宿っている。' },
};
export const MAT_BY_TIER = { 1: ['jelly', 'fur', 'fang'], 2: ['iron', 'wing', 'core'], 3: ['bone', 'ecto', 'steel'], 4: ['star'], 5: ['scale'], 6: ['aether'] };
export function tierOfFloor(f) { return f <= 1 ? 1 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 30 ? 4 : f <= 65 ? 5 : 6; }

export const WEAPON_TYPES = {
  sword: { label: '片手剣', speed: 1.0, range: 2.7, mul: 1.0, arc: 75 },
  rapier: { label: '細剣', speed: 1.22, range: 2.9, mul: 0.82, arc: 55, crit: 0.06 },
  great: { label: '大剣', speed: 0.8, range: 3.2, mul: 1.38, arc: 95 },
  katana: { label: '刀', speed: 1.1, range: 2.85, mul: 0.95, arc: 70, critDmg: 0.25 },
};
export const AFFIXES = [
  { id: 'atkP', label: '攻撃力', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.04, 0.12] },
  { id: 'aspd', label: '攻撃速度', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.03, 0.09] },
  { id: 'mspd', label: '移動速度', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.03, 0.08] },
  { id: 'hpP', label: '最大HP', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.05, 0.14] },
  { id: 'crit', label: 'クリティカル率', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.03, 0.08] },
  { id: 'critDmg', label: 'クリティカル威力', fmt: (v) => `+${Math.round(v * 100)}%`, roll: [0.1, 0.3] },
  { id: 'leech', label: 'HP吸収', fmt: (v) => `${(v * 100).toFixed(1)}%`, roll: [0.01, 0.03] },
];
const NAME_PREFIX = { 1: ['灰狼の', '牙王の', '草原の'], 2: ['岩窟の', '紅岩の', '巨像の'], 3: ['霧影の', '亡霊王の', '月下の'], 4: ['天空の', '星屑の', '蒼穹の'], 5: ['竜鱗の', '覇者の', '紅蓮の'], 6: ['神域の', '天頂の', '終焉の'] };
const NAME_BASE = { sword: ['ブレード', 'ソード', 'エッジ'], rapier: ['レイピア', 'スティング', 'フルーレ'], great: ['クレイモア', 'グレートソード', 'バスター'], katana: ['太刀', '打刀', '刃'], armor: ['外套', '軽鎧', 'コート', 'ガード'], acc: ['首飾り', '指輪', '護符', '腕輪'] };

let uidSeq = Date.now() % 100000;
export function newUid() { return 'g' + (uidSeq++).toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

export function rollRarity(floor, rng, bonus = 0) {
  // higher floors and boss level shift the weights toward rarer gear
  const f = floor + bonus * 4;
  const w = [Math.max(5, 50 - f * 3), 30 + f * 0.5, 14 + f * 1.4, 4 + f * 0.9, 0.6 + f * 0.35];
  const sum = w.reduce((a, b) => a + b, 0); let x = rng.next() * sum;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; }
  return 0;
}
export function genEquipment(floor, slot, rarity, rng = new RNG(Math.random() * 1e9)) {
  const tier = tierOfFloor(floor);
  const pre = rng.pick(NAME_PREFIX[tier]);
  const scale = 1 + (floor - 1) * 0.55;
  const rMul = [1, 1.12, 1.26, 1.42, 1.62][rarity];
  const item = { uid: newUid(), slot, rarity, floor, tier, plus: 0, affixes: [] };
  if (slot === 'weapon') {
    const wtype = rng.pick(['sword', 'sword', 'rapier', 'great', 'katana']);
    item.wtype = wtype; item.name = pre + rng.pick(NAME_BASE[wtype]);
    item.atk = Math.round((8 + 7 * scale) * rMul * WEAPON_TYPES[wtype].mul);
  } else if (slot === 'armor') {
    item.name = pre + rng.pick(NAME_BASE.armor);
    item.def = Math.round((4 + 4.2 * scale) * rMul); item.hp = Math.round((20 + 22 * scale) * rMul);
  } else {
    item.name = pre + rng.pick(NAME_BASE.acc);
  }
  const nAff = slot === 'acc' ? Math.max(1, rarity + 1) : [0, 1, 2, 3, 3][rarity];
  const pool = [...AFFIXES];
  for (let i = 0; i < nAff && pool.length; i++) {
    const a = pool.splice(Math.floor(rng.next() * pool.length), 1)[0];
    const v = (a.roll[0] + (a.roll[1] - a.roll[0]) * rng.next()) * (1 + rarity * 0.15) * (1 + Math.min(1, floor / 40));
    item.affixes.push({ id: a.id, v: Math.round(v * 1000) / 1000 });
  }
  if (rarity >= 4) item.name = '【伝説】' + item.name;
  item.value = Math.round((40 + floor * 30) * rMul * (1 + nAff * 0.3));
  return item;
}
export function starterGear() {
  return [
    { uid: newUid(), slot: 'weapon', wtype: 'sword', name: '旅立ちの片手剣', rarity: 0, floor: 1, tier: 1, plus: 0, atk: 7, affixes: [], value: 20 },
    { uid: newUid(), slot: 'armor', name: '旅人の外套', rarity: 0, floor: 1, tier: 1, plus: 0, def: 3, hp: 10, affixes: [], value: 15 },
  ];
}
export function gearMain(item) {
  const k = 1 + item.plus * 0.1;
  return { atk: item.atk ? Math.round(item.atk * k) : 0, def: item.def ? Math.round(item.def * k) : 0, hp: item.hp ? Math.round(item.hp * k) : 0 };
}
export function upgradeCost(item) {
  const n = item.plus + 1;
  const cr = Math.round((60 + item.floor * 45) * Math.pow(n, 1.45) * [1, 1.1, 1.25, 1.45, 1.7][item.rarity]);
  const mats = MAT_BY_TIER[item.tier] || MAT_BY_TIER[1];
  const need = [{ id: mats[n % mats.length], n: 1 + Math.floor(n * 0.8) }];
  if (n >= 5) need.push({ id: 'gem', n: n >= 8 ? 2 : 1 });
  return { cr, mats: need };
}
export const MAX_PLUS = 10;
