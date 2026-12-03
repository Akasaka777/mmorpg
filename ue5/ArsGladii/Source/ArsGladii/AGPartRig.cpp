#include "AGPartRig.h"
#include "AGCombatant.h"
#include "AGMeshBuilder.h"
#include "AGMaterials.h"
#include "ProceduralMeshComponent.h"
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
	constexpr float RigTrailLife = 0.16f;	// 斬撃の軌跡が消えるまでの秒数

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
	/** Catmull-Rom 曲線：P1→P2 の間を、前後の点 P0・P3 を参考になめらかにつなぐ（T は 0〜1） */
	FVector RigCatmullRom(const FVector& P0, const FVector& P1, const FVector& P2, const FVector& P3, float T)
	{
		const float T2 = T * T;
		const float T3 = T2 * T;
		return ((P1 * 2.f) + (P2 - P0) * T + (P0 * 2.f - P1 * 5.f + P2 * 4.f - P3) * T2 + (P1 * 3.f - P0 - P2 * 3.f + P3) * T3) * 0.5f;
	}
	/** Root から Tip へ向かう円錐（髪の房）を作る */
	FAGMeshData RigStrand(const FVector& Root, const FVector& Tip, float Radius)
	{
		const FVector Delta = Tip - Root;
		const float Length = Delta.Size();
		FAGMeshData Strand;
		// 【学習メモ】FRotationMatrix::MakeFromZ は「Z 軸を指定した向きに合わせる回転」を作る。円錐は +Z へ伸びる形なので、これで好きな方向へ向けられる
		Strand.Append(AGMesh::Cone(Radius, Length), FTransform(FRotationMatrix::MakeFromZ(Delta / Length).Rotator(), Root));
		return Strand;
	}
}

