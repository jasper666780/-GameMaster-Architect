'use strict';
// Ties everything together: renderer, places, villagers, scenes, saving and the main loop.
let W, Fx, Coin, Snd, Input_;
const MOODS = {
  village: { a: '#4aa8ee', b: '#ffe6c2', fog: '#cfe9ee', sun: '#fff0cf', si: 2.5, h1: '#bfe3ff', h2: '#8a9a5a', hi: 1.15, song: 'woods', far: 230 },
  hollow: { a: '#3f8fb8', b: '#cdeed8', fog: '#a6dcd2', sun: '#ffe9d0', si: 2.0, h1: '#b6e8ee', h2: '#6b7fa8', hi: 1.25, song: 'hollow', far: 170 },
  temple: { a: '#5a9fdc', b: '#ffd49a', fog: '#f2dcb6', sun: '#ffd9a0', si: 2.6, h1: '#cfe0f5', h2: '#a08a5a', hi: 1.1, song: 'temple', far: 230 },
  murk: { a: '#3a3468', b: '#a47fc0', fog: '#7d6aa6', sun: '#e6cfff', si: 1.9, h1: '#a79be0', h2: '#4f4870', hi: 1.3, song: 'boss', far: 200 },
  clear: { a: '#45a7ee', b: '#e4f6ff', fog: '#cdeefa', sun: '#fff4d8', si: 2.5, h1: '#cdeaff', h2: '#7a8aa0', hi: 1.2, song: 'calm', far: 260 },
  memory: { a: '#e8a75a', b: '#fff0c6', fog: '#ffe2ab', sun: '#ffe2a0', si: 2.3, h1: '#ffeccb', h2: '#c99a5a', hi: 1.3, song: 'calm', far: 160 },
  wilds: { a: '#ff9a5a', b: '#ffe2a6', fog: '#ffd8a0', sun: '#ffe0a8', si: 2.4, h1: '#ffe8c8', h2: '#7a9a4a', hi: 1.15, song: 'calm', far: 190 },
};
const RESTS = [['village', 4, 13], ['hollow', -10.5, -71], ['temple', 14.5, -147], ['terrace', TX + 6, TZ + 11, TY + 5], ['ledge', TX + 12.6, TZ - 11, TY + 8.2], ['high', TX - 12.4, TZ - 9.6, TY + 9.5]];
const READY = [{ x: -1, z: -13 }], WORLD_FOES = [['puddle', -4, -46], ['spitter', -17, -57], ['puddle', -25, -84], ['spitter', -33, -95], ['puddle', -24, -110], ['spitter', -7, -128], ['puddle', 3, -139], ['shell', -12, -180], ['puddle', 34, -176], ['puddle', -54, -70], ['shell', 26, -190], ['spitter', TX + 4, TZ + 6.8, TY + 15]];
const HOME = { wren: [3, 7.4, 0], burr: [-6.4, 0.6, 1.2], tansy: [10, -4.5, 0], pip: [3.4, -17.5, 0], pom: [6, -18.6, -0.4], moss: [-12.6, -77.5, 0.5], hoo: [8.6, -153.4, 0.4] };

class Npc {
  constructor(id) { this.id = id; const c = makeCritter(CAST[id]); this.m = c; const [x, z, yaw] = HOME[id]; this.p = { x, y: landHeight(x, z), z }; this.yaw = this.base = yaw; this.t = Math.random() * 9; this.sh = blob(0.5); G.scene.add(c.root, this.sh); this.a = null; }
  act(k, d) { this.a = { k, d, t: 0 }; } go(x, z) { this.to = { x, z }; } put(x, z, y) { this.to = null; this.p = { x, z, y: y ?? landHeight(x, z) }; }
  update(dt) {
    this.t += dt; const p = this.p, P = G.player.p; let hop = 0, spin = 0, tip = 0;
    if (this.to) { const dx = this.to.x - p.x, dz = this.to.z - p.z, d = hyp(dx, dz); if (d < 0.2) this.to = null; else { const s = Math.min(d, 5.4 * dt); p.x += dx / d * s; p.z += dz / d * s; W.push(p, 0.4, 1); p.y = landHeight(p.x, p.z); this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 9); hop = Math.abs(Math.sin(this.t * 11)) * 0.25; } }
    else if (!this.dash) { const near = hyp(P.x - p.x, P.z - p.z) < 6; this.yaw = turn(this.yaw, near ? Math.atan2(P.x - p.x, P.z - p.z) : this.base, dt * 4); }
    if (this.a) { const a = this.a; a.t += dt; const k = a.t / a.d; if (k >= 1) this.a = null; else if (a.k === 'hop') hop = Math.abs(Math.sin(k * PI * 2)) * 1.1; else if (a.k === 'spin') spin = smooth(k) * TAU * 3; else if (a.k === 'roll') { tip = k * TAU; hop = 0.2; } }
    this.m.root.position.set(p.x, p.y + hop, p.z); this.m.root.rotation.set(tip, this.yaw + spin, 0); this.m.body.scale.y = 1 + Math.sin(this.t * 2.4) * 0.02; this.m.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (hop > 0.05 ? 0.9 + Math.sin(this.t * 30) * 0.6 : 0.08); }); this.sh.position.set(p.x, p.y + 0.04, p.z);
  }
}

