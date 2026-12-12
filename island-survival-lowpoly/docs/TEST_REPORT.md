# Test report

Automated end-to-end tests play the **built game** (`dist/index.html`) in a real Chromium browser through Playwright.
They use real keyboard, mouse and multi-touch input, and they read the game state to check every rule.
Rendering is software WebGL (SwiftShader). Long waits are skipped with the `__game.fastForward()` test hook, which runs the
same simulation step as a normal frame.

| Suite | Device | Passed | Failed | Duration | Date |
|---|---|---|---|---|---|
| desktop | Desktop 1280×800, keyboard + mouse | 58 | 0 | 2 min | 2026-12-12 |
| ipad | iPad Pro 11" landscape emulation, multi-touch (CDP touch events) | 25 | 0 | 1 min | 2026-12-12 |

## Desktop — 58/58

- ✅ loads to the title screen
- ✅ canvas is not blank
- ✅ new game starts the wake-up sequence
- ✅ player stands up and faces inland
- ✅ starts with 3 hearts, 10 hunger, HUD shown
- ✅ starts with an axe in the small backpack
- ✅ W moves the player
- ✅ D strafes right / Shift runs
- ✅ Space jumps
- ✅ mouse drag orbits the camera
- ✅ mouse wheel zooms
- ✅ chop action offered next to a palm
- ✅ felled palm drops 3 wood + 1 coconut
- ✅ axe lost 4 durability
- ✅ clicking a drop walks to it
- ✅ drops picked up (click / E)
- ✅ drops must be picked up manually (none auto-collected)
- ✅ beach stones picked up
- ✅ C opens the craft panel
- ✅ shovel = 2 stone + 1 wood
- ✅ closing the panel resumes the game
- ✅ dig action offered at a stone pile
- ✅ each dig gives 2 stones
- ✅ digging yields iron (guaranteed within 7 digs)
- ✅ coconut: +0.5 hunger and +0.5 hp
- ✅ 120 steps cost 1 hunger
- ✅ starving: -0.25 hearts every 2 s
- ✅ campfire enters placement mode
- ✅ campfire built for 5 wood, burning 50 s
- ✅ campfire cooks raw meat instantly
- ✅ adding wood: +10 s
- ✅ campfire holds at most 20 wood (200 s)
- ✅ found a valid house spot
- ✅ house built (10 stone + 3 iron + 10 wood)
- ✅ walk in through the door
- ✅ upgrade offered inside
- ✅ upgrade to level 2: max hp 3.5
- ✅ level 5 house: 5 hearts
- ✅ night spawns wolves and boars
- ✅ safe from wolves inside the house
- ✅ sleeping skips to 6:00 next day and restores health
- ✅ wolves attack the player at night
- ✅ axe kills a wolf (1 heart, 0.5 per hit) and it drops raw meat
- ✅ 3 carrots tame a rabbit
- ✅ tamed rabbit finds a carrot within 50 m and waits beside it
- ✅ carrot icon shown above the rabbit
- ✅ 3 cooked meat tame a dog
- ✅ death shows the faint screen
- ✅ respawn on the beach with full health
- ✅ items kept after death
- ✅ Esc opens the pause menu
- ✅ language switches to Chinese
- ✅ graphics quality applies (low: no reflections, no grass)
- ✅ M opens the island map
- ✅ B opens the backpack
- ✅ title offers Continue after saving
- ✅ save/load restores backpack, day, house, fires and pets
- ✅ no console errors

## iPad (touch) — 25/25

- ✅ touch device detected (touch UI, medium quality default)
- ✅ tapping New Game starts the game
- ✅ touch-only controls visible (jump button, joystick hint)
- ✅ half-push joystick walks
- ✅ full-push joystick runs
- ✅ joystick moves the player
- ✅ joystick resets on release
- ✅ drag on the right side rotates the camera
- ✅ pinch zooms the camera
- ✅ tapping a palm walks to it
- ✅ …and chops it
- ✅ tapping the action button keeps chopping until it falls
- ✅ tapping a dropped item picks it up
- ✅ tapping a food slot eats it
- ✅ long-pressing a slot opens the backpack on that item
- ✅ craft opens and closes by touch
- ✅ pause opens and closes by touch
- ✅ bigmap opens and closes by touch
- ✅ tame button tames the rabbit, even if the buttons update mid-tap
- ✅ rabbit within 5 m shows "Find carrots" and "Abandon"
- ✅ find carrots → rabbit searches, button becomes "Stop searching"
- ✅ abandon asks for confirmation (centered dialog, dimmed background)
- ✅ cancel keeps the rabbit
- ✅ jump button jumps
- ✅ no console errors

## Screenshots (taken by the tests)

### 01 title

![01_title.png](screenshots/01_title.png)

### 02 wake up

![02_wake_up.png](screenshots/02_wake_up.png)

### 03 spawn

![03_spawn.png](screenshots/03_spawn.png)

### 04 chopping

![04_chopping.png](screenshots/04_chopping.png)

### 05 drops

![05_drops.png](screenshots/05_drops.png)

### 06 craft

![06_craft.png](screenshots/06_craft.png)

### 07 digging

![07_digging.png](screenshots/07_digging.png)

### 08 place campfire

![08_place_campfire.png](screenshots/08_place_campfire.png)

### 09 place house

![09_place_house.png](screenshots/09_place_house.png)

### 10 house

![10_house.png](screenshots/10_house.png)

### 11 inside house

![11_inside_house.png](screenshots/11_inside_house.png)

### 12 night house

![12_night_house.png](screenshots/12_night_house.png)

### 13 wolf fight

![13_wolf_fight.png](screenshots/13_wolf_fight.png)

### 14 rabbit found carrot

![14_rabbit_found_carrot.png](screenshots/14_rabbit_found_carrot.png)

### 15 pets

![15_pets.png](screenshots/15_pets.png)

### 16 death

![16_death.png](screenshots/16_death.png)

### 17 pause

![17_pause.png](screenshots/17_pause.png)

### 18 settings

![18_settings.png](screenshots/18_settings.png)

### 19 how to play

![19_how_to_play.png](screenshots/19_how_to_play.png)

### 20 map

![20_map.png](screenshots/20_map.png)

### 21 backpack

![21_backpack.png](screenshots/21_backpack.png)

### 22 after load

![22_after_load.png](screenshots/22_after_load.png)

### ipad 01 title

![ipad_01_title.png](screenshots/ipad_01_title.png)

### ipad 02 hud

![ipad_02_hud.png](screenshots/ipad_02_hud.png)

### ipad 03 joystick

![ipad_03_joystick.png](screenshots/ipad_03_joystick.png)

### ipad 04 backpack

![ipad_04_backpack.png](screenshots/ipad_04_backpack.png)

### ipad 05 craft

![ipad_05_craft.png](screenshots/ipad_05_craft.png)

### ipad 06 abandon confirm

![ipad_06_abandon_confirm.png](screenshots/ipad_06_abandon_confirm.png)

## How to run

```bash
npm install
npm run build
npm test            # both suites
node tests/make-report.mjs
```
