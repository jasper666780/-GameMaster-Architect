'use strict';
// What makes Mallow and Marsh two halves of one hero: how Marsh looks, what only one of them can do,
// helping each other up, the friend's brain when one person plays, and the TEAM move.
// Marsh is the healed fox-rabbit from the first game, small enough to play, with legs that really run.
function makeMarsh() {
  const root = new T.Group(), body = new T.Group(), all = new T.Group(), F = '#ffc95c', P = '#fff2cf', D = '#ee9f3a', S = [-1, 1], mid = 0.5; root.add(body); body.add(all); all.position.y = -mid; all.scale.setScalar(0.66); const b = new Builder(21); // the body turns around its middle
  b.add('ball', F, 0, 0.75, -0.1, 0.42, 0.42, 0.62, 0.2).add('ball', P, 0, 0.72, 0.25, 0.32, 0.36, 0.34).add('ball', F, 0, 1.32, 0.38, 0.4, 0.37, 0.38).add('ball', P, 0, 1.22, 0.62, 0.2, 0.15, 0.22).add('ico', '#3b2440', 0, 1.27, 0.84, 0.05); for (const s of S) b.add('ico', P, s * 0.3, 1.2, 0.45, 0.15, 0.13, 0.15);
  all.add(b.mesh()); const eyes = S.map((s) => { const e = new T.Group(); e.position.set(s * 0.17, 1.38, 0.7); e.add((s < 0 ? new Builder(2).add('ball', '#59c8ff', 0, 0, 0, 0.095, 0.115, 0.05).add('ball', '#0d2340', 0, -0.005, 0.04, 0.05, 0.07, 0.03).add('ico', '#ffffff', 0.02, 0.04, 0.065, 0.022) : new Builder(2).add('ball', '#1d0f2b', 0, 0, 0, 0.095, 0.115, 0.05).add('octa', '#fff3c2', 0, 0, 0.055, 0.028, 0.055, 0.01).add('octa', '#fff3c2', 0, 0, 0.055, 0.055, 0.024, 0.01)).mesh(MAT.glow, false)); all.add(e); return e; });
  const ears = S.map((s) => { const e = new T.Group(); e.position.set(s * 0.18, 1.58, 0.3); e.rotation.z = -s * 0.22; e.add(new Builder(3).add('ball', F, 0, 0.42, -0.04, 0.12, 0.5, 0.09, -0.1).add('ico', '#ffb0b8', 0, 0.4, 0.035, 0.065, 0.36, 0.05, -0.1).mesh()); all.add(e); return e; });
  const legs = [[-0.2, 0.22], [0.2, 0.22], [-0.24, -0.42], [0.24, -0.42]].map(([x, z]) => { const l = new T.Group(); l.position.set(x, 0.6, z); l.add(new Builder(4).add('taper', F, 0, -0.27, 0, 0.12, 0.6, 0.12).add('ico', D, 0, -0.52, 0.04, 0.13, 0.09, 0.16).mesh()); all.add(l); return l; });
  const tail = new T.Group(); tail.position.set(0, 0.85, -0.62); tail.add(new Builder(4).add('ball', F, 0, 0.15, -0.28, 0.2, 0.22, 0.38, 0.5).add('ball', F, 0, 0.42, -0.6, 0.27, 0.3, 0.38, 0.8).add('ball', P, 0, 0.78, -0.78, 0.2, 0.34, 0.25, 0.4).mesh()); const h = halo(0xffb347, 1.7, 0); h.position.set(0, 0.6, -0.7); tail.add(h); tail.userData.halo = h; all.add(tail);
  let hat = null; const setLook = (k) => { // Marsh borrows the clothes made for Mallow, moved to fit
    if (hat) all.remove(hat); hat = null; if (!k || TAILS[k]) return; const m = makeMallow(), g = new T.Group(); m.setLook(k); const own = [...m.eyes, ...m.ears, ...m.legs, ...m.arms, m.tail], w = m.body.children.find((c) => c.isGroup && !own.includes(c)); if (!w) return; const body_ = ['scarf', 'cape', 'pcape', 'dscarf', 'labcoat', 'wings'].includes(k); g.add(w); g.scale.setScalar(body_ ? 1.6 : 1.55); g.position.set(0, body_ ? 0.62 : 0.8, body_ ? 0.24 : 0.38); hat = g; all.add(g);
  };
  return { root, body, mid, eyes, ears, legs, arms: [], tail, setLook, shadow: blob(0.48) };
}

