// Player-built structures: campfires (with an optional cooking pot), the
// house (5 visibly different levels), storage chests, fences and tiki torches.
// Campfire (design doc): costs 5 wood; each wood burns 10 s; stores at most
// 20 wood (200 s); scares dangerous animals; cooks raw meat instantly.
// House: 10 stone + 3 iron + 10 wood; level 1..5; each upgrade (5 stone,
// 5 wood, 1 iron) adds +0.5 max hearts; safe from wolves inside.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { RNG, clamp } from '../core/math.js';

export const FIRE_SECONDS_PER_WOOD = 10;
export const FIRE_MAX_WOOD = 20;
export const FIRE_FEAR_RADIUS = 9;
export const TIKI_FEAR_RADIUS = 5;
export const CHEST_SLOTS = 10;
export const FENCE_LEN = 3;
export const HOUSE_W = 6.4, HOUSE_D = 5.2;
const WALL_T = 0.45;
const DOOR_W = 1.5;

// ---------------- Campfire ----------------
function campfireBase() {
  const lp = new LP(61);
  const rng = new RNG(61);
  lp.add(G.cyl(0.55, 0.6, 0.04, 8), 0x3a2e26, { p: [0, 0.02, 0] });
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    lp.add(G.dode(0.17, 0), rng.pick([0x8f8a82, 0x7a756d, 0xa39d93, 0x6d6862]), { p: [Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62], s: [1.2, 0.8, 1], jitter: 0.05 });
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.3;
    lp.add(G.cyl(0.06, 0.07, 0.8, 5), i % 2 ? 0x7a5232 : 0x8b5e34, { p: [Math.cos(a) * 0.15, 0.22, Math.sin(a) * 0.15], r: [0, -a, 1.15] });
  }
  // a little log seat and spare firewood
  lp.add(G.cyl(0.13, 0.14, 0.9, 6), 0x7a5232, { p: [0, 0.13, 1.25], r: [0, 0, Math.PI / 2] });
  lp.add(G.cyl(0.11, 0.11, 0.02, 6), 0xd9b27a, { p: [0.46, 0.13, 1.25], r: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 3; i++) lp.add(G.cyl(0.05, 0.05, 0.55, 5), 0x8b5e34, { p: [-1.05, 0.06 + (i === 2 ? 0.09 : 0), 0.35 + (i % 2) * 0.1 - (i === 2 ? 0.05 : 0)], r: [0, 0.2, Math.PI / 2] });
  return lp.build();
}
function charredLogs() {
  const lp = new LP(62);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    lp.add(G.cyl(0.05, 0.06, 0.6, 5), 0x2a221c, { p: [Math.cos(a) * 0.12, 0.08, Math.sin(a) * 0.12], r: [0, -a, Math.PI / 2] });
  }
  return lp.build();
}
function potGeo() {
  const lp = new LP(63);
  // tripod
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5;
    lp.add(G.cyl(0.03, 0.035, 1.55, 4), 0x5e3e22, { p: [Math.cos(a) * 0.42, 0.72, Math.sin(a) * 0.42], r: [Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28] });
  }
  lp.add(G.cyl(0.012, 0.012, 0.45, 3), 0x333333, { p: [0, 1.22, 0] });
  // iron pot with a rim and stew
  lp.add(G.cyl(0.26, 0.2, 0.3, 8), 0x3a3a40, { p: [0, 0.88, 0] });
  lp.add(G.cyl(0.28, 0.28, 0.05, 8), 0x4a4a52, { p: [0, 1.03, 0] });
  lp.add(G.cyl(0.23, 0.23, 0.02, 8), 0xc9763a, { p: [0, 1.02, 0] });
  lp.add(G.box(0.36, 0.02, 0.02), 0x2a2a30, { p: [0, 1.12, 0] });
  return lp.build();
}
const flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
const flameMatInner = new THREE.MeshBasicMaterial({ color: 0xffd34a, toneMapped: false });
let _baseGeo = null, _charGeo = null, _potGeo = null;
function fireGeos() { if (!_baseGeo) { _baseGeo = campfireBase(); _charGeo = charredLogs(); _potGeo = potGeo(); } }

// flame cones are shared by every fire/torch of the same size (no per-fire GPU buffers)
const _flameGeos = {};
function flameGeos(scale) {
  return _flameGeos[scale] || (_flameGeos[scale] = [
    new THREE.ConeGeometry(0.32 * scale, 0.95 * scale, 5), new THREE.ConeGeometry(0.2 * scale, 0.7 * scale, 5),
    new THREE.ConeGeometry(0.16 * scale, 0.5 * scale, 4), new THREE.ConeGeometry(0.14 * scale, 0.45 * scale, 4),
  ]);
}
function makeFlames(scale = 1) {
  const g = new THREE.Group();
  const fg = flameGeos(scale);
  const f1 = new THREE.Mesh(fg[0], flameMatOuter); f1.position.y = 0.4 * scale;
  const f2 = new THREE.Mesh(fg[1], flameMatInner); f2.position.y = 0.32 * scale; f2.rotation.y = 0.6;
  const f3 = new THREE.Mesh(fg[2], flameMatOuter); f3.position.set(0.15 * scale, 0.25 * scale, 0.1 * scale); f3.rotation.z = -0.3;
  const f4 = new THREE.Mesh(fg[3], flameMatOuter); f4.position.set(-0.14 * scale, 0.22 * scale, -0.08 * scale); f4.rotation.z = 0.35;
  g.add(f1, f2, f3, f4);
  return { group: g, parts: [f1, f2, f3, f4] };
}
function flicker(parts, t, s) {
  parts.forEach((f, i) => {
    const k = 1 + Math.sin(t * (9 + i * 3) + i) * 0.12 + Math.sin(t * 23 + i * 2) * 0.06;
    f.scale.set(s * (1 + (k - 1) * 0.5), s * k, s * (1 + (k - 1) * 0.5));
  });
}

