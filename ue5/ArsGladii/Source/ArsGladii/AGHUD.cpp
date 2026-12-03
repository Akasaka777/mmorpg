#include "AGHUD.h"
#include "AGPlayerCharacter.h"
#include "AGEnemy.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/PlayerController.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"

AAGHUD* AAGHUD::Get(const UObject* WorldContextObject)
{
	APlayerController* PC = UGameplayStatics::GetPlayerController(WorldContextObject, 0);
	return PC ? Cast<AAGHUD>(PC->GetHUD()) : nullptr;
}

void AAGHUD::AddPopup(const FVector& WorldLocation, const FString& Text, const FLinearColor& Color, float Scale)
{
	FPopup Popup;
	Popup.Location = WorldLocation + FVector(FMath::FRandRange(-15.f, 15.f), FMath::FRandRange(-15.f, 15.f), 0.f);
	Popup.Text = Text;
	Popup.Color = Color;
	Popup.Scale = Scale;
	Popups.Add(Popup);
	if (Popups.Num() > 40)
	{
		Popups.RemoveAt(0);
	}
}

void AAGHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas)
	{
		return;
	}
	const float DeltaSeconds = GetWorld() ? GetWorld()->GetDeltaSeconds() : 0.016f;
	DrawEnemyBars();
	DrawPopups(DeltaSeconds);
	DrawPlayerPanel();
	DrawHelp();
}

void AAGHUD::DrawBar(float X, float Y, float W, float H, float Ratio, const FLinearColor& Fill)
{
	DrawRect(FLinearColor(0.05f, 0.03f, 0.07f, 0.9f), X - 2.f, Y - 2.f, W + 4.f, H + 4.f);	// 縁
	DrawRect(FLinearColor(0.18f, 0.08f, 0.12f, 0.9f), X, Y, W, H);						// 空の部分
	DrawRect(Fill, X, Y, W * FMath::Clamp(Ratio, 0.f, 1.f), H);
}

