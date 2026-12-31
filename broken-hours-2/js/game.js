'use strict';
// Ties everything together: the two heroes, places, villagers, scenes, saving and the main loop.
let W, Fx, Coin, Snd;
const MOODS = {
  village: { a: '#4aa8ee', b: '#ffe6c2', fog: '#cfe9ee', sun: '#fff0cf', si: 2.5, h1: '#bfe3ff', h2: '#8a9a5a', hi: 1.15, song: 'woods', far: 230 },
  hollow: { a: '#3f8fb8', b: '#cdeed8', fog: '#a6dcd2', sun: '#ffe9d0', si: 2.0, h1: '#b6e8ee', h2: '#6b7fa8', hi: 1.25, song: 'hollow', far: 170 },
  temple: { a: '#5a9fdc', b: '#ffd49a', fog: '#f2dcb6', sun: '#ffd9a0', si: 2.6, h1: '#cfe0f5', h2: '#a08a5a', hi: 1.1, song: 'temple', far: 230 },
  clear: { a: '#45a7ee', b: '#e4f6ff', fog: '#cdeefa', sun: '#fff4d8', si: 2.5, h1: '#cdeaff', h2: '#7a8aa0', hi: 1.2, song: 'calm', far: 260 },
  memory: { a: '#e8a75a', b: '#fff0c6', fog: '#ffe2ab', sun: '#ffe2a0', si: 2.3, h1: '#ffeccb', h2: '#c99a5a', hi: 1.3, song: 'calm', far: 160 },
  f_land: { a: '#5b90dc', b: '#e9f1ff', fog: '#dde9fb', sun: '#fff1dc', si: 1.8, h1: '#e4eeff', h2: '#8fa4cf', hi: 1.15, song: 'frostfire', far: 260 },
  f_top: { a: '#6a7cc8', b: '#ffd8c0', fog: '#dccfe0', sun: '#ffe6cc', si: 1.8, h1: '#e8e0ff', h2: '#a08aa8', hi: 1.15, song: 'frostfire', far: 240 },
  f_lake: { a: '#5a2438', b: '#ff8a4a', fog: '#b85a48', sun: '#ffd0a0', si: 2.1, h1: '#ffb898', h2: '#7a3f44', hi: 1.35, song: 'volcano', far: 220 },
  f_calm: { a: '#ff9a68', b: '#ffeec4', fog: '#f4cfae', sun: '#fff0cc', si: 2.4, h1: '#ffeedd', h2: '#8a7a70', hi: 1.25, song: 'calm', far: 260 },
};
for (const k of ['f_river', 'f_hub', 'f_west', 'f_east']) MOODS[k] = MOODS.f_land; for (const k of ['f_snip', 'f_gate']) MOODS[k] = MOODS.f_top;

class Npc {
  constructor(id, home, g) { this.id = id; const c = makeCritter(CAST[id]); this.m = c; const [x, z, yaw] = home; this.p = { x, y: landHeight(x, z), z }; this.yaw = this.base = yaw; this.t = Math.random() * 9; this.sh = blob(0.5); g.add(c.root, this.sh); this.a = null; }
  act(k, d) { this.a = { k, d, t: 0 }; } go(x, z) { this.to = { x, z }; } put(x, z, y) { this.to = null; this.p = { x, z, y: y ?? landHeight(x, z) }; }
  update(dt) {
    this.t += dt; const p = this.p, P = G.nearest(p).p; let hop = 0, spin = 0, tip = 0;
    if (this.to) { const dx = this.to.x - p.x, dz = this.to.z - p.z, d = hyp(dx, dz); if (d < 0.2) this.to = null; else { const s = Math.min(d, 5.4 * dt); p.x += dx / d * s; p.z += dz / d * s; W.push(p, 0.4, 1); p.y = landHeight(p.x, p.z); this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 9); hop = Math.abs(Math.sin(this.t * 11)) * 0.25; } }
    else if (!this.dash) { const near = hyp(P.x - p.x, P.z - p.z) < 6; this.yaw = turn(this.yaw, near ? Math.atan2(P.x - p.x, P.z - p.z) : this.base, dt * 4); }
    if (this.a) { const a = this.a; a.t += dt; const k = a.t / a.d; if (k >= 1) this.a = null; else if (a.k === 'hop') hop = Math.abs(Math.sin(k * PI * 2)) * 1.1; else if (a.k === 'spin') spin = smooth(k) * TAU * 3; else if (a.k === 'roll') { tip = k * TAU; hop = 0.2; } }
    this.m.root.position.set(p.x, p.y + hop, p.z); this.m.root.rotation.set(tip, this.yaw + spin, 0); if (this.id === 'cinder') this.m.body.position.x = Math.sin(this.t * 45) * 0.015; this.m.body.scale.y = 1 + Math.sin(this.t * 2.4) * 0.02; this.m.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (hop > 0.05 ? 0.9 + Math.sin(this.t * 30) * 0.6 : this.id === 'floe' ? 0.3 + Math.abs(Math.sin(this.t * 7)) * 0.6 : 0.08); }); this.sh.position.set(p.x, p.y + 0.04, p.z);
  }
}

