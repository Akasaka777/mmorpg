#include "AGPlayerCharacter.h"
#include "AGEnemy.h"
#include "AGPartRig.h"
#include "AGHUD.h"
#include "AGBurst.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Components/CapsuleComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "Engine/LocalPlayer.h"
#include "Kismet/GameplayStatics.h"
#include "TimerManager.h"
#include "EngineUtils.h"

namespace
{
	// 3 段コンボ：袈裟斬り / 横薙ぎ / 突き（JS 版の slash1〜3 に相当）
	constexpr float ComboDuration[3] = { 0.48f, 0.50f, 0.62f };
	constexpr float ComboDamage[3] = { 1.0f, 1.1f, 1.6f };
	constexpr float ComboRange[3] = { 200.f, 215.f, 260.f };
	constexpr float ComboArc[3] = { 110.f, 170.f, 50.f };
	constexpr float ParryWindow = 0.22f;	// ガード中にクリックしてから、この秒数の間に受けた攻撃をパリィする
}

AAGPlayerCharacter::AAGPlayerCharacter()
{
	DisplayName = TEXT("Kai");
	MaxHP = 120.f;
	AttackPower = 14.f;

	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->MaxWalkSpeed = 600.f;
	Move->JumpZVelocity = 620.f;
	Move->AirControl = 0.35f;
	Move->BrakingDecelerationWalking = 2400.f;

	// 三人称カメラ。SpringArm が壁に当たると自動で縮む（JS 版で自作していたカメラの壁よけ）
	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(GetCapsuleComponent());
	CameraBoom->TargetArmLength = 430.f;
	CameraBoom->TargetOffset = FVector(0.f, 0.f, 70.f);
	CameraBoom->bUsePawnControlRotation = true;	// マウスで回したコントローラーの向きに追従
	CameraBoom->bEnableCameraLag = true;			// 移動に滑らかに追従
	CameraBoom->CameraLagSpeed = 12.f;

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	Camera->bUsePawnControlRotation = false;
	Camera->SetFieldOfView(70.f);
}

void AAGPlayerCharacter::BeginPlay()
{
	Super::BeginPlay();
	SpawnLocation = GetActorLocation();
}

// ============================================================ 入力
void AAGPlayerCharacter::BuildInput()
{
	if (InputContext)
	{
		return;
	}
	InputContext = NewObject<UInputMappingContext>(this, TEXT("IMC_ArsGladii"));

	auto MakeAction = [this](const TCHAR* Name, EInputActionValueType Type)
	{
		UInputAction* Action = NewObject<UInputAction>(this, FName(Name));
		Action->ValueType = Type;
		return Action;
	};
	MoveAction = MakeAction(TEXT("IA_Move"), EInputActionValueType::Axis2D);
	LookAction = MakeAction(TEXT("IA_Look"), EInputActionValueType::Axis2D);
	JumpAction = MakeAction(TEXT("IA_Jump"), EInputActionValueType::Boolean);
	DodgeAction = MakeAction(TEXT("IA_Dodge"), EInputActionValueType::Boolean);
	AttackAction = MakeAction(TEXT("IA_Attack"), EInputActionValueType::Boolean);
	GuardAction = MakeAction(TEXT("IA_Guard"), EInputActionValueType::Boolean);

	// WASD → 2D の移動量。X = 右、Y = 前。W/S は Swizzle で X 軸の入力を Y 軸へ回し、S/A は Negate で反転する
	auto Negate = [this](bool bX, bool bY)
	{
		UInputModifierNegate* Mod = NewObject<UInputModifierNegate>(this);
		Mod->bX = bX; Mod->bY = bY; Mod->bZ = false;
		return Mod;
	};
	{
		FEnhancedActionKeyMapping& M = InputContext->MapKey(MoveAction, EKeys::W);
		M.Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(this));
	}
	{
		FEnhancedActionKeyMapping& M = InputContext->MapKey(MoveAction, EKeys::S);
		M.Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(this));
		M.Modifiers.Add(Negate(true, true));
	}
	InputContext->MapKey(MoveAction, EKeys::D);
	{
		FEnhancedActionKeyMapping& M = InputContext->MapKey(MoveAction, EKeys::A);
		M.Modifiers.Add(Negate(true, true));
	}
	{
		// マウスは上に動かすと Y が負になるので反転し、「マウスを上へ = 見上げる」にする
		FEnhancedActionKeyMapping& M = InputContext->MapKey(LookAction, EKeys::Mouse2D);
		M.Modifiers.Add(Negate(false, true));
	}
	InputContext->MapKey(JumpAction, EKeys::SpaceBar);
	InputContext->MapKey(DodgeAction, EKeys::LeftShift);
	InputContext->MapKey(AttackAction, EKeys::LeftMouseButton);
	InputContext->MapKey(GuardAction, EKeys::RightMouseButton);
}

void AAGPlayerCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	BuildInput();

	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Subsystem->AddMappingContext(InputContext, 0);
		}
		// 視点の上下の範囲（度）。上は +75 まで見上げられる
		// 【学習メモ】ここは「コントローラーが付いた後」に呼ばれるので PlayerCameraManager が使える
		if (PC->PlayerCameraManager)
		{
			PC->PlayerCameraManager->ViewPitchMin = -80.f;
			PC->PlayerCameraManager->ViewPitchMax = 75.f;
		}
	}

	if (UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		// 【学習メモ】Triggered = 押している間毎フレーム / Started = 押した瞬間 / Completed = 離した瞬間
		Input->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AAGPlayerCharacter::OnMove);
		Input->BindAction(MoveAction, ETriggerEvent::Completed, this, &AAGPlayerCharacter::OnMoveEnd);
		Input->BindAction(LookAction, ETriggerEvent::Triggered, this, &AAGPlayerCharacter::OnLook);
		Input->BindAction(JumpAction, ETriggerEvent::Started, this, &AAGPlayerCharacter::OnJumpPressed);
		Input->BindAction(DodgeAction, ETriggerEvent::Started, this, &AAGPlayerCharacter::OnDodge);
		Input->BindAction(AttackAction, ETriggerEvent::Started, this, &AAGPlayerCharacter::OnAttack);
		Input->BindAction(GuardAction, ETriggerEvent::Started, this, &AAGPlayerCharacter::OnGuardStart);
		Input->BindAction(GuardAction, ETriggerEvent::Completed, this, &AAGPlayerCharacter::OnGuardEnd);
	}
}

void AAGPlayerCharacter::OnMove(const FInputActionValue& Value)
{
	FVector2D In = Value.Get<FVector2D>();
	if (In.SizeSquared() > 1.f)
	{
		In.Normalize();	// 斜め入力（W＋D）でも速くならないように長さを 1 にそろえる
	}
	MoveInput = In;
}

void AAGPlayerCharacter::OnMoveEnd(const FInputActionValue& Value)
{
	MoveInput = FVector2D::ZeroVector;
}

void AAGPlayerCharacter::OnLook(const FInputActionValue& Value)
{
	const FVector2D Look = Value.Get<FVector2D>();
	AddControllerYawInput(Look.X);
	AddControllerPitchInput(Look.Y);
}

void AAGPlayerCharacter::OnJumpPressed()
{
	if (Action == EAGAction::Move || Action == EAGAction::Guard)
	{
		Jump();
	}
}

void AAGPlayerCharacter::OnDodge()
{
	if (IsDead() || DodgeCooldown > 0.f || !(Action == EAGAction::Move || Action == EAGAction::Guard || Action == EAGAction::Attack))
	{
		return;
	}
	FVector Dir = MoveDirection();
	if (Dir.IsNearlyZero())
	{
		Dir = -GetActorForwardVector();	// 入力がなければ後ろへステップ
	}
	else
	{
		SetActorRotation(FRotator(0.f, Dir.Rotation().Yaw, 0.f));
	}
	LaunchCharacter(Dir * 1250.f, true, false);
	SetAction(EAGAction::Dodge, 0.32f);
	IFrameTime = 0.28f;
	DodgeCooldown = 0.5f;
}

void AAGPlayerCharacter::OnAttack()
{
	if (IsDead())
	{
		return;
	}
	if (Action == EAGAction::Guard)
	{
		ParryTime = ParryWindow;	// ガード中のクリック：この直後に受けた攻撃をパリィする
		return;
	}
	if (Action == EAGAction::Move)
	{
		StartAttack(0);
	}
	else if (Action == EAGAction::Attack)
	{
		bAttackQueued = true;		// 攻撃中の連打は次の段への予約
	}
}

void AAGPlayerCharacter::OnGuardStart()
{
	bGuardHeld = true;
	if (Action == EAGAction::Move)
	{
		SetAction(EAGAction::Guard);
	}
}

void AAGPlayerCharacter::OnGuardEnd()
{
	bGuardHeld = false;
	if (Action == EAGAction::Guard)
	{
		SetAction(EAGAction::Move);
	}
}

// ============================================================ 毎フレーム
FVector AAGPlayerCharacter::MoveDirection() const
{
	if (MoveInput.IsNearlyZero() || !Controller)
	{
		return FVector::ZeroVector;
	}
	// カメラの水平な向きを基準に、前後左右をワールド方向に直す
	const FRotator Yaw(0.f, Controller->GetControlRotation().Yaw, 0.f);
	const FVector Forward = FRotationMatrix(Yaw).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y);
	return (Forward * MoveInput.Y + Right * MoveInput.X).GetClampedToMaxSize(1.f);
}

void AAGPlayerCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ParryTime = FMath::Max(0.f, ParryTime - DeltaSeconds);
	IFrameTime = FMath::Max(0.f, IFrameTime - DeltaSeconds);
	DodgeCooldown = FMath::Max(0.f, DodgeCooldown - DeltaSeconds);

	GetCharacterMovement()->MaxWalkSpeed = (Action == EAGAction::Guard) ? 230.f : 600.f;

	// 画面の揺れ：SpringArm の先端（SocketOffset）を毎フレームランダムにずらし、だんだん弱める。
	// 強さを 2 乗して使うと、揺れ始めは強く、終わりは自然に収まる
	if (Shake > 0.f)
	{
		Shake = FMath::Max(0.f, Shake - DeltaSeconds * 2.5f);
		const float Amp = Shake * Shake * 14.f;
		CameraBoom->SocketOffset = FVector(0.f, FMath::FRandRange(-Amp, Amp), FMath::FRandRange(-Amp, Amp));
	}
	const FVector Dir = MoveDirection();

	switch (Action)
	{
	case EAGAction::Move:
		if (bGuardHeld)
		{
			SetAction(EAGAction::Guard);
		}
		if (!Dir.IsNearlyZero())
		{
			AddMovementInput(Dir, 1.f);
		}
		break;
	case EAGAction::Guard:
		if (!Dir.IsNearlyZero())
		{
			AddMovementInput(Dir, 1.f);
		}
		break;
	case EAGAction::Attack:
		if (!bHitDone && GetActionAlpha() >= 0.42f)
		{
			bHitDone = true;
			DoAttackHit();	// 剣を振り下ろす瞬間に当たり判定（エフェクトと同期）
		}
		if (ActionTime >= ActionDuration)
		{
			if (bAttackQueued && ComboIndex < 2)
			{
				StartAttack(ComboIndex + 1);
			}
			else
			{
				SetAction(EAGAction::Move);
			}
		}
		break;
	case EAGAction::Dodge:
	case EAGAction::Hurt:
		if (ActionTime >= ActionDuration)
		{
			SetAction(EAGAction::Move);
		}
		break;
	default:
		break;
	}
}

void AAGPlayerCharacter::StartAttack(int32 Index)
{
	ComboIndex = Index;
	bHitDone = false;
	bAttackQueued = false;
	SetAction(EAGAction::Attack, ComboDuration[Index]);

	// ソフトロック：近くの敵がいればそちらを向く。いなければ入力方向（なければ今の向き）
	AAGEnemy* Best = nullptr;
	float BestDist = 500.f;
	for (TActorIterator<AAGEnemy> It(GetWorld()); It; ++It)
	{
		if (It->IsDead())
		{
			continue;
		}
		const float D = FVector::Dist2D(It->GetActorLocation(), GetActorLocation());
		if (D < BestDist)
		{
			BestDist = D;
			Best = *It;
		}
	}
	FVector Dir = Best ? Best->GetActorLocation() - GetActorLocation() : MoveDirection();
	Dir.Z = 0.f;
	if (!Dir.IsNearlyZero())
	{
		SetActorRotation(FRotator(0.f, Dir.Rotation().Yaw, 0.f));
	}
	LaunchCharacter(GetActorForwardVector() * (Index == 2 ? 520.f : 260.f), true, false);	// 踏み込み
}

void AAGPlayerCharacter::DoAttackHit()
{
	TArray<AAGCombatant*> Targets;
	FindTargetsInArc(ComboRange[ComboIndex], ComboArc[ComboIndex], AAGEnemy::StaticClass(), Targets);
	bool bAnyCritical = false;
	for (AAGCombatant* Target : Targets)
	{
		FAGHit Hit;
		Hit.bCritical = FMath::FRand() < 0.1f;
		bAnyCritical |= Hit.bCritical;
		Hit.Damage = AttackPower * ComboDamage[ComboIndex] * FMath::FRandRange(0.9f, 1.1f) * (Hit.bCritical ? 1.6f : 1.f);
		Hit.Knockback = ComboIndex == 2 ? 600.f : 300.f;
		Hit.Source = this;
		Target->ReceiveHit(Hit);
	}
	if (Targets.Num() > 0)
	{
		SetTimeDilation(0.08f, 0.004f);	// ヒットストップ：当たった瞬間だけ時間を止めて手応えを出す
		AddShake(bAnyCritical ? 0.35f : 0.2f);
	}
}

