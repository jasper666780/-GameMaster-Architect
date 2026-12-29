'use strict';
// Everything that moves: particles, camera, Mallow, villagers, Murk enemies, things you can throw, and the boss.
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
  update(dt, t, P) {
    let k = 0; const got = G.save.gotSet, put = (x, y, z, s = 1) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, t * 3 + x, 0)), _s.set(s, s, s)); this.m.setMatrixAt(k++, _m); };
    for (const c of this.fixed) { if (got.has(c.i)) continue; const d = hyp(c.x - P.x, c.z - P.z); if (d < 1.1 && Math.abs(c.y - P.y - 0.6) < 1.5) { got.add(c.i); G.addCoins(3, c); continue; } if (d < 80) put(c.x, c.y + Math.sin(t * 2.5 + c.i) * 0.1, c.z); }
    for (const c of this.loose) { c.t += dt; c.vy -= 18 * dt; const d = hyp(c.x - P.x, P.y + 0.6 - c.y, c.z - P.z); if (c.take && c.t > 0.45 && d < 5) { const s = 13 * dt / Math.max(d, 0.2); c.x += (P.x - c.x) * s; c.y += (P.y + 0.6 - c.y) * s; c.z += (P.z - c.z) * s; c.vy = 0; if (d < 0.8) { c.dead = true; G.addCoins(3, c); } } else { c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const f = W.floor(c.x, c.z, c.y + 0.4).y + 0.35; if (c.y < f && f > -50) { c.y = f; c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.45 : 0; c.vx *= 0.6; c.vz *= 0.6; } } if (c.t > (c.take ? 14 : 1.4) || c.y < -40) c.dead = true; put(c.x, c.y, c.z, c.take ? 1 : clamp(1.4 - c.t, 0, 1)); }
    this.loose = this.loose.filter((c) => !c.dead); this.m.count = k; this.m.instanceMatrix.needsUpdate = true;
  }
}

class Cam {
  constructor(c) { this.c = c; this.yaw = 0; this.pitch = 0.36; this.dist = 8.5; this.d = 8.5; this.manual = 9; this.t = new T.Vector3(); this.shake = 0; this.shot = null; }
  snap(yaw) { if (yaw !== undefined) this.yaw = yaw; const p = G.player.p; this.t.set(p.x, p.y + 1.3, p.z); this.d = this.dist; this.manual = 9; }
  update(dt, I) {
    const P = G.player, c = this.c, mx = I.cam.x * Prefs.look, my = I.cam.y * Prefs.look * (Prefs.invert ? -1 : 1); I.cam.x = I.cam.y = 0; this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.shot) { const s = this.shot; uCut.value = c.position.distanceTo(s.l) - 2.5; uFeet.value = s.l.y - 0.4; uAt.value.set(0, 0, 0); s.t += dt; const k = Prefs.calm ? 0 : smooth(s.t / s.dur); c.position.lerpVectors(s.a, s.b, k); c.lookAt(s.l.x, s.l.y, s.l.z); return; }
    this.yaw -= mx; this.pitch = clamp(this.pitch + my, -0.12, 1.15); this.manual = mx || my ? 0 : this.manual + dt;
    const boss = G.boss && G.boss.active, bl = boss && G.boss.look();
    if (this.manual > 0.9) {
      if (P.sled) { this.yaw = turn(this.yaw, 0, dt * 5); this.pitch = damp(this.pitch, 0.42, 3, dt); }
      else if (P.carpet) { this.yaw = turn(this.yaw, P.yaw + PI, dt * 3.4); this.pitch = damp(this.pitch, 0.3, 3, dt); }
      else if (boss) { const bd = hyp(P.p.x - bl.x, P.p.z - bl.z); this.yaw = turn(this.yaw, Math.atan2(P.p.x - bl.x, P.p.z - bl.z), dt * Math.min(3, bd * 0.35)); this.pitch = damp(this.pitch, 0.3, 2, dt); }
      else if (P.vine) { this.yaw = turn(this.yaw, Math.atan2(P.vine.nx, P.vine.nz) + 0.35, dt * 3); this.pitch = damp(this.pitch, 0.22, 2, dt); }
      else if (P.speed > 1) { this.yaw -= P.side * dt * 1.15; this.pitch = damp(this.pitch, 0.36, 0.8, dt); }
    }
    const fr = W.frame && !boss ? W.frame(P.p) : null; if (fr && this.manual > 0.9) { this.yaw = turn(this.yaw, fr.yaw, dt * 1.6); if (fr.pitch) this.pitch = damp(this.pitch, fr.pitch, 2, dt); } this.dist = damp(this.dist, fr ? fr.dist : boss || P.sled || P.carpet ? 10.5 : P.small < 1 ? 5 : 8.5, 2, dt);
    this.t.x = damp(this.t.x, fr ? fr.x : P.p.x, fr ? 6 : 14, dt); this.t.z = damp(this.t.z, fr && fr.z ? fr.z : P.p.z, 14, dt); this.t.y = damp(this.t.y, P.p.y + (boss ? 2 : P.small < 1 ? 0.6 : 1.3), P.ground || P.p.y < this.t.y - 2.4 ? 9 : 3.5, dt);
    const cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp; let want = this.dist;
    for (let d = 1.2; d <= this.dist; d += 0.4) if (W.blocked(this.t.x + dx * d, this.t.y + dy * d, this.t.z + dz * d)) { want = Math.max(1.8, d - 0.5); break; }
    this.d = damp(this.d, want, want < this.d ? 22 : 3, dt);
    uCut.value = this.d - 1.4; uFeet.value = P.p.y + (P.small < 1 ? 0.25 : 0.7); uAt.value.set(0, 0, 0); const s = Prefs.calm ? 0 : this.shake * this.shake * 0.7; c.position.set(this.t.x + dx * this.d + (Math.random() - 0.5) * s, this.t.y + dy * this.d + (Math.random() - 0.5) * s, this.t.z + dz * this.d); c.lookAt(this.t.x, this.t.y, this.t.z); if (this.roll && !Prefs.calm) c.rotateZ(this.roll);
  }
}

