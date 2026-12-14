// Diving. With a diving mask in the backpack the player can dive from the
// surface and swim along the seabed until the air runs out. Fins make you
// faster, an air tank adds air and a deep suit lets you go below 8 m.
// Every island's sea floor holds seaweed, coral, clams (pearls), seabed ore
// (the island's rare mineral), sunken chests, a sunken wreck you can swim
// into, and an underwater cave with a glowing crystal grotto.
import * as THREE from 'three';
import { LP, G, flatMaterial } from '../core/lowpoly.js';
import { RNG, clamp, damp } from '../core/math.js';
import { chest, shipwreck } from '../models/props.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { ITEMS } from './inventory.js';

const BASE_AIR = 30, TANK_AIR = 60;
const SHALLOW_MAX = 8;           // without a deep suit
const KINDS = {
  seaweed: { give: [['seaweed', 2]], regrow: 1, n: 14 },
  coral: { give: [['coral', 1]], regrow: 3, n: 10 },
  clam: { give: [['pearl', 1, 0.35], ['seaweed', 1]], regrow: 4, n: 8 },
  ore: { give: [], regrow: 5, n: 5, tool: 'pickaxe' },
  chest: { give: [], regrow: 0, n: 3 },
};
// each island's sea floor mineral and sunken-treasure loot
const SEA = {
  home: { ore: 'iron', loot: { ancient_coin: 2, pearl: 1, coins: 25 } },
  jungle: { ore: 'copper', loot: { amber: 1, ancient_coin: 2, coins: 30 } },
  swamp: { ore: 'clay', loot: { pearl: 2, scrap: 3, coins: 30 } },
  desert: { ore: 'gold', loot: { gold: 2, ancient_coin: 3, coins: 40 } },
  frozen: { ore: 'crystal', loot: { crystal: 1, pearl: 1, coins: 40 } },
  volcanic: { ore: 'obsidian', loot: { obsidian: 2, sulfur: 3, coins: 45 } },
  ancient: { ore: 'relic', loot: { relic: 1, ancient_coin: 4, coins: 60 } },
  city: { ore: 'scrap', loot: { scrap: 4, gears: 1, coins: 30 } },
};
const WRECK_LOOT = { home: { sailcloth: 1, rope: 4, iron: 3, coins: 40 }, default: { sailcloth: 2, gears: 2, steel: 1, coins: 80 } };
const CAVE_LOOT = { crystal: 2, pearl: 2, ancient_coin: 3, coins: 60 };

