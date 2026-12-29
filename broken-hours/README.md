# Broken Hours

All seven worlds (the Whispering Woods, the Lost Wilds, the Frozen Hours, the Forgotten Sands, the Broken Future, the Hidden Laboratory with the ending and the credits, and the Hour Before Dawn with the second credits) of the rebuilt Broken Hours: a low-poly 3D adventure with no build step. Serve this folder with any web server and open `index.html`.

Midnight Mode (super hard versions of the worlds, opened by the midnight clock in the village after the Long Night) has seven numbers, and all of them are ready. Winning all seven gives the midnight crown, and the village clock glows for ever.

- `js/core.js` helpers, saving, controls, sound and music
- `js/models.js` every character and object
- `js/world.js` the map: village, Mushroom Hollow, temple, waterfall arena, Hollow Tree
- `js/wilds.js` the Lost Wilds map, its characters and Murk animals (built when you first arrive)
- `js/grumble.js` Mount Grumble, the volcano boss
- `js/frozen.js` the Frozen Hours map, its characters, Murk animals, cogs and the flame
- `js/whale.js` the Midnight Whale boss
- `js/sands.js` the Forgotten Sands map: market, hourglass, pyramid, oasis, its characters and Murk animals
- `js/cog.js` the Cog, the clockwork lion boss, and the three climbs inside it
- `js/future.js` the Broken Future map: station, blinking city, train, ice hall, greenhouse, its robots and Murk robots
- `js/shadow.js` the Shadow, the boss in the ring of mirrors
- `js/actors.js` Mallow, enemies, the giant Murk
- `js/story.js` story steps, talking, shop
- `js/wildstory.js` the Lost Wilds story, and what each world is made of
- `js/frozenstory.js` the Frozen Hours story and Zip's race
- `js/sandstory.js` the Forgotten Sands story, the wind's tunes and the carpet ride
- `js/futurestory.js` the Broken Future story
- `js/lab.js` the Hidden Laboratory map: front hall, potion room, pipe maze, backwards room, secret garden, Great Clock, its characters and Murk helpers
- `js/foxboss.js` the fox-rabbit in her coat of goo, the last boss of the first story
- `js/labstory.js` the Hidden Laboratory story, potions and mice
- `js/ending.js` the ending, the credits, Little Murk, and the five hidden drawings
- `js/dawn.js` Dawn’s six powers: Moon Jump, Star Dash, Time Stop, Light Shot, Morph and Split
- `js/stars.js` the Hour Before Dawn map: floating islands, Star Steps, Falling Castle, Frozen Storm, the secret place, the boss’s floor and the credits run
- `js/longnight.js` the Long Night, the hardest boss
- `js/skystory.js` the Hour Before Dawn story and the practice lessons
- `js/encore.js` the first morning and the second credits
- `js/midwoods.js` the Midnight Woods map, its team-up enemies and the Midnight Murk
- `js/midwilds.js` the Midnight Wilds map, the rising lava, its paired-up enemies and Midnight Grumble
- `js/midfrozen.js` the Midnight Frozen Hours map, the breaking ice, the freezing water, the avalanche, its enemies and the Whale of Midnight
- `js/midsands.js` the Midnight Forgotten Sands map, the sinking roofs, the rollers, the hourglass that flips, the sandstorm, its enemies and the Cog of Midnight
- `js/midfuture.js` the Midnight Broken Future map, the pads that swap on the beat, Laser Avenue, the night train, the mirror hall, its robots and the Shadow of Midnight
- `js/midlab.js` the Midnight Hidden Laboratory map, the floor that un-falls, the waterfalls that fall up, the echo room, the pipe you slide up, its enemies and the Empty Coat
- `js/midhour.js` the giant clock floor of The Midnight Hour, the six dreaming bosses, and the Long Night’s Dream with its cloak
- `js/midnight.js` the midnight clock, run times, medals, checkpoints, the midnight crown and the Midnight Woods course
- `js/midwildrun.js` the Midnight Wilds course, scenes and prize
- `js/midfrozenrun.js` the Midnight Frozen Hours course, scenes and prize
- `js/midsandrun.js` the Midnight Forgotten Sands course, scenes and prize
- `js/midfuturerun.js` the Midnight Broken Future course, scenes and prize
- `js/midlabrun.js` the Midnight Hidden Laboratory course, scenes and prize
- `js/midhourrun.js` the two halves of The Midnight Hour, scenes and prize
- `js/ui.js`, `js/game.js` screen, menus, main loop
- `js/debug.js` **temporary** teleport menu for while the game is being made. When the game is finished, delete this file, its script tag in `index.html`, and the `jumps` and `again` parts of `test/debug.js`

