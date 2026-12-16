"""Make the surface pictures (textures) for the home.

Colors are picked from the designer's renders in house/source/renders.
Every texture repeats without a seam. Real size of each picture is in
SIZES (meters), which build_home.py uses for the UV mapping.

Run:  python house/blender/make_textures.py
"""
import os

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1101)

# real size (width, height) in meters of each texture
SIZES = {
    "floor_chevron_oak": (2.4, 2.4),
    "wall_paint": (2.0, 2.0),
    "tile_green": (1.2, 2.48),     # one picture = one full wall height
    "tile_blue": (1.2, 2.48),
    "tile_floor_bath": (1.2, 1.2),
    "walnut": (1.0, 2.2),
    "mosaic": (0.4, 0.4),
    "ceiling_strips": (1.2, 1.2),
    "stone_counter": (1.0, 1.0),
    "rattan": (0.3, 0.3),
    # step 4: furniture fabrics, leather, dark wood
    "walnut_dark": (1.0, 2.2),
    "cotton": (0.2, 0.2),
    "throw_yellow": (0.3, 0.3),
    "boucle_green": (0.2, 0.2),
    "boucle_cream": (0.2, 0.2),
    "rug_weave": (0.6, 0.6),
    "linen_sheer": (0.5, 0.5),
    "linen_beige": (0.5, 0.5),
    "leather_black": (0.2, 0.2),
    "leather_tan": (0.2, 0.2),
    "rice_paper": (0.4, 0.4),
}


def srgb(c):
    return np.array(c, dtype=np.float32) / 255.0


