// Skill trees (v2.2): one common tree of passive skills + one tree per weapon type.
// - 共通 (common): six branches of passives around the core node 《剣の心得》.
// - Weapon trees: the root 《〇〇の心得》 in the centre (always owned) and three branches:
//     攻 = three sword skills, 練 = training passive → sword skill → passive, 極 = passives → the ultimate.
// Sword skills ("art" nodes) can be set into the 4 slots whatever weapon is equipped,
// but they only activate while a weapon of their own type (wt) is equipped.
// Weapon passives (nodes with wt) only apply while that weapon type is equipped.
// lv: player level needed to learn. icon: which skill icon drawing to use (defaults to the id).

export const WEAPON_TREES = [
  ['sword', '片手直剣'], ['dagger', '短剣'], ['great', '両手剣'], ['katana', '刀剣'], ['rapier', '細剣'], ['mace', '片手棍'], ['spear', '槍'],
];
export const TREES = [{ id: 'common', label: '共通' }, ...WEAPON_TREES.map(([id, label]) => ({ id, label, weapon: true }))];
export const TREE_BY_ID = Object.fromEntries(TREES.map((t) => [t.id, t]));
export const WT_LABEL = Object.fromEntries(WEAPON_TREES);

// tree layout (in tree units; the view can be zoomed and panned)
export const LAYOUT = {
  common: { size: 780, rad: [0, 128, 232, 330] },
  weapon: { size: 820, rad: [0, 140, 252, 360] },
};
export const treeLayout = (tree) => (tree === 'common' ? LAYOUT.common : LAYOUT.weapon);

export const BRANCHES = [
  { id: 'might', tree: 'common', name: '剛', angle: 0, color: '#ff8a6a' },
  { id: 'tech', tree: 'common', name: '技', angle: 60, color: '#ffd36b' },
  { id: 'swift', tree: 'common', name: '速', angle: 120, color: '#7fe0c0' },
  { id: 'guard', tree: 'common', name: '守', angle: 180, color: '#7fc8ff' },
  { id: 'life', tree: 'common', name: '命', angle: 240, color: '#8fffa0' },
  { id: 'arms', tree: 'common', name: '武', angle: 300, color: '#c58bff' },
];
for (const [wt] of WEAPON_TREES) {
  BRANCHES.push({ id: wt + '_a', tree: wt, name: '攻', angle: 0, color: '#ff9a6a' });
  BRANCHES.push({ id: wt + '_b', tree: wt, name: '練', angle: 120, color: '#7fe0c0' });
  BRANCHES.push({ id: wt + '_c', tree: wt, name: '極', angle: 240, color: '#ffd36b' });
}
export const BRANCH_BY_ID = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

