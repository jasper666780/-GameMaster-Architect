"""Turn the downloaded real photos into the home's textures.

Run fetch_textures.py first. This writes, into house/textures/:
  <name>.jpg        color
  <name>_rough.jpg  roughness (mean 0.5; build_home scales it per material)
  <name>_nor.jpg    normal map (OpenGL style)
and real_sizes.json with the real size in meters each picture covers, plus
the normal strength. build_home.py picks these up instead of the old
hand-made pictures (those stay as a fallback).

Colors are matched to the designer's renders (the same colors the hand-made
pictures used), so only the surface detail changes, not the look.

Run:  python house/blender/real_textures.py
"""
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "source", "photo_textures")
OUT = os.path.join(HERE, "..", "textures")
rng = np.random.default_rng(1101)
SIZES, NORMAL = {}, {}


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------
def load(aid, kind, gray=False):
    im = Image.open(os.path.join(SRC, aid, kind + ".jpg"))
    im = im.convert("L" if gray else "RGB")
    return np.asarray(im, np.float32) / 255.0


def info(aid):
    with open(os.path.join(SRC, aid, "info.json")) as f:
        return json.load(f)


def save_rgb(name, img, q=90):
    img = np.clip(img, 0, 1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(
        os.path.join(OUT, name + ".jpg"), quality=q, optimize=True)


def save_gray(name, img, q=90):
    img = np.clip(img, 0, 1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8), "L").save(
        os.path.join(OUT, name + ".jpg"), quality=q, optimize=True)


def srgb(c):
    return np.array(c, np.float32) / 255.0


def match(img, target, contrast=1.0):
    """Keep the photo's detail, move its average color onto target."""
    mean = img.reshape(-1, 3).mean(0)
    lum = img.mean(2, keepdims=True) / max(mean.mean(), 1e-4)       # brightness detail
    chroma = img / np.maximum(img.mean(2, keepdims=True), 1e-4)
    mchroma = mean / mean.mean()
    hue = 1 + 0.5 * (chroma / mchroma - 1)                           # a little of the photo's hue
    return target * (1 + contrast * (lum - 1)) * hue


def rough_norm(r):
    """Roughness map with average 0.5, so the material decides the level."""
    return np.clip(0.5 * r / max(r.mean(), 1e-4), 0, 1)


