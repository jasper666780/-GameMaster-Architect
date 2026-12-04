// Evidence ledger: the app's own record of every source the assistant saw. Only entries
// recorded here can make a fact "verified", and the source name, link and retrieval time
// shown to the user always come from here — never from model text.
//
// Entries: { id: 'ev-N', kind: web|dataset|calculation|trip|user, name, url, retrievedAt, text }
// `text` is what the model was shown (capped); a verified fact's quote must be found in it.

const MAX_TEXT = 6000;          // per entry, while a turn runs
export const STORED_TEXT = 2000; // per entry, when saved with the conversation

/** Normalise text for quote matching: case, spacing, dashes, quotes, NBSP and accents folded. */
export function foldText(s) {
  return String(s || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[‐-―−]/g, '-')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[  -​  　]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function safeUrl(u) {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null;
  } catch { return null; }
}
export function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }

export function createLedger(saved = [], { now = () => new Date() } = {}) {
  const entries = new Map();
  let n = 0;
  for (const e of saved || []) {
    if (!e || typeof e.id !== 'string') continue;
    entries.set(e.id, { ...e });
    const k = Number(/^ev-(\d+)$/.exec(e.id)?.[1]);
    if (k > n) n = k;
  }
  return {
    record({ kind, name, url = null, text = '', meta = null }) {
      const id = `ev-${++n}`;
      const entry = { id, kind, name: String(name || '').slice(0, 200), url: url ? safeUrl(url) : null, retrievedAt: now().toISOString(), text: String(text || '').slice(0, MAX_TEXT) };
      if (meta) entry.meta = meta;
      entries.set(id, entry);
      return entry;
    },
    get(id) { return entries.get(id) || null; },
    has(id) { return entries.has(id); },
    /** True when the quote (≥ 4 characters after folding) appears in the entry's text. */
    contains(id, quote) {
      const e = entries.get(id);
      const q = foldText(quote);
      if (!e || q.length < 4) return false;
      return foldText(e.text).includes(q);
    },
    all() { return [...entries.values()]; },
    /** Public view of an entry for display (no full text). */
    source(id) {
      const e = entries.get(id);
      return e ? { id: e.id, kind: e.kind, name: e.name, url: e.url, retrievedAt: e.retrievedAt } : null;
    },
    /** Entries to keep with the conversation: only those cited, text capped. */
    persist(ids) {
      return [...new Set(ids)].map(id => entries.get(id)).filter(Boolean).map(e => ({ ...e, text: e.text.slice(0, STORED_TEXT) }));
    },
  };
}
