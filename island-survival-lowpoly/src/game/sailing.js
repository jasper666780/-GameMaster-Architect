// Boats, local sailing and voyages between the islands of the archipelago.
// The player's boat always travels with them: it is moored at the pier of
// whichever location is loaded, so there is always a way home.
import * as THREE from 'three';
import { BOAT_SPECS, boatModel } from '../models/boats.js';
import { crate as crateGeo } from '../models/props.js';
import { LOCATIONS, LOCATION_IDS } from '../world/biomes.js';
import { DOCK_REPAIR_COST } from '../world/dock.js';
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH, iconSource } from '../ui/icons.js';
import { shapeGeometry } from '../models/itemshapes.js';
import { clamp, damp, dampAngle, angleDiff, RNG } from '../core/math.js';
import { flatMaterial } from '../core/lowpoly.js';

export const BOAT_COST = [null,
  { wood: 14, rope: 4 },
  { plank: 16, rope: 6, cloth: 4, iron: 4 },
  { plank: 30, steel: 6, sailcloth: 6, gears: 3, copper: 6 }];
export const BOAT_UPGRADES = {
  hull: { cost: { plank: 8, iron: 2 } },   // +50 % hull, storms do half damage
  hold: { cost: { plank: 6, rope: 2 } },   // +4 hold slots
  sail: { cost: { cloth: 4, rope: 3 } },   // +20 % speed, shorter voyages
  berth: { cost: { wood: 6, hide: 2 } },   // pets can come along
};
const REPAIR_COST = { wood: 4 };          // +40 hull points
const SPEED_FACTOR = [0, 1, 1.45, 1.9];
const HOURS_PER_UNIT = 4;                 // voyage hours per sea-chart unit (raft)
const FERRY_FARE = 15;
const CRATE_LOOT = [
  ['wood', 3, 6], ['rope', 1, 3], ['plank', 2, 4], ['cloth', 1, 2], ['scrap', 1, 3], ['fiber', 2, 5], ['jerky', 1, 2], ['smoked_fish', 1, 2],
  ['water', 1, 3], ['potato_seed', 2, 4], ['corn_seed', 2, 3], ['iron', 1, 2], ['bandage', 1, 2], ['coins', 5, 15],
];

// the coin purse icon (coins are not an inventory item)
iconSource('coins', () => {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(shapeGeometry(['coin', 0xffcf3a]), flatMaterial()); m.position.set(i * 0.1 - 0.1, i * 0.07, i * 0.04); g.add(m); }
  return g;
}, [0.6, 1.0, 1.3], 0.5);

export class Sailing {
  constructor(game) {
    this.game = game;
    this.key = 'sail';
    this.name = 'sailing';
    this.boat = null;      // { tier, hp, up:{}, hold:[] } (global, travels with the player)
    this.mesh = null;
    this.b = { x: 0, z: 0, yaw: 0, speed: 0, roll: 0, t: 0 }; // runtime pose in the loaded location
    this.crates = [];      // floating crates in the loaded location
    this.crateGroup = new THREE.Group();
    game.scene.add(this.crateGroup);
    this.bumpT = 0;
    this.voyaging = false;
  }

  // ---------------------------------------------------------------- state
  get spec() { return this.boat ? BOAT_SPECS[this.boat.tier] : null; }
  get maxHp() { return this.boat ? Math.round(this.spec.hp * (this.boat.up.hull ? 1.5 : 1)) : 0; }
  get holdSize() { return this.boat ? this.spec.hold + (this.boat.up.hold ? 4 : 0) : 0; }
  get maxSpeed() { return this.boat ? this.spec.speed * (this.boat.up.sail ? 1.2 : 1) : 0; }
  get aboard() { return this.game.player.state === 'boat'; }
  speedFactor() { return this.boat ? SPEED_FACTOR[this.boat.tier] * (this.boat.up.sail ? 1.2 : 1) : 1; }

  newGame() { this.boat = null; this.removeMesh(); this.clearLoc(); }
  serialize() {
    if (!this.boat) return null;
    const b = this.boat;
    return { tier: b.tier, hp: Math.round(b.hp), up: b.up, hold: b.hold.map(q => (q ? { ...q } : null)) };
  }
  restore(d) {
    this.removeMesh();
    if (!d || !BOAT_SPECS[d.tier]) { this.boat = null; return; }
    this.boat = { tier: d.tier, hp: d.hp || BOAT_SPECS[d.tier].hp, up: { ...(d.up || {}) }, hold: [] };
    this.resizeHold((d.hold || []).map(q => (q && ITEMS[q.id] ? q : null)));
  }
  afterLoad() { this.placeAtMooring(); }
  onWorld() { this.placeAtMooring(); }
  serializeLoc() { return { crates: this.crates.map(c => [+c.x.toFixed(1), +c.z.toFixed(1)]) }; }
  restoreLoc(d) {
    this.clearLoc();
    for (const [x, z] of (d && d.crates) || []) this.addCrate(x, z);
  }
  clearLoc() {
    for (const c of this.crates) this.crateGroup.remove(c.mesh);
    this.crates = [];
  }
  resizeHold(items) {
    const n = this.holdSize, h = new Array(n).fill(null);
    let k = 0;
    for (const q of items) { if (!q) continue; if (k < n) h[k++] = q; }
    this.boat.hold = h;
  }

