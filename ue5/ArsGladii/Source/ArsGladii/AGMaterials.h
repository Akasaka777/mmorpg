// Milestone 3 のマテリアル（トゥーン・輪郭線・光る軌跡・光る火花）を読み込む。
// マテリアルはアセットなので C++ では作らず、エディタ起動時に Content/Python/ag_materials.py が
// /Game/ArsGladii/Materials に自動で作る。見つからないときは nullptr を返し、呼び出し側は M2 の見た目で動く。
// 【学習メモ】ConstructorHelpers はコンストラクタ専用で、見つからないとエラーになる。ここでは「無くてもよい」アセットを
// 実行中に LoadObject で探している（LOAD_NoWarn で、見つからなくても警告を出さない）。
#pragma once

#include "CoreMinimal.h"

class UMaterialInterface;

namespace AGMaterials
{
	/** キャラクターのトゥーン調の陰影（パラメータ：Color, ShadowTint, Threshold, Softness, RimStrength, RimPower, Brightness） */
	UMaterialInterface* Toon();

	/** 反転ハル法の輪郭線（パラメータ：Color, WidthPerDistance） */
	UMaterialInterface* Outline();

	/** 光る斬撃の軌跡・加算合成（パラメータ：Color, Intensity。頂点カラーの A で薄くなる） */
	UMaterialInterface* Trail();

	/** 光る火花（パラメータ：Color, Intensity） */
	UMaterialInterface* Glow();
}
