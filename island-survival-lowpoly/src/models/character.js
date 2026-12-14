// The explorer: a rigged low-poly character built from flat-shaded parts.
// Faces +Z. Joints are Groups so animation is plain rotations (robust, no
// skinning, nothing to fail to load). Optional gear (leather armour, the big
// backpack) is part of the rig and shown when the player owns it.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { itemGeometry } from './items.js';

const C = {
  skin: 0xeab486, skinD: 0xd59b6a, blush: 0xf08c7a, hair: 0x5a3519, hairL: 0x7a4a24, hat: 0xd8b77a, hatD: 0xbf9a5c, hatBand: 0x6b4423,
  feather: 0xe0473a, shirt: 0x2f9bb8, shirtD: 0x237f99, shirtL: 0x4fb7d0, vest: 0xd2ad6e, vestD: 0xb48c50, pants: 0x6f5b3c, pantsD: 0x5c4a30,
  boot: 0x6a4224, bootD: 0x4a2c16, bootSole: 0x2e1d10, sock: 0xe8dcc0, scarf: 0xe04a3a, scarfD: 0xb8382b, belt: 0x4a2f1b, buckle: 0xf0c860,
  pack: 0x9a6432, packD: 0x76491f, packL: 0xb87c42, roll: 0x5f8f3a, rollD: 0x4c7630, eye: 0x1d1a18, white: 0xffffff, canteen: 0x5b7a3a,
  leather: 0x8f5a30, leatherD: 0x6a3f1e, metal: 0xc9ced6,
};

