"""3D model of 博望园 3-1101.

Step 1: walls, rooms, doors, windows and arches.
Step 2: surfaces (floor, paint, tiles, wood, mosaic, skirting, cornice).
Step 3: built-in furniture (step3_builtins.py).
Step 4: furniture, lamps, curtains, ceiling cove (step4_furniture.py).

All sizes come from blueprint page P-03 (wall plan). Positions are measured
on a 400 dpi render of that page, then scaled to real size (1 Blender unit =
1 meter). Textures come from make_textures.py.

Run:  python house/blender/build_home.py [picture names...]
"""
import json
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_textures import SIZES as TEX_SIZES  # noqa: E402

TEX = os.path.abspath(os.path.join(HERE, "..", "textures"))
# real-photo textures from real_textures.py (REAL_TEX=0 uses the old hand-made ones)
REAL_TEX = os.environ.get("REAL_TEX", "1") == "1"
try:
    with open(os.path.join(TEX, "real_sizes.json")) as _f:
        REAL = json.load(_f)
except OSError:
    REAL, REAL_TEX = {"sizes": {}, "normal": {}}, False
STEP = os.environ.get("STEP", "2")
OUT = os.path.join(HERE, "..", "output")
PREV = os.path.join(OUT, "previews")
os.makedirs(PREV, exist_ok=True)

# ---- blueprint pixel -> meters -------------------------------------------
# Scale from the blueprint's own dimension chain (1310 | 9778 | 1912 mm between
# its tick marks): 169.46 px per meter on the 400 dpi plan image.
S = 0.005901         # meters per pixel on the measured plan image
X0, Y0 = 64, 1279    # pixel of the south-west outside corner
H = 2.48             # clear ceiling height (P-03: 室内净高2480mm)
DOOR_H = 2.10        # room doors (门高2100mm)
ARCH_H = 2.30        # arches from living room (门高2300mm)


# Wall faces read from the PDF's own vector lines (P-03, line width 0.85).
# Hand-measured values are moved onto those exact lines.
SNAP_X = {65: 64, 100: 95, 318: 317, 760: 759, 785: 783, 1172: 1168, 1170: 1168,
          1258: 1259, 1355: 1354, 1412: 1414, 1522: 1523, 1615: 1614, 1760: 1761,
          1785: 1782, 1855: 1852, 1885: 1883, 2020: 2022, 2300: 2299, 2408: 2407}
SNAP_Y = {125: 124, 160: 156, 190: 189, 342: 341, 362: 361, 448: 447, 466: 467,
          530: 531, 636: 637, 652: 654, 655: 656, 697: 696, 735: 737, 755: 756, 893: 891,
          855: 853, 1025: 1024, 1280: 1279}


def X(px):
    return (SNAP_X.get(px, px) - X0) * S


def Y(py):
    return (Y0 - SNAP_Y.get(py, py)) * S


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


