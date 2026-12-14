// The archipelago: every location the player can sail to. The home island
// keeps its hand-made generator (terrain.js); the other islands and the city
// are generated from these profiles with the same grid, mesh and queries, so
// every existing system (gathering, building, animals, saving) works there.
import { cityColor, CITY_STREETS } from './city.js';
import { smoothstep, clamp, lerp, hash2 } from '../core/math.js';
import { addStrings } from '../ui/i18n.js';

// boat tiers: 0 none, 1 raft, 2 sailboat, 3 clipper
// chart: position on the sea chart (home at 0,0); temp: base °C at noon
export const LOCATIONS = {
  home: { id: 'home', kind: 'island', chart: [0, 0], temp: 27, boat: 1, dockA: 1.32, tier: 0 },
  jungle: {
    id: 'jungle', kind: 'island', biome: 'jungle', seed: 2101, R: 64, chart: [-1.45, -0.55], temp: 30, boat: 1, tier: 1, dockA: Math.PI / 2,
    hills: 2.6, base: 2.8, peak: { x: -10, z: -16, r: 30, h: 24 },
    trees: [['jungle', 70], ['palm', 18], ['mangrove', 6]],
    ores: [['stone', 6], ['copper', 9], ['iron', 3]],
    digs: ['stone', 4], forage: [['banana', 10], ['berry', 8], ['herb', 6], ['mushroom', 10], ['cocoa', 7], ['reeds', 8]],
    fauna: { goat: 3, rabbit: 4, boar: 2 }, night: { wolf: 2, panther: 2 },
    sites: [
      { id: 'jg_camp', type: 'camp', a: 1.95, d: 0.45, r: 10, flat: 7, loot: { rope: 3, cloth: 2, cooked_fish: 2 }, journal: 'j_meridian2' },
      { id: 'jg_ruin', type: 'ruin', a: -0.6, d: 0.55, r: 11, flat: 8, loot: { copper: 4, amber: 1, ancient_coin: 2 } },
      { id: 'jg_shrine', type: 'shrine', a: 3.6, d: 0.6, r: 9, flat: 6, puzzle: 'jg_obelisks' },
      { id: 'jg_falls', type: 'pool', a: 0.35, d: 0.3, r: 8, flat: 6 },
      { id: 'jg_den', type: 'arena', a: -2.2, d: 0.62, r: 12, flat: 10, boss: 'alpha_panther' },
    ],
  },
  city: {
    id: 'city', kind: 'city', biome: 'city', seed: 3301, R: 80, chart: [1.65, -0.15], temp: 25, boat: 1, tier: 1, dockA: Math.PI / 2,
    hills: 0.5, base: 2.2, trees: [], ores: [], digs: null, forage: [], fauna: { rabbit: 0 }, night: {}, sites: [],
  },
  swamp: {
    id: 'swamp', kind: 'island', biome: 'swamp', seed: 4401, R: 70, chart: [-1.05, 1.25], temp: 28, boat: 2, tier: 2, dockA: -Math.PI / 2 + 0.4, ponds: true,
    hills: 0.8, base: 1.3, beach: 0.1,
    trees: [['mangrove', 46], ['dead', 14], ['jungle', 12]],
    ores: [['stone', 5], ['iron', 4]],
    digs: ['clay', 6], forage: [['reeds', 16], ['mushroom', 12], ['herb', 10], ['berry', 4]],
    fauna: { goat: 2, rabbit: 3 }, night: { wolf: 1, croc: 3 },
    sites: [
      { id: 'sw_village', type: 'camp', a: 1.2, d: 0.45, r: 11, flat: 8, loot: { rice_seed: 4, salt: 3, medicine: 1 }, journal: 'j_meridian3', npc: 'rhea' },
      { id: 'sw_hut', type: 'hut', a: -1.6, d: 0.35, r: 9, flat: 6, loot: { antidote: 2, herb: 4 } },
      { id: 'sw_lair', type: 'arena', a: 2.8, d: 0.58, r: 13, flat: 11, boss: 'matriarch' },
      { id: 'sw_ruin', type: 'ruin', a: 0.1, d: 0.62, r: 10, flat: 7, loot: { scrap: 3, ancient_coin: 3, pearl: 1 } },
    ],
  },
  desert: {
    id: 'desert', kind: 'island', biome: 'desert', seed: 5501, R: 72, chart: [1.35, 1.45], temp: 38, boat: 2, tier: 2, dockA: -2.4,
    hills: 1.0, base: 2.0, mesa: { x: 18, z: -14, r: 15, h: 9 },
    trees: [['cactus', 34], ['palm', 10], ['dead', 8]],
    ores: [['stone', 6], ['copper', 6], ['gold', 5], ['iron', 3]],
    digs: ['sand', 6], forage: [['cactusfruit', 12], ['pepper', 8], ['herb', 3]],
    fauna: { goat: 2, rabbit: 2 }, night: { scorpion: 3, wolf: 1 },
    sites: [
      { id: 'ds_oasis', type: 'oasis', a: 2.6, d: 0.32, r: 11, flat: 8, loot: { water: 4, dried_fruit: 3 } },
      { id: 'ds_temple', type: 'temple', a: -1.0, d: 0.5, r: 12, flat: 10, puzzle: 'ds_sun', key: 'sun_key' },
      { id: 'ds_camp', type: 'camp', a: 0.9, d: 0.58, r: 9, flat: 6, loot: { gold: 2, rope: 2, sun_hat: 1 }, journal: 'j_meridian4' },
      { id: 'ds_pit', type: 'arena', a: -2.6 + Math.PI, d: 0.6, r: 13, flat: 11, boss: 'scorpion_king' },
      { id: 'ds_wreck', type: 'wreck', a: 1.75, d: 0.9, r: 10, loot: { sailcloth: 2, gears: 1, scrap: 4 } },
    ],
  },
  frozen: {
    id: 'frozen', kind: 'island', biome: 'frozen', seed: 6601, R: 70, chart: [0.15, -1.85], temp: -6, boat: 2, tier: 2, dockA: Math.PI / 2 + 0.3,
    hills: 3.0, base: 3.0, peak: { x: 8, z: -18, r: 32, h: 26 },
    trees: [['pine', 60], ['dead', 6]],
    ores: [['stone', 6], ['iron', 7], ['crystal', 6]],
    digs: ['stone', 4], forage: [['snowberry', 14], ['herb', 3]],
    fauna: { goat: 3, rabbit: 4 }, night: { wolf: 4, bear: 1 },
    sites: [
      { id: 'fr_station', type: 'camp', a: 1.5, d: 0.42, r: 10, flat: 8, loot: { warm_coat: 1, lantern: 1, compass: 1 }, journal: 'j_meridian5' },
      { id: 'fr_spring', type: 'hotspring', a: 2.6, d: 0.35, r: 9, flat: 7 },
      { id: 'fr_shrine', type: 'shrine', a: -0.4, d: 0.55, r: 10, flat: 7, puzzle: 'fr_moon', key: 'moon_key' },
      { id: 'fr_cave', type: 'arena', a: -2.1, d: 0.55, r: 13, flat: 11, boss: 'frost_bear' },
    ],
  },
  volcanic: {
    id: 'volcanic', kind: 'island', biome: 'volcanic', seed: 7701, R: 74, chart: [-1.95, -1.65], temp: 34, boat: 3, tier: 3, dockA: 0.6,
    hills: 1.6, base: 2.4, cone: { x: -4, z: -6, r: 44, h: 34, crater: 10 },
    trees: [['dead', 22], ['palm', 6]],
    ores: [['stone', 4], ['sulfur', 8], ['obsidian', 7], ['gold', 4], ['iron', 4]],
    digs: ['sulfur', 5], forage: [['pepper', 10], ['mushroom', 4]],
    fauna: { goat: 1 }, night: { lizard: 4 },
    sites: [
      { id: 'vo_forge', type: 'ruin', a: 0.2, d: 0.72, r: 11, flat: 8, loot: { steel: 3, obsidian: 3, magma_core: 0 }, journal: 'j_tide1' },
      { id: 'vo_crater', type: 'arena', a: 0, d: 0, r: 12, boss: 'magma_golem', crater: true },
      { id: 'vo_camp', type: 'camp', a: 1.9, d: 0.78, r: 9, flat: 6, loot: { medicine: 2, rope: 3, charcoal: 6 }, journal: 'j_meridian6' },
    ],
  },
  ancient: {
    id: 'ancient', kind: 'island', biome: 'ancient', seed: 8801, R: 72, chart: [2.45, -1.8], temp: 24, boat: 3, tier: 3, dockA: Math.PI / 2 + 0.6,
    hills: 1.6, base: 3.0, terraces: 2.2,
    trees: [['jungle', 30], ['palm', 12]],
    ores: [['stone', 5], ['relic', 7], ['crystal', 3], ['gold', 3]],
    digs: ['stone', 4], forage: [['moonflower', 10], ['herb', 8], ['berry', 6]],
    fauna: { rabbit: 3, goat: 2 }, night: { sentinel: 3 },
    sites: [
      { id: 'an_gate', type: 'gate', a: 0, d: 0, r: 14, flat: 13, boss: 'guardian' },
      { id: 'an_library', type: 'ruin', a: 2.3, d: 0.55, r: 11, flat: 8, loot: { relic: 2, ancient_coin: 5, crystal: 1 }, journal: 'j_tide2' },
      { id: 'an_observatory', type: 'tower', a: -0.9, d: 0.6, r: 10, flat: 7, puzzle: 'an_stars', journal: 'j_tide3' },
      { id: 'an_garden', type: 'shrine', a: -2.4, d: 0.5, r: 10, flat: 7, loot: { golden_seed: 1, moonflower: 3 } },
    ],
  },
};
export const LOCATION_IDS = Object.keys(LOCATIONS);

