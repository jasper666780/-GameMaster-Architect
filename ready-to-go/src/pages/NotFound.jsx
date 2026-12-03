import { useT } from '../state/hooks.js';
import { EmptyState, LinkButton } from '../components/ui.jsx';
import { navigate } from '../app/router.js';

export function NotFound() {
  const t = useT();
  return (
    <div class="page"><div class="page-inner">
      <h1 class="page-title" id="page-title" tabIndex={-1}>{t('notFound.title')}</h1>
      <div class="card"><EmptyState icon="compass" title={t('notFound.heading')} body={t('notFound.body')}>
        <LinkButton href="#home" variant="primary" icon="home" onClick={e => { e.preventDefault(); navigate('#home'); }}>{t('notFound.home')}</LinkButton>
        <LinkButton href="#trips" variant="secondary" onClick={e => { e.preventDefault(); navigate('#trips'); }}>{t('nav.trips')}</LinkButton>
      </EmptyState></div>
    </div></div>
  );
}
