// The game: owns the renderer, the world and every system, runs the main loop
// and implements the survival rules from the original design document.
import * as THREE from 'three';
import { World } from '../world/world.js';
import { Player } from '../player/player.js';
import { OrbitCam } from '../player/camera.js';
import { Input } from '../input/input.js';
import { Effects } from '../fx/effects.js';
import { Drops } from './drops.js';
import { Animals, damageFor, TAME_COUNT, RABBIT_BUTTON_RANGE } from './animals.js';
import { Campfire, House, Placer, Chest, Fence, Tiki, houseModelGroup, chestModelGroup, fenceModelGroup, tikiModelGroup, FIRE_MAX_WOOD, FIRE_FEAR_RADIUS, TIKI_FEAR_RADIUS, placeSpec } from './buildings.js';
import { ITEM_SYS } from '../data/recipes.js';
import { Gear } from './gear.js';
import { Structures } from './structures.js';
import { Needs } from './needs.js';
import { Weather } from './weather.js';
import { Diving } from './diving.js';
import { Farming } from './farming.js';
import { Ranch } from './ranch.js';
import { Cooking } from './cooking.js';
import { Settlement } from './settlement.js';
import { Skills } from './skills.js';
import { Research } from './research.js';
import { Bosses } from './bosses.js';
import { Ancients } from './ancients.js';
import { Discoveries } from './discoveries.js';
import { Empire } from './empire.js';
import { Modes } from './modes.js';
import { Achievements } from './achievements.js';
import { Wildlife } from './wildlife.js';
import { Inventory, ITEMS, RECIPES, COOKING, POT_COST, WEAPON_ORDER, BIG_SLOTS, SLOT_COUNT, ARMOR_BLOCK } from './inventory.js';
import { CACHE_REWARDS } from '../world/landmarks.js';
import { FORAGE } from '../world/resources.js';
import { WORLD } from '../world/terrain.js';
import { LOCATIONS } from '../world/biomes.js';
import { TREES, ORES, DIGS } from '../world/resources.js';
import { Sailing } from './sailing.js';
import { Economy } from './economy.js';
import { People } from './npcs.js';
import { Quests } from './quests.js';
import { Story } from './story.js';
import { Journal } from '../ui/journal.js';
import { AudioSys } from '../audio/audio.js';
import { UI } from '../ui/ui.js';
import { renderIcons, shootObject, ICONS, GLYPH } from '../ui/icons.js';
import { t } from '../ui/i18n.js';
import { Save } from '../save/save.js';
import { itemGeometry } from '../models/items.js';
import { flatMaterial, fadeUniforms } from '../core/lowpoly.js';
import { clamp, damp, smoothstep, lerp } from '../core/math.js';
import { WAKE_DURATION } from '../player/animator.js';

// ---- survival rules (design document) ----
const HUNGER_MAX = 10;
const STEPS_PER_HUNGER = 400;     // hunger -1 every 400 steps (300 m); the design doc's 120 drained too fast
const STARVE_INTERVAL = 2;        // at 0 hunger: -0.25 hearts every 2 s
const STARVE_DAMAGE = 0.25;
const BASE_HP = 3;                // 3 hearts; +0.5 per house level above 1
const REGEN_INTERVAL = 30;        // (addition) well fed: +0.25 hearts every 30 s
const REGEN_MIN_HUNGER = 7;
const IRON_CHANCE = 0.18;         // digging: chance of iron, guaranteed after 7 dry digs
const IRON_PITY = 7;
const RESPAWN_INVULN = 5;
const AUTOSAVE_SECONDS = 60;
const GOALS = ['g_chop', 'g_pick', 'g_stone', 'g_shovel', 'g_dig', 'g_fire', 'g_iron', 'g_house', 'g_tame', 'g_mine', 'g_explore', 'g_stew', 'g_done'];
const MINE_IRON = 0.12, MINE_IRON_RICH = 0.35; // pickaxe: iron chance per strike (plain / iron-rich boulder)
const FISH_CHANCE = 0.7;          // spear thrust success
const TORCH_WEAR_SECONDS = 2;     // a held torch loses 1 durability every 2 s at night
const FOG_N = 64;                 // explored-map grid
const KEYS_FOR_ACTIONS = ['E', 'F', 'G', 'R'];

const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
const wait = ms => new Promise(r => setTimeout(r, ms));
const round3 = v => Math.round(v * 1000) / 1000;
const NOFX = { burst() {} }; // effects sink for off-screen catch-up

function loadSettings() {
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  const def = { master: 0.8, music: 0.45, sfx: 0.9, amb: 0.7, sens: 1, invertY: false, quality: touch ? 'medium' : 'high', showFps: false };
  try {
    const s = JSON.parse(localStorage.getItem('isl-settings') || 'null');
    if (s && typeof s === 'object') return { ...def, ...s };
  } catch (_) { /* ignore */ }
  return def;
}

export class Game {
  constructor() {
    this.settings = loadSettings();
    this.state = 'loading';
    this.paused = false;
    this.elapsed = 0;
    this.last = performance.now();
    this.events = [];
    this.fires = [];
    this.chests = [];
    this.fences = [];
    this.tikis = [];
    this.perks = {};
    this.record = { kills: 0, crafted: 0, found: 0 };
    this.explored = new Uint8Array(FOG_N * FOG_N);
    this.openChest = null;
    this.torchT = 0; this.discoverT = 0;
    this.house = null;
    this.placing = null;
    this.pending = null;
    this.auto = null;
    this.autoMove = null;
    this.eqRef = null;
    this.jumpQueued = false;
    this.goal = 0;
    this.flags = {};
    this.stats = { hp: BASE_HP, maxHp: BASE_HP, hunger: HUNGER_MAX, steps: 0 };
    this.starveT = 0; this.regenT = 0; this.invuln = 0;
    this.autosaveT = AUTOSAVE_SECONDS;
    this.goalT = 0;
    this.actionMap = new Map();
    this.actionList = [];
    this.clearedVeg = [];
    this.dynScale = 1;
    this.perf = { t: 0, n: 0 };
    this.hoverT = 0;
    this.inside = false;
    // the archipelago: one location is loaded, the others are kept as data
    this.loc = 'home';
    this.locStates = {};
    this.known = { home: true };
    this.dockRepaired = false;
    // expansion systems register here (save/load, per-frame, actions, days)
    this.systems = [];
    this.coins = 0;
    this.rumours = {};       // islands someone told you about: id -> rumour key
    this.pendingCargo = [];  // items waiting for room after a voyage

    // DOM
    const app = document.getElementById('app');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    app.appendChild(r.domElement);
    const surface = document.createElement('div');
    surface.id = 'surface';
    app.appendChild(surface);
    const uiRoot = document.createElement('div');
    uiRoot.id = 'ui';
    app.appendChild(uiRoot);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 1200);
    this.camera.layers.enable(1); // grass, flowers, particles live on layer 1 (not reflected)
    this.camera.position.set(0, 40, 120);

    this.audio = new AudioSys();
    this.inv = new Inventory();
    this.inv.onChange = () => this.onInventoryChange();
    this.ui = new UI(uiRoot, this);
    this.input = new Input(surface, uiRoot);
    this.ui.setTouch(this.input.touchMode);
    this.raycaster = new THREE.Raycaster();

