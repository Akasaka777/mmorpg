#include "AGEnemy.h"
#include "AGPlayerCharacter.h"
#include "AGPartRig.h"
#include "AGHUD.h"
#include "AGGameMode.h"
#include "Components/StaticMeshComponent.h"
#include "Components/CapsuleComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "UObject/ConstructorHelpers.h"

AAGEnemy::AAGEnemy()
{
	// 【学習メモ】AI コントローラーが付いていないと AddMovementInput で歩けない。
	// PlacedInWorldOrSpawned にすると、実行中にスポーンした敵にも自動で付く。
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	auto MakeDisc = [this](const TCHAR* Name)	// static 変数はキャプチャ不要（そのまま使える）
	{
		UStaticMeshComponent* Disc = CreateDefaultSubobject<UStaticMeshComponent>(Name);
		Disc->SetupAttachment(GetCapsuleComponent());
		Disc->SetStaticMesh(CylinderFinder.Object);
		Disc->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Disc->SetCastShadow(false);
		Disc->SetHiddenInGame(true);
		return Disc;
	};
	TelegraphOuter = MakeDisc(TEXT("TelegraphOuter"));
	TelegraphInner = MakeDisc(TEXT("TelegraphInner"));
}

void AAGEnemy::Setup(const FAGEnemyDef& InDef, const FVector& InHome)
{
	Def = InDef;
	Home = InHome;
	DisplayName = Def.Name;
	MaxHP = Def.MaxHP;
	AttackPower = Def.Attack;
	GetCharacterMovement()->MaxWalkSpeed = Def.WalkSpeed;
	// 体格に合わせて当たり判定（カプセル）の大きさを変え、人形の足元をカプセルの底にそろえる
	const float S = Def.Look.Scale;
	if (!Def.Look.bHumanoid)
	{
		const float R = 38.f * S;	// スライムは背が低い
		GetCapsuleComponent()->InitCapsuleSize(R, R);
		Rig->SetRelativeLocation(FVector(0.f, 0.f, -R));
	}
	else if (!FMath::IsNearlyEqual(S, 1.f))
	{
		GetCapsuleComponent()->InitCapsuleSize(34.f * S, 90.f * S);
		Rig->SetRelativeLocation(FVector(0.f, 0.f, -90.f * S));
	}
	Rig->Configure(Def.Look);
}

void AAGEnemy::BeginPlay()
{
	Super::BeginPlay();
	WanderTarget = Home;
	OuterMaterial = UMaterialInstanceDynamic::Create(TelegraphOuter->GetMaterial(0), this);
	InnerMaterial = UMaterialInstanceDynamic::Create(TelegraphInner->GetMaterial(0), this);
	OuterMaterial->SetVectorParameterValue(TEXT("Color"), FLinearColor(0.30f, 0.02f, 0.04f));
	InnerMaterial->SetVectorParameterValue(TEXT("Color"), FLinearColor(1.f, 0.12f, 0.08f));
	TelegraphOuter->SetMaterial(0, OuterMaterial);
	TelegraphInner->SetMaterial(0, InnerMaterial);
	AttackCooldown = FMath::FRandRange(0.5f, 1.5f);
}

void AAGEnemy::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (IsDead())
	{
		return;
	}
	AttackCooldown -= DeltaSeconds;
	UpdateAI(DeltaSeconds);
	UpdateTelegraph();
}

void AAGEnemy::UpdateAI(float DeltaSeconds)
{
	AAGPlayerCharacter* Player = Cast<AAGPlayerCharacter>(UGameplayStatics::GetPlayerPawn(this, 0));
	const bool bTarget = Player && !Player->IsDead();
	FVector ToPlayer = bTarget ? Player->GetActorLocation() - GetActorLocation() : FVector::ZeroVector;
	ToPlayer.Z = 0.f;
	const float Dist = ToPlayer.Size();

	switch (Action)
	{
	case EAGAction::Move:
	{
		// 縄張り（Home）から離れすぎたプレイヤーは追わない
		const bool bAggro = bTarget && Dist < Def.AggroRange && FVector::Dist2D(Player->GetActorLocation(), Home) < Def.AggroRange * 2.f;
		if (bAggro)
		{
			if (Dist > Def.AttackRange * 0.8f)
			{
				AddMovementInput(ToPlayer.GetSafeNormal(), 1.f);
			}
			else
			{
				FaceTowards(Player->GetActorLocation(), DeltaSeconds, 10.f);
				if (AttackCooldown <= 0.f)
				{
					BeginWindup();
				}
			}
		}
		else
		{
			// 縄張りの中をうろうろする
			WanderTimer -= DeltaSeconds;
			if (WanderTimer <= 0.f)
			{
				WanderTimer = FMath::FRandRange(2.f, 5.f);
				const FVector2D Offset = FMath::RandPointInCircle(450.f);
				WanderTarget = Home + FVector(Offset.X, Offset.Y, 0.f);
			}
			FVector ToWander = WanderTarget - GetActorLocation();
			ToWander.Z = 0.f;
			if (ToWander.Size() > 60.f)
			{
				AddMovementInput(ToWander.GetSafeNormal(), 0.4f);
			}
		}
		break;
	}
	case EAGAction::Windup:
		if (bTarget)
		{
			FaceTowards(Player->GetActorLocation(), DeltaSeconds, 3.f);	// 予兆中もゆっくり狙いを合わせる
		}
		if (ActionTime >= ActionDuration)
		{
			SetAction(EAGAction::Strike, 0.18f);
			bStruck = false;
		}
		break;
	case EAGAction::Strike:
		if (!bStruck)
		{
			bStruck = true;
			DoStrike();
		}
		if (ActionTime >= ActionDuration)
		{
			SetAction(EAGAction::Recover, 0.6f);
		}
		break;
	case EAGAction::Recover:
	case EAGAction::Hurt:
	case EAGAction::Stagger:
		if (ActionTime >= ActionDuration)
		{
			SetAction(EAGAction::Move);
			AttackCooldown = FMath::FRandRange(1.0f, 2.2f);
		}
		break;
	default:
		break;
	}
}

