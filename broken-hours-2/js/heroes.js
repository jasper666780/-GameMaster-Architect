'use strict';
// Marsh and Mallow: how they look, move, fight, fall over and help each other.
const GRAV = 24, JUMP = 9.8, RUN = 6.8;
// Marsh is the healed fox-rabbit from the first game, small enough to play, with legs that really run.
function makeMarsh() {
  const root = new T.Group(), body = new T.Group(), F = '#ffc95c', P = '#fff2cf', D = '#ee9f3a', S = [-1, 1]; root.add(body); body.scale.setScalar(0.66); const b = new Builder(21);
  b.add('ball', F, 0, 0.75, -0.1, 0.42, 0.42, 0.62, 0.2).add('ball', P, 0, 0.72, 0.25, 0.32, 0.36, 0.34).add('ball', F, 0, 1.32, 0.38, 0.4, 0.37, 0.38).add('ball', P, 0, 1.22, 0.62, 0.2, 0.15, 0.22).add('ico', '#3b2440', 0, 1.27, 0.84, 0.05); for (const s of S) b.add('ico', P, s * 0.3, 1.2, 0.45, 0.15, 0.13, 0.15);
  body.add(b.mesh()); const eyes = S.map((s) => { const e = new T.Group(); e.position.set(s * 0.17, 1.38, 0.7); e.add((s < 0 ? new Builder(2).add('ball', '#59c8ff', 0, 0, 0, 0.095, 0.115, 0.05).add('ball', '#0d2340', 0, -0.005, 0.04, 0.05, 0.07, 0.03).add('ico', '#ffffff', 0.02, 0.04, 0.065, 0.022) : new Builder(2).add('ball', '#1d0f2b', 0, 0, 0, 0.095, 0.115, 0.05).add('octa', '#fff3c2', 0, 0, 0.055, 0.028, 0.055, 0.01).add('octa', '#fff3c2', 0, 0, 0.055, 0.055, 0.024, 0.01)).mesh(MAT.glow, false)); body.add(e); return e; });
  const ears = S.map((s) => { const e = new T.Group(); e.position.set(s * 0.18, 1.58, 0.3); e.rotation.z = -s * 0.22; e.add(new Builder(3).add('ball', F, 0, 0.42, -0.04, 0.12, 0.5, 0.09, -0.1).add('ico', '#ffb0b8', 0, 0.4, 0.035, 0.065, 0.36, 0.05, -0.1).mesh()); body.add(e); return e; });
  const legs = [[-0.2, 0.22], [0.2, 0.22], [-0.24, -0.42], [0.24, -0.42]].map(([x, z]) => { const l = new T.Group(); l.position.set(x, 0.6, z); l.add(new Builder(4).add('taper', F, 0, -0.27, 0, 0.12, 0.6, 0.12).add('ico', D, 0, -0.52, 0.04, 0.13, 0.09, 0.16).mesh()); body.add(l); return l; });
  const tail = new T.Group(); tail.position.set(0, 0.85, -0.62); tail.add(new Builder(4).add('ball', F, 0, 0.15, -0.28, 0.2, 0.22, 0.38, 0.5).add('ball', F, 0, 0.42, -0.6, 0.27, 0.3, 0.38, 0.8).add('ball', P, 0, 0.78, -0.78, 0.2, 0.34, 0.25, 0.4).mesh()); body.add(tail);
  return { root, body, eyes, ears, legs, arms: [], tail, shadow: blob(0.48) };
}
// Hats are made by the first game's model and moved to fit either head.
const HATS = [['beanie', 'Bobble hat', 30], ['nightcap', 'Night cap', 40], ['explorer', 'Explorer hat', 50], ['hat', 'Acorn hat', 60], ['cheese', 'Cheese', 80], ['goggles', 'Goggles', 100]];
function hatFor(k, i) { const m = makeMallow(), g = new T.Group(); m.setLook(k); const w = m.body.children.find((c) => c.isGroup && c.children.length && ![...m.eyes, ...m.ears, ...m.legs, ...m.arms, m.tail].includes(c)); if (!w) return g; g.add(w); if (i) { g.scale.setScalar(1.55); g.position.set(0, 0.8, 0.38); } return g; }
class Hero {
  constructor(i, scene) {
    this.i = i; this.name = ['Mallow', 'Marsh'][i]; this.m = i ? makeMarsh() : makeMallow(); this.piv = new T.Group(); this.mid = i ? 0.5 : 0.32; this.m.root.add(this.piv); this.piv.add(this.m.body); // the body turns around its middle
    this.m.root.rotation.order = 'YXZ'; scene.add(this.m.root, this.m.shadow); this.p = new T.Vector3(); this.v = new T.Vector3(); this.safe = new T.Vector3(); this.in = { x: 0, y: 0, held: {}, pressed: {} }; this.cam = { yaw: 0, pitch: 0.34, idle: 9, t: new T.Vector3() };
    this.bub = new T.Mesh(SHARED.round, new T.MeshPhongMaterial({ color: 0x9fe4ff, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.32, depthWrite: false })); this.bub.scale.setScalar(1.15); this.bub.visible = false; scene.add(this.bub); this.stars = new T.Group(); for (let k = 0; k < 3; k++) { const s = one('octa', '#ffd75e', Math.sin(k * TAU / 3) * 0.5, 0, Math.cos(k * TAU / 3) * 0.5, 0.11).mesh(MAT.glow, false); this.stars.add(s); } this.stars.visible = false; scene.add(this.stars);
    this.fresh(); this.place(0, 0);
  }
  fresh() { Object.assign(this, { hp: 100, trail: 100, ground: true, coyote: 0, buf: 9, rollT: 0, atkT: 0, dashT: 0, cool: 0, cool2: 0, dizzy: 0, inv: 0, teamAt: -9, sq: 0, ph: 0, t: 0, speed: 0, down: false, downT: 0, up: 0, bubT: 0, paws: 0, hot: 0, wait: false, stuck: 0, yaw: 0, flung: false, glide: false }); this.v.set(0, 0, 0); }
  place(x, z, y) { this.p.set(x, y ?? W.floor(x, z, 99).y, z); this.safe.copy(this.p); this.v.set(0, 0, 0); this.cam.t.copy(this.p); this.stuck = this.hot = 0; }
  wear(k) { if (this.hatG) this.m.body.remove(this.hatG); this.hatG = null; if (k) { this.hatG = hatFor(k, this.i); this.m.body.add(this.hatG); } }
  get ai() { return G.solo && G.me !== this.i; }
  hurt(d, from, soft) {
    if (this.inv > 0 || this.rollT > 0.12 || this.dashT > 0 || this.down || G.team || G.mode !== 'play') return false; if (this.ai) d *= 0.35; if (G.save.easy) d *= 0.5; this.hp -= d; this.inv = 1.3; this.trail = Math.max(this.trail, this.hp); Snd.play('hurt'); this.flash = 0.25; if (!this.ai) G.shake(0.3);
    if (!soft) { const a = Math.atan2(this.p.x - from.x, this.p.z - from.z); this.v.set(Math.sin(a) * 8, 5.5, Math.cos(a) * 8); this.ground = false; this.dizzy = 0.4; } if (this.hp <= 0) this.fall(); return true;
  }
  fall() { this.hp = 0; this.down = true; this.downT = 0; this.up = 0; this.bubT = this.dashT = this.rollT = this.atkT = this.paws = 0; Snd.play('lose'); G.fell(this); }
  rise(hp = 50) { this.down = false; this.hp = hp; this.inv = 2; this.up = 0; Snd.play('free'); Fx.burst(this.p.x, this.p.y + 0.6, this.p.z, { n: 16, c: ['#ffd75e', '#ffffff'], up: 5 }); }
  burn() { // lava: ouch, up, and back to where it was safe
    if (this.hot > 0) return; Snd.play('hiss'); Fx.burst(this.p.x, this.p.y + 0.3, this.p.z, { n: 14, c: ['#ff8a2a', '#ffd24a', '#5b5068'], speed: 4, up: 6 }); this.v.set(0, 9, 0); this.ground = false; this.hot = 0.55; if (!this.ai) this.hurt(10, this.p, true); this.v.set(0, 9, 0);
  }
  back() { Fx.burst(this.p.x, this.p.y + 0.5, this.p.z, { n: 10, c: '#ffffff' }); this.p.copy(this.safe); this.p.y += 0.3; this.v.set(0, 0, 0); this.inv = Math.max(this.inv, 1); Fx.burst(this.p.x, this.p.y + 0.5, this.p.z, { n: 10, c: '#ffffff' }); Snd.play('poof'); }
  // the friend's own brain, when one person plays
  think(dt) {
    const I = this.in, L = G.heroes[G.me], p = this.p, d = hyp(L.p.x - p.x, L.p.z - p.z), foe = Foes.near(p, 6.5) || (Boss.canHit(this) ? { p: Boss.edge(p), whale: true } : null); let tx = L.p.x, tz = L.p.z, stop = 2.6, go = !this.wait; I.held.jump = false; this.think2 = (this.think2 || 0) - dt;
    if (foe && go && (d < 12 || foe.whale) && !(foe.whale && Boss.armour > 0 && this.i === 0)) { tx = foe.p.x; tz = foe.p.z; stop = foe.whale ? 0.9 : 1.5; if (hyp(tx - p.x, tz - p.z) < (foe.whale ? 1.6 : 2) && this.think2 <= 0) { I.pressed.hit = true; this.think2 = 0.95; } }
    const dx = tx - p.x, dz = tz - p.z, q = hyp(dx, dz); this.go = go && q > stop ? { x: dx / q, z: dz / q, k: clamp((q - stop) / 1.5 + 0.35, 0, 1.1) } : { x: 0, z: 0, k: 0 };
    for (const w of W.warns) if (w.on > 0 && !this.wait) { const ax = p.x - w.g.position.x, az = p.z - w.g.position.z, a = hyp(ax, az) || 0.1; if (a < w.g.scale.x + 0.5) this.go = { x: ax / a, z: az / a, k: 1.1 }; } if (Boss.active && Boss.danger(p) && this.ground) I.pressed.jump = true;
    const l = W.lavaAt(p.x + this.go.x * 1.6, p.z + this.go.z * 1.6); if (l && !(l.solid && l.left > 1)) this.go.k = 0; // never walks into lava
    if (!this.wait && this.ground && this.go.k > 0.2 && (this.speed < 2 || L.p.y > p.y + 1) && this.think2 <= 0) { I.pressed.jump = I.held.jump = true; this.think2 = 0.7; } if (!this.ground && this.v.y > 0) I.held.jump = true;
    this.stuck = !this.wait && L.ground && !L.down && (d > 15 || (d > 3.6 && this.speed < 1.5) || L.p.y - p.y > 2.2 || p.y - L.p.y > 2.6) && !(foe && d < 13) ? this.stuck + dt : 0; if (this.stuck > (d > 15 ? 0.8 : 1.6) && !W.lavaAt(L.p.x, L.p.z)) this.jumpTo(L);
  }
  jumpTo(L) { const c = G.camYaw(L); Fx.burst(this.p.x, this.p.y + 0.5, this.p.z, { n: 12, c: ['#ffffff', '#ffd75e'] }); for (const s of [-1, 1]) { const x = L.p.x + Math.cos(c) * 1.4 * s, z = L.p.z - Math.sin(c) * 1.4 * s, f = W.floor(x, z, L.p.y + 0.3); if (way(x, z).sd < -0.6 && Math.abs(f.y - L.p.y) < 1 && !W.lavaAt(x, z)) { this.place(x, z, f.y + 0.1); break; } } if (hyp(this.p.x - L.p.x, this.p.z - L.p.z) > 4) this.place(L.p.x, L.p.z, L.p.y + 0.1); this.hot = 0; this.stuck = 0; Fx.burst(this.p.x, this.p.y + 0.5, this.p.z, { n: 12, c: ['#ffffff', '#ffd75e'] }); Snd.play('poof'); }
  update(dt) {
    const I = this.in, p = this.p, v = this.v, f1 = G.save.f, hit = (k) => { const q = I.pressed[k]; I.pressed[k] = false; return q; }; this.t += dt; this.trail = this.trail > this.hp ? damp(this.trail, this.hp, 2, dt) : this.hp;
    for (const k of ['rollT', 'atkT', 'dashT', 'cool', 'cool2', 'dizzy', 'inv', 'paws', 'flash']) this[k] = Math.max(0, (this[k] || 0) - dt); if (this.hot > 0) { this.hot -= dt; if (this.hot <= 0 && !this.down) this.back(); }
    const o = G.heroes[1 - this.i];
    if (this.down) { I.pressed = {}; this.downT += dt; const by = !o.down && hyp(o.p.x - p.x, o.p.z - p.z) < 1.9; this.up = clamp(this.up + (by ? dt / 1.5 : -dt), 0, 1); if (this.up >= 1 || (this.downT > (Boss.active || Foes.fight ? 14 : 5) && !o.down)) this.rise(this.up >= 1 ? 50 : 35); v.x = v.z = 0; const fl = W.floor(p.x, p.z, p.y).y; if (W.lavaAt(p.x, p.z) && fl < p.y - 0.05) p.copy(this.safe); v.y -= GRAV * dt; p.y = Math.max(fl, p.y + v.y * dt); if (p.y === fl) v.y = 0; this.speed = 0; return; }
    if (this.ai) this.think(dt); this.buf += dt; this.coyote = this.ground ? 0 : this.coyote + dt; if (hit('jump')) this.buf = 0; if (hit('team')) { this.teamAt = G.t; Snd.play('ready'); }
    if (G.team) { I.pressed = {}; return; }
    let dx, dz, l; if (this.ai) { l = this.go.k; dx = this.go.x * l; dz = this.go.z * l; } else { const cy = G.camYaw(this), fx = Math.sin(cy), fz = Math.cos(cy); dx = fx * I.y - fz * I.x; dz = fz * I.y + fx * I.x; l = hyp(dx, dz); } if (this.dizzy > 0 || this.hot > 0) l = dx = dz = 0;
    if (l > 0.15 && this.rollT <= 0 && this.dashT <= 0) this.yaw = turn(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-14 * dt)); const can = this.dizzy <= 0 && this.hot <= 0;
    if (hit('roll') && this.rollT <= 0 && can) { this.rollT = 0.42; if (l > 0.15) this.yaw = Math.atan2(dx, dz); Snd.play('roll'); }
    if (hit('hit') && this.atkT <= 0 && can) { this.atkT = 0.3; Snd.play('swipe'); if (G.strike(this, 1.8, 1.9, this.paws > 0 ? 2 : 1, 'hit')) { if (!this.ai) G.shake(0.12); } }
    if (hit('power') && this.cool <= 0 && can) { if (this.i) { this.cool = 1.6; this.dashT = 0.3; this.struck = false; if (l > 0.15) this.yaw = Math.atan2(dx, dz); Snd.play('zap'); } else { this.cool = 2.2; Snd.play('pulse'); W.ring(p.x, p.y, p.z, 5.5, '#ffd75e'); Fx.burst(p.x, p.y + 0.8, p.z, { n: 18, c: ['#ffd75e', '#fff5e1'], speed: 6 }); G.strike(this, 5, 9, 1, 'glow'); } }
    if (hit('power2') && f1.whale && this.cool2 <= 0 && can) { if (this.i) { this.cool2 = 8; this.paws = 4; Snd.play('burst'); } else { this.cool2 = 4; this.bubT = 1.5; v.y = 0; Snd.play('bubble'); } }
    if (this.dashT > 0) { v.x = Math.sin(this.yaw) * 21; v.z = Math.cos(this.yaw) * 21; v.y = Math.max(v.y, 0); Fx.burst(p.x, p.y + 0.5, p.z, { n: 2, c: ['#ffc95c', '#fff2cf'], speed: 1 }); if (!this.struck && G.strike(this, 0.9, 9, 2, 'dash')) { this.struck = true; G.shake(0.25); } }
    else if (this.rollT > 0) { v.x = Math.sin(this.yaw) * 11; v.z = Math.cos(this.yaw) * 11; } else if (can) { const k = this.ground ? 12 : 6, s = RUN * (this.paws > 0 ? 1.3 : 1); v.x = damp(v.x, dx * s, k, dt); v.z = damp(v.z, dz * s, k, dt); }
    if (this.buf < 0.14 && this.coyote < 0.13 && v.y <= 0.1 && can) { v.y = JUMP; this.ground = false; this.coyote = 9; this.buf = 9; this.flung = false; Snd.play('jump'); }
    // Mallow glides while Jump is held, floats in a bubble, and rides on steam
    this.glide = !this.i && !this.ground && I.held.jump && v.y < 0.5 && can && this.dashT <= 0; let g = 1; if (this.glide) g = 0.2; else if (v.y > 0 && !I.held.jump && !this.flung && can) g = 1.7; if (this.dashT <= 0) v.y = Math.max(this.glide ? -2 : -26, v.y - GRAV * g * dt);
    if (this.bubT > 0) { this.bubT -= dt; v.y = 3.4; this.ground = false; if (this.bubT <= 0) { Snd.play('gone'); Fx.burst(p.x, p.y + 0.6, p.z, { n: 10, c: ['#bdeaff', '#ffffff'] }); } }
    for (const s of W.steams) if (hyp(p.x - s.x, p.z - s.z) < s.r && p.y < s.y + s.h) { if (!this.i) { v.y = Math.min(9.5, v.y + 60 * dt); this.ground = false; this.flung = true; if (!this.steamy) Snd.play('steam'); this.steamy = 0.5; } else if (!this.ai) { v.y = Math.max(v.y, p.y < s.y + 0.6 ? 2 : v.y); G.note(this, 'Marsh is too heavy for the steam. Mallow can ride it!', 2.5); } } this.steamy = Math.max(0, (this.steamy || 0) - dt);
    if (this.paws > 0 && this.speed > 1 && Math.random() < 0.5) Fx.burst(p.x, p.y + 0.15, p.z, { n: 1, c: ['#ff8a2a', '#ffd24a'], speed: 1, up: 2, size: 0.2 });
    p.addScaledVector(v, dt); W.push(p, 0.42); const f = W.floor(p.x, p.z, p.y, this.paws > 0), was = this.ground, lava = W.lavaAt(p.x, p.z);
    if (lava && !lava.solid && !(this.paws > 0) && !(f.on && f.on.r) && p.y < lava.y + 0.05 && v.y <= 0) { p.y = lava.y; this.burn(); } else if (p.y <= f.y + (was && v.y <= 0 ? 0.4 : 0)) { if (!was) { this.sq = clamp(-v.y * 0.018, 0, 0.3); if (!this.ai) Snd.play('land'); } p.y = f.y; if (v.y < 0) v.y = 0; this.ground = true; this.flung = false; } else this.ground = false;
    if (this.ground && !lava && this.hot <= 0 && way(p.x, p.z).sd < -1 && !(f.on && f.on.live)) { this.safeT = (this.safeT || 0) + dt; if (this.safeT > 0.25) { this.safeT = 0; this.safe.copy(p); } }
    const ox = p.x - o.p.x, oz = p.z - o.p.z, d = hyp(ox, oz); if (d < 0.95 && Math.abs(p.y - o.p.y) < 1 && !o.down) { const k = (0.95 - d) * 0.5; p.x += (d ? ox / d : 1) * k; p.z += (d ? oz / d : 0) * k; }
    this.speed = hyp(v.x, v.z); if (this.ground && this.speed > 2) { const s = Math.floor(this.ph / PI); this.ph += this.speed * dt * 2.3; if (Math.floor(this.ph / PI) !== s && !this.ai) Snd.play('crunch'); }
  }
  pose(dt) {
    const m = this.m, p = this.p, t = this.t, run = this.ground ? clamp(this.speed / RUN, 0, 1.2) : 0, sw = Math.sin(this.ph) * run; this.sq = damp(this.sq, 0, 9, dt); m.root.position.copy(p); m.root.rotation.set(0, this.yaw, 0); let sy = 1 - this.sq + Math.sin(t * 2.6) * 0.012, rx = run * 0.1, ry = 0, rz = 0;
    m.legs.forEach((l, i) => { l.rotation.x = this.ground ? sw * (i === 0 || i === 3 ? 0.9 : -0.9) : i % 3 ? -0.6 : 0.8; }); m.arms.forEach((a, i) => { a.rotation.set((i ? sw : -sw) * 0.8, 0, (i ? 1 : -1) * (this.ground ? 0.35 : 1.8)); });
    m.tail.rotation.set(Math.sin(t * 2) * 0.08 - run * 0.25, Math.sin(t * 3.1) * 0.22, 0); const ear = this.ground ? Math.sin(t * 1.7) * 0.05 - run * 0.3 : clamp(-this.v.y * 0.05, -0.5, 0.5); m.ears.forEach((e) => { e.rotation.x = ear; }); if (!this.ground) rx = clamp(-this.v.y * 0.015, -0.2, 0.2); if (this.glide || this.steamy > 0) { m.tail.rotation.z = t * 24; m.tail.rotation.x = -0.9; }
    if (this.rollT > 0) { rx = (1 - this.rollT / 0.42) * TAU; sy = 0.86; } if (this.dashT > 0) { rx = 0.25; m.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.2 : 1.2; }); } if (this.atkT > 0) ry = TAU * smooth(1 - this.atkT / 0.3); if (this.dizzy > 0) rx = -0.5; if (G.team) { rx = G.team.t * 26; sy = 0.86; } if (this.down) { rz = 1.45; rx = 0; }
    const sx = 1 + (1 - sy) * 0.6; this.piv.position.y = this.mid * sy + (G.team ? 0.2 : 0) - (this.down ? 0.12 : 0); m.body.position.y = -this.mid; this.piv.rotation.set(rx, ry, rz); this.piv.scale.set(sx, sy, sx); const bl = t % 3.7 < 0.13 || this.down ? 0.1 : 1; m.eyes.forEach((e) => { e.scale.y = bl; }); m.root.visible = !this.gone && !(this.inv > 0 && this.dizzy <= 0 && !this.ai && Math.floor(t * 14) % 2);
    const f = W.floor(p.x, p.z, p.y, true).y, h = clamp((p.y - f) / 10, 0, 1); m.shadow.visible = !this.gone && f > -12; m.shadow.position.set(p.x, f + 0.06, p.z); m.shadow.scale.setScalar(1.3 + h * 0.5); m.shadow.material.opacity = 0.4 - h * 0.12; if (m.tail.userData.halo) m.tail.userData.halo.material.opacity = 0.35;
    this.bub.visible = this.bubT > 0; this.bub.position.set(p.x, p.y + 0.6, p.z); this.stars.visible = this.down && !this.gone; if (this.down) { this.stars.position.set(p.x, p.y + 1.2, p.z); this.stars.rotation.y = t * 4; }
  }
}
