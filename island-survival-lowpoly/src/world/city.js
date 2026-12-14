// Port Haven: places the buildings, street furniture and lights of the city
// on its terrain, blocks them for walking and keeps trees off the streets.
import * as THREE from 'three';
import { CITY_LOTS, CITY_PROPS, CITY_STREETS, PLAZA, doorPoint } from './citymap.js';
import { buildingGeometry, propsGeometry, lampBulbGeometry, fountainGeometry, lampGlowGeometry } from '../models/city.js';
import { flatMaterial } from '../core/lowpoly.js';

// terrain paint: plaza tiles, paved foundations and pavements
export function cityColor(c, x, z, L, n2) {
  const pd = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  if (pd < PLAZA.r + 1.5) {
    const tile = ((Math.floor(x / 1.6) + Math.floor(z / 1.6)) & 1) ? 0xc8bca8 : 0xb4a894;
    L(pd < PLAZA.r ? tile : 0x9a9286, 0.92);
    return;
  }
  for (const B of CITY_LOTS) {
    const rot = Math.abs(Math.sin(B.yaw)) > 0.5;
    const hw = (rot ? B.d : B.w) / 2 + 1.4, hd = (rot ? B.w : B.d) / 2 + 1.4;
    if (Math.abs(x - B.x) < hw && Math.abs(z - B.z) < hd) { L(n2 > 0.1 ? 0xb0a898 : 0xa8a090, 0.85); return; }
  }
}
export { CITY_STREETS };

export class City {
  constructor(world, scene) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'city';
    const T = world.terrain, mat = flatMaterial();
    this.lots = [];
    CITY_LOTS.forEach((B, i) => {
      const rot = Math.abs(Math.sin(B.yaw)) > 0.5;
      const hw = (rot ? B.d : B.w) / 2, hd = (rot ? B.w : B.d) / 2;
      let y = 1e9;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, T.getHeight(B.x + sx * hw, B.z + sz * hd));
      const m = new THREE.Mesh(buildingGeometry(B.type, B.w, B.d, i), mat);
      m.position.set(B.x, y - 0.05, B.z);
      m.rotation.y = B.yaw;
      m.castShadow = true; m.receiveShadow = true;
      m.userData.lot = B;
      this.group.add(m);
      world.colliders.addBox(B.x - hw - 0.1, B.x + hw + 0.1, B.z - hd - 0.1, B.z + hd + 0.1);
      world.occupied.push({ x: B.x, z: B.z, r: Math.max(hw, hd) + 2.5 });
      const door = doorPoint(B);
      this.lots.push({ ...B, y, door: { ...door, y: T.getHeight(door.x, door.z) } });
    });
    // street furniture
    const pm = new THREE.Mesh(propsGeometry(CITY_PROPS, this.yAt), mat);
    pm.castShadow = true; pm.receiveShadow = true;
    this.group.add(pm);
    for (const [x, z] of CITY_PROPS.lamps) world.colliders.addCircle(x, z, 0.25);
    for (const [x, z] of CITY_PROPS.planters) { world.colliders.addCircle(x, z, 0.85); world.occupied.push({ x, z, r: 2 }); }
    for (const [x, z] of CITY_PROPS.crates) world.colliders.addCircle(x, z, 0.5);
    // lamp bulbs glow at dusk
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0x8a8070, toneMapped: false });
    const bm = new THREE.Mesh(lampBulbGeometry(CITY_PROPS, this.yAt), this.bulbMat);
    this.group.add(bm);
    // plaza fountain
    const fy = T.getHeight(PLAZA.x, PLAZA.z);
    const fm = new THREE.Mesh(fountainGeometry(), mat);
    fm.position.set(PLAZA.x, fy - 0.05, PLAZA.z);
    fm.castShadow = true; fm.receiveShadow = true;
    this.group.add(fm);
    world.colliders.addCircle(PLAZA.x, PLAZA.z, 3.3);
    world.occupied.push({ x: PLAZA.x, z: PLAZA.z, r: PLAZA.r + 2 });
    world.springs.push({ x: PLAZA.x, z: PLAZA.z, r: 4.2, fountain: true });
    // lighthouse lamp
    const lh = this.lots.find(l => l.type === 'lighthouse');
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0x806a40, toneMapped: false, transparent: true, opacity: 0.9 });
    if (lh) {
      const g = new THREE.Mesh(lampGlowGeometry(), this.glowMat);
      g.position.set(lh.x, lh.y + 13.9, lh.z);
      this.group.add(g);
      this.beam = g;
    }
    // keep the streets clear of trees and rocks
    for (const st of CITY_STREETS) for (let i = 0; i < st.length - 1; i++) {
      const [a, b] = [st[i], st[i + 1]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
      for (let k = 0; k <= n; k++) world.occupied.push({ x: a[0] + (b[0] - a[0]) * k / n, z: a[1] + (b[1] - a[1]) * k / n, r: 3.5 });
    }
    scene.add(this.group);
    this.t = 0;
  }
  yAt = (x, z) => this.world.terrain.getHeight(x, z) - 0.03;
  lot(id) { return this.lots.find(l => l.id === id); }
  update(dt, night) {
    this.t += dt;
    const k = Math.min(1, night * 1.6);
    this.bulbMat.color.setRGB(0.54 + 0.46 * k, 0.5 + 0.38 * k, 0.44 + 0.12 * k);
    if (this.beam) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 1.5);
      this.glowMat.color.setRGB(0.5 + 0.5 * k, 0.42 + 0.48 * k * (0.7 + 0.3 * p), 0.25 + 0.3 * k);
    }
  }
}
