// Trip Details entry point to the travel assistant. The status line comes from the real
// connection check, so it only says "ready" after a connector has actually answered.
import { useStore, useT } from '../state/hooks.js';
import { Icon } from './Icon.jsx';
import { LinkButton } from './ui.jsx';
import { navigate } from '../app/router.js';

export function AssistantCard({ tripId, flagged = 0 }) {
  const t = useT();
  const state = useStore(s => ({ v: s.assistant?.ai?.state || 'checking' })).v;
  const href = tripId ? `#assistant-${tripId}` : '#assistant';
  return (
    <section class="card assistant-card" aria-labelledby="asst-h" data-conn={state}>
      <div class="assistant-head">
        <span class="assistant-icon" aria-hidden="true"><Icon name="sparkle" size={22} /></span>
        <div>
          <h2 id="asst-h" class="card-title">{t('assistant.title')}</h2>
          <p class={`assistant-status is-${state}`}>{t(`assistant.state.${state}`)}</p>
        </div>
      </div>
      <p class="assistant-body">{t('assistant.cardBody')}</p>
      {flagged > 0 && <p class="assistant-flagged"><Icon name="flag" size={16} />{t('assistant.flagged', { count: flagged, n: flagged })}</p>}
      <LinkButton href={href} variant={state === 'ready' ? 'primary' : 'secondary'} icon="sparkle" onClick={e => { e.preventDefault(); navigate(href); }}>{t('assistant.open')}</LinkButton>
    </section>
  );
}
