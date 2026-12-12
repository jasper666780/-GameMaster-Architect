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
import { Campfire, House, Placer, houseModelGroup, HOUSE_W, HOUSE_D, FIRE_MAX_WOOD } from './buildings.js';
import { Inventory, ITEMS, RECIPES } from './inventory.js';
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
const GOALS = ['g_chop', 'g_pick', 'g_stone', 'g_shovel', 'g_dig', 'g_fire', 'g_iron', 'g_house', 'g_tame', 'g_done'];
const KEYS_FOR_ACTIONS = ['E', 'F', 'G', 'R'];

const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
const wait = ms => new Promise(r => setTimeout(r, ms));
const round3 = v => Math.round(v * 1000) / 1000;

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
    this.fireLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff8a3a, 0, 13, 1.6); this.scene.add(l); return l; });
    this.houseLight = new THREE.PointLight(0xffc47a, 0, 9, 1.4);
    this.scene.add(this.houseLight);
    ui.setLoading(0.72);
    await nextFrame();
    renderIcons(this.renderer);
    shootObject(this.renderer, houseModelGroup(3), 'house', [1, 0.85, 1.25], 0.55);
    ui.setMap(w.terrain.buildMapCanvas(256));
    ui.buildHotbar();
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
    ui.showTitle(Save.info());
    ui.hideLoading();
    this.last = performance.now();
    requestAnimationFrame(this.loop);
    // optional cloud save (artifact storage) – never blocks the game
    Save.initCloud().then(res => { if (res === 'pulled' && this.state === 'title') ui.showTitle(Save.info()); }).catch(() => {});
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
  resetWorld() {
    for (const f of this.fires) this.removeFire(f);
    this.fires = [];
    if (this.house) { this.house.dispose(); this.house = null; }
    this.world.vegetation.restoreArea(this.clearedVeg);
    this.clearedVeg = [];
    const res = this.world.resources;
    for (const f of res.fallers) res.group.remove(f.mesh);
    res.fallers = [];
    res.restore(JSON.parse(JSON.stringify(this.defaultRes)));
    this.drops.restore([]);
    this.animals.restore({ list: [] });
    this.animals.nightSpawned = false;
    this.pending = null; this.auto = null; this.autoMove = null;
    this.placeCancel();
    this.starveT = 0; this.regenT = 0; this.invuln = 0;
    this.autosaveT = AUTOSAVE_SECONDS;
  }

  async newGame() {
    this.audio.unlock();
    this.ui.closeModal();
    this.ui.hideTitle();
    this.state = 'starting';
    await this.ui.fade(true, 400);
    this.resetWorld();
    Save.clear();
    this.animals.populate();
    this.inv.restore([{ id: 'axe', count: 1, dur: ITEMS.axe.dur }]);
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
    this.ui.showHUD(true);
    this.ui.hud.classList.add('cine');
    this.ui.setGoal('');
    this.ui.setActions([]);
    this.state = 'playing';
    this.paused = false;
    this.ui.fade(false, 1600);
  }

  async continueGame() {
    this.audio.unlock();
    const d = Save.read();
    if (!d) { this.newGame(); return; }
    this.ui.closeModal();
    this.ui.hideTitle();
    this.state = 'starting';
    await this.ui.fade(true, 400);
    this.applySave(d);
    this.ui.showHUD(true);
    this.ui.hud.classList.remove('cine');
    this.state = 'playing';
    this.paused = false;
    this.ui.setGoal(t(GOALS[this.goal]));
    this.ui.fade(false, 900);
    this.toast('loaded', null, 'good');
  }

  async loadGame() {
    const d = Save.read();
    if (!d) { this.toast('noSave'); return; }
    await this.ui.fade(true, 350);
    this.applySave(d);
    this.ui.hud.classList.remove('cine');
    this.state = 'playing';
    this.ui.setGoal(t(GOALS[this.goal]));
    this.ui.fade(false, 700);
    this.toast('loaded', null, 'good');
  }

  quitToTitle() {
    this.placeCancel();
    this.state = 'title';
    this.ui.showHUD(false);
    this.ui.setActions([]);
    this.player.state = 'title';
    this.ui.showTitle(Save.info());
  }

  // ------------------------------------------------------------------ save / load
  serialize() {
    const p = this.player, sky = this.world.sky;
    return {
      player: { x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(3) },
      stats: { hp: this.stats.hp, hunger: this.stats.hunger, steps: this.stats.steps },
      inv: this.inv.serialize(),
      eq: this.equippedSlot(),
      sky: { hour: +sky.hour.toFixed(3), day: sky.day },
      fires: this.fires.map(f => [+f.x.toFixed(2), +f.z.toFixed(2), +f.fuel.toFixed(1)]),
      house: this.house ? { x: this.house.x, z: this.house.z, rot: this.house.rot, y: this.house.floorY, level: this.house.level } : null,
      res: this.world.resources.serialize(),
      drops: this.drops.serialize(),
      animals: this.animals.serialize(),
      goal: this.goal,
      flags: this.flags,
    };
  }

  saveGame(manual, silent = false) {
    if (!this.player || this.player.state === 'wake') return false;
    if (this.state !== 'playing' && this.state !== 'sleeping' && this.state !== 'title') return false;
    const ok = Save.write(this.serialize());
    if (!silent) {
      if (!Save.available && !this._warnedSave) { this._warnedSave = true; this.toast('saveFail', null, 'bad'); }
      else if (manual) this.toast('saved', null, 'good');
    }
    this.autosaveT = AUTOSAVE_SECONDS;
    return ok;
  }
  saveInfo() { return Save.info(); }

  applySave(d) {
    this.resetWorld();
    const w = this.world;
    w.resources.restore(d.res);
    for (const [x, z, fuel] of d.fires || []) this.addFire(x, z, fuel);
    if (d.house) {
      this.house = new House(this.scene, w.colliders, d.house.x, d.house.z, d.house.rot, d.house.y, clamp(d.house.level | 0, 1, 5));
      this.applyHouseFootprint();
    }
    this.drops.restore(d.drops);
    this.animals.restore(d.animals || {});
    this.inv.restore(d.inv);
    this.eqRef = null;
    if (d.eq >= 0 && this.inv.slots[d.eq] && ITEMS[this.inv.slots[d.eq].id].tool) this.equip(d.eq); else this.equip(-1);
    this.updateMaxHp();
    this.stats.hp = clamp(+d.stats?.hp || this.stats.maxHp, 0.25, this.stats.maxHp);
    this.stats.hunger = clamp(Number(d.stats?.hunger ?? HUNGER_MAX) || 0, 0, HUNGER_MAX);
    this.stats.steps = d.stats?.steps | 0;
    const sky = w.sky;
    sky.hour = clamp(+d.sky?.hour || 8, 0, 23.99);
    sky.day = Math.max(1, d.sky?.day | 0);
    this.goal = clamp(d.goal | 0, 0, GOALS.length - 1);
    this.flags = d.flags || {};
    const p = d.player || this.spawnPoint;
    let x = +p.x, z = +p.z;
    if (!isFinite(x) || !isFinite(z) || w.getHeight(x, z) < -0.8) { x = this.spawnPoint.x; z = this.spawnPoint.z; }
    this.player.spawnAt(x, z, +p.yaw || this.inlandYaw);
    if (this.house && this.house.onFootprint(x, z)) this.player.pos.y = this.house.floorY + 0.14;
    this.player.state = 'play';
    this.player.anim.setFull(null);
    this.cam.snapBehind(this.player.yaw);
    this.cam.pitch = 0.32; this.cam.dist = this.cam.targetDist = 7;
    this.cam.smoothTarget.set(0, 0, 0);
    this.prevNight = sky.isNight;
    if (sky.isNight) this.animals.setNight(true, sky.day);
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
    if (this.state === 'playing' && !this.ui.hud.classList.contains('cine')) this.ui.setGoal(t(GOALS[this.goal]));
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
  dropItem(id, x, y, z, count = 1) { return this.drops.spawn(id, x, y, z, { count }); }
  dist(x, z) { return Math.hypot(x - this.player.pos.x, z - this.player.pos.z); }
  updateMaxHp() {
    const lvl = this.house ? this.house.level : 1;
    this.stats.maxHp = BASE_HP + 0.5 * (lvl - 1);
    this.stats.hp = Math.min(this.stats.hp, this.stats.maxHp);
    this.ui.dirty = true;
  }

  // ------------------------------------------------------------------ inventory & equipment
  onInventoryChange() {
    if (this.eqRef && !this.inv.slots.includes(this.eqRef)) { this.eqRef = null; if (this.player) this.player.setTool(null); }
    if (this.ui) this.ui.refreshHotbar();
    this.goalT = Math.min(this.goalT, 0.1);
  }
  equippedSlot() { return this.eqRef ? this.inv.slots.indexOf(this.eqRef) : -1; }
  equip(i) {
    const s = i >= 0 ? this.inv.slots[i] : null;
    this.eqRef = s && ITEMS[s.id].tool ? s : null;
    if (this.player) this.player.setTool(this.eqRef ? ITEMS[this.eqRef.id].tool : null);
    this.ui.refreshHotbar();
  }
  // durability -1 on a tool (by reference); toast if it broke
  wearTool(ref) {
    if (!ref) return;
    const i = this.inv.slots.indexOf(ref);
    if (i < 0) return;
    const id = ref.id;
    if (this.inv.wear(i)) { this.toast('broke', { x: t(id) }, 'bad'); this.audio.play('stone'); this.fx.burst('wood', { x: this.player.pos.x, y: this.player.pos.y + 1.2, z: this.player.pos.z }, 8); }
  }
  // give items, overflow is dropped at the player's feet
  give(id, n, at) {
    const left = this.inv.add(id, n);
    const got = n - left;
    const P = this.player.pos;
    if (got > 0) {
      const a = at || P;
      this.ui.floatText(`+${got} ${t(id)}`, a.x, (a.y ?? P.y) + 1.4, a.z, '#fff3b0');
      this.audio.play('pickup');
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
    if (def.food) this.eat(i);
    else if (def.tool) {
      this.equip(this.equippedSlot() === i ? -1 : i);
      this.audio.play('click');
    } else this.ui.toast(t(s.id) + ' — ' + t('d_' + s.id));
  }

  eat(i) {
    const s = this.inv.slots[i];
    if (!s) return;
    const food = ITEMS[s.id].food;
    const st = this.stats;
    if (st.hunger >= HUNGER_MAX && !(food.hp > 0 && st.hp < st.maxHp)) { this.toast('fullHunger'); return; }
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
    this.ui.floatText(`+${food.hunger}`, P.x, P.y + 1.9, P.z, '#ffc98a');
    if (food.hp > 0) st.hp = Math.min(st.maxHp, st.hp + food.hp);
    if (food.hp < 0) {
      this.toast('rawHurts', null, 'bad');
      this.ui.hurtFlash();
      this.audio.play('hurt');
      st.hp = Math.max(0, round3(st.hp + food.hp));
      this.ui.floatText(`${food.hp} ♥`, P.x, P.y + 2.2, P.z, '#ff6b6b');
      if (st.hp <= 0) this.die();
    } else this.toast('ate', { x: t(id) });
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
  craftStatus(id) {
    const r = RECIPES.find(x => x.id === id);
    if (!r) return { ok: false, reason: '' };
    if (id === 'house' && this.house) return { ok: false, reason: t('oneHouse') };
    if (id === 'houseUp') {
      if (!this.house) return { ok: false, reason: t('needHouse') };
      if (this.house.level >= 5) return { ok: false, reason: t('maxLevel') };
      if (this.dist(this.house.x, this.house.z) > 9) return { ok: false, reason: t('nearHouse') };
    }
    if (!this.inv.has(r.cost)) return { ok: false, reason: t('notEnough') };
    if (r.kind === 'item' && this.inv.room(id) < 1) {
      // paying might free a slot
      const sim = new Inventory(); sim.slots = this.inv.serialize(); sim.pay(r.cost);
      if (sim.room(id) < 1) return { ok: false, reason: t('backpackFull') };
    }
    if (this.player.state !== 'play') return { ok: false, reason: t('notEnough') };
    return { ok: true };
  }

  craft(id) {
    const st = this.craftStatus(id);
    if (!st.ok) { this.audio.play('error'); this.ui.toast(st.reason, 'bad'); return; }
    const r = RECIPES.find(x => x.id === id);
    if (r.kind === 'item') {
      this.inv.pay(r.cost);
      this.inv.add(id, 1);
      this.audio.play('craft');
      this.toast('crafted', { x: t(id) }, 'good');
      const P = this.player.pos;
      this.fx.burst('sparkle', { x: P.x, y: P.y + 1, z: P.z }, 14);
      if (!this.player.anim.busy) this.player.anim.play('build');
      if (id === 'shovel') this.flags.shovel = true;
      // auto-equip a new weapon if the hands are empty / holding a lesser tool
      const i = this.inv.slots.findIndex(s => s && s.id === id && s.dur === ITEMS[id].dur);
      if (id === 'sword' || !this.eqRef) this.equip(i);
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
    this.placeCancel();
    this.saveGame(false, true);
  }

  addFire(x, z, fuel) {
    const y = this.world.getHeight(x, z);
    const f = new Campfire(this.scene, x, y, z, fuel);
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
      else if ((code === 'KeyC' && ui.modal === 'craft') || ((code === 'KeyB' || code === 'KeyI' || code === 'Tab') && ui.modal === 'bag') || (code === 'KeyM' && ui.modal === 'bigmap')) ui.closeModal();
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
    const objs = [this.drops.group, this.animals.group, ...res.palmMeshes, res.pileMesh, res.pebbleMesh, res.carrotMesh, ...this.fires.map(f => f.group), this.world.terrainMesh];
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
    return best;
  }
  targetFromObject(o, instanceId) {
    const res = this.world.resources;
    let n = o;
    while (n) {
      if (n.userData.drop) return { kind: 'drop', obj: n.userData.drop };
      if (n.userData.animal) { const a = n.userData.animal; return a.dead || a.hidden ? null : { kind: 'animal', obj: a }; }
      n = n.parent;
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
  targetPos(tg) { const o = tg.obj; return tg.kind === 'animal' ? o.pos : o; }
  targetRange(tg) {
    switch (tg.kind) {
      case 'drop': case 'pebble': case 'carrot': return 1.7;
      case 'palm': return 1.75;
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
      default: return true;
    }
  }

  onTap(e) {
    if (this.state !== 'playing' || this.player.state !== 'play' || this.placing) return;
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
        if (o.burning && this.inv.count('raw_meat') > 0) this.cook(o); else this.addWood(o);
        break;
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
      case 'attack': this.finishAttack(p); break;
      case 'tame': this.finishTame(p.animal); break;
      case 'feed': this.finishFeed(p.animal); break;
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
      if (got > 0) { this.ui.floatText(`+${got} ${t(o.id)}`, o.x, o.y + 1.2, o.z, '#fff3b0'); this.audio.play('pickup'); this.flags.picked = true; }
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
    if (this.startAction('chop', { type: 'chop', palm, ref: this.inv.slots[slot] })) this.audio.play('swing');
  }
  finishChop(p) {
    const palm = p.palm;
    if (palm.state !== 'alive' || this.dist(palm.x, palm.z) > 2.6) return;
    const r = this.world.resources.hitPalm(palm, this.player.pos.x, this.player.pos.z);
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
    for (const d of [1.6, 3.0, 4.4]) { const q = spot(d); this.drops.spawn('wood', q.x, w.getHeight(q.x, q.z) + 0.6, q.z, { vy: 2, vx: (Math.random() - 0.5), vz: (Math.random() - 0.5) }); }
    const c = spot(6.3);
    this.drops.spawn('coconut', c.x, w.getHeight(c.x, c.z) + 0.8, c.z, { vy: 3, vx: sx, vz: sz });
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
    this.give('stone', 2, { x: pile.x, y: pile.y, z: pile.z });
    if (Math.random() < IRON_CHANCE || pile.sinceIron >= IRON_PITY) {
      pile.sinceIron = 0;
      this.give('iron', 1, { x: pile.x, y: pile.y + 0.4, z: pile.z });
      this.toast('foundIron', null, 'good');
      this.audio.play('chime');
    }
    this.flags.dug = true;
    this.wearTool(p.ref);
  }

  bestWeapon() {
    const eq = this.eqRef;
    if (eq && (eq.id === 'sword' || eq.id === 'axe')) return { ref: eq, tool: eq.id };
    for (const id of ['sword', 'axe']) { const i = this.inv.toolSlot(id); if (i >= 0) return { ref: this.inv.slots[i], tool: id }; }
    return { ref: null, tool: null };
  }
  attack(a) {
    if (this.player.anim.busy || a.dead) return;
    const w = this.bestWeapon();
    if (w.ref) { const i = this.inv.slots.indexOf(w.ref); if (i !== this.equippedSlot()) this.equip(i); }
    this.faceToward(a.pos.x, a.pos.z);
    const anim = w.tool === 'sword' ? 'slash' : w.tool === 'axe' ? 'chop' : 'punch';
    if (this.startAction(anim, { type: 'attack', animal: a, ...w })) this.audio.play('swing');
  }
  finishAttack(p) {
    const a = p.animal;
    if (a.dead || a.hidden) return;
    if (this.dist(a.pos.x, a.pos.z) > a.def.radius + 2.2) return; // missed
    const dmg = damageFor(p.tool, a.species);
    a.takeDamage(dmg, this.player.pos);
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
    const n = this.inv.count('raw_meat');
    if (!n || !f.burning) return;
    this.inv.remove('raw_meat', n);
    this.give('cooked_meat', n, { x: f.x, y: f.y, z: f.z });
    this.faceToward(f.x, f.z);
    if (!this.player.anim.busy) this.player.anim.play('feed');
    this.audio.play('cook', { at: f });
    this.fx.burst('smoke', { x: f.x, y: f.y + 0.8, z: f.z, color: 0xdddddd });
    this.fx.burst('sparkle', { x: f.x, y: f.y + 0.6, z: f.z }, 8);
    this.toast('cooked', { n }, 'good');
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
    this.stats.hp = this.stats.maxHp;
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

  // ------------------------------------------------------------------ damage, death, respawn
  damagePlayer(amount, src) {
    if (this.state !== 'playing' || this.player.state !== 'play') return;
    if (src !== 'starve' && this.invuln > 0) return;
    const st = this.stats;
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
    setTimeout(() => this.ui.showDeath(() => this.respawn()), 1700);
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
      if (n) { this.toast('nightFalls', null, 'bad'); this.audio.play('howl'); }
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
    const evs = player.update(dt, src, this.cam, { inlandYaw: this.inlandYaw, jump: this.jumpQueued, hungerSlow: this.stats.hunger < 2, floorAt: this.floorAtFn });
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
    this.cam.update(dt, focus, { distOverride, blocker });

    // survival
    if (this.state === 'playing' && player.state === 'play') this.survival(dt);

    // world systems
    this.animals.update(dt);
    this.drops.update(dt, w.colliders);
    for (const f of this.fires) {
      if (f.update(dt, this.fx) && this.dist(f.x, f.z) < 30) this.toast('fireOut', null, 'bad');
    }
    if (this.house) {
      this.house.update(dt, this.fx);
      this.house.setRoofVisible(!this.inside);
    }
    this.fx.update(dt, this.camera);
    w.update(dt, this.camera, P, this.elapsed, this.events);
    for (const ev of this.events) {
      if (ev.type === 'palmLanded') this.onPalmLanded(ev.palm, ev.dir);
    }
    this.events.length = 0;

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
    this.audio.update(dt, { listener: P, night: sky.state.night, nearFire, seaDist: w.terrain.getInland(P.x, P.z) * 55 });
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
        const st = this.stats;
        st.steps++;
        if (st.steps >= STEPS_PER_HUNGER) {
          st.steps = 0;
          st.hunger = Math.max(0, st.hunger - 1);
          this.ui.dirty = true;
          if (st.hunger === 0) this.toast('starving', null, 'bad');
          else if (st.hunger === 2) this.toast('starving', null, 'bad');
        }
        const zone = this.world.terrain.zone(P.x, P.z);
        this.audio.play(this.player.wading ? 'stepWater' : this.inside ? 'step' : zone === 'grass' ? 'stepGrass' : 'step', { vol: this.player.speed > 5 ? 1.2 : 0.9 });
        if (this.player.wading && Math.random() < 0.5) this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 4);
        else if (zone === 'beach' && this.player.speed > 5 && Math.random() < 0.5) this.fx.burst('dust', { x: P.x, y: P.y, z: P.z, spread: 0.4, scale: 0.4, color: 0xf3e6c4 }, 2);
        break;
      }
      case 'jump': this.audio.play('jump'); break;
      case 'landed': this.audio.play('land'); this.fx.burst('dust', { x: P.x, y: P.y, z: P.z, spread: 0.6, scale: 0.5, color: 0xf3e6c4 }, this.player.wading ? 0 : 6); if (this.player.wading) this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 10); break;
      case 'deepWater': this.toast('tooDeep'); this.audio.play('splash'); this.fx.burst('splash', { x: P.x, y: 0.05, z: P.z }, 8); break;
      case 'hit': this.resolvePending(); break;
      case 'wakeDone':
        this.ui.hud.classList.remove('cine');
        this.ui.setGoal(t(GOALS[this.goal]), true);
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
    if (st.hunger >= REGEN_MIN_HUNGER && st.hp < st.maxHp) {
      this.regenT += dt;
      if (this.regenT >= REGEN_INTERVAL) { this.regenT = 0; st.hp = Math.min(st.maxHp, st.hp + 0.25); this.ui.dirty = true; }
    } else this.regenT = 0;
  }

  updateLights(dt) {
    const P = this.player.pos, night = this.world.sky.state.night;
    const burning = this.fires.filter(f => f.burning).sort((a, b) => this.dist(a.x, a.z) - this.dist(b.x, b.z));
    this.fireLights.forEach((l, i) => {
      const f = burning[i];
      if (!f || this.dist(f.x, f.z) > 60) { l.intensity = 0; return; }
      const flick = 1 + Math.sin(this.elapsed * 13 + i) * 0.08 + Math.sin(this.elapsed * 29 + i * 2) * 0.05;
      const fuelK = clamp(f.fuel / 40, 0.45, 1);
      l.position.set(f.x, f.y + 1.1, f.z);
      l.intensity = (4 + 22 * night) * flick * fuelK;
    });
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
    if (this.state !== 'playing' || player.state !== 'play' || this.placing) { this.actionList = []; this.ui.setActions([]); return; }
    const P = player.pos, inv = this.inv, res = this.world.resources;
    const add = (id, label, opts) => { list.push({ id, label, ...opts }); this.actionMap.set(id, opts); };

    // nearest pickable thing
    let pick = null, pd = 1.8;
    const dr = this.drops.nearest(P.x, P.z, 1.9);
    if (dr) { pick = { kind: 'drop', obj: dr }; pd = this.dist(dr.x, dr.z); }
    for (const p of res.pebbles) { if (!p.active) continue; const d = this.dist(p.x, p.z); if (d < pd) { pd = d; pick = { kind: 'pebble', obj: p }; } }
    for (const c of res.carrots) { if (!c.active) continue; const d = this.dist(c.x, c.z); if (d < pd) { pd = d; pick = { kind: 'carrot', obj: c }; } }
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
        add('attack', `${t('attack')} ${t('dog')}`, { img: this.weaponIcon(), run: () => this.attack(an) });
      } else if (an.species === 'dog') {
        if (an.hp < an.maxHp) add('heal', t('healDog'), { img: ICONS.cooked_meat, off: cooked < 1, offMsg: 'needCooked', run: () => this.healDog(an) });
      } else add('attack', `${t('attack')} ${t(an.species)}`, { img: this.weaponIcon(), run: () => this.attack(an) });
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
      if (fire.burning && inv.count('raw_meat') > 0) add('cook', t('cook'), { img: ICONS.raw_meat, run: () => this.cook(fire) });
      const fuel = fire.burning ? `${fire.wood}/${FIRE_MAX_WOOD}` : t('unlit');
      add('addWood', `${t('addWood')} (${fuel})`, { img: ICONS.wood, off: inv.count('wood') < 1, offMsg: 'notEnough', run: () => this.addWood(fire) });
    }
    // palm / stone pile
    let palm = null, pdist = 1.8;
    for (const p of res.palms) { if (p.state !== 'alive') continue; const d = this.dist(p.x, p.z); if (d < pdist) { pdist = d; palm = p; } }
    if (palm) add('chop', t('chop'), { img: ICONS.axe, off: inv.toolSlot('axe') < 0, offMsg: 'needAxe', run: () => this.chop(palm) });
    let pile = null, pld = 2.3;
    for (const p of res.piles) { const d = this.dist(p.x, p.z); if (d < pld) { pld = d; pile = p; } }
    if (pile) add('dig', t('dig'), { img: ICONS.shovel, off: inv.toolSlot('shovel') < 0, offMsg: 'needShovel', run: () => this.dig(pile) });
    // house
    const h = this.house;
    if (h) {
      if (this.inside) add('sleep', t('sleep'), { glyph: GLYPH.bed, off: !this.world.sky.isNight, offMsg: 'notNight', run: () => this.sleep() });
      if (h.level < 5 && (this.inside || this.dist(h.x, h.z) < 6.5)) {
        const ok = this.craftStatus('houseUp').ok;
        add('upgrade', `${t('upgrade')} → ${t('level', { n: h.level + 1 })}`, { glyph: GLYPH.up, off: !ok, offMsg: 'notEnough', run: () => this.craft('houseUp') });
      }
    }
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
    if (!a || this.state !== 'playing' || this.player.state !== 'play') return;
    if (a.off) { this.audio.play('error'); if (a.offMsg) this.toast(a.offMsg, null, 'bad'); return; }
    this.cancelAuto();
    a.run();
  }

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
    };
    let changed = false;
    while (this.goal < GOALS.length - 1 && done[GOALS[this.goal]]()) { this.goal++; changed = true; }
    if (changed) { this.ui.setGoal(t(GOALS[this.goal]), true); this.audio.play('chime'); }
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
