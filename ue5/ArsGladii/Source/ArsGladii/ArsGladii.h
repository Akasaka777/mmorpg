// Ars Gladii — UE5 C++ 版のゲームモジュール。
// 【学習メモ】UE のゲームは「モジュール」単位でビルドされる。このモジュール名（ArsGladii）が
// ArsGladii.Build.cs / .uproject の "Modules" と一致している必要がある。
#pragma once

#include "CoreMinimal.h"

// ログ出力用のカテゴリ。UE_LOG(LogArsGladii, Log, TEXT("...")) のように使う。
DECLARE_LOG_CATEGORY_EXTERN(LogArsGladii, Log, All);
