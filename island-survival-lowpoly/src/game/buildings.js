// Campfires and the house.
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
export const HOUSE_W = 6.4, HOUSE_D = 5.2;
const WALL_T = 0.45;
const DOOR_W = 1.5;

function campfireBase() {
  const lp = new LP(61);
  const rng = new RNG(61);
  lp.add(G.cyl(0.55, 0.6, 0.04, 8), 0x3a2e26, { p: [0, 0.02, 0] });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    lp.add(G.dode(0.17, 0), rng.pick([0x8f8a82, 0x7a756d, 0xa39d93]), { p: [Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62], s: [1.2, 0.8, 1], jitter: 0.05 });
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.3;
    lp.add(G.cyl(0.06, 0.07, 0.8, 5), i % 2 ? 0x7a5232 : 0x8b5e34, { p: [Math.cos(a) * 0.15, 0.22, Math.sin(a) * 0.15], r: [0, -a, 1.15] });
  }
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
const flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
const flameMatInner = new THREE.MeshBasicMaterial({ color: 0xffd34a, toneMapped: false });
let _baseGeo = null, _charGeo = null;

export class Campfire {
  constructor(scene, x, y, z, fuel) {
    if (!_baseGeo) { _baseGeo = campfireBase(); _charGeo = charredLogs(); }
    this.x = x; this.y = y; this.z = z;
    this.fuel = fuel ?? 5 * FIRE_SECONDS_PER_WOOD;
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    const base = new THREE.Mesh(_baseGeo, flatMaterial());
    base.castShadow = true; base.receiveShadow = true;
    this.group.add(base);
    this.charred = new THREE.Mesh(_charGeo, flatMaterial());
    this.group.add(this.charred);
    this.flames = new THREE.Group();
    this.flames.position.y = 0.25;
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 5), flameMatOuter); f1.position.y = 0.4;
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 5), flameMatInner); f2.position.y = 0.32; f2.rotation.y = 0.6;
    const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), flameMatOuter); f3.position.set(0.15, 0.25, 0.1); f3.rotation.z = -0.3;
    const f4 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 4), flameMatOuter); f4.position.set(-0.14, 0.22, -0.08); f4.rotation.z = 0.35;
    this.flameParts = [f1, f2, f3, f4];
    this.flames.add(f1, f2, f3, f4);
    this.group.add(this.flames);
    scene.add(this.group);
    this.t = Math.random() * 10;
    this.smokeT = 0; this.emberT = 0;
  }
  get burning() { return this.fuel > 0; }
  get wood() { return Math.ceil(this.fuel / FIRE_SECONDS_PER_WOOD); }
  // add one piece of wood; returns false if full
  addWood() {
    if (this.fuel + FIRE_SECONDS_PER_WOOD > FIRE_MAX_WOOD * FIRE_SECONDS_PER_WOOD + 0.01) return false;
    this.fuel += FIRE_SECONDS_PER_WOOD;
    return true;
  }
  update(dt, fx) {
    this.t += dt;
    const was = this.fuel > 0;
    if (this.fuel > 0) this.fuel = Math.max(0, this.fuel - dt);
    const on = this.fuel > 0;
    this.flames.visible = on;
    this.charred.visible = !on;
    if (on) {
      const s = Math.min(1, 0.55 + this.fuel / 120);
      this.flameParts.forEach((f, i) => {
        const k = 1 + Math.sin(this.t * (9 + i * 3) + i) * 0.12 + Math.sin(this.t * 23 + i * 2) * 0.06;
        f.scale.set(s * (1 + (k - 1) * 0.5), s * k, s * (1 + (k - 1) * 0.5));
      });
      this.flames.rotation.y += dt * 0.8;
      this.smokeT -= dt; this.emberT -= dt;
      if (this.smokeT <= 0) { this.smokeT = 0.35; fx.burst('smoke', { x: this.x, y: this.y + 1.1, z: this.z }); }
      if (this.emberT <= 0) { this.emberT = 0.12; fx.burst('ember', { x: this.x, y: this.y + 0.5, z: this.z }); }
    }
    return was && !on; // just went out
  }
  dispose(scene) { scene.remove(this.group); }
}