const G = window.G = {
  mode: 'title', t: 0, sit: 'solo', me: 0, heroes: [], team: null, film: null, quake: 0, scene_: 0, skipping: false, enemies: [], shots: [], pools: [], items: [], waits: [], ghosts: [], freeze: 0, place: 'village', mood: 'village', easy: false, npc: {}, realms: {}, world: 'woods', doors: [], gang: null,
  busy() { return this.scene_ > 0 || this.mode !== 'play' || !!this.ui.talk; },
  wait(s) { return new Promise((res) => { if (this.skipping) return res(); this.waits.push({ at: this.t + s, res }); }); },
  after(f) { this.later = f; },
  async cut(f) { this.scene_++; for (const h of this.heroes) h.v.x = h.v.z = 0; if (this.scene_ === 1) this.skipping = false; try { await f(); } finally { this.scene_--; if (!this.scene_) { this.skipping = false; this.film = null; View.snap(); Ctl.clear(); } } },
  skipScene() { this.skipping = true; this.ui.cutTalk(); this.waits.splice(0).forEach((w) => w.res()); },
  shot(a, b, l, dur) { const V = (v) => new T.Vector3(...v); this.film = { a: V(a), b: V(b), l: V(l), t: 0, dur }; },
  shake(a) { for (const h of this.people) h.cam.shake = Math.max(h.cam.shake, a); },
  // ---------- who is playing ----------
  get people() { return this.sit === 'solo' ? [this.heroes[this.me]] : this.heroes; }, // the heroes that a real person is moving
  as(i, f) { const p = this.player, I = this.input; this.player = this.heroes[i]; this.input = Ctl.hands[this.sit === 'solo' ? 0 : i]; try { return f(); } finally { this.player = p; this.input = I; } },
  me_(i) { this.me = i; this.player = this.heroes[i]; this.input = Ctl.hands[0]; },
  setSit(s) { this.sit = Prefs.sit = s; Save.writePrefs(Prefs); document.body.classList.remove('solo', 'side', 'face'); document.body.classList.add(s); if (s !== 'solo') this.me_(0); const y = this.player.cam.yaw; for (const h of this.heroes) { h.wait = false; if (s !== 'solo') { h.cam.yaw = y; h.cam.pitch = 0.36; } } Ctl.clear(); this.ui.w = {}; for (const h of this.ui.halves) h.was = {}; View.size(); View.snap(); },
  swap(auto) { const old = this.player, n = this.heroes[1 - this.me]; if (this.team || !this.save.done.wren) return; if (n.dead) { if (!auto) this.ui.pop(`${n.name} needs help first!`); return; } n.cam.yaw = old.cam.yaw; n.cam.pitch = old.cam.pitch; n.cam.d = old.cam.d; n.cam.t.copy(old.cam.t); this.me_(n.i); old.chg = 0; const w = old.wait_; n.wait = false; n.stuck = old.stuck = 0; old.wait = !!w; Snd.play('ready'); Fx.burst(n.p.x, n.p.y + 1, n.p.z, { n: 14, c: n.i ? ['#ffc531', '#fff2cf'] : ['#ff9fa8', '#ffffff'], up: 5 }); },
  waitCome() { const o = this.heroes[1 - this.me], h = this.player; if (!this.save.done.swap || o.dead) return; o.wait = !o.wait; h.wait_ = false; Snd.play('ui'); if (o.wait) h.wait_ = false; else if (hyp(o.p.x - h.p.x, o.p.z - h.p.z) > 9 && h.ground) o.jumpTo(h); this.ui.pop(o.wait ? `${o.name} waits here` : `${o.name} is coming!`); },
  face(id) { // look at somebody who is talking; whoever is closest answers, and the other one comes along
    const n = this.npc[id], P = this.people.reduce((a, b) => hyp(a.p.x - n.p.x, a.p.z - n.p.z) <= hyp(b.p.x - n.p.x, b.p.z - n.p.z) ? a : b); let dx = n.p.x - P.p.x, dz = n.p.z - P.p.z, d = hyp(dx, dz) || 1; const o = this.heroes[1 - P.i], fx = dx / d, fz = dz / d;
    if (d < 1.5 || d > 4.5) { const k = d < 1.5 ? 1.8 : 2.6, x = n.p.x - fx * k, z = n.p.z - fz * k, y = W.floor(x, z, n.p.y + 1).y; if (Math.abs(y - n.p.y) < 1.4 && !W.blocked(x, y + 0.8, z)) { P.place(x, y, z); dx = fx * k; dz = fz * k; d = k; } }
    { let x = P.p.x - fz * 1.3 - fx * 0.2, z = P.p.z + fx * 1.3 - fz * 0.2; if (W.blocked(x, P.p.y + 0.8, z) || Math.abs(W.floor(x, z, P.p.y + 0.6).y - P.p.y) > 0.8) { x = P.p.x - fx * 1.1; z = P.p.z - fz * 1.1; } if (!o.dead && !o.wait && hyp(o.p.x - n.p.x, o.p.z - n.p.z) > 1) o.place(x, W.floor(x, z, P.p.y + 0.6).y, z); }
    for (const h of this.heroes) h.yaw = Math.atan2(n.p.x - h.p.x, n.p.z - h.p.z); n.yaw = Math.atan2(-dx, -dz); const mx = (n.p.x + P.p.x) / 2, mz = (n.p.z + P.p.z) / 2, px = dz / d, pz = -dx / d, y = P.p.y, s = W.blocked(mx + px * 5, y + 2, mz + pz * 5) ? -1 : 1; this.shot([mx + px * 5.4 * s, y + 2.4, mz + pz * 5.4 * s], [mx + px * 4.6 * s, y + 2, mz + pz * 4.6 * s], [mx, y + 0.95, mz], 7);
  },
  async fade(f) { $('veil').style.opacity = 1; const sk = this.skipping; this.skipping = false; await this.wait(0.4); await f(); await this.wait(0.12); $('veil').style.opacity = 0; this.skipping = sk; },
  whiteout() { const v = $('veil'); if (Prefs.calm) return; v.style.background = '#fff3cf'; v.style.opacity = 0.9; setTimeout(() => { v.style.opacity = 0; setTimeout(() => { v.style.background = ''; }, 400); }, 160); },
  near(p, r) { return this.people.some((h) => !h.dead && hyp(p.x - h.p.x, p.z - h.p.z) < r); },
  nearest(p) { const [a, b] = this.heroes, d = (h) => hyp(h.p.x - p.x, h.p.z - p.z) + (h.dead ? 1000 : 0); return d(a) <= d(b) ? a : b; },
  dangers() { const l = this.boss.active && this.boss.dangers ? this.boss.dangers() : []; for (const s of this.shots) l.push({ x: s.b.x, z: s.b.z, r: s.o.r }); return l; },
  putAll(x, y, z, yaw) { this.heroes.forEach((h, i) => { const s = (i ? 1 : -1) * 0.9, c = Math.cos(yaw ?? 0), q = { x: x - s * c, z: z + s * Math.sin(yaw ?? 0) }, f = W.floor(q.x, q.z, y + 1).y, ok = Math.abs(f - y) < 1.2 && !W.blocked(q.x, f + 0.8, q.z); if (h.dead) h.rise(h.max); h.held = null; h.place(ok ? q.x : x, ok ? f : y, ok ? q.z : z, yaw); }); if (yaw !== undefined) for (const h of this.heroes) h.cam.yaw = yaw + PI; View.snap(); },

  // ---------- targets and pickups ----------
  targets(pl) { const l = this.enemies.filter((e) => e.alive); for (const d of this.dummies) l.push(d); for (const h of W.hits) if (!h.off) l.push(h); if (this.boss.active) l.push(...this.boss.targets(pl)); return l; },
  aims() { const l = this.boss.aims(); for (const e of this.enemies) if (e.alive) l.push(e.aim); return l; },
  usable() {
    const P = this.player, p = P.p; if (P.dead || this.team) return null; if (P.held) return { label: 'Throw', go: null }; let best = null, m = 1e9; const c = (q, r, label, go) => { const d = hyp(q.x - p.x, q.z - p.z); if (d < r && Math.abs(q.y - p.y) < 1.8 && d < m) { m = d; best = { label, go }; } };
    for (const o of this.items) if (o.state === 'loose') c(o.p, 1.7, 'Pick up', () => P.take(o)); if (this.boss.active || this.gang) return best;
    for (const n of Object.values(this.npc)) if (!this.tag.on) c(n.p, 2.9, Shop.keepers[n.id] && !Story.wantsTalk(n.id) ? 'Shop' : 'Talk to ' + CAST[n.id].name, () => Story.wantsTalk(n.id) ? Story.finish() : Story.running || Story.chat(n.id)); for (const h of this.chests) if (!h.open) c(h.p, 2, 'Open the chest', () => h.go());
    const o = this.heroes[1 - P.i]; if (!best && this.sit !== 'solo' && !o.dead && o.ground && P.ground && hyp(o.p.x - p.x, o.p.z - p.z) > 24 && !W.lavaAt(o.p.x, o.p.z)) best = { label: `Go to ${o.name}`, go: () => P.jumpTo(o) }; return best;
  },
  addCoins(n) { this.save.coins += n; Snd.play('coin'); },
  eat() { const P = this.player; if (this.save.snacks < 1) return; if (P.hp >= P.max) return P.tell('You’re already full'); this.save.snacks--; for (const h of this.sit === 'solo' ? this.heroes : [P]) if (!h.dead) h.hp = Math.min(h.max, h.hp + 45); Snd.play('eat'); Fx.burst(P.p.x, P.p.y + 0.8, P.p.z, { n: 14, c: ['#ffd75e', '#ff8a7a'], up: 3, g: 1 }); },
  foe(k, x, z, o) { const e = new Crab(this.R.g, k, x, z, o); this.enemies.push(e); return e; },

  // ---------- Memory Lights ----------
  touchLight(i) { const l = this.lights[i]; return l.open && this.people.some((h) => !h.dead && hyp(l.p.x - h.p.x, l.p.y - h.p.y - 0.6, l.p.z - h.p.z) < 2.1); },
  async memory(i, title, lines) {
    const l = this.lights[i].p, was = this.mood, M = this.R.mem[i]; await this.cut(async () => {
      Snd.play('memory'); Fx.burst(l.x, l.y, l.z, { n: 40, c: ['#ffd75e', '#fff3c2', '#ffb8dc'], speed: 5, up: 4, g: 1, life: 1.4 }); await this.wait(0.7); this.lights[i].got = true; const at = M.at, F = []; let foes = [];
      await this.fade(() => { $('glowveil').style.opacity = 1; this.mood = 'memory'; for (const h of this.heroes) h.hidden = true; foes = this.enemies; this.enemies = []; for (const e of foes) (e.pal || e.m).root.visible = false; F.push(M.show()); const r = 6; this.shot([at[0] + r, at[1] + r * 0.45, at[2] + r], [at[0] + r * 0.4, at[1] + r * 0.32, at[2] + r * 1.05], [at[0], at[1] + 1, at[2]], 12); });
      this.ui.place(title, 'A golden memory'); await this.wait(1.6); for (const t of lines) await say('', t); await this.fade(() => { F.forEach((f) => f.remove()); this.enemies = foes; $('glowveil').style.opacity = 0; this.mood = was; this.film = null; for (const h of this.heroes) { h.hidden = false; if (h.dead) h.rise(h.max); h.hp = h.max; } View.snap(); });
    });
  },

  // ---------- world changes ----------
  openPortal() { const d = this.save.done; for (const q of this.doors) q.g.visible = !!q.open(d); },
  use(id) { // switch to a world, building it the first time
    if (!this.realms[id]) this.realms[id] = buildRealm(REALMS[id]); this.enemies.forEach((e) => e.gone()); this.enemies = []; this.clearShots(); if (this.boss && this.boss.active) this.boss.stop(); for (const h of this.heroes) h.held = null; const r = this.realms[id]; for (const q of Object.values(this.realms)) q.g.visible = q === r; W = r.W; Coin = r.coin; if (this.R) this.realms[this.world].items = this.items; this.R = r; this.world = id; for (const k of ['npc', 'lights', 'chests', 'rests', 'items', 'dummies', 'boss', 'doors', 'readyG']) this[k] = r[k]; this.place = ''; this.tag.on = false; this.gang = null; this.team = null; Coin.loose = [];
  },
  populate() { const s = this.save, d = s.done, r = this.R; s.world = this.world; for (const e of this.enemies) e.gone(); this.enemies = []; for (const [k, x, z, o] of r.foes) this.foe(k, x, z, { ...o }); this.clearShots(); this.boss.active = false; this.lights.forEach((l, i) => { l.got = !!d[r.got[i]]; l.open = false; }); r.setup(d); this.openPortal(); this.chests.forEach((c) => c.set(s.chests.includes(c.id))); this.homeAll(); },
  async cross(to) { // through a portal
    if (this.crossing) return; this.crossing = true; const st = Story.step; if (st && st.gate && !Story.away && (!st.to || st.to === to)) this.save.done[st.id] = true; Snd.play('portal'); await this.cut(async () => { await this.fade(() => { const b = REALMS[to].back; this.use(to); this.populate(); for (const h of this.heroes) { if (h.dead) h.rise(h.max); h.hp = h.max; } this.putAll(b.x, landHeight(b.x, b.z), b.z, b.yaw); this.save.place = this.R.rests_[0][0]; this.doorIn = true; this.setPlace(true); }); }); this.ui.place(this.R.name, 'You went through the portal'); this.store(); this.crossing = false; await Story.begin();
  },
  homeAll() { for (const [id, n] of Object.entries(this.npc)) { n.put(this.R.home[id][0], this.R.home[id][1]); n.dash = null; } this.R.settle(this.save.done); },
  travel(id) { const L = this.R.rests_, r = L.find((q) => q[0] === id) || L[0], y = r[3] ?? landHeight(r[1], r[2]); this.putAll(r[1], y, r[2] + (r[3] === undefined ? 1.6 : 0), PI); this.save.place = r[0]; this.setPlace(true); },
  oops(h) { // fell off the world: back to where it was safe
    if (h.ai) { const L = this.player; h.v.y = 0; if (L.ground && !L.dead) h.jumpTo(L); else h.place(h.safe.x, h.safe.y, h.safe.z); return; } if (h.falling) return; const go = () => { h.hp = Math.max(10, h.hp - (this.boss.active ? 10 : 4)); h.back(); h.inv = 1.5; this.as(h.i, () => h.cam.snap()); }; Snd.play('lose'); if (this.sit !== 'solo') return go(); h.falling = true; this.fade(go).then(() => { h.falling = false; });
  },

  // ---------- losing and winning ----------
  fell(h) { const o = this.heroes[1 - h.i], early = !this.save.done.wren; if (o.dead || early) { this.lose(); return; } if (this.sit === 'solo' && h.i === this.me) { this.swap(true); this.ui.pop(`${h.name} fell over! Stand close to help`); } else if (this.sit !== 'solo') this.ui.pop(`${h.name} fell over!`); },
  async lose() {
    if (this.losing) return; this.losing = true; const B = this.boss, boss = B.active, gang = !!this.gang, H = this.heroes; Snd.play('lose'); const up = () => { for (const h of H) { if (h.dead) h.rise(h.max); h.hp = h.max; } };
    if (!boss && !gang) { await this.wait(1.5); await this.fade(() => { up(); this.enemies.forEach((e) => { if (e.alive) { e.hp = e.max; Object.assign(e.p, e.home); e.st = 'idle'; } }); this.travel(this.save.place); }); this.ui.pop('You wake up feeling better'); this.losing = false; return; }
    const lost = Math.min(100, this.save.coins), p = this.player.p; this.save.coins -= lost; this.save.losses++; Coin.spill(p.x, p.y, p.z, Math.min(24, Math.ceil(lost / 4)), false); if (lost) this.ui.pop(`-${lost} coins`, 'bad'); this.store(); await this.wait(2);
    let r = 0; await this.cut(async () => { r = await this.ui.ask(`${boss ? B.name : 'Captain Snip'} wins this time`, lost ? `You lost ${lost} coins. The fight starts again from the beginning.` : 'The fight starts again from the beginning.', ['Try again', 'Take a rest first']); if (this.save.losses % 5 === 0 && !this.easy) { const h = await this.ui.ask(...this.R.helper, ['No thanks, we can do it', 'Yes please']); this.easy = this.save.easy = h === 1; } await this.fade(() => { this.clearShots(); up(); if (boss) { B.stop(); B.reset(); if (r) this.travel(this.R.refuge); else this.toArena(); } else { FireStory.stopGang(); if (r) this.travel('f_top'); else this.putAll(FX(0), fireLand(FX(0), FZ(132)), FZ(132), PI); } }); });
    if (boss) { if (!r) B.begin(); } else if (r) Story.step.on = false; else FireStory.gang(); this.losing = false; this.store();
  },
  clearShots() { [...this.shots, ...this.pools].forEach((s) => s.remove()); this.shots = []; this.pools = []; },
  toArena() { const f = this.R.fight; this.putAll(f.x, f.y, f.z, PI); this.setPlace(); },
  async enterBoss() { if (this.entering) return; this.entering = true; const R = this.R, won = this.save.done[R.won]; await this.cut(async () => { Snd.play('portal'); await this.fade(() => { for (const h of this.heroes) { if (h.dead) h.rise(h.max); h.hp = h.max; } this.homeAll(); R.wake(); this.toArena(); if (won) R.setup(this.save.done); else this.boss.reset(); }); this.ui.place(...PLACES[R.arena].slice(2)); if (!won && !this.save.met[R.met]) { this.save.met[R.met] = true; await R.intro(); } if (!won) this.toArena(); }); if (!won) this.boss.begin(); this.entering = false; },
  bossWon() { for (const h of this.heroes) h.inv = 9; this.clearShots(); this.team = null; this.R.victory().then(() => { this.boss.active = this.boss.dead = false; this.boss.calm(true); }); },

  // ---------- saving ----------
  store() { this.save.got = [...this.save.gotSet]; const { gotSet, ...s } = this.save; const ok = Save.write(s); if (!ok && !Cloud.doc && !this.warned) { this.warned = true; this.ui.pop('This browser isn’t letting me save!', 'bad'); } this.storeT = 0; },
  async start(s, sit) { // put the world in the state the save describes
    this.save = s; s.gotSet = new Set(s.got); const d = s.done; this.easy = !!s.easy; $('title').hidden = true; $('play').hidden = false; this.mode = 'play'; document.activeElement && document.activeElement.blur(); this.me_(0); this.heroes.forEach((h) => { h.hidden = h.dead = false; h.m.setLook(s.wear[h.i]); h.hp = h.max; h.cool = h.cool2 = 0; });
    this.doorIn = true; this.use(REALMS[s.world] ? s.world : 'woods'); this.populate(); if (d.film) this.travel(s.place); else { this.putAll(0, 0, 16, PI); this.setPlace(true); } for (const h of this.ui.halves) h.root.querySelector('.hud').hidden = false; this.setSit(sit || Prefs.sit); await Story.begin();
  },
  pause() { if (this.mode !== 'play' || this.scene_ || this.ui.talk) return; Menu.open(); },
  setPlace(quiet) { const p = this.player.p; let b = 'village', m = 1e9; for (const [k, v] of Object.entries(PLACES)) { const d = hyp(v[0] - p.x, v[1] - p.z); if (d < m) { m = d; b = k; } } const R = this.R, fight = b === R.arena; if (b !== this.place) { this.place = b; this.mood = b === 'tree' ? 'hollow' : b; if (!quiet && !fight && PLACES[b][2]) this.ui.place(PLACES[b][2], PLACES[b][3]); } if (fight) this.mood = this.save.done[R.won] ? R.clear : R.mad; },
};