addStrings({
  loc_home: ['Castaway Isle', '漂流岛'], loc_jungle: ['Verdant Isle', '翠林岛'], loc_city: ['Port Haven', '港湾城'],
  loc_swamp: ['Mire Isle', '泥沼岛'], loc_desert: ['Sunscorch Isle', '烈日岛'], loc_frozen: ['Frostfang Isle', '霜牙岛'],
  loc_volcanic: ['Emberpeak', '余烬峰'], loc_ancient: ['Isle of Echoes', '回声岛'],
  locd_home: ['Your island. Home, sweet home.', '你的岛，温馨的家。'],
  locd_jungle: ['Dense jungle, copper ore, cocoa and mushrooms. An old expedition camped here.', '茂密丛林，有铜矿、可可和蘑菇。曾有探险队在此扎营。'],
  locd_city: ['A busy harbour town: shops, jobs, doctors — and people.', '热闹的港口小城：商店、工作、医生，还有人。'],
  locd_swamp: ['Mangroves, clay and rice. Crocodiles lurk in the pools.', '红树林、黏土和水稻。池塘里潜伏着鳄鱼。'],
  locd_desert: ['Dunes, gold and a sun temple. Bring water and a hat.', '沙丘、黄金和太阳神庙。记得带水和帽子。'],
  locd_frozen: ['Snow, pine and ice crystals. You will need warm clothes.', '雪、松树和冰晶。需要保暖衣物。'],
  locd_volcanic: ['Sulfur, obsidian and an angry mountain.', '硫磺、黑曜石和一座愤怒的火山。'],
  locd_ancient: ['The heart of the old civilisation.', '古文明的中心。'],
  lm_jg_camp: ['Expedition Camp', '探险队营地'], lm_jg_ruin: ['Vine Temple', '藤蔓神庙'], lm_jg_shrine: ['Obelisk Shrine', '方尖碑神龛'],
  lm_jg_falls: ['Jungle Pool', '丛林水潭'], lm_jg_den: ['Panther Den', '黑豹巢穴'],
  lm_sw_village: ['Stilt Village', '高脚村'], lm_sw_hut: ['Herbalist Hut', '草药师小屋'], lm_sw_lair: ['Matriarch Lair', '鳄母巢穴'], lm_sw_ruin: ['Sunken Shrine', '沉没神龛'],
  lm_ds_oasis: ['Oasis', '绿洲'], lm_ds_temple: ['Sun Temple', '太阳神庙'], lm_ds_camp: ['Mesa Camp', '台地营地'], lm_ds_pit: ['Scorpion Pit', '蝎子坑'], lm_ds_wreck: ['Sand-buried Ship', '沙埋古船'],
  lm_fr_station: ['Research Station', '科考站'], lm_fr_spring: ['Hot Spring', '温泉'], lm_fr_shrine: ['Moon Shrine', '月亮神龛'], lm_fr_cave: ['Ice Cave', '冰洞'],
  lm_vo_forge: ['Ancient Forge', '远古熔炉'], lm_vo_crater: ['Crater', '火山口'], lm_vo_camp: ['Ash Camp', '灰烬营地'],
  lm_an_gate: ['The Great Gate', '巨门'], lm_an_library: ['Sunken Library', '沉没图书馆'], lm_an_observatory: ['Observatory', '观星台'], lm_an_garden: ['Moon Garden', '月光花园'],
  lm_dock: ['Old Pier', '旧码头'],
});

