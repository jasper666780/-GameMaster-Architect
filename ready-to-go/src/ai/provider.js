// The single integration point for the assistant. The app installs the Claude provider at
// start-up (Claude through the artifact's `sample` capability, and live research through the
// viewer's Parallel Search connector). Until its check passes, every part of the interface
// treats the assistant as unavailable — the NullProvider is the default.
import { NullProvider } from './providers/null.js';

let provider = NullProvider;
export function getAssistant() { return provider; }
export function setAssistantProvider(p) { provider = p || NullProvider; }
