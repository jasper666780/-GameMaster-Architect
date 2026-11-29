// Builds gallery.html from page/template.html, data/gallery.json and data/direction.json,
// after checking the catalogue and every image record. Usage: node tools/build-page.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const cat = read('data/catalogue.json'), gallery = read('data/gallery.json'), direction = read('data/direction.json');

// The approved list, exactly as the user gave it.
const APPROVED = {
  'The Whispering Woods': ['Little Acorn Village', 'Mushroom Hollow', 'Crystal Waterfalls', 'Forgotten Temple', 'Breezy Meadow', 'The Hollow Tree'],
  'The Lost Wilds': ['Giant Fern Valley', 'Ancient Nesting Grounds', 'The Vine Bridges', 'Sunken Ruins', 'The Sleeping Giant Tree', 'The Hidden Lagoon'],
  'The Frozen Hours': ['Snowflake Village', 'Frozen Lake', 'Crystal Ice Caves', 'The Windy Peaks', 'The Forgotten Observatory', 'The Frozen Forest'],
  'The Forgotten Sands': ['Golden Dunes', 'Sunstone Oasis', 'Buried City', 'The Glass Canyon', 'Ancient Clockwork Temple', 'The Underground Kingdom'],
  'The Broken Future': ['Overgrown City', 'Skybridge District', 'Abandoned Transit Station', 'The Energy Gardens', 'Broken Time Tower', 'The Research Archives'],
  'The Hidden Laboratory': ['Forgotten Entrance', 'Experiment Chambers', 'The Observation Wing', 'The Corrupted Storage', 'The Underground Facility', 'The Original Experiment Room'],
};
const errors = [];
const names = gallery.biomes.map((b) => b.name);
if (JSON.stringify(names) !== JSON.stringify(Object.keys(APPROVED))) errors.push('biome names or order differ from the approved list');
const uids = new Set();
let count = 0;
for (const b of gallery.biomes) {
  const lv = b.levels.map((l) => l.name);
  if (JSON.stringify(lv) !== JSON.stringify(APPROVED[b.name])) errors.push(`${b.name}: level names differ from the approved list`);
  if (b.images.length < 4 || b.images.length > 6) errors.push(`${b.name}: ${b.images.length} biome images (want 4-6)`);
  if (!direction.biomes[b.id]) errors.push(`${b.name}: no art direction`);
  for (const l of b.levels) {
    if (l.images.length < 2) errors.push(`${l.name}: fewer than 2 images`);
    if (!direction.biomes[b.id]?.levels[l.id]) errors.push(`${l.name}: no level note`);
  }
  for (const im of [...b.images, ...b.levels.flatMap((l) => l.images)]) {
    count++;
    for (const k of ['src', 'inspires', 'title', 'creator', 'creatorUrl', 'sourceUrl', 'license', 'licenseUrl'])
      if (!im[k]) errors.push(`${im.src || '?'}: missing ${k}`);
    if (!fs.existsSync(path.join(root, im.src))) errors.push(`${im.src}: file missing`);
    if (!/^CC (Attribution|Attribution-ShareAlike|0 Public Domain)$/.test(im.license)) errors.push(`${im.src}: licence ${im.license}`);
    if (!/^https:\/\/sketchfab\.com\/3d-models\//.test(im.sourceUrl)) errors.push(`${im.src}: source is not a Sketchfab model page`);
    const uid = im.sourceUrl.slice(-32);
    if (uids.has(uid)) errors.push(`${im.src}: model used twice`);
    uids.add(uid);
  }
}
if (cat.biomes.length !== 6 || cat.biomes.some((b) => b.levels.length !== 6)) errors.push('catalogue is not 6 x 6');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const data = JSON.stringify({ gallery, direction }).replace(/</g, '\\u003c');
const html = fs.readFileSync(path.join(root, 'page/template.html'), 'utf8').replace('/*__DATA__*/null', data);
fs.writeFileSync(path.join(root, 'gallery.html'), html);

// CREDITS.md
let md = '# Credits: Six Biomes Atlas\n\nEvery image is a preview of a 3D model published on Sketchfab, resized to at most 960 px wide. Licences were read from each model\'s Sketchfab record.\n\n| Used for | Model | Creator | Licence |\n|---|---|---|---|\n';
const cell = (s) => String(s).replace(/\|/g, '\\|');
for (const b of gallery.biomes) {
  const row = (im, used) => { md += `| ${cell(used)} | [${cell(im.title)}](${im.sourceUrl}) | [${cell(im.creator)}](${im.creatorUrl}) | [${cell(im.license)}](${im.licenseUrl}) |\n`; };
  b.images.forEach((im) => row(im, b.name));
  b.levels.forEach((l) => l.images.forEach((im) => row(im, `${b.name} / ${l.name}`)));
}
fs.writeFileSync(path.join(root, 'CREDITS.md'), md);
console.log(`ok: 6 biomes, 36 levels, ${count} images, ${uids.size} distinct models; wrote gallery.html (${(html.length / 1024).toFixed(0)} KB) and CREDITS.md`);
