'use strict';
// Dawn's six powers, woken when Mallow and the fox-rabbit became one: Moon Jump, Star Dash, Time Stop, Light Shot, Morph and Split.
// They work in every world, but only while you look like Dawn. Player.update asks this file what to do; step() asks it whether time stands still.
const SHAPES = { // what you can turn into: name, what the Hit button does, how long before it can do it again, how fast it runs
  puddle: ['a Puddle', 'Hit to lunge', 0.55, 1], spitter: ['a Spitter', 'Hit to spit goo', 0.55, 0.9], shell: ['a Shell', 'Nothing gets through your shell. Hit to spin', 0.9, 0.85],
  stomper: ['a Stomper', 'Hit to charge straight through things', 1.1, 0.95], swooper: ['a Swooper', 'Hold Jump to fly up, then Hit to dive', 0.7, 1.15], snapper: ['a Snapper', 'You swim like lightning. Hit to bite', 0.45, 0.85],
  roller: ['a Roller', 'Keep running to grow, then Hit to bowl', 0.9, 1], faker: ['a Faker', 'Nobody notices you. Hit to jump out at them', 0.8, 1], icebat: ['an Ice Bat', 'Hold Jump to hang up high, then Hit to drop', 0.5, 1],
  sander: ['a Sander', 'Hit to dive through the ground', 0.4, 1], devil: ['a Dust Devil', 'Hit to whirl up into the air', 0.9, 1.2], beetle: ['a Beetle', 'So many legs! Hit to pounce', 0.5, 1.5],
  blinker: ['a Blinker', 'Hit to blink a little way', 0.4, 1], zapper: ['a Zapper', 'You float! Hit to zap', 0.55, 1.1], wheelie: ['a Wheelie', 'Vroom! Hit to race', 0.8, 1.75], copycat: ['a Copycat', 'Two of you! Hit, and you both hit', 0.35, 1],
  bubbler: ['a Bubbler', 'Hit to throw a potion', 0.7, 0.95], jarhead: ['a Jar Head', 'The jar takes three knocks for you. Hit to roll', 0.8, 1.1], rewinder: ['a Rewinder', 'Hit to jump back to where you were three seconds ago', 1, 1],
};
const POWERS = [ // button, name, seconds to recharge, what it does
  ['dash', 'Star Dash', 0.9, 'zoom forwards, even in the air'], ['stop', 'Time Stop', 12, 'everything except you stands still for three seconds'], ['light', 'Light Shot', 2.4, 'hold it and red circles mark enemies, up to three. The stick picks a different one. Let go to shoot'],
  ['morph', 'Morph', 4, 'look at an enemy and turn into it for ten seconds. Its trick goes on the Hit button'], ['split', 'Split', 12, 'Mallow and the fox-rabbit side by side for twenty seconds. She fights for you'],
];
const LGOLD = ['#ffd75e', '#fff3c2', '#ffffff'], lightCol = 0xff3d5a;

