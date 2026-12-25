// Character & creature catalogue (all original designs). Builds PuppetTypes lazily and caches them.
import { BODY } from '../art/biped.js';
import { buildHumanoid } from '../model/humanoid.js';
import { buildQuad, buildBlob, buildFlyer, buildDragon } from '../model/creatures3d.js';
const bipedDef = (name, sp) => buildHumanoid(name, sp);
const quadDef = (name, sp) => buildQuad(name, sp);
const blobDef = (name, sp) => buildBlob(name, sp);
const flyerDef = (name, sp) => buildFlyer(name, sp);
const dragonDef = (name, sp) => buildDragon(name, sp);
const PuppetType = function (t) { return t; };
import { hueShift, shadeOf, lightOf, mixHex } from '../core/util.js';
import { gradeOf, armorKind, HOLY_TINT, HOLY_SHIELD } from './items.js';

export const HAIR_COLORS = [
  { name: '黒', c: '#3a3446' }, { name: '栗色', c: '#7a4a32' }, { name: '金', c: '#f0c862' },
  { name: '銀', c: '#d9dde6' }, { name: '紅', c: '#d2453f' }, { name: '蒼', c: '#4a78d0' },
];
export const COAT_COLORS = [
  { name: '夜藍', c: '#2f4a8a' }, { name: '深紅', c: '#a83a3a' }, { name: '森緑', c: '#2f7a52' }, { name: '白銀', c: '#e8ecf2' }, { name: '漆黒', c: '#2e2a36' },
];
export const EYE_COLORS = ['#3a6fc4', '#3d9a6a', '#b0603a', '#8a4fc0', '#c23a52', '#26222b'];

export const RARITY_GLOW = ['', '#9ef0a0', '#8fd0ff', '#d59bff', '#ffd36b'];
export const RARITY_METAL = ['#cfd8e3', '#d8e6dc', '#cfe3f5', '#e2d6f2', '#f5e7c4'];