export class Campfire {
  // eternal: the everlasting campfire of a planned base never burns down
  constructor(scene, x, y, z, fuel, pot = false, eternal = false) {
    fireGeos();
    this.x = x; this.y = y; this.z = z;
    this.eternal = !!eternal;
    this.fuel = this.eternal ? FIRE_MAX_WOOD * FIRE_SECONDS_PER_WOOD : fuel ?? 5 * FIRE_SECONDS_PER_WOOD;
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    this.group.rotation.y = (x * 7.3 + z * 3.1) % (Math.PI * 2);
    const base = new THREE.Mesh(_baseGeo, flatMaterial());
    base.castShadow = true; base.receiveShadow = true;
    this.group.add(base);
    this.charred = new THREE.Mesh(_charGeo, flatMaterial());
    this.group.add(this.charred);
    const fl = makeFlames();
    this.flames = fl.group; this.flameParts = fl.parts;
    this.flames.position.y = 0.25;
    this.group.add(this.flames);
    this.potMesh = new THREE.Mesh(_potGeo, flatMaterial());
    this.potMesh.castShadow = true;
    this.group.add(this.potMesh);
    this.setPot(pot);
    scene.add(this.group);
    this.t = Math.random() * 10;
    this.smokeT = 0; this.emberT = 0; this.steamT = 0;
  }
  get burning() { return this.fuel > 0; }
  get wood() { return Math.ceil(this.fuel / FIRE_SECONDS_PER_WOOD); }
  setPot(on) { this.pot = !!on; this.potMesh.visible = this.pot; }
  // add one piece of wood; returns false if full
  addWood() {
    if (this.fuel + FIRE_SECONDS_PER_WOOD > FIRE_MAX_WOOD * FIRE_SECONDS_PER_WOOD + 0.01) return false;
    this.fuel += FIRE_SECONDS_PER_WOOD;
    return true;
  }
  update(dt, fx) {
    this.t += dt;
    const was = this.fuel > 0;
    if (this.eternal) this.fuel = FIRE_MAX_WOOD * FIRE_SECONDS_PER_WOOD;
    else if (this.fuel > 0) this.fuel = Math.max(0, this.fuel - dt);
    const on = this.fuel > 0;
    this.flames.visible = on;
    this.charred.visible = !on;
    if (on) {
      flicker(this.flameParts, this.t, Math.min(1, 0.55 + this.fuel / 120) * (this.pot ? 0.8 : 1));
      this.flames.rotation.y += dt * 0.8;
      this.smokeT -= dt; this.emberT -= dt;
      if (this.smokeT <= 0) { this.smokeT = 0.35; fx.burst('smoke', { x: this.x, y: this.y + (this.pot ? 1.6 : 1.1), z: this.z }); }
      if (this.emberT <= 0) { this.emberT = 0.12; fx.burst('ember', { x: this.x, y: this.y + 0.5, z: this.z }); }
      if (this.pot) { this.steamT -= dt; if (this.steamT <= 0) { this.steamT = 1.1; fx.burst('smoke', { x: this.x, y: this.y + 1.15, z: this.z, color: 0xf4f4f4, scale: 0.45 }); } }
    }
    return was && !on; // just went out
  }
  dispose(scene) { scene.remove(this.group); }
}

// ---------------- House ----------------
// Level 1: stone hut with a thatched roof.
// Level 2: windows with shutters (glowing at night), a door, flower boxes.
// Level 3: half-timbered plaster upper walls, red clay tile roof, chimney.
// Level 4: covered porch with railing, steps, barrel and a hanging lantern.
// Level 5: flag, lantern posts, garden beds, picket fence, stone path.
const STONE = [0x9d978d, 0x8c867d, 0xaba599, 0x827c73];
const TIMBER = 0x5e3b20, PLASTER = 0xf1e4c6, THATCH = [0xd8b45a, 0xc9a24a, 0xe2c26a], TILE = [0xc4532f, 0xb34627, 0xd0623a];
const SHUTTER = [0x6aa0b8, 0x6aa0b8, 0x3f8a5a, 0x3f8a5a, 0x2f6fa8];

