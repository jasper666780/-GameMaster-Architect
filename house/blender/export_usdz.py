"""Step 5: make the iPad files (.usdz) from the finished Blender model.

Makes two files in house/output/:
  home.usdz       no ceiling, like a doll house: easy to look inside from above
  home_walk.usdz  with ceiling: for standing inside the rooms in AR at full size

Both are real size (1 unit = 1 meter) and sit on the floor at the middle of
the home, so AR Quick Look puts them on your floor the right way.

Run:  python house/blender/export_usdz.py house/output/home.blend
"""
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "output"))
src = sys.argv[-1] if sys.argv[-1].endswith(".blend") else os.path.join(OUT, "home.blend")
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src))
scene = bpy.context.scene
H = 2.48


def remove(objs):
    for o in list(objs):
        bpy.data.objects.remove(o, do_unlink=True)


# 1) things that only help the pictures: cameras, lights, sky ground, labels
for name in ("Cameras_Lights", "Labels", "Outside"):
    c = bpy.data.collections.get(name)
    if c:
        remove(c.objects)
remove(o for o in scene.objects if o.type in ("LIGHT", "CAMERA", "FONT", "CURVE", "EMPTY"))

# 2) iPad materials: glass needs see-through (alpha); glow is kept gentle
SEE_THROUGH = {"Glass": 0.18, "Glass_Frosted": 0.55, "Shower_Glass": 0.15, "Curtain_Sheer": 0.45}
for m in bpy.data.materials:
    if not m.node_tree:
        continue
    b = m.node_tree.nodes.get("Principled BSDF")
    if not b:
        continue
    # lived-in colour marks and tints only work in Blender: keep the plain picture
    bc = b.inputs["Base Color"]
    while bc.links and bc.links[0].from_node.type == "VECT_MATH":
        src = bc.links[0].from_node.inputs[0]
        if src.links:
            m.node_tree.links.new(src.links[0].from_socket, bc)
        else:
            m.node_tree.links.remove(bc.links[0])
            bc.default_value = (*src.default_value[:3], 1.0)
    for nd in [nd for nd in m.node_tree.nodes if nd.label == "lived_var"]:
        m.node_tree.nodes.remove(nd)
    # the bump trick only works in Blender; on iPad it would be read as a
    # wrong "normal map", so it is left out (colors and patterns stay)
    for link in list(m.node_tree.links):
        if link.to_socket == b.inputs["Normal"]:
            m.node_tree.links.remove(link)
    if m.name in SEE_THROUGH:
        b.inputs["Alpha"].default_value = SEE_THROUGH[m.name]
    if b.inputs["Emission Strength"].default_value > 1.0:
        b.inputs["Emission Strength"].default_value = 1.0

# baked light (bake_light.py): each baked group shows its "combined" picture
# (surface colour x real light, AgX look) as a glow, so AR looks like the
# Blender pictures and not flat. Only uv_light is kept on those groups.
import bmesh  # noqa: E402
BAKED = [o for o in scene.objects if o.name.startswith("Baked_")]
for o in BAKED:
    g = o.name[len("Baked_"):]
    img = bpy.data.images.get(f"BAKED_{g}.jpg")
    if img is None:
        continue
    m = bpy.data.materials.new(f"Baked_look_{g}")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = img
    m.node_tree.links.new(t.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.0
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Roughness"].default_value = 0.9
    b.inputs["Specular IOR Level"].default_value = 0.1
    o.data.materials.clear()
    o.data.materials.append(m)
    for nm in [uv.name for uv in o.data.uv_layers if uv.name != "uv_light"]:
        o.data.uv_layers.remove(o.data.uv_layers[nm])
    o.data.uv_layers["uv_light"].active = True
    o.data.uv_layers["uv_light"].active_render = True


# fewer triangles for the iPad: the many tiny things lose detail nobody sees in AR
for o in BAKED:
    ratio = {"Baked_small": 0.3, "Baked_furn": 0.6}.get(o.name)
    if ratio:
        d = o.modifiers.new("ipad_decimate", "DECIMATE")
        d.ratio = ratio
        d.use_collapse_triangulate = True


def cut_faces_above(o, z_min):
    """Doll house: take away the faces of a baked group that are all above z_min."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    mw = o.matrix_world
    gone = [f for f in bm.faces if min((mw @ v.co).z for v in f.verts) > z_min]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(o.data)
    bm.free()


# ceiling trim ends exactly where the walls end; two surfaces in one spot
# flicker on iPad, so the trim goes down 3 mm
for o in scene.objects:
    if o.name.endswith("_cornice"):
        o.location.z -= 0.003

# 3) put the middle of the home at (0, 0), floor at height 0
meshes = [o for o in scene.objects if o.type == "MESH"]
lo = Vector((min((o.matrix_world @ Vector(c)).x for o in meshes for c in o.bound_box),
             min((o.matrix_world @ Vector(c)).y for o in meshes for c in o.bound_box), 0))
hi = Vector((max((o.matrix_world @ Vector(c)).x for o in meshes for c in o.bound_box),
             max((o.matrix_world @ Vector(c)).y for o in meshes for c in o.bound_box), 0))
mid = (lo + hi) / 2
for o in scene.objects:
    if o.parent is None:
        o.location -= mid
print("home size: %.2f m x %.2f m" % (hi.x - lo.x, hi.y - lo.y))


def export(name):
    path = os.path.join(OUT, name)
    bpy.ops.wm.usd_export(
        filepath=path,
        export_materials=True,
        generate_preview_surface=True,
        export_textures_mode="NEW",
        usdz_downscale_size="2048",
        export_uvmaps=True,
        export_normals=True,
        export_lights=False,
        export_cameras=False,
        export_animation=False,
        convert_world_material=False,
        evaluation_mode="RENDER",
        convert_orientation=True,
        export_global_up_selection="Y",
        export_global_forward_selection="NEGATIVE_Z",
        root_prim_path="/Home",
        export_custom_properties=False,
        triangulate_meshes=True,
    )
    print("saved", path, "%.1f MB" % (os.path.getsize(path) / 1e6), flush=True)


# 4) with ceiling (walk inside)
export("home_walk.usdz")


# 5) doll house: take away the ceiling and everything that hangs from it
def low_z(o):
    return min((o.matrix_world @ Vector(c)).z for c in o.bound_box)


ceil = bpy.data.collections["Floor_Ceiling"]
lamps = bpy.data.collections.get("Lamps")
gone = [o for o in ceil.objects if "eiling" in o.name or o.name.startswith("Cove_")]
if lamps:
    gone += [o for o in lamps.objects if low_z(o) > 1.75]
remove(set(gone))
for o in scene.objects:
    if o.name == "Baked_shell":
        cut_faces_above(o, 2.30)       # ceilings, coves, top trims
    elif o.name == "Baked_furn":
        cut_faces_above(o, 1.75)       # lamps, fan and projector up high
export("home.usdz")
print("done")
