// MemoryDocStore: last-resort store when no persistent storage works. Data is lost
// when the page closes, and the UI says so with a persistent banner.
export class MemoryDocStore {
  constructor() { this.kind = 'memory'; this.docs = {}; this.listener = null; }
  start(onChange) { this.listener = onChange; queueMicrotask(() => onChange({ docs: { ...this.docs }, definitive: true })); return () => { this.listener = null; }; }
  async set(id, body) { this.docs[id] = JSON.parse(JSON.stringify(body)); this.emit(); }
  async remove(id) { delete this.docs[id]; this.emit(); }
  emit() { this.listener?.({ docs: { ...this.docs }, definitive: true }); }
}
