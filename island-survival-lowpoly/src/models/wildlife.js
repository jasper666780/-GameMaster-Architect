// Low-poly models for the wildlife ecosystem: the rare land animals (variants
// of the island animals) and the creatures of the sea: the shark, the sea
// turtle and the whale. All face +Z.
import * as THREE from 'three';
import { G } from '../core/lowpoly.js';
import { mesh, pivot, wolfModel, goatModel, rabbitModel } from './animals.js';

const glow = {};
function glowMat(color) { return glow[color] || (glow[color] = new THREE.MeshBasicMaterial({ color, toneMapped: false })); }

// lighten / tint the vertex colours of a model built for one animal (its
// geometry is its own, so this does not touch other animals)
function tint(root, color, k) {
  const c = new THREE.Color(color), tmp = new THREE.Color();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.color || o.geometry.userData.shared) return;
    const a = o.geometry.attributes.color;
    for (let i = 0; i < a.count; i++) { tmp.setRGB(a.getX(i), a.getY(i), a.getZ(i)).lerp(c, k); a.setXYZ(i, tmp.r, tmp.g, tmp.b); }
    a.needsUpdate = true;
  });
}
function recolorEyes(m, color) {
  m.head.traverse(o => { if (o.isMesh && o.geometry.userData.shared) o.material = glowMat(color); });
}

// a white wolf with pale blue eyes that hunts on a few rare nights
export function ghostWolfModel() {
  const m = wolfModel();
  tint(m.root, 0xf2f6ff, 0.78);
  recolorEyes(m, 0x9fe8ff);
  return m;
}

// the golden hare: a shy, gleaming hare seen on rare mornings
export function goldenHareModel() {
  const m = rabbitModel(0xe9b93a);
  const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), glowMat(0xfff1a0));
  s.position.set(0, 0.42, 0); m.body.add(s); m.spark = s;
  return m;
}

// the Elder Ram: a big old ram with heavy curled horns and a long beard
export function elderRamModel() {
  const m = goatModel();
  tint(m.root, 0xf8f6f0, 0.35);
  const horn = 0x6f6458;
  m.head.add(mesh(lp => {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const a = i * 0.75;
        lp.add(G.ico(0.075 - i * 0.006, 0), horn, { p: [s * (0.12 + Math.sin(a) * 0.1), 0.2 + Math.cos(a) * 0.1, 0.02 - Math.sin(a) * 0.05 - i * 0.02] });
      }
    }
    lp.add(G.cone(0.06, 0.24, 4), 0xdcd6c8, { p: [0, -0.2, 0.2], r: [Math.PI, 0, 0] });
  }, 77));
  return m;
}

// Shark: grey back, white belly, a tall dorsal fin that cuts the surface.
export function sharkModel() {
  const root = new THREE.Group();
  const grey = 0x5d6b78, dark = 0x45515c, belly = 0xdfe4e6;
  const body = pivot(root, 0, 0, 0);
  body.add(mesh(lp => {
    lp.add(G.ico(0.5, 1), grey, { s: [0.62, 0.55, 2.2], jitter: 0.03 });
    lp.add(G.ico(0.46, 1), belly, { p: [0, -0.07, 0.05], s: [0.6, 0.42, 2.0] });
    lp.add(G.cone(0.26, 0.6, 5), grey, { p: [0, 0.0, 1.2], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.8] });
    for (const s of [-1, 1]) lp.add(G.box(0.6, 0.04, 0.3), dark, { p: [s * 0.4, -0.12, 0.35], r: [0, s * 0.5, s * -0.3] });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) lp.add(G.box(0.01, 0.1, 0.02), dark, { p: [s * 0.27, 0.02, 0.7 - i * 0.07] });
  }, 91));
  const fin = pivot(body, 0, 0.22, 0.05);
  fin.add(mesh(lp => lp.add(G.taper(0.06, 0.5, 0.02, 0.12, 0.62, -0.22), dark), 92));
  const tail = pivot(body, 0, 0, -1.05);
  tail.add(mesh(lp => {
    lp.add(G.box(0.12, 0.2, 0.5), grey, { p: [0, 0, -0.2] });
    lp.add(G.taper(0.06, 0.26, 0.02, 0.1, 0.7, -0.3), dark, { p: [0, 0.02, -0.4] });
    lp.add(G.taper(0.06, 0.22, 0.02, 0.08, 0.45, -0.15), dark, { p: [0, 0.02, -0.4], r: [Math.PI, 0, 0] });
  }, 93));
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), glowMat(0x10161c));
  eyes.position.set(0, 0.06, 0.95); body.add(eyes);
  return { root, body, fin, tail };
}

