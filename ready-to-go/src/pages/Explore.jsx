import { useEffect, useMemo, useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DestinationCard } from '../components/DestinationCard.jsx';
import { PageHeader, ChipGroup, SkeletonCards, EmptyState, ErrorState, Button } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { loadCatalog, fold } from '../data/catalog.js';
import { DEST_CATEGORIES, REGIONS } from '../domain/constants.js';
import { regionName, monthName, collator } from '../i18n/format.js';
import { t as tr } from '../i18n/engine.js';

// Search + filters survive opening a destination and coming back (this visit).
const view = { q: '', cats: [], region: 'all', month: 'all', scroll: 0 };
export const exploreView = view;

export function matchDestination(d, { q, cats, region, month }) {
  if (cats.length && !cats.every(c => d.cats.includes(c))) return false;
  if (region !== 'all' && d.region !== region) return false;
  if (month !== 'all' && !d.best.includes(Number(month))) return false;
  if (q) {
    const hay = fold([d.city, d.id.replace(/-/g, ' '), regionName(d.cc), tr(`dest.${d.id}.tagline`), ...d.hi, ...d.cats.map(c => tr(`destCat.${c}`))].join(' | '));
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.every(w => hay.includes(w))) return false;
  }
  return true;
}

export function Explore() {
  const t = useT();
  const cat = useStore(s => ({ v: s.catalog })).v;
  const lang = useStore(s => ({ v: s.ui.lang })).v;
  const [q, setQ] = useState(view.q);
  const [cats, setCats] = useState(view.cats);
  const [region, setRegion] = useState(view.region);
  const [month, setMonth] = useState(view.month);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => { loadCatalog().catch(() => {}); }, []);
  useEffect(() => { Object.assign(view, { q, cats, region, month }); }, [q, cats, region, month]);
  useEffect(() => {
    if (cat.status === 'ready' && view.scroll) { const y = view.scroll; requestAnimationFrame(() => window.scrollTo(0, y)); }
    const onScroll = () => { view.scroll = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [cat.status]);
  const results = useMemo(() => cat.items.filter(d => matchDestination(d, { q, cats, region, month })).sort((a, b) => collator().compare(a.city, b.city)), [cat.items, q, cats, region, month, lang]);
  const active = q || cats.length || region !== 'all' || month !== 'all';
  const clear = () => { setQ(''); setCats([]); setRegion('all'); setMonth('all'); };
  return (
    <div class="page page-explore">
      <div class="page-inner">
        <PageHeader title={t('explore.title')} subtitle={t('explore.subtitle')} />
        <div class="explore-controls card" role="search" aria-label={t('explore.searchLabel')}>
          <div class="search-box">
            <Icon name="search" class="search-icon" />
            <label for="explore-q" class="visually-hidden">{t('explore.searchLabel')}</label>
            <input id="explore-q" class="input search-input" type="search" value={q} placeholder={t('explore.searchPlaceholder')} onInput={e => setQ(e.currentTarget.value)} autocomplete="off" />
          </div>
          <div class="field">
            <span class="field-label" id="explore-cats-label">{t('explore.categories')}</span>
            <ChipGroup label={t('explore.categories')} idPrefix="cat" options={DEST_CATEGORIES.map(c => ({ value: c, label: t(`destCat.${c}`) }))} values={cats} onToggle={c => setCats(cats.includes(c) ? cats.filter(x => x !== c) : [...cats, c])} />
          </div>
          <div class="explore-filters">
            <div class="field field-inline">
              <label class="field-label" for="explore-region">{t('explore.region')}</label>
              <select id="explore-region" class="input input-sm" value={region} onChange={e => setRegion(e.currentTarget.value)}>
                <option value="all">{t('explore.allRegions')}</option>
                {REGIONS.map(r => <option key={r} value={r}>{t(`region.${r}`)}</option>)}
              </select>
            </div>
            <div class="field field-inline">
              <label class="field-label" for="explore-month">{t('explore.bestMonth')}</label>
              <select id="explore-month" class="input input-sm" value={month} onChange={e => setMonth(e.currentTarget.value)}>
                <option value="all">{t('explore.anyMonth')}</option>
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1)}>{monthName(i + 1)}</option>)}
              </select>
            </div>
            <Button variant="ghost" icon="x" onClick={clear} disabled={!active} id="explore-clear">{t('explore.clear')}</Button>
          </div>
        </div>
        {cat.status === 'error' ? (
          <ErrorState title={t('explore.loadErrorTitle')} body={t('explore.loadErrorBody')} retrying={retrying} onRetry={async () => { setRetrying(true); try { await loadCatalog({ force: true }); } catch { /* state shows error */ } finally { setRetrying(false); } }} />
        ) : cat.status !== 'ready' ? (
          <SkeletonCards count={6} kind="dest" />
        ) : (
          <>
            <p class="result-count" role="status" aria-live="polite">{t('explore.results', { count: results.length, n: results.length })}</p>
            {results.length ? <div class="grid-cards grid-dest" data-testid="dest-grid">{results.map(d => <DestinationCard key={d.id} d={d} headingLevel={2} />)}</div>
              : <div class="card"><EmptyState icon="search" title={t('explore.noResultsTitle')} body={t('explore.noResultsBody')}><Button variant="secondary" onClick={clear}>{t('explore.clear')}</Button></EmptyState></div>}
            <p class="small-note explore-note"><Icon name="info" size={14} />{t('explore.noPricesNote')}</p>
          </>
        )}
      </div>
    </div>
  );
}
