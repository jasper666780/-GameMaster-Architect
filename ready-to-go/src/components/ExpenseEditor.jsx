import { useRef, useState } from 'preact/hooks';
import { useT, useStore } from '../state/hooks.js';
import { Dialog } from './Dialog.jsx';
import { Field, describedBy, Button, Segmented, Notice } from './ui.jsx';
import { CurrencyOptions } from '../data/currencies.jsx';
import { EXPENSE_CATEGORIES } from '../domain/constants.js';
import { validateExpense } from '../domain/validation.js';
import { minorToInput } from '../domain/money.js';
import { newId } from '../domain/ids.js';
import { saveExpenses } from '../state/actions.js';
import { confirmDialog } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { getIntlLocale } from '../i18n/engine.js';

export function ExpenseEditor({ trip, expenses, activities, expense, onClose, onSaved }) {
  const t = useT();
  const isNew = !expense;
  const idRef = useRef(expense?.id || newId('e'));
  const [d, setD] = useState(() => ({
    kind: expense?.kind || 'actual', category: expense?.category || 'food_drinks',
    amount: expense ? minorToInput(expense.amountMinor, expense.currency, getIntlLocale()) : '', currency: expense?.currency || trip.budget.currency,
    description: expense?.description || '', date: expense?.date || '', activityId: expense?.activityId || '',
  }));
  const initial = useRef(JSON.stringify(d));
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const res = validateExpense(d, { locale: getIntlLocale() });
  const show = f => (submitted ? res.errors[f] : null);
  const msg = e => (e ? t(e.key, e.params) : null);
  const set = p => { setD(x => ({ ...x, ...p })); setErr(null); };
  const close = async () => {
    if (JSON.stringify(d) !== initial.current && !(await confirmDialog({ title: t('guard.title'), body: t('guard.body'), confirmLabel: t('guard.discard'), cancelLabel: t('guard.keep') }))) return;
    onClose();
  };
  const save = async e => {
    e?.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (!res.ok) { setTimeout(() => document.querySelector('.dialog [aria-invalid="true"]')?.focus()); return; }
    const item = { ...(expense || {}), id: idRef.current, tripId: trip.id, kind: d.kind, category: d.category, amountMinor: res.minor, currency: d.currency, description: d.description.trim(), date: d.date || null, activityId: d.activityId || null, provenance: expense?.provenance || { source: 'user' }, createdAt: expense?.createdAt || new Date().toISOString() };
    const next = isNew ? [...expenses.filter(x => x.id !== item.id), item] : expenses.map(x => (x.id === item.id ? item : x));
    setBusy(true);
    try { await saveExpenses(trip.id, next, { expenseId: item.id }); onSaved(item, isNew); }
    catch (e2) { setErr(storageErrorText(e2)); } finally { setBusy(false); }
  };
  return (
    <Dialog title={isNew ? t('budget.addExpense') : t('budget.editExpense')} onClose={close}
      footer={<><Button variant="ghost" onClick={close}>{t('actions.cancel')}</Button><Button variant="primary" icon="check" busy={busy} onClick={save} id="ee-save">{isNew ? t('budget.addExpense') : t('form.saveChanges')}</Button></>}>
      <form id="ee" noValidate onSubmit={save} class="dialog-form">
        {err && <Notice tone="error" title={t('budget.saveFailed')}>{err} {t('form.inputKept')}</Notice>}
        <div class="field">
          <span class="field-label">{t('budget.kindLabel')}</span>
          <Segmented name="ee-kind" label={t('budget.kindLabel')} value={d.kind} idPrefix="ee-kind" onChange={v => set({ kind: v })} options={[{ value: 'actual', label: t('budget.kind.actual') }, { value: 'estimated', label: t('budget.kind.estimated') }]} />
          <p class="field-hint">{d.kind === 'actual' ? t('budget.kindActualHint') : t('budget.kindEstimatedHint')}</p>
        </div>
        <Field id="ee-description" label={t('budget.description')} required error={msg(show('description'))}>
          <input id="ee-description" class="input" value={d.description} maxLength={120} placeholder={t('budget.descriptionPlaceholder')} onInput={e => set({ description: e.currentTarget.value })} aria-invalid={show('description') ? 'true' : undefined} aria-describedby={describedBy('ee-description', { error: show('description') })} data-autofocus />
        </Field>
        <div class="form-grid form-grid-budget">
          <Field id="ee-amount" label={t('budget.amount')} required error={msg(show('amount'))}>
            <input id="ee-amount" class="input input-money" inputMode="decimal" value={d.amount} onInput={e => set({ amount: e.currentTarget.value })} aria-invalid={show('amount') ? 'true' : undefined} aria-describedby={describedBy('ee-amount', { error: show('amount') })} />
          </Field>
          <Field id="ee-currency" label={t('form.currency')} required error={msg(show('currency'))}>
            <select id="ee-currency" class="input" value={d.currency} onChange={e => set({ currency: e.currentTarget.value })}><CurrencyOptions extra={d.currency} /></select>
          </Field>
        </div>
        {d.currency !== trip.budget.currency && <p class="field-suggest"><span>{t('budget.otherCurrencyHint', { ccy: d.currency, trip: trip.budget.currency })}</span></p>}
        <div class="form-grid">
          <Field id="ee-category" label={t('budget.category')} required error={msg(show('category'))}>
            <select id="ee-category" class="input" value={d.category} onChange={e => set({ category: e.currentTarget.value })}>{EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{t(`expCat.${c}`)}</option>)}</select>
          </Field>
          <Field id="ee-date" label={t('budget.date')} optionalText={t('form.optional')} error={msg(show('date'))}>
            <input id="ee-date" class="input" type="date" value={d.date} onInput={e => set({ date: e.currentTarget.value })} />
          </Field>
        </div>
        {activities.length > 0 && (
          <Field id="ee-activity" label={t('budget.linkActivity')} optionalText={t('form.optional')}>
            <select id="ee-activity" class="input" value={d.activityId} onChange={e => set({ activityId: e.currentTarget.value })}>
              <option value="">{t('budget.noActivity')}</option>
              {activities.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        )}
      </form>
    </Dialog>
  );
}
