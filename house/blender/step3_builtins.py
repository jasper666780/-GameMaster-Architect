"""Step 3: built-in furniture. Run from build_home.py (shares its helpers).

Places and sizes come from blueprint page P-05 (家居平面尺寸图), moved onto
the same pixel grid as P-03. Looks come from the designer's renders.
"""
# flake8: noqa  (uses names from build_home.py: bpy, box, X, Y, H, material, ...)
import math

from mathutils import Vector

C_BUILT = collection("Built_in")
C_CUT = bpy.data.collections.new("_cutters")      # not linked: never rendered

# ---- materials -------------------------------------------------------------
M_LAQ = material("Lacquer_Cream_White", (0.83, 0.80, 0.73), 0.45)
M_LAQ_GLOSS = material("Fridge_Glass_White", (0.86, 0.84, 0.80), 0.08)
M_STONE = tex_material("Stone_Counter", "stone_counter", 0.25, bump=0.05)
M_STEEL = material("Steel", (0.75, 0.75, 0.74), 0.22, metal=1.0)
M_BLACK_GLASS = material("Black_Glass", (0.01, 0.01, 0.01), 0.05)
M_GROOVE = material("Black_Groove", (0.015, 0.015, 0.015), 0.6)
M_RATTAN = tex_material("Rattan", "rattan", 0.7, bump=0.4)
M_MIRROR = material("Mirror", (0.95, 0.95, 0.95), 0.02, metal=1.0)
M_PORCELAIN = material("Porcelain_White", (0.88, 0.88, 0.86), 0.08)
M_APPLIANCE = material("Appliance_Grey_White", (0.70, 0.70, 0.69), 0.3)
M_DARK_GLASS = material("Dark_Glass", (0.03, 0.03, 0.035), 0.05)
M_BRASS = material("Brass", (0.80, 0.60, 0.33), 0.3, metal=1.0)
M_LED = material("LED_Warm", (1.0, 0.85, 0.6), 0.5, emit=((1.0, 0.78, 0.5), 6.0))
M_SHOWER_GLASS = material("Shower_Glass", (0.95, 0.97, 0.97), 0.0, transmission=1.0)
T = 0.018   # door / panel thickness


def mbox(name, x1, y1, x2, y2, z1, z2, mat, coll=C_BUILT):
    """Box in meters."""
    return box(name, min(x1, x2), min(y1, y2), max(x1, x2), max(y1, y2), z1, z2,
               mat, coll, px=False)


class Face:
    """Helps place boxes on the front of a cabinet.

    u runs along the front, d runs outward from the front (negative = inside).
    """

    def __init__(self, rect, face):
        x1, y1, x2, y2 = rect
        self.xa, self.xb = X(x1), X(x2)
        self.ya, self.yb = Y(y2), Y(y1)
        self.face = face
        self.L = (self.xb - self.xa) if face in "NS" else (self.yb - self.ya)
        self.D = (self.yb - self.ya) if face in "NS" else (self.xb - self.xa)

    def box(self, name, u1, u2, z1, z2, d1, d2, mat, coll=C_BUILT):
        f, xa, xb, ya, yb = self.face, self.xa, self.xb, self.ya, self.yb
        if f == "N":
            c = (xa + u1, yb + d1, xa + u2, yb + d2)
        elif f == "S":
            c = (xa + u1, ya - d2, xa + u2, ya - d1)
        elif f == "E":
            c = (xb + d1, ya + u1, xb + d2, ya + u2)
        else:
            c = (xa - d2, ya + u1, xa - d1, ya + u2)
        return mbox(name, c[0], c[1], c[2], c[3], z1, z2, mat, coll)

    def point(self, u, z, d):
        f = self.face
        if f == "N":
            return Vector((self.xa + u, self.yb + d, z))
        if f == "S":
            return Vector((self.xa + u, self.ya - d, z))
        if f == "E":
            return Vector((self.xb + d, self.ya + u, z))
        return Vector((self.xa - d, self.ya + u, z))


