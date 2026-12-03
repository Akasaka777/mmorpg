#include "AGPartRig.h"
#include "AGCombatant.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "UObject/ConstructorHelpers.h"

// 【学習メモ】UE の座標系：X = 前、Y = 右、Z = 上。単位は cm。
// 関節の回転は親の回転に積み重なる（子は親の座標系で回る）。たとえば剣の向きは
// 「肩の Pitch ＋ 肘の Pitch ＋ 武器の Pitch」の合計で決まる。
// FRotator(Pitch, Yaw, Roll) の向き（このファイルの角度はすべてこの約束で書いている）
//   Pitch +  … 下に垂れた手足の先が「前」へ振れる / 胴の上端は「後ろ」へ反る
//   Yaw   +  … 右へ回る
//   Roll  +  … 下に垂れた手足の先が「左（-Y）」へ開く
// 【学習メモ】UE は複数の .cpp をまとめてコンパイルする（Unity ビルド）ので、無名名前空間の関数名も
// ほかのファイルと重ならないよう固有の名前にしておく
namespace
{
	float RigEase(float X)
	{
		X = FMath::Clamp(X, 0.f, 1.f);
		return X * X * (3.f - 2.f * X);	// smoothstep
	}
	void RigRot(USceneComponent* Joint, float Pitch, float Yaw = 0.f, float Roll = 0.f)
	{
		if (Joint)
		{
			Joint->SetRelativeRotation(FRotator(Pitch, Yaw, Roll));
		}
	}
}

