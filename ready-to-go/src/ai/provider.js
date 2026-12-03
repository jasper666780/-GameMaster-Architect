// The single integration point for the Phase 2 assistant. Phase 2 replaces the
// provider (e.g. one built on the artifact `sample` capability with page tools such
// as getTripContext / proposeReplacement / checkSchedule, plus connector-backed tools
// for live weather, crowds, parking, opening hours and transport).
import { NullProvider } from './providers/null.js';

let provider = NullProvider;
export function getAssistant() { return provider; }
export function setAssistantProvider(p) { provider = p || NullProvider; }
