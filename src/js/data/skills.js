// Radial skill tree: a core node in the centre, six branches spreading outward on rings 1-4.
// "art" nodes unlock sword skills (ソードスキル) that the player sets into 4 slots (keys 1-4).
// weapons: list of weapon types that can use the skill (omitted = any weapon). needShield: requires a shield.
export const BRANCHES = [
  { id: 'might', name: '剛', angle: 0, color: '#ff8a6a' },
  { id: 'tech', name: '技', angle: 60, color: '#ffd36b' },
  { id: 'swift', name: '速', angle: 120, color: '#7fe0c0' },
  { id: 'guard', name: '守', angle: 180, color: '#7fc8ff' },
  { id: 'life', name: '命', angle: 240, color: '#8fffa0' },
  { id: 'arms', name: '武', angle: 300, color: '#c58bff' },
];
const N = (id, branch, ring, off, o) => ({ id, branch, ring, off, max: 1, cost: 1, type: 'passive', ...o });
export const SKILLS = [
  { id: 'core', branch: null, ring: 0, off: 0, type: 'root', name: '剣の心得', max: 1, cost: 0, desc: 'すべての剣技の始まり。中心から外側へと習得を広げていく。' },
  // ---- 剛 (might)
  N('atk_up', 'might', 1, 0, { name: '剛力', max: 3, per: { atkP: 0.05 }, req: ['core'], desc: '攻撃力 +5% / Lv' }),
  N('cross', 'might', 2, -14, { type: 'art', name: '十字斬《クロスエッジ》', cost: 1, cd: 7, mul: 1.5, kind: 'cross', req: ['atk_up'], desc: '交差する二連の斬撃。' }),
  N('heavy', 'might', 2, 14, { name: '重撃', max: 2, per: { poiseP: 0.5 }, req: ['atk_up'], desc: '敵の体勢を崩す力 +50% / Lv' }),
  N('breaker', 'might', 3, -10, { type: 'art', name: '断空《グランドブレイク》', cost: 2, cd: 11, mul: 2.8, kind: 'breaker', req: ['cross'], desc: '振り下ろしと共に、地を走る衝撃波を放つ。' }),
  N('atk_up2', 'might', 3, 12, { name: '剛剣', max: 2, per: { atkP: 0.08 }, req: ['heavy'], desc: '攻撃力 +8% / Lv' }),
  N('skyfall', 'might', 4, 0, { type: 'art', name: '天墜撃《スカイフォール》', cost: 3, cd: 15, mul: 3.4, kind: 'smash', req: ['breaker', 'atk_up2'], any: true, desc: '跳躍から叩きつけ、衝撃波で周囲を吹き飛ばす。' }),
  // ---- 技 (tech)
  N('crit_up', 'tech', 1, 0, { name: '見切り', max: 3, per: { crit: 0.04 }, req: ['core'], desc: 'クリティカル率 +4% / Lv' }),
  N('twin', 'tech', 2, -14, { type: 'art', name: '双牙《ツインファング》', cost: 1, cd: 6, mul: 1.3, kind: 'twin', req: ['crit_up'], desc: '素早い二連撃。クリティカル率が大きく上がる。' }),
  N('critdmg', 'tech', 2, 14, { name: '急所狙い', max: 2, per: { critDmg: 0.15 }, req: ['crit_up'], desc: 'クリティカル威力 +15% / Lv' }),
  N('iai', 'tech', 3, -12, { type: 'art', name: '居合《三日月》', cost: 2, cd: 10, mul: 4.2, kind: 'iai', weapons: ['katana'], req: ['twin'], desc: '【刀剣】一瞬の溜めから、広範囲を薙ぐ神速の一閃。' }),
  N('meteor', 'tech', 3, 12, { type: 'art', name: '流星突き《メテオスティング》', cost: 2, cd: 9, mul: 0.75, kind: 'meteor', weapons: ['rapier', 'dagger'], req: ['critdmg'], desc: '【細剣・短剣】流星のような六連突き。' }),
  N('dodge_crit', 'tech', 4, 0, { name: '残影', per: { dodgeCrit: 1, iframe: 0.1 }, cost: 2, req: ['iai', 'meteor'], any: true, desc: '回避の無敵時間が延び、回避直後の攻撃が必ずクリティカル。' }),
  // ---- 速 (swift)
  N('aspd_up', 'swift', 1, 0, { name: '速剣', max: 3, per: { aspd: 0.05 }, req: ['core'], desc: '攻撃速度 +5% / Lv' }),
  N('flash', 'swift', 2, -14, { type: 'art', name: '閃光突き《フラッシュピアス》', cost: 1, cd: 6, mul: 2.4, kind: 'thrust', req: ['aspd_up'], desc: '前方へ高速で踏み込み、進路上の敵を貫く。' }),
  N('spd_up', 'swift', 2, 14, { name: '疾走', max: 2, per: { mspd: 0.06 }, req: ['aspd_up'], desc: '移動速度 +6% / Lv' }),
  N('gale', 'swift', 3, -10, { type: 'art', name: '疾風連刃《ゲイルラッシュ》', cost: 2, cd: 11, mul: 0.85, kind: 'flurry', req: ['flash'], desc: '嵐のような五連撃を繰り出す。' }),
  N('combo4', 'swift', 3, 12, { name: '連撃の心得', cost: 2, per: { combo4: 1 }, req: ['spd_up'], desc: '通常攻撃が4段コンボになる。' }),
  N('shadow', 'swift', 4, 0, { type: 'art', name: '影走り《シャドウステップ》', cost: 3, cd: 9, mul: 2.6, kind: 'shadow', weapons: ['dagger', 'katana', 'rapier', 'sword'], req: ['gale', 'combo4'], any: true, desc: '【片手直剣・短剣・刀剣・細剣】敵の背後へ瞬時に回り込み、必中の一撃。' }),
  // ---- 守 (guard)
  N('guard_up', 'guard', 1, 0, { name: '鉄壁', max: 2, per: { guard: 0.07 }, req: ['core'], desc: 'ガード時の被ダメージ -7% / Lv' }),
  N('parry_up', 'guard', 2, -14, { name: '受け流しの極意', max: 2, per: { parryWin: 0.35 }, req: ['guard_up'], desc: 'パリィ受付時間 +35% / Lv' }),
  N('bash', 'guard', 2, 14, { type: 'art', name: '盾撃《シールドバッシュ》', cost: 1, cd: 7, mul: 1.2, kind: 'bash', needShield: true, req: ['guard_up'], desc: '【盾装備時】盾で殴りつけ、敵を大きく怯ませる。' }),
  N('fortress', 'guard', 3, -10, { type: 'art', name: '不動の構え《アイアンウォール》', cost: 2, cd: 14, mul: 1.6, kind: 'fortress', req: ['parry_up'], desc: '1.6秒間構え、受けた攻撃をすべて自動でパリィして反撃する。' }),
  N('parry_heal', 'guard', 3, 12, { name: '返し刃', cost: 2, per: { parryHeal: 0.06, parryDmg: 1 }, req: ['bash'], desc: 'パリィ成功でHP6%回復し、敵に反撃ダメージ。' }),
  N('last_stand', 'guard', 4, 0, { name: '不屈', cost: 3, per: { lastStand: 1 }, req: ['fortress', 'parry_heal'], any: true, desc: '致命傷を一度だけHP1で耐える（60秒毎）。' }),
  // ---- 命 (life)
  N('hp_up', 'life', 1, 0, { name: '頑健', max: 3, per: { hpP: 0.06 }, req: ['core'], desc: '最大HP +6% / Lv' }),
  N('pharma', 'life', 2, -14, { name: '薬学', max: 2, per: { potion: 0.25 }, req: ['hp_up'], desc: '回復薬の効果 +25% / Lv' }),
  N('regen', 'life', 2, 14, { name: '自然治癒', max: 2, per: { regen: 0.006 }, req: ['hp_up'], desc: '戦闘していない時、毎秒HPが0.6%回復 / Lv' }),
  N('warcry', 'life', 3, -10, { type: 'art', name: '鼓舞《ウォークライ》', cost: 2, cd: 25, kind: 'warcry', req: ['pharma'], desc: '雄叫びで自身を鼓舞し、12秒間 攻撃力+30%・攻撃速度+10%。' }),
  N('leech', 'life', 3, 12, { name: '生命吸収', max: 2, per: { leech: 0.02 }, req: ['regen'], desc: '与ダメージの2%をHPとして吸収 / Lv' }),
  N('valor', 'life', 4, 0, { name: '闘志', cost: 3, per: { valor: 1 }, req: ['warcry', 'leech'], any: true, desc: 'HPが40%以下の時、攻撃力+20%。' }),
  // ---- 武 (arms)
  N('circle', 'arms', 1, 0, { type: 'art', name: '円月斬《ルナサークル》', cost: 1, cd: 9, mul: 1.6, kind: 'spin', req: ['core'], desc: '回転斬りで周囲の敵を2回斬りつける。' }),
  N('wave', 'arms', 2, -14, { type: 'art', name: '衝波斬《ソニックウェイブ》', cost: 1, cd: 7, mul: 1.8, kind: 'wave', req: ['circle'], desc: '斬撃を飛ばし、直線上の敵をすべて貫く遠距離技。' }),
  N('mastery', 'arms', 2, 14, { name: '武器熟練', max: 2, per: { wmul: 0.08 }, req: ['circle'], desc: '武器の威力 +8% / Lv' }),
  N('nova', 'arms', 3, -12, { type: 'art', name: '粉砕撃《クラッシュノヴァ》', cost: 2, cd: 12, mul: 2.6, kind: 'nova', weapons: ['mace', 'great'], req: ['wave'], desc: '【片手棍・両手剣】大地を砕き、周囲の敵を気絶させる。' }),
  N('cyclone', 'arms', 3, 12, { type: 'art', name: '旋風槍《サイクロンランス》', cost: 2, cd: 11, mul: 1.5, kind: 'cyclone', weapons: ['spear'], req: ['mastery'], desc: '【槍】周囲の敵を引き寄せながら薙ぎ払う。' }),
  N('ultimate', 'arms', 4, 0, { type: 'art', name: '奥義・天翔閃《セレスティアルエッジ》', cost: 3, cd: 30, mul: 1.1, kind: 'ultimate', req: ['nova', 'cyclone'], any: true, desc: '六連の斬撃から、天を裂く光刃を放つ奥義。' }),
];
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const ARTS = SKILLS.filter((s) => s.type === 'art');
// requirement: any:true -> one of req is enough; otherwise all
export function reqMet(save, s) { if (!s.req) return true; const ok = s.req.map((q) => (save.skills[q] || 0) > 0); return s.any ? ok.some(Boolean) : ok.every(Boolean); }
export function artUsable(s, wtype, hasShield) { if (s.needShield && !hasShield) return false; if (s.weapons && !s.weapons.includes(wtype)) return false; return true; }
