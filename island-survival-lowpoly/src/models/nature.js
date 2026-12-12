// Low-poly nature models: palms, jungle trees, bushes, ferns, grass, flowers,
// rocks, stone piles, pebbles, carrots, shells, driftwood, corals.
import * as THREE from 'three';
import { LP, G, mat } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A folded leaf strip along a polyline spine.
function leafStrip(lp, spine, widths, colA, colB, foldUp = 0.12, sideAxis = null) {
  for (let k = 0; k < spine.length - 1; k++) {
    const p0 = spine[k], p1 = spine[k + 1];
    const dir = p1.clone().sub(p0).normalize();
    const side = sideAxis ? sideAxis.clone() : new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    const up = new THREE.Vector3().crossVectors(side, dir).normalize().multiplyScalar(-1);
    const w0 = widths[k], w1 = widths[k + 1];
    const l0 = p0.clone().addScaledVector(side, w0).addScaledVector(up, -foldUp * w0);
    const r0 = p0.clone().addScaledVector(side, -w0).addScaledVector(up, -foldUp * w0);
    const l1 = p1.clone().addScaledVector(side, w1).addScaledVector(up, -foldUp * w1);
    const r1 = p1.clone().addScaledVector(side, -w1).addScaledVector(up, -foldUp * w1);
    const a = p0.toArray(), b = p1.toArray();
    // top faces (double sided via both windings)
    lp.tris([a, l0.toArray(), b, l0.toArray(), l1.toArray(), b], colA);
    lp.tris([a, b, r0.toArray(), r0.toArray(), b, r1.toArray()], colB);
    lp.tris([a, b, l0.toArray(), l0.toArray(), b, l1.toArray()], colA, 0.12);
    lp.tris([a, r0.toArray(), b, r0.toArray(), r1.toArray(), b], colB, 0.12);
  }
}

export function palmTree(seed = 1, height = 7.5) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const segs = 8;
  const lean = rng.range(0.6, 1.6);
  const curve = rng.range(0.6, 1.2);
  let prev = V(0, 0, 0);
  const pts = [prev];
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    pts.push(V(Math.pow(t, 1.6) * lean * curve, t * height, Math.pow(t, 2) * lean * 0.25));
  }
  for (let i = 0; i < segs; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = a.distanceTo(b);
    const r0 = 0.3 - i * 0.022, r1 = 0.3 - (i + 1) * 0.022;
    const geo = G.cyl(r1, r0 * 1.08, len * 1.04, 6);
    geo.translate(0, len / 2, 0);
    const dir = b.clone().sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    const m = new THREE.Matrix4().compose(a, q, V(1, 1, 1));
    lp.add(geo, i % 2 ? 0x9a7550 : 0x86643f, { m, shade: 0.05 });
    // ring collar
    const ring = G.cyl(r1 * 1.18, r1 * 1.1, 0.08, 6);
    ring.translate(0, len, 0);
    lp.add(ring, 0x6f5233, { m, shade: 0.03 });
  }
  const top = pts[segs];
  // crown bulb
  lp.add(G.ico(0.38, 0), 0x6e5a32, { p: [top.x, top.y + 0.05, top.z], jitter: 0.08 });
  // fronds
  const fronds = rng.int(8, 10);
  for (let f = 0; f < fronds; f++) {
    const ang = (f / fronds) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const len = rng.range(3.0, 3.9);
    const rise = rng.range(0.5, 1.0);
    const spine = [], widths = [];
    const n = 6;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const out = t * len;
      const y = rise * Math.sin(t * Math.PI * 0.55) - t * t * 2.0;
      spine.push(V(top.x + dx * out, top.y + 0.15 + y, top.z + dz * out));
      widths.push(Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.62 + 0.02);
    }
    const green = f % 2 ? 0x4fae3c : 0x3f9a35;
    const green2 = f % 2 ? 0x63c24a : 0x52b040;
    leafStrip(lp, spine, widths, green2, green, 0.35);
  }
  // coconuts
  const nuts = rng.int(3, 4);
  for (let c = 0; c < nuts; c++) {
    const a = (c / nuts) * Math.PI * 2 + 0.4;
    lp.add(G.ico(0.2, 0), c % 2 ? 0x6b4a26 : 0x7c8f2e, { p: [top.x + Math.cos(a) * 0.32, top.y - 0.25, top.z + Math.sin(a) * 0.32], jitter: 0.04 });
  }
  return lp.build();
}

export function palmStump() {
  const lp = new LP(5);
  lp.add(G.cyl(0.26, 0.34, 0.45, 6), 0x86643f, { p: [0, 0.22, 0] });
  lp.add(G.cyl(0.24, 0.24, 0.02, 6), 0xd9b98a, { p: [0, 0.455, 0] });
  lp.add(G.cyl(0.12, 0.12, 0.025, 6), 0xb89566, { p: [0, 0.46, 0] });
  return lp.build();
}

