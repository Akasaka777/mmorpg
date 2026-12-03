# Ars Gladii — UE5 / C++ 版（移植中）

JavaScript 版（v2.1.0）を **Unreal Engine 5 + C++** に作り直すプロジェクトです。
UE5 と C++ の学び直しを兼ねて、コードには日本語の【学習メモ】を多めに書いています。

- 現在の段階：**Milestone 3（見た目②：トゥーン調の陰影・輪郭線・光る斬撃）**
- 完成して JS 版と同等になった時点で **v3.0.0** としてリリースします（それまでは `ue5-port` ブランチで開発）。
- 遊べる完成版は引き続き `main` ブランチの JS 版（v2.1.0）です。

---

## Milestone 1 でできること

| 内容 | 実装 |
|---|---|
| 三人称カメラ | マウスで視点（上も見上げられる）、壁に当たると自動で寄る（SpringArm） |
| 移動 | WASD（カメラ基準・斜めでも速度一定）、Space でジャンプ |
| 回避 | Shift で回避ステップ（無敵時間あり） |
| 攻撃 | 左クリックで 3 段コンボ（袈裟斬り → 横薙ぎ → 突き）。振り下ろす瞬間に当たり判定、ヒットストップ |
| ガード・パリィ | 右クリック長押しでガード（被ダメージ 70% 軽減）。ガード中に敵の攻撃に合わせて左クリックでパリィ（相手が体勢を崩す・スローモーション） |
| 敵 AI | 待機 → 追跡 → **攻撃予兆（地面の赤い範囲が満ちていく）** → 攻撃 → 硬直。殴られ続けると攻撃を中断（Poise） |
| 敵の種類 | 盗賊（人型）、スライム（伸び縮みする別の体型）、大男（大型） |
| パーツアニメーション | 頭・胴・左右の腕（肩・肘・手）・左右の脚（股・膝・足）・武器を**関節ごとに独立して回転**させて、待機（呼吸・頭の遅れ）・移動（手足の交互運動・上下動と前傾）・攻撃・被弾・死亡を表現 |
| 成長 | 敵を倒すと経験値、レベルアップで最大 HP・攻撃力が上がる |
| 画面表示 | HP・経験値・敵の HP バー・ダメージ数字・操作説明（**敵ごとのウィジェットは使わず** HUD で一括描画） |
| フィールド | マップのアセットを使わず、C++ で地面・太陽・青空・霧・壁・木・岩・敵のキャンプを組み立てる |

## Milestone 2 で追加したこと

| 内容 | 実装 |
|---|---|
| 形状の生成 | 頂点と三角形から C++ で形を作る（`AGMeshBuilder`）：回転体・両端が丸いカプセル（手足）・楕円体（頭）・角の丸い箱（胴）・剣の刃・円錐（髪の房）。`UProceduralMeshComponent` で表示 |
| キャラクター | 顔（白目・瞳・瞳孔・ハイライト・眉・口）、トゲのある髪（前髪・横髪・後ろ髪）、V ネックのシャツ・ベルト・コートの裾・袖口・ブーツ、柄・鍔・刃に分かれた剣。スライムも目・つや・頭の葉つきに |
| 斬撃の軌跡 | 振りの「斬る」区間だけ刃の位置を毎フレーム記録し、**Catmull-Rom 曲線**でなめらかな帯にする。古い部分ほど細くなって消える（敵の軌跡は赤み） |
| 火花 | 被弾（会心は金色で多め）・ガード・パリィ・撃破で小さな破片が飛び散る（`AGBurst`） |
| 画面の揺れ | 攻撃が当たったとき・被弾・ガード・パリィでカメラが揺れる |

## Milestone 3 で追加したこと