// weapon look derived from an equipment item (7 player weapon types)
export function weaponLook(item) {
  const holy = !!(item && item.wtype === 'holy'), wt = holy ? 'sword' : (item && item.wtype) || 'sword'; // (神聖剣: its sword, white and gold)
  const r = item ? gradeOf(item) : 0; // v5: look follows the floor grade (or the named set), not a rarity
  const base = { type: wt, tier: r, metal: RARITY_METAL[r], glow: RARITY_GLOW[r] || undefined, hilt: ['#9a7a4a', '#b99a4a', '#5f8fd0', '#9a5fd0', '#e0b040'][r], grip: '#4b3428', gem: r >= 2 ? RARITY_GLOW[r] : undefined, guard: r >= 3 ? 'wing' : undefined };
  base.len = { sword: 0.74, dagger: 0.36, great: 1.0, katana: 0.84, rapier: 0.84, mace: 0.56, spear: 1.05 }[wt] + Math.min(0.05, r * 0.012);
  if (wt === 'great') base.width = 0.08;
  if (wt === 'spear') { base.shaft = ['#8a5a36', '#7a6a4a', '#4a5a7a', '#5a3a6a', '#8a6a2a'][r]; base.tassel = ['#c0453a', '#3a9a5a', '#3a6ac0', '#8a3ac0', '#e0b040'][r]; }
  if (wt === 'mace') base.shaft = '#6a4a32';
  if (item && item.tint) Object.assign(base, item.tint); // named gear (v4.2) has its own colours
  if (holy) Object.assign(base, HOLY_TINT, { tier: 4, holy: true });
  return base;
}
const RCOL = ['#9aa3ad', '#8fb59a', '#7fa6d8', '#a98ad8', '#e8c462'];
const dim = (c) => mixHex(c, '#2a2230', 0.15); // the darker plates (a shade that keeps the metal's own hue)
// equipment visuals for head / body / arms / hands / legs / shield
export function equipLook(gear) {
  const e = {};
  const col = (it, i) => it.color || RCOL[gradeOf(it)];
  if (gear.head) e.head = { kind: gear.head.look || ['cap', 'cap', 'circlet', 'helm', 'helm'][gradeOf(gear.head)], color: col(gear.head), trim: gradeOf(gear.head) >= 3 ? '#e8c462' : undefined, gem: RARITY_GLOW[gradeOf(gear.head)] || '#8fd0ff', tier: gradeOf(gear.head) };
  if (gear.body && armorKind(gear.body) === 'metal') e.body = { plate: col(gear.body), tier: gradeOf(gear.body), gem: RARITY_GLOW[gradeOf(gear.body)] || undefined }; // v0.5.2: plates only on metal armour
  if (gear.arms) e.arms = { pauldron: col(gear.arms), bracer: dim(col(gear.arms)), tier: gradeOf(gear.arms), gem: RARITY_GLOW[gradeOf(gear.arms)] || undefined };
  if (gear.hands) e.hands = { color: dim(col(gear.hands)), cuff: col(gear.hands), tier: gradeOf(gear.hands) };
  if (gear.legs && armorKind(gear.legs) === 'metal') e.legs = { greave: col(gear.legs), tier: gradeOf(gear.legs), gem: RARITY_GLOW[gradeOf(gear.legs)] || undefined };
  if (gear.shield) e.shield = { type: gear.shield.look || ['round', 'round', 'kite', 'kite', 'tower'][gradeOf(gear.shield)], color: gear.shield.color || ['#6a4a32', '#4a6a4a', '#2f4a8a', '#5a3a7a', '#f0e6d0'][gradeOf(gear.shield)], metal: RCOL[gradeOf(gear.shield)], gem: gradeOf(gear.shield) >= 3 ? RARITY_GLOW[gradeOf(gear.shield)] : undefined, tier: gradeOf(gear.shield) };
  return e;
}
// v0.5.2: the clothes are the armour. Body: cloth = the coat (in the colour picked at creation), leather = a leather
// jerkin, metal = the coat under a breastplate; legs: cloth = trousers and shoes, leather = trousers and boots, metal =
// boots with greaves. With nothing in the body / legs slot the character is in plain underwear (undershirt / shorts,
// bare arms and feet). A gear object without a 'body' / 'legs' key (previews, companions) wears the starting clothes.
const coatBorder = (c) => (parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16) > 540 ? '#5b6c98' : '#f0e8d8'); // the broad edge of the coat: ivory, on light coats slate blue
// v0.9.2: what is worn with each coat: trousers, boots and their cuffs, leather, the shoulder plates, the skirt and a clear accent
const SCHEMES = {
  '#2f4a8a': { pants: '#dfe0ea', tights: '#3b4066', boots: '#454a72', cuff: '#eef0f6', leather: '#5b4650', plate: '#dfe6f2', skirt: '#e9ecf5', accent: '#6fcbe6' },
  '#a83a3a': { pants: '#4a4660', tights: '#3e3a52', boots: '#5a3a42', cuff: '#efe4d2', leather: '#54404a', plate: '#e6dccb', skirt: '#4c4766', accent: '#f0bc58' },
  '#2f7a52': { pants: '#e6dfcc', tights: '#3d4a48', boots: '#6a4f3e', cuff: '#efe6d0', leather: '#5e4838', plate: '#e3dcc4', skirt: '#efe8d4', accent: '#f0c25a' },
  '#e8ecf2': { pants: '#4a5684', tights: '#3c4570', boots: '#dfe4ee', cuff: '#5b6c98', leather: '#50486a', plate: '#c9d6ea', skirt: '#5468a4', accent: '#6fd2d8' },
  '#2e2a36': { pants: '#6a6680', tights: '#38343f', boots: '#3a3446', cuff: '#a8404c', leather: '#443a48', plate: '#cfd0dc', skirt: '#a8404c', accent: '#e06a72' },
};
const SKIN_C = '#ffe6d6', UNDER = '#d4dbe4', SHORTS = '#4c5468'; // undershirt (light grey) and shorts (slate)
export function playerSpec(app, gear = {}) {
  const coat = app.coat || COAT_COLORS[0].c;
  const body = gear.body; const tier = body ? Math.min(4, gradeOf(body)) : -1;
  const bodyKind = 'body' in gear ? (body ? armorKind(body) : null) : 'cloth', legsKind = 'legs' in gear ? (gear.legs ? armorKind(gear.legs) : null) : 'leather';
  const S = SCHEMES[coat] || SCHEMES[COAT_COLORS[0].c];
  let outfit = { type: 'coat', main: coat, sub: '#f1ece2', trim: tier >= 3 ? '#f2cf6a' : '#d6b25a', belt: S.leather, coatTail: true, tailLen: 0.44, glove: shadeOf(S.leather, 0.08), cuff: coatBorder(coat), strap: shadeOf(S.leather, 0.1), pouch: S.leather, guard: S.plate, guardM: 'metal', border: coatBorder(coat), gem: S.accent };
  const skirted = app.female && bodyKind === 'cloth'; if (skirted) Object.assign(outfit, { skirt: S.skirt, skirtLen: 0.285, skirtTrim: coat });
  if (bodyKind === 'leather') outfit = { type: 'leather', main: shadeOf(coat, 0.18), trim: tier >= 3 ? '#f2cf6a' : '#c8a050', strap: '#3a2a20', belt: '#4a3222', glove: '#4e3a30', bracer: '#5a3f2e', scarf: lightOf(coat, 0.35) };
  if (!bodyKind) outfit = { type: 'under', main: UNDER, sleeve: SKIN_C, bareArms: true, belt: false, pouch: false };
  const legs = legsKind === 'cloth' ? { pants: skirted ? S.tights : mixHex(S.pants, '#7a7090', 0.25), boots: S.leather, shoes: true, stripe: skirted ? undefined : coat } : legsKind ? { pants: skirted ? S.tights : S.pants, boots: S.boots, cuff: S.cuff, stripe: skirted ? undefined : coat } : { pants: SKIN_C, boots: SKIN_C, bare: true, shorts: SHORTS };
  const twoHanded = ['great', 'spear', 'katana'].includes(gear.weapon && gear.weapon.wtype) || !!gear.weapon2; // (二刀流: no shield)
  const holy = !!(gear.weapon && gear.weapon.wtype === 'holy'); // 神聖剣: the set's own shield
  const onBack = String(gear.sheathPos || '').startsWith('back') || ['great', 'spear', 'katana'].includes(gear.weapon && gear.weapon.wtype), halfCape = bodyKind === 'cloth' && !skirted && !onBack && !gear.arms; // (nothing hangs over a blade on the back)
  const eq = equipLook({ ...gear, shield: holy ? HOLY_SHIELD : twoHanded ? null : gear.shield });
  return {
    body: BODY[app.female ? 'female' : 'hero'], female: !!app.female, skin: SKIN_C,
    hair: { style: app.hair || 'spiky', color: app.hairColor || HAIR_COLORS[0].c }, eyes: app.eyes || EYE_COLORS[0], hairTie: '#e04a5a',
    outfit, legs, equip: eq,
    weapon: weaponLook(gear.weapon), weapon2: gear.weapon2 ? weaponLook(gear.weapon2) : undefined, sheath: true, sheathPos: gear.sheathPos, cape: tier >= 4 ? { color: shadeOf(coat, 0.1), lining: '#f2cf6a', len: 0.72, w: 0.14 } : halfCape ? { half: true, color: mixHex(coat, coatBorder(coat), 0.06), lining: '#d6b25a', inner: S.accent, len: 0.36 } : null,
  };
}

