// Stylised low-poly animals with articulated legs, head, jaw, ears and tail.
// All face +Z. Each returns { root, body, head, jaw?, ears[], legs[FL,FR,BL,BR], tail, baseY }.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';

export function mesh(build, seed = 5) {
  const lp = new LP(seed);
  build(lp);
  const m = new THREE.Mesh(lp.build(), flatMaterial());
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}
export function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function quadruped(o) {
  const root = new THREE.Group();
  const body = pivot(root, 0, o.legLen + o.bodyH * 0.5, 0);
  body.add(mesh(o.bodyFn, o.seed || 5));
  const head = pivot(body, 0, o.headY, o.bodyL * 0.5);
  head.add(mesh(o.headFn, (o.seed || 5) + 1));
  let jaw = null;
  if (o.jawFn) { jaw = pivot(head, 0, o.jawY ?? 0, o.jawZ ?? 0.12); jaw.add(mesh(o.jawFn)); }
  const ears = [];
  if (o.earFn) for (const s of [1, -1]) { const e = pivot(head, s * o.earX, o.earY, o.earZ); e.add(mesh(lp => o.earFn(lp, s))); ears.push(e); }
  const legs = [];
  const lx = o.legX, fz = o.bodyL * 0.36, bz = -o.bodyL * 0.36;
  for (const [x, z, front] of [[lx, fz, 1], [-lx, fz, 1], [lx, bz, 0], [-lx, bz, 0]]) {
    const p = pivot(body, x, -o.bodyH * 0.3, z);
    p.add(mesh(lp => o.legFn(lp, front, x > 0 ? 1 : -1)));
    legs.push(p);
  }
  let tail = null;
  if (o.tailFn) { tail = pivot(body, 0, o.tailY ?? o.bodyH * 0.25, -o.bodyL * 0.5); tail.add(mesh(o.tailFn)); }
  return { root, body, head, jaw, ears, legs, tail, baseY: body.position.y, legLen: o.legLen };
}

