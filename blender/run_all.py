"""Build the whole Blender project from export/kukade.glb in one go, then optionally render.

    blender -b -P blender/run_all.py                                   # import + materials + lights + cameras + QC, save .blend
    blender -b -P blender/run_all.py -- --render-preview               # also render a 480p preview (every 10th frame)

Blender MCP users: open blender/kukade_residency.blend (or run this file from the Scripting tab).
"""
import importlib.util
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403


def load(name):
    spec = importlib.util.spec_from_file_location("k_" + name, os.path.join(BLEND_DIR, name + ".py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def main(render_preview=False, hour=10.0):
    load("01_import_scene").main()
    load("02_materials").main(save=False)
    light = load("03_lighting")
    light.build_lamps()
    light.main(hour=hour, save=False)
    load("04_cameras").main(save=False)
    bpy.ops.wm.save_mainfile()
    log("saved", bpy.data.filepath)
    _, bad = load("06_qc").main()
    if bad:
        log("QC reported problems: see renders/qc_report.json")
    if render_preview:
        load("05_render").main(shot="all", preset="preview", step=10)


if __name__ == "__main__":
    a = parse_args({"render_preview": False, "hour": 10.0})
    main(a.render_preview, a.hour)