const G = window.G = {
  mode: 'title', t: 0, scene_: 0, skipping: false, enemies: [], shots: [], pools: [], items: [], waits: [], ghosts: [], count: { jump: 0, roll: 0, bounce: 0, dodge: 0, combo: 0, charged: 0, freed: 0, crack: 0, throwHit: 0, stun: 0 }, base: {}, freeze: 0, place: 'village', mood: 'village', easy: false, portalAt: { x: ARENA.x, y: 0, z: ARENA.z + 9 }, npc: {},
  busy() { return this.scene_ > 0 || this.mode !== 'play' || !!this.ui.talk; },
  wait(s) { return new Promise((res) => { if (this.skipping) return res(); this.waits.push({ at: this.t + s, res }); }); },
  after(f) { this.later = f; },
  async cut(f) { this.scene_++; this.player.v.x = this.player.v.z = 0; if (this.scene_ === 1) this.skipping = false; try { await f(); } finally { this.scene_--; if (!this.scene_) { this.skipping = false; this.cam.shot = null; this.frozen = false; this.cam.snap(); this.input.pressed = {}; this.input.held = {}; } } },
  skipScene() { this.skipping = true; this.ui.cutTalk(); this.waits.splice(0).forEach((w) => w.res()); },
  shot(a, b, l, dur) { const V = (v) => new T.Vector3(...v); this.cam.shot = { a: V(a), b: V(b), l: V(l), t: 0, dur }; },
  face(id) { const n = this.npc[id], P = this.player, dx = n.p.x - P.p.x, dz = n.p.z - P.p.z, d = hyp(dx, dz) || 1; P.yaw = Math.atan2(dx, dz); n.yaw = P.yaw + PI; const mx = (n.p.x + P.p.x) / 2, mz = (n.p.z + P.p.z) / 2, px = -dz / d, pz = dx / d, y = P.p.y, s = W.blocked(mx + px * 5, y + 2, mz + pz * 5) ? -1 : 1; this.shot([mx + px * 5.4 * s, y + 2.4, mz + pz * 5.4 * s], [mx + px * 4.6 * s, y + 2, mz + pz * 4.6 * s], [mx, y + 0.95, mz], 7); },
  async fade(f) { $('veil').style.opacity = 1; const sk = this.skipping; this.skipping = false; await this.wait(0.4); await f(); await this.wait(0.12); $('veil').style.opacity = 0; this.skipping = sk; },
  whiteout() { const v = $('veil'); if (Prefs.calm) return; v.style.background = '#fff3cf'; v.style.opacity = 0.9; setTimeout(() => { v.style.opacity = 0; setTimeout(() => { v.style.background = ''; }, 400); }, 160); },
  near(p, r) { const q = this.player.p; return hyp(p.x - q.x, p.z - q.z) < r; },

  // ---------- targets and pickups ----------
  targets() { const l = this.enemies.filter((e) => e.alive); for (const d of this.dummies) l.push(d); if (this.boss.active) l.push(this.boss); return l; },
  aims() { const l = this.boss.aims(); for (const e of this.enemies) if (e.alive) l.push(e.aim); if (Story.i >= Steps.findIndex((s) => s.id === 'bells')) for (const b of W.bells) if (!b.rung) l.push({ x: b.x, y: b.y, z: b.z, size: 1.5, far: 16, on: () => { b.rung = true; b.t = 3; Snd.play('bell'); Fx.burst(b.x, b.y, b.z, { n: 20, c: ['#ffd75e', '#fff3c2'] }); } }); return l; },
  rockNear() { let b = null, m = 1e9; for (const o of this.items) if (o.kind === 'rock' && o.state === 'loose') { const d = hyp(o.p.x - this.player.p.x, o.p.z - this.player.p.z); if (d < m) { m = d; b = o; } } return b ? b.p : null; },
  usable() {
    const P = this.player, p = P.p; if (P.held) return { label: 'Throw', go: null }; let best = null, m = 1e9; const c = (q, r, label, go) => { const d = hyp(q.x - p.x, q.z - p.z); if (d < r && Math.abs(q.y - p.y) < 1.8 && d < m) { m = d; best = { label, go }; } };
    for (const o of this.items) if (o.state === 'loose') c(o.p, o.kind === 'gem' ? 2.4 : 1.7, 'Pick up', () => P.take(o)); if (this.boss.active) return best;
    for (const n of Object.values(this.npc)) if (!this.tag.on) c(n.p, 2.9, n.id === 'tansy' ? 'Shop' : 'Talk to ' + CAST[n.id].name, () => Story.wantsTalk(n.id) ? Story.finish() : Story.running || Story.chat(n.id)); for (const h of this.chests) if (!h.open) c(h.p, 2, 'Open the chest', () => h.go()); return best;
  },
  addCoins(n) { this.save.coins += n; Snd.play('coin'); },
  eat() { const P = this.player; if (this.save.snacks < 1) return; if (P.hp >= P.max) return this.ui.pop('You’re already full'); this.save.snacks--; P.hp = Math.min(P.max, P.hp + 45); Snd.play('eat'); Fx.burst(P.p.x, P.p.y + 0.8, P.p.z, { n: 14, c: ['#ffd75e', '#ff8a7a'], up: 3, g: 1 }); },
  foe(k, x, z, o) { const e = new Enemy(this.scene, k, x, z, o); this.enemies.push(e); return e; },

  // ---------- Memory Lights ----------
  touchLight(i) { const l = this.lights[i], P = this.player.p; return l.open && hyp(l.p.x - P.x, l.p.y - P.y - 0.6, l.p.z - P.z) < 2.1; },
  async memory(i, title, lines) {
    const l = LIGHTS[i], was = this.mood; await this.cut(async () => {
      Snd.play('memory'); Fx.burst(l.x, l.y, l.z, { n: 40, c: ['#ffd75e', '#fff3c2', '#ffb8dc'], speed: 5, up: 4, g: 1, life: 1.4 }); await this.wait(0.7); this.lights[i].got = true; const at = [[0, 0, 7], [GRAND.x, GRAND.top - 1, GRAND.z], [TX, TY + 18.4, TZ]][i], P = this.player, keep = { ...P.p }, F = [];
      await this.fade(() => { $('glowveil').style.opacity = 1; this.mood = 'memory'; P.m.root.visible = false; P.hidden = true; const f = this.fox(1, at[0], at[1], at[2], i === 1 ? -PI / 2 : 0.4); F.push(f); if (i === 0) f.play = 'run'; if (i === 1) f.play = 'nap'; const r = i === 0 ? 10 : 6; if (i === 0) this.shot([1.5, 3.6, 19.5], [-1, 2.6, 17.5], [0, 1, 7], 12); else this.shot([at[0] + r, at[1] + r * 0.45, at[2] + r], [at[0] + r * 0.4, at[1] + r * 0.32, at[2] + r * 1.05], [at[0], at[1] + 1, at[2]], 12); });
      this.ui.place(title, 'A golden memory'); await this.wait(1.6); for (const t of lines) await say('', t); await this.fade(() => { F.forEach((f) => f.remove()); $('glowveil').style.opacity = 0; this.mood = was; P.hidden = false; this.cam.shot = null; P.hp = P.max; P.place(keep.x, keep.y, keep.z); this.cam.snap(); });
    });
  },
  fox(gold, x, y, z, yaw) { const f = makeFox(gold), g = { f, t: 0, play: null, x, y, z, yaw, remove() { G.scene.remove(f.root); G.ghosts = G.ghosts.filter((q) => q !== g); }, update(dt) { g.t += dt; const t = g.t; let hx = x, hz = z, h = 0, a = yaw; f.tail.rotation.set(Math.sin(t * 1.7) * 0.15, Math.sin(t * 1.3) * 0.4, 0); if (g.play === 'run') { hx = x + Math.cos(t * 1.4) * 4.4; hz = z + Math.sin(t * 1.4) * 4.4; a = -t * 1.4; h = Math.abs(Math.sin(t * 7)) * 0.9; f.body.rotation.x = Math.cos(t * 14) * 0.12; } if (g.play === 'nap') { f.body.scale.y = 0.62 + Math.sin(t * 1.6) * 0.03; f.body.rotation.x = 0.12; } if (g.leave) { g.lt = (g.lt || 0) + dt; h = Math.sin(Math.min(1, g.lt) * PI) * 2; hz -= g.lt * 5; a = yaw + PI; } f.root.position.set(hx, y + h, hz); f.root.rotation.y = a; } }; this.scene.add(f.root); this.ghosts.push(g); g.update(0); return g; },
  streak() { const g = new T.Group(), a = halo(0xffe08a, 9, 1), b = halo(0x7fd0ff, 16, 0.7); g.add(a, b); this.scene.add(g); const s = { t: 0, update(dt) { s.t += dt; const k = s.t / 1.3; g.position.set(lerp(-70, 60, k), lerp(46, 10, k * k), lerp(-90, -8, k)); Fx.burst(g.position.x, g.position.y, g.position.z, { n: 3, c: ['#ffe08a', '#7fd0ff'], size: 0.7, speed: 2, g: 2, life: 1.2 }); }, remove() { G.scene.remove(g); G.ghosts = G.ghosts.filter((q) => q !== s); } }; this.ghosts.push(s); return s; },

  // ---------- world changes ----------
  dropGate(now) { W.gateSolid.off = true; if (now) W.gate.visible = false; else { this.gateT = 1; Snd.play('burst'); } },
  wakeVine(now) { const v = W.bellVine; v.off = false; v.g.visible = true; v.grow = now ? 1 : 0; v.g.scale.y = now ? 1 : 0.02; if (!now) Snd.play('memory'); },
  openPortal() { this.portal.visible = true; },
  circle() { const P = this.player.p; Object.values(this.npc).filter((n) => n.id !== 'tansy').forEach((n, i) => { const a = PI * 0.6 + i * 0.72, x = P.x + Math.sin(a) * 2.7, z = P.z + Math.cos(a) * 2.7; n.put(x, z, W.floor(x, z, P.y + 0.4).y); n.act('hop', 0.7); }); },
  homeAll() { const d = this.save.done; for (const [id, n] of Object.entries(this.npc)) n.put(HOME[id][0], HOME[id][1]); if (d.rescue) this.npc.wren.put(-4.6, 9); },
  nearReady() { return { x: READY[0].x, y: 0, z: READY[0].z }; },
  travel(id) { const r = RESTS.find((q) => q[0] === id) || RESTS[0]; const y = r[3] ?? landHeight(r[1], r[2]); this.player.place(r[1], y, r[2] + (r[3] ? 0 : 1.6), PI); this.save.place = r[0]; this.cam.snap(0); this.setPlace(true); },
  async oops(s) { if (this.falling) return; this.falling = true; const P = this.player; Snd.play('lose'); await this.fade(() => { P.hp = Math.max(10, P.hp - (this.boss.active ? 10 : 4)); P.place(s.x, s.y, s.z); P.inv = 1.5; this.cam.snap(); }); this.falling = false; },

  // ---------- losing and winning ----------
  async faint() {
    const P = this.player, B = this.boss; if (P.dead) return; P.dead = true; P.held = null; Snd.play('lose');
    if (!B.active) { await this.wait(1.5); await this.fade(() => { P.dead = false; P.hp = P.max; this.enemies.forEach((e) => { if (e.alive) { e.hp = e.max; Object.assign(e.p, e.home); e.st = 'idle'; } }); this.travel(this.save.place); }); this.ui.pop('You wake up feeling better'); return; }
    const lost = Math.min(100, this.save.coins); this.save.coins -= lost; this.save.losses++; Coin.spill(P.p.x, P.p.y, P.p.z, Math.min(24, Math.ceil(lost / 4)), false); if (lost) this.ui.pop(`-${lost} coins`, 'bad'); this.store(); await this.wait(2);
    let r = 0; await this.cut(async () => { r = await this.ui.ask('The Giant Murk wins this time', lost ? `You lost ${lost} coins. The fight starts again from the beginning.` : 'The fight starts again from the beginning.', ['Try again', 'Go to the village']); if (this.save.losses % 5 === 0 && !this.easy) { const h = await this.ui.ask('Mama Mossbell', 'That thing hits hard, little one. Shall I sing to you? Attacks would hurt half as much. It’s fine to say no.', ['No thanks, I can do it', 'Yes please']); this.easy = this.save.easy = h === 1; } await this.fade(() => { B.stop(); this.clearShots(); P.dead = false; P.hp = P.max; if (r) { B.reset(); this.travel('village'); } else this.toArena(); }); });
    if (!r) B.begin(); this.store();
  },
  clearShots() { [...this.shots, ...this.pools].forEach((s) => s.remove()); this.shots = []; this.pools = []; },
  toArena() { this.player.place(ARENA.x, 0, ARENA.z + 13, PI); this.cam.snap(0); this.setPlace(); },
  async enterBoss() { if (this.entering) return; this.entering = true; const P = this.player; await this.cut(async () => { Snd.play('portal'); await this.fade(() => { P.hp = P.max; this.homeAll(); this.toArena(); if (this.save.done.won) { this.boss.m.root.visible = false; W.falls.visible = true; } else this.boss.reset(); }); this.ui.place(...PLACES.arena.slice(2)); if (!this.save.done.won && !this.save.metBoss) { this.save.metBoss = true; await Story.bossIntro(); } }); if (!this.save.done.won) this.boss.begin(); this.entering = false; },
  bossWon() { this.player.inv = 9; const g = this.boss.gem; this.clearShots(); g && !g.gone && g.remove(); this.player.held = null; Story.victory().then(() => { this.boss.active = false; }); },

  // ---------- saving ----------
  store() { this.save.got = [...this.save.gotSet]; const { gotSet, ...s } = this.save; Save.write(s); this.storeT = 0; },
  async start(s) { // put the world in the state the save describes
    this.save = s; s.gotSet = new Set(s.got); const d = s.done, P = this.player; this.easy = !!s.easy; if (d.flash) d.glow = true; $('title').hidden = true; $('hud').hidden = false; this.mode = 'play'; this.input.pressed = {}; P.m.setLook(s.look); P.hp = P.max;
    for (const e of this.enemies) e.gone(); this.enemies = []; WORLD_FOES.forEach(([k, x, z, y]) => this.foe(k, x, z, y === undefined ? {} : { y })); this.clearShots(); this.boss.active = false; this.boss.m.root.visible = !d.won; W.falls.visible = !!d.won; this.portal.visible = !!d.won; W.gate.visible = !d.light1; W.gateSolid.off = !!d.light1; W.gate.position.y = 0; this.gateT = 0; W.bells.forEach((b) => { b.rung = !!d.bells; }); if (d.bells) this.wakeVine(true); else { W.bellVine.off = true; W.bellVine.g.visible = false; } this.lights.forEach((l, i) => { l.got = !!d[['light1', 'bounce', 'climb'][i]]; l.open = false; }); this.chests.forEach((c) => c.set(s.chests.includes(c.id))); this.homeAll(); this.ui._cut = undefined;
    if (d.hello) this.travel(s.place); else { P.place(0, 0, 16, PI); this.cam.snap(0); this.setPlace(true); } await Story.begin();
  },
  pause() { if (this.mode !== 'play' || this.scene_ || this.ui.talk) return; Menu.open(); },
  setPlace(quiet) { const p = this.player.p; let b = 'village', m = 1e9; for (const [k, v] of Object.entries(PLACES)) { const d = hyp(v[0] - p.x, v[1] - p.z); if (d < m) { m = d; b = k; } } if (p.x > 600) return; if (b !== this.place) { this.place = b; this.mood = b === 'arena' ? (this.save.done.won ? 'clear' : 'murk') : b === 'tree' ? 'hollow' : b; if (!quiet && b !== 'arena') this.ui.place(PLACES[b][2], PLACES[b][3]); } if (b === 'arena') this.mood = this.save.done.won ? 'clear' : 'murk'; },
};

