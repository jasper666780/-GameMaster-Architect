// Phase 1 provider: the assistant is not connected. Every call reports unavailability
// honestly instead of producing an answer.
export const NullProvider = {
  id: 'none',
  available: false,
  async ask() { return { ok: false, code: 'assistant_unavailable' }; },
};
