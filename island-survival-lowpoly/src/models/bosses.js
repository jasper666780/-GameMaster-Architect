// Low-poly boss models. Each faces +Z and returns a rig the boss system
// animates: { root, body, head, jaw, legs[], arms[], claws[], tail, kind, baseY, glow[] }.
// kind: quad (four legs), bug (six legs and claws), biped, float.
import * as THREE from 'three';
import { G } from '../core/lowpoly.js';
import { mesh, pivot, quadruped, addEyes } from './animals.js';

const basic = {};
function glowMat(color) { return basic[color] || (basic[color] = new THREE.MeshBasicMaterial({ color, toneMapped: false })); }
function glowMesh(geo, color, p) { const m = new THREE.Mesh(geo, glowMat(color)); if (p) m.position.set(...p); return m; }

function quadRig(o, eye, ex, ey, ez) {
  const m = addEyes(quadruped(o), eye, ex, ey, ez);
  return { ...m, kind: 'quad', arms: [], claws: [], glow: [] };
}

export function pantherModel() {
  const c = 0x2a2730, cd = 0x18161c, cl = 0x403b48;
  return quadRig({
    seed: 201, legLen: 0.55, bodyH: 0.5, bodyL: 1.5, legX: 0.2, headY: 0.2,
    bodyFn: lp => {
      lp.add(G.box(0.5, 0.48, 1.45), c, { jitter: 0.05 });
      lp.add(G.box(0.4, 0.14, 1.3), cd, { p: [0, 0.22, 0] });
      lp.add(G.ico(0.33, 0), c, { p: [0, 0.06, 0.6], s: [1, 1.1, 1], jitter: 0.04 });
      lp.add(G.ico(0.3, 0), c, { p: [0, 0.02, -0.6] });
      // faint rosettes
      for (let i = 0; i < 6; i++) lp.add(G.box(0.1, 0.02, 0.1), cl, { p: [(i % 2 ? 0.2 : -0.2), 0.25, -0.5 + i * 0.2] });
    },
    headFn: lp => {
      lp.add(G.box(0.42, 0.34, 0.36), c, { p: [0, 0.06, 0.14], jitter: 0.02 });
      lp.add(G.box(0.26, 0.18, 0.22), cl, { p: [0, -0.02, 0.36] });
      lp.add(G.box(0.09, 0.06, 0.04), 0x0a0a0a, { p: [0, 0.05, 0.48] });
      lp.add(G.box(0.36, 0.06, 0.1), cd, { p: [0, 0.22, 0.24] });
    },
    jawY: -0.09, jawZ: 0.2,
    jawFn: lp => {
      lp.add(G.box(0.22, 0.06, 0.24), cl, { p: [0, -0.03, 0.12] });
      for (const s of [-1, 1]) lp.add(G.cone(0.03, 0.12, 3), 0xffffff, { p: [s * 0.07, 0.06, 0.2], r: [Math.PI, 0, 0] });
    },
    earX: 0.14, earY: 0.24, earZ: 0.06,
    earFn: lp => lp.add(G.cone(0.08, 0.16, 3), cd, { p: [0, 0.06, 0] }),
    legFn: (lp, f) => {
      lp.add(G.taper(0.15, 0.17, 0.19, 0.21, 0.3), c, { p: [0, -0.3, 0] });
      lp.add(G.cyl(0.06, 0.07, 0.3, 5), c, { p: [0, -0.4, f ? 0.02 : -0.02] });
      lp.add(G.box(0.15, 0.07, 0.19), cd, { p: [0, -0.55, 0.05] });
    },
    tailY: 0.15,
    tailFn: lp => { lp.add(G.cyl(0.045, 0.07, 1.1, 5), c, { p: [0, -0.15, -0.48], r: [-1.15, 0, 0] }); lp.add(G.ico(0.08, 0), cd, { p: [0, -0.38, -0.98] }); },
  }, 0xffd040, 0.12, 0.13, 0.33);
}

