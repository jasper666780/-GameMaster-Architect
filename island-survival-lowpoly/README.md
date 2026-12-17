# 荒岛求生 · Island Survival — Low-Poly 3D Remake

A complete remake of the *荒岛求生* (Island Survival) prototype as a polished,
fully playable low-poly 3D survival game for **desktop browsers and iPad Safari**.

**Play:** open `dist/index.html` (or `dist/荒岛求生_低多边形重制版.html`, the same file).
It is one self-contained HTML file. It needs no network, CDN, server or install,
and it works offline from a file, on a web host, or on an iPad.

The original project is kept untouched in `../original_project/` (SHA-256 checksums in
`../original_project/SHA256SUMS.txt`). For what was wrong with it, see
[docs/ORIGINAL_ANALYSIS.md](docs/ORIGINAL_ANALYSIS.md).

![Title](docs/screenshots/01_title.png)

| | |
|---|---|
| ![Wake up](docs/screenshots/02_wake_up.png) | ![Spawn](docs/screenshots/03_spawn.png) |
| ![Chopping](docs/screenshots/04_chopping.png) | ![Inside the house at night](docs/screenshots/12_night_house.png) |
| ![Rabbit found a carrot](docs/screenshots/14_rabbit_found_carrot.png) | ![iPad](docs/screenshots/ipad_02_hud.png) |
| ![Mining a boulder](docs/screenshots/16a_mining.png) | ![Discovering a landmark](docs/screenshots/16b_discovery.png) |
| ![Cooking pot](docs/screenshots/16d_pot.png) | ![Torch keeps a wolf back](docs/screenshots/16f_torch_wolf.png) |

## Version 3 — City contact and archipelago expansion

This is a gameplay expansion of the same game, built in stages. Graphics, the character and movement
are unchanged. Normal mode is kept, and saves from versions 1 and 2 load (save format v3).
Each stage is playable and tested before the next one starts.

**Done and tested:**

- **Archipelago and travel:**
  - Seven islands besides Port Haven: Castaway Isle (home), Verdant Isle (jungle), Mire Isle (swamp),
    Sunscorch Isle (desert), Frostfang Isle (frozen), Emberpeak (volcanic) and the Isle of Echoes (ancient).
    Each has its own terrain colours, climate, resources, ores, forage, sites and loot.
  - Each island keeps its own state while you are away (trees, drops, buildings, animals).
  - You repair the dock and build a boat: a log raft, then a sailboat, then a clipper.
    Each boat has its own speed, hold size and hull points.
  - The sea chart shows the islands you have heard about. Voyages take game time and can meet events
    (fog, squalls, floating crates, wreckage, fish schools, castaways, messages in bottles).
  - Your backpack always travels with you. You can always sail home, so you can never be stranded.
- **Port Haven (the city):**
  - A walkable harbour town with streets, houses, shops, an inn, a clinic, a workshop, an institute,
    a builders' guild, a town hall and a harbour.
  - Named NPCs with jobs, schedules, personalities and their own dialogue. Each has a friendship
    (trust) level and likes certain gifts. The town also gives you an overall reputation.
  - Shops have daily stock, specials, wanted items, and goods only sold to friends.
    Prices depend on friendship and reputation.
  - Requests, story quests and parcels. A journal shows Quests and Journals.
- **Diving:**
  - Needs a diving mask. Fins, an air tank and a deep suit improve it.
  - An oxygen bar limits each dive. On the seabed: seaweed, coral, clams with pearls, ore and sunken chests.
  - Sunken wrecks and underwater caves hold treasure.
- **Gear:**
  - Fishing rod: cast from shore or pier and reel in when a fish bites. Each island has its own catches.
  - Spyglass: reveals the map ahead. Compass: shows your heading and makes voyages safer and shorter.
  - Copper, iron and steel tools. New materials: rope, planks, cloth, sailcloth, charcoal, brick, glass,
    steel, gears and salt.
- **Survival needs (tuned to stay gentle):**
  - Thirst (~3 game days from full).
  - Temperature, from climate, night, weather, wetness, clothing, fire and shelter.
  - Wetness, stamina for sprinting, and tiredness.
  - Poison, bleeding and infection, cured with an antidote, a bandage or medicine.
  - Food spoils over time. Salt, smoking and drying preserve it.
  - Food buffs.
- **Seasons and weather:**
  - Four seasons of six days each.
  - Weather: clear, cloudy, rain, storm, hurricane, fog, heat, snow and rough seas. Rain sounds and visuals.
  - Storms damage boats and buildings; damaged buildings must be repaired.
  - Rough weather blocks small boats. There are droughts and floods.