def carve(target, cutters):
    if not cutters:
        return
    tmp = bpy.data.collections.new("_cut_tmp")
    for c in cutters:
        for col in c.users_collection:
            col.objects.unlink(c)
        tmp.objects.link(c)
    mod = target.modifiers.new("carve", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.operand_type = "COLLECTION"
    mod.collection = tmp
    mod.solver = "EXACT"
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier="carve")
    for c in list(tmp.objects):
        bpy.data.objects.remove(c)
    bpy.data.collections.remove(tmp)


def cabinet(name, rect, face, z1, z2, cols, cells, plinth=0.0, body=None, front=None,
            gap=0.003, grooves=False, knobs=False, inner=None):
    """A cabinet whose doors face `face` ('N','S','E','W').

    cols : widths of the columns (meters, scaled to fit) or a number of equal columns
    cells: for each column, a list of (z_top, kind) from the bottom up.
           kinds: door, drawer, open, open_led, glass, rattan, niche_led, appliance
    """
    body = body or M_LAQ
    front = front or body
    inner = inner or M_WOOD_DOOR
    F = Face(rect, face)
    if isinstance(cols, int):
        cols = [1] * cols
    scale = F.L / sum(cols)
    edges = [0.0]
    for w in cols:
        edges.append(edges[-1] + w * scale)
    if isinstance(cells[0], tuple):
        cells = [cells] * len(cols)

    carcass = F.box(name, 0, F.L, z1, z2, -F.D, -T, body)
    cutters = []
    if plinth:
        cutters.append(F.box("cut", -0.01, F.L + 0.01, z1 - 0.01, z1 + plinth, -0.06, 0.05,
                             body, C_BUILT))
    base = z1 + plinth
    for ci, (u1, u2) in enumerate(zip(edges[:-1], edges[1:])):
        zl = base
        for k, (zt, kind) in enumerate(cells[ci]):
            zh = zt
            nm = f"{name}_c{ci}_{k}"
            if kind in ("door", "drawer"):
                F.box(nm, u1 + gap, u2 - gap, zl + gap, zh - gap, -T, 0, front)
                if grooves:
                    F.box(nm + "_groove", u1 + gap, u2 - gap, zh - gap - 0.008, zh - gap,
                          0.0, 0.0015, M_GROOVE)
                if knobs:
                    p = F.point((u1 + u2) / 2 + (0.0 if kind == "drawer" else (u2 - u1) * 0.35),
                                zl + (0.09 if zh - zl > 0.6 else (zh - zl) / 2), 0.012)
                    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.012, location=p)
                    kn = bpy.context.active_object
                    kn.name = nm + "_knob"
                    kn.data.materials.append(M_BRASS)
                    for c in kn.users_collection:
                        c.objects.unlink(kn)
                    C_BUILT.objects.link(kn)
            else:
                # open cell: carve it out of the body
                a1, a2, b1, b2 = u1 + T, u2 - T, zl + T, zh - T
                cutters.append(F.box("cut", a1, a2, b1, b2, -F.D + 0.02, 0.05, body, C_BUILT))
                if kind != "appliance":
                    F.box(nm + "_back", a1, a2, b1, b2, -F.D + 0.02, -F.D + 0.03, inner)
                    F.box(nm + "_shelf", a1, a2, b1, b1 + 0.006, -F.D + 0.02, -0.004, inner)
                if kind in ("open_led", "niche_led", "glass"):
                    F.box(nm + "_led", a1 + 0.02, a2 - 0.02, b2 - 0.008, b2, -0.05, -0.035, M_LED)
                if kind == "rattan":
                    F.box(nm + "_basket", a1 + 0.02, a2 - 0.02, b1 + 0.006, b2 - 0.04,
                          -F.D + 0.06, -0.015, M_RATTAN)
                if kind == "glass":
                    n = max(1, round((b2 - b1) / 0.42))
                    for s_ in range(1, n):
                        zs = b1 + (b2 - b1) * s_ / n
                        F.box(nm + f"_sh{s_}", a1, a2, zs - 0.018, zs, -F.D + 0.03, -0.02, inner)
                        F.box(nm + f"_led{s_}", a1 + 0.02, a2 - 0.02, zs - 0.026, zs - 0.018,
                              -0.06, -0.045, M_LED)
                    fr = 0.03
                    F.box(nm + "_gl", u1 + gap, u2 - gap, zl + gap, zh - gap, -0.012, -0.006, M_GLASS)
                    for (p1, p2, q1, q2) in ((u1 + gap, u1 + gap + fr, zl + gap, zh - gap),
                                             (u2 - gap - fr, u2 - gap, zl + gap, zh - gap),
                                             (u1 + gap + fr, u2 - gap - fr, zl + gap, zl + gap + fr),
                                             (u1 + gap + fr, u2 - gap - fr, zh - gap - fr, zh - gap)):
                        F.box(nm + "_fr", p1, p2, q1, q2, -T + 0.001, -0.0005, front)
            zl = zh
    carve(carcass, cutters)
    return F


