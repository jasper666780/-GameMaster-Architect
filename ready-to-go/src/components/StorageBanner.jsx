// Tells the viewer, honestly, where their data is kept — and when it is NOT kept.
import { useStore, useT } from '../state/hooks.js';
import { Notice, Button } from './ui.jsx';
import { continueInBrowser } from '../state/actions.js';
import { navigate } from '../app/router.js';

export function StorageBanner() {
  const t = useT();
  const { kind, notice, boot } = useStore(s => ({ kind: s.backend.kind, notice: s.backend.notice, boot: s.boot }));
  if (kind === 'memory') {
    return <div class="banner-wrap"><Notice tone="warn" title={t('storage.memory.title')} actions={<Button size="sm" variant="ghost" onClick={() => navigate('#preferences')}>{t('storage.exportCta')}</Button>}>{t('storage.memory.body')}</Notice></div>;
  }
  if (notice === 'not_allowed') {
    return <div class="banner-wrap"><Notice tone="warn" title={t('storage.notAllowed.title')} actions={<Button size="sm" variant="secondary" onClick={continueInBrowser}>{t('storage.useBrowser')}</Button>}>{t('storage.notAllowed.body')}</Notice></div>;
  }
  if (boot.status === 'loading' && boot.slow) {
    return <div class="banner-wrap"><Notice tone="info" title={t('storage.slow.title')} actions={<Button size="sm" variant="secondary" onClick={continueInBrowser}>{t('storage.useBrowser')}</Button>}>{t('storage.slow.body')}</Notice></div>;
  }
  if (boot.stale && boot.slow) {
    return <div class="banner-wrap"><Notice tone="info" title={t('storage.stale.title')}>{t('storage.stale.body')}</Notice></div>;
  }
  if (boot.liveError) {
    return <div class="banner-wrap"><Notice tone="warn" title={t('storage.live.title')}>{t('storage.live.body')}</Notice></div>;
  }
  return null;
}
