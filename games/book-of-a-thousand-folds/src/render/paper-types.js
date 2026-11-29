// The only materials that exist in this game. Every surface is one of these papers.
// Values feed the paper shader: grain (fibre strength), gloss (very low, paper only),
// translucency (tissue/vellum glow), edge (cut-edge darkening), pattern id (printed ink).
export const PAPER_TYPES = {
  washi:      { grain: 0.55, gloss: 0.02, trans: 0.15, edge: 0.35, pattern: 0, label: 'washi' },
  kraft:      { grain: 0.75, gloss: 0.01, trans: 0.0,  edge: 0.45, pattern: 0, label: 'kraft paper' },
  tissue:     { grain: 0.30, gloss: 0.02, trans: 0.55, edge: 0.15, pattern: 0, label: 'tissue paper' },
  cardstock:  { grain: 0.35, gloss: 0.04, trans: 0.0,  edge: 0.60, pattern: 0, label: 'cardstock' },
  crepe:      { grain: 0.90, gloss: 0.01, trans: 0.1,  edge: 0.30, pattern: 1, label: 'crepe paper' },
  newsprint:  { grain: 0.50, gloss: 0.0,  trans: 0.05, edge: 0.40, pattern: 2, label: 'newsprint' },
  vellum:     { grain: 0.15, gloss: 0.08, trans: 0.45, edge: 0.10, pattern: 0, label: 'vellum' },
  rice:       { grain: 0.65, gloss: 0.01, trans: 0.35, edge: 0.20, pattern: 0, label: 'rice paper' },
  corrugated: { grain: 0.60, gloss: 0.0,  trans: 0.0,  edge: 0.70, pattern: 3, label: 'corrugated card' },
  sugar:      { grain: 0.80, gloss: 0.0,  trans: 0.0,  edge: 0.35, pattern: 0, label: 'sugar paper' },
  parchment:  { grain: 0.45, gloss: 0.03, trans: 0.2,  edge: 0.50, pattern: 0, label: 'parchment' },
  papyrus:    { grain: 0.95, gloss: 0.0,  trans: 0.05, edge: 0.55, pattern: 4, label: 'papyrus' },
  tracing:    { grain: 0.10, gloss: 0.06, trans: 0.6,  edge: 0.05, pattern: 0, label: 'tracing paper' },
  marbled:    { grain: 0.40, gloss: 0.04, trans: 0.0,  edge: 0.40, pattern: 5, label: 'marbled paper' },
  chiyogami:  { grain: 0.35, gloss: 0.03, trans: 0.0,  edge: 0.40, pattern: 6, label: 'chiyogami (printed paper)' },
  lined:      { grain: 0.30, gloss: 0.01, trans: 0.0,  edge: 0.35, pattern: 7, label: 'lined notebook paper' },
  foil:       { grain: 0.20, gloss: 0.25, trans: 0.0,  edge: 0.50, pattern: 0, label: 'foil-backed origami paper' },
  blotting:   { grain: 0.85, gloss: 0.0,  trans: 0.0,  edge: 0.25, pattern: 0, label: 'blotting paper' },
};

export const PAPER_TYPE_IDS = Object.keys(PAPER_TYPES);
export const isPaperType = (id) => Object.prototype.hasOwnProperty.call(PAPER_TYPES, id);
