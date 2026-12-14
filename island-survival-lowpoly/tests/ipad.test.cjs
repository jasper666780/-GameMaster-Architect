// iPad Safari emulation test (iPad Pro 11" landscape, touch only): virtual
// joystick, camera drag, pinch zoom, tapping objects / buttons / hotbar,
// long-press, the abandon-rabbit confirmation and the jump button.
// Run: node tests/ipad.test.cjs
const { launch, shot, frames, sleep } = require('./harness.cjs');
const { Checker } = require('./checker.cjs');

(async () => {
  const C = new Checker('ipad');
  const { browser, context, page, errors } = await launch({ device: 'iPad Pro 11 landscape' });
  const cdp = await context.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] ?? i, radiusX: 4, radiusY: 4, force: 1 })) });
  const tapAt = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); };
  const tapEl = async sel => { const b = await page.locator(sel).first().boundingBox({ timeout: 30000 }); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const G = (fn, arg) => page.evaluate(fn, arg);
  const ff = s => G(s => __game.fastForward(s), s);
  await G(() => { __game.input.tapMaxMs = 20000; }); // software GL is slow; don't drop taps

  C.ok('touch device detected (touch UI, medium quality default)', await G(() => __game.input.touchMode && document.body.classList.contains('touch') && __game.settings.quality === 'medium'));
  await frames(page, 2); await shot(page, 'ipad_01_title');
  await tapEl('#t-new'); await sleep(800);
  await page.waitForFunction(() => __game.state === 'playing', null, { timeout: 15000 }).catch(() => {});
  C.ok('tapping New Game starts the game', await G(() => __game.state === 'playing'));
  await ff(10); await sleep(1600); await frames(page, 2);
  await shot(page, 'ipad_02_hud');
  C.ok('touch-only controls visible (jump button, joystick hint)', await G(() => getComputedStyle(document.getElementById('jumpbtn')).display !== 'none' && getComputedStyle(document.getElementById('joyhint')).display !== 'none'));
  // lower the resolution for the rest of the run (software rendering)
  await G(() => { __game.settings.quality = 'low'; __game.applySettings(); });

  // joystick
  const p0 = await G(() => __game.player.pos.toArray());
  await touch('touchStart', [[220, 620]]);
  for (let i = 1; i <= 4; i++) await touch('touchMove', [[220, 620 - i * 10]]);
  const walk = await G(() => __game.input.getMove());
  C.ok('half-push joystick walks', walk.y > 0.4 && !walk.run, JSON.stringify(walk));
  await ff(1.5);
  for (let i = 5; i <= 8; i++) await touch('touchMove', [[220, 620 - i * 10]]);
  const run = await G(() => __game.input.getMove());
  C.ok('full-push joystick runs', run.run);
  await frames(page, 2); await shot(page, 'ipad_03_joystick');
  await touch('touchEnd', []);
  const p1 = await G(() => __game.player.pos.toArray());
  C.ok('joystick moves the player', Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > 3);
  C.ok('joystick resets on release', await G(() => { const m = __game.input.getMove(); return m.x === 0 && m.y === 0; }));

  // camera drag + pinch
  const y0 = await G(() => __game.cam.yaw);
  await touch('touchStart', [[900, 400]]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [[900 - i * 20, 400 + i * 3]]);
  await ff(0.1); await touch('touchEnd', []);
  C.ok('drag on the right side rotates the camera', Math.abs((await G(() => __game.cam.yaw)) - y0) > 0.3);
  const d0 = await G(() => __game.cam.targetDist);
  await touch('touchStart', [[850, 400, 1]]);
  await touch('touchStart', [[850, 400, 1], [950, 400, 2]]);
  for (let i = 1; i <= 6; i++) await touch('touchMove', [[850 - i * 15, 400, 1], [950 + i * 15, 400, 2]]);
  await touch('touchEnd', [[1040, 400, 2]]); await touch('touchEnd', []);
  await ff(0.1);
  C.ok('pinch zooms the camera', (await G(() => __game.cam.targetDist)) < d0 - 1);
  await G(() => { __game.cam.targetDist = 7; });

  // tap a palm: walk there and chop
  await G(() => { const g = __game, P = g.player.pos; const p = g.world.resources.palms.filter(q => q.state === 'alive').sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; window.__p = p; g.player.spawnAt(p.x, p.z + 5, Math.PI); g.cam.snapBehind(Math.PI); g.cam.pitch = 0.2; g.cam.smoothTarget.set(0, 0, 0); });
  await ff(1.2); await frames(page, 2);
  const scr = await G(() => { const g = __game, p = __p; const v = new g.camera.position.constructor(p.x, p.y + 1.5, p.z).project(g.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await tapAt(scr[0], scr[1]); await ff(0.05);
  C.ok('tapping a palm walks to it', await G(() => !!__game.auto && __game.auto.tg.kind === 'palm'));
  await ff(3);
  C.ok('…and chops it', await G(() => __p.hp < 4));
  for (let i = 0; i < 4; i++) { if (!(await page.locator('#actions .act').count())) break; await tapEl('#actions .act'); await ff(0.8); }
  C.ok('tapping the action button keeps chopping until it falls', await G(() => __p.state !== 'alive'));
  await ff(2.6);
  // tap a drop
  const ds = await G(() => { const g = __game; const d = g.drops.list[0]; const v = new g.camera.position.constructor(d.x, d.y + 0.25, d.z).project(g.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, g.drops.list.length]; });
  await tapAt(ds[0], ds[1]); await ff(4);
  C.ok('tapping a dropped item picks it up', await G(n => __game.drops.list.length === n - 1, ds[2]));

  // hotbar: tap to eat, long-press for details
  await G(() => { __game.inv.add('coconut', 2); __game.stats.hunger = 7; });
  const slot = await G(() => __game.inv.slots.findIndex(s => s && s.id === 'coconut'));
  await tapEl(`#hotbar .slot[data-i="${slot}"]`); await ff(0.2);
  C.ok('tapping a food slot eats it', await G(() => __game.stats.hunger === 7.5));
  const slotEl = page.locator(`#hotbar .slot[data-i="${slot}"]`);
  await slotEl.waitFor({ state: 'visible', timeout: 10000 });
  const sb = await slotEl.boundingBox();
  await touch('touchStart', [[sb.x + sb.width / 2, sb.y + sb.height / 2]]); await sleep(900); await touch('touchEnd', []);
  await frames(page, 1);
  C.ok('long-pressing a slot opens the backpack on that item', await G(() => __game.ui.modal === 'bag'));
  await shot(page, 'ipad_04_backpack');
  await tapEl('.modal .x');

  // menus via buttons
  for (const [sel, name] of [['#b-craft', 'craft'], ['#b-menu', 'pause'], ['#minimap', 'bigmap']]) {
    await tapEl(sel); await frames(page, 1);
    const m = await G(() => __game.ui.modal);
    if (name === 'craft') await shot(page, 'ipad_05_craft');
    await tapEl('.modal .x'); await frames(page, 1);
    C.ok(`${name} opens and closes by touch`, m === name && await G(() => __game.ui.modal === null && !__game.paused));
  }

  // craft tabs by touch
  await tapEl('#b-craft'); await frames(page, 1);
  await tapEl('#craft [data-tab="build"]'); await frames(page, 1);
  C.ok('craft tabs switch by touch (Build shows campfire, house, chest…)', await G(() => ['campfire', 'house', 'chest', 'fence', 'tiki'].every(r => !!document.querySelector(`#craft [data-r="${r}"]`))));
  await shot(page, 'ipad_05b_craft_build');
  await tapEl('.modal .x'); await frames(page, 1);
  // touch targets are big enough for fingers (>= 44 px)
  const sizes = await G(() => [...document.querySelectorAll('#actions .act, #hotbar .slot, #b-craft, #b-menu, #b-bag, #jumpbtn')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  C.ok('buttons, action buttons and hotbar slots are at least 44 px', sizes.length > 5 && Math.min(...sizes) >= 44, sizes.map(Math.round).join(','));
  // save into a slot through the pause menu, by touch
  await tapEl('#b-menu'); await frames(page, 1);
  await tapEl('#p-save'); await frames(page, 1);
  await tapEl('.slotcard[data-n="2"]'); await frames(page, 1);
  C.ok('pause → Save → Slot 2 saves by touch', await G(() => __game.ui.modal === 'pause' && !!__game.saveInfo(2) && __game.saveSlot === 2));
  await shot(page, 'ipad_05c_saved');
  await tapEl('.modal .x'); await frames(page, 1);

  // tamed rabbit: find carrots + abandon confirmation
  await G(() => { const g = __game; g.inv.add('carrot', 3); const r = g.animals.list.find(a => a.species === 'rabbit' && !a.hidden && !a.dead); window.__r = r; r.state = 'idle'; r.timer = 20; r.speed = 0; g.player.spawnAt(r.pos.x, r.pos.z + 1.6, Math.PI); });
  await ff(0.2);
  // press the Tame button, let the action bar update while the finger is down
  // (as when an animal walks into range), then release: the tap must still count
  // tap the button by its label (another action, e.g. picking up a nearby carrot, may come first)
  const tb = await page.locator('#actions .act', { hasText: /Tame|驯服/ }).first().boundingBox({ timeout: 30000 });
  await touch('touchStart', [[tb.x + tb.width / 2, tb.y + tb.height / 2]]);
  await G(() => { const ui = __game.ui; ui.setActions(__game.actionList.map(a => ({ ...a, label: a.label + ' ·' }))); });
  await touch('touchEnd', []);
  await ff(0.7);
  C.ok('tame button tames the rabbit, even if the buttons update mid-tap', await G(() => __r.tamed));
  await ff(0.5);
  const labels = await page.locator('#actions .act').allTextContents();
  C.ok('rabbit within 5 m shows "Find carrots" and "Abandon"', labels.some(l => /Find carrots|寻找胡萝卜/.test(l)) && labels.some(l => /Abandon|放弃/.test(l)), labels.join('|'));
  { const fb = await page.locator('#actions .act', { hasText: /Find carrots|寻找胡萝卜/ }).first().boundingBox({ timeout: 30000 }); await page.touchscreen.tap(fb.x + fb.width / 2, fb.y + fb.height / 2); }
  await ff(0.2);
  C.ok('find carrots → rabbit searches, button becomes "Stop searching"', await G(() => (__r.mode === 'search' || __r.mode === 'found') && __game.actionList.some(a => a.id === 'stopSearch')));
  await G(() => __game.doAction('stopSearch')); await ff(0.2);
  const ab = page.locator('#actions .act', { hasText: /Abandon|放弃/ });
  const abb = await ab.boundingBox(); await page.touchscreen.tap(abb.x + abb.width / 2, abb.y + abb.height / 2);
  await frames(page, 1);
  C.ok('abandon asks for confirmation (centered dialog, dimmed background)', await G(() => __game.ui.modal === 'confirm' && /确定要放弃这只兔子吗|abandon this rabbit/.test(document.querySelector('.confirm p').textContent)));
  await shot(page, 'ipad_06_abandon_confirm');
  await tapEl('#c-no');
  C.ok('cancel keeps the rabbit', await G(() => __r.tamed));

  // jump button
  await tapEl('#jumpbtn'); await ff(0.15);
  C.ok('jump button jumps', await G(() => !__game.player.grounded));

  C.eq('no console errors', errors, []);
  await browser.close();
  C.finish();
})().catch(e => { console.error(e); process.exit(1); });
