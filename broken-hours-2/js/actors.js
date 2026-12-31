'use strict';
// Everything that moves: sparkles, coins, cameras, the two heroes, and things you can throw.
const GRAV = 24, JUMP = 9.8, RUN = 6.6;

class Particles {
  constructor(scene) { this.n = 420; this.a = []; const g = new Builder(1).add('octa', '#ffffff', 0, 0, 0, 1, 1, 1, 0, 0, 0, 0.1).geo(); this.m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ vertexColors: true }), this.n); this.m.frustumCulled = false; this.i = 0; for (let i = 0; i < this.n; i++) { this.a.push({ l: 0 }); this.m.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.m.setColorAt(i, _c.set('#fff')); } scene.add(this.m); }
  burst(x, y, z, o = {}) {
    const n = Math.ceil((o.n || 10) * (Prefs.calm ? 0.5 : 1)), cols = [].concat(o.c || '#ffffff');
    for (let k = 0; k < n; k++) { const p = this.a[this.i], a = Math.random() * TAU, s = (o.speed || 3) * (0.4 + Math.random() * 0.8); Object.assign(p, { x: x + (Math.random() - 0.5) * (o.area || 0.3), y, z: z + (Math.random() - 0.5) * (o.area || 0.3), vx: Math.cos(a) * s + (o.vx || 0), vy: (o.up ?? 3) * (0.5 + Math.random()), vz: Math.sin(a) * s + (o.vz || 0), l: 1, d: 1 / ((o.life || 0.7) * (0.7 + Math.random() * 0.6)), s: (o.size || 0.13) * (0.6 + Math.random() * 0.8), g: o.g ?? 9 }); _c.set(cols[k % cols.length]); p.r = _c.r; p.gr = _c.g; p.b = _c.b; this.i = (this.i + 1) % this.n; }
  }
  update(dt) { // only sparkles that are alive are drawn
    let k = 0; for (let i = 0; i < this.n; i++) { const p = this.a[i]; if (p.l <= 0) continue; p.l -= p.d * dt; if (p.l <= 0) continue; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.l * p.s; _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.l * 6, p.l * 5, 0)), _s.set(s, s, s)); this.m.setMatrixAt(k, _m); this.m.setColorAt(k++, _c.setRGB(p.r, p.gr, p.b)); }
    this.m.count = k; this.m.visible = k > 0; if (k) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
  }
}

class Coins {
  constructor(scene, list, first = 0) { const g = new Builder(1).add('drum', '#ffc928', 0, 0, 0, 0.3, 0.09, 0.3, PI / 2, 0, 0, 0.1).add('box', '#fff0a8', 0, 0, 0.05, 0.1, 0.3, 0.03).add('box', '#fff0a8', 0, 0, -0.05, 0.1, 0.3, 0.03).geo(); this.max = list.length + 90; this.m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7a4c00 }), this.max); this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); this.fixed = list.map(([x, y, z], i) => ({ x, y, z, i: i + first })); this.loose = []; }
  spill(x, y, z, n, take = true) { for (let i = 0; i < n && this.loose.length < 90; i++) { const a = Math.random() * TAU, s = 1.5 + Math.random() * 3; this.loose.push({ x, y: y + 0.6, z, vx: Math.cos(a) * s, vy: 5 + Math.random() * 3, vz: Math.sin(a) * s, t: 0, take }); } }
  update(dt, t) {
    const H = G.heroes.filter((h) => !h.dead), near = (c) => H.reduce((a, h) => !a || hyp(c.x - h.p.x, c.z - h.p.z) < hyp(c.x - a.p.x, c.z - a.p.z) ? h : a, null) || G.heroes[0];
    let k = 0; const got = G.save.gotSet, put = (x, y, z, s = 1) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, t * 3 + x, 0)), _s.set(s, s, s)); this.m.setMatrixAt(k++, _m); };
    for (const c of this.fixed) { if (got.has(c.i)) continue; const P = near(c).p, d = hyp(c.x - P.x, c.z - P.z); if (d < 1.1 && Math.abs(c.y - P.y - 0.6) < 1.5) { got.add(c.i); G.addCoins(3, c); continue; } if (d < 80) put(c.x, c.y + Math.sin(t * 2.5 + c.i) * 0.1, c.z); }
    for (const c of this.loose) { c.t += dt; c.vy -= 18 * dt; const P = near(c).p, d = hyp(c.x - P.x, P.y + 0.6 - c.y, c.z - P.z); if (c.take && c.t > 0.45 && d < 5) { const s = 13 * dt / Math.max(d, 0.2); c.x += (P.x - c.x) * s; c.y += (P.y + 0.6 - c.y) * s; c.z += (P.z - c.z) * s; c.vy = 0; if (d < 0.8) { c.dead = true; G.addCoins(3, c); } } else { c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const f = W.floor(c.x, c.z, c.y + 0.4).y + 0.35; if (c.y < f && f > -50) { c.y = f; c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.45 : 0; c.vx *= 0.6; c.vz *= 0.6; } } if (c.t > (c.take ? 14 : 1.4) || c.y < -40) c.dead = true; put(c.x, c.y, c.z, c.take ? 1 : clamp(1.4 - c.t, 0, 1)); }
    this.loose = this.loose.filter((c) => !c.dead); this.m.count = k; this.m.instanceMatrix.needsUpdate = true;
  }
}