UAGPartRig::UAGPartRig()
{
	PrimaryComponentTick.bCanEverTick = true;

	// 【学習メモ】ConstructorHelpers はコンストラクタでアセットを読み込む仕組み。
	// ここで参照したアセットはパッケージ化（配布用ビルド）にも自動で含まれる。
	// 形は C++ で作るので、読み込むのは「色を変えられるマテリアル」だけ。
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> MaterialFinder(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	BaseMaterial = MaterialFinder.Object;
}

void UAGPartRig::BeginPlay()
{
	Super::BeginPlay();
	ToonMaterial = AGMaterials::Toon();
	OutlineMaterial = AGMaterials::Outline();
	GlowTrailMaterial = AGMaterials::Trail();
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

UMaterialInstanceDynamic* UAGPartRig::MakeMaterial(const FLinearColor& Color)
{
	// トゥーンのマテリアルがあればそれを、無ければエンジン付属の基本マテリアルを元にする（どちらも色のパラメータ名は "Color"）
	UMaterialInterface* Parent = ToonMaterial ? ToonMaterial.Get() : BaseMaterial.Get();
	if (!Parent)
	{
		return nullptr;
	}
	UMaterialInstanceDynamic* Material = UMaterialInstanceDynamic::Create(Parent, this);
	Material->SetVectorParameterValue(TEXT("Color"), Color);
	Materials.Add(Material);	// 被弾フラッシュで色を変えるために覚えておく
	BaseColors.Add(Color);
	return Material;
}

UProceduralMeshComponent* UAGPartRig::MakeShape(USceneComponent* Parent, FAGMeshData Mesh, const FVector& Location, const FLinearColor& Color, const FRotator& Rotation, bool bOutline)
{
	AGMesh::ComputeNormals(Mesh);
	UProceduralMeshComponent* Part = NewObject<UProceduralMeshComponent>(GetOwner());
	Part->SetupAttachment(Parent);
	Part->SetRelativeLocation(Location);
	Part->SetRelativeRotation(Rotation);
	// 【学習メモ】頂点・三角形・法線・UV を渡すと、その形がそのまま描画される。
	// 頂点カラーと接線は空の配列で省略、最後の false は「物理用の当たり判定を作らない」
	Part->CreateMeshSection_LinearColor(0, Mesh.Vertices, Mesh.Triangles, Mesh.Normals, Mesh.UVs, TArray<FLinearColor>(), TArray<FProcMeshTangent>(), false);
	Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);	// 当たり判定はカプセルだけで行う
	Part->SetGenerateOverlapEvents(false);
	Part->SetCanEverAffectNavigation(false);
	Part->SetCastShadow(true);
	if (UMaterialInstanceDynamic* Material = MakeMaterial(Color))
	{
		Part->SetMaterial(0, Material);
	}
	Part->RegisterComponent();
	if (bOutline && OutlineMaterial)
	{
		MakeOutline(Parent, Mesh, Location, Rotation, Color);
	}
	return Part;
}

void UAGPartRig::MakeOutline(USceneComponent* Parent, const FAGMeshData& Mesh, const FVector& Location, const FRotator& Rotation, const FLinearColor& PartColor)
{
	// 【学習メモ】反転ハル法（インバーテッド・ハル）：同じ形の三角形の向きを裏返して重ね、マテリアルで法線の方向へ少し膨らませる。
	// 裏返した殻は「カメラから見て奥側の内面」だけが描かれるので、本体からはみ出したふちの部分だけが線として見える。
	// 法線は ComputeNormals で継ぎ目の頂点どうしをそろえてあるので、膨らませても殻に隙間ができない
	TArray<int32> Flipped = Mesh.Triangles;
	for (int32 i = 0; i + 2 < Flipped.Num(); i += 3)
	{
		Swap(Flipped[i + 1], Flipped[i + 2]);
	}
	UProceduralMeshComponent* Hull = NewObject<UProceduralMeshComponent>(GetOwner());
	Hull->SetupAttachment(Parent);
	Hull->SetRelativeLocation(Location);
	Hull->SetRelativeRotation(Rotation);
	Hull->CreateMeshSection_LinearColor(0, Mesh.Vertices, Flipped, Mesh.Normals, Mesh.UVs, TArray<FLinearColor>(), TArray<FProcMeshTangent>(), false);
	Hull->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Hull->SetGenerateOverlapEvents(false);
	Hull->SetCanEverAffectNavigation(false);
	Hull->SetCastShadow(false);	// 影は本体だけが落とす
	// 線の色は部品の色をうんと暗くしたもの（肌は焦げ茶、青い服は紺）。被弾フラッシュでは変えないので Materials には入れない
	UMaterialInstanceDynamic* LineMaterial = UMaterialInstanceDynamic::Create(OutlineMaterial, this);
	LineMaterial->SetVectorParameterValue(TEXT("Color"), PartColor * 0.08f + FLinearColor(0.015f, 0.01f, 0.018f));
	Hull->SetMaterial(0, LineMaterial);
	Hull->RegisterComponent();
}

void UAGPartRig::BuildHumanoid()
{
	const FLinearColor Sleeve = Look.Coat * 0.8f;
	const FLinearColor Gold(0.85f, 0.68f, 0.28f);
	const FLinearColor Shirt(0.80f, 0.80f, 0.84f);
	const FLinearColor Dark(0.04f, 0.04f, 0.07f);

	Body = MakeJoint(this, TEXT("J_Body"), FVector::ZeroVector);
	Body->SetRelativeScale3D(FVector(Look.Scale));

	// ---- 腰（ここが体の中心。上下動・しゃがみはこの高さを変える）
	Hips = MakeJoint(Body, TEXT("J_Hips"), FVector(0.f, 0.f, 95.f));
	MakeShape(Hips, AGMesh::RoundedBox(FVector(11.f, 15.5f, 9.f), 0.5f), FVector(0.f, 0.f, 2.f), Look.Pants);
	// コートの裾：回転体で、下へ向かって広がる筒を作る（輪郭は 上端 → 下端）
	MakeShape(Hips, AGMesh::Lathe({ FVector2D(0.f, 0.f), FVector2D(17.f, 0.f), FVector2D(19.5f, -12.f), FVector2D(21.5f, -24.f), FVector2D(0.f, -24.f) }, 18),
		FVector(-1.f, 0.f, 2.f), Look.Coat);

	// ---- 胴：上が広い逆三角形（Taper）の、角の丸い箱
	Torso = MakeJoint(Hips, TEXT("J_Torso"), FVector(0.f, 0.f, 8.f));
	FAGMeshData Chest = AGMesh::RoundedBox(FVector(12.f, 17.5f, 22.f), 0.45f, 20, 14);
	AGMesh::Taper(Chest, -22.f, 22.f, 0.86f, 1.04f);
	MakeShape(Torso, MoveTemp(Chest), FVector(0.f, 0.f, 21.f), Look.Coat);
	// 襟元から見えるシャツ：下向きの円錐を前後に薄くつぶして V 字にする（FTransform の 3 つ目は拡大率）
	FAGMeshData VNeck;
	VNeck.Append(AGMesh::Cone(5.5f, 15.f, 10), FTransform(FRotator(180.f, 0.f, 0.f), FVector::ZeroVector, FVector(0.25f, 1.f, 1.f)));
	MakeShape(Torso, MoveTemp(VNeck), FVector(11.f, 0.f, 41.f), Shirt);
	MakeShape(Torso, AGMesh::RoundedBox(FVector(10.8f, 15.2f, 2.4f), 0.3f), FVector(0.f, 0.f, 1.5f), Look.Boots);	// ベルト
	MakeShape(Torso, AGMesh::RoundedBox(FVector(0.8f, 2.6f, 2.f), 0.4f), FVector(11.2f, 0.f, 1.5f), Gold, FRotator::ZeroRotator, false);	// バックル
	MakeShape(Torso, AGMesh::RoundedBox(FVector(9.f, 13.f, 3.f), 0.5f), FVector(0.f, 0.f, 43.f), Look.Coat * 0.85f);	// 襟

	// ---- 頭（胴から少し遅れて揺れる）
	Head = MakeJoint(Torso, TEXT("J_Head"), FVector(0.f, 0.f, 44.f));
	MakeShape(Head, AGMesh::Limb(5.2f, 8.f, 5.6f), FVector(0.f, 0.f, 9.f), Look.Skin);					// 首
	MakeShape(Head, AGMesh::Ellipsoid(FVector(12.5f, 11.5f, 13.5f), 20, 14), FVector(0.f, 0.f, 18.f), Look.Skin);	// 顔

	// 髪：頭を包む楕円体 ＋ 円錐の房（前髪・横髪・後ろ髪）を 1 つのメッシュにまとめる
	// 【学習メモ】同じ色・同じ関節の部品は Append で 1 つにまとめると、描画の回数（ドローコール）が減る
	FAGMeshData Hair;
	Hair.Append(AGMesh::Ellipsoid(FVector(13.8f, 12.8f, 12.4f), 20, 12), FTransform(FVector(-2.2f, 0.f, 21.f)));
	for (int32 i = -2; i <= 2; ++i)
	{
		// 前髪：先端が額の表面（顔の楕円体の上）に来るよう、その高さの顔の前面の位置を計算する
		const float Y = i * 4.4f;
		const float TipZ = 21.5f + FMath::Abs(i) * 1.2f;	// 外側の房ほど短い
		const float FaceX = 12.5f * FMath::Sqrt(FMath::Max(0.f, 1.f - FMath::Square(Y / 11.5f) - FMath::Square((TipZ - 18.f) / 13.5f)));
		Hair.Append(RigStrand(FVector(FaceX - 4.5f, Y * 0.9f, TipZ + 6.f), FVector(FaceX + 0.3f, Y * 1.05f, TipZ), i == 0 ? 3.2f : 2.8f), FTransform::Identity);
		// 後ろ髪（下の段）：後ろ下へ跳ねる
		Hair.Append(RigStrand(FVector(-12.f, i * 4.f, 19.f), FVector(-21.5f, i * 7.f, 14.f), 4.f), FTransform::Identity);
	}
	for (int32 i = -1; i <= 1; ++i)
	{
		// 後ろ髪（上の段）：後ろへ少し上向きに跳ねる
		Hair.Append(RigStrand(FVector(-9.f, i * 5.f, 28.f), FVector(-18.f, i * 8.f, 29.5f), 3.6f), FTransform::Identity);
	}
	for (int32 Side = -1; Side <= 1; Side += 2)
	{
		// 横髪：顔の両脇に垂れる
		Hair.Append(RigStrand(FVector(3.f, Side * 10.5f, 22.f), FVector(4.f, Side * 11.6f, 11.f), 3.f), FTransform::Identity);
	}
	MakeShape(Head, MoveTemp(Hair), FVector::ZeroVector, Look.Hair);

	// 目：左右をそれぞれ「白目 → 瞳 → 瞳孔 → ハイライト」の順に重ねる。
	// 目ごとに少し外へ向けた座標系（EyeT）を作り、その中で部品の位置を決めて Append する
	FAGMeshData Sclera, Iris, Pupil, Highlight, Brows;
	for (int32 Side = -1; Side <= 1; Side += 2)
	{
		// 【学習メモ】FTransform の掛け算 A * B は「A を適用してから B を適用」。目の中での位置 → 目の向き・位置 の順
		const FTransform EyeT(FRotator(0.f, 12.f * Side, 0.f), FVector(10.6f, 4.6f * Side, 18.5f));
		Sclera.Append(AGMesh::Ellipsoid(FVector(1.2f, 2.6f, 3.4f), 12, 8), EyeT);
		Iris.Append(AGMesh::Ellipsoid(FVector(1.f, 1.9f, 2.7f), 12, 8), FTransform(FVector(0.6f, -0.1f * Side, -0.3f)) * EyeT);
		Pupil.Append(AGMesh::Ellipsoid(FVector(0.6f, 1.f, 1.5f), 10, 6), FTransform(FVector(1.2f, -0.1f * Side, -0.5f)) * EyeT);
		Highlight.Append(AGMesh::Ellipsoid(FVector(0.5f, 0.7f, 0.7f), 8, 6), FTransform(FVector(1.3f, -0.6f * Side, 0.9f)) * EyeT);
		// 眉：外側の端を少し上げて、凛とした表情に（Roll で傾ける）
		Brows.Append(AGMesh::RoundedBox(FVector(0.8f, 2.6f, 0.5f), 0.5f, 10, 6), FTransform(FRotator(0.f, 12.f * Side, -8.f * Side), FVector(10.4f, 4.8f * Side, 23.2f)));
	}
	MakeShape(Head, MoveTemp(Sclera), FVector::ZeroVector, FLinearColor(0.95f, 0.95f, 0.97f));
	// 瞳・瞳孔・ハイライト・眉・口は小さいので輪郭線を付けない（線だらけになって顔がつぶれるため）。白目には付けて目の輪郭にする
	MakeShape(Head, MoveTemp(Iris), FVector::ZeroVector, Look.Eye, FRotator::ZeroRotator, false);
	MakeShape(Head, MoveTemp(Pupil), FVector::ZeroVector, Dark, FRotator::ZeroRotator, false);
	MakeShape(Head, MoveTemp(Highlight), FVector::ZeroVector, FLinearColor::White, FRotator::ZeroRotator, false);
	MakeShape(Head, MoveTemp(Brows), FVector::ZeroVector, Look.Hair * 0.8f, FRotator::ZeroRotator, false);
	MakeShape(Head, AGMesh::Ellipsoid(FVector(0.45f, 1.5f, 0.45f), 10, 6), FVector(10.75f, 0.f, 11.5f), FLinearColor(0.45f, 0.18f, 0.18f), FRotator::ZeroRotator, false);	// 口

	// ---- 腕：肩 → 肘 → 手。手足は両端の丸いカプセル（Limb）なので、関節をどう曲げても継ぎ目が開かない
	ShoulderL = MakeJoint(Torso, TEXT("J_ShoulderL"), FVector(0.f, -21.f, 38.f));
	ShoulderR = MakeJoint(Torso, TEXT("J_ShoulderR"), FVector(0.f, 21.f, 38.f));
	USceneComponent* Shoulders[2] = { ShoulderL, ShoulderR };
	for (int32 i = 0; i < 2; ++i)
	{
		USceneComponent* Shoulder = Shoulders[i];
		MakeShape(Shoulder, AGMesh::Ellipsoid(FVector(7.5f, 7.f, 6.5f)), FVector::ZeroVector, Look.Coat);	// 肩
		MakeShape(Shoulder, AGMesh::Limb(6.2f, 28.f, 5.3f), FVector::ZeroVector, Look.Coat);				// 上腕
		USceneComponent* Elbow = MakeJoint(Shoulder, i == 0 ? TEXT("J_ElbowL") : TEXT("J_ElbowR"), FVector(0.f, 0.f, -28.f));
		MakeShape(Elbow, AGMesh::Limb(5.3f, 26.f, 4.4f), FVector::ZeroVector, Sleeve);					// 前腕
		MakeShape(Elbow, AGMesh::Lathe({ FVector2D(0.f, -1.5f), FVector2D(5.6f, -1.5f), FVector2D(5.6f, 1.5f), FVector2D(0.f, 1.5f) }), FVector(0.f, 0.f, -22.f), Gold);	// 袖口
		MakeShape(Elbow, AGMesh::Ellipsoid(FVector(4.6f, 4.2f, 5.6f), 12, 8), FVector(0.f, 0.f, -29.5f), Look.Skin);	// 手
		if (i == 0) { ElbowL = Elbow; } else { ElbowR = Elbow; }
	}

	// ---- 武器（右手に持つ片手剣）。剣は手の位置の関節にぶら下げ、刃は前（+X）へ伸ばす
	if (Look.WeaponLength > 0.f)
	{
		Weapon = MakeJoint(ElbowR, TEXT("J_Weapon"), FVector(0.f, 0.f, -29.f));
		// 柄：回転体は Z 方向に作られるので、Pitch -90 で前（+X）へ寝かせる
		MakeShape(Weapon, AGMesh::Lathe({ FVector2D(0.f, -9.f), FVector2D(2.1f, -9.f), FVector2D(2.1f, 9.f), FVector2D(0.f, 9.f) }, 10),
			FVector::ZeroVector, FLinearColor(0.35f, 0.22f, 0.15f), FRotator(-90.f, 0.f, 0.f));
		MakeShape(Weapon, AGMesh::Ellipsoid(FVector(2.8f), 10, 6), FVector(-10.5f, 0.f, 0.f), Gold);			// 柄頭
		MakeShape(Weapon, AGMesh::RoundedBox(FVector(2.2f, 2.6f, 9.5f), 0.4f), FVector(10.5f, 0.f, 0.f), Gold);	// 鍔（刃の幅と同じ向きに張り出す）
		MakeShape(Weapon, AGMesh::Blade(Look.WeaponLength, 6.5f, 2.4f), FVector(12.f, 0.f, 0.f), Look.Metal);	// 刃
		CreateTrail();
	}

	// ---- 脚：股関節 → 膝 → 足。足裏が原点（地面）にちょうど付く長さにしてある（4 + 44 + 42.8 + 4.2 = 95）
	HipL = MakeJoint(Hips, TEXT("J_HipL"), FVector(0.f, -10.f, -4.f));
	HipR = MakeJoint(Hips, TEXT("J_HipR"), FVector(0.f, 10.f, -4.f));
	USceneComponent* HipJoints[2] = { HipL, HipR };
	for (int32 i = 0; i < 2; ++i)
	{
		USceneComponent* Hip = HipJoints[i];
		MakeShape(Hip, AGMesh::Limb(8.2f, 44.f, 6.6f), FVector::ZeroVector, Look.Pants);			// 太もも
		USceneComponent* Knee = MakeJoint(Hip, i == 0 ? TEXT("J_KneeL") : TEXT("J_KneeR"), FVector(0.f, 0.f, -44.f));
		MakeShape(Knee, AGMesh::Limb(6.6f, 42.f, 5.8f), FVector::ZeroVector, Look.Boots);			// すね（ブーツ）
		MakeShape(Knee, AGMesh::Lathe({ FVector2D(0.f, -1.5f), FVector2D(7.4f, -1.5f), FVector2D(7.4f, 1.5f), FVector2D(0.f, 1.5f) }), FVector(0.f, 0.f, -6.f), Look.Boots * 0.75f);	// ブーツの折り返し
		MakeShape(Knee, AGMesh::RoundedBox(FVector(11.5f, 5.6f, 4.2f), 0.4f), FVector(5.5f, 0.f, -42.8f), Look.Boots);	// 足
		if (i == 0) { KneeL = Knee; } else { KneeR = Knee; }
	}
}

void UAGPartRig::BuildSlime()
{
	const FLinearColor Dark(0.05f, 0.05f, 0.08f);
	Body = MakeJoint(this, TEXT("J_Body"), FVector::ZeroVector);
	Body->SetRelativeScale3D(FVector(Look.Scale));
	MakeShape(Body, AGMesh::Ellipsoid(FVector(35.f, 35.f, 27.f), 28, 18), FVector(0.f, 0.f, 27.f), Look.Coat);
	MakeShape(Body, AGMesh::Ellipsoid(FVector(9.f, 12.f, 5.f), 14, 8), FVector(12.f, -12.f, 48.f), FMath::Lerp(Look.Coat, FLinearColor::White, 0.65f), FRotator::ZeroRotator, false);	// つや

	FAGMeshData Sclera, Iris, Highlight;
	for (int32 Side = -1; Side <= 1; Side += 2)
	{
		const FTransform EyeT(FRotator(0.f, 16.f * Side, 0.f), FVector(31.5f, 10.f * Side, 32.f));
		Sclera.Append(AGMesh::Ellipsoid(FVector(2.4f, 5.f, 7.f), 12, 8), EyeT);
		Iris.Append(AGMesh::Ellipsoid(FVector(1.8f, 3.4f, 5.f), 12, 8), FTransform(FVector(1.5f, -0.4f * Side, -0.5f)) * EyeT);
		Highlight.Append(AGMesh::Ellipsoid(FVector(0.8f, 1.f, 1.f), 8, 6), FTransform(FVector(2.9f, -1.4f * Side, 1.6f)) * EyeT);
	}
	MakeShape(Body, MoveTemp(Sclera), FVector::ZeroVector, FLinearColor(0.95f, 0.95f, 0.97f));
	MakeShape(Body, MoveTemp(Iris), FVector::ZeroVector, Dark, FRotator::ZeroRotator, false);
	MakeShape(Body, MoveTemp(Highlight), FVector::ZeroVector, FLinearColor::White, FRotator::ZeroRotator, false);
	MakeShape(Body, AGMesh::Ellipsoid(FVector(0.8f, 3.f, 0.8f), 10, 6), FVector(34.f, 0.f, 22.f), Dark, FRotator::ZeroRotator, false);	// 口

	// 頭の葉と茎
	MakeShape(Body, AGMesh::Limb(1.2f, 5.f, 1.f, 8), FVector(0.f, 0.f, 58.f), Look.Hair * 0.7f);
	MakeShape(Body, AGMesh::Ellipsoid(FVector(2.f, 9.f, 1.4f), 12, 6), FVector(0.f, 4.f, 56.f), Look.Hair, FRotator(0.f, 0.f, -25.f));
}

void UAGPartRig::CreateTrail()
{
	// 【学習メモ】軌跡はワールド座標で作るので、親（キャラクター）の移動・回転を受け継がないよう Absolute にする
	Trail = NewObject<UProceduralMeshComponent>(GetOwner(), FName(TEXT("SlashTrail")));
	Trail->SetupAttachment(this);
	Trail->SetUsingAbsoluteLocation(true);
	Trail->SetUsingAbsoluteRotation(true);
	Trail->SetUsingAbsoluteScale(true);
	Trail->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Trail->SetGenerateOverlapEvents(false);
	Trail->SetCanEverAffectNavigation(false);
	Trail->SetCastShadow(false);
	// 光る軌跡のマテリアルがあればそれを使う（無ければ M2 と同じ不透明な帯）
	bGlowTrail = GlowTrailMaterial != nullptr;
	UMaterialInterface* Parent = bGlowTrail ? GlowTrailMaterial.Get() : BaseMaterial.Get();
	if (Parent)
	{
		// フラッシュで色が変わらないよう、Materials には入れずに別に持つ
		TrailMaterial = UMaterialInstanceDynamic::Create(Parent, this);
		TrailMaterial->SetVectorParameterValue(TEXT("Color"), Look.Trail);
		Trail->SetMaterial(0, TrailMaterial);
	}
	Trail->RegisterComponent();
}

void UAGPartRig::UpdateTrail(float DeltaTime)
{
	if (!Trail || !Weapon)
	{
		return;
	}
	const AAGCombatant* Owner = Cast<AAGCombatant>(GetOwner());

	// 古い点から消していく
	for (FAGTrailPoint& Point : TrailPoints)
	{
		Point.Age += DeltaTime;
	}
	TrailPoints.RemoveAll([](const FAGTrailPoint& Point) { return Point.Age >= RigTrailLife; });

	// 斬っている間だけ、刃の中ほどと切っ先の位置を毎フレーム記録する（振りのアニメーションの「斬る」区間と同じ）
	bool bSwinging = false;
	if (Owner)
	{
		const EAGAction Action = Owner->GetAction();
		const float Alpha = Owner->GetActionAlpha();
		bSwinging = (Action == EAGAction::Attack && Alpha > 0.33f && Alpha < 0.62f) || Action == EAGAction::Strike;
	}
	if (bSwinging)
	{
		const FTransform& WeaponTransform = Weapon->GetComponentTransform();
		FAGTrailPoint Point;
		Point.Base = WeaponTransform.TransformPosition(FVector(12.f + Look.WeaponLength * 0.3f, 0.f, 0.f));
		Point.Tip = WeaponTransform.TransformPosition(FVector(12.f + Look.WeaponLength, 0.f, 0.f));
		TrailPoints.Add(Point);
	}

	if (TrailPoints.Num() < 2)
	{
		if (Trail->GetNumSections() > 0)	// 消すのは 1 回だけ（毎フレーム消すと描画データの作り直しが無駄に走る）
		{
			Trail->ClearAllMeshSections();
		}
		return;
	}

	// 記録した点の間を Catmull-Rom 曲線で 4 分割して、角ばらない弧にする
	constexpr int32 Subdivisions = 4;
	const int32 Count = TrailPoints.Num();
	TArray<FAGTrailPoint> Samples;
	for (int32 i = 0; i < Count - 1; ++i)
	{
		const FAGTrailPoint& P0 = TrailPoints[FMath::Max(i - 1, 0)];
		const FAGTrailPoint& P1 = TrailPoints[i];
		const FAGTrailPoint& P2 = TrailPoints[i + 1];
		const FAGTrailPoint& P3 = TrailPoints[FMath::Min(i + 2, Count - 1)];
		for (int32 S = 0; S < Subdivisions; ++S)
		{
			const float T = static_cast<float>(S) / Subdivisions;
			FAGTrailPoint Sample;
			Sample.Base = RigCatmullRom(P0.Base, P1.Base, P2.Base, P3.Base, T);
			Sample.Tip = RigCatmullRom(P0.Tip, P1.Tip, P2.Tip, P3.Tip, T);
			Sample.Age = FMath::Lerp(P1.Age, P2.Age, T);
			Samples.Add(Sample);
		}
	}
	Samples.Add(TrailPoints.Last());

	// 帯を作る：古い点ほど切っ先側へ細くなって消えていく（光る軌跡では頂点カラーの A で薄くもする）
	FAGMeshData Mesh;
	TArray<FLinearColor> Colors;
	for (int32 i = 0; i < Samples.Num(); ++i)
	{
		const FAGTrailPoint& Sample = Samples[i];
		const float Life = 1.f - Sample.Age / RigTrailLife;	// 1（新しい）→ 0（消える）
		Mesh.Vertices.Add(FMath::Lerp(Sample.Tip, Sample.Base, Life));
		Mesh.Vertices.Add(Sample.Tip);
		Colors.Add(FLinearColor(1.f, 1.f, 1.f, Life));
		Colors.Add(FLinearColor(1.f, 1.f, 1.f, Life));
		Mesh.UVs.Add(FVector2D(static_cast<float>(i) / (Samples.Num() - 1), 0.f));
		Mesh.UVs.Add(FVector2D(static_cast<float>(i) / (Samples.Num() - 1), 1.f));
		if (i > 0)
		{
			const int32 A = (i - 1) * 2, B = A + 1, C = i * 2, D = C + 1;
			Mesh.Triangles.Append({ A, C, B, B, C, D });
		}
	}
	if (!bGlowTrail)
	{
		AGMesh::MakeDoubleSided(Mesh);	// 厚みのない帯なので裏からも見えるようにする（光る軌跡のマテリアルは自分で両面を描くので不要）
	}
	Mesh.Normals.Init(FVector::UpVector, Mesh.Vertices.Num());
	Trail->CreateMeshSection_LinearColor(0, Mesh.Vertices, Mesh.Triangles, Mesh.Normals, Mesh.UVs, Colors, TArray<FProcMeshTangent>(), false);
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
		UpdateTrail(DeltaTime);	// 関節を動かした後に、新しい剣の位置で軌跡を更新する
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
