"""Make the home look lived in: a tidy family, but people really live here.

Run by build_home.py after step 4 and blueprint_details.py.
  1. soft things are squashed: sofa cushions with a sitting dent, puffy pillows
  2. real cloth (Blender cloth simulation): duvets, throws, towels, a cardigan
  3. nothing lined up perfectly: chairs, stools, rug turned a little
  4. everyday things in every room (cups, books, shoes, toys, kettle...)
  5. plants
  6. no razor-sharp edges, and small marks / colour changes on every surface
"""
import random

import bmesh
from mathutils import Matrix, Vector, noise

RNG = random.Random(11)
FLOORS = [bpy.data.objects[n] for n in ("Floor", "Floor_balcony")]
C_LIFE = collection("Lived_In")
scene = bpy.context.scene


# =============================================================================
# materials for the new things
# =============================================================================
def tint(mat, rgb):
    """Multiply a texture material by a colour."""
    nt = mat.node_tree
    b = nt.nodes["Principled BSDF"]
    link = b.inputs["Base Color"].links[0]
    vm = nt.nodes.new("ShaderNodeVectorMath")
    vm.operation = "MULTIPLY"
    vm.inputs[1].default_value = rgb
    nt.links.new(link.from_socket, vm.inputs[0])
    nt.links.new(vm.outputs[0], b.inputs["Base Color"])
    return mat


M_TOWEL_W = tint(tex_fabric("Towel_White", "boucle_cream", 0.5, 1.0, bump=0.9), (1.08, 1.08, 1.08))
M_TOWEL_G = tint(tex_fabric("Towel_Sage", "boucle_cream", 0.5, 1.0, bump=0.9), (0.72, 0.82, 0.68))
M_MAT = tint(tex_fabric("Bath_Mat_Grey", "rug_weave", 0.3, 1.0, bump=0.8), (0.75, 0.75, 0.75))
M_DUVET = tint(tex_fabric("Duvet_Linen_Oat", "linen_beige", 0.3, 0.95, bump=0.35), (1.05, 1.03, 1.0))
M_DUVET_2 = tint(tex_fabric("Duvet_Linen_Sage", "linen_beige", 0.3, 0.95, bump=0.35), (0.86, 0.97, 0.84))
M_DUVET_KIDS = tint(tex_fabric("Duvet_Kids_Blue", "cotton", 0.3, 0.95, bump=0.25), (0.48, 0.62, 0.85))
M_PILLOW = tex_fabric("Pillow_Cotton", "cotton", 0.3, 0.95, bump=0.2)
M_KNIT = tint(tex_fabric("Cardigan_Knit", "throw_yellow", 0.4, 1.0, bump=0.7), (0.55, 0.62, 0.75))
M_FELT = tint(tex_fabric("Slipper_Felt", "rug_weave", 0.2, 1.0, bump=0.5), (0.55, 0.55, 0.55))
M_CANVAS = tint(tex_fabric("Bag_Canvas", "linen_beige", 0.2, 0.9, bump=0.5), (0.95, 0.9, 0.8))
M_NYLON = material("Bag_Nylon_Blue", (0.10, 0.20, 0.42), 0.55)
M_PLUSH = tint(tex_fabric("Plush_Brown", "boucle_cream", 0.8, 1.0, bump=1.0), (0.62, 0.45, 0.30))
M_CERAMIC = [material("Mug_White", (0.85, 0.84, 0.80), 0.12),
             material("Mug_Sage", (0.45, 0.55, 0.45), 0.2),
             material("Mug_Rust", (0.62, 0.30, 0.16), 0.25)]
M_COFFEE = material("Coffee", (0.07, 0.035, 0.015), 0.05)
M_CLEAR = material("Clear_Glass", (0.95, 0.97, 0.97), 0.01, transmission=1.0)
M_WATER = material("Water", (0.9, 0.95, 1.0), 0.0, transmission=1.0)
M_TERRA = material("Terracotta", (0.55, 0.28, 0.17), 0.8)
M_POT_W = material("Pot_White_Matte", (0.80, 0.79, 0.75), 0.7)
M_SOIL = material("Soil", (0.08, 0.055, 0.04), 1.0)
M_LEAF = material("Leaf_Green", (0.07, 0.20, 0.06), 0.45)
M_LEAF_L = material("Leaf_Light_Green", (0.18, 0.33, 0.10), 0.5)
M_STEM = material("Stem_Brown", (0.20, 0.14, 0.08), 0.8)
M_EUCA = material("Eucalyptus", (0.30, 0.40, 0.36), 0.6)
M_PAGES = material("Book_Pages", (0.84, 0.80, 0.70), 0.8)
BOOK_COLORS = [(0.50, 0.16, 0.11), (0.11, 0.19, 0.32), (0.72, 0.64, 0.50), (0.18, 0.32, 0.22),
               (0.82, 0.79, 0.71), (0.42, 0.35, 0.28), (0.60, 0.42, 0.18), (0.12, 0.12, 0.12),
               (0.66, 0.24, 0.24), (0.35, 0.45, 0.52), (0.88, 0.70, 0.35)]
M_BOOKS = [material(f"Book_Cover_{i}", c, 0.55) for i, c in enumerate(BOOK_COLORS)]
M_PLASTIC_BLK = material("Plastic_Black", (0.02, 0.02, 0.022), 0.35)
M_SCREEN_GL = material("Phone_Screen", (0.005, 0.005, 0.008), 0.03)
M_ORANGE = material("Orange", (0.80, 0.30, 0.03), 0.35)
M_APPLE = material("Apple", (0.55, 0.06, 0.04), 0.3)
M_LEMON = material("Lemon", (0.85, 0.70, 0.10), 0.35)
M_OIL = material("Oil_Bottle", (0.75, 0.55, 0.15), 0.05, transmission=0.85)
M_SOY = material("Soy_Bottle", (0.04, 0.02, 0.01), 0.05)
M_SOAP = material("Soap_Bottle", (0.90, 0.90, 0.88), 0.3)
M_AMBER = material("Amber_Bottle", (0.35, 0.14, 0.03), 0.08)
M_PHOTO = material("Photo_Print", (0.55, 0.52, 0.46), 0.5)
M_RED_TOY = material("Toy_Red", (0.70, 0.08, 0.06), 0.4)
M_YEL_TOY = material("Toy_Yellow", (0.85, 0.62, 0.08), 0.4)
M_BLU_TOY = material("Toy_Blue", (0.10, 0.30, 0.60), 0.4)
M_SHOE_W = material("Sneaker_White", (0.80, 0.79, 0.76), 0.6)
M_SOLE = material("Sole_Grey", (0.35, 0.34, 0.32), 0.8)
M_SHOE_B = tex_fabric("Loafer_Leather", "leather_black", 0.0, 0.4, bump=0.15)
M_KEYS = material("Keys_Metal", (0.70, 0.66, 0.55), 0.25, metal=1.0)
M_PAPER_W = material("Notebook_Paper", (0.88, 0.87, 0.83), 0.7)


