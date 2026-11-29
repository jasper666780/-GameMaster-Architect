// End-to-end browser tests (Playwright + headless Chromium, software WebGL).
// Usage: node tests/browser/run.cjs [outDir]   Writes production/evidence.json and screenshots to outDir.
const { chromium, devices } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.join(__dirname, '..', '..'); const OUT = process.argv[2] || path.join(ROOT, 'production', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8131, URL = process.env.BOTF_URL || `http://localhost:${PORT}/`; // BOTF_URL: test another build (e.g. the Artifact bundle)
const results = []; const evidence = { generated: new Date().toISOString(), renderer: 'headless Chromium, SwiftShader (software WebGL2)', playtested: [], blockoutBrowser: [], checks: {} };
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); evidence.checks[name] = { ok, detail }; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

async function open(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, ...opts });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForFunction(() => window.__botf && (window.__botf.game || window.__botf.error), null, { timeout: 60000 });
  return { ctx, page, errors };
}
const G = (page, fn, arg) => page.evaluate(fn, arg);
// In-page helpers installed once per page.
const HELPERS = () => {
  const B = window.__botf, g = B.game;
  window.T = {
    g, step: (s) => B.step(s),
    skipCine: () => { for (let i = 0; i < 12 && g.mode === 'cine'; i++) { g.input.tap('interact'); B.step(0.4); } },
    talkThrough: (npcId, choice = 0) => {
      const n = g.npcs.find((x) => x.id === npcId); g.player.place([n.pos[0] - 1.6, n.pos[1], n.pos[2]]); B.step(0.1);
      g.input.tap('interact'); B.step(0.05);
      for (let i = 0; i < 12 && g.mode === 'dialogue'; i++) { const ch = document.querySelectorAll('#dlg-choices button'); if (ch.length) ch[Math.min(choice, ch.length - 1)].click(); else g.input.tap('interact'); B.step(0.05); }
      T.skipCine();
    },
    collectAll: (item) => { for (const e of g.world.entities.filter((x) => x.item === item)) { g.player.place([e.pos[0], e.pos[1] - (item === 'note' ? 1.1 : 0.6), e.pos[2]]); B.step(0.1); } },
    reach: (id) => { const e = g.world.entities.find((x) => x.id === id); g.player.place([e.pos[0], e.pos[1], e.pos[2]]); B.step(0.1); },
    toExit: () => { const e = g.world.entities.find((x) => x.type === 'exit'); g.player.place([e.pos[0], e.pos[1], e.pos[2]]); B.step(0.1); g.input.tap('interact'); B.step(0.05); return g.mode; },
    finishTurn: (runner = false) => {
      for (let k = 0; k < 60 * 30 && g.turn; k++) {
        if (runner && g.turn.phase === 'curl') { g.input.touchMove = [0, 1]; const near = [40, 18, -6, -30, -52].some((h) => g.turn.px - h > 0 && g.turn.px - h < 3.2); if (near) g.input.tap('jump'); }
        g.frame(1 / 60, false);
      }
      g.input.touchMove = [0, 0]; B.step(0.1); T.skipCine(); return g.debugState();
    },
  };
};