class Cam { // each player's own view, just behind their hero. Alone, there is only one, and it follows whoever you are
  constructor() { this.yaw = 0; this.pitch = 0.36; this.dist = 8.5; this.d = 8.5; this.manual = 9; this.t = new T.Vector3(); this.pos = new T.Vector3(); this.shake = 0; this.cut = 1; this.feet = 0; }
  snap(yaw) { if (yaw !== undefined) this.yaw = yaw; const p = G.player.p; this.t.set(p.x, p.y + 1.3, p.z); this.d = this.dist; this.manual = 9; }
  // how far back the camera can go before something is in the way
  free(t, dx, dy, dz, dist) { for (let d = 1.2; d <= dist; d += 0.4) if (W.blocked(t.x + dx * d, t.y + dy * d, t.z + dz * d)) return Math.max(1.8, d - 0.5); return dist; }
  update(dt, I) {
    const P = G.player, mx = I.cam.x * Prefs.look, my = I.cam.y * Prefs.look * (Prefs.invert ? -1 : 1); I.cam.x = I.cam.y = 0; this.shake = Math.max(0, this.shake - dt * 1.6);
    this.yaw -= mx; this.pitch = clamp(this.pitch + my, -0.12, 1.15); this.manual = mx || my ? 0 : this.manual + dt;
    const boss = G.boss.active, bl = boss && G.boss.look();
    if (this.manual > 0.9) {
      if (boss) { const bd = hyp(P.p.x - bl.x, P.p.z - bl.z); this.yaw = turn(this.yaw, Math.atan2(P.p.x - bl.x, P.p.z - bl.z), dt * Math.min(3, bd * 0.35)); this.pitch = damp(this.pitch, 0.3, 2, dt); }
      else if (P.vine) { this.yaw = turn(this.yaw, Math.atan2(P.vine.nx, P.vine.nz) + 0.35, dt * 3); this.pitch = damp(this.pitch, 0.22, 2, dt); }
      else if (P.speed > 1) { this.yaw -= P.side * dt * 1.15; this.pitch = damp(this.pitch, 0.36, 0.8, dt); }
    }
    this.dist = damp(this.dist, boss ? 10.5 : 8.5, 2, dt); this.t.x = damp(this.t.x, P.p.x, 14, dt); this.t.z = damp(this.t.z, P.p.z, 14, dt); this.t.y = damp(this.t.y, P.p.y + (boss ? 2 : 1.3), P.ground || P.p.y < this.t.y - 2.4 ? 9 : 3.5, dt);
    const cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp, want = this.free(this.t, dx, dy, dz, this.dist); this.d = damp(this.d, want, want < this.d ? 22 : 3, dt);
    this.cut = this.d - 1.4; this.feet = P.p.y + 0.7; const s = Prefs.calm ? 0 : this.shake * this.shake * 0.7; this.pos.set(this.t.x + dx * this.d + (Math.random() - 0.5) * s, this.t.y + dy * this.d + (Math.random() - 0.5) * s, this.t.z + dz * this.d);
  }
}

