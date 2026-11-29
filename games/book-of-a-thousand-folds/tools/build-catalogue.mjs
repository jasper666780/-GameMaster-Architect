// Builds data/pages/chNN.json (500 page design entries) from data/catalogue-source.txt
// plus hand-authored entries in data/pages-handauthored.json (which win field by field).
// Run: node tools/build-catalogue.mjs
// Pages without a hand-authored entry are "seed-expanded drafts": every field is filled,
// using the page's own name and description, chapter palettes and keyword rules.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRng } from '../src/core/rng.js';
import { LAYOUTS } from '../src/world/layouts.js';
import { validateCatalogue } from '../src/world/catalogue.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'data/catalogue-source.txt'), 'utf8');
const folds = JSON.parse(readFileSync(join(ROOT, 'data/folds.json'), 'utf8')).folds;
const hand = JSON.parse(readFileSync(join(ROOT, 'data/pages-handauthored.json'), 'utf8')).pages;

// ---- parse source ----
const chapters = []; const pages = [];
for (const line of src.split('\n')) {
  if (!line.trim() || line.startsWith('# ')) continue;
  if (line.startsWith('## ')) { const [n, title, theme] = line.slice(3).split('|'); chapters.push({ n: +n, title, theme }); continue; }
  const [n, name, desc] = line.split('|');
  pages.push({ page: +n, name, brief: desc, chapter: chapters.at(-1).n });
}
if (pages.length !== 500) throw new Error(`expected 500 pages, got ${pages.length}`);