| 内容 | 実装 |
|---|---|
| トゥーン調の陰影 | 光の当たる面と影の面の **2 段階**で塗り分け（境目だけ少しぼかす）。影は灰色ではなく暖かみのある紫寄りの色。輪郭付近をほんのり明るくする**リムライト**で背景から浮き立たせる |
| 輪郭線 | **反転ハル法**：部品と同じ形の「三角形を裏返した殻」を重ね、マテリアルで少しだけ膨らませて、はみ出た裏面を線として見せる。線の太さはカメラからの距離に合わせて調整（遠くの敵でも線が消えない）。線の色は部品の色を暗くしたもの |
| 光る斬撃の軌跡 | **加算合成**（後ろの色に光を足す）の両面マテリアル。切っ先側ほど明るく、根元と古い部分は透けていく |
| 光る火花 | 火花・破片を光る（Unlit）マテリアルに |
| マテリアルの自動作成 | マテリアル（アセット）は**エディタの Python スクリプト**がエディタ起動時に自動で作る（`Content/Python/ag_materials.py`）。C++ はそれを読み込み、見つからなければ M2 の見た目で動く |

> 【なぜ Python でマテリアルを作るのか】マテリアルは本来エディタのノードグラフで組む「アセット」（バイナリの `.uasset`）で、
> Git で差分を見ることも、テキストで説明することもできません。そこで「グラフを組み立てる手順」を Python で書いておき、
> エディタに作らせています。中身を変えたら `ag_materials.py` の `VERSION` を上げると、次の起動時に作り直されます。

---

## 必要なもの

- **Unreal Engine 5.8**（開発の基準バージョン。Epic Games Launcher からインストール）
- **Visual Studio 2026**（推奨）または **Visual Studio 2022 v17.14 以降**（UE 5.8 の最低要件）。インストール時に「**C++ によるゲーム開発**」ワークロードと、その中の「Unreal Engine インストーラー」を選ぶ
- Windows 10 / 11

## ビルドと起動

1. このリポジトリの `ue5-port` ブランチを取得します。
   - GitHub の画面でブランチを `ue5-port` に切り替えて「Code → Download ZIP」、または：
   ```bash
   git clone -b ue5-port https://github.com/Akasaka777/mmorpg
   ```
2. `ue5/ArsGladii/ArsGladii.uproject` は UE 5.8 用に設定してあります（別のバージョンで開く場合は、右クリック →「**Switch Unreal Engine version...**」で選び直します）。
3. もう一度右クリック →「**Generate Visual Studio project files**」。
4. できた `ArsGladii.sln` を Visual Studio で開き、上部の構成を「**Development Editor**」「**Win64**」にして、ソリューションをビルド（Ctrl+Shift+B）。
5. F5（デバッグ開始）でエディタが起動します。上部の ▶（再生）ボタンか **Alt+P** でプレイ開始。
   - 画面をクリックするとマウスが取り込まれます。**Shift+F1** でマウスを解放、**Esc** でプレイ終了。

> `.uproject` をダブルクリックして「モジュールを再ビルドしますか？」に「はい」でも起動できます（ビルドエラーの内容が見えにくいので、最初は Visual Studio からがおすすめです）。

### うまくいかないとき

この開発環境（クラウド）では UE5 を動かせないため、**最初のビルドはあなたの PC で初めて行われます**。
エラーが出たら、Visual Studio の「**出力**」ウィンドウ（または「エラー一覧」）の内容をそのまま貼ってください。こちらで直します。

> **Milestone 2 に更新したとき**：ファイルの追加（`AGMeshBuilder`・`AGBurst`）とプラグインの追加（`ProceduralMeshComponent`）があるので、
> `.uproject` を右クリック →「**Generate Visual Studio project files**」をもう一度実行してからビルドしてください。

> **Milestone 3 に更新したとき**：ファイルの追加（`AGMaterials`）とプラグインの追加（`PythonScriptPlugin`）があるので、同じく
> 「**Generate Visual Studio project files**」→ ビルド → F5 でエディタを起動してください。
> 起動して数秒後、`Content/ArsGladii/Materials` に 4 つのマテリアル（`M_AGToon`・`M_AGOutline`・`M_AGTrail`・`M_AGGlow`）が自動で作られます。
> 「**出力ログ**」（メニューの「ウィンドウ → 出力ログ」）に `[ArsGladii] created M_AGToon, ...` と出れば成功です。
> 初回はシェーダーのコンパイルで少し時間がかかります（右下に進み具合が出ます）。終わってから ▶ でプレイしてください。