export function crocModel() {
  const c = 0x4a5a32, cd = 0x34401f, cb = 0xb8b888, spike = 0x7ad83a;
  return quadRig({
    seed: 211, legLen: 0.3, bodyH: 0.44, bodyL: 2.2, legX: 0.4, headY: 0.0,
    bodyFn: lp => {
      lp.add(G.box(0.85, 0.44, 2.2), c, { jitter: 0.05 });
      lp.add(G.box(0.72, 0.08, 2.0), cb, { p: [0, -0.21, 0] });
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) lp.add(G.cone(0.07, 0.2, 3), i % 2 ? spike : cd, { p: [s * 0.2, 0.3, -0.95 + i * 0.27] });
    },
    headFn: lp => {
      lp.add(G.box(0.6, 0.3, 0.5), c, { p: [0, 0.04, 0.22], jitter: 0.02 });
      lp.add(G.box(0.42, 0.18, 0.8), c, { p: [0, 0.0, 0.82] });
      lp.add(G.box(0.12, 0.06, 0.08), cd, { p: [0, 0.1, 1.18] });
      for (const s of [-1, 1]) lp.add(G.box(0.12, 0.1, 0.14), cd, { p: [s * 0.2, 0.22, 0.32] });
    },
    jawY: -0.14, jawZ: 0.1,
    jawFn: lp => {
      lp.add(G.box(0.4, 0.08, 1.0), cb, { p: [0, -0.02, 0.6] });
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) lp.add(G.cone(0.025, 0.09, 3), 0xffffff, { p: [s * 0.17, 0.06, 0.25 + i * 0.15] });
    },
    legFn: (lp, f, side) => {
      lp.add(G.box(0.2, 0.3, 0.22), c, { p: [side * 0.08, -0.12, 0] });
      lp.add(G.box(0.26, 0.06, 0.3), cd, { p: [side * 0.12, -0.27, 0.07] });
    },
    tailY: 0.0,
    tailFn: lp => {
      lp.add(G.taper(0.62, 0.38, 0.08, 0.06, 2.2), c, { r: [-Math.PI / 2, 0, 0], p: [0, -0.04, 0.05] });
      for (let i = 0; i < 6; i++) lp.add(G.cone(0.05, 0.16, 3), spike, { p: [0, 0.18 - i * 0.025, -0.2 - i * 0.32] });
    },
  }, 0xc8ff40, 0.2, 0.25, 0.32);
}

export function bearModel() {
  const c = 0xeef2f6, cd = 0xc4ced8, ice = 0x9fe8ff;
  const m = quadRig({
    seed: 221, legLen: 0.62, bodyH: 0.92, bodyL: 1.75, legX: 0.33, headY: 0.18,
    bodyFn: lp => {
      lp.add(G.box(0.95, 0.9, 1.7), c, { jitter: 0.08 });
      lp.add(G.ico(0.62, 0), c, { p: [0, 0.12, 0.48], s: [1, 1, 0.9], jitter: 0.06 }); // shoulder hump
      lp.add(G.ico(0.55, 0), cd, { p: [0, -0.06, -0.55], jitter: 0.05 });
      for (let i = 0; i < 7; i++) lp.add(G.cone(0.1, 0.42 + (i % 3) * 0.1, 4), ice, { p: [(i % 2 ? 0.16 : -0.16), 0.58, -0.6 + i * 0.2], r: [(i % 2 ? 0.2 : -0.2), 0, 0] });
    },
    headFn: lp => {
      lp.add(G.box(0.56, 0.5, 0.5), c, { p: [0, 0.05, 0.18], jitter: 0.03 });
      lp.add(G.box(0.32, 0.26, 0.3), cd, { p: [0, -0.04, 0.5] });
      lp.add(G.box(0.14, 0.09, 0.06), 0x1a1a22, { p: [0, 0.04, 0.66] });
    },
    jawY: -0.18, jawZ: 0.28,
    jawFn: lp => { lp.add(G.box(0.26, 0.06, 0.26), cd, { p: [0, -0.02, 0.16] }); for (const s of [-1, 1]) lp.add(G.cone(0.03, 0.1, 3), 0xffffff, { p: [s * 0.08, 0.05, 0.26], r: [Math.PI, 0, 0] }); },
    earX: 0.2, earY: 0.3, earZ: 0.08,
    earFn: lp => lp.add(G.ico(0.09, 0), cd, { p: [0, 0.02, 0] }),
    legFn: (lp, f) => {
      lp.add(G.taper(0.28, 0.3, 0.32, 0.34, 0.36), c, { p: [0, -0.34, 0] });
      lp.add(G.cyl(0.13, 0.15, 0.36, 6), c, { p: [0, -0.42, 0] });
      lp.add(G.box(0.28, 0.1, 0.34), cd, { p: [0, -0.6, 0.06] });
    },
    tailY: 0.2,
    tailFn: lp => lp.add(G.ico(0.12, 0), c, { p: [0, 0, -0.05] }),
  }, 0x60d0ff, 0.14, 0.16, 0.44);
  return m;
}