  // ---------------------------------------------------------------- the boat in the world
  removeMesh() {
    if (!this.mesh) return;
    this.game.scene.remove(this.mesh);
    this.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.mesh = null;
  }
  rebuildMesh() {
    this.removeMesh();
    if (!this.boat) return;
    this.mesh = boatModel(this.boat.tier, this.boat.up);
    this.mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.mesh.userData.sys = this.tapTarget;
    this.game.scene.add(this.mesh);
  }
  tapTarget = { range: 4.2, pos: new THREE.Vector3(), interact: () => this.board(), valid: () => !!this.boat && !this.aboard };
  placeAtMooring() {
    if (!this.boat) { this.removeMesh(); return; }
    const dock = this.game.world.dock;
    const m = dock.mooring;
    Object.assign(this.b, { x: m.x, z: m.z, yaw: m.yaw, speed: 0 });
    this.rebuildMesh();
    this.poseMesh(0);
  }
  get deckY() { return [0, 0.22, 0.42, 0.62][this.boat.tier]; }
  poseMesh(dt) {
    const b = this.b, m = this.mesh;
    if (!m) return;
    b.t += dt;
    const bob = Math.sin(b.t * 1.4) * 0.05 + Math.sin(b.t * 0.7 + 1) * 0.03;
    m.position.set(b.x, this.deckY + bob, b.z);
    m.rotation.set(Math.sin(b.t * 1.1) * 0.02, b.yaw, Math.sin(b.t * 0.9) * 0.025 + b.roll, 'YXZ');
    this.tapTarget.pos.set(b.x, 0.5, b.z);
  }
  seatWorld() {
    const s = this.spec.seat, b = this.b;
    const c = Math.cos(b.yaw), sn = Math.sin(b.yaw);
    return { x: b.x + s[0] * c + s[2] * sn, z: b.z - s[0] * sn + s[2] * c, y: this.mesh.position.y + s[1] };
  }
  distToBoat(x, z) { return Math.hypot(x - this.b.x, z - this.b.z); }

  // the water under the hull must be deep enough (or getting deeper)
  waterOk(x, z, yaw, from) {
    const T = this.game.world.terrain, spec = this.spec, half = spec.len * 0.45;
    if (Math.hypot(x, z) > 142) return false;
    const dock = this.game.world.dock;
    for (const k of [-1, 0, 1]) {
      const px = x + Math.sin(yaw) * half * k, pz = z + Math.cos(yaw) * half * k;
      const h = T.getHeight(px, pz);
      if (dock && dock.onDeck(px, pz)) return false;
      if (h > -spec.draft - 0.1) {
        const hp = T.getHeight(from.x + Math.sin(yaw) * half * k, from.z + Math.cos(yaw) * half * k);
        if (!(h < hp - 0.01 && h < 0.2)) return false; // only allowed when it gets deeper
      }
    }
    return true;
  }

  prePlayer(dt) {
    const g = this.game;
    if (!this.boat || !this.mesh) return;
    const b = this.b;
    if (this.aboard && g.state === 'playing' && !g.paused) {
      const m = g.input.getMove();
      let target = 0;
      if (m.x || m.y) {
        // push the stick where you want to go (relative to the camera)
        const f = g.cam.forward(), r = g.cam.right();
        const wx = r.x * m.x + f.x * m.y, wz = r.z * m.x + f.z * m.y;
        const mag = Math.min(1, Math.hypot(m.x, m.y));
        const want = Math.atan2(wx, wz);
        const diff = angleDiff(b.yaw, want);
        const turnRate = 0.7 + 0.6 * clamp(Math.abs(b.speed) / this.maxSpeed, 0, 1);
        const step = clamp(diff, -turnRate * dt, turnRate * dt);
        b.yaw += step;
        b.roll = damp(b.roll, -step / dt * 0.05, 3, dt);
        target = this.maxSpeed * mag * Math.max(0.15, Math.cos(clamp(diff, -Math.PI / 2, Math.PI / 2)));
        if (m.run) target *= 1.15;
      } else b.roll = damp(b.roll, 0, 3, dt);
      b.speed = damp(b.speed, target, 0.9, dt);
    } else b.speed = damp(b.speed, 0, 1.5, dt);
    if (Math.abs(b.speed) > 0.02) {
      const nx = b.x + Math.sin(b.yaw) * b.speed * dt, nz = b.z + Math.cos(b.yaw) * b.speed * dt;
      if (this.waterOk(nx, nz, b.yaw, b)) { b.x = nx; b.z = nz; } else {
        b.speed *= -0.3;
        if (this.bumpT <= 0 && this.aboard) { this.bumpT = 2; g.toast('boatShallow'); g.audio.play('land'); g.cam.shake = 0.2; }
      }
    }
    if (this.bumpT > 0) this.bumpT -= dt;
    this.poseMesh(dt);
    if (this.aboard) {
      const s = this.seatWorld(), P = g.player;
      P.pos.set(s.x, s.y, s.z);
      P.yaw = b.yaw;
      P.vel.set(0, 0, 0);
      if (Math.abs(b.speed) > 2 && Math.random() < dt * 3) g.fx.burst('splash', { x: b.x + Math.sin(b.yaw) * this.spec.len * 0.45, y: 0.05, z: b.z + Math.cos(b.yaw) * this.spec.len * 0.45 }, 3);
      g.fogMark(b.x, b.z, 14);
    }
  }

  update(dt) {
    const g = this.game;
    // floating crates bob and drift slowly
    for (const c of this.crates) {
      c.t += dt;
      c.mesh.position.set(c.x, Math.sin(c.t * 1.6) * 0.08 - 0.1, c.z);
      c.mesh.rotation.set(Math.sin(c.t * 1.2) * 0.12, c.t * 0.1, Math.cos(c.t) * 0.1);
    }
    if (this.aboard) g.ui.dirty = g.ui.dirty || false;
  }

  // ---------------------------------------------------------------- dock actions
  nearDock(maxD = 5) {
    const d = this.game.world.dock, P = this.game.player.pos;
    if (!d) return false;
    const l = d.local(P.x, P.z);
    return l.along > -3 && l.along < d.len + 2 && Math.abs(l.side) < d.width / 2 + maxD;
  }
  get dockBroken() { return this.game.world.loc === 'home' && !this.game.dockRepaired; }

