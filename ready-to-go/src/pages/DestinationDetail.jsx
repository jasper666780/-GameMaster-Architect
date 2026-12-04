import { useEffect } from 'preact/hooks';
import { useStore, useT, useNow } from '../state/hooks.js';
import { Photo } from '../components/Photo.jsx';
import { BackLink, Button, ErrorState, Skeleton, EmptyState, LinkButton } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { loadCatalog } from '../data/catalog.js';
import { regionName, currencyName, languageName, monthName, formatNowIn, zoneOffsetFromViewer, list, number } from '../i18n/format.js';
import { navigate, back } from '../app/router.js';
import { setTripPrefill } from '../state/drafts.js';
import { setAssistantPrompt } from '../ai/agent/session.js';

export function DestinationDetail({ params }) {
  const t = useT();
  const cat = useStore(s => ({ v: s.catalog })).v;
  const settings = useStore(s => ({ v: s.settings })).v;
  const now = useNow(30000);
  useEffect(() => { loadCatalog().catch(() => {}); }, []);
  const backLink = <BackLink href="#explore" onClick={e => { e.preventDefault(); navigate('#explore'); }}>{t('explore.backToResults')}</BackLink>;
  if (cat.status === 'error') return <div class="page"><div class="page-inner">{backLink}<h1 class="visually-hidden" id="page-title" tabIndex={-1}>{t('explore.title')}</h1><ErrorState title={t('explore.loadErrorTitle')} body={t('explore.loadErrorBody')} onRetry={() => loadCatalog({ force: true }).catch(() => {})} /></div></div>;
  if (cat.status !== 'ready') return <div class="page"><div class="page-inner" role="status">{backLink}<Skeleton h={320} r="20px" /><Skeleton w="40%" h={32} /><Skeleton h={16} /><Skeleton w="70%" h={16} /></div></div>;
  const d = cat.items.find(x => x.id === params.id);
  if (!d) return <div class="page"><div class="page-inner">{backLink}<h1 class="visually-hidden" id="page-title" tabIndex={-1}>{t('explore.notFoundTitle')}</h1><div class="card"><EmptyState icon="compass" title={t('explore.notFoundTitle')} body={t('explore.notFoundBody')}><LinkButton href="#explore" variant="primary" onClick={e => { e.preventDefault(); navigate('#explore'); }}>{t('explore.backToResults')}</LinkButton></EmptyState></div></div></div>;
  const off = zoneOffsetFromViewer(d.tz, now);
  const offText = off == null ? '' : off === 0 ? t('explore.sameTime') : t(off > 0 ? 'explore.ahead' : 'explore.behind', { h: number(Math.abs(off) / 60, { maximumFractionDigits: 2 }) });
  const plan = () => { setTripPrefill({ name: d.city, countryCode: d.cc, lat: d.lat, lon: d.lon, catalogId: d.id }); navigate('#create'); };
  return (
    <div class="page page-dest">
      <div class="page-inner">
        {backLink}
        <section class="dest-hero">
          <Photo src={d.image.hero} color={d.image.color} eager alt={t('explore.photoAlt', { city: d.city })} fallbackLabel={d.city} class="dest-photo">
            <div class="details-scrim" />
            <div class="details-hero-text">
              <p class="dest-eyebrow">{regionName(d.cc)} · {t(`region.${d.region}`)}</p>
              <h1 class="details-title" id="page-title" tabIndex={-1}><bdi>{d.city}</bdi></h1>
              <p class="details-sub">{t(`dest.${d.id}.tagline`)}</p>
            </div>
          </Photo>
          <p class="photo-credit-line">{t('photo.credit', { artist: d.image.credit.artist, licence: d.image.credit.licence })} · <a href={d.image.credit.source} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a> · {t('photo.changes')}</p>
        </section>
        <div class="dest-actions">
          <Button variant="primary" icon="plus" onClick={plan} id="plan-here">{t('explore.planHere')}</Button>
          <Button variant="secondary" icon="sparkle" id="ask-city" onClick={() => { setAssistantPrompt({ tripId: null, text: t('assistant.prompt.city', { city: d.city }) }); navigate('#assistant'); }}>{t('assistant.askCity', { city: d.city })}</Button>
          <LinkButton href={`#maps`} variant="secondary" icon="map" onClick={e => { e.preventDefault(); try { sessionStorage.setItem('rtg:map-focus', d.id); } catch { /* optional */ } navigate('#maps'); }}>{t('explore.showOnMap')}</LinkButton>
        </div>
        <div class="dest-grid">
          <section class="card" aria-labelledby="about-h">
            <h2 id="about-h" class="card-title">{t('explore.about')}</h2>
            <p class="dest-about">{t(`dest.${d.id}.about`)}</p>
            <h3 class="mini-title">{t('explore.highlights')}</h3>
            <ul class="highlights">{d.hi.map(h => <li key={h}><Icon name="pin" size={16} /><bdi>{h}</bdi></li>)}</ul>
            <h3 class="mini-title">{t('explore.categories')}</h3>
            <ul class="tag-cloud">{d.cats.map(c => <li key={c}>{t(`destCat.${c}`)}</li>)}</ul>
          </section>
          <section class="card" aria-labelledby="facts-h">
            <h2 id="facts-h" class="card-title">{t('explore.facts')}</h2>
            <dl class="kv">
              <div><dt><Icon name="clock" size={16} />{t('explore.localTime')}</dt><dd><span data-testid="local-time">{formatNowIn(d.tz, settings, now)}</span><span class="kv-sub">{offText}</span></dd></div>
              <div><dt><Icon name="globe" size={16} />{t('explore.country')}</dt><dd>{regionName(d.cc)}</dd></div>
              <div><dt><Icon name="coin" size={16} />{t('explore.currency')}</dt><dd>{currencyName(d.cur)} ({d.cur})</dd></div>
              <div><dt><Icon name="users" size={16} />{t('explore.languages')}</dt><dd>{list(d.langs.map(languageName))}</dd></div>
              <div><dt><Icon name="pin" size={16} />{t('explore.coordinates')}</dt><dd>{number(d.lat, { maximumFractionDigits: 2 })}, {number(d.lon, { maximumFractionDigits: 2 })}</dd></div>
            </dl>
            <h3 class="mini-title">{t('explore.bestTime')}</h3>
            <ol class="months" aria-label={t('explore.bestTime')}>
              {Array.from({ length: 12 }, (_, i) => {
                const on = d.best.includes(i + 1);
                return <li key={i} class={on ? 'is-best' : ''}><span class="m-bar" aria-hidden="true" /><span class="m-name" aria-hidden="true">{monthName(i + 1, 'narrow')}</span><span class="visually-hidden">{monthName(i + 1)}: {on ? t('explore.recommended') : t('explore.notRecommended')}</span></li>;
              })}
            </ol>
            <p class="small-note"><Icon name="info" size={14} />{t('explore.bestTimeNote')}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
