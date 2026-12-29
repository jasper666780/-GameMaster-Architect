'use strict';
// Midnight Mode: the clock in the village, the super hard worlds behind it, how fast you were and what you won.
// save.mid = { met, 1: { best, medal, won, on, t, cp, skip, open } }. `on` means a run is not finished yet, so you can carry on from checkpoint cp.
const MIDS = [
  { n: 1, id: 'mwoods', name: 'The Midnight Woods', old: 'The Whispering Woods', gold: 390, silver: 570, look: 'mcape', prize: 'Midnight cape' },
  { n: 2, old: 'The Lost Wilds' }, { n: 3, old: 'The Frozen Hours' }, { n: 4, old: 'The Forgotten Sands' }, { n: 5, old: 'The Broken Future' }, { n: 6, old: 'The Hidden Laboratory' }, { n: 7, old: 'The Hour Before Dawn' },
], MEDALS = ['', 'bronze', 'silver', 'gold'], MCLOCK = { x: 16.4, z: 0.6, yaw: PI - 0.8, at(lx, lz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.x + lx * c + lz * s, this.z - lx * s + lz * c]; } }; // `at`: a spot measured from the clock. Its face looks along -z
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const Mid = {
  time: 0, moved: false, sel: 1,
  get def() { return MIDS.find((m) => m.id === G.world); }, // the midnight world you are in, if any
  get run() { const m = this.def; return m ? this.of(m.n) : null; },
  of(n) { const s = G.save; s.mid ||= {}; return s.mid[n] ||= { best: 0, medal: 0, won: false, on: false, t: 0, cp: null, skip: false, open: false }; },
  clock() { const r = G.save && G.save.mid && this.run; return r && G.mode !== 'title' && !G.scene_ ? mmss(r.t) : ''; },
  rank(m, r) { return r.skip ? 1 : r.t <= m.gold ? 3 : r.t <= m.silver ? 2 : 1; },

  // ---------- the clock in the village ----------
  buildClock() {
    const w = W, g = this.g = new T.Group(), { x, z } = MCLOCK, y = landHeight(x, z), b = new Builder(12), c = new Builder(13); { const q = MCLOCK.at(0, -1.7); this.p = { x: q[0], y, z: q[1] }; }
    b.add('drum', '#3c2f66', 0, 0.2, 0, 2.3, 0.5, 2.3, 0, 0, 0, 0.1).add('box', '#4a3a7c', 0, 2.5, 0, 1.9, 4.4, 1.5, 0, 0, 0, 0.1).add('box', '#5c4a94', 0, 0.8, 0, 2.4, 0.8, 2, 0, 0, 0, 0.1).add('drum', '#5c4a94', 0, 5.8, 0, 1.75, 1.1, 1.75, PI / 2, 0, 0, 0.08).add('spike', '#6d58b0', 0, 8.1, 0, 1.6, 2, 1.3, 0, PI / 4).add('box', '#2a2050', 0, 2.5, -0.72, 1.1, 2.9, 0.14); for (const s of [-1, 1]) b.add('spike', '#6d58b0', s * 1.25, 7.2, 0, 0.35, 1.3, 0.35, 0, PI / 4).add('box', '#4a3a7c', s * 1.2, 4.6, 0, 0.5, 0.35, 1.6);
    c.add('drum', '#e8dcff', 0, 5.8, -0.58, 1.45, 0.08, 1.45, PI / 2, 0, 0, 0.03).add('ring', '#ffd75e', 0, 5.8, -0.62, 1.5, 1.5, 0.5).add('octa', '#c98bff', 0, 9.3, 0, 0.24, 0.42, 0.24); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.add('box', i % 3 ? '#8a6ad0' : '#4a2f94', Math.sin(a) * 1.2, 5.8 + Math.cos(a) * 1.2, -0.66, 0.1, i % 3 ? 0.18 : 0.32, 0.06, 0, 0, -a); } c.add('box', '#2a1a5c', 0, 6.25, -0.7, 0.12, 0.95, 0.05).add('box', '#2a1a5c', -0.09, 6.05, -0.69, 0.17, 0.6, 0.05, 0, 0, 0.35);
    this.bob = new T.Group(); this.bob.position.set(0, 3.8, -0.84); this.bob.add(new Builder(1).add('box', '#ffd75e', 0, -0.9, 0, 0.07, 1.7, 0.05).add('drum', '#ffd75e', 0, -1.85, 0, 0.3, 0.08, 0.3, PI / 2).mesh(MAT.glow, false)); const h = halo(0x9a5cff, 11, 0.6), h2 = halo(0xc9a0ff, 5, 0.6); h.position.y = 5.8; h2.position.set(0, 5.8, -1); this.kid = makeCritter(CAST.littlenight); this.kid.root.position.set(2.5, 0, -1.1); this.kid.root.rotation.y = PI + 0.35; this.kid.root.scale.setScalar(1.05);
    g.add(b.mesh(), c.mesh(MAT.glow, false), this.bob, h, h2, this.kid.root); g.position.set(x, y, z); g.rotation.y = MCLOCK.yaw; w.scene.add(g); this.solids = [w.cyl(x, z, 2.1, y - 1, y + 9, { off: true }), w.cyl(...MCLOCK.at(2.5, -1.1), 0.5, y - 1, y + 1.4, { off: true, thin: true })];
  },
  home(d) { // called when the Whispering Woods are set up
    if (!d.won7) { if (this.g) { this.g.visible = false; this.solids.forEach((s) => { s.off = true; }); } return; } if (!this.g) this.buildClock(); this.g.visible = true; this.solids.forEach((s) => { s.off = false; });
  },
  woods() { if (!this.g || !G.save.done.won7) return; const show = !Ending.on; if (this.g.visible !== show) { this.g.visible = show; this.solids.forEach((s) => { s.off = !show; }); } if (!show) return; const t = G.t; this.bob.rotation.z = Math.sin(t * 3) * 0.28; this.kid.root.position.y = Math.abs(Math.sin(t * 1.6)) * 0.1; if (G.near(this.p, 18) && Math.random() < 0.2) Fx.burst(this.p.x + (Math.random() - 0.5) * 4, this.p.y + Math.random() * 5, this.p.z + (Math.random() - 0.5) * 4, { n: 1, c: ['#c98bff', '#7f8cff', '#ffe9a8'], up: 1, speed: 0.4, g: -0.3, life: 2, size: 0.16 });},
  uses(c) { if (this.g && this.g.visible) c(this.p, 3.6, 'Open the midnight clock', () => this.meet()); },
  async meet() {
    const s = G.save; s.mid ||= {}; if (!s.mid.met) { await G.cut(async () => { const y = this.p.y, V = (a, h, b) => { const q = MCLOCK.at(a, b); return [q[0], y + h, q[1]]; }; this.stand(); G.shot(V(5, 4, -11), V(3, 3.4, -10), V(0.4, 3, 0), 9); Snd.play('bell'); await say('', 'Tick. Tock. Tick. This clock wasn’t here yesterday.'); G.shot(V(-0.8, 1.9, -5.6), V(-0.2, 1.7, -5), V(2, 1, -1.2), 9); Snd.play('bubble'); await say('littlenight', 'Hello! I had a little bit of midnight left over. So I made a clock out of it.'); await say('littlenight', 'Every number is a door. Behind each one is an old place, dreaming. It’s darker there. And harder. MUCH harder.'); await say('M', 'Harder than the Long Night?'); await say('littlenight', 'I was only big. These are TRICKY. But they’re only dreams. You can leave whenever you like, and nobody gets hurt.'); await say('littlenight', 'If you’re quick, I’ll give you a star medal. I polished them myself. With my hat.'); }); s.mid.met = true; G.store(); } const nw = MIDS.find((q) => q.id && q.n === s.mid.last && this.of(q.n).on) || MIDS.find((q) => q.id && !this.of(q.n).won); // the one you were in the middle of, or the next one
    this.sel = nw ? nw.n : 1; this.panel();
  },
  panel() { // a clock face with a number for every world
    const s = G.save, m = MIDS[this.sel - 1], r = m.id ? this.of(m.n) : null, star = (k) => `<i class="medal ${MEDALS[k]}"></i>`; const num = (q, i) => { const a = (i / 7) * TAU, o = q.id && s.mid[q.n]; return `<button class="num ${q.id ? '' : 'shut'} ${o && o.medal ? MEDALS[o.medal] : ''} ${this.sel === q.n ? 'on' : ''}" style="left:${(50 + Math.sin(a) * 37).toFixed(1)}%;top:${(50 - Math.cos(a) * 37).toFixed(1)}%" data-n="${q.n}" aria-label="${q.name || q.old}">${q.n}</button>`; };
    const info = r ? `<h3>${m.name}</h3><p>${r.medal ? r.best ? `${star(r.medal)} Your best time is <b>${mmss(r.best)}</b>. ` : `${star(r.medal)} You made it, with a skip. No best time yet. ` : 'Nobody has ever got through. Yet. '}</p><p class="times">${star(3)} ${mmss(m.gold)} or faster &nbsp; ${star(2)} ${mmss(m.silver)} or faster &nbsp; ${star(1)} just finish it</p><p>Prize: ${m.prize}${r.won ? ' (you’ve got it!)' : ''}</p><div class="stack">${r.on ? `<button data-go="1">Carry on (${mmss(r.t)} so far)</button><button class="quiet" data-go="0">Start again from the beginning</button>` : '<button data-go="0">Go!</button>'}` : `<h3>${m.old}, at midnight</h3><p>This door isn’t ready yet. Little Night is still colouring it in.</p><div class="stack">`;
    G.ui.open(`<h2>The midnight clock</h2><div class="mclock"><div class="face">${MIDS.map(num).join('')}<b class="hand" style="transform:rotate(${((this.sel - 1) * 360 / 7).toFixed(1)}deg)"></b></div><div class="about">${info}<button class="quiet" data-x>Not now</button></div></div></div>`);
    const box = $('panelbox'); box.querySelector('[data-x]').onclick = () => G.ui.close(); box.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { this.sel = +b.dataset.n; Snd.play('tick'); this.panel(); const q = box.querySelector(`[data-n="${this.sel}"]`); q.focus({ preventScroll: true }); }; }); box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { G.ui.close(); this.go(m.n, b.dataset.go !== '1'); }; });
  },

  // ---------- going there and back ----------
  async go(n, fresh) {
    G.save.mid.last = n;
    const m = MIDS[n - 1], r = this.of(n), first = !r.won && !r.t && (fresh || !r.cp); if (fresh || !r.on) Object.assign(r, { on: true, t: 0, cp: null, skip: false, open: false, tb: null }); Snd.play('portal'); Snd.play('bell');
    await G.cut(async () => { await G.fade(() => { G.use(m.id); G.populate(); G.player.hp = G.player.max; G.travel(r.cp || G.R.hub); this.moved = false; this.time = 0; }); }); G.ui.place(m.name, r.cp ? 'Carry on from your checkpoint' : 'Get to the end as fast as you can'); G.store(); if (first && G.R.hello) await G.R.hello();
  },
  async leave() { // your place in the run is kept
    const r = this.run; if (!r) return; if (r.tb != null) { r.t = r.tb; r.tb = null; } Snd.play('portal'); await G.cut(async () => { await G.fade(() => { if (G.boss.active) G.boss.stop(); G.clearShots(); this.back(); }); }); G.ui.pop('Your place in the run is saved'); G.store();
  },
  back() { const P = G.player; G.use('woods'); G.populate(); P.dead = false; P.hp = P.max; this.stand(); G.save.place = 'village'; G.cam.snap(MCLOCK.yaw + PI); G.setPlace(true); },
  stand() { const [x, z] = MCLOCK.at(-0.7, -5); G.player.place(x, landHeight(x, z), z, MCLOCK.yaw); },
  mark() { const r = this.run; if (!r) return; if (r.tb == null) r.tb = r.t; else r.t = r.tb; this.moved = true; }, // only the winning try at the boss counts
  always(dt) { // the clock on the screen
    const r = this.run, P = G.player; if (!r) return; if (P.speed > 0.5 || !P.ground) this.moved = true; if (this.moved && !G.busy() && !P.dead) { r.t += dt; if (!G.boss.active) this.time += dt; } if (!G.boss.active && r.tb != null && !G.entering && !P.dead && !G.busy()) r.tb = null;
  },
  tick() {
    const P = G.player, s = G.save, r = this.run, R = G.R; if (!P.form && !Powers.split && s.asMallow) { s.asMallow = false; P.setForm(true); G.ui.pop('At midnight, you look like Dawn'); } if (r.cp !== s.place && R.rests_.some((q) => q[0] === s.place)) { r.cp = s.place; this.time = 0; this.asked = 0; }
    if (R.circle) { const c = R.circle; if (!this.disc || this.disc.parent !== W.scene) { this.disc = G.disc(); this.disc.visible = true; this.disc.position.set(c.x, c.y, c.z); W.scene.add(this.disc); } const on = !G.busy() && !G.boss.active && P.ground && G.near(c, 1.5) && Math.abs(P.p.y - c.y) < 1; if (on && !this.inside) { this.inside = true; this.ask(); } else if (!on && !G.busy()) this.inside = false; }
  },
  async ask() { let a = 1; await G.cut(async () => { a = await G.ui.ask(G.boss.name, G.R.ready8 || 'Are you ready?', ['I’m ready!', 'Not yet']); }); if (a === 0) G.after(() => G.enterBoss()); },
  guide(list) { // the goal, marker, hints and skip for the part you are on
    const r = this.run, i = Math.max(0, G.R.rests_.findIndex((q) => q[0] === (r && r.cp))), q = list[i], n = G.R.rests_[i + 1]; return { goal: typeof q.goal === 'function' ? q.goal() : q.goal, hints: q.hints, time: this.time, at: q.at ? q.at() : n ? { x: n[1], y: n[3] ?? 0, z: n[2] } : null, skip: n ? () => { r.skip = true; G.save.place = n[0]; G.fade(() => { G.travel(n[0]); G.player.inv = 1.5; }); G.ui.pop('Skipped! This run can still win a bronze medal'); } : null };
  },
  async won() { // after the victory scene: the medal, the prize, and home
    const m = this.def, r = this.run, k = this.rank(m, r), t = r.t, was = r.medal, record = !r.skip && (!r.best || t < r.best), first = !r.won, coins = Math.max(0, k - was) * 50, star = `<i class="medal big ${MEDALS[k]}"></i>`; if (record) r.best = t; r.medal = Math.max(was, k); r.won = true; Object.assign(r, { on: false, t: 0, cp: null, tb: null, open: false }); const s = G.save; s.coins += coins; if (first && !s.looks.includes(m.look)) { s.looks.push(m.look); s.look = m.look; } s.world = 'woods'; s.place = 'village'; G.store(); // safe, even if the game is closed right now
    await new Promise((res) => { Snd.play('free'); Snd.play('memory'); G.ui.open(`<div class="win">${star}<h2>${k === 3 ? 'A gold star!' : k === 2 ? 'A silver star!' : 'A bronze star!'}</h2><p>${m.name}: <b>${mmss(t)}</b>${record && was ? ' (your best ever!)' : ''}</p>${r.skip ? '<p>You skipped a part, so this one is bronze. Do it all for silver or gold!</p>' : k < 3 ? `<p>${MEDALS[k + 1][0].toUpperCase() + MEDALS[k + 1].slice(1)} is ${mmss(k === 2 ? m.gold : m.silver)} or faster.</p>` : '<p>That’s the best one there is.</p>'}${first ? `<p>You won the <b>${m.prize}</b>! You can take it off, or put it back on, in any shop.</p>` : ''}${coins ? `<p>And ${coins} coins.</p>` : ''}<div class="stack"><button data-x>Back to the village</button></div></div>`, res); $('panelbox').querySelector('[data-x]').onclick = () => G.ui.close(); }); r.skip = false;
    await G.cut(async () => { await G.fade(() => { G.boss.active = false; this.back(); G.player.m.setLook(s.look); }); }); G.store();
  },
};
{ const w = REALMS.woods, set = w.setup; Object.assign(w, { setup(d) { set.call(this, d); Mid.home(d); }, always: () => Mid.woods(), uses: (c) => Mid.uses(c), guide: () => G.save.done.won7 && !(G.save.mid && G.save.mid.met) && !G.boss.active && Mid.g ? { goal: 'Something is ticking in the village. Go and look', hints: ['Follow the gold marker to the tall purple clock'], time: Mid.time, at: Mid.p } : null }); }

