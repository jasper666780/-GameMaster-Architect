// Decorative scatter: jungle trees, bushes, ferns, grass, flowers, rocks,
// shells, driftwood, coral and the shipwreck props. All instanced.
import * as THREE from 'three';
import * as N from '../models/nature.js';
import * as P from '../models/props.js';
import { flatMaterial, windMaterial } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';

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
    const rng = new RNG(777);
    const occupied = world.occupied; // simple list of {x,z,r} kept clear
    const isFree = (x, z, r) => {
      for (const o of occupied) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz < (r + o.r) * (r + o.r)) return false; }
      return true;
    };
    const scatter = (count, zones, minDist, test, tries = 12) => {
      const out = [];
      for (let i = 0; i < count * tries && out.length < count; i++) {
        const a = rng.range(0, Math.PI * 2), rad = Math.sqrt(rng.next()) * 100;
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        const zone = T.zone(x, z);
        if (!zones.includes(zone)) continue;
        if (test && !test(x, z)) continue;
        if (minDist && !isFree(x, z, minDist)) continue;
        out.push({ x, z, y: T.getHeight(x, z) });
      }
      return out;
    };
    const spawnClear = (x, z) => Math.hypot(x - T.spawn.x, z - T.spawn.z) > 7;
    this.addProps(world, rng);

    // Jungle trees inland (solid: register colliders)
    const jt = [N.jungleTree(1), N.jungleTree(2), N.jungleTree(3)];
    const jtMat = windMaterial(0.0035, 3.5, { fade: true, fadeR: 4.6 });
    const jtItems = [[], [], []];
    for (const p of scatter(46, ['grass'], 4.0, (x, z) => T.getInland(x, z) > 0.92 && T.getHeight(x, z) < 13 && Math.hypot(x - T.spawn.x, z - T.spawn.z) > 22)) {
      const k = rng.int(0, 2);
      jtItems[k].push({ ...p, y: p.y - 0.1, ry: rng.range(0, 6.28), s: rng.range(0.85, 1.25) });
      occupied.push({ x: p.x, z: p.z, r: 1.6 });
      world.colliders.addCircle(p.x, p.z, 0.45, { type: 'tree' });
    }
    jt.forEach((g, k) => this.group.add(instanced(g, jtMat, jtItems[k])));

    // Rocks (solid)
    const rockGeos = [N.rock(1, 1.0, true), N.rock(2, 1.3, false), N.rock(3, 0.8, true), N.rock(4, 1.6, false)];
    const rockItems = rockGeos.map(() => []);
    for (const p of scatter(46, ['grass', 'rock', 'beach'], 2.6, spawnClear)) {
      const k = rng.int(0, 3);
      const s = rng.range(0.6, 1.3);
      rockItems[k].push({ ...p, y: p.y - 0.15, ry: rng.range(0, 6.28), s });
      occupied.push({ x: p.x, z: p.z, r: 1.4 * s });
      world.colliders.addCircle(p.x, p.z, 1.0 * s * (k === 3 ? 1.4 : 1), { type: 'rock' });
    }
    rockGeos.forEach((g, k) => this.group.add(instanced(g, flatMaterial(), rockItems[k])));

    // Bushes
    const bushGeos = [N.bush(1), N.bush(2, true), N.bush(3), N.bush(4, true)];
    const bushMat = windMaterial(0.05, 0.2, { fade: true, fadeR: 1.4 });
    const bushItems = bushGeos.map(() => []);
    for (const p of scatter(150, ['grass'], 1.2, spawnClear)) {
      const k = rng.int(0, 3);
      bushItems[k].push({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.7, 1.3) });
    }
    bushGeos.forEach((g, k) => this.group.add(instanced(g, bushMat, bushItems[k])));

    // Ferns
    const fernGeo = N.fern(5);
    const fernItems = scatter(180, ['grass'], 0.6, (x, z) => T.getInland(x, z) > 0.8).map(p => ({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.4) }));
    this.group.add(instanced(fernGeo, windMaterial(0.12, 0.0), fernItems, { cast: false, layer: 1 }));

    // Grass tufts (lots, no shadows, not reflected)
    const grassGeo = N.grassTuft(3);
    const grassItems = [];
    const gc = world.quality === 'low' ? 2500 : 6500;
    for (let i = 0; i < gc * 3 && grassItems.length < gc; i++) {
      const a = rng.range(0, Math.PI * 2), rad = Math.sqrt(rng.next()) * 98;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const zone = T.zone(x, z);
      if (zone !== 'grass' && !(zone === 'beach' && T.getInland(x, z) > 0.32 && rng.chance(0.3))) continue;
      grassItems.push({ x, z, y: T.getHeight(x, z) - 0.02, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.5) });
    }
    this.grass = instanced(grassGeo, windMaterial(0.9, 0.0, { side: THREE.DoubleSide }), grassItems, { cast: false, layer: 1 });
    this.group.add(this.grass);

    // Flowers
    const flowerGeos = [N.flower(1), N.flower(2), N.flower(3), N.flower(4)];
    const flowerItems = flowerGeos.map(() => []);
    for (const p of scatter(260, ['grass'], 0)) flowerItems[rng.int(0, 3)].push({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.9, 1.4) });
    flowerGeos.forEach((g, k) => this.group.add(instanced(g, windMaterial(0.6, 0.0), flowerItems[k], { cast: false, layer: 1 })));

    // Beach details: shells / starfish, driftwood
    const shellGeos = [N.shell(1), N.shell(2), N.shell(3), N.shell(4)];
    const shellItems = shellGeos.map(() => []);
    for (const p of scatter(90, ['beach'], 0)) shellItems[rng.int(0, 3)].push({ ...p, ry: rng.range(0, 6.28), s: rng.range(0.9, 1.5) });
    shellGeos.forEach((g, k) => this.group.add(instanced(g, flatMaterial(), shellItems[k], { cast: false, layer: 1 })));
    const dwGeo = N.driftwood(7);
    const dwItems = scatter(14, ['beach'], 3, spawnClear).map(p => ({ ...p, ry: rng.range(0, 6.28) }));
    this.group.add(instanced(dwGeo, flatMaterial(), dwItems));

    // Coral & rocks under shallow water (seen through the water)
    const coralGeos = [N.coral(1), N.coral(2), N.coral(3)];
    const coralItems = coralGeos.map(() => []);
    for (let i = 0; i < 600 && coralItems.flat().length < 70; i++) {
      const a = rng.range(0, Math.PI * 2), rad = rng.range(70, 110);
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
    const bG = P.barrel(), cG = P.crate(), cG2 = P.crate(0.6), chG = P.chest();
    place(bG, sp.x + 9, sp.z - 4, 0.3, 0.42);
    place(bG, sp.x + 9.8, sp.z - 3.1, 1.2, 0.42);
    const tipped = place(bG, sp.x - 13, sp.z - 1, 0, 0.45);
    tipped.rotation.set(Math.PI / 2, 0.4, 0); tipped.position.y += 0.4;
    place(cG, sp.x + 6.5, sp.z - 6.5, 0.5, 0.55);
    place(cG2, sp.x + 7.3, sp.z - 5.6, 1.1, 0.45);
    place(cG, sp.x - 17, sp.z + 1.5, 0.2, 0.55);
    place(chG, sp.x - 15.5, sp.z - 1.5, 2.6, 0.55);
    place(P.rowboat(), sp.x + 15, sp.z + 1.5, 2.2, 0.9, 1, 0.15);
  }
}
