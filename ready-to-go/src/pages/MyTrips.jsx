import { useMemo, useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { TripCard } from '../components/TripCard.jsx';
import { PageHeader, Segmented, SkeletonCards, EmptyState, LinkButton, Button } from '../components/ui.jsx';
import { filterTrips, sortTrips, tripStatus } from '../domain/trips.js';
import { collator } from '../i18n/format.js';
import { deleteTrip } from '../state/actions.js';
import { confirmDialog, toast } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { navigate } from '../app/router.js';
import { loadSamples } from '../state/samples.js';

// Filter + sort survive navigation within this visit (and per-viewer in this browser).
const PREF_KEY = 'rtg:trips-view';
function loadPref() { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } }
function savePref(v) { try { localStorage.setItem(PREF_KEY, JSON.stringify(v)); } catch { /* optional */ } }

export function MyTrips() {
  const t = useT();
  return (
    <div class="page">
      <div class="page-inner">
        <PageHeader title={t('trips.title')} subtitle={t('trips.subtitle')}
          actions={<LinkButton href="#create" variant="primary" icon="plus" onClick={e => { e.preventDefault(); navigate('#create'); }}>{t('nav.create')}</LinkButton>} />
        <DataGate skeleton={<SkeletonCards count={6} />}>{() => <TripsList />}</DataGate>
      </div>
    </div>
  );
}

function TripsList() {
  const t = useT();
  const tripsMap = useStore(s => ({ v: s.trips })).v;
  const lang = useStore(s => ({ v: s.ui.lang })).v;
  const pref = loadPref();
  const [filter, setFilter] = useState(['all', 'upcoming', 'in_progress', 'completed'].includes(pref.filter) ? pref.filter : 'all');
  const [sort, setSort] = useState(['newest', 'oldest', 'departure', 'destination'].includes(pref.sort) ? pref.sort : 'newest');
  const [busySample, setBusySample] = useState(false);
  const trips = useMemo(() => Object.values(tripsMap), [tripsMap]);
  const now = new Date();
  const counts = useMemo(() => {
    const c = { all: trips.length, upcoming: 0, in_progress: 0, completed: 0 };
    for (const tr of trips) c[tripStatus(tr, now)]++;
    return c;
  }, [trips]);
  const shown = useMemo(() => sortTrips(filterTrips(trips, filter, now), sort, collator()), [trips, filter, sort, lang]);
  const setF = v => { setFilter(v); savePref({ filter: v, sort }); };
  const setS = v => { setSort(v); savePref({ filter, sort: v }); };

  const onDelete = async trip => {
    const ok = await confirmDialog({ title: t('trips.deleteTitle', { name: trip.destination?.name }), body: t('trips.deleteBody'), confirmLabel: t('trips.deleteConfirm') });
    if (!ok) return;
    try { await deleteTrip(trip.id); toast(t('trips.deleted', { name: trip.destination?.name })); }
    catch (e) { toast(`${t('trips.deleteFailed')} ${storageErrorText(e)}`, 'error'); }
  };

  if (!trips.length) {
    return (
      <div class="card welcome-card">
        <EmptyState icon="suitcase" title={t('trips.emptyTitle')} body={t('trips.emptyBody')}>
          <LinkButton href="#create" variant="primary" icon="plus" onClick={e => { e.preventDefault(); navigate('#create'); }}>{t('home.createFirst')}</LinkButton>
          <Button variant="ghost" busy={busySample} onClick={async () => { setBusySample(true); try { await loadSamples(); toast(t('samples.loaded')); } catch (e) { toast(storageErrorText(e), 'error'); } finally { setBusySample(false); } }}>{t('samples.load')}</Button>
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      <div class="toolbar" role="region" aria-label={t('trips.controls')}>
        <Segmented name="trip-filter" label={t('trips.filterLabel')} value={filter} onChange={setF} idPrefix="filter"
          options={['all', 'upcoming', 'in_progress', 'completed'].map(v => ({ value: v, label: t(v === 'all' ? 'trips.all' : `status.${v}`), count: counts[v] }))} />
        <div class="toolbar-sort">
          <label for="trip-sort" class="toolbar-label">{t('trips.sortLabel')}</label>
          <select id="trip-sort" class="input input-sm" value={sort} onChange={e => setS(e.currentTarget.value)}>
            {['newest', 'oldest', 'departure', 'destination'].map(v => <option key={v} value={v}>{t(`trips.sort.${v}`)}</option>)}
          </select>
        </div>
      </div>
      <p class="result-count" role="status" aria-live="polite">{t('trips.showing', { count: shown.length, n: shown.length })}</p>
      {shown.length ? (
        <div class="grid-cards" data-testid="trip-grid">{shown.map(tr => <TripCard key={tr.id} trip={tr} onDelete={onDelete} now={now} level={2} />)}</div>
      ) : (
        <div class="card">
          <EmptyState icon="search" title={t('trips.noMatchTitle')} body={t('trips.noMatchBody', { filter: t(`status.${filter}`) })}>
            <Button variant="secondary" onClick={() => setF('all')}>{t('trips.clearFilter')}</Button>
          </EmptyState>
        </div>
      )}
    </>
  );
}
