// Destination catalogue + city gazetteer, fetched from files bundled beside the page.
// Real loading/error states: the UI shows skeletons while loading and Retry on failure.
import { getState, setState } from '../state/store.js';

let catalogPromise = null;
export function loadCatalog({ force = false } = {}) {
  const cur = getState().catalog;
  if (!force && cur?.status === 'ready') return Promise.resolve(cur.items);
  if (!force && catalogPromise) return catalogPromise;
  setState(s => ({ ...s, catalog: { status: 'loading', items: s.catalog?.items || [] } }));
  catalogPromise = fetch('data/destinations.json')
    .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(items => {
      if (!Array.isArray(items)) throw new Error('shape');
      setState(s => ({ ...s, catalog: { status: 'ready', items } }));
      return items;
    })
    .catch(e => { catalogPromise = null; setState(s => ({ ...s, catalog: { status: 'error', items: [] } })); throw e; });
  return catalogPromise;
}
export const catalogById = id => (getState().catalog?.items || []).find(d => d.id === id);

let citiesPromise = null;
/** [name, cc, lat, lon, population][] — loaded on first use (destination search). */
export function loadCities() {
  if (!citiesPromise) {
    citiesPromise = fetch('data/cities.json').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch(e => { citiesPromise = null; throw e; });
  }
  return citiesPromise;
}
/** Accent- and case-insensitive key for searching. */
export function fold(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