const N = (id, branch, ring, off, o) => ({ id, tree: 'common', branch, ring, off, max: 1, cost: 1, type: 'passive', ...o });
export const SKILLS = [
  { id: 'core', tree: 'common', branch: null, ring: 0, off: 0, type: 'root', name: '剣の心得', max: 1, cost: 0, desc: 'すべての剣技の始まり。共通スキルは、どの武器を装備していても効果がある。' },
  // ---- 剛 (might)
  N('atk_up', 'might', 1, 0, { name: '剛力', max: 3, per: { atkP: 0.05 }, req: ['core'], desc: '攻撃力 +5% / Lv' }),
  N('heavy', 'might', 2, -15, { name: '重撃', max: 2, per: { poiseP: 0.5 }, req: ['atk_up'], desc: '敵の体勢を崩す力 +50% / Lv' }),
  N('atk_up2', 'might', 2, 15, { name: '剛剣', max: 2, per: { atkP: 0.08 }, req: ['atk_up'], desc: '攻撃力 +8% / Lv' }),
  N('might_cap', 'might', 3, 0, { name: '剛の極み', cost: 3, lv: 20, per: { atkP: 0.1 }, req: ['heavy', 'atk_up2'], any: true, icon: 'skyfall', desc: '攻撃力 +10%' }),
  // ---- 技 (tech)
  N('crit_up', 'tech', 1, 0, { name: '見切り', max: 3, per: { crit: 0.04 }, req: ['core'], desc: 'クリティカル率 +4% / Lv' }),
  N('critdmg', 'tech', 2, -15, { name: '急所狙い', max: 2, per: { critDmg: 0.15 }, req: ['crit_up'], desc: 'クリティカル威力 +15% / Lv' }),
  N('dodge_up', 'tech', 2, 15, { name: '見切りの歩法', max: 2, per: { iframe: 0.05 }, req: ['crit_up'], desc: '回避の無敵時間 +0.05秒 / Lv' }),
  N('tech_cap', 'tech', 3, 0, { name: '急所の極意', cost: 3, lv: 20, per: { crit: 0.05, critDmg: 0.2 }, req: ['critdmg', 'dodge_up'], any: true, icon: 'dodge_crit', desc: 'クリティカル率 +5%、クリティカル威力 +20%' }),
  // ---- 速 (swift)
  N('aspd_up', 'swift', 1, 0, { name: '速剣', max: 3, per: { aspd: 0.05 }, req: ['core'], desc: '攻撃速度 +5% / Lv' }),
  N('spd_up', 'swift', 2, -15, { name: '疾走', max: 2, per: { mspd: 0.06 }, req: ['aspd_up'], desc: '移動速度 +6% / Lv' }),
  N('combo4', 'swift', 2, 15, { name: '連撃の心得', cost: 2, per: { combo4: 1 }, req: ['aspd_up'], desc: '通常攻撃4段目の威力 +30%' }),
  N('swift_cap', 'swift', 3, 0, { name: '疾風の極み', cost: 3, lv: 20, per: { aspd: 0.08, mspd: 0.05 }, req: ['spd_up', 'combo4'], any: true, icon: 'gale', desc: '攻撃速度 +8%、移動速度 +5%' }),
  // ---- 守 (guard)
  N('guard_up', 'guard', 1, 0, { name: '鉄壁', max: 2, per: { guard: 0.07 }, req: ['core'], desc: 'ガード時の被ダメージ -7% / Lv' }),
  N('parry_up', 'guard', 2, -15, { name: '受け流しの極意', max: 2, per: { parryWin: 0.35 }, req: ['guard_up'], desc: 'パリィ受付時間 +35% / Lv' }),
  N('parry_heal', 'guard', 2, 15, { name: '返し刃', cost: 2, per: { parryHeal: 0.06, parryDmg: 1 }, req: ['guard_up'], desc: 'パリィ成功でHP6%回復し、敵に反撃ダメージ。' }),
  N('last_stand', 'guard', 3, 0, { name: '不屈', cost: 3, lv: 15, per: { lastStand: 1 }, req: ['parry_up', 'parry_heal'], any: true, desc: '致命傷を一度だけHP1で耐える（60秒毎）。' }),
  // ---- 命 (life)
  N('hp_up', 'life', 1, 0, { name: '頑健', max: 3, per: { hpP: 0.06 }, req: ['core'], desc: '最大HP +6% / Lv' }),
  N('pharma', 'life', 2, -15, { name: '薬学', max: 2, per: { potion: 0.25 }, req: ['hp_up'], desc: '回復薬の効果 +25% / Lv' }),
  N('regen', 'life', 2, 15, { name: '自然治癒', max: 2, per: { regen: 0.006 }, req: ['hp_up'], desc: '戦闘していない時、毎秒HPが0.6%回復 / Lv' }),
  N('valor', 'life', 3, -10, { name: '闘志', cost: 3, lv: 15, per: { valor: 1 }, req: ['pharma'], desc: 'HPが40%以下の時、攻撃力+20%。' }),
  N('leech', 'life', 3, 10, { name: '生命吸収', max: 2, per: { leech: 0.02 }, req: ['regen'], desc: '与ダメージの2%をHPとして吸収 / Lv' }),
  // ---- 武 (arms)
  N('mastery', 'arms', 1, 0, { name: '武器熟練', max: 2, per: { wmul: 0.08 }, req: ['core'], desc: '武器の威力 +8% / Lv' }),
  N('focus', 'arms', 2, -15, { name: '集中', max: 2, per: { cdr: 0.06 }, req: ['mastery'], icon: 'aspd_up', desc: 'ソードスキルの再使用時間 -6% / Lv' }),
  N('tough', 'arms', 2, 15, { name: '鉄の肌', max: 2, per: { hpP: 0.04, guard: 0.03 }, req: ['mastery'], icon: 'guard_up', desc: '最大HP +4%、ガード時の被ダメージ -3% / Lv' }),
  N('arms_cap', 'arms', 3, 0, { name: '万能の才', cost: 3, lv: 20, per: { wmul: 0.1, cdr: 0.05 }, req: ['focus', 'tough'], any: true, icon: 'mastery', desc: '武器の威力 +10%、再使用時間 -5%' }),
];