# =============================================================================
# helpers
# =============================================================================
def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def place(o, loc, rot=(0, 0, 0)):
    o.rotation_euler = rot
    o.location = loc
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def smooth(o):
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def soft(name, loc, size, mat, rot=(0, 0, 0), bevel=0.04, puff=0.0, pinch=0.0,
         dents=(), wobble=0.004, sag=0.0, coll=None, subdiv=2):
    """A soft, slightly imperfect rounded box.

    loc  = where the bottom centre goes; size = (x, y, z) in meters.
    puff = how much the top bulges up; pinch = how thin the edges get (pillows);
    dents = [(x, y, radius, depth)] in local meters (a dent where someone sat);
    wobble = random unevenness; sag = middle sinks a little.
    """
    sx, sy, sz = size
    o = cbox(name, 0, 0, 0, sx, sy, sz, mat, coll or C_LIFE)
    b = min(bevel, min(sx, sy, sz) / 2 - 0.002)
    if b > 0.002:
        rounded(o, b, 3)
    if subdiv:
        m = o.modifiers.new("ss", "SUBSURF")
        m.levels = subdiv
        apply_mods(o)
    seed = Vector((RNG.random() * 50, RNG.random() * 50, RNG.random() * 50))
    for v in o.data.vertices:
        c = v.co
        u = max(-1.0, min(1.0, c.x / (sx / 2)))
        w = max(-1.0, min(1.0, c.y / (sy / 2)))
        t = max(0.0, min(1.0, c.z / sz))
        f = (1 - u * u) * (1 - w * w)
        if pinch:
            mid = sz / 2
            g = (1 - u ** 4) * (1 - w ** 4)
            c.z = mid + (c.z - mid) * ((1 - pinch) + pinch * g)
        if puff and t > 0.5:
            c.z += puff * f * (t - 0.5) * 2
        if sag:
            c.z -= sag * f * t
        for dx, dy, r, d in dents:
            c.z -= d * math.exp(-((c.x - dx) ** 2 + (c.y - dy) ** 2) / (r * r)) * t
        if wobble:
            c += noise.noise_vector(c * 7.0 + seed) * wobble
    smooth(o)
    return place(o, loc, rot)


def rod(name, p0, p1, r, mat, coll=None, verts=10, r2=None):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    o = ccyl(name, 0, 0, 0, r, d.length, mat, coll or C_LIFE, verts=verts, r2=r2)
    q = d.to_track_quat("Z", "Y")
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = q
    o.location = p0 + d / 2          # the cylinder mesh is centred on its origin
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True)
    o.rotation_mode = "XYZ"
    return o


def group(name, objs):
    """Join parts that are already in place (world coordinates)."""
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return own(o, C_LIFE)


def turn(name, deg, dx=0.0, dy=0.0):
    """Turn an object around its own middle and push it a little."""
    o = bpy.data.objects.get(name)
    if o is None:
        print("lived_in: no object", name)
        return
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    c = sum(bb, Vector()) / 8
    c.z = 0
    o.matrix_world = (Matrix.Translation(c + Vector((dx, dy, 0))) @
                      Matrix.Rotation(math.radians(deg), 4, "Z") @
                      Matrix.Translation(-c) @ o.matrix_world)


# ---- real cloth -------------------------------------------------------------
def cloth(name, size, loc, mat, colliders, rot_z=0.0, frames=40, res=0.03, mass=0.3,
          bend=0.5, thick=0.006, wrinkle=0.01, friction=8.0, tilt=(0.0, 0.0),
          stiff=15.0, crumple=0.008):
    """Drop a cloth sheet onto `colliders` and keep the shape it falls into."""
    sx, sy = size
    nx, ny = max(4, int(sx / res)), max(4, int(sy / res))
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1.0)
    o = bpy.context.active_object
    o.name = name
    for v in o.data.vertices:
        v.co.x *= sx
        v.co.y *= sy
        # small random waves, so the cloth folds like real cloth, not perfectly
        v.co.z += wrinkle * noise.noise(Vector((v.co.x * 3.1, v.co.y * 3.1, len(name))))
    own(o, C_LIFE)
    place(o, loc, (tilt[0], tilt[1], rot_z))
    o.data.materials.append(mat)
    mod = o.modifiers.new("Cloth", "CLOTH")
    st = mod.settings
    st.quality = 6
    st.mass = mass
    st.tension_stiffness = stiff
    st.compression_stiffness = stiff
    st.shear_stiffness = stiff / 3
    st.bending_stiffness = bend
    st.air_damping = 2.0
    cs = mod.collision_settings
    cs.distance_min = 0.004
    cs.use_self_collision = False
    mod.point_cache.frame_start = 1
    mod.point_cache.frame_end = frames
    added = []
    for c in list(colliders) + FLOORS:
        if c is None:
            continue
        if not any(m.type == "COLLISION" for m in c.modifiers):
            c.modifiers.new("Collision", "COLLISION")
            added.append(c)
        c.collision.thickness_outer = 0.004
        c.collision.cloth_friction = friction
        c.collision.damping = 1.0
    scene.frame_start, scene.frame_end = 1, frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(old)
    for c in added:
        for m in [m for m in c.modifiers if m.type == "COLLISION"]:
            c.modifiers.remove(m)
    scene.frame_set(1)
    if not o.data.materials:
        o.data.materials.append(mat)
    if crumple:                    # soft creases, like cloth that has been used
        tex = bpy.data.textures.new(name + "_crumple", "CLOUDS")
        tex.noise_scale = 0.09
        tex.noise_depth = 2
        dm = o.modifiers.new("crumple", "DISPLACE")
        dm.texture = tex
        dm.texture_coords = "GLOBAL"
        dm.strength = crumple
        dm.mid_level = 0.5
    so = o.modifiers.new("thick", "SOLIDIFY")
    so.thickness = thick
    so.offset = 1.0
    ss = o.modifiers.new("smooth", "SUBSURF")
    ss.levels = ss.render_levels = 1
    smooth(o)
    return o


