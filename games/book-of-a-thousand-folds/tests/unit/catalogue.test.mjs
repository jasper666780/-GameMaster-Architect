import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, folds } from './helpers.mjs';
import { validateCatalogue, REQUIRED_FIELDS } from '../../src/world/catalogue.js';
import { isPaperType } from '../../src/render/paper-types.js';

const pages = loadAll();
test('catalogue has exactly 500 pages numbered 1..500 in 10 chapters', () => {
  assert.equal(pages.length, 500);
  pages.forEach((p, i) => assert.equal(p.page, i + 1));
  assert.deepEqual([...new Set(pages.map((p) => p.chapter))], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
test('every page passes the validator (fields, paper-only materials, reachability, distinct look, variety)', () => {
  const r = validateCatalogue(pages, { folds });
  assert.equal(r.errors.length, 0, r.errors.slice(0, 5).join('\n'));
});
test('every page has every required design field filled', () => {
  for (const p of pages) for (const f of REQUIRED_FIELDS) assert.ok(p[f] !== undefined && p[f] !== '' && !(Array.isArray(p[f]) && !p[f].length), `page ${p.page} ${f}`);
});
test('only paper materials are used anywhere in the catalogue', () => {
  for (const p of pages) for (const t of p.paper.types) assert.ok(isPaperType(t), `page ${p.page}: ${t}`);
});
test('names and briefs match the source catalogue exactly', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../data/catalogue-source.txt', import.meta.url), 'utf8').split('\n').filter((l) => /^\d+\|/.test(l));
  assert.equal(src.length, 500);
  for (const line of src) { const [n, name, brief] = line.split('|'); assert.equal(pages[+n - 1].name, name); assert.equal(pages[+n - 1].brief, brief); }
});
test('secret pages are skipped by the main route and opened by a secret', () => {
  const secret = pages.filter((p) => p.secretPage);
  assert.ok(secret.length >= 10);
  for (const s of secret) {
    assert.ok(!pages.some((p) => p.exit.opens.includes(s.page)), `page ${s.page} should not be on the main route`);
    assert.ok(pages[s.secretFrom - 1].secretOpens.includes(s.page));
  }
});
test('pages 1-5 are hand-authored with build data; the rest are labelled as drafts', () => {
  for (let i = 0; i < 5; i++) { assert.equal(pages[i].designDepth, 'hand-authored'); assert.ok(pages[i].build); }
  assert.ok(pages.slice(5).every((p) => p.designDepth === 'seed-expanded draft'));
});
test('each chapter mixes tones, sizes and layouts', () => {
  for (let c = 1; c <= 10; c++) {
    const ch = pages.filter((p) => p.chapter === c);
    assert.ok(new Set(ch.map((p) => p.layout)).size >= 5); assert.ok(new Set(ch.map((p) => p.tone)).size >= 3); assert.ok(new Set(ch.map((p) => p.size)).size >= 3);
  }
});
