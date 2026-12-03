// 戦闘で共通に使う型（行動の状態・攻撃情報・見た目・敵の定義）。
// 【学習メモ】UENUM / USTRUCT を付けると UE のリフレクションに登録され、エディタや Blueprint からも扱える。
// JS 版では文字列の state ('move' / 'attack' ...) で管理していたものを enum class にしている。
#pragma once

#include "CoreMinimal.h"
#include "AGTypes.generated.h"

class AActor;

/** キャラクターの行動状態（プレイヤーと敵で共通） */
UENUM(BlueprintType)
enum class EAGAction : uint8
{
	Move,		// 通常（移動・待機）
	Attack,		// プレイヤーの通常攻撃（コンボ）
	Guard,		// ガード中（右クリック長押し）
	Dodge,		// 回避ステップ中（無敵時間あり）
	Hurt,		// 被弾の怯み
	Stagger,	// パリィされて体勢を崩している
	Windup,		// 敵の攻撃予兆（地面に範囲表示）
	Strike,		// 敵の攻撃判定が出ている瞬間
	Recover,	// 攻撃後の硬直
	Dead
};

/** 攻撃を受けたときの結果 */
UENUM(BlueprintType)
enum class EAGHitResult : uint8
{
	Hit,
	Guarded,
	Parried,
	Dodged,
	Ignored
};

/** 1 回の攻撃の情報。攻撃する側が作り、受ける側の ReceiveHit() に渡す */
USTRUCT(BlueprintType)
struct FAGHit
{
	GENERATED_BODY()

	UPROPERTY() float Damage = 10.f;
	UPROPERTY() float Knockback = 350.f;	// cm/s
	UPROPERTY() bool bUnblockable = false;	// ガード・パリィ不可（ピンクの範囲）
	UPROPERTY() bool bCritical = false;
	UPROPERTY() TObjectPtr<AActor> Source = nullptr;
};

/** パーツで組み立てる見た目の設定（JS 版の cast.js の SPECS に相当） */
USTRUCT(BlueprintType)
struct FAGLook
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere) bool bHumanoid = true;		// false ならスライム型
	UPROPERTY(EditAnywhere) float Scale = 1.f;
	UPROPERTY(EditAnywhere) FLinearColor Skin = FLinearColor(1.f, 0.80f, 0.68f);
	UPROPERTY(EditAnywhere) FLinearColor Hair = FLinearColor(0.10f, 0.08f, 0.14f);
	UPROPERTY(EditAnywhere) FLinearColor Coat = FLinearColor(0.12f, 0.20f, 0.50f);
	UPROPERTY(EditAnywhere) FLinearColor Pants = FLinearColor(0.16f, 0.13f, 0.20f);
	UPROPERTY(EditAnywhere) FLinearColor Boots = FLinearColor(0.30f, 0.20f, 0.15f);
	UPROPERTY(EditAnywhere) FLinearColor Metal = FLinearColor(0.85f, 0.88f, 0.94f);
	UPROPERTY(EditAnywhere) FLinearColor Eye = FLinearColor(0.23f, 0.42f, 0.78f);	// 瞳の色
	UPROPERTY(EditAnywhere) FLinearColor Trail = FLinearColor(0.72f, 0.90f, 1.f);		// 斬撃の軌跡の色
	UPROPERTY(EditAnywhere) float WeaponLength = 85.f;	// 0 なら武器なし
};

/** 敵の種類ごとの定義（JS 版の data/enemies.js に相当） */
USTRUCT(BlueprintType)
struct FAGEnemyDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere) FString Name = TEXT("Bandit");
	UPROPERTY(EditAnywhere) float MaxHP = 90.f;
	UPROPERTY(EditAnywhere) float Attack = 12.f;
	UPROPERTY(EditAnywhere) float WalkSpeed = 330.f;
	UPROPERTY(EditAnywhere) float AggroRange = 1300.f;
	UPROPERTY(EditAnywhere) float AttackRange = 220.f;
	UPROPERTY(EditAnywhere) float Windup = 0.7f;		// 予兆の長さ（秒）。満ちきる瞬間がパリィのタイミング
	UPROPERTY(EditAnywhere) float Poise = 3.f;			// これだけ殴られると攻撃が中断される
	UPROPERTY(EditAnywhere) int32 Exp = 12;
	UPROPERTY(EditAnywhere) FAGLook Look;
};
