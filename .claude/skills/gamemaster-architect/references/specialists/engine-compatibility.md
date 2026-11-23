# Engine Compatibility Checks

Shared reference for all specialists. Use it before writing prompts (to set the right targets) and before or after import (to check results). Engine features change between versions: when a detail matters, check the documentation for the user's engine version and say so. Do not install add-ons or packages to satisfy a row: they are dependencies that need the user's approval.

Detailed tables already live in the specialist guides and are not repeated here:
- Model formats, units, axis, pivot: `references/specialists/3d-models.md` §5–6.
- Texture color space, normal maps, channel packing: `references/specialists/textures-materials.md` §6.

## Contents
1. Quick matrix
2. Animation
3. Audio
4. UI
5. VFX
6. Testing
7. Pre-import check procedure

---

## 1. Quick matrix

| Topic | Godot 4 | Unity | Unreal Engine 5 | Web (three.js etc.) | Pygame / other 2D |
|---|---|---|---|---|---|
| Preferred 3D format | glTF/GLB | FBX (glTF needs a package) | FBX (glTF depends on version) | glTF/GLB | n/a (2D sprites) |
| Units / up-axis | 1 m, Y-up | 1 m, Y-up | 1 cm, Z-up | glTF: 1 m, Y-up | pixels |
| Normal maps | OpenGL (Y+) | OpenGL (Y+) | DirectX (Y−) | OpenGL (Y+) | n/a |
| Audio (short SFX) | WAV | WAV | WAV | OGG + MP3/AAC fallback | WAV or OGG |
| Audio (music) | OGG Vorbis (MP3 also supported) | OGG/MP3 (compressed on import) | WAV source, compressed by engine | MP3/AAC/OGG | OGG (MP3 supported by `pygame.mixer.music`) |
| UI system | Control nodes, containers, Themes | uGUI (Canvas) or UI Toolkit | UMG (widgets) | HTML/CSS overlay or canvas | Manual drawing or a UI library |
| Particles | GPUParticles2D/3D, CPUParticles | Particle System; VFX Graph (URP/HDRP) | Niagara | Library-specific (points, sprites) | Manual sprites |
| Test tools | GUT / GdUnit4 add-ons; headless run | Unity Test Framework | Automation tests | Project's JS test runner, Playwright | `unittest` / `pytest` |

## 2. Animation

| Engine | Import and setup | Loop | Root motion | Retargeting |
|---|---|---|---|---|
| Godot 4 | Animations import with the glTF/FBX scene into an AnimationPlayer / animation library; state logic in AnimationTree | Set loop mode per animation in the import settings | AnimationTree root motion track; apply in the character script | BoneMap with SkeletonProfileHumanoid in import settings |
| Unity | Model import → Rig tab (Humanoid or Generic) → Animation tab clips; Animator Controller | "Loop Time" per clip | "Apply Root Motion" on the Animator; bake options per clip | Humanoid Avatar retargets between humanoid rigs |
| Unreal 5 | Import FBX with skeleton → Skeleton, Skeletal Mesh, Animation Sequences; Animation Blueprint | Looping set in the sequence/state machine | "Enable Root Motion" per sequence; root motion mode on the Anim Blueprint | IK Rig + IK Retargeter |
| Web (three.js) | glTF animations → AnimationMixer | `LoopRepeat` / `LoopOnce` per action | Handle in code | Manual or a library |

Checks: same frame rate as the project; clip names as planned; skeleton shared by all clips of a character; scale matches the model.

## 3. Audio

| Engine | Notes |
|---|---|
| Godot 4 | Imports WAV, OGG Vorbis and MP3. Loop is set in the import dock. Use AudioStreamPlayer (UI/music), AudioStreamPlayer2D/3D (positional); route through audio buses. |
| Unity | Imports WAV, OGG, MP3, AIFF and others; set Load Type and compression per platform; AudioSource (spatial blend 0 = 2D, 1 = 3D) and Audio Mixer groups. |
| Unreal 5 | Import WAV (check your version for other formats) → Sound Wave; MetaSounds or Sound Cues; attenuation settings for 3D; sound classes/submixes for mixing. |
| Web | Browsers need a user gesture before audio plays; provide MP3 or AAC alongside OGG for Safari compatibility; Web Audio API or the library's audio system. |
| Pygame | `pygame.mixer.Sound` for SFX (WAV/OGG), `pygame.mixer.music` for streamed music; call `pygame.mixer.init` with the project's sample rate. |

Checks: one sample rate for the project; mono for positional sounds; loop flags set; volume balanced through buses/mixers, not by editing every file.

## 4. UI

| Engine | Scaling | 9-slice | Notes |
|---|---|---|---|
| Godot 4 | Project Settings → Display → Window → Stretch (mode `canvas_items`, aspect `expand` is a common choice); anchors and containers | NinePatchRect, StyleBoxTexture | Themes for consistent styling; set focus neighbors for gamepad. |
| Unity uGUI | Canvas Scaler → "Scale With Screen Size" with a reference resolution | Sprite Editor borders + Image type "Sliced" | EventSystem with the input module matching the input system in use. |
| Unreal UMG | DPI scaling rule and curve (Project Settings → User Interface) | Brush "Draw As: Box" with margins | Set navigation rules for gamepad. |
| Web | CSS units and media queries; account for `devicePixelRatio` on canvas | CSS `border-image` | Keep HTML UI accessible (labels, focus). |

## 5. VFX

| Engine | System | Flipbooks | Notes |
|---|---|---|---|
| Godot 4 | GPUParticles2D/3D with ParticleProcessMaterial; CPUParticles for compatibility | Particle animation frames (H/V frames) in the material | Use the Compatibility renderer's limits for web/low-end. |
| Unity | Particle System (all pipelines); VFX Graph for URP/HDRP GPU effects | Texture Sheet Animation module | Particle shaders/materials must match the render pipeline. |
| Unreal 5 | Niagara systems and emitters | SubUV animation | Use scalability settings for low-end platforms. |
| Web | Library particles or custom shaders | Sprite sheet UV offset in shader | Watch overdraw on mobile. |

## 6. Testing

See `references/specialists/game-testing.md` §2. Adding any test framework or add-on requires approval.

## 7. Pre-import check procedure

Before telling the user an asset is ready for their engine:
1. Read the handoff record (`templates/asset-handoff-template.md`).
2. Compare every value with the rows above and the specialist tables: format, units/scale, up-axis, normal convention, color space, channel packing, frame rate, loop/root motion, sample rate/channels, UI scaling, blend mode.
3. List each item as **OK**, **mismatch** (with the fix), or **unknown** (with how to check it).
4. Mismatches must be fixed (re-export, import setting, or conversion) or explicitly accepted by the user before integration.
