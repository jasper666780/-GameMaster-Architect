// Low-poly buildings and street furniture for Port Haven. Every building is
// modelled with its door facing +Z, width along X and depth along Z; the city
// builder rotates it to face its street.
import * as THREE from 'three';
import { LP, G } from '../core/lowpoly.js';

const STONE = 0x9a9286, TRIM = 0xf2ead8, DOOR = 0x6a4426, GLASS = 0x8fc8e0, FRAME = 0xe8e0cc;

function windows(lp, w, d, floors, h, opts = {}) {
  const fh = h / floors;
  for (let f = 0; f < floors; f++) {
    const y = 0.3 + f * fh + fh * 0.55;
    // front (skip the door on the ground floor)
    const nf = Math.max(1, Math.floor(w / 2.4));
    for (let i = 0; i < nf; i++) {
      const x = -w / 2 + (i + 0.5) * (w / nf);
      if (f === 0 && Math.abs(x) < 1.3) continue;
      lp.add(G.box(1.0, 1.15, 0.08), GLASS, { p: [x, y, d / 2 + 0.03] });
      lp.add(G.box(1.2, 0.12, 0.14), opts.frame || FRAME, { p: [x, y - 0.65, d / 2 + 0.06] });
      if (opts.shutters) for (const s of [-1, 1]) lp.add(G.box(0.32, 1.15, 0.06), opts.shutters, { p: [x + s * 0.68, y, d / 2 + 0.06] });
    }
    // sides
    const ns = Math.max(1, Math.floor(d / 2.6));
    for (let i = 0; i < ns; i++) {
      const z = -d / 2 + (i + 0.5) * (d / ns);
      for (const s of [-1, 1]) lp.add(G.box(0.08, 1.1, 0.95), GLASS, { p: [s * (w / 2 + 0.03), y, z] });
    }
  }
}