function part(build) {
  const lp = new LP(77);
  build(lp);
  const m = new THREE.Mesh(lp.build(), flatMaterial());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const flameA = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
const flameB = new THREE.MeshBasicMaterial({ color: 0xffd860, toneMapped: false });

// NPCs reuse the explorer rig with their own colours (shirt, vest, hat, hair…)
export function buildCharacter(colors = null) {
  const saved = colors ? { ...C } : null;
  if (colors) Object.assign(C, colors);
  try { return buildCharacterInner(); } finally { if (saved) Object.assign(C, saved); }
}
function buildCharacterInner() {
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
  const gear = { armor: [], bigpack: [], smallpack: [] };

  const hips = joint('hips', root, 0, 0.92, 0);
  hips.add(part(lp => {
    lp.add(G.taper(0.3, 0.2, 0.33, 0.22, 0.2), C.pants, { p: [0, -0.12, 0] });
    lp.add(G.cyl(0.178, 0.178, 0.065, 8), C.belt, { p: [0, 0.07, 0], s: [1, 1, 0.68] });
    lp.add(G.box(0.075, 0.055, 0.02), C.buckle, { p: [0, 0.07, 0.122] });
    // pouches and a canteen on the belt
    lp.add(G.box(0.08, 0.09, 0.06), C.leather, { p: [0.15, 0.02, 0.07], r: [0, 0.5, 0] });
    lp.add(G.box(0.07, 0.02, 0.065), C.leatherD, { p: [0.15, 0.07, 0.07], r: [0, 0.5, 0] });
    lp.add(G.cyl(0.055, 0.055, 0.14, 7), C.canteen, { p: [-0.18, -0.02, -0.02] });
    lp.add(G.cyl(0.02, 0.02, 0.03, 5), C.metal, { p: [-0.18, 0.065, -0.02] });
    lp.add(G.box(0.05, 0.1, 0.12), C.pantsD, { p: [0.17, -0.09, -0.02] });
  }));

  const spine = joint('spine', hips, 0, 0.08, 0);
  spine.add(part(lp => {
    lp.add(G.taper(0.31, 0.2, 0.42, 0.25, 0.42), C.shirt, { p: [0, 0, 0] });
    // collar
    lp.add(G.taper(0.08, 0.02, 0.1, 0.02, 0.07), C.shirtL, { p: [0.06, 0.38, 0.1], r: [0.3, 0, -0.5] });
    lp.add(G.taper(0.08, 0.02, 0.1, 0.02, 0.07), C.shirtL, { p: [-0.06, 0.38, 0.1], r: [0.3, 0, 0.5] });
    // vest panels with pockets and buttons
    lp.add(G.taper(0.12, 0.03, 0.14, 0.03, 0.36), C.vest, { p: [0.1, 0.02, 0.11] });
    lp.add(G.taper(0.12, 0.03, 0.14, 0.03, 0.36), C.vest, { p: [-0.1, 0.02, 0.11] });
    lp.add(G.box(0.075, 0.07, 0.02), C.vestD, { p: [0.11, 0.17, 0.13] });
    lp.add(G.box(0.075, 0.07, 0.02), C.vestD, { p: [-0.11, 0.17, 0.13] });
    lp.add(G.box(0.075, 0.06, 0.02), C.vestD, { p: [0.1, 0.06, 0.13] });
    lp.add(G.taper(0.33, 0.03, 0.41, 0.03, 0.38), C.vest, { p: [0, 0.02, -0.115] });
    lp.add(G.taper(0.03, 0.2, 0.03, 0.24, 0.34), C.vest, { p: [0.165, 0.02, 0], r: [0, 0, 0.12] });
    lp.add(G.taper(0.03, 0.2, 0.03, 0.24, 0.34), C.vest, { p: [-0.165, 0.02, 0], r: [0, 0, -0.12] });
    // shoulders
    lp.add(G.ico(0.088, 0), C.shirtD, { p: [0.205, 0.38, 0], s: [1, 0.8, 1] });
    lp.add(G.ico(0.088, 0), C.shirtD, { p: [-0.205, 0.38, 0], s: [1, 0.8, 1] });
    // bandana with a knot
    lp.add(G.cyl(0.1, 0.12, 0.075, 8), C.scarf, { p: [0, 0.44, 0] });
    lp.add(G.taper(0.09, 0.02, 0.03, 0.02, 0.15), C.scarf, { p: [0.03, 0.3, 0.12], r: [0.25, 0, 0.25] });
    lp.add(G.ico(0.03, 0), C.scarfD, { p: [0.03, 0.43, 0.115] });
    // backpack straps
    lp.add(G.box(0.03, 0.32, 0.02), C.packD, { p: [0.1, 0.22, 0.128] });
    lp.add(G.box(0.03, 0.32, 0.02), C.packD, { p: [-0.1, 0.22, 0.128] });
  }));
  // small backpack (design doc: start with a small backpack)
  const small = part(lp => {
    lp.add(G.taper(0.28, 0.13, 0.26, 0.12, 0.32), C.pack, { p: [0, 0.04, -0.19] });
    lp.add(G.box(0.22, 0.12, 0.04), C.packD, { p: [0, 0.12, -0.27] });
    lp.add(G.box(0.04, 0.04, 0.02), C.buckle, { p: [0, 0.15, -0.29] });
    lp.add(G.cyl(0.06, 0.06, 0.34, 6), C.roll, { p: [0, 0.4, -0.2], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.062, 0.062, 0.02, 6), C.rollD, { p: [0.09, 0.4, -0.2], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.062, 0.062, 0.02, 6), C.rollD, { p: [-0.09, 0.4, -0.2], r: [0, 0, Math.PI / 2] });
  });
  spine.add(small); gear.smallpack.push(small);
  // big backpack (crafted upgrade): frame pack with bedroll, rope and pan
  const big = part(lp => {
    lp.add(G.taper(0.34, 0.18, 0.32, 0.16, 0.5), C.pack, { p: [0, -0.04, -0.22] });
    lp.add(G.box(0.26, 0.16, 0.05), C.packD, { p: [0, 0.06, -0.32] });
    lp.add(G.box(0.26, 0.1, 0.05), C.packL, { p: [0, 0.26, -0.31] });
    lp.add(G.box(0.05, 0.05, 0.02), C.buckle, { p: [0, 0.1, -0.35] });
    lp.add(G.cyl(0.08, 0.08, 0.42, 7), C.roll, { p: [0, 0.52, -0.22], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.082, 0.082, 0.025, 7), C.rollD, { p: [0.12, 0.52, -0.22], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.082, 0.082, 0.025, 7), C.rollD, { p: [-0.12, 0.52, -0.22], r: [0, 0, Math.PI / 2] });
    lp.add(G.cyl(0.07, 0.07, 0.05, 8), 0xd9b98a, { p: [0.2, 0.08, -0.22], r: [0, 0, Math.PI / 2] }); // rope coil
    lp.add(G.cyl(0.09, 0.08, 0.025, 8), 0x3a3a40, { p: [-0.2, 0.06, -0.24], r: [0, 0, Math.PI / 2] }); // pan
    lp.add(G.cyl(0.012, 0.012, 0.16, 4), 0x3a3a40, { p: [-0.2, -0.06, -0.24] });
  });
  big.visible = false;
  spine.add(big); gear.bigpack.push(big);
  // leather armour (crafted): shoulder guards and a strapped chest piece
  const arm = part(lp => {
    lp.add(G.taper(0.36, 0.24, 0.44, 0.28, 0.3), C.leather, { p: [0, 0.06, 0] });
    lp.add(G.box(0.36, 0.035, 0.27), C.leatherD, { p: [0, 0.12, 0] });
    lp.add(G.box(0.36, 0.035, 0.27), C.leatherD, { p: [0, 0.26, 0] });
    for (let i = 0; i < 3; i++) lp.add(G.box(0.04, 0.025, 0.02), C.buckle, { p: [0.06, 0.1 + i * 0.09, 0.14] });
    lp.add(G.ico(0.11, 0), C.leather, { p: [0.22, 0.4, 0], s: [1.15, 0.6, 1.1] });
    lp.add(G.ico(0.11, 0), C.leather, { p: [-0.22, 0.4, 0], s: [1.15, 0.6, 1.1] });
    lp.add(G.cyl(0.02, 0.02, 0.01, 5), C.metal, { p: [0.24, 0.46, 0.04] });
    lp.add(G.cyl(0.02, 0.02, 0.01, 5), C.metal, { p: [-0.24, 0.46, 0.04] });
  });
  arm.visible = false;
  spine.add(arm); gear.armor.push(arm);

  const neck = joint('neck', spine, 0, 0.44, 0);
  neck.add(part(lp => lp.add(G.cyl(0.06, 0.065, 0.08, 6), C.skinD, { p: [0, 0.03, 0] })));
  const head = joint('head', neck, 0, 0.07, 0);
  head.add(part(lp => {
    lp.add(G.sphere(0.162, 8, 6), C.skin, { p: [0, 0.15, 0.005], s: [1, 1.06, 1.02] });
    // hair: back, sides and a few tufts under the hat
    lp.add(G.sphere(0.168, 8, 5), C.hair, { p: [0, 0.175, -0.03], s: [1.02, 1.0, 0.94] });
    for (const [x, z, r] of [[0.11, 0.09, -0.6], [-0.11, 0.09, 0.6], [0.05, 0.12, -0.2], [-0.03, 0.125, 0.25]]) {
      lp.add(G.cone(0.04, 0.11, 4), C.hairL, { p: [x, 0.25, z], r: [0.9, 0, r] });
    }
    lp.add(G.box(0.03, 0.08, 0.04), C.hair, { p: [0.153, 0.14, 0.04] });
    lp.add(G.box(0.03, 0.08, 0.04), C.hair, { p: [-0.153, 0.14, 0.04] });
    // face: eyes with highlights, brows, nose, smile, cheeks
    lp.add(G.box(0.044, 0.052, 0.02), C.white, { p: [0.058, 0.165, 0.152] });
    lp.add(G.box(0.044, 0.052, 0.02), C.white, { p: [-0.058, 0.165, 0.152] });
    lp.add(G.box(0.03, 0.042, 0.02), C.eye, { p: [0.058, 0.162, 0.158] });
    lp.add(G.box(0.03, 0.042, 0.02), C.eye, { p: [-0.058, 0.162, 0.158] });
    lp.add(G.box(0.012, 0.012, 0.01), C.white, { p: [0.065, 0.176, 0.169] });
    lp.add(G.box(0.012, 0.012, 0.01), C.white, { p: [-0.051, 0.176, 0.169] });
    lp.add(G.box(0.062, 0.016, 0.02), C.hair, { p: [0.06, 0.212, 0.152], r: [0, 0, -0.14] });
    lp.add(G.box(0.062, 0.016, 0.02), C.hair, { p: [-0.06, 0.212, 0.152], r: [0, 0, 0.14] });
    lp.add(G.cone(0.026, 0.065, 4), C.skinD, { p: [0, 0.128, 0.172], r: [Math.PI / 2, 0, 0] });
    lp.add(G.box(0.06, 0.014, 0.01), 0x9a4a3a, { p: [0, 0.085, 0.155] });
    lp.add(G.box(0.016, 0.014, 0.01), 0x9a4a3a, { p: [0.034, 0.091, 0.153], r: [0, 0, 0.5] });
    lp.add(G.box(0.016, 0.014, 0.01), 0x9a4a3a, { p: [-0.034, 0.091, 0.153], r: [0, 0, -0.5] });
    lp.add(G.box(0.035, 0.02, 0.01), C.blush, { p: [0.095, 0.12, 0.14], r: [0, 0.5, 0] });
    lp.add(G.box(0.035, 0.02, 0.01), C.blush, { p: [-0.095, 0.12, 0.14], r: [0, -0.5, 0] });
    // ears
    lp.add(G.ico(0.032, 0), C.skinD, { p: [0.16, 0.15, 0], s: [0.6, 1, 1] });
    lp.add(G.ico(0.032, 0), C.skinD, { p: [-0.16, 0.15, 0], s: [0.6, 1, 1] });
    if (C.hatStyle === 'none') return;
    if (C.hatStyle === 'cap') {
      lp.add(G.sphere(0.17, 8, 4), C.hat, { p: [0, 0.22, -0.01], s: [1.02, 0.7, 1.02] });
      lp.add(G.box(0.2, 0.02, 0.12), C.hatD, { p: [0, 0.25, 0.17] });
      return;
    }
    if (C.hatStyle === 'bun') {
      lp.add(G.sphere(0.08, 6, 5), C.hair, { p: [0, 0.34, -0.06] });
      return;
    }
    // explorer hat with a feather
    lp.add(G.cyl(0.29, 0.28, 0.025, 12), C.hat, { p: [0, 0.27, 0] });
    lp.add(G.cyl(0.22, 0.29, 0.02, 12), C.hatD, { p: [0, 0.255, 0] });
    lp.add(G.cyl(0.15, 0.175, 0.14, 9), C.hat, { p: [0, 0.345, 0] });
    lp.add(G.cyl(0.178, 0.178, 0.04, 9), C.hatBand, { p: [0, 0.3, 0] });
    lp.add(G.cyl(0.125, 0.15, 0.025, 9), C.hatD, { p: [0, 0.42, 0] });
    lp.add(G.box(0.03, 0.2, 0.012), C.feather, { p: [0.16, 0.37, -0.05], r: [0, 0.4, -0.5] });
    lp.add(G.box(0.012, 0.18, 0.006), 0xffd04a, { p: [0.162, 0.37, -0.044], r: [0, 0.4, -0.5] });
  }));

  const armF = (side) => {
    const s = side === 'L' ? 1 : -1;
    const sh = joint('shoulder' + side, spine, 0.215 * s, 0.37, 0);
    sh.add(part(lp => {
      lp.add(G.cyl(0.064, 0.058, 0.15, 6), C.shirt, { p: [0, -0.06, 0] });
      lp.add(G.cyl(0.066, 0.066, 0.04, 6), C.shirtL, { p: [0, -0.14, 0] }); // rolled sleeve
      lp.add(G.cyl(0.05, 0.045, 0.14, 6), C.skin, { p: [0, -0.22, 0] });
    }));
    const el = joint('elbow' + side, sh, 0, -0.29, 0);
    el.add(part(lp => {
      lp.add(G.cyl(0.046, 0.04, 0.25, 6), C.skin, { p: [0, -0.12, 0] });
      lp.add(G.cyl(0.05, 0.05, 0.035, 6), side === 'L' ? C.hatBand : C.leather, { p: [0, -0.2, 0] });
    }));
    const hd = joint('hand' + side, el, 0, -0.27, 0);
    hd.add(part(lp => {
      lp.add(G.box(0.07, 0.07, 0.085), C.skin, { p: [0, -0.03, 0.0] });
      lp.add(G.box(0.066, 0.04, 0.08), C.skinD, { p: [0, -0.08, 0.005] });
      lp.add(G.box(0.03, 0.05, 0.035), C.skinD, { p: [-0.035 * s, -0.03, 0.04] });
    }));
  };
  armF('L'); armF('R');

  const leg = (side) => {
    const s = side === 'L' ? 1 : -1;
    const th = joint('thigh' + side, hips, 0.09 * s, -0.06, 0);
    th.add(part(lp => {
      lp.add(G.cyl(0.086, 0.072, 0.42, 6), C.pants, { p: [0, -0.2, 0] });
      lp.add(G.box(0.03, 0.1, 0.1), C.pantsD, { p: [0.08 * s, -0.22, 0] });
    }));
    const kn = joint('knee' + side, th, 0, -0.41, 0);
    kn.add(part(lp => {
      lp.add(G.cyl(0.07, 0.062, 0.22, 6), C.pantsD, { p: [0, -0.1, 0] });
      lp.add(G.cyl(0.075, 0.075, 0.045, 6), C.pants, { p: [0, -0.21, 0] }); // rolled cuff
      lp.add(G.cyl(0.058, 0.06, 0.06, 6), C.sock, { p: [0, -0.26, 0] });
      lp.add(G.cyl(0.074, 0.072, 0.12, 6), C.boot, { p: [0, -0.34, 0] });
      lp.add(G.box(0.02, 0.07, 0.02), C.bootD, { p: [0, -0.33, 0.07] });
    }));
    const ft = joint('foot' + side, kn, 0, -0.41, 0);
    ft.add(part(lp => {
      lp.add(G.taper(0.12, 0.24, 0.11, 0.2, 0.09), C.boot, { p: [0, -0.07, 0.05] });
      lp.add(G.box(0.128, 0.03, 0.255), C.bootSole, { p: [0, -0.072, 0.05] });
      lp.add(G.box(0.08, 0.01, 0.06), C.bootD, { p: [0, 0.02, 0.1] });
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
  for (const id of ['axe', 'iron_axe', 'pickaxe', 'shovel', 'spear', 'sword', 'torch']) {
    const m = new THREE.Mesh(itemGeometry(id), flatMaterial());
    m.castShadow = true;
    m.visible = false;
    if (id === 'shovel') m.position.y = -0.25;
    if (id === 'spear') m.position.y = -0.45;
    socket.add(m);
    tools[id] = m;
  }
  // the torch carries a living flame
  const flame = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 5), flameA); f1.position.y = 0.1;
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), flameB); f2.position.y = 0.07; f2.rotation.y = 0.5;
  flame.add(f1, f2);
  flame.position.y = 0.62;
  tools.torch.add(flame);
  tools.torch.userData.flame = flame;
  // food held while eating (left hand)
  const foodSocket = new THREE.Group();
  foodSocket.position.set(0, -0.09, 0.05);
  J.handL.add(foodSocket);
  J.foodSocket = foodSocket;

  // rest pose snapshot
  const rest = {};
  for (const [k, g] of Object.entries(J)) rest[k] = g.position.clone();
  return { root, J, tools, rest, gear };
}

export function setHeldTool(char, id) {
  // expansion tools are built the first time they are held
  if (id && !char.tools[id]) {
    const m = new THREE.Mesh(itemGeometry(id), flatMaterial());
    m.castShadow = true;
    char.J.socket.add(m);
    char.tools[id] = m;
    if (id === 'lantern') {
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), flameB);
      glow.position.y = 0.18; m.add(glow);
    }
  }
  for (const [k, m] of Object.entries(char.tools)) m.visible = k === id;
}
export function setGear(char, { armor = false, bigpack = false } = {}) {
  for (const m of char.gear.armor) m.visible = armor;
  for (const m of char.gear.bigpack) m.visible = bigpack;
  for (const m of char.gear.smallpack) m.visible = !bigpack;
}
