# Animation Prompt Library

Reusable descriptions for AI animation tools and preset searches. Guidance is in `references/specialists/animation.md`.

**How to use:**
1. Plan the clip list first (`animation.md` §4).
2. For each clip, use a preset search phrase if the tool has a preset library; otherwise use the motion prompt.
3. Replace every `<...>` placeholder. Keep the character's style consistent across clips.
4. Give the user the final prompts in a code block with settings (loop, in-place, frame rate). Say clearly that nothing has been generated until they run the tool.

---

## Motion prompt template

```
<Character type> <action>, <style of motion>, <speed/tempo>, <duration in seconds>, <loop | one-shot>, <in place | root motion forward>, <start and end pose>, <key moment and its timing>
```

## Locomotion (loops, usually in place)

- **Idle:** `Armored knight idle, calm breathing and small weight shift, slow, 3 seconds, seamless loop, in place, relaxed stance holding sword low`
- **Walk:** `Armored knight walk cycle, heavy grounded steps, steady pace about 1.4 m/s, 1 second, seamless loop, in place`
- **Run:** `Armored knight run cycle, forward lean, strong arm swing, about 5 m/s, 0.7 seconds, seamless loop, in place`
- **Creature walk:** `Large wolf trot cycle, four-legged diagonal gait, light and springy, 0.8 seconds, seamless loop, in place`

## Actions (one-shot)

- **Attack:** `Armored knight overhead sword slash, fast and heavy, 1.0 seconds, one-shot, in place, starts and ends in combat idle, hit lands at 0.45 seconds`
- **Jump:** split into three clips: `jump start (0.2 s, one-shot)`, `in air (loop)`, `land (0.3 s, one-shot)`. Movement comes from code.
- **Hit reaction:** `Knight hit reaction from the front, short stagger back, 0.5 seconds, one-shot, in place, returns to combat idle`
- **Death:** `Knight death, falls backwards to the ground, 1.5 seconds, one-shot, in place, ends lying still`
- **Interaction:** `Character opens a chest, bends down and lifts lid with both hands, 1.2 seconds, one-shot, in place`

## Style modifiers

| Style | Wording |
|---|---|
| Stylized / cartoony | exaggerated, snappy timing, strong anticipation and follow-through |
| Realistic | natural weight, subtle motion, realistic timing |
| Heavy character | slow, grounded, strong weight shift |
| Light/agile character | quick, bouncy, light footsteps |

## Preset search phrases

Use short terms the tool's library understands: `idle`, `walk`, `run`, `sprint`, `jump`, `sword slash`, `punch`, `hit reaction`, `death`, `dodge roll`, `climb`, `wave`, `sit`. Then choose the closest match and check loop and in-place options.

## Re-prompt fixes

| Result problem | Change the prompt or setting |
|---|---|
| Character moves away from origin | Add "in place"; turn off root motion export |
| Loop does not match | Add "seamless loop, first and last pose identical"; enable the loop option |
| Too floaty | Add "heavy, grounded, weight on each step" |
| Too stiff | Add "natural follow-through, secondary motion" |
| Timing wrong for gameplay | State the duration and the key-moment time in seconds |
