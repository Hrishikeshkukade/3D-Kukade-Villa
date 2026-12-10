#!/usr/bin/env python3
"""One command to make the Kukade Residency film (3 minutes, 30 fps).

    python3 render_film.py --blender "C:/Program Files/Blender Foundation/Blender 4.2/blender.exe"
    python3 render_film.py --blender /Applications/Blender.app/Contents/MacOS/Blender --quality final
    Windows without Python: double-click MAKE_VIDEO_WINDOWS.bat (it uses the Python inside Blender).

What it does, in order (finished frames are skipped, so you can stop and run it again to resume):
  1. builds the Blender project from export/kukade.glb          (a minute)
  2. renders the horizontal frames (1280x720 with fast720, 1920x1080 with final_fast / final)
  3. renders the vertical frames for phone statuses and stories (720x1280 or 1080x1920)
  4. joins both into MP4 files with ffmpeg

Results (fast720):  renders/Kukade_Residency_720p.mp4  and  renders/Kukade_Residency_vertical_720x1280.mp4
Needs: Blender 4.2 or newer, ffmpeg on your PATH, Python 3 (or Blender's own Python).
Options: --quality fast720 (default: Eevee, 720p, works on Intel UHD / any laptop graphics)
                   final_fast (Cycles 1080p, 96 samples, needs a good NVIDIA/AMD/Apple GPU)
                   final      (Cycles 1080p, 256 samples, slowest, best)
         --only horizontal | vertical;  --no-gpu;  --dry-run (print the commands and stop);
         --samples N (override the preset: fast720 uses 16; 8 is about 40 percent faster but a little grainier)
         --estimate (render 3 test frames, print how long the whole film will take on this computer, then stop).
"""
import argparse
import os
import re
import shutil
import statistics
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
BL = os.path.join(ROOT, "blender")
BLEND = os.path.join(BL, "kukade_residency.blend")
GLB = os.path.join(ROOT, "export", "kukade.glb")


def run(cmd, dry):
    print("\n>>", " ".join(f'"{c}"' if " " in c else c for c in cmd), flush=True)
    if not dry:
        subprocess.run(cmd, check=True, cwd=ROOT)


VERTICAL = {"fast720": "fast720_vertical", "final_fast": "final_vertical", "final": "final_vertical"}
TOTAL_FRAMES = 5610   # 5,400 film frames + 14 cross-dissolves of 15 frames


def estimate(bl, quality, gpu):
    """Render 3 frames of a busy shot, ignore the first (it includes loading and shader compilation), extrapolate."""
    out = os.path.join(ROOT, "renders", "estimate")
    shutil.rmtree(out, ignore_errors=True)
    cmd = bl + [BLEND, "-P", os.path.join(BL, "05_render.py"), "--", "--shot", "S04", "--preset", quality,
                "--still", "60,240,420", "--out", out] + gpu
    print("\nRendering 3 test frames to measure this computer (the first one is slow, please wait)...", flush=True)
    t0 = time.time()
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    secs = [float(m) for m in re.findall(r"frame \d+/\d+ .*?\)\s+([\d.]+)s", p.stdout)]
    if p.returncode != 0 or not secs:
        print(p.stdout[-3000:], p.stderr[-3000:])
        sys.exit("The test render failed; see the messages above.")
    per = statistics.median(secs[1:] or secs)
    one = per * TOTAL_FRAMES / 3600
    print(f"\nTest frames: {', '.join(f'{x:.1f}s' for x in secs)} (whole test {time.time() - t0:.0f}s)")
    print(f"About {per:.1f} seconds per frame.")
    print(f"Horizontal film: about {one:.1f} hours.  Vertical film: about {one:.1f} hours.  Both: about {2 * one:.1f} hours.")
    print("Interior and evening shots can be slower than this test shot, so add about 25 percent to be safe.")
    print(f"Test pictures are in {out}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--blender", default=shutil.which("blender") or "blender", help="path to the Blender program")
    ap.add_argument("--quality", choices=["fast720", "final_fast", "final"], default="fast720")
    ap.add_argument("--only", choices=["horizontal", "vertical"], default=None)
    ap.add_argument("--no-gpu", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--samples", type=int, default=0, help="override the preset's samples per frame")
    ap.add_argument("--estimate", action="store_true", help="render 3 test frames and print the expected total time")
    a = ap.parse_args()

    if not a.dry_run:
        if not os.path.exists(GLB):
            sys.exit(f"{GLB} is missing. Put kukade.glb in the export folder (or run: node pipeline/export-glb.mjs).")
        if not shutil.which("ffmpeg"):
            sys.exit("ffmpeg was not found. Install it first (https://ffmpeg.org) and make sure it is on your PATH.")
        if not (os.path.exists(a.blender) or shutil.which(a.blender)):
            sys.exit(f"Blender not found at {a.blender}. Pass the right path with --blender.")

    samples = ["--samples", str(a.samples)] if a.samples else []
    gpu = samples + ([] if (a.no_gpu or a.quality.startswith("fast")) else ["--gpu"])   # Eevee always uses the graphics chip
    bl = [a.blender, "-b"]
    py = sys.executable or "python3"

    if not os.path.exists(BLEND) or a.dry_run:
        run(bl + ["-P", os.path.join(BL, "run_all.py")], a.dry_run)
    if a.estimate:
        return estimate(bl, a.quality, gpu)
    if a.only != "vertical":
        run(bl + [BLEND, "-P", os.path.join(BL, "05_render.py"), "--", "--shot", "all", "--preset", a.quality] + gpu, a.dry_run)
        run([py, os.path.join(BL, "assemble_video.py"), "--preset", a.quality], a.dry_run)
    if a.only != "horizontal":
        vp = VERTICAL[a.quality]
        run(bl + [BLEND, "-P", os.path.join(BL, "05_render.py"), "--", "--shot", "all", "--preset", vp, "--vertical"] + gpu, a.dry_run)
        run([py, os.path.join(BL, "assemble_video.py"), "--preset", vp], a.dry_run)
    print("\nDone. Look in the renders folder for the MP4 files.")


if __name__ == "__main__":
    main()
