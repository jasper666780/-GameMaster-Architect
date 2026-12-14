// Ambient life that makes the island feel alive: seagulls by day, bats at
// night, schools of fish in the shallows (catchable with a spear), leaping
// fish, butterflies over the meadows, fireflies at night and beach crabs.
// Everything is instanced or pooled and only updated near the player.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { RNG, clamp, damp, dampAngle } from '../core/math.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function birdParts(body, wing, tip) {
  const b = new LP(201);
  b.add(G.ico(0.16, 0), body, { s: [0.8, 0.7, 2.0] });
  b.add(G.ico(0.1, 0), body, { p: [0, 0.06, 0.3], s: [1, 1, 1.2] });
  b.add(G.cone(0.04, 0.12, 4), 0xffb030, { p: [0, 0.05, 0.45], r: [Math.PI / 2, 0, 0] });
  b.add(G.cone(0.08, 0.2, 3), wing, { p: [0, 0.02, -0.38], r: [-Math.PI / 2, 0, 0], s: [1.6, 1, 0.3] });
  const w = new LP(202);
  w.tris([[0, 0, 0.12], [0.75, 0.02, 0.0], [0, 0, -0.14]], wing, 0.05);
  w.tris([[0, 0, -0.14], [0.75, 0.02, 0.0], [0, 0, 0.12]], wing, 0.05);
  w.tris([[0.5, 0.01, 0.04], [0.85, 0.0, -0.1], [0.6, 0.01, -0.06]], tip, 0.05);
  w.tris([[0.6, 0.01, -0.06], [0.85, 0.0, -0.1], [0.5, 0.01, 0.04]], tip, 0.05);
  return { body: b.build(), wing: w.build() };
}
function fishGeo() {
  const lp = new LP(210);
  lp.add(G.ico(0.12, 0), 0xffffff, { s: [0.6, 0.8, 1.9] });
  lp.add(G.cone(0.1, 0.16, 3), 0xffffff, { p: [0, 0, -0.27], r: [-Math.PI / 2, 0, 0], s: [0.3, 1, 1] });
  return lp.build();
}
function crabGeo() {
  const lp = new LP(220);
  lp.add(G.ico(0.13, 0), 0xe0573a, { p: [0, 0.1, 0], s: [1.4, 0.6, 1] });
  for (const s of [-1, 1]) {
    lp.add(G.ico(0.06, 0), 0xf06a48, { p: [s * 0.22, 0.12, 0.12], s: [1.2, 0.7, 1] });
    for (let i = 0; i < 3; i++) lp.add(G.box(0.14, 0.025, 0.025), 0xc84a30, { p: [s * 0.17, 0.05, -0.06 + i * 0.06], r: [0, 0, s * -0.5] });
    lp.add(G.cyl(0.01, 0.01, 0.08, 3), 0x222222, { p: [s * 0.05, 0.19, 0.08] });
  }
  return lp.build();
}
function wingGeo() {
  const g = new THREE.BufferGeometry();
  const v = [0, 0, 0, 0.14, 0, 0.1, 0.16, 0, -0.04, 0, 0, 0, 0.16, 0, -0.04, 0.09, 0, -0.13];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export class Life {
  constructor(world, scene, quality) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'life';
    scene.add(this.group);
    this.t = 0;
    this.events = [];
    const T = world.terrain;
    const rng = new RNG(4321);

    // ---- birds (gulls by day) and bats (night) ----
    const gull = birdParts(0xf4f4f0, 0xe2e6ea, 0x3a3a40);
    const bat = birdParts(0x2a2430, 0x3a3040, 0x2a2430);
    this.birds = [];
    const mkBird = (parts, kind, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(parts.body, flatMaterial());
      const wl = new THREE.Mesh(parts.wing, flatMaterial()), wr = new THREE.Mesh(parts.wing, flatMaterial());
      wr.scale.x = -1;
      g.add(body, wl, wr);
      g.scale.setScalar(kind === 'bat' ? 0.7 : 1.2);
      g.visible = false;
      g.layers.set(1); body.layers.set(1); wl.layers.set(1); wr.layers.set(1);
      this.group.add(g);
      const flock = kind === 'bat' ? 3 : i % 3;
      return { g, wl, wr, kind, flock, a: rng.range(0, 6.28), r: rng.range(6, 14), h: rng.range(0, 5), speed: rng.range(0.25, 0.4) * (rng.chance(0.5) ? 1 : -1), phase: rng.range(0, 6), glideT: rng.range(0, 4), fade: 0 };
    };
    for (let i = 0; i < 11; i++) this.birds.push(mkBird(gull, 'gull', i));
    for (let i = 0; i < 6; i++) this.birds.push(mkBird(bat, 'bat', i));
    // flock centres wander over the coast / jungle
    const fk = T.profile ? T.profile.R / 85 : 1;
    this.flocks = [
      { x: 20 * fk, z: 70 * fk, a: 0.0, R: 70 * fk, h: 18, speed: 0.012 },
      { x: -60 * fk, z: 10 * fk, a: 2.0, R: 75 * fk, h: 22, speed: -0.01 },
      { x: 60 * fk, z: -30 * fk, a: 4.0, R: 80 * fk, h: 16, speed: 0.009 },
      { x: -14 * fk, z: -24 * fk, a: 1.0, R: 30 * fk, h: 26, speed: 0.03 },
    ];

    // ---- fish schools in the shallows ----
    this.fish = [];
    const fishMat = new THREE.MeshStandardMaterial({ vertexColors: false, flatShading: true, roughness: 0.6 });
    const schools = [];
    for (let i = 0; i < 3000 && schools.length < 12; i++) {
      const a = rng.range(0, Math.PI * 2), rad = T.profile ? rng.range(T.profile.R * 0.8, T.profile.R * 1.4) : rng.range(70, 112);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad, h = T.getHeight(x, z);
      if (h > -0.9 || h < -3.2) continue;
      if (!schools.every(s => Math.hypot(s.x - x, s.z - z) > 18)) continue;
      schools.push({ x, z, h, col: rng.pick([0xffa040, 0x4fc3ff, 0xffe066, 0xff6f91, 0x7dffb0]) });
    }
    // two schools close to the spawn beach so they are easy to find
    const sp = T.spawn;
    for (let k = 0; k < 2; k++) {
      for (let dz = 6; dz < 40; dz += 1) {
        const x = sp.x + (k ? 14 : -10), z = sp.z + dz, h = T.getHeight(x, z);
        if (h < -1.1 && h > -2.6) { schools.push({ x, z, h, col: k ? 0x4fc3ff : 0xffa040 }); break; }
      }
    }
    this.schools = schools;
    schools.forEach((s, si) => {
      for (let k = 0; k < 7; k++) this.fish.push({ school: s, si, off: rng.range(0, 6.28), r: rng.range(1.0, 3.2), sp: rng.range(0.4, 0.7) * (si % 2 ? 1 : -1), depth: rng.range(0.35, 0.8), x: s.x, z: s.z, y: -0.6, yaw: 0, alive: true, respawn: 0, flee: 0, fx: 0, fz: 0, col: s.col });
    });
    this.fishMesh = new THREE.InstancedMesh(fishGeo(), fishMat, Math.max(1, this.fish.length));
    this.fishMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fish.forEach((f, i) => this.fishMesh.setColorAt(i, _c.set(f.col)));
    this.fishMesh.frustumCulled = false;
    this.fishMesh.layers.set(1);
    this.group.add(this.fishMesh);
    this.jumpers = [];
    this.jumpMesh = new THREE.Mesh(fishGeo(), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, flatShading: true, roughness: 0.5 }));
    this.jumpMesh.visible = false;
    this.jumpMesh.layers.set(1);
    this.group.add(this.jumpMesh);
    this.jumpT = 6;

    // ---- crabs on the beaches ----
    this.crabs = [];
    for (let i = 0; i < 4000 && this.crabs.length < 14; i++) {
      const a = rng.range(0, Math.PI * 2), rad = T.profile ? rng.range(T.profile.R * 0.7, T.profile.R * 1.2) : rng.range(60, 100);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (T.zone(x, z) !== 'beach' || T.getHeight(x, z) > 1.4) continue;
      this.crabs.push({ x, z, hx: x, hz: z, yaw: rng.range(0, 6.28), t: rng.range(0, 5), hide: 0, s: rng.range(0.8, 1.2) });
    }
    this.crabMesh = new THREE.InstancedMesh(crabGeo(), flatMaterial(), Math.max(1, this.crabs.length));
    this.crabMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.crabMesh.castShadow = true;
    this.crabMesh.frustumCulled = false;
    this.group.add(this.crabMesh);

    // ---- butterflies (day) and fireflies (night), recycled around the player ----
    const nB = quality === 'low' ? 10 : 22;
    this.butterflies = [];
    for (let i = 0; i < nB; i++) this.butterflies.push({ x: 0, z: 0, y: 0, a: rng.range(0, 6), t: rng.range(0, 10), live: false, col: rng.pick([0xffd34e, 0xff8a3d, 0xffffff, 0x7ad0ff, 0xff6fb5, 0xb57bff]) });
    const wingMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.wingMesh = new THREE.InstancedMesh(wingGeo(), wingMat, nB * 2);
    this.wingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.butterflies.forEach((b, i) => { this.wingMesh.setColorAt(i * 2, _c.set(b.col)); this.wingMesh.setColorAt(i * 2 + 1, _c.set(b.col)); });
    this.wingMesh.frustumCulled = false;
    this.wingMesh.layers.set(1);
    this.group.add(this.wingMesh);
    const nF = quality === 'low' ? 16 : 36;
    this.flies = [];
    for (let i = 0; i < nF; i++) this.flies.push({ x: 0, y: 0, z: 0, t: rng.range(0, 10), sp: rng.range(0.6, 1.4), live: false });
    this.flyMat = new THREE.MeshBasicMaterial({ color: 0xd8ff6a, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flyMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06, 0), this.flyMat, nF);
    this.flyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flyMesh.frustumCulled = false;
    this.flyMesh.layers.set(1);
    this.group.add(this.flyMesh);
    this.rng = rng;
    this.scare = false;
  }

  // ---- spear fishing ----
  nearestFish(x, z, r) {
    let best = null, bd = r * r;
    for (const f of this.fish) {
      if (!f.alive) continue;
      const d = (f.x - x) ** 2 + (f.z - z) ** 2;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  catchFish(f) { f.alive = false; f.respawn = 45; }

  landPoint(cx, cz, r) {
    const T = this.world.terrain;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * r;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const h = T.getHeight(x, z);
      if (h > 0.4 && h < 12) return { x, z, h };
    }
    return null;
  }

  update(dt, camera, focus, sky, elapsed) {
    this.t += dt;
    const night = sky.night, day = 1 - night;
    const P = focus;
    const T = this.world.terrain;

    // flocks drift
    for (const f of this.flocks) f.a += f.speed * dt;
    for (const b of this.birds) {
      const want = b.kind === 'bat' ? night : day;
      b.fade = damp(b.fade, want > 0.5 ? 1 : 0, 0.8, dt);
      b.g.visible = b.fade > 0.02;
      if (!b.g.visible) continue;
      const fl = this.flocks[b.flock];
      const cx = Math.cos(fl.a) * fl.R + (b.flock === 3 ? fl.x : 0), cz = Math.sin(fl.a) * fl.R + (b.flock === 3 ? fl.z : 0);
      b.a += b.speed * dt * (b.kind === 'bat' ? 3 : 1);
      const wob = b.kind === 'bat' ? Math.sin(this.t * 3 + b.phase) * 2 : 0;
      const x = cx + Math.cos(b.a) * (b.r + wob), z = cz + Math.sin(b.a) * (b.r + wob);
      const y = fl.h + b.h + Math.sin(this.t * 0.7 + b.phase) * 1.5 - (1 - b.fade) * 8;
      b.g.position.set(x, y, z);
      b.g.rotation.y = b.a + (b.speed > 0 ? 0 : Math.PI);
      b.g.rotation.z = (b.speed > 0 ? -1 : 1) * 0.35;
      b.glideT -= dt;
      const flapping = b.kind === 'bat' || b.glideT > 0;
      if (b.glideT < -3) b.glideT = 2 + Math.random() * 3;
      const fa = flapping ? Math.sin(this.t * (b.kind === 'bat' ? 18 : 7) + b.phase) * 0.7 : 0.08;
      b.wl.rotation.z = fa; b.wr.rotation.z = -fa;
    }

    // fish
    let n = 0;
    for (const f of this.fish) {
      if (!f.alive) {
        f.respawn -= dt;
        if (f.respawn <= 0) f.alive = true;
        this.fishMesh.setMatrixAt(n++, _m.makeScale(0, 0, 0));
        continue;
      }
      const s = f.school;
      f.off += f.sp * dt;
      let tx = s.x + Math.cos(f.off) * f.r, tz = s.z + Math.sin(f.off * 1.3) * f.r * 0.7;
      const dpx = f.x - P.x, dpz = f.z - P.z, dp = Math.hypot(dpx, dpz);
      // fish dart away from a swimmer or someone splashing past, but let a still hunter close in
      if (dp < (this.scare ? 3.6 : 1.1)) { f.flee = 1.2; f.fx = dpx / (dp || 1); f.fz = dpz / (dp || 1); }
      if (f.flee > 0) { f.flee -= dt; tx = f.x + f.fx * 3; tz = f.z + f.fz * 3; }
      const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
      const spd = f.flee > 0 ? 4.5 : 1.4;
      if (d > 0.01) {
        const step = Math.min(d, spd * dt);
        const nx = f.x + dx / d * step, nz = f.z + dz / d * step;
        if (T.getHeight(nx, nz) < -0.6) { f.x = nx; f.z = nz; } else { f.off += 1; }
        f.yaw = dampAngle(f.yaw, Math.atan2(dx, dz), 8, dt);
      }
      const ground = T.getHeight(f.x, f.z);
      f.y = Math.max(ground + 0.15, -f.depth);
      _e.set(0, f.yaw, Math.sin(this.t * 10 + f.off * 3) * 0.15, 'YXZ');
      _m.compose(_p.set(f.x, f.y, f.z), _q.setFromEuler(_e), _s.setScalar(1));
      this.fishMesh.setMatrixAt(n++, _m);
    }
    this.fishMesh.instanceMatrix.needsUpdate = true;
    // a fish leaps out of the water now and then near the player
    this.jumpT -= dt;
    if (this.jumpT <= 0 && !this.jumper) {
      this.jumpT = 5 + Math.random() * 9;
      const near = this.schools.filter(s => Math.hypot(s.x - P.x, s.z - P.z) < 45);
      if (near.length) {
        const s = near[Math.floor(Math.random() * near.length)];
        const a = Math.random() * 6.28;
        this.jumper = { x: s.x + Math.cos(a) * 2, z: s.z + Math.sin(a) * 2, dir: Math.random() * 6.28, t: 0 };
        this.events.push({ type: 'splash', x: this.jumper.x, z: this.jumper.z });
      }
    }
    if (this.jumper) {
      const j = this.jumper;
      j.t += dt;
      const k = j.t / 0.9;
      const x = j.x + Math.sin(j.dir) * k * 2.2, z = j.z + Math.cos(j.dir) * k * 2.2;
      this.jumpMesh.visible = true;
      this.jumpMesh.position.set(x, Math.sin(k * Math.PI) * 1.4 - 0.2, z);
      this.jumpMesh.rotation.set(-Math.cos(k * Math.PI) * 1.1, j.dir, 0, 'YXZ');
      if (k >= 1) { this.jumpMesh.visible = false; this.events.push({ type: 'splash', x, z }); this.jumper = null; }
    }

    // crabs scuttle sideways, flee into the sea when the player comes close
    for (let i = 0; i < this.crabs.length; i++) {
      const c = this.crabs[i];
      c.t += dt;
      const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz);
      let sx = 0, sz = 0;
      if (d < 4) { sx = dx / (d || 1) * 3; sz = dz / (d || 1) * 3; c.hide = Math.min(1, c.hide + dt * 0.5); }
      else {
        c.hide = Math.max(0, c.hide - dt * 0.2);
        const w = Math.sin(c.t * 0.8 + i) > 0.3 ? 1 : 0;
        sx = Math.cos(c.yaw) * 0.8 * w; sz = -Math.sin(c.yaw) * 0.8 * w;
        if (Math.hypot(c.x - c.hx, c.z - c.hz) > 4) { sx = (c.hx - c.x) * 0.4; sz = (c.hz - c.z) * 0.4; }
        if (Math.random() < dt * 0.3) c.yaw += Math.PI;
      }
      const nx = c.x + sx * dt, nz = c.z + sz * dt;
      if (T.getHeight(nx, nz) > -0.3) { c.x = nx; c.z = nz; }
      const y = T.getHeight(c.x, c.z) - c.hide * 0.25;
      _e.set(0, c.yaw, Math.sin(c.t * 18) * 0.05 * (sx || sz ? 1 : 0));
      _m.compose(_p.set(c.x, y, c.z), _q.setFromEuler(_e), _s.setScalar(c.s * (1 - c.hide * 0.6)));
      this.crabMesh.setMatrixAt(i, _m);
    }
    this.crabMesh.instanceMatrix.needsUpdate = true;

    // butterflies near the player by day
    let bi = 0;
    for (const b of this.butterflies) {
      b.t += dt;
      if (!b.live || Math.hypot(b.x - P.x, b.z - P.z) > 34) {
        b.live = false;
        if (day > 0.6 && Math.random() < dt * 2) {
          const q = this.landPoint(P.x, P.z, 26);
          if (q && T.zone(q.x, q.z) === 'grass') { b.x = q.x; b.z = q.z; b.y = q.h + 0.6; b.live = true; b.home = q; }
        }
      }
      if (day < 0.4) b.live = false;
      if (!b.live) { this.wingMesh.setMatrixAt(bi++, _m.makeScale(0, 0, 0)); this.wingMesh.setMatrixAt(bi++, _m.makeScale(0, 0, 0)); continue; }
      b.a += Math.sin(b.t * 0.9) * dt * 1.6;
      b.x += Math.sin(b.a) * dt * 1.1; b.z += Math.cos(b.a) * dt * 1.1;
      if (Math.hypot(b.x - b.home.x, b.z - b.home.z) > 6) b.a += dt * 2;
      const g = T.getHeight(b.x, b.z);
      b.y = damp(b.y, g + 0.7 + Math.sin(b.t * 1.7) * 0.35, 2, dt);
      const flap = Math.sin(b.t * 22) * 1.1;
      for (const side of [1, -1]) {
        _e.set(0, b.a, side * flap, 'YXZ');
        _m.compose(_p.set(b.x, b.y, b.z), _q.setFromEuler(_e), _s.set(side, 1, 1));
        this.wingMesh.setMatrixAt(bi++, _m);
      }
    }
    this.wingMesh.instanceMatrix.needsUpdate = true;

    // fireflies at night
    let fi = 0;
    for (const f of this.flies) {
      f.t += dt * f.sp;
      if (!f.live || Math.hypot(f.x - P.x, f.z - P.z) > 28) {
        f.live = false;
        if (night > 0.5 && Math.random() < dt * 3) {
          const q = this.landPoint(P.x, P.z, 22);
          if (q) { f.x = q.x; f.z = q.z; f.y = q.h + 0.5 + Math.random() * 1.6; f.hx = q.x; f.hz = q.z; f.live = true; }
        }
      }
      if (night < 0.3) f.live = false;
      if (!f.live) { this.flyMesh.setMatrixAt(fi++, _m.makeScale(0, 0, 0)); continue; }
      const x = f.hx + Math.sin(f.t * 0.7) * 1.5, z = f.hz + Math.cos(f.t * 0.53) * 1.5;
      const y = f.y + Math.sin(f.t * 1.3) * 0.3;
      const blink = clamp(Math.sin(f.t * 2.3) * 1.5 + 0.4, 0, 1);
      _m.compose(_p.set(x, y, z), _q.identity(), _s.setScalar(0.4 + blink * 0.9));
      this.flyMesh.setMatrixAt(fi++, _m);
    }
    this.flyMesh.instanceMatrix.needsUpdate = true;
    this.flyMat.opacity = clamp(night * 1.2, 0, 0.95);
  }
}