// ---------- Mallow ----------
class Player {
  constructor(scene) {
    this.m = this.m0 = makeMallow(); scene.add(this.m.root, this.m.shadow); this.breath = 16; this.wetCd = 0; this.glideT = 0; this.p = { x: 0, y: 0, z: 16 }; this.v = { x: 0, y: 0, z: 0 }; this.yaw = PI; this.r = 0.42; this.h = 1.25;
    this.hp = 100; this.ground = true; this.coyote = 0; this.buf = 9; this.rollT = 0; this.rollCd = 0; this.inv = 0; this.atkT = 0; this.combo = 0; this.since = 9; this.chg = 0; this.perfect = 0; this.vine = null; this.vineCd = 0; this.held = null; this.speed = 0; this.side = 0; this.t = 0; this.sq = 0; this.safe = { x: 0, y: 0, z: 16 }; this.stepT = 0; this.stun = 0; this.fell = 0;
    this.arc = new T.Mesh(new T.RingGeometry(0.75, 2.1, 20, 1, 0, PI * 1.1), new T.MeshBasicMaterial({ color: 0xffdc6b, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); this.arc.rotation.x = -PI / 2; this.arcG = new T.Group(); this.arcG.add(this.arc); scene.add(this.arcG); this.aura = halo(0xffd25a, 2, 0); scene.add(this.aura);
  }
  get max() { return 100 + G.save.hp * 30; }
  setForm(dawn) { // Mallow, or Dawn once the story is over
    if (this.form === !!dawn) return; const was = this.m; this.form = !!dawn; G.scene.remove(was.root, was.shadow); this.bodies ||= {}; if (!dawn && !this.bodies[0]) this.bodies[0] = this.m0 || makeMallow(); this.m = this.bodies[+!!dawn] ||= makeMallow(dawn ? DAWN : {}); G.scene.add(this.m.root, this.m.shadow); this.m.setLook(G.save.look); this.setBrew(this.brew);
  }
  setBrew(k, tint) { // what the last potion did: tiny, bouncy, floaty, a funny colour, or nothing
    this.brew = k || null; const s = k === 'tiny' ? 0.36 : 1; this.r = 0.42 * (s < 1 ? 0.5 : 1); this.h = 1.25 * (s < 1 ? 0.46 : 1); this.m.root.scale.setScalar(1.7 * s); this.small = s; const mat = tint ? withSway(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: tint })) : MAT.solid; this.m.root.traverse((q) => { if (q.isMesh && (q.material === MAT.solid || q.material === this.tinted)) q.material = mat; }); this.tinted = mat; this.floatY = this.p.y;
  }
  place(x, y, z, yaw) { Object.assign(this.p, { x, y, z }); this.v = { x: 0, y: 0, z: 0 }; this.vine = null; this.ride = null; this.wet = null; this.sled = null; this.carpet = null; this.dug = null; this.belly = 0; this.rollT = 0; this.ground = true; this.on = null; this.chg = 0; this.safe = { x, y, z }; this.h = 1.25 * (this.small < 1 ? 0.46 : 1); if (yaw !== undefined) this.yaw = yaw; }
  update(dt, I) {
    const p = this.p, v = this.v, free = !G.busy() && this.stun <= 0, pr = free ? I.pressed : {}, hd = free ? I.held : {}; this.t += dt; this.inv -= dt; this.rollCd -= dt; this.atkT -= dt; this.since += dt; this.vineCd -= dt; this.stun -= dt; this.perfect -= dt;
    let mv = free ? I.move() : { x: 0, y: 0 }, cy = G.cam.yaw, wx = Math.cos(cy) * mv.x - Math.sin(cy) * mv.y, wz = -Math.sin(cy) * mv.x - Math.cos(cy) * mv.y; if (free && (this.auto || I.world)) { const q = this.auto || I.world; wx = q.x; wz = q.z; } this.side = mv.x;
    let mag = Math.min(1, hyp(wx, wz)); if (Powers.update(this, dt, pr, hd, wx, wz, mag)) { wx = wz = mag = 0; mv = { x: 0, y: 0 }; } this.buf = pr.jump ? 0 : this.buf + dt; this.coyote = this.ground ? 0 : this.coyote + dt;
    this.pulse(dt, pr); if (this.sled) return this.sledding(dt, wx); if (this.carpet) return this.flying(dt, mv, I); if (this.dug) return this.burrowing(dt, pr, hd, wx, wz, mag); if (this.ride) return this.riding(dt); if (this.vine) return this.climb(dt, I, mv, pr, wx, wz);
    // water deep enough to swim in
    this.wetCd -= dt; const wt = this.wetCd <= 0 && W.waters.length ? W.waterAt(p.x, p.z) : null, was = this.wet; this.wet = wt && p.y < wt.y - 0.6 && W.floor(p.x, p.z, p.y).y < wt.y - 1 ? wt : null; if (this.wet && !was) { Snd.play('splash'); Fx.burst(p.x, wt.y, p.z, { n: 16, c: ['#d8fbff', '#8fe4f0'], up: 4, speed: 3 }); } if (!this.wet) this.breath = 16;
    // roll
    if (pr.roll && this.rollCd <= 0 && !this.held && !this.wet) { this.rollT = 0.42; this.rollCd = 0.62; this.rollUsed = false; this.chg = 0; if (mag > 0.1) this.yaw = Math.atan2(wx, wz); Snd.play('roll'); Fx.burst(p.x, p.y + 0.2, p.z, { n: 6, c: '#fff1d6', up: 1, speed: 2 }); G.count.roll++; }
    const r0 = this.rollT; this.rollT -= dt; const rolling = this.rollT > 0; if (G.save.belly) this.bellySlide(dt, r0, hd, pr);
    if (pr.dig && G.save.burrow && this.ground && !this.canDig()) G.ui.pop(G.boss.active ? 'You can’t dig in a boss fight' : this.held ? 'Your paws are full' : W.soil ? 'The floor is much too hard. You need soft earth' : 'You can only dig in the ground'); this.digWant = pr.dig || (hd.dig && this.digWant); if (this.digWant && this.ground && this.rollCd <= 0.3 && this.canDig()) return this.dig();
    // attack: a tap swipes, holding charges
    if (this.held) { if (pr.use || pr.attack) this.toss(); }
    else if (Powers.shape) { Powers.act(this, pr, hd); this.chg = 0; if (pr.snack) G.eat(); }
    else if (!rolling) {
      if (pr.attack) this.atkBuf = 0.25; this.atkBuf = (this.atkBuf || 0) - dt;
      if (this.atkBuf > 0 && this.atkT <= 0) { this.atkBuf = 0; this.combo = this.since < 0.55 ? (this.combo + 1) % 3 : 0; this.swipe(this.combo === 2 ? 2 : this.combo); this.chg = 0; }
      if (hd.attack) { const was = this.chg; this.chg += dt; if (was < 0.7 && this.chg >= 0.7) { Snd.play('ready'); Fx.burst(p.x, p.y + 0.8, p.z, { n: 12, c: ['#ffd75e', '#fff3c2'], up: 2, g: 0 }); } }
      else { if (this.chg >= 0.7) this.swipe(3); this.chg = 0; }
      if (pr.snack) G.eat();
    }
    if (this.hitAt !== undefined && (this.hitAt -= dt) <= 0) { this.hitAt = undefined; this.strike(); }
    if (this.wet) return this.swim(dt, pr, hd, wx, wz, mag);
    // run
    const slow = this.held ? (this.held.light ? 1 : 0.78) : this.chg > 0.25 ? 0.5 : this.atkT > 0 ? 0.62 : 1, wade = p.y < -0.45 && hyp(p.x - POND.x, p.z - POND.z) < POND.r ? 0.7 : 1, sp = RUN * slow * wade * Powers.speed * (this.brew === 'tiny' ? 0.8 : this.brew === 'floaty' && !this.ground ? 0.85 : 1);
    if (this.belly > 0) { if (mag > 0.1) this.yaw = turn(this.yaw, Math.atan2(wx, wz), dt * 3.2); const s = 15.5; v.x = Math.sin(this.yaw) * s; v.z = Math.cos(this.yaw) * s; }
    else if (this.rush) { v.x = this.rush.x * this.rush.v; v.z = this.rush.z * this.rush.v; }
    else if (rolling) { v.x = Math.sin(this.yaw) * 11.5; v.z = Math.cos(this.yaw) * 11.5; }
    else if (this.stun <= 0) { const k = this.ground ? this.on && this.on.ice && !G.boss.active ? 6 : 13 : 7; v.x = damp(v.x, wx * sp, k, dt); v.z = damp(v.z, wz * sp, k, dt); if (mag > 0.1 && this.atkT <= 0.05) this.yaw = turn(this.yaw, Math.atan2(wx, wz), dt * 13); }
    // jump
    if (this.buf < 0.14 && this.coyote < 0.13 && v.y <= 0.1) { v.y = this.brew === 'bouncy' ? 20 : this.brew === 'tiny' ? 7.4 : JUMP; this.ground = false; this.coyote = 9; this.buf = 9; this.jumping = this.brew !== 'bouncy'; if (this.brew === 'bouncy') { this.sq = 0.4; Snd.play('bounce'); } this.sq = -0.25; this.rollT = 0; Snd.play('jump'); Fx.burst(p.x, p.y + 0.1, p.z, { n: 6, c: '#fff6e0', up: 0.8, speed: 2 }); G.count.jump++; }
    else if (pr.jump && !this.ground && this.coyote >= 0.13) Powers.moon(this);
    if (this.jumping && v.y > 4 && free && !I.held.jump && !I.world && !this.jumpAuto) { v.y = 4; this.jumping = false; }
    this.gliding = G.save.tailSpin && free && hd.jump && v.y < 0 && !this.ground && (!this.held || this.held.light);
    const lift = this.brew === 'floaty' && !this.ground && v.y < 3 && free && hd.jump && p.y < this.floatY + 3.4; v.y -= GRAV * (lift ? 0 : this.gliding ? 0.25 : 1) * dt; if (this.gliding) v.y = Math.max(v.y, -2.2); v.y = Math.max(v.y, -26); if (this.rush && this.rush.flat) v.y = 0; Powers.air(this, dt, hd); if (this.ground) this.floatY = p.y; if (this.brew === 'floaty' && !this.ground && v.y < 3) { const up = lift; v.y = up ? damp(v.y, 2.8, 6, dt) : Math.max(v.y, -1.3); this.gliding = false; if (up && Math.random() < 0.3) Fx.burst(p.x, p.y, p.z, { n: 1, c: ['#c9a0ff', '#ffffff'], up: -1, speed: 0.6, g: 0, size: 0.16 }); }
    // warm air lifts a spinning tail
    if (G.save.tailSpin && hd.jump && !this.ground) for (const a of W.airs) if (hyp(p.x - a.x, p.z - a.z) < a.r && p.y > a.y0 - 1 && p.y < a.y1) { v.y = damp(v.y, Math.min(8.5, (a.y1 - p.y) * 3), 5, dt); this.gliding = true; this.jumping = false; }
    this.glideT = this.gliding ? this.glideT + dt : 0; if (this.glideT > 0.5 && !this.glided) { this.glided = true; G.count.glide++; } if (this.ground) this.glided = false; if (this.gliding && (this.whirr = (this.whirr || 0) - dt) < 0) { this.whirr = 0.24; Snd.play('whirr'); }
    // mushrooms: a light nudge towards the next cap when you are steering that way anyway
    if (!this.ground && this.bounced && mag > 0.2) for (const b of W.bouncers) { const dx = b.x - p.x, dz = b.z - p.z, d = hyp(dx, dz); if (b !== this.bounced && !b.off && d < 5 && b.y1 < p.y + 0.6 && (dx * wx + dz * wz) / (d || 1) > 0.5) { v.x += dx / d * dt * 7; v.z += dz / d * dt * 7; } }
    if (this.ground && this.on && !Powers.still && (this.on.move || this.on.rides)) { p.x += this.on.vx || 0; p.z += this.on.vz || 0; if (this.on.spin) { const a = this.on.spin * dt, X = p.x - this.on.x, Z = p.z - this.on.z, c = Math.cos(a), s = Math.sin(a); p.x = this.on.x + X * c + Z * s; p.z = this.on.z - X * s + Z * c; this.yaw += a; } }
    p.x += v.x * dt; p.z += v.z * dt; W.push(p, this.r, this.h); if (G.boss && G.boss.active) G.boss.hold(p);
    if (v.y > 0) { const c = W.roof(p.x, p.z, p.y + this.h, p.y + this.h + v.y * dt + 0.05); if (c < 1e8) { p.y = c - this.h - 0.06; v.y = 0; } }
    const py = p.y; p.y += v.y * dt; const f = W.floor(p.x, p.z, Math.max(py, p.y), 0.2);
    if (v.y <= 0 && p.y <= f.y + (this.ground ? 0.32 : 0.02) && f.y > VOID) {
      if (f.on && f.on.bounce) { p.y = f.y; const big = this.buf < 0.22 || hd.jump; v.y = big ? 18 : 15.6; this.buf = 9; this.ground = false; this.jumping = false; this.bounced = f.on; this.sq = 0.4; Snd.play('bounce'); if (f.on.popped) f.on.popped(); Fx.burst(p.x, p.y + 0.1, p.z, { n: 14, c: ['#ffd1e8', '#fff3c2', '#c9b2ff'], up: 3, speed: 3 }); G.count.bounce++; }
      else { this.jumpAuto = 0; if (!this.ground) { const s = -v.y; if (s > 5) { Snd.play('land'); this.sq = Math.min(0.4, s * 0.025); Fx.burst(p.x, f.y + 0.1, p.z, { n: 6, c: '#fff1d6', up: 1, speed: 2 }); } this.bounced = null; } p.y = f.y; v.y = 0; this.ground = true; this.on = f.on; if (!f.on || !(f.on.crumble || f.on.move || f.on.rides)) { if (edgeDist(p.x, p.z) > 0.8 || f.on) this.safe = { x: p.x, y: p.y, z: p.z }; } }
    } else { this.ground = false; this.on = null; }
    // vines
    if (this.vineCd <= 0 && !this.held && !rolling) { const w = W.vineAt(p.x, p.y + 0.3, p.z); if (w && (wx * w.nx + wz * w.nz) < -0.35 && p.y < w.y1 - 0.5) { this.vine = w; v.x = v.y = v.z = 0; this.ground = false; this.chg = 0; Snd.play('grab'); return; } }
    if (p.y < (W.fallAt ? W.fallAt(this.safe) : p.x > 150 && p.x < PLAY_SPLIT ? -9 : -16)) { this.fell++; G.oops(this.safe); }
    this.speed = hyp(v.x, v.z); if (this.ground && this.speed > 2 && !rolling && (this.stepT -= dt * this.speed) < 0) { this.stepT = 2.1; Snd.play('step'); }
  }
  bellySlide(dt, r0, hd, pr) { // keep holding roll after a roll; ice and hills keep it going
    const p = this.p; if (r0 > 0 && this.rollT <= 0 && hd.roll && this.ground && !this.wet && !this.held) { this.belly = 1.1; this.bumped = new Set(); Snd.play('roll'); G.count.belly = (G.count.belly || 0) + 1; } if (!(this.belly > 0) && W.pipes && this.on && this.on.ice && this.h > 1 && W.roof(p.x, p.z, p.y + 0.6, p.y + 1.3) < 1e8) this.belly = 0.3; if (!(this.belly > 0)) return;
    const down = landHeight(p.x, p.z) - landHeight(p.x + Math.sin(this.yaw), p.z + Math.cos(this.yaw)) > 0.06; if (this.ground) this.belly -= dt * ((this.on && this.on.ice) || down ? 0.15 : 1); const low = !!W.pipes && W.roof(p.x, p.z, p.y + 0.6, p.y + 1.3) < 1e8; if (low) this.belly = Math.max(this.belly, 0.3); else if (!hd.roll || pr.jump || pr.attack || this.wet || this.vine) this.belly = 0; if (W.pipes) this.h = (this.belly > 0 ? 0.6 : 1.25) * (this.small < 1 ? 0.46 : 1); this.rollCd = 0.3; if (Math.random() < 0.6) Fx.burst(p.x, p.y + 0.1, p.z, { n: 2, c: ['#ffffff', '#bdeaff'], up: 1.5, speed: 2 });
    for (const e of G.enemies) if (e.alive && !this.bumped.has(e) && hyp(e.p.x - p.x, e.p.z - p.z) < e.r + 0.95 && Math.abs(e.p.y - p.y) < 1.8) { this.bumped.add(e); this.inv = Math.max(this.inv, 0.35); e.hit(45 * (1 + G.save.atk * 0.3), 3, this); G.cam.shake = 0.45; }
  }
  // Glow Pulse: a big burst of light. It pushes everything back, and shows what is hidden.
  pulse(dt, pr) {
    this.glowCd = Math.max(0, (this.glowCd || 0) - dt); if (pr.glow && G.save.pulse && this.glowCd <= 0 && !this.dug) {
      this.glowCd = 5; this.glowR = 0.1; const p = this.p; G.count.pulse = (G.count.pulse || 0) + 1; G.glowT = 9; Snd.play('pulse'); G.cam.shake = 0.3; Fx.burst(p.x, p.y + 0.8, p.z, { n: 40, c: ['#ffd75e', '#fff3c2', '#ffffff'], speed: 11, up: 3, g: 1, life: 1 });
      for (const e of G.enemies) { const dx = e.p.x - p.x, dz = e.p.z - p.z, d = hyp(dx, dz) || 1; if (!e.alive || d > 8 || Math.abs(e.p.y - p.y) > 5) continue; if (e.hide) e.hide(); e.hit(14 * (1 + G.save.atk * 0.3), 2, this); if (e.alive) { e.kx = dx / d * 17; e.kz = dz / d * 17; if (e.vis !== undefined) e.vis = 1; if (e.st === 'wind' || e.st === 'lunge') { e.st = 'rest'; e.t = 0; } } }
      for (const s of [...G.shots]) if (hyp(s.m.position.x - p.x, s.m.position.z - p.z) < 8) { Fx.burst(s.m.position.x, s.m.position.y, s.m.position.z, { n: 8, c: '#ffd75e' }); s.remove(); } for (const c of Coin.fixed) if (!G.save.gotSet.has(c.i) && hyp(c.x - p.x, c.z - p.z) < 60) Fx.burst(c.x, c.y + 0.4, c.z, { n: 3, c: ['#ffd75e', '#ffffff'], up: 9, speed: 0.4, g: 3, life: 1.6, size: 0.3 });
    }
    if (!this.glowM) { this.glowM = new T.Mesh(new T.SphereGeometry(1, 18, 10), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); G.scene.add(this.glowM); } const on = this.glowR > 0; this.glowM.visible = on; if (on) { this.glowR += dt * 20; this.glowM.position.set(this.p.x, this.p.y + 0.8, this.p.z); this.glowM.scale.setScalar(this.glowR); this.glowM.material.opacity = 0.4 * (1 - this.glowR / 9); if (this.glowR > 9) this.glowR = 0; }
  }
  // Burrow: hold the Dig button. Nothing can touch you down there, and you come out with a big hop.
  canDig() { return !!this.dug || !!(G.save.burrow && (!W.soil || W.soil(this.p.x, this.p.z)) && !this.on && !this.held && !this.wet && !this.ride && !this.vine && !this.carpet && !this.sled && !G.boss.active); }
  dig() { this.dug = { t: 0 }; this.digWant = false; this.chg = 0; this.rollT = 0; this.v = { x: 0, y: 0, z: 0 }; this.belly = 0; Snd.play('sand'); Fx.burst(this.p.x, this.p.y + 0.2, this.p.z, { n: 24, c: ['#e8c584', '#d9a860'], up: 5, speed: 3 }); G.count.dig = (G.count.dig || 0) + 1; }
  burrowing(dt, pr, hd, wx, wz, mag) {
    const p = this.p, v = this.v, q = this.dug; q.t += dt; this.inv = Math.max(this.inv, 0.15); this.ground = true; this.on = null; if (mag > 0.1) this.yaw = turn(this.yaw, Math.atan2(wx, wz), dt * 9); v.x = damp(v.x, wx * 8.5, 7, dt); v.z = damp(v.z, wz * 8.5, 7, dt); const nx = p.x + v.x * dt, nz = p.z + v.z * dt; if ((W.soil && !q.any ? W.soil(nx, nz) : edgeDist(nx, nz) > 1.4) && !W.waterAt(nx, nz)) { p.x = nx; p.z = nz; } W.push(p, this.r, this.h); p.y = landHeight(p.x, p.z); this.speed = hyp(v.x, v.z); if (Math.random() < 0.5) Fx.burst(p.x, p.y + 0.3, p.z, { n: 1, c: '#e8c584', up: 2.5, speed: 1.5 });
    if ((q.t < (q.hold || 0.25) || hd.dig) && !pr.jump && !(q.hold && pr.attack && q.t > 0.4) && q.t < 7) return; if (W.solids.some((s) => s.dig && W.inside(s, p.x, p.z, 0.3)) && q.t < 9) return; // never come up inside a wall
    this.dug = null; this.rollCd = 0.4; v.y = 12.5; this.ground = false; this.jumping = false; this.coyote = 9; this.inv = 0.3; Snd.play('sand'); Snd.play('jump'); Fx.burst(p.x, p.y + 0.3, p.z, { n: 30, c: ['#e8c584', '#d9a860', '#fff1d6'], up: 7, speed: 4 }); for (const e of G.enemies) if (e.alive && hyp(e.p.x - p.x, e.p.z - p.z) < e.r + 1.8 && Math.abs(e.p.y - p.y) < 2) e.hit(34 * (1 + G.save.atk * 0.3), 3, this);
  }
  flying(dt, mv, I) { // the magic carpet follows a path in the sky; you lean left, right, up and down
    const c = this.carpet, p = this.p; if (I.world) mv = { x: I.world.x, y: I.world.z }; c.boost = Math.max(0, c.boost - dt); c.slow = Math.max(0, (c.slow || 0) - dt); c.v = damp(c.v, c.slow ? 3 : 10.5 + (c.boost ? 5 : 0), c.slow ? 7 : 2, dt); c.u = Math.min(1, c.u + c.v * dt / c.len); c.x = clamp(damp(c.x, c.x + mv.x * 2.4, 4, dt), -4.6, 4.6); c.y = clamp(damp(c.y, c.y + mv.y * 1.8, 4, dt), -2.6, 2.8); const e = smooth(c.u * 12) * smooth((1 - c.u) * 14), q = c.path.getPointAt(c.u), n = c.path.getTangentAt(c.u), h = Math.atan2(n.x, n.z); c.lean = damp(c.lean, mv.x, 5, dt);
    p.x = q.x - Math.cos(h) * c.x * e; p.z = q.z + Math.sin(h) * c.x * e; p.y = q.y + c.y * e; this.yaw = h; this.v = { x: n.x * c.v, y: 0, z: n.z * c.v }; this.speed = 0; this.ground = true; this.inv = 0.2; c.at(c.u); if (c.u >= 1) { const done = c.done; this.carpet = null; this.v = { x: 0, y: 0, z: 0 }; this.inv = 0; done(); }
  }
  sledding(dt, wx) { // down the race hill: a growing snowball, or on your belly once you know how
    const s = this.sled, p = this.p; s.stop = Math.max(0, s.stop - dt); s.boost = Math.max(0, s.boost - dt); if (!s.go) { this.speed = 0; p.y = landHeight(p.x, p.z); return; } const full = s.belly ? 19 : 10.5 + (s.size - 0.55) * 3.6; s.v = damp(s.v, s.stop ? 2 : full + (s.boost ? 5.5 : 0), s.stop ? 9 : 1.7, dt); s.size = Math.min(1.75, s.size + dt * 0.17); s.sx = damp(s.sx, wx * 9.5, 6, dt); p.z -= s.v * dt; p.x += s.sx * dt; const c = s.mid ? s.mid(p.z) : FX + course(p.z), e = s.e || 9.4; if (Math.abs(p.x - c) > e) { p.x = c + Math.sign(p.x - c) * e; s.sx = 0; }
    p.y = landHeight(p.x, p.z); this.yaw = turn(this.yaw, Math.atan2(s.sx, -s.v), dt * 8); s.spin += s.v * dt / (s.belly ? 9 : s.size); this.v = { x: s.sx, y: 0, z: -s.v }; this.speed = 0; this.ground = true; if (Math.random() < 0.5) Fx.burst(p.x, p.y + 0.2, p.z, { n: 1, c: '#ffffff', up: 2, speed: 2 }); const R = s.belly ? 0.5 : s.size;
    for (const q of W.slick) if (s.boost < 1 && ((q.x - p.x) / (2 + R * 0.5)) ** 2 + ((q.z - p.z) / 3.6) ** 2 < 1) { s.boost = 1.5; Snd.play('portal'); G.ui.pop('Whoosh!'); } for (const e2 of G.enemies) if (e2.alive && hyp(e2.p.x - p.x, e2.p.z - p.z) < R + e2.r) e2.hit(200, 3, this);
    if (!s.stop && s.safe <= 0) for (const q of W.rocks) if (hyp(q.x - p.x, q.z - p.z) < q.r + R * 0.75) { s.stop = 0.45; s.safe = 1.3; s.size = 0.55; s.boost = 0; s.hits++; p.x += Math.sign(p.x - q.x || 1) * 0.4; Snd.play('shatter'); Snd.play('hurt'); G.cam.shake = 0.7; Fx.burst(p.x, p.y + 1, p.z, { n: 40, c: ['#ffffff', '#dfeafa'], speed: 7, up: 6 }); G.ui.pop(s.mid ? 'Bonk! Keep going!' : 'Poof! New snowball!'); break; } s.safe -= dt;
  }
  swim(dt, pr, hd, wx, wz, mag) {
    const p = this.p, v = this.v, w = this.wet, s = G.save, under = p.y < w.y - 1.15; this.ground = false; this.on = null; this.bounced = null; this.rollT = 0; this.jumping = false; this.gliding = false; this.glideT = 0; this.coyote = 9;
    if (pr.roll && !s.dive) G.ui.pop('Mallow doesn’t know how to dive yet');
    if (pr.jump && !under) { v.y = 9.6; this.wetCd = 0.35; this.wet = null; p.y += 0.1; Snd.play('splash'); Snd.play('jump'); Fx.burst(p.x, w.y, p.z, { n: 10, c: '#d8fbff', up: 3 }); return; }
    const fin = Powers.shape && Powers.shape.kind === 'snapper', sp = fin ? 13 : under && s.deepDive ? 7 : 5.4; if (this.stun <= 0) { v.x = damp(v.x, wx * sp, 5, dt); v.z = damp(v.z, wz * sp, 5, dt); if (mag > 0.1) this.yaw = turn(this.yaw, Math.atan2(wx, wz), dt * 8); }
    const to = s.dive && hd.roll ? -5 : under && hd.jump ? 5.2 : !s.dive || p.y > w.y - 1.8 ? clamp((w.y - 0.78 - p.y) * 5, -4, 4.5) : 0; v.y = damp(v.y, to, 6, dt); p.x += v.x * dt; p.z += v.z * dt; W.push(p, this.r, this.h);
    if (v.y > 0) { const c = W.roof(p.x, p.z, p.y + this.h, p.y + this.h + v.y * dt + 0.05); if (c < 1e8) { p.y = c - this.h - 0.06; v.y = 0; } } const f = W.floor(p.x, p.z, p.y + 0.3, 0.1).y; p.y = Math.max(p.y + v.y * dt, f + 0.05); this.speed = hyp(v.x, v.y, v.z);
    if (this.speed > 2 && (this.stepT -= dt) < 0) { this.stepT = 0.4; Snd.play('stroke'); if (under) Fx.burst(p.x, p.y + 0.9, p.z, { n: 2, c: '#d8fbff', up: 1.5, g: -3, speed: 0.6, size: 0.1 }); }
    const air = W.bubbles.find((b) => hyp(b.x - p.x, b.z - p.z) < 2.1 && p.y < b.y + 3.2); if (!under || s.deepDive || fin) { this.breath = Math.min(16, this.breath + dt * 14); if (!under) this.air = { x: p.x, y: w.y - 0.78, z: p.z }; } else if (air) { if (this.breath < 14) Snd.play('ready'); this.breath = 16; this.air = { x: air.x, y: air.y + 0.4, z: air.z }; } else { this.breath -= dt; if (this.breath < 0) { this.breath = 16; G.ui.pop('Out of breath! Back to the last bubbles'); G.oops(this.air || this.safe); } }
  }
  slide(pts, done) { this.ride = { c: new T.CatmullRomCurve3(pts), t: 0, done }; this.held && this.drop(); Snd.play('roll'); }
  riding(dt) { const r = this.ride, p = this.p; r.t += dt * (r.v || (0.22 + r.t * 0.5)); const q = r.c.getPoint(Math.min(1, r.t)), n = r.c.getTangent(Math.min(1, r.t)); p.x = q.x; p.y = q.y + (r.dy ?? 0.35); p.z = q.z; this.yaw = Math.atan2(n.x, n.z); if (r.v) this.inv = 0.2; this.speed = 0; this.ground = false; if (Math.random() < 0.5) Fx.burst(p.x, p.y, p.z, { n: 1, c: ['#ffd75e', '#ffffff'], up: 2 }); if (r.t >= 1) { this.ride = null; this.v = { x: n.x * 3, y: 3, z: n.z * 3 }; this.inv = 0.5; r.done && r.done(); } }
  climb(dt, I, mv, pr, wx, wz) {
    const w = this.vine, p = this.p, tx = -w.nz, tz = w.nx, lim = w.w / 2 - 0.45; let up = mv.y, al = (p.x - w.x) * tx + (p.z - w.z) * tz, side = mv.x * (Math.cos(G.cam.yaw) * tx - Math.sin(G.cam.yaw) * tz);
    if (I.world && !G.busy()) { up = -(wx * w.nx + wz * w.nz); side = wx * tx + wz * tz; }
    side = Math.abs(side) > 0.2 ? Math.sign(side) * Math.min(1, Math.abs(side)) : 0; const o = al, oy = p.y; al = clamp(al + side * 3.4 * dt, -lim, lim); p.y += up * 4 * dt; this.speed = hyp(al - o, p.y - oy) / dt;
    p.x = w.x + tx * al + w.nx * 0.5; p.z = w.z + tz * al + w.nz * 0.5; this.yaw = Math.atan2(-w.nx, -w.nz); if (this.speed > 1 && (this.stepT -= dt) < 0) { this.stepT = 0.25; Snd.play('step'); Fx.burst(p.x, p.y + 0.6, p.z, { n: 2, c: '#8fe05a', up: 0.5, speed: 1 }); }
    if (p.y > w.y1 - 0.55) { p.x -= w.nx * 1.15; p.z -= w.nz * 1.15; p.y = w.y1 + 0.02; this.vine = null; this.vineCd = 0.3; this.sq = 0.2; Snd.play('land'); return; }
    if (p.y < w.y0) { p.y = w.y0 + 0.02; this.vine = null; this.vineCd = 0.3; return; }
    if (pr.jump) { this.vine = null; this.vineCd = 0.45; this.v = { x: w.nx * 5 + tx * side * 5, y: 7.5, z: w.nz * 5 + tz * side * 5 }; this.buf = 9; this.coyote = 9; Snd.play('jump'); }
  }
  swipe(k) {
    // turn towards a nearby target so taps connect
    const p = this.p; let best = null, bd = 3.8; for (const e of G.targets()) { const d = hyp(e.p.x - p.x, e.p.z - p.z) - e.r; if (d < bd) { bd = d; best = e; } } if (best) this.yaw = Math.atan2(best.p.x - p.x, best.p.z - p.z);
    this.kind = k; this.atkT = k === 3 ? 0.42 : 0.27; this.atkLen = this.atkT; this.since = 0; this.hitAt = 0.07; const fx = Math.sin(this.yaw) * 1.5, fz = Math.cos(this.yaw) * 1.5; if (W.floor(p.x + fx, p.z + fz, p.y).y < p.y - 1.5) { this.v.x = this.v.z = 0; } else if (this.stun <= 0 && this.ground) { this.v.x += Math.sin(this.yaw) * 3.5; this.v.z += Math.cos(this.yaw) * 3.5; } Snd.play(k === 3 ? 'charge' : 'swipe'); if (k === 3) G.cam.shake = 0.4;
  }
  strike() {
    const k = this.kind, p = this.p, rng = [1.9, 1.9, 2.3, 2.9][k], dmg = [10, 10, 16, 34][k] * (1 + G.save.atk * 0.3) * (this.perfect > 0 ? 2 : 1); let hit = false;
    for (const e of G.targets()) { const dx = e.p.x - p.x, dz = e.p.z - p.z, d = hyp(dx, dz) - e.r; if (d > rng || Math.abs(e.p.y - p.y) > (e.tall || 2.2)) continue; if (k < 2 && d > 0.6 && (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d + e.r) < -0.1) continue; if (e.hit(dmg, k, this)) hit = true; }
    if (hit) { this.perfect = 0; G.cam.shake = Math.max(G.cam.shake, k > 1 ? 0.45 : 0.25); G.freeze = k > 1 ? 0.06 : 0.035; } if (k === 2) G.count.combo++; if (k === 3) G.count.charged++;
  }
  hurt(n, sx, sz) {
    if (this.dead || G.busy() || Powers.block(sx, sz)) return false; if (this.rollT > 0) { if (!this.rollUsed && this.rollT > 0.16) { this.rollUsed = true; this.perfect = 3; Snd.play('perfect'); G.ui.pop('Perfect dodge! Next hit is stronger'); Fx.burst(this.p.x, this.p.y + 0.8, this.p.z, { n: 18, c: ['#8fe9ff', '#ffffff'], up: 3, g: 1 }); G.count.dodge++; } return false; } if (this.inv > 0) return false;
    this.hp -= n * (G.easy ? 0.5 : 1) * (G.R.fierce || 1); this.inv = 1.15; this.stun = 0.22; this.chg = 0; if (this.vine) { this.vine = null; this.vineCd = 0.5; } const dx = this.p.x - sx, dz = this.p.z - sz, d = hyp(dx, dz) || 1; this.v = { x: dx / d * 7.5, y: 4.5, z: dz / d * 7.5 }; this.ground = false; Snd.play('hurt'); G.cam.shake = 0.6; G.ui.hurt(); Fx.burst(this.p.x, this.p.y + 0.8, this.p.z, { n: 10, c: ['#ff8a7a', '#ffd2b4'] }); if (this.held) this.drop(); if (G.boss.active && G.boss.ow) G.boss.ow(n); if (this.hp <= 0) { this.hp = 0; G.faint(); } return true;
  }
  take(o) { this.held = o; o.state = 'held'; this.chg = 0; this.atkBuf = 0; Snd.play('grab'); }
  drop() { const o = this.held; this.held = null; if (!o) return; o.state = 'loose'; const a = Math.random() * TAU; o.p.y = this.p.y + 1.6; o.v = { x: Math.cos(a) * 4, y: 5, z: Math.sin(a) * 4 }; o.dropped && o.dropped(); }
  toss() {
    const o = this.held, p = this.p; this.held = null; if (o.fizz) return o.dropped(); const f = { x: p.x, y: p.y + 2.1, z: p.z }; let best = null, bs = 1e9;
    for (const a of o.kind === 'egg' ? [] : G.aims()) { const dx = a.x - p.x, dz = a.z - p.z, d = hyp(dx, dz), off = Math.min(Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)), Math.abs(wrap(Math.atan2(dx, dz) - G.cam.yaw - PI)) + 0.15); if (d > (a.far || 17) || off > 0.75) continue; const s = d + off * 14; if (s < bs) { bs = s; best = a; } }
    if (best) { const dx = best.x - f.x, dy = best.y - f.y, dz = best.z - f.z, t = Math.max(0.22, hyp(dx, dy, dz) / 21); o.v = { x: dx / t, y: dy / t + 0.5 * o.g * t, z: dz / t }; this.yaw = Math.atan2(dx, dz); } else { const s = o.kind === 'egg' ? 4 : 13; o.v = { x: Math.sin(this.yaw) * s, y: 5, z: Math.cos(this.yaw) * s }; }
    Object.assign(o.p, f); o.state = 'thrown'; o.t = 0; this.atkT = 0.2; this.atkLen = 0.2; this.kind = -1; Snd.play('toss');
  }
  pose(dt) {
    const m = this.m, p = this.p, t = this.t, run = this.ground ? clamp(this.speed / RUN, 0, 1.2) : 0; this.ph = (this.ph || 0) + this.speed * dt * 2.3; this.sq = damp(this.sq, 0, 9, dt); m.root.position.set(p.x, p.y, p.z); m.root.rotation.order = 'YXZ'; m.root.rotation.set(0, this.yaw, 0); const b = m.body, sl = this.sled; if (!this.snowball) { this.snowball = new Builder(8).add('ball', '#ffffff', 0, 0, 0, 1, 1, 1, 0, 0, 0, 0.05).add('rock', '#d3e3f5', 0.6, 0.5, 0.3, 0.32).add('rock', '#d3e3f5', -0.5, -0.6, 0.35, 0.3).add('rock', '#d3e3f5', 0.1, 0.2, -0.85, 0.3).mesh(); this.snowball.rotation.order = 'YXZ'; G.scene.add(this.snowball); } this.snowball.visible = !!sl && !sl.belly; if (sl && !sl.belly) { const R = sl.size, o = Math.sin(sl.spin) * (R - 0.4); this.snowball.position.set(p.x, p.y + R, p.z); this.snowball.scale.setScalar(R); this.snowball.rotation.set(sl.spin, this.yaw, 0); m.root.rotation.x = sl.spin; m.root.position.set(p.x + Math.sin(this.yaw) * o, p.y + R + Math.cos(sl.spin) * (R - 0.4), p.z + Math.cos(this.yaw) * o); } let sy = 1 - this.sq + Math.sin(t * 2.6) * 0.012, rx = run * 0.14, ry = 0, y = Math.abs(Math.sin(this.ph)) * 0.045 * run; const sw = Math.sin(this.ph) * run;
    m.legs[0].rotation.x = sw * 0.9; m.legs[1].rotation.x = -sw * 0.9; m.arms.forEach((a, i) => { a.rotation.set((i ? sw : -sw) * 0.8, 0, (i ? 1 : -1) * 0.35); }); m.tail.rotation.set(Math.sin(t * 2) * 0.08 - run * 0.25, Math.sin(t * 3.1) * 0.22, 0); const ear = this.ground ? Math.sin(t * 1.7) * 0.05 - run * 0.25 : clamp(-this.v.y * 0.05, -0.5, 0.5); m.ears.forEach((e) => { e.rotation.x = ear; });
    if (!this.ground && !this.vine) { m.legs[0].rotation.x = 0.7; m.legs[1].rotation.x = -0.5; m.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 1.8; }); rx = clamp(-this.v.y * 0.015, -0.2, 0.2); sy += clamp(this.v.y * 0.008, -0.06, 0.1); }
    if (this.gliding) { m.tail.rotation.z = t * 24; m.tail.rotation.x = -0.9; } if (this.vine) { const c = Math.sin(p.y * 4 + p.x + p.z); m.arms.forEach((a, i) => { a.rotation.set(-2.6 + (i ? c : -c) * 0.5, 0, 0); }); m.legs[0].rotation.x = c * 0.6; m.legs[1].rotation.x = -c * 0.6; }
    if (this.wet) { const go = clamp(this.speed / 4, 0, 1), c = Math.sin(t * (6 + go * 8)); rx = 0.15 + go * (p.y < this.wet.y - 1.15 ? 1.05 : 0.6) - clamp(this.v.y * 0.07, -0.4, 0.4); y = 0.1 + Math.sin(t * 2.2) * 0.05; m.legs[0].rotation.x = c * 0.7; m.legs[1].rotation.x = -c * 0.7; m.arms.forEach((a, i) => { a.rotation.set(-1.2 + c * (i ? 0.6 : -0.6), 0, (i ? 1 : -1) * 0.8); }); m.tail.rotation.y = c * 0.7; }
    if (this.ride) { rx = -0.35; m.arms.forEach((a, i) => { a.rotation.set(0, 0, (i ? 1 : -1) * 2.5); }); }
    if (this.belly > 0 || (sl && sl.belly)) { rx = 1.35; y = 0.16; m.arms.forEach((a, i) => { a.rotation.set(0, 0, (i ? 1 : -1) * 2.2); }); m.legs.forEach((l) => { l.rotation.x = 0.5; }); }
    if (this.rollT > 0) { rx = (1 - this.rollT / 0.42) * TAU; sy = 0.86; y += 0.02; } if (this.held) m.arms.forEach((a) => { a.rotation.set(-2.9, 0, 0); }); if (this.chg > 0.2) { ry = Math.sin(t * 40) * 0.03; sy -= Math.min(0.12, this.chg * 0.12); m.tail.rotation.x = -0.7; m.tail.rotation.y = Math.sin(t * 22) * 0.4; }
    let arc = 0; if (this.atkT > 0 && this.kind >= 0) { const k = 1 - this.atkT / this.atkLen; ry += (this.kind === 1 ? -1 : 1) * (this.kind >= 2 ? TAU : PI * 1.5) * smooth(k * 1.2); arc = 1 - k; this.arcG.position.set(p.x, p.y + 0.55, p.z); this.arcG.rotation.y = this.yaw + (this.kind === 1 ? -1 : 1) * (k * 3.4 - 1.2) - 0.3; const s = [1, 1, 1.15, 1.45][this.kind]; this.arcG.scale.set(s, s, s); } this.arc.material.opacity = arc * 0.85;
    if (this.dead) { rx = 1.4; y = 0.1; } b.rotation.set(rx, ry, 0); b.position.y = y + (this.rollT > 0 ? 0.1 : 0); const sx = 1 + (1 - sy) * 0.6; b.scale.set(sx, sy, sx); const bl = t % 3.7 < 0.13 || this.dead ? 0.1 : 1; m.eyes.forEach((e) => { e.scale.y = bl; }); m.root.visible = !(!this.carpet && !this.auto && this.inv > 0 && !this.ride && !this.dead && Math.floor(t * 16) % 2);
    const lit = this.chg > 0.7 ? 0.9 : this.perfect > 0 ? 0.8 : this.atkT > 0 ? 0.7 : 0.25; m.tail.userData.halo.material.opacity = damp(m.tail.userData.halo.material.opacity, lit * (G.save.done.flash ? 1 : 0), 12, dt); const f = W.floor(p.x, p.z, p.y, 0.05).y; m.shadow.visible = f > VOID; m.shadow.position.set(p.x, f + 0.05, p.z); const h = clamp((p.y - f) / 12, 0, 1); m.shadow.scale.setScalar((1.25 + h * 0.5) * (this.small < 1 ? 0.42 : 1)); m.shadow.material.opacity = 0.42 - h * 0.12; this.aura.position.set(p.x, p.y + 0.7, p.z); this.aura.material.opacity = this.perfect > 0 ? 0.6 : 0;
    if (this.dug || this.mound) { if (!this.mound) { this.mound = new Builder(4).add('cap', '#d6bc90', 0, -0.1, 0, 1.05, 0.62, 1.05, 0, 0, 0, 0.08).add('ico', '#e6d2ac', 0.3, 0.2, -0.75, 0.35, 0.22, 0.35).add('ico', '#c3a67a', -0.3, 0.12, -1.05, 0.28, 0.16, 0.28).mesh(); G.scene.add(this.mound); } this.mound.visible = !!this.dug; if (this.dug) { this.mound.position.set(p.x, p.y, p.z); this.mound.rotation.y = this.yaw; this.mound.scale.y = 1 + Math.sin(t * 18) * 0.08; m.root.visible = m.shadow.visible = false; } }
    if (this.carpet) { m.root.position.y += 0.1; m.root.rotation.z = this.carpet.lean * 0.3; m.arms.forEach((a, i) => { a.rotation.set(-0.4, 0, (i ? 1 : -1) * (1.5 + Math.sin(t * 9) * 0.15)); }); m.shadow.visible = false; }
    Powers.pose(this, dt); if (this.held) { const o = this.held; o.p.x = p.x; o.p.y = p.y + 1.75; o.p.z = p.z; }
  }
}

