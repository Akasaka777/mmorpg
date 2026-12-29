// Player progression: save-data shape, level curve, derived stats from level + allocated points + skills + gear + buffs.
import { MARTIAL, SKILL_BY_ID, martialOn, reqMet, rankOf, baseSkills, fitSlots, OLD_SKILL_COST, OLD_MART_COST, COMMON_COST, uniqueOn, uniquesHeld, UNIQUES } from '../data/skills.js';
import { gearMain, HOLY_NAME, genEquipment, starterGear, WEAPON_TYPES, DUAL_TYPE, HOLY_TYPE, OFF_ATK, SLOTS, gearWeight, upOf, initGearV4, initGearV5, UP_PT, ARM_CAP, ivWeight, ivWeightOld, armorKind, convertSlot, convertHat, starterTrousers } from '../data/items.js';
import { MAX_LEVEL, expToNext } from '../data/levels.js';
export { MAX_LEVEL, expToNext };

// v4: five attributes, each up to 100 points (3 points per level)
export const STAT_CAP = 100;
export const STAT_DEFS = [
  { id: 'str', label: '筋力 STR', desc: '攻撃力と筋力（装備できる重さ。1ptで+2）が上がる', icon: 'sword', cap: STAT_CAP },
  { id: 'agi', label: '敏捷 AGI', desc: '攻撃速度・ソードスキルの速度・移動速度が上がる', icon: 'bolt', cap: STAT_CAP },
  { id: 'dex', label: '器用さ DEX', desc: 'クリティカル威力と弱点（背後・よろめき）へのダメージが上がる', icon: 'crit', cap: STAT_CAP },
  { id: 'vit', label: '生命力 VIT', desc: '最大HP・防御力が上がる。最大スタミナ+1', icon: 'heart', cap: STAT_CAP },
  { id: 'luk', label: '運 LUK', desc: 'ドロップ率・クリティカル率・クリティカル倍率が上がる', icon: 'sta', cap: STAT_CAP },
];
export const STAT_IDS = STAT_DEFS.map((d) => d.id);
// stamina: dodging, jumping, sprinting, blocking hits and (v4) attacking use it; it comes back after a short pause
export const STA = { base: 100, regen: 30, dodge: 25, kick: 20, jump: 10, sprint: 12, delay: 0.8 };
// v4 level curve: grows faster the higher the level. v4.1: strength (and every weight) is counted ten times finer:
// 50 at Lv1, +1.5 per level (197 at Lv99), +2 per STR point (v0.6.1: was +10, so better / heavier gear is harder to carry)
export function baseAt(lv) {
  const n = lv - 1;
  return { hp: 250 + 20 * n + 0.9 * n * n, atk: 10 + 1.5 * n + 0.035 * n * n, def: 5 + 0.8 * n + 0.02 * n * n, str: 50 + Math.floor(n * 1.5), sta: 100 + Math.floor(n * 0.5) };
}
export const levelScale = (lv) => 1 + 0.025 * (lv - 1);
export const PER_POINT = { strAtk: 2, strStr: 2, agiMove: 10, vitHp: 15, vitDef: 0.6, vitSta: 1, agiAspd: 0.005, dexPow: 0.01, dexWeak: 0.01, lukCrit: 0.002, lukMul: 0.005, lukDrop: 0.01 };

