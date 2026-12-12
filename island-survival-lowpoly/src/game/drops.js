// Items lying on the ground. Per the design doc, drops must be clicked/tapped
// to be picked up (E / the action button also works for the nearest one).
import * as THREE from 'three';
import { itemGeometry } from '../models/items.js';
import { flatMaterial } from '../core/lowpoly.js';

const ringGeo = new THREE.RingGeometry(0.22, 0.3, 12);
ringGeo.rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.55, depthWrite: false });

export class Drops {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.group = new THREE.Group();
    this.group.name = 'drops';
    scene.add(this.group);
    this.nextId = 1;
  }

  spawn(id, x, y, z, { vx, vy, vz, count = 1, settled = false } = {}) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(itemGeometry(id), flatMaterial());
    m.castShadow = true;
    m.scale.setScalar(1.25);
    g.add(m);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.02;
    g.add(ring);
    g.position.set(x, y, z);
    this.group.add(g);
    const a = Math.random() * Math.PI * 2;
    const d = {
      uid: this.nextId++, id, count, obj: g, mesh: m, ring,
      x, y, z, vx: vx ?? Math.cos(a) * (1 + Math.random() * 1.5), vy: vy ?? 3 + Math.random() * 2, vz: vz ?? Math.sin(a) * (1 + Math.random() * 1.5),
      settled, t: Math.random() * 6, age: 0, spin: Math.random() * 6,
    };
    m.userData.drop = d;
    this.list.push(d);
    return d;
  }

  remove(d) {
    const i = this.list.indexOf(d);
    if (i >= 0) this.list.splice(i, 1);
    this.group.remove(d.obj);
  }

  update(dt, colliders) {
    for (const d of this.list) {
      d.t += dt; d.age += dt;
      if (!d.settled) {
        d.vy -= 16 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        const p = { x: d.x, z: d.z };
        if (colliders.resolve(p, 0.2)) { d.vx *= -0.3; d.vz *= -0.3; d.x = p.x; d.z = p.z; }
        const g = Math.max(this.world.getHeight(d.x, d.z), -0.3);
        if (d.y <= g) {
          d.y = g;
          if (Math.abs(d.vy) < 2) { d.settled = true; d.vx = d.vz = 0; }
          else { d.vy *= -0.35; d.vx *= 0.5; d.vz *= 0.5; }
        }
      }
      const ground = Math.max(this.world.getHeight(d.x, d.z), -0.3);
      d.obj.position.set(d.x, d.settled ? ground : d.y, d.z);
      d.mesh.position.y = d.settled ? 0.12 + Math.sin(d.t * 2.4) * 0.06 : 0;
      d.mesh.rotation.y = d.spin + d.t * 1.2;
      d.ring.visible = d.settled;
      d.ring.scale.setScalar(1 + Math.sin(d.t * 3) * 0.08);
    }
  }

  nearest(x, z, maxD) {
    let best = null, bd = maxD * maxD;
    for (const d of this.list) {
      const dd = (d.x - x) ** 2 + (d.z - z) ** 2;
      if (dd < bd && d.age > 0.35) { bd = dd; best = d; }
    }
    return best;
  }

  meshes() { return this.list.map(d => d.mesh); }

  serialize() { return this.list.map(d => [d.id, +d.x.toFixed(2), +d.z.toFixed(2), d.count, d.dur ?? null]); }
  restore(arr) {
    for (const d of [...this.list]) this.remove(d);
    for (const [id, x, z, count, dur] of arr || []) {
      const d = this.spawn(id, x, this.world.getHeight(x, z), z, { settled: true, count, vx: 0, vy: 0, vz: 0 });
      if (dur != null) d.dur = dur;
    }
  }
}
