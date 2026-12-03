// Builds public/data/cities.json: the 5,000 most populous places from GeoNames
// (CC BY 4.0, via the all-the-cities npm package). Used for destination suggestions
// and to place trips on the map. Format: [name, countryCode, lat, lon, population].
import { writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const cities = require('all-the-cities');
const top = cities.filter(c => c.population > 0 && /^PPL/.test(c.featureCode || 'PPL')).sort((a, b) => b.population - a.population);
const seen = new Set(); const out = [];
for (const c of top) {
  const key = `${c.name}|${c.country}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const [lon, lat] = c.loc.coordinates;
  out.push([c.name, c.country, Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4, c.population]);
  if (out.length >= 5000) break;
}
await mkdir('public/data', { recursive: true });
await writeFile('public/data/cities.json', JSON.stringify(out));
console.log('cities', out.length, out.slice(0, 3), out.at(-1));
