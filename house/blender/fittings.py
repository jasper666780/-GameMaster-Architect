"""Step 3 of the realism plan: real details.

Door handles, hinges, panel mouldings and trims (architraves) on the doors,
window handles, shower mixers and floor drains. Shapes follow the designer's
renders (walnut doors with two panels and black lever handles, black metal
glass doors, white shower bar, stainless drains).

Run by build_home.py (STEP >= 4) after blueprint_details.py. Uses OPENINGS,
recorded by fill_opening() in build_home.py.
"""
import math

M_HANDLE_BLK = material("Handle_Black_Matt", (0.025, 0.025, 0.025), 0.32, metal=0.85)
M_WIN_HANDLE = material("Window_Handle_White", (0.90, 0.90, 0.88), 0.3)
M_CHROME = material("Chrome", (0.92, 0.92, 0.92), 0.06, metal=1.0)
M_DRAIN = material("Stainless_Brushed", (0.70, 0.70, 0.69), 0.28, metal=1.0)
M_DRAIN_SLOT = material("Drain_Slot", (0.02, 0.02, 0.02), 0.8)
M_GROOVE = material("Wood_Groove_Shadow", (0.10, 0.06, 0.035), 0.7)

FIT = []


def _w(op, u, d):
    """Opening-local (u along the wall, d across it) to world x, y."""
    if op["axis"] == "x":
        return op["start"] + u, op["mid"] + d
    return op["mid"] + d, op["start"] + u


def lbox(name, op, u1, u2, d1, d2, z1, z2, mat):
    xa, ya = _w(op, u1, d1)
    xb, yb = _w(op, u2, d2)
    o = mbox(name, xa, ya, xb, yb, z1, z2, mat, C_DET)
    FIT.append(o)
    return o


def lcyl(name, op, u, d, z, r, depth, along, mat, verts=24):
    """Cylinder; along = 'd' (out of the wall), 'u' (along the wall) or 'z'."""
    x, y = _w(op, u, d)
    across_x = op["axis"] == "y"          # for axis-y walls, d runs along world x
    if along == "z":
        rot = (0, 0, 0)
    elif (along == "d") == across_x:
        rot = (0, math.pi / 2, 0)         # cylinder along world x
    else:
        rot = (math.pi / 2, 0, 0)         # cylinder along world y
    o = cyl(name, (x, y, z), r, depth, mat, rot=rot, verts=verts)
    own(o, C_DET)
    FIT.append(o)
    return o


def inside(x, y):
    """True if (x, y) is in the flat (rooms or balcony), not outside."""
    in_main = X(318) <= x <= X(2408) and Y(1280) <= y <= Y(47)
    in_balc = X(65) <= x <= X(318) and Y(1280) <= y <= Y(125)
    return in_main or in_balc


def lever(op, tag, u, z, s, face, mat=M_HANDLE_BLK, toward=-1):
    """Lever handle on one face. face = distance of the face from the wall
    center, s = +1/-1 for the side, toward = which way the lever points (u)."""
    lcyl(tag + "_rose", op, u, s * (face + 0.004), z, 0.026, 0.008, "d", mat, 32)
    lcyl(tag + "_neck", op, u, s * (face + 0.025), z, 0.009, 0.04, "d", mat)
    a, b = sorted((u, u + toward * 0.13))
    lbox(tag + "_lever", op, a, b, s * (face + 0.040), s * (face + 0.054), z - 0.008, z + 0.008, mat)
    lcyl(tag + "_tip", op, u + toward * 0.13, s * (face + 0.047), z, 0.009, 0.016, "d", mat)


def casing(op, tag, s, mat, w=0.065, proud=0.014):
    """Architrave (door trim) around the opening on one wall face."""
    f0 = op["t"] / 2
    d1, d2 = s * f0, s * (f0 + proud)
    L, top = op["length"], op["head"]
    lbox(tag + "_cas_l", op, -w, 0.02, d1, d2, 0, top + w, mat)
    lbox(tag + "_cas_r", op, L - 0.02, L + w, d1, d2, 0, top + w, mat)
    lbox(tag + "_cas_t", op, -w, L + w, d1, d2, top - 0.02, top + w, mat)


def panels(op, tag, u1, u2, s, face, mat):
    """Two raised moulding frames on a door face (designer's walnut doors)."""
    for k, (z1, z2) in enumerate(((0.18, 0.82), (0.98, 1.92))):
        a, b = u1 + 0.11, u2 - 0.11
        d1, d2 = s * face, s * (face + 0.011)
        m = 0.028
        lbox(f"{tag}_p{k}_b", op, a, b, d1, d2, z1, z1 + m, mat)
        lbox(f"{tag}_p{k}_t", op, a, b, d1, d2, z2 - m, z2, mat)
        lbox(f"{tag}_p{k}_l", op, a, a + m, d1, d2, z1 + m, z2 - m, mat)
        lbox(f"{tag}_p{k}_r", op, b - m, b, d1, d2, z1 + m, z2 - m, mat)
        # thin shadow line inside the moulding, like a real routed groove
        g1, g2 = s * face, s * (face + 0.0008)
        lbox(f"{tag}_p{k}_gb", op, a + m, b - m, g1, g2, z1 + m, z1 + m + 0.003, M_GROOVE)
        lbox(f"{tag}_p{k}_gl", op, a + m, a + m + 0.003, g1, g2, z1 + m, z2 - m, M_GROOVE)
        lbox(f"{tag}_p{k}_gr", op, b - m - 0.003, b - m, g1, g2, z1 + m, z2 - m, M_GROOVE)


