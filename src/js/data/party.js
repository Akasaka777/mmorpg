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
  { id: 'phantom', name: '幻影騎士', title: '訓練用の幻影', cast: 'knight_boss', scale: 0.48, lvOff: 3, hpMul: 2.8, atkMul: 0.11, speed: 4.2, desc: '霧城の騎士王を模した幻影。ガード不能の薙ぎ払いに注意。', need: (s) => s.cleared.includes(2), needText: '第2層 攻略後' },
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
export const GUILD_FOUND_COST = 2000;
export const GUILD_FOUND_RANK = 'D';
export const EMBLEM_COLORS = ['#e8c46a', '#e8505a', '#5aa0e8', '#7ad06a', '#c58bff', '#f0f0f0'];
