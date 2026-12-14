// Farming. Farm plots (upgradable), a greenhouse with two sheltered beds,
// sprinklers, compost bins and orchard trees planted from saplings.
// Crops have seasons (out of season they grow at half speed; winter frost
// kills tender crops outdoors), need water every day (rain, a watering can,
// a water bottle or a sprinkler), use up soil fertility (compost restores it;
// growing the same family twice in a row costs extra — rotate your crops),
// and neighbouring ripe crops of different kinds can cross-pollinate into a
// rare Golden Seed. Rare and seasonal crops: moonflower (winter), golden
// pumpkin (from golden seeds), cocoa (warm islands or the greenhouse).
import * as THREE from 'three';
import { flatMaterial } from '../core/lowpoly.js';
import { STRUCTURE_GEO, cropGeometry, fruitTreeGeometry } from '../models/structures.js';
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

// days to ripen, produce [id, min, max], seasons, family (rotation), look
export const CROPS = {
  carrot: { seed: 'carrot_seed', days: 2, give: ['carrot', 2, 4], seasons: ['spring', 'autumn'], fam: 'root', col: 0xf08a2a, kind: 'leafy' },
  potato: { seed: 'potato_seed', days: 3, give: ['potato', 2, 4], seasons: ['spring', 'summer', 'autumn', 'winter'], fam: 'root', col: 0xc8a060, kind: 'leafy', hardy: true },
  wheat: { seed: 'wheat_seed', days: 3, give: ['wheat', 3, 5], seasons: ['summer', 'autumn'], fam: 'grain', col: 0xe2c25a, kind: 'tall' },
  corn: { seed: 'corn_seed', days: 4, give: ['corn', 2, 4], seasons: ['summer'], fam: 'grain', col: 0xf0d040, kind: 'tall' },
  tomato: { seed: 'tomato_seed', days: 3, give: ['tomato', 3, 5], seasons: ['summer'], fam: 'fruit', col: 0xe8402a, kind: 'vine' },
  pumpkin: { seed: 'pumpkin_seed', days: 5, give: ['pumpkin', 1, 3], seasons: ['autumn'], fam: 'gourd', col: 0xf08a20, kind: 'vine' },
  rice: { seed: 'rice_seed', days: 4, give: ['rice', 3, 5], seasons: ['spring', 'summer'], fam: 'grain', col: 0xf0ead0, kind: 'tall', wet: true },
  pepper: { seed: 'pepper_seed', days: 3, give: ['fire_pepper', 2, 4], seasons: ['summer'], fam: 'fruit', col: 0xe8301a, kind: 'leafy', warm: true },
  cotton: { seed: 'cotton_seed', days: 4, give: ['cotton', 3, 5], seasons: ['summer'], fam: 'fibre', col: 0xfdfdf8, kind: 'tall' },
  melon: { seed: 'melon_seed', days: 4, give: ['melon', 1, 3], seasons: ['summer'], fam: 'gourd', col: 0x5aa83a, kind: 'vine' },
  cocoa: { seed: 'cocoa_seed', days: 5, give: ['cocoa', 2, 4], seasons: ['spring', 'summer', 'autumn'], fam: 'tree', col: 0x9a5a2a, kind: 'tall', warmOnly: true },
  moonflower: { seed: 'moonflower', days: 4, give: ['moonflower', 2, 3], seasons: ['winter'], fam: 'flower', col: 0xc8b8ff, kind: 'leafy', hardy: true, rare: true },
  golden: { seed: 'golden_seed', days: 6, give: ['golden_pumpkin', 1, 1], seasons: ['spring', 'summer', 'autumn'], fam: 'gourd', col: 0xffd34a, kind: 'vine', rare: true, minFert: 40 },
};
const SEED_CROP = {}; for (const [k, c] of Object.entries(CROPS)) SEED_CROP[c.seed] = k;
const TREES = { apple_sapling: { fruit: 'apple', every: 2, col: 0xd83a2a }, orange_sapling: { fruit: 'orange', every: 2, col: 0xf8a020 }, mango_sapling: { fruit: 'mango', every: 3, col: 0xf8c030 } };
const WARM = ['jungle', 'desert', 'volcanic', 'swamp'];
const FEEDS_COMPOST = { spoiled: 1, seaweed: 1, fiber: 0.5, hay: 0.5, berries: 0.5, banana: 0.5, mushroom: 0.5 };

