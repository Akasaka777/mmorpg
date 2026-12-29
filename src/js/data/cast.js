// Character & creature catalogue (all original designs). Builds PuppetTypes lazily and caches them.
import { BODY } from '../art/biped.js';
import { buildHumanoid } from '../model/humanoid.js';
import { buildAvatar } from '../model/avatar/index.js';
import { buildQuad, buildBlob, buildFlyer, buildDragon } from '../model/creatures3d.js';
import { buildBull, buildGoat, buildBeetle, buildDuck } from '../model/cattle.js';
import { buildDeer, buildSquirrel, buildSpider, buildSnake, buildPixie } from '../model/woodland.js';
import { buildTree, buildVine } from '../model/treefolk.js';
const bipedDef = (name, sp) => (sp.parts ? buildAvatar(name, sp) : buildHumanoid(name, sp)); // (people: avatars of nine parts; bone men and golems: the old builder)
const quadDef = (name, sp) => ({ bull: buildBull, goat: buildGoat, beetle: buildBeetle, deer: buildDeer, squirrel: buildSquirrel, spider: buildSpider, snake: buildSnake, tree: buildTree, vine: buildVine }[sp.kind] || buildQuad)(name, sp);
const blobDef = (name, sp) => buildBlob(name, sp);
const flyerDef = (name, sp) => ({ duck: buildDuck, pixie: buildPixie }[sp.kind] || buildFlyer)(name, sp);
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
const RCOL = ['#9aa3ad', '#8fb59a', '#7fa6d8', '#a98ad8', '#e8c462'], RTRIM = ['#c9a86a', '#d6b25a', '#dfe6f0', '#e8c462', '#fff0c0'];
const steelOf = (it) => (it.color ? mixHex('#d3dbe6', it.color, 0.5) : mixHex('#c6cfdb', RCOL[gradeOf(it)], [0.1, 0.3, 0.34, 0.34, 0.42][gradeOf(it)])); // plates: steel, tinted by the grade or the named set
export function shieldLook(sh) { return { type: sh.look || ['round', 'round', 'kite', 'kite', 'tower'][gradeOf(sh)], color: sh.color || ['#6a4a32', '#4a6a4a', '#2f4a8a', '#5a3a7a', '#f0e6d0'][gradeOf(sh)], metal: sh.rim || RCOL[gradeOf(sh)], gem: gradeOf(sh) >= 3 ? RARITY_GLOW[gradeOf(sh)] : undefined, tier: gradeOf(sh) }; }
// v0.10: what is worn makes the avatar. Upper body, lower body, hands and feet each come in cloth, leather and metal
// (items.js: armorKind), the head has a circlet or a helm; a slot with nothing in it shows the underwear and the skin. A gear object without the key (previews,
// companions) wears the starting clothes.
const coatBorder = (c) => (parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16) > 540 ? '#4c5c8c' : '#f0e8d8'); // the broad edge of the coat: ivory, on light coats slate blue
// what is worn with each coat: the shirt under it, trousers, boots and their cuffs, leather, tights and skirt, a clear accent
const SCHEMES = {
  '#2f4a8a': { inner: '#39405f', pants: '#dfe0ea', tights: '#3b4066', boots: '#5a4a5c', leather: '#5b4650', skirt: '#e9ecf5', accent: '#6fcbe6' },
  '#a83a3a': { inner: '#3e3a52', pants: '#4a4660', tights: '#3e3a52', boots: '#5a3a42', leather: '#54404a', skirt: '#4c4766', accent: '#f0bc58' },
  '#2f7a52': { inner: '#34403e', pants: '#e6dfcc', tights: '#3d4a48', boots: '#6a4f3e', leather: '#5e4838', skirt: '#efe8d4', accent: '#f0c25a' },
  '#e8ecf2': { inner: '#39456e', pants: '#4a5684', tights: '#3c4570', boots: '#6a5a68', leather: '#50486a', skirt: '#5468a4', accent: '#6fd2d8' },
  '#2e2a36': { inner: '#5a2c3a', pants: '#6a6680', tights: '#38343f', boots: '#3a3446', leather: '#443a48', skirt: '#a8404c', accent: '#e06a72' },
};
const SKIN_C = '#ffe6d6';
export function playerSpec(app, gear = {}) {
  const coat = app.coat || COAT_COLORS[0].c, S = SCHEMES[coat] || SCHEMES[COAT_COLORS[0].c], fem = !!app.female, border = coatBorder(coat);
  const kindOf = (slot, def) => (slot in gear ? (gear[slot] ? armorKind(gear[slot]) : null) : def), gr = (it) => (it ? gradeOf(it) : 0), G = gear, trim = (it) => (it && it.color ? mixHex(it.color, '#ffe9b0', 0.35) : RTRIM[gr(it)]);
  const uk = kindOf('body', 'cloth'), lk = kindOf('lower', 'cloth'), hk = kindOf('hands', 'body' in gear ? null : 'leather'), fk = kindOf('feet', 'leather'), ug = gr(G.body), tint = (it, base, k = 0.3) => (it && it.color ? mixHex(base, it.color, 0.55) : gr(it) ? mixHex(base, RCOL[gr(it)], k) : base);
  const own = (it) => (it && it.color ? { c: it.color, c2: coatBorder(it.color) } : {}); // (v0.11: a named garment of cloth has its own colours)
  const deco = G.body && G.body.look, upper = deco === 'jinbaori' || deco === 'tabard' ? { k: deco, c: G.body.color, met: trim(G.body) } : uk === 'cloth' ? { k: 'jacket', met: trim(G.body), ...own(G.body) } : uk === 'leather' ? { k: 'jerkin', c: tint(G.body, mixHex('#7d5238', coat, 0.22), 0.16), sh: '#efe8da', both: ug >= 3, met: trim(G.body), guard: ug >= 2 && deco !== 'bark' ? steelOf(G.body) : undefined, deco, ...(deco === 'corset' ? { sh: '#3a2c3c' } : deco === 'bark' ? { sh: '#e9e3c4', lea: '#5f7d3a' } : {}) } : uk ? { k: 'plate', plate: steelOf(G.body), ptrim: trim(G.body), tier: ug, gem: RARITY_GLOW[ug] || undefined, deco, ...(deco === 'lamellar' ? { c: '#c99a2e', c2: '#7a2f2a' } : deco === 'domaru' ? { c: '#e9eef0', c2: '#3f8fb8' } : {}) } : null;
  const kilt = G.lower && G.lower.look === 'kilt', lower = lk === 'cloth' ? (fem || kilt ? { k: 'skirt', skirt: kilt ? G.lower.color : tint(G.lower, S.skirt, 0.18), tights: S.tights, strim: kilt ? ({ '#4a3350': '#c79a4c', '#dcb23c': '#8a3a2e', '#93ab62': '#5f4426' }[G.lower.color] || '#f3e2a2') : G.lower && G.lower.color ? '#efe2bc' : coat } : { k: 'trousers', leg: tint(G.lower, S.pants, 0.18) }) : lk === 'leather' ? { k: 'breeches', leg: S.tights, legl: tint(G.lower, S.leather, 0.2), met: trim(G.lower) } : lk ? { k: G.lower && G.lower.look === 'kusazuri' ? 'kusazuri' : 'cuisses', plate: steelOf(G.lower), ptrim: trim(G.lower), leg: G.lower && G.lower.look === 'haidate' ? '#2c2532' : S.tights, tier: gr(G.lower), deco: G.lower && G.lower.look } : null;
  const hands = hk === 'cloth' ? { k: 'cloth', c: tint(G.hands, border, 0.25), met: trim(G.hands) } : hk === 'leather' ? { k: 'gloves', glove: tint(G.hands, shadeOf(S.leather, 0.06), 0.2), met: trim(G.hands) } : hk ? { k: 'gauntlets', plate: steelOf(G.hands), ptrim: trim(G.hands), tier: gr(G.hands) } : null;
  const feet = G.feet && G.feet.look === 'kyahan' ? { k: 'shoes', boot: '#35506e', wrap: G.feet.color, lea: '#2f6a9a', top: 0.12 } : G.feet && G.feet.look === 'sandal' ? { k: 'shoes', boot: G.feet.color, wrap: '#e6d9bd', met: trim(G.feet) } : fk === 'cloth' ? { k: 'shoes', boot: tint(G.feet, S.leather, 0.2), wrap: '#ded6c6', socks: fem, strim: coat } : fk === 'leather' ? { k: 'boots', boot: tint(G.feet, S.boots, 0.16), met: trim(G.feet) } : fk ? { k: 'greaves', plate: steelOf(G.feet), ptrim: trim(G.feet), tier: gr(G.feet) } : null;
  const hl = G.head && G.head.look, hat = !G.head ? null : hl === 'satyr' ? { k: 'helm', c: steelOf(G.head), trim: trim(G.head), tier: gr(G.head), horns: '#e9d8b4' } : hl && hl !== 'helm' ? { deco: hl, k: 'circlet', c: G.head.color ? mixHex(G.head.color, '#e8c462', 0.4) : RTRIM[Math.max(1, gr(G.head))], gem: RARITY_GLOW[gr(G.head)] || '#8fd0ff' } : { k: 'helm', c: steelOf(G.head), trim: trim(G.head), tier: gr(G.head), plume: gr(G.head) >= 3 ? coat : undefined };
  const twoHanded = ['great', 'spear', 'katana'].includes(G.weapon && G.weapon.wtype) || !!G.weapon2, holy = !!(G.weapon && G.weapon.wtype === 'holy'); // (二刀流: no shield; 神聖剣: the set's own shield)
  const onBack = String(G.sheathPos || '').startsWith('back') || twoHanded, sh = holy ? HOLY_SHIELD : twoHanded ? null : G.shield, acc = [];
  if (uk || lk) acc.push({ k: 'belt', pouch: uk !== 'metal' });
  if (ug >= 4) acc.push({ k: 'cape', c: shadeOf(coat, 0.1), trim: '#e8c462', len: 0.72, w: 0.14 }); else if (ug === 3 && !onBack && uk !== 'metal') acc.push({ k: 'cape', half: true, c: mixHex(coat, border, 0.06), trim: '#d6b25a', inner: S.accent, len: 0.36 }); // (nothing hangs over a blade on the back)
  return {
    body: BODY[fem ? 'female' : 'hero'], female: fem, skin: SKIN_C, texture: 'main', pal: { c: coat, c2: border, in: S.inner, leg: S.pants, boot: S.boots, lea: S.leather, met: '#d6b25a', glove: S.leather, gem: S.accent, skirt: S.skirt, tights: S.tights, strim: coat },
    parts: { hair: { style: app.hair || 'spiky', color: app.hairColor || HAIR_COLORS[0].c, tie: '#e04a5a' }, face: { eyes: app.eyes || EYE_COLORS[0] }, upper, lower, hands, feet, hat, acc },
    weapon: weaponLook(G.weapon), weapon2: G.weapon2 ? weaponLook(G.weapon2) : undefined, shield: sh ? shieldLook(sh) : undefined, sheath: true, sheathPos: G.sheathPos,
  };
}

