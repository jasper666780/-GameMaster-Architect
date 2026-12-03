// Client-generated ids: minted when a form opens, so a repeated submit rewrites the
// same record instead of creating a duplicate. Path-safe for the db grammar.
export function newId(prefix = '') {
  const rnd = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 14)
    : Math.random().toString(36).slice(2, 16);
  return prefix + Date.now().toString(36) + rnd;
}
