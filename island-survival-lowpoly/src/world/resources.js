// Harvestable resources: coconut palms (choppable), stone piles (dig with a
// shovel, infinite, may yield iron), beach pebbles and wild carrots.
import * as THREE from 'three';
import * as N from '../models/nature.js';
import { flatMaterial, windMaterial } from '../core/lowpoly.js';
import { RNG, clamp, easeOutCubic } from '../core/math.js';
import { instanced } from './vegetation.js';

export const PALM_HITS = 4;          // axe hits to fell a palm
export const PALM_REGROW = 150;      // seconds as a stump before regrowing
export const PALM_GROW_TIME = 20;    // seconds to grow back to full size
export const PEBBLE_RESPAWN = 90;
export const CARROT_RESPAWN = 30;    // design doc: carrots reappear 30 s after pickup
export const CARROT_COUNT = 30;      // design doc: 30 carrots on the island

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Resources {
  constructor(world) {
    this.world = world;
    const T = world.terrain;
    this.group = new THREE.Group();
    this.group.name = 'resources';
    const rng = new RNG(9001);
    const occ = world.occupied;
    const free = (x, z, r) => occ.every(o => (x - o.x) ** 2 + (z - o.z) ** 2 >= (r + o.r) ** 2);
    const sp = T.spawn;

    // ---------- Palms ----------
    this.palmGeos = [N.palmTree(11, 7.2), N.palmTree(12, 8.2), N.palmTree(13, 6.6)];
    this.palmMat = windMaterial(0.0028, 1.5, { fade: true, fadeR: 3.4 });
    this.palms = [];
    const palmPos = [];
    // a guaranteed small grove near the spawn so the first goal is close
    const near = [[-5, -9], [6, -11], [-9, -14], [11, -7]];
    for (const [dx, dz] of near) {
      const x = sp.x + dx, z = sp.z + dz;
      if (T.getHeight(x, z) > 0.4) palmPos.push([x, z]);
    }
    for (let i = 0; i < 4000 && palmPos.length < 62; i++) {
      const a = rng.range(0, Math.PI * 2), rad = rng.range(30, 98);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const h = T.getHeight(x, z), t = T.getInland(x, z);
      if (h < 0.5 || h > 7 || T.getSlope(x, z) > 0.5) continue;
      if (t > 0.95 && rng.chance(0.75)) continue; // palms prefer the coast
      if (Math.hypot(x - sp.x, z - sp.z) < 5) continue;
      if (!palmPos.every(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 > 16)) continue;
      if (!free(x, z, 1.5)) continue;
      palmPos.push([x, z]);
    }
    const items = [[], [], []];
    palmPos.forEach(([x, z], i) => {
      const v = i % 3;
      const palm = {
        id: i, variant: v, index: items[v].length, x, z, y: T.getHeight(x, z) - 0.1,
        ry: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.15), hp: PALM_HITS,
        state: 'alive', timer: 0, shake: 0, shakeDir: 0,
      };
      items[v].push({ x, y: palm.y, z, ry: palm.ry, s: palm.s });
      palm.collider = world.colliders.addCircle(x, z, 0.38, { type: 'palm', palm });
      occ.push({ x, z, r: 1.4 });
      this.palms.push(palm);
    });
    this.palmMeshes = this.palmGeos.map((g, k) => {
      const m = instanced(g, this.palmMat, items[k]);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
      return m;
    });
    // Stumps: one instanced mesh, all hidden until needed
    this.stumpMesh = instanced(N.palmStump(), flatMaterial(), this.palms.map(p => ({ x: p.x, y: p.y, z: p.z, s: 0 })));
    this.stumpMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.stumpMesh);
    // decorative palms on the islets
    const isletPalms = [];
    for (const [cx, cz, n] of [[112, 58, 3], [-118, -36, 4], [40, -122, 2]]) {
      for (let k = 0; k < n; k++) {
        const x = cx + rng.range(-4, 4), z = cz + rng.range(-4, 4);
        if (T.getHeight(x, z) > 0.4) isletPalms.push({ x, z, y: T.getHeight(x, z) - 0.1, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.1) });
      }
    }
    this.group.add(instanced(this.palmGeos[1], this.palmMat, isletPalms));

    // ---------- Stone piles ----------
    this.piles = [];
    const pileGeo = N.stonePile(5);
    const pileItems = [];
    for (let i = 0; i < 6000 && this.piles.length < 7; i++) {
      const a = rng.range(0, Math.PI * 2), rad = rng.range(10, 75);
      const x = Math.cos(a) * rad - 8, z = Math.sin(a) * rad - 10;
      const h = T.getHeight(x, z);
      if (h < 2.5 || h > 14 || T.getSlope(x, z) > 0.45) continue;
      if (!this.piles.every(p => Math.hypot(p.x - x, p.z - z) > 22)) continue;
      if (!free(x, z, 2)) continue;
      const pile = { id: i, x, z, y: h, digs: 0, sinceIron: 0, shake: 0 };
      pile.collider = world.colliders.addCircle(x, z, 1.05, { type: 'pile', pile });
      occ.push({ x, z, r: 2.5 });
      pileItems.push({ x, y: h - 0.05, z, ry: rng.range(0, 6.28), s: 1 });
      this.piles.push(pile);
    }
    this.pileMesh = instanced(pileGeo, flatMaterial(), pileItems);
    this.pileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.pileMesh);

    // ---------- Beach pebbles ----------
    this.pebbles = [];
    const pebbleGeo = N.pebbles(3);
    const pebItems = [];
    // a few right next to the spawn point
    for (let i = 0; i < 4000 && this.pebbles.length < 26; i++) {
      let x, z;
      if (this.pebbles.length < 4) { x = sp.x + rng.range(-7, 7); z = sp.z + rng.range(-5, 3); }
      else { const a = rng.range(0, Math.PI * 2), rad = rng.range(60, 100); x = Math.cos(a) * rad; z = Math.sin(a) * rad; }
      if (T.zone(x, z) !== 'beach') continue;
      if (Math.hypot(x - sp.x, z - sp.z) < 2.5) continue;
      if (!free(x, z, 0.6)) continue;
      const p = { id: this.pebbles.length, x, z, y: T.getHeight(x, z), ry: rng.range(0, 6.28), active: true, timer: 0 };
      occ.push({ x, z, r: 0.6 });
      pebItems.push({ x, y: p.y, z, ry: p.ry, s: 1.2 });
      this.pebbles.push(p);
    }
    this.pebbleMesh = instanced(pebbleGeo, flatMaterial(), pebItems, { cast: false });
    this.pebbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.pebbleMesh);

    // ---------- Carrots ----------
    this.carrots = [];
    const carrotGeo = N.carrotPlant(4);
    const carItems = [];
    for (let i = 0; i < 6000 && this.carrots.length < CARROT_COUNT; i++) {
      const a = rng.range(0, Math.PI * 2), rad = Math.sqrt(rng.next()) * 85;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (T.zone(x, z) !== 'grass' || T.getHeight(x, z) > 10) continue;
      if (!this.carrots.every(c => Math.hypot(c.x - x, c.z - z) > 6)) continue;
      if (!free(x, z, 0.6)) continue;
      const c = { id: this.carrots.length, x, z, y: T.getHeight(x, z), ry: rng.range(0, 6.28), active: true, timer: 0 };
      occ.push({ x, z, r: 0.5 });
      carItems.push({ x, y: c.y, z, ry: c.ry, s: 1.25 });
      this.carrots.push(c);
    }
    this.carrotMesh = instanced(carrotGeo, windMaterial(0.5, 0.1), carItems, { cast: false });
    this.carrotMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.carrotMesh);

    this.fallers = [];
  }

  // ---- palm helpers ----
  palmMatrix(p, scaleMul = 1, tilt = 0, tiltDir = 0) {
    _e.set(0, p.ry, 0, 'YXZ');
    _q.setFromEuler(_e);
    if (tilt) {
      const tq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(tiltDir), 0, -Math.sin(tiltDir)), tilt);
      _q.premultiply(tq);
    }
    const s = p.s * scaleMul;
    return _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(s, s, s));
  }
  setPalmInstance(p, matrix) {
    const mesh = this.palmMeshes[p.variant];
    mesh.setMatrixAt(p.index, matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }
  setStump(p, on) {
    _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(0, p.ry, 0)), _s.setScalar(on ? p.s : 0));
    this.stumpMesh.setMatrixAt(p.id, _m);
    this.stumpMesh.instanceMatrix.needsUpdate = true;
  }

  // Called when an axe hits a palm. Returns 'hit' or 'felled'.
  hitPalm(p, fromX, fromZ) {
    if (p.state !== 'alive') return null;
    p.hp -= 1;
    p.shake = 0.45;
    p.shakeDir = Math.atan2(p.x - fromX, p.z - fromZ);
    if (p.hp <= 0) {
      p.state = 'stump';
      p.timer = PALM_REGROW;
      this.setPalmInstance(p, ZERO);
      this.setStump(p, true);
      // falling copy
      const mesh = new THREE.Mesh(this.palmGeos[p.variant], flatMaterial());
      mesh.castShadow = true;
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = p.ry;
      mesh.scale.setScalar(p.s);
      this.group.add(mesh);
      this.fallers.push({ mesh, t: 0, dir: p.shakeDir, palm: p, landed: false });
      return 'felled';
    }
    return 'hit';
  }

  update(dt, events) {
    // palms: shake, regrow
    for (const p of this.palms) {
      if (p.shake > 0) {
        p.shake = Math.max(0, p.shake - dt);
        if (p.state === 'alive') {
          const k = p.shake / 0.45;
          this.setPalmInstance(p, this.palmMatrix(p, 1, Math.sin(k * 22) * 0.05 * k, p.shakeDir));
        }
      }
      if (p.state === 'stump') {
        p.timer -= dt;
        if (p.timer <= 0) { p.state = 'growing'; p.timer = PALM_GROW_TIME; this.setStump(p, false); }
      } else if (p.state === 'growing') {
        p.timer -= dt;
        const g = clamp(1 - p.timer / PALM_GROW_TIME, 0, 1);
        this.setPalmInstance(p, this.palmMatrix(p, 0.15 + 0.85 * easeOutCubic(g)));
        if (p.timer <= 0) { p.state = 'alive'; p.hp = PALM_HITS; this.setPalmInstance(p, this.palmMatrix(p)); }
      }
    }
    // falling palms
    for (let i = this.fallers.length - 1; i >= 0; i--) {
      const f = this.fallers[i];
      f.t += dt;
      const fallT = Math.min(1, f.t / 1.4);
      const ang = Math.pow(fallT, 2.2) * (Math.PI / 2 - 0.12);
      const axis = new THREE.Vector3(Math.cos(f.dir), 0, -Math.sin(f.dir));
      const q = new THREE.Quaternion().setFromAxisAngle(axis, ang);
      q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, f.palm.ry, 0)));
      f.mesh.quaternion.copy(q);
      if (fallT >= 1 && !f.landed) {
        f.landed = true;
        events.push({ type: 'palmLanded', palm: f.palm, dir: f.dir });
      }
      if (f.t > 1.9) {
        const k = Math.max(0, 1 - (f.t - 1.9) / 0.5);
        f.mesh.scale.setScalar(f.palm.s * k);
        if (k <= 0) { this.group.remove(f.mesh); this.fallers.splice(i, 1); }
      }
    }
    // pebbles & carrots respawn
    for (const p of this.pebbles) if (!p.active) { p.timer -= dt; if (p.timer <= 0) this.setPebble(p, true); }
    for (const c of this.carrots) if (!c.active) { c.timer -= dt; if (c.timer <= 0) { this.setCarrot(c, true); events.push({ type: 'carrotRespawn', carrot: c }); } }
    // pile shake
    for (let i = 0; i < this.piles.length; i++) {
      const pl = this.piles[i];
      if (pl.shake > 0) {
        pl.shake = Math.max(0, pl.shake - dt);
        const k = pl.shake / 0.3;
        _m.compose(_p.set(pl.x, pl.y - 0.05 - k * 0.05, pl.z), _q.identity(), _s.set(1 + k * 0.06, 1 - k * 0.08, 1 + k * 0.06));
        this.pileMesh.setMatrixAt(i, _m);
        this.pileMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  setPebble(p, on) {
    p.active = on;
    if (!on) p.timer = PEBBLE_RESPAWN;
    _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(0, p.ry, 0)), _s.setScalar(on ? 1.2 : 0));
    this.pebbleMesh.setMatrixAt(p.id, _m);
    this.pebbleMesh.instanceMatrix.needsUpdate = true;
  }
  setCarrot(c, on) {
    c.active = on;
    if (!on) c.timer = CARROT_RESPAWN;
    _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(0, c.ry, 0)), _s.setScalar(on ? 1.25 : 0));
    this.carrotMesh.setMatrixAt(c.id, _m);
    this.carrotMesh.instanceMatrix.needsUpdate = true;
  }

  // ---- persistence ----
  serialize() {
    return {
      palms: this.palms.map(p => [p.state === 'alive' ? 0 : p.state === 'stump' ? 1 : 2, +p.timer.toFixed(1), p.hp]),
      pebbles: this.pebbles.map(p => (p.active ? 0 : +p.timer.toFixed(1))),
      carrots: this.carrots.map(c => (c.active ? 0 : +c.timer.toFixed(1))),
      piles: this.piles.map(p => [p.digs, p.sinceIron]),
    };
  }
  restore(d) {
    if (!d) return;
    (d.palms || []).forEach((s, i) => {
      const p = this.palms[i]; if (!p) return;
      const [st, timer, hp] = s;
      p.hp = hp ?? PALM_HITS; p.timer = timer || 0;
      if (st === 0) { p.state = 'alive'; this.setPalmInstance(p, this.palmMatrix(p)); this.setStump(p, false); }
      else if (st === 1) { p.state = 'stump'; this.setPalmInstance(p, ZERO); this.setStump(p, true); }
      else { p.state = 'growing'; this.setStump(p, false); }
    });
    (d.pebbles || []).forEach((t, i) => { const p = this.pebbles[i]; if (!p) return; if (t) { this.setPebble(p, false); p.timer = t; } else this.setPebble(p, true); });
    (d.carrots || []).forEach((t, i) => { const c = this.carrots[i]; if (!c) return; if (t) { this.setCarrot(c, false); c.timer = t; } else this.setCarrot(c, true); });
    (d.piles || []).forEach((s, i) => { const p = this.piles[i]; if (p) { p.digs = s[0]; p.sinceIron = s[1]; } });
  }
}
