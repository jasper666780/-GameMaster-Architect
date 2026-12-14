// Low-poly boats: a log raft, a single-mast sailboat and a two-mast clipper.
// The deck is at y = 0 (the model is lifted to float); the bow points +Z.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';

export const BOAT_SPECS = [
  null,
  { id: 'raft', speed: 5.2, hold: 4, hp: 100, draft: 0.45, seat: [0, 0.15, -0.9], len: 4.2 },
  { id: 'sailboat', speed: 7.4, hold: 8, hp: 160, draft: 0.6, seat: [0, 0.35, -1.6], len: 6.4 },
  { id: 'clipper', speed: 9.6, hold: 12, hp: 260, draft: 0.8, seat: [0, 0.6, -2.6], len: 9.5 },
];

function sailTris(lp, x0, y0, y1, w, z, col, col2) {
  lp.tris([[x0, y0, z], [x0, y1, z], [x0 + w, y0 + 0.2, z + 0.15]], col);
  lp.tris([[x0, y0, z], [x0 + w, y0 + 0.2, z + 0.15], [x0, y1, z]], col2);
}

export function boatModel(tier, upgrades = {}) {
  const lp = new LP(800 + tier);
  const wood = 0x8b5a32, dark = 0x6a4426, light = 0xa8764a, sail = upgrades.sail ? 0xfaf6ea : 0xe8dcc0, sail2 = upgrades.sail ? 0xe8e2d4 : 0xd4c8aa;
  if (tier === 1) {
    for (let i = 0; i < 6; i++) lp.add(G.cyl(0.24, 0.24, 4.2, 7), i % 2 ? wood : light, { p: [-1.25 + i * 0.5, -0.12, 0], r: [Math.PI / 2, 0, 0], jitter: 0.02 });
    for (const z of [-1.4, 0, 1.4]) lp.add(G.box(3.2, 0.08, 0.16), dark, { p: [0, 0.14, z] });
    lp.add(G.cyl(0.06, 0.07, 3.2, 5), dark, { p: [0, 1.7, 0.4] });
    sailTris(lp, 0.05, 0.6, 3.1, 1.5, 0.4, sail, sail2);
    lp.add(G.box(0.5, 0.35, 0.5), 0x8a6a40, { p: [0.9, 0.35, -1.3] }); // supply crate
    if (upgrades.hull) for (const s of [-1.55, 1.55]) lp.add(G.cyl(0.18, 0.18, 4.0, 6), dark, { p: [s, 0.05, 0], r: [Math.PI / 2, 0, 0] });
  } else {
    const L = tier === 2 ? 6.4 : 9.5, W = tier === 2 ? 2.2 : 3.0, H = tier === 2 ? 0.9 : 1.3;
    // hull: tapered box with a pointed bow
    const hullC = tier === 2 ? 0x2f6f9a : 0x7a2a2a;
    lp.add(G.taper(W * 0.45, L * 0.6, W, L * 0.72, H), hullC, { p: [0, -H, -0.4] });
    lp.add(G.box(W, 0.12, L * 0.7), light, { p: [0, 0, -0.4] });
    // pointed bow: a four-sided cone lying forward
    lp.add(G.cone(W * 0.55, L * 0.3, 4), hullC, { p: [0, -H * 0.42, L * 0.36 - 0.4 + L * 0.15], r: [Math.PI / 2, 0, 0], s: [1, 1, H * 1.1 / (W * 0.55)] });
    lp.add(G.cone(W * 0.5, L * 0.28, 4), light, { p: [0, -0.02, L * 0.36 - 0.4 + L * 0.14], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.12] });
    lp.add(G.box(W * 1.02, 0.14, L * 0.72), 0xf0e8d8, { p: [0, -0.1, -0.4] }); // gunwale stripe
    for (const s of [-W / 2, W / 2]) lp.add(G.box(0.08, 0.35, L * 0.68), dark, { p: [s, 0.2, -0.4] });
    const masts = tier === 2 ? [0.6] : [1.6, -1.6];
    for (const z of masts) {
      const mh = tier === 2 ? 5.2 : 7.2;
      lp.add(G.cyl(0.09, 0.12, mh, 6), dark, { p: [0, mh / 2, z] });
      lp.add(G.cyl(0.05, 0.05, W * 1.4, 4), dark, { p: [0, mh * 0.85, z], r: [0, 0, Math.PI / 2] });
      lp.add(G.box(W * 1.3, mh * 0.62, 0.06), sail, { p: [0, mh * 0.52, z - 0.12], r: [0.08, 0, 0] });
      lp.add(G.box(W * 1.32, 0.08, 0.08), sail2, { p: [0, mh * 0.21, z - 0.08] });
    }
    lp.add(G.box(0.08, 0.08, 2.4), dark, { p: [0, 0.4, L * 0.52], r: [-0.25, 0, 0] }); // bowsprit
    lp.add(G.box(1.0, 0.6, 1.0), 0x8a6a40, { p: [W * 0.25, 0.35, -L * 0.42] }); // cargo
    lp.add(G.cyl(0.35, 0.35, 0.08, 8), dark, { p: [0, 0.9, -L * 0.48], r: [Math.PI / 2, 0, 0] }); // wheel
    lp.add(G.box(0.12, 0.8, 0.12), dark, { p: [0, 0.45, -L * 0.48] });
    if (tier === 3) {
      lp.add(G.box(W * 0.8, 1.1, 2.0), 0x8a5a32, { p: [0, 0.55, -L * 0.3] }); // cabin
      lp.add(G.box(W * 0.85, 0.12, 2.1), 0x5a3a22, { p: [0, 1.15, -L * 0.3] });
      lp.tris([[0, 7.6, 1.6], [0.9, 7.3, 1.6], [0, 7.0, 1.6]], 0xe04a3a);
      lp.tris([[0, 7.6, 1.6], [0, 7.0, 1.6], [0.9, 7.3, 1.6]], 0xc23a2c);
    }
    if (upgrades.berth) lp.add(G.box(0.8, 0.4, 0.7), 0xb07a48, { p: [-W * 0.25, 0.25, -L * 0.42] });
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(lp.build(), flatMaterial());
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  g.userData.hull = m;
  return g;
}