// eyes that catch the light at night so predators read in the dark
const eyeGeo = new THREE.BoxGeometry(0.056, 0.04, 0.02);
eyeGeo.userData.shared = true;
const eyeMats = {};
export function addEyes(m, color, x, y, z) {
  const mat = eyeMats[color] || (eyeMats[color] = new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  for (const sx of [1, -1]) { const e = new THREE.Mesh(eyeGeo, mat); e.position.set(sx * x, y, z + 0.008); m.head.add(e); }
  return m;
}

export function wolfModel() {
  const c = 0x7d7f87, cd = 0x55575e, cl = 0xc9cace, cdk = 0x3d3e44;
  return addEyes(quadruped({
    seed: 11, legLen: 0.5, bodyH: 0.42, bodyL: 1.05, legX: 0.15, headY: 0.2,
    bodyFn: lp => {
      lp.add(G.taper(0.28, 0.85, 0.36, 0.95, 0.4), c, { p: [0, -0.2, -0.02] });
      lp.add(G.box(0.3, 0.12, 0.92), cd, { p: [0, 0.2, -0.02], jitter: 0.03 });
      lp.add(G.box(0.24, 0.1, 0.6), cl, { p: [0, -0.21, 0.1] });
      // shaggy neck ruff and shoulders
      lp.add(G.ico(0.3, 0), c, { p: [0, 0.07, 0.38], s: [1.05, 1.15, 1], jitter: 0.06 });
      lp.add(G.ico(0.2, 0), cl, { p: [0, -0.08, 0.5], s: [1, 1.2, 0.8], jitter: 0.04 });
      for (let i = 0; i < 5; i++) lp.add(G.cone(0.07, 0.2, 3), cd, { p: [0, 0.27 - i * 0.01, 0.4 - i * 0.17], r: [-1.1, 0, 0] });
      for (const s of [-1, 1]) lp.add(G.cone(0.08, 0.22, 3), c, { p: [s * 0.2, 0.0, 0.42], r: [0, 0, s * 1.9] });
      lp.add(G.ico(0.2, 0), c, { p: [0, 0.02, -0.4], s: [1.05, 1, 1], jitter: 0.03 });
    },
    headFn: lp => {
      lp.add(G.box(0.3, 0.27, 0.28), c, { p: [0, 0.08, 0.12], jitter: 0.02 });
      lp.add(G.taper(0.2, 0.17, 0.12, 0.1, 0.28), cl, { p: [0, 0.03, 0.26], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.08, 0.06, 0.06), 0x1a1a1c, { p: [0, 0.06, 0.55] });
      lp.add(G.box(0.24, 0.06, 0.1), cd, { p: [0, 0.2, 0.22] }); // brow
      for (const s of [-1, 1]) lp.add(G.cone(0.07, 0.16, 3), cl, { p: [s * 0.17, 0.0, 0.14], r: [0, 0, s * 1.7] }); // cheek fluff
    },
    jawY: -0.04, jawZ: 0.22,
    jawFn: lp => {
      lp.add(G.box(0.15, 0.05, 0.28), cl, { p: [0, -0.02, 0.12] });
      for (const s of [-1, 1]) lp.add(G.cone(0.015, 0.05, 3), 0xffffff, { p: [s * 0.05, 0.03, 0.22] });
    },
    earX: 0.1, earY: 0.22, earZ: 0.06,
    earFn: (lp) => { lp.add(G.cone(0.075, 0.22, 4), cd, { p: [0, 0.09, 0] }); lp.add(G.cone(0.04, 0.12, 3), 0xd8a8a8, { p: [0, 0.06, 0.03] }); },
    legFn: (lp, f) => {
      lp.add(G.taper(0.11, 0.13, 0.14, 0.16, 0.3), c, { p: [0, -0.3, 0] });
      lp.add(G.cyl(0.042, 0.05, 0.24, 5), cd, { p: [0, -0.37, f ? 0.01 : -0.01] });
      lp.add(G.box(0.09, 0.05, 0.13), cdk, { p: [0, -0.49, 0.03] });
    },
    tailY: 0.12,
    tailFn: lp => {
      lp.add(G.taper(0.07, 0.07, 0.16, 0.16, 0.42), c, { r: [-2.3, 0, 0], jitter: 0.02 });
      lp.add(G.taper(0.16, 0.16, 0.05, 0.05, 0.22), cl, { p: [0, -0.28, -0.24], r: [-2.3, 0, 0] });
    },
  }), 0xffe040, 0.08, 0.14, 0.265);
}

export function boarModel() {
  const c = 0x5e4232, cd = 0x3a2a20, cl = 0x8a6a52;
  return addEyes(quadruped({
    seed: 21, legLen: 0.32, bodyH: 0.58, bodyL: 1.1, legX: 0.19, headY: 0.0,
    bodyFn: lp => {
      lp.add(G.ico(0.5, 1), c, { s: [0.86, 0.86, 1.25], jitter: 0.07 });
      lp.add(G.ico(0.4, 0), cd, { p: [0, 0.12, 0.25], s: [1, 1, 1.1], jitter: 0.05 }); // humped shoulders
      for (let i = 0; i < 8; i++) lp.add(G.cone(0.06, 0.26, 3), cd, { p: [0, 0.46 - Math.abs(i - 3) * 0.035, -0.5 + i * 0.15], r: [-0.45, 0, 0] });
      lp.add(G.ico(0.18, 0), cl, { p: [0, -0.3, 0.1], s: [1.4, 0.6, 2] });
    },
    headFn: lp => {
      lp.add(G.taper(0.44, 0.42, 0.3, 0.26, 0.44), c, { r: [Math.PI / 2, 0, 0], jitter: 0.02 });
      lp.add(G.cyl(0.13, 0.13, 0.09, 6), 0xb08870, { p: [0, -0.02, 0.47], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.03, 0.035, 0.02), 0x2a1a12, { p: [0.045, -0.02, 0.52] });
      lp.add(G.box(0.03, 0.035, 0.02), 0x2a1a12, { p: [-0.045, -0.02, 0.52] });
      // big curved tusks
      for (const s of [-1, 1]) {
        lp.add(G.cone(0.035, 0.18, 4), 0xf4ecdc, { p: [s * 0.13, -0.06, 0.4], r: [-0.3, 0, s * -0.5] });
        lp.add(G.cone(0.025, 0.12, 4), 0xf4ecdc, { p: [s * 0.18, 0.04, 0.42], r: [0.6, 0, s * -0.3] });
      }
      for (let i = 0; i < 3; i++) lp.add(G.cone(0.05, 0.18, 3), cd, { p: [0, 0.22, -0.05 + i * 0.1], r: [-0.6, 0, 0] });
    },
    earX: 0.14, earY: 0.2, earZ: 0.04,
    earFn: (lp, s) => lp.add(G.cone(0.075, 0.16, 3), cd, { p: [0, 0.05, 0], r: [0.3, 0, s * -0.5] }),
    legFn: lp => {
      lp.add(G.cyl(0.08, 0.06, 0.3, 5), c, { p: [0, -0.15, 0] });
      lp.add(G.box(0.11, 0.06, 0.11), 0x2a1a12, { p: [0, -0.3, 0.01] });
    },
    tailY: 0.2,
    tailFn: lp => { lp.add(G.cyl(0.02, 0.025, 0.25, 4), cd, { p: [0, -0.1, -0.04], r: [0.4, 0, 0] }); lp.add(G.cone(0.04, 0.1, 3), cd, { p: [0, -0.24, -0.09], r: [Math.PI + 0.4, 0, 0] }); },
  }), 0xff5a30, 0.11, 0.1, 0.27);
}

export function dogModel() {
  const c = 0xc48a50, cd = 0x8f5d32, cl = 0xf2e6d0;
  const m = quadruped({
    seed: 31, legLen: 0.33, bodyH: 0.3, bodyL: 0.72, legX: 0.1, headY: 0.15,
    bodyFn: lp => {
      lp.add(G.taper(0.22, 0.6, 0.26, 0.68, 0.28), c, { p: [0, -0.14, 0] });
      lp.add(G.box(0.2, 0.14, 0.3), cl, { p: [0, -0.06, 0.25] });
      lp.add(G.ico(0.12, 0), cd, { p: [0.08, 0.1, -0.12], s: [1, 0.5, 1.4] }); // patch
      lp.add(G.ico(0.15, 0), c, { p: [0, 0.03, 0.26], jitter: 0.02 });
    },
    headFn: lp => {
      lp.add(G.box(0.24, 0.22, 0.22), c, { p: [0, 0.08, 0.08], jitter: 0.015 });
      lp.add(G.taper(0.15, 0.13, 0.11, 0.09, 0.17), cl, { p: [0, 0.02, 0.18], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.07, 0.05, 0.05), 0x222222, { p: [0, 0.06, 0.36] });
      lp.add(G.box(0.035, 0.035, 0.02), 0x1d1a18, { p: [0.06, 0.13, 0.195] });
      lp.add(G.box(0.035, 0.035, 0.02), 0x1d1a18, { p: [-0.06, 0.13, 0.195] });
      lp.add(G.box(0.1, 0.06, 0.02), cl, { p: [0, 0.18, 0.19] }); // blaze
    },
    jawY: -0.03, jawZ: 0.16,
    jawFn: lp => { lp.add(G.box(0.1, 0.04, 0.17), cl, { p: [0, -0.01, 0.08] }); lp.add(G.box(0.06, 0.015, 0.08), 0xe86a7a, { p: [0, 0.015, 0.12] }); },
    earX: 0.12, earY: 0.15, earZ: 0.06,
    earFn: (lp, s) => lp.add(G.box(0.07, 0.17, 0.04), cd, { p: [s * 0.02, -0.06, 0], r: [0, 0, s * 0.3] }),
    legFn: (lp, f, s) => {
      lp.add(G.cyl(0.048, 0.04, 0.31, 5), f && s > 0 ? cl : c, { p: [0, -0.15, 0] });
      lp.add(G.box(0.07, 0.04, 0.09), cl, { p: [0, -0.31, 0.02] });
    },
    tailY: 0.08,
    tailFn: lp => { lp.add(G.cyl(0.025, 0.04, 0.3, 5), c, { p: [0, 0.1, -0.08], r: [-0.7, 0, 0] }); lp.add(G.cone(0.03, 0.08, 4), cl, { p: [0, 0.23, -0.18], r: [-0.7, 0, 0] }); },
  });
  // collar (shown when tamed)
  const collar = mesh(lp => {
    lp.add(G.cyl(0.13, 0.13, 0.05, 8), 0xd9443a, { p: [0, 0, 0] });
    lp.add(G.ico(0.035, 0), 0xffd34a, { p: [0, -0.06, 0.12] });
  });
  collar.position.set(0, 0.1, 0.33);
  collar.rotation.x = 0.9;
  collar.visible = false;
  m.body.add(collar);
  m.collar = collar;
  return m;
}

export function goatModel() {
  const c = 0xece6d8, cd = 0xcfc6b2, horn = 0x8a7f72, dark = 0x6b5a48;
  return quadruped({
    seed: 41, legLen: 0.46, bodyH: 0.4, bodyL: 0.88, legX: 0.13, headY: 0.28,
    bodyFn: lp => {
      lp.add(G.taper(0.3, 0.75, 0.38, 0.84, 0.38), c, { p: [0, -0.19, 0], jitter: 0.04 });
      lp.add(G.box(0.3, 0.12, 0.5), cd, { p: [0, -0.19, 0] });
      lp.add(G.ico(0.18, 0), c, { p: [0, 0.08, 0.34], jitter: 0.04 });
      lp.add(G.box(0.36, 0.08, 0.3), dark, { p: [0, 0.2, -0.05] }); // saddle marking
    },
    headFn: lp => {
      lp.add(G.taper(0.2, 0.2, 0.14, 0.12, 0.32), c, { p: [0, 0.05, 0.02], r: [Math.PI / 2 + 0.5, 0, 0] });
      lp.add(G.box(0.03, 0.03, 0.02), 0x1d1a18, { p: [0.08, 0.14, 0.12] });
      lp.add(G.box(0.03, 0.03, 0.02), 0x1d1a18, { p: [-0.08, 0.14, 0.12] });
      // curled horns in segments
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const a = k * 0.55;
        lp.add(G.cyl(0.045 - k * 0.008, 0.05 - k * 0.008, 0.14, 5), horn, { p: [s * (0.07 + k * 0.025), 0.27 + Math.sin(a) * 0.1, -0.02 - (1 - Math.cos(a)) * 0.16 - k * 0.02], r: [-0.4 - a, 0, s * -0.15] });
      }
      lp.add(G.cone(0.045, 0.16, 4), 0xbfb59f, { p: [0, -0.2, 0.17], r: [Math.PI, 0, 0] }); // beard
      lp.add(G.box(0.05, 0.03, 0.03), 0x9a8a7a, { p: [0, -0.07, 0.23] });
    },
    earX: 0.14, earY: 0.17, earZ: 0.0,
    earFn: (lp, s) => lp.add(G.box(0.16, 0.05, 0.08), cd, { p: [s * 0.05, 0, 0], r: [0, 0, s * -0.4] }),
    legFn: lp => {
      lp.add(G.cyl(0.05, 0.04, 0.42, 5), c, { p: [0, -0.21, 0] });
      lp.add(G.box(0.07, 0.05, 0.08), 0x3a322a, { p: [0, -0.43, 0.01] });
    },
    tailY: 0.12,
    tailFn: lp => lp.add(G.cone(0.05, 0.14, 4), c, { p: [0, 0.04, -0.03], r: [-1.0, 0, 0] }),
  });
}

