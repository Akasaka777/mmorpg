// 敵（JS 版の src/js/game/enemy.js に相当）。
// 待機 → 追跡 → 攻撃予兆（地面に赤い範囲が満ちていく）→ 攻撃 → 硬直 の流れで動く。
// 予兆が満ちきる瞬間にパリィすると体勢を崩す。一定回数殴られる（Poise）と攻撃を中断する。
// 【学習メモ】JS 版の要件どおり「敵 1 体ごとのウィジェットや Blueprint」は使わず、すべて C++ と
// データ（FAGEnemyDef）で動かす。HP バーは AAGHUD がまとめて描く。
#pragma once

#include "CoreMinimal.h"
#include "AGCombatant.h"
#include "AGEnemy.generated.h"

class UStaticMeshComponent;
class UMaterialInstanceDynamic;

UCLASS()
class ARSGLADII_API AAGEnemy : public AAGCombatant
{
	GENERATED_BODY()

public:
	AAGEnemy();

	/** 種類を設定する。SpawnActorDeferred の後、FinishSpawning の前に呼ぶ */
	void Setup(const FAGEnemyDef& InDef, const FVector& InHome);

	virtual void Tick(float DeltaSeconds) override;
	virtual EAGHitResult ReceiveHit(const FAGHit& Hit) override;

	/** プレイヤーにパリィされた */
	void OnParried();

	const FAGEnemyDef& GetDef() const { return Def; }
	const FVector& GetHome() const { return Home; }
	/** 攻撃予兆の最中か（HUD が「!」を出すのに使う） */
	bool IsTelegraphing() const { return Action == EAGAction::Windup; }

protected:
	virtual void BeginPlay() override;
	virtual void Die() override;

private:
	void UpdateAI(float DeltaSeconds);
	void BeginWindup();
	void DoStrike();
	void UpdateTelegraph();

	/** 地面の攻撃範囲表示：外側（範囲）と内側（満ちていく部分） */
	UPROPERTY(VisibleAnywhere, Category = "Ars Gladii") TObjectPtr<UStaticMeshComponent> TelegraphOuter;
	UPROPERTY(VisibleAnywhere, Category = "Ars Gladii") TObjectPtr<UStaticMeshComponent> TelegraphInner;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> OuterMaterial;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> InnerMaterial;

	FAGEnemyDef Def;
	FVector Home = FVector::ZeroVector;
	FVector WanderTarget = FVector::ZeroVector;
	float WanderTimer = 0.f;
	float AttackCooldown = 1.f;
	float PoiseDamage = 0.f;
	bool bStruck = false;
};
