// Low-poly item models: used for ground drops, held tools and UI icons.
// Convention: tools have their grip at the origin and extend along +Y.
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';

const cache = {};

const builders = {
  wood() {
    const lp = new LP(31);
    lp.add(G.cyl(0.11, 0.12, 0.62, 6), 0x8b5e34, { r: [0, 0, Math.PI / 2], p: [0, 0.12, 0], shade: 0.1 });
    lp.add(G.cyl(0.095, 0.095, 0.01, 6), 0xe0bd85, { r: [0, 0, Math.PI / 2], p: [0.315, 0.12, 0] });
    lp.add(G.cyl(0.105, 0.105, 0.01, 6), 0xe0bd85, { r: [0, 0, Math.PI / 2], p: [-0.315, 0.12, 0] });
    lp.add(G.cyl(0.03, 0.04, 0.16, 4), 0x7a5230, { p: [0.08, 0.24, 0.02], r: [0.4, 0, -0.5] });
    return lp.build();
  },
  stone() {
    const lp = new LP(32);
    lp.add(G.dode(0.16, 0), 0x9d988f, { p: [0, 0.12, 0], s: [1.2, 0.8, 1], jitter: 0.06, shade: 0.12 });
    return lp.build();
  },
  iron() {
    const lp = new LP(33);
    lp.add(G.dode(0.15, 0), (c, n, i) => (i % 3 === 0 ? 0xc0652e : 0x5d6068), { p: [0, 0.12, 0], s: [1.1, 0.85, 1], jitter: 0.05, shade: 0.15 });
    lp.add(G.octa(0.07), 0xd8dde4, { p: [0.08, 0.2, 0.05] });
    lp.add(G.octa(0.05), 0xb0582c, { p: [-0.09, 0.17, -0.03] });
    return lp.build();
  },
  coconut() {
    const lp = new LP(34);
    lp.add(G.ico(0.16, 1), 0x7a5228, { p: [0, 0.15, 0], jitter: 0.02, shade: 0.12 });
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2;
      lp.add(G.octa(0.025), 0x3a2410, { p: [Math.cos(a) * 0.045, 0.3, Math.sin(a) * 0.045] });
    }
    return lp.build();
  },
  raw_meat() {
    const lp = new LP(35);
    lp.add(G.ico(0.15, 0), 0xd9534f, { p: [0, 0.13, 0], s: [1.3, 0.8, 1], jitter: 0.03 });
    lp.add(G.ico(0.1, 0), 0xf0a0a0, { p: [0.06, 0.18, 0.04], s: [1, 0.5, 1] });
    lp.add(G.cyl(0.03, 0.03, 0.22, 5), 0xf4ecdc, { p: [0.24, 0.12, 0], r: [0, 0, Math.PI / 2] });
    lp.add(G.ico(0.045, 0), 0xf4ecdc, { p: [0.35, 0.14, 0.02] });
    lp.add(G.ico(0.045, 0), 0xf4ecdc, { p: [0.35, 0.1, -0.03] });
    return lp.build();
  },
  cooked_meat() {
    const lp = new LP(36);
    lp.add(G.ico(0.15, 0), 0x9a5228, { p: [0, 0.13, 0], s: [1.3, 0.8, 1], jitter: 0.03 });
    lp.add(G.ico(0.1, 0), 0xc07a3a, { p: [0.06, 0.18, 0.04], s: [1, 0.5, 1] });
    lp.add(G.cyl(0.03, 0.03, 0.22, 5), 0xf4ecdc, { p: [0.24, 0.12, 0], r: [0, 0, Math.PI / 2] });
    lp.add(G.ico(0.045, 0), 0xf4ecdc, { p: [0.35, 0.14, 0.02] });
    lp.add(G.ico(0.045, 0), 0xf4ecdc, { p: [0.35, 0.1, -0.03] });
    return lp.build();
  },
  carrot() {
    const lp = new LP(37);
    lp.add(G.cone(0.07, 0.36, 6), 0xff8a1c, { p: [0, 0.07, 0], r: [0, 0, Math.PI / 2 + Math.PI], shade: 0.1 });
    for (let i = 0; i < 3; i++) {
      lp.add(G.cone(0.035, 0.22, 3), i % 2 ? 0x4fb03a : 0x63c44a, { p: [0.26, 0.09 + i * 0.02, (i - 1) * 0.04], r: [(i - 1) * 0.4, 0, -Math.PI / 2 + 0.3] });
    }
    return lp.build();
  },
  axe() {
    const lp = new LP(38);
    lp.add(G.cyl(0.028, 0.034, 0.75, 6), 0x9a6b3c, { p: [0, 0.3, 0] });
    lp.add(G.taper(0.06, 0.08, 0.26, 0.03, 0.2), 0x8f8f94, { p: [0.0, 0.52, 0], r: [0, 0, -Math.PI / 2], shade: 0.12 });
    lp.add(G.box(0.06, 0.12, 0.09), 0x7a7a80, { p: [0, 0.58, 0] });
    lp.add(G.cyl(0.04, 0.04, 0.09, 6), 0xc9a46a, { p: [0, 0.48, 0] });
    lp.add(G.cyl(0.036, 0.036, 0.12, 6), 0x5a3a22, { p: [0, -0.02, 0] });
    return lp.build();
  },
  shovel() {
    const lp = new LP(39);
    lp.add(G.cyl(0.026, 0.03, 0.95, 6), 0x9a6b3c, { p: [0, 0.38, 0] });
    lp.add(G.box(0.14, 0.04, 0.04), 0x5a3a22, { p: [0, -0.1, 0] });
    lp.add(G.taper(0.2, 0.03, 0.16, 0.03, 0.26), 0x8f9096, { p: [0, 0.84, 0], shade: 0.1 });
    lp.add(G.cone(0.1, 0.1, 4), 0x8f9096, { p: [0, 1.15, 0], r: [0, Math.PI / 4, 0], s: [1, 1, 0.3] });
    lp.add(G.cyl(0.04, 0.04, 0.07, 6), 0xc9a46a, { p: [0, 0.82, 0] });
    return lp.build();
  },
  sword() {
    const lp = new LP(40);
    lp.add(G.cyl(0.026, 0.028, 0.2, 6), 0x6a4426, { p: [0, 0.0, 0] });
    lp.add(G.ico(0.04, 0), 0xd8b25a, { p: [0, -0.12, 0] });
    lp.add(G.box(0.26, 0.04, 0.06), 0xd8b25a, { p: [0, 0.12, 0] });
    lp.add(G.taper(0.075, 0.018, 0.06, 0.012, 0.7), 0xdfe5ec, { p: [0, 0.14, 0], shade: 0.18 });
    lp.add(G.cone(0.03, 0.12, 4), 0xdfe5ec, { p: [0, 0.9, 0], r: [0, Math.PI / 4, 0], s: [1, 1, 0.3] });
    return lp.build();
  },
};

export function itemGeometry(id) {
  if (!cache[id]) cache[id] = builders[id] ? builders[id]() : builders.stone();
  return cache[id];
}
export const ITEM_MODEL_IDS = Object.keys(builders);