export const RABBIT_COLORS = [0xf4f1ea, 0x9b9a9f, 0x8a6440];
export function rabbitModel(color = RABBIT_COLORS[0]) {
  const cd = new THREE.Color(color).multiplyScalar(0.8).getHex();
  const m = quadruped({
    seed: 51, legLen: 0.1, bodyH: 0.24, bodyL: 0.34, legX: 0.07, headY: 0.12,
    bodyFn: lp => {
      lp.add(G.ico(0.17, 1), color, { s: [0.85, 0.85, 1.15], jitter: 0.02 });
      lp.add(G.ico(0.075, 0), 0xffffff, { p: [0, 0.05, -0.19] });
      lp.add(G.ico(0.09, 0), 0xffffff, { p: [0, -0.07, 0.08], s: [1, 0.6, 1.3] });
    },
    headFn: lp => {
      lp.add(G.ico(0.11, 1), color, { p: [0, 0.03, 0.04], s: [0.9, 0.9, 1.05] });
      for (const s of [-1, 1]) lp.add(G.ico(0.05, 0), color, { p: [s * 0.06, -0.01, 0.08] }); // cheeks
      lp.add(G.box(0.025, 0.03, 0.02), 0x1d1a18, { p: [0.055, 0.06, 0.12] });
      lp.add(G.box(0.025, 0.03, 0.02), 0x1d1a18, { p: [-0.055, 0.06, 0.12] });
      lp.add(G.box(0.03, 0.02, 0.02), 0xf08a9a, { p: [0, 0.0, 0.15] });
      for (const s of [-1, 1]) lp.add(G.box(0.1, 0.005, 0.005), 0xffffff, { p: [s * 0.07, -0.01, 0.14], r: [0, 0, s * 0.15] });
    },
    earX: 0.04, earY: 0.12, earZ: -0.02,
    earFn: (lp, s) => {
      lp.add(G.box(0.05, 0.22, 0.025), color, { p: [0, 0.1, 0], r: [-0.2, 0, s * -0.12] });
      lp.add(G.box(0.025, 0.15, 0.01), 0xf0b0b8, { p: [0, 0.1, 0.015], r: [-0.2, 0, s * -0.12] });
    },
    legFn: (lp, f) => {
      if (f) lp.add(G.box(0.04, 0.12, 0.05), cd, { p: [0, -0.04, 0.02] });
      else lp.add(G.box(0.05, 0.08, 0.14), cd, { p: [0, -0.06, 0.03] });
    },
  });
  return m;
}