// ============================================================ 被弾・ガード・パリィ・回避
EAGHitResult AAGPlayerCharacter::ReceiveHit(const FAGHit& Hit)
{
	if (IsDead())
	{
		return EAGHitResult::Ignored;
	}
	AAGHUD* HUD = AAGHUD::Get(this);
	const FVector PopAt = GetActorLocation() + FVector(0.f, 0.f, 120.f);

	if (IFrameTime > 0.f)
	{
		if (HUD) { HUD->AddPopup(PopAt, TEXT("DODGE"), FLinearColor(0.75f, 0.9f, 1.f)); }
		return EAGHitResult::Dodged;
	}

	bool bFacing = true;
	if (Hit.Source)
	{
		const FVector ToSource = (Hit.Source->GetActorLocation() - GetActorLocation()).GetSafeNormal2D();
		bFacing = FVector::DotProduct(GetActorForwardVector(), ToSource) > 0.3f;
	}

	if (Action == EAGAction::Guard && !Hit.bUnblockable && bFacing)
	{
		if (ParryTime > 0.f)
		{
			// パリィ成功：ダメージなし、相手は体勢を崩す。一瞬スローモーションに
			ParryTime = 0.f;
			if (AAGEnemy* Enemy = Cast<AAGEnemy>(Hit.Source))
			{
				Enemy->OnParried();
			}
			if (HUD) { HUD->AddPopup(PopAt, TEXT("PARRY!"), FLinearColor(1.f, 0.9f, 0.5f), 1.6f); }
			AAGBurst::Spawn(GetWorld(), Rig->GetWeaponTip(), FLinearColor(1.f, 0.85f, 0.35f), 20, 900.f, 6.f);
			AddShake(0.5f);
			SetTimeDilation(0.25f, 0.1f);
			return EAGHitResult::Parried;
		}
		FAGHit Guarded = Hit;
		Guarded.Damage *= 0.3f;	// ガードで 70% 軽減
		Guarded.Knockback *= 0.4f;
		Super::ReceiveHit(Guarded);
		AAGBurst::Spawn(GetWorld(), Rig->GetWeaponTip(), FLinearColor(0.75f, 0.88f, 1.f), 8, 700.f, 4.f);	// 剣で受けた火花
		AddShake(0.25f);
		if (!IsDead()) { SetAction(EAGAction::Guard); }
		return EAGHitResult::Guarded;
	}

	const EAGHitResult Result = Super::ReceiveHit(Hit);
	AddShake(0.45f);
	if (!IsDead())
	{
		SetAction(EAGAction::Hurt, 0.35f);	// 小さな怯み
	}
	return Result;
}

void AAGPlayerCharacter::GainExp(int32 Amount)
{
	Exp += Amount;
	while (Exp >= ExpToNext)
	{
		Exp -= ExpToNext;
		++Level;
		ExpToNext = FMath::FloorToInt(20.f + 14.f * FMath::Pow(static_cast<float>(Level), 1.5f));	// JS 版と同じ経験値曲線
		MaxHP += 12.f;
		AttackPower += 2.2f;
		HP = MaxHP;
		if (AAGHUD* HUD = AAGHUD::Get(this))
		{
			HUD->AddPopup(GetActorLocation() + FVector(0.f, 0.f, 150.f), FString::Printf(TEXT("LEVEL UP!  Lv %d"), Level), FLinearColor(1.f, 0.9f, 0.4f), 1.8f);
		}
	}
}

void AAGPlayerCharacter::Die()
{
	Super::Die();
	GetWorldTimerManager().SetTimer(RespawnTimer, this, &AAGPlayerCharacter::Respawn, 3.f, false);
}

void AAGPlayerCharacter::Respawn()
{
	HP = MaxHP;
	SetActorLocation(SpawnLocation);
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
	GetCharacterMovement()->SetMovementMode(MOVE_Walking);
	Rig->Revive();
	SetAction(EAGAction::Move);
	IFrameTime = 2.f;	// 復活直後は少しの間無敵
}

void AAGPlayerCharacter::SetTimeDilation(float Dilation, float GameSeconds)
{
	// 【学習メモ】GlobalTimeDilation はゲーム全体の時間の速さ。タイマーもこの時間で進むので、
	// GameSeconds は「遅くなった時間」での長さになる（0.25 倍なら実時間ではその 4 倍）。
	UGameplayStatics::SetGlobalTimeDilation(this, Dilation);
	GetWorldTimerManager().SetTimer(DilationTimer, this, &AAGPlayerCharacter::EndTimeDilation, GameSeconds, false);
}

void AAGPlayerCharacter::EndTimeDilation()
{
	UGameplayStatics::SetGlobalTimeDilation(this, 1.f);
}
