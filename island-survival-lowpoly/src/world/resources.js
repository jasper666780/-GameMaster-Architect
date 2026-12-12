// Harvestable resources: coconut palms and jungle trees (chop), stone piles
// (dig with a shovel, infinite, may yield iron), boulders (mine with a pickaxe),
// beach pebbles, wild carrots, berry bushes, banana plants and healing herbs.
import * as THREE from 'three';
import * as N from '../models/nature.js';
import { flatMaterial, windMaterial } from '../core/lowpoly.js';
import { RNG, clamp, easeOutCubic } from '../core/math.js';
import { instanced } from './vegetation.js';
import { LANDMARKS, trailDist } from './terrain.js';

export const PALM_HITS = 4;          // axe hits to fell a palm (design doc)
export const JUNGLE_HITS = 6;        // jungle trees are tougher
export const PALM_REGROW = 150;      // seconds as a stump before regrowing
export const PALM_GROW_TIME = 20;    // seconds to grow back to full size
export const PEBBLE_RESPAWN = 90;
export const CARROT_RESPAWN = 30;    // design doc: carrots reappear 30 s after pickup
export const CARROT_COUNT = 30;      // design doc: 30 carrots on the island
export const BOULDER_HITS = 5;
export const BOULDER_REGROW = 150;
export const FORAGE = {
  berry: { give: 'berries', n: 3, regrow: 60 },
  banana: { give: 'banana', n: 2, regrow: 120 },
  herb: { give: 'herb', n: 1, regrow: 90 },
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const LM = id => LANDMARKS.find(l => l.id === id);

export class Resources {
  constructor(world) {
    this.world = world;
    const T = world.terrain;
    this.group = new THREE.Group();
    this.group.name = 'resources';
    const rng = new RNG(9001);
    const occ = world.occupied;
    const free = (x, z, r) => occ.every(o => (x - o.x) ** 2 + (z - o.z) ** 2 >= (r + o.r) ** 2);
    const nearLandmark = (x, z, pad = 0) => LANDMARKS.some(l => Math.hypot(x - l.x, z - l.z) < (l.flat || l.r * 0.6) + pad);
    const sp = T.spawn;
    for (const l of LANDMARKS) if (l.flat) occ.push({ x: l.x, z: l.z, r: l.flat * 0.75 });

    // ---------- Trees: coconut palms + jungle trees ----------
    this.palmGeos = [N.palmTree(11, 7.2), N.palmTree(12, 8.2), N.palmTree(13, 6.6), N.jungleTree(1), N.jungleTree(2), N.jungleTree(3)];
    this.palmMat = windMaterial(0.0028, 1.5, { fade: true, fadeR: 3.4 });
    this.jungleMat = windMaterial(0.0035, 3.5, { fade: true, fadeR: 4.6 });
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
      if (trailDist(x, z) < 2) continue;
      if (!palmPos.every(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 > 16)) continue;
      if (!free(x, z, 1.5)) continue;
      palmPos.push([x, z]);
    }
    const items = this.palmGeos.map(() => []);
    const addTree = (x, z, v, kind) => {
      const palm = {
        id: this.palms.length, kind, variant: v, index: items[v].length, x, z, y: T.getHeight(x, z) - 0.1,
        ry: rng.range(0, Math.PI * 2), s: kind === 'palm' ? rng.range(0.85, 1.15) : rng.range(0.85, 1.2),
        hp: kind === 'palm' ? PALM_HITS : JUNGLE_HITS, state: 'alive', timer: 0, shake: 0, shakeDir: 0,
      };
      palm.maxHp = palm.hp;
      items[v].push({ x, y: palm.y, z, ry: palm.ry, s: palm.s });
      palm.collider = world.colliders.addCircle(x, z, kind === 'palm' ? 0.38 : 0.45, { type: 'palm', palm });
      occ.push({ x, z, r: kind === 'palm' ? 1.4 : 1.7 });
      this.palms.push(palm);
    };
    palmPos.forEach(([x, z], i) => addTree(x, z, i % 3, 'palm'));
    // jungle trees inland (choppable since the upgrade)
    const jrng = new RNG(4243);
    let jn = 0;
    for (let i = 0; i < 9000 && jn < 56; i++) {
      const a = jrng.range(0, Math.PI * 2), rad = Math.sqrt(jrng.next()) * 92;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (T.zone(x, z) !== 'grass' || T.getInland(x, z) < 0.92 || T.getHeight(x, z) > 13) continue;
      if (Math.hypot(x - sp.x, z - sp.z) < 22 || trailDist(x, z) < 3 || nearLandmark(x, z, 2)) continue;
      if (!free(x, z, 2.2)) continue;
      addTree(x, z, 3 + (jn % 3), 'jungle');
      jn++;
    }
    this.palmMeshes = this.palmGeos.map((g, k) => {
      const m = instanced(g, k < 3 ? this.palmMat : this.jungleMat, items[k]);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
      return m;
    });
    // stumps: one instanced mesh per kind, hidden until needed
    this.stumpMeshes = {
      palm: instanced(N.palmStump(), flatMaterial(), this.palms.filter(p => p.kind === 'palm').map(p => ({ x: p.x, y: p.y, z: p.z, s: 0 }))),
      jungle: instanced(N.treeStump(1), flatMaterial(), this.palms.filter(p => p.kind === 'jungle').map(p => ({ x: p.x, y: p.y, z: p.z, s: 0 }))),
    };
    const sIdx = { palm: 0, jungle: 0 };
    for (const p of this.palms) p.stumpIndex = sIdx[p.kind]++;
    for (const m of Object.values(this.stumpMeshes)) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); }
    // decorative palms on the islets
    const isletPalms = [];
    for (const [cx, cz, n] of [[112, 58, 3], [-118, -36, 4], [40, -122, 2]]) {
      for (let k = 0; k < n; k++) {
        const x = cx + rng.range(-4, 4), z = cz + rng.range(-4, 4);
        if (T.getHeight(x, z) > 0.4 && Math.hypot(x - cx, z - cz) > 2.2) isletPalms.push({ x, z, y: T.getHeight(x, z) - 0.1, ry: rng.range(0, 6.28), s: rng.range(0.8, 1.1) });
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
      if (trailDist(x, z) < 2.5 || !free(x, z, 2)) continue;
      const pile = { id: i, x, z, y: h, digs: 0, sinceIron: 0, shake: 0 };
      pile.collider = world.colliders.addCircle(x, z, 1.05, { type: 'pile', pile });
      occ.push({ x, z, r: 2.5 });
      pileItems.push({ x, y: h - 0.05, z, ry: rng.range(0, 6.28), s: 1 });
      this.piles.push(pile);
    }
    this.pileMesh = instanced(pileGeo, flatMaterial(), pileItems);
    this.pileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.pileMesh);

    // ---------- Boulders (pickaxe) ----------
    const brng = new RNG(5150);
    this.boulders = [];
    const bItems = [[], []];
    const addBoulder = (x, z, iron) => {
      const y = T.getHeight(x, z) - 0.12;
      const b = { id: this.boulders.length, x, z, y, iron, v: iron ? 1 : 0, index: bItems[iron ? 1 : 0].length, ry: brng.range(0, 6.28), s: brng.range(0.85, 1.15), hp: BOULDER_HITS, state: 'whole', timer: 0, shake: 0 };
      bItems[b.v].push({ x, y, z, ry: b.ry, s: b.s });
      b.collider = world.colliders.addCircle(x, z, 1.1 * b.s, { type: 'boulder', boulder: b });
      occ.push({ x, z, r: 2.0 });
      this.boulders.push(b);
    };
    const q = LM('quarry');
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2 + 0.4, r = q.flat * 0.62;
      addBoulder(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r, true);
    }
    // one plain boulder not far from the start so the pickaxe has a first target
    for (let i = 0; i < 200; i++) {
      const a = brng.range(-2.6, -0.5), rad = brng.range(17, 26);
      const x = sp.x + Math.cos(a) * rad, z = sp.z + Math.sin(a) * rad;
      if (T.zone(x, z) !== 'grass' || trailDist(x, z) < 3 || !free(x, z, 1.8)) continue;
      addBoulder(x, z, false); break;
    }
    for (let i = 0; i < 6000 && this.boulders.length < 22; i++) {
      const a = brng.range(0, Math.PI * 2), rad = Math.sqrt(brng.next()) * 90;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const zone = T.zone(x, z), h = T.getHeight(x, z);
      if ((zone !== 'grass' && zone !== 'rock') || h > 16 || T.getSlope(x, z) > 0.8) continue;
      if (Math.hypot(x - sp.x, z - sp.z) < 16 || trailDist(x, z) < 3 || nearLandmark(x, z, 3)) continue;
      if (!this.boulders.every(b => Math.hypot(b.x - x, b.z - z) > 12)) continue;
      if (!free(x, z, 1.8)) continue;
      addBoulder(x, z, false);
    }
    this.boulderGeos = [N.boulder(7, false), N.boulder(8, true)];
    this.boulderMeshes = this.boulderGeos.map((g, k) => {
      const m = instanced(g, this.boulderMat || (this.boulderMat = windMaterial(0, 0, { fade: true, fadeR: 2.0 })), bItems[k]);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
      return m;
    });
    this.rubbleMesh = instanced(N.rubble(3), flatMaterial(), this.boulders.map(b => ({ x: b.x, y: b.y + 0.1, z: b.z, s: 0 })), { cast: false });
    this.rubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.rubbleMesh);

    // ---------- Beach pebbles ----------
    this.pebbles = [];
    const pebbleGeo = N.pebbles(3);
    const pebItems = [];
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

    // ---------- Forage: berry bushes, banana plants, herbs ----------
    const frng = new RNG(6161);
    this.forage = [];
    const fItems = { berry: [], banana: [], herb: [] };
    const addForage = (kind, x, z) => {
      const y = T.getHeight(x, z);
      const f = { id: this.forage.length, kind, x, z, y, ry: frng.range(0, 6.28), s: frng.range(0.9, 1.15), index: fItems[kind].length, active: true, timer: 0 };
      fItems[kind].push({ x, y: y - 0.05, z, ry: f.ry, s: f.s });
      if (kind === 'banana') world.colliders.addCircle(x, z, 0.28, { type: 'plant' });
      occ.push({ x, z, r: kind === 'banana' ? 1.4 : kind === 'berry' ? 1.0 : 0.5 });
      this.forage.push(f);
    };
    const scatterF = (kind, count, test, cx = 0, cz = 0, R = 92, minD = 5) => {
      let n = 0;
      for (let i = 0; i < count * 60 && n < count; i++) {
        const a = frng.range(0, Math.PI * 2), rad = Math.sqrt(frng.next()) * R;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if (T.zone(x, z) !== 'grass' || !test(x, z)) continue;
        if (trailDist(x, z) < 1.6) continue;
        if (!this.forage.every(f => f.kind !== kind || Math.hypot(f.x - x, f.z - z) > minD)) continue;
        if (!free(x, z, kind === 'banana' ? 1.2 : 0.7)) continue;
        addForage(kind, x, z); n++;
      }
    };
    // a berry bush close to the start
    scatterF('berry', 1, (x, z) => Math.hypot(x - sp.x, z - sp.z) > 9, sp.x, sp.z - 16, 6, 3);
    const grove = LM('grove');
    scatterF('banana', 6, () => true, grove.x, grove.z, 9, 2.6);
    scatterF('banana', 8, (x, z) => T.getInland(x, z) > 0.9 && T.getHeight(x, z) < 8, 0, 0, 85, 10);
    scatterF('berry', 24, (x, z) => T.getInland(x, z) > 0.55 && T.getHeight(x, z) < 11, 0, 0, 90, 8);
    const ruins = LM('ruins'), stones = LM('stones');
    scatterF('herb', 4, () => true, ruins.x, ruins.z, 13, 2.5);
    scatterF('herb', 3, () => true, stones.x, stones.z, 11, 2.5);
    scatterF('herb', 12, (x, z) => T.getInland(x, z) > 0.95 && T.getHeight(x, z) < 12, 0, 0, 88, 9);
    this.forageMeshes = {
      berry: instanced(N.berryBush(2), windMaterial(0.04, 0.2, { fade: true, fadeR: 1.4 }), fItems.berry),
      banana: instanced(N.bananaPlant(3), windMaterial(0.02, 1.4, { fade: true, fadeR: 2.0, side: THREE.DoubleSide }), fItems.banana),
      herb: instanced(N.herbPlant(4), windMaterial(0.45, 0.05), fItems.herb, { cast: false }),
    };
    this.fruitMeshes = {
      berry: instanced(N.berryCluster(2), flatMaterial(), fItems.berry, { cast: false }),
      banana: instanced(N.bananaBunch(), flatMaterial(), fItems.banana),
    };
    for (const m of [...Object.values(this.forageMeshes), ...Object.values(this.fruitMeshes)]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); }

    this.fallers = [];
  }

  // ---- tree helpers ----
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
    const mesh = this.stumpMeshes[p.kind];
    _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(0, p.ry, 0)), _s.setScalar(on ? p.s : 0));
    mesh.setMatrixAt(p.stumpIndex, _m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // Called when an axe hits a tree. Returns 'hit' or 'felled'.
  hitPalm(p, fromX, fromZ, power = 1) {
    if (p.state !== 'alive') return null;
    p.hp -= power;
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

  // ---- boulders ----
  setBoulder(b, whole) {
    const mesh = this.boulderMeshes[b.v];
    _m.compose(_p.set(b.x, b.y, b.z), _q.setFromEuler(_e.set(0, b.ry, 0)), _s.setScalar(whole ? b.s : 0));
    mesh.setMatrixAt(b.index, _m);
    mesh.instanceMatrix.needsUpdate = true;
    _m.compose(_p.set(b.x, b.y + 0.1, b.z), _q.setFromEuler(_e.set(0, b.ry, 0)), _s.setScalar(whole ? 0 : b.s * 1.3));
    this.rubbleMesh.setMatrixAt(b.id, _m);
    this.rubbleMesh.instanceMatrix.needsUpdate = true;
    b.collider.active = whole;
  }
  // a pickaxe strike; returns 'hit' or 'broken'
  hitBoulder(b) {
    if (b.state !== 'whole') return null;
    b.hp -= 1;
    b.shake = 0.3;
    if (b.hp <= 0) { b.state = 'rubble'; b.timer = BOULDER_REGROW; this.setBoulder(b, false); return 'broken'; }
    return 'hit';
  }

  // ---- forage ----
  setForage(f, on) {
    f.active = on;
    if (!on) f.timer = FORAGE[f.kind].regrow;
    const mesh = this.fruitMeshes[f.kind] || this.forageMeshes[f.kind];
    _m.compose(_p.set(f.x, f.y - 0.05, f.z), _q.setFromEuler(_e.set(0, f.ry, 0)), _s.setScalar(on ? f.s : 0));
    mesh.setMatrixAt(f.index, _m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, events) {
    // trees: shake, regrow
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
        if (p.timer <= 0) { p.state = 'alive'; p.hp = p.maxHp; this.setPalmInstance(p, this.palmMatrix(p)); }
      }
    }
    // falling trees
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
    // pebbles, carrots, forage respawn
    for (const p of this.pebbles) if (!p.active) { p.timer -= dt; if (p.timer <= 0) this.setPebble(p, true); }
    for (const c of this.carrots) if (!c.active) { c.timer -= dt; if (c.timer <= 0) { this.setCarrot(c, true); events.push({ type: 'carrotRespawn', carrot: c }); } }
    for (const f of this.forage) if (!f.active && f.timer !== Infinity) { f.timer -= dt; if (f.timer <= 0) this.setForage(f, true); }
    // boulders regrow, shake
    for (const b of this.boulders) {
      if (b.state === 'rubble') { b.timer -= dt; if (b.timer <= 0) { b.state = 'whole'; b.hp = BOULDER_HITS; this.setBoulder(b, true); } }
      if (b.shake > 0) {
        b.shake = Math.max(0, b.shake - dt);
        const k = b.shake / 0.3;
        _m.compose(_p.set(b.x + Math.sin(k * 40) * 0.04 * k, b.y, b.z), _q.setFromEuler(_e.set(0, b.ry, 0)), _s.setScalar(b.s * (1 - k * 0.04)));
        if (b.state === 'whole') { this.boulderMeshes[b.v].setMatrixAt(b.index, _m); this.boulderMeshes[b.v].instanceMatrix.needsUpdate = true; }
      }
    }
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
      boulders: this.boulders.map(b => [b.state === 'whole' ? 0 : 1, +b.timer.toFixed(1), b.hp]),
      forage: this.forage.map(f => (f.active ? 0 : +(f.timer === Infinity ? 0 : f.timer).toFixed(1) || 0.1)),
    };
  }
  restore(d) {
    if (!d) return;
    (d.palms || []).forEach((s, i) => {
      const p = this.palms[i]; if (!p) return;
      const [st, timer, hp] = s;
      p.hp = Math.min(hp ?? p.maxHp, p.maxHp); p.timer = timer || 0;
      if (st === 0) { p.state = 'alive'; this.setPalmInstance(p, this.palmMatrix(p)); this.setStump(p, false); }
      else if (st === 1) { p.state = 'stump'; this.setPalmInstance(p, ZERO); this.setStump(p, true); }
      else { p.state = 'growing'; this.setStump(p, false); }
    });
    (d.pebbles || []).forEach((t, i) => { const p = this.pebbles[i]; if (!p) return; if (t) { this.setPebble(p, false); p.timer = t; } else this.setPebble(p, true); });
    (d.carrots || []).forEach((t, i) => { const c = this.carrots[i]; if (!c) return; if (t) { this.setCarrot(c, false); c.timer = t; } else this.setCarrot(c, true); });
    (d.piles || []).forEach((s, i) => { const p = this.piles[i]; if (p) { p.digs = s[0]; p.sinceIron = s[1]; } });
    (d.boulders || []).forEach((s, i) => {
      const b = this.boulders[i]; if (!b) return;
      b.hp = s[2] ?? BOULDER_HITS; b.timer = s[1] || 0;
      b.state = s[0] ? 'rubble' : 'whole'; this.setBoulder(b, !s[0]);
    });
    (d.forage || []).forEach((t, i) => { const f = this.forage[i]; if (!f) return; if (t) { this.setForage(f, false); f.timer = t; } else this.setForage(f, true); });
  }
}