G.tag = { // the squirrel twins' game: hop, then dash past you
  on: false, n: 0, begin(goal, free) { Object.assign(this, { on: true, n: 0, goal, free, t: -0.8, who: 0, st: 'wait' }); },
  update(dt) {
    if (!this.on || G.busy()) return; this.t += dt; const P = G.player.p, n = G.npc[this.who ? 'pom' : 'pip'], p = n.p, dx = P.x - p.x, dz = P.z - p.z, d = hyp(dx, dz) || 1;
    if (hyp(P.x, P.z) > 38) { this.t = 0; this.st = 'wait'; n.dash = n.to = null; if (this.free) { this.on = false; G.homeAll(); } else if (!this.told) { this.told = true; G.ui.pop('Pip and Pom are waiting in the village'); } return; } this.told = false;
    if (this.st === 'wait') { if (d > 7) { n.go(P.x - dx / d * 5.5, P.z - dz / d * 5.5); if (this.t > 5) { this.t = 0; for (let i = 0; i < 12; i++) { const a = i * 0.53 + this.n, x = P.x + Math.sin(a) * 5, z = P.z + Math.cos(a) * 5; if (edgeDist(x, z) > 2 && !W.blocked(x, P.y + 0.8, z)) { n.put(x, z); Fx.burst(x, n.p.y + 0.5, z, { n: 10, c: '#fff1d6' }); break; } } } } else if (this.t > 0.6) { n.to = null; this.st = 'hop'; this.t = 0; n.act('hop', 0.8); Snd.play('jump'); } }
    else if (this.st === 'hop' && this.t > 0.85) { this.st = 'dash'; this.t = 0; n.dash = { x: dx / d, z: dz / d }; n.yaw = Math.atan2(dx, dz); this.res = 0; Snd.play('roll'); }
    else if (this.st === 'dash') { const s = 11 * dt; if (edgeDist(p.x + n.dash.x, p.z + n.dash.z) > 2) { p.x += n.dash.x * s; p.z += n.dash.z * s; W.push(p, 0.4, 1); p.y = landHeight(p.x, p.z); } n.act('hop', 0.3); if (!this.res && d < 2.3 && G.player.rollT > 0.05) { this.res = 1; this.n++; Snd.play('perfect'); G.ui.pop(['Whoosh!', 'So close!', 'Can’t catch you!'][this.n % 3]); } if (!this.res && d < 0.95) { this.res = 2; Snd.play('no'); G.ui.pop('Tagged! Roll just before they reach you'); } if (this.t > 1) { n.dash = null; this.st = 'wait'; this.t = 0; this.who = 1 - this.who; if (this.free && this.n >= this.goal) { this.on = false; Coin.spill(P.x, P.y, P.z, 5); G.ui.pop('You win! Five coins from the twins'); G.homeAll(); } } }
  },
};