# ---- small things -------------------------------------------------------------
def mug(name, x, y, z, k=0, rot=0.0, full=True):
    m = M_CERAMIC[k % len(M_CERAMIC)]
    body = ccyl(name, x, y, z, 0.041, 0.095, m, C_LIFE, verts=32)
    inner = ccyl(name + "_in", x, y, z + 0.075 if full else z + 0.01, 0.036, 0.0185, M_COFFEE if full
                 else m, C_LIFE, verts=32)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.027, minor_radius=0.0065,
                                     location=(x + 0.045 * math.cos(rot), y + 0.045 * math.sin(rot),
                                               z + 0.05), rotation=(math.pi / 2, 0, rot))
    h = bpy.context.active_object
    h.data.materials.append(m)
    own(h, C_LIFE)
    return group(name, [body, inner, h])


def water_glass(name, x, y, z, fill=0.6):
    g = ccyl(name, x, y, z, 0.034, 0.11, M_CLEAR, C_LIFE, verts=32)
    w = ccyl(name + "_water", x, y, z + 0.004, 0.031, 0.11 * fill, M_WATER, C_LIFE, verts=32)
    return group(name, [g, w])


def book(name, x, y, z, w, d, t, k, rot=(0, 0, 0)):
    """Closed book lying flat: covers + spine around a block of pages."""
    m = M_BOOKS[k % len(M_BOOKS)]
    parts = [cbox("pages", 0.003, 0, 0.002, w - 0.008, d - 0.006, t - 0.004, M_PAGES, C_LIFE),
             cbox("cov_b", 0, 0, 0, w, d, 0.002, m, C_LIFE),
             cbox("cov_t", 0, 0, t - 0.002, w, d, 0.002, m, C_LIFE),
             cbox("spine", -w / 2 + 0.0015, 0, 0, 0.003, d, t, m, C_LIFE)]
    o = group(name, parts)
    return place(o, (x, y, z), rot)


def book_row(name, x1, x2, y_back, z, max_h, depth_max=0.22, lean_end=True, front_y=None):
    """Books standing on a shelf from x1 to x2 (meters), spines facing +Y."""
    x = x1
    i = 0
    objs = []
    while x < x2 - 0.03:
        t = RNG.uniform(0.016, 0.042)
        hgt = min(max_h, RNG.uniform(0.17, 0.29))
        dep = min(depth_max, RNG.uniform(0.13, 0.21))
        if x + t > x2:
            break
        k = RNG.randrange(len(M_BOOKS))
        o = cbox(f"{name}_{i}", x + t / 2, y_back + dep / 2, z, t, dep, hgt, M_BOOKS[k], C_LIFE)
        objs.append(o)
        x += t + RNG.uniform(0.0, 0.004)
        i += 1
        if RNG.random() < 0.08:          # a small gap now and then
            x += RNG.uniform(0.02, 0.05)
    if lean_end and objs and x < x2 - 0.06:
        # last book leans on the others
        o = objs[-1]
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        pivot = Vector((max(v.x for v in bb), 0, z))
        o.matrix_world = (Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(-14), 4, "Y")
                          @ Matrix.Translation(-pivot) @ o.matrix_world)
    if objs:
        group(name, objs)


def phone(name, x, y, z, rot=0.0):
    a = cbox(name, x, y, z, 0.074, 0.154, 0.008, M_PLASTIC_BLK, C_LIFE, bevel=0.003)
    s = cbox(name + "_scr", x, y, z + 0.008, 0.068, 0.148, 0.0005, M_SCREEN_GL, C_LIFE)
    o = group(name, [a, s])
    turn(name, rot)
    return o


def bottle(name, x, y, z, r, h, mat, cap=M_PLASTIC_BLK, neck=0.012):
    body = ccyl(name, x, y, z, r, h * 0.72, mat, C_LIFE, verts=24)
    sh = ccyl(name + "_sh", x, y, z + h * 0.72, r, h * 0.12, mat, C_LIFE, verts=24, r2=neck)
    nk = ccyl(name + "_nk", x, y, z + h * 0.84, neck, h * 0.1, mat, C_LIFE, verts=16)
    cp = ccyl(name + "_cap", x, y, z + h * 0.94, neck + 0.002, h * 0.06, cap, C_LIFE, verts=16)
    return group(name, [body, sh, nk, cp])


def pump_bottle(name, x, y, z, mat=M_SOAP):
    body = ccyl(name, x, y, z, 0.03, 0.13, mat, C_LIFE, verts=24)
    nk = ccyl(name + "_nk", x, y, z + 0.13, 0.012, 0.03, M_STEEL, C_LIFE, verts=12)
    hd = cbox(name + "_hd", x + 0.01, y, z + 0.16, 0.035, 0.012, 0.012, M_STEEL, C_LIFE)
    return group(name, [body, nk, hd])


def fruit_bowl(name, x, y, z):
    bowl = ccyl(name, x, y, z, 0.075, 0.075, M_CERAMIC[0], C_LIFE, verts=40, r2=0.14)
    fr = [bowl]
    spots = [(0.0, 0.0, M_ORANGE, 0.04), (0.06, 0.02, M_APPLE, 0.042), (-0.05, 0.04, M_ORANGE, 0.039),
             (-0.02, -0.06, M_LEMON, 0.035), (0.04, -0.05, M_APPLE, 0.04)]
    for i, (dx, dy, m, r) in enumerate(spots):
        fr.append(sphere(f"{name}_f{i}", (x + dx, y + dy, z + 0.065 + r * 0.6 + (0.02 if i == 0 else 0)),
                         r, m, C_LIFE, scale=(1, 1, 0.92)))
    return group(name, fr)


def leaf_mesh(bm, mtx, L, W, droop=0.3, fold=0.25, heart=False):
    """Add one leaf to bm (in leaf space: base at 0, tip at +Y), moved by mtx."""
    rows, cols = 7, 4
    vs = []
    for i in range(rows + 1):
        t = i / rows
        width = W / 2 * (math.sin(math.pi * min(1, t * (1.15 if heart else 1.0))) ** 0.8)
        if heart and t < 0.25:
            width = W / 2 * (0.6 + 1.6 * t)
        row = []
        for j in range(cols + 1):
            s = -1 + 2 * j / cols
            x = s * width
            y = t * L
            z = -droop * L * t * t + fold * abs(x)
            row.append(bm.verts.new(mtx @ Vector((x, y, z))))
        vs.append(row)
    for i in range(rows):
        for j in range(cols):
            bm.faces.new((vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]))


def leaves_object(name, specs, mat):
    """specs: list of (base point, yaw, pitch, L, W, droop, heart)."""
    bm = bmesh.new()
    for p, yaw, pitch, L, W, droop, heart in specs:
        mtx = (Matrix.Translation(p) @ Matrix.Rotation(yaw, 4, "Z") @
               Matrix.Rotation(pitch, 4, "X"))
        leaf_mesh(bm, mtx, L, W, droop, 0.25, heart)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    C_LIFE.objects.link(o)
    sol = o.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.0015
    return smooth(o)


