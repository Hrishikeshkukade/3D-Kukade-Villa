#!/usr/bin/env python3
"""Join the rendered PNG sequences into the finished MP4 with FFmpeg (no Blender needed).

  python3 blender/assemble_video.py --preset final                       # 16:9 film  -> renders/Kukade_Residency_1080p.mp4
  python3 blender/assemble_video.py --preset final_vertical              # 9:16 film  -> renders/Kukade_Residency_vertical_1080x1920.mp4
  python3 blender/assemble_video.py --preset final --teaser 30           # 30 s cut for WhatsApp status
  python3 blender/assemble_video.py --preset preview --step 10           # preview rendered with --step 10
  python3 blender/assemble_video.py --preset final --audio music.mp3     # add a soundtrack (not included in the repo)

Shots are joined with 0.5 s cross-dissolves (so 5,610 rendered frames make exactly 180 s). H.264 High, yuv420p,
BT.709, CRF 14 with faststart: plays everywhere, including phones, WhatsApp and Instagram.
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from shots import SHOTS, FPS, XFADE_FRAMES, frames  # noqa: E402

FONT_SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
FONT_SANS = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
# Windows and macOS fonts, so the titles work without fontconfig
SERIF_FALLBACKS = ["C:/Windows/Fonts/georgia.ttf", "C:/Windows/Fonts/times.ttf",
                   "/System/Library/Fonts/Supplemental/Georgia.ttf", "/Library/Fonts/Georgia.ttf"]
SANS_FALLBACKS = ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/segoeui.ttf",
                  "C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf", "/Library/Fonts/Arial.ttf"]


def find_font(preferred, fallbacks, family="serif"):
    for p in [preferred] + fallbacks:
        if os.path.exists(p):
            return ffpath(p)
    try:
        out = subprocess.run(["fc-match", "-f", "%{file}", family], capture_output=True, text=True).stdout.strip()
    except OSError:  # no fontconfig (Windows)
        out = ""
    return ffpath(out or preferred)


def ffpath(p):
    """A path that is safe inside an ffmpeg filter option: forward slashes, drive colon escaped (C\\:/Windows/...)."""
    return p.replace("\\", "/").replace(":", "\\:")


def esc(s):
    return s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preset", default="final")
    ap.add_argument("--frames-dir", default=None)
    ap.add_argument("--step", type=int, default=1, help="frame step the sequences were rendered with")
    ap.add_argument("--out", default=None)
    ap.add_argument("--audio", default=None)
    ap.add_argument("--teaser", type=float, default=0, help="seconds; builds a short highlight cut instead")
    ap.add_argument("--captions", action="store_true", help="burn the shot title into the lower third")
    ap.add_argument("--no-titles", action="store_true")
    ap.add_argument("--crf", type=int, default=14)
    a = ap.parse_args()

    vertical = "vertical" in a.preset
    fdir = a.frames_dir or os.path.join(ROOT, "renders", "frames", a.preset)
    if not os.path.isdir(fdir):
        sys.exit(f"{fdir} not found. Render first (blender/05_render.py).")
    ff = shutil.which("ffmpeg") or sys.exit("ffmpeg not found")

    clips = []
    for s in SHOTS:
        files = sorted(glob.glob(os.path.join(fdir, s["id"], "*.png")))
        need = len(range(1, frames(s) + 1, a.step))
        if len(files) < need:
            print(f"WARNING: {s['id']} has {len(files)} of {need} frames; it will be shorter")
        if not files:
            continue
        clips.append((s, files))
    if not clips:
        sys.exit("no frames found")

    first = clips[0][1][0]
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", first], capture_output=True, text=True).stdout.strip().split(",")
    W, H = int(probe[0]), int(probe[1])
    rate = FPS / a.step
    xf = XFADE_FRAMES / FPS

    cmd, filt, labels, durs = [ff, "-y", "-hide_banner"], [], [], []
    for i, (s, files) in enumerate(clips):
        d = len(files) / rate
        if a.teaser:  # take the middle slice of each shot
            per = a.teaser / len(clips)
            keep = min(d, per + xf)
            start = max(0.0, (d - keep) / 2)
            cmd += ["-framerate", str(rate), "-start_number", re.search(r"(\d+)\.png$", files[0]).group(1)] if a.step == 1 else ["-framerate", str(rate), "-pattern_type", "glob"]
            cmd += ["-ss", f"{start:.3f}", "-t", f"{keep:.3f}", "-i", (os.path.join(fdir, s["id"], "%04d.png") if a.step == 1 else os.path.join(fdir, s["id"], "*.png"))]
            d = keep
        else:
            if a.step == 1:
                cmd += ["-framerate", str(rate), "-start_number", re.search(r"(\d+)\.png$", files[0]).group(1), "-i", os.path.join(fdir, s["id"], "%04d.png")]
            else:
                cmd += ["-framerate", str(rate), "-pattern_type", "glob", "-i", os.path.join(fdir, s["id"], "*.png")]
        filt.append(f"[{i}:v]fps={FPS},format=yuv420p,setsar=1[v{i}]")
        labels.append(f"v{i}")
        durs.append(d)

    if len(clips) == 1:
        last = "v0"
    else:
        last, t_end = "v0", durs[0]
        for i in range(1, len(clips)):
            off = t_end - xf
            filt.append(f"[{last}][v{i}]xfade=transition=fade:duration={xf}:offset={off:.3f}[x{i}]")
            last, t_end = f"x{i}", off + durs[i]
    total = t_end if len(clips) > 1 else durs[0]

    if not a.no_titles:
        serif = find_font(FONT_SERIF, SERIF_FALLBACKS)
        sans = find_font(FONT_SANS, SANS_FALLBACKS, "sans")
        big, mid, small = (int(H * 0.075), int(H * 0.032), int(H * 0.022)) if not vertical else (int(W * 0.1), int(W * 0.042), int(W * 0.03))
        cy = H // 2 if not vertical else int(H * 0.40)
        t0, t1 = 0.8, 5.2
        alpha_in = f"if(lt(t,{t0}),0,if(lt(t,{t0 + 1.0}),(t-{t0})/1.0,if(lt(t,{t1 - 1.0}),1,if(lt(t,{t1}),({t1}-t)/1.0,0))))"
        e0 = max(0.0, total - 7.0)
        alpha_out = f"if(lt(t,{e0}),0,if(lt(t,{e0 + 1.0}),(t-{e0})/1.0,1))"
        title = [
            f"drawtext=fontfile='{serif}':text='KUKADE RESIDENCY':fontsize={big}:fontcolor=white:alpha='{alpha_in}':x=(w-text_w)/2:y={cy}-{big}:shadowcolor=black@0.45:shadowx=2:shadowy=2",
            f"drawtext=fontfile='{sans}':text='Proposed Residence  ·  Stilt + 3  ·  Ahilyanagar':fontsize={mid}:fontcolor=white@0.92:alpha='{alpha_in}':x=(w-text_w)/2:y={cy}+{int(big * 0.35)}:shadowcolor=black@0.45:shadowx=1:shadowy=1",
        ]
        endc = [
            f"drawtext=fontfile='{serif}':text='KUKADE RESIDENCY':fontsize={big}:fontcolor=white:alpha='{alpha_out}':x=(w-text_w)/2:y={int(H * 0.2) if not vertical else int(H * 0.12)}:shadowcolor=black@0.5:shadowx=2:shadowy=2",
            f"drawtext=fontfile='{sans}':text='Design  Ar. Tushar Bhambare \\& Associates':fontsize={small}:fontcolor=white@0.9:alpha='{alpha_out}':x=(w-text_w)/2:y={int(H * 0.2) + int(big * 1.25) if not vertical else int(H * 0.12) + int(big * 1.3)}:shadowcolor=black@0.5:shadowx=1:shadowy=1",
        ]
        chain = ",".join(title + endc)
        filt.append(f"[{last}]{chain}[vt]")
        last = "vt"
    if a.captions:
        t_acc = 0.0
        caps = []
        for (s, _), d in zip(clips, durs):
            caps.append(f"drawtext=fontfile='{find_font(FONT_SANS, SANS_FALLBACKS, "sans")}':text='{esc(s['title'])}':fontsize={int(H * 0.024)}:fontcolor=white@0.9:x={int(W * 0.04)}:y=h-{int(H * 0.08)}:enable='between(t,{t_acc + 0.8:.2f},{t_acc + min(d, 4.5):.2f})':shadowcolor=black@0.5:shadowx=1:shadowy=1")
            t_acc += d - xf
        filt.append(f"[{last}]{','.join(caps)}[vc]")
        last = "vc"

    out = a.out or os.path.join(ROOT, "renders", ("Kukade_Residency_teaser_%ds" % a.teaser if a.teaser else "Kukade_Residency") + (f"_vertical_{W}x{H}" if vertical else f"_{H}p") + ("" if a.preset.startswith(("final", "fast")) else "_" + a.preset) + ".mp4")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if a.audio:
        cmd += ["-i", a.audio]
    cmd += ["-filter_complex", ";".join(filt), "-map", f"[{last}]"]
    if a.audio:
        cmd += ["-map", f"{len(clips)}:a", "-c:a", "aac", "-b:a", "192k", "-af", f"afade=t=in:d=2,afade=t=out:st={max(0, total - 4):.1f}:d=4", "-shortest"]
    cmd += ["-c:v", "libx264", "-preset", "slow", "-crf", str(a.crf), "-profile:v", "high", "-pix_fmt", "yuv420p",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-r", str(FPS), out]
    print("expected duration: %.2f s" % total)
    subprocess.run(cmd, check=True)
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration", "-of", "json", out], capture_output=True, text=True).stdout
    print(out); print(r)


if __name__ == "__main__":
    main()
