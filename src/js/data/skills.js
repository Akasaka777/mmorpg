// Skill trees (v2.2; v0.6: the common tree is gone): one tree per weapon type, plus the trees of unique skills.
// - Weapon trees: the root 《〇〇の心得》 in the centre (always owned) and three branches:
//     攻 = three sword skills, 練 = training passive → sword skill → passive, 極 = passives → the ultimate.
// - Unique skills (v0.6): skills unlocked by meeting a hidden condition. Each has its own tree, shown in the skill menu
//   only once unlocked (the first is 二刀流: a one-handed sword in each hand, with its own swings and tree).
// - 体術 (v0.12): the martial arts. One tree for everyone; its skills fire whatever the weapon. It is learnt from the master
//   on floor 3 (quest s3_4) and shows in the skill menu from then on. v0.16: it is the five plain blows and no more (headbutt,
//   a punch with either hand, a kick with either foot), all of them had at once, and two skill slots of its own come with it.
// The skill menu shows the equipped weapon type's tree, the martial arts and the unlocked unique trees. Sword skills ("art" nodes) only
// activate while a weapon of their own type (wt) is equipped (二刀流's: while holding two swords; then the one-handed
// sword's do not, and the other way round). Passives (nodes with wt) only apply under the same rule.
// lv: player level needed to learn. icon: which skill icon drawing to use (defaults to the id).

export const WEAPON_TREES = [
  ['sword', '片手直剣'], ['dagger', '短剣'], ['great', '両手剣'], ['katana', '刀剣'], ['rapier', '細剣'], ['mace', '片手棍'], ['spear', '槍'],
];
// unique skills (v0.6). cond: what unlocks it (checked by the game; never shown before it is met): lv = the player's level,
// prof = n weapons of a kind at a proficiency, shieldParry / bossParry = parries with a shield (all / of guardians and area
// bosses; not in duels), solo = n guardians from that floor up beaten alone, each floor's once: 'sword' = by the blows of a 片手直剣
// alone, 'shield' = with a shield on all through the fight (game.js: bossFight). v0.16.1: much harder than before
// v0.15.1: a player has one of them at the most, the one unlocked first; after that no other can be had, whatever is met
export const UNIQUES = [
  { id: 'dual', name: '二刀流', tree: 'dual', desc: '片手直剣を左右の手に1本ずつ持って戦える。二刀流専用の攻撃モーションとソードスキルを使う。',
    cond: { lv: 60, prof: { wtype: 'sword', lv: 70, n: 2 }, solo: { by: 'sword', floor: 15, n: 3 } }, condText: 'Lv60以上で、熟練度Lv70以上の片手直剣を2本持ち、仲間なし・片手直剣だけで第15層以降の守護者を3体倒している' },
  // v0.6.1: a sword and a shield made as one (one item in the weapon slot; never breaks, mends itself on the foes' life)
  { id: 'holy', name: '神聖剣', tree: 'holy', desc: '剣と盾が一対になった神聖剣を装備できる。盾での突きを含む神聖剣専用のソードスキルを使う。盾で受け止めた攻撃のダメージは完全に無効になる。神聖剣は壊れず、斬った敵の命を吸って耐久力が戻る。',
    cond: { lv: 60, shieldParry: 1000, bossParry: 200, solo: { by: 'shield', floor: 15, n: 3 } }, condText: 'Lv60以上で、盾を装備した状態でパリィを1,000回（うち守護者とエリアボスの攻撃を200回）成功させ、仲間なし・盾装備で第15層以降の守護者を3体倒している' },
];
export const UNIQUE_BY_ID = Object.fromEntries(UNIQUES.map((u) => [u.id, u]));
const UNIQUE_TREES = [['dual', '二刀流'], ['holy', '神聖剣']];
// 体術 (v0.12): the martial arts. Theirs is the one tree that works with every weapon, in hand or put away (v0.13), and what a boss used to the weapon does not expect (game/habit.js)
export const MARTIAL = 'martial';
const COMMON_TREES = [[MARTIAL, '体術']];
const ALL_TREES = [...WEAPON_TREES, ...COMMON_TREES, ...UNIQUE_TREES];
export const TREES = ALL_TREES.map(([id, label]) => ({ id, label, weapon: true, unique: !!UNIQUE_BY_ID[id] }));
export const TREE_BY_ID = Object.fromEntries(TREES.map((t) => [t.id, t]));
export const WT_LABEL = Object.fromEntries(ALL_TREES);
export const uniqueOn = (save, id) => !!(save && save.uniques && save.uniques[id]);
export const uniquesHeld = (save) => UNIQUES.filter((u) => uniqueOn(save, u.id)); // (more than one only in a save from before v0.15.1: migrateSave)
export const martialOn = (save) => !!(save && save.martial); // learnt from the master of floor 3
// the skill slots: four for any skill, and two more for 体術 alone once it is learnt (v0.16)
export const ART_SLOTS = 4, MART_SLOTS = 2;
export const slotCount = (save) => ART_SLOTS + (martialOn(save) ? MART_SLOTS : 0);
export const slotTakes = (i, id) => i < ART_SLOTS || !!(SKILL_BY_ID[id] && SKILL_BY_ID[id].wt === MARTIAL);
// the slots as they should be: as many as the player has, nothing unknown or out of place in them
export const fitSlots = (save, set = save.skillSet || []) => Array.from({ length: slotCount(save) }, (_, i) => { const id = set[i]; return id && SKILL_BY_ID[id] && slotTakes(i, id) ? id : null; });

