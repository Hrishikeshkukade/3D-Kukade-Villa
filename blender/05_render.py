"""Step 5: render shots (still frames, a preview, or the full 5,400-frame film) with Cycles or Eevee.

Presets whose "engine" is "eevee" in render_config.json (fast720, fast720_vertical) use Blender's real-time
Eevee renderer. It runs on any graphics chip, including Intel UHD laptops, and is 20 to 100 times faster than Cycles
on a CPU. Everything else uses Cycles (best quality, needs an NVIDIA/AMD/Apple GPU to finish in a sensible time).

  # fast 720p film for laptops with integrated graphics (Eevee)
  blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset fast720
  blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset fast720_vertical --vertical

Examples (headless):
  # four quick stills of one shot to check framing and light
  blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot S02 --preset preview --still 1,120,240,420

  # low-resolution preview of every shot, every 10th frame (fast)
  blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset preview --step 10

  # final 1080p film (all shots, resumable: existing frames are skipped)
  blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset final

  # vertical 1080x1920 cut for phone status / stories
  blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset final_vertical --vertical

  # split across machines: this one renders every 2nd frame starting at offset 0 of 2
  ... -- --shot all --preset final --part 0/2

Frames go to renders/frames/<preset>/<shot>/<frame>.png. Join them with  python3 blender/assemble_video.py.
"""
import importlib.util
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403
from shots import SHOTS, frames  # noqa: E402


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(BLEND_DIR, name + ".py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def enable_gpu():
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
            prefs.refresh_devices() if hasattr(prefs, "refresh_devices") else prefs.get_devices()
            devs = [d for d in prefs.devices if d.type != "CPU"]
            if devs:
                for d in prefs.devices:
                    d.use = d.type != "CPU"
                bpy.context.scene.cycles.device = "GPU"
                log("GPU rendering with", kind, [d.name for d in devs])
                return True
        except Exception:
            continue
    log("no GPU found, rendering on CPU")
    return False


def _set(obj, name, value):
    """Set a property if this Blender version has it (Eevee settings were renamed between 4.2 and 5.x)."""
    try:
        if hasattr(obj, name):
            setattr(obj, name, value)
            return True
    except (TypeError, ValueError, AttributeError):
        pass
    return False


def eevee_engine_id():
    ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    for k in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):   # 4.2-4.4 call it EEVEE_NEXT, 5.x calls it EEVEE
        if k in ids:
            return k
    raise RuntimeError("this Blender has no Eevee renderer")


def configure_eevee(p):
    """Eevee (Next, Blender 4.2+) tuned for integrated graphics: soft sun shadows, screen-space reflections,
    horizon-scan AO / bounce light, no volumetrics. Quality comes from the same physical sky, materials and AgX grade
    as the Cycles presets, so the look stays close."""
    sc = bpy.context.scene
    sc.render.engine = eevee_engine_id()
    ee = sc.eevee
    ee.taa_render_samples = p["samples"]               # anti-aliasing + soft shadow samples per frame
    _set(ee, "use_shadows", True)
    _set(ee, "shadow_ray_count", 1)
    _set(ee, "shadow_step_count", 6)
    _set(ee, "shadow_resolution_scale", p.get("shadow_scale", 1.0))
    _set(ee, "shadow_pool_size", "512")
    _set(ee, "use_raytracing", True)                   # screen-space reflections on glass, tiles and cars
    _set(ee, "ray_tracing_method", "SCREEN")
    rto = getattr(ee, "ray_tracing_options", None)
    if rto is not None:
        _set(rto, "resolution_scale", "2")
        _set(rto, "use_denoise", True)
    _set(ee, "use_fast_gi", True)                      # ambient occlusion + one cheap light bounce
    _set(ee, "fast_gi_method", "GLOBAL_ILLUMINATION")
    _set(ee, "fast_gi_resolution", "2")
    _set(ee, "fast_gi_distance", 4.0)
    _set(ee, "fast_gi_step_count", 8)
    _set(ee, "fast_gi_ray_count", 2)
    _set(ee, "clamp_surface_indirect", 10.0)
    _set(ee, "use_volumetric_shadows", False)
    w = sc.world
    if w is not None:
        # Eevee turns the bright sun disc of the sky texture into a real shadow-casting sun light
        _set(w, "sun_threshold", 5.0)
        _set(w, "use_sun_shadow", True)
        _set(w, "sun_angle", math.radians(1.2))        # slightly wide sun: soft shadow edges
        _set(w, "use_sun_shadow_jitter", True)
        _set(w, "probe_resolution", "512")
    lc = bpy.data.collections.get("Lamps")
    for o in (lc.objects if lc else []):
        _set(o.data, "use_custom_distance", True)     # each lamp only reaches about one room, so no shadows needed
        _set(o.data, "cutoff_distance", 7.0)
        _set(o.data, "use_shadow", False)             # 170 shadowed point lights are far too slow on a laptop chip