  actions(add, P, mode) {
    const g = this.game, inv = g.inv;
    if (mode === 'boat') {
      const land = this.landingSpot();
      add('chart', t('seaChart'), { glyph: GLYPH.compass, pri: 5, run: () => this.openChart() });
      add('land', t(land && land.deck ? 'stepOnPier' : 'goAshore'), { glyph: GLYPH.leave, pri: 4, off: !land, offMsg: 'noLanding', run: () => this.disembark(land) });
      add('hold', t('boatHold'), { img: ICONS.chest, pri: 3, run: () => this.openHold() });
      const cr = this.nearestCrate(this.b.x, this.b.z, this.spec.len * 0.5 + 2.5);
      if (cr) add('crate', t('haulCrate'), { img: ICONS.chest, pri: 6, run: () => this.haul(cr) });
      add('swim', t('jumpOverboard'), { glyph: GLYPH.jump, pri: 1, run: () => this.disembark(null, true) });
      return;
    }
    if (mode === 'swim') {
      if (this.boat && this.mesh && this.distToBoat(P.x, P.z) < this.spec.len * 0.5 + 2.2) add('board', t('boardBoat'), { glyph: GLYPH.up, pri: 6, run: () => this.board() });
      const cr = this.nearestCrate(P.x, P.z, 2.4);
      if (cr) add('crate', t('haulCrate'), { img: ICONS.chest, pri: 7, run: () => this.haul(cr) });
      return;
    }
    // on land
    if (!this.nearDock(4)) return;
    if (this.dockBroken) {
      add('repairDock', t('repairDock'), { glyph: GLYPH.up, pri: 2, off: !inv.has(DOCK_REPAIR_COST), offMsg: 'needDockRepair', run: () => this.repairDock() });
      return;
    }
    if (this.boat && this.mesh && this.distToBoat(P.x, P.z) < this.spec.len * 0.5 + 3.2) add('board', t('boardBoat'), { glyph: GLYPH.up, pri: 3, run: () => this.board() });
    else if (this.boat && this.mesh && this.distToBoat(this.game.world.dock.mooring.x, this.game.world.dock.mooring.z) > 6) add('recall', t('recallBoat'), { glyph: GLYPH.compass, pri: 2, run: () => this.recall() });
    add('shipyard', t('shipyard'), { glyph: GLYPH.craft, pri: 1, run: () => this.openShipyard() });
    if (g.world.loc === 'city' || (g.world.loc === 'home' && g.flags.ferry)) {
      const dest = g.world.loc === 'city' ? 'home' : 'city';
      add('ferry', t('takeFerry', { x: t('loc_' + dest), n: FERRY_FARE }), { glyph: GLYPH.leave, off: (g.coins || 0) < FERRY_FARE, offMsg: 'needCoins', run: () => this.ferry(dest) });
    } else if (!this.boat && g.world.loc !== 'home') {
      add('rescue', t('signalRescue'), { glyph: GLYPH.leave, run: () => this.rescue() });
    }
  }

  repairDock() {
    const g = this.game;
    if (!g.inv.pay(DOCK_REPAIR_COST)) { g.audio.play('error'); g.toast('needDockRepair', null, 'bad'); return; }
    g.dockRepaired = true;
    g.applyDockState();
    g.player.anim.play('build');
    g.audio.play('place'); g.audio.play('craft');
    const d = g.world.dock;
    g.fx.burst('sparkle', { x: d.land.x + d.dir.x * 6, y: d.y + 0.6, z: d.land.z + d.dir.z * 6 }, 24);
    g.toast('dockRepaired', null, 'good');
    g.flags.dock = true;
    g.emit('dockRepaired');
    g.saveGame(false, true);
  }

  buildBoat(tier) {
    const g = this.game;
    const cost = BOAT_COST[tier];
    if (this.boat && this.boat.tier >= tier) return;
    if (!g.inv.pay(cost)) { g.audio.play('error'); g.toast('notEnough', null, 'bad'); return; }
    const old = this.boat;
    this.boat = { tier, hp: BOAT_SPECS[tier].hp, up: old ? { ...old.up } : {}, hold: [] };
    this.resizeHold(old ? old.hold : []);
    this.boat.hp = this.maxHp;
    this.placeAtMooring();
    g.player.anim.play('build');
    g.audio.play('craft'); g.audio.play('place');
    g.fx.burst('sparkle', { x: this.b.x, y: 1, z: this.b.z }, 30);
    g.toast('boatBuilt', { x: t('boat_' + BOAT_SPECS[tier].id) }, 'good');
    g.record.crafted++;
    g.emit('boatBuilt', tier);
    g.saveGame(false, true);
    if (g.ui.modal === 'shipyard') this.openShipyard();
  }
  upgrade(k) {
    const g = this.game, u = BOAT_UPGRADES[k];
    if (!this.boat || this.boat.up[k]) return;
    if (!g.inv.pay(u.cost)) { g.audio.play('error'); g.toast('notEnough', null, 'bad'); return; }
    this.boat.up[k] = 1;
    if (k === 'hull') this.boat.hp = this.maxHp;
    if (k === 'hold') this.resizeHold(this.boat.hold);
    this.placeAtMooring();
    g.audio.play('craft');
    g.toast('boatUpgraded', { x: t('bu_' + k) }, 'good');
    g.emit('boatUpgraded', k);
    if (g.ui.modal === 'shipyard') this.openShipyard();
  }
  repair() {
    const g = this.game;
    if (!this.boat || this.boat.hp >= this.maxHp) return;
    if (!g.inv.pay(REPAIR_COST)) { g.audio.play('error'); g.toast('notEnough', null, 'bad'); return; }
    this.boat.hp = Math.min(this.maxHp, this.boat.hp + 40);
    g.audio.play('craft');
    g.toast('boatRepaired', null, 'good');
    if (g.ui.modal === 'shipyard') this.openShipyard();
  }
  recall() {
    const g = this.game;
    g.ui.fade(true, 250).then(() => { this.placeAtMooring(); g.ui.fade(false, 400); g.toast('boatRecalled'); });
  }

