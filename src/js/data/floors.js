// Floor definitions. Floors 1-3 are hand-authored (story chapter); 4-100 are generated from templates.
import { THEME_CYCLE } from './themes.js';
import { RNG } from '../core/util.js';
import { floorLv0, MAX_LEVEL } from './levels.js';
import { bossHp } from './enemies.js';

const HAND = [
  // floor 1 (v0.11): the plains 牙鳴りの草原, warm and clear with a light breeze: gentle hills one can see across, and tall grass
  // the wolves lie in wait in (world/tallgrass.js). Two area bosses, each on ground of its own; the guardian is ガルヴォルグ.
  { id: 1, title: '牙鳴りの草原', fieldName: '牙鳴りの草原', town: '始まりの街 リュミエール', theme: 'meadow', seed: 1101, mirror: false, special: true, relief: 'hills', tall: true, trees: 0.5, particles: 'breeze',
    zones: [ { name: '風見の丘', enemies: ['slalim', 'grass_rabbit'] }, { name: '白詰草の野', enemies: ['horn_rat', 'leaf_wasp', 'slalim'] }, { name: '狼伏せの草むら', enemies: ['bite_wolf', 'bite_wolf', 'horn_rat'] }, { name: '迷宮楼の麓', enemies: ['bite_wolf', 'leaf_wasp'] },
      { name: '大猪の踏み跡', enemies: ['horn_rat', 'grass_rabbit', 'bite_wolf'],
        areaBoss: { id: 'green_boar', type: 'green_boar', name: 'ザ・グリーン・ボア', title: '牙鳴りの草原の古猪', lv: 7, ai: 'boar', scale: 2.6, hp: 2700, expMul: 0.5, drops: 'satyros', respawn: 1800, lair: '牙鳴りの草原　苔むす大猪の窪' } },
      { name: '花野の外れ', enemies: ['bite_wolf', 'leaf_wasp'],
        areaBoss: { id: 'meadow_wolf', type: 'meadow_wolf', name: 'ウルフ・オブ・メドウ', title: '草波に消える花冠の狼', lv: 7, ai: 'meadow', scale: 2.4, hp: 2400, expMul: 0.5, drops: 'ratatosk', respawn: 1800, lair: '牙鳴りの草原　花狼の草庭', grass: true } } ],
    lv: [1, 6], dungeon: { enemies: ['dart_mole', 'ritter_pup', 'den_wolf', 'barrow_rat'], guard: 'fang_guard', lv: [6, 7] },
    boss: { id: 'galvorg', type: 'galvorg', name: 'ガルヴォルグ・ザ・ファング', title: '牙鳴りの草原の覇者', lv: 8, ai: 'fang', scale: 2.7, hp: 3600, drops: 'galvorg', grass: true } },
  // floor 2 (v0.15): the pastures 荒角の牧草地, a forsaken ranch on open hills: paddocks of wooden fences and stone walls
  // (world/ranch.js), sun and passing showers (game/weather.js), and the wild herd that thunders through now and then (game/herd.js).
  { id: 2, title: '荒角の牧草地', fieldName: '荒角の牧草地', town: '牧場町 ホルンフェルト', theme: 'ranch', seed: 2203, mirror: true, special: true, relief: 'hills', ranch: true, showers: true, herd: true, trees: 0.35, particles: 'breeze',
    zones: [ { name: '水飲み場の原', enemies: ['milk_goat', 'feather_duck'] }, { name: '石垣の丘', enemies: ['beetlass', 'milk_goat', 'claw_mole'] }, { name: '崩れ柵の放牧地', enemies: ['stomp_bull', 'stomp_bull', 'milk_goat'] }, { name: '迷宮楼の麓', enemies: ['stomp_bull', 'claw_mole', 'feather_duck'] },
      { name: '怒牛の足跡', enemies: ['stomp_bull', 'beetlass', 'claw_mole'],
        areaBoss: { id: 'raging_bull', type: 'raging_bull', name: 'ザ・レイジング・ブル', title: '怒りの蹄を鳴らす荒牛', lv: 14, ai: 'raging', scale: 2.3, hp: 5000, expMul: 0.5, drops: 'pishacha', respawn: 1800, lair: '荒角の牧草地　怒牛の囲い場', walls: true } },
      { name: '砕けた石垣', enemies: ['stomp_bull', 'feather_duck', 'beetlass'],
        areaBoss: { id: 'horn_crusher', type: 'horn_crusher', name: '〈〈猛牛〉〉ホーン・ザ・クラッシャー', title: '石垣を砕く鉄輪の角', lv: 14, ai: 'crusher', scale: 2.4, hp: 5200, expMul: 0.5, drops: 'zhangjue', respawn: 1800, lair: '荒角の牧草地　猛牛の石垣砦', walls: true } } ],
    lv: [7, 13], dungeon: { enemies: ['hay_golem', 'stall_bat', 'pen_bull', 'chain_goat'], guard: 'horn_keeper', lv: [13, 14] },
    boss: { id: 'taurgan', type: 'taurgan', name: 'タウルガン・ザ・ホーン', title: '荒角の牧草地の覇者', lv: 15, ai: 'taurgan', scale: 2.3, hp: 6700, drops: 'taurgan' } },
  // floor 3 (v0.18): the broad-leaved forest 樹王の森 in calm light between the leaves. The roots of its great trees lie across the
  // ways, and the further in one goes the more of the trees are awake (world/grove.js). The guardian's hall is the heart of the
  // king tree: roots over the floor and three hard stumps to stand on.
  { id: 3, title: '樹王の森', fieldName: '樹王の森', town: '根張りの町 ヴルツェルハイム', theme: 'grove', seed: 3307, mirror: false, special: true, relief: 'hills', grove: true, trees: 2.4, particles: 'komorebi',
    zones: [ { name: '木漏れ日の小径', enemies: ['nuts_squirrel', 'moss_deer'] }, { name: '苔むす倒木原', enemies: ['moss_deer', 'trentis', 'nuts_squirrel'] }, { name: '絡み根の谷', enemies: ['thorn_viper', 'bark_spider', 'trentis'] }, { name: '迷宮楼の麓', enemies: ['bark_spider', 'thorn_viper', 'moss_deer'] },
      { name: '狩人の獣道', enemies: ['moss_deer', 'thorn_viper', 'nuts_squirrel'],
        areaBoss: { id: 'forest_hunter', type: 'forest_hunter', name: 'ハンター・イン・フォレスト', title: '落ち葉をまとう鹿骨の狩人', lv: 21, ai: 'hunter', scale: 1.15, hp: 7400, expMul: 0.5, drops: 'goemon', respawn: 1800, lair: '樹王の森　狩人の罠場' } },
      { name: '老木の寝床', enemies: ['trentis', 'bark_spider', 'thorn_viper'],
        areaBoss: { id: 'elder_treant', type: 'elder_treant', name: 'ジ・エルダー・トレント', title: '微睡むひび割れの老木', lv: 21, ai: 'elder', scale: 3, hp: 8200, expMul: 0.5, drops: 'wani', respawn: 1800, lair: '樹王の森　老木の円座' } } ],
    lv: [14, 20], dungeon: { enemies: ['ring_beetle', 'seed_pixie', 'sap_slime', 'root_snake'], guard: 'heart_treant', lv: [20, 21] },
    boss: { id: 'treant_guardian', type: 'treant_guardian', name: '〈〈樹王〉〉トレント・ザ・ガーディアン', title: '樹王の森の覇者', lv: 22, ai: 'treeking', scale: 4.4, hp: 10600, drops: 'pastoralis', stumps: true } },
];

