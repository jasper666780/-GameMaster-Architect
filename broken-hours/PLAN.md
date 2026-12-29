# Plan for the last two worlds (agreed with Jasper)

## The hidden story
Long ago one golden creature, **Dawn**, looked after all the hours. When the dark came she was so scared that she broke into three pieces: the **Shadow** (her fear), the **fox-rabbit** (her memories) and **Mallow** (her courage). Mallow remembers nothing from before the Woods. Clues: one small hidden drawing in each old world, a cracked tube in the lab ("Piece 3: Courage. Escaped."), and the fox-rabbit says "ow" when Mallow is hurt in the boss fight.

## World 6: the Hidden Laboratory
- **Front Hall** (hub): Quill, a nervous old hedgehog scientist, made the Murk by accident with a machine that took away everybody's sad minutes. A last shop, lab mice to rescue.
- **Potion Room** (Light 1): mix two colours: Bouncy, Tiny or Floaty. A wrong mix goes poof and turns Mallow a funny colour.
- **Pipe Maze** (Light 2): giant glass pipes, Deep Dive and Belly Slide, arrows show the way.
- **Backwards Room** (Light 3): pull a lever and time runs backwards; broken bridges mend.
- **Secret room**: needs Dig and Glow Pulse.
- **Enemies**: Bubblers (throw potions), Jar Heads (hide in glass until cracked), Rewinders (jump back to where they were three seconds ago), special: the Big Mop.
- **Boss: the fox-rabbit**, worn by the Murk. The long bar is "the Murk's grip". Part 1: leaps and swipes; when her blue eye shines she holds the Murk still: hit it then. She aims a red circle at Mallow and shoots light (later Dawn's Light Shot). Part 2: attacks from all the old bosses; friends from every world help. Part 3: the floor breaks, a giant clock, all the skills.
- **Ending**: the hourglass has two halves; "I was looking for you"; they hug and become Dawn (Mallow's round face and tail, long ears, one blue eye, one golden eye). The Murk is tiny, talks forwards ("I didn't want to be alone") and you choose to hold out a hand or hug it; it stays as a small friend. The clocks start, every world wakes up, party, Bolt: "Which one are you?" Dawn: "Both." Sunrise, "The hours are mended", "Broken Hours", **"Made by Jasper"**, scrolling credits with friends, bosses and memory pictures, "Thank you for playing", a tiny secret scene (longer with every coin).
- After the credits you play as Dawn; the shop can change her back to Mallow's look. The ending can be watched again from the menu.
- One bit of sky stays dark: the way to World 7.

## World 7: The Hour Before Dawn (built, waiting to be played)
Bits of all six worlds floating among the stars. Dawn has Mallow's skills and the fox-rabbit's: **Moon Jump** (jump again in the air), **Star Dash** (own button), **Time Stop** (own button, three seconds), **Light Shot** (own button: hold to put a spinning red circle with crosshair lines round the nearest enemy, stick switches, hold longer to mark up to three, let go to shoot; short recharge). **All six new abilities (these four, Morph and Split) unlock together, the moment Mallow and the fox-rabbit become Dawn at the end of World 6** (the user's decision). Saves that have already finished World 6 have them straight away. They work in every world, only as Dawn; the buttons hide with the Mallow look and must not overlap. A short, skippable, replayable practice on the first Star Steps shows each one, and each place then uses its own ability most.
- **Morph** (the user's idea; own button): look at any ordinary enemy, press Morph, and Dawn becomes it for **10 seconds** with its power on the Hit button. The player chooses which enemy. Never a boss, and not the two mini-bosses (Inspector Punch, the Big Mop). A shrinking line shows the time left; press again to change back early; short recharge. The enemy stays where it is. No teacher and no extra place. Wherever a puzzle needs a shape, that enemy always comes back.
  - All 19 shapes: puddle (lunge), spitter (spit goo), shell (hard shell, blocks hits), stomper (charge through things), swooper (fly up and dive), snapper (fast swimming and a bite), roller (big snowball), faker (looks like a snowman, enemies ignore you), ice bat (hang up high, drop), sander (dive through the ground), dust devil (whirl up into the air), beetle (scuttle and pounce), blinker (blink a short way), zapper (hover and zap), wheelie (race), copycat (a copy of you fights too), bubbler (throw potions), jar head (roll in the jar), rewinder (jump back to where you were three seconds ago).
- **Split** (the user's idea; own button): Dawn comes apart into Mallow, who you play as, and the golden fox-rabbit, who fights for you. It lasts **20 seconds** (a shrinking line shows it); press again to join up early; then a recharge. She can't be hurt. While split, Dawn's other powers wait, because you are only Mallow. Not in the World 6 boss fight, where the fox-rabbit is the one being saved.
- **Star Steps** (Moon Jump; Light Shot wakes sleeping stars that become steps), **Falling Castle** (Star Dash), **Frozen Storm** (Time Stop), a secret place that needs every skill.
- **Boss: the Long Night**, hardest in the game, always telegraphed. Part 1: falling stars to dash through. Part 2: steals your colours; mark the three stars that hold them. Part 3: swallows the sun; climb it, stop time, light it from inside.
- **Second credits**: sunny, "Made by Jasper", you can run along the bottom and grab coins; ends with "The End. Really."
- Then the debug teleport (`js/debug.js`) is erased.

# Midnight Mode (agreed with Jasper)
After the Long Night (`won7`) a **midnight clock** stands in the village. Every number on it is a door to a super hard version of a world. It is always night there, with purple light and faster music. You play as Dawn with all six powers: one long course, then a tougher boss. No lessons and not much talking. Stronger enemies, and new kinds that team up. **Checkpoints, so a fall never sends you far back.** The normal game stays exactly as it is. Every attack has a warning, every jump can be made, and you can leave whenever you want. Built **one world at a time**, so Jasper can say whether it is too hard or too easy before the next.

| World | The course | The boss's new trick |
|---|---|---|
| Whispering Woods (built first) | The mushrooms pop after one bounce | The Giant Murk spits out fake gems too |
| Lost Wilds (built) | Run from the lava as it rises | Mount Grumble erupts in patterns |
| Frozen Hours (built) | The ice cracks behind you | The Midnight Whale breaks the floor into pieces |
| Forgotten Sands (built) | The hourglass flips while you climb | The Cog's insides spin faster, and backwards |
| Broken Future (built) | The whole city blinks to a beat | The Shadow copies *your* powers |
| Hidden Laboratory (built) | The rooms play backwards | The fox-rabbit's goo comes back to life |
| The Midnight Hour (built last) | All the bosses at once | The Long Night summons bosses |

**Prizes:** a bronze, silver or gold **star medal** for how fast you finish each world; beating a midnight boss gives a special look (midnight cape, glowing ears...); winning everything gives the **midnight crown** and a village clock that glows for ever.

**The Midnight Hour**, in two halves with a checkpoint between them (losing in half 2 starts half 2 again, still minus 100 coins):
1. **The Clock**: a giant clock floor in the stars with six slices. All six bosses fight at once, each in its own slice, but their attacks fly into the other slices (Murk: blobs of black water; Grumble: lava rocks; Whale: a sliding freezing wave; Cog: rolling cogs; Shadow: shadow copies that chase; fox-rabbit in goo: goo puddles). Beat them in any order, each the way you did before but quicker. A beaten slice lights up and stops. Each attack has its boss's colour and red marks, only two bosses attack across at a time, short health bars plus one long bar for all of them, and a bit of health back per boss.
2. **The Cloak**: the Long Night. When he gets super angry his cloak opens and a shadowy boss climbs out. He can't be hurt while it is there, and he keeps attacking. Beat it and his cloak rips and he is dizzy: hit him! Then he summons another, until all six have been out, in a different order each time and faster after each rip. Last trick: with his cloak in rags he throws one attack from every boss in a row. Then finish him. Summoned bosses have less health, their eyes glow in their colour before they come, and each drops a bit of health.