// ---- generic terrain ----
const PAL = {
  jungle: { sand: [0xf2dca2, 0xe8cf92, 0xf6e6b8], wet: 0xd4b880, grass: [0x3f8a3a, 0x4a9a3f, 0x5aab45, 0x377a34, 0x6aa846], rock: [0x8f897c, 0x7d776c], cliff: [0x6f665a, 0x857a6c], trail: [0x9a7448, 0x8a6840], flat: 0x8a7050 },
  swamp: { sand: [0xb8a878, 0xa89a6c, 0xc4b486], wet: 0x8a7a54, grass: [0x5a7a3a, 0x4e6e34, 0x667f3c, 0x3f5f2e, 0x6e7a40], rock: [0x6f6a5a, 0x5f5a4c], cliff: [0x5a5446, 0x6a6252], trail: [0x6a5a3a, 0x5e5034], flat: 0x5a4a32 },
  desert: { sand: [0xf2d49a, 0xecc888, 0xf6dcaa], wet: 0xd8b47a, grass: [0xe8c486, 0xdcb278, 0xf0d0a0, 0xd8b070, 0xc8b060], rock: [0xc0805a, 0xb07050], cliff: [0xa8603e, 0xb8704c], trail: [0xc89a64, 0xbc905c], flat: 0xd0a070 },
  frozen: { sand: [0xc8ccd0, 0xb8bec4, 0xd4d8dc], wet: 0x9aa4ac, grass: [0xf4f8fc, 0xe8f0f8, 0xdfe8f2, 0xd6e2ee, 0xeef4fa], rock: [0x8a9098, 0x7a8088], cliff: [0x6f7680, 0x828a94], trail: [0xb8c0c8, 0xaab2ba], flat: 0xa8b0b8 },
  volcanic: { sand: [0x4a4440, 0x3e3a36, 0x55504a], wet: 0x34302c, grass: [0x6a7a3a, 0x5a6a34, 0x77706a, 0x5f5853, 0x6a6a50], rock: [0x3f3a38, 0x4a4440], cliff: [0x2e2a28, 0x3a3532], trail: [0x5a5048, 0x4e463e], flat: 0x4a4038 },
  ancient: { sand: [0xf0e0b0, 0xe8d6a0, 0xf6e8c0], wet: 0xd4c08a, grass: [0x8bcb55, 0x74bd4b, 0x6aaf48, 0x9fd35c, 0x7ab84a], rock: [0xc8bfa8, 0xb8b098], cliff: [0xb0a890, 0xa09880], trail: [0xd8ccb0, 0xccc0a4], flat: 0xd0c4a8 },
  city: { sand: [0xf6e3ad, 0xefd79c, 0xfaeabf], wet: 0xdcc28a, grass: [0x8bcb55, 0x74bd4b, 0x9fd35c, 0x7ab84a, 0x86c650], rock: [0x9c958a, 0x8a8379], cliff: [0x7f7468, 0x958676], trail: [0x8f8a84, 0x9a948c], flat: 0xb8ae9e },
};

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