const SPECS = {
  // ---------------- NPCs
  mira: () => ({ body: BODY.female, female: true, hair: { style: 'bob', color: '#5cc9b4' }, eyes: '#2f8f7f', hairpin: '#ffcf5a', outfit: { type: 'uniform', main: '#3d5a9a', sub: '#ffffff', trim: '#e0b040', skirt: '#2f467a', skirtLen: 0.24, skirtTrim: '#e0b040' }, legs: { pants: '#35385a', boots: '#4a4a72', cuff: '#eef0f6' } }),
  garrd: () => ({ body: BODY.burly, hair: { style: 'bald', color: '#6a4030' }, beard: '#8a5a3a', eyeStyle: 'stern', eyes: '#5a3a2a', skin: '#f2cdb2', headwear: 'bandana', headwearColor: '#c0453a', outfit: { type: 'apron', main: '#6e8a9a', sub: '#7a5232', pocket: true, sleeve: '#f2cdb2', bareArms: true, gloveHand: true, handColor: '#5a3a2a', bracer: '#3d2c22', pouch: false }, legs: { pants: '#3d3a40', boots: '#3a2a22' }, weapon: { type: 'hammer', len: 0.42, rest: -1.62 } }),
  elna: () => ({ body: BODY.female, female: true, hair: { style: 'long', color: '#c97a3a' }, braid: true, eyes: '#3d9a6a', headwear: 'scarf', headwearColor: '#e7c45a', outfit: { type: 'apron', main: '#8a4f6a', sub: '#f6efe0', skirt: '#8a4f6a', skirtLen: 0.3, skirtTrim: '#f6efe0' }, legs: { pants: '#4a3a50', boots: '#7a5242', cuff: '#f3e8d4' }, mouth: 'grin' }),
  rio: () => ({ body: BODY.hero, hair: { style: 'swept', color: '#d2453f' }, eyes: '#c2832a', eyeStyle: 'stern', mouth: 'grin', outfit: { type: 'leather', main: '#4a5a3a', trim: '#d6b25a', scarf: '#e8e2d0', pauldron: '#9aa6b5', strap: '#4a3438', glove: '#5e4440' }, legs: { pants: '#e2d9c6', boots: '#5e4440', cuff: '#c9b28a', stripe: '#4a5a3a' }, weapon: { type: 'spear', len: 0.9, rest: -1.62, metal: '#d8e2ee', tassel: '#d2453f' }, cape: { color: '#c4473f', len: 0.55, w: 0.12 } }),
  ordo: () => ({ body: BODY.robe, headType: 'hood', hoodColor: '#e9edf5', mask: '#f8f6f0', maskLine: '#d9b24c', outfit: { type: 'robe', main: '#eef0f6', sub: '#1f2440', trim: '#d9b24c', skirtLen: 0.78 }, legs: { pants: '#eef0f6', boots: '#eef0f6' }, cape: { color: '#2a3060', lining: '#d9b24c', len: 1.2, w: 0.2 } }),
  guard: () => ({ body: BODY.hero, helmet: 'great', helmetColor: '#a7b2c0', outfit: { type: 'armor', main: '#9aa6b5', trim: '#d6b25a', tabard: '#2f4a8a', handColor: '#8a95a5', bracer: '#6a7585' }, legs: { pants: '#3a3a48', boots: '#4a4a55', greave: '#a7b2c0' }, weapon: { type: 'spear', len: 0.95, rest: -1.62 }, cape: { color: '#2f4a8a', len: 0.65, w: 0.13 } }),
  // ---------------- humanoid enemies
  bandit: () => ({ body: BODY.hero, headType: 'hood', hoodColor: '#3d3446', scarf: '#2a2230', eyeGlow: '#ff6a5a', outfit: { type: 'leather', main: '#4a3b46', trim: '#9a7a4a', strap: '#2a1f22', belt: '#2a1f22' }, legs: { pants: '#2e2832', boots: '#2a2028' }, weapon: { type: 'dagger', len: 0.36, metal: '#bfc6cf' } }),
  bandit_boss: () => ({ body: BODY.burly, headType: 'hood', hoodColor: '#2a2030', eyeGlow: '#ff4a3a', scarf: '#5a1f2a', outfit: { type: 'leather', main: '#3a2a36', trim: '#c79a3e', pauldron: '#5a4a52', strap: '#1f1618' }, legs: { pants: '#2a2228', boots: '#1f1a20' }, weapon: { type: 'axe', len: 0.7, metal: '#c8ccd2' }, cape: { color: '#5a1f2a', len: 0.7, w: 0.16, tattered: true } }),
  skeleton: () => ({ body: BODY.thin, headType: 'skull', boneColor: '#e9e2cc', eyeGlow: '#7fe3ff', outfit: { type: 'bones', armor: '#7a6a5a' }, legs: { pants: '#000', boots: '#000' }, weapon: { type: 'sword', len: 0.66, metal: '#9a8f86', hilt: '#5a4a3a' }, shield: { color: '#6a4a32', metal: '#7a7a80' } }),
  golem_small: () => ({ body: BODY.golem, headType: 'golem', rock: '#9a8f84', eyeGlow: '#ffb347', outfit: { type: 'rock' }, legs: { pants: '#000', boots: '#000' } }),
  // ---------------- bosses
  golem_boss: () => ({ body: BODY.golem, headType: 'golem', rock: '#a08a72', moss: '#6d9a4a', eyeGlow: '#ff9a3a', outfit: { type: 'rock' }, legs: { pants: '#000', boots: '#000' } }),
  knight_boss: () => ({ body: BODY.knight, helmet: 'great', helmetColor: '#4a4458', visorGlow: '#c77dff', horns: '#2a2232', outfit: { type: 'armor', main: '#3e3850', trim: '#8a6ac0', spikes: '#2a2232', belt: '#2a2232', handColor: '#4a4458', bracer: '#2a2232', sleeve: '#3e3850' }, legs: { pants: '#2a2632', boots: '#2a2632', greave: '#4a4458', thighArmor: '#3e3850' }, weapon: { type: 'cursed', len: 1.05, metal: '#4a4060', hilt: '#2a2232', glow: '#c77dff', grip: '#2a2232' }, cape: { color: '#3a1f4a', lining: '#8a6ac0', len: 0.95, w: 0.2, tattered: true } }),
  ordo_boss: () => ({ body: BODY.knight, helmet: 'great', helmetColor: '#eef0f6', visorGlow: '#ffd36b', plume: '#d9b24c', outfit: { type: 'armor', main: '#e3e6ee', trim: '#d9b24c', tabard: '#1f2440', handColor: '#d8dce6', bracer: '#b9a050' }, legs: { pants: '#2a2f50', boots: '#d8dce6', greave: '#eef0f6' }, weapon: { type: 'great', len: 1.1, metal: '#f5efe0', hilt: '#d9b24c', glow: '#ffd36b' }, cape: { color: '#1f2440', lining: '#d9b24c', len: 1.0, w: 0.2 } }),
};

