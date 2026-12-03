// Storage errors are normalised to a small set of codes the UI explains in plain words.
export class StorageError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}
/** Map a capability DbError / DOMException / anything to a StorageError. */
export function toStorageError(e) {
  if (e instanceof StorageError) return e;
  const code = e?.code;
  if (code === 'quota_exceeded' || e?.name === 'QuotaExceededError') return new StorageError('quota_exceeded');
  if (code === 'resource_exhausted') return new StorageError('busy');
  if (code === 'invalid_argument') return new StorageError('not_allowed');
  if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled' || code === 'capability_removed') return new StorageError('revoked');
  return new StorageError('unavailable');
}