def big_plant(name, x, y, height=1.55, pot_r=0.19):
    """Fiddle-leaf fig style plant in a matte pot."""
    pot = ccyl(name + "_pot", x, y, 0, pot_r * 0.82, pot_r * 1.6, M_POT_W, C_LIFE, verts=40, r2=pot_r)
    soil = ccyl(name + "_soil", x, y, pot_r * 1.6 - 0.03, pot_r - 0.012, 0.02, M_SOIL, C_LIFE, verts=40)
    parts = [pot, soil]
    specs = []
    for s in range(3):
        a = s * 2.1 + RNG.uniform(-0.3, 0.3)
        top = Vector((x + 0.12 * math.cos(a), y + 0.12 * math.sin(a),
                      height * RNG.uniform(0.78, 1.0)))
        base = Vector((x + 0.03 * math.cos(a), y + 0.03 * math.sin(a), pot_r * 1.6 - 0.02))
        parts.append(rod(f"{name}_stem{s}", base, top, 0.012, M_STEM, verts=8, r2=0.007))
        for k in range(9):
            t = 0.45 + 0.55 * k / 8
            p = base.lerp(top, t)
            yaw = a + k * 2.4 + RNG.uniform(-0.4, 0.4)
            pitch = math.radians(RNG.uniform(-35, 10))
            L = RNG.uniform(0.20, 0.30) * (1.1 - 0.3 * t)
            specs.append((p, yaw, pitch, L, L * 0.62, 0.25, False))
    o = group(name, parts)
    leaves_object(name + "_leaves", specs, M_LEAF)
    return o


def small_plant(name, x, y, z, r=0.07, trailing=False):
    """Pothos-like plant: small heart leaves, some hanging over the pot."""
    pot = ccyl(name + "_pot", x, y, z, r * 0.8, r * 1.3, M_TERRA, C_LIFE, verts=32, r2=r)
    soil = ccyl(name + "_soil", x, y, z + r * 1.3 - 0.015, r - 0.008, 0.01, M_SOIL, C_LIFE, verts=32)
    group(name, [pot, soil])
    specs = []
    top = z + r * 1.3
    for k in range(26):
        a = k * 2.39996
        rr = RNG.uniform(0.0, r * 1.4)
        h = RNG.uniform(0.0, 0.12)
        p = Vector((x + rr * math.cos(a), y + rr * math.sin(a), top + h))
        specs.append((p, a - math.pi / 2, math.radians(RNG.uniform(-10, 40)),
                      RNG.uniform(0.05, 0.08), 0.05, 0.35, True))
    if trailing:
        for k in range(10):
            a = RNG.uniform(0, 2 * math.pi)
            p = Vector((x + r * 1.05 * math.cos(a), y + r * 1.05 * math.sin(a),
                        top - RNG.uniform(0.02, 0.18)))
            specs.append((p, a - math.pi / 2, math.radians(-70), 0.06, 0.045, 0.2, True))
    leaves_object(name + "_leaves", specs, M_LEAF_L)


def vase_branches(name, x, y, z):
    v = ccyl(name, x, y, z, 0.045, 0.22, M_CERAMIC[1], C_LIFE, verts=32, r2=0.03)
    w = ccyl(name + "_water", x, y, z + 0.01, 0.04, 0.12, M_WATER, C_LIFE, verts=24)
    parts = [v, w]
    specs = []
    for s in range(4):
        a = s * 1.7
        top = Vector((x + 0.16 * math.cos(a), y + 0.16 * math.sin(a), z + RNG.uniform(0.48, 0.62)))
        base = Vector((x, y, z + 0.18))
        parts.append(rod(f"{name}_br{s}", base, top, 0.003, M_STEM, verts=6))
        for k in range(10):
            p = base.lerp(top, 0.35 + 0.065 * k)
            specs.append((p, a + k * 1.9, math.radians(RNG.uniform(-60, -20)), 0.04, 0.035, 0.1, False))
    group(name, parts)
    leaves_object(name + "_leaves", specs, M_EUCA)


if os.environ.get("PLANTS", "0") != "1":     # you asked for no plants
    def big_plant(*a, **k):
        return None

    def small_plant(*a, **k):
        return None

    def vase_branches(*a, **k):
        return None


def photo_frame(name, x, y, z, w, h, face_deg, mat=M_DARK_WALNUT):
    f = cbox(name, 0, 0, 0, w, 0.014, h, mat, C_LIFE, bevel=0.002)
    p = cbox(name + "_pic", 0, -0.0075, 0.02, w - 0.04, 0.001, h - 0.04, M_PHOTO, C_LIFE)
    o = group(name, [f, p])
    return place(o, (x, y, z), (math.radians(-8), 0, math.radians(face_deg)))


def shoe(name, x, y, deg, mat, sole=M_SOLE, low=False):
    hgt = 0.06 if low else 0.085
    up = soft(name, (0, 0, 0.018), (0.105, 0.27, hgt), mat, bevel=0.035, puff=0.0, pinch=0.0,
              dents=[(0, -0.055, 0.045, hgt * 0.9)], wobble=0.002)
    so = soft(name + "_sole", (0, 0, 0), (0.11, 0.28, 0.02), sole, bevel=0.009, wobble=0.0,
              subdiv=1)
    o = group(name, [up, so])
    return place(o, (x, y, 0), (0, 0, math.radians(deg)))


# =============================================================================
# 1) SOFA: squashed seat cushions, leaning back cushions, a sitting dent
# =============================================================================
sx1, sx2, sf, sb, arm = SOFA
inner = (sx2 - sx1) - 2 * arm
n_seat = 7
for i in range(n_seat):
    cx = sx1 + arm + inner * (i + 0.5) / n_seat
    w = inner / n_seat - 0.004
    dent = []
    if i in (2, 3):                       # the usual place to sit
        dent = [(0.03 if i == 2 else -0.05, -0.04, 0.20, 0.06 if i == 2 else 0.04)]
    elif i == 5:
        dent = [(0.0, -0.02, 0.2, 0.02)]
    soft(f"Sofa_seat_{i}", (cx + RNG.uniform(-0.004, 0.004), (sf + sb - 0.2) / 2 - 0.01 +
                            RNG.uniform(-0.02, 0.02), 0.12 + RNG.uniform(-0.006, 0.004)),
         (w, sb - sf - 0.24, 0.30), M_SOFA,
         rot=(math.radians(RNG.uniform(-1.5, 1.5)), math.radians(RNG.uniform(-1.5, 1.5)),
              math.radians(RNG.uniform(-1.5, 1.5))),
         bevel=0.07, puff=RNG.uniform(0.012, 0.04), dents=dent, wobble=0.008, coll=C_FURN)