// ---------- things to throw ----------
class Throwable {
  constructor(scene, kind, x, y, z) { this.kind = kind; this.light = kind === 'egg'; this.g = 13; this.home = { x, y, z }; this.p = { x, y, z }; this.v = { x: 0, y: 0, z: 0 }; this.state = 'loose'; this.t = 0; this.m = kind === 'gem' ? makeGem() : kind === 'egg' ? new Builder(x | 0).add('ball', '#fff1d0', 0, 0, 0, 0.42, 0.55, 0.42, 0, 0, 0, 0.04).add('ico', '#7fc7d9', 0.2, 0.2, 0.28, 0.13).add('ico', '#f08a5d', -0.22, -0.02, 0.3, 0.12).add('ico', '#7fc7d9', -0.1, 0.36, -0.18, 0.12).add('ico', '#f08a5d', 0.3, -0.15, -0.15, 0.12).mesh() : makeRock(); this.life = 1e9; scene.add(this.m); this.scene = scene; }
  dropped() { if (this.kind === 'gem') this.life = G.boss.phase === 2 ? 4 : 6; }
  remove() { this.scene.remove(this.m); this.gone = true; }
  reset() { if (this.kind !== 'gem') { Fx.burst(this.p.x, this.p.y, this.p.z, { n: 8, c: '#c9c4d4' }); Object.assign(this.p, this.home); this.v = { x: 0, y: 0, z: 0 }; this.state = 'loose'; this.away = 0; } }
  shatter(msg) { Snd.play('shatter'); Fx.burst(this.p.x, this.p.y, this.p.z, { n: 24, c: ['#7ff0ff', '#ffffff', '#b9f6ff'], speed: 5 }); if (msg) G.ui.pop(msg); this.remove(); }
  update(dt) {
    const p = this.p, v = this.v; this.t += dt; this.m.position.set(p.x, p.y, p.z); if (this.state === 'placed') return; this.m.rotation.y += dt * 2; if (this.state === 'held') return;
    v.y -= this.g * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; const f = W.floor(p.x, p.z, p.y + 0.2).y + 0.45;
    if (this.state === 'thrown') { if (this.kind !== 'egg') for (const a of G.aims()) if (hyp(a.x - p.x, a.y - p.y, a.z - p.z) < (a.size ?? 1.1)) { G.count.throwHit++; a.on(this); if (this.kind === 'rock') this.reset(); else if (!this.gone) this.shatter(); return; } if (this.kind === 'gem' && G.boss.body(p)) return this.shatter(G.boss.phase === 2 ? 'Its mouth was shut! Throw as its cheeks puff up' : 'Aim for its mouth!'); if (p.y < f) { if (this.kind === 'gem') return this.shatter('Missed! It will cough up another'); this.state = 'loose'; } }
    if (this.state === 'loose') {
      if (p.y < f) { p.y = f; v.y = Math.abs(v.y) > 1.5 ? -v.y * 0.45 : 0; const k = this.rolls ? 0.985 : 0.86; v.x *= k; v.z *= k; }
      if (this.kind === 'gem') { const A = G.boss.arena, dx = p.x - A.x, dz = p.z - A.z, d = hyp(dx, dz); if (d > 14.5) { p.x = A.x + dx / d * 14.5; p.z = A.z + dz / d * 14.5; v.x *= -0.7; v.z *= -0.7; } if (p.z < A.z - 5) { p.z = A.z - 5; v.z = Math.abs(v.z); } this.life -= dt; this.m.visible = this.life > 2.5 || Math.floor(this.life * (this.life < 1.2 ? 14 : 7)) % 2 === 0; if (this.life <= 0) this.shatter(); }
      else { this.away = hyp(p.x - this.home.x, p.z - this.home.z) > 3 ? (this.away || 0) + dt : 0; if (p.y < -20 || this.away > (this.kind === 'egg' ? 20 : 9)) this.reset(); }
    }
  }
}

