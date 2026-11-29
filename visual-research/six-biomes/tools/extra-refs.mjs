// Appends extra search results to one slot of data/candidates.json without reordering existing ones.
// Usage: node tools/extra-refs.mjs <slot> "query 1" "query 2" ...
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = path.join(root, 'data/candidates.json');
const cands = JSON.parse(fs.readFileSync(file, 'utf8'));
const [slot, ...queries] = process.argv.slice(2);
const ALLOWED = new Set(['CC Attribution', 'CC Attribution-ShareAlike', 'CC0 Public Domain']);
const BANNED = /zelda|hyrule|animal crossing|minecraft|pokemon|pok[eé]mon|mario|nintendo|fortnite|genshin|ghibli|totoro|sonic|kirby|overwatch|league of legends|warcraft|skyrim|fallout|halo|aperture|half-life|star wars|porg|marvel|disney|pixar|harry potter|hogwarts|breath of the wild|monument valley|roblox|crossy|spongebob|lego|stardew|fan ?art|fanart|recreation|tribute/i;
const list = cands[slot] || (cands[slot] = []);
const have = new Set(list.map((c) => c.uid));
const start = list.length;
for (const q of queries) {
  const url = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`;
  let results = [];
  try { results = JSON.parse(execFileSync('curl', ['-sf', '-m', '30', url], { maxBuffer: 64e6 })).results || []; } catch { console.error('failed', q); }
  for (const r of results) {
    const imgs = (r.thumbnails?.images || []).sort((a, b) => a.width - b.width);
    const at = (w) => (imgs.find((i) => i.width >= w) || imgs[imgs.length - 1])?.url;
    const tags = (r.tags || []).map((t) => t.slug);
    const c = { uid: r.uid, name: r.name, user: r.user?.displayName, username: r.user?.username, profile: r.user?.profileUrl,
      license: r.license?.label, likes: r.likeCount, faces: r.faceCount, staffpick: !!r.staffpickedAt,
      lowpolyTag: tags.some((t) => /low-?poly/.test(t)), tags, thumb: at(256), image: at(720), image1024: at(1024), query: q };
    if (have.has(c.uid) || !ALLOWED.has(c.license) || !c.image || c.faces > 400000) continue;
    if (BANNED.test(`${c.name} ${tags.join(' ')} ${r.description || ''}`)) continue;
    have.add(c.uid); list.push(c);
  }
}
// keep at most 24 new ones, low-poly tagged first
const fresh = list.splice(start).sort((a, b) => (b.lowpolyTag - a.lowpolyTag) || (b.likes - a.likes)).slice(0, 24);
list.push(...fresh);
fs.writeFileSync(file, JSON.stringify(cands, null, 1));
console.log(slot, 'new from index', start, 'count', fresh.length);
