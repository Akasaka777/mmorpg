// Levels: the level cap, the EXP table, what one defeated enemy is worth, the level of each floor and defence scaling.
// Everything up to Lv22 (the story floors 1-3) keeps its original balance; above it the curves continue smoothly to Lv99.
export const MAX_LEVEL = 99;

// EXP to the next level: 150 at Lv1 and 2,000,000 at Lv98, about 10.3% more every level (rounded to 3 figures)
const EXP_R = Math.pow(2000000 / 150, 1 / 97);
const sig3 = (x) => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 2)); return Math.round(x / p) * p; };
const EXP_TABLE = Array.from({ length: MAX_LEVEL + 1 }, (_, lv) => (lv < 1 ? 0 : sig3(150 * Math.pow(EXP_R, lv - 1))));
export const expToNext = (lv) => EXP_TABLE[Math.max(1, Math.min(MAX_LEVEL, Math.floor(lv)))];
// total EXP from Lv1 to the start of lv
export const expTotal = (lv) => { let s = 0; for (let i = 1; i < Math.min(lv, MAX_LEVEL); i++) s += EXP_TABLE[i]; return s; };

// how many same-level enemies a level takes: ~3 at Lv1 rising to ~6.4 at Lv22, then 6% more per level, so the higher
// floors ask for more fighting per level while one enemy is still worth more than one a level below
export function killsPerLevel(lv) {
  const k = 3 + 3.6 * (1 - Math.exp(-(Math.min(lv, 22) - 1) / 8));
  return lv <= 22 ? k : k * Math.pow(1.06, lv - 22);
}
export const killExp = (lv) => expToNext(lv) / killsPerLevel(lv);

// level of the generated floors (4-100): climbs quickly after the story and slows towards the top (floor 100: Lv91,
// its guardian Lv99). Floors 1-3 are hand-authored (Lv1-22).
export const floorLv0 = (n) => Math.min(91, Math.round(21 + Math.log(1 + 0.6 * (n - 4)) / Math.log(1.06)));
// equipment strength of a floor in "story floor" units (floors 1-3 as before, then 7 levels per unit)
export const gearFloor = (n) => (n <= 3 ? n : 3 + (floorLv0(n) - 14) / 7);

// defence: damage x K / (K + def). K grows with the attacker's level above Lv22 (60 below, as before), so defence stays
// worth having at every level without making a high-level character untouchable
export const defK = (lv) => 60 * Math.max(1, (1 + 0.12 * ((lv || 1) - 1)) / (1 + 0.12 * 21));
export const mitigate = (dmg, def, lv) => { const k = defK(lv); return (dmg * k) / (k + Math.max(0, def || 0)); };
// enemies above the story levels also grow in toughness and strength by tier (x: levels above 22)
export const ENEMY_GROWTH = { hp: 0.012, atk: 0.016 };