  // ---------------------------------------------------------------- boarding
  board() {
    const g = this.game, P = g.player;
    if (!this.boat || !this.mesh || this.aboard) return;
    if (this.distToBoat(P.pos.x, P.pos.z) > this.spec.len * 0.5 + 4) { g.toast('tooFarBoat'); return; }
    g.cancelAuto(); g.pending = null;
    P.state = 'boat';
    P.swimming = false; P.wading = false;
    P.anim.setFull('sit');
    g.diveDepth = 0;
    g.audio.play('land');
    g.fx.burst('splash', { x: this.b.x, y: 0.05, z: this.b.z }, 8);
    const s = this.seatWorld();
    P.pos.set(s.x, s.y, s.z);
    if (!g.flags.sailed) { g.flags.sailed = true; g.toast('sailHint'); }
    g.emit('boarded');
  }
  // a dry, free spot next to the boat (or the pier)
  landingSpot() {
    const g = this.game, w = g.world, b = this.b;
    const dock = w.dock;
    if (dock && !this.dockBroken) {
      const bp = dock.boardPoint;
      if (Math.hypot(bp.x - b.x, bp.z - b.z) < this.spec.len * 0.5 + 3.5) return { x: bp.x, z: bp.z, deck: true };
      // anywhere along the pier
      for (let d = 1; d < dock.len; d += 1) {
        const x = dock.land.x + dock.dir.x * d, z = dock.land.z + dock.dir.z * d;
        if (Math.hypot(x - b.x, z - b.z) < this.spec.len * 0.5 + 3) return { x, z, deck: true };
      }
    }
    let best = null, bd = 1e9;
    const reach = this.spec.len * 0.5 + 4.5;
    for (let r = 2; r <= reach; r += 0.75) {
      for (let k = 0; k < 20; k++) {
        const a = k / 20 * Math.PI * 2;
        const x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r;
        const h = w.getHeight(x, z);
        if (h < 0.1 || h > 6 || !w.colliders.free(x, z, 0.5)) continue;
        if (r < bd) { bd = r; best = { x, z }; }
      }
      if (best) break;
    }
    return best;
  }
  disembark(spot, swim = false) {
    const g = this.game, P = g.player;
    if (!this.aboard) return;
    if (!swim && !spot) { g.toast('noLanding', null, 'bad'); return; }
    P.state = 'play';
    P.anim.setFull(null);
    if (swim) {
      const s = this.b, side = this.spec.len * 0.25 + 1.6;
      const x = s.x + Math.cos(s.yaw) * side, z = s.z - Math.sin(s.yaw) * side;
      P.spawnAt(x, z, s.yaw);
      P.pos.y = -1.2;
      g.audio.play('splash');
      g.fx.burst('splash', { x, y: 0.05, z }, 12);
    } else {
      P.spawnAt(spot.x, spot.z, Math.atan2(spot.x - this.b.x, spot.z - this.b.z));
      if (spot.deck) P.pos.y = g.world.dock.y + 0.05;
      g.audio.play('land');
    }
    P.state = 'play';
    g.emit('disembarked');
  }

