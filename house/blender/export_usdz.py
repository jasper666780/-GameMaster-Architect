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
        usdz_downscale_size="1024",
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
export("home.usdz")
print("done")
