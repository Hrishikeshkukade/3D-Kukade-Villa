"""Camera path sampling shared by 04_cameras.py (keyframes) and 06_qc.py (collision checks)."""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403
from shots import SHOTS, frames  # noqa: E402

PATHS_JSON = os.path.join(ROOT, "export", "kukade.paths.json")
_ROUTES = {}


def load_paths():
    if "data" not in _ROUTES:
        _ROUTES["data"] = json.load(open(PATHS_JSON)) if os.path.exists(PATHS_JSON) else None
    return _ROUTES["data"]


def _smooth_xz(pts, window=0.55, step=0.05):
    """Resample a (x, z) polyline to `step` metres and smooth corners with a moving average of +-window."""
    seg = [0.0]
    for a, b in zip(pts, pts[1:]):
        seg.append(seg[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    total = seg[-1]
    n = max(2, int(total / step))
    out, j = [], 0
    for i in range(n + 1):
        d = total * i / n
        while j < len(seg) - 2 and seg[j + 1] < d:
            j += 1
        span = (seg[j + 1] - seg[j]) or 1.0
        u = (d - seg[j]) / span
        out.append((pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u))
    k = int(window / step)
    sm = []
    for i in range(len(out)):
        a, b = max(0, i - k), min(len(out) - 1, i + k)
        # keep the first and last points exactly on the route
        if i == 0 or i == len(out) - 1:
            sm.append(out[i]); continue
        w = min(i - a, b - i)
        a, b = i - w, i + w
        xs = sum(p[0] for p in out[a:b + 1]) / (b - a + 1)
        zs = sum(p[1] for p in out[a:b + 1]) / (b - a + 1)
        sm.append((xs, zs))
    return sm, step


def route_points(shot):
    data = load_paths()
    if data is None:
        raise SystemExit("export/kukade.paths.json missing: run `npm run export:glb`")
    if shot.get("waypoints"):
        # hand-placed route (plan x, z in metres). Used where the router's marks would clip open door leaves.
        sm, step = _smooth_xz([tuple(p) for p in shot["waypoints"]], window=0.9)
        return sm, step, data["floorY"]
    pts = []
    for leg in shot["legs"]:
        for p in data["legs"][leg]:
            if not pts or math.hypot(p[0] - pts[-1][0], p[1] - pts[-1][1]) > 0.02:
                pts.append(tuple(p))
    if shot.get("start"):
        pts[0] = tuple(shot["start"])
    if shot.get("stop_at"):
        sx, sz = shot["stop_at"]
        k = min(range(len(pts)), key=lambda j: math.hypot(pts[j][0] - sx, pts[j][1] - sz))
        pts = pts[:k + 1] + [(sx, sz)] if k < len(pts) - 1 else pts
    # remove cusps: where the router doubles back (visiting a stop's mark and returning), a walking camera
    # would spin 180 degrees. Drop the vertex at the tip of any turn sharper than 110 degrees.
    changed = True
    while changed and len(pts) > 2:
        changed = False
        for j in range(1, len(pts) - 1):
            a = (pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])
            b = (pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1])
            la, lb = math.hypot(*a), math.hypot(*b)
            if la > 1e-6 and lb > 1e-6 and (a[0] * b[0] + a[1] * b[1]) / (la * lb) < math.cos(math.radians(110)):
                del pts[j]; changed = True; break
    sm, step = _smooth_xz(pts)
    return sm, step, data["floorY"]


def _spline(points, t):
    return catmull([Vector(p) for p in points], t)


def sample(shot, i, n):
    """Camera position and look-at target (Blender coordinates) for frame i of n (0-based)."""
    t = i / max(1, n - 1)
    e = ease(t)
    kind = shot["kind"]
    if kind == "path":
        return v3(tuple(_spline(shot["pos"], e))), v3(tuple(_spline(shot["tgt"], e)))
    if kind == "orbit":
        a = math.radians(shot["a0"] + (shot["a1"] - shot["a0"]) * e)
        cx, cz = shot["center"]
        h = shot["h0"] + (shot["h1"] - shot["h0"]) * e
        ty = shot["tgt_y"][0] + (shot["tgt_y"][1] - shot["tgt_y"][0]) * e
        return v3((cx + shot["radius"] * math.cos(a), h, cz + shot["radius"] * math.sin(a))), v3((cx, ty, cz))
    if kind == "route":
        pts, step, floor_y = route_points(shot)
        eye = shot.get("eye", 1.55)
        L = (len(pts) - 1) * step
        s = L * e
        k = min(len(pts) - 1, int(s / step))
        k1 = min(len(pts) - 1, k + 1)
        u = (s / step) - k
        px = pts[k][0] + (pts[k1][0] - pts[k][0]) * u
        pz = pts[k][1] + (pts[k1][1] - pts[k][1]) * u
        # point 2 m ahead along the route (never past the end)
        ka = min(len(pts) - 1, int((s + 3.2) / step))
        ax, az = pts[ka]  # look-ahead point
        look_y = floor_y + eye - 0.2
        tgt = Vector((ax, look_y, az))  # Three.js frame for now
        w = smooth(min(1.0, max(0.0, (t - 0.45) / 0.55)))
        end = Vector(shot["end_look"])
        tgt = tgt.lerp(end, w)
        return v3((px, floor_y + eye, pz)), v3(tuple(tgt))
    raise ValueError(kind)


def look_quat(pos, tgt):
    fwd = (tgt - pos)
    if fwd.length < 1e-6:
        fwd = Vector((0, 1, 0))
    return fwd.normalized().to_track_quat("-Z", "Y")


def sample_shot(shot):
    """All frames of a shot as [(pos, tgt)] with the viewing direction low-pass filtered.

    Walking routes turn at doorways; the raw look-ahead direction would swing faster than a steadicam operator
    could pan. The filter is a symmetric moving average of the unit view direction (window shrinks at both ends so
    the first and last frames are exact)."""
    n = frames(shot)
    raw = [sample(shot, i, n) for i in range(n)]
    half = 30 if shot["kind"] == "route" else 5
    dirs = [(t - p).normalized() for p, t in raw]
    dists = [(t - p).length for p, t in raw]
    out = []
    for i, (p, t) in enumerate(raw):
        w = min(half, i, n - 1 - i)
        acc = Vector((0.0, 0.0, 0.0))
        for j in range(i - w, i + w + 1):
            acc += dirs[j]
        d = acc.normalized() if acc.length > 1e-6 else dirs[i]
        out.append((p, p + d * dists[i]))
    return out
