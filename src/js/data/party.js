// Party companions (other adventurers who can join you), town-arena duelists and adventurer-guild ranks.
// All names and characters are original.

// need(save): when the adventurer appears in the Party list as a candidate
export const COMPANIONS = [
  {
    id: 'yukito', name: 'ユキト', role: '前衛', wtype: 'sword', shield: true, line: '盾役なら任せてくれ。前は俺が引き受ける。',
    desc: '片手直剣と盾を扱う堅実な剣士。敵の注意を引きつけるのが得意。', mul: 0.32,
    app: { female: false, hair: 'swept', hairColor: '#3a4a6a', eyes: '#3a6fc4', coat: '#2f4a8a' },
    need: () => true,
  },
  {
    id: 'mina', name: 'ミナ', role: '槍兵', wtype: 'spear', line: '長物の間合いなら負けないよ！',
    desc: '槍の長いリーチで敵をまとめて薙ぎ払う、明るい槍使い。', mul: 0.36,
    app: { female: true, hair: 'pony', hairColor: '#e8a040', eyes: '#3d9a6a', coat: '#a83a3a' },
    need: (s) => s.level >= 4 || s.cleared.length > 0,
  },
  {
    id: 'noa', name: 'ノア', role: '遊撃', wtype: 'dagger', line: '……背中は、預けて。',
    desc: '二刀の短剣で手数を稼ぐ寡黙な斥候。攻撃間隔が短い。', mul: 0.26, fast: true,
    app: { female: true, hair: 'bob', hairColor: '#d8dce8', eyes: '#8a4fc0', coat: '#3a3a5a' },
    need: (s) => s.cleared.includes(1),
  },
  {
    id: 'gai', name: 'ガイ', role: '重戦士', wtype: 'great', line: 'でかい一撃は任せとけ！',
    desc: '両手剣で強烈な一撃を叩き込む大柄な剣士。動きは遅め。', mul: 0.46, slow: true,
    app: { female: false, hair: 'spiky', hairColor: '#7a3a2a', eyes: '#b0603a', coat: '#6a5a3a' },
    need: (s) => s.cleared.includes(2),
  },
];
export const COMPANION_BY_ID = Object.fromEntries(COMPANIONS.map((c) => [c.id, c]));
export const MAX_PARTY = 2;

export const DUELISTS = [
  { id: 'bram', name: '教官ブラム', title: '訓練場の教官', cast: 'guard', lvOff: 0, hpMul: 1.6, atkMul: 0.07, desc: '基本に忠実な槍使い。パリィの練習相手に最適。' },
  { id: 'rio', name: 'リオ', title: '頼れる相棒', cast: 'rio', lvOff: 1, hpMul: 2.1, atkMul: 0.085, speed: 5.2, desc: '素早い踏み込みと突進が得意。手加減はしてくれない。', need: (s) => !!s.flags.introDone, needText: 'プロローグ後' },
  { id: 'phantom', name: '幻影騎士', title: '訓練用の幻影', cast: 'knight_boss', scale: 0.48, lvOff: 3, hpMul: 2.8, atkMul: 0.11, speed: 4.2, desc: '名もなき騎士王を模した幻影。ガード不能の薙ぎ払いに注意。', need: (s) => s.cleared.includes(2), needText: '第2層 攻略後' },
];

export const GUILD_RANKS = [
  { r: 'F', pts: 0 }, { r: 'E', pts: 60 }, { r: 'D', pts: 150 }, { r: 'C', pts: 320 }, { r: 'B', pts: 650 }, { r: 'A', pts: 1300 }, { r: 'S', pts: 2600 },
];
export function guildPoints(s) {
  const quests = Object.values(s.quests || {}).filter((q) => q.state === 'done').length;
  return quests * 10 + s.cleared.length * 60 + (s.duelWins || 0) * 5 + s.level * 2;
}
export function guildRank(s) {
  const p = guildPoints(s); let cur = GUILD_RANKS[0], next = null;
  for (let i = 0; i < GUILD_RANKS.length; i++) if (p >= GUILD_RANKS[i].pts) { cur = GUILD_RANKS[i]; next = GUILD_RANKS[i + 1] || null; }
  return { rank: cur.r, pts: p, next };
}
// v0.5.2: a guild can be founded from Lv1 (any rank; the cost fits a new adventurer's purse). Before: rank D, 2,000 cr
export const GUILD_FOUND_COST = 100;
export const GUILD_FOUND_RANK = 'F';
export const EMBLEM_COLORS = ['#e8c46a', '#e8505a', '#5aa0e8', '#7ad06a', '#c58bff', '#f0f0f0'];

