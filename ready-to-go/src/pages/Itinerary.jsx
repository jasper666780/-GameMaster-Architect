import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { AutoPickTrip, TripSelect } from '../components/TripPicker.jsx';
import { TripNotFound } from './TripDetails.jsx';
import { PageHeader, Button, IconButton, Menu, EmptyState, SkeletonCards, Notice, Badge, BackLink } from '../components/ui.jsx';
import { Icon, ACTIVITY_ICON } from '../components/Icon.jsx';
import { ActivityEditor, MoveDialog, ReplanDialog } from '../components/ActivityEditor.jsx';
import { itineraryDays, groupByDay, reorderWithinDay, removeActivity, moveToDay, isChronological, sortDayByTime, upsertActivity } from '../domain/itinerary.js';
import { checkDay } from '../domain/schedule-checks.js';
import { isDayTrip } from '../domain/trips.js';
import { saveActivities } from '../state/actions.js';
import { confirmDialog, toast, announce } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { formatDate, formatTime, formatWeekday, money, formatDateRange } from '../i18n/format.js';
import { navigate } from '../app/router.js';
import { tripDatesText } from '../components/TripCard.jsx';
import { todayISO } from '../domain/dates.js';
import { scheduleWarningText } from '../components/warnings.js';
import { setAssistantPrompt } from '../ai/agent/session.js';

export function Itinerary({ params }) {
  const t = useT();
  return (
    <div class="page page-itinerary">
      <DataGate skeleton={<div class="page-inner"><PageHeader title={t('itinerary.title')} /><SkeletonCards count={3} kind="row" /></div>}>
        {() => params.id ? <ItineraryEditor id={params.id} /> : <div class="page-inner"><PageHeader title={t('itinerary.title')} subtitle={t('itinerary.subtitle')} /><AutoPickTrip section="itinerary" /></div>}
      </DataGate>
    </div>
  );
}

// Activities replaced by an assistant suggestion stay visible but no longer count in checks.
const live = items => items.filter(a => a.status !== 'replaced');

const keepKey = (id, date) => `rtg:keep-order:${id}:${date}`;
const getKeep = (id, date) => { try { return localStorage.getItem(keepKey(id, date)) === '1'; } catch { return false; } };
const setKeep = (id, date) => { try { localStorage.setItem(keepKey(id, date), '1'); } catch { /* optional */ } };

const warningText = scheduleWarningText;