// ---- chapter style ----
const CH = {
  1: { palette: ['meadow green', 'cream', 'buttercup yellow', 'sky blue', 'blush pink'], papers: ['washi', 'kraft', 'crepe', 'sugar', 'chiyogami'], scale: 'major pentatonic', instr: ['paper music box', 'comb-and-tissue kazoo', 'rustle shakers', 'folded-bellows accordion'],
       roles: ['librarian', 'farmer', 'baker', 'artist', 'shepherd', 'miller', 'gardener', 'postman', 'child', 'toymaker'], animals: ['rabbit', 'bird', 'butterfly', 'frog', 'deer', 'cat', 'hedgehog', 'duck', 'bee', 'mouse'] },
  2: { palette: ['emerald', 'moss', 'bark brown', 'amber', 'fern green'], papers: ['kraft', 'rice', 'crepe', 'washi', 'blotting'], scale: 'dorian', instr: ['hollow-tube paper flutes', 'leaf rattles', 'card-box drums', 'tissue-reed pipes'],
       roles: ['ranger', 'tracker', 'naturalist', 'beekeeper', 'herbalist', 'explorer', 'storyteller', 'scout'], animals: ['fox', 'deer', 'bear', 'owl', 'wolf', 'squirrel', 'red panda', 'tiger', 'snail', 'beetle'] },
  3: { palette: ['ocean blue', 'teal', 'coral', 'sand', 'pearl white'], papers: ['tissue', 'vellum', 'washi', 'marbled', 'tracing'], scale: 'mixolydian', instr: ['wave-rustle sheets', 'shell chimes of card', 'sea-shanty concertina', 'bubble-pop pipes'],
       roles: ['sailor', 'fisher', 'lighthouse keeper', 'diver', 'shipwright', 'pirate', 'cartographer', 'merchant'], animals: ['fish', 'turtle', 'dolphin', 'crab', 'seahorse', 'jellyfish', 'whale', 'gull', 'octopus', 'ray'] },
  4: { palette: ['snow white', 'ice blue', 'silver grey', 'aurora green', 'berry red'], papers: ['rice', 'tracing', 'vellum', 'cardstock', 'tissue'], scale: 'lydian', instr: ['frost-bell card chimes', 'snow-crunch brushes', 'sleigh-bell paper', 'glassy tissue harmonics'],
       roles: ['ice-carver', 'sled-maker', 'fur-trader', 'stargazer', 'cocoa seller', 'snow-sweeper', 'toymaker', 'mountaineer'], animals: ['penguin', 'polar bear', 'white fox', 'snowy owl', 'seal', 'snow rabbit', 'reindeer', 'snow leopard'] },
  5: { palette: ['gold', 'terracotta', 'sandstone', 'lapis blue', 'saffron'], papers: ['papyrus', 'parchment', 'kraft', 'corrugated', 'sugar'], scale: 'phrygian dominant', instr: ['parchment frame drums', 'rolled-scroll reed pipes', 'sand-shaker gourds of card', 'plucked card-string lute'],
       roles: ['scribe', 'caravan leader', 'archaeologist', 'potter', 'astronomer', 'water-keeper', 'spice merchant', 'guard'], animals: ['camel', 'scorpion', 'fennec fox', 'falcon', 'scarab', 'lizard', 'eagle', 'jerboa'] },
  6: { palette: ['brick red', 'slate', 'brass-yellow card', 'lamp gold', 'ink navy'], papers: ['newsprint', 'cardstock', 'corrugated', 'lined', 'chiyogami'], scale: 'major (swing)', instr: ['paper-cone brass band', 'typewriter-tap percussion', 'street-organ of punched card', 'newspaper snare'],
       roles: ['inventor', 'mayor', 'conductor', 'reporter', 'tailor', 'clockmaker', 'actor', 'doctor', 'chef', 'architect'], animals: ['pigeon', 'cat', 'dog', 'rat', 'sparrow', 'pony', 'goldfish', 'parrot'] },
  7: { palette: ['violet', 'impossible teal', 'magenta', 'mirror grey', 'midnight'], papers: ['marbled', 'foil', 'tracing', 'vellum', 'chiyogami'], scale: 'whole-tone', instr: ['reversed rustles', 'detuned music box', 'glass-free tissue harmonica', 'echoing card bells'],
       roles: ['dream-cartographer', 'mirror-smith', 'riddle keeper', 'gravity gardener', 'door-warden', 'shadow puppeteer', 'time-keeper'], animals: ['moth', 'cat', 'chameleon', 'axolotl', 'heron', 'koi', 'hare'] },
  8: { palette: ['starlight white', 'indigo', 'nebula pink', 'sun orange', 'moon silver'], papers: ['foil', 'tissue', 'vellum', 'washi', 'tracing'], scale: 'lydian', instr: ['star-chime card bells', 'airship-propeller rustles', 'theremin-like tissue whistles', 'deep cardboard tubes'],
       roles: ['sky pilot', 'astronomer', 'rocket engineer', 'sky pirate', 'cloud farmer', 'star-mapper', 'moon gardener'], animals: ['cloud whale', 'moon rabbit', 'sky ray', 'comet fox', 'star crane', 'jellyfish', 'swallow'] },
  9: { palette: ['ancient ivory', 'ink black', 'vermilion', 'jade', 'faded gold'], papers: ['parchment', 'washi', 'papyrus', 'rice', 'blotting'], scale: 'aeolian', instr: ['temple card gongs', 'brush-stroke rustles', 'scroll-unrolling drones', 'paper koto'],
       roles: ['archivist', 'monk', 'master folder', 'historian', 'page keeper', 'scholar', 'oracle', 'guardian'], animals: ['crane', 'dragon', 'phoenix', 'tortoise', 'koi', 'qilin', 'heron'] },
  10: { palette: ['blank white', 'every-chapter mosaic', 'deep crimson', 'gold leaf', 'ink blue'], papers: ['cardstock', 'marbled', 'foil', 'washi', 'parchment'], scale: 'major with modulations', instr: ['full paper orchestra', 'every chapter\'s leitmotif', 'choir of rustles', 'heartbeat of the book'],
       roles: ['page keeper', 'restorer', 'master folder', 'last librarian', 'storyteller', 'guardian'], animals: ['great dragon', 'phoenix', 'first crane', 'every animal of the book', 'titan tortoise'] },
};

