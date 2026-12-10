"""Step 2: upgrade the imported glTF materials to production Cycles shaders.

The glTF importer already produced Principled BSDF materials with the textures, roughness and normal maps
from Three.js. This step adjusts them by name (names come from mats.js / house.js):

  glass            thin architectural glass: Fresnel mix of Transparent and Glossy (light passes, so interiors get daylight)
  mirror           polished metal, near-zero roughness
  grass / asph     procedural variation and bump on top of the 1 k canvas textures, so the ground does not tile
  leafCard         leaf cards get light transmission (back-lit leaves glow green)
  lamp*            marked as lamps; 03_lighting.py sets their emission by time of day
  car*, tyre       clear-coat paint
  facade paints    fWhite / fTan / fGrey / fFrame: slightly rough render with bump

    blender -b blender/kukade_residency.blend -P blender/02_materials.py -- --save
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else None
from common import *  # noqa: E402,F401,F403


def principled(mat):
    for n in mat.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            return n
    return None


def setp(node, name, value):
    if name in node.inputs and not node.inputs[name].is_linked:
        node.inputs[name].default_value = value
        return True
    return False


def out_node(mat):
    for n in mat.node_tree.nodes:
        if n.type == "OUTPUT_MATERIAL":
            return n
    return mat.node_tree.nodes.new("ShaderNodeOutputMaterial")


def build_thin_glass(mat, tint=(0.82, 0.93, 0.90, 1.0), ior=1.45, roughness=0.015):
    """Fresnel(Transparent, Glossy). Single-sided panes have no thickness, so refraction would be wrong;
    this is the standard thin-glass look and it lets sun and sky into rooms."""
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    fres = nt.nodes.new("ShaderNodeFresnel"); fres.inputs["IOR"].default_value = ior
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); tr.inputs["Color"].default_value = tint
    gl = nt.nodes.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = roughness
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fres.outputs["Fac"], mix.inputs["Fac"])
    nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(gl.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    mat.use_backface_culling = False
    mat["kukade_glass"] = True


def add_noise_variation(mat, scale_patch, scale_fine, patch_strength, fine_strength, bump=0.08, rough_var=0.0):
    """Multiply Base Color by world-space noise, and add a bump, to break up repeated canvas textures."""
    nt = mat.node_tree
    p = principled(mat)
    if not p:
        return
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = scale_patch; n1.inputs["Detail"].default_value = 4
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = scale_fine; n2.inputs["Detail"].default_value = 8
    nt.links.new(geo.outputs["Position"], n1.inputs["Vector"])
    nt.links.new(geo.outputs["Position"], n2.inputs["Vector"])
    # centre the noise around 1.0: 1 + (noise - 0.5) * strength
    def around_one(src, strength):
        m = nt.nodes.new("ShaderNodeMath"); m.operation = "SUBTRACT"; m.inputs[1].default_value = 0.5
        nt.links.new(src.outputs["Fac"], m.inputs[0])
        k = nt.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY_ADD"; k.inputs[1].default_value = strength; k.inputs[2].default_value = 1.0
        nt.links.new(m.outputs[0], k.inputs[0])
        return k
    a, b = around_one(n1, patch_strength), around_one(n2, fine_strength)
    mulab = nt.nodes.new("ShaderNodeMath"); mulab.operation = "MULTIPLY"
    nt.links.new(a.outputs[0], mulab.inputs[0]); nt.links.new(b.outputs[0], mulab.inputs[1])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1.0
    link = p.inputs["Base Color"].links[0] if p.inputs["Base Color"].is_linked else None
    if link:
        nt.links.new(link.from_socket, mix.inputs["A"])
    else:
        mix.inputs["A"].default_value = p.inputs["Base Color"].default_value
    nt.links.new(mulab.outputs[0], mix.inputs["B"])  # float into colour: broadcast
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
    if bump > 0 and not p.inputs["Normal"].is_linked:
        bn = nt.nodes.new("ShaderNodeBump"); bn.inputs["Strength"].default_value = bump; bn.inputs["Distance"].default_value = 0.02
        nt.links.new(n2.outputs["Fac"], bn.inputs["Height"])
        nt.links.new(bn.outputs["Normal"], p.inputs["Normal"])


def add_translucency(mat, amount=0.35, tint=(0.35, 0.6, 0.12, 1.0)):
    nt = mat.node_tree
    p = principled(mat)
    o = out_node(mat)
    tl = nt.nodes.new("ShaderNodeBsdfTranslucent")
    base = p.inputs["Base Color"]
    if base.is_linked:
        nt.links.new(base.links[0].from_socket, tl.inputs["Color"])
    else:
        tl.inputs["Color"].default_value = base.default_value
    mix = nt.nodes.new("ShaderNodeMixShader"); mix.inputs["Fac"].default_value = amount
    nt.links.new(p.outputs["BSDF"], mix.inputs[1])
    nt.links.new(tl.outputs["BSDF"], mix.inputs[2])
    out = mix
    # The leaf-card cut-out lives in the Principled Alpha. The translucent half must be cut out too, or every card
    # renders as a solid square. Move the alpha to a Transparent/shader mix around both.
    if p.inputs["Alpha"].is_linked:
        a = p.inputs["Alpha"].links[0].from_socket
        nt.links.remove(p.inputs["Alpha"].links[0])
        p.inputs["Alpha"].default_value = 1.0
        cut = nt.nodes.new("ShaderNodeMixShader")
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        nt.links.new(a, cut.inputs["Fac"])
        nt.links.new(tr.outputs["BSDF"], cut.inputs[1])
        nt.links.new(mix.outputs["Shader"], cut.inputs[2])
        out = cut
    nt.links.new(out.outputs["Shader"], o.inputs["Surface"])


def boost_saturation(mat, sat=1.5, val=0.75):
    """Terracotta jali: the baked canvas reads pale next to the architect's render; push saturation, pull value a touch."""
    p = principled(mat)
    if not p or not p.inputs["Base Color"].links:
        return
    nt = mat.node_tree
    src = p.inputs["Base Color"].links[0].from_socket
    hs = nt.nodes.new("ShaderNodeHueSaturation")
    hs.inputs["Saturation"].default_value = sat
    hs.inputs["Value"].default_value = val
    nt.links.new(src, hs.inputs["Color"])
    nt.links.new(hs.outputs["Color"], p.inputs["Base Color"])