- **Buildings with jobs:**
  - Each has an upgrade level, a condition (repair) and a management panel. You can dismantle it for half its cost back.
  - Well, rain barrel, farm plot, greenhouse, sprinkler, compost bin, animal pen, oven, smoker and drying rack.
- **Farming:**
  - 13 crops, each with seasons. Out-of-season crops grow at half speed, and winter frost kills tender
    crops outdoors.
  - Crops need daily watering (rain, a can, a bottle, a sprinkler, or level-3 drip irrigation).
    While you are away, crops wait instead of wilting.
  - Soil fertility, improved with compost. Growing the same crop family twice in a row costs extra fertility, so rotate.
  - The greenhouse grows any crop in any season.
  - Rare crops: moonflower (winter), cocoa (warm islands or greenhouse), and the golden pumpkin.
    A golden seed can come from cross-pollination between neighbouring ripe crops.
  - Orchard trees grow from apple, orange and mango saplings.
- **Ranching:**
  - Buy chickens, goats, sheep and cows in crates from Tomás and let them into a pen (4/6/8 animals by level).
  - Fill the trough with hay, grain or vegetables, and pet the animals.
  - Happy animals give eggs, milk and wool, sometimes extra. Pairs breed when there is room.
  - Hungry or unhappy animals can fall ill. Treat them with herbs, salve or medicine.
  - Animals can be crated again, to move them or to sell them in the city.
  - The management panel shows each animal's happiness, health and status.
- **Cooking:**
  - Stations: the campfire pot, the oven (uses fuel), the smoker (slow, never spoils) and the drying rack
    (pauses in the rain unless upgraded). Some simple dishes need no heat.
  - 17 dishes with buffs.
  - Recipes are learnt by experimenting with ingredients (wrong tries give hints), by tasting a dish,
    or by paying Lena at the inn.
  - The Cookbook journal tab lists every recipe.

- **The settlement on Castaway Isle:**
  - Ten survivors in Port Haven can move to your island: Juno (farmer), Piet (rancher), Kai (fisher),
    Bram (woodcutter), Yara (miner), Nico (builder), Ama (cook), Sol (medic), Rex (guard) and Elif (scholar).
    Castaways rescued at sea can join too.
  - To invite someone, you need their friendship (♥1), a free bed in a settler hut and the items they ask for.
    If something is missing, they tell you what.
  - Settler huts sleep 2, 3 or 4 people by level. Better huts raise how happy settlers can get.
    You can also sleep in a hut.
  - Settlers live on the island: they walk to their workplace in the morning, work through the day,
    go home at dusk and sleep at night. Guards stay on watch at night.
  - Each settler has a specialty but can be given any job (with less output). Jobs:
    - Farmers water, harvest and replant your fields.
    - Ranchers collect produce, fill troughs, pet animals and treat sick ones.
    - Builders repair damaged buildings and the boat.
    - Cooks turn stockpile ingredients into meals.
    - Medics make bandages and salves, and heal you fully when you sleep at home.
    - Guards keep predators away from the huts.
    - Scholars write research notes and chart unknown islands.
    - Fishers, woodcutters and miners gather resources.
  - Their work goes into a shared stockpile; take it at any hut. Settlers eat from the stockpile:
    fed settlers are happy and work harder, hungry ones lose morale.
  - The Settlement journal tab shows every settler, their mood and job, the stockpile and the daily report.
- **City and island trade (Odile at the harbour):**
  - Ship goods from your backpack to your island's stockpile for a small fee.
  - A trade route (needs ♥2 with Odile and 100¢): every morning her boat sells whatever the stockpile has
    more than 25 of, and the coins come to you. You can stop it at any time.

- **Skills (10 branches):**
  - Survival, Gathering, Combat, Crafting, Farming, Ranching, Cooking, Seafaring, Diving and Trade.
  - Each grows with what you do: chopping and mining train Gathering, voyages and fishing train
    Seafaring, selling and quests train Trade, and so on.
  - Each level (up to 10) gives a small automatic bonus and one skill point.
  - Each branch has four perks, unlocked in order at levels 2, 4, 6 and 8, bought with skill points
    (40 perks in all). Examples: Second Wind, Lumberjack, Parry, Thrifty, Seed Saver, Big Pot,
    Navigator, Treasure Hunter, Haggler, Leader.
  - The Skills journal tab shows levels, XP and the perk tree. A ★ chip in the HUD shows unspent points.
- **Research (9 fields, 27 projects):**
  - Agriculture, Husbandry, Cuisine, Engineering, Metallurgy, Navigation, Medicine, Defence and Archaeology,
    three projects each, done in order.
  - Build a research desk. Study there (2 game hours per session), analyse curiosities (old coins, relics,
    crystals, gold, pearls…) or let a settler scholar write notes to earn research points.
  - Projects cost research points and some materials. The desk's level (1–3) sets which tier you can reach.
  - Projects unlock the Forge, the Watchtower, a bulk steel recipe and ancient (relic) smithing, or give lasting
    bonuses: no crop-rotation penalty, slower spoiling, stronger buildings, shorter voyages, a tougher hull,
    faster healing, more maximum health and more.
  - The Research journal tab shows the whole tree.
