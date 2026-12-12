// Particle effects (instanced, pooled): wood chips, leaves, stone chips,
// dust, sparks, embers, smoke, splashes, sparkles and floating hearts.
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';

const MAX = 360;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _v2 = new THREE.Vector3();

function heartGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.15, -0.35, -0.6, -0.05, -0.55, 0.25);
  s.bezierCurveTo(-0.5, 0.55, -0.1, 0.6, 0, 0.3);
  s.bezierCurveTo(0.1, 0.6, 0.5, 0.55, 0.55, 0.25);
  s.bezierCurveTo(0.6, -0.05, 0.15, -0.35, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -0.125);
  return g;
}

class Pool {
  constructor(geo, material, scene) {
    this.mesh = new THREE.InstancedMesh(geo, material, MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.layers.set(1);
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, _c.set(0xffffff));
    scene.add(this.mesh);
    this.p = [];
  }
  spawn(o) {
    if (this.p.length >= MAX) this.p.shift();
    this.p.push({
      x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      life: o.life || 1, max: o.life || 1, size: o.size || 0.1, grow: o.grow || 0,
      g: o.g ?? 9, drag: o.drag ?? 0.5, color: o.color ?? 0xffffff, rx: Math.random() * 6, ry: Math.random() * 6,
      spin: o.spin ?? 6, floor: o.floor ?? -100, face: o.face || false,
    });
  }
  update(dt, camera) {
    const arr = this.p;
    let n = 0;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr.splice(i, 1); continue; }
    }
    for (const p of arr) {
      p.vy -= p.g * dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy *= p.g === 0 ? d : 1; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5; }
      p.rx += p.spin * dt; p.ry += p.spin * 0.7 * dt;
      const k = p.life / p.max;
      const sc = p.size * (p.grow ? (1 + p.grow * (1 - k)) : 1) * Math.min(1, k * 3);
      if (p.face) _q.copy(camera.quaternion); else _q.setFromEuler(_e.set(p.rx, p.ry, 0));
      _m.compose(_s.set(p.x, p.y, p.z), _q, _v2.set(sc, sc, sc));
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, _c.set(p.color));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    const chip = new LP(3).add(G.tetra(1), 0xffffff, { shade: 0.15 }).build();
    const puff = new LP(4).add(G.ico(1, 0), 0xffffff, { shade: 0.1 }).build();
    this.lit = new Pool(chip, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), scene);
    this.puffs = new Pool(puff, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false }), scene);
    this.glow = new Pool(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), scene);
    this.hearts = new Pool(heartGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff }), scene);
  }

  burst(type, pos, n = 10) {
    const R = Math.random;
    switch (type) {
      case 'wood':
        for (let i = 0; i < n; i++) this.lit.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: (R() - 0.5) * 4, vy: R() * 4 + 1, vz: (R() - 0.5) * 4, life: 0.9 + R() * 0.5, size: 0.05 + R() * 0.05, color: R() > 0.5 ? 0xc89a62 : 0x8b5e34, g: 12, floor: pos.floor ?? pos.y - 1.5 });
        break;
      case 'leaves':
        for (let i = 0; i < n; i++) this.lit.spawn({ x: pos.x + (R() - 0.5) * 3, y: pos.y + R(), z: pos.z + (R() - 0.5) * 3, vx: (R() - 0.5) * 2, vy: R() * 1.5, vz: (R() - 0.5) * 2, life: 1.8 + R(), size: 0.08 + R() * 0.06, color: R() > 0.5 ? 0x5cb848 : 0x3f9a35, g: 2.5, drag: 2, spin: 4, floor: pos.floor ?? 0 });
        break;
      case 'stone':
        for (let i = 0; i < n; i++) this.lit.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: (R() - 0.5) * 4, vy: R() * 4 + 1.5, vz: (R() - 0.5) * 4, life: 0.8 + R() * 0.4, size: 0.05 + R() * 0.06, color: R() > 0.4 ? 0x9a958d : 0x777168, g: 14, floor: pos.floor ?? pos.y - 1 });
        break;
      case 'dust':
        for (let i = 0; i < n; i++) this.puffs.spawn({ x: pos.x + (R() - 0.5) * (pos.spread || 1), y: pos.y + R() * 0.3, z: pos.z + (R() - 0.5) * (pos.spread || 1), vx: (R() - 0.5) * 1.5, vy: R() * 1.2, vz: (R() - 0.5) * 1.5, life: 0.8 + R() * 0.6, size: (0.15 + R() * 0.15) * (pos.scale || 1), grow: 1.5, color: pos.color || 0xe6d3a8, g: 0, drag: 2.5 });
        break;
      case 'hit':
        for (let i = 0; i < n; i++) this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: (R() - 0.5) * 6, vy: R() * 4, vz: (R() - 0.5) * 6, life: 0.3 + R() * 0.2, size: 0.05 + R() * 0.04, color: R() > 0.5 ? 0xffffff : 0xffe28a, g: 6, drag: 3 });
        break;
      case 'poof':
        for (let i = 0; i < n; i++) this.puffs.spawn({ x: pos.x + (R() - 0.5) * 0.6, y: pos.y + R() * 0.5, z: pos.z + (R() - 0.5) * 0.6, vx: (R() - 0.5) * 2, vy: R() * 1.5 + 0.3, vz: (R() - 0.5) * 2, life: 0.7 + R() * 0.4, size: 0.18 + R() * 0.12, grow: 1.2, color: 0xf5f0e8, g: 0, drag: 3 });
        break;
      case 'smoke':
        this.puffs.spawn({ x: pos.x + (R() - 0.5) * 0.3, y: pos.y, z: pos.z + (R() - 0.5) * 0.3, vx: (R() - 0.5) * 0.3 + 0.2, vy: 0.9 + R() * 0.5, vz: (R() - 0.5) * 0.3, life: 2.2 + R(), size: (0.12 + R() * 0.1) * (pos.scale || 1), grow: 3 * (pos.scale || 1), color: pos.color || 0x8a8a8a, g: 0, drag: 0.6 });
        break;
      case 'ember':
        this.glow.spawn({ x: pos.x + (R() - 0.5) * 0.4, y: pos.y, z: pos.z + (R() - 0.5) * 0.4, vx: (R() - 0.5) * 0.6, vy: 1.2 + R() * 1.4, vz: (R() - 0.5) * 0.6, life: 0.8 + R() * 0.8, size: 0.025 + R() * 0.02, color: R() > 0.5 ? 0xffa030 : 0xffdd55, g: -0.5, drag: 1 });
        break;
      case 'splash':
        for (let i = 0; i < n; i++) this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: (R() - 0.5) * 2.5, vy: R() * 3 + 1, vz: (R() - 0.5) * 2.5, life: 0.5 + R() * 0.3, size: 0.04 + R() * 0.03, color: 0xdff6ff, g: 12, drag: 1 });
        break;
      case 'sparkle':
        for (let i = 0; i < n; i++) this.glow.spawn({ x: pos.x + (R() - 0.5) * 1.2, y: pos.y + R() * 1.2, z: pos.z + (R() - 0.5) * 1.2, vx: (R() - 0.5) * 1.2, vy: R() * 1.5 + 0.5, vz: (R() - 0.5) * 1.2, life: 0.8 + R() * 0.6, size: 0.05 + R() * 0.04, color: R() > 0.5 ? 0xfff2a0 : 0xffffff, g: 0, drag: 2 });
        break;
      case 'hearts':
        for (let i = 0; i < n; i++) this.hearts.spawn({ x: pos.x + (R() - 0.5) * 0.8, y: pos.y + R() * 0.4, z: pos.z + (R() - 0.5) * 0.8, vx: (R() - 0.5) * 0.4, vy: 0.5 + R() * 0.4, vz: (R() - 0.5) * 0.4, life: 3.0, size: 0.16 + R() * 0.08, color: R() > 0.4 ? 0xff4d6d : 0xff85a1, g: 0, drag: 0.8, face: true });
        break;
      case 'zzz':
        this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: 0.15, vy: 0.4, vz: 0, life: 2, size: 0.05, color: 0xdfe8ff, g: 0, drag: 0 });
        break;
      default: break;
    }
  }

  update(dt, camera) {
    this.lit.update(dt, camera);
    this.puffs.update(dt, camera);
    this.glow.update(dt, camera);
    this.hearts.update(dt, camera);
  }
}
