// The dream base: a finished home set down by the game itself, for the Dream
// Base start (and the custom world's "Base" option). A planned layout, facing
// the beach where you wake:
//
//          tiki   tiki   orchard (apple · orange · mango)   tiki   tiki
//   greenhouse                  ISLAND MANOR                 greenhouse
//   greenhouse     workbench       (lv 5)          oven      greenhouse
//   greenhouse     forge      chest  FIRE  seeds   smoker    greenhouse
//                  loom                       research desk
//   watchtower        well                rain collector       compost
//          tiki   tiki                                 tiki   tiki
//
// The game looks for the flattest open ground near the beach, clears it for
// good (trees, rocks and bushes inside the plot do not grow back), then
// places every piece by the same rules as the build ghost. All structures
// are at their top level; six greenhouses grow every crop, ripe on day one;
// the campfire never goes out and the tiki torches always burn.
import { House, Tiki, Chest, placeSpec } from './buildings.js';
import { ITEMS } from './inventory.js';
import { CROPS } from './farming.js';

// [kind, u (right), v (toward the beach), extra]
const LAYOUT = [
  ['house', 0, -3.5],
  ['greenhouse', -10.5, -6.2, { crops: ['carrot', 'potato'] }], ['greenhouse', -10.5, -0.4, { crops: ['wheat', 'corn'] }], ['greenhouse', -10.5, 5.4, { crops: ['tomato', 'pumpkin'] }],
  ['greenhouse', 10.5, -6.2, { crops: ['rice', 'pepper'] }], ['greenhouse', 10.5, -0.4, { crops: ['cotton', 'melon'] }], ['greenhouse', 10.5, 5.4, { crops: ['cocoa', 'golden'] }],
  ['workbench', -5.6, 2.6], ['forge', -5.6, 5.4], ['loom', -5.6, 8.2],
  ['oven', 5.6, 2.6], ['smoker', 5.6, 5.4], ['research_desk', 5.6, 8.2],
  ['fruit_tree', -4, -10.5, { sap: 'apple_sapling' }], ['fruit_tree', 0, -11, { sap: 'orange_sapling' }], ['fruit_tree', 4, -10.5, { sap: 'mango_sapling' }],
  ['watchtower', -10.5, 11.2], ['well', -3, 11.2], ['rain_collector', 3, 11.2], ['compost_bin', 10.5, 11.2],
  ['grand', -2.8, 5.6], ['seeds', 2.8, 5.6],
  ['fire', 0, 7.4],
  ['tiki', -13.5, 13.6], ['tiki', -6.5, 13.6], ['tiki', 6.5, 13.6], ['tiki', 13.5, 13.6],
  ['tiki', -14.5, -10.8], ['tiki', -7.5, -10.8], ['tiki', 7.5, -10.8], ['tiki', 14.5, -10.8],
];
// the plot that is cleared (u0, u1, v0, v1)
const PLOT = [-16, 16, -12.5, 14.5];
// the treasure chest: the best of everything
export const GRAND_CHEST = [
  ['relic_blade', 1], ['relic_axe', 1], ['relic_pickaxe', 1], ['shovel', 1], ['lantern', 1], ['fine_rod', 1], ['spyglass', 1], ['compass', 1], ['watering_can', 1],
  ['relic_armor', 1], ['wool_coat', 1], ['sun_hat', 1], ['rain_cloak', 1], ['diving_mask', 1], ['air_tank', 1], ['fins', 1], ['deep_suit', 1],
  ['feast', 10], ['smoked_fish', 20], ['water', 20], ['medicine', 10], ['energy_tonic', 10], ['bandage', 10],
  ['gold', 20], ['pearl', 20], ['crystal', 10], ['relic', 5], ['steel', 20], ['golden_seed', 5], ['cocoa_seed', 10],
];
const SEED_CHEST = ['carrot_seed', 'potato_seed', 'wheat_seed', 'corn_seed', 'tomato_seed', 'pumpkin_seed', 'rice_seed', 'pepper_seed', 'cotton_seed', 'melon_seed'].map(id => [id, 10]);
const CLEARABLE = { palm: 1, boulder: 1, plant: 1 };
const size = k => (k === 'grand' || k === 'seeds' ? placeSpec('chest') : k === 'fire' ? placeSpec('campfire') : placeSpec(k));
const stack = ([id, n]) => ({ id, count: n, ...(ITEMS[id].dur ? { dur: ITEMS[id].dur } : {}), ...(ITEMS[id].spoil ? { age: 0 } : {}) });