- **Work stations and equipment tiers:**
  - Tools and weapons run from stone through copper, iron and steel to ancient (relic) gear. New in this stage:
    the iron sword, the ancient axe, the fine fishing rod (more time to reel in, rarer catches) and the wool coat
    (much warmer, and keeps some rain off).
  - The workbench repairs worn tools and armour (up to iron; every tier at level 2) and makes the fine rod.
    The repair cost depends on how worn the item is.
  - The forge (needs research) smelts without a campfire, repairs any tier and makes iron and ancient weapons.
  - The loom weaves wool into cloth, makes sailcloth more cheaply and makes the wool coat.
  - The watchtower (needs research) keeps predators away from a wide area.

- **The story, in five chapters (Quests and Adventure journal tabs):**
  1. Castaway: build a shelter, read the bottle, repair the pier.
  2. Contact: reach Port Haven and another island.
  3. The Meridian's trail: find the expedition's journals across the islands.
  4. The three keys.
  5. The Gate: open it, defeat the Guardian and restore the Heart of the Isles.
  - The ending shows an epilogue and your statistics, then play carries on. Afterwards hurricanes no
    longer form, storms are rarer and the sea is gentler on boats.
  - Two side stories: defeat the five wardens of the isles, and solve the four Tide-keeper puzzles.
  - The Adventure tab of the journal shows the current chapter, where each key and core is, the puzzles and
    the bosses.
- **The Tide-keepers' puzzles and the three keys:**
  - Verdant Isle shrine: four rune stones around a basin with a riddle. Turn them (at each stone, or all
    from the basin) until they match it. Reward: ancient treasure.
  - Sunscorch temple: the sundial door opens at noon and gives the Sun Key. You can wait there until noon.
  - Frostfang moon shrine: pour water into the dry basin and come back at night (or wait) for the Moon Key.
  - Isle of Echoes observatory: set three star dials from the riddle. This marks the drowned shrine
    (an underwater grotto) on the minimap; the Tide Key lies inside, so you need air to reach it.
  - The Gate has seven sockets: the three keys open it; each of the four boss cores you set first takes
    15% off the Guardian's health.
- **Bosses:** one in an arena on each wild island, plus the Guardian behind the Gate.
  - The Alpha Panther (Verdant Isle), the Swamp Matriarch, the Scorpion King, the Frost Bear, the Magma
    Golem and the Guardian, each with its own attacks: swipes and bites, pounces, charges, tail sweeps,
    ground slams, a sting, burrowing, eruptions and beams.
  - A boss sleeps until you step into its arena. Every attack is first marked in red on the ground, so you
    can step out of it, and the boss pauses after each attack (the time to hit back). It grows angry and
    quicker at half health. A health bar shows during the fight.
  - Leave the arena and it gives up, goes back to its lair and slowly heals. Defeated bosses stay defeated
    and drop their core (the panther drops its fang), treasure and a treasure map.
- **Discoveries:**
  - Treasure maps come from bosses, solved puzzles, sunken treasure and the beach. Read one from the
    backpack to see a sketch of the island with an X near a landmark (also marked on the minimap when you
    are there). Dig at the X with a shovel for coins, gold, pearls, crystals and sometimes ancient alloy.
  - Most mornings the sea leaves something on the beach of the island you are on: driftwood, rope, cloth,
    coconuts, coral, now and then a pearl, an old coin or a map in a bottle.

- **Regional night predators:** each wild island now has its own hunters after dark, besides wolves.
  - Verdant Isle: panthers (stalk and lunge like wolves, run off when badly hurt).
  - Mire Isle: crocodiles (slow on land, but charge hard).
  - Sunscorch Isle: giant scorpions (their sting poisons; an antidote cures it).
  - Frostfang Isle: ice bears (the toughest: 4 hearts, a heavy charge).
  - Emberpeak: fire lizards (small and quick).
  - Isle of Echoes: stone sentinels (rune-eyed hounds of carved stone).
  - They all fear fire and the outposts, leave at dawn, and drop their own loot (hide, bone, sulfur,
    obsidian, gold, ancient coins, now and then a relic). Tougher ones give more combat practice.
  - Predators that left at dawn far from you are now removed properly instead of piling up unseen.
