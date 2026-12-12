// Save / load. The whole game state is a small JSON document kept in
// localStorage (guarded — Safari private mode and sandboxed pages can throw).
// When the game runs as a published Claude artifact it can also mirror the
// save to the artifact's per-person cloud storage, if that is available.
const KEY = 'island-survival-lowpoly-save-v1';
export const SAVE_VERSION = 1;

let memory = null; // fallback when localStorage is unavailable

function storage() {
  try {
    const s = window.localStorage;
    const k = '__isl_probe';
    s.setItem(k, '1'); s.removeItem(k);
    return s;
  } catch (_) { return null; }
}

export const Save = {
  available: !!storage(),
  cloud: null,

  read() {
    const s = storage();
    let raw = null;
    try { raw = s ? s.getItem(KEY) : memory; } catch (_) { raw = memory; }
    if (!raw) return null;
    try {
      const d = JSON.parse(raw);
      if (!d || d.v !== SAVE_VERSION || d.cleared) return null;
      return d;
    } catch (_) { return null; }
  },

  write(data) {
    data.v = SAVE_VERSION;
    data.savedAt = Date.now();
    const raw = JSON.stringify(data);
    memory = raw;
    const s = storage();
    let ok = false;
    if (s) { try { s.setItem(KEY, raw); ok = true; } catch (_) { ok = false; } }
    if (this.cloud) this.cloud.write(raw).catch(() => {});
    return ok || !!memory;
  },

  clear() {
    memory = null;
    const s = storage();
    if (s) { try { s.removeItem(KEY); } catch (_) { /* ignore */ } }
    // tell the cloud copy too, so an abandoned game does not come back
    if (this.cloud) this.cloud.write(JSON.stringify({ v: SAVE_VERSION, cleared: true, savedAt: Date.now() })).catch(() => {});
  },

  info() {
    const d = this.read();
    if (!d) return null;
    const dt = new Date(d.savedAt || Date.now());
    const pad = n => String(n).padStart(2, '0');
    return `${dt.getMonth() + 1}/${dt.getDate()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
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
      const path = `data/users/${id}/save1`;
      const ref = db.doc ? db.doc(path) : null;
      if (!ref) return false;
      const readCloud = async () => {
        const snap = await ref.get();
        if (!snap || snap.exists !== true) return null;
        const v = snap.data();
        return v && typeof v.raw === 'string' ? v.raw : null;
      };
      // read first: never write over a newer save from another device
      const raw = await readCloud();
      let pulled = false;
      if (raw) {
        const cloudData = JSON.parse(raw);
        const local = this.read();
        if (cloudData && cloudData.cleared) {
          if (local && (cloudData.savedAt || 0) > (local.savedAt || 0)) { this.clear(); pulled = true; }
        } else if (cloudData && cloudData.v === SAVE_VERSION && (!local || (cloudData.savedAt || 0) > (local.savedAt || 0))) {
          memory = raw;
          const s = storage();
          if (s) { try { s.setItem(KEY, raw); } catch (_) { /* ignore */ } }
          pulled = true;
        }
      }
      // one write at a time, only the latest state, only when it changed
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
      this.cloud = { write: async r => { queued = r; await flush(); } };
      if (pulled) return 'pulled';
      return true;
    } catch (_) {
      this.cloud = null;
      return false;
    }
  },
};
