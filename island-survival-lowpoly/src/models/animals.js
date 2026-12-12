// Stylised low-poly animals with articulated legs, head and tail.
// All face +Z. Each returns { root, body, head, legs[FL,FR,BL,BR], tail, ears[] }.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';

function mesh(build, seed = 5) {
  const lp = new LP(seed);
  build(lp);
  const m = new THREE.Mesh(lp.build(), flatMaterial());
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}
function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function quadruped(o) {
  const root = new THREE.Group();
  const body = pivot(root, 0, o.legLen + o.bodyH * 0.5, 0);
  body.add(mesh(o.bodyFn));
  const head = pivot(body, 0, o.headY, o.bodyL * 0.5);
  head.add(mesh(o.headFn));
  const legs = [];
  const lx = o.legX, fz = o.bodyL * 0.36, bz = -o.bodyL * 0.36;
  for (const [x, z, front] of [[lx, fz, 1], [-lx, fz, 1], [lx, bz, 0], [-lx, bz, 0]]) {
    const p = pivot(body, x, -o.bodyH * 0.3, z);
    p.add(mesh(lp => o.legFn(lp, front)));
    legs.push(p);
  }
  let tail = null;
  if (o.tailFn) { tail = pivot(body, 0, o.tailY ?? o.bodyH * 0.25, -o.bodyL * 0.5); tail.add(mesh(o.tailFn)); }
  return { root, body, head, legs, tail, baseY: body.position.y, legLen: o.legLen };
}