const QUADS = {
  rabbit: () => ({ kind: 'rabbit', bodyL: 0.5, bodyH: 0.34, legUp: 0.13, legLo: 0.12, legR: 0.04, tailL: 0.1, main: '#efe6d6', belly: '#ffffff', horn: '#e8d39a', eye: '#c23a52', earColor: '#efe6d6', headB: [-0.16, -0.14, 0.22, 0.36] }),
  wolf: () => ({ kind: 'wolf', bodyL: 0.95, bodyH: 0.42, legUp: 0.22, legLo: 0.22, legR: 0.056, tailL: 0.5, tailW: 0.075, main: '#8d95a6', belly: '#d9dde6', dark: '#5f6678', claws: true, headB: [-0.14, -0.2, 0.36, 0.32] }),
  boar: () => ({ kind: 'boar', bodyL: 1.05, bodyH: 0.56, legUp: 0.2, legLo: 0.18, legR: 0.06, tailL: 0.1, main: '#7a5238', belly: '#a07a58', dark: '#4a3022', tusk: '#f3ead2', headB: [-0.14, -0.16, 0.36, 0.28] }),
  shadow_wolf: () => ({ kind: 'wolf', bodyL: 0.95, bodyH: 0.42, legUp: 0.22, legLo: 0.22, legR: 0.056, tailL: 0.52, tailW: 0.08, main: '#4a3e66', belly: '#7a6aa0', dark: '#2a2240', eyeGlow: '#ff5ad0', claws: true, tailTip: '#9a7ad0', headB: [-0.14, -0.2, 0.36, 0.32] }),
  wolf_king: () => ({ kind: 'wolf', bodyL: 1.0, bodyH: 0.44, legUp: 0.24, legLo: 0.23, legR: 0.06, tailL: 0.55, tailW: 0.09, main: '#b7c3d8', belly: '#eef2f8', dark: '#6a7a98', mane: '#e8eef8', eyeGlow: '#ff4a4a', armor: '#c79a3e', scar: true, claws: true, tailTip: '#ffffff', headB: [-0.14, -0.2, 0.36, 0.32] }),
  iron_boar: () => ({ kind: 'boar', bodyL: 1.05, bodyH: 0.56, legUp: 0.2, legLo: 0.18, legR: 0.06, tailL: 0.1, main: '#5a5e6a', belly: '#7a808a', dark: '#2f323a', plates: '#8f98a8', tusk: '#ffe7a0', eyeGlow: '#ffb347', headB: [-0.14, -0.16, 0.36, 0.28] }),
  // floor 50 (v4.2)
  mist_bear: () => ({ kind: 'bear', bodyL: 1.05, bodyH: 0.62, legUp: 0.24, legLo: 0.2, legR: 0.075, tailL: 0.1, headS: 1.25, main: '#e2e8ee', belly: '#f7f9fb', dark: '#a9b5c2', mist: '#ffffff', paw: '#8e9aa8', eyeGlow: '#8fdcff', claws: true }),
  frost_lizard: () => ({ kind: 'lizard', bodyL: 1.0, bodyH: 0.3, legUp: 0.14, legLo: 0.12, legR: 0.045, tailL: 0.9, tailW: 0.09, main: '#6fa6c8', belly: '#d6ecf6', dark: '#3f6f8f', spikes: '#e6f8ff', eyeGlow: '#ffe46b', paw: '#5a8aa8', claws: true }),
};
// dragons (v4.2): the floor-50 guardian and the snowfield's area boss
const DRAGONS = {
  dragon_boss: () => ({ ancient: true, main: '#4e5a6e', belly: '#c4b083', dark: '#2e3646', horn: '#efe4c8', spine: '#d8c89a', membrane: '#7a3a3a', eyeGlow: '#ffcf4a' }),
  ice_dragon: () => ({ main: '#cfe3f2', belly: '#eef8ff', dark: '#7fa3c4', horn: '#ffffff', membrane: '#9fcfee', eyeGlow: '#7ff0ff', crystal: '#9fe6ff', core: '#5ad8ff', neckL: 0.6, tailL: 1.7, wing: 1.45 }),
};
const BLOBS = {
  slime: () => ({ main: '#7fd36a', leaf: '#4f9a3a', r: 0.34 }),
  slime_blue: () => ({ main: '#6ab8f0', leaf: '#3a8a6a', r: 0.34 }),
  slime_red: () => ({ main: '#f07a6a', leaf: '#9a4a3a', r: 0.36, angry: true }),
  slime_king: () => ({ main: '#ffcf5a', crown: '#f5d36b', r: 0.4, core: '#ff9a3a', angry: true }),
  snow_slime: () => ({ main: '#cfe6f6', crystal: '#9fe0ff', r: 0.36 }),
};
const FLYERS = {
  bat: () => ({ kind: 'bat', main: '#6a4a8a', belly: '#9a7ab0', wingColor: '#4a3266', membrane: '#7a5a9a', r: 0.2, wing: 0.42, hover: 1.4, eyeGlow: '#ffe46b' }),
  fire_bat: () => ({ kind: 'bat', main: '#9a3a3a', belly: '#d07a5a', wingColor: '#5a2222', membrane: '#c05a3a', r: 0.2, wing: 0.42, hover: 1.4, eyeGlow: '#fff06b' }),
  wisp: () => ({ kind: 'wisp', main: '#9fe0ff', glow: 'rgba(120,210,255,0.55)', r: 0.24, hover: 1.25 }),
  wisp_dark: () => ({ kind: 'wisp', main: '#c49aff', glow: 'rgba(190,120,255,0.55)', r: 0.24, hover: 1.25 }),
  frost_owl: () => ({ kind: 'owl', main: '#dbe6ef', belly: '#f6f9fc', wingColor: '#aebfd2', tuft: '#c4d2e0', beak: '#d8b25a', eyeGlow: '#8fe8ff', r: 0.24, wing: 0.52, hover: 1.5 }),
  silver_elemental: () => ({ kind: 'crystal', main: '#c9d3e2', core: '#8fd8ff', r: 0.28, hover: 1.45 }),
};

