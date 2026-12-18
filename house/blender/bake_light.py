"""Step 5: bake the real light into the home ("lightmaps").

Blender works out the light once (sun, sky, lamps, light bouncing off every
wall) and saves it into pictures. The iPad then only has to show those
pictures, so the walk-through looks like the Blender renders.

1. All solid things are joined into a few groups.
2. Each group gets a second UV map "uv_light" and one big lightmap picture.
3. Cycles bakes the light (direct + bounced, without the surface colour).
4. The lightmap is cleaned (a soft blur against noise) and saved as a JPG:
   light / SCALE, sRGB encoded, in house/output/lightmaps/.
5. For the iPad AR file, the surface colour is baked too and multiplied in
   (house/output/lightmaps/<group>_combined.jpg).

The finished file (for export_web.py and export_usdz.py) keeps the lightmap in
each material as a picture on uv_light, plugged into Emission, labelled
"lightmap" (and "combined" for the AR file).

Run:  BAKE_SAMPLES=96 python house/blender/bake_light.py in.blend out.blend
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
LM_DIR = os.path.abspath(os.path.join(HERE, "..", "output", "lightmaps"))
os.makedirs(LM_DIR, exist_ok=True)
args = [a for a in sys.argv if a.endswith(".blend")]
SRC, DST = args[-2], args[-1]
SAMPLES = int(os.environ.get("BAKE_SAMPLES", 96))
TEXELS_PER_M = float(os.environ.get("TEXELS_PER_M", 40))     # 2.5 cm
MAX_RES = int(os.environ.get("MAX_RES", 4096))
MIN_RES = int(os.environ.get("MIN_RES", 1024))
SCALE = float(os.environ.get("LM_SCALE", 8.0))               # light / SCALE stored
ONLY = os.environ.get("ONLY_GROUPS", "")                     # for tests

bpy.ops.wm.open_mainfile(filepath=os.path.abspath(SRC))
scene = bpy.context.scene
t0 = time.time()


def log(*a):
    print(f"[{time.time() - t0:7.1f}s]", *a, flush=True)


for name in ("Cameras_Lights", "Labels"):
    c = bpy.data.collections.get(name)
    if c:
        for o in list(c.objects):
            if o.type != "LIGHT":
                bpy.data.objects.remove(o, do_unlink=True)
for o in list(scene.objects):
    if o.type in ("CAMERA", "FONT"):
        bpy.data.objects.remove(o, do_unlink=True)


# -----------------------------------------------------------------------------
# which things get baked
# -----------------------------------------------------------------------------
def principled(m):
    return m.node_tree.nodes.get("Principled BSDF") if m and m.node_tree else None


def see_through(m):
    b = principled(m)
    if not b:
        return False
    return (b.inputs["Alpha"].default_value < 0.99 or b.inputs["Transmission Weight"].default_value > 0.3
            or m.name.startswith(("Glass", "Shower_Glass", "Curtain_Sheer", "Mirror")))


def glowing(m):
    b = principled(m)
    if not b:
        return False
    s = b.inputs["Emission Strength"].default_value
    c = b.inputs["Emission Color"]
    return s > 0.05 and (c.links or max(c.default_value[:3]) > 0.05)


GROUP_OF = {"Walls": "shell", "Floor_Ceiling": "shell", "Skirting_Cornice": "shell",
            "Doors_Windows": "open", "Built_in": "built", "Furniture": "furn", "Lamps": "furn",
            "Blueprint_Details": "small", "Lived_In": "small"}
groups = {}
skipped = 0
for o in list(scene.objects):
    if o.type != "MESH" or o.hide_render or not o.data.polygons:
        continue
    coll = o.users_collection[0].name
    if coll == "Outside":
        continue
    mats = [s.material for s in o.material_slots if s.material]
    if not mats or all(see_through(m) or glowing(m) for m in mats):
        o["nobake"] = True
        skipped += 1
        continue
    g = GROUP_OF.get(coll, "small")
    groups.setdefault(g, []).append(o)
log("collections:", sorted({o.users_collection[0].name for o in scene.objects}))
log("groups:", {g: len(v) for g, v in groups.items()}, "not baked:", skipped)
if ONLY:
    groups = {g: v for g, v in groups.items() if g in ONLY.split(",")}


# -----------------------------------------------------------------------------
# join each group, make uv_light
# -----------------------------------------------------------------------------
def join_group(g, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.convert(target="MESH")              # bakes in bevels, cloth, etc.
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = f"Baked_{g}"
    me = ob.data
    if "UVMap" not in me.uv_layers:
        me.uv_layers.new(name="UVMap")
    for uv in list(me.uv_layers):
        if uv.name not in ("UVMap",):
            me.uv_layers.remove(uv)
    lm = me.uv_layers.new(name="uv_light")
    me.uv_layers.active = lm
    me.uv_layers["UVMap"].active_render = True
    area = sum(p.area for p in me.polygons)
    res = 2 ** math.ceil(math.log2(math.sqrt(area / 0.55) * TEXELS_PER_M))
    res = max(MIN_RES, min(MAX_RES, res))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    # gap between pieces: about 10 pixels, so light from one piece can't run into the next
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=10.0 / res,
                             area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    log(f"group {g}: {len(objs)} things, {len(me.polygons)} faces, {area:.0f} m2, lightmap {res}px")
    return ob, res


def per_group_materials(ob, g, img, label):
    """Each group gets its own copy of its materials, with the bake picture."""
    for s in ob.material_slots:
        m = s.material
        if not m:
            continue
        if not m.name.endswith("|" + g):
            m2 = bpy.data.materials.get(m.name + "|" + g) or m.copy()
            m2.name = m.name.split("|")[0] + "|" + g
            s.material = m2
            m = m2
        nt = m.node_tree
        nd = next((n for n in nt.nodes if n.label == label), None)
        if nd is None:
            nd = nt.nodes.new("ShaderNodeTexImage")
            nd.label = label
            uvn = nt.nodes.new("ShaderNodeUVMap")
            uvn.uv_map = "uv_light"
            nt.links.new(uvn.outputs["UV"], nd.inputs["Vector"])
        nd.image = img
        for n in nt.nodes:
            n.select = False
        nd.select = True
        nt.nodes.active = nd


def read_pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def soft_blur(rgb, sigma=1.3):
    """Gaussian blur, to take away bake noise."""
    r = int(sigma * 3)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = rgb.copy()
    for ax in (0, 1):
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            acc += w * np.roll(out, i - r, axis=ax)
        out = acc
    return out


def save_jpg(arr01, path, q=90):
    from PIL import Image
    Image.fromarray((np.clip(arr01, 0, 1)[::-1] * 255 + 0.5).astype(np.uint8)).save(path, quality=q)


def agx(x):
    """AgX look (like Blender's view transform), for the AR file."""
    m_in = np.array([[0.842479062253094, 0.0423282422610123, 0.0423756549057051],
                     [0.0784335999999992, 0.878468636469772, 0.0784336],
                     [0.0792237451477643, 0.0791661274605434, 0.879142973793104]])
    m_out = np.array([[1.19687900512017, -0.0528968517574562, -0.0529716355144438],
                      [-0.0980208811401368, 1.15190312990417, -0.0980434501171241],
                      [-0.0990297440797205, -0.0989611768448433, 1.15107367264116]])
    v = np.maximum(x @ m_in, 1e-10)
    v = np.clip((np.log2(v) + 12.47393) / 16.5, 0, 1)
    v2, v4 = v * v, v ** 4
    v = (15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + 0.4298 * v2
         + 0.1191 * v - 0.00232)
    v = v @ m_out
    return np.clip(v, 0, 1) ** 2.2          # back to linear, then sRGB when saved


def to_srgb(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)


# -----------------------------------------------------------------------------
# bake
# -----------------------------------------------------------------------------
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.render.bake.margin = 4
scene.cycles.sample_clamp_indirect = 4.0     # no bright speckles
scene.cycles.max_bounces = 8
scene.render.bake.use_clear = True
scene.render.bake.target = "IMAGE_TEXTURES"
info = {"scale": SCALE, "groups": {}}

def matte_metals(ob, restore=None):
    """A light bake sees no light on metal (it only reflects), so bake metal as matte."""
    saved = {}
    for slot in ob.material_slots:
        m = slot.material
        b = m and m.node_tree and m.node_tree.nodes.get("Principled BSDF")
        if not b or b.inputs["Metallic"].is_linked:
            continue
        if restore is None:
            saved[m.name] = b.inputs["Metallic"].default_value
            b.inputs["Metallic"].default_value = 0.0
        elif m.name in restore:
            b.inputs["Metallic"].default_value = restore[m.name]
    return saved


for g, objs in groups.items():
    ob, res = join_group(g, objs)
    # a) light (no surface colour)
    lm = bpy.data.images.new(f"LM_{g}", res, res, float_buffer=True, alpha=False)
    per_group_materials(ob, g, lm, "lightmap")
    metals = matte_metals(ob)          # on this group's own copies only
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    scene.cycles.samples = SAMPLES
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    log(f"baking light for {g} ...")
    bpy.ops.object.bake(type="DIFFUSE")
    L = soft_blur(read_pixels(lm)[..., :3])
    log(f"  light 50/99/99.9%: {np.percentile(L, 50):.2f} {np.percentile(L, 99):.2f} "
        f"{np.percentile(L, 99.9):.2f}")
    lm_path = os.path.join(LM_DIR, f"{g}_light.jpg")
    save_jpg(to_srgb(L / SCALE), lm_path, q=92)

    # b) surface colour, then light x colour for the AR file
    alb = bpy.data.images.new(f"ALB_{g}", res, res, float_buffer=True, alpha=False)
    per_group_materials(ob, g, alb, "albedo")
    scene.cycles.samples = 4
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    bpy.ops.object.bake(type="DIFFUSE")
    A = read_pixels(alb)[..., :3]
    exposure = 2 ** float(os.environ.get("EXPOSURE", 0.0))
    matte_metals(ob, restore=metals)
    comb = agx(A * L * exposure)
    cb_path = os.path.join(LM_DIR, f"{g}_combined.jpg")
    save_jpg(to_srgb(comb), cb_path, q=90)

    # c) put the saved pictures back into the materials for export
    lm_img = bpy.data.images.load(lm_path, check_existing=False)
    lm_img.name = f"LM_{g}.jpg"
    cb_img = bpy.data.images.load(cb_path, check_existing=False)
    cb_img.name = f"BAKED_{g}.jpg"
    per_group_materials(ob, g, lm_img, "lightmap")
    per_group_materials(ob, g, cb_img, "combined")
    for s in ob.material_slots:
        nt = s.material.node_tree
        for n in [n for n in nt.nodes if n.label == "albedo"]:
            nt.nodes.remove(n)
    bpy.data.images.remove(lm)
    bpy.data.images.remove(alb)
    info["groups"][g] = {"res": res, "faces": len(ob.data.polygons)}
    log(f"  done {g}")

with open(os.path.join(LM_DIR, "bake_info.json"), "w") as f:
    json.dump(info, f, indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(DST))
log("saved", DST)
