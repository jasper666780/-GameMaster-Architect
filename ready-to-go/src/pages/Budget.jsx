import { useMemo, useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { TripSelect } from '../components/TripPicker.jsx';
import { TripNotFound } from './TripDetails.jsx';
import { ExpenseEditor } from '../components/ExpenseEditor.jsx';
import { PageHeader, Button, IconButton, Segmented, Meter, EmptyState, SkeletonCards, Notice, Badge, BackLink, LinkButton, Skeleton } from '../components/ui.jsx';
import { Icon, EXPENSE_ICON, ACTIVITY_ICON } from '../components/Icon.jsx';
import { summarizeBudget, budgetsByCurrency } from '../domain/budget.js';
import { EXPENSE_CATEGORIES, ACTIVITY_TO_EXPENSE } from '../domain/constants.js';
import { parseRate } from '../domain/money.js';
import { saveExpenses, saveTrip } from '../state/actions.js';
import { confirmDialog, toast } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { money, percent, formatDate, number } from '../i18n/format.js';
import { getIntlLocale } from '../i18n/engine.js';
import { navigate } from '../app/router.js';
import { sortTrips, tripStatus } from '../domain/trips.js';
import { tripDatesText, StatusBadge } from '../components/TripCard.jsx';
import { setAssistantPrompt } from '../ai/agent/session.js';

const go = h => e => { e.preventDefault(); navigate(h); };

export function Budget({ params }) {
  const t = useT();
  return (
    <div class="page page-budget">
      <DataGate skeleton={<div class="page-inner"><PageHeader title={t('budget.title')} /><div class="tiles">{[0, 1, 2, 3].map(i => <div class="tile card" key={i}><Skeleton w="50%" h={14} /><Skeleton w="70%" h={28} /></div>)}</div><SkeletonCards count={2} kind="row" /></div>}>
        {() => params.id ? <TripBudget id={params.id} /> : <BudgetOverview />}
      </DataGate>
    </div>
  );
}

function BudgetOverview() {
  const t = useT();
  const tripsMap = useStore(s => ({ v: s.trips })).v;
  const itins = useStore(s => ({ v: s.itins })).v;
  const exps = useStore(s => ({ v: s.expenses })).v;
  const settings = useStore(s => ({ v: s.settings })).v;
  const trips = useMemo(() => sortTrips(Object.values(tripsMap), 'departure'), [tripsMap]);
  const totals = budgetsByCurrency(trips);
  return (
    <div class="page-inner">
      <PageHeader title={t('budget.title')} subtitle={t('budget.overviewSub')} />
      {!trips.length ? (
        <div class="card"><EmptyState icon="wallet" title={t('budget.noTripsTitle')} body={t('budget.noTripsBody')}><LinkButton href="#create" variant="primary" icon="plus" onClick={go('#create')}>{t('home.createFirst')}</LinkButton></EmptyState></div>
      ) : (
        <>
          <section aria-labelledby="tot-h" class="overview-totals">
            <h2 id="tot-h" class="section-title">{t('budget.totalsByCurrency')}</h2>
            <p class="section-sub">{t('budget.noMixing')}</p>
            <div class="tiles">{totals.map(b => <div class="tile card" key={b.currency}><span class="tile-label">{b.currency}</span><span class="tile-value">{money(b.minor, b.currency)}</span></div>)}</div>
          </section>
          <section aria-labelledby="bt-h">
            <h2 id="bt-h" class="section-title">{t('budget.byTrip')}</h2>
            <ul class="budget-trip-list">
              {trips.map(tr => {
                const s = summarizeBudget(tr, exps[tr.id] || [], itins[tr.id] || []);
                return (
                  <li key={tr.id} class="card budget-trip">
                    <div class="bt-head">
                      <a href={`#budget-${tr.id}`} onClick={go(`#budget-${tr.id}`)} class="bt-name"><bdi>{tr.destination.name}</bdi></a>
                      <StatusBadge trip={tr} />
                    </div>
                    <p class="muted-text">{tripDatesText(tr, settings)}</p>
                    {s.budgetMinor > 0 ? <>
                      <Meter value={s.actual.minor} max={s.budgetMinor} label={t('budget.spentOf', { name: tr.destination.name })} valueText={percent(s.percentSpent)} />
                      <dl class="kv kv-inline kv-3">
                        <div><dt>{t('trip.budget')}</dt><dd>{money(s.budgetMinor, s.currency)}</dd></div>
                        <div><dt>{t('budget.actual')}</dt><dd>{money(s.actual.minor, s.currency)}</dd></div>
                        <div><dt>{s.remainingMinor < 0 ? t('budget.over') : t('budget.remaining')}</dt><dd class={s.remainingMinor < 0 ? 'neg' : ''}>{money(Math.abs(s.remainingMinor), s.currency)}</dd></div>
                      </dl>
                    </> : <p class="muted-text">{t('trip.noBudgetSet')} · {t('budget.actual')}: {money(s.actual.minor, s.currency)}</p>}
                    {s.hasUnconverted && <p class="small-note"><Icon name="info" size={14} />{t('budget.unconvertedNote')}</p>}
                    <LinkButton href={`#budget-${tr.id}`} variant="ghost" iconEnd="arrowRight" onClick={go(`#budget-${tr.id}`)}>{t('budget.open')}</LinkButton>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function CategoryBars({ s, t }) {
  const max = Math.max(1, ...EXPENSE_CATEGORIES.map(c => Math.max(s.actual.byCategory[c], s.estimated.byCategory[c])));
  const rows = EXPENSE_CATEGORIES.filter(c => s.actual.byCategory[c] || s.estimated.byCategory[c]);
  if (!rows.length) return <p class="muted-text">{t('budget.noCategoryData')}</p>;
  return (
    <div class="cat-bars">
      <div class="legend" aria-hidden="true"><span><i class="sw sw-actual" />{t('budget.actual')}</span><span><i class="sw sw-planned" />{t('budget.planned')}</span></div>
      <table class="cat-table">
        <caption class="visually-hidden">{t('budget.byCategory')}</caption>
        <thead class="visually-hidden"><tr><th scope="col">{t('budget.category')}</th><th scope="col">{t('budget.actual')}</th><th scope="col">{t('budget.planned')}</th></tr></thead>
        <tbody>
          {rows.map(c => (
            <tr key={c} data-cat={c}>
              <th scope="row" class="cb-label"><Icon name={EXPENSE_ICON[c]} size={16} />{t(`expCat.${c}`)}</th>
              <td class="cb-bars" colSpan={1}>
                <div class="cb-track" title={`${t('budget.actual')}: ${money(s.actual.byCategory[c], s.currency)}`}>{s.actual.byCategory[c] > 0 && <span class="cb-bar cb-actual" style={{ inlineSize: `${(s.actual.byCategory[c] / max) * 100}%` }} />}</div>
                <div class="cb-track" title={`${t('budget.planned')}: ${money(s.estimated.byCategory[c], s.currency)}`}>{s.estimated.byCategory[c] > 0 && <span class="cb-bar cb-planned" style={{ inlineSize: `${(s.estimated.byCategory[c] / max) * 100}%` }} />}</div>
              </td>
              <td class="cb-values"><span class="cb-v-actual">{money(s.actual.byCategory[c], s.currency)}</span><span class="cb-v-planned">{money(s.estimated.byCategory[c], s.currency)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SpendingMix({ s, t }) {
  const total = s.actual.minor;
  const parts = EXPENSE_CATEGORIES.map((c, i) => ({ c, i, v: s.actual.byCategory[c] })).filter(p => p.v > 0);
  if (!total) return <p class="muted-text">{t('budget.noActualYet')}</p>;
  return (
    <div class="mix">
      <div class="mix-bar" role="img" aria-label={t('budget.mixAria')}>
        {parts.map(p => <span key={p.c} class={`mix-seg cat-${p.i + 1}`} style={{ flexGrow: p.v }} title={`${t(`expCat.${p.c}`)}: ${money(p.v, s.currency)} (${percent((p.v / total) * 100)})`} />)}
      </div>
      <ul class="mix-legend">
        {parts.map(p => <li key={p.c}><i class={`sw cat-${p.i + 1}`} /><span class="ml-name">{t(`expCat.${p.c}`)}</span><span class="ml-pct">{percent((p.v / total) * 100)}</span><span class="ml-amt">{money(p.v, s.currency)}</span></li>)}
      </ul>
    </div>
  );
}

function RateForm({ trip, ccy, existing, t, onDone }) {
  const [val, setVal] = useState(existing ? number(existing.rate, { maximumFractionDigits: 6, useGrouping: false }) : '');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async e => {
    e.preventDefault();
    if (busy) return;
    const r = parseRate(val, getIntlLocale());
    if (!r.ok) { setErr(t(`validation.rate_${r.reason}`)); return; }
    setBusy(true);
    try { await saveTrip({ ...trip, rates: { ...(trip.rates || {}), [ccy]: { rate: r.rate, enteredAt: new Date().toISOString() } } }); toast(t('budget.rateSaved', { ccy })); onDone?.(); }
    catch (e2) { setErr(storageErrorText(e2)); } finally { setBusy(false); }
  };
  return (
    <form class="rate-form" onSubmit={save} noValidate>
      <label for={`rate-${ccy}`} class="rate-label">1 {ccy} =</label>
      <input id={`rate-${ccy}`} class="input input-sm input-money" inputMode="decimal" value={val} onInput={e => { setVal(e.currentTarget.value); setErr(null); }} aria-invalid={err ? 'true' : undefined} aria-describedby={err ? `rate-${ccy}-err` : `rate-${ccy}-hint`} />
      <span class="rate-ccy">{trip.budget.currency}</span>
      <Button type="submit" size="sm" variant="secondary" busy={busy}>{t('budget.saveRate')}</Button>
      {err ? <p class="field-error" id={`rate-${ccy}-err`} role="alert"><Icon name="alert" size={14} />{err}</p> : <p class="field-hint" id={`rate-${ccy}-hint`}>{t('budget.rateHint')}</p>}
    </form>
  );
}

function TripBudget({ id }) {
  const t = useT();
  const trip = useStore(s => ({ v: s.trips[id] })).v;
  const exps = useStore(s => ({ v: s.expenses[id] })).v || [];
  const acts = useStore(s => ({ v: s.itins[id] })).v || [];
  const settings = useStore(s => ({ v: s.settings })).v;
  const [editing, setEditing] = useState(null);
  const [kind, setKind] = useState('all');
  const [cat, setCat] = useState('all');
  const [editRate, setEditRate] = useState(null);
  if (!trip) return <TripNotFound />;
  const s = summarizeBudget(trip, exps, acts);
  const ccy = s.currency;
  const list = exps.filter(e => (kind === 'all' || e.kind === kind) && (cat === 'all' || e.category === cat)).sort((a, b) => (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || ''));
  const itinCosts = acts.filter(a => a.estCost?.amountMinor > 0 && a.status !== 'replaced');
  const del = async e => {
    if (!(await confirmDialog({ title: t('budget.deleteTitle', { name: e.description }), body: t('budget.deleteBody'), confirmLabel: t('budget.deleteConfirm') }))) return;
    try { await saveExpenses(id, exps.filter(x => x.id !== e.id)); toast(t('budget.deleted', { name: e.description })); }
    catch (err) { toast(`${t('budget.saveFailed')} ${storageErrorText(err)}`, 'error'); }
  };
  const removeRate = async c => {
    if (!(await confirmDialog({ title: t('budget.removeRateTitle', { ccy: c }), body: t('budget.removeRateBody'), confirmLabel: t('budget.removeRate') }))) return;
    const rates = { ...(trip.rates || {}) }; delete rates[c];
    try { await saveTrip({ ...trip, rates }); toast(t('budget.rateRemoved', { ccy: c })); } catch (err) { toast(storageErrorText(err), 'error'); }
  };
  const otherCcys = [...new Set([...Object.keys(s.unconverted), ...Object.keys(s.converted)])];
  const hasBudget = s.budgetMinor > 0;
  return (
    <div class="page-inner">
      <PageHeader
        back={<BackLink href={`#trip-${id}`} onClick={go(`#trip-${id}`)}>{t('trip.backToTrip')}</BackLink>}
        title={t('budget.title')} subtitle={<><bdi>{trip.destination.name}</bdi> · {t('budget.inCurrency', { ccy })}</>}
        actions={<><TripSelect section="budget" value={id} />
          <Button variant="secondary" icon="sparkle" id="ask-budget" onClick={() => { setAssistantPrompt({ tripId: id, text: t('assistant.prompt.budget') }); navigate(`#assistant-${id}`); }}>{t('assistant.askBudget')}</Button>
          <Button variant="primary" icon="plus" onClick={() => setEditing({ expense: null })} id="add-expense">{t('budget.addExpense')}</Button></>} />

      <div class="tiles tiles-5" data-testid="budget-tiles">
        <div class="tile card"><span class="tile-label">{t('budget.total')}</span><span class="tile-value" data-v="budget">{hasBudget ? money(s.budgetMinor, ccy) : '—'}</span>{!hasBudget && <a class="tile-sub link" href={`#edit-${id}`} onClick={go(`#edit-${id}`)}>{t('trip.addBudget')}</a>}</div>
        <div class="tile card"><span class="tile-label"><i class="sw sw-planned" />{t('budget.planned')}</span><span class="tile-value" data-v="estimated">{money(s.estimated.minor, ccy)}</span>{hasBudget && <span class="tile-sub">{t('budget.ofBudget', { pct: percent(s.percentPlanned) })}</span>}</div>
        <div class="tile card"><span class="tile-label"><i class="sw sw-actual" />{t('budget.actual')}</span><span class="tile-value" data-v="actual">{money(s.actual.minor, ccy)}</span></div>
        <div class={`tile card${s.remainingMinor < 0 ? ' is-neg' : ''}`}><span class="tile-label">{s.remainingMinor < 0 ? t('budget.over') : t('budget.remaining')}</span><span class="tile-value" data-v="remaining">{hasBudget ? money(Math.abs(s.remainingMinor), ccy) : '—'}</span></div>
        <div class="tile card"><span class="tile-label">{t('budget.percentSpent')}</span><span class="tile-value" data-v="percent">{s.percentSpent != null ? percent(s.percentSpent) : '—'}</span>{hasBudget && <Meter value={s.actual.minor} max={s.budgetMinor} label={t('budget.percentSpent')} valueText={percent(s.percentSpent)} />}</div>
      </div>
      {s.hasUnconverted && <Notice tone="warn" title={t('budget.unconvertedTitle')}>{t('budget.unconvertedBody', { ccy })}</Notice>}

      <div class="budget-grid">
        <section class="card" aria-labelledby="bc-h">
          <h2 id="bc-h" class="card-title">{t('budget.byCategory')}</h2>
          <p class="card-sub">{t('budget.byCategorySub', { ccy })}</p>
          <CategoryBars s={s} t={t} />
        </section>
        <section class="card" aria-labelledby="mx-h">
          <h2 id="mx-h" class="card-title">{t('budget.mix')}</h2>
          <p class="card-sub">{t('budget.mixSub')}</p>
          <SpendingMix s={s} t={t} />
          {otherCcys.length > 0 && (
            <div class="other-ccy">
              <h3 class="mini-title">{t('budget.otherCurrencies')}</h3>
              <ul>
                {otherCcys.map(c => {
                  const u = s.unconverted[c]; const cv = s.converted[c];
                  const orig = u || cv;
                  return (
                    <li key={c} class={u ? 'is-unconverted' : 'is-converted'} data-ccy={c}>
                      <div class="oc-head"><strong>{c}</strong>
                        <span>{t('budget.actual')}: {money(orig.actualMinor, c)} · {t('budget.planned')}: {money(orig.estimatedMinor, c)}</span>
                      </div>
                      {u || editRate === c ? (
                        <>{u && <p class="small-note"><Icon name="alert" size={14} />{t('budget.notIncluded')}</p>}<RateForm trip={trip} ccy={c} existing={trip.rates?.[c]} t={t} onDone={() => setEditRate(null)} /></>
                      ) : (
                        <p class="oc-rate">{t('budget.rateUsed', { ccy: c, rate: number(cv.rate, { maximumFractionDigits: 6 }), trip: ccy, date: formatDate(cv.enteredAt?.slice(0, 10), settings) })}
                          <button type="button" class="link-btn" onClick={() => setEditRate(c)}>{t('actions.edit')}</button>
                          <button type="button" class="link-btn danger" onClick={() => removeRate(c)}>{t('budget.removeRate')}</button></p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section class="card expenses-card" aria-labelledby="el-h">
        <div class="card-head">
          <h2 id="el-h" class="card-title">{t('trip.expenses')}</h2>
          <div class="expense-filters">
            <Segmented name="exp-kind" label={t('budget.kindLabel')} size="sm" value={kind} onChange={setKind} options={[{ value: 'all', label: t('trips.all') }, { value: 'actual', label: t('budget.kind.actual') }, { value: 'estimated', label: t('budget.kind.estimated') }]} />
            <label class="visually-hidden" for="exp-cat">{t('budget.category')}</label>
            <select id="exp-cat" class="input input-sm" value={cat} onChange={e => setCat(e.currentTarget.value)}>
              <option value="all">{t('budget.allCategories')}</option>
              {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{t(`expCat.${c}`)}</option>)}
            </select>
          </div>
        </div>
        {!exps.length ? (
          <EmptyState icon="wallet" title={t('budget.emptyTitle')} body={t('budget.emptyBody')}><Button variant="primary" icon="plus" onClick={() => setEditing({ expense: null })}>{t('budget.addFirst')}</Button></EmptyState>
        ) : !list.length ? (
          <EmptyState icon="search" title={t('budget.noMatchTitle')} body={t('budget.noMatchBody')}><Button variant="secondary" onClick={() => { setKind('all'); setCat('all'); }}>{t('trips.clearFilter')}</Button></EmptyState>
        ) : (
          <ul class="expense-list">
            {list.map(e => (
              <li key={e.id} class="expense" data-expense={e.id}>
                <span class="ex-icon" aria-hidden="true"><Icon name={EXPENSE_ICON[e.category]} size={18} /></span>
                <div class="ex-main">
                  <span class="ex-desc"><bdi>{e.description}</bdi></span>
                  <span class="ex-meta">{t(`expCat.${e.category}`)}{e.date ? ` · ${formatDate(e.date, settings)}` : ''}{e.currency !== ccy ? ` · ${s.converted[e.currency] ? t('budget.converted') : t('budget.notConverted')}` : ''}</span>
                </div>
                <Badge tone={e.kind === 'actual' ? 'info' : 'neutral'}>{t(`budget.kind.${e.kind}`)}</Badge>
                <span class="ex-amt">{money(e.amountMinor, e.currency)}</span>
                <div class="ex-actions">
                  <IconButton icon="edit" label={t('actions.editNamed', { name: e.description })} onClick={() => setEditing({ expense: e })} />
                  <IconButton icon="trash" variant="danger-ghost" label={t('actions.deleteNamed', { name: e.description })} onClick={() => del(e)} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {itinCosts.length > 0 && (
          <div class="itin-costs">
            <h3 class="mini-title">{t('budget.fromItinerary')}</h3>
            <p class="small-note">{t('budget.fromItineraryNote')}</p>
            <ul class="expense-list is-readonly">
              {itinCosts.map(a => (
                <li key={a.id} class="expense"><span class="ex-icon" aria-hidden="true"><Icon name={ACTIVITY_ICON[a.category]} size={18} /></span>
                  <div class="ex-main"><span class="ex-desc"><bdi>{a.name}</bdi></span><span class="ex-meta">{t(`expCat.${ACTIVITY_TO_EXPENSE[a.category]}`)} · {formatDate(a.date, settings)}</span></div>
                  <Badge tone="neutral">{t('budget.kind.estimated')}</Badge>
                  <span class="ex-amt">{money(a.estCost.amountMinor, a.estCost.currency)}</span>
                  <div class="ex-actions"><LinkButton href={`#itinerary-${id}`} variant="ghost" size="sm" onClick={go(`#itinerary-${id}`)}>{t('nav.itinerary')}</LinkButton></div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      {editing && <ExpenseEditor trip={trip} expenses={exps} activities={acts} expense={editing.expense} onClose={() => setEditing(null)} onSaved={(item, isNew) => { setEditing(null); toast(isNew ? t('budget.added', { name: item.description }) : t('budget.updated', { name: item.description })); }} />}
    </div>
  );
}
