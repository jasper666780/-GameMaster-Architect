// Save / load with three save slots. Each slot is a small JSON document kept
// in localStorage (guarded — Safari private mode and sandboxed pages can
// throw). Slot 1 keeps the original key so saves from earlier versions load.
// When the game runs as a published Claude artifact it can also mirror every
// slot to the artifact's per-person cloud storage, if that is available.
const KEYS = ['island-survival-lowpoly-save-v1', 'island-survival-lowpoly-save-s2', 'island-survival-lowpoly-save-s3'];
export const SAVE_VERSION = 3; // 3: several locations (islands, the city) in one save
export const SLOTS = 3;

const memory = [null, null, null]; // fallback when localStorage is unavailable

function storage() {
  try {
    const s = window.localStorage;
    const k = '__isl_probe';
    s.setItem(k, '1'); s.removeItem(k);
    return s;
  } catch (_) { return null; }
}
const valid = d => d && (d.v === 1 || d.v === 2 || d.v === SAVE_VERSION) && !d.cleared;
const idx = slot => Math.max(0, Math.min(SLOTS - 1, (slot | 0) - 1));

export const Save = {
  available: !!storage(),
  cloud: null,
  slot: (() => { try { return Math.max(1, Math.min(SLOTS, +localStorage.getItem('isl-slot') || 1)); } catch (_) { return 1; } })(),

  setSlot(n) {
    this.slot = Math.max(1, Math.min(SLOTS, n | 0));
    try { localStorage.setItem('isl-slot', String(this.slot)); } catch (_) { /* ignore */ }
  },

  raw(slot) {
    const s = storage();
    try { return s ? s.getItem(KEYS[idx(slot)]) : memory[idx(slot)]; } catch (_) { return memory[idx(slot)]; }
  },

  read(slot = this.slot) {
    const raw = this.raw(slot);
    if (!raw) return null;
    try { const d = JSON.parse(raw); return valid(d) ? d : null; } catch (_) { return null; }
  },

  write(data, slot = this.slot) {
    data.v = SAVE_VERSION;
    data.savedAt = Date.now();
    const raw = JSON.stringify(data);
    memory[idx(slot)] = raw;
    const s = storage();
    let ok = false;
    if (s) { try { s.setItem(KEYS[idx(slot)], raw); ok = true; } catch (_) { ok = false; } }
    if (this.cloud) this.cloud.write(slot, raw).catch(() => {});
    return ok || !!memory[idx(slot)];
  },

  clear(slot = this.slot) {
    memory[idx(slot)] = null;
    const s = storage();
    if (s) { try { s.removeItem(KEYS[idx(slot)]); } catch (_) { /* ignore */ } }
    // tell the cloud copy too, so an abandoned game does not come back
    if (this.cloud) this.cloud.write(slot, JSON.stringify({ v: SAVE_VERSION, cleared: true, savedAt: Date.now() })).catch(() => {});
  },

  // short description of a slot for menus, or null when empty
  info(slot = this.slot) {
    const d = this.read(slot);
    if (!d) return null;
    const dt = new Date(d.savedAt || Date.now());
    const pad = n => String(n).padStart(2, '0');
    return {
      slot, when: `${dt.getMonth() + 1}/${dt.getDate()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`,
      at: d.savedAt || 0, day: d.sky?.day || 1, hp: d.stats?.hp ?? 3, level: d.house?.level || 0, loc: d.loc || 'home', coins: d.coins | 0, mode: d.mode || 'normal',
    };
  },
  all() { return [1, 2, 3].map(n => this.info(n)); },
  latest() {
    let best = null;
    for (const i of this.all()) if (i && (!best || i.at > best.at)) best = i;
    return best;
  },

  // Optional cloud mirror for the published artifact (never required).
  async initCloud() {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') return false;
      const user = await c.use('user');
      const db = await c.use('db');
      if (!user || !db) return false;
      const id = await user.id();
      if (!id) return false;
      if (!db.doc) return false;
      const refs = [1, 2, 3].map(n => db.doc(`data/users/${id}/save${n}`));
      let pulled = false;
      const writers = [];
      for (let n = 1; n <= SLOTS; n++) {
        const ref = refs[n - 1];
        let raw = null;
        try {
          const snap = await ref.get();
          if (snap && snap.exists === true) { const v = snap.data(); raw = v && typeof v.raw === 'string' ? v.raw : null; }
        } catch (_) { raw = null; }
        // read first: never write over a newer save from another device
        if (raw) {
          try {
            const cloudData = JSON.parse(raw);
            const local = this.read(n);
            if (cloudData && cloudData.cleared) {
              if (local && (cloudData.savedAt || 0) > (local.savedAt || 0)) { this.clear(n); pulled = true; }
            } else if (valid(cloudData) && (!local || (cloudData.savedAt || 0) > (local.savedAt || 0))) {
              memory[n - 1] = raw;
              const s = storage();
              if (s) { try { s.setItem(KEYS[n - 1], raw); } catch (_) { /* ignore */ } }
              pulled = true;
            }
          } catch (_) { /* ignore a broken cloud copy */ }
        }
        // one write at a time per slot, only the latest state, only when it changed
        let busy = false, queued = null, last = raw;
        const flush = async () => {
          if (busy || queued === null) return;
          const next = queued; queued = null;
          if (next === last) return;
          busy = true;
          try { await ref.set({ raw: next }); last = next; } catch (_) { /* offline or refused: local save still holds */ }
          busy = false;
          if (queued !== null) flush();
        };
        writers.push(async r => { queued = r; await flush(); });
      }
      this.cloud = { write: async (slot, r) => { const w = writers[idx(slot)]; if (w) await w(r); } };
      return pulled ? 'pulled' : true;
    } catch (_) {
      this.cloud = null;
      return false;
    }
  },
};
