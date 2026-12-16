"""Write the blueprint sizes onto the top view, next to the model's own sizes.

usage: python dims_overlay.py top_view.png out.png
Each number is the model's length in mm. A green tick means it is within
10 mm of the number printed on the blueprint (P-05/P-07); otherwise the
blueprint number is shown in red next to it.
"""
import ast
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "build_home.py"), encoding="utf-8").read()
S = float(re.search(r"^S = ([0-9.]+)", src, re.M).group(1))
X0, Y0 = map(int, re.search(r"^X0, Y0 = (\d+), (\d+)", src, re.M).groups())
SNAP_X = ast.literal_eval(re.search(r"SNAP_X = (\{.*?\})", src, re.S).group(1))
SNAP_Y = ast.literal_eval(re.search(r"SNAP_Y = (\{.*?\})", src, re.S).group(1))


def X(px):
    return (SNAP_X.get(px, px) - X0) * S


def Y(py):
    return (Y0 - SNAP_Y.get(py, py)) * S


W_IMG, H_IMG, ORTHO = 2000, 1100, 14.6
PPM = W_IMG / ORTHO
CX, CY = X((65 + 2408) / 2), Y((47 + 1280) / 2)
PAD = 170


def img(x, y):
    return PAD + W_IMG / 2 + (x - CX) * PPM, PAD + H_IMG / 2 - (y - CY) * PPM


top = Image.open(sys.argv[1]).convert("RGB")
canvas = Image.new("RGB", (W_IMG + 2 * PAD, H_IMG + 2 * PAD), "white")
canvas.paste(top, (PAD, PAD))
d = ImageDraw.Draw(canvas)
font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 17)
big = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
INK, OK, BAD = (40, 40, 40), (20, 140, 40), (200, 30, 30)
checked = bad = 0


def chain(points, plan_mm, fixed, axis, off):
    """Dimension chain: points in plan px along axis, at plan coordinate `fixed`."""
    global checked, bad
    for a, b, want in zip(points, points[1:], plan_mm):
        if axis == "x":
            mm = round((X(b) - X(a)) * 1000)
            p1, p2 = img(X(a), Y(fixed)), img(X(b), Y(fixed))
            p1, p2 = (p1[0], p1[1] + off), (p2[0], p2[1] + off)
        else:
            mm = round((Y(a) - Y(b)) * 1000)
            p1, p2 = img(X(fixed), Y(a)), img(X(fixed), Y(b))
            p1, p2 = (p1[0] + off, p1[1]), (p2[0] + off, p2[1])
        d.line([p1, p2], fill=INK, width=2)
        for p in (p1, p2):
            d.line([(p[0] - 7, p[1] + 7), (p[0] + 7, p[1] - 7)], fill=INK, width=3)
        good = abs(mm - want) <= 10
        checked += 1
        bad += not good
        txt = f"{mm}"
        mx, my = (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2
        if mm < 300:        # short piece: write its number a bit further out
            if axis == "x":
                my += 50 if off > 0 else -40
            else:
                mx += 42 if off > 0 else -42
        if axis == "x":
            w = d.textlength(txt, font=font)
            d.text((mx - w / 2, my - 30), txt, fill=INK, font=font)
            d.text((mx + w / 2 + 3, my - 28), "✓" if good else f"({want})",
                   fill=OK if good else BAD, font=small)
        else:
            t = Image.new("RGBA", (200, 30), (255, 255, 255, 0))
            td = ImageDraw.Draw(t)
            td.text((0, 0), txt, fill=INK, font=font)
            w = td.textlength(txt, font=font)
            td.text((w + 3, 2), "✓" if good else f"({want})", fill=OK if good else BAD,
                    font=small)
            t = t.rotate(90, expand=True)
            canvas.paste(t, (int(mx - 32), int(my - 100)), t)


# outside chain under the plan (P-07): balcony | wall | rooms | wall | entry
chain([95, 317, 365, 2022, 2042, 2366], [1310, 280, 9778, 120, 1912], 1280, "x", 60)
chain([95, 2366], [13400], 1280, "x", 125)
# room widths along the top (P-05)
chain([365, 759], [2330], 47, "x", -45)
chain([783, 1148], [2150], 47, "x", -45)
chain([1168, 1354], [1095], 47, "x", -45)
chain([1505, 1761], [1510], 47, "x", -45)
chain([1782, 2366], [3450], 47, "x", -45)
# east side chain (P-07): bedroom 2 | wall | kitchen | window | kitchen | wall | entry
chain([88, 637, 656, 737, 891, 1003, 1024, 1238], [3240, 110, 480, 911, 662, 122, 1265],
      2408, "y", 40)
chain([88, 1238], [6790], 2408, "y", 150)

d.text((PAD, 25), "Sizes in millimetres, measured on the model", fill=INK, font=big)
d.text((PAD, 70), f"✓ = same as the blueprint (within 1 cm):  {checked - bad} of {checked}",
       fill=OK, font=font)
canvas.save(sys.argv[2])
print("checked", checked, "bad", bad)