class Gob { // something you throw while you are something else
  constructor(from, to, o) { this.a = from; this.b = to; this.o = o; this.t = 0; this.T = 0.28 + hyp(to.x - from.x, to.z - from.z) / 26; this.m = new T.Mesh(SHARED.round, o.mat); this.m.scale.setScalar(o.s || 0.36); G.scene.add(this.m); }
  update(dt) { this.t += dt; const k = Math.min(1, this.t / this.T), a = this.a, b = this.b; this.m.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + Math.sin(k * PI) * (this.o.arc || 1.6), lerp(a.z, b.z, k)); if (k < 1) return; Snd.play('splash'); Fx.burst(b.x, b.y, b.z, { n: 20, c: this.o.c, speed: 5, up: 4 }); Powers.hitAt(b, this.o.r, this.o.dmg, 2, G.player, 3); this.remove(); }
  remove() { G.scene.remove(this.m); this.gone = true; }
}
class Orb { // golden light, on its way to a mark
  constructor(from, tg, i, dmg) { this.tg = tg; this.t = -i * 0.09; this.dmg = dmg; this.p = { ...from }; const a = G.player.yaw + (i - 1) * 0.9; this.v = { x: Math.sin(a) * 9, y: 7, z: Math.cos(a) * 9 }; this.m = new T.Group(); this.m.add(one('octa', '#fff3c2', 0, 0, 0, 0.2, 0.32, 0.2).mesh(MAT.glow, false), halo(0xffd25a, 2.6, 0.9)); this.m.visible = false; G.scene.add(this.m); }
  update(dt) {
    this.t += dt; if (this.t < 0) return; this.m.visible = true; const q = this.tg.at(), p = this.p, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = hyp(dx, dy, dz) || 0.01, s = 16 + this.t * 40, k = Math.min(1, dt * (5 + this.t * 26)); this.v.x += (dx / d * s - this.v.x) * k; this.v.y += (dy / d * s - this.v.y) * k; this.v.z += (dz / d * s - this.v.z) * k; p.x += this.v.x * dt; p.y += this.v.y * dt; p.z += this.v.z * dt; this.m.position.set(p.x, p.y, p.z); this.m.rotation.y += dt * 12; if (Math.random() < 0.7) Fx.burst(p.x, p.y, p.z, { n: 1, c: LGOLD, speed: 0.4, g: 0, size: 0.18 });
    if (d < Math.max(0.7, s * dt * 1.2) || this.t > 1.6) { Snd.play('gem'); Fx.burst(q.x, q.y, q.z, { n: 26, c: [...LGOLD, '#ff9fb0'], speed: 7, up: 4 }); this.remove(); this.tg.on(this.dmg); }
  }
  remove() { G.scene.remove(this.m); this.gone = true; }
}
class Ally { // the fox-rabbit while you are split, or your copy while you are a Copycat
  constructor(kind) { this.kind = kind; this.m = kind === 'fox' ? makeFox(1) : makeMurk('copycat'); if (kind === 'fox') this.m.root.scale.setScalar(0.82); G.scene.add(this.m.root); this.t = 0; this.cd = 0.3; this.n = 0; this.leap = 0; this.yaw = G.player.yaw; this.p = { x: 0, y: 0, z: 0 }; this.beside(); }
  beside() { const P = G.player, a = P.yaw - PI / 2, x = P.p.x + Math.sin(a) * 1.5, z = P.p.z + Math.cos(a) * 1.5, f = W.floor(x, z, P.p.y + 0.5).y, ok = Math.abs(f - P.p.y) < 1.4 && !W.blocked(x, P.p.y + 0.7, z); Object.assign(this.p, { x: ok ? x : P.p.x, y: ok ? f : P.p.y, z: ok ? z : P.p.z }); }
  target() { const P = G.player.p; let b = null, m = 12; for (const e of [...G.enemies.filter((q) => q.alive && !q.under && !q.hidden && !(q.vis < 0.5) && (q.h || 0) < 2.4 && !(q.p.y > P.y + 3)), ...Powers.softBoss()]) { const d = hyp(e.p.x - P.x, e.p.z - P.z) - e.r; if (d < m && Math.abs(e.p.y - this.p.y) < 3) { m = d; b = e; } } return b; }
  update(dt) {
    const P = G.player, p = this.p, busy = G.busy(); this.t += dt; this.cd -= dt; const e = busy ? null : this.target(), job = !e && !busy && Powers.job(), to = e ? e.p : job || P.p, dx = to.x - p.x, dz = to.z - p.z, d = hyp(dx, dz) || 0.01, reach = e ? e.r + 1.1 : job ? 0.3 : 2; if (hyp(p.x - P.p.x, p.z - P.p.z) > 15 || (Math.abs(p.y - P.p.y) > 3 && P.ground)) { this.puff(); this.beside(); this.puff(); }
    let go = 0; if (d > reach) { go = Math.min(e ? 11 : 9.4, (d - reach) * 5 + 1); const x = p.x + dx / d * go * dt, z = p.z + dz / d * go * dt, f = W.floor(x, z, p.y + 1).y; if (f > p.y - 2.5) { p.x = x; p.z = z; W.push(p, 0.4, 1.2); } else if (P.ground && !e) this.beside(); }
    if (d > 0.3) this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 11); const f = W.floor(p.x, p.z, p.y + 0.8).y; if (f > VOID) p.y = f > p.y ? f : Math.max(f, p.y - 12 * dt); this.leap = Math.max(0, this.leap - dt * 2.6);
    if (e && d < reach + 0.5 && this.cd <= 0) { this.cd = this.kind === 'fox' ? 0.72 : 0.9; this.n++; this.leap = 1; const big = this.n % 3 === 0; Snd.play(big ? 'charge' : 'swipe'); e.hit((big ? 24 : 13) * (1 + G.save.atk * 0.3), big ? 3 : 1, this); Fx.burst(e.p.x, e.p.y + 0.9, e.p.z, { n: 12, c: LGOLD, speed: 5 }); }
    const run = go > 1 ? 1 : 0, h = Math.abs(Math.sin(this.t * 9)) * 0.34 * run + Math.sin(this.leap * PI) * 1.1; this.m.root.position.set(p.x, p.y + h, p.z); this.m.root.rotation.y = this.yaw + (this.n % 3 === 0 ? this.leap * TAU : 0); this.m.body.rotation.x = this.leap > 0.5 ? -0.35 : run * Math.sin(this.t * 18) * 0.07; if (this.m.tail) this.m.tail.rotation.set(Math.sin(this.t * 2) * 0.2, Math.sin(this.t * 3) * 0.4, 0); this.m.root.visible = !G.player.hidden && !(G.scene_ > 0);
  }
  puff() { Fx.burst(this.p.x, this.p.y + 0.9, this.p.z, { n: 22, c: LGOLD, speed: 4, up: 4, g: 1 }); }
  remove() { this.puff(); G.scene.remove(this.m.root); this.gone = true; }
}

