// End-to-end test of the expansion systems: the trip to Port Haven, the
// harbour services, farming, ranching, cooking, the settlement (recruiting,
// settler work, the stockpile), diving, skills, research, bosses, the
// Tide-keeper puzzles, the Gate and the ending, regional night predators and
// the archipelago company (headquarters, cargo ship, outpost, grand project),
// achievements and collections, the wildlife (herds, a shark, a whale) — all in one save that is then reloaded — and
// a challenge game in a second slot. Run: node tests/expansion.test.cjs (after building dist/).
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

  // ---- skills: what you did earlier already trained some branches
  C.ok('actions earn skill XP (gathering, farming, ranching, cooking, seafaring, trade)', await G(() => { const x = __game.skills.xp; return x.farming > 0 && x.ranching > 0 && x.cooking > 0 && x.seafaring > 0 && x.trade > 0; }));
  await G(() => { const g = __game; for (let i = 0; i < 25; i++) g.emit('chop', 'palm'); });
  C.ok('levelling a branch gives skill points', await G(() => __game.skills.level('gathering') >= 2 && __game.skills.points >= 2));
  const chop0 = await G(() => __game.chopMul());
  await G(() => __game.journal.open('skills')); await ff(0.2);
  await G(() => document.querySelector('[data-perk="lumberjack"]').click()); await ff(0.2);
  C.ok('learning a perk from the Skills page makes chopping stronger', await G(c => !!__game.skills.perks.lumberjack && __game.chopMul() > c * 1.25, chop0));
  await G(() => __game.ui.closeModal());

  // ---- research desk, workbench and forge
  await G(() => { const g = __game, h = g.structures.list.find(s => s.kind === 'hut'); g.inv.slots.fill(null); g.inv.changed();
    const place = (k, dx, dz) => g.structures.place(k, h.x + dx, h.z + dz, 0, g.world.getHeight(h.x + dx, h.z + dz));
    place('research_desk', 6, 0); place('workbench', 6, 5); });
  await near('research_desk', 1.8); await ff(0.3);
  await G(() => __game.doAction('studyDesk')); await sleep(1500); await ff(0.3);
  C.ok('studying at the research desk gives research points and takes time', await G(() => __game.research.rp >= 3));
  await G(() => { const g = __game; g.inv.add('relic', 1); g.inv.add('stone', 10); g.inv.add('iron', 2); });
  await G(() => __game.doAction('researchOpen')); await ff(0.2);
  await G(() => document.querySelector('[data-an="relic"]').click()); await ff(0.2);
  C.ok('analysing a relic gives research points', await G(() => __game.research.rp >= 13 && __game.inv.count('relic') === 0));
  await G(() => { __game.research.rp = Math.max(__game.research.rp, 20); __game.structures.openPanel(__game.structures.list.find(s => s.kind === 'research_desk')); }); await ff(0.2);
  C.ok('the Forge is hidden until researched', await G(() => !__game.recipeVisible({ need: 'forge' })));
  await G(() => document.querySelector('[data-rs="forge"]').click()); await ff(0.2);
  C.ok('researching the Forge unlocks it', await G(() => __game.research.has('forge') && __game.recipeVisible({ need: 'forge' })));
  await G(() => __game.ui.closeModal());
  await G(() => { const g = __game; g.inv.add('copper_axe', 1); g.inv.slots.find(s => s && s.id === 'copper_axe').dur = 30; g.inv.add('copper', 2); });
  await near('workbench', 1.6); await ff(0.3);
  await G(() => __game.doAction('useBench')); await ff(0.2);
  await G(() => { const i = __game.inv.slots.findIndex(s => s && s.id === 'copper_axe'); document.querySelector(`[data-fix="${i}"]`).click(); }); await ff(0.2);
  C.ok('the workbench repairs a worn copper axe', await G(() => __game.inv.slots.find(s => s && s.id === 'copper_axe').dur === 160));
  await G(() => __game.ui.closeModal());
  await G(() => { const g = __game, b = g.structures.list.find(s => s.kind === 'workbench'); g.structures.place('forge', b.x + 5, b.z, 0, g.world.getHeight(b.x + 5, b.z)); g.inv.add('iron', 3); g.inv.add('plank', 1); });
  C.ok('the iron sword needs a forge', await G(() => !__game.craftStatus('iron_sword').ok));
  await near('forge', 1.8); await ff(0.3);
  await G(() => __game.craft('iron_sword')); await ff(0.2);
  C.ok('the forge makes an iron sword', await G(() => __game.inv.count('iron_sword') === 1));

  // ---- bosses, the Tide-keepers' puzzles, the Gate and the ending
  const tpSite = (site, dx, dz) => G(([site, dx, dz]) => { const g = __game, L = g.world.landmarks.list.find(l => l.id === site); const x = L.x + dx, z = L.z + dz;
    g.player.pos.set(x, g.world.getHeight(x, z), z); g.player.swimming = false; g.player.state = 'play'; g.player.anim.setFull(null); g.cam.snapBehind(Math.PI); g.updateActions(); return g.actionList.map(a => a.id); }, [site, dx, dz]);
  await G(() => { const g = __game; g.inv.slots.fill(null); g.inv.changed(); g.sailing.boat.tier = 3; g.sailing.boat.hp = g.sailing.maxHp; g.known.jungle = g.known.desert = g.known.frozen = g.known.ancient = true; g.world.sky.hour = 9; });
  C.eq('sailing to Verdant Isle', await sail('jungle'), 'jungle');
  C.ok('the Alpha Panther sleeps in its den', await G(() => __game.bosses.list.length === 1 && __game.bosses.list[0].state === 'sleep'));
  await tpSite('jg_den', 5, 0); await ff(0.3);
  C.ok('stepping into the arena wakes it and shows its health bar', await G(() => __game.bosses.list[0].awake() && document.getElementById('bossbar').style.display === 'block'));
  await ff(1.5);
  const hpB = await G(() => { const g = __game; g.stats.hp = g.stats.maxHp; g.invuln = 0; const b = g.bosses.list[0], P = g.player.pos; b.pos.set(P.x - 2.2, b.pos.y, P.z); b.yaw = Math.PI / 2; b.state = 'fight'; b.cd = 99; b.begin('swipe', P); return [g.stats.hp, b.tel.length]; });
  await ff(1.0);
  C.ok('a boss attack is marked on the ground first, then lands', hpB[1] > 0 && await G(h => __game.stats.hp < h, hpB[0]));
  await G(() => { const g = __game; g.stats.hp = g.stats.maxHp; g.invuln = 0; const b = g.bosses.list[0], P = g.player.pos; b.state = 'fight'; b.cd = 99; b.begin('swipe', P); });
  await ff(0.25);
  await G(() => { const P = __game.player.pos; P.x += 5; });
  await ff(0.8);
  C.ok('stepping out of the red avoids the attack', await G(() => __game.stats.hp === __game.stats.maxHp));
  await G(() => __game.inv.add('steel_sword', 1));
  for (let i = 0; i < 20 && await G(() => __game.bosses.list.some(b => !b.dead)); i++) {
    await G(() => { const g = __game, b = g.bosses.list[0]; g.stats.hp = g.stats.maxHp; b.state = 'rec'; b.timer = 99; b.clearTel(); const P = g.player.pos; b.pos.set(P.x - 2.2, b.pos.y, P.z); g.doAction('attackBoss'); });
    await ff(0.9);
  }
  C.ok('defeating the Alpha Panther drops its fang and a treasure map', await G(() => __game.bosses.isDefeated('alpha_panther') && __game.inv.count('panther_fang') === 1 && __game.inv.count('treasure_map') >= 1));
  await tpSite('jg_shrine', 0, 0);
  await G(() => __game.doAction('readRunes')); await ff(0.1);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    if (await G(i => ['sun', 'moon', 'star', 'wave'][__game.ancients.runes[i]] === ['star', 'sun', 'wave', 'moon'][i], i)) break;
    await G(i => document.querySelector(`#runes [data-r="${i}"][data-d="1"]`).click(), i);
  }
  C.ok('the rune stones solved from the riddle give ancient treasure', await G(() => !!__game.ancients.solved.jg_obelisks && __game.inv.count('relic') === 1));
  await G(() => __game.ui.closeModal()); await ff(1.2);
  await G(() => { const g = __game, d = g.discoveries, m = d.open()[0], L = g.world.landmarks.list.find(l => l.id === 'jg_camp'); Object.assign(m, { loc: 'jungle', site: 'jg_camp', sx: L.x, sz: L.z, x: L.x + 9, z: L.z, ok: 0 }); d.settle(g.world); g.inv.add('shovel', 1); g.player.pos.set(m.x + 0.5, g.world.getHeight(m.x + 0.5, m.z), m.z); g.updateActions(); });
  const coinsT = await G(() => __game.coins);
  await G(() => __game.doAction('digTreasure')); await ff(1.5);
  C.ok('digging at the X of a treasure map finds buried treasure', await G(c => __game.discoveries.dug === 1 && __game.coins > c, coinsT));
  C.ok('things wash up on the beach', await G(() => { const n = __game.drops.list.length; return __game.discoveries.washUp(2) > 0 && __game.drops.list.length > n; }));
  // the puzzles below hand out keys: keep room in the backpack (keys and the sword stay)
  const tidy = () => G(() => { const g = __game; g.inv.slots = g.inv.slots.map(s => s && ['sun_key', 'moon_key', 'tide_key', 'steel_sword'].includes(s.id) ? s : null); g.inv.changed(); });
  await tidy();
  C.eq('sailing to Sunscorch Isle', await sail('desert'), 'desert');
  await G(() => { __game.world.sky.hour = 9; }); await tpSite('ds_temple', 0, 2.6);
  await G(() => __game.doAction('sundial')); await ff(0.1);
  await G(() => document.querySelector('#sundial [data-wait]').click()); await sleep(900); await ff(0.2);
  C.ok('the sundial door opens at noon and gives the Sun Key', await G(() => __game.inv.count('sun_key') === 1 && Math.abs(__game.world.sky.hour - 12) < 0.5), await G(() => JSON.stringify([__game.inv.count('sun_key'), __game.world.sky.hour, __game.ui.modal, __game.player.state, __game.inv.slots.filter(Boolean).length, __game.ancients.solved, __game.stats.hp, __game.animals.list.filter(a => a.def.hostile).map(a => a.species + ':' + Math.hypot(a.pos.x - __game.player.pos.x, a.pos.z - __game.player.pos.z).toFixed(1))])));
  await G(() => __game.ui.closeModal());
  C.eq('sailing to Frostfang Isle', await sail('frozen'), 'frozen');
  await tidy();
  await G(() => { __game.world.sky.hour = 14; __game.inv.add('water', 1); }); await tpSite('fr_shrine', 0, 1.2);
  await G(() => __game.doAction('moonBasin')); await ff(0.1);
  await G(() => document.querySelector('#moon [data-pour]').click()); await ff(0.1);
  await G(() => document.querySelector('#moon [data-wait]').click()); await sleep(900); await ff(0.2);
  C.ok('water in the moon basin at night gives the Moon Key', await G(() => __game.inv.count('moon_key') === 1));
  await G(() => __game.ui.closeModal());
  C.eq('sailing to the Isle of Echoes', await sail('ancient'), 'ancient');
  await G(() => { __game.world.sky.hour = 10; }); await tpSite('an_observatory', 0, 2.8);
  await G(() => { __game.ancients.stars = [0, 1, 2]; __game.doAction('starDials'); }); await ff(0.1);
  await G(() => document.querySelector('#stars [data-align]').click()); await ff(0.1);
  C.ok('the star dials mark the drowned shrine', await G(() => !!__game.ancients.solved.an_stars && __game.diving.spots.some(s => s.id === 'tidekey')));
  await G(() => { const g = __game, s = g.diving.spots.find(s => s.id === 'tidekey'); g.ui.closeModal(); g.diving.diving = true; g.player.pos.set(s.x, s.y + 0.5, s.z); g.diving.collect(s); g.diving.diving = false; });
  C.ok('the Tide Key lies in the drowned shrine', await G(() => __game.inv.count('tide_key') === 1));
  await tidy();
  await G(() => __game.inv.add('magma_core', 1)); await tpSite('an_gate', 0, 1);
  await G(() => __game.doAction('gate')); await ff(0.1);
  await G(() => document.querySelector('#gate [data-all]').click()); await ff(0.1);
  C.ok('the keys and a core go into the Gate', await G(() => __game.ancients.keysPlaced() === 3 && __game.ancients.coresPlaced() === 1));
  await G(() => document.querySelector('#gate [data-open]').click()); await sleep(1500); await ff(0.3);
  C.ok('opening the Gate wakes the Guardian, weakened by the core', await G(() => __game.ancients.gateOpen && __game.bosses.list.some(b => b.id === 'guardian' && b.maxHp === 25.5)));
  for (let i = 0; i < 40 && await G(() => __game.bosses.list.some(b => !b.dead)); i++) {
    await G(() => { const g = __game, b = g.bosses.list[0]; g.stats.hp = g.stats.maxHp; b.state = 'rec'; b.timer = 99; b.clearTel(); const P = g.player.pos; b.pos.set(P.x, b.pos.y, P.z - 2.6); g.doAction('attackBoss'); });
    await ff(0.9);
  }
  await ff(3); await tpSite('an_gate', 0, 1);
  await G(() => __game.doAction('restoreHeart')); await sleep(1300); await ff(0.2);
  C.ok('restoring the Heart ends the story with an epilogue and calms the storms', await G(() => __game.ui.modal === 'ending' && __game.flags.storyDone && __game.modMul('hull') < 1 && Array.from({ length: 300 }, () => __game.weather.pick(Math.random)).every(k => k !== 'hurricane')));
  await G(() => document.querySelector('#ending [data-go]').click()); await ff(0.2);
  C.ok('play continues after the ending', await G(() => __game.state === 'playing' && !__game.ui.modal));
  C.ok('the story chapters and side quests follow the progress', await G(() => __game.quests.flagValue('keys') === 3 && __game.quests.flagValue('puzzles') === 4 && !!__game.quests.done.s_riddles));
  C.eq('sailing home', await sail('home'), 'home');

  // ---- the archipelago company: headquarters, a cargo ship, an outpost, a grand project
  const freeSpot = (r, zones) => G(([r, zones]) => { const g = __game; for (let k = 0; k < 600; k++) { const p = g.animals.spawnPoint(0, zones); if (g.world.getHeight(p.x, p.z) > 0.8 && g.world.colliders.free(p.x, p.z, r) && !g.structures.overlaps(p.x, p.z, r)) return p; } return null; }, [r, zones]);
  const hqAt = await freeSpot(4.6, ['grass', 'beach']);
  await G(p => { const g = __game; g.inv.slots.fill(null); g.inv.changed(); for (const [id, n] of Object.entries({ plank: 24, stone: 30, brick: 12, glass: 4, rope: 8 })) g.inv.add(id, n); g.player.spawnAt(p.x, p.z + 7, Math.PI); g.player.state = 'play'; g.player.anim.setFull(null); }, hqAt);
  C.ok('the headquarters can be built at home once a settler has joined', await G(() => __game.craftStatus('headquarters').ok));
  await G(p => { const g = __game; g.inv.pay({ plank: 24, stone: 30, brick: 12, glass: 4, rope: 8 }); g.structures.place('headquarters', p.x, p.z, 0, g.world.getHeight(p.x, p.z)); }, hqAt);
  C.ok('the company is founded and outposts unlock (wild islands only)', await G(() => __game.empire.hq === 1 && __game.recipeUnlocked('hq') && !__game.craftStatus('outpost').ok));
  await G(() => { const g = __game; g.coins = Math.max(g.coins, 100); g.inv.slots.fill(null); g.inv.changed(); g.inv.add('plank', 16); g.inv.add('rope', 6); g.inv.add('sailcloth', 1); });
  await near('headquarters', 5.2);
  await G(() => { const g = __game; g.structures.openPanel(g.structures.list.find(s => s.kind === 'headquarters')); });
  await page.click('#structure [data-ship]'); await ff(0.2);
  C.ok('a cargo ship is commissioned from the headquarters panel', await G(() => __game.empire.ships.length === 1 && __game.inv.count('plank') === 0));
  await G(() => __game.ui.closeModal());
  C.eq('sailing to the desert', await sail('desert'), 'desert');
  await G(() => { const g = __game; g.player.state = 'play'; g.player.anim.setFull(null); });
  const night = await G(() => { const g = __game; for (const a of g.animals.list.filter(a => a.def.hostile)) { a.remove(); g.animals.list.splice(g.animals.list.indexOf(a), 1); } g.animals.nightSpawned = false; g.animals.setNight(true, 9); const c = {}; for (const a of g.animals.list) if (a.def.hostile) c[a.species] = (c[a.species] || 0) + 1; g.animals.setNight(false, 10); return c; });
  C.ok('the desert sends giant scorpions out at night', night.scorpion >= 3, JSON.stringify(night));
  await ff(3);
  // a scorpion on open ground: it stalks, stings (poison) and drops its loot
  const arena = await G(() => { const g = __game; for (let k = 0; k < 400; k++) { const p = g.animals.spawnPoint(0, ['sand', 'rock', 'grass', 'beach']); const q = { x: p.x + 6, z: p.z }; if (g.world.getHeight(p.x, p.z) > 0.6 && g.world.getHeight(q.x, q.z) > 0.6 && g.world.colliders.free(p.x, p.z, 0.8) && g.world.colliders.free(q.x, q.z, 0.8) && !g.fearAt(q.x, q.z)) return [p, q]; } return null; });
  await G(([p, q]) => { const g = __game; g.stats.hp = g.stats.maxHp; g.invuln = 0; g.needs.cureAll(); g.player.spawnAt(p.x, p.z, 0); g.player.state = 'play'; g.player.anim.setFull(null); window.__sc = g.animals.add('scorpion', q.x, q.z); }, arena);
  for (let i = 0; i < 24 && await G(() => __game.stats.hp >= __game.stats.maxHp); i++) await ff(0.5);
  C.ok('a scorpion sting hurts and poisons', await G(() => __game.stats.hp < __game.stats.maxHp && __game.needs.ail.poison != null));
  const xpC = await G(() => __game.skills.xp.combat);
  await G(() => { const g = __game; g.needs.cureAll(); g.invuln = 999; g.inv.slots.fill(null); g.inv.changed(); g.inv.add('steel_sword', 1); g.drops.list.slice().forEach(d => g.drops.remove(d)); });
  await G(() => { window.__rnd = Math.random; Math.random = () => 0.05; }); // a lucky loot roll
  for (let i = 0; i < 6 && !(await G(() => __sc.dead)); i++) { await G(() => { const g = __game, a = __sc, P = g.player.pos; a.pos.set(P.x + 1.3, a.pos.y, P.z); a.atk = 'rest'; a.atkT = 9; g.attack(a); }); await ff(0.8); }
  await G(() => { Math.random = window.__rnd; });
  await ff(1);
  C.ok('the scorpion falls to a steel sword and drops its loot, with combat practice', await G(x => __sc.dead && __game.drops.list.some(d => d.id === 'bone') && __game.drops.list.some(d => d.id === 'gold') && __game.skills.xp.combat - x >= 20, xpC), await G(() => JSON.stringify([__sc.dead, __sc.hp, __game.drops.list.map(d => d.id)])));
  await G(() => { __game.invuln = 0; });
  // an outpost on the desert isle makes goods every day
  const opAt = await freeSpot(2.2, ['sand', 'rock', 'grass', 'beach']);
  await G(p => { const g = __game; g.inv.slots.fill(null); g.inv.changed(); for (const [id, n] of Object.entries({ plank: 12, rope: 6, stone: 10, cloth: 2 })) g.inv.add(id, n); }, opAt);
  C.ok('an outpost can be built on a wild island', await G(() => __game.craftStatus('outpost').ok));
  await G(p => { const g = __game; g.inv.pay({ plank: 12, rope: 6, stone: 10, cloth: 2 }); g.structures.place('outpost', p.x, p.z, 0, g.world.getHeight(p.x, p.z)); }, opAt);
  await G(() => { __game.empire.ships[0].auto = false; __game.timeSkip(48); });
  C.ok('the outpost stores desert goods every day', await G(() => { const st = __game.empire.outposts.desert.store; return (st.sand || 0) >= 6 && !!__game.fearAt(__game.structures.list.find(s => s.kind === 'outpost').x + 5, __game.structures.list.find(s => s.kind === 'outpost').z); }), await G(() => JSON.stringify(__game.empire.outposts.desert)));
  C.eq('sailing home again', await sail('home'), 'home');
  await G(() => { const g = __game; g.weather.cur = 'clear'; g.empire.ships[0].auto = true; g.timeSkip(24); });
  C.ok('the cargo ship sails for the outpost', await G(() => __game.empire.ships[0].st === 'sea' && __game.empire.ships[0].loc === 'desert'));
  await G(() => __game.timeSkip(24 * __game.empire.ships[0].days));
  C.ok('…and unloads its cargo into the settlement stockpile', await G(() => __game.empire.hauled > 0 && (__game.settlement.stock.sand || 0) > 0), await G(() => JSON.stringify([__game.empire.hauled, __game.settlement.stock, __game.empire.ships[0], __game.world.sky.day, __game.empire.day])));
  await G(() => { const g = __game; g.inv.slots.fill(null); g.inv.changed(); for (const [id, n] of Object.entries({ glass: 12, plank: 20, compost: 15, herb: 10 })) g.inv.add(id, n); for (const id of ['glass', 'plank', 'compost', 'herb']) g.empire.contribute('garden', id, 'inv'); });
  C.ok('the Botanical Garden is finished: crops grow 20% faster', await G(() => !!__game.empire.done.garden && Math.abs(__game.empire.mul('grow') - 1.2) < 1e-9));

  // ---- the wildlife ecosystem: herds with a ram, a shark in deep water, a whale, field notes
  const herds = await G(() => { const gs = __game.animals.list.filter(a => a.species === 'goat'); return { n: gs.length, rams: gs.filter(a => a.ram).length, homes: gs.every(a => a.home) }; });
  C.ok('the home goats live in herds, each herd with a ram', herds.n >= 3 && herds.rams >= 1 && herds.homes, JSON.stringify(herds));
  const deepAt = await G(() => { const g = __game, w = g.world; g.world.sky.hour = 10; for (let r = 60; r < 92; r += 2) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28, x = Math.cos(a) * r, z = Math.sin(a) * r; if (w.getHeight(x, z) < -4 && w.getHeight(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8)) < -4) { g.player.spawnAt(x, z, 0); g.player.state = 'play'; return true; } } return false; });
  await ff(1);
  await G(() => { const W = __game.wildlife; W.sharkCd = 0; W.deepT = 30; });
  await ff(0.5);
  C.ok('swimming in deep water brings a shark', deepAt && await G(() => !!__game.wildlife.shark && __game.player.swimming));
  const shark = await G(() => { const g = __game, S = g.wildlife.shark, P = g.player.pos; g.inv.slots.fill(null); g.inv.changed(); g.inv.add('spear', 1); S.x = P.x + 2; S.z = P.z; S.st = 'charge'; S.t = 0; g.updateActions(); const a = g.actionList.find(a => a.id === 'sharkHit'); if (!a) return 'no action'; a.run(); return { st: S.st, hp: S.hp }; });
  C.ok('…a spear strike as it charges drives it off', shark.st === 'flee' && shark.hp < 3, JSON.stringify(shark));
  await G(() => { const g = __game, P = g.spawnPoint; g.player.spawnAt(P.x, P.z, 0); g.player.state = 'play'; });
  await ff(7);
  await G(() => { const g = __game, W = g.wildlife; W.roll('whale'); g.world.sky.hour = W.enc.at + 0.01; });
  let whale = false;
  for (let i = 0; i < 10 && !whale; i++) { await ff(1); whale = await G(() => !!__game.achievements.col.wild.whale); }
  C.ok('a rare day: a whale breaches offshore (Rare wildlife collection)', whale);
  C.ok('field notes record the animals met', await G(() => ['rabbit', 'scorpion', 'shark', 'whale'].every(k => __game.wildlife.seen[k])), await G(() => JSON.stringify(__game.wildlife.seen)));

  // ---- achievements and collections followed the whole adventure (normal mode)
  await ff(2.5);
  const ach = await G(() => { const A = __game.achievements; return { got: Object.keys(A.got), beasts: A.col.beasts, places: Object.keys(A.col.places), mode: __game.modes.id, mul: ['hunger', 'thirst', 'danger', 'hurt', 'price', 'sell'].map(k => __game.modes.mul(k)) }; });
  C.ok('normal mode: no challenge rules changed anything', ach.mode === 'normal' && ach.mul.every(v => v === 1), JSON.stringify(ach));
  C.ok('achievements were earned along the way', ['first_night', 'sailor', 'city_lights', 'first_settler', 'warden_slayer', 'riddle_solver', 'heart', 'tycoon'].every(id => ach.got.includes(id)), JSON.stringify(ach.got));
  C.ok('collections filled from play: scorpions, places', !!ach.beasts.scorpion && ['home', 'city', 'desert'].every(p => ach.places.includes(p)), JSON.stringify(ach));
  await G(() => { __game.ui.closeModal(); __game.journal.open('achievements'); }); await sleep(200);
  C.ok('the Achievements tab lists achievements and collections', await G(() => /Achievements \d+\/36/.test(document.querySelector('#journal').textContent) && document.querySelectorAll('#journal .ach').length === 36 && document.querySelectorAll('#journal .cent').length > 40));
  await G(() => __game.ui.closeModal());

  // ---- save and reload
  await G(() => { const g = __game, P = g.spawnPoint; g.player.spawnAt(P.x, P.z, 0); }); await ff(0.5);
  const snap = await G(() => ({ settlers: __game.settlement.list.map(s => s.id + ':' + s.job), route: __game.settlement.route, pen: __game.structures.list.find(s => s.kind === 'pen').data.animals.length, kinds: __game.structures.list.map(s => s.kind), known: __game.cooking.isKnown('omelette'), coins: __game.coins, skills: __game.skills.serialize(), research: __game.research.serialize(), anc: __game.ancients.serialize(), boss: __game.bosses.defeated, disc: __game.discoveries.serialize(), emp: __game.empire.serialize(), ach: __game.achievements.serialize(), mode: __game.modes.serialize(), wild: __game.wildlife.serialize() }));
  await G(() => __game.saveGame(false, true));
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 90000 });
  await page.click('#t-cont'); await sleep(1500); await ff(0.5);
  const snap2 = await G(() => ({ settlers: __game.settlement.list.map(s => s.id + ':' + s.job), route: __game.settlement.route, pen: __game.structures.list.find(s => s.kind === 'pen').data.animals.length, kinds: __game.structures.list.map(s => s.kind), known: __game.cooking.isKnown('omelette'), coins: __game.coins, skills: __game.skills.serialize(), research: __game.research.serialize(), anc: __game.ancients.serialize(), boss: __game.bosses.defeated, disc: __game.discoveries.serialize(), emp: __game.empire.serialize(), ach: __game.achievements.serialize(), mode: __game.modes.serialize(), wild: __game.wildlife.serialize() }));
  C.eq('save/load keeps settlers, the trade route, the pen, buildings, recipes, coins, skills, research, puzzles, bosses, maps, the company, achievements, the mode and field notes', snap2, snap);
  C.ok('settlers are back on the island after loading', await G(() => __game.people.npcs.some(n => n.id === 'bram' && n.kind === 'settler')));

  // ---- a challenge in another slot leaves this game alone
  await G(() => { __game.saveGame(false, true); __game.quitToTitle(); }); await sleep(300);
  await page.click('#t-mode'); await sleep(200);
  C.eq('the Challenges menu offers Head Start, Dream Base and seven challenges', await G(() => [...document.querySelectorAll('#modes [data-mode]')].map(b => b.dataset.mode).join()), 'headstart,dreambase,days100,nodeath,oneisland,nomad,minimal,hardcore,explorer');
  await page.click('#modes [data-mode="oneisland"]'); await sleep(200);
  await page.click('.slotcard[data-n="2"]'); await page.waitForFunction(() => __game.state === 'playing', null, { timeout: 20000 }); await ff(9);
  C.ok('One Island: sailing away is refused, the goal is on the HUD', await G(() => { const g = __game; g.known.jungle = true; g.dockRepaired = true; g.sailing.boat = { tier: 2, hp: 99, up: {}, hold: [] }; return g.modes.id === 'oneisland' && g.sailing.canSailTo('jungle') === 'modeNoSail' && /One Island/.test(g.extraStatsHTML()); }));
  await G(() => __game.saveGame(false, true));

  // ---- Head Start in slot 3: the best gear and every survivor from day one
  await G(() => __game.newGame(3, { mode: 'headstart' })); await page.waitForFunction(() => __game.state === 'playing', null, { timeout: 20000 }); await ff(9);
  await G(() => { __game.player.state = 'play'; __game.player.anim.setFull(null); });
  const hs = await G(() => { const g = __game; return { size: g.inv.size, best: ['relic_blade', 'relic_axe', 'relic_pickaxe', 'relic_armor', 'lantern', 'fine_rod'].every(id => g.inv.count(id) === 1), chest: g.chests.length && g.chests[0].slots.filter(Boolean).length, boat: g.sailing.boat.tier + ':' + Object.keys(g.sailing.boat.up).length, huts: g.structures.list.filter(s => s.kind === 'hut' && s.level === 3).length, settlers: g.settlement.list.length, city: !!g.known.city }; });
  C.eq('Head Start: big backpack with the best gear, a full chest, an upgraded clipper, 3 huts and all 10 survivors', hs, { size: 15, best: true, chest: 10, boat: '3:4', huts: 3, settlers: 10, city: true });
  await ff(30);
  C.ok('the settlers walk round the huts to their work (the fisher reaches the pier)', await G(() => { const g = __game, v = g.settlement.views.find(v => v.s.id === 'kai'), L = g.world.dock.land; return Math.hypot(v.n.pos.x - L.x, v.n.pos.z - L.z) < 2.5; }));

  // ---- Dream Base (slot 3 again): an empty backpack beside a finished, stocked base
  await G(() => __game.newGame(3, { mode: 'dreambase' })); await page.waitForFunction(() => __game.state === 'playing', null, { timeout: 20000 }); await ff(9);
  await G(() => { __game.player.state = 'play'; __game.player.anim.setFull(null); });
  const DB = `const g = __game, B = g.modes.base, c = Math.cos(B.ry), s = Math.sin(B.ry);
    const IN = (x, z) => { const dx = x - B.x, dz = z - B.z, u = dx * c - dz * s, v = dx * s + dz * c; return u > -16 && u < 16 && v > -12.5 && v < 14.5; };
    const gh = g.structures.list.filter(st => st.kind === 'greenhouse');
    return { items: g.inv.slots.filter(Boolean).length, size: g.inv.size, house: g.house && g.house.level, gh: gh.length + ':' + gh.flatMap(h => h.data.beds).filter(b => g.farming.ripe(b)).length,
      top: g.structures.list.every(st => st.level === g.structures.defs[st.kind].levels.length + 1), pieces: g.structures.list.length,
      chests: g.chests.map(ch => (ch.grand ? 'G' : 'C') + ch.slots.filter(Boolean).length).join(), fire: g.fires.map(f => f.eternal + ':' + Math.round(f.fuel)).join(), tikis: g.tikis.length,
      trees: g.world.resources.palms.filter(p => IN(p.x, p.z) && p.state !== 'cleared').length };`;
  const db = await G(new Function(DB));
  C.eq('Dream Base: an empty big backpack, a level-5 manor, 6 greenhouses ripe, 19 buildings at top level, the treasure and seed chests, an everlasting fire, 8 tikis, a cleared plot', db,
    { items: 0, size: 15, house: 5, gh: '6:12', top: true, pieces: 19, chests: 'G30,C10', fire: 'true:200', tikis: 8, trees: 0 });
  await G(() => { const g = __game; g.weather.cur = 'storm'; g.weather.left = 1e9; g.timeSkip(48); }); await ff(20);
  await G(() => __game.saveGame(true)); await G(() => __game.loadGame()); await ff(0.5);
  const db2 = await G(new Function(DB));
  C.eq('…two stormy days and a reload later the fire still burns full and nothing has grown back', [db2.fire, db2.trees, db2.pieces, db2.chests], ['true:200', 0, 19, 'G30,C10']);
  await G(() => { const g = __game; g.weather.cur = 'clear'; g.weather.left = 600; });
  await G(() => __game.loadGame(1)); await sleep(1200); await ff(0.5);
  C.ok('…and the first game is still a normal game with its achievements', await G(() => __game.modes.id === 'normal' && !!__game.achievements.got.heart && !/⚑/.test(__game.extraStatsHTML())));

  C.eq('no console errors', errors, []);
  await browser.close();
  C.finish();
})().catch(e => { console.error(e); process.exit(1); });
