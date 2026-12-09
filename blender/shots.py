"""Shot list for the 3-minute Kukade Residency walkthrough (180 s at 30 fps = 5,400 frames).

All positions are Three.js metres (x = north->south, y = up, z = east->west; front road at -z, front facade at z = 0).
Building: x 0.15..12.8, z 0..15.7, parapet +15.15, headroom +17.25. Main road centre z ~ -8.7, north road x ~ -8.5.

Each shot is one continuous camera move. Shots are rendered as separate frame sequences and joined with 0.5 s
cross-dissolves, so the finished film is  sum(frames) - 14 * 15  =  5,400 frames exactly.

kind "path":  pos / tgt are control polylines (Catmull-Rom), eased in time.
kind "route": interior walk along the router's collision-checked legs (export/kukade.paths.json).
"""

FPS = 30
XFADE_FRAMES = 15

SHOTS = [
    dict(id="S01", title="Aerial establishing", dur=15, hour=7.8, lens=24, kind="path",
         pos=[(-62, 42, -58), (-42, 31, -40), (-27, 21, -27), (-21, 15, -21)],
         tgt=[(6, 8, 6), (6, 9, 5), (6.4, 10, 3)]),
    dict(id="S02", title="Front elevation reveal", dur=14, hour=8.3, lens=22, kind="path",
         pos=[(9.5, 1.7, -22), (10.0, 5.0, -21.5), (10.5, 10.0, -21)],
         tgt=[(6.4, 6, 0), (6.4, 9, 0), (6.4, 11, 0)]),
    dict(id="S03", title="Approach along the main road", dur=12, hour=8.8, lens=28, kind="path",
         pos=[(-34, 3.5, -9.5), (-20, 3.3, -9.0), (-8, 3.1, -8.5), (3, 2.9, -8.0)],
         tgt=[(-4, 6, -1), (2, 8, 0), (6.4, 9, 0), (6.4, 9, 0)]),
    dict(id="S04", title="Corner orbit", dur=16, hour=9.3, lens=26, kind="orbit",
         center=(6.4, 7.6), radius=24.0, a0=185, a1=335, h0=8.0, h1=12.5, tgt_y=(7.5, 9.0)),
    # camera stays at z = -4.4: between the street-lamp poles (z = -6.2) and the facade, so no pole crosses the frame
    dict(id="S05", title="Facade glide", dur=12, hour=9.8, lens=40, kind="path", dof=(2.8, "tgt"),
         pos=[(3.2, 5.2, -4.4), (6.0, 5.4, -4.4), (8.8, 5.6, -4.4), (11.5, 5.8, -4.4)],
         tgt=[(5.7, 6.0, 0.4), (8.5, 6.2, 0.4), (11.3, 6.3, 0.5), (14.0, 6.4, 0.5)]),
    dict(id="S06", title="Brick jali detail", dur=8, hour=10.2, lens=85, kind="path", dof=(2.0, "tgt"),
         pos=[(13.2, 8.2, -3.4), (12.4, 8.4, -3.2), (11.2, 8.5, -3.0)],
         tgt=[(11.5, 8.0, 0.7), (10.6, 8.2, 0.7), (9.6, 8.3, 0.7)]),
    dict(id="S07", title="North elevation", dur=11, hour=10.8, lens=32, kind="path",
         pos=[(-8.5, 5.0, 0.5), (-8.5, 5.6, 6.0), (-8.5, 6.2, 12.5)],
         tgt=[(0.15, 6.5, 3.5), (0.15, 7.0, 9.0), (0.15, 7.5, 15.0)]),
    dict(id="S08", title="Stilt parking and ramp", dur=13, hour=11.2, lens=26, kind="path",
         pos=[(-9.0, 1.75, 11.5), (-3.5, 1.8, 11.8), (0.4, 1.9, 12.0), (3.0, 2.2, 11.9)],
         tgt=[(6.0, 1.7, 11.5), (6.0, 1.7, 11.5), (8.2, 2.0, 8.6), (9.5, 2.0, 7.0)]),
    # Interior routes are hand-placed waypoints (plan x, z) that stay clear of the open door leaves and furniture;
    # 06_qc.py verifies the clearance. Eye height 1.55 m above the finished floor of flat 1 (+4.05).
    dict(id="S09", title="Entry and living room", dur=15, hour=11.5, lens=22, kind="route", lamps=True,
         waypoints=[(8.6, 6.7), (8.6, 6.1), (8.6, 5.0), (8.0, 4.6), (7.0, 4.7), (5.9, 4.6), (5.0, 4.3)],
         eye=1.55, end_look=(3.4, 5.0, 0.6)),
    dict(id="S10", title="Dining and kitchen", dur=12, hour=11.7, lens=22, kind="route", lamps=True,
         waypoints=[(5.4, 3.0), (5.9, 4.3), (7.3, 4.4), (8.3, 4.2), (9.5, 4.0)],
         eye=1.55, end_look=(10.8, 4.9, 1.8)),
    dict(id="S11", title="Master bedroom", dur=15, hour=11.9, lens=22, kind="route", lamps=True,
         waypoints=[(8.6, 6.7), (8.6, 6.1), (8.6, 4.95), (7.7, 4.95), (7.2, 5.5), (7.2, 6.2), (7.2, 8.6), (7.1, 9.9), (6.95, 10.5),
                    (6.95, 11.2), (7.2, 11.9), (8.1, 12.5), (8.5, 13.4)],
         eye=1.55, end_look=(8.6, 4.9, 15.55)),
    dict(id="S12", title="West and south elevations", dur=10, hour=15.5, lens=32, kind="path",
         pos=[(-1.0, 10.5, 30.0), (6.0, 11.0, 30.0), (14.0, 11.5, 29.0)],   # above the rear trees (crowns reach ~8.5 m)
         tgt=[(3.0, 8.0, 15.2), (8.0, 8.2, 15.2), (13.0, 8.4, 15.2)]),
    dict(id="S13", title="Terrace", dur=8, hour=16.4, lens=24, kind="path",
         pos=[(3.0, 15.65, 10.5), (5.0, 15.65, 10.0), (7.0, 15.7, 9.5)],
         tgt=[(8.5, 16.5, 2.0), (9.5, 16.8, 1.5), (10.5, 17.0, 1.0)]),
    dict(id="S14", title="Golden hour", dur=12, hour=18.0, lens=30, kind="path", lamps=True,
         pos=[(5.0, 1.7, -13.5), (7.5, 2.4, -17.0), (10.0, 3.2, -22.0)],
         tgt=[(6.4, 9.0, 0), (6.4, 9.2, 0), (6.4, 9.5, 0)]),
    dict(id="S15", title="Blue hour hero", dur=14, hour=18.7, lens=26, kind="path", lamps=True, hero=True,
         pos=[(-14, 9.5, -19), (-7, 10.5, -23), (3, 12.0, -27), (9, 14.0, -30)],
         tgt=[(6.4, 8.5, 2), (6.4, 9.0, 3), (6.4, 9.0, 4)]),
]


def frames(shot):
    return int(round(shot["dur"] * FPS))


def timeline():
    """[(shot, first_global_frame, n_frames)] with the 0.5 s overlaps removed from the running total."""
    out, start = [], 0
    for s in SHOTS:
        n = frames(s)
        out.append((s, start, n))
        start += n - XFADE_FRAMES
    return out


def total_frames():
    t = timeline()
    s, st, n = t[-1]
    return st + n


if __name__ == "__main__":
    for s, st, n in timeline():
        print(f"{s['id']} {s['title']:<32} frames {n:4d}  starts at {st / FPS:6.1f} s  hour {s['hour']}")
    print("total frames", total_frames(), "=", total_frames() / FPS, "s")