// ---------- black water shots, used by spitters and the boss ----------
class Shot {
  constructor(scene, from, to, o) {
    this.scene = scene; this.o = o; this.t = 0; this.T = o.time; this.a = from; this.b = to; const s = o.big ? 0.75 : 0.36; this.m = new T.Mesh(SHARED.round, o.mat ? o.mat : o.lava ? MAT.lava : o.snow ? MAT.snow : o.sand ? MAT.sand : MAT.goo); this.m.scale.setScalar(s); this.ring = new T.Mesh((SHARED.mark ||= new T.RingGeometry(0.82, 1, 24)), new T.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide })); this.ring.rotation.x = -PI / 2; this.ring.position.set(to.x, to.y + 0.07, to.z); this.ring.scale.setScalar(o.r); this.fill = new T.Mesh((SHARED.fill ||= new T.CircleGeometry(1, 24)), new T.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.3, depthWrite: false })); this.fill.rotation.x = -PI / 2; this.fill.position.copy(this.ring.position); scene.add(this.m, this.ring, this.fill);
  }
  update(dt) {
    this.t += dt; const k = this.t / this.T, a = this.a, b = this.b; this.m.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + Math.sin(k * PI) * this.o.arc, lerp(a.z, b.z, k)); this.fill.scale.setScalar(this.o.r * clamp(k, 0.01, 1)); if (k < 1) return; const P = G.player; if (hyp(P.p.x - b.x, P.p.z - b.z) < this.o.r + 0.25 && P.p.y < b.y + 1.4 && P.p.y > b.y - 1.2) P.hurt(this.o.dmg, b.x, b.z);
    Snd.play('splash'); Fx.burst(b.x, b.y + 0.2, b.z, { n: this.o.big ? 22 : 10, c: this.o.c ? this.o.c : this.o.lava ? ['#ff8a2a', '#ffd34f', '#6d4147'] : this.o.snow ? ['#ffffff', '#bdeaff'] : this.o.sand ? ['#e8c584', '#d9a860'] : ['#3a1b4d', '#6a3a90', '#251032'], speed: 4, up: 4 }); if (this.o.pool) G.pools.push(new Pool(this.scene, b, this.o.pool)); this.remove();
  }
  remove() { this.scene.remove(this.m, this.ring, this.fill); this.gone = true; }
}
class Pool { // a dark puddle that stays on the ground for a while
  constructor(scene, p, o) { this.scene = scene; this.p = p; this.r = o.r; this.life = o.life; this.m = new T.Mesh(SHARED.round, o.lava ? MAT.lava : MAT.goo); this.m.position.set(p.x, p.y, p.z); this.m.scale.set(0.1, 0.1, 0.1); scene.add(this.m); this.rim = new T.Mesh(new T.RingGeometry(0.92, 1.03, 22), new T.MeshBasicMaterial({ color: o.lava ? 0xffd34f : 0xb06cff, transparent: true, opacity: 0.7, side: T.DoubleSide })); this.rim.rotation.x = -PI / 2; this.rim.position.set(p.x, p.y + 0.08, p.z); scene.add(this.rim); this.t = 0; }
  update(dt) { this.t += dt; const k = Math.min(1, this.t * 5, Math.max(0, this.life - this.t) * 2); this.m.scale.set(this.r * k, 0.14, this.r * k); this.rim.scale.setScalar(Math.max(0.01, this.r * k)); const P = G.player; if (k > 0.8 && P.p.y < this.p.y + 0.35 && hyp(P.p.x - this.p.x, P.p.z - this.p.z) < this.r) P.hurt(9, this.p.x, this.p.z); if (this.t > this.life) this.remove(); }
  remove() { this.scene.remove(this.m, this.rim); this.gone = true; }
}

