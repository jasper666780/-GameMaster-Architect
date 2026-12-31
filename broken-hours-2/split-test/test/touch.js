// Four real fingers at once: both sticks and both sets of buttons, in both ways of sitting.
(async () => {
  const p = await require('./lib').open(), st = () => p.evaluate(() => G.heroes.map((h) => ({ x: h.p.x, y: h.p.y, z: h.p.z, g: h.ground, roll: h.rollT, ix: h.in.x, iy: h.in.y })));
  for (const sit of ['side', 'face']) {
    await p.evaluate((s) => G.start(s), sit); await p.go(5); const a = await st(), F = sit === 'face';
    const o = F ? [[150, 700], [1030, 120]] : [[150, 700], [740, 700]]; await p.down(1, ...o[0]); await p.down(2, ...o[1]); await p.move(1, o[0][0], o[0][1] - 60); await p.move(2, o[1][0], o[1][1] + (F ? 60 : -60)); await p.go(20); const b = await st();
    p.check(sit + ': both sticks push forward', b.every((h) => h.iy > 0.95 && Math.abs(h.ix) < 0.1), JSON.stringify(b.map((h) => [h.ix, h.iy]))); p.check(sit + ': both run', b.every((h, i) => h.z - a[i].z > 1));
    await p.down(3, ...await p.btn(0, 'jump')); await p.down(4, ...await p.btn(1, 'roll')); await p.go(8); const c = await st(); p.check(sit + ': one jumps while the other rolls, four fingers down', !c[0].g && c[1].roll > 0 && c[0].roll === 0 && c.every((h) => h.iy > 0.95));
    await p.up(3); await p.up(4); await p.go(60); await p.move(1, o[0][0] + 60, o[0][1]); await p.go(3); const d = await st(); p.check(sit + ': turning one stick leaves the other alone', d[0].ix > 0.95 && d[1].iy > 0.95, JSON.stringify(d)); await p.up(1); await p.up(2); await p.go(3); const e = await st(); p.check(sit + ': letting go stops both', e.every((h) => !h.ix && !h.iy));
    // TEAM: one press waits, two presses go
    await p.evaluate(() => { const l = Field.lumps[0]; G.heroes[0].p.set(l.x - 3.5, l.y, l.z); G.heroes[1].p.set(l.x - 3.5, l.y, l.z - 2); for (const b of Field.blobs) b.gone = 5; }); await p.go(70); if (F || true) await p.screenshot({ path: process.env.SHOT ? process.env.SHOT + sit + '.png' : '/dev/null', type: 'png' }).catch(() => {});
    await p.down(5, ...await p.btn(0, 'team')); await p.go(10); p.check(sit + ': one TEAM press waits for the friend', await p.evaluate(() => !G.team && /press TEAM/.test(document.querySelector('#h0 .goal').textContent) && /is ready/.test(document.querySelector('#h1 .goal').textContent)));
    await p.down(6, ...await p.btn(1, 'team')); await p.go(5); p.check(sit + ': two presses start the TEAM move', await p.evaluate(() => !!G.team)); await p.up(5); await p.up(6); await p.go(90); p.check(sit + ': the lump breaks and the friend inside is free', await p.evaluate(() => Field.lumps[0].done && Field.lumps[0].pal.root.visible && !G.team));
  }
  await p.done();
})();
