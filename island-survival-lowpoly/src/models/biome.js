// Low-poly models for the other islands: pines, cacti, dead trees, mangroves,
// ore boulders and the new forage plants (mushrooms, peppers, reeds, cocoa…).
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';

// recolour any vertex-coloured geometry toward `hex` by k (0..1)
export function tintGeo(geo, hex, k) {
  const g = geo.clone();
  const col = g.getAttribute('color');
  if (!col) return g;
  const c = new THREE.Color(hex);
  for (let i = 0; i < col.count; i++) {
    col.setXYZ(i, col.getX(i) + (c.r - col.getX(i)) * k, col.getY(i) + (c.g - col.getY(i)) * k, col.getZ(i) + (c.b - col.getZ(i)) * k);
  }
  col.needsUpdate = true;
  return g;
}

export function pineTree(seed = 1, snowy = false) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const h = rng.range(5.5, 7.5);
  lp.add(G.cyl(0.16, 0.3, h * 0.45, 6), 0x6a4a30, { p: [0, h * 0.22, 0], jitter: 0.04 });
  const greens = [0x2f6a3a, 0x3a7a44, 0x285e34];
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers, r = 1.9 * (1 - k * 0.68), y = h * 0.28 + k * h * 0.62;
    lp.add(G.cone(r, h * 0.36, 7), rng.pick(greens), { p: [0, y + h * 0.16, 0], r: [0, rng.range(0, 1), 0], jitter: 0.08 });
    if (snowy) lp.add(G.cone(r * 0.82, h * 0.12, 7), 0xf4f8fc, { p: [0, y + h * 0.29, 0], r: [0, rng.range(0, 1), 0] });
  }
  return lp.build();
}

export function cactus(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const h = rng.range(2.4, 3.4);
  const green = 0x5a9a4a, dark = 0x4a8a3c;
  lp.add(G.cyl(0.32, 0.36, h, 8), green, { p: [0, h / 2, 0] });
  lp.add(G.sphere(0.32, 8, 4), green, { p: [0, h, 0], s: [1, 0.6, 1] });
  for (const s of [1, -1]) {
    const y = h * rng.range(0.35, 0.55), len = rng.range(0.7, 1.1);
    lp.add(G.cyl(0.2, 0.2, 0.6, 7), dark, { p: [s * 0.5, y, 0], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.2, 0.2, len, 7), dark, { p: [s * 0.78, y + len / 2, 0] });
    lp.add(G.sphere(0.2, 7, 4), dark, { p: [s * 0.78, y + len, 0], s: [1, 0.6, 1] });
  }
  for (let i = 0; i < 8; i++) lp.add(G.box(0.02, 0.12, 0.02), 0xf0e8c0, { p: [Math.cos(i) * 0.36, rng.range(0.4, h), Math.sin(i) * 0.36] });
  return lp.build();
}

export function deadTree(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const h = rng.range(3.6, 5.2);
  const bark = 0x5a4a3c;
  lp.add(G.cyl(0.12, 0.3, h, 6), bark, { p: [0, h / 2, 0], jitter: 0.05 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + rng.range(0, 0.5), y = h * rng.range(0.45, 0.9), len = rng.range(1.0, 1.7);
    const geo = G.cyl(0.03, 0.08, len, 4); geo.translate(0, len / 2, 0);
    const dir = new THREE.Vector3(Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    lp.add(geo, bark, { m: new THREE.Matrix4().compose(new THREE.Vector3(0, y, 0), q, new THREE.Vector3(1, 1, 1)) });
  }
  return lp.build();
}

export function mangrove(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  const h = rng.range(3.8, 5.0);
  const bark = 0x5e4a36;
  lp.add(G.cyl(0.18, 0.24, h - 1, 6), bark, { p: [0, (h - 1) / 2 + 1, 0] });
  // stilt roots
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const geo = G.cyl(0.05, 0.07, 1.7, 4); geo.translate(0, 0.85, 0);
    const dir = new THREE.Vector3(-Math.cos(a) * 0.55, 1, -Math.sin(a) * 0.55).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    lp.add(geo, 0x4e3e2c, { m: new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.9, -0.1, Math.sin(a) * 0.9), q, new THREE.Vector3(1, 1, 1)) });
  }
  const greens = [0x4a7a3a, 0x3e6e34, 0x557f3e];
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, 6.28), r = i ? rng.range(0.6, 1.2) : 0;
    lp.add(G.ico(i ? 1.0 : 1.5, 0), rng.pick(greens), { p: [Math.cos(a) * r, h + rng.range(-0.2, 0.5), Math.sin(a) * r], s: [1.2, 0.6, 1.2], jitter: 0.25 });
  }
  return lp.build();
}

// boulders with coloured ore crystals (copper, gold, sulfur, crystal, relic…)
export function oreBoulder(seed, rock, ore, glow = false) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  lp.add(G.dode(1.0, 0), (c, n, i) => (i % 5 === 0 ? ore : rock), { p: [0, 0.55, 0], s: [1.25, 0.85, 1.05], jitter: 0.32, shade: 0.12 });
  lp.add(G.dode(0.55, 0), rock, { p: [0.75, 0.3, 0.35], jitter: 0.2 });
  lp.add(G.dode(0.4, 0), rock, { p: [-0.7, 0.2, -0.3], jitter: 0.15 });
  for (let i = 0; i < 7; i++) {
    const a = rng.range(0, Math.PI * 2);
    lp.add(G.octa(glow ? 0.16 : 0.12), ore, { p: [Math.cos(a) * 0.95, rng.range(0.4, 1.1), Math.sin(a) * 0.8], s: [1, glow ? 1.8 : 1, 1] });
  }
  return lp.build();
}

