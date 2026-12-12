"""Check the model's flat walls (layout.js FLAT_WALLS) against the architect's floor plans.

The drawings are private and never committed. Put KUKADE WD SET.pdf in drawings/ (gitignored),
then:  pip install pymupdf scipy numpy  &&  python3 tools/verify_walls.py
For each flat floor plan (sheets 3-5) it finds the best fit of the model on the drawing, then
reports every wall edge that is more than 25 mm (median) or 80 mm (worst point) off a drawn line.
Result on 2026-12-12: mean 4-5 mm, every interior wall within tolerance.
"""
import json, subprocess, sys, os
import numpy as np
import fitz
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = os.path.join(ROOT, 'drawings', 'KUKADE WD SET.pdf')
walls = json.loads(subprocess.check_output(['node', '-e', "import('./layout.js').then(m=>console.log(JSON.stringify(m.FLAT_WALLS)))"], cwd=ROOT))
Z = 4

def load(page):
    p = fitz.open(PDF)[page]; p.set_rotation(0)
    pix = p.get_pixmap(matrix=fitz.Matrix(Z, Z))
    c = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3).astype(int)
    return ndimage.distance_transform_edt(~(c.max(axis=2) < 110))  # distance to the nearest black line

def edge_points(w, n=12):
    x0, x1, z0, z1 = w[:4]; t = np.linspace(0.05, 0.95, n)
    return np.concatenate([np.c_[x0 + (x1 - x0) * t, np.full(n, z0)], np.c_[x0 + (x1 - x0) * t, np.full(n, z1)],
                           np.c_[np.full(n, x0), z0 + (z1 - z0) * t], np.c_[np.full(n, x1), z0 + (z1 - z0) * t]])

def dist_mm(dist, pts, s, tx, ty):
    u = ((tx - s * pts[:, 1]) * Z).astype(int); v = ((ty + s * pts[:, 0]) * Z).astype(int)
    u = np.clip(u, 0, dist.shape[1] - 1); v = np.clip(v, 0, dist.shape[0] - 1)
    return dist[v, u] / Z / s * 1000

def fit(dist, pts):
    best = (1e9,)
    for s in np.arange(41.5, 44.0, 0.1):
        for tx in np.arange(735, 775, 1.0):
            for ty in np.arange(145, 185, 1.0):
                sc = np.minimum(dist_mm(dist, pts, s, tx, ty), 300).mean()
                if sc < best[0]: best = (sc, s, tx, ty)
    _, s, tx, ty = best
    for s2 in np.arange(s - 0.1, s + 0.1, 0.01):
        for tx2 in np.arange(tx - 1, tx + 1, 0.1):
            for ty2 in np.arange(ty - 1, ty + 1, 0.1):
                sc = np.minimum(dist_mm(dist, pts, s2, tx2, ty2), 300).mean()
                if sc < best[0]: best = (sc, s2, tx2, ty2)
    return best

if __name__ == '__main__':
    if not os.path.exists(PDF): sys.exit(f'Put the drawing set at {PDF} first (never commit it).')
    inner = [w for w in walls if w[4] not in ('greyFrame', 'jali')]
    allpts = np.concatenate([edge_points(w) for w in inner])
    bad = 0
    for page, name in [(2, '1st'), (3, '2nd'), (4, '3rd')]:
        dist = load(page)
        sc, s, tx, ty = fit(dist, allpts)
        print(f'{name} floor plan: mean distance {sc:.1f} mm (scale {s:.2f} pt/m)')
        for w in walls:
            e = dist_mm(dist, edge_points(w, 9), s, tx, ty)
            if np.median(e) > 25 or e.max() > 80:
                bad += 1; print(f'   off: {w}  median {np.median(e):.0f} mm, worst {e.max():.0f} mm')
    print('done,', bad, 'wall(s) outside tolerance')