function buildHouseModel(level) {
  const rng = new RNG(80 + level);
  const walls = new LP(81);
  const roof = new LP(82);
  const glass = new LP(83);
  const roofGlass = new LP(84); // gable windows: hidden with the roof when inside
  const W = HOUSE_W, D = HOUSE_D, H = 2.5, T = WALL_T;
  const plasterUp = level >= 3;
  // stone foundation plinth
  walls.add(G.box(W + 0.4, 0.6, D + 0.4), 0x7d776e, { p: [0, -0.2, 0] });
  // floor planks
  for (let i = 0; i < 9; i++) walls.add(G.box(W - T * 2, 0.06, (D - T * 2) / 9 - 0.02), i % 2 ? 0xa57a4c : 0x96693f, { p: [0, 0.11, -D / 2 + T + (i + 0.5) * (D - T * 2) / 9] });
  // walls: stone courses; from level 3 the upper half is plaster between timber
  const rows = 6;
  const course = (x0, x1, z0, z1, horizontal, skip) => {
    for (let r = 0; r < rows; r++) {
      const y = 0.1 + (r + 0.5) * (H / rows);
      const len = horizontal ? x1 - x0 : z1 - z0;
      if (plasterUp && r >= 3) {
        // plaster panels, split around openings
        const step = 0.2;
        let start = null;
        for (let pos = 0; pos <= len + 1e-6; pos += step) {
          const mid = Math.min(pos + step / 2, len);
          const c = horizontal ? x0 + mid : z0 + mid;
          const blocked = pos >= len - 1e-6 || (skip && skip(c, y));
          if (!blocked && start === null) start = pos;
          if ((blocked || pos + step > len + 1e-6) && start !== null) {
            const end = blocked ? pos : len;
            const l = end - start, m = (start + end) / 2;
            if (l > 0.05) walls.add(G.box(horizontal ? l : T * 0.9, H / rows, horizontal ? T * 0.9 : l), PLASTER, { p: [horizontal ? x0 + m : (x0 + x1) / 2, y, horizontal ? (z0 + z1) / 2 : z0 + m], shade: 0.03 });
            start = null;
          }
        }
        continue;
      }
      let pos = 0;
      const off = r % 2 ? 0.35 : 0;
      while (pos < len - 0.01) {
        const bl = Math.min(len - pos, 0.7 + rng.range(-0.15, 0.25) - (pos === 0 ? off : 0));
        const mid = pos + bl / 2;
        const cx = horizontal ? x0 + mid : (x0 + x1) / 2;
        const cz = horizontal ? (z0 + z1) / 2 : z0 + mid;
        if (!(skip && skip(horizontal ? cx : cz, y))) {
          walls.add(G.box(horizontal ? bl - 0.04 : T, H / rows - 0.04, horizontal ? T : bl - 0.04), rng.pick(STONE), { p: [cx, y, cz], jitter: 0.04, shade: 0.06 });
        }
        pos += bl;
      }
    }
  };
  const win = level >= 2, frontWin = level >= 3;
  const inWin = (c, y) => y > 1.0 && y < 1.9 && Math.abs(c) < 0.45;
  const sideSkip = (c, y) => win && inWin(c, y);
  const frontSkip = (c, y) => (Math.abs(c) < DOOR_W / 2 && y < 2.05) || (frontWin && y > 1.0 && y < 1.9 && Math.abs(Math.abs(c) - 2.1) < 0.4);
  course(-W / 2, W / 2, -D / 2, -D / 2 + T, true, sideSkip);                      // back
  course(-W / 2, -W / 2 + T, -D / 2 + T, D / 2 - T, false, sideSkip);             // left
  course(W / 2 - T, W / 2, -D / 2 + T, D / 2 - T, false, sideSkip);               // right
  course(-W / 2, W / 2, D / 2 - T, D / 2, true, frontSkip);                       // front with door
  // timber framing for plaster walls
  if (plasterUp) {
    const yb = 0.1 + H / 2;
    for (const z of [-D / 2 + T / 2, D / 2 - T / 2]) walls.add(G.box(W + 0.06, 0.14, T + 0.08), TIMBER, { p: [0, yb, z] });
    for (const x of [-W / 2 + T / 2, W / 2 - T / 2]) walls.add(G.box(T + 0.08, 0.14, D + 0.06), TIMBER, { p: [x, yb, 0] });
    for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) walls.add(G.box(0.22, H / 2 + 0.1, 0.22), TIMBER, { p: [x * 0.985, yb + H / 4, z * 0.985] });
    // diagonal braces on the sides
    for (const s of [-1, 1]) for (const zz of [-1, 1]) walls.add(G.box(0.1, 1.3, 0.12), TIMBER, { p: [s * (W / 2 + 0.02), yb + H / 4, zz * D * 0.3], r: [zz * 0.75, 0, 0] });
  }
  // door frame + lintel
  walls.add(G.box(DOOR_W + 0.5, 0.22, T + 0.06), TIMBER, { p: [0, 2.12, D / 2 - T / 2] });
  walls.add(G.box(0.14, 2.05, T + 0.06), TIMBER, { p: [-DOOR_W / 2 - 0.05, 1.05, D / 2 - T / 2] });
  walls.add(G.box(0.14, 2.05, T + 0.06), TIMBER, { p: [DOOR_W / 2 + 0.05, 1.05, D / 2 - T / 2] });
  if (level >= 2) {
    // a plank door swung open into the room
    const lw = DOOR_W - 0.1, z0 = D / 2 - T;
    for (let k = 0; k < 4; k++) walls.add(G.box(0.08, 1.95, lw / 4 - 0.02), k % 2 ? 0x8b5a32 : 0x7a4e2a, { p: [-DOOR_W / 2 + 0.06, 1.08, z0 - (k + 0.5) * lw / 4] });
    for (const y of [0.5, 1.6]) walls.add(G.box(0.1, 0.1, lw), 0x4a3018, { p: [-DOOR_W / 2 + 0.12, y, z0 - lw / 2] });
  }
  // windows: frame, glowing glass, shutters
  const shutter = SHUTTER[level - 1] ?? 0x6aa0b8;
  const addWindow = (x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const P = (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
    glass.add(G.box(0.86, 0.86, 0.06), 0xffffff, { p: P(0, 1.45, 0), r: [0, ry, 0] });
    for (const [lx, ly, w, h] of [[0, 1.0, 1.06, 0.1], [0, 1.9, 1.06, 0.1], [-0.48, 1.45, 0.1, 0.9], [0.48, 1.45, 0.1, 0.9], [0, 1.45, 0.06, 0.86], [0, 1.45, 0.86, 0.06]]) {
      walls.add(G.box(w, h, T + 0.08), TIMBER, { p: P(lx, ly, 0), r: [0, ry, 0] });
    }
    for (const side of [-1, 1]) {
      walls.add(G.box(0.42, 0.92, 0.05), shutter, { p: P(side * 0.74, 1.45, T / 2 + 0.06), r: [0, ry, 0] });
      walls.add(G.box(0.36, 0.05, 0.06), 0xffffff, { p: P(side * 0.74, 1.45, T / 2 + 0.09), r: [0, ry, 0] });
    }
    // flower box
    walls.add(G.box(1.0, 0.16, 0.26), 0x7a5232, { p: P(0, 0.9, T / 2 + 0.14), r: [0, ry, 0] });
    walls.add(G.box(0.92, 0.08, 0.18), 0x5d9c3e, { p: P(0, 1.0, T / 2 + 0.14), r: [0, ry, 0] });
    for (let k = -1; k <= 1; k++) walls.add(G.octa(0.08), [0xff5a6e, 0xffd04a, 0xff8a3d][k + 1], { p: P(k * 0.3, 1.08, T / 2 + 0.14) });
  };
  if (win) {
    addWindow(0, -D / 2 + T / 2, Math.PI);
    addWindow(-W / 2 + T / 2, 0, -Math.PI / 2);
    addWindow(W / 2 - T / 2, 0, Math.PI / 2);
  }
  if (frontWin) { addWindow(-2.1, D / 2 - T / 2, 0); addWindow(2.1, D / 2 - T / 2, 0); }
  // top beams
  walls.add(G.box(W + 0.2, 0.2, 0.25), TIMBER, { p: [0, H + 0.15, D / 2 - 0.1] });
  walls.add(G.box(W + 0.2, 0.2, 0.25), TIMBER, { p: [0, H + 0.15, -D / 2 + 0.1] });

  // ---- interior ----
  const bx = -W / 2 + T + 0.6, bz = -D / 2 + T + 1.1;
  if (level >= 3) {
    walls.add(G.box(1.08, 0.35, 2.08), 0x6f4a2a, { p: [bx, 0.28, bz] });
    walls.add(G.box(0.98, 0.16, 1.96), 0xeee2c8, { p: [bx, 0.52, bz] });
    walls.add(G.box(1.0, 0.06, 1.3), 0xc0392b, { p: [bx, 0.62, bz + 0.3] });
    walls.add(G.box(1.08, 0.75, 0.1), 0x6f4a2a, { p: [bx, 0.5, bz - 1.02] });
    walls.add(G.box(1.8, 0.03, 1.3), 0xb0453a, { p: [0.4, 0.15, 0.4] }); // rug
    walls.add(G.box(1.4, 0.03, 0.9), 0xe0b25a, { p: [0.4, 0.16, 0.4] });
  } else {
    walls.add(G.box(1.0, 0.25, 2.0), 0xd9b45a, { p: [bx, 0.25, bz] });
    walls.add(G.box(1.04, 0.12, 2.04), 0x7a5232, { p: [bx, 0.12, bz] });
  }
  walls.add(G.box(0.7, 0.14, 0.4), 0xeee2c8, { p: [bx, level >= 3 ? 0.66 : 0.42, bz - 0.75] });
  // crate table + lantern
  walls.add(G.box(0.7, 0.55, 0.6), 0xa87a48, { p: [W / 2 - T - 0.5, 0.38, -D / 2 + T + 0.45] });
  walls.add(G.cyl(0.08, 0.1, 0.22, 6), 0xe0b040, { p: [W / 2 - T - 0.5, 0.77, -D / 2 + T + 0.45] });
  if (level >= 2) {
    // table and stool
    walls.add(G.box(0.9, 0.06, 0.6), 0x8b5a32, { p: [W / 2 - T - 0.7, 0.78, 0.5] });
    for (const [x, z] of [[-0.38, -0.24], [0.38, -0.24], [-0.38, 0.24], [0.38, 0.24]]) walls.add(G.box(0.06, 0.65, 0.06), 0x6f4a2a, { p: [W / 2 - T - 0.7 + x, 0.45, 0.5 + z] });
    walls.add(G.cyl(0.18, 0.18, 0.4, 6), 0x8b5a32, { p: [W / 2 - T - 1.4, 0.32, 0.5] });
    walls.add(G.cyl(0.08, 0.06, 0.12, 6), 0xd9d2c0, { p: [W / 2 - T - 0.6, 0.87, 0.45] });
  }
  if (level >= 4) {
    // shelf with jars
    walls.add(G.box(1.4, 0.06, 0.3), 0x6f4a2a, { p: [0.6, 1.55, -D / 2 + T + 0.16] });
    for (let k = 0; k < 4; k++) walls.add(G.cyl(0.07, 0.07, 0.2, 6), [0xd96a3a, 0x6aa84a, 0xe0b040, 0x4a8ad8][k], { p: [0.1 + k * 0.33, 1.68, -D / 2 + T + 0.16] });
  }

  // ---- porch (level 4+) ----
  if (level >= 4) {
    walls.add(G.box(W, 0.14, 1.6), 0x96693f, { p: [0, 0.07, D / 2 + 0.8] });
    for (let i = 0; i < 8; i++) walls.add(G.box(0.03, 0.15, 1.6), 0x7a5232, { p: [-W / 2 + (i + 0.5) * W / 8, 0.075, D / 2 + 0.8] });
    // steps
    walls.add(G.box(1.4, 0.1, 0.4), 0x8b5e34, { p: [0, -0.05, D / 2 + 1.8] });
    // posts and railing with a gap for the steps
    for (const x of [-W / 2 + 0.1, -0.85, 0.85, W / 2 - 0.1]) walls.add(G.box(0.14, 2.45, 0.14), TIMBER, { p: [x, 1.25, D / 2 + 1.5] });
    for (const s of [-1, 1]) {
      walls.add(G.box(W / 2 - 0.95, 0.08, 0.08), 0x7a5232, { p: [s * (W / 4 + 0.43), 0.75, D / 2 + 1.5] });
      walls.add(G.box(W / 2 - 0.95, 0.06, 0.06), 0x7a5232, { p: [s * (W / 4 + 0.43), 0.4, D / 2 + 1.5] });
      for (let k = 0; k < 5; k++) walls.add(G.box(0.05, 0.6, 0.05), 0x8b5e34, { p: [s * (0.85 + (k + 0.5) * (W / 2 - 0.95) / 5), 0.45, D / 2 + 1.5] });
      walls.add(G.box(0.08, 0.08, 1.4), 0x7a5232, { p: [s * (W / 2 - 0.1), 0.75, D / 2 + 0.8] });
    }
    walls.add(G.cyl(0.3, 0.3, 0.75, 8), 0xa87a48, { p: [W / 2 - 0.6, 0.5, D / 2 + 0.6] });
    walls.add(G.cyl(0.31, 0.31, 0.06, 8), 0x555555, { p: [W / 2 - 0.6, 0.7, D / 2 + 0.6] });
    walls.add(G.cyl(0.31, 0.31, 0.06, 8), 0x555555, { p: [W / 2 - 0.6, 0.32, D / 2 + 0.6] });
    // porch roof (in the roof group)
    roof.add(G.box(W + 0.5, 0.1, 1.9), TILE[0], { p: [0, 2.68, D / 2 + 0.9], r: [0.22, 0, 0] });
    for (let i = 0; i < 6; i++) roof.add(G.box(W + 0.5, 0.06, 0.06), TILE[2], { p: [0, 2.75 - i * 0.07, D / 2 + 0.15 + i * 0.32], r: [0.22, 0, 0] });
    // hanging lantern (glows)
    // (hangs from the porch roof, so it belongs to the roof group)
    roof.add(G.cyl(0.01, 0.01, 0.3, 3), 0x333333, { p: [-1.6, 2.35, D / 2 + 1.2] });
    roof.add(G.box(0.2, 0.06, 0.2), 0x333333, { p: [-1.6, 2.18, D / 2 + 1.2] });
    roofGlass.add(G.box(0.16, 0.24, 0.16), 0xffffff, { p: [-1.6, 2.02, D / 2 + 1.2] });
  }
  // ---- level 5 garden ----
  if (level >= 5) {
    for (const x of [-W / 2 - 0.2, W / 2 + 0.2]) {
      walls.add(G.cyl(0.06, 0.07, 1.8, 5), 0x333333, { p: [x, 0.9, D / 2 + 2.0] });
      walls.add(G.box(0.26, 0.06, 0.26), 0x333333, { p: [x, 1.86, D / 2 + 2.0] });
      glass.add(G.box(0.2, 0.3, 0.2), 0xffffff, { p: [x, 2.05, D / 2 + 2.0] });
      walls.add(G.cone(0.2, 0.18, 4), 0x333333, { p: [x, 2.3, D / 2 + 2.0], r: [0, Math.PI / 4, 0] });
    }
    // flower beds along the sides
    for (const s of [-1, 1]) {
      walls.add(G.box(0.6, 0.18, D - 0.6), 0x6b4a2e, { p: [s * (W / 2 + 0.55), 0.0, 0] });
      walls.add(G.box(0.52, 0.06, D - 0.7), 0x4b3626, { p: [s * (W / 2 + 0.55), 0.1, 0] });
      for (let k = 0; k < 8; k++) {
        const z = -D / 2 + 0.6 + k * (D - 1.2) / 7;
        walls.add(G.cyl(0.015, 0.015, 0.3, 3), 0x3f8a3a, { p: [s * (W / 2 + 0.55), 0.25, z] });
        walls.add(G.octa(0.09), [0xff5a6e, 0xffd04a, 0xb57bff, 0xff8a3d, 0xffffff][k % 5], { p: [s * (W / 2 + 0.55), 0.42, z] });
      }
    }
    // stepping-stone path
    for (let k = 0; k < 3; k++) walls.add(G.cyl(0.3, 0.32, 0.12, 7), 0xb0aaa0, { p: [((k % 2) - 0.5) * 0.2, -0.08, D / 2 + 2.4 + k * 0.7] });
    // picket fence pieces flanking the path
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      walls.add(G.box(0.08, 0.6, 0.04), 0xf4efe4, { p: [s * (1.2 + k * 0.32), 0.2, D / 2 + 2.25] });
      walls.add(G.cone(0.05, 0.08, 4), 0xf4efe4, { p: [s * (1.2 + k * 0.32), 0.54, D / 2 + 2.25] });
    }
    for (const s of [-1, 1]) walls.add(G.box(1.2, 0.05, 0.03), 0xf4efe4, { p: [s * 1.68, 0.32, D / 2 + 2.27] });
  }

  // ---- roof ----
  const ridgeH = 1.75 + (level >= 3 ? 0.15 : 0);
  const over = 0.45;
  const halfSpan = W / 2 + over;
  const slopeLen = Math.hypot(halfSpan, ridgeH);
  const ang = Math.atan2(ridgeH, halfSpan);
  const Ld = D + over * 2;
  if (level < 3) {
    // shaggy thatch: overlapping straw layers
    const layers = 5;
    for (const s of [-1, 1]) {
      for (let i = 0; i < layers; i++) {
        const t0 = i / layers, len = slopeLen / layers + 0.25;
        const cxl = halfSpan * (1 - (t0 + 0.5 / layers)), cyl = ridgeH * (t0 + 0.5 / layers);
        roof.add(G.box(len, 0.26, Ld + (i === 0 ? 0.1 : 0)), THATCH[i % 3], { p: [s * cxl, H + 0.25 + cyl, 0], r: [0, 0, -s * ang], jitter: 0.12, jitterY: 0.5, shade: 0.1 });
      }
      // ragged straw tips at the eaves
      for (let k = 0; k < 14; k++) roof.add(G.cone(0.12, 0.35, 3), THATCH[k % 3], { p: [s * (halfSpan + 0.02), H + 0.12, -Ld / 2 + (k + 0.5) * Ld / 14], r: [0, 0, s * (Math.PI - ang)] });
    }
    roof.add(G.box(0.5, 0.36, Ld + 0.2), 0xb58f3e, { p: [0, H + 0.3 + ridgeH, 0], r: [0, 0, Math.PI / 4], jitter: 0.06 });
    // rope ties
    for (const z of [-Ld / 2 + 0.6, 0, Ld / 2 - 0.6]) roof.add(G.box(0.55, 0.38, 0.06), 0x7a5a32, { p: [0, H + 0.3 + ridgeH, z], r: [0, 0, Math.PI / 4] });
  } else {
    // clay tiles in staggered rows
    const rowsN = 7, cols = 14;
    for (const s of [-1, 1]) {
      roof.add(G.box(slopeLen + 0.1, 0.08, Ld), 0x7a3a22, { p: [s * halfSpan / 2, H + 0.22 + ridgeH / 2, 0], r: [0, 0, -s * ang] });
      for (let i = 0; i < rowsN; i++) {
        const tt = (i + 0.5) / rowsN;
        const cx = s * halfSpan * (1 - tt), cy = H + 0.33 + ridgeH * tt;
        for (let j = 0; j < cols; j++) {
          const z = -Ld / 2 + (j + 0.5 + (i % 2) * 0.5) * Ld / cols;
          if (z > Ld / 2 - 0.1) continue;
          roof.add(G.cyl(0.13, 0.13, slopeLen / rowsN + 0.06, 5, 1), TILE[(i + j) % 3], { p: [cx, cy, z], r: [0, 0, -s * ang + Math.PI / 2], s: [1, 1, 0.55], shade: 0.05 });
        }
      }
    }
    roof.add(G.cyl(0.2, 0.2, Ld + 0.2, 6), 0x9a3a22, { p: [0, H + 0.38 + ridgeH, 0], r: [Math.PI / 2, 0, 0] });
  }
  // gables (plaster + timber from level 3, planks before)
  for (const zz of [D / 2 - T / 2, -D / 2 + T / 2]) {
    const gcol = level >= 3 ? PLASTER : 0x9a7a52;
    roof.tris([[-W / 2, H + 0.25, zz + 0.2], [W / 2, H + 0.25, zz + 0.2], [0, H + 0.25 + ridgeH - 0.1, zz + 0.2]], gcol, 0.02);
    roof.tris([[W / 2, H + 0.25, zz - 0.2], [-W / 2, H + 0.25, zz - 0.2], [0, H + 0.25 + ridgeH - 0.1, zz - 0.2]], gcol, 0.02);
    if (level >= 3) {
      roof.add(G.box(0.12, ridgeH - 0.1, 0.46), TIMBER, { p: [0, H + 0.25 + (ridgeH - 0.1) / 2, zz] });
      roofGlass.add(G.cyl(0.24, 0.24, 0.46, 8), 0xffffff, { p: [0, H + 0.9, zz], r: [Math.PI / 2, 0, 0] });
      roof.add(G.cyl(0.3, 0.3, 0.42, 8), TIMBER, { p: [0, H + 0.9, zz], r: [Math.PI / 2, 0, 0] });
    }
  }
  if (level >= 3) {
    // chimney
    roof.add(G.box(0.7, 2.2, 0.7), 0x8c867d, { p: [W / 2 - 1.2, H + 1.6, -D / 2 + 1.2], jitter: 0.05 });
    roof.add(G.box(0.85, 0.15, 0.85), 0x6e6860, { p: [W / 2 - 1.2, H + 2.75, -D / 2 + 1.2] });
  }
  if (level >= 5) {
    roof.add(G.cyl(0.04, 0.04, 1.8, 5), TIMBER, { p: [0, H + ridgeH + 1.2, D / 2] });
    roof.tris([[0, H + ridgeH + 2.05, D / 2], [1.0, H + ridgeH + 1.78, D / 2], [0, H + ridgeH + 1.5, D / 2]], 0xe04a3a);
    roof.tris([[0, H + ridgeH + 2.05, D / 2], [0, H + ridgeH + 1.5, D / 2], [1.0, H + ridgeH + 1.78, D / 2]], 0xc23a2c);
    roof.add(G.octa(0.08), 0xffd04a, { p: [0, H + ridgeH + 2.15, D / 2] });
    // weathervane rooster on the back of the ridge
    roof.add(G.cyl(0.02, 0.02, 0.7, 4), 0x333333, { p: [0, H + ridgeH + 0.75, -D / 2 + 0.3] });
    roof.add(G.box(0.4, 0.2, 0.03), 0x333333, { p: [0.05, H + ridgeH + 1.1, -D / 2 + 0.3] });
  }

  const wm = new THREE.Mesh(walls.build(), flatMaterial());
  wm.castShadow = true; wm.receiveShadow = true;
  const rm = new THREE.Mesh(roof.build(), flatMaterial());
  rm.castShadow = true; rm.receiveShadow = true;
  const gm = new THREE.Mesh(glass.build(), new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6f8ea6, emissive: 0xffa646, emissiveIntensity: 0, roughness: 0.25, flatShading: true }));
  // roof glass shares the window material (same night glow) and rides on the roof mesh
  const rg = new THREE.Mesh(roofGlass.build(), gm.material);
  rm.add(rg);
  return { walls: wm, roof: rm, glass: gm, roofGlass: rg, chimney: level >= 3 ? new THREE.Vector3(W / 2 - 1.2, H + 2.9, -D / 2 + 1.2) : null };
}

