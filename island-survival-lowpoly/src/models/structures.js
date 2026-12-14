// Low-poly models of the buildings that systems place on islands: farm
// plots, greenhouse, sprinkler, compost bin, animal pen, cooking stations,
// workshops, well, rain collector, settler huts, the research desk and the
// endgame headquarters. Each returns a BufferGeometry built at y = 0 with the
// front facing +Z. `level` adds visible upgrades.
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';

const WOOD = 0x9a6d43, WOOD_D = 0x7a5232, WOOD_L = 0xb88a58, STONE = 0x9d978d, STONE_D = 0x827c73, METAL = 0x5c5f66, SOIL = 0x5a3e28, SOIL_W = 0x3e2a1a;

function post(lp, x, z, h, c = WOOD_D, w = 0.14) { lp.add(G.box(w, h, w), c, { p: [x, h / 2, z] }); }
function rail(lp, x0, z0, x1, z1, y, c = WOOD) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  lp.add(G.box(0.08, 0.1, len), c, { p: [(x0 + x1) / 2, y, (z0 + z1) / 2], r: [0, Math.atan2(x1 - x0, z1 - z0), 0] });
}

export const STRUCTURE_GEO = {
  farm_plot(level = 1, opt = {}) {
    const lp = new LP(31);
    const s = 1.05;
    // raised bed with a timber border (stone border when upgraded)
    const bc = level >= 2 ? STONE : WOOD;
    for (const [x, z, w, d] of [[0, -s, 2.3, 0.16], [0, s, 2.3, 0.16], [-s, 0, 0.16, 2.0], [s, 0, 0.16, 2.0]]) lp.add(G.box(w, 0.24, d), bc, { p: [x, 0.12, z] });
    lp.add(G.box(2.0, 0.16, 2.0), opt.wet ? SOIL_W : SOIL, { p: [0, 0.1, 0] });
    // furrows
    for (const z of [-0.6, 0, 0.6]) lp.add(G.box(1.9, 0.05, 0.16), opt.wet ? 0x2e1f14 : 0x4a3220, { p: [0, 0.19, z] });
    if (level >= 3) for (const x of [-1.15, 1.15]) lp.add(G.cyl(0.05, 0.05, 2.2, 5), 0x6a8aa8, { p: [x, 0.3, 0], r: [Math.PI / 2, 0, 0] });
    return lp.build();
  },
  sprinkler(level = 1) {
    const lp = new LP(32);
    lp.add(G.cyl(0.08, 0.1, 1.0, 6), 0x6a8aa8, { p: [0, 0.5, 0] });
    lp.add(G.cyl(0.25, 0.25, 0.08, 8), 0x5a7a98, { p: [0, 1.02, 0] });
    for (let i = 0; i < 4; i++) lp.add(G.box(0.5, 0.05, 0.06), 0x8aaac8, { p: [Math.cos(i * Math.PI / 2) * 0.25, 1.06, Math.sin(i * Math.PI / 2) * 0.25], r: [0, -i * Math.PI / 2, 0] });
    lp.add(G.cyl(0.3, 0.35, 0.12, 8), STONE, { p: [0, 0.06, 0] });
    return lp.build();
  },
  greenhouse(level = 1) {
    const lp = new LP(33);
    const W = 5.2, D = 4.2, H = 2.2;
    lp.add(G.box(W + 0.3, 0.2, D + 0.3), STONE, { p: [0, 0.1, 0] });
    for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, D / 2]) post(lp, x, z, H, 0xe8e8e0, 0.12);
    for (const z of [-D / 2, D / 2]) rail(lp, -W / 2, z, W / 2, z, H, 0xe8e8e0);
    for (const x of [-W / 2, W / 2]) rail(lp, x, -D / 2, x, D / 2, H, 0xe8e8e0);
    // ridge
    lp.add(G.box(0.12, 0.12, D + 0.2), 0xe8e8e0, { p: [0, H + 0.9, 0] });
    for (const s of [-1, 1]) lp.add(G.box(W / 2 + 0.25, 0.08, 0.1), 0xe8e8e0, { p: [s * W / 4, H + 0.45, D / 2], r: [0, 0, s * -0.35] });
    for (const s of [-1, 1]) lp.add(G.box(W / 2 + 0.25, 0.08, 0.1), 0xe8e8e0, { p: [s * W / 4, H + 0.45, -D / 2], r: [0, 0, s * -0.35] });
    // planting beds inside
    for (const x of [-1.4, 1.4]) lp.add(G.box(1.6, 0.3, D - 0.8), SOIL, { p: [x, 0.3, 0] });
    if (level >= 2) lp.add(G.cyl(0.25, 0.25, 0.8, 8), 0x6a8aa8, { p: [0, 0.6, -D / 2 + 0.5] });
    return lp.build();
  },
  greenhouse_glass() {
    const lp = new LP(34);
    const W = 5.2, D = 4.2, H = 2.2;
    for (const z of [-D / 2, D / 2]) lp.add(G.box(W, H, 0.04), 0xcfefff, { p: [0, H / 2 + 0.2, z] });
    for (const x of [-W / 2, W / 2]) lp.add(G.box(0.04, H, D), 0xcfefff, { p: [x, H / 2 + 0.2, 0] });
    for (const s of [-1, 1]) lp.add(G.box(W / 2 + 0.2, 0.04, D), 0xcfefff, { p: [s * W / 4, H + 0.55, 0], r: [0, 0, s * -0.35] });
    return lp.build();
  },
  compost_bin(level = 1) {
    const lp = new LP(35);
    for (const [x, z, w, d] of [[0, -0.55, 1.2, 0.1], [0, 0.55, 1.2, 0.1], [-0.55, 0, 0.1, 1.2], [0.55, 0, 0.1, 1.2]]) for (let k = 0; k < 3; k++) lp.add(G.box(w, 0.2, d), k % 2 ? WOOD : WOOD_L, { p: [x, 0.15 + k * 0.25, z] });
    lp.add(G.box(1.0, 0.4, 1.0), 0x5a4028, { p: [0, 0.3, 0] });
    return lp.build();
  },
  pen(level = 1) {
    const lp = new LP(36);
    const R = 3 + (level - 1) * 0.8;
    const n = 8 + level * 2;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const x0 = Math.cos(a0) * R, z0 = Math.sin(a0) * R, x1 = Math.cos(a1) * R, z1 = Math.sin(a1) * R;
      post(lp, x0, z0, 1.0);
      if (Math.abs(Math.atan2(Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)) - Math.PI / 2) < Math.PI / n) continue; // gate gap on +Z
      rail(lp, x0, z0, x1, z1, 0.45); rail(lp, x0, z0, x1, z1, 0.85);
    }
    // trough and a little shelter
    lp.add(G.box(1.4, 0.3, 0.45), WOOD_D, { p: [0, 0.15, -R + 0.8] });
    lp.add(G.box(1.2, 0.08, 0.3), 0xe0c860, { p: [0, 0.31, -R + 0.8] });
    lp.add(G.box(1.8, 1.0, 1.4), WOOD, { p: [R - 1.4, 0.5, -0.6] });
    lp.add(G.taper(2.2, 1.8, 0.2, 1.8, 0.6), 0xb5543a, { p: [R - 1.4, 1.0, -0.6] });
    return lp.build();
  },
  oven(level = 1) {
    const lp = new LP(37);
    lp.add(G.box(1.6, 0.6, 1.4), STONE_D, { p: [0, 0.3, 0] });
    lp.add(G.sphere(0.75, 8, 5), level >= 2 ? 0xb5543a : STONE, { p: [0, 0.6, 0], s: [1, 0.8, 0.9] });
    lp.add(G.box(0.5, 0.36, 0.1), 0x2a2020, { p: [0, 0.82, 0.62] });
    lp.add(G.cyl(0.12, 0.14, 0.7, 6), STONE_D, { p: [0.3, 1.3, -0.3] });
    return lp.build();
  },
  smoker(level = 1) {
    const lp = new LP(38);
    lp.add(G.box(1.0, 1.4, 0.8), WOOD_D, { p: [0, 0.7, 0] });
    lp.add(G.taper(1.2, 1.0, 0.2, 0.2, 0.5), WOOD, { p: [0, 1.4, 0] });
    lp.add(G.cyl(0.08, 0.08, 0.5, 6), METAL, { p: [0, 2.0, 0] });
    lp.add(G.box(0.7, 0.9, 0.04), 0x4a3220, { p: [0, 0.8, 0.41] });
    return lp.build();
  },
  drying_rack(level = 1) {
    const lp = new LP(39);
    for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) post(lp, x, z, 1.4, WOOD_D, 0.08);
    for (const y of [0.6, 1.0, 1.35]) lp.add(G.box(1.7, 0.04, 0.7), WOOD_L, { p: [0, y, 0] });
    for (let i = 0; i < 6; i++) lp.add(G.box(0.18, 0.04, 0.12), i % 2 ? 0xa0402a : 0xf8a020, { p: [-0.6 + i * 0.24, 1.04, 0] });
    return lp.build();
  },
  well(level = 1) {
    const lp = new LP(40);
    lp.add(G.cyl(0.8, 0.85, 0.8, 9), STONE, { p: [0, 0.4, 0], jitter: 0.04 });
    lp.add(G.cyl(0.62, 0.62, 0.82, 9), 0x2a4a5a, { p: [0, 0.42, 0] });
    for (const x of [-0.7, 0.7]) post(lp, x, 0, 1.9, WOOD_D, 0.12);
    lp.add(G.taper(1.9, 1.3, 0.1, 1.3, 0.6), 0xb5543a, { p: [0, 1.9, 0] });
    lp.add(G.cyl(0.07, 0.07, 1.4, 6), WOOD, { p: [0, 1.5, 0], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.16, 0.13, 0.25, 7), WOOD_L, { p: [0.2, 1.1, 0] });
    return lp.build();
  },
  rain_collector(level = 1) {
    const lp = new LP(41);
    lp.add(G.cyl(0.42, 0.38, 0.9, 8), WOOD_L, { p: [0, 0.45, 0] });
    for (const y of [0.2, 0.7]) lp.add(G.cyl(0.43, 0.43, 0.06, 8), METAL, { p: [0, y, 0] });
    lp.add(G.cone(0.75, 0.5, 8), 0x6a8aa8, { p: [0, 1.2, 0], r: [Math.PI, 0, 0] });
    for (let i = 0; i < 3; i++) post(lp, Math.cos(i * 2.1) * 0.6, Math.sin(i * 2.1) * 0.6, 1.45, WOOD_D, 0.06);
    return lp.build();
  },
  workbench(level = 1) {
    const lp = new LP(42);
    lp.add(G.box(1.8, 0.12, 0.8), WOOD_L, { p: [0, 0.9, 0] });
    for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) post(lp, x, z, 0.85, WOOD_D, 0.1);
    lp.add(G.box(1.6, 0.06, 0.6), WOOD, { p: [0, 0.35, 0] });
    lp.add(G.box(0.3, 0.2, 0.2), METAL, { p: [0.6, 1.05, 0.1] });
    lp.add(G.box(0.5, 0.05, 0.08), WOOD_D, { p: [-0.3, 0.99, 0.15], r: [0, 0.4, 0] });
    if (level >= 2) { lp.add(G.box(1.8, 0.7, 0.08), WOOD_D, { p: [0, 1.35, -0.38] }); for (let i = 0; i < 4; i++) lp.add(G.box(0.06, 0.3, 0.04), METAL, { p: [-0.6 + i * 0.4, 1.4, -0.32] }); }
    if (level >= 3) lp.add(G.cyl(0.25, 0.25, 0.1, 10), METAL, { p: [-0.6, 1.0, -0.1], r: [Math.PI / 2, 0, 0] });
    return lp.build();
  },
  forge(level = 1) {
    const lp = new LP(43);
    lp.add(G.box(1.4, 1.0, 1.2), STONE_D, { p: [-0.4, 0.5, 0], jitter: 0.05 });
    lp.add(G.box(0.6, 0.4, 0.1), 0xff6a1a, { p: [-0.4, 0.55, 0.61] });
    lp.add(G.cyl(0.25, 0.3, 1.4, 6), STONE, { p: [-0.6, 1.7, -0.2] });
    // anvil
    lp.add(G.box(0.3, 0.5, 0.3), WOOD_D, { p: [0.75, 0.25, 0.2] });
    lp.add(G.box(0.6, 0.2, 0.25), METAL, { p: [0.75, 0.6, 0.2] });
    if (level >= 2) lp.add(G.box(0.5, 0.6, 0.5), 0x3a3a3a, { p: [0.75, 0.3, -0.5] });
    return lp.build();
  },
  loom(level = 1) {
    const lp = new LP(44);
    for (const x of [-0.7, 0.7]) for (const z of [-0.35, 0.35]) post(lp, x, z, 1.5, WOOD_D, 0.08);
    lp.add(G.box(1.5, 0.08, 0.08), WOOD, { p: [0, 1.45, -0.35] });
    lp.add(G.box(1.5, 0.08, 0.08), WOOD, { p: [0, 0.6, 0.35] });
    lp.add(G.box(1.2, 0.9, 0.02), 0xe8dcc0, { p: [0, 1.0, 0], r: [0.35, 0, 0] });
    lp.add(G.box(0.5, 0.06, 0.4), WOOD_L, { p: [0, 0.55, 0.65] });
    return lp.build();
  },
  hut(level = 1) {
    const lp = new LP(45);
    const W = 3.2, D = 3.0, H = 2.0;
    lp.add(G.box(W + 0.2, 0.25, D + 0.2), STONE, { p: [0, 0.12, 0] });
    lp.add(G.box(W, H, D), level >= 2 ? 0xd8c8a8 : WOOD_L, { p: [0, 0.25 + H / 2, 0] });
    lp.add(G.taper(W + 0.6, D + 0.6, 0.2, D + 0.6, 1.3), level >= 3 ? 0xb5543a : 0xc8a85a, { p: [0, H + 0.25, 0] });
    lp.add(G.box(0.8, 1.4, 0.06), WOOD_D, { p: [0, 0.95, D / 2 + 0.02] });
    for (const x of [-1.0, 1.0]) lp.add(G.box(0.5, 0.45, 0.05), 0x9fd8ff, { p: [x, 1.4, D / 2 + 0.02] });
    return lp.build();
  },
  research_desk(level = 1) {
    const lp = new LP(46);
    lp.add(G.box(1.6, 0.1, 0.9), WOOD_D, { p: [0, 0.85, 0] });
    for (const x of [-0.7, 0.7]) for (const z of [-0.35, 0.35]) post(lp, x, z, 0.8, WOOD_D, 0.08);
    lp.add(G.box(0.5, 0.04, 0.35), 0xf0e8d0, { p: [-0.3, 0.92, 0.1], r: [0, 0.2, 0] });
    lp.add(G.cyl(0.06, 0.1, 0.3, 6), 0x9fe8ff, { p: [0.4, 1.05, 0] });
    lp.add(G.box(1.4, 1.3, 0.35), WOOD, { p: [0, 0.65, -0.75] });
    for (let i = 0; i < 6; i++) lp.add(G.box(0.12, 0.3, 0.25), [0xb04a3a, 0x3a7a8a, 0xe0b040][i % 3], { p: [-0.5 + i * 0.2, 1.0, -0.7] });
    if (level >= 2) lp.add(G.cyl(0.04, 0.04, 0.6, 5), 0xd8b45a, { p: [0.6, 1.2, -0.2], r: [0.6, 0, 0] });
    return lp.build();
  },
  watchtower(level = 1) {
    const lp = new LP(47);
    const H = 4 + level;
    for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) post(lp, x, z, H, WOOD_D, 0.18);
    lp.add(G.box(2.4, 0.15, 2.4), WOOD_L, { p: [0, H, 0] });
    for (const [x, z, w, d] of [[0, -1.15, 2.4, 0.1], [0, 1.15, 2.4, 0.1], [-1.15, 0, 0.1, 2.4], [1.15, 0, 0.1, 2.4]]) lp.add(G.box(w, 0.6, d), WOOD, { p: [x, H + 0.35, z] });
    lp.add(G.cone(1.8, 1.2, 4), 0xb5543a, { p: [0, H + 2.0, 0], r: [0, Math.PI / 4, 0] });
    for (let k = 0; k < 6; k++) lp.add(G.box(0.7, 0.06, 0.1), WOOD_L, { p: [0, 0.6 + k * (H / 6.5), 1.0] });
    return lp.build();
  },
  headquarters(level = 1, done = null) {
    const lp = new LP(48);
    const W = 7, D = 6, H = 3 + level * 0.6;
    lp.add(G.box(W + 0.6, 0.4, D + 0.6), STONE_D, { p: [0, 0.2, 0] });
    lp.add(G.box(W, H, D), level >= 2 ? 0xe8dcc0 : WOOD_L, { p: [0, 0.4 + H / 2, 0] });
    lp.add(G.taper(W + 0.8, D + 0.8, 0.3, D + 0.8, 2), 0x3a6a8a, { p: [0, H + 0.4, 0] });
    lp.add(G.box(1.4, 2.0, 0.1), WOOD_D, { p: [0, 1.4, D / 2 + 0.03] });
    for (const x of [-2.4, 2.4]) lp.add(G.box(1.0, 0.9, 0.06), 0x9fd8ff, { p: [x, 2.0, D / 2 + 0.03] });
    // flag
    post(lp, W / 2 - 0.4, D / 2 - 0.4, H + 3.5, WOOD_D, 0.1);
    lp.add(G.box(1.2, 0.7, 0.04), 0xe8402a, { p: [W / 2 + 0.25, H + 3.1, D / 2 - 0.4] });
    if (level >= 3) { lp.add(G.cyl(0.9, 1.1, 2.0, 8), STONE, { p: [-W / 2, H + 1.0, -D / 2] }); lp.add(G.cone(1.2, 1.2, 8), 0x3a6a8a, { p: [-W / 2, H + 2.6, -D / 2] }); }
    // finished grand projects show around the building
    const P = done || {};
    if (P.market) { // striped market stall, front left
      const x = -W / 2 - 0.2, z = D / 2 + 0.9;
      for (const dx of [-0.7, 0.7]) for (const dz of [-0.45, 0.45]) post(lp, x + dx, z + dz, 1.9, WOOD_D, 0.08);
      lp.add(G.box(1.5, 0.6, 0.9), WOOD, { p: [x, 0.3, z] });
      for (let i = 0; i < 4; i++) lp.add(G.box(0.4, 0.08, 1.2), i % 2 ? 0xf4ecd8 : 0xd8402a, { p: [x - 0.6 + i * 0.4, 2.0, z], r: [0.25, 0, 0] });
      for (const [dx, c] of [[-0.45, 0xff8a1c], [0, 0x6ab04a], [0.45, 0xe8c050]]) lp.add(G.ico(0.15, 0), c, { p: [x + dx, 0.72, z] });
    }
    if (P.garden) { // glass greenhouse on the right
      const x = W / 2 + 0.95, z = 0.3;
      lp.add(G.box(1.5, 0.25, 3.0), STONE_D, { p: [x, 0.12, z] });
      lp.add(G.box(1.4, 1.3, 2.9), 0xbfe6f0, { p: [x, 0.9, z] });
      lp.add(G.taper(1.4, 2.9, 0.1, 2.9, 0.6), 0xd8f2f8, { p: [x, 1.55, z] });
      for (const dz of [-0.9, 0, 0.9]) lp.add(G.ico(0.3, 0), 0x3f9a3a, { p: [x, 0.75, z + dz] });
    }
    if (P.lighthouse) { // a striped lighthouse at the back right, seen from the sea
      const x = W / 2 - 0.3, z = -D / 2 - 0.6, h = 1.4;
      for (let i = 0; i < 5; i++) lp.add(G.cyl(0.62 - i * 0.05, 0.68 - i * 0.05, h, 8), i % 2 ? 0xd8402a : 0xf4f0e8, { p: [x, 0.7 + i * h, z] });
      lp.add(G.cyl(0.55, 0.55, 0.9, 8), 0xffe680, { p: [x, 5 * h + 0.45, z] });
      lp.add(G.cone(0.7, 0.8, 8), 0x2a3a4a, { p: [x, 5 * h + 1.3, z] });
    }
    if (P.academy) { // a domed hall on the left side
      const x = -W / 2 - 0.95, z = -0.6;
      lp.add(G.box(1.5, 2.2, 2.4), 0xe8dcc0, { p: [x, 1.1, z] });
      for (const dz of [-0.8, 0, 0.8]) lp.add(G.cyl(0.1, 0.1, 2.0, 6), 0xf4ecd8, { p: [x + 0.8, 1.0, z + dz] });
      lp.add(G.ico(0.95, 1), 0x6a9ac0, { p: [x, 2.25, z], s: [0.8, 0.7, 1] });
    }
    if (P.monument) { // a golden castaway on a pedestal, front right
      const x = W / 2 + 0.3, z = D / 2 + 1.0, gold = 0xe8c050;
      lp.add(G.box(1.1, 0.9, 1.1), STONE, { p: [x, 0.45, z] });
      lp.add(G.box(0.8, 0.12, 0.8), STONE_D, { p: [x, 0.96, z] });
      lp.add(G.box(0.36, 0.7, 0.22), gold, { p: [x, 1.55, z] });
      for (const dx of [-0.1, 0.1]) lp.add(G.box(0.13, 0.55, 0.15), gold, { p: [x + dx, 0.95 + 0.3, z] });
      lp.add(G.ico(0.17, 1), gold, { p: [x, 2.05, z] });
      lp.add(G.box(0.1, 0.6, 0.1), gold, { p: [x + 0.25, 2.1, z], r: [0, 0, -0.3] });
      lp.add(G.cyl(0.28, 0.28, 0.06, 8), gold, { p: [x, 2.2, z] }); // hat brim
    }
    return lp.build();
  },
  outpost(level = 1) {
    const lp = new LP(49);
    lp.add(G.box(2.8, 0.2, 2.4), STONE, { p: [0, 0.1, 0] });
    lp.add(G.taper(3.2, 2.6, 0.2, 2.6, 2.2), level >= 3 ? 0xe0cfa8 : 0xc8b088, { p: [0, 0.2, 0] });
    post(lp, 1.4, 1.2, 3.4, WOOD_D, 0.08);
    lp.add(G.box(0.9, 0.5, 0.04), 0x3a8a5a, { p: [1.85, 3.1, 1.2] });
    lp.add(G.box(0.8, 0.5, 0.6), WOOD, { p: [-0.6, 0.45, 0.6] });
    if (level >= 2) { // a store shed and stacked crates
      lp.add(G.box(1.0, 1.0, 1.2), WOOD_L, { p: [-1.9, 0.5, -0.4] });
      lp.add(G.taper(1.2, 1.4, 0.1, 1.4, 0.5), 0x7a5232, { p: [-1.9, 1.0, -0.4] });
      lp.add(G.box(0.5, 0.5, 0.5), WOOD, { p: [1.5, 0.25, -0.7] });
    }
    if (level >= 3) { // a lookout post with a lamp
      post(lp, -1.4, -1.2, 3.0, WOOD_D, 0.1);
      lp.add(G.box(0.7, 0.08, 0.7), WOOD_L, { p: [-1.4, 3.0, -1.2] });
      lp.add(G.box(0.22, 0.3, 0.22), 0xffe680, { p: [-1.4, 3.2, -1.2] });
    }
    return lp.build();
  },
};

