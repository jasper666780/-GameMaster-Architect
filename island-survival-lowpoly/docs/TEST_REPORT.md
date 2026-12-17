# Test report

Automated end-to-end tests play the **built game** (`dist/index.html`) in a real Chromium browser through Playwright.
They use real keyboard, mouse and multi-touch input, and they read the game state to check every rule.
Rendering is software WebGL (SwiftShader). Long waits are skipped with the `__game.fastForward()` test hook, which runs the
same simulation step as a normal frame.

| Suite | Device | Passed | Failed | Duration | Date |
|---|---|---|---|---|---|
| desktop | Desktop 1280×800, keyboard + mouse | 78 | 0 | 6 min | 2026-12-17 |
| ipad | iPad Pro 11" landscape emulation, multi-touch (CDP touch events) | 28 | 0 | 3 min | 2026-12-17 |
| expansion | Desktop 1280×800, the expansion systems end to end | 93 | 0 | 4 min | 2026-12-17 |

## Desktop — 78/78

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
- ✅ felled palm drops 3 wood + 1 coconut + 1 fiber
- ✅ axe lost 4 durability
- ✅ clicking a drop walks to it
- ✅ drops picked up (click / E)
- ✅ drops must be picked up manually (none auto-collected)
- ✅ beach stones picked up
- ✅ C opens the craft panel
- ✅ craft panel has Tools / Weapons / Survival / Gear / Materials / Build tabs
- ✅ shovel = 2 stone + 1 wood
- ✅ closing the panel resumes the game
- ✅ dig action offered at a stone pile
- ✅ each dig gives 2 stones
- ✅ digging yields iron (guaranteed within 7 digs)
- ✅ coconut: +0.5 hunger and +0.5 hp
- ✅ 400 steps cost 1 hunger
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
- ✅ big backpack crafted: 15 slots
- ✅ pickaxe, torch and spear crafted from the tabs
- ✅ mine action offered at a boulder with a pickaxe
- ✅ boulder breaks into rubble and gives stone
- ✅ berry bush can be picked
- ✅ walking into the ruins discovers a landmark
- ✅ treasure cache opens and gives its rewards
- ✅ storage chest built
- ✅ chest opens its panel
- ✅ items move into the chest
- ✅ a cooking pot hangs over the fire (1 iron + 2 stone)
- ✅ stew cooked in the pot
- ✅ a spear catches fish in the shallows
- ✅ deep water: the player swims and tool actions are hidden
- ✅ holding a lit torch: the wolf circles but never bites
- ✅ without the torch the wolf lunges and bites
- ✅ boar paws the ground, then charges
- ✅ hide armour blocks part of a 1-heart hit
- ✅ death shows the faint screen
- ✅ respawn on the beach with full health
- ✅ items kept after death
- ✅ Esc opens the pause menu
- ✅ language switches to Chinese
- ✅ graphics quality applies (low: no reflections, no grass)
- ✅ M opens the island map
- ✅ B opens the backpack
- ✅ saving through the slot picker returns to the pause menu
- ✅ title offers Continue after saving
- ✅ save/load restores backpack (with food freshness), day, house, fires and pets
- ✅ no console errors

## iPad (touch) — 28/28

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
- ✅ craft tabs switch by touch (Build shows campfire, house, chest…)
- ✅ buttons, action buttons and hotbar slots are at least 44 px
- ✅ pause → Save → Slot 2 saves by touch
- ✅ tame button tames the rabbit, even if the buttons update mid-tap
- ✅ rabbit within 5 m shows "Find carrots" and "Abandon"
- ✅ find carrots → rabbit searches, button becomes "Stop searching"
- ✅ abandon asks for confirmation (centered dialog, dimmed background)
- ✅ cancel keeps the rabbit
- ✅ jump button jumps
- ✅ no console errors

## Expansion — 93/93

