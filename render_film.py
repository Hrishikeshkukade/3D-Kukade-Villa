#!/usr/bin/env python3
"""One command to make the Kukade Residency film (3 minutes, 30 fps).

    python3 render_film.py --blender "C:/Program Files/Blender Foundation/Blender 4.2/blender.exe"
    python3 render_film.py --blender /Applications/Blender.app/Contents/MacOS/Blender --quality final

What it does, in order (finished frames are skipped, so you can stop and run it again to resume):
  1. builds the Blender project from export/kukade.glb          (a minute)
  2. renders the horizontal 1920x1080 frames
  3. renders the vertical 1080x1920 frames for phone stories
  4. joins both into MP4 files with ffmpeg

Results:  renders/Kukade_Residency_1080p.mp4  and  renders/Kukade_Residency_vertical_1080x1920.mp4
Needs: Blender 4.2 or newer, ffmpeg on your PATH, Python 3.
Options: --quality final_fast (default, 96 samples) or final (256 samples, slower);
         --only horizontal | vertical;  --no-gpu;  --dry-run (print the commands and stop).
"""
import argparse
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
BL = os.path.join(ROOT, "blender")
BLEND = os.path.join(BL, "kukade_residency.blend")
GLB = os.path.join(ROOT, "export", "kukade.glb")


def run(cmd, dry):
    print("\n>>", " ".join(f'"{c}"' if " " in c else c for c in cmd), flush=True)
    if not dry:
        subprocess.run(cmd, check=True, cwd=ROOT)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--blender", default=shutil.which("blender") or "blender", help="path to the Blender program")
    ap.add_argument("--quality", choices=["final_fast", "final"], default="final_fast")
    ap.add_argument("--only", choices=["horizontal", "vertical"], default=None)
    ap.add_argument("--no-gpu", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    if not a.dry_run:
        if not os.path.exists(GLB):
            sys.exit(f"{GLB} is missing. Put kukade.glb in the export folder (or run: node pipeline/export-glb.mjs).")
        if not shutil.which("ffmpeg"):
            sys.exit("ffmpeg was not found. Install it first (https://ffmpeg.org) and make sure it is on your PATH.")
        if not (os.path.exists(a.blender) or shutil.which(a.blender)):
            sys.exit(f"Blender not found at {a.blender}. Pass the right path with --blender.")

    gpu = [] if a.no_gpu else ["--gpu"]
    bl = [a.blender, "-b"]
    py = sys.executable or "python3"

    if not os.path.exists(BLEND) or a.dry_run:
        run(bl + ["-P", os.path.join(BL, "run_all.py")], a.dry_run)
    if a.only != "vertical":
        run(bl + [BLEND, "-P", os.path.join(BL, "05_render.py"), "--", "--shot", "all", "--preset", a.quality] + gpu, a.dry_run)
        run([py, os.path.join(BL, "assemble_video.py"), "--preset", a.quality], a.dry_run)
    if a.only != "horizontal":
        vp = "final_vertical"
        run(bl + [BLEND, "-P", os.path.join(BL, "05_render.py"), "--", "--shot", "all", "--preset", vp, "--vertical"] + gpu, a.dry_run)
        run([py, os.path.join(BL, "assemble_video.py"), "--preset", vp], a.dry_run)
    print("\nDone. Look in the renders folder for the MP4 files.")


if __name__ == "__main__":
    main()
