// The explorer: a rigged low-poly character built from flat-shaded parts.
// Faces +Z. Joints are Groups so animation is plain rotations (robust, no
// skinning, nothing to fail to load).
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { itemGeometry } from './items.js';

const C = {
  skin: 0xe8b07e, skinD: 0xd49a68, hair: 0x4a2f1b, hat: 0xcfae72, hatBand: 0x6b4423,
  shirt: 0x3a8fc0, shirtD: 0x2f7aa6, vest: 0xc9a66b, vestD: 0xb08f55, pants: 0x6e5a3c, pantsD: 0x5e4b31,
  boot: 0x5a3a22, bootSole: 0x3a2616, scarf: 0xd94a3a, belt: 0x4a2f1b, buckle: 0xe0c060,
  pack: 0x8a5a2b, packD: 0x6f4520, roll: 0x5f8f3a, eye: 0x1d1a18, white: 0xffffff,
};

function part(build) {
  const lp = new LP(77);
  build(lp);
  const m = new THREE.Mesh(lp.build(), flatMaterial());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildCharacter() {
  const root = new THREE.Group();
  root.name = 'explorer';
  const J = {};
  const joint = (name, parent, x, y, z) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    J[name] = g;
    return g;
  };

  const hips = joint('hips', root, 0, 0.92, 0);
  hips.add(part(lp => {
    lp.add(G.taper(0.3, 0.2, 0.33, 0.22, 0.2), C.pants, { p: [0, -0.12, 0] });
    lp.add(G.cyl(0.175, 0.175, 0.06, 8), C.belt, { p: [0, 0.07, 0], s: [1, 1, 0.68] });
    lp.add(G.box(0.07, 0.05, 0.02), C.buckle, { p: [0, 0.07, 0.12] });
    // cargo pockets
    lp.add(G.box(0.05, 0.1, 0.12), C.pantsD, { p: [0.17, -0.07, 0] });
    lp.add(G.box(0.05, 0.1, 0.12), C.pantsD, { p: [-0.17, -0.07, 0] });
  }));

  const spine = joint('spine', hips, 0, 0.08, 0);
  spine.add(part(lp => {
    lp.add(G.taper(0.31, 0.2, 0.42, 0.25, 0.42), C.shirt, { p: [0, 0, 0] });
    // vest panels
    lp.add(G.taper(0.12, 0.03, 0.14, 0.03, 0.36), C.vest, { p: [0.1, 0.02, 0.11] });
    lp.add(G.taper(0.12, 0.03, 0.14, 0.03, 0.36), C.vest, { p: [-0.1, 0.02, 0.11] });
    lp.add(G.box(0.06, 0.05, 0.02), C.vestD, { p: [0.11, 0.18, 0.13] });
    lp.add(G.box(0.06, 0.05, 0.02), C.vestD, { p: [-0.11, 0.18, 0.13] });
    lp.add(G.taper(0.33, 0.03, 0.41, 0.03, 0.38), C.vest, { p: [0, 0.02, -0.115] });
    lp.add(G.taper(0.03, 0.2, 0.03, 0.24, 0.34), C.vest, { p: [0.165, 0.02, 0], r: [0, 0, 0.12] });
    lp.add(G.taper(0.03, 0.2, 0.03, 0.24, 0.34), C.vest, { p: [-0.165, 0.02, 0], r: [0, 0, -0.12] });
    // shoulders
    lp.add(G.ico(0.085, 0), C.shirtD, { p: [0.205, 0.38, 0], s: [1, 0.8, 1] });
    lp.add(G.ico(0.085, 0), C.shirtD, { p: [-0.205, 0.38, 0], s: [1, 0.8, 1] });
    // scarf
    lp.add(G.cyl(0.1, 0.12, 0.07, 8), C.scarf, { p: [0, 0.44, 0] });
    lp.add(G.taper(0.08, 0.02, 0.04, 0.02, 0.14), C.scarf, { p: [0.04, 0.3, 0.12], r: [0.25, 0, 0.3] });
    // small backpack (design doc: start with a small backpack)
    lp.add(G.taper(0.28, 0.13, 0.26, 0.12, 0.32), C.pack, { p: [0, 0.04, -0.19] });
    lp.add(G.box(0.22, 0.12, 0.04), C.packD, { p: [0, 0.12, -0.27] });
    lp.add(G.cyl(0.06, 0.06, 0.34, 6), C.roll, { p: [0, 0.4, -0.2], r: [0, 0, Math.PI / 2] });
    lp.add(G.box(0.03, 0.3, 0.02), C.packD, { p: [0.1, 0.22, -0.125] });
    lp.add(G.box(0.03, 0.3, 0.02), C.packD, { p: [-0.1, 0.22, -0.125] });
  }));

  const neck = joint('neck', spine, 0, 0.44, 0);
  neck.add(part(lp => lp.add(G.cyl(0.06, 0.065, 0.08, 6), C.skinD, { p: [0, 0.03, 0] })));
  const head = joint('head', neck, 0, 0.07, 0);
  head.add(part(lp => {
    lp.add(G.sphere(0.155, 7, 5), C.skin, { p: [0, 0.15, 0.005], s: [1, 1.08, 1.02] });
    // hair (back + sides)
    lp.add(G.sphere(0.162, 7, 4), C.hair, { p: [0, 0.17, -0.025], s: [1.02, 1.0, 0.95] });
    // face
    lp.add(G.box(0.035, 0.045, 0.02), C.eye, { p: [0.055, 0.17, 0.148] });
    lp.add(G.box(0.035, 0.045, 0.02), C.eye, { p: [-0.055, 0.17, 0.148] });
    lp.add(G.box(0.012, 0.012, 0.01), C.white, { p: [0.062, 0.182, 0.159] });
    lp.add(G.box(0.012, 0.012, 0.01), C.white, { p: [-0.048, 0.182, 0.159] });
    lp.add(G.box(0.06, 0.014, 0.02), C.hair, { p: [0.058, 0.215, 0.146], r: [0, 0, -0.12] });
    lp.add(G.box(0.06, 0.014, 0.02), C.hair, { p: [-0.058, 0.215, 0.146], r: [0, 0, 0.12] });
    lp.add(G.cone(0.025, 0.06, 4), C.skinD, { p: [0, 0.135, 0.165], r: [Math.PI / 2, 0, 0] });
    lp.add(G.box(0.05, 0.012, 0.01), 0x9a4a3a, { p: [0, 0.085, 0.15] });
    // ears
    lp.add(G.ico(0.03, 0), C.skinD, { p: [0.155, 0.15, 0], s: [0.6, 1, 1] });
    lp.add(G.ico(0.03, 0), C.skinD, { p: [-0.155, 0.15, 0], s: [0.6, 1, 1] });
    // explorer hat
    lp.add(G.cyl(0.27, 0.27, 0.025, 10), C.hat, { p: [0, 0.27, 0] });
    lp.add(G.cyl(0.15, 0.17, 0.13, 8), C.hat, { p: [0, 0.34, 0] });
    lp.add(G.cyl(0.172, 0.172, 0.035, 8), C.hatBand, { p: [0, 0.3, 0] });
    lp.add(G.cyl(0.13, 0.15, 0.02, 8), C.hat, { p: [0, 0.41, 0] });
  }));

  const arm = (side) => {
    const s = side === 'L' ? 1 : -1;
    const sh = joint('shoulder' + side, spine, 0.215 * s, 0.37, 0);
    sh.add(part(lp => {
      lp.add(G.cyl(0.062, 0.058, 0.15, 6), C.shirt, { p: [0, -0.06, 0] });
      lp.add(G.cyl(0.05, 0.045, 0.16, 6), C.skin, { p: [0, -0.2, 0] });
    }));
    const el = joint('elbow' + side, sh, 0, -0.29, 0);
    el.add(part(lp => {
      lp.add(G.cyl(0.046, 0.04, 0.25, 6), C.skin, { p: [0, -0.12, 0] });
      lp.add(G.cyl(0.048, 0.048, 0.03, 6), C.hatBand, { p: [0, -0.2, 0] });
    }));
    const hd = joint('hand' + side, el, 0, -0.27, 0);
    hd.add(part(lp => {
      lp.add(G.box(0.07, 0.085, 0.085), C.skin, { p: [0, -0.04, 0.0] });
      lp.add(G.box(0.03, 0.05, 0.04), C.skinD, { p: [-0.035 * s, -0.03, 0.04] });
    }));
  };
  arm('L'); arm('R');

  const leg = (side) => {
    const s = side === 'L' ? 1 : -1;
    const th = joint('thigh' + side, hips, 0.09 * s, -0.06, 0);
    th.add(part(lp => lp.add(G.cyl(0.085, 0.07, 0.42, 6), C.pants, { p: [0, -0.2, 0] })));
    const kn = joint('knee' + side, th, 0, -0.41, 0);
    kn.add(part(lp => {
      lp.add(G.cyl(0.07, 0.06, 0.34, 6), C.pantsD, { p: [0, -0.16, 0] });
      lp.add(G.cyl(0.072, 0.07, 0.1, 6), C.boot, { p: [0, -0.34, 0] });
    }));
    const ft = joint('foot' + side, kn, 0, -0.41, 0);
    ft.add(part(lp => {
      lp.add(G.taper(0.12, 0.24, 0.11, 0.2, 0.09), C.boot, { p: [0, -0.07, 0.05] });
      lp.add(G.box(0.125, 0.025, 0.25), C.bootSole, { p: [0, -0.072, 0.05] });
    }));
  };
  leg('L'); leg('R');

  // tool socket in the right hand: tools point forward when the arm hangs
  const socket = new THREE.Group();
  socket.position.set(0, -0.05, 0.01);
  socket.rotation.x = 2.4;
  J.handR.add(socket);
  J.socket = socket;
  const tools = {};
  for (const id of ['axe', 'shovel', 'sword']) {
    const m = new THREE.Mesh(itemGeometry(id), flatMaterial());
    m.castShadow = true;
    m.visible = false;
    if (id === 'shovel') m.position.y = -0.25;
    socket.add(m);
    tools[id] = m;
  }
  // food held while eating (left hand)
  const foodSocket = new THREE.Group();
  foodSocket.position.set(0, -0.09, 0.05);
  J.handL.add(foodSocket);
  J.foodSocket = foodSocket;

  // rest pose snapshot
  const rest = {};
  for (const [k, g] of Object.entries(J)) rest[k] = g.position.clone();
  return { root, J, tools, rest };
}

export function setHeldTool(char, id) {
  for (const [k, m] of Object.entries(char.tools)) m.visible = k === id;
}