for i, (lean, shift) in enumerate(((-11, 0.02), (-17, -0.06))):
    cx = sx1 + arm + inner * (i + 0.5) / 2 + shift
    soft(f"Sofa_back_{i}", (cx, sb - 0.33 - 0.38 * math.sin(math.radians(-lean)), 0.40), (inner / 2 - 0.03, 0.22, 0.42), M_SOFA,
         rot=(math.radians(lean), 0, math.radians(2 - 4 * i)), bevel=0.09, puff=0.0, pinch=0.25,
         sag=0.02, wobble=0.008, coll=C_FURN)
# two cream throw cushions: one leaning in the corner, one tossed on the seat
soft("Sofa_cushion_0", (sx1 + arm + 0.27, sb - 0.62, 0.62), (0.45, 0.45, 0.15), M_CREAM_FAB,
     rot=(math.radians(70), math.radians(6), math.radians(18)), bevel=0.06, pinch=0.55,
     wobble=0.006, coll=C_FURN)
soft("Sofa_cushion_1", (sx2 - arm - 0.55, (sf + sb) / 2 - 0.05, 0.44), (0.42, 0.42, 0.13),
     M_CREAM_FAB, rot=(math.radians(12), math.radians(-6), math.radians(-30)), bevel=0.05,
     pinch=0.6, wobble=0.006, coll=C_FURN)
phone("Phone_sofa", sx1 + arm + inner * 1.5 / 7, (sf + sb) / 2 - 0.12, 0.455, 23)
# knit throw blanket dropped over the right arm
sofa_parts = [bpy.data.objects["Sofa"]] + [o for o in C_FURN.objects if o.name.startswith("Sofa_")]
cloth("Sofa_throw", (1.10, 0.62), (sx2 - arm / 2 - 0.24, (sf + sb) / 2 - 0.02, 0.62), M_THROW,
      sofa_parts, rot_z=math.radians(-9), mass=0.5, bend=2.0, thick=0.008, wrinkle=0.02,
      friction=20)

# =============================================================================
# 2) BEDS: puffy pillows, a real duvet that falls over the sides, a throw
# =============================================================================
for bd in BEDS:
    nm, W, L, rot, top = bd["name"], bd["W"], bd["L"], bd["rot"], bd["top"]
    cr, sr = math.cos(rot), math.sin(rot)

    def at(lx, ly, z=0.0):
        return (bd["cx"] + lx * cr - ly * sr, bd["cy"] + lx * sr + ly * cr, z)

    kids = "kids" in nm
    mat_d = M_DUVET_KIDS if kids else (M_DUVET_2 if nm == "Bed_2" else M_DUVET)
    pillows = []
    pw = min(0.70, W / 2 - 0.05)
    xs = (-1, 1) if W > 1.3 else (0,)
    for j, s in enumerate(xs):
        lean = math.radians(RNG.uniform(-22, -8))
        pillows.append(soft(f"{nm}_pillow{j}", at(s * (pw / 2 + 0.02) + RNG.uniform(-0.04, 0.04),
                                                  L / 2 - 0.30 + RNG.uniform(-0.03, 0.02), top - 0.02),
                            (pw, 0.42, 0.17), M_PILLOW,
                            rot=(lean, 0, rot + math.radians(RNG.uniform(-6, 6))), bevel=0.06,
                            pinch=0.6, wobble=0.007))
    bed_o = bpy.data.objects[nm]
    duvet = cloth(f"{nm}_duvet", (W + 0.50, L - 0.50), at(RNG.uniform(-0.05, 0.05), -0.30, top + 0.08),
                  mat_d, [bed_o] + pillows, rot_z=rot + math.radians(RNG.uniform(-3, 3)),
                  mass=0.6, bend=0.4, thick=0.03, wrinkle=0.06, res=0.03, crumple=0.05)
    if bd["throw"]:
        # tossed over a foot corner, not laid out square
        cloth(f"{nm}_throw", (1.35, 0.75), at(W / 2 - 0.40, -L / 2 + 0.40, top + 0.25), M_THROW,
              [bed_o, duvet], rot_z=rot + math.radians(24), mass=0.4, bend=1.2, thick=0.01,
              wrinkle=0.04, crumple=0.012)
    if not kids:
        soft(f"{nm}_cushion", at(0.12, L / 2 - 0.55, top + 0.20), (0.45, 0.45, 0.14), M_CREAM_FAB,
             rot=(math.radians(62), 0, rot + math.radians(-9)), bevel=0.06, pinch=0.55,
             wobble=0.006)

# master bed: an open book face down on the duvet
book("Book_on_bed", X(640), Y(330), 0.66, 0.15, 0.22, 0.025, 2,
     rot=(0, math.radians(180 + 8), math.radians(40)))
# kids bed: a soft toy bear by the pillow
bx_, by_ = P(1060, 120)
bear = [sphere("bear_body", (bx_, by_, 0.58), 0.09, M_PLUSH, C_LIFE, scale=(1, 0.85, 1.1)),
        sphere("bear_head", (bx_, by_ - 0.01, 0.71), 0.065, M_PLUSH, C_LIFE),
        sphere("bear_ear_l", (bx_ - 0.045, by_ - 0.01, 0.77), 0.022, M_PLUSH, C_LIFE),
        sphere("bear_ear_r", (bx_ + 0.045, by_ - 0.01, 0.77), 0.022, M_PLUSH, C_LIFE)]
turn(group("Toy_bear", bear).name, 25)
# bedroom 2: a cardigan dropped on the foot of the bed
b2 = [b for b in BEDS if b["name"] == "Bed_2"][0]
cloth("Cardigan", (0.55, 0.62), (X(2080), Y(330), 0.90), M_KNIT,
      [bpy.data.objects["Bed_2"]] + [o for o in C_LIFE.objects if o.name.startswith("Bed_2_")],
      rot_z=math.radians(33), mass=0.3, bend=0.8, thick=0.006, wrinkle=0.05)

# =============================================================================
# 3) NOTHING PERFECTLY LINED UP
# =============================================================================
turn("Chair_0", 4, 0, 0.03)
turn("Chair_1", -13, 0.03, 0.13)          # pulled out, someone just stood up
turn("Chair_2", -5, 0, -0.04)
turn("Chair_3", 8, -0.02, -0.02)
turn("Bar_stool_0", 21, 0.02, 0.01)
turn("Bar_stool_1", 47, -0.03, -0.02)
turn("Rug", 1.6, 0.02, 0)
turn("Lounge_chair", 5)
turn("Balcony_chair", -7, 0.03, 0)
turn("Kids_chair", 28, -0.05, -0.10)
turn("Entry_bench", -3)
turn("Side_table_1", 0, 0.015, -0.01)

