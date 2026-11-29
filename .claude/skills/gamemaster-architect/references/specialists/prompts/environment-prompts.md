# Environment Prompt Library

Reusable prompts for skyboxes, concept art, 2D backgrounds and modular kit pieces. Guidance is in `references/specialists/environments.md`. For single props use `tripo-prompts.md`; for surfaces use `texture-prompts.md`.

**How to use:**
1. Write the level brief and asset list first (`environments.md` §3 and §6).
2. Pick the closest prompt type, replace every `<...>` placeholder, and reuse the project's exact style words.
3. Give the user the final prompts in a code block with settings. Say clearly that nothing has been generated until they run the tool.

---

## Skybox (360°)

```
<Time of day> sky over <distant landscape>, <weather and clouds>, <color palette>, <art style>, distant elements only, level horizon, no close objects, no people, no text
```
- **Realistic:** `Late afternoon sky over distant snowy mountains, scattered soft clouds, warm golden light, realistic, distant elements only, level horizon, no close objects, no people, no text`
- **Stylized:** `Night sky over a fantasy floating island archipelago far away, purple and teal nebula, bright stars, painterly stylized, distant elements only, level horizon, no close objects, no text`

## Concept art / mood board (reference only)

```
Concept art of <location>, <camera view>, <art style>, <time of day and lighting>, <key landmarks>, <mood>, <color palette>
```
- **Example:** `Concept art of an abandoned dwarven forge hall, wide third-person view, stylized hand-painted, warm lava glow and cold blue shadows, giant anvil statue as landmark, ominous mood, orange and teal palette`

## 2D background and parallax layers

Generate each layer separately so they can scroll at different speeds:
```
<Layer: far | mid | near> background layer for a 2D side-scrolling game, <scene>, <art style>, <palette>, horizontally tileable, <transparent or plain background for mid/near>, no characters, no text
```
- **Example (far):** `Far background layer for a 2D side-scrolling game, misty pine forest hills, flat pastel vector style, blue and green palette, horizontally tileable, no characters, no text`

## Modular kit piece (3D, via the 3D specialist)

```
<Piece name>, <art style>, exactly <width> m wide, <height> m tall and <depth> m thick, <materials>, flat base, straight edges where it joins other pieces, modular game environment piece, single object, centered
```
- **Example:** `Dungeon wall with arched doorway, stylized hand-painted look, exactly 4 m wide, 4 m tall and 0.5 m thick, grey stone blocks with wooden door frame, flat base, straight edges where it joins other pieces, modular game environment piece, single object, centered`

## 2D tileset

```
<Tile set name> tileset for a 2D <top-down | side-view> game, <tile size> px tiles, <art style>, <palette>, includes <ground, edges, corners, platforms>, consistent lighting from <direction>, grid-aligned, no text
```
- **Example:** `Grassy cliff tileset for a 2D side-view platformer, 32 px tiles, pixel art, bright greens and browns, includes ground, edges, inner and outer corners, floating platforms, consistent lighting from top left, grid-aligned, no text`

## Re-prompt fixes

| Result problem | Change the prompt |
|---|---|
| Objects close to the camera in skybox | Add "distant elements only, no close objects" |
| Tilted horizon | Add "level horizon" |
| Tiles don't match edges | State tile size and "grid-aligned, seamless edges" |
| Inconsistent style across pieces | Copy exact style words and palette from approved assets |
| Too busy for gameplay | Add "simple readable shapes, low detail in walkable areas" |
