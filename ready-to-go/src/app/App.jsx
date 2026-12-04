import { useEffect, useRef } from 'preact/hooks';
import { Sidebar, TabBar } from './nav/Nav.jsx';
import { ErrorBoundary } from '../components/ErrorBoundary.jsx';
import { ConfirmHost, ToastHost } from '../components/Dialog.jsx';
import { StorageBanner } from '../components/StorageBanner.jsx';
import { useStore, useT } from '../state/hooks.js';
import { announce } from '../state/ui.js';
import { Home } from '../pages/Home.jsx';
import { TripForm } from '../pages/TripForm.jsx';
import { MyTrips } from '../pages/MyTrips.jsx';
import { TripDetails } from '../pages/TripDetails.jsx';
import { Itinerary } from '../pages/Itinerary.jsx';
import { Budget } from '../pages/Budget.jsx';
import { Explore } from '../pages/Explore.jsx';
import { DestinationDetail } from '../pages/DestinationDetail.jsx';
import { Maps } from '../pages/Maps.jsx';
import { Settings } from '../pages/Settings.jsx';
import { Credits } from '../pages/Credits.jsx';
import { Assistant } from '../pages/Assistant.jsx';
import { NotFound } from '../pages/NotFound.jsx';

const PAGES = { home: Home, create: TripForm, edit: TripForm, trips: MyTrips, trip: TripDetails, itinerary: Itinerary, budget: Budget, explore: Explore, destination: DestinationDetail, maps: Maps, assistant: Assistant, preferences: Settings, credits: Credits, notfound: NotFound };

function useTheme() {
  const theme = useStore(s => ({ v: s.settings.theme })).v;
  useEffect(() => {
    const root = document.documentElement;
    let mq; try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch { mq = null; }
    const apply = () => {
      const viewer = root.getAttribute('data-theme');
      const eff = theme === 'system' ? (viewer === 'dark' || viewer === 'light' ? viewer : (mq?.matches ? 'dark' : 'light')) : theme;
      root.setAttribute('data-app-theme', eff);
      root.style.colorScheme = eff;
    };
    apply();
    const obs = new MutationObserver(apply);
    obs.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    mq?.addEventListener?.('change', apply);
    return () => { obs.disconnect(); mq?.removeEventListener?.('change', apply); };
  }, [theme]);
}

export function App() {
  const t = useT();
  const route = useStore(s => ({ r: s.route })).r;
  const lang = useStore(s => ({ v: s.ui.lang })).v;
  const announcement = useStore(s => ({ v: s.ui.announce })).v;
  useTheme();
  const first = useRef(true);
  const key = `${route.name}:${route.params.id || ''}`;
  useEffect(() => {
    // Every navigation: scroll to top, move focus to the page heading, announce the screen.
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    const id = setTimeout(() => {
      const h = document.getElementById('page-title');
      h?.focus({ preventScroll: true });
      if (h) announce(h.dataset.title || h.textContent);
    }, 60);
    return () => clearTimeout(id);
  }, [key]);
  useEffect(() => {
    // Title: "<Screen> · Ready to Go", kept in sync with the visible heading.
    const set = () => { const h = document.getElementById('page-title'); const name = h?.dataset.title || h?.textContent; document.title = name ? `${name} · Ready to Go` : "Ready to Go"; };
    set();
    const obs = new MutationObserver(set);
    const main = document.getElementById('main');
    if (main) obs.observe(main, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [key, lang]);
  const Page = PAGES[route.name] || NotFound;
  return (
    <div class="shell" data-route={route.name}>
      <a class="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('page-title')?.focus(); }}>{t('a11y.skip')}</a>
      <Sidebar />
      <main id="main" class="main" tabIndex={-1}>
        <StorageBanner />
        <ErrorBoundary resetKey={key}>
          <Page key={key} params={route.params} routeName={route.name} />
        </ErrorBoundary>
      </main>
      <TabBar />
      <ToastHost />
      <ConfirmHost />
      <div class="visually-hidden" aria-live="polite" aria-atomic="true">{announcement}</div>
    </div>
  );
}