# =============================================================================
# 4) EVERYDAY THINGS
# =============================================================================
# --- living room ---
tx_, ty_ = P(417, 714)
mug("Mug_living", tx_ + 0.07, ty_ - 0.05, 0.55, 0, rot=2.2)
book("Book_side_0", tx_ - 0.06, ty_ + 0.03, 0.55, 0.16, 0.23, 0.03, 1, rot=(0, 0, math.radians(18)))
book("Book_side_1", tx_ - 0.05, ty_ + 0.03, 0.58, 0.14, 0.21, 0.022, 4, rot=(0, 0, math.radians(31)))
tx_, ty_ = P(1087, 732)
small_plant("Plant_side", tx_ - 0.06, ty_ + 0.05, 0.55, 0.06, trailing=True)
cbox("Remote", tx_ + 0.08, ty_ - 0.06, 0.55, 0.045, 0.18, 0.018, M_PLASTIC_BLK, C_LIFE, bevel=0.006)
turn("Remote", 27)
big_plant("Plant_living", *P(1650, 1188))
# bookcase: books, a vase, photos, a small plant in the open shelves
COLW = (X(1097) - X(502)) / 8
FRONT, BACK = Y(1168), Y(1238)


def col_x(c):
    return X(502) + COLW * c + 0.025, X(502) + COLW * (c + 1) - 0.025


a_, b_ = col_x(1)
book_row("Books_shelf_0", a_, b_ - 0.10, BACK + 0.03, 0.086, 0.40)
book_row("Books_shelf_1", a_ + 0.06, b_, BACK + 0.03, 0.556, 0.40)
photo_frame("Photo_0", a_ + 0.09, FRONT - 0.12, 1.106, 0.16, 0.21, 180)
small_plant("Plant_shelf", b_ - 0.09, FRONT - 0.17, 1.106, 0.055, trailing=True)
book_row("Books_shelf_2", a_, b_, BACK + 0.03, 1.556, 0.38)
book("Book_stack_0", a_ + 0.12, FRONT - 0.16, 2.006, 0.18, 0.24, 0.03, 5, rot=(0, 0, 0.05))
book("Book_stack_1", a_ + 0.12, FRONT - 0.16, 2.036, 0.16, 0.22, 0.025, 9, rot=(0, 0, -0.08))
for c, kind in ((2, "books"), (3, "vase"), (4, "books"), (5, "photo"), (6, "books")):
    a_, b_ = col_x(c)
    if kind == "books":
        book_row(f"Books_low_{c}", a_, b_ - RNG.uniform(0.0, 0.12), BACK + 0.03, 0.556, 0.42)
    elif kind == "vase":
        v = ccyl("Vase_shelf", (a_ + b_) / 2, FRONT - 0.17, 0.556, 0.06, 0.24, M_CERAMIC[2], C_LIFE,
                 verts=40, r2=0.04)
    else:
        photo_frame("Photo_1", (a_ + b_) / 2, FRONT - 0.14, 0.556, 0.22, 0.17, 180, M_METAL_BLACK)

# --- dining + kitchen ---
vase_branches("Vase_dining", *P(1420, 950), 0.75)
mug("Mug_dining", *P(1487, 905), 0.75, 1, rot=0.6)
fruit_bowl("Fruit_bowl", *P(1800, 990), KTOP)
kx, ky = P(2215, 690)
kettle = [ccyl("Kettle_base", kx, ky, KTOP, 0.095, 0.018, M_PLASTIC_BLK, C_LIFE, verts=40),
          ccyl("Kettle_body", kx, ky, KTOP + 0.018, 0.085, 0.19, M_STEEL, C_LIFE, verts=40, r2=0.075),
          ccyl("Kettle_lid", kx, ky, KTOP + 0.208, 0.06, 0.015, M_PLASTIC_BLK, C_LIFE, verts=32),
          cbox("Kettle_handle", kx + 0.095, ky, KTOP + 0.05, 0.025, 0.03, 0.17, M_PLASTIC_BLK, C_LIFE,
               bevel=0.008),
          rod("Kettle_spout", (kx - 0.07, ky, KTOP + 0.15), (kx - 0.12, ky, KTOP + 0.2), 0.012,
              M_STEEL, r2=0.008)]
group("Kettle", kettle)
cb = cbox("Cutting_board", 0, 0, 0, 0.40, 0.022, 0.28, M_WOOD_DOOR, C_LIFE, bevel=0.006)
place(cb, (X(2290), Y(658) - 0.05, KTOP), (math.radians(-12), 0, math.radians(3)))
for i, (dx, m, r, h) in enumerate(((0.0, M_OIL, 0.032, 0.27), (0.075, M_SOY, 0.028, 0.22),
                                   (0.14, M_AMBER, 0.025, 0.19))):
    bottle(f"Kitchen_bottle_{i}", X(2000) + 0.03 + dx, Y(668) - 0.03, KTOP, r, h, m)
pump_bottle("Dish_soap", X(2350), Y(780), KTOP)
cbox("Sponge", X(2350), Y(770) - 0.04, KTOP, 0.07, 0.10, 0.03, M_YEL_TOY, C_LIFE, bevel=0.006)
rc = [ccyl("Rice_cooker", X(2320), Y(965), KTOP, 0.13, 0.17, M_POT_W, C_LIFE, verts=48),
      sphere("Rice_cooker_lid", (X(2320), Y(965), KTOP + 0.17), 0.13, M_POT_W, C_LIFE,
             scale=(1, 1, 0.35)),
      cbox("Rice_cooker_btn", X(2320), Y(965) + 0.125, KTOP + 0.08, 0.05, 0.02, 0.03,
           M_PLASTIC_BLK, C_LIFE)]
group("Rice_cooker", rc)
tt = soft("Tea_towel", (X(2120), Y(910) + 0.012, KB - 0.34), (0.22, 0.012, 0.36), M_TOWEL_G,
          bevel=0.004, wobble=0.004, subdiv=2)

# --- bathrooms ---
mug("Toothbrush_cup", X(1403), Y(377), 0.855, 0, rot=1.0, full=False)
for k in range(2):
    rod(f"Toothbrush_{k}", (X(1403) + 0.01 * k, Y(377), 0.87),
        (X(1403) + 0.03 - 0.05 * k, Y(377) + 0.02, 1.04), 0.005, (M_BLU_TOY, M_POT_W)[k], verts=8)
