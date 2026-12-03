// 画面表示（HP バー・経験値・敵の HP バー・ダメージ数字・操作説明）。
// 【学習メモ】AHUD の DrawHUD() は毎フレーム呼ばれ、Canvas に直接描く。JS 版の overlay.js と同じく
// 「敵ごとのウィジェット」を作らず、1 か所でまとめて描くので敵が増えても軽い。
// Milestone 1 は英数字の表示のみ（日本語フォントの取り込みは UMG を使う後のマイルストーンで行う）。
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "AGHUD.generated.h"

UCLASS()
class ARSGLADII_API AAGHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

	/** ワールド座標の位置に、浮かび上がって消える文字（ダメージ・PARRY! など）を出す */
	void AddPopup(const FVector& WorldLocation, const FString& Text, const FLinearColor& Color, float Scale = 1.f);

	/** どこからでも HUD を取り出すためのヘルパー */
	static AAGHUD* Get(const UObject* WorldContextObject);

private:
	struct FPopup
	{
		FVector Location;
		FString Text;
		FLinearColor Color;
		float Scale = 1.f;
		float Age = 0.f;
	};
	TArray<FPopup> Popups;

	void DrawBar(float X, float Y, float W, float H, float Ratio, const FLinearColor& Fill);
	void DrawPlayerPanel();
	void DrawEnemyBars();
	void DrawPopups(float DeltaSeconds);
	void DrawHelp();
};