def normal_from_height(h, strength):
    """h: height in pixels' units. Returns an OpenGL normal map 0..1."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    n = np.dstack([-dx * strength, dy * strength, np.ones_like(h)])   # image rows go down, V goes up
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def blend_normals(a, b):
    """Add two normal maps (0..1) together (whiteout blend)."""
    a, b = a * 2 - 1, b * 2 - 1
    n = np.dstack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def resize(img, w, h):
    if img.ndim == 2:
        return np.asarray(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "L")
                          .resize((w, h), Image.LANCZOS), np.float32) / 255
    return np.asarray(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
                      .resize((w, h), Image.LANCZOS), np.float32) / 255


def sample(src, uy, ux):
    """Nearest-pixel lookup, wrapping (all photos repeat without a seam)."""
    h, w = src.shape[:2]
    return src[(uy.astype(np.int64) % h), (ux.astype(np.int64) % w)]


def photo(name, aid, target, contrast=1.0, rot=False, nstrength=1.0, px=None, size=None):
    """A texture straight from one photo, color matched."""
    c, r, n = load(aid, "color"), load(aid, "rough", True), load(aid, "normal")
    if rot:                                    # turn 90 degrees, e.g. grain up the door
        c, r, n = np.rot90(c), np.rot90(r), np.rot90(n).copy()
        n = n[..., [1, 0, 2]]
        n[..., 0] = 1 - n[..., 0]
    if px:
        c, r, n = resize(c, px, px), resize(r, px, px), resize(n, px, px)
    save_rgb(name, match(c, srgb(target), contrast))
    save_gray(name + "_rough", rough_norm(r))
    save_rgb(name + "_nor", n, q=95)
    sz = size or info(aid).get("size_m", [1.0, 1.0])
    SIZES[name] = [float(sz[0]), float(sz[1])]
    NORMAL[name] = nstrength
    print("made", name, "from", aid, SIZES[name])


# ---------------------------------------------------------------------------
# 1. Chevron oak floor: every plank cut from the real oak photo
#    Real product type: 45 degree oak chevron, 120 x 600 mm planks
# ---------------------------------------------------------------------------
def floor_chevron(px=3072):
    L, Wp = 0.600, 0.120                    # plank long edge and width (m)
    col_w = L / np.sqrt(2)                  # column width across the room
    seam = Wp * np.sqrt(2)                  # plank repeat along the column
    W = 6 * col_w                           # 2.546 m picture, repeats exactly
    oak_c, oak_r = load("oak_veneer_01", "color"), load("oak_veneer_01", "rough", True)
    oak_m = info("oak_veneer_01")["size_m"][0]
    sp = oak_c.shape[0] / oak_m             # photo pixels per meter

    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    col = np.floor(x / col_w).astype(int)
    u = x - col * col_w
    d = np.where(col % 2 == 0, 1.0, -1.0)
    v = y + d * u
    k = np.floor(v / seam).astype(int)
    nk = int(round(W / seam))
    pid = (col % 6) * 100 + (k % nk)

    # each plank: its own random part of the photo, flipped or not, and a tone
    ids = np.arange(600)
    oy, ox = rng.random(600) * oak_m, rng.random(600) * oak_m
    flip = np.where(rng.random(600) < 0.5, -1.0, 1.0)
    tone = rng.normal(0, 0.05, 600)
    warm = rng.normal(0, 0.02, 600)
    across = (v - k * seam) / np.sqrt(2)                  # 0..0.12 across the plank
    along = (u - d * y) / np.sqrt(2)                      # along the plank
    sy = (oy[pid] + along * flip[pid]) * sp               # grain runs along the plank
    sx = (ox[pid] + across) * sp
    col_img = sample(oak_c, sy, sx)
    rough = sample(oak_r, sy, sx)

    # color: keep real grain, match the warm light oak of the renders
    img = match(col_img, srgb((186, 152, 112)), contrast=1.1)
    img *= (1 + tone[pid])[..., None]
    img[..., 0] *= 1 + warm[pid]
    img[..., 2] *= 1 - warm[pid]

    # small bevel between planks: darker line and a groove in the normal map
    e1 = np.minimum(u, col_w - u) / np.sqrt(2) * np.sqrt(2)
    e2 = np.minimum(across, Wp - across)
    edge = np.minimum(e1, e2)
    groove = np.clip(edge / 0.0015, 0, 1)                 # 1.5 mm bevel
    img *= (0.62 + 0.38 * groove)[..., None]
    rough = np.where(edge < 0.0008, rough * 1.4, rough)

    lum = col_img.mean(2)
    height = groove * 3.0 + (lum - lum.mean()) * 0.8      # bevel + faint grain
    nor = normal_from_height(height, 1.0)
    save_rgb("floor_chevron_oak", img)
    save_gray("floor_chevron_oak_rough", rough_norm(rough))
    save_rgb("floor_chevron_oak_nor", nor, q=95)
    SIZES["floor_chevron_oak"] = [W, W]
    NORMAL["floor_chevron_oak"] = 0.6
    print("made floor_chevron_oak", W)


# ---------------------------------------------------------------------------
# 2. Bathroom walls: zellige-look glossy tiles, 65 x 200 mm, stacked upright
#    (like Equipe Artisan 6.5 x 20 cm). Glaze detail from a real tile photo.
# ---------------------------------------------------------------------------
def tiles_vertical(name, light, deep, px_w=1170):
    tw, th = 0.065, 0.200
    W, Hm = tw * 18, 2.48                  # one picture = full wall height
    px_h = int(round(px_w * Hm / W))
    s = px_w / W                           # pixels per meter
    y, x = np.mgrid[0:px_h, 0:px_w].astype(np.float32)
    xm, ym = x / s, (px_h - 1 - y) / s     # ym = height from floor
    ti, tj = np.floor(xm / tw).astype(int), np.floor(ym / th).astype(int)
    lu, lv = xm - ti * tw, ym - tj * th
    tid = (tj % 13) * 18 + ti % 18

    # glaze detail: soft random ripples (the tile photos have grout in them,
    # so the glaze is made smooth and wavy here, like the zellige-look tiles)
    from PIL import ImageFilter
    def soft_noise(radius, seed):
        r = np.random.default_rng(seed).random((px_h, px_w)).astype(np.float32)
        im = Image.fromarray((r * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius))
        a = np.asarray(im, np.float32)
        return (a - a.mean()) / max(a.std(), 1e-4)
    detail = soft_noise(6, 7) * 0.6 + soft_noise(2, 8) * 0.4
    rough = 0.5 + 0.08 * soft_noise(10, 9)
    # color: lighter near floor and ceiling, strongest at 1.0-1.5 m (renders)
    band = np.exp(-((ym - 1.25) / 0.6) ** 2)
    jit = rng.normal(0, 0.07, 400)[tid]
    t = np.clip(band + jit * band, 0, 1)[..., None]
    img = light * (1 - t) + deep * t
    img *= (1 + 0.035 * detail)[..., None]
    # handmade glaze: thinner and lighter at the edges, pooled in the middle
    ex = np.minimum(lu, tw - lu) / tw
    ey = np.minimum(lv, th - lv) / th
    edge = np.minimum(ex * 3.0, ey * 1.0)
    pool = np.clip(edge / 0.08, 0, 1)
    img *= (1.07 - 0.07 * pool)[..., None]
    wave = np.sin(ym * 95 + ti * 1.7) * np.sin(xm * 60 + tj * 2.1)
    # grout 2 mm, off-white
    gx = np.minimum(lu, tw - lu) < 0.001
    gy = np.minimum(lv, th - lv) < 0.001
    grout = gx | gy
    img[grout] = srgb((232, 230, 222))
    rough = np.where(grout, 1.6, rough)

    height = pool * 1.5 + 0.35 * wave + 0.5 * detail
    height = np.where(grout, -0.6, height)
    nor = normal_from_height(height * 1.2, 1.0)
    save_rgb(name, img)
    save_gray(name + "_rough", rough_norm(rough))
    save_rgb(name + "_nor", nor, q=95)
    SIZES[name] = [W, Hm]
    NORMAL[name] = 0.3
    print("made", name)


# ---------------------------------------------------------------------------
# 3. Bathroom floor: 600 x 600 stone-look porcelain, real marble photo
# ---------------------------------------------------------------------------
def floor_bath(px=2048):
    W, t = 1.2, 0.6
    m_c, m_r = load("Marble012", "color"), load("Marble012", "rough", True)
    mp = m_c.shape[0] / 1.0
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) * (W / px)
    ti, tj = np.floor(x / t).astype(int), np.floor(y / t).astype(int)
    tid = (tj % 2) * 2 + ti % 2
    oy, ox = rng.random(4), rng.random(4)
    lu, lv = x - ti * t, y - tj * t
    c = sample(m_c, (oy[tid] + lv) * mp, (ox[tid] + lu) * mp)
    r = sample(m_r, (oy[tid] + lv) * mp, (ox[tid] + lu) * mp)
    img = match(c, srgb((228, 222, 210)), contrast=0.35)
    img = img * 0.25 + img.mean(2, keepdims=True) * 0.75 * (srgb((228, 222, 210)) / srgb((228, 222, 210)).mean())
    grout = (np.minimum(lu, t - lu) < 0.0015) | (np.minimum(lv, t - lv) < 0.0015)
    img[grout] = srgb((200, 194, 182))
    r = np.where(grout, 2.0 * r.mean(), r)
    h = np.where(grout, -1.0, 0.0) + (c.mean(2) - c.mean()) * 0.2
    save_rgb("tile_floor_bath", img)
    save_gray("tile_floor_bath_rough", rough_norm(r))
    save_rgb("tile_floor_bath_nor", normal_from_height(h * 2, 1.0), q=95)
    SIZES["tile_floor_bath"] = [W, W]
    NORMAL["tile_floor_bath"] = 0.7
    print("made tile_floor_bath")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    floor_chevron()
    tiles_vertical("tile_green", srgb((226, 232, 205)), srgb((110, 178, 105)))
    tiles_vertical("tile_blue", srgb((232, 234, 236)), srgb((176, 198, 222)))
    floor_bath()
    # walls and ceiling: real painted plaster, warm cream paint
    photo("wall_paint", "painted_plaster_wall", (232, 222, 204), 0.12, nstrength=0.25)
    # wood: real walnut veneer, grain up and down like on the doors
    photo("walnut", "walnut_veneer", (122, 80, 51), 1.0, nstrength=0.3)
    photo("walnut_dark", "walnut_veneer", (70, 41, 24), 1.0, nstrength=0.3)
    # kitchen counter: real white marble photo, kept calm like quartz stone
    photo("stone_counter", "Marble012", (228, 222, 210), 0.35, nstrength=0.2, size=[1.0, 1.0])
    # fabrics
    photo("boucle_green", "curly_teddy_natural", (86, 98, 46), 1.0, nstrength=1.0, px=1024)
    photo("boucle_cream", "curly_teddy_natural", (226, 216, 198), 0.7, nstrength=1.0, px=1024)
    photo("cotton", "cotton_jersey", (236, 234, 228), 0.5, nstrength=0.6, px=1024)
    photo("throw_yellow", "waffle_pique_cotton", (204, 158, 62), 1.0, nstrength=1.0, px=1024)
    photo("rug_weave", "poly_wool_herringbone", (176, 165, 146), 1.0, nstrength=1.0, px=1024)
    photo("linen_sheer", "rough_linen", (242, 240, 234), 0.4, nstrength=0.5, px=1024)
    photo("linen_beige", "rough_linen", (168, 140, 102), 1.0, nstrength=0.8, px=1024)
    photo("leather_black", "brown_leather", (26, 23, 21), 1.0, nstrength=0.7, px=1024)
    photo("leather_tan", "brown_leather", (150, 86, 44), 1.0, nstrength=0.7, px=1024)
    photo("rattan", "Wicker010A", (176, 140, 95), 1.0, nstrength=1.0, px=1024, size=[0.3, 0.3])
    with open(os.path.join(OUT, "real_sizes.json"), "w") as f:
        json.dump({"sizes": SIZES, "normal": NORMAL}, f, indent=1)
    print("done")
