import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore, useT } from '../state/hooks.js';
import { DataGate } from '../components/DataGate.jsx';
import { PageHeader, Segmented, ChipGroup, Button, Notice, Skeleton, LinkButton, Badge } from '../components/ui.jsx';
import { Dialog } from '../components/Dialog.jsx';
import { Icon } from '../components/Icon.jsx';
import { LANGUAGES } from '../i18n/languages.js';
import { CurrencyOptions } from '../data/currencies.jsx';
import { DATE_FORMATS, TIME_FORMATS, THEMES, UNITS, PACES, BUDGET_STYLES, FOOD_PREFS, ACCOMMODATION_PREFS, ACCESSIBILITY_PREFS, ACTIVITY_PREFS, CROWD_PREFS } from '../settings/defaults.js';
import { saveSettings, exportData, inspectImport, importTrips, deleteAllData, clearConversations } from '../state/actions.js';
import { getAssistant } from '../ai/provider.js';
import { AI_SERVER, SEARCH_SERVER } from '../ai/contracts.js';
import { loadSamples, removeSamples } from '../state/samples.js';
import { confirmDialog, toast } from '../state/ui.js';
import { storageErrorText } from '../state/selectors.js';
import { formatDate, formatTime, distance } from '../i18n/format.js';
import { todayISO } from '../domain/dates.js';
import { navigate } from '../app/router.js';

export function Settings() {
  const t = useT();
  return (
    <div class="page page-settings">
      <div class="page-inner">
        <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />
        <DataGate skeleton={<div class="settings-grid" role="status">{[0, 1, 2].map(i => <div class="card" key={i}><Skeleton w="35%" h={22} /><Skeleton h={44} /><Skeleton h={44} /></div>)}</div>}>
          {() => <SettingsInner />}
        </DataGate>
      </div>
    </div>
  );
}

/** Saves a settings patch with a visible status per section (never a false "Saved"). */
function useSaver() {
  const [state, setState] = useState({ status: 'idle', error: null, last: null });
  const save = async patch => {
    setState({ status: 'saving', error: null, last: patch });
    try { await saveSettings(patch); setState({ status: 'saved', error: null, last: null }); }
    catch (e) { setState({ status: 'error', error: e?.code === 'load_failed' ? 'lang' : storageErrorText(e), last: patch }); }
  };
  return [state, save, () => state.last && save(state.last)];
}
function SaveStatus({ s, onRetry, t }) {
  return (
    <span class={`save-status is-${s.status}`} role="status" aria-live="polite">
      {s.status === 'saving' && <><span class="spinner spinner-sm" aria-hidden="true" />{t('settings.saving')}</>}
      {s.status === 'saved' && <><Icon name="check" size={16} />{t('settings.saved')}</>}
      {s.status === 'error' && <><Icon name="alert" size={16} />{s.error === 'lang' ? t('settings.langLoadFailed') : t('settings.saveFailed')} <button type="button" class="link-btn" onClick={onRetry}>{t('states.retry')}</button></>}
    </span>
  );
}
function Section({ id, icon, title, sub, status, children }) {
  return (
    <section class="card settings-section" aria-labelledby={`${id}-h`} id={`sec-${id}`}>
      <div class="settings-head">
        <div><h2 id={`${id}-h`} class="card-title"><Icon name={icon} />{title}</h2>{sub && <p class="card-sub">{sub}</p>}</div>
        {status}
      </div>
      {children}
    </section>
  );
}
function NotesField({ id, label, value, onSave, t }) {
  const [v, setV] = useState(value || '');
  useEffect(() => setV(value || ''), [value]);
  return (
    <div class="field">
      <label class="field-label" for={id}>{label}<span class="opt">{t('form.optional')}</span></label>
      <textarea id={id} class="input textarea" rows={2} maxLength={500} value={v} onInput={e => setV(e.currentTarget.value)} onBlur={() => { if (v !== (value || '')) onSave(v.trim()); }} />
    </div>
  );
}

