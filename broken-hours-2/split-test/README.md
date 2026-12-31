# Marsh & Mallow: the two-player test

A tiny page to find out if two people can play Broken Hours 2 on one iPad. One field, two heroes, three dark lumps that only break with the TEAM move. Nobody can lose, and nothing is saved.

- **Side by side:** left half Mallow, right half Marsh. Close together it melts into one big picture; far apart it splits again.
- **Face to face:** the iPad lies between the players and one half is turned round. The picture stays split.
- **Touch:** each half has its own stick (left side), Jump, Hit, Roll and a power (Glow or Dash). Drag an empty part of the right side to look around. TEAM needs both players within a second and a half.
- **Keyboard:** Mallow WASD, Space, F, G, E, Q. Marsh arrows, Enter, K, L, P, O. **Controllers:** the first one pressed plays Marsh, the second plays Mallow.
- The little "Speed" number is pictures a second. If it stays slow, the game draws less sharply by itself.

What to find out: is it smooth on a real iPad, do hands bump, which way of sitting is best, are the buttons big enough.

`js/models.js` and `js/three.min.js` are the same as in the first game; `js/kit.js` is a short version of its `core.js`. Tests (Playwright): `node test/touch.js`, `test/hops.js`, `test/pads.js`, `test/robots.js side`, `test/robots.js face`.
