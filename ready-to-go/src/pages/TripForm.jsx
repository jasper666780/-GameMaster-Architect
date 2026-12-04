// Create / Edit Trip. Validates on blur and on submit, keeps every value after an
// error, prevents duplicate submissions (id minted on open + busy lock), keeps an
// unsent draft in this browser, and guards against leaving with unsaved changes.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { Field, describedBy, Segmented, ChipGroup, Stepper, Button, PageHeader, ErrorSummary, Notice, BackLink, Skeleton, EmptyState, LinkButton, Card } from '../components/ui.jsx';
import { PlaceSearch } from '../components/PlaceSearch.jsx';
import { Photo } from '../components/Photo.jsx';
import { Icon } from '../components/Icon.jsx';
import { CurrencyOptions } from '../data/currencies.jsx';
import { TRIP_TYPES, TRAVEL_STYLES, INTEREST_SUGGESTIONS, REQUIREMENT_SUGGESTIONS, DAY_TRIP_TYPES } from '../domain/constants.js';
import { validateTrip } from '../domain/validation.js';
import { defaultDates, tripDuration } from '../domain/trips.js';
import { todayISO, diffDays, isValidISO } from '../domain/dates.js';
import { minorToInput, majorToMinor, isValidCurrency } from '../domain/money.js';
import { newId } from '../domain/ids.js';
import { saveTrip } from '../state/actions.js';
import { toast } from '../state/ui.js';
import { storageErrorText, catalogFor } from '../state/selectors.js';
import { loadDraft, saveDraft, clearDraft, takeTripPrefill } from '../state/drafts.js';
import { navigate, setNavigationGuard, clearNavigationGuard } from '../app/router.js';
import { getIntlLocale } from '../i18n/engine.js';
import { durationText, regionName, travellersText, money, formatDateRange, formatTime } from '../i18n/format.js';
import { loadCatalog } from '../data/catalog.js';
import { parseAmount } from '../domain/money.js';

const TYPE_ICON = { half_day: 'clock', full_day: 'sun', weekend: 'calendar', multi_day: 'route', international: 'plane' };
const STYLE_MAP = { beaches: 'beaches', outdoors: 'nature', museums: 'culture', food_tours: 'food', shopping: 'shopping', sightseeing: 'sightseeing', wellness: 'relaxation' };

function fromSettings(settings, t) {
  const styles = new Set();
  for (const a of settings.travel.activities || []) if (STYLE_MAP[a]) styles.add(STYLE_MAP[a]);
  if (settings.travel.budgetStyle === 'luxury') styles.add('luxury');
  if (settings.travel.budgetStyle === 'budget') styles.add('budget');
  const req = [];
  if (settings.travel.crowds === 'avoid') req.push(t('req.avoid_crowds.text'));
  if ((settings.travel.accessibility || []).length) req.push(`${t('settings.accessibility')}: ${settings.travel.accessibility.map(a => t(`pref.access.${a}`)).join(', ')}.`);
  if (settings.travel.accessibilityNotes) req.push(settings.travel.accessibilityNotes);
  return { styles: [...styles], requirements: req.join(' ') };
}
function emptyDraft(settings, t) {
  const p = fromSettings(settings, t);
  return {
    destinationName: '', destination: {}, originName: '', origin: {},
    tripType: 'multi_day', ...defaultDates('multi_day'), startTime: '09:00', endTime: '17:00',
    adults: '2', children: '0', budget: '', currency: settings.currency,
    styles: p.styles, interests: [], requirements: p.requirements,
  };
}
/** A trip the assistant drafted from a description, mapped onto the form. Nothing is saved:
 * the person reviews it and the form validates it on save as usual. */
