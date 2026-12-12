// Beach props carried over from the original prototype's scene (shipwreck,
// barrels, crates, chest) — rebuilt as consistent low-poly models.
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';

const WOOD = 0x9a6d43, WOOD_D = 0x7a5232, WOOD_L = 0xb88a58, METAL = 0x5c5f66;

export function barrel() {
  const lp = new LP(21);
  lp.add(G.cyl(0.34, 0.34, 0.12, 8), WOOD, { p: [0, 0.06, 0] });
  lp.add(G.cyl(0.4, 0.34, 0.4, 8), WOOD_L, { p: [0, 0.32, 0] });
  lp.add(G.cyl(0.34, 0.4, 0.4, 8), WOOD_L, { p: [0, 0.72, 0] });
  lp.add(G.cyl(0.41, 0.41, 0.06, 8), METAL, { p: [0, 0.22, 0] });
  lp.add(G.cyl(0.41, 0.41, 0.06, 8), METAL, { p: [0, 0.82, 0] });
  lp.add(G.cyl(0.33, 0.33, 0.03, 8), WOOD_D, { p: [0, 0.93, 0] });
  return lp.build();
}

export function crate(size = 0.8) {
  const lp = new LP(22);
  const s = size;
  lp.add(G.box(s, s, s), WOOD_L, { p: [0, s / 2, 0] });
  const t = 0.07;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lp.add(G.box(t, s + 0.01, t), WOOD_D, { p: [sx * (s / 2 - t / 2 + 0.005), s / 2, sz * (s / 2 - t / 2 + 0.005)] });
  }
  for (const y of [t / 2, s - t / 2]) {
    lp.add(G.box(s + 0.01, t, t), WOOD_D, { p: [0, y, s / 2] });
    lp.add(G.box(s + 0.01, t, t), WOOD_D, { p: [0, y, -s / 2] });
    lp.add(G.box(t, t, s + 0.01), WOOD_D, { p: [s / 2, y, 0] });
    lp.add(G.box(t, t, s + 0.01), WOOD_D, { p: [-s / 2, y, 0] });
  }
  lp.add(G.box(s * 1.3, t * 0.8, t), WOOD_D, { p: [0, s / 2, s / 2 + 0.01], r: [0, 0, Math.PI / 4] });
  return lp.build();
}

export function chest() {
  const lp = new LP(23);
  lp.add(G.box(1.0, 0.5, 0.65), WOOD, { p: [0, 0.25, 0] });
  lp.add(G.cyl(0.33, 0.33, 1.0, 6, 1), WOOD_L, { p: [0, 0.5, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1] });
  lp.add(G.box(1.02, 0.08, 0.67), 0xc9a04a, { p: [0, 0.5, 0] });
  for (const x of [-0.35, 0.35]) lp.add(G.box(0.08, 0.86, 0.68), 0xc9a04a, { p: [x, 0.42, 0] });
  lp.add(G.box(0.14, 0.16, 0.06), 0xe0c060, { p: [0, 0.48, 0.34] });
  return lp.build();
}

export function shipwreck() {
  const lp = new LP(24);
  // hull: a series of ribs and planks, tilted and broken
  const L = 9, W = 3.2, H = 2.2;
  const ribs = 7;
  for (let i = 0; i < ribs; i++) {
    const z = -L / 2 + (i / (ribs - 1)) * L;
    const taper = 1 - Math.pow(Math.abs(z) / (L / 2), 2) * 0.55;
    const w = W * taper;
    for (const s of [-1, 1]) {
      if (i === 5 && s === 1) continue; // broken rib
      lp.add(G.box(0.18, H * taper, 0.22), WOOD_D, { p: [s * w / 2, H * taper / 2, z], r: [0, 0, -s * 0.18] });
    }
  }
  // planks on the port side + bottom
  for (let k = 0; k < 5; k++) {
    const y = 0.25 + k * 0.42;
    const lenK = L * (0.95 - k * 0.07);
    lp.add(G.box(0.12, 0.36, lenK), k % 2 ? WOOD : WOOD_L, { p: [-W / 2 + 0.15 + k * 0.06, y, 0.2], r: [0, 0, 0.18] });
    if (k < 2) lp.add(G.box(0.12, 0.36, lenK * 0.6), k % 2 ? WOOD : WOOD_L, { p: [W / 2 - 0.15 - k * 0.06, y, -1.5], r: [0, 0, -0.18] });
  }
  lp.add(G.box(W * 0.8, 0.2, L * 0.9), WOOD_D, { p: [0, 0.1, 0] });
  // keel + bow post
  lp.add(G.box(0.3, 0.3, L * 1.05), WOOD_D, { p: [0, 0.0, 0] });
  lp.add(G.box(0.25, 3.0, 0.3), WOOD_D, { p: [0, 1.4, L / 2 + 0.2], r: [0.35, 0, 0] });
  // broken mast + torn sail
  lp.add(G.cyl(0.14, 0.18, 4.6, 6), WOOD, { p: [0.2, 2.1, -0.8], r: [0.25, 0, 0.32] });
  lp.add(G.box(2.4, 0.12, 0.12), WOOD, { p: [0.75, 3.6, -0.4], r: [0.25, 0, 0.32] });
  lp.tris([[0.0, 3.5, -0.5], [1.9, 3.95, -0.25], [1.2, 1.9, 0.3]], 0xeae0c8, 0.05);
  lp.tris([[0.0, 3.5, -0.5], [1.2, 1.9, 0.3], [1.9, 3.95, -0.25]], 0xd8ccb0, 0.05);
  return lp.build();
}

export function rowboat() {
  const lp = new LP(25);
  lp.add(G.taper(0.6, 2.0, 1.2, 2.8, 0.55), WOOD_L, { p: [0, 0, 0] });
  lp.add(G.box(1.1, 0.08, 0.3), WOOD_D, { p: [0, 0.45, 0.3] });
  lp.add(G.box(0.08, 0.08, 1.8), WOOD_D, { p: [0.35, 0.58, -0.1], r: [0, 0.2, 0.15] });
  return lp.build();
}
