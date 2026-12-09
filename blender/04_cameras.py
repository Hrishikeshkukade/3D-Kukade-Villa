"""Step 4: one animated camera per shot, keyed every frame from shots.py.

Each camera is named Cam_<id>; its timeline runs frames 1..N of that shot (05_render.py picks the range).
Motion is eased (gentle in/out, never a hard stop), the horizon stays level (world-up), and cameras keep
a fixed focal length per shot. Depth of field is switched on only for the close-up shots.

    blender -b blender/kukade_residency.blend -P blender/04_cameras.py -- --save
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403
from camera_paths import sample_shot, look_quat  # noqa: E402
from shots import SHOTS, frames  # noqa: E402

CAM_COLL = "Cameras"


def build_camera(shot):
    name = f"Cam_{shot['id']}"
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    cd = bpy.data.cameras.new(name)
    cd.lens = shot["lens"]
    cd.sensor_width = 36.0
    cd.sensor_fit = "HORIZONTAL"
    cd.clip_start, cd.clip_end = 0.08, 3000.0
    ob = bpy.data.objects.new(name, cd)
    ob.rotation_mode = "QUATERNION"
    coll = bpy.data.collections.get(CAM_COLL) or bpy.data.collections.new(CAM_COLL)
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    coll.objects.link(ob)
    ob["kukade_shot"] = shot["id"]
    ob["kukade_hour"] = shot["hour"]
    ob["kukade_lamps"] = bool(shot.get("lamps", False))
    ob["kukade_base_lens"] = shot["lens"]

    n = frames(shot)
    dof = shot.get("dof")
    if dof:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = dof[0]
    prev_q = None
    samples = sample_shot(shot)
    for i in range(n):
        f = i + 1
        pos, tgt = samples[i]
        q = look_quat(pos, tgt)
        if prev_q is not None and q.dot(prev_q) < 0:
            q.negate()
        prev_q = q
        ob.location = pos
        ob.rotation_quaternion = q
        ob.keyframe_insert("location", frame=f)
        ob.keyframe_insert("rotation_quaternion", frame=f)
        if dof:
            cd.dof.focus_distance = max(0.3, (tgt - pos).length)
            cd.dof.keyframe_insert("focus_distance", frame=f)
    # frames are dense (30 per second) so linear interpolation between keys is exact enough and cannot overshoot
    if ob.animation_data and ob.animation_data.action:
        for fc in ob.animation_data.action.fcurves if hasattr(ob.animation_data.action, "fcurves") else []:
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    return ob


def main(save=True):
    # dense per-frame keys: linear interpolation cannot overshoot (Blender 5's slotted actions hide fcurves)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    for s in SHOTS:
        build_camera(s)
    bpy.context.scene.render.fps = 30
    log(f"built {len(SHOTS)} cameras")
    if save:
        bpy.ops.wm.save_mainfile()


if __name__ == "__main__":
    a = parse_args({"no_save": False})
    main(not a.no_save)
