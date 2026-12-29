// The kingdom's own services (v2.9): royal bounties and renown, the market's food stalls, the coach line and
// the royal monster records. Everything here is data; the game/menus wire it up.
import { killExp } from './levels.js';
import { ITEMS, MAT_BY_TIER, tierOfFloor } from './items.js';
import { ENEMIES } from './enemies.js';

// renown ranks: each one makes the kingdom a little more generous
export const RENOWN_RANKS = [
  { at: 0, name: '旅の剣士', perk: '王国の手配書を受けられる' },
  { at: 60, name: '王国の協力者', perk: '乗合馬車が無料になる' },
  { at: 200, name: '銅星の騎士', perk: 'よろず屋・屋台が5%引き／騎士団の特製シチューを注文できる', reward: { cr: 500, items: { potion_m: 3 } } },
  { at: 500, name: '銀星の騎士', perk: 'よろず屋・屋台が10%引き／料理の効果時間+50%', reward: { cr: 1500, items: { gem: 1, tonic_atk: 2 } } },
  { at: 1000, name: '金星の騎士', perk: 'よろず屋・屋台が15%引き', reward: { cr: 4000, items: { gem: 2, potion_l: 3 } } },
  { at: 2000, name: '王国の英雄', perk: 'よろず屋・屋台が20%引き', reward: { cr: 10000, items: { gem: 3, potion_l: 5 } } },
];
export const RANK_DISCOUNT = [0, 0, 0.05, 0.1, 0.15, 0.2];
export function renownRank(renown) { let r = 0; for (let i = 0; i < RENOWN_RANKS.length; i++) if (renown >= RENOWN_RANKS[i].at) r = i; return r; }

// food stalls in the central market: one meal at a time, its effect lasts 10 minutes
export const MEAL_TIME = 600;
export const MEALS = {
  bread: { name: '蜂蜜パン', vendor: 'baker', price: 40, fx: { staRegen: 0.4 }, desc: 'スタミナ回復速度 +40%', color: '#e8b45a' },
  soup: { name: '香草と豆のスープ', vendor: 'baker', price: 60, fx: { staMax: 30 }, desc: '最大スタミナ +30', color: '#9ac85a' },
  tart: { name: '森苺のタルト', vendor: 'baker', price: 90, fx: { staMax: 15, staRegen: 0.25 }, desc: '最大スタミナ +15・スタミナ回復速度 +25%', color: '#e8607a' },
  skewer: { name: '炭火の串焼き', vendor: 'cook', price: 60, fx: { hpP: 0.12 }, desc: '最大HP +12%', color: '#c8703a' },
  fish: { name: '湖魚の香草焼き', vendor: 'cook', price: 90, fx: { atk: 0.08 }, desc: '攻撃力 +8%', color: '#7ab0e0' },
  stew: { name: '騎士団の特製シチュー', vendor: 'cook', price: 160, rank: 2, fx: { hpP: 0.1, atk: 0.06, staMax: 20 }, desc: '最大HP +10%・攻撃力 +6%・最大スタミナ +20', color: '#a0503a' },
};

// coach line: stations inside the country (positions come from the field layout)
export const COACH_FARE = 15;

// royal bounties: three per floor (a hunt, the floor's strong foe, a delivery of materials)
export function royalBounties(floor, f) {
  const zl = f.lv[0] + 2, el = f.dungeon ? f.dungeon.lv[0] : f.lv[1];
  const ex = (lv, k) => Math.round(killExp(lv) * k), cr = (lv, k) => Math.round((4 + 2.2 * lv) * k);
  const all = [...new Set(f.zones.flatMap((z) => z.enemies))];
  const mats = MAT_BY_TIER[tierOfFloor(floor)]; const mat = mats[(floor + 2) % mats.length];
  const ez = f.zones.find((z) => z.elite), az = !ez && floor < 4 && f.zones.find((z) => z.areaBoss); // (v0.11: floor 1, v0.15: floor 2, v0.18: floor 3 have area bosses in place of a field elite)
  const out = {};
  out['k' + floor + '_a'] = { floor, giver: 'royal', royal: true, title: `王国手配：${f.zones[2] ? f.zones[2].name : f.title}の掃討`, desc: '国の外で旅人を襲う魔物を15体討伐し、街道の安全を取り戻せ。', obj: { type: 'kill', targets: all, n: 15 }, reward: { exp: ex(zl, 5), cr: cr(zl, 16), renown: 25 } };
  if (ez) out['k' + floor + '_b'] = { floor, giver: 'royal', royal: true, title: `王国手配：《${ez.elite.name}》`, desc: `${ez.name}に巣くう強敵《${ez.elite.name}》を討伐せよ。王国から懸賞金が出ている。`, obj: { type: 'elite', floor }, reward: { exp: ex(el, 6), cr: cr(el, 14), renown: 40 } };
  else if (az) out['k' + floor + '_b'] = { floor, giver: 'royal', royal: true, title: `王国手配：《${az.areaBoss.name}》`, desc: `${az.name}の奥に棲む《${az.areaBoss.name}》を討伐せよ。王国から懸賞金が出ている。`, obj: { type: 'elite', floor, boss: az.areaBoss.id }, reward: { exp: ex(el, 6), cr: cr(el, 14), renown: 40 } };
  out['k' + floor + '_c'] = { floor, giver: 'royal', royal: true, title: `物資の納品：${ITEMS[mat].name}`, desc: `王国の工房が${ITEMS[mat].name}を求めている。6個を書記官に納めよう。`, obj: { type: 'collect', item: mat, n: 6 }, reward: { exp: ex(zl, 2), cr: cr(zl, 12), renown: 20 } };
  return out;
}

// royal monster records: kills of each kind are written down; milestones pay renown and crowns
export const CODEX_KINDS = Object.keys(ENEMIES).filter((k) => !ENEMIES[k].elite && !ENEMIES[k].called);
export const CODEX_STEPS = [{ n: 10, renown: 5, cr: 120 }, { n: 50, renown: 10, cr: 400 }];
