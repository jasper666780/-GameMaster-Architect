// The travel assistant screen (#assistant, #assistant-<tripId>). One assistant to the
// person; the specialist roles work behind it. It runs on Claude (the artifact's `sample`
// capability) and says so plainly when Claude isn't available or allowed in this view. It
// labels every fact, and changes a trip only after confirmation.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore, useT, useNow } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { TripNotFound } from './TripDetails.jsx';
import { PageHeader, Button, Badge, Notice, BackLink, Card } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { ConnectionPanel, SearchStatus, ReplyText, FactList, OptionsCompare, SearchLog, TripDraftCard, ChangePreview, ErrorList, formatStamp } from '../components/assistant/parts.jsx';
import { send, stop, retry, chatOf, convKey, previewFor, applyProposal, dismissProposal, refreshProposal, undoProposal, takeAssistantPrompt } from '../ai/agent/session.js';
import { attentionFor, watchAttention } from '../ai/agent/monitor.js';
import { SEARCH_SERVER } from '../ai/contracts.js';
import { confirmDialog, toast, announce } from '../state/ui.js';
import { setTripPrefill } from '../state/drafts.js';
import { navigate } from '../app/router.js';
import { sortTrips } from '../domain/trips.js';
import { tripDatesText } from '../components/TripCard.jsx';
import { formatDate, number } from '../i18n/format.js';
import { scheduleWarningText } from '../components/warnings.js';
import { hasKey } from '../i18n/engine.js';

export function Assistant({ params }) {
  const t = useT();
  return (
    <div class="page page-assistant">
      <DataGate skeleton={<div class="page-inner"><PageHeader title={t('assistant.title')} /></div>}>
        {() => <AssistantView tripId={params.id || null} />}
      </DataGate>
    </div>
  );
}

// Version 2: the assistant now runs on Claude, so people who saw the earlier notice see the new one.
const PRIVACY_KEY = 'rtg:assistant-privacy-seen-2';
const seenPrivacy = () => { try { return localStorage.getItem(PRIVACY_KEY) === '1'; } catch { return false; } };