The save lives in the browser, with a second copy of the save that got furthest. On claude.ai a backup is also kept with the game's page (`Cloud` in `js/core.js`), private to each player.

## Tests (need Node and Playwright)

- `node test/play.js` a robot plays the Woods, from the first scene to the portal
- `node test/wilds.js` a robot plays the Wilds from a finished Woods save
- `node test/wildchecks.js` glides, breath, eggs, eruptions, skipping, coin loss
- `node test/frozen.js` a robot plays the Frozen Hours from a finished Wilds save
- `node test/frozenchecks.js [parts]` flames, race, ice, cogs, Belly Slide, skipping, coin loss (parts 1 to 10 can run side by side)
- `node test/sands.js` a robot plays the Forgotten Sands from a finished Frozen Hours save
- `node test/sandchecks.js [parts]` chimes, carpet, hourglass, mirrors, Burrow, the lion's insides, skipping, coin loss (parts 1 to 12 can run side by side)
- `node test/future.js` a robot plays the Broken Future from a finished Forgotten Sands save
- `node test/futurechecks.js [parts]` jump sizes, falls, the train, reflections, Glow Pulse, wrong mirrors, the hug, skipping, coin loss (parts 1 to 12 can run side by side)
- `node test/lab.js` a robot plays the Hidden Laboratory, the last boss, the ending and the credits from a finished Broken Future save
- `node test/labchecks.js [parts]` potions, falls, pipes, levers, enemies, mice, the garden, the last boss, skipping the ending, Dawn and Little Murk (parts 1 to 12 can run side by side)
- `node test/powers.js [parts]` the six powers, in old worlds too (parts 1 to 6 can run side by side)
- `node test/sky.js lessons` (or `again`, `light1`, `light2`, `light3`, `secret`, `boss`, `end`, `again2`) a robot plays one part of the Hour Before Dawn; add a number like `0.4` to make it clumsy
- `node test/skychecks.js [parts]` jump sizes, falls, skipping, shop, doors, time stop, losing, the boss’s rules, debug jumps (parts 1 to 7 can run side by side)
- `node test/midnight.js run` (or `meet`, `course`, `boss`, `leave`, `skip`, `lose`, `falls`, `ring`) the midnight clock and the midnight worlds; add a number like `0.4` to make the robot clumsy, a seed, and the world (1 Woods, 2 Wilds, 3 Frozen, 4 Sands, 5 Future, 6 Laboratory)
- `node test/midhour.js run` (or `leave`, `lose`, `medals`, `crown`, `hands`) number 7, The Midnight Hour; add a seed and a skill from 0 to 1
- `node test/checks.js` mushrooms, temple jumps, vine edges, skipping, coin loss
- `node test/debug.js jumps` (or `again`, `saves`) the debug teleport, refighting bosses, and getting lost saves back
- `node test/hands.js [folder]` real keyboard and touch input, with pictures
- `node test/speed.js 40 auto tag` frame times and sound clean-up (tag, nests, lagoon, volcano, snowdrop, lake, whale, bazaar, glass, pyramid, cog, lantern, u_train, u_hall, dusk, l_hall, l_potion, l_pipes, fox, party, skyhub, castle, storm, night, encore, village7, mwoods, m1_tree, m1_ring or mmurk)
- `node test/boss.js 1 8 3 0 wilds 0` how often the robot beats a boss (skill, fights, seed, berry buns, world, upgrades)

Three.js r149 is included under the MIT licence (`js/three.LICENSE.txt`).
