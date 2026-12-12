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
  const h = rng.range(4.6, 6.4);
  const bark = seed % 2 ? 0x7a5a3a : 0x86684a;
  lp.add(G.cyl(0.2, 0.36, h, 7), bark, { p: [0, h / 2, 0], jitter: 0.06 });
  // buttress roots
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3;
    lp.add(G.taper(0.08, 0.55, 0.02, 0.1, 0.8), 0x6c4f33, { p: [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], r: [0, -a + Math.PI / 2, 0] });
  }
  // branches
  const greens = seed === 3 ? [0x4f9a3c, 0x5fae45, 0x3f8a36, 0x6cbb4c] : [0x3f8f3a, 0x4ea443, 0x5bb24b, 0x377f33];
  const nb = rng.int(3, 4);
  const tips = [[0, h + 0.4, 0]];
  for (let i = 0; i < nb; i++) {
    const a = i / nb * Math.PI * 2 + rng.range(-0.3, 0.3);
    const y0 = h * rng.range(0.62, 0.85), len = rng.range(1.3, 2.0);
    const dx = Math.cos(a), dz = Math.sin(a);
    const geo = G.cyl(0.06, 0.11, len, 5); geo.translate(0, len / 2, 0);
    const dir = new THREE.Vector3(dx * 0.75, 0.66, dz * 0.75).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    lp.add(geo, bark, { m: new THREE.Matrix4().compose(V(0, y0, 0), q, V(1, 1, 1)) });
    tips.push([dir.x * len, y0 + dir.y * len, dir.z * len]);
  }
  // layered canopy: a big crown plus a puff at each branch tip, flat-bottomed
  tips.forEach(([x, y, z], i) => {
    const sc = (i === 0 ? 1.9 : rng.range(1.2, 1.6));
    lp.add(G.ico(sc, 0), rng.pick(greens), { p: [x, y + 0.2, z], s: [1.1, 0.62, 1.1], jitter: 0.32 });
    lp.add(G.ico(sc * 0.7, 0), rng.pick(greens), { p: [x + rng.range(-0.4, 0.4), y + sc * 0.45, z + rng.range(-0.4, 0.4)], s: [1, 0.7, 1], jitter: 0.25 });
  });
  // hanging vines
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = tips[1 + (i % (tips.length - 1))];
    lp.add(G.cyl(0.02, 0.02, 1.2, 3), 0x3f7a34, { p: [x * 0.8, y - 0.8, z * 0.8] });
  }
  return lp.build();
}

export function treeStump(scale = 1) {
  const lp = new LP(6);
  lp.add(G.cyl(0.3 * scale, 0.42 * scale, 0.5, 7), 0x7a5a3a, { p: [0, 0.25, 0] });
  lp.add(G.cyl(0.29 * scale, 0.29 * scale, 0.02, 7), 0xd9b98a, { p: [0, 0.505, 0] });
  lp.add(G.cyl(0.15 * scale, 0.15 * scale, 0.025, 7), 0xb89566, { p: [0, 0.51, 0] });
  return lp.build();
}

export function bananaPlant(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const h = rng.range(1.9, 2.4);
  lp.add(G.cyl(0.11, 0.16, h, 6), 0x7d9a45, { p: [0, h / 2, 0], jitter: 0.02 });
  lp.add(G.cyl(0.09, 0.11, 0.5, 6), 0x6a8a3a, { p: [0, h - 0.1, 0] });
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rng.range(-0.2, 0.2);
    const len = rng.range(1.4, 1.9), dx = Math.cos(a), dz = Math.sin(a);
    const spine = [], widths = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      spine.push(V(dx * len * t, h + Math.sin(t * Math.PI * 0.7) * 0.6 - t * t * 0.7, dz * len * t));
      widths.push(Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.32 + 0.02);
    }
    leafStrip(lp, spine, widths, i % 2 ? 0x5fb84a : 0x6cc455, 0x4f9e3e, 0.08);
  }
  return lp.build();
}
export function bananaBunch() {
  const lp = new LP(8);
  lp.add(G.cyl(0.03, 0.03, 0.5, 5), 0x6a8a3a, { p: [0.2, 1.65, 0], r: [0, 0, 0.5] });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + r * 0.6;
    lp.add(G.cyl(0.05, 0.03, 0.26, 5), r === 0 ? 0xe9d24a : 0xffdc4a, { p: [0.3 + Math.cos(a) * 0.1, 1.42 - r * 0.12, Math.sin(a) * 0.1], r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7 + 0.4] });
  }
  lp.add(G.cone(0.08, 0.2, 5), 0x8a2a4a, { p: [0.36, 1.08, 0], r: [Math.PI, 0, 0] });
  return lp.build();
}

