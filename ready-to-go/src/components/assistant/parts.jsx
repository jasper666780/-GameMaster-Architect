// Building blocks of the assistant conversation: connection panel, fact chips with their
// sources, option comparisons, trip drafts and proposal previews. Everything the model
// wrote is rendered as plain text (never HTML); links come only from the app's ledger.
import { useState } from 'preact/hooks';
import { useStore, useT } from '../../state/hooks.js';
import { Button, Badge, Notice } from '../ui.jsx';
import { Dialog } from '../Dialog.jsx';
import { Icon, ACTIVITY_ICON } from '../Icon.jsx';
import { getAssistant } from '../../ai/provider.js';
import { AI_SERVER, SEARCH_SERVER } from '../../ai/contracts.js';
import { money, formatDate, formatTime, number, list, distance, travellersText } from '../../i18n/format.js';
import { hostOf } from '../../ai/agent/ledger.js';
import { scheduleWarningText } from '../warnings.js';

export const useConn = () => useStore(s => ({ v: s.assistant })).v;
const STATUS_TONE = { verified: 'ok', estimated: 'info', unverified: 'warn', unavailable: 'muted', reported: 'gold' };
const STATUS_ICON = { verified: 'check', estimated: 'clock', unverified: 'alert', unavailable: 'x', reported: 'flag' };

