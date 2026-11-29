import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, folds, fakeInput, run } from './helpers.mjs';
import { buildWorld } from '../../src/world/builder.js';
import { Player } from '../../src/player/controller.js';
import { Morph } from '../../src/player/morph.js';
import { FORM_BUILDERS, SHEET_PANELS } from '../../src/player/forms.js';

const pages = loadAll();
const W = (n) => buildWorld(pages[n - 1]);
const fresh = (n, at) => { const w = W(n); const p = new Player(folds); p.place(at ? [at[0], w.surfaceAt(at[0], at[1]), at[1]] : w.spawn); return { w, p, i: fakeInput() }; };

test('every implemented form uses exactly the same number of sheet panels', () => {
  for (const [id, f] of Object.entries(FORM_BUILDERS)) assert.equal(f({ t: 1 }).length, SHEET_PANELS, id);
  for (const f of folds.filter((x) => x.status === 'implemented')) assert.ok(FORM_BUILDERS[f.form], f.id);
});
test('transformation unfolds to a flat sheet at the midpoint, then refolds (no model swap)', () => {
  const m = new Morph('human', 'crane');
  const start = m.sample({ t: 0 }); m.t = 0.5; const mid = m.sample({ t: 0 }); m.t = 1; const end = m.sample({ t: 0 });
  assert.equal(start.length, SHEET_PANELS); assert.equal(mid.length, SHEET_PANELS); assert.equal(end.length, SHEET_PANELS);
  const zs = mid.flatMap((p) => p.q.map((v) => v[2])); assert.ok(Math.max(...zs) - Math.min(...zs) < 0.12, 'mid-point is flat');
  const crane = FORM_BUILDERS.crane({ t: 0 }); assert.deepEqual(end[10].q.map((v) => v.map((x) => +x.toFixed(4))), crane[10].q.map((v) => v.map((x) => +x.toFixed(4))));
  assert.equal(m.flatness(), 0);
});
test('player walks, runs faster, and turns toward movement', () => {
  const { w, p, i } = fresh(1);
  const x0 = p.pos[0]; i.move = [0, 1]; run(p, w, i, 1);
  const walk = p.pos[0] - x0; assert.ok(walk > 4 && walk < 7, `walk ${walk}`);
  i.hold('run', true); const x1 = p.pos[0]; run(p, w, i, 1); assert.ok(p.pos[0] - x1 > walk * 1.4, 'run is faster');
  assert.ok(Math.abs(p.yaw - Math.PI / 2) < 0.2);
});
test('jump leaves the ground and lands again', () => {
  const { w, p, i } = fresh(1); i.tap('jump'); run(p, w, i, 0.1); assert.equal(p.onGround, false); assert.ok(p.pos[1] > w.spawn[1] + 0.5);
  run(p, w, i, 1.2); assert.equal(p.onGround, true);
});
test('human climbs the page 1 exit terrace (2.2 high) by jumping against it', () => {
  const { w, p, i } = fresh(1, [48, 0]); i.move = [0, 1];
  for (let k = 0; k < 120; k++) { if (k % 30 === 0) i.tap('jump'); p.update(1 / 60, i, w, Math.PI / 2); i.clear(); }
  assert.ok(p.pos[1] > 2, `on terrace: y=${p.pos[1]}`);
});
test('crane glides much further than the human falls', () => {
  const { w, p, i } = fresh(2, [34, 38]); // top of the tallest stump (8 high), in line with the exit ledge
  p.pos[1] = w.surfaceAt(34, 38, 20); assert.ok(p.pos[1] > 7);
  const humanP = new Player(folds); humanP.place([...p.pos]); humanP.vel = [10, 0, 0]; const hi = fakeInput(); hi.move = [0, 1]; hi.hold('run', true); hi.tap('jump');
  for (let k = 0; k < 180 && !(k > 10 && humanP.onGround); k++) { humanP.update(1 / 60, hi, w, Math.PI / 2); hi.clear(); }
  p.form = 'crane'; p.vel = [7, 0, 0]; i.move = [0, 1]; i.tap('jump'); i.hold('jump', true); // running start, as a player would
  for (let k = 0; k < 240 && !(k > 10 && p.onGround); k++) { p.update(1 / 60, i, w, Math.PI / 2); i.clear(); }
  assert.ok(p.pos[0] - 34 > (humanP.pos[0] - 34) * 1.5, `crane ${p.pos[0] - 34} vs human ${humanP.pos[0] - 34}`);
  assert.ok(p.pos[1] >= 4.9, 'crane reaches the exit ledge (5 high)');
});
test('paper sinks in deep water (respawn) but the boat floats', () => {
  const { w, p, i } = fresh(3, [-14, 0]);
  i.move = [0, 1]; run(p, w, i, 3);
  assert.ok(p.pos[0] < 0, 'human was sent back to the bank');
  // The boat is slow on land, so it starts at the water's edge.
  const b = fresh(3, [-5, 0]); b.p.form = 'boat'; b.i.move = [0, 1]; run(b.p, b.w, b.i, 3);
  assert.ok(b.p.pos[0] > 10, `boat crossed: x=${b.p.pos[0]}`); assert.ok(b.p.floating || b.p.pos[0] > 18);
});
test('frog jumps onto the page 4 rampart (4.2) where the human cannot', () => {
  const tryIt = (form) => { const { w, p, i } = fresh(4, [51, 0]); p.form = form; i.move = [0, 1]; for (let k = 0; k < 180; k++) { if (k % 40 === 0) i.tap('jump'); p.update(1 / 60, i, w, Math.PI / 2); i.clear(); } return p.pos[1]; };
  assert.ok(tryIt('frog') > 4, 'frog on the rampart'); assert.ok(tryIt('human') < 4, 'human cannot');
});
test('the page edge is a boundary and falling off a void page respawns', () => {
  const { w, p, i } = fresh(1); i.move = [0, -1]; run(p, w, i, 6); assert.ok(p.pos[0] >= w.bounds.minX);
  const v = pages.find((x) => x.layout === 'sky'); const w2 = buildWorld(v); const p2 = new Player(folds); p2.place(w2.spawn); p2.pos = [0, 5, 0];
  run(p2, w2, fakeInput(), 3); assert.ok(p2.events.some((e) => e.type === 'respawn'));
});