const geoCache = new Map();
function cropGeo(crop, stage, withered) {
  const key = crop + stage + (withered ? 'w' : '');
  if (!geoCache.has(key)) { const g = cropGeometry(withered ? 0x7a6a4a : CROPS[crop].col, stage, CROPS[crop].kind); g.userData.shared = true; geoCache.set(key, g); }
  return geoCache.get(key);
}

export class Farming {
  constructor(game) {
    this.game = game;
    this.name = 'farming';
    this.key = 'farm';
    this.harvested = 0;
    this.register();
  }
  serialize() { return { h: this.harvested }; }
  restore(d) { this.harvested = (d && d.h) || 0; }
  newGame() { this.harvested = 0; }

  // ---------------------------------------------------------------- beds (shared by plots and the greenhouse)
  newBed() { return { crop: null, g: 0, w: false, dry: 0, fert: 70, last: null, dead: false }; }
  season() { return this.game.weather ? this.game.weather.season() : 'spring'; }
  stage(b) { if (!b.crop) return -1; const D = CROPS[b.crop].days; return b.g >= D ? 3 : Math.min(2, Math.floor((b.g / D) * 3)); }
  ripe(b) { return b.crop && !b.dead && b.g >= CROPS[b.crop].days; }
  // one day of growth
  growBed(b, sheltered, level, wateredBy, away = false) {
    if (!b.crop) { b.fert = Math.min(100, b.fert + 5); b.w = false; return; }
    if (b.dead || this.ripe(b)) { b.w = false; return; }
    const C = CROPS[b.crop], g = this.game, season = this.season();
    const watered = b.w || wateredBy;
    if (!watered) {
      // crops wait while you are away; at home they wilt after a few dry days
      if (away) { b.w = false; return; }
      b.dry++;
      const limit = ((g.weather && g.weather.cropWaterMul() > 1) || C.wet ? 2 : 3) + (sheltered ? 1 : 0) + g.modAdd('dryDays');
      if (b.dry >= limit) { b.dead = true; }
      b.w = false;
      return;
    }
    b.dry = 0;
    let sp = 1;
    if (!sheltered) {
      if (!C.seasons.includes(season)) sp = 0.5;
      if (season === 'winter' && !C.hardy) { b.frost = (b.frost || 0) + 1; if (b.frost >= 2) { b.dead = true; b.w = false; return; } sp = 0; }
      if (C.warmOnly && !WARM.includes(g.world.loc)) sp = 0;
      if (C.warm && WARM.includes(g.world.loc)) sp *= 1.3;
      if (C.wet && g.world.loc === 'swamp') sp *= 1.3;
    }
    if (b.fert >= 60) sp *= 1.25; else if (b.fert < 25) sp *= 0.75;
    sp *= 1 + (level - 1) * 0.15;
    if (g.skills && g.skills.growMul) sp *= g.skills.growMul();
    b.g += sp;
    b.w = false;
  }
  plant(b, seed) {
    const g = this.game, crop = SEED_CROP[seed];
    if (!crop || g.inv.count(seed) < 1) return false;
    const C = CROPS[crop];
    if (C.minFert && b.fert < C.minFert) { g.toast('needRichSoil', { n: C.minFert }, 'bad'); return false; }
    g.inv.remove(seed, 1);
    // rotation: the same family again drains the soil
    const same = b.last === C.fam && !g.modAdd('rotation');
    b.fert = Math.max(0, b.fert - (same ? 25 : 10));
    if (same) g.toast('sameFamily');
    Object.assign(b, { crop, g: 0, dry: 0, dead: false, frost: 0 });
    g.audio.play('dig');
    g.emit('plant', crop);
    return true;
  }
  harvest(b, at, neighbours = []) {
    const g = this.game;
    if (b.dead) {
      g.give('fiber', 1, at);
      g.toast('clearedWithered');
      Object.assign(b, { crop: null, g: 0, dead: false });
      return;
    }
    if (!this.ripe(b)) return;
    const C = CROPS[b.crop];
    const [id, lo, hi] = C.give;
    let n = lo + Math.floor(Math.random() * (hi - lo + 1));
    if (b.fert >= 60) n++;
    if (b.fert < 20) n = Math.max(1, n - 1);
    if (g.skills && g.skills.harvestBonus) n += g.skills.harvestBonus();
    g.give(id, n, at);
    // grain leaves straw for the animals
    if ((b.crop === 'wheat' || b.crop === 'rice') && g.ranch) g.give('hay', 1 + Math.floor(Math.random() * 2), at);
    // seeds come back sometimes
    if (Math.random() < 0.5 + g.modAdd('seedBack') && ITEMS[C.seed] && C.seed !== id) g.give(C.seed, 1, at);
    // cross-pollination with a different ripe neighbour
    if (neighbours.some(o => o !== b && this.ripe(o) && o.crop !== b.crop) && Math.random() < 0.1 * g.modMul('golden')) { g.give('golden_seed', 1, at); g.toast('crossPollinated', null, 'good'); g.emit('breed', 'crop'); }
    b.last = C.fam;
    b.fert = Math.max(0, b.fert - 8);
    this.harvested += n;
    g.emit('harvest', b.crop, n);
    g.toast('harvested', { x: t(id), n }, 'good');
    g.audio.play('pickup');
    Object.assign(b, { crop: null, g: 0, dead: false, frost: 0 });
  }
  water(b) {
    const g = this.game;
    if (b.w) return true;
    const can = g.inv.toolSlot('can');
    if (can >= 0) g.wearTool(g.inv.slots[can]);
    else if (g.inv.count('water') > 0) g.inv.remove('water', 1);
    else { g.toast('needWaterToWater', null, 'bad'); return false; }
    b.w = true;
    g.audio.play('splash');
    g.emit('water');
    return true;
  }
  fertilise(b) {
    const g = this.game;
    if (g.inv.count('compost') < 1) { g.toast('needCompost', null, 'bad'); return; }
    g.inv.remove('compost', 1);
    b.fert = Math.min(100, b.fert + 40);
    g.audio.play('dig');
    g.toast('fertilised', { n: Math.round(b.fert) }, 'good');
  }
  bedText(b) {
    if (!b.crop) return t('bedEmpty', { n: Math.round(b.fert) });
    if (b.dead) return t('bedDead');
    const C = CROPS[b.crop];
    return t('bedGrowing', { x: t(C.give[0]), p: Math.min(100, Math.round(b.g / C.days * 100)), w: b.w ? t('watered') : t('thirstyCrop'), n: Math.round(b.fert) });
  }
  seedsHave() { return Object.keys(SEED_CROP).filter(s => this.game.inv.count(s) > 0); }
  openSeedPicker(b, after) {
    const g = this.game, ui = g.ui, season = this.season();
    const seeds = this.seedsHave();
    if (!seeds.length) { g.toast('noSeeds', null, 'bad'); return; }
    if (seeds.length === 1) { if (this.plant(b, seeds[0])) after(); return; }
    const rows = seeds.map(sd => {
      const C = CROPS[SEED_CROP[sd]], inSeason = C.seasons.includes(season);
      return `<div class="row-card"><img class="big" src="${ICONS[sd] || ''}" alt=""><div class="rc-main"><b>${esc(t(sd))} ×${g.inv.count(sd)}</b><small>${esc(t('cropInfo', { d: C.days, s: C.seasons.map(x => t('season_' + x)).join(', ') }))}</small>${inSeason ? '' : `<small class="bad">${esc(t('outOfSeason'))}</small>`}</div><div class="btnrow"><button class="btn small" data-seed="${sd}">${esc(t('plantBtn'))}</button></div></div>`;
    }).join('');
    const m = ui.openModal('seeds', ui.head(t('chooseSeed')) + `<div class="scroll">${rows}</div>`, true);
    m.querySelectorAll('[data-seed]').forEach(btn => btn.addEventListener('click', () => { ui.click(); ui.closeModal(); if (this.plant(b, btn.dataset.seed)) after(); }));
  }
  bedActions(b, add, s, idx = 0) {
    const g = this.game, at = { x: s.x, y: s.y + 0.6, z: s.z };
    const refresh = () => this.game.structures.defs[s.kind].refresh(s);
    const sfx = idx ? ' ' + (idx === 1 ? t('bedL') : t('bedR')) : '';
    if (!b.crop) {
      add('plant' + idx, t('plantSeeds') + sfx, { img: ICONS.carrot_seed, pri: 8 - idx, off: !this.seedsHave().length, offMsg: 'noSeeds', run: () => this.openSeedPicker(b, refresh) });
      if (b.fert < 90 && g.inv.count('compost')) add('fert' + idx, t('useCompost') + sfx, { img: ICONS.compost, pri: 3, run: () => { this.fertilise(b); refresh(); } });
      return;
    }
    if (b.dead || this.ripe(b)) { add('harvest' + idx, (b.dead ? t('clearBed') : t('harvestX', { x: t(CROPS[b.crop].give[0]) })) + sfx, { img: ICONS[CROPS[b.crop].give[0]], pri: 9 - idx, run: () => { g.player.anim.play('gather'); this.harvest(b, at, this.neighbourBeds(s)); refresh(); } }); return; }
    if (!b.w) add('water' + idx, t('waterCrops') + sfx, { img: ICONS.watering_can, pri: 7 - idx, run: () => { g.player.anim.play('gather'); if (this.water(b)) refresh(); } });
  }
  neighbourBeds(s) { return this.game.structures.list.filter(o => o !== s && o.kind === 'farm_plot' && Math.hypot(o.x - s.x, o.z - s.z) < 3.8).map(o => o.data.bed); }