const TOWN_NAMES = ['アルデン', 'ベルフォート', 'シルヴァナ', 'ドラグモア', 'エルメス', 'フィオレ', 'グラナート', 'ハーヴェン', 'イリス', 'ヨルムント', 'カナリア', 'ルクスヴィル', 'モルゲン', 'ネーベル', 'オルティア', 'プリム', 'クォーツ', 'ローゼン', 'ソルティア', 'テラノス'];
const TITLE_PARTS = { meadow: ['碧風の丘陵', '星屑の草原', '揺り籠の野'], canyon: ['灼熱の断崖', '砂塵の峡谷', '琥珀の岩原'], mistwood: ['宵闇の樹海', '霧雨の湿原', '月光の森'], snow: ['白銀の雪原', '氷晶の高原', '凍て星の峰'], sakura: ['花吹雪の庭園', '薄紅の丘', '春霞の里'], volcano: ['紅蓮の火山帯', '灰燼の荒野', '溶岩の大地'] };
const ENEMY_SETS = { meadow: ['slime', 'rabbit', 'wolf', 'boar'], canyon: ['bat', 'bandit', 'iron_boar', 'golem_small'], mistwood: ['wisp', 'shadow_wolf', 'skeleton', 'wisp_dark'], snow: ['slime_blue', 'wolf', 'golem_small', 'wisp'], sakura: ['slime', 'rabbit', 'bandit', 'wisp'], volcano: ['fire_bat', 'slime_red', 'golem_small', 'iron_boar'] };
const BOSS_TEMPLATES = [
  { type: 'wolf_king', ai: 'beast', names: ['天狼', '嵐牙', '月喰い', '雷吼'], suffix: 'の獣王', scale: 2.7 },
  { type: 'golem_boss', ai: 'golem', names: ['鉄壁', '紅蓮', '氷河', '黄昏'], suffix: 'の巨像', scale: 2.5 },
  { type: 'knight_boss', ai: 'knight', names: ['黒曜', '蒼炎', '深淵', '白夜'], suffix: 'の騎士王', scale: 2.2 },
  { type: 'slime_king', ai: 'slime', names: ['黄金', '虹色', '暴食', '千変'], suffix: 'のスライム王', scale: 3.2 },
];

