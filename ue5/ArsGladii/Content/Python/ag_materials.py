"""Ars Gladii のマテリアルを自動で作るスクリプト（Milestone 3）。

マテリアルはアセット（.uasset）なので C++ のコードだけでは作れない。そこでエディタの Python から
ノードを並べてつなぎ、/Game/ArsGladii/Materials に保存する。C++ 側は AGMaterials.cpp で読み込む。

  M_AGToon     キャラクターのトゥーン調の陰影（光の当たる面と影の面の 2 段階 ＋ 縁の光）
  M_AGOutline  輪郭線（反転ハル法の外側の殻。カメラからの距離に合わせて太さを変える）
  M_AGTrail    光る斬撃の軌跡（加算合成）
  M_AGGlow     光る火花

エディタ起動時に init_unreal.py から ensure_when_ready() が呼ばれ、無いものや古いものだけを作り直す。
手動で作り直すときは、Output Log の入力欄を「Python」にして次を実行する：
  import ag_materials; ag_materials.ensure_materials(force=True)
"""
import unreal

VERSION = "1"                      # 中身を変えたら数字を上げる → 次の起動時に自動で作り直される
FOLDER = "/Game/ArsGladii/Materials"
VERSION_TAG = "ArsGladiiMaterialVersion"
MEL = unreal.MaterialEditingLibrary


def _log(message):
    unreal.log(f"[ArsGladii] {message}")


def _warn(message):
    unreal.log_warning(f"[ArsGladii] {message}")


def _assets():
    return unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)


class Graph:
    """1 つのマテリアルの中にノードを作って、つなぐための小さな道具"""

    def __init__(self, material):
        self.material = material

    def node(self, expression_class, **properties):
        expression = MEL.create_material_expression(self.material, expression_class, 0, 0)
        for key, value in properties.items():
            expression.set_editor_property(key, value)
        return expression

    def link(self, source, target, input_names, output_name=""):
        # 入力ピンの名前はノードによって違う（"" が「最初の入力」の意味になるものもある）ので、候補を順に試す
        names = input_names if isinstance(input_names, (list, tuple)) else [input_names]
        for name in names:
            if MEL.connect_material_expressions(source, output_name, target, name):
                return True
        _warn(f"could not connect {source.get_name()} -> {target.get_name()} {names}")
        return False

    def output(self, source, material_property):
        if not MEL.connect_material_property(source, "", material_property):
            _warn(f"could not connect {source.get_name()} -> {material_property}")

    def vector(self, name, rgb):
        return self.node(unreal.MaterialExpressionVectorParameter, parameter_name=name,
                         default_value=unreal.LinearColor(rgb[0], rgb[1], rgb[2], 1.0))

    def scalar(self, name, value):
        return self.node(unreal.MaterialExpressionScalarParameter, parameter_name=name, default_value=value)

    def multiply(self, a, b):
        result = self.node(unreal.MaterialExpressionMultiply)
        self.link(a, result, "A")
        self.link(b, result, "B")
        return result

    def custom(self, description, code, inputs):
        """HLSL を直接書くノード。inputs は {入力名: ノード} または {入力名: (ノード, 出力名)}"""
        result = self.node(unreal.MaterialExpressionCustom, code=code, description=description,
                           output_type=unreal.CustomMaterialOutputType.CMOT_FLOAT3)
        pins = []
        for name in inputs:
            pin = unreal.CustomInput()
            pin.set_editor_property("input_name", name)
            pins.append(pin)
        result.set_editor_property("inputs", pins)
        for name, source in inputs.items():
            expression, output_name = source if isinstance(source, tuple) else (source, "")
            self.link(expression, result, name, output_name)
        return result

    def exposure_compensated(self, color):
        """自動露出（明るい場所で画面全体を暗くする仕組み）の影響を打ち消して、Unlit の色を決めた明るさで見せる"""
        expression_class = getattr(unreal, "MaterialExpressionEyeAdaptationInverse", None)
        if expression_class is None:
            return color
        return self.multiply(color, self.node(expression_class))


# ---------------------------------------------------------------- 各マテリアルの中身

TOON_HLSL = """
float3 n = normalize(N);
// 太陽の向き（SkyAtmosphere の太陽）。取れなかったときは斜め上からの光にする
float3 l = dot(L, L) > 1e-4 ? normalize(L) : normalize(float3(0.4, 0.3, 0.85));
float ndl = dot(n, l);
// 2 段階の陰影：光の向きとの角度がしきい値をこえたら「明るい面」、それ以外は「影の面」。境目だけ少しぼかす
float lit = smoothstep(Threshold - Softness, Threshold + Softness, ndl);
float3 col = lerp(Color.rgb * ShadowTint.rgb, Color.rgb, lit);
// 縁の光（リムライト）：視線と面が平行に近い輪郭付近を明るくして、背景から浮き立たせる
float rim = pow(max(1e-4, saturate(1.0 - dot(n, normalize(V)))), RimPower) * RimStrength;
col += (Color.rgb * 0.6 + 0.4) * rim * (0.3 + 0.7 * lit);
return col * Brightness;
"""

TRAIL_HLSL = """
// 切っ先側（UV の V = 1）ほど明るく、根元側は透けるように。古い部分（頂点カラーの A が小さい）ほど薄く
float edge = pow(max(1e-4, saturate(UV.y)), 2.0);
return Color.rgb * Intensity * saturate(Alpha) * lerp(0.05, 1.0, edge);
"""


