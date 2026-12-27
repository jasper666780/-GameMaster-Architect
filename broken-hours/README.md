# Broken Hours: The Whispering Woods

World 1 of the rebuilt Broken Hours: a low-poly 3D adventure with no build step. Serve this folder with any web server and open `index.html`.

- `js/core.js` helpers, saving, controls, sound and music
- `js/models.js` every character and object
- `js/world.js` the map: village, Mushroom Hollow, temple, waterfall arena, Hollow Tree
- `js/actors.js` Mallow, enemies, the giant Murk
- `js/story.js` story steps, talking, shop
- `js/ui.js`, `js/game.js` screen, menus, main loop

## Tests (need Node and Playwright)

- `node test/play.js` a robot plays from the first scene to the end
- `node test/checks.js` mushrooms, temple jumps, vine edges, skipping, coin loss
- `node test/hands.js <folder>` real keyboard and touch input, with pictures
- `node test/speed.js 40 auto` frame times and sound clean-up during a long game of tag
- `node test/boss.js 1 8 3 0` how often the robot beats the boss (skill, fights, seed, berry buns)

Three.js r149 is included under the MIT licence (`js/three.LICENSE.txt`).