def tex_material(name, tex, rough=0.6, bump=0.0, emit=0.0, transmission=0.0):
    """Material that uses one of our texture pictures."""
    m = material(name, (1, 1, 1), rough, transmission=transmission)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    img = nt.nodes.new("ShaderNodeTexImage")
    real = os.path.exists(os.path.join(TEX, tex + ".jpg")) and REAL_TEX
    img.image = bpy.data.images.load(os.path.join(TEX, tex + (".jpg" if real else ".png")),
                                     check_existing=True)
    nt.links.new(img.outputs["Color"], b.inputs["Base Color"])
    if real:
        # real photo: its own roughness and normal (bumps) maps
        rimg = nt.nodes.new("ShaderNodeTexImage")
        rimg.image = bpy.data.images.load(os.path.join(TEX, tex + "_rough.jpg"), check_existing=True)
        rimg.image.colorspace_settings.name = "Non-Color"
        rimg.label = "real_rough"
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.use_clamp = True
        mul.inputs[1].default_value = rough * 2.0        # map average is 0.5
        nt.links.new(rimg.outputs["Color"], mul.inputs[0])
        nt.links.new(mul.outputs[0], b.inputs["Roughness"])
        nimg = nt.nodes.new("ShaderNodeTexImage")
        nimg.image = bpy.data.images.load(os.path.join(TEX, tex + "_nor.jpg"), check_existing=True)
        nimg.image.colorspace_settings.name = "Non-Color"
        nimg.label = "real_normal"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = REAL["normal"].get(tex, 1.0)
        nt.links.new(nimg.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
        bump = 0.0
    if bump:
        bn = nt.nodes.new("ShaderNodeBump")
        bn.inputs["Strength"].default_value = bump
        bn.inputs["Distance"].default_value = 0.002
        nt.links.new(img.outputs["Color"], bn.inputs["Height"])
        nt.links.new(bn.outputs["Normal"], b.inputs["Normal"])
    if emit:
        nt.links.new(img.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emit
    m["tex_size"] = REAL["sizes"][tex] if real else TEX_SIZES[tex]   # meters covered by the picture
    return m


M_WALL = tex_material("Wall_Cream", "wall_paint", 0.85, bump=0.05)
M_FLOOR = tex_material("Floor_Oak_Chevron", "floor_chevron_oak", 0.30, bump=0.25)
M_CEIL = tex_material("Ceiling", "wall_paint", 0.9)
M_TILE_GREEN = tex_material("Tile_Green", "tile_green", 0.12, bump=0.15)
M_TILE_BLUE = tex_material("Tile_Blue", "tile_blue", 0.12, bump=0.15)
M_BATH_FLOOR = tex_material("Tile_Bath_Floor", "tile_floor_bath", 0.25, bump=0.2)
M_BATH_CEIL = tex_material("Bath_Ceiling_Strips", "ceiling_strips", 0.35, bump=0.1)
M_CORNICE = material("Plaster_Cornice", (0.85, 0.80, 0.71), 0.8)
M_GLASS = material("Glass", (0.9, 0.95, 1.0), 0.02, transmission=1.0)
M_FROST = material("Glass_Frosted", (0.9, 0.92, 0.9), 0.35, transmission=0.9)
M_MOSAIC = tex_material("Glass_Mosaic", "mosaic", 0.15, emit=1.2, transmission=0.3)
M_WFRAME = material("Window_Frame", (0.85, 0.85, 0.83), 0.4)
M_WOOD_DOOR = tex_material("Walnut", "walnut", 0.45, bump=0.05)
M_BLACK = material("Door_Black_Metal", (0.02, 0.02, 0.02), 0.35, metal=0.6)
M_BLUE = material("Door_Light_Blue", (0.36, 0.60, 0.70), 0.45)       # light blue paint (renders b2-11, b2-15)
M_BLUE_PANEL = material("Door_Light_Blue_Panel", (0.34, 0.57, 0.67), 0.5)   # panels a touch deeper
BALCONY_DOOR_SPLIT = 2 / 3   # wide leaf / narrow leaf (子母门)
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


OPENINGS = []   # every door and window, for handles and trims (fittings.py)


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
    if axis == "x":
        OPENINGS.append(dict(name=name, kind=kind, axis="x", start=ax1, length=length,
                             mid=yc, t=t, sill=sill, head=head))
    else:
        OPENINGS.append(dict(name=name, kind=kind, axis="y", start=ay1, length=length,
                             mid=xc, t=t, sill=sill, head=head))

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
        if kind == "door_blue" and head <= DOOR_H:
            # balcony door (render b2-11): one wide leaf (2 columns) + one narrow
            # leaf (1 column), flat painted panels in 4 rows, thin lines between
            inner = length - 2 * f
            split = f + inner * BALCONY_DOOR_SPLIT
            top = head - f
            for k, (u1, u2, cols) in enumerate(((f, split, 2), (split, length - f, 1))):
                part(name + f"_leaf{k}", u1 + 0.002, u2 - 0.002, 0.005, top, 0.036, M_BLUE_PANEL)
                # lines meet without overlapping (overlaps showed as dark dots)
                bars = [(u1, u1 + 0.035)]
                bars += [(u1 + (u2 - u1) * c / cols - 0.012, u1 + (u2 - u1) * c / cols + 0.012)
                         for c in range(1, cols)]
                bars += [(u2 - 0.035, u2)]
                rails = []
                for r in range(5):
                    z = 0.005 + (top - 0.005) * r / 4
                    rails.append((z, z + 0.05) if r == 0 else (z - 0.035, z) if r == 4
                                 else (z - 0.012, z + 0.012))
                for b, (a1, a2) in enumerate(bars):            # upright lines, full height
                    part(name + f"_leaf{k}_stile{b}", a1, a2, 0.005, top, 0.044, m)
                for r, (z1, z2) in enumerate(rails):           # cross lines, between uprights
                    for c in range(len(bars) - 1):
                        part(name + f"_leaf{k}_rail{r}_{c}", bars[c][1], bars[c + 1][0], z1, z2, 0.050, m)
            return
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
    (1174, 1323, 0, ARCH_H, "arch"),     # arch edges from the dimension ticks
    (1542, 1691, 0, ARCH_H, "arch"),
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
box("Bath_gap_fill", 1405, 88, 1435, 150, 0, H)   # closes the gap between the baths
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
# STEP 2: SURFACES
# =========================================================================
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

C_TRIM = collection("Skirting_Cornice")
# bathrooms (pixels): green tiles in bathroom 1, blue tiles in bathroom 2
BATHS = [((1172, 88, 1412, 342), M_TILE_GREEN), ((1435, 88, 1760, 448), M_TILE_BLUE)]


def in_rect(p, r, pad=0.0):
    x1, y1, x2, y2 = r
    return X(x1) - pad <= p.x <= X(x2) + pad and Y(y2) - pad <= p.y <= Y(y1) + pad


def bath_of(p):
    for r, m in BATHS:
        if in_rect(p, r):
            return m
    return None


# 1) wall faces that face into a bathroom get that bathroom's tiles.
#    First cut long walls where each bathroom starts and ends.
def split_at_baths(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    loc = o.matrix_world.translation
    for r, _ in BATHS:
        x1, y1, x2, y2 = r
        for co, no in (((X(x1), 0, 0), (1, 0, 0)), ((X(x2), 0, 0), (1, 0, 0)),
                       ((0, Y(y1), 0), (0, 1, 0)), ((0, Y(y2), 0), (0, 1, 0))):
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co) - loc,
                                   plane_no=Vector(no), dist=0.0005)
    bm.to_mesh(o.data)
    bm.free()


for o in list(C_WALL.objects):
    split_at_baths(o)
    mats = {}
    for f in o.data.polygons:
        n = o.matrix_world.to_3x3() @ f.normal
        if abs(n.z) > 0.5:
            continue
        m = bath_of(o.matrix_world @ f.center + n * 0.03)
        if m:
            if m.name not in mats:
                o.data.materials.append(m)
                mats[m.name] = len(o.data.materials) - 1
            f.material_index = mats[m.name]


def trim(o, name, z1, z2, grow, mat):
    """Thin band wrapped around a wall piece (skirting or cornice)."""
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    xs, ys = [v.x for v in bb], [v.y for v in bb]
    t = box(name, min(xs) - grow, min(ys) - grow, max(xs) + grow, max(ys) + grow,
            z1, z2, mat, C_TRIM, px=False)
    # no skirting/cornice inside bathrooms (they are tiled): cut those parts off
    for r, _ in BATHS:
        x1, y1, x2, y2 = r
        if max(xs) + grow < X(x1) or min(xs) - grow > X(x2) or \
           max(ys) + grow < Y(y2) or min(ys) - grow > Y(y1):
            continue
        e = 0.003   # cut a hair into the wall so no edge shows
        cut = box("cut", X(x1) - e, Y(y2) - e, X(x2) + e, Y(y1) + e, -1, H + 1,
                  M_WALL, C_TRIM, px=False)
        mod = t.modifiers.new("cut", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.object = cut
        bpy.context.view_layer.objects.active = t
        bpy.ops.object.modifier_apply(modifier="cut")
        bpy.data.objects.remove(cut)


# outside the home there is no skirting or cornice: cut those parts away.
# (the cut goes 3 mm into the wall, so no edge shows)
EXT_CUT = bpy.data.collections.new("_exterior_cut")
for i, (x1, y1, x2, y2) in enumerate([(-5000, -5000, X(64) + 0.003, 5000),
                                       (X(2407) - 0.003, -5000, 5000, 5000),
                                       (-5000, Y(47) - 0.003, 5000, 5000),
                                       (-5000, -5000, 5000, Y(1279) + 0.003),
                                       (-5000, Y(124) - 0.003, X(317) + 0.003, 5000)]):
    c = box(f"ext_cut{i}", x1, y1, x2, y2, -1, H + 1, M_WALL, C_TRIM, px=False)
    C_TRIM.objects.unlink(c)
    EXT_CUT.objects.link(c)


def cut_outside(t):
    mod = t.modifiers.new("outside", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.operand_type = "COLLECTION"
    mod.collection = EXT_CUT
    bpy.context.view_layer.objects.active = t
    bpy.ops.object.modifier_apply(modifier="outside")


# 2) walnut skirting (8 cm) and plaster cornice (5 cm) along walls.
#    Each piece sticks out a tiny bit differently, so touching pieces never
#    share the same surface (that shows up as black spots).
for i, o in enumerate(list(C_WALL.objects)):
    zs = [(o.matrix_world @ Vector(c)).z for c in o.bound_box]
    j = (i % 7) * 0.0004
    if min(zs) < 0.01:
        trim(o, o.name + "_skirting", 0.0, 0.08 + j / 4, 0.012 + j, M_WOOD_DOOR)
    if max(zs) > H - 0.01:
        trim(o, o.name + "_cornice", H - 0.05 - j / 4, H, 0.02 + j, M_CORNICE)
for t in list(C_TRIM.objects):
    cut_outside(t)
for c in list(EXT_CUT.objects):
    bpy.data.objects.remove(c)

# 3) bathroom floor tiles and metal strip ceilings
ceilings = [ceiling, ceiling_b]
for i, (r, _) in enumerate(BATHS):
    box(f"Bath{i + 1}_floor", *r, 0.0, 0.004, M_BATH_FLOOR, C_FLOOR)
    ceilings.append(box(f"Bath{i + 1}_ceiling", *r, H - 0.02, H, M_BATH_CEIL, C_FLOOR))


# =========================================================================
# STEP 3: BUILT-IN FURNITURE (kitchen, closets, bookcase, bathrooms, entry)
# =========================================================================
if int(STEP) >= 3:
    with open(os.path.join(HERE, "step3_builtins.py")) as fh:
        exec(compile(fh.read(), "step3_builtins.py", "exec"))

# =========================================================================
# STEP 4: FURNITURE, LAMPS, CURTAINS, CEILING COVE
# =========================================================================
if int(STEP) >= 4:
    with open(os.path.join(HERE, "step4_furniture.py")) as fh:
        exec(compile(fh.read(), "step4_furniture.py", "exec"))
    with open(os.path.join(HERE, "blueprint_details.py")) as fh:
        exec(compile(fh.read(), "blueprint_details.py", "exec"))
    with open(os.path.join(HERE, "fittings.py")) as fh:
        exec(compile(fh.read(), "fittings.py", "exec"))
    if os.environ.get("LIVED", "1") == "1":
        with open(os.path.join(HERE, "lived_in.py")) as fh:
            exec(compile(fh.read(), "lived_in.py", "exec"))


# 4) UV maps: every surface gets its texture at real size
def uv_by_size(o):
    if o.type != "MESH" or not o.data.materials or o.get("keep_uv"):
        return
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uv = bm.loops.layers.uv.verify()
    mw, rot = o.matrix_world, o.matrix_world.to_3x3()
    for f in bm.faces:
        m = o.data.materials[f.material_index]
        sx, sy = m.get("tex_size", (1.0, 1.0)) if m else (1.0, 1.0)
        n = rot @ f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for lp in f.loops:
            w = mw @ lp.vert.co
            if ax == 2:
                lp[uv].uv = (w.x / sx, w.y / sy)
            elif ax == 0:
                lp[uv].uv = (w.y / sx, w.z / sy)
            else:
                lp[uv].uv = (w.x / sx, w.z / sy)
    bm.to_mesh(o.data)
    bm.free()


for o in scene.objects:
    uv_by_size(o)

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
FLOOR_LEVEL = 11
GROUND_Z = -(FLOOR_LEVEL - 1) * 3.0     # street level, ~3 m per floor

# --- sky: real daylight sky instead of a flat color ---
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
bg = wn["Background"]
sky = wn.new("ShaderNodeTexSky")
for t in ("MULTIPLE_SCATTERING", "NISHITA", "HOSEK_WILKIE"):
    try:
        sky.sky_type = t
        break
    except TypeError:
        pass
if hasattr(sky, "sun_disc"):
    sky.sun_disc = False             # the sun lamp below makes the sun
if hasattr(sky, "sun_elevation"):
    sky.sun_elevation = math.radians(28)
if hasattr(sky, "altitude"):
    sky.altitude = 30.0
world.node_tree.links.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = float(os.environ.get("SKY", 0.55))   # more soft daylight

# --- sun: low afternoon sun from the south-west ---
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(62), 0, math.radians(-70)))
sun = bpy.context.active_object
sun.data.energy = 4.0
sun.data.angle = math.radians(1.5)   # soft shadow edges, like the real sun
sun.data.color = (1.0, 0.90, 0.76)

# --- glass lets light through (without this the room gets no sun) ---
for o in list(C_OPEN.objects):
    if o.active_material in (M_GLASS, M_FROST, M_MOSAIC):
        o.visible_shadow = False

# --- light portals in the windows: cleaner daylight inside ---
def portal(name, x1, y1, x2, y2, z1, z2, facing):
    """Area light filling a window opening. facing = direction into the room."""
    cx, cy = (X(x1) + X(x2)) / 2, (Y(y1) + Y(y2)) / 2
    bpy.ops.object.light_add(type="AREA", location=(cx, cy, (z1 + z2) / 2))
    L = bpy.context.active_object
    L.name = name
    L.data.shape = "RECTANGLE"
    w = max(abs(X(x2) - X(x1)), abs(Y(y2) - Y(y1)))
    L.data.size, L.data.size_y = w, z2 - z1
    rot = {"E": (0, math.radians(90), 0), "W": (0, math.radians(-90), 0),
           "N": (math.radians(-90), 0, 0), "S": (math.radians(90), 0, 0)}[facing]
    L.rotation_euler = rot
    try:
        L.data.cycles.is_portal = True
    except AttributeError:
        L.data.is_portal = True

portal("Portal_balcony_W1", 82, 160, 82, 630, 0.45, 2.30, "E")
portal("Portal_balcony_W2", 82, 660, 82, 1238, 0.45, 2.30, "E")
portal("Portal_balcony_N", 100, 142, 318, 142, 0.45, 2.30, "S")
portal("Portal_bed2", 1885, 67, 2120, 67, 0.60, 2.30, "S")
portal("Portal_kitchen", 2387, 735, 2387, 893, 1.00, 2.20, "W")

# --- outside: street, grass and other apartment towers ---
M_GROUND = material("Ground", (0.16, 0.20, 0.12), 0.95)
M_TOWER = bpy.data.materials.new("Tower")
M_TOWER.use_nodes = True
tn = M_TOWER.node_tree.nodes
tb = tn["Principled BSDF"]
tex = tn.new("ShaderNodeTexCoord")
sep = tn.new("ShaderNodeSeparateXYZ")
add = tn.new("ShaderNodeMath")
comb = tn.new("ShaderNodeCombineXYZ")
brick = tn.new("ShaderNodeTexBrick")
brick.offset = 0.0
brick.inputs["Color1"].default_value = (0.10, 0.12, 0.14, 1)   # windows
brick.inputs["Color2"].default_value = (0.12, 0.14, 0.16, 1)
brick.inputs["Mortar"].default_value = (0.78, 0.72, 0.62, 1)   # wall
brick.inputs["Scale"].default_value = 1.0
brick.inputs["Mortar Size"].default_value = 0.6
brick.inputs["Brick Width"].default_value = 3.6
brick.inputs["Row Height"].default_value = 3.0
L_ = M_TOWER.node_tree.links
L_.new(tex.outputs["Object"], sep.inputs[0])
L_.new(sep.outputs["X"], add.inputs[0])
L_.new(sep.outputs["Y"], add.inputs[1])
L_.new(add.outputs[0], comb.inputs["X"])
L_.new(sep.outputs["Z"], comb.inputs["Y"])
L_.new(comb.outputs[0], brick.inputs["Vector"])
L_.new(brick.outputs["Color"], tb.inputs["Base Color"])
tb.inputs["Roughness"].default_value = 0.6

C_OUT = collection("Outside")
box("Ground", -5000, -5000, 5000, 5000, GROUND_Z - 1, GROUND_Z, M_GROUND, C_OUT, px=False)
TOWERS = [  # x1, y1, x2, y2 (meters), floors
    (-75, -10, -58, 6, 26), (-80, 20, -62, 34, 22), (-70, 45, -54, 58, 30),
    (-20, 55, -2, 68, 24), (20, 60, 38, 73, 28), (60, 15, 76, 30, 26),
    (65, -25, 80, -10, 22), (10, -70, 28, -56, 30), (-40, -65, -22, -52, 18),
]
SHOW_TOWERS = False   # you asked for sky only, no buildings
for i, (a, b, c, d, floors) in enumerate(TOWERS if SHOW_TOWERS else []):
    box(f"Tower_{i}", a, b, c, d, GROUND_Z, GROUND_Z + floors * 3.0, M_TOWER, C_OUT, px=False)

# --- room lights: kept soft, and hidden from glass reflections ---
ROOM_LIGHTS = [(560, 330), (965, 330), (1290, 250), (1610, 330), (2070, 360),
               (1290, 500), (1565, 560), (700, 950), (1400, 950), (2100, 820),
               (2200, 1150), (200, 420), (200, 950)]
room_lights = []
for i, (px, py) in enumerate(ROOM_LIGHTS):
    bpy.ops.object.light_add(type="POINT", location=(X(px), Y(py), H - 0.25))
    L = bpy.context.active_object
    L.name = f"Room_light_{i}"
    L.data.energy = 25
    L.data.color = (1.0, 0.85, 0.65)
    L.data.shadow_soft_size = 0.3
    L.visible_glossy = False
    room_lights.append(L)
if int(STEP) >= 4:
    # soft, even fill: wide square panels just under each ceiling, shining down,
    # unseen by the camera. Works like light bouncing around a bright room, so
    # furniture is lit from all sides instead of in spots.
    FILL = float(os.environ.get("FILL", 30))
    for L in room_lights:
        L.data.type = "AREA"
        L.data.shape = "SQUARE"
        L.data.size = 1.6
        L.data.energy = FILL
        L.data.color = (1.0, 0.92, 0.82)
        L.location.z = H - 0.12
        L.rotation_euler = (0, 0, 0)          # faces straight down
        L.visible_camera = False
        L.visible_glossy = False

# =========================================================================
# CAMERAS + RENDER
# =========================================================================
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = int(os.environ.get("SAMPLES", 48))
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = float(os.environ.get("EXPOSURE", 0.0))
scene.cycles.max_bounces = 8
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
for c in ceilings:
    c.hide_render = True
for L in room_lights:
    L.hide_render = True
sun.rotation_euler = (math.radians(8), 0, math.radians(-30))
if (not only and int(STEP) != 3) or (only and "top_view.png" in only):
    render(f"step{STEP}_top_view.png", (2000, 1100))

# --- inside views (ceiling on, labels off) ---
for c in ceilings:
    c.hide_render = False
for t in labels:
    t.hide_render = True
for L in room_lights:
    L.hide_render = False
sun.rotation_euler = (math.radians(62), 0, math.radians(-70))

VIEWS = [  # name, camera spot, looks at, lens (mm)
    ("living_to_balcony.png", (1750, 1000), (300, 950), 16),
    ("living_to_arches.png", (1000, 1150), (1450, 640), 16),
    ("master_bedroom.png", (720, 580), (120, 200), 16),
    ("kitchen_entry.png", (1500, 1100), (2366, 760), 16),
    ("bathroom1_green.png", (1370, 330), (1220, 110), 14),
    ("bathroom2_blue.png", (1740, 435), (1470, 140), 14),
    ("entry_mosaic.png", (2290, 1215), (2140, 1014), 18),
]
if int(STEP) >= 3:
    VIEWS = [
        ("living_bookcase.png", (800, 720), (800, 1238), 16),
        ("dining_kitchen.png", (1150, 1000), (1850, 760), 16),
        ("kitchen_front.png", (2150, 895), (2150, 655), 14),
        ("kitchen_entry.png", (1500, 1100), (2366, 760), 16),
        ("master_wardrobe.png", (420, 160), (650, 600), 16),
        ("bedroom2_wardrobe.png", (1830, 420), (2367, 300), 16),
        ("hall_vanity.png", (1195, 625), (1414, 400), 14),
        ("laundry.png", (1690, 560), (1437, 560), 14),
        ("bathroom2_vanity.png", (1460, 420), (1762, 330), 14),
        ("entry_cabinet.png", (1900, 1160), (2300, 1110), 16),
    ]
if int(STEP) >= 4:
    VIEWS = [
        ("living_sofa.png", (780, 1160), (780, 700), 16),
        ("living_to_balcony.png", (1750, 1000), (300, 950), 16),
        ("dining.png", (1000, 945), (1800, 945), 18),
        ("living_bookcase.png", (800, 850), (800, 1238), 16),
        ("master_bedroom.png", (745, 470), (150, 280), 16),
        ("kids_room.png", (800, 560), (1150, 200), 16),
        ("bedroom2.png", (2230, 460), (1785, 250), 16),
        ("kitchen_entry.png", (1500, 1100), (2366, 760), 16),
        ("entry.png", (1940, 1215), (2190, 1014), 16),
        ("hall_lights.png", (1290, 900), (1290, 380), 16),
        ("bathroom2.png", (1465, 425), (1700, 180), 14),
        ("bathroom1.png", (1240, 335), (1380, 160), 14),
        # close looks at the small details (fittings.py): camera z, target z
        ("door_kids.png", (1330, 590), (1160, 550), 18, 1.45, 1.05),
        ("front_door.png", (2127, 1060), (2127, 1240), 18, 1.45, 1.05),
        ("shower1.png", (1330, 300), (1172, 165), 18, 1.5, 1.05),
        ("window_bed2.png", (2000, 330), (2000, 67), 22, 1.45, 1.3),
    ]
for name, (px, py), (tx, ty), lens, *zz in VIEWS:
    if only and name not in only:
        continue
    name = f"step{STEP}_{name}"
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cam = bpy.data.objects.new(name, cd)
    C_CAM.objects.link(cam)
    cz, tz = zz if zz else (1.5, 1.3)
    cam.location = (X(px), Y(py), cz)
    look_at(cam, (X(tx), Y(ty), tz))
    scene.camera = cam
    render(name)

scene.camera = top
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get(
    "BLEND_OUT", os.path.abspath(os.path.join(OUT, f"home_step{STEP}.blend"))))
print("done")