// ---------- Mallow and Marsh: the same moves as in the first game, with one or two that only one of them can do ----------
class Player {
  constructor(scene, i) {
    this.i = i; this.name = ['Mallow', 'Marsh'][i]; this.m = i ? makeMarsh() : makeMallow(); scene.add(this.m.root, this.m.shadow); this.p = { x: i * 1.6, y: 0, z: 16 }; this.v = { x: 0, y: 0, z: 0 }; this.yaw = PI; this.r = 0.42; this.h = 1.25;
    this.hp = 100; this.ground = true; this.coyote = 0; this.buf = 9; this.rollT = 0; this.rollCd = 0; this.inv = 0; this.atkT = 0; this.combo = 0; this.since = 9; this.chg = 0; this.perfect = 0; this.vine = null; this.vineCd = 0; this.held = null; this.speed = 0; this.side = 0; this.t = i; this.sq = 0; this.safe = { x: 0, y: 0, z: 16 }; this.stepT = 0; this.stun = 0; this.glideT = 0;
    this.cool = 0; this.cool2 = 0; this.dashT = 0; this.bubT = 0; this.paws = 0; this.hot = 0; this.teamAt = -9; this.up = 0; this.downT = 0; this.wait = false; this.stuck = 0; this.dead = false;
    this.arc = new T.Mesh(new T.RingGeometry(0.75, 2.1, 20, 1, 0, PI * 1.1), new T.MeshBasicMaterial({ color: i ? 0xffb347 : 0xffdc6b, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); this.arc.rotation.x = -PI / 2; this.arcG = new T.Group(); this.arcG.add(this.arc); scene.add(this.arcG); this.aura = halo(0xffd25a, 2, 0); scene.add(this.aura);
    this.extras(scene);
  }
  get max() { return 100 + G.save.hp * 30; }
  get ai() { return G.sit === 'solo' && G.me !== this.i; } // the friend, when one person plays
  jolt(a) { if (!this.ai) this.cam.shake = Math.max(this.cam.shake, a); }
  tell(t) { if (!this.ai) G.ui.pop(t, '', this); }
  place(x, y, z, yaw) { Object.assign(this.p, { x, y, z }); this.v = { x: 0, y: 0, z: 0 }; this.vine = null; this.belly = 0; this.rollT = 0; this.rush = null; this.dashT = this.bubT = this.hot = this.stuck = 0; this.ground = true; this.on = null; this.chg = 0; this.safe = { x, y, z }; if (yaw !== undefined) this.yaw = yaw; }
  update(dt, I) {
    const p = this.p, v = this.v; this.t += dt; this.inv -= dt; this.rollCd -= dt; this.atkT -= dt; this.since += dt; this.vineCd -= dt; this.stun -= dt; this.perfect -= dt; if (this.dead) return this.lie(dt); if (G.team) return;
    if (this.hot > 0 && (this.hot -= dt) <= 0) this.back(); const free = !G.busy() && this.stun <= 0 && !(this.hot > 0), pr = free ? I.pressed : {}, hd = free ? I.held : {};
    let mv = free ? I.move() : { x: 0, y: 0 }, cy = this.cam.yaw, wx = Math.cos(cy) * mv.x - Math.sin(cy) * mv.y, wz = -Math.sin(cy) * mv.x - Math.cos(cy) * mv.y; if (free && I.world) { wx = I.world.x; wz = I.world.z; } this.side = mv.x;
    const mag = Math.min(1, hyp(wx, wz)); this.buf = pr.jump ? 0 : this.buf + dt; this.coyote = this.ground ? 0 : this.coyote + dt; this.powers(dt, pr, wx, wz, mag); if (pr.team) { this.teamAt = G.t; Snd.play('ready'); }
    if (this.vine) return this.climb(dt, I, mv, pr, wx, wz);
    // roll
    if (pr.roll && this.rollCd <= 0 && !this.held) { this.rollT = 0.42; this.rollCd = 0.62; this.rollUsed = false; this.chg = 0; if (mag > 0.1) this.yaw = Math.atan2(wx, wz); Snd.play('roll'); Fx.burst(p.x, p.y + 0.2, p.z, { n: 6, c: '#fff1d6', up: 1, speed: 2 }); }
    const r0 = this.rollT; this.rollT -= dt; const rolling = this.rollT > 0; this.bellySlide(dt, r0, hd, pr);
    // attack: a tap swipes, holding charges
    if (this.held) { if (pr.use || pr.attack) this.toss(); }
    else if (!rolling) {
      if (pr.attack) this.atkBuf = 0.25; this.atkBuf = (this.atkBuf || 0) - dt;
      if (this.atkBuf > 0 && this.atkT <= 0) { this.atkBuf = 0; this.combo = this.since < 0.55 ? (this.combo + 1) % 3 : 0; this.swipe(this.combo); this.chg = 0; }
      if (hd.attack) { const was = this.chg; this.chg += dt; if (was < 0.7 && this.chg >= 0.7) { Snd.play('ready'); Fx.burst(p.x, p.y + 0.8, p.z, { n: 12, c: ['#ffd75e', '#fff3c2'], up: 2, g: 0 }); } }
      else { if (this.chg >= 0.7) this.swipe(3); this.chg = 0; }
      if (pr.snack) G.eat();
    }
    if (this.hitAt !== undefined && (this.hitAt -= dt) <= 0) { this.hitAt = undefined; this.strike(); }
    // run
    const slow = this.held ? 0.78 : this.chg > 0.25 ? 0.5 : this.atkT > 0 ? 0.62 : 1, wade = p.y < -0.45 && hyp(p.x - POND.x, p.z - POND.z) < POND.r ? 0.7 : 1, sp = RUN * slow * wade * (this.paws > 0 ? 1.35 : 1);
    if (this.belly > 0) { if (mag > 0.1) this.yaw = turn(this.yaw, Math.atan2(wx, wz), dt * 3.2); const s = 15.5; v.x = Math.sin(this.yaw) * s; v.z = Math.cos(this.yaw) * s; }
    else if (this.rush) { v.x = this.rush.x * this.rush.v; v.z = this.rush.z * this.rush.v; }
    else if (rolling) { v.x = Math.sin(this.yaw) * 11.5; v.z = Math.cos(this.yaw) * 11.5; }
    else if (this.stun <= 0 && !(this.hot > 0)) { const k = this.ground ? this.on && this.on.ice && !G.boss.active ? 6 : 13 : 7; v.x = damp(v.x, wx * sp, k, dt); v.z = damp(v.z, wz * sp, k, dt); if (mag > 0.1 && this.atkT <= 0.05) this.yaw = turn(this.yaw, Math.atan2(wx, wz), dt * 13); }
    // jump
    if (this.buf < 0.14 && this.coyote < 0.13 && v.y <= 0.1) { v.y = JUMP; this.ground = false; this.coyote = 9; this.buf = 9; this.jumping = true; this.sq = -0.25; this.rollT = 0; Snd.play('jump'); Fx.burst(p.x, p.y + 0.1, p.z, { n: 6, c: '#fff6e0', up: 0.8, speed: 2 }); }
    if (this.jumping && v.y > 4 && free && !I.held.jump && !I.world) { v.y = 4; this.jumping = false; }
    this.gliding = !this.i && free && (hd.jump || (I.world && v.y < -4 && this.ai)) && v.y < 0 && !this.ground && !this.held && !this.rush;
    v.y -= GRAV * (this.gliding ? 0.25 : 1) * dt; if (this.gliding) v.y = Math.max(v.y, -2.2); v.y = Math.max(v.y, -26); if (this.rush) v.y = Math.max(v.y, 0); if (this.bubT > 0) { v.y = 3.4; this.ground = false; }
    // steam lifts Mallow, who is light. Marsh is too heavy
    this.steamy = Math.max(0, (this.steamy || 0) - dt); for (const a of W.airs) if (hyp(p.x - a.x, p.z - a.z) < a.r && p.y > a.y0 - 1 && p.y < a.y1) { if (this.i) { if (!this.ai && !(this.steamTip > G.t)) { this.steamTip = G.t + 4; this.tell('Marsh is too heavy for the steam. Mallow can ride it!'); } continue; } if (this.ai) continue; v.y = damp(Math.max(v.y, 0), Math.min(9, (a.y1 - p.y) * 3 + 1), 7, dt); if (!this.steamy) Snd.play('steam'); this.steamy = 0.3; this.gliding = true; this.jumping = false; this.ground = false; }
    if (this.gliding && (this.whirr = (this.whirr || 0) - dt) < 0) { this.whirr = 0.24; Snd.play('whirr'); }
    // mushrooms: a light nudge towards the next cap when you are steering that way anyway
    if (!this.ground && this.bounced && mag > 0.2) for (const b of W.bouncers) { const dx = b.x - p.x, dz = b.z - p.z, d = hyp(dx, dz); if (b !== this.bounced && !b.off && d < 5 && b.y1 < p.y + 0.6 && (dx * wx + dz * wz) / (d || 1) > 0.5) { v.x += dx / d * dt * 7; v.z += dz / d * dt * 7; } }
    if (this.ground && this.on && this.on.move) p.x += this.on.vx || 0;
    p.x += v.x * dt; p.z += v.z * dt; W.push(p, this.r, this.h); if (G.boss.active) G.boss.hold(p);
    const o = G.heroes[1 - this.i], ox = p.x - o.p.x, oz = p.z - o.p.z, od = hyp(ox, oz); if (od < 0.8 && Math.abs(p.y - o.p.y) < 1 && !o.dead) { const k = (0.8 - od) * 0.5; p.x += (od ? ox / od : 1) * k; p.z += (od ? oz / od : 0) * k; }
    if (v.y > 0) { const c = W.roof(p.x, p.z, p.y + this.h, p.y + this.h + v.y * dt + 0.05); if (c < 1e8) { p.y = c - this.h - 0.06; v.y = 0; } }
    const py = p.y; p.y += v.y * dt; let f = W.floor(p.x, p.z, Math.max(py, p.y), 0.2); const lava = W.lavaAt(p.x, p.z); if (lava && this.paws > 0 && lava.y > f.y && Math.max(py, p.y) > lava.y - 1) f = { y: lava.y, on: null, warm: true };
    if (v.y <= 0 && p.y <= f.y + (this.ground ? 0.32 : 0.02) && f.y > VOID) {
      if (f.on && f.on.bounce) { p.y = f.y; const big = this.buf < 0.22 || hd.jump; v.y = big ? 18 : 15.6; this.buf = 9; this.ground = false; this.jumping = false; this.bounced = f.on; this.sq = 0.4; Snd.play('bounce'); if (f.on.popped) f.on.popped(); Fx.burst(p.x, p.y + 0.1, p.z, { n: 14, c: ['#ffd1e8', '#fff3c2', '#c9b2ff'], up: 3, speed: 3 }); }
      else { if (!this.ground) { const s = -v.y; if (s > 5) { Snd.play('land'); this.sq = Math.min(0.4, s * 0.025); Fx.burst(p.x, f.y + 0.1, p.z, { n: 6, c: '#fff1d6', up: 1, speed: 2 }); } this.bounced = null; } p.y = f.y; v.y = 0; this.ground = true; this.on = f.on; if (!f.warm && !(f.on && (f.on.crumble || f.on.move || f.on.lava)) && !(this.hot > 0) && (edgeDist(p.x, p.z) > 0.8 || f.on)) this.safe = { x: p.x, y: p.y, z: p.z }; }
    } else { this.ground = false; this.on = null; }
    if (lava && !(this.paws > 0) && !this.ground && p.y < lava.y + 0.05 && v.y <= 0) { p.y = lava.y; this.burn(); }
    // vines
    if (this.vineCd <= 0 && !this.held && !rolling) { const w = W.vineAt(p.x, p.y + 0.3, p.z); if (w && (wx * w.nx + wz * w.nz) < -0.35 && p.y < w.y1 - 0.5) { this.vine = w; v.x = v.y = v.z = 0; this.ground = false; this.chg = 0; Snd.play('grab'); return; } }
    if (p.y < W.deep(this.safe)) G.oops(this); this.speed = hyp(v.x, v.z); if (this.ground && this.speed > 2 && !rolling && (this.stepT -= dt * this.speed) < 0) { this.stepT = 2.1; if (!this.ai) Snd.play(W.snowy ? 'crunch' : 'step'); }
  }
  bellySlide(dt, r0, hd, pr) { // keep holding roll after a roll; ice and hills keep it going
    const p = this.p; if (r0 > 0 && this.rollT <= 0 && hd.roll && this.ground && !this.held) { this.belly = 1.1; this.bumped = new Set(); Snd.play('roll'); } if (!(this.belly > 0)) return;
    const down = landHeight(p.x, p.z) - landHeight(p.x + Math.sin(this.yaw), p.z + Math.cos(this.yaw)) > 0.06; if (this.ground) this.belly -= dt * ((this.on && this.on.ice) || down ? 0.15 : 1); if (!hd.roll || pr.jump || pr.attack || this.vine) this.belly = 0; this.rollCd = 0.3; if (Math.random() < 0.6) Fx.burst(p.x, p.y + 0.1, p.z, { n: 2, c: ['#ffffff', '#bdeaff'], up: 1.5, speed: 2 });
    for (const e of G.enemies) if (e.alive && !this.bumped.has(e) && hyp(e.p.x - p.x, e.p.z - p.z) < e.r + 0.95 && Math.abs(e.p.y - p.y) < 1.8) { this.bumped.add(e); this.inv = Math.max(this.inv, 0.35); e.hit(45 * (1 + G.save.atk * 0.3), 3, this); this.jolt(0.45); }
  }
  climb(dt, I, mv, pr, wx, wz) {
    const w = this.vine, p = this.p, tx = -w.nz, tz = w.nx, lim = w.w / 2 - 0.45; let up = mv.y, al = (p.x - w.x) * tx + (p.z - w.z) * tz, side = mv.x * (Math.cos(this.cam.yaw) * tx - Math.sin(this.cam.yaw) * tz);
    if (I.world && !G.busy()) { up = -(wx * w.nx + wz * w.nz); side = wx * tx + wz * tz; }
    side = Math.abs(side) > 0.2 ? Math.sign(side) * Math.min(1, Math.abs(side)) : 0; const o = al, oy = p.y; al = clamp(al + side * 3.4 * dt, -lim, lim); p.y += up * 4 * dt; this.speed = hyp(al - o, p.y - oy) / dt;
    p.x = w.x + tx * al + w.nx * 0.5; p.z = w.z + tz * al + w.nz * 0.5; this.yaw = Math.atan2(-w.nx, -w.nz); if (this.speed > 1 && (this.stepT -= dt) < 0) { this.stepT = 0.25; Snd.play('step'); Fx.burst(p.x, p.y + 0.6, p.z, { n: 2, c: '#8fe05a', up: 0.5, speed: 1 }); }
    if (p.y > w.y1 - 0.55) { p.x -= w.nx * 1.15; p.z -= w.nz * 1.15; p.y = w.y1 + 0.02; this.vine = null; this.vineCd = 0.3; this.sq = 0.2; Snd.play('land'); return; }
    if (p.y < w.y0) { p.y = w.y0 + 0.02; this.vine = null; this.vineCd = 0.3; return; }
    if (pr.jump) { this.vine = null; this.vineCd = 0.45; this.v = { x: w.nx * 5 + tx * side * 5, y: 7.5, z: w.nz * 5 + tz * side * 5 }; this.buf = 9; this.coyote = 9; Snd.play('jump'); }
  }
  swipe(k) {
    // turn towards a nearby target so taps connect
    const p = this.p; let best = null, bd = 3.8; for (const e of G.targets(this)) { const d = hyp(e.p.x - p.x, e.p.z - p.z) - e.r; if (d < bd) { bd = d; best = e; } } if (best) this.yaw = Math.atan2(best.p.x - p.x, best.p.z - p.z);
    this.kind = k; this.atkT = k === 3 ? 0.42 : 0.27; this.atkLen = this.atkT; this.since = 0; this.hitAt = 0.07; const fx = Math.sin(this.yaw) * 1.5, fz = Math.cos(this.yaw) * 1.5; if (W.floor(p.x + fx, p.z + fz, p.y).y < p.y - 1.5) { this.v.x = this.v.z = 0; } else if (this.stun <= 0 && this.ground) { this.v.x += Math.sin(this.yaw) * 3.5; this.v.z += Math.cos(this.yaw) * 3.5; } Snd.play(k === 3 ? 'charge' : 'swipe'); if (k === 3) this.jolt(0.4);
  }
  strike(k = this.kind) { // 0, 1, 2: swipe, swipe, spin. 3: the big one. 4: Marsh's Dash. 5: Mallow's Glow
    const p = this.p, rng = [1.9, 1.9, 2.3, 2.9, 1.1, 7][k], dmg = [10, 10, 16, 34, 26, 12][k] * (1 + G.save.atk * 0.3) * (this.perfect > 0 ? 2 : 1) * (this.ai ? 0.5 : 1) * (this.paws > 0 ? 1.25 : 1); let hit = false;
    for (const e of G.targets(this)) { const dx = e.p.x - p.x, dz = e.p.z - p.z, d = hyp(dx, dz) - e.r; if (d > (e.reach && k === 5 ? e.reach : rng) || Math.abs(e.p.y - p.y) > (e.tall || 2.2) + (k === 5 ? 2 : 0) || (k === 4 && this.struck.has(e.id || e))) continue; if (k < 2 && d > 0.6 && (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d + e.r) < -0.1) continue; if (k === 4) this.struck.add(e.id || e); if (e.hit(dmg, k, this)) hit = true; }
    if (hit) { this.perfect = 0; this.jolt(k > 1 ? 0.45 : 0.25); if (!this.ai) G.freeze = k > 1 ? 0.06 : 0.035; } return hit;
  }
  hurt(n, sx, sz, soft) {
    if (this.dead || G.busy() || G.team || this.dashT > 0) return false; if (this.rollT > 0) { if (!this.rollUsed && this.rollT > 0.16) { this.rollUsed = true; this.perfect = 3; if (!this.ai) { Snd.play('perfect'); this.tell('Perfect dodge! Next hit is stronger'); } Fx.burst(this.p.x, this.p.y + 0.8, this.p.z, { n: 18, c: ['#8fe9ff', '#ffffff'], up: 3, g: 1 }); } return false; } if (this.inv > 0) return false;
    this.hp -= n * (G.easy ? 0.5 : 1) * (this.ai ? 0.5 : 1); this.inv = 1.15; this.chg = 0; this.bubT = 0; if (this.vine) { this.vine = null; this.vineCd = 0.5; } if (!soft) { this.stun = 0.22; const dx = this.p.x - sx, dz = this.p.z - sz, d = hyp(dx, dz) || 1; this.v = { x: dx / d * 7.5, y: 4.5, z: dz / d * 7.5 }; this.ground = false; } Snd.play('hurt'); this.jolt(0.6); if (!this.ai) G.ui.hurt(this); Fx.burst(this.p.x, this.p.y + 0.8, this.p.z, { n: 10, c: ['#ff8a7a', '#ffd2b4'] }); if (this.held) this.drop(); if (this.hp <= 0) { this.hp = 0; this.fall(); } return true;
  }
  take(o) { this.held = o; o.state = 'held'; this.chg = 0; this.atkBuf = 0; Snd.play('grab'); }
  drop() { const o = this.held; this.held = null; if (!o) return; o.state = 'loose'; const a = Math.random() * TAU; o.p.y = this.p.y + 1.6; o.v = { x: Math.cos(a) * 4, y: 5, z: Math.sin(a) * 4 }; }
  toss() {
    const o = this.held, p = this.p; this.held = null; const f = { x: p.x, y: p.y + 2.1, z: p.z }; let best = null, bs = 1e9;
    for (const a of G.aims()) { const dx = a.x - p.x, dz = a.z - p.z, d = hyp(dx, dz), off = Math.min(Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)), Math.abs(wrap(Math.atan2(dx, dz) - this.cam.yaw - PI)) + 0.15); if (d > (a.far || 17) || off > 0.75) continue; const s = d + off * 14; if (s < bs) { bs = s; best = a; } }
    if (best) { const dx = best.x - f.x, dy = best.y - f.y, dz = best.z - f.z, t = Math.max(0.22, hyp(dx, dy, dz) / 21); o.v = { x: dx / t, y: dy / t + 0.5 * o.g * t, z: dz / t }; this.yaw = Math.atan2(dx, dz); } else { const s = 13; o.v = { x: Math.sin(this.yaw) * s, y: 5, z: Math.cos(this.yaw) * s }; }
    Object.assign(o.p, f); o.state = 'thrown'; o.t = 0; this.atkT = 0.2; this.atkLen = 0.2; this.kind = -1; Snd.play('toss');
  }
  pose(dt) {
    const m = this.m, p = this.p, t = this.t, run = this.ground ? clamp(this.speed / RUN, 0, 1.2) : 0; this.ph = (this.ph || 0) + this.speed * dt * 2.3; this.sq = damp(this.sq, 0, 9, dt); m.root.position.set(p.x, p.y, p.z); m.root.rotation.order = 'YXZ'; m.root.rotation.set(0, this.yaw, 0); const b = m.body; let sy = 1 - this.sq + Math.sin(t * 2.6) * 0.012, rx = run * 0.14, ry = 0, y = Math.abs(Math.sin(this.ph)) * 0.045 * run; const sw = Math.sin(this.ph) * run;
    m.legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw) * 0.9; }); m.arms.forEach((a, i) => { a.rotation.set((i ? sw : -sw) * 0.8, 0, (i ? 1 : -1) * 0.35); }); m.tail.rotation.set(Math.sin(t * 2) * 0.08 - run * 0.25, Math.sin(t * 3.1) * 0.22, 0); const ear = this.ground ? Math.sin(t * 1.7) * 0.05 - run * 0.25 : clamp(-this.v.y * 0.05, -0.5, 0.5); m.ears.forEach((e) => { e.rotation.x = ear; });
    if (!this.ground && !this.vine) { m.legs.forEach((l, i) => { l.rotation.x = i % 3 ? -0.6 : 0.75; }); m.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 1.8; }); rx = clamp(-this.v.y * 0.015, -0.2, 0.2); sy += clamp(this.v.y * 0.008, -0.06, 0.1); }
    if (this.gliding) { m.tail.rotation.z = t * 24; m.tail.rotation.x = -0.9; } if (this.vine) { const c = Math.sin(p.y * 4 + p.x + p.z); m.arms.forEach((a, i) => { a.rotation.set(-2.6 + (i ? c : -c) * 0.5, 0, 0); }); m.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? -c : c) * 0.6; }); if (this.i) rx = -1; }
    if (this.belly > 0) { rx = this.i ? 0.3 : 1.35; y = this.i ? -0.2 : 0.16; m.arms.forEach((a, i) => { a.rotation.set(0, 0, (i ? 1 : -1) * 2.2); }); m.legs.forEach((l, i) => { l.rotation.x = this.i ? (i < 2 ? -1.4 : 1.4) : 0.5; }); }
    if (this.dashT > 0) { rx = 0.25; m.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.2 : 1.2; }); } if (G.team) { rx = G.team.t * 26; sy = 0.86; }
    if (this.rollT > 0) { rx = (1 - this.rollT / 0.42) * TAU; sy = 0.86; y += 0.02; } if (this.held) m.arms.forEach((a) => { a.rotation.set(-2.9, 0, 0); }); if (this.chg > 0.2) { ry = Math.sin(t * 40) * 0.03; sy -= Math.min(0.12, this.chg * 0.12); m.tail.rotation.x = -0.7; m.tail.rotation.y = Math.sin(t * 22) * 0.4; }
    let arc = 0; if (this.atkT > 0 && this.kind >= 0) { const k = 1 - this.atkT / this.atkLen; ry += (this.kind === 1 ? -1 : 1) * (this.kind >= 2 ? TAU : PI * 1.5) * smooth(k * 1.2); arc = 1 - k; this.arcG.position.set(p.x, p.y + 0.55, p.z); this.arcG.rotation.y = this.yaw + (this.kind === 1 ? -1 : 1) * (k * 3.4 - 1.2) - 0.3; const s = [1, 1, 1.15, 1.45][this.kind] || 1; this.arcG.scale.set(s, s, s); } this.arc.material.opacity = arc * 0.85;
    let rz = 0; if (this.dead) { rz = this.i ? 1.45 : 0; rx = this.i ? 0 : 1.4; y = 0.1 - (m.mid ? 0.25 : 0); } b.rotation.set(rx, ry, rz); b.position.y = y + (this.rollT > 0 && !m.mid ? 0.1 : 0) + (m.mid || 0) * sy; const sx = 1 + (1 - sy) * 0.6; b.scale.set(sx, sy, sx); const bl = t % 3.7 < 0.13 || this.dead ? 0.1 : 1; m.eyes.forEach((e) => { e.scale.y = bl; }); m.root.visible = !this.hidden && !(this.inv > 0 && this.inv < 1.2 && !this.dead && !G.scene_ && Math.floor(t * 16) % 2);
    const lit = this.chg > 0.7 ? 0.9 : this.perfect > 0 ? 0.8 : this.atkT > 0 ? 0.7 : 0.25; const hl = m.tail.userData.halo; if (hl) hl.material.opacity = damp(hl.material.opacity, lit, 12, dt); const f = W.floor(p.x, p.z, p.y, 0.05).y; m.shadow.visible = !this.hidden && f > VOID; m.shadow.position.set(p.x, f + 0.05, p.z); const h = clamp((p.y - f) / 12, 0, 1); m.shadow.scale.setScalar((this.i ? 1.4 : 1.25) + h * 0.5); m.shadow.material.opacity = 0.42 - h * 0.12; this.aura.position.set(p.x, p.y + 0.7, p.z); this.aura.material.opacity = this.perfect > 0 ? 0.6 : 0;
    this.look(dt); if (this.held) { const o = this.held; o.p.x = p.x; o.p.y = p.y + 1.75; o.p.z = p.z; }
  }
}

