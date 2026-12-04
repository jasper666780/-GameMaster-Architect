import { render } from 'preact';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/pages.css';
import { App } from './app/App.jsx';
import { startRouter } from './app/router.js';
import { boot, switchLanguage } from './state/data.js';
import { setState } from './state/store.js';
import { detectLanguage, LANGUAGE_CODES } from './i18n/languages.js';
import { applyDocumentLanguage } from './i18n/engine.js';
import { createClaudeProvider } from './ai/providers/claude.js';
import { setAssistantProvider } from './ai/provider.js';

// The travel assistant runs on Claude through the artifact's `sample` capability. The check
// at start-up never calls Claude: the first message the person sends asks them to allow it.
function installAssistant() {
  const provider = createClaudeProvider({ onChange: c => setState(s => ({ ...s, assistant: c })) });
  setAssistantProvider(provider);
  provider.refresh().catch(() => { /* refresh reports its own state */ });
}

async function start() {
  let lang = null;
  try { lang = localStorage.getItem('rtg:lang'); } catch { /* storage may be blocked */ }
  if (!LANGUAGE_CODES.includes(lang)) lang = detectLanguage();
  applyDocumentLanguage(lang);
  setState(s => ({ ...s, settings: { ...s.settings, language: lang } }));
  if (lang !== 'en') await Promise.race([switchLanguage(lang).catch(() => applyDocumentLanguage('en')), new Promise(r => setTimeout(r, 4000))]);
  startRouter();
  const root = document.getElementById('app');
  root.classList.remove('app-boot');
  root.textContent = '';
  const modal = document.createElement('div'); modal.id = 'modal-root'; document.body.appendChild(modal);
  render(<App />, root);
  boot();
  installAssistant();
}
start();
