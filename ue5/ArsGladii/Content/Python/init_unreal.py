# エディタの起動時に UE が自動で実行するファイル。
# 【学習メモ】プロジェクトの Content/Python は Python の検索パスに自動で入り、そこにある init_unreal.py は
# エディタ起動時に実行される（Python Editor Script Plugin が有効なとき）。
import ag_materials

ag_materials.ensure_when_ready()