void AAGHUD::DrawPlayerPanel()
{
	const AAGPlayerCharacter* Player = Cast<AAGPlayerCharacter>(GetOwningPawn());
	if (!Player)
	{
		return;
	}
	// 1280x720 を基準にして、画面サイズに合わせて拡大縮小する
	const float U = Canvas->ClipY / 720.f;
	UFont* Font = GEngine->GetMediumFont();

	DrawRect(FLinearColor(0.07f, 0.09f, 0.18f, 0.8f), 16.f * U, 16.f * U, 330.f * U, 86.f * U);
	DrawText(FString::Printf(TEXT("Lv %d   %s"), Player->GetLevel(), *Player->GetDisplayName()), FLinearColor(1.f, 0.85f, 0.45f), 28.f * U, 22.f * U, Font, 1.1f * U);

	const float Ratio = Player->GetHP() / Player->GetMaxHP();
	const FLinearColor HPColor = Ratio < 0.3f ? FLinearColor(0.95f, 0.25f, 0.2f) : FLinearColor(0.3f, 0.85f, 0.4f);
	DrawBar(28.f * U, 52.f * U, 306.f * U, 16.f * U, Ratio, HPColor);
	DrawText(FString::Printf(TEXT("%d / %d"), FMath::RoundToInt(Player->GetHP()), FMath::RoundToInt(Player->GetMaxHP())), FLinearColor::White, 150.f * U, 51.f * U, Font, 0.8f * U);
	DrawBar(28.f * U, 78.f * U, 306.f * U, 6.f * U, static_cast<float>(Player->GetExp()) / FMath::Max(1, Player->GetExpToNext()), FLinearColor(0.95f, 0.75f, 0.3f));

	if (Player->GetAction() == EAGAction::Guard)
	{
		DrawText(Player->IsParryReady() ? TEXT("PARRY READY") : TEXT("GUARD"), FLinearColor(0.6f, 0.85f, 1.f), 28.f * U, 110.f * U, Font, 1.f * U);
	}
	if (Player->IsDead())
	{
		DrawRect(FLinearColor(0.4f, 0.f, 0.05f, 0.35f), 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
		const FString Text = TEXT("YOU FELL...  Respawning");
		float W = 0.f, H = 0.f;
		GetTextSize(Text, W, H, GEngine->GetLargeFont(), 1.4f * U);
		DrawText(Text, FLinearColor(1.f, 0.6f, 0.6f), (Canvas->ClipX - W) * 0.5f, Canvas->ClipY * 0.42f, GEngine->GetLargeFont(), 1.4f * U);
	}
}

void AAGHUD::DrawEnemyBars()
{
	const APawn* Pawn = GetOwningPawn();
	if (!Pawn)
	{
		return;
	}
	const float U = Canvas->ClipY / 720.f;
	UFont* Font = GEngine->GetSmallFont();
	for (TActorIterator<AAGEnemy> It(GetWorld()); It; ++It)
	{
		const AAGEnemy* Enemy = *It;
		if (Enemy->IsDead() || FVector::Dist(Enemy->GetActorLocation(), Pawn->GetActorLocation()) > 2500.f)
		{
			continue;
		}
		const float Top = Enemy->GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 35.f;
		const FVector Screen = Project(Enemy->GetActorLocation() + FVector(0.f, 0.f, Top));
		if (Screen.Z <= 0.f)
		{
			continue;	// カメラの後ろ
		}
		const float W = 76.f * U;
		DrawBar(Screen.X - W * 0.5f, Screen.Y, W, 6.f * U, Enemy->GetHP() / Enemy->GetMaxHP(), FLinearColor(0.95f, 0.3f, 0.3f));
		float TW = 0.f, TH = 0.f;
		GetTextSize(Enemy->GetDisplayName(), TW, TH, Font, U);
		DrawText(Enemy->GetDisplayName(), FLinearColor::White, Screen.X - TW * 0.5f, Screen.Y - TH - 2.f * U, Font, U);
		if (Enemy->IsTelegraphing())
		{
			DrawText(TEXT("!"), FLinearColor(1.f, 0.85f, 0.2f), Screen.X - 5.f * U, Screen.Y - TH - 34.f * U, GEngine->GetLargeFont(), 1.4f * U);
		}
	}
}

void AAGHUD::DrawPopups(float DeltaSeconds)
{
	const float U = Canvas->ClipY / 720.f;
	UFont* Font = GEngine->GetLargeFont();
	for (int32 i = Popups.Num() - 1; i >= 0; --i)
	{
		FPopup& Popup = Popups[i];
		Popup.Age += DeltaSeconds;
		if (Popup.Age > 1.f)
		{
			Popups.RemoveAt(i);
			continue;
		}
		const FVector Screen = Project(Popup.Location + FVector(0.f, 0.f, Popup.Age * 60.f));	// ふわっと上へ
		if (Screen.Z <= 0.f)
		{
			continue;
		}
		const float Scale = Popup.Scale * U * (1.f + FMath::Max(0.f, 0.15f - Popup.Age) * 3.f);	// 出た瞬間だけ少し大きく
		float W = 0.f, H = 0.f;
		GetTextSize(Popup.Text, W, H, Font, Scale);
		const float Alpha = 1.f - FMath::Max(0.f, Popup.Age - 0.6f) / 0.4f;
		FLinearColor Color = Popup.Color;
		Color.A = Alpha;
		DrawText(Popup.Text, FLinearColor(0.f, 0.f, 0.f, Alpha * 0.8f), Screen.X - W * 0.5f + 2.f, Screen.Y + 2.f, Font, Scale);	// 影
		DrawText(Popup.Text, Color, Screen.X - W * 0.5f, Screen.Y, Font, Scale);
	}
}

void AAGHUD::DrawHelp()
{
	const float U = Canvas->ClipY / 720.f;
	UFont* Font = GEngine->GetSmallFont();
	const TCHAR* Lines[] = {
		TEXT("WASD: Move    Mouse: Look (up/down too)    Space: Jump    Shift: Dodge"),
		TEXT("LMB: Attack (combo)    RMB hold: Guard    LMB while guarding: Parry"),
	};
	for (int32 i = 0; i < 2; ++i)
	{
		float W = 0.f, H = 0.f;
		GetTextSize(Lines[i], W, H, Font, U);
		DrawText(Lines[i], FLinearColor(0.85f, 0.88f, 1.f, 0.85f), Canvas->ClipX - W - 18.f * U, Canvas->ClipY - (46.f - i * 20.f) * U, Font, U);
	}
}
