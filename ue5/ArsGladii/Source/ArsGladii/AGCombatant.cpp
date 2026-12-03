#include "AGCombatant.h"
#include "AGPartRig.h"
#include "AGHUD.h"
#include "AGBurst.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "EngineUtils.h"

AAGCombatant::AAGCombatant()
{
	PrimaryActorTick.bCanEverTick = true;

	// 身長 約 180cm のカプセル。カプセルの中心がアクターの位置になる
	GetCapsuleComponent()->InitCapsuleSize(34.f, 90.f);

	// 【学習メモ】CreateDefaultSubobject はコンストラクタ専用。ここで作ったコンポーネントは
	// クラスの「既定の部品」としてエディタにも表示される。
	Rig = CreateDefaultSubobject<UAGPartRig>(TEXT("Rig"));
	Rig->SetupAttachment(GetCapsuleComponent());
	Rig->SetRelativeLocation(FVector(0.f, 0.f, -90.f));	// 人形の原点は足元

	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = true;		// 進む方向へ体を向ける
	GetCharacterMovement()->RotationRate = FRotator(0.f, 720.f, 0.f);
}

void AAGCombatant::BeginPlay()
{
	Super::BeginPlay();
	HP = MaxHP;
}

void AAGCombatant::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ActionTime += DeltaSeconds;
	HurtPulse = FMath::Max(0.f, HurtPulse - DeltaSeconds * 4.f);
	if (FlashTime > 0.f)
	{
		FlashTime -= DeltaSeconds;
		Rig->SetFlash(FMath::Clamp(FlashTime / 0.12f, 0.f, 1.f));
	}
}

void AAGCombatant::SetAction(EAGAction NewAction, float Duration)
{
	Action = NewAction;
	ActionTime = 0.f;
	ActionDuration = Duration;
}

EAGHitResult AAGCombatant::ReceiveHit(const FAGHit& Hit)
{
	if (IsDead())
	{
		return EAGHitResult::Ignored;
	}

	HP = FMath::Max(0.f, HP - Hit.Damage);
	HurtPulse = 1.f;
	FlashTime = 0.12f;

	// ノックバック：攻撃してきた相手と反対方向へ押し出す。
	// 【学習メモ】LaunchCharacter は CharacterMovement を通るので、壁に押し込まれることはない（JS 版で直した不具合）
	if (Hit.Source)
	{
		FVector Away = GetActorLocation() - Hit.Source->GetActorLocation();
		Away.Z = 0.f;
		LaunchCharacter(Away.GetSafeNormal() * Hit.Knockback + FVector(0.f, 0.f, 80.f), true, false);
	}

	// 火花：攻撃してきた相手の側の、体の表面あたりに出す（会心は金色で多め）
	FVector SparkAt = GetActorLocation() + FVector(0.f, 0.f, 25.f);
	if (Hit.Source)
	{
		SparkAt += (Hit.Source->GetActorLocation() - GetActorLocation()).GetSafeNormal2D() * GetCapsuleComponent()->GetScaledCapsuleRadius();
	}
	AAGBurst::Spawn(GetWorld(), SparkAt, Hit.bCritical ? FLinearColor(1.f, 0.8f, 0.25f) : FLinearColor(1.f, 0.95f, 0.8f), Hit.bCritical ? 16 : 9, Hit.bCritical ? 750.f : 550.f);

	if (AAGHUD* HUD = AAGHUD::Get(this))
	{
		const FLinearColor Color = Hit.bCritical ? FLinearColor(1.f, 0.85f, 0.3f) : FLinearColor::White;
		HUD->AddPopup(GetActorLocation() + FVector(0.f, 0.f, 110.f), FString::FromInt(FMath::RoundToInt(Hit.Damage)), Color, Hit.bCritical ? 1.5f : 1.f);
	}

	if (HP <= 0.f)
	{
		Die();
	}
	return EAGHitResult::Hit;
}

void AAGCombatant::Die()
{
	SetAction(EAGAction::Dead);
	AAGBurst::Spawn(GetWorld(), GetActorLocation(), FLinearColor(0.7f, 0.85f, 1.f), 22, 450.f, 9.f);	// 砕け散る破片
	GetCharacterMovement()->DisableMovement();
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AAGCombatant::FindTargetsInArc(float Range, float ArcDeg, TSubclassOf<AAGCombatant> Class, TArray<AAGCombatant*>& Out) const
{
	const FVector Me = GetActorLocation();
	const FVector Forward = GetActorForwardVector();
	const float CosHalf = FMath::Cos(FMath::DegreesToRadians(ArcDeg * 0.5f));

	// 【学習メモ】TActorIterator はワールド内の指定クラスのアクターを列挙する。
	// 数が多いゲームでは Overlap（物理クエリ）を使う方が速いが、ここでは読みやすさを優先。
	for (TActorIterator<AAGCombatant> It(GetWorld()); It; ++It)
	{
		AAGCombatant* Other = *It;
		if (Other == this || Other->IsDead() || (Class && !Other->IsA(Class)))
		{
			continue;
		}
		FVector To = Other->GetActorLocation() - Me;
		To.Z = 0.f;
		const float Dist = To.Size() - Other->GetCapsuleComponent()->GetScaledCapsuleRadius();
		if (Dist > Range)
		{
			continue;
		}
		if (Dist > 40.f && FVector::DotProduct(To.GetSafeNormal(), Forward) < CosHalf)
		{
			continue;
		}
		Out.Add(Other);
	}
}

void AAGCombatant::FaceTowards(const FVector& Target, float DeltaSeconds, float Speed)
{
	FVector To = Target - GetActorLocation();
	To.Z = 0.f;
	if (To.IsNearlyZero())
	{
		return;
	}
	const FRotator Want = To.Rotation();
	SetActorRotation(FMath::RInterpTo(GetActorRotation(), FRotator(0.f, Want.Yaw, 0.f), DeltaSeconds, Speed));
}