def configure(preset_name, vertical, gpu, threads, samples=0):
    cfg = load_config()
    p = dict(cfg["presets"][preset_name])
    if samples:
        p["samples"] = samples                         # --samples overrides the preset (fewer = faster, grainier)
    sc = bpy.context.scene
    if p.get("engine") == "eevee":
        configure_eevee(p)
        return _output_settings(sc, p, cfg)
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    if gpu:
        enable_gpu()
    if threads:
        sc.render.threads_mode = "FIXED"
        sc.render.threads = threads
    cy.samples = p["samples"]
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = p["noise_threshold"]
    cy.adaptive_min_samples = 16
    cy.use_denoising = p["denoise"]
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
        cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    except Exception:
        pass
    cy.max_bounces = p["max_bounces"]
    cy.diffuse_bounces, cy.glossy_bounces = 4, 4
    cy.transmission_bounces, cy.transparent_max_bounces = 8, 24
    cy.volume_bounces = 1
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.sample_clamp_indirect = 8.0
    cy.sample_clamp_direct = 0.0
    cy.use_light_tree = True
    try:
        cy.volume_step_rate = 1.5
        cy.volume_preview_step_rate = 1.5
    except Exception:
        pass
    return _output_settings(sc, p, cfg)


def _output_settings(sc, p, cfg):
    w, h = p["resolution"]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.fps = cfg["fps"]
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 12
    sc.render.dither_intensity = 1.0     # dither the 8-bit output: no banding in the sky gradient
    sc.render.use_overwrite = False      # resumable: finished frames are skipped
    sc.render.use_placeholder = True     # lets several workers share one folder
    sc.render.film_transparent = False
    return p, cfg


def render_shot(shot, preset, vertical, frame_list, step, part, outdir, still):
    sc = bpy.context.scene
    cam = bpy.data.objects[f"Cam_{shot['id']}"]
    sc.camera = cam
    lighting = _load("03_lighting")
    info = lighting.set_time_of_day(shot["hour"], lamps_on=bool(shot.get("lamps", False)) or shot["hour"] >= 17.6)
    if preset.get("engine") == "eevee" and not preset.get("haze", False):
        hz = bpy.data.objects.get(lighting.HAZE)
        if hz:
            hz.hide_render = True                      # a 300 m volume box is too slow for integrated graphics
    log(shot["id"], "lighting", info)
    cam.data.lens = cam["kukade_base_lens"] * (0.72 if vertical else 1.0)   # wider lens keeps the tall building in a 9:16 frame
    cam.data.sensor_fit = "HORIZONTAL"
    n = frames(shot)
    if still:
        fl = [min(n, max(1, f)) for f in still]
    elif frame_list:
        fl = frame_list
    else:
        fl = list(range(1, n + 1, step))
    if part:
        k, total = part
        fl = [f for i, f in enumerate(fl) if i % total == k]
    folder = os.path.join(outdir, shot["id"])
    os.makedirs(folder, exist_ok=True)
    import time
    t0 = time.time()
    for idx, f in enumerate(fl):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(folder, f"{f:04d}.png")
        if os.path.exists(sc.render.filepath):
            continue
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        log(f"{shot['id']} frame {f}/{n}  ({idx + 1}/{len(fl)})  {time.time() - t1:.1f}s  elapsed {time.time() - t0:.0f}s")


def main(shot="all", preset="preview", vertical=False, still=None, frames_range=None, step=1, part=None, gpu=False, threads=0, out=None, samples=0):
    p, cfg = configure(preset, vertical, gpu, threads, samples)
    outdir = out or os.path.join(RENDER_DIR, "stills" if still else "frames", preset + ("_v" if vertical and "vertical" not in preset else ""))
    sel = SHOTS if shot == "all" else [s for s in SHOTS if s["id"] in shot.split(",")]
    fr = None
    if frames_range:
        a, b = frames_range.split("-")
        fr = list(range(int(a), int(b) + 1))
    still_list = [int(x) for x in still.split(",")] if still else None
    part_t = tuple(int(x) for x in part.split("/")) if part else None
    for s in sel:
        render_shot(s, p, vertical, fr, step, part_t, outdir, still_list)


if __name__ == "__main__":
    a = parse_args({"shot": "all", "preset": "preview", "vertical": False, "still": None, "frames_range": None,
                    "step": 1, "part": None, "gpu": False, "threads": 0, "out": None, "samples": 0})
    main(a.shot, a.preset, a.vertical, a.still, a.frames_range, a.step, a.part, a.gpu, a.threads, a.out, a.samples)
