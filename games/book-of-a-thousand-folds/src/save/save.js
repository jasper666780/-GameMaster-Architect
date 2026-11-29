// Versioned save data with migration. Storage is injectable (localStorage in the browser, a Map in tests).
export const SAVE_KEY = 'botf.save';
export const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS = {
  musicVolume: 0.6, sfxVolume: 0.8, textSize: 1, subtitles: true, reducedMotion: false, skipChallengeTurns: false,
  invertX: false, invertY: false, sensitivity: 1, highContrast: false, touchControls: 'auto', bindings: null,
};
export function newSave() {
  const now = Date.now();
  return {
    version: SAVE_VERSION, createdAt: now, updatedAt: now, unlocked: [1], visited: [], current: 1, completedQuests: [], quests: {},
    collected: {}, folds: ['human'], lore: [], settings: { ...DEFAULT_SETTINGS }, playTime: 0, position: null, seenCinematics: [],
  };
}
// v1 (an early prototype format) -> v2.
export function migrate(data) {
  if (!data || typeof data !== 'object') return newSave();
  let d = { ...data };
  if (!d.version && d.v === 1) {
    d = { ...newSave(), unlocked: [...new Set([1, ...(d.pages || [])])], folds: [...new Set(['human', ...(d.foldsUnlocked || [])])], current: d.cur || 1, migratedFrom: 1 };
  }
  if (d.version !== SAVE_VERSION) d = { ...newSave(), ...d, version: SAVE_VERSION };
  d.settings = { ...DEFAULT_SETTINGS, ...(d.settings || {}) };
  d.unlocked = [...new Set([1, ...(d.unlocked || [])])].filter((n) => Number.isInteger(n) && n >= 1 && n <= 500).sort((a, b) => a - b);
  if (!d.folds.includes('human')) d.folds.unshift('human');
  if (!d.unlocked.includes(d.current)) d.current = 1;
  return d;
}
export class SaveStore {
  constructor(storage) { this.storage = storage; }
  load() {
    try { const raw = this.storage.getItem(SAVE_KEY); return raw ? migrate(JSON.parse(raw)) : null; }
    catch { return null; } // corrupt or blocked storage: start fresh rather than crash
  }
  save(data) {
    try { data.updatedAt = Date.now(); this.storage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch { return false; }
  }
  clear() { try { this.storage.removeItem(SAVE_KEY); } catch { /* ignore */ } }
  export(data) { return btoa(unescape(encodeURIComponent(JSON.stringify(data)))); }
  import(code) { return migrate(JSON.parse(decodeURIComponent(escape(atob(code.trim()))))); }
}
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _map: m };
}