export class House {
  constructor(scene, colliders, x, z, rot, floorY, level = 1) {
    this.scene = scene; this.colliders = colliders;
    this.x = x; this.z = z; this.rot = rot; this.floorY = floorY; this.level = level;
    this.group = new THREE.Group();
    this.group.position.set(x, floorY, z);
    this.group.rotation.y = rot * Math.PI / 2;
    scene.add(this.group);
    this.cols = [];
    this.rebuild();
    this.makeColliders();
    this.smokeT = 0;
    this.glowK = 0;
  }
  rebuild() {
    if (this.model) {
      for (const m of [this.model.walls, this.model.roof, this.model.glass]) { this.group.remove(m); m.geometry.dispose(); }
      this.model.roofGlass.geometry.dispose();
      this.model.glass.material.dispose();
    }
    this.model = buildHouseModel(this.level);
    this.group.add(this.model.walls, this.model.roof, this.model.glass);
  }
  // local -> world (rotation is a multiple of 90°)
  toWorld(lx, lz) {
    const a = this.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    return { x: this.x + lx * c + lz * s, z: this.z - lx * s + lz * c };
  }
  toLocal(x, z) {
    const a = this.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    const dx = x - this.x, dz = z - this.z;
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  makeColliders() {
    for (const c of this.cols) this.colliders.remove(c);
    this.cols = [];
    const W = HOUSE_W, D = HOUSE_D, T = WALL_T;
    const segs = [
      [-W / 2, W / 2, -D / 2, -D / 2 + T],
      [-W / 2, -W / 2 + T, -D / 2, D / 2],
      [W / 2 - T, W / 2, -D / 2, D / 2],
      [-W / 2, -DOOR_W / 2, D / 2 - T, D / 2],
      [DOOR_W / 2, W / 2, D / 2 - T, D / 2],
    ];
    for (const [x0, x1, z0, z1] of segs) {
      const a = this.toWorld(x0, z0), b = this.toWorld(x1, z1);
      this.cols.push(this.colliders.addBox(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z), { type: 'house' }));
    }
  }
  isInside(x, z, margin = 0) {
    const l = this.toLocal(x, z);
    return Math.abs(l.x) < HOUSE_W / 2 - WALL_T + margin && Math.abs(l.z) < HOUSE_D / 2 - WALL_T + margin + (margin > 0 ? 0 : 0.05);
  }
  onFootprint(x, z) {
    const l = this.toLocal(x, z);
    return Math.abs(l.x) < HOUSE_W / 2 + 0.2 && Math.abs(l.z) < HOUSE_D / 2 + (this.level >= 4 ? 1.6 : 0.2);
  }
  doorWorld(out = 1.6) { return this.toWorld(0, HOUSE_D / 2 + out); }
  bedWorld() { return this.toWorld(-HOUSE_W / 2 + WALL_T + 0.6, -HOUSE_D / 2 + WALL_T + 1.1); }
  setRoofVisible(v) { this.model.roof.visible = v; }
  upgrade() {
    if (this.level >= 5) return false;
    this.level++;
    this.rebuild();
    return true;
  }
  update(dt, fx, night = 0) {
    if (this.model.chimney) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.5;
        const c = this.model.chimney;
        const w = this.toWorld(c.x, c.z);
        fx.burst('smoke', { x: w.x, y: this.floorY + c.y, z: w.z, color: 0xb8b8b8 });
      }
    }
    // windows glow warmly in the evening
    this.glowK += (night - this.glowK) * Math.min(1, dt * 2);
    this.model.glass.material.emissiveIntensity = this.glowK * 2.2;
  }
  dispose() {
    for (const c of this.cols) this.colliders.remove(c);
    this.scene.remove(this.group);
    for (const m of [this.model.walls, this.model.roof, this.model.glass, this.model.roofGlass]) m.geometry.dispose();
    this.model.glass.material.dispose();
  }
}