export function scorpionModel() {
  const c = 0xd8a850, cd = 0x9a6a2a, root = new THREE.Group();
  const body = pivot(root, 0, 0.6, 0);
  body.add(mesh(lp => {
    lp.add(G.box(0.95, 0.38, 1.35), c, { jitter: 0.04 });
    for (let i = 0; i < 4; i++) lp.add(G.box(1.0 - i * 0.05, 0.1, 0.28), cd, { p: [0, 0.22, -0.45 + i * 0.3] });
  }, 301));
  const head = pivot(body, 0, 0.02, 0.72);
  head.add(mesh(lp => { lp.add(G.box(0.62, 0.28, 0.32), c, { p: [0, 0, 0.1] }); lp.add(G.box(0.4, 0.08, 0.1), cd, { p: [0, -0.1, 0.28] }); }, 302));
  const claws = [];
  for (const s of [1, -1]) {
    const p = pivot(body, s * 0.46, 0, 0.6);
    p.add(mesh(lp => {
      lp.add(G.box(0.16, 0.14, 0.62), c, { p: [s * 0.16, 0, 0.3], r: [0, s * -0.5, 0] });
      lp.add(G.box(0.32, 0.22, 0.42), cd, { p: [s * 0.36, 0, 0.76] });
      lp.add(G.box(0.09, 0.1, 0.38), cd, { p: [s * 0.44, 0, 1.08] });
      lp.add(G.box(0.09, 0.1, 0.32), cd, { p: [s * 0.27, 0, 1.04] });
    }, 303));
    claws.push(p);
  }
  const legs = [];
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const p = pivot(body, s * 0.44, -0.05, 0.38 - i * 0.4);
    p.add(mesh(lp => {
      lp.add(G.box(0.52, 0.08, 0.08), cd, { p: [s * 0.24, 0.06, 0], r: [0, 0, s * 0.4] });
      lp.add(G.box(0.08, 0.6, 0.08), cd, { p: [s * 0.5, -0.22, 0], r: [0, 0, s * -0.25] });
    }, 304));
    legs.push(p);
  }
  const tail = pivot(body, 0, 0.12, -0.66);
  tail.add(mesh(lp => {
    const segs = [[0, 0.15, -0.25], [0, 0.52, -0.45], [0, 0.92, -0.45], [0, 1.27, -0.25], [0, 1.47, 0.1]];
    segs.forEach((q, i) => lp.add(G.dode(0.24 - i * 0.025, 0), i % 2 ? cd : c, { p: q }));
    lp.add(G.cone(0.1, 0.42, 4), 0x3a2010, { p: [0, 1.36, 0.42], r: [2.2, 0, 0] });
  }, 305));
  const sting = glowMesh(new THREE.IcosahedronGeometry(0.08, 0), 0x9aff40, [0, 1.22, 0.58]);
  tail.add(sting);
  const m = { root, body, head, jaw: null, ears: [], legs, claws, arms: [], tail, kind: 'bug', baseY: body.position.y, glow: [sting] };
  return addEyes(m, 0xff3020, 0.12, 0.1, 0.27);
}

function bipedRig(seed, { rock, dark, glow, torsoFn, headFn, eye }) {
  const root = new THREE.Group();
  const body = pivot(root, 0, 1.35, 0);
  body.add(mesh(torsoFn, seed));
  const head = pivot(body, 0, 1.45, 0.1);
  head.add(mesh(headFn, seed + 1));
  const arms = [], legs = [];
  for (const s of [1, -1]) {
    const a = pivot(body, s * 0.95, 1.1, 0);
    a.add(mesh(lp => {
      lp.add(G.dode(0.34, 0), rock, { p: [0, 0, 0], jitter: 0.08 });
      lp.add(G.box(0.36, 0.8, 0.36), dark, { p: [0, -0.55, 0], jitter: 0.06 });
      lp.add(G.dode(0.42, 0), rock, { p: [0, -1.15, 0.05], jitter: 0.1 });
    }, seed + 2));
    arms.push(a);
    const l = pivot(body, s * 0.36, 0, 0);
    l.add(mesh(lp => {
      lp.add(G.box(0.42, 0.75, 0.42), dark, { p: [0, -0.4, 0], jitter: 0.06 });
      lp.add(G.box(0.5, 0.5, 0.62), rock, { p: [0, -1.05, 0.08], jitter: 0.06 });
    }, seed + 3));
    legs.push(l);
  }
  const g = [];
  if (glow) for (const [geo, p, par] of glow) { const gm = glowMesh(geo, eye, p); (par === 'head' ? head : body).add(gm); g.push(gm); }
  return { root, body, head, jaw: null, ears: [], legs, arms, claws: [], tail: null, kind: 'biped', baseY: body.position.y, glow: g };
}

