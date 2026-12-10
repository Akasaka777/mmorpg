// Player progression: save-data shape, level curve, derived stats from level + allocated points + skills + gear + buffs.
import { SKILL_BY_ID, reqMet, rankOf, baseSkills, OLD_SKILL_COST } from '../data/skills.js';
import { gearMain, starterGear, WEAPON_TYPES, SLOTS } from '../data/items.js';
import { MAX_LEVEL, expToNext } from '../data/levels.js';
export { MAX_LEVEL, expToNext };

export const STAT_DEFS = [
  { id: 'atk', label: '攻撃', desc: '攻撃力 +2.5', icon: 'sword' },
  { id: 'aspd', label: '攻撃速度', desc: '攻撃・ソードスキルの速度 +3%', icon: 'bolt', cap: 20 },
  { id: 'mspd', label: '移動速度', desc: '移動速度 +2.5%', icon: 'boot', cap: 16 },
  { id: 'hp', label: '最大体力', desc: '最大HP +16', icon: 'heart' },
  { id: 'sta', label: 'スタミナ', desc: '最大スタミナ +6', icon: 'sta', cap: 25 },
];
// stamina (v2.9): dodging, jumping, sprinting and blocking hits use it; it comes back after a short pause
export const STA = { base: 100, per: 6, regen: 30, dodge: 25, jump: 10, sprint: 12, delay: 0.8 };

export function newSave(name, app) {
  const gear = starterGear(app.weapon || 'sword');
  return {
    v: 3, name: name || 'カイ', app, level: 1, exp: 0, cr: 120,
    statPoints: 0, stats: { atk: 0, aspd: 0, mspd: 0, hp: 0, sta: 0 }, skillPoints: 1, skills: baseSkills(), skillSet: [null, null, null, null],
    inv: { potion_s: 5, feather: 1 }, gear, equipped: { weapon: gear[0].uid, body: gear[1].uid, legs: gear[2].uid, shield: null, head: null, arms: null, hands: null },
    floor: 1, unlocked: 1, cleared: [], quests: {}, flags: {}, kills: {}, playTime: 0, chests: {}, beacons: {}, explored: {}, towers: {}, party: [], duelWins: 0, messages: [], kingdom: { renown: 0, codex: {} },
    settings: null, created: Date.now(),
  };
}
// v1 -> v2 save migration (equipment slots and skill tree changed)
export function migrateSave(s) {
  if (!s) return s;
  s.chests = s.chests || {}; s.beacons = s.beacons || {}; s.flags = s.flags || {}; s.kills = s.kills || {};
  if ((s.v || 1) < 2) {
    for (const g of s.gear) { if (g.slot === 'armor') g.slot = 'body'; }
    s.gear = s.gear.filter((g) => g.slot !== 'acc');
    const eq = s.equipped || {}; s.equipped = { weapon: eq.weapon || null, body: eq.armor || null, legs: null, shield: null, head: null, arms: null, hands: null };
    const spent = Object.entries(s.skills || {}).reduce((a, [id, r]) => a + r, 0);
    s.skillPoints = (s.skillPoints || 0) + spent + 1; s.skills = { core: 1 }; s.skillSet = [null, null, null, null];
    s.app = { ...s.app, weapon: 'sword' }; s.v = 2;
  }
  // v2 -> v3 (v2.2): the skill tree was split into a common tree and one tree per weapon type -> refund every point once
  if ((s.v || 1) < 3) {
    const spent = Object.entries(s.skills || {}).reduce((a, [id, r]) => a + (r || 0) * (OLD_SKILL_COST[id] ?? 1), 0);
    s.skillPoints = (s.skillPoints || 0) + spent; s.skills = baseSkills(); s.skillSet = [null, null, null, null];
    if (spent > 0) s.flags.skillRefund = spent;
    s.v = 3;
  }
  // v2.2 guilds: older saves only had an own guild (its members were the party) -> own guild with no members yet
  if (s.guild && !s.guild.kind) s.guild = { ...s.guild, kind: 'own', members: [], applicants: [], settings: { recruit: 'approval', minLv: 1, weapon: 'any', note: '' } };
  // the field map changed in v2.3 and again in v2.4, so the old explored grids ('f' / 'w' + floor) are dropped (now 'r' + floor)
  s.explored = s.explored || {}; for (const k of Object.keys(s.explored)) if (/^[fw]\d+$/.test(k)) delete s.explored[k];
  s.towers = s.towers || {}; s.party = s.party || []; s.messages = s.messages || []; s.skillSet = s.skillSet || [null, null, null, null]; s.duelWins = s.duelWins || 0;
  if (!s.skills.core) s.skills.core = 1;
  // v2.9: stamina became an allocatable stat; the kingdom keeps a record of the player's renown
  s.stats = s.stats || {}; if (s.stats.sta == null) s.stats.sta = 0;
  s.kingdom = s.kingdom || { renown: 0, codex: {} }; s.kingdom.codex = s.kingdom.codex || {};
  // v2.7: the level cap went from 200 to 99 -> higher saves are set to Lv99 (allocated points and skills are kept)
  if (s.level > MAX_LEVEL) { s.level = MAX_LEVEL; s.exp = 0; }
  if (s.level >= MAX_LEVEL) s.exp = 0;
  if (s.guild) for (const m of [...(s.guild.members || []), ...(s.guild.applicants || [])]) if (m && m.lv > MAX_LEVEL) m.lv = MAX_LEVEL;
  return s;
}

