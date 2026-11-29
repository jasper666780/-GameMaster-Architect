// World builder: turns one page design entry into a playable world description.
// Pure (no WebGL), so it is unit-tested in Node. Output:
//   { page, meshes: {ground, props, water}, colliders, water, entities, spawn, bounds, env, heightAt(x,z), surfaceAt(x,z) }
import { Mesh } from '../render/mesh.js';
import { makeRng, makeNoise } from '../core/rng.js';
import { LAYOUTS } from './layouts.js';
import { colourOf, hex } from './colours.js';
import { shade, mix, clamp } from '../core/math.js';
import * as P from './props.js';

export const PAGE_W = 160, PAGE_D = 112; // page units; x -80..80, z -56..56
export const HX = PAGE_W / 2, HZ = PAGE_D / 2;
const CELL = 2;

const TIME_ENV = {
  dawn: { sun: [-0.8, 0.35, 0.3], sunCol: [1, 0.82, 0.75], sky: [0.98, 0.82, 0.85], ground: [0.6, 0.5, 0.5], fog: [0.96, 0.84, 0.86] },
  morning: { sun: [-0.5, 0.75, 0.4], sunCol: [1, 0.97, 0.9], sky: [0.78, 0.88, 0.98], ground: [0.55, 0.52, 0.45], fog: [0.86, 0.91, 0.97] },
  noon: { sun: [0.1, 1, 0.2], sunCol: [1, 1, 0.96], sky: [0.7, 0.85, 1], ground: [0.58, 0.55, 0.48], fog: [0.82, 0.9, 1] },
  afternoon: { sun: [0.6, 0.7, 0.3], sunCol: [1, 0.92, 0.78], sky: [0.82, 0.86, 0.9], ground: [0.55, 0.48, 0.38], fog: [0.9, 0.88, 0.82] },
  'golden hour': { sun: [0.85, 0.35, 0.3], sunCol: [1, 0.78, 0.5], sky: [0.98, 0.82, 0.62], ground: [0.55, 0.42, 0.32], fog: [0.98, 0.84, 0.66] },
  dusk: { sun: [0.9, 0.2, -0.3], sunCol: [0.9, 0.6, 0.7], sky: [0.6, 0.52, 0.75], ground: [0.38, 0.32, 0.4], fog: [0.62, 0.55, 0.72] },
  night: { sun: [0.3, 0.8, -0.4], sunCol: [0.55, 0.62, 0.9], sky: [0.25, 0.3, 0.5], ground: [0.22, 0.2, 0.28], fog: [0.2, 0.22, 0.38] },
  starlight: { sun: [-0.3, 0.8, 0.4], sunCol: [0.6, 0.65, 0.95], sky: [0.22, 0.24, 0.45], ground: [0.2, 0.2, 0.28], fog: [0.16, 0.17, 0.32] },
  overcast: { sun: [0.2, 1, 0.3], sunCol: [0.85, 0.87, 0.9], sky: [0.8, 0.82, 0.86], ground: [0.55, 0.55, 0.55], fog: [0.82, 0.83, 0.86] },
  storm: { sun: [0.3, 0.9, 0.2], sunCol: [0.6, 0.62, 0.7], sky: [0.45, 0.48, 0.56], ground: [0.32, 0.32, 0.36], fog: [0.44, 0.46, 0.52] },
  mist: { sun: [0.2, 0.9, 0.3], sunCol: [0.9, 0.92, 0.94], sky: [0.88, 0.9, 0.92], ground: [0.6, 0.62, 0.62], fog: [0.9, 0.91, 0.93], fogNear: 30, fogFar: 150 },
  aurora: { sun: [0.2, 0.8, 0.4], sunCol: [0.6, 0.9, 0.85], sky: [0.25, 0.4, 0.45], ground: [0.2, 0.25, 0.3], fog: [0.2, 0.3, 0.38] },
};
const ANIMAL_KIND = (a) => /bird|owl|crane|gull|falcon|eagle|swallow|parrot|pigeon|sparrow|penguin|duck|heron|phoenix/.test(a) ? 'bird'
  : /butterfly|moth|bee|firefly/.test(a) ? 'butterfly' : /fish|koi|dolphin|whale|ray|seahorse|jellyfish|octopus|turtle|tortoise|seal|crab|axolotl/.test(a) ? 'fish'
  : /rabbit|hare|mouse|hedgehog|jerboa|squirrel/.test(a) ? 'rabbit' : /frog|lizard|chameleon|scarab|beetle|scorpion|snail/.test(a) ? 'frog'
  : /deer|stag|reindeer|camel|goat|elephant|pony|qilin/.test(a) ? 'deer' : /dragon/.test(a) ? 'dragon' : 'cat';