export function newSave(name, app) {
  const gear = starterGear(app.weapon || 'sword');
  return {
    v: 15, name: name || 'カイ', app, level: 1, exp: 0, cr: 120,
    statPoints: 0, stats: { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 }, skillPoints: 1, skills: baseSkills(), skillSet: [null, null, null, null],
    inv: { potion_s: 5, feather: 1 }, belt: ['potion_s'], beltI: 0, gear, equipped: { weapon: gear[0].uid, weapon2: null, body: gear[1].uid, lower: gear[2].uid, feet: gear[3].uid, shield: null, head: null, hands: null }, uniques: {}, martial: null,
    floor: 1, unlocked: 1, cleared: [], quests: {}, flags: {}, kills: {}, playTime: 0, chests: {}, beacons: {}, explored: {}, towers: {}, party: [], duelWins: 0, messages: [], kingdom: { renown: 0, codex: {}, open: [] }, place: null, shieldParries: 0, bossParries: 0, solo: { sword: [], shield: [] },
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
  // v9 -> v10 (v0.10): the armour slots are now hat, upper body, lower body, hands and feet (done first: the steps below use the new
  // slots; the rest of it is at the end)
  if ((s.v || 1) < 10) {
    for (const g of s.gear || []) convertSlot(g);
    const eq = s.equipped = s.equipped || {}; if (eq.lower === undefined) { eq.lower = eq.arms || null; eq.feet = eq.legs || null; delete eq.arms; delete eq.legs; }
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
  s.explored = s.explored || {}; for (const k of Object.keys(s.explored)) if (/^[fw]\d+$/.test(k) || /^v3t\d+_\d+$/.test(k)) delete s.explored[k]; // v0.5.3: the towers' mazes changed too ('v3t' -> 'v53t')
  s.towers = s.towers || {}; s.party = s.party || []; s.messages = s.messages || []; s.skillSet = s.skillSet || [null, null, null, null]; s.duelWins = s.duelWins || 0;
  s.shieldParries = s.shieldParries || 0; s.bossParries = s.bossParries || 0; s.solo = { sword: [], shield: [], ...s.solo }; // what the unique skills ask for (v0.16.1)
  // v2.9: stamina became an allocatable stat; the kingdom keeps a record of the player's renown
  s.stats = s.stats || {};
  // v3 -> v4 (v4.0): five new attributes replace the old stats -> every allocated point comes back; gear gets weight,
  // durability and upgrade parameters (an old weapon's +N becomes sharpness)
  if ((s.v || 1) < 4) {
    const spent = Object.values(s.stats).reduce((a, v) => a + (+v || 0), 0);
    s.statPoints = (s.statPoints || 0) + spent; s.stats = { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 };
    if (spent > 0) s.flags.statRefund = spent;
    s.v = 4;
  }
  // v4 -> v5 (v4.1): strength went from 5 to 50 at the start and every weight is ten times its old number (same balance)
  if (s.v === 4) { for (const g of s.gear || []) if (g.weight != null) g.weight = Math.round(g.weight * 10); s.v = 5; }
  for (const k of STAT_IDS) if (s.stats[k] == null) s.stats[k] = 0;
  for (const g of s.gear || []) initGearV4(g);
  // v5 -> v6 (v5.0): no more rarity -> hidden individual values; upgrade levels become points; weapon proficiency
  // (pieces given an IV here never had the IV weight factor, so the v7 step below leaves their weight alone)
  const conv = new Set();
  if (s.v === 5) { for (const g of s.gear || []) { if (g.iv == null) conv.add(g); initGearV5(g); } s.v = 6; }
  for (const g of s.gear || []) { if (g.iv == null) { conv.add(g); initGearV5(g); } g.affixes = g.affixes || []; }
  // v6 -> v7 (v0.5.2): a higher IV now makes a piece heavier instead of lighter (IV 50 stays the same); armour gets its
  // kind (cloth / leather / metal) from its name
  if (s.v === 6) { for (const g of s.gear || []) if (!conv.has(g) && g.weight != null && g.iv != null) g.weight = Math.max(1, Math.round(g.weight / ivWeightOld(g.iv) * ivWeight(g.iv))); s.v = 7; }
  for (const g of s.gear || []) { convertHat(g); if (g.slot !== 'weapon' && !g.kind) g.kind = armorKind(g); } // (v0.10.0.1: hats became circlets)
  // v7 -> v8 (v0.6): the common skill tree is gone -> the points spent on it come back (the weapon trees are kept);
  // unique skills (二刀流) and the left-hand weapon slot
  if (s.v === 7) {
    let spent = 0; for (const id of Object.keys(s.skills || {})) if (COMMON_COST[id] !== undefined) { spent += (s.skills[id] || 0) * COMMON_COST[id]; delete s.skills[id]; }
    s.skillPoints = (s.skillPoints || 0) + spent; if (spent > 0) s.flags.commonRefund = spent;
    s.v = 8;
  }
  // v8 -> v9 (v0.6.1): a STR point gives +2 strength instead of +10 -> the STR points come back to be placed again
  if (s.v === 8) {
    const n = (s.stats && s.stats.str) || 0; if (n > 0) { s.stats.str = 0; s.statPoints = (s.statPoints || 0) + n; s.flags.strRefund = n; }
    s.v = 9;
  }
  // v9 -> v10: whoever wears clothes but has nothing on the lower body gets plain trousers (the first boots become as much lighter)
  if (s.v === 9) {
    const eq = s.equipped = s.equipped || {}; for (const g of s.gear || []) if (g.name === '革のブーツ' && g.weight === 10) g.weight = 5;
    if (!eq.lower && (eq.body || eq.feet)) { const t = starterTrousers(); (s.gear = s.gear || []).push(t); eq.lower = t.uid; }
    s.v = 10;
  }
  // v10 -> v11 (v0.13): 体術 is learnt from a master -> the points spent on it before that come back
  if (s.v === 10) { const n = forgetMartial(s); if (n > 0) s.flags.martRefund = n; s.v = 11; }
  // v11 -> v12 (v0.15): floor 2 became the pastures 荒角の牧草地: its map is explored anew, and a delivery that asked for other goods starts over
  if (s.v === 11) { for (const k of Object.keys(s.explored)) if (k === 'r2' || k === 'v3r2' || k.startsWith('v53t2_')) delete s.explored[k]; for (const id of ['s2_2', 's2_3', 'k2_c']) { const q = s.quests && s.quests[id]; if (q && q.state !== 'done') { q.state = 'active'; q.n = 0; } } s.v = 12; }
  // v12 -> v13 (v0.16): 体術 is the five plain blows and no more -> the points spent beyond them come back; its quest went from floor 5 to floor 3
  if (s.v === 12) {
    const n = dropOldMartial(s); if (n > 0) s.flags.martPlain = n;
    const Q = s.quests || {}; if (Q.s5_1) { Q.s3_4 = Q.s5_1; delete Q.s5_1; if (Q.s3_4.state !== 'done') s.flags.martMoved = true; }
    for (const g of s.gear || []) if (g.wtype === 'holy') g.name = HOLY_NAME;
    // the map hides a kingdom until it is reached: the floors this save has been to are known already
    s.kingdom = s.kingdom || { renown: 0, codex: {} }; s.kingdom.open = [...new Set([s.floor || 1, ...Object.keys(s.explored).map((k) => /^(?:v3)?r(\d+)$/.exec(k)).filter(Boolean).map((m) => Number(m[1]))])].sort((a, b) => a - b);
    s.v = 13;
  }
  // v13 -> v14 (v0.17): the kingdoms, roads and towers of every floor stand elsewhere -> the explored maps start afresh (which kingdoms, towers and guardians were found stays)
  if (s.v === 13) { let n = 0; for (const k of Object.keys(s.explored)) if (/^(?:r|v3r|v53t)\d/.test(k)) { delete s.explored[k]; n++; } s.place = null; if (n) s.flags.newLands = true; s.v = 14; }
  // v14 -> v15 (v0.18): floor 3 became the forest 樹王の森: its map is explored anew, a delivery that asked for other goods starts over (hunts keep their count)
  if (s.v === 14) { for (const k of Object.keys(s.explored)) if (k === 'v17r3' || k.startsWith('v17t3_')) delete s.explored[k]; if (s.place && s.place.f === 3) s.place = null; for (const id of ['s3_3', 'k3_c']) { const q = s.quests && s.quests[id]; if (q && q.state !== 'done') { q.state = 'active'; q.n = 0; } } s.v = 15; }
  s.skills = s.skills || {}; for (const id of Object.keys(s.skills)) if (!SKILL_BY_ID[id]) delete s.skills[id];
  s.skillSet = fitSlots(s);
  s.uniques = s.uniques || {}; s.equipped = s.equipped || {}; if (s.equipped.weapon2 === undefined) s.equipped.weapon2 = null;
  // v0.15.1: one unique skill a player, the one unlocked first -> any later one goes, its points come back
  { const H = uniquesHeld(s).sort((a, b) => (s.uniques[a.id].at || 0) - (s.uniques[b.id].at || 0)); if (H.length > 1) { const gone = H.slice(1).map((u) => u.id); s.flags.uniqueOne = { keep: H[0].id, gone, n: gone.reduce((n, id) => n + forgetUnique(s, id), 0) }; } }
  s.kingdom = s.kingdom || { renown: 0, codex: {} }; s.kingdom.codex = s.kingdom.codex || {}; s.kingdom.open = s.kingdom.open || [];
  // v0.5.1: the item belt (Q used to drink the best potion) -> the recovery and buff items the player has, potions first
  if (!Array.isArray(s.belt)) { const inv = s.inv || {}; s.belt = ['potion_s', 'potion_m', 'potion_l', 'tonic_atk', 'tonic_spd'].filter((id) => inv[id] > 0); if (!s.belt.length) s.belt = ['potion_s']; s.beltI = 0; }
  // v2.7: the level cap went from 200 to 99 -> higher saves are set to Lv99 (allocated points and skills are kept)
  if (s.level > MAX_LEVEL) { s.level = MAX_LEVEL; s.exp = 0; }
  if (s.level >= MAX_LEVEL) s.exp = 0;
  if (s.guild) for (const m of [...(s.guild.members || []), ...(s.guild.applicants || [])]) if (m && m.lv > MAX_LEVEL) m.lv = MAX_LEVEL;
  return s;
}

export function equippedItem(save, slot) { const uid = save.equipped[slot]; return uid ? save.gear.find((g) => g.uid === uid) || null : null; }
// the left-hand sword (二刀流): only with the skill unlocked and a one-handed sword in each hand
export function dualOff(save, w = equippedItem(save, 'weapon')) {
  const w2 = save.equipped && save.equipped.weapon2 ? equippedItem(save, 'weapon2') : null;
  return w2 && w && w2 !== w && w.wtype === 'sword' && w2.wtype === 'sword' && uniqueOn(save, 'dual') ? w2 : null;
}
// where a put-away weapon is carried (v0.6.1), chosen per weapon type in the equipment screen; the first is the default
export const SHEATH_POS = { sword: [['hip', '横の腰'], ['back', '背中（斜め掛け）']], dagger: [['back', '後ろの腰'], ['hip', '横の腰']], dual: [['hip', '両横の腰'], ['back', '背中（交差）']] };
// the carry set a weapon goes by: 二刀流 has its own, 神聖剣 goes by the one-handed sword's
export function sheathKey(save, w = equippedItem(save, 'weapon')) { if (!w) return ''; if (dualOff(save, w)) return 'dual'; return w.wtype === 'holy' ? 'sword' : w.wtype; }
export function sheathPosOf(save, key = sheathKey(save)) { const l = SHEATH_POS[key]; if (!l) return ''; const v = save.sheathPos && save.sheathPos[key]; return l.some((e) => e[0] === v) ? v : l[0][0]; }
// unique skills (v0.6): which ones the player now meets the condition of; none any more once there is one (v0.15.1)
export function uniquesMet(save) {
  const out = []; if (uniquesHeld(save).length) return out;
  for (const u of UNIQUES) {
    const c = u.cond || {};
    if (c.lv && save.level < c.lv) continue;
    if (c.prof && (save.gear || []).filter((g) => g.slot === 'weapon' && g.wtype === c.prof.wtype && ((g.prof && g.prof.lv) || 1) >= c.prof.lv).length < c.prof.n) continue;
    if (c.shieldParry && (save.shieldParries || 0) < c.shieldParry) continue;
    if (c.bossParry && (save.bossParries || 0) < c.bossParry) continue;
    if (c.solo && ((save.solo && save.solo[c.solo.by]) || []).filter((n) => n >= c.solo.floor).length < c.solo.n) continue;
    out.push(u);
  }
  return out;
}

export function computeStats(save, buffs = {}, hpRatio = 1) {
  const lv = save.level, P = save.stats, B = baseAt(lv), LS = levelScale(lv);
  const str = P.str || 0, agi = P.agi || 0, dex = P.dex || 0, vit = P.vit || 0, luk = P.luk || 0;
  const w = equippedItem(save, 'weapon');
  // 二刀流 (v0.6): a second one-handed sword in the left hand, once the unique skill is unlocked
  const w2 = dualOff(save, w);
  const itemType = (w && w.wtype) || 'sword', wtype = w2 ? 'dual' : itemType; const wt = w2 ? DUAL_TYPE : itemType === 'holy' ? HOLY_TYPE : WEAPON_TYPES[itemType] || WEAPON_TYPES.sword; // (神聖剣: the set's own shield)
  const pas = { atkP: 0, hpP: 0, crit: 0, critDmg: 0, aspd: 0, mspd: 0, parryWin: 0, guard: 0, parryHeal: 0, parryDmg: 0, lastStand: 0, guardSta: 0, combo4: 0, dodgeCrit: 0, iframe: 0, leech: 0, poiseP: 0, potion: 0, regen: 0, valor: 0, wmul: 0, cdr: 0 };
  // weapon-tree passives (s.wt) only count while that weapon type is equipped
  for (const id in save.skills) { const s = SKILL_BY_ID[id]; const r = save.skills[id]; if (!s || !r || !s.per) continue; if (s.wt && s.wt !== wtype) continue; for (const k in s.per) pas[k] = (pas[k] || 0) + s.per[k] * r; }
  let atk = B.atk + str * PER_POINT.strAtk * LS;
  let hp = B.hp + vit * PER_POINT.vitHp * LS;
  let def = B.def + vit * PER_POINT.vitDef * LS;
  const strength = B.str + str * PER_POINT.strStr;
  const own = { hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def) }; // the character's own values (level + points), before gear
  const shieldItem = wt.shield && !wt.holy ? equippedItem(save, 'shield') : null;
  const aff = { atkP: 0, aspd: 0, mspd: 0, hpP: 0, crit: 0, critDmg: 0, leech: 0, cdr: 0 };
  // upgrade points (v5): the weapon's own five, and armour's three (speed, weight, sturdiness) added over every piece
  const wu = upOf(w || {}), arm = { speed: 0, heavy: 0 };
  let shieldGuard = 0, load = 0;
  for (const slot of SLOTS) {
    const it = slot === 'shield' ? shieldItem : equippedItem(save, slot); if (!it) continue;
    const m = gearMain(it); atk += m.atk * (slot === 'weapon' ? 1 + pas.wmul : 1); def += m.def; hp += m.hp;
    for (const af of it.affixes || []) aff[af.id] = (aff[af.id] || 0) + af.v;
    if (slot === 'shield' || it.wtype === 'holy') shieldGuard += it.guard || 0.06;
    load += gearWeight(it);
    if (slot !== 'weapon') { const u = upOf(it); arm.speed += u.speed || 0; arm.heavy += u.heavy || 0; }
  }
  if (w2) { atk += gearMain(w2).atk * OFF_ATK * (1 + pas.wmul); for (const af of w2.affixes || []) aff[af.id] = (aff[af.id] || 0) + af.v * OFF_ATK; load += gearWeight(w2); }
  // armour weight: less damage taken, but slower on foot and in the dodge, and every action costs more stamina
  const ah = arm.heavy, dmgTaken = 1 - Math.min(ARM_CAP.dmg, ah * UP_PT.armDmg), armMove = 1 - Math.min(ARM_CAP.move, ah * UP_PT.armMove);
  const dodgeMul = 1 - Math.min(ARM_CAP.dodge, ah * UP_PT.armDodge), staCost = 1 + Math.min(ARM_CAP.sta, ah * UP_PT.armSta);
  const spdUp = (wu.speed || 0) * UP_PT.speedW + arm.speed * UP_PT.speedA;
  // weight: carrying more than the strength allows slows everything down and keeps draining stamina
  const over = load > strength ? (load - strength) / load : 0;
  const ww = (w ? gearWeight(w) : 0) + (w2 ? gearWeight(w2) : 0);
  // weapon weight vs (strength + AGI x10; v0.6.1: a STR point gives 2, an AGI point still counts 10 here): +-0 when equal; heavier weapon -> slower
  // (1% per 10, the smaller the gap the smaller the penalty, down to -30%); stronger -> faster, with no hard cap so AGI always
  // helps (+5% at 100, +15% at 350, up to +30%)
  const gap = strength + agi * PER_POINT.agiMove - ww;
  const wMove = gap >= 0 ? 0.3 * (1 - Math.exp(-gap / 500)) : Math.max(-0.3, 0.001 * gap);
  const valor = pas.valor && hpRatio < 0.4 ? 0.2 : 0;
  const atkMul = 1 + pas.atkP + aff.atkP + (buffs.atk || 0) + valor;
  const hpMul = 1 + pas.hpP + aff.hpP + (buffs.hpP || 0);
  const aspdRaw = Math.min(2.4, (1 + agi * PER_POINT.agiAspd + pas.aspd + aff.aspd + (buffs.aspd || 0) + spdUp) * wt.speed);
  const aspd = aspdRaw * (1 - Math.min(0.5, over * 1.2));
  const mspd = Math.max(0.35, Math.min(1.6, (1 + pas.mspd + aff.mspd + wMove) * armMove * (1 - Math.min(0.6, over * 1.5))));
  const staRegen = STA.regen * (1 + (buffs.staRegen || 0));
  const staMax = B.sta + vit * PER_POINT.vitSta + (buffs.staMax || 0); // v0.5.1: VIT +1 max stamina per point
  const guard = Math.min(0.94, 0.7 + pas.guard + shieldGuard);
  return {
    level: lv, atk: Math.round(atk * atkMul), maxHp: Math.round(hp * hpMul), def: Math.round(def), own, strength, load: Math.round(load * 10) / 10, over, wMove,
    aspd, skillSpd: Math.min(1.5, 1 + (aspdRaw - 1) * 0.6) * (1 - Math.min(0.5, over * 1.2)), mspd, moveSpeed: 6.0 * mspd,
    crit: Math.min(0.85, 0.05 + luk * PER_POINT.lukCrit + pas.crit + aff.crit + (wt.crit || 0) + (wu.acc || 0) * UP_PT.accCrit),
    critMul: 1.5 + luk * PER_POINT.lukMul + (wu.acc || 0) * UP_PT.accMul,
    critPow: 1.5 + dex * PER_POINT.dexPow + pas.critDmg + aff.critDmg + (wt.critDmg || 0),
    weak: 1.2 + dex * PER_POINT.dexWeak, drop: luk * PER_POINT.lukDrop,
    interrupt: Math.min(0.6, (wu.heavy || 0) * UP_PT.heavyInt + (wt.poise || 1) * 0.02 - 0.02), defBreak: Math.min(0.5, (wu.heavy || 0) * UP_PT.heavyBrk),
    dmgTaken, dodgeMul, staCost, armHeavy: ah,
    leech: aff.leech + pas.leech, weapon: w, weapon2: w2, dual: !!w2, itemType, wtype, range: wt.range, arc: wt.arc, wmul: wt.mul, poise: (wt.poise || 1) * (1 + pas.poiseP),
    hasShield: !!shieldItem || !!wt.holy, shield: shieldItem, holy: !!wt.holy, cdr: Math.min(0.5, aff.cdr + pas.cdr),
    parryWin: 0.22 * (1 + pas.parryWin), guard: wt.holy ? 1 : guard, guardSta: (1.7 - guard) * (1 - pas.guardSta), parryHeal: pas.parryHeal, parryDmg: pas.parryDmg,
    lastStand: pas.lastStand > 0, combo: 4, finisher: pas.combo4 > 0 ? 0.3 : 0, dodgeCrit: pas.dodgeCrit > 0, iframe: 0.24 + pas.iframe,
    potion: 1 + pas.potion, regen: pas.regen, valor: pas.valor > 0,
    maxSta: Math.round(staMax), staRegen, staFull: STA.delay + staMax / staRegen,
    // stamina: attacks cost a little (more with a heavier weapon); overloaded (v5), one swing takes at least half the stamina
    // and stamina keeps draining. (armour weight raises every cost: staCost, applied where stamina is spent)
    atkSta: over > 0 ? Math.max((3 + ww * 0.025) * (1.5 + over), staMax * Math.min(1, 0.5 + over)) : 3 + ww * 0.025, staDrain: over > 0 ? 2 + over * 20 : 0,
  };
}
// returns number of levels gained
export function addExp(save, n) {
  save.exp += n; let gained = 0;
  while (save.level < MAX_LEVEL && save.exp >= expToNext(save.level)) { save.exp -= expToNext(save.level); save.level++; save.statPoints += 3; save.skillPoints += 1; gained++; }
  if (save.level >= MAX_LEVEL) save.exp = 0; // EXP past the level cap is not kept
  return gained;
}
// 体術 (v0.13): learnt all at once from the master: its five plain blows, and two skill slots for them (v0.16); forgotten (old
// saves, developer mode) with the points an old save had spent on it given back (returns how many)
export function learnMartial(save, floor) { if (martialOn(save)) return false; save.martial = { at: Date.now(), floor }; save.skills = { ...save.skills, ...baseSkills(save) }; save.skillSet = fitSlots(save); return true; }
// the kicks and the passives beyond the plain blows (gone in v0.16): away with them, and the points they cost come back (returns how many)
function dropOldMartial(save) { let n = 0; const S = save.skills || {}; for (const id in OLD_MART_COST) if (S[id] !== undefined) { n += (S[id] || 0) * OLD_MART_COST[id]; delete S[id]; } save.skillPoints = (save.skillPoints || 0) + n; return n; }
export function forgetMartial(save) {
  const n = dropOldMartial(save), S = save.skills || {}, of = (id) => !!(SKILL_BY_ID[id] && SKILL_BY_ID[id].tree === MARTIAL); for (const id of Object.keys(S)) if (of(id)) delete S[id];
  save.martial = null; save.skillSet = fitSlots(save, (save.skillSet || []).map((id) => (id && of(id) ? null : id))); return n;
}
// a unique skill taken away (v0.15.1: an old save that holds two; developer mode), with the points spent on its tree given back
// (returns how many). 二刀流: the left hand is empty again. 神聖剣: the set goes with it, and another weapon is taken in hand
export function forgetUnique(save, id) {
  if (!uniqueOn(save, id)) return 0; const u = UNIQUES.find((q) => q.id === id), of = (k) => !!(SKILL_BY_ID[k] && SKILL_BY_ID[k].tree === u.tree), S = save.skills || {}, E = save.equipped; let n = 0;
  for (const k of Object.keys(S)) if (of(k)) { if (SKILL_BY_ID[k].type !== 'root') n += (S[k] || 0) * (SKILL_BY_ID[k].cost || 0); delete S[k]; }
  save.skillPoints = (save.skillPoints || 0) + n; save.skillSet = (save.skillSet || []).map((k) => (k && of(k) ? null : k)); delete save.uniques[id];
  if (id === 'dual') E.weapon2 = null;
  if (id === 'holy') {
    const W = save.gear.filter((g) => g.wtype === 'holy').map((g) => g.uid), inHand = W.includes(E.weapon); save.gear = save.gear.filter((g) => !W.includes(g.uid));
    if (inHand) { let o = save.gear.filter((g) => g.slot === 'weapon').sort((a, b) => b.atk - a.atk)[0]; if (!o) { o = genEquipment(Math.max(1, save.floor || 1), 'weapon', 50, undefined, 'sword'); save.gear.push(o); } E.weapon = o.uid; }
  }
  return n;
}
export function skillUnlocked(save, id) { return rankOf(save, id) > 0; }
export function canLearn(save, s) {
  if (s.base || (s.wt === MARTIAL && !martialOn(save))) return false; // (taught by the master, not bought)
  const r = rankOf(save, s.id); if (r >= s.max) return false; if (save.skillPoints < s.cost) return false;
  if (s.lv && save.level < s.lv) return false;
  return reqMet(save, s);
}
