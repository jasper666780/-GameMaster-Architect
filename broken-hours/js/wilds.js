'use strict';
// World 2, the Lost Wilds: Fern Landing, Treetop Nests, Sunken Lagoon, a lava cave and the volcano arena.
// It is built far to the east (x = 1200) and only when you first arrive. Numbers below are measured from Fern Landing.
const WX = 1200, PLAY_SPLIT = 900;
const W_CIRCLES = [[0, 0, 42, 0], [-10, -100, 40, 2], [30, -196, 44, 1], [-70, -36, 16, 1], [260, 0, 27, 0]];
const W_CAPS = [[0, -32, -8, -70, 10], [-2, -130, 20, -162, 10], [-30, -14, -62, -32, 7]];
const W_PATH = [[0, 30, 0, -32], [0, -32, -8, -70], [-8, -70, -3, -88], [-3, -88, 2, -112], [2, -112, 0, -130], [0, -130, 20, -162], [20, -162, 21, -172], [-4, -8, -30, -14], [-30, -14, -62, -34]];
const LAGOON = { x: WX + 34, z: -202, r: 21, y: 0.4, deep: 10 };
const CRATER = { x: WX + 260, z: 0, r: 18 };
const POOLS2 = [0, 1, 2].map((i) => ({ x: CRATER.x + Math.sin(i * TAU / 3 + 0.5) * 9.5, z: CRATER.z + Math.cos(i * TAU / 3 + 0.5) * 9.5, r: 3.2, y: -0.25, deep: 3.6 }));
const FERNS = [[16, 11, 1.2, 1.9, true], [17, 5, 4.6, 2.7], [17, -8, 4.4, 2.7], [6, -20, 10.4, 2.9]]; // x, z, height, radius, bouncy
const HEAD = { x: WX - 7, z: -16, y: 9.5, r: 2.3 };
const NEST = { x: WX - 10, z: -104, y: 17, r: 5 };
const SIDE_NESTS = [[-30, -98, 12, 3.4], [13, -106, 13, 3.4]];
const EGGS = [[-27, 2, -120], [-30, 12, -98], [13, 13, -106]];
const RINGS = [[28, -2.2, -191], [24, -4.5, -200], [24.5, -5.5, -209]];
const SUNK = { x: WX + 34, y: -6.9, z: -208 };
const CAVE = { x: WX - 68, z: -36 };
const SLIDE = [[-7, 9.6, -16], [-9.5, 9.3, -13], [-12.5, 8.3, -9], [-16, 6.9, -4], [-20, 6.5, 1], [-24.5, 4.8, 6], [-28, 2.4, 10.5], [-31, 0.3, 14]];
const LIGHTS2 = [{ x: WX - 32.5, y: 1.4, z: 16 }, { x: NEST.x, y: NEST.y + 1.4, z: NEST.z }, { x: SUNK.x, y: SUNK.y, z: SUNK.z }];

const wPath = (x, z) => { let m = 1e9; for (const p of W_PATH) m = Math.min(m, segDist(x, z, ...p)); return m; };
const wEdge = (x, z) => { let m = -1e9; for (const [a, b, r] of W_CIRCLES) m = Math.max(m, r - hyp(x - a, z - b)); for (const [a, b, c, d, r] of W_CAPS) m = Math.max(m, r - segDist(x, z, a, b, c, d)); return m + noise(x * 0.16 + 50, z * 0.16) * 1.6 - 1; };
function wLand(x, z) {
  let s = 0, w = 0, near = 1e9; for (const [a, b, r, h] of W_CIRCLES) { const d = hyp(x - a, z - b), k = Math.max(0, r + 16 - d) ** 2; s += k * h; w += k; near = Math.min(near, d); }
  let y = w ? s / w : 0; y += (noise(x * 0.08, z * 0.08) * 1.5 + noise(x * 0.21, z * 0.21) * 0.4) * smooth((near - 30) / 9) * smooth((wPath(x, z) - 3) / 5);
  const g = x + WX; for (const p of [LAGOON, ...POOLS2]) { const d = hyp(g - p.x, z - p.z); if (d < p.r + 1) y -= p.deep * smooth((p.r + 0.4 - d) / (p === LAGOON ? 7 : 1.5)); } return y;
}

