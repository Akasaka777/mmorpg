// パーツアニメーション人形。
// 頭・胴・左右の上腕/前腕/手・左右の太腿/すね/足・武器を、それぞれ関節（ピボット）の下に置いた
// 独立した部品として組み立て、関節を回転させて待機・移動・攻撃・被弾を表現する。
// 【学習メモ】JS 版（src/js/model/humanoid.js ＋ anim3d.js）と同じ考え方を、UE の
// USceneComponent の親子関係で作り直したもの。関節 = USceneComponent、部品 = UStaticMeshComponent。
// Milestone 1 ではエンジン付属の基本形状（立方体・球・円柱）で組み立てる。後のマイルストーンで
// JS 版のモデルを書き出して置き換える予定。
#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"
#include "AGTypes.h"
#include "AGPartRig.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;

UCLASS(ClassGroup = (ArsGladii), meta = (BlueprintSpawnableComponent))
class ARSGLADII_API UAGPartRig : public USceneComponent
{
	GENERATED_BODY()

public:
	UAGPartRig();

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	/** 見た目（色・体格・武器）を設定する。BeginPlay より前に呼ぶ */
	void Configure(const FAGLook& InLook) { Look = InLook; }

	/** 被弾時の白いフラッシュ（0〜1） */
	void SetFlash(float Amount);

	/** 倒れた姿勢から元に戻す（リスポーン用） */
	void Revive() { DeathFall = 0.f; }

	/** 武器の先端（攻撃の当たり位置・エフェクト用）のワールド座標 */
	FVector GetWeaponTip() const;

protected:
	virtual void BeginPlay() override;

private:
	void BuildHumanoid();
	void BuildSlime();
	USceneComponent* MakeJoint(USceneComponent* Parent, const TCHAR* Name, const FVector& Location);
	UStaticMeshComponent* MakePart(USceneComponent* Parent, UStaticMesh* Mesh, const FVector& Location, const FVector& SizeCm, const FLinearColor& Color, const FRotator& Rotation = FRotator::ZeroRotator);

	void AnimateHumanoid(float DeltaTime);
	void AnimateSlime(float DeltaTime);

	// エンジン付属の基本形状（コンストラクタで読み込む）
	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> SphereMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> CylinderMesh;
	UPROPERTY() TObjectPtr<UMaterialInterface> BaseMaterial;

	// 部品ごとの色付きマテリアル（フラッシュ用に元の色も覚えておく）
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> Materials;
	TArray<FLinearColor> BaseColors;

	// 関節（この回転を変えて動かす）
	UPROPERTY() TObjectPtr<USceneComponent> Body;		// 全身（死亡時に倒す・スライムの伸縮）
	UPROPERTY() TObjectPtr<USceneComponent> Hips;
	UPROPERTY() TObjectPtr<USceneComponent> Torso;
	UPROPERTY() TObjectPtr<USceneComponent> Head;
	UPROPERTY() TObjectPtr<USceneComponent> ShoulderL;
	UPROPERTY() TObjectPtr<USceneComponent> ShoulderR;
	UPROPERTY() TObjectPtr<USceneComponent> ElbowL;
	UPROPERTY() TObjectPtr<USceneComponent> ElbowR;
	UPROPERTY() TObjectPtr<USceneComponent> HipL;
	UPROPERTY() TObjectPtr<USceneComponent> HipR;
	UPROPERTY() TObjectPtr<USceneComponent> KneeL;
	UPROPERTY() TObjectPtr<USceneComponent> KneeR;
	UPROPERTY() TObjectPtr<USceneComponent> Weapon;

	FAGLook Look;
	float Time = 0.f;
	float WalkPhase = 0.f;
	float SmoothSpeed = 0.f;
	float DeathFall = 0.f;
	bool bBuilt = false;
};
