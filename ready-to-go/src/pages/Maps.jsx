import { useEffect, useMemo, useState, useLayoutEffect } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { WorldMap } from '../components/WorldMap.jsx';
import { TripNotFound } from './TripDetails.jsx';
import { PageHeader, Notice, Button, LinkButton, Skeleton, EmptyState, ChipGroup } from '../components/ui.jsx';
import { Icon, ACTIVITY_ICON } from '../components/Icon.jsx';
import { loadCatalog } from '../data/catalog.js';
import { itineraryDays, groupByDay } from '../domain/itinerary.js';
import { hasCoords, haversineKm } from '../domain/geo.js';
import { isDayTrip, sortTrips } from '../domain/trips.js';
import { saveActivities, saveTrip } from '../state/actions.js';
import { toast } from '../state/ui.js';
import { storageErrorText, catalogFor } from '../state/selectors.js';
import { regionName, formatTime, formatDate, distance, number } from '../i18n/format.js';
import { navigate } from '../app/router.js';
import { tripDatesText } from '../components/TripCard.jsx';

const go = h => e => { e.preventDefault(); navigate(h); };
const DAY_TONES = ['navy', 'gold', 'teal', 'plum', 'rust', 'green', 'blue'];

export function Maps({ params }) {
  const t = useT();
  return (
    <div class="page page-maps">
      <DataGate skeleton={<div class="page-inner"><PageHeader title={t('map.title')} /><Skeleton h={480} r="16px" /></div>}>
        {() => <MapsInner id={params.id} />}
      </DataGate>
    </div>
  );
}