// ---------- animals trapped by the Murk ----------
class Enemy {
  constructor(scene, kind, x, z, o = {}) {
    this.scene = scene; this.kind = kind; this.o = o; const y = o.y ?? landHeight(x, z); this.home = { x, y, z }; this.p = { x, y, z }; this.max = { puddle: 40, spitter: 40, shell: 52 }[kind]; this.hp = this.max; this.r = { puddle: 0.7, spitter: 0.7, shell: 0.85 }[kind]; this.m = makeMurk(kind); scene.add(this.m.root); this.st = 'idle'; this.t = Math.random() * 2; this.yaw = Math.random() * 6; this.v = { x: 0, z: 0 }; this.shell = kind === 'shell'; this.kx = 0; this.kz = 0; this.trail = 1; this.bar = 0; this.flash = 0; this.alive = true;
  }
  get aim() { return { x: this.p.x, y: this.p.y + 0.8, z: this.p.z, size: 1.35, far: 13, on: () => this.crack() }; }
  crack() { if (this.shell) { this.shell = false; this.m.parts.shell.visible = false; this.st = 'dizzy'; this.t = 0; this.bar = 6; Snd.play('shatter'); Fx.burst(this.p.x, this.p.y + 1, this.p.z, { n: 22, c: ['#8d4c79', '#c97aa0'], speed: 5 }); G.ui.pop('Shell cracked! Attack now'); G.count.crack++; } else this.hit(18, 2, G.player); }
  hit(d, k, pl) {
    if (!this.alive) return false; this.bar = 6; if (this.shell) { if (k === 3) { this.crack(); return true; } Snd.play('clang'); G.ui.pop('Its shell is too hard. Throw a rock at it!'); return false; }
    this.hp -= d; this.flash = 0.12; const dx = this.p.x - pl.p.x, dz = this.p.z - pl.p.z, l = hyp(dx, dz) || 1, f = k > 1 ? 9 : 5; this.kx = dx / l * f; this.kz = dz / l * f; Snd.play('hit'); Fx.burst(this.p.x, this.p.y + 0.7, this.p.z, { n: 9, c: ['#6a3a90', '#ffd75e', '#3a1b4d'], speed: 4 }); if (this.st === 'wind' && k > 1) { this.st = 'idle'; this.t = 0; } if (this.hp <= 0) this.free(); return true;
  }
  free(quiet) { this.alive = false; this.scene.remove(this.m.root); if (!quiet) { Snd.play('burst'); Snd.play('free'); Fx.burst(this.p.x, this.p.y + 0.7, this.p.z, { n: 34, c: ['#251032', '#6a3a90', '#ffd75e', '#ffffff'], speed: 6, up: 5 }); Coin.spill(this.p.x, this.p.y, this.p.z, this.o.coins ?? 5); } const a = makeCritter(FREED[this.kind]); this.scene.add(a.root); this.pal = a; this.t = 0; this.yaw = Math.atan2(G.player.p.x - this.p.x, G.player.p.z - this.p.z); G.count.freed++; this.o.onFree && this.o.onFree(); }
  respawn() { this.scene.remove(this.pal.root); this.pal = null; this.alive = true; this.hp = this.max; this.trail = 1; Object.assign(this.p, this.home); this.shell = this.kind === 'shell'; if (this.shell) this.m.parts.shell.visible = true; this.scene.add(this.m.root); this.st = 'idle'; this.bar = 0; }
  update(dt) {
    const P = G.player.p, p = this.p, dx = P.x - p.x, dz = P.z - p.z, d = hyp(dx, dz); this.t += dt; if (d > 70) { (this.pal || this.m).root.visible = false; if (!this.alive && !this.o.story && d > 90 && this.t > 100) this.respawn(); return; } (this.pal || this.m).root.visible = true;
    if (!this.alive) { const a = this.pal, hop = this.t < 2.5 ? Math.abs(Math.sin(this.t * 7)) * 0.7 : 0; if (this.t > 2.5) { this.yaw = turn(this.yaw, this.wy ?? this.yaw, dt * 3); if ((this.wt = (this.wt || 0) - dt) < 0) { this.wt = 2 + Math.random() * 3; this.wy = Math.atan2(this.home.x - p.x, this.home.z - p.z) + (Math.random() - 0.5) * 3; this.wk = Math.random() < 0.6; } if (this.wk && !this.o.y) { const nx = p.x + Math.sin(this.yaw) * dt, nz = p.z + Math.cos(this.yaw) * dt; if (edgeDist(nx, nz) > 2) { p.x = nx; p.z = nz; W.push(p, 0.5, 1); p.y = landHeight(p.x, p.z); } } } a.root.position.set(p.x, p.y + hop + (this.wk && !this.o.y ? Math.abs(Math.sin(this.t * 8)) * 0.08 : 0), p.z); a.root.rotation.y = this.yaw; return; }
    this.flash -= dt; this.bar -= dt; this.trail = damp(this.trail, this.hp / this.max, 2.2, dt); const see = d < 11 && Math.abs(P.y - p.y) < 3 && !G.busy() && !G.player.dead, face = () => { this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 6); }; let vx = 0, vz = 0, sq = 0, S = this.st; const go = (s) => { this.st = s; this.t = 0; };
    if (S === 'idle') { if (see && this.t > 0.7) { face(); if (this.kind === 'spitter') { if (this.t > 1.5) { go('wind'); Snd.play('grab'); } } else if (d < (this.kind === 'shell' ? 9 : 4.6)) go('wind'); else { vx = Math.sin(this.yaw) * 2.1; vz = Math.cos(this.yaw) * 2.1; } if (this.kind === 'spitter' && d < 3.2 && this.o.y === undefined) { vx = -dx / d * 1.8; vz = -dz / d * 1.8; } } else if (!see) { const hx = this.home.x - p.x, hz = this.home.z - p.z, h = hyp(hx, hz); if (h > 1.5) { this.yaw = turn(this.yaw, Math.atan2(hx, hz), dt * 4); vx = hx / h * 1.8; vz = hz / h * 1.8; } } }
    else if (S === 'wind') { face(); const T0 = { puddle: 0.65, spitter: 0.85, shell: 0.8 }[this.kind]; sq = this.t / T0; if (this.t > T0) { if (this.kind === 'spitter') { const v = G.player.v, to = { x: P.x + v.x * 0.35, z: P.z + v.z * 0.35 }; to.y = Math.max(W.floor(to.x, to.z, P.y + 0.5).y, p.y - 3); G.shots.push(new Shot(this.scene, { x: p.x, y: p.y + 0.8, z: p.z }, to, { time: 0.85, arc: 2.4, r: 1.35, dmg: 11 })); Snd.play('spit'); go('rest'); } else { this.v = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; Snd.play('roll'); go('lunge'); } } }
    else if (S === 'lunge') { const s = this.kind === 'shell' ? 9.5 : 11; vx = this.v.x * s; vz = this.v.z * s; sq = -0.5; if (d < this.r + 0.75 && Math.abs(P.y - p.y) < 1.1) G.player.hurt(this.kind === 'shell' ? 14 : 11, p.x, p.z); if (this.t > (this.kind === 'shell' ? 1.05 : 0.5)) go('rest'); }
    else if (S === 'rest') { if (this.t > (this.kind === 'spitter' ? 1.1 : 1.25)) go('idle'); } else if (S === 'dizzy' && this.t > 3) go('idle');
    this.kx = damp(this.kx, 0, 7, dt); this.kz = damp(this.kz, 0, 7, dt); const nx = p.x + (vx + this.kx) * dt, nz = p.z + (vz + this.kz) * dt; const g = this.o.y !== undefined ? W.floor(nx, nz, p.y + 0.3, -0.3).y : edgeDist(nx, nz) > 1.6 ? landHeight(nx, nz) : VOID; if (g > p.y - 1.2 && hyp(nx - this.home.x, nz - this.home.z) < 14) { p.x = nx; p.z = nz; W.push(p, 0.6, 1); p.y = this.o.y !== undefined ? this.o.y : landHeight(p.x, p.z); }
    const b = this.m.body, w = Math.sin(this.t * 5) * 0.04; b.scale.set(1 + sq * 0.2 - w, 1 - sq * 0.3 + w, 1 + sq * 0.2 - w); if (this.flash > 0) b.scale.multiplyScalar(1.18); b.rotation.y = 0; b.rotation.z = S === 'dizzy' ? Math.sin(this.t * 9) * 0.25 : 0; if (S === 'lunge' && this.kind === 'shell') b.rotation.y = this.t * 18; if (this.m.parts.cheeks) this.m.parts.cheeks.forEach((c) => c.scale.setScalar(0.22 + Math.max(0, S === 'wind' ? sq : 0) * 0.32)); this.m.root.position.set(p.x, p.y, p.z); this.m.root.rotation.y = this.yaw;
  }
  gone() { this.scene.remove(this.alive ? this.m.root : this.pal.root); }
}
class Dummy { constructor(scene, x, z) { this.p = { x, y: landHeight(x, z), z }; this.r = 0.6; this.t = 0; this.m = new T.Group(); this.m.add(new Builder(4).add('cyl', '#8a5b3c', 0, 0.5, 0, 0.13, 1, 0.13).add('ball', '#e0a765', 0, 1.15, 0, 0.55, 0.6, 0.55).add('cap', '#8a5a34', 0, 1.35, 0, 0.62, 0.5, 0.62).add('box', '#5a3820', -0.2, 1.15, 0.5, 0.12, 0.12, 0.08).add('box', '#5a3820', 0.2, 1.15, 0.5, 0.12, 0.12, 0.08).mesh()); this.m.position.set(x, this.p.y, z); scene.add(this.m); } hit(d, k) { this.t = 1; Snd.play('hit'); Fx.burst(this.p.x, this.p.y + 1.1, this.p.z, { n: 7, c: ['#e0a765', '#ffe08c'] }); return true; } update(dt) { this.t = Math.max(0, this.t - dt * 1.6); this.m.rotation.x = Math.sin(this.t * 20) * this.t * 0.35; } }