// ---- keyword rules: first match wins; order matters ----
const RULES = [
  [/page turn|gateway|doorway|gate$|exit/i, 'arena'],
  [/canyon|ravine|gorge/i, 'canyon'],
  [/maze|labyrinth|crooked path|thousand doors|hidden doors|thousand rooms|alleyways/i, 'maze'],
  [/race|chase|current\b/i, 'raceway'],
  [/bridge|crossing|footbridge/i, 'bridges'],
  [/underwater|sunken|submerged|deep-sea|deep blue|jellyfish deep|trench|reef|coral|seaweed|submarine|pearl diver|tunnel.*ocean|underwater tunnel/i, 'underwater'],
  [/glacier|iceberg|frozen sea|ice bridge/i, 'glacier'],
  [/island|archipelago|turtleback/i, 'islands'],
  [/ocean|sea\b|bay\b|wave|whirlpool|lagoon|cove|coast|shore|harbor|harbour|fleet|boats/i, 'ocean'],
  [/river|waterway|canal|waterfall|riverbank|gorge/i, 'riverbank'],
  [/lake|pond|marsh|swamp|oasis/i, 'lake'],
  [/cave|cavern|burrow|underground|beneath|tunnel|metro|colony/i, 'caves'],
  [/planet|galaxy|nebula|comet|asteroid|star|moon|lunar|rocket|space|black hole|universe|celestial|constellation|saturn|meteor/i, 'space'],
  [/sky|cloud|floating|airship|aurora|kite|above the book|upside-down|suspended/i, 'sky'],
  [/infinite|endless|impossible|mirror|dimension|reality|portal|dream|shadow|vanishing|gravity|backwards|colourless|tiny giants|giant hands|broken pages|time\b|seasons|writes itself|possibilities/i, 'impossible'],
  [/tower|lighthouse|observatory|telescope|clock tower|staircase|window tower/i, 'tower'],
  [/library|shop|museum|hotel|archive|vault|workshop|factory|hospital|cinema|theatre|chamber|hall\b|university|tomb|heart\b|station/i, 'interior'],
  [/temple|pyramid|shrine|cathedral|sphinx|colossus|citadel|fortress|castle|palace|throne|crown/i, 'temple'],
  [/arena|colosseum|trial|battlefield|festival grounds|circus/i, 'arena'],
  [/city|capital|town|district|quarter|metropolis|kingdom|market|parliament|academy|suburb|expo|skyscraper/i, 'city'],
  [/village|caravan|farm|camp|settlement|caravanserai/i, 'village'],
  [/mountain|peak|summit|pass\b|highlands|spine of the world/i, 'mountain'],
  [/cliff|edge|kite cliffs|ravine/i, 'cliffs'],
  [/canyon/i, 'canyon'],
  [/desert|dune|sand/i, 'dunes'],
  [/hill|windmill/i, 'hills'],
  [/garden|flower|orchard|bluebell|sunflower|moonflower|petal|grove|mushroom/i, 'garden'],
  [/forest|wood|jungle|tree|canopy|vine|rainforest|fern|dragonwood/i, 'forest'],
  [/meadow|field|plains|playground|picnic|park|sanctuary|reserve|nest|grounds/i, 'meadow'],
];
const CH_FALLBACK = { 1: 'meadow', 2: 'forest', 3: 'ocean', 4: 'glacier', 5: 'dunes', 6: 'city', 7: 'impossible', 8: 'sky', 9: 'temple', 10: 'impossible' };
function layoutFor(p) {
  const text = `${p.name} ${p.brief}`;
  for (const [re, lay] of RULES) if (re.test(text)) return lay;
  return CH_FALLBACK[p.chapter];
}

const COLOR_WORDS = [[/golden|gold/i, 'gold'], [/blue|bluebell/i, 'cornflower blue'], [/red\b|red paper|red dune/i, 'scarlet'], [/emerald|green|moss/i, 'emerald'],
  [/silver|moonlit|moon/i, 'silver'], [/rainbow/i, 'rainbow stripes'], [/snow|white|frost/i, 'snow white'], [/lantern|firefly|glow/i, 'lantern amber'],
  [/coral/i, 'coral'], [/pearl/i, 'pearl'], [/night|midnight|black hole/i, 'midnight ink'], [/sun\b|sunflower|solar/i, 'sunflower yellow'], [/violet|dream/i, 'violet']];
const TIMES = ['dawn', 'morning', 'noon', 'afternoon', 'golden hour', 'dusk', 'night', 'starlight', 'overcast', 'storm', 'mist', 'aurora'];
const TONES = ['peaceful', 'mysterious', 'challenging', 'festive', 'epic', 'cosy', 'eerie', 'playful'];
const SIZES = ['tiny', 'small', 'medium', 'large', 'enormous'];

const SECRET_PAGES = { 20: 16, 47: 44, 89: 86, 138: 133, 185: 181, 240: 236, 270: 266, 294: 291, 331: 327, 411: 407, 440: 436, 471: 468, 472: 469, 491: 487 };
const MAJOR_TURNS = new Set([49, 100, 150, 200, 250, 300, 350, 400, 450, 495]);

