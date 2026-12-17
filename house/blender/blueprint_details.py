"""Things the construction drawings ask for (run by build_home.py after step 4).

Every position here was read from the PDF's own vector drawing and lined up
with the floor plan (P-03): P-08 ceiling, P-09 lights + switches,
P-10 sockets, P-06 notes (window sill stone, door threshold stone, floor strip).
All values are plan pixels; X()/Y() turn them into meters.
"""
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

C_DET = collection("Blueprint_Details")
M_PLATE = material("Switch_White", (0.86, 0.86, 0.84), 0.25)
M_SLOT = material("Socket_Holes", (0.03, 0.03, 0.03), 0.6)
M_TRIM_RING = material("Downlight_Trim", (0.88, 0.88, 0.86), 0.3)
M_DL_GLOW = material("Downlight_Glow", (1.0, 0.92, 0.8), 0.4, emit=((1.0, 0.86, 0.66), 8.0))
M_ALU = material("Brushed_Aluminium", (0.62, 0.62, 0.62), 0.35, metal=1.0)

# -----------------------------------------------------------------------------
# find the nearest wall face (so plates sit flat on the real wall)
# -----------------------------------------------------------------------------
_verts, _polys = [], []
for o in C_WALL.objects:
    if o.type != "MESH":
        continue
    mw = o.matrix_world
    base = len(_verts)
    _verts += [mw @ v.co for v in o.data.vertices]
    _polys += [[base + i for i in p.vertices] for p in o.data.polygons]
WALLS_BVH = BVHTree.FromPolygons(_verts, _polys)


def on_wall(px, py, z, reach=0.6):
    """Nearest wall point and its normal, looking out from plan point (px, py)."""
    o = Vector((X(px), Y(py), z))
    loc, n, _, dist = WALLS_BVH.find_nearest(o, reach)
    if loc is not None and abs(n.z) < 0.5:
        n = Vector((round(n.x), round(n.y), 0))
        if n.length:
            return loc, n.normalized()
    best = None
    for d in (Vector((1, 0, 0)), Vector((-1, 0, 0)), Vector((0, 1, 0)), Vector((0, -1, 0))):
        hit, n, _, dist = WALLS_BVH.ray_cast(o, d, reach)
        if hit is not None and (best is None or dist < best[2]):
            best = (hit, n, dist)
    if best is None:
        return None
    n = best[1]
    n = Vector((round(n.x), round(n.y), 0))
    if n.length == 0:
        return None
    return best[0], n.normalized()


def wall_box(name, at, n, w, h, t, mat, coll=C_DET, out=0.0):
    """Box of width w, height h, thickness t on a wall at point `at`, normal n."""
    c = at + n * (out + t / 2)
    sx, sy = (t, w) if abs(n.x) > 0.5 else (w, t)
    return mbox(name, c.x - sx / 2, c.y - sy / 2, c.x + sx / 2, c.y + sy / 2,
                c.z - h / 2, c.z + h / 2, mat, coll)


def plate(name, px, py, z, kind="switch"):
    r = on_wall(px, py, z)
    if r is None:
        print("no wall near", name)
        return
    at, n = r
    side = Vector((-n.y, n.x, 0))
    parts = [wall_box(name, at, n, 0.086, 0.086, 0.009, M_PLATE)]
    if kind == "switch":
        parts.append(wall_box(name + "_rocker", at, n, 0.070, 0.070, 0.003, M_PLATE, out=0.009))
    else:   # 5-hole socket: 2 small slanted slots + 3-pin set
        for k, (u, v) in enumerate(((-0.012, 0.012), (0.012, 0.012), (-0.010, -0.012),
                                    (0.010, -0.012), (0.0, -0.002))):
            p = at + side * u + Vector((0, 0, v))
            parts.append(wall_box(name + f"_hole{k}", p, n, 0.003, 0.008, 0.001,
                                  M_SLOT, out=0.009))
    return parts


# -----------------------------------------------------------------------------
# 1) ceiling downlights (P-09 筒灯), 21 of them
# -----------------------------------------------------------------------------
DOWNLIGHTS = [(586, 683), (770, 683), (953, 683), (1249, 683), (1433, 683), (1617, 683),
              (1249, 429), (1371, 429), (1249, 569), (1616, 552),
              (2007, 835), (2161, 835), (2315, 834), (2084, 957), (2238, 957),
              (1785, 945),
              (1783, 1131), (1955, 1131), (2128, 1131), (2247, 1131)]