void AAGEnemy::BeginWindup()
{
	SetAction(EAGAction::Windup, Def.Windup);
	PoiseDamage = 0.f;
}

void AAGEnemy::DoStrike()
{
	LaunchCharacter(GetActorForwardVector() * 300.f, true, false);	// 踏み込み
	TArray<AAGCombatant*> Targets;
	FindTargetsInArc(Def.AttackRange, 100.f, AAGPlayerCharacter::StaticClass(), Targets);
	for (AAGCombatant* Target : Targets)
	{
		FAGHit Hit;
		Hit.Damage = AttackPower * FMath::FRandRange(0.9f, 1.1f);
		Hit.Knockback = 450.f;
		Hit.Source = this;
		Target->ReceiveHit(Hit);
	}
}

void AAGEnemy::UpdateTelegraph()
{
	const bool bShow = Action == EAGAction::Windup;
	TelegraphOuter->SetHiddenInGame(!bShow);
	TelegraphInner->SetHiddenInGame(!bShow);
	if (!bShow)
	{
		return;
	}
	// 攻撃範囲を、敵の前方の円で表す。内側の円が満ちきった瞬間が攻撃（＝パリィのタイミング）
	const float Radius = Def.AttackRange * 0.55f;
	const float GroundZ = -GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
	const FVector Center(Def.AttackRange * 0.5f, 0.f, 0.f);
	const float Diameter = Radius * 2.f / 100.f;
	const float Fill = FMath::Max(0.02f, GetActionAlpha());
	TelegraphOuter->SetRelativeLocation(Center + FVector(0.f, 0.f, GroundZ + 1.f));
	TelegraphOuter->SetRelativeScale3D(FVector(Diameter, Diameter, 0.01f));
	TelegraphInner->SetRelativeLocation(Center + FVector(0.f, 0.f, GroundZ + 1.5f));
	TelegraphInner->SetRelativeScale3D(FVector(Diameter * Fill, Diameter * Fill, 0.012f));
}

EAGHitResult AAGEnemy::ReceiveHit(const FAGHit& Hit)
{
	if (IsDead())
	{
		return EAGHitResult::Ignored;
	}
	const EAGHitResult Result = Super::ReceiveHit(Hit);
	if (IsDead())
	{
		return Result;
	}
	PoiseDamage += 1.f;
	if (Action == EAGAction::Windup || Action == EAGAction::Strike)
	{
		// 攻撃の予兆中は、Poise 回殴られるまで止まらない（スーパーアーマー）
		if (PoiseDamage >= Def.Poise)
		{
			SetAction(EAGAction::Hurt, 0.35f);
			if (AAGHUD* HUD = AAGHUD::Get(this))
			{
				HUD->AddPopup(GetActorLocation() + FVector(0.f, 0.f, 140.f), TEXT("BREAK"), FLinearColor(1.f, 0.6f, 0.2f), 1.3f);
			}
		}
	}
	else if (Action != EAGAction::Stagger)
	{
		SetAction(EAGAction::Hurt, 0.25f);
	}
	return Result;
}

void AAGEnemy::OnParried()
{
	if (IsDead())
	{
		return;
	}
	SetAction(EAGAction::Stagger, 1.8f);
	PoiseDamage = 0.f;
	if (AAGHUD* HUD = AAGHUD::Get(this))
	{
		HUD->AddPopup(GetActorLocation() + FVector(0.f, 0.f, 140.f), TEXT("BREAK"), FLinearColor(1.f, 0.6f, 0.2f), 1.4f);
	}
}

void AAGEnemy::Die()
{
	Super::Die();
	TelegraphOuter->SetHiddenInGame(true);
	TelegraphInner->SetHiddenInGame(true);
	SetLifeSpan(2.5f);	// 倒れる演出のあと自動で消える
	if (AAGGameMode* GameMode = GetWorld()->GetAuthGameMode<AAGGameMode>())
	{
		GameMode->OnEnemyKilled(this);
	}
}
