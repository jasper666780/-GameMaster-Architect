"""Step 1: walls, rooms, doors, windows and arches for 博望园 3-1101.

All sizes come from blueprint page P-03 (wall plan). Positions are measured
on a 400 dpi render of that page, then scaled to real size (1 Blender unit =
1 meter). Run with:  python house/blender/build_step1.py
"""
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "output")
PREV = os.path.join(OUT, "previews")
os.makedirs(PREV, exist_ok=True)

# ---- blueprint pixel -> meters -------------------------------------------
S = 0.00592          # meters per pixel on the measured plan image
X0, Y0 = 65, 1280    # pixel of the south-west outside corner
H = 2.48             # clear ceiling height (P-03: 室内净高2480mm)
DOOR_H = 2.10        # room doors (门高2100mm)
ARCH_H = 2.30        # arches from living room (门高2300mm)


def X(px):
    return (px - X0) * S


def Y(py):
    return (Y0 - py) * S


# ---- scene setup ----------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


C_WALL = collection("Walls")
C_OPEN = collection("Doors_Windows")
C_FLOOR = collection("Floor_Ceiling")
C_LABEL = collection("Labels")
C_CAM = collection("Cameras_Lights")


def material(name, color, rough=0.6, metal=0.0, alpha=1.0, transmission=0.0, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if transmission:
        b.inputs["Transmission Weight"].default_value = transmission
        b.inputs["IOR"].default_value = 1.45
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    if emit:
        b.inputs["Emission Color"].default_value = (*emit[0], 1)
        b.inputs["Emission Strength"].default_value = emit[1]
    return m


M_WALL = material("Wall_Cream", (0.80, 0.74, 0.64), 0.85)
M_FLOOR = material("Floor_Oak", (0.55, 0.38, 0.22), 0.5)
M_CEIL = material("Ceiling", (0.82, 0.78, 0.70), 0.9)
M_GLASS = material("Glass", (0.9, 0.95, 1.0), 0.02, transmission=1.0)
M_FROST = material("Glass_Frosted", (0.9, 0.92, 0.9), 0.35, transmission=0.9)
M_MOSAIC = material("Glass_Mosaic", (0.45, 0.75, 0.70), 0.2, transmission=0.6,
                    emit=((0.9, 0.85, 0.6), 1.5))
M_WFRAME = material("Window_Frame", (0.85, 0.85, 0.83), 0.4)
M_WOOD_DOOR = material("Door_Walnut", (0.30, 0.17, 0.09), 0.5)
M_BLACK = material("Door_Black_Metal", (0.02, 0.02, 0.02), 0.35, metal=0.6)
M_BLUE = material("Door_Light_Blue", (0.55, 0.72, 0.80), 0.5)
M_ENTRY = material("Entry_Door", (0.12, 0.11, 0.10), 0.4)
M_LABEL = material("Label", (0.05, 0.05, 0.05), 1.0)


def box(name, x1, y1, x2, y2, z1, z2, mat=M_WALL, coll=C_WALL, px=True):
    """Axis-aligned box. x/y in blueprint pixels (px=True) or meters."""
    if px:
        x1, x2 = X(min(x1, x2)), X(max(x1, x2))
        y1, y2 = Y(max(y1, y2)), Y(min(y1, y2))
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (x2 - x1, y2 - y1, z2 - z1)
    o.location = ((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    for c in o.users_collection:
        c.objects.unlink(o)
    coll.objects.link(o)
    return o


def wall_run(name, x1, y1, x2, y2, openings=(), axis="x"):
    """Wall from (x1,y1) to (x2,y2) in pixels with openings.

    openings: list of (start_px, end_px, sill_m, head_m, kind)
    kind: 'door_wood' | 'door_glass' | 'door_blue' | 'door_entry' |
          'window' | 'glass_inner' | 'mosaic' | 'arch' | 'open'
    """
    lo, hi = (x1, x2) if axis == "x" else (y1, y2)
    cuts = sorted(openings)
    pos = lo
    for i, (a, b, sill, head, kind) in enumerate(cuts):
        if a > pos:
            seg(name + f"_{i}", pos, a, x1, y1, x2, y2, axis, 0, H)
        if sill > 0:
            seg(name + f"_{i}_sill", a, b, x1, y1, x2, y2, axis, 0, sill)
        if kind == "arch":
            arch_lintel(name + f"_{i}_arch", a, b, x1, y1, x2, y2, axis, head)
        elif head < H:
            seg(name + f"_{i}_head", a, b, x1, y1, x2, y2, axis, head, H)
        fill_opening(name + f"_{i}", a, b, x1, y1, x2, y2, axis, sill, head, kind)
        pos = b
    if pos < hi:
        seg(name + "_end", pos, hi, x1, y1, x2, y2, axis, 0, H)


def seg(name, a, b, x1, y1, x2, y2, axis, z1, z2, mat=M_WALL, coll=C_WALL, inset=0.0):
    if axis == "x":
        o = box(name, a, y1, b, y2, z1, z2, mat, coll)
    else:
        o = box(name, x1, a, x2, b, z1, z2, mat, coll)
    return o


def arch_lintel(name, a, b, x1, y1, x2, y2, axis, top):
    """Wall piece above an arched opening: rounded top reaching `top`."""
    width = abs(X(b) - X(a)) if axis == "x" else abs(Y(a) - Y(b))
    r = width / 2
    spring = top - r
    o = seg(name, a, b, x1, y1, x2, y2, axis, spring, H)
    # cut a half-cylinder out of the lintel
    if axis == "x":
        cx, cy = (X(a) + X(b)) / 2, (Y(y1) + Y(y2)) / 2
        rot = (math.pi / 2, 0, 0)
    else:
        cx, cy = (X(x1) + X(x2)) / 2, (Y(a) + Y(b)) / 2
        rot = (math.pi / 2, 0, math.pi / 2)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=1.0,
                                        location=(cx, cy, spring), rotation=rot)
    cut = bpy.context.active_object
    mod = o.modifiers.new("arch", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cut
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier="arch")
    bpy.data.objects.remove(cut)


def fill_opening(name, a, b, x1, y1, x2, y2, axis, sill, head, kind):
    """Put a door leaf, window or glass into an opening."""
    if kind in ("open", "arch"):
        return
    if axis == "x":
        ax1, ax2 = X(a), X(b)
        yc = (Y(y1) + Y(y2)) / 2
        t = abs(Y(y1) - Y(y2))
        rect = lambda u1, u2, th: (ax1 + u1, yc - th / 2, ax1 + u2, yc + th / 2)
        length = ax2 - ax1
    else:
        ay1, ay2 = Y(b), Y(a)
        xc = (X(x1) + X(x2)) / 2
        t = abs(X(x2) - X(x1))
        rect = lambda u1, u2, th: (xc - th / 2, ay1 + u1, xc + th / 2, ay1 + u2)
        length = ay2 - ay1

    def part(nm, u1, u2, z1, z2, th, mat):
        if (u2 - u1) > (z2 - z1):       # flat pieces a little thinner
            th -= 0.006
        r = rect(u1, u2, th)
        box(nm, r[0], r[1], r[2], r[3], z1, z2, mat, C_OPEN, px=False)

    f = 0.05  # frame size
    if kind == "window":
        part(name + "_frame_b", 0, length, sill, sill + f, 0.08, M_WFRAME)
        part(name + "_frame_t", 0, length, head - f, head, 0.08, M_WFRAME)
        part(name + "_frame_l", 0, f, sill, head, 0.08, M_WFRAME)
        part(name + "_frame_r", length - f, length, sill, head, 0.08, M_WFRAME)
        n = max(1, round(length / 0.9))
        for k in range(1, n):
            u = length * k / n
            part(name + f"_mull{k}", u - f / 2, u + f / 2, sill, head, 0.08, M_WFRAME)
        part(name + "_glass", f, length - f, sill + f, head - f, 0.012, M_GLASS)
    elif kind == "glass_inner":
        part(name + "_glass", 0, length, sill, head, 0.012, M_FROST)
    elif kind == "mosaic":
        part(name + "_mosaic", 0, length, sill, head, 0.08, M_MOSAIC)
    else:
        mats = {"door_wood": M_WOOD_DOOR, "door_glass": M_BLACK,
                "door_blue": M_BLUE, "door_entry": M_ENTRY}
        m = mats[kind]
        # frame
        part(name + "_jamb_l", 0, f, 0, head, t + 0.02, m)
        part(name + "_jamb_r", length - f, length, 0, head, t + 0.02, m)
        part(name + "_jamb_t", 0, length, head - f, head, t + 0.02, m)
        leaves = 2 if kind == "door_blue" else 1
        lw = (length - 2 * f) / leaves
        for k in range(leaves):
            u1 = f + k * lw
            if kind in ("door_glass", "door_blue"):
                # metal / painted frame with frosted glass panes
                part(name + f"_leaf{k}_l", u1, u1 + 0.05, 0, head - f, 0.04, m)
                part(name + f"_leaf{k}_r", u1 + lw - 0.05, u1 + lw, 0, head - f, 0.04, m)
                for z in (0, 0.9, 1.45, head - f - 0.05):
                    part(name + f"_leaf{k}_rail{z}", u1, u1 + lw, z, z + 0.05, 0.04, m)
                part(name + f"_leaf{k}_glass", u1 + 0.05, u1 + lw - 0.05, 0.05,
                     head - f - 0.05, 0.01, M_FROST)
            else:
                part(name + f"_leaf{k}", u1, u1 + lw, 0.01, head - f, 0.04, m)


# =========================================================================
# WALLS (pixel coordinates measured on page P-03)
# =========================================================================
# --- outside walls ---
wall_run("N_main", 318, 47, 2408, 88, axis="x", openings=[
    (1170, 1258, 1.00, 2.10, "window"),   # master bathroom window
    (1522, 1615, 1.00, 2.10, "window"),   # guest bathroom window
    (1885, 2120, 0.60, 2.30, "window"),   # bedroom 2 window
])
wall_run("E", 2366, 88, 2408, 1238, axis="y", openings=[
    (735, 893, 1.00, 2.20, "window"),     # kitchen window
])
wall_run("S", 65, 1238, 2408, 1280, axis="x", openings=[
    (2050, 2205, 0, 2.10, "door_entry"),  # front door
])
wall_run("Balcony_W", 65, 125, 100, 1238, axis="y", openings=[
    (160, 630, 0.45, 2.30, "window"),
    (660, 1238, 0.45, 2.30, "window"),
])
wall_run("Balcony_N", 65, 125, 318, 160, axis="x", openings=[
    (100, 318, 0.45, 2.30, "window"),
])
wall_run("Balcony_divider", 100, 636, 318, 652, axis="x", openings=[
    (125, 310, 0, DOOR_H, "door_blue"),   # light blue double door
])
# old outside wall between rooms and balcony: only pillars stay
box("W_pillar_1", 318, 88, 365, 190, 0, H)
box("W_pillar_2", 318, 530, 365, 755, 0, H)
box("W_pillar_3", 318, 1147, 365, 1238, 0, H)
box("W_beam_1", 318, 190, 365, 530, 2.28, H)
box("W_beam_2", 318, 755, 365, 1147, 2.28, H)
box("N_balcony_cap", 318, 47, 365, 88, 0, H)

# --- bedrooms / living room wall, with two arches ---
wall_run("Mid", 365, 636, 2366, 655, axis="x", openings=[
    (1172, 1325, 0, ARCH_H, "arch"),
    (1542, 1690, 0, ARCH_H, "arch"),
])

# --- master bedroom / kids room: glass partition + short wall ---
box("Kids_wall_short", 760, 527, 785, 636, 0, H)
fill_opening("Kids_partition", 88, 527, 760, 0, 785, 0, "y", 0, H, "door_blue")

# --- kids room / hall 1 ---
wall_run("Kids_E", 1148, 88, 1172, 636, axis="y", openings=[
    (475, 625, 0, DOOR_H, "door_wood"),
])
# --- master bathroom ---
wall_run("Bath1_S", 1172, 342, 1412, 362, axis="x", openings=[
    (1180, 1305, 0, DOOR_H, "door_glass"),
    (1305, 1412, 1.00, DOOR_H, "glass_inner"),
])
box("Bath_mid_wall", 1412, 150, 1435, 636, 0, H)
box("Pipe_box_1", 1355, 88, 1405, 205, 0, H)
box("Pipe_box_2", 1435, 148, 1505, 268, 0, H)
# --- guest bathroom ---
wall_run("Bath2_S", 1435, 448, 1785, 466, axis="x", openings=[
    (1542, 1670, 0, DOOR_H, "door_glass"),
])
box("Bath2_E", 1760, 88, 1785, 448, 0, H)
# --- bedroom 2 door from hall 2 ---
wall_run("Bed2_W", 1695, 466, 1715, 636, axis="y", openings=[
    (480, 625, 0, DOOR_H, "door_wood"),
])
# --- kitchen ---
box("Kitchen_flue", 1785, 655, 1855, 855, 0, H)
box("Kitchen_pillar", 2300, 655, 2366, 697, 0, H)
wall_run("Entry_wall", 2020, 1003, 2366, 1025, axis="x", openings=[
    (2132, 2200, 1.00, H, "mosaic"),      # glowing glass strip
])

# =========================================================================
# FLOOR, CEILING
# =========================================================================
box("Floor", 318, 47, 2408, 1280, -0.05, 0, M_FLOOR, C_FLOOR)
box("Floor_balcony", 65, 125, 318, 1280, -0.05, 0, M_FLOOR, C_FLOOR)
ceiling = box("Ceiling", 318, 47, 2408, 1280, H, H + 0.05, M_CEIL, C_FLOOR)
ceiling_b = box("Ceiling_balcony", 65, 125, 318, 1280, H, H + 0.05, M_CEIL, C_FLOOR)

# =========================================================================
# ROOM LABELS (for the top view only)
# =========================================================================
LABELS = [
    ("Master bedroom", 560, 330), ("Kids room", 965, 330),
    ("Bathroom 1", 1290, 250), ("Bathroom 2", 1610, 360),
    ("Bedroom 2", 2070, 360), ("Hall", 1290, 500), ("Hall", 1565, 560),
    ("Living room", 800, 950), ("Dining", 1350, 900),
    ("Kitchen", 2100, 820), ("Entry", 2200, 1150),
    ("Balcony", 200, 420), ("Balcony", 200, 950),
]
labels = []
for text, px, py in LABELS:
    bpy.ops.object.text_add(location=(X(px), Y(py), 0.02))
    t = bpy.context.active_object
    t.data.body = text
    t.data.align_x = "CENTER"
    t.data.align_y = "CENTER"
    t.data.size = 0.28 if len(text) > 8 else 0.32
    if text == "Balcony":
        t.rotation_euler = (0, 0, math.pi / 2)
    t.data.materials.append(M_LABEL)
    for c in t.users_collection:
        c.objects.unlink(t)
    C_LABEL.objects.link(t)
    labels.append(t)

# =========================================================================
# LIGHTS
# =========================================================================
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.75, 0.85, 1.0, 1)
bg.inputs["Strength"].default_value = 1.0

bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), 0, math.radians(-120)))
sun = bpy.context.active_object
sun.data.energy = 3.0
sun.data.color = (1.0, 0.92, 0.8)

