// プレイヤー（JS 版の src/js/game/player.js に相当）。
// 移動（カメラ基準・斜めでも速度一定）、マウス視点（上も見上げられる）、ジャンプ（Space）、
// 回避（Shift・無敵時間）、3 段コンボ（左クリック）、ガード（右クリック長押し）、
// パリィ（ガード中に敵の攻撃に合わせて左クリック）、レベルアップ。
// 【学習メモ】入力は UE5 標準の Enhanced Input を使う。通常は InputAction / InputMappingContext を
// エディタでアセットとして作るが、このプロジェクトでは学習のため C++ だけで組み立てている（BuildInput）。
#pragma once

#include "CoreMinimal.h"
#include "AGCombatant.h"
#include "InputActionValue.h"
#include "AGPlayerCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UInputAction;
class UInputMappingContext;

UCLASS()
class ARSGLADII_API AAGPlayerCharacter : public AAGCombatant
{
	GENERATED_BODY()

public:
	AAGPlayerCharacter();

	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual EAGHitResult ReceiveHit(const FAGHit& Hit) override;

	/** 敵を倒したときの経験値 */
	void GainExp(int32 Amount);

	int32 GetLevel() const { return Level; }
	int32 GetExp() const { return Exp; }
	int32 GetExpToNext() const { return ExpToNext; }
	bool IsParryReady() const { return ParryTime > 0.f; }

	/** 画面を揺らす（0〜1。すでに揺れているときは強い方を残す） */
	void AddShake(float Amount) { Shake = FMath::Max(Shake, Amount); }

protected:
	virtual void BeginPlay() override;
	virtual void Die() override;

private:
	// ---- 入力
	void BuildInput();
	void OnMove(const FInputActionValue& Value);
	void OnMoveEnd(const FInputActionValue& Value);
	void OnLook(const FInputActionValue& Value);
	void OnJumpPressed();
	void OnDodge();
	void OnAttack();
	void OnGuardStart();
	void OnGuardEnd();

	// ---- 行動
	FVector MoveDirection() const;	// 入力をカメラ基準のワールド方向に変換
	void StartAttack(int32 Index);
	void DoAttackHit();
	void Respawn();
	void EndTimeDilation();
	void SetTimeDilation(float Dilation, float GameSeconds);

	UPROPERTY(VisibleAnywhere, Category = "Camera") TObjectPtr<USpringArmComponent> CameraBoom;
	UPROPERTY(VisibleAnywhere, Category = "Camera") TObjectPtr<UCameraComponent> Camera;

	UPROPERTY(Transient) TObjectPtr<UInputMappingContext> InputContext;
	UPROPERTY(Transient) TObjectPtr<UInputAction> MoveAction;
	UPROPERTY(Transient) TObjectPtr<UInputAction> LookAction;
	UPROPERTY(Transient) TObjectPtr<UInputAction> JumpAction;
	UPROPERTY(Transient) TObjectPtr<UInputAction> DodgeAction;
	UPROPERTY(Transient) TObjectPtr<UInputAction> AttackAction;
	UPROPERTY(Transient) TObjectPtr<UInputAction> GuardAction;

	FVector2D MoveInput = FVector2D::ZeroVector;
	FVector SpawnLocation = FVector::ZeroVector;
	bool bAttackQueued = false;
	bool bHitDone = false;
	bool bGuardHeld = false;
	float ParryTime = 0.f;		// > 0 の間に攻撃を受けるとパリィ成功
	float IFrameTime = 0.f;		// > 0 の間は無敵（回避）
	float DodgeCooldown = 0.f;
	float Shake = 0.f;			// 画面の揺れの強さ（時間とともに 0 へ戻る）

	int32 Level = 1;
	int32 Exp = 0;
	int32 ExpToNext = 34;

	FTimerHandle RespawnTimer;
	FTimerHandle DilationTimer;
};
