'use strict';
// The Whispering Woods: terrain, scenery, solids, bounce mushrooms, vines, moving steps and the boss arena.
// x goes east, z goes south. The path runs village (0,0) -> hollow (-16,-88) -> temple (12,-176). The arena is a separate island.
const VOID = -999, STEP = 0.5;
const CIRCLES = [[0, 0, 38, 0], [-16, -88, 31, -1], [12, -176, 36, 3], [-74, -58, 16, 1], [240, 0, 27, 0]];
const CAPS = [[0, -25, -14, -62, 10], [-14, -108, 8, -148, 10], [-40, -82, -64, -64, 6]];
const PATH = [[0, 16, 0, -25], [0, -25, -14, -62], [-14, -62, -17, -76], [-17, -76, -29, -92], [-29, -92, -18, -113], [-18, -113, 8, -148], [8, -148, 12, -156]];
const POND = { x: 21, z: 12, r: 7.5, y: -0.3 };
const HOLLOW = { x: -16, z: -88 }, TEMPLE = { x: 12, z: -176, y: 3 }, ARENA = { x: 240, z: 0, r: 17.2 }, TREE = { x: -76, z: -60 };
const PLACES = { village: [0, 16, 'Little Acorn Village', 'The Whispering Woods'], hollow: [-14, -64, 'Mushroom Hollow', 'The Whispering Woods'], temple: [9, -150, 'Forgotten Temple', 'The Whispering Woods'], arena: [240, 14, 'Crystal Waterfalls', 'The Whispering Woods'], tree: [-64, -64, 'The Hollow Tree', 'A secret place'] };
// Bounce mushrooms: x, z, height of the cap above the moss, cap radius. Each bounce rises about 5 m; steps are at most 3.4 m.
const MUSH = [[-10, -82, 1.2, 1.8], [-6, -86, 4.0, 1.8], [-6, -91.5, 6.8, 1.8], [-5.5, -97, 9.6, 1.8]];
const GRAND = { x: -16, z: -98, top: 13, r: 6 };

const edgeDist = (x, z) => {
  if (x > PLAY_SPLIT) return x > SPLIT14 ? hhEdge(x - HX, z) : x > SPLIT13 ? kEdge(x - KX, z) : x > SPLIT12 ? bEdge(x - BX, z) : x > SPLIT11 ? qEdge(x - QX, z) : x > SPLIT10 ? zEdge(x - ZX, z) : x > SPLIT9 ? vEdge(x - VX, z) : x > SPLIT8 ? mEdge(x - MX, z) : x > SPLIT7 ? nEdge(x - NX, z) : x > SPLIT6 ? lEdge(x - LX, z) : x > SPLIT5 ? uEdge(x - UX, z) : x > SPLIT4 ? sEdge(x - SX, z) : x > SPLIT3 ? fEdge(x - FX, z) : wEdge(x - WX, z);
  let m = -1e9;
  for (const [a, b, r] of CIRCLES) m = Math.max(m, r - hyp(x - a, z - b));
  for (const [a, b, c, d, r] of CAPS) m = Math.max(m, r - segDist(x, z, a, b, c, d));
  return m + noise(x * 0.16, z * 0.16) * 1.6 - 1;
};
const pathDist = (x, z) => { if (x > PLAY_SPLIT) return x > SPLIT8 ? 99 : x > SPLIT7 ? nPath(x - NX, z) : x > SPLIT6 ? lPath(x - LX, z) : x > SPLIT5 ? uPath(x - UX, z) : x > SPLIT4 ? sPath(x - SX, z) : x > SPLIT3 ? fPath(x - FX, z) : wPath(x - WX, z); let m = 1e9; for (const p of PATH) m = Math.min(m, segDist(x, z, ...p)); return m; };
function landHeight(x, z) {
  if (x > PLAY_SPLIT) return x > SPLIT14 ? hhLand() : x > SPLIT13 ? kLand(x - KX, z) : x > SPLIT12 ? bLand(x - BX, z) : x > SPLIT11 ? qLand(x - QX, z) : x > SPLIT10 ? zLand(x - ZX, z) : x > SPLIT9 ? vLand(x - VX, z) : x > SPLIT8 ? mLand(x - MX, z) : x > SPLIT7 ? nLand(x - NX, z) : x > SPLIT6 ? lLand(x - LX, z) : x > SPLIT5 ? uLand(x - UX, z) : x > SPLIT4 ? sLand(x - SX, z) : x > SPLIT3 ? fLand(x - FX, z) : wLand(x - WX, z);
  let s = 0, w = 0, near = 1e9;
  for (const [a, b, r, h] of CIRCLES) { const d = hyp(x - a, z - b), k = Math.max(0, r + 16 - d) ** 2; s += k * h; w += k; near = Math.min(near, d); }
  let y = w ? s / w : 0;
  y += (noise(x * 0.09, z * 0.09) * 1.3 + noise(x * 0.23, z * 0.23) * 0.4) * smooth((near - 24) / 9) * smooth((pathDist(x, z) - 3) / 5);
  const p = hyp(x - POND.x, z - POND.z); if (p < POND.r + 1) y -= 1.1 * smooth((POND.r + 1 - p) / 3.5);
  return y;
}
const ground = (x, z) => edgeDist(x, z) < -0.6 ? VOID : landHeight(x, z);

class World {
  constructor(scene) {
    this.scene = scene; this.solids = []; this.vines = []; this.cells = new Map(); this.movers = []; this.coins = []; this.rand = rng(77); this.waters = []; this.airs = []; this.bubbles = []; this.bells = [];
    this.build();
    for (const b of this.cells.values()) if (b.p.length) scene.add(b.mesh(MAT.cut));
    this.cells = null;
    if (this.glowB.p.length) scene.add(this.glowB.mesh(MAT.glow, false));
  }
  build() { this.terrain(); this.village(); this.hollow(); this.temple(); this.tree(); this.arena(); this.scatter(); this.sky(); }
  waterAt(x, z) { for (const w of this.waters) if (hyp(x - w.x, z - w.z) < w.r) return w; return null; }
  b(x, z) { const k = Math.floor(x / 45) + ',' + Math.floor(z / 45); let b = this.cells.get(k); if (!b) this.cells.set(k, b = new Builder(this.cells.size + 2)); b.sway = 0; return b; }
  get glow() { return this.glowB || (this.glowB = new Builder(1)); }
  box(x, z, hx, hz, y0, y1, o = {}) { const s = { t: 'box', x, z, hx, hz, y0, y1, ...o }; this.solids.push(s); return s; }
  cyl(x, z, r, y0, y1, o = {}) { const s = { t: 'cyl', x, z, r, y0, y1, ...o }; this.solids.push(s); return s; }
  coin(x, y, z) { this.coins.push([x, y, z]); }

