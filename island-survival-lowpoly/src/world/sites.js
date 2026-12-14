// Builders for the points of interest on the generated islands: expedition
// camps, ruins, shrines, temples, oases, hot springs, wrecks and boss arenas.
// Each one is a real place: it is discovered when reached, may hide a cache
// with loot, a journal page to read, a puzzle or a boss arena.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { RNG } from '../core/math.js';
import { shipwreck, crate, barrel } from '../models/props.js';

const runeMat = new THREE.MeshBasicMaterial({ color: 0x5ff0ff, toneMapped: false });
const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1a, toneMapped: false });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x3ab0c8, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85, flatShading: true });
const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });

const STONES = {
  jungle: [0x9a9888, 0x8a8878, 0xa8a696, 0x7f7d6e], swamp: [0x7a7868, 0x6a685a, 0x8a8876, 0x5e5c50],
  desert: [0xd8b888, 0xc8a878, 0xe4c898, 0xb89868], frozen: [0xa8b0b8, 0x98a0a8, 0xb8c0c8, 0x8a9098],
  volcanic: [0x4a4440, 0x3e3a36, 0x5a544e, 0x35302c], ancient: [0xe0d6c0, 0xd0c6ae, 0xeae0cc, 0xc4baa2],
};
const stonesFor = b => STONES[b] || STONES.jungle;

