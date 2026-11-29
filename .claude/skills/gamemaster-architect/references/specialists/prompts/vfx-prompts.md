# VFX Texture Prompt Library

Reusable prompts for effect textures (sprites and flipbooks). Guidance is in `references/specialists/vfx.md`. The effect itself is built in the engine's particle system.

**How to use:**
1. Break the effect into layers first (`vfx.md` §3).
2. Generate one texture per layer with the prompts below; replace every `<...>` placeholder.
3. Prefer grayscale textures tinted in the engine, so one texture serves many effects.
4. Give the user the final prompts in a code block with settings (size, background). Say clearly that nothing has been generated until they run the tool.

---

## Single sprite template

```
Single <effect element> sprite for game particle effects, <grayscale | colors>, soft edges fading to <black | transparent> background, centered, nothing touching the image edges, <style>, no text, <size> x <size>
```
- **Smoke puff:** `Single soft smoke puff sprite for game particle effects, grayscale, soft wispy edges fading to transparent background, centered, nothing touching the image edges, realistic, no text, 256 x 256`
- **Spark:** `Single bright spark streak sprite for game particle effects, white core with soft glow, fading to black background, centered, nothing touching the edges, no text, 64 x 64`
- **Glow:** `Single soft round glow sprite, white center fading smoothly to black, centered, no text, 128 x 128`
- **Magic rune (stylized):** `Single circular magic rune sprite for game effects, glowing white lines, fading to black background, centered, stylized fantasy, no text, no letters, 256 x 256`
- **Fire flame (stylized):** `Single stylized flame shape sprite for game particle effects, cel-shaded, orange and yellow, transparent background, centered, nothing touching the edges, no text, 128 x 128`

## Flipbook (draft quality)

```
<N> x <N> grid sprite sheet of a <effect> animation for game particle effects, <frame count> frames in reading order, consistent size and position in every cell, <style>, <black | transparent> background, no text, <total size>
```
- **Example:** `4 x 4 grid sprite sheet of a small explosion animation for game particle effects, 16 frames in reading order from flash to fading smoke, consistent size and centered in every cell, stylized cartoon, black background, no text, 1024 x 1024`

Review every frame; if frames drift or change style, use single sprites instead.

## Trail and slash

- **Slash arc:** `Single curved sword slash arc sprite for game effects, bright white edge fading to transparent, smooth crescent shape, centered, no text, 256 x 256`
- **Trail strip:** `Horizontal trail texture strip for game effects, bright white on the left fading to transparent on the right, soft top and bottom edges, no text, 256 x 64`

## Noise and masks

Prefer generating noise procedurally (engine noise textures, or a short script); if using an image tool:
```
Seamless tileable <cloudy | cellular | streaky> noise texture, grayscale, even contrast, no features, no text, 512 x 512
```

## Re-prompt fixes

| Result problem | Change the prompt |
|---|---|
| Hard square edges | "soft edges, nothing touching the image edges" |
| Busy background | "plain black background" (additive) or "transparent background" (alpha) |
| Frames inconsistent | Use single sprites; or "consistent size and position in every cell" |
| Too detailed for small particles | "simple soft shape, low detail" |
| Colors fight the palette | Generate grayscale; tint in the engine |