  // ---------- collision ----------
  inside(s, x, z, m) { return !s.off && (s.t === 'box' ? Math.abs(x - s.x) < s.hx + m && Math.abs(z - s.z) < s.hz + m : hyp(x - s.x, z - s.z) < s.r + m); }
  floor(x, z, y, margin = 0.18) {
    let best = ground(x, z), on = null; if (best > y + STEP + 0.6) best = VOID;
    for (const s of this.solids) if (s.y1 <= y + STEP && s.y1 > best && this.inside(s, x, z, margin)) { best = s.y1; on = s; }
    return { y: best, on };
  }
  push(p, r, h) {
    for (const s of this.solids) {
      if (s.off || s.y1 <= p.y + STEP || s.y0 >= p.y + h - 0.05 || !this.inside(s, p.x, p.z, r)) continue;
      if (s.t === 'cyl') { const dx = p.x - s.x, dz = p.z - s.z, d = hyp(dx, dz) || 0.01, k = (s.r + r) / d; p.x = s.x + dx * k; p.z = s.z + dz * k; }
      else {
        const nx = clamp(p.x, s.x - s.hx, s.x + s.hx), nz = clamp(p.z, s.z - s.hz, s.z + s.hz), dx = p.x - nx, dz = p.z - nz, d = hyp(dx, dz);
        if (d >= r) continue;
        if (d > 0.001) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; }
        else { const l = p.x - s.x + s.hx, R = s.x + s.hx - p.x, t = p.z - s.z + s.hz, b = s.z + s.hz - p.z, m = Math.min(l, R, t, b); if (m === l) p.x = s.x - s.hx - r; else if (m === R) p.x = s.x + s.hx + r; else if (m === t) p.z = s.z - s.hz - r; else p.z = s.z + s.hz + r; }
      }
    }
  }
  roof(x, z, y0, y1) { let c = 1e9; for (const s of this.solids) if (s.y0 >= y0 - 0.2 && s.y0 < y1 && s.y0 < c && this.inside(s, x, z, 0.1)) c = s.y0; return c; }
  blocked(x, y, z) { if (y < ground(x, z) + 0.25) return true; for (const s of this.solids) if (!s.thin && y > s.y0 && y < s.y1 && this.inside(s, x, z, 0.2)) return true; return false; }
  // A vine can only be held where its leaves are drawn.
  vineAt(x, y, z) {
    for (const v of this.vines) {
      if (v.off) continue; const dx = x - v.x, dz = z - v.z, along = dx * -v.nz + dz * v.nx, out = dx * v.nx + dz * v.nz;
      if (Math.abs(along) <= v.w / 2 && out > -0.3 && out < 0.85 && y >= v.y0 - 0.4 && y <= v.y1 + 0.1) return v;
    } return null;
  }

  // ---------- terrain ----------
  grid(x0, x1, z0, z1, c, paint) {
      const b = new Builder(1), nx = Math.ceil((x1 - x0) / c), nz = Math.ceil((z1 - z0) / c), V = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * c + (hash2(i, j) - 0.5) * c * 0.35, z = z0 + j * c + (hash2(j, i + 99) - 0.5) * c * 0.35, e = edgeDist(x, z); V.push([x, e < -9 ? VOID : landHeight(x, z) + (e < -0.4 ? (e + 0.4) * 4.2 : 0), z, e]); }
      const tri = (p, q, r) => {
        if (p[1] === VOID || q[1] === VOID || r[1] === VOID) return;
        const x = (p[0] + q[0] + r[0]) / 3, z = (p[2] + q[2] + r[2]) / 3, e = (p[3] + q[3] + r[3]) / 3, C = _c;
        paint(x, (p[1] + q[1] + r[1]) / 3, z, e, C);
        b.tri(p, q, r, C);
      };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = V[j * (nx + 1) + i], d = V[j * (nx + 1) + i + 1], e = V[(j + 1) * (nx + 1) + i], f = V[(j + 1) * (nx + 1) + i + 1]; if ((i + j) % 2) { tri(a, e, d); tri(d, e, f); } else { tri(a, e, f); tri(a, f, d); } }
      const m = b.mesh(); m.castShadow = false; this.scene.add(m);
    }
  terrain() {
    const cols = (a) => a.map((c) => new T.Color(c));
    const [g1, g2, sand, sand2, cliff, cliff2, moss, moss2, stone, stone2, slate, slate2] = cols(['#7cbf4b', '#9fd45a', '#ecc98b', '#f6dca4', '#9a6b4a', '#7a5140', '#4fae86', '#7cc98a', '#a8bd6c', '#c3cf83', '#71829c', '#8796ad']);
    const paint = (x, y, z, e, C) => {
        const k = hash2(Math.floor(x * 7), Math.floor(z * 7)), n = noise(x * 0.12, z * 0.12) * 0.5 + 0.5, wH = smooth((50 - hyp(x - HOLLOW.x, z - HOLLOW.z)) / 22), wT = smooth((52 - hyp(x - TEMPLE.x, z - TEMPLE.z)) / 22);
        C.copy(g1).lerp(g2, n * 0.7 + k * 0.3); if (wH) C.lerp(k > 0.5 ? moss : moss2, wH * 0.85); if (wT) C.lerp(k > 0.5 ? stone : stone2, wT * 0.8); if (x > 150) C.copy(slate).lerp(slate2, k);
        const pd = x < 150 ? pathDist(x, z) : 99; if (pd < 2.7) C.copy(sand).lerp(sand2, k); if (hyp(x, z) < 7) C.copy(sand2).lerp(sand, k); if (hyp(x - POND.x, z - POND.z) < POND.r) C.copy(sand).lerp(cliff, 0.3);
        if (e < -1) C.copy(cliff).lerp(cliff2, clamp(-e / 9, 0, 1) * 0.8 + k * 0.2);
        
    }, grid = (...a) => this.grid(...a, paint);
    grid(-100, -8, -225, -110, 2.3); grid(-8, 60, -225, -110, 2.3); grid(-100, -20, -110, -20, 2.3); grid(-20, 50, -110, -20, 2.3); grid(-50, 50, -20, 52, 2.3); grid(200, 280, -40, 40, 2.3);
    this.water = new T.Mesh(new T.CircleGeometry(POND.r + 0.6, 24), new T.MeshLambertMaterial({ color: 0x4fc6de, transparent: true, opacity: 0.82, flatShading: true })); this.water.rotation.x = -PI / 2; this.water.position.set(POND.x, POND.y, POND.z); this.water.receiveShadow = true; this.scene.add(this.water);
  }
  treeAt(x, z, s, kind) {
    const y = landHeight(x, z), b = this.b(x, z), r = this.rand;
    if (kind === 'pine') { b.add('taper', '#8a5b3c', x, y + s * 0.6, z, 0.22 * s, 1.4 * s, 0.22 * s); b.sway = 0.5; for (let i = 0; i < 3; i++) b.add('cone', ['#3f9a63', '#4dab69', '#66bd74'][i], x, y + s * (1.7 + i * 0.95), z, s * (1.35 - i * 0.33), s * 1.6, s * (1.35 - i * 0.33), 0, r() * 6, 0, 0.1); }
    else { const c = kind === 'pink' ? ['#f59ab5', '#ffb9c6', '#ffd0d2'] : kind === 'gold' ? ['#eeb244', '#f7cb5f', '#ffdf86'] : ['#58ab4c', '#76c257', '#95d367']; b.add('taper', '#8f6243', x, y + s, z, 0.24 * s, 2.2 * s, 0.24 * s, 0.04, 0, 0.05); b.sway = 0.6; b.add('ball', c[0], x, y + s * 2.6, z, s * 1.4, s * 1.15, s * 1.4, 0, r() * 6, 0, 0.12).add('ball', c[1], x + s * 0.75, y + s * 3.1, z + 0.3 * s, s * 0.95, s * 0.85, s * 0.95, 0, r() * 6, 0, 0.1).add('ball', c[2], x - s * 0.5, y + s * 3.6, z - 0.2 * s, s * 0.85, s * 0.75, s * 0.85, 0, r() * 6, 0, 0.1); }
    b.sway = 0; this.cyl(x, z, 0.32 * s, y - 1, y + 4 * s, { thin: true });
  }
  mushroom(x, z, y, top, r, cap, solid = true, spots = '#fff4e0') {
    const b = this.b(x, z), h = top - y; b.add('taper', '#fbe9cf', x, y + h * 0.45, z, r * 0.42, h * 0.95, r * 0.42).add('cap', cap, x, top - r * 0.52, z, r * 1.08, r * 0.54, r * 1.08, 0, 0.3, 0, 0.09).add('drum', '#ffdcc0', x, top - r * 0.54, z, r * 0.98, 0.1, r * 0.98);
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + x; b.add('cap', spots, x + Math.cos(a) * r * 0.6, top - r * 0.12, z + Math.sin(a) * r * 0.6, r * 0.17, r * 0.08, r * 0.17, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
    if (solid) this.cyl(x, z, r * 0.42, y - 1, top - r * 0.5, { thin: true });
  }
  lantern(x, z) { const y = landHeight(x, z), b = this.b(x, z); b.add('taper', '#7a4f37', x, y + 1, z, 0.1, 2.1, 0.1).add('box', '#7a4f37', x + 0.25, y + 2, z, 0.6, 0.09, 0.09).add('spike', '#5d3a2b', x + 0.5, y + 1.92, z, 0.24, 0.2, 0.24, 0, PI / 4); this.glow.add('octa', '#ffd66b', x + 0.5, y + 1.6, z, 0.17, 0.25, 0.17); const h = halo(0xffc65c, 2.6, 0.5); h.position.set(x + 0.5, y + 1.6, z); this.scene.add(h); }
  house(x, z, w, d, wall, roof, face = 1) {
    const y = landHeight(x, z), b = this.b(x, z), f = z + face * d;
    b.add('box', '#9c8877', x, y + 0.2, z, w * 2 + 0.3, 0.6, d * 2 + 0.3).add('box', wall, x, y + 1.6, z, w * 2, 2.6, d * 2, 0, 0, 0, 0.04).add('spike', roof, x, y + 4.2, z, w * 1.75, 2.8, d * 1.75, 0, PI / 4, 0, 0.1).add('box', '#8a5b3c', x + w * 0.6, y + 4.3, z - d * 0.3, 0.5, 1.7, 0.5);
    b.add('box', '#7a4b32', x, y + 1.1, f, 1.1, 1.9, 0.16).add('ico', '#ffc928', x + 0.35, y + 1.1, f + face * 0.12, 0.07); for (const s of [-1, 1]) { b.add('box', '#fff4df', x + s * w * 0.62, y + 1.7, f, 0.95, 0.95, 0.14); this.glow.add('box', '#ffe08c', x + s * w * 0.62, y + 1.7, f + face * 0.04, 0.72, 0.72, 0.14); for (const c of [0, 1, 2]) b.add('ico', ['#ff7f9f', '#ffc928', '#ffffff'][c], x + s * w * 0.62 + (c - 1) * 0.3, y + 1.15, f + face * 0.18, 0.14); }
    this.box(x, z, w, d, y - 1, y + 5);
  }

  // ---------- 1. Little Acorn Village ----------
  village() {
    const b = this.b(0, 0);
    // well
    b.add('drum', '#b9b0a4', 0, 0.4, 0, 1.2, 0.9, 1.2, 0, 0, 0, 0.14).add('drum', '#3f7fa8', 0, 0.82, 0, 0.95, 0.08, 0.95); for (const s of [-1, 1]) b.add('box', '#8a5b3c', s * 1.05, 1.5, 0, 0.16, 2.2, 0.16); b.add('spike', '#d9685a', 0, 2.95, 0, 1.6, 1, 1.6, 0, PI / 4).add('cyl', '#8a5b3c', 0, 2.1, 0, 0.08, 2.1, 0.08, 0, 0, PI / 2); this.cyl(0, 0, 1.25, -1, 0.9);
    // Acorn Hall
    const h = this.b(-15, -10); h.add('ball', '#d99a55', -15, 2.8, -10, 4, 3.8, 4, 0, 0, 0, 0.06).add('cap', '#7c4f31', -15, 4.1, -10, 4.7, 3.3, 4.7, 0, 0, 0, 0.12).add('drum', '#64402a', -15, 4.1, -10, 4.8, 0.5, 4.8).add('cyl', '#5a3820', -14.8, 8, -10, 0.35, 1.6, 0.35, 0, 0, -0.25).add('box', '#6b412a', -12.6, 1.2, -7.3, 1.6, 2.5, 0.5, 0, 0.75).add('ico', '#ffc928', -12.1, 1.2, -7.4, 0.12); this.glow.add('ball', '#ffe08c', -15.9, 2.6, -6.3, 0.6, 0.7, 0.2).add('ball', '#ffe08c', -11.3, 2.6, -11.3, 0.2, 0.7, 0.6); this.cyl(-15, -10, 4.2, -1, 7);
    this.house(15, -14, 2.6, 2.3, '#ffeed3', '#e2745f'); this.house(-19, 9, 2.4, 2.4, '#f3e3f2', '#7f78c9'); this.house(9, 25, 2.6, 2.2, '#e9f3df', '#e6a04a', -1);
    // Tansy's shop
    const s = this.b(10, -3); s.add('box', '#a56b43', 10, 0.55, -3, 3.4, 1.1, 1.1); for (const k of [-1, 1]) s.add('box', '#8a5b3c', 10 + k * 1.6, 1.5, -3.4, 0.14, 3, 0.14); for (let i = 0; i < 6; i++) s.add('box', i % 2 ? '#fff6e6' : '#e85d6c', 8.4 + i * 0.64, 3, -2.9, 0.64, 0.12, 2.3, 0.25, 0, 0, 0.02); s.add('ico', '#e85d6c', 9.2, 1.25, -2.9, 0.2).add('ico', '#8c6fd1', 9.7, 1.25, -2.7, 0.18).add('ico', '#f2a83a', 10.6, 1.28, -2.9, 0.22).add('ico', '#6fbf73', 11.1, 1.25, -2.8, 0.18); this.box(10, -3, 1.7, 0.55, -1, 1.1);
    // mill by the pond
    const m = this.b(29, 4); m.add('taper', '#fff1da', 27.5, 2.6, 2.5, 2.6, 5.6, 2.6, 0, 0, 0, 0.04).add('cone', '#c5533f', 27.5, 6.5, 2.5, 2.6, 2.6, 2.6); this.cyl(27.5, 2.5, 2.5, -1, 7); this.wheel = new T.Group(); this.wheel.position.set(24.6, 1.4, 5); const w = new Builder(2); for (let i = 0; i < 8; i++) w.add('box', i % 2 ? '#a56b43' : '#8a5b3c', Math.cos(i * PI / 4) * 0.95, Math.sin(i * PI / 4) * 0.95, 0, 2, 0.16, 0.7, 0, 0, i * PI / 4); w.add('ring', '#8a5b3c', 0, 0, 0, 1.8, 1.8, 1.2); this.wheel.add(w.mesh()); this.scene.add(this.wheel);
    for (let i = 0; i < 7; i++) { const a = i * 0.95; b.add('drum', '#5fae5b', POND.x + Math.cos(a) * 4.5, POND.y + 0.05, POND.z + Math.sin(a) * 4.2, 0.6, 0.06, 0.6); if (i % 2) b.add('ico', '#ff9fc4', POND.x + Math.cos(a) * 4.5, POND.y + 0.2, POND.z + Math.sin(a) * 4.2, 0.2, 0.16, 0.2); }
    // training logs
    this.dummies = [[-9, 3], [-11.5, 4.5]]; for (const [x, z] of this.dummies) this.b(x, z).add('drum', '#c49464', x, 0.08, z, 1.1, 0.16, 1.1);
    for (let i = 0; i < 5; i++) { b.add('box', '#a9764f', 6 + i * 1.5, 0.55, 21, 0.16, 1.1, 0.16).add('box', '#c08a5c', 6.75 + i * 1.5, 0.75, 21, 1.5, 0.13, 0.08); }
    for (const [x, z] of [[-3, 8], [4, 9], [-5, -7], [5, -10], [-3, -22], [4, -34], [-14, -48], [-6, -58], [-22, -72], [-32, -100], [-12, -118], [-2, -140], [2, -152]]) this.lantern(x, z);
    // steps up to the first Memory Light's pedestal
    b.add('drum', '#c9c1b5', -7, 0.2, 19, 1.7, 0.5, 1.7, 0, 0, 0, 0.12).add('drum', '#ddd6ca', -7, 0.5, 19, 1.1, 0.4, 1.1, 0, 0, 0, 0.1); this.cyl(-7, 19, 1.7, -1, 0.45);
    // the Murk's thorns, which block the way north until Wren is safe
    this.gate = new T.Group(); const g = new Builder(5); for (let i = 0; i < 26; i++) { const x = -11 + i * 0.95; g.add('spike', i % 2 ? '#3a1b4d' : '#251032', x, landHeight(x, -30) + 1, -30 + Math.sin(i * 2) * 0.6, 0.55, 3.4, 0.55, Math.sin(i * 1.7) * 0.5, i, Math.cos(i * 2.3) * 0.5, 0.2); } this.gate.add(g.mesh()); this.scene.add(this.gate); this.gateSolid = this.box(0, -30, 14, 0.8, -3, 7, { thin: true });
    for (let i = 0; i < 9; i++) this.coin(0, 0.7, -8 - i * 2.4); for (let i = 0; i < 8; i++) this.coin(POND.x + Math.cos(i * 0.785) * 9.4, 0.7, POND.z + Math.sin(i * 0.785) * 9.4); for (const [x, z] of [[-24, 4], [-24, 14], [15, 24], [3, 27], [20, -19], [-20, -18]]) this.coin(x, landHeight(x, z) + 0.7, z);
    for (let i = 0; i < 9; i++) this.coin(-1.5 - i * 1.45, landHeight(-1.5 - i * 1.45, -29 - i * 3.8) + 0.7, -29 - i * 3.8);
  }

  // ---------- 2. Mushroom Hollow ----------
  hollow() {
    const gy = -1; this.bouncers = [];
    MUSH.forEach(([x, z, h, r], i) => { this.mushroom(x, z, gy, gy + h, r, ['#ff6f7d', '#ff8f5c', '#ffb545', '#ff7fb2'][i]); const s = this.cyl(x, z, r, gy + h - 0.35, gy + h, { bounce: true, thin: true }); this.bouncers.push(s); });
    const y = gy, G = GRAND, b = this.b(G.x, G.z);
    b.add('taper', '#fbe6cb', G.x, y + 5.8, G.z, 3, 12, 3, 0, 0, 0, 0.05).add('cap', '#9a63d8', G.x, y + 11.2, G.z, 7.4, 1.8, 7.4, 0, 0, 0, 0.09).add('drum', '#e9d2ff', G.x, y + 11.15, G.z, 6.6, 0.3, 6.6).add('drum', '#b684ea', G.x, y + 12.85, G.z, 5.2, 0.3, 5.2, 0, 0, 0, 0.05);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; b.add('cap', '#fbe9ff', G.x + Math.cos(a) * 5.9, y + 12.15, G.z + Math.sin(a) * 5.9, 0.8, 0.35, 0.8, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); }
    this.cyl(G.x, G.z, 2.6, y - 1, y + 11.2); this.cyl(G.x, G.z, G.r, y + 11.4, y + G.top);
    // glowing dwarf mushrooms and hanging spores
    const r = this.rand; for (let i = 0; i < 30; i++) { const a = r() * TAU, d = 9 + r() * 19, x = HOLLOW.x + Math.cos(a) * d, z = HOLLOW.z + Math.sin(a) * d; if (pathDist(x, z) < 3 || edgeDist(x, z) < 2 || hyp(x - G.x, z - G.z) < 5 || MUSH.some((m) => hyp(m[0] - x, m[1] - z) < 3.2)) continue; const h = 0.5 + r() * 1.6, gy = landHeight(x, z); this.mushroom(x, z, gy, gy + h, 0.35 + h * 0.4, ['#5fd6c4', '#ff8fb0', '#8fb7ff', '#ffcf5c'][i % 4], h > 1.1); this.glow.add('ico', '#d6fff2', x + 0.6, gy + 0.18, z + 0.3, 0.1); }
    MUSH.forEach(([x, z, h], i) => { this.coin(x, gy + h + 2.6, z); const n = MUSH[i + 1] || [G.x + 5, G.z, G.top]; this.coin((x + n[0]) / 2, gy + (h + n[2]) / 2 + 3.2, (z + n[1]) / 2); }); for (let i = 0; i < 6; i++) this.coin(G.x + Math.cos(i * 1.05) * 3.8, gy + G.top + 0.7, G.z + Math.sin(i * 1.05) * 3.8);
    for (let i = 0; i < 9; i++) this.coin(-20 - Math.sin(i * 0.4) * 10, landHeight(-20 - Math.sin(i * 0.4) * 10, -78 - i * 4) + 0.7, -78 - i * 4);
    for (let i = 0; i < 6; i++) this.coin(-14 + i * 4, landHeight(-14 + i * 4, -115 - i * 6) + 0.7, -115 - i * 6);
  }

  // ---------- 3. Forgotten Temple. All heights below are above the temple's ground. ----------
  temple() {
    const X = TEMPLE.x, Z = TEMPLE.z, Y = TEMPLE.y, S1 = '#d8cba6', S2 = '#bfae86', S3 = '#9d8d6c', b = this.b(X, Z);
    const block = (x, z, hx, hz, y0, y1, c = S1, o) => { this.b(X + x, Z + z).add('box', c, X + x, Y + (y0 + y1) / 2, Z + z, hx * 2, y1 - y0, hz * 2, 0, 0, 0, 0.05).add('box', S2, X + x, Y + y1 - 0.14, Z + z, hx * 2 + 0.24, 0.3, hz * 2 + 0.24, 0, 0, 0, 0.05); return this.box(X + x, Z + z, hx, hz, Y + y0, Y + y1, o); };
    block(0, 0, 9, 9, -1, 15); block(0, 0, 4.5, 4.5, 15, 18); block(0, 11, 9, 2, -1, 5); // body, crown, front terrace
    for (let y = 3; y < 15; y += 3) b.add('box', S3, X, Y + y, Z, 18.25, 0.35, 18.25); // carved bands
    // east side: broken steps
    this.steps = [];
    const plat = (x, z, hx, hz, top, o = {}) => { const g = new T.Group(); g.add(new Builder(4).add('box', o.crumble ? '#c9a27a' : S1, 0, -0.25, 0, hx * 2, 0.5, hz * 2, 0, 0, 0, 0.12).add('box', o.crumble ? '#a87b58' : S2, 0, -0.6, 0, hx * 1.5, 0.4, hz * 1.5).mesh(MAT.cut)); if (o.crumble) g.add(new Builder(2).add('box', '#7c543b', 0.2, 0.01, 0.1, hx * 1.4, 0.03, 0.09, 0, 0.6).add('box', '#7c543b', -0.3, 0.01, -0.2, hx * 0.9, 0.03, 0.08, 0, -0.8).mesh(MAT.cut)); if (o.move) g.add(new Builder(3).add('octa', '#7fe0ff', 0, -0.75, 0, 0.35, 0.3, 0.35).mesh(MAT.glow, false)); this.scene.add(g); const s = this.box(X + x, Z + z, hx, hz, Y + top - 0.7, Y + top, { thin: true, mesh: g, baseX: X + x, baseY: Y + top, ...o }); g.position.set(X + x, Y + top, Z + z); this.movers.push(s); return s; };
    plat(12, 8, 1.7, 1.7, 5.8); plat(12, 3, 1.6, 1.6, 6.6, { crumble: true }); plat(12, -1.9, 1.6, 1.6, 7.4, { crumble: true });
    block(11.6, -9.6, 2.7, 3.6, 6.4, 8.2); // north-east ledge
    plat(3.75, -11.4, 1.7, 1.7, 8.6, { move: true, amp: 2.1, speed: 0.8, phase: 0 }); plat(-4, -11.4, 1.7, 1.7, 9, { move: true, amp: 1.8, speed: 0.8, phase: 0.6 });
    block(-11.6, -7.6, 2.6, 5.6, 7.6, 9.5); // north-west ledge
    // stairs to the top
    block(-3.2, 5.6, 1.1, 1.1, 15, 16); block(-0.9, 5.6, 1.2, 1.1, 15, 17); block(0, 0, 1.2, 1.2, 18, 18.4, '#efe6c8');
    for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { b.add('taper', S1, X + x, Y + 19.8, Z + z, 0.42, 3.6, 0.42); this.cyl(X + x, Z + z, 0.4, Y + 18, Y + 21.5, { thin: true }); } b.add('spike', '#5f9f94', X, Y + 23.3, Z, 6.8, 3.4, 6.8, 0, PI / 4, 0, 0.1);
    // vines: exactly as wide as the area that can be climbed
    this.bellVine = this.vine(X - 4.5, Z + 13, 0, 1, 4.2, Y, Y + 5); this.vine(X - 9, Z - 5, -1, 0, 4, Y + 9.5, Y + 15);
    // bells on posts
    this.bells = [[-13, 17], [13, 17]].map(([x, z], i) => { const p = this.b(X + x, Z + z); p.add('taper', '#8a6a4a', X + x, Y + 2.6, Z + z, 0.28, 5.4, 0.28).add('box', '#8a6a4a', X + x, Y + 5.1, Z + z + 0.6, 0.24, 0.24, 1.6); this.cyl(X + x, Z + z, 0.35, Y - 1, Y + 5.2, { thin: true }); const g = new T.Group(); g.position.set(X + x, Y + 4.9, Z + z + 1.1); g.add(new Builder(3).add('cap', '#e8b33a', 0, -0.75, 0, 0.55, 0.75, 0.55).add('drum', '#c98e22', 0, -0.75, 0, 0.66, 0.16, 0.66).add('ico', '#8a5b1c', 0, -0.95, 0, 0.17).mesh()); this.scene.add(g); return { i, g, x: X + x, y: Y + 4.2, z: Z + z + 1.1, rung: false, t: 0 }; });
    // the harder side path, for extra coins
    for (const [x, z, h] of [[-11.6, 14.5, 5.9], [-14.6, 11.4, 7], [-16.2, 7, 8.1], [-16.2, 2.2, 9.2]]) { plat(x, z, 0.95, 0.95, h); this.coin(X + x, Y + h + 0.7, Z + z); }
    plat(-15.6, -2, 1.2, 1.2, 9.5); this.chestAt = { temple: [X - 12.5, Y + 9.5, Z - 11.8] };
    // fallen stones and columns
    for (const [x, z, a] of [[-17, 9, 0.4], [18, 6, 1.2], [19, -8, 2], [-19, -12, 0.9], [7, 20, 0]]) { this.b(X + x, Z + z).add('cyl', S2, X + x, Y + 0.5, Z + z, 0.7, 3, 0.7, PI / 2, 0, a).add('box', S3, X + x + 1.8, Y + 0.3, Z + z + 1, 1.4, 1, 1.2, 0.2, a, 0.1); this.cyl(X + x, Z + z, 1, Y - 1, Y + 1.1, { thin: true }); }
    for (const x of [-5, 5]) { b.add('box', S2, X + x, Y + 0.6, Z + 24, 1.5, 1.4, 1.5).add('taper', S1, X + x, Y + 2.8, Z + 24, 0.55, 3.2, 0.55).add('ball', '#6ec2b4', X + x, Y + 4.8, Z + 24, 0.6); this.box(X + x, Z + 24, 0.8, 0.8, Y - 1, Y + 5, { thin: true }); }
    for (const [x, y, z] of [[-6, 5.7, 11], [-2, 5.7, 11], [2, 5.7, 11], [6, 5.7, 11], [12, 6.6, 8], [12, 7.4, 3], [12, 8.2, -1.9], [11.6, 9, -9.6], [3.75, 9.5, -11.4], [-4, 9.9, -11.4], [-11.6, 10.3, -9], [-7, 15.8, 0], [-7, 15.8, 7], [0, 15.8, 7.4], [7, 15.8, 3], [7, 15.8, -6], [0, 15.8, -7]]) this.coin(X + x, Y + y, Z + z);
  }
  vine(x, z, nx, nz, w, y0, y1) {
    const g = new T.Group(), b = new Builder(12), r = this.rand, h = y1 - y0; g.position.set(x, y0, z); g.rotation.y = Math.atan2(nx, nz); // drawn in the wall's plane, facing outwards
    b.add('box', '#3c8748', 0, h / 2, 0.05, w, h, 0.1, 0, 0, 0, 0.12); for (let i = 0; i < w * h * 3.2; i++) { const lx = (r() - 0.5) * (w - 0.5), ly = 0.2 + r() * (h - 0.35); b.add('leaf', ['#8fe05a', '#6ccf55', '#b8ef6c', '#58b84f'][i % 4], lx, ly, 0.16 + r() * 0.12, 0.24, 0.3, 0.07, 0.35, 0, (r() - 0.5) * 1.2, 0.12); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.add('ico', i % 2 ? '#ffe07a' : '#fff4c9', s * (w / 2 - 0.13), 0.4 + i * h / 6, 0.24, 0.12); // glowing flowers mark both edges
    g.add(b.mesh()); this.scene.add(g); const v = { x, z, nx, nz, w, y0, y1, g, off: false }; this.vines.push(v); return v;
  }

  // ---------- the Hollow Tree, a secret ----------
  tree() {
    const { x, z } = TREE, y = landHeight(x, z), b = this.b(x, z);
    for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35; if (i === 0 || i === 8) continue; b.add('taper', i % 2 ? '#8a5b3c' : '#7b4f35', x + Math.cos(a) * 4, y + 5, z + Math.sin(a) * 4, 1.6, 11, 1.6, 0, 0, 0, 0.1).add('ico', '#6d4630', x + Math.cos(a) * 5.8, y + 0.2, z + Math.sin(a) * 5.8, 1.8, 0.8, 1.2, 0, -a); this.cyl(x + Math.cos(a) * 4, z + Math.sin(a) * 4, 1.5, y - 1, y + 10, { thin: true }); }
    b.sway = 0.3; for (let i = 0; i < 8; i++) { const a = i * 0.785; b.add('ball', ['#58ab4c', '#76c257', '#e8b84a'][i % 3], x + Math.cos(a) * 4.6, y + 12 + (i % 3), z + Math.sin(a) * 4.6, 3.8, 3, 3.8, 0, a, 0, 0.1); } b.add('ball', '#95d367', x, y + 15, z, 4.6, 3, 4.6); b.sway = 0;
    this.chestAt.tree = [x, y, z]; for (let i = 0; i < 8; i++) this.coin(-42 - i * 3, landHeight(-42 - i * 3, -80 + i * 2.1) + 0.7, -80 + i * 2.1);
    for (let i = 0; i < 5; i++) { const a = i * 1.25; this.glow.add('octa', '#ffe08c', x + Math.cos(a) * 2, y + 4 + i * 0.5, z + Math.sin(a) * 2, 0.12, 0.18, 0.12); } const h = halo(0xffc65c, 9, 0.35); h.position.set(x, y + 3, z); this.scene.add(h);
  }

  // ---------- 4. Crystal Waterfalls ----------
  arena() {
    const { x, z } = ARENA, r = this.rand, b = this.b(x, z);
    for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, k = Math.sin(a); if (k < -0.55) continue; const d = 19.4 + r(), h = 1.4 + r() * 2; b.add('rock', ['#6d7b93', '#8593aa', '#596780'][i % 3], x + Math.cos(a) * d, h * 0.3, z + k * d, 1.7, h, 1.5, r(), r() * 6, 0, 0.1); if (i % 4 === 0) { b.add('octa', '#7fdcff', x + Math.cos(a) * (d + 0.8), h + 0.8, z + k * (d + 0.8), 0.5, 1.6, 0.5, 0.2, i, 0.25, 0.15); } }
    // the cliff behind the boss and its dry falls
    for (let i = 0; i < 15; i++) { const u = (i - 7) * 3.1, h = 17 - Math.abs(i - 7) * 0.9 + r() * 3; if (Math.abs(i - 7) < 2) continue; b.add('rock', ['#5c6985', '#74819b', '#4b5872'][i % 3], x + u, h * 0.35, z - 24 - r() * 2, 2.9, h * 0.75, 3, r() * 0.3, r() * 6, 0, 0.12).add('ball', '#5da564', x + u, h * 1.08, z - 24, 2.5, 0.9, 2.4, 0, i); }
    b.add('box', '#3e4a66', x, 6, z - 26.5, 12, 16, 3, 0, 0, 0, 0.12).add('box', '#50607f', x, 14.2, z - 25.5, 9.5, 1, 4); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add('octa', ['#a9ecff', '#7fcfff'][i % 2], x + s * (6.4 + i * 0.9), 2 + i * 2.6, z - 21.6, 0.7, 2.1, 0.7, 0.3, i, s * 0.5, 0.15);
    this.falls = new T.Group(); this.fallMat = new T.ShaderMaterial({ uniforms: { uT: uTime }, transparent: true, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uT; varying vec2 v; void main(){ float c = floor(v.x * 14.); float s = fract(sin(c * 91.7) * 437.5); float y = floor((v.y + uT * (.55 + s * .4)) * 9. + s * 9.); float k = fract(sin(y * 12.9 + c * 78.2) * 43758.5); vec3 a = mix(vec3(.22, .66, .9), vec3(.86, .98, 1.), k * k); gl_FragColor = vec4(pow(a, vec3(1.0)), .94); }' });
    const f = new T.Mesh(new T.PlaneGeometry(8, 15), this.fallMat); f.position.set(x, 6.8, z - 23.4); f.rotation.x = -0.06; const pool = new T.Mesh(new T.CircleGeometry(8.5, 18), new T.MeshLambertMaterial({ color: 0x55cdec, flatShading: true })); pool.rotation.x = -PI / 2; pool.position.set(x, 0.09, z - 16); const mist = halo(0xd8f6ff, 13, 0.45); mist.position.set(x, 2, z - 20); this.falls.add(f, pool, mist); this.falls.visible = false; this.scene.add(this.falls);
    this.boundary = one('ring', '#8fe4ff', 0, 0, 0, ARENA.r + 0.5, ARENA.r + 0.5, 0.25, PI / 2).mesh(MAT.glow, false); this.boundary.position.set(x, 0.02, z); this.boundary.scale.set(1, 0.14, 1);
  }

  // ---------- trees, grass, flowers ----------
  scatter() {
    const r = this.rand, keep = [[0, 0, 13], [-15, -10, 7], [15, -14, 5], [-19, 9, 5], [9, 25, 5], [10, -3, 5], [27.5, 2.5, 5], [POND.x, POND.z, 10], [-7, 19, 4], [-9, 4, 6], [HOLLOW.x, HOLLOW.z, 22], [TEMPLE.x, TEMPLE.z, 31], [0, 16, 7], [8, -150, 9], [TREE.x, TREE.z, 8]];
    const ok = (x, z, pd, e) => edgeDist(x, z) > e && pathDist(x, z) > pd && !keep.some((k) => hyp(x - k[0], z - k[1]) < k[2]);
    let n = 0; for (let i = 0; i < 2400 && n < 130; i++) { const x = -92 + r() * 140, z = -212 + r() * 254; if (!ok(x, z, 4, 1.6) || this.solids.some((s) => s.t === 'cyl' && hyp(s.x - x, s.z - z) < 3)) continue; const k = r(); this.treeAt(x, z, 0.9 + r() * 0.8, z < -135 ? (k < 0.6 ? 'gold' : 'round') : z < -55 ? (k < 0.7 ? 'pine' : 'pink') : k < 0.5 ? 'round' : k < 0.75 ? 'pine' : 'pink'); n++; }
    for (let i = 0; i < 260; i++) { const x = -92 + r() * 140, z = -212 + r() * 254; if (edgeDist(x, z) < 1 || pathDist(x, z) < 3 || hyp(x, z) < 8 || hyp(x - POND.x, z - POND.z) < POND.r + 1 || this.solids.some((s) => this.inside(s, x, z, 0.6))) continue; const y = landHeight(x, z), b = this.b(x, z); if (i % 5 === 0) b.add('rock', '#a59d98', x, y + 0.15, z, 0.4 + r() * 0.5, 0.35, 0.45, r(), r() * 6); else if (i % 3 === 0) { b.sway = 0.4; b.add('ball', '#5cae55', x, y + 0.35, z, 0.7, 0.55, 0.7, 0, r() * 6, 0, 0.13).add('ball', '#7fc75f', x + 0.5, y + 0.25, z + 0.2, 0.5, 0.4, 0.5, 0, 0, 0, 0.13); } else for (let k = 0; k < 4; k++) { const fx = x + (r() - 0.5) * 2, fz = z + (r() - 0.5) * 2, fy = landHeight(fx, fz); b.sway = 0.6; b.add('cyl', '#5cae55', fx, fy + 0.2, fz, 0.025, 0.42, 0.025).add('ico', ['#ff8fb4', '#ffd34f', '#ffffff', '#b79bff', '#ff8a5c'][i % 5], fx, fy + 0.46, fz, 0.14, 0.1, 0.14); } }
    this.sowGrass(3200, () => [-92 + r() * 140, -212 + r() * 254], (x, z) => !(edgeDist(x, z) < 0.6 || pathDist(x, z) < 2.8 || hyp(x, z) < 7.5 || hyp(x - POND.x, z - POND.z) < POND.r + 0.6 || (Math.abs(x - TEMPLE.x) < 10 && z - TEMPLE.z < 14 && z - TEMPLE.z > -10)), 0, (x, z, i) => hyp(x - HOLLOW.x, z - HOLLOW.z) < 38 ? '#58bd92' : z < -138 ? '#b4c66a' : ['#7cc64e', '#92d556', '#6ab548'][i % 3]);
    // far floating islands: the other broken pieces of the valley
    for (const [x, y, z, s, a, c2] of [[-190, -18, -40, 26, '#4fae7a', '#f0703a'], [150, -8, -150, 24, '#f4f6fa', '#9ed8f0'], [120, -26, 60, 20, '#ebc48a', '#c9714a'], [-150, 14, -230, 22, '#8fd9b6', '#f28c8c'], [40, 30, -330, 26, '#c3d3c6', '#e04fa8']]) { const b = new Builder(x + 400); b.add('drum', a, x, y, z, s, 3, s, 0, 0, 0, 0.08).add('cone', '#86624f', x, y - s * 0.75, z, s * 0.98, s * 1.4, s * 0.98, PI, 0, 0, 0.12); for (let i = 0; i < 6; i++) b.add(i % 2 ? 'cone' : 'rock', i % 2 ? c2 : a, x + Math.cos(i) * s * 0.55, y + 4, z + Math.sin(i * 1.7) * s * 0.55, 4, 8 + i * 1.6, 4); const m2 = b.mesh(MAT.solid, false); this.scene.add(m2); }
  }
  sowGrass(N, spot, ok, dx, tint) {
    const g = new Builder(3); g.sway = 1; for (let i = 0; i < 3; i++) g.add('spike', '#ffffff', (i - 1) * 0.11, 0.2, (i % 2) * 0.1, 0.05, 0.42 + (i % 2) * 0.12, 0.03, 0.12, i * 2, (i - 1) * -0.25, 0.12);
    const r = this.rand, tuft = g.geo(), patches = new Map(), col = new T.Color(); let c = 0; for (let i = 0; i < N * 3 && c < N; i++) { const [lx, z] = spot(), x = lx + dx; if (!ok(lx, z)) continue; const s = 0.8 + r() * 0.9; _m.compose(_p.set(x, landHeight(x, z) - 0.04, z), _q.setFromEuler(_e.set(0, r() * 6, 0)), _s.set(s, s, s)); const key = Math.floor(x / 32) + ',' + Math.floor(z / 32), at = patches.get(key) || { x: 0, y: 0, z: 0, list: [] }; patches.set(key, at); at.x += x; at.z += z; at.y += _p.y; c++; at.list.push([_m.clone(), col.set(tint(lx, z, i)).clone()]); }
    // one patch per 32 m square, so grass behind the camera or far away is not drawn
    this.grass = [...patches.values()].map((a) => { const n = a.list.length, geo = new T.BufferGeometry(); for (const k in tuft.attributes) geo.setAttribute(k, tuft.attributes[k]); geo.boundingSphere = new T.Sphere(new T.Vector3(a.x / n, a.y / n, a.z / n), 32); const m = new T.InstancedMesh(geo, MAT.solid, n); a.list.forEach(([mat, cl], i) => { m.setMatrixAt(i, mat); m.setColorAt(i, cl); }); m.receiveShadow = true; this.scene.add(m); return { m, n, at: geo.boundingSphere.center }; });
  }
  sky() {
    this.skyU = { a: { value: new T.Color('#4aa8ee') }, b: { value: new T.Color('#fbe3c4') }, s: { value: new T.Vector3(0.5, 0.5, 0.4).normalize() }, g: { value: new T.Color('#fff0c0') }, dk: { value: 0 }, dd: { value: new T.Vector3(0.02, 0.5, -0.86).normalize() } };
    this.dome = new T.Mesh(new T.IcosahedronGeometry(520, 4), new T.ShaderMaterial({ uniforms: this.skyU, side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 a, b, s, g, dd; uniform float dk; varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = mix(b, a, smoothstep(-.05, .55, n.y)); float k = max(dot(n, s), 0.); c += g * (pow(k, 8.) * .18 + smoothstep(.9975, .9985, k)); float q = dot(n, dd) + sin(floor(atan(n.x, -n.z) * 30.) * 2.4) * .0018 + sin(floor(n.y * 34.) * 3.1) * .0018; vec2 st = vec2(atan(n.x, -n.z), n.y) * 95., sf = fract(st) - .5; float sr = fract(sin(dot(floor(st), vec2(12.99, 78.23))) * 4375.5); c = mix(c, vec3(.03, .02, .09) + step(.9, sr) * step(length(sf), .16) * vec3(.8, .8, 1.), dk * step(.986, q)); gl_FragColor = vec4(c, 1.);\n#include <encodings_fragment>\n }' })); this.dome.renderOrder = -10; G.sky = this; G.scene.add(this.dome);
    const b = new Builder(6); for (let i = 0; i < 5; i++) b.add('ball', '#ffffff', (i - 2) * 1.1, Math.sin(i * 2) * 0.3, Math.cos(i * 3) * 0.4, 1.2 + (i % 2) * 0.5, 0.8, 1, 0, i, 0, 0.03);
    const N = 28; this.cloudMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: 0x8892a8, transparent: true, opacity: 0.92 }); const m = this.clouds = new T.InstancedMesh(b.geo(), this.cloudMat, N), r = rng(9); for (let i = 0; i < N; i++) { const a = r() * TAU, d = 110 + r() * 260, low = i % 2, s = 7 + r() * 12; _m.compose(_p.set(Math.cos(a) * d, low ? -48 - r() * 16 : 50 + r() * 60, Math.sin(a) * d), _q.setFromEuler(_e.set(0, r() * 6, 0)), _s.set(s, s * 0.6, s * 0.8)); m.setMatrixAt(i, _m); } m.frustumCulled = false; G.scene.add(m);
  }
  common(dt, t, pl) {
    for (const g of this.grass) g.m.visible = hyp(g.at.x - pl.p.x, g.at.z - pl.p.z) < 95;
    for (const s of this.movers) {
      if (s.move) { const nx = s.baseX + Math.sin(t * s.speed + s.phase) * s.amp; s.vx = nx - s.x; s.x = nx; s.mesh.position.x = nx; }
      if (s.crumble) {
        if (pl.on === s && !s.crack) { s.crack = 0.001; Snd.play('crumble'); }
        if (s.crack) { s.crack += dt; const k = s.crack; s.mesh.position.x = s.baseX + (k < 1.1 ? Math.sin(k * 60) * 0.05 : 0); if (k > 1.1) { s.off = true; s.mesh.position.y = s.baseY - (k - 1.1) ** 2 * 14; s.mesh.visible = k < 2.2; } if (k > 3.2) { s.crack = 0; s.off = false; s.mesh.visible = true; s.mesh.position.y = s.baseY; } }
      }
    }
  }
  update(dt, t, pl) {
    this.common(dt, t, pl); this.wheel.rotation.z -= dt * 0.7;
    for (const b of this.bells) { b.t = Math.max(0, b.t - dt); b.g.rotation.x = Math.sin(b.t * 14) * b.t * 0.3; }
  }
}