const cache = new Map();
import { PPU } from '../art/paint.js';
// scale > 1 bakes the puppet at a higher texture density with thinner relative lines, so large monsters keep
// the same on-screen resolution and outline weight as everyone else.
function applyScale(def, scale) { if (scale && scale !== 1) { def.ppu = Math.round(PPU * Math.min(scale, 2.6)); def.lineScale = 1 / scale; } return def; }
export function getType(id, extra, scale = 1) {
  const key = (extra ? id + JSON.stringify(extra) : id) + '@s' + scale;
  if (cache.has(key)) return cache.get(key);
  let def;
  if (SPECS[id]) def = bipedDef(id, { ...SPECS[id](), ...(extra || {}) });
  else if (QUADS[id]) def = quadDef(id, { ...QUADS[id](), ...(extra || {}) });
  else if (BLOBS[id]) def = blobDef(id, { ...BLOBS[id](), ...(extra || {}) });
  else if (FLYERS[id]) def = flyerDef(id, { ...FLYERS[id](), ...(extra || {}) });
  else if (DRAGONS[id]) def = dragonDef(id, { ...DRAGONS[id](), ...(extra || {}) });
  else throw new Error('unknown cast ' + id);
  const t = new PuppetType(applyScale(def, scale));
  cache.set(key, t);
  return t;
}
// palette-shifted variants for procedural floors
export function variantType(id, hue, key, scale = 1) {
  const k = id + '@' + key + '@s' + scale;
  if (cache.has(k)) return cache.get(k);
  const src = SPECS[id] || QUADS[id] || BLOBS[id] || FLYERS[id] || DRAGONS[id];
  const sp = src();
  const shift = (o) => { for (const kk in o) { const v = o[kk]; if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) && !['eye', 'skin'].includes(kk)) o[kk] = hueShift(v, hue, 0.02, 0); else if (v && typeof v === 'object' && !Array.isArray(v)) shift(v); } };
  shift(sp);
  const def = SPECS[id] ? bipedDef(k, sp) : QUADS[id] ? quadDef(k, sp) : BLOBS[id] ? blobDef(k, sp) : DRAGONS[id] ? dragonDef(k, sp) : flyerDef(k, sp);
  const t = new PuppetType(applyScale(def, scale));
  cache.set(k, t);
  return t;
}
export function gearKey(gear) { return Object.keys(gear).sort().map((k) => (typeof gear[k] === 'string' ? k + gear[k] : gear[k] ? k + gear[k].uid + gradeOf(gear[k]) : '')).join('|'); } // (sheathPos: a string)
export function playerType(app, gear) {
  const key = 'player:' + JSON.stringify(app) + ':' + gearKey(gear);
  if (cache.has(key)) return cache.get(key);
  const t = new PuppetType(bipedDef('player', playerSpec(app, gear)));
  cache.set(key, t);
  return t;
}
// random townsfolk / other "players" for the online atmosphere
// civ (v2.9): townsfolk who work in the kingdom (no weapon) dressed for the job: 'cook' | 'baker' | 'clerk' | 'driver'
const CIV = {
  cook: { outfit: { type: 'apron', main: '#7a5a3a', sub: '#f6efe0', pocket: true }, headwear: 'bandana', headwearColor: '#f6efe0' },
  baker: { outfit: { type: 'apron', main: '#c87a4a', sub: '#fff6e6' }, headwear: 'scarf', headwearColor: '#fff2d0' },
  clerk: { outfit: { type: 'uniform', main: '#3a3f6a', sub: '#f4f0e6', trim: '#e0b040' } },
  driver: { outfit: { type: 'leather', main: '#6a4a2a', trim: '#c8a050', scarf: '#c0453a' } },
};
export function townsfolkType(seed, civ) {
  const k = 'folk' + seed + (civ ? ':' + civ : '');
  if (cache.has(k)) return cache.get(k);
  const r = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const fem = r(2) === 1;
  const styles = fem ? ['pony', 'bob', 'long'] : ['spiky', 'swept', 'bob'];
  const coats = ['#2f4a8a', '#a83a3a', '#2f7a52', '#6a4a8a', '#8a6a3a', '#3a6a7a', '#7a3a5a'];
  const wtypes = ['sword', 'spear', 'staff', 'rapier', 'katana', 'mace', 'dagger', 'great'];
  const wt = wtypes[r(wtypes.length)];
  const sp = {
    body: BODY[fem ? 'female' : 'hero'], female: fem, hair: { style: styles[r(3)], color: HAIR_COLORS[r(6)].c }, eyes: EYE_COLORS[r(EYE_COLORS.length)],
    outfit: r(3) === 0 ? { type: 'leather', main: coats[r(7)], trim: '#d6b25a', scarf: r(2) ? '#e8e2d0' : undefined } : { type: 'coat', main: coats[r(7)], sub: '#efe9dc', trim: '#d6b25a', coatTail: r(2) === 1, tailLen: 0.38 },
    legs: { pants: ['#453d58', '#e0d8c8', '#3d4a68'][r(3)], boots: ['#6a4a40', '#4a4258'][r(2)] },
    weapon: wt === 'staff' ? { type: 'staff', len: 0.9, gem: '#7fd6ff' } : { type: wt }, sheath: true,
    shield: r(3) === 0 && ['sword', 'mace', 'dagger'].includes(wt) ? { type: r(2) ? 'round' : 'kite', color: coats[r(7)], metal: '#a9b0bb' } : undefined,
    mouth: r(3) === 0 ? 'grin' : undefined,
  };
  if (sp.outfit.type === 'coat') { // (v0.9.2: turned-back cuffs and pale borders like the player's; a pleated skirt, dark or pale)
    const o = sp.outfit, bor = coatBorder(o.main); Object.assign(o, { cuff: bor, border: bor, belt: '#5b4650', pouch: '#5b4650', glove: '#54404a', gem: ['#6fcbe6', '#f0bc58', '#e06a72'][r(3)] }); sp.legs.cuff = bor;
    if (fem && r(2)) { Object.assign(o, { skirt: r(2) ? '#ece6da' : mixHex(shadeOf(o.main, 0.3), '#4a4766', 0.5), skirtLen: 0.27, skirtTrim: o.main }); sp.legs.pants = '#403a56'; } else sp.legs.stripe = o.main;
  }
  if (civ && CIV[civ]) { delete sp.weapon; delete sp.shield; delete sp.sheath; Object.assign(sp, CIV[civ]); if (fem && civ !== 'driver') { sp.outfit = { ...sp.outfit, skirt: sp.outfit.main, skirtLen: 0.28 }; } }
  const t = new PuppetType(bipedDef(k, sp));
  cache.set(k, t);
  return t;
}
export const CAST_IDS = [...Object.keys(SPECS), ...Object.keys(QUADS), ...Object.keys(BLOBS), ...Object.keys(FLYERS), ...Object.keys(DRAGONS)];
void lightOf;
// portraits use the same 3D models (rendered by the portrait renderer)
export function portraitType(id) { return getType(SPECS[id] || QUADS[id] || BLOBS[id] || FLYERS[id] || DRAGONS[id] ? id : 'mira'); }
export function playerPortraitType(app, gear = {}) { return playerType(app, gear); }