// ---------- characters ----------
Object.assign(CAST, {
  dottie: { name: 'Dottie' },
  grizzle: { name: 'Grizzle', c: '#7d9a55', c2: '#e6dba0', spikes: '#c9542f', brow: '#4d6333', apron: '#8a5a3a', tail: 1, s: 1.15 },
  skit: { name: 'Skit', c: '#f08a5d', c2: '#ffe6bf', beak: '#ffcf4a', crest: '#d9483b', bigw: 1, s: 0.8 },
  skoot: { name: 'Skoot', c: '#5fb7d6', c2: '#e2f6ff', beak: '#ffcf4a', crest: '#3473b0', bigw: 1, s: 0.72 },
});
Object.assign(FREED, {
  stomper: { c: '#8fb4dc', c2: '#f2ecd8', horns: 1, frill: '#5f86bd', tail: 1, s: 0.95 },
  swooper: { c: '#c98fe0', c2: '#fbeaff', beak: '#ffcf4a', crest: '#8d4fb5', bigw: 1, s: 0.8 },
  snapper: { c: '#7cc77e', c2: '#f4f2b8', bill: '#5fae66', tail: 1, s: 0.85 },
});
TAILS.lava = ['#ff6a2b', '#ffd34f'];
const critter0 = makeCritter;
makeCritter = function (o) { // the dinosaur parts
  const m = critter0(o), b = new Builder(17), S = [-1, 1], hy = o.tall ? 0.98 : 0.86;
  if (o.crest) b.add('spike', o.crest, 0, hy + 0.3, -0.3, 0.1, 0.55, 0.06, -1.0);
  if (o.horns) { for (const s of S) b.add('cone', '#fff3d6', s * 0.17, hy + 0.32, 0.2, 0.07, 0.36, 0.07, 0.5); b.add('cone', '#fff3d6', 0, hy + 0.02, 0.48, 0.06, 0.2, 0.06, 1.1); }
  if (o.frill) b.add('drum', o.frill, 0, hy + 0.14, -0.2, 0.52, 0.09, 0.5, 1.2);
  if (b.p.length) m.body.add(b.mesh());
  if (o.bigw) m.wings.push(...S.map((s) => { const w = new T.Group(); w.position.set(s * 0.34, 0.62, -0.05); w.add(new Builder(3).add('leaf', o.c, s * 0.42, -0.02, 0, 0.5, 0.05, 0.27, 0, 0, s * -0.1).add('leaf', o.c2, s * 0.36, -0.07, 0.03, 0.34, 0.04, 0.17, 0, 0, s * -0.1).mesh()); m.body.add(w); return w; }));
  return m;
};
const murk0 = makeMurk;
makeMurk = function (kind) {
  if (!['stomper', 'swooper', 'snapper'].includes(kind)) return murk0(kind);
  const root = new T.Group(), body = new T.Group(); root.add(body); const parts = {}, S = [-1, 1];
  const g = (n, x, y, z, sx, sy, sz, p = body) => { const m = new T.Mesh(SHARED[n], MAT.goo); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; p.add(m); return m; };
  const eyes = (y, z, sp, s) => { const b = new Builder(1); for (const k of S) b.add('ball', '#e9d2ff', k * sp, y, z, 0.13 * s, 0.17 * s, 0.07 * s, 0, 0, k * 0.25, 0).add('ball', '#8a2be0', k * sp * 0.9, y - 0.01, z + 0.055 * s, 0.06 * s, 0.09 * s, 0.04 * s, 0, 0, 0, 0); body.add(b.mesh(MAT.glow, false)); };
  if (kind === 'stomper') { g('round', 0, 0.85, -0.25, 0.85, 0.75, 1.1); g('round', 0, 1.0, 0.85, 0.62, 0.58, 0.6); g('round', 0, 1.35, 0.5, 1.0, 0.8, 0.2); for (const s of S) for (const z of [-0.8, 0.35]) g('ball', s * 0.5, 0.28, z, 0.26, 0.34, 0.26); body.add(new Builder(4).add('cone', '#f3e6c4', -0.34, 1.6, 1.15, 0.13, 0.8, 0.13, 0.95).add('cone', '#f3e6c4', 0.34, 1.6, 1.15, 0.13, 0.8, 0.13, 0.95).add('cone', '#f3e6c4', 0, 1.05, 1.5, 0.1, 0.4, 0.1, 1.2).mesh()); eyes(1.15, 1.36, 0.26, 1.1); }
  if (kind === 'swooper') { g('round', 0, 0.6, 0, 0.5, 0.45, 0.7); g('round', 0, 0.85, 0.6, 0.36, 0.34, 0.4); body.add(new Builder(4).add('spike', '#c79be8', 0, 0.76, 1.15, 0.13, 0.7, 0.1, PI / 2).add('spike', '#6a3a90', 0, 1.2, 0.2, 0.1, 0.6, 0.08, -1).mesh()); parts.wings = S.map((s) => { const w = new T.Group(); w.position.set(s * 0.35, 0.75, 0); g('ball', s * 0.95, 0, 0, 1.0, 0.09, 0.45, w); body.add(w); return w; }); eyes(0.98, 0.94, 0.19, 0.9); }
  if (kind === 'snapper') { g('round', 0, 0.45, -0.4, 0.75, 0.45, 1.15); g('round', 0, 0.45, 0.95, 0.42, 0.24, 0.85); parts.jaw = g('round', 0, 0.68, 0.95, 0.4, 0.16, 0.8); for (const s of S) g('ball', s * 0.28, 0.92, 0.2, 0.2, 0.22, 0.2); const t = new Builder(5); for (const s of S) for (let i = 0; i < 4; i++) t.add('spike', '#eadcf7', s * 0.3, 0.55, 0.65 + i * 0.26, 0.06, 0.18, 0.06); body.add(t.mesh()); eyes(0.98, 0.36, 0.28, 1.1); }
  root.add(blob(0.95)); root.children[1].position.y = 0.04; return { root, body, parts };
};