function SettingsInner() {
  const t = useT();
  const s = useStore(st => ({ v: st.settings })).v;
  const langStatus = useStore(st => ({ v: st.ui.langStatus })).v;
  const aiState = useStore(st => ({ v: st.assistant?.ai?.state || 'checking' })).v;
  const [langS, saveLangRaw, retryLang] = useSaver();
  // Keep the chosen language selected while its file loads (instead of snapping back).
  const [pendingLang, setPendingLang] = useState(null);
  const saveLang = async patch => { setPendingLang(patch.language); try { await saveLangRaw(patch); } finally { setPendingLang(null); } };
  const shownLang = pendingLang || s.language;
  const [fmtS, saveFmt, retryFmt] = useSaver();
  const [appS, saveApp, retryApp] = useSaver();
  const [prefS, savePref, retryPref] = useSaver();
  const tr = s.travel;
  const toggle = (key, v) => savePref({ travel: { [key]: tr[key].includes(v) ? tr[key].filter(x => x !== v) : [...tr[key], v] } });
  const sample = todayISO();
  return (
    <div class="settings-grid">
      <Section id="lang" icon="globe" title={t('settings.language')} sub={t('settings.languageSub')} status={<SaveStatus s={langS} onRetry={retryLang} t={t} />}>
        <div class="lang-grid" role="radiogroup" aria-label={t('settings.language')}>
          {LANGUAGES.map(l => (
            <label key={l.code} class={`lang-opt${shownLang === l.code ? ' is-on' : ''}`} lang={l.intl} dir={l.dir}>
              <input type="radio" name="language" value={l.code} checked={shownLang === l.code} disabled={!!pendingLang || langStatus === 'loading'} onChange={() => saveLang({ language: l.code })} data-lang={l.code} />
              <span class="lang-name">{l.name}</span>
              {pendingLang === l.code && <span class="spinner spinner-sm" aria-hidden="true" />}
              {l.dir === 'rtl' && <span class="lang-dir">RTL</span>}
            </label>
          ))}
        </div>
        <p class="small-note"><Icon name="info" size={14} />{t('settings.translationNote')}</p>
      </Section>

      <Section id="fmt" icon="calendar" title={t('settings.formats')} sub={t('settings.formatsSub')} status={<SaveStatus s={fmtS} onRetry={retryFmt} t={t} />}>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="set-currency">{t('settings.currency')}</label>
            <select id="set-currency" class="input" value={s.currency} onChange={e => saveFmt({ currency: e.currentTarget.value })}><CurrencyOptions extra={s.currency} /></select>
            <p class="field-hint">{t('settings.currencyHint')}</p>
          </div>
          <div class="field">
            <span class="field-label">{t('settings.units')}</span>
            <Segmented name="units" label={t('settings.units')} idPrefix="units" value={s.units} onChange={v => saveFmt({ units: v })} options={UNITS.map(u => ({ value: u, label: t(`settings.units.${u}`) }))} />
            <p class="field-hint">{t('settings.unitsPreview', { d: distance(5, s.units) })}</p>
          </div>
          <div class="field">
            <label class="field-label" for="set-date">{t('settings.dateFormat')}</label>
            <select id="set-date" class="input" value={s.dateFormat} onChange={e => saveFmt({ dateFormat: e.currentTarget.value })}>
              {DATE_FORMATS.map(f => <option key={f} value={f}>{t(`settings.date.${f}`)} — {formatDate(sample, { ...s, dateFormat: f })}</option>)}
            </select>
            <p class="field-hint" data-testid="date-preview">{t('settings.preview')}: {formatDate(sample, s)}</p>
          </div>
          <div class="field">
            <span class="field-label">{t('settings.timeFormat')}</span>
            <Segmented name="timefmt" label={t('settings.timeFormat')} idPrefix="time" value={s.timeFormat} onChange={v => saveFmt({ timeFormat: v })} options={TIME_FORMATS.map(f => ({ value: f, label: t(`settings.time.${f}`) }))} />
            <p class="field-hint" data-testid="time-preview">{t('settings.preview')}: {formatTime('09:30', s)} · {formatTime('18:45', s)}</p>
          </div>
        </div>
      </Section>

      <Section id="app" icon="sun" title={t('settings.appearance')} status={<SaveStatus s={appS} onRetry={retryApp} t={t} />}>
        <div class="field">
          <span class="field-label">{t('settings.theme')}</span>
          <Segmented name="theme" label={t('settings.theme')} idPrefix="theme" value={s.theme} onChange={v => saveApp({ theme: v })} options={THEMES.map(v => ({ value: v, label: t(`settings.theme.${v}`), icon: v === 'dark' ? 'moon' : v === 'light' ? 'sun' : 'layers' }))} />
          <p class="field-hint">{t('settings.themeHint')}</p>
        </div>
      </Section>

      <Section id="pref" icon="sparkle" title={t('settings.travelPrefs')} sub={t('settings.travelPrefsSub')} status={<SaveStatus s={prefS} onRetry={retryPref} t={t} />}>
        <div class="form-grid">
          <div class="field"><span class="field-label">{t('settings.pace')}</span><Segmented name="pace" label={t('settings.pace')} idPrefix="pace" value={tr.pace} onChange={v => savePref({ travel: { pace: v } })} options={PACES.map(v => ({ value: v, label: t(`pref.pace.${v}`) }))} /></div>
          <div class="field"><span class="field-label">{t('settings.budgetStyle')}</span><Segmented name="bstyle" label={t('settings.budgetStyle')} idPrefix="bstyle" value={tr.budgetStyle} onChange={v => savePref({ travel: { budgetStyle: v } })} options={BUDGET_STYLES.map(v => ({ value: v, label: t(`pref.budget.${v}`) }))} /></div>
        </div>
        <div class="field"><span class="field-label">{t('settings.food')}</span><ChipGroup label={t('settings.food')} idPrefix="food" options={FOOD_PREFS.map(v => ({ value: v, label: t(`pref.food.${v}`) }))} values={tr.food} onToggle={v => toggle('food', v)} /></div>
        <NotesField id="set-foodNotes" label={t('settings.foodNotes')} value={tr.foodNotes} onSave={v => savePref({ travel: { foodNotes: v } })} t={t} />
        <div class="field"><span class="field-label">{t('settings.accommodation')}</span><ChipGroup label={t('settings.accommodation')} idPrefix="acc" options={ACCOMMODATION_PREFS.map(v => ({ value: v, label: t(`pref.acc.${v}`) }))} values={tr.accommodation} onToggle={v => toggle('accommodation', v)} /></div>
        <div class="field"><span class="field-label">{t('settings.accessibility')}</span><ChipGroup label={t('settings.accessibility')} idPrefix="access" options={ACCESSIBILITY_PREFS.map(v => ({ value: v, label: t(`pref.access.${v}`) }))} values={tr.accessibility} onToggle={v => toggle('accessibility', v)} /></div>
        <NotesField id="set-accessNotes" label={t('settings.accessibilityNotes')} value={tr.accessibilityNotes} onSave={v => savePref({ travel: { accessibilityNotes: v } })} t={t} />
        <div class="field"><span class="field-label">{t('settings.activities')}</span><ChipGroup label={t('settings.activities')} idPrefix="actp" options={ACTIVITY_PREFS.map(v => ({ value: v, label: t(`pref.act.${v}`) }))} values={tr.activities} onToggle={v => toggle('activities', v)} /></div>
        <div class="field"><span class="field-label">{t('settings.crowds')}</span><Segmented name="crowds" label={t('settings.crowds')} idPrefix="crowds" value={tr.crowds} onChange={v => savePref({ travel: { crowds: v } })} options={CROWD_PREFS.map(v => ({ value: v, label: t(`pref.crowds.${v}`) }))} /></div>
        <p class="small-note"><Icon name="info" size={14} />{t('settings.prefsUse')}</p>
      </Section>

      <AssistantSection />

      <DataSection />

      <section class="card settings-section" aria-labelledby="about-h">
        <h2 id="about-h" class="card-title"><Icon name="info" />{t('settings.about')}</h2>
        <dl class="kv">
          <div><dt>{t('settings.version')}</dt><dd>1.0 · {t('settings.phase1')}</dd></div>
          <div><dt>{t('assistant.title')}</dt><dd>{t(`assistant.state.${aiState}`)}</dd></div>
        </dl>
        <p class="small-note">{t('settings.aboutBody')}</p>
        <LinkButton href="#credits" variant="secondary" icon="image" onClick={e => { e.preventDefault(); navigate('#credits'); }}>{t('credits.title')}</LinkButton>
      </section>
    </div>
  );
}

