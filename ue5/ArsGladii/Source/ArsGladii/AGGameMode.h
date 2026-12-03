// ゲームの進行役。Milestone 1 では、マップのアセットを使わずに C++ でテスト用のフィールド
// （地面・光・空・壁・木・敵のキャンプ）を組み立て、敵の撃破と再出現を管理する。
// 【学習メモ】GameMode は「このゲームのルール」を決めるクラス。どのキャラクター（DefaultPawnClass）
// と HUD（HUDClass）を使うかもここで指定する。Config/DefaultEngine.ini の GlobalDefaultGameMode で有効になる。
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "AGTypes.h"
#include "AGGameMode.generated.h"

class AAGEnemy;
class AStaticMeshActor;
class UStaticMesh;
class UMaterialInterface;

UCLASS()
class ARSGLADII_API AAGGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AAGGameMode();

	virtual void StartPlay() override;

	/** 敵が倒れたときに AAGEnemy から呼ばれる（経験値・再出現） */
	void OnEnemyKilled(AAGEnemy* Enemy);

	/** 敵の種類（JS 版の data/enemies.js に相当） */
	static FAGEnemyDef MakeBandit();
	static FAGEnemyDef MakeSlime();
	static FAGEnemyDef MakeBrute();

private:
	void BuildTestField();
	void BuildSkyAndLight();
	AStaticMeshActor* SpawnBlock(UStaticMesh* Mesh, const FVector& Location, const FVector& SizeCm, const FLinearColor& Color, const FRotator& Rotation = FRotator::ZeroRotator);
	void SpawnTree(const FVector& Location, float Scale);
	void SpawnEnemy(FAGEnemyDef Def, FVector Location);

	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> SphereMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> CylinderMesh;
	UPROPERTY() TObjectPtr<UMaterialInterface> BaseMaterial;

	int32 Kills = 0;
};