// the people of the story: face, hair, the five garments and what they carry; pal = the colours their clothes share
const WHO = (body, pal, parts, o = {}) => ({ body: BODY[body], female: body === 'female', skin: o.skin || SKIN_C, pal: { lea: '#5b4650', met: '#d6b25a', ...pal }, parts: { ...parts, face: { eyes: '#3a6fc4', ...parts.face } }, ...o });
const PEOPLE = {
  mira: () => WHO('female', { c: '#3d5a9a', c2: '#e0b040', sh: '#f6f3ea', skirt: '#2f467a', strim: '#e0b040', tights: '#35385a', boot: '#4a4460' }, { hair: { style: 'bob', color: '#5cc9b4' }, face: { eyes: '#2f8f7f' }, upper: { k: 'tunic', vest: true, tie: '#c4473f' }, lower: { k: 'skirt' }, feet: { k: 'shoes', socks: true, wrap: '#f0ece2', strim: '#3d5a9a' }, acc: [{ k: 'hairpin', c: '#ffcf5a' }] }),
  garrd: () => WHO('burly', { c: '#6e8a9a', c2: '#dfe4e6', lea: '#4b3428', leg: '#3d3a40', boot: '#3a2a22', glove: '#5a3a2a' }, { hair: { style: 'bald', color: '#6a4030' }, face: { style: 'stern', eyes: '#5a3a2a', beard: '#8a5a3a' }, hat: { k: 'bandana', c: '#c0453a' }, upper: { k: 'tunic', short: true, lace: true, neck: false }, lower: { k: 'trousers' }, hands: { k: 'gloves' }, feet: { k: 'boots' }, acc: [{ k: 'apron', c: '#7a5232', pocket: true }, { k: 'belt', pouch: false }] }, { skin: '#f2cdb2', weapon: { type: 'hammer', len: 0.42, rest: -1.62 } }),
  elna: () => WHO('female', { c: '#8a4f6a', c2: '#f6efe0', skirt: '#8a4f6a', strim: '#f6efe0', tights: '#4a3a50', boot: '#7a5242' }, { hair: { style: 'long', color: '#c97a3a', braid: true }, face: { eyes: '#3d9a6a', mouth: 'grin' }, hat: { k: 'kerchief', c: '#e7c45a', c2: '#fff6dc' }, upper: { k: 'tunic', short: true }, lower: { k: 'long' }, feet: { k: 'shoes' }, acc: [{ k: 'apron', c: '#f6efe0', trim: '#e7c45a', bib: true }] }),
  rio: () => WHO('hero', { c: '#4a5a3a', c2: '#d6b25a', leg: '#e2d9c6', boot: '#5e4440', lea: '#4a3438', glove: '#5e4440', guard: '#9aa6b5' }, { hair: { style: 'swept', color: '#d2453f' }, face: { eyes: '#c2832a', style: 'stern', mouth: 'grin' }, upper: { k: 'jerkin', sh: '#e8e2d0', both: true }, lower: { k: 'breeches', leg: '#e2d9c6', legl: '#6a4c44' }, hands: { k: 'gloves' }, feet: { k: 'boots' }, acc: [{ k: 'belt' }, { k: 'scarf', c: '#c4473f' }, { k: 'cape', c: '#c4473f', len: 0.55, w: 0.12 }] }, { weapon: { type: 'spear', len: 0.9, rest: -1.62, metal: '#d8e2ee', tassel: '#d2453f' } }),
  ordo: () => WHO('robe', { c: '#eef0f6', c2: '#1f2440', met: '#d9b24c', boot: '#3a3a56' }, { hair: null, hat: { k: 'hood', c: '#e9edf5', trim: '#d9b24c', mask: '#f8f6f0', line: '#d9b24c' }, upper: { k: 'robe' }, feet: { k: 'shoes', wrap: '#3a3a56' }, acc: [{ k: 'cape', c: '#2a3060', trim: '#d9b24c', len: 1.1, w: 0.2 }] }),
  // the master of 体術 (v0.13; on floor 3): white hair and beard, a short-sleeved training coat, bound hands and shins
  haku: () => WHO('hero', { c: '#e9e4d6', c2: '#8a3a34', leg: '#3a4254', boot: '#4a4048', lea: '#2e2a34', met: '#b8a878', glove: '#e2dccb' }, { hair: { style: 'swept', color: '#e4e6ec' }, face: { style: 'stern', eyes: '#6a5030', beard: '#eceef2' }, hat: { k: 'bandana', c: '#8a3a34' }, upper: { k: 'tunic', short: true, lace: true, neck: false }, lower: { k: 'trousers' }, hands: { k: 'gloves' }, feet: { k: 'shoes', wrap: '#e2dccb' }, acc: [{ k: 'belt', pouch: false }] }, { skin: '#efc8a8' }),
  guard: () => WHO('hero', { c: '#2f4a8a', c2: '#dfe4ee', in: '#33384e', leg: '#3a3a48', boot: '#4a4a55', plate: '#a7b2c0', glove: '#3e3a48' }, { hair: { style: 'swept', color: '#3a3446' }, hat: { k: 'great', c: '#a7b2c0' }, upper: { k: 'plate', tabard: '#2f4a8a', tier: 2 }, lower: { k: 'cuisses' }, hands: { k: 'gauntlets' }, feet: { k: 'greaves' }, acc: [{ k: 'belt', pouch: false }, { k: 'cape', c: '#2f4a8a', trim: '#d6b25a', len: 0.65, w: 0.13 }] }, { weapon: { type: 'spear', len: 0.95, rest: -1.62 } }),
  // ---------------- enemies
  bandit: () => WHO('hero', { c: '#4a3b46', c2: '#9a7a4a', sh: '#5f4d58', leg: '#2e2832', lea: '#33262a', met: '#9a7a4a', boot: '#2f242c', glove: '#33262a' }, { hair: null, hat: { k: 'hood', c: '#3d3446', scarf: '#6a2a35', glow: '#ff6a5a' }, upper: { k: 'jerkin', long: true }, lower: { k: 'breeches', legl: '#3d3036' }, hands: { k: 'gloves' }, feet: { k: 'shoes', wrap: '#5a4e52' }, acc: [{ k: 'belt' }, { k: 'sling' }] }, { weapon: { type: 'dagger', len: 0.36, metal: '#bfc6cf' } }),
  bandit_boss: () => WHO('burly', { c: '#3a2a36', c2: '#c79a3e', sh: '#4a3a44', leg: '#2a2228', lea: '#2a1c20', met: '#c79a3e', boot: '#2a1f26', glove: '#2a1c20', guard: '#6a5a62' }, { hair: null, hat: { k: 'hood', c: '#2a2030', trim: '#c79a3e', scarf: '#5a1f2a', glow: '#ff4a3a' }, upper: { k: 'jerkin', long: true, both: true }, lower: { k: 'breeches', legl: '#3a2c32' }, hands: { k: 'gloves' }, feet: { k: 'boots' }, acc: [{ k: 'belt' }, { k: 'sling' }, { k: 'cape', c: '#5a1f2a', trim: '#c79a3e', len: 0.7, w: 0.16, tattered: true }] }, { weapon: { type: 'axe', len: 0.7, metal: '#c8ccd2' } }),
  knight_boss: () => WHO('knight', { c: '#2a2632', c2: '#8a6ac0', in: '#1f1a28', leg: '#2a2632', boot: '#2a2632', lea: '#2a2232', met: '#8a6ac0', plate: '#57506a', ptrim: '#8a6ac0', glove: '#2a2232', gem: '#c77dff' }, { hair: null, hat: { k: 'great', c: '#57506a', glow: '#c77dff', horns: '#2a2232' }, upper: { k: 'plate', tier: 3, big: true, spikes: '#2a2232' }, lower: { k: 'cuisses', tier: 3 }, hands: { k: 'gauntlets', tier: 3 }, feet: { k: 'greaves', tier: 3 }, acc: [{ k: 'belt', pouch: false }, { k: 'cape', c: '#3a1f4a', trim: '#8a6ac0', len: 0.95, w: 0.2, tattered: true }] }, { texture: 'main', weapon: { type: 'cursed', len: 1.05, metal: '#4a4060', hilt: '#2a2232', glow: '#c77dff', grip: '#2a2232' } }),
  ordo_boss: () => WHO('knight', { c: '#2a2f50', c2: '#d9b24c', in: '#1f2440', leg: '#2a2f50', boot: '#d8dce6', lea: '#3a3a56', met: '#d9b24c', plate: '#e6e9f1', ptrim: '#d9b24c', glove: '#3a3a56', gem: '#ffd36b' }, { hair: null, hat: { k: 'great', c: '#eef0f6', glow: '#ffd36b', plume: '#d9b24c' }, upper: { k: 'plate', tier: 3, big: true, tabard: '#1f2440' }, lower: { k: 'cuisses', tier: 3 }, hands: { k: 'gauntlets', tier: 3 }, feet: { k: 'greaves', tier: 3 }, acc: [{ k: 'belt', pouch: false }, { k: 'cape', c: '#1f2440', trim: '#d9b24c', len: 1.0, w: 0.2 }] }, { texture: 'main', weapon: { type: 'great', len: 1.1, metal: '#f5efe0', hilt: '#d9b24c', glow: '#ffd36b' } }),
  // the hunter in the wood of floor 3 (v0.18): a cloak of fallen leaves, the skull of a stag for a mask, a longbow and a hunting knife
  forest_hunter: () => WHO('hero', { c: '#4f5a34', c2: '#b08a4a', sh: '#6a5a3e', leg: '#4a4030', lea: '#4a3524', met: '#b08a4a', boot: '#3f2f22', glove: '#4a3524', guard: '#7a5a34' }, { hair: null, hat: { k: 'skull', c: '#5d5a34', trim: '#8a6a34', bone: '#e8dec6', eyes: '#6dff62' }, upper: { k: 'jerkin', long: true, both: true }, lower: { k: 'breeches', legl: '#5a4632' }, hands: { k: 'gloves' }, feet: { k: 'boots' }, acc: [{ k: 'belt', pouch: true }, { k: 'sling' }, { k: 'cape', c: '#7a5a2c', trim: '#5f6a2c', len: 0.94, w: 0.2, tattered: true, leaves: ['#a8642a', '#c98a34', '#8a7a34', '#b5522a', '#d9a544', '#7d8a3a', '#96502a'] }] }, { texture: 'main', weapon: { type: 'dagger', len: 0.4, metal: '#c4ccd0', hilt: '#c9a56a', grip: '#5a3c26' }, weapon2: { type: 'bow', wood: '#6b4a2c', pale: '#c9a56a', glow: '#9dff7a' } }),
  // the warden before the doors of floor 2 (v0.15): a giant of a herdsman under a horned helm
  horn_keeper: () => WHO('burly', { c: '#5a3a2c', c2: '#c79a3e', in: '#3a2a24', sh: '#6a4a38', leg: '#4a3a34', lea: '#3f2a22', met: '#c79a3e', boot: '#3a2822', glove: '#3f2a22', plate: '#6f7682', ptrim: '#c79a3e', gem: '#ff9a3a' }, { hair: null, hat: { k: 'great', c: '#6f7682', glow: '#ff9a3a', horns: '#e9dcc0' }, upper: { k: 'plate', tier: 2, big: true, spikes: '#e9dcc0', tabard: '#7a3a2a' }, lower: { k: 'cuisses', tier: 2 }, hands: { k: 'gauntlets', tier: 2 }, feet: { k: 'greaves', tier: 2 }, acc: [{ k: 'belt', pouch: true }, { k: 'cape', c: '#4a2f28', trim: '#c79a3e', len: 0.8 }] }, { texture: 'main', weapon: { type: 'maul', len: 0.95, metal: '#7d8490', hilt: '#c79a3e', grip: '#5a3a2a' } }),
};
const SPECS = {
  ...PEOPLE,
  skeleton: () => ({ body: BODY.thin, headType: 'skull', boneColor: '#e9e2cc', eyeGlow: '#7fe3ff', outfit: { type: 'bones', armor: '#7a6a5a' }, legs: { pants: '#000', boots: '#000' }, weapon: { type: 'sword', len: 0.66, metal: '#9a8f86', hilt: '#5a4a3a' }, shield: { color: '#6a4a32', metal: '#7a7a80' } }),
  golem_small: () => ({ body: BODY.golem, headType: 'golem', rock: '#9a8f84', eyeGlow: '#ffb347', outfit: { type: 'rock' }, legs: { pants: '#000', boots: '#000' } }),
  // floor 2 (v0.15)
  hay_golem: () => ({ body: BODY.hay, headType: 'none', outfit: { type: 'hay' }, straw: '#d8b255', rope: '#8a5530', eyeGlow: '#ff9a3a' }),
  taurgan: () => ({ body: BODY.taur, headType: 'none', outfit: { type: 'taur' }, main: '#4a3230', belly: '#7a5648', dark: '#1f1518', hide: '#8a5a46', eyeGlow: '#ff4a2a', snout: '#5a3a3c', horn: '#efe0bc', hornTip: '#8a2a20', horns: [0.34, 0.27, 0.2, 0.045], noseRing: '#c79a3e', iron: '#5f6672', gold: '#c79a3e', cloth: '#7a2a28', weapon: { type: 'greataxe', len: 1.1, metal: '#9aa2ae', hilt: '#c79a3e', shaft: '#4e3426', glow: '#ff6a3a', grip: '#5a2a22' } }),
  // floor 3 (v0.18)
  trentis: () => ({ body: BODY.stump, headType: 'none', outfit: { type: 'stump' }, main: '#9a7148', dark: '#6b4a30', cut: '#ecd29a', leaf: '#7fc04a', eyeGlow: '#ffe07a' }),
  heart_treant: () => ({ body: BODY.treant, headType: 'none', outfit: { type: 'treant' }, main: '#7d5a3c', dark: '#573b28', heart: '#cfa062', gold: '#ffc83a', eyeGlow: '#ffd24a' }),
  golem_boss: () => ({ body: BODY.golem, headType: 'golem', rock: '#a08a72', moss: '#6d9a4a', eyeGlow: '#ff9a3a', outfit: { type: 'rock' }, legs: { pants: '#000', boots: '#000' } }),
};