function AssistantSection() {
  const t = useT();
  const conn = useStore(st => ({ v: st.assistant })).v;
  const chats = useStore(st => ({ v: st.chats })).v;
  const runs = useStore(st => ({ v: st.assistantRuns })).v;
  const [busy, setBusy] = useState(null);
  const count = Object.values(chats || {}).filter(c => c?.messages?.length).length;
  const ai = conn.ai?.state || 'checking', search = conn.search?.state || 'checking';
  const tone = s => (s === 'ready' ? 'ok' : s === 'checking' ? 'muted' : 'warn');
  const check = async () => { setBusy('check'); try { await getAssistant().refresh?.(); } finally { setBusy(null); } };
  const clear = async () => {
    if (!(await confirmDialog({ title: t('settings.clearChatsTitle'), body: t('settings.clearChatsBody'), confirmLabel: t('settings.clearChats') }))) return;
    setBusy('clear');
    try { const n = await clearConversations(); toast(t('settings.clearChatsDone', { count: n, n })); }
    catch (e) { toast(storageErrorText(e), 'error'); }
    finally { setBusy(null); }
  };
  return (
    <Section id="assistant" icon="sparkle" title={t('settings.assistant')} sub={t('settings.assistantSub')}>
      <dl class="kv">
        <div><dt>{t('settings.aiConn', { name: AI_SERVER })}</dt><dd><Badge tone={tone(ai)}>{t(`assistant.state.${ai}`)}</Badge>{ai === 'ready' && conn.ai.model ? <span class="small-note"> {t('assistant.model', { model: conn.ai.model })}</span> : null}</dd></div>
        <div><dt>{t('settings.searchConn', { search: SEARCH_SERVER })}</dt><dd><Badge tone={tone(search)}>{t(`assistant.state.${search}`)}</Badge></dd></div>
      </dl>
      <p class="small-note"><Icon name="info" size={14} />{t('assistant.privacyBody', { name: AI_SERVER, search: SEARCH_SERVER })}</p>
      <div class="data-actions">
        <Button variant="secondary" icon="refresh" busy={busy === 'check'} onClick={check}>{t('assistant.conn.checkAgain')}</Button>
        <LinkButton href="#assistant" variant="secondary" icon="sparkle" onClick={e => { e.preventDefault(); navigate('#assistant'); }}>{t('assistant.open')}</LinkButton>
      </div>
      <div class="data-actions">
        <span class="small-note">{t('settings.chatCount', { count, n: count })}</span>
        <Button variant="danger" icon="trash" busy={busy === 'clear'} disabled={!count || Object.keys(runs || {}).length > 0} onClick={clear} id="clear-chats">{t('settings.clearChats')}</Button>
      </div>
    </Section>
  );
}