export function golemModel() {
  const rock = 0x3e3632, dark = 0x2a2420, lava = 0xff6a1a;
  return bipedRig(401, {
    rock, dark, eye: lava,
    torsoFn: lp => {
      lp.add(G.dode(0.9, 0), rock, { p: [0, 0.75, 0], s: [1.2, 1, 0.9], jitter: 0.15 });
      lp.add(G.dode(0.55, 0), dark, { p: [0, 0.1, 0], jitter: 0.1 });
      for (const s of [-1, 1]) lp.add(G.dode(0.45, 0), rock, { p: [s * 0.85, 1.25, 0], jitter: 0.1 });
    },
    headFn: lp => { lp.add(G.dode(0.36, 0), rock, { p: [0, 0.1, 0], jitter: 0.08 }); },
    glow: [
      [new THREE.BoxGeometry(0.5, 0.06, 0.06), [0, 0.8, 0.86]],
      [new THREE.BoxGeometry(0.06, 0.5, 0.06), [0.2, 0.5, 0.86]],
      [new THREE.BoxGeometry(0.36, 0.06, 0.06), [-0.15, 1.1, 0.82]],
      [new THREE.BoxGeometry(0.28, 0.07, 0.06), [0, 0.14, 0.3], 'head'],
    ],
  });
}

export function guardianModel() {
  const stone = 0xe0d6c0, dark = 0xb8ae96, rune = 0x5ff0ff;
  const root = new THREE.Group();
  const body = pivot(root, 0, 2.0, 0);
  body.add(mesh(lp => {
    lp.add(G.taper(1.5, 1.0, 1.9, 1.2, 1.5), stone, { p: [0, -0.4, 0], jitter: 0.04 });
    lp.add(G.cone(0.6, 0.9, 4), dark, { p: [0, -0.85, 0], r: [Math.PI, Math.PI / 4, 0] });
    for (const s of [-1, 1]) lp.add(G.box(0.7, 0.45, 0.9), dark, { p: [s * 1.05, 1.0, 0], jitter: 0.04 });
  }, 501));
  const head = pivot(body, 0, 1.45, 0.05);
  head.add(mesh(lp => { lp.add(G.box(0.7, 0.6, 0.62), stone, { p: [0, 0.2, 0], jitter: 0.03 }); lp.add(G.box(0.85, 0.12, 0.7), dark, { p: [0, 0.55, 0] }); }, 502));
  const eye = glowMesh(new THREE.BoxGeometry(0.42, 0.1, 0.05), rune, [0, 0.24, 0.32]);
  head.add(eye);
  const arms = [];
  for (const s of [1, -1]) {
    const a = pivot(body, s * 1.55, 0.6, 0.2);
    a.add(mesh(lp => { lp.add(G.box(0.62, 0.7, 0.62), stone, { jitter: 0.05 }); lp.add(G.box(0.66, 0.12, 0.66), dark, { p: [0, 0.32, 0] }); }, 503));
    const r = glowMesh(new THREE.BoxGeometry(0.66, 0.06, 0.66), rune, [0, -0.1, 0]);
    a.add(r);
    arms.push(a);
  }
  const chest = glowMesh(new THREE.OctahedronGeometry(0.22, 0), rune, [0, 0.55, 0.62]);
  body.add(chest);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.05, 4, 24), glowMat(rune));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.3;
  body.add(ring);
  return { root, body, head, jaw: null, ears: [], legs: [], arms, claws: [], tail: null, kind: 'float', baseY: body.position.y, glow: [eye, chest], ring };
}

export const BOSS_MODELS = { panther: pantherModel, croc: crocModel, bear: bearModel, scorpion: scorpionModel, golem: golemModel, guardian: guardianModel };

