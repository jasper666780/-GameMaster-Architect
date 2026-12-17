# Materials: closest real products and the photo textures used

The blueprint and the designer's pictures don't name exact products, so each
surface uses the **closest real product type**. It was searched online and
checked against the designer's renders. The surface detail comes from real
photos (free, CC0, no sign-in needed). The colors are matched to the renders.

Get the photos: `python house/blender/fetch_textures.py`
Make the textures: `python house/blender/real_textures.py`
Use the old hand-made textures instead: `REAL_TEX=0` when you run build_home.py.

| Surface | Closest real product type | Real size used | Photo source (CC0) |
|---|---|---|---|
| Floors (all rooms) | Light oak engineered chevron (鱼骨拼), 45°, UV lacquer | planks 600 × 120 mm, 1.5 mm bevel | Poly Haven `oak_veneer_01` (each plank cut from the photo) |
| Walls, ceilings | Warm cream matt emulsion paint on smooth plaster | photo covers 2.0 m | Poly Haven `painted_plaster_wall` |
| Bathroom 1 walls | Zellige-look glossy ceramic, moss green, stacked upright (like Equipe Artisan Moss Green 6.5 × 20 cm) | tiles 65 × 200 mm, 2 mm grout | Tile layout made to size; glaze made wavy (tile photos had grout in them) |
| Bathroom 2 walls | Same tile, pale blue (like Equipe Artisan Aqua) | 65 × 200 mm | same as above |
| Bathroom floors | Stone-look porcelain, light warm grey, matt | 600 × 600 mm | ambientCG `Marble012` (calmed down) |
| Doors, shelves, sideboard | Walnut veneer | photo covers 1.8 m | Poly Haven `walnut_veneer` |
| Dark wood (lamps, chairs) | Smoked / dark walnut | 1.8 m | Poly Haven `walnut_veneer`, darkened |
| Kitchen counters | White quartz stone with soft veins | 1.0 m | ambientCG `Marble012` |
| Sofa, lounge chair | Bouclé (curly wool loop) fabric, olive green / cream | photo covers 0.33 m | Poly Haven `curly_teddy_natural` |
| Bed sheets, pillows | Cotton jersey | 0.26 m | Poly Haven `cotton_jersey` |
| Throw blanket | Waffle cotton, mustard | 0.28 m | Poly Haven `waffle_pique_cotton` |
| Rug | Wool herringbone weave | 0.27 m | Poly Haven `poly_wool_herringbone` |
| Curtains, duvets | Linen (sheer white and oat) | 0.27 m | Poly Haven `rough_linen` |
| Dining chair seats, armchair | Leather, black / tan | 0.40 m | Poly Haven `brown_leather` |
| Rattan cabinet fronts | Woven rattan | 0.30 m | ambientCG `Wicker010A` |

Still hand-made (no close free photo): glass mosaic in the entry, bathroom
metal ceiling strips and the rice paper lamp.

Plank and tile sizes are from real catalogues: 45° chevron oak is sold in
90–120 mm widths and 510–600 mm lengths, and zellige-look wall tiles are sold
as 65 × 200 mm and 75 × 300 mm.
