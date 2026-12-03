// プレイヤーと敵の共通の親クラス（HP・行動状態・被弾処理・パーツ人形）。
// 【学習メモ】ACharacter を継承すると、カプセルの当たり判定と CharacterMovement（歩行・ジャンプ・
// 壁との衝突）が最初から付いてくる。JS 版で自作していた CollisionWorld や moveBy() に当たる部分。
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "AGTypes.h"
#include "AGCombatant.generated.h"

class UAGPartRig;

UCLASS(Abstract)
class ARSGLADII_API AAGCombatant : public ACharacter
{
	GENERATED_BODY()

public:
	AAGCombatant();

	virtual void Tick(float DeltaSeconds) override;

	/** 攻撃を受けたときの共通処理。派生クラスでガード・パリィ・回避などを上書きする */
	virtual EAGHitResult ReceiveHit(const FAGHit& Hit);

	bool IsDead() const { return Action == EAGAction::Dead; }
	float GetHP() const { return HP; }
	float GetMaxHP() const { return MaxHP; }
	EAGAction GetAction() const { return Action; }
	float GetActionTime() const { return ActionTime; }
	int32 GetComboIndex() const { return ComboIndex; }
	/** 現在の行動の進行度（0〜1）。パーツアニメーションが攻撃の振りに使う */
	float GetActionAlpha() const { return ActionDuration > 0.f ? FMath::Clamp(ActionTime / ActionDuration, 0.f, 1.f) : 0.f; }
	/** 被弾の反動（1 → 0 に減衰） */
	float GetHurtPulse() const { return HurtPulse; }
	const FString& GetDisplayName() const { return DisplayName; }
	UAGPartRig* GetRig() const { return Rig; }

protected:
	virtual void BeginPlay() override;
	virtual void Die();

	/** 行動を切り替える。Duration は攻撃など時間の決まった行動の長さ（秒） */
	void SetAction(EAGAction NewAction, float Duration = 0.f);

	/** 正面 ArcDeg 度・距離 Range 以内にいる Class の相手を集める（JS 版の dealDamage の範囲判定） */
	void FindTargetsInArc(float Range, float ArcDeg, TSubclassOf<AAGCombatant> Class, TArray<AAGCombatant*>& Out) const;

	/** 体の向きを Target の方へ滑らかに回す */
	void FaceTowards(const FVector& Target, float DeltaSeconds, float Speed);

	/** パーツで組み立てた人形（頭・胴・腕・脚・武器を別々に回して動かす） */
	UPROPERTY(VisibleAnywhere, Category = "Ars Gladii")
	TObjectPtr<UAGPartRig> Rig;

	UPROPERTY(EditAnywhere, Category = "Ars Gladii")
	float MaxHP = 100.f;

	UPROPERTY(EditAnywhere, Category = "Ars Gladii")
	float AttackPower = 10.f;

	FString DisplayName;
	float HP = 100.f;
	EAGAction Action = EAGAction::Move;
	float ActionTime = 0.f;
	float ActionDuration = 0.f;
	int32 ComboIndex = 0;
	float HurtPulse = 0.f;
	float FlashTime = 0.f;
};
