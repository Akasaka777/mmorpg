// Guild quests. Main quests drive the story; side quests (掲示板 / NPC) give extra rewards.
import { killExp } from './levels.js';
export const QUESTS = {
  m1_1: { floor: 1, main: true, title: '剣の徒、最初の一歩', desc: '正門を出た先「風見の丘」でスラリムを3体倒そう。', obj: { type: 'kill', targets: ['slalim'], n: 3 }, reward: { exp: 45, cr: 100, items: { potion_s: 3 } }, next: 'm1_2', hint: '左クリックで攻撃。連打でコンボになる。' },
  m1_2: { floor: 1, main: true, title: '草むらに潜む牙', desc: '「狼伏せの草むら」に潜み、旅人を襲うバイト・ウルフを4体討伐する。', obj: { type: 'kill', targets: ['bite_wolf'], n: 4 }, reward: { exp: 140, cr: 220, items: { potion_s: 2, tonic_atk: 1 } }, next: 'm1_3', hint: '背の高い草むらには狼が潜んでいる。草が揺れたら身構えよう。右クリック長押しでガード。敵の攻撃が当たる瞬間、ガード中に左クリックでパリィ！' },
  m1_3: { floor: 1, main: true, title: '草原の守護者', desc: '草原のどこかに隠された迷宮楼を探し出し、階段で最上階へ登って守護者《ガルヴォルグ・ザ・ファング》を討て。', obj: { type: 'boss', floor: 1 }, reward: { exp: 300, cr: 600 }, next: 'm2_1', hint: '迷宮楼は霧に覆われた島のどこかにある。ミニマップの点線の円（捜索範囲）を目指そう。塔の中は階段で上の階へ。' },
  s1_1: { floor: 1, title: '畑を荒らす草兎', giver: 'board', desc: '畑を荒らすグラス・ラビットを5体狩ってほしい。', obj: { type: 'kill', targets: ['grass_rabbit'], n: 5 }, reward: { exp: 70, cr: 160, items: { fang: 2 } } },
  s1_2: { floor: 1, title: '苔むす大猪', giver: 'board', desc: '「苔むす大猪の窪」に棲む巨大な猪《ザ・グリーン・ボア》が、街道の柵を壊して回っている。討伐を頼む。', obj: { type: 'elite', floor: 1, boss: 'green_boar' }, reward: { exp: 220, cr: 420, items: { gem: 1, potion_m: 1 } } },
  s1_3: { floor: 1, title: '鍛冶屋の頼みごと', giver: 'garrd', desc: '獣の毛皮を3枚、鍛冶屋ガルドに届ける。', obj: { type: 'collect', item: 'fur', n: 3 }, reward: { exp: 90, cr: 150, items: { fang: 2, potion_s: 2 } } },
  s1_4: { floor: 1, title: '草波の白い影', giver: 'board', desc: '「花狼の草庭」で花をまとった狼《ウルフ・オブ・メドウ》を見たという者が続いている。草波に消える狼を討ち取ってほしい。', obj: { type: 'elite', floor: 1, boss: 'meadow_wolf' }, reward: { exp: 220, cr: 420, items: { gem: 1, potion_m: 1 } } },
  // floor 2 (v0.15): the pastures 荒角の牧草地
  m2_1: { floor: 2, main: true, title: '荒ぶる牧草地', desc: '牧場跡の街道をふさぐ猛牛「ストンプ・ブル」を5頭討伐する。', obj: { type: 'kill', targets: ['stomp_bull'], n: 5 }, reward: { exp: 420, cr: 600, items: { potion_m: 2 } }, next: 'm2_2', hint: '猛牛は「崩れ柵の放牧地」に多い。突進をかわすと、向きを直す間は隙だらけになる。地響きがしたら牛の群れが横切る合図。石垣の陰か、柵の外へ逃げよう。' },
  m2_2: { floor: 2, main: true, title: '石垣の下の巣', desc: '石垣を掘り崩す「クロー・モール」と「ビートラス」を合わせて8体討伐し、牧場の石垣を守る。', obj: { type: 'kill', targets: ['claw_mole', 'beetlass'], n: 8 }, reward: { exp: 700, cr: 900, items: { gem: 1 } }, next: 'm2_3', hint: 'ビートラスは石垣や物陰から群れで近づいてくる。転がってきたら避けて、ひっくり返った腹を狙おう。クロー・モールは土の盛り上がりが足元に来る前に離れること。' },
  m2_3: { floor: 2, main: true, title: '牧草地の覇者', desc: '丘陵のどこかにそびえる迷宮楼を見つけ、最上階に待つ《タウルガン・ザ・ホーン》を討て。', obj: { type: 'boss', floor: 2 }, reward: { exp: 900, cr: 1400 }, next: 'm3_1', hint: '大斧の叩きつけのあとは腕が止まる。そこが攻めどきだ。体力が半分を切ると斧を捨て、四つ足で突進を繰り返してくる。' },
  s2_1: { floor: 2, title: '空からの羽毛', giver: 'board', desc: '洗濯物を羽毛だらけにするフェザー・ダックを6羽追い払ってほしい。', obj: { type: 'kill', targets: ['feather_duck'], n: 6 }, reward: { exp: 300, cr: 450, items: { potion_m: 1 } } },
  s2_2: { floor: 2, title: '丈夫な角を求む', giver: 'garrd', desc: '荒牛の角を3本、鍛冶屋ガルドに届ける。', obj: { type: 'collect', item: 'bull_horn', n: 3 }, reward: { exp: 260, cr: 400, items: { gem: 1 } } },
  s2_3: { floor: 2, title: '搾りたての一杯', giver: 'elna', desc: 'ミルク・ゴートが落とす山羊の濃乳を4つ、よろず屋エルナに届ける。', obj: { type: 'collect', item: 'goat_milk', n: 4 }, reward: { exp: 300, cr: 450, items: { potion_m: 2 } } },
  s2_4: { floor: 2, title: '怒れる蹄', giver: 'board', desc: '「怒牛の囲い場」に居座る荒牛《ザ・レイジング・ブル》が、近づく者を片端から踏み荒らしている。討伐を頼む。', obj: { type: 'elite', floor: 2, boss: 'raging_bull' }, reward: { exp: 560, cr: 820, items: { gem: 1, potion_m: 2 } }, hint: '突進を石垣にぶつけさせると、数秒のあいだひるむ。' },
  s2_5: { floor: 2, title: '砕かれた石垣', giver: 'board', desc: '「猛牛の石垣砦」に棲む《〈〈猛牛〉〉ホーン・ザ・クラッシャー》が、直したばかりの石垣を次々に砕いている。討伐を頼む。', obj: { type: 'elite', floor: 2, boss: 'horn_crusher' }, reward: { exp: 560, cr: 820, items: { gem: 1, potion_m: 2 } }, hint: '石垣を背にして突進を誘おう。破片は扇状に飛ぶので、横へ回り込むこと。' },
  // floor 3 (v0.18): the forest 樹王の森
  m3_1: { floor: 3, main: true, title: '根張りの森へ', desc: '街道のわきに根を下ろし、通りかかる者を打ちすえる若木の精「トレンティス」を6体討伐する。', obj: { type: 'kill', targets: ['trentis'], n: 6 }, reward: { exp: 1100, cr: 1200, items: { potion_m: 2 } }, next: 'm3_2', hint: 'トレンティスは「苔むす倒木原」に多い。つるを伸ばしきった時が攻めどきだ。道をふさぐ大樹の根は、低いところなら飛び越えられる。高い根は下をくぐるか、端を回り込もう。' },
  m3_2: { floor: 3, main: true, title: '樹守の灯籠', desc: '森に立つ3つの「樹守の灯籠」に火を灯し、奥で歩きまわる木々を鎮める。', obj: { type: 'beacon', n: 3 }, reward: { exp: 1200, cr: 1500, items: { gem: 1 } }, next: 'm3_3', hint: '灯籠はミニマップの◆印。近づいて「調べる」（初期設定はFキー）。奥へ進むほど木が動き出し、そばを通ると枝を振り下ろしてくる。灯籠の火が届くところでは、木はおとなしくなる。' },
  m3_3: { floor: 3, main: true, title: '千年の樹王', desc: '樹王の森に隠れた迷宮楼を探し、最上階に根を張る《〈〈樹王〉〉トレント・ザ・ガーディアン》を討て。', obj: { type: 'boss', floor: 3 }, reward: { exp: 2000, cr: 3000 }, next: null, hint: '樹王はその場から動かない。まわりの「縛りつる」をすべて断つと、しばらく倒れ込む。広間の火鉢に刃をかざすと、しばらく剣に火が移る。木は火を嫌う。床が根に覆われたら、3つの切り株の上へ。' },
  s3_1: { floor: 3, title: '樹皮の下の眼', giver: 'board', desc: '木こりたちが、幹に化けたクモに怯えて森へ入れない。バーク・スパイダーを6体退治してほしい。', obj: { type: 'kill', targets: ['bark_spider'], n: 6 }, reward: { exp: 900, cr: 900, items: { gem: 1 } }, hint: '木の下を通る時は、幹の模様に気をつけよう。落ちてきたところをかわすか受け止めると、ひっくり返って腹を見せる。' },
  s3_2: { floor: 3, title: '鹿骨の面', giver: 'board', desc: '「狩人の罠場」から、罠にかかった旅人が次々に運ばれてくる。鹿の頭骨をかぶった狩人《ハンター・イン・フォレスト》を討伐してほしい。', obj: { type: 'elite', floor: 3, boss: 'forest_hunter' }, reward: { exp: 1500, cr: 1600, items: { gem: 2 } }, hint: '溜め撃ちの直後に距離を詰めよう。落ち葉にまぎれたトラバサミは、武器を振れば先に閉じさせられる。' },
  s3_3: { floor: 3, title: '鉄割りの焼き菓子', giver: 'elna', desc: '鉄割りの木の実を4つ、よろず屋エルナに届ける。ナッツ・スクワレルがため込んでいるらしい。', obj: { type: 'collect', item: 'hard_nut', n: 4 }, reward: { exp: 800, cr: 1000, items: { potion_l: 1 } } },
  // the master of 体術 (v0.13; on floor 3 since v0.16); done, the martial arts are learnt (game.js learnMartialArts)
  s3_4: { floor: 3, title: '奪われた型の書', giver: 'haku', teach: '体術', desc: '師範ハクエンが、道場に代々伝わる《型の書》をリスにさらわれた。ナッツ・スクワレルを8匹こらしめて書を取り返し、訓練場のそばにいる師範へ届けよう。', obj: { type: 'kill', targets: ['nuts_squirrel'], n: 8 }, reward: { exp: 1200, cr: 1200, items: { potion_l: 1 } }, hint: 'ナッツ・スクワレルは「木漏れ日の小径」に多い。樹上から木の実を投げてくるので、根や幹の陰を使おう。達成したら、街の訓練場のそばの師範ハクエンに報告しよう。' },
  s3_5: { floor: 3, title: '微睡む老木', giver: 'board', desc: '「老木の円座」で眠っていた《ジ・エルダー・トレント》が目を覚まし、近くの村へ根を伸ばしはじめた。討伐を頼む。', obj: { type: 'elite', floor: 3, boss: 'elder_treant' }, reward: { exp: 1500, cr: 1600, items: { gem: 2 } }, hint: '老木は動けないが、つるがあるうちは幹に刃が通らない。先に「縛りつる」をすべて断とう。' },
  s3_6: { floor: 3, title: '刃を研ぐ牙', giver: 'garrd', desc: 'とげ蛇の牙を3本、鍛冶屋ガルドに届ける。', obj: { type: 'collect', item: 'viper_fang', n: 3 }, reward: { exp: 800, cr: 1000, items: { gem: 1 } } },
};
// generated quests for floors 4-100. Rewards follow the floor's level: EXP in "enemies of that level" (killExp), crowns
// like the enemies' own drops
export function genQuests(floor, f) {
  const out = {};
  const zl = f.lv[0] + 2, el = f.dungeon.lv[0], bl = f.boss.lv;
  const ex = (lv, k) => Math.round(killExp(lv) * k), cr = (lv, k) => Math.round((4 + 2.2 * lv) * k);
  out['g' + floor + '_boss'] = { floor, main: true, title: `${f.name}の守護者`, desc: `島に隠れた迷宮楼を探し出し、最上階に待つ《${f.boss.name}》を討て。`, obj: { type: 'boss', floor }, reward: { exp: ex(bl, 10), cr: cr(bl, 12) }, next: floor < 100 ? 'g' + (floor + 1) + '_scout' : null };
  // scouting the wild quarter comes first: reporting it to the guild unseals the tower (v2.2)
  out['g' + floor + '_scout'] = { floor, main: true, title: `${f.name}の調査`, desc: `正門の外に広がる島の魔物を12体討伐し、ギルドに報告して迷宮楼の封印を解く許可を得よう。`, obj: { type: 'kill', targets: f.zones.flatMap((z) => z.enemies), n: 12 }, reward: { exp: ex(zl, 5), cr: cr(zl, 8), items: { potion_m: 1 } }, next: 'g' + floor + '_boss' };
  const t = f.zones[1].enemies[0];
  out['g' + floor + '_hunt'] = { floor, title: '討伐依頼：' + f.zones[1].name, giver: 'board', desc: `周辺の魔物を10体討伐する。`, obj: { type: 'kill', targets: f.zones.flatMap((z) => z.enemies), n: 10 }, reward: { exp: ex(zl, 4), cr: cr(zl, 6), items: { potion_m: 2 } } };
  out['g' + floor + '_elite'] = { floor, title: '強敵出現：' + (f.zones[4].elite ? f.zones[4].elite.name : f.zones[4].areaBoss ? f.zones[4].areaBoss.name : ''), giver: 'board', desc: `${(f.zones[4].areaBoss && f.zones[4].areaBoss.lair) || f.zones[4].name}に現れた強敵を倒せ。`, obj: { type: 'elite', floor }, reward: { exp: ex(el, 6), cr: cr(el, 10), items: { gem: 1 } } };
  void t;
  return out;
}
