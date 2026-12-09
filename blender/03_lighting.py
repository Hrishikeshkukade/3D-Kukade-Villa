"""Step 3: world, sun, atmosphere, interior lamps and colour management.

Everything that depends on the time of day lives in `set_time_of_day(hour, lamps)`, so 05_render.py can
re-light the same .blend for each shot (morning aerials, golden-hour hero, evening with lamps on).

    blender -b blender/kukade_residency.blend -P blender/03_lighting.py -- --hour 10 --save
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403

WORLD = "KukadeSky"
LAMP_COLL = "Lamps"


def _enum_ids(node, prop):
    return [e.identifier for e in node.bl_rna.properties[prop].enum_items]


def ensure_world():
    w = bpy.data.worlds.get(WORLD) or bpy.data.worlds.new(WORLD)
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    if nt.nodes.get("Sky"):
        return w
    nt.nodes.clear()
    sky = nt.nodes.new("ShaderNodeTexSky"); sky.name = "Sky"
    ids = _enum_ids(sky, "sky_type")
    sky.sky_type = "MULTIPLE_SCATTERING" if "MULTIPLE_SCATTERING" in ids else "NISHITA"
    sky.sun_disc = True
    sky.sun_size = math.radians(0.6)       # slightly soft sun: soft shadow edges
    sky.altitude = 440.0                   # Ahilyanagar is ~650 m; close enough, and keeps the haze plausible
    bg = nt.nodes.new("ShaderNodeBackground"); bg.name = "Bg"
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return w


HAZE = "Haze"


def ensure_haze():
    """A bounded box of thin scattering air around the site (300 x 300 x 60 m).

    A volume on the *world* is infinite: rays to the sky are attenuated forever and the sky renders dark, so the
    haze is a finite box. It scatters sunlight (soft aerial perspective, a hint of god-rays) and is cheap at this density."""
    ob = bpy.data.objects.get(HAZE)
    if ob is None:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(6.4, -7.6, 30.0))
        ob = bpy.context.active_object
        ob.name = HAZE
        ob.scale = (300.0, 300.0, 60.0)
        ob.display_type = "WIRE"
        ob.visible_shadow = False
        ob.visible_camera = True
        mat = bpy.data.materials.new("HazeVolume")
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        pv = nt.nodes.new("ShaderNodeVolumePrincipled"); pv.name = "Vol"
        pv.inputs["Color"].default_value = (0.92, 0.95, 1.0, 1.0)
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(pv.outputs["Volume"], out.inputs["Volume"])
        ob.data.materials.append(mat)
    return ob


def set_time_of_day(hour, lamps_on=None, exposure=None, haze=None):
    cfg = load_config()
    w = ensure_world()
    nt = w.node_tree
    sky, bg = nt.nodes["Sky"], nt.nodes["Bg"]
    (tx, ty, tz), el = sun_direction(hour)
    bx, by, bz = tx, -tz, ty
    sky.sun_rotation = math.atan2(bx, by)     # 0 = +Y, 90 deg = +X (checked by rendering the world)
    sky.sun_elevation = max(math.radians(0.8), el)
    atm = cfg["atmosphere"]
    # Blender 4.x calls it dust_density, 5.x aerosol_density
    dust_prop = "aerosol_density" if hasattr(sky, "aerosol_density") else "dust_density"
    sky.air_density, sky.ozone_density = atm["air"], atm["ozone"]
    # low sun: stronger haze and a touch more dust gives the warm evening look
    low = 1.0 - min(1.0, math.degrees(el) / 25.0)
    setattr(sky, dust_prop, atm["dust"] * (1.0 + 2.0 * low))
    bg.inputs["Strength"].default_value = 1.0
    hz = ensure_haze()
    d = (haze if haze is not None else atm["volume_density"]) * (1.0 + 1.5 * low)
    hz.data.materials[0].node_tree.nodes["Vol"].inputs["Density"].default_value = d
    hz.hide_render = d <= 0.0

    sc = bpy.context.scene
    sc.view_settings.view_transform = cfg["view_transform"]
    try:
        sc.view_settings.look = cfg["look"] if cfg["look"].startswith("AgX") else "AgX - " + cfg["look"]
    except TypeError:
        try:
            sc.view_settings.look = cfg["look"]
        except TypeError:
            pass
    # Exposure: sun is far brighter at noon than at golden hour; hold the picture steady.
    sc.view_settings.exposure = cfg["exposure"] + (exposure if exposure is not None else -0.3 * low)
    sc["kukade_hour"] = hour

    if lamps_on is None:
        lamps_on = hour >= 17.6 or hour < 6.8
    set_lamps(lamps_on)
    return {"sun_dir_blender": (bx, by, bz), "elevation_deg": math.degrees(el), "lamps": lamps_on}


def build_lamps():
    """Create one soft point/area light per fixture exported from Three.js (export/kukade.lamps.json)."""
    coll = bpy.data.collections.get(LAMP_COLL) or bpy.data.collections.new(LAMP_COLL)
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    if not os.path.exists(LAMPS_PATH):
        log("no lamps file; skipping interior lamps")
        return 0
    data = json.load(open(LAMPS_PATH))
    # The app places lamps for flat 1 and clones the group for flats 2 and 3, so lamps are already per level.
    n = 0
    for i, l in enumerate(data):
        ld = bpy.data.lights.new(f"lamp_{i}", "POINT")
        ld.shadow_soft_size = 0.12
        c = l.get("color", "#ffd9a8").lstrip("#")
        ld.color = tuple(int(c[k:k + 2], 16) / 255 for k in (0, 2, 4))
        base = {"lamp": 120, "pendant": 160, "ceiling": 60}.get(l.get("type", "ceiling"), 60)  # watts
        ld["kukade_base_energy"] = base
        ld.energy = base
        ob = bpy.data.objects.new(f"lamp_{i}", ld)
        ob.location = v3((l["x"], l["y"], l["z"]))
        coll.objects.link(ob)
        n += 1
    log(f"built {n} lamp lights")
    return n


def set_lamps(on):
    coll = bpy.data.collections.get(LAMP_COLL)
    if coll is None:
        build_lamps()
        coll = bpy.data.collections.get(LAMP_COLL)
    if coll:
        for o in coll.objects:
            o.data.energy = o.data.get("kukade_base_energy", 60) if on else 0.0
            o.hide_render = not on
    # emissive fixtures (downlight discs, street lamps, sign): glow only when on
    for m in bpy.data.materials:
        if m.get("kukade_lamp") and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED" and "Emission Strength" in n.inputs:
                    n.inputs["Emission Strength"].default_value = 8.0 if on else 0.0


def main(hour=10.0, save=True):
    log("lighting:", set_time_of_day(hour))
    if save:
        bpy.ops.wm.save_mainfile()


if __name__ == "__main__":
    a = parse_args({"hour": 10.0, "no_save": False})
    main(a.hour, not a.no_save)
