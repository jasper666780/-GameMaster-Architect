"""Step 4: loose furniture, lamps, curtains, ceiling cove light.

Places come from blueprint page P-05 (furniture plan), moved onto the P-03
pixel grid (P-03 = P-05 - (3, 7)). Looks come from the designer's renders.
These are simple copies, not the exact products.
Run from build_home.py (uses its helpers and the ones in step3_builtins.py).
"""
# flake8: noqa
import math

import bmesh
from mathutils import Vector

C_FURN = collection("Furniture")
C_LAMP = collection("Lamps")

# ---- materials -------------------------------------------------------------
def tex_fabric(name, tex, sheen=0.5, rough=0.95, bump=0.4):
    m = tex_material(name, tex, rough, bump=bump)
    m.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = sheen
    return m


# every fabric, leather and dark wood uses a texture picture (make_textures.py)
M_SOFA = tex_fabric("Sofa_Green_Boucle", "boucle_green", 0.8, bump=0.8)
M_CREAM_FAB = tex_fabric("Chair_Cream_Boucle", "boucle_cream", 0.6, bump=0.8)
M_SHEET = tex_fabric("Bed_Sheet_Cotton", "cotton", 0.3, bump=0.2)
M_THROW = tex_fabric("Throw_Yellow_Knit", "throw_yellow", 0.4, bump=0.6)
M_RUG = tex_fabric("Rug_Wool", "rug_weave", 0.3, 1.0, bump=0.6)
M_LEATHER = tex_fabric("Seat_Black_Leather", "leather_black", 0.0, 0.45, bump=0.15)
M_TAN = tex_fabric("Tan_Leather", "leather_tan", 0.0, 0.5, bump=0.15)
M_WHITE = material("White_Paint", (0.80, 0.79, 0.76), 0.4)
M_DARK_WALNUT = tex_material("Dark_Walnut", "walnut_dark", 0.45, bump=0.05)
M_METAL_BLACK = material("Black_Metal", (0.02, 0.02, 0.02), 0.35, metal=0.8)
M_SHEER = tex_fabric("Curtain_Sheer", "linen_sheer", 0.2, 0.9, bump=0.1)
M_SHEER.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.45
M_LINEN = tex_fabric("Curtain_Linen_Beige", "linen_beige", 0.3, bump=0.3)
M_CORK = material("Cork", (0.45, 0.28, 0.12), 0.9)
M_SCREEN = material("Projector_Screen", (0.85, 0.85, 0.85), 0.7)
M_PAPER = tex_material("Lamp_Paper", "rice_paper", 0.8, emit=0.5)
M_SHADE_GLOW = material("Lamp_Glow", (1.0, 0.9, 0.75), 0.5,
                        emit=((1.0, 0.75, 0.45), 8.0))
M_COVE = material("Cove_LED", (1.0, 0.85, 0.6), 0.5, emit=((1.0, 0.55, 0.25), 4.0))
M_LINE_LED = material("Line_LED", (1.0, 0.95, 0.9), 0.5, emit=((1.0, 0.88, 0.72), 12.0))
M_RED = material("Lamp_Red_Glass", (0.45, 0.04, 0.02), 0.15)


# ---- small helpers -----------------------------------------------------------
def own(o, coll):
    for c in o.users_collection:
        c.objects.unlink(o)
    coll.objects.link(o)
    return o


def P(px, py):
    return X(px), Y(py)


def cbox(name, cx, cy, z1, sx, sy, sz, mat, coll=C_FURN, bevel=0.0):
    """Box by center (meters), size and bottom height."""
    o = mbox(name, cx - sx / 2, cy - sy / 2, cx + sx / 2, cy + sy / 2, z1, z1 + sz, mat, coll)
    if bevel:
        rounded(o, bevel, 3)
    return o


def ccyl(name, cx, cy, z1, r, h, mat, coll=C_FURN, verts=40, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h,
                                            location=(cx, cy, z1 + h / 2))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h,
                                        location=(cx, cy, z1 + h / 2))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    return own(o, coll)


