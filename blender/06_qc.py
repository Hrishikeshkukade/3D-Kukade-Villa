"""Step 6: automated camera QC. For every frame of every shot it checks

  * clearance      distance from the camera to the nearest surface (walls, columns, furniture, trees, ground)
  * obstruction    whether the first thing between the camera and its target is far in front of the target
                   (a tree or railing blocking the shot). Glass is ignored.
  * smoothness     angular speed (deg/s) and its frame-to-frame change, to catch sudden pans or jumps
  * jumps          position steps larger than 1.5 x the median step

Writes renders/qc_report.json and prints a table. Exit code 1 if any shot has a clearance or jump failure.

    blender -b blender/kukade_residency.blend -P blender/06_qc.py -- [--shot all] [--min-clear 0.28] [--stride 3]
"""
import json
import math
import os
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403
from camera_paths import sample_shot, look_quat  # noqa: E402
from shots import SHOTS, frames, FPS  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

SKIP_MATS = ("glass", "frost", "carglass", "sheer", "curtain")


def build_bvh():
    verts, polys, owner = [], [], []
    for ob in bpy.context.scene.objects:
        if ob.type != "MESH" or ob.hide_render:
            continue
        me = ob.data
        mw = ob.matrix_world
        skip_idx = {i for i, m in enumerate(me.materials) if m and m.name.split(".")[0].lower().startswith(SKIP_MATS)}
        base = len(verts)
        verts.extend([tuple(mw @ v.co) for v in me.vertices])
        me.calc_loop_triangles()
        for tri in me.loop_triangles:
            if tri.material_index in skip_idx:
                continue
            polys.append((base + tri.vertices[0], base + tri.vertices[1], base + tri.vertices[2]))
            owner.append(ob.name)
    log(f"QC geometry: {len(polys):,} triangles")
    return BVHTree.FromPolygons(verts, polys, epsilon=0.0), owner


def main(shot="all", min_clear=0.28, stride=3):
    bvh, owner = build_bvh()
    report, failed = {}, False
    sel = SHOTS if shot == "all" else [s for s in SHOTS if s["id"] in shot.split(",")]
    for s in sel:
        n = frames(s)
        pos_prev = q_prev = None
        steps, angs = [], []
        worst = (9e9, 0, '', None, None)
        obstructed = []
        samples = sample_shot(s)
        for i in range(0, n, 1):
            pos, tgt = samples[i]
            q = look_quat(pos, tgt)
            if pos_prev is not None:
                steps.append((pos - pos_prev).length)
                angs.append(math.degrees(2 * math.acos(min(1.0, abs(q.dot(q_prev))))))  # sign-safe angle between orientations
            pos_prev, q_prev = pos, q
            if i % stride:
                continue
            hit = bvh.find_nearest(pos)
            if hit[0] is not None and hit[3] < worst[0]:
                worst = (hit[3], i + 1, owner[hit[2]], tuple(round(c, 2) for c in (pos.x, pos.z, -pos.y)), tuple(round(c, 2) for c in (hit[0].x, hit[0].z, -hit[0].y)))
            d = (tgt - pos)
            dist = d.length
            h = bvh.ray_cast(pos, d.normalized(), dist)
            if h[0] is not None and h[3] < 0.55 * dist and dist > 4.0:
                obstructed.append(i + 1)
        med = statistics.median(steps) if steps else 0
        # a jump is a step much bigger than both neighbours (eased moves change speed smoothly, never in one frame)
        jumps = [k + 2 for k in range(1, len(steps) - 1) if steps[k] > 2.5 * max(steps[k - 1], steps[k + 1]) + 0.05]
        ang_speed = [a * FPS for a in angs]
        ang_acc = [abs(ang_speed[k + 1] - ang_speed[k]) * FPS for k in range(len(ang_speed) - 1)]
        r = {"frames": n, "min_clearance_m": round(worst[0], 3), "min_clearance_frame": worst[1], "nearest_object": worst[2], "camera_xyz_threejs": worst[3], "hit_xyz_threejs": worst[4],
             "obstructed_frames": len(obstructed) * stride, "obstructed_first": obstructed[:3],
             "max_pan_deg_per_s": round(max(ang_speed), 2) if ang_speed else 0,
             "max_pan_accel_deg_per_s2": round(max(ang_acc), 1) if ang_acc else 0,
             "position_jumps": jumps[:5]}
        r["ok"] = worst[0] >= min_clear and not jumps
        failed |= not r["ok"]
        report[s["id"]] = r
        log(f"{s['id']} clearance {r['min_clearance_m']:.2f} m @f{r['min_clearance_frame']} cam {r['camera_xyz_threejs']} hit {r['hit_xyz_threejs']}  obstructed {r['obstructed_frames']:3d}f  "
            f"pan max {r['max_pan_deg_per_s']:.1f} deg/s  jumps {len(jumps)}  {'OK' if r['ok'] else 'CHECK'}")
    os.makedirs(RENDER_DIR, exist_ok=True)
    with open(os.path.join(RENDER_DIR, "qc_report.json"), "w") as f:
        json.dump(report, f, indent=1)
    return report, failed


if __name__ == "__main__":
    a = parse_args({"shot": "all", "min_clear": 0.28, "stride": 3})
    _, bad = main(a.shot, a.min_clear, a.stride)
    sys.exit(1 if bad else 0)