G.tag = { // the squirrel twins' game: hop, then dash past you
  on: false, n: 0, begin(goal, free) { Object.assign(this, { on: true, n: 0, goal, free, t: -0.8, who: 0, st: 'wait' }); },
  update(dt) {
    if (!this.on || G.busy()) return; this.t += dt; if (!this.who_ || this.st === 'wait') this.who_ = G.people.reduce((a, b) => hyp(a.p.x, a.p.z) < hyp(b.p.x, b.p.z) ? a : b); const P = this.who_.p, n = G.npc[this.who ? 'pom' : 'pip'], p = n.p, dx = P.x - p.x, dz = P.z - p.z, d = hyp(dx, dz) || 1;
    if (hyp(P.x, P.z) > 38) { this.t = 0; this.st = 'wait'; n.dash = n.to = null; if (this.free) { this.on = false; G.homeAll(); } else if (!this.told) { this.told = true; G.ui.pop('Pip and Pom are waiting in the village'); } return; } this.told = false;
    if (this.st === 'wait') { if (d > 7) { n.go(P.x - dx / d * 5.5, P.z - dz / d * 5.5); if (this.t > 5) { this.t = 0; for (let i = 0; i < 12; i++) { const a = i * 0.53 + this.n, x = P.x + Math.sin(a) * 5, z = P.z + Math.cos(a) * 5; if (edgeDist(x, z) > 2 && !W.blocked(x, P.y + 0.8, z)) { n.put(x, z); Fx.burst(x, n.p.y + 0.5, z, { n: 10, c: '#fff1d6' }); break; } } } } else if (this.t > 0.6) { n.to = null; this.st = 'hop'; this.t = 0; n.act('hop', 0.8); Snd.play('jump'); } }
    else if (this.st === 'hop' && this.t > 0.85) { this.st = 'dash'; this.t = 0; n.dash = { x: dx / d, z: dz / d }; n.yaw = Math.atan2(dx, dz); this.res = 0; Snd.play('roll'); }
    else if (this.st === 'dash') { const s = 11 * dt; if (edgeDist(p.x + n.dash.x, p.z + n.dash.z) > 2) { p.x += n.dash.x * s; p.z += n.dash.z * s; W.push(p, 0.4, 1); p.y = landHeight(p.x, p.z); } n.act('hop', 0.3); if (!this.res && d < 2.3 && this.who_.rollT > 0.05) { this.res = 1; this.n++; Snd.play('perfect'); G.ui.pop(['Whoosh!', 'So close!', 'Can’t catch you!'][this.n % 3]); } if (!this.res && d < 0.95) { this.res = 2; Snd.play('no'); G.ui.pop('Tagged! Roll just before they reach you'); } if (this.t > 1) { n.dash = null; this.st = 'wait'; this.t = 0; this.who = 1 - this.who; if (this.free && this.n >= this.goal) { this.on = false; Coin.spill(P.x, P.y, P.z, 5); G.ui.pop('You win! Five coins from the twins'); G.homeAll(); } } }
  },
};