export function formatStamp(iso, settings) {
  if (!iso) return '';
  const d = new Date(iso);
  const date = d.toISOString().slice(0, 10);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${formatDate(date, settings, 'short')} ${formatTime(hm, settings)}`;
}

/** Plain-text reply → paragraphs and "- " bullet lists. */
export function ReplyText({ text }) {
  const blocks = String(text || '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
  return (
    <div class="ai-reply">
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.every(l => /^\s*[-•*]\s+/.test(l))) return <ul key={i}>{lines.map((l, k) => <li key={k}>{l.replace(/^\s*[-•*]\s+/, '')}</li>)}</ul>;
        return <p key={i}>{lines.map((l, k) => <>{k > 0 && <br />}{l}</>)}</p>;
      })}
    </div>
  );
}

// ---- Connection ------------------------------------------------------------------
export function ConnectionPanel({ conn, compact = false }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const p = getAssistant();
  const run = fn => async () => { if (busy) return; setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const check = run(() => p.refresh?.());
  const ai = conn.ai || {};
  const vars = { name: AI_SERVER, search: SEARCH_SERVER, code: ai.code || '' };
  const again = <Button size="sm" variant="secondary" icon="refresh" busy={busy} onClick={check}>{t('assistant.conn.checkAgain')}</Button>;
  if (ai.state === 'ready') return null;
  if (ai.state === 'checking') return <div class="ai-conn card" role="status"><span class="spinner" aria-hidden="true" />{t('assistant.state.checking')}</div>;
  const body = {
    unavailable_here: [t('assistant.conn.unavailableTitle'), t('assistant.conn.unavailableBody'), null],
    // Set-up steps and Connect: the connector may be missing, or added but not yet allowed for this page.
    not_connected: [t('assistant.conn.setupTitle'), t('assistant.conn.setupBody', vars), 'setup'],
    needs_reauth: [t('assistant.conn.reauthTitle'), t('assistant.conn.reauthBody', vars), null],
    not_allowed: [t('assistant.conn.deniedTitle'), t('assistant.conn.deniedBody', vars), 'manage'],
    needs_consent: [t('assistant.conn.consentTitle'), t('assistant.conn.consentBody', vars), 'connect'],
    not_configured: [t('assistant.conn.notConfiguredTitle'), t('assistant.conn.notConfiguredBody', vars), null],
    error: [t('assistant.conn.errorTitle'), t('assistant.conn.errorBody', vars), 'setup'],
  }[ai.state] || [t('assistant.conn.errorTitle'), t('assistant.conn.errorBody', vars), 'setup'];
  return (
    <section class={`ai-conn card${compact ? ' is-compact' : ''}`} aria-labelledby="ai-conn-h" data-conn={ai.state}>
      <h2 id="ai-conn-h" class="card-title"><Icon name="plug" />{body[0]}</h2>
      <p class="ai-conn-body">{body[1]}</p>
      {body[2] === 'setup' && !compact && (
        <ol class="ai-steps">
          <li>{t('assistant.conn.step1')}</li><li>{t('assistant.conn.step2', vars)}</li><li>{t('assistant.conn.step3', vars)}</li><li>{t('assistant.conn.step4')}</li>
        </ol>
      )}
      <div class="ai-conn-actions">
        {(body[2] === 'connect' || body[2] === 'setup') && <Button variant="primary" icon="plug" busy={busy} onClick={run(() => p.connect?.())}>{t('assistant.conn.connect')}</Button>}
        {body[2] === 'manage' && <Button variant="primary" busy={busy} onClick={run(async () => { await p.managePermissions?.(); await p.refresh?.(); })}>{t('assistant.conn.manage')}</Button>}
        {ai.state !== 'unavailable_here' && again}
      </div>
    </section>
  );
}

export function SearchStatus({ conn }) {
  const t = useT();
  const s = conn.search?.state;
  const [busy, setBusy] = useState(false);
  if (conn.ai?.state !== 'ready') return null;
  const vars = { search: SEARCH_SERVER };
  const text = s === 'ready' ? t('assistant.search.on') : s === 'needs_consent' ? t('assistant.search.ask') : s === 'not_allowed' ? t('assistant.search.denied') : t('assistant.search.off', vars);
  return (
    <p class={`ai-search-status${s === 'ready' ? ' is-on' : ''}`} data-search={s}>
      <Icon name={s === 'ready' ? 'globe' : 'info'} size={16} />
      <span>{text}</span>
      {s === 'needs_consent' && <Button size="sm" variant="ghost" busy={busy} onClick={async () => { setBusy(true); try { await getAssistant().allowSearch?.(); } finally { setBusy(false); } }}>{t('assistant.search.allow')}</Button>}
    </p>
  );
}

// ---- Facts -----------------------------------------------------------------------
export function FactChip({ status }) {
  const t = useT();
  return <Badge tone={STATUS_TONE[status] || 'muted'} icon={STATUS_ICON[status]}>{t(`assistant.fact.${status}`)}</Badge>;
}

export function FactList({ facts }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const [open, setOpen] = useState(null);
  if (!facts?.length) return null;
  return (
    <section class="ai-facts" aria-label={t('assistant.facts')}>
      <h3 class="ai-sub">{t('assistant.facts')}</h3>
      <ul>
        {facts.map((f, i) => (
          <li key={i} class={`ai-fact is-${f.status}`} data-status={f.status}>
            <FactChip status={f.status} />
            <div class="ai-fact-body">
              <span class="ai-fact-claim">{f.claim}</span>
              {f.method && <span class="ai-fact-meta">{t('assistant.fact.method', { method: f.method })}</span>}
              {f.validUntil && <span class="ai-fact-meta">{t('assistant.fact.validUntil', { time: formatStamp(f.validUntil, settings) })}</span>}
              {f.downgraded === 'live_only' && <span class="ai-fact-meta">{t('assistant.fact.liveOnly')}</span>}
              {(f.downgraded === 'quote_not_found' || f.downgraded === 'no_evidence') && <span class="ai-fact-meta">{t('assistant.fact.downgraded')}</span>}
              {f.status === 'reported' && f.sources?.[0] && <span class="ai-fact-meta">{formatStamp(f.sources[0].retrievedAt, settings)}</span>}
              {f.sources?.length > 0 && f.status !== 'reported' && (
                <button type="button" class="link-btn ai-fact-src" onClick={() => setOpen(f)} aria-haspopup="dialog">
                  {t('assistant.fact.sources', { count: f.sources.length, n: f.sources.length })}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {open && <SourcesDialog fact={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

export function SourcesDialog({ fact, onClose }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  return (
    <Dialog title={t('assistant.sources.title')} onClose={onClose} closeLabel={t('actions.close')} footer={<Button variant="primary" onClick={onClose}>{t('actions.done')}</Button>}>
      <p class="ai-src-claim"><FactChip status={fact.status} /> {fact.claim}</p>
      {fact.quote && <blockquote class="ai-src-quote">{t('assistant.sources.quote', { quote: fact.quote })}</blockquote>}
      <ul class="ai-src-list">
        {fact.sources.map(s => (
          <li key={s.id}>
            <span class="ai-src-name"><bdi>{s.name}</bdi></span>
            <span class="ai-src-kind">{t(`assistant.sources.kind.${s.kind}`)} · {t('assistant.sources.retrieved', { time: formatStamp(s.retrievedAt, settings) })}</span>
            {s.url && <a class="ai-src-link" href={s.url} target="_blank" rel="noopener noreferrer nofollow">{t('assistant.sources.open', { host: hostOf(s.url) })}<Icon name="open" size={14} /></a>}
          </li>
        ))}
      </ul>
      <p class="ai-src-note">{t('assistant.sources.note')}</p>
    </Dialog>
  );
}

// ---- Options ---------------------------------------------------------------------
export function OptionsCompare({ options, facts, units }) {
  const t = useT();
  if (!options?.length) return null;
  return (
    <section class="ai-options" aria-label={t('assistant.options')}>
      <h3 class="ai-sub">{t('assistant.options')}</h3>
      <ul class="ai-option-list">
        {options.map((o, i) => {
          const fs = (o.factRefs || []).map(k => facts?.[k]).filter(Boolean);
          return (
            <li key={i} class={`ai-option card${o.recommended ? ' is-rec' : ''}`}>
              <div class="ai-option-head"><strong><bdi>{o.name}</bdi></strong>{o.recommended && <Badge tone="gold" icon="star">{t('assistant.recommended')}</Badge>}</div>
              {o.summary && <p>{o.summary}</p>}
              <dl class="ai-option-stats">
                {o.distanceKm != null && <div><dt>{t('assistant.opt.distance')}</dt><dd>{distance(o.distanceKm, units)}</dd></div>}
                {o.travelMinutes != null && <div><dt>{t('assistant.opt.time')}</dt><dd>{t('assistant.opt.minutes', { n: number(o.travelMinutes) })}</dd></div>}
                {o.cost && <div><dt>{t('assistant.opt.cost')}</dt><dd>{o.cost}</dd></div>}
              </dl>
              {fs.length > 0 && <p class="ai-option-facts">{fs.map((f, k) => <FactChip key={k} status={f.status} />)}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---- Searches --------------------------------------------------------------------
export function SearchLog({ searches }) {
  const t = useT();
  if (!searches?.length) return null;
  return (
    <details class="ai-searchlog">
      <summary>{t('assistant.searched', { count: searches.length, n: searches.length })}</summary>
      <ul>
        {searches.map((s, i) => (
          <li key={i}><Icon name={s.kind === 'search' ? 'search' : 'globe'} size={14} /><bdi class="ai-searchlog-text">{s.text}</bdi>
            <span class="ai-searchlog-res">{s.ok ? t('assistant.search.results', { count: s.results, n: s.results }) : s.code === 'not_connected' ? t('assistant.search.notDone') : t('assistant.search.failed', { code: s.code })}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

// ---- Trip draft (natural-language trip creation) --------------------------------------
export function TripDraftCard({ draft, onReview }) {
  const t = useT();
  const g = new Set(draft.guessed || []);
  const val = (k, v) => (v == null || v === '' || (Array.isArray(v) && !v.length) ? <em class="ai-missing">{t('assistant.draft.missing')}</em> : <>{v}{g.has(k) && <span class="ai-guess"> ({t('assistant.draft.guessed')})</span>}</>);
  const rows = [
    ['destinationName', t('form.destination'), draft.destinationName],
    ['tripType', t('form.tripType'), draft.tripType ? t(`tripType.${draft.tripType}`) : null],
    ['startDate', t('form.departure'), draft.startDate],
    ['endDate', t('form.return'), draft.endDate],
    ['startTime', t('form.startTime'), draft.startTime && draft.endTime ? `${draft.startTime}–${draft.endTime}` : null],
    ['adults', t('form.adults'), draft.adults],
    ['children', t('form.children'), draft.children],
    ['budgetAmount', t('form.budget'), draft.budgetAmount != null && draft.currency ? `${number(draft.budgetAmount)} ${draft.currency}` : null],
    ['styles', t('form.styles'), draft.styles?.length ? list(draft.styles.map(s => t(`style.${s}`))) : null],
    ['requirements', t('form.requirements'), draft.requirements],
  ];
  return (
    <section class="ai-draft card" aria-labelledby="ai-draft-h">
      <h3 class="ai-sub" id="ai-draft-h"><Icon name="suitcase" size={18} />{t('assistant.draft.title')}</h3>
      <dl class="ai-draft-grid">{rows.filter(r => !(r[0] === 'startTime' && !r[2])).map(([k, label, v]) => <div key={k}><dt>{label}</dt><dd>{val(k, v)}</dd></div>)}</dl>
      <p class="ai-draft-note">{t('assistant.draft.note')}</p>
      <Button variant="primary" icon="arrowRight" onClick={onReview}>{t('assistant.draft.review')}</Button>
    </section>
  );
}

// ---- Proposal preview -----------------------------------------------------------------
function ActLine({ a, settings, t }) {
  return (
    <span class="ai-act">
      <Icon name={ACTIVITY_ICON[a.category] || 'pin'} size={15} />
      <span><bdi>{a.name}</bdi> · {formatDate(a.date, settings, 'short')}{a.startTime ? ` ${formatTime(a.startTime, settings)}${a.endTime ? `–${formatTime(a.endTime, settings)}` : ''}` : ''}{a.location?.name ? ` · ${a.location.name}` : ''}{a.estCost?.amountMinor ? ` · ${money(a.estCost.amountMinor, a.estCost.currency)}` : ''}</span>
    </span>
  );
}
function fieldText(k, v, t, settings) {
  if (v == null) return '—';
  if (k === 'budget') return money(v.amountMinor, v.currency);
  if (k === 'travellers') return travellersText(v);
  if (k === 'startDate' || k === 'endDate') return formatDate(v, settings);
  if (k === 'startTime' || k === 'endTime') return formatTime(v, settings);
  if (k === 'styles') return list(v.map(s => t(`style.${s}`)));
  if (Array.isArray(v)) return list(v);
  return String(v);
}
const FIELD_LABEL = { startDate: 'form.departure', endDate: 'form.return', startTime: 'form.startTime', endTime: 'form.endTime', travellers: 'trip.travellers', budget: 'form.budget', styles: 'form.styles', interests: 'form.interests', requirements: 'form.requirements' };

export function ChangePreview({ change }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const d = change.diff;
  return (
    <div class="ai-preview">
      {d.added.length > 0 && <div><h4>{t('assistant.prop.adds')}</h4><ul>{d.added.map(a => <li key={a.id}><ActLine a={a} settings={settings} t={t} /></li>)}</ul></div>}
      {d.replaced.map(x => (
        <div key={x.to.id} class="ai-before-after">
          <div><h4>{t('assistant.prop.replaces')}</h4><ActLine a={x.from} settings={settings} t={t} /></div>
          <div><h4>{t('assistant.prop.with')}</h4><ActLine a={x.to} settings={settings} t={t} /></div>
          <p class="ai-kept">{t('assistant.prop.keptNote')}</p>
        </div>
      ))}
      {[...d.updated, ...d.moved].map(x => (
        <div key={x.to.id} class="ai-before-after">
          <div><h4>{t('assistant.prop.before')}</h4><ActLine a={x.from} settings={settings} t={t} /></div>
          <div><h4>{t('assistant.prop.after')}</h4><ActLine a={x.to} settings={settings} t={t} /></div>
        </div>
      ))}
      {d.removed.length > 0 && <div><h4>{t('assistant.prop.removes')}</h4><ul>{d.removed.map(a => <li key={a.id}><ActLine a={a} settings={settings} t={t} /></li>)}</ul></div>}
      {d.trip.length > 0 && <div><h4>{t('assistant.prop.changes')}</h4><ul>{d.trip.map(c => <li key={c.field}>{t(FIELD_LABEL[c.field] || 'form.tripType')}: {fieldText(c.field, c.from, t, settings)} → <strong>{fieldText(c.field, c.to, t, settings)}</strong></li>)}</ul></div>}
      {d.estimates.length > 0 && <div><h4>{t('assistant.prop.adds')}</h4><ul>{d.estimates.map(e => <li key={e.id}>{t('assistant.prop.estimate', { description: e.description, amount: money(e.amountMinor, e.currency) })}</li>)}</ul></div>}
      {(d.added.length + d.replaced.length + d.updated.length + d.moved.length) > 0 && (
        <div class="ai-warnings">
          <h4>{t('assistant.prop.warnings')}</h4>
          {change.warnings.length ? <ul>{change.warnings.map((w, i) => <li key={i} class={w.isNew ? 'is-new' : ''}><Icon name="alert" size={14} /><span>{formatDate(w.date, settings, 'short')}{w.name ? <>, <bdi>{w.name}</bdi></> : null}: {w.warning ? scheduleWarningText(t, w.warning, settings) : w.text}</span>{w.isNew && <Badge tone="warn">{t('assistant.prop.newWarning')}</Badge>}</li>)}</ul> : <p>{t('assistant.prop.noWarnings')}</p>}
        </div>
      )}
    </div>
  );
}

export function ErrorList({ errors }) {
  const t = useT();
  return <ul class="ai-errors">{errors.map((e, i) => <li key={i}>{e.item ? <><bdi>{e.item}</bdi>: </> : null}{t(e.key, e.params)}</li>)}</ul>;
}
export { Notice };