function frame(base) {
  const c = Math.cos(base.ry), s = Math.sin(base.ry);
  // front = (sin ry, cos ry) points at the beach; right = (cos ry, -sin ry)
  return (u, v) => ({ x: base.x + u * c + v * s, z: base.z - u * s + v * c });
}
function local(base) {
  const c = Math.cos(base.ry), s = Math.sin(base.ry);
  return (x, z) => { const dx = x - base.x, dz = z - base.z; return { u: dx * c - dz * s, v: dx * s + dz * c }; };
}
function inPlot(base, m = 0) {
  const L = local(base);
  return (x, z) => { const { u, v } = L(x, z); return u > PLOT[0] - m && u < PLOT[1] + m && v > PLOT[2] - m && v < PLOT[3] + m; };
}

// how well the layout fits at (x, z) facing ry: ground and fixed obstacles
function judge(g, base) {
  const w = g.world, at = frame(base), cos = Math.cos(base.ry), sin = Math.sin(base.ry);
  let bad = 0, cost = 0;
  for (const [k, u, v] of LAYOUT) {
    const P = size(k), p = at(u, v);
    let lo = Infinity, hi = -Infinity;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const lx = a * P.hw, lz = b * P.hd, h = w.getHeight(p.x + lx * cos + lz * sin, p.z - lx * sin + lz * cos);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    if (lo < 0.45 || hi - lo > P.slope * 0.92) { bad++; continue; }
    // anything that cannot be cleared away (landmarks, dig sites, the wreck…)
    const R = Math.max(P.hw, P.hd) + 0.4;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const c of w.colliders.near(p.x + dx * w.colliders.cell, p.z + dz * w.colliders.cell)) {
        if (!c.active || Math.hypot(c.x - p.x, c.z - p.z) > R + c.r) continue;
        if (!(c.owner && CLEARABLE[c.owner.type])) bad += 0.3;
      }
    }
    for (const b of w.colliders.boxes) if (b.active && p.x + R > b.minX && p.x - R < b.maxX && p.z + R > b.minZ && p.z - R < b.maxZ) bad++;
  }
  const inside = inPlot(base);
  for (const p of w.resources.palms) if (p.state !== 'cleared' && inside(p.x, p.z)) cost += 1;
  for (const b of w.resources.boulders) if (b.state !== 'cleared' && inside(b.x, b.z)) cost += 2;
  for (const p of w.resources.piles) if (inside(p.x, p.z)) bad += 0.5;
  return { bad, cost };
}

// pick the plot: near the beach where you wake, facing it, on the flattest open ground
function choose(g) {
  const sp = g.spawnPoint, w = g.world, d = w.dock;
  let best = null;
  for (let r = 20; r <= 52; r += 2) {
    const n = Math.round(r * 1.2);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = sp.x + Math.sin(a) * r, z = sp.z + Math.cos(a) * r;
      if (w.getHeight(x, z) < 1) continue;
      const ry = Math.round(Math.atan2(sp.x - x, sp.z - z) / (Math.PI / 2)) * (Math.PI / 2);
      const base = { x, z, ry };
      // keep the wake-up beach and the way to the pier free
      const near = inPlot(base, 5);
      if (near(sp.x, sp.z)) continue;
      if (d && d.land && near(d.land.x, d.land.z)) continue;
      const j = judge(g, base), score = j.bad * 100 + j.cost + r * 0.25;
      if (!best || score < best.score) best = { ...base, score, bad: j.bad };
    }
  }
  return best;
}