- **The archipelago company (endgame):**
  - **Headquarters** (Build menu, home island only, needs one settler; levels 1-3). It unlocks outposts,
    a cargo fleet (1 / 3 / 5 ships) and grand projects, and raises outpost output (+25% / +50%).
  - **Outposts** (one per wild island, levels 1-3) make that island's goods every day, even while you
    are away: wood and bananas, fibre and herbs, sand and salt, stone and iron, sulfur and obsidian, coral
    and old coins. Collect them in person, or let the ships fetch them. Predators keep away from an
    outpost, and you can sleep in it at night.
  - **Cargo ships** (commissioned at the headquarters) set out each morning for the fullest outpost and
    bring the goods to the settlement stockpile. They wait out storms; each can be switched to manual
    and sent by hand.
  - **Grand projects** take materials from the backpack, the stockpile and coins, and each one appears on
    the headquarters: the Great Market (sell +15%, buy 7% cheaper), the Botanical Garden (crops +20% faster),
    the Great Lighthouse (shorter voyages, less storm damage, shorter cargo trips), the Academy (+30%
    research, settlers work harder) and, last, the Monument to the Castaway (+1 heart, faster trust).
  - Two side stories follow it (The archipelago company; A legacy in stone), and the Company tab of the
    journal shows the outposts, the fleet and the projects from anywhere.

- **Head Start** (title screen → ⚑ Challenges, the first card): the full game with the best of everything
  from day one and no goal of its own.
  - The Big Backpack (15 slots) holding the relic blade, relic axe, relic pickaxe, relic armour, shovel,
    lantern, fine fishing rod, spyglass and compass, with food, water and medicine; three slots stay free.
  - A chest by the camp with the rest of the best gear: wool coat, sun hat, rain cloak, the full diving set
    (mask, air tank, fins, deep suit), a watering can, three island feasts and five energy tonics.
  - The pier is mended and the finest ship (the clipper) is moored there with every upgrade fitted.
  - All ten storm survivors from Port Haven already live on your island, each in their own trade, in three
    finished level-3 huts around the camp (12 beds, so two castaways rescued at sea still fit). The store
    holds preserved food for about 19 days (tested) and seeds for the first fields, and Port Haven is on the chart.
    The other islands are still to be found, and the story, quests and bosses are as in a normal game.
  - With nobody left in town to invite, the "New neighbours" quest counts as done when it is given.
  - The custom world can mix the two: starting kit "Best gear" and Survivors "All with you".
- **Dream Base** (title screen → ⚑ Challenges, the second card): you wake with an empty backpack (the Big
  Backpack, 15 slots, nothing in it: not even an axe) beside a finished base laid out for you, with no goal
  of its own.
  - The game picks the flattest open ground up from the beach where you wake, facing it, and clears the plot
    for good (palms, rocks, bushes, grass and pebbles inside it, plus a 2 m margin, never grow back; this
    holds after saving, loading and sailing away and back).
  - The layout, seen from the beach: the island manor (house level 5, with its porch, fence and lantern posts) at the back with an orchard behind it
    (apple, orange and mango trees, bearing fruit); three greenhouses down each side; the workbench, forge
    and loom on the left and the oven, smoker and research desk on the right; the treasure chest and a seed
    chest either side of an everlasting campfire in the middle; the watchtower, well, rain collector and
    compost bin along the front; eight tiki torches at the corners and either side of the way in.
  - Every building is at its top level. The six greenhouses grow twelve crops (carrot, potato, wheat, corn,
    tomato, pumpkin, rice, pepper, cotton, melon, cocoa and golden fruit), ripe on day one and self-watering.
    The oven and smoker are stoked.
  - The **treasure chest** is a bigger chest with 30 slots: the relic blade, axe, pickaxe and armour, shovel,
    lantern, fine rod, spyglass, compass, watering can, the wool coat, sun hat, rain cloak and full diving
    set, 10 feasts, 20 smoked fish, 20 water, 10 each of medicine, energy tonic and bandages, and 20 gold,
    20 pearls, 10 crystals, 5 relics, 20 steel, 5 golden seeds and 10 cocoa seeds. The seed chest holds ten
    of each of the ten common seeds.
  - The **everlasting campfire** never needs wood and rain or storms cannot put it out (you can still cook
    on it). The goal line first says to walk up and open the treasure chest.
  - The custom world has a matching option, Base "Dream base", that mixes with any kit and with the
    survivors (their huts go up around the camp, outside the base).
- **Settlers find their way:** a settler or townsperson whose path is blocked by a hut, tree or rock now
  steps round it (up to six tries) instead of giving up after a second and a half.
