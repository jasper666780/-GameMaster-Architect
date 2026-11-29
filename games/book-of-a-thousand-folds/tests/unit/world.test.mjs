import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { buildWorld, HX, HZ } from '../../src/world/builder.js';

const pages = loadAll();
test('every one of the 500 pages builds a world with a spawn, an exit and bounds (blockout)', () => {
  for (const p of pages) {
    const w = buildWorld(p);
    assert.ok(Number.isFinite(w.spawn[1]), `page ${p.page} spawn`);
    assert.ok(w.entities.some((e) => e.type === 'exit'), `page ${p.page} exit`);
    assert.ok(w.entities.some((e) => e.type === 'npc'), `page ${p.page} npc`);
    assert.ok(w.meshes.ground.count + w.meshes.props.count > 300, `page ${p.page} geometry`);
    assert.ok(w.bounds.maxX <= HX && w.bounds.maxZ <= HZ);
  }
});
test('world building is deterministic', () => {
  const a = buildWorld(pages[41]), b = buildWorld(pages[41]);
  assert.equal(a.meshes.props.count, b.meshes.props.count);
  assert.deepEqual(a.spawn, b.spawn);
});
test('different pages of the same layout produce different worlds', () => {
  const forests = pages.filter((p) => p.layout === 'forest' && !p.build).slice(0, 4).map((p) => buildWorld(p));
  const sigs = new Set(forests.map((w) => `${w.meshes.props.count}|${w.spawn.map((v) => v.toFixed(2))}`));
  assert.equal(sigs.size, forests.length);
});
test('page 3 river is deep water between the banks; page 1 has none', () => {
  const w3 = buildWorld(pages[2]), w1 = buildWorld(pages[0]);
  assert.ok(w3.waterAt(8, 0)); assert.ok(!w3.waterAt(-60, 0)); assert.ok(w3.heightAt(8, 0) < w3.waterLevel);
  assert.equal(w1.waterAt(0, 0), null);
});
test('page build time stays small (all 500 under 120 ms each)', () => {
  for (const p of pages) { const t = performance.now(); buildWorld(p); assert.ok(performance.now() - t < 120, `page ${p.page}`); }
});
