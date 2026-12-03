// 火花・破片のエフェクト（JS 版の src/js/model/fx3d.js の火花に相当する簡易版）。
// 小さな立方体をいくつか飛び散らせ、重力で落としながら縮めて消す。被弾・パリィ・撃破のときに出す。
// 【学習メモ】本格的なエフェクトは Niagara（エディタでアセットを作る）を使うが、ここでは
// 「アクターをスポーンして Tick で動かし、時間が来たら Destroy する」という基本の形を C++ だけで学ぶ。
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "AGBurst.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInterface;

UCLASS()
class ARSGLADII_API AAGBurst : public AActor
{
	GENERATED_BODY()

public:
	AAGBurst();

	/** Location に火花を出す。Count = 粒の数、Speed = 飛び散る速さ（cm/s）、Size = 粒の大きさ（cm） */
	static void Spawn(UWorld* World, const FVector& Location, const FLinearColor& Color, int32 Count = 10, float Speed = 600.f, float Size = 6.f);

	virtual void Tick(float DeltaSeconds) override;

private:
	void Init(const FLinearColor& Color, int32 Count, float Speed, float Size);

	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UMaterialInterface> BaseMaterial;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Sparks;
	TArray<FVector> Velocities;
	float Age = 0.f;
	float SparkSize = 6.f;
};
