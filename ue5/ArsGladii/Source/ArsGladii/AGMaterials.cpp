#include "AGMaterials.h"
#include "Materials/MaterialInterface.h"
#include "UObject/UObjectGlobals.h"

namespace
{
	UMaterialInterface* LoadAGMaterial(const TCHAR* Name)
	{
		// アセットのパスは「/Game/フォルダ/パッケージ名.オブジェクト名」（Content フォルダが /Game になる）
		const FString Path = FString::Printf(TEXT("/Game/ArsGladii/Materials/%s.%s"), Name, Name);
		return LoadObject<UMaterialInterface>(nullptr, *Path, nullptr, LOAD_NoWarn | LOAD_Quiet);
	}
}

UMaterialInterface* AGMaterials::Toon()
{
	return LoadAGMaterial(TEXT("M_AGToon"));
}

UMaterialInterface* AGMaterials::Outline()
{
	return LoadAGMaterial(TEXT("M_AGOutline"));
}

UMaterialInterface* AGMaterials::Trail()
{
	return LoadAGMaterial(TEXT("M_AGTrail"));
}

UMaterialInterface* AGMaterials::Glow()
{
	return LoadAGMaterial(TEXT("M_AGGlow"));
}