// tree layout (in tree units; the view can be zoomed and panned)
// (体術: the five plain blows round the centre, laid out like a body: head, hands, feet)
export const LAYOUT = { weapon: { size: 820, rad: [0, 140, 252, 360] }, martial: { size: 520, rad: [0, 160] } };
export const treeLayout = (tree) => LAYOUT[tree] || LAYOUT.weapon;

export const BRANCHES = [];
for (const [wt] of ALL_TREES) {
  if (wt === MARTIAL) { BRANCHES.push({ id: wt + '_0', tree: wt, name: '基本技', angle: 0, color: '#9ff0d8', plain: true }); continue; }
  BRANCHES.push({ id: wt + '_a', tree: wt, name: '攻', angle: 0, lab: 22, color: '#ff9a6a' });
  BRANCHES.push({ id: wt + '_b', tree: wt, name: '練', angle: 120, lab: 22, color: '#7fe0c0' });
  BRANCHES.push({ id: wt + '_c', tree: wt, name: '極', angle: 240, lab: 22, color: '#ffd36b' });
}
export const BRANCH_BY_ID = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

export const SKILLS = [];
// v0.6: the common tree (剛・技・速・守・命・武) was removed; what each of its nodes cost per rank, to refund the points once
export const COMMON_COST = { core: 0, atk_up: 1, heavy: 1, atk_up2: 1, might_cap: 3, crit_up: 1, critdmg: 1, dodge_up: 1, tech_cap: 3, aspd_up: 1, spd_up: 1, combo4: 2, swift_cap: 3,
  guard_up: 1, parry_up: 1, parry_heal: 2, last_stand: 3, hp_up: 1, pharma: 1, regen: 1, valor: 3, leech: 1, mastery: 1, focus: 1, tough: 1, arms_cap: 3 };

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
  // 体術 (v0.12): works with any weapon, in hand or put away. The five plain blows, learnt together from the master; nothing beyond them (v0.16)
  // (hand: the hand that strikes: not while it holds a drawn weapon, see handBlock)
  martial: {
    base: [ART('mart_head', '頭突き《ヘッドバット》', 'mhead', 5, 1.35, { icon: 'm_head', off: 0, sta: 16, desc: '一歩踏み込んで額を打ちつける。間合いは短いが、敵を怯ませ、出そうとしている攻撃を止めやすい。' }),
      ART('mart_fist_r', '右パンチ《ライトフィスト》', 'mfist', 2, 0.9, { icon: 'm_fist_r', off: 72, sta: 9, hand: 'R', desc: '腰を回して右の拳をまっすぐ打ち込む。隙が小さく、すぐ次の動きに移れる。' }),
      ART('mart_foot_r', '右蹴り《ライトキック》', 'mfoot', 3, 1.2, { icon: 'm_foot_r', off: 144, sta: 13, foot: 'R', desc: '右足で前を蹴り払う中段蹴り。拳より間合いが長く、前の敵をまとめて蹴る。' }),
      ART('mart_foot_l', '左蹴り《レフトキック》', 'mfoot', 3, 1.2, { icon: 'm_foot_l', off: 216, sta: 13, foot: 'L', desc: '左足で前を蹴り払う中段蹴り。拳より間合いが長く、前の敵をまとめて蹴る。' }),
      ART('mart_fist_l', '左パンチ《レフトフィスト》', 'mfist', 2, 0.9, { icon: 'm_fist_l', off: 288, sta: 9, hand: 'L', desc: '腰を回して左の拳をまっすぐ打ち込む。隙が小さく、すぐ次の動きに移れる。' })],
  },
  // 神聖剣 (unique, v0.6.1): the sword-and-shield set. 攻 opens with a thrust of the shield
  holy: {
    a: [ART('holy_ram', '聖盾突《ホーリーラム》', 'sram', 8, 1.9, { icon: 'bash', desc: '盾を前に突き出して突進し、ぶつかった敵を盾で突き飛ばす（突進は前の敵にぶつかると止まる）。突き飛ばされた敵は大きく怯む。' }),
      ART('holy_edge', '聖光二閃《ルミナスエッジ》', 'cross', 7, 1.6, { icon: 'cross', desc: '光をまとう剣で、斬り上げと斬り下ろしの二連撃。' }),
      ART('holy_judge', '裁きの光剣《ジャッジメント》', 'breaker', 12, 2.7, { icon: 'breaker', color: '#ffe9a0', desc: '振り下ろした剣から、地を走る光の衝撃波を放つ。' })],
    b: [PAS('holy_mast', '聖盾の加護', { guardSta: 0.1 }, '【神聖剣装備時】ガードで攻撃を受け止めた時のスタミナ消費 -10% / Lv', { max: 3, icon: 'guard_up' }),
      ART('holy_wall', '聖壁《サンクチュアリ》', 'fortress', 14, 1.8, { icon: 'fortress', dur: 2.0, desc: '盾を掲げて2秒間構え、受けた攻撃をすべて自動でパリィして反撃する。' }),
      PAS('holy_oath', '不壊の誓い', { hpP: 0.06, parryHeal: 0.03 }, '【神聖剣装備時】最大HP +6%、パリィ成功でHP3%回復', { cost: 2, icon: 'hp_up' })],
    c: [PAS('holy_light', '聖光の剣', { atkP: 0.04 }, '【神聖剣装備時】攻撃力 +4% / Lv', { max: 2, icon: 'atk_up' }),
      PAS('holy_cdr', '加護の循環', { cdr: 0.1, parryWin: 0.2 }, '【神聖剣装備時】ソードスキルの再使用時間 -10%、パリィ受付時間 +20%', { cost: 2, icon: 'parry_up' }),
      ART('holy_ult', '奥義・天聖剣《ヘヴンズレイ》', 'ultimate', 32, 1.15, { icon: 'ultimate', color: '#fff0a8', desc: '聖光をまとう五連撃から、天を照らす光刃を放つ奥義。' })],
  },
  // 二刀流 (unique, v0.6): a one-handed sword in each hand
  dual: {
    a: [ART('dual_cross', '双閃《ツインクロス》', 'dcross', 6, 1.25, { icon: 'cross', desc: '二本の剣を交差させて斬り抜ける二連撃。' }),
      ART('dual_spin', '双旋風《ツインサイクロン》', 'dspin', 9, 1.0, { icon: 'circle', desc: '二刀を広げて回転し、周囲の敵を四回斬りつける。' }),
      ART('dual_rush', '乱れ双剣《ブレードストーム》', 'drush', 12, 0.72, { icon: 'gale', desc: '左右の剣で交互に斬りつける八連撃。最後の一撃は二刀で斬り下ろす。' })],
    b: [PAS('dual_mast', '双剣の鍛錬', { atkP: 0.04 }, '【二刀流装備時】攻撃力 +4% / Lv', { max: 3, icon: 'mastery' }),
      ART('dual_guard', '十字受け《クロスガード》', 'dguard', 13, 1.8, { icon: 'fortress', desc: '二本の剣を十字に構え、1.3秒間 受けた攻撃をすべて自動でパリィして、交差斬りで反撃する。' }),
      PAS('dual_sync', '左右一体', { aspd: 0.06, crit: 0.03 }, '【二刀流装備時】攻撃速度 +6%、クリティカル率 +3%', { cost: 2, icon: 'aspd_up' })],
    c: [PAS('dual_crit', '双眼の見切り', { critDmg: 0.1 }, '【二刀流装備時】クリティカル威力 +10% / Lv', { max: 2, icon: 'critdmg' }),
      PAS('dual_cdr', '双剣の冴え', { cdr: 0.1 }, '【二刀流装備時】ソードスキルの再使用時間 -10%', { cost: 2, icon: 'aspd_up' }),
      ART('dual_ult', '奥義・双極星《ツインポラリス》', 'dult', 32, 0.85, { icon: 'ultimate', color: '#ffd9a0', desc: '左右の剣による十連撃から、交差する二筋の光刃を放つ奥義。' })],
  },
};
for (const [wt, label] of ALL_TREES) {
  const root = wt + '_root';
  const when = wt === 'dual' ? '二刀流（片手直剣を左右の手に1本ずつ持っている時）だけ発動できる。二刀流の間は、片手直剣のソードスキルは使えない' : wt === 'holy' ? '神聖剣を装備している時だけ発動できる。神聖剣の間は、ほかの武器種のソードスキルは使えない' : wt === MARTIAL ? 'どの武器を装備していても、武器を構えていても納めていても発動できる（納めた武器は抜かない）。武器を構えている手ではパンチできない。ボスが武器に慣れてきたとき、体術を交ぜると慣れを下げられる' : `${label}を装備している時だけ発動できる`;
  SKILLS.push({ id: root, tree: wt, wt, branch: null, ring: 0, off: 0, type: 'root', name: `${label}の心得`, max: 1, cost: 0, desc: wt === MARTIAL ? `身ひとつで戦う技。頭・両手・両足の5つの基本技が使える（スキルポイントは要らない）。体術は${when}。` : `${label}の技の始まり。ここから「攻・練・極」の三方向へ習得を広げる。この木のソードスキルは${when}。` });
  const W = WEAPON_SKILLS[wt];
  // (base: owned from the day the art is learnt, in no need of points)
  for (const k of W.base || []) SKILLS.push({ tree: wt, wt, branch: wt + '_0', ring: 1, max: 1, cost: 0, base: true, req: [root], ...k, desc: `【${label}】` + k.desc });
  for (const [key, list] of [['a', W.a || []], ['b', W.b || []], ['c', W.c || []]]) {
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
export const rootOf = (tree) => tree + '_root';
// roots are always owned
export function rankOf(save, id) { const s = SKILL_BY_ID[id]; if (s && s.type === 'root') return 1; return save.skills[id] || 0; }
// what a character owns with no points spent: the plain blows of 体術, once learnt
export function baseSkills(save) { return martialOn(save) ? Object.fromEntries(SKILLS.filter((s) => s.base).map((s) => [s.id, 1])) : {}; }
// requirement: any:true -> one of req is enough; otherwise all
export function reqMet(save, s) { if (!s.req) return true; const ok = s.req.map((q) => rankOf(save, q) > 0); return s.any ? ok.some(Boolean) : ok.every(Boolean); }
// a sword skill fires only with a weapon of its own type (and a shield when it needs one)
export function artUsable(s, wtype, hasShield) { if (s.wt === MARTIAL) return true; // (体術: with any weapon, v0.12)
  if (s.needShield && !hasShield) return false; if (s.wt && s.wt !== wtype) return false; return true; }
// v0.13: a hand that holds a drawn weapon cannot punch (its reason, or ''). Two-handed weapons, two swords and the sword-and-shield
// set take both hands, the others the right one; the shield on the left arm is strapped on and leaves the fist free
const BOTH_HANDS = ['great', 'katana', 'spear', 'dual', 'holy'];
export const handsOf = (wtype) => (BOTH_HANDS.includes(wtype) ? 'RL' : 'R');
export function handBlock(s, wtype, drawn) {
  if (!s || !s.hand || !drawn || !handsOf(wtype).includes(s.hand)) return '';
  if (wtype === 'dual') return '両手に剣を構えています（納めるとパンチできます）';
  if (wtype === 'holy') return '剣と盾を両手で構えています（納めるとパンチできます）';
  return BOTH_HANDS.includes(wtype) ? `${WT_LABEL[wtype]}を両手で構えています（納めるとパンチできます）` : '右手に武器を構えています（左パンチか、武器を納めると使えます）';
}
export function artBlockReason(s, wtype, hasShield) {
  if (s.wt === MARTIAL) return '';
  if (s.wt === 'sword' && wtype === 'dual') return '二刀流の間は、片手直剣のソードスキルは使えません';
  if (s.wt === 'dual' && wtype === 'sword') return '二刀流のスキルです（片手直剣を2本装備すると使えます）';
  if (s.wt === 'holy' && wtype !== 'holy') return '神聖剣のスキルです（神聖剣を装備すると使えます）';
  if (wtype === 'holy' && s.wt) return '神聖剣の間は、ほかの武器種のソードスキルは使えません';
  if (s.wt && s.wt !== wtype) return `${WT_LABEL[s.wt]}のスキルです（現在の武器：${WT_LABEL[wtype] || wtype}）`;
  if (s.needShield && !hasShield) return '盾を装備している時だけ使えます';
  return '';
}
// what the kicks and the passives of 体術 cost that went in v0.16, to give the points back once
export const OLD_MART_COST = { mart_kick: 1, mart_break: 1, mart_rise: 2, mart_mast: 1, mart_sweep: 2, mart_flow: 2, mart_breath: 1, mart_feint: 2, mart_ult: 3 };
// skill costs before v2.2 (used once to refund points when the trees changed)
export const OLD_SKILL_COST = { core: 0, atk_up: 1, cross: 1, heavy: 1, breaker: 2, atk_up2: 1, skyfall: 3, crit_up: 1, twin: 1, critdmg: 1, iai: 2, meteor: 2, dodge_crit: 2, aspd_up: 1, flash: 1, spd_up: 1, gale: 2, combo4: 2, shadow: 3, guard_up: 1, parry_up: 1, bash: 1, fortress: 2, parry_heal: 2, last_stand: 3, hp_up: 1, pharma: 1, regen: 1, warcry: 2, leech: 1, valor: 3, circle: 1, wave: 1, mastery: 1, nova: 2, cyclone: 2, ultimate: 3 };
