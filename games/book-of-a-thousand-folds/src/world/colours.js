// Paper colour names used by the catalogue mapped to RGB. Unknown names get a stable pastel from their hash.
import { hashString } from '../core/rng.js';
const HEX = {
  'meadow green': '#8fc46a', cream: '#f3ead2', 'buttercup yellow': '#f2cf4a', 'sky blue': '#9cc8ea', 'blush pink': '#f0b4b8',
  emerald: '#3f9a62', moss: '#6f8f45', 'bark brown': '#8a6440', amber: '#e0a040', 'fern green': '#5f9a4a',
  'ocean blue': '#3f7fc0', teal: '#3aa0a0', coral: '#f0806a', sand: '#e8d4a0', 'pearl white': '#f4f0ea', pearl: '#efe8e0',
  'snow white': '#f6f8fa', 'ice blue': '#bfe0f0', 'silver grey': '#c0c4cc', 'aurora green': '#6ee0a8', 'berry red': '#c83a4a',
  gold: '#e8b830', terracotta: '#c8704a', sandstone: '#dcb27a', 'lapis blue': '#3a58a8', saffron: '#f0a030',
  'brick red': '#b8503a', slate: '#6a7484', 'brass-yellow card': '#d8b048', 'lamp gold': '#f0c860', 'ink navy': '#2a3458',
  violet: '#8a5ac8', 'impossible teal': '#30c8c0', magenta: '#d04aa0', 'mirror grey': '#b8bcc8', midnight: '#2a2a5a',
  'starlight white': '#f8f6ff', indigo: '#3a3a8a', 'nebula pink': '#e88ac8', 'sun orange': '#f08a30', 'moon silver': '#d8dce8',
  'ancient ivory': '#efe4c8', 'ink black': '#2a2a30', vermilion: '#e0442a', jade: '#4aa080', 'faded gold': '#cfae62',
  'blank white': '#fbfbf8', 'every-chapter mosaic': '#c8a0d8', 'deep crimson': '#9a1a2a', 'gold leaf': '#e8c04a', 'ink blue': '#2a4a8a',
  'cornflower blue': '#6a8ae0', scarlet: '#e0302a', silver: '#cdd2dc', 'rainbow stripes': '#e8a0c0', 'lantern amber': '#f0b050',
  'midnight ink': '#252a48', 'sunflower yellow': '#f4c830', 'river blue': '#5a98d8', 'reed green': '#7aa858', 'kraft tan': '#c8a070',
  'lantern red': '#d84a3a', 'roof blue': '#4a6ab0', honey: '#e8b860', 'rose pink': '#e87aa0', 'butterfly orange': '#f09040',
  'leaf green': '#68b050', lilac: '#c0a0e0',
};
export function colourOf(name) {
  if (HEX[name]) return hex(HEX[name]);
  const h = hashString(name || 'paper'); const hue = (h % 360) / 360;
  return hsl(hue, 0.45, 0.72);
}
export function hex(s) { const n = parseInt(s.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
export function hsl(h, s, l) {
  const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
export const KNOWN_COLOURS = Object.keys(HEX);
