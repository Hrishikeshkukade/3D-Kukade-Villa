"""Step 1: import export/kukade.glb into a fresh Blender scene and check it against the export manifest.

    blender -b -P blender/01_import_scene.py -- [--glb export/kukade.glb] [--save blender/kukade_residency.blend]
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403


def main(glb=None, save=None):
    glb = glb or GLB_PATH
    save = save or BLEND_PATH
    if not os.path.exists(glb):
        raise SystemExit(f"{glb} not found. Run `npm run export:glb` first.")
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=glb, merge_vertices=False, import_shading="NORMALS")

    # The exporter writes the live Three.js lights; Blender gets its own (03_lighting.py).
    for o in list(bpy.data.objects):
        if o.type in {"LIGHT", "CAMERA"}:
            bpy.data.objects.remove(o, do_unlink=True)

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    tris = 0
    for o in meshes:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    mats = {m.name for m in bpy.data.materials if m.users}
    log(f"imported {len(meshes)} mesh objects, {len(mats)} materials, {tris:,} triangles (instances not counted)")

    manifest_path = glb + ".manifest.json"
    if os.path.exists(manifest_path):
        man = json.load(open(manifest_path))
        log("manifest:", man)
        # InstancedMesh objects import as many objects; compare materials and bounding size instead of mesh counts.
        if abs(len(mats) - man["materials"]) > max(6, 0.1 * man["materials"]):
            log("WARNING: material count differs noticeably from the Three.js export")

    # bounding box check against layout.js: building x 0.15..12.8, z 0..15.7 (Blender y = -z), top 17.25
    xs, ys, zs = [], [], []
    for o in meshes:
        if o.name.lower().startswith(("site", "street")) or o.dimensions.x > 100:
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            xs.append(w.x); ys.append(w.y); zs.append(w.z)
    log(f"extent x {min(xs):.2f}..{max(xs):.2f}  y {min(ys):.2f}..{max(ys):.2f}  z {min(zs):.2f}..{max(zs):.2f}")

    # Tag object families so later steps and the QC script can select them
    for o in meshes:
        n = o.name.lower()
        o["kukade_group"] = ("level" if n.startswith("level") else "tree" if "tree" in n else "site" if "site" in n or "street" in n else "other")

    bpy.ops.wm.save_as_mainfile(filepath=save)
    log("saved", save)


if __name__ == "__main__":
    a = parse_args({"glb": GLB_PATH, "save": BLEND_PATH})
    main(a.glb, a.save)
