# Audio Prompt Library

Reusable prompts for AI sound effect and music tools. Guidance is in `references/specialists/audio.md`.

**How to use:**
1. Build the sound list first (`audio.md` §2).
2. Pick the closest prompt type, replace every `<...>` placeholder, and keep one sound per prompt.
3. Do not name real songs, artists or games; describe mood, tempo and instruments.
4. Give the user the final prompts in a code block with settings (length, loop, variations). Say clearly that nothing has been generated until they run the tool.

---

## Sound effect template

```
<Source> <action>, <material/texture of the sound>, <space: close, small room, large hall, outdoors>, <length in seconds>, <character: sharp, soft, heavy, light>, single sound, no music, no voice
```

- **Weapon:** `Steel sword swinging through the air, fast whoosh, close, 0.4 seconds, sharp and clean, single sound, no impact, no music, no voice`
- **Impact:** `Sword hitting metal armor, bright metallic clang with short ring, close, 0.6 seconds, heavy, single sound, no music, no voice`
- **Footstep:** `Single footstep of a heavy boot on stone floor, close, 0.3 seconds, solid, single sound, no music, no voice` (generate 4 variations)
- **Pickup:** `Collecting a gold coin, bright short chime, 0.3 seconds, cheerful, game pickup sound, no music, no voice`
- **Magic:** `Fire spell launching, whoosh with crackling flames, 1 second, powerful, single sound, no music, no voice`
- **Creature:** `Small goblin angry growl, raspy, close, 1 second, aggressive, no words`

## Ambience (loop)

```
<Environment> ambience, <layered sounds>, <density and intensity>, <length> seconds, seamless loop, no music, no voices
```
- **Example:** `Underground stone dungeon ambience, slow water drips, distant low wind, faint creaks, sparse and calm, 45 seconds, seamless loop, no music, no voices`
- **Example:** `Forest daytime ambience, light wind in leaves, distant birds, sparse, 60 seconds, seamless loop, no music, no voices`

## Music

```
<Genre/style> instrumental game music for <scene>, <mood>, <tempo in BPM>, <key instruments>, <structure>, <length>, loopable, no vocals
```
- **Exploration:** `Orchestral fantasy instrumental for exploring a peaceful village, warm and hopeful, 90 BPM, strings, flute and harp, gentle build, 2 minutes, loopable, no vocals`
- **Combat:** `Epic orchestral instrumental for a boss battle, intense and driving, 150 BPM, heavy drums, brass and choir pads, constant energy, 90 seconds, loopable, no vocals`
- **Retro:** `Chiptune instrumental for a 2D platformer level, upbeat and playful, 140 BPM, square wave lead and bass, 8-bit drums, 1 minute, loopable, no vocals`
- **Menu:** `Calm ambient instrumental for a main menu, mysterious, 70 BPM, soft synth pads and piano, 1 minute, loopable, no vocals`

## UI sounds

```
<UI action> sound, <character>, <length>, clean, <style matching the game>, no music, no voice
```
- **Examples:** `Button click, soft wooden tap, 0.1 seconds, clean, fantasy UI` · `Menu open, short airy whoosh, 0.3 seconds, clean` · `Error, low dull buzz, 0.3 seconds, clean, not harsh` · `Level up, bright rising chime, 1 second, rewarding`

## Re-prompt fixes

| Result problem | Change the prompt |
|---|---|
| Music or voices in SFX | Add "single sound, no music, no voice" |
| Too long / long tail | State the exact length; add "short, dry, no reverb tail" |
| Too much reverb | Specify the space: "close, dry" |
| Loop not seamless | Add "seamless loop, constant intensity, no fade in or out" |
| Wrong mood | Name mood, tempo and instruments explicitly |
| Vocals in music | Add "instrumental, no vocals" |
