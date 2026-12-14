// Points of interest: ancient ruins, a lookout tower, standing stones, an old
// quarry, a rock arch, the shipwreck and treasure on the islets. Each place
// is "discovered" when the player reaches it, and most hide a treasure chest
// with a one-time reward.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';
import { SiteBuilders, addLava } from './sites.js';

export const CACHE_REWARDS = {
  wreck: { wood: 3, carrot: 2, coconut: 1 },
  ruins: { iron: 3, salve: 1 },
  lookout: { torch: 1, cooked_fish: 2 },
  stones: { salve: 2, herb: 3 },
  quarry: { iron: 3, hide: 1 },
  arch: { spear: 1, berries: 3 },
  isletE: { armor: 1, cooked_fish: 1 },
  isletW: { iron_axe: 1, banana: 2 },
  isletN: { iron: 4, stew: 1 },
};

const STONE = [0xa39d90, 0x958f83, 0xb1ab9e, 0x8a8478];
const MOSS = 0x6a9e48;
const runeMat = new THREE.MeshBasicMaterial({ color: 0x5ff0ff, toneMapped: false });

function meshOf(lp, cast = true) {
  const m = new THREE.Mesh(lp.build(), flatMaterial());
  m.castShadow = cast; m.receiveShadow = true;
  return m;
}

function chestParts() {
  const base = new LP(301), lid = new LP(302);
  base.add(G.box(0.95, 0.5, 0.62), 0x8a5a2e, { p: [0, 0.25, 0] });
  base.add(G.box(0.99, 0.08, 0.66), 0x5e3a1c, { p: [0, 0.06, 0] });
  for (const x of [-0.36, 0.36]) base.add(G.box(0.07, 0.52, 0.66), 0xc9a24a, { p: [x, 0.26, 0] });
  base.add(G.box(0.86, 0.04, 0.52), 0x2a1a0e, { p: [0, 0.49, 0] });
  lid.add(G.cyl(0.31, 0.31, 0.95, 8, 1), 0x9a6634, { p: [0, 0, 0.31], r: [0, 0, Math.PI / 2], s: [1, 1, 1] });
  lid.add(G.box(0.07, 0.36, 0.66), 0xc9a24a, { p: [0.36, 0.12, 0.31] });
  lid.add(G.box(0.07, 0.36, 0.66), 0xc9a24a, { p: [-0.36, 0.12, 0.31] });
  lid.add(G.box(0.14, 0.16, 0.06), 0xe8c050, { p: [0, -0.02, 0.64] });
  const bg = base.build(), lg = lid.build();
  bg.userData.shared = lg.userData.shared = true; // reused by every location
  // cut the lid cylinder in half visually: squash its lower part into the base
  return { bg, lg };
}
let _chest = null;