def build_toon(graph):
    graph.material.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    toon = graph.custom("Toon", TOON_HLSL, {
        "Color": graph.vector("Color", (1.0, 1.0, 1.0)),
        "ShadowTint": graph.vector("ShadowTint", (0.68, 0.58, 0.72)),   # 影の面の色（暖かみのある紫寄り）
        "N": graph.node(unreal.MaterialExpressionVertexNormalWS),
        "L": graph.node(unreal.MaterialExpressionSkyAtmosphereLightDirection, light_index=0),
        "V": graph.node(unreal.MaterialExpressionCameraVectorWS),
        "Threshold": graph.scalar("Threshold", 0.05),
        "Softness": graph.scalar("Softness", 0.04),
        "RimStrength": graph.scalar("RimStrength", 0.35),
        "RimPower": graph.scalar("RimPower", 4.0),
        "Brightness": graph.scalar("Brightness", 0.9),
    })
    graph.output(graph.exposure_compensated(toon), unreal.MaterialProperty.MP_EMISSIVE_COLOR)


def build_outline(graph):
    graph.material.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    color = graph.vector("Color", (0.03, 0.02, 0.04))
    graph.output(graph.exposure_compensated(color), unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    # 頂点を法線の方向へ押し出して殻を少し膨らませる（World Position Offset）。
    # 押し出す量はカメラからの距離に比例させ、画面上の線の太さがだいたい一定になるようにする
    distance = graph.node(unreal.MaterialExpressionDistance)
    graph.link(graph.node(unreal.MaterialExpressionWorldPosition), distance, "A")
    graph.link(graph.node(unreal.MaterialExpressionCameraPositionWS), distance, "B")
    width = graph.multiply(distance, graph.scalar("WidthPerDistance", 0.0014))
    clamped = graph.node(unreal.MaterialExpressionClamp, min_default=0.25, max_default=3.0)
    graph.link(width, clamped, ["", "Input"])
    offset = graph.multiply(graph.node(unreal.MaterialExpressionVertexNormalWS), clamped)
    graph.output(offset, unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)


def build_trail(graph):
    material = graph.material
    material.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    material.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ADDITIVE)   # 加算合成：後ろの色に光を足す
    material.set_editor_property("two_sided", True)                                # 厚みのない帯を裏からも見せる
    vertex_color = graph.node(unreal.MaterialExpressionVertexColor)
    glow = graph.custom("TrailGlow", TRAIL_HLSL, {
        "Color": graph.vector("Color", (0.72, 0.90, 1.0)),
        "Intensity": graph.scalar("Intensity", 1.5),
        "Alpha": (vertex_color, "A"),
        "UV": graph.node(unreal.MaterialExpressionTextureCoordinate),
    })
    graph.output(graph.exposure_compensated(glow), unreal.MaterialProperty.MP_EMISSIVE_COLOR)


def build_glow(graph):
    graph.material.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    glow = graph.multiply(graph.vector("Color", (1.0, 1.0, 1.0)), graph.scalar("Intensity", 4.0))
    graph.output(graph.exposure_compensated(glow), unreal.MaterialProperty.MP_EMISSIVE_COLOR)


MATERIALS = [
    ("M_AGToon", build_toon),
    ("M_AGOutline", build_outline),
    ("M_AGTrail", build_trail),
    ("M_AGGlow", build_glow),
]


# ---------------------------------------------------------------- 作成・保存

def _prepare(name, force):
    """作り直しが必要なら空のマテリアルを返す。最新ならば None"""
    assets = _assets()
    path = f"{FOLDER}/{name}"
    material = assets.load_asset(path) if assets.does_asset_exist(path) else None
    if material is not None:
        if not force and assets.get_metadata_tag(material, VERSION_TAG) == VERSION:
            return None
        MEL.delete_all_material_expressions(material)
        return material
    return unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, FOLDER, unreal.Material, unreal.MaterialFactoryNew())


def ensure_materials(force=False):
    assets = _assets()
    if not assets.does_directory_exist(FOLDER):
        assets.make_directory(FOLDER)
    made = []
    for name, build in MATERIALS:
        material = _prepare(name, force)
        if material is None:
            continue
        build(Graph(material))
        MEL.layout_material_expressions(material)
        for error in MEL.recompile_material(material) or []:
            _warn(f"{name}: {error}")
        assets.set_metadata_tag(material, VERSION_TAG, VERSION)
        assets.save_loaded_asset(material, False)
        made.append(name)
    if made:
        _log(f"created {', '.join(made)} in {FOLDER}")
    else:
        _log("materials are up to date")


def ensure_when_ready():
    """エディタ起動直後はアセットの一覧（Asset Registry）を読み込み中なので、終わってから作る"""
    state = {"handle": None}

    def tick(_delta_seconds):
        if unreal.AssetRegistryHelpers.get_asset_registry().is_loading_assets():
            return
        unreal.unregister_slate_post_tick_callback(state["handle"])
        try:
            ensure_materials()
        except Exception as error:  # 失敗してもエディタは止めない（ゲームは M2 の見た目で動く）
            unreal.log_error(f"[ArsGladii] failed to create materials: {error}")

    state["handle"] = unreal.register_slate_post_tick_callback(tick)