// ---------------- Storage chest ----------------
let _chestGeo = null;
function chestGeos() {
  if (_chestGeo) return _chestGeo;
  const base = new LP(310), lid = new LP(311);
  base.add(G.box(1.0, 0.5, 0.64), 0x9a6a38, { p: [0, 0.27, 0] });
  for (let k = 0; k < 3; k++) base.add(G.box(1.02, 0.02, 0.66), 0x7a5028, { p: [0, 0.1 + k * 0.16, 0] });
  base.add(G.box(1.04, 0.08, 0.68), 0x5e3a1c, { p: [0, 0.05, 0] });
  for (const x of [-0.42, 0.42]) base.add(G.box(0.06, 0.52, 0.68), 0x8a8a92, { p: [x, 0.27, 0] });
  base.add(G.box(0.92, 0.04, 0.56), 0x2a1a0e, { p: [0, 0.5, 0] });
  lid.add(G.box(1.04, 0.16, 0.68), 0xa87440, { p: [0, 0.08, 0.34] });
  lid.add(G.box(1.0, 0.06, 0.6), 0xb98450, { p: [0, 0.18, 0.34] });
  for (const x of [-0.42, 0.42]) lid.add(G.box(0.06, 0.2, 0.7), 0x8a8a92, { p: [x, 0.1, 0.34] });
  lid.add(G.box(0.14, 0.16, 0.05), 0xd8b040, { p: [0, 0.0, 0.7] });
  _chestGeo = { base: base.build(), lid: lid.build() };
  return _chestGeo;
}

