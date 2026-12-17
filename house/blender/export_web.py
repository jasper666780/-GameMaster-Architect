"""Walk-through: export the finished model as house/web/home.glb (and the same
bytes as base64 text, home-model.txt) for house/web/index.html: walk inside
on iPad, at your own eye height.

Run:  python house/blender/export_web.py house/output/home.blend
"""
import base64
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, "..", "web"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output"))
os.makedirs(WEB, exist_ok=True)
src = sys.argv[-1] if sys.argv[-1].endswith(".blend") else os.path.join(OUT, "home.blend")
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src))
scene = bpy.context.scene

# lamp spots, so the page can put a real light at each lamp
lamps = []
for o in scene.objects:
    if o.type == "LIGHT" and o.users_collection[0].name == "Lamps":
        lamps.append({"name": o.name, "x": round(o.location.x, 3), "y": round(o.location.y, 3),
                      "z": round(o.location.z, 3), "watts": o.data.energy})


def remove(objs):
    for o in list(objs):
        bpy.data.objects.remove(o, do_unlink=True)


for name in ("Cameras_Lights", "Labels", "Outside"):
    c = bpy.data.collections.get(name)
    if c:
        remove(c.objects)
remove(o for o in scene.objects if o.type in ("LIGHT", "CAMERA", "FONT", "CURVE", "EMPTY"))

SEE_THROUGH = {"Glass": 0.15, "Glass_Frosted": 0.55, "Shower_Glass": 0.12, "Curtain_Sheer": 0.5}
for m in bpy.data.materials:
    b = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
    if not b:
        continue
    # lived-in colour marks and tints only work in Blender: keep the plain picture
    bc = b.inputs["Base Color"]
    # a colour tint on a texture: turn it into a Mix (multiply) that glTF understands
    if (bc.links and bc.links[0].from_node.type == "VECT_MATH"
            and bc.links[0].from_node.operation == "MULTIPLY"
            and not bc.links[0].from_node.inputs[1].links
            and bc.links[0].from_node.inputs[0].links):
        vm = bc.links[0].from_node
        mix = m.node_tree.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[7].default_value = (*vm.inputs[1].default_value[:3], 1.0)
        m.node_tree.links.new(vm.inputs[0].links[0].from_socket, mix.inputs[6])
        m.node_tree.links.new(mix.outputs[2], bc)
        m.node_tree.nodes.remove(vm)
    while bc.links and bc.links[0].from_node.type == "VECT_MATH":
        src = bc.links[0].from_node.inputs[0]
        if src.links:
            m.node_tree.links.new(src.links[0].from_socket, bc)
        else:
            m.node_tree.links.remove(bc.links[0])
            bc.default_value = (*src.default_value[:3], 1.0)
    for nd in [nd for nd in m.node_tree.nodes if nd.label == "lived_var"]:
        m.node_tree.nodes.remove(nd)
    for link in list(m.node_tree.links):          # Blender-only bump trick
        if link.to_socket == b.inputs["Normal"]:
            m.node_tree.links.remove(link)
    b.inputs["Transmission Weight"].default_value = 0.0
    if m.name in SEE_THROUGH:
        b.inputs["Alpha"].default_value = SEE_THROUGH[m.name]
        m.surface_render_method = "BLENDED"
    if b.inputs["Emission Strength"].default_value > 3.0:
        b.inputs["Emission Strength"].default_value = 3.0

# baked light (bake_light.py): the lightmap goes out as the emission picture on
# uv_light; the page turns it back into a lightmap. Photo roughness and normal
# maps are not needed on the iPad (the light is already baked in).
BAKED = any(o.name.startswith("Baked_") for o in scene.objects)
for m in bpy.data.materials:
    if not m.node_tree:
        continue
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    for nd in [n for n in nt.nodes if n.label in ("combined", "albedo", "real_rough", "real_normal")]:
        for lk in list(nd.outputs[0].links):
            if lk.to_node.type == "MATH":
                nt.nodes.remove(lk.to_node)
        nt.nodes.remove(nd)
    lm = next((n for n in nt.nodes if n.label == "lightmap"), None)
    if lm and b:
        nt.links.new(lm.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 1.0
# smaller pictures for the iPad (lightmaps stay as they are)
for img in bpy.data.images:
    if img.name.startswith(("LM_", "BAKED_")) or not img.size[0]:
        continue
    cap = 2048 if "floor_chevron" in img.name else 1024
    w, h = img.size
    if max(w, h) > cap:
        k = cap / max(w, h)
        img.scale(max(1, int(w * k)), max(1, int(h * k)))

for o in scene.objects:                     # no two surfaces in one spot
    if o.name.endswith("_cornice"):
        o.location.z -= 0.003

path = os.path.join(WEB, "home.glb")
bpy.ops.export_scene.gltf(
    filepath=path, export_format="GLB", export_apply=True, export_yup=True,
    export_image_format="JPEG", export_jpeg_quality=85, export_cameras=False,
    export_lights=False, export_extras=False, export_materials="EXPORT",
    export_draco_mesh_compression_enable=os.environ.get("DRACO", "1") == "1",
    export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
    export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
)
with open(os.path.join(WEB, "lamps.json"), "w") as fh:
    json.dump(lamps, fh, indent=1)
# the page host only serves text-type files, so the model also goes in as base64 text
with open(os.path.join(WEB, "home-model.txt"), "w") as fh:
    fh.write(base64.b64encode(open(path, "rb").read()).decode())
print("saved", path, "%.1f MB" % (os.path.getsize(path) / 1e6), len(lamps), "lamps")
