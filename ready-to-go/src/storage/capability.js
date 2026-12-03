// CapabilityDocStore: the claude.ai `db` capability. Each viewer's documents live under
// their private subtree `data/users/<uid>/` (one collection, one live subscription).
// Follows the contract: subscribe once, one write at a time per document, retry a verb
// once on `unavailable`, time-limit loading without re-subscribing.
import { toStorageError } from './errors.js';

const jitter = () => new Promise(r => setTimeout(r, 300 + Math.random() * 500));

export class CapabilityDocStore {
  constructor(db, uid) {
    this.kind = 'account';
    this.db = db;
    this.uid = uid;
    this.col = db.collection(`data/users/${uid}`);
  }
  start(onChange, onError) {
    let unsub = () => {};
    try {
      unsub = this.col.onSnapshot(
        snap => {
          const docs = {};
          for (const d of snap.docs) if (d.exists) docs[d.id] = d.data();
          onChange({ docs, definitive: !snap.metadata?.fromCache });
        },
        err => onError?.(toStorageError(err)),
      );
    } catch (e) { queueMicrotask(() => onError?.(toStorageError(e))); }
    return () => { try { unsub(); } catch { /* ignore */ } };
  }
  async run(fn) {
    try { return await fn(); } catch (e) {
      if (e?.code === 'unavailable') { await jitter(); try { return await fn(); } catch (e2) { throw toStorageError(e2); } }
      throw toStorageError(e);
    }
  }
  set(id, body) { return this.run(() => this.col.doc(id).set(body)); }
  remove(id) { return this.run(() => this.col.doc(id).delete()); }
}