export class Diving {
  constructor(game) {
    this.game = game;
    this.name = 'diving';
    this.key = 'dive';
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.spots = [];          // seabed things of this location
    this.diving = false;
    this.air = BASE_AIR;
    this.dived = 0;
    this.taken = {};          // loc state: id -> day it was taken (or 1 for one-time loot)
    this.buildHud();
    // the water surface seen from below
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: 0x7ccbe0, transparent: true, opacity: 0.8, side: THREE.BackSide, fog: false, depthWrite: false }));
    surf.rotation.x = -Math.PI / 2; surf.position.y = -0.02; surf.visible = false; surf.renderOrder = 5;
    game.scene.add(surf);
    this.surf = surf;
  }
  buildHud() {
    const hud = document.getElementById('hud') || document.body;
    this.overlay = document.createElement('div'); this.overlay.id = 'underwater';
    this.o2 = document.createElement('div'); this.o2.id = 'o2';
    this.o2.innerHTML = `<div class="o2l"></div><div class="pbar"><i></i></div>`;
    hud.prepend(this.overlay); hud.appendChild(this.o2);
  }

  // ---------------------------------------------------------------- save
  serialize() { return { dived: this.dived }; }
  restore(d) { this.dived = (d && d.dived) || 0; }
  serializeLoc() { return { taken: this.taken }; }
  restoreLoc(d) { this.taken = (d && d.taken) || {}; this.refresh(); }
  clearLoc() { this.taken = {}; }
  newGame() { this.taken = {}; this.surface(true); this.dived = 0; }
  onWorld(w) { this.surface(true); this.taken = {}; this.populate(w); }

  // ---------------------------------------------------------------- gear
  maxAir() { const g = this.game; return BASE_AIR + (g.inv.count('air_tank') ? TANK_AIR : 0) + (g.skills && g.skills.airBonus ? g.skills.airBonus() : 0); }
  maxDepth() { return this.game.inv.count('deep_suit') ? 40 : SHALLOW_MAX; }
  hasMask() { return this.game.inv.count('diving_mask') > 0; }
  moveMul() {
    const g = this.game;
    if (!g.player.swimming) return 1;
    return (g.inv.count('fins') ? 1.6 : 1) * (this.diving ? 0.85 : 1);
  }

  // ---------------------------------------------------------------- the sea floor
  populate(w) {
    for (const s of this.spots) s.mesh.removeFromParent();
    this.spots = [];
    const loc = w.loc, sea = SEA[loc] || SEA.home;
    const T = w.terrain, R = T.radius;
    const rng = new RNG(((loc.length * 7919) ^ 0x5eabed) + loc.charCodeAt(0) * 131);
    const depthAt = (x, z) => -w.getHeight(x, z);
    const free = (x, z, r) => this.spots.every(s => (s.x - x) ** 2 + (s.z - z) ** 2 > (s.r + r) ** 2) && (!w.dock || Math.hypot(x - w.dock.mooring.x, z - w.dock.mooring.z) > 10);
    const find = (minD, maxD, r, tries = 300) => {
      for (let k = 0; k < tries; k++) {
        const a = rng.range(0, Math.PI * 2), d = rng.range(R * 0.55, 132);
        const x = Math.cos(a) * d, z = Math.sin(a) * d, dep = depthAt(x, z);
        if (dep >= minD && dep <= maxD && free(x, z, r)) return { x, z, y: -dep };
      }
      return null;
    };
    let id = 0;
    for (const [kind, K] of Object.entries(KINDS)) {
      for (let i = 0; i < K.n; i++) {
        const p = find(kind === 'chest' ? 3.5 : 1.8, kind === 'chest' ? 12 : 9, 1.2);
        if (!p) continue;
        this.addSpot({ id: kind + (id++), kind, ...p, r: 0.9, give: kind === 'ore' ? [[sea.ore, 2]] : kind === 'chest' ? Object.entries(sea.loot).map(([k, n]) => [k, n]) : K.give, regrow: K.regrow, tool: K.tool });
      }
    }
    // a sunken wreck in deeper water (the deep suit's reward) and a cave
    const wp = find(loc === 'home' ? 5 : 9, loc === 'home' ? 8 : 16, 7, 600) || find(4, 20, 7, 600);
    if (wp) {
      const yaw = rng.range(0, 6.28);
      this.wreck = { x: wp.x, z: wp.z, y: wp.y, yaw };
      const m = new THREE.Mesh(shipwreck(), flatMaterial());
      m.position.set(wp.x, wp.y - 0.3, wp.z); m.rotation.set(0.08, yaw, 0.22); m.scale.setScalar(1.25);
      this.group.add(m);
      this.spots.push({ id: 'wreckhull', kind: 'deco', x: wp.x, z: wp.z, r: 6, mesh: m });
      // the hold chest inside the hull
      this.addSpot({ id: 'wreck', kind: 'chest', x: wp.x, z: wp.z, y: wp.y + 0.15, r: 1, give: Object.entries(WRECK_LOOT[loc] || WRECK_LOOT.default), regrow: 0, inside: 'wreck', journal: loc === 'home' ? null : 'j_tide3' });
    }
    const cp = find(6, 14, 7, 600);
    if (cp) {
      this.cave = cp;
      const m = this.caveMesh(rng);
      m.position.set(cp.x, cp.y - 0.2, cp.z); m.rotation.y = rng.range(0, 6.28);
      this.group.add(m);
      this.spots.push({ id: 'cavedome', kind: 'deco', x: cp.x, z: cp.z, r: 6, mesh: m });
      this.addSpot({ id: 'cave', kind: 'chest', x: cp.x, z: cp.z, y: cp.y + 0.1, r: 1, give: Object.entries(CAVE_LOOT), regrow: 0, inside: 'cave' });
      // the Tide-keepers' drowned shrine: the Tide Key rests here
      if (loc === 'ancient') this.addSpot({ id: 'tidekey', kind: 'chest', x: cp.x - 1.5, z: cp.z + 1.1, y: cp.y + 0.1, r: 1, give: [['tide_key', 1]], regrow: 0, inside: 'cave' });
      this.addSpot({ id: 'caveore', kind: 'ore', x: cp.x + 1.6, z: cp.z - 1.2, y: cp.y + 0.1, r: 0.8, give: [['crystal', 1]], regrow: 6, tool: 'pickaxe' });
    }
    this.refresh();
  }
  caveMesh(rng) {
    const lp = new LP(77);
    // a ring of rock with an opening facing +Z, roofed over: an underwater grotto
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue; // entrance
      lp.add(G.dode(1.6 + rng.range(0, 0.5), 0), 0x5a6470, { p: [Math.cos(a) * 4, 1.2, Math.sin(a) * 4], s: [1, 1.5, 1], jitter: 0.4 });
    }
    lp.add(G.dode(4.6, 0), 0x4e5862, { p: [0, 4.4, 0], s: [1, 0.45, 1], jitter: 0.6 });
    // glowing crystals inside
    for (let i = 0; i < 6; i++) lp.add(G.octa(0.35 + rng.range(0, 0.25)), 0x9fe8ff, { p: [rng.range(-2.2, 2.2), 0.4, rng.range(-2.2, 0.5)], s: [0.6, 1.8, 0.6] });
    const m = new THREE.Mesh(lp.build(), flatMaterial());
    const glow = new THREE.PointLight(0x9fe8ff, 3, 9, 1.6); glow.position.y = 1.4; m.add(glow);
    return m;
  }
  addSpot(s) {
    const m = this.spotMesh(s);
    m.position.set(s.x, s.y, s.z);
    m.userData.sys = { pos: new THREE.Vector3(s.x, s.y, s.z), range: 2.4, interact: () => this.collect(s), valid: () => this.diving && !this.taken[s.id] };
    s.mesh = m;
    this.group.add(m);
    this.spots.push(s);
  }
  spotMesh(s) {
    const lp = new LP(s.id.length * 13 + 5);
    switch (s.kind) {
      case 'seaweed': for (let i = 0; i < 5; i++) lp.add(G.cone(0.12, 1.2 + (i % 3) * 0.4, 4), i % 2 ? 0x2f8a4a : 0x3fa05a, { p: [Math.cos(i * 1.3) * 0.35, 0.6, Math.sin(i * 1.3) * 0.35], r: [0.15 * (i % 2 ? 1 : -1), 0, 0.1] }); break;
      case 'coral': for (let i = 0; i < 6; i++) lp.add(G.cyl(0.05, 0.1, 0.7, 5), i % 2 ? 0xff7a8a : 0xff9a5a, { p: [Math.cos(i) * 0.2, 0.35, Math.sin(i) * 0.2], r: [Math.cos(i * 2) * 0.5, 0, Math.sin(i * 2) * 0.5] }); lp.add(G.ico(0.25, 0), 0xff7a8a, { p: [0, 0.15, 0] }); break;
      case 'clam': lp.add(G.sphere(0.32, 7, 3), 0xb8a8c8, { p: [0, 0.1, 0], s: [1, 0.35, 0.85] }); lp.add(G.sphere(0.32, 7, 3), 0xd8c8e8, { p: [0, 0.22, -0.05], s: [1, 0.3, 0.85], r: [-0.4, 0, 0] }); break;
      case 'ore': { const col = (ITEMS[s.give[0][0]] && ITEMS[s.give[0][0]].ic && ITEMS[s.give[0][0]].ic[2]) || 0xd0c0a0; lp.add(G.dode(0.7, 0), 0x5a6068, { p: [0, 0.35, 0], jitter: 0.2 }); for (let i = 0; i < 4; i++) lp.add(G.octa(0.16), col, { p: [Math.cos(i * 1.6) * 0.5, 0.45 + (i % 2) * 0.2, Math.sin(i * 1.6) * 0.5] }); break; }
      case 'chest': return new THREE.Mesh(chest(), flatMaterial());
      default: break;
    }
    return new THREE.Mesh(lp.build(), flatMaterial());
  }
  refresh() {
    const day = this.game.world.sky.day;
    for (const s of this.spots) {
      if (s.kind === 'deco') continue;
      const tk = this.taken[s.id];
      if (tk && s.regrow && day - tk >= s.regrow) delete this.taken[s.id];
      s.mesh.visible = !this.taken[s.id] || s.kind === 'chest';
      if (s.kind === 'chest') s.mesh.rotation.x = this.taken[s.id] ? -0.0 : 0;
    }
  }
  onDay() { this.refresh(); }
  pickables() { return this.diving ? this.spots.filter(s => s.kind !== 'deco' && s.mesh.visible && !this.taken[s.id]).map(s => s.mesh) : []; }
  // the wreck hull and cave walls block swimming, except through their openings
  collide(pos, r) {
    if (!this.diving) return;
    for (const s of this.spots) {
      if (s.kind !== 'deco') continue;
      const dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz);
      if (s.id === 'cavedome' && d > 3.2 && d < 5.4) {
        // walls everywhere but the entrance
        const a = Math.atan2(dz, dx) - s.mesh.rotation.y;
        const rel = Math.atan2(Math.sin(a), Math.cos(a));
        if (Math.abs(rel - Math.PI / 2) > 0.5) { const k = (d < 4.3 ? 3.2 : 5.4) / d; pos.x = s.x + dx * k; pos.z = s.z + dz * k; }
      }
    }
  }

  // ---------------------------------------------------------------- diving
  actions(add, P, mode) {
    const g = this.game;
    if (mode !== 'swim') return;
    if (this.diving) {
      let best = null, bd = 2.4;
      for (const s of this.spots) {
        if (s.kind === 'deco' || this.taken[s.id] || !s.mesh.visible) continue;
        const d = Math.hypot(s.x - P.x, s.z - P.z);
        if (d < bd && Math.abs((s.y || 0) - P.y) < 2.6) { bd = d; best = s; }
      }
      if (best) add('dcollect', t(best.kind === 'chest' ? 'openSunken' : best.kind === 'ore' ? 'mineSeabed' : 'collect_' + best.kind), { img: ICONS[best.kind === 'chest' ? 'coins' : best.give[0][0]] || '', pri: 9, run: () => this.collect(best) });
      add('surface', t('surfaceUp'), { glyph: GLYPH.dive, pri: 4, run: () => this.surface() });
      return;
    }
    const depth = -g.world.getHeight(P.x, P.z);
    if (depth < 2.2) return;
    if (this.hasMask()) add('dive', t('diveDown'), { glyph: GLYPH.dive, pri: 6, run: () => this.dive() });
    else add('dive', t('diveDown'), { glyph: GLYPH.dive, off: true, offMsg: 'needMask', pri: 1, run: () => {} });
  }
  dive() {
    const g = this.game;
    if (!this.hasMask() || !g.player.swimming) return;
    this.diving = true;
    this.air = Math.min(this.air, this.maxAir());
    this.dived++;
    g.audio.play('bubble');
    g.emit('dive', g.world.loc);
    if (!g.flags.dived) { g.flags.dived = true; g.toast('firstDive', null, 'good'); }
  }
  surface(silent) {
    const g = this.game;
    const was = this.diving;
    this.diving = false;
    g.diveDepth = 0;
    if (!silent && was) g.audio.play('splash');
  }
  collect(s) {
    const g = this.game;
    if (!this.diving || this.taken[s.id]) return;
    const P = g.player.pos;
    if (Math.hypot(s.x - P.x, s.z - P.z) > 3) { g.toast('swimCloser'); return; }
    if (s.tool) {
      const i = g.inv.toolSlot(s.tool);
      if (i < 0) { g.toast('needPickaxe', null, 'bad'); return; }
      g.wearTool(g.inv.slots[i]);
    }
    for (const [id, n, p] of s.give) {
      if (p != null && Math.random() > p) continue;
      if (id === 'coins') g.addCoins(n);
      else if (g.sailing) g.sailing.stow(id, n); else g.give(id, n);
    }
    // a skilled diver sometimes finds a little more
    const first = s.give.find(([id]) => id !== 'coins');
    if (first && Math.random() < g.modAdd('diveLoot')) { if (g.sailing) g.sailing.stow(first[0], 1); else g.give(first[0], 1); g.toast('extraFind', { x: t(first[0]) }, 'good'); }
    this.taken[s.id] = s.regrow ? g.world.sky.day : 1;
    g.audio.play(s.kind === 'chest' ? 'chestOpen' : 'pickup');
    g.fx.burst('sparkle', { x: s.x, y: (s.y || 0) + 0.6, z: s.z }, 10);
    if (s.kind === 'chest') {
      g.toast(s.id === 'tidekey' ? 'tideKeyFound' : s.inside === 'wreck' ? 'wreckLooted' : s.inside === 'cave' ? 'caveLooted' : 'sunkenChest', null, 'good');
      g.emit('treasure', s.inside || 'sunken');
      if (s.journal && g.story && !g.story.read[s.journal]) setTimeout(() => g.story.readJournal(s.journal), 1200);
    } else g.emit('dcollect', s.kind);
    this.refresh();
    g.ui.dirty = true;
  }
  update(dt) {
    const g = this.game, p = g.player;
    const under = this.diving && p.swimming && p.state === 'play';
    if (this.diving && (!p.swimming || p.state !== 'play')) this.surface(true);
    if (under) {
      g.diveDepth = this.maxDepth() + 0.5;
      this.air -= dt;
      if (this.air <= 0) {
        this.air = 0;
        this.surface();
        g.damagePlayer(0.5, 'drown');
        g.toast('outOfAir', null, 'bad');
      } else if (this.air < 8 && Math.floor(this.air + dt) !== Math.floor(this.air) && Math.floor(this.air) % 2 === 0) g.audio.play('bubble');
    } else {
      this.air = Math.min(this.maxAir(), this.air + dt * 12);
    }
    // camera, fog and HUD
    const deep = under && p.pos.y < -2.4;
    this.overlay.classList.toggle('on', deep);
    this.surf.visible = deep;
    if (deep) {
      const f = g.scene.fog;
      if (!this.fog0) this.fog0 = { near: f.near, far: f.far };
      f.color.setRGB(0.08, 0.32, 0.42); f.near = 2; f.far = 42;
    } else if (this.fog0) { g.scene.fog.near = this.fog0.near; g.scene.fog.far = this.fog0.far; this.fog0 = null; }
    const show = under || this.air < this.maxAir() - 0.5;
    this.o2.classList.toggle('on', show);
    if (show) {
      this.o2.querySelector('.o2l').textContent = `${t('air')} ${Math.ceil(this.air)} s` + (under ? ` · ${t('depth')} ${Math.max(0, -p.pos.y).toFixed(1)} m` : '');
      this.o2.querySelector('i').style.width = (100 * this.air / this.maxAir()).toFixed(1) + '%';
    }
    // gentle sway of seaweed
    const tm = g.elapsed;
    for (const s of this.spots) if (s.kind === 'seaweed' && s.mesh.visible) s.mesh.rotation.z = Math.sin(tm * 1.3 + s.x) * 0.08;
  }
  camOpts() {
    const g = this.game, P = g.player.pos;
    if (!this.diving || P.y > -2.4) return null;
    // inside the grotto or the wreck the camera comes in close
    const inCave = this.cave && Math.hypot(P.x - this.cave.x, P.z - this.cave.z) < 4.6;
    return { underwater: true, dist: inCave ? 2.6 : 5.5 };
  }
  labels() {}
}