// ---------- world 1 ----------
const C8 = { x: MX + 156.5, y: 22, z: -150 }, m8 = (n) => () => G.enemies.filter((e) => e.ring && e.alive).length || n;
const Woods8 = {
  list: [
    { goal: 'Bounce over the river. Every mushroom pops after one bounce!', hints: ['You can’t bounce on the same one twice, so steer to the next one straight away', `If you’re falling short, press jump again in the air, or Star Dash`] },
    { goal: 'Keep bouncing! Some of these mushrooms move', hints: ['Wait on the little island until the first moving one is in the middle', 'The moving ones slide left and right. Aim for where they are going to be'] },
    { goal: 'Cross the bridge. Mind the swinging logs', hints: ['Run past just after a log has swung by', 'Time Stop makes the logs hang still for three seconds'] },
    { goal: 'Dash through the curtain of night', hints: ['Jump first, then Star Dash through the curtain in the air, then jump again', 'Take a run-up from the back of the island'] },
    { goal: 'Climb round the dead tree', hints: ['Each shelf needs a Moon Jump: jump, then jump again in the air', 'A sleeping star? Wake it up with Light Shot, then stand on it'] },
    { goal: 'Climb to the very top', hints: ['Wake the high star BEFORE you bounce. The mushroom only works once', 'From the last shelf, Moon Jump to the star, then on to the nest'] },
    { goal: 'Hop down the falling leaves', hints: ['The leaves drop when you land on them, so don’t stop', 'Hold jump in the air to spin your tail and float further'] },
    { goal: 'Get past the stone teeth and the blades', hints: ['The teeth shake before they snap. Go straight after they open', 'The blades never slow down. Stop time, then run through'] },
    { goal: () => { const r = Mid.run; return r.open ? 'The thorns are gone! Bounce over the waterfall' : Woods8.wave ? `Free everybody in the thorn ring (${m8(0)()} left)` : 'Go into the ring of thorns'; }, at: () => Mid.run.open ? { x: C8.x - 8, y: 22, z: -150 } : { x: MX + 95, y: 17, z: -150 }, hints: ['A Murk on top of a shell? Crack the shell with a big hit and they both come down', 'When the thorns are gone: bounce three times, dash through the curtain, then bounce again'] },
    { goal: 'Step into the glowing circle when you’re ready', at: () => C8, hints: ['The Midnight Murk is waiting'] },
  ],
  wave: 0,
  fight(n) { const X = MX + 95, l = [[['totem', 3, -5], ['triple', 5, 5]], [['splitter', 4, -4], ['splitter', 4, 4], ['totem', 7, 0]]][n - 1]; this.wave = n; Snd.play('roar'); G.ui.pop(n === 1 ? 'They’re working together!' : 'Here come the rest!'); for (const [k, x, z] of l) { const e = G.foe(k, X + x, -150 + z, { story: true }); Fx.burst(e.p.x, e.p.y + 0.6, e.p.z, { n: 24, c: ['#251032', '#6a3a90', '#c98bff'], speed: 5, up: 5 }); } for (const e of G.enemies) if (hyp(e.home.x - X, e.home.z + 150) < 13) e.ring = true; },
  tick() {
    const r = Mid.run, P = G.player; if (r.open !== !W.fence.on) W.setFence(!r.open); if (r.open) return; const X = MX + 95, inn = hyp(P.p.x - X, P.p.z + 150) < 8.6 && Math.abs(P.p.y - 17) < 4; if (!this.wave) { if (inn && P.ground) this.fight(1); return; }
    for (const e of G.enemies) if (hyp(e.home.x - X, e.home.z + 150) < 14) e.ring = true; if (G.enemies.some((e) => e.ring && e.alive)) return; if (this.wave === 1) this.fight(2); else { this.wave = 0; r.open = true; W.setFence(false); P.hp = Math.min(P.max, P.hp + 30); G.ui.pop('The thorns let go!'); G.store(); }
  },
  async hello() { await G.cut(async () => { const x = MX, S = 1; Snd.play('fox'); G.shot([x + 7, 5, 12], [x + 4, 4, 11], [x, 1.4, -4], 9); await say('M', 'It’s the Woods! But everything is glowing. And I think that mushroom just winked.'); await say('littlenight', 'The mushrooms here are a bit... poppy. One bounce each! They grow back.'); await say('littlenight', 'The gold flowers are checkpoints. The timer starts when you do. Ready? Steady?'); await say('M', 'GO!'); void S; }); },
  async intro() { await G.cut(async () => { const A = ARENA8, B = G.boss; G.shot([A.x + 9, 3, A.z + 10], [A.x + 4, 2.4, A.z + 4], [A.x, 4.5, A.z - 13], 7); await say('', 'The waterfall is dreaming about the day it was swallowed. It’s a very big dream.'); B.st = 'roar'; Snd.play('roar'); G.cam.shake = 1; await say('The Midnight Murk', '...niaga uoy...? ...niaga t’ndluohs uoy...'); await say('M', 'You again, too! And you’ve got a crown. I know how this goes. Gem, mouth, bonk!'); await say('The Midnight Murk', '...smeg eerht... ...eno kciP...'); B.st = 'wait'; }); },
  async victory() {
    const A = ARENA8, B = G.boss, P = G.player; await G.cut(async () => { G.shot([A.x + 9, 4, A.z + 8], [A.x + 4, 5, A.z + 6], [A.x, 4, A.z - 13], 6); Snd.want = 'calm'; Snd.play('roar'); G.cam.shake = 1; await G.wait(1.5); Snd.play('burst'); Snd.play('slam'); for (let i = 0; i < 5; i++) Fx.burst(A.x + (i - 2) * 2, 2 + i, A.z - 12, { n: 40, c: ['#1c1656', '#6a3a90', '#c98bff', '#7ff5e8'], speed: 12, up: 9, size: 0.35, life: 1.4 }); B.m.root.visible = false; B.pets(); W.falls.visible = true; Snd.play('water'); Coin.spill(P.p.x, 0, P.p.z, 25); await G.wait(1.4); await say('', 'The dream pops like a bubble. Silver water comes pouring down.'); P.hp = P.max; if (!Mid.run.won) { P.m.setLook('mcape'); Snd.play('memory'); G.shot([P.p.x - 2.4, 1.9, P.p.z - 3], [P.p.x - 3, 1.6, P.p.z - 1.4], [P.p.x, 0.9, P.p.z], 6); Fx.burst(P.p.x, 1, P.p.z, { n: 40, c: ['#c98bff', '#ffe9a8'], up: 5, g: 1, life: 1.5 }); await say('littlenight', 'You did it! Here, this is for you. I sewed it from the corner of the sky. Don’t tell the sky.'); } }); await Mid.won();
  },
};
REALMS.mwoods = {
  id: 'mwoods', mid: 1, name: 'The Midnight Woods', fierce: 1.2, make: (g) => new NightWoods(g), boss: (g) => new MidMurk(g), cast: ['littlenight'], home: { littlenight: [MX + 4.4, 3, -2] }, lights: [], first: 7000,
  rests: [['mwoods', MX, 4, 0], ['m1_isle', MX, -39, 4], ['m1_bridge', MX, -77.5, 6], ['m1_veil', MX, -115, 6], ['m1_tree', MX, -137.5, 6], ['m1_shelf', MX + SHELF8[3][0], SHELF8[3][1], SHELF8[3][2]], ['m1_nest', MX, -147, TREE8.top], ['m1_teeth', MX + 44.5, -150, 17], ['m1_ring', MX + 85.2, -150, 17], ['m1_last', MX + 148.4, -150, 22]],
  lift: { x: MX, z: -147, y: 9, r: 14, ids: ['m1_shelf', 'm1_nest'], place: 'm1_tree' }, ready: { x: MX, z: 0 }, circle: C8, hub: 'mwoods', refuge: 'm1_last', hubName: 'the last checkpoint', arena: 'm1_arena', fight: { x: ARENA8.x, y: 0, z: ARENA8.z + 13 }, mad: 'm1_arena', clear: 'm1_arena', madSong: 'mwoods', called: 'm_', won: 'm_', met: 'metMid1', back: { x: MX, z: 4, yaw: PI },
  ready8: 'This one is much angrier than the first one. Are you ready?', helper: ['Little Night', 'It’s very big, isn’t it? I could turn it down a bit. Then everything would hurt half as much. It’s fine to say no!'], doors: [], got: [], mem: [], exit: { x: ARENA8.x, y: 0, z: 9 },
  foes: [['totem', MX + 2.6, -73.4], ['triple', MX - 4, -119.6], ['splitter', MX - 6.4, -145], ['triple', MX + 7, -140.4], ['splitter', MX + 47, -147.6]],
  hello: () => Woods8.hello(), intro: () => Woods8.intro(), victory: () => Woods8.victory(), guide: () => G.boss.active ? null : Mid.guide(Woods8.list), chat: async (id) => { await G.cut(async () => { G.face(id); await say(id, 'I’ll wait here with the clock. If it gets too much, pause and press Leave. I’ll remember where you were.'); }); return true; },
  setup() { const r = Mid.run; r.on = true; Woods8.wave = 0; W.sleepers.forEach((q) => q.set(false)); W.pops.forEach((q) => q.grow()); W.setFence(!r.open, true); W.held(false); W.falls.visible = false; G.boss.reset(); }, settle() {},
  tick(dt) { Mid.tick(dt); if (!G.boss.active) Woods8.tick(); }, always: (dt) => Mid.always(dt), caught() { if (!G.boss.active) { W.pops.forEach((q) => q.grow()); if (!Mid.said || G.t - Mid.said > 40) { Mid.said = G.t; G.ui.pop(['A big moth caught you', 'You landed in something soft and glowing', 'Oops! Dreams are bouncy at the bottom'][Math.floor(Math.random() * 3)]); } } },
};
Object.assign(PLACES, { mwoods: [MX, 0, 'The Midnight Woods', 'Midnight, number 1'], m1_isle: [MX, -39, null], m1_bridge: [MX, -90, 'The Swinging Bridge', 'The Midnight Woods'], m1_tree: [MX, -145, 'The Dead Tree', 'The Midnight Woods'], m1_teeth: [MX + 58, -150, 'The Stone Teeth', 'The Midnight Woods'], m1_ring: [MX + 98, -150, 'The Ring of Thorns', 'The Midnight Woods'], m1_last: [MX + 150, -150, 'Over the Waterfall', 'The Midnight Woods'], m1_arena: [MX + 300, 0, 'The Sleeping Waterfall', 'The Midnight Woods'] });
