# Tripo AI Prompt Library

Reusable text-to-3D prompts for Tripo AI. Guidance on settings, export and review is in `references/specialists/3d-models.md`.

**How to use:**
1. Pick the closest category and example.
2. Replace every `<...>` placeholder. Use the project's exact style words.
3. Add the negative constraints line (or the tool's negative prompt field, if it has one).
4. Keep the prompt short. All prompts here are under 1024 characters; check Tripo's current limit.
5. Give the user the final prompt in a code block, with the recommended settings. Say clearly that nothing has been generated until they run it.

---

## Master template

```
<Subject>, <art style>, <shape/silhouette>, <proportions and real size>, <key details and materials>, <pose or orientation>, <intended use>, single object, centered
```

Negative constraints:
```
no base, no pedestal, no ground plane, no background objects, no text, no logos, no extra characters
```

## Style modifiers

| Style | Wording to add |
|---|---|
| Stylized / hand-painted | stylized, chunky simplified shapes, exaggerated proportions, hand-painted look |
| Realistic | realistic, accurate real-world proportions, fine surface detail |
| Low-poly faceted | low-poly, flat faceted surfaces, simple geometric shapes |
| Toon | cartoon style, smooth rounded shapes, bold readable forms |
| Voxel | voxel style, made of small cubes, blocky |

Use one style per project, and the same wording for every asset.

---

## Characters

Template:
```
<Role/character type>, <style>, <body type and proportions>, <height>, <clothing and gear>, <one or two distinctive features>, A-pose with arms away from body and legs slightly apart, empty hands, symmetrical, game-ready character, single character, centered
```
- **Stylized:** `Young ranger, stylized hand-painted look, slim athletic build with slightly oversized head and hands, about 1.7 m tall, hooded green cloak, leather bracers, quiver on back, A-pose with arms away from body and legs slightly apart, empty hands, symmetrical, game-ready character for a third-person camera, single character, centered`
- **Realistic:** `Medieval town guard, realistic, average adult proportions, about 1.8 m tall, padded gambeson, chainmail coif, leather belt and boots, A-pose with arms away from body and legs slightly apart, empty hands, symmetrical, game-ready character, single character, centered`

## Creatures

Template:
```
<Creature type>, <style>, <body plan: legs, wings, tail>, <size>, <skin/fur/scales and colors>, <distinctive features>, neutral standing pose with limbs apart, game-ready creature, single creature, centered
```
- **Stylized:** `Small forest fox spirit, stylized toon look, four legs, large bushy tail, about 60 cm long, soft orange fur with glowing blue tail tip, big ears and eyes, neutral standing pose with legs apart, game-ready creature, single creature, centered`
- **Realistic:** `Giant cave spider, realistic, eight long jointed legs, body about 1.2 m across, dark brown chitin with lighter bands, small clustered eyes, neutral standing pose with legs spread evenly, game-ready creature, single creature, centered`

## Enemies

Enemies must read clearly at gameplay distance and look different from the player.

Template:
```
<Enemy type>, <style>, <bold silhouette description>, <proportions and size>, <armor/weapon details>, <color accent different from the player>, A-pose with arms away from body, game-ready enemy, readable at a distance, single character, centered
```
- **Stylized:** `Goblin brute, stylized cartoon look, wide triangular silhouette, large torso and short legs, about 1.4 m tall, rusty armor plates, spiked shoulder pad, red war paint accents, A-pose with arms away from body, empty hands, game-ready enemy, readable at a distance, single character, centered`
- **Realistic:** `Undead knight, realistic, tall narrow silhouette with a horned helmet, about 2 m tall, rusted plate armor, torn dark cloak, faint green glow in the visor, A-pose with arms away from body, empty hands, game-ready enemy, readable at a distance, single character, centered`

## Props

Template:
```
<Object>, <style>, <shape>, <real size>, <materials and details>, <state: open/closed, new/worn>, flat base, standing upright, game-ready prop, single object, centered
```
- **Stylized:** `Treasure chest, stylized hand-painted look, rounded box shape with a curved lid, about 0.8 m wide, wooden planks with iron bands and a large padlock, lid closed, flat base, standing upright, game-ready prop, single object, centered`
- **Realistic:** `Wooden barrel, realistic, classic bulging cylinder, about 0.9 m tall, oak staves with three iron hoops, slightly worn, flat base, standing upright, game-ready prop, single object, centered`

## Weapons

State the real length and which end is the grip; the pivot will be set at the grip.

Template:
```
<Weapon type>, <style>, <overall shape>, <total length>, <part-by-part materials: blade/head, guard, grip, pommel>, <wear level>, laid flat, straight, no sheath, no hand, game-ready weapon, single object, centered
```
- **Stylized:** `One-handed fantasy sword, stylized look, broad slightly curved blade, about 90 cm long, bright steel blade, gold crossguard with wing shapes, blue wrapped grip, round gem pommel, laid flat, straight, no sheath, no hand, game-ready weapon, single object, centered`
- **Realistic:** `Arming sword, realistic, straight double-edged blade, about 95 cm long, steel blade with a fuller, brass crossguard, dark brown leather-wrapped grip, round pommel, light scratches, laid flat, straight, no sheath, no hand, game-ready weapon, single object, centered`

## Environment objects

Give modular sizes so pieces snap to the level grid.

Template:
```
<Object>, <style>, <shape>, <exact dimensions for the grid>, <materials and details>, flat base, straight vertical sides where it joins other pieces, game-ready environment piece, single object, centered
```
- **Stylized:** `Stone wall segment, stylized hand-painted look, chunky irregular stones, exactly 2 m wide, 3 m tall and 0.5 m thick, grey stones with moss on top, flat base, straight vertical sides where it joins other pieces, game-ready environment piece, single object, centered`
- **Realistic:** `Pine tree, realistic, tall conical shape, about 8 m tall, straight trunk with rough bark, dense dark green needles, no ground or grass, flat base at the trunk, game-ready environment piece, single object, centered`

---

## Image-to-3D reference checklist

Use instead of a text prompt when a reference image exists:
- [ ] One object only, fully visible, not cropped.
- [ ] Front or three-quarter view; characters in A-pose or T-pose.
- [ ] Plain, uncluttered background; even lighting; no strong shadows.
- [ ] No text, watermarks or UI.
- [ ] Style matches the project's other assets.

## Re-prompt fixes

| Result problem | Change the prompt |
|---|---|
| Base, pedestal or ground added | Add "no base, no pedestal, no ground plane" |
| Arms fused to body | "A-pose, arms away from body, legs slightly apart" |
| Wrong proportions | Add ratios and real size ("head one-quarter of height", "blade 75 cm") |
| Too much small detail | Fewer details; add "simplified shapes, low detail" |
| Two objects or a scene | "single object, centered, no background objects" |
| Style doesn't match other assets | Copy the exact style words used for the approved assets |