def save(name, img):
    img = np.clip(img, 0, 1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(
        os.path.join(OUT, name + ".png"), optimize=True)
    print("made", name, img.shape)


def value_noise(h, w, cells_y, cells_x, seed):
    """Smooth noise that repeats seamlessly."""
    r = np.random.default_rng(seed).random((cells_y, cells_x)).astype(np.float32)
    y = np.linspace(0, cells_y, h, endpoint=False)
    x = np.linspace(0, cells_x, w, endpoint=False)
    yi, xi = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = y - yi, x - xi
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    y0, y1 = yi % cells_y, (yi + 1) % cells_y
    x0, x1 = xi % cells_x, (xi + 1) % cells_x
    a = r[y0][:, x0]; b = r[y0][:, x1]; c = r[y1][:, x0]; d = r[y1][:, x1]
    fx = fx[None, :]; fy = fy[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(h, w, base, octaves, seed):
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        out += amp * value_noise(h, w, base * 2 ** o, base * 2 ** o, seed + o)
        tot += amp
        amp *= 0.5
    return out / tot


# ---------------------------------------------------------------------------
# 1. Chevron (zig-zag) oak floor, like every room in the renders
# ---------------------------------------------------------------------------
def floor_chevron(px=2048):
    W, Hm = SIZES["floor_chevron_oak"]
    col_w = 0.6           # each zig-zag column is 60 cm wide
    seam = 0.20           # planks repeat every 20 cm along the column
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    col = np.floor(x / col_w).astype(int)
    u = x - col * col_w
    d = np.where(col % 2 == 0, 1.0, -1.0)
    v = y + d * u                       # 45 degree slant, flips each column
    k = np.floor(v / seam).astype(int)
    ncols, nk = int(W / col_w), int(Hm / seam)
    plank = (col % ncols) * 1000 + (k % nk)

    # per-plank random tone and grain phase
    ids = np.unique(plank)
    tone = dict(zip(ids, rng.normal(0, 0.045, len(ids))))
    ph = dict(zip(ids, rng.random(len(ids)) * 50))
    tone_m = np.vectorize(tone.get)(plank).astype(np.float32)
    ph_m = np.vectorize(ph.get)(plank).astype(np.float32)

    along = (u * 1.0 - d * (v - k * seam)) / np.sqrt(2)   # along the plank
    across = (v - k * seam) / np.sqrt(2)                   # across the plank
    grain = (np.sin(across * 140 + ph_m + 1.6 * np.sin(along * 5 + ph_m * 0.3)
                    + 0.9 * np.sin(along * 1.7 + ph_m)) * 0.5 + 0.5)
    grain = grain ** 4
    fine = fbm(px, px, 64, 3, 7)

    base = srgb((192, 160, 122))
    dark = srgb((150, 118, 84))
    t = (0.30 * grain + 0.30 * fine)[..., None]
    img = base * (1 - t) + dark * t
    img *= (1 + tone_m)[..., None]

    # thin seams between planks
    e1 = np.minimum(u, col_w - u)
    e2 = np.minimum(v - k * seam, seam - (v - k * seam)) / np.sqrt(2)
    edge = np.minimum(e1, e2)
    img *= np.where(edge < 0.0012, 0.55, 1.0)[..., None]
    save("floor_chevron_oak", img)


# ---------------------------------------------------------------------------
# 2. Cream wall paint with a very light texture
# ---------------------------------------------------------------------------
def wall_paint(px=1024):
    n = fbm(px, px, 16, 5, 21) - 0.5
    img = srgb((232, 222, 204)) * (1 + 0.025 * n)[..., None]
    save("wall_paint", img)


# ---------------------------------------------------------------------------
# 3. Bathroom wall tiles: narrow vertical tiles, wavy glaze, color fades
#    stronger around the middle of the wall (green bath and blue bath)
# ---------------------------------------------------------------------------
def tiles_vertical(name, light, deep, px_w=768):
    W, Hm = SIZES[name]
    px_h = int(px_w * Hm / W)
    y, x = np.mgrid[0:px_h, 0:px_w].astype(np.float32)
    xm, ym = x * W / px_w, (px_h - 1 - y) * Hm / px_h   # ym = height from floor
    tw, th = W / 16, Hm / 8           # 75 mm x 310 mm tiles, stacked
    ti, tj = np.floor(xm / tw).astype(int), np.floor(ym / th).astype(int)
    lu, lv = xm - ti * tw, ym - tj * th

    # color: light at floor and ceiling, strongest at 1.0-1.5 m
    band = np.exp(-((ym - 1.25) / 0.6) ** 2)
    jitter = rng.normal(0, 0.06, (8, 16))[tj % 8, ti % 16]
    t = np.clip(band + jitter * band, 0, 1)[..., None]
    img = light * (1 - t) + deep * t

    # wavy handmade glaze: vertical streaks
    streak = fbm(px_h, px_w, 4, 4, 31 + len(name))
    wave = np.sin(lu * 260 + ti * 2.3 + streak * 9 + lv * 6) * 0.5 + 0.5
    img *= (0.95 + 0.07 * wave)[..., None]
    edge = np.minimum(np.minimum(lu, tw - lu) / tw, np.minimum(lv, th - lv) / th)
    img *= (1.0 + 0.05 * np.exp(-edge * 25))[..., None]   # glossy lighter edges

    # white grout lines 2 mm
    g = (np.minimum(lu, tw - lu) < 0.0012) | (np.minimum(lv, th - lv) < 0.0012)
    img[g] = srgb((238, 236, 228))
    save(name, img)


def floor_bath(px=1024):
    W = SIZES["tile_floor_bath"][0]
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    t = 0.6
    lu, lv = x % t, y % t
    n = fbm(px, px, 24, 4, 41) - 0.5
    img = srgb((232, 226, 214)) * (1 + 0.03 * n)[..., None]
    g = (np.minimum(lu, t - lu) < 0.0012) | (np.minimum(lv, t - lv) < 0.0012)
    img[g] = srgb((205, 198, 186))
    save("tile_floor_bath", img)


# ---------------------------------------------------------------------------
# 4. Walnut wood for doors (grain runs up and down)
# ---------------------------------------------------------------------------
def walnut(px_w=1024, name="walnut", base_c=(132, 86, 55), dark_c=(92, 56, 33), seed=51):
    W, Hm = SIZES[name]
    px_h = int(px_w * Hm / W)
    y, x = np.mgrid[0:px_h, 0:px_w].astype(np.float32)
    xm, ym = x * W / px_w, y * Hm / px_h
    warp = fbm(px_h, px_w, 6, 4, seed)
    grain = np.sin(xm * 140 + warp * 6 + np.sin(ym * 1.3 + xm * 9) * 1.2) * 0.5 + 0.5
    grain = grain ** 3
    fine = fbm(px_h, px_w, 48, 3, seed + 6)
    base, dark = srgb(base_c), srgb(dark_c)
    t = (0.45 * grain + 0.25 * fine)[..., None]
    save(name, base * (1 - t) + dark * t)


# ---------------------------------------------------------------------------
# 5. Glass mosaic by the front door (teal, aqua, cream, pale gold)
# ---------------------------------------------------------------------------
def mosaic(px=512):
    W = SIZES["mosaic"][0]
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    t = 0.025
    i, j = np.floor(x / t).astype(int), np.floor(y / t).astype(int)
    n = int(W / t)
    pal = np.array([srgb(c) for c in [(64, 170, 160), (110, 200, 190), (230, 225, 200),
                                      (215, 200, 150), (90, 185, 175), (240, 235, 215)]])
    pick = rng.choice(len(pal), (n, n), p=[0.25, 0.2, 0.2, 0.1, 0.15, 0.1])
    img = pal[pick[j % n, i % n]]
    shade = rng.normal(1, 0.05, (n, n))[j % n, i % n]
    img *= shade[..., None]
    lu, lv = x % t, y % t
    g = (np.minimum(lu, t - lu) < 0.0012) | (np.minimum(lv, t - lv) < 0.0012)
    img[g] = srgb((225, 220, 205))
    save("mosaic", img)


# ---------------------------------------------------------------------------
# 6. Bathroom ceiling: white metal strips (300 mm)
# ---------------------------------------------------------------------------
def ceiling_strips(px=512):
    W = SIZES["ceiling_strips"][0]
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    img = np.ones((px, px, 3), np.float32) * srgb((240, 240, 236))
    lu = x % 0.3
    img[np.minimum(lu, 0.3 - lu) < 0.0015] = srgb((200, 200, 196))
    save("ceiling_strips", img)


# ---------------------------------------------------------------------------
# 7. Light stone for kitchen counters (warm white with fine specks)
# ---------------------------------------------------------------------------
def stone_counter(px=1024):
    n = fbm(px, px, 6, 5, 61) - 0.5
    img = srgb((228, 222, 210)) * (1 + 0.05 * n)[..., None]
    specks = rng.random((px, px)) > 0.985
    img[specks] *= rng.uniform(0.75, 0.92, specks.sum())[:, None]
    save("stone_counter", img)


# ---------------------------------------------------------------------------
# 8. Rattan weave for the storage baskets
# ---------------------------------------------------------------------------
def rattan(px=512):
    W = SIZES["rattan"][0]
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    s = 0.012                                    # strand width
    i, j = np.floor(x / s).astype(int), np.floor(y / s).astype(int)
    over = (i + j) % 2 == 0
    lu, lv = (x % s) / s, (y % s) / s
    bulge = np.where(over, np.sin(lv * np.pi), np.sin(lu * np.pi))
    base, dark = srgb((196, 160, 112)), srgb((120, 88, 52))
    t = (1 - bulge * 0.8)[..., None]
    fine = fbm(px, px, 32, 3, 71)[..., None]
    save("rattan", (base * (1 - t) + dark * t) * (0.9 + 0.2 * fine))


# ---------------------------------------------------------------------------
# 9. Furniture fabrics (step 4). Each one copies the look in the renders.
# ---------------------------------------------------------------------------
def grid(px, name):
    W = SIZES[name][0]
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    return x, y, W


def weave(x, y, pitch, slub_x, slub_y):
    """Plain over-under weave: threads in both directions."""
    wu = np.sin(x * 2 * np.pi / pitch) * 0.5 + 0.5
    wv = np.sin(y * 2 * np.pi / pitch) * 0.5 + 0.5
    over = (np.floor(x / pitch) + np.floor(y / pitch)) % 2 == 0
    return np.where(over, wu, wv) * (0.85 + 0.3 * slub_x) * (0.85 + 0.3 * slub_y)


def cotton(px=512):
    """Bed sheets and pillows: fine white cotton (b2-14)."""
    name = "cotton"
    x, y, W = grid(px, name)
    sx = value_noise(px, px, 1, 128, 81)
    sy = value_noise(px, px, 128, 1, 82)
    w = weave(x, y, 0.0016, sx, sy)
    soft = fbm(px, px, 4, 3, 83)
    img = srgb((236, 234, 228)) * (0.93 + 0.07 * w + 0.04 * (soft - 0.5))[..., None]
    save(name, img)


def throw_yellow(px=512):
    """Chunky waffle-knit yellow blanket at the bed end (b2-14)."""
    name = "throw_yellow"
    x, y, W = grid(px, name)
    c = 0.0094                                # one knit cell
    u, v = (x % c) / c, (y % c) / c
    ring = np.maximum(np.abs(u - 0.5), np.abs(v - 0.5))      # square rings
    dot = np.clip((0.22 - ring) / 0.08, 0, 1)                 # light center
    edge = np.clip((ring - 0.38) / 0.12, 0, 1)                # dark gaps
    yarn = fbm(px, px, 64, 2, 91)
    yellow, cream, shade = srgb((214, 166, 62)), srgb((238, 222, 180)), srgb((150, 108, 36))
    img = yellow * (1 - dot[..., None]) + cream * dot[..., None]
    img = img * (1 - 0.6 * edge[..., None]) + shade * 0.6 * edge[..., None]
    save(name, img * (0.92 + 0.16 * yarn[..., None]))


def boucle(name, color, seed, px=512, depth=1.0):
    """Bouclé: soft fabric made of tiny loops (green sofa, cream armchair)."""
    loops = value_noise(px, px, 90, 90, seed)
    loops2 = value_noise(px, px, 150, 150, seed + 1)
    clump = fbm(px, px, 12, 3, seed + 2)
    n = np.clip((loops * 0.6 + loops2 * 0.4 - 0.35) * 2.2, 0, 1)
    n = n ** 1.5
    tone = 1 - depth * (0.32 - 0.42 * n - 0.18 * (clump - 0.5))
    save(name, srgb(color) * tone[..., None])


def rug_weave(px=1024):
    """Heathered beige wool rug with soft ribs (b2-11)."""
    name = "rug_weave"
    x, y, W = grid(px, name)
    rib = np.sin(y * 2 * np.pi / 0.006) * 0.5 + 0.5
    knot = np.sin(x * 2 * np.pi / 0.004 + rib * 2) * 0.5 + 0.5
    heather = rng.random((px, px)).astype(np.float32)
    mix = (heather > 0.55)[..., None]
    light, dark = srgb((196, 184, 164)), srgb((148, 138, 122))
    img = np.where(mix, light, dark)
    img = img * (0.82 + 0.12 * rib[..., None] + 0.08 * knot[..., None])
    soft = fbm(px, px, 6, 3, 101)[..., None]
    save(name, img * (0.95 + 0.1 * soft))


def linen(name, color, seed, px=512):
    """Linen curtains: uneven threads (slubs) both ways."""
    x, y, W = grid(px, name)
    sx = value_noise(px, px, 1, 160, seed)
    sy = value_noise(px, px, 220, 1, seed + 1)
    thick_x = np.clip((value_noise(px, px, 1, 300, seed + 2) - 0.8) * 5, 0, 1) * 0.07
    thick_y = np.clip((value_noise(px, px, 300, 1, seed + 3) - 0.8) * 5, 0, 1) * 0.05
    w = weave(x, y, 0.0024, sx, sy)
    tone = 0.88 + 0.12 * w + thick_x - thick_y
    save(name, srgb(color) * tone[..., None])


def leather(name, color, seed, px=512):
    """Leather with a fine pebble grain (chair seats)."""
    a = value_noise(px, px, 70, 70, seed)
    b = value_noise(px, px, 140, 140, seed + 1)
    cells = np.abs(np.sin((a * 0.7 + b * 0.3) * 18))
    wear = fbm(px, px, 4, 4, seed + 2)
    tone = 0.85 + 0.12 * cells + 0.16 * (wear - 0.5)
    save(name, srgb(color) * tone[..., None])


def rice_paper(px=512):
    """Paper lantern: rice paper with fibers and thin ribs (b2-11)."""
    name = "rice_paper"
    x, y, W = grid(px, name)
    fibers = value_noise(px, px, 8, 200, 121) * 0.6 + value_noise(px, px, 200, 8, 122) * 0.4
    ribs = np.clip(1 - np.abs(((y / 0.025) % 1) - 0.5) * 30, 0, 1)
    tone = 0.92 + 0.10 * (fibers - 0.5) - 0.12 * ribs
    save(name, srgb((240, 232, 214)) * tone[..., None])


if __name__ == "__main__":
    floor_chevron()
    wall_paint()
    tiles_vertical("tile_green", srgb((226, 232, 205)), srgb((110, 178, 105)))
    tiles_vertical("tile_blue", srgb((232, 234, 236)), srgb((176, 198, 222)))
    floor_bath()
    walnut()
    mosaic()
    ceiling_strips()
    stone_counter()
    rattan()
    walnut(name="walnut_dark", base_c=(78, 46, 28), dark_c=(44, 24, 13), seed=131)
    cotton()
    throw_yellow()
    boucle("boucle_green", (86, 98, 46), 141)
    boucle("boucle_cream", (226, 216, 198), 151, depth=0.45)
    rug_weave()
    linen("linen_sheer", (242, 240, 234), 161)
    linen("linen_beige", (168, 140, 102), 171)
    leather("leather_black", (26, 23, 21), 181)
    leather("leather_tan", (150, 86, 44), 191)
    rice_paper()