UAGPartRig::UAGPartRig()
{
	PrimaryComponentTick.bCanEverTick = true;

	// 【学習メモ】ConstructorHelpers はコンストラクタでアセットを読み込む仕組み。
	// ここで参照したアセットはパッケージ化（配布用ビルド）にも自動で含まれる。
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereFinder(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> MaterialFinder(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	CubeMesh = CubeFinder.Object;
	SphereMesh = SphereFinder.Object;
	CylinderMesh = CylinderFinder.Object;
	BaseMaterial = MaterialFinder.Object;
}

void UAGPartRig::BeginPlay()
{
	Super::BeginPlay();
	if (Look.bHumanoid)
	{
		BuildHumanoid();
	}
	else
	{
		BuildSlime();
	}
	bBuilt = true;
}

USceneComponent* UAGPartRig::MakeJoint(USceneComponent* Parent, const TCHAR* Name, const FVector& Location)
{
	// 【学習メモ】実行中に部品を足すときは NewObject → SetupAttachment → RegisterComponent の順。
	USceneComponent* Joint = NewObject<USceneComponent>(GetOwner(), FName(Name));
	Joint->SetupAttachment(Parent);
	Joint->SetRelativeLocation(Location);
	Joint->RegisterComponent();
	return Joint;
}

UStaticMeshComponent* UAGPartRig::MakePart(USceneComponent* Parent, UStaticMesh* Mesh, const FVector& Location, const FVector& SizeCm, const FLinearColor& Color, const FRotator& Rotation)
{
	UStaticMeshComponent* Part = NewObject<UStaticMeshComponent>(GetOwner());
	Part->SetupAttachment(Parent);
	Part->SetStaticMesh(Mesh);
	Part->SetRelativeLocation(Location);
	Part->SetRelativeRotation(Rotation);
	Part->SetRelativeScale3D(SizeCm / 100.f);	// 基本形状は 100cm サイズなので cm → 倍率に変換
	Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);	// 当たり判定はカプセルだけで行う
	Part->SetGenerateOverlapEvents(false);
	Part->SetCanEverAffectNavigation(false);
	Part->SetCastShadow(true);
	if (BaseMaterial)
	{
		UMaterialInstanceDynamic* Material = UMaterialInstanceDynamic::Create(BaseMaterial, this);
		Material->SetVectorParameterValue(TEXT("Color"), Color);
		Part->SetMaterial(0, Material);
		Materials.Add(Material);
		BaseColors.Add(Color);
	}
	Part->RegisterComponent();
	return Part;
}

void UAGPartRig::BuildHumanoid()
{
	const FLinearColor Eye(0.05f, 0.05f, 0.09f);
	const FLinearColor Sleeve = Look.Coat * 0.8f;

	Body = MakeJoint(this, TEXT("J_Body"), FVector::ZeroVector);
	Body->SetRelativeScale3D(FVector(Look.Scale));

	// 腰（ここが体の中心。上下動・しゃがみはこの高さを変える）
	Hips = MakeJoint(Body, TEXT("J_Hips"), FVector(0.f, 0.f, 95.f));
	MakePart(Hips, CubeMesh, FVector(0.f, 0.f, 2.f), FVector(22.f, 32.f, 18.f), Look.Pants);

	// 胴
	Torso = MakeJoint(Hips, TEXT("J_Torso"), FVector(0.f, 0.f, 8.f));
	MakePart(Torso, CubeMesh, FVector(0.f, 0.f, 22.f), FVector(24.f, 36.f, 40.f), Look.Coat);
	MakePart(Torso, CubeMesh, FVector(1.f, 0.f, 3.f), FVector(26.f, 37.f, 6.f), Look.Boots);		// ベルト
	MakePart(Torso, CubeMesh, FVector(-6.f, 0.f, -12.f), FVector(10.f, 34.f, 26.f), Look.Coat);	// コートの裾

	// 頭（胴から少し遅れて揺れる）
	Head = MakeJoint(Torso, TEXT("J_Head"), FVector(0.f, 0.f, 44.f));
	MakePart(Head, CylinderMesh, FVector(0.f, 0.f, 3.f), FVector(10.f, 10.f, 10.f), Look.Skin);	// 首
	MakePart(Head, SphereMesh, FVector(0.f, 0.f, 18.f), FVector(25.f, 23.f, 27.f), Look.Skin);	// 顔
	MakePart(Head, SphereMesh, FVector(-3.f, 0.f, 22.f), FVector(27.f, 25.f, 24.f), Look.Hair);	// 髪
	MakePart(Head, SphereMesh, FVector(11.f, -5.f, 19.f), FVector(3.f, 3.f, 4.5f), Eye);
	MakePart(Head, SphereMesh, FVector(11.f, 5.f, 19.f), FVector(3.f, 3.f, 4.5f), Eye);

	// 腕：肩 → 肘 → 手。関節には球を置いて、どの角度でも継ぎ目が開かないようにする
	ShoulderL = MakeJoint(Torso, TEXT("J_ShoulderL"), FVector(0.f, -22.f, 38.f));
	ShoulderR = MakeJoint(Torso, TEXT("J_ShoulderR"), FVector(0.f, 22.f, 38.f));
	USceneComponent* Shoulders[2] = { ShoulderL, ShoulderR };
	for (int32 i = 0; i < 2; ++i)
	{
		USceneComponent* Shoulder = Shoulders[i];
		MakePart(Shoulder, SphereMesh, FVector::ZeroVector, FVector(13.f), Look.Coat);
		MakePart(Shoulder, CylinderMesh, FVector(0.f, 0.f, -14.f), FVector(11.f, 11.f, 28.f), Look.Coat);
		USceneComponent* Elbow = MakeJoint(Shoulder, i == 0 ? TEXT("J_ElbowL") : TEXT("J_ElbowR"), FVector(0.f, 0.f, -28.f));
		MakePart(Elbow, SphereMesh, FVector::ZeroVector, FVector(10.f), Sleeve);
		MakePart(Elbow, CylinderMesh, FVector(0.f, 0.f, -13.f), FVector(9.f, 9.f, 26.f), Sleeve);
		MakePart(Elbow, SphereMesh, FVector(0.f, 0.f, -28.f), FVector(10.f, 9.f, 11.f), Look.Skin);	// 手
		if (i == 0) { ElbowL = Elbow; } else { ElbowR = Elbow; }
	}

	// 武器（右手に持つ片手剣）。剣は手の位置の関節にぶら下げ、刃は前（+X）へ伸ばす
	if (Look.WeaponLength > 0.f)
	{
		Weapon = MakeJoint(ElbowR, TEXT("J_Weapon"), FVector(0.f, 0.f, -28.f));
		MakePart(Weapon, CylinderMesh, FVector::ZeroVector, FVector(4.f, 4.f, 18.f), FLinearColor(0.35f, 0.22f, 0.15f), FRotator(90.f, 0.f, 0.f));	// 柄
		MakePart(Weapon, SphereMesh, FVector(-10.f, 0.f, 0.f), FVector(5.f), FLinearColor(0.85f, 0.7f, 0.3f));						// 柄頭
		MakePart(Weapon, CubeMesh, FVector(10.f, 0.f, 0.f), FVector(4.f, 18.f, 5.f), FLinearColor(0.85f, 0.7f, 0.3f));				// 鍔
		MakePart(Weapon, CubeMesh, FVector(12.f + Look.WeaponLength * 0.5f, 0.f, 0.f), FVector(Look.WeaponLength, 2.5f, 7.f), Look.Metal);	// 刃
	}

	// 脚：股関節 → 膝 → 足。足裏が原点（地面）にちょうど付く長さにしてある（4 + 44 + 43 + 4 = 95）
	HipL = MakeJoint(Hips, TEXT("J_HipL"), FVector(0.f, -10.f, -4.f));
	HipR = MakeJoint(Hips, TEXT("J_HipR"), FVector(0.f, 10.f, -4.f));
	USceneComponent* HipJoints[2] = { HipL, HipR };
	for (int32 i = 0; i < 2; ++i)
	{
		USceneComponent* Hip = HipJoints[i];
		MakePart(Hip, SphereMesh, FVector::ZeroVector, FVector(15.f), Look.Pants);
		MakePart(Hip, CylinderMesh, FVector(0.f, 0.f, -22.f), FVector(15.f, 15.f, 44.f), Look.Pants);
		USceneComponent* Knee = MakeJoint(Hip, i == 0 ? TEXT("J_KneeL") : TEXT("J_KneeR"), FVector(0.f, 0.f, -44.f));
		MakePart(Knee, SphereMesh, FVector::ZeroVector, FVector(13.f), Look.Boots);
		MakePart(Knee, CylinderMesh, FVector(0.f, 0.f, -21.f), FVector(13.f, 13.f, 42.f), Look.Boots);
		MakePart(Knee, CubeMesh, FVector(6.f, 0.f, -43.f), FVector(24.f, 11.f, 8.f), Look.Boots);	// 足
		if (i == 0) { KneeL = Knee; } else { KneeR = Knee; }
	}
}

void UAGPartRig::BuildSlime()
{
	Body = MakeJoint(this, TEXT("J_Body"), FVector::ZeroVector);
	Body->SetRelativeScale3D(FVector(Look.Scale));
	MakePart(Body, SphereMesh, FVector(0.f, 0.f, 28.f), FVector(70.f, 70.f, 56.f), Look.Coat);
	MakePart(Body, SphereMesh, FVector(-6.f, 0.f, 34.f), FVector(58.f, 60.f, 44.f), Look.Coat * 1.15f);	// つや
	MakePart(Body, SphereMesh, FVector(30.f, -11.f, 34.f), FVector(6.f, 6.f, 10.f), FLinearColor(0.05f, 0.05f, 0.08f));
	MakePart(Body, SphereMesh, FVector(30.f, 11.f, 34.f), FVector(6.f, 6.f, 10.f), FLinearColor(0.05f, 0.05f, 0.08f));
	MakePart(Body, CubeMesh, FVector(0.f, 0.f, 58.f), FVector(4.f, 16.f, 4.f), Look.Hair, FRotator(0.f, 0.f, 25.f));	// 頭の葉
}

void UAGPartRig::SetFlash(float Amount)
{
	for (int32 i = 0; i < Materials.Num(); ++i)
	{
		Materials[i]->SetVectorParameterValue(TEXT("Color"), FMath::Lerp(BaseColors[i], FLinearColor::White, Amount * 0.8f));
	}
}

FVector UAGPartRig::GetWeaponTip() const
{
	if (Weapon)
	{
		return Weapon->GetComponentTransform().TransformPosition(FVector(Look.WeaponLength + 12.f, 0.f, 0.f));
	}
	return GetComponentLocation() + FVector(0.f, 0.f, 100.f);
}

void UAGPartRig::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	if (!bBuilt)
	{
		return;
	}
	Time += DeltaTime;
	if (Look.bHumanoid)
	{
		AnimateHumanoid(DeltaTime);
	}
	else
	{
		AnimateSlime(DeltaTime);
	}
}