// ---- forage plants (plant mesh + optional "fruit" mesh that hides when picked) ----
export function mushroomPatch(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, 6.28), r = i ? rng.range(0.12, 0.3) : 0, s = rng.range(0.7, 1.2);
    lp.add(G.cyl(0.04 * s, 0.05 * s, 0.22 * s, 5), 0xf0e6d0, { p: [Math.cos(a) * r, 0.11 * s, Math.sin(a) * r] });
    lp.add(G.cone(0.17 * s, 0.12 * s, 7), i % 2 ? 0xc8503a : 0xd86848, { p: [Math.cos(a) * r, 0.25 * s, Math.sin(a) * r] });
    lp.add(G.box(0.03, 0.01, 0.03), 0xffffff, { p: [Math.cos(a) * r + 0.04, 0.3 * s, Math.sin(a) * r] });
  }
  return lp.build();
}
export function smallBush(seed, greens) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 4; i++) {
    const a = rng.range(0, 6.28), r = i ? rng.range(0.2, 0.4) : 0, sz = i ? rng.range(0.32, 0.42) : 0.5;
    lp.add(G.ico(sz, 0), rng.pick(greens), { p: [Math.cos(a) * r, sz * 0.75, Math.sin(a) * r], s: [1, 0.85, 1], jitter: 0.08 });
  }
  return lp.build();
}
export function fruitDots(seed, colors, n = 12, r = 0.5, y = 0.45, size = 0.07, shape = 'ico') {
  const rng = new RNG(seed + 40);
  const lp = new LP(seed);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2), el = rng.range(0.2, 1.1);
    const geo = shape === 'cone' ? G.cone(size * 0.6, size * 2.6, 5) : G.ico(size, 0);
    lp.add(geo, rng.pick(colors), { p: [Math.cos(a) * Math.cos(el) * r, y + Math.sin(el) * r * 0.8, Math.sin(a) * Math.cos(el) * r], r: shape === 'cone' ? [Math.PI, 0, 0] : [0, 0, 0] });
  }
  return lp.build();
}
export function reeds(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 12; i++) {
    const a = rng.range(0, 6.28), r = rng.range(0, 0.3), h = rng.range(1.0, 1.6);
    lp.add(G.cone(0.035, h, 3), rng.pick([0x8aa04a, 0x9ab05a, 0x7a9040]), { p: [Math.cos(a) * r, h / 2, Math.sin(a) * r], r: [rng.range(-0.15, 0.15), 0, rng.range(-0.15, 0.15)] });
    if (i % 3 === 0) lp.add(G.cyl(0.04, 0.04, 0.22, 5), 0x6a4a2a, { p: [Math.cos(a) * r, h * 0.85, Math.sin(a) * r] });
  }
  return lp.build();
}
export function cocoaTree(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  lp.add(G.cyl(0.1, 0.16, 1.8, 6), 0x6a4a30, { p: [0, 0.9, 0] });
  for (let i = 0; i < 4; i++) {
    const a = rng.range(0, 6.28), r = i ? 0.55 : 0;
    lp.add(G.ico(i ? 0.7 : 1.0, 0), rng.pick([0x3f7a34, 0x4a8a3c, 0x356e2e]), { p: [Math.cos(a) * r, 2.1 + rng.range(-0.2, 0.3), Math.sin(a) * r], s: [1.1, 0.7, 1.1], jitter: 0.15 });
  }
  return lp.build();
}
export function cocoaPods(seed = 1) {
  const lp = new LP(seed);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    lp.add(G.ico(0.1, 0), i % 2 ? 0xd88a2a : 0x9a5a2a, { p: [Math.cos(a) * 0.15, 0.7 + (i % 3) * 0.3, Math.sin(a) * 0.15], s: [0.8, 1.6, 0.8] });
  }
  return lp.build();
}
export function cactusPlant(seed = 1) {
  const lp = new LP(seed);
  lp.add(G.sphere(0.32, 8, 6), 0x5a9a4a, { p: [0, 0.3, 0], s: [1, 1.1, 1] });
  lp.add(G.sphere(0.22, 8, 6), 0x4a8a3c, { p: [0.34, 0.2, 0.1] });
  for (let i = 0; i < 8; i++) lp.add(G.box(0.02, 0.1, 0.02), 0xf0e8c0, { p: [Math.cos(i) * 0.33, 0.3 + Math.sin(i * 3) * 0.12, Math.sin(i) * 0.33] });
  return lp.build();
}
export function moonflower(seed = 1) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, 6.28), r = i ? 0.18 : 0, h = rng.range(0.4, 0.6);
    lp.add(G.cyl(0.012, 0.012, h, 3), 0x5a8a5a, { p: [Math.cos(a) * r, h / 2, Math.sin(a) * r] });
    for (let k = 0; k < 5; k++) { const b = k / 5 * Math.PI * 2; lp.add(G.ico(0.06, 0), 0xd8ccff, { p: [Math.cos(a) * r + Math.cos(b) * 0.07, h, Math.sin(a) * r + Math.sin(b) * 0.07], s: [1.4, 0.4, 1] }); }
    lp.add(G.ico(0.04, 0), 0xfff8d0, { p: [Math.cos(a) * r, h + 0.02, Math.sin(a) * r] });
  }
  return lp.build();
}
export function clayPit(seed = 1, color = 0xb4704a) {
  const rng = new RNG(seed);
  const lp = new LP(seed);
  for (let i = 0; i < 7; i++) {
    const a = rng.range(0, 6.28), r = i ? rng.range(0.3, 0.8) : 0, s = rng.range(0.35, 0.6);
    lp.add(G.dode(s, 0), color, { p: [Math.cos(a) * r, s * 0.35, Math.sin(a) * r], s: [1.3, 0.5, 1.2], jitter: 0.08, shade: 0.12 });
  }
  return lp.build();
}