// Sets up a Terrain instance for a generated location. Called before the
// height field is sampled.
export function setupProfile(T, P) {
  T.profile = P;
  T.pal = PAL[P.biome];
  // sites from polar coordinates
  T.lms = P.sites.map(s => ({ ...s, x: Math.cos(s.a) * s.d * P.R, z: Math.sin(s.a) * s.d * P.R }));
  T.trails = [];
  T.trailW = P.kind === 'city' ? 3.0 : 2.2;
  if (P.kind === 'city') { T.trails = CITY_STREETS; T.cityColor = cityColor; }
  T.genRaw = genRaw;
  T.genColor = genColor;
}

// After the heights exist: find the dock, the spawn and the trails.
export function finishProfile(T) {
  const P = T.profile;
  const dock = findDock(T, P.dockA);
  T.dock = dock;
  T.spawn = { x: dock.land.x, z: dock.land.z, yaw: dock.yaw + Math.PI };
  // trails from the dock to every site (bent a little so they look walked)
  if (P.kind !== 'city') {
    for (const L of T.lms) {
      if (L.crater) continue;
      const a = [dock.land.x, dock.land.z], b = [L.x, L.z];
      const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, mz = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12;
      T.trails.push([a, [mx, mz], b]);
    }
  }
}

// Walk from the centre toward the coast along `a`; the pier starts on the
// beach and reaches 13 m out over the water.
export function findDock(T, a) {
  const cx = Math.cos(a), sz = Math.sin(a);
  // scan inward from the open sea so ponds and lagoons are skipped
  let landR = 20;
  for (let r = 140; r > 10; r -= 0.5) {
    if (T.getHeight(cx * r, sz * r) >= 0.6) { landR = r - 0.8; break; }
  }
  const land = { x: cx * landR, z: sz * landR };
  const end = { x: cx * (landR + 14), z: sz * (landR + 14) };
  return { a, land, end, yaw: Math.atan2(cx, sz), len: 14, width: 2.6, y: 1.0 };
}