// walls, trims, roof and door: the common shell of every building
function shell(lp, o) {
  const { w, d, h, wall, roof, trim = TRIM, floors = 1, roofStyle = 'gable', roofH = 1.8, door = DOOR, doorW = 1.3 } = o;
  lp.add(G.box(w + 0.4, 0.3, d + 0.4), STONE, { p: [0, 0.15, 0] });
  lp.add(G.box(w, h, d), wall, { p: [0, 0.3 + h / 2, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lp.add(G.box(0.26, h, 0.26), trim, { p: [sx * w / 2, 0.3 + h / 2, sz * d / 2] });
  for (let f = 1; f < floors; f++) lp.add(G.box(w + 0.12, 0.14, d + 0.12), trim, { p: [0, 0.3 + f * h / floors, 0] });
  lp.add(G.box(w + 0.3, 0.22, d + 0.3), trim, { p: [0, 0.3 + h, 0] });
  const top = 0.3 + h + 0.1;
  if (roofStyle === 'gable') lp.add(G.taper(w + 1.0, d + 0.9, 0.1, d + 0.9, roofH), roof, { p: [0, top, 0] });
  else if (roofStyle === 'hip') lp.add(G.taper(w + 1.0, d + 1.0, w * 0.35, 0.3, roofH), roof, { p: [0, top, 0] });
  else {
    lp.add(G.box(w + 0.3, 0.25, d + 0.3), roof, { p: [0, top, 0] });
    lp.add(G.box(w + 0.3, 0.5, 0.2), trim, { p: [0, top + 0.3, d / 2 + 0.05] });
    lp.add(G.box(w + 0.3, 0.5, 0.2), trim, { p: [0, top + 0.3, -d / 2 - 0.05] });
  }
  lp.add(G.box(doorW, 2.2, 0.12), door, { p: [0, 0.3 + 1.1, d / 2 + 0.05] });
  lp.add(G.box(doorW + 0.3, 0.18, 0.22), trim, { p: [0, 0.3 + 2.3, d / 2 + 0.07] });
  lp.add(G.box(0.08, 0.08, 0.08), 0xf0c860, { p: [doorW * 0.32, 0.3 + 1.1, d / 2 + 0.13] });
  lp.add(G.box(doorW + 0.8, 0.12, 0.9), STONE, { p: [0, 0.36, d / 2 + 0.55] });
  return top;
}

// a hanging sign board beside the door with a simple pictogram
function sign(lp, w, d, h, board, pict) {
  const x = Math.min(w / 2 - 0.6, 2.0), y = 0.3 + Math.min(h, 3) - 0.4, z = d / 2 + 0.6;
  lp.add(G.box(0.08, 0.08, 1.0), 0x3a2a1a, { p: [x, y + 0.5, d / 2 + 0.5] });
  lp.add(G.box(0.9, 0.7, 0.08), board, { p: [x, y, z] });
  pict(lp, x, y, z + 0.06);
}
const P = {
  bag: (lp, x, y, z) => { lp.add(G.box(0.4, 0.34, 0.05), 0xe8c070, { p: [x, y - 0.05, z] }); lp.add(G.box(0.24, 0.05, 0.05), 0x8a5a2a, { p: [x, y + 0.16, z] }); },
  bowl: (lp, x, y, z) => { lp.add(G.cyl(0.26, 0.15, 0.18, 8), 0xf0ead0, { p: [x, y - 0.05, z], r: [Math.PI / 2, 0, 0], s: [1, 0.3, 1] }); lp.add(G.box(0.05, 0.3, 0.05), 0xc0c0c0, { p: [x + 0.2, y + 0.1, z], r: [0, 0, 0.5] }); },
  cross: (lp, x, y, z) => { lp.add(G.box(0.46, 0.14, 0.05), 0xe0302a, { p: [x, y, z] }); lp.add(G.box(0.14, 0.46, 0.05), 0xe0302a, { p: [x, y, z] }); },
  gear: (lp, x, y, z) => { lp.add(G.cyl(0.22, 0.22, 0.05, 8), 0xd0d4da, { p: [x, y, z], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 4; i++) lp.add(G.box(0.56, 0.09, 0.05), 0xd0d4da, { p: [x, y, z], r: [0, 0, i * Math.PI / 4] }); lp.add(G.cyl(0.08, 0.08, 0.06, 6), 0x3a3a40, { p: [x, y, z + 0.01], r: [Math.PI / 2, 0, 0] }); },
  anchor: (lp, x, y, z) => { lp.add(G.box(0.08, 0.46, 0.05), 0xf0c860, { p: [x, y, z] }); lp.add(G.box(0.36, 0.08, 0.05), 0xf0c860, { p: [x, y - 0.2, z] }); lp.add(G.box(0.22, 0.06, 0.05), 0xf0c860, { p: [x, y + 0.14, z] }); },
  flask: (lp, x, y, z) => { lp.add(G.cone(0.22, 0.34, 6), 0x7ad8a0, { p: [x, y - 0.06, z] }); lp.add(G.box(0.08, 0.18, 0.05), 0xe8f0f0, { p: [x, y + 0.18, z] }); },
  hammer: (lp, x, y, z) => { lp.add(G.box(0.07, 0.46, 0.05), 0xa0703a, { p: [x, y - 0.04, z], r: [0, 0, 0.6] }); lp.add(G.box(0.3, 0.12, 0.06), 0x8a8f96, { p: [x + 0.12, y + 0.14, z], r: [0, 0, 0.6] }); },
  leaf: (lp, x, y, z) => { lp.add(G.octa(0.24), 0x66c25a, { p: [x, y, z], s: [1, 1.3, 0.2] }); },
};

function awning(lp, w, d, colA, colB, y = 2.75) {
  const n = Math.max(4, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) {
    lp.add(G.box(w / n, 0.08, 1.5), i % 2 ? colA : colB, { p: [-w / 2 + (i + 0.5) * (w / n), y + 0.3, d / 2 + 0.75], r: [0.32, 0, 0] });
  }
}
function crate(lp, x, z, s = 0.7, y = 0) {
  lp.add(G.box(s, s, s), 0xa8763e, { p: [x, y + s / 2, z] });
  lp.add(G.box(s + 0.04, 0.08, s + 0.04), 0x7a5228, { p: [x, y + s * 0.85, z] });
}
function barrel(lp, x, z) { lp.add(G.cyl(0.34, 0.34, 0.9, 8), 0x8a5a30, { p: [x, 0.45, z] }); lp.add(G.cyl(0.36, 0.36, 0.08, 8), 0x4a4a50, { p: [x, 0.7, z] }); }

export function buildingGeometry(type, w, d, seed = 1) {
  const lp = new LP(900 + seed);
  const pal = HOUSE_PAL[seed % HOUSE_PAL.length];
  switch (type) {
    case 'store': {
      shell(lp, { w, d, h: 3.4, wall: 0xf3dfb0, roof: 0xb5543a, roofH: 2.0 });
      windows(lp, w, d, 1, 3.4, { shutters: 0x3f8a6a });
      awning(lp, w * 0.85, d, 0xe8402a, 0xfaf6ea);
      sign(lp, w, d, 3.4, 0x3a5a4a, P.bag);
      crate(lp, -w / 2 + 0.6, d / 2 + 1.4); crate(lp, -w / 2 + 1.4, d / 2 + 1.5, 0.55); barrel(lp, w / 2 - 0.7, d / 2 + 1.3);
      break;
    }
    case 'inn': {
      shell(lp, { w, d, h: 5.6, floors: 2, wall: 0xe8c89a, roof: 0x3a6a8a, roofH: 2.2 });
      windows(lp, w, d, 2, 5.6, { shutters: 0xb8402a });
      lp.add(G.box(w * 0.7, 0.16, 1.3), 0x8a5a30, { p: [0, 3.1, d / 2 + 0.65] }); // balcony
      for (let i = 0; i < 7; i++) lp.add(G.box(0.07, 0.8, 0.07), 0x6a4426, { p: [-w * 0.35 + i * w * 0.7 / 6, 3.55, d / 2 + 1.25] });
      lp.add(G.box(w * 0.7, 0.08, 0.08), 0x6a4426, { p: [0, 3.95, d / 2 + 1.25] });
      sign(lp, w, d, 3.0, 0x2a3a5a, P.bowl);
      for (const x of [-3.2, 3.2]) { // outdoor tables with parasols
        lp.add(G.cyl(0.6, 0.6, 0.08, 8), 0xf0e8d8, { p: [x, 1.05, d / 2 + 3.2] });
        lp.add(G.cyl(0.06, 0.06, 1.0, 5), 0x5a5a60, { p: [x, 0.55, d / 2 + 3.2] });
        lp.add(G.cyl(0.04, 0.04, 2.4, 5), 0x5a5a60, { p: [x, 1.4, d / 2 + 3.2] });
        lp.add(G.cone(1.4, 0.6, 8), x < 0 ? 0xe8402a : 0x2f9bb8, { p: [x, 2.5, d / 2 + 3.2] });
        for (const s of [-1, 1]) lp.add(G.box(0.45, 0.5, 0.45), 0x8a5a30, { p: [x + s * 0.95, 0.25, d / 2 + 3.2] });
      }
      break;
    }
    case 'clinic': {
      shell(lp, { w, d, h: 3.6, wall: 0xfafaf4, roof: 0x7a8a94, roofStyle: 'flat' });
      windows(lp, w, d, 1, 3.6, { frame: 0xd0d8dc });
      lp.add(G.box(1.3, 1.3, 0.12), 0xffffff, { p: [0, 4.4, d / 2 + 0.1] });
      P.cross(lp, 0, 4.4, d / 2 + 0.17);
      sign(lp, w, d, 3.6, 0xffffff, P.cross);
      lp.add(G.box(0.5, 0.45, 1.6), 0x6a8a9a, { p: [-w / 2 + 1, 0.55, d / 2 + 1.5] }); // bench
      break;
    }
    case 'market': {
      // three open stalls with striped canopies
      const cols = [[0xe8402a, 0xfaf6ea], [0x3f9a4a, 0xfaf6ea], [0xf0a020, 0xfaf6ea]];
      const sw = w / 3;
      for (let i = 0; i < 3; i++) {
        const x = -w / 2 + sw * (i + 0.5);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) lp.add(G.box(0.12, 2.5, 0.12), 0x7a5232, { p: [x + sx * (sw / 2 - 0.3), 1.25, sz * (d / 2 - 0.3)] });
        lp.add(G.box(sw - 0.6, 0.9, 1.1), 0x9a6a3a, { p: [x, 0.45, d / 2 - 0.8] });
        const n = 4;
        for (let k = 0; k < n; k++) lp.add(G.box((sw - 0.6) / n, 0.08, d - 0.2), cols[i][k % 2], { p: [x - (sw - 0.6) / 2 + (k + 0.5) * (sw - 0.6) / n, 2.65, 0], r: [0.12, 0, 0] });
        // produce on the counter
        const prod = [[0xe8402a, 0xf08a20, 0xf0d040], [0x5aa83a, 0x8bc34a, 0xc8a060], [0xf8c030, 0xd83a2a, 0x9a5a2a]][i];
        for (let k = 0; k < 6; k++) lp.add(G.ico(0.16), prod[k % 3], { p: [x - 0.9 + k * 0.36, 1.0, d / 2 - 0.8 + (k % 2) * 0.2] });
        crate(lp, x + 0.8, -d / 2 + 0.6, 0.55);
      }
      break;
    }
    case 'hall': {
      shell(lp, { w, d, h: 6, floors: 2, wall: 0xf0e6d0, roof: 0x8a3a2a, roofStyle: 'hip', roofH: 2.2 });
      windows(lp, w, d, 2, 6, { frame: 0xd8c8a0 });
      for (let i = 0; i < 4; i++) { const x = -w / 2 + 1.2 + i * (w - 2.4) / 3; lp.add(G.cyl(0.28, 0.32, 5.6, 8), 0xfaf4e4, { p: [x, 3.1, d / 2 + 1.0] }); }
      lp.add(G.box(w, 0.4, 1.9), 0xf2ead8, { p: [0, 6.1, d / 2 + 0.9] });
      lp.add(G.taper(w, 1.9, 0.2, 1.9, 1.2), 0xf2ead8, { p: [0, 6.3, d / 2 + 0.9] });
      lp.add(G.box(w + 1, 0.3, 2.6), STONE, { p: [0, 0.15, d / 2 + 1.1] });
      // clock tower
      lp.add(G.box(2.4, 3.2, 2.4), 0xf0e6d0, { p: [0, 9.3, 0] });
      lp.add(G.cyl(0.8, 0.8, 0.1, 12), 0xffffff, { p: [0, 9.6, 1.23], r: [Math.PI / 2, 0, 0] });
      lp.add(G.box(0.06, 0.55, 0.05), 0x2a2a2a, { p: [0, 9.75, 1.3] });
      lp.add(G.box(0.4, 0.06, 0.05), 0x2a2a2a, { p: [0.15, 9.6, 1.3] });
      lp.add(G.cone(1.9, 2.4, 4), 0x8a3a2a, { p: [0, 12.1, 0], r: [0, Math.PI / 4, 0] });
      lp.add(G.cyl(0.04, 0.04, 2.2, 4), 0x5a5a60, { p: [0, 14.3, 0] });
      lp.add(G.box(0.9, 0.55, 0.04), 0x2f6f9a, { p: [0.48, 15.0, 0] });
      break;
    }
    case 'institute': {
      shell(lp, { w, d, h: 4.4, wall: 0xd8e0e4, roof: 0x5a6a74, roofStyle: 'flat' });
      windows(lp, w, d, 1, 4.4, { frame: 0xb0bcc4 });
      lp.add(G.cyl(2.0, 2.0, 1.0, 10), 0xc8d0d4, { p: [-w / 4, 5.4, -0.5] });
      lp.add(G.sphere(2.0, 10, 6), 0xe8eef2, { p: [-w / 4, 5.9, -0.5], s: [1, 0.85, 1] });
      lp.add(G.box(0.7, 2.4, 0.5), 0x3a4a5a, { p: [-w / 4 + 0.6, 6.8, -0.3], r: [0.6, 0, 0.3] });
      lp.add(G.cyl(0.05, 0.05, 3.4, 4), 0x8a8f96, { p: [w / 3, 6.5, -d / 4] });
      lp.add(G.ico(0.22), 0xe03a2a, { p: [w / 3, 8.2, -d / 4] });
      sign(lp, w, d, 3.6, 0x2a4a5a, P.flask);
      break;
    }
    case 'guild': {
      shell(lp, { w, d, h: 4.6, wall: 0xc89a6a, roof: 0x5a4a3a, roofH: 2.4, door: 0x5a3a20, doorW: 2.8 });
      windows(lp, w, d, 1, 4.6, { shutters: 0x5a4a3a });
      sign(lp, w, d, 3.4, 0x5a3a20, P.hammer);
      // scaffolding and stacked materials
      for (const x of [w / 2 + 0.6]) for (const z of [-d / 2 + 0.5, d / 2 - 0.5]) lp.add(G.box(0.12, 4.4, 0.12), 0xa07a4a, { p: [x, 2.2, z] });
      for (const y of [1.6, 3.2]) lp.add(G.box(0.9, 0.1, d - 0.6), 0xb88a5a, { p: [w / 2 + 0.6, y, 0] });
      for (let i = 0; i < 4; i++) lp.add(G.box(2.2, 0.14, 0.4), 0xc8935a, { p: [-w / 2 + 1.4, 0.1 + i * 0.15, d / 2 + 2.0 + (i % 2) * 0.1] });
      for (let i = 0; i < 6; i++) lp.add(G.box(0.5, 0.25, 0.25), 0xb5543a, { p: [w / 2 - 1.8 + (i % 3) * 0.52, 0.13 + Math.floor(i / 3) * 0.26, d / 2 + 1.9] });
      break;
    }
    case 'harbour': {
      shell(lp, { w, d, h: 3.6, wall: 0x6a9ac0, roof: 0xf2ead8, roofH: 1.6 });
      windows(lp, w, d, 1, 3.6, { shutters: 0xf2ead8 });
      sign(lp, w, d, 3.4, 0x2a3a5a, P.anchor);
      lp.add(G.cyl(0.07, 0.07, 7, 5), 0xf2ead8, { p: [w / 2 + 1.2, 3.5, d / 2 + 0.6] });
      lp.add(G.box(1.2, 0.7, 0.04), 0xe8402a, { p: [w / 2 + 1.82, 6.6, d / 2 + 0.6] });
      lp.add(G.cone(0.32, 0.45, 8), 0xd8a040, { p: [-w / 2 + 0.7, 2.6, d / 2 + 0.4], r: [Math.PI, 0, 0] });
      // the mission board by the door
      lp.add(G.box(1.8, 1.2, 0.1), 0x8a5a30, { p: [-2.4, 1.6, d / 2 + 0.25] });
      for (let i = 0; i < 4; i++) lp.add(G.box(0.36, 0.44, 0.03), 0xfaf4e0, { p: [-3.0 + i * 0.4, 1.65 + (i % 2) * 0.12, d / 2 + 0.31] });
      break;
    }
    case 'workshop': {
      shell(lp, { w, d, h: 4.2, wall: 0x9a8a7a, roof: 0x4a4e54, roofH: 1.4, door: 0x3a3e44, doorW: 3.4 });
      windows(lp, w, d, 1, 4.2, { frame: 0x6a6e74 });
      for (let i = 0; i < 6; i++) lp.add(G.box(3.4, 0.05, 0.03), 0x50545a, { p: [0, 0.6 + i * 0.32, d / 2 + 0.13] });
      sign(lp, w, d, 3.6, 0x3a3e44, P.gear);
      lp.add(G.box(0.8, 3.0, 0.8), 0x7a5a4a, { p: [w / 2 - 1, 5.6, -d / 4] });
      barrel(lp, -w / 2 + 0.6, d / 2 + 1.4); barrel(lp, -w / 2 + 1.4, d / 2 + 1.6);
      lp.add(G.cyl(0.5, 0.5, 0.35, 10), 0x2a2a2e, { p: [w / 2 - 0.6, 0.5, d / 2 + 1.5], r: [Math.PI / 2, 0, 0] }); // tyre
      break;
    }
    case 'warehouse': {
      shell(lp, { w, d, h: 4.6, wall: 0xb07a50, roof: 0x8a8f96, roofH: 1.4, door: 0x6a4426, doorW: 3.6 });
      for (let i = 0; i < 9; i++) lp.add(G.box(0.06, 4.4, 0.06), 0x8a5a38, { p: [-w / 2 + (i + 0.5) * w / 9, 2.5, d / 2 + 0.04] });
      crate(lp, -w / 2 - 0.8, 1, 0.8); crate(lp, -w / 2 - 0.8, 2.0, 0.8); crate(lp, -w / 2 - 0.8, 1.5, 0.7, 0.8);
      break;
    }
    case 'apartment': {
      shell(lp, { w, d, h: 8.4, floors: 3, wall: pal[0], roof: 0x6a6460, roofStyle: 'flat' });
      windows(lp, w, d, 3, 8.4, { shutters: pal[1] });
      for (const f of [1, 2]) { lp.add(G.box(w * 0.5, 0.12, 0.9), 0x9a9286, { p: [0, 0.3 + f * 2.8, d / 2 + 0.45] }); lp.add(G.box(w * 0.5, 0.6, 0.06), 0xe8e0cc, { p: [0, 0.6 + f * 2.8, d / 2 + 0.88] }); }
      lp.add(G.cyl(0.8, 0.8, 1.2, 8), 0x8a8f96, { p: [w / 4, 9.6, -d / 4] });
      lp.add(G.cone(0.85, 0.4, 8), 0x6a6e74, { p: [w / 4, 10.4, -d / 4] });
      break;
    }
    case 'house': {
      shell(lp, { w, d, h: 3.0, wall: pal[0], roof: pal[2], roofH: 2.0 });
      windows(lp, w, d, 1, 3.0, { shutters: pal[1] });
      lp.add(G.box(0.7, 1.8, 0.7), 0x8a7a6a, { p: [w / 4, 4.6, -d / 4] });
      for (let i = 0; i < 6; i++) lp.add(G.ico(0.35), [0x5aa83a, 0x3f8a3a][i % 2], { p: [-w / 2 + 0.6 + i * 0.5, 0.5, d / 2 + 0.6] });
      break;
    }
    case 'lighthouse': {
      lp.add(G.cyl(2.4, 2.6, 0.6, 10), STONE, { p: [0, 0.3, 0] });
      for (let i = 0; i < 5; i++) lp.add(G.cyl(1.7 - i * 0.16, 1.86 - i * 0.16, 2.4, 10), i % 2 ? 0xe03a2a : 0xfaf6ee, { p: [0, 1.8 + i * 2.4, 0] });
      lp.add(G.cyl(1.4, 1.4, 0.25, 10), 0x3a3a40, { p: [0, 13.1, 0] });
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lp.add(G.box(0.08, 1.4, 0.08), 0x3a3a40, { p: [Math.sin(a) * 0.95, 13.9, Math.cos(a) * 0.95] }); }
      lp.add(G.cone(1.3, 1.3, 10), 0xe03a2a, { p: [0, 15.2, 0] });
      lp.add(G.box(0.9, 1.9, 0.1), DOOR, { p: [0, 1.4, 1.82] });
      break;
    }
    default: shell(lp, { w, d, h: 3, wall: 0xe8d8b8, roof: 0x8a4a3a });
  }
  return lp.build();
}
const HOUSE_PAL = [[0xf3dfb0, 0x3f8a6a, 0xb5543a], [0xd8e8f0, 0x2f6f9a, 0x8a3a2a], [0xf0c8b0, 0x8a3a2a, 0x5a6a74], [0xe8f0d8, 0x5a8a3a, 0x8a5a3a], [0xfaf0e0, 0x2a4a6a, 0x3a6a8a], [0xf8d8a0, 0x6a4a8a, 0x6a4a3a]];

// the lighthouse lamp (glows at night) as its own mesh
export function lampGlowGeometry() { return new THREE.SphereGeometry(0.75, 10, 6); }

export function propsGeometry(props, yAt) {
  const lp = new LP(990);
  for (const [x, z] of props.lamps) {
    const y = yAt(x, z);
    lp.add(G.cyl(0.09, 0.13, 3.6, 6), 0x2e3238, { p: [x, y + 1.8, z] });
    lp.add(G.cyl(0.22, 0.22, 0.2, 6), 0x2e3238, { p: [x, y + 0.1, z] });
    lp.add(G.cone(0.34, 0.3, 6), 0x2e3238, { p: [x, y + 3.95, z] });
  }
  for (const [x, z, yaw] of props.benches) {
    const c = Math.cos(yaw), s = Math.sin(yaw), y = yAt(x, z);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const sp = at(0, 0); lp.add(G.box(1.8, 0.1, 0.5), 0x9a6a3a, { p: [sp[0], y + 0.5, sp[1]], r: [0, yaw, 0] });
    const bp = at(0, -0.25); lp.add(G.box(1.8, 0.45, 0.08), 0x9a6a3a, { p: [bp[0], y + 0.85, bp[1]], r: [0, yaw, 0] });
    for (const l of [-0.75, 0.75]) { const q = at(l, 0); lp.add(G.box(0.08, 0.5, 0.45), 0x3a3a40, { p: [q[0], y + 0.25, q[1]], r: [0, yaw, 0] }); }
  }
  for (const [x, z] of props.planters) {
    const y = yAt(x, z);
    lp.add(G.box(1.4, 0.6, 1.4), 0x9a9286, { p: [x, y + 0.3, z] });
    lp.add(G.box(1.2, 0.1, 1.2), 0x5a4028, { p: [x, y + 0.62, z] });
    lp.add(G.cyl(0.1, 0.14, 1.8, 5), 0x6a4a2a, { p: [x, y + 1.5, z] });
    lp.add(G.ico(0.95, 0), 0x4f9a3a, { p: [x, y + 2.7, z], jitter: 0.2 });
    lp.add(G.ico(0.7, 0), 0x66b84a, { p: [x + 0.3, y + 3.2, z - 0.2], jitter: 0.15 });
  }
  for (const [x, z] of props.crates) crate(lp, x, z, 0.75, yAt(x, z));
  return lp.build();
}
export function lampBulbGeometry(props, yAt) {
  const lp = new LP(991);
  for (const [x, z] of props.lamps) lp.add(G.ico(0.2, 0), 0xffffff, { p: [x, yAt(x, z) + 3.7, z] });
  return lp.build();
}
// the plaza fountain
export function fountainGeometry() {
  const lp = new LP(992);
  lp.add(G.cyl(3.2, 3.4, 0.7, 14), 0xb8b0a0, { p: [0, 0.35, 0] });
  lp.add(G.cyl(2.8, 2.8, 0.1, 14), 0x4ab0d0, { p: [0, 0.62, 0] });
  lp.add(G.cyl(0.4, 0.55, 1.6, 8), 0xb8b0a0, { p: [0, 1.3, 0] });
  lp.add(G.cyl(1.1, 0.8, 0.35, 10), 0xb8b0a0, { p: [0, 2.2, 0] });
  lp.add(G.cyl(0.95, 0.95, 0.06, 10), 0x6ac8e8, { p: [0, 2.36, 0] });
  lp.add(G.cone(0.35, 0.9, 8), 0xa8e0f0, { p: [0, 2.8, 0] });
  return lp.build();
}
