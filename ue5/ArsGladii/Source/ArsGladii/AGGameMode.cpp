#include "AGGameMode.h"
#include "AGPlayerCharacter.h"
#include "AGEnemy.h"
#include "AGHUD.h"
#include "ArsGladii.h"
#include "AGMaterials.h"
#include "Engine/Engine.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/StaticMesh.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Components/StaticMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "GameFramework/PlayerStart.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Kismet/GameplayStatics.h"
#include "TimerManager.h"
#include "UObject/ConstructorHelpers.h"

AAGGameMode::AAGGameMode()
{
	DefaultPawnClass = AAGPlayerCharacter::StaticClass();
	HUDClass = AAGHUD::StaticClass();

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereFinder(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> MaterialFinder(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	CubeMesh = CubeFinder.Object;
	SphereMesh = SphereFinder.Object;
	CylinderMesh = CylinderFinder.Object;
	BaseMaterial = MaterialFinder.Object;
}

void AAGGameMode::StartPlay()
{
	// プレイヤーが動き出す前に、地面・光・敵を用意する
	BuildTestField();
	Super::StartPlay();

	// すでにプレイヤーが出現していた場合も、必ず地面の上の開始位置に置き直す
	if (APawn* Pawn = UGameplayStatics::GetPlayerPawn(this, 0))
	{
		Pawn->SetActorLocation(FVector(0.f, 0.f, 120.f), false, nullptr, ETeleportType::TeleportPhysics);
	}
	UE_LOG(LogArsGladii, Log, TEXT("Ars Gladii UE5: test field ready"));

	// Milestone 3 のマテリアルがまだ無い（Python プラグインが無効、など）ときは画面で知らせる。ゲームは M2 の見た目で動く
	if (!AGMaterials::Toon() && GEngine)
	{
		GEngine->AddOnScreenDebugMessage(-1, 15.f, FColor::Yellow, TEXT("Toon materials not found in Content/ArsGladii/Materials - see ue5/README.md (running with the Milestone 2 look)"));
	}
}

// ============================================================ 敵の種類
FAGEnemyDef AAGGameMode::MakeBandit()
{
	FAGEnemyDef D;
	D.Name = TEXT("Black Crow Bandit");
	D.MaxHP = 90.f; D.Attack = 12.f; D.WalkSpeed = 330.f; D.AttackRange = 220.f; D.Windup = 0.7f; D.Poise = 3.f; D.Exp = 12;
	D.Look.Coat = FLinearColor(0.26f, 0.19f, 0.26f);
	D.Look.Hair = FLinearColor(0.16f, 0.13f, 0.20f);
	D.Look.Pants = FLinearColor(0.15f, 0.12f, 0.16f);
	D.Look.Boots = FLinearColor(0.12f, 0.10f, 0.12f);
	D.Look.Metal = FLinearColor(0.75f, 0.77f, 0.80f);
	D.Look.WeaponLength = 60.f;
	D.Look.Eye = FLinearColor(0.45f, 0.30f, 0.18f);
	D.Look.Trail = FLinearColor(1.f, 0.55f, 0.45f);	// 敵の斬撃は赤みのある軌跡
	return D;
}

FAGEnemyDef AAGGameMode::MakeSlime()
{
	FAGEnemyDef D;
	D.Name = TEXT("Green Jelly");
	D.MaxHP = 45.f; D.Attack = 7.f; D.WalkSpeed = 260.f; D.AttackRange = 170.f; D.Windup = 0.9f; D.Poise = 1.f; D.Exp = 6;
	D.AggroRange = 900.f;
	D.Look.bHumanoid = false;
	D.Look.Coat = FLinearColor(0.45f, 0.85f, 0.40f);
	D.Look.Hair = FLinearColor(0.25f, 0.55f, 0.20f);
	D.Look.WeaponLength = 0.f;
	return D;
}

FAGEnemyDef AAGGameMode::MakeBrute()
{
	FAGEnemyDef D;
	D.Name = TEXT("Iron Brute");
	D.MaxHP = 260.f; D.Attack = 22.f; D.WalkSpeed = 280.f; D.AttackRange = 290.f; D.Windup = 1.0f; D.Poise = 6.f; D.Exp = 40;
	D.Look.Scale = 1.35f;
	D.Look.Coat = FLinearColor(0.36f, 0.38f, 0.44f);
	D.Look.Hair = FLinearColor(0.55f, 0.20f, 0.15f);
	D.Look.Pants = FLinearColor(0.20f, 0.21f, 0.26f);
	D.Look.Boots = FLinearColor(0.15f, 0.15f, 0.18f);
	D.Look.WeaponLength = 110.f;
	D.Look.Eye = FLinearColor(0.60f, 0.15f, 0.10f);
	D.Look.Trail = FLinearColor(1.f, 0.40f, 0.30f);
	return D;
}

// ============================================================ テスト用フィールド
AStaticMeshActor* AAGGameMode::SpawnBlock(UStaticMesh* Mesh, const FVector& Location, const FVector& SizeCm, const FLinearColor& Color, const FRotator& Rotation)
{
	AStaticMeshActor* Actor = GetWorld()->SpawnActor<AStaticMeshActor>(Location, Rotation);
	if (!Actor)
	{
		return nullptr;
	}
	UStaticMeshComponent* Mesh3D = Actor->GetStaticMeshComponent();
	Mesh3D->SetMobility(EComponentMobility::Movable);	// 実行中に作るので「動かせる」扱いにする
	Mesh3D->SetStaticMesh(Mesh);
	Actor->SetActorScale3D(SizeCm / 100.f);
	UMaterialInstanceDynamic* Material = UMaterialInstanceDynamic::Create(BaseMaterial, Actor);
	Material->SetVectorParameterValue(TEXT("Color"), Color);
	Mesh3D->SetMaterial(0, Material);
	return Actor;
}

void AAGGameMode::SpawnTree(const FVector& Location, float Scale)
{
	const FLinearColor Bark(0.35f, 0.24f, 0.16f);
	const FLinearColor Leaves(0.22f, 0.50f, 0.22f);
	SpawnBlock(CylinderMesh, Location + FVector(0.f, 0.f, 120.f * Scale), FVector(40.f, 40.f, 240.f) * Scale, Bark);
	SpawnBlock(SphereMesh, Location + FVector(0.f, 0.f, 300.f * Scale), FVector(230.f, 230.f, 190.f) * Scale, Leaves);
	SpawnBlock(SphereMesh, Location + FVector(70.f, 40.f, 250.f * Scale), FVector(160.f, 160.f, 140.f) * Scale, Leaves * 0.85f);
}

void AAGGameMode::BuildSkyAndLight()
{
	UWorld* World = GetWorld();

	// 太陽（空の大気の色にも使う）
	if (ADirectionalLight* Sun = World->SpawnActor<ADirectionalLight>(FVector(0.f, 0.f, 2000.f), FRotator(-40.f, 35.f, 0.f)))
	{
		Sun->GetLightComponent()->SetMobility(EComponentMobility::Movable);
		Sun->GetLightComponent()->SetIntensity(7.f);
		if (UDirectionalLightComponent* SunLight = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
		{
			SunLight->SetAtmosphereSunLight(true);
		}
	}
	// 空の大気（青空と夕焼けを物理的に計算する）
	if (AActor* SkyActor = World->SpawnActor<AActor>(AActor::StaticClass(), FTransform::Identity))
	{
		USkyAtmosphereComponent* Atmosphere = NewObject<USkyAtmosphereComponent>(SkyActor);
		SkyActor->SetRootComponent(Atmosphere);
		Atmosphere->RegisterComponent();
	}
	// 空からの環境光
	if (ASkyLight* Sky = World->SpawnActor<ASkyLight>(FVector(0.f, 0.f, 500.f), FRotator::ZeroRotator))
	{
		USkyLightComponent* SkyLight = Sky->GetLightComponent();
		SkyLight->SetMobility(EComponentMobility::Movable);
		SkyLight->bRealTimeCapture = true;
		SkyLight->RecaptureSky();
	}
	// 遠くをかすませる霧
	if (AExponentialHeightFog* Fog = World->SpawnActor<AExponentialHeightFog>(FVector::ZeroVector, FRotator::ZeroRotator))
	{
		Fog->GetComponent()->SetFogDensity(0.006f);
	}
}

void AAGGameMode::BuildTestField()
{
	BuildSkyAndLight();

	// 地面（400m 四方）と道
	SpawnBlock(CubeMesh, FVector(0.f, 0.f, -50.f), FVector(40000.f, 40000.f, 100.f), FLinearColor(0.36f, 0.55f, 0.25f));
	SpawnBlock(CubeMesh, FVector(1500.f, 0.f, 0.f), FVector(3200.f, 320.f, 2.f), FLinearColor(0.62f, 0.52f, 0.36f));
	SpawnBlock(CubeMesh, FVector(0.f, -1800.f, 0.f), FVector(320.f, 3600.f, 2.f), FLinearColor(0.62f, 0.52f, 0.36f));

	// 石壁と柱（壁際での押し出し・カメラの壁よけの確認用）
	const FLinearColor Stone(0.62f, 0.60f, 0.58f);
	SpawnBlock(CubeMesh, FVector(900.f, 900.f, 150.f), FVector(1400.f, 120.f, 300.f), Stone);
	SpawnBlock(CubeMesh, FVector(250.f, 1500.f, 150.f), FVector(120.f, 1300.f, 300.f), Stone, FRotator(0.f, 20.f, 0.f));
	for (int32 i = 0; i < 6; ++i)
	{
		const float A = i * PI / 3.f;
		SpawnBlock(CylinderMesh, FVector(2600.f + FMath::Cos(A) * 900.f, FMath::Sin(A) * 900.f, 200.f), FVector(90.f, 90.f, 400.f), Stone);
	}

	// 木と岩
	FRandomStream Rng(1234);	// 毎回同じ配置にするため、乱数の種を固定
	for (int32 i = 0; i < 60; ++i)
	{
		const FVector P(Rng.FRandRange(-9000.f, 9000.f), Rng.FRandRange(-9000.f, 9000.f), 0.f);
		if (P.Size2D() < 1200.f)
		{
			continue;	// 開始地点の周りは空けておく
		}
		SpawnTree(P, Rng.FRandRange(0.8f, 1.4f));
	}
	for (int32 i = 0; i < 25; ++i)
	{
		const FVector P(Rng.FRandRange(-8000.f, 8000.f), Rng.FRandRange(-8000.f, 8000.f), 20.f);
		if (P.Size2D() < 1000.f)
		{
			continue;
		}
		const float S = Rng.FRandRange(80.f, 260.f);
		SpawnBlock(SphereMesh, P, FVector(S, S * 0.9f, S * 0.6f), FLinearColor(0.50f, 0.48f, 0.46f));
	}

	// プレイヤーの開始位置
	GetWorld()->SpawnActor<APlayerStart>(FVector(0.f, 0.f, 120.f), FRotator::ZeroRotator);

	// 敵のキャンプ：盗賊（東）、スライム（北西）、大男（南）
	for (int32 i = 0; i < 4; ++i)
	{
		SpawnEnemy(MakeBandit(), FVector(2600.f, 0.f, 0.f) + FVector(FMath::Cos(i * 1.6f) * 400.f, FMath::Sin(i * 1.6f) * 400.f, 0.f));
	}
	for (int32 i = 0; i < 5; ++i)
	{
		SpawnEnemy(MakeSlime(), FVector(-1500.f, 1800.f, 0.f) + FVector(FMath::Cos(i * 1.3f) * 350.f, FMath::Sin(i * 1.3f) * 350.f, 0.f));
	}
	SpawnEnemy(MakeBrute(), FVector(0.f, -3200.f, 0.f));
}

void AAGGameMode::SpawnEnemy(FAGEnemyDef Def, FVector Location)
{
	// 【学習メモ】SpawnActorDeferred → 設定 → FinishSpawning の順にすると、BeginPlay の前に
	// パラメータ（敵の種類）を渡せる。
	const FTransform Transform(FRotator(0.f, FMath::FRandRange(0.f, 360.f), 0.f), Location + FVector(0.f, 0.f, 100.f));
	AAGEnemy* Enemy = GetWorld()->SpawnActorDeferred<AAGEnemy>(AAGEnemy::StaticClass(), Transform);
	if (!Enemy)
	{
		return;
	}
	Enemy->Setup(Def, Location);
	Enemy->FinishSpawning(Transform);
}

void AAGGameMode::OnEnemyKilled(AAGEnemy* Enemy)
{
	++Kills;
	const FAGEnemyDef& Def = Enemy->GetDef();
	if (AAGPlayerCharacter* Player = Cast<AAGPlayerCharacter>(UGameplayStatics::GetPlayerPawn(this, 0)))
	{
		Player->GainExp(Def.Exp);
	}
	if (AAGHUD* HUD = AAGHUD::Get(this))
	{
		HUD->AddPopup(Enemy->GetActorLocation() + FVector(0.f, 0.f, 160.f), FString::Printf(TEXT("+%d EXP"), Def.Exp), FLinearColor(0.6f, 1.f, 0.6f));
	}
	// 10 秒後に縄張りの近くへ再出現（JS 版のゾーンの再出現と同じ考え方）
	const FVector2D Offset = FMath::RandPointInCircle(300.f);
	FTimerHandle Handle;
	FTimerDelegate Respawn = FTimerDelegate::CreateUObject(this, &AAGGameMode::SpawnEnemy, Def, Enemy->GetHome() + FVector(Offset.X, Offset.Y, 0.f));
	GetWorldTimerManager().SetTimer(Handle, Respawn, 10.f, false);
}