- **Challenge modes** (title screen → ⚑ Challenges; normal mode is unchanged):
  - **100 Days:** survive 100 days; the nights get 20% more dangerous every 20 days; dying fails it.
  - **No Death:** finish the story without dying once.
  - **One Island:** you can never sail away; live 60 days and raise a level-3 house.
  - **Nomad:** no house ever. You start with tools, the full sea chart, a boat at a mended dock and
    40 coins; at night you sleep by a burning campfire (or at an inn, hut or outpost). Visit all eight places.
  - **Minimal Resources:** you wake with nothing (driftwood and stones for a first axe lie by the camp,
    and the goal line tells you to make one); hunger +20%, shop prices +50%, selling −25%. Survive 30 days.
  - **Hardcore:** damage +40%, night predators +50%, hunger +25%, permadeath (the save slot is deleted
    and a "journey ends here" screen leads back to the title). Finish the story.
  - **Explorer:** a gentle voyage (hunger −40%, predators −50%, damage −30%) with tools, a boat and the
    full chart. Visit all eight places and discover 25 landmarks.
  - The HUD shows the challenge and its progress; winning shows a banner and is remembered across games.
    A failed No Death / 100 Days run can be played on.
- **Custom world:** set hunger and thirst, night predators, damage taken, shop prices, the starting kit
  (nothing / axe / tools / best gear), the survivors (invite them yourself / all with you), the base
  (none / dream base), the sea chart
  (home only / all islands) and permadeath yourself.
- The challenge is saved with the game and shown on its save-slot card; each slot can hold a different one.
- **Achievements:** 33 of them (first night, fire, house, taming, predators, voyages, settlers, harvests,
  dishes, fishing, diving, treasure, wardens, puzzles, the story, research, skills, coins, the company,
  day 100, winning a challenge, collections). Unlocking one shows a toast; they are also kept in a small
  profile across all your games.
- **Collections:** predators defeated, wardens defeated, curiosities found, harvests, dishes cooked, sea
  finds and places visited. Each fills as you play, and finishing one pays a coin reward.
- The **Achievements** tab of the journal shows the challenge, every achievement and every collection.

- **Wildlife ecosystem:**
  - Wild animals get hungry and thirsty. Goats and rabbits graze (or go looking for grass); thirsty
    animals walk to a spring or the water's edge to drink.
  - Goats live in small herds around a home ground. They bed down together in the midday heat and sleep
    there at night. The herd's ram (a little bigger) guards a resting herd: walk up and it stamps a
    warning; stay and it butts you once (a quarter heart), then calms down.
  - Prey runs from predators, and a frightened goat sets its herd running. Dogs chase rabbits for fun
    (they never catch one), then nose about for scraps.
  - At night, predators hunt goats and rabbits when you are not about. A kill is eaten on the spot (only
    a bone may be left) and the animal returns later. A predator feeding on a kill only looks up if you
    come very close, and your first blow on it lands twice as hard.
  - Smaller hunters keep clear of bigger ones (wolves give an ice bear room).
- **Sharks (deep-water predators):** swim long enough in deep water off an island and a fin starts to
  circle you. It closes in, growls, then charges (half a heart). Strike it as it comes with a blade or
  spear (one and a half times the damage during a charge), or kick it (a fair chance). Reaching the
  shallows or climbing back into the boat makes it give up. Beat it for fish and a bone.
- **Rare encounters** (about one day in three, on the island you are on):
  - A golden hare: walk up slowly and offer it a carrot for a golden seed. It bolts if you come running.
  - The Elder Ram on the island's heights: greet him for wool and the Rested buff.
  - A ghost wolf on some nights: faster and tougher, with hides, pearls and crystals.
  - A sea turtle crawling up a moonlit beach to lay her eggs: watch quietly nearby; don't run at her.
  - A whale breaching offshore.
  - Each one counts for the new Rare wildlife collection (150 coins), and the map marks them.
- **Field notes:** the journal's new Nature tab has an entry for every animal you have seen up close
  (17 in all): where you met it, what it eats, when it is out and how to deal with it.
- Three new achievements (Naturalist, A rare sight, Shark bane): 36 in all.

## Full game upgrade (version 2)

This version is an upgrade of the remake above, not a new game. Everything from version 1 still works,
and old saves load.

- **World and visuals:**
  - Warm sunrise and sunset glow along the horizon, an orange low sun, and a shaded moon with a halo.
  - Coloured, twinkling stars, a faint Milky Way, and more clouds that catch the sunset colours.
  - The ocean has a glittering sun and moon path and drifting colour patches. The shallow seabed has
    animated caustics, and a dark wet-sand band shows where the waves wash up.
  - The camera no longer clips into steep slopes. Rocks and boulders dither away when they come between
    the camera and the player.
- **New places to explore:**
  - Ten landmarks: Ancient Ruins, Banana Grove, Lookout Tower, Standing Stones, Quarry, Sea Arch, the
    Shipwreck, and three islets. Each one is announced with a banner when you discover it.
  - Nine of the ten landmarks hide a treasure cache with rewards.
  - The island map has fog of war, landmark markers ("?" until found, ★ for an unopened cache) and an
    explored percentage.
