// The single integration point for the assistant. The app installs the gateway provider
// at start-up (it reaches OpenAI through the "Ready to Go AI" connector and live research
// through the Parallel Search connector). Until a connection check passes, every part of
// the interface treats the assistant as unavailable — the NullProvider is the default.
import { NullProvider } from './providers/null.js';

let provider = NullProvider;
export function getAssistant() { return provider; }
export function setAssistantProvider(p) { provider = p || NullProvider; }
