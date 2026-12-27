# Broken Hours

Worlds 1 and 2 (the Whispering Woods and the Lost Wilds) of the rebuilt Broken Hours: a low-poly 3D adventure with no build step. Serve this folder with any web server and open `index.html`.

- `js/core.js` helpers, saving, controls, sound and music
- `js/models.js` every character and object
- `js/world.js` the map: village, Mushroom Hollow, temple, waterfall arena, Hollow Tree
- `js/wilds.js` the Lost Wilds map, its characters and Murk animals (built when you first arrive)
- `js/grumble.js` Mount Grumble, the volcano boss
- `js/actors.js` Mallow, enemies, the giant Murk
- `js/story.js` story steps, talking, shop
- `js/wildstory.js` the Lost Wilds story, and what each world is made of
- `js/ui.js`, `js/game.js` screen, menus, main loop

## Tests (need Node and Playwright)

- `node test/play.js` a robot plays the Woods, from the first scene to the portal
- `node test/wilds.js` a robot plays the Wilds from a finished Woods save
- `node test/wildchecks.js` glides, breath, eggs, eruptions, skipping, coin loss
- `node test/checks.js` mushrooms, temple jumps, vine edges, skipping, coin loss
- `node test/hands.js <folder>` real keyboard and touch input, with pictures
- `node test/speed.js 40 auto tag` frame times and sound clean-up (tag, nests, lagoon or volcano)
- `node test/boss.js 1 8 3 0 wilds 0` how often the robot beats a boss (skill, fights, seed, berry buns, world, upgrades)

Three.js r149 is included under the MIT licence (`js/three.LICENSE.txt`).