- ✅ structures placed on the home island
- ✅ a farm plot offers planting when you carry seeds
- ✅ with two kinds of seed a picker opens
- ✅ planting and watering a bed
- ✅ a watered crop ripens over the days
- ✅ harvesting gives the crop
- ✅ an animal crate lets a chicken into the pen and the trough fills
- ✅ a fed chicken lays eggs the next day
- ✅ collecting produce from the pen
- ✅ the oven opens the kitchen
- ✅ baking bread with fuel
- ✅ experimenting with egg + tomato discovers the omelette
- ✅ sailing to Port Haven
- ✅ the backpack travels with you
- ✅ Port Haven has its people
- ✅ an invite first says what is missing
- ✅ Bram joins the settlement and leaves the city
- ✅ the harbourmaster offers shipping and a trade route
- ✅ shipping stone to the island stockpile costs a fee
- ✅ opening a trade route (needs ♥2 and 100¢)
- ✅ sailing home
- ✅ Bram appears on the island as a settler
- ✅ the woodcutter adds wood to the stockpile
- ✅ settlers eat from the stockpile
- ✅ the trade boat sells surplus above 25
- ✅ a hut offers the stockpile
- ✅ taking from the stockpile fills the backpack
- ✅ a mask lets you dive
- ✅ diving takes you underwater
- ✅ actions earn skill XP (gathering, farming, ranching, cooking, seafaring, trade)
- ✅ levelling a branch gives skill points
- ✅ learning a perk from the Skills page makes chopping stronger
- ✅ studying at the research desk gives research points and takes time
- ✅ analysing a relic gives research points
- ✅ the Forge is hidden until researched
- ✅ researching the Forge unlocks it
- ✅ the workbench repairs a worn copper axe
- ✅ the iron sword needs a forge
- ✅ the forge makes an iron sword
- ✅ sailing to Verdant Isle
- ✅ the Alpha Panther sleeps in its den
- ✅ stepping into the arena wakes it and shows its health bar
- ✅ a boss attack is marked on the ground first, then lands
- ✅ stepping out of the red avoids the attack
- ✅ defeating the Alpha Panther drops its fang and a treasure map
- ✅ the rune stones solved from the riddle give ancient treasure
- ✅ digging at the X of a treasure map finds buried treasure
- ✅ things wash up on the beach
- ✅ sailing to Sunscorch Isle
- ✅ the sundial door opens at noon and gives the Sun Key
- ✅ sailing to Frostfang Isle
- ✅ water in the moon basin at night gives the Moon Key
- ✅ sailing to the Isle of Echoes
- ✅ the star dials mark the drowned shrine
- ✅ the Tide Key lies in the drowned shrine
- ✅ the keys and a core go into the Gate
- ✅ opening the Gate wakes the Guardian, weakened by the core
- ✅ restoring the Heart ends the story with an epilogue and calms the storms
- ✅ play continues after the ending
- ✅ the story chapters and side quests follow the progress
- ✅ sailing home
- ✅ the headquarters can be built at home once a settler has joined
- ✅ the company is founded and outposts unlock (wild islands only)
- ✅ a cargo ship is commissioned from the headquarters panel
- ✅ sailing to the desert
- ✅ the desert sends giant scorpions out at night
- ✅ a scorpion sting hurts and poisons
- ✅ the scorpion falls to a steel sword and drops its loot, with combat practice
- ✅ an outpost can be built on a wild island
- ✅ the outpost stores desert goods every day
- ✅ sailing home again
- ✅ the cargo ship sails for the outpost
- ✅ …and unloads its cargo into the settlement stockpile
- ✅ the Botanical Garden is finished: crops grow 20% faster
- ✅ the home goats live in herds, each herd with a ram
- ✅ swimming in deep water brings a shark
- ✅ …a spear strike as it charges drives it off
- ✅ a rare day: a whale breaches offshore (Rare wildlife collection)
- ✅ field notes record the animals met
- ✅ normal mode: no challenge rules changed anything
- ✅ achievements were earned along the way
- ✅ collections filled from play: scorpions, places
- ✅ the Achievements tab lists achievements and collections
- ✅ save/load keeps settlers, the trade route, the pen, buildings, recipes, coins, skills, research, puzzles, bosses, maps, the company, achievements, the mode and field notes
- ✅ settlers are back on the island after loading
- ✅ the Challenges menu offers Head Start, Dream Base and seven challenges
- ✅ One Island: sailing away is refused, the goal is on the HUD
- ✅ Head Start: big backpack with the best gear, a full chest, an upgraded clipper, 3 huts and all 10 survivors
- ✅ the settlers walk round the huts to their work (the fisher reaches the pier)
- ✅ Dream Base: an empty big backpack, a level-5 manor, 6 greenhouses ripe, 19 buildings at top level, the treasure and seed chests, an everlasting fire, 8 tikis, a cleared plot
- ✅ …two stormy days and a reload later the fire still burns full and nothing has grown back
- ✅ …and the first game is still a normal game with its achievements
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

### 16a mining

![16a_mining.png](screenshots/16a_mining.png)

### 16b discovery

![16b_discovery.png](screenshots/16b_discovery.png)

### 16c chest

![16c_chest.png](screenshots/16c_chest.png)

### 16d pot

![16d_pot.png](screenshots/16d_pot.png)

### 16e swimming

![16e_swimming.png](screenshots/16e_swimming.png)

### 16f torch wolf

![16f_torch_wolf.png](screenshots/16f_torch_wolf.png)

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

### ipad 05b craft build

![ipad_05b_craft_build.png](screenshots/ipad_05b_craft_build.png)

### ipad 05c saved

![ipad_05c_saved.png](screenshots/ipad_05c_saved.png)

### ipad 06 abandon confirm

![ipad_06_abandon_confirm.png](screenshots/ipad_06_abandon_confirm.png)

## How to run

```bash
npm install
npm run build
npm test            # all three suites
node tests/make-report.mjs
```
