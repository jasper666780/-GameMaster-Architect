// Decide where data lives, once per page load:
//   1. claude.ai account storage (db + user capabilities)  — private to this viewer
//   2. this browser's storage                               — if 1 is unavailable
//   3. memory only                                          — if browser storage throws
import { CapabilityDocStore } from './capability.js';
import { LocalDocStore, localStorageWorks } from './local.js';
import { MemoryDocStore } from './memory.js';

const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);

export async function selectBackend({ timeoutMs = 10000, preferLocal = false } = {}) {
  if (!preferLocal && typeof window !== 'undefined' && window.claude && typeof window.claude.use === 'function') {
    try {
      const pair = await withTimeout(Promise.all([window.claude.use('db'), window.claude.use('user')]), timeoutMs);
      const [db, user] = pair || [];
      if (db && user) {
        const uid = await withTimeout(Promise.resolve(user.id()), timeoutMs);
        if (uid) return new CapabilityDocStore(db, uid);
      }
    } catch { /* fall through to browser storage */ }
  }
  if (localStorageWorks()) return new LocalDocStore();
  return new MemoryDocStore();
}
export { LocalDocStore, MemoryDocStore, localStorageWorks };