- **Living island:** gulls by day and bats at night, schools of fish that scatter and jump, crabs that hide
  on the beaches, butterflies, and fireflies at night.
- **New resources:** boulders (some iron-rich) for a pickaxe, berry bushes, banana plants, medicinal herbs,
  jungle trees (6 hits, 4 wood), and fish to spear in the shallows.
- **Tools, weapons and gear:**
  - Iron axe (chops twice as fast), pickaxe, spear (longer reach, catches fish) and torch (lights the night
    and keeps wolves back).
  - Hide armour, which blocks 0.25 of a hit and is visible on the character.
  - Big backpack (15 slots), also visible on the character.
  - Every tool has durability shown in the hotbar.
- **Cooking:** hang a pot (1 iron + 2 stone) over a campfire to cook stews. You can also cook fish, and
  herbs make a healing salve.
- **Building:**
  - Storage chests (10 slots each), fences you can lay in rows, and tiki torches that scare wolves away.
  - Empty chests, fences and tiki torches can be dismantled to get their wood back.
  - The house has five visibly different levels:
    1. Stone hut with a thatched roof.
    2. Windows, shutters, a door and furniture.
    3. Timber-framed upper floor, red tile roof, chimney and a bed.
    4. Porch with a lantern.
    5. Flag, weathervane, garden, lantern posts and a picket fence.
  - The windows glow at night.
- **Smarter animals:**
  - Wolves circle, then lunge and bite. After a bite they hold still for a moment (your chance to strike
    back), then back off. They won't lunge at someone holding a lit torch, and a badly hurt wolf runs away.
  - Boars paw the ground and then charge in a straight line, so you can step aside. After a charge they
    stop to catch their breath.
  - Wolves, boars, dogs, goats and rabbits have new, more detailed models with moving jaws and ears.
    Taming works as before.
- **Player:**
  - New animations: mining, spear thrust, gathering, opening and cheering.
  - Swimming in deep water, with strokes, treading water and a limit on how far out you can go.
- **Sound:** new effects for mining, rock breaking, swimming, boar snorts, chests, discoveries, equipping,
  healing and saving. The ambience adds gulls near the coast, frogs and owls at night, rustling leaves,
  stronger wind on high ground, quieter sound indoors and a muffled underwater effect while swimming.
- **Interface:**
  - The craft panel has Tools / Weapons / Survival / Build tabs, with badges for what you can make.
  - There are three save slots (Continue / New Game / Load on the title screen, Save / Load in the pause menu).
  - Also new: a pickup feed, discovery banners, a chest panel, gear in the backpack panel, and survival
    stats on the game-over screen.
  - All buttons are at least 44 px for fingers.

## Controls

| Action | Desktop | iPad (touch) |
|---|---|---|
| Move | `W A S D` / arrow keys | Drag on the left part of the screen (floating joystick) |
| Run | hold `Shift` | Push the joystick all the way |
| Look around | Drag with the mouse | Drag on the right part of the screen |
| Zoom | Mouse wheel | Pinch |
| Jump | `Space` | ⬆ button (bottom right) |
| Main action (chop, dig, pick up, attack, tame…) | `E` | The big action button |
| Other actions | `F`, `G`, `R` | The smaller action buttons |
| Walk to something and use it | Left-click it | Tap it |
| Eat / equip | `1`–`0` or click a hotbar slot | Tap a hotbar slot |
| Item details / drop | Right-click a slot, or `B` | Long-press a slot |
| Craft · Backpack · Map · Menu | `C` · `B` · `M` · `Esc` | Buttons at the top right (tap the minimap for the map) |

## What's in the game

- **Opening:** the explorer wakes up lying on the beach, sits up, gets up and turns to face the island.
- **A hand-shaped procedural island:** beaches, palm groves, jungle, a volcanic mountain, a hill, three islets,
  a shipwreck, barrels, crates and a treasure chest, coral reefs and wind-swayed grass and flowers.
- **Ocean:** animated waves, shoreline foam, depth-based turquoise-to-deep-blue colour, fresnel sky
  reflection and sun glitter. **High** quality adds real-time planar reflections.
- **Day and night:** one in-game hour is 20 s, so a full day lasts 8 minutes. The sky has a sun, a moon,
  stars and clouds that turn sunset-coloured. Shadows are dynamic.
- **Survival:** hearts, hunger, a 10-slot backpack (15 with the big backpack), gathering, mining, foraging,
  fishing, crafting, campfires with a cooking pot, storage chests, fences, tiki torches, a house you can
  upgrade five times, cooking, sleeping, death and respawn.