// ---------- things to throw ----------
class Throwable {
  constructor(scene, kind, x, y, z) { this.kind = kind; this.light = kind === 'egg'; this.g = 13; this.home = { x, y, z }; this.p = { x, y, z }; this.v = { x: 0, y: 0, z: 0 }; this.state = 'loose'; this.t = 0; this.m = makeRock(); this.life = 1e9; scene.add(this.m); this.scene = scene; }
  remove() { this.scene.remove(this.m); this.gone = true; }
  reset() { Fx.burst(this.p.x, this.p.y, this.p.z, { n: 8, c: '#c9c4d4' }); Object.assign(this.p, this.home); this.v = { x: 0, y: 0, z: 0 }; this.state = 'loose'; this.away = 0; }
  update(dt) {
    const p = this.p, v = this.v; this.t += dt; this.m.position.set(p.x, p.y, p.z); this.m.rotation.y += dt * 2; if (this.state === 'held') return;
    v.y -= this.g * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; const f = W.floor(p.x, p.z, p.y + 0.2).y + 0.45;
    if (this.state === 'thrown') { for (const a of G.aims()) if (hyp(a.x - p.x, a.y - p.y, a.z - p.z) < (a.size ?? 1.1)) { a.on(this); this.reset(); return; } if (p.y < f) this.state = 'loose'; }
    if (this.state === 'loose') { if (p.y < f) { p.y = f; v.y = Math.abs(v.y) > 1.5 ? -v.y * 0.45 : 0; v.x *= 0.86; v.z *= 0.86; } this.away = hyp(p.x - this.home.x, p.z - this.home.z) > 3 ? (this.away || 0) + dt : 0; if (p.y < -20 || this.away > 9) this.reset(); }
  }
}