void UAGPartRig::AnimateHumanoid(float DeltaTime)
{
	const AAGCombatant* Owner = Cast<AAGCombatant>(GetOwner());
	if (!Owner)
	{
		return;
	}
	const EAGAction Action = Owner->GetAction();
	const float Alpha = Owner->GetActionAlpha();
	const float Hurt = Owner->GetHurtPulse();
	const UCharacterMovementComponent* Move = Owner->GetCharacterMovement();
	const bool bAir = Move && Move->IsFalling();

	// ---- 移動：速度から歩幅の周期を進める（止まると自然に待機へ戻る）
	SmoothSpeed = FMath::FInterpTo(SmoothSpeed, Owner->GetVelocity().Size2D(), DeltaTime, 10.f);
	const float Run = FMath::Clamp(SmoothSpeed / 600.f, 0.f, 1.f);
	if (Run > 0.03f)
	{
		WalkPhase += DeltaTime * (5.f + 6.f * Run);
	}
	const float S = FMath::Sin(WalkPhase);
	const float C = FMath::Cos(WalkPhase);

	// ---- 待機：呼吸。部位ごとに位相をずらして「全パーツが同じ角度で動かない」ようにする
	const float Breath = FMath::Sin(Time * 2.2f);
	float HipsZ = 95.f + Breath * 0.7f * (1.f - Run) + FMath::Abs(S) * 3.f * Run;
	float TorsoP = -5.f * Run + Breath * 1.3f, TorsoY = S * 5.f * Run;
	float HeadP = FMath::Sin(Time * 2.2f - 0.8f) * 2.f - 4.f * Run, HeadY = FMath::Sin(Time * 0.7f) * 3.f;	// 胴より少し遅れて揺れる
	float ShLP = -S * 30.f * Run + FMath::Sin(Time * 1.7f + 0.5f) * 2.5f, ShLY = 0.f, ShLR = 7.f;
	float ShRP = S * 30.f * Run + FMath::Sin(Time * 1.7f) * 2.5f, ShRY = 0.f, ShRR = -7.f;
	float ElLP = 12.f + 12.f * Run, ElRP = 15.f + 12.f * Run;
	float HipLP = S * 32.f * Run, HipRP = -S * 32.f * Run;
	float KneeLP = -FMath::Max(0.f, -C) * 50.f * Run - 4.f, KneeRP = -FMath::Max(0.f, C) * 50.f * Run - 4.f;
	float WeaponP = -25.f + FMath::Sin(Time * 1.7f + 1.1f) * 3.f, WeaponY = 0.f;

	if (bAir)
	{
		HipLP = 28.f; KneeLP = -55.f; HipRP = -8.f; KneeRP = -30.f;
		ShLP = 25.f; ShRP = 25.f; ShLR = 20.f; ShRR = -20.f;
	}

	// ---- 攻撃：腕と胴が連動して振りかぶり、斬る。Alpha（0〜1）で振りの段階を決める
	//   0.00〜0.35 振りかぶり / 0.35〜0.55 斬る（ここで当たり判定）/ 0.60〜1.00 戻り
	float Wind = 0.f, Swing = 0.f, Back = 0.f;
	int32 Combo = Owner->GetComboIndex();
	if (Action == EAGAction::Attack)
	{
		Wind = RigEase(Alpha / 0.35f); Swing = RigEase((Alpha - 0.35f) / 0.2f); Back = RigEase((Alpha - 0.6f) / 0.4f);
	}
	else if (Action == EAGAction::Windup)	// 敵の予兆：ゆっくり振りかぶる
	{
		Wind = RigEase(Alpha); Combo = 0;
	}
	else if (Action == EAGAction::Strike)
	{
		Wind = 1.f; Swing = RigEase(Alpha); Combo = 0;
	}
	else if (Action == EAGAction::Recover)
	{
		Wind = 1.f; Swing = 1.f; Back = RigEase(Alpha); Combo = 0;
	}
	if (Wind > 0.f)
	{
		auto Pose = [&](float Rest, float Raised, float Hit) { return FMath::Lerp(FMath::Lerp(FMath::Lerp(Rest, Raised, Wind), Hit, Swing), Rest, Back); };
		if (Combo == 1)			// 横薙ぎ（右から左へ）
		{
			ShRP = Pose(ShRP, 85.f, 80.f); ShRY = Pose(0.f, 70.f, -75.f); ElRP = Pose(ElRP, 15.f, 5.f);
			TorsoY = Pose(TorsoY, 35.f, -35.f); WeaponP = Pose(WeaponP, -95.f, -88.f);	// 刃を水平に寝かせる
		}
		else if (Combo == 2)	// 突き
		{
			ShRP = Pose(ShRP, 60.f, 95.f); ElRP = Pose(ElRP, 85.f, 0.f); TorsoP = Pose(TorsoP, 5.f, -16.f);
			HipsZ = Pose(HipsZ, 92.f, 88.f); WeaponP = Pose(WeaponP, -140.f, -95.f);	// 切っ先を常に前へ
		}
		else					// 袈裟斬り（振り下ろし）
		{
			ShRP = Pose(ShRP, 165.f, 20.f); ShRY = Pose(0.f, 20.f, -25.f); ElRP = Pose(ElRP, 35.f, 5.f);
			TorsoY = Pose(TorsoY, 25.f, -20.f); TorsoP = Pose(TorsoP, 3.f, -10.f); WeaponP = Pose(WeaponP, 40.f, -20.f);
		}
		ShLP = Pose(ShLP, -20.f, 30.f);
		HipLP = Pose(HipLP, 14.f, 18.f); HipRP = Pose(HipRP, -12.f, -14.f);
		KneeLP = Pose(KneeLP, -12.f, -16.f); KneeRP = Pose(KneeRP, -8.f, -10.f);
	}

	// ---- ガード：剣を立てて体の前に構える
	if (Action == EAGAction::Guard)
	{
		ShRP = 75.f; ShRY = -35.f; ElRP = 55.f; WeaponP = -30.f; WeaponY = 40.f;
		ShLP = 65.f; ShLY = 30.f; ElLP = 60.f; TorsoP = -6.f; HipsZ = 90.f; KneeLP = -18.f; KneeRP = -18.f;
	}
	// ---- 回避：低く前傾
	if (Action == EAGAction::Dodge)
	{
		HipsZ = 78.f; TorsoP = -30.f; HipLP = 35.f; HipRP = -15.f; KneeLP = -50.f; KneeRP = -35.f; ShLP = -35.f; ShRP = -35.f;
	}
	// ---- 体勢崩し（パリィされた）：ふらつく
	if (Action == EAGAction::Stagger)
	{
		TorsoP = 16.f + FMath::Sin(Time * 18.f) * 4.f; HeadP = 14.f; ShLP = -10.f; ShRP = -15.f; ShLR = 30.f; ShRR = -30.f;
	}
	// ---- 被弾：小さな反動（上体と頭が後ろへ跳ねる）
	TorsoP += 18.f * Hurt; HeadP += 12.f * Hurt; ShLP -= 15.f * Hurt; ShRP -= 15.f * Hurt;

	// ---- 死亡：仰向けに倒れる
	if (Action == EAGAction::Dead)
	{
		DeathFall = FMath::Min(1.f, DeathFall + DeltaTime * 2.5f);
	}
	RigRot(Body, 90.f * RigEase(DeathFall));

	Hips->SetRelativeLocation(FVector(0.f, 0.f, HipsZ));
	RigRot(Torso, TorsoP, TorsoY);
	RigRot(Head, HeadP, HeadY);
	RigRot(ShoulderL, ShLP, ShLY, ShLR);
	RigRot(ShoulderR, ShRP, ShRY, ShRR);
	RigRot(ElbowL, ElLP);
	RigRot(ElbowR, ElRP);
	RigRot(HipL, HipLP);
	RigRot(HipR, HipRP);
	RigRot(KneeL, KneeLP);
	RigRot(KneeR, KneeRP);
	RigRot(Weapon, WeaponP, WeaponY);
}