ROOM_LIGHTS = [(560, 330), (965, 330), (1290, 250), (1610, 330), (2070, 360),
               (1290, 500), (1565, 560), (700, 950), (1400, 950), (2100, 820),
               (2200, 1150), (200, 420), (200, 950)]
room_lights = []
for i, (px, py) in enumerate(ROOM_LIGHTS):
    bpy.ops.object.light_add(type="POINT", location=(X(px), Y(py), H - 0.25))
    L = bpy.context.active_object
    L.name = f"Room_light_{i}"
    L.data.energy = 120
    L.data.color = (1.0, 0.85, 0.65)
    L.data.shadow_soft_size = 0.3
    room_lights.append(L)

# =========================================================================
# CAMERAS + RENDER
# =========================================================================
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = int(os.environ.get("SAMPLES", 48))
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "AgX"
scene.render.image_settings.file_format = "PNG"


def look_at(obj, target):
    from mathutils import Vector
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def render(name, res=(1600, 1000)):
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = os.path.join(PREV, name)
    bpy.ops.render.render(write_still=True)
    print("saved", name, flush=True)


only = sys.argv[1:] if len(sys.argv) > 1 else None

# --- top view (no ceiling, labels on) ---
cam_data = bpy.data.cameras.new("TopCam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 14.6
top = bpy.data.objects.new("TopCam", cam_data)
C_CAM.objects.link(top)
top.location = (X((65 + 2408) / 2), Y((47 + 1280) / 2), 20)
cam_data.clip_start = 20 - 1.3   # cut the model at 1.3 m, like a floor plan
scene.camera = top
ceiling.hide_render = ceiling_b.hide_render = True
for L in room_lights:
    L.hide_render = True
sun.rotation_euler = (math.radians(8), 0, math.radians(-30))
if not only or "top" in only:
    render("step1_top_view.png", (2000, 1100))

# --- inside views (ceiling on, labels off) ---
ceiling.hide_render = ceiling_b.hide_render = False
for t in labels:
    t.hide_render = True
for L in room_lights:
    L.hide_render = False
sun.rotation_euler = (math.radians(55), 0, math.radians(-110))

VIEWS = [
    ("step1_living_to_balcony.png", (1750, 1000), (300, 950)),
    ("step1_living_to_arches.png", (1000, 1150), (1450, 640)),
    ("step1_master_bedroom.png", (720, 580), (120, 200)),
    ("step1_kitchen_entry.png", (2250, 1200), (2050, 760)),
]
for name, (px, py), (tx, ty) in VIEWS:
    if only and name not in only:
        continue
    cd = bpy.data.cameras.new(name)
    cd.lens = 16
    cam = bpy.data.objects.new(name, cd)
    C_CAM.objects.link(cam)
    cam.location = (X(px), Y(py), 1.5)
    look_at(cam, (X(tx), Y(ty), 1.3))
    scene.camera = cam
    render(name)

scene.camera = top
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(OUT, "home_step1.blend")))
print("done")