export const GRAND_CHEST_SLOTS = 30;
export class Chest {
  // grand: the big treasure chest of a planned base (30 slots, a size larger)
  constructor(scene, colliders, x, y, z, ry = 0, slots = null, grand = false) {
    const g = chestGeos();
    this.scene = scene; this.colliders = colliders;
    this.x = x; this.y = y; this.z = z; this.ry = ry;
    this.grand = !!grand;
    const n = this.grand ? GRAND_CHEST_SLOTS : CHEST_SLOTS;
    this.slots = new Array(n).fill(null);
    if (slots) slots.slice(0, n).forEach((s, i) => { this.slots[i] = s ? { ...s } : null; });
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    this.group.rotation.y = ry;
    if (this.grand) this.group.scale.setScalar(1.35);
    const base = new THREE.Mesh(g.base, flatMaterial()); base.castShadow = true; base.receiveShadow = true;
    this.hinge = new THREE.Group(); this.hinge.position.set(0, 0.52, -0.34);
    const lid = new THREE.Mesh(g.lid, flatMaterial()); lid.castShadow = true;
    this.hinge.add(lid);
    this.group.add(base, this.hinge);
    this.group.traverse(o => { o.userData.chest = this; });
    scene.add(this.group);
    this.collider = colliders.addCircle(x, z, this.grand ? 0.75 : 0.55, { type: 'chest', chest: this });
    this.open = false; this.openK = 0;
  }
  get used() { return this.slots.filter(Boolean).length; }
  update(dt) {
    this.openK = clamp(this.openK + (this.open ? dt * 3 : -dt * 3), 0, 1);
    this.hinge.rotation.x = -1.7 * (1 - Math.pow(1 - this.openK, 3));
  }
  dispose() { this.colliders.remove(this.collider); this.scene.remove(this.group); }
}