// eyes that catch the light at night so predators read in the dark
const eyeGeo = new THREE.BoxGeometry(0.056, 0.04, 0.02);
const eyeMats = {};
function addEyes(m, color, x, y, z) {
  const mat = eyeMats[color] || (eyeMats[color] = new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  for (const sx of [1, -1]) { const e = new THREE.Mesh(eyeGeo, mat); e.position.set(sx * x, y, z + 0.008); m.head.add(e); }
  return m;
}

export function wolfModel() {
  const c = 0x7d7f87, cd = 0x5d5f66, cl = 0xc4c5c9;
  return addEyes(quadruped({
    legLen: 0.48, bodyH: 0.42, bodyL: 1.0, legX: 0.15, headY: 0.18,
    bodyFn: lp => {
      lp.add(G.taper(0.3, 0.85, 0.38, 0.95, 0.4), c, { p: [0, -0.2, 0] });
      lp.add(G.box(0.3, 0.12, 0.9), cd, { p: [0, 0.2, 0] });
      lp.add(G.box(0.26, 0.1, 0.6), cl, { p: [0, -0.2, 0.1] });
      lp.add(G.ico(0.26, 0), c, { p: [0, 0.05, 0.38], s: [1, 1.1, 1], jitter: 0.03 });
    },
    headFn: lp => {
      lp.add(G.box(0.3, 0.28, 0.3), c, { p: [0, 0.08, 0.12] });
      lp.add(G.taper(0.2, 0.18, 0.12, 0.1, 0.26), cl, { p: [0, 0.0, 0.26], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.08, 0.06, 0.06), 0x222222, { p: [0, 0.03, 0.53] });
      lp.add(G.cone(0.07, 0.2, 4), cd, { p: [0.1, 0.3, 0.06] });
      lp.add(G.cone(0.07, 0.2, 4), cd, { p: [-0.1, 0.3, 0.06] });
      lp.add(G.box(0.05, 0.035, 0.02), 0xffd02a, { p: [0.08, 0.13, 0.275] });
      lp.add(G.box(0.05, 0.035, 0.02), 0xffd02a, { p: [-0.08, 0.13, 0.275] });
      lp.add(G.box(0.18, 0.04, 0.16), 0xe8e8e8, { p: [0, -0.05, 0.36] });
    },
    legFn: (lp, f) => {
      lp.add(G.taper(0.1, 0.12, 0.13, 0.15, 0.3), c, { p: [0, -0.3, 0] });
      lp.add(G.cyl(0.045, 0.05, 0.22, 5), cd, { p: [0, -0.36, 0] });
      lp.add(G.box(0.09, 0.05, 0.12), 0x3d3d42, { p: [0, -0.47, 0.03] });
    },
    tailY: 0.12,
    tailFn: lp => lp.add(G.taper(0.07, 0.07, 0.15, 0.15, 0.5), c, { p: [0, 0, 0], r: [-2.3, 0, 0] }),
  }), 0xffe040, 0.08, 0.13, 0.275);
}

export function boarModel() {
  const c = 0x5e4232, cd = 0x3e2c22, cl = 0x8a6a52;
  return addEyes(quadruped({
    legLen: 0.32, bodyH: 0.55, bodyL: 1.05, legX: 0.18, headY: 0.0,
    bodyFn: lp => {
      lp.add(G.ico(0.5, 0), c, { s: [0.85, 0.85, 1.25], jitter: 0.06 });
      // bristle ridge
      for (let i = 0; i < 6; i++) lp.add(G.cone(0.06, 0.22, 3), cd, { p: [0, 0.42 - Math.abs(i - 2.5) * 0.03, -0.45 + i * 0.18], r: [-0.4, 0, 0] });
    },
    headFn: lp => {
      lp.add(G.taper(0.42, 0.4, 0.3, 0.26, 0.42), c, { p: [0, 0.0, 0.0], r: [Math.PI / 2, 0, 0] });
      lp.add(G.cyl(0.12, 0.12, 0.08, 6), cl, { p: [0, -0.02, 0.45], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.03, 0.03, 0.02), 0x2a1a12, { p: [0.04, -0.02, 0.5] });
      lp.add(G.box(0.03, 0.03, 0.02), 0x2a1a12, { p: [-0.04, -0.02, 0.5] });
      lp.add(G.cone(0.03, 0.16, 4), 0xf4ecdc, { p: [0.12, -0.04, 0.38], r: [-0.5, 0, -0.4] });
      lp.add(G.cone(0.03, 0.16, 4), 0xf4ecdc, { p: [-0.12, -0.04, 0.38], r: [-0.5, 0, 0.4] });
      lp.add(G.box(0.04, 0.035, 0.02), 0xff3a2a, { p: [0.11, 0.1, 0.27] });
      lp.add(G.box(0.04, 0.035, 0.02), 0xff3a2a, { p: [-0.11, 0.1, 0.27] });
      lp.add(G.cone(0.07, 0.14, 3), cd, { p: [0.13, 0.22, 0.05], r: [0, 0, -0.4] });
      lp.add(G.cone(0.07, 0.14, 3), cd, { p: [-0.13, 0.22, 0.05], r: [0, 0, 0.4] });
    },
    legFn: lp => {
      lp.add(G.cyl(0.07, 0.06, 0.3, 5), c, { p: [0, -0.15, 0] });
      lp.add(G.box(0.1, 0.06, 0.1), 0x2a1a12, { p: [0, -0.3, 0.01] });
    },
    tailY: 0.2,
    tailFn: lp => lp.add(G.cyl(0.02, 0.025, 0.25, 4), cd, { p: [0, -0.1, -0.04], r: [0.4, 0, 0] }),
  }), 0xff5a30, 0.11, 0.1, 0.27);
}

export function dogModel() {
  const c = 0xc48a50, cd = 0x8f5d32, cl = 0xf2e6d0;
  const m = quadruped({
    legLen: 0.32, bodyH: 0.3, bodyL: 0.7, legX: 0.1, headY: 0.14,
    bodyFn: lp => {
      lp.add(G.taper(0.22, 0.6, 0.26, 0.68, 0.28), c, { p: [0, -0.14, 0] });
      lp.add(G.box(0.2, 0.12, 0.3), cl, { p: [0, -0.06, 0.25] });
    },
    headFn: lp => {
      lp.add(G.box(0.24, 0.22, 0.22), c, { p: [0, 0.08, 0.08] });
      lp.add(G.taper(0.14, 0.12, 0.1, 0.08, 0.16), cl, { p: [0, 0.02, 0.18], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.06, 0.05, 0.04), 0x222222, { p: [0, 0.05, 0.35] });
      lp.add(G.box(0.07, 0.17, 0.04), cd, { p: [0.13, 0.08, 0.06], r: [0, 0, 0.25] });
      lp.add(G.box(0.07, 0.17, 0.04), cd, { p: [-0.13, 0.08, 0.06], r: [0, 0, -0.25] });
      lp.add(G.box(0.035, 0.035, 0.02), 0x1d1a18, { p: [0.06, 0.12, 0.195] });
      lp.add(G.box(0.035, 0.035, 0.02), 0x1d1a18, { p: [-0.06, 0.12, 0.195] });
      lp.add(G.box(0.06, 0.02, 0.06), 0xe86a7a, { p: [0, -0.04, 0.26] });
    },
    legFn: lp => {
      lp.add(G.cyl(0.045, 0.04, 0.3, 5), c, { p: [0, -0.15, 0] });
      lp.add(G.box(0.07, 0.04, 0.09), cl, { p: [0, -0.31, 0.02] });
    },
    tailY: 0.08,
    tailFn: lp => lp.add(G.cyl(0.025, 0.04, 0.3, 5), c, { p: [0, 0.1, -0.08], r: [-0.7, 0, 0] }),
  });
  // collar (shown when tamed)
  const collar = mesh(lp => {
    lp.add(G.cyl(0.13, 0.13, 0.05, 8), 0xd9443a, { p: [0, 0, 0] });
    lp.add(G.ico(0.03, 0), 0xffd34a, { p: [0, -0.06, 0.12] });
  });
  collar.position.set(0, 0.1, 0.33);
  collar.rotation.x = 0.9;
  collar.visible = false;
  m.body.add(collar);
  m.collar = collar;
  return m;
}

export function goatModel() {
  const c = 0xece6d8, cd = 0xcfc6b2, horn = 0x8a7f72;
  return quadruped({
    legLen: 0.45, bodyH: 0.38, bodyL: 0.85, legX: 0.13, headY: 0.26,
    bodyFn: lp => {
      lp.add(G.taper(0.3, 0.75, 0.36, 0.82, 0.36), c, { p: [0, -0.18, 0], jitter: 0.03 });
      lp.add(G.box(0.3, 0.12, 0.5), cd, { p: [0, -0.18, 0] });
    },
    headFn: lp => {
      lp.add(G.taper(0.2, 0.2, 0.14, 0.12, 0.32), c, { p: [0, 0.05, 0.02], r: [Math.PI / 2 + 0.5, 0, 0] });
      lp.add(G.box(0.03, 0.03, 0.02), 0x1d1a18, { p: [0.08, 0.14, 0.12] });
      lp.add(G.box(0.03, 0.03, 0.02), 0x1d1a18, { p: [-0.08, 0.14, 0.12] });
      lp.add(G.cone(0.04, 0.32, 4), horn, { p: [0.07, 0.3, -0.06], r: [-0.7, 0, -0.2] });
      lp.add(G.cone(0.04, 0.32, 4), horn, { p: [-0.07, 0.3, -0.06], r: [-0.7, 0, 0.2] });
      lp.add(G.box(0.16, 0.05, 0.08), cd, { p: [0.14, 0.17, 0.0], r: [0, 0, -0.5] });
      lp.add(G.box(0.16, 0.05, 0.08), cd, { p: [-0.14, 0.17, 0.0], r: [0, 0, 0.5] });
      lp.add(G.cone(0.04, 0.14, 4), 0xbfb59f, { p: [0, -0.18, 0.18], r: [Math.PI, 0, 0] });
    },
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
    legLen: 0.1, bodyH: 0.24, bodyL: 0.34, legX: 0.07, headY: 0.12,
    bodyFn: lp => {
      lp.add(G.ico(0.17, 0), color, { s: [0.85, 0.85, 1.15], jitter: 0.02 });
      lp.add(G.ico(0.07, 0), 0xffffff, { p: [0, 0.04, -0.19] });
    },
    headFn: lp => {
      lp.add(G.ico(0.11, 0), color, { p: [0, 0.03, 0.04], s: [0.9, 0.9, 1.05] });
      lp.add(G.box(0.05, 0.22, 0.025), color, { p: [0.04, 0.22, -0.02], r: [-0.2, 0, -0.12] });
      lp.add(G.box(0.05, 0.22, 0.025), color, { p: [-0.04, 0.22, -0.02], r: [-0.2, 0, 0.12] });
      lp.add(G.box(0.025, 0.15, 0.01), 0xf0b0b8, { p: [0.04, 0.22, -0.0], r: [-0.2, 0, -0.12] });
      lp.add(G.box(0.025, 0.15, 0.01), 0xf0b0b8, { p: [-0.04, 0.22, -0.0], r: [-0.2, 0, 0.12] });
      lp.add(G.box(0.025, 0.03, 0.02), 0x1d1a18, { p: [0.055, 0.06, 0.12] });
      lp.add(G.box(0.025, 0.03, 0.02), 0x1d1a18, { p: [-0.055, 0.06, 0.12] });
      lp.add(G.box(0.03, 0.02, 0.02), 0xf08a9a, { p: [0, 0.0, 0.15] });
    },
    legFn: (lp, f) => {
      if (f) lp.add(G.box(0.04, 0.12, 0.05), cd, { p: [0, -0.04, 0.02] });
      else lp.add(G.box(0.05, 0.08, 0.14), cd, { p: [0, -0.06, 0.03] });
    },
  });
  return m;
}