const Powers = {
  cd: { dash: 0, stop: 0, light: 0, morph: 0, split: 0 }, shape: null, split: null, aim: null, stopT: 0, things: [], look: null, lookT: 0, mooned: false, dashed: false, hist: [],
  get awake() { const s = G.save; return !!(s && s.dawn && s.done.won6) && !Ending.on && (!Encore.on || Encore.run); },
  get on() { return this.awake && G.player.form && !this.shape && !this.split; }, // Dawn, as herself
  get still() { return this.stopT > 0 && !(G.scene_ > 0); },
  get fight6() { return G.boss.active && G.world === 'lab'; },
  can(P) { return !P.sled && !P.carpet && !P.ride && !P.dug && !P.vine && !P.dead; },
  ready(k) { this.cd[k] = POWERS.find((q) => q[0] === k)[2] * (G.boss.active || k === 'dash' || k === 'light' ? 1 : 0.6); },
  count(k) { G.count[k] = (G.count[k] || 0) + 1; },

  // ---------- once a step, even while time stands still ----------
  tick(dt) {
    const P = G.player; for (const o of [...this.things]) o.update(dt); this.things = this.things.filter((o) => !o.gone); if (this.scenePause()) return; for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (this.stopT > 0) { this.stopT -= dt; if (Math.ceil(this.stopT * 2) !== this.tk) { this.tk = Math.ceil(this.stopT * 2); Snd.play('tick'); } if (this.stopT <= 0) this.go(); }
    if (this.shape && (this.shape.t -= dt) <= 0) this.unmorph(); if (this.split && (this.split.t -= dt) <= 0) this.join(); if (P.dead && (this.shape || this.split || this.stopT > 0)) this.reset();
    if ((this.lookT -= dt) < 0) { this.lookT = 0.1; this.look = this.on && this.cd.morph <= 0 && this.can(P) && !P.held ? this.pickShape() : null; if (this.look && !G.save.morphTip) { G.save.morphTip = true; G.ui.pop(`Press ${key('morph')} to turn into the one with the purple star`); } }
  },
  scenePause() { return G.busy(); },
  reset() { this.dropAim(); if (this.stopT > 0) this.go(true); if (this.shape) this.unmorph(true); if (this.split) this.join(true); for (const o of this.things) o.remove(); this.things = []; this.look = null; G.player.rush = null; this.hist = []; }, // a new world, a faint, a big scene
  // ---------- called by Player.update. Returns true when the stick is busy picking a target ----------
  update(P, dt, pr, hd, wx, wz, mag) {
    if (P.ground || P.vine || P.wet) this.mooned = this.dashed = false; const S = this.shape; if (S) { S.cd -= dt; this.hist.push([P.p.x, P.p.y, P.p.z]); if (this.hist.length > 180) this.hist.shift(); }
    if (P.rush) this.rushing(P, dt); if (!this.awake) return false; const ok = this.can(P);
    if (pr.split) { if (this.split) this.join(); else if (this.on && ok) this.divide(P); }
    if (pr.morph) { if (S) this.unmorph(); else if (this.on && ok) this.morph(P); }
    if (this.on && ok) { if (pr.dash) this.dash(P, wx, wz, mag); if (pr.stop) this.stop(P); if (pr.light && this.cd.light <= 0 && !P.held && !this.aim) this.takeAim(P); }
    if (this.aim) { if (!this.on || !ok) this.dropAim(); else return this.aiming(P, dt, hd, wx, wz, mag); } return false;
  },
  // ---------- Moon Jump ----------
  moon(P) { // called when jump is pressed in the air
    if (!this.on || this.mooned || P.wet || P.brew || P.held && !P.held.light || P.vine) return false; const f = W.floor(P.p.x, P.p.z, P.p.y), h = P.p.y - f.y; if (P.v.y < 0 && (h < 0.8 || (f.on && f.on.bounce && h < 2.6))) return false; // about to land: that is an ordinary jump
    this.mooned = true; P.v.y = 10.2; P.jumping = true; P.buf = 9; P.sq = -0.3; P.rollT = 0; this.count('moon'); Snd.play('jump'); Snd.play('ready'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; Fx.burst(P.p.x + Math.sin(a) * 0.7, P.p.y, P.p.z + Math.cos(a) * 0.7, { n: 1, c: ['#bfe3ff', '#ffffff', '#ffd75e'], up: -1, speed: 0.6, g: 0, size: 0.22, life: 0.6 }); } return true;
  },
  // ---------- Star Dash ----------
  dash(P, wx, wz, mag) { if (this.cd.dash > 0 || this.dashed || P.wet) return; if (mag > 0.1) P.yaw = Math.atan2(wx, wz); this.ready('dash'); this.dashed = !P.ground; P.chg = 0; P.rollT = 0; P.belly = 0; P.stun = 0; P.jumping = false; this.count('dash'); Snd.play('whoosh'); Snd.play('jump'); this.rush(P, 24, 0.32, 20, 2, { dash: true, flat: true }); },
  rush(P, v, t, dmg, k, o = {}) { P.rush = { x: Math.sin(P.yaw), z: Math.cos(P.yaw), v, t, dmg, k, hit: new Set(), ...o }; },
  rushing(P, dt) {
    const r = P.rush, p = P.p; r.t -= dt; if (r.dash) P.inv = Math.max(P.inv, 0.06); Fx.burst(p.x, p.y + 0.6, p.z, { n: r.dash ? 3 : 1, c: r.dash ? LGOLD : ['#8a5bc0', '#ffd75e'], speed: 1, up: 0.6, g: 0, life: 0.6, size: 0.26 }); for (const e of G.targets()) if (!r.hit.has(e) && Math.abs(e.p.y - p.y) < (e.tall || 2.2) && hyp(e.p.x - p.x, e.p.z - p.z) < e.r + (r.r || 1)) { r.hit.add(e); if (!e.alive && !e.active && r.dash && !e.dashable) continue; e.hit(r.dmg * (1 + G.save.atk * 0.3), r.k, P); G.cam.shake = Math.max(G.cam.shake, 0.4); }
    if (r.t <= 0 || P.wet || P.vine) { P.rush = null; P.v.x *= 0.45; P.v.z *= 0.45; if (r.end) r.end(); }
  },
  // ---------- Time Stop ----------
  stop(P) { if (this.cd.stop > 0 || this.stopT > 0) return; this.stopT = 3; this.tk = 6; this.ready('stop'); this.count('stop'); $('stopveil').classList.add('on'); if (W.held) W.held(true); Snd.play('tock'); Snd.play('freeze'); Fx.burst(P.p.x, P.p.y + 0.8, P.p.z, { n: 50, c: ['#8fe9ff', '#ffffff', '#ffd75e'], speed: 12, up: 2, g: 0, life: 0.8 }); },
  go(quiet) { this.stopT = 0; $('stopveil').classList.remove('on'); if (W.held) W.held(false); if (!quiet) Snd.play('tock'); },
  // ---------- Light Shot ----------
  lights() { // everything a red circle can go round
    const P = G.player.p, l = []; for (const e of G.enemies) if (e.alive && !e.under && !e.hidden && !(e.vis < 0.5) && e.m.root.visible) l.push({ o: e, size: e.r + 0.35, at: () => ({ x: e.p.x, y: e.m.root.position.y + (e.m.body.position.y > 0 && e.m.body.position.y < 9 ? e.m.body.position.y : 0) + (e.tall > 3 ? 2 : 0.75), z: e.p.z }), on: (d) => e.alive && e.hit(d, 3, G.player) });
    for (const s of W.sleepers || []) if (!s.awake) l.push({ o: s, size: s.r || 1.2, at: () => s.spot || s.p, on: () => s.wake() }); const B = G.boss; if (B.active && B.lights) l.push(...B.lights()); else if (B.active && !B.hidden && !B.dead && B.p) l.push({ o: B, size: Math.min(3, B.r + 0.6), at: () => ({ x: B.p.x, y: (B.p.y || 0) + Math.min(3, (B.tall || 3) / 2), z: B.p.z }), on: (d) => B.hit(d, 3, G.player) });
    return l.filter((q) => { const a = q.at(); return hyp(a.x - P.x, a.z - P.z) < (q.far || 27) && Math.abs(a.y - P.y) < 24; });
  },
  angle(a) { const P = G.player.p, c = G.cam.yaw + PI; return wrap(c - Math.atan2(a.x - P.x, a.z - P.z)); }, // to the right of where you look is more
  best(l) { const P = G.player.p; let b = null, m = 1e9; for (const q of l) { const a = q.at(), s = hyp(a.x - P.x, a.z - P.z) * 0.5 + Math.abs(this.angle(a)) * 11; if (s < m) { m = s; b = q; } } return b; },
  takeAim() { const b = this.best(this.lights()); this.aim = { t: 0, l: b ? [b] : [], n: 0, flick: 0 }; Snd.play(b ? 'lock' : 'no'); if (!b) G.ui.pop('Nothing to mark here'); },
  dropAim() { this.aim = null; for (const m of this.rings || []) m.visible = false; },
  aiming(P, dt, hd, wx, wz, mag) {
    const A = this.aim, all = this.lights(); A.t += dt; A.n += dt; A.flick -= dt; A.l = A.l.filter((q) => all.some((z) => z.o === q.o)); const free = () => all.filter((q) => !A.l.some((z) => z.o === q.o)); if (!A.l.length) { const b = this.best(all); if (b) { A.l.push(b); A.n = 0; } }
    const side = Math.cos(G.cam.yaw) * wx - Math.sin(G.cam.yaw) * wz; if (mag > 0.45 && Math.abs(side) > 0.3 && A.flick <= 0 && A.l.length) { const now = this.angle(A.l[A.l.length - 1].at()), s = Math.sign(side), o = free().map((q) => [q, this.angle(q.at()) - now]).filter((q) => q[1] * s > 0.01).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0]; if (o) { A.l[A.l.length - 1] = o[0]; A.n = Math.min(A.n, 0.1); Snd.play('lock'); } A.flick = 0.26; } if (mag < 0.3) A.flick = 0;
    if (A.n > 0.6 && A.l.length && A.l.length < 3) { const b = this.best(free()); A.n = 0; if (b) { A.l.push(b); Snd.play('lock'); } } if (A.l[0]) { const a = A.l[0].at(); P.yaw = turn(P.yaw, Math.atan2(a.x - P.p.x, a.z - P.p.z), dt * 12); }
    if (!hd.light && A.t > 0.12) { const l = A.l; this.dropAim(); if (l.length) { this.ready('light'); this.count('light'); Snd.play('flash'); Snd.play('zap'); P.atkT = 0.3; P.atkLen = 0.3; P.kind = 2; l.forEach((q, i) => this.things.push(new Orb({ x: P.p.x, y: P.p.y + 1.5, z: P.p.z }, q, i, 28 * (1 + G.save.atk * 0.3)))); } } return true;
  },
  drawAim() { // the red circles: they stand up and face you, with a cross through the middle
    if (!this.rings) this.rings = [0, 1, 2].map(() => { const g = new T.Group(), mat = new T.MeshBasicMaterial({ color: lightCol, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false, side: T.DoubleSide }), add = (geo, x = 0, y = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, 0); m.renderOrder = 30; g.add(m); }; add(new T.RingGeometry(0.9, 1, 36)); add(new T.RingGeometry(0.42, 0.47, 28)); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(new T.PlaneGeometry(x ? 0.72 : 0.07, y ? 0.72 : 0.07), x * 0.92, y * 0.92); add(new T.CircleGeometry(0.06, 10)); const q = new T.Group(); q.add(g); q.spin = g; G.scene.add(q); return q; });
    this.rings.forEach((q, i) => { const t = this.aim && this.aim.l[i]; q.visible = !!t; if (!t) return; const a = t.at(), last = i === this.aim.l.length - 1, k = last ? smooth(this.aim.n / 0.22) : 1; q.position.set(a.x, a.y, a.z); q.quaternion.copy(G.camera.quaternion); q.spin.rotation.z = G.t * (last ? 3 : 1.2); q.scale.setScalar(t.size * lerp(2, 1.15, k) * (1 + Math.sin(G.t * 9) * 0.03)); });
    if (!this.star) { this.star = new T.Group(); this.star.add(one('octa', '#c98bff', 0, 0, 0, 0.17, 0.27, 0.17).mesh(MAT.glow, false), halo(0xb06cff, 1.6, 0.8)); G.scene.add(this.star); } const e = this.look; this.star.visible = !!e && e.alive && !G.busy(); if (e) { this.star.position.set(e.p.x, e.m.root.position.y + (e.h || 0) + 2.35 + Math.sin(G.t * 4) * 0.12, e.p.z); this.star.rotation.y = G.t * 3; }
  },
  // ---------- Morph ----------
  pickShape() { const P = G.player.p; let b = null, m = 1e9; for (const e of G.enemies) { if (!e.alive || !SHAPES[e.kind] || !e.m.root.visible) continue; const d = hyp(e.p.x - P.x, e.p.z - P.z), a = Math.min(Math.abs(this.angle(e.p)), Math.abs(wrap(Math.atan2(e.p.x - P.x, e.p.z - P.z) - G.player.yaw)) + 0.1); if (d > 16 || a > 1 || Math.abs(e.p.y - P.y) > 8) continue; const s = d * 0.5 + a * 10; if (s < m) { m = s; b = e; } } return b; },
  morph(P) { if (this.cd.morph > 0) return; if (P.held) return G.ui.pop('Your paws are full'); const e = this.pickShape(); if (!e) { Snd.play('no'); return G.ui.pop('Look at an enemy first, then press Morph'); } this.become(P, e.kind); },
  become(P, kind) {
    const S = SHAPES[kind], m = makeMurk(kind), eyes = halo(0xffd25a, 3.4, 0.5); eyes.position.y = 0.9; m.root.add(eyes); G.scene.add(m.root); this.shape = { kind, m, t: 10, cd: 0.2, jar: 3, big: 0, y0: P.p.y }; this.hist = []; this.look = null; P.setBrew(null); P.chg = 0; P.belly = 0; this.count('morph'); Snd.play('poof'); Snd.play('memory'); this.poof(P, ['#6a3a90', ...LGOLD]); G.ui.pop(`You’re ${S[0]}! ${S[1]}`); if (kind === 'copycat') this.ally = this.add(new Ally('copy'));
  },
  add(o) { this.things.push(o); return o; }, poof(P, c) { Fx.burst(P.p.x, P.p.y + 0.8, P.p.z, { n: 44, c, speed: 5, up: 4, g: 1, life: 1, size: 0.28 }); },
  unmorph(quiet) { const S = this.shape, P = G.player; if (!S) return; this.shape = null; G.scene.remove(S.m.root); if (this.ally && !this.split) { this.ally.remove(); this.ally = null; } P.rush = null; this.ready('morph'); if (!quiet) { Snd.play('poof'); this.poof(P, LGOLD); P.inv = Math.max(P.inv, 0.6); } this.mooned = false; },
  get speed() { const S = this.shape; return S ? SHAPES[S.kind][3] * (S.kind === 'roller' ? 1 + S.big * 0.7 : 1) : 1; },
  get unseen() { const S = this.shape; return !!S && S.kind === 'faker' && !(S.loud > 0); },
  hitAt(p, r, dmg, k, by, tall = 2.4) { let n = 0; for (const e of [...G.targets()]) if (hyp(e.p.x - p.x, e.p.z - p.z) - e.r < r && Math.abs(e.p.y - p.y) < Math.max(tall, e.tall || 0)) { if (e.hit(dmg * (1 + G.save.atk * 0.3), k, by)) n++; } if (n) { G.freeze = 0.04; G.cam.shake = Math.max(G.cam.shake, 0.4); } return n; },
  far(P, d = 9) { const b = this.best(this.lights().filter((q) => { const a = q.at(); return hyp(a.x - P.p.x, a.z - P.p.z) < 18 && Math.min(Math.abs(this.angle(a)), Math.abs(wrap(Math.atan2(a.x - P.p.x, a.z - P.p.z) - P.yaw))) < 1.1; })); if (b) { const a = b.at(); P.yaw = Math.atan2(a.x - P.p.x, a.z - P.p.z); return a; } const x = P.p.x + Math.sin(P.yaw) * d, z = P.p.z + Math.cos(P.yaw) * d, f = W.floor(x, z, P.p.y + 0.6).y; return { x, y: f > VOID ? f + 0.3 : P.p.y - 2, z }; },
  act(P, pr, hd) { // the Hit button while you are something else
    const S = this.shape, k = S.kind, p = P.p, v = P.v; S.loud = (S.loud || 0) - 1 / 60; if (S.drop && P.ground) { S.drop = false; Snd.play('shatter'); Snd.play('slam'); Fx.burst(p.x, p.y + 0.2, p.z, { n: 30, c: ['#bdeaff', '#ffffff'], speed: 8, up: 3 }); this.hitAt(p, 2.8, 36, 3, P); } if (S.kind === 'devil' && S.up > 0) { S.up -= 1 / 60; if (Math.floor(S.up * 8) !== S.uk) { S.uk = Math.floor(S.up * 8); this.hitAt(p, 1.9, 9, 1, P, 3); } }
    if (k === 'roller') { const run = P.ground && P.speed > 3; S.big = clamp(S.big + (run ? 0.4 : -0.5) / 60, 0, 1); } if (pr.attack) S.buf = 0.2; S.buf = (S.buf || 0) - 1 / 60; if (S.buf <= 0 || S.cd > 0 || P.rush) return; S.buf = 0; S.cd = SHAPES[k][2]; S.loud = 1.2; this.count('shape'); const near = this.near(P, 4.5); if (near && !['blinker', 'rewinder', 'sander'].includes(k)) P.yaw = Math.atan2(near.p.x - p.x, near.p.z - p.z);
    if (k === 'puddle') { this.rush(P, 15, 0.34, 24, 2); Snd.play('roll'); } if (k === 'shell') { this.rush(P, 13, 0.65, 26, 3, { r: 1.3 }); Snd.play('roll'); } if (k === 'stomper') { this.rush(P, 15, 0.95, 40, 3, { r: 1.4, smash: true }); Snd.play('slam'); G.cam.shake = 0.4; } if (k === 'wheelie') { this.rush(P, 21, 0.6, 32, 3, { r: 1.2 }); Snd.play('rev'); }
    if (k === 'faker') { this.rush(P, 15, 0.36, 40, 3); Snd.play('poof'); } if (k === 'beetle') { this.rush(P, 15, 0.4, 24, 2); if (P.ground) { v.y = 6.5; P.ground = false; P.coyote = 9; } Snd.play('swipe'); } if (k === 'roller') { this.rush(P, 14 + S.big * 5, 0.8, 24 + S.big * 26, 3, { r: 1.1 + S.big * 0.7 }); Snd.play('roll'); } if (k === 'jarhead') { this.rush(P, 15, 0.7, 28, 3, { r: 1.2 }); Snd.play('clang'); }
    if (k === 'snapper') { if (!P.wet) this.rush(P, 10, 0.2, 0, 1); Snd.play('grab'); Fx.burst(p.x + Math.sin(P.yaw), p.y + 0.8, p.z + Math.cos(P.yaw), { n: 14, c: ['#ffffff', '#ff9fb8'], speed: 4 }); this.hitAt({ x: p.x + Math.sin(P.yaw), y: p.y, z: p.z + Math.cos(P.yaw) }, 1.9, 30, 3, P); }
    if (k === 'spitter' || k === 'bubbler') { const b = this.far(P), q = k === 'bubbler', c = ['#ff8ad8', '#8affc0', '#7ab8ff'][G.count.shape % 3]; Snd.play(q ? 'toss' : 'spit'); this.add(new Gob({ x: p.x, y: p.y + 1, z: p.z }, b, q ? { mat: this.potion ||= new T.MeshLambertMaterial({ color: 0xff8ad8, emissive: 0x7a2a60, flatShading: true }), c: [c, '#ffffff'], r: 2.8, dmg: 30, s: 0.4, arc: 3 } : { mat: MAT.goo, c: ['#3a1b4d', '#6a3a90', '#ffd75e'], r: 1.5, dmg: 24 })); }
    if (k === 'zapper') { const a = this.far(P, 8); Snd.play('zap'); for (let i = 0; i < 16; i++) { const q = i / 15; Fx.burst(lerp(p.x, a.x, q), lerp(p.y + 1, a.y, q), lerp(p.z, a.z, q), { n: 2, c: ['#8fe9ff', '#ffffff', '#ffd75e'], speed: 0.8, g: 0, up: 0, life: 0.35, size: 0.26 }); } this.hitAt(a, 1.2, 22, 2, P, 5); }
    if (k === 'swooper') { if (P.ground) this.rush(P, 13, 0.3, 18, 2); else { this.rush(P, 15, 0.55, 30, 3, { r: 1.4 }); v.y = -15; } Snd.play('swipe'); } if (k === 'icebat') { if (P.ground) this.rush(P, 11, 0.25, 16, 1); else { S.drop = true; v.y = -24; v.x = v.z = 0; } Snd.play('swipe'); }
    if (k === 'devil') { v.y = 15; P.ground = false; P.jumping = false; P.coyote = 9; S.up = 0.9; Snd.play('whoosh'); Fx.burst(p.x, p.y + 0.3, p.z, { n: 30, c: ['#e8c584', '#fff1d6'], speed: 6, up: 7 }); this.hitAt(p, 2.2, 18, 2, P); } if (k === 'copycat') { P.swipe(G.count.shape % 3 === 2 ? 2 : G.count.shape % 2); if (this.ally) this.ally.cd = 0; }
    if (k === 'sander') { if (P.on || !P.ground || edgeDist(p.x, p.z) < 1.4) { G.ui.pop('You need real ground to dive into'); S.cd = 0.3; } else { P.dig(); P.dug.any = true; P.dug.hold = 1.5; } }
    if (k === 'blinker') { let d = 6; for (; d > 1; d -= 0.5) { const x = p.x + Math.sin(P.yaw) * d, z = p.z + Math.cos(P.yaw) * d, f = W.floor(x, z, p.y + 0.6).y; let hit = false; for (let q = 0.5; q <= d; q += 0.5) if (W.blocked(p.x + Math.sin(P.yaw) * q, p.y + 0.7, p.z + Math.cos(P.yaw) * q)) hit = true; if (hit || f < p.y - 4) continue; this.poof(P, ['#9d7aff', '#8fe9ff']); p.x = x; p.z = z; p.y = Math.max(p.y, f); W.push(p, P.r, P.h); this.poof(P, ['#9d7aff', '#ffffff']); P.inv = Math.max(P.inv, 0.35); Snd.play('gone'); this.hitAt(p, 2, 22, 2, P); break; } if (d <= 1) Snd.play('no'); }
    if (k === 'rewinder') { const h = this.hist[0]; this.poof(P, ['#8fc8ff', '#ffffff']); if (h && W.floor(h[0], h[2], h[1] + 0.5).y > h[1] - 6) { p.x = h[0]; p.y = h[1]; p.z = h[2]; P.v = { x: 0, y: 0, z: 0 }; P.ground = false; } this.hist = []; P.inv = Math.max(P.inv, 0.6); Snd.play('rewind'); this.hitAt(p, 2.6, 30, 3, P); this.poof(P, ['#8fc8ff', '#ffd75e']); }
  },
  near(P, r) { let b = null, m = r; for (const e of G.targets()) { const d = hyp(e.p.x - P.p.x, e.p.z - P.p.z) - e.r; if (d < m && Math.abs(e.p.y - P.p.y) < 3) { m = d; b = e; } } return b; },
  air(P, dt, hd) { // shapes that fly, hang or float. Called after gravity
    const S = this.shape; if (!S) return; const k = S.kind, v = P.v, p = P.p; if (P.ground) S.y0 = p.y; if (P.rush && k === 'swooper' && !P.ground) { v.y = -15; return; } if (S.drop) { v.y = -24; return; }
    if ((k === 'swooper' || k === 'icebat') && !P.ground) { if (hd.jump) v.y = damp(v.y, p.y < S.y0 + 6 ? 6.5 : 0, 7, dt); else v.y = Math.max(v.y, k === 'swooper' ? -2.6 : -7); if (Math.random() < 0.1) Snd.play('whirr'); }
    if (k === 'devil' && v.y < 0) v.y = Math.max(v.y, -3); if (k === 'zapper') { const f = W.floor(p.x, p.z, p.y + 0.4).y, to = Math.max(f, S.y0 - 2) + 1.1; if (hd.jump) v.y = damp(v.y, p.y < S.y0 + 3 ? 4 : 0, 6, dt); else if (!P.ground) v.y = damp(v.y, clamp((to - p.y) * 3, -3, 3), 6, dt); }
  },
  block(sx, sz) { // some shapes take the knock for you
    const S = this.shape, P = G.player; if (P.rush && (P.rush.dash || P.rush.smash)) return true; if (!S || P.inv > 0) return false; if (S.kind === 'shell' || (S.kind === 'jarhead' && S.jar > 0)) { P.inv = 0.5; Snd.play('clang'); Fx.burst(P.p.x, P.p.y + 0.9, P.p.z, { n: 10, c: ['#ffffff', '#c97aa0'], speed: 4 }); if (S.kind === 'jarhead' && --S.jar < 1) { Snd.play('shatter'); if (S.m.parts.jar) S.m.parts.jar.visible = false; } return true; } return false;
  },
  // ---------- Split ----------
  divide(P) {
    if (this.cd.split > 0) return; if (this.fight6) return G.ui.pop('She’s the one you’re here to save!'); if (P.held) return G.ui.pop('Your paws are full'); P.setBrew(null); this.dropAim(); P.setForm(false); this.split = { t: 20 }; this.ally = this.add(new Ally('fox')); this.look = null; this.count('split'); Snd.play('fox'); Snd.play('flash'); this.poof(P, [...LGOLD, '#ff9d5c', '#59c8ff']); this.ally.puff(); G.ui.pop(['The fox-rabbit: “Side by side, Mallow!”', 'The fox-rabbit: “You take the left!”', 'The fox-rabbit: “Just like old times!”'][G.count.split % 3]);
  },
  join(quiet) { if (!this.split) return; this.split = null; if (this.ally) { this.ally.remove(); this.ally = null; } const P = G.player; P.setBrew(null); P.setForm(!G.save.asMallow); this.ready('split'); if (quiet) return; Snd.play('memory'); this.poof(P, LGOLD); P.inv = Math.max(P.inv, 0.6); },
  softBoss() { const B = G.boss; if (!B.active || B.dead) return []; if (B.soft) return B.soft(); return !B.hidden && ['stun', 'open', 'dizzy', 'down', 'out'].includes(B.st) ? [B] : (G.targets().filter((q) => q !== B && !q.alive && (q.st === 'low' || (W.R && W.R.knot === q)))); },
  job() { const l = W.plates; if (!l || !this.split) return null; const a = l.find((q) => q.pal), b = l.find((q) => !q.pal); if (!a) return null; const P = G.player.p, on = (q) => hyp(q.x - P.x, q.z - P.z) < 1.5 && Math.abs(q.y - P.y) < 1; return on(b) ? a : on(a) ? b : null; }, // she goes and stands on the other one
  // ---------- how it looks ----------
  pose(P, dt) {
    this.drawAim(); const S = this.shape; if (!S) return; const m = S.m, p = P.p, t = G.t, b = m.body, blink = P.inv > 0 && Math.floor(P.t * 16) % 2; m.root.visible = !blink && !P.dug && !P.hidden; P.m.root.visible = false; m.root.position.set(p.x, p.y, p.z); m.root.rotation.y = P.yaw; const run = P.ground ? clamp(P.speed / 6, 0, 1) : 0, r = P.rush, w = Math.sin(t * 6) * 0.05; b.scale.set(1 - w, 1 + w - (r ? 0.12 : 0), 1 - w); b.position.y = Math.abs(Math.sin(t * 9)) * 0.14 * run; b.rotation.set(P.rollT > 0 ? (1 - P.rollT / 0.42) * TAU : 0, 0, 0);
    const k = S.kind; if (r && ['shell', 'jarhead'].includes(k)) b.rotation.y = t * 20; if (k === 'devil') b.rotation.y = t * 11; if (k === 'roller') { b.scale.setScalar(1 + S.big * 0.55); b.rotation.x = P.speed > 1 ? t * 8 : 0; } if (k === 'icebat' && !P.ground) b.rotation.z = S.drop ? 0 : Math.sin(t * 3) * 0.1; if (S.m.parts.bump) S.m.parts.bump.visible = false; if (this.unseen && P.speed < 0.6) b.rotation.y = 0; if (t < S.t && S.t < 2) m.root.visible = m.root.visible && Math.floor(t * 8) % 4 > 0;
  },
  card() { return `<p><b>Moon Jump</b>: press ${key('jump')} again in the air.</p>` + POWERS.map(([k, n, , d]) => `<p><b>${n}</b> (${key(k)}): ${d}.</p>`).join(''); },
};