// clear the plot for good: trees, rocks, bushes, grass, pebbles, carrots
// (with a little margin, so no trunk stands right at the edge)
export function clearPlot(g, base) {
  const w = g.world, R = w.resources, inside = inPlot(base, 2);
  for (const p of R.palms) if (p.state !== 'cleared' && inside(p.x, p.z)) R.clearPalm(p);
  for (const b of R.boulders) if (b.state !== 'cleared' && inside(b.x, b.z)) R.clearBoulder(b);
  for (const f of R.forage || []) if (inside(f.x, f.z)) R.clearForage(f);
  for (const c of R.carrots) if (inside(c.x, c.z)) { R.setCarrot(c, false); c.timer = Infinity; }
  for (const p of R.pebbles) if (inside(p.x, p.z)) { R.setPebble(p, false); p.timer = Infinity; }
  // banana plants and other tall plants block the way with a bare collider
  for (const arr of w.colliders.map.values()) for (const c of arr) if (c.active && c.owner && c.owner.type === 'plant' && inside(c.x, c.z)) c.active = false;
  g.clearedVeg.push(...w.vegetation.clearArea(inside));
}

// set the whole base down; returns the plot (saved by the modes system)
export function buildDreamBase(g) {
  const pick = choose(g);
  if (!pick) return null;
  const base = { x: +pick.x.toFixed(2), z: +pick.z.toFixed(2), ry: pick.ry };
  clearPlot(g, base);
  const at = frame(base), front = { x: Math.sin(base.ry), z: Math.cos(base.ry) }, pl = g.placer, S = g.structures;
  const placed = [], missed = [];
  // judge one spot with the build ghost, standing on the beach side of it
  const ghost = (kind, x, z) => {
    const spec = placeSpec(kind);
    pl.start(kind);
    pl.update({ pos: { x: x + front.x * spec.dist, z: z + front.z * spec.dist }, forward: { x: -front.x, z: -front.z }, yaw: Math.atan2(-front.x, -front.z) }, g.world, g);
    const r = pl.valid ? { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y, ry: pl.ry, rot: pl.rot } : null;
    pl.stop();
    return r;
  };
  // the spot in the plan, or the nearest free one a step or two away
  const spot = (kind, u, v) => {
    for (const [du, dv] of [[0, 0], [0, 0.8], [0, -0.8], [0.8, 0], [-0.8, 0], [0, 1.6], [0, -1.6], [1.6, 0], [-1.6, 0], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) {
      const p = at(u + du, v + dv), r = ghost(kind, p.x, p.z);
      if (r) return r;
    }
    return null;
  };
  for (const [k, u, v, ex = {}] of LAYOUT) {
    const kind = k === 'grand' || k === 'seeds' ? 'chest' : k === 'fire' ? 'campfire' : k;
    const p = spot(kind, u, v);
    if (!p) { missed.push(k); continue; }
    if (k === 'house') {
      g.house = new House(g.scene, g.world.colliders, p.x, p.z, p.rot, p.y, 5);
      g.applyHouseFootprint();
      g.updateMaxHp();
    } else if (k === 'grand' || k === 'seeds') {
      const list = (k === 'grand' ? GRAND_CHEST : SEED_CHEST).filter(([id]) => ITEMS[id]).map(stack);
      g.chests.push(new Chest(g.scene, g.world.colliders, p.x, p.y, p.z, p.ry, list, k === 'grand'));
    } else if (k === 'fire') {
      g.addFire(p.x, p.z, undefined, false, true);
    } else if (k === 'tiki') {
      g.tikis.push(new Tiki(g.scene, g.world.colliders, p.x, p.y, p.z));
    } else {
      const def = S.defs[kind];
      const s = S.place(kind, p.x, p.z, p.ry, p.y, true, def.levels.length + 1);
      if (kind === 'greenhouse') ex.crops.forEach((c, i) => { if (CROPS[c]) s.data.beds[i] = { ...g.farming.newBed(), crop: c, g: CROPS[c].days, fert: 80 }; });
      if (kind === 'fruit_tree') Object.assign(s.data, { sap: ex.sap, g: 6, ripe: true, fruitT: 0 });
      if (kind === 'oven') s.data.fuel = 10;
      if (kind === 'smoker') s.data.fuel = 8;
      if (def.refresh) def.refresh(s);
    }
    placed.push(k);
  }
  return { ...base, placed: placed.length, missed };
}
