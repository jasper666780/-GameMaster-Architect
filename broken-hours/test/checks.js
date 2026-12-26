// Checks for the problems the old game had: mushrooms, temple jumps, vine edges, getting stuck, the loss penalty.
const { open } = require('./lib.js'), fs = require('fs'), path = require('path');
(async () => {
  const { p, errors, close } = await open(); await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8') });
  const out = await p.evaluate(async () => {
    G.manual = true; const B = Bot, P = G.player, R = [], ok = (n, v, x = '') => R.push(`${v ? 'ok  ' : 'FAIL'} ${n} ${x}`), upTo = (id) => { const d = {}; Steps.slice(0, Steps.findIndex((s) => s.id === id)).forEach((s) => d[s.id] = true); return { ...newState(), done: d, metBoss: true }; };
    // every step can be skipped, all the way to the boss
    G.start(newState()); let stuck = null; for (let i = 0; i < 40 && Story.step.id !== 'boss'; i++) { await B.until(() => !Story.running && !G.busy(), 90); const id = Story.step.id; if (id === 'boss') break; Story.time = 200; if (Story.step.skip || Story.step.check) { if (Story.step.skip && !Story.canSkip()) { stuck = id + ' cannot be skipped'; break; } if (Story.step.skip) Story.skipStep(); else { if (id === 'hello') { P.place(3, 0, 9); } else Story.finish(); } } await B.tick(5); if (Story.step.talk && !Story.running) Story.finish(); const li = { light1: 0, bounce: 1, climb: 2 }[id]; if (li !== undefined) await B.walk(LIGHTS[li].x, LIGHTS[li].z, 1, 8); if (!(await B.until(() => Story.step.id !== id, 90))) { stuck = id; break; } } ok('every step has a way past', !stuck && Story.step.id === 'boss', stuck || '');
    await B.until(() => G.boss.active && !G.busy(), 60); G.boss.stop(); // let the boss scene finish before starting over
    // vines
    await G.start(upTo('climb')); G.enemies.forEach((e) => e.gone()); G.enemies = []; B.passive = true;
    for (const [k, v] of W.vines.entries()) {
      const tx = -v.nz, tz = v.nx; let ghost = 0, real = 0, out = 0, tops = 0; for (let a = -v.w / 2 - 1.5; a <= v.w / 2 + 1.5; a += 0.25) { P.place(v.x + tx * a + v.nx * 0.9, v.y0 + 0.02, v.z + tz * a + v.nz * 0.9); P.vineCd = 0; G.input.world = { x: -v.nx, z: -v.nz }; let held = false; for (let i = 0; i < 30; i++) { await B.tick(); held = held || !!P.vine; } if (Math.abs(a) > v.w / 2 + 0.05 && held) ghost++; if (Math.abs(a) < v.w / 2 - 0.3 && held) real++; }
      for (const s of [-1, 1]) { P.place(v.x + v.nx * 0.9, v.y0 + 0.02, v.z + v.nz * 0.9); P.vineCd = 0; G.input.world = { x: -v.nx, z: -v.nz }; for (let i = 0; i < 60; i++) await B.tick(); const y = P.p.y; G.input.world = { x: tx * s, z: tz * s }; for (let i = 0; i < 180; i++) await B.tick(); const al = (P.p.x - v.x) * tx + (P.p.z - v.z) * tz; if (!P.vine || Math.abs(al) > v.w / 2 || Math.abs(P.p.y - y) > 0.1) out++; G.input.world = { x: -v.nx, z: -v.nz }; for (let i = 0; i < 200 && !P.ground; i++) await B.tick(); if (P.ground && Math.abs(P.p.y - v.y1) < 0.2) tops++; }
      ok(`vine ${k + 1}: no invisible spots`, ghost === 0 && real > 8, `ghost ${ghost}, holds ${real}`); ok(`vine ${k + 1}: holds on at both edges, climbs over the top from each`, out === 0 && tops === 2, `slipped ${out}, topped ${tops}`);
    }
    // temple from bottom to top, jumping very early, normally and at the last moment
    for (const early of [0.75, 0.45, 0.1, 0]) { P.place(TX - 4.5, TY, TZ + 16, PI); await B.tick(30); const r = await B.temple(early); ok(`temple, jumping ${early} m before each edge`, r[1], r[0]); }
    // mushrooms, only steering, with aim up to 0.9 m off
    let up = 0; const N = 12; for (let i = 0; i < N; i++) { P.place(-11, landHeight(-11, -77), -77, PI); if (await B.bounceUp(i < 4 ? 0 : 0.9)) up++; } ok('mushrooms', up >= N - 1, `${up} of ${N} runs reached the top without pressing jump`);
    // losing with few coins never goes below zero
    B.passive = false; await G.start({ ...upTo('boss'), coins: 37 }); G.toArena(); G.boss.begin(); await B.tick(5); P.inv = 0; P.rollT = 0; P.hurt(999, 0, 0); await B.until(() => G.boss.active && !P.dead && !G.busy(), 20); ok('losing with 37 coins leaves 0, and the fight restarts', G.save.coins === 0 && G.boss.hp === G.boss.max && G.boss.phase === 0 && P.hp === P.max, `coins ${G.save.coins} boss ${G.boss.hp}`); G.boss.stop();
    // shop
    G.travel('village'); G.save.coins = 1100; Shop.open(); for (const id of ['snack', 'atk', 'atk', 'hp', 'hp', 'scarf']) Shop.buy(id); ok('shop', G.save.coins === 1100 - 30 - 150 - 300 - 200 - 400 + 0 - 0 || G.save.coins === 20, `coins left ${G.save.coins}, atk ${G.save.atk}, hp ${P.max}`); G.save.coins = 60; Shop.buy('scarf'); ok('scarf is worn', G.save.look === 'scarf'); G.ui.close();
    // a fall out of the world brings you back close by
    P.place(0, 0, 30, 0); await B.tick(10); G.input.world = { x: 0, z: 1 }; const f = P.fell; await B.until(() => P.fell > f, 20); B.stop(); await B.until(() => P.ground && !G.falling, 10); ok('falling brings you back nearby', hyp(P.p.x, P.p.z - 34) < 9, `${P.p.x.toFixed(1)}, ${P.p.z.toFixed(1)}`);
    G.store(); return R;
  });
  console.log(out.join('\n')); console.log('errors:', errors.slice(0, 4)); await close(); process.exit(out.some((l) => l.startsWith('FAIL')) || errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