export class Landmarks {
  constructor(world, scene) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'landmarks';
    scene.add(this.group);
    const T = world.terrain;
    this.list = T.lms.map(l => ({ ...l, discovered: false }));
    this.caches = [];
    this.glow = [];
    this.notes = [];
    const sp = T.spawn;
    for (const L of this.list) {
      const y = T.getHeight(L.x, L.z);
      L.y = y;
      const fn = this['build_' + L.id] || (T.profile ? this['build_' + L.type] : null);
      if (fn) fn.call(this, L, y);
    }
    // the shipwreck's chest stands where the old prop was
    if (!T.profile) this.addCache('wreck', sp.x - 15.5, sp.z - 1.5, 2.6);
    else addLava(this, T.profile);
  }

  nearestNote(x, z, maxD) {
    let best = null, bd = maxD * maxD;
    for (const n of this.notes) {
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  place(geoOrLp, x, z, { ry = 0, s = 1, sink = 0.05, solid = 0, cast = true, y } = {}) {
    const T = this.world.terrain;
    const m = geoOrLp instanceof LP ? meshOf(geoOrLp, cast) : new THREE.Mesh(geoOrLp, flatMaterial());
    m.castShadow = cast; m.receiveShadow = true;
    m.position.set(x, (y ?? T.getHeight(x, z)) - sink, z);
    m.rotation.y = ry; m.scale.setScalar(s);
    this.group.add(m);
    if (solid) this.world.colliders.addCircle(x, z, solid * s, { type: 'prop' });
    this.world.occupied.push({ x, z, r: (solid || 0.5) * s + 0.8 });
    return m;
  }

  addCache(id, x, z, ry = 0, y) {
    if (!_chest) _chest = chestParts();
    const T = this.world.terrain;
    const g = new THREE.Group();
    const gy = y ?? T.getHeight(x, z);
    g.position.set(x, gy - 0.02, z);
    g.rotation.y = ry;
    const base = new THREE.Mesh(_chest.bg, flatMaterial()); base.castShadow = true; base.receiveShadow = true;
    const hinge = new THREE.Group(); hinge.position.set(0, 0.5, -0.31);
    const lid = new THREE.Mesh(_chest.lg, flatMaterial()); lid.castShadow = true;
    lid.scale.set(1, 0.55, 1);
    hinge.add(lid);
    // a soft glint so treasure is noticeable from a distance
    const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xfff1a0, toneMapped: false }));
    glint.position.set(0, 1.25, 0);
    g.add(base, hinge, glint);
    this.group.add(g);
    const c = { id, x, z, y: gy, group: g, hinge, glint, opened: false, openT: 0, t: Math.random() * 6 };
    g.traverse(o => { o.userData.cache = c; });
    c.collider = this.world.colliders.addCircle(x, z, 0.55, { type: 'cache', cache: c });
    this.world.occupied.push({ x, z, r: 1.4 });
    this.caches.push(c);
    return c;
  }

  // ---------------- builders ----------------
  build_ruins(L, y) {
    const rng = new RNG(71);
    // cracked stone floor
    const floor = new LP(70);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      if (rng.chance(0.18)) continue;
      floor.add(G.box(1.5, 0.18, 1.5), rng.chance(0.25) ? MOSS : rng.pick(STONE), { p: [i * 1.6, rng.range(-0.04, 0.05), j * 1.6], r: [rng.range(-0.04, 0.04), rng.range(-0.06, 0.06), rng.range(-0.04, 0.04)], jitter: 0.05 });
    }
    this.place(floor, L.x, L.z, { sink: 0.02, cast: false });
    // pillars in a ring, some broken, one fallen
    const ring = 6.2;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + 0.2;
      const x = L.x + Math.cos(a) * ring, z = L.z + Math.sin(a) * ring;
      const p = new LP(80 + k);
      const h = [3.4, 2.1, 3.4, 1.2, 3.4, 2.6, 0.7, 3.4][k];
      p.add(G.box(1.0, 0.35, 1.0), STONE[1], { p: [0, 0.17, 0] });
      for (let d = 0; d < Math.ceil(h / 0.7); d++) {
        const dh = Math.min(0.7, h - d * 0.7);
        p.add(G.cyl(0.36, 0.38, dh - 0.03, 8), d % 2 ? STONE[0] : STONE[2], { p: [0, 0.35 + d * 0.7 + dh / 2, 0], r: [0, d * 0.4, 0], jitter: 0.03 });
      }
      if (h > 3) p.add(G.box(0.95, 0.3, 0.95), STONE[3], { p: [0, 0.35 + h + 0.15, 0] });
      p.add(G.ico(0.3, 0), MOSS, { p: [0.2, 0.45, 0.25], s: [1, 0.4, 1] });
      this.place(p, x, z, { ry: rng.range(0, 1), solid: 0.48 });
    }
    // fallen column
    const fc = new LP(90);
    for (let d = 0; d < 4; d++) fc.add(G.cyl(0.36, 0.36, 0.66, 8), d % 2 ? STONE[0] : STONE[2], { p: [d * 0.72 - 1.1, 0.33, 0], r: [0, 0, Math.PI / 2 + (d - 1.5) * 0.04], jitter: 0.03 });
    this.place(fc, L.x - 2.6, L.z + 7.6, { ry: 0.5, solid: 0 });
    // altar with a glowing crystal
    const al = new LP(91);
    al.add(G.box(2.2, 0.3, 1.6), STONE[3], { p: [0, 0.15, 0] });
    al.add(G.box(1.8, 0.7, 1.2), STONE[0], { p: [0, 0.65, 0], jitter: 0.03 });
    al.add(G.box(2.0, 0.18, 1.4), STONE[2], { p: [0, 1.09, 0] });
    this.place(al, L.x, L.z - 1.2, { solid: 1.0 });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
    crystal.position.set(L.x - 0.55, y + 1.55, L.z - 1.2);
    crystal.scale.set(0.8, 1.6, 0.8);
    this.group.add(crystal);
    this.glow.push({ mesh: crystal, spin: 0.8 });
    this.addCache('ruins', L.x + 0.45, L.z - 1.2, 0, y + 1.16);
    // arched gateway on the trail side
    const gw = new LP(92);
    for (const sx of [-1.4, 1.4]) gw.add(G.box(0.7, 3.2, 0.7), STONE[1], { p: [sx, 1.6, 0], jitter: 0.04 });
    gw.add(G.box(3.7, 0.6, 0.8), STONE[2], { p: [0, 3.45, 0], jitter: 0.04 });
    gw.add(G.box(1.2, 0.35, 0.9), STONE[0], { p: [0, 3.95, 0] });
    gw.add(G.ico(0.35, 0), MOSS, { p: [1.3, 3.8, 0.2], s: [1.4, 0.5, 1] });
    const ga = Math.atan2(L.x - (-38), L.z - 18);
    const gx = L.x + Math.sin(ga + Math.PI) * 8.6, gz = L.z + Math.cos(ga + Math.PI) * 8.6;
    const gm = this.place(gw, gx, gz, { ry: ga, solid: 0 });
    for (const sx of [-1.4, 1.4]) this.world.colliders.addCircle(gx + Math.cos(ga) * sx, gz - Math.sin(ga) * sx, 0.45, { type: 'prop' });
    void gm;
  }

  build_lookout(L, y) {
    const t = new LP(100);
    const W = 1.5, H = 4.6;
    for (const [x, z] of [[-W, -W], [W, -W], [-W, W], [W, W]]) t.add(G.cyl(0.13, 0.17, H, 6), 0x7a5232, { p: [x, H / 2, z], r: [0, 0, x * 0.012] });
    for (const hh of [1.4, 3.0]) {
      t.add(G.box(W * 2 + 0.2, 0.12, 0.12), 0x6a4426, { p: [0, hh, W] });
      t.add(G.box(W * 2 + 0.2, 0.12, 0.12), 0x6a4426, { p: [0, hh, -W] });
      t.add(G.box(0.12, 0.12, W * 2 + 0.2), 0x6a4426, { p: [W, hh, 0] });
      t.add(G.box(0.12, 0.12, W * 2 + 0.2), 0x6a4426, { p: [-W, hh, 0] });
    }
    // platform with missing planks and a railing
    for (let i = 0; i < 8; i++) if (i !== 5) t.add(G.box(W * 2 + 0.5, 0.1, 0.42), i % 2 ? 0x9d6a3c : 0x8b5a32, { p: [0, H, -W - 0.05 + i * 0.44] });
    for (const z of [-W - 0.2, W + 0.2]) t.add(G.box(W * 2 + 0.5, 0.1, 0.1), 0x6a4426, { p: [0, H + 0.9, z] });
    t.add(G.box(0.1, 0.1, W * 2 + 0.5), 0x6a4426, { p: [W + 0.2, H + 0.9, 0] });
    for (const [x, z] of [[-W, -W], [W, -W], [-W, W], [W, W]]) t.add(G.cyl(0.06, 0.06, 1.0, 5), 0x6a4426, { p: [x, H + 0.5, z] });
    // thatched roof
    t.add(G.cone(2.6, 1.6, 6), 0xc9a45a, { p: [0, H + 2.4, 0], jitter: 0.08 });
    t.add(G.cone(2.7, 0.4, 6), 0xb48e48, { p: [0, H + 1.7, 0] });
    for (const [x, z] of [[-W, -W], [W, W]]) t.add(G.cyl(0.05, 0.05, 1.7, 4), 0x6a4426, { p: [x, H + 0.9 + 0.8, z] });
    // ladder
    for (let i = 0; i < 9; i++) t.add(G.box(0.7, 0.06, 0.06), 0x9d6a3c, { p: [0, 0.3 + i * 0.5, W + 0.45] });
    for (const x of [-0.33, 0.33]) t.add(G.box(0.07, H, 0.07), 0x7a5232, { p: [x, H / 2, W + 0.45], r: [-0.08, 0, 0] });
    // flag
    t.add(G.cyl(0.03, 0.03, 1.4, 4), 0x5a3a22, { p: [W, H + 3.0, W] });
    t.tris([[W, H + 3.65, W], [W + 0.8, H + 3.45, W], [W, H + 3.25, W]], 0xe04a3a);
    t.tris([[W, H + 3.65, W], [W, H + 3.25, W], [W + 0.8, H + 3.45, W]], 0xc23a2c);
    this.place(t, L.x, L.z, { ry: 0.3 });
    const c = Math.cos(0.3), s = Math.sin(0.3);
    for (const [x, z] of [[-W, -W], [W, -W], [-W, W], [W, W]]) this.world.colliders.addCircle(L.x + x * c + z * s, L.z - x * s + z * c, 0.22, { type: 'prop' });
    // supply barrels and the cache in the shade below
    this.addCache('lookout', L.x + 0.2, L.z - 0.4, 0.3);
    const b = new LP(101);
    b.add(G.cyl(0.32, 0.3, 0.8, 8), 0x8b5a2e, { p: [0, 0.4, 0] });
    for (const yy of [0.15, 0.65]) b.add(G.cyl(0.335, 0.335, 0.06, 8), 0x4a4a50, { p: [0, yy, 0] });
    this.place(b, L.x + 2.6, L.z + 1.2, { solid: 0.35 });
  }

  build_stones(L, y) {
    const rng = new RNG(111);
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2;
      const x = L.x + Math.cos(a) * 5.4, z = L.z + Math.sin(a) * 5.4;
      const h = rng.range(2.0, 3.2);
      const m = new LP(110 + k);
      m.add(G.taper(0.9, 0.55, 0.6, 0.4, h), rng.pick(STONE), { jitter: 0.08 });
      m.add(G.ico(0.3, 0), MOSS, { p: [0.2, h * 0.3, 0.2], s: [1, 0.5, 0.6] });
      this.place(m, x, z, { ry: -a + Math.PI / 2, solid: 0.5, sink: 0.1 });
      // glowing rune facing the centre
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.04), runeMat);
      r.position.set(x - Math.cos(a) * 0.29, y + h * 0.55, z - Math.sin(a) * 0.29);
      r.rotation.y = -a + Math.PI / 2;
      this.group.add(r);
      this.glow.push({ mesh: r });
    }
    const slab = new LP(120);
    slab.add(G.box(2.4, 0.5, 1.4), STONE[2], { p: [0, 0.25, 0], jitter: 0.06 });
    this.place(slab, L.x, L.z, { solid: 0.9 });
    this.addCache('stones', L.x, L.z + 0.05, 0, y + 0.48);
  }

  build_quarry(L, y) {
    // timber scaffold, a mining cart on rails and a rusty sign
    const s = new LP(130);
    for (const x of [-1.2, 1.2]) s.add(G.box(0.18, 2.6, 0.18), 0x7a5232, { p: [x, 1.3, 0] });
    s.add(G.box(2.8, 0.18, 0.2), 0x6a4426, { p: [0, 2.5, 0] });
    s.add(G.cyl(0.02, 0.02, 1.3, 4), 0xd9b98a, { p: [0.4, 1.85, 0] });
    s.add(G.box(0.5, 0.35, 0.4), 0x8b5a2e, { p: [0.4, 1.1, 0] });
    this.place(s, L.x - 1.5, L.z - 4.8, { ry: 0.2 });
    const cart = new LP(131);
    cart.add(G.taper(1.1, 0.75, 1.3, 0.9, 0.6), 0x6e6a66, { p: [0, 0.25, 0] });
    for (const [x, z] of [[-0.4, -0.38], [0.4, -0.38], [-0.4, 0.38], [0.4, 0.38]]) cart.add(G.cyl(0.18, 0.18, 0.08, 8), 0x3a3a40, { p: [x, 0.18, z], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 5; i++) cart.add(G.dode(0.2, 0), i % 2 ? 0xb5602c : 0x8a8478, { p: [-0.35 + i * 0.18, 0.85, 0.05 * (i % 3)], jitter: 0.05 });
    this.place(cart, L.x + 2.2, L.z + 0.8, { ry: 1.1, solid: 0.7 });
    const rails = new LP(132);
    for (const z of [-0.38, 0.38]) rails.add(G.box(6, 0.06, 0.08), 0x5a5a60, { p: [0, 0.05, z] });
    for (let i = 0; i < 10; i++) rails.add(G.box(0.18, 0.06, 1.1), 0x6a4426, { p: [-2.8 + i * 0.62, 0.02, 0] });
    this.place(rails, L.x + 2.2, L.z + 0.8, { ry: 1.1, cast: false, sink: 0 });
    this.addCache('quarry', L.x - 1.2, L.z - 3.6, 0.2);
  }

  build_arch(L, y) {
    const a = new LP(140);
    const rng = new RNG(141);
    // two legs and a span of boulders following a half circle
    for (let i = 0; i <= 12; i++) {
      const t = i / 12 * Math.PI;
      const x = Math.cos(t) * 4.2, yy = Math.sin(t) * 4.6;
      const sz = 1.25 - Math.sin(t) * 0.35;
      a.add(G.dode(sz, 0), rng.pick([0xa8968a, 0x9a8a7e, 0xb5a597]), { p: [x, yy + 0.4, rng.range(-0.2, 0.2)], s: [1, 0.9, 1.3], jitter: 0.25 });
    }
    for (const x of [-4.4, 4.4]) a.add(G.dode(1.6, 0), 0x8f8073, { p: [x, 0.5, 0], s: [1, 0.8, 1.2], jitter: 0.3 });
    a.add(G.ico(0.6, 0), MOSS, { p: [0, 5.6, 0], s: [2, 0.4, 1] });
    this.place(a, L.x, L.z, { ry: Math.PI / 2, sink: 0.3 });
    for (const dz of [-4.4, 4.4]) this.world.colliders.addCircle(L.x, L.z + dz, 1.5, { type: 'prop' });
    // tide pool rocks
    const tp = new LP(142);
    for (let i = 0; i < 7; i++) { const t = i / 7 * Math.PI * 2; tp.add(G.dode(0.35, 0), 0x8f8073, { p: [Math.cos(t) * 1.1, 0.1, Math.sin(t) * 1.1], s: [1, 0.5, 1], jitter: 0.1 }); }
    tp.add(G.cone(0.08, 0.2, 3), 0xff7a5c, { p: [0.3, 0.1, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.5] });
    this.place(tp, L.x - 3.2, L.z + 7, { cast: false, sink: 0.05 });
    this.addCache('arch', L.x - 1.4, L.z + 0.4, 1.2);
  }

  build_isletE(L) { this.addCache('isletE', L.x, L.z, 2.2); }
  build_isletW(L) { this.addCache('isletW', L.x, L.z, -0.6); }
  build_isletN(L) { this.addCache('isletN', L.x, L.z, 1.0); }
  build_grove(L) {
    // a woven basket and a log seat in the banana grove
    const g = new LP(150);
    g.add(G.cyl(0.25, 0.4, 2.4, 6), 0x8a6a40, { p: [0, 0.25, 0], r: [0, 0, Math.PI / 2], jitter: 0.04 });
    this.place(g, L.x + 1.8, L.z - 1.5, { ry: 0.7, solid: 0 });
    const b = new LP(151);
    b.add(G.cyl(0.32, 0.24, 0.32, 8), 0xc9a45a, { p: [0, 0.16, 0] });
    for (let i = 0; i < 4; i++) b.add(G.cyl(0.05, 0.035, 0.26, 5), 0xffd84a, { p: [-0.1 + i * 0.07, 0.36, 0], r: [0, 0, 0.6 - i * 0.3] });
    this.place(b, L.x + 0.6, L.z - 2.4, { solid: 0.3 });
  }

  // ---------------- runtime ----------------
  // returns the landmark the player has just discovered (or null)
  check(x, z) {
    for (const L of this.list) {
      if (L.discovered) continue;
      if ((x - L.x) ** 2 + (z - L.z) ** 2 < L.r * L.r) { L.discovered = true; return L; }
    }
    return null;
  }
  get discoveredCount() { return this.list.filter(l => l.discovered).length; }

  nearestCache(x, z, maxD) {
    let best = null, bd = maxD * maxD;
    for (const c of this.caches) {
      if (c.opened) continue;
      const d = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  open(c) { c.opened = true; c.openT = 0; }

  update(dt, night, elapsed) {
    for (const c of this.caches) {
      c.t += dt;
      if (c.opened) {
        c.openT = Math.min(1, c.openT + dt * 2.2);
        c.hinge.rotation.x = -1.9 * (1 - Math.pow(1 - c.openT, 3));
        c.glint.visible = false;
      } else {
        c.glint.position.y = 1.2 + Math.sin(c.t * 2.4) * 0.12;
        c.glint.rotation.y += dt * 1.5;
      }
    }
    const k = 0.35 + 0.65 * night;
    runeMat.color.setRGB(0.22 + 0.15 * k, 0.55 + 0.4 * k, 0.6 + 0.4 * k);
    for (const g of this.glow) {
      if (g.spin) { g.mesh.rotation.y += dt * g.spin; g.mesh.position.y += Math.sin(elapsed * 1.6) * 0.002; }
      if (g.steam != null) {
        g.steam += dt * 0.5;
        const k = g.steam % 1;
        g.mesh.position.y = g.y0 + k * 2.2;
        g.mesh.scale.setScalar(0.5 + k * 1.2);
        g.mesh.material.opacity = 0.35 * (1 - k);
      }
    }
    for (const n of this.notes) {
      n.glint.visible = !n.read;
      n.glint.rotation.y += dt * 1.5;
      n.glint.position.y = n.y + 1.45 + Math.sin(elapsed * 2.4) * 0.08;
    }
  }

  serialize() {
    return { d: this.list.filter(l => l.discovered).map(l => l.id), o: this.caches.filter(c => c.opened).map(c => c.id), n: this.notes.filter(n => n.read).map(n => n.id) };
  }
  restore(s) {
    const d = new Set((s && s.d) || []), o = new Set((s && s.o) || []), nr = new Set((s && s.n) || []);
    for (const l of this.list) l.discovered = d.has(l.id);
    for (const n of this.notes) n.read = nr.has(n.id);
    for (const c of this.caches) {
      c.opened = o.has(c.id);
      c.openT = c.opened ? 1 : 0;
      c.hinge.rotation.x = c.opened ? -1.9 : 0;
      c.glint.visible = !c.opened;
    }
  }
}
Object.assign(Landmarks.prototype, SiteBuilders);
