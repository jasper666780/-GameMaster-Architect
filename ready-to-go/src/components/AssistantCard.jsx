// Phase 2 placeholder: describes what the single travel assistant WILL do. It has no
// controls that pretend to work, and makes no claims about live information.
import { useT } from '../state/hooks.js';
import { Icon } from './Icon.jsx';
import { getAssistant } from '../ai/provider.js';

export function AssistantCard({ flagged = 0 }) {
  const t = useT();
  const a = getAssistant();
  return (
    <section class="card assistant-card" aria-labelledby="asst-h">
      <div class="assistant-head">
        <span class="assistant-icon" aria-hidden="true"><Icon name="sparkle" size={22} /></span>
        <div>
          <h2 id="asst-h" class="card-title">{t('assistant.title')}</h2>
          <p class="assistant-status">{a.available ? t('assistant.available') : t('assistant.phase2')}</p>
        </div>
      </div>
      <p class="assistant-body">{t('assistant.body')}</p>
      <ul class="assistant-list">
        <li>{t('assistant.cap1')}</li><li>{t('assistant.cap2')}</li><li>{t('assistant.cap3')}</li>
      </ul>
      {flagged > 0 && <p class="assistant-flagged"><Icon name="flag" size={16} />{t('assistant.flagged', { count: flagged, n: flagged })}</p>}
    </section>
  );
}