const QUADS = {
  rabbit: () => ({ kind: 'rabbit', bodyL: 0.5, bodyH: 0.34, legUp: 0.13, legLo: 0.12, legR: 0.04, tailL: 0.1, main: '#efe6d6', belly: '#ffffff', horn: '#e8d39a', eye: '#c23a52', earColor: '#efe6d6', headB: [-0.16, -0.14, 0.22, 0.36] }),
  wolf: () => ({ kind: 'wolf', bodyL: 0.95, bodyH: 0.42, legUp: 0.22, legLo: 0.22, legR: 0.056, tailL: 0.5, tailW: 0.075, main: '#8d95a6', belly: '#d9dde6', dark: '#5f6678', claws: true, headB: [-0.14, -0.2, 0.36, 0.32] }),
  boar: () => ({ kind: 'boar', bodyL: 1.05, bodyH: 0.56, legUp: 0.2, legLo: 0.18, legR: 0.06, tailL: 0.1, main: '#7a5238', belly: '#a07a58', dark: '#4a3022', tusk: '#f3ead2', headB: [-0.14, -0.16, 0.36, 0.28] }),
  shadow_wolf: () => ({ kind: 'wolf', bodyL: 0.95, bodyH: 0.42, legUp: 0.22, legLo: 0.22, legR: 0.056, tailL: 0.52, tailW: 0.08, main: '#4a3e66', belly: '#7a6aa0', dark: '#2a2240', eyeGlow: '#ff5ad0', claws: true, tailTip: '#9a7ad0', headB: [-0.14, -0.2, 0.36, 0.32] }),
  wolf_king: () => ({ kind: 'wolf', bodyL: 1.0, bodyH: 0.44, legUp: 0.24, legLo: 0.23, legR: 0.06, tailL: 0.55, tailW: 0.09, main: '#b7c3d8', belly: '#eef2f8', dark: '#6a7a98', mane: '#e8eef8', eyeGlow: '#ff4a4a', armor: '#c79a3e', scar: true, claws: true, tailTip: '#ffffff', headB: [-0.14, -0.2, 0.36, 0.32] }),
  iron_boar: () => ({ kind: 'boar', bodyL: 1.05, bodyH: 0.56, legUp: 0.2, legLo: 0.18, legR: 0.06, tailL: 0.1, main: '#5a5e6a', belly: '#7a808a', dark: '#2f323a', plates: '#8f98a8', tusk: '#ffe7a0', eyeGlow: '#ffb347', headB: [-0.14, -0.16, 0.36, 0.28] }),
  // floor 1 (v0.11): the beasts of 牙鳴りの草原
  grass_rabbit: () => ({ kind: 'rabbit', bodyL: 0.5, bodyH: 0.34, legUp: 0.13, legLo: 0.12, legR: 0.04, tailL: 0.1, main: '#d3d8a4', belly: '#fbfaea', eye: '#4a7a2c', earColor: '#c3d08c', leafEars: '#8cc957', headLeaf: '#7fbf4c', headFlower: '#ffffff', grass: ['#7fbf4c', '#9ad464', '#68a83e'], grassN: [7, 0.105, 0.0085], grassA: 1.5 }),
  horn_rat: () => ({ kind: 'rat', bodyL: 0.46, bodyH: 0.27, legUp: 0.09, legLo: 0.085, legR: 0.032, tailL: 0.62, tailW: 0.026, main: '#a08468', belly: '#eadcc2', dark: '#6c5342', horn: '#f1e6c6', skin: '#d99e96', eyeGlow: '#ff6a4a', headS: 1.12 }),
  bite_wolf: () => ({ kind: 'wolf', bodyL: 0.95, bodyH: 0.42, legUp: 0.22, legLo: 0.22, legR: 0.056, tailL: 0.5, tailW: 0.075, headS: 1.14, main: '#ab9464', belly: '#ebe0bc', dark: '#6f6438', eyeGlow: '#ffc93a', claws: true, sabre: 0.085, grass: ['#86b64a', '#a4c862', '#6d9a3c'], grassN: [5, 0.12, 0.008], grassA: 1.0, grassB: 4 }),
  green_boar: () => ({ kind: 'boar', bodyL: 1.05, bodyH: 0.58, legUp: 0.2, legLo: 0.18, legR: 0.064, tailL: 0.1, main: '#6f7f45', belly: '#b3b27c', dark: '#3f5428', tusk: '#f4ead0', snout: '#d49a80', eyeGlow: '#ffd84a', moss: '#6fa03c', vine: '#4e7a30', grass: ['#7fbf4c', '#98d060', '#5f9a3a'], grassN: [13, 0.21, 0.013], grassA: 0.7, grassB: 6, blooms: ['#ffffff', '#ffd85a', '#ff9ab0'], bloomAt: [[0.32, 0.75, 0.05, 0], [0.2, -0.7, 0.044, 1], [0.02, 0.62, 0.05, 2], [-0.12, -0.85, 0.05, 0], [-0.3, 0.7, 0.042, 1], [-0.34, -0.55, 0.044, 2]] }),
  meadow_wolf: () => ({ kind: 'wolf', bodyL: 1.0, bodyH: 0.43, legUp: 0.25, legLo: 0.24, legR: 0.056, tailL: 0.62, tailW: 0.092, main: '#e6e8c6', belly: '#fffdf0', dark: '#9cbc68', mane: '#b4d678', eyeGlow: '#5fd07a', claws: true, tailTip: '#ffe07a', grass: ['#9ad464', '#b8e07c', '#7fbf4c'], grassN: [9, 0.17, 0.011], grassA: 0.8, grassB: 5, garland: ['#ffffff', '#ffd85a', '#ffb0c4'] }),
  galvorg: () => ({ kind: 'wolf', bodyL: 1.04, bodyH: 0.48, legUp: 0.25, legLo: 0.24, legR: 0.07, tailL: 0.6, tailW: 0.1, headS: 1.16, main: '#5a6072', belly: '#a9afbd', dark: '#2c2f3e', mane: '#3a3e50', eyeGlow: '#ff4a3a', scar: true, claws: true, tailTip: '#d8dce6', sabre: 0.16, fangC: '#fff8e2', bones: '#efe5cc', boneH: 1.1, streak: '#dfe3ec' }),
  // the labyrinth of floor 1 (v0.14), and the cubs that ウルフ・オブ・メドウ calls
  dart_mole: () => ({ kind: 'mole', bodyL: 0.66, bodyH: 0.42, width: 0.42, legUp: 0.1, legLo: 0.09, legR: 0.05, headS: 1.12, main: '#6a5a62', belly: '#9c8a86', dark: '#4a3f4a', skin: '#e2a398', mud: '#8a6a48', eyeGlow: '#ff9a4a' }),
  ritter_pup: () => ({ kind: 'wolf', bodyL: 0.52, bodyH: 0.27, legUp: 0.11, legLo: 0.11, legR: 0.038, tailL: 0.28, tailW: 0.05, headS: 0.86, main: '#9c8672', belly: '#efe2cc', dark: '#66544a', eyeGlow: '#ffb03a', claws: true, tailTip: '#f4ead8' }),
  den_wolf: () => ({ kind: 'wolf', bodyL: 0.96, bodyH: 0.43, legUp: 0.21, legLo: 0.21, legR: 0.06, tailL: 0.48, tailW: 0.08, headS: 1.16, main: '#7c6a5a', belly: '#b7a48c', dark: '#4c3f38', eyeGlow: '#ff7a3a', claws: true, sabre: 0.075, fangC: '#d9c79a', mud: '#8a6a44', scar: true }),
  barrow_rat: () => ({ kind: 'rat', bodyL: 0.5, bodyH: 0.29, legUp: 0.09, legLo: 0.085, legR: 0.034, tailL: 0.7, tailW: 0.028, main: '#6e6a72', belly: '#b9b0ac', dark: '#44414c', skin: '#c98f92', eyeGlow: '#ff5a5a', headS: 1.18 }),
  fang_guard: () => ({ kind: 'wolf', bodyL: 1.02, bodyH: 0.46, legUp: 0.24, legLo: 0.23, legR: 0.066, tailL: 0.56, tailW: 0.09, headS: 1.18, main: '#767c8c', belly: '#c3c6cf', dark: '#3c4050', mane: '#565c70', eyeGlow: '#ff6a3a', claws: true, scar: true, sabre: 0.2, fangC: '#fff4d6', bones: '#efe5cc', boneH: 0.7, tailTip: '#d8dce6' }),
  meadow_cub: () => ({ kind: 'wolf', bodyL: 0.52, bodyH: 0.27, legUp: 0.12, legLo: 0.12, legR: 0.036, tailL: 0.32, tailW: 0.055, headS: 0.86, main: '#dfe3b8', belly: '#fffdf0', dark: '#a2be70', eyeGlow: '#6fd87a', claws: true, tailTip: '#ffe07a', grass: ['#9ad464', '#b8e07c', '#7fbf4c'], grassN: [4, 0.09, 0.008], grassA: 0.8, grassB: 4 }),
  // floor 2 (v0.15): the cattle of 荒角の牧草地, the round beetles and the moles of its earth
  stomp_bull: () => ({ kind: 'bull', bodyL: 1.18, bodyH: 0.6, legUp: 0.24, legLo: 0.24, legR: 0.066, tailL: 0.62, headS: 1.08, main: '#7a4632', belly: '#a87a58', dark: '#3a2422', eyeGlow: '#ff8a3a', snout: '#c98f88', horns: [0.24, 0.15, 0.2, 0.033], shag: 0.8, noseRing: '#d8b25a', blaze: '#e9dcc6' }),
  milk_goat: () => ({ kind: 'goat', bodyL: 0.78, bodyH: 0.4, legUp: 0.19, legLo: 0.19, legR: 0.041, headS: 1.16, main: '#f4efe4', belly: '#fffdf6', dark: '#cdbfa8', snout: '#eab0a8', horn: '#c9b48c', cans: '#b9c2cc', eyeGlow: '#ffb84a', socks: '#d9ccb6' }),
  beetlass: () => ({ kind: 'beetle', bodyL: 0.78, bodyH: 0.36, width: 0.56, legUp: 0.17, legLo: 0.14, legR: 0.029, tailL: 0.1, main: '#3f7a5a', dark: '#2a2f3a', spot: '#e0b850', rim: '#c79a3e', horn: '#d8b878', sheen: '#c8ffd8', eyeGlow: '#ffd24a', belly: '#5a5048' }),
  claw_mole: () => ({ kind: 'mole', bodyL: 0.8, bodyH: 0.5, width: 0.5, legUp: 0.125, legLo: 0.115, legR: 0.062, headS: 1.3, main: '#8a5f48', belly: '#c49a78', dark: '#5a3a30', skin: '#e6a898', mud: '#9a7446', eyeGlow: '#ffc04a', clawK: 1.75, clawC: '#c9d2de' }),
  pen_bull: () => ({ kind: 'bull', bodyL: 1.2, bodyH: 0.62, legUp: 0.23, legLo: 0.23, legR: 0.07, tailL: 0.6, headS: 1.12, main: '#4a4a55', belly: '#6f6c74', dark: '#25242e', eyeGlow: '#ff5a3a', snout: '#8a6a70', horns: [0.27, 0.17, 0.2, 0.036], shag: 0.7, hornChain: true, chains: true, shackle: true, yoke: '#8a5f3c', iron: '#8a8f9a', noseRing: '#8a8f9a' }),
  chain_goat: () => ({ kind: 'goat', bodyL: 0.84, bodyH: 0.43, legUp: 0.2, legLo: 0.2, legR: 0.045, headS: 1.2, main: '#6a6472', belly: '#8f8894', dark: '#3c3844', snout: '#9a7a80', horn: '#a08a6a', hornT: 1.25, hornR: 0.105, curl: 1.3, irons: true, iron: '#8a8f9a', eyeGlow: '#ff6a4a', face: '#2f2c38', saddle: '#4a4552' }),
  // its area bosses, the bulls of タウルガン's herd and what he turns into
  raging_bull: () => ({ kind: 'bull', bodyL: 1.24, bodyH: 0.68, legUp: 0.24, legLo: 0.24, legR: 0.076, tailL: 0.66, headS: 1.16, main: '#8a2f26', belly: '#b5583e', dark: '#33161a', eyeGlow: '#ffd03a', snout: '#7a3a38', horn: '#f1e2c0', hornTip: '#5a2420', horns: [0.36, 0.26, 0.24, 0.044], shag: 1.35, scar: true, crack: '#ff7a2a', noseRing: '#e0b040' }),
  horn_crusher: () => ({ kind: 'bull', bodyL: 1.26, bodyH: 0.7, legUp: 0.23, legLo: 0.23, legR: 0.08, tailL: 0.6, headS: 1.2, main: '#5a5c66', belly: '#84858c', dark: '#2a2c36', eyeGlow: '#ff4a3a', snout: '#6a5a60', horn: '#d8cbb0', horns: [0.4, 0.06, 0.32, 0.05], hornRings: [0.22, 0.44], iron: '#474d58', brow: '#6a717e', collar: '#8a919e', shag: 0.9, scar: true, stones: '#8f8a80', shod: true, hoofK: 1.1 }),
  herd_bull: () => ({ kind: 'bull', bodyL: 1.2, bodyH: 0.62, legUp: 0.24, legLo: 0.24, legR: 0.068, tailL: 0.6, headS: 1.1, main: '#5a3a30', belly: '#8a6650', dark: '#2a1c1e', eyeGlow: '#ff6a3a', horns: [0.28, 0.17, 0.2, 0.035], shag: 0.9 }),
  taurgan_beast: () => ({ kind: 'bull', bodyL: 1.28, bodyH: 0.72, legUp: 0.26, legLo: 0.26, legR: 0.082, tailL: 0.7, headS: 1.2, main: '#4a3230', belly: '#7a5648', dark: '#1f1518', eyeGlow: '#ff3a2a', snout: '#5a3a3c', horn: '#efe0bc', hornTip: '#8a2a20', horns: [0.4, 0.3, 0.3, 0.05], shag: 1.5, scar: true, crack: '#ff4a2a', chains: true, iron: '#5f6672', shod: true, noseRing: '#c79a3e', collar: '#7d8490' }),
  // floor 3 (v0.18): the beasts of 樹王の森, and those that are rooted there
  moss_deer: () => ({ kind: 'deer', bodyL: 0.84, bodyH: 0.36, legUp: 0.33, legLo: 0.34, legR: 0.027, width: 0.25, headS: 1.1, neckH: 0.36, neckK: 1.7, main: '#b08a5e', belly: '#efe2c4', dark: '#7a5a3e', moss: ['#7da23c', '#98ba50', '#628a34'], antler: '#c0a878', eyeGlow: '#c8f07a' }),
  nuts_squirrel: () => ({ kind: 'squirrel', bodyL: 0.28, bodyH: 0.19, width: 0.17, legUp: 0.06, legLo: 0.065, legR: 0.02, headS: 1.12, tailL: 0.34, tailW: 0.062, main: '#c4552e', belly: '#fff1da', dark: '#8f3a22', eyeGlow: '#ffb03a' }),
  bark_spider: () => ({ kind: 'spider', bodyL: 0.84, bodyH: 0.3, width: 0.44, legUp: 0.27, legLo: 0.25, legR: 0.02, main: '#8a6a4c', dark: '#5a4232', belly: '#d8c496', eyeGlow: '#ffa83a' }),
  ring_beetle: () => ({ kind: 'beetle', bodyL: 0.68, bodyH: 0.32, width: 0.5, legUp: 0.15, legLo: 0.13, legR: 0.028, tailL: 0.1, main: '#8a5f3c', dark: '#4a3224', rim: '#6d4a30', rings: '#e2bd80', horn: '#d8b878', sheen: '#ffe2a8', eyeGlow: '#ffb84a', belly: '#6a4c34' }),
  thorn_viper: () => ({ kind: 'snake', len: 1.7, r: 0.052, headS: 1.18, main: '#3f7040', belly: '#d2d99a', dark: '#24492e', thorn: '#d9c98a', eyeGlow: '#ffd23a' }),
  root_snake: () => ({ kind: 'snake', root: true, len: 1.6, r: 0.052, headS: 1.18, main: '#8a6546', belly: '#c4a37a', dark: '#5f4330', eyeGlow: '#a8f07a' }),
  elder_treant: () => ({ kind: 'tree', main: '#86705a', dark: '#594838', leaves: ['#a8b84a', '#c9b04a', '#7f9a3a'], eyeGlow: '#ffc84a' }),
  treant_guardian: () => ({ kind: 'tree', king: true, main: '#7a5a3e', dark: '#513a28', wood: '#6a4a34', gold: '#ffc23a', leaves: ['#7fbf4c', '#a4d860', '#559038'], eyeGlow: '#ffd24a' }),
  bind_vine: () => ({ kind: 'vine', len: 2.4, r: 0.085, main: '#5f8a3c', thorn: '#e8d9a8', bud: '#d8582e' }),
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
  slalim: () => ({ main: '#7fdcc0', leaf: '#6fbb48', r: 0.33, flower: '#ffffff', sprigs: true }), // floor 1 (v0.11)
  sap_slime: () => ({ main: '#f0a838', sap: '#7a5232', r: 0.35 }), // floor 3 (v0.18): amber resin
  snow_slime: () => ({ main: '#cfe6f6', crystal: '#9fe0ff', r: 0.36 }),
};
const FLYERS = {
  bat: () => ({ kind: 'bat', main: '#6a4a8a', belly: '#9a7ab0', wingColor: '#4a3266', membrane: '#7a5a9a', r: 0.2, wing: 0.42, hover: 1.4, eyeGlow: '#ffe46b' }),
  fire_bat: () => ({ kind: 'bat', main: '#9a3a3a', belly: '#d07a5a', wingColor: '#5a2222', membrane: '#c05a3a', r: 0.2, wing: 0.42, hover: 1.4, eyeGlow: '#fff06b' }),
  wisp: () => ({ kind: 'wisp', main: '#9fe0ff', glow: 'rgba(120,210,255,0.55)', r: 0.24, hover: 1.25 }),
  wisp_dark: () => ({ kind: 'wisp', main: '#c49aff', glow: 'rgba(190,120,255,0.55)', r: 0.24, hover: 1.25 }),
  seed_pixie: () => ({ kind: 'pixie', size: 0.36, hover: 1.05, main: '#8fbe50', cap: '#7f5a34', hair: '#d9913e', skin: '#ffe4cc', eyeGlow: '#7ad860' }), // floor 3 (v0.18)
  frost_owl: () => ({ kind: 'owl', main: '#dbe6ef', belly: '#f6f9fc', wingColor: '#aebfd2', tuft: '#c4d2e0', beak: '#d8b25a', eyeGlow: '#8fe8ff', r: 0.24, wing: 0.52, hover: 1.5 }),
  feather_duck: () => ({ kind: 'duck', main: '#b89a78', belly: '#fff6e6', wingColor: '#7a5f4e', headC: '#2f8a62', chest: '#8a4f38', beak: '#f2a431', spec: '#4a86e0', eyeGlow: '#ffd24a', r: 0.23, wing: 0.6, hover: 1.4 }), // floor 2 (v0.15)
  stall_bat: () => ({ kind: 'bat', main: '#5a4238', belly: '#a8866a', wingColor: '#35262a', membrane: '#8a5a48', r: 0.24, wing: 0.54, hover: 1.5, eyeGlow: '#ff5a3a', hooks: '#d8cfc0', bell: '#d8a83a' }),
  leaf_wasp: () => ({ kind: 'wasp', main: '#f2cf4a', dark: '#46552c', leaf: '#8fd05c', eye: '#8a2a34', eyeGlow: '#ff9a6a', sting: '#33291f', r: 0.17, wing: 0.42, hover: 1.35 }), // floor 1 (v0.11)
  silver_elemental: () => ({ kind: 'crystal', main: '#c9d3e2', core: '#8fd8ff', r: 0.28, hover: 1.45 }),
};