Object.assign(Player.prototype, {
  extras(scene) {
    this.bub = new T.Mesh(SHARED.round, new T.MeshPhongMaterial({ color: 0x9fe4ff, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.32, depthWrite: false })); this.bub.scale.setScalar(1.15); this.bub.visible = false; scene.add(this.bub);
    this.stars = new T.Group(); for (let k = 0; k < 3; k++) this.stars.add(one('octa', '#ffd75e', Math.sin(k * TAU / 3) * 0.5, 0, Math.cos(k * TAU / 3) * 0.5, 0.11).mesh(MAT.glow, false)); this.stars.visible = false; scene.add(this.stars);
    if (!this.i) { this.glowM = new T.Mesh(new T.SphereGeometry(1, 18, 10), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); this.glowM.visible = false; scene.add(this.glowM); }
  },
  // ---------- things only one of them can do ----------
  powers(dt, pr, wx, wz, mag) {
    const p = this.p, v = this.v; this.cool = Math.max(0, this.cool - dt); this.cool2 = Math.max(0, this.cool2 - dt); this.paws = Math.max(0, this.paws - dt); if (this.bubT > 0 && (this.bubT -= dt) <= 0) { Snd.play('gone'); Fx.burst(p.x, p.y + 0.6, p.z, { n: 10, c: ['#bdeaff', '#ffffff'] }); }
    if (this.glowR > 0) { this.glowR += dt * 20; if (this.glowR > 9) this.glowR = 0; }
    if (this.dashT > 0) { this.dashT -= dt; Fx.burst(p.x, p.y + 0.5, p.z, { n: 2, c: ['#ffc95c', '#fff2cf'], speed: 1 }); if (this.strike(4)) this.jolt(0.4); if (this.dashT <= 0) this.rush = null; }
    if (this.held || this.vine) return;
    if (pr.glow && this.cool <= 0) {
      if (this.i) { this.cool = 1.6; this.dashT = 0.3; this.struck = new Set(); if (mag > 0.1) this.yaw = Math.atan2(wx, wz); this.rush = { x: Math.sin(this.yaw), z: Math.cos(this.yaw), v: 21 }; this.belly = 0; this.rollT = 0; Snd.play('zap'); } // Dash
      else { // Glow: a big burst of light. It pushes everything back, puts out fires, and shows where the coins are
        this.cool = 3; this.glowR = 0.1; Snd.play('pulse'); this.jolt(0.3); Fx.burst(p.x, p.y + 0.8, p.z, { n: 40, c: ['#ffd75e', '#fff3c2', '#ffffff'], speed: 11, up: 3, g: 1, life: 1 }); this.strike(5);
        for (const s of [...G.shots]) if (hyp(s.m.position.x - p.x, s.m.position.z - p.z) < 7) { Fx.burst(s.m.position.x, s.m.position.y, s.m.position.z, { n: 8, c: '#ffd75e' }); s.remove(); } for (const c of Coin.fixed) if (!G.save.gotSet.has(c.i) && hyp(c.x - p.x, c.z - p.z) < 40) Fx.burst(c.x, c.y + 0.4, c.z, { n: 3, c: ['#ffd75e', '#ffffff'], up: 9, speed: 0.4, g: 3, life: 1.6, size: 0.3 });
      }
    }
    if (pr.gift && G.save.done.gifts && this.cool2 <= 0) { if (this.i) { this.cool2 = 8; this.paws = 4; Snd.play('burst'); } else { this.cool2 = 4; this.bubT = 1.5; v.y = 0; Snd.play('bubble'); } }
    if (this.paws > 0 && this.speed > 1 && Math.random() < 0.5) Fx.burst(p.x, p.y + 0.15, p.z, { n: 1, c: ['#ff8a2a', '#ffd24a'], speed: 1, up: 2, size: 0.2 });
  },
  look(dt) {
    const p = this.p; this.bub.visible = this.bubT > 0 && !this.hidden; this.bub.position.set(p.x, p.y + 0.6, p.z); this.stars.visible = this.dead && !this.hidden; if (this.dead) { this.stars.position.set(p.x, p.y + 1.2, p.z); this.stars.rotation.y = this.t * 4; }
    if (this.glowM) { const on = this.glowR > 0; this.glowM.visible = on; if (on) { this.glowM.position.set(p.x, p.y + 0.8, p.z); this.glowM.scale.setScalar(this.glowR); this.glowM.material.opacity = 0.4 * (1 - this.glowR / 9); } }
  },
  // ---------- falling over, and helping each other up ----------
  fall() { this.dead = true; this.downT = 0; this.up = 0; this.rush = null; this.dashT = this.rollT = this.atkT = this.paws = this.bubT = this.belly = this.hot = 0; this.vine = null; Snd.play('lose'); G.fell(this); },
  rise(hp = 50) { this.dead = false; this.hp = Math.min(this.max, hp); this.inv = 2; this.up = 0; Snd.play('free'); Fx.burst(this.p.x, this.p.y + 0.6, this.p.z, { n: 16, c: ['#ffd75e', '#ffffff'], up: 5 }); },
  lie(dt) {
    const p = this.p, o = G.heroes[1 - this.i], fight = G.boss.active || G.gang; this.speed = 0; this.v.x = this.v.z = 0; const f = W.floor(p.x, p.z, p.y + 0.3); this.v.y -= GRAV * dt; p.y = Math.max(p.y + this.v.y * dt, f.y > VOID ? f.y : p.y - 1); if (p.y <= f.y) this.v.y = 0; this.ground = true; const l = W.lavaAt(p.x, p.z); if ((l && p.y < l.y - 0.1) || p.y < W.deep(this.safe)) { Object.assign(p, this.safe); this.v.y = 0; } if (G.busy()) return;
    this.downT += dt; const by = !o.dead && hyp(o.p.x - p.x, o.p.z - p.z) < 1.9 && Math.abs(o.p.y - p.y) < 2; this.up = clamp(this.up + (by ? dt / 1.5 : -dt), 0, 1); if (this.up >= 1 || (this.downT > (fight ? 14 : 5) && !o.dead)) this.rise(this.up >= 1 ? 50 : 35);
  },
  burn() { // lava: ouch, up, and back to where it was safe
    if (this.hot > 0) return; Snd.play('hiss'); Fx.burst(this.p.x, this.p.y + 0.3, this.p.z, { n: 14, c: ['#ff8a2a', '#ffd24a', '#5b5068'], speed: 4, up: 6 }); this.rush = null; this.dashT = this.belly = 0; if (!this.ai) this.hurt(10, this.p.x, this.p.z, true); if (this.dead) return; this.v = { x: 0, y: 9, z: 0 }; this.ground = false; this.hot = 0.55;
  },
  back() { const p = this.p, s = this.safe; this.hot = 0; Fx.burst(p.x, p.y + 0.5, p.z, { n: 10, c: '#ffffff' }); Object.assign(p, s); p.y += 0.3; this.v = { x: 0, y: 0, z: 0 }; this.inv = Math.max(this.inv, 1); this.ground = false; Fx.burst(p.x, p.y + 0.5, p.z, { n: 10, c: '#ffffff' }); Snd.play('poof'); },
  // ---------- the friend's own brain, when one person plays ----------
  think(dt) {
    const I = this.hand, L = G.heroes[G.me], p = this.p, v = this.v, d = hyp(L.p.x - p.x, L.p.z - p.z); I.pressed = {}; I.held = {}; I.world = { x: 0, z: 0 }; this.think2 = (this.think2 || 0) - dt; if (this.dead || G.busy()) return;
    if (this.vine) { I.world = { x: -this.vine.nx, z: -this.vine.nz }; return; }
    let foe = null, fd = 6.5; for (const e of G.enemies) { const q = hyp(e.p.x - p.x, e.p.z - p.z); if (e.alive && q < fd && Math.abs(e.p.y - p.y) < 2 && !e.lazy) { fd = q; foe = e; } } const big = G.boss.active && G.boss.open && G.boss.open(this); if (big) foe = big;
    let tx = L.p.x, tz = L.p.z, stop = 2.4, go = !this.wait; if (L.dead) { stop = 1.1; go = true; } else if (foe && go && (d < 12 || big)) { tx = foe.p.x; tz = foe.p.z; stop = foe.r + 0.9; if (hyp(tx - p.x, tz - p.z) < foe.r + 1.5 && this.think2 <= 0) { I.pressed.attack = true; this.think2 = 0.85; } }
    let dx = tx - p.x, dz = tz - p.z; const q = hyp(dx, dz) || 1; let k = go && q > stop ? clamp((q - stop) / 1.5 + 0.35, 0, 1) : 0; dx /= q; dz /= q;
    if (!this.wait) for (const w of G.dangers()) { const ax = p.x - w.x, az = p.z - w.z, a = hyp(ax, az) || 0.1; if (a < w.r + 0.6) { dx = ax / a; dz = az / a; k = 1; } } if (G.boss.active && G.boss.wave && G.boss.wave(p) && this.ground) I.pressed.jump = true;
    const l = W.lavaAt(p.x + dx * k * 1.6, p.z + dz * k * 1.6); if (l && !(l.solid && l.left > 1)) k = 0; if (k && edgeDist(p.x + dx * 1.3, p.z + dz * 1.3) < 0.6 && edgeDist(p.x, p.z) > 0 && this.ground && !this.on) k = 0; // never walks into lava, or off the edge
    if (!this.wait && this.ground && k > 0.2 && (this.speed < 2 || L.p.y > p.y + 1) && this.think2 <= 0) { I.pressed.jump = true; this.think2 = 0.7; } if (!this.ground && v.y > 0) I.held.jump = true; I.world = { x: dx * k, z: dz * k };
    this.stuck = !this.wait && !L.dead && (L.ground || L.vine) && (d > 15 || (d > 3.6 && this.speed < 1.5) || L.p.y - p.y > 2.2 || p.y - L.p.y > 2.6) && !(foe && d < 13) ? this.stuck + dt : 0; if (this.stuck > (d > 15 ? 0.8 : 1.6) && L.ground && !W.lavaAt(L.p.x, L.p.z)) this.jumpTo(L);
  },
  jumpTo(L) { // appear next to somebody
    const c = L.cam.yaw, p = this.p; Fx.burst(p.x, p.y + 0.5, p.z, { n: 12, c: ['#ffffff', '#ffd75e'] }); let at = L.p; for (const s of [-1, 1]) { const x = L.p.x + Math.cos(c) * 1.4 * s, z = L.p.z - Math.sin(c) * 1.4 * s, f = W.floor(x, z, L.p.y + 0.3); if ((edgeDist(x, z) > 0.6 || f.on) && Math.abs(f.y - L.p.y) < 1 && !W.lavaAt(x, z) && !W.blocked(x, f.y + 0.8, z)) { at = { x, y: f.y, z }; break; } } this.place(at.x, at.y + 0.1, at.z); this.held = null; Fx.burst(p.x, p.y + 0.5, p.z, { n: 12, c: ['#ffffff', '#ffd75e'] }); Snd.play('poof');
  },
});