  // ---------------------------------------------------------------- the buildings
  register() {
    const g = this.game, S = g.structures, F = this;
    const cropMesh = (s, key, b, x = 0, z = 0) => {
      let m = s[key];
      if (!m) { m = new THREE.Mesh(new THREE.BufferGeometry(), flatMaterial()); m.castShadow = true; m.position.set(x, s.kind === 'greenhouse' ? 0.25 : 0, z); s.root.add(m); s[key] = m; }
      const st = F.stage(b);
      m.visible = st >= 0;
      if (st >= 0) m.geometry = cropGeo(b.crop, st, b.dead);
    };
    S.register('farm_plot', {
      sys: 'farming', cost: { wood: 4, stone: 2 }, levels: [{ stone: 6, compost: 2 }, { copper: 3, plank: 4 }],
      place: { hw: 1.25, hd: 1.25, slope: 0.8 }, r: 0, range: 2.2,
      geo: (lv, s) => STRUCTURE_GEO.farm_plot(lv, { wet: s && s.data.bed && s.data.bed.w }),
      init: s => { s.data.bed = F.newBed(); },
      build: s => { s.crop = null; s._wet = undefined; },
      refresh: s => {
        const b = s.data.bed;
        const wet = !!b.w;
        if (s._wet !== wet) { s._wet = wet; s.mesh.geometry.dispose(); s.mesh.geometry = STRUCTURE_GEO.farm_plot(s.level, { wet }); }
        cropMesh(s, 'crop', b);
      },
      actions: (s, add) => F.bedActions(s.data.bed, add, s),
      // level 3 plots have drip irrigation and water themselves
      onDay: (s, day, away) => { const b = s.data.bed; F.growBed(b, false, s.level, s.level >= 3 || F.sprinkled(s) || F.rainedToday, away); },
      info: s => F.bedText(s.data.bed),
      panel: s => `<small>${esc(t('fertility', { n: Math.round(s.data.bed.fert) }))} · ${esc(t('lastFamily', { x: s.data.bed.last ? t('fam_' + s.data.bed.last) : '—' }))}</small>`,
    });
    S.register('greenhouse', {
      sys: 'farming', cost: { glass: 8, plank: 8, stone: 6 }, levels: [{ glass: 4, copper: 4, gears: 1 }],
      place: { hw: 2.9, hd: 2.4, slope: 1.2, floor: 'max' }, r: 1, range: 4.0,
      geo: lv => STRUCTURE_GEO.greenhouse(lv),
      init: s => { s.data.beds = [F.newBed(), F.newBed()]; },
      build: (s, root) => {
        s.cropA = s.cropB = null;
        const glass = new THREE.Mesh(STRUCTURE_GEO.greenhouse_glass(), new THREE.MeshLambertMaterial({ color: 0xcfefff, transparent: true, opacity: 0.28, depthWrite: false }));
        root.add(glass);
      },
      refresh: s => { cropMesh(s, 'cropA', s.data.beds[0], -1.4, 0); cropMesh(s, 'cropB', s.data.beds[1], 1.4, 0); },
      actions: (s, add) => {
        // the bed on the player's side first
        const P = g.player.pos, c = Math.cos(s.ry), sn = Math.sin(s.ry);
        const lx = (P.x - s.x) * c - (P.z - s.z) * sn;
        const order = lx < 0 ? [0, 1] : [1, 0];
        for (const i of order) F.bedActions(s.data.beds[i], add, s, i + 1);
      },
      onDay: (s, day, away) => { for (const b of s.data.beds) F.growBed(b, true, 1 + (s.level >= 2 ? 0.5 : 0), s.level >= 2, away); },
      info: s => s.data.beds.map((b, i) => (i ? t('bedR') : t('bedL')) + ': ' + F.bedText(b)).join(' · '),
    });
    S.register('sprinkler', {
      sys: 'farming', cost: { copper: 3, gears: 1, glass: 1 }, levels: [{ copper: 3, gears: 1 }],
      place: { hw: 0.4, hd: 0.4 }, r: 0.4, round: true, range: 1.6,
      geo: lv => STRUCTURE_GEO.sprinkler(lv),
      info: s => t('sprinklerInfo', { n: s.level >= 2 ? 7 : 4.5 }),
      update: (s, dt) => { if (s.mesh) s.mesh.rotation.y += dt * 1.2; },
    });
    S.register('compost_bin', {
      sys: 'farming', cost: { wood: 6 }, levels: [],
      place: { hw: 0.7, hd: 0.7 }, r: 0.7, range: 1.9,
      geo: lv => STRUCTURE_GEO.compost_bin(lv),
      init: s => { s.data.fill = 0; s.data.ready = 0; },
      actions: (s, add) => {
        if (s.data.ready > 0) add('takeCompost', t('takeCompost', { n: s.data.ready }), { img: ICONS.compost, pri: 9, run: () => { g.give('compost', s.data.ready, { x: s.x, y: s.y + 1, z: s.z }); s.data.ready = 0; } });
        const can = Object.keys(FEEDS_COMPOST).filter(id => g.inv.count(id) > 0);
        if (can.length) add('addCompost', t('addToCompost'), { img: ICONS[can[0]], pri: 6, run: () => {
          let added = 0;
          for (const id of can) { const n = g.inv.count(id); if (id === 'fiber' && n <= 6) continue; const k = id === 'fiber' ? n - 6 : n; g.inv.remove(id, k); s.data.fill += k * FEEDS_COMPOST[id]; added += k; }
          g.toast(added ? 'compostAdded' : 'compostKeepFiber', { n: added }); g.audio.play('dig');
        } });
      },
      onDay: s => { const k = Math.floor(s.data.fill / 3); if (k > 0) { s.data.fill -= k * 3; s.data.ready += k * 2; } },
      info: s => t('compostInfo', { f: Math.round(s.data.fill * 10) / 10, r: s.data.ready }),
    });
    S.register('fruit_tree', {
      sys: 'farming', cost: {}, levels: [], noRecipe: true,
      place: { hw: 0.8, hd: 0.8 }, r: 0.35, round: true, range: 2.0,
      geo: (lv, s) => { const T = (s && TREES[s.data.sap]) || TREES.apple_sapling; return fruitTreeGeometry(T.col, s ? Math.min(3, Math.floor((s.data.g || 0) / 2)) : 3, s ? !!s.data.ripe : true); },
      init: s => { s.data.g = 0; s.data.fruitT = 0; s.data.ripe = false; },
      build: s => { s._key = null; },
      refresh: s => {
        const T = TREES[s.data.sap] || TREES.apple_sapling, st = Math.min(3, Math.floor(s.data.g / 2));
        const key = (s.data.sap || 'apple') + st + s.data.ripe;
        if (s._key !== key) { s._key = key; s.mesh.geometry.dispose(); s.mesh.geometry = fruitTreeGeometry(T.col, st, s.data.ripe); }
      },
      actions: (s, add) => {
        const T = TREES[s.data.sap];
        if (s.data.ripe) add('pickFruit', t('pickFruit', { x: t(T.fruit) }), { img: ICONS[T.fruit], pri: 9, run: () => {
          g.player.anim.play('gather');
          const n = 3 + Math.floor(Math.random() * 3);
          g.give(T.fruit, n, { x: s.x, y: s.y + 1.5, z: s.z });
          s.data.ripe = false; s.data.fruitT = 0;
          g.emit('harvest', T.fruit, n); F.harvested += n;
          g.structures.defs.fruit_tree.refresh(s);
        } });
      },
      onDay: s => {
        const T = TREES[s.data.sap];
        if (!T) return;
        if (s.data.g < 6) { s.data.g += 1; return; }
        if (F.season() === 'winter') return;
        s.data.fruitT += 1;
        if (s.data.fruitT >= T.every) s.data.ripe = true;
      },
      info: s => s.data.g < 6 ? t('treeGrowing', { n: 6 - s.data.g }) : s.data.ripe ? t('treeRipe') : t('treeFruiting'),
    });
  }
  // did it rain today? (sprinklers and rain water every plot)
  get rainedToday() { return this._rained || false; }
  sprinkled(s) {
    return this.game.structures.list.some(o => o.kind === 'sprinkler' && !this.game.structures.broken(o) && Math.hypot(o.x - s.x, o.z - s.z) < (o.level >= 2 ? 7 : 4.5));
  }
  update(dt) {
    const g = this.game;
    // rain waters every outdoor bed
    if (g.weather && g.weather.raining() && g.structures) {
      this._rained = true;
      for (const s of g.structures.list) if (s.kind === 'farm_plot' && !s.data.bed.w) { s.data.bed.w = true; g.structures.defs.farm_plot.refresh(s); }
    }
  }
  afterStructuresDay() { this._rained = false; }
  useLabel(id) { return TREES[id] ? t('plantTree') : null; }
  // saplings are planted straight into the ground
  useItem(s) {
    const g = this.game;
    if (!TREES[s.id]) return false;
    const P = g.player.pos, f = g.player.forward;
    // the first free spot in front of the player (a little to either side is fine)
    let spot = null;
    for (const d of [1.6, 2.2, 1.2, 2.8]) for (const a of [0, 0.35, -0.35, 0.7, -0.7]) {
      if (spot) break;
      const c = Math.cos(a), sn = Math.sin(a), fx = f.x * c - f.z * sn, fz = f.x * sn + f.z * c;
      const x = P.x + fx * d, z = P.z + fz * d, y = g.world.getHeight(x, z);
      if (y >= 0.4 && g.world.colliders.free(x, z, 0.6) && !g.structures.overlaps(x, z, 0.8) && !(g.house && g.house.onFootprint(x, z))) spot = { x, y, z };
    }
    if (!spot) { g.toast('cantPlantHere', null, 'bad'); return true; }
    const { x, y, z } = spot;
    g.inv.remove(s.id, 1);
    const st = g.structures.place('fruit_tree', x, z, 0, y);
    st.data.sap = s.id;
    g.structures.defs.fruit_tree.refresh(st);
    g.player.anim.play('dig');
    g.audio.play('dig');
    g.toast('treePlanted', { x: t(s.id) }, 'good');
    g.emit('plant', TREES[s.id].fruit);
    return true;
  }
}

