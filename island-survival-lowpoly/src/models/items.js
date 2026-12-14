// Low-poly item models: used for ground drops, held tools and UI icons.
// Convention: tools have their grip at the origin and extend along +Y.
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';
import { NEW_ITEMS } from '../data/items.js';
import { shapeGeometry } from './itemshapes.js';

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
  iron_axe() {
    const lp = new LP(41);
    lp.add(G.cyl(0.03, 0.036, 0.8, 6), 0x7a4f2c, { p: [0, 0.32, 0] });
    for (let i = 0; i < 3; i++) lp.add(G.cyl(0.04, 0.04, 0.035, 6), 0x3a2618, { p: [0, 0.05 + i * 0.07, 0] });
    lp.add(G.taper(0.07, 0.09, 0.34, 0.035, 0.24), 0xc9d1da, { p: [0.0, 0.56, 0], r: [0, 0, -Math.PI / 2], shade: 0.14 });
    lp.add(G.box(0.015, 0.24, 0.1), 0xf2f6fa, { p: [0.33, 0.56, 0], shade: 0.05 });
    lp.add(G.box(0.08, 0.14, 0.1), 0x8d96a0, { p: [0, 0.62, 0] });
    lp.add(G.cone(0.045, 0.12, 4), 0x8d96a0, { p: [-0.1, 0.62, 0], r: [0, 0, Math.PI / 2] });
    return lp.build();
  },
  pickaxe() {
    const lp = new LP(42);
    lp.add(G.cyl(0.028, 0.034, 0.82, 6), 0x9a6b3c, { p: [0, 0.33, 0] });
    lp.add(G.cyl(0.036, 0.036, 0.12, 6), 0x5a3a22, { p: [0, -0.02, 0] });
    lp.add(G.box(0.08, 0.1, 0.08), 0x7a7a80, { p: [0, 0.74, 0] });
    lp.add(G.cone(0.05, 0.36, 4), 0x9a9aa2, { p: [0.21, 0.71, 0], r: [0, 0, -Math.PI / 2 - 0.25], shade: 0.12 });
    lp.add(G.cone(0.05, 0.36, 4), 0x9a9aa2, { p: [-0.21, 0.71, 0], r: [0, 0, Math.PI / 2 + 0.25], shade: 0.12 });
    lp.add(G.cyl(0.04, 0.04, 0.06, 6), 0xc9a46a, { p: [0, 0.66, 0] });
    return lp.build();
  },
  spear() {
    const lp = new LP(43);
    lp.add(G.cyl(0.024, 0.03, 1.5, 6), 0xa47548, { p: [0, 0.45, 0] });
    lp.add(G.cyl(0.033, 0.033, 0.1, 6), 0xd8c08a, { p: [0, 1.17, 0] });
    lp.add(G.octa(0.09), 0x8d8a84, { p: [0, 1.32, 0], s: [0.7, 2.0, 0.35], shade: 0.15 });
    lp.add(G.cone(0.03, 0.1, 3), 0xe0574a, { p: [0.04, 1.12, 0], r: [0, 0, -0.6] });
    lp.add(G.cone(0.03, 0.1, 3), 0xffd04a, { p: [-0.04, 1.12, 0], r: [0, 0, 0.6] });
    return lp.build();
  },
  torch() {
    const lp = new LP(44);
    lp.add(G.cyl(0.03, 0.026, 0.55, 6), 0x8b5e34, { p: [0, 0.2, 0] });
    lp.add(G.cyl(0.06, 0.045, 0.16, 6), 0x6b4a2a, { p: [0, 0.5, 0], jitter: 0.01 });
    lp.add(G.cyl(0.062, 0.062, 0.03, 6), 0xd9b45a, { p: [0, 0.46, 0] });
    lp.add(G.ico(0.055, 0), 0x2a1d14, { p: [0, 0.6, 0] });
    return lp.build();
  },
  armor() {
    const lp = new LP(45);
    lp.add(G.taper(0.42, 0.24, 0.5, 0.26, 0.42), 0x9a6a3e, { p: [0, 0.02, 0] });
    lp.add(G.box(0.36, 0.06, 0.28), 0x6e4626, { p: [0, 0.22, 0] });
    lp.add(G.ico(0.11, 0), 0xb0844e, { p: [0.25, 0.42, 0], s: [1.1, 0.6, 1] });
    lp.add(G.ico(0.11, 0), 0xb0844e, { p: [-0.25, 0.42, 0], s: [1.1, 0.6, 1] });
    for (let i = 0; i < 3; i++) lp.add(G.box(0.05, 0.03, 0.02), 0xd9b45a, { p: [0, 0.1 + i * 0.1, 0.135] });
    return lp.build();
  },
  hide() {
    const lp = new LP(46);
    lp.add(G.box(0.44, 0.04, 0.32), 0xb07a48, { p: [0, 0.06, 0], jitter: 0.06, shade: 0.12 });
    lp.add(G.cyl(0.07, 0.07, 0.36, 6), 0x9a6638, { p: [0, 0.12, -0.12], r: [0, 0, Math.PI / 2] });
    lp.add(G.box(0.05, 0.02, 0.3), 0xd8b080, { p: [0.08, 0.09, 0.02] });
    return lp.build();
  },
  herb() {
    const lp = new LP(47);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      lp.add(G.cone(0.05, 0.28, 3), i % 2 ? 0x3fae6a : 0x59c27a, { p: [Math.cos(a) * 0.05, 0.14, Math.sin(a) * 0.05], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] });
    }
    lp.add(G.octa(0.04), 0xc7a4ff, { p: [0, 0.3, 0] });
    lp.add(G.cyl(0.03, 0.03, 0.06, 5), 0x7a5a3a, { p: [0, 0.02, 0] });
    return lp.build();
  },
  banana() {
    const lp = new LP(48);
    for (let i = 0; i < 3; i++) {
      lp.add(G.cyl(0.045, 0.03, 0.34, 6), 0xffd84a, { p: [(i - 1) * 0.07, 0.12, 0], r: [0, 0, 0.9 - i * 0.12], shade: 0.08 });
      lp.add(G.cone(0.03, 0.05, 5), 0x5a4a20, { p: [(i - 1) * 0.07 + 0.15, 0.22, 0], r: [0, 0, -0.7] });
    }
    lp.add(G.cyl(0.02, 0.02, 0.08, 5), 0x6a8a3a, { p: [-0.12, 0.05, 0], r: [0, 0, 1.2] });
    return lp.build();
  },
  berries() {
    const lp = new LP(49);
    const cols = [0xd8264a, 0xb81f3e, 0xe8455e];
    const pts = [[0, 0.07, 0], [0.07, 0.06, 0.03], [-0.06, 0.06, 0.04], [0.02, 0.06, -0.07], [0.0, 0.14, 0.01], [-0.05, 0.12, -0.03], [0.06, 0.12, -0.02]];
    pts.forEach((p, i) => lp.add(G.ico(0.05, 0), cols[i % 3], { p }));
    lp.add(G.cone(0.06, 0.08, 3), 0x4e9a3a, { p: [0.0, 0.2, 0], s: [1, 0.4, 1] });
    return lp.build();
  },
  raw_fish() { return fishGeo(0x7fb6d6, 0xc9e6f2, 0x5a8fb0); },
  cooked_fish() { return fishGeo(0xc98a4a, 0xe6b880, 0x9a6232); },
  stew() { return bowlGeo(0xa8582c, 0xff8a3d); },
  fish_stew() { return bowlGeo(0xd9b072, 0xffe2a0); },
  salve() {
    const lp = new LP(52);
    lp.add(G.cyl(0.12, 0.13, 0.12, 8), 0x8fc9b0, { p: [0, 0.07, 0] });
    lp.add(G.cyl(0.13, 0.13, 0.04, 8), 0xe8e0c8, { p: [0, 0.15, 0] });
    lp.add(G.cone(0.04, 0.12, 3), 0x3fae6a, { p: [0.04, 0.22, 0], r: [0, 0, -0.4] });
    lp.add(G.cone(0.04, 0.12, 3), 0x59c27a, { p: [-0.04, 0.22, 0.02], r: [0, 0, 0.4] });
    return lp.build();
  },
};

