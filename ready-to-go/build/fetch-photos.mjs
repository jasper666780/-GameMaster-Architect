// Photo pipeline (build time only; needs commons.wikimedia.org + upload.wikimedia.org).
//   node build/fetch-photos.mjs candidates   -> .cache/photos/candidates.json + contact sheets to review
//   node build/fetch-photos.mjs finalize     -> public/img/dest/*.webp + public/data/destinations.json + public/credits.json
// Only CC0, public-domain, CC BY and CC BY-SA images are accepted (no NC/ND, no restrictions).
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DESTINATIONS } from './destinations.src.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, '.cache/photos');
const UA = 'ReadyToGoAssetBuild/1.0 (offline travel-app asset build; contact via repository)';
const API = 'https://commons.wikimedia.org/w/api.php';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const viaUpload = u => String(u).replace('://thumb.wikimedia.org/', '://upload.wikimedia.org/').split('?')[0];
async function get(url, as = 'json', tries = 4) {
  if (as !== 'json') url = viaUpload(url);
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { 'user-agent': UA } });
    if (res.ok) return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
    if (res.status === 429 || res.status >= 500) { await sleep(1500 * (i + 1)); continue; }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up ${url}`);
}

const strip = h => String(h || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
function licenceOk(m) {
  const lic = (m.License?.value || '').toLowerCase();
  const short = m.LicenseShortName?.value || '';
  if (/nc|nd/.test(lic.replace(/^cc-by(-sa)?-[\d.]+.*$/, 'ok')) && !/^(cc0|pd)/.test(lic)) return false;
  if (!(/^cc0/.test(lic) || /^pd/.test(lic) || /^cc-by-[\d.]/.test(lic) || /^cc-by-sa-[\d.]/.test(lic) || /^public domain/i.test(short))) return false;
  if (strip(m.Restrictions?.value)) return false;
  return true;
}

async function search(q, scope) {
  const sr = scope === 'qi' ? `${q} incategory:Quality_images filetype:bitmap`
    : scope === 'fp' ? `${q} incategory:Featured_pictures_on_Wikimedia_Commons filetype:bitmap`
    : `${q} filetype:bitmap`;
  const p = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: sr, gsrnamespace: '6', gsrlimit: '12', prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime', iiurlwidth: '500' });
  const j = await (typeof getPatient === 'function' ? getPatient(`${API}?${p}`) : get(`${API}?${p}`));
  const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
  return pages.map(pg => ({ title: pg.title, ...pg.imageinfo?.[0] })).filter(x => x.url);
}

async function candidates() {
  await mkdir(cache, { recursive: true });
  const out = {};
  for (const d of DESTINATIONS) {
    const seen = new Set(); const list = [];
    for (const scope of ['qi', 'fp', 'any']) {
      for (const q of d.q) {
        if (list.length >= 6) break;
        let res = [];
        try { res = await search(q, scope); } catch (e) { console.warn('search failed', d.id, q, e.message); }
        for (const r of res) {
          if (list.length >= 6 || seen.has(r.title)) continue;
          const ratio = r.width / r.height;
          if (!/jpeg|png|webp/.test(r.mime || '') || r.width < 1600 || ratio < 1.25 || ratio > 2.4) continue;
          if (!licenceOk(r.extmetadata || {})) continue;
          seen.add(r.title);
          list.push({ title: r.title, width: r.width, height: r.height, thumb: r.thumburl, page: r.descriptionurl, scope,
            artist: strip(r.extmetadata.Artist?.value) || 'Unknown', licence: r.extmetadata.LicenseShortName?.value, licenceUrl: r.extmetadata.LicenseUrl?.value || '' });
        }
        await sleep(250);
      }
      if (list.length >= 6) break;
    }
    out[d.id] = list;
    console.log(d.id, list.length, list.map(c => c.scope).join(','));
  }
  await writeFile(join(cache, 'candidates.json'), JSON.stringify(out, null, 1));
  // Contact sheets: 4 destinations per sheet, 6 candidates per row.
  const W = 300, H = 190, L = 26;
  const ids = Object.keys(out);
  for (let s = 0; s * 4 < ids.length; s++) {
    const group = ids.slice(s * 4, s * 4 + 4);
    const comps = [];
    for (let r = 0; r < group.length; r++) {
      const id = group[r];
      comps.push({ input: Buffer.from(`<svg width="${W * 6}" height="${L}"><rect width="100%" height="100%" fill="#14213d"/><text x="8" y="19" font-size="17" font-family="sans-serif" fill="#fff">${id}</text></svg>`), top: r * (H + L), left: 0 });
      for (let c = 0; c < out[id].length; c++) {
        const cand = out[id][c];
        const file = join(cache, `${id}-${c}.jpg`);
        if (!existsSync(file)) { try { await writeFile(file, await get(cand.thumb, 'buf')); } catch (e) { console.warn('thumb', id, c, e.message); continue; } await sleep(150); }
        const img = await sharp(file).resize(W, H, { fit: 'cover' }).toBuffer();
        comps.push({ input: img, top: r * (H + L) + L, left: c * W });
        comps.push({ input: Buffer.from(`<svg width="34" height="28"><rect width="34" height="28" fill="#000a"/><text x="10" y="21" font-size="20" font-family="sans-serif" fill="#ffd56b">${c}</text></svg>`), top: r * (H + L) + L, left: c * W });
      }
    }
    await sharp({ create: { width: W * 6, height: group.length * (H + L), channels: 3, background: '#333' } }).composite(comps).jpeg({ quality: 78 }).toFile(join(cache, `sheet-${s}.jpg`));
  }
  console.log('contact sheets written to', cache);
}

async function getPatient(url, as = 'json', tries = 7) {
  for (let i = 1; i <= tries; i++) {
    const res = await fetch(as === 'json' ? url : viaUpload(url), { headers: { 'user-agent': UA } });
    if (res.ok) return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
    const wait = Number(res.headers.get('retry-after')) * 1000 || 15000 * i;
    console.log(`  ${res.status}, waiting ${Math.round(wait / 1000)}s`);
    await sleep(wait);
  }
  throw new Error('gave up ' + url);
}
async function finalize() {
  const cands = JSON.parse(await readFile(join(cache, 'candidates.json'), 'utf8'));
  const picks = JSON.parse(await readFile(join(root, 'build/photo-picks.json'), 'utf8'));
  const imgDir = join(root, 'public/img/dest');
  await mkdir(imgDir, { recursive: true });
  await mkdir(join(root, 'public/data'), { recursive: true });
  const credits = []; const dests = [];
  for (const d of DESTINATIONS) {
    const metaFile = join(cache, `meta-${d.id}.json`);
    let meta = existsSync(metaFile) ? JSON.parse(await readFile(metaFile, 'utf8')) : null;
    const big = join(cache, `${d.id}-full.jpg`);
    if (!meta || !existsSync(big)) {
      const pick = picks[d.id];
      let title = typeof pick === 'number' ? cands[d.id][pick].title : pick?.title;
      if (!title && pick?.search) {
        const results = await search(pick.search, 'any');
        const ok = results.find(r => r.width >= 1600 && r.width / r.height >= 1.25 && r.width / r.height <= 2.4 && licenceOk(r.extmetadata || {}));
        if (!ok) throw new Error('no usable search result for ' + d.id);
        title = ok.title;
      }
      const p = new URLSearchParams({ action: 'query', format: 'json', titles: title, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1920' });
      const j = await getPatient(`${API}?${p}`);
      const info = Object.values(j.query.pages)[0].imageinfo[0];
      const m = info.extmetadata || {};
      if (!licenceOk(m)) throw new Error('licence not allowed for ' + d.id + ': ' + m.LicenseShortName?.value);
      const https = u => (/^https:\/\//.test(u || '') ? u : '');
      meta = { title, artist: strip(m.Artist?.value) || 'Unknown', licence: m.LicenseShortName?.value || '', licenceUrl: https(m.LicenseUrl?.value), source: https(info.descriptionurl), thumb: info.thumburl };
      let buf;
      try { buf = await getPatient(info.thumburl, 'buf', 3); }
      catch { console.log('  falling back to 1280px for', d.id); buf = await getPatient(info.thumburl.replace('/1920px-', '/1280px-'), 'buf', 6); }
      await writeFile(big, buf);
      await writeFile(metaFile, JSON.stringify(meta));
      console.log('downloaded', d.id, meta.licence, meta.artist.slice(0, 40));
      await sleep(3000);
    }
    const crop = picks[d.id]?.crop || 'attention';
    const position = crop === 'attention' ? sharp.strategy.attention : crop;
    const hero = await sharp(big).rotate().resize(1600, 900, { fit: 'cover', position }).webp({ quality: 70 }).toBuffer();
    const card = await sharp(big).rotate().resize(640, 420, { fit: 'cover', position }).webp({ quality: 68 }).toBuffer();
    await writeFile(join(imgDir, `${d.id}.webp`), hero);
    await writeFile(join(imgDir, `${d.id}-card.webp`), card);
    const { dominant } = await sharp(card).stats();
    const color = '#' + [dominant.r, dominant.g, dominant.b].map(v => v.toString(16).padStart(2, '0')).join('');
    const credit = { artist: meta.artist.slice(0, 120), licence: meta.licence, licenceUrl: meta.licenceUrl, source: meta.source, title: meta.title.replace(/^File:/, ''), changes: 'Cropped and resized' };
    credits.push({ id: d.id, ...credit });
    const { q, ...rest } = d;
    dests.push({ ...rest, image: { hero: `img/dest/${d.id}.webp`, card: `img/dest/${d.id}-card.webp`, color, credit } });
  }
  await writeFile(join(root, 'public/data/destinations.json'), JSON.stringify(dests));
  await writeFile(join(root, 'public/credits.json'), JSON.stringify(credits, null, 1));
  console.log('FINALIZED', dests.length);
}
async function sheets() {
  const out = JSON.parse(await readFile(join(cache, 'candidates.json'), 'utf8'));
  const W = 300, H = 190, L = 26, ids = Object.keys(out);
  for (let s = 0; s * 4 < ids.length; s++) {
    const group = ids.slice(s * 4, s * 4 + 4); const comps = [];
    for (let r = 0; r < group.length; r++) {
      const id = group[r];
      comps.push({ input: Buffer.from(`<svg width="${W * 6}" height="${L}"><rect width="100%" height="100%" fill="#14213d"/><text x="8" y="19" font-size="17" font-family="sans-serif" fill="#fff">${id}</text></svg>`), top: r * (H + L), left: 0 });
      for (let c = 0; c < out[id].length; c++) {
        const file = join(cache, `${id}-${c}.jpg`);
        if (!existsSync(file)) continue;
        comps.push({ input: await sharp(file).resize(W, H, { fit: 'cover' }).toBuffer(), top: r * (H + L) + L, left: c * W });
        comps.push({ input: Buffer.from(`<svg width="34" height="28"><rect width="34" height="28" fill="#000a"/><text x="10" y="21" font-size="20" font-family="sans-serif" fill="#ffd56b">${c}</text></svg>`), top: r * (H + L) + L, left: c * W });
      }
    }
    await sharp({ create: { width: W * 6, height: group.length * (H + L), channels: 3, background: '#333' } }).composite(comps).jpeg({ quality: 78 }).toFile(join(cache, `sheet-${s}.jpg`));
  }
}
const mode = process.argv[2];
if (mode === 'sheets') await sheets();
else if (mode === 'candidates') await candidates();
else if (mode === 'finalize') await finalize();
else console.log('usage: node build/fetch-photos.mjs candidates|finalize');
