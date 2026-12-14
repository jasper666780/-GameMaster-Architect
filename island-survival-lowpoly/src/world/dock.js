// A wooden pier on every coast: boats are built, moored and boarded here.
// The home island's pier starts broken and has to be repaired first.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';

export const DOCK_REPAIR_COST = { wood: 8, fiber: 4 };

export class Dock {
  constructor(world, scene, info, broken = false) {
    this.world = world;
    this.scene = scene;
    Object.assign(this, info); // a, land, end, yaw, len, width, y
    this.dir = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; // land -> sea
    this.broken = broken;
    this.mesh = null;
    this.build();
  }

  build() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const lp = new LP(700);
    const rng = new RNG(701);
    const L = this.len + 1, W = this.width;
    const T = this.world.terrain;
    // posts down to the sea floor every 2 m
    for (let d = 1; d <= L; d += 2) {
      for (const s of [-W / 2 + 0.15, W / 2 - 0.15]) {
        const wx = this.land.x + this.dir.x * d + this.dir.z * s, wz = this.land.z + this.dir.z * d - this.dir.x * s;
        const floor = Math.min(T.getHeight(wx, wz), this.y - 0.4);
        const h = this.y + 0.35 - floor;
        lp.add(G.cyl(0.11, 0.13, h, 6), 0x5e4028, { p: [s, floor + h / 2 - this.y, d] });
      }
    }
    // deck planks across the pier
    for (let d = 0; d < L; d += 0.42) {
      if (this.broken && (rng.chance(0.38) || (d > L * 0.55 && rng.chance(0.4)))) continue;
      lp.add(G.box(W, 0.09, 0.38), rng.pick([0x9d6a3c, 0x8b5a32, 0xa8764a]), { p: [0, 0, d + 0.2], r: [0, 0, this.broken ? rng.range(-0.08, 0.08) : rng.range(-0.015, 0.015)], jitter: 0.01 });
    }
    // stringers under the planks
    for (const s of [-W / 2 + 0.3, W / 2 - 0.3]) lp.add(G.box(0.14, 0.14, L), 0x6a4426, { p: [s, -0.12, L / 2] });
    // rails and a lamp post at the end
    if (!this.broken) {
      for (const s of [-W / 2, W / 2]) {
        lp.add(G.box(0.08, 0.08, L - 2), 0x7a5232, { p: [s, 0.8, L / 2 + 1] });
        for (let d = 2; d <= L; d += 2) lp.add(G.box(0.08, 0.8, 0.08), 0x7a5232, { p: [s, 0.4, d] });
      }
      lp.add(G.cyl(0.06, 0.08, 2.4, 5), 0x3a3a40, { p: [W / 2, 1.2, L - 0.3] });
      lp.add(G.box(0.3, 0.36, 0.3), 0xffd88a, { p: [W / 2, 2.5, L - 0.3] });
      // mooring bollards
      for (const s of [-W / 2 + 0.25, W / 2 - 0.25]) lp.add(G.cyl(0.12, 0.15, 0.4, 6), 0x2a2a30, { p: [s, 0.2, L - 0.6] });
    } else {
      for (const s of [-W / 2, W / 2]) lp.add(G.box(0.08, 0.08, 3), 0x7a5232, { p: [s, 0.8, 2.2], r: [0.1, 0, 0] });
    }
    const m = new THREE.Mesh(lp.build(), flatMaterial());
    m.position.set(this.land.x, this.y, this.land.z);
    m.rotation.y = this.yaw;
    m.castShadow = true; m.receiveShadow = true;
    m.userData.dock = this;
    this.scene.add(m);
    this.mesh = m;
  }

  setBroken(b) { this.broken = b; this.build(); }

  // local coordinates: along the pier from the land end, and across it
  local(x, z) {
    const dx = x - this.land.x, dz = z - this.land.z;
    return { along: dx * this.dir.x + dz * this.dir.z, side: dx * this.dir.z - dz * this.dir.x };
  }
  deckAt(x, z) {
    const l = this.local(x, z);
    if (l.along < -0.5 || l.along > this.len + 1 || Math.abs(l.side) > this.width / 2 + 0.05) return null;
    return this.y + 0.05;
  }
  onDeck(x, z) { return this.deckAt(x, z) != null; }
  // where a moored boat floats: alongside the end of the pier
  get mooring() {
    const d = this.len - 2.5, s = this.width / 2 + 2.0;
    return { x: this.land.x + this.dir.x * d + this.dir.z * s, z: this.land.z + this.dir.z * d - this.dir.x * s, yaw: this.yaw };
  }
  // a point on the pier next to the moored boat
  get boardPoint() {
    const d = this.len - 2.5, s = this.width / 2 - 0.5;
    return { x: this.land.x + this.dir.x * d + this.dir.z * s, z: this.land.z + this.dir.z * d - this.dir.x * s };
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
}