function fishGeo(body, belly, fin) {
  const lp = new LP(50);
  lp.add(G.ico(0.13, 0), body, { p: [0, 0.1, 0], s: [1.8, 0.9, 0.55], shade: 0.08 });
  lp.add(G.ico(0.09, 0), belly, { p: [0.02, 0.07, 0], s: [1.8, 0.6, 0.5] });
  lp.add(G.cone(0.09, 0.14, 3), fin, { p: [-0.27, 0.1, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
  lp.add(G.cone(0.05, 0.1, 3), fin, { p: [0, 0.2, 0], s: [1.4, 1, 0.3] });
  lp.add(G.box(0.025, 0.025, 0.02), 0x111111, { p: [0.18, 0.13, 0.06] });
  lp.add(G.box(0.025, 0.025, 0.02), 0x111111, { p: [0.18, 0.13, -0.06] });
  return lp.build();
}
function bowlGeo(soup, topping) {
  const lp = new LP(51);
  lp.add(G.cyl(0.2, 0.12, 0.14, 8), 0x8b5e34, { p: [0, 0.07, 0] });
  lp.add(G.cyl(0.18, 0.18, 0.02, 8), soup, { p: [0, 0.135, 0] });
  for (let i = 0; i < 4; i++) { const a = i * 1.7; lp.add(G.ico(0.035, 0), topping, { p: [Math.cos(a) * 0.08, 0.15, Math.sin(a) * 0.08] }); }
  lp.add(G.cyl(0.015, 0.015, 0.3, 4), 0xd9b98a, { p: [0.08, 0.2, 0], r: [0, 0, -0.5] });
  return lp.build();
}

export function itemGeometry(id) {
  if (!cache[id]) cache[id] = builders[id] ? builders[id]() : NEW_ITEMS[id] && NEW_ITEMS[id].ic ? shapeGeometry(NEW_ITEMS[id].ic) : builders.stone();
  return cache[id];
}
export const ITEM_MODEL_IDS = Object.keys(builders);
