// パーツアニメーション人形。
// 頭・胴・左右の上腕/前腕/手・左右の太腿/すね/足・武器を、それぞれ関節（ピボット）の下に置いた
// 独立した部品として組み立て、関節を回転させて待機・移動・攻撃・被弾を表現する。
// 【学習メモ】JS 版（src/js/model/humanoid.js ＋ anim3d.js）と同じ考え方を、UE の
// USceneComponent の親子関係で作り直したもの。関節 = USceneComponent、部品 = UProceduralMeshComponent。
// 部品の形（カプセル状の手足・楕円体の頭・角の丸い胴・剣の刃など）は AGMeshBuilder で C++ から生成し、
// UProceduralMeshComponent で表示する（Milestone 2）。攻撃の振りに合わせて斬撃の軌跡も描く。
// Milestone 3：部品の色はトゥーン調のマテリアルで塗り、部品ごとに「反転ハル法」の輪郭線を重ねる。
#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"
#include "AGTypes.h"
#include "AGPartRig.generated.h"

class UProceduralMeshComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;
struct FAGMeshData;

/** 斬撃の軌跡の 1 点（刃の中ほどと切っ先のワールド座標）。リフレクション不要なので普通の struct */
struct FAGTrailPoint
{
	FVector Base = FVector::ZeroVector;
	FVector Tip = FVector::ZeroVector;
	float Age = 0.f;
};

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
	/** 生成した形状を 1 つの部品として関節の下に置く */
	UProceduralMeshComponent* MakeShape(USceneComponent* Parent, FAGMeshData Mesh, const FVector& Location, const FLinearColor& Color, const FRotator& Rotation = FRotator::ZeroRotator, bool bOutline = true);
	/** 部品の輪郭線（三角形の向きを裏返した殻）を、部品と同じ位置に重ねる */
	void MakeOutline(USceneComponent* Parent, const FAGMeshData& Mesh, const FVector& Location, const FRotator& Rotation, const FLinearColor& PartColor);
	UMaterialInstanceDynamic* MakeMaterial(const FLinearColor& Color);
	void CreateTrail();
	void UpdateTrail(float DeltaTime);

	void AnimateHumanoid(float DeltaTime);
	void AnimateSlime(float DeltaTime);

	// 色を変えられる基本マテリアル（コンストラクタで読み込む。M3 のマテリアルが無いときの代わり）
	UPROPERTY() TObjectPtr<UMaterialInterface> BaseMaterial;
	// Milestone 3 のマテリアル（BeginPlay で読み込む。無ければ nullptr）
	UPROPERTY() TObjectPtr<UMaterialInterface> ToonMaterial;
	UPROPERTY() TObjectPtr<UMaterialInterface> OutlineMaterial;
	UPROPERTY() TObjectPtr<UMaterialInterface> GlowTrailMaterial;

	// 斬撃の軌跡（ワールド座標で毎フレーム作り直す帯）
	UPROPERTY() TObjectPtr<UProceduralMeshComponent> Trail;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> TrailMaterial;
	TArray<FAGTrailPoint> TrailPoints;
	bool bGlowTrail = false;	// 光る軌跡のマテリアル（両面・加算合成）を使っているか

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
