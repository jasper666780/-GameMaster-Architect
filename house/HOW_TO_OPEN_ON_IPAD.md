# Your home in 3D: how to open it on your iPad

Home: 博望园 3号楼 1101. Real size: 13.9 m × 7.3 m, ceiling 2.48 m.

## The files

| File | What it is |
|---|---|
| `output/home.usdz` | **Start with this one.** No ceiling, like a doll house. You can look into every room from above. |
| `output/home_walk.usdz` | With the ceiling. For standing *inside* the rooms in AR. |
| `output/home.blend` | The Blender file, for a computer with Blender (free). It does not open on iPad. |
| `output/previews/` | The pictures from each step. |

## Step 1: Put the file on your iPad

**Option A, from this chat:** tap the file I sent you, then tap **Share** (the square with the arrow), then **Save to Files**.

**Option B, from GitHub:** in Safari, open the repository, go to `house/output/`, tap `home.usdz`, then tap **Download raw file**. It opens right away.

## Step 2: Look at it

1. Open the **Files** app and tap `home.usdz`.
2. **Turn it:** drag with one finger.
3. **Zoom:** pinch with two fingers.
4. **Move it:** drag with two fingers.

## Step 3: AR (see it in your room)

1. Tap **AR** at the top.
2. Point the iPad at the floor and move it slowly until the home appears.
3. The home is shown at **real size (100%)**. Pinch to make it smaller.
   Double-tap to go back to 100%.
4. Real size is big (about 14 × 7 m), so a park or an empty parking lot works best.
   You can also make it small and put it on a table.

**Walk inside at full size:** open `home_walk.usdz` in a big open space and tap **AR**.
Walk into the home with the iPad. The walls are exactly where the real walls will be.

## Good to know

- On the iPad the light is simpler than in the pictures. The iPad uses its own light.
  The lamps glow, but they don't light up the rooms like in Blender.
- The furniture is a simple copy, not the exact same products.
- Plants, books and paintings are not in the model yet.

---

### For a computer (technical)

The model is built by scripts in `blender/` (Blender 5.0 as a Python module):

```
python blender/make_textures.py                     # texture pictures -> textures/
STEP=4 python blender/build_home.py                 # model + preview pictures
python blender/export_usdz.py output/home_step4.blend   # iPad files
```