- 体や地面が真っ白：`/Engine/BasicShapes/BasicShapeMaterial` の色パラメータ名が想定と違う可能性があります（動作には影響しません）。
- 画面の文字が英語：今の HUD は英数字のみです。日本語は Milestone 6（UMG）で対応します。
- 形が裏返って見える（体の内側が見えて、外側が透ける）：`AGMeshBuilder.h` の `bFlipWinding` を `true` にしてビルドし直してください（三角形の表裏の向きを反転します）。
- `ProceduralMeshComponent.h` が見つからない：`ArsGladii.uproject` の Plugins に `ProceduralMeshComponent` があるか確認し、上の「Generate Visual Studio project files」をやり直してください。
- プレイ中に黄色い文字で「**Toon materials not found**」と出る／見た目が M2 のまま：マテリアルがまだ作られていません。
  - 「編集 → プラグイン」で **Python Editor Script Plugin** が有効か確認します（無効ならオンにして再起動）。
  - 出力ログで `LogPython` の赤い行（エラー）を探して、内容をそのまま貼ってください。
  - 手動で作り直すこともできます：出力ログの下の入力欄の左にある「**Cmd**」を「**Python**」に切り替えて、次を入力して Enter。
    ```python
    import ag_materials; ag_materials.ensure_materials(force=True)
    ```
- 輪郭線が太すぎる・細すぎる：`M_AGOutline` を開いて `WidthPerDistance` を変えます（下の練習課題 8）。

---

## 操作

| 操作 | キー |
|---|---|
| 移動 | W A S D |
| 視点 | マウス（上下にも動く） |
| ジャンプ | Space |
| 回避 | Shift |
| 攻撃（連打でコンボ） | 左クリック |
| ガード | 右クリック長押し |
| パリィ | ガード中、敵の攻撃が当たる瞬間に左クリック（地面の赤い円が満ちきる瞬間） |

---

## ファイル構成と、学べること

```
ue5/ArsGladii/
├─ ArsGladii.uproject          プロジェクト定義（モジュール・プラグイン）
├─ Config/                      エンジン設定（開始マップ・GameMode・Enhanced Input・パッケージ化）
├─ Content/Python/
│  ├─ init_unreal.py           エディタ起動時に自動で実行される入口
│  └─ ag_materials.py          マテリアルのノードグラフを組み立てて保存する（トゥーン・輪郭線・軌跡・発光）
└─ Source/
   ├─ ArsGladii.Target.cs       ゲーム用ビルドターゲット
   ├─ ArsGladiiEditor.Target.cs エディタ用ビルドターゲット
   └─ ArsGladii/
      ├─ ArsGladii.Build.cs     モジュールの依存関係（Core, Engine, EnhancedInput …）
      ├─ ArsGladii.h/.cpp       モジュール本体・ログカテゴリ
      ├─ AGTypes.h              UENUM / USTRUCT（行動状態・攻撃情報・見た目・敵の定義）
      ├─ AGCombatant.h/.cpp     プレイヤーと敵の共通の親（ACharacter の継承、被弾、範囲判定）
      ├─ AGMeshBuilder.h/.cpp   形状ジェネレーター（頂点・三角形・法線を C++ で作る）
      ├─ AGPartRig.h/.cpp       パーツアニメーション人形（関節の親子関係・生成した部品・斬撃の軌跡）
      ├─ AGBurst.h/.cpp         火花・破片のエフェクト（スポーンして動かし、時間が来たら消えるアクター）
      ├─ AGMaterials.h/.cpp     Python で作ったマテリアルをパスで読み込む（無ければ nullptr）
      ├─ AGPlayerCharacter.h/.cpp プレイヤー（Enhanced Input、カメラ、コンボ、ガード、パリィ、回避）
      ├─ AGEnemy.h/.cpp         敵 AI（状態遷移、攻撃予兆の表示、Poise、パリィされたとき）
      ├─ AGHUD.h/.cpp           画面表示（Canvas への直接描画、ワールド座標→画面座標）
      └─ AGGameMode.h/.cpp      ルールとフィールド生成（アクターのスポーン、ライト、タイマー）
```

