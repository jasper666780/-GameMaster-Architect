// UI services: toasts, confirmation dialogs, screen-reader announcements.
import { setUI, getState } from './store.js';
import { onLanguageChange } from '../i18n/engine.js';

let toastSeq = 0;
export function toast(message, tone = 'success', { timeout = 5000, action } = {}) {
  const id = ++toastSeq;
  setUI(ui => ({ toasts: [...ui.toasts.slice(-2), { id, message, tone, action }] }));
  if (timeout) setTimeout(() => dismissToast(id), timeout);
  return id;
}
export function dismissToast(id) { setUI(ui => ({ toasts: ui.toasts.filter(t => t.id !== id) })); }
// A toast is a moment-in-time message: when the language changes, clear it rather than leave it in the old language.
onLanguageChange(() => setUI(ui => (ui.toasts.length ? { toasts: [] } : ui)));

/** Promise-based confirmation (the sandbox ignores window.confirm). */
let confirmSeq = 0;
export function confirmDialog({ title, body, confirmLabel, cancelLabel, tone = 'danger', requireText = null }) {
  return new Promise(resolve => {
    const prev = getState().ui.confirm;
    prev?.resolve(false);
    setUI({ confirm: { id: ++confirmSeq, title, body, confirmLabel, cancelLabel, tone, requireText, resolve: v => { setUI({ confirm: null }); resolve(v); } } });
  });
}
let announceSeq = 0;
export function announce(text) { setUI({ announce: `${text}${'​'.repeat(++announceSeq % 2)}` }); }
