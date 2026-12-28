// Guild quests. Main quests drive the story; side quests (掲示板 / NPC) give extra rewards.
import { killExp } from './levels.js';
export const QUESTS = {
  m1_1: { floor: 1, main: true, title: '剣の徒、最初の一歩', desc: '北門を出た先「風見の丘」でスラリムを3体倒そう。', obj: { type: 'kill', targets: ['slalim'], n: 3 }, reward: { exp: 45, cr: 100, items: { potion_s: 3 } }, next: 'm1_2', hint: '左クリックで攻撃。連打でコンボになる。' },
  m1_2: { floor: 1, main: true, title: '草むらに潜む牙', desc: '「狼伏せの草むら」に潜み、旅人を襲うバイト・ウルフを4体討伐する。', obj: { type: 'kill', targets: ['bite_wolf'], n: 4 }, reward: { exp: 140, cr: 220, items: { potion_s: 2, tonic_atk: 1 } }, next: 'm1_3', hint: '背の高い草むらには狼が潜んでいる。草が揺れたら身構えよう。右クリック長押しでガード。敵の攻撃が当たる瞬間、ガード中に左クリックでパリィ！' },
  m1_3: { floor: 1, main: true, title: '草原の守護者', desc: '草原のどこかに隠された迷宮楼を探し出し、階段で最上階へ登って守護者《ガルヴォルグ・ザ・ファング》を討て。', obj: { type: 'boss', floor: 1 }, reward: { exp: 300, cr: 600 }, next: 'm2_1', hint: '迷宮楼は霧に覆われた島のどこかにある。ミニマップの点線の円（捜索範囲）を目指そう。塔の中は階段で上の階へ。' },
  s1_1: { floor: 1, title: '畑を荒らす草兎', giver: 'board', desc: '畑を荒らすグラス・ラビットを5体狩ってほしい。', obj: { type: 'kill', targets: ['grass_rabbit'], n: 5 }, reward: { exp: 70, cr: 160, items: { fang: 2 } } },
  s1_2: { floor: 1, title: '苔むす大猪', giver: 'board', desc: '「苔むす大猪の窪」に棲む巨大な猪《ザ・グリーン・ボア》が、街道の柵を壊して回っている。討伐を頼む。', obj: { type: 'elite', floor: 1, boss: 'green_boar' }, reward: { exp: 220, cr: 420, items: { gem: 1, potion_m: 1 } } },
  s1_3: { floor: 1, title: '鍛冶屋の頼みごと', giver: 'garrd', desc: '獣の毛皮を3枚、鍛冶屋ガルドに届ける。', obj: { type: 'collect', item: 'fur', n: 3 }, reward: { exp: 90, cr: 150, items: { fang: 2, potion_s: 2 } } },
  s1_4: { floor: 1, title: '草波の白い影', giver: 'board', desc: '「花狼の草庭」で花をまとった狼《ウルフ・オブ・メドウ》を見たという者が続いている。草波に消える狼を討ち取ってほしい。', obj: { type: 'elite', floor: 1, boss: 'meadow_wolf' }, reward: { exp: 220, cr: 420, items: { gem: 1, potion_m: 1 } } },
  m2_1: { floor: 2, main: true, title: '鉱山町の異変', desc: '旅人を襲う「黒鴉団」の盗賊を5人退治する。', obj: { type: 'kill', targets: ['bandit'], n: 5 }, reward: { exp: 420, cr: 600, items: { potion_m: 2 } }, next: 'm2_2' },
  m2_2: { floor: 2, main: true, title: '黒鴉団の首領', desc: '「落日の採掘場」に潜む首領ヴォルクを打ち倒せ。', obj: { type: 'elite', floor: 2 }, reward: { exp: 700, cr: 900, items: { gem: 1 } }, next: 'm2_3', hint: '首領の縄張りはミニマップの◆印の先。Esc → MAP で全体マップも確認できる。' },
  m2_3: { floor: 2, main: true, title: '峡谷の守護者', desc: '峡谷のどこかにそびえる迷宮楼を見つけ、最上階に座す《岩窟の巨像ゴルドロス》を討て。', obj: { type: 'boss', floor: 2 }, reward: { exp: 900, cr: 1400 }, next: 'm3_1' },
  s2_1: { floor: 2, title: '洞窟蝙蝠の群れ', giver: 'board', desc: 'ケイブバットを6体退治してほしい。', obj: { type: 'kill', targets: ['bat'], n: 6 }, reward: { exp: 300, cr: 450, items: { potion_m: 1 } } },
  s2_2: { floor: 2, title: '良質な鉄を求む', giver: 'garrd', desc: '鉄鉱石を4つガルドに届ける。', obj: { type: 'collect', item: 'iron', n: 4 }, reward: { exp: 260, cr: 400, items: { gem: 1 } } },
  s2_3: { floor: 2, title: '動く岩', giver: 'board', desc: 'ストーンゴーレムを3体破壊せよ。', obj: { type: 'kill', targets: ['golem_small'], n: 3 }, reward: { exp: 360, cr: 520, items: { core: 2 } } },
  m3_1: { floor: 3, main: true, title: '霧の向こうへ', desc: '墓所から溢れたスケルトン兵を6体倒す。', obj: { type: 'kill', targets: ['skeleton'], n: 6 }, reward: { exp: 1100, cr: 1200, items: { potion_m: 2 } }, next: 'm3_2' },
  m3_2: { floor: 3, main: true, title: '灯火を掲げよ', desc: '森に点在する3つの古い篝火に火を灯し、古城への道を照らす。', obj: { type: 'beacon', n: 3 }, reward: { exp: 1200, cr: 1500, items: { gem: 1 } }, next: 'm3_3', hint: '篝火はミニマップの◆印。近づいて「調べる」（初期設定はFキー）。' },
  m3_3: { floor: 3, main: true, title: '霧城の守護者', desc: '霧の森に隠れた迷宮楼を探し、最上階の《亡霊騎士王ヴァルガ》を討て。', obj: { type: 'boss', floor: 3 }, reward: { exp: 2000, cr: 3000 }, next: null },
  s3_1: { floor: 3, title: '迷い火の浄化', giver: 'board', desc: 'ウィスプを6体鎮めてほしい。', obj: { type: 'kill', targets: ['wisp', 'wisp_dark'], n: 6 }, reward: { exp: 900, cr: 900, items: { ecto: 2 } } },
  s3_2: { floor: 3, title: '彷徨う近衛騎士', giver: 'board', desc: '古城の外郭を彷徨う近衛騎士を眠らせてほしい。', obj: { type: 'elite', floor: 3 }, reward: { exp: 1500, cr: 1600, items: { gem: 2 } } },
  s3_3: { floor: 3, title: '霊光の研究', giver: 'elna', desc: '霊光の欠片を4つエルナに届ける。', obj: { type: 'collect', item: 'ecto', n: 4 }, reward: { exp: 800, cr: 1000, items: { potion_l: 1 } } },
  // floor 5 (v0.13): the master of 体術; done, the martial arts are learnt (game.js learnMartialArts)
  s5_1: { floor: 5, title: '奪われた型の書', giver: 'haku', teach: '体術', desc: '春霞の里の師範ハクエンが、代々伝わる《型の書》を盗賊に奪われた。盗賊を8人倒して書を取り返し、訓練場のそばにいる師範へ届けよう。', obj: { type: 'kill', targets: ['bandit'], n: 8 }, reward: { exp: Math.round(killExp(33) * 6), cr: Math.round((4 + 2.2 * 33) * 8), items: { potion_l: 2 } }, hint: '盗賊は北門の外の野にいる。達成したら、街の訓練場のそばの師範ハクエンに報告しよう。' },
};
// generated quests for floors 4-100. Rewards follow the floor's level: EXP in "enemies of that level" (killExp), crowns
// like the enemies' own drops
export function genQuests(floor, f) {
  const out = {};
  const zl = f.lv[0] + 2, el = f.dungeon.lv[0], bl = f.boss.lv;
  const ex = (lv, k) => Math.round(killExp(lv) * k), cr = (lv, k) => Math.round((4 + 2.2 * lv) * k);
  out['g' + floor + '_boss'] = { floor, main: true, title: `${f.name}の守護者`, desc: `島に隠れた迷宮楼を探し出し、最上階に待つ《${f.boss.name}》を討て。`, obj: { type: 'boss', floor }, reward: { exp: ex(bl, 10), cr: cr(bl, 12) }, next: floor < 100 ? 'g' + (floor + 1) + '_scout' : null };
  // scouting the wild quarter comes first: reporting it to the guild unseals the tower (v2.2)
  out['g' + floor + '_scout'] = { floor, main: true, title: `${f.name}の調査`, desc: `北門の外に広がる島の魔物を12体討伐し、ギルドに報告して迷宮楼の封印を解く許可を得よう。`, obj: { type: 'kill', targets: f.zones.flatMap((z) => z.enemies), n: 12 }, reward: { exp: ex(zl, 5), cr: cr(zl, 8), items: { potion_m: 1 } }, next: 'g' + floor + '_boss' };
  const t = f.zones[1].enemies[0];
  out['g' + floor + '_hunt'] = { floor, title: '討伐依頼：' + f.zones[1].name, giver: 'board', desc: `周辺の魔物を10体討伐する。`, obj: { type: 'kill', targets: f.zones.flatMap((z) => z.enemies), n: 10 }, reward: { exp: ex(zl, 4), cr: cr(zl, 6), items: { potion_m: 2 } } };
  out['g' + floor + '_elite'] = { floor, title: '強敵出現：' + (f.zones[4].elite ? f.zones[4].elite.name : f.zones[4].areaBoss ? f.zones[4].areaBoss.name : ''), giver: 'board', desc: `${(f.zones[4].areaBoss && f.zones[4].areaBoss.lair) || f.zones[4].name}に現れた強敵を倒せ。`, obj: { type: 'elite', floor }, reward: { exp: ex(el, 6), cr: cr(el, 10), items: { gem: 1 } } };
  void t;
  return out;
}