export function buildWorld(entry, opts = {}) {
  const rng = makeRng(`world-${entry.page}`); const noise = makeNoise(`terrain-${entry.page}`);
  const L = LAYOUTS[entry.layout] || LAYOUTS.meadow; const B = entry.build || {};
  const palette = (entry.paper?.palette || ['cream']).map(colourOf);
  const groundCol = pickGround(entry, palette);
  const env = { ...TIME_ENV.morning, fogNear: 110, fogFar: 380, ...(TIME_ENV[entry.timeOfDay] || {}) };
  const void_ = ['sky', 'space', 'impossible'].includes(entry.layout);
  const waterLevel = -0.35; const waters = []; // {kind, deep, test(x,z)}

  // ---- terrain height ----
  const hills = (B.hills || []);
  const river = B.river || (L.water === 'river' || L.water === 'stream' ? { x: rng.range(-20, 20), width: L.water === 'stream' ? 8 : 16, wiggle: 10 } : null);
  const lake = B.pond ? { x: B.pond[0], z: B.pond[1], r: B.pond[2] } : L.water === 'lake' || L.water === 'pond' ? { x: rng.range(-15, 15), z: rng.range(-10, 10), r: L.water === 'pond' ? 10 : 24 } : null;
  const sea = L.water === 'sea' || L.water === 'deep';
  const islands = sea ? [{ x: -62, z: 0, r: 16 }, { x: 64, z: 0, r: 14 }, ...Array.from({ length: entry.layout === 'islands' ? 6 : 3 }, () => ({ x: rng.range(-40, 45), z: rng.range(-40, 40), r: rng.range(6, 12) }))] : [];
  if (B.island) islands.push({ x: B.island[0], z: B.island[1], r: B.island[2], small: true });
  const mountain = entry.layout === 'mountain' ? { x: rng.range(-10, 20), z: rng.range(-10, 10) } : null;
  const canyonX = entry.layout === 'canyon' ? rng.range(-10, 10) : null;
  const riverX = (z) => river.x + Math.sin(z * 0.06 + entry.page) * river.wiggle;

  function rawHeight(x, z) {
    let h = (noise(x * L.hillScale + 10, z * L.hillScale + 10) - 0.5) * 2 * L.hills * 4;
    for (const [hx, hz, r, hh] of hills) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1.6) h += hh * Math.exp(-d * d * 1.6); }
    if (entry.layout === 'dunes') h += Math.sin(x * 0.08 + z * 0.03) * 2.2 + Math.sin(z * 0.11) * 1.2;
    if (mountain) { const d = Math.hypot(x - mountain.x, z - mountain.z); h += Math.max(0, 24 - d * 0.55); }
    if (entry.layout === 'glacier') h = Math.round(h / 1.6) * 1.6 + 0.4;
    if (river || lake) h = Math.max(h, 0.15); // banks sit above the water line
    if (river) { const d = Math.abs(x - riverX(z)); if (d < river.width / 2 + 4) h = Math.min(h, -2.2 + clamp((d - river.width / 2) / 4, 0, 1) * (2.2 + Math.max(0, h))); }
    if (lake) { const d = Math.hypot(x - lake.x, z - lake.z); if (d < lake.r + 4) h = Math.min(h, -2.2 + clamp((d - lake.r) / 4, 0, 1) * (2.2 + Math.max(0, h))); }
    if (canyonX !== null) { const d = Math.abs(x - canyonX - Math.sin(z * 0.05) * 6); h = d < 9 ? -8 + d * 0.2 : h + 3; }
    if (sea) {
      let best = -4; for (const is of islands) { const d = Math.hypot(x - is.x, z - is.z) / is.r; if (d < 1.4) best = Math.max(best, (1 - d) * (is.small ? 1.5 : 3)); }
      h = entry.layout === 'underwater' ? -6 + h * 0.6 + Math.max(0, best) : best;
    }
    // Page border: everything settles flat to the page at the edges.
    const ex = clamp((HX - Math.abs(x)) / 6, 0, 1), ez = clamp((HZ - Math.abs(z)) / 6, 0, 1);
    return h * Math.min(ex, ez);
  }
  if (river) waters.push({ kind: 'river', deep: true, test: (x, z) => Math.abs(x - riverX(z)) < river.width / 2 + 0.5 });
  if (lake) waters.push({ kind: 'lake', deep: true, test: (x, z) => Math.hypot(x - lake.x, z - lake.z) < lake.r + 0.5 });
  if (sea) waters.push({ kind: entry.layout === 'underwater' ? 'deep' : 'sea', deep: true, test: (x, z) => rawHeight(x, z) < waterLevel });

  // ---- meshes ----
  const ground = new Mesh(), props = new Mesh(), water = new Mesh();
  const colliders = []; const entities = [];
  const nx = PAGE_W / CELL, nz = PAGE_D / CELL;
  ground.setPaper(entry.paper?.types?.[0] || 'washi').setPop(0, 0);
  if (!void_) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x0 = -HX + i * CELL, z0 = -HZ + j * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
      const p = [[x0, rawHeight(x0, z0), z0], [x1, rawHeight(x1, z0), z0], [x1, rawHeight(x1, z1), z1], [x0, rawHeight(x0, z1), z1]];
      const avg = (p[0][1] + p[2][1]) / 2;
      const tint = 0.93 + rng.next() * 0.1; let c = shade(groundCol, tint);
      if (avg < waterLevel - 0.3 && waters.some((w) => w.test(x0 + 1, z0 + 1))) c = mix(c, hex(sea ? '#e8d4a0' : '#8a7a5a'), 0.6); // sandy/silty bed
      else if (avg > 6) c = mix(c, hex(entry.layout === 'glacier' || entry.layout === 'mountain' ? '#f4f6f8' : '#b8a888'), clamp((avg - 6) / 10, 0, 0.7));
      if ((i + j) % 2) { ground.tri(p[0], p[3], p[2], c); ground.tri(p[0], p[2], p[1], shade(c, 0.96)); }
      else { ground.tri(p[0], p[3], p[1], c); ground.tri(p[1], p[3], p[2], shade(c, 0.97)); }
    }
  } else {
    // Void pages: the page is a deep folded sky; land is floating islands.
    ground.setPaper('tissue');
    const isl = [{ x: -62, z: 0, r: 14, y: 0 }, { x: 64, z: 0, r: 12, y: 2 }];
    for (let k = 0; k < 9; k++) isl.push({ x: -45 + k * 11 + rng.range(-3, 3), z: rng.range(-30, 30), r: rng.range(4, 8), y: rng.range(-1, 6) });
    for (const s of isl) {
      const col = shade(groundCol, rng.range(0.9, 1.05));
      ground.prism(s.x, s.z, s.y - 0.1, s.y, s.r, s.r, 9, col, { yaw: rng.next(), colTop: col });
      ground.cone(s.x, s.z, s.y - 0.1, s.y - s.r * 0.9, s.r, 9, shade(col, 0.75), { yaw: rng.next() });
      colliders.push({ kind: 'cyl', x: s.x, z: s.z, r: s.r * 0.95, y0: s.y - 3, y1: s.y, top: true });
    }
  }
  // Water: layered tissue strips; drawn with sliding offsets.
  if (waters.length) {
    water.setPaper('tissue');
    const wc = hex(entry.layout === 'underwater' ? '#2f6aa8' : '#5a98d8');
    for (let layer = 0; layer < 3; layer++) {
      const y = waterLevel - layer * 0.12, col = shade(wc, 1.08 - layer * 0.12);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j += 1) {
        const x0 = -HX + i * CELL, z0 = -HZ + j * CELL;
        const cx = x0 + 1, cz = z0 + 1;
        if (!waters.some((w) => w.test(cx, cz))) continue;
        const r = ((i * 7 + j * 3 + layer) % 5) * 0.05;
        water.quad([x0, y + r * 0.2, z0], [x0, y, z0 + CELL], [x0 + CELL, y + r * 0.2, z0 + CELL], [x0 + CELL, y, z0], shade(col, 0.95 + r));
      }
    }
  }

  // ---- shared helpers ----
  const heightBase = (x, z) => (void_ ? -40 : rawHeight(x, z));
  const surfaceTop = (x, z, yMax = Infinity) => {
    let h = heightBase(x, z);
    for (const c of colliders) {
      if (c.kind === 'box' && x >= c.min[0] && x <= c.max[0] && z >= c.min[2] && z <= c.max[2] && c.max[1] <= yMax) h = Math.max(h, c.max[1]);
      if (c.kind === 'cyl' && Math.hypot(x - c.x, z - c.z) <= c.r && c.y1 <= yMax) h = Math.max(h, c.y1);
    }
    return h;
  };
  const ok = (x, z) => !waters.some((w) => w.test(x, z));
  const place = (zone = [-70, -50, 70, 50], dry = true) => {
    for (let t = 0; t < 60; t++) { const x = rng.range(zone[0], zone[2]), z = rng.range(zone[1], zone[3]); if (!dry || ok(x, z)) return [x, z]; }
    return [zone[0], zone[1]];
  };
  const pal = { leaf: palette.find((c) => c[1] > c[0] && c[1] > c[2]) || hex('#6fae55'), walls: [hex('#f3ead2'), hex('#f0d8c0'), hex('#e8e0f0'), hex('#d8e8d0'), ...palette], roofs: [hex('#b8503a'), hex('#4a6ab0'), hex('#5a8a4a'), hex('#8a5ac8'), palette[0]] };
  const add = (list) => colliders.push(...list);
  let popDelay = 0.15; const nextPop = () => { popDelay = (popDelay + 0.037) % 0.9; return 0.1 + popDelay; };

  // ---- hand-authored placements ----
  for (const t of B.trees || []) { const y = heightBase(t.at[0], t.at[1]); props.setPop(nextPop(), y); add(P.tree(props, rng, t.at[0], t.at[1], y, t.kind, t.scale, pal)); }
  if (B.forest) {
    for (let k = 0; k < B.forest.count; k++) {
      const [x, z] = place(); if (B.forest.avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) continue;
      const y = heightBase(x, z); props.setPop(nextPop(), y); add(P.tree(props, rng, x, z, y, rng.chance(0.7) ? 'tall' : 'pine', rng.range(0.8, 1.4), pal));
    }
  }
  for (const pl of B.platforms || []) { const y = heightBase(pl.at[0], pl.at[1]); props.setPop(nextPop(), y); add(P.platform(props, rng, pl.at[0], pl.at[1], Math.min(y, 0), [pl.size[0], pl.size[1] - Math.min(y, 0), pl.size[2]], shade(groundCol, 1.05))); }
  if (B.signpost) { props.setPop(nextPop(), 0); add(P.signpost(props, rng, B.signpost[0], B.signpost[2], heightBase(B.signpost[0], B.signpost[2]))); }
  for (const [x, z, style] of B.houses || []) { const y = heightBase(x, z); props.setPop(nextPop(), y); add(P.house(props, rng, x, z, y, style, pal)); }
  if (B.fountain) { const [x, z] = B.fountain; props.setPop(nextPop(), 0); props.setPaper('cardstock'); props.prism(x, z, 0, 1, 4, 4, 10, hex('#d8d0c0')); props.setPaper('tissue'); props.prism(x, z, 1, 4, 0.6, 0.2, 8, hex('#7ab0e0')); add([{ kind: 'cyl', x, z, r: 4, y0: -1, y1: 1 }]); }
  for (const [x, z, h, kind] of B.giantFlowers || []) { props.setPop(nextPop(), 0); add(P.giantFlower(props, rng, x, z, heightBase(x, z), h, kind, palette[rng.int(0, palette.length - 1)])); }
  if (B.rose) { const [x, z, h] = B.rose; props.setPop(nextPop(), 0); add(P.giantFlower(props, rng, x, z, heightBase(x, z), h, 'tulip', hex('#e8607a'))); }
  for (const [x, z, h] of B.petalStairs || []) { props.setPop(nextPop(), 0); add(P.platform(props, rng, x, z, h - 0.5, [3.2, 0.5, 3.2], hex('#f0a0c0'), 'crepe')); }
  for (const [x, z, rot] of B.flatTrees || []) { props.setPop(nextPop(), 0); props.setPaper('kraft'); const c = Math.cos(rot), s = Math.sin(rot); const L2 = 12; props.cutout([[x - c * L2, z - s * L2], [x + c * L2 - s, z + s * L2 + c], [x + c * L2 + s, z + s * L2 - c]], heightBase(x, z) + 0.02, 0.08, hex('#6fae55')); }
  for (const e of B.elders || []) { const y = heightBase(e.at[0], e.at[1]); props.setPop(nextPop(), y); add(P.tree(props, rng, e.at[0], e.at[1], y, 'oak', 1.6, { leaf: hex('#c8b060') })); entities.push({ type: 'target', id: e.id, pos: [e.at[0] + 3, y, e.at[1]], radius: 4.5, label: 'Whispering elder tree' }); }
  if (B.dock) { const [x, y, z] = B.dock; props.setPop(nextPop(), 0); add(P.platform(props, rng, x, z, -0.6, [8, 0.9, 4], hex('#a07850'), 'kraft')); }
  if (B.island) { props.setPop(nextPop(), 0); for (let k = 0; k < 8; k++) P.flower(props, rng, B.island[0] + rng.range(-3, 3), B.island[1] + rng.range(-3, 3), heightBase(B.island[0], B.island[1]), 'reed', 1.4); }

  // ---- generic layout kits (used by every page; hand-authored pages add their own on top) ----
  const kit = B.npcs ? 'light' : 'full';
  buildKit(entry, kit, { props, rng, heightBase, place, add, pal, palette, nextPop, entities, ok, colliders });

  // Flowers / grass tufts.
  const fl = B.flowers || { count: ['meadow', 'garden', 'hills', 'riverbank'].includes(entry.layout) ? 40 : 12, kinds: entry.layout === 'riverbank' ? ['reed', 'daisy'] : ['daisy', 'tulip', 'dandelion'] };
  if (!void_) for (let k = 0; k < fl.count; k++) { const [x, z] = place(); props.setPop(nextPop(), 0); P.flower(props, rng, x, z, heightBase(x, z), rng.pick(fl.kinds), rng.range(0.9, 1.6)); }
  // Clouds (paper cut-outs) high above the page.
  for (let k = 0; k < 7; k++) { props.setPop(0.9, 0); P.cloud(props, rng, rng.range(-90, 90), rng.range(30, 45), rng.range(-70, 70), rng.range(3, 6)); }

  // ---- entities ----
  const spawnXZ = B.spawn ? [B.spawn[0], B.spawn[2]] : [-64, 0];
  const spawn = [spawnXZ[0], surfaceTop(spawnXZ[0], spawnXZ[1]) + 0.05, spawnXZ[1]];
  const npcDefs = B.npcs || (entry.npcs || []).slice(0, 2).map((n, i) => ({ id: `npc${i}`, at: place([-55, -40, 40, 40]), look: autoLook(n, rng, palette) }));
  (entry.npcs || []).forEach((n, i) => { if (!n.id && npcDefs[i]) n.id = npcDefs[i].id; });
  for (const d of npcDefs) {
    const info = (entry.npcs || []).find((n) => n.id === d.id) || {};
    entities.push({ type: 'npc', id: d.id, name: info.name || d.id, role: info.role || '', pos: [d.at[0], surfaceTop(d.at[0], d.at[1]), d.at[1]], radius: 3.2, look: d.look, info });
  }
  const animals = B.animals || (entry.animals || []).slice(0, 3).map((a) => ({ kind: ANIMAL_KIND(a), name: a, count: rng.int(2, 5), zone: [-60, -40, 60, 40] }));
  for (const a of animals) for (let k = 0; k < a.count; k++) {
    const kind = a.kind === 'fish' || ['bird', 'butterfly', 'rabbit', 'frog', 'deer', 'cat', 'dragon'].includes(a.kind) ? a.kind : ANIMAL_KIND(a.kind);
    const wet = kind === 'fish';
    let at = place(a.zone, !wet);
    if (wet && waters.length) for (let t = 0; t < 40 && ok(at[0], at[1]); t++) at = place(a.zone, false);
    if (wet && ok(at[0], at[1])) continue; // no water for fish here
    entities.push({ type: 'animal', kind, name: a.name || kind, pos: [at[0], surfaceTop(at[0], at[1]), at[1]], home: [at[0], at[1]], seed: rng.next() });
  }
  const notes = B.notes || Array.from({ length: entry.collectibles?.foldNotes || 5 }, () => place([-70, -50, 70, 50]));
  notes.forEach((n, i) => entities.push({ type: 'collectible', item: 'note', id: `note${i}`, pos: [n[0], (n[2] ?? surfaceTop(n[0], n[1])) + 1.1, n[1]], radius: 1.8 }));
  (B.lanterns || []).forEach((n, i) => { const y = surfaceTop(n[0], n[1]); props.setPop(nextPop(), y); entities.push({ type: 'collectible', item: 'lantern', id: `lantern${i}`, pos: [n[0], y + 0.6, n[1]], radius: 2 }); });
  for (const t of B.targets || []) entities.push({ type: 'target', id: t.id, pos: [t.at[0], t.at[2] ?? surfaceTop(t.at[0], t.at[1]), t.at[1]], radius: 3, label: 'Lost butterfly' });
  const sec = B.secret || { kind: 'hollow', at: place([-60, -45, 60, 45]), crease: null };
  const cr = sec.crease || sec.at;
  const crY = sec.kind === 'roof' ? surfaceTop(cr[0], cr[1]) : sec.kind === 'island' ? heightBase(cr[0], cr[1]) : heightBase(cr[0], cr[1]);
  entities.push({ type: 'collectible', item: 'crease', id: 'crease', pos: [cr[0], crY + 1.2, cr[1]], radius: 1.8, opens: entry.secretOpens || [] });
  if (sec.kind === 'hollow') { props.setPop(nextPop(), 0); props.setPaper('kraft'); props.prism(sec.at[0], sec.at[1], heightBase(sec.at[0], sec.at[1]), heightBase(sec.at[0], sec.at[1]) + 2.6, 3.5, 2.8, 6, shade(groundCol, 0.6), { cap: false }); }
  const ex = B.exit || { at: [70, null, rng.range(-20, 20)], radius: 4 };
  const exY = ex.at[1] ?? surfaceTop(ex.at[0], ex.at[2]);
  if (!B.exit) { props.setPop(0.5, 0); add(P.platform(props, rng, ex.at[0], ex.at[2], heightBase(ex.at[0], ex.at[2]) - 0.5, [8, 1, 8], shade(groundCol, 1.1))); }
  entities.push({ type: 'exit', id: 'exit', pos: [ex.at[0], B.exit ? exY : surfaceTop(ex.at[0], ex.at[2]), ex.at[2]], radius: ex.radius || 4, opens: entry.exit?.opens || [], requires: entry.exit?.requires || [], style: entry.exit?.turnStyle || 'calm' });

  return {
    page: entry.page, entry, env, waterLevel, void: void_, colliders, entities, spawn,
    bounds: { minX: -HX + 1, maxX: HX - 1, minZ: -HZ + 1, maxZ: HZ - 1, killY: void_ ? -25 : -12 },
    meshes: { ground, props, water },
    heightAt: heightBase, surfaceAt: surfaceTop,
    waterAt: (x, z) => waters.find((w) => w.test(x, z)) || null,
  };
}