def sphere(name, c, r, mat, coll=C_FURN, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=c)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return own(o, coll)


def join(name, objs, loc=(0, 0, 0), rot_z=0.0):
    """Join parts built around (0,0) into one object, then move/turn it."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    # bake every part's position into its mesh first, so joining moves nothing
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    o.rotation_euler.z = rot_z
    o.location = (loc[0], loc[1], 0)
    bpy.ops.object.transform_apply(location=False, rotation=True)
    return o


def point_light(name, loc, watts, size=0.05, color=(1.0, 0.78, 0.5)):
    bpy.ops.object.light_add(type="POINT", location=loc)
    L = bpy.context.active_object
    L.name = name
    L.data.energy = watts
    L.data.color = color
    L.data.shadow_soft_size = size
    L.visible_glossy = False
    return own(L, C_LAMP)


def no_shadow(*objs):
    for o in objs:
        o.visible_shadow = False


def face_to(px, py, tx, ty):
    """Turn angle so local +Y points from (px,py) toward (tx,ty) (pixels)."""
    dx, dy = X(tx) - X(px), Y(ty) - Y(py)
    return math.atan2(dy, dx) - math.pi / 2


# =============================================================================
# LIVING ROOM
# =============================================================================
# sofa 2800 x 950, back against the bedroom wall (P-05)
sx1, sx2, sf, sb = X(534), X(1009), Y(815), Y(655)
W_ = sx2 - sx1
arm = 0.20
parts = [cbox("arm_l", sx1 + arm / 2, (sf + sb) / 2, 0, arm, sb - sf, 0.56, M_SOFA, bevel=0.07),
         cbox("arm_r", sx2 - arm / 2, (sf + sb) / 2, 0, arm, sb - sf, 0.56, M_SOFA, bevel=0.07),
         cbox("back", (sx1 + sx2) / 2, sb - 0.11, 0, W_ - 2 * arm, 0.20, 0.52, M_SOFA, bevel=0.05),
         cbox("base", (sx1 + sx2) / 2, (sf + sb) / 2, 0.0, W_ - 2 * arm, sb - sf - 0.05, 0.12,
              M_SOFA, bevel=0.02)]
# (the soft seat and back cushions are made in lived_in.py: squashed, not perfect)
join("Sofa", parts)
SOFA = (sx1, sx2, sf, sb, arm)

# round side tables (450) at both ends of the sofa
for i, (px, py) in enumerate(((417, 714), (1087, 732))):
    cx, cy = P(px, py)
    t = [ccyl("top", cx, cy, 0.52, 0.225, 0.03, M_WOOD_DOOR),
         ccyl("leg", cx, cy, 0.03, 0.07 if i else 0.05, 0.49, M_WOOD_DOOR),
         ccyl("foot", cx, cy, 0.0, 0.17, 0.03, M_WOOD_DOOR)]
    join(f"Side_table_{i}", t)


def lounge_chair(name, px, py, tx, ty, body, cushion=None):
    p = [cbox("seat", 0, 0.02, 0, 0.62, 0.66, 0.42, body, bevel=0.12),
         cbox("back", 0, -0.30, 0, 0.82, 0.22, 0.74, body, bevel=0.10),
         cbox("arm_l", -0.34, 0.0, 0, 0.16, 0.78, 0.60, body, bevel=0.07),
         cbox("arm_r", 0.34, 0.0, 0, 0.16, 0.78, 0.60, body, bevel=0.07)]
    if cushion:
        p.append(cbox("pillow", 0, -0.14, 0.42, 0.46, 0.12, 0.30, cushion, bevel=0.05))
    return join(name, p, P(px, py), face_to(px, py, tx, ty))


lounge_chair("Lounge_chair", 437, 918, 780, 980, M_CREAM_FAB, M_SOFA)
lounge_chair("Balcony_chair", 214, 273, 330, 420, M_TAN)

# floor lamp between the chair and the sofa (render b2-11)
fx, fy = P(395, 690)
fl = [ccyl("base", fx, fy, 0, 0.14, 0.03, M_DARK_WALNUT),
      ccyl("stem", fx, fy, 0.03, 0.09, 1.20, M_DARK_WALNUT, r2=0.02)]
join("Floor_lamp", fl)
shade = ccyl("Floor_lamp_shade", fx, fy, 1.25, 0.21, 0.32, M_PAPER, C_LAMP, verts=48)
no_shadow(shade)
point_light("Floor_lamp_light", (fx, fy, 1.40), 14, 0.19)

# rug in front of the sofa
mbox("Rug", X(505), Y(1150), X(1045), Y(830), 0.001, 0.013, M_RUG, C_FURN)

# paper lantern over the living room
lx, ly = P(770, 946)          # P-09 living room pendant
LZ = 2.05                     # bottom at 1.80 m: you can walk under it (render b2-11)
lan = sphere("Lantern", (lx, ly, LZ), 0.27, M_PAPER, C_LAMP, scale=(1, 1, 0.92))
no_shadow(lan)
ccyl("Lantern_cord", lx, ly, LZ + 0.24, 0.004, H - LZ - 0.24, M_METAL_BLACK, C_LAMP)
point_light("Lantern_light", (lx, ly, LZ), 28, 0.24)

# tall column air conditioner beside the bookcase (render b3-01)
ax, ay = P(418, 1193)
acp = [ccyl("ac", ax, ay, 0, 0.19, 1.75, M_LAQ, verts=48),
       cbox("grill", ax, ay + 0.17, 0.55, 0.16, 0.06, 0.95, M_STEEL)]
join("Column_AC", acp)

# projector screen (P-10 投影幕布): pulled down in front of the bookcase, showing
# a picture (CC0 photo "Alps Field" from Poly Haven), with the projector on the ceiling.
SY1, SY2 = Y(1166), Y(1158)                  # just in front of the bookcase
SX1, SX2 = X(566), X(1034)                   # 2.76 m wide, like a 120 inch screen
mbox("Screen_case", SX1 - 0.04, SY1, SX2 + 0.04, SY2, H - 0.09, H, M_WHITE, C_FURN)
IMG_W = SX2 - SX1 - 0.08
IMG_H = IMG_W * 9 / 16
Z_IMG_TOP = H - 0.09 - 0.22                  # black drop above the picture
SCREEN_BOT = Z_IMG_TOP - IMG_H - 0.05
mbox("Screen_cloth", SX1, (SY1 + SY2) / 2 - 0.001, SX2, (SY1 + SY2) / 2 + 0.001,
     SCREEN_BOT, H - 0.09, M_SCREEN, C_FURN)
mbox("Screen_drop_black", SX1, (SY1 + SY2) / 2 + 0.001, SX2, (SY1 + SY2) / 2 + 0.0015,
     Z_IMG_TOP, H - 0.09, M_METAL_BLACK, C_FURN)
mbox("Screen_bottom_bar", SX1 - 0.01, (SY1 + SY2) / 2 - 0.008, SX2 + 0.01, (SY1 + SY2) / 2 + 0.008,
     SCREEN_BOT - 0.02, SCREEN_BOT, M_METAL_BLACK, C_FURN)

M_PROJ_IMG = bpy.data.materials.new("Projected_Picture")
M_PROJ_IMG.use_nodes = True
_nt = M_PROJ_IMG.node_tree
_b = _nt.nodes["Principled BSDF"]
_img = _nt.nodes.new("ShaderNodeTexImage")
_img.image = bpy.data.images.load(os.path.join(TEX, "projector_image.jpg"), check_existing=True)
_nt.links.new(_img.outputs["Color"], _b.inputs["Base Color"])
_nt.links.new(_img.outputs["Color"], _b.inputs["Emission Color"])
_b.inputs["Emission Strength"].default_value = 1.4
_b.inputs["Roughness"].default_value = 0.8
bpy.ops.mesh.primitive_plane_add(size=1, location=((SX1 + SX2) / 2, (SY1 + SY2) / 2 + 0.0018,
                                                   Z_IMG_TOP - IMG_H / 2),
                                 rotation=(math.pi / 2, 0, math.pi))
_pic = bpy.context.active_object
_pic.name = "Screen_picture"
_pic.scale = (IMG_W, IMG_H, 1)
bpy.ops.object.transform_apply(scale=True)
_pic.data.materials.append(M_PROJ_IMG)
_pic["keep_uv"] = True                       # its picture must not be re-mapped
own(_pic, C_FURN)

# ceiling projector behind the sofa, lens toward the screen
PJX, PJY = P(800, 725)
ccyl("Projector_rod", PJX, PJY, H - 0.25, 0.012, 0.25, M_METAL_BLACK, C_FURN)
cbox("Projector_mount", PJX, PJY, H - 0.27, 0.12, 0.12, 0.02, M_METAL_BLACK, C_FURN)
cbox("Projector", PJX, PJY, H - 0.39, 0.32, 0.26, 0.11, M_WHITE, C_FURN, bevel=0.015)
_lens = cyl("Projector_lens", (PJX + 0.07, PJY - 0.13, H - 0.335), 0.035, 0.02, M_METAL_BLACK,
            rot=(math.pi / 2, 0, 0))
own(_lens, C_FURN)

# =============================================================================
# LOWERED CEILING, exactly as the hatched areas on P-08 (顶面装饰图)
# =============================================================================
DROP = 0.10                    # plasterboard drop (石膏板吊顶)
Z_DROP = H - DROP
DROPS = [(365, 656, 2366, 714), (365, 1174, 2366, 1238),     # living/dining frame,
         (365, 714, 424, 1174), (1716, 714, 2366, 1174),     # runs on over kitchen + entry
         (365, 531, 759, 637),                               # over master wardrobes
         (1168, 361, 1414, 637), (1435, 467, 1695, 637),     # hall 1, hall 2
         (2266, 88, 2366, 637)]                              # over bedroom 2 wardrobe
cove = []
for i, r in enumerate(DROPS):
    cove.append(box(f"Cove_{i}", *r, Z_DROP, H - 0.001, M_CEIL, C_FLOOR))
# warm LED hidden along the edge of the raised middle (living + dining)
IX1, IY1, IX2, IY2 = X(424), Y(1174), X(1716), Y(714)
e, z1, z2 = 0.008, H - 0.03, H - 0.012
cove += [mbox("Cove_led_n", IX1, IY2 - e, IX2, IY2, z1, z2, M_COVE, C_LAMP),
         mbox("Cove_led_s", IX1, IY1, IX2, IY1 + e, z1, z2, M_COVE, C_LAMP),
         mbox("Cove_led_w", IX1, IY1, IX1 + e, IY2, z1, z2, M_COVE, C_LAMP),
         mbox("Cove_led_e", IX2 - e, IY1, IX2, IY2, z1, z2, M_COVE, C_LAMP)]


def ceiling_z(px, py):
    """Height of the ceiling surface above a plan point."""
    if any(a <= px <= c and b <= py <= d for a, b, c, d in DROPS):
        return Z_DROP
    if any(a <= px <= c and b <= py <= d for (a, b, c, d), _ in BATHS):
        return H - 0.02
    return H


ceilings += cove

# =============================================================================
# DINING
# =============================================================================
tx1, tx2, ty1, ty2 = X(1332), X(1537), Y(1013), Y(878)
tbl = [mbox("top", tx1, ty1, tx2, ty2, 0.72, 0.75, M_WOOD_DOOR, C_FURN)]
for i, (lx_, ly_) in enumerate(((tx1 + 0.08, ty1 + 0.08), (tx2 - 0.08, ty1 + 0.08),
                                (tx1 + 0.08, ty2 - 0.08), (tx2 - 0.08, ty2 - 0.08))):
    tbl.append(ccyl(f"leg{i}", lx_, ly_, 0, 0.022, 0.72, M_WOOD_DOOR, verts=16, r2=0.03))
tbl.append(mbox("apron", tx1 + 0.08, ty1 + 0.08, tx2 - 0.08, ty2 - 0.08, 0.64, 0.72,
                M_WOOD_DOOR, C_FURN))
join("Dining_table", tbl)


def chair(name, px, py, facing_deg):
    p = []
    for i, (cx, cy) in enumerate(((-0.19, 0.17), (0.19, 0.17), (-0.19, -0.18), (0.19, -0.18))):
        h = 0.80 if cy < 0 else 0.44
        p.append(cbox(f"leg{i}", cx, cy, 0, 0.032, 0.032, h, M_WOOD_DOOR))
    p.append(cbox("frame", 0, 0, 0.40, 0.42, 0.40, 0.04, M_WOOD_DOOR))
    p.append(cbox("seat", 0, 0.01, 0.44, 0.42, 0.40, 0.04, M_LEATHER, bevel=0.012))
    p.append(cbox("backrest", 0, -0.20, 0.56, 0.42, 0.022, 0.22, M_WOOD_DOOR, bevel=0.006))
    return join(name, p, P(px, py), math.radians(facing_deg))


chair("Chair_0", 1382, 843, 180)
chair("Chair_1", 1485, 843, 180)
chair("Chair_2", 1382, 1050, 0)
chair("Chair_3", 1485, 1050, 0)

# layered pendant over the table (render b2-09)
px_, py_ = P(1435, 946)
pend = [ccyl("Pendant_top", px_, py_, 1.73, 0.12, 0.07, M_WHITE, C_LAMP, r2=0.06),
        ccyl("Pendant_mid", px_, py_, 1.64, 0.20, 0.06, M_SHADE_GLOW, C_LAMP, r2=0.11),
        ccyl("Pendant_low", px_, py_, 1.56, 0.29, 0.05, M_WHITE, C_LAMP, r2=0.18)]
no_shadow(*pend)
ccyl("Pendant_cord", px_, py_, 1.80, 0.003, H - 1.80, M_METAL_BLACK, C_LAMP)
point_light("Pendant_light", (px_, py_, 1.58), 25, 0.15)

# walnut sideboard between the arches (P-05: 1000 x 350)
cabinet("Sideboard", (1350, 655, 1519, 713), "S", 0, 1.0, 1,
        [(0.25, "drawer"), (0.50, "drawer"), (0.75, "drawer"), (1.0, "drawer")],
        body=M_WOOD_DOOR, front=M_WOOD_DOOR, grooves=True)
own(bpy.data.objects["Sideboard"], C_FURN)
lx_, ly_ = P(1495, 690)
ccyl("Table_lamp_base", lx_, ly_, 1.0, 0.05, 0.10, M_RED, C_LAMP)
tl = ccyl("Table_lamp_shade", lx_, ly_, 1.10, 0.07, 0.14, M_PAPER, C_LAMP, r2=0.06)
no_shadow(tl)
point_light("Table_lamp_light", (lx_, ly_, 1.17), 6, 0.03)

# two bar stools at the breakfast bar
for i, py in enumerate((900, 990)):
    cx, cy = P(1690, py)
    st = [ccyl("seat", cx, cy, 0.64, 0.17, 0.04, M_WOOD_DOOR)]
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        st.append(ccyl(f"leg{k}", cx + 0.12 * math.cos(a), cy + 0.12 * math.sin(a), 0,
                       0.009, 0.64, M_METAL_BLACK, verts=12))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.14, minor_radius=0.006,
                                     location=(cx, cy, 0.25))
    ring = bpy.context.active_object
    ring.data.materials.append(M_METAL_BLACK)
    st.append(own(ring, C_FURN))
    join(f"Bar_stool_{i}", st)

# =============================================================================
# BEDS
# =============================================================================
def bed(name, rect, head, frame=M_DARK_WALNUT, base_h=0.38, mat_h=0.22, board_h=1.05,
        throw=True):
    """Bed in pixel rect; head = side of the headboard ('N', 'E', 'W')."""
    x1, y1, x2, y2 = X(rect[0]), Y(rect[3]), X(rect[2]), Y(rect[1])
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    if head == "N":
        W, L, rot = x2 - x1, y2 - y1, 0.0
    elif head == "E":
        W, L, rot = y2 - y1, x2 - x1, -math.pi / 2
    else:
        W, L, rot = y2 - y1, x2 - x1, math.pi / 2
    # built facing +Y = head
    p = [cbox("base", 0, -0.04, 0, W, L - 0.08, base_h, frame, bevel=0.01),
         cbox("board", 0, L / 2 - 0.04, 0, W, 0.08, board_h, frame, bevel=0.025),
         cbox("mattress", 0, -0.05, base_h, W - 0.06, L - 0.16, mat_h, M_SHEET, bevel=0.05)]
    top = base_h + mat_h
    # pillows, duvet and throw are made in lived_in.py (soft, real cloth)
    BEDS.append(dict(name=name, cx=cx, cy=cy, W=W, L=L, rot=rot, top=top, throw=throw))
    return join(name, p, (cx, cy), rot)


BEDS = []


bed("Bed_master", (422, 90, 737, 435), "N")                     # 1850 x 2050
bed("Bed_kids", (809, 90, 1147, 275), "E", frame=M_WOOD_DOOR,   # 2000 x 1100
    base_h=0.30, mat_h=0.20, board_h=0.75, throw=False)
bed("Bed_2", (1784, 123, 2147, 393), "W", frame=M_WOOD_DOOR)    # 2150 x 1600

# bedroom 2: night table and low white dresser with walnut top
cabinet("Night_table", (1784, 398, 1870, 466), "N", 0, 0.50, 1, [(0.5, "drawer")],
        body=M_WOOD_DOOR, front=M_WOOD_DOOR, grooves=True)
cabinet("Dresser_bed2", (1969, 578, 2122, 635), "N", 0, 0.72, 2,
        [(0.36, "drawer"), (0.72, "drawer")], grooves=True)
counter("Dresser_bed2_top", (1969, 578, 2122, 635), 0.72, "N", thick=0.03, mat=M_WOOD_DOOR)

# kids room: desk, chair, walnut chest of drawers, shelves and pegboard
dx1, dx2, dy1, dy2 = X(1047), X(1146), Y(453), Y(283)
desk = [mbox("top", dx1, dy1, dx2, dy2, 0.72, 0.75, M_WOOD_DOOR, C_FURN)]
for i, (lx_, ly_) in enumerate(((dx1 + 0.04, dy1 + 0.04), (dx1 + 0.04, dy2 - 0.04),
                                (dx2 - 0.04, dy1 + 0.04), (dx2 - 0.04, dy2 - 0.04))):
    desk.append(cbox(f"leg{i}", lx_, ly_, 0, 0.04, 0.04, 0.72, M_WHITE))
join("Kids_desk", desk)
cx, cy = P(1000, 368)
kc = [ccyl("foot", cx, cy, 0.03, 0.28, 0.03, M_WHITE, verts=5),
      ccyl("pole", cx, cy, 0.06, 0.03, 0.36, M_WHITE),
      cbox("seat", cx, cy, 0.42, 0.44, 0.44, 0.07, M_SOFA, bevel=0.03),
      cbox("back", cx - 0.22, cy, 0.55, 0.05, 0.42, 0.38, M_WHITE, bevel=0.02)]
join("Kids_chair", kc)
cabinet("Kids_chest", (787, 570, 955, 635), "N", 0, 1.05, 1,
        [(0.21, "drawer"), (0.42, "drawer"), (0.63, "drawer"), (0.84, "drawer"),
         (1.05, "drawer")], body=M_WOOD_DOOR, front=M_WOOD_DOOR, grooves=True)
for i, z in enumerate((1.30, 1.62)):
    mbox(f"Kids_shelf{i}", X(1105), Y(450), X(1147), Y(290), z, z + 0.025, M_WOOD_DOOR, C_FURN)
mbox("Pegboard", X(1144), Y(440), X(1147), Y(300), 0.88, 1.22, M_WHITE, C_FURN)

# =============================================================================
# LAMPS IN BEDROOMS + AIR CONDITIONERS + CEILING FAN
# =============================================================================
def ceiling_lamp(name, px, py, r=0.28):
    cx, cy = P(px, py)
    ring = ccyl(name + "_ring", cx, cy, H - 0.07, r, 0.07, M_WOOD_DOOR, C_LAMP, verts=48)
    glow = ccyl(name + "_glow", cx, cy, H - 0.075, r - 0.06, 0.01, M_SHADE_GLOW, C_LAMP, verts=48)
    no_shadow(ring, glow)
    point_light(name + "_light", (cx, cy, H - 0.20), 20, 0.25)


ceiling_lamp("Lamp_master", 571, 309)      # P-09 吸顶灯 positions
ceiling_lamp("Lamp_bed2", 2023, 384)
ceiling_lamp("Lamp_balcony_n", 220, 409, 0.18)
ceiling_lamp("Lamp_balcony_s", 220, 951, 0.18)


def sconce(name, x, y, z, nx, ny):
    """Wall lamp; (nx, ny) points away from the wall."""
    plate = cbox(name + "_plate", x, y, z + 0.08, 0.06 if nx == 0 else 0.02,
                 0.06 if ny == 0 else 0.02, 0.10, M_WOOD_DOOR, C_LAMP)
    arm_ = cbox(name + "_arm", x + nx * 0.07, y + ny * 0.07, z + 0.12, 0.015 + abs(nx) * 0.12,
                0.015 + abs(ny) * 0.12, 0.015, M_BRASS, C_LAMP)
    glob = sphere(name + "_glass", (x + nx * 0.14, y + ny * 0.14, z), 0.07, M_SHADE_GLOW, C_LAMP,
                  scale=(1, 1, 0.75))
    no_shadow(plate, arm_, glob)
    point_light(name + "_light", (x + nx * 0.14, y + ny * 0.14, z - 0.02), 8, 0.05)


sconce("Sconce_master", X(398), Y(88), 1.45, 0, -1)
sconce("Sconce_bed2", X(1785), Y(430), 1.40, 1, 0)


def wall_ac(name, x1, y1, x2, y2, z1):
    o = mbox(name, x1, y1, x2, y2, z1, z1 + 0.30, M_LAQ, C_FURN)
    rounded(o, 0.05)


wall_ac("AC_master", X(372), Y(125), X(562), Y(89), 2.02)
wall_ac("AC_bed2", X(1786), Y(283), X(1822), Y(133), 2.05)

# kids room: ceiling fan with a light (render b2-01)
fx, fy = P(974, 362)
fan = [ccyl("rod", fx, fy, H - 0.30, 0.012, 0.30, M_DARK_WALNUT),
       ccyl("hub", fx, fy, H - 0.40, 0.11, 0.12, M_DARK_WALNUT)]
for k in range(5):
    a = k * 2 * math.pi / 5
    b = cbox(f"blade{k}", 0, 0, 0, 0.12, 0.55, 0.012, M_WOOD_DOOR)
    b.location = (0, 0.37, 0)
    bpy.ops.object.select_all(action="DESELECT")
    b.select_set(True)
    bpy.context.view_layer.objects.active = b
    bpy.ops.object.transform_apply(location=True)
    b.rotation_euler.z = a
    b.location = (fx, fy, H - 0.33)
    bpy.ops.object.transform_apply(location=True, rotation=True)
    fan.append(b)
fan_o = join("Ceiling_fan", fan)
own(fan_o, C_LAMP)
dome = sphere("Fan_light", (fx, fy, H - 0.42), 0.11, M_SHADE_GLOW, C_LAMP, scale=(1, 1, 0.6))
no_shadow(fan_o, dome)
point_light("Fan_light_point", (fx, fy, H - 0.50), 20, 0.2)

# entry: small bench under the walnut shelf
bx, by = P(2138, 1049)
bn = [cbox("seat", bx, by, 0.42, 0.45, 0.25, 0.03, M_WOOD_DOOR, bevel=0.005)]
for i, (dx, dy) in enumerate(((-0.19, -0.09), (0.19, -0.09), (-0.19, 0.09), (0.19, 0.09))):
    bn.append(cbox(f"leg{i}", bx + dx, by + dy, 0, 0.03, 0.03, 0.42, M_WHITE))
join("Entry_bench", bn)

# =============================================================================
# CURTAINS (sheer white, with beige linen in the bedrooms)
# =============================================================================
def curtain(name, a, b, fixed, axis, mat, z1=0.02, z2=H - 0.03, amp=0.03, wave=0.16):
    """Wavy curtain from a to b (meters) along axis, at `fixed` on the other axis."""
    bm = bmesh.new()
    n = max(8, int(abs(b - a) / wave * 8))
    rows = []
    for zi, z in enumerate((z1, z2)):
        row = []
        for i in range(n + 1):
            s = a + (b - a) * i / n
            d = s - a
            # folds are not all the same: depth and spacing change along the curtain,
            # and the bottom hangs a little differently from the top
            ph = 2 * math.pi * d / wave + 0.9 * math.sin(d * 2.3 + len(name))
            amp_i = amp * (0.6 + 0.4 * math.sin(d * 3.1 + len(name) * 0.7) ** 2
                           + (0.25 if zi == 0 else 0.0))
            off = amp_i * math.sin(ph + (0.35 * math.sin(d * 5.0) if zi == 0 else 0.0))
            z_ = z + (0.012 * math.sin(d * 7.0 + 1.0) if zi == 0 else 0.0)
            co = (s, fixed + off, z_) if axis == "x" else (fixed + off, s, z_)
            row.append(bm.verts.new(co))
        rows.append(row)
    for i in range(n):
        bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    C_FURN.objects.link(o)
    for p in o.data.polygons:
        p.use_smooth = True
    mod = o.modifiers.new("thick", "SOLIDIFY")
    mod.thickness = 0.004
    return o


# living room + balcony window (west), master bedroom part, balcony north
curtain("Sheer_living", Y(1232), Y(662), X(112), "y", M_SHEER)
curtain("Sheer_master", Y(628), Y(168), X(112), "y", M_SHEER)
curtain("Linen_master", Y(628), Y(560), X(122), "y", M_LINEN, amp=0.05, wave=0.2)
curtain("Sheer_balcony_n", X(108), X(316), Y(168), "x", M_SHEER)
# bedroom 2 window (north)
curtain("Sheer_bed2", X(1878), X(2128), Y(97), "x", M_SHEER)
curtain("Linen_bed2_l", X(1860), X(1905), Y(105), "x", M_LINEN, amp=0.05, wave=0.2)
curtain("Linen_bed2_r", X(2100), X(2150), Y(105), "x", M_LINEN, amp=0.05, wave=0.2)


# smooth shading on soft, round things (keeps sharp box edges sharp)
bpy.ops.object.select_all(action="DESELECT")
for o in list(C_FURN.objects) + list(C_LAMP.objects):
    if o.type == "MESH":
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
bpy.ops.object.select_all(action="DESELECT")