- **Animals:** wolves and boars hunt at night. Goats fight back if you hit them. Dogs can be tamed and
  defend you. Rabbits can be tamed and sniff out carrots for you.
- **Tutorial goals** guide a new player from chopping the first palm to taming a pet.
- **Interface:** HUD, minimap, island map, craft and backpack panels, pause, settings, help and a death
  screen. It is bilingual (中文 / English) and adapts to iPad safe areas.
- **Camera:** third-person orbit camera that never clips through terrain or the house. Trees and bushes
  between the camera and the explorer fade away, so the character is always visible.
- **Robustness:** if the browser drops the WebGL context (iPad Safari can under memory pressure), the game saves
  immediately and recovers, or offers a one-tap reload that continues from the save.
- **Synthesised audio:** footsteps for each surface, tool sounds, animal calls, surf, wind, birds,
  crickets, a crackling fire, and gentle generative music that changes at night. No audio files are used.
- **Save and load:** there are three save slots. The game autosaves to the current slot every 60 s, when you
  sleep and when you leave the page. You can also save to any slot from the menu. **Continue** on the title
  screen loads the most recent save.
- **Settings:** language, master/music/effects/ambience volume, camera sensitivity, invert Y,
  graphics quality (low/medium/high), FPS counter and fullscreen.
  The game also adjusts its resolution automatically to keep the frame rate smooth on slower devices.

## Rules (from the original design document, 156 confirmed settings)

| Rule | Implementation |
|---|---|
| Start: small backpack + axe, 3 hearts, hunger 10, no thirst | ✔ |
| Backpack: 10 slots, one item type per slot, max 20 per slot | ✔ `src/game/inventory.js` |
| Hunger −1 per 120 steps; at 0 hunger −0.25 hearts every 2 s | Changed to **400 steps** (1 step = 0.75 m walked), see below. Starvation as designed |
| Coconut +0.5 hunger and some health · raw meat −0.5 hearts · cooked meat +1.5 hunger | ✔ |
| Palm: chopping drops wood + 1 coconut; drops must be clicked or tapped to pick up | ✔ 4 axe hits; palms regrow |
| Axe: 3 stone + 2 wood, durability 100 (−1 per tree hit or animal hit) | ✔ |
| Stones on the beach, and dug from stone piles with a shovel (2 stone + 1 wood, durability 100): 2 stones per dig, endless, can give iron | ✔ 18 % iron chance, guaranteed after 7 digs without iron |
| Sword: 2 iron + 1 wood, durability 200, 1 heart of damage to a wolf | ✔ |
| Campfire: 5 wood; +10 s per wood; max 20 wood (200 s); scares dangerous animals; cooks raw meat instantly | ✔ |
| House: 10 stone + 3 iron + 10 wood; stone walls and wooden roof; safe inside; levels 1–5; upgrade = 5 stone + 5 wood + 1 iron, +0.5 max hearts each (5 hearts at level 5) | ✔ each level also changes how the house looks |
| Wolf: at night, bites 0.5 hearts, afraid of fire near the player, 1 heart, axe does 0.5, drops raw meat | ✔ |
| Boar: like a wolf, with 2 hearts | ✔ |
| Death: respawn on the beach, items kept, health back to full | ✔ |
| Dog: by day; 3 cooked meat tame it; follows you (also into the house); 2 hearts; bites wolves for 0.25; wolves bite it for 0.1; no regeneration; cooked meat heals it 1; attacks wolves automatically | ✔ |
| Goat: day and night, fights back, 2 hearts, drops raw meat, axe or sword do 0.5 | ✔ |
| Rabbit: friendly, flees, only by day, not fast, random white/grey/brown, 10 at the start, respawns after 30 s | ✔ |
| 30 carrots that respawn 30 s after being picked; 3 carrots tame a rabbit; only one tame rabbit at a time | ✔ |
| Tame rabbit: follows behind you; "Find carrots" button within 5 m searches 50 m; it stops beside the carrot with a carrot icon (shown within 20 m, then kept until the carrot is picked); then keeps searching; follows you if none are left; "Stop searching" makes it run back; it does not search again by itself after a respawn | ✔ |
| Tame rabbit sleeps in the house at night, is never attacked by wolves, has 0.5 hearts, does not revive, cannot be fed carrots | ✔ |
| Abandoning the rabbit asks "确定要放弃这只兔子吗？" in a centred 确定/取消 dialog over a dimmed background | ✔ |
| Taming: a small animation and hearts for 3 s | ✔ |

### Deliberate additions and changes (all documented)

- **Hunger drains more slowly:** −1 every 400 steps (300 m) instead of 120. At 120 a full bar emptied in about
  2½ minutes of running. Now it lasts about 8 minutes of running (a full in-game day) or 15 minutes of walking.