// ---------------- House ----------------
function buildHouseModel(level) {
  const rng = new RNG(80 + level);
  const walls = new LP(81);
  const roof = new LP(82);
  const W = HOUSE_W, D = HOUSE_D, H = 2.5, T = WALL_T;
  const stoneCols = [0x9d978d, 0x8c867d, 0xaba599, 0x827c73];
  // stone foundation plinth
  walls.add(G.box(W + 0.4, 0.6, D + 0.4), 0x7d776e, { p: [0, -0.2, 0] });
  // floor planks
  for (let i = 0; i < 9; i++) walls.add(G.box(W - T * 2, 0.06, (D - T * 2) / 9 - 0.02), i % 2 ? 0xa57a4c : 0x96693f, { p: [0, 0.11, -D / 2 + T + (i + 0.5) * (D - T * 2) / 9] });
  // walls made of stone blocks in courses
  const course = (x0, x1, z0, z1, horizontal, skip) => {
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      const y = 0.1 + (r + 0.5) * (H / rows);
      const len = horizontal ? x1 - x0 : z1 - z0;
      let pos = 0;
      const off = r % 2 ? 0.35 : 0;
      while (pos < len - 0.01) {
        const bl = Math.min(len - pos, (r === 0 && pos === 0 ? 0.7 : 0.7) + rng.range(-0.15, 0.25) - (pos === 0 ? off : 0));
        const mid = pos + bl / 2;
        const cx = horizontal ? x0 + mid : (x0 + x1) / 2;
        const cz = horizontal ? (z0 + z1) / 2 : z0 + mid;
        const inSkip = skip && skip(horizontal ? cx : cz, y);
        if (!inSkip) {
          walls.add(G.box(horizontal ? bl - 0.04 : T, H / rows - 0.04, horizontal ? T : bl - 0.04), rng.pick(stoneCols), { p: [cx, y, cz], jitter: 0.04, shade: 0.06 });
        }
        pos += bl;
      }
    }
  };
  const win = level >= 2;
  const winSkip = (c, y) => win && Math.abs(c) < 0.45 && y > 1.0 && y < 1.9;
  course(-W / 2, W / 2, -D / 2, -D / 2 + T, true, winSkip);                      // back
  course(-W / 2, -W / 2 + T, -D / 2 + T, D / 2 - T, false, winSkip);             // left
  course(W / 2 - T, W / 2, -D / 2 + T, D / 2 - T, false, winSkip);               // right
  course(-W / 2, W / 2, D / 2 - T, D / 2, true, (c, y) => Math.abs(c) < DOOR_W / 2 && y < 2.05); // front with door
  // wooden lintel + door frame
  walls.add(G.box(DOOR_W + 0.5, 0.22, T + 0.06), 0x6f4a2a, { p: [0, 2.12, D / 2 - T / 2] });
  walls.add(G.box(0.14, 2.05, T + 0.06), 0x6f4a2a, { p: [-DOOR_W / 2 - 0.05, 1.05, D / 2 - T / 2] });
  walls.add(G.box(0.14, 2.05, T + 0.06), 0x6f4a2a, { p: [DOOR_W / 2 + 0.05, 1.05, D / 2 - T / 2] });
  // top beams
  walls.add(G.box(W + 0.2, 0.2, 0.25), 0x6f4a2a, { p: [0, H + 0.15, D / 2 - 0.1] });
  walls.add(G.box(W + 0.2, 0.2, 0.25), 0x6f4a2a, { p: [0, H + 0.15, -D / 2 + 0.1] });
  // gable stone triangles (front/back) — part of the roof group so they hide with it
  const ridgeH = 1.7 + (level >= 5 ? 0.25 : 0);
  // interior: straw bed, crate table, lantern
  walls.add(G.box(1.0, 0.25, 2.0), 0xd9b45a, { p: [-W / 2 + T + 0.6, 0.25, -D / 2 + T + 1.1] });
  walls.add(G.box(1.04, 0.12, 2.04), 0x7a5232, { p: [-W / 2 + T + 0.6, 0.12, -D / 2 + T + 1.1] });
  walls.add(G.box(0.7, 0.14, 0.4), 0xeee2c8, { p: [-W / 2 + T + 0.6, 0.42, -D / 2 + T + 0.35] });
  walls.add(G.box(0.7, 0.55, 0.6), 0xa87a48, { p: [W / 2 - T - 0.5, 0.38, -D / 2 + T + 0.45] });
  walls.add(G.cyl(0.08, 0.1, 0.22, 6), 0xe0b040, { p: [W / 2 - T - 0.5, 0.77, -D / 2 + T + 0.45] });
  // level details
  if (level >= 2) {
    for (const [x, z, ry] of [[0, -D / 2 - 0.05, 0], [-W / 2 - 0.05, 0, Math.PI / 2], [W / 2 + 0.05, 0, Math.PI / 2]]) {
      walls.add(G.box(1.1, 0.12, 0.3), 0x7a5232, { p: [x, 0.98, z], r: [0, ry, 0] });
      walls.add(G.box(1.0, 0.1, 0.2), 0x6aa84a, { p: [x, 1.08, z], r: [0, ry, 0] });
      for (let k = -1; k <= 1; k++) walls.add(G.octa(0.08), [0xff5a6e, 0xffd04a, 0xff8a3d][k + 1], { p: [x + Math.cos(ry) * k * 0.3, 1.16, z - Math.sin(ry) * k * 0.3] });
    }
  }
  if (level >= 4) {
    // porch with fence posts
    walls.add(G.box(W, 0.12, 1.6), 0x96693f, { p: [0, 0.06, D / 2 + 0.8] });
    for (const x of [-W / 2 + 0.1, -W / 2 + 1.3, W / 2 - 1.3, W / 2 - 0.1]) walls.add(G.box(0.12, 0.8, 0.12), 0x6f4a2a, { p: [x, 0.45, D / 2 + 1.5] });
    walls.add(G.box(W / 2 - 1.0, 0.08, 0.08), 0x7a5232, { p: [-W / 4 - 0.5, 0.7, D / 2 + 1.5] });
    walls.add(G.box(W / 2 - 1.0, 0.08, 0.08), 0x7a5232, { p: [W / 4 + 0.5, 0.7, D / 2 + 1.5] });
    walls.add(G.cyl(0.3, 0.3, 0.75, 8), 0xa87a48, { p: [W / 2 - 0.6, 0.45, D / 2 + 0.6] });
  }

  // roof (two pitched planes of planks + ridge)
  const over = 0.45;
  const halfSpan = W / 2 + over;
  const slopeLen = Math.hypot(halfSpan, ridgeH);
  const ang = Math.atan2(ridgeH, halfSpan);
  const planks = 7;
  for (const s of [-1, 1]) {
    for (let i = 0; i < planks; i++) {
      const z = -D / 2 - over + (i + 0.5) * ((D + over * 2) / planks);
      roof.add(G.box(slopeLen, 0.14, (D + over * 2) / planks - 0.03), i % 2 ? 0x8b5a32 : 0x9d6a3c, { p: [s * halfSpan / 2, H + 0.25 + ridgeH / 2, z], r: [0, 0, -s * ang] });
    }
  }
  roof.add(G.box(0.3, 0.3, D + over * 2 + 0.1), 0x6f4a2a, { p: [0, H + 0.3 + ridgeH, 0], r: [0, 0, Math.PI / 4] });
  // gables
  for (const zz of [D / 2 - T / 2, -D / 2 + T / 2]) {
    roof.tris([[-W / 2, H + 0.25, zz + 0.2], [W / 2, H + 0.25, zz + 0.2], [0, H + 0.25 + ridgeH - 0.1, zz + 0.2]], 0x9a7a52);
    roof.tris([[W / 2, H + 0.25, zz - 0.2], [-W / 2, H + 0.25, zz - 0.2], [0, H + 0.25 + ridgeH - 0.1, zz - 0.2]], 0x9a7a52);
  }
  if (level >= 3) {
    // chimney
    roof.add(G.box(0.7, 2.0, 0.7), 0x8c867d, { p: [W / 2 - 1.2, H + 1.5, -D / 2 + 1.2], jitter: 0.05 });
    roof.add(G.box(0.85, 0.15, 0.85), 0x6e6860, { p: [W / 2 - 1.2, H + 2.55, -D / 2 + 1.2] });
  }
  if (level >= 5) {
    roof.add(G.cyl(0.04, 0.04, 1.6, 5), 0x6f4a2a, { p: [0, H + ridgeH + 1.1, D / 2] });
    roof.tris([[0, H + ridgeH + 1.85, D / 2], [0.9, H + ridgeH + 1.6, D / 2], [0, H + ridgeH + 1.35, D / 2]], 0xe04a3a);
    roof.tris([[0, H + ridgeH + 1.85, D / 2], [0, H + ridgeH + 1.35, D / 2], [0.9, H + ridgeH + 1.6, D / 2]], 0xc23a2c);
    for (const x of [-DOOR_W / 2 - 0.45, DOOR_W / 2 + 0.45]) {
      walls.add(G.box(0.18, 0.28, 0.18), 0xffd36a, { p: [x, 2.0, D / 2 + 0.12] });
    }
  }
  const wm = new THREE.Mesh(walls.build(), flatMaterial());
  wm.castShadow = true; wm.receiveShadow = true;
  const rm = new THREE.Mesh(roof.build(), flatMaterial());
  rm.castShadow = true; rm.receiveShadow = true;
  return { walls: wm, roof: rm, chimney: level >= 3 ? new THREE.Vector3(W / 2 - 1.2, H + 2.7, -D / 2 + 1.2) : null };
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
  }
  rebuild() {
    if (this.model) { this.group.remove(this.model.walls); this.group.remove(this.model.roof); this.model.walls.geometry.dispose(); this.model.roof.geometry.dispose(); }
    this.model = buildHouseModel(this.level);
    this.group.add(this.model.walls, this.model.roof);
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
  update(dt, fx) {
    if (this.model.chimney) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.5;
        const c = this.model.chimney;
        const w = this.toWorld(c.x, c.z);
        fx.burst('smoke', { x: w.x, y: this.floorY + c.y, z: w.z, color: 0xb8b8b8 });
      }
    }
  }
  dispose() { for (const c of this.cols) this.colliders.remove(c); this.scene.remove(this.group); }
}

