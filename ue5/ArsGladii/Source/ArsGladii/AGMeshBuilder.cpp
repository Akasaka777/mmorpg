#include "AGMeshBuilder.h"

namespace
{
	/**
	 * (Rings+1)×(Segments+1) の格子状の面を作る。
	 * P(U, V) は各格子点の座標を返す関数（U: 周方向 0→1、V: 下から上 0→1）。
	 * 周方向の角度は MeshAngle(U) で求める。始まり（継ぎ目）を後ろ（-X）にして、正面に継ぎ目が来ないようにしている。
	 * 【学習メモ】球も円柱も回転体も「格子を曲げたもの」として同じコードで作れる。
	 */
	FAGMeshData MakeGrid(int32 Rings, int32 Segments, TFunctionRef<FVector(float, float)> P)
	{
		FAGMeshData Mesh;
		for (int32 R = 0; R <= Rings; ++R)
		{
			for (int32 S = 0; S <= Segments; ++S)
			{
				const float U = static_cast<float>(S) / Segments;
				const float V = static_cast<float>(R) / Rings;
				Mesh.Vertices.Add(P(U, V));
				Mesh.UVs.Add(FVector2D(U, V));
			}
		}
		const int32 W = Segments + 1;
		for (int32 R = 0; R < Rings; ++R)
		{
			for (int32 S = 0; S < Segments; ++S)
			{
				const int32 A = R * W + S, B = A + 1, C = A + W, D = C + 1;
				Mesh.Triangles.Append({ A, C, B, B, C, D });
			}
		}
		return Mesh;
	}

	/** 周方向の位置 U（0〜1）→ 角度（ラジアン）。U = 0 が真後ろ（-X） */
	float MeshAngle(float U)
	{
		return U * 2.f * UE_PI + UE_PI;
	}

	/** 符号を保ったまま累乗する（超楕円体用） */
	float MeshSignedPow(float X, float E)
	{
		return (X < 0.f ? -1.f : 1.f) * FMath::Pow(FMath::Abs(X), E);
	}

	/** 閉じたメッシュの符号付き体積の 6 倍。巻き方向が裏返ると符号が反転する */
	double MeshSignedVolume(const FAGMeshData& Mesh)
	{
		double Volume = 0.0;
		for (int32 i = 0; i + 2 < Mesh.Triangles.Num(); i += 3)
		{
			const FVector& A = Mesh.Vertices[Mesh.Triangles[i]];
			const FVector& B = Mesh.Vertices[Mesh.Triangles[i + 1]];
			const FVector& C = Mesh.Vertices[Mesh.Triangles[i + 2]];
			Volume += FVector::DotProduct(A, FVector::CrossProduct(B, C));
		}
		return Volume;
	}
}

void FAGMeshData::Append(const FAGMeshData& Other, const FTransform& Transform)
{
	const int32 Base = Vertices.Num();
	for (int32 i = 0; i < Other.Vertices.Num(); ++i)
	{
		Vertices.Add(Transform.TransformPosition(Other.Vertices[i]));
		Normals.Add(i < Other.Normals.Num() ? Transform.TransformVectorNoScale(Other.Normals[i]) : FVector::UpVector);
		UVs.Add(i < Other.UVs.Num() ? Other.UVs[i] : FVector2D(0.f, 0.f));
	}
	for (const int32 Index : Other.Triangles)
	{
		Triangles.Add(Base + Index);
	}
}

FAGMeshData AGMesh::Lathe(const TArray<FVector2D>& Profile, int32 Segments)
{
	const int32 Last = Profile.Num() - 1;
	FAGMeshData Mesh = MakeGrid(Last, Segments, [&Profile, Last](float U, float V)
	{
		const FVector2D& P = Profile[FMath::Clamp(FMath::RoundToInt(V * Last), 0, Last)];
		const float A = MeshAngle(U);
		return FVector(FMath::Cos(A) * P.X, FMath::Sin(A) * P.X, P.Y);
	});
	FixWinding(Mesh);
	return Mesh;
}

FAGMeshData AGMesh::Limb(float RadiusTop, float Length, float RadiusBottom, int32 Segments)
{
	// 断面の輪郭：下端の半球 → まっすぐなテーパー → 関節（原点）を中心にした上端の半球
	TArray<FVector2D> Profile;
	constexpr int32 Steps = 5;
	for (int32 i = 0; i <= Steps; ++i)
	{
		const float A = -UE_HALF_PI + (static_cast<float>(i) / Steps) * UE_HALF_PI;
		Profile.Add(FVector2D(FMath::Cos(A) * RadiusBottom, -Length + FMath::Sin(A) * RadiusBottom));
	}
	for (int32 i = 0; i <= Steps; ++i)
	{
		const float A = (static_cast<float>(i) / Steps) * UE_HALF_PI;
		Profile.Add(FVector2D(FMath::Cos(A) * RadiusTop, FMath::Sin(A) * RadiusTop));
	}
	return Lathe(Profile, Segments);
}

FAGMeshData AGMesh::Ellipsoid(const FVector& Radii, int32 Segments, int32 Rings)
{
	FAGMeshData Mesh = MakeGrid(Rings, Segments, [&Radii](float U, float V)
	{
		const float Phi = -UE_HALF_PI + V * UE_PI;
		const float Theta = MeshAngle(U);
		return FVector(FMath::Cos(Phi) * FMath::Cos(Theta) * Radii.X, FMath::Cos(Phi) * FMath::Sin(Theta) * Radii.Y, FMath::Sin(Phi) * Radii.Z);
	});
	FixWinding(Mesh);
	return Mesh;
}

