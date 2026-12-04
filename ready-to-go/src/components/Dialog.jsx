// Modal dialog with focus trap, Esc to close, focus restored on close. On phones it
// presents as a bottom sheet; on iPad/desktop as a centred panel.
import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { Icon } from './Icon.jsx';
import { Button } from './ui.jsx';
import { useT, useStore } from '../state/hooks.js';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Dialog({ title, onClose, children, footer, size = 'md', labelledBy, initialFocus, closeLabel, role = 'dialog', describedBy }) {
  const t = useT();
  const ref = useRef(null);
  const restore = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose; // always call the latest handler (it knows about unsaved changes)
  const titleId = labelledBy || 'dlg-title-' + useRef(Math.random().toString(36).slice(2)).current;
  useEffect(() => {
    restore.current = document.activeElement;
    const el = ref.current;
    const first = (initialFocus && el.querySelector(initialFocus)) || el.querySelector('[data-autofocus]') || el.querySelector(FOCUSABLE);
    queueMicrotask(() => first?.focus());
    const onKey = e => {
      if (e.key === 'Escape') { e.stopPropagation(); if (document.querySelectorAll('.dialog').length > 1 && !el.contains(document.activeElement)) return; closeRef.current?.(); return; }
      if (e.key !== 'Tab') return;
      const els = [...el.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null || x === document.activeElement);
      if (!els.length) return;
      const firstEl = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); firstEl.focus(); }
    };
    el.addEventListener('keydown', onKey);
    document.documentElement.classList.add('has-modal');
    return () => {
      el.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('has-modal');
      try { restore.current?.focus?.(); } catch { /* ignore */ }
    };
  }, []);
  return createPortal(
    <div class="dialog-backdrop" onPointerDown={e => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div class={`dialog dialog-${size}`} role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={describedBy} ref={ref}>
        <div class="dialog-head">
          <h2 class="dialog-title" id={titleId}>{title}</h2>
          {onClose && <button type="button" class="icon-btn icon-btn-ghost" aria-label={closeLabel || t('actions.close')} onClick={onClose}><Icon name="x" /></button>}
        </div>
        <div class="dialog-body">{children}</div>
        {footer && <div class="dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.getElementById('modal-root') || document.body,
  );
}

/** Renders the global confirmation requested via confirmDialog(). */
export function ConfirmHost() {
  const c = useStore(s => ({ c: s.ui.confirm })).c;
  // A fresh instance per request, so the typed word starts empty without an effect that
  // could run after the user (or a fast test) has already typed and wipe it.
  return c ? <ConfirmBody key={c.id} c={c} /> : null;
}

function ConfirmBody({ c }) {
  const t = useT();
  const [typed, setTyped] = useState('');
  // Case and Latin accents are ignored, so “STERGE” matches “ȘTERGE” on keyboards without those letters.
  const fold = s => s.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleUpperCase();
  const blocked = c.requireText && fold(typed) !== fold(c.requireText);
  return (
    <Dialog title={c.title} onClose={() => c.resolve(false)} size="sm" role="alertdialog" describedBy={c.body ? 'confirm-body' : undefined}
      footer={<>
        <Button variant="ghost" onClick={() => c.resolve(false)} data-autofocus>{c.cancelLabel || t('actions.cancel')}</Button>
        <Button variant={c.tone === 'danger' ? 'danger' : 'primary'} disabled={blocked} onClick={() => c.resolve(true)} id="confirm-ok">{c.confirmLabel || t('actions.confirm')}</Button>
      </>}>
      {c.body && <p class="dialog-text" id="confirm-body">{c.body}</p>}
      {c.requireText && (
        <div class="field">
          <label class="field-label" for="confirm-type">{t('confirm.typeToConfirm', { text: c.requireText })}</label>
          <input id="confirm-type" class="input" value={typed} onInput={e => setTyped(e.currentTarget.value)} autocomplete="off" />
        </div>
      )}
    </Dialog>
  );
}

export function ToastHost() {
  const toasts = useStore(s => ({ v: s.ui.toasts })).v;
  const t = useT();
  return (
    <div class="toasts" aria-live="polite" aria-relevant="additions">
      {toasts.map(x => (
        <div key={x.id} class={`toast toast-${x.tone}`} role={x.tone === 'error' ? 'alert' : 'status'}>
          <Icon name={x.tone === 'error' ? 'alert' : x.tone === 'info' ? 'info' : 'check'} size={18} />
          <span class="toast-msg">{x.message}</span>
          {x.action && <button type="button" class="toast-action" onClick={x.action.onClick}>{x.action.label}</button>}
          <button type="button" class="toast-x" aria-label={t('actions.dismiss')} onClick={() => import('../state/ui.js').then(m => m.dismissToast(x.id))}><Icon name="x" size={16} /></button>
        </div>
      ))}
    </div>
  );
}