// Ghost preview for placing a campfire or house.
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
  }
  start(kind) {
    this.kind = kind;
    while (this.group.children.length) this.group.remove(this.group.children[0]);
    let geo;
    if (kind === 'house') {
      const m = buildHouseModel(1);
      geo = [m.walls.geometry, m.roof.geometry];
    } else {
      if (!_baseGeo) { _baseGeo = campfireBase(); _charGeo = charredLogs(); }
      geo = [_baseGeo];
    }
    this.meshes = geo.map(g => { const mm = new THREE.Mesh(g, this.okMat); this.group.add(mm); return mm; });
    this.group.visible = true;
  }
  stop() { this.kind = null; this.group.visible = false; }
  // Evaluate placement in front of the player.
  update(player, world, game) {
    if (!this.kind) return;
    const dist = this.kind === 'house' ? 6.5 : 2.0;
    const f = player.forward;
    const x = player.pos.x + f.x * dist, z = player.pos.z + f.z * dist;
    let rot = 0;
    if (this.kind === 'house') {
      // face the door toward the player, snapped to 90°
      const yaw = Math.atan2(player.pos.x - x, player.pos.z - z);
      rot = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
    }
    this.rot = rot;
    const hw = this.kind === 'house' ? HOUSE_W / 2 + 0.3 : 0.7, hd = this.kind === 'house' ? HOUSE_D / 2 + 0.3 : 0.7;
    let minH = Infinity, maxH = -Infinity;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const a = rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      const lx = sx * hw, lz = sz * hd;
      const h = world.getHeight(x + lx * c + lz * s, z - lx * s + lz * c);
      minH = Math.min(minH, h); maxH = Math.max(maxH, h);
    }
    const floorY = this.kind === 'house' ? maxH + 0.05 : world.getHeight(x, z);
    let ok = minH > 0.35 && (maxH - minH) < (this.kind === 'house' ? 1.6 : 0.8);
    if (ok) {
      // obstacles
      const r = this.kind === 'house' ? Math.max(hw, hd) : 0.8;
      const probe = [[0, 0]];
      if (this.kind === 'house') for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) probe.push([sx * (hw - 0.8), sz * (hd - 0.8)]);
      for (const [px, pz] of probe) {
        if (!world.colliders.free(x + px, z + pz, this.kind === 'house' ? 1.0 : 0.6)) { ok = false; break; }
      }
      if (ok && game.house && Math.hypot(game.house.x - x, game.house.z - z) < r + 4.5) ok = false;
      if (ok && this.kind === 'house' && Math.hypot(player.pos.x - x, player.pos.z - z) < 3.5) ok = false;
      if (ok) for (const cf of game.fires) if (Math.hypot(cf.x - x, cf.z - z) < r + 0.8) { ok = false; break; }
    }
    this.valid = ok;
    this.pos = { x, z, y: floorY };
    this.group.position.set(x, floorY, z);
    this.group.rotation.y = rot * Math.PI / 2;
    for (const m of this.meshes) m.material = ok ? this.okMat : this.badMat;
  }
}

// Preview object of the house (for icons).
export function houseModelGroup(level = 1) {
  const m = buildHouseModel(level);
  const g = new THREE.Group();
  g.add(m.walls, m.roof);
  return g;
}