// ---- weapon trees -------------------------------------------------------------------------------------------
// a: [A1, A2, A3] sword skills / b: [B1 passive, B2 sword skill, B3 passive] / c: [C1 passive, C2 passive, C3 ultimate]
const ART = (id, name, kind, cd, mul, o = {}) => ({ id, name, kind, cd, mul, type: 'art', ...o });
const PAS = (id, name, per, desc, o = {}) => ({ id, name, per, desc, type: 'passive', ...o });
const WEAPON_SKILLS = {
  sword: {
    a: [ART('sword_cross', '十字斬《クロスエッジ》', 'cross', 7, 1.5, { icon: 'cross', desc: '交差する二連の斬撃。' }),
      ART('sword_flash', '閃光突き《フラッシュピアス》', 'thrust', 6, 2.4, { icon: 'flash', desc: '前方へ高速で踏み込み、進路上の敵を貫く。' }),
      ART('sword_circle', '円月斬《ルナサークル》', 'spin', 9, 1.8, { icon: 'circle', desc: '回転斬りで周囲の敵を2回斬りつける。' })],
    b: [PAS('sword_mast', '直剣の鍛錬', { atkP: 0.04 }, '【片手直剣装備時】攻撃力 +4% / Lv', { max: 3, icon: 'mastery' }),
      ART('sword_fort', '不動の構え《アイアンウォール》', 'fortress', 14, 1.6, { icon: 'fortress', desc: '1.6秒間構え、受けた攻撃をすべて自動でパリィして反撃する。' }),
      PAS('sword_shield', '剣盾一体', { guard: 0.06, parryWin: 0.2 }, '【片手直剣装備時】ガード時の被ダメージ -6%、パリィ受付時間 +20%', { cost: 2, icon: 'guard_up' })],
    c: [PAS('sword_crit', '見極め', { crit: 0.03 }, '【片手直剣装備時】クリティカル率 +3% / Lv', { max: 2, icon: 'crit_up' }),
      PAS('sword_cdr', '剣技の冴え', { cdr: 0.08 }, '【片手直剣装備時】ソードスキルの再使用時間 -8%', { cost: 2, icon: 'aspd_up' }),
      ART('sword_ult', '奥義・天翔閃《セレスティアルエッジ》', 'ultimate', 30, 1.1, { icon: 'ultimate', desc: '六連の斬撃から、天を裂く光刃を放つ奥義。' })],
  },
  dagger: {
    a: [ART('dagger_twin', '双牙《ツインファング》', 'twin', 6, 1.3, { icon: 'twin', desc: '素早い二連撃。必ずクリティカルになる。' }),
      ART('dagger_gale', '疾風連刃《ゲイルラッシュ》', 'flurry', 11, 0.85, { icon: 'gale', desc: '嵐のような五連撃を繰り出す。' }),
      ART('dagger_shadow', '影走り《シャドウステップ》', 'shadow', 9, 2.6, { icon: 'shadow', desc: '敵の背後へ瞬時に回り込み、必中の一撃。' })],
    b: [PAS('dagger_mast', '急所突き', { crit: 0.04 }, '【短剣装備時】クリティカル率 +4% / Lv', { max: 3, icon: 'crit_up' }),
      ART('dagger_meteor', '流星突き《メテオスティング》', 'meteor', 9, 0.75, { icon: 'meteor', desc: '流星のような六連突き。' }),
      PAS('dagger_evade', '残影', { dodgeCrit: 1, iframe: 0.1 }, '【短剣装備時】回避の無敵時間が延び、回避直後の攻撃が必ずクリティカル。', { cost: 2, icon: 'dodge_crit' })],
    c: [PAS('dagger_spd', '身軽', { mspd: 0.05 }, '【短剣装備時】移動速度 +5% / Lv', { max: 2, icon: 'spd_up' }),
      PAS('dagger_cdr', '刃の連鎖', { cdr: 0.1 }, '【短剣装備時】ソードスキルの再使用時間 -10%', { cost: 2, icon: 'aspd_up' }),
      ART('dagger_ult', '奥義・千影乱舞《ミラージュダンス》', 'ultimate', 28, 1.0, { icon: 'ultimate', color: '#c9a0ff', desc: '影を纏った五連撃から、紫の刃を放つ奥義。' })],
  },
  great: {
    a: [ART('great_breaker', '断空《グランドブレイク》', 'breaker', 11, 2.6, { icon: 'breaker', desc: '振り下ろしと共に、地を走る衝撃波を放つ。' }),
      ART('great_whirl', '旋回斬《ワールウィンド》', 'spin', 10, 2.0, { icon: 'circle', desc: '大剣を振り回し、周囲の敵を2回薙ぎ払う。' }),
      ART('great_skyfall', '天墜撃《スカイフォール》', 'smash', 15, 3.4, { icon: 'skyfall', desc: '跳躍から叩きつけ、衝撃波で周囲を吹き飛ばす。' })],
    b: [PAS('great_mast', '豪腕', { atkP: 0.05 }, '【両手剣装備時】攻撃力 +5% / Lv', { max: 3, icon: 'atk_up' }),
      ART('great_cry', '鼓舞《ウォークライ》', 'warcry', 25, 0, { icon: 'warcry', desc: '雄叫びで自身を鼓舞し、12秒間 攻撃力+30%・攻撃速度+10%。' }),
      PAS('great_poise', '不動の剛剣', { poiseP: 0.6 }, '【両手剣装備時】敵の体勢を崩す力 +60%', { cost: 2, icon: 'heavy' })],
    c: [PAS('great_hp', '鋼の肉体', { hpP: 0.05 }, '【両手剣装備時】最大HP +5% / Lv', { max: 2, icon: 'hp_up' }),
      PAS('great_cd', '剛剣の極み', { critDmg: 0.2 }, '【両手剣装備時】クリティカル威力 +20%', { cost: 2, icon: 'critdmg' }),
      ART('great_ult', '奥義・覇王断《キングスディバイド》', 'ultimate', 32, 1.25, { icon: 'ultimate', color: '#ffb07a', desc: '大剣の五連撃から、大地ごと断ち割る光刃を放つ奥義。' })],
  },
  katana: {
    a: [ART('katana_iai', '居合《三日月》', 'iai', 9, 3.2, { icon: 'iai', desc: '一瞬の溜めから、広範囲を薙ぐ神速の一閃。' }),
      ART('katana_swallow', '返し燕《リターンウィング》', 'cross', 7, 1.6, { icon: 'cross', desc: '斬り上げと斬り下ろしの二連撃。' }),
      ART('katana_rain', '五月雨斬り《サミダレ》', 'flurry', 11, 0.95, { icon: 'gale', desc: '降りしきる雨のような五連撃。' })],
    b: [PAS('katana_mast', '刃筋', { critDmg: 0.12 }, '【刀剣装備時】クリティカル威力 +12% / Lv', { max: 3, icon: 'critdmg' }),
      ART('katana_mist', '霞斬り《ミストステップ》', 'shadow', 9, 2.8, { icon: 'shadow', desc: '霞のように敵の背後へ回り込み、必中の一太刀。' }),
      PAS('katana_parry', '見切りの太刀', { parryWin: 0.3, parryDmg: 1 }, '【刀剣装備時】パリィ受付時間 +30%、パリィ成功で反撃ダメージ', { cost: 2, icon: 'parry_up' })],
    c: [PAS('katana_crit', '心眼', { crit: 0.03 }, '【刀剣装備時】クリティカル率 +3% / Lv', { max: 2, icon: 'crit_up' }),
      PAS('katana_cdr', '抜刀の冴え', { cdr: 0.1 }, '【刀剣装備時】ソードスキルの再使用時間 -10%', { cost: 2, icon: 'aspd_up' }),
      ART('katana_ult', '奥義・月下一閃《ムーンライズ》', 'iai', 30, 7.5, { icon: 'iai', desc: '月光のごとき一閃で、目に映る敵すべてを断つ奥義。' })],
  },
  rapier: {
    a: [ART('rapier_thrust', '閃突《ライトニングスラスト》', 'thrust', 5, 2.2, { icon: 'flash', desc: '稲妻のように踏み込み、進路上の敵を貫く。' }),
      ART('rapier_waltz', '舞踏刃《ワルツエッジ》', 'twin', 6, 1.4, { icon: 'twin', desc: '舞うような二連撃。必ずクリティカルになる。' }),
      ART('rapier_star', '星屑六連《スターダストリンク》', 'meteor', 9, 0.85, { icon: 'meteor', desc: '星屑のようにきらめく六連突き。' })],
    b: [PAS('rapier_mast', '精妙', { crit: 0.02, aspd: 0.03 }, '【細剣装備時】クリティカル率 +2%、攻撃速度 +3% / Lv', { max: 3, icon: 'crit_up' }),
      ART('rapier_wave', '風穿《ピアシングゲイル》', 'wave', 7, 1.8, { icon: 'wave', desc: '突きの風圧を飛ばし、直線上の敵をすべて貫く。' }),
      PAS('rapier_step', '軽業', { iframe: 0.08, mspd: 0.04 }, '【細剣装備時】回避の無敵時間 +0.08秒、移動速度 +4%', { cost: 2, icon: 'dodge_up' })],
    c: [PAS('rapier_aspd', '速突', { aspd: 0.04 }, '【細剣装備時】攻撃速度 +4% / Lv', { max: 2, icon: 'aspd_up' }),
      PAS('rapier_cd', '一点突破', { critDmg: 0.2 }, '【細剣装備時】クリティカル威力 +20%', { cost: 2, icon: 'critdmg' }),
      ART('rapier_ult', '奥義・極光星雨《オーロラレイン》', 'ultimate', 28, 1.05, { icon: 'ultimate', color: '#9ff0ff', desc: '極光をまとう五連突きから、光の刃を放つ奥義。' })],
  },
  mace: {
    a: [ART('mace_quake', '地走り《アースラン》', 'breaker', 10, 2.4, { icon: 'breaker', desc: '地面を叩き、地を走る衝撃波を放つ。' }),
      ART('mace_nova', '地砕き《アースクラッシュ》', 'nova', 12, 2.5, { icon: 'nova', desc: '大地を砕き、周囲の敵を気絶させる。' }),
      ART('mace_hammer', '鉄槌《ハンマーフォール》', 'smash', 14, 3.3, { icon: 'smash', desc: '跳躍から叩きつけ、周囲を吹き飛ばす。' })],
    b: [PAS('mace_mast', '重打', { atkP: 0.03, poiseP: 0.3 }, '【片手棍装備時】攻撃力 +3%、体勢を崩す力 +30% / Lv', { max: 3, icon: 'heavy' }),
      ART('mace_bash', '盾撃《シールドバッシュ》', 'bash', 7, 1.3, { icon: 'bash', needShield: true, desc: '【盾装備時】盾で殴りつけ、敵を大きく怯ませる。' }),
      PAS('mace_guard', '堅守', { guard: 0.07, parryHeal: 0.04 }, '【片手棍装備時】ガード時の被ダメージ -7%、パリィ成功でHP4%回復', { cost: 2, icon: 'guard_up' })],
    c: [PAS('mace_hp', '頑強', { hpP: 0.05 }, '【片手棍装備時】最大HP +5% / Lv', { max: 2, icon: 'hp_up' }),
      PAS('mace_cdr', '鉄の意志', { cdr: 0.08 }, '【片手棍装備時】ソードスキルの再使用時間 -8%', { cost: 2, icon: 'last_stand' }),
      ART('mace_ult', '奥義・雷槌《サンダーフォール》', 'ultimate', 30, 1.2, { icon: 'ultimate', color: '#ffe06b', desc: '雷をまとう連打から、雷光の刃を放つ奥義。' })],
  },
  spear: {
    a: [ART('spear_thrust', '迅雷突き《ライトニングチャージ》', 'thrust', 6, 2.3, { icon: 'flash', desc: '長い間合いから一気に踏み込み、進路上の敵を貫く。' }),
      ART('spear_cyclone', '旋風槍《サイクロンランス》', 'cyclone', 11, 1.5, { icon: 'cyclone', desc: '周囲の敵を引き寄せながら薙ぎ払う。' }),
      ART('spear_rain', '槍衾《スピアレイン》', 'meteor', 10, 0.85, { icon: 'meteor', desc: '雨のように降り注ぐ六連突き。' })],
    b: [PAS('spear_mast', '長柄の鍛錬', { atkP: 0.04 }, '【槍装備時】攻撃力 +4% / Lv', { max: 3, icon: 'mastery' }),
      ART('spear_wave', '投閃《ジャベリンウェイブ》', 'wave', 8, 2.0, { icon: 'wave', desc: '槍の一振りで衝撃を飛ばし、直線上の敵をすべて貫く。' }),
      PAS('spear_reach', '間合いの妙', { crit: 0.04, critDmg: 0.1 }, '【槍装備時】クリティカル率 +4%、クリティカル威力 +10%', { cost: 2, icon: 'crit_up' })],
    c: [PAS('spear_aspd', '槍捌き', { aspd: 0.04 }, '【槍装備時】攻撃速度 +4% / Lv', { max: 2, icon: 'aspd_up' }),
      PAS('spear_hp', '不退', { hpP: 0.06 }, '【槍装備時】最大HP +6%', { cost: 2, icon: 'hp_up' }),
      ART('spear_ult', '奥義・天穿《スカイピアサー》', 'ultimate', 30, 1.15, { icon: 'ultimate', color: '#9fd8ff', desc: '天を穿つ五連突きから、光の槍を放つ奥義。' })],
  },
};
for (const [wt, label] of WEAPON_TREES) {
  const root = wt + '_root';
  SKILLS.push({ id: root, tree: wt, wt, branch: null, ring: 0, off: 0, type: 'root', name: `${label}の心得`, max: 1, cost: 0, desc: `${label}の技の始まり。ここから「攻・練・極」の三方向へ習得を広げる。この木のソードスキルは${label}を装備している時だけ発動できる。` });
  const W = WEAPON_SKILLS[wt];
  for (const [key, list] of [['a', W.a], ['b', W.b], ['c', W.c]]) {
    list.forEach((k, i) => {
      const ring = i + 1;
      const node = { tree: wt, wt, branch: wt + '_' + key, ring, off: 0, max: 1, cost: 1, ...k };
      node.req = [i === 0 ? root : list[i - 1].id];
      if (node.type === 'art') { node.cost = k.cost || (ring === 3 ? (key === 'c' ? 3 : 2) : ring === 2 ? (key === 'b' ? 2 : 1) : 1); node.lv = k.lv || (key === 'c' && ring === 3 ? 20 : ring === 3 ? 12 : ring === 2 ? (key === 'b' ? 8 : 5) : 0); }
      if (node.type === 'passive') node.lv = k.lv || (ring >= 2 ? 6 : 0);
      if (!node.lv) delete node.lv;
      if (node.type === 'art') node.desc = `【${label}】` + node.desc;
      SKILLS.push(node);
    });
  }
}
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const ARTS = SKILLS.filter((s) => s.type === 'art');
export const ROOT_IDS = SKILLS.filter((s) => s.type === 'root').map((s) => s.id);
export const skillsOfTree = (tree) => SKILLS.filter((s) => s.tree === tree);
export const rootOf = (tree) => (tree === 'common' ? 'core' : tree + '_root');
// roots are always owned
export function rankOf(save, id) { const s = SKILL_BY_ID[id]; if (s && s.type === 'root') return 1; return save.skills[id] || 0; }
export function baseSkills() { return { core: 1 }; }
// requirement: any:true -> one of req is enough; otherwise all
export function reqMet(save, s) { if (!s.req) return true; const ok = s.req.map((q) => rankOf(save, q) > 0); return s.any ? ok.some(Boolean) : ok.every(Boolean); }
// a sword skill fires only with a weapon of its own type (and a shield when it needs one)
export function artUsable(s, wtype, hasShield) { if (s.needShield && !hasShield) return false; if (s.wt && s.wt !== wtype) return false; return true; }
export function artBlockReason(s, wtype, hasShield) {
  if (s.wt && s.wt !== wtype) return `${WT_LABEL[s.wt]}のスキルです（現在の武器：${WT_LABEL[wtype] || wtype}）`;
  if (s.needShield && !hasShield) return '盾を装備している時だけ使えます';
  return '';
}
// skill costs before v2.2 (used once to refund points when the trees changed)
export const OLD_SKILL_COST = { core: 0, atk_up: 1, cross: 1, heavy: 1, breaker: 2, atk_up2: 1, skyfall: 3, crit_up: 1, twin: 1, critdmg: 1, iai: 2, meteor: 2, dodge_crit: 2, aspd_up: 1, flash: 1, spd_up: 1, gale: 2, combo4: 2, shadow: 3, guard_up: 1, parry_up: 1, bash: 1, fortress: 2, parry_heal: 2, last_stand: 3, hp_up: 1, pharma: 1, regen: 1, warcry: 2, leech: 1, valor: 3, circle: 1, wave: 1, mastery: 1, nova: 2, cyclone: 2, ultimate: 3 };
