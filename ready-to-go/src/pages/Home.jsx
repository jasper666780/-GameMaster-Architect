import { useEffect, useMemo } from 'preact/hooks';
import { useStore, useT, useNow } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { Photo } from '../components/Photo.jsx';
import { TripCard } from '../components/TripCard.jsx';
import { DestinationCard } from '../components/DestinationCard.jsx';
import { Button, LinkButton, Skeleton, SkeletonCards, EmptyState, ErrorState } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { stats, upcomingTrips, recentTrips, tripList } from '../state/selectors.js';
import { loadCatalog } from '../data/catalog.js';
import { todayISO } from '../domain/dates.js';
import { formatDate, money, number, monthName } from '../i18n/format.js';
import { navigate } from '../app/router.js';
import { loadSamples } from '../state/samples.js';
import { toast } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { useState } from 'preact/hooks';

export const HERO_IDS = ['santorini', 'kyoto', 'amalfi-coast', 'banff', 'maldives', 'zermatt', 'bora-bora', 'petra', 'cusco', 'lisbon'];
const go = h => e => { e.preventDefault(); navigate(h); };

function Hero() {
  const t = useT();
  const now = useNow(60000);
  const settings = useStore(s => ({ v: s.settings })).v;
  const catalog = useStore(s => ({ v: s.catalog.items })).v;
  const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const id = HERO_IDS[doy % HERO_IDS.length];
  const d = catalog.find(x => x.id === id);
  const h = now.getHours();
  const greet = h < 5 ? 'home.greetEvening' : h < 12 ? 'home.greetMorning' : h < 18 ? 'home.greetAfternoon' : 'home.greetEvening';
  return (
    <section class="home-hero" aria-labelledby="page-title">
      <Photo src={`img/dest/${id}.webp`} color={d?.image.color || '#9fb3c8'} eager class="hero-photo" />
      <div class="hero-scrim" />
      <div class="hero-content">
        <p class="hero-date">{formatDate(todayISO(now), settings, 'long')}</p>
        <h1 class="hero-title" id="page-title" tabIndex={-1} data-title={t('nav.home')}>{t(greet)}</h1>
        <p class="hero-sub">{t('home.heroSub')}</p>
        <div class="hero-actions">
          <LinkButton href="#create" variant="gold" icon="plus" onClick={go('#create')}>{t('home.createTrip')}</LinkButton>
          <LinkButton href="#explore" variant="glass" icon="compass" onClick={go('#explore')}>{t('home.explore')}</LinkButton>
        </div>
      </div>
      {d && <a class="hero-credit" href={`#destination-${id}`} onClick={go(`#destination-${id}`)}><Icon name="pin" size={14} />{d.city} · {t('photo.by', { artist: d.image.credit.artist })}</a>}
    </section>
  );
}

function StatTile({ label, value, sub, icon, wide }) {
  return (
    <div class={`stat card${wide ? ' stat-budget' : ''}`}>
      <span class="stat-icon" aria-hidden="true"><Icon name={icon} size={20} /></span>
      <span class="stat-label">{label}</span>
      <span class="stat-value">{value}</span>
      {sub && <span class="stat-sub">{sub}</span>}
    </div>
  );
}
function StatsSkeleton() {
  const t = useT();
  return (
    <div class="stats" role="status" aria-label={t('states.loading')}>
      {[0, 1, 2, 3].map(i => <div class={`stat card${i === 3 ? ' stat-budget' : ''}`} key={i}><Skeleton w={36} h={36} r="10px" /><Skeleton w="50%" h={14} /><Skeleton w="40%" h={30} /></div>)}
    </div>
  );
}
function Stats({ trips }) {
  const t = useT();
  const s = stats(trips);
  const [main, ...rest] = s.budgets;
  return (
    <div class="stats" data-testid="stats">
      <StatTile icon="suitcase" label={t('home.statSaved')} value={number(s.saved)} />
      <StatTile icon="calendar" label={t('home.statUpcoming')} value={number(s.upcoming)} sub={s.inProgress ? t('home.statInProgress', { n: number(s.inProgress), count: s.inProgress }) : null} />
      <StatTile icon="check" label={t('home.statCompleted')} value={number(s.completed)} />
      <StatTile wide icon="wallet" label={t('home.statBudget')} value={main ? money(main.minor, main.currency) : '—'} sub={rest.length ? `+ ${rest.map(b => money(b.minor, b.currency)).join(' · ')}` : (main ? null : t('home.noBudgets'))} />
    </div>
  );
}

function FirstTrip() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <div class="card welcome-card">
      <EmptyState icon="suitcase" title={t('home.emptyTitle')} body={t('home.emptyBody')}>
        <LinkButton href="#create" variant="primary" icon="plus" onClick={go('#create')}>{t('home.createFirst')}</LinkButton>
        <Button variant="ghost" busy={busy} onClick={async () => { setBusy(true); try { await loadSamples(); toast(t('samples.loaded')); } catch (e) { toast(storageErrorText(e), 'error'); } finally { setBusy(false); } }}>{t('samples.load')}</Button>
      </EmptyState>
    </div>
  );
}

