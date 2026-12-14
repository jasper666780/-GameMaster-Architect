// End-to-end test of the expansion systems: the trip to Port Haven, the
// harbour services, farming, ranching, cooking, the settlement (recruiting,
// settler work, the stockpile) and diving — all in one save that is then
// reloaded. Run: node tests/expansion.test.cjs (after building dist/).
const { launch, frames, sleep } = require('./harness.cjs');
const { Checker } = require('./checker.cjs');

(async () => {
  const C = new Checker('expansion');
  const { browser, page, errors } = await launch({ viewport: { width: 1280, height: 800 } });
  const G = (fn, arg) => page.evaluate(fn, arg);
  const ff = s => G(s => __game.fastForward(s), s);
  const acts = () => G(() => __game.actionList.filter(a => !a.off).map(a => a.id));
  const opts = () => G(() => [...document.querySelectorAll('#dialog [data-o]')].map(b => b.textContent));
  const say = () => G(() => document.querySelector('#dialog .say').textContent);
  const pick = txt => G(txt => { const b = [...document.querySelectorAll('#dialog [data-o]')].find(b => b.textContent.startsWith(txt)); if (b) b.click(); return !!b; }, txt);
  const talk = id => G(id => { const g = __game; g.ui.closeModal(); const n = g.people.npcs.find(n => n.id === id); g.player.spawnAt(n.pos.x, n.pos.z + 1.6, Math.PI); g.people.talk(n); return g.ui.modal; }, id);
  const near = (k, d = 1.6) => G(([k, d]) => { const g = __game, s = g.structures.list.find(s => s.kind === k); g.player.spawnAt(s.x, s.z + d, Math.PI); g.cam.snapBehind(Math.PI); }, [k, d]);
  const sail = to => G(async to => { const r = await __game.sailing.voyage(to, { instant: true, event: null }); return r && __game.world.loc; }, to);

  await page.waitForSelector('#t-new');
  await page.click('#t-new'); await sleep(600); await ff(9);
  await G(() => { Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); });

  // ---- building on the home island: farm plot, pen, oven, hut
  await G(() => { const g = __game, P = g.spawnPoint; g.inv.slots.fill(null); g.player.spawnAt(P.x - 6, P.z - 12, Math.PI);
    const place = (k, dx, dz) => { const x = P.x - 6 + dx, z = P.z - 12 + dz; return g.structures.place(k, x, z, 0, g.world.getHeight(x, z)); };
    place('farm_plot', -4, -4); place('pen', 6, -6); place('oven', -4, 3); place('hut', 4, 4); });
  await ff(0.3);
  C.eq('structures placed on the home island', await G(() => __game.structures.list.map(s => s.kind)), ['farm_plot', 'pen', 'oven', 'hut']);

  // farming
  await G(() => { __game.inv.add('carrot_seed', 1); __game.inv.add('potato_seed', 1); __game.inv.add('watering_can', 1); });
  await near('farm_plot', 1.8); await ff(0.3);
  C.ok('a farm plot offers planting when you carry seeds', (await acts()).includes('plant0'));
  await G(() => __game.doAction('plant0')); await ff(0.2);
  C.ok('with two kinds of seed a picker opens', await G(() => __game.ui.modal === 'seeds' && document.querySelectorAll('[data-seed]').length === 2));
  await G(() => document.querySelector('[data-seed="carrot_seed"]').click()); await ff(0.2);
  await G(() => __game.doAction('water0')); await ff(0.5);
  C.ok('planting and watering a bed', await G(() => { const b = __game.structures.list[0].data.bed; return b.crop === 'carrot' && b.w; }));
  await G(() => { const g = __game; g.structures.dayTick(2); g.structures.list[0].data.bed.w = true; g.structures.dayTick(3); }); await ff(0.3);
  C.ok('a watered crop ripens over the days', (await acts()).includes('harvest0'));
  await G(() => __game.doAction('harvest0')); await ff(0.4);
  C.ok('harvesting gives the crop', await G(() => __game.inv.count('carrot') >= 2));

  // ranch
  await G(() => { __game.inv.add('chicken_crate', 1); __game.inv.add('hay', 8); });
  await near('pen', 3.6); await ff(0.3);
  await G(() => __game.doAction('letIn')); await ff(0.2);
  await G(() => __game.doAction('fillTrough')); await ff(0.2);
  C.ok('an animal crate lets a chicken into the pen and the trough fills', await G(() => { const d = __game.structures.list[1].data; return d.animals.length === 1 && d.animals[0].k === 'chicken' && d.feed > 0; }));
  await G(() => __game.structures.dayTick(4)); await ff(0.3);
  C.ok('a fed chicken lays eggs the next day', await G(() => (__game.structures.list[1].data.ready.egg || 0) >= 1));
  await G(() => __game.doAction('collectProduce')); await ff(0.3);
  C.ok('collecting produce from the pen', await G(() => __game.inv.count('egg') >= 1));

  // cooking
  await G(() => { const g = __game; g.inv.add('wheat', 2); g.inv.add('water', 1); g.inv.add('wood', 3); g.inv.add('tomato', 1); g.inv.add('egg', 2 - g.inv.count('egg')); });
  await near('oven'); await ff(0.3);
  await G(() => __game.doAction('bake')); await ff(0.3);
  C.ok('the oven opens the kitchen', await G(() => __game.ui.modal === 'kitchen'));
  await G(() => document.querySelector('#kitchen [data-fuel="wood"]').click()); await ff(0.1);
  await G(() => document.querySelector('#kitchen [data-cook="bread"]').click()); await ff(0.2);
  C.ok('baking bread with fuel', await G(() => __game.inv.count('bread') === 1));
  await G(() => { document.querySelector('#kitchen [data-ing="egg"]').click(); document.querySelector('#kitchen [data-ing="tomato"]').click(); document.querySelector('#kitchen [data-try]').click(); }); await ff(0.2);
  C.ok('experimenting with egg + tomato discovers the omelette', await G(() => __game.cooking.isKnown('omelette') && __game.inv.count('omelette') === 1), await G(() => JSON.stringify([__game.cooking.isKnown('omelette'), __game.inv.count('omelette'), __game.inv.count('egg'), __game.inv.count('tomato'), [...document.querySelectorAll('#kitchen [data-ing]')].map(b => b.dataset.ing)])));
  await G(() => __game.ui.closeModal());

  // ---- the city: travel keeps the backpack
  await G(() => { const g = __game; g.inv.slots.fill(null); g.inv.changed(); g.known.city = true; g.inv.add('wood', 40); g.inv.add('rope', 6); g.dockRepaired = true; g.world.dock.setBroken && g.world.dock.setBroken(false); g.sailing.buildBoat(1); });
  const invBefore = await G(() => JSON.stringify(__game.inv.serialize().map(s => s && [s.id, s.count])));
  C.eq('sailing to Port Haven', await sail('city'), 'city');
  C.eq('the backpack travels with you', await G(() => JSON.stringify(__game.inv.serialize().map(s => s && [s.id, s.count]))), invBefore);
  await G(() => { __game.world.sky.hour = 10; }); await ff(0.5);
  C.ok('Port Haven has its people', await G(() => ['mara', 'odile', 'lena', 'bram'].every(id => __game.people.npcs.some(n => n.id === id))));

  // recruiting Bram (woodcutter): trust + what he asks for
  await G(() => __game.people.addTrust('bram', 12, true));
  await talk('bram'); await ff(0.2);
  await pick('Invite');
  C.ok('an invite first says what is missing', /Cooked Meat/.test(await say()));
  await G(() => __game.inv.add('cooked_meat', 2));
  await talk('bram'); await ff(0.2); await pick('Invite'); await ff(0.2);
  C.ok('Bram joins the settlement and leaves the city', await G(() => __game.settlement.list.some(s => s.id === 'bram' && s.job === 'woodcutter') && !__game.people.npcs.some(n => n.id === 'bram')), (await say()) + ' ' + await G(() => JSON.stringify([__game.settlement.canJoin('bram'), __game.settlement.beds, __game.inv.count('cooked_meat')])));

  // harbour services
  await G(() => { const g = __game; g.coins = 300; g.inv.add('stone', 20); });
  await talk('odile'); await ff(0.2);
  C.ok('the harbourmaster offers shipping and a trade route', (await opts()).some(o => o.startsWith('Ship goods')) && (await opts()).some(o => o.startsWith('Start a trade route')));
  await pick('Ship goods'); await ff(0.2);
  await G(() => { const r = [...document.querySelectorAll('#ship .row-card')].find(r => r.textContent.includes('Stone')); r.querySelector('button').click(); });
  C.ok('shipping stone to the island stockpile costs a fee', await G(() => __game.settlement.stock.stone === 20 && __game.inv.count('stone') === 0 && __game.coins === 295), await G(() => JSON.stringify([__game.settlement.stock, __game.inv.count('stone'), __game.coins])));
  await G(() => __game.people.addTrust('odile', 30, true));
  await talk('odile'); await ff(0.2); await pick('Start a trade route'); await ff(0.2);
  C.ok('opening a trade route (needs ♥2 and 100¢)', await G(() => __game.settlement.route === true && __game.coins === 195), await G(() => JSON.stringify([__game.settlement.route, __game.coins, __game.people.trust('odile')])));
  await G(() => __game.ui.closeModal());

  // ---- home: the settler walks to work, works the day, sells surplus
  C.eq('sailing home', await sail('home'), 'home');
  await G(() => { __game.world.sky.hour = 9; }); await ff(1.5);
  C.ok('Bram appears on the island as a settler', await G(() => __game.people.npcs.some(n => n.id === 'bram' && n.kind === 'settler' && n.visible)));
  await G(() => { const g = __game; g.settlement.stock.cooked_fish = 6; g.settlement.stock.stone = 60; });
  const c0 = await G(() => __game.coins);
  await G(() => __game.structures.dayTick(5));
  C.ok('the woodcutter adds wood to the stockpile', await G(() => (__game.settlement.stock.wood || 0) > 0));
  C.ok('settlers eat from the stockpile', await G(() => (__game.settlement.stock.cooked_fish || 0) < 6));
  C.ok('the trade boat sells surplus above 25', await G(c0 => __game.settlement.stock.stone === 25 && __game.coins > c0, c0));
  await near('hut', 2.6); await G(() => { __game.inv.slots.fill(null); __game.inv.changed(); }); await ff(0.3);
  C.ok('a hut offers the stockpile', (await acts()).includes('takeStock'));
  await G(() => __game.doAction('takeStock')); await ff(0.3);
  C.ok('taking from the stockpile fills the backpack', await G(() => __game.inv.count('wood') > 0 && !__game.settlement.stock.wood), await G(() => JSON.stringify([__game.inv.count('wood'), __game.settlement.stock])));

  // diving
  await G(() => { const g = __game, s = g.diving.spots.find(s => s.kind === 'seaweed'); g.inv.slots.fill(null); g.inv.add('diving_mask', 1); g.player.spawnAt(s.x + 1.2, s.z, 0); }); await ff(1);
  C.ok('a mask lets you dive', (await acts()).includes('dive'));
  await G(() => __game.doAction('dive'));
  await ff(2.5);
  C.ok('diving takes you underwater', await G(() => __game.diving.diving), await G(() => JSON.stringify([__game.diving.diving, __game.player.swimming, __game.player.pos.y])));
  await G(() => __game.diving.surface ? __game.diving.surface() : null); await ff(2);

  // ---- save and reload
  await G(() => { const g = __game, P = g.spawnPoint; g.player.spawnAt(P.x, P.z, 0); }); await ff(0.5);
  const snap = await G(() => ({ settlers: __game.settlement.list.map(s => s.id + ':' + s.job), route: __game.settlement.route, pen: __game.structures.list.find(s => s.kind === 'pen').data.animals.length, kinds: __game.structures.list.map(s => s.kind), known: __game.cooking.isKnown('omelette'), coins: __game.coins }));
  await G(() => __game.saveGame(false, true));
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 90000 });
  await page.click('#t-cont'); await sleep(1500); await ff(0.5);
  const snap2 = await G(() => ({ settlers: __game.settlement.list.map(s => s.id + ':' + s.job), route: __game.settlement.route, pen: __game.structures.list.find(s => s.kind === 'pen').data.animals.length, kinds: __game.structures.list.map(s => s.kind), known: __game.cooking.isKnown('omelette'), coins: __game.coins }));
  C.eq('save/load keeps settlers, the trade route, the pen, buildings, recipes and coins', snap2, snap);
  C.ok('settlers are back on the island after loading', await G(() => __game.people.npcs.some(n => n.id === 'bram' && n.kind === 'settler')));

  C.eq('no console errors', errors, []);
  await browser.close();
  C.finish();
})().catch(e => { console.error(e); process.exit(1); });