// ---------------- Fence segment ----------------
let _fenceGeo = null;
function fenceGeo() {
  if (_fenceGeo) return _fenceGeo;
  const lp = new LP(320);
  const rng = new RNG(320);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = -FENCE_LEN / 2 + 0.12 + i * (FENCE_LEN - 0.24) / (n - 1);
    const h = 1.15 + rng.range(-0.08, 0.1);
    lp.add(G.cyl(0.08, 0.09, h, 5), rng.pick([0x8b5e34, 0x7a5232, 0x96693f]), { p: [x, h / 2 - 0.05, 0] });
    lp.add(G.cone(0.09, 0.22, 5), 0x6f4a2a, { p: [x, h + 0.05, 0] });
  }
  for (const y of [0.35, 0.8]) lp.add(G.box(FENCE_LEN - 0.1, 0.08, 0.07), 0x6f4a2a, { p: [0, y, 0.09] });
  // rope lashings
  for (let i = 0; i < n; i += 2) lp.add(G.box(0.2, 0.06, 0.2), 0xc9a26a, { p: [-FENCE_LEN / 2 + 0.12 + i * (FENCE_LEN - 0.24) / (n - 1), 0.8, 0.05] });
  _fenceGeo = lp.build();
  return _fenceGeo;
}

export class Fence {
  constructor(scene, colliders, x, y, z, ry) {
    this.scene = scene; this.colliders = colliders;
    this.x = x; this.y = y; this.z = z; this.ry = ry;
    this.mesh = new THREE.Mesh(fenceGeo(), flatMaterial());
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.y = ry;
    this.mesh.userData.fence = this;
    scene.add(this.mesh);
    this.cols = [];
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let k = -2; k <= 2; k++) {
      const d = k * (FENCE_LEN / 2 - 0.25) / 2;
      this.cols.push(colliders.addCircle(x + c * d, z - s * d, 0.3, { type: 'fence', fence: this }));
    }
  }
  dispose() { for (const c of this.cols) this.colliders.remove(c); this.scene.remove(this.mesh); }
}

// ---------------- Tiki torch ----------------
let _tikiGeo = null;
function tikiGeo() {
  if (_tikiGeo) return _tikiGeo;
  const lp = new LP(330);
  lp.add(G.cyl(0.06, 0.08, 1.9, 5), 0x7a5232, { p: [0, 0.95, 0] });
  for (let k = 0; k < 4; k++) lp.add(G.cyl(0.075, 0.075, 0.05, 5), 0xc9a26a, { p: [0, 0.4 + k * 0.35, 0] });
  lp.add(G.cyl(0.16, 0.1, 0.3, 6), 0x6f4a2a, { p: [0, 1.95, 0] });
  lp.add(G.cyl(0.17, 0.17, 0.04, 6), 0xc9a26a, { p: [0, 2.1, 0] });
  lp.add(G.cyl(0.14, 0.14, 0.04, 6), 0x2a221c, { p: [0, 2.12, 0] });
  // carved face
  lp.add(G.box(0.04, 0.04, 0.04), 0x2a1a0e, { p: [-0.05, 1.98, 0.14] });
  lp.add(G.box(0.04, 0.04, 0.04), 0x2a1a0e, { p: [0.05, 1.98, 0.14] });
  lp.add(G.box(0.1, 0.03, 0.04), 0x2a1a0e, { p: [0, 1.88, 0.13] });
  // stone base
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; lp.add(G.dode(0.1, 0), 0x8f8a82, { p: [Math.cos(a) * 0.18, 0.05, Math.sin(a) * 0.18] }); }
  _tikiGeo = lp.build();
  return _tikiGeo;
}

export class Tiki {
  constructor(scene, colliders, x, y, z) {
    this.scene = scene; this.colliders = colliders;
    this.x = x; this.y = y; this.z = z;
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    const m = new THREE.Mesh(tikiGeo(), flatMaterial()); m.castShadow = true;
    this.group.add(m);
    const fl = makeFlames(0.55);
    this.flames = fl.group; this.flameParts = fl.parts;
    this.flames.position.y = 2.1;
    this.group.add(this.flames);
    this.group.traverse(o => { o.userData.tiki = this; });
    scene.add(this.group);
    this.collider = colliders.addCircle(x, z, 0.25, { type: 'tiki' });
    this.t = Math.random() * 10;
    this.emberT = 0;
  }
  get burning() { return true; }
  update(dt, fx) {
    this.t += dt;
    flicker(this.flameParts, this.t, 1);
    this.flames.rotation.y += dt;
    this.emberT -= dt;
    if (this.emberT <= 0) { this.emberT = 0.4; fx.burst('ember', { x: this.x, y: this.y + 2.3, z: this.z }); }
  }
  dispose() { this.colliders.remove(this.collider); this.scene.remove(this.group); }
}

// ---------------- Placement ghost ----------------
const PLACE = {
  house: { dist: 6.5, hw: HOUSE_W / 2 + 0.3, hd: HOUSE_D / 2 + 0.3, slope: 1.6, probeR: 1.0 },
  campfire: { dist: 2.0, hw: 0.7, hd: 0.7, slope: 0.8, probeR: 0.6 },
  chest: { dist: 1.8, hw: 0.55, hd: 0.4, slope: 0.6, probeR: 0.55 },
  fence: { dist: 2.0, hw: FENCE_LEN / 2, hd: 0.2, slope: 1.2, probeR: 0.3 },
  tiki: { dist: 1.6, hw: 0.25, hd: 0.25, slope: 1.0, probeR: 0.35 },
};