FAGMeshData AGMesh::RoundedBox(const FVector& HalfSize, float Roundness, int32 Segments, int32 Rings)
{
	const float E = FMath::Clamp(Roundness, 0.05f, 1.f);
	FAGMeshData Mesh = MakeGrid(Rings, Segments, [&HalfSize, E](float U, float V)
	{
		const float Phi = -UE_HALF_PI + V * UE_PI;
		const float Theta = MeshAngle(U);
		const float CP = MeshSignedPow(FMath::Cos(Phi), E);
		const float SP = MeshSignedPow(FMath::Sin(Phi), E);
		return FVector(CP * MeshSignedPow(FMath::Cos(Theta), E) * HalfSize.X, CP * MeshSignedPow(FMath::Sin(Theta), E) * HalfSize.Y, SP * HalfSize.Z);
	});
	FixWinding(Mesh);
	return Mesh;
}

FAGMeshData AGMesh::Cone(float Radius, float Height, int32 Segments)
{
	TArray<FVector2D> Profile;
	Profile.Add(FVector2D(0.f, 0.f));
	Profile.Add(FVector2D(Radius, 0.f));
	Profile.Add(FVector2D(0.f, Height));
	return Lathe(Profile, Segments);
}

FAGMeshData AGMesh::Blade(float Length, float Width, float Thickness)
{
	// 断面はひし形（上下の刃と、左右の鎬）。根元は鍔の中に隠れる小さな点に閉じ、先端は細く尖らせる
	constexpr int32 Stations = 9;
	FAGMeshData Mesh = MakeGrid(Stations, 4, [Length, Width, Thickness](float U, float V)
	{
		const int32 Station = FMath::RoundToInt(V * Stations);
		if (Station == 0)
		{
			return FVector(0.f, 0.f, 0.f);
		}
		const float T = static_cast<float>(Station - 1) / (Stations - 1);
		const float X = 0.5f + (Length - 0.5f) * T;
		const float Taper = T < 0.78f ? 1.f : FMath::Max(0.f, 1.f - (T - 0.78f) / 0.22f);
		const float HalfWidth = Width * 0.5f * Taper;
		const float HalfThick = Thickness * 0.5f * Taper;
		switch (FMath::RoundToInt(U * 4.f) % 4)
		{
		case 0: return FVector(X, 0.f, HalfWidth);
		case 1: return FVector(X, HalfThick, 0.f);
		case 2: return FVector(X, 0.f, -HalfWidth);
		default: return FVector(X, -HalfThick, 0.f);
		}
	});
	FixWinding(Mesh);
	return Mesh;
}

void AGMesh::Taper(FAGMeshData& Mesh, float ZMin, float ZMax, float ScaleAtMin, float ScaleAtMax)
{
	for (FVector& P : Mesh.Vertices)
	{
		const float T = FMath::Clamp(static_cast<float>((P.Z - ZMin) / (ZMax - ZMin)), 0.f, 1.f);
		const float S = FMath::Lerp(ScaleAtMin, ScaleAtMax, T);
		P.X *= S;
		P.Y *= S;
	}
}

void AGMesh::FixWinding(FAGMeshData& Mesh)
{
	// UE の表面の並び順では、外向きの面に対して (B-A)×(C-A) が内側を向く（＝符号付き体積が負になる）
	const double Volume = MeshSignedVolume(Mesh);
	const bool bNeedFlip = bFlipWinding ? (Volume < 0.0) : (Volume > 0.0);
	if (!bNeedFlip)
	{
		return;
	}
	for (int32 i = 0; i + 2 < Mesh.Triangles.Num(); i += 3)
	{
		Swap(Mesh.Triangles[i + 1], Mesh.Triangles[i + 2]);
	}
}

void AGMesh::ComputeNormals(FAGMeshData& Mesh)
{
	// 位置を 0.5mm 単位に丸めたキーで、同じ場所の頂点の面法線を足し合わせる
	auto Key = [](const FVector& P)
	{
		return FIntVector(FMath::RoundToInt(P.X * 20.0), FMath::RoundToInt(P.Y * 20.0), FMath::RoundToInt(P.Z * 20.0));
	};
	TMap<FIntVector, FVector> Sum;
	const double Outward = bFlipWinding ? 1.0 : -1.0;
	for (int32 i = 0; i + 2 < Mesh.Triangles.Num(); i += 3)
	{
		const FVector& A = Mesh.Vertices[Mesh.Triangles[i]];
		const FVector& B = Mesh.Vertices[Mesh.Triangles[i + 1]];
		const FVector& C = Mesh.Vertices[Mesh.Triangles[i + 2]];
		const FVector FaceNormal = FVector::CrossProduct(B - A, C - A) * Outward;	// 長さ＝面積なので、大きい面ほど強く効く
		for (int32 k = 0; k < 3; ++k)
		{
			Sum.FindOrAdd(Key(Mesh.Vertices[Mesh.Triangles[i + k]])) += FaceNormal;
		}
	}
	Mesh.Normals.SetNum(Mesh.Vertices.Num());
	for (int32 i = 0; i < Mesh.Vertices.Num(); ++i)
	{
		const FVector* N = Sum.Find(Key(Mesh.Vertices[i]));
		Mesh.Normals[i] = N ? N->GetSafeNormal() : FVector::UpVector;
	}
}

void AGMesh::MakeDoubleSided(FAGMeshData& Mesh)
{
	const int32 Count = Mesh.Triangles.Num();
	for (int32 i = 0; i + 2 < Count; i += 3)
	{
		const int32 A = Mesh.Triangles[i], B = Mesh.Triangles[i + 1], C = Mesh.Triangles[i + 2];
		Mesh.Triangles.Append({ A, C, B });
	}
}
