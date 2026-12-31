# Broken Hours 2: the plan so far

Only a plan. Nothing is built yet. Parts marked "idea" were suggested and not changed by Jasper, so ask again before building them.

## Agreed with Jasper
- **The trouble:** it is not time that is broken now, it is places. The worlds got mixed up.
- **The baddie:** Hermit, a giant hermit crab. He collects pieces of every world to make his own world bigger.
- **The heroes:** Hermit takes away the power that joins them, so Mallow and the fox-rabbit stay in two parts until Hermit is beaten. The fox-rabbit's name is Marsh (Marsh + Mallow = Marshmallow).
- **The bosses:** the list below.
- **The ending:** Hermit is beaten, Marsh and Mallow join back into Dawn, Hermit runs away, but he gets caught. (Everybody he stole from catches him, in a big circle. Jasper's answer was misheard, so check this.) The end.
- **Two players (Jasper's idea):** a split screen. One player is Marsh and the other is Mallow. One player can still play it alone. The other player is not signed in to Claude, so two iPads can't connect. So: **one iPad with a split screen** first. Two iPads could be an extra later, for two people who are both signed in.
  - How two iPads could work: the `room` capability of claude.ai artifacts. Everyone with the page open can send their own state about 30 times a second (4 KiB at most), and `join(name)` gives two players their own room. Messages can be lost, so always send the whole state ("I am here"), never changes. One iPad is in charge of enemies and bosses. Saves stay in `db`.
  - Both players must be signed in to Claude, and the game must be shared with the other player if they use another account. Only the owner can share it.
  - The tiny split-screen test (`split-test/`) felt very good on the iPad.
  - World 1 was first built on a new engine, but it didn't feel like the first game. It now runs on the first game's engine. **All later worlds use this engine too.**

## The worlds (ideas)
Each is two old places squashed together. When its boss is beaten, the pieces go home, the village grows back a bit and Hermit's shell gets smaller.
1. Frostfire Mountain: volcano + snow. Lava freezes into paths, then melts again. (Built!)
2. The Sand Sea: desert + lagoon. A boat that sails on sand, ruins underneath.
3. The Neon Forest: city + woods. Giant trees through the towers, glowing mushrooms.
4. The Bottled Sky: laboratory + stars. Giant floating potions, each with its own rules inside.
5. The Upside-Down Village: your village on the ceiling. Hermit's eyes rise up behind a mountain: you were on his shell all along.
6. Hermit's Shell: dark and twisty, round and round to the middle.

## The bosses (Jasper: "I like it")
One long health bar each, hard, every attack has a warning, and each one needs both heroes.
1. **The Volcano Whale:** make it jump as the lava freezes, so it gets stuck. Marsh smashes its ice armour, Mallow glides up and plugs the volcano.
2. **The Clockwork Kraken:** eight cog arms round your boat, and black ink. Marsh holds an arm down, Mallow pulls out its golden pin.
3. **The Shadow Twins:** only Mallow can hurt Shadow Marsh, and only Marsh can hurt Shadow Mallow.
4. **Fizz:** drinks potions. Red makes it giant, blue splits it, green makes it bounce. Knock the right potion into its mouth, then trap it in a bottle.
5. **Hermit's Claws:** one grabs whoever you are playing as. Swap and save them in time.
6. **Hermit:** the Shell (spins, stomps, throws stolen places), the Clock (he hides in the village clock and uses clock attacks), No Shell (small, pink, super fast, furious).

## Playing as two (ideas)
- Swap with a button. The other one follows and helps you fight, or waits when told "wait here".
- Mallow: small, high jumps, glides, tiny holes, carries and throws. Marsh: fast and strong, dashes, runs up walls, smashes, fights with claws and light.
- Team moves, such as Marsh throwing Mallow up to a ledge.
- Pink for Mallow, gold for Marsh.

## Powers (ideas, not answered yet)
One each and a team move after every boss: Whale: Bubble, Fire Paws, Big Throw. Kraken: Tail Hook, Spin Drill, Wheel. Twins: Shadow Hop, Wall Run, Switch. Fizz: Tiny, Giant, Slingshot. Claws: Shell Shield, Claw Grab, Marshmallow Smash.

## Still to talk about
New powers and team moves, enemies, friends, secrets and prizes, how each level goes, and what carries over from the first game.

## Rules from the first game that still count
Low poly and smooth on an iPad. Health bars are one long line. Never stuck, easy jumps, saves after every step. Bosses are properly hard. Losing starts the fight again and costs 100 coins.
