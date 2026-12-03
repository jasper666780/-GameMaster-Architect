// Add / edit an activity. Times are only ever what the user typed; overlaps are
// reported and the user decides ("Save anyway" or "Change times").
import { useMemo, useRef, useState } from 'preact/hooks';
import { useT, useStore } from '../state/hooks.js';
import { Dialog } from './Dialog.jsx';
import { Field, describedBy, Button, ChipGroup, Notice } from './ui.jsx';
import { PlaceSearch } from './PlaceSearch.jsx';
import { Icon } from './Icon.jsx';
import { CurrencyOptions } from '../data/currencies.jsx';
import { ACTIVITY_CATEGORIES, REPLAN_REASONS } from '../domain/constants.js';
import { validateActivity } from '../domain/validation.js';
import { upsertActivity, dayItems } from '../domain/itinerary.js';
import { overlapsFor } from '../domain/schedule-checks.js';
import { minorToInput } from '../domain/money.js';
import { newId } from '../domain/ids.js';
import { isDayTrip } from '../domain/trips.js';
import { saveActivities } from '../state/actions.js';
import { confirmDialog } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { getIntlLocale } from '../i18n/engine.js';
import { formatDate, formatWeekday, formatTime, number } from '../i18n/format.js';

function dayOptions(t, trip, days, settings) {
  return days.map((d, i) => ({ value: d, label: `${isDayTrip(trip) ? t('itinerary.theDay') : t('itinerary.dayN', { n: i + 1 })} · ${formatWeekday(d)} ${formatDate(d, settings, 'short')}` }));
}

