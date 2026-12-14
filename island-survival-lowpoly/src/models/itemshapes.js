// Generic low-poly item models built from a small "icon recipe":
// ['ore', rockColor, oreColor], ['ingot', color], ['tool', 'axe', headColor] …
// Used for every expansion item (ground drops, held tools and UI icons).
import { LP, G } from '../core/lowpoly.js';

const WOODC = 0x8b5e34, DARK = 0x3a2a1c, METAL = 0xc9ced6;

const shapes = {
  ore(lp, [rock, ore]) {
    lp.add(G.dode(0.15, 0), rock, { p: [0, 0.12, 0], s: [1.1, 0.85, 1], jitter: 0.05, shade: 0.15 });
    lp.add(G.octa(0.07), ore, { p: [0.08, 0.2, 0.05] });
    lp.add(G.octa(0.055), ore, { p: [-0.09, 0.17, -0.03] });
    lp.add(G.octa(0.045), ore, { p: [0.02, 0.1, 0.13] });
  },
  ingot(lp, [c]) {
    lp.add(G.taper(0.34, 0.14, 0.26, 0.1, 0.12), c, { p: [0, 0.06, 0], shade: 0.12 });
    lp.add(G.taper(0.26, 0.1, 0.18, 0.06, 0.12), c, { p: [0.02, 0.17, 0.12], r: [0, 0.3, 0] });
  },
  gem(lp, [c]) {
    lp.add(G.octa(0.13), c, { p: [0, 0.15, 0], s: [1, 1.5, 1] });
    lp.add(G.octa(0.08), c, { p: [0.12, 0.09, 0.04], s: [1, 1.4, 1] });
    lp.add(G.octa(0.06), c, { p: [-0.1, 0.07, -0.05], s: [1, 1.3, 1] });
  },
  lump(lp, [c, s = 1]) {
    lp.add(G.ico(0.15 * s, 0), c, { p: [0, 0.12 * s, 0], s: [1.2, 0.75, 1], jitter: 0.05, shade: 0.1 });
    lp.add(G.ico(0.09 * s, 0), c, { p: [0.12 * s, 0.07, 0.06], jitter: 0.03 });
  },
  bundle(lp, [c]) {
    for (let i = 0; i < 7; i++) lp.add(G.cyl(0.018, 0.012, 0.5, 3), c, { p: [Math.cos(i * 2.4) * 0.05, 0.1, Math.sin(i * 2.4) * 0.05], r: [0, 0, Math.PI / 2 + (i - 3) * 0.06] });
    lp.add(G.cyl(0.07, 0.07, 0.05, 6), 0x8a6a3a, { p: [0, 0.1, 0], r: [0, 0, Math.PI / 2] });
  },
  coil(lp, [c]) {
    for (let i = 0; i < 3; i++) lp.add(G.cyl(0.17 - i * 0.03, 0.17 - i * 0.03, 0.05, 10, 1, true), c, { p: [0, 0.03 + i * 0.05, 0] });
    lp.add(G.cyl(0.04, 0.04, 0.16, 6), c, { p: [0.12, 0.08, 0.1], r: [0.5, 0, 0.3] });
  },
  cloth(lp, [c]) {
    lp.add(G.box(0.4, 0.06, 0.3), c, { p: [0, 0.03, 0] });
    lp.add(G.box(0.38, 0.06, 0.28), c, { p: [0.01, 0.09, 0.01], r: [0, 0.08, 0], shade: 0.08 });
    lp.add(G.box(0.36, 0.06, 0.26), c, { p: [-0.01, 0.15, 0], r: [0, -0.06, 0] });
  },
  plank(lp, [c]) {
    lp.add(G.box(0.62, 0.06, 0.16), c, { p: [0, 0.03, -0.05] });
    lp.add(G.box(0.62, 0.06, 0.16), c, { p: [0.03, 0.09, 0.07], r: [0, 0.15, 0], shade: 0.1 });
  },
  brick(lp, [c]) {
    lp.add(G.box(0.3, 0.12, 0.16), c, { p: [0, 0.06, 0], jitter: 0.01 });
    lp.add(G.box(0.3, 0.12, 0.16), c, { p: [0.04, 0.18, 0.02], r: [0, 0.4, 0], jitter: 0.01 });
  },
  pane(lp, [c]) {
    lp.add(G.box(0.36, 0.36, 0.03), c, { p: [0, 0.2, 0], r: [-0.25, 0, 0] });
    lp.add(G.box(0.38, 0.04, 0.05), 0xe8f6ff, { p: [0, 0.03, 0.05] });
  },
  pearl(lp, [c]) {
    lp.add(G.cyl(0.2, 0.2, 0.04, 9), 0x8a8478, { p: [0, 0.02, 0], s: [1, 1, 0.8] });
    lp.add(G.sphere(0.09, 8, 6), c, { p: [0, 0.1, 0] });
  },
  coral(lp, [c]) {
    lp.add(G.cyl(0.04, 0.05, 0.3, 5), c, { p: [0, 0.15, 0] });
    lp.add(G.cyl(0.03, 0.04, 0.2, 5), c, { p: [0.07, 0.22, 0], r: [0, 0, -0.7] });
    lp.add(G.cyl(0.03, 0.04, 0.18, 5), c, { p: [-0.07, 0.2, 0.02], r: [0, 0, 0.8] });
    lp.add(G.ico(0.04, 0), 0xffd0d8, { p: [0, 0.31, 0] });
  },
  bone(lp, [c]) {
    lp.add(G.cyl(0.035, 0.035, 0.42, 5), c, { p: [0, 0.06, 0], r: [0, 0, Math.PI / 2] });
    for (const x of [-0.22, 0.22]) for (const z of [-0.04, 0.04]) lp.add(G.ico(0.05, 0), c, { p: [x, 0.06, z] });
  },
  feather(lp, [c]) {
    lp.add(G.cone(0.08, 0.5, 4), c, { p: [0, 0.06, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
    lp.add(G.cyl(0.008, 0.008, 0.55, 3), 0xcfc8b8, { p: [0, 0.06, 0], r: [0, 0, Math.PI / 2] });
  },
  cog(lp, [c]) {
    lp.add(G.cyl(0.15, 0.15, 0.07, 10), c, { p: [0, 0.04, 0] });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lp.add(G.box(0.06, 0.07, 0.06), c, { p: [Math.cos(a) * 0.17, 0.04, Math.sin(a) * 0.17], r: [0, -a, 0] }); }
    lp.add(G.cyl(0.05, 0.05, 0.08, 6), DARK, { p: [0, 0.05, 0] });
    lp.add(G.cyl(0.1, 0.1, 0.06, 8), c, { p: [0.12, 0.12, 0.06], r: [0.6, 0, 0] });
  },
  scrap(lp, [c]) {
    lp.add(G.box(0.28, 0.04, 0.16), c, { p: [0, 0.03, 0], r: [0, 0.3, 0.1] });
    lp.add(G.box(0.08, 0.2, 0.04), 0x7a5a3a, { p: [0.05, 0.1, 0.05], r: [0.4, 0, 0.3] });
    lp.add(G.cyl(0.04, 0.04, 0.2, 6), c, { p: [-0.08, 0.06, 0.05], r: [0, 0, 1.2] });
  },
  coin(lp, [c]) {
    for (let i = 0; i < 3; i++) lp.add(G.cyl(0.11, 0.11, 0.025, 10), c, { p: [i * 0.05 - 0.05, 0.02 + i * 0.03, i * 0.02], r: [0.2 * i, 0, 0.15 * i] });
  },
  flower(lp, [c]) {
    lp.add(G.cyl(0.012, 0.012, 0.32, 3), 0x4a8a3a, { p: [0, 0.16, 0] });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; lp.add(G.ico(0.05, 0), c, { p: [Math.cos(a) * 0.06, 0.32, Math.sin(a) * 0.06], s: [1.3, 0.5, 1] }); }
    lp.add(G.ico(0.035, 0), 0xfff0a0, { p: [0, 0.34, 0] });
  },
  grain(lp, [c]) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, x = Math.cos(a) * 0.04, z = Math.sin(a) * 0.04;
      lp.add(G.cyl(0.008, 0.008, 0.42, 3), 0xb89a50, { p: [x, 0.21, z], r: [z * 2, 0, -x * 2] });
      lp.add(G.ico(0.035, 0), c, { p: [x * 2.4, 0.44, z * 2.4], s: [0.7, 1.6, 0.7] });
    }
  },
  veg(lp, [c, s = 1]) {
    lp.add(G.ico(0.13 * s, 1), c, { p: [0, 0.13 * s, 0], s: [1, 0.9, 1], shade: 0.1 });
    lp.add(G.cyl(0.012, 0.012, 0.06, 3), 0x5a3a1a, { p: [0, 0.26 * s, 0] });
    lp.add(G.cone(0.04, 0.09, 3), 0x5aa83a, { p: [0.04, 0.27 * s, 0], r: [0, 0, -1.1], s: [1, 1, 0.4] });
  },
  long(lp, [c]) {
    lp.add(G.cyl(0.07, 0.05, 0.34, 7), c, { p: [0, 0.08, 0], r: [0, 0, Math.PI / 2], jitter: 0.01 });
    lp.add(G.cone(0.09, 0.3, 4), 0x7ab84a, { p: [0.22, 0.08, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.5] });
  },
  berry(lp, [c]) {
    for (let i = 0; i < 7; i++) lp.add(G.ico(0.055, 0), c, { p: [Math.cos(i * 2.3) * 0.08, 0.06 + (i % 3) * 0.04, Math.sin(i * 2.3) * 0.08] });
  },
  pepper(lp, [c]) {
    lp.add(G.cone(0.06, 0.3, 6), c, { p: [0, 0.07, 0], r: [0, 0, Math.PI / 2 + 0.3] });
    lp.add(G.cyl(0.015, 0.015, 0.06, 3), 0x3a7a2a, { p: [-0.16, 0.11, 0], r: [0, 0, 0.8] });
  },
  pod(lp, [c]) {
    lp.add(G.ico(0.1, 1), c, { p: [0, 0.1, 0], s: [1.8, 0.9, 0.9], shade: 0.15 });
    lp.add(G.cyl(0.015, 0.015, 0.08, 3), 0x5a3a1a, { p: [0.2, 0.12, 0], r: [0, 0, 1.2] });
  },
  mushroom(lp, [c]) {
    for (const [x, z, s] of [[0, 0, 1], [0.1, 0.06, 0.7], [-0.08, 0.07, 0.6]]) {
      lp.add(G.cyl(0.03 * s, 0.035 * s, 0.14 * s, 5), 0xf0e6d0, { p: [x, 0.07 * s, z] });
      lp.add(G.cone(0.11 * s, 0.08 * s, 7), c, { p: [x, 0.16 * s, z] });
    }
  },
  egg(lp, [c]) {
    lp.add(G.sphere(0.09, 8, 6), c, { p: [0, 0.11, 0], s: [1, 1.3, 1] });
    lp.add(G.sphere(0.08, 8, 6), c, { p: [0.14, 0.09, 0.03], s: [1, 1.3, 1] });
  },
  bottle(lp, [c]) {
    lp.add(G.cyl(0.09, 0.1, 0.24, 8), c, { p: [0, 0.12, 0] });
    lp.add(G.cyl(0.04, 0.07, 0.07, 8), c, { p: [0, 0.27, 0] });
    lp.add(G.cyl(0.03, 0.03, 0.06, 6), 0xa87a4a, { p: [0, 0.33, 0] });
  },
  crate(lp, [c]) {
    lp.add(G.box(0.4, 0.3, 0.3), WOODC, { p: [0, 0.15, 0], shade: 0.1 });
    for (const y of [0.06, 0.24]) lp.add(G.box(0.42, 0.05, 0.32), DARK, { p: [0, y, 0] });
    lp.add(G.box(0.14, 0.1, 0.02), c, { p: [0, 0.15, 0.16] });
  },
  jar(lp, [c]) {
    lp.add(G.cyl(0.11, 0.11, 0.2, 8), c, { p: [0, 0.1, 0] });
    lp.add(G.cyl(0.115, 0.115, 0.05, 8), 0xf0e0c0, { p: [0, 0.22, 0] });
  },
  vial(lp, [c]) {
    lp.add(G.sphere(0.1, 8, 6), c, { p: [0, 0.1, 0] });
    lp.add(G.cyl(0.03, 0.03, 0.12, 6), 0xe8f6ff, { p: [0, 0.22, 0] });
    lp.add(G.cyl(0.035, 0.035, 0.04, 6), 0x8a5a2a, { p: [0, 0.29, 0] });
  },
  cup(lp, [c]) {
    lp.add(G.cyl(0.11, 0.09, 0.2, 9), 0xf0ece0, { p: [0, 0.1, 0] });
    lp.add(G.cyl(0.1, 0.1, 0.02, 9), c, { p: [0, 0.19, 0] });
    lp.add(G.cyl(0.05, 0.05, 0.03, 6, 1, true), 0xf0ece0, { p: [0.12, 0.11, 0], r: [Math.PI / 2, 0, 0] });
  },
  bowl(lp, [soup, topping]) {
    lp.add(G.cyl(0.2, 0.12, 0.14, 8), WOODC, { p: [0, 0.07, 0] });
    lp.add(G.cyl(0.18, 0.18, 0.02, 8), soup, { p: [0, 0.135, 0] });
    for (let i = 0; i < 4; i++) { const a = i * 1.7; lp.add(G.ico(0.035, 0), topping, { p: [Math.cos(a) * 0.08, 0.15, Math.sin(a) * 0.08] }); }
  },
  plate(lp, [a, b]) {
    lp.add(G.cyl(0.22, 0.18, 0.03, 10), 0xf4f0ea, { p: [0, 0.015, 0] });
    lp.add(G.ico(0.08, 0), a, { p: [-0.06, 0.07, 0], s: [1.4, 0.6, 1] });
    lp.add(G.ico(0.06, 0), b, { p: [0.08, 0.06, 0.04], s: [1.3, 0.6, 1] });
  },
  pie(lp, [c]) {
    lp.add(G.cyl(0.21, 0.18, 0.08, 10), 0xd8a050, { p: [0, 0.04, 0] });
    lp.add(G.cyl(0.18, 0.18, 0.02, 10), c, { p: [0, 0.085, 0] });
    for (let i = 0; i < 4; i++) lp.add(G.box(0.34, 0.015, 0.025), 0xe8b870, { p: [0, 0.1, -0.1 + i * 0.07] });
  },
  bread(lp, [c]) {
    lp.add(G.ico(0.14, 1), c, { p: [0, 0.1, 0], s: [1.6, 0.8, 1], shade: 0.1 });
    for (let i = 0; i < 3; i++) lp.add(G.box(0.02, 0.02, 0.14), 0xf0d090, { p: [-0.08 + i * 0.08, 0.2, 0] });
  },
  wedge(lp, [c]) {
    lp.add(G.cyl(0.2, 0.2, 0.14, 3), c, { p: [0, 0.07, 0] });
    lp.add(G.ico(0.025, 0), 0xe0b840, { p: [0.04, 0.1, 0.11] });
  },
  strip(lp, [c]) {
    for (let i = 0; i < 3; i++) lp.add(G.box(0.36, 0.03, 0.07), c, { p: [0, 0.02 + i * 0.03, -0.08 + i * 0.08], r: [0, 0.2 * i, 0.05], jitter: 0.02 });
  },
  fish(lp, [c]) {
    lp.add(G.ico(0.13, 0), c, { p: [0, 0.1, 0], s: [1.8, 0.9, 0.55], shade: 0.08 });
    lp.add(G.cone(0.09, 0.14, 3), c, { p: [-0.27, 0.1, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
  },
  bandage(lp, [c]) {
    lp.add(G.cyl(0.1, 0.1, 0.16, 9), c, { p: [0, 0.1, 0], r: [0, 0, Math.PI / 2] });
    lp.add(G.box(0.16, 0.012, 0.1), c, { p: [0.12, 0.012, 0.06] });
    lp.add(G.box(0.03, 0.08, 0.025), 0xe04a4a, { p: [0, 0.2, 0.09] });
    lp.add(G.box(0.08, 0.03, 0.025), 0xe04a4a, { p: [0, 0.2, 0.09] });
  },
  seed(lp, [c]) {
    lp.add(G.ico(0.13, 1), 0xd8c090, { p: [0, 0.12, 0], s: [1, 1.1, 0.8] });
    lp.add(G.cyl(0.05, 0.08, 0.08, 6), 0xc0a070, { p: [0, 0.26, 0] });
    lp.add(G.cyl(0.055, 0.055, 0.02, 6), 0x7a5a3a, { p: [0, 0.23, 0] });
    for (let i = 0; i < 4; i++) lp.add(G.ico(0.03, 0), c, { p: [0.15 + (i % 2) * 0.05, 0.03, -0.05 + i * 0.04] });
    lp.add(G.box(0.1, 0.08, 0.01), c, { p: [0, 0.13, 0.105] });
  },
  sapling(lp, [c]) {
    lp.add(G.cyl(0.11, 0.08, 0.14, 7), 0xb5543a, { p: [0, 0.07, 0] });
    lp.add(G.cyl(0.1, 0.1, 0.02, 7), 0x5a4028, { p: [0, 0.14, 0] });
    lp.add(G.cyl(0.012, 0.018, 0.22, 4), 0x6a4a2a, { p: [0, 0.25, 0] });
    lp.add(G.ico(0.1, 0), 0x5aa83a, { p: [0, 0.38, 0], jitter: 0.03 });
    lp.add(G.ico(0.03, 0), c, { p: [0.06, 0.34, 0.05] });
  },
  key(lp, [c]) {
    lp.add(G.cyl(0.08, 0.08, 0.03, 10, 1, true), c, { p: [-0.14, 0.05, 0], r: [Math.PI / 2, 0, 0] });
    lp.add(G.box(0.3, 0.035, 0.035), c, { p: [0.05, 0.05, 0] });
    lp.add(G.box(0.03, 0.035, 0.08), c, { p: [0.16, 0.05, 0.04] });
    lp.add(G.box(0.03, 0.035, 0.06), c, { p: [0.1, 0.05, 0.03] });
    lp.add(G.octa(0.03), 0xffffff, { p: [-0.14, 0.05, 0] });
  },
  core(lp, [c]) {
    lp.add(G.ico(0.13, 1), c, { p: [0, 0.16, 0] });
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; lp.add(G.octa(0.05), 0xffffff, { p: [Math.cos(a) * 0.15, 0.16, Math.sin(a) * 0.15] }); }
  },
  compass(lp, [c]) {
    lp.add(G.cyl(0.16, 0.16, 0.05, 10), c, { p: [0, 0.025, 0] });
    lp.add(G.cyl(0.13, 0.13, 0.01, 10), 0xf4f0e0, { p: [0, 0.055, 0] });
    lp.add(G.cone(0.025, 0.12, 3), 0xe04a3a, { p: [0, 0.065, -0.05], r: [-Math.PI / 2, 0, 0] });
    lp.add(G.cone(0.025, 0.12, 3), 0x3a4a5a, { p: [0, 0.065, 0.05], r: [Math.PI / 2, 0, 0] });
  },
  vest(lp, [c]) {
    lp.add(G.taper(0.34, 0.34, 0.3, 0.2, 0.36), c, { p: [0, 0.2, 0], shade: 0.1 });
    lp.add(G.box(0.36, 0.05, 0.22), 0x5a3a1a, { p: [0, 0.08, 0] });
    lp.add(G.box(0.08, 0.06, 0.2), c, { p: [-0.15, 0.4, 0] });
    lp.add(G.box(0.08, 0.06, 0.2), c, { p: [0.15, 0.4, 0] });
  },
  coat(lp, [c]) {
    lp.add(G.taper(0.36, 0.3, 0.32, 0.22, 0.44), c, { p: [0, 0.24, 0], shade: 0.1 });
    lp.add(G.box(0.12, 0.34, 0.12), c, { p: [-0.23, 0.26, 0], r: [0, 0, 0.25] });
    lp.add(G.box(0.12, 0.34, 0.12), c, { p: [0.23, 0.26, 0], r: [0, 0, -0.25] });
    lp.add(G.box(0.03, 0.4, 0.02), 0xf0e0c0, { p: [0, 0.24, 0.13] });
  },
  hat(lp, [c]) {
    lp.add(G.cyl(0.26, 0.26, 0.03, 12), c, { p: [0, 0.02, 0] });
    lp.add(G.cyl(0.13, 0.15, 0.14, 10), c, { p: [0, 0.1, 0] });
    lp.add(G.cyl(0.152, 0.152, 0.04, 10), 0x8a4a2a, { p: [0, 0.06, 0] });
  },
  mask(lp, [c]) {
    lp.add(G.box(0.32, 0.16, 0.1), c, { p: [0, 0.12, 0] });
    lp.add(G.box(0.26, 0.11, 0.04), 0xbfe8ff, { p: [0, 0.12, 0.06] });
    lp.add(G.cyl(0.02, 0.02, 0.3, 4), 0x2a2a2a, { p: [0.18, 0.25, -0.03] });
  },
  tank(lp, [c]) {
    lp.add(G.cyl(0.09, 0.09, 0.42, 8), c, { p: [0, 0.21, 0] });
    lp.add(G.sphere(0.09, 8, 4), c, { p: [0, 0.42, 0] });
    lp.add(G.cyl(0.03, 0.03, 0.08, 6), 0x3a3a3a, { p: [0, 0.52, 0] });
  },
  fins(lp, [c]) {
    for (const x of [-0.09, 0.09]) lp.add(G.taper(0.12, 0.04, 0.16, 0.03, 0.42), c, { p: [x, 0.03, 0], r: [Math.PI / 2, 0, 0] });
  },
  tool(lp, [kind, head]) {
    // grip at the origin, along +Y (same convention as the original tools)
    const handle = kind === 'spyglass' || kind === 'lantern' || kind === 'can' ? null : (kind === 'rod' ? 1.2 : kind === 'sword' ? 0.24 : 0.78);
    if (handle) lp.add(G.cyl(0.03, 0.035, handle, 5), kind === 'sword' ? 0x5a3a1a : WOODC, { p: [0, handle / 2 - 0.06, 0] });
    if (kind === 'axe') {
      lp.add(G.box(0.22, 0.16, 0.05), head, { p: [0.1, 0.62, 0], shade: 0.15 });
      lp.add(G.box(0.05, 0.2, 0.052), head, { p: [0.22, 0.62, 0] });
    } else if (kind === 'pick') {
      lp.add(G.cone(0.04, 0.28, 4), head, { p: [0.15, 0.66, 0], r: [0, 0, -Math.PI / 2 - 0.25] });
      lp.add(G.cone(0.04, 0.28, 4), head, { p: [-0.15, 0.66, 0], r: [0, 0, Math.PI / 2 + 0.25] });
      lp.add(G.box(0.09, 0.09, 0.09), DARK, { p: [0, 0.68, 0] });
    } else if (kind === 'sword') {
      lp.add(G.box(0.22, 0.04, 0.06), 0xc9a24a, { p: [0, 0.2, 0] });
      lp.add(G.taper(0.07, 0.025, 0.02, 0.01, 0.72), head, { p: [0, 0.58, 0], shade: 0.1 });
    } else if (kind === 'can') {
      lp.add(G.cyl(0.11, 0.12, 0.22, 8), head, { p: [0, 0.11, 0] });
      lp.add(G.cyl(0.02, 0.03, 0.26, 5), head, { p: [0.15, 0.18, 0], r: [0, 0, -0.9] });
      lp.add(G.cyl(0.08, 0.08, 0.02, 6, 1, true), head, { p: [-0.02, 0.3, 0], r: [Math.PI / 2, 0, 0] });
    } else if (kind === 'rod') {
      lp.add(G.cyl(0.012, 0.012, 0.5, 4), 0xd8c090, { p: [0, 1.35, 0] });
      lp.add(G.cyl(0.05, 0.05, 0.05, 8), 0x3a3a3a, { p: [0.04, 0.18, 0], r: [0, 0, Math.PI / 2] });
    } else if (kind === 'lantern') {
      lp.add(G.box(0.16, 0.2, 0.16), head, { p: [0, 0.18, 0] });
      lp.add(G.box(0.12, 0.16, 0.17), 0xfff0b0, { p: [0, 0.18, 0] });
      lp.add(G.cone(0.12, 0.08, 4), DARK, { p: [0, 0.32, 0], r: [0, Math.PI / 4, 0] });
      lp.add(G.cyl(0.01, 0.01, 0.12, 3), DARK, { p: [0, 0.4, 0] });
    } else if (kind === 'spyglass') {
      lp.add(G.cyl(0.05, 0.05, 0.3, 8), head, { p: [0, 0.15, 0] });
      lp.add(G.cyl(0.04, 0.04, 0.24, 8), 0x5a3a1a, { p: [0, 0.4, 0] });
      lp.add(G.cyl(0.03, 0.03, 0.14, 8), head, { p: [0, 0.58, 0] });
    }
    void METAL;
  },
};

export function shapeGeometry(ic) {
  const lp = new LP(91);
  const [kind, ...args] = ic;
  (shapes[kind] || shapes.lump)(lp, args);
  return lp.build();
}
export const SHAPE_KINDS = Object.keys(shapes);