// ---------------------------------------------------------------- regional night predators
// Fire lizard of the volcanic isle: low, quick, with glowing back plates.
export function lizardModel() {
  const c = 0x4a2a22, cd = 0x2e1a16, cb = 0x8a5a3a, lava = 0xff7a20;
  const m = quadRig({
    seed: 601, legLen: 0.24, bodyH: 0.26, bodyL: 1.0, legX: 0.24, headY: 0.04,
    bodyFn: lp => {
      lp.add(G.box(0.42, 0.26, 1.0), c, { jitter: 0.03 });
      lp.add(G.box(0.34, 0.06, 0.9), cb, { p: [0, -0.13, 0] });
      lp.add(G.ico(0.2, 0), c, { p: [0, 0.02, 0.42], s: [1.1, 0.8, 1] });
    },
    headFn: lp => {
      lp.add(G.box(0.3, 0.18, 0.3), c, { p: [0, 0.02, 0.12], jitter: 0.02 });
      lp.add(G.box(0.22, 0.12, 0.24), cd, { p: [0, -0.01, 0.34] });
      for (const s of [-1, 1]) lp.add(G.cone(0.04, 0.14, 3), cd, { p: [s * 0.12, 0.12, 0.02], r: [-1.2, 0, 0] });
    },
    jawY: -0.07, jawZ: 0.14,
    jawFn: lp => { lp.add(G.box(0.18, 0.04, 0.3), cb, { p: [0, -0.01, 0.14] }); },
    legFn: (lp, f, side) => {
      lp.add(G.box(0.1, 0.2, 0.1), c, { p: [side * 0.06, -0.08, 0], r: [0, 0, side * 0.5] });
      lp.add(G.box(0.16, 0.04, 0.18), cd, { p: [side * 0.12, -0.2, 0.05] });
    },
    tailY: 0.0,
    tailFn: lp => lp.add(G.taper(0.3, 0.2, 0.04, 0.03, 1.1), c, { r: [-Math.PI / 2 - 0.12, 0, 0], p: [0, -0.04, 0.02] }),
  }, 0xffd040, 0.1, 0.08, 0.27);
  for (let i = 0; i < 4; i++) { const p = glowMesh(new THREE.ConeGeometry(0.06, 0.16, 3), lava, [0, 0.18, 0.3 - i * 0.22]); m.body.add(p); m.glow.push(p); }
  return m;
}

// Stone sentinel of the ancient isle: a hound of carved blocks with rune eyes.
export function sentinelModel() {
  const s1 = 0xc8bea6, s2 = 0x9a907a, rune = 0x5ff0ff;
  const m = quadRig({
    seed: 611, legLen: 0.5, bodyH: 0.5, bodyL: 1.25, legX: 0.24, headY: 0.22,
    bodyFn: lp => {
      lp.add(G.box(0.62, 0.5, 1.2), s1, { jitter: 0.04 });
      lp.add(G.box(0.7, 0.12, 0.5), s2, { p: [0, 0.27, 0.32] });
      lp.add(G.box(0.5, 0.14, 0.4), s2, { p: [0, 0.27, -0.36] });
    },
    headFn: lp => {
      lp.add(G.box(0.46, 0.38, 0.42), s1, { p: [0, 0.06, 0.16], jitter: 0.02 });
      lp.add(G.box(0.3, 0.2, 0.26), s2, { p: [0, -0.04, 0.42] });
    },
    jawY: -0.12, jawZ: 0.24,
    jawFn: lp => lp.add(G.box(0.28, 0.07, 0.28), s2, { p: [0, -0.02, 0.14] }),
    earX: 0.16, earY: 0.26, earZ: 0.04,
    earFn: lp => lp.add(G.box(0.1, 0.18, 0.06), s2, { p: [0, 0.08, 0] }),
    legFn: (lp, f) => {
      lp.add(G.box(0.2, 0.32, 0.22), s1, { p: [0, -0.18, 0] });
      lp.add(G.box(0.16, 0.24, 0.18), s2, { p: [0, -0.4, f ? 0.02 : -0.02] });
      lp.add(G.box(0.22, 0.06, 0.26), s2, { p: [0, -0.52, 0.04] });
    },
    tailY: 0.12,
    tailFn: lp => lp.add(G.box(0.12, 0.12, 0.42), s2, { p: [0, 0.06, -0.18], r: [-0.5, 0, 0] }),
  }, rune, 0.11, 0.1, 0.38);
  const band = glowMesh(new THREE.BoxGeometry(0.64, 0.05, 0.05), rune, [0, 0.05, 0.61]);
  const spine = glowMesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), rune, [0, 0.34, 0]);
  m.body.add(band, spine); m.glow.push(band, spine);
  return m;
}

// Wrap a rig in an inner scaled group: the animal system scales the root for
// its fade in/out, so the size has to live one level down.
function sized(m, s) {
  const inner = new THREE.Group();
  while (m.root.children.length) inner.add(m.root.children[0]);
  inner.scale.setScalar(s);
  m.root.add(inner);
  return m;
}
export const REGIONAL_MODELS = {
  panther: () => sized(pantherModel(), 0.72),
  croc: () => sized(crocModel(), 0.62),
  scorpion: () => sized(scorpionModel(), 0.6),
  bear: () => sized(bearModel(), 0.78),
  lizard: () => sized(lizardModel(), 1.0),
  sentinel: () => sized(sentinelModel(), 0.9),
};
