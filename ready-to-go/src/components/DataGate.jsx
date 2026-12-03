// Gate for screens that need saved data: skeletons while loading (never fake zeros),
// a clear error with Retry if loading fails, the screen once data is ready.
import { useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { ErrorState, Button } from './ui.jsx';
import { retryLoad, resetCorruptLocal } from '../state/data.js';
import { continueInBrowser } from '../state/actions.js';
import { confirmDialog } from '../state/ui.js';

export function DataGate({ skeleton, children }) {
  const t = useT();
  const boot = useStore(s => ({ v: s.boot })).v;
  const kind = useStore(s => ({ v: s.backend.kind })).v;
  const [busy, setBusy] = useState(false);
  if (boot.status === 'loading') return skeleton;
  if (boot.status === 'error') {
    const code = boot.error;
    const retry = async () => { setBusy(true); try { await retryLoad(); } finally { setBusy(false); } };
    if (code === 'corrupt') {
      return (
        <ErrorState title={t('storage.corrupt.title')} body={t('storage.corrupt.body')} onRetry={retry} retrying={busy}>
          <Button variant="danger" onClick={async () => { if (await confirmDialog({ title: t('storage.corrupt.resetTitle'), body: t('storage.corrupt.resetBody'), confirmLabel: t('storage.corrupt.reset') })) resetCorruptLocal(); }}>{t('storage.corrupt.reset')}</Button>
        </ErrorState>
      );
    }
    return (
      <ErrorState title={t('storage.loadError.title')} body={t(`storage.error.${code}`) || t('storage.loadError.body')} onRetry={retry} retrying={busy}>
        {kind === 'account' && <Button variant="ghost" onClick={continueInBrowser}>{t('storage.useBrowser')}</Button>}
      </ErrorState>
    );
  }
  return typeof children === 'function' ? children() : children;
}
