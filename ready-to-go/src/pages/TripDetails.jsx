import { useEffect, useMemo } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { Photo } from '../components/Photo.jsx';
import { StatusBadge, tripDatesText } from '../components/TripCard.jsx';
import { AssistantCard } from '../components/AssistantCard.jsx';
import { Icon, ACTIVITY_ICON, EXPENSE_ICON } from '../components/Icon.jsx';
import { BackLink, LinkButton, Menu, Meter, Skeleton, EmptyState, Badge, Notice } from '../components/ui.jsx';
import { tripDuration, isDayTrip } from '../domain/trips.js';
import { itineraryDays, groupByDay } from '../domain/itinerary.js';
import { checkDay } from '../domain/schedule-checks.js';
import { summarizeBudget } from '../domain/budget.js';
import { durationText, travellersText, money, regionName, formatDate, formatTime, formatWeekday, percent } from '../i18n/format.js';
import { catalogFor, storageErrorText } from '../state/selectors.js';
import { navigate } from '../app/router.js';
import { touchTrip, deleteTrip } from '../state/actions.js';
import { confirmDialog, toast } from '../state/ui.js';
import { loadCatalog } from '../data/catalog.js';

const go = h => e => { e.preventDefault(); navigate(h); };

export function TripNotFound() {
  const t = useT();
  return (
    <div class="page-inner">
      <h1 class="visually-hidden" id="page-title" tabIndex={-1}>{t('trip.notFoundTitle')}</h1>
      <div class="card"><EmptyState icon="suitcase" title={t('trip.notFoundTitle')} body={t('trip.notFoundBody')}>
        <LinkButton href="#trips" variant="primary" onClick={go('#trips')}>{t('trip.backToTrips')}</LinkButton>
      </EmptyState></div>
    </div>
  );
}

function DetailsSkeleton() {
  return <div class="page-inner" role="status"><Skeleton h={260} r="20px" /><div class="details-grid">{[0, 1, 2, 3].map(i => <div class="card" key={i}><Skeleton w="40%" h={22} /><Skeleton h={14} /><Skeleton w="70%" h={14} /></div>)}</div></div>;
}

export function TripDetails({ params }) {
  return <div class="page page-details"><DataGate skeleton={<DetailsSkeleton />}>{() => <Details id={params.id} />}</DataGate></div>;
}