(async () => {
  const server = spawn(process.execPath, [path.join(ROOT, 'tools', 'serve.mjs'), String(PORT)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 700));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    // ---------- B1 boot ----------
    let { ctx, page, errors } = await open(browser);
    await G(page, () => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.__botf && window.__botf.game);
    check('B1 boots with WebGL2 and shows the title cover', await page.isVisible('text=Open the Book'), await G(page, () => window.__botf.error || 'ok'));
    await page.screenshot({ path: `${OUT}/01-title.png` });
    await page.click('text=Open the Book'); await G(page, HELPERS);
    check('B1 intro cinematic plays on page 1', await G(page, () => T.g.mode === 'cine'));
    await page.screenshot({ path: `${OUT}/02-intro.png` });
    await G(page, () => T.skipCine());
    // ---------- B2 movement with real keyboard events ----------
    const x0 = await G(page, () => T.g.player.pos[0]);
    await page.keyboard.down('KeyW'); await G(page, () => T.step(1)); await page.keyboard.up('KeyW');
    const x1 = await G(page, () => T.g.player.pos[0]);
    check('B2 keyboard W walks Pip forward', x1 - x0 > 3, `moved ${(x1 - x0).toFixed(2)}`);
    await page.keyboard.press('Space'); const air = await G(page, () => { T.step(0.12); return !T.g.player.onGround; }); await G(page, () => T.step(1.2));
    check('B2 Space jumps and Pip lands again', air && (await G(page, () => T.g.player.onGround)));
    await page.screenshot({ path: `${OUT}/03-page1.png` });
    // ---------- B3 page 1 quest, secret, exit, calm turn ----------
    const p1 = await G(page, () => {
      T.talkThrough('quill'); const started = T.g.save.quests['p1-main']?.state;
      const locked = (() => { const e = T.g.world.entities.find((x) => x.type === 'exit'); T.g.player.place([...e.pos]); T.step(0.1); return document.getElementById('hud-hint').textContent; })();
      T.collectAll('note'); const ready = T.g.save.quests['p1-main']?.state; T.talkThrough('quill');
      const cr = T.g.world.entities.find((x) => x.item === 'crease'); T.g.player.place([cr.pos[0], cr.pos[1] - 1.2, cr.pos[2]]); T.step(0.1);
      return { started, locked, ready, done: T.g.save.completedQuests.includes('p1-main'), crease: T.g.progress.isCollected(1, 'crease') };
    });
    check('B3 NPC dialogue starts the page 1 quest', p1.started === 'active');
    check('B3 the exit refuses to turn before the quest', /will not turn/.test(p1.locked), p1.locked);
    check('B3 collecting 5 fold-notes completes the objectives; turning in completes the quest', p1.ready === 'ready' && p1.done);
    check('B3 secret golden crease is collectable', p1.crease);
    check('B3 exit starts a page turn', (await G(page, () => T.toExit())) === 'turn');
    await G(page, () => { T.step(1.6); }); await page.screenshot({ path: `${OUT}/04-turn-curl.png` });
    await G(page, () => { T.step(3.5); }); await page.screenshot({ path: `${OUT}/05-turn-flip.png` });
    let st = await G(page, () => T.finishTurn());
    check('B3 calm page turn arrives on page 2 (unlocked)', st.page === 2 && st.mode === 'explore' && st.unlocked >= 2, JSON.stringify({ page: st.page, mode: st.mode }));
    await page.screenshot({ path: `${OUT}/06-page2.png` });
    // ---------- B4 page 2: crane, transformation, glide, challenge turn ----------
    const p2 = await G(page, () => {
      T.talkThrough('ash'); for (const id of ['elder1', 'elder2', 'elder3']) T.reach(id); T.talkThrough('ash');
      return { crane: T.g.save.folds.includes('crane') };
    });
    check('B4 page 2 quest unlocks the Crane fold', p2.crane);
    const morph = await G(page, () => { T.g.player.place(T.g.world.spawn); T.step(0.2); T.g.input.tap('fold'); T.step(0.05); const a = T.g.player.morph ? 'morphing' : 'none'; T.step(0.5); const fl = T.g.player.morph ? T.g.player.morph.flatness() : -1; return { a, fl, form: T.g.player.form }; });
    await page.screenshot({ path: `${OUT}/07-fold-sheet.png` });
    const mEnd = await G(page, () => { T.step(1); return { form: T.g.player.form, morphing: !!T.g.player.morph }; });
    check('B4 Q starts a visible unfold/refold (sheet is near flat at mid-fold)', morph.a === 'morphing' && morph.fl > 0.6, `flatness ${morph.fl.toFixed(2)}`);
    check('B4 transformation finishes as a Crane', mEnd.form === 'crane' && !mEnd.morphing);
    await page.screenshot({ path: `${OUT}/08-crane.png` });
    const glide = await G(page, () => {
      const g = T.g; g.player.place([32, g.world.surfaceAt(32, 38, 20), 38]); g.cam.yaw = Math.PI / 2; T.step(0.1);
      g.input.touchMove = [0, 1]; T.step(0.25); g.input.tap('jump'); g.input.hold('jump', true); T.step(0.4);
      const mid = g.player.gliding; for (let k = 0; k < 40 && !g.player.onGround; k++) T.step(0.1); g.input.hold('jump', false); g.input.touchMove = [0, 0];
      return { mid, pos: g.player.pos };
    });
    check('B4 Crane glides from the stump stair to the exit ledge', glide.mid && glide.pos[0] > 50 && glide.pos[1] > 4.8, `end ${glide.pos.map((v) => v.toFixed(1))}`);
    await G(page, () => T.toExit());
    st = await G(page, () => ({ style: T.g.turn?.style }));
    await G(page, () => T.step(2)); await page.screenshot({ path: `${OUT}/09-challenge-turn.png` });
    const fail = await G(page, () => { for (let k = 0; k < 60 * 12 && T.g.turn.failed === 0; k++) T.g.frame(1 / 60, false); return T.g.turn.failed; });
    check('B4 challenge turn: standing still lets the page curl under Pip (retry)', st.style === 'challenge' && fail >= 1);
    st = await G(page, () => T.finishTurn(true));
    check('B4 challenge turn: running and jumping the hurdles reaches page 3', st.page === 3, `page ${st.page}`);
    // ---------- B5 page 3: soggy, lanterns, boat ----------
    const p3 = await G(page, () => {
      const g = T.g; g.player.form = 'human'; g.player.place([-5, g.world.surfaceAt(-5, 0), 0]); g.cam.yaw = Math.PI / 2; g.input.touchMove = [0, 1]; T.step(2); g.input.touchMove = [0, 0];
      const soggy = g.player.pos[0] < 0;
      T.talkThrough('pella'); T.collectAll('lantern'); T.talkThrough('pella');
      const boat = g.save.folds.includes('boat');
      g.player.place([-4, g.world.surfaceAt(-4, 0), 0]); T.step(0.1); const owned = g.data.folds.filter((f) => g.save.folds.includes(f.id) && f.form).map((f) => f.id);
      const k = owned.indexOf('boat') + 1; window.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${k}` })); g.input.edges.add(`Digit${k}`); T.step(1.3); window.dispatchEvent(new KeyboardEvent('keyup', { code: `Digit${k}` }));
      const form = g.player.form; g.input.touchMove = [0, 1]; T.step(1.5); const floating = g.player.floating; T.step(2.5); g.input.touchMove = [0, 0];
      return { soggy, boat, form, floating, x: g.player.pos[0] };
    });
    check('B5 deep water soaks the human form (sent back to the bank)', p3.soggy);
    check('B5 lantern quest unlocks the Boat fold', p3.boat);
    check('B5 Boat floats across the river', p3.form === 'boat' && p3.floating && p3.x > 15, `x=${p3.x.toFixed(1)}`);
    await page.screenshot({ path: `${OUT}/10-boat.png` });
    await G(page, () => T.toExit()); st = await G(page, () => T.finishTurn());
    check('B5 page 3 exit turns to page 4', st.page === 4);
    // ---------- B6 page 4: letters, frog, settings: ride challenge turns ----------
    const p4 = await G(page, () => {
      const g = T.g; T.talkThrough('hob'); for (const n of ['mira', 'tobin', 'wren']) T.talkThrough(n); T.talkThrough('hob');
      const frog = g.save.folds.includes('frog');
      g.player.place([50, g.world.surfaceAt(50, 0), 0]); g.cam.yaw = Math.PI / 2; g.player.form = 'frog'; g.input.touchMove = [0, 1];
      for (let k = 0; k < 6; k++) { g.input.tap('jump'); T.step(0.5); } g.input.touchMove = [0, 0];
      for (let k = 0; k < 30 && !g.player.onGround; k++) T.step(0.1); // wait until landed
      return { frog, y: g.player.pos[1], x: g.player.pos[0], ground: g.player.onGround, quests: g.save.completedQuests };
    });
    check('B6 delivering 3 letters through dialogue unlocks the Frog', p4.frog, JSON.stringify(p4.quests));
    check('B6 Frog jumps up onto the 4.2-high rampart (landed on it)', p4.ground && p4.y > 4 && p4.x > 53, `landed at x=${p4.x.toFixed(1)} y=${p4.y.toFixed(2)}`);
    await page.screenshot({ path: `${OUT}/11-frog-rampart.png` });
    await G(page, () => { T.g.settings.skipChallengeTurns = true; T.toExit(); });
    st = await G(page, () => ({ style: T.g.turn?.style })); await G(page, () => T.finishTurn());
    check('B6 accessibility: "ride challenge turns" makes the page 4 turn calm', st.style === 'calm');
    // ---------- B7 page 5 and unlocking page 6 (a blockout page) ----------
    const p5 = await G(page, () => { const g = T.g; T.talkThrough('lin'); for (const id of ['bfly1', 'bfly2', 'bfly3']) T.reach(id); T.talkThrough('lin'); return { done: g.save.completedQuests.includes('p5-main') }; });
    check('B7 page 5 butterfly quest completes', p5.done);
    await page.screenshot({ path: `${OUT}/12-page5.png` });
    await G(page, () => { T.g.settings.skipChallengeTurns = false; T.toExit(); }); st = await G(page, () => T.finishTurn());
    check('B7 page 5 exit opens and travels to page 6 (blockout world)', st.page === 6 && st.unlocked >= 6);
    await page.screenshot({ path: `${OUT}/13-page6-blockout.png` });
    if (results.filter((r) => r.name.startsWith('B3') || r.name.startsWith('B4') || r.name.startsWith('B5') || r.name.startsWith('B6') || r.name.startsWith('B7')).every((r) => r.ok)) evidence.playtested.push(1, 2, 3, 4, 5);
    // ---------- B8 saving, reload, continue, map travel back ----------
    await G(page, () => T.g.persist());
    await page.reload(); await page.waitForFunction(() => window.__botf && window.__botf.game);
    check('B8 after reload the title offers Continue', await page.isVisible('text=Continue'));
    await page.click('text=Continue'); await G(page, HELPERS); await G(page, () => T.skipCine());
    st = await G(page, () => T.g.debugState());
    check('B8 progress persisted: page, unlocked pages and folds', st.page === 6 && st.unlocked >= 6 && ['crane', 'boat', 'frog'].every((f) => st.folds.includes(f)), JSON.stringify({ page: st.page, unlocked: st.unlocked, folds: st.folds }));
    await page.keyboard.press('KeyM'); await G(page, () => T.step(0.05));
    const map = await G(page, () => ({ tiles: document.querySelectorAll('.page-tile').length, locked: document.querySelectorAll('.page-tile.locked').length, open: document.querySelectorAll('.page-tile.open').length }));
    await page.screenshot({ path: `${OUT}/14-book-map.png` });
    check('B8 book map shows chapter pages with locked pages sealed', map.tiles === 50 && map.locked > 0 && map.open >= 6, JSON.stringify(map));
    await G(page, () => { document.querySelector('.tab[data-ch="2"]').click(); });
    const ch2 = await G(page, () => document.querySelectorAll('.page-tile').length + ' ' + document.querySelector('.page-tile .num').textContent);
    check('B8 book map chapter tabs reach every chapter', ch2 === '50 51', ch2);
    await G(page, () => { document.querySelector('.tab[data-ch="1"]').click(); });
    await G(page, () => { document.querySelector('.page-tile[data-p="7"]').click(); });
    check('B8 a sealed page cannot be travelled to', await G(page, () => !T.g.turn));
    await G(page, () => { T.g.openOverlay('map'); document.querySelector('.page-tile[data-p="1"]').click(); });
    st = await G(page, () => T.finishTurn());
    check('B8 returning to an unlocked earlier page (6 -> 1) via the map', st.page === 1 && st.completed.includes('p1-main'));
    // ---------- B9 camera behaviour and world boundaries during free roaming ----------
    const cam = await G(page, () => {
      const g = T.g; let bad = 0, minClear = 99, out = 0;
      for (let k = 0; k < 600; k++) {
        g.input.touchMove = [Math.sin(k * 0.013), Math.cos(k * 0.007)]; g.input.lookDelta[0] += Math.sin(k * 0.05) * 6; if (k % 90 === 0) g.input.tap('jump');
        g.frame(1 / 60, false);
        const e = g.cam.eye, clear = e[1] - g.world.surfaceAt(e[0], e[2], 500); minClear = Math.min(minClear, clear); if (clear < 0.3) bad++;
        const p = g.player.pos; if (p[0] < g.world.bounds.minX - 0.01 || p[0] > g.world.bounds.maxX + 0.01 || p[2] < g.world.bounds.minZ - 0.01 || p[2] > g.world.bounds.maxZ + 0.01) out++;
      }
      g.input.touchMove = [0, 0]; return { bad, minClear, out };
    });
    check('B9 camera never dips under the terrain while roaming 10 s', cam.bad === 0, `min clearance ${cam.minClear.toFixed(2)}`);
    check('B9 Pip never leaves the page bounds', cam.out === 0);
    // ---------- B10 settings ----------
    const set = await G(page, () => { const g = T.g; g.openOverlay('settings'); const r = document.querySelector('[data-k="textSize"]'); r.value = 1.4; r.dispatchEvent(new Event('input')); const scale = getComputedStyle(document.documentElement).getPropertyValue('--text-scale'); g.closeOverlays(); g.input.rebind('forward', 'KeyI'); return { scale: scale.trim(), saved: JSON.parse(localStorage.getItem('botf.save')).settings.textSize }; });
    const yb = await G(page, () => T.g.player.pos.slice()); await page.keyboard.down('KeyI'); await G(page, () => T.step(0.6)); await page.keyboard.up('KeyI'); const ya = await G(page, () => T.g.player.pos.slice());
    check('B10 settings apply and persist (text size)', set.scale === '1.4' && set.saved === 1.4, JSON.stringify(set));
    check('B10 key rebinding works (I moves forward)', Math.hypot(ya[0] - yb[0], ya[2] - yb[2]) > 1);
    // ---------- B11 performance (software renderer: not representative of a GPU) ----------
    const perf = await G(page, () => { const g = T.g; const ms = []; for (let k = 0; k < 60; k++) { const t = performance.now(); g.frame(1 / 60, false); ms.push(performance.now() - t); }  ms.sort((a, b) => a - b); return { simMedian: ms[30], simP95: ms[57], rafFps: g.fps, tris: Math.round(g.r.stats.tris), draws: g.r.stats.draws, build: g.buildMs }; });
    evidence.performance = perf;
    check('B11 game logic per frame stays well under a 60 fps budget (CPU)', perf.simP95 < 8, `sim median ${perf.simMedian.toFixed(2)} ms, p95 ${perf.simP95.toFixed(2)} ms; measured rAF rate with software WebGL ${perf.rafFps} fps; ${perf.tris} tris, ${perf.draws} draws; page build ${perf.build} ms`);
    check('B12 no page errors during the whole playthrough', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
    // ---------- B13 iPad and phone emulation with touch ----------
    for (const [name, dev] of [['iPad Pro 11', devices['iPad Pro 11']], ['iPhone 13', devices['iPhone 13']]]) {
      ({ ctx, page, errors } = await open(browser, { ...dev }));
      await G(page, () => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.__botf && window.__botf.game);
      await page.tap('text=Open the Book'); await G(page, HELPERS); await G(page, () => T.skipCine());
      const vis = await page.isVisible('#stick');
      const box = await page.locator('#stick').boundingBox();
      const before = await G(page, () => T.g.player.pos.slice());
      const c = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(c[0], c[1]); await page.mouse.down(); await page.mouse.move(c[0], c[1] - 45);
      await G(page, () => T.step(1)); await page.mouse.up();
      const after = await G(page, () => T.g.player.pos.slice());
      await page.locator('#tbtns [data-a=jump]').tap(); const jumped = await G(page, () => { T.step(0.12); return !T.g.player.onGround; });
      await page.screenshot({ path: `${OUT}/15-${name.replace(/ /g, '-')}.png` });
      check(`B13 ${name}: touch controls appear and the virtual stick moves Pip`, vis && Math.hypot(after[0] - before[0], after[2] - before[2]) > 2, `moved ${Math.hypot(after[0] - before[0], after[2] - before[2]).toFixed(1)}`);
      check(`B13 ${name}: touch Jump button works`, jumped);
      const fits = await G(page, () => [...document.querySelectorAll('#hud > *, #touch > *')].every((el) => { const r = el.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }));
      check(`B13 ${name}: HUD and controls fit on screen`, fits);
      check(`B13 ${name}: no page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    // ---------- B14 all 500 pages load and render in the browser (blockout) ----------
    ({ ctx, page, errors } = await open(browser, { viewport: { width: 480, height: 270 } }));
    await page.click('text=Open the Book'); await G(page, HELPERS); await G(page, () => T.skipCine());
    const loaded = await G(page, () => { const ok = []; for (let n = 1; n <= 500; n++) { try { T.g.loadPage(n, { quiet: true }); T.g.frame(1 / 60, n % 25 === 0); const s = T.g.player.pos; if (Number.isFinite(s[1]) && T.g.world.entities.some((e) => e.type === 'exit')) ok.push(n); } catch (e) { console.error(`page ${n}: ${e.message}`); } } return ok; });
    evidence.blockoutBrowser = loaded;
    check('B14 all 500 pages build, load and render in the browser', loaded.length === 500 && errors.length === 0, `${loaded.length}/500 ${errors.slice(0, 2).join(' | ')}`);
    await G(page, () => { T.g.loadPage(203, { quiet: true }); T.g.player.place(T.g.world.spawn); T.g.cam.eye = [T.g.player.pos[0] - 30, 40, 30]; T.g.cam.target = [0, 0, 0]; }); await page.screenshot({ path: `${OUT}/16-page203-blockout.png` });
    await ctx.close();
  } finally {
    await browser.close(); server.kill();
    const failed = results.filter((r) => !r.ok);
    evidence.summary = { passed: results.length - failed.length, failed: failed.length };
    fs.writeFileSync(path.join(ROOT, 'production', 'evidence.json'), JSON.stringify(evidence, null, 1));
    console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`);
    process.exit(failed.length ? 1 : 0);
  }
})();