function genRaw(x, z) {
  const P = this.profile;
  const r = Math.hypot(x, z), th = Math.atan2(z, x);
  const cth = Math.cos(th), sth = Math.sin(th);
  const R = P.R * (1 + 0.12 * this.noise.fbm(cth * 1.2 + 3, sth * 1.2 - 2, 3)) + 4 * Math.sin(th * 3 + P.seed) + 3 * Math.sin(th * 5 + 1.3);
  const d = r / R;
  const beachW = P.beach ?? 0.15;
  const t = smoothstep(1.0, 1.0 - beachW - 0.12, d);
  let h;
  if (d >= 1) {
    const u = d - 1;
    h = Math.max(-(u * 16 + u * u * 55) - 0.05, -14);
  } else {
    const beach = (1 - d) * 7.5;
    let inl = P.base + P.hills * this.noise.fbm(x * 0.022, z * 0.022, 3) + 0.5 * this.noise2.noise(x * 0.07, z * 0.07);
    inl = shapeBiome(this, P, x, z, inl);
    h = P.ponds ? lerp(beach, inl, t) : lerp(beach, Math.max(beach, inl), t);
    for (const L of this.lms) {
      if (!L.flat) continue;
      const ld = Math.hypot(x - L.x, z - L.z);
      if (ld < L.flat * 1.8) {
        const k = smoothstep(L.flat * 1.8, L.flat * 0.8, ld);
        h = lerp(h, L.fh ?? (L.fh = Math.max(1.2, this.baseHeightAt(L.x, L.z))), k);
      }
    }
    if (P.kind === 'city') h = cityShape(x, z, h, d);
  }
  h += (hash2(Math.round(x * 3), Math.round(z * 3), 5) - 0.5) * 0.18 * (h > 0.6 ? 1 : 0.3) * (P.kind === 'city' && h > 1.5 ? 0.15 : 1);
  return { h, t: d >= 1 ? 0 : t };
}

function shapeBiome(T, P, x, z, inl) {
  const n = T.noise, n2 = T.noise2;
  if (P.peak) {
    const md = Math.hypot(x - P.peak.x, z - P.peak.z);
    const mt = Math.max(0, 1 - md / P.peak.r);
    const ridge = 1 - Math.abs(n.noise(x * 0.045, z * 0.045));
    inl += P.peak.h * Math.pow(mt, 1.5) * (0.75 + 0.4 * ridge);
  }
  if (P.biome === 'swamp') {
    const p = n2.noise(x * 0.035 + 4, z * 0.035 - 2);
    if (p > 0.3) inl -= (p - 0.3) * 9;
  }
  if (P.biome === 'desert') {
    inl += 1.3 * Math.abs(Math.sin(x * 0.075 + n.fbm(x * 0.01, z * 0.01, 2) * 3 + z * 0.03));
    if (P.mesa) {
      const md = Math.hypot(x - P.mesa.x, z - P.mesa.z);
      inl += P.mesa.h * smoothstep(P.mesa.r + 4, P.mesa.r - 1, md);
    }
  }
  if (P.cone) {
    const dc = Math.hypot(x - P.cone.x, z - P.cone.z);
    inl += P.cone.h * Math.pow(Math.max(0, 1 - dc / P.cone.r), 1.35);
    if (dc < P.cone.crater) inl -= (P.cone.crater - dc) * 1.6;
  }
  if (P.terraces) {
    const v = inl / P.terraces, q = Math.floor(v), f = v - q;
    inl = (q + smoothstep(0.7, 1, f)) * P.terraces;
  }
  return inl;
}

// the city: a flat terrace with a harbour basin on the south side
function cityShape(x, z, h, d) {
  const flat = 2.2;
  if (d < 0.86) h = lerp(h, flat, smoothstep(0.86, 0.7, d));
  return h;
}

