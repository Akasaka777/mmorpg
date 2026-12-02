// Skill tree: three branches. Active "Arts" are bound to keys 1-4. Passives modify real stats & behaviour.
export const SKILLS = [
  // ---- 剣技 (offense)
  { id: 'sonic', branch: 0, row: 0, name: 'ソニックスラスト', type: 'art', key: 1, max: 1, cost: 1, cd: 6, mul: 2.4, desc: '前方へ高速で踏み込み、進路上の敵を貫く。' },
  { id: 'atk_up', branch: 0, row: 1, name: '剛剣', type: 'passive', max: 3, cost: 1, req: ['sonic'], per: { atkP: 0.06 }, desc: '攻撃力 +6% / Lv' },
  { id: 'circle', branch: 0, row: 2, name: 'サークルブレイド', type: 'art', key: 2, max: 1, cost: 2, cd: 10, mul: 1.6, req: ['atk_up'], desc: '回転斬りで周囲の敵を2回斬りつける。' },
  { id: 'crit_up', branch: 0, row: 3, name: '見切り', type: 'passive', max: 3, cost: 1, req: ['circle'], per: { crit: 0.05 }, desc: 'クリティカル率 +5% / Lv' },
  { id: 'smash', branch: 0, row: 4, name: 'スカイブレイカー', type: 'art', key: 4, max: 1, cost: 3, cd: 16, mul: 3.4, req: ['crit_up'], desc: '跳躍から叩きつけ、衝撃波で周囲を吹き飛ばす。' },
  // ---- 守護 (defense)
  { id: 'hp_up', branch: 1, row: 0, name: '頑健', type: 'passive', max: 3, cost: 1, per: { hpP: 0.08 }, desc: '最大HP +8% / Lv' },
  { id: 'parry_up', branch: 1, row: 1, name: '受け流しの極意', type: 'passive', max: 2, cost: 1, req: ['hp_up'], per: { parryWin: 0.35 }, desc: 'パリィ受付時間 +35% / Lv' },
  { id: 'guard_up', branch: 1, row: 2, name: '鉄壁', type: 'passive', max: 2, cost: 1, req: ['parry_up'], per: { guard: 0.08 }, desc: 'ガード時の被ダメージをさらに -8% / Lv' },
  { id: 'parry_heal', branch: 1, row: 3, name: '返し刃', type: 'passive', max: 1, cost: 2, req: ['guard_up'], per: { parryHeal: 0.06, parryDmg: 1 }, desc: 'パリィ成功でHP6%回復し、敵に反撃ダメージ。' },
  { id: 'last_stand', branch: 1, row: 4, name: '不屈', type: 'passive', max: 1, cost: 3, req: ['parry_heal'], per: { lastStand: 1 }, desc: '致命傷を一度だけHP1で耐える（60秒毎）。' },
  // ---- 疾風 (agility)
  { id: 'spd_up', branch: 2, row: 0, name: '疾走', type: 'passive', max: 2, cost: 1, per: { mspd: 0.06 }, desc: '移動速度 +6% / Lv' },
  { id: 'aspd_up', branch: 2, row: 1, name: '速剣', type: 'passive', max: 3, cost: 1, req: ['spd_up'], per: { aspd: 0.06 }, desc: '攻撃速度 +6% / Lv' },
  { id: 'flurry', branch: 2, row: 2, name: 'ゲイルフラリー', type: 'art', key: 3, max: 1, cost: 2, cd: 11, mul: 0.85, req: ['aspd_up'], desc: '嵐のような五連撃を繰り出す。' },
  { id: 'combo4', branch: 2, row: 3, name: '連撃の心得', type: 'passive', max: 1, cost: 2, req: ['flurry'], per: { combo4: 1 }, desc: '通常攻撃に4段目の跳躍斬りが追加される。' },
  { id: 'dodge_up', branch: 2, row: 4, name: '残影', type: 'passive', max: 1, cost: 2, req: ['combo4'], per: { dodgeCrit: 1, iframe: 0.12 }, desc: '回避の無敵時間が延び、回避直後の攻撃が必ずクリティカル。' },
];
export const BRANCHES = ['剣技', '守護', '疾風'];
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