function DataSection() {
  const t = useT();
  const kind = useStore(st => ({ v: st.backend.kind })).v;
  const trips = useStore(st => ({ v: st.trips })).v;
  const count = Object.keys(trips).length;
  const hasSample = Object.values(trips).some(x => x.sample);
  const [busy, setBusy] = useState(null);
  const [exportText, setExportText] = useState(null);
  const [importInfo, setImportInfo] = useState(null);
  const fileRef = useRef(null);
  const run = async (key, fn) => { if (busy) return; setBusy(key); try { await fn(); } finally { setBusy(null); } };
  const doExport = () => run('export', async () => {
    const json = JSON.stringify(exportData(), null, 2);
    const name = `ready-to-go-${todayISO()}.json`;
    let downloads = null;
    try { downloads = window.claude?.use ? await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 3000))]) : null; } catch { downloads = null; }
    if (downloads) {
      try { await downloads.save({ filename: name, data: json }); toast(t('settings.exported')); return; }
      catch (e) { if (e?.code === 'declined') { toast(t('settings.exportDeclined'), 'info'); return; } }
    }
    setExportText(json); // fallback: show the data to copy
  });
  const onFile = async e => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setImportInfo({ ok: false, reason: 'too_big' }); return; }
    const text = await f.text().catch(() => null);
    setImportInfo(text == null ? { ok: false, reason: 'not_json' } : inspectImport(text));
  };
  const confirmImport = () => run('import', async () => {
    try { const n = await importTrips(importInfo.trips); toast(t('settings.imported', { count: n, n })); setImportInfo(null); }
    catch (e2) { toast(`${t('settings.importFailed')} ${storageErrorText(e2)}`, 'error'); }
  });
  return (
    <section class="card settings-section" aria-labelledby="data-h" id="sec-data">
      <h2 id="data-h" class="card-title"><Icon name="database" />{t('settings.data')}</h2>
      <div class={`storage-card storage-${kind}`}>
        <Icon name={kind === 'account' ? 'cloud' : kind === 'local' ? 'database' : 'alert'} size={22} />
        <div><strong>{t(`storage.${kind}.title`)}</strong><p>{t(`storage.${kind}.body`)}</p></div>
      </div>
      <p class="small-note">{t('settings.tripCount', { count, n: count })}</p>
      <div class="data-actions">
        <Button icon="download" onClick={doExport} busy={busy === 'export'} disabled={!count}>{t('settings.export')}</Button>
        <Button icon="upload" onClick={() => fileRef.current?.click()}>{t('settings.import')}</Button>
        <input ref={fileRef} type="file" accept="application/json,.json" class="visually-hidden" onChange={onFile} tabIndex={-1} aria-hidden="true" id="import-file" />
        {hasSample
          ? <Button variant="ghost" icon="trash" busy={busy === 'samples'} onClick={() => run('samples', async () => { try { await removeSamples(); toast(t('samples.removed')); } catch (e) { toast(storageErrorText(e), 'error'); } })}>{t('samples.remove')}</Button>
          : <Button variant="ghost" icon="sparkle" busy={busy === 'samples'} onClick={() => run('samples', async () => { try { await loadSamples(); toast(t('samples.loaded')); } catch (e) { toast(storageErrorText(e), 'error'); } })}>{t('samples.load')}</Button>}
        <Button variant="danger" icon="trash" disabled={!count} busy={busy === 'delete'} onClick={() => run('delete', async () => {
          const word = t('settings.deleteWord');
          if (!(await confirmDialog({ title: t('settings.deleteAllTitle'), body: t('settings.deleteAllBody', { count, n: count }), confirmLabel: t('settings.deleteAll'), requireText: word }))) return;
          try { await deleteAllData(); toast(t('settings.deletedAll')); } catch (e) { toast(`${t('settings.deleteAllFailed')} ${storageErrorText(e)}`, 'error'); }
        })}>{t('settings.deleteAll')}</Button>
      </div>
      {importInfo && (
        importInfo.ok ? (
          <Notice tone="info" title={t('settings.importPreview')} actions={<><Button size="sm" variant="ghost" onClick={() => setImportInfo(null)}>{t('actions.cancel')}</Button><Button size="sm" variant="primary" busy={busy === 'import'} disabled={!importInfo.newCount} onClick={confirmImport} id="import-confirm">{t('settings.importConfirm', { count: importInfo.newCount, n: importInfo.newCount })}</Button></>}>
            {t('settings.importSummary', { n: importInfo.newCount, skip: importInfo.skipCount, bad: importInfo.invalidCount })}
          </Notice>
        ) : <Notice tone="error" title={t('settings.importInvalid')} actions={<Button size="sm" variant="ghost" onClick={() => setImportInfo(null)}>{t('actions.dismiss')}</Button>}>{t(`settings.importReason.${importInfo.reason}`)}</Notice>
      )}
      {exportText && (
        <Dialog title={t('settings.exportFallbackTitle')} onClose={() => setExportText(null)} footer={<Button variant="primary" onClick={() => setExportText(null)}>{t('actions.done')}</Button>}>
          <p class="dialog-text">{t('settings.exportFallbackBody')}</p>
          <label class="visually-hidden" for="export-text">{t('settings.export')}</label>
          <textarea id="export-text" class="input textarea mono" rows={10} readOnly value={exportText} onFocus={e => e.currentTarget.select()} />
        </Dialog>
      )}
    </section>
  );
}
