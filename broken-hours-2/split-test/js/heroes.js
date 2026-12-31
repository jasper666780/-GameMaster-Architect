'use strict';
// Marsh, and the way both heroes move.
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
class Hero {
  constructor(i, scene) {
    this.i = i; this.name = ['Mallow', 'Marsh'][i]; this.m = i ? makeMarsh() : makeMallow(); this.piv = new T.Group(); this.mid = i ? 0.5 : 0.32; this.m.root.add(this.piv); this.piv.add(this.m.body); // the body turns around its middle
    this.m.root.rotation.order = 'YXZ'; scene.add(this.m.root, this.m.shadow); this.p = new T.Vector3(); this.v = new T.Vector3(); this.in = { x: 0, y: 0, held: {}, pressed: {} }; this.cam = { yaw: 0, pitch: 0.36, idle: 9, t: new T.Vector3() }; this.reset();
  }
  reset() { this.p.set(this.i ? -1.3 : 1.3, 0, 0); this.p.y = Field.ground(this.p.x, 0); this.v.set(0, 0, 0); this.yaw = 0; this.cam.yaw = 0; this.cam.t.copy(this.p); Object.assign(this, { coins: 0, pops: 0, ground: true, coyote: 0, buf: 9, rollT: 0, atkT: 0, dashT: 0, cool: 0, dizzy: 0, inv: 0, hard: 0, teamAt: -9, sq: 0, ph: 0, t: 0, speed: 0 }); }
  bump(from) { if (this.inv > 0) return; const a = Math.atan2(this.p.x - from.x, this.p.z - from.z); this.v.set(Math.sin(a) * 9, 6, Math.cos(a) * 9); this.ground = false; this.dizzy = 0.5; this.inv = 1.4; Snd.play('hurt'); }
  update(dt) {
    const I = this.in, p = this.p, v = this.v, hit = (k) => { const q = I.pressed[k]; I.pressed[k] = false; return q; }; this.t += dt;
    for (const k of ['rollT', 'atkT', 'dashT', 'cool', 'dizzy', 'inv', 'hard']) this[k] = Math.max(0, this[k] - dt);
    this.buf += dt; this.coyote = this.ground ? 0 : this.coyote + dt; if (hit('jump')) this.buf = 0; if (hit('team')) { this.teamAt = G.t; Snd.play('ready'); }
    if (G.team) { I.pressed = {}; return; }
    const cy = G.camYaw(this), fx = Math.sin(cy), fz = Math.cos(cy); let dx = fx * I.y - fz * I.x, dz = fz * I.y + fx * I.x, l = hyp(dx, dz); if (this.dizzy > 0) l = dx = dz = 0;
    if (l > 0.15 && this.rollT <= 0 && this.dashT <= 0) this.yaw = turn(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-14 * dt));
    if (hit('roll') && this.rollT <= 0 && this.dizzy <= 0) { this.rollT = 0.42; if (l > 0.15) this.yaw = Math.atan2(dx, dz); Snd.play('roll'); }
    if (hit('hit') && this.atkT <= 0 && this.dizzy <= 0) { this.atkT = 0.3; Snd.play('swipe'); if (Field.hitAround(this, 1.9, 1.9)) G.shake(this, 0.15); }
    if (hit('power') && this.cool <= 0 && this.dizzy <= 0) { this.cool = 2; if (this.i) { this.dashT = 0.32; if (l > 0.15) this.yaw = Math.atan2(dx, dz); Snd.play('zap'); } else { Snd.play('pulse'); Field.ring(p.x, p.y, p.z, 5.5, '#ffd75e'); Field.burst(p.x, p.y + 0.8, p.z, ['#ffd75e', '#fff5e1'], 14, 5); Field.hitAround(this, 5); } }
    if (this.dashT > 0) { v.x = Math.sin(this.yaw) * 21; v.z = Math.cos(this.yaw) * 21; v.y = Math.max(v.y, 0); Field.burst(p.x, p.y + 0.5, p.z, ['#ffc95c', '#fff2cf'], 2, 2); Field.hitAround(this, 0.7); }
    else if (this.rollT > 0) { v.x = Math.sin(this.yaw) * 11; v.z = Math.cos(this.yaw) * 11; }
    else if (this.dizzy <= 0) { const k = this.ground ? 12 : 6; v.x = damp(v.x, dx * RUN, k, dt); v.z = damp(v.z, dz * RUN, k, dt); }
    if (this.buf < 0.14 && this.coyote < 0.13 && v.y <= 0.1 && this.dizzy <= 0) { v.y = JUMP; this.ground = false; this.coyote = 9; this.buf = 9; Snd.play('jump'); }
    if (this.dashT <= 0) v.y = Math.max(-26, v.y - GRAV * dt * (v.y > 0 && !I.held.jump && !this.flung && this.dizzy <= 0 ? 1.7 : 1)); // a short press makes a small jump
    p.addScaledVector(v, dt); Field.push(p, 0.42); const f = Field.floor(p.x, p.z, p.y), was = this.ground;
    if (p.y <= f.y + (was && v.y <= 0 ? 0.35 : 0)) { if (f.on && f.on.bouncy && v.y <= 0) { p.y = f.y; v.y = 15.5; this.flung = true; this.ground = false; this.coyote = 9; this.sq = 0.4; Snd.play('bounce'); } else { if (!was) { this.sq = clamp(-v.y * 0.018, 0, 0.3); Snd.play('land'); } p.y = f.y; if (v.y < 0) v.y = 0; this.ground = true; this.flung = false; } } else this.ground = false;
    // two heroes never stand inside each other
    const o = G.heroes[1 - this.i], ox = p.x - o.p.x, oz = p.z - o.p.z, d = hyp(ox, oz); if (d < 0.95 && Math.abs(p.y - o.p.y) < 1) { const k = (0.95 - d) * 0.5; p.x += (d ? ox / d : 1) * k; p.z += (d ? oz / d : 0) * k; }
    this.speed = hyp(v.x, v.z); if (this.ground && this.speed > 2) { const s = Math.floor(this.ph / PI); this.ph += this.speed * dt * 2.3; if (Math.floor(this.ph / PI) !== s) Snd.play('step'); }
  }
  pose(dt) {
    const m = this.m, p = this.p, t = this.t, run = this.ground ? clamp(this.speed / RUN, 0, 1.2) : 0, sw = Math.sin(this.ph) * run; this.sq = damp(this.sq, 0, 9, dt); m.root.position.copy(p); m.root.rotation.set(0, this.yaw, 0); let sy = 1 - this.sq + Math.sin(t * 2.6) * 0.012, rx = run * 0.1, ry = 0;
    m.legs.forEach((l, i) => { l.rotation.x = this.ground ? sw * (i === 0 || i === 3 ? 0.9 : -0.9) : i % 3 ? -0.6 : 0.8; }); m.arms.forEach((a, i) => { a.rotation.set((i ? sw : -sw) * 0.8, 0, (i ? 1 : -1) * (this.ground ? 0.35 : 1.8)); });
    m.tail.rotation.set(Math.sin(t * 2) * 0.08 - run * 0.25, Math.sin(t * 3.1) * 0.22, 0); const ear = this.ground ? Math.sin(t * 1.7) * 0.05 - run * 0.3 : clamp(-this.v.y * 0.05, -0.5, 0.5); m.ears.forEach((e) => { e.rotation.x = ear; }); if (!this.ground) rx = clamp(-this.v.y * 0.015, -0.2, 0.2);
    if (this.rollT > 0) { rx = (1 - this.rollT / 0.42) * TAU; sy = 0.86; } if (this.dashT > 0) { rx = 0.25; m.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.2 : 1.2; }); } if (this.atkT > 0) ry = TAU * smooth(1 - this.atkT / 0.3); if (this.dizzy > 0) rx = -0.5; if (G.team) { rx = G.team.t * 26; sy = 0.86; }
    const s = this.m.root.scale.x, sx = 1 + (1 - sy) * 0.6; this.piv.position.y = this.mid * sy + (G.team ? 0.2 : 0); m.body.position.y = -this.mid; this.piv.rotation.set(rx, ry, 0); this.piv.scale.set(sx, sy, sx); const bl = t % 3.7 < 0.13 ? 0.1 : 1; m.eyes.forEach((e) => { e.scale.y = bl; }); m.root.visible = !(this.inv > 0 && this.dizzy <= 0 && Math.floor(t * 14) % 2);
    const f = Field.floor(p.x, p.z, p.y).y, h = clamp((p.y - f) / 10, 0, 1); m.shadow.position.set(p.x, f + 0.06, p.z); m.shadow.scale.setScalar(1.3 + h * 0.5); m.shadow.material.opacity = 0.4 - h * 0.12; if (m.tail.userData.halo) m.tail.userData.halo.material.opacity = 0.35;
  }
}