export function berryBush(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const greens = [0x3e8a3a, 0x4a9a40, 0x357a32];
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, Math.PI * 2), r = i === 0 ? 0 : rng.range(0.25, 0.5);
    const sz = i === 0 ? 0.62 : rng.range(0.42, 0.55);
    lp.add(G.ico(sz, 0), rng.pick(greens), { p: [Math.cos(a) * r, sz * 0.75, Math.sin(a) * r], s: [1, 0.85, 1], jitter: 0.1 });
  }
  return lp.build();
}
export function berryCluster(seed = 1) {
  const rng = new RNG(seed + 40);
  const lp = new LP(seed);
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0, Math.PI * 2), el = rng.range(0.2, 1.1);
    const r = 0.62;
    lp.add(G.ico(0.07, 0), rng.pick([0xd8264a, 0xc01f40, 0xf04060]), { p: [Math.cos(a) * Math.cos(el) * r, 0.5 + Math.sin(el) * r * 0.8, Math.sin(a) * Math.cos(el) * r] });
  }
  return lp.build();
}

export function herbPlant(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + rng.range(-0.2, 0.2);
    const h = rng.range(0.35, 0.55);
    lp.add(G.cone(0.07, h, 3), i % 2 ? 0x2fae7a : 0x4cc88f, { p: [Math.cos(a) * 0.08, h / 2, Math.sin(a) * 0.08], r: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] });
  }
  for (let i = 0; i < 3; i++) lp.add(G.octa(0.05), 0xc7a4ff, { p: [rng.range(-0.08, 0.08), rng.range(0.45, 0.6), rng.range(-0.08, 0.08)] });
  return lp.build();
}

export function boulder(seed = 1, iron = false) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const base = iron ? 0x8a7f78 : 0x9a958c;
  lp.add(G.dode(1.0, 0), (c, n, i) => (iron && i % 4 === 0 ? 0xb5602c : n.y > 0.75 && !iron ? 0x7aa04e : base), { p: [0, 0.55, 0], s: [1.25, 0.85, 1.05], jitter: 0.32, shade: 0.12 });
  lp.add(G.dode(0.55, 0), base, { p: [0.75, 0.3, 0.35], jitter: 0.2 });
  lp.add(G.dode(0.4, 0), iron ? 0x7a6e66 : 0x8c877f, { p: [-0.7, 0.2, -0.3], jitter: 0.15 });
  if (iron) for (let i = 0; i < 6; i++) {
    const a = rng.range(0, Math.PI * 2);
    lp.add(G.octa(0.12), i % 2 ? 0xc96a32 : 0xd8dde4, { p: [Math.cos(a) * 0.95, rng.range(0.4, 1.1), Math.sin(a) * 0.8] });
  }
  return lp.build();
}
export function rubble(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 6; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(0.1, 0.7), sz = rng.range(0.15, 0.28);
    lp.add(G.dode(sz, 0), rng.pick([0x9a958c, 0x8c877f, 0xa7a197]), { p: [Math.cos(a) * r, sz * 0.4, Math.sin(a) * r], s: [1.2, 0.6, 1], jitter: sz * 0.3 });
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

export function grassTuft(seed = 1, palette = [0x7ccc55, 0x6abf4b, 0x8fd65e]) {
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
    const col = rng.pick(palette);
    lp.tris([[bx - sx, 0, bz - sz], [bx + sx, 0, bz + sz], tip], col, 0.1);
    lp.tris([[bx + sx, 0, bz + sz], [bx - sx, 0, bz - sz], tip], col, 0.1);
  }
  return lp.build();
}

export function tallGrass(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 9; i++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(0, 0.22);
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = rng.range(0.6, 1.05), w = 0.06;
    const ang = rng.range(0, Math.PI), sx = Math.cos(ang) * w, sz = Math.sin(ang) * w;
    const lean = rng.range(-0.25, 0.25);
    const mid = [bx + lean * 0.4, h * 0.55, bz + lean * 0.2];
    const tip = [bx + lean, h, bz + lean * 0.5];
    const col = rng.pick([0x5fae45, 0x4f9e3c, 0x6cbb4c]);
    lp.tris([[bx - sx, 0, bz - sz], [bx + sx, 0, bz + sz], [mid[0] + sx * 0.6, mid[1], mid[2] + sz * 0.6]], col, 0.1);
    lp.tris([[bx - sx, 0, bz - sz], [mid[0] + sx * 0.6, mid[1], mid[2] + sz * 0.6], [mid[0] - sx * 0.6, mid[1], mid[2] - sz * 0.6]], col, 0.1);
    lp.tris([[mid[0] - sx * 0.6, mid[1], mid[2] - sz * 0.6], [mid[0] + sx * 0.6, mid[1], mid[2] + sz * 0.6], tip], col, 0.1);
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