const Menu = {
  open() {
    const sl = (id, l, v, max = 1) => `<div class="row"><label for="${id}">${l}</label><input type="range" id="${id}" min="0" max="${max}" step="0.05" value="${v}"></div>`, solo = G.sit === 'solo', d = G.save.done, how = (i) => { const n = Ctl.hands[i].device, L = LABELS[n === 'key' && !solo ? 'key' + i : n]; return `Move: ${L.move}. Look: ${L.cam}. Jump: ${L.jump}${solo || !i ? ' (hold it to float as Mallow)' : ''}. Hit: ${L.attack} (hold for a big hit). Roll: ${L.roll} (hold to slide).${d.wren ? ` ${solo ? 'Glow or Dash' : i ? 'Dash' : 'Glow'}: ${solo || !i ? L.glow : n === 'touch' ? 'Dash' : L.glow}.` : ''}${d.gifts ? ` ${solo ? 'Bubble or Fire Paws' : i ? 'Fire Paws' : 'Bubble'}: ${solo || !i ? L.gift : n === 'touch' ? 'Paws' : L.gift}.` : ''}${d.burr ? ` TEAM: ${L.team}.` : ''}${solo && d.wren ? ` Swap: ${L.swap}.` : ''}${solo && d.swap ? ` Wait or Come: ${L.wait}.` : ''} Talk, pick up, throw: ${L.use}. Eat a berry bun: ${L.snack}.`; };
    const safe = !G.boss.active && !G.gang; G.ui.open(`<h2>Paused</h2><p>${Story.goalText()}</p><div class="stack"><button data-a="go">Keep playing</button><button class="quiet" data-a="stuck">I’m stuck: go back to a safe place</button>${safe && G.save.done.film ? `<button class="quiet" data-a="home">Go to ${G.R.hubName}</button>` : ''}${Story.step && Story.step.skip && !Story.away && !G.boss.active ? '<button class="quiet" data-a="skip">Skip this part</button>' : ''}${Story.away && safe ? '<button class="quiet" data-a="next">Go to the next part of the story</button>' : ''}</div>
      <h3>Players</h3><div class="stack">${SITS.map(([k, l]) => `<button class="${k === G.sit ? '' : 'quiet'}" data-sit="${k}">${l}${k === G.sit ? ' ✓' : ''}</button>`).join('')}</div>
      <h3>Controls</h3>${solo ? `<p>${how(0)}</p>` : `<p><b>Mallow.</b> ${how(0)}</p><p><b>Marsh.</b> ${how(1)}</p>`}<h3>Settings</h3>${sl('s-music', 'Music', Prefs.music)}${sl('s-sfx', 'Sounds', Prefs.sfx)}${sl('s-look', 'Camera speed', Prefs.look, 2)}<div class="row"><label for="s-inv">Flip camera up and down</label><input type="checkbox" id="s-inv" ${Prefs.invert ? 'checked' : ''}></div><div class="row"><label for="s-calm">Less shaking and flashing</label><input type="checkbox" id="s-calm" ${Prefs.calm ? 'checked' : ''}></div>${G.save.losses >= 5 || G.easy ? `<div class="row"><label for="s-easy">Cinder’s help (attacks hurt half as much)</label><input type="checkbox" id="s-easy" ${G.easy ? 'checked' : ''}></div>` : ''}<div class="row"><label for="s-q">Picture quality</label><select id="s-q">${[['auto', 'Automatic'], ['0', 'Fastest'], ['1', 'Low'], ['2', 'Medium'], ['3', 'Best']].map(([v, n]) => `<option value="${v}" ${String(Prefs.quality) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><p>Speed just now: ${Gfx.ms ? Math.round(1000 / Gfx.ms) : '–'} pictures a second, quality ${['fastest', 'low', 'medium', 'best'][Gfx.level]}.</p>`);
    const on = (id, f) => { const e = $(id); if (e) e.oninput = () => { f(e); Save.writePrefs(Prefs); }; }; on('s-music', (e) => { Prefs.music = +e.value; Snd.volumes(); }); on('s-sfx', (e) => { Prefs.sfx = +e.value; Snd.volumes(); }); on('s-look', (e) => { Prefs.look = Math.max(0.1, +e.value); }); on('s-inv', (e) => { Prefs.invert = e.checked; }); on('s-calm', (e) => { Prefs.calm = e.checked; }); on('s-easy', (e) => { G.easy = G.save.easy = e.checked; }); on('s-q', (e) => { Prefs.quality = e.value; Gfx.set(e.value === 'auto' ? Gfx.level : +e.value); });
    $('panelbox').querySelectorAll('[data-sit]').forEach((b) => { b.onclick = () => { G.ui.close(); Snd.play('ui'); G.setSit(b.dataset.sit); }; });
    $('panelbox').querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { const a = b.dataset.a; G.ui.close(); Snd.play('ui'); if (a === 'stuck') { if (G.boss.active) G.toArena(); else if (G.gang) G.putAll(FX(0), fireLand(FX(0), FZ(132)), FZ(132), PI); else G.fade(() => G.travel(G.save.place)); } if (a === 'home') G.fade(() => G.travel(G.R.hub)); if (a === 'skip') Story.skipStep(); if (a === 'next') G.cross(Story.step.world || 'woods'); }; });
  },
};
const SITS = [['solo', 'One player'], ['side', 'Two players, side by side'], ['face', 'Two players, face to face']];

const Gfx = { // picture quality follows how fast the device is
  level: 2, acc: 0, n: 0, good: 0, slow: 23, f: 0,
  set(l) { this.level = l; const r = G.renderer; r.setPixelRatio(Math.min(devicePixelRatio || 1, [0.7, 1, 1.5, 2][l])); View.size(); G.sun.castShadow = l > 0; const s = [512, 1024, 1536, 2048][l]; if (G.sun.shadow.mapSize.x !== s) { G.sun.shadow.mapSize.set(s, s); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } } for (const q of Object.values(G.realms)) for (const g of q.W.grass) g.m.count = Math.ceil(g.n * [0.25, 0.5, 0.8, 1][l]); this.f = 0; for (const c of [...View.cams, View.full]) c.far = l ? 900 : 700; },
  track(ms) { // about once a second, compare the average frame with what looks smooth
    if (document.hidden || ms > 2000) return; this.acc += ms; this.n++; if (this.acc < 1100 || this.n < 4) return; const a = this.acc / this.n; this.acc = this.n = 0; this.ms = a; if (Prefs.quality !== 'auto') return;
    if (this.was) { const w = this.was; this.was = null; if (a > w.a * 0.93 && w.a < 36) { this.slow = 42; this.topped = true; return this.set(w.l); } } // still 30 a second: the device is saving battery, so low quality would not help
    if (a > this.slow && this.level > 0) { this.was = { a, l: this.level }; this.good = 0; if (this.lifted) this.topped = true; this.set(Math.max(0, this.level - (a > 45 ? 2 : 1))); }
    else if (a < 17.5 && this.level < 3 && !this.topped && ++this.good > 7) { this.topped = this.lifted = true; this.set(this.level + 1); }
  },
};

function build() {
  View.setup(); const sc = G.scene; G.save = newState(); G.save.gotSet = new Set(); Ctl.init($('view')); G.input = Ctl.hands[0]; Snd = new Sound(); G.ui = new UI(); Fx = new Particles(sc); G.heroes = [0, 1].map((i) => { const h = new Player(sc, i); h.cam = new Cam(); h.hand = new Hand(i); h.hand.world = { x: 0, z: 0 }; return h; }); G.player = G.heroes[0];
  G.lift = disc(0xffc65c); G.lift.scale.setScalar(0.85); sc.add(G.lift); G.use('woods'); Gfx.set(Prefs.quality === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 1 : 2) : +Prefs.quality); View.size(); addEventListener('resize', () => View.size());
}
const disc = (c = 0xa56cff) => { const g = new T.Group(); g.add(one('ring', '#d3a6ff', 0, 0.12, 0, 1.6, 1.6, 0.5, PI / 2).mesh(MAT.glow, false)); const h = halo(c, 5, 0.6); h.position.y = 0.8; g.add(h); g.visible = false; return g; };
function makeDoor([c1, c2]) {
  const p = new T.Group(), col = (c) => { const q = new T.Color(c); return `vec3(${q.r.toFixed(3)}, ${q.g.toFixed(3)}, ${q.b.toFixed(3)})`; };
  p.add(new Builder(4).add('ring', '#ffd75e', 0, 2, 0, 1.9, 1.9, 1.4, 0, 0, 0, 0.2).add('rock', '#8593aa', -1.7, 0.3, 0, 0.8, 0.6, 0.7).add('rock', '#6d7b93', 1.7, 0.3, 0, 0.8, 0.6, 0.7).mesh());
  const s = new T.Mesh(new T.CircleGeometry(1.8, 9), new T.ShaderMaterial({ uniforms: { uT: uTime }, side: T.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float uT; varying vec2 v; void main(){ float r = length(v) * 2., a = atan(v.y, v.x); float k = floor(fract(a * .955 + r * 1.6 - uT * .35) * 3.) / 3.; gl_FragColor = vec4(mix(${col(c1)}, ${col(c2)}, k) + (1. - r) * .25, 1.); }` })); s.position.y = 2; const h = halo(new T.Color(c1), 8, 0.6); h.position.y = 2; p.add(s, h); return p;
}
function buildRealm(R) {
  const g0 = new T.Group(), old = W; G.scene.add(g0); W = R.make(g0); const w = W, r = { ...R, rests_: R.rests, g: g0, W: w, coin: new Coins(g0, w.coins, R.first), boss: R.boss(g0), npc: {}, items: [] };
  for (const id of R.cast) r.npc[id] = new Npc(id, R.home[id], g0); r.dummies = (w.dummies || []).map(([x, z]) => new Dummy(g0, x, z)); if (R.id === 'woods') for (const [x, z] of [[11, -150], [13, -150.8], [15, -152], [3, -160], [22, -160]]) r.items.push(new Throwable(g0, 'rock', x, landHeight(x, z) + 0.45, z));
  r.lights = R.lights.map((p, i) => { const m = makeLight(i); m.position.set(p.x, p.y, p.z); g0.add(m); return { m, p, open: false, got: false }; });
  r.chests = Object.entries(W.chestAt).map(([id, [x, y, z]]) => { const g = new T.Group(), lid = new T.Group(); g.add(new Builder(2).add('box', '#a5673c', 0, 0.35, 0, 1.3, 0.7, 0.9).add('box', '#ffc531', 0, 0.4, 0.46, 0.24, 0.3, 0.06).add('box', '#c98e22', 0, 0.1, 0, 1.36, 0.14, 0.96).mesh()); lid.position.set(0, 0.7, -0.45); lid.add(new Builder(3).add('cyl', '#b87646', 0, 0, 0.45, 0.45, 1.3, 0.45, 0, 0, PI / 2).mesh()); g.add(lid); g.position.set(x, y, z); if (id !== 'temple') g.rotation.y = PI / 2; g0.add(g); W.box(x, z, 0.65, 0.5, y - 1, y + 0.9, { thin: true }); const c = { id, p: { x, y, z }, open: false, set(o) { c.open = o; lid.rotation.x = o ? -1.7 : 0; }, go() { c.set(true); G.save.chests.push(id); Snd.play('buy'); Snd.play('memory'); Coin.spill(x, y + 0.6, z, 15); G.ui.pop('A secret stash of coins!'); G.store(); } }; return c; });
  r.rests = R.rests.map(([id, x, z, y0]) => { const y = y0 ?? landHeight(x, z), b = new Builder(5), g = new T.Group(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; b.add('leaf', i % 2 ? '#ffd75e' : '#ffb02e', Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95, 0.42, 0.08, 0.2, 0, -a, 0); } b.add('drum', '#fff3c2', 0, 0.05, 0, 0.6, 0.08, 0.6); g.add(b.mesh(MAT.glow, false)); const h = halo(0xffc65c, 3.4, 0.5); h.position.y = 0.6; g.add(h); g.position.set(x, y, z); g0.add(g); return { id, p: { x, y, z }, g, up: y0 !== undefined }; });
  r.readyG = disc(); if (R.ready) r.readyG.position.set(R.ready.x, landHeight(R.ready.x, R.ready.z), R.ready.z); g0.add(r.readyG);
  r.doors = R.doors.map((q) => { const p = { ...q.p, y: landHeight(q.p.x, q.p.z) }, g = makeDoor(q.c); g.position.set(p.x, p.y, p.z); g.visible = false; g0.add(g); return { ...q, p, g }; });
  if (old) for (const q of w.grass) q.m.count = Math.ceil(q.n * [0.25, 0.5, 0.8, 1][Gfx.level]); W = old || w; return r;
}