  // ---------------------------------------------------------------- crates
  addCrate(x, z) {
    if (!this._crateGeo) this._crateGeo = crateGeo();
    const mesh = new THREE.Mesh(this._crateGeo, flatMaterial());
    mesh.castShadow = true;
    mesh.scale.setScalar(1.15);
    const c = { x, z, t: Math.random() * 10, mesh };
    mesh.userData.sys = { pos: new THREE.Vector3(x, 0, z), range: 3.2, interact: () => this.haul(c), valid: () => this.crates.includes(c) };
    this.crateGroup.add(mesh);
    this.crates.push(c);
    return c;
  }
  spawnCrates(n) {
    const w = this.game.world, rng = Math.random;
    const R = w.terrain.radius;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 30; k++) {
        const a = rng() * Math.PI * 2, r = R + 14 + rng() * (128 - R - 14);
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (w.getHeight(x, z) < -1.6) { this.addCrate(x, z); break; }
      }
    }
  }
  onDay() { if (this.crates.length < 3) this.spawnCrates(1 + (Math.random() < 0.5 ? 1 : 0)); }
  nearestCrate(x, z, r) {
    let best = null, bd = r;
    for (const c of this.crates) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  pickables() { const out = []; if (this.mesh) out.push(this.mesh); for (const c of this.crates) out.push(c.mesh); return out; }
  haul(c) {
    const g = this.game;
    if (!this.crates.includes(c)) return;
    const P = g.player.pos;
    const from = this.aboard ? this.b : P;
    if (Math.hypot(c.x - from.x, c.z - from.z) > (this.aboard ? this.spec.len * 0.5 + 3 : 3)) { g.toast('tooFarCrate'); return; }
    this.crateGroup.remove(c.mesh);
    this.crates.splice(this.crates.indexOf(c), 1);
    const rng = new RNG((Math.random() * 1e9) | 0);
    const n = 2 + (rng.next() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const [id, a, b] = CRATE_LOOT[Math.floor(rng.next() * CRATE_LOOT.length)];
      const k = a + Math.floor(rng.next() * (b - a + 1));
      this.stow(id, k);
    }
    g.audio.play('chestOpen'); g.audio.play('chime');
    g.fx.burst('splash', { x: c.x, y: 0.1, z: c.z }, 12);
    g.fx.burst('sparkle', { x: c.x, y: 0.6, z: c.z }, 12);
    g.toast('crateHauled', null, 'good');
    g.record.found++;
    g.emit('crate');
  }
  // inventory first, then the boat's hold; never silently lost
  stow(id, n) {
    const g = this.game;
    if (id === 'coins') { g.addCoins(n); return; }
    let left = g.inv.add(id, n);
    if (left < n) { g.ui.feed(id, n - left); g.audio.play('pickup'); }
    if (left > 0 && this.boat) {
      const def = ITEMS[id];
      for (const q of this.boat.hold) if (q && q.id === id && q.count < def.stack && left > 0) { const k = Math.min(left, def.stack - q.count); q.count += k; left -= k; }
      for (let i = 0; i < this.boat.hold.length && left > 0; i++) if (!this.boat.hold[i]) { const k = Math.min(left, def.stack); this.boat.hold[i] = { id, count: k, ...(def.dur ? { dur: def.dur } : {}) }; left -= k; }
      if (left < n) g.toast('stowedInHold', { x: t(id) });
    }
    if (left > 0) {
      const P = g.player.pos;
      if (g.state === 'playing' && !this.voyaging && g.world.getHeight(P.x, P.z) > -0.5) g.drops.spawn(id, P.x, P.y + 1, P.z, { count: left });
      else g.pendingCargo.push([id, left]);
      g.toast('backpackFull', null, 'bad');
    }
  }

  // ---------------------------------------------------------------- hold
  openHold() {
    const g = this.game;
    if (!this.boat) return;
    const self = this;
    const pseudo = { slots: this.boat.hold, x: this.b.x, z: this.b.z, y: 0.5, open: false, title: t('boatHold'), get used() { return self.boat.hold.filter(Boolean).length; } };
    g.openChestPanel(pseudo);
  }

  // ---------------------------------------------------------------- shipyard UI
  openShipyard() {
    const g = this.game, ui = g.ui, inv = g.inv;
    const costHTML = c => Object.entries(c).map(([id, n]) => `<span class="cost ${inv.count(id) >= n ? '' : 'miss'}"><img src="${ICONS[id] || ''}" alt="">${n}</span>`).join('');
    let rows = '';
    for (let tier = 1; tier <= 3; tier++) {
      const sp = BOAT_SPECS[tier], have = this.boat && this.boat.tier >= tier;
      const can = inv.has(BOAT_COST[tier]) && !have && (!this.boat ? tier === 1 || true : this.boat.tier === tier - 1 || this.boat.tier < tier);
      rows += `<div class="row-card ${have ? 'done' : ''}"><div class="rc-main"><b>${t('boat_' + sp.id)}</b><small>${t('boatd_' + sp.id)} · ${t('boatStats', { s: sp.speed, h: sp.hold, p: sp.hp })}</small><div class="costs">${costHTML(BOAT_COST[tier])}</div></div>
        <button class="btn small" data-build="${tier}" ${have || !can ? 'disabled' : ''}>${have ? '✓' : t(this.boat ? 'replaceBoat' : 'build')}</button></div>`;
    }
    let ups = '';
    if (this.boat) {
      for (const [k, u] of Object.entries(BOAT_UPGRADES)) {
        const have = !!this.boat.up[k];
        ups += `<div class="row-card ${have ? 'done' : ''}"><div class="rc-main"><b>${t('bu_' + k)}</b><small>${t('bud_' + k)}</small><div class="costs">${costHTML(u.cost)}</div></div>
          <button class="btn small" data-up="${k}" ${have || !inv.has(u.cost) ? 'disabled' : ''}>${have ? '✓' : t('install')}</button></div>`;
      }
    }
    const hp = this.boat ? `<p class="muted">${t('boatHull', { a: Math.round(this.boat.hp), b: this.maxHp })}</p>
      <button class="btn small" id="sy-rep" ${this.boat.hp >= this.maxHp || !inv.has(REPAIR_COST) ? 'disabled' : ''}>${t('repairBoat')} ${costHTML(REPAIR_COST)}</button>` : `<p class="muted">${t('noBoatYet')}</p>`;
    const m = ui.openModal('shipyard', ui.head(t('shipyard')) + `<div class="scroll">${hp}<h3>${t('boats')}</h3>${rows}${ups ? `<h3>${t('boatUpgrades')}</h3>${ups}` : ''}</div>`);
    m.querySelectorAll('[data-build]').forEach(b => b.addEventListener('click', () => { ui.click(); this.buildBoat(+b.dataset.build); }));
    m.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => { ui.click(); this.upgrade(b.dataset.up); }));
    const rep = m.querySelector('#sy-rep');
    if (rep) rep.addEventListener('click', () => { ui.click(); this.repair(); });
  }

  // ---------------------------------------------------------------- sea chart & voyages
  voyageHours(from, to) {
    const a = LOCATIONS[from].chart, b = LOCATIONS[to].chart;
    const mul = (this.game.gear ? this.game.gear.voyageMul() : 1) * this.game.modMul('voyage');
    return Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * HOURS_PER_UNIT * mul / this.speedFactor() * 2) / 2);
  }
  canSailTo(dest) {
    const g = this.game, L = LOCATIONS[dest];
    for (const sy of g.systems) if (sy.blockSail) { const why = sy.blockSail(dest); if (why) return why; }
    if (!this.boat) return 'needBoat';
    if (this.boat.tier < L.boat) return L.boat === 2 ? 'needSailboat' : 'needClipper';
    if (g.weather && g.weather.blocksSailing(this.boat.tier)) return 'stormBlocks';
    if (this.boat.hp < this.maxHp * 0.15) return 'boatTooDamaged';
    return null;
  }
  openChart() {
    const g = this.game, ui = g.ui;
    const here = g.world.loc;
    const list = LOCATION_IDS.filter(id => id !== here && g.known[id]);
    const rumours = LOCATION_IDS.filter(id => !g.known[id] && g.rumours && g.rumours[id]);
    const rows = list.map(id => {
      const why = this.canSailTo(id), hrs = this.voyageHours(here, id);
      const visited = g.locStates[id] ? ' ✓' : '';
      return `<div class="row-card"><div class="rc-main"><b>${t('loc_' + id)}${visited}</b><small>${t('locd_' + id)}</small>
        <small>${t('voyageTime', { n: hrs })}${why ? ` · <span class="bad">${t(why)}</span>` : ''}</small></div>
        <button class="btn small" data-go="${id}" ${why ? 'disabled' : ''}>${t('setSail')}</button></div>`;
    }).join('') + rumours.map(id => `<div class="row-card done"><div class="rc-main"><b>${t('unknownIsle')}</b><small>${t('rumour_' + g.rumours[id])}</small></div></div>`).join('');
    const m = ui.openModal('chart', ui.head(t('seaChart')) + `<div class="chartwrap"><canvas width="560" height="400"></canvas></div><div class="scroll">${rows || `<p class="muted">${t('noDestinations')}</p>`}</div>`);
    this.drawChart(m.querySelector('canvas'), here, null, 0);
    m.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { ui.click(); this.voyage(b.dataset.go); }));
  }
  chartXY(id) { const c = LOCATIONS[id].chart; return [280 + c[0] * 120, 200 + c[1] * 95]; }
  drawChart(cv, here, dest, k) {
    const g = this.game, c = cv.getContext('2d');
    c.fillStyle = '#e9dcb8'; c.fillRect(0, 0, 560, 400);
    c.strokeStyle = 'rgba(120,90,50,.18)'; c.lineWidth = 1;
    for (let x = 0; x < 560; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 400); c.stroke(); }
    for (let y = 0; y < 400; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(560, y); c.stroke(); }
    c.font = 'bold 14px system-ui, sans-serif'; c.textAlign = 'center';
    for (const id of LOCATION_IDS) {
      const known = g.known[id], rum = g.rumours && g.rumours[id];
      if (!known && !rum) continue;
      const [x, y] = this.chartXY(id);
      const L = LOCATIONS[id];
      const col = { home: '#7ab050', jungle: '#3f8a3a', city: '#b0a090', swamp: '#6a7a3a', desert: '#e0c070', frozen: '#e8f0f8', volcanic: '#6a4a40', ancient: '#9ad0c0' }[id];
      c.beginPath(); c.arc(x, y, known ? 16 : 10, 0, 7);
      c.fillStyle = known ? col : 'rgba(90,70,40,.25)'; c.fill();
      c.lineWidth = id === here ? 4 : 2; c.strokeStyle = id === here ? '#e04a2a' : '#5a4428'; c.stroke();
      c.fillStyle = '#3a2a14';
      c.fillText(known ? t('loc_' + id) : '?', x, y + (known ? 32 : 26));
      void L;
    }
    if (dest) {
      const [x0, y0] = this.chartXY(here), [x1, y1] = this.chartXY(dest);
      c.setLineDash([6, 6]); c.strokeStyle = '#8a3a1a'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
      const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      c.fillStyle = '#fff'; c.strokeStyle = '#2a1a0a'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x - 9, y + 3); c.lineTo(x + 9, y + 3); c.lineTo(x + 5, y + 8); c.lineTo(x - 5, y + 8); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x, y - 12); c.lineTo(x + 8, y); c.closePath(); c.fill(); c.stroke();
    }
    c.fillStyle = '#a0402a'; c.font = 'bold 18px serif'; c.fillText('N', 530, 30);
  }

  // the voyage: an animated crossing with (sometimes) an event to decide on
  voyage(dest, opts = {}) {
    const g = this.game, ui = g.ui;
    const why = this.canSailTo(dest);
    if (why) { g.toast(why, null, 'bad'); return Promise.resolve(false); }
    const here = g.world.loc;
    const hours = this.voyageHours(here, dest);
    const ev = opts.event !== undefined ? opts.event : (Math.random() < 0.6 ? pickEvent(g) : null);
    this.voyaging = true;
    g.emit('voyageStart', dest);
    if (opts.instant) return this.resolveEvent(ev, opts.choice || 0, hours).then(extra => this.travel(dest, hours + extra));
    return new Promise(done => {
      const m = ui.openModal('voyage', `<h2><span>${t('voyageTo', { x: t('loc_' + dest) })}</span></h2><div class="chartwrap"><canvas width="560" height="400"></canvas></div><div class="vev"><p class="muted">${t('sailing')}</p></div>`);
      const cv = m.querySelector('canvas'), box = m.querySelector('.vev');
      let k = 0, paused = false, extra = 0;
      const step = () => {
        if (!ui.modal || ui.modal !== 'voyage') { this.voyaging = false; done(false); return; }
        if (!paused) k = Math.min(1, k + 0.012);
        this.drawChart(cv, here, dest, k);
        if (ev && !ev.shown && k >= 0.45) {
          ev.shown = true; paused = true;
          box.innerHTML = `<h3>${t('ev_' + ev.id)}</h3><p>${t('evd_' + ev.id)}</p><div class="btns">${ev.choices.map((c, i) => `<button class="btn ${i ? 'alt' : ''}" data-c="${i}">${t('evc_' + ev.id + '_' + i)}</button>`).join('')}</div>`;
          box.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => {
            ui.click();
            this.resolveEvent(ev, +b.dataset.c, hours).then(x => {
              extra += x;
              box.innerHTML = `<p>${ev.result || ''}</p><button class="btn" id="v-on">${t('sailOn')}</button>`;
              box.querySelector('#v-on').addEventListener('click', () => { ui.click(); paused = false; box.innerHTML = `<p class="muted">${t('sailing')}</p>`; });
            });
          }));
        }
        if (k >= 1) {
          box.innerHTML = `<p><b>${t('landHo')}</b></p>`;
          setTimeout(() => { ui.closeModal(); this.travel(dest, hours + extra).then(done); }, 700);
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  // apply a voyage event; returns extra hours
  async resolveEvent(ev, choice, hours) {
    if (!ev) return 0;
    const g = this.game;
    const r = ev.resolve(g, this, choice, hours) || {};
    ev.result = r.msg || '';
    return r.hours || 0;
  }

  async travel(dest, hours) {
    const g = this.game, P = g.player;
    const from = g.world.loc;
    this.voyaging = true;
    await g.ui.fade(true, 500);
    // pets that are close by come along (they need a berth)
    const pets = [];
    const near = a => a && Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) < 16;
    for (const a of [g.animals.tamedDog, g.animals.tamedRabbit]) {
      if (!a || !near(a)) continue;
      if (this.boat && this.boat.up.berth) pets.push(a); else if (!this._petWarned) { this._petWarned = true; g.toast('petsStay', null, 'bad'); }
    }
    const petData = pets.map(a => ({ s: a.species, hp: a.hp, c: a.color, f: a.fed }));
    for (const a of pets) { a.remove(); g.animals.list.splice(g.animals.list.indexOf(a), 1); }
    if (P.state === 'boat') { P.state = 'play'; P.anim.setFull(null); }
    g.locStates[from] = g.serializeLoc();
    g.timeSkip(hours);
    await g.switchWorld(dest);
    g.applyLoc(g.locStates[dest] || null);
    const firstVisit = !g.locStates[dest];
    g.known[dest] = true;
    if (g.rumours) delete g.rumours[dest];
    // arrive on the pier next to the moored boat
    const dock = g.world.dock;
    const bp = dock.boardPoint;
    P.spawnAt(bp.x, bp.z, dock.yaw + Math.PI);
    P.pos.y = dock.y + 0.05;
    g.cam.snapBehind(P.yaw);
    for (const d of petData) {
      const a = g.animals.add(d.s, dock.land.x + 1.2, dock.land.z + 1.2, { hp: d.hp, tamed: true, color: d.c, fed: d.f });
      if (d.s === 'rabbit') a.mode = 'follow';
    }
    for (const [id, n] of g.pendingCargo.splice(0)) this.stow(id, n);
    if (this.crates.length === 0) this.spawnCrates(2);
    this.voyaging = false;
    g.prevNight = !g.world.sky.isNight; g.checkNight();
    g.locStates[dest] = g.serializeLoc();
    await g.ui.fade(false, 800);
    g.ui.discover(t('loc_' + dest), t(firstVisit ? 'firstLanding' : 'arrived', { n: hours }));
    g.audio.play('discover');
    g.emit('arrive', dest, firstVisit);
    g.saveGame(false, true);
    return true;
  }
  async ferry(dest) {
    const g = this.game;
    if (!g.spendCoins(FERRY_FARE)) { g.toast('needCoins', null, 'bad'); return; }
    g.toast('ferryAboard');
    await this.travel(dest, 3);
  }
  async rescue() { await this.travel('home', 8); }
}

// ---------------------------------------------------------------- voyage events
const EVENTS = [
  { id: 'crate', w: 3, choices: 2, resolve(g, s, c) {
    if (c === 1) return { msg: t('evr_ignored') };
    const got = [['rope', 2], ['plank', 3], ['cloth', 1], ['jerky', 2], ['water', 2], ['scrap', 2]];
    const a = got[Math.floor(Math.random() * got.length)], b = got[Math.floor(Math.random() * got.length)];
    s.stow(a[0], a[1]); s.stow(b[0], b[1]);
    return { msg: t('evr_crate', { a: `${a[1]} ${t(a[0])}`, b: `${b[1]} ${t(b[0])}` }) };
  } },
  { id: 'storm', w: 2, choices: 2, resolve(g, s, c) {
    if (c === 1) return { msg: t('evr_waited'), hours: 3 };
    const dmg = Math.round((18 + Math.random() * 14) * (s.boat.up.hull ? 0.5 : 1) * g.modMul('hull'));
    s.boat.hp = Math.max(1, s.boat.hp - dmg);
    if (g.needs) g.needs.wet = 100;
    return { msg: t('evr_storm', { n: dmg }) };
  } },
  { id: 'debris', w: 3, choices: 2, resolve(g, s, c) {
    if (c === 1) return { msg: t('evr_ignored') };
    s.stow('wood', 3); s.stow('scrap', 1 + Math.floor(Math.random() * 3));
    if (Math.random() < 0.35) s.stow('gears', 1);
    return { msg: t('evr_debris') };
  } },
  { id: 'castaway', w: 2, choices: 2, resolve(g, s, c) {
    if (c === 1) return { msg: t('evr_ignored') };
    g.emit('castaway');
    if (g.settlement && g.settlement.addCastaway()) return { msg: t('evr_castawayJoin') };
    g.addCoins(20);
    return { msg: t('evr_castaway') };
  } },
  { id: 'fish', w: 3, choices: 2, resolve(g, s, c) {
    if (c === 1) return { msg: t('evr_ignored') };
    const n = 2 + Math.floor(Math.random() * 3);
    s.stow('raw_fish', n);
    return { msg: t('evr_fish', { n }), hours: 1 };
  } },
  { id: 'fog', w: 2, choices: 2, resolve(g, s, c) {
    if (c === 0) return { msg: t('evr_fogSlow'), hours: 2 };
    if (!(g.gear && g.gear.hasCompass()) && Math.random() < 0.5) { s.boat.hp = Math.max(1, s.boat.hp - Math.round(12 * g.modMul('hull'))); return { msg: t('evr_fogHit') }; }
    return { msg: t('evr_fogOk') };
  } },
  { id: 'bottle', w: 2, choices: 1, resolve(g, s) {
    const unknown = LOCATION_IDS.filter(id => !g.known[id] && !(g.rumours && g.rumours[id]));
    if (unknown.length) {
      const id = unknown[Math.floor(Math.random() * unknown.length)];
      g.known[id] = true;
      return { msg: t('evr_bottleMap', { x: t('loc_' + id) }) };
    }
    s.stow('ancient_coin', 2);
    return { msg: t('evr_bottleCoin') };
  } },
];
function pickEvent() {
  const tot = EVENTS.reduce((a, e) => a + e.w, 0);
  let r = Math.random() * tot;
  for (const e of EVENTS) { r -= e.w; if (r <= 0) return { ...e, choices: new Array(e.choices).fill(0) }; }
  return null;
}
export function makeEvent(id) { const e = EVENTS.find(q => q.id === id); return e ? { ...e, choices: new Array(e.choices).fill(0) } : null; }

addStrings({
  nightFallsSafe: ['Night falls. The lamps are lit.', '夜幕降临，路灯亮了起来。'],
  coins: ['Coins', '金币'],
  seaChart: ['Sea chart', '航海图'], goAshore: ['Go ashore', '上岸'], stepOnPier: ['Step onto the pier', '登上码头'], noLanding: ['No place to land here — sail closer to a beach or the pier.', '这里无法靠岸——靠近海滩或码头。'],
  boatHold: ['Boat hold', '船舱'], haulCrate: ['Haul crate', '打捞木箱'], jumpOverboard: ['Jump overboard', '跳入水中'], boardBoat: ['Board boat', '登船'],
  repairDock: ['Repair pier', '修复码头'], needDockRepair: ['The pier needs 8 wood and 4 fiber.', '修码头需要8木头和4纤维。'], dockRepaired: ['The pier is repaired! Build a boat at the shipyard.', '码头修好了！可以在船坞造船。'],
  recallBoat: ['Call the boat back', '召回船只'], boatRecalled: ['Your boat is back at the pier.', '船已回到码头。'], shipyard: ['Shipyard', '船坞'],
  takeFerry: ['Ferry to {x} ({n} coins)', '乘渡船去{x}（{n}金币）'], needCoins: ['Not enough coins.', '金币不足。'], signalRescue: ['Signal for a ride home', '发信号求助回家'],
  boatShallow: ['Too shallow!', '水太浅了！'], tooFarBoat: ['Get closer to the boat.', '离船近一点。'], sailHint: ['Steer with the stick / WASD. Open the sea chart to travel.', '用摇杆/WASD掌舵。打开航海图出海远行。'],
  tooFarCrate: ['Too far from the crate.', '离木箱太远。'], crateHauled: ['Crate hauled aboard!', '木箱捞上来了！'], stowedInHold: ['{x} stowed in the boat hold.', '{x}已放入船舱。'],
  boatBuilt: ['{x} built!', '{x}造好了！'], boatUpgraded: ['Installed: {x}', '已安装：{x}'], boatRepaired: ['Hull repaired.', '船体修好了。'],
  boat_raft: ['Log raft', '木筏'], boat_sailboat: ['Sailboat', '帆船'], boat_clipper: ['Clipper', '快帆船'],
  boatd_raft: ['Reaches the nearest islands and the city.', '可抵达最近的岛屿和城市。'], boatd_sailboat: ['Crosses open water to the far islands.', '可穿越开阔海域到达远方岛屿。'], boatd_clipper: ['Fast and sturdy: reaches the volcano and the old isle.', '又快又结实：可到达火山和古岛。'],
  boatStats: ['speed {s} · hold {h} · hull {p}', '速度{s}·船舱{h}·船体{p}'], replaceBoat: ['Upgrade', '升级'], build: ['Build', '建造'], install: ['Install', '安装'],
  bu_hull: ['Reinforced hull', '加固船体'], bu_hold: ['Bigger hold', '扩大船舱'], bu_sail: ['Better sails', '改良船帆'], bu_berth: ['Pet berth', '宠物铺位'],
  bud_hull: ['+50% hull, storms do half damage.', '船体+50%，风暴伤害减半。'], bud_hold: ['+4 hold slots.', '船舱+4格。'], bud_sail: ['+20% speed, shorter voyages.', '速度+20%，航程更短。'], bud_berth: ['Your pets can travel with you.', '宠物可以随你出海。'],
  boatHull: ['Hull {a}/{b}', '船体 {a}/{b}'], repairBoat: ['Repair hull', '修理船体'], noBoatYet: ['You have no boat yet.', '你还没有船。'], boats: ['Boats', '船只'], boatUpgrades: ['Upgrades', '改装'],
  voyageTime: ['≈ {n} h at sea', '航程约{n}小时'], setSail: ['Set sail', '起航'], needBoat: ['Needs a boat', '需要船'], needSailboat: ['Needs a sailboat', '需要帆船'], needClipper: ['Needs a clipper', '需要快帆船'],
  stormBlocks: ['A storm keeps you in port.', '风暴来袭，无法出港。'], boatTooDamaged: ['Repair the hull first.', '先修理船体。'], unknownIsle: ['Uncharted island', '未知岛屿'],
  noDestinations: ['No known destinations yet. Explore, read journals and talk to people.', '还没有已知目的地。探索、阅读日志、和人交谈。'],
  voyageTo: ['Voyage to {x}', '前往{x}'], sailing: ['Sailing…', '航行中…'], sailOn: ['Sail on', '继续航行'], landHo: ['Land ho!', '看到陆地了！'],
  firstLanding: ['First landing! ({n} h at sea)', '首次登陆！（航行{n}小时）'], arrived: ['Arrived after {n} h at sea', '航行{n}小时后抵达'], petsStay: ['Your pets stay behind — build a pet berth.', '宠物留在原地——需要建造宠物铺位。'],
  ferryAboard: ['You board the ferry. Your boat is towed behind.', '你登上渡船，你的船被拖在后面。'],
  ev_crate: ['Floating crate', '漂浮木箱'], evd_crate: ['A crate bobs in the swell.', '一个木箱在浪中起伏。'], evc_crate_0: ['Haul it in', '捞上来'], evc_crate_1: ['Leave it', '不管它'],
  ev_storm: ['Squall ahead', '前方暴风'], evd_storm: ['Dark clouds race in. Push through or wait it out?', '乌云压来。冲过去还是等它过去？'], evc_storm_0: ['Push through', '冲过去'], evc_storm_1: ['Wait (+3 h)', '等待（+3小时）'],
  ev_debris: ['Wreckage', '残骸'], evd_debris: ['Broken planks and barrels drift past.', '破碎的木板和木桶漂过。'], evc_debris_0: ['Salvage', '打捞'], evc_debris_1: ['Sail past', '驶过'],
  ev_castaway: ['A castaway!', '遇难者！'], evd_castaway: ['Someone waves from a tiny raft.', '有人在小木筏上挥手。'], evc_castaway_0: ['Rescue them', '救人'], evc_castaway_1: ['Sail on', '继续航行'],
  ev_fish: ['Fish school', '鱼群'], evd_fish: ['The water boils with fish.', '水里满是鱼。'], evc_fish_0: ['Cast a line (+1 h)', '钓鱼（+1小时）'], evc_fish_1: ['Sail on', '继续航行'],
  ev_fog: ['Fog bank', '浓雾'], evd_fog: ['You can barely see the bow.', '几乎看不见船头。'], evc_fog_0: ['Go slowly (+2 h)', '慢行（+2小时）'], evc_fog_1: ['Push on', '硬闯'],
  ev_bottle: ['Message in a bottle', '漂流瓶'], evd_bottle: ['A sealed bottle knocks against the hull.', '一个密封的瓶子撞在船身上。'], evc_bottle_0: ['Read it', '阅读'],
  evr_ignored: ['You sail on.', '你继续航行。'], evr_crate: ['Inside: {a} and {b}.', '里面有：{a}和{b}。'], evr_waited: ['The squall passes. You lost some time.', '暴风过去了，耽误了些时间。'],
  evr_storm: ['Waves batter the hull (−{n}). You are soaked.', '海浪拍打船身（−{n}），你浑身湿透。'], evr_debris: ['You salvage wood and scrap.', '你打捞到木头和废料。'],
  evr_castawayJoin: ['The castaway thanks you and will join your settlement!', '遇难者感谢你，并会加入你的定居点！'], evr_castaway: ['The castaway thanks you with 20 coins.', '遇难者送你20金币表示感谢。'],
  evr_fish: ['You catch {n} fish.', '你钓到{n}条鱼。'], evr_fogSlow: ['You creep through the fog safely.', '你安全地穿过了浓雾。'], evr_fogHit: ['You scrape a rock (−12 hull).', '你擦到了礁石（船体−12）。'], evr_fogOk: ['You burst out of the fog unharmed.', '你毫发无损地冲出了浓雾。'],
  evr_bottleMap: ['A map! {x} is now on your chart.', '一张地图！{x}已标在航海图上。'], evr_bottleCoin: ['Just two old coins inside.', '里面只有两枚古钱币。'],
  foundRare: ['Found {x}!', '发现了{x}！'], needBetterPick: ['This ore needs a stronger pickaxe (tier {n}).', '这种矿石需要更好的镐（{n}级）。'], needBetterPickShort: ['Needs a stronger pickaxe.', '需要更好的镐。'],
});