# -----------------------------------------------------------------------------
# 1) doors
# -----------------------------------------------------------------------------
F = 0.05          # frame size used by fill_opening
LEAF = 0.02       # half the leaf thickness
for op in OPENINGS:
    k, n, L = op["kind"], op["name"], op["length"]
    if k == "door_wood":
        u1, u2 = F, L - F
        for s in (-1, 1):
            panels(op, f"{n}_{'ab'[s > 0]}", u1, u2, s, LEAF, M_WOOD_DOOR)
            lever(op, f"{n}_h{'ab'[s > 0]}", u2 - 0.065, 1.0, s, LEAF)
            lcyl(f"{n}_turn{'ab'[s > 0]}", op, u2 - 0.065, s * (LEAF + 0.004), 0.90,
                 0.016, 0.008, "d", M_HANDLE_BLK)
            casing(op, f"{n}_{'ab'[s > 0]}", s, M_WOOD_DOOR)
        for z in (0.25, 1.05, 1.85):                       # hinges
            lcyl(f"{n}_hinge{z}", op, u1, LEAF + 0.002, z + 0.05, 0.007, 0.10, "z", M_HANDLE_BLK)
    elif k == "door_glass":
        for s in (-1, 1):
            lever(op, f"{n}_h{'ab'[s > 0]}", L - F - 0.025, 1.0, s, LEAF)
            casing(op, f"{n}_{'ab'[s > 0]}", s, M_BLACK, w=0.05)
        for z in (0.25, 1.05, 1.85):
            lcyl(f"{n}_hinge{z}", op, F, LEAF + 0.002, z + 0.05, 0.007, 0.10, "z", M_HANDLE_BLK)
    elif k == "door_blue":
        lw = (L - 2 * F) / 2
        dus = (-0.03, 0.03)
        if op["head"] <= DOOR_H:                      # balcony door: wide + narrow leaf
            lw = (L - 2 * F) * BALCONY_DOOR_SPLIT
            dus = (-0.06, 0.05)
        for s in (-1, 1):
            for j, du in enumerate(dus):
                lcyl(f"{n}_knob{j}{'ab'[s > 0]}", op, F + lw + du, s * (LEAF + 0.018), 1.0,
                     0.016, 0.036, "d", M_CHROME, 24)
    elif k == "door_entry":
        u = L - F - 0.08
        for s in (-1, 1):
            # smart lock body with lever (common on Chinese front doors)
            lbox(f"{n}_lock{'ab'[s > 0]}", op, u - 0.035, u + 0.035, s * LEAF,
                 s * (LEAF + 0.028), 0.88, 1.24, M_HANDLE_BLK)
            lever(op, f"{n}_h{'ab'[s > 0]}", u, 1.0, s, LEAF + 0.028, toward=-1)
        lcyl(f"{n}_peephole", op, L / 2, 0, 1.55, 0.012, 2 * LEAF + 0.01, "d", M_CHROME)
        for z in (0.25, 1.05, 1.85):
            lcyl(f"{n}_hinge{z}", op, F, LEAF + 0.002, z + 0.05, 0.009, 0.12, "z", M_HANDLE_BLK)

# -----------------------------------------------------------------------------
# 2) window handles, on the inside face of the frame
# -----------------------------------------------------------------------------
for op in OPENINGS:
    if op["kind"] != "window":
        continue
    L, n_ = op["length"], op["name"]
    xa, ya = _w(op, L / 2, 0.5)
    s = 1 if inside(xa, ya) else -1
    panes = max(1, round(L / 0.9))
    pw = L / panes
    z = min(op["sill"] + 0.5 * (op["head"] - op["sill"]), 1.45)
    for p in range(0, panes, 2):                      # every other pane opens
        u = (p + 1) * pw - 0.05 if p + 1 < panes or panes == 1 else p * pw + 0.05
        u = min(max(u, 0.07), L - 0.07)
        lbox(f"{n_}_whandle{p}_base", op, u - 0.014, u + 0.014, s * 0.04, s * 0.052,
             z - 0.035, z + 0.035, M_WIN_HANDLE)
        lbox(f"{n_}_whandle{p}_lever", op, u - 0.010, u + 0.010, s * 0.052, s * 0.066,
             z - 0.115, z + 0.010, M_WIN_HANDLE)