// ---------- things that get thrown at you, with a circle where they will land ----------
class Shot {
  constructor(scene, from, to, o) {
    this.scene = scene; this.o = o; this.t = 0; this.T = o.time; this.a = from; this.b = to; const s = o.big ? 0.75 : 0.36; this.m = new T.Mesh(SHARED.round, o.mat ? o.mat : o.lava ? MAT.lava : o.snow ? MAT.snow : o.sand ? MAT.sand : MAT.goo); this.m.scale.setScalar(s); this.ring = new T.Mesh((SHARED.mark ||= new T.RingGeometry(0.82, 1, 24)), new T.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide })); this.ring.rotation.x = -PI / 2; this.ring.position.set(to.x, to.y + 0.07, to.z); this.ring.scale.setScalar(o.r); this.fill = new T.Mesh((SHARED.fill ||= new T.CircleGeometry(1, 24)), new T.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.3, depthWrite: false })); this.fill.rotation.x = -PI / 2; this.fill.position.copy(this.ring.position); scene.add(this.m, this.ring, this.fill);
  }
  update(dt) {
    this.t += dt; const k = this.t / this.T, a = this.a, b = this.b; this.m.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + Math.sin(k * PI) * this.o.arc, lerp(a.z, b.z, k)); this.fill.scale.setScalar(this.o.r * clamp(k, 0.01, 1)); if (k < 1) return; for (const P of G.heroes) if (hyp(P.p.x - b.x, P.p.z - b.z) < this.o.r + 0.25 && P.p.y < b.y + 1.4 && P.p.y > b.y - 1.2) P.hurt(this.o.dmg, b.x, b.z);
    Snd.play('splash'); Fx.burst(b.x, b.y + 0.2, b.z, { n: this.o.big ? 22 : 10, c: this.o.c ? this.o.c : this.o.lava ? ['#ff8a2a', '#ffd34f', '#6d4147'] : this.o.snow ? ['#ffffff', '#bdeaff'] : this.o.sand ? ['#e8c584', '#d9a860'] : ['#3a1b4d', '#6a3a90', '#251032'], speed: 4, up: 4 }); if (this.o.pool) G.pools.push(new Pool(this.scene, b, this.o.pool)); this.remove();
  }
  remove() { this.scene.remove(this.m, this.ring, this.fill); this.gone = true; }
}
class Pool { // a dark puddle that stays on the ground for a while
  constructor(scene, p, o) { this.scene = scene; this.p = p; this.r = o.r; this.life = o.life; this.m = new T.Mesh(SHARED.round, o.lava ? MAT.lava : MAT.goo); this.m.position.set(p.x, p.y, p.z); this.m.scale.set(0.1, 0.1, 0.1); scene.add(this.m); this.rim = new T.Mesh(new T.RingGeometry(0.92, 1.03, 22), new T.MeshBasicMaterial({ color: o.lava ? 0xffd34f : 0xb06cff, transparent: true, opacity: 0.7, side: T.DoubleSide })); this.rim.rotation.x = -PI / 2; this.rim.position.set(p.x, p.y + 0.08, p.z); scene.add(this.rim); this.t = 0; }
  update(dt) { this.t += dt; const k = Math.min(1, this.t * 5, Math.max(0, this.life - this.t) * 2); this.m.scale.set(this.r * k, 0.14, this.r * k); this.rim.scale.setScalar(Math.max(0.01, this.r * k)); for (const P of G.heroes) if (k > 0.8 && P.p.y < this.p.y + 0.35 && hyp(P.p.x - this.p.x, P.p.z - this.p.z) < this.r) P.hurt(9, this.p.x, this.p.z); if (this.t > this.life) this.remove(); }
  remove() { this.scene.remove(this.m, this.rim); this.gone = true; }
}

class Dummy { constructor(scene, x, z) { this.p = { x, y: landHeight(x, z), z }; this.r = 0.6; this.t = 0; this.m = new T.Group(); this.m.add(new Builder(4).add('cyl', '#8a5b3c', 0, 0.5, 0, 0.13, 1, 0.13).add('ball', '#e0a765', 0, 1.15, 0, 0.55, 0.6, 0.55).add('cap', '#8a5a34', 0, 1.35, 0, 0.62, 0.5, 0.62).add('box', '#5a3820', -0.2, 1.15, 0.5, 0.12, 0.12, 0.08).add('box', '#5a3820', 0.2, 1.15, 0.5, 0.12, 0.12, 0.08).mesh()); this.m.position.set(x, this.p.y, z); scene.add(this.m); } hit(d, k) { this.t = 1; Snd.play('hit'); Fx.burst(this.p.x, this.p.y + 1.1, this.p.z, { n: 7, c: ['#e0a765', '#ffe08c'] }); return true; } update(dt) { this.t = Math.max(0, this.t - dt * 1.6); this.m.rotation.x = Math.sin(this.t * 20) * this.t * 0.35; } }