| UE / C++ の要素 | どこで学べるか |
|---|---|
| UCLASS / UPROPERTY / GENERATED_BODY とリフレクション | 全ヘッダー |
| 継承と virtual / override（Super:: の呼び出し） | AGCombatant → AGPlayerCharacter / AGEnemy |
| コンポーネント（CreateDefaultSubobject と、実行中の NewObject → RegisterComponent） | AGCombatant / AGPartRig |
| 座標系（X 前・Y 右・Z 上、cm）と FRotator の回転の向き | AGPartRig.cpp の冒頭 |
| Enhanced Input（InputAction / MappingContext / Modifier）を C++ だけで組む | AGPlayerCharacter::BuildInput |
| CharacterMovement（歩行・ジャンプ・LaunchCharacter） | AGPlayerCharacter / AGCombatant |
| 状態遷移（enum class と switch） | AGPlayerCharacter::Tick / AGEnemy::UpdateAI |
| TActorIterator / TSubclassOf / Cast | AGCombatant::FindTargetsInArc |
| タイマー（FTimerHandle・FTimerDelegate のペイロード） | AGGameMode::OnEnemyKilled |
| GlobalTimeDilation（ヒットストップ・スローモーション） | AGPlayerCharacter::SetTimeDilation |
| SpawnActorDeferred → FinishSpawning | AGGameMode::SpawnEnemy |
| AHUD と Canvas、Project（3D→2D） | AGHUD |
| ConstructorHelpers によるアセット参照 | AGPartRig / AGGameMode |
| 頂点・三角形・法線と、三角形の表裏（巻き方向） | AGMeshBuilder（FixWinding・ComputeNormals） |
| UProceduralMeshComponent（CreateMeshSection） | AGPartRig::MakeShape / UpdateTrail |
| ラムダ式と TFunctionRef（形を「関数」で渡す） | AGMeshBuilder.cpp の MakeGrid |
| FTransform の合成（A * B）・拡大率・FRotationMatrix::MakeFromZ | AGPartRig::BuildHumanoid（目・髪・V ネック） |
| 曲線補間（Catmull-Rom）と、毎フレームのメッシュの作り直し | AGPartRig::UpdateTrail |
| ワールド座標で動くコンポーネント（SetUsingAbsoluteLocation） | AGPartRig::CreateTrail |
| アクターのスポーンと自己破棄（SpawnActor・Destroy・static 関数） | AGBurst |
| マテリアル（親）とマテリアルインスタンス（MID）、パラメータで色を変える | AGPartRig::MakeMaterial |
| 実行中のアセットの読み込み（LoadObject）と、無いときの代わり（フォールバック） | AGMaterials.cpp |
| エディタの Python スクリプト（init_unreal.py・MaterialEditingLibrary・アセットの保存） | Content/Python/ag_materials.py |
| マテリアルの Custom ノード（HLSL を直接書く）、法線・光の向き・視線の向き | ag_materials.py の TOON_HLSL |
| Unlit（光の計算をしない）と露出の補正（EyeAdaptationInverse） | ag_materials.py の exposure_compensated |
| World Position Offset（頂点をシェーダーで動かす）と反転ハル法の輪郭線 | build_outline ＋ AGPartRig::MakeOutline |
| 半透明の加算合成（Additive）・両面表示・頂点カラー | build_trail ＋ AGPartRig::UpdateTrail |
| パッケージ化のときに必ず含めるフォルダ（DirectoriesToAlwaysCook） | Config/DefaultGame.ini |

### JS 版との対応

