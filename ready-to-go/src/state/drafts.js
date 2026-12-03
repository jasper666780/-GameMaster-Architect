// Unsent form drafts kept in this browser only (a convenience: never relied upon).
const KEY = k => `rtg:draft:${k}`;
export function loadDraft(k) { try { const v = localStorage.getItem(KEY(k)); return v ? JSON.parse(v) : null; } catch { return null; } }
export function saveDraft(k, v) { try { localStorage.setItem(KEY(k), JSON.stringify(v)); } catch { /* storage blocked: drafts are optional */ } }
export function clearDraft(k) { try { localStorage.removeItem(KEY(k)); } catch { /* ignore */ } }
let prefill = null;
/** One-shot hand-off from Explore → Create Trip. */
export function setTripPrefill(p) { prefill = p; }
export function takeTripPrefill() { const p = prefill; prefill = null; return p; }