// ---------- the giant Murk ----------
const PHASES = [
  { every: 1.7, chokeAfter: 3, stun: 5.4, gemLife: 13, attacks: ['spit', 'spit2', 'spit2'] },
  { every: 1.15, chokeAfter: 3, stun: 5, gemLife: 11, attacks: ['triple', 'slam', 'spit2', 'slam'] },
  { every: 0.8, chokeAfter: 3, stun: 4.6, gemLife: 10, attacks: ['beam', 'triple', 'slam', 'spit2'] },
];
class Boss {
  constructor(scene, arena = ARENA, plan = PHASES) {
    this.plan = plan;
    this.scene = scene; this.name = 'The Giant Murk'; this.arena = arena; this.m = makeBoss(); this.at = { x: arena.x, y: 0, z: arena.z - 13 }; this.m.root.position.set(this.at.x, 0, this.at.z); scene.add(this.m.root); this.max = 750; this.p = { x: arena.x, y: 0, z: arena.z - 9.6 }; this.r = 3.2; this.tall = 6; this.wave = new T.Mesh(new T.TorusGeometry(1, 0.05, 5, 48), new T.MeshBasicMaterial({ color: 0xc58cff })); this.wave.rotation.x = PI / 2; this.wave.visible = false; scene.add(this.wave);
    this.beam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 7), MAT.goo); this.warn = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide })); this.warn.rotation.order = 'YXZ'; this.beam.visible = this.warn.visible = false; scene.add(this.beam, this.warn); this.reset(); this.active = false; this.m.root.visible = !G.save.done.boss;
  }
  reset() { this.hp = this.max; this.trail = 1; this.phase = 0; this.st = 'wait'; this.t = 0; this.n = 0; this.since = 0; this.open = 0; this.cheek = 0; this.slump = 0; this.lift = 0; this.gem && !this.gem.gone && this.gem.remove(); this.gem = null; this.waveR = 0; this.wave.visible = false; this.beam.visible = this.warn.visible = false; this.hurtT = 0; this.gems = 0; this.dead = false; this.m.root.scale.setScalar(1); this.m.root.visible = true; }
  begin() { this.reset(); this.active = true; this.st = 'idle'; this.t = 0; }
  stop() { this.active = false; this.gem && !this.gem.gone && this.gem.remove(); if (G.player.held && G.player.held.kind === 'gem') G.player.held = null; this.gem = null; this.wave.visible = this.beam.visible = this.warn.visible = false; for (const s of [...G.shots, ...G.pools]) s.remove(); }
  look() { return this.at; } near() { return G.place === 'arena'; }
  mouth() { return { x: this.at.x, y: 3.1 - this.slump * 1.4, z: this.at.z + 4.4 }; }
  get isOpen() { return this.st !== 'stun' && (this.phase < 2 || this.open > 0.45); }
  aims() { if (!this.active || this.st === 'stun' || this.dead) return []; const m = this.mouth(); return [{ ...m, far: 15.5, size: this.isOpen ? 2.1 : 0, on: () => this.stunned() }]; }
  body(p) { return hyp((p.x - this.at.x) / 5.2, (p.y - 3.4) / 5, (p.z - this.at.z) / 4.3) < 1; }
  hold(p) { const dx = p.x - this.arena.x, dz = p.z - this.arena.z, d = hyp(dx, dz); if (d > this.arena.r) { p.x = this.arena.x + dx / d * this.arena.r; p.z = this.arena.z + dz / d * this.arena.r; } const bx = p.x - this.at.x, bz = p.z - this.at.z, e = hyp(bx / 6.9, bz / 6); if (e < 1) { p.x = this.at.x + bx / e; p.z = this.at.z + bz / e; } }
  stunned() { this.st = 'stun'; this.t = 0; this.stop2(); Snd.play('shatter'); Snd.play('choke'); G.cam.shake = 0.8; Fx.burst(this.mouth().x, 3, this.mouth().z, { n: 40, c: ['#7ff0ff', '#ffffff', '#ffd75e'], speed: 7, up: 5 }); G.ui.pop('It’s stunned! Get in close and attack!'); this.gem = null; this.n = 0; G.count.stun++; }
  stop2() { this.beam.visible = this.warn.visible = false; this.wave.visible = false; this.waveR = 0; }
  hit(d) {
    if (!this.active || this.dead) return false; if (this.st !== 'stun') { Snd.play('clang'); G.ui.pop('Its goo is too thick! Stun it with the gem first'); return false; }
    const floor = this.max * (1 - (this.phase + 1) / 3); this.hp = Math.max(floor, this.hp - d); this.hurtT = 0.12; Snd.play('hit'); const a = Math.atan2(G.player.p.x - this.at.x, G.player.p.z - this.at.z); Fx.burst(this.at.x + Math.sin(a) * 5, 1.4, this.at.z + Math.cos(a) * 5, { n: 14, c: ['#6a3a90', '#ffd75e', '#7ff0ff'], speed: 5 });
    if (this.hp <= floor) { if (this.phase === 2) { this.dead = true; this.st = 'dead'; this.t = 0; G.bossWon(); } else { this.phase++; this.st = 'roar'; this.t = 0; this.n = 0; Snd.play('roar'); G.ui.pop(this.phase === 1 ? 'It’s getting angry! Jump over the shockwaves' : 'It covers its mouth! Throw as its cheeks puff up'); } } return true;
  }
  shoot(dx, dz, delay = 0) { const P = G.player.p, a = { x: this.arena.x, z: this.arena.z }; let x = P.x + dx, z = P.z + dz; const d = hyp(x - a.x, z - a.z); if (d > 16.5) { x = a.x + (x - a.x) / d * 16.5; z = a.z + (z - a.z) / d * 16.5; } G.shots.push(new Shot(this.scene, this.mouth(), { x, y: 0, z }, { time: 0.98 - this.phase * 0.06 + delay, arc: 5, r: 2.1, dmg: 17, big: true, pool: { r: 1.8, life: 6.5 } })); Snd.play('spit'); }
  update(dt) {
    const m = this.m, P = G.player, ph = this.plan[this.phase]; this.t += dt; this.hurtT -= dt; this.trail = damp(this.trail, this.hp / this.max, 1.8, dt); let open = 0.25, cheek = 0, slump = 0, lift = 0, S = this.st; const go = (s) => { this.st = s; this.t = 0; };
    if (this.active && !G.busy() && !P.dead) {
      if (S === 'idle') { if (this.t > ph.every) { const noGem = !this.gem || this.gem.gone; if (this.n >= ph.chokeAfter && noGem && P.held === null) go('choke'); else { this.atk = ph.attacks[this.k = ((this.k ?? -1) + 1) % ph.attacks.length]; this.n++; go(this.atk === 'slam' ? 'slam' : this.atk === 'beam' ? 'beam' : 'puff'); if (this.st === 'puff') Snd.play('grab'); } } }
      else if (S === 'puff') { const w = this.phase === 2 ? 1.35 : 0.95; cheek = open = Math.min(1, this.t / (w * 0.6)); if (this.t > w) { if (this.atk === 'triple') { this.shoot(P.v.x * 0.9, P.v.z * 0.9); this.shoot(P.v.x * 0.45 + 4.2, P.v.z * 0.45 + 1); this.shoot(P.v.x * 0.45 - 4.2, P.v.z * 0.45 + 1); } else this.shoot(P.v.x * 0.9, P.v.z * 0.9); this.second = this.atk === 'spit2'; go('spat'); } }
      else if (S === 'spat') { open = 1; if (this.second && this.t > 0.45) { this.second = false; this.shoot(P.v.x * 0.3, P.v.z * 0.3); } if (this.t > 0.7) go('idle'); }
      else if (S === 'slam') { lift = this.t < 0.95 ? smooth(this.t / 0.8) : 0; if (this.t > 1.05 && !this.waveR) { this.waveR = 4; this.waveHit = false; Snd.play('slam'); G.cam.shake = 0.9; Fx.burst(this.at.x, 0.4, this.at.z + 6, { n: 26, c: ['#6a3a90', '#c58cff'], speed: 8, area: 8 }); } if (this.t > 1.9) go('idle'); }
      else if (S === 'beam') { open = this.t > 0.7 ? 1 : 0.35; cheek = Math.min(1, this.t); const dir = this.k % 2 ? 1 : -1, W0 = 1.25, L = 2.1, k = clamp((this.t - W0) / L, 0, 1), a = dir * (lerp(-0.95, 0.95, k)); if (this.t < W0 + L) this.sweep(a, this.t >= W0); else { this.stop2(); go('idle'); } if (this.t >= W0 && !this.beamed) { this.beamed = true; Snd.play('roar'); } }
      else if (S === 'choke') { open = 0.5 + Math.sin(this.t * 22) * 0.5; cheek = Math.abs(Math.sin(this.t * 9)); if (!this.choked) { this.choked = true; Snd.play('choke'); } if (this.t > 0.95) { this.choked = false; this.cough(); go('idle'); this.t = -0.7; this.n = 0; } }
      else if (S === 'stun') { slump = Math.min(1, this.t * 4); open = 0.7; if (this.t > ph.stun) { go('roar'); Snd.play('roar'); } }
      else if (S === 'roar') { open = 1; lift = 0.4; if (this.t > 0.2 && !this.pushed) { this.pushed = true; G.cam.shake = 1; const dx = P.p.x - this.at.x, dz = P.p.z - this.at.z, d = hyp(dx, dz); if (d < 11) { P.v = { x: dx / d * 15, y: 6, z: dz / d * 15 }; P.stun = 0.45; P.ground = false; } } if (this.t > 1.3) { this.pushed = false; go('idle'); } }
      if (S !== 'beam') this.beamed = false;
      if (this.waveR) { this.waveR += dt * (9 + this.phase * 1.5); this.wave.visible = true; this.wave.position.set(this.at.x, 0.3, this.at.z); this.wave.scale.set(this.waveR, this.waveR, 9); const d = hyp(P.p.x - this.at.x, P.p.z - this.at.z); if (!this.waveHit && Math.abs(d - this.waveR) < 0.55 && P.p.y < 0.65) { if (P.rollT > 0 || P.hurt(19, this.at.x, this.at.z)) this.waveHit = true; if (P.rollT > 0) P.hurt(19, this.at.x, this.at.z); } if (this.waveR > 34) { this.waveR = 0; this.wave.visible = false; } }
    }
    if (S === 'dead') { slump = 1; open = 1; const k = this.t; m.root.scale.setScalar(1 + Math.sin(k * 30) * 0.03 + k * 0.05); }
    this.open = damp(this.open, open, 12, dt); this.cheek = damp(this.cheek, cheek, 12, dt); this.slump = damp(this.slump, slump, 8, dt); this.lift = damp(this.lift, lift, lift ? 7 : 24, dt);
    const covered = this.phase === 2 && !this.isOpen && S !== 'stun', t = G.t, br = Math.sin(t * 1.8) * 0.02; m.body.scale.set(1 + this.slump * 0.1 + br, 1 - this.slump * 0.3 + this.lift * 0.16 - br, 1 + this.slump * 0.12); m.body.position.set(this.hurtT > 0 ? (Math.random() - 0.5) * 0.4 : 0, this.lift * 1.3, this.slump * 0.6); m.body.rotation.y = this.active && S !== 'stun' ? clamp((P.p.x - this.at.x) * 0.018, -0.25, 0.25) : 0; m.mouth.scale.set(0.75 + this.open * 0.45, 0.2 + this.open * 0.85, 1); m.cheeks.forEach((c, i) => { const k = 0.85 + this.cheek * 0.95; c.scale.set(k, k * 0.92, k * 0.9); }); m.eyes.visible = S !== 'stun' && S !== 'dead'; m.dizzy.visible = !m.eyes.visible;
    this.cover = damp(this.cover || 0, covered ? 1 : 0, 9, dt); m.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-this.lift * 1.6 - this.cover * 0.6, s * -this.cover * 0.95, s * (Math.sin(t * 2 + i) * 0.07)); a.position.x = s * (4.6 - this.cover * 1.5); a.position.z = 1 + this.cover * 1.2; a.position.y = 3.6 + this.cover * 1.4; });
  }
  sweep(a, on, B = this) {
    const o = this.mouth(), dx = Math.sin(a), dz = Math.cos(a), L = 31, P = G.player; B.warn.visible = !on; B.beam.visible = on; B.warn.position.set(o.x + dx * L / 2, 0.1, o.z + dz * L / 2); B.warn.rotation.set(-PI / 2, a, 0); B.warn.scale.set(1.5, L, 1);
    if (!on) return; B.beam.position.set(o.x + dx * L / 2, 0.55, o.z + dz * L / 2); B.beam.quaternion.setFromUnitVectors(_v.set(0, 1, 0), _p.set(dx, 0, dz)); B.beam.scale.set(0.6, L, 0.6); if (Math.random() < 0.6) { const k = 5 + Math.random() * 20; Fx.burst(o.x + dx * k, 0.5, o.z + dz * k, { n: 2, c: ['#6a3a90', '#3a1b4d'], speed: 3 }); }
    const rx = P.p.x - o.x, rz = P.p.z - o.z, al = rx * dx + rz * dz, off = Math.abs(rx * dz - rz * dx); if (al > 0 && off < 0.95 && P.p.y < 0.95) P.hurt(24, o.x + dx * al - dz * Math.sign(rx * dz - rz * dx || 1), o.z + dz * al);
  }
  cough() { const m = this.mouth(), g = this.gem = new Throwable(this.scene, 'gem', m.x, m.y, m.z + 0.6), a = (Math.random() - 0.5) * 1.5; g.v = { x: Math.sin(a) * 9, y: 6, z: 6 + Math.random() * 4 }; g.life = this.plan[this.phase].gemLife; g.rolls = this.phase > 0; G.items.push(g); Snd.play('gem'); this.gems++; if (this.gems === 1) G.ui.pop('It choked up a gem! Grab it, then throw it into its mouth'); }
}