    // unlock audio on the first real gesture (iOS needs touchend/click)
    const unlock = () => { this.audio.unlock(); };
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { passive: true });
    window.addEventListener('resize', () => this.onResize());
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.saveGame(false, true); });
    window.addEventListener('pagehide', () => { if (this.state === 'playing') this.saveGame(false, true); });
    // iPad Safari can drop the GL context under memory pressure: keep the
    // progress, let three.js restore it, and offer a reload if it never returns
    const cv = this.renderer.domElement;
    cv.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      if (this.state === 'playing') this.saveGame(false, true);
      clearTimeout(this.glLostT);
      this.glLostT = setTimeout(() => this.showGlLost(), 4000);
    });
    cv.addEventListener('webglcontextrestored', () => {
      clearTimeout(this.glLostT);
      const o = document.getElementById('gllost'); if (o) o.remove();
    });
    window.__game = this;
  }

  // ------------------------------------------------------------------ boot
  async boot() {
    const ui = this.ui;
    ui.setLoading(0.08, t('loading'));
    await nextFrame(); await nextFrame();
    this.world = new World(this.scene, this.settings.quality);
    ui.setLoading(0.55);
    await nextFrame();
    const w = this.world;
    this.player = new Player(w, this.scene);
    this.cam = new OrbitCam(this.camera, w);
    this.fx = new Effects(this.scene);
    this.drops = new Drops(this.scene, w);
    this.placer = new Placer(this.scene);
    this.animals = new Animals(this);
    this.addSystem(new Structures(this));
    this.addSystem(new Weather(this));
    this.addSystem(new Needs(this));
    this.addSystem(new Farming(this));
    this.addSystem(new Ranch(this));
    this.addSystem(new Cooking(this));
    this.addSystem(new Settlement(this));
    this.addSystem(new Sailing(this));
    this.addSystem(new Economy(this));
    this.addSystem(new People(this));
    this.addSystem(new Quests(this));
    this.addSystem(new Story(this));
    this.addSystem(new Gear(this));
    this.addSystem(new Diving(this));
    this.addSystem(new Skills(this));
    this.addSystem(new Research(this));
    this.addSystem(new Ancients(this));
    this.addSystem(new Bosses(this));
    this.addSystem(new Discoveries(this));
    this.addSystem(new Empire(this));
    this.addSystem(new Modes(this));
    this.addSystem(new Wildlife(this));
    this.addSystem(new Achievements(this));
    // the first world was built before the systems existed
    for (const sy of this.systems) if (sy.onWorld) sy.onWorld(this.world);
    this.defaultRes = JSON.parse(JSON.stringify(w.resources.serialize()));
    const sp = w.spawn;
    this.spawnPoint = { x: sp.x, z: sp.z };
    this.inlandYaw = sp.yaw;
    this.player.spawnAt(sp.x, sp.z, 0);
    this.player.state = 'title';
    this.player.anim.setFull('lie');
    this.animals.populate();
    this.held = new THREE.Mesh(itemGeometry('coconut'), flatMaterial());
    this.held.visible = false;
    this.held.scale.setScalar(0.85);
    this.player.char.J.foodSocket.add(this.held);
    // pre-created lights (constant light count = no shader recompiles)
    this.fireLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff8a3a, 0, 13, 1.6); this.scene.add(l); return l; });
    this.torchLight = new THREE.PointLight(0xffa24a, 0, 11, 1.5);
    this.scene.add(this.torchLight);
    this.houseLight = new THREE.PointLight(0xffc47a, 0, 9, 1.4);
    this.scene.add(this.houseLight);
    ui.setLoading(0.72);
    await nextFrame();
    renderIcons(this.renderer);
    shootObject(this.renderer, houseModelGroup(3), 'house', [1, 0.85, 1.25], 0.55);
    shootObject(this.renderer, houseModelGroup(5), 'houseUp', [1, 0.85, 1.25], 0.6);
    shootObject(this.renderer, chestModelGroup(), 'chest', [1, 0.9, 1.3], 0.85);
    shootObject(this.renderer, fenceModelGroup(), 'fence', [0.2, 0.5, 1.4], 2.0);
    shootObject(this.renderer, tikiModelGroup(), 'tiki', [1, 0.55, 1.2], 1.4);
    ui.setMap(w.terrain.buildMapCanvas(256));
    ui.buildHotbar();
    this.journal = new Journal(this);
    this.applySettings();
    ui.setLoading(0.86);
    await nextFrame();
    // warm up every shader before the first visible frame
    this.world.sky.hour = 16.9;
    this.updateTitleCamera(0);
    this.world.update(0.016, this.camera, new THREE.Vector3(0, 3, 4), 0, this.events);
    this.renderer.compile(this.scene, this.camera);
    this.render();
    ui.setLoading(1);
    await nextFrame();
    this.state = 'title';
    this.titleA = 0.3;
    ui.showTitle();
    ui.hideLoading();
    this.last = performance.now();
    requestAnimationFrame(this.loop);
    // optional cloud save (artifact storage) – never blocks the game
    Save.initCloud().then(res => { if (res === 'pulled' && this.state === 'title') ui.showTitle(); }).catch(() => {});
  }

  loop = now => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    try { this.frame(dt); } catch (err) {
      // never let one bad frame kill the loop
      if (!this._errShown) { this._errShown = true; console.error(err); }
    }
  };

  frame(dt) {
    this.handleInputEvents();
    if (this.state === 'title') this.updateTitle(dt);
    else if (!this.paused) this.simulate(dt);
    else { this.input.consumeLook(); this.input.consumeZoom(); }
    this.render();
    if (this.state !== 'title') this.ui.update(dt, this.camera);
    this.adaptPerformance(dt);
  }

  // test hook: advance the simulation quickly without rendering
  fastForward(seconds, step = 1 / 30) {
    const n = Math.ceil(seconds / step);
    for (let i = 0; i < n; i++) {
      this.handleInputEvents();
      if (this.state === 'title') this.updateTitle(step);
      else if (!this.paused) this.simulate(step);
    }
  }

  render() {
    const w = this.world, fu = fadeUniforms;
    // see-through foliage between camera and player (not in the mirror pass)
    fu.uFadeOn.value = 0;
    if (w.water.enabled) w.water.renderReflection(this.renderer, this.scene, this.camera);
    if (this.state === 'playing' && this.player) {
      const p = this.player.pos;
      fu.uCamPos.value.copy(this.camera.position);
      fu.uFadeTarget.value.set(p.x, p.y + 1.0, p.z);
      fu.uFadeOn.value = 1;
    }
    this.renderer.render(this.scene, this.camera);
  }

  // ------------------------------------------------------------------ title
  updateTitleCamera(dt) {
    this.titleA = (this.titleA || 0) + dt * 0.03;
    const a = this.titleA, R = 96;
    this.camera.position.set(Math.sin(a) * R, 30 + Math.sin(a * 0.7) * 4, 8 + Math.cos(a) * R);
    this.camera.lookAt(0, 4, 6);
  }
  updateTitle(dt) {
    this.elapsed += dt;
    this.input.consumeLook(); this.input.consumeZoom(); this.input.consumeEvents();
    this.updateTitleCamera(dt);
    this.world.sky.hour = 16.9;
    this.player.update(dt, null, this.cam, { inlandYaw: this.inlandYaw, floorAt: this.floorAtFn });
    this.animals.update(dt);
    this.fx.update(dt, this.camera);
    this.world.update(dt, this.camera, new THREE.Vector3(this.camera.position.x * 0.3, 2, this.camera.position.z * 0.3), this.elapsed, this.events);
    this.events.length = 0;
  }

  // ------------------------------------------------------------------ game start / reset
  // remove everything the player built or dropped in the loaded location
  clearLocObjects() {
    for (const f of this.fires) this.removeFire(f);
    this.fires = [];
    for (const c of this.chests) c.dispose();
    for (const f of this.fences) f.dispose();
    for (const k of this.tikis) k.dispose();
    this.chests = []; this.fences = []; this.tikis = [];
    this.closeChest();
    if (this.house) { this.house.dispose(); this.house = null; }
    this.drops.restore([]);
    this.animals.restore({ list: [] });
    this.animals.nightSpawned = false;
    this.pending = null; this.auto = null; this.autoMove = null;
    this.placeCancel();
    for (const sy of this.systems) if (sy.clearLoc) sy.clearLoc();
  }
  resetWorld() {
    this.clearLocObjects();
    this.explored.fill(0);
    this.world.landmarks.restore(null);
    for (const f of this.world.life.fish) { f.alive = true; f.respawn = 0; }
    this.world.vegetation.restoreArea(this.clearedVeg);
    this.clearedVeg = [];
    const res = this.world.resources;
    for (const f of res.fallers) res.group.remove(f.mesh);
    res.fallers = [];
    if (this.world.loc === 'home') res.restore(JSON.parse(JSON.stringify(this.defaultRes)));
    this.starveT = 0; this.regenT = 0; this.invuln = 0;
    this.autosaveT = AUTOSAVE_SECONDS;
  }

  // ------------------------------------------------------------------ locations
  // absolute game time in hours (day 1, 0:00 = 0)
  gameHours() { const sky = this.world.sky; return (sky.day - 1) * 24 + sky.hour; }
  get locDef() { return LOCATIONS[this.loc]; }
  chopMul() { let m = 1; for (const sy of this.systems) if (sy.chopMul) m *= sy.chopMul(); return m; }
  // skills, research (and later challenge modes) feed bonuses through these two
  modMul(k) { let m = 1; for (const sy of this.systems) if (sy.mul) { const v = sy.mul(k); if (v != null) m *= v; } return m; }
  modAdd(k) { let a = 0; for (const sy of this.systems) if (sy.add) { const v = sy.add(k); if (v) a += v; } return a; }
  extraStatsHTML() { let h = ''; for (const sy of this.systems) if (sy.hudChips) h += sy.hudChips(); return h; }
  addSystem(sy) { this.systems.push(sy); if (sy.name) this[sy.name] = sy; return sy; }
  // tell every system something happened (quests, achievements, story…)
  emit(ev, ...args) { for (const sy of this.systems) if (sy.onEvent) { try { sy.onEvent(ev, ...args); } catch (e) { console.error(e); } } }
  addCoins(n) { if (!n) return; this.coins = Math.max(0, (this.coins || 0) + Math.round(n)); this.ui.dirty = true; if (n > 0) { this.ui.feed('coins', Math.round(n)); this.audio.play('pickup'); this.emit('coins', n); } }
  spendCoins(n) { if ((this.coins || 0) < n) return false; this.coins -= n; this.ui.dirty = true; return true; }
  // skip time (voyages, waiting): days roll over, food is eaten on the way
  timeSkip(hours) {
    const sky = this.world.sky;
    let h = sky.hour + hours;
    while (h >= 24) {
      h -= 24; sky.day += 1; this.lastDay = sky.day;
      for (const sy of this.systems) if (sy.onDay) sy.onDay(sky.day);
    }
    sky.hour = h;
    this.stats.hunger = Math.max(0, round3(this.stats.hunger - hours / 6));
    for (const sy of this.systems) if (sy.onTimeSkip) sy.onTimeSkip(hours);
    this.ui.dirty = true;
  }

  // unload the current location and build another one (sky and sea are kept)
  async switchWorld(loc) {
    this.clearLocObjects();
    this.clearedVeg = [];
    const old = this.world;
    old.dispose();
    this.world = new World(this.scene, this.settings.quality, loc, { water: old.water, sky: old.sky });
    const w = this.world;
    this.player.world = w; this.cam.world = w; this.drops.world = w; this.animals.world = w;
    this.loc = loc;
    this._fogMask = null;
    this.explored.fill(0);
    const sp = w.spawn;
    this.spawnPoint = { x: sp.x, z: sp.z };
    this.inlandYaw = sp.yaw;
    this.ui.setMap(w.terrain.buildMapCanvas(256));
    this.applySettings();
    this.applyDockState();
    for (const sy of this.systems) if (sy.onWorld) sy.onWorld(w);
    await nextFrame();
    this.renderer.compile(this.scene, this.camera);
  }
  applyDockState() { if (this.world.dock) this.world.dock.setBroken(this.world.loc === 'home' && !this.dockRepaired); }

  serializeLoc() {
    const out = {
      at: +this.gameHours().toFixed(2),
      fires: this.fires.map(f => [+f.x.toFixed(2), +f.z.toFixed(2), +f.fuel.toFixed(1), f.pot ? 1 : 0, f.eternal ? 1 : 0]),
      chests: this.chests.map(c => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2), y: +c.y.toFixed(2), r: +c.ry.toFixed(3), s: c.slots.map(q => (q ? { ...q } : null)), ...(c.grand ? { g: 1 } : {}) })),
      fences: this.fences.map(f => [+f.x.toFixed(2), +f.z.toFixed(2), +f.y.toFixed(2), +f.ry.toFixed(3)]),
      tikis: this.tikis.map(k => [+k.x.toFixed(2), +k.z.toFixed(2), +k.y.toFixed(2)]),
      marks: this.world.landmarks.serialize(),
      fog: this.fogString(),
      house: this.house ? { x: this.house.x, z: this.house.z, rot: this.house.rot, y: this.house.floorY, level: this.house.level } : null,
      res: this.world.resources.serialize(),
      drops: this.drops.serialize(),
      animals: this.animals.serialize(),
    };
    for (const sy of this.systems) if (sy.serializeLoc) out[sy.key] = sy.serializeLoc();
    return out;
  }

  // restore a location's saved state into the freshly built world
  applyLoc(st, v = 3) {
    const w = this.world;
    if (!st) {
      this.animals.populate();
      this.fogLoad(null);
      for (const sy of this.systems) if (sy.restoreLoc) sy.restoreLoc(null);
      return;
    }
    if (v >= 2 && st.res) w.resources.restore(st.res);
    for (const [x, z, fuel, pot, eternal] of st.fires || []) this.addFire(x, z, fuel, !!pot, !!eternal);
    for (const c of st.chests || []) this.chests.push(new Chest(this.scene, w.colliders, c.x, c.y, c.z, c.r || 0, (c.s || []).map(q => (q && ITEMS[q.id] ? q : null)), !!c.g));
    for (const [x, z, y, ry] of st.fences || []) this.fences.push(new Fence(this.scene, w.colliders, x, y, z, ry));
    for (const [x, z, y] of st.tikis || []) this.tikis.push(new Tiki(this.scene, w.colliders, x, y, z));
    w.landmarks.restore(st.marks);
    this.fogLoad(st.fog);
    if (st.house) {
      this.house = new House(this.scene, w.colliders, st.house.x, st.house.z, st.house.rot, st.house.y, clamp(st.house.level | 0, 1, 5));
      this.applyHouseFootprint();
    }
    this.drops.restore(st.drops);
    this.animals.restore(st.animals || {});
    if (!this.animals.list.some(a => !a.tamed)) this.animals.populate();
    for (const sy of this.systems) if (sy.restoreLoc) sy.restoreLoc(st[sy.key] || null);
    // time passed while we were away: trees regrow, fires burn down
    const away = st.at != null ? Math.max(0, this.gameHours() - st.at) : 0;
    if (away > 0.05) this.catchUp(Math.min(away, 24 * 7) * 20);
  }
  catchUp(seconds) {
    const res = this.world.resources, ev = [];
    for (let k = 0; k < 3; k++) res.update(seconds / 3, ev);
    for (const f of res.fallers) res.group.remove(f.mesh);
    res.fallers = [];
    for (const f of this.fires) f.update(seconds, NOFX);
    for (const sy of this.systems) if (sy.catchUp) sy.catchUp(seconds);
  }

  async newGame(slot, setup = null) {
    this.audio.unlock();
    if (slot) Save.setSlot(slot);
    this.pendingSetup = setup; // a challenge mode or custom world (null: normal)
    this.ui.closeModal();
    this.ui.hideTitle();
    this.state = 'starting';
    await this.ui.fade(true, 400);
    if (this.world.loc !== 'home') await this.switchWorld('home');
    this.resetWorld();
    Save.clear(Save.slot);
    this.locStates = {};
    this.known = { home: true };
    this.dockRepaired = false;
    this.coins = 0; this.rumours = {}; this.pendingCargo = [];
    this.lastDay = 1;
    this.applyDockState();
    for (const sy of this.systems) if (sy.newGame) sy.newGame();
    this.animals.populate();
    this.inv.restore([{ id: 'axe', count: 1, dur: ITEMS.axe.dur }], SLOT_COUNT);
    this.perks = {};
    this.record = { kills: 0, crafted: 0, found: 0 };
    this.equip(0);
    this.stats = { hp: BASE_HP, maxHp: BASE_HP, hunger: HUNGER_MAX, steps: 0 };
    this.goal = 0; this.flags = {};
    const sky = this.world.sky;
    sky.hour = 7; sky.day = 1;
    this.prevNight = sky.isNight;
    const sp = this.spawnPoint;
    this.player.spawnAt(sp.x, sp.z, 0);
    this.player.startWake();
    this.wakeHint = 0;
    this.cam.yaw = 0.85; this.cam.pitch = 0.5; this.cam.dist = this.cam.targetDist = 4.2;
    this.cam.smoothTarget.set(0, 0, 0);
    for (const sy of this.systems) if (sy.afterNewGame) sy.afterNewGame();
    this.ui.showHUD(true);
    this.ui.hud.classList.add('cine');
    this.ui.setGoal('');
    this.ui.setActions([]);
    this.state = 'playing';
    this.paused = false;
    this.ui.fade(false, 1600);
  }

  async continueGame(slot) {
    this.audio.unlock();
    if (!slot) { const l = Save.latest(); slot = l ? l.slot : Save.slot; }
    Save.setSlot(slot);
    const d = Save.read(slot);
    if (!d) { this.newGame(); return; }
    this.ui.closeModal();
    this.ui.hideTitle();
    this.state = 'starting';
    await this.ui.fade(true, 400);
    await this.applySave(d);
    this.ui.showHUD(true);
    this.ui.hud.classList.remove('cine');
    this.state = 'playing';
    this.paused = false;
    this.ui.setGoal(this.goalText());
    this.ui.fade(false, 900);
    this.toast('loaded', null, 'good');
  }

  async loadGame(slot = Save.slot) {
    const d = Save.read(slot);
    if (d) Save.setSlot(slot);
    if (!d) { this.toast('noSave'); return; }
    await this.ui.fade(true, 350);
    await this.applySave(d);
    this.ui.hud.classList.remove('cine');
    this.state = 'playing';
    this.ui.setGoal(this.goalText());
    this.ui.fade(false, 700);
    this.toast('loaded', null, 'good');
  }

  quitToTitle() {
    this.placeCancel();
    this.state = 'title';
    this.ui.showHUD(false);
    this.ui.setActions([]);
    this.player.state = 'title';
    this.ui.showTitle();
  }

  // ------------------------------------------------------------------ save / load
  serialize() {
    const p = this.player, sky = this.world.sky;
    this.locStates[this.loc] = this.serializeLoc();
    const home = this.locStates.home;
    const out = {
      loc: this.loc,
      player: { x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(3) },
      stats: { hp: this.stats.hp, hunger: this.stats.hunger, steps: this.stats.steps },
      inv: this.inv.serialize(),
      eq: this.equippedSlot(),
      sky: { hour: +sky.hour.toFixed(3), day: sky.day },
      invSize: this.inv.size,
      perks: this.perks,
      record: this.record,
      house: home && home.house ? home.house : null,
      goal: this.goal,
      flags: this.flags,
      known: this.known,
      dock: this.dockRepaired ? 1 : 0,
      coins: this.coins | 0,
      mode: this.modes ? this.modes.id : 'normal',
      rumours: this.rumours,
      locs: this.locStates,
    };
    for (const sy of this.systems) if (sy.serialize) out[sy.key + 'G'] = sy.serialize();
    return out;
  }

  saveGame(manual, silent = false) {
    if (!this.player || this.player.state === 'wake') return false;
    if (this.state !== 'playing' && this.state !== 'sleeping' && this.state !== 'title') return false;
    const ok = Save.write(this.serialize());
    if (!silent) {
      if (!Save.available && !this._warnedSave) { this._warnedSave = true; this.toast('saveFail', null, 'bad'); }
      else if (manual) { this.toast('saved', null, 'good'); this.audio.play('save'); }
    }
    this.autosaveT = AUTOSAVE_SECONDS;
    return ok;
  }
  saveInfo(slot) { return Save.info(slot); }
  get saveSlot() { return Save.slot; }

  async applySave(d) {
    const v = d.v || 1;
    let locs, loc;
    if (v >= 3) { locs = d.locs || {}; loc = LOCATIONS[d.loc] ? d.loc : 'home'; }
    else {
      // older saves only knew the home island
      locs = { home: { fires: d.fires, chests: d.chests, fences: d.fences, tikis: d.tikis, marks: d.marks, fog: d.fog, house: d.house, res: v >= 2 ? d.res : null, drops: d.drops, animals: d.animals } };
      loc = 'home';
    }
    const sky = this.world.sky;
    sky.hour = clamp(+d.sky?.hour || 8, 0, 23.99);
    sky.day = Math.max(1, d.sky?.day | 0);
    this.lastDay = sky.day;
    this.known = { home: true, ...(d.known || {}) };
    this.dockRepaired = !!d.dock;
    this.coins = Math.max(0, d.coins | 0);
    this.rumours = d.rumours && typeof d.rumours === 'object' ? { ...d.rumours } : {};
    this.pendingCargo = [];
    if (this.world.loc !== loc) await this.switchWorld(loc);
    this.resetWorld();
    this.loc = loc;
    this.locStates = locs;
    this.applyDockState();
    this.perks = d.perks || {};
    this.record = { kills: 0, crafted: 0, found: 0, ...(d.record || {}) };
    for (const sy of this.systems) if (sy.restore) sy.restore(d[sy.key + 'G'] || null, d);
    this.applyLoc(locs[loc], v >= 2 ? 3 : 1);
    this.inv.restore(d.inv, Math.max(this.perks.bigpack ? BIG_SLOTS : SLOT_COUNT, d.invSize || SLOT_COUNT));
    this.eqRef = null;
    if (d.eq >= 0 && this.inv.slots[d.eq] && ITEMS[this.inv.slots[d.eq].id].tool) this.equip(d.eq); else this.equip(-1);
    this.onInventoryChange();
    this.updateMaxHp();
    this.stats.hp = clamp(+d.stats?.hp || this.stats.maxHp, 0.25, this.stats.maxHp);
    this.stats.hunger = clamp(Number(d.stats?.hunger ?? HUNGER_MAX) || 0, 0, HUNGER_MAX);
    this.stats.steps = d.stats?.steps | 0;
    this.goal = clamp(d.goal | 0, 0, GOALS.length - 1);
    if (!(v >= 2) && this.goal >= 9) this.goal = 9; // old 'done' -> the new goals
    this.flags = d.flags || {};
    const w = this.world;
    const p = d.player || this.spawnPoint;
    let x = +p.x, z = +p.z;
    if (!isFinite(x) || !isFinite(z) || (w.getHeight(x, z) < -0.8 && !w.dock.onDeck(x, z))) { x = this.spawnPoint.x; z = this.spawnPoint.z; }
    this.player.spawnAt(x, z, +p.yaw || this.inlandYaw);
    if (w.dock.onDeck(x, z)) this.player.pos.y = w.dock.y + 0.05;
    if (this.house && this.house.onFootprint(x, z)) this.player.pos.y = this.house.floorY + 0.14;
    this.player.state = 'play';
    this.player.anim.setFull(null);
    this.cam.snapBehind(this.player.yaw);
    this.cam.pitch = 0.32; this.cam.dist = this.cam.targetDist = 7;
    this.cam.smoothTarget.set(0, 0, 0);
    this.prevNight = sky.isNight;
    if (sky.isNight) this.animals.setNight(true, sky.day);
    for (const sy of this.systems) if (sy.afterLoad) sy.afterLoad(d);
    this.ui.dirty = true;
    this.ui.refreshHotbar();
  }

  // ------------------------------------------------------------------ settings
  applySettings() {
    const s = this.settings;
    Object.assign(this.audio.vol, { master: s.master, sfx: s.sfx, music: s.music, amb: s.amb });
    this.audio.applyVolumes();
    if (this.cam) { this.cam.sens = s.sens; this.cam.invertY = !!s.invertY; }
    const q = s.quality;
    const dpr = window.devicePixelRatio || 1;
    this.basePR = q === 'low' ? Math.min(dpr, 1) : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
    this.renderer.setPixelRatio(this.basePR * this.dynScale);
    if (this.world) {
      const sun = this.world.sky.sun;
      const size = q === 'low' ? 1024 : 2048;
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      this.world.water.setReflections(q === 'high', this.renderer);
      this.world.water.resize(this.renderer);
      if (this.world.vegetation.grass) this.world.vegetation.grass.visible = q !== 'low';
    }
    try { localStorage.setItem('isl-settings', JSON.stringify(s)); } catch (_) { /* ignore */ }
  }
  onLanguage() {
    if (this.state === 'playing' && !this.ui.hud.classList.contains('cine')) this.ui.setGoal(this.goalText());
    this.ui.refreshHotbar();
    this.ui.dirty = true;
    this.ui.actionSig = '';
  }
  showGlLost() {
    if (document.getElementById('gllost')) return;
    const o = document.createElement('div');
    o.id = 'gllost'; o.className = 'modal';
    o.innerHTML = `<div class="panel narrow"><h2><span></span></h2><p></p><div class="row"><button class="btn" id="gl-reload"></button></div></div>`;
    o.querySelector('span').textContent = t('glLostTitle');
    o.querySelector('p').textContent = t('glLostText');
    const b = o.querySelector('#gl-reload'); b.textContent = t('reload');
    b.addEventListener('click', () => location.reload());
    document.getElementById('ui').appendChild(o);
  }

  toggleFullscreen() {
    const d = document, el = d.documentElement;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) {
        const ex = d.exitFullscreen || d.webkitExitFullscreen;
        const pr = ex && ex.call(d);
        if (pr && pr.catch) pr.catch(() => {});
      } else {
        const rq = el.requestFullscreen || el.webkitRequestFullscreen;
        const pr = rq && rq.call(el);
        if (pr && pr.catch) pr.catch(() => {});
      }
    } catch (_) { /* not supported */ }
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.world) this.world.water.resize(this.renderer);
  }

  // dynamic resolution: keep the frame rate smooth on slower devices
  adaptPerformance(dt) {
    if (this.state !== 'playing' || this.paused) return;
    const p = this.perf;
    p.t += dt; p.n++;
    if (p.t < 2.5) return;
    const fps = p.n / p.t;
    p.t = 0; p.n = 0;
    let s = this.dynScale;
    if (fps < 34 && s > 0.6) s = Math.max(0.6, s - 0.1);
    else if (fps > 56 && s < 1) s = Math.min(1, s + 0.05);
    if (s !== this.dynScale) {
      this.dynScale = s;
      this.renderer.setPixelRatio(this.basePR * s);
      this.world.water.resize(this.renderer);
    }
  }

  // ------------------------------------------------------------------ helpers used by other systems
  toast(key, params, kind) { this.ui.toast(t(key, params), kind); }
  deckAtFn = (x, z) => (this.world.dock ? this.world.dock.deckAt(x, z) : null);
  extraCollideFn = (pos, r) => { for (const sy of this.systems) if (sy.collide) sy.collide(pos, r); };
  floorAtFn = (x, z, ground) => (this.house && this.house.onFootprint(x, z) ? Math.max(ground, this.house.floorY + 0.14) : ground);
  floorAt(x, z, ground) { return this.floorAtFn(x, z, ground); }
  isPlayerInHouse() { return !!this.house && this.house.isInside(this.player.pos.x, this.player.pos.z); }
  isPlayerSafe() { return this.player.state !== 'play' || this.invuln > 0 || this.isPlayerInHouse() || this.state !== 'playing'; }
  nearestBurningFire(x, z, r) {
    let best = null, bd = r * r;
    for (const f of this.fires) {
      if (!f.burning) continue;
      const d = (f.x - x) ** 2 + (f.z - z) ** 2;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  // a burning campfire or tiki torch that scares predators away from (x, z)
  dangerMul() { return this.modMul('danger'); } // night predator numbers (challenge modes, custom worlds)
  fearAt(x, z) {
    for (const f of this.fires) if (f.burning && (f.x - x) ** 2 + (f.z - z) ** 2 < (FIRE_FEAR_RADIUS + 1.5) ** 2) return f;
    for (const k of this.tikis) if ((k.x - x) ** 2 + (k.z - z) ** 2 < (TIKI_FEAR_RADIUS + 1) ** 2) return k;
    for (const sy of this.systems) if (sy.fearAt) { const f = sy.fearAt(x, z); if (f) return f; }
    return null;
  }
  playerTorchLit() { return !!this.eqRef && ITEMS[this.eqRef.id] && ITEMS[this.eqRef.id].tool === 'torch' && this.player.state === 'play' && !this.player.swimming; }
  knockPlayer(from, k) {
    const P = this.player.pos, dx = P.x - from.x, dz = P.z - from.z, d = Math.hypot(dx, dz) || 1;
    this.player.vel.x += dx / d * k; this.player.vel.z += dz / d * k;
    this.cam.shake = 0.45;
  }
  // explored map fog (64 x 64 cells over the whole world)
  fogMark(x, z, r) {
    const S = WORLD.half * 2 / FOG_N, cr = Math.ceil(r / S);
    const ci = Math.floor((x + WORLD.half) / S), cj = Math.floor((z + WORLD.half) / S);
    let changed = false;
    for (let j = cj - cr; j <= cj + cr; j++) for (let i = ci - cr; i <= ci + cr; i++) {
      if (i < 0 || j < 0 || i >= FOG_N || j >= FOG_N) continue;
      const cx = -WORLD.half + (i + 0.5) * S, cz = -WORLD.half + (j + 0.5) * S;
      if ((cx - x) ** 2 + (cz - z) ** 2 > r * r) continue;
      if (!this.explored[j * FOG_N + i]) { this.explored[j * FOG_N + i] = 1; changed = true; }
    }
    if (changed) this.ui.fogDirty = true;
  }
  fogPercent() {
    if (!this._fogMask) {
      const S = WORLD.half * 2 / FOG_N;
      this._fogMask = [];
      for (let j = 0; j < FOG_N; j++) for (let i = 0; i < FOG_N; i++) {
        if (this.world.getHeight(-WORLD.half + (i + 0.5) * S, -WORLD.half + (j + 0.5) * S) > -2.5) this._fogMask.push(j * FOG_N + i);
      }
    }
    let n = 0;
    for (const k of this._fogMask) if (this.explored[k]) n++;
    return Math.round(n / Math.max(1, this._fogMask.length) * 100);
  }
  fogString() {
    let bin = '';
    for (let i = 0; i < this.explored.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) b |= (this.explored[i + k] ? 1 : 0) << k; bin += String.fromCharCode(b); }
    return btoa(bin);
  }
  fogLoad(str) {
    this.explored.fill(0);
    if (typeof str === 'string') {
      try {
        const bin = atob(str);
        for (let i = 0; i < bin.length && i * 8 < this.explored.length; i++) { const b = bin.charCodeAt(i); for (let k = 0; k < 8; k++) this.explored[i * 8 + k] = (b >> k) & 1; }
      } catch (_) { /* ignore a broken fog string */ }
    }
    this.ui.fogDirty = true;
  }
  dropItem(id, x, y, z, count = 1) { return this.drops.spawn(id, x, y, z, { count }); }
  dist(x, z) { return Math.hypot(x - this.player.pos.x, z - this.player.pos.z); }
  homeHouseLevel() {
    if (this.loc === 'home') return this.house ? this.house.level : 1;
    return this.locStates.home?.house?.level || 1;
  }
  updateMaxHp() {
    const lvl = this.homeHouseLevel();
    this.stats.maxHp = BASE_HP + 0.5 * (lvl - 1) + this.modAdd('maxHp');
    this.stats.hp = Math.min(this.stats.hp, this.stats.maxHp);
    this.ui.dirty = true;
  }

  // ------------------------------------------------------------------ inventory & equipment
  onInventoryChange() {
    if (this.eqRef && !this.inv.slots.includes(this.eqRef)) { this.eqRef = null; if (this.player) this.player.setTool(null); }
    if (this.player) this.player.setGear({ armor: this.inv.count('armor') > 0, bigpack: this.inv.size > SLOT_COUNT });
    if (this.ui) this.ui.refreshHotbar();
    this.goalT = Math.min(this.goalT, 0.1);
  }
  equippedSlot() { return this.eqRef ? this.inv.slots.indexOf(this.eqRef) : -1; }
  equip(i) {
    const s = i >= 0 ? this.inv.slots[i] : null;
    this.eqRef = s && ITEMS[s.id].tool ? s : null;
    if (this.player) this.player.setTool(this.eqRef ? this.eqRef.id : null);
    this.ui.refreshHotbar();
  }
  // durability -1 on a tool (by reference); toast if it broke
  wearTool(ref) {
    if (!ref) return;
    const i = this.inv.slots.indexOf(ref);
    if (i < 0) return;
    const id = ref.id;
    if (Math.random() < Math.min(0.75, this.modAdd('wearSave'))) return;
    if (this.inv.wear(i)) { this.toast('broke', { x: t(id) }, 'bad'); this.audio.play('stone'); this.fx.burst('wood', { x: this.player.pos.x, y: this.player.pos.y + 1.2, z: this.player.pos.z }, 8); }
  }
  // give items, overflow is dropped at the player's feet
  give(id, n, at) {
    const left = this.inv.add(id, n);
    const got = n - left;
    const P = this.player.pos;
    if (got > 0) {
      const a = at || P;
      void a;
      this.audio.play('pickup');
      this.ui.feed(id, got);
    }
    if (left > 0) {
      this.drops.spawn(id, P.x, P.y + 1, P.z, { count: left });
      this.toast('backpackFull', null, 'bad');
    }
    return got;
  }

  useSlot(i) {
    if (!this.canOpenPanels() && this.state !== 'playing') return;
    if (this.player.state !== 'play') return;
    const s = this.inv.slots[i];
    this.ui.flashSlot(i);
    if (!s) return;
    const def = ITEMS[s.id];
    for (const sy of this.systems) if (sy.useItem && sy.useItem(s, i)) return;
    if (def.food) this.eat(i);
    else if (def.tool) {
      this.equip(this.equippedSlot() === i ? -1 : i);
      this.audio.play('equip');
    } else this.ui.toast(t(s.id) + ' — ' + t('d_' + s.id));
  }

  eat(i) {
    const s = this.inv.slots[i];
    if (!s) return;
    const food = ITEMS[s.id].food;
    const st = this.stats;
    const extra = !!(food.thirst || food.buff || food.cure || food.stamina);
    if (!extra && food.hunger <= 0 && st.hp >= st.maxHp) { this.toast('fullHp'); return; }
    if (!extra && st.hunger >= HUNGER_MAX && !(food.hp > 0 && st.hp < st.maxHp)) { this.toast('fullHunger'); return; }
    if (this.player.anim.action && this.player.anim.action.name === 'eat') return;
    const id = s.id;
    s.count -= 1;
    if (s.count <= 0) this.inv.slots[i] = null;
    this.inv.changed();
    this.player.anim.play('eat');
    this.held.geometry = itemGeometry(id);
    this.held.visible = true;
    this.heldT = 1.0;
    this.audio.play('eat');
    st.hunger = Math.min(HUNGER_MAX, st.hunger + food.hunger);
    const P = this.player.pos;
    if (food.hunger > 0) this.ui.floatText(`+${food.hunger}`, P.x, P.y + 1.9, P.z, '#ffc98a');
    if (food.hp > 0) { st.hp = Math.min(st.maxHp, st.hp + food.hp); this.ui.floatText(`+${food.hp} ♥`, P.x + 0.3, P.y + 2.2, P.z, '#7dff9a'); if (ITEMS[id].med) { this.fx.burst('sparkle', { x: P.x, y: P.y + 1.2, z: P.z }, 10); this.audio.play('heal'); } }
    if (food.hp < 0) {
      this.toast('rawHurts', null, 'bad');
      this.ui.hurtFlash();
      this.audio.play('hurt');
      st.hp = Math.max(0, round3(st.hp + food.hp));
      this.ui.floatText(`${food.hp} ♥`, P.x, P.y + 2.2, P.z, '#ff6b6b');
      if (st.hp <= 0) this.die();
    } else this.toast('ate', { x: t(id) });
    for (const sy of this.systems) if (sy.onEat) sy.onEat(id, food);
    this.ui.dirty = true;
  }

  dropSlot(i, all) {
    const s = this.inv.slots[i];
    if (!s) return;
    const n = all ? s.count : 1;
    s.count -= n;
    const dur = s.dur;
    if (s.count <= 0) this.inv.slots[i] = null;
    this.inv.changed();
    const P = this.player.pos, f = this.player.forward;
    const d = this.drops.spawn(s.id, P.x + f.x * 0.6, P.y + 1.1, P.z + f.z * 0.6, { count: n, vx: f.x * 2.2, vy: 2.5, vz: f.z * 2.2 });
    if (dur != null) d.dur = dur;
    this.audio.play('place');
  }

  // ------------------------------------------------------------------ crafting & building
  // recipes appear once the system that uses the item exists and any research is done
  recipeVisible(r) { return (!r.sys || !!this[r.sys]) && (!r.need || this.recipeUnlocked(r.need)); }
  recipeUnlocked(k) { return !!this.flags[k] || !!(this.research && this.research.has && this.research.has(k)); }
  useLabel(id) { for (const sy of this.systems) if (sy.useLabel) { const l = sy.useLabel(id); if (l) return l; } return null; }
  itemAvailable(id) { const s = ITEM_SYS[id] || (ITEMS[id] && ITEMS[id].cat === 'seed' ? 'farming' : null); return !s || !!this[s]; }
  craftStatus(id) {
    const r = RECIPES.find(x => x.id === id);
    if (!r) return { ok: false, reason: '' };
    if (!this.recipeVisible(r)) return { ok: false, reason: '' };
    if (id === 'house' && this.house) return { ok: false, reason: t('oneHouse') };
    if (r.kind === 'perk' && this.perks[id]) return { ok: false, reason: t('haveIt') };
    if (r.where) { const why = r.where(this); if (why) return { ok: false, reason: why }; } // where it may be built
    for (const sy of this.systems) if (sy.blockBuild) { const why = sy.blockBuild(id); if (why) return { ok: false, reason: why }; }
    if (id === 'houseUp') {
      if (!this.house) return { ok: false, reason: t('needHouse') };
      if (this.house.level >= 5) return { ok: false, reason: t('maxLevel') };
      if (this.dist(this.house.x, this.house.z) > 9) return { ok: false, reason: t('nearHouse') };
    }
    if (!this.inv.has(r.cost)) return { ok: false, reason: t('notEnough') };
    if (r.near === 'fire' && !this.nearestBurningFire(this.player.pos.x, this.player.pos.z, 4.5) && !(this.structures && this.structures.nearestOf('forge', 4.5))) return { ok: false, reason: t('needFire') };
    if (r.near && r.near !== 'fire' && !(this.structures && this.structures.nearestOf(r.near, 4.5))) return { ok: false, reason: t('needStation', { x: t(r.near) }) };
    const out = r.out || id, nOut = r.n || 1;
    if (r.kind === 'item' && this.inv.room(out) < nOut) {
      // paying might free a slot
      const sim = new Inventory(); sim.slots = this.inv.serialize(); sim.pay(r.cost);
      if (sim.room(out) < nOut) return { ok: false, reason: t('backpackFull') };
    }
    if (this.player.state !== 'play') return { ok: false, reason: t('notEnough') };
    return { ok: true };
  }

  craft(id) {
    const st = this.craftStatus(id);
    if (!st.ok) { this.audio.play('error'); this.ui.toast(st.reason, 'bad'); return; }
    const r = RECIPES.find(x => x.id === id);
    if (r.kind === 'item') {
      const out = r.out || id, nOut = r.n || 1;
      this.inv.pay(r.cost);
      this.inv.add(out, nOut);
      this.audio.play('craft');
      this.toast('crafted', { x: t(out) + (nOut > 1 ? ' ×' + nOut : '') }, 'good');
      const P = this.player.pos;
      this.fx.burst('sparkle', { x: P.x, y: P.y + 1, z: P.z }, 14);
      if (!this.player.anim.busy) this.player.anim.play('build');
      if (id === 'shovel') this.flags.shovel = true;
      this.record.crafted++;
      this.emit('craft', out, nOut);
      // auto-equip a new weapon / better tool if the hands are empty or hold a lesser one
      const i = this.inv.slots.findIndex(s => s && s.id === out && s.dur === ITEMS[out].dur);
      const T = ITEMS[out].tool, cur = this.eqRef && ITEMS[this.eqRef.id];
      if (T && i >= 0 && (out === 'sword' || out === 'iron_axe' || out === 'torch' || !this.eqRef || (cur && cur.tool === T && (cur.tier || 1) < (ITEMS[out].tier || 1)))) this.equip(i);
      this.ui.renderCraft();
    } else if (r.kind === 'perk') {
      this.inv.pay(r.cost);
      this.perks[id] = true;
      if (id === 'bigpack') this.inv.setSize(BIG_SLOTS);
      this.record.crafted++;
      this.audio.play('levelUp');
      this.toast('bigpackDone', { n: BIG_SLOTS }, 'good');
      const P = this.player.pos;
      this.fx.burst('sparkle', { x: P.x, y: P.y + 1, z: P.z }, 20);
      if (!this.player.anim.busy) this.player.anim.play('cheer');
      this.onInventoryChange();
      this.ui.buildHotbar();
      this.ui.renderCraft();
    } else if (r.kind === 'place') {
      this.ui.closeModal();
      this.startPlacing(id);
    } else if (r.kind === 'upgrade') {
      this.inv.pay(r.cost);
      this.house.upgrade();
      this.updateMaxHp();
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 0.5);
      this.audio.play('levelUp');
      this.toast('houseUpgraded', { n: this.house.level, h: this.stats.maxHp }, 'good');
      this.fx.burst('sparkle', { x: this.house.x, y: this.house.floorY + 3, z: this.house.z }, 30);
      this.applyHouseFootprint();
      this.ui.renderCraft();
      this.saveGame(false, true);
    }
  }

  // A free building spot for `kind` between rMin and rMax metres from (cx, cz),
  // judged by the same rules as the build ghost; the building faces the
  // centre. Used to set up a head start. Returns { x, z, y, ry } or null.
  findBuildSpot(kind, cx, cz, rMin, rMax, clear = []) {
    const spec = placeSpec(kind), pl = this.placer;
    if (!spec || this.placing) return null;
    pl.start(kind);
    let out = null;
    for (let r = rMin; r <= rMax && !out; r += 1.5) {
      const n = Math.max(12, Math.round(r * 1.6));
      for (let k = 0; k < n && !out; k++) {
        const a = (k / n) * Math.PI * 2 + r * 0.37, ux = Math.sin(a), uz = Math.cos(a);
        const x = cx + ux * r, z = cz + uz * r;
        if (clear.some(c => Math.hypot(c.x - x, c.z - z) < c.r)) continue;
        // stand between the centre and the spot, looking out at it
        const fake = { pos: { x: x - ux * spec.dist, z: z - uz * spec.dist }, forward: { x: ux, z: uz }, yaw: Math.atan2(ux, uz) };
        pl.update(fake, this.world, this);
        if (pl.valid) out = { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y, ry: pl.ry };
      }
    }
    pl.stop();
    return out;
  }
  startPlacing(kind) {
    this.placing = kind;
    this.placer.start(kind);
    this.toast('placeHint');
    this.ui.setActions([]);
  }
  placeCancel() {
    if (!this.placing) return;
    this.placing = null;
    this.placer.stop();
    this.ui.setPlaceBar(false);
  }
  placeConfirm() {
    if (!this.placing) return;
    const kind = this.placing;
    const pl = this.placer;
    if (!pl.valid) { this.audio.play('error'); this.toast('cantPlace', null, 'bad'); return; }
    const r = RECIPES.find(x => x.id === kind);
    if (kind === 'house' && this.house) { this.toast('oneHouse', null, 'bad'); this.placeCancel(); return; }
    if (!this.inv.pay(r.cost)) { this.audio.play('error'); this.toast('notEnough', null, 'bad'); this.placeCancel(); return; }
    const { x, z, y } = pl.pos;
    if (kind === 'campfire') {
      this.addFire(x, z);
      this.toast('fireLit', null, 'good');
      this.audio.play('fire');
      this.flags.fire = true;
    } else if (kind === 'chest') {
      this.chests.push(new Chest(this.scene, this.world.colliders, x, y, z, pl.ry));
      this.toast('built', { x: t('chest') }, 'good');
    } else if (kind === 'fence') {
      this.fences.push(new Fence(this.scene, this.world.colliders, x, y, z, pl.ry));
      this.toast('built', { x: t('fence') }, 'good');
    } else if (kind === 'tiki') {
      this.tikis.push(new Tiki(this.scene, this.world.colliders, x, y, z));
      this.toast('built', { x: t('tiki') }, 'good');
      this.audio.play('fire');
    } else if (this.structures && this.structures.defs[kind]) {
      this.structures.place(kind, x, z, pl.ry, y);
      this.toast('built', { x: t(kind) }, 'good');
    } else {
      this.house = new House(this.scene, this.world.colliders, x, z, pl.rot, y, 1);
      this.applyHouseFootprint();
      this.updateMaxHp();
      this.toast('houseBuilt', null, 'good');
      this.audio.play('levelUp');
      this.fx.burst('sparkle', { x, y: y + 3, z }, 30);
    }
    this.fx.burst('dust', { x, y, z, spread: kind === 'house' ? 6 : 1.2 }, kind === 'house' ? 24 : 10);
    this.audio.play('place');
    if (!this.player.anim.busy) this.player.anim.play('build');
    this.record.crafted++;
    this.emit('build', kind);
    // fences are usually built in rows: keep placing while there is wood
    if (kind === 'fence' && this.inv.has(r.cost)) { this.placer.start('fence'); return this.saveGame(false, true); }
    this.placeCancel();
    this.saveGame(false, true);
  }

  addFire(x, z, fuel, pot = false, eternal = false) {
    const y = this.world.getHeight(x, z);
    const f = new Campfire(this.scene, x, y, z, fuel, pot, eternal);
    f.collider = this.world.colliders.addCircle(x, z, 0.55, { type: 'fire', fire: f });
    this.fires.push(f);
    return f;
  }
  removeFire(f) {
    this.world.colliders.remove(f.collider);
    f.dispose(this.scene);
  }

  // hide grass under the floor, block carrots/pebbles inside the footprint
  applyHouseFootprint() {
    const h = this.house;
    if (!h) return;
    const test = (x, z) => h.onFootprint(x, z);
    this.clearedVeg.push(...this.world.vegetation.clearArea(test));
    const res = this.world.resources;
    for (const c of res.carrots) if (test(c.x, c.z)) { res.setCarrot(c, false); c.timer = Infinity; }
    for (const p of res.pebbles) if (test(p.x, p.z)) { res.setPebble(p, false); p.timer = Infinity; }
    for (const f of res.forage || []) if (test(f.x, f.z)) { res.setForage(f, false); f.timer = Infinity; }
    for (const d of [...this.drops.list]) if (test(d.x, d.z)) { d.x = h.doorWorld(1.6).x; d.z = h.doorWorld(1.6).z; d.settled = false; d.vy = 2; }
  }

  // ------------------------------------------------------------------ input
  handleInputEvents() {
    const evs = this.input.consumeEvents();
    if (this.state === 'title' || this.state === 'loading') return;
    for (const e of evs) {
      if (e.type === 'key') this.onKey(e.code);
      else if (e.type === 'tap') {
        this.ui.setTouch(this.input.touchMode);
        if (!this.paused && e.button !== 2) this.onTap(e);
      }
    }
    if (this.ui.touchSet !== this.input.touchMode) { this.ui.touchSet = this.input.touchMode; this.ui.setTouch(this.input.touchMode); }
  }

  onKey(code) {
    const ui = this.ui;
    if (ui.modal) {
      if (code === 'Escape') { if (ui.modal !== 'death') ui.closeModal(); }
      else if ((code === 'KeyC' && ui.modal === 'craft') || ((code === 'KeyB' || code === 'KeyI' || code === 'Tab') && (ui.modal === 'bag' || ui.modal === 'chest')) || (code === 'KeyM' && ui.modal === 'bigmap') || (code === 'KeyE' && ui.modal === 'chest')) ui.closeModal();
      return;
    }
    if (this.state !== 'playing') return;
    if (code === 'Escape') {
      if (this.placing) this.placeCancel();
      else if (this.auto) this.cancelAuto();
      else this.openPause();
      return;
    }
    if (code === 'Space') { this.jumpQueued = true; return; }
    if (this.player.state !== 'play') return;
    if (this.placing) {
      if (code === 'KeyE' || code === 'Enter') this.placeConfirm();
      return;
    }
    if (code === 'KeyC') { ui.openCraft(); return; }
    if (code === 'KeyB' || code === 'KeyI' || code === 'Tab') { ui.openBag(); return; }
    if (code === 'KeyM') { ui.openMap(); return; }
    const m = /^Digit(\d)$/.exec(code);
    if (m) { const n = +m[1]; this.useSlot(n === 0 ? 9 : n - 1); return; }
    const k = { KeyE: 0, KeyF: 1, KeyG: 2, KeyR: 3 }[code];
    if (k !== undefined && this.actionList[k]) this.doAction(this.actionList[k].id);
  }

  openPause() { if (this.state === 'playing' && !this.ui.modal) this.ui.openPause(); }
  canOpenPanels() { return this.state === 'playing' && this.player.state !== 'dead' && !this.placing; }
  onModal(open) {
    this.paused = open;
    if (!open) this.closeChest();
    this.input.clear();
    this.cancelAuto();
  }

  // ---- picking objects under a tap / click ----
  pickTargetAt(sx, sy) {
    const W = window.innerWidth, H = window.innerHeight;
    const ndc = new THREE.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1);
    const rc = this.raycaster;
    rc.setFromCamera(ndc, this.camera);
    rc.far = 60;
    rc.layers.set(0);
    const res = this.world.resources;
    const objs = [this.drops.group, this.animals.group, ...res.palmMeshes, res.pileMesh, res.pebbleMesh, res.carrotMesh, ...res.boulderMeshes,
      ...Object.values(res.forageMeshes), ...Object.values(res.fruitMeshes), this.world.landmarks.group,
      ...this.fires.map(f => f.group), ...this.chests.map(c => c.group), ...this.fences.map(f => f.mesh), ...this.sysPickables(), this.world.terrainMesh];
    const hits = rc.intersectObjects(objs, true);
    for (const h of hits) {
      const o = h.object;
      if (o === this.world.terrainMesh) break; // something blocks the view
      const tg = this.targetFromObject(o, h.instanceId);
      if (tg) return tg;
    }
    // forgiving screen-space fallback for small things (rabbits, stones, items)
    const v = new THREE.Vector3();
    let best = null, bd = (this.input.touchMode ? 52 : 36) ** 2;
    const consider = (tg, x, y, z) => {
      v.set(x, y, z);
      if (this.dist(x, z) > 30) return;
      v.project(this.camera);
      if (v.z > 1) return;
      const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H;
      const d = (px - sx) ** 2 + (py - sy) ** 2;
      if (d < bd) { bd = d; best = tg; }
    };
    for (const d of this.drops.list) consider({ kind: 'drop', obj: d }, d.x, d.y + 0.25, d.z);
    for (const p of res.pebbles) if (p.active) consider({ kind: 'pebble', obj: p }, p.x, p.y + 0.1, p.z);
    for (const c of res.carrots) if (c.active) consider({ kind: 'carrot', obj: c }, c.x, c.y + 0.2, c.z);
    for (const a of this.animals.list) if (!a.dead && !a.hidden) consider({ kind: 'animal', obj: a }, a.pos.x, a.pos.y + 0.4, a.pos.z);
    if (this.inv.toolSlot('spear') >= 0) for (const f of this.world.life.fish) if (f.alive) consider({ kind: 'fish', obj: f }, f.x, f.y, f.z);
    for (const f of res.forage) if (f.active) consider({ kind: 'forage', obj: f }, f.x, f.y + 0.5, f.z);
    return best;
  }
  targetFromObject(o, instanceId) {
    const res = this.world.resources;
    let n = o;
    while (n) {
      if (n.userData.drop) return { kind: 'drop', obj: n.userData.drop };
      if (n.userData.animal) { const a = n.userData.animal; return a.dead || a.hidden ? null : { kind: 'animal', obj: a }; }
      if (n.userData.cache) return n.userData.cache.opened ? null : { kind: 'cache', obj: n.userData.cache };
      if (n.userData.chest) return { kind: 'chest', obj: n.userData.chest };
      if (n.userData.fence) return { kind: 'fence', obj: n.userData.fence };
      if (n.userData.sys) { const so = n.userData.sys; return so.valid && !so.valid() ? null : { kind: 'sys', obj: so }; }
      n = n.parent;
    }
    const bk = res.boulderMeshes.indexOf(o);
    if (bk >= 0 && instanceId != null) {
      const b = res.boulders.find(q => q.v === bk && q.index === instanceId);
      return b && b.state === 'whole' ? { kind: 'boulder', obj: b } : null;
    }
    for (const kind of Object.keys(res.forageMeshes)) {
      if (o === res.forageMeshes[kind] || o === res.fruitMeshes[kind]) {
        const f = res.forage.find(q => q.kind === kind && q.index === instanceId);
        return f && f.active ? { kind: 'forage', obj: f } : null;
      }
    }
    const pk = res.palmMeshes.indexOf(o);
    if (pk >= 0 && instanceId != null) {
      const p = res.palms.find(q => q.variant === pk && q.index === instanceId);
      return p && p.state === 'alive' ? { kind: 'palm', obj: p } : null;
    }
    if (o === res.pileMesh && res.piles[instanceId]) return { kind: 'pile', obj: res.piles[instanceId] };
    if (o === res.pebbleMesh && res.pebbles[instanceId]?.active) return { kind: 'pebble', obj: res.pebbles[instanceId] };
    if (o === res.carrotMesh && res.carrots[instanceId]?.active) return { kind: 'carrot', obj: res.carrots[instanceId] };
    for (const f of this.fires) { let m = o; while (m) { if (m === f.group) return { kind: 'fire', obj: f }; m = m.parent; } }
    return null;
  }
  targetPos(tg) { const o = tg.obj; return tg.kind === 'animal' || (tg.kind === 'sys' && o.pos) ? o.pos : o; }
  sysPickables() { const out = []; for (const sy of this.systems) if (sy.pickables) out.push(...sy.pickables()); return out; }
  targetRange(tg) {
    switch (tg.kind) {
      case 'drop': case 'pebble': case 'carrot': return 1.7;
      case 'palm': return (TREES[tg.obj.kind] || TREES.palm).reach;
      case 'sys': return tg.obj.range || 2.2;
      case 'boulder': return 2.2 * tg.obj.s;
      case 'forage': return tg.obj.kind === 'banana' ? 2.0 : 1.8;
      case 'cache': case 'chest': return 1.9;
      case 'fence': return 2.0;
      case 'fish': return 3.2;
      case 'pile': return 2.2;
      case 'fire': return 2.1;
      case 'animal': return tg.obj.def.radius + 1.45;
      default: return 2;
    }
  }
  targetValid(tg) {
    const o = tg.obj;
    switch (tg.kind) {
      case 'drop': return this.drops.list.includes(o);
      case 'pebble': case 'carrot': return o.active;
      case 'palm': return o.state === 'alive';
      case 'animal': return !o.dead && !o.hidden;
      case 'fire': return this.fires.includes(o);
      case 'boulder': return o.state === 'whole';
      case 'forage': return o.active;
      case 'cache': return !o.opened;
      case 'chest': return this.chests.includes(o);
      case 'fence': return this.fences.includes(o);
      case 'fish': return o.alive;
      case 'sys': return o.valid ? o.valid() : true;
      default: return true;
    }
  }

  onTap(e) {
    if (this.state !== 'playing' || this.player.state !== 'play' || this.placing || this.player.swimming) return;
    const tg = this.pickTargetAt(e.x, e.y);
    if (!tg) return;
    const p = this.targetPos(tg);
    const d = this.dist(p.x, p.z);
    if (d <= this.targetRange(tg) + 0.15) this.interact(tg);
    else if (d < 40) { this.auto = { tg, t: 0, best: d, stuck: 0 }; }
  }
  cancelAuto() { this.auto = null; this.autoMove = null; }

  updateAuto(dt) {
    this.autoMove = null;
    const a = this.auto;
    if (!a) return;
    const real = this.input.getMove();
    if (real.x || real.y || this.player.state !== 'play' || !this.targetValid(a.tg)) { this.cancelAuto(); return; }
    a.t += dt;
    const p = this.targetPos(a.tg), P = this.player.pos;
    const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
    if (d <= this.targetRange(a.tg) * 0.92) { const tg = a.tg; this.cancelAuto(); this.interact(tg); return; }
    if (d < a.best - 0.3) { a.best = d; a.stuck = 0; } else a.stuck += dt;
    if (a.t > 20 || a.stuck > 2) { this.cancelAuto(); return; }
    const f = this.cam.forward(), r = this.cam.right();
    const ux = dx / d, uz = dz / d;
    this.autoMove = { x: ux * r.x + uz * r.z, y: ux * f.x + uz * f.z, run: d > 9 };
  }

  // ------------------------------------------------------------------ interactions
  interact(tg) {
    const o = tg.obj;
    switch (tg.kind) {
      case 'drop': case 'pebble': case 'carrot': this.pickUp(tg); break;
      case 'palm': this.chop(o); break;
      case 'pile': this.dig(o); break;
      case 'fire':
        if (o.burning && (this.inv.count('raw_meat') > 0 || this.inv.count('raw_fish') > 0)) this.cook(o); else this.addWood(o);
        break;
      case 'boulder': this.mine(o); break;
      case 'forage': this.gather(o); break;
      case 'cache': this.openCache(o); break;
      case 'chest': this.openChestPanel(o); break;
      case 'fish': this.spearFish(o); break;
      case 'fence': break;
      case 'sys': if (o.interact) o.interact(); break;
      case 'animal':
        if (o.tamed && o.species === 'dog') { if (o.hp < o.maxHp) this.healDog(o); }
        else if (o.tamed) { /* tamed rabbit: use its buttons */ }
        else if (o.species === 'rabbit') this.tameRabbit(o);
        else if (o.species === 'dog' && this.inv.count('cooked_meat') > 0) this.feedDog(o);
        else this.attack(o);
        break;
      default: break;
    }
  }

  faceToward(x, z) { this.player.faceTarget = Math.atan2(x - this.player.pos.x, z - this.player.pos.z); this.player.yaw = this.player.faceTarget; }

  startAction(anim, pending) {
    const a = this.player.anim;
    if (a.busy) return false;
    a.play(anim);
    this.pending = pending ? { ...pending, anim } : null;
    return true;
  }

  resolvePending() {
    const p = this.pending;
    const act = this.player.anim.action;
    if (!p || !act || act.name !== p.anim) return;
    this.pending = null;
    switch (p.type) {
      case 'pick': this.finishPickUp(p.tg); break;
      case 'chop': this.finishChop(p); break;
      case 'dig': this.finishDig(p); break;
      case 'call': if (p.fn) p.fn(p); break; // systems: run when the animation hits
      case 'attack': this.finishAttack(p); break;
      case 'tame': this.finishTame(p.animal); break;
      case 'feed': this.finishFeed(p.animal); break;
      case 'mine': this.finishMine(p); break;
      case 'gather': this.finishGather(p.f); break;
      case 'cache': this.finishCache(p.c); break;
      case 'fish': this.finishFish(p); break;
      case 'sys': if (p.done) p.done(); break;
      default: break;
    }
  }

  pickUp(tg) {
    const id = tg.kind === 'drop' ? tg.obj.id : tg.kind === 'pebble' ? 'stone' : 'carrot';
    if (this.inv.room(id) < 1) { this.audio.play('error'); this.toast('backpackFull', null, 'bad'); return; }
    const p = this.targetPos(tg);
    this.faceToward(p.x, p.z);
    this.startAction('pickup', { type: 'pick', tg });
  }
  finishPickUp(tg) {
    if (!this.targetValid(tg)) return;
    const o = tg.obj;
    const res = this.world.resources;
    if (tg.kind === 'drop') {
      const left = this.inv.add(o.id, o.count, o.dur);
      const got = o.count - left;
      if (got > 0) { this.audio.play('pickup'); this.flags.picked = true; this.ui.feed(o.id, got); }
      if (left > 0) { o.count = left; this.toast('backpackFull', null, 'bad'); } else this.drops.remove(o);
      this.fx.burst('sparkle', { x: o.x, y: o.y + 0.2, z: o.z }, 6);
    } else if (tg.kind === 'pebble') {
      if (this.give('stone', 1, o)) res.setPebble(o, false);
    } else if (tg.kind === 'carrot') {
      if (this.give('carrot', 1, o)) { res.setCarrot(o, false); this.fx.burst('leaves', { x: o.x, y: o.y + 0.1, z: o.z, floor: o.y }, 5); }
    }
  }

  chop(palm) {
    const slot = this.inv.toolSlot('axe');
    if (slot < 0) { this.audio.play('error'); this.toast('needAxe', null, 'bad'); return; }
    if (this.player.anim.busy) return;
    this.equip(slot);
    this.faceToward(palm.x, palm.z);
    const ref = this.inv.slots[slot];
    const tier = ITEMS[ref.id].tier || 1;
    if (this.startAction('chop', { type: 'chop', palm, ref, power: (tier >= 4 ? 3 : tier >= 2 ? 2 : 1) * (this.chopMul ? this.chopMul() : 1) })) this.audio.play('swing');
  }
  finishChop(p) {
    const palm = p.palm;
    if (palm.state !== 'alive' || this.dist(palm.x, palm.z) > 3.0) return;
    const r = this.world.resources.hitPalm(palm, this.player.pos.x, this.player.pos.z, p.power || 1);
    if (!r) return;
    this.audio.play('chop', { at: palm });
    this.fx.burst('wood', { x: palm.x, y: palm.y + 1.1, z: palm.z, floor: palm.y }, 10);
    this.cam.shake = 0.12;
    this.wearTool(p.ref);
    if (r === 'felled') {
      this.flags.chopped = true;
      this.fx.burst('leaves', { x: palm.x, y: palm.y + 6, z: palm.z, floor: palm.y }, 18);
      this.audio.play('treeFall', { at: palm });
    } else this.fx.burst('leaves', { x: palm.x, y: palm.y + 6.5, z: palm.z, floor: palm.y }, 4);
  }
  onPalmLanded(palm, dir) {
    const sx = Math.sin(dir), sz = Math.cos(dir), s = palm.s;
    const w = this.world;
    const spot = d => {
      let k = d * s;
      while (k > 0.5 && w.getHeight(palm.x + sx * k, palm.z + sz * k) < -0.55) k -= 0.5;
      return { x: palm.x + sx * k, z: palm.z + sz * k };
    };
    const def = TREES[palm.kind] || TREES.palm;
    const woodN = def.wood + (this.bonusWood ? this.bonusWood() : 0);
    for (let i = 0; i < woodN; i++) { const q = spot(1.6 + i * 3.6 / Math.max(1, woodN - 1)); this.drops.spawn('wood', q.x, w.getHeight(q.x, q.z) + 0.6, q.z, { vy: 2, vx: (Math.random() - 0.5), vz: (Math.random() - 0.5) }); }
    const c = spot(Math.min(6.3, 2.2 + 4.1 * s));
    if (def.extra) this.drops.spawn(def.extra, c.x, w.getHeight(c.x, c.z) + 0.8, c.z, { vy: 3, vx: sx, vz: sz });
    if (palm.kind === 'palm') { const q = spot(2.4); this.drops.spawn('fiber', q.x, w.getHeight(q.x, q.z) + 0.6, q.z, { vy: 2.5 }); }
    for (const sy of this.systems) if (sy.onTreeFelled) sy.onTreeFelled(palm);
    this.emit('chop', palm.kind);
    this.fx.burst('dust', { x: palm.x + sx * 4 * s, y: w.getHeight(palm.x + sx * 4, palm.z + sz * 4), z: palm.z + sz * 4 * s, spread: 4 }, 16);
    this.fx.burst('leaves', { x: c.x, y: w.getHeight(c.x, c.z) + 0.5, z: c.z, floor: w.getHeight(c.x, c.z) }, 14);
    this.audio.play('land', { at: palm });
    if (this.dist(palm.x, palm.z) < 14) this.cam.shake = 0.35;
  }

  dig(pile) {
    const slot = this.inv.toolSlot('shovel');
    if (slot < 0) { this.audio.play('error'); this.toast('needShovel', null, 'bad'); return; }
    if (this.player.anim.busy) return;
    this.equip(slot);
    this.faceToward(pile.x, pile.z);
    this.startAction('dig', { type: 'dig', pile, ref: this.inv.slots[slot] });
  }
  finishDig(p) {
    const pile = p.pile;
    if (this.dist(pile.x, pile.z) > 3) return;
    pile.shake = 0.3;
    pile.digs++; pile.sinceIron++;
    this.audio.play('dig', { at: pile });
    this.fx.burst('stone', { x: pile.x, y: pile.y + 0.6, z: pile.z, floor: pile.y }, 12);
    this.fx.burst('dust', { x: pile.x, y: pile.y + 0.3, z: pile.z, color: 0xb8ad98 }, 6);
    const dg = DIGS[pile.dig || 'stone'] || DIGS.stone;
    this.give(dg.give, dg.n, { x: pile.x, y: pile.y, z: pile.z });
    if (Math.random() < dg.chance || pile.sinceIron >= IRON_PITY) {
      pile.sinceIron = 0;
      this.give(dg.rare, 1, { x: pile.x, y: pile.y + 0.4, z: pile.z });
      if (dg.rare === 'iron') this.toast('foundIron', null, 'good'); else this.toast('foundRare', { x: t(dg.rare) }, 'good');
      this.audio.play('chime');
    }
    for (const sy of this.systems) if (sy.onDig) sy.onDig(pile);
    this.emit('dig', dg.give);
    this.flags.dug = true;
    this.wearTool(p.ref);
  }

  bestWeapon() {
    const eq = this.eqRef;
    if (eq && WEAPON_ORDER.includes(eq.id)) return { ref: eq, tool: eq.id };
    for (const id of WEAPON_ORDER) { const i = this.inv.findSlot(id); if (i >= 0) return { ref: this.inv.slots[i], tool: id }; }
    return { ref: null, tool: null };
  }
  attack(a) {
    if (this.player.anim.busy || a.dead) return;
    const w = this.bestWeapon();
    if (w.ref) { const i = this.inv.slots.indexOf(w.ref); if (i !== this.equippedSlot()) this.equip(i); }
    this.faceToward(a.pos.x, a.pos.z);
    const cat = w.tool ? ITEMS[w.tool].tool : null;
    const anim = cat === 'sword' ? 'slash' : cat === 'spear' ? 'thrust' : cat === 'axe' ? 'chop' : 'punch';
    if (this.startAction(anim, { type: 'attack', animal: a, ...w })) this.audio.play('swing');
  }
  finishAttack(p) {
    const a = p.animal;
    if (a.dead || a.hidden) return;
    if (this.dist(a.pos.x, a.pos.z) > a.def.radius + (p.tool === 'spear' ? 2.8 : 2.2)) return; // missed
    let dmg = a.weaponDamage ? a.weaponDamage(p.tool) : damageFor(p.tool, a.species);
    for (const sy of this.systems) if (sy.attackMul) dmg *= sy.attackMul(a);
    a.takeDamage(dmg, this.player.pos);
    if (a.dead) { this.record.kills++; this.ui.dirty = true; this.emit('kill', a.species); }
    this.audio.play('chop', { at: a.pos });
    this.audio.play(a.species === 'goat' ? 'goat' : a.species === 'dog' ? 'yelp' : a.def.hostile ? 'growl' : 'poof', { at: a.pos });
    this.cam.shake = 0.15;
    if (p.ref) this.wearTool(p.ref);
  }

  tameRabbit(a) {
    if (this.animals.tamedRabbit) { this.audio.play('error'); this.toast('alreadyRabbit', null, 'bad'); return; }
    if (this.inv.count('carrot') < TAME_COUNT) { this.audio.play('error'); this.toast('needCarrots', null, 'bad'); return; }
    this.faceToward(a.pos.x, a.pos.z);
    a.state = 'idle'; a.timer = 3; a.target = null; a.speed = 0;
    this.startAction('feed', { type: 'tame', animal: a });
  }
  finishTame(a) {
    if (a.dead || a.tamed || this.animals.tamedRabbit) return;
    if (this.inv.count('carrot') < TAME_COUNT) return;
    this.inv.remove('carrot', TAME_COUNT);
    a.tamed = true; a.mode = 'follow'; a.state = 'idle'; a.fleeFrom = null;
    this.fx.burst('hearts', { x: a.pos.x, y: a.pos.y + 0.5, z: a.pos.z }, 8);
    a.hopT = 1.2;
    this.audio.play('tame');
    this.toast('rabbitTamed', null, 'good');
    this.flags.tamed = true;
    this.emit('tame', 'rabbit');
    this.ui.dirty = true;
  }
  feedDog(a) {
    if (this.inv.count('cooked_meat') < 1) { this.audio.play('error'); this.toast('needCooked', null, 'bad'); return; }
    this.faceToward(a.pos.x, a.pos.z);
    a.state = 'idle'; a.timer = 3; a.target = null; a.speed = 0; a.fleeFrom = null;
    this.startAction('feed', { type: 'feed', animal: a });
  }
  finishFeed(a) {
    if (a.dead || a.tamed || this.inv.count('cooked_meat') < 1) return;
    this.inv.remove('cooked_meat', 1);
    a.fed = (a.fed || 0) + 1;
    this.audio.play('bark', { at: a.pos });
    if (a.fed >= TAME_COUNT) {
      a.tamed = true;
      if (a.m.collar) a.m.collar.visible = true;
      this.fx.burst('hearts', { x: a.pos.x, y: a.pos.y + 0.6, z: a.pos.z }, 8);
      this.audio.play('tame');
      this.toast('dogTamed', null, 'good');
      this.flags.tamed = true;
      this.emit('tame', 'dog');
    } else {
      this.fx.burst('hearts', { x: a.pos.x, y: a.pos.y + 0.6, z: a.pos.z }, 2);
      this.toast('dogFed', { n: a.fed });
    }
    this.ui.dirty = true;
    this.actionSigDirty = true;
  }
  healDog(a) {
    if (a.hp >= a.maxHp) { this.toast('dogFull'); return; }
    if (this.inv.count('cooked_meat') < 1) { this.audio.play('error'); this.toast('needCooked', null, 'bad'); return; }
    this.inv.remove('cooked_meat', 1);
    a.hp = Math.min(a.maxHp, a.hp + 1);
    this.player.anim.play('feed');
    this.faceToward(a.pos.x, a.pos.z);
    this.fx.burst('hearts', { x: a.pos.x, y: a.pos.y + 0.6, z: a.pos.z }, 4);
    this.audio.play('bark', { at: a.pos });
    this.toast('dogHealed', null, 'good');
    this.ui.dirty = true;
  }

  addWood(f) {
    if (this.inv.count('wood') < 1) { this.audio.play('error'); this.toast('notEnough', null, 'bad'); return; }
    const was = f.burning;
    if (!f.addWood()) { this.toast('fireFull'); return; }
    this.inv.remove('wood', 1);
    this.faceToward(f.x, f.z);
    if (!this.player.anim.busy) this.player.anim.play('feed');
    this.audio.play('fire', { at: f });
    this.fx.burst('ember', { x: f.x, y: f.y + 0.5, z: f.z }, 1);
    this.fx.burst('sparkle', { x: f.x, y: f.y + 0.4, z: f.z }, 5);
    if (!was) this.toast('fireLit', null, 'good');
  }
  cook(f) {
    const nm = this.inv.count('raw_meat'), nf = this.inv.count('raw_fish');
    const n = nm + nf;
    if (!n || !f.burning) return;
    if (nm) { this.inv.remove('raw_meat', nm); this.give('cooked_meat', nm, { x: f.x, y: f.y, z: f.z }); this.emit('cook', 'cooked_meat', nm); }
    if (nf) { this.inv.remove('raw_fish', nf); this.give('cooked_fish', nf, { x: f.x - 0.3, y: f.y, z: f.z }); this.emit('cook', 'cooked_fish', nf); }
    this.faceToward(f.x, f.z);
    if (!this.player.anim.busy) this.player.anim.play('feed');
    this.audio.play('cook', { at: f });
    this.fx.burst('smoke', { x: f.x, y: f.y + 0.8, z: f.z, color: 0xdddddd });
    this.fx.burst('sparkle', { x: f.x, y: f.y + 0.6, z: f.z }, 8);
    this.toast('cooked', { n }, 'good');
  }

  // ---- cooking pot & stews ----
  hangPot(f) {
    if (f.pot) return;
    if (!this.inv.pay(POT_COST)) { this.audio.play('error'); this.toast('notEnough', null, 'bad'); return; }
    f.setPot(true);
    this.faceToward(f.x, f.z);
    if (!this.player.anim.busy) this.player.anim.play('build');
    this.audio.play('place', { at: f });
    this.audio.play('craft');
    this.fx.burst('sparkle', { x: f.x, y: f.y + 1, z: f.z }, 10);
    this.toast('potHung', null, 'good');
    this.record.crafted++;
  }
  cookStew(f, id) {
    const rec = COOKING.find(c => c.id === id);
    if (!rec || !f.pot || !f.burning) return;
    if (!this.inv.pay(rec.from)) { this.audio.play('error'); this.toast('needIngredients', null, 'bad'); return; }
    this.give(id, 1, { x: f.x, y: f.y + 0.6, z: f.z });
    this.faceToward(f.x, f.z);
    if (!this.player.anim.busy) this.player.anim.play('feed');
    this.audio.play('cook', { at: f });
    this.fx.burst('smoke', { x: f.x, y: f.y + 1.3, z: f.z, color: 0xffffff });
    this.fx.burst('sparkle', { x: f.x, y: f.y + 1.1, z: f.z }, 10);
    this.toast('stewDone', { x: t(id) }, 'good');
    this.flags.stew = true;
    this.emit('cook', id, 1);
  }

  // ---- mining boulders with a pickaxe ----
  mine(b) {
    const slot = this.inv.toolSlot('pickaxe');
    if (slot < 0) { this.audio.play('error'); this.toast('needPickaxe', null, 'bad'); return; }
    const need = (ORES[b.ore] || ORES.stone).tier;
    if ((ITEMS[this.inv.slots[slot].id].tier || 1) < need) { this.audio.play('error'); this.toast('needBetterPick', { n: need }, 'bad'); return; }
    if (this.player.anim.busy) return;
    this.equip(slot);
    this.faceToward(b.x, b.z);
    if (this.startAction('mine', { type: 'mine', b, ref: this.inv.slots[slot] })) this.audio.play('swing');
  }
  finishMine(p) {
    const b = p.b, res = this.world.resources;
    if (b.state !== 'whole' || this.dist(b.x, b.z) > 3.2) return;
    const r = res.hitBoulder(b);
    if (!r) return;
    const at = { x: b.x, y: b.y + 0.9, z: b.z };
    this.audio.play('mine', { at: b });
    this.fx.burst('stone', { x: b.x, y: b.y + 0.9, z: b.z, floor: b.y }, 10);
    this.fx.burst('sparkle', { x: b.x, y: b.y + 1.0, z: b.z }, 4);
    this.cam.shake = 0.1;
    this.wearTool(p.ref);
    this.give('stone', r === 'broken' ? 3 : 1, at);
    const ore = ORES[b.ore] || ORES.stone;
    if (b.ore === 'iron' || b.ore === 'stone' || !b.ore) {
      if (Math.random() < (b.iron ? MINE_IRON_RICH : MINE_IRON) || (r === 'broken' && b.iron)) {
        this.give('iron', 1, { x: b.x, y: b.y + 1.3, z: b.z });
        this.toast('foundIron', null, 'good');
        this.audio.play('chime');
        this.emit('mine', 'iron');
      }
    } else if (Math.random() < ore.chance || r === 'broken') {
      this.give(ore.give, 1, { x: b.x, y: b.y + 1.3, z: b.z });
      this.toast('foundRare', { x: t(ore.give) }, 'good');
      this.emit('mine', ore.give);
      this.audio.play('chime');
    }
    for (const sy of this.systems) if (sy.onMine) sy.onMine(b, r);
    if (r === 'broken') {
      this.fx.burst('dust', { x: b.x, y: b.y + 0.4, z: b.z, spread: 1.6, color: 0xa8a092 }, 16);
      this.audio.play('rockBreak', { at: b });
      this.cam.shake = 0.3;
      this.flags.mined = true;
    }
  }

  // ---- foraging: berries, bananas, herbs ----
  gather(f) {
    const def = FORAGE[f.kind];
    if (this.inv.room(def.give) < 1) { this.audio.play('error'); this.toast('backpackFull', null, 'bad'); return; }
    this.faceToward(f.x, f.z);
    this.startAction('gather', { type: 'gather', f });
  }
  finishGather(f) {
    if (!f.active || this.dist(f.x, f.z) > 2.8) return;
    const def = FORAGE[f.kind];
    if (this.give(def.give, def.n, { x: f.x, y: f.y + 0.8, z: f.z }) > 0) {
      this.world.resources.setForage(f, false);
      this.fx.burst('leaves', { x: f.x, y: f.y + (f.kind === 'banana' ? 1.8 : 0.6), z: f.z, floor: f.y }, 8);
      this.audio.play('stepGrass', { at: f });
      this.flags.picked = true;
    }
  }

  // ---- treasure caches at landmarks ----
  openCache(c) {
    this.faceToward(c.x, c.z);
    this.startAction('open', { type: 'cache', c });
  }
  finishCache(c) {
    if (c.opened || this.dist(c.x, c.z) > 2.8) return;
    this.world.landmarks.open(c);
    this.audio.play('chestOpen', { at: c });
    setTimeout(() => this.audio.play('chime'), 250);
    this.fx.burst('sparkle', { x: c.x, y: c.y + 0.8, z: c.z }, 24);
    const loot = c.loot || CACHE_REWARDS[c.id] || { wood: 2 };
    for (const sy of this.systems) if (sy.onCache) sy.onCache(c);
    let k = 0;
    for (const [id, n] of Object.entries(loot)) {
      setTimeout(() => { if (this.state === 'playing') this.give(id, n, { x: c.x, y: c.y + 0.6 + k * 0.1, z: c.z }); }, 200 + (k++) * 260);
    }
    this.toast('cacheFound', null, 'good');
    this.record.found++;
    this.player.anim.play('cheer');
    this.saveGame(false, true);
  }

  // ---- storage chests ----
  openChestPanel(c) {
    if (this.ui.modal) return;
    this.faceToward(c.x, c.z);
    this.openChest = c;
    c.open = true;
    this.audio.play('chestOpen', { at: c });
    this.ui.openChest(c);
  }
  closeChest() {
    if (!this.openChest) return;
    this.openChest.open = false;
    this.openChest = null;
    if (this.audio) this.audio.play('chestClose');
  }
  // move a whole stack between the backpack and the open chest
  chestMove(fromChest, i) {
    const c = this.openChest;
    if (!c) return;
    const src = fromChest ? c.slots : this.inv.slots;
    const s = src[i];
    if (!s) return;
    if (fromChest) {
      const left = this.inv.add(s.id, s.count, s.dur);
      if (left === s.count) { this.audio.play('error'); this.toast('backpackFull', null, 'bad'); return; }
      if (left > 0) s.count = left; else c.slots[i] = null;
    } else {
      if (s === this.eqRef) this.equip(-1);
      const def = ITEMS[s.id];
      let left = s.count;
      if (def.stack > 1) for (const q of c.slots) { if (q && q.id === s.id && q.count < def.stack && left > 0) { const k = Math.min(left, def.stack - q.count); q.count += k; left -= k; } }
      for (let k = 0; k < c.slots.length && left > 0; k++) if (!c.slots[k]) { c.slots[k] = { id: s.id, count: left, ...(s.dur != null ? { dur: s.dur } : {}) }; left = 0; }
      if (left === s.count) { this.audio.play('error'); this.toast('chestFull', null, 'bad'); return; }
      if (left > 0) s.count = left; else this.inv.slots[i] = null;
      this.inv.changed();
    }
    this.audio.play('pickup');
    this.ui.renderChest();
  }
  dismantle(kind, o) {
    if (kind === 'chest') {
      if (o.used > 0) { this.audio.play('error'); this.toast('chestNotEmpty', null, 'bad'); return; }
      this.chests.splice(this.chests.indexOf(o), 1);
    } else if (kind === 'fence') this.fences.splice(this.fences.indexOf(o), 1);
    else if (kind === 'tiki') this.tikis.splice(this.tikis.indexOf(o), 1);
    else return;
    o.dispose();
    this.fx.burst('wood', { x: o.x, y: o.y + 0.5, z: o.z, floor: o.y }, 12);
    this.fx.burst('dust', { x: o.x, y: o.y, z: o.z, spread: 1 }, 8);
    this.audio.play('chop', { at: o });
    this.give('wood', kind === 'chest' ? 3 : 2, { x: o.x, y: o.y + 0.6, z: o.z });
    if (!this.player.anim.busy) this.player.anim.play('build');
  }

  // ---- spear fishing in the shallows ----
  spearFish(f) {
    const slot = this.inv.toolSlot('spear');
    if (slot < 0) { this.audio.play('error'); this.toast('needSpear', null, 'bad'); return; }
    if (this.player.anim.busy) return;
    this.equip(slot);
    this.faceToward(f.x, f.z);
    if (this.startAction('thrust', { type: 'fish', f, ref: this.inv.slots[slot] })) this.audio.play('swing');
  }
  finishFish(p) {
    const f = p.f;
    this.wearTool(p.ref);
    this.audio.play('splash', { at: f });
    this.fx.burst('splash', { x: f.x, y: 0.05, z: f.z }, 10);
    if (!f.alive || this.dist(f.x, f.z) > 3.8 || Math.random() > FISH_CHANCE) { this.toast('fishMissed'); return; }
    this.world.life.catchFish(f);
    this.give('raw_fish', 1, { x: f.x, y: 0.6, z: f.z });
    this.toast('fishCaught', null, 'good');
    this.flags.fished = true;
    this.emit('fish', 'raw_fish');
  }

  rabbitSearch(r, on) {
    if (on) { r.mode = 'search'; r.carrot = null; r.iconSeen = false; this.toast('rabbitSearching'); this.audio.play('chirp'); }
    else { r.mode = 'return'; r.carrot = null; r.iconSeen = false; this.toast('rabbitBack'); }
    this.ui.dirty = true;
  }
  abandonRabbit(r) {
    this.ui.confirm(t('abandonQ'), () => {
      if (r.dead || !r.tamed) return;
      r.tamed = false; r.mode = 'follow'; r.carrot = null;
      if (r.icon) r.icon.visible = false;
      r.state = 'flee'; r.fleeFrom = { x: this.player.pos.x, z: this.player.pos.z }; r.timer = 3;
      this.fx.burst('poof', { x: r.pos.x, y: r.pos.y + 0.2, z: r.pos.z }, 6);
      this.toast('abandoned');
      this.ui.dirty = true;
    });
  }

  async sleep() {
    if (!this.house || !this.isPlayerInHouse()) return;
    if (!this.world.sky.isNight) { this.toast('notNight'); return; }
    this.state = 'sleeping';
    this.cancelAuto();
    const b = this.house.bedWorld();
    this.player.state = 'sleep';
    this.player.anim.setFull('sleep');
    this.player.pos.x = b.x; this.player.pos.z = b.z;
    this.ui.setActions([]);
    await this.ui.fade(true, 1100);
    const sky = this.world.sky;
    if (sky.hour >= 12) sky.day += 1;
    sky.hour = 6.0;
    if (sky.day !== this.lastDay) { this.lastDay = sky.day; for (const sy of this.systems) if (sy.onDay) sy.onDay(sky.day); }
    this.stats.hp = this.stats.maxHp;
    for (const sy of this.systems) if (sy.onSlept) sy.onSlept('house');
    this.ui.dirty = true;
    await wait(700);
    this.player.anim.setFull(null);
    this.player.state = 'play';
    this.state = 'playing';
    this.checkNight();
    await this.ui.fade(false, 1000);
    this.toast('slept', null, 'good');
    this.saveGame(false, true);
  }

  // sleep in a rented bed (the inn) until the morning
  async sleepAt(where) {
    if (this.state !== 'playing') return;
    this.state = 'sleeping';
    this.cancelAuto();
    this.player.anim.setFull('sleep');
    this.ui.setActions([]);
    await this.ui.fade(true, 1000);
    const sky = this.world.sky;
    const h = sky.hour >= 6 ? 24 - sky.hour + 6 : 6 - sky.hour;
    this.timeSkip(h);
    this.stats.hp = this.stats.maxHp;
    for (const sy of this.systems) if (sy.onSlept) sy.onSlept(where);
    await wait(500);
    this.player.anim.setFull(null);
    this.state = 'playing';
    this.checkNight();
    await this.ui.fade(false, 900);
    this.toast('slept', null, 'good');
    this.saveGame(false, true);
  }

  // ------------------------------------------------------------------ damage, death, respawn
  damagePlayer(amount, src) {
    if (this.state !== 'playing' || this.player.state !== 'play') return;
    if (src !== 'starve' && this.invuln > 0) return;
    const st = this.stats;
    if (src !== 'starve' && src !== 'drown' && amount >= 0.25 && Math.random() < this.modAdd('dodge')) {
      const P = this.player.pos;
      this.ui.floatText(t('dodged'), P.x, P.y + 2.0, P.z, '#9fe8ff');
      this.audio.play('swing');
      return;
    }
    // hide armour blocks a quarter heart of every attack (and wears out)
    if (src !== 'starve' && amount >= 0.5) {
      let ai = -1, best = 0.25;
      for (const id of Object.keys(ARMOR_BLOCK)) { const i = this.inv.findSlot(id); if (i >= 0 && ARMOR_BLOCK[id] > best) { ai = i; best = ARMOR_BLOCK[id]; } }
      if (ai < 0) { ai = this.inv.findSlot('armor'); best = 0.25; }
      if (ai >= 0) best += this.modAdd('armorBlock');
      if (ai >= 0) { amount = round3(Math.max(0.1, amount - best)); this.wearTool(this.inv.slots[ai]); this.fx.burst('stone', { x: this.player.pos.x, y: this.player.pos.y + 1.1, z: this.player.pos.z }, 3); }
      for (const sy of this.systems) if (sy.onHurt) amount = sy.onHurt(amount, src);
    }
    st.hp = Math.max(0, round3(st.hp - amount));
    this.ui.hurtFlash();
    this.audio.play('hurt');
    const P = this.player.pos;
    this.ui.floatText(`-${amount} ♥`, P.x, P.y + 2.0, P.z, '#ff6b6b');
    if (src && src.pos) {
      this.audio.play('bite', { at: src.pos });
      const dx = P.x - src.pos.x, dz = P.z - src.pos.z, d = Math.hypot(dx, dz) || 1;
      this.player.vel.x += dx / d * 3.5; this.player.vel.z += dz / d * 3.5;
      this.cam.shake = 0.3;
    }
    if (!this.player.anim.busy) this.player.anim.play('hurt');
    this.ui.dirty = true;
    if (st.hp <= 0) this.die();
  }

  die() {
    if (this.player.state === 'dead') return;
    this.state = 'dead';
    this.player.state = 'dead';
    this.player.anim.setFull('dead');
    this.pending = null;
    this.cancelAuto();
    this.placeCancel();
    this.ui.closeModal();
    this.ui.setActions([]);
    this.audio.play('death');
    const info = { day: this.world.sky.day, kills: this.record.kills, crafted: this.record.crafted, found: this.world.landmarks.discoveredCount, total: this.world.landmarks.list.length };
    for (const sy of this.systems) if (sy.onPlayerDeath) sy.onPlayerDeath(info);
    if (this.modes && this.modes.permadeath) {
      // permadeath: the save is gone at once, so the run cannot be reloaded
      Save.clear(Save.slot);
      setTimeout(() => this.ui.showRunOver(() => { this.ui.closeModal(); this.quitToTitle(); }, info), 1700);
      return;
    }
    setTimeout(() => this.ui.showDeath(() => this.respawn(), info), 1700);
  }

  async respawn() {
    await this.ui.fade(true, 600);
    const sp = this.spawnPoint;
    this.player.spawnAt(sp.x, sp.z, this.inlandYaw);
    this.player.anim.setFull(null);
    this.player.state = 'play';
    this.stats.hp = this.stats.maxHp;
    this.stats.hunger = Math.max(this.stats.hunger, 5);
    this.invuln = RESPAWN_INVULN;
    this.starveT = 0;
    for (const sy of this.systems) if (sy.onRespawn) sy.onRespawn();
    this.cam.snapBehind(this.inlandYaw);
    this.cam.smoothTarget.set(0, 0, 0);
    // pets come back to you
    for (const a of [this.animals.tamedDog, this.animals.tamedRabbit]) {
      if (!a) continue;
      a.pos.set(sp.x + 1.5, this.world.getHeight(sp.x + 1.5, sp.z + 1), sp.z + 1);
      if (a.species === 'rabbit') { a.mode = 'follow'; a.carrot = null; }
    }
    this.state = 'playing';
    this.ui.dirty = true;
    await this.ui.fade(false, 900);
  }

  // ------------------------------------------------------------------ per-frame simulation
  checkNight() {
    const sky = this.world.sky;
    const n = sky.isNight;
    if (n === this.prevNight) return;
    this.prevNight = n;
    this.animals.setNight(n, sky.day);
    if (this.state === 'playing' || this.state === 'sleeping') {
      const NF = this.animals.nightFauna;
      const danger = !NF || Object.keys(NF).length > 0;
      if (n) { if (danger) { this.toast('nightFalls', null, 'bad'); this.audio.play('howl'); } else this.toast('nightFallsSafe'); }
      else this.toast('morning', { n: sky.day }, 'good');
    }
    this.ui.dirty = true;
  }

  simulate(dt) {
    const w = this.world, sky = w.sky, P = this.player.pos, player = this.player;
    this.elapsed += dt;
    if (this.state === 'playing' && player.state !== 'wake') sky.advance(dt);
    this.checkNight();

    // movement source: player input or tap-to-walk
    this.updateAuto(dt);
    if (this.input.joy.id !== null && !this.joyUsed) { this.joyUsed = true; this.ui.root.querySelector('#joyhint').classList.add('hidden'); }
    const src = this.autoMove ? { getMove: () => this.autoMove } : this.input;
    for (const sy of this.systems) if (sy.prePlayer) sy.prePlayer(dt);
    { let m = 1; for (const sy of this.systems) if (sy.moveMul) m *= sy.moveMul(); this.speedMul = m; }
    const evs = player.update(dt, src, this.cam, { inlandYaw: this.inlandYaw, jump: this.jumpQueued, hungerSlow: this.stats.hunger < 2, floorAt: this.floorAtFn, deckAt: this.deckAtFn, dive: this.diveDepth || 0, extraCollide: this.extraCollideFn, speedMul: this.speedMul || 1 });
    this.jumpQueued = false;
    for (const e of evs) this.onPlayerEvent(e);
    if (!player.anim.action) player.faceTarget = null;
    if (this.heldT > 0) { this.heldT -= dt; if (this.heldT <= 0) this.held.visible = false; }

    // camera
    const look = this.input.consumeLook(), zoom = this.input.consumeZoom();
    this.inside = this.isPlayerInHouse();
    const focus = new THREE.Vector3(P.x, P.y + 1.45, P.z);
    let distOverride;
    if (player.state === 'wake') {
      const k = smoothstep(0, WAKE_DURATION + 1.2, player.wakeT);
      this.cam.yaw = lerp(0.85, 0, k);
      this.cam.pitch = lerp(0.5, 0.32, k);
      distOverride = lerp(4.2, 7, k);
      focus.y = P.y + lerp(0.45, 1.45, k);
      this.cam.targetDist = 7;
      this.updateWakeHints();
    } else if (player.state === 'dead' || player.state === 'sleep') {
      this.cam.yaw += dt * 0.12;
      this.cam.pitch = damp(this.cam.pitch, 1.0, 2, dt);
      focus.y = P.y + 0.5;
      distOverride = 6;
    } else {
      this.cam.handleInput(look, zoom, this.input.touchMode);
      if (this.inside) { this.cam.pitch = Math.max(this.cam.pitch, damp(this.cam.pitch, 0.85, 3, dt)); distOverride = Math.min(this.cam.targetDist, 7); }
      else if (this.placing) {
        // pull back so the whole building preview is visible
        const want = this.placing === 'house' ? 0.72 : 0.55;
        this.cam.pitch = Math.max(this.cam.pitch, damp(this.cam.pitch, want, 3, dt));
        distOverride = this.placing === 'house' ? 15 : 8.5;
      }
    }
    const h = this.house;
    const blocker = h && !this.inside ? (x, y, z) => y < h.floorY + 5.4 && h.onFootprint(x, z) : null;
    let underwater = false;
    for (const sy of this.systems) { const o = sy.camOpts && sy.camOpts(); if (o) { if (o.underwater) underwater = true; if (o.dist) distOverride = Math.min(distOverride ?? this.cam.targetDist, o.dist); } }
    this.cam.update(dt, focus, { distOverride, blocker, underwater });

    // survival
    if (this.state === 'playing' && player.state === 'play') this.survival(dt);

    // world systems
    this.animals.update(dt);
    this.drops.update(dt, w.colliders);
    for (const f of this.fires) {
      if (f.update(dt, this.fx) && this.dist(f.x, f.z) < 30) this.toast('fireOut', null, 'bad');
    }
    for (const k of this.tikis) k.update(dt, this.fx);
    for (const c of this.chests) c.update(dt);
    if (this.house) {
      this.house.update(dt, this.fx, sky.state.night);
      this.house.setRoofVisible(!this.inside);
    }
    this.fx.update(dt, this.camera);
    w.life.scare = player.swimming || player.speed > 3.2;
    w.update(dt, this.camera, P, this.elapsed, this.events);
    for (const ev of this.events) {
      if (ev.type === 'palmLanded') this.onPalmLanded(ev.palm, ev.dir);
    }
    this.events.length = 0;
    for (const ev of w.life.events) {
      if (ev.type === 'splash' && this.dist(ev.x, ev.z) < 40) { this.audio.play('splash', { at: { x: ev.x, y: 0, z: ev.z }, vol: 0.45 }); this.fx.burst('splash', { x: ev.x, y: 0.05, z: ev.z }, 6); }
    }
    w.life.events.length = 0;

    // exploration: landmarks and the map fog
    this.discoverT -= dt;
    if (this.discoverT <= 0 && this.state === 'playing' && player.state === 'play') {
      this.discoverT = 0.4;
      this.fogMark(P.x, P.z, 20);
      const L = w.landmarks.check(P.x, P.z);
      if (L) {
        this.ui.discover(t('lm_' + L.id), t('discovered', { n: w.landmarks.discoveredCount, m: w.landmarks.list.length }));
        this.audio.play('discover');
        this.fogMark(L.x, L.z, (L.r || 12) + 6);
        this.emit('discover', L.id);
        this.saveGame(false, true);
      }
    }
    // a held torch burns down at night
    if (this.playerTorchLit() && sky.state.night > 0.5 && this.state === 'playing') {
      this.torchT += dt;
      if (this.torchT >= TORCH_WEAR_SECONDS) { this.torchT = 0; this.wearTool(this.eqRef); }
    }

    // placement preview
    if (this.placing) {
      this.placer.update(player, w, this);
      if (this.placer.valid && this.placing === 'house') {
        // never build on top of the player
        const pp = this.placer.pos;
        if (Math.hypot(pp.x - P.x, pp.z - P.z) < 4) this.placer.valid = false;
      }
      this.ui.setPlaceBar(true, this.placer.valid);
    }

    // expansion systems
    if (sky.day !== this.lastDay) { const prev = this.lastDay; this.lastDay = sky.day; if (prev != null && sky.day > prev) for (const sy of this.systems) if (sy.onDay) sy.onDay(sky.day); }
    for (const sy of this.systems) if (sy.update) sy.update(dt);

    this.updateLights(dt);
    this.updateActions();

    // goals & autosave
    this.goalT -= dt;
    if (this.goalT <= 0) { this.goalT = 0.5; this.updateGoal(); }
    if (this.state === 'playing' && player.state === 'play') {
      this.autosaveT -= dt;
      if (this.autosaveT <= 0) this.saveGame(false, true);
    }

    // audio
    const fire = this.nearestBurningFire(P.x, P.z, 10);
    const nearFire = fire ? clamp(1 - this.dist(fire.x, fire.z) / 10, 0, 1) : 0;
    this.audio.update(dt, { listener: P, night: sky.state.night, nearFire, seaDist: w.terrain.getInland(P.x, P.z) * 55, height: P.y, swimming: player.swimming, inside: this.inside, rain: 0 });
    this.hoverCursor(dt);
  }

  updateWakeHints() {
    const tt = this.player.wakeT;
    const steps = [[0.4, 'wakeHint1'], [3.2, 'wakeHint2'], [WAKE_DURATION - 0.3, 'wakeHint3']];
    while (this.wakeHint < steps.length && tt >= steps[this.wakeHint][0]) {
      this.ui.setHint(t(steps[this.wakeHint][1]));
      this.wakeHint++;
    }
  }

  onPlayerEvent(e) {
    const P = this.player.pos;
    switch (e) {
      case 'step': {
        this.onPlayerEvent('hungerStep');
        const zone = this.world.terrain.zone(P.x, P.z);
        this.audio.play(this.player.wading ? 'stepWater' : this.inside ? 'step' : zone === 'grass' ? 'stepGrass' : 'step', { vol: this.player.speed > 5 ? 1.2 : 0.9 });
        if (this.player.wading && Math.random() < 0.5) this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 4);
        else if (zone === 'beach' && this.player.speed > 5 && Math.random() < 0.5) this.fx.burst('dust', { x: P.x, y: P.y, z: P.z, spread: 0.4, scale: 0.4, color: 0xf3e6c4 }, 2);
        break;
      }
      case 'jump': this.audio.play('jump'); break;
      case 'landed': this.audio.play('land'); this.fx.burst('dust', { x: P.x, y: P.y, z: P.z, spread: 0.6, scale: 0.5, color: 0xf3e6c4 }, this.player.wading ? 0 : 6); if (this.player.wading) this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 10); break;
      case 'deepWater': case 'tooFar': this.toast('tooFar'); this.audio.play('splash'); this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 8); break;
      case 'swimStart':
        this.audio.play('splash'); this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 12);
        this.cancelAuto(); this.pending = null;
        if (!this.flags.swam) { this.flags.swam = true; this.toast('swimHint'); }
        break;
      case 'swimEnd': this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 6); break;
      case 'stroke': this.audio.play('swim', { vol: 0.8 }); this.fx.burst('splash', { x: P.x + this.player.forward.x * 0.5, y: 0.05, z: P.z + this.player.forward.z * 0.5 }, 3); break;
      case 'swimStep': this.onPlayerEvent('hungerStep'); break;
      case 'hungerStep': {
        const st = this.stats;
        st.steps += this.modMul('hunger');
        if (st.steps >= STEPS_PER_HUNGER) {
          st.steps = 0;
          st.hunger = Math.max(0, st.hunger - 1);
          this.ui.dirty = true;
          if (st.hunger === 0 || st.hunger === 2) this.toast('starving', null, 'bad');
        }
        break;
      }
      case 'hit': this.resolvePending(); break;
      case 'wakeDone':
        this.ui.hud.classList.remove('cine');
        this.ui.setGoal(this.goalText(), true);
        this.ui.dirty = true;
        setTimeout(() => { if (this.player.state === 'play') this.ui.setHint(''); }, 1400);
        this.saveGame(false, true);
        break;
      default: break;
    }
  }

  survival(dt) {
    const st = this.stats;
    if (this.invuln > 0) this.invuln -= dt;
    if (st.hunger <= 0) {
      this.starveT += dt;
      if (this.starveT >= STARVE_INTERVAL) { this.starveT -= STARVE_INTERVAL; this.damagePlayer(STARVE_DAMAGE, 'starve'); }
    } else this.starveT = 0;
    if (st.hunger >= REGEN_MIN_HUNGER && st.hp < st.maxHp && !(this.needs && this.needs.regenBlocked())) {
      this.regenT += dt;
      if (this.regenT >= REGEN_INTERVAL * this.modMul('regen')) { this.regenT = 0; st.hp = Math.min(st.maxHp, st.hp + 0.25); this.ui.dirty = true; }
    } else this.regenT = 0;
  }

  updateLights(dt) {
    const P = this.player.pos, night = this.world.sky.state.night;
    const burning = [...this.fires.filter(f => f.burning), ...this.tikis].sort((a, b) => this.dist(a.x, a.z) - this.dist(b.x, b.z));
    this.fireLights.forEach((l, i) => {
      const f = burning[i];
      if (!f || this.dist(f.x, f.z) > 60) { l.intensity = 0; return; }
      const flick = 1 + Math.sin(this.elapsed * 13 + i) * 0.08 + Math.sin(this.elapsed * 29 + i * 2) * 0.05;
      const tiki = f instanceof Tiki;
      const fuelK = tiki ? 0.55 : clamp(f.fuel / 40, 0.45, 1);
      l.position.set(f.x, f.y + (tiki ? 2.4 : 1.1), f.z);
      l.intensity = (4 + 22 * night) * flick * fuelK;
    });
    const tl = this.torchLight;
    if (this.playerTorchLit()) {
      const f = this.player.forward;
      tl.position.set(P.x + f.x * 0.4 + f.z * 0.3, P.y + 1.9, P.z + f.z * 0.4 - f.x * 0.3);
      tl.intensity = (1.5 + 16 * night) * (1 + Math.sin(this.elapsed * 17) * 0.08 + Math.sin(this.elapsed * 31) * 0.05);
    } else tl.intensity = 0;
    const h = this.house;
    if (h) {
      const c = h.toWorld(0, 0);
      this.houseLight.position.set(c.x, h.floorY + 2.1, c.z);
      this.houseLight.intensity = night * (6 + h.level * 1.5);
    } else this.houseLight.intensity = 0;
    this.lastP = P;
  }

  // context-sensitive action buttons (also E / F / G / R on the keyboard)
  updateActions() {
    const list = [];
    this.actionMap.clear();
    const player = this.player;
    const add = (id, label, opts) => { list.push({ id, label, ...opts }); this.actionMap.set(id, opts); };
    const swimOk = player.swimming && this.state === 'playing' && player.state === 'play' && !this.placing;
    if (swimOk || (this.state === 'playing' && player.state === 'boat')) {
      // in the water or aboard: only the systems offer actions (board, dive, land…)
      for (const sy of this.systems) if (sy.actions) sy.actions(add, player.pos, player.state === 'boat' ? 'boat' : 'swim');
      this.finishActions(list); return;
    }
    if (this.state !== 'playing' || player.state !== 'play' || this.placing) { this.actionList = []; this.ui.setActions([]); return; }
    const P = player.pos, inv = this.inv, res = this.world.resources;
    for (const sy of this.systems) if (sy.actions) sy.actions(add, P, 'land');

    // nearest pickable thing
    let pick = null, pd = 1.8;
    const dr = this.drops.nearest(P.x, P.z, 1.9);
    if (dr) { pick = { kind: 'drop', obj: dr }; pd = this.dist(dr.x, dr.z); }
    for (const p of res.pebbles) { if (!p.active) continue; const d = this.dist(p.x, p.z); if (d < pd) { pd = d; pick = { kind: 'pebble', obj: p }; } }
    for (const c of res.carrots) { if (!c.active) continue; const d = this.dist(c.x, c.z); if (d < pd) { pd = d; pick = { kind: 'carrot', obj: c }; } }
    // treasure cache
    const cache = this.world.landmarks.nearestCache(P.x, P.z, 2.1);
    if (cache) add('cache', t('openCache'), { glyph: GLYPH.chest, run: () => this.openCache(cache) });
    // forage plants
    let fo = null, fod = 2.1;
    for (const f of res.forage) { if (!f.active) continue; const d = this.dist(f.x, f.z) - (f.kind === 'banana' ? 0.3 : 0); if (d < fod) { fod = d; fo = f; } }
    if (fo) { const g = FORAGE[fo.kind].give; add('gather', `${t('gather')} ${t(g)}`, { img: ICONS[g], run: () => this.gather(fo) }); }
    if (pick) {
      const id = pick.kind === 'drop' ? pick.obj.id : pick.kind === 'pebble' ? 'stone' : 'carrot';
      const cnt = pick.kind === 'drop' && pick.obj.count > 1 ? ` ×${pick.obj.count}` : '';
      add('pick', `${t('pickUp')} ${t(id)}${cnt}`, { img: ICONS[id], run: () => this.pickUp(pick) });
    }

    // animals
    const an = this.animals.nearestAnimal(P, 3.4, a => !(a.tamed && a.species === 'rabbit') && a.fade > 0.5);
    if (an) {
      const cooked = inv.count('cooked_meat');
      if (an.species === 'rabbit') {
        const blocked = !!this.animals.tamedRabbit;
        add('tame', t('tame'), { img: ICONS.carrot, off: blocked || inv.count('carrot') < TAME_COUNT, offMsg: blocked ? 'alreadyRabbit' : 'needCarrots', run: () => this.tameRabbit(an) });
      } else if (an.species === 'dog' && !an.tamed) {
        add('feed', t('feedDog', { n: an.fed || 0 }), { img: ICONS.cooked_meat, off: cooked < 1, offMsg: 'needCooked', run: () => this.feedDog(an) });
        add('attack', `${t('attack')} ${t('dog')}`, { img: this.weaponIcon(), glyph: GLYPH.fist, run: () => this.attack(an) });
      } else if (an.species === 'dog') {
        if (an.hp < an.maxHp) add('heal', t('healDog'), { img: ICONS.cooked_meat, off: cooked < 1, offMsg: 'needCooked', run: () => this.healDog(an) });
      } else if (!(an.def.rare && !an.def.hostile)) add('attack', `${t('attack')} ${t(an.species)}`, { img: this.weaponIcon(), glyph: GLYPH.fist, run: () => this.attack(an) });
      // (the golden hare and the Elder Ram are met, not hunted: see wildlife.js)
    }
    // tamed rabbit commands (within 5 m)
    const rab = this.animals.tamedRabbit;
    if (rab && this.dist(rab.pos.x, rab.pos.z) <= RABBIT_BUTTON_RANGE) {
      const searching = rab.mode === 'search' || rab.mode === 'found';
      add(searching ? 'stopSearch' : 'findCarrots', t(searching ? 'stopSearch' : 'findCarrots'), { glyph: searching ? GLYPH.stop : GLYPH.search, run: () => this.rabbitSearch(rab, !searching) });
      add('abandon', t('abandon'), { glyph: GLYPH.leave, run: () => this.abandonRabbit(rab) });
    }
    // campfire
    let fire = null, fd = 2.3;
    for (const f of this.fires) { const d = this.dist(f.x, f.z); if (d < fd) { fd = d; fire = f; } }
    if (fire) {
      const raw = inv.count('raw_meat') + inv.count('raw_fish');
      if (fire.burning && raw > 0) add('cook', t('cook'), { img: ICONS[inv.count('raw_meat') ? 'raw_meat' : 'raw_fish'], run: () => this.cook(fire) });
      // E keeps its classic meaning at a fire: cook if there is raw food, otherwise add wood
      const fuel = fire.burning ? `${fire.wood}/${FIRE_MAX_WOOD}` : t('unlit');
      if (!fire.eternal) add('addWood', `${t('addWood')} (${fuel})`, { img: ICONS.wood, off: inv.count('wood') < 1, offMsg: 'notEnough', run: () => this.addWood(fire) });
      if (fire.pot && fire.burning) {
        for (const rec of COOKING) if (rec.pot && inv.has(rec.from)) add('stew_' + rec.id, `${t('cookStew')} ${t(rec.id)}`, { img: ICONS[rec.id], run: () => this.cookStew(fire, rec.id) });
      } else if (!fire.pot) add('pot', t('hangPot'), { glyph: GLYPH.pot, off: !inv.has(POT_COST), offMsg: 'needPot', run: () => this.hangPot(fire) });
    }
    // palm / stone pile
    let palm = null, pdist = 1.8;
    for (const p of res.palms) { if (p.state !== 'alive') continue; const d = this.dist(p.x, p.z); if (d < pdist) { pdist = d; palm = p; } }
    for (const p of res.palms) { if (p.state !== 'alive' || p.kind === 'palm') continue; const d = this.dist(p.x, p.z) - ((TREES[p.kind] || TREES.palm).reach - 1.75); if (d < pdist) { pdist = d; palm = p; } }
    if (palm) { const ax = inv.toolSlot('axe'); add('chop', t(palm.kind === 'palm' ? 'chop' : 'chopTree'), { img: ICONS[ax >= 0 ? inv.slots[ax].id : 'axe'], off: ax < 0, offMsg: 'needAxe', run: () => this.chop(palm) }); }
    let bo = null, bod = 2.4;
    for (const b of res.boulders) { if (b.state !== 'whole') continue; const d = this.dist(b.x, b.z) - (b.s - 1); if (d < bod) { bod = d; bo = b; } }
    if (bo) {
      const pk = inv.toolSlot('pickaxe'), need = (ORES[bo.ore] || ORES.stone).tier;
      const label = bo.ore && bo.ore !== 'stone' && bo.ore !== 'iron' ? `${t('mine')} ${t(ORES[bo.ore].give)}` : t(bo.iron ? 'mineIron' : 'mine');
      const weak = pk >= 0 && (ITEMS[inv.slots[pk].id].tier || 1) < need;
      add('mine', label, { img: ICONS[pk >= 0 ? inv.slots[pk].id : 'pickaxe'], off: pk < 0 || weak, offMsg: pk < 0 ? 'needPickaxe' : 'needBetterPickShort', run: () => this.mine(bo) });
    }
    // spear fishing
    if (inv.toolSlot('spear') >= 0) {
      const fish = this.world.life.nearestFish(P.x, P.z, 3.4);
      if (fish) add('fish', t('spearFish'), { img: ICONS.spear, run: () => this.spearFish(fish) });
    }
    // storage chest, fences, tikis
    let ch = null, chd = 2.4;
    for (const c of this.chests) { const d = this.dist(c.x, c.z) - (c.grand ? 0 : 0.4); if (d < chd) { chd = d; ch = c; } }
    if (ch) {
      add('chest', t(ch.grand ? 'openGrandChest' : 'openChest'), { img: ICONS.chest, pri: ch.grand ? 8 : 0, run: () => this.openChestPanel(ch) });
      if (!ch.used) add('dismantle', t('dismantle'), { glyph: GLYPH.leave, run: () => this.dismantle('chest', ch) });
    }
    let dm = null, dmd = 1.9;
    for (const f of this.fences) { const d = this.dist(f.x, f.z) - 0.6; if (d < dmd) { dmd = d; dm = ['fence', f]; } }
    for (const k of this.tikis) { const d = this.dist(k.x, k.z); if (d < dmd) { dmd = d; dm = ['tiki', k]; } }
    if (dm && !ch) add('dismantle', `${t('dismantle')} ${t(dm[0])}`, { glyph: GLYPH.leave, run: () => this.dismantle(dm[0], dm[1]) });
    let pile = null, pld = 2.3;
    for (const p of res.piles) { const d = this.dist(p.x, p.z); if (d < pld) { pld = d; pile = p; } }
    if (pile) add('dig', pile.dig && pile.dig !== 'stone' ? `${t('dig')} ${t(DIGS[pile.dig].give)}` : t('dig'), { img: ICONS.shovel, off: inv.toolSlot('shovel') < 0, offMsg: 'needShovel', run: () => this.dig(pile) });
    // house
    const h = this.house;
    if (h) {
      if (this.inside) add('sleep', t('sleep'), { glyph: GLYPH.bed, off: !this.world.sky.isNight, offMsg: 'notNight', run: () => this.sleep() });
      if (h.level < 5 && (this.inside || this.dist(h.x, h.z) < 6.5)) {
        const ok = this.craftStatus('houseUp').ok;
        add('upgrade', `${t('upgrade')} → ${t('level', { n: h.level + 1 })}`, { glyph: GLYPH.up, off: !ok, offMsg: 'notEnough', run: () => this.craft('houseUp') });
      }
    }
    this.finishActions(list);
  }
  finishActions(list) {
    // systems can ask for a higher priority (talk to someone, board a boat…)
    list.sort((a, b) => (b.pri || 0) - (a.pri || 0));
    // order: first enabled action is the primary one
    const first = list.findIndex(a => !a.off);
    if (first > 0) list.unshift(list.splice(first, 1)[0]);
    const shown = list.slice(0, 4).map((a, i) => ({ ...a, primary: i === 0, key: KEYS_FOR_ACTIONS[i] }));
    this.actionList = shown;
    this.ui.setActions(shown);
  }
  weaponIcon() { const w = this.bestWeapon(); return w.tool ? ICONS[w.tool] : null; }

  doAction(id) {
    const a = this.actionMap.get(id);
    if (!a || this.state !== 'playing' || (this.player.state !== 'play' && this.player.state !== 'boat')) return;
    if (a.off) { this.audio.play('error'); if (a.offMsg) this.toast(a.offMsg, null, 'bad'); return; }
    this.cancelAuto();
    a.run();
  }

  // the island tutorial line; without an axe (minimal start) the first step is to make one
  goalText() { const id = GOALS[this.goal]; return t(id === 'g_chop' && !this.flags.chopped && this.inv.toolSlot('axe') < 0 ? (this.modes && this.modes.base ? 'g_baseChest' : 'g_axe') : id); }
  updateGoal() {
    if (this.player.state === 'wake' || this.state !== 'playing') return;
    const inv = this.inv, f = this.flags;
    const done = {
      g_chop: () => f.chopped,
      g_pick: () => f.picked,
      g_stone: () => inv.count('stone') >= 3 || f.shovel || inv.toolSlot('shovel') >= 0,
      g_shovel: () => f.shovel || inv.toolSlot('shovel') >= 0,
      g_dig: () => f.dug,
      g_fire: () => f.fire || this.fires.length > 0,
      g_iron: () => inv.count('iron') >= 3 || !!this.house,
      g_house: () => !!this.house,
      g_tame: () => f.tamed || !!this.animals.tamedDog || !!this.animals.tamedRabbit,
      g_mine: () => f.mined,
      g_explore: () => this.world.landmarks.discoveredCount >= 3,
      g_stew: () => f.stew,
    };
    let changed = false;
    while (this.goal < GOALS.length - 1 && done[GOALS[this.goal]]()) { this.goal++; changed = true; }
    if (changed) { this.ui.setGoal(this.goalText(), true); this.audio.play('chime'); }
    else if (GOALS[this.goal] === 'g_chop') { const ax = inv.toolSlot('axe') >= 0; if (ax !== this._hadAxe) { if (this._hadAxe !== undefined && !this._goalTxt) this.ui.setGoal(this.goalText(), true); this._hadAxe = ax; } }
    // once the island tutorial is done (or you have sailed away) the goal line follows your tracked quest
    const tq = this.quests && this.quests.trackedQuest();
    if (tq && (this.goal >= GOALS.length - 1 || this.loc !== 'home')) {
      const txt = this.quests.summary(tq);
      if (txt !== this._goalTxt) { this._goalTxt = txt; this.ui.setGoal(txt); }
    } else if (this._goalTxt) { this._goalTxt = null; this.ui.setGoal(this.goalText()); }
  }

  // pointer cursor when hovering something interactive (desktop)
  hoverCursor(dt) {
    if (this.input.touchMode || !this.input.hover) return;
    this.hoverT -= dt;
    if (this.hoverT > 0) return;
    this.hoverT = 0.12;
    const h = this.input.hover;
    const tg = this.pickTargetAt(h.x, h.y);
    const cur = tg ? 'pointer' : '';
    if (cur !== this._cursor) { this._cursor = cur; this.input.surface.style.cursor = cur; }
  }
}