function Inspiration() {
  const t = useT();
  const cat = useStore(s => ({ v: s.catalog })).v;
  useEffect(() => { loadCatalog().catch(() => {}); }, []);
  const month = new Date().getMonth() + 1;
  const picks = useMemo(() => {
    const inSeason = cat.items.filter(d => d.best.includes(month));
    const pool = inSeason.length >= 6 ? inSeason : cat.items;
    const seed = new Date().getDate();
    return pool.slice().sort((a, b) => ((a.lat * 1000 + seed) % 97) - ((b.lat * 1000 + seed) % 97)).slice(0, 6);
  }, [cat.items, month]);
  return (
    <section class="home-section" aria-labelledby="insp-h">
      <div class="section-head">
        <div><h2 id="insp-h" class="section-title">{t('home.inspiration')}</h2><p class="section-sub">{t('home.inspirationSub', { month: monthName(month) })}</p></div>
        <LinkButton href="#explore" variant="ghost" iconEnd="arrowRight" onClick={go('#explore')}>{t('home.seeAll')}</LinkButton>
      </div>
      {cat.status === 'error' ? <ErrorState title={t('explore.loadErrorTitle')} body={t('explore.loadErrorBody')} onRetry={() => loadCatalog({ force: true }).catch(() => {})} />
        : cat.status !== 'ready' ? <SkeletonCards count={3} kind="dest" />
        : <div class="grid-cards grid-dest">{picks.map(d => <DestinationCard key={d.id} d={d} />)}</div>}
    </section>
  );
}

function QuickActions() {
  const t = useT();
  const items = [
    { h: '#create', icon: 'plus', label: t('home.qaCreate'), sub: t('home.qaCreateSub') },
    { h: '#explore', icon: 'compass', label: t('home.qaExplore'), sub: t('home.qaExploreSub') },
    { h: '#budget', icon: 'wallet', label: t('home.qaBudget'), sub: t('home.qaBudgetSub') },
    { h: '#itinerary', icon: 'route', label: t('home.qaItinerary'), sub: t('home.qaItinerarySub') },
  ];
  return (
    <section class="home-section" aria-labelledby="qa-h">
      <h2 id="qa-h" class="section-title">{t('home.quickActions')}</h2>
      <div class="quick-actions">
        {items.map(i => (
          <a key={i.h} class="qa card" href={i.h} onClick={go(i.h)}>
            <span class="qa-icon"><Icon name={i.icon} size={22} /></span>
            <span class="qa-text"><strong>{i.label}</strong><span>{i.sub}</span></span>
            <Icon name="chevron" size={18} class="qa-chev" />
          </a>
        ))}
      </div>
    </section>
  );
}

function TripsSections() {
  const t = useT();
  const tripsMap = useStore(s => ({ v: s.trips })).v;
  const trips = useMemo(() => Object.values(tripsMap), [tripsMap]);
  if (!trips.length) return <FirstTrip />;
  const upcoming = upcomingTrips(trips).slice(0, 3);
  const recent = recentTrips(trips).slice(0, 4);
  return (
    <>
      <Stats trips={trips} />
      <section class="home-section" aria-labelledby="up-h">
        <div class="section-head">
          <h2 id="up-h" class="section-title">{t('home.upcoming')}</h2>
          <LinkButton href="#trips" variant="ghost" iconEnd="arrowRight" onClick={go('#trips')}>{t('home.allTrips')}</LinkButton>
        </div>
        {upcoming.length ? <div class="grid-cards">{upcoming.map(tr => <TripCard key={tr.id} trip={tr} compact />)}</div>
          : <div class="card inline-empty"><Icon name="calendar" /><p>{t('home.noUpcoming')}</p><LinkButton href="#create" variant="secondary" icon="plus" onClick={go('#create')}>{t('home.planNext')}</LinkButton></div>}
      </section>
      <section class="home-section" aria-labelledby="rec-h">
        <h2 id="rec-h" class="section-title">{t('home.recent')}</h2>
        {recent.length ? <div class="grid-cards grid-4">{recent.map(tr => <TripCard key={tr.id} trip={tr} compact />)}</div>
          : <p class="muted-text">{t('home.noRecent')}</p>}
      </section>
    </>
  );
}

export function Home() {
  return (
    <div class="page page-home">
      <Hero />
      <div class="page-inner">
        <DataGate skeleton={<><StatsSkeleton /><SkeletonCards count={3} /></>}>
          <TripsSections />
        </DataGate>
        <QuickActions />
        <Inspiration />
      </div>
    </div>
  );
}