const SYL = ['ba', 'lo', 'mi', 'ra', 'tem', 'quil', 'fen', 'sora', 'kai', 'wren', 'pell', 'ash', 'tob', 'lin', 'ori', 'vel', 'nim', 'dax', 'pip', 'rue', 'sab', 'ito', 'mar', 'gin', 'ell', 'oak', 'bri', 'tess', 'zan', 'hollo'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const core = (name) => name.replace(/^The /, '');

function foldsAvailable(n) {
  return folds.filter((f) => f.unlock.page === undefined || f.unlock.page <= n).map((f) => f.id);
}
function needFolds(layout, text, n, rng) {
  const have = new Set(foldsAvailable(n));
  const want = [];
  const add = (...ids) => { for (const id of ids) if (have.has(id) && !want.includes(id)) { want.push(id); return; } };
  if (/ocean|islands|riverbank|lake|underwater/.test(layout)) add('fish', 'swan', 'turtle', 'boat');
  if (/sky|space|cliffs|mountain|tower/.test(layout)) add('dragon', 'airplane', 'crane');
  if (/caves|maze|interior/.test(layout)) add('beetle', 'ball');
  if (/wind|kite|storm/i.test(text)) add('kite', 'fan', 'crane');
  if (/bridges|canyon|impossible/.test(layout)) add('hook', 'bridge', 'frog');
  if (/glacier|snow|ice|sled/i.test(text + layout)) add('sled');
  if (/garden|meadow|forest/.test(layout)) add('frog', 'crane');
  if (/dunes|temple/.test(layout)) add('beetle', 'frog');
  if (want.length === 0) add(rng.pick([...have]));
  return want.length ? want : ['human'];
}

function expand(p) {
  const ch = CH[p.chapter]; const rng = makeRng(`page-${p.page}-${p.name}`);
  const layout = layoutFor(p); const L = LAYOUTS[layout];
  const text = `${p.name} ${p.brief}`;
  const colour = (COLOR_WORDS.find(([re]) => re.test(text)) || [null, rng.pick(ch.palette)])[1];
  const palette = [colour, ...rng.shuffle(ch.palette.filter((c) => c !== colour)).slice(0, 3)];
  const papers = rng.shuffle(ch.papers).slice(0, 3);
  const time = /night|moonlit|lantern|firefly|moonflower|star/i.test(text) ? rng.pick(['night', 'starlight', 'dusk']) : rng.pick(TIMES);
  const tone = MAJOR_TURNS.has(p.page) ? 'epic' : /hidden|secret|lost|forgotten|mystery|ancient|sleeping|shadow/i.test(text) ? rng.pick(['mysterious', 'eerie']) :
    /race|storm|trial|challenge|dangerous|arena|dragon|chase/i.test(text) ? 'challenging' : /festival|carnival|market|circus|party|picnic/i.test(text) ? 'festive' : rng.pick(TONES);
  const size = /tiny|little|small|miniature/i.test(text) ? rng.pick(['tiny', 'small']) : /great|giant|grand|endless|enormous|vast|thousand|infinite|capital/i.test(text) ? rng.pick(['large', 'enormous']) : rng.pick(SIZES.slice(1, 4));
  const nm = core(p.name);
  const role1 = rng.pick(ch.roles), role2 = rng.pick(ch.roles.filter((r) => r !== role1));
  const npcName = () => cap(rng.pick(SYL) + rng.pick(SYL));
  const keyAnimal = (ch.animals.find((a) => new RegExp(a.split(' ')[0], 'i').test(text))) || rng.pick(ch.animals);
  const animals = [keyAnimal, ...rng.shuffle(ch.animals.filter((a) => a !== keyAnimal)).slice(0, 2)];
  const req = needFolds(layout, text, p.page, rng);
  const grants = folds.filter((f) => f.unlock.page === p.page).map((f) => f.id);
  const n1 = npcName(), n2 = npcName();
  const activities = {
    maze: [`Find the centre of ${nm}`, 'Fold-pattern doors that open in sequence'], raceway: ['Timed race against a local champion', 'Shortcut-hunting'],
    bridges: ['Repair broken crossings with folded planks', 'Balance across swaying paper spans'], underwater: ['Dive for lost items', 'Follow currents through the reef'],
    islands: ['Island-hop by boat', 'Chart each island for the cartographer'], ocean: ['Sail the open paper sea', 'Ride paper waves'], riverbank: ['Follow the river to its source', 'Ferry passengers'],
    lake: ['Hop across floating pads', 'Fish with a paper line'], caves: ['Light the dark tunnels', 'Squeeze through narrow folds'], space: ['Low-gravity leaps between planetoids', 'Star-map puzzle'],
    sky: ['Glide between floating islands', 'Ride updrafts'], impossible: ['Solve a geometry-bending puzzle', 'Find the way when up becomes down'],
    tower: ['Climb to the top', 'Restore the light or mechanism at the summit'], interior: ['Search shelves and rooms', 'Unfold the hidden room'], temple: ['Solve the temple seals', 'Climb the stepped faces'],
    arena: ['Face the page\'s trial', 'Cross the turning page'], city: ['Help residents across districts', 'Rooftop route'], village: ['Help the villagers', 'Deliveries'],
    mountain: ['Climb the switchbacks', 'Glide down from the peak'], cliffs: ['Scale the ledges', 'Leap from cliff to cliff'], canyon: ['Cross the trench', 'Swing between arches'],
    dunes: ['Cross the dunes', 'Uncover buried ruins'], hills: ['Summit each hill', 'Catch the wind'], garden: ['Tend the giant paper flowers', 'Petal-platforming'],
    forest: ['Track animals through the trees', 'Find the oldest tree'], meadow: ['Explore the open meadow', 'Gather scattered fold-notes'], glacier: ['Slide across ice shelves', 'Cross crevasses'],
  }[layout];
  const unlock = { requires: [`complete:p${p.page}-main`], opens: [] };
  let next = p.page + 1;
  while (SECRET_PAGES[next]) next++; // the main route skips secret pages
  if (next <= 500) unlock.opens.push(next);
  const secretOpens = Object.entries(SECRET_PAGES).filter(([, from]) => from === p.page).map(([to]) => +to);
  return {
    page: p.page, name: p.name, chapter: p.chapter, brief: p.brief,
    description: `${p.brief} ${cap(tone)} and ${size}, ${nm} is seen ${tp(time)}, built from ${papers.map((t) => t).join(', ')} paper in ${palette.slice(0, 2).join(' and ')}.`,
    layout, tone, size, timeOfDay: time,
    terrain: `${L.features.join(', ')}${L.water ? `; water as layered ${palette.includes('ocean blue') ? 'ocean-blue' : 'blue'} tissue strips` : ''}`,
    landmarks: [`${nm}: the page's centrepiece, folded at ${size === 'enormous' ? 'towering' : size === 'tiny' ? 'miniature' : 'grand'} scale`, `a pop-up ${rng.pick(['signpost', 'archway', 'monument', 'well', 'statue', 'beacon'])} of ${papers[0]} paper`, `the page exit: ${MAJOR_TURNS.has(p.page) ? 'a great turning page' : rng.pick(['a curled page corner', 'a ribbon bookmark', 'a folded doorway', 'a paper-cut window'])}`],
    paper: { palette, types: papers, pattern: rng.pick(['creased grid', 'printed stars', 'woodblock waves', 'pinstripe', 'speckled fibres', 'ink sketch lines', 'polka cut-outs', 'hand-stamped leaves']) },
    npcs: [{ name: n1, role: role1, personality: rng.pick(['cheerful', 'shy', 'grumpy but kind', 'curious', 'dramatic', 'wise', 'forgetful', 'brave']), story: `${n1} the ${role1} is losing ${rng.pick(['a memory', 'a fold', 'a friend', 'a tool', 'a song'])} to the Unfolding.` },
           { name: n2, role: role2, personality: rng.pick(['chatty', 'patient', 'mischievous', 'nervous', 'proud', 'gentle']), story: `${n2} knows a secret of ${nm} but will only share it with a friend.` }],
    animals,
    activities,
    quests: [{ id: `p${p.page}-main`, title: `Restore ${nm}`, giver: n1, kind: rng.pick(['collect', 'deliver', 'reach', 'use-fold', 'talk']), summary: `Help ${n1} restore the creases of ${nm}.` },
             { id: `p${p.page}-side`, title: `${n2}'s request`, giver: n2, kind: rng.pick(['collect', 'deliver', 'reach', 'talk']), summary: `A small favour for ${n2} the ${role2}.` }],
    collectibles: { foldNotes: rng.int(5, 12), goldenCrease: 1, special: `${cap(rng.pick(['pressed', 'printed', 'tiny', 'antique', 'sparkling']))} ${rng.pick(['bookmark', 'stamp', 'charm', 'ribbon', 'seal', 'pattern card'])} of ${nm}` },
    secrets: [secretOpens.length ? `A hidden fold leads to secret page ${secretOpens.join(', ')}.` : `A hidden area ${rng.pick(['between this page and the next', 'under a lifted flap', 'behind a painted wall', 'inside a hollow fold', 'above the clouds of the page'])} holds the golden crease.`],
    secretOpens,
    requiredFolds: req, grantsFolds: grants,
    exit: { kind: MAJOR_TURNS.has(p.page) ? 'major-turn' : 'turn', turnStyle: tone === 'challenging' || MAJOR_TURNS.has(p.page) ? 'challenge' : rng.pick(['calm', 'calm', 'challenge']), ...unlock },
    music: { scale: ch.scale, tempo: tone === 'challenging' || tone === 'epic' ? rng.int(120, 150) : tone === 'peaceful' || tone === 'cosy' ? rng.int(64, 84) : rng.int(86, 116), instruments: rng.shuffle(ch.instr).slice(0, 2), mood: tone, ambience: `${rng.pick(['paper rustle', 'soft creasing', 'distant page-turns', 'fluttering sheets'])} with ${keyAnimal} calls` },
    visualIdentity: '',
    cinematic: p.page === 1 || (p.page - 1) % 50 === 0 || p.page % 10 === 0 || MAJOR_TURNS.has(p.page),
    secretPage: !!SECRET_PAGES[p.page], secretFrom: SECRET_PAGES[p.page] || null,
    designDepth: 'seed-expanded draft',
  };
}
function tp(t) { return ({ mist: 'in the mist', storm: 'in a storm', overcast: 'under an overcast sky', starlight: 'by starlight', aurora: 'under an aurora', noon: 'at noon', night: 'at night', dawn: 'at dawn', dusk: 'at dusk' })[t] || `in the ${t}`; }
function visual(e) {
  const f = LAYOUTS[e.layout].features;
  return `${cap(e.timeOfDay)} over ${core(e.name)}: ${e.paper.palette[0]} ${e.paper.types[0]} ${f[0].replace(/-/g, ' ')}, ${paper_light(e.timeOfDay)}, framed by ${f[1].replace(/-/g, ' ')}.`;
}
function paper_light(time) {
  return ({ dawn: 'pink light through tissue clouds', morning: 'clear light on crisp creases', noon: 'flat bright light and short cut-paper shadows', afternoon: 'warm side-light on every fold',
    'golden hour': 'long amber shadows from each fold', dusk: 'purple sky of layered sheets', night: 'lantern-lit paper glowing from inside', starlight: 'pin-pricked star sheets overhead',
    overcast: 'soft grey light with no harsh shadows', storm: 'flickering paper lightning', mist: 'tracing-paper mist layers', aurora: 'ribbons of tissue aurora' })[time];
}

// ---- build ----
const taken = new Set();
const built = pages.map((p) => {
  const e = expand(p);
  const h = hand[String(p.page)];
  const out = h ? { ...e, ...h, page: p.page, name: p.name, brief: p.brief, chapter: p.chapter, designDepth: 'hand-authored' } : e;
  // Keep every page's look distinct: if layout + time + main colour + main paper repeats, shift the time of day.
  let k = 0;
  while (taken.has(identityKey(out)) && k < TIMES.length) { out.timeOfDay = TIMES[(TIMES.indexOf(out.timeOfDay) + 1) % TIMES.length]; k++; }
  if (!h) { out.visualIdentity = visual(out); out.description = out.description.replace(/ is seen [^,]+,/, ` is seen ${tp(out.timeOfDay)},`); }
  taken.add(identityKey(out));
  return out;
});
function identityKey(e) { return `${e.layout}|${e.timeOfDay}|${e.paper.palette[0]}|${e.paper.types[0]}`; }
const report = validateCatalogue(built, { folds });
if (!report.ok) { console.error(report.errors.slice(0, 40).join('\n')); console.error(`${report.errors.length} errors`); process.exit(1); }
mkdirSync(join(ROOT, 'data/pages'), { recursive: true });
for (const c of chapters) {
  const list = built.filter((e) => e.chapter === c.n);
  writeFileSync(join(ROOT, `data/pages/ch${String(c.n).padStart(2, '0')}.json`), JSON.stringify({ chapter: c.n, title: c.title, theme: c.theme, pages: list }, null, 1) + '\n');
}
writeFileSync(join(ROOT, 'data/chapters.json'), JSON.stringify({ chapters }, null, 1) + '\n');
console.log(`ok: ${built.length} pages, ${chapters.length} chapters; layouts used: ${Object.keys(report.stats.layouts).length}; warnings: ${report.warnings.length}`);
console.log(JSON.stringify(report.stats));
