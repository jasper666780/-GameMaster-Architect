// Writes src/i18n/locales/<lang>.json from the sources in build/i18n/.
import { writeFile, readdir } from 'node:fs/promises';
import { en } from './en.src.mjs';
import { destEn } from './dest.en.mjs';

const out = { ...en };
for (const [id, [tag, about]] of Object.entries(destEn)) { out[`dest.${id}.tagline`] = tag; out[`dest.${id}.about`] = about; }
await writeFile(new URL('../../src/i18n/locales/en.json', import.meta.url), JSON.stringify(out, null, 1));
console.log('en.json', Object.keys(out).length, 'keys');
// Other languages: build/i18n/<lang>.mjs exports { ui, dest } with the same keys.
for (const f of await readdir(new URL('.', import.meta.url))) {
  const m = /^([a-z]{2})\.mjs$/.exec(f);
  if (!m) continue;
  const { ui, dest } = await import(new URL(f, import.meta.url));
  const o = { ...ui };
  // Languages whose CLDR "many" form (used only for very large round numbers) reads like "other".
  if (['fr', 'es', 'pt', 'it'].includes(m[1])) for (const k of Object.keys(o)) if (k.endsWith('_other')) { const b = k.slice(0, -6); if (!(b + '_many' in o)) o[b + '_many'] = o[k]; }
  for (const [id, [tag, about]] of Object.entries(dest || {})) { o[`dest.${id}.tagline`] = tag; o[`dest.${id}.about`] = about; }
  await writeFile(new URL(`../../src/i18n/locales/${m[1]}.json`, import.meta.url), JSON.stringify(o, null, 1));
  const missing = Object.keys(out).filter(k => !(k in o) && !/_(one|other|zero|two|few|many)$/.test(k));
  const extra = Object.keys(o).filter(k => !(k in out) && !/_(zero|two|few|many|one|other)$/.test(k));
  console.log(`${m[1]}.json`, Object.keys(o).length, 'keys', missing.length ? `MISSING ${missing.length}: ${missing.slice(0, 12).join(', ')}` : '', extra.length ? `EXTRA: ${extra.slice(0, 8).join(', ')}` : '');
}