function MapsInner({ id }) {
  const t = useT();
  const tripsMap = useStore(s => ({ v: s.trips })).v;
  const itins = useStore(s => ({ v: s.itins })).v;
  const settings = useStore(s => ({ v: s.settings })).v;
  const catalog = useStore(s => ({ v: s.catalog })).v;
  const trip = id ? tripsMap[id] : null;
  const acts = (id && itins[id]) || [];
  const [layers, setLayers] = useState(['trips', 'stops', 'destinations']);
  const [day, setDay] = useState('all');
  const [selected, setSelected] = useState(null);
  const [pin, setPin] = useState(null); // {kind:'activity'|'trip', id, name}
  const [busy, setBusy] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  useEffect(() => { loadCatalog().catch(() => {}); }, []);
  useEffect(() => {
    let f = null; try { f = sessionStorage.getItem('rtg:map-focus'); sessionStorage.removeItem('rtg:map-focus'); } catch { /* optional */ }
    if (f) { setSelected(`d-${f}`); setFocusKey(k => k + 1); }
  }, []);
  // A layout effect, so Esc works from the moment pin mode is shown (an effect would attach after paint).
  useLayoutEffect(() => {
    if (!pin) return undefined;
    const k = e => { if (e.key === 'Escape') setPin(null); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [pin]);
  if (id && !trip) return <TripNotFound />;

  const trips = sortTrips(Object.values(tripsMap), 'departure');
  const days = trip ? itineraryDays(trip) : [];
  const grouped = trip ? groupByDay(acts, days) : { days: [], outside: [] };
  const shownDays = grouped.days.filter(d => day === 'all' || d.date === day);
  const markers = [];
  const routes = [];
  const focusDest = selected?.startsWith('d-') ? selected.slice(2) : null;
  if (layers.includes('destinations') && catalog.status === 'ready') for (const d of catalog.items) markers.push({ id: `d-${d.id}`, kind: 'dest', lat: d.lat, lon: d.lon, label: `${d.city}, ${regionName(d.cc)}`, fit: !trip && focusDest === d.id, data: { type: 'dest', d } });
  if (layers.includes('trips')) for (const tr of trips) {
    const c = hasCoords(tr.destination) ? tr.destination : (catalogFor(tr, catalog.items) ? { lat: catalogFor(tr, catalog.items).lat, lon: catalogFor(tr, catalog.items).lon } : null);
    if (c) markers.push({ id: `t-${tr.id}`, kind: 'trip', lat: c.lat, lon: c.lon, label: tr.destination.name, fit: trip ? tr.id === trip.id && !acts.some(a => hasCoords(a.location)) : !focusDest, data: { type: 'trip', trip: tr } });
  }
  const stopList = [];
  if (trip && layers.includes('stops')) {
    shownDays.forEach(d => {
      const di = grouped.days.indexOf(d);
      const pts = d.items.filter(a => hasCoords(a.location));
      pts.forEach((a, k) => {
        const num = k + 1;
        markers.push({ id: `a-${a.id}`, kind: 'stop', num, lat: a.location.lat, lon: a.location.lon, label: `${num}. ${a.name} (${t('itinerary.dayN', { n: di + 1 })})`, fit: true, data: { type: 'stop', a, di, num, next: pts[k + 1] } });
        stopList.push({ a, di, num, next: pts[k + 1] });
      });
      if (pts.length > 1) routes.push({ id: d.date, tone: DAY_TONES[di % DAY_TONES.length], coords: pts.map(a => [a.location.lon, a.location.lat]) });
    });
  }
  const missing = trip ? acts.filter(a => !hasCoords(a.location)) : [];
  const tripMissing = trip && !hasCoords(trip.destination) && !catalogFor(trip, catalog.items);
  const sel = markers.find(m => m.id === selected);
  const fitKey = `${id || 'all'}:${day}:${focusKey}:${layers.join()}:${catalog.status}`;

  const doPin = async ll => {
    if (!pin || busy) return;
    setBusy(true);
    try {
      if (pin.kind === 'activity') {
        const next = acts.map(a => (a.id === pin.id ? { ...a, location: { ...(a.location || {}), name: a.location?.name || '', lat: ll.lat, lon: ll.lon } } : a));
        await saveActivities(trip.id, next, { activityId: pin.id, pinned: true });
        setSelected(`a-${pin.id}`);
      } else {
        await saveTrip({ ...trip, destination: { ...trip.destination, lat: ll.lat, lon: ll.lon } });
        setSelected(`t-${trip.id}`);
      }
      toast(t('map.pinned', { name: pin.name, lat: number(ll.lat, { maximumFractionDigits: 3 }), lon: number(ll.lon, { maximumFractionDigits: 3 }) }));
      setPin(null);
    } catch (e) { toast(`${t('map.pinFailed')} ${storageErrorText(e)}`, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div class="page-inner">
      <PageHeader title={t('map.title')} subtitle={trip ? <><bdi>{trip.destination.name}</bdi> · {tripDatesText(trip, settings)}</> : t('map.subtitle')}
        actions={trips.length > 0 && (
          <div class="trip-select">
            <label for="maps-trip" class="toolbar-label">{t('trip.chooseTrip')}</label>
            <select id="maps-trip" class="input input-sm" value={id || ''} onChange={e => navigate(e.currentTarget.value ? `#maps-${e.currentTarget.value}` : '#maps', { replace: true })}>
              <option value="">{t('map.allTrips')}</option>
              {trips.map(tr => <option key={tr.id} value={tr.id}>{tr.destination.name}</option>)}
            </select>
          </div>
        )} />
      <Notice tone="info" icon="info" title={t('map.limitTitle')}>{t('map.limitBody')}</Notice>
      <div class="map-toolbar">
        <ChipGroup label={t('map.layers')} options={[{ value: 'trips', label: t('map.layerTrips') }, ...(trip ? [{ value: 'stops', label: t('map.layerStops') }] : []), { value: 'destinations', label: t('map.layerDestinations') }]} values={layers} onToggle={v => setLayers(l => (l.includes(v) ? l.filter(x => x !== v) : [...l, v]))} idPrefix="layer" />
        {trip && !isDayTrip(trip) && days.length > 1 && (
          <div class="field field-inline"><label class="field-label" for="map-day">{t('itinerary.day')}</label>
            <select id="map-day" class="input input-sm" value={day} onChange={e => setDay(e.currentTarget.value)}>
              <option value="all">{t('map.allDays')}</option>
              {days.map((d, i) => <option key={d} value={d}>{t('itinerary.dayN', { n: i + 1 })} · {formatDate(d, settings, 'short')}</option>)}
            </select>
          </div>
        )}
      </div>
      {pin && <Notice tone="warn" icon="pin" title={t('map.pinTitle', { name: pin.name })} actions={<Button size="sm" variant="ghost" onClick={() => setPin(null)}>{t('actions.cancel')}</Button>}>{t('map.pinBody')}</Notice>}
      <div class="maps-layout">
        <WorldMap markers={markers} routes={routes} selectedId={selected} onSelect={setSelected} pinMode={!!pin} onPin={doPin} fitKey={fitKey} label={t('map.aria')} />
        <aside class="map-panel card" aria-label={t('map.panel')}>
          {sel ? <MarkerDetails m={sel} t={t} settings={settings} onClose={() => setSelected(null)} /> : <p class="muted-text map-hint"><Icon name="pin" size={16} />{t('map.selectHint')}</p>}
          {trip && (
            <div class="map-stops">
              <h2 class="mini-title">{t('map.itineraryStops')}</h2>
              {stopList.length ? (
                <ol class="stop-list">
                  {stopList.map(s => (
                    <li key={s.a.id}><button type="button" class={`stop-btn${selected === `a-${s.a.id}` ? ' is-on' : ''}`} onClick={() => setSelected(`a-${s.a.id}`)} data-stop={s.a.id}>
                      <span class={`stop-num tone-${DAY_TONES[s.di % DAY_TONES.length]}`}>{s.num}</span>
                      <span class="stop-text"><bdi>{s.a.name}</bdi><span class="muted-text">{t('itinerary.dayN', { n: s.di + 1 })}{s.a.startTime ? ` · ${formatTime(s.a.startTime, settings)}` : ''}</span></span>
                      {s.next && <span class="stop-dist" title={t('map.directDistance')}>{distance(haversineKm(s.a.location, s.next.location), settings.units)}</span>}
                    </button></li>
                  ))}
                </ol>
              ) : <EmptyState icon="map" title={t('map.noStopsTitle')} body={acts.length ? t('map.noStopsBody') : t('map.noActivitiesBody')}>{!acts.length && <LinkButton href={`#itinerary-${trip.id}`} variant="secondary" icon="plus" onClick={go(`#itinerary-${trip.id}`)}>{t('trip.planItinerary')}</LinkButton>}</EmptyState>}
              {(missing.length > 0 || tripMissing) && (
                <div class="pin-list">
                  <h3 class="mini-title">{t('map.withoutCoords')}</h3>
                  <ul>
                    {tripMissing && <li><bdi>{trip.destination.name}</bdi><Button size="sm" variant="secondary" icon="pin" onClick={() => setPin({ kind: 'trip', id: trip.id, name: trip.destination.name })}>{t('map.pinIt')}</Button></li>}
                    {missing.map(a => <li key={a.id}><bdi>{a.name}</bdi><Button size="sm" variant="secondary" icon="pin" onClick={() => setPin({ kind: 'activity', id: a.id, name: a.name })} data-pin={a.id}>{t('map.pinIt')}</Button></li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
          {!trip && !trips.length && <EmptyState icon="map" title={t('maps.noTripsTitle')} body={t('maps.noTripsBody')}><LinkButton href="#create" variant="primary" icon="plus" onClick={go('#create')}>{t('home.createFirst')}</LinkButton></EmptyState>}
        </aside>
      </div>
    </div>
  );
}

function MarkerDetails({ m, t, settings, onClose }) {
  const d = m.data;
  return (
    <div class="marker-details" aria-live="polite">
      <div class="md-head">
        <span class="md-kind">{t(`map.kind.${d.type}`)}</span>
        <button type="button" class="icon-btn icon-btn-ghost" aria-label={t('actions.close')} onClick={onClose}><Icon name="x" /></button>
      </div>
      {d.type === 'dest' && <>
        <h2 class="md-title"><bdi>{d.d.city}</bdi></h2>
        <p class="muted-text">{regionName(d.d.cc)} · {t(`dest.${d.d.id}.tagline`)}</p>
        <LinkButton href={`#destination-${d.d.id}`} variant="secondary" size="sm" iconEnd="arrowRight" onClick={go(`#destination-${d.d.id}`)}>{t('map.viewDestination')}</LinkButton>
      </>}
      {d.type === 'trip' && <>
        <h2 class="md-title"><bdi>{d.trip.destination.name}</bdi></h2>
        <p class="muted-text">{tripDatesText(d.trip, settings)}</p>
        <div class="md-actions">
          <LinkButton href={`#trip-${d.trip.id}`} variant="secondary" size="sm" onClick={go(`#trip-${d.trip.id}`)}>{t('actions.open')}</LinkButton>
          <LinkButton href={`#maps-${d.trip.id}`} variant="ghost" size="sm" onClick={e => { e.preventDefault(); navigate(`#maps-${d.trip.id}`, { replace: true }); }}>{t('map.showItinerary')}</LinkButton>
        </div>
      </>}
      {d.type === 'stop' && <>
        <h2 class="md-title"><Icon name={ACTIVITY_ICON[d.a.category]} size={18} /><bdi>{d.a.name}</bdi></h2>
        <p class="muted-text">{t('itinerary.dayN', { n: d.di + 1 })} · {t('map.stopN', { n: d.num })}{d.a.startTime ? ` · ${formatTime(d.a.startTime, settings)}${d.a.endTime ? '–' + formatTime(d.a.endTime, settings) : ''}` : ''}</p>
        {d.a.location?.name && <p><Icon name="pin" size={14} /> <bdi>{d.a.location.name}</bdi></p>}
        <p class="small-note">{number(d.a.location.lat, { maximumFractionDigits: 4 })}, {number(d.a.location.lon, { maximumFractionDigits: 4 })}</p>
        {d.next && <p class="md-next">{t('map.toNext', { name: d.next.name, dist: distance(haversineKm(d.a.location, d.next.location), settings.units) })}</p>}
      </>}
    </div>
  );
}
