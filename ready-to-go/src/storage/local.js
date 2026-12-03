// LocalDocStore: browser storage ("this browser only"). One versioned key holds a map
// of documents. Corrupt data is never deleted: it is copied to a backup key and the
// app shows a recovery screen. Other tabs are kept in sync via the `storage` event.
import { StorageError, toStorageError } from './errors.js';

export const LOCAL_KEY = 'rtg:v1:docs';

export function localStorageWorks() {
  try { const k = 'rtg:probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; }
}

export class LocalDocStore {
  constructor(key = LOCAL_KEY) { this.kind = 'local'; this.key = key; this.listener = null; this.onStorage = null; }
  read() {
    let raw;
    try { raw = localStorage.getItem(this.key); } catch (e) { throw toStorageError(e); }
    if (raw == null) return {};
    try {
      const v = JSON.parse(raw);
      if (!v || typeof v !== 'object' || Array.isArray(v) || typeof v.docs !== 'object') throw new Error('shape');
      return v.docs;
    } catch {
      try { localStorage.setItem(`${this.key}:backup-${Date.now()}`, raw); } catch { /* keep going: original stays untouched */ }
      throw new StorageError('corrupt');
    }
  }
  write(docs) {
    try { localStorage.setItem(this.key, JSON.stringify({ v: 1, docs })); } catch (e) { throw toStorageError(e); }
  }
  start(onChange, onError) {
    this.listener = onChange;
    queueMicrotask(() => {
      try { onChange({ docs: this.read(), definitive: true }); } catch (e) { onError?.(toStorageError(e)); }
    });
    this.onStorage = ev => { if (ev.key === this.key) { try { onChange({ docs: this.read(), definitive: true }); } catch (e) { onError?.(toStorageError(e)); } } };
    try { window.addEventListener('storage', this.onStorage); } catch { /* not in a window */ }
    return () => { this.listener = null; try { window.removeEventListener('storage', this.onStorage); } catch { /* ignore */ } };
  }
  async set(id, body) { const docs = this.read(); docs[id] = body; this.write(docs); this.listener?.({ docs, definitive: true }); }
  async remove(id) { const docs = this.read(); delete docs[id]; this.write(docs); this.listener?.({ docs, definitive: true }); }
  /** Recovery: discard unreadable data (the backup copy remains). */
  resetCorrupt() { try { localStorage.removeItem(this.key); } catch (e) { throw toStorageError(e); } }
}