function pickGround(entry, palette) {
  const L = entry.layout;
  const by = { dunes: '#e8cf8a', glacier: '#eef3f8', ocean: '#e8d4a0', islands: '#a8cf78', underwater: '#d8c49a', city: '#c8c0b0', temple: '#dcc898', village: '#c8d8a0',
    caves: '#9a8a78', interior: '#d8c8a8', arena: '#d8c8a0', canyon: '#d07a50', mountain: '#a0a888', space: '#b8b8d8', sky: '#f4f4fa', impossible: '#c8b8e8', maze: '#b8d088', raceway: '#c8c8a0' };
  if (by[L]) return mix(hex(by[L]), palette[0], 0.25);
  const g = palette.find((c) => c[1] >= c[0] && c[1] >= c[2]) || hex('#8fc46a');
  return mix(g, hex('#8fc46a'), 0.3);
}
function autoLook(n, rng, palette) {
  return { body: rng.pick(['slim', 'round', 'tall', 'stout', 'small']), paper: rng.pick(['washi', 'kraft', 'chiyogami', 'lined', 'rice']), colour: null, col: palette[rng.int(0, palette.length - 1)],
    accent: null, acc: palette[rng.int(0, palette.length - 1)], hair: rng.pick(['bun', 'cap', 'braid', 'spiky', 'long', 'tophat', 'beard', 'none']), face: rng.pick(['kind', 'grin', 'glasses', 'sly', 'worried']) };
}