class Beast extends Enemy { // the three new Murk animals
  constructor(scene, kind, x, z, o = {}) { super(scene, kind, x, z, o); this.max = this.hp = { stomper: 70, swooper: 46, snapper: 56 }[kind]; this.r = { stomper: 1, swooper: 0.8, snapper: 0.9 }[kind]; this.up = 4.6; if (kind === 'swooper') { this.mark = new T.Mesh(new T.RingGeometry(0.85, 1.15, 22), new T.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide })); this.mark.rotation.x = -PI / 2; this.mark.visible = false; scene.add(this.mark); } }
  hit(d, k, pl) { if (this.kind === 'stomper' && this.st !== 'dizzy' && this.alive) { if (k < 2) G.ui.pop('Tough skin! Let it charge into a tree'); d *= 0.4; } return super.hit(d, k, pl); }
  free(q) { if (this.mark) this.mark.visible = false; if (this.kind === 'swooper') this.p.y = landHeight(this.p.x, this.p.z); super.free(q); }
  gone() { super.gone(); if (this.mark) this.scene.remove(this.mark); }
  update(dt) {
    const Pl = G.player, P = Pl.p, p = this.p, dx = P.x - p.x, dz = P.z - p.z, d = hyp(dx, dz) || 0.01; if (!this.alive || d > 70) { if (this.mark) this.mark.visible = false; return super.update(dt); }
    this.m.root.visible = true; this.t += dt; this.flash -= dt; this.bar -= dt; this.trail = damp(this.trail, this.hp / this.max, 2.2, dt); const go = (s) => { this.st = s; this.t = 0; }, face = (k = 6) => { this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * k); }, calm = !G.busy() && !Pl.dead, S = this.st, b = this.m.body; let vx = 0, vz = 0, tilt = 0, sq = 0;
    this.kx = damp(this.kx, 0, 7, dt); this.kz = damp(this.kz, 0, 7, dt); const back = () => { const hx = this.home.x - p.x, hz = this.home.z - p.z, h = hyp(hx, hz); if (h > 1.5) { this.yaw = turn(this.yaw, Math.atan2(hx, hz), dt * 4); vx = hx / h * 2; vz = hz / h * 2; } };
    if (this.kind === 'stomper') {
      const see = calm && d < 14 && Math.abs(P.y - p.y) < 3; if (S === 'idle') { if (see) { face(); if (this.t > 1) { go('wind'); Snd.play('slam'); } } else back(); }
      else if (S === 'wind') { if (this.t < 0.75) face(8); sq = Math.sin(this.t * 26) * 0.4; if (this.t > 1) { this.v = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; go('lunge'); } }
      else if (S === 'lunge') { vx = this.v.x * 11.5; vz = this.v.z * 11.5; tilt = 0.18; if (d < 1.7 && Math.abs(P.y - p.y) < 1.4) Pl.hurt(15, p.x, p.z); const ahead = W.solids.some((s) => !s.off && s.y1 > p.y + 1 && s.y0 < p.y + 1 && W.inside(s, p.x + this.v.x * 1.1, p.z + this.v.z * 1.1, 0.35)); if (ahead) { go('dizzy'); G.cam.shake = 0.5; Snd.play('slam'); G.ui.pop('It’s stuck! Attack now'); Fx.burst(p.x + this.v.x, p.y + 1.6, p.z + this.v.z, { n: 18, c: ['#8fd04f', '#c98a5a'], speed: 5 }); vx = vz = 0; } else if (this.t > 1.5) go('rest'); }
      else if (S === 'rest' && this.t > 1.2) go('idle'); else if (S === 'dizzy') { b.rotation.z = Math.sin(this.t * 10) * 0.15; if (this.t > 3.4) go('idle'); }
      const nx = p.x + (vx + this.kx) * dt, nz = p.z + (vz + this.kz) * dt; if (edgeDist(nx, nz) > 2 && !W.waterAt(nx, nz) && hyp(nx - this.home.x, nz - this.home.z) < 20) { p.x = nx; p.z = nz; W.push(p, 0.8, 1.5); p.y = landHeight(p.x, p.z); } else if (S === 'lunge') go('rest');
      if (S !== 'dizzy') b.rotation.z = 0;
    } else if (this.kind === 'swooper') {
      const gy = this.o.y ?? landHeight(p.x, p.z); if (S === 'idle') { this.up = damp(this.up, 4.6, 2.5, dt); const a = G.t * 0.7 + this.home.x, hx = this.home.x + Math.cos(a) * 4 - p.x, hz = this.home.z + Math.sin(a) * 4 - p.z; vx = hx * 1.2; vz = hz * 1.2; this.yaw = turn(this.yaw, calm && d < 14 ? Math.atan2(dx, dz) : Math.atan2(vx, vz), dt * 4); if (calm && d < 13 && this.t > 2 && Math.abs(P.y - gy) < 4) { go('wind'); Snd.play('grab'); } }
      else if (S === 'wind') { face(9); this.up = damp(this.up, 5.4, 6, dt); if (this.t < 0.6) this.to = { x: P.x + Pl.v.x * 0.25, z: P.z + Pl.v.z * 0.25, y: W.floor(P.x, P.z, P.y + 0.4).y }; if (this.to.y < -50) this.to.y = P.y; this.mark.visible = true; this.mark.position.set(this.to.x, this.to.y + 0.08, this.to.z); if (this.t > 1) { this.from = { x: p.x, z: p.z, h: gy + this.up }; go('lunge'); Snd.play('swipe'); } }
      else if (S === 'lunge') { const k = Math.min(1, this.t / 0.42), y = lerp(this.from.h, this.to.y, k); p.x = lerp(this.from.x, this.to.x, k); p.z = lerp(this.from.z, this.to.z, k); this.up = y - gy; tilt = 0.8; if (hyp(P.x - p.x, P.z - p.z) < 1.35 && Math.abs(P.y - y) < 1.5) Pl.hurt(13, p.x, p.z); if (k >= 1) { this.mark.visible = false; go('rest'); Fx.burst(p.x, y + 0.2, p.z, { n: 12, c: '#fff1d6' }); } }
      else if (S === 'rest') { this.up = damp(this.up, this.to.y - gy, 9, dt); sq = 0.5; if (this.t > 2) go('idle'); }
      if (S !== 'lunge') { p.x += (vx + this.kx) * dt; p.z += (vz + this.kz) * dt; } p.y = gy + this.up; const w = Math.sin(this.t * (S === 'idle' || S === 'wind' ? 11 : 2)) * 0.6; this.m.parts.wings.forEach((q, i) => { q.rotation.z = (i ? 1 : -1) * w; }); this.m.root.children[1].visible = false;
    } else {
      const w = this.o.water, see = calm && d < 7.5 && W.roof(P.x, P.z, P.y + 0.8, P.y + 9) > 1e8 && P.y < w.y + 1.4 && hyp(P.x - w.x, P.z - w.z) < w.r + 2.5, deep = clamp(P.y + 0.5, landHeight(p.x, p.z) + 0.3, w.y - 0.75); let ty = w.y - 0.95;
      if (S === 'idle') { if (see) { face(4); ty = Math.min(ty, deep); if (this.t > 1.2) { go('wind'); Snd.play('splash'); } } else { back(); this.yaw += dt * 0.3; } } else if (S === 'wind') { face(5); ty = Math.min(w.y - 0.55, deep + 0.4); sq = this.t; if (this.t > 0.85) { const l = hyp(d, P.y - p.y) || 1; this.v = { x: dx / l, z: dz / l, y: (P.y - p.y) / l }; go('lunge'); Snd.play('spit'); } }
      else if (S === 'lunge') { vx = this.v.x * 10; vz = this.v.z * 10; ty = p.y + this.v.y * 10 * dt * 8; if (d < 1.6 && Math.abs(P.y - p.y) < 1.4) Pl.hurt(13, p.x, p.z); if (this.t > 0.55) go('rest'); } else if (S === 'rest' && this.t > 1.9) go('idle');
      const nx = p.x + (vx + this.kx) * dt, nz = p.z + (vz + this.kz) * dt; if (hyp(nx - w.x, nz - w.z) < w.r - 2.2) { p.x = nx; p.z = nz; W.push(p, 0.7, 1); } p.y = damp(p.y, clamp(ty, landHeight(p.x, p.z) + 0.2, w.y - 0.4), 5, dt); this.m.parts.jaw.rotation.x = S === 'wind' || S === 'lunge' ? -0.5 : 0; this.m.root.children[1].visible = false;
    }
    b.scale.set(1 + sq * 0.12, 1 - sq * 0.12, 1 + sq * 0.12); if (this.flash > 0) b.scale.multiplyScalar(1.18); b.rotation.x = tilt; this.m.root.position.set(p.x, p.y, p.z); this.m.root.rotation.y = this.yaw;
  }
}