function fromAssistantDraft(base, g) {
  const ccy = g.currency && isValidCurrency(g.currency) ? g.currency : base.currency;
  const dayTrip = g.tripType === 'half_day' || g.tripType === 'full_day';
  const tripType = g.tripType || base.tripType;
  const dates = g.startDate ? { startDate: g.startDate, endDate: dayTrip ? g.startDate : (g.endDate || g.startDate) } : defaultDates(tripType);
  return {
    ...base, ...dates, tripType,
    destinationName: g.destinationName || '', destination: g.countryCode ? { countryCode: g.countryCode } : {},
    startTime: g.startTime || base.startTime, endTime: g.endTime || base.endTime,
    adults: g.adults != null ? String(g.adults) : base.adults, children: g.children != null ? String(g.children) : base.children,
    budget: g.budgetAmount > 0 ? minorToInput(majorToMinor(g.budgetAmount, ccy), ccy, getIntlLocale()) : base.budget, currency: ccy,
    styles: g.styles?.length ? g.styles : base.styles,
    interests: (g.interests || []).map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 20),
    requirements: g.requirements || base.requirements,
  };
}
function draftFromTrip(trip) {
  return {
    destinationName: trip.destination?.name || '', destination: { countryCode: trip.destination?.countryCode, lat: trip.destination?.lat, lon: trip.destination?.lon, catalogId: trip.destination?.catalogId },
    originName: trip.origin?.name || '', origin: { countryCode: trip.origin?.countryCode, lat: trip.origin?.lat, lon: trip.origin?.lon },
    tripType: trip.tripType, startDate: trip.startDate, endDate: trip.endDate || trip.startDate, startTime: trip.startTime || '09:00', endTime: trip.endTime || '17:00',
    adults: String(trip.travellers?.adults ?? 1), children: String(trip.travellers?.children ?? 0),
    budget: trip.budget?.amountMinor ? minorToInput(trip.budget.amountMinor, trip.budget.currency, getIntlLocale()) : '', currency: trip.budget?.currency || 'USD',
    styles: trip.styles || [], interests: trip.interests || [], requirements: trip.requirements || '',
  };
}

function FormSkeleton() {
  return <div class="page-inner form-layout" role="status"><div class="form-main">{[0, 1, 2].map(i => <div class="card form-section" key={i}><Skeleton w="30%" h={24} /><Skeleton h={48} /><Skeleton h={48} /></div>)}</div></div>;
}

export function TripForm({ params, routeName }) {
  const t = useT();
  return (
    <div class="page page-form">
      <DataGate skeleton={<><div class="page-inner"><PageHeader title={routeName === 'edit' ? t('form.editTitle') : t('form.createTitle')} /></div><FormSkeleton /></>}>
        {() => <TripFormInner params={params} isEdit={routeName === 'edit'} />}
      </DataGate>
    </div>
  );
}