// ---------------------------------------------------------------- livestock
export function sheepModel() {
  const wool = 0xf4f0e6, woolD = 0xe0dacb, face = 0x3a3330;
  return quadruped({
    seed: 61, legLen: 0.36, bodyH: 0.5, bodyL: 0.86, legX: 0.15, headY: 0.18,
    bodyFn: lp => {
      lp.add(G.ico(0.42, 1), wool, { s: [0.95, 0.85, 1.25], jitter: 0.05 });
      for (let i = 0; i < 6; i++) lp.add(G.ico(0.16, 0), i % 2 ? woolD : wool, { p: [Math.cos(i) * 0.3, 0.22 + (i % 3) * 0.04, Math.sin(i * 1.3) * 0.36], jitter: 0.03 });
    },
    headFn: lp => {
      lp.add(G.taper(0.17, 0.2, 0.12, 0.12, 0.3), face, { p: [0, 0.0, 0.06], r: [Math.PI / 2 + 0.6, 0, 0] });
      lp.add(G.ico(0.15, 0), wool, { p: [0, 0.13, -0.02], jitter: 0.03 });
      for (const s of [-1, 1]) lp.add(G.box(0.03, 0.03, 0.02), 0xf0f0e8, { p: [s * 0.07, 0.07, 0.16] });
    },
    earX: 0.12, earY: 0.06, earZ: 0.0,
    earFn: (lp, s) => lp.add(G.box(0.14, 0.04, 0.07), face, { p: [s * 0.05, 0, 0], r: [0, 0, s * 0.4] }),
    legFn: lp => { lp.add(G.cyl(0.045, 0.04, 0.36, 5), face, { p: [0, -0.18, 0] }); },
    tailY: 0.05,
    tailFn: lp => lp.add(G.ico(0.08, 0), wool, { p: [0, 0, -0.03] }),
  });
}
export function cowModel() {
  const c = 0xf6f2ea, spot = 0x3a3330, nose = 0xe8a8a0, horn = 0xe8dcc0;
  return quadruped({
    seed: 71, legLen: 0.6, bodyH: 0.62, bodyL: 1.4, legX: 0.22, headY: 0.22,
    bodyFn: lp => {
      lp.add(G.box(0.62, 0.62, 1.4), c, { jitter: 0.04 });
      lp.add(G.box(0.64, 0.4, 0.42), spot, { p: [0, 0.08, 0.2] });
      lp.add(G.box(0.4, 0.3, 0.36), spot, { p: [0.12, -0.05, -0.42] });
      lp.add(G.ico(0.14, 0), nose, { p: [0, -0.36, -0.3], s: [1.2, 0.6, 1] }); // udder
    },
    headFn: lp => {
      lp.add(G.box(0.36, 0.36, 0.42), c, { p: [0, 0.04, 0.16] });
      lp.add(G.box(0.38, 0.22, 0.16), nose, { p: [0, -0.06, 0.42] });
      lp.add(G.box(0.2, 0.14, 0.04), spot, { p: [0.06, 0.16, 0.38] });
      for (const s of [-1, 1]) {
        lp.add(G.box(0.04, 0.04, 0.02), 0x1a1a1a, { p: [s * 0.13, 0.12, 0.37] });
        lp.add(G.cone(0.04, 0.16, 4), horn, { p: [s * 0.16, 0.28, 0.08], r: [0, 0, s * -0.6] });
      }
    },
    earX: 0.22, earY: 0.1, earZ: 0.06,
    earFn: (lp, s) => lp.add(G.box(0.16, 0.05, 0.1), c, { p: [s * 0.06, 0, 0], r: [0, 0, s * -0.2] }),
    legFn: lp => { lp.add(G.cyl(0.07, 0.06, 0.58, 5), c, { p: [0, -0.29, 0] }); lp.add(G.box(0.11, 0.07, 0.12), 0x3a322a, { p: [0, -0.58, 0.01] }); },
    tailY: 0.2,
    tailFn: lp => { lp.add(G.cyl(0.02, 0.02, 0.5, 4), c, { p: [0, -0.25, -0.03], r: [0.15, 0, 0] }); lp.add(G.ico(0.05, 0), spot, { p: [0, -0.52, -0.06] }); },
  });
}
// chickens are birds: two legs, same interface (legs[0..1] are real, [2..3] dummies)
export function chickenModel() {
  const c = 0xfdfbf4, comb = 0xe03a2a, beak = 0xf0b030, leg = 0xe8a030;
  const root = new THREE.Group();
  const body = pivot(root, 0, 0.3, 0);
  body.add(mesh(lp => {
    lp.add(G.ico(0.17, 1), c, { s: [0.9, 0.9, 1.15], jitter: 0.02 });
    for (const s of [-1, 1]) lp.add(G.box(0.04, 0.14, 0.22), 0xeae4d6, { p: [s * 0.15, 0.0, -0.02] }); // wings
    lp.add(G.cone(0.1, 0.2, 4), c, { p: [0, 0.1, -0.18], r: [-0.9, 0, 0] }); // tail
  }, 81));
  const head = pivot(body, 0, 0.14, 0.13);
  head.add(mesh(lp => {
    lp.add(G.ico(0.09, 0), c);
    lp.add(G.cone(0.03, 0.08, 4), beak, { p: [0, -0.01, 0.1], r: [Math.PI / 2, 0, 0] });
    lp.add(G.box(0.03, 0.07, 0.1), comb, { p: [0, 0.09, 0.0] });
    lp.add(G.box(0.025, 0.05, 0.03), comb, { p: [0, -0.07, 0.06] });
    for (const s of [-1, 1]) lp.add(G.box(0.02, 0.02, 0.02), 0x1a1a1a, { p: [s * 0.07, 0.02, 0.04] });
  }, 82));
  const legs = [];
  for (const s of [-1, 1]) { const p = pivot(body, s * 0.06, -0.12, 0.02); p.add(mesh(lp => { lp.add(G.cyl(0.015, 0.015, 0.18, 4), leg, { p: [0, -0.09, 0] }); lp.add(G.box(0.07, 0.015, 0.08), leg, { p: [0, -0.18, 0.02] }); })); legs.push(p); }
  legs.push(new THREE.Group(), new THREE.Group());
  return { root, body, head, jaw: null, ears: [], legs, tail: null, baseY: 0.3, legLen: 0.18 };
}