addStrings({
  farm_plot: ['Farm Plot', '农田'], d_farm_plot: ['Plant seeds, water daily, harvest. Upgrade for richer soil and irrigation.', '播种、每天浇水、收获。升级可获得更肥沃的土壤和自动灌溉。'],
  lvl_farm_plot_2: ['Stone border: crops grow 15% faster.', '石砌边框：作物生长快 15%。'], lvl_farm_plot_3: ['Drip irrigation: waters itself every day.', '滴灌：每天自动浇水。'],
  greenhouse: ['Greenhouse', '温室'], d_greenhouse: ['Two sheltered beds: any crop, any season, safe from storms.', '两块受保护的苗床：任何作物、任何季节，不怕风暴。'],
  lvl_greenhouse_2: ['Heated and irrigated: faster and self-watering.', '加热和灌溉：长得更快且自动浇水。'],
  sprinkler: ['Sprinkler', '洒水器'], d_sprinkler: ['Waters every farm plot around it each morning.', '每天早上给周围的农田浇水。'], lvl_sprinkler_2: ['Wider spray.', '喷洒范围更大。'],
  sprinklerInfo: ['Waters plots within {n} m.', '为 {n} 米内的农田浇水。'],
  compost_bin: ['Compost Bin', '堆肥箱'], d_compost_bin: ['Turns spoiled food, seaweed and plant waste into compost overnight.', '一夜之间把腐烂食物、海藻和植物废料变成堆肥。'],
  compostInfo: ['Filling: {f}/3 · Ready: {r}', '填充：{f}/3 · 可取：{r}'], takeCompost: ['Take compost ({n})', '取出堆肥（{n}）'], addToCompost: ['Add scraps to compost', '把废料放进堆肥'],
  compostAdded: ['Added {n} scraps.', '放入了 {n} 份废料。'], compostKeepFiber: ['Nothing to add (keeping 6 fiber for rope).', '没有可放的（保留 6 根纤维做绳子）。'],
  fruit_tree: ['Fruit Tree', '果树'], d_fruit_tree: ['An orchard tree. Grows for 6 days, then bears fruit (not in winter).', '果树。生长 6 天后结果（冬天不结果）。'],
  treeGrowing: ['Growing: {n} more days.', '生长中：还需 {n} 天。'], treeRipe: ['Ripe fruit!', '果子熟了！'], treeFruiting: ['Fruit is forming.', '正在结果。'],
  plantTree: ['Plant here', '种在这里'],
  pickFruit: ['Pick {x}', '摘{x}'], treePlanted: ['{x} planted.', '种下了{x}。'], cantPlantHere: ['You can\'t plant a tree here.', '这里不能种树。'],
  plantSeeds: ['Plant seeds', '播种'], plantBtn: ['Plant', '种下'], chooseSeed: ['Choose seeds', '选择种子'], noSeeds: ['You have no seeds. Buy some at the market.', '你没有种子。去集市买一些。'],
  cropInfo: ['Ripe in {d} days · {s}', '{d} 天成熟 · {s}'], outOfSeason: ['Out of season: grows at half speed outdoors (winter frost kills it).', '非当季：户外生长减半（冬霜会冻死）。'],
  waterCrops: ['Water', '浇水'], needWaterToWater: ['You need a watering can or a bottle of water.', '需要水壶或一瓶水。'], watered: ['watered', '已浇水'], thirstyCrop: ['needs water', '需要浇水'],
  harvestX: ['Harvest {x}', '收获{x}'], harvested: ['Harvested {n} × {x}', '收获了 {n} 个{x}'], clearBed: ['Clear the withered crop', '清理枯萎的作物'], clearedWithered: ['You clear the withered plants.', '你清理了枯萎的植物。'],
  bedEmpty: ['Empty · soil {n}%', '空地 · 肥力 {n}%'], bedDead: ['Withered — clear it and replant.', '已枯萎——清理后重新种植。'], bedGrowing: ['{x} {p}% · {w} · soil {n}%', '{x} {p}% · {w} · 肥力 {n}%'],
  bedL: ['(left)', '（左）'], bedR: ['(right)', '（右）'], useCompost: ['Add compost', '施堆肥'], needCompost: ['You need compost.', '需要堆肥。'], fertilised: ['Soil fertility {n}%', '土壤肥力 {n}%'],
  needRichSoil: ['This seed needs soil fertility {n}%+. Add compost.', '这种种子需要 {n}% 以上的肥力。施点堆肥。'],
  sameFamily: ['Same crop family as last time — the soil tires. Rotate crops!', '和上次是同一类作物——土壤会变贫瘠。轮作吧！'],
  crossPollinated: ['Cross-pollination! You found a Golden Seed.', '异花授粉！你得到了一颗黄金种子。'],
  fertility: ['Soil fertility {n}%', '土壤肥力 {n}%'], lastFamily: ['Last crop family: {x}', '上一茬作物类别：{x}'],
  fam_root: ['roots', '根茎'], fam_grain: ['grain', '谷物'], fam_fruit: ['fruit', '果实'], fam_gourd: ['gourds', '瓜类'], fam_fibre: ['fibre', '纤维'], fam_tree: ['tree crops', '树作物'], fam_flower: ['flowers', '花卉'],
  golden_pumpkin: ['Golden Pumpkin', '金南瓜'], d_golden_pumpkin: ['A legendary crop. Collectors and the mayor pay a fortune.', '传说中的作物。收藏家和市长愿意出大价钱。'],
});
