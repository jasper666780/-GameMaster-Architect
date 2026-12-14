// Decorative scatter: jungle trees, bushes, ferns, grass, flowers, rocks,
// shells, driftwood, coral and the shipwreck props. All instanced.
import * as THREE from 'three';
import * as N from '../models/nature.js';
import * as P from '../models/props.js';
import { flatMaterial, windMaterial } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';
import { trailDist } from './terrain.js';
import { tintGeo } from '../models/biome.js';

// how other islands look: density of each scatter type and colour tints
const BIOME_VEG = {
  jungle: { rocks: 1, bush: 1.4, fern: 1.6, grass: 1, flowers: 0.6, shells: 1, coral: 1 },
  swamp: { rocks: 0.6, bush: 1, fern: 1.2, grass: 1.2, flowers: 0.2, shells: 0.2, coral: 0.3, tint: [0x5a6a30, 0.35], grassPal: [0x6a8a3a, 0x5a7a34, 0x7a9040] },
  desert: { rocks: 1.4, bush: 0.25, fern: 0, grass: 0.25, flowers: 0, shells: 1, coral: 1, tint: [0xb8a060, 0.5], grassPal: [0xd8c07a, 0xc8b06a, 0xe0c888] },
  frozen: { rocks: 1.2, bush: 0.4, fern: 0, grass: 0.2, flowers: 0, shells: 0.3, coral: 0, tint: [0xe8f0f8, 0.55], grassPal: [0xc8d4d8, 0xb8c4c8, 0xd8e0e4] },
  volcanic: { rocks: 1.6, bush: 0.3, fern: 0.3, grass: 0.3, flowers: 0, shells: 0.2, coral: 0.4, tint: [0x5a5a40, 0.4], grassPal: [0x7a7a4a, 0x6a6a40, 0x8a8a58] },
  ancient: { rocks: 0.8, bush: 1, fern: 1, grass: 1, flowers: 1.4, shells: 1, coral: 1 },
  city: { rocks: 0.2, bush: 0.5, fern: 0.2, grass: 0.5, flowers: 1.2, shells: 0.6, coral: 0.6 },
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function instanced(geo, material, items, { cast = true, receive = true, layer = 0 } = {}) {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
  items.forEach((it, i) => {
    _e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    const sc = it.s ?? 1;
    if (typeof sc === 'number') _s.set(sc, sc, sc); else _s.set(sc[0], sc[1], sc[2]);
    _m.compose(_p.set(it.x, it.y, it.z), _q, _s);
    mesh.setMatrixAt(i, _m);
  });
  mesh.count = items.length;
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  if (layer) { mesh.layers.set(layer); }
  return mesh;
}

export class Vegetation {
  constructor(world) {
    this.world = world;
    const T = world.terrain;
    this.group = new THREE.Group();
    this.group.name = 'vegetation';
    const P = T.profile;
    const V = P ? BIOME_VEG[P.biome] : null;
    const RAD = P ? P.R + 8 : 100;
    const area = P ? (RAD / 100) ** 2 : 1;
    const cnt = (n, k) => Math.round(n * (V ? (V[k] ?? 1) * area : 1));
    const tint = g => (V && V.tint ? tintGeo(g, V.tint[0], V.tint[1]) : g);
    const rng = new RNG(P ? P.seed + 777 : 777);
    const occupied = world.occupied; // simple list of {x,z,r} kept clear
    const isFree = (x, z, r) => {
      for (const o of occupied) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz < (r + o.r) * (r + o.r)) return false; }
      return true;
    };
    const scatter = (count, zones, minDist, test, tries = 12) => {
      const out = [];
      for (let i = 0; i < count * tries && out.length < count; i++) {
        const a = rng.range(0, Math.PI * 2), rad = Math.sqrt(rng.next()) * RAD;
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        const zone = T.zone(x, z);
        if (!zones.includes(zone)) continue;
        if (test && !test(x, z)) continue;
        if (minDist && !isFree(x, z, minDist)) continue;
        out.push({ x, z, y: T.getHeight(x, z) });
      }
      return out;
    };
    const spawnClear = (x, z) => Math.hypot(x - T.spawn.x, z - T.spawn.z) > 7 && trailDist(x, z) > 1.8;
    const offTrail = (x, z) => trailDist(x, z) > 1.3;
    if (!P) this.addProps(world, rng);

    // Rocks (solid)
    const rockGeos = [N.rock(1, 1.0, true), N.rock(2, 1.3, false), N.rock(3, 0.8, true), N.rock(4, 1.6, false)].map(tint);
    const rockItems = rockGeos.map(() => []);
    for (const p of scatter(cnt(46, 'rocks'), ['grass', 'rock', 'beach'], 2.6, spawnClear)) {
      const k = rng.int(0, 3);
      const s = rng.range(0.6, 1.3);
      rockItems[k].push({ ...p, y: p.y - 0.15, ry: rng.range(0, 6.28), s });
      occupied.push({ x: p.x, z: p.z, r: 1.4 * s });
      world.colliders.addCircle(p.x, p.z, 1.0 * s * (k === 3 ? 1.4 : 1), { type: 'rock' });
    }
    // rocks dither away like foliage when the camera ends up behind/inside one
    const rockMat = windMaterial(0, 0, { fade: true, fadeR: 1.7 });
    rockGeos.forEach((g, k) => this.group.add(instanced(g, rockMat, rockItems[k])));

    // Bushes
    const bushGeos = [N.bush(1), N.bush(2, true), N.bush(3), N.bush(4, true)].map(tint);
    const bushMat = windMaterial(0.05, 0.2, { fade: true, fadeR: 1.4 });
    const bushItems = bushGeos.map(() => []);
    for (const p of scatter(cnt(170, 'bush'), ['grass'], 1.2, spawnClear)) {
      const k = rng.int(0, 3);
      bushItems[k].push({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.7, 1.3) });
    }
    bushGeos.forEach((g, k) => this.group.add(instanced(g, bushMat, bushItems[k])));

    // Ferns
    const fernGeo = N.fern(5);
    const fernItems = scatter(cnt(240, 'fern'), ['grass'], 0.6, (x, z) => T.getInland(x, z) > 0.8 && offTrail(x, z)).map(p => ({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.4) }));
    this.group.add(instanced(fernGeo, windMaterial(0.12, 0.0), fernItems, { cast: false, layer: 1 }));

    // Grass tufts (lots, no shadows, not reflected)
    const grassGeo = V && V.grassPal ? N.grassTuft(3, V.grassPal) : N.grassTuft(3);
    const grassItems = [], tallItems = [], dryItems = [];
    const gc = cnt(world.quality === 'low' ? 3000 : 9000, 'grass');
    for (let i = 0; i < gc * 3 && grassItems.length + tallItems.length + dryItems.length < gc; i++) {
      const a = rng.range(0, Math.PI * 2), rad = Math.sqrt(rng.next()) * (RAD - 2);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const zone = T.zone(x, z);
      const inl = T.getInland(x, z);
      if (trailDist(x, z) < 1.0) continue;
      const it = { x, z, y: T.getHeight(x, z) - 0.02, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.5) };
      if (zone === 'beach') { if (inl > 0.3 && rng.chance(0.35)) dryItems.push(it); continue; }
      if (zone !== 'grass') continue;
      if (inl > 0.97 && rng.chance(0.35)) tallItems.push({ ...it, s: rng.range(1.0, 1.6) });
      else if (inl < 0.6 && rng.chance(0.5)) dryItems.push(it);
      else grassItems.push(it);
    }
    const grassMat = windMaterial(0.9, 0.0, { side: THREE.DoubleSide });
    this.grass = instanced(grassGeo, grassMat, grassItems, { cast: false, layer: 1 });
    this.group.add(this.grass);
    this.grassTall = instanced(tint(N.tallGrass(5)), windMaterial(0.55, 0.0, { side: THREE.DoubleSide }), tallItems, { cast: false, layer: 1 });
    this.grassDry = instanced(N.grassTuft(9, [0xc9cf6a, 0xb8c25a, 0xd6d47c]), grassMat, dryItems, { cast: false, layer: 1 });
    this.grass.add(this.grassTall, this.grassDry);

    // Flowers
    const flowerGeos = [N.flower(1), N.flower(2), N.flower(3), N.flower(4)];
    const flowerItems = flowerGeos.map(() => []);
    for (const p of scatter(cnt(420, 'flowers'), ['grass'], 0, offTrail)) flowerItems[rng.int(0, 3)].push({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.9, 1.4) });
    flowerGeos.forEach((g, k) => this.group.add(instanced(g, windMaterial(0.6, 0.0), flowerItems[k], { cast: false, layer: 1 })));

    // Beach details: shells / starfish, driftwood
    const shellGeos = [N.shell(1), N.shell(2), N.shell(3), N.shell(4)];
    const shellItems = shellGeos.map(() => []);
    for (const p of scatter(cnt(90, 'shells'), ['beach'], 0)) shellItems[rng.int(0, 3)].push({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.9, 1.5) });
    shellGeos.forEach((g, k) => this.group.add(instanced(g, flatMaterial(), shellItems[k], { cast: false, layer: 1 })));
    const dwGeo = N.driftwood(7);
    const dwItems = scatter(cnt(14, 'shells'), ['beach'], 3, spawnClear).map(p => ({ ...p, ry: rng.range(0, 6.28) }));
    this.group.add(instanced(dwGeo, flatMaterial(), dwItems));

    // Coral & rocks under shallow water (seen through the water)
    const coralGeos = [N.coral(1), N.coral(2), N.coral(3)];
    const coralItems = coralGeos.map(() => []);
    const coralN = cnt(70, 'coral');
    for (let i = 0; i < 600 && coralItems.flat().length < coralN; i++) {
      const a = rng.range(0, Math.PI * 2), rad = P ? rng.range(P.R * 0.85, P.R * 1.35) : rng.range(70, 110);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const h = T.getHeight(x, z);
      if (h < -0.8 && h > -3.5) coralItems[rng.int(0, 2)].push({ x, z, y: h, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.6) });
    }
    coralGeos.forEach((g, k) => this.group.add(instanced(g, flatMaterial(), coralItems[k], { cast: false })));

  }

  // Hide small scatter (grass, flowers, shells…) inside an area, e.g. under the
  // house floor. Returns what was hidden so it can be restored later.
  clearArea(test) {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), hidden = [];
    this.group.traverse(o => {
      if (!o.isInstancedMesh) return;
      let changed = false;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        if (m.elements[0] !== 0 && test(p.x, p.z)) {
          hidden.push({ mesh: o, i, m: m.clone() });
          o.setMatrixAt(i, m.makeScale(0, 0, 0));
          changed = true;
        }
      }
      if (changed) o.instanceMatrix.needsUpdate = true;
    });
    return hidden;
  }
  restoreArea(hidden) {
    for (const h of hidden || []) { h.mesh.setMatrixAt(h.i, h.m); h.mesh.instanceMatrix.needsUpdate = true; }
  }

  addProps(world, rng) {
    const T = world.terrain;
    const sp = T.spawn;
    const place = (geo, x, z, ry, solid = 0.6, s = 1, sink = 0.05) => {
      const y = T.getHeight(x, z) - sink;
      const m = new THREE.Mesh(geo, flatMaterial());
      m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s);
      m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
      if (solid) world.colliders.addCircle(x, z, solid * s, { type: 'prop' });
      world.occupied.push({ x, z, r: solid * s + 1 });
      return m;
    };
    // Shipwreck lies on the beach west of the spawn point (as in the original).
    let wx = sp.x - 22, wz = sp.z - 2;
    for (let i = 0; i < 30 && T.getHeight(wx, wz) > 1.2; i++) wz += 1;
    const wreck = place(P.shipwreck(), wx, wz, 0.6, 0, 1, 0.5);
    wreck.rotation.z = 0.12;
    // colliders along the hull
    for (let k = -4; k <= 4; k += 2) {
      const lx = Math.sin(0.6) * k, lz = Math.cos(0.6) * k;
      world.colliders.addCircle(wx + lx, wz + lz, 1.5, { type: 'prop' });
    }
    world.occupied.push({ x: wx, z: wz, r: 6 });
    const bG = P.barrel(), cG = P.crate(), cG2 = P.crate(0.6);
    place(bG, sp.x + 9, sp.z - 4, 0.3, 0.42);
    place(bG, sp.x + 9.8, sp.z - 3.1, 1.2, 0.42);
    const tipped = place(bG, sp.x - 13, sp.z - 1, 0, 0.45);
    tipped.rotation.set(Math.PI / 2, 0.4, 0); tipped.position.y += 0.4;
    place(cG, sp.x + 6.5, sp.z - 6.5, 0.5, 0.55);
    place(cG2, sp.x + 7.3, sp.z - 5.6, 1.1, 0.45);
    place(cG, sp.x - 17, sp.z + 1.5, 0.2, 0.55);
    place(P.rowboat(), sp.x + 15, sp.z + 1.5, 2.2, 0.9, 1, 0.15);
  }
}
