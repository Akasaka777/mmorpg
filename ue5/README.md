# Ars Gladii — UE5 / C++ 版（移植中）

JavaScript 版（v2.1.0）を **Unreal Engine 5 + C++** に作り直すプロジェクトです。
UE5 と C++ の学び直しを兼ねて、コードには日本語の【学習メモ】を多めに書いています。

- 現在の段階：**Milestone 1（戦闘の基礎）**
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

見た目は、まだエンジン付属の基本形状（立方体・球・円柱）を組み合わせた仮のものです（Milestone 2 で置き換えます）。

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

- 体や地面が真っ白：`/Engine/BasicShapes/BasicShapeMaterial` の色パラメータ名が想定と違う可能性があります（動作には影響しません）。
- 画面の文字が英語：Milestone 1 の HUD は英数字のみです。日本語は Milestone 5（UMG）で対応します。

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
├─ Config/                      エンジン設定（開始マップ・GameMode・Enhanced Input）
└─ Source/
   ├─ ArsGladii.Target.cs       ゲーム用ビルドターゲット
   ├─ ArsGladiiEditor.Target.cs エディタ用ビルドターゲット
   └─ ArsGladii/
      ├─ ArsGladii.Build.cs     モジュールの依存関係（Core, Engine, EnhancedInput …）
      ├─ ArsGladii.h/.cpp       モジュール本体・ログカテゴリ
      ├─ AGTypes.h              UENUM / USTRUCT（行動状態・攻撃情報・見た目・敵の定義）
      ├─ AGCombatant.h/.cpp     プレイヤーと敵の共通の親（ACharacter の継承、被弾、範囲判定）
      ├─ AGPartRig.h/.cpp       パーツアニメーション人形（USceneComponent の親子関係で関節を作る）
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

### JS 版との対応

| JS 版（src/js/…） | UE5 版 |
|---|---|
| game/game.js（進行・スポーン） | AGGameMode |
| game/actor.js | AGCombatant |
| game/player.js | AGPlayerCharacter |
| game/enemy.js | AGEnemy |
| model/humanoid.js ＋ model/anim3d.js | AGPartRig |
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

---

## ロードマップ（v3.0.0 まで）

| 段階 | 内容 |
|---|---|
| **M1（今回）** | 戦闘の基礎：プレイヤー操作・カメラ・コンボ・ガード・パリィ・回避・敵 AI・HUD・パーツアニメーション |
| M2 | 見た目：JS 版の 3D モデル（キャラクター・武器）を glTF で書き出して取り込み、トゥーン調のポストプロセスと輪郭線、Niagara の斬撃エフェクト |
| M3 | 浮遊島フィールド（地形生成・植生）、霧に覆われたマップ（フォグ・オブ・ウォー）、隠された迷宮塔 |
| M4 | 多層の迷宮塔（階段）、安息の間、ボス戦 |
| M5 | UI（UMG）：日本語表示、リングメニュー、ミニマップ、ダイアログ |
| M6 | 成長：ステータス、装備 7 部位、武器 7 種、放射状スキルツリーとソードスキル |
| M7 | 町・NPC・クエスト・ストーリー（第 1〜3 層）、パーティ・決闘 |
| M8 | セーブ（JS 版のセーブを読み込める形式）、サウンド、パッケージ化 → **v3.0.0** |