// systems register extra placeable kinds: footprint + ghost geometry
const CUSTOM = {};
export function registerPlaceable(kind, place, geoFn) { PLACE[kind] = { slope: 1.0, probeR: 0.6, dist: 3, ...place }; CUSTOM[kind] = geoFn; }
export function isCustomPlaceable(kind) { return !!CUSTOM[kind]; }
export function placeSpec(kind) { return PLACE[kind] || null; }

export class Placer {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.okMat = new THREE.MeshBasicMaterial({ color: 0x6cff8a, transparent: true, opacity: 0.38, depthWrite: false });
    this.badMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.38, depthWrite: false });
    this.kind = null;
    this.valid = false;
    this.rot = 0;
    this.ry = 0;
  }
  start(kind) {
    this.kind = kind;
    while (this.group.children.length) this.group.remove(this.group.children[0]);
    // the house ghost is built per placement: free the previous one
    for (const g of this.ownGeo || []) g.dispose();
    this.ownGeo = [];
    let geo;
    if (kind === 'house') {
      const m = buildHouseModel(1);
      geo = [m.walls.geometry, m.roof.geometry];
      this.ownGeo = geo;
      m.glass.geometry.dispose(); m.roofGlass.geometry.dispose(); m.glass.material.dispose();
    }
    else if (kind === 'chest') { const c = chestGeos(); geo = [c.base, c.lid]; }
    else if (kind === 'fence') geo = [fenceGeo()];
    else if (kind === 'tiki') geo = [tikiGeo()];
    else if (CUSTOM[kind]) { geo = CUSTOM[kind](); this.ownGeo = geo; }
    else { fireGeos(); geo = [_baseGeo]; }
    this.meshes = geo.map(g => { const mm = new THREE.Mesh(g, this.okMat); this.group.add(mm); return mm; });
    if (kind === 'chest') this.meshes[1].position.set(0, 0.52, -0.34);
    this.group.visible = true;
  }
  stop() { this.kind = null; this.group.visible = false; }
  // Evaluate placement in front of the player.
  update(player, world, game) {
    if (!this.kind) return;
    const P = PLACE[this.kind];
    const f = player.forward;
    const x = player.pos.x + f.x * P.dist, z = player.pos.z + f.z * P.dist;
    let rot = 0, ry = 0;
    if (this.kind === 'house') {
      // face the door toward the player, snapped to 90°
      const yaw = Math.atan2(player.pos.x - x, player.pos.z - z);
      rot = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
      ry = rot * Math.PI / 2;
    } else if (this.kind === 'fence') {
      // fence runs across the player's view, snapped to 15° steps
      ry = Math.round(player.yaw / (Math.PI / 12)) * (Math.PI / 12);
    } else if (this.kind === 'chest') ry = Math.atan2(player.pos.x - x, player.pos.z - z);
    else if (CUSTOM[this.kind]) { const yaw = Math.atan2(player.pos.x - x, player.pos.z - z); ry = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2); }
    this.rot = rot; this.ry = ry;
    const c = Math.cos(ry), s = Math.sin(ry);
    let minH = Infinity, maxH = -Infinity;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const lx = sx * P.hw, lz = sz * P.hd;
      const h = world.getHeight(x + lx * c + lz * s, z - lx * s + lz * c);
      minH = Math.min(minH, h); maxH = Math.max(maxH, h);
    }
    const floorY = this.kind === 'house' || (CUSTOM[this.kind] && P.floor === 'max') ? maxH + 0.05 : this.kind === 'fence' || CUSTOM[this.kind] ? minH + 0.02 : world.getHeight(x, z);
    let ok = minH > 0.35 && (maxH - minH) < P.slope;
    if (ok) {
      const probe = [[0, 0]];
      if (this.kind === 'house') for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) probe.push([sx * (P.hw - 0.8), sz * (P.hd - 0.8)]);
      if (this.kind === 'fence') probe.push([-P.hw + 0.3, 0], [P.hw - 0.3, 0]);
      for (const [px, pz] of probe) {
        const wx = x + px * c + pz * s, wz = z - px * s + pz * c;
        if (!world.colliders.free(wx, wz, P.probeR)) { ok = false; break; }
      }
      const r = Math.max(P.hw, P.hd);
      if (ok && game.house && Math.hypot(game.house.x - x, game.house.z - z) < r + 4.5 && this.kind === 'house') ok = false;
      if (ok && game.house && this.kind !== 'house' && game.house.onFootprint(x, z) && this.kind !== 'chest') ok = false;
      if (ok && this.kind === 'house' && Math.hypot(player.pos.x - x, player.pos.z - z) < 3.5) ok = false;
      if (ok) for (const cf of game.fires) if (Math.hypot(cf.x - x, cf.z - z) < r + 0.8) { ok = false; break; }
      if (ok && CUSTOM[this.kind]) for (const [px, pz] of [[-P.hw, -P.hd], [P.hw, -P.hd], [-P.hw, P.hd], [P.hw, P.hd], [0, P.hd], [0, -P.hd], [P.hw, 0], [-P.hw, 0]]) {
        if (!world.colliders.free(x + px * c + pz * s, z - px * s + pz * c, 0.3)) { ok = false; break; }
      }
      if (ok && game.structures && game.structures.overlaps(x, z, r)) ok = false;
      if (ok && game.house && CUSTOM[this.kind] && Math.hypot(game.house.x - x, game.house.z - z) < r + 4.2) ok = false;
    }
    this.valid = ok;
    this.pos = { x, z, y: floorY };
    this.group.position.set(x, floorY, z);
    this.group.rotation.y = ry;
    for (const m of this.meshes) m.material = ok ? this.okMat : this.badMat;
  }
}

// Preview object of the house (for icons).
export function houseModelGroup(level = 1) {
  const m = buildHouseModel(level);
  const g = new THREE.Group();
  g.add(m.walls, m.roof, m.glass);
  return g;
}
export function chestModelGroup() { const c = chestGeos(); const g = new THREE.Group(); const b = new THREE.Mesh(c.base, flatMaterial()); const l = new THREE.Mesh(c.lid, flatMaterial()); l.position.set(0, 0.52, -0.34); g.add(b, l); return g; }
export function fenceModelGroup() { const g = new THREE.Group(); g.add(new THREE.Mesh(fenceGeo(), flatMaterial())); return g; }
export function tikiModelGroup() { const g = new THREE.Group(); g.add(new THREE.Mesh(tikiGeo(), flatMaterial())); const fl = makeFlames(0.55); fl.group.position.y = 2.1; g.add(fl.group); return g; }
