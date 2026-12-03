#include "AGBurst.h"
#include "AGMaterials.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
	constexpr float BurstLife = 0.4f;		// 消えるまでの秒数
	constexpr float BurstGravity = 1500.f;	// cm/s²
}

AAGBurst::AAGBurst()
{
	PrimaryActorTick.bCanEverTick = true;
	SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Root")));

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> MaterialFinder(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	CubeMesh = CubeFinder.Object;
	BaseMaterial = MaterialFinder.Object;
}

void AAGBurst::Spawn(UWorld* World, const FVector& Location, const FLinearColor& Color, int32 Count, float Speed, float Size)
{
	if (!World)
	{
		return;
	}
	// 【学習メモ】AlwaysSpawn：ほかの物と重なっていても必ず出す（既定では重なると出現位置をずらしたり、出さなかったりする）
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (AAGBurst* Burst = World->SpawnActor<AAGBurst>(AAGBurst::StaticClass(), Location, FRotator::ZeroRotator, Params))
	{
		Burst->Init(Color, Count, Speed, Size);
	}
}

void AAGBurst::Init(const FLinearColor& Color, int32 Count, float Speed, float Size)
{
	SparkSize = Size;
	// 1 回の火花の粒はすべて同じ色なので、マテリアルは 1 つを使い回す。光るマテリアル（M3）があればそれを使う
	UMaterialInterface* Parent = AGMaterials::Glow();
	if (!Parent)
	{
		Parent = BaseMaterial;
	}
	UMaterialInstanceDynamic* Material = Parent ? UMaterialInstanceDynamic::Create(Parent, this) : nullptr;
	if (Material)
	{
		Material->SetVectorParameterValue(TEXT("Color"), Color);
	}
	for (int32 i = 0; i < Count; ++i)
	{
		UStaticMeshComponent* Spark = NewObject<UStaticMeshComponent>(this);
		Spark->SetupAttachment(GetRootComponent());
		Spark->SetStaticMesh(CubeMesh);
		Spark->SetRelativeRotation(FRotator(FMath::FRandRange(0.f, 360.f), FMath::FRandRange(0.f, 360.f), 0.f));
		Spark->SetRelativeScale3D(FVector(Size / 100.f));	// 基本形状の立方体は 100cm
		Spark->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Spark->SetGenerateOverlapEvents(false);
		Spark->SetCanEverAffectNavigation(false);
		Spark->SetCastShadow(false);
		if (Material)
		{
			Spark->SetMaterial(0, Material);
		}
		Spark->RegisterComponent();
		Sparks.Add(Spark);
		// ランダムな方向（VRand は長さ 1 のランダムなベクトル）。少し上向きに偏らせる
		Velocities.Add((FMath::VRand() + FVector(0.f, 0.f, 0.6f)).GetSafeNormal() * Speed * FMath::FRandRange(0.4f, 1.f));
	}
}

void AAGBurst::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Age += DeltaSeconds;
	if (Age >= BurstLife)
	{
		Destroy();
		return;
	}
	const float Scale = SparkSize / 100.f * (1.f - Age / BurstLife);	// だんだん小さくなって消える
	for (int32 i = 0; i < Sparks.Num(); ++i)
	{
		Velocities[i].Z -= BurstGravity * DeltaSeconds;
		Velocities[i] *= 1.f - FMath::Min(1.f, 3.f * DeltaSeconds);	// 空気抵抗
		Sparks[i]->AddRelativeLocation(Velocities[i] * DeltaSeconds);
		Sparks[i]->SetRelativeScale3D(FVector(Scale));
	}
}