// crops drawn on top of a plot, by growth stage (0..3) and colour
export function cropGeometry(color, stage, kind = 'leafy') {
  const lp = new LP(50 + stage);
  const pts = [[-0.6, -0.6], [0, -0.6], [0.6, -0.6], [-0.6, 0], [0, 0], [0.6, 0], [-0.6, 0.6], [0, 0.6], [0.6, 0.6]];
  for (const [x, z] of pts) {
    if (stage === 0) { lp.add(G.cone(0.05, 0.12, 4), 0x6ab04a, { p: [x, 0.25, z] }); continue; }
    const h = 0.2 + stage * 0.18;
    if (kind === 'tall') {
      lp.add(G.cyl(0.03, 0.04, h * 1.8, 4), 0x6ab04a, { p: [x, 0.2 + h * 0.9, z] });
      if (stage >= 3) lp.add(G.box(0.1, 0.28, 0.1), color, { p: [x + 0.05, 0.2 + h * 1.3, z] });
    } else if (kind === 'vine') {
      lp.add(G.ico(0.12 + stage * 0.05, 0), 0x5aa83a, { p: [x, 0.25 + stage * 0.04, z], s: [1.4, 0.6, 1.4] });
      if (stage >= 3) lp.add(G.ico(0.18, 0), color, { p: [x + 0.1, 0.32, z + 0.1] });
    } else {
      lp.add(G.cone(0.14 + stage * 0.03, h, 5), 0x6ab04a, { p: [x, 0.2 + h / 2, z] });
      if (stage >= 3) lp.add(G.ico(0.09, 0), color, { p: [x, 0.25 + h * 0.6, z + 0.1] });
    }
  }
  return lp.build();
}

// a fruit tree for orchards: stage 0..3, fruit when ripe
export function fruitTreeGeometry(color, stage, ripe) {
  const lp = new LP(60 + stage);
  const h = 0.6 + stage * 0.6;
  lp.add(G.cyl(0.06 + stage * 0.04, 0.09 + stage * 0.05, h, 6), WOOD_D, { p: [0, 0.2 + h / 2, 0] });
  if (stage >= 1) lp.add(G.ico(0.35 + stage * 0.3, 1), 0x4f9a3a, { p: [0, 0.2 + h + stage * 0.15, 0], jitter: 0.1 });
  if (ripe && stage >= 1) {
    // fruit hangs on the outside of the crown
    const R = 0.35 + stage * 0.3, cy = 0.2 + h + stage * 0.15;
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, el = -0.45 + (i % 3) * 0.35;
      lp.add(G.ico(0.13 + stage * 0.015, 0), color, { p: [Math.cos(a) * Math.cos(el) * R * 1.02, cy + Math.sin(el) * R * 1.02, Math.sin(a) * Math.cos(el) * R * 1.02] });
    }
  }
  return lp.build();
}