function TripFormInner({ params, isEdit }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const existing = useStore(s => ({ v: isEdit ? s.trips[params.id] : null })).v;
  const catalog = useStore(s => ({ v: s.catalog.items })).v;
  const draftKey = isEdit ? `edit-${params.id}` : 'create';
  const idRef = useRef(isEdit ? params.id : newId('t'));
  const [restored, setRestored] = useState(false);
  const baseFromDraft = useRef(null);
  const initial = useMemo(() => {
    if (isEdit && !existing) return null;
    const base = isEdit ? draftFromTrip(existing) : emptyDraft(settings, t);
    const prefill = !isEdit ? takeTripPrefill() : null;
    if (prefill?.assistantDraft) return fromAssistantDraft(base, prefill.assistantDraft);
    if (prefill) return { ...base, destinationName: prefill.name, destination: { countryCode: prefill.countryCode, lat: prefill.lat, lon: prefill.lon, catalogId: prefill.catalogId }, currency: base.currency };
    const saved = loadDraft(draftKey);
    if (saved?.draft) { if (!isEdit && saved.id) idRef.current = saved.id; if (isEdit && saved.base) baseFromDraft.current = saved.base; setTimeout(() => setRestored(true)); return { ...base, ...saved.draft }; }
    return base;
  }, []);
  // `pristine` is the version of the trip this form started from (for edits: only the fields the form edits).
  const pristine = useRef(baseFromDraft.current || (isEdit && existing ? JSON.stringify(draftFromTrip(existing)) : JSON.stringify(initial)));
  const [d, setD] = useState(initial);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [, rerender] = useState(0);
  const conflictRef = useRef(null);
  const done = useRef(false);
  useEffect(() => { loadCatalog().catch(() => {}); }, []);

  const dirty = !!initial && JSON.stringify(d) !== pristine.current;
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;
  useEffect(() => {
    const g = () => dirtyRef.current && !done.current;
    setNavigationGuard(g);
    return () => clearNavigationGuard(g);
  }, []);
  useEffect(() => {
    if (done.current || !initial) return undefined;
    const id = setTimeout(() => { if (dirty) saveDraft(draftKey, { id: idRef.current, draft: d, base: isEdit ? pristine.current : undefined }); else clearDraft(draftKey); }, 350);
    return () => clearTimeout(id);
  }, [d]);
  // Another tab or device changed this trip (the fields this form edits) or deleted it while it was open here.
  // Opening the trip elsewhere or editing its exchange rates doesn't count. Nothing is overwritten silently.
  const latest = isEdit && existing ? JSON.stringify(draftFromTrip(existing)) : null;
  useEffect(() => {
    if (!latest || done.current || busy || latest === pristine.current) return;
    if (!dirtyRef.current) { pristine.current = latest; setD(JSON.parse(latest)); } // nothing typed here yet: just show the latest
  }, [latest]);
  const changedElsewhere = !!latest && !done.current && !busy && latest !== pristine.current;
  const deletedElsewhere = isEdit && !!initial && !existing && !done.current;
  const loadLatest = () => { pristine.current = latest; setD(JSON.parse(latest)); setTouched({}); setSubmitted(false); setRestored(false); clearDraft(draftKey); };
  const keepMine = () => { pristine.current = latest; rerender(x => x + 1); };
  if (!initial) {
    return <div class="page-inner"><EmptyState icon="suitcase" title={t('trip.notFoundTitle')} body={t('trip.notFoundBody')}><LinkButton href="#trips" variant="primary" onClick={e => { e.preventDefault(); navigate('#trips'); }}>{t('trip.backToTrips')}</LinkButton></EmptyState></div>;
  }

  const today = todayISO();
  const res = validateTrip(d, { today, locale: getIntlLocale() });
  const show = f => (submitted || touched[f]) ? res.errors[f] : null;
  const msg = e => (e ? t(e.key, e.params) : null);
  const set = patch => { setD(prev => ({ ...prev, ...patch })); setSaveError(null); };
  const touch = f => () => setTouched(x => ({ ...x, [f]: true }));
  const dayTrip = DAY_TRIP_TYPES.includes(d.tripType);

  const labels = {
    destination: t('form.destination'), origin: t('form.origin'), tripType: t('form.tripType'), startDate: dayTrip ? t('form.date') : t('form.departure'), endDate: t('form.return'),
    startTime: t('form.startTime'), endTime: t('form.endTime'), adults: t('form.adults'), children: t('form.children'), budget: t('form.budget'), currency: t('form.currency'), requirements: t('form.requirements'),
  };
  const visibleErrors = submitted ? Object.fromEntries(Object.entries(res.errors).map(([k, v]) => [k, msg(v)])) : {};

  // Hints (never applied silently)
  let typeHint = null;
  if (!dayTrip && isValidISO(d.startDate) && isValidISO(d.endDate) && d.endDate >= d.startDate) {
    const n = diffDays(d.startDate, d.endDate) + 1;
    if (d.tripType === 'multi_day' && n >= 2 && n <= 3) typeHint = { type: 'weekend', text: t('form.hintWeekend') };
  }
  if (d.destination?.countryCode && d.origin?.countryCode && d.destination.countryCode !== d.origin.countryCode && d.tripType === 'multi_day') typeHint = { type: 'international', text: t('form.hintInternational') };

  const submit = async e => {
    e?.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (changedElsewhere) { conflictRef.current?.focus(); return; }
    if (!res.ok) return;
    setBusy(true); setSaveError(null);
    const v = res.value;
    const trip = {
      ...(existing || {}),
      id: idRef.current,
      destination: { name: d.destinationName.trim(), ...(d.destination || {}) },
      origin: { name: d.originName.trim(), ...(d.origin || {}) },
      ...v,
      styles: d.styles, interests: d.interests, requirements: d.requirements.trim(),
      rates: existing?.rates || {},
    };
    for (const k of ['destination', 'origin']) for (const f of ['countryCode', 'lat', 'lon', 'catalogId']) if (trip[k][f] == null) delete trip[k][f];
    try {
      await saveTrip(trip, { isNew: !isEdit || !existing });
      done.current = true;
      clearDraft(draftKey);
      clearNavigationGuard();
      toast(isEdit ? t('form.updated', { name: trip.destination.name }) : t('form.created', { name: trip.destination.name }));
      navigate(`#trip-${trip.id}`, { replace: !isEdit });
    } catch (err) {
      setSaveError(storageErrorText(err));
    } finally { setBusy(false); }
  };

  const dest = catalogFor({ destination: { name: d.destinationName, catalogId: d.destination?.catalogId } }, catalog);
  const datesOk = dayTrip ? (isValidISO(d.startDate) && /^\d\d:\d\d$/.test(d.startTime) && /^\d\d:\d\d$/.test(d.endTime)) : (isValidISO(d.startDate) && isValidISO(d.endDate) && d.endDate >= d.startDate);
  const dur = datesOk ? tripDuration({ tripType: d.tripType, startDate: d.startDate, endDate: dayTrip ? d.startDate : d.endDate, startTime: d.startTime, endTime: d.endTime }) : null;
  const trav = /^\d+$/.test(d.adults) && Number(d.adults) >= 1 && /^\d*$/.test(d.children) ? { adults: Number(d.adults), children: Number(d.children || 0) } : null;
  const budgetPreview = (() => { const b = parseAmount(d.budget, d.currency, getIntlLocale()); return b.ok ? money(b.minor, d.currency) : null; })();

  return (
    <>
      <div class="page-inner">
        <PageHeader
          back={<BackLink href={isEdit ? `#trip-${params.id}` : '#trips'} onClick={e => { e.preventDefault(); navigate(isEdit ? `#trip-${params.id}` : '#trips'); }}>{isEdit ? t('trip.backToTrip') : t('nav.trips')}</BackLink>}
          title={isEdit ? t('form.editTitle') : t('form.createTitle')}
          subtitle={isEdit ? (existing?.destination?.name || d.destinationName) : t('form.createSub')} />
      </div>
      <form class="page-inner form-layout" id="tf" noValidate onSubmit={submit} aria-describedby="tf-reqnote">
        <div class="form-main">
          <p class="req-note" id="tf-reqnote"><span class="req" aria-hidden="true">*</span> {t('form.requiredNote')}</p>
          {changedElsewhere && <div ref={conflictRef} tabIndex={-1} class="notice-focus" data-testid="conflict"><Notice tone="warn" title={t('form.conflictTitle')} actions={<><Button size="sm" variant="secondary" onClick={loadLatest} id="conflict-load">{t('form.conflictLoad')}</Button><Button size="sm" variant="ghost" onClick={keepMine} id="conflict-keep">{t('form.conflictKeep')}</Button></>}>{t('form.conflictBody')}</Notice></div>}
          {deletedElsewhere && <Notice tone="warn" title={t('form.deletedTitle')}>{t('form.deletedBody')}</Notice>}
          {restored && <Notice tone="info" title={t('form.draftRestored')} actions={<Button size="sm" variant="ghost" onClick={() => { clearDraft(draftKey); setD(isEdit && existing ? draftFromTrip(existing) : isEdit ? JSON.parse(pristine.current) : emptyDraft(settings, t)); if (latest) pristine.current = latest; setRestored(false); setTouched({}); setSubmitted(false); }}>{t('form.startOver')}</Button>}>{t('form.draftRestoredBody')}</Notice>}
          {saveError && <Notice tone="error" title={t('form.saveFailed')} actions={<Button size="sm" variant="primary" icon="refresh" onClick={submit} busy={busy}>{t('states.retry')}</Button>}>{saveError} {t('form.inputKept')}</Notice>}
          <ErrorSummary errors={visibleErrors} labels={labels} formId="tf" />

          <fieldset class="card form-section">
            <legend class="form-section-title"><Icon name="pin" />{t('form.sectionWhere')}</legend>
            <div class="form-grid">
              <Field id="tf-destination" label={labels.destination} required error={msg(show('destination'))} hint={t('form.destinationHint')}>
                <PlaceSearch id="tf-destination" value={d.destinationName} required invalid={!!show('destination')} describedby={describedBy('tf-destination', { hint: 1, error: show('destination') })}
                  placeholder={t('form.destinationPlaceholder')} onInput={v => set({ destinationName: v, destination: {} })} onSelect={p => { set({ destinationName: p.name, destination: { countryCode: p.countryCode, lat: p.lat, lon: p.lon, catalogId: p.catalogId } }); setTouched(x => ({ ...x, destination: true })); }} />
              </Field>
              <Field id="tf-origin" label={labels.origin} optionalText={t('form.optional')} error={msg(show('origin'))}>
                <PlaceSearch id="tf-origin" value={d.originName} invalid={!!show('origin')} placeholder={t('form.originPlaceholder')} onInput={v => set({ originName: v, origin: {} })} onSelect={p => set({ originName: p.name, origin: { countryCode: p.countryCode, lat: p.lat, lon: p.lon } })} />
              </Field>
            </div>
          </fieldset>

          <fieldset class="card form-section">
            <legend class="form-section-title"><Icon name="calendar" />{t('form.sectionWhen')}</legend>
            <div class="field">
              <span class="field-label" id="tf-tripType-label">{labels.tripType}<span class="req" aria-hidden="true">*</span></span>
              <div id="tf-tripType" tabIndex={-1}>
                <Segmented name="tripType" label={labels.tripType} value={d.tripType} idPrefix="tf-type" onChange={v => set({ tripType: v })} options={TRIP_TYPES.map(v => ({ value: v, label: t(`tripType.${v}`), icon: TYPE_ICON[v] }))} />
              </div>
              <p class="field-hint">{t(`tripType.${d.tripType}.hint`)}</p>
              {typeHint && <p class="field-suggest"><Icon name="sparkle" size={16} />{typeHint.text} <button type="button" class="link-btn" onClick={() => set({ tripType: typeHint.type })}>{t('form.useType', { type: t(`tripType.${typeHint.type}`) })}</button></p>}
            </div>
            <div class="form-grid">
              <Field id="tf-startDate" label={labels.startDate} required error={msg(show('startDate'))} warning={!show('startDate') && res.warnings.startDate ? msg(res.warnings.startDate) : null}>
                <input id="tf-startDate" class="input" type="date" value={d.startDate} min="1900-01-01" max="2200-12-31" onInput={e => set({ startDate: e.currentTarget.value })} onBlur={touch('startDate')} aria-invalid={show('startDate') ? 'true' : undefined} aria-describedby={describedBy('tf-startDate', { error: show('startDate'), warning: res.warnings.startDate })} required />
              </Field>
              {dayTrip ? (
                <div class="form-grid-2">
                  <Field id="tf-startTime" label={labels.startTime} required error={msg(show('startTime'))}>
                    <input id="tf-startTime" class="input" type="time" value={d.startTime} onInput={e => set({ startTime: e.currentTarget.value })} onBlur={touch('startTime')} aria-invalid={show('startTime') ? 'true' : undefined} aria-describedby={describedBy('tf-startTime', { error: show('startTime') })} required />
                  </Field>
                  <Field id="tf-endTime" label={labels.endTime} required error={msg(show('endTime'))}>
                    <input id="tf-endTime" class="input" type="time" value={d.endTime} onInput={e => set({ endTime: e.currentTarget.value })} onBlur={touch('endTime')} aria-invalid={show('endTime') ? 'true' : undefined} aria-describedby={describedBy('tf-endTime', { error: show('endTime') })} required />
                  </Field>
                </div>
              ) : (
                <Field id="tf-endDate" label={labels.endDate} required error={msg(show('endDate'))}>
                  <input id="tf-endDate" class="input" type="date" value={d.endDate} min={d.startDate || '1900-01-01'} max="2200-12-31" onInput={e => set({ endDate: e.currentTarget.value })} onBlur={touch('endDate')} aria-invalid={show('endDate') ? 'true' : undefined} aria-describedby={describedBy('tf-endDate', { error: show('endDate') })} required />
                </Field>
              )}
            </div>
          </fieldset>

          <fieldset class="card form-section">
            <legend class="form-section-title"><Icon name="users" />{t('form.sectionWho')}</legend>
            <div class="form-grid">
              <Field id="tf-adults" label={labels.adults} required error={msg(show('adults'))} hint={t('form.adultsHint')}>
                <Stepper id="tf-adults" label={labels.adults} value={d.adults} min={1} max={50} error={show('adults')} describedby={describedBy('tf-adults', { hint: 1, error: show('adults') })} onChange={v => { set({ adults: v }); setTouched(x => ({ ...x, adults: true })); }} />
              </Field>
              <Field id="tf-children" label={labels.children} error={msg(show('children'))} hint={t('form.childrenHint')}>
                <Stepper id="tf-children" label={labels.children} value={d.children} min={0} max={50} error={show('children')} describedby={describedBy('tf-children', { hint: 1, error: show('children') })} onChange={v => { set({ children: v }); setTouched(x => ({ ...x, children: true })); }} />
              </Field>
            </div>
          </fieldset>

          <fieldset class="card form-section">
            <legend class="form-section-title"><Icon name="wallet" />{t('form.sectionBudget')}</legend>
            <div class="form-grid form-grid-budget">
              <Field id="tf-budget" label={labels.budget} optionalText={t('form.optional')} error={msg(show('budget'))} hint={t('form.budgetHint')}>
                <input id="tf-budget" class="input input-money" inputMode="decimal" autocomplete="off" value={d.budget} placeholder="0" onInput={e => set({ budget: e.currentTarget.value })} onBlur={touch('budget')} aria-invalid={show('budget') ? 'true' : undefined} aria-describedby={describedBy('tf-budget', { hint: 1, error: show('budget') })} />
              </Field>
              <Field id="tf-currency" label={labels.currency} required error={msg(show('currency'))}>
                <select id="tf-currency" class="input" value={d.currency} onChange={e => set({ currency: e.currentTarget.value })}><CurrencyOptions extra={d.currency} /></select>
              </Field>
            </div>
          </fieldset>

          <fieldset class="card form-section">
            <legend class="form-section-title"><Icon name="sparkle" />{t('form.sectionStyle')}</legend>
            <div class="field">
              <span class="field-label">{t('form.styles')}</span>
              <ChipGroup label={t('form.styles')} idPrefix="tf-style" options={TRAVEL_STYLES.map(v => ({ value: v, label: t(`style.${v}`) }))} values={d.styles} onToggle={v => set({ styles: d.styles.includes(v) ? d.styles.filter(x => x !== v) : [...d.styles, v] })} />
            </div>
            <InterestsField t={t} values={d.interests} onChange={interests => set({ interests })} />
            <Field id="tf-requirements" label={labels.requirements} optionalText={t('form.optional')} error={msg(show('requirements'))} hint={t('form.requirementsHint')}>
              <textarea id="tf-requirements" class="input textarea" rows={4} value={d.requirements} placeholder={t('form.requirementsPlaceholder')} onInput={e => set({ requirements: e.currentTarget.value })} aria-describedby={describedBy('tf-requirements', { hint: 1, error: show('requirements') })} />
              <div class="chips chips-sm" role="group" aria-label={t('form.requirementSuggestions')}>
                {REQUIREMENT_SUGGESTIONS.map(r => (
                  <button type="button" key={r} class="chip chip-add" onClick={() => { const txt = t(`req.${r}.text`); if (!d.requirements.includes(txt)) set({ requirements: (d.requirements.trim() ? d.requirements.trim() + ' ' : '') + txt }); }}>
                    <Icon name="plus" size={14} />{t(`req.${r}`)}
                  </button>
                ))}
              </div>
            </Field>
          </fieldset>
        </div>

        <aside class="form-aside">
          <Card class="summary-card">
            <Photo src={dest?.image.card} color={dest?.image.color || '#e8dfcf'} fallbackLabel={d.destinationName || t('form.summaryNoDest')} />
            <div class="summary-body">
              <p class="summary-eyebrow">{t('form.summary')}</p>
              <h2 class="summary-title"><bdi>{d.destinationName || t('form.summaryNoDest')}</bdi></h2>
              {d.destination?.countryCode && <p class="summary-meta">{regionName(d.destination.countryCode)}</p>}
              <dl class="summary-facts">
                <div><dt>{t('form.tripType')}</dt><dd>{t(`tripType.${d.tripType}`)}</dd></div>
                <div><dt>{t('trip.dates')}</dt><dd data-testid="summary-dates">{!isValidISO(d.startDate) ? '—' : dayTrip
                  ? <>{formatDateRange(d.startDate, d.startDate, settings)}{/^\d\d:\d\d$/.test(d.startTime) && /^\d\d:\d\d$/.test(d.endTime) ? ` · ${formatTime(d.startTime, settings)}–${formatTime(d.endTime, settings)}` : ''}</>
                  : isValidISO(d.endDate) && d.endDate >= d.startDate ? formatDateRange(d.startDate, d.endDate, settings) : '—'}</dd></div>
                <div><dt>{t('trip.duration')}</dt><dd>{dur ? durationText(dur) : '—'}</dd></div>
                <div><dt>{t('trip.travellers')}</dt><dd>{trav ? travellersText(trav) : '—'}</dd></div>
                <div><dt>{t('trip.budget')}</dt><dd>{budgetPreview || '—'}</dd></div>
              </dl>
            </div>
          </Card>
          <div class="form-actions">
            <Button variant="ghost" onClick={() => navigate(isEdit ? `#trip-${params.id}` : '#trips')}>{t('actions.cancel')}</Button>
            <Button type="submit" variant="primary" icon="check" busy={busy} id="tf-submit">{isEdit ? t('form.saveChanges') : t('form.createButton')}</Button>
          </div>
          {busy && <p class="form-busy" role="status">{isEdit ? t('form.saving') : t('form.creating')}</p>}
        </aside>
      </form>
    </>
  );
}