// ---------- the land ----------
class Wilds extends World {
  build() { this.waters = [LAGOON, ...POOLS2]; this.airs = []; this.bubbles = []; this.bouncers = []; this.terrain(); this.fernLanding(); this.nests(); this.lagoon(); this.cave(); this.crater(); this.scatter(); this.snowPeek(); }
  terrain() {
    const cols = (a) => a.map((c) => new T.Color(c)), [g1, g2, sand, sand2, cliff, cliff2, n1, n2, beach, deep, ash, ash2] = cols(['#4fae4c', '#86cc4e', '#eebf7e', '#f8d79a', '#a0633f', '#6f4038', '#3f9d62', '#74c069', '#f6e0a4', '#3fa6a0', '#5b4552', '#745562']);
    const paint = (x, y, z, e, C) => { const X = x - WX, k = hash2(Math.floor(X * 7), Math.floor(z * 7)), n = noise(X * 0.12, z * 0.12) * 0.5 + 0.5, pd = wPath(X, z); C.copy(g1).lerp(g2, n * 0.7 + k * 0.3); C.lerp(k > 0.5 ? n1 : n2, smooth((52 - hyp(X + 10, z + 100)) / 22) * 0.8); const l = hyp(x - LAGOON.x, z - LAGOON.z); if (l < LAGOON.r + 4) C.lerp(beach, smooth((LAGOON.r + 5 - l) / 4)); if (y < -1 && l < LAGOON.r) C.lerp(deep, 0.35 + k * 0.2); if (hyp(X + 70, z + 36) < 17) C.lerp(ash2, 0.6); if (X > 200) C.copy(ash).lerp(ash2, k); else if (pd < 2.6) C.copy(sand).lerp(sand2, k); if (e < -1) C.copy(cliff).lerp(cliff2, clamp(-e / 9, 0, 1) * 0.8 + k * 0.2); };
    for (const [a, b, c, d] of [[-52, 0, -64, 48], [0, 50, -64, 48], [-92, -52, -58, -14], [-56, -8, -146, -64], [-8, 36, -146, -64], [-20, 32, -246, -146], [32, 80, -246, -146]]) this.grid(WX + a, WX + b, c, d, 2.4, paint); for (const [a, b] of [[226, 260], [260, 294]]) this.grid(WX + a, WX + b, -34, 34, 1.4, paint);
    const w = new T.MeshLambertMaterial({ color: 0x43c4d8, transparent: true, opacity: 0.62, flatShading: true, side: T.DoubleSide, depthWrite: false }); const w2 = w.clone(); w2.emissive.set(0x1a7f9a); w2.opacity = 0.8; this.pools = this.waters.map((p) => { const m = new T.Mesh(new T.CircleGeometry(p.r + (p === LAGOON ? 0.5 : 0), 26), p === LAGOON ? w : w2); m.rotation.x = -PI / 2; m.position.set(p.x, p.y, p.z); m.renderOrder = 2; this.scene.add(m); return m; });
  }
  palm(x, z, s) { const gx = x + WX, y = landHeight(gx, z), b = this.b(gx, z), r = this.rand, h = s * 4.2, lx = (r() - 0.5) * 0.8; for (let i = 0; i < 4; i++) b.add('taper', i % 2 ? '#8f6540' : '#a87a4c', gx + lx * i / 3, y + h * (i + 0.5) / 4, z, 0.3 * s, h / 3.6, 0.3 * s); b.sway = 0.7; for (let i = 0; i < 7; i++) { const a = i * 0.9 + r(); b.add('leaf', ['#4fae4c', '#7cc84f', '#a8da56'][i % 3], gx + lx + Math.cos(a) * 1.25 * s, y + h - 0.1 * s, z + Math.sin(a) * 1.25 * s, 1.5 * s, 0.12, 0.42 * s, 0, -a, -0.35, 0.12); } b.sway = 0; b.add('ico', '#7a4d2c', gx + lx, y + h - 0.2, z + 0.25, 0.22).add('ico', '#7a4d2c', gx + lx + 0.25, y + h - 0.25, z, 0.2); this.cyl(gx, z, 0.36 * s, y - 1, y + h, { thin: true }); }
  bush(x, z, s) { const gx = x + WX, y = landHeight(gx, z), b = this.b(gx, z); b.sway = 0.4; for (let i = 0; i < 8; i++) { const a = i * 0.785; b.add('leaf', ['#3f9d56', '#66b94e', '#93d256'][i % 3], gx + Math.cos(a) * 0.7 * s, y + 0.5 * s, z + Math.sin(a) * 0.7 * s, 0.95 * s, 0.09, 0.26 * s, 0, -a, 0.55, 0.12); } b.sway = 0; }
  giantFern(x, z, top, r, bounce) {
    const gx = x + WX, y = landHeight(gx, z), b = this.b(gx, z); b.add('taper', '#6b8f3c', gx, y + top / 2, z, 0.55, top, 0.55, 0, 0, 0, 0.1).add('drum', bounce ? '#ffd45a' : '#8fd755', gx, y + top - 0.14, z, r, 0.28, r, 0, 0, 0, 0.05).add('drum', bounce ? '#ff9a4d' : '#5fb547', gx, y + top - 0.34, z, r * 0.82, 0.2, r * 0.82);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; b.add('leaf', bounce ? ['#ffb545', '#ff8f5c'][i % 2] : ['#66bd4a', '#a5de5f'][i % 2], gx + Math.cos(a) * r, y + top - 0.3, z + Math.sin(a) * r, 0.9, 0.1, 0.34, 0, -a, -0.3, 0.1); } const s = this.cyl(gx, z, r, y + top - 0.4, y + top, { thin: true, bounce: !!bounce }); this.cyl(gx, z, 0.5, y - 1, y + top - 0.5, { thin: true }); if (bounce) this.bouncers.push(s); return s;
  }
  air(x, z, r, y0, y1) { this.airs.push({ x, z, r, y0, y1 }); const y = landHeight(x, z), m = one('ring', '#ffe6a0', 0, 0, 0, r, r, 0.6, PI / 2).mesh(MAT.glow, false); m.position.set(x, Math.max(y, y0) + 0.08, z); this.scene.add(m); const h = halo(0xffdf9a, r * 3, 0.35); h.position.set(x, y0 + 1.5, z); this.scene.add(h); }

  fernLanding() {
    this.fernTops = FERNS.map((f) => this.giantFern(...f)); this.air(WX + 11.5, -14, 2.8, 0, 13.4); const b = this.b(WX - 20, 0), D = '#63bfae', D2 = '#f6e8a6', X = WX;
    // Dottie. Her back is a slide.
    b.add('ball', D, X - 19.5, 4.3, 0, 3.6, 2.6, 4.2, 0, -0.65, 0, 0.05).add('ball', D2, X - 19, 3.7, -0.6, 3.1, 2.2, 3.7, 0, -0.65, 0, 0.04); for (const [x, z] of [[-17.6, -4.2], [-22.6, -1.2], [-16.8, 1.6], [-21.6, 4]]) { b.add('cyl', D, X + x, 1.4, z, 0.85, 3.4, 0.85).add('drum', '#4fa594', X + x, 0.2, z, 1, 0.5, 1); this.cyl(X + x, z, 1, -1, 3.4, { thin: true }); }
    for (let i = 0; i < 10; i++) { const k = i / 9, x = lerp(-16.5, -8, k), z = lerp(-3.6, -15, k), y = lerp(5.6, 8.2, k) + Math.sin(k * PI) * 0.5; b.add('ball', D, X + x, y, z, 1.35 - k * 0.35, 1.25 - k * 0.3, 1.35 - k * 0.35, 0, i, 0, 0.05); if (i % 2) b.add('ico', '#ffcf5a', X + x + 0.7, y + 0.8, z + 0.6, 0.3, 0.1, 0.3); }
    for (let i = 0; i < 9; i++) { const k = i / 8; b.add('ball', D, X + lerp(-22, -30.4, k), lerp(4.6, 0.35, smooth(k)), lerp(3.4, 13, k), 1.7 - k * 1.35, 1.4 - k * 1.1, 1.7 - k * 1.35, 0, i, 0, 0.05); }
    b.add('ball', D, HEAD.x, 8.3, HEAD.z, 1.7, 1.15, 1.9, 0, 0, 0, 0.05).add('ball', D2, HEAD.x, 7.8, HEAD.z + 1.4, 1.25, 0.8, 1.3, 0, 0, 0, 0.04).add('drum', '#8fd755', HEAD.x, HEAD.y - 0.12, HEAD.z, HEAD.r, 0.24, HEAD.r).add('ico', '#ff8d86', HEAD.x - 1.3, 7.9, HEAD.z + 1.4, 0.3, 0.2, 0.2).add('ico', '#ff8d86', HEAD.x + 1.3, 7.9, HEAD.z + 1.4, 0.3, 0.2, 0.2); for (let i = 0; i < 8; i++) { const a = i * 0.785; b.add('ico', ['#ff8fb4', '#ffd34f'][i % 2], HEAD.x + Math.cos(a) * 2.2, HEAD.y, HEAD.z + Math.sin(a) * 2.2, 0.3, 0.2, 0.3); }
    const eye = new Builder(1); for (const s of [-1, 1]) eye.add('ball', '#2a1626', HEAD.x + s * 1.2, 8.7, HEAD.z + 1.25, 0.34, 0.42, 0.24, 0, 0, 0, 0).add('ico', '#ffffff', HEAD.x + s * 1.27, 8.85, HEAD.z + 1.47, 0.11, 0.11, 0.08, 0, 0, 0, 0); this.dottieEyes = eye.mesh(MAT.glow, false); this.scene.add(this.dottieEyes); this.head = this.cyl(HEAD.x, HEAD.z, HEAD.r, HEAD.y - 0.9, HEAD.y, { thin: true }); this.cyl(X - 19.5, 0, 2.9, 2.6, 6.2, { thin: true });
    // light 1 pedestal, Grizzle's shop
    b.add('drum', '#c9b79a', LIGHTS2[0].x, 0.12, LIGHTS2[0].z, 1.8, 0.3, 1.8, 0, 0, 0, 0.1); const s = this.b(X - 12, 21); s.add('rock', '#7c5a4e', X - 12, 0.5, 21, 2, 0.75, 0.9, 0, 0, 0, 0.12).add('box', '#5a4038', X - 12, 1.02, 21, 3.4, 0.16, 1.4); for (const k of [-1, 1]) s.add('taper', '#efe2c4', X - 12 + k * 1.9, 1.6, 21.4, 0.2, 3.2, 0.2, 0, 0, k * 0.12); s.add('leaf', '#4fae4c', X - 12, 3.3, 21.2, 3, 0.22, 1.7).add('leaf', '#8fd755', X - 12, 3.5, 21.2, 2.2, 0.2, 1.3, 0, 0.5).add('ico', '#ff8a3a', X - 13, 1.3, 21, 0.22).add('ico', '#ff5f57', X - 12.4, 1.3, 20.9, 0.2).add('ico', '#ffd34f', X - 11, 1.3, 21, 0.24); this.box(X - 12, 21, 1.8, 0.7, -1, 1.1);
    for (const [i, f] of FERNS.entries()) { this.coin(X + f[0], f[2] + (i ? 0.8 : 3), f[1]); const n = FERNS[i + 1]; if (i && n) for (const k of [0.35, 0.65]) this.coin(X + lerp(f[0], n[0], k), lerp(f[2], n[2], k) + 1.6, lerp(f[1], n[1], k)); } for (const k of [0.3, 0.5, 0.7]) this.coin(X + lerp(6, -7, k), lerp(11.8, 11, k), lerp(-20, -16, k));
    for (let i = 0; i < 8; i++) this.coin(X, 0.7, 16 - i * 5); for (let i = 0; i < 9; i++) this.coin(X - i, landHeight(X - i, -34 - i * 4) + 0.7, -34 - i * 4);
    this.trail = SLIDE.map((p) => new T.Vector3(p[0] + X, p[1], p[2])); this.backPortal = { x: X, y: 0, z: 31 };
  }
  bigTree(x, z, r, base, top, pr) {
    const gx = x + WX, b = this.b(gx, z), h = top - base; b.add('taper', '#8a5a3a', gx, base + h / 2, z, r, h, r, 0, 0, 0, 0.1); for (let i = 0; i < 5; i++) { const a = i * 1.26; b.add('ico', '#744a30', gx + Math.cos(a) * r, base + 0.3, z + Math.sin(a) * r, r * 0.8, 0.8, r * 0.5, 0, -a); } b.sway = 0.25; for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add('ball', ['#3f9d56', '#5cb350', '#8fce55'][i % 3], gx + Math.cos(a) * pr * 0.75, top - 2.3 - (i % 2) * 0.7, z + Math.sin(a) * pr * 0.75, pr * 0.62, pr * 0.34, pr * 0.62, 0, a, 0, 0.1); } b.sway = 0;
    b.add('drum', '#b98a55', gx, top - 0.2, z, pr, 0.4, pr, 0, 0, 0, 0.12).add('drum', '#8a5a3a', gx, top - 0.5, z, pr * 0.85, 0.3, pr * 0.85); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; b.add('box', i % 2 ? '#9c6e42' : '#c59a64', gx + Math.cos(a) * pr, top - 0.05, z + Math.sin(a) * pr, 0.24, 0.3, pr * 0.42, 0.1, -a, 0.12); } this.cyl(gx, z, r * 0.95, base - 1, top - 0.6, { thin: true }); return this.cyl(gx, z, pr, top - 0.6, top, { thin: true });
  }
  nests() {
    this.nestTop = this.bigTree(NEST.x - WX, NEST.z, 2.3, 2, NEST.y, NEST.r); this.sideTops = SIDE_NESTS.map(([x, z, y, r]) => this.bigTree(x, z, 1.4, 2, y, r)); this.air(WX - 10, -94, 3, 2, 21.5); const b = this.b(NEST.x, NEST.z);
    for (let i = 0; i < 18; i++) { const a = i * TAU / 18; b.add('box', ['#d9b277', '#b98a55', '#a5723f'][i % 3], NEST.x + Math.cos(a) * 2.6, NEST.y + 0.14, NEST.z + Math.sin(a) * 2.6, 0.2, 0.22, 1.5, 0.12, -a + 0.2, 0.1); }
    for (let i = 0; i < 6; i++) this.coin(WX - 10, 6 + i * 2.6, -94); for (const [x, z, y] of SIDE_NESTS) { for (let i = 0; i < 3; i++) this.coin(WX + x + Math.cos(i * 2.1) * 2.2, y + 0.7, z + Math.sin(i * 2.1) * 2.2); this.coin(lerp(NEST.x, WX + x, 0.5), y + 5, lerp(NEST.z, z, 0.5)); } for (let i = 0; i < 7; i++) this.coin(WX + i * 3, landHeight(WX + i * 3, -131 - i * 4.8) + 0.7, -131 - i * 4.8);
  }
  lagoon() {
    const X = WX, S1 = '#c9bd92', S2 = '#a8a07c', y0 = -10, y1 = -5, wall = (x, z, hx, hz, a = y0, c = y1) => { this.b(X + x, z).add('box', S1, X + x, (a + c) / 2, z, hx * 2, c - a, hz * 2, 0, 0, 0, 0.1); this.box(X + x, z, hx, hz, a, c, { thin: true }); };
    wall(41, -199.3, 5, 0.3); wall(39, -194.7, 7.3, 0.3); wall(31.7, -199.2, 0.3, 4.6); wall(36.3, -201.3, 0.3, 2.2); wall(29.2, -208, 0.3, 4.8); wall(38.8, -208, 0.3, 4.8); wall(34, -212.8, 5.1, 0.3); wall(30.6, -203.4, 1.4, 0.3); wall(37.4, -203.4, 1.4, 0.3); // an L-shaped tunnel and a room
    wall(39, -197, 7.3, 2.6, y1, y1 + 0.7); wall(34, -201.5, 2.6, 2, y1, y1 + 0.7); wall(34, -208, 5.1, 5, y1, y1 + 0.7); const b = this.b(X + 34, -208); b.add('spike', '#5f9f94', X + 34, -2.9, -208, 5.4, 2.8, 5.4, 0, PI / 4, 0, 0.1).add('drum', S2, SUNK.x, -8.8, SUNK.z, 1.6, 0.6, 1.6);
    for (const [x, z] of [[46.4, -194.6], [46.4, -199.4]]) { b.add('taper', S2, X + x, -7.2, z, 0.6, 4, 0.6).add('ball', '#7fe8d6', X + x, -4.8, z, 0.5); this.glow.add('ico', '#a8fff0', X + x, -4.8, z, 0.3); } for (const [x, z] of [[36, -196], [33, -198], [32.6, -202], [30.2, -205], [37.8, -205], [30.2, -211], [37.8, -211], [43, -198.6]]) { this.glow.add('octa', '#7ff5e0', X + x, -8.4, z, 0.16, 0.5, 0.16); const h = halo(0x6ff0dc, 3.2, 0.5); h.position.set(X + x, -8, z); this.scene.add(h); }
    const r = this.rand; for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 6 + r() * 11, x = LAGOON.x + Math.cos(a) * d, z = LAGOON.z + Math.sin(a) * d; if (this.solids.some((s) => this.inside(s, x, z, 1)) || (x > X + 31 && x < X + 47 && z > -213 && z < -194)) continue; const y = landHeight(x, z), c = this.b(x, z); c.sway = 1.4; if (i % 2) c.add('leaf', ['#3fae7a', '#66c98a'][i % 4 >> 1], x, y + 1, z, 0.16, 1.4, 0.1).add('leaf', '#4fb884', x + 0.3, y + 0.7, z, 0.13, 1, 0.1, 0, 0, -0.2); else { c.sway = 0; c.add('ico', ['#ff8fa8', '#ffb86b', '#c98fe0'][i % 3], x, y + 0.3, z, 0.55, 0.5, 0.5).add('ico', '#ffd0dc', x + 0.4, y + 0.4, z + 0.2, 0.28); } c.sway = 0; }
    this.ringMeshes = RINGS.map(([x, y, z], i) => { const m = one('ring', ['#ffd75e', '#ffb8dc', '#8fe9ff'][i], 0, 0, 0, 1.7, 1.7, 1).mesh(MAT.glow, false); m.position.set(X + x, y, z); m.visible = false; this.scene.add(m); return m; });
    for (const [x, y, z] of [[47.8, -8, -197], [34, -8.8, -197.2], [34, -8.8, -206], [22, -8, -204], [27, -8.6, -193]]) { this.bubbles.push({ x: X + x, z, y }); const m = one('drum', '#d8c9a0', 0, 0, 0, 0.7, 0.3, 0.7).mesh(); m.position.set(X + x, landHeight(X + x, z) + 0.1, z); this.scene.add(m); }
    for (const [x, y, z] of [[44, -7.5, -197], [40, -7.5, -197], [34, -7.5, -200.5], [31, -7.5, -210.5], [37, -7.5, -210.5], [22, -6, -195], [46, -6.5, -206], [26, -7.5, -214], [42, -7.5, -213], [40, -7, -190]]) this.coin(X + x, y, z); for (let i = 0; i < 7; i++) this.coin(X + 22 + i * 3.6, 1.7, -176 - Math.abs(3 - i) * 0.8);
  }
  cave() { // the secret: a chest behind a lava fall that stops and starts
    const b = this.b(CAVE.x, CAVE.z), R = '#6a4a4c', Q = '#85605c', x = CAVE.x, z = CAVE.z, wall = (a, c, hx, hz) => { this.box(x + a, z + c, hx, hz, 0, 7, { thin: true }); b.add('box', R, x + a, 3.4, z + c, hx * 2, 6, hz * 2, 0, 0, 0, 0.12); }; wall(-5, 4, 5.6, 1.4); wall(-5, -4, 5.6, 1.4); wall(-10.6, 0, 1.2, 4); b.add('box', Q, x - 5.4, 6.6, z, 12, 1.2, 11, 0, 0, 0, 0.12).add('rock', Q, x - 5, 8.4, z, 5.6, 3, 5, 0, 1).add('rock', R, x + 0.6, 6, z + 4, 2, 2.6, 2).add('rock', R, x + 0.6, 6, z - 4, 2, 2.6, 2);
    this.lava = one('box', '#ff7a2a', 0, 0, 0, 0.5, 6, 5.2, 0, 0, 0, 0.2).add('box', '#ffd34f', 0.2, 0, 0.8, 0.3, 6, 0.6).add('box', '#ffb13a', 0.2, 0, -1.2, 0.3, 6, 0.9).mesh(MAT.glow, false); this.lava.position.set(x + 0.4, 3.6, z); this.scene.add(this.lava); this.chestAt = { cave: [x - 7.6, landHeight(x - 7.6, z), z] }; for (let i = 0; i < 6; i++) this.coin(x + 34 - i * 5.4, landHeight(x + 34 - i * 5.4, -17 - i * 3) + 0.7, -17 - i * 3); for (let i = 0; i < 4; i++) this.coin(x - 3, 1.8, z - 1.5 + i);
  }
  crater() {
    const { x, z } = CRATER, r = this.rand, b = this.b(x, z); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, d = 21 + r(), h = 2 + r() * 3.4; b.add('rock', ['#5a4048', '#6f4f52', '#48323c'][i % 3], x + Math.sin(a) * d, h * 0.3, z + Math.cos(a) * d, 2, h, 1.8, r(), r() * 6, 0, 0.12); if (i % 3 === 0) this.glow.add('octa', i % 2 ? '#ff8a3a' : '#ffd34f', x + Math.sin(a) * (d - 1.4), 0.5, z + Math.cos(a) * (d - 1.4), 0.3, 0.9, 0.3, 0.3, i); }
    for (const p of POOLS2) for (let i = 0; i < 9; i++) { const a = i * 0.7; b.add('rock', '#8b98a8', p.x + Math.cos(a) * (p.r + 0.35), 0, p.z + Math.sin(a) * (p.r + 0.35), 0.45, 0.24, 0.4, 0, i); }
    this.rim = new T.Mesh(new T.RingGeometry(14.8, 21, 36, 2), new T.MeshBasicMaterial({ color: 0xff6a22 })); this.rim.rotation.x = -PI / 2; this.rim.position.set(x, 0.07, z); this.rim.visible = false; this.flood = new T.Mesh(new T.RingGeometry(0.1, 21, 40, 3), new T.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.5, depthWrite: false })); this.flood.rotation.x = -PI / 2; this.flood.position.set(x, 0.12, z); this.flood.visible = false; this.scene.add(this.rim, this.flood);
    // the big volcano on the horizon
    const f = new Builder(41); f.add('cone', '#7a4a45', WX - 20, 30, -330, 78, 90, 74, 0, 0.4, 0, 0.12).add('cone', '#ff7a38', WX - 20, 67, -330, 14, 17, 13.4, 0, 0.4).add('cone', '#5b9c56', WX - 20, 2, -330, 95, 40, 92, 0, 0.9, 0, 0.1); for (const [i, q] of [[-230, -60], [180, -160], [170, 90], [-140, 110]].entries()) f.add('drum', '#5bb055', WX + q[0], -18, q[1], 24, 3, 24, 0, 0, 0, 0.08).add('cone', '#86624f', WX + q[0], -38, q[1], 23, 36, 23, PI).add('cone', '#7a4a45', WX + q[0], -8, q[1], 9 + i, 18, 9); const m = this.far = f.mesh(MAT.solid, false); this.scene.add(m); this.smoke = halo(0xff8a3a, 60, 0.6); this.smoke.position.set(WX - 20, 78, -326); this.scene.add(this.smoke);
  }
  scatter() {
    const r = this.rand, keep = [[0, 20, 11], [-12, 21, 6], [-19, 1, 11], [-8, -14, 7], [-32, 15, 6], [17, 0, 8], [16, 10, 5], [6, -19, 6], [11.5, -14, 5], [8, 19, 4], [-10, -102, 11], [-30, -98, 6], [13, -106, 6], [-5, -78, 6], [-27, -120, 3.5], [34, -202, 24], [21, -172, 8], [-70, -36, 15]], ok = (x, z, pd, e) => wEdge(x, z) > e && wPath(x, z) > pd && !keep.some((k) => hyp(x - k[0], z - k[1]) < k[2]); const spot = () => [-90 + r() * 170, -240 + r() * 284];
    let n = 0; for (let i = 0; i < 2600 && n < 100; i++) { const [x, z] = spot(); if (!ok(x, z, 3.8, 1.6) || this.solids.some((s) => s.t === 'cyl' && hyp(s.x - x - WX, s.z - z) < 3)) continue; this.palm(x, z, 0.8 + r() * 0.7); n++; } for (let i = 0; i < 330; i++) { const [x, z] = spot(); if (!ok(x, z, 2.8, 1)) continue; if (i % 6 === 0) this.b(x + WX, z).add('rock', '#9d8a80', x + WX, landHeight(x + WX, z) + 0.2, z, 0.5 + r() * 0.6, 0.45, 0.55, r(), r() * 6); else this.bush(x, z, i % 5 ? 0.7 + r() * 0.8 : 1.9 + r() * 0.9); }
    this.sowGrass(2200, spot, (x, z) => ok(x, z, 2.8, 0.7) || (hyp(x, z) < 38 && wPath(x, z) > 3), WX, (x, z, i) => z < -66 && z > -140 ? '#4fb06a' : ['#74c44c', '#93d84f', '#5cb04a'][i % 3]);
  }
  snowPeek() { // a glimpse of the Frozen Hours through the last portal
    const g = this.peek = new T.Group(), b = new Builder(31), r = rng(4); g.position.set(700, 0, 0); b.add('drum', '#eef6ff', 0, -1, -20, 60, 2, 60, 0, 0, 0, 0.04).add('drum', '#a5dcf2', -12, 0.06, -16, 11, 0.1, 8); for (let i = 0; i < 44; i++) { const x = (r() - 0.5) * 74, z = -46 + r() * 50; if (Math.abs(x) < 6 && z > -30 || hyp(x + 12, z + 16) < 12) continue; const h = 2 + r() * 3; if (i % 4 === 0) b.add('octa', i % 8 ? '#9fe4ff' : '#c9f1ff', x, h * 0.6, z, 0.8, h, 0.8, 0.2, i, 0.2, 0.15); else { b.add('taper', '#6f5548', x, h * 0.3, z, 0.25, h * 0.6, 0.25); for (let k = 0; k < 3; k++) b.add('cone', ['#4f8f8f', '#a8d6dc', '#ffffff'][k], x, h * (0.7 + k * 0.33), z, 1.7 - k * 0.45, 1.8, 1.7 - k * 0.45, 0, k); } }
    b.add('box', '#c3d3e4', 8, 7, -44, 5, 14, 5).add('spike', '#6d86ad', 8, 17, -44, 4.6, 6, 4.6, 0, PI / 4).add('drum', '#fff8e2', 8, 10.5, -41.4, 1.8, 0.2, 1.8, PI / 2).add('box', '#2c1a3f', 8, 11, -41.2, 0.16, 1.2, 0.1).add('box', '#2c1a3f', 8.4, 10.5, -41.2, 0.9, 0.16, 0.1); g.add(b.mesh()); g.visible = false; this.scene.add(g); this.box(700, -20, 60, 60, -2, 0);
  }
  update(dt, t, pl) {
    this.common(dt, t, pl); this.far.visible = this.smoke.visible = pl.p.x < CRATER.x - 60; this.smoke.scale.setScalar(60 + Math.sin(t * 1.3) * 6); this.dottieEyes.scale.y = 1; this.dottieEyes.visible = t % 4.3 > 0.14; const near = (a, r) => hyp(a.x - pl.p.x, a.z - pl.p.z) < r;
    for (const a of this.airs) if (near(a, 45) && Math.random() < 0.5) { const q = Math.random() * TAU, d = Math.sqrt(Math.random()) * a.r; Fx.burst(a.x + Math.cos(q) * d, a.y0 + Math.random() * (a.y1 - a.y0) * 0.8, a.z + Math.sin(q) * d, { n: 1, c: ['#fff3c2', '#ffe08c', '#ffffff'], speed: 0.2, up: 6, g: -2, life: 0.9, size: 0.14 }); }
    for (const a of this.bubbles) if (near(a, 26) && Math.random() < 0.35) Fx.burst(a.x, a.y, a.z, { n: 1, c: ['#d8fbff', '#ffffff'], speed: 0.5, up: 2.6, g: -3, life: 1, size: 0.2, area: 0.8 });
    const flow = t % 4.6, on = flow < 2.5; this.lava.scale.y = damp(this.lava.scale.y, on ? 1 : 0.02, on ? 9 : 7, dt); this.lava.position.y = 0.6 + 3 * (2 - this.lava.scale.y); if (this.lava.scale.y > 0.5 && Math.abs(pl.p.x - CAVE.x - 0.4) < 0.75 && Math.abs(pl.p.z - CAVE.z) < 2.9 && pl.p.y < 6) pl.hurt(14, CAVE.x + (pl.p.x > CAVE.x + 0.4 ? -2 : 2), pl.p.z);
  }
}