// Sea turtle: a domed shell, a beaked head and four paddle flippers.
export function turtleModel() {
  const root = new THREE.Group();
  const shell = 0x6b5a32, shell2 = 0x8a7442, skin = 0x7d8a6a, belly = 0xd8cfa0;
  const body = pivot(root, 0, 0.18, 0);
  body.add(mesh(lp => {
    lp.add(G.dode(0.5, 0), shell, { s: [1, 0.42, 1.2], jitter: 0.03 });
    for (let i = 0; i < 5; i++) lp.add(G.box(0.18, 0.04, 0.18), shell2, { p: [(i % 2 ? 0.16 : -0.16) * (i === 4 ? 0 : 1), 0.2, -0.3 + i * 0.15] });
    lp.add(G.box(0.62, 0.08, 0.86), belly, { p: [0, -0.15, 0] });
  }, 95));
  const head = pivot(body, 0, 0.02, 0.62);
  head.add(mesh(lp => { lp.add(G.ico(0.15, 0), skin, { s: [0.9, 0.8, 1.3], p: [0, 0, 0.08] }); lp.add(G.cone(0.05, 0.1, 4), 0x3a3a2a, { p: [0, -0.02, 0.24], r: [Math.PI / 2, 0, 0] }); }, 96));
  const flippers = [];
  for (const [x, z, f] of [[0.42, 0.32, 1], [-0.42, 0.32, 1], [0.34, -0.42, 0], [-0.34, -0.42, 0]]) {
    const p = pivot(body, x, -0.08, z);
    p.add(mesh(lp => lp.add(G.box(f ? 0.55 : 0.32, 0.05, f ? 0.2 : 0.18), skin, { p: [Math.sign(x) * (f ? 0.24 : 0.14), 0, 0], r: [0, Math.sign(x) * (f ? -0.4 : 0.3), 0] }), 97));
    flippers.push(p);
  }
  return { root, body, head, flippers };
}

// Whale: a long dark body with a pale throat and broad tail flukes.
export function whaleModel() {
  const root = new THREE.Group();
  const dark = 0x2f3d4c, pale = 0xbfc8cc;
  const body = pivot(root, 0, 0, 0);
  body.add(mesh(lp => {
    lp.add(G.ico(1, 1), dark, { s: [1.7, 1.5, 6.2], jitter: 0.12 });
    lp.add(G.ico(1, 1), pale, { p: [0, -0.55, 1.6], s: [1.4, 0.9, 3.6] });
    for (let i = 0; i < 6; i++) lp.add(G.box(1.8, 0.05, 0.06), 0x9aa5aa, { p: [0, -1.25, 3.4 - i * 0.45] });
    for (const s of [-1, 1]) lp.add(G.box(2.6, 0.12, 0.8), dark, { p: [s * 2.2, -0.6, 2.4], r: [0, s * 0.4, s * -0.35] });
    lp.add(G.taper(0.25, 0.6, 0.05, 0.3, 0.5, -0.2), dark, { p: [0, 1.35, -2.4] });
  }, 98));
  const tail = pivot(body, 0, 0, -5.8);
  tail.add(mesh(lp => { lp.add(G.box(0.7, 0.6, 2.0), dark, { p: [0, 0, -0.6] }); lp.add(G.box(4.2, 0.14, 1.3), dark, { p: [0, 0, -1.8], jitter: 0.1 }); }, 99));
  return { root, body, tail };
}

export const RARE_LAND_MODELS = { ghost_wolf: ghostWolfModel, golden_hare: goldenHareModel, elder_ram: elderRamModel };
