"""Download the real-photo textures (free, CC0, no sign-in needed).

Sources:
  Poly Haven  https://polyhaven.com   (CC0)
  ambientCG   https://ambientcg.com    (CC0)

Files go to house/source/photo_textures/<id>/ as color.jpg, rough.jpg and
normal.jpg (OpenGL style). They are not stored in git: run this again to get
them back. real_textures.py then turns them into the home's textures.

Run:  python house/blender/fetch_textures.py
"""
import io
import json
import os
import sys
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.path.join(HERE, "..", "source", "photo_textures")
UA = {"User-Agent": "home-model-texture-fetch/1.0"}

# id -> source. Poly Haven ids are lower case, ambientCG ids are CamelCase.
POLYHAVEN = ["oak_veneer_01", "walnut_veneer", "painted_plaster_wall",
             "cotton_jersey", "waffle_pique_cotton", "curly_teddy_natural",
             "rough_linen", "poly_wool_herringbone", "brown_leather"]
AMBIENTCG = ["Tiles031", "Marble012", "Wicker010A"]


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)


def polyhaven(aid, res="2k"):
    out = os.path.join(DL, aid)
    if os.path.exists(os.path.join(out, "normal.jpg")):
        return
    files = json.loads(get(f"https://api.polyhaven.com/files/{aid}"))
    info = json.loads(get(f"https://api.polyhaven.com/info/{aid}"))
    for key, name in (("Diffuse", "color"), ("Rough", "rough"), ("nor_gl", "normal")):
        save(os.path.join(out, name + ".jpg"), get(files[key][res]["jpg"]["url"]))
    dims = info.get("dimensions") or [1000, 1000]          # millimeters
    save(os.path.join(out, "info.json"), json.dumps(
        {"source": f"https://polyhaven.com/a/{aid}", "license": "CC0",
         "size_m": [dims[0] / 1000, dims[1] / 1000]}).encode())
    print("got", aid)


def ambientcg(aid, res="2K"):
    out = os.path.join(DL, aid)
    if os.path.exists(os.path.join(out, "normal.jpg")):
        return
    z = zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={aid}_{res}-JPG.zip")))
    want = {"_Color.jpg": "color", "_Roughness.jpg": "rough", "_NormalGL.jpg": "normal"}
    for n in z.namelist():
        for end, name in want.items():
            if n.endswith(end) and "/" not in n:
                save(os.path.join(out, name + ".jpg"), z.read(n))
    save(os.path.join(out, "info.json"), json.dumps(
        {"source": f"https://ambientcg.com/view?id={aid}", "license": "CC0"}).encode())
    print("got", aid)


if __name__ == "__main__":
    for a in POLYHAVEN:
        polyhaven(a)
    for a in AMBIENTCG:
        ambientcg(a)
    print("all textures in", os.path.abspath(DL), file=sys.stderr)