const Menu = {
  open() {
    const sl = (id, l, v, max = 1) => `<div class="row"><label for="${id}">${l}</label><input type="range" id="${id}" min="0" max="${max}" step="0.05" value="${v}"></div>`, L = LABELS[G.input.device];
    G.ui.open(`<h2>Paused</h2><p>${Story.goalText()}</p><div class="stack"><button data-a="go">Keep playing</button><button class="quiet" data-a="stuck">I’m stuck: go back to a safe place</button>${G.boss.active ? '' : '<button class="quiet" data-a="home">Go to the village</button>'}${Story.step && Story.step.skip && !G.boss.active ? '<button class="quiet" data-a="skip">Skip this part</button>' : ''}</div>
      <h3>Controls</h3><p>Move: ${L.move}. Look: ${L.cam}. Jump: ${L.jump}. Swipe: ${L.attack} (hold for a big hit). Roll: ${L.roll}. Talk, pick up, throw: ${L.use}. Eat a berry bun: ${L.snack}.</p>
      <h3>Settings</h3>${sl('s-music', 'Music', Prefs.music)}${sl('s-sfx', 'Sounds', Prefs.sfx)}${sl('s-look', 'Camera speed', Prefs.look, 2)}<div class="row"><label for="s-inv">Flip camera up and down</label><input type="checkbox" id="s-inv" ${Prefs.invert ? 'checked' : ''}></div><div class="row"><label for="s-calm">Less shaking and flashing</label><input type="checkbox" id="s-calm" ${Prefs.calm ? 'checked' : ''}></div>${G.save.losses >= 5 ? `<div class="row"><label for="s-easy">Mama Mossbell’s song (attacks hurt half as much)</label><input type="checkbox" id="s-easy" ${G.easy ? 'checked' : ''}></div>` : ''}<div class="row"><label for="s-q">Picture quality</label><select id="s-q">${[['auto', 'Automatic'], ['0', 'Fastest'], ['1', 'Low'], ['2', 'Medium'], ['3', 'Best']].map(([v, n]) => `<option value="${v}" ${String(Prefs.quality) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><p>Speed just now: ${Gfx.ms ? Math.round(1000 / Gfx.ms) : '–'} pictures a second, quality ${['fastest', 'low', 'medium', 'best'][Gfx.level]}.</p>`);
    const on = (id, f) => { const e = $(id); if (e) e.oninput = () => { f(e); Save.writePrefs(Prefs); }; }; on('s-music', (e) => { Prefs.music = +e.value; Snd.volumes(); }); on('s-sfx', (e) => { Prefs.sfx = +e.value; Snd.volumes(); }); on('s-look', (e) => { Prefs.look = Math.max(0.1, +e.value); }); on('s-inv', (e) => { Prefs.invert = e.checked; }); on('s-calm', (e) => { Prefs.calm = e.checked; }); on('s-easy', (e) => { G.easy = G.save.easy = e.checked; }); on('s-q', (e) => { Prefs.quality = e.value; Gfx.set(e.value === 'auto' ? Gfx.level : +e.value); });
    $('panelbox').querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { const a = b.dataset.a; G.ui.close(); Snd.play('ui'); if (a === 'stuck') { if (G.boss.active) G.oops({ x: ARENA.x, y: 0, z: ARENA.z + 13 }); else G.fade(() => G.travel(G.save.place)); } if (a === 'home') G.fade(() => G.travel('village')); if (a === 'skip') Story.skipStep(); }; });
  },
};

const Gfx = { // picture quality follows how fast the device is
  level: 2, acc: 0, n: 0, good: 0, slow: 23, f: 0,
  set(l) { this.level = l; const r = G.renderer; r.setPixelRatio(Math.min(devicePixelRatio || 1, [0.7, 1, 1.5, 2][l])); r.setSize(innerWidth, innerHeight, false); G.sun.castShadow = l > 0; const s = [512, 1024, 1536, 2048][l]; if (G.sun.shadow.mapSize.x !== s) { G.sun.shadow.mapSize.set(s, s); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } } for (const g of W.grass) g.m.count = Math.ceil(g.n * [0.25, 0.5, 0.8, 1][l]); this.f = 0; G.camera.far = l ? 900 : 700; G.camera.updateProjectionMatrix(); },
  track(ms) { // about once a second, compare the average frame with what looks smooth
    if (document.hidden || ms > 2000) return; this.acc += ms; this.n++; if (this.acc < 1100 || this.n < 4) return; const a = this.acc / this.n; this.acc = this.n = 0; this.ms = a; if (Prefs.quality !== 'auto') return;
    if (this.was) { const w = this.was; this.was = null; if (a > w.a * 0.93 && w.a < 36) { this.slow = 42; this.topped = true; return this.set(w.l); } } // still 30 a second: the device is saving battery, so low quality would not help
    if (a > this.slow && this.level > 0) { this.was = { a, l: this.level }; this.good = 0; if (this.lifted) this.topped = true; this.set(Math.max(0, this.level - (a > 45 ? 2 : 1))); }
    else if (a < 17.5 && this.level < 3 && !this.topped && ++this.good > 7) { this.topped = this.lifted = true; this.set(this.level + 1); }
  },
};

function build() {
  const canvas = $('view'), r = G.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.outputEncoding = T.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const sc = G.scene = new T.Scene(); G.camera = new T.PerspectiveCamera(58, 1, 0.15, 900); sc.fog = new T.Fog(0xffffff, 40, 230); G.sun = new T.DirectionalLight(0xffffff, 2); Object.assign(G.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 }); G.sun.shadow.bias = -0.0006; G.sun.shadow.normalBias = 0.04; G.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1); sc.add(G.sun, G.sun.target, G.hemi); r.useLegacyLights !== undefined && (r.useLegacyLights = true);
  G.save = newState(); G.save.gotSet = new Set(); Input_ = G.input = new Input(canvas); Snd = new Sound(); G.ui = new UI(); W = new World(sc); Fx = new Particles(sc); Coin = new Coins(sc, W.coins); G.player = new Player(sc); G.cam = new Cam(G.camera); G.boss = new Boss(sc); for (const id in CAST) G.npc[id] = new Npc(id); G.dummies = W.dummies.map(([x, z]) => new Dummy(sc, x, z));
  G.lights = LIGHTS.map((p, i) => { const m = makeLight(i); m.position.set(p.x, p.y, p.z); sc.add(m); return { m, p, open: false, got: false }; }); for (const [x, z] of [[11, -150], [13, -150.8], [15, -152], [3, -160], [22, -160]]) G.items.push(new Throwable(sc, 'rock', x, landHeight(x, z) + 0.45, z));
  G.chests = Object.entries(W.chestAt).map(([id, [x, y, z]]) => { const g = new T.Group(), lid = new T.Group(); g.add(new Builder(2).add('box', '#a5673c', 0, 0.35, 0, 1.3, 0.7, 0.9).add('box', '#ffc531', 0, 0.4, 0.46, 0.24, 0.3, 0.06).add('box', '#c98e22', 0, 0.1, 0, 1.36, 0.14, 0.96).mesh()); lid.position.set(0, 0.7, -0.45); lid.add(new Builder(3).add('cyl', '#b87646', 0, 0, 0.45, 0.45, 1.3, 0.45, 0, 0, PI / 2).mesh()); g.add(lid); g.position.set(x, y, z); if (id === 'tree') g.rotation.y = PI / 2; sc.add(g); W.box(x, z, 0.65, 0.5, y - 1, y + 0.9, { thin: true }); const c = { id, p: { x, y, z }, open: false, set(o) { c.open = o; lid.rotation.x = o ? -1.7 : 0; }, go() { c.set(true); G.save.chests.push(id); Snd.play('buy'); Snd.play('memory'); Coin.spill(x, y + 0.6, z, 15); G.ui.pop(id === 'tree' ? 'A secret stash! Someone carved a fox-rabbit in the wood' : 'You found the climbers’ chest!'); G.store(); } }; return c; });
  G.rests = RESTS.map(([id, x, z, y0]) => { const y = y0 ?? landHeight(x, z), b = new Builder(5), g = new T.Group(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; b.add('leaf', i % 2 ? '#ffd75e' : '#ffb02e', Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95, 0.42, 0.08, 0.2, 0, -a, 0); } b.add('drum', '#fff3c2', 0, 0.05, 0, 0.6, 0.08, 0.6); g.add(b.mesh(MAT.glow, false)); const h = halo(0xffc65c, 3.4, 0.5); h.position.y = 0.6; g.add(h); g.position.set(x, y, z); sc.add(g); return { id, p: { x, y, z }, g }; });
  const disc = () => { const g = new T.Group(); g.add(one('ring', '#d3a6ff', 0, 0.12, 0, 1.6, 1.6, 0.5, PI / 2).mesh(MAT.glow, false)); const h = halo(0xa56cff, 5, 0.6); h.position.y = 0.8; g.add(h); g.visible = false; sc.add(g); return g; }; G.readyG = disc(); G.readyG.position.set(READY[0].x, landHeight(READY[0].x, READY[0].z), READY[0].z); G.lift = disc(); G.lift.children[1].material.color.set(0xffc65c); G.lift.scale.setScalar(0.85);
  const p = G.portal = new T.Group(); p.add(new Builder(4).add('ring', '#ffd75e', 0, 2, 0, 1.9, 1.9, 1.4, 0, 0, 0, 0.2).add('rock', '#8593aa', -1.7, 0.3, 0, 0.8, 0.6, 0.7).add('rock', '#6d7b93', 1.7, 0.3, 0, 0.8, 0.6, 0.7).mesh()); G.swirl = new T.Mesh(new T.CircleGeometry(1.8, 9), new T.ShaderMaterial({ uniforms: { uT: uTime }, side: T.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uT; varying vec2 v; void main(){ float r = length(v) * 2., a = atan(v.y, v.x); float k = floor(fract(a * .955 + r * 1.6 - uT * .35) * 3.) / 3.; gl_FragColor = vec4(mix(vec3(1., .48, .2), vec3(1., .9, .5), k) + (1. - r) * .25, 1.); }' })); G.swirl.position.y = 2; p.add(G.swirl); const ph = halo(0xffa040, 8, 0.6); ph.position.y = 2; p.add(ph); p.position.set(G.portalAt.x, 0, G.portalAt.z); p.visible = false; sc.add(p);
  Gfx.set(Prefs.quality === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 1 : 2) : +Prefs.quality); resize(); addEventListener('resize', resize);
}
function resize() { G.camera.aspect = innerWidth / innerHeight; G.camera.fov = innerWidth < innerHeight ? 72 : 58; G.camera.updateProjectionMatrix(); G.renderer.setSize(innerWidth, innerHeight, false); }

const mood = {}; // the look of the sky and light, blended towards the current place
function blendMood(dt) {
  const m = MOODS[G.mood], k = mood.on ? 1 - Math.exp(-dt * 1.8) : 1; mood.on = true; const S = G.scene, c = (t, v) => t.lerp(_c.set(v), k); c(W.skyU.a.value, m.a); c(W.skyU.b.value, m.b); c(S.fog.color, m.fog); c(G.sun.color, m.sun); c(G.hemi.color, m.h1); c(G.hemi.groundColor, m.h2); G.sun.intensity = lerp(G.sun.intensity, m.si * 0.42, k); G.hemi.intensity = lerp(G.hemi.intensity, m.hi * 0.62, k); S.fog.far = lerp(S.fog.far, m.far, k);
  const boss = G.boss.active; Snd.want = G.mood === 'murk' && !boss ? 'hollow' : m.song; const p = G.mode === 'title' ? { x: 0, y: 0, z: 0 } : G.player.p; G.sun.position.set(p.x + 34, p.y + 52, p.z + 28); G.sun.target.position.set(p.x, p.y, p.z); W.dome.position.set(G.camera.position.x, 0, G.camera.position.z); W.clouds.position.set(G.camera.position.x, 0, G.camera.position.z);
}
function step(dt) {
  const I = G.input, P = G.player; I.poll(dt);
  if (G.ui.pad(I)) { I.pressed = {}; }
  G.t += dt; for (const w of G.waits.filter((q) => q.at <= G.t)) { G.waits.splice(G.waits.indexOf(w), 1); w.res(); }
  if (G.mode === 'play' && I.pressed.pause && !G.busy()) { G.pause(); I.pressed = {}; return; }
  if (G.mode !== 'play') { G.ui.tick(dt); I.pressed = {}; return; }
  if (G.freeze > 0) { G.freeze -= dt; return; }
  uTime.value += G.frozen ? 0 : dt; G.save.secs += dt;
  if (!G.busy() && !P.dead && I.pressed.use && !P.held) { const u = G.usable(); if (u && u.go) { u.go(); I.pressed.use = false; } }
  if (!G.frozen) W.update(dt, G.t, P); if (!P.dead) P.update(dt, I); else { P.v.x *= 0.9; P.v.z *= 0.9; P.p.y = Math.max(P.p.y - 6 * dt, W.floor(P.p.x, P.p.z, P.p.y + 0.3).y); P.t += dt; } P.pose(dt); if (P.hidden) P.m.root.visible = P.m.shadow.visible = false;
  for (const n of Object.values(G.npc)) n.update(dt); G.tag.update(dt); for (const e of G.enemies) e.update(dt); for (const d of G.dummies) d.update(dt); for (const a of [...G.items, ...G.shots, ...G.pools]) if (!a.gone) a.update(dt); G.items = G.items.filter((o) => !o.gone); G.shots = G.shots.filter((o) => !o.gone); G.pools = G.pools.filter((o) => !o.gone); if (G.place === 'arena') G.boss.update(dt); for (const g of [...G.ghosts]) g.update(dt); Coin.update(dt, G.t, P.p); Fx.update(dt);
  G.lights.forEach((l, i) => { l.m.visible = !l.got; l.m.scale.setScalar(l.open ? 1 : 0.55); l.m.position.y = l.p.y + Math.sin(G.t * 2 + i) * 0.15; l.m.userData.core.rotation.y += dt; l.m.userData.ring.rotation.set(G.t, G.t * 0.7, 0); });
  for (const r of G.rests) { r.g.rotation.y += dt * 0.4; const up = RESTS.findIndex((q) => q[0] === r.id) > 2; if (!G.busy() && !G.boss.active && G.near(r.p, up ? 3.5 : 11) && Math.abs(P.p.y - r.p.y) < (up ? 1 : 3)) { if (P.hp < P.max && G.near(r.p, 1.5)) { P.hp = Math.min(P.max, P.hp + 45 * dt); if (Math.random() < 0.3) Fx.burst(P.p.x, P.p.y + 0.3, P.p.z, { n: 1, c: '#ffd75e', g: 0, up: 2 }); } if (G.save.place !== r.id) { G.save.place = r.id; G.store(); Snd.play('ready'); G.ui.pop('Rest spot. You’ll come back here if you fall'); } } }
  const d = G.save.done; G.readyG.visible = !!d.climb; if (d.climb && !G.busy() && G.place === 'village') { if (G.near(READY[0], 1.5)) { if (!G.readyIn) { G.readyIn = true; if (d.won) G.enterBoss(); else Story.calling(false); } } else G.readyIn = false; }
  if (d.won && !G.busy() && G.place === 'arena' && G.near(G.portalAt, 1.3) && !G.throughPortal) { G.throughPortal = true; if (d.portal) Story.peek(); }
  // a golden light that lifts you back up the temple after a fall
  const hi = ['terrace', 'ledge', 'high'].includes(G.save.place), low = P.ground && P.p.y < TY + 3 && hyp(P.p.x - TX, P.p.z - TZ) < 28; if (hi && low && !G.lift.visible) { const a = Math.atan2(P.p.x - TX, P.p.z - TZ), k = 3.4; let x = P.p.x + Math.sin(a + PI / 2) * k, z = P.p.z + Math.cos(a + PI / 2) * k; const q = { x, y: P.p.y, z }; W.push(q, 1.2, 1); G.lift.position.set(q.x, landHeight(q.x, q.z), q.z); G.lift.visible = true; G.ui.pop('Step into the golden light to go back up'); } if (G.lift.visible) { if (!hi || G.place !== 'temple') G.lift.visible = false; else if (!G.busy() && low && G.near(G.lift.position, 1.3)) { G.lift.visible = false; Snd.play('portal'); G.fade(() => G.travel(G.save.place)); } }
  if (G.gateT > 0) { G.gateT -= dt * 0.7; W.gate.position.y = -(1 - G.gateT) * 5; if (G.gateT <= 0) W.gate.visible = false; } const bv = W.bellVine; if (bv.grow < 1) { bv.grow += dt * 0.9; bv.g.scale.y = smooth(bv.grow) || 0.02; }
  if (!G.busy()) G.setPlace(); G.ui.tick(dt); Story.update(dt); G.cam.update(dt, I); if (G.later) { const f = G.later; G.later = null; f(); } if ((G.storeT = (G.storeT || 0) + dt) > 15 && !G.busy()) G.store(); I.pressed = {};
}
function render(dt) { blendMood(dt); Snd.update(); G.renderer.shadowMap.needsUpdate = Gfx.f++ % (Gfx.level < 2 ? 2 : 1) === 0; G.renderer.render(G.scene, G.camera); }
let last = 0;
function warmUp() { // prepare the drawing code for pictures with and without shadows now, so changing quality later does not freeze
  const l = Gfx.level; for (const k of [l ? 0 : 1, l]) { Gfx.set(k); G.renderer.compile(G.scene, G.camera); render(1); }
}
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; if (G.manual) return; Gfx.track(ms); const dt = Math.min(0.07, ms / 1000), n = Math.max(1, Math.ceil(dt * 60 - 0.05)); for (let i = 0; i < n; i++) step(dt / n);
  if (G.mode === 'title') { const a = Prefs.calm ? 0.6 : now * 0.00005 + 0.5; G.camera.position.set(Math.sin(a) * 27, 10, Math.cos(a) * 27); G.camera.lookAt(0, 3, 0); uTime.value = now / 1000; W.update(dt, now / 1000, G.player); }
  render(dt);
}
function titleButtons() {
  const s = Save.read(), box = $('titlebtns'), add = (t, q, f) => { const b = document.createElement('button'); b.textContent = t; if (q) b.className = 'quiet'; b.onclick = () => { Snd.start(); f(b); }; box.append(b); }; box.replaceChildren(); if (s && s.done.hello) { add('Continue', 0, () => G.start(s)); let sure = false; add('Start again', 1, (b) => { if (!sure) { sure = true; b.textContent = 'Erase my save and start again?'; return; } G.start(newState()); }); } else add('Play', 0, () => G.start(newState())); box.hidden = false; $('loadtext').hidden = $('loadbar').hidden = true;
}
async function boot(hot) {
  const bar = (k) => { $('loadbar').firstElementChild.style.transform = `scaleX(${k})`; }; bar(0.4); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  try { build(); } catch (e) { console.error(e); $('loadtext').textContent = 'This game needs 3D graphics (WebGL), and this browser couldn’t start them. Try another browser or device.'; return; }
  bar(0.9); G.mood = 'village'; blendMood(1); G.camera.position.set(13, 10, 24); G.camera.lookAt(0, 3, 0); for (const l of G.lights) l.m.scale.setScalar(0.55); for (const n of Object.values(G.npc)) n.update(0); for (const d of G.dummies) d.update(0); G.player.pose(0); G.player.m.root.visible = false; warmUp(); requestAnimationFrame(frame); titleButtons(); if (hot && hot.save) { Save.write(hot.save); titleButtons(); }
  addEventListener('pointerdown', () => Snd.start()); addEventListener('keydown', () => Snd.start()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play') { G.store(); G.pause(); } if (Snd.ctx) Snd.ctx.suspend(); } else if (Snd.ctx) Snd.ctx.resume(); });
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { if (G.mode !== 'title') G.store(); return { save: Save.read() }; });
if (hot && hot.ready) hot.ready((d) => boot(d || {})); else boot((hot && hot.data) || {});
