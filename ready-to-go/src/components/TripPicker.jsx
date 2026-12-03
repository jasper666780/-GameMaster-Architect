// Used by Itinerary / Budget / Maps when no trip is chosen: picks the most relevant
// trip (in progress, then soonest upcoming, then most recent) or offers to create one.
import { useEffect, useMemo } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { EmptyState, LinkButton } from './ui.jsx';
import { tripStatus, sortTrips } from '../domain/trips.js';
import { navigate } from '../app/router.js';

export function bestTrip(trips, now = new Date()) {
  const list = Object.values(trips);
  const prog = list.filter(t => tripStatus(t, now) === 'in_progress');
  if (prog.length) return prog[0];
  const up = sortTrips(list.filter(t => tripStatus(t, now) === 'upcoming'), 'departure');
  if (up.length) return up[0];
  return sortTrips(list, 'newest')[0] || null;
}
export function AutoPickTrip({ section, title }) {
  const t = useT();
  const trips = useStore(s => ({ v: s.trips })).v;
  const best = useMemo(() => bestTrip(trips), [trips]);
  useEffect(() => { if (best) navigate(`#${section}-${best.id}`, { replace: true }); }, [best?.id]);
  if (best) return null;
  return (
    <div class="card">
      <EmptyState icon={section === 'budget' ? 'wallet' : section === 'maps' ? 'map' : 'route'} title={t(`${section}.noTripsTitle`)} body={t(`${section}.noTripsBody`)}>
        <LinkButton href="#create" variant="primary" icon="plus" onClick={e => { e.preventDefault(); navigate('#create'); }}>{t('home.createFirst')}</LinkButton>
      </EmptyState>
    </div>
  );
}
export function TripSelect({ section, value, label }) {
  const t = useT();
  const trips = useStore(s => ({ v: s.trips })).v;
  const list = useMemo(() => sortTrips(Object.values(trips), 'departure'), [trips]);
  if (list.length < 2) return null;
  return (
    <div class="trip-select">
      <label for={`${section}-trip`} class="toolbar-label">{label || t('trip.chooseTrip')}</label>
      <select id={`${section}-trip`} class="input input-sm" value={value} onChange={e => navigate(`#${section}-${e.currentTarget.value}`, { replace: true })}>
        {list.map(tr => <option key={tr.id} value={tr.id}>{tr.destination?.name}</option>)}
      </select>
    </div>
  );
}