export function jungleTree(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const h = rng.range(4.5, 6.5);
  lp.add(G.cyl(0.22, 0.38, h, 6), 0x7a5a3a, { p: [0, h / 2, 0], jitter: 0.06 });
  // roots
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.3;
    lp.add(G.cone(0.18, 0.9, 4), 0x6c4f33, { p: [Math.cos(a) * 0.32, 0.25, Math.sin(a) * 0.32], r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] });
  }
  // branches + canopy blobs
  const greens = [0x3f8f3a, 0x4ea443, 0x5bb24b, 0x377f33];
  const blobs = rng.int(4, 6);
  for (let i = 0; i < blobs; i++) {
    const a = rng.range(0, Math.PI * 2), r = i === 0 ? 0 : rng.range(0.9, 1.8);
    const y = h + rng.range(-0.6, 1.2);
    const s = rng.range(1.3, 2.0) * (i === 0 ? 1.3 : 1);
    lp.add(G.ico(s, 0), rng.pick(greens), { p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [1, 0.78, 1], jitter: 0.35 });
  }
  return lp.build();
}

export function bush(seed = 1, flowers = false) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const greens = [0x4a9d3e, 0x5ab34a, 0x3e8a36];
  const n = rng.int(3, 5);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(0.15, 0.55);
    const s = rng.range(0.45, 0.75);
    lp.add(G.ico(s, 0), rng.pick(greens), { p: [Math.cos(a) * r, s * 0.7, Math.sin(a) * r], s: [1, 0.8, 1], jitter: 0.12 });
  }
  if (flowers) {
    const fc = rng.pick([0xff5a6e, 0xffd04a, 0xff8a3d, 0xf5f0ff]);
    for (let i = 0; i < 6; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0.35, 0.7);
      lp.add(G.octa(0.11), fc, { p: [Math.cos(a) * r, rng.range(0.55, 1.0), Math.sin(a) * r] });
    }
  }
  return lp.build();
}

export function fern(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const n = 7;
  for (let f = 0; f < n; f++) {
    const a = (f / n) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const dx = Math.cos(a), dz = Math.sin(a);
    const len = rng.range(0.7, 1.1);
    const spine = [], widths = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      spine.push(V(dx * len * t, Math.sin(t * Math.PI * 0.8) * 0.5, dz * len * t));
      widths.push(Math.sin(Math.min(1, t * 1.3) * Math.PI) * 0.16 + 0.01);
    }
    leafStrip(lp, spine, widths, 0x5cba4a, 0x46a03c, 0.2);
  }
  return lp.build();
}

export function grassTuft(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(0, 0.12);
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = rng.range(0.28, 0.5);
    const w = 0.05;
    const lean = rng.range(-0.12, 0.12);
    const ang = rng.range(0, Math.PI);
    const sx = Math.cos(ang) * w, sz = Math.sin(ang) * w;
    const tip = [bx + lean, h, bz + lean * 0.5];
    const col = rng.pick([0x7ccc55, 0x6abf4b, 0x8fd65e]);
    lp.tris([[bx - sx, 0, bz - sz], [bx + sx, 0, bz + sz], tip], col, 0.1);
    lp.tris([[bx + sx, 0, bz + sz], [bx - sx, 0, bz - sz], tip], col, 0.1);
  }
  return lp.build();
}

export function flower(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const col = rng.pick([0xff6f91, 0xffd34e, 0xffffff, 0xb57bff, 0xff8a3d]);
  const h = rng.range(0.25, 0.4);
  lp.add(G.cyl(0.012, 0.015, h, 3), 0x4e9a3a, { p: [0, h / 2, 0] });
  for (let p = 0; p < 5; p++) {
    const a = p / 5 * Math.PI * 2;
    lp.add(G.tetra(0.06), col, { p: [Math.cos(a) * 0.05, h, Math.sin(a) * 0.05], s: [1, 0.4, 1] });
  }
  lp.add(G.octa(0.035), 0xffe066, { p: [0, h + 0.02, 0] });
  lp.add(G.tetra(0.07), 0x5cb84a, { p: [0.04, h * 0.4, 0], s: [1, 0.3, 0.6] });
  return lp.build();
}

export function rock(seed = 1, size = 1, mossy = false) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const base = rng.pick([0x9b968e, 0x8c877f, 0xa7a197]);
  lp.add(G.dode(size, 0), (c, n) => (mossy && n.y > 0.7 ? 0x6aa84a : base), { s: [rng.range(1, 1.4), rng.range(0.55, 0.85), rng.range(0.9, 1.2)], p: [0, size * 0.35, 0], jitter: size * 0.35, shade: 0.1 });
  if (rng.chance(0.6)) {
    const s2 = size * rng.range(0.35, 0.55);
    lp.add(G.dode(s2, 0), base, { p: [size * 0.9, s2 * 0.3, size * 0.3], jitter: s2 * 0.3 });
  }
  return lp.build();
}