export function ActivityEditor({ trip, activities, activity, defaultDate, days, onClose, onSaved }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const isNew = !activity;
  const idRef = useRef(activity?.id || newId('a'));
  const [d, setD] = useState(() => ({
    name: activity?.name || '', category: activity?.category || 'sightseeing', date: activity?.date && days.includes(activity.date) ? activity.date : (defaultDate || days[0]),
    startTime: activity?.startTime || '', endTime: activity?.endTime || '', endsNextDay: !!activity?.endsNextDay,
    locationName: activity?.location?.name || '', lat: activity?.location?.lat, lon: activity?.location?.lon,
    cost: activity?.estCost?.amountMinor ? minorToInput(activity.estCost.amountMinor, activity.estCost.currency, getIntlLocale()) : '', costCurrency: activity?.estCost?.currency || trip.budget?.currency || settings.currency,
    description: activity?.description || '', notes: activity?.notes || '',
    flagged: activity?.status === 'needs_replan', replanReason: activity?.replanReason || 'overcrowded', replanNote: activity?.replanNote || '',
  }));
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const initial = useRef(JSON.stringify(d));
  const res = validateActivity(d, { tripDays: activity && !days.includes(activity.date) ? [...days, activity.date] : days, locale: getIntlLocale() });
  const show = f => (submitted ? res.errors[f] : null);
  const msg = e => (e ? t(e.key, e.params) : null);
  const set = p => { setD(x => ({ ...x, ...p })); setErr(null); };
  const opts = useMemo(() => dayOptions(t, trip, days, settings), [days, settings]);

  const close = async () => {
    if (JSON.stringify(d) !== initial.current && !(await confirmDialog({ title: t('guard.title'), body: t('guard.body'), confirmLabel: t('guard.discard'), cancelLabel: t('guard.keep') }))) return;
    onClose();
  };
  const save = async e => {
    e?.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (!res.ok) { setTimeout(() => document.querySelector('.dialog [aria-invalid="true"]')?.focus()); return; }
    const a = {
      ...(activity || {}), id: idRef.current, tripId: trip.id, date: d.date, name: d.name.trim(), category: d.category,
      startTime: d.startTime || null, endTime: d.endTime || null, endsNextDay: !!(d.startTime && d.endTime && d.endsNextDay),
      location: { name: d.locationName.trim(), ...(Number.isFinite(d.lat) && Number.isFinite(d.lon) ? { lat: d.lat, lon: d.lon } : {}) },
      estCost: res.estMinor != null ? { amountMinor: res.estMinor, currency: d.costCurrency } : null,
      description: d.description.trim(), notes: d.notes.trim(),
      status: d.flagged ? 'needs_replan' : (activity?.status === 'replaced' ? 'replaced' : 'planned'),
      replanReason: d.flagged ? d.replanReason : null, replanNote: d.flagged ? d.replanNote.trim() : '',
      provenance: activity?.provenance || { source: 'user' }, createdAt: activity?.createdAt || new Date().toISOString(),
    };
    const clashes = overlapsFor(a, dayItems(activities, a.date).filter(x => x.id !== a.id));
    if (clashes.length) {
      const list = clashes.map(c => `${c.name} (${formatTime(c.startTime, settings)}–${formatTime(c.endTime, settings)})`).join(', ');
      const ok = await confirmDialog({ title: t('itinerary.overlapTitle'), body: t('itinerary.overlapBody', { list }), confirmLabel: t('itinerary.saveAnyway'), cancelLabel: t('itinerary.changeTimes'), tone: 'primary' });
      if (!ok) { setTimeout(() => document.getElementById('ae-startTime')?.focus()); return; }
    }
    setBusy(true);
    try {
      const next = upsertActivity(activities, a);
      await saveActivities(trip.id, next, d.flagged && activity?.status !== 'needs_replan' ? { flagged: true, activityId: a.id, reason: a.replanReason } : { activityId: a.id });
      onSaved(next, a, isNew);
    } catch (e2) { setErr(storageErrorText(e2)); } finally { setBusy(false); }
  };
  const hasCoords = Number.isFinite(d.lat) && Number.isFinite(d.lon);
  return (
    <Dialog title={isNew ? t('itinerary.addTitle') : t('itinerary.editTitle')} onClose={close} size="lg"
      footer={<><Button variant="ghost" onClick={close}>{t('actions.cancel')}</Button><Button variant="primary" icon="check" busy={busy} onClick={save} id="ae-save">{isNew ? t('itinerary.addButton') : t('form.saveChanges')}</Button></>}>
      <form id="ae" noValidate onSubmit={save} class="dialog-form">
        {err && <Notice tone="error" title={t('itinerary.saveFailed')}>{err} {t('form.inputKept')}</Notice>}
        {submitted && !res.ok && <Notice tone="error" title={t('form.errorSummary', { count: Object.keys(res.errors).length, n: Object.keys(res.errors).length })} />}
        <div class="form-grid">
          <Field id="ae-name" label={t('itinerary.name')} required error={msg(show('name'))}>
            <input id="ae-name" class="input" value={d.name} maxLength={120} onInput={e => set({ name: e.currentTarget.value })} aria-invalid={show('name') ? 'true' : undefined} aria-describedby={describedBy('ae-name', { error: show('name') })} data-autofocus />
          </Field>
          <Field id="ae-category" label={t('itinerary.category')} required error={msg(show('category'))}>
            <select id="ae-category" class="input" value={d.category} onChange={e => set({ category: e.currentTarget.value })}>
              {ACTIVITY_CATEGORIES.map(c => <option key={c} value={c}>{t(`actCat.${c}`)}</option>)}
            </select>
          </Field>
        </div>
        <div class="form-grid form-grid-3">
          <Field id="ae-date" label={t('itinerary.day')} required error={msg(show('date'))}>
            <select id="ae-date" class="input" value={d.date} onChange={e => set({ date: e.currentTarget.value })} aria-invalid={show('date') ? 'true' : undefined}>
              {activity && !days.includes(activity.date) && <option value={activity.date}>{formatDate(activity.date, settings)} ({t('itinerary.outsideShort')})</option>}
              {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field id="ae-startTime" label={t('form.startTime')} optionalText={t('form.optional')} error={msg(show('startTime'))}>
            <input id="ae-startTime" class="input" type="time" value={d.startTime} onInput={e => set({ startTime: e.currentTarget.value })} aria-invalid={show('startTime') ? 'true' : undefined} aria-describedby={describedBy('ae-startTime', { error: show('startTime') })} />
          </Field>
          <Field id="ae-endTime" label={t('form.endTime')} optionalText={t('form.optional')} error={msg(show('endTime'))}>
            <input id="ae-endTime" class="input" type="time" value={d.endTime} onInput={e => set({ endTime: e.currentTarget.value })} aria-invalid={show('endTime') ? 'true' : undefined} aria-describedby={describedBy('ae-endTime', { error: show('endTime') })} />
          </Field>
        </div>
        <label class="check"><input type="checkbox" id="ae-nextday" checked={d.endsNextDay} onChange={e => set({ endsNextDay: e.currentTarget.checked })} /><span>{t('itinerary.endsNextDay')}</span></label>
        <Field id="ae-location" label={t('itinerary.location')} optionalText={t('form.optional')} hint={hasCoords ? t('itinerary.coordsSet', { lat: number(d.lat, { maximumFractionDigits: 3 }), lon: number(d.lon, { maximumFractionDigits: 3 }) }) : t('itinerary.coordsNone')}>
          <PlaceSearch id="ae-location" value={d.locationName} placeholder={t('itinerary.locationPlaceholder')} describedby="ae-location-hint" onInput={v => set({ locationName: v })} onSelect={p => set({ locationName: p.name, lat: p.lat, lon: p.lon })} />
          {hasCoords && <button type="button" class="link-btn" onClick={() => set({ lat: undefined, lon: undefined })}>{t('itinerary.clearCoords')}</button>}
        </Field>
        <div class="form-grid form-grid-budget">
          <Field id="ae-cost" label={t('itinerary.cost')} optionalText={t('form.optional')} error={msg(show('cost'))} hint={t('itinerary.costHint')}>
            <input id="ae-cost" class="input input-money" inputMode="decimal" value={d.cost} onInput={e => set({ cost: e.currentTarget.value })} aria-invalid={show('cost') ? 'true' : undefined} aria-describedby={describedBy('ae-cost', { hint: 1, error: show('cost') })} />
          </Field>
          <Field id="ae-costCurrency" label={t('form.currency')}>
            <select id="ae-costCurrency" class="input" value={d.costCurrency} onChange={e => set({ costCurrency: e.currentTarget.value })}><CurrencyOptions extra={d.costCurrency} /></select>
          </Field>
        </div>
        <Field id="ae-description" label={t('itinerary.description')} optionalText={t('form.optional')} error={msg(show('description'))}>
          <textarea id="ae-description" class="input textarea" rows={2} value={d.description} onInput={e => set({ description: e.currentTarget.value })} />
        </Field>
        <Field id="ae-notes" label={t('itinerary.notes')} optionalText={t('form.optional')} error={msg(show('notes'))}>
          <textarea id="ae-notes" class="input textarea" rows={2} value={d.notes} placeholder={t('itinerary.notesPlaceholder')} onInput={e => set({ notes: e.currentTarget.value })} />
        </Field>
        <div class="replan-box">
          <label class="check"><input type="checkbox" id="ae-flag" checked={d.flagged} onChange={e => set({ flagged: e.currentTarget.checked })} /><span><Icon name="flag" size={16} />{t('itinerary.markReplan')}</span></label>
          <p class="field-hint">{t('itinerary.replanHint')}</p>
          {d.flagged && <>
            <ChipGroup label={t('itinerary.replanReason')} options={REPLAN_REASONS.map(r => ({ value: r, label: t(`replan.${r}`) }))} values={[d.replanReason]} onToggle={v => set({ replanReason: v })} />
            <Field id="ae-replanNote" label={t('itinerary.replanNote')} optionalText={t('form.optional')}>
              <textarea id="ae-replanNote" class="input textarea" rows={2} value={d.replanNote} onInput={e => set({ replanNote: e.currentTarget.value })} />
            </Field>
          </>}
        </div>
      </form>
    </Dialog>
  );
}

export function MoveDialog({ trip, activity, days, onClose, onMove, busy }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const opts = dayOptions(t, trip, days, settings).filter(o => o.value !== activity.date);
  const [date, setDate] = useState(opts[0]?.value);
  return (
    <Dialog title={t('itinerary.moveTitle', { name: activity.name })} onClose={onClose} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>{t('actions.cancel')}</Button><Button variant="primary" busy={busy} disabled={!date} onClick={() => onMove(date)} id="move-ok">{t('itinerary.moveConfirm')}</Button></>}>
      {opts.length ? (
        <div class="field">
          <label class="field-label" for="move-day">{t('itinerary.moveTo')}</label>
          <select id="move-day" class="input" value={date} onChange={e => setDate(e.currentTarget.value)}>{opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          <p class="field-hint">{t('itinerary.moveHint')}</p>
        </div>
      ) : <p>{t('itinerary.noOtherDays')}</p>}
    </Dialog>
  );
}

export function ReplanDialog({ activity, onClose, onSave, busy }) {
  const t = useT();
  const [reason, setReason] = useState('overcrowded');
  const [note, setNote] = useState('');
  return (
    <Dialog title={t('itinerary.replanTitle', { name: activity.name })} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>{t('actions.cancel')}</Button><Button variant="primary" icon="flag" busy={busy} onClick={() => onSave(reason, note.trim())} id="replan-ok">{t('itinerary.markReplan')}</Button></>}>
      <p class="dialog-text">{t('itinerary.replanExplain')}</p>
      <div class="field"><span class="field-label">{t('itinerary.replanReason')}</span>
        <ChipGroup label={t('itinerary.replanReason')} options={REPLAN_REASONS.map(r => ({ value: r, label: t(`replan.${r}`) }))} values={[reason]} onToggle={setReason} />
      </div>
      <div class="field"><label class="field-label" for="replan-note">{t('itinerary.replanNote')}<span class="opt">{t('form.optional')}</span></label>
        <textarea id="replan-note" class="input textarea" rows={3} value={note} onInput={e => setNote(e.currentTarget.value)} placeholder={t('itinerary.replanNotePlaceholder')} />
      </div>
    </Dialog>
  );
}