function genColor(c, x, z, h, t, ny, forMap, _tc) {
  const P = this.profile, Pl = this.pal;
  const n1 = this.noise2.noise(x * 0.04, z * 0.04);
  const n2 = this.noise.noise(x * 0.11 + 7, z * 0.11);
  const n3 = this.noise2.noise(x * 0.19 - 3, z * 0.19 + 5);
  const jitter = 1 + (hash2(Math.round(x * 7), Math.round(z * 7), 3) - 0.5) * 0.08;
  const L = (hex, k) => c.lerp(_tc.set(hex), k);
  if (h < -0.2) {
    const dpt = clamp(-h / 9, 0, 1);
    c.set(P.biome === 'volcanic' ? 0x4a4440 : P.biome === 'swamp' ? 0x7a6a48 : n3 > 0.3 ? 0xfaeabf : 0xd8c690);
    L(P.biome === 'swamp' ? 0x3a4a2a : 0x1f6f80, dpt * 0.8);
  } else if (h < 0.4) {
    c.set(Pl.wet);
  } else if ((t < 0.5 && h < 2.4 && P.kind !== 'city') || h < 1.1) {
    c.set(n2 > 0.25 ? Pl.sand[1] : n3 > 0.45 ? Pl.sand[2] : Pl.sand[0]);
    if (h < 0.75) L(Pl.wet, 0.35 * (1 - (h - 0.4) / 0.35));
  } else if (ny < 0.7 || (P.biome === 'frozen' && h > 22) || (P.biome === 'volcanic' && h > 20)) {
    const band = Math.sin(h * 1.9 + n2 * 1.5);
    c.set(ny < 0.5 ? (band > 0.2 ? Pl.cliff[1] : Pl.cliff[0]) : (n2 > 0 ? Pl.rock[0] : Pl.rock[1]));
    if (P.biome === 'frozen' && ny > 0.55) L(0xf4f8fc, 0.6);
    if (P.biome === 'volcanic' && P.cone) {
      const dc = Math.hypot(x - P.cone.x, z - P.cone.z);
      if (dc < P.cone.crater + 3) L(0x3a1a10, 0.6);
    }
  } else {
    const G = Pl.grass;
    c.set(n1 > 0.38 ? G[3] : n1 > 0.1 ? G[2] : n1 > -0.18 ? G[1] : n1 > -0.42 ? G[0] : G[4]);
    if (n3 > 0.55 && n1 < 0.2) L(G[4], 0.4);
    if (ny < 0.83) L(Pl.rock[1], 0.25);
    if (P.biome === 'frozen' && h > 14) L(0xffffff, clamp((h - 14) / 8, 0, 0.5));
    if (P.biome === 'volcanic' && P.cone) {
      const dc = Math.hypot(x - P.cone.x, z - P.cone.z);
      if (dc < P.cone.r * 0.75) L(0x5f5853, clamp(1 - dc / (P.cone.r * 0.75), 0, 1) * 0.8);
    }
    if (P.biome === 'swamp' && h < 1.4) L(0x5a4a32, 0.35);
    if (P.biome === 'ancient' && P.terraces) {
      const f = (h / P.terraces) % 1;
      if (f > 0.05 && f < 0.75 && ny < 0.9) L(Pl.rock[0], 0.6);
    }
    const td = this.trailDist(x, z), w = this.trailW;
    if (td < w) {
      const k = td < w * 0.5 ? 1 : 1 - (td - w * 0.5) / (w * 0.5);
      L(n2 > 0.2 ? Pl.trail[1] : Pl.trail[0], 0.85 * k);
    }
    for (const LM of this.lms) {
      if (!LM.flat) continue;
      const ld = Math.hypot(x - LM.x, z - LM.z);
      if (ld < LM.flat) L(Pl.flat, (1 - ld / LM.flat) * 0.6 * (0.8 + n3 * 0.3));
    }
    if (P.kind === 'city' && this.cityColor) this.cityColor(c, x, z, L, n2);
  }
  if (!forMap) c.multiplyScalar(jitter);
}

// trail distance for generated locations (the home island uses its own list)
export function trailDistIn(trails, x, z) {
  let d = 1e9;
  for (const tr of trails) for (let i = 0; i < tr.length - 1; i++) {
    const a = tr[i], b = tr[i + 1];
    if (x < Math.min(a[0], b[0]) - 8 || x > Math.max(a[0], b[0]) + 8 || z < Math.min(a[1], b[1]) - 8 || z > Math.max(a[1], b[1]) + 8) continue;
    d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]));
  }
  return d;
}