for i, (px, py) in enumerate(DOWNLIGHTS):
    cx, cy = P(px, py)
    zc = ceiling_z(px, py)
    ring = ccyl(f"Downlight_{i}_trim", cx, cy, zc - 0.004, 0.045, 0.004, M_TRIM_RING, C_LAMP, verts=32)
    glow = ccyl(f"Downlight_{i}_lens", cx, cy, zc - 0.0045, 0.032, 0.001, M_DL_GLOW, C_LAMP, verts=32)
    no_shadow(ring, glow)
    bpy.ops.object.light_add(type="SPOT", location=(cx, cy, zc - 0.01))
    L = bpy.context.active_object
    L.name = f"Downlight_{i}_light"
    L.data.energy = 6                      # softer, so no bright patches on walls
    L.data.spot_size = math.radians(120)   # wide beam, like a real wash downlight
    L.data.spot_blend = 1.0                # edge fades out slowly
    L.data.shadow_soft_size = 0.05
    L.data.color = (1.0, 0.82, 0.6)
    L.visible_glossy = False
    own(L, C_LAMP)

# -----------------------------------------------------------------------------
# 2) bathroom heaters (浴霸, fan heater with light) on the bathroom ceilings
# -----------------------------------------------------------------------------
for name, (px, py) in (("Bath_heater_1", (1205, 145)), ("Bath_heater_2", (1695, 150))):
    cx, cy = P(px, py)
    zc = H - 0.02
    body = cbox(name, cx, cy, zc - 0.012, 0.30, 0.30, 0.012, M_PLATE, C_DET)
    for k in range(9):          # air grille
        cbox(f"{name}_slot{k}", cx - 0.10 + k * 0.025, cy + 0.07, zc - 0.0125, 0.006, 0.10,
             0.001, M_SLOT, C_DET)
    lamp = ccyl(name + "_lamp", cx, cy - 0.06, zc - 0.014, 0.045, 0.002, M_DL_GLOW, C_LAMP)
    no_shadow(body, lamp)
    point_light(name + "_light", (cx, cy - 0.06, zc - 0.05), 10, 0.04)

# -----------------------------------------------------------------------------
# 3) light switches (P-09), 86 mm plates.  Beside the beds: 0.75 m, others 1.30 m
# -----------------------------------------------------------------------------
SWITCHES = [(2027, 1237, 1.30), (2042, 1003, 1.30), (1153, 654, 1.30), (1127, 654, 1.30),
            (1167, 456, 1.30), (1147, 459, 1.30), (317, 545, 1.30), (318, 741, 1.30),
            (410, 88, 0.75), (1683, 467, 1.30), (1742, 467, 1.30), (1782, 406, 0.75),
            (1698, 447, 1.30), (1317, 342, 1.30)]
for i, (px, py, z) in enumerate(SWITCHES):
    plate(f"Switch_{i}", px, py, z, "switch")

# -----------------------------------------------------------------------------
# 4) power sockets (P-10 五孔插座), with the heights written next to them
# -----------------------------------------------------------------------------
SOCKETS = [(380, 106, 0.75), (394, 106, 0.75), (282, 174, 0.35), (299, 174, 0.35),
           (685, 106, 0.35), (1129, 436, 0.35), (1129, 298, 0.95), (1129, 313, 0.95),
           (978, 618, 0.35), (443, 673, 0.35), (458, 673, 0.35), (632, 673, 0.35),
           (1080, 673, 0.35), (1095, 673, 0.35), (1367, 673, 1.05), (395, 673, 2.45),
           (114, 476, 0.35), (114, 1088, 0.35), (299, 1214, 0.95), (413, 1219, 0.35),
           (558, 1220, 0.35), (875, 1220, 0.35), (1221, 1220, 0.35), (1236, 1220, 0.35),
           (1785, 1220, 0.35), (497, 1148, 2.45),
           (1764, 820, 1.25), (1818, 795, 1.25), (1827, 872, 1.25),
           (1925, 674, 2.10), (2100, 674, 2.10), (2265, 674, 1.25), (2280, 674, 1.25),
           (2084, 985, 1.25), (2069, 985, 1.25), (2275, 985, 1.25), (2290, 985, 1.25),
           (2347, 840, 0.55), (2347, 855, 0.55), (2347, 979, 1.45),
           (2027, 1219, 1.25), (2243, 1219, 1.25), (2255, 1043, 0.35),
           (1453, 502, 0.75), (1468, 502, 0.85), (1395, 511, 1.35),
           (1454, 387, 0.35), (1470, 387, 0.35), (1395, 326, 0.35),
           (1718, 428, 1.35), (1704, 428, 1.35), (1742, 306, 1.65), (1378, 390, 0.55),
           (1187, 416, 0.35), (1800, 451, 0.75), (1858, 106, 0.75), (1800, 102, 2.25),
           (1817, 102, 2.45), (2139, 618, 0.35)]
