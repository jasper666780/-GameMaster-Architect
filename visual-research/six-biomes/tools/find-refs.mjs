// Searches Sketchfab for Creative Commons low-poly models for every biome and mini-level.
// Writes data/candidates.json. Usage: node tools/find-refs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cat = JSON.parse(fs.readFileSync(path.join(root, 'data/catalogue.json'), 'utf8'));
const ALLOWED = new Set(['CC Attribution', 'CC Attribution-ShareAlike', 'CC0 Public Domain']);
// Fan recreations of existing games are excluded.
const BANNED = /zelda|hyrule|animal crossing|minecraft|pokemon|pok[eé]mon|mario|nintendo|fortnite|genshin|ghibli|totoro|sonic|kirby|overwatch|league of legends|world of warcraft|warcraft|skyrim|fallout|halo|portal 2|aperture|half-life|star wars|marvel|disney|pixar|harry potter|hogwarts|journey game|breath of the wild|tears of the kingdom|monument valley|roblox|crossy|spongebob|lego|fan ?art|fanart|recreation|tribute/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(q) {
  const url = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`;
  for (let i = 0; i < 4; i++) {
    try { // curl honours the session's HTTPS proxy; node's fetch does not
      const body = execFileSync('curl', ['-sf', '-m', '30', url], { maxBuffer: 64e6 }).toString();
      return JSON.parse(body).results || [];
    } catch { await sleep(2000 * (i + 1)); }
  }
  console.error('failed', q);
  return [];
}

function pick(r) {
  const imgs = (r.thumbnails?.images || []).sort((a, b) => a.width - b.width);
  const at = (w) => (imgs.find((i) => i.width >= w) || imgs[imgs.length - 1])?.url;
  const tags = (r.tags || []).map((t) => t.slug);
  return {
    uid: r.uid, name: r.name, user: r.user?.displayName, username: r.user?.username, profile: r.user?.profileUrl,
    license: r.license?.label, likes: r.likeCount, faces: r.faceCount, staffpick: !!r.staffpickedAt,
    lowpolyTag: tags.some((t) => /low-?poly/.test(t)), tags, thumb: at(256), image: at(720), image1024: at(1024),
  };
}

const out = {};
for (const b of cat.biomes) {
  const slots = [{ key: b.id, queries: b.queries }, ...b.levels.map((l) => ({ key: `${b.id}/${l.id}`, queries: l.queries }))];
  for (const s of slots) {
    const seen = new Map();
    for (const q of s.queries) {
      for (const r of await search(q)) {
        const c = pick(r);
        if (!ALLOWED.has(c.license) || !c.image) continue;
        if (BANNED.test(`${c.name} ${c.tags.join(' ')} ${r.description || ''}`)) continue;
        if (c.faces > 400000) continue; // too dense to read as low-poly
        if (!seen.has(c.uid)) seen.set(c.uid, { ...c, query: q });
      }
      await sleep(250);
    }
    // low-poly tagged and well-liked first
    out[s.key] = [...seen.values()].sort((a, b) => (b.lowpolyTag - a.lowpolyTag) || (b.staffpick - a.staffpick) || (b.likes - a.likes)).slice(0, 40);
    console.log(s.key, out[s.key].length);
  }
}
fs.writeFileSync(path.join(root, 'data/candidates.json'), JSON.stringify(out, null, 1));