pump_bottle("Soap_hall", X(1403), Y(483), 0.855)
soft("Hand_towel", (X(1360), Y(488), 0.855), (0.28, 0.18, 0.04), M_TOWEL_W,
     rot=(0, 0, math.radians(4)), bevel=0.012, puff=0.005, wobble=0.003)
pump_bottle("Soap_bath2", X(1752), Y(290), 0.855)
mug("Cup_bath2", X(1752), Y(428), 0.855, 1, rot=2.0, full=False)
for i, (dx, m, h) in enumerate(((0, M_SOAP, 0.22), (0.07, M_AMBER, 0.19), (0.13, M_CERAMIC[1], 0.2))):
    bottle(f"Shower_bottle_{i}", X(1750) - dx - 0.03, Y(96) - 0.04, 0.0, 0.03, h, m)
soft("Bath_mat_2", (X(1600), Y(306), 0.0), (0.75, 0.48, 0.014), M_MAT,
     rot=(0, 0, math.radians(3)), bevel=0.006, wobble=0.002, subdiv=1)
soft("Bath_mat_1", (X(1260), Y(300), 0.0), (0.65, 0.42, 0.014), M_MAT,
     rot=(0, 0, math.radians(-4)), bevel=0.006, wobble=0.002, subdiv=1)
# rolled towels and a plant on the shelves above toilet 1
for i in range(3):
    rr = rod(f"Towel_roll_{i}", (X(1405), Y(250) - 0.07 * i, 1.325 + 0.033),
             (X(1405) - 0.15, Y(250) - 0.07 * i, 1.325 + 0.033), 0.033, M_TOWEL_W, verts=24)
small_plant("Plant_bath", X(1395) - 0.04, Y(300), 1.645, 0.05, trailing=True)
# bath towel hanging on the heated towel rail
rail = [o for o in C_DET.objects if o.name.startswith("Towel_rail")]
if rail:
    bb = [o.matrix_world @ Vector(c) for o in rail for c in o.bound_box]
    rx, ry = sum(v.x for v in bb) / len(bb), sum(v.y for v in bb) / len(bb)
    top_z = max(v.z for v in bb)
    def near(o, d=0.8):
        ob = [o.matrix_world @ Vector(c) for c in o.bound_box]
        return (min(v.x for v in ob) - d < rx < max(v.x for v in ob) + d and
                min(v.y for v in ob) - d < ry < max(v.y for v in ob) + d)
    near_walls = [o for o in C_WALL.objects if o.type == "MESH" and near(o)]
    _, wn = on_wall(1516, 360, 1.2)
    across_x = abs(wn.x) > 0.5            # wall faces along x: towel lies across in x
    tc = Vector((rx, ry, 0)) + wn * 0.22  # most of the towel hangs in front of the rail
    cloth("Bath_towel", (0.95, 0.45), (tc.x, tc.y, top_z + 0.06), M_TOWEL_W, rail + near_walls,
          rot_z=math.radians(0 if across_x else 90),
          frames=45, mass=0.5, bend=1.5, thick=0.01, wrinkle=0.01, friction=15)

# --- bedrooms ---
nx_, ny_ = P(1827, 432)
water_glass("Glass_night", nx_ + 0.07, ny_ + 0.05, 0.50)
book("Book_night", nx_ - 0.05, ny_, 0.50, 0.15, 0.22, 0.03, 3, rot=(0, 0, math.radians(-12)))
phone("Phone_night", nx_ - 0.05, ny_ - 0.02, 0.53, -25)
dx_, dy_ = P(2045, 605)
photo_frame("Photo_dresser", dx_ - 0.25, dy_ - 0.01, 0.75, 0.15, 0.19, 160, M_WOOD_DOOR)
ccyl("Jewel_dish", dx_ + 0.05, dy_ + 0.02, 0.75, 0.06, 0.012, M_CERAMIC[0], C_LIFE, verts=32, r2=0.07)
bottle("Perfume", dx_ + 0.17, dy_ + 0.04, 0.75, 0.025, 0.11, M_CLEAR, cap=M_BRASS, neck=0.01)
small_plant("Plant_dresser", dx_ + 0.30, dy_ - 0.02, 0.75, 0.05)
for i, (px, py, deg, mat_s) in enumerate(((470, 470, 8, M_FELT), (505, 478, -4, M_FELT))):
    soft(f"Slipper_master_{i}", (X(px), Y(py), 0), (0.10, 0.26, 0.05), mat_s,
         rot=(0, 0, math.radians(deg)), bevel=0.03, dents=[(0, -0.04, 0.04, 0.03)], wobble=0.002)
for i, (px, py, deg) in enumerate(((1915, 430, 85), (1938, 448, 100))):
    soft(f"Slipper_bed2_{i}", (X(px), Y(py), 0), (0.10, 0.26, 0.05), M_FELT,
         rot=(0, 0, math.radians(deg)), bevel=0.03, dents=[(0, -0.04, 0.04, 0.03)], wobble=0.002)

# --- kids room ---
kx_, ky_ = P(1096, 368)
book("School_book_0", kx_ + 0.02, ky_ + 0.12, 0.75, 0.21, 0.28, 0.012, 9, rot=(0, 0, 0.1))
book("School_book_1", kx_ + 0.02, ky_ + 0.12, 0.762, 0.19, 0.26, 0.015, 10, rot=(0, 0, -0.06))
book("School_book_2", kx_ + 0.01, ky_ + 0.11, 0.777, 0.2, 0.27, 0.01, 1, rot=(0, 0, 0.2))
nb = cbox("Notebook_open", kx_ - 0.02, ky_ - 0.12, 0.75, 0.30, 0.21, 0.006, M_PAPER_W, C_LIFE)
turn(nb.name, -8)
pc = ccyl("Pencil_cup", kx_ + 0.10, ky_ - 0.28, 0.75, 0.035, 0.10, M_CERAMIC[2], C_LIFE, verts=24)
for k in range(4):
    a = k * 1.6
    rod(f"Pencil_{k}", (kx_ + 0.10, ky_ - 0.28, 0.76),
        (kx_ + 0.10 + 0.03 * math.cos(a), ky_ - 0.28 + 0.03 * math.sin(a), 0.92 + 0.01 * k), 0.004,
        (M_YEL_TOY, M_RED_TOY, M_BLU_TOY, M_YEL_TOY)[k], verts=6)
soft("School_bag", (X(1060), Y(472), 0), (0.32, 0.18, 0.40), M_NYLON,
     rot=(math.radians(-10), 0, math.radians(-15)), bevel=0.05, puff=0.02, wobble=0.01)