for i, (px, py, z) in enumerate(SOCKETS):
    plate(f"Socket_{i}", px, py, z, "socket")

# -----------------------------------------------------------------------------
# 5) electric towel rail in the guest bathroom (P-10 电热毛巾架)
# -----------------------------------------------------------------------------
r = on_wall(1516, 360, 1.2)
if r:
    at, n = r
    side = Vector((-n.y, n.x, 0))
    for k in range(9):
        z = 0.85 + k * 0.09
        wall_box(f"Towel_rail_bar{k}", at + Vector((0, 0, z - at.z)), n, 0.50, 0.018, 0.018,
                 M_STEEL, out=0.07)
    for s_ in (-0.25, 0.25):
        p = at + side * s_ + Vector((0, 0, 1.21 - at.z))
        wall_box(f"Towel_rail_side{s_}", p, n, 0.025, 0.82, 0.025, M_STEEL, out=0.065)
        for z in (0.88, 1.55):
            wall_box(f"Towel_rail_bracket{s_}{z}", p + Vector((0, 0, z - 1.21)), n, 0.02, 0.02,
                     0.065, M_STEEL)

# -----------------------------------------------------------------------------
# 6) mirror lights (镜前灯) over the hall basin and the guest bathroom mirror
# -----------------------------------------------------------------------------
# a slim bar sitting on the top front edge of each mirror cabinet
for name, (x1, y1, x2, y2), z in (("Mirror_light_hall", (1370, 368, 1392, 490), 1.95),
                                  ("Mirror_light_bath2", (1718, 280, 1740, 435), 1.90)):
    bar = mbox(name, X(x2) - 0.035, Y(y2), X(x2) + 0.02, Y(y1), z, z + 0.025, M_METAL_BLACK, C_LAMP)
    led = mbox(name + "_led", X(x2) - 0.033, Y(y2) + 0.01, X(x2) - 0.007, Y(y1) - 0.01,
               z - 0.001, z, M_LINE_LED, C_LAMP)
    no_shadow(bar, led)
    cx, cy = (X(x2) - 0.05, (Y(y1) + Y(y2)) / 2)
    point_light(name + "_light", (cx, cy, z - 0.05), 8, 0.1)

# -----------------------------------------------------------------------------
# 7) window sill stones (窗台石): white stone on every window ledge, 3 cm proud
# -----------------------------------------------------------------------------
SILLS = [((1170, 67, 1258, 93), 1.00), ((1522, 67, 1615, 93), 1.00),
         ((1885, 67, 2120, 93), 0.60),
         ((2361, 735, 2387, 893), 1.00),
         ((82, 160, 105, 630), 0.45), ((82, 660, 105, 1238), 0.45),
         ((100, 142, 318, 165), 0.45)]
for i, (r, z) in enumerate(SILLS):
    mbox(f"Sill_stone_{i}", X(r[0]), Y(r[3]), X(r[2]), Y(r[1]), z, z + 0.02, M_STONE, C_DET)

# -----------------------------------------------------------------------------
# 8) door thresholds: stone (过门石) where the floor changes, metal strip
#    (地板扣条) between two wood floors
# -----------------------------------------------------------------------------
STONES = [(125, 636, 310, 652), (1180, 342, 1305, 362), (1542, 448, 1670, 466),
          (2050, 1238, 2205, 1262)]
for i, (x1, y1, x2, y2) in enumerate(STONES):
    mbox(f"Threshold_stone_{i}", X(x1), Y(y2), X(x2), Y(y1), 0, 0.012, M_STONE, C_DET)
for i, (x1, y1, x2, y2) in enumerate(((1148, 475, 1172, 625), (1695, 480, 1715, 625))):
    xc = (X(x1) + X(x2)) / 2
    mbox(f"Floor_strip_{i}", xc - 0.015, Y(y2), xc + 0.015, Y(y1), 0, 0.004, M_ALU, C_DET)

# -----------------------------------------------------------------------------
# 9) electric curtain tracks (P-10 电动窗帘) above the curtains
# -----------------------------------------------------------------------------
for name, (x1, y1, x2, y2) in (("Curtain_track_living", (106, 662, 118, 1232)),
                               ("Curtain_track_master", (106, 168, 128, 628)),
                               ("Curtain_track_balcony", (108, 162, 316, 174)),
                               ("Curtain_track_bed2", (1860, 94, 2150, 108))):
    zc = H
    mbox(name, X(x1), Y(y2), X(x2), Y(y1), zc - 0.035, zc - 0.001, M_WHITE, C_DET)
