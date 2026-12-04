// Data service: chooses the storage backend, keeps the live subscription, and feeds
// documents into the store. Loading is time-limited without re-subscribing.
import { getState, setState } from './store.js';
import { selectBackend, LocalDocStore, MemoryDocStore, localStorageWorks } from '../storage/select-backend.js';
import { Repository } from '../storage/repository.js';
import { parseDocs, DOC } from '../storage/schema.js';
import { normalizeSettings } from '../settings/defaults.js';
import { getLang, setLanguage } from '../i18n/engine.js';
import { setUI } from './store.js';

let repo = null;
let unsub = null;
let slowTimer = null;
let cleanedOrphans = false;

export const getRepo = () => repo;

function applyDocs(docs, { definitive }) {
  const parsed = parseDocs(docs);
  setState(s => ({
    ...s,
    docs,
    trips: parsed.trips, itins: parsed.itins, expenses: parsed.expenses, chats: parsed.chats, revs: parsed.revs,
    settings: parsed.settings ? normalizeSettings(parsed.settings, s.settings.language) : s.settings,
    settingsSaved: !!parsed.settings || s.settingsSaved,
    boot: definitive ? { status: 'ready', error: null, slow: false, stale: false } : { ...s.boot, status: 'ready', stale: true },
  }));
  if (parsed.settings && parsed.settings.language && parsed.settings.language !== getLang()) switchLanguage(parsed.settings.language).catch(() => {});
  if (definitive && !cleanedOrphans && parsed.orphans.length && repo) {
    cleanedOrphans = true;
    for (const id of parsed.orphans) repo.removeDoc(id).catch(() => {});
  }
}

function attach(store, notice = null) {
  try { unsub?.(); } catch { /* ignore */ }
  clearTimeout(slowTimer);
  repo = new Repository(store);
  cleanedOrphans = false;
  setState(s => ({ ...s, backend: { kind: store.kind, notice }, boot: { status: 'loading', error: null, slow: false, stale: false } }));
  slowTimer = setTimeout(() => setState(s => (s.boot.status === 'loading' || s.boot.stale ? { ...s, boot: { ...s.boot, slow: true } } : s)), 10000);
  unsub = store.start(
    ({ docs, definitive }) => { if (definitive) clearTimeout(slowTimer); applyDocs(docs, { definitive }); },
    err => {
      clearTimeout(slowTimer);
      setState(s => ({ ...s, boot: s.boot.status === 'ready' && !s.boot.stale ? { ...s.boot, liveError: err.code } : { status: 'error', error: err.code, slow: false, stale: false } }));
    },
  );
}

export async function boot() {
  setState(s => ({ ...s, boot: { status: 'loading', error: null, slow: false, stale: false } }));
  const store = await selectBackend();
  attach(store);
}
/** Retry after a terminal load error (the previous subscription is dead). */
export function retryLoad() {
  const kind = getState().backend.kind;
  if (kind === 'account') return boot();
  attach(kind === 'local' && localStorageWorks() ? new LocalDocStore() : new MemoryDocStore(), getState().backend.notice);
  return Promise.resolve();
}
/** Continue in this browser when account storage can't be reached or doesn't allow writing. */
export function useBrowserStorage(notice = 'switched_local') {
  attach(localStorageWorks() ? new LocalDocStore() : new MemoryDocStore(), notice);
}
/** Recovery for unreadable browser data: the backup copy is kept, the main key is cleared. */
export function resetCorruptLocal() {
  const store = new LocalDocStore();
  store.resetCorrupt();
  attach(store, 'recovered');
}
/** Reflect a confirmed write immediately (the live subscription will deliver the same data). */
export function applyLocal(id, body) {
  const docs = { ...getState().docs };
  if (body === null) delete docs[id]; else docs[id] = { ...body };
  applyDocs(docs, { definitive: getState().boot.stale ? false : true });
}

export async function switchLanguage(code) {
  setUI({ langStatus: 'loading' });
  try {
    const lang = await setLanguage(code);
    setUI({ lang, langStatus: 'idle' });
    try { localStorage.setItem('rtg:lang', lang); } catch { /* convenience only */ }
    return lang;
  } catch (e) {
    setUI({ langStatus: 'error' });
    throw e;
  }
}
export { DOC };