function Details({ id }) {
  const t = useT();
  const trip = useStore(s => ({ v: s.trips[id] })).v;
  const acts = useStore(s => ({ v: s.itins[id] })).v || [];
  const exps = useStore(s => ({ v: s.expenses[id] })).v || [];
  const settings = useStore(s => ({ v: s.settings })).v;
  const catalog = useStore(s => ({ v: s.catalog.items })).v;
  useEffect(() => { loadCatalog().catch(() => {}); }, []);
  useEffect(() => { if (trip) touchTrip(id); }, [id, !!trip]);
  const days = useMemo(() => (trip ? itineraryDays(trip) : []), [trip]);
  const grouped = useMemo(() => groupByDay(acts, days), [acts, days]);
  if (!trip) return <TripNotFound />;
  const dest = catalogFor(trip, catalog);
  const b = summarizeBudget(trip, exps, acts);
  const flagged = acts.filter(a => a.status === 'needs_replan');
  const warnCount = grouped.days.reduce((n, d) => { const r = checkDay(d.items, { trip }); return n + Object.keys(r.byActivity).length + r.day.length; }, 0);
  const remove = async () => {
    if (!(await confirmDialog({ title: t('trips.deleteTitle', { name: trip.destination.name }), body: t('trips.deleteBody'), confirmLabel: t('trips.deleteConfirm') }))) return;
    try { await deleteTrip(id); toast(t('trips.deleted', { name: trip.destination.name })); navigate('#trips', { replace: true }); }
    catch (e) { toast(`${t('trips.deleteFailed')} ${storageErrorText(e)}`, 'error'); }
  };
  return (
    <>
      <div class="page-inner details-top">
        <BackLink href="#trips" onClick={go('#trips')}>{t('trip.backToTrips')}</BackLink>
      </div>
      <section class="details-hero page-inner">
        <Photo src={dest?.image.hero} color={dest?.image.color || '#c9bba0'} eager fallbackLabel={trip.destination.name} class="details-photo">
          <div class="details-scrim" />
          <div class="details-hero-text">
            <div class="details-badges"><StatusBadge trip={trip} />{trip.sample && <Badge tone="sample">{t('trip.sample')}</Badge>}</div>
            <h1 class="details-title" id="page-title" tabIndex={-1}><bdi>{trip.destination.name}</bdi></h1>
            <p class="details-sub">{trip.destination.countryCode ? `${regionName(trip.destination.countryCode)} · ` : ''}{tripDatesText(trip, settings)}</p>
          </div>
        </Photo>
        {dest && <p class="photo-credit-line"><a href={`#destination-${dest.id}`} onClick={go(`#destination-${dest.id}`)}>{t('photo.by', { artist: dest.image.credit.artist })}</a> · {dest.image.credit.licence}</p>}
        <div class="details-actions">
          <LinkButton href={`#edit-${id}`} variant="primary" icon="edit" onClick={go(`#edit-${id}`)}>{t('trip.edit')}</LinkButton>
          <LinkButton href={`#itinerary-${id}`} variant="secondary" icon="route" onClick={go(`#itinerary-${id}`)}>{t('trip.openItinerary')}</LinkButton>
          <LinkButton href={`#budget-${id}`} variant="secondary" icon="wallet" onClick={go(`#budget-${id}`)}>{t('trip.openBudget')}</LinkButton>
          <LinkButton href={`#maps-${id}`} variant="ghost" icon="map" onClick={go(`#maps-${id}`)}>{t('trip.openMap')}</LinkButton>
          <Menu label={t('actions.more')} items={[{ label: t('trips.deleteConfirm'), icon: 'trash', danger: true, onSelect: remove }]} />
        </div>
      </section>

      <div class="page-inner details-grid">
        <section class="card" aria-labelledby="ov-h">
          <h2 id="ov-h" class="card-title">{t('trip.overview')}</h2>
          <dl class="kv">
            <div><dt>{t('form.tripType')}</dt><dd>{t(`tripType.${trip.tripType}`)}</dd></div>
            <div><dt>{t('trip.dates')}</dt><dd>{tripDatesText(trip, settings)}</dd></div>
            <div><dt>{t('trip.duration')}</dt><dd>{durationText(tripDuration(trip))}</dd></div>
            <div><dt>{t('trip.travellers')}</dt><dd>{travellersText(trip.travellers)}</dd></div>
            <div><dt>{t('form.origin')}</dt><dd>{trip.origin?.name ? <bdi>{trip.origin.name}</bdi> : <span class="muted-text">{t('trip.noOrigin')}</span>}</dd></div>
          </dl>
        </section>

        <section class="card" aria-labelledby="bd-h">
          <div class="card-head"><h2 id="bd-h" class="card-title">{t('trip.budget')}</h2><LinkButton href={`#budget-${id}`} variant="ghost" iconEnd="arrowRight" onClick={go(`#budget-${id}`)}>{t('trip.openBudget')}</LinkButton></div>
          {b.budgetMinor > 0 ? (
            <>
              <p class="big-figure">{money(b.budgetMinor, b.currency)}</p>
              <Meter value={b.actual.minor} max={b.budgetMinor} label={t('budget.spent')} valueText={b.percentSpent != null ? percent(b.percentSpent) : ''} />
              <dl class="kv kv-inline">
                <div><dt>{t('budget.actual')}</dt><dd>{money(b.actual.minor, b.currency)}</dd></div>
                <div><dt>{b.remainingMinor < 0 ? t('budget.over') : t('budget.remaining')}</dt><dd class={b.remainingMinor < 0 ? 'neg' : ''}>{money(Math.abs(b.remainingMinor), b.currency)}</dd></div>
              </dl>
              {b.hasUnconverted && <p class="small-note"><Icon name="info" size={14} />{t('budget.unconvertedNote')}</p>}
            </>
          ) : (
            <div class="inline-empty-sm"><p>{t('trip.noBudgetSet')}</p><LinkButton href={`#edit-${id}`} variant="secondary" size="sm" onClick={go(`#edit-${id}`)}>{t('trip.addBudget')}</LinkButton></div>
          )}
        </section>

        <section class="card" aria-labelledby="pr-h">
          <h2 id="pr-h" class="card-title">{t('trip.preferences')}</h2>
          {trip.styles?.length || trip.interests?.length ? (
            <>
              {trip.styles?.length > 0 && <ul class="tag-cloud">{trip.styles.map(s => <li key={s}>{t(`style.${s}`)}</li>)}</ul>}
              {trip.interests?.length > 0 && <><h3 class="mini-title">{t('form.interests')}</h3><ul class="tag-cloud tag-cloud-soft">{trip.interests.map(s => <li key={s}><bdi>{t(`interest.${s}`) === `interest.${s}` ? s : t(`interest.${s}`)}</bdi></li>)}</ul></>}
            </>
          ) : <div class="inline-empty-sm"><p>{t('trip.noPreferences')}</p><LinkButton href={`#edit-${id}`} variant="secondary" size="sm" onClick={go(`#edit-${id}`)}>{t('trip.addPreferences')}</LinkButton></div>}
          <h3 class="mini-title">{t('form.requirements')}</h3>
          {trip.requirements ? <p class="prewrap"><bdi>{trip.requirements}</bdi></p> : <p class="muted-text">{t('trip.noRequirements')}</p>}
        </section>

        <section class="card span-2" aria-labelledby="it-h">
          <div class="card-head"><h2 id="it-h" class="card-title">{t('nav.itinerary')}</h2><LinkButton href={`#itinerary-${id}`} variant="ghost" iconEnd="arrowRight" onClick={go(`#itinerary-${id}`)}>{t('trip.openItinerary')}</LinkButton></div>
          {flagged.length > 0 && <Notice tone="warn" icon="flag" title={t('trip.needsReplanTitle', { count: flagged.length, n: flagged.length })}>{flagged.map(a => a.name).join(' · ')}</Notice>}
          {warnCount > 0 && <p class="small-note"><Icon name="alert" size={14} />{t('trip.scheduleWarnings', { count: warnCount, n: warnCount })}</p>}
          {acts.length ? (
            <ol class="day-preview">
              {grouped.days.map((d, i) => (
                <li key={d.date}>
                  <div class="dp-day"><strong>{isDayTrip(trip) ? t('itinerary.theDay') : t('itinerary.dayN', { n: i + 1 })}</strong><span>{formatWeekday(d.date)} {formatDate(d.date, settings, 'short')}</span></div>
                  {d.items.length ? (
                    <ul class="dp-items">{d.items.slice(0, 4).map(a => <li key={a.id}><Icon name={ACTIVITY_ICON[a.category]} size={16} /><span class="dp-time">{a.startTime ? formatTime(a.startTime, settings) : '—'}</span><bdi>{a.name}</bdi>{a.status === 'needs_replan' && <Badge tone="warn" icon="flag">{t('itinerary.needsReplan')}</Badge>}</li>)}{d.items.length > 4 && <li class="muted-text">{t('trip.moreItems', { count: d.items.length - 4, n: d.items.length - 4 })}</li>}</ul>
                  ) : <p class="muted-text dp-empty">{t('itinerary.dayEmptyShort')}</p>}
                </li>
              ))}
              {grouped.outside.length > 0 && <li class="dp-outside"><Icon name="alert" size={16} />{t('itinerary.outsideCount', { count: grouped.outside.length, n: grouped.outside.length })}</li>}
            </ol>
          ) : <div class="inline-empty-sm"><p>{t('trip.noActivities')}</p><LinkButton href={`#itinerary-${id}`} variant="secondary" size="sm" icon="plus" onClick={go(`#itinerary-${id}`)}>{t('trip.planItinerary')}</LinkButton></div>}
        </section>

        <section class="card" aria-labelledby="ex-h">
          <div class="card-head"><h2 id="ex-h" class="card-title">{t('trip.expenses')}</h2><LinkButton href={`#budget-${id}`} variant="ghost" iconEnd="arrowRight" onClick={go(`#budget-${id}`)}>{t('trip.allExpenses')}</LinkButton></div>
          {exps.length ? (
            <ul class="expense-mini">{exps.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5).map(e => (
              <li key={e.id}><Icon name={EXPENSE_ICON[e.category]} size={16} /><bdi class="em-desc">{e.description}</bdi><span class="em-kind">{t(`budget.kind.${e.kind}`)}</span><span class="em-amt">{money(e.amountMinor, e.currency)}</span></li>
            ))}</ul>
          ) : <div class="inline-empty-sm"><p>{t('trip.noExpenses')}</p><LinkButton href={`#budget-${id}`} variant="secondary" size="sm" icon="plus" onClick={go(`#budget-${id}`)}>{t('budget.addExpense')}</LinkButton></div>}
        </section>

        <AssistantCard tripId={id} flagged={flagged.length} />
      </div>
    </>
  );
}