const cache = new Map();
// what is no longer in use: townsfolk and the player's earlier looks are dropped, oldest first, once there are more than `n` idle ones
// (each carries a painted picture and three meshes)
function trim(prefix, n) { const idle = []; for (const [k, t] of cache) if (k.startsWith(prefix) && !t.users) idle.push(k); for (const k of idle.slice(0, Math.max(0, idle.length - n))) { cache.get(k).dispose(); cache.delete(k); } }
const recall = (k) => { const t = cache.get(k); cache.delete(k); cache.set(k, t); return t; }; // (used again: the newest)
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
  const shift = (o) => { for (const kk in o) { const v = o[kk]; if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) && !['eye', 'skin'].includes(kk)) o[kk] = hueShift(v, hue, 0.02, 0); else if (v && typeof v === 'object') shift(v); } };
  shift(sp);
  const def = SPECS[id] ? bipedDef(k, sp) : QUADS[id] ? quadDef(k, sp) : BLOBS[id] ? blobDef(k, sp) : DRAGONS[id] ? dragonDef(k, sp) : flyerDef(k, sp);
  const t = new PuppetType(applyScale(def, scale));
  cache.set(k, t);
  return t;
}
export function gearKey(gear) { return Object.keys(gear).sort().map((k) => (typeof gear[k] === 'string' ? k + gear[k] : gear[k] ? k + gear[k].uid + gradeOf(gear[k]) : '')).join('|'); } // (sheathPos: a string)
export function playerType(app, gear) {
  const key = 'player:' + JSON.stringify(app) + ':' + gearKey(gear);
  if (cache.has(key)) return recall(key);
  trim('player:', 4);
  const t = new PuppetType(bipedDef('player', { ...playerSpec(app, gear), fists: true }));
  cache.set(key, t);
  return t;
}
// random townsfolk / other "players" for the online atmosphere
// civ (v2.9): townsfolk who work in the kingdom (no weapon) dressed for the job: 'cook' | 'baker' | 'clerk' | 'driver'
const CIV = {
  cook: () => ({ pal: { c: '#e9e4da', c2: '#c0453a', leg: '#4a4650' }, upper: { k: 'tunic', short: true }, hat: { k: 'bandana', c: '#f6efe0' }, apron: { c: '#7a5a3a', pocket: true, bib: true } }),
  baker: () => ({ pal: { c: '#c87a4a', c2: '#fff6e6', leg: '#5a4a52', skirt: '#a85f3e', strim: '#fff6e6' }, upper: { k: 'tunic', short: true }, hat: { k: 'kerchief', c: '#fff2d0', c2: '#e0a060' }, apron: { c: '#fff6e6', trim: '#c87a4a', bib: true } }),
  clerk: () => ({ pal: { c: '#3a3f6a', c2: '#e0b040', sh: '#f4f0e6', leg: '#3e3f58', skirt: '#33385e', strim: '#e0b040' }, upper: { k: 'tunic', vest: true, tie: '#7a3a4a' } }),
  driver: () => ({ pal: { c: '#6a4a2a', c2: '#c8a050', leg: '#5a5348' }, upper: { k: 'jerkin', sh: '#d9ccb4', guard: false }, lower: { k: 'breeches', legl: '#6a4c34' }, hat: { k: 'brim', c: '#7a5a3a' }, scarf: '#c0453a' }),
};
export function townsfolkType(seed, civ) {
  const k = 'folk' + seed + (civ ? ':' + civ : '');
  if (cache.has(k)) return recall(k);
  trim('folk', 30);
  const r = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); }, of = (l) => l[r(l.length)];
  const fem = r(2) === 1, c = of(['#2f4a8a', '#a83a3a', '#2f7a52', '#6a4a8a', '#8a6a3a', '#3a6a7a', '#7a3a5a', '#4a4f68']), bor = coatBorder(c), lea = of(['#5b4650', '#5e4838', '#4c4048']), wt = of(['sword', 'spear', 'staff', 'rapier', 'katana', 'mace', 'dagger', 'great']), job = civ && CIV[civ] ? CIV[civ]() : null;
  const pal = { c, c2: bor, in: of(['#39405f', '#4a3a4c', '#3a4640']), sh: of(['#f3eee2', '#e6e2ee', '#efe0c8']), leg: of(['#453d58', '#e0d8c8', '#3d4a68', '#6a5a4c']), boot: of(['#6a4a40', '#4a4258', '#5a4a3a']), lea, glove: shadeOf(lea, 0.06), met: of(['#d6b25a', '#c8ccd6']), skirt: of(['#ece6da', mixHex(shadeOf(c, 0.3), '#4a4766', 0.5), c]), strim: bor, tights: of(['#403a56', '#4a4048', '#3a4258']) };
  const hair = { style: of(fem ? ['pony', 'bob', 'long'] : ['spiky', 'swept', 'bob']), color: of(HAIR_COLORS).c }, face = { eyes: of(EYE_COLORS), mouth: r(3) === 0 ? 'grin' : undefined }, kind = r(4), acc = [{ k: 'belt', pouch: r(3) > 0 }];
  let upper = [{ k: 'jacket' }, { k: 'jerkin', c: mixHex('#7a5238', c, 0.35), guard: r(2) ? undefined : false }, { k: 'tunic', short: r(2) === 1, lace: r(2) === 1 }, { k: 'tunic', vest: true, tie: r(2) ? of(['#c4473f', '#3a6fc4', '#e0b040']) : undefined, short: r(2) === 1 }][kind], lower = fem && r(3) ? { k: kind === 2 && r(2) ? 'long' : 'skirt' } : { k: r(3) ? 'trousers' : 'breeches' }, hands = r(3) ? { k: 'gloves' } : null, hat = r(6) === 0 ? { k: of(['cap', 'brim']), c: r(2) ? c : '#7a5a42', c2: bor } : null;
  const feet = r(3) ? { k: 'boots' } : { k: 'shoes', socks: fem, wrap: fem ? '#f0ece2' : '#cfc5b4', strim: c }; if (r(4) === 0) acc.push({ k: 'scarf', c: of(['#c4473f', '#e8e2d0', '#3a6a7a']) }); else if (r(4) === 0) acc.push({ k: 'cape', half: true, c: mixHex(c, bor, 0.08), trim: pal.met, len: 0.34 }); if (r(6) === 0) acc.push({ k: 'glasses' }); if (fem && r(4) === 0) acc.push({ k: 'hairpin', c: of(['#ffcf5a', '#ff9ab0', '#8fd0ff']) });
  if (job) { Object.assign(pal, job.pal); upper = job.upper; hat = job.hat || null; hands = null; lower = job.lower || (fem ? { k: 'long' } : { k: 'trousers' }); acc.length = 1; if (job.apron) acc.push({ k: 'apron', ...job.apron }); if (job.scarf) acc.push({ k: 'scarf', c: job.scarf }); }
  const sp = WHO(fem ? 'female' : 'hero', pal, { hair, face, upper, lower, hands, feet, hat, acc }, job ? { texture: 'folk' } : { texture: 'folk', weapon: wt === 'staff' ? { type: 'staff', len: 0.9, gem: '#7fd6ff' } : { type: wt }, sheath: true, shield: r(3) === 0 && ['sword', 'mace', 'dagger'].includes(wt) ? { type: r(2) ? 'round' : 'kite', color: of([c, '#6a4a32', '#4a6a4a']), metal: '#a9b0bb' } : undefined });
  const t = new PuppetType(bipedDef(k, sp));
  cache.set(k, t);
  return t;
}
export const CAST_IDS = [...Object.keys(SPECS), ...Object.keys(QUADS), ...Object.keys(BLOBS), ...Object.keys(FLYERS), ...Object.keys(DRAGONS)];
void lightOf;
// portraits use the same 3D models (rendered by the portrait renderer)
export function portraitType(id) { return getType(SPECS[id] || QUADS[id] || BLOBS[id] || FLYERS[id] || DRAGONS[id] ? id : 'mira'); }
export function playerPortraitType(app, gear = {}) { return playerType(app, gear); }
