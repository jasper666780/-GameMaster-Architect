# Audio Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for sound effects, ambience, music or UI sounds. Prompts are in `references/specialists/prompts/audio-prompts.md`. Engine import rules are in `references/specialists/engine-compatibility.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

## Contents
1. Tools and integration status
2. Requirements and the sound list
3. Technical targets
4. Writing prompts
5. Reviewing returned audio
6. Handoffs

---

## 1. Tools and integration status

All tools are **Prompt workflow**: Claude writes the sound list, prompts and settings; the user runs the tool; Claude reviews the result. None is connected. Facts last checked 2026-11 through search results (official sites could not be opened from the test environment). Features, limits and especially **commercial-use terms** change and often differ between free and paid plans: verify with the provider before shipping.

| Tool | Official site | What it generates | Best for | Notes |
|---|---|---|---|---|
| ElevenLabs Sound Effects | https://elevenlabs.io | Sound effects from text; optional duration; loop option | SFX, short ambience loops, UI sounds | Max length per generation is limited (docs listed 30 s): check the current limit. |
| Stable Audio (Stability AI) | https://stableaudio.com | Music and sound effects from text or audio | Ambience, music beds, SFX | Stable Audio Open (the open model) is for non-commercial use per its license: verify. |
| Suno | https://suno.com | Full music tracks from text | Background music, menu themes | Free-plan songs are non-commercial; paid-plan rights have conditions: verify current terms. |

**Fallback:** sound libraries the user already owns, or recording/editing in an audio editor (e.g. Audacity). Mention, do not install.

## 2. Requirements and the sound list

Collect: engine and target platform, art style and mood, camera (2D/3D, positional audio or not), and which events need sound (from the design doc, the animation event frames and the UI flow).

Build a sound list before writing prompts:

| ID | Event | Type | Loop | Variations | Length | Notes |
|---|---|---|---|---|---|---|
| SFX_Sword_Swing | attack frame 0.30 s | SFX | no | 3 | 0.4 s | whoosh, no impact |
| AMB_Dungeon | level loaded | ambience | yes | 1 | 30–60 s | low drips, distant wind |
| MUS_Combat | enemies alert | music | yes | 1 | 1–2 min | intense, loopable |
| UI_Click | button press | UI | no | 2 | 0.1 s | soft, short |

- Repeated sounds (footsteps, hits) need **3–5 variations** or random pitch in code to avoid repetition.
- Name files by the ID; follow the project's convention if one exists.

## 3. Technical targets

| Topic | Target (guidance; follow the project and engine docs) |
|---|---|
| Format | Short SFX: WAV (uncompressed) or OGG. Music and long ambience: OGG Vorbis (MP3 where the engine prefers it). See `engine-compatibility.md`. |
| Sample rate | One rate for the whole project: 44.1 kHz or 48 kHz. |
| Channels | Mono for positional/3D SFX; stereo for music, ambience and UI. |
| Loudness | Keep levels consistent: normalize SFX to a common peak (e.g. −1 dBFS) and set balance in the engine's mixer/bus. Music and ambience quieter than important SFX. |
| Looping | Loops must start and end at the same level with no click; set loop points in the engine import. |
| Silence | Trim leading silence from SFX so they play on the exact frame. |
| Length | As short as the event; long tails waste memory. |

## 4. Writing prompts

Start from `audio-prompts.md`. Describe the **source**, **action**, **material**, **space**, **length** and **character** of the sound. Do not name copyrighted songs, artists or games; describe the mood and instruments instead. One sound per prompt.

## 5. Reviewing returned audio

Report each item as OK, problem, or **not checked**. With Python's standard library you can read WAV headers (`wave` module: channels, sample rate, frames → duration); OGG/MP3 cannot be fully inspected without extra tools, so ask the user or check in the engine. Do not install tools.

- [ ] Every sound on the list exists, named by its ID.
- [ ] Format, sample rate and channels match the targets.
- [ ] No leading silence on SFX; tails not cut off abruptly.
- [ ] Loops are seamless (no click or gap at the loop point).
- [ ] Loudness consistent with the other sounds; no clipping or distortion.
- [ ] Sound matches the mood and the on-screen action.
- [ ] No unwanted voices, lyrics or artifacts.
- [ ] License for the plan used allows the intended (commercial) use: **verify with the provider**.
- [ ] Tested in the engine with the actual event (`references/game-design.md` §7).

| Problem | Likely fix |
|---|---|
| Click at loop point | Use the tool's loop option; trim to zero-crossings in an audio editor; set loop in import. |
| Sound starts late | Trim leading silence. |
| Repetitive | Generate variations; add random pitch/volume in code. |
| Too loud/quiet vs others | Normalize; adjust the bus/mixer volume. |
| Wrong mood | Re-prompt with clearer mood, tempo and instruments. |
| Unwanted vocals in music | Add "instrumental, no vocals". |

## 6. Handoffs

- **Receives from:** animation (event frames), UI/UX (UI events), environments (ambience zones), design doc (mood).
- **Hands to:** coding (sound list with IDs, events, loop flags, 2D/3D, buses), testing (sound checklist). Fill the "Audio" section of `templates/asset-handoff-template.md`.