function InterestsField({ t, values, onChange }) {
  const [text, setText] = useState('');
  const add = v => { const s = v.trim(); if (s && !values.includes(s) && values.length < 20) onChange([...values, s]); setText(''); };
  const custom = values.filter(v => !INTEREST_SUGGESTIONS.includes(v));
  return (
    <div class="field">
      <label class="field-label" for="tf-interest">{t('form.interests')}<span class="opt">{t('form.optional')}</span></label>
      <ChipGroup label={t('form.interests')} options={INTEREST_SUGGESTIONS.map(v => ({ value: v, label: t(`interest.${v}`) }))} values={values} onToggle={v => onChange(values.includes(v) ? values.filter(x => x !== v) : [...values, v])} />
      {custom.length > 0 && (
        <ul class="tag-list">{custom.map(c => <li key={c} class="tag"><bdi>{c}</bdi><button type="button" aria-label={t('actions.removeNamed', { name: c })} onClick={() => onChange(values.filter(x => x !== c))}><Icon name="x" size={14} /></button></li>)}</ul>
      )}
      <div class="inline-add">
        <input id="tf-interest" class="input" value={text} maxLength={40} placeholder={t('form.interestPlaceholder')} onInput={e => setText(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(text); } }} />
        <Button variant="secondary" icon="plus" onClick={() => add(text)} disabled={!text.trim()}>{t('actions.add')}</Button>
      </div>
    </div>
  );
}
