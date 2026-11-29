import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url);
export const loadAll = () => Array.from({ length: 10 }, (_, i) => JSON.parse(readFileSync(new URL(`data/pages/ch${String(i + 1).padStart(2, '0')}.json`, root))).pages).flat();
export const folds = JSON.parse(readFileSync(new URL('data/folds.json', root))).folds;
export const dialogue = JSON.parse(readFileSync(new URL('data/dialogue.json', root)));
// Minimal input stub for the controller.
export function fakeInput() {
  const s = { move: [0, 0], down: new Set(), taps: new Set() };
  return { get move() { return s.move; }, set move(v) { s.move = v; }, isDown: (a) => s.down.has(a), pressed: (a) => s.taps.has(a), hold: (a, on) => (on ? s.down.add(a) : s.down.delete(a)), tap: (a) => s.taps.add(a), clear: () => s.taps.clear() };
}
export function run(player, world, input, seconds, fps = 60) { for (let i = 0; i < seconds * fps; i++) { player.update(1 / fps, input, world, Math.PI / 2); input.clear(); } }
