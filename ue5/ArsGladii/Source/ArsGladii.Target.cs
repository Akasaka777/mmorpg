using UnrealBuildTool;
using System.Collections.Generic;

public class ArsGladiiTarget : TargetRules
{
	public ArsGladiiTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("ArsGladii");
	}
}