def main(save=True):
    counts = {}
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        name = mat.name.split(".")[0]
        low = name.lower()
        p = principled(mat)
        mat.use_backface_culling = False

        if low == "glass":
            build_thin_glass(mat); counts["glass"] = counts.get("glass", 0) + 1
        elif low == "carglass":
            build_thin_glass(mat, tint=(0.12, 0.16, 0.2, 1.0), ior=1.5); counts["glass"] = counts.get("glass", 0) + 1
        elif low == "frost" and p:
            setp(p, "Roughness", 0.35); setp(p, "Transmission Weight", 0.6)
        elif low == "mirror" and p:
            setp(p, "Metallic", 1.0); setp(p, "Roughness", 0.015); setp(p, "Base Color", (0.92, 0.94, 0.96, 1.0))
        elif low in {"chrome"} and p:
            setp(p, "Metallic", 1.0); setp(p, "Roughness", 0.04)
        elif low in {"steel", "alu", "grille"} and p:
            setp(p, "Roughness", max(0.18, p.inputs["Roughness"].default_value))
        elif low == "grass":
            add_noise_variation(mat, 0.35, 9.0, 0.55, 0.35, bump=0.25); counts["ground"] = counts.get("ground", 0) + 1
        elif low == "asph":
            add_noise_variation(mat, 0.6, 14.0, 0.25, 0.5, bump=0.35); counts["ground"] = counts.get("ground", 0) + 1
            if p: setp(p, "Roughness", 0.88)
        elif low == "paver":
            add_noise_variation(mat, 0.5, 7.0, 0.22, 0.12, bump=0.0)
        elif low == "leafcard" and p:
            setp(p, "Roughness", 0.65); add_translucency(mat, 0.4); counts["leaf"] = counts.get("leaf", 0) + 1
        elif low.startswith("jalitex"):
            boost_saturation(mat)
        elif low in {"fwhite", "ftan", "fgrey", "fframe"} and p:
            setp(p, "Roughness", 0.86)
        elif low == "facp" and p:
            setp(p, "Metallic", 0.6); setp(p, "Roughness", 0.3); setp(p, "Coat Weight", 0.5); setp(p, "Coat Roughness", 0.15)
        elif low.startswith("car") and low not in {"carglass"} and p:
            setp(p, "Coat Weight", 1.0); setp(p, "Coat Roughness", 0.03)
        elif low in {"theme_floortile", "theme_stone", "theme_bathfloor", "theme_bathwall"} and p:
            setp(p, "Coat Weight", 0.25); setp(p, "Coat Roughness", 0.08)
        elif low.startswith("lamp") or low == "signmat":
            mat["kukade_lamp"] = True
            counts["lamp"] = counts.get("lamp", 0) + 1
    log("material upgrades:", counts)
    if save:
        bpy.ops.wm.save_mainfile()


if __name__ == "__main__":
    a = parse_args({"no_save": False})
    main(not a.no_save)
