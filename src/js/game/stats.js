// Player progression: save-data shape, level curve, derived stats from level + allocated points + skills + gear + buffs.
import { SKILL_BY_ID } from '../data/skills.js';
import { gearMain, starterGear, WEAPON_TYPES } from '../data/items.js';

export const STAT_DEFS = [
  { id: 'atk', label: '攻撃', desc: '攻撃力 +2.5', icon: 'sword' },
  { id: 'aspd', label: '攻撃速度', desc: '攻撃・アーツの速度 +3%', icon: 'bolt', cap: 20 },
  { id: 'mspd', label: '移動速度', desc: '移動速度 +2.5%', icon: 'boot', cap: 16 },
  { id: 'hp', label: '最大体力', desc: '最大HP +16', icon: 'heart' },
];
export const expToNext = (lv) => Math.floor(20 + 14 * Math.pow(lv, 1.5));
export const MAX_LEVEL = 200;

export function newSave(name, app) {
  const gear = starterGear();
  return {
    v: 1, name: name || 'カイ', app, level: 1, exp: 0, cr: 120,
    statPoints: 0, stats: { atk: 0, aspd: 0, mspd: 0, hp: 0 }, skillPoints: 0, skills: {},
    inv: { potion_s: 5, feather: 1 }, gear, equipped: { weapon: gear[0].uid, armor: gear[1].uid, acc: null },
    floor: 1, unlocked: 1, cleared: [], quests: {}, flags: {}, kills: {}, playTime: 0, chests: {}, beacons: {},
    settings: null, created: Date.now(),
  };
}

export function equippedItem(save, slot) { const uid = save.equipped[slot]; return uid ? save.gear.find((g) => g.uid === uid) || null : null; }

export function computeStats(save, buffs = {}) {
  const lv = save.level, P = save.stats;
  const pas = { atkP: 0, hpP: 0, crit: 0, critDmg: 0, aspd: 0, mspd: 0, parryWin: 0, guard: 0, parryHeal: 0, parryDmg: 0, lastStand: 0, combo4: 0, dodgeCrit: 0, iframe: 0, leech: 0 };
  for (const id in save.skills) { const s = SKILL_BY_ID[id]; const r = save.skills[id]; if (!s || !r || !s.per) continue; for (const k in s.per) pas[k] = (pas[k] || 0) + s.per[k] * r; }
  let atk = 10 + (lv - 1) * 2.2 + P.atk * 2.5;
  let hp = 100 + (lv - 1) * 12 + P.hp * 16;
  let def = 4 + (lv - 1) * 1.2;
  const w = equippedItem(save, 'weapon'), a = equippedItem(save, 'armor'), c = equippedItem(save, 'acc');
  const wt = WEAPON_TYPES[(w && w.wtype) || 'sword'];
  const aff = { atkP: 0, aspd: 0, mspd: 0, hpP: 0, crit: 0, critDmg: 0, leech: 0 };
  for (const it of [w, a, c]) { if (!it) continue; const m = gearMain(it); atk += m.atk; def += m.def; hp += m.hp; for (const af of it.affixes) aff[af.id] = (aff[af.id] || 0) + af.v; }
  const atkMul = 1 + pas.atkP + aff.atkP + (buffs.atk || 0);
  const hpMul = 1 + pas.hpP + aff.hpP;
  const aspd = Math.min(2.2, (1 + P.aspd * 0.03 + pas.aspd + aff.aspd + (buffs.aspd || 0)) * wt.speed);
  const mspd = Math.min(1.6, 1 + P.mspd * 0.025 + pas.mspd + aff.mspd);
  return {
    level: lv, atk: Math.round(atk * atkMul), maxHp: Math.round(hp * hpMul), def: Math.round(def),
    aspd, mspd, moveSpeed: 6.0 * mspd,
    crit: Math.min(0.75, 0.05 + pas.crit + aff.crit + (wt.crit || 0)), critDmg: 1.6 + aff.critDmg + (wt.critDmg || 0),
    leech: aff.leech, weapon: w, wtype: (w && w.wtype) || 'sword', range: wt.range, arc: wt.arc, wmul: 1,
    parryWin: 0.22 * (1 + pas.parryWin), guard: Math.min(0.92, 0.7 + pas.guard), parryHeal: pas.parryHeal, parryDmg: pas.parryDmg,
    lastStand: pas.lastStand > 0, combo: pas.combo4 > 0 ? 4 : 3, dodgeCrit: pas.dodgeCrit > 0, iframe: 0.24 + pas.iframe,
  };
}

// returns number of levels gained
export function addExp(save, n) {
  save.exp += n; let gained = 0;
  while (save.level < MAX_LEVEL && save.exp >= expToNext(save.level)) { save.exp -= expToNext(save.level); save.level++; save.statPoints += 3; save.skillPoints += 1; gained++; }
  return gained;
}
export function skillUnlocked(save, id) { return (save.skills[id] || 0) > 0; }
export function canLearn(save, s) {
  const r = save.skills[s.id] || 0; if (r >= s.max) return false; if (save.skillPoints < s.cost) return false;
  if (s.req) for (const q of s.req) if (!(save.skills[q] > 0)) return false;
  return true;
}
