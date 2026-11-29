// Paper prop kit. Each function adds folded/cut paper geometry to a Mesh and returns colliders.
// Colliders: {kind:'box', min:[x,y,z], max:[x,y,z]} or {kind:'cyl', x, z, r, y0, y1}.
import { shade, mix } from '../core/math.js';
import { hex } from './colours.js';

const G = (c, f) => shade(c, f);
export function tree(m, rng, x, z, y, kind, sc, pal) {
  const trunk = hex('#8a6440'), leaf = pal.leaf || hex('#6fae55');
  m.setPaper('kraft');
  const th = (kind === 'oak' ? 5 : 3.4) * sc;
  m.prism(x, z, y, y + th, 0.55 * sc, 0.38 * sc, 5, trunk, { yaw: rng.next() });
  m.setPaper(kind === 'pine' ? 'cardstock' : 'tissue');
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) m.cone(x, z, y + th * 0.6 + i * 1.7 * sc, y + th * 0.6 + i * 1.7 * sc + 3 * sc, (3 - i * 0.7) * sc, 6, G(leaf, 0.85 + i * 0.08), { yaw: rng.next() * 3 });
  } else if (kind === 'tall') {
    m.cone(x, z, y + th * 0.5, y + th + 9 * sc, 2.2 * sc, 4, G(leaf, 0.9), { yaw: rng.next() * 3 });
    m.cone(x, z, y + th * 1.2, y + th + 11 * sc, 1.4 * sc, 4, G(leaf, 1.05), { yaw: rng.next() * 3 + 0.4 });
  } else {
    const layers = kind === 'oak' ? 3 : 2;
    for (let i = 0; i < layers; i++) {
      const r = (kind === 'oak' ? 4.8 : 2.8) * sc * (1 - i * 0.22);
      const yb = y + th - 0.6 * sc + i * 1.6 * sc;
      m.prism(x, z, yb, yb + 1.4 * sc, r * 0.7, r, 7, G(leaf, 0.86 + i * 0.07), { yaw: rng.next() * 3, cap: false });
      m.cone(x, z, yb + 1.4 * sc, yb + 2.8 * sc, r, 7, G(leaf, 0.95 + i * 0.05), { yaw: rng.next() * 3 });
    }
  }
  return [{ kind: 'cyl', x, z, r: 0.7 * sc, y0: y - 1, y1: y + th + 2 }];
}
export function flower(m, rng, x, z, y, kind, sc = 1) {
  const cols = { dandelion: ['#f4efd8', '#e8c44a'], tulip: ['#e8607a', '#f0a040'], daisy: ['#ffffff', '#f2c94a'], reed: ['#a8c070', '#6a8a40'] }[kind] || ['#e87aa0', '#f2c94a'];
  const stem = hex('#5f9a4a'), petal = hex(cols[0]), heart = hex(cols[1]);
  const h = (kind === 'reed' ? 2.4 : 1.2) * sc * rng.range(0.8, 1.3);
  m.setPaper('crepe'); m.prism(x, z, y, y + h, 0.06 * sc, 0.05 * sc, 3, stem, { cap: false });
  if (kind === 'reed') { m.cone(x, z, y + h, y + h + 0.8 * sc, 0.12 * sc, 3, heart); return; }
  m.setPaper(kind === 'dandelion' ? 'tissue' : 'crepe');
  const n = kind === 'tulip' ? 3 : 6, r = 0.45 * sc;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.next();
    const tip = [x + Math.cos(a) * r, y + h + (kind === 'tulip' ? 0.45 * sc : 0.08), z + Math.sin(a) * r];
    const l = [x + Math.cos(a - 0.5) * r * 0.45, y + h, z + Math.sin(a - 0.5) * r * 0.45], rr = [x + Math.cos(a + 0.5) * r * 0.45, y + h, z + Math.sin(a + 0.5) * r * 0.45];
    m.tri([x, y + h, z], l, tip, petal); m.tri([x, y + h, z], tip, rr, G(petal, 0.92));
  }
  m.prism(x, z, y + h, y + h + 0.12 * sc, 0.12 * sc, 0.1 * sc, 5, heart);
}
// Giant flower: a platform you can stand on.
export function giantFlower(m, rng, x, z, y, height, kind, colour) {
  const stem = hex('#4f8a3a'), petal = colour || hex(kind === 'tulip' ? '#e8607a' : '#f6f2ea');
  m.setPaper('crepe'); m.prism(x, z, y, y + height, 0.7, 0.55, 6, stem, { cap: false });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + rng.next(); m.cutout(leafShape(x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, a, 1.8), y + height * (0.3 + i * 0.15), 0.05, G(stem, 1.1)); }
  m.setPaper(kind === 'tulip' ? 'crepe' : 'tissue');
  const n = 8, r = 3.6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p0 = [x, y + height, z], p1 = [x + Math.cos(a - 0.3) * r, y + height + 0.6, z + Math.sin(a - 0.3) * r], p2 = [x + Math.cos(a + 0.3) * r, y + height + 0.6, z + Math.sin(a + 0.3) * r];
    const tip = [x + Math.cos(a) * r * 1.15, y + height + 1.3, z + Math.sin(a) * r * 1.15];
    m.tri(p0, p1, p2, G(petal, 0.95 + (i % 2) * 0.08)); m.tri(p1, tip, p2, G(petal, 1.02));
  }
  m.prism(x, z, y + height, y + height + 0.35, 1.1, 0.9, 7, hex('#f2c94a'));
  // A broad leaf half-way up: a stepping platform.
  const cols = [{ kind: 'cyl', x, z, r: 0.8, y0: y - 1, y1: y + height - 0.4 }, { kind: 'box', min: [x - 2.6, y + height - 0.4, z - 2.6], max: [x + 2.6, y + height + 0.4, z + 2.6] }];
  if (height > 4) {
    const a = rng.next() * 6.28, lx = x + Math.cos(a) * 2.6, lz = z + Math.sin(a) * 2.6, ly = y + height * 0.5;
    m.setPaper('crepe'); m.box([lx, ly, lz], [2, 0.25, 2], G(stem, 1.2), { yaw: a, rng, wobble: 0.1 });
    cols.push({ kind: 'box', min: [lx - 1, ly - 0.6, lz - 1], max: [lx + 1, ly + 0.12, lz + 1] });
  }
  return cols;
}
function leafShape(x, z, a, s) {
  const pts = []; for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; const r = s * (0.4 + 0.6 * Math.abs(Math.cos(t))); pts.push([x + Math.cos(t + a) * r * (i % 3 === 0 ? 1 : 0.45), z + Math.sin(t + a) * r * (i % 3 === 0 ? 1 : 0.45)]); }
  return pts;
}
export function house(m, rng, x, z, y, style, palette) {
  const wall = palette.walls[style % palette.walls.length], roof = palette.roofs[style % palette.roofs.length];
  const w = rng.range(6, 8.5), d = rng.range(5.5, 7), h = rng.range(4, 5.5), yaw = 0;
  m.setPaper(style % 3 === 0 ? 'chiyogami' : 'cardstock');
  m.box([x, y + h / 2, z], [w, h, d], wall, { wobble: 0.15, rng });
  // Folded roof: a triangular prism, slightly overhanging.
  m.setPaper('cardstock');
  const ry = y + h, rh = rng.range(2.4, 3.4), ox = w / 2 + 0.5, oz = d / 2 + 0.5;
  const a = [x - ox, ry, z - oz], b = [x + ox, ry, z - oz], c = [x + ox, ry, z + oz], dd = [x - ox, ry, z + oz], r0 = [x - ox, ry + rh, z], r1 = [x + ox, ry + rh, z];
  m.quad(a, r0, r1, b, G(roof, 0.86)); m.quad(c, r1, r0, dd, roof); m.tri(dd, r0, a, G(roof, 0.8)); m.tri(b, r1, c, G(roof, 0.8));
  // Cut-out windows and a door: thin darker paper panels (lit from inside at dusk).
  m.setPaper('tissue');
  const glow = hex('#f6d27a');
  for (const sx of [-w / 4, w / 4]) m.quad([x + sx - 0.6, y + h * 0.55, z + d / 2 + 0.03], [x + sx + 0.6, y + h * 0.55, z + d / 2 + 0.03], [x + sx + 0.6, y + h * 0.8, z + d / 2 + 0.03], [x + sx - 0.6, y + h * 0.8, z + d / 2 + 0.03], glow);
  m.setPaper('kraft'); m.quad([x - 0.7, y, z + d / 2 + 0.04], [x + 0.7, y, z + d / 2 + 0.04], [x + 0.7, y + 2.2, z + d / 2 + 0.04], [x - 0.7, y + 2.2, z + d / 2 + 0.04], hex('#7a5034'));
  m.setPaper('cardstock'); m.box([x + w / 4, ry + rh * 0.6, z - d / 5], [0.8, rh, 0.8], hex('#b8503a'));
  return [{ kind: 'box', min: [x - w / 2, y - 1, z - d / 2], max: [x + w / 2, y + h, z + d / 2] }, { kind: 'box', min: [x - ox * 0.6, ry, z - oz * 0.4], max: [x + ox * 0.6, ry + rh * 0.55, z + oz * 0.4] }];
}
export function platform(m, rng, x, z, y0, size, col, paper = 'cardstock') {
  const [w, h, d] = size;
  m.setPaper(paper);
  m.box([x, y0 + h / 2, z], [w, h, d], col, { top: G(col, 1.12), wobble: 0.1, rng });
  // Layered sheet rim: two thin offset sheets around the top, like stacked paper.
  m.setPaper('washi');
  m.box([x, y0 + h - 0.08, z], [w + 0.3, 0.12, d + 0.3], G(col, 0.95), { wobble: 0.05, rng });
  return [{ kind: 'box', min: [x - w / 2, y0 - 1, z - d / 2], max: [x + w / 2, y0 + h, z + d / 2] }];
}
export function rock(m, rng, x, z, y, s, col) {
  m.setPaper('kraft'); const n = 5 + Math.floor(rng.next() * 3);
  m.prism(x, z, y - 0.2, y + s * 0.7, s, s * 0.55, n, col, { yaw: rng.next() * 3, colTop: G(col, 1.1) });
  return [{ kind: 'cyl', x, z, r: s * 0.8, y0: y - 1, y1: y + s * 0.7 }];
}
export function signpost(m, rng, x, z, y) {
  m.setPaper('kraft'); m.prism(x, z, y, y + 3, 0.15, 0.13, 4, hex('#8a6440'));
  m.setPaper('cardstock');
  m.box([x + 0.8, y + 2.5, z], [2.2, 0.6, 0.08], hex('#f3ead2')); m.box([x - 0.6, y + 1.9, z], [1.8, 0.5, 0.08], hex('#e8d4a0'));
  return [{ kind: 'cyl', x, z, r: 0.3, y0: y - 1, y1: y + 3 }];
}
export function mushroom(m, rng, x, z, y, s, col) {
  m.setPaper('cardstock'); m.prism(x, z, y, y + s * 1.6, s * 0.3, s * 0.25, 6, hex('#f3ead2'), { cap: false });
  m.setPaper('crepe'); m.prism(x, z, y + s * 1.5, y + s * 1.9, s * 1.2, s * 0.9, 8, col, { cap: false }); m.cone(x, z, y + s * 1.9, y + s * 2.5, s * 0.9, 8, G(col, 1.08));
  return [{ kind: 'cyl', x, z, r: s * 0.35, y0: y - 1, y1: y + s * 1.6 }, { kind: 'box', min: [x - s * 0.9, y + s * 1.5, z - s * 0.9], max: [x + s * 0.9, y + s * 2.1, z + s * 0.9] }];
}
export function tower(m, rng, x, z, y, h, col, roof) {
  m.setPaper('cardstock'); m.prism(x, z, y, y + h, 3, 2.6, 8, col, { cap: true });
  m.cone(x, z, y + h, y + h + 4, 3.4, 8, roof);
  for (let i = 0; i < Math.floor(h / 3); i++) { const a = i * 1.3; m.box([x + Math.cos(a) * 4, y + 1 + i * 3, z + Math.sin(a) * 4], [2.4, 0.5, 2.4], G(col, 0.9), { yaw: a }); }
  const cols = [{ kind: 'cyl', x, z, r: 3, y0: y - 1, y1: y + h }];
  for (let i = 0; i < Math.floor(h / 3); i++) { const a = i * 1.3, px = x + Math.cos(a) * 4, pz = z + Math.sin(a) * 4; cols.push({ kind: 'box', min: [px - 1.2, y + 0.75 + i * 3, pz - 1.2], max: [px + 1.2, y + 1.25 + i * 3, pz + 1.2] }); }
  return cols;
}
export function column(m, rng, x, z, y, h, col) {
  m.setPaper('parchment'); m.prism(x, z, y, y + h, 0.9, 0.8, 8, col); m.box([x, y + h + 0.2, z], [2.2, 0.4, 2.2], shade(col, 1.08));
  return [{ kind: 'cyl', x, z, r: 0.9, y0: y - 1, y1: y + h + 0.4 }];
}
export function lantern(m, x, z, y, col = hex('#f05a3a')) {
  m.setPaper('tissue'); m.prism(x, z, y, y + 0.7, 0.3, 0.38, 6, col, { cap: false }); m.prism(x, z, y + 0.7, y + 1.2, 0.38, 0.3, 6, shade(col, 1.1));
  m.setPaper('cardstock'); m.box([x, y + 1.25, z], [0.25, 0.1, 0.25], hex('#3a2a20'));
}
export function windmill(m, rng, x, z, y, col) {
  m.setPaper('cardstock'); m.prism(x, z, y, y + 8, 2, 1.3, 6, col); m.cone(x, z, y + 8, y + 10, 1.8, 6, hex('#b8503a'));
  return [{ kind: 'cyl', x, z, r: 2, y0: y - 1, y1: y + 8 }];
}
export function cloud(m, rng, x, y, z, s) {
  m.setPaper('tissue'); const c = hex('#ffffff');
  for (let i = 0; i < 4; i++) { const ox = (i - 1.5) * s * 0.8, r = s * (0.5 + rng.next() * 0.5); m.prism(x + ox, z, y, y + r * 0.6, r, r * 0.4, 7, shade(c, 0.94 + i * 0.02), { yaw: rng.next() }); }
}
export function arch(m, x, z, y, w, h, col) {
  m.setPaper('cardstock'); m.box([x - w / 2, y + h / 2, z], [1, h, 1.4], col); m.box([x + w / 2, y + h / 2, z], [1, h, 1.4], col); m.box([x, y + h + 0.4, z], [w + 1, 0.8, 1.6], mix(col, [1, 1, 1], 0.2));
  return [{ kind: 'box', min: [x - w / 2 - 0.5, y - 1, z - 0.7], max: [x - w / 2 + 0.5, y + h, z + 0.7] }, { kind: 'box', min: [x + w / 2 - 0.5, y - 1, z - 0.7], max: [x + w / 2 + 0.5, y + h, z + 0.7] }, { kind: 'box', min: [x - w / 2 - 1, y + h, z - 0.8], max: [x + w / 2 + 1, y + h + 0.8, z + 0.8] }];
}