export const SiteBuilders = {
  addNote(L, x, z, y) {
    const lp = new LP(500);
    lp.add(G.box(0.5, 0.9, 0.35), 0x8a6a40, { p: [0, 0.45, 0] });
    lp.add(G.box(0.62, 0.06, 0.48), 0x6a4a2a, { p: [0, 0.92, 0], r: [-0.3, 0, 0] });
    lp.add(G.box(0.42, 0.02, 0.3), 0xf4ecd0, { p: [0, 0.97, 0.01], r: [-0.3, 0, 0] });
    const m = this.place(lp, x, z, { y, solid: 0.3 });
    const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xfff1a0, toneMapped: false }));
    glint.position.set(x, (y ?? this.world.terrain.getHeight(x, z)) + 1.45, z);
    this.group.add(glint);
    const n = { id: L.journal, site: L.id, x, z, y: m.position.y, glint, read: false };
    m.userData.note = n;
    this.notes.push(n);
    return n;
  },
  cacheAt(L, x, z, ry = 0, y) {
    if (!L.loot) return null;
    const c = this.addCache(L.id, x, z, ry, y);
    c.loot = L.loot;
    return c;
  },

  build_camp(L, y) {
    const rng = new RNG(L.x * 7 + L.z);
    // canvas tent
    const t = new LP(510);
    t.tris([[-1.4, 0, -1.2], [0, 1.9, -1.2], [-1.4, 0, 1.2], [0, 1.9, -1.2], [0, 1.9, 1.2], [-1.4, 0, 1.2]], 0xd8c8a0);
    t.tris([[1.4, 0, -1.2], [1.4, 0, 1.2], [0, 1.9, -1.2], [0, 1.9, -1.2], [1.4, 0, 1.2], [0, 1.9, 1.2]], 0xc8b890);
    t.tris([[-1.4, 0, -1.2], [1.4, 0, -1.2], [0, 1.9, -1.2]], 0xb8a880);
    t.add(G.cyl(0.04, 0.04, 2.1, 4), 0x6a4a2a, { p: [0, 1.0, 1.25] });
    this.place(t, L.x - 2.5, L.z - 1.5, { ry: rng.range(0, 6.28), solid: 1.3 });
    // fire ring with charred logs
    const f = new LP(511);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; f.add(G.dode(0.18, 0), 0x8a8478, { p: [Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55], jitter: 0.04 }); }
    f.add(G.cyl(0.08, 0.08, 0.8, 5), 0x2a2420, { p: [0, 0.1, 0], r: [0, 0.5, Math.PI / 2] });
    f.add(G.cyl(0.08, 0.08, 0.8, 5), 0x2a2420, { p: [0, 0.14, 0], r: [0, -0.7, Math.PI / 2] });
    this.place(f, L.x + 1.5, L.z + 1.2, { cast: false });
    this.place(crate(0.8), L.x + 2.8, L.z - 1.6, { ry: 0.4, solid: 0.5 });
    this.place(barrel(), L.x + 3.4, L.z - 0.4, { solid: 0.35 });
    // expedition flag (the Meridian's blue and white)
    const fl = new LP(512);
    fl.add(G.cyl(0.04, 0.05, 3.2, 5), 0x6a4a2a, { p: [0, 1.6, 0] });
    fl.tris([[0, 3.1, 0], [1.1, 2.85, 0], [0, 2.55, 0]], 0x2a5aa8);
    fl.tris([[0, 3.1, 0], [0, 2.55, 0], [1.1, 2.85, 0]], 0xf0f0f0);
    this.place(fl, L.x - 0.5, L.z + 2.8, { solid: 0.1 });
    this.cacheAt(L, L.x + 1.0, L.z - 2.4, 0.3);
    if (L.journal) this.addNote(L, L.x - 0.6, L.z + 0.6);
  },

  build_ruin(L, y) {
    const S = stonesFor(this.world.terrain.profile.biome);
    const rng = new RNG(Math.round(L.x * 13 + L.z));
    const floor = new LP(520);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (rng.chance(0.2)) continue;
      floor.add(G.box(1.5, 0.18, 1.5), rng.pick(S), { p: [i * 1.6, rng.range(-0.04, 0.05), j * 1.6], r: [0, rng.range(-0.06, 0.06), 0], jitter: 0.05 });
    }
    this.place(floor, L.x, L.z, { sink: 0.02, cast: false });
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.3;
      const p = new LP(530 + k);
      const h = [3.0, 1.6, 3.0, 0.9, 2.4, 3.0][k];
      p.add(G.box(0.9, 0.3, 0.9), S[1], { p: [0, 0.15, 0] });
      p.add(G.cyl(0.34, 0.36, h, 8), S[0], { p: [0, 0.3 + h / 2, 0], jitter: 0.03 });
      if (h > 2.5) p.add(G.box(0.85, 0.28, 0.85), S[3], { p: [0, 0.3 + h + 0.14, 0] });
      this.place(p, L.x + Math.cos(a) * 5, L.z + Math.sin(a) * 5, { solid: 0.44 });
    }
    const al = new LP(540);
    al.add(G.box(2.0, 0.3, 1.4), S[3], { p: [0, 0.15, 0] });
    al.add(G.box(1.6, 0.65, 1.0), S[0], { p: [0, 0.6, 0] });
    al.add(G.box(1.8, 0.16, 1.2), S[2], { p: [0, 1.0, 0] });
    this.place(al, L.x, L.z - 1.4, { solid: 0.9 });
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), runeMat);
    cr.position.set(L.x - 0.5, y + 1.42, L.z - 1.4); cr.scale.set(0.8, 1.6, 0.8);
    this.group.add(cr); this.glow.push({ mesh: cr, spin: 0.8 });
    this.cacheAt(L, L.x + 0.4, L.z - 1.4, 0, y + 1.07);
    if (L.journal) this.addNote(L, L.x + 2.0, L.z + 2.2);
  },

  build_shrine(L, y) {
    const S = stonesFor(this.world.terrain.profile.biome);
    const lp = new LP(550);
    lp.add(G.cyl(4.2, 4.4, 0.3, 10), S[1], { p: [0, 0.1, 0] });
    lp.add(G.cyl(3.4, 3.4, 0.08, 10), S[2], { p: [0, 0.28, 0] });
    lp.add(G.cyl(1.0, 1.2, 0.5, 8), S[3], { p: [0, 0.5, 0] });
    this.place(lp, L.x, L.z, { cast: false, sink: 0.05 });
    // a carved basin in the middle with a soft glow
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 8), runeMat);
    g.position.set(L.x, y + 0.78, L.z);
    this.group.add(g); this.glow.push({ mesh: g });
    this.cacheAt(L, L.x + 2.6, L.z + 2.6, 0.8);
    if (L.journal) this.addNote(L, L.x - 2.8, L.z + 2.4);
  },

  build_pool(L, y) {
    const S = stonesFor(this.world.terrain.profile.biome);
    const rng = new RNG(560);
    const lp = new LP(561);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; lp.add(G.dode(rng.range(0.4, 0.7), 0), rng.pick(S), { p: [Math.cos(a) * 3.2, 0.15, Math.sin(a) * 3.2], s: [1.3, 0.6, 1.1], jitter: 0.1 }); }
    this.place(lp, L.x, L.z, { cast: false });
    const w = new THREE.Mesh(new THREE.CircleGeometry(3.0, 14), waterMat);
    w.rotation.x = -Math.PI / 2; w.position.set(L.x, y + 0.12, L.z);
    this.group.add(w);
    this.world.springs.push({ x: L.x, z: L.z, r: 4, kind: 'fresh' });
  },

  build_oasis(L, y) {
    this.build_pool(L, y);
    this.cacheAt(L, L.x + 4.2, L.z + 0.8, 1.4);
  },

  build_hotspring(L, y) {
    const S = stonesFor('frozen');
    const lp = new LP(570);
    const rng = new RNG(571);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; lp.add(G.dode(rng.range(0.4, 0.65), 0), rng.pick(S), { p: [Math.cos(a) * 3.0, 0.15, Math.sin(a) * 3.0], s: [1.3, 0.6, 1.1], jitter: 0.1 }); }
    this.place(lp, L.x, L.z, { cast: false });
    const w = new THREE.Mesh(new THREE.CircleGeometry(2.8, 14), new THREE.MeshStandardMaterial({ color: 0x6ad0d8, roughness: 0.15, transparent: true, opacity: 0.85, flatShading: true, emissive: 0x103038 }));
    w.rotation.x = -Math.PI / 2; w.position.set(L.x, y + 0.14, L.z);
    this.group.add(w);
    for (let i = 0; i < 5; i++) {
      const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), steamMat);
      st.position.set(L.x + rng.range(-1.5, 1.5), y + 0.8, L.z + rng.range(-1.5, 1.5));
      this.group.add(st); this.glow.push({ mesh: st, steam: rng.range(0, 6), y0: y + 0.6 });
    }
    this.world.springs.push({ x: L.x, z: L.z, r: 4, kind: 'hot' });
  },

  build_hut(L, y) {
    const lp = new LP(580);
    for (const [x, z] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) lp.add(G.cyl(0.1, 0.12, 1.6, 5), 0x5a4a32, { p: [x, 0.8, z] });
    lp.add(G.box(3.4, 0.14, 3.0), 0x7a5a3a, { p: [0, 1.5, 0] });
    lp.add(G.box(3.0, 1.6, 2.6), 0x8a6a44, { p: [0, 2.35, 0] });
    lp.add(G.cone(2.7, 1.6, 4), 0x6a7a3a, { p: [0, 3.95, 0], r: [0, Math.PI / 4, 0] });
    lp.add(G.box(0.8, 1.2, 0.05), 0x3a2a1a, { p: [0, 2.2, 1.31] });
    for (let i = 0; i < 4; i++) lp.add(G.box(0.8, 0.08, 0.3), 0x6a4a2a, { p: [0, 0.3 + i * 0.36, 1.8 + i * 0.05], r: [0.2, 0, 0] });
    for (let i = 0; i < 4; i++) lp.add(G.cone(0.08, 0.3, 4), i % 2 ? 0x6a9a4a : 0xa86a3a, { p: [-1.2 + i * 0.3, 3.2, 1.4], r: [Math.PI, 0, 0] });
    this.place(lp, L.x, L.z, { ry: 0.2, solid: 1.9 });
    this.cacheAt(L, L.x + 2.4, L.z + 1.6, 0.6);
  },

  build_temple(L, y) {
    const S = stonesFor(this.world.terrain.profile.biome);
    const lp = new LP(590);
    // stepped pyramid with a doorway
    for (let i = 0; i < 4; i++) { const w = 9 - i * 2; lp.add(G.box(w, 1.0, w), S[i % 2], { p: [0, 0.5 + i, -3], jitter: 0.04 }); }
    lp.add(G.box(1.6, 2.2, 0.3), 0x2a2018, { p: [0, 1.1, 1.55] });
    lp.add(G.box(2.4, 0.5, 0.6), S[3], { p: [0, 2.35, 1.6] });
    this.place(lp, L.x, L.z, { solid: 0 });
    for (const [dx, dz] of [[0, -3], [-3, -3], [3, -3], [0, -6], [-3, -0.6], [3, -0.6]]) this.world.colliders.addCircle(L.x + dx, L.z + dz, 1.8, { type: 'prop' });
    const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 12), new THREE.MeshBasicMaterial({ color: 0xffc040, toneMapped: false }));
    sun.rotation.x = Math.PI / 2; sun.position.set(L.x, y + 4.2, L.z - 0.4);
    this.group.add(sun); this.glow.push({ mesh: sun });
  },

  build_tower(L, y) {
    const S = stonesFor(this.world.terrain.profile.biome);
    const lp = new LP(600);
    lp.add(G.cyl(2.2, 2.6, 0.6, 10), S[1], { p: [0, 0.3, 0] });
    lp.add(G.cyl(1.4, 1.8, 7, 10), S[0], { p: [0, 4.1, 0], jitter: 0.04 });
    lp.add(G.cyl(2.0, 1.6, 0.5, 10), S[2], { p: [0, 7.8, 0] });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lp.add(G.box(0.4, 0.6, 0.4), S[3], { p: [Math.cos(a) * 1.8, 8.3, Math.sin(a) * 1.8] }); }
    lp.add(G.box(0.9, 1.8, 0.2), 0x2a2018, { p: [0, 1.5, 1.72] });
    this.place(lp, L.x, L.z, { solid: 1.9 });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), runeMat);
    orb.position.set(L.x, y + 9.2, L.z);
    this.group.add(orb); this.glow.push({ mesh: orb, spin: 0.6 });
    if (L.journal) this.addNote(L, L.x + 2.6, L.z + 2.2);
    this.cacheAt(L, L.x - 2.8, L.z + 1.8, 0.4);
  },

  build_wreck(L, y) {
    const m = this.place(shipwreck(), L.x, L.z, { ry: 0.6, sink: 0.6, solid: 0 });
    m.scale.setScalar(1.1);
    for (const d of [-2.5, 0, 2.5]) this.world.colliders.addCircle(L.x + Math.sin(0.6) * d, L.z + Math.cos(0.6) * d, 1.4, { type: 'prop' });
    this.cacheAt(L, L.x + 3.2, L.z - 1.2, 0.9);
  },

  build_arena(L, y) {
    const S = stonesFor(this.world.terrain.profile.biome);
    const rng = new RNG(610);
    if (L.crater) return; // the volcano's crater is its own arena
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2;
      const h = rng.range(1.4, 3.0);
      const p = new LP(611 + k);
      p.add(G.taper(1.0, 0.6, 0.7, 0.4, h), rng.pick(S), { jitter: 0.1 });
      this.place(p, L.x + Math.cos(a) * (L.flat - 0.5), L.z + Math.sin(a) * (L.flat - 0.5), { ry: -a, solid: 0.6, sink: 0.1 });
    }
    // bones scattered about: something lives here
    const b = new LP(625);
    for (let i = 0; i < 6; i++) b.add(G.cyl(0.05, 0.05, 0.6, 4), 0xf0e8d0, { p: [rng.range(-3, 3), 0.05, rng.range(-3, 3)], r: [0, rng.range(0, 3), Math.PI / 2] });
    b.add(G.sphere(0.25, 6, 5), 0xf0e8d0, { p: [1.5, 0.15, -1], s: [1, 0.8, 1.2] });
    this.place(b, L.x, L.z, { cast: false });
  },

  build_gate(L, y) {
    const S = stonesFor('ancient');
    const lp = new LP(630);
    lp.add(G.cyl(11, 11.5, 0.5, 16), S[1], { p: [0, 0.2, 0] });
    lp.add(G.cyl(9, 9, 0.1, 16), S[2], { p: [0, 0.48, 0] });
    // the gate: two great pillars and a lintel with seven sockets
    for (const sx of [-3.2, 3.2]) lp.add(G.box(1.6, 8, 1.6), S[0], { p: [sx, 4, -6], jitter: 0.04 });
    lp.add(G.box(8.4, 1.4, 1.8), S[3], { p: [0, 8.6, -6] });
    lp.add(G.box(4.8, 7.2, 0.5), 0x2a3a40, { p: [0, 3.6, -6] });
    this.place(lp, L.x, L.z, { solid: 0 });
    for (const sx of [-3.2, 3.2]) this.world.colliders.addCircle(L.x + sx, L.z - 6, 1.1, { type: 'prop' });
    this.world.colliders.addCircle(L.x, L.z - 6, 1.6, { type: 'prop' });
    this.gateSockets = [];
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0x444a50, toneMapped: false }));
      s.position.set(L.x - 3 + i, y + 8.6, L.z - 5.0);
      this.group.add(s);
      this.gateSockets.push(s);
    }
  },
};

// lava in the volcano's crater
export function addLava(landmarks, P) {
  if (!P.cone) return;
  const T = landmarks.world.terrain;
  const y = T.getHeight(P.cone.x, P.cone.z);
  const m = new THREE.Mesh(new THREE.CircleGeometry(P.cone.crater * 0.62, 16), lavaMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(P.cone.x, y + 0.5, P.cone.z);
  landmarks.group.add(m);
  landmarks.lava = { x: P.cone.x, z: P.cone.z, r: P.cone.crater * 0.62, y: y + 0.5 };
}
void flatMaterial;