const mood = {}; // the look of the sky and light, blended towards the current place
function blendMood(dt) {
  const m = MOODS[G.mood], k = mood.on ? 1 - Math.exp(-dt * 1.8) : 1; mood.on = true; const S = G.scene, c = (t, v) => t.lerp(_c.set(v), k), Y = G.sky; c(Y.skyU.a.value, m.a); c(Y.skyU.b.value, m.b); S.fog.near = lerp(S.fog.near, m.near ?? 40, k); c(S.fog.color, m.fog); c(G.sun.color, m.sun); c(G.hemi.color, m.h1); c(G.hemi.groundColor, m.h2); G.sun.intensity = lerp(G.sun.intensity, m.si * 0.42, k); G.hemi.intensity = lerp(G.hemi.intensity, m.hi * 0.62, k); S.fog.far = lerp(S.fog.far, m.far, k);
  const boss = G.boss.active; Snd.want = G.mode === 'title' ? 'woods' : boss && !G.boss.dead ? 'volcano' : G.gang ? 'snips' : G.mood === G.R.mad ? G.R.madSong || m.song : m.song;
}
function step(dt) {
  Ctl.poll(dt); const H = G.heroes, hands = Ctl.hands, clear = () => { for (const h of hands) h.pressed = {}; }; for (const I of hands) if (G.ui.pad(I)) I.pressed = {};
  G.t += dt; for (const w of G.waits.filter((q) => q.at <= G.t)) { G.waits.splice(G.waits.indexOf(w), 1); w.res(); }
  if (G.mode === 'play' && hands.some((h) => h.pressed.pause) && !G.busy()) { G.pause(); clear(); return; }
  if (G.mode !== 'play') { G.ui.tick(dt); clear(); return; }
  if (G.freeze > 0) { G.freeze -= dt; return; }
  uTime.value += dt; G.save.secs += dt; if (G.sit === 'solo' && !G.busy()) { if (hands[0].pressed.swap) G.swap(); if (hands[0].pressed.wait) G.waitCome(); }
  if (!G.busy()) for (const h of G.people) G.as(h.i, () => { if (G.input.pressed.use && !h.held) { const u = G.usable(); if (u && u.go) { G.input.pressed.use = false; u.go(); } } });
  G.sky.clouds.rotation.y += dt * 0.004; W.update(dt, G.t); for (const h of H) { if (h.ai) { h.think(dt); G.as(h.i, () => { h.update(dt, h.hand); }); } else G.as(h.i, () => h.update(dt, G.input)); } Team.update(dt); for (const h of H) { h.pose(dt); if (h.hidden) h.m.root.visible = h.m.shadow.visible = false; }
  for (const n of Object.values(G.npc)) n.update(dt); G.tag.update(dt); for (const e of [...G.enemies]) e.update(dt); for (const d of G.dummies) d.update(dt); for (const a of [...G.items, ...G.shots, ...G.pools]) if (!a.gone) a.update(dt); G.items = G.items.filter((o) => !o.gone); G.shots = G.shots.filter((o) => !o.gone); G.pools = G.pools.filter((o) => !o.gone); if (G.boss.near()) G.boss.update(dt); if (G.R.tick) G.R.tick(dt); for (const g of [...G.ghosts]) g.update(dt); Coin.update(dt, G.t); Fx.update(dt);
  G.lights.forEach((l, i) => { l.m.visible = !l.got; l.m.scale.setScalar(l.open ? 1 : 0.55); l.m.position.y = l.p.y + Math.sin(G.t * 2 + i) * 0.15; l.m.userData.core.rotation.y += dt; l.m.userData.ring.rotation.set(G.t, G.t * 0.7, 0); });
  for (const r of G.rests) { r.g.rotation.y += dt * 0.4; if (G.busy() || G.boss.active || G.gang) continue; const near = (h, d) => !h.dead && hyp(h.p.x - r.p.x, h.p.z - r.p.z) < d && Math.abs(h.p.y - r.p.y) < (r.up ? 1 : 3); for (const h of H) if (h.hp < h.max && near(h, h.ai ? 4 : 1.5)) { h.hp = Math.min(h.max, h.hp + 45 * dt); if (Math.random() < 0.3) Fx.burst(h.p.x, h.p.y + 0.3, h.p.z, { n: 1, c: '#ffd75e', g: 0, up: 2 }); } if (G.save.place !== r.id && G.people.some((h) => near(h, r.up ? 3.5 : G.world === 'woods' ? 11 : 6))) { G.save.place = r.id; G.store(); Snd.play('ready'); (performance.now() - (G.ui.placeAt || -9e9) > 3500 && G.ui.pop('Rest spot. You’ll come back here if you fall')); } }
  const d = G.save.done, R = G.R; G.readyG.visible = !!R.ready && !!d[R.called]; if (G.readyG.visible && !G.busy() && !G.boss.active) { if (G.near(R.ready, 1.5)) { if (!G.readyIn) { G.readyIn = true; if (d[R.won]) G.enterBoss(); else Story.calling(false); } } else G.readyIn = false; }
  if (!G.busy() && !G.crossing && !G.boss.active && !G.gang) { const q = G.doors.find((o) => o.g.visible && G.people.some((h) => !h.dead && hyp(o.p.x - h.p.x, o.p.z - h.p.z) < 1.3 && Math.abs(o.p.y - h.p.y) < 2.5)); if (!q) G.doorIn = false; else if (!G.doorIn) { G.doorIn = true; G.cross(q.to); } }
  // a golden light that lifts you back up the temple after a fall
  const P = G.player, LF = R.lift, hi = !!LF && LF.ids.includes(G.save.place), low = hi && P.ground && P.p.y < LF.y && hyp(P.p.x - LF.x, P.p.z - LF.z) < LF.r; if (hi && low && !G.lift.visible) { const a = Math.atan2(P.p.x - LF.x, P.p.z - LF.z), q = { x: P.p.x + Math.sin(a + PI / 2) * 3.4, y: P.p.y, z: P.p.z + Math.cos(a + PI / 2) * 3.4 }; W.push(q, 1.2, 1); G.lift.position.set(q.x, landHeight(q.x, q.z), q.z); G.lift.visible = true; G.ui.pop('Step into the golden light to go back up'); } if (G.lift.visible) { if (!hi || G.place !== LF.place) G.lift.visible = false; else if (!G.busy() && low && G.near(G.lift.position, 1.3)) { G.lift.visible = false; Snd.play('portal'); G.fade(() => G.travel(G.save.place)); } }
  if (!G.busy()) G.setPlace(); G.ui.tick(dt); Story.update(dt); View.update(dt); if (G.later && !G.scene_) { const f = G.later; G.later = null; f(); } if ((G.storeT = (G.storeT || 0) + dt) > 15 && !G.busy()) G.store(); clear();
}
function render(dt) { blendMood(dt); Snd.update(); View.draw(); }
let last = 0;
function warmUp() { // prepare the drawing code for pictures with and without shadows now, so changing quality later does not freeze
  const l = Gfx.level; for (const k of [l ? 0 : 1, l]) { Gfx.set(k); G.renderer.compile(G.scene, G.camera); render(1); }
}
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; if (G.manual) return; Gfx.track(ms); const dt = Math.min(0.07, ms / 1000), n = Math.max(1, Math.ceil(dt * 60 - 0.05)); for (let i = 0; i < n; i++) step(dt / n);
  if (G.mode === 'title') { const a = Prefs.calm ? 0.6 : now * 0.00005 + 0.5; View.tp = new T.Vector3(Math.sin(a) * 27, 10, Math.cos(a) * 27); uTime.value = now / 1000; W.update(dt, now / 1000); }
  render(dt);
}
const PICS = { solo: '<path d="M8 4h44v36H8z" fill="#ffd3d6"/><circle cx="30" cy="23" r="9" fill="#ff9fa8"/>', side: '<path d="M8 4h21v36H8z" fill="#ffd3d6"/><path d="M31 4h21v36H31z" fill="#ffe9a8"/><circle cx="18.5" cy="23" r="7" fill="#ff9fa8"/><circle cx="41.5" cy="23" r="7" fill="#f0a020"/>', face: '<path d="M8 4h44v17H8z" fill="#ffe9a8"/><path d="M8 23h44v17H8z" fill="#ffd3d6"/><circle cx="30" cy="12.5" r="6" fill="#f0a020"/><circle cx="30" cy="31.5" r="6" fill="#ff9fa8"/>' };
function titleButtons() { // first Play or Continue, just like before; then how many are playing
  const mine = Save.read(), old = Save.old(), cl = Cloud.save && { ...newState(), ...Cloud.save }, s = [mine, cl, old].reduce((a, b) => a && Save.far(a) > 0 ? a : b || a, null), has = s && Save.far(s) > 0, box = $('titlebtns'), add = (t, q, f, pic) => { const b = document.createElement('button'); if (pic) b.innerHTML = `<svg viewBox="0 0 60 44" aria-hidden="true">${PICS[pic]}</svg>`; b.append(t); if (q) b.className = 'quiet'; b.onclick = () => { Snd.start(); f(b); }; box.append(b); return b; };
  const who = (sv) => { box.replaceChildren(); for (const [k, l] of SITS) add(l, k !== Prefs.sit, () => G.start(sv, k), k); add('Back', 1, titleButtons); }; box.replaceChildren();
  if (has) { add('Continue', 0, () => who(s)); let sure = false; add('Start again', 1, (b) => { if (!sure) { sure = true; b.textContent = 'Erase my save and start again?'; return; } who(newState()); }); } else add('Play', 0, () => who(newState())); const best = Save.best(); if (best && Save.far(best) > Save.far(s)) add('Bring back my furthest save', 1, () => who(best)); box.hidden = false; $('loadtext').hidden = $('loadbar').hidden = true;
}
async function boot(hot) {
  const bar = (k) => { $('loadbar').firstElementChild.style.transform = `scaleX(${k})`; }; bar(0.4); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  try { build(); } catch (e) { console.error(e); $('loadtext').textContent = 'This game needs 3D graphics (WebGL), and this browser couldn’t start them. Try another browser or device.'; return; }
  bar(0.9); G.mood = 'village'; blendMood(1); View.tp = new T.Vector3(13, 10, 24); for (const l of G.lights) l.m.scale.setScalar(0.55); for (const n of Object.values(G.npc)) n.update(0); for (const d of G.dummies) d.update(0); for (const h of G.heroes) { h.pose(0); h.hidden = true; h.m.root.visible = h.m.shadow.visible = false; } warmUp(); requestAnimationFrame(frame); { const mine = Save.read(); if (hot && hot.save && (!mine || (hot.save.at || 0) > (mine.at || 0))) Save.write(hot.save); } titleButtons(); // an older copy never replaces a newer one
  Cloud.init(() => { if (G.mode === 'title') { if (!$('titlebtns').querySelector('svg')) titleButtons(); } else if (Save.far(Cloud.best) > Save.far(G.save)) G.ui.pop('Found an older save! Reload the page to pick it'); });
  addEventListener('pointerdown', () => Snd.start()); addEventListener('keydown', () => Snd.start()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play') { G.store(); G.pause(); } Cloud.flush(); if (Snd.ctx) Snd.ctx.suspend(); } else if (Snd.ctx) Snd.ctx.resume(); });
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { if (G.mode !== 'title') G.store(); return { save: Save.read() }; });
let booted = false; const once = (d) => { if (!booted) { booted = true; boot(d || {}); } }; if (hot && hot.ready) { hot.ready(once); setTimeout(once, 5000); } else boot((hot && hot.data) || {});