// Generic structures per layout, so every page gets its own kind of world.
function buildKit(entry, mode, k) {
  const { props, rng, heightBase, place, add, pal, palette, nextPop } = k;
  const L = entry.layout; const light = mode === 'light'; const n = (a) => (light ? 0 : a);
  const P0 = palette[0], P1 = palette[1] || P0;
  const at = () => { const [x, z] = place([-55, -45, 55, 45]); return [x, z, heightBase(x, z)]; };
  const many = (count, fn) => { for (let i = 0; i < count; i++) { props.setPop(nextPop(), 0); fn(i); } };
  switch (L) {
    case 'meadow': many(n(6), () => { const [x, z, y] = at(); add(P.tree(props, rng, x, z, y, 'round', rng.range(0.8, 1.3), pal)); }); many(n(5), () => { const [x, z, y] = at(); add(P.rock(props, rng, x, z, y, rng.range(1, 2.5), shade(P1, 0.8))); }); break;
    case 'forest': many(n(55), () => { const [x, z, y] = at(); add(P.tree(props, rng, x, z, y, rng.pick(['tall', 'pine', 'round']), rng.range(0.8, 1.5), pal)); }); break;
    case 'riverbank': case 'lake': many(n(10), () => { const [x, z] = place([-70, -50, 70, 50]); if (!k.ok(x, z)) return; add(P.tree(props, rng, x, z, heightBase(x, z), 'round', rng.range(0.8, 1.2), pal)); }); break;
    case 'village': many(n(10), (i) => { const [x, z, y] = at(); add(P.house(props, rng, x, z, y, i, pal)); }); break;
    case 'garden': many(n(6), () => { const [x, z, y] = at(); add(P.giantFlower(props, rng, x, z, y, rng.range(3, 8), rng.pick(['tulip', 'daisy']), palette[rng.int(0, palette.length - 1)])); }); many(n(4), () => { const [x, z, y] = at(); add(P.mushroom(props, rng, x, z, y, rng.range(1, 2.4), P0)); }); break;
    case 'hills': many(n(5), () => { const [x, z, y] = at(); add(P.windmill(props, rng, x, z, y, hex('#f3ead2'))); }); many(n(8), () => { const [x, z, y] = at(); add(P.tree(props, rng, x, z, y, 'round', 1, pal)); }); break;
    case 'maze': {
      const cols = 9, rows = 6, cw = 14, rw = 14; const ox = -cols * cw / 2, oz = -rows * rw / 2; const col = shade(P0, 0.9);
      if (light) break;
      for (let i = 0; i <= cols; i++) for (let j = 0; j < rows; j++) if (rng.chance(0.55) && !(i === 0 && j === 3)) { props.setPop(nextPop(), 0); const x = ox + i * cw, z = oz + j * rw + rw / 2; add(P.platform(props, rng, x, z, 0, [1.2, 4, rw], col, 'cardstock')); }
      for (let i = 0; i < cols; i++) for (let j = 0; j <= rows; j++) if (rng.chance(0.5)) { props.setPop(nextPop(), 0); const x = ox + i * cw + cw / 2, z = oz + j * rw; add(P.platform(props, rng, x, z, 0, [cw, 4, 1.2], col, 'cardstock')); }
      break;
    }
    case 'cliffs': many(n(7), (i) => { const x = -40 + i * 13, z = rng.range(-30, 30); add(P.platform(props, rng, x, z, 0, [rng.range(8, 14), 2 + i * 1.6, rng.range(8, 14)], shade(P1, 0.95), 'kraft')); }); break;
    case 'caves': many(n(14), () => { const [x, z, y] = at(); add(P.rock(props, rng, x, z, y, rng.range(2, 5), shade(P0, 0.6))); }); many(n(6), () => { const [x, z, y] = at(); add(P.mushroom(props, rng, x, z, y, rng.range(0.8, 1.6), hex('#7ac8e0'))); }); break;
    case 'islands': case 'ocean': many(n(6), () => { const [x, z] = place([-60, -45, 60, 45], false); props.setPaper('kraft'); add(P.platform(props, rng, x, z, -0.6, [5, 0.9, 3.5], hex('#a07850'), 'kraft')); }); break;
    case 'underwater': many(n(16), () => { const [x, z, y] = at(); props.setPaper('crepe'); props.prism(x, z, y, y + rng.range(2, 6), rng.range(0.6, 1.4), 0.3, 6, palette[rng.int(0, palette.length - 1)]); }); break;
    case 'city': for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { if (light || rng.chance(0.25)) continue; props.setPop(nextPop(), 0); const h = rng.range(5, 22), x = i * 18 + rng.range(-2, 2), z = j * 18; add(P.platform(props, rng, x, z, 0, [10, h, 10], shade(rng.pick([P0, P1, hex('#c8c0b0')]), rng.range(0.85, 1.05)), rng.pick(['cardstock', 'newsprint', 'corrugated']))); } break;
    case 'tower': if (!light) { props.setPop(0.3, 0); add(P.tower(props, rng, 0, 0, 0, 30, shade(P0, 0.95), P1)); } break;
    case 'interior': many(n(10), (i) => { const x = -50 + (i % 5) * 25, z = i < 5 ? -25 : 25; add(P.platform(props, rng, x, z, 0, [14, rng.range(3, 9), 3], shade(P1, 0.8), 'kraft')); }); break;
    case 'arena': if (!light) { for (let i = 0; i < 16; i++) { props.setPop(nextPop(), 0); const a = (i / 16) * Math.PI * 2; add(P.column(props, rng, Math.cos(a) * 34, Math.sin(a) * 34, 0, 6, shade(P0, 1))); } } break;
    case 'sky': case 'impossible': many(n(5), () => { const [x, z] = [rng.range(-50, 50), rng.range(-35, 35)]; add(P.platform(props, rng, x, z, rng.range(3, 12), [rng.range(4, 8), 1, rng.range(4, 8)], shade(P0, 1.05), 'tissue')); }); break;
    case 'space': many(n(5), () => { const x = rng.range(-50, 50), z = rng.range(-35, 35), y = rng.range(12, 30); props.setPaper('foil'); props.prism(x, z, y - 3, y + 3, 3, 3, 10, palette[rng.int(0, palette.length - 1)]); }); break;
    case 'mountain': many(n(14), () => { const [x, z, y] = at(); add(P.tree(props, rng, x, z, y, 'pine', rng.range(0.7, 1.1), pal)); }); break;
    case 'dunes': many(n(8), () => { const [x, z, y] = at(); add(P.column(props, rng, x, z, y - 1, rng.range(2, 7), hex('#dcb27a'))); }); break;
    case 'canyon': many(n(4), (i) => { add(P.arch(props, -30 + i * 20, rng.range(-20, 20), heightBase(0, 0), 10, 8, shade(P0, 0.9))); }); break;
    case 'temple': if (!light) { for (let s = 0; s < 4; s++) { props.setPop(0.2 + s * 0.08, 0); add(P.platform(props, rng, 0, 0, 0, [36 - s * 8, 2.2 + s * 2.2, 26 - s * 6], shade(P0, 0.95 - s * 0.04), 'parchment')); } many(8, (i) => add(P.column(props, rng, -40 + i * 11, 30, 0, 7, shade(P1, 1)))); } break;
    case 'raceway': many(n(10), (i) => { const a = (i / 10) * Math.PI * 2; add(P.arch(props, Math.cos(a) * 45, Math.sin(a) * 30, 0, 8, 6, palette[i % palette.length])); }); break;
    case 'bridges': many(n(6), (i) => { const x = -40 + i * 16; add(P.platform(props, rng, x, rng.range(-20, 20), -1, [6, 3, 6], shade(P1, 0.95), 'kraft')); }); break;
    case 'glacier': many(n(10), () => { const [x, z, y] = at(); add(P.rock(props, rng, x, z, y, rng.range(2, 4), hex('#dcecf6'))); }); break;
    default: break;
  }
}