function AssistantView({ tripId }) {
  const t = useT();
  const trip = useStore(s => ({ v: tripId ? s.trips[tripId] : null })).v;
  const settings = useStore(s => ({ v: s.settings })).v;
  const conn = useStore(s => ({ v: s.assistant })).v;
  const chat = useStore(s => ({ v: chatOf(s, tripId) })).v;
  const run = useStore(s => ({ v: s.assistantRuns?.[convKey(tripId)] })).v;
  const [text, setText] = useState(() => takeAssistantPrompt(tripId)?.text || '');
  const [privacy, setPrivacy] = useState(() => !seenPrivacy());
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const ready = conn.ai?.state === 'ready';
  const messages = chat.messages || [];
  const last = messages[messages.length - 1];

  // A prefilled prompt (from "Ask the assistant to replan", etc.) is put in the box for the person to send.
  useEffect(() => { if (text) inputRef.current?.focus(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' }); }, [messages.length, !!run]);
  if (tripId && !trip) return <TripNotFound />;

  const submit = async (value = text) => {
    const v = value.trim();
    if (!v || run || !ready) return;
    setText('');
    const r = await send(tripId, v);
    if (!r.ok && r.code === 'save_failed') toast(t('assistant.err.code.save_failed'), 'error');
    if (r.answer?.status === 'ok') announce(t('assistant.title'));
  };
  const dismissPrivacy = () => { try { localStorage.setItem(PRIVACY_KEY, '1'); } catch { /* optional */ } setPrivacy(false); };

  return (
    <div class="page-inner assistant-page">
      <PageHeader
        back={trip ? <BackLink href={`#trip-${tripId}`} onClick={e => { e.preventDefault(); navigate(`#trip-${tripId}`); }}>{t('trip.backToTrip')}</BackLink> : null}
        title={t('assistant.title')}
        subtitle={trip ? <><bdi>{trip.destination.name}</bdi> · {tripDatesText(trip, settings)}</> : t('assistant.subGeneral')}
        actions={<ConversationSelect tripId={tripId} />} />

      <ConnectionPanel conn={conn} />
      <SearchStatus conn={conn} />
      {ready && privacy && (
        <Notice tone="info" icon="info" title={t('assistant.privacyTitle')} actions={<Button size="sm" variant="secondary" onClick={dismissPrivacy}>{t('assistant.privacyOk')}</Button>}>
          {t('assistant.privacyBody', { search: SEARCH_SERVER })}
        </Notice>
      )}
      {trip && <AttentionPanel tripId={tripId} ready={ready} onAsk={p => { setText(p); inputRef.current?.focus(); }} />}

      <section class="ai-chat card" aria-labelledby="ai-chat-h">
        <h2 id="ai-chat-h" class="visually-hidden">{t('assistant.conversation')}</h2>
        {chat.trimmed > 0 && <p class="ai-trimmed"><Icon name="info" size={16} />{t('assistant.trimmed', { count: chat.trimmed, n: number(chat.trimmed) })}</p>}
        {messages.length === 0 && !run && (
          <div class="ai-empty">
            <span class="ai-empty-icon" aria-hidden="true"><Icon name="sparkle" size={28} /></span>
            <h3>{t('assistant.emptyTitle')}</h3>
            <p>{trip ? t('assistant.emptyBodyTrip') : t('assistant.emptyBodyGeneral')}</p>
            {ready && (
              <div class="ai-suggest">
                {(trip ? ['plan', 'budget', 'weather'] : ['new', 'advice']).map(k => (
                  <button key={k} type="button" class="chip" onClick={() => submit(t(`assistant.suggest.${k}`))}>{t(`assistant.suggest.${k}`)}</button>
                ))}
              </div>
            )}
          </div>
        )}
        <ol class="ai-log" role="log" aria-live="polite" aria-relevant="additions" aria-label={t('assistant.conversation')}>
          {messages.map(m => (
            <li key={m.id} class={`ai-msg is-${m.role}`} data-status={m.status}>
              {m.role === 'user' ? <UserMessage m={m} /> : <AnswerMessage m={m} tripId={tripId} ready={ready} busy={!!run} />}
            </li>
          ))}
          {last?.role === 'user' && !run && (
            <li class="ai-msg is-assistant" data-status="missing">
              <Notice tone="warn" title={t('assistant.noAnswer')} actions={ready && <Button size="sm" variant="secondary" icon="refresh" onClick={() => retry(tripId, null)}>{t('assistant.retry')}</Button>} />
            </li>
          )}
        </ol>
        {run && <Progress run={run} onStop={() => stop(tripId)} />}
        <div ref={endRef} />
        <form class="ai-composer" onSubmit={e => { e.preventDefault(); submit(); }}>
          <label for="ai-input" class="visually-hidden">{t('assistant.input')}</label>
          <textarea id="ai-input" ref={inputRef} class="input ai-input" rows={2} maxLength={4000} value={text}
            placeholder={trip ? t('assistant.placeholderTrip') : t('assistant.placeholderGeneral')}
            disabled={!ready} onInput={e => setText(e.currentTarget.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } }} />
          <Button type="submit" variant="primary" icon="arrowRight" disabled={!ready || !!run || !text.trim()}>{t('assistant.send')}</Button>
        </form>
        {ready && conn.ai.consent === 'prompt' && <p class="ai-model ai-first-use"><Icon name="info" size={14} />{t('assistant.conn.firstUse')}</p>}
        {ready && conn.ai.model && <p class="ai-model">{t('assistant.model', { model: conn.ai.model })}</p>}
      </section>
    </div>
  );
}

function ConversationSelect({ tripId }) {
  const t = useT();
  const trips = useStore(s => ({ v: s.trips })).v;
  const list = useMemo(() => sortTrips(Object.values(trips), 'departure'), [trips]);
  return (
    <div class="trip-select">
      <label for="ai-conv" class="toolbar-label">{t('assistant.conversation')}</label>
      <select id="ai-conv" class="input input-sm" value={tripId || ''} onChange={e => navigate(e.currentTarget.value ? `#assistant-${e.currentTarget.value}` : '#assistant', { replace: true })}>
        <option value="">{t('assistant.general')}</option>
        {list.map(tr => <option key={tr.id} value={tr.id}>{tr.destination?.name}</option>)}
      </select>
    </div>
  );
}

function UserMessage({ m }) {
  const t = useT();
  return (
    <div class="ai-bubble is-user">
      <span class="ai-who">{t('assistant.you')}</span>
      <p class="ai-user-text">{m.text}</p>
    </div>
  );
}

function AnswerMessage({ m, tripId, ready, busy }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  if (m.status === 'error' || m.status === 'stopped') {
    const code = m.error?.code || 'upstream_error';
    const known = hasKey(`assistant.err.code.${code}`);
    const body = m.status === 'stopped' ? t('assistant.stopped') : known ? t(`assistant.err.code.${code}`) : t('assistant.err.generic', { code });
    return (
      <Notice tone={m.status === 'stopped' ? 'info' : 'error'} title={m.status === 'stopped' ? null : t('assistant.err.title')}
        actions={ready && (m.status === 'stopped' || m.error?.retryable !== false) && <Button size="sm" variant="secondary" icon="refresh" disabled={busy} onClick={() => retry(tripId, m.id)}>{t('assistant.retry')}</Button>}>
        {body}
      </Notice>
    );
  }
  const r = m.response || {};
  return (
    <div class="ai-bubble is-assistant">
      <span class="ai-who"><Icon name="sparkle" size={14} />{t('assistant.title')} <time dateTime={m.at}>{formatStamp(m.at, settings)}</time></span>
      <ReplyText text={m.text} />
      {r.questions?.length > 0 && (
        <div class="ai-questions"><h3 class="ai-sub">{t('assistant.questions')}</h3><ul>{r.questions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>
      )}
      <OptionsCompare options={r.options} facts={r.facts} units={settings.units} />
      <FactList facts={r.facts} />
      {r.tripDraft && <TripDraftCard draft={r.tripDraft} onReview={() => { setTripPrefill({ assistantDraft: r.tripDraft }); navigate('#create'); }} />}
      {r.proposal && <ProposalCard m={m} tripId={tripId} />}
      <SearchLog searches={m.searches} />
    </div>
  );
}

function ProposalCard({ m, tripId }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  // Re-preview whenever the trip, its plan or its expenses change.
  const data = useStore(s => ({ a: tripId ? s.trips[tripId] : null, b: tripId ? s.itins[tripId] : null, c: tripId ? s.expenses[tripId] : null }));
  const p = m.response.proposal;
  const preview = useMemo(() => (m.proposalState === 'pending' ? previewFor(tripId, m) : null), [m, data.a, data.b, data.c]);
  const kind = t(`assistant.prop.kind.${p.kind}`);
  const act = fn => async () => { if (busy) return; setBusy(true); try { await fn(); } finally { setBusy(false); } };

  const apply = act(async () => {
    const change = preview.change;
    const target = change.diff.removed[0];
    const ok = await confirmDialog(change.destructive && target
      ? { title: t('assistant.prop.removeTitle', { name: target.name }), body: t('assistant.prop.removeBody', { name: target.name }), confirmLabel: t('assistant.prop.apply'), tone: 'danger' }
      : { title: t('assistant.prop.applyTitle'), body: t('assistant.prop.applyBody', { summary: p.summary || kind }), confirmLabel: t('assistant.prop.apply'), tone: 'primary' });
    if (!ok) return;
    const r = await applyProposal(tripId, m.id);
    if (r.ok) {
      toast(t('assistant.prop.appliedToast'), 'success', { timeout: 8000, action: { label: t('assistant.prop.undo'), onClick: () => undo() } });
      announce(t('assistant.prop.appliedToast'));
    } else if (r.code === 'stale') toast(t('assistant.prop.stale'), 'error');
    else toast(t('assistant.prop.failed', { code: r.code }), 'error');
  });
  const undo = async () => {
    const r = await undoProposal(tripId, m.id);
    if (r.ok) { toast(t('assistant.prop.undoneToast')); announce(t('assistant.prop.undoneToast')); }
    else toast(r.code === 'changed_since' ? t('assistant.prop.changedSince') : t('assistant.prop.failed', { code: r.code }), 'error');
  };

  let body;
  const st = m.proposalState;
  if (st === 'no_trip') body = <Notice tone="info" title={t('assistant.prop.noTrip')} />;
  else if (st === 'invalid') body = <Notice tone="warn" title={t('assistant.prop.invalid')}><ErrorList errors={m.proposalErrors || []} /></Notice>;
  else if (st === 'applied') body = <p class="ai-prop-state"><Badge tone="ok" icon="check">{t('assistant.prop.applied')}</Badge><Button size="sm" variant="secondary" icon="reset" busy={busy} onClick={act(undo)}>{t('assistant.prop.undo')}</Button></p>;
  else if (st === 'undone') body = <p class="ai-prop-state"><Badge tone="muted">{t('assistant.prop.undone')}</Badge></p>;
  else if (st === 'dismissed') body = <p class="ai-prop-state"><Badge tone="muted">{t('assistant.prop.dismissed')}</Badge></p>;
  else if (preview?.stale) body = <Notice tone="warn" title={t('assistant.prop.stale')} actions={<Button size="sm" variant="secondary" icon="refresh" busy={busy} onClick={act(() => refreshProposal(tripId, m.id))}>{t('assistant.prop.refresh')}</Button>} />;
  else if (preview && !preview.change.ok) body = <Notice tone="warn" title={t('assistant.prop.invalid')}><ErrorList errors={preview.change.errors} /></Notice>;
  else if (preview) body = (
    <>
      <ChangePreview change={preview.change} />
      <div class="ai-prop-actions">
        <Button variant="primary" icon="check" busy={busy} onClick={apply}>{t('assistant.prop.apply')}</Button>
        <Button variant="ghost" disabled={busy} onClick={act(() => dismissProposal(tripId, m.id))}>{t('assistant.prop.dismiss')}</Button>
      </div>
    </>
  );
  return (
    <section class="ai-proposal card" aria-label={t('assistant.prop.title')} data-state={st}>
      <h3 class="ai-sub"><Icon name="edit" size={18} />{t('assistant.prop.title')}: {kind}</h3>
      {p.summary && <p class="ai-prop-summary">{p.summary}</p>}
      {p.rationale && <p class="ai-prop-why">{p.rationale}</p>}
      {body}
    </section>
  );
}

function Progress({ run, onStop }) {
  const t = useT();
  const lastP = run.progress?.[run.progress.length - 1];
  const label = !lastP || lastP.type === 'thinking' ? t('assistant.prog.thinking')
    : lastP.type === 'consulting' ? t('assistant.prog.consulting', { role: t(`assistant.role.${lastP.role}`) })
    : lastP.type === 'searching' ? t('assistant.prog.searching', { text: lastP.text })
    : t('assistant.prog.reading', { count: lastP.count, n: number(lastP.count) });
  return (
    <div class="ai-progress" role="status">
      <span class="spinner" aria-hidden="true" />
      <span class="ai-progress-text">{label}</span>
      <Button size="sm" variant="secondary" icon="x" onClick={onStop}>{t('assistant.stop')}</Button>
    </div>
  );
}

function AttentionPanel({ tripId, ready, onAsk }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const data = useStore(s => ({ a: s.trips[tripId], b: s.itins[tripId] }));
  const [checkedAt, setCheckedAt] = useState(() => new Date());
  useNow(60000);
  useEffect(() => watchAttention(() => setCheckedAt(new Date())), []);
  const items = useMemo(() => attentionFor({ trips: { [tripId]: data.a }, itins: { [tripId]: data.b || [] } }, tripId, checkedAt), [data.a, data.b, checkedAt]);
  if (!items.length) return null;
  const text = x => {
    switch (x.type) {
      case 'flagged': return t('assistant.attn.flagged', { name: x.activity.name, reason: t(`replan.${x.activity.replanReason || 'other'}`) });
      case 'schedule': return t('assistant.attn.schedule', { date: formatDate(x.date, settings, 'short'), name: x.activity.name, text: scheduleWarningText(t, x.warning, settings) });
      case 'outside': return t('assistant.attn.outside', { count: x.count, n: number(x.count) });
      case 'expired': return t('assistant.attn.expired', { name: x.activity.name, claim: x.fact.claim });
      default: return '';
    }
  };
  const prompt = x => (x.type === 'flagged'
    ? t(x.activity.replanNote ? 'assistant.prompt.replanNote' : 'assistant.prompt.replan', { name: x.activity.name, date: formatDate(x.activity.date, settings), reason: t(`replan.${x.activity.replanReason || 'other'}`), note: x.activity.replanNote })
    : text(x));
  return (
    <Card class="ai-attention" aria-labelledby="ai-attn-h">
      <h2 id="ai-attn-h" class="card-title"><Icon name="alert" />{t('assistant.attn.title')}</h2>
      <ul class="ai-attn-list">
        {items.map((x, i) => (
          <li key={i} data-type={x.type}>
            <span>{text(x)}</span>
            {ready && (x.type === 'flagged' || x.type === 'schedule' || x.type === 'expired') && <Button size="sm" variant="secondary" icon="sparkle" onClick={() => onAsk(prompt(x))}>{t('assistant.attn.ask')}</Button>}
          </li>
        ))}
      </ul>
      <p class="ai-attn-foot">
        <span>{t('assistant.attn.note')} {t('assistant.attn.checked', { time: formatStamp(checkedAt.toISOString(), settings) })}</span>
        <Button size="sm" variant="ghost" icon="refresh" onClick={() => setCheckedAt(new Date())}>{t('assistant.attn.recheck')}</Button>
      </p>
    </Card>
  );
}