void UAGPartRig::AnimateSlime(float DeltaTime)
{
	const AAGCombatant* Owner = Cast<AAGCombatant>(GetOwner());
	if (!Owner || !Body)
	{
		return;
	}
	const float Alpha = Owner->GetActionAlpha();
	SmoothSpeed = FMath::FInterpTo(SmoothSpeed, Owner->GetVelocity().Size2D(), DeltaTime, 10.f);
	const float Hop = FMath::Abs(FMath::Sin(Time * 9.f)) * FMath::Clamp(SmoothSpeed / 300.f, 0.f, 1.f);
	float SX = 1.f + FMath::Sin(Time * 3.f) * 0.05f, SZ = 1.f - FMath::Sin(Time * 3.f) * 0.06f;
	float Z = Hop * 18.f;
	switch (Owner->GetAction())
	{
	case EAGAction::Windup:  SX = 1.f + 0.25f * RigEase(Alpha); SZ = 1.f - 0.35f * RigEase(Alpha); break;	// 縮んで力をためる
	case EAGAction::Strike:  SX = 1.3f; SZ = 0.85f; Z = 25.f; break;								// 飛びかかる
	case EAGAction::Stagger: SX = 1.15f + FMath::Sin(Time * 20.f) * 0.08f; SZ = 0.8f; break;
	case EAGAction::Dead:    DeathFall = FMath::Min(1.f, DeathFall + DeltaTime * 2.f); SX = 1.f + DeathFall * 0.6f; SZ = FMath::Max(0.05f, 1.f - DeathFall); break;
	default: break;
	}
	SZ *= 1.f - 0.25f * Owner->GetHurtPulse();
	Body->SetRelativeScale3D(FVector(SX, SX, SZ) * Look.Scale);
	Body->SetRelativeLocation(FVector(0.f, 0.f, Z));
}