function ItineraryEditor({ id }) {
  const t = useT();
  const trip = useStore(s => ({ v: s.trips[id] })).v;
  const acts = useStore(s => ({ v: s.itins[id] })).v || [];
  const settings = useStore(s => ({ v: s.settings })).v;
  const days = useMemo(() => (trip ? itineraryDays(trip) : []), [trip]);
  const grouped = useMemo(() => groupByDay(acts, days), [acts, days]);
  const [sel, setSel] = useState(() => {
    if (!trip) return null;
    const today = todayISO();
    return days.includes(today) ? today : days[0];
  });
  const [editing, setEditing] = useState(null); // {activity|null, date}
  const [moving, setMoving] = useState(null);
  const [replan, setReplan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);
  useEffect(() => { if (trip && !days.includes(sel)) setSel(days[0]); }, [days.join()]);
  if (!trip) return <TripNotFound />;

  const day = grouped.days.find(d => d.date === sel) || grouped.days[0];
  const dayIdx = grouped.days.indexOf(day);
  const checks = checkDay(live(day?.items || []), { trip });
  const commit = async (next, msg, detail) => {
    if (busy) return false;
    setBusy(true);
    try { await saveActivities(id, next, detail); if (msg) { toast(msg); announce(msg); } return true; }
    catch (e) { toast(`${t('itinerary.saveFailed')} ${storageErrorText(e)}`, 'error'); return false; }
    finally { setBusy(false); }
  };
  const del = async a => {
    if (!(await confirmDialog({ title: t('itinerary.deleteTitle', { name: a.name }), body: t('itinerary.deleteBody'), confirmLabel: t('itinerary.deleteConfirm') }))) return;
    commit(removeActivity(acts, a.id), t('itinerary.deleted', { name: a.name }));
  };
  const askReplan = a => {
    const reason = t(`replan.${a.replanReason || 'other'}`);
    const params = { name: a.name, date: formatDate(a.date, settings), reason, note: a.replanNote };
    setAssistantPrompt({ tripId: id, text: t(a.replanNote ? 'assistant.prompt.replanNote' : 'assistant.prompt.replan', params) });
    navigate(`#assistant-${id}`);
  };
  const reorder = (from, to) => commit(reorderWithinDay(acts, day.date, from, to), t('itinerary.moved', { name: day.items[from].name, pos: to + 1 }));
  const dayLabel = (d, i) => (isDayTrip(trip) ? t('itinerary.theDay') : t('itinerary.dayN', { n: i + 1 }));
  const dayCost = {};
  for (const a of live(day?.items || [])) if (a.estCost?.amountMinor) dayCost[a.estCost.currency] = (dayCost[a.estCost.currency] || 0) + a.estCost.amountMinor;
  const chrono = day ? isChronological(live(day.items)) : true;

  return (
    <div class="page-inner">
      <PageHeader
        back={<BackLink href={`#trip-${id}`} onClick={e => { e.preventDefault(); navigate(`#trip-${id}`); }}>{t('trip.backToTrip')}</BackLink>}
        title={t('itinerary.title')}
        subtitle={<><bdi>{trip.destination.name}</bdi> · {tripDatesText(trip, settings)}</>}
        actions={<><TripSelect section="itinerary" value={id} /><Button variant="primary" icon="plus" onClick={() => setEditing({ activity: null, date: day?.date })} id="add-activity">{t('itinerary.add')}</Button></>} />

      {!isDayTrip(trip) && (
        <div class="day-strip" role="tablist" aria-label={t('itinerary.days')}>
          {grouped.days.map((d, i) => {
            const c = checkDay(live(d.items), { trip });
            const warn = Object.keys(c.byActivity).length + c.day.length;
            return (
              <button key={d.date} role="tab" type="button" aria-selected={d.date === day?.date ? 'true' : 'false'} aria-controls="day-panel" id={`daytab-${d.date}`} class={`day-chip${d.date === day?.date ? ' is-on' : ''}`} onClick={() => setSel(d.date)} data-day={d.date}
                onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const dir = (e.key === 'ArrowRight') !== (document.documentElement.dir === 'rtl') ? 1 : -1; const n = grouped.days[i + dir]; if (n) { setSel(n.date); setTimeout(() => document.getElementById(`daytab-${n.date}`)?.focus()); } } }}>
                <span class="dc-day">{dayLabel(d, i)}</span>
                <span class="dc-date">{formatWeekday(d.date)} {formatDate(d.date, settings, 'short')}</span>
                <span class="dc-count">{t('itinerary.count', { count: d.items.length, n: d.items.length })}{warn > 0 && <span class="dc-warn" title={t('itinerary.hasWarnings')}><Icon name="alert" size={14} /><span class="visually-hidden">{t('itinerary.hasWarnings')}</span></span>}</span>
              </button>
            );
          })}
        </div>
      )}

      {day && (
        <section class="day-panel card" id="day-panel" role={isDayTrip(trip) ? undefined : 'tabpanel'} aria-labelledby={isDayTrip(trip) ? 'day-h' : `daytab-${day.date}`}>
          <div class="day-head">
            <div>
              <h2 class="day-title" id="day-h">{dayLabel(day, dayIdx)} · {formatWeekday(day.date, 'long')} {formatDate(day.date, settings)}</h2>
              <p class="day-meta">
                {isDayTrip(trip) && <span><Icon name="clock" size={14} />{formatTime(trip.startTime, settings)}–{formatTime(trip.endTime, settings)}</span>}
                <span>{t('itinerary.count', { count: day.items.length, n: day.items.length })}</span>
                {Object.keys(dayCost).length > 0 && <span><Icon name="coin" size={14} />{t('itinerary.dayEstimate')}: {Object.entries(dayCost).map(([c, v]) => money(v, c)).join(' + ')}</span>}
              </p>
            </div>
            <Button variant="secondary" icon="plus" onClick={() => setEditing({ activity: null, date: day.date })}>{t('itinerary.addToDay')}</Button>
          </div>
          {checks.day.map((w, i) => <Notice key={i} tone="warn" title={warningText(t, w, settings)} />)}
          {!chrono && !getKeep(id, day.date) && (
            <Notice tone="info" title={t('itinerary.orderMismatch')} actions={<>
              <Button size="sm" variant="secondary" onClick={() => commit(sortDayByTime(acts, day.date), t('itinerary.sorted'))}>{t('itinerary.sortByTime')}</Button>
              <Button size="sm" variant="ghost" onClick={() => { setKeep(id, day.date); force(x => x + 1); }}>{t('itinerary.keepOrder')}</Button>
            </>}>{t('itinerary.orderMismatchBody')}</Notice>
          )}
          {day.items.length ? (
            <DayList items={day.items} checks={checks} settings={settings} busy={busy} t={t} onReorder={reorder}
              onEdit={a => setEditing({ activity: a, date: a.date })} onDelete={del} onMove={a => setMoving(a)} onReplan={a => setReplan(a)}
              onAskReplan={askReplan} acts={acts}
              onClearFlag={a => commit(acts.map(x => x.id === a.id ? { ...x, status: 'planned', replanReason: null, replanNote: '' } : x), t('itinerary.flagCleared', { name: a.name }))}
              warningText={w => warningText(t, w, settings)} />
          ) : (
            <EmptyState icon="route" title={acts.length ? t('itinerary.dayEmptyTitle') : t('itinerary.emptyTitle')} body={acts.length ? t('itinerary.dayEmptyBody') : t('itinerary.emptyBody')}>
              <Button variant="primary" icon="plus" onClick={() => setEditing({ activity: null, date: day.date })}>{t('itinerary.addFirst')}</Button>
            </EmptyState>
          )}
        </section>
      )}

      {grouped.outside.length > 0 && (
        <section class="card outside-panel" aria-labelledby="out-h">
          <h2 id="out-h" class="card-title"><Icon name="alert" />{t('itinerary.outsideTitle')}</h2>
          <p class="muted-text">{t('itinerary.outsideBody', { range: formatDateRange(trip.startDate, trip.endDate, settings) })}</p>
          <ul class="outside-list">
            {grouped.outside.map(a => (
              <li key={a.id}><bdi>{a.name}</bdi><span class="muted-text">{formatDate(a.date, settings)}</span>
                <Button size="sm" variant="secondary" onClick={() => setMoving(a)}>{t('itinerary.moveToDay')}</Button>
                <IconButton icon="trash" variant="danger-ghost" label={t('actions.deleteNamed', { name: a.name })} onClick={() => del(a)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && <ActivityEditor trip={trip} activities={acts} activity={editing.activity} defaultDate={editing.date} days={days} onClose={() => setEditing(null)}
        onSaved={(next, a, isNew) => { setSel(a.date); setEditing(null); toast(isNew ? t('itinerary.added', { name: a.name }) : t('itinerary.updated', { name: a.name })); }} />}
      {moving && <MoveDialog trip={trip} activity={moving} days={days} onClose={() => setMoving(null)} onMove={async date => { const ok = await commit(moveToDay(acts, moving.id, date), t('itinerary.movedDay', { name: moving.name })); if (ok) { setSel(date); setMoving(null); } }} busy={busy} />}
      {replan && <ReplanDialog activity={replan} onClose={() => setReplan(null)} busy={busy}
        onSave={async (reason, note) => { const ok = await commit(acts.map(x => x.id === replan.id ? { ...x, status: 'needs_replan', replanReason: reason, replanNote: note } : x), t('itinerary.flagged', { name: replan.name }), { flagged: true, activityId: replan.id, reason }); if (ok) setReplan(null); }} />}
    </div>
  );
}

function DayList({ items, checks, settings, busy, t, onReorder, onEdit, onDelete, onMove, onReplan, onClearFlag, onAskReplan, acts, warningText }) {
  const listRef = useRef(null);
  const [drag, setDrag] = useState(null); // {from, over, dy}
  const start = (e, i) => {
    if (busy || e.button > 0) return;
    e.preventDefault();
    const rows = [...listRef.current.querySelectorAll(':scope > li')].map(r => r.getBoundingClientRect());
    const st = { from: i, over: i, dy: 0, y0: e.clientY, rows };
    setDrag(st);
    const el = e.currentTarget;
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const move = ev => {
      const dy = ev.clientY - st.y0;
      const center = rows[st.from].top + rows[st.from].height / 2 + dy;
      let over = st.from;
      rows.forEach((r, k) => { if (k < st.from && center < r.top + r.height / 2) over = Math.min(over, k); if (k > st.from && center > r.top + r.height / 2) over = Math.max(over, k); });
      st.over = over; st.dy = dy;
      setDrag({ ...st });
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      setDrag(null);
      if (st.over !== st.from) onReorder(st.from, st.over);
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  return (
    <ol class={`activity-list${drag ? ' is-dragging' : ''}`} ref={listRef} aria-label={t('itinerary.activities')}>
      {items.map((a, i) => {
        const warns = checks.byActivity[a.id] || [];
        let style;
        if (drag) {
          if (i === drag.from) style = { transform: `translateY(${drag.dy}px)` };
          else if (drag.from < drag.over && i > drag.from && i <= drag.over) style = { transform: `translateY(-${drag.rows[drag.from].height + 12}px)` };
          else if (drag.from > drag.over && i < drag.from && i >= drag.over) style = { transform: `translateY(${drag.rows[drag.from].height + 12}px)` };
        }
        return (
          <li key={a.id} class={`activity${warns.length ? ' has-warn' : ''}${a.status === 'needs_replan' ? ' is-flagged' : ''}${a.status === 'replaced' ? ' is-replaced' : ''}${drag?.from === i ? ' is-lifted' : ''}`} style={style} data-activity={a.id}>
            <button type="button" class="drag-handle" aria-label={t('itinerary.reorderHandle', { name: a.name })} title={t('itinerary.reorderHint')} disabled={busy}
              onPointerDown={e => start(e, i)}
              onKeyDown={e => { if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); onReorder(i, i - 1); } if (e.key === 'ArrowDown' && i < items.length - 1) { e.preventDefault(); onReorder(i, i + 1); } }}>
              <Icon name="grip" />
            </button>
            <div class="act-time">
              {a.startTime ? <><span class="act-start">{formatTime(a.startTime, settings)}</span>{a.endTime && <span class="act-end">{formatTime(a.endTime, settings)}{a.endsNextDay ? ` (${t('itinerary.nextDayShort')})` : ''}</span>}</> : <span class="act-notime">{t('itinerary.noTime')}</span>}
            </div>
            <button type="button" class="act-main" onClick={() => onEdit(a)}>
              <span class="visually-hidden">{t('actions.edit')}: </span>
              <span class="act-icon" aria-hidden="true"><Icon name={ACTIVITY_ICON[a.category]} size={18} /></span>
              <span class="act-text">
                <span class="act-name"><bdi>{a.name}</bdi></span>
                <span class="act-meta">
                  <span>{t(`actCat.${a.category}`)}</span>
                  {a.location?.name && <span><Icon name="pin" size={13} /><bdi>{a.location.name}</bdi></span>}
                  {a.estCost?.amountMinor > 0 && <span><Icon name="coin" size={13} />{money(a.estCost.amountMinor, a.estCost.currency)}</span>}
                  {a.notes && <span><Icon name="edit" size={13} />{t('itinerary.hasNotes')}</span>}
                </span>
              </span>
            </button>
            <div class="act-side">
              {a.status === 'needs_replan' && <Badge tone="warn" icon="flag">{t('itinerary.needsReplan')}</Badge>}
              {a.status === 'replaced' && <Badge tone="muted" icon="refresh">{t('assistant.replaced')}</Badge>}
              {a.provenance?.source === 'assistant' && a.status !== 'replaced' && <Badge tone="info" icon="sparkle">{t('assistant.fromAssistant')}</Badge>}
              <Menu label={t('itinerary.actionsFor', { name: a.name })} items={[
                { label: t('actions.edit'), icon: 'edit', onSelect: () => onEdit(a) },
                { label: t('itinerary.moveUp'), icon: 'up', disabled: i === 0 || busy, onSelect: () => onReorder(i, i - 1) },
                { label: t('itinerary.moveDown'), icon: 'down', disabled: i === items.length - 1 || busy, onSelect: () => onReorder(i, i + 1) },
                { label: t('itinerary.moveToDay'), icon: 'calendar', onSelect: () => onMove(a) },
                a.status === 'replaced' ? null : a.status === 'needs_replan' ? { label: t('itinerary.clearFlag'), icon: 'check', onSelect: () => onClearFlag(a) } : { label: t('itinerary.markReplan'), icon: 'flag', onSelect: () => onReplan(a) },
                a.status === 'needs_replan' ? { label: t('assistant.askReplan'), icon: 'sparkle', onSelect: () => onAskReplan(a) } : null,
                { separator: true },
                { label: t('actions.delete'), icon: 'trash', danger: true, onSelect: () => onDelete(a) },
              ].filter(Boolean)} />
            </div>
            {a.status === 'replaced' && a.replacedBy && (() => { const by = acts.find(x => x.id === a.replacedBy); return by ? <p class="act-replaced-by"><Icon name="refresh" size={14} />{t('assistant.replacedBy', { name: by.name })}</p> : null; })()}
            {(warns.length > 0 || a.status === 'needs_replan') && (
              <ul class="act-warnings">
                {a.status === 'needs_replan' && <li class="is-flag"><Icon name="flag" size={14} /><span>{t(`replan.${a.replanReason || 'other'}`)}{a.replanNote ? ` — ${a.replanNote}` : ''}</span>
                  <Button size="sm" variant="secondary" icon="sparkle" class="act-ask" onClick={() => onAskReplan(a)}>{t('assistant.askReplan')}</Button></li>}
                {warns.map((w, k) => <li key={k}><Icon name="alert" size={14} />{warningText(w)}</li>)}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
