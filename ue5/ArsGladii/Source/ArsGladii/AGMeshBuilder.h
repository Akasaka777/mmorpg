// 形状ジェネレーター（JS 版の src/js/model/shapes.js に相当）。
// 回転体・両端の丸いカプセル・楕円体・角の丸い箱・剣の刃などを、頂点と三角形から C++ で組み立てる。
// できたデータは UProceduralMeshComponent に渡して表示する（AGPartRig::MakeShape）。
// 【学習メモ】3D モデルは「頂点の座標」と「3 つの頂点番号でできた三角形」の集まり。法線（面の向き）で
// 光の当たり方が決まる。UE では三角形の頂点の並び順（巻き方向）で表と裏が決まるので FixWinding でそろえる。
#pragma once

#include "CoreMinimal.h"

/** 1 つの部品のメッシュデータ */
struct FAGMeshData
{
	TArray<FVector> Vertices;
	TArray<int32> Triangles;	// 3 つずつで 1 枚の三角形
	TArray<FVector> Normals;
	TArray<FVector2D> UVs;

	/** 別の形状を、位置・回転・拡大を加えて足し込む（髪のトゲを何本も付けるときなど） */
	void Append(const FAGMeshData& Other, const FTransform& Transform);
};

namespace AGMesh
{
	/**
	 * 面の向きが逆に見える（形の内側が見えて外側が透ける）場合は true にする。
	 * UE は「外から見て時計回り」が表面という前提で作ってある。
	 */
	constexpr bool bFlipWinding = false;

	/** 回転体。Profile は（半径, 高さ）を下から上へ並べたもの。Z 軸のまわりに回す */
	FAGMeshData Lathe(const TArray<FVector2D>& Profile, int32 Segments = 14);

	/** 関節から下（-Z）へ伸びる、両端が丸いテーパー付きカプセル。どの角度に曲げても継ぎ目が開かない */
	FAGMeshData Limb(float RadiusTop, float Length, float RadiusBottom, int32 Segments = 12);

	/** 楕円体（Radii は各軸の半径） */
	FAGMeshData Ellipsoid(const FVector& Radii, int32 Segments = 16, int32 Rings = 10);

	/** 角の丸い箱（超楕円体）。Roundness 1 で楕円体、小さいほど箱に近づく */
	FAGMeshData RoundedBox(const FVector& HalfSize, float Roundness = 0.35f, int32 Segments = 16, int32 Rings = 10);

	/** 円錐（底面の半径 Radius、+Z 方向へ高さ Height） */
	FAGMeshData Cone(float Radius, float Height, int32 Segments = 8);

	/** 剣の刃。+X 方向へ長さ Length、幅は Z 方向、厚みは Y 方向。断面はひし形で先端へ細くなる */
	FAGMeshData Blade(float Length, float Width, float Thickness);

	/** Z の範囲に沿って横幅を変える（胴を逆三角形にするなど） */
	void Taper(FAGMeshData& Mesh, float ZMin, float ZMax, float ScaleAtMin, float ScaleAtMax);

	/** 閉じた形状の三角形の巻き方向を、UE の表面の向きにそろえる */
	void FixWinding(FAGMeshData& Mesh);

	/** 法線を作り直す。同じ位置にある頂点（継ぎ目）はまとめて平均するので、つなぎ目が目立たない */
	void ComputeNormals(FAGMeshData& Mesh);

	/** 裏からも見えるようにする（帯状の斬撃の軌跡など、厚みのない形状用） */
	void MakeDoubleSided(FAGMeshData& Mesh);
}
