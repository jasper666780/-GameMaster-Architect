# UI/UX Design Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for HUDs, menus, screen flow, icons, fonts or UI art. Prompts are in `references/specialists/prompts/ui-prompts.md`. Engine UI systems are in `references/specialists/engine-compatibility.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

Claude designs the UX (flow, layout, readability) directly. AI tools are used only for UI **art** (icons, frames, backgrounds). Building the UI in the engine goes to `coding.md`.

## Contents
1. Tools and integration status
2. Requirements
3. Screen flow and layout
4. Readability and accessibility
5. UI art and icons
6. Engine setup
7. Review checklist
8. Handoffs

---

## 1. Tools and integration status

All AI tools are **Prompt workflow**: none is connected. Facts last checked 2026-11 through search results (official sites could not be opened from the test environment); verify features and license terms with the provider.

| Tool | Official site | What it generates | Best for | Notes |
|---|---|---|---|---|
| Recraft | https://www.recraft.ai | Vector (SVG) and raster images, including icon styles | Icon sets, badges, simple frames that must scale | SVG output can be edited in vector editors. |
| Any image generator the user has | — | Raster icons, panels, backgrounds, mockups | Painted or pixel-art UI art, mood mockups | Text inside generated images is unreliable: add text in the engine. |
| Design tools (e.g. Figma, Penpot) | — | Wireframes and mockups (not AI by default) | Layout planning | Mention only; the user's choice. |

Fonts: use fonts whose license allows embedding in games (e.g. SIL Open Font License fonts); verify each font's license.

## 2. Requirements

Collect: engine, platforms and input (mouse/keyboard, gamepad, touch), target resolutions and aspect ratios, art style, the game's information needs (health, ammo, score, map, objectives) from the design doc, and languages (text length grows in translation).

## 3. Screen flow and layout

1. **Screen list and flow:** e.g. Title → Main menu → (Play | Settings | Credits | Quit); Play → HUD ↔ Pause → (Resume | Settings | Quit to menu); Game over → (Retry | Menu). Draw it as a simple arrow list.
2. **For each screen:** purpose, elements, primary action, back/cancel behavior, focus order for gamepad.
3. **HUD:** show only what the player needs now; group by priority; keep the screen center clear; put critical info near where the player looks.
4. **Layout:** anchor elements to screen edges/corners; use safe margins (about 5% from edges for TVs/notched phones); test the smallest and widest aspect ratios.

## 4. Readability and accessibility

- Text size readable at the target distance (larger on TV/console and mobile).
- High contrast between text and background; do not rely on color alone (add icons or shapes).
- Every action reachable with each supported input; visible focus highlight for gamepad/keyboard.
- Options to remap controls, adjust text size, subtitles, and reduce screen shake/flashing where relevant.
- Touch targets large enough for fingers (around 9–10 mm / 44–48 px at typical density).

## 5. UI art and icons

- Define a UI style sheet: palette, corner style, border thickness, font(s), icon line weight, and button states (normal, hover/focus, pressed, disabled).
- Icons in one set share size, perspective, outline and lighting. Generate on a plain or transparent background, at 2–4× the display size, then downscale.
- Panels and buttons that stretch use **9-slice** (corners fixed, edges and center stretch): keep decorative detail in the corners.
- Never bake text into art; text stays live for scaling and translation.

## 6. Engine setup

Follow `engine-compatibility.md` §UI for the engine's UI system, scaling mode and 9-slice support. Code that binds UI to game state goes to `coding.md`.

## 7. Review checklist

Report each item as OK, problem, or **not checked**.
- [ ] Every screen in the flow exists and has a way back.
- [ ] Works with every supported input; focus order logical.
- [ ] Readable at the smallest supported resolution; nothing cut off at the widest aspect ratio.
- [ ] Contrast sufficient; information not conveyed by color alone.
- [ ] Icons consistent in size, style and outline; clear at display size.
- [ ] 9-slice panels stretch without distortion.
- [ ] No baked-in text; fonts licensed for embedding (**verify**).
- [ ] Tested in the engine on target resolutions (`references/game-design.md` §7).

| Problem | Likely fix |
|---|---|
| UI too small on high resolutions | Use the engine's scale-with-screen mode; check anchors. |
| Elements overlap on narrow screens | Anchor to edges; use containers/layout groups; test aspect ratios. |
| Icons inconsistent | Regenerate with the same style line; fix size and outline in an editor. |
| Blurry icons | Generate larger and downscale; check import filtering and mipmaps for UI. |
| Gamepad can't reach a button | Fix focus neighbors/navigation settings. |

## 8. Handoffs

- **Receives from:** design doc (information needs), audio (UI sounds list).
- **Hands to:** coding (screen flow, element list, bindings, input actions), audio (UI events needing sounds), testing (flow and resolution checks). Fill the "UI" section of `templates/asset-handoff-template.md`.