addStrings({
  diveDown: ['Dive', '潜水'], surfaceUp: ['Surface', '上浮'], needMask: ['You need a diving mask.', '需要潜水面罩。'],
  firstDive: ['You dive under. Watch your air!', '你潜入水中，注意氧气！'], outOfAir: ['Out of air! You kick for the surface.', '氧气耗尽！你奋力游向水面。'],
  air: ['Air', '氧气'], depth: ['Depth', '深度'], swimCloser: ['Swim closer.', '再游近一点。'], needPickaxe: ['You need a pickaxe.', '需要镐子。'],
  collect_seaweed: ['Pick seaweed', '采海藻'], collect_coral: ['Break off coral', '采珊瑚'], collect_clam: ['Open the clam', '撬开蚌壳'],
  openSunken: ['Open sunken chest', '打开沉箱'], mineSeabed: ['Mine the seabed rock', '开采海底矿石'],
  sunkenChest: ['A sunken chest full of treasure!', '一个装满财宝的沉箱！'], wreckLooted: ['You search the wreck\'s hold.', '你搜查了沉船的货舱。'],
  caveLooted: ['Treasure in the crystal grotto!', '水晶洞穴里的宝藏！'],
  tideKeyFound: ['The drowned shrine! The Tide Key lies among the crystals.', '淹没的神殿！潮汐钥匙就躺在水晶之间。'],
});