| JS 版（src/js/…） | UE5 版 |
|---|---|
| game/game.js（進行・スポーン） | AGGameMode |
| game/actor.js | AGCombatant |
| game/player.js | AGPlayerCharacter |
| game/enemy.js | AGEnemy |
| model/humanoid.js ＋ model/face.js ＋ model/anim3d.js | AGPartRig |
| model/shapes.js | AGMeshBuilder |
| model/fx3d.js（斬撃の軌跡・火花） | AGPartRig::UpdateTrail ＋ AGBurst |
| render/toon.js ＋ model/builder.js（トゥーン調の陰影・反転ハルの輪郭線） | Content/Python/ag_materials.py ＋ AGPartRig::MakeOutline |
| world/collision.js（自作の当たり判定） | エンジンの Capsule ＋ CharacterMovement |
| game/camera.js（自作カメラ） | SpringArm ＋ Camera コンポーネント |
| core/input.js | Enhanced Input |
| ui/overlay.js（敵 HP バー・ダメージ数字） | AGHUD |
| data/enemies.js | FAGEnemyDef（AGGameMode::MakeBandit など） |

---

## 学習用の練習課題（任意）

1. コンボを 4 段にする（`ComboDuration` などの配列を 4 要素にし、AGPartRig に 4 段目の振りを足す）。
2. 新しい敵を作る（`AGGameMode` に `MakeWolf()` を追加して、キャンプを 1 つ増やす）。
3. ガード中の移動速度や、パリィの受付時間（`ParryWindow`）を変えて、手触りの違いを確かめる。
4. 盗賊の攻撃の一部を「ガード不能」（`bUnblockable`）にして、予兆の色を変える。
5. 髪型を変える（`AGPartRig::BuildHumanoid` の `RigStrand` の本数・向き・太さ）。
6. 剣の形を変える（`AGMesh::Blade` の幅と厚み、`FAGLook::WeaponLength`）。軌跡の色は `FAGLook::Trail`。
7. 火花の数・速さ・色を変えて、会心の一撃をもっと派手にする（`AAGBurst::Spawn` の呼び出し）。
8. コンテンツブラウザで `ArsGladii/Materials` のマテリアルを開き、パラメータを変えて見た目の違いを確かめる
   （`M_AGToon` の `ShadowTint`（影の色）・`Threshold`（影の広さ）・`RimStrength`、`M_AGOutline` の `WidthPerDistance`、`M_AGTrail` の `Intensity`）。
   気に入った値は `ag_materials.py` に書き戻して `VERSION` を上げると、作り直しても残ります（エディタで直接変えた値は、作り直すと消えます）。
9. 影を 3 段階にする（`TOON_HLSL` の `smoothstep` をもう 1 つ足して、中間の色を作る）。

---

## ロードマップ（v3.0.0 まで）

| 段階 | 内容 |
|---|---|
| M1（完了） | 戦闘の基礎：プレイヤー操作・カメラ・コンボ・ガード・パリィ・回避・敵 AI・HUD・パーツアニメーション |
| M2（完了） | 見た目①：C++ で形状を生成（手足・顔・髪・剣・スライム）、斬撃の軌跡、火花、画面の揺れ |
| **M3（今回）** | 見た目②：トゥーン調の陰影と輪郭線（エディタの Python スクリプトでマテリアルを自動作成）、光る斬撃の軌跡 |
| M4 | 浮遊島フィールド（地形生成・植生）、霧に覆われたマップ（フォグ・オブ・ウォー）、隠された迷宮塔 |
| M5 | 多層の迷宮塔（階段）、安息の間、ボス戦 |
| M6 | UI（UMG）：日本語表示、リングメニュー、ミニマップ、ダイアログ |
| M7 | 成長：ステータス、装備 7 部位、武器 7 種、放射状スキルツリーとソードスキル |
| M8 | 町・NPC・クエスト・ストーリー（第 1〜3 層）、パーティ・決闘 |
| M9 | セーブ（JS 版のセーブを読み込める形式）、サウンド、パッケージ化 → **v3.0.0** |