// ---- guilds (v2.2) ---------------------------------------------------------------------------------------------
// Other adventurers' guilds you can apply to (Social → Guild → 加入申請). mode: 'open' = join at once, 'approval' = reviewed.
// cond: lv (player level), rank (adventurer rank), duelWins, cleared (floors cleared)
export const NPC_GUILDS = [
  { id: 'bluewall', name: '蒼き盾', color: '#5aa0e8', master: 'セシリア', members: 28, mode: 'open', cond: {}, desc: '新人の育成に力を入れる、守りの堅いギルド。誰でも歓迎。' },
  { id: 'windwalk', name: '翠風旅団', color: '#7ad06a', master: 'ハヤテ', members: 17, mode: 'open', cond: { lv: 5 }, desc: '各層の荒野の探索と地図作りが生きがいの旅団。' },
  { id: 'stargaze', name: '星詠みの会', color: '#c58bff', master: 'ルミエ', members: 9, mode: 'approval', cond: { lv: 10, duelWins: 3 }, desc: '少数精鋭。決闘の腕前を何より重んじる。' },
  { id: 'dawnblade', name: '暁の剣', color: '#e8b94e', master: 'アルベルト', members: 42, mode: 'approval', cond: { lv: 15, rank: 'C', cleared: 1 }, desc: '最前線の攻略を目指す大型ギルド。実績が問われる。' },
];
export const NPC_GUILD_BY_ID = Object.fromEntries(NPC_GUILDS.map((g) => [g.id, g]));
export const GUILD_RECRUIT = [['open', '募集中（自由加入）'], ['approval', '募集中（承認制）'], ['closed', '募集停止']];
export const GUILD_MIN_LV = [1, 5, 10, 20, 30, 50];
export const GUILD_MAX_MEMBERS = 12;
export function defaultGuildSettings() { return { recruit: 'approval', minLv: 1, weapon: 'any', note: '' }; }
// adventurers who may apply to the player's own guild (original names)
export const APPLICANT_NAMES = ['リュカ', 'セラ', 'ハルト', 'ミオ', 'ジーク', 'カノン', 'ユウリ', 'ティナ', 'バルド', 'エマ', 'ソウ', 'レン', 'アイシャ', 'ゴウ', 'フィオ', 'トーマ', 'ルカ', 'シオン', 'マリベル', 'クロウ'];
export const APPLICANT_LINES = ['よろしくお願いします！', '一緒に塔の上を目指したいです。', '前衛なら任せてください。', '腕には自信があります。', 'ギルドの雰囲気に惹かれて来ました。', '仲間と冒険してみたくて。'];
const RANK_ORDER = GUILD_RANKS.map((x) => x.r);
// list of [label, ok] for an NPC guild's conditions
export function guildCondList(g, s) {
  const c = g.cond || {}; const out = [];
  if (c.lv) out.push([`Lv${c.lv}以上`, s.level >= c.lv]);
  if (c.rank) out.push([`冒険者ランク${c.rank}以上`, RANK_ORDER.indexOf(guildRank(s).rank) >= RANK_ORDER.indexOf(c.rank)]);
  if (c.duelWins) out.push([`決闘${c.duelWins}勝以上`, (s.duelWins || 0) >= c.duelWins]);
  if (c.cleared) out.push([`第${c.cleared}層の攻略`, s.cleared.length >= c.cleared]);
  if (!out.length) out.push(['条件なし', true]);
  return out;
}
// EXP / crown bonus from the guild: own guild +5% (+1% per member, up to +10%), another guild +3%
export function guildBonus(s) {
  const g = s.guild; if (!g) return 0;
  if (g.kind === 'member') return 0.03;
  return Math.min(0.1, 0.05 + 0.01 * ((g.members || []).length));
}
