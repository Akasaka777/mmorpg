#include "ArsGladii.h"
#include "Modules/ModuleManager.h"

// 【学習メモ】ゲーム本体のモジュールは IMPLEMENT_PRIMARY_GAME_MODULE で 1 つだけ宣言する。
IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, ArsGladii, "ArsGladii");

DEFINE_LOG_CATEGORY(LogArsGladii);