// ---------- TEAM: stand close, both press the button, and fly at something as one big marshmallow ----------
const Team = {
  cool: 0, can: false,
  aim() { // what the ball would fly at: big things first
    const [a, b] = G.heroes, x = (a.p.x + b.p.x) / 2, z = (a.p.z + b.p.z) / 2, y = Math.max(a.p.y, b.p.y); for (const t of W.hits) if (t.team && !t.off && hyp(t.p.x - x, t.p.z - z) < 11 && Math.abs(t.p.y - y) < 4) return t; const w = G.boss.active && G.boss.plugAt && G.boss.plugAt(x, z); if (w) return w;
    let best = null, m = 8; for (const e of G.enemies) { const d = hyp(e.p.x - x, e.p.z - z); if (e.alive && d < m && Math.abs(e.p.y - y) < 3) { m = d; best = e; } } return best;
  },
  update(dt) {
    const [a, b] = G.heroes, solo = G.sit === 'solo', me = G.heroes[G.me], o = G.heroes[1 - G.me], d = hyp(a.p.x - b.p.x, a.p.y - b.p.y, a.p.z - b.p.z); this.cool = Math.max(0, this.cool - dt); this.can = !G.team && !this.cool && !G.busy() && !a.dead && !b.dead && !a.held && !b.held && !!G.save.done.burr && (solo ? d < 16 && !o.wait : d < 6.5); this.to = this.can ? this.aim() : null;
    if (solo && G.t - me.teamAt < 0.3) o.teamAt = me.teamAt; if (this.can && G.t - a.teamAt < 1.6 && G.t - b.teamAt < 1.6) { const to = this.to; a.teamAt = b.teamAt = -9; if (to) { G.team = { t: 0, from: [{ ...a.p }, { ...b.p }], mid: { x: (a.p.x + b.p.x) / 2, y: Math.max(a.p.y, b.p.y), z: (a.p.z + b.p.z) / 2 }, to, end: { x: to.p.x, y: to.p.y + (to.top || 0), z: to.p.z } }; Snd.play('whoosh'); for (const h of G.heroes) { h.rollT = h.dashT = h.atkT = h.bubT = h.belly = h.hot = h.chg = 0; h.rush = null; h.vine = null; } } }
    const m = G.team; if (!m) return; m.t += dt; if (m.to.alive && m.t < 0.9) Object.assign(m.end, m.to.p); const u = clamp(m.t / 0.75, 0, 1), w = clamp((m.t - 0.75) / 0.3, 0, 1), top = Math.max(m.mid.y, m.end.y) + 6.5;
    G.heroes.forEach((h, i) => { const s = (i ? -1 : 1) * 0.35, j = smooth(u * 1.4), k = smooth(u) * 0.55 + w * 0.45; h.p.x = lerp(lerp(m.from[i].x, m.mid.x + s, j), m.end.x + s, k); h.p.y = w > 0 ? lerp(top, m.end.y, w * w) : lerp(m.from[i].y, top, Math.sin(u * PI / 2)); h.p.z = lerp(lerp(m.from[i].z, m.mid.z, j), m.end.z, k); h.speed = 0; h.ground = false; }); Fx.burst(a.p.x, a.p.y, a.p.z, { n: 2, c: ['#ff9fa8', '#ffc531', '#fff5e1'], speed: 2 });
    if (w < 1) return; const e = m.end; G.team = null; this.cool = m.to.alive ? 5 : 1.5; Snd.play('slam'); G.shake(0.8); Fx.burst(e.x, e.y + 0.4, e.z, { n: 40, c: ['#ff9fa8', '#ffc531', '#ffffff'], speed: 9, up: 6 }); for (const h of G.heroes) { const s = h.i ? 1 : -1, c = h.cam.yaw; h.v = { x: Math.cos(c) * 5 * s, y: 7, z: -Math.sin(c) * 5 * s }; h.sq = 0.3; h.inv = 0.9; h.jumping = false; }
    if (m.to.smash) m.to.smash(); for (const q of G.enemies) if (q.alive && hyp(q.p.x - e.x, q.p.z - e.z) < 3.4 + q.r && Math.abs(q.p.y - e.y) < 3) q.hit(60 * (1 + G.save.atk * 0.3), 6, G.heroes[1]);
  },
};
