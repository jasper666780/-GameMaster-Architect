// Great-circle ("direct") distances. Labelled as direct distance in the UI: no road
// routing exists in Phase 1.
const R = 6371.0088;
export function haversineKm(a, b) {
  const toRad = x => x * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const KM_PER_MILE = 1.609344;
export function kmToMiles(km) { return km / KM_PER_MILE; }
export function hasCoords(p) { return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180; }
export function formatDistance(km, units, locale = 'en') {
  const v = units === 'imperial' ? kmToMiles(km) : km;
  const unit = units === 'imperial' ? 'mile' : 'kilometer';
  const digits = v < 10 ? 1 : 0;
  try { return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: digits }).format(v); }
  catch { return `${v.toFixed(digits)} ${units === 'imperial' ? 'mi' : 'km'}`; }
}
/** Rough urban transfer estimate (minutes) — always presented as an estimate. */
export function estimateTransferMinutes(km) { return Math.round(10 + (km / 25) * 60); }
