using UnrealBuildTool;
using System.Collections.Generic;

public class ArsGladiiEditorTarget : TargetRules
{
	public ArsGladiiEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("ArsGladii");
	}
}
