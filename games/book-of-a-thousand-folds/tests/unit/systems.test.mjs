import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, folds, dialogue } from './helpers.mjs';
import { buildWorld } from '../../src/world/builder.js';
import { SaveStore, memoryStorage, newSave, migrate, SAVE_KEY } from '../../src/save/save.js';
import { Progress } from '../../src/game/progress.js';
import { QuestRunner, questsFor } from '../../src/game/quests.js';
import { Dialogue } from '../../src/game/dialogue.js';
import { PageTurn, SPINE_X, HURDLES } from '../../src/game/pageturn.js';
import { buildBook, bookLayout } from '../../src/book/book.js';

const pages = loadAll();
test('save round-trips through storage and survives corruption', () => {
  const st = memoryStorage(), s = new SaveStore(st), d = newSave(); d.unlocked.push(2, 3); d.folds.push('crane');
  assert.ok(s.save(d)); const back = s.load(); assert.deepEqual(back.unlocked, [1, 2, 3]); assert.ok(back.folds.includes('crane'));
  st.setItem(SAVE_KEY, '{not json'); assert.equal(s.load(), null);
  assert.deepEqual(s.import(s.export(d)).unlocked, [1, 2, 3]);
});
test('old v1 saves migrate; bad page numbers are dropped; page 1 is always unlocked', () => {
  const m = migrate({ v: 1, pages: [2, 5, 999], foldsUnlocked: ['crane'], cur: 5 });
  assert.equal(m.version, 2); assert.deepEqual(m.unlocked, [1, 2, 5]); assert.ok(m.folds.includes('human') && m.folds.includes('crane')); assert.equal(m.current, 5);
  assert.equal(migrate({ version: 2, unlocked: [], current: 9, folds: [] }).current, 1);
});
test('unlocked pages stay unlocked and can be revisited', () => {
  const p = new Progress(newSave(), folds); assert.ok(p.unlock(2)); assert.ok(!p.unlock(2)); assert.ok(p.visit(2)); assert.ok(p.visit(1)); assert.ok(!p.visit(3));
  assert.ok(p.isUnlocked(2));
});
test('page 1 quest flow: start, collect 5 notes, ready, turn in, exit requirement met', () => {
  const save = newSave(), p = new Progress(save, folds), w = buildWorld(pages[0]), q = new QuestRunner(p, questsFor(pages[0], w));
  const quest = q.quests[0]; assert.equal(q.state(quest), 'available');
  assert.ok(!p.meets(pages[0].exit.requires));
  q.start(quest); for (let k = 0; k < 5; k++) { p.collect(1, `note${k}`); q.onCollect('note', 1); }
  assert.equal(q.state(quest), 'ready'); q.turnIn(quest); assert.equal(q.state(quest), 'done'); assert.ok(p.meets(pages[0].exit.requires));
});
test('page 2 quest rewards the Crane; page 4 delivery quest counts each recipient once', () => {
  const save = newSave(), p = new Progress(save, folds);
  const q2 = new QuestRunner(p, questsFor(pages[1], buildWorld(pages[1]))); const c = q2.quests[0]; q2.start(c);
  for (const t of ['elder1', 'elder2', 'elder3', 'elder1']) q2.onReach(t); assert.equal(q2.state(c), 'ready'); q2.turnIn(c); assert.ok(p.hasFold('crane'));
  const q4 = new QuestRunner(p, questsFor(pages[3], buildWorld(pages[3]))); const l = q4.quests[0]; q4.start(l);
  q4.onTalk('mira'); q4.onTalk('mira'); assert.equal(p.questState(l.id).talked.length, 1); q4.onTalk('tobin'); q4.onTalk('wren'); assert.equal(q4.state(l), 'ready');
});
test('dialogue: choices start quests, recipients get delivery lines, ready state turns in', () => {
  const save = newSave(), p = new Progress(save, folds), w = buildWorld(pages[3]), q = new QuestRunner(p, questsFor(pages[3], w)), d = new Dialogue(dialogue, q, p);
  const hob = w.entities.find((e) => e.id === 'hob'), mira = w.entities.find((e) => e.id === 'mira');
  d.open(hob); let r; let eff = [];
  for (let k = 0; k < 10; k++) { const node = d.node(); r = d.next(node?.choices ? 0 : null); eff = eff.concat(r.effects); if (r.done) break; }
  assert.ok(eff.some((e) => e.type === 'start')); for (const e of eff) if (e.type === 'start') q.start(e.quest);
  assert.match(d.open(mira).text, /letter/i);
  let eff2 = []; for (let k = 0; k < 5; k++) { r = d.next(); eff2 = eff2.concat(r.effects); if (r.done) break; }
  assert.ok(eff2.some((e) => e.type === 'talked' && e.npc === 'mira'));
});
test('generic pages get a working collect quest from their first NPC', () => {
  const e = pages[120], w = buildWorld(e), qs = questsFor(e, w);
  assert.equal(qs.length, 1); assert.equal(qs[0].objectives[0].type, 'collect'); assert.ok(qs[0].giver);
});
test('calm page turn runs every phase in order and ends on the target page', () => {
  const t = new PageTurn({ from: 1, to: 2, style: 'calm' }); const phases = [];
  for (let k = 0; k < 60 * 15 && !t.done; k++) { t.update(1 / 60, null); for (const e of t.events.splice(0)) if (e.type === 'phase') phases.push(e.phase); }
  assert.deepEqual(phases, ['curl', 'flip', 'unfold']); assert.ok(t.done);
});
test('challenge page turn: standing still fails; running and jumping hurdles succeeds', () => {
  const idle = new PageTurn({ from: 2, to: 3, style: 'challenge' }); let failed = false;
  for (let k = 0; k < 60 * 14; k++) { idle.update(1 / 60, { move: [0, 0], pressed: () => false }); if (idle.events.some((e) => e.type === 'turn-fail')) { failed = true; break; } }
  assert.ok(failed);
  const t = new PageTurn({ from: 2, to: 3, style: 'challenge' }); let ok = false, stumbles = 0;
  for (let k = 0; k < 60 * 20 && !ok; k++) {
    const near = HURDLES.some((h) => t.px - h > 0 && t.px - h < 3.2);
    t.update(1 / 60, { move: [0, 1], pressed: (a) => a === 'jump' && near });
    for (const e of t.events.splice(0)) { if (e.type === 'turn-success') ok = true; if (e.type === 'stumble') stumbles++; if (e.type === 'turn-fail') assert.fail('should not fail'); }
  }
  assert.ok(ok); assert.ok(t.px <= SPINE_X + 8); assert.equal(stumbles, 0);
});
test('the book has 500 individually built page edges and shows progress', () => {
  const a = buildBook({ current: 1, unlocked: new Set([1]) }), b = buildBook({ current: 1, unlocked: new Set([1, 2, 3]) });
  assert.equal(bookLayout(1).right + bookLayout(1).left, 500); assert.equal(bookLayout(250).left, 249);
  assert.ok(a.mesh.count > 500 * 6 * 3, 'every page has its own edge geometry');
  assert.notDeepEqual(a.mesh.data.slice(0, 20000), b.mesh.data.slice(0, 20000)); // gilded edges for unlocked pages
});
