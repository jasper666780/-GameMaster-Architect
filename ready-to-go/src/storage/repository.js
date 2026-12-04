// Repository: typed writes over a DocStore. One write at a time per document (queued),
// size-checked before sending, and resolved only once the store confirms.
import { DOC, SCHEMA_VERSION, MAX_DOC_BYTES } from './schema.js';
import { StorageError } from './errors.js';

export class Repository {
  constructor(store) { this.store = store; this.queues = new Map(); }
  get kind() { return this.store.kind; }
  enqueue(id, fn) {
    const prev = this.queues.get(id) || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    this.queues.set(id, next.finally(() => { if (this.queues.get(id) === next) this.queues.delete(id); }));
    return next;
  }
  put(id, body) {
    const doc = { ...body, schemaVersion: SCHEMA_VERSION, updatedAt: new Date().toISOString() };
    const bytes = new TextEncoder().encode(JSON.stringify(doc)).length;
    if (bytes > MAX_DOC_BYTES) return Promise.reject(new StorageError('too_large'));
    return this.enqueue(id, () => this.store.set(id, doc));
  }
  del(id) { return this.enqueue(id, () => this.store.remove(id)); }
  saveTrip(trip) { return this.put(DOC.trip(trip.id), trip); }
  saveActivities(tripId, activities) { return this.put(DOC.itin(tripId), { tripId, activities }); }
  saveExpenses(tripId, items) { return this.put(DOC.exp(tripId), { tripId, items }); }
  saveSettings(settings) { return this.put(DOC.settings, settings); }
  saveChat(tripId, chat) { return this.put(DOC.chat(tripId), chat); }
  saveRevisions(tripId, items) { return this.put(DOC.rev(tripId), { tripId, items }); }
  /**
   * Delete the trip document first, then its itinerary, expenses, assistant conversation and revisions. If a later step
   * fails, the leftovers are invisible orphans that are cleaned up on the next load —
   * the user never sees a trip with half of its data missing.
   */
  async deleteTrip(tripId) {
    await this.del(DOC.trip(tripId));
    await Promise.allSettled([this.del(DOC.itin(tripId)), this.del(DOC.exp(tripId)), this.del(DOC.chat(tripId)), this.del(DOC.rev(tripId))]);
  }
  removeDoc(id) { return this.del(id); }
}