- **Camera-relative movement** replaces the prototype's tank controls (W/S forward, A/D turn). This is
  the norm for third-person games and is much easier with a touch joystick.
- **Sleeping:** in the house at night you can sleep until 6:00. Sleep restores full health and saves the game.
- **Slow regeneration:** when hunger is 7 or more, you regain +0.25 hearts every 30 s. Without it, health
  could only come from coconuts.
- **Carrots are edible** (+0.5 hunger), but their main use is still taming.
- **Respawn:** hunger is raised to at least 5 and you are invulnerable for 5 s, so you never respawn
  into a starvation or death loop.
- **Dug stones go straight into the backpack.** A full backpack drops the overflow at your feet.
- **One house only** (the design describes a single upgradable house). You can build any number of campfires.
- **Night difficulty grows slowly:** 3 wolves and 1 boar on the first night, up to 6 wolves and 3 boars later.
- **Tutorial goals** were added for new players.

## Project layout

```
island-survival-lowpoly/
  dist/index.html            the built game (single self-contained file)
  src/
    main.js                  entry point (shows a message instead of a black screen if WebGL fails)
    game/game.js             game loop, rules, interactions, save/load, settings
    game/inventory.js        items, backpack, recipes
    game/animals.js          animal AI (taming, carrot search, regional predators, the ecosystem: needs,
                             herds, rest, hunting, fleeing)
    game/buildings.js        campfire (+ cooking pot, everlasting), house (levels 1–5), chest (+ treasure chest), fence, tiki torch, placement
    game/drops.js            items on the ground
    game/structures.js       placeable buildings: levels, condition, repair, panels, per-island state
    game/sailing.js          dock, boats, sea chart, voyages and sea events
    game/npcs.js             Port Haven people: schedules, dialogue, friendship, gifts, services
    game/economy.js          shops, daily stock, prices, reputation
    game/quests.js, story.js requests, story quests, parcels, journals
    game/needs.js            thirst, temperature, wetness, stamina, ailments, spoilage, buffs; well, rain barrel
    game/weather.js          seasons and weather
    game/diving.js           diving, oxygen, seabed, wrecks and caves
    game/gear.js             fishing rod, spyglass, compass
    game/farming.js          crops, plots, greenhouse, sprinkler, compost, fruit trees
    game/ranch.js            animal pen, livestock, feeding, produce, breeding
    game/cooking.js          pot, oven, smoker, drying rack, dishes and recipes
    game/settlement.js       settlers, huts, jobs, stockpile, shipping and the trade route
    game/skills.js           ten skill branches, XP, levels and perks
    game/research.js         research desk, projects, workbench, forge, loom, watchtower, repairs
    game/bosses.js           the six bosses: arenas, telegraphed attacks, health bar, loot
    game/ancients.js         the Tide-keeper puzzles, the keys, the Gate, the ending, the Adventure tab
    game/discoveries.js      treasure maps and beach finds
    game/empire.js           headquarters, outposts, cargo fleet, grand projects, the Company tab
    game/modes.js            challenge modes, custom world settings, goals, permadeath
    game/dreambase.js        the Dream Base: plot choice, permanent clearing, layout, stocked chests
    game/achievements.js     achievements, collections, the cross-game profile, the Achievements tab
    game/wildlife.js         field notes, rare encounters, sharks, the sea turtle and the whale
    models/bosses.js         the boss models and the regional predators (panther, crocodile, scorpion,
                             ice bear, fire lizard, stone sentinel)
    models/wildlife.js       the shark, sea turtle and whale, and the rare animal variants
    world/                   terrain (+ caustics), ocean shader, sky / day-night, resources, vegetation,
                             landmarks (discoveries, treasure caches), life (birds, fish, crabs, insects)
    models/                  procedural low-poly models (character, animals, nature, props, items)
    player/                  controller, procedural animation, orbit camera
    input/input.js           keyboard, mouse, multi-touch joystick / look / pinch / tap
    ui/                      HUD, menus, icons rendered from the 3D models, CSS, 中文/English text
    audio/audio.js           WebAudio sound effects, ambience and music
    save/save.js             localStorage save in 3 slots (guarded, v1 saves still load), optional cloud mirror
  tests/                     Playwright end-to-end tests (desktop, iPad emulation, expansion systems)
  docs/                      original analysis, test report, screenshots
```

Every model is built in code from flat-shaded, vertex-coloured low-poly geometry. There are no
external assets, so nothing can fail to load.

## Build and test

```bash
npm install
npm run build          # → dist/index.html (minified)
node build.mjs --dev   # unminified build
npm test               # desktop, iPad and expansion end-to-end suites (needs Playwright + Chromium)
```

The test results are in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

Three.js is MIT-licensed. All game code, models, sound and music are original and procedural.