def counter(name, rect, z, front_face=None, overhang=0.02, thick=0.04, mat=None):
    x1, y1, x2, y2 = X(rect[0]), Y(rect[3]), X(rect[2]), Y(rect[1])
    o = overhang
    if front_face == "N":
        y2 += o
    elif front_face == "S":
        y1 -= o
    elif front_face == "E":
        x2 += o
    elif front_face == "W":
        x1 -= o
    return mbox(name, x1, y1, x2, y2, z, z + thick, mat or M_STONE)


def cyl(name, loc, r, depth, mat, rot=(0, 0, 0), verts=48, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth,
                                        location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    for c in o.users_collection:
        c.objects.unlink(o)
    C_BUILT.objects.link(o)
    return o


def rounded(o, width=0.02, segments=3):
    m = o.modifiers.new("round", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier="round")
    return o


def faucet(name, x, y, z, toward, mat, h=0.28, reach=0.16):
    """Simple faucet; `toward` is the direction the spout points (N/S/E/W)."""
    cyl(name + "_body", (x, y, z + h / 2), 0.016, h, mat)
    dx, dy = {"N": (0, 1), "S": (0, -1), "E": (1, 0), "W": (-1, 0)}[toward]
    rot = (math.pi / 2, 0, 0) if dx == 0 else (0, math.pi / 2, 0)
    cyl(name + "_spout", (x + dx * reach / 2, y + dy * reach / 2, z + h - 0.02), 0.012, reach,
        mat, rot=rot)


# =============================================================================
# KITCHEN (P-05: U-shape 2180 / 905 / 2030, fridge 750x690, tall unit 390)
# =============================================================================
KB, KTOP = 0.86, 0.90           # base cabinet top, counter top
kitchen_drawers = [(0.45, "drawer"), (KB, "drawer")]
cabinet("K_north", (1997, 655, 2367, 755), "S", 0, KB, [0.45, 0.9, 0.84],
        kitchen_drawers, plinth=0.1, grooves=True)
counter("K_north_top", (1997, 655, 2367, 755), KB, "S")
cabinet("K_east", (2266, 755, 2367, 910), "W", 0, KB, 2, [(KB, "door")], plinth=0.1, grooves=True)
counter("K_east_top", (2266, 755, 2367, 910), KB, "W")
cabinet("K_south", (2022, 910, 2367, 1003), "N", 0, KB, [0.6, 0.84, 0.6],
        kitchen_drawers, plinth=0.1, grooves=True)
counter("K_south_top", (2022, 910, 2367, 1003), KB, "N")
# upper cabinets up to the ceiling, hood and backsplash
cabinet("K_upper", (1997, 655, 2367, 714), "S", 1.62, H - 0.03, 5, [(H - 0.03, "door")])
mbox("K_backsplash", X(1997), Y(658), X(2367), Y(655), KTOP, 1.62, M_STONE)
mbox("K_hood", X(2040), Y(735), X(2165), Y(658), 1.42, 1.62, M_BLACK_GLASS)
mbox("K_hood_trim", X(2040), Y(737), X(2165), Y(735), 1.42, 1.50, M_STEEL)
mbox("K_cooktop", X(2045), Y(745), X(2160), Y(668), KTOP, KTOP + 0.006, M_BLACK_GLASS)
for i, cx in enumerate((2070, 2135)):
    cyl(f"K_burner{i}", (X(cx), Y(706), KTOP + 0.012), 0.1, 0.008, M_BLACK_GLASS)
    cyl(f"K_burner{i}_cap", (X(cx), Y(706), KTOP + 0.02), 0.04, 0.012, M_STEEL)
mbox("K_sink", X(2282), Y(900), X(2357), Y(790), KTOP - 0.004, KTOP + 0.003, M_STEEL)
mbox("K_sink_bowl", X(2290), Y(892), X(2349), Y(798), KTOP - 0.001, KTOP + 0.004, M_DARK_GLASS)
faucet("K_faucet", X(2360), Y(845), KTOP, "W", M_STEEL, h=0.38, reach=0.2)
# fridge (glass white, 4 doors) with a cabinet above
F_ = Face((1862, 655, 1989, 773), "S")
F_.box("Fridge", 0, F_.L, 0.0, 1.85, -F_.D, -0.01, M_LAQ_GLOSS)
for (u1, u2, z1, z2) in ((0, F_.L / 2, 1.0, 1.85), (F_.L / 2, F_.L, 1.0, 1.85),
                         (0, F_.L / 2, 0.02, 0.98), (F_.L / 2, F_.L, 0.02, 0.98)):
    F_.box("Fridge_door", u1 + 0.003, u2 - 0.003, z1, z2, -0.01, 0.0, M_LAQ_GLOSS)
F_.box("Fridge_handle", 0.05, F_.L - 0.05, 0.985, 1.0, 0.0, 0.02, M_STEEL)
cabinet("K_over_fridge", (1862, 655, 1989, 773), "S", 1.9, H - 0.03, 2, [(H - 0.03, "door")])
# tall coffee cabinet facing the dining room, with a lit walnut niche
cabinet("K_tall_coffee", (1718, 655, 1784, 853), "W", 0, H - 0.03, 2,
        [(0.92, "door"), (1.45, "niche_led"), (H - 0.03, "door")], plinth=0.08)
# breakfast bar (open niches facing the entry, doors toward the kitchen)
# two cabinets side by side, not inside each other (that made the sides flicker):
# the entry end (35 cm deep) has the niches, the rest has doors toward the kitchen
cabinet("K_bar", (1752, 983, 1852, 1043), "S", 0, KB, 2,
        [(0.48, "drawer"), (KB, "open")], plinth=0.1, grooves=True, inner=M_LAQ)
cabinet("K_bar_side", (1752, 870, 1852, 983), "E", 0, KB, 2, [(KB, "door")],
        plinth=0.1, grooves=True)
counter("K_bar_top", (1718, 853, 1852, 1043), KB, "S")

# =============================================================================
# LIVING ROOM bookcase wall (P-05: 3500 x 400, up to the ceiling)
# columns go west -> east: tall door, lit open shelves, 4 doors, 2 glass doors
# =============================================================================
glass_col = [(0.55, "rattan"), (1.10, "open"), (H - 0.03, "glass")]
door_col = [(0.55, "rattan"), (1.10, "open"), (H - 0.03, "door")]
open_col = [(0.55, "open"), (1.10, "open"), (1.55, "open_led"), (2.0, "open_led"),
            (H - 0.03, "open_led")]
tall_col = [(H - 0.03, "door")]
cabinet("Bookcase", (502, 1168, 1097, 1238), "N", 0, H - 0.03, 8,
        [tall_col, open_col, door_col, door_col, door_col, door_col, glass_col, glass_col],
        plinth=0.08, knobs=True)

# =============================================================================
# BEDROOM WARDROBES
# =============================================================================
drawer_col = [(0.30, "drawer"), (0.52, "drawer"), (0.74, "drawer"), (H - 0.03, "door")]
tall2 = [(2.0, "door"), (H - 0.03, "door")]
cabinet("Wardrobe_master", (367, 531, 737, 636), "N", 0, H - 0.03, 4,
        [drawer_col, drawer_col, tall2, tall2], plinth=0.08)
cabinet("Wardrobe_bed2", (2267, 88, 2367, 636), "W", 0, H - 0.03, 6,
        [(1.95, "door"), (H - 0.03, "door")], plinth=0.08)

# =============================================================================
# HALL 1: sink cabinet with mirror + tall cabinet  (P-05: 800 + 825, 500 deep)
# =============================================================================
cabinet("Hall_vanity", (1332, 363, 1414, 495), "W", 0.35, 0.82, 1,
        [(0.585, "drawer"), (0.82, "drawer")], front=M_WOOD_DOOR)
counter("Hall_vanity_top", (1332, 363, 1414, 495), 0.82, "W", thick=0.035, mat=M_PORCELAIN)
mbox("Hall_basin", X(1345), Y(475), X(1395), Y(383), 0.85, 0.856, M_PORCELAIN)
faucet("Hall_faucet", X(1405), Y(429), 0.855, "W", M_PORCELAIN)
mbox("Hall_backsplash", X(1412) - 0.006, Y(495), X(1412), Y(363), 0.855, 1.25, M_TILE_GREEN)
mbox("Hall_mirror_shelf", X(1385), Y(495), X(1412), Y(363), 1.22, 1.245, M_WOOD_DOOR)
cabinet("Hall_mirror", (1392, 368, 1412, 490), "W", 1.25, 1.95, 2, [(1.95, "door")],
        front=M_MIRROR, gap=0.002)
cabinet("Hall_tall", (1332, 495, 1414, 635), "W", 0, H - 0.03, 2, [(H - 0.03, "door")],
        plinth=0.08)

# =============================================================================
# HALL 2: washer + dryer tower and a tall cabinet (P-05: 洗烘 600 + 400)
# =============================================================================
cabinet("Laundry_tall", (1437, 468, 1537, 535), "E", 0, H - 0.03, 1, [(H - 0.03, "door")],
        plinth=0.08)
LF = cabinet("Laundry", (1437, 535, 1537, 635), "E", 0, H - 0.03, 1,
             [(0.88, "appliance"), (0.93, "door"), (1.78, "appliance"), (H - 0.03, "door")])
for i, zb in enumerate((T + 0.0, 0.93 + T)):
    LF.box(f"Machine{i}", T + 0.01, LF.L - T - 0.01, zb, zb + 0.82, -LF.D + 0.03, -0.01,
           M_APPLIANCE)
    c = LF.point(LF.L / 2, zb + 0.45, -0.005)
    rot = (0, math.pi / 2, 0)
    cyl(f"Machine{i}_ring", c, 0.2, 0.02, M_STEEL, rot=rot)
    cyl(f"Machine{i}_door", c + Vector((0.006, 0, 0)), 0.165, 0.02, M_DARK_GLASS, rot=rot)
    LF.box(f"Machine{i}_panel", T + 0.03, LF.L - T - 0.03, zb + 0.70, zb + 0.78, -0.012, -0.004,
           M_LAQ)

# =============================================================================
# BATHROOMS
# =============================================================================
def toilet(name, wall_x, cy, facing):
    """Wall-hung style smart toilet, tank side on the wall at wall_x."""
    s = 1 if facing == "E" else -1
    rear = mbox(name + "_rear", wall_x, cy - 0.19, wall_x + s * 0.2, cy + 0.19, 0, 0.42, M_PORCELAIN)
    rounded(rear, 0.04)
    cyl(name + "_bowl", (wall_x + s * 0.40, cy, 0.20), 1.0, 0.40, M_PORCELAIN,
        scale=(0.27, 0.19, 1.0))
    cyl(name + "_lid", (wall_x + s * 0.40, cy, 0.415), 1.0, 0.03, M_PORCELAIN,
        scale=(0.28, 0.2, 1.0))


toilet("Toilet1", X(1412), (Y(238) + Y(308)) / 2, "W")
toilet("Toilet2", X(1435), (Y(298) + Y(373)) / 2, "E")
# walnut shelves above toilet 1 (render: two floating shelves)
for i, z in enumerate((1.30, 1.62)):
    mbox(f"Bath1_shelf{i}", X(1380), Y(330), X(1412), Y(215), z, z + 0.025, M_WOOD_DOOR)

# bathroom 2: floating vanity, mirror cabinet, shower glass
cabinet("Bath2_vanity", (1677, 268, 1762, 445), "W", 0.35, 0.82, [0.7, 0.35],
        [(0.585, "drawer"), (0.82, "drawer")], knobs=True)
counter("Bath2_vanity_top", (1677, 268, 1762, 445), 0.82, "W", thick=0.035, mat=M_PORCELAIN)
mbox("Bath2_basin", X(1690), Y(395), X(1740), Y(300), 0.85, 0.856, M_PORCELAIN)
faucet("Bath2_faucet", X(1752), Y(347), 0.855, "W", M_PORCELAIN)
cabinet("Bath2_mirror", (1740, 280, 1760, 435), "W", 1.20, 1.90, 2, [(1.90, "door")],
        front=M_MIRROR, gap=0.002)
mbox("Bath2_glass", X(1505), Y(265), X(1760), Y(263), 0.004, 2.0, M_SHOWER_GLASS)
mbox("Bath2_glass_rail", X(1505), Y(266), X(1760), Y(262), 2.0, 2.02, M_LAQ)

# rain shower heads + pipes
# bathroom 1: on the solid west wall (the north wall has the window)
# bathroom 2: on the north wall, east of its window
SHOWER_SPOTS = [(1215, 165, "W", 1172), (1690, 150, "N", 88)]
for i, (px, py, side, wall) in enumerate(SHOWER_SPOTS):
    cyl(f"Shower{i}_head", (X(px), Y(py), 2.18), 0.13, 0.02, M_PORCELAIN)
    if side == "N":
        mbox(f"Shower{i}_arm", X(px) - 0.01, Y(py), X(px) + 0.01, Y(wall), 2.18, 2.2, M_PORCELAIN)
        mbox(f"Shower{i}_pipe", X(px) - 0.012, Y(wall) - 0.03, X(px) + 0.012, Y(wall), 0.95,
             2.2, M_PORCELAIN)
    else:
        mbox(f"Shower{i}_arm", X(wall), Y(py) - 0.01, X(px), Y(py) + 0.01, 2.18, 2.2, M_PORCELAIN)
        mbox(f"Shower{i}_pipe", X(wall), Y(py) - 0.012, X(wall) + 0.03, Y(py) + 0.012, 0.95,
             2.2, M_PORCELAIN)

# =============================================================================
# ENTRY: tall shoe cabinet with lit niche, walnut shelf under the mosaic
# =============================================================================
plain = [(H - 0.03, "door")]
niche = [(0.95, "door"), (1.35, "niche_led"), (H - 0.03, "door")]
cabinet("Entry_cabinet", (2214, 1025, 2367, 1240), "W", 0, H - 0.03, 3,
        [plain, plain, niche], plinth=0.08)
mbox("Entry_shelf", X(2105), Y(1059), X(2212), Y(1025), 0.92, 0.95, M_WOOD_DOOR)

# =============================================================================
# BALCONY: low cabinet with walnut top (P-05: 1150 x 400)
# =============================================================================
cabinet("Balcony_cabinet", (122, 1178, 317, 1238), "N", 0, 0.86, 3, [(0.86, "door")],
        plinth=0.08)
counter("Balcony_cabinet_top", (122, 1178, 317, 1238), 0.86, "N", thick=0.03, mat=M_WOOD_DOOR)
