// End-to-end desktop test: plays through the whole survival loop in a real
// (software-rendered) Chromium with keyboard + mouse, asserting each rule.
// Run: node tests/desktop.test.cjs
const { launch, shot, frames, sleep } = require('./harness.cjs');
const { Checker } = require('./checker.cjs');

(async () => {
  const C = new Checker('desktop');
  const { browser, page, errors } = await launch({ viewport: { width: 1280, height: 800 } });
  const G = (fn, arg) => page.evaluate(fn, arg);
  const ff = s => G(s => __game.fastForward(s), s);
  // software GL renders a frame every few hundred ms; let slow taps count
  await G(() => { __game.input.tapMaxMs = 20000; });
  const inv = () => G(() => Object.fromEntries(__game.inv.slots.filter(Boolean).map(s => [s.id, s.count]).sort((a, b) => (a[0] === 'axe' ? -1 : b[0] === 'axe' ? 1 : a[0] < b[0] ? -1 : 1))));
  const near = (kind) => G(kind => {
    const g = __game, P = g.player.pos, r = g.world.resources;
    const list = kind === 'palm' ? r.palms.filter(p => p.state === 'alive' && p.kind === 'palm') : kind === 'pebble' ? r.pebbles.filter(p => p.active) : kind === 'pile' ? r.piles : r.carrots.filter(c => c.active);
    list.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    return list[0] && { x: list[0].x, z: list[0].z };
  }, kind);
  // press the key (E/F/G/R) bound to a given action, as a player reading the buttons would
  const pressAction = async (id) => {
    const idx = await G(id => __game.actionList.findIndex(a => a.id === id), id);
    if (idx < 0 || idx > 3) return false;
    await page.keyboard.press(['KeyE', 'KeyF', 'KeyG', 'KeyR'][idx]);
    return true;
  };
  // like pressAction, but falls back to the action bar when the action is past the 4th key
  const act = async (id) => { if (!(await pressAction(id))) await G(id => __game.doAction(id), id); };
  const tp = (x, z, yaw = Math.PI) => G(([x, z, yaw]) => { const g = __game; g.player.spawnAt(x, z, yaw); g.cam.snapBehind(yaw); g.cam.smoothTarget.set(0, 0, 0); }, [x, z, yaw]);

  // ---- loading & title
  await frames(page, 3);
  C.ok('loads to the title screen', await G(() => __game.state === 'title' && !document.getElementById('title').classList.contains('hidden')));
  C.ok('canvas is not blank', await G(() => {
    __game.render(); // read back in the same task, before the buffer is presented
    const c = document.createElement('canvas'); c.width = 64; c.height = 40;
    const x = c.getContext('2d'); x.drawImage(__game.renderer.domElement, 0, 0, 64, 40);
    const d = x.getImageData(0, 0, 64, 40).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
    return lit > 2000;
  }));
  await shot(page, '01_title');

  // ---- new game & opening
  await page.click('#t-new');
  await sleep(600);
  C.ok('new game starts the wake-up sequence', await G(() => __game.state === 'playing' && __game.player.state === 'wake'));
  await ff(1.0); await sleep(900); await frames(page, 2);
  await shot(page, '02_wake_up');
  await ff(9.5); await sleep(1500); await frames(page, 2);
  const s0 = await G(() => ({ ps: __game.player.state, yaw: __game.player.yaw, hp: __game.stats.hp, hunger: __game.stats.hunger, cine: __game.ui.hud.classList.contains('cine') }));
  C.ok('player stands up and faces inland', s0.ps === 'play' && Math.abs(Math.abs(s0.yaw) - Math.PI) < 0.1, JSON.stringify(s0));
  C.ok('starts with 3 hearts, 10 hunger, HUD shown', s0.hp === 3 && s0.hunger === 10 && !s0.cine);
  C.eq('starts with an axe in the small backpack', await inv(), { axe: 1 });
  await shot(page, '03_spawn');

  // ---- movement & camera
  const p0 = await G(() => __game.player.pos.toArray());
  await page.keyboard.down('KeyW'); await ff(2); await page.keyboard.up('KeyW');
  const p1 = await G(() => __game.player.pos.toArray());
  C.ok('W moves the player', Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > 4);
  await page.keyboard.down('KeyD'); await page.keyboard.down('ShiftLeft'); await ff(1); await page.keyboard.up('KeyD'); await page.keyboard.up('ShiftLeft');
  const p2 = await G(() => __game.player.pos.toArray());
  C.ok('D strafes right / Shift runs', Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) > 4);
  await page.keyboard.press('Space'); await ff(0.15);
  C.ok('Space jumps', await G(() => !__game.player.grounded));
  await ff(1);
  const yaw0 = await G(() => __game.cam.yaw);
  await page.mouse.move(700, 400); await page.mouse.down(); await page.mouse.move(560, 380, { steps: 6 }); await page.mouse.up();
  await ff(0.1);
  C.ok('mouse drag orbits the camera', Math.abs((await G(() => __game.cam.yaw)) - yaw0) > 0.2);
  const d0 = await G(() => __game.cam.targetDist);
  await page.mouse.wheel(0, 240); await ff(0.1);
  C.ok('mouse wheel zooms', (await G(() => __game.cam.targetDist)) > d0);
  await G(() => { __game.cam.targetDist = 7; });

  // ---- chop a palm
  const palm = await near('palm');
  await tp(palm.x, palm.z + 1.4); await ff(0.3);
  C.ok('chop action offered next to a palm', await G(() => __game.actionList[0] && __game.actionList[0].id === 'chop'));
  for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyE'); await ff(0.8); if (i === 1) { await frames(page, 2); await shot(page, '04_chopping'); } }
  await ff(2.6);
  const drops = await G(() => __game.drops.list.map(d => d.id).sort());
  C.eq('felled palm drops 3 wood + 1 coconut + 1 fiber', drops, ['coconut', 'fiber', 'wood', 'wood', 'wood']);
  C.ok('axe lost 4 durability', await G(() => __game.inv.slots[0].dur === 96));
  await G(() => { __game.cam.targetDist = 11; __game.cam.pitch = 0.62; }); await ff(0.6); await frames(page, 2);
  await shot(page, '05_drops');
  // click a drop with the mouse: walk there and pick it up
  const scr = await G(() => { const g = __game, d = g.drops.list.find(x => x.id === 'wood'); const v = new g.camera.position.constructor(d.x, d.y + 0.2, d.z).project(g.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await page.mouse.click(scr[0], scr[1]);
  await ff(0.05);
  C.ok('clicking a drop walks to it', await G(() => !!__game.auto || __game.pending));
  await ff(4);
  for (let k = 0; k < 6; k++) {
    const left = await G(() => { const g = __game, d = g.drops.list[0]; if (!d) return 0; g.player.spawnAt(d.x + 0.8, d.z, -Math.PI / 2); return 1; });
    if (!left) break;
    await ff(0.2); await page.keyboard.press('KeyE'); await ff(0.8);
  }
  C.eq('drops picked up (click / E)', await inv(), { axe: 1, coconut: 1, fiber: 1, wood: 3 });
  C.ok('drops must be picked up manually (none auto-collected)', drops.length === 5);
  // the expansion's palm fiber is checked above; drop it so the rest of the run keeps the original 10-slot budget
  await G(() => { __game.inv.remove('fiber', 1); });

  // ---- stones on the beach
  for (let k = 0; k < 3; k++) { const p = await near('pebble'); await tp(p.x + 0.9, p.z, -Math.PI / 2); await ff(0.2); await page.keyboard.press('KeyE'); await ff(0.8); }
  C.ok('beach stones picked up', (await inv()).stone === 3);

  // ---- crafting
  await page.keyboard.press('KeyC'); await frames(page, 2);
  C.ok('C opens the craft panel', await G(() => __game.ui.modal === 'craft' && __game.paused));
  C.ok('craft panel has Tools / Weapons / Survival / Gear / Materials / Build tabs', (await G(() => [...document.querySelectorAll('#craft [data-tab]')].map(b => b.dataset.tab).join(','))) === 'tools,weapons,survival,gear,materials,build');
  await shot(page, '06_craft');
  await page.click('#craft [data-tab="tools"]');
  await page.click('[data-r="shovel"]');
  await page.keyboard.press('Escape'); await frames(page, 2);
  const i2 = await inv();
  C.ok('shovel = 2 stone + 1 wood', i2.shovel === 1 && i2.stone === 1 && i2.wood === 2, JSON.stringify(i2));
  C.ok('closing the panel resumes the game', await G(() => !__game.paused && __game.ui.modal === null));

  // ---- dig a stone pile
  const pile = await near('pile');
  await tp(pile.x, pile.z + 1.9); await ff(0.3);
  C.ok('dig action offered at a stone pile', await G(() => __game.actionList[0] && __game.actionList[0].id === 'dig'));
  const dig0 = await G(() => ({ st: __game.inv.count('stone'), digs: __game.world.resources.piles.reduce((n, p) => n + p.digs, 0) }));
  for (let i = 0; i < 12; i++) {
    if (await G(() => __game.world.resources.piles.reduce((n, p) => n + p.digs, 0)) - dig0.digs >= 8) break;
    await pressAction('dig'); await ff(0.9);
  }
  const i3 = await inv();
  const dig1 = await G(() => ({ st: __game.inv.count('stone'), digs: __game.world.resources.piles.reduce((n, p) => n + p.digs, 0) }));
  C.ok('each dig gives 2 stones', dig1.digs - dig0.digs === 8 && dig1.st - dig0.st === 2 * (dig1.digs - dig0.digs), JSON.stringify({ dig0, dig1 }));
  C.ok('digging yields iron (guaranteed within 7 digs)', (i3.iron || 0) >= 1);
  await frames(page, 2); await shot(page, '07_digging');

  // ---- eating & hunger
  await G(() => { __game.stats.hunger = 8; __game.stats.hp = 2; });
  const coSlot = await G(() => __game.inv.slots.findIndex(s => s && s.id === 'coconut'));
  await page.keyboard.press('Digit' + (coSlot + 1)); await ff(0.2);
  C.ok('coconut: +0.5 hunger and +0.5 hp', await G(() => __game.stats.hunger === 8.5 && __game.stats.hp === 2.5));
  await G(() => { __game.stats.steps = 398; });
  await page.keyboard.down('KeyS'); await ff(1); await page.keyboard.up('KeyS');
  C.ok('400 steps cost 1 hunger', await G(() => __game.stats.hunger === 7.5));
  await G(() => { __game.stats.hunger = 0; __game.stats.hp = 2; __game.starveT = 0; });
  await ff(2.1);
  C.ok('starving: -0.25 hearts every 2 s', await G(() => __game.stats.hp === 1.75));
  await G(() => { __game.stats.hunger = 10; __game.stats.hp = 3; });

  // ---- campfire
  await G(() => { __game.inv.add('wood', 12); __game.inv.add('raw_meat', 2); });
  await tp(8, 40);
  await page.keyboard.press('KeyC'); await page.click('#craft [data-tab="build"]'); await page.click('[data-r="campfire"]'); await ff(0.4);
  C.ok('campfire enters placement mode', await G(() => __game.placing === 'campfire'));
  let fv = await G(() => __game.placer.valid);
  for (let i = 0; i < 16 && !fv; i++) { await tp(8 + Math.cos(i) * (2 + i), 40 + Math.sin(i) * (2 + i), Math.PI + i); await ff(0.1); fv = await G(() => __game.placer.valid); }
  await frames(page, 2); await shot(page, '08_place_campfire');
  await page.keyboard.press('KeyE'); await ff(0.3);
  C.ok('campfire built for 5 wood, burning 50 s', await G(() => __game.fires.length === 1 && Math.abs(__game.fires[0].fuel - 50) < 1));
  await G(() => { const g = __game, f = g.fires[0]; g.player.spawnAt(f.x, f.z + 1.6, Math.PI); }); await ff(0.2);
  await page.keyboard.press('KeyE'); await ff(0.6);
  C.ok('campfire cooks raw meat instantly', (await inv()).cooked_meat === 2);
  const fuel0 = await G(() => __game.fires[0].fuel);
  await page.keyboard.press('KeyE'); await ff(0.1);
  C.ok('adding wood: +10 s', Math.abs((await G(() => __game.fires[0].fuel)) - fuel0 - 10 + 0.1) < 0.3);
  await G(() => { const f = __game.fires[0]; for (let i = 0; i < 30; i++) f.addWood(); });
  C.ok('campfire holds at most 20 wood (200 s)', await G(() => __game.fires[0].fuel <= 200.01 && __game.fires[0].wood === 20));

  // ---- house
  await G(() => { __game.inv.add('stone', 20); __game.inv.add('iron', 10); __game.inv.add('wood', 20); });
  await tp(-14, 30);
  await page.keyboard.press('KeyC'); await page.click('#craft [data-tab="build"]'); await page.click('[data-r="house"]'); await ff(0.2);
  let valid = await G(() => __game.placer.valid);
  for (let i = 0; i < 16 && !valid; i++) { await tp(-14 + Math.cos(i) * (5 + i), 30 + Math.sin(i) * (5 + i), Math.PI + i); await ff(0.1); valid = await G(() => __game.placer.valid); }
  C.ok('found a valid house spot', valid);
  await ff(0.8); await frames(page, 2); await shot(page, '09_place_house');
  await page.click('#pl-ok'); await ff(0.4);
  C.ok('house built (10 stone + 3 iron + 10 wood)', await G(() => !!__game.house && __game.house.level === 1));
  await G(() => { const g = __game, h = g.house, d = h.doorWorld(2.2), c = h.toWorld(0, 0); const yaw = Math.atan2(c.x - d.x, c.z - d.z); g.player.spawnAt(d.x, d.z, yaw); g.cam.snapBehind(yaw); });
  await ff(0.3); await frames(page, 2); await shot(page, '10_house');
  await page.keyboard.down('KeyW'); await ff(1.6); await page.keyboard.up('KeyW'); await ff(0.5);
  C.ok('walk in through the door', await G(() => __game.inside && __game.house.model.roof.visible === false));
  await frames(page, 2); await shot(page, '11_inside_house');
  const up = await G(() => __game.actionList.find(a => a.id === 'upgrade'));
  C.ok('upgrade offered inside', !!up);
  await G(() => __game.doAction('upgrade')); await ff(0.2);
  C.ok('upgrade to level 2: max hp 3.5', await G(() => __game.house.level === 2 && __game.stats.maxHp === 3.5));
  for (let i = 0; i < 3; i++) { await G(() => { __game.inv.add('stone', 5); __game.inv.add('wood', 5); __game.inv.add('iron', 1); __game.doAction('upgrade'); }); await ff(0.1); }
  C.ok('level 5 house: 5 hearts', await G(() => __game.house.level === 5 && __game.stats.maxHp === 5));

  // ---- night, safety, sleep
  await G(() => { __game.world.sky.hour = 19.97; }); await ff(1);
  C.ok('night spawns wolves and boars', await G(() => __game.animals.list.filter(a => a.def.hostile && !a.dead).length >= 4));
  await G(() => { const g = __game, P = g.player.pos; g.stats.hp = g.stats.maxHp; const w = g.animals.list.find(a => a.species === 'wolf'); w.pos.set(P.x + 3, P.y, P.z + 4); });
  await ff(5);
  C.ok('safe from wolves inside the house', await G(() => __game.stats.hp === __game.stats.maxHp));
  await frames(page, 3); await shot(page, '12_night_house');
  await G(() => { __game.stats.hp = 2; });
  await page.keyboard.press('KeyE');
  await sleep(4200); await ff(0.3);
  C.ok('sleeping skips to 6:00 next day and restores health', await G(() => __game.world.sky.day === 2 && __game.world.sky.hour < 6.5 && __game.stats.hp === __game.stats.maxHp));

  // ---- combat at night outside
  await G(() => { const g = __game; g.world.sky.hour = 21; g.player.spawnAt(12, 28, Math.PI); g.cam.snapBehind(Math.PI); g.invuln = 0; g.stats.hp = g.stats.maxHp; for (const f of g.fires) f.fuel = 0; g.animals.list.filter(a => a.def.hostile).forEach(a => a.pos.set(-70, 0, -40)); });
  await ff(1.2);
  await G(() => { const g = __game, P = g.player.pos; window.__w = g.animals.add('wolf', P.x + 1, P.z - 6); });
  let killed = false, bitten = false;
  for (let i = 0; i < 40 && !killed; i++) {
    const r = await G(() => ({ dead: __w.dead, hp: __game.stats.hp, max: __game.stats.maxHp, a: __game.actionList.map(x => x.id) }));
    if (r.hp < r.max) bitten = true;
    if (r.dead) { killed = true; break; }
    if (r.a.includes('attack')) await page.keyboard.press('KeyE');
    await ff(0.5);
    if (i === 1) { await frames(page, 2); await shot(page, '13_wolf_fight'); }
  }
  C.ok('wolves attack the player at night', bitten);
  await ff(2.5);
  C.ok('axe kills a wolf (1 heart, 0.5 per hit) and it drops raw meat', killed && await G(() => __game.drops.list.some(d => d.id === 'raw_meat')));

  // ---- taming: rabbit & dog (daytime)
  await G(() => { const g = __game; g.world.sky.hour = 9; g.inv.add('carrot', 3); g.inv.add('cooked_meat', 3); }); await ff(1.5);
  await G(() => { const g = __game; const r = g.animals.list.find(a => a.species === 'rabbit' && !a.hidden && !a.dead); window.__r = r; r.state = 'idle'; r.timer = 20; r.speed = 0; g.player.spawnAt(r.pos.x, r.pos.z + 1.6, Math.PI); });
  await ff(0.2); await pressAction('tame'); await ff(0.7);
  C.ok('3 carrots tame a rabbit', await G(() => __r.tamed && !__game.inv.slots.some(s => s && s.id === 'carrot')));
  await pressAction('findCarrots');
  for (let i = 0; i < 15 && (await G(() => __r.mode)) !== 'found'; i++) await ff(1); // a carrot can be up to 50 m away
  const rm = await G(() => [__r.mode, __r.carrot ? Math.hypot(__r.carrot.x - __r.pos.x, __r.carrot.z - __r.pos.z) : 99]);
  C.ok('tamed rabbit finds a carrot within 50 m and waits beside it', rm[0] === 'found' && rm[1] < 1.5, JSON.stringify(rm));
  await G(() => { const g = __game, r = __r; g.player.spawnAt(r.pos.x + 5, r.pos.z + 5, Math.atan2(-5, -5)); g.cam.snapBehind(Math.atan2(-5, -5)); });
  await ff(0.4); await frames(page, 2); await shot(page, '14_rabbit_found_carrot');
  C.ok('carrot icon shown above the rabbit', await G(() => __r.icon.visible));
  await G(() => { const g = __game; const d = g.animals.list.find(a => a.species === 'dog' && !a.tamed && !a.hidden && !a.dead); window.__d = d; });
  for (let i = 0; i < 3; i++) { await G(() => { const g = __game, d = __d; d.speed = 0; d.state = 'idle'; d.timer = 20; g.player.spawnAt(d.pos.x, d.pos.z + 1.6, Math.PI); }); await ff(0.15); await pressAction('feed'); await ff(0.9); }
  C.ok('3 cooked meat tame a dog', await G(() => __d.tamed));
  await ff(2); await frames(page, 2); await shot(page, '15_pets');

  // ---- upgrade: tools, mining, foraging, exploration, storage, cooking, fishing, swimming
  await G(() => { const g = __game; g.world.sky.hour = 10; g.checkNight(); for (const a of g.animals.list) if (a.def.hostile) a.hidden = true; g.stats.hp = g.stats.maxHp; g.stats.hunger = 10; });
  // make room: keep the tools and building materials, then craft the big backpack
  await G(() => { const i = __game.inv; i.slots = i.slots.map(s => s && ['axe', 'shovel', 'wood', 'stone', 'iron'].includes(s.id) ? s : null); i.changed(); i.add('hide', 3); i.add('wood', 12); i.add('stone', 12); i.add('iron', 4); i.add('coconut', 2); });
  await page.keyboard.press('KeyC'); await page.click('#craft [data-tab="survival"]'); await page.click('[data-r="bigpack"]');
  C.ok('big backpack crafted: 15 slots', await G(() => __game.inv.size === 15 && __game.inv.slots.length === 15));
  await page.click('#craft [data-tab="tools"]'); await page.click('[data-r="pickaxe"]');
  await page.click('[data-r="torch"]');
  await page.click('#craft [data-tab="weapons"]'); await page.click('[data-r="spear"]');
  await page.keyboard.press('Escape');
  C.ok('pickaxe, torch and spear crafted from the tabs', await G(() => ['pickaxe', 'torch', 'spear'].every(id => __game.inv.count(id) === 1)));
  // mine a boulder
  const bd = await G(() => { const g = __game, P = g.player.pos; const l = g.world.resources.boulders.filter(b => b.state === 'whole').sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); return { x: l[0].x, z: l[0].z, s: l[0].s, i: l[0].id }; });
  await tp(bd.x, bd.z + 1.9 * bd.s + 0.3); await ff(0.3);
  C.ok('mine action offered at a boulder with a pickaxe', await G(() => __game.actionList.some(a => a.id === 'mine')));
  const st0 = await G(() => __game.inv.count('stone'));
  for (let i = 0; i < 8; i++) { if (!(await G(() => __game.actionList.some(a => a.id === 'mine')))) break; await act('mine'); await ff(1.0); if (i === 1) { await frames(page, 2); await shot(page, '16a_mining'); } }
  C.ok('boulder breaks into rubble and gives stone', await G(i => __game.world.resources.boulders[i].state === 'rubble', bd.i) && (await G(() => __game.inv.count('stone'))) > st0);
  // forage berries
  const fo = await G(() => { const g = __game, P = g.player.pos; const l = g.world.resources.forage.filter(f => f.kind === 'berry' && f.active).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); return { x: l[0].x, z: l[0].z }; });
  await tp(fo.x, fo.z + 1.3); await ff(0.3);
  await act('gather'); await ff(1.0);
  C.ok('berry bush can be picked', await G(() => __game.inv.count('berries') > 0));
  // landmark discovery + treasure cache
  const cache = await G(() => { const c = __game.world.landmarks.caches.find(c => c.id === 'ruins'); return { x: c.x, z: c.z }; });
  await tp(cache.x, cache.z + 1.5); await ff(0.8);
  C.ok('walking into the ruins discovers a landmark', await G(() => __game.world.landmarks.list.find(l => l.id === 'ruins').discovered));
  await frames(page, 2); await shot(page, '16b_discovery');
  await act('cache'); await ff(2.5);
  C.ok('treasure cache opens and gives its rewards', await G(() => __game.world.landmarks.caches.find(c => c.id === 'ruins').opened));
  // storage chest
  await G(() => { const g = __game, s = g.spawnPoint; g.inv.add('wood', 8); g.player.spawnAt(s.x - 6, s.z - 12, Math.PI); });
  await ff(0.3);
  await G(() => __game.startPlacing('chest')); await ff(0.2);
  let cv = await G(() => __game.placer.valid);
  for (let i = 0; i < 12 && !cv; i++) { await G(() => { __game.player.yaw += 0.6; }); await ff(0.1); cv = await G(() => __game.placer.valid); }
  await G(() => __game.placeConfirm()); await ff(0.3);
  C.ok('storage chest built', await G(() => __game.chests.length === 1));
  await G(() => { const g = __game, c = g.chests[0]; g.player.spawnAt(c.x, c.z + 1.4, Math.PI); }); await ff(0.3);
  await act('chest'); await ff(0.6); await frames(page, 1);
  C.ok('chest opens its panel', await G(() => __game.ui.modal === 'chest'));
  const stoneSlot = await G(() => __game.inv.slots.findIndex(s => s && s.id === 'stone'));
  const stoneBefore = await G(() => __game.inv.count('stone'));
  await page.click(`#chest .packgrid [data-p="${stoneSlot}"]`);
  await frames(page, 1); await shot(page, '16c_chest');
  C.ok('items move into the chest', await G(n => __game.chests[0].slots.some(s => s && s.id === 'stone') && __game.inv.count('stone') < n, stoneBefore));
  await page.keyboard.press('Escape');
  // cooking pot + stew on the campfire
  await G(() => { const g = __game, f = g.fires[0]; f.fuel = 100; g.inv.add('iron', 1); g.inv.add('stone', 2); g.inv.add('raw_meat', 1); g.inv.add('carrot', 1); g.player.spawnAt(f.x, f.z + 1.6, Math.PI); });
  await ff(0.3);
  await G(() => __game.doAction('pot')); await ff(0.6);
  C.ok('a cooking pot hangs over the fire (1 iron + 2 stone)', await G(() => __game.fires[0].pot));
  const stewId = await G(() => (__game.actionList.find(a => a.id.startsWith('stew_')) || {}).id);
  await G(id => __game.doAction(id), stewId); await ff(1.2);
  C.ok('stew cooked in the pot', await G(() => __game.inv.count('stew') === 1));
  await frames(page, 2); await shot(page, '16d_pot');
  // spear fishing from the shore
  const fish = await G(() => { const g = __game, P = g.player.pos; const l = g.world.life.fish.filter(f => f.alive).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); return { x: l[0].x, z: l[0].z }; });
  await G(f => { const g = __game; let best = null; for (let a = 0; a < 6.28; a += 0.2) for (let r = 1.5; r < 3.2; r += 0.3) { const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; const h = g.world.getHeight(x, z); if (h > -0.6 && (!best || h < best.h)) best = { x, z, h }; } g.player.spawnAt(best.x, best.z, Math.atan2(f.x - best.x, f.z - best.z)); }, fish);
  await ff(0.4);
  let fished = 0;
  for (let i = 0; i < 8 && !fished; i++) { if (await G(() => __game.actionList.some(a => a.id === 'fish'))) { await act('fish'); await ff(1.2); } else await ff(0.6); fished = await G(() => __game.inv.count('raw_fish')); }
  C.ok('a spear catches fish in the shallows', fished >= 1);
  // swimming
  const deep = await G(() => { const g = __game, s = g.spawnPoint; for (let r = 5; r < 80; r += 1) for (let a = 0; a < 6.28; a += 0.1) { const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (g.world.getHeight(x, z) < -1.8) return { x, z }; } });
  await tp(deep.x, deep.z); await ff(1.2);
  C.ok('deep water: the player swims and tool actions are hidden', await G(() => __game.player.swimming && __game.actionList.length === 0));
  await frames(page, 2); await shot(page, '16e_swimming');
  // torch keeps a wolf at bay at night
  await G(() => { const g = __game, s = g.spawnPoint; g.player.spawnAt(s.x, s.z, Math.PI); g.world.sky.hour = 21; g.checkNight(); g.animals.list.filter(a => a.def.hostile).forEach(a => { a.hidden = true; a.leaving = true; }); for (const f of g.fires) f.fuel = 0; g.stats.hp = g.stats.maxHp; if (g.needs) { g.needs.thirst = 10; g.needs.wet = 0; g.needs.ail = {}; } g.invuln = 0; g.equip(g.inv.findSlot('torch')); });
  await ff(0.5);
  await G(() => { const g = __game, P = g.player.pos; if (g.animals.tamedDog) g.animals.tamedDog.hidden = true; window.__tw = g.animals.add('wolf', P.x + 6, P.z - 3); });
  await ff(5);
  C.ok('holding a lit torch: the wolf circles but never bites', await G(() => __game.stats.hp === __game.stats.maxHp && __tw.atk === 'stalk' && Math.hypot(__tw.pos.x - __game.player.pos.x, __tw.pos.z - __game.player.pos.z) > 3.5));
  await frames(page, 2); await shot(page, '16f_torch_wolf');
  await G(() => { __game.equip(-1); }); 
  let tb = false; for (let i = 0; i < 12 && !tb; i++) { await ff(0.5); tb = await G(() => __game.stats.hp < __game.stats.maxHp); }
  C.ok('without the torch the wolf lunges and bites', tb);
  // boars telegraph, then charge
  await G(() => { const g = __game, P = g.player.pos; __tw.hidden = true; __tw.leaving = true; g.stats.hp = g.stats.maxHp; g.invuln = 0; window.__bo = g.animals.add('boar', P.x - 9, P.z + 2); });
  const seen = new Set(); for (let i = 0; i < 14; i++) { await ff(0.3); seen.add(await G(() => __bo.atk)); }
  C.ok('boar paws the ground, then charges', seen.has('telegraph') && seen.has('charge'), [...seen].join(','));
  // armour softens hits
  await G(() => { const g = __game; __bo.hidden = true; __bo.leaving = true; g.inv.add('armor', 1); g.stats.hp = 3; g.invuln = 0; g.damagePlayer(1, 'test'); });
  C.ok('hide armour blocks part of a 1-heart hit', await G(() => __game.stats.hp === 2.25));
  await G(() => { const g = __game; g.world.sky.hour = 9; g.checkNight(); g.stats.hp = g.stats.maxHp; if (g.animals.tamedDog) g.animals.tamedDog.hidden = false; });
  await ff(1);

  // ---- death & respawn
  await G(() => { const g = __game; g.invuln = 0; g.stats.hp = 0.5; g.inv.add('stone', 1); }); const invBefore = await inv();
  await G(() => __game.damagePlayer(0.5, 'starve'));
  await sleep(2300); await frames(page, 2);
  C.ok('death shows the faint screen', await G(() => __game.ui.modal === 'death'));
  await shot(page, '16_death');
  await page.click('#d-ok'); await sleep(1800); await ff(0.3);
  const resp = await G(() => ({ st: __game.state, hp: __game.stats.hp, max: __game.stats.maxHp, d: Math.hypot(__game.player.pos.x - __game.spawnPoint.x, __game.player.pos.z - __game.spawnPoint.z) }));
  C.ok('respawn on the beach with full health', resp.st === 'playing' && resp.hp === resp.max && resp.d < 1, JSON.stringify(resp));
  C.eq('items kept after death', await inv(), invBefore);

  // ---- menus
  await page.keyboard.press('Escape'); await frames(page, 1);
  C.ok('Esc opens the pause menu', await G(() => __game.ui.modal === 'pause' && __game.paused));
  await shot(page, '17_pause');
  await page.click('#p-set'); await frames(page, 1);
  await shot(page, '18_settings');
  await page.click('#s-lang button[data-v="zh"]'); await frames(page, 1);
  C.ok('language switches to Chinese', await G(() => document.querySelector('#settings h2 span').textContent === '设置'));
  await page.click('.seg[data-k="quality"] button[data-v="low"]');
  C.ok('graphics quality applies (low: no reflections, no grass)', await G(() => !__game.world.water.enabled && !__game.world.vegetation.grass.visible));
  await page.click('.seg[data-k="quality"] button[data-v="high"]');
  await page.click('#s-back'); await page.click('#p-how'); await frames(page, 1);
  await shot(page, '19_how_to_play');
  await page.click('#h-back'); await page.click('#p-res');
  await page.keyboard.press('KeyM'); await frames(page, 1);
  C.ok('M opens the island map', await G(() => __game.ui.modal === 'bigmap'));
  await shot(page, '20_map');
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyB'); await frames(page, 1);
  C.ok('B opens the backpack', await G(() => __game.ui.modal === 'bag'));
  await page.click('#bag .slot[data-i="0"]'); await frames(page, 1);
  await shot(page, '21_backpack');
  await page.keyboard.press('Escape');

  // ---- save & load (real reload)
  const snap = await G(() => ({ inv: __game.inv.serialize().map(s => s && Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'age'))), aged: __game.inv.serialize().filter(s => s && s.age != null).length, day: __game.world.sky.day, house: __game.house && __game.house.level, fires: __game.fires.length, dog: !!__game.animals.tamedDog, rabbit: !!__game.animals.tamedRabbit }));
  await page.keyboard.press('Escape'); await page.click('#p-save'); await page.click('.slotcard[data-n="1"]'); await frames(page, 1);
  C.ok('saving through the slot picker returns to the pause menu', await G(() => __game.ui.modal === 'pause' && !!__game.saveInfo(1)));
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 90000 });
  await G(() => { __game.input.tapMaxMs = 20000; });
  C.ok('title offers Continue after saving', await page.locator('#t-cont').count() === 1);
  await page.click('#t-cont'); await sleep(1500); await ff(0.3);
  const snap2 = await G(() => ({ inv: __game.inv.serialize().map(s => s && Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'age'))), aged: __game.inv.serialize().filter(s => s && s.age != null).length, day: __game.world.sky.day, house: __game.house && __game.house.level, fires: __game.fires.length, dog: !!__game.animals.tamedDog, rabbit: !!__game.animals.tamedRabbit }));
  C.eq('save/load restores backpack (with food freshness), day, house, fires and pets', snap2, snap);
  await frames(page, 2); await shot(page, '22_after_load');

  C.eq('no console errors', errors, []);
  await browser.close();
  C.finish();
})().catch(e => { console.error(e); process.exit(1); });