# -----------------------------------------------------------------------------
# 3) showers: thermostatic bar mixer with hand shower (white, like b2_12)
# -----------------------------------------------------------------------------
# wall-local helper: a = along the wall, out = distance from the wall face
def wpt(side, wall, py_or_px, a, out):
    if side == "N":                      # wall face at y = Y(wall), room at smaller y
        return X(py_or_px[0]) + a, Y(wall) - out
    return X(wall) + out, Y(py_or_px[1]) - a   # west wall face, room at larger x


def wcyl(name, side, spot, a, out, z, r, depth, along, mat, verts=32, tilt=0.0):
    x, y = wpt(side, spot[3], spot, a, out)
    if along == "out":
        rot = (math.pi / 2 + tilt, 0, 0) if side == "N" else (0, math.pi / 2 + tilt, 0)
    else:                                # along the wall
        rot = (0, math.pi / 2, 0) if side == "N" else (math.pi / 2, 0, 0)
    o = own(cyl(name, (x, y, z), r, depth, mat, rot=rot, verts=verts), C_DET)
    FIT.append(o)
    return o


def wbox(name, side, spot, a1, a2, o1, o2, z1, z2, mat):
    xa, ya = wpt(side, spot[3], spot, a1, o1)
    xb, yb = wpt(side, spot[3], spot, a2, o2)
    o = mbox(name, xa, ya, xb, yb, z1, z2, mat, C_DET)
    FIT.append(o)
    return o


for i, spot in enumerate(SHOWER_SPOTS):
    side = spot[2]
    z = 1.05
    for j, a in enumerate((-0.10, 0.10)):            # wall arms
        wcyl(f"Shower{i}_arm_{j}", side, spot, a, 0.035, z, 0.012, 0.07, "out", M_PORCELAIN, 20)
    wcyl(f"Shower{i}_mixer", side, spot, 0.0, 0.075, z, 0.024, 0.30, "wall", M_PORCELAIN)
    for j, a in enumerate((-0.165, 0.165)):
        wcyl(f"Shower{i}_knob_{j}", side, spot, a, 0.075, z, 0.031, 0.034, "wall", M_CHROME)
    # hand shower on its holder, to the side
    wbox(f"Shower{i}_holder", side, spot, 0.285, 0.315, 0.0, 0.05, 1.22, 1.26, M_PORCELAIN)
    wcyl(f"Shower{i}_hand", side, spot, 0.30, 0.06, 1.32, 0.017, 0.22, "out", M_PORCELAIN, 24,
         tilt=-math.pi / 2 + math.radians(12) * (1 if side == "N" else -1))
    wcyl(f"Shower{i}_hand_head", side, spot, 0.30, 0.08, 1.45, 0.035, 0.03, "out",
         M_PORCELAIN, 32, tilt=math.radians(-20))

# -----------------------------------------------------------------------------
# 4) floor drains: a long one in each shower, a square one by the basin
# -----------------------------------------------------------------------------
FLOOR_TOP = 0.004                            # bathroom floor tiles
for i, spot in enumerate(SHOWER_SPOTS):     # along the shower wall, 9 cm out
    side = spot[2]
    wbox(f"Drain_linear_{i}", side, spot, -0.30, 0.30, 0.06, 0.12,
         FLOOR_TOP, FLOOR_TOP + 0.0015, M_DRAIN)
    for k in range(9):
        a = -0.26 + k * 0.065
        wbox(f"Drain_linear_{i}_slot{k}", side, spot, a - 0.022, a + 0.022, 0.084, 0.096,
             FLOOR_TOP + 0.0015, FLOOR_TOP + 0.0018, M_DRAIN_SLOT)
for i, (px, py) in enumerate(((1300, 300), (1600, 405))):
    cx, cy = X(px), Y(py)
    FIT.append(mbox(f"Drain_square_{i}", cx - 0.05, cy - 0.05, cx + 0.05, cy + 0.05,
                    FLOOR_TOP, FLOOR_TOP + 0.0015, M_DRAIN, C_DET))
    for k in range(4):
        ys = cy - 0.03 + k * 0.02
        FIT.append(mbox(f"Drain_square_{i}_slot{k}", cx - 0.035, ys - 0.003, cx + 0.035,
                        ys + 0.003, FLOOR_TOP + 0.0015, FLOOR_TOP + 0.0018, M_DRAIN_SLOT, C_DET))

# round parts get smooth shading, flat faces stay crisp
bpy.ops.object.select_all(action="DESELECT")
for o in FIT:
    if o.name.endswith(("_rose", "_neck", "_tip", "_knob_0", "_knob_1", "_hand", "_hand_head",
                        "_mixer", "_peephole")) or "_hinge" in o.name or "_knob" in o.name \
            or "_turn" in o.name or "_arm_" in o.name:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
if bpy.context.selected_objects:
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
print("fittings:", len(FIT), "parts", flush=True)
