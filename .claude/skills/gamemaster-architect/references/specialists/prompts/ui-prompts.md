# UI Art Prompt Library

Reusable prompts for UI icons, panels and backgrounds. Guidance is in `references/specialists/ui-ux.md`. Screen flow and layout are designed by Claude, not generated.

**How to use:**
1. Define the UI style sheet first (`ui-ux.md` §5) and reuse its exact words in every prompt.
2. Pick the closest prompt type and replace every `<...>` placeholder.
3. Never ask for text inside the image; text is added in the engine.
4. Give the user the final prompts in a code block with settings (size, background). Say clearly that nothing has been generated until they run the tool.

---

## Icon (single)

```
<Object> icon, <art style>, <view: front | three-quarter>, <outline style>, <palette>, centered, plain <transparent | solid color> background, no text, game UI icon, readable at <display size> px
```
- **Stylized:** `Health potion icon, stylized hand-painted fantasy, three-quarter view, dark brown outline, red liquid in a round glass bottle with cork, centered, transparent background, no text, game UI icon, readable at 64 px`
- **Flat/vector:** `Gear settings icon, flat vector style, front view, no outline, single white shape, centered, transparent background, no text, game UI icon, readable at 32 px`
- **Pixel art:** `Iron sword icon, 32 x 32 pixel art, diagonal orientation, black outline, limited 8-color palette, centered, transparent background, no text`

## Icon set (consistency)

Generate one icon per prompt, with an identical style line:
```
STYLE LINE: <art style>, <view>, <outline>, <lighting direction>, <palette>, centered, transparent background, no text, game UI icon
```
Then: `<Object> icon, ` + STYLE LINE. Example objects: sword, shield, bow, potion, key, coin, map, gem.

## Panel or button (9-slice)

```
<Element> for a game UI, <art style>, <material and border>, decorative details only in the corners, plain stretchable edges and center, <palette>, front view, no text, no icons
```
- **Example:** `Dialogue panel for a game UI, fantasy parchment style, aged paper with dark wooden border, decorative details only in the corners, plain stretchable edges and center, warm beige and brown, front view, no text, no icons`
- **Button:** `Rectangular button for a game UI, sci-fi style, dark metal with glowing cyan edge, decorative details only in the corners, plain stretchable center, front view, no text`

## Menu background / key art

```
Main menu background for <game type>, <scene>, <art style>, <mood>, empty space on the <left | right> for menu buttons, <aspect ratio>, no text, no logo
```
- **Example:** `Main menu background for a fantasy action game, ruined castle on a cliff at sunset, painterly stylized, epic and calm, empty space on the left for menu buttons, 16:9, no text, no logo`

## HUD element

```
<HUD element> frame for a game HUD, <art style>, <shape>, <palette>, transparent background, empty inside for live values, no text, no numbers
```
- **Example:** `Health bar frame for a game HUD, stylized fantasy, long horizontal rounded bar with heart emblem on the left end, gold and dark red, transparent background, empty inside for live values, no text, no numbers`

## Re-prompt fixes

| Result problem | Change the prompt |
|---|---|
| Garbled text in image | Add "no text, no letters, no numbers"; add text in the engine |
| Icons don't match | Reuse the exact style line; same view and outline |
| Busy background | "plain transparent background, centered, single object" |
| Detail lost when small | "bold simple shapes, readable at <size> px, high contrast" |
| Panel distorts when stretched | "details only in corners, plain edges and center" |