sphere("Toy_ball", (X(880), Y(505), 0.11), 0.11, M_RED_TOY, C_LIFE)
for k, (px, py, z, m, deg) in enumerate(((835, 520, 0, M_YEL_TOY, 10), (850, 530, 0, M_BLU_TOY, 35),
                                         (842, 524, 0.06, M_RED_TOY, 20), (905, 545, 0, M_YEL_TOY, 50))):
    soft(f"Toy_block_{k}", (X(px), Y(py), z), (0.06, 0.06, 0.06), m,
         rot=(0, 0, math.radians(deg)), bevel=0.006, wobble=0.0, subdiv=0)

# --- entry ---
shoe("Sneaker_l", X(2085), Y(1212), 8, M_SHOE_W)
shoe("Sneaker_r", X(2108), Y(1216), -3, M_SHOE_W)
shoe("Loafer_l", X(2150), Y(1205), 20, M_SHOE_B, low=True)
shoe("Loafer_r", X(2172), Y(1222), 31, M_SHOE_B, low=True)
ex_, ey_ = P(2160, 1042)
ccyl("Key_tray", ex_, ey_, 0.95, 0.07, 0.012, M_CERAMIC[0], C_LIFE, verts=32, r2=0.08)
for k in range(3):
    cbox(f"Key_{k}", ex_ - 0.02 + 0.02 * k, ey_ + 0.01 * k, 0.962, 0.012, 0.05, 0.003, M_KEYS,
         C_LIFE)
bx_, by_ = P(2138, 1049)
bag = soft("Tote_bag", (bx_ + 0.06, by_, 0.45), (0.36, 0.11, 0.34), M_CANVAS,
           rot=(math.radians(-14), 0, math.radians(-6)), bevel=0.03, puff=0.0, sag=0.03, wobble=0.01)

# --- balcony ---
small_plant("Plant_balcony_cab", *P(180, 1205), 0.89, 0.08, trailing=True)
big_plant("Plant_balcony", *P(150, 1120), height=1.1, pot_r=0.16)
mug("Mug_balcony", *P(270, 1208), 0.89, 2, rot=0.3)

# =============================================================================
# 5) NO RAZOR-SHARP EDGES: every hard object gets a 2-4 mm rounded edge
# =============================================================================
SOFT_NAMES = ("Sheer", "Linen", "Curtain", "duvet", "throw", "Cardigan", "towel", "Towel",
              "leaves", "Sofa_", "pillow", "Rug")
for coll in (C_FURN, C_BUILT, C_OPEN, C_TRIM, C_LIFE, C_DET):
    for o in coll.objects:
        if o.type != "MESH" or any(s in o.name for s in SOFT_NAMES):
            continue
        if len(o.data.vertices) > 30000 or any(m.type == "BEVEL" for m in o.modifiers):
            continue
        bb = [Vector(c) for c in o.bound_box]
        dims = [max(v[i] for v in bb) - min(v[i] for v in bb) for i in range(3)]
        if min(dims) < 0.004:
            continue
        m = o.modifiers.new("soft_edge", "BEVEL")
        m.width = min(0.003 if coll is not C_TRIM else 0.002, min(dims) / 4)
        m.segments = 2
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(35)
        m.use_clamp_overlap = True
        m.harden_normals = False


# =============================================================================
# 6) SMALL MARKS: nothing is one perfectly even colour, glass has smudges
# =============================================================================
def vary(mat, amount, scale, rough_amt=0.06, smudge=0.0):
    if not mat.use_nodes or "Principled BSDF" not in mat.node_tree.nodes:
        return
    nt = mat.node_tree
    b = nt.nodes["Principled BSDF"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    geo.label = "lived_var"
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.label = "lived_var"
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 6.0
    nz.inputs["Roughness"].default_value = 0.6
    nt.links.new(geo.outputs["Position"], nz.inputs["Vector"])
    if amount:
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.label = "lived_var"
        mr.inputs["From Min"].default_value = 0.3
        mr.inputs["From Max"].default_value = 0.7
        mr.inputs["To Min"].default_value = 1 - amount
        mr.inputs["To Max"].default_value = 1 + amount * 0.5
        nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
        vm = nt.nodes.new("ShaderNodeVectorMath")
        vm.label = "lived_var"
        vm.operation = "MULTIPLY"
        bc = b.inputs["Base Color"]
        if bc.links:
            nt.links.new(bc.links[0].from_socket, vm.inputs[0])
        else:
            vm.inputs[0].default_value = bc.default_value[:3]
        nt.links.new(mr.outputs["Result"], vm.inputs[1])
        nt.links.new(vm.outputs[0], bc)
    rin = b.inputs["Roughness"]
    if not rin.links and (rough_amt or smudge):
        r0 = rin.default_value
        mr2 = nt.nodes.new("ShaderNodeMapRange")
        mr2.label = "lived_var"
        mr2.inputs["From Min"].default_value = 0.45 if smudge else 0.3
        mr2.inputs["From Max"].default_value = 0.75 if smudge else 0.7
        mr2.inputs["To Min"].default_value = max(0.0, r0 - (0 if smudge else rough_amt))
        mr2.inputs["To Max"].default_value = min(1.0, r0 + (smudge or rough_amt))
        nt.links.new(nz.outputs["Fac"], mr2.inputs["Value"])
        nt.links.new(mr2.outputs["Result"], rin)


for mat in bpy.data.materials:
    nm = mat.name
    if not mat.use_nodes or "Principled BSDF" not in mat.node_tree.nodes:
        continue
    b = mat.node_tree.nodes["Principled BSDF"]
    if b.inputs["Emission Strength"].default_value > 0 and (
            b.inputs["Emission Color"].links or sum(b.inputs["Emission Color"].default_value[:3]) > 0.05):
        continue
    if any(k in nm for k in ("Glass", "Mirror", "Screen", "Water", "Steel", "Black_Glass")):
        vary(mat, 0.0, 9.0, smudge=0.12)
    elif any(k in nm for k in ("Wall", "Ceiling", "Cornice", "Plaster")):
        vary(mat, 0.035, 0.9, rough_amt=0.05)
    elif any(k in nm for k in ("Floor", "Walnut", "Wood", "Oak")):
        vary(mat, 0.035, 1.6, rough_amt=0.03)
    elif any(k in nm for k in ("Tile", "Stone", "Porcelain", "Lacquer", "Laq", "White", "Appliance")):
        vary(mat, 0.025, 2.5, rough_amt=0.05)
    else:
        vary(mat, 0.04, 2.0, rough_amt=0.05)

print("lived_in: done", len(C_LIFE.objects), "new things")
