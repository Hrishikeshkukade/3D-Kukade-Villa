"""Shared helpers for the Kukade Residency Blender pipeline.

Every script in this folder runs three ways:
  * headless:   blender -b -P blender/05_render.py -- --shot S01 --preview
  * Blender MCP / Scripting tab:  exec(open("blender/04_cameras.py").read())
  * from run_all.py, which calls main() of each step in order

Coordinates: the Three.js scene is Y-up in metres (x = north→south, z = east→west, front road at −z).
The glTF importer converts to Blender's Z-up, so a Three.js point (x, y, z) is Blender (x, −z, y).
All shot data in shots.py is written in Three.js coordinates and converted here.
"""
import json
import math
import os
import sys

try:
    import bpy
    from mathutils import Vector, Quaternion, Matrix
except ImportError:  # imported outside Blender (docs, linting)
    bpy = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else os.getcwd()
BLEND_DIR = os.path.join(ROOT, "blender")
GLB_PATH = os.path.join(ROOT, "export", "kukade.glb")
LAMPS_PATH = os.path.join(ROOT, "export", "kukade.lamps.json")
BLEND_PATH = os.path.join(ROOT, "blender", "kukade_residency.blend")
RENDER_DIR = os.path.join(ROOT, "renders")
CONFIG_PATH = os.path.join(BLEND_DIR, "render_config.json")


def argv_after_dashes():
    """Arguments after `--` when run through `blender -P script.py -- ...`."""
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1:]
    return []


def parse_args(spec):
    """Tiny argparse: spec = {"name": default}; bool defaults are flags."""
    import argparse
    ap = argparse.ArgumentParser()
    for k, d in spec.items():
        if isinstance(d, bool):
            ap.add_argument("--" + k.replace("_", "-"), dest=k, action="store_true", default=d)
        else:
            ap.add_argument("--" + k.replace("_", "-"), dest=k, type=type(d) if d is not None else str, default=d)
    return ap.parse_args(argv_after_dashes())


def v3(p):
    """Three.js point (x, y, z) -> Blender Vector."""
    return Vector((p[0], -p[2], p[1]))


def load_config():
    with open(CONFIG_PATH) as f:
        return json.load(f)


def sun_direction(hour):
    """Unit vector pointing TOWARD the sun, Three.js frame, and elevation in radians.
    Mirrors sunPosition() in daylight.js: rises in the east (-z, the front road side), due south (+x) at 12:30
    (62 deg peak), sets in the west (+z) at 19:00."""
    day = (hour - 6.0) / 13.0
    day_c = min(max(day, 0.0), 1.0)
    el = math.sin(math.pi * day_c) * math.radians(62) if 0.0 < day < 1.0 else 0.0
    az = math.pi * day_c
    hx, hz = 0.5 * math.sin(az), -math.cos(az)
    hl = math.hypot(hx, hz) or 1.0
    hx, hz = hx / hl, hz / hl
    return (math.cos(el) * hx, math.sin(el), math.cos(el) * hz), el


def smooth(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


def ease(t, k=0.65):
    """Mostly ease-in-out, with a little linear so the move never fully stalls under a cross-dissolve."""
    return (1 - k) * t + k * smooth(t)


def catmull(points, t):
    """Centripetal Catmull-Rom through `points` (list of Vectors), t in 0..1 over the whole polyline."""
    n = len(points)
    if n == 1:
        return points[0].copy()
    if n == 2:
        return points[0].lerp(points[1], t)
    seg = min(int(t * (n - 1)), n - 2)
    u = t * (n - 1) - seg
    p0 = points[max(seg - 1, 0)]
    p1, p2 = points[seg], points[seg + 1]
    p3 = points[min(seg + 2, n - 1)]
    # uniform Catmull-Rom (the control polylines are authored with even spacing)
    u2, u3 = u * u, u * u * u
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_object_mode():
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")


def log(*a):
    print("[kukade]", *a, flush=True)