export function stonePile(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const greys = [0x9a958d, 0x8a857d, 0xaaa499, 0x7f7a72];
  for (let i = 0; i < 11; i++) {
    const a = rng.range(0, Math.PI * 2), r = i < 3 ? rng.range(0, 0.3) : rng.range(0.4, 1.0);
    const s = i < 3 ? rng.range(0.42, 0.55) : rng.range(0.25, 0.42);
    const y = i < 3 ? 0.55 + rng.range(0, 0.25) : s * 0.5;
    lp.add(G.dode(s, 0), rng.pick(greys), { p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [1, 0.75, 1], jitter: s * 0.4, shade: 0.12 });
  }
  // rusty iron flecks
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(0.2, 0.8);
    lp.add(G.octa(0.09), 0xb0582c, { p: [Math.cos(a) * r, rng.range(0.25, 0.8), Math.sin(a) * r] });
  }
  return lp.build();
}

export function pebbles(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const n = rng.int(2, 3);
  for (let i = 0; i < n; i++) {
    const s = rng.range(0.11, 0.17);
    lp.add(G.dode(s, 0), rng.pick([0x8f8a82, 0xa39d93, 0x7d786f]), { p: [i * 0.2 - 0.2, s * 0.45, rng.range(-0.1, 0.1)], s: [1.2, 0.65, 1], jitter: s * 0.3 });
  }
  return lp.build();
}

export function carrotPlant(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  // orange shoulder poking out of the soil
  lp.add(G.cone(0.075, 0.22, 6), 0xff8c1a, { p: [0, 0.02, 0], r: [Math.PI, 0, 0] });
  lp.add(G.cyl(0.11, 0.13, 0.04, 6), 0x8a6a40, { p: [0, 0.0, 0] });
  // leafy top
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + rng.range(-0.3, 0.3);
    const h = rng.range(0.32, 0.45);
    lp.add(G.cone(0.05, h, 3), i % 2 ? 0x4fb03a : 0x63c44a, { p: [Math.cos(a) * 0.06, 0.12 + h / 2, Math.sin(a) * 0.06], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] });
  }
  return lp.build();
}

export function shell(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  if (rng.chance(0.5)) {
    // starfish
    const col = rng.pick([0xff7a5c, 0xffa64d, 0xe85d75]);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      lp.add(G.cone(0.05, 0.16, 3), col, { p: [Math.cos(a) * 0.07, 0.02, Math.sin(a) * 0.07], r: [0, -a, Math.PI / 2], s: [1, 1, 0.5] });
    }
  } else {
    lp.add(G.cone(0.08, 0.06, 6), rng.pick([0xfff0e0, 0xffd8c8, 0xf0e2c8]), { p: [0, 0.03, 0], r: [0.3, 0, 0] });
  }
  return lp.build();
}

export function driftwood(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const len = rng.range(1.6, 2.6);
  lp.add(G.cyl(0.12, 0.16, len, 5), 0xb8a38a, { p: [0, 0.12, 0], r: [0, 0, Math.PI / 2], jitter: 0.05 });
  lp.add(G.cyl(0.05, 0.08, 0.7, 4), 0xa8937a, { p: [len * 0.2, 0.25, 0.2], r: [0.8, 0, 0.6] });
  return lp.build();
}

export function coral(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const col = rng.pick([0xff6f91, 0xffa94d, 0xb57bff, 0x4fd1c5]);
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, Math.PI * 2);
    const h = rng.range(0.3, 0.8);
    lp.add(G.cone(0.1, h, 4), col, { p: [Math.cos(a) * 0.2, h / 2, Math.sin(a) * 0.2], r: [rng.range(-0.4, 0.4), 0, rng.range(-0.4, 0.4)] });
  }
  lp.add(G.dode(0.3, 0), 0x8a8f7a, { p: [0, 0.1, 0], s: [1, 0.5, 1], jitter: 0.08 });
  return lp.build();
}

export function sapling() {
  const lp = new LP(9);
  lp.add(G.cyl(0.04, 0.06, 0.6, 5), 0x8a6a40, { p: [0, 0.3, 0] });
  for (let f = 0; f < 4; f++) {
    const a = f / 4 * Math.PI * 2;
    const spine = [V(0, 0.6, 0), V(Math.cos(a) * 0.3, 0.75, Math.sin(a) * 0.3), V(Math.cos(a) * 0.55, 0.6, Math.sin(a) * 0.55)];
    leafStrip(lp, spine, [0.02, 0.14, 0.02], 0x63c24a, 0x4fae3c, 0.3);
  }
  return lp.build();
}
