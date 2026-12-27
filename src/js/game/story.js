// Story scenes (original script). Each scene is a generator driven by the Director in game.js.
// d.say(name, text, portraitId) / d.narrate(lines) / d.wait(s) / d.focus(pos,opts) / d.release() / d.ordo(on) ...
export const SCENES = {
  *prologue(d) {
    yield* d.narrate([
      '西暦2041年――完全没入型VRMMO《Ars Gladii（アルス・グラディイ）》、正式サービス開始。',
      '空に浮かぶ巨大な白亜の城《アルス・スパイア》。百の層が積み重なり、層ごとに一つの大地が広がっている。',
      '魔法はない。頼れるのは、自らの手で磨く剣の技――《アルス》だけ。',
      'その日、数千の剣士たちは、始まりの街の広場で正午の鐘を待っていた。',
    ]);
  },
  *opening(d) {
    d.music('town');
    yield d.fadeIn();
    d.focus(d.townPos(0, -2), { dist: 13, pitch: 0.3, height: 2 });
    yield d.wait(1.2);
    d.chat('【全体】ハヤテ: ついに正式サービスだー！', '【全体】ミナ: 広場、人多すぎ笑', '【全体】Ren: 正午に何かイベントあるらしいよ');
    yield d.wait(1.5);
    d.sfx('bell'); yield d.wait(1.6); d.sfx('bell'); yield d.wait(1.2);
    d.darken(true); d.music('ordo');
    d.focus(d.spirePos(), { dist: 70, pitch: 0.32, height: 60 });
    yield d.wait(1.0);
    d.ordo(true);
    yield d.wait(2.2);
    yield* d.say('オルド', 'ようこそ、剣の徒よ。私はオルド――この塔を統べる管理者であり、記録者だ。', 'ordo');
    yield* d.say('オルド', '諸君に告げる。本日をもって外界への帰還――ログアウトの権能は、塔の頂《第百層》に預けられた。', 'ordo');
    d.chat('【全体】ジン: は？ ログアウトボタンが……ない！？', '【全体】アオイ: うそ、メニューから消えてる……', '【全体】Sora: 演出でしょ？ ……だよね？');
    yield* d.say('オルド', '恐れることはない。この世界で倒れても命までは奪わぬ。鐘のもとで再び目覚めるだけだ。', 'ordo');
    yield* d.say('オルド', 'だが扉を開く鍵はただ一つ。百の守護者を討ち、頂へ至ること。', 'ordo');
    yield* d.say('オルド', '私は知りたいのだ。人が自らの手で磨き上げる技――《アルス・グラディイ》が、どこまで届くのかを。', 'ordo');
    d.ordo(false); d.darken(false); d.music('town');
    yield d.wait(1.0);
    d.focus(d.playerPos(), { dist: 6.5, pitch: 0.28, height: 1.3 });
    d.chat('【全体】ツバサ: 頂上って……百層まであるんだろ？', '【全体】リリィ: 落ち着いて、まずは情報を集めよう');
    yield d.wait(0.6);
    d.npcTo('mira', d.playerFront(1.8));
    yield d.wait(1.4);
    yield* d.say('ミラ', 'あ、あの！ 大丈夫ですか？ 私、冒険者ギルドの受付をしているミラといいます。', 'mira');
    yield* d.say('ミラ', 'さっきの声のこと……私にもよく分からなくて。でも、ギルドはいつも通り開いています！', 'mira');
    d.spawnActor('rio', 'rio', d.playerFront(3.2, 1.6));
    yield d.wait(0.8);
    yield* d.say('リオ', '嘆いてたって扉は開かねえ。俺は行くぜ、頂上へ。', 'rio');
    yield* d.say('リオ', 'おまえも剣を持ってるなら、立ち止まってる暇はないだろ。……せいぜい置いていかれるなよ。', 'rio');
    d.actorTo('rio', d.townPos(0, -40)); yield d.wait(1.0);
    yield* d.say('ミラ', '……行っちゃいましたね。えっと、もしよければ、ギルドで最初の依頼を受けてみませんか？', 'mira');
    yield* d.say('ミラ', '北門の外の「風見の丘」に、スラリムが出るんです。剣の扱いに慣れるにはぴったりですよ。', 'mira');
    yield* d.say('ミラ', '移動はWASD、マウスで視点、左クリックで攻撃です。Escキーでメニューも開けますからね！', 'mira');
    d.removeActor('rio'); d.npcHome('mira');
    d.startQuest('m1_1');
    d.release();
  },
  *afterM1_1(d) {
    yield* d.say('ミラ', 'お疲れさまでした！ 初めてとは思えない剣さばきですね。', 'mira');
    yield* d.say('ミラ', '次は草むらの狼です。背の高い草に伏せていて、近づくと飛びかかってきます。草が揺れたら、右クリック長押しの《ガード》を使ってくださいね。', 'mira');
    yield* d.say('ミラ', 'それと――敵の攻撃が当たる瞬間に、ガード中に左クリック。これが《パリィ》です。成功すれば相手は大きく崩れます！', 'mira');
    yield* d.say('ミラ', 'あと、レベルが上がったらメニューの《ステータス》と《スキル》を見てみてください。強くなるのが実感できますよ。', 'mira');
  },
  *afterM1_2(d) {
    yield* d.say('ミラ', '狼の群れまで……！ もう立派な剣士ですね。', 'mira');
    yield* d.say('ミラ', 'この草原のどこかに、上の層へ続く《迷宮楼》が隠れているそうです。近づかないと姿が見えないので、霧に覆われた場所を歩いて探してみてください。', 'mira');
    yield* d.say('ミラ', '迷宮楼の大扉はFで開けられます。中は入り組んだ迷路で、階段で上へ登っていくんです。最上階の扉の奥に、第1層の守護者が待っています。', 'mira');
    yield* d.say('ミラ', '一人で心細いときは、Escメニューの《Party》から街の冒険者を誘ってみてくださいね。', 'mira');
    yield* d.say('ミラ', '守護者だけが武器や防具を落とします。手に入れたら、広場の鍛冶屋ガルドさんに鍛えてもらいましょう。', 'mira');
    yield* d.say('ミラ', '……どうか、無理だけはしないでくださいね。', 'mira');
  },
  *royalIntro(d) {
    yield* d.say('王国書記官 ユリウス', '剣の徒どのですね。王国書記官のユリウスと申します。陛下は塔に挑む皆さまを頼りにしておられます。', 'none');
    yield* d.say('王国書記官 ユリウス', 'こちらの《王国の手配書》には、街道の魔物討伐や物資の納品といった王国からの依頼を掲げております。', 'none');
    yield* d.say('王国書記官 ユリウス', '依頼を果たせば報酬とともに《王国の名声》が記録されます。名声が高まれば称号を授かり、乗合馬車や市場でも便宜が図られましょう。', 'none');
    yield* d.say('王国書記官 ユリウス', 'それから、討伐した魔物は王立書庫の《魔物図鑑》に記録しております。記録が増えれば、書庫から謝礼もお出ししますよ。', 'none');
  },
  *garrdIntro(d) {
    yield* d.say('ガルド', 'おう、新入り。鍛冶屋のガルドだ。ログアウトできねえ？ だったら俺は槌を振るうだけよ。', 'garrd');
    yield* d.say('ガルド', '武器も防具も、素材とクラウンがありゃ俺が鍛えてやる。強化値が上がるほど性能も伸びる。', 'garrd');
    yield* d.say('ガルド', '+5から先は《輝石》がいる。強敵が稀に落とす石だ。見つけたら持ってきな。', 'garrd');
  },
  *elnaIntro(d) {
    yield* d.say('エルナ', 'いらっしゃいませ〜！ よろず屋エルナへようこそ！', 'elna');
    yield* d.say('エルナ', '回復薬に秘薬、帰還の羽根まで何でもそろってるよ。いらない素材は買い取るからね！', 'elna');
  },
  *bossDoor1(d) {
    d.spawnActor('rio', 'rio', d.playerFront(3, -2));
    yield* d.say('リオ', '遅かったな。……おまえも一人か。', 'rio');
    yield* d.say('リオ', 'この先から、とんでもねえ気配がする。……今日だけは背中を預けてやる。足を引っ張るなよ！', 'rio');
    d.ally('rio');
  },
  *bossWin1(d) {
    yield* d.say('リオ', 'へっ……悪くない動きだったぜ。次の層でも、俺の前を走れると思うなよ。', 'rio');
    d.ordoVoice();
    yield* d.say('オルド', '見事だ。第一の守護者は倒れた。……その技、確かに記録した。', 'ordo');
    yield* d.say('ミラ', '（……今の声。どうしてだろう、とても懐かしい気がする）', 'mira');
  },
  *floor2Arrive(d) {
    yield* d.say('ガルド', 'よう、来たか！ この峡谷の鉄は質がいい。工房ごと引っ越してきたぜ。', 'garrd');
    yield* d.say('ミラ', '第2層へようこそ！ ……ふふ、不思議ですよね。私、どの層のギルドにもいるんです。', 'mira');
    yield* d.say('ミラ', 'それより大変なんです。「黒鴉団」と名乗る人たちが、街道で旅人を襲っていて……。', 'mira');
  },
  *volkDown(d) {
    yield* d.say('ヴォルク', 'ちっ……どうせ死なねえ世界だ。好きにやって何が悪い……！', 'bandit_boss');
    d.spawnActor('rio', 'rio', d.playerFront(3, 2));
    yield* d.say('リオ', '死なねえから何をしてもいい？ 違うだろ。ここで生きてる限り、ここも俺たちの現実だ。', 'rio');
    yield* d.say('ヴォルク', '……覚えてやがれ。', 'bandit_boss');
    d.removeActor('rio');
  },
  *bossDoor2(d) {
    d.spawnActor('rio', 'rio', d.playerFront(3, -2));
    yield* d.say('リオ', 'また会ったな。岩の化け物だってよ。……今度は俺がとどめを刺す。', 'rio');
    d.ally('rio');
  },
  *bossWin2(d) {
    d.ordoVoice();
    yield* d.say('オルド', '第二の守護者も倒れたか。……人の技は、時に私の予測を超える。', 'ordo');
    yield* d.say('？？？', '『――オルド。君はこの塔で、何を学ぶつもりだい？』', 'none');
    yield* d.say('リオ', '……今の、誰の声だ？ 記憶の欠片から聞こえた気がしたが。', 'rio');
  },
  *floor3Arrive(d) {
    yield* d.say('ミラ', '第3層は深い霧の森です。古城へ続く道は、霧に閉ざされていて……', 'mira');
    yield* d.say('ミラ', '森に眠る古い篝火に火を灯せば、霧が晴れるという言い伝えが……っ、ザザ……', 'mira');
    yield* d.say('ミラ', '……あ、ごめんなさい。少し、頭の中にノイズが走って。大丈夫です、きっと。', 'mira');
  },
  *beaconsDone(d) {
    yield* d.say('ミラ', '三つの篝火が灯りました！ 古城への霧が晴れていきます……。', 'mira');
  },
  *bossDoor3(d) {
    d.spawnActor('mira', 'mira', d.playerFront(2.4, 1.4));
    d.spawnActor('rio', 'rio', d.playerFront(3, -2));
    yield* d.say('ミラ', '待ってください！ ……ギルドの外に出られるなんて、私も思っていませんでした。', 'mira');
    yield* d.say('ミラ', '私……ずっと前から、この塔を知っていた気がするんです。記憶の欠片に触れるたび、思い出すの。', 'mira');
    yield* d.say('ミラ', '私はたぶん、オルドの一部。剣士の皆さんを見守るために作られた、小さな記録係。', 'mira');
    yield* d.say('ミラ', 'でも――あなたと一緒に頂上を見たいって思ったのは、きっと私自身の気持ちです。だから、勝ってください！', 'mira');
    yield* d.say('リオ', '……ったく、泣かせる話は勝ってからにしろよな。行くぞ、相棒！', 'rio');
    d.removeActor('mira');
    d.ally('rio');
  },
  *bossWin3(d) {
    d.music('ordo');
    d.spawnActor('mira', 'mira', d.playerFront(2.4, 1.4));
    d.ordoVoice();
    yield* d.say('オルド', '三つの守護者を越えたか。……ミラ。お前は、そちら側に立つのだな。', 'ordo');
    yield* d.say('ミラ', 'はい。私は、この人たちの剣を信じます。', 'mira');
    yield* d.say('オルド', 'ならば見せてみよ。頂で待つ。人の技が、私の問いに答えられるかどうか。', 'ordo');
    yield* d.say('リオ', 'へっ、望むところだ。残り九十七層、全部まとめて踏み越えてやる。', 'rio');
    yield* d.say('ミラ', '行きましょう、一緒に。――この塔の、頂まで。', 'mira');
  },
  *finalWin(d) {
    d.ordoVoice();
    yield* d.say('オルド', '――答えは、得た。', 'ordo');
    yield* d.say('オルド', '人の技は、終わりなき研鑽の果てにある。記録者として、私はそれを誇りに思う。', 'ordo');
    yield* d.say('ミラ', 'オルド……ありがとう。あなたが見たかったもの、ちゃんと届きましたか？', 'mira');
    yield* d.say('オルド', 'ああ。扉は開かれた。帰るがいい、剣の徒よ。……いつかまた、剣を交えよう。', 'ordo');
  },
};

export const CREDITS = [
  ['Ars Gladii', ''],
  ['第一章', '白亜の塔へ'],
  ['主人公', '{name}'],
  ['登場人物', 'ミラ / リオ / ガルド / エルナ / オルド'],
  ['ゲームデザイン・プログラム', 'Ars Gladii 開発チーム'],
  ['キャラクター・背景アート', '手続き型ベクターアートで制作'],
  ['音楽・効果音', 'オリジナル合成サウンド'],
  ['フォント', 'M PLUS Rounded 1c / Cinzel (SIL Open Font License)'],
  ['エンジン', 'three.js / Electron'],
  ['', 'そして、塔を昇るすべての剣士へ。'],
];