// floor 50 (v4.2): a hand-made floor among the generated ones. The floor is 氷核の心臓部; its wild is the snowfield
// 氷結の雪原 with its own monsters, and beyond the deepest zone the ice dragon コアリス (an area boss that comes back a while after
// it falls) waits instead of a field elite, on ground of its own (v0.5.3: 氷帝の巣, a hollow ringed by cliffs, see lair.js).
// The guardian of the labyrinth is the ancient dragon ヴァルグリム.
function floor50(f) {
  const area = '氷結の雪原', cap = (v) => Math.min(MAX_LEVEL, v), alv = cap(f.lv[1] + 1);
  return {
    title: '氷核の心臓部', fieldName: area, theme: 'snow', variantHue: 0, special: true,
    zones: [
      { name: area + '　凍て風の入口', enemies: ['snow_slime', 'frost_owl'] },
      { name: area + '　霧氷の丘', enemies: ['frost_owl', 'frost_lizard', 'snow_slime'] },
      { name: area + '　白霧の谷', enemies: ['mist_bear', 'frost_lizard'] },
      { name: area + '　銀晶の森', enemies: ['silver_elemental', 'mist_bear', 'frost_lizard'] },
      { name: area + '　氷帝の参道', enemies: ['silver_elemental', 'mist_bear'],
        areaBoss: { id: 'coaris', type: 'ice_dragon', name: 'コアリス・ザ・アイス・コア・ドラゴン', title: `${area}の主`, lv: alv, ai: 'icedragon', scale: 2.2, hp: Math.round(bossHp(alv, 50) * 0.75), expMul: 0.5, drops: 'coaris', respawn: 1800, lair: area + '　氷帝の巣' } },
    ],
    dungeon: { enemies: ['mist_bear', 'frost_lizard', 'silver_elemental', 'frost_owl'], lv: f.dungeon.lv },
    boss: { ...f.boss, id: 'valgrim', type: 'dragon_boss', name: 'ヴァルグリム・ザ・エンシェントドラゴン', title: '氷核に眠る始原の古龍', ai: 'dragon', scale: 2.5, variant: false, drops: 'valgrim' },
  };
}

const cache = new Map();
export function getFloor(n) {
  if (cache.has(n)) return cache.get(n);
  let f;
  if (n <= HAND.length) f = { ...HAND[n - 1] };
  else {
    const rng = new RNG(n * 7919 + 13);
    const theme = THEME_CYCLE[(n - 1) % THEME_CYCLE.length];
    const set = ENEMY_SETS[theme];
    const lv0 = floorLv0(n), cap = (v) => Math.min(MAX_LEVEL, v);
    const zoneNames = ['の外れ', 'の丘', 'の谷', 'の奥地', 'の秘境'];
    const t = TITLE_PARTS[theme][n % 3];
    const tmpl = BOSS_TEMPLATES[(n - 4) % BOSS_TEMPLATES.length];
    f = {
      id: n, title: t, town: TOWN_NAMES[(n - 4) % TOWN_NAMES.length] + (n > 23 ? ['・ノヴァ', '・アルタ', '・ゼニス', '・ルーメ'][Math.floor((n - 24) / 20) % 4] : ''), theme, seed: 1000 + n * 101, mirror: n % 2 === 0, variantHue: ((n * 0.137) % 1) - 0.5,
      zones: zoneNames.map((zn, i) => ({ name: t.replace(/の.*$/, '') + zn, enemies: [set[i % 4], set[(i + 1) % 4], set[(i + 2) % 4]].slice(0, 2 + (i % 2)), ...(i === 4 ? { elite: { type: set[3], name: '異形の' + ['番人', '暴君', '徘徊者'][n % 3], scale: 1.7 } } : {}) })),
      lv: [lv0, cap(lv0 + 5)], dungeon: { enemies: set.slice(1), lv: [cap(lv0 + 5), cap(lv0 + 6)] },
      boss: { id: tmpl.type, type: tmpl.type, name: (n === 100 ? '管理者オルド' : tmpl.names[Math.floor(n / 4) % 4] + tmpl.suffix), title: `第${n}層の守護者`, lv: n === 100 ? MAX_LEVEL : cap(lv0 + 8), ai: n === 100 ? 'knight' : tmpl.ai, scale: tmpl.scale, hp: bossHp(n === 100 ? MAX_LEVEL : cap(lv0 + 8), n), variant: n !== 100 },
      generated: true,
    };
    if (n === 50) Object.assign(f, floor50(f));
    if (n === 100) { f.title = '天頂の聖域'; f.town = '最終拠点 ゼニス'; f.theme = 'sakura'; f.boss.type = 'ordo_boss'; f.boss.id = 'ordo_boss'; f.boss.scale = 2.4; f.boss.title = '塔の管理者'; f.boss.final = true; }
    void rng;
  }
  f.name = `第${n}層`;
  cache.set(n, f);
  return f;
}
export const LAST_STORY_FLOOR = 3;
export const MAX_FLOOR = 100;