export function equippedItem(save, slot) { const uid = save.equipped[slot]; return uid ? save.gear.find((g) => g.uid === uid) || null : null; }

export function computeStats(save, buffs = {}, hpRatio = 1) {
  const lv = save.level, P = save.stats;
  const w = equippedItem(save, 'weapon');
  const wtype = (w && w.wtype) || 'sword'; const wt = WEAPON_TYPES[wtype] || WEAPON_TYPES.sword;
  const pas = { atkP: 0, hpP: 0, crit: 0, critDmg: 0, aspd: 0, mspd: 0, parryWin: 0, guard: 0, parryHeal: 0, parryDmg: 0, lastStand: 0, combo4: 0, dodgeCrit: 0, iframe: 0, leech: 0, poiseP: 0, potion: 0, regen: 0, valor: 0, wmul: 0, cdr: 0 };
  // weapon-tree passives (s.wt) only count while that weapon type is equipped
  for (const id in save.skills) { const s = SKILL_BY_ID[id]; const r = save.skills[id]; if (!s || !r || !s.per) continue; if (s.wt && s.wt !== wtype) continue; for (const k in s.per) pas[k] = (pas[k] || 0) + s.per[k] * r; }
  let atk = 10 + (lv - 1) * 2.2 + P.atk * 2.5;
  let hp = 100 + (lv - 1) * 12 + P.hp * 16;
  let def = 4 + (lv - 1) * 1.2;
  const shieldItem = wt.shield ? equippedItem(save, 'shield') : null;
  const aff = { atkP: 0, aspd: 0, mspd: 0, hpP: 0, crit: 0, critDmg: 0, leech: 0, cdr: 0 };
  let shieldGuard = 0;
  for (const slot of SLOTS) {
    const it = slot === 'shield' ? shieldItem : equippedItem(save, slot); if (!it) continue;
    const m = gearMain(it); atk += m.atk * (slot === 'weapon' ? 1 + pas.wmul : 1); def += m.def; hp += m.hp;
    for (const af of it.affixes) aff[af.id] = (aff[af.id] || 0) + af.v;
    if (slot === 'shield') shieldGuard += it.guard || 0.06;
  }
  const valor = pas.valor && hpRatio < 0.4 ? 0.2 : 0;
  const atkMul = 1 + pas.atkP + aff.atkP + (buffs.atk || 0) + valor;
  const hpMul = 1 + pas.hpP + aff.hpP + (buffs.hpP || 0);
  const aspd = Math.min(2.4, (1 + P.aspd * 0.03 + pas.aspd + aff.aspd + (buffs.aspd || 0)) * wt.speed);
  const mspd = Math.min(1.6, 1 + P.mspd * 0.025 + pas.mspd + aff.mspd);
  return {
    level: lv, atk: Math.round(atk * atkMul), maxHp: Math.round(hp * hpMul), def: Math.round(def),
    aspd, mspd, moveSpeed: 6.0 * mspd,
    crit: Math.min(0.75, 0.05 + pas.crit + aff.crit + (wt.crit || 0)), critDmg: 1.6 + pas.critDmg + aff.critDmg + (wt.critDmg || 0),
    leech: aff.leech + pas.leech, weapon: w, wtype, range: wt.range, arc: wt.arc, wmul: wt.mul, poise: (wt.poise || 1) * (1 + pas.poiseP),
    hasShield: !!shieldItem, shield: shieldItem, cdr: Math.min(0.5, aff.cdr + pas.cdr),
    parryWin: 0.22 * (1 + pas.parryWin), guard: Math.min(0.94, 0.7 + pas.guard + shieldGuard), parryHeal: pas.parryHeal, parryDmg: pas.parryDmg,
    lastStand: pas.lastStand > 0, combo: pas.combo4 > 0 ? 4 : 3, dodgeCrit: pas.dodgeCrit > 0, iframe: 0.24 + pas.iframe,
    potion: 1 + pas.potion, regen: pas.regen, valor: pas.valor > 0,
    maxSta: Math.round(STA.base + (P.sta || 0) * STA.per + (buffs.staMax || 0)), staRegen: STA.regen * (1 + (buffs.staRegen || 0)),
  };
}

// returns number of levels gained
export function addExp(save, n) {
  save.exp += n; let gained = 0;
  while (save.level < MAX_LEVEL && save.exp >= expToNext(save.level)) { save.exp -= expToNext(save.level); save.level++; save.statPoints += 3; save.skillPoints += 1; gained++; }
  if (save.level >= MAX_LEVEL) save.exp = 0; // EXP past the level cap is not kept
  return gained;
}
export function skillUnlocked(save, id) { return rankOf(save, id) > 0; }
export function canLearn(save, s) {
  const r = rankOf(save, s.id); if (r >= s.max) return false; if (save.skillPoints < s.cost) return false;
  if (s.lv && save.level < s.lv) return false;
  return reqMet(save, s);
}
