// The Tide-keepers' puzzles, the three keys, the Gate and the ending.
//  - Verdant Isle shrine: four rune stones must face the right way (the riddle
//    on the basin says how). Reward: ancient treasure and research notes.
//  - Sunscorch temple: the sundial door opens at noon and gives the Sun Key.
//  - Frostfang moon shrine: pour water into the basin at night; the moon's
//    reflection gives the Moon Key.
//  - Isle of Echoes observatory: three star dials. Solving them marks the
//    drowned shrine (with the Tide Key) on the map.
//  - The Gate: set the three keys (and any boss cores: each one weakens the
//    Guardian) into its sockets, open it, defeat the Guardian and restore the
//    Heart. The story ends, the storms calm down, and the game carries on.
import * as THREE from 'three';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { ITEMS } from './inventory.js';
import { LOCATIONS } from '../world/biomes.js';

export const KEYS = ['sun_key', 'moon_key', 'tide_key'];
export const CORES = ['venom_core', 'sand_core', 'frost_core', 'magma_core'];
const SOCKETS = ['venom_core', 'sun_key', 'sand_core', 'moon_key', 'frost_core', 'tide_key', 'magma_core'];
const ITEM_COL = { sun_key: 0xffc040, moon_key: 0xc8d8ff, tide_key: 0x40c0e0, magma_core: 0xff5a1a, frost_core: 0x9fe8ff, venom_core: 0x7ad83a, sand_core: 0xf0c060 };
// rune stones: north, east, south, west (north is -z on the map)
const DIRS = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]];
const RUNES = ['sun', 'moon', 'star', 'wave'];
const RUNE_COL = { sun: 0xffc040, moon: 0xc8d8ff, star: 0xfff6a0, wave: 0x40c0e0 };
const RUNE_SOLUTION = ['star', 'sun', 'wave', 'moon'];
const STARS = ['turtle', 'whale', 'ship', 'gull', 'shark', 'crab', 'fish', 'crown'];
const STAR_SOLUTION = ['turtle', 'whale', 'ship'];
const PUZZLES = { jg_obelisks: 'jg_shrine', ds_sun: 'ds_temple', fr_moon: 'fr_shrine', an_stars: 'an_observatory' };
const REWARDS = {
  jg_obelisks: { relic: 1, ancient_coin: 6, crystal: 2 },
  an_stars: { ancient_coin: 8, crystal: 2 },
};
const BOSS_SITES = { alpha_panther: 'jungle', matriarch: 'swamp', scorpion_king: 'desert', frost_bear: 'frozen', magma_golem: 'volcanic', guardian: 'ancient' };
const isNight = h => h >= 20 || h < 4.5;
const isNoon = h => h >= 11 && h < 13;

const glowMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a8878, roughness: 0.9, flatShading: true });

export class Ancients {
  constructor(game) {
    this.game = game;
    this.key = 'anc';
    this.name = 'ancients';
    this.group = new THREE.Group(); this.group.name = 'ancients';
    game.scene.add(this.group);
    this.reset();
  }
  reset() {
    this.solved = {};          // puzzle id -> day
    this.runes = [2, 3, 1, 0];  // indices into RUNES (not solved)
    this.stars = [3, 0, 5];     // indices into STARS
    this.sockets = {};          // item id -> 1
    this.gateOpen = false;
    this.restored = false;
    this.filled = false;
    this.sites = {};
    this.stones = [];
    this.marks = [];
  }
  newGame() { this.reset(); this.clearWorld(); }
  serialize() { return { s: this.solved, r: this.runes, st: this.stars, k: this.sockets, o: this.gateOpen ? 1 : 0, h: this.restored ? 1 : 0, f: this.filled ? 1 : 0 }; }
  restore(d) {
    this.reset();
    if (!d) return;
    this.solved = d.s || {};
    if (Array.isArray(d.r) && d.r.length === 4) this.runes = d.r.map(v => (v | 0) % RUNES.length);
    if (Array.isArray(d.st) && d.st.length === 3) this.stars = d.st.map(v => (v | 0) % STARS.length);
    this.sockets = d.k || {};
    this.gateOpen = !!d.o; this.restored = !!d.h; this.filled = !!d.f;
  }
  afterLoad() { this.onWorld(this.game.world); }

  // ---------------------------------------------------------------- counts (also used by the story quests)
  coresPlaced() { return CORES.filter(c => this.sockets[c]).length; }
  keysPlaced() { return KEYS.filter(k => this.sockets[k]).length; }
  // in the backpack or in the boat's hold
  owned(id) {
    const g = this.game, b = g.sailing && g.sailing.boat;
    return g.inv.count(id) + (b && b.hold ? b.hold.reduce((n, q) => n + (q && q.id === id ? q.count : 0), 0) : 0);
  }
  keysOwned() { return KEYS.filter(k => this.sockets[k] || this.owned(k) > 0).length; }
  coresOwned() { return CORES.filter(c => this.sockets[c] || this.owned(c) > 0).length; }
  flagValue(f) {
    const g = this.game;
    switch (f) {
      case 'keys': return this.keysOwned();
      case 'cores': return this.coresOwned();
      case 'puzzles': return Object.keys(this.solved).length;
      case 'gateOpen': return this.gateOpen ? 1 : 0;
      case 'heart': return this.restored ? 1 : 0;
      case 'guardian': return g.bosses && g.bosses.isDefeated('guardian') ? 1 : 0;
      case 'bosses': return g.bosses ? g.bosses.count : 0;
      case 'wardens': return g.bosses ? Object.keys(g.bosses.defeated).filter(id => id !== 'guardian').length : 0;
      case 'journals': return g.story ? Object.keys(g.story.read).length : 0;
      case 'pier': return g.dockRepaired ? 1 : 0;
      case 'visitedCity': return g.locStates && g.locStates.city ? 1 : 0;
      case 'islands': return Object.keys(LOCATIONS).filter(l => l !== 'home' && l !== 'city' && g.locStates && g.locStates[l]).length;
      default: return null;
    }
  }
  // after the Heart is restored the sea is kinder
  mul(k) { return this.restored && k === 'hull' ? 0.6 : this.restored && k === 'voyage' ? 0.9 : 1; }
  add(k) { return this.restored && k === 'stormTier' ? 1 : 0; }

  // ---------------------------------------------------------------- the world
  clearWorld() { for (const o of [...this.group.children]) o.removeFromParent(); this.stones = []; this.marks = []; this.sites = {}; this.portal = null; }
  site(id) { return this.sites[id] || null; }
  onWorld(w) {
    this.clearWorld();
    if (!w || !w.landmarks) return;
    const g = this.game;
    for (const L of w.landmarks.list) {
      if (L.puzzle) this.sites[L.puzzle] = L;
      if (L.type === 'gate') this.sites.gate = L;
    }
    const sh = this.sites.jg_obelisks;
    if (sh) {
      DIRS.forEach(([d, dx, dz], i) => {
        const x = sh.x + dx * 3.6, z = sh.z + dz * 3.6, y = w.getHeight(x, z);
        const o = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.7, 5), stoneMat);
        o.position.set(x, y + 0.85, z); o.castShadow = true;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat(RUNE_COL[RUNES[this.runes[i]]]));
        gem.position.set(x, y + 1.95, z);
        this.group.add(o, gem);
        w.colliders.addCircle(x, z, 0.45, { type: 'prop' });
        this.stones.push({ dir: d, i, x, z, gem });
      });
    }
    for (const [pid, L] of Object.entries(this.sites)) if (this.solved[pid]) this.markSolved(L);
    this.paintGate();
  }
  markSolved(L) {
    const w = this.game.world;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), glowMat(0xffd34a));
    m.position.set(L.x, w.getHeight(L.x, L.z) + 3.2, L.z);
    this.group.add(m); this.marks.push(m);
  }
  paintGate() {
    const w = this.game.world, L = this.sites.gate;
    const so = w.landmarks && w.landmarks.gateSockets;
    if (!L || !so) return;
    SOCKETS.forEach((id, i) => { if (so[i]) so[i].material.color.setHex(this.restored ? 0xffffff : this.sockets[id] ? ITEM_COL[id] : 0x444a50); });
    if (this.gateOpen && !this.portal) {
      const y = w.getHeight(L.x, L.z);
      this.portal = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6.8), new THREE.MeshBasicMaterial({ color: this.restored ? 0xffe9a0 : 0x7ff0ff, transparent: true, opacity: 0.55, toneMapped: false, side: THREE.DoubleSide }));
      this.portal.position.set(L.x, y + 3.6, L.z - 5.7);
      this.group.add(this.portal);
    }
    if (this.portal) this.portal.material.color.setHex(this.restored ? 0xffe9a0 : 0x7ff0ff);
  }
  update(dt) {
    this.t = (this.t || 0) + dt;
    for (const m of this.marks) m.rotation.y += dt * 1.2;
    if (this.portal) this.portal.material.opacity = 0.45 + Math.sin(this.t * 2) * 0.12;
  }

  // ---------------------------------------------------------------- actions near the sites
  near(L, x, z, r) { const P = this.game.player.pos; return L && Math.hypot(P.x - (L.x + x), P.z - (L.z + z)) < r; }
  actions(add, P, mode) {
    if (mode !== 'land') return;
    const g = this.game;
    const sh = this.sites.jg_obelisks;
    if (sh) {
      for (const s of this.stones) if (Math.hypot(P.x - s.x, P.z - s.z) < 1.9 && !this.solved.jg_obelisks) {
        add('turnRune', t('turnRune', { d: t('dir_' + s.dir), x: t('rune_' + RUNES[this.runes[s.i]]) }), { glyph: GLYPH.search, run: () => this.turnRune(s.i, 1) });
      }
      if (this.near(sh, 0, 0, 2.6)) add('readRunes', t('readRunes'), { glyph: GLYPH.search, run: () => this.openRunes() });
    }
    const sun = this.sites.ds_sun;
    if (sun && this.near(sun, 0, 2.6, 3.4)) add('sundial', t('sundial'), { glyph: GLYPH.sun, run: () => this.openSundial() });
    const moon = this.sites.fr_moon;
    if (moon && this.near(moon, 0, 0, 2.6)) add('moonBasin', t('moonBasin'), { glyph: GLYPH.search, run: () => this.openMoon() });
    const st = this.sites.an_stars;
    if (st && this.near(st, 0, 2.6, 3.2)) add('starDials', t('starDials'), { glyph: GLYPH.search, run: () => this.openStars() });
    const gate = this.sites.gate;
    if (gate && this.near(gate, 0, -3.6, 5.5)) {
      if (this.gateOpen && !this.restored && g.inv.count('heart_core') > 0) add('restoreHeart', t('restoreHeart'), { img: ICONS.heart_core, run: () => this.restoreHeart() });
      else add('gate', t('examineGate'), { glyph: GLYPH.search, run: () => this.openGate() });
    }
  }

  // ---------------------------------------------------------------- jungle rune stones
  turnRune(i, d) {
    if (this.solved.jg_obelisks) return;
    const g = this.game;
    this.runes[i] = (this.runes[i] + d + RUNES.length) % RUNES.length;
    const s = this.stones[i];
    if (s) { s.gem.material.color.setHex(RUNE_COL[RUNES[this.runes[i]]]); g.fx.burst('dust', { x: s.x, y: s.gem.position.y - 1, z: s.z, color: 0x9a9888 }, 6); }
    g.audio.play('stone');
    g.ui.dirty = true;
    this.checkRunes();
  }
  checkRunes() {
    if (this.solved.jg_obelisks || !RUNE_SOLUTION.every((r, i) => RUNES[this.runes[i]] === r)) return false;
    this.solve('jg_obelisks');
    return true;
  }
  openRunes() {
    const g = this.game, ui = g.ui;
    const m = ui.openModal('runes', ui.head(t('lm_jg_shrine')) + '<div class="pz"></div>', true);
    const render = () => {
      const done = !!this.solved.jg_obelisks;
      m.querySelector('.pz').innerHTML = `<p class="riddle">${esc(t('runeRiddle'))}</p>
        <div class="dials">${DIRS.map(([d], i) => `<div class="dial"><small>${esc(t('dir_' + d))}</small>
          <div class="dv"><button class="btn small alt" data-r="${i}" data-d="-1" ${done ? 'disabled' : ''}>◀</button>
          <b style="color:#${RUNE_COL[RUNES[this.runes[i]]].toString(16).padStart(6, '0')}">${esc(t('rune_' + RUNES[this.runes[i]]))}</b>
          <button class="btn small alt" data-r="${i}" data-d="1" ${done ? 'disabled' : ''}>▶</button></div></div>`).join('')}</div>
        <p class="muted">${esc(t(done ? 'puzzleSolved' : 'runeHint'))}</p>`;
      m.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { ui.click(); this.turnRune(+b.dataset.r, +b.dataset.d); render(); }));
    };
    render();
  }

  // ---------------------------------------------------------------- the sundial door
  openSundial() {
    const g = this.game, ui = g.ui, h = g.world.sky.hour;
    const done = !!this.solved.ds_sun;
    let body;
    if (done) body = `<p>${esc(t('sunDone'))}</p>`;
    else if (g.world.sky.isNight) body = `<p>${esc(t('sunNight'))}</p>`;
    else if (isNoon(h)) body = `<p>${esc(t('sunNoon'))}</p>`;
    else body = `<p>${esc(t('sunShadow', { x: t(h < 11 ? 'shadowWest' : 'shadowEast') }))}</p>`;
    const canWait = !done && !isNoon(h);
    const m = ui.openModal('sundial', ui.head(t('lm_ds_temple')) + `<div class="pz"><p class="riddle">${esc(t('sunRiddle'))}</p>${body}
      <div class="btnrow">${canWait ? `<button class="btn" data-wait>${esc(t('waitNoon'))}</button>` : ''}<button class="btn alt" data-close>${esc(t('close'))}</button></div></div>`, true);
    m.querySelector('[data-close]').addEventListener('click', () => { ui.click(); ui.closeModal(); });
    const w = m.querySelector('[data-wait]');
    if (w) w.addEventListener('click', () => { ui.click(); this.waitUntil(12); this.openSundial(); });
    if (!done && isNoon(h)) setTimeout(() => this.solve('ds_sun'), 600);
  }
  // let the hours pass (food and water are used up as usual)
  waitUntil(hour) {
    const g = this.game, h = g.world.sky.hour;
    const dh = ((hour - h) % 24 + 24) % 24;
    if (dh > 0.05) { g.timeSkip(dh); g.prevNight = !g.world.sky.isNight; g.checkNight && g.checkNight(); }
  }

  // ---------------------------------------------------------------- the moon basin
  openMoon() {
    const g = this.game, ui = g.ui, h = g.world.sky.hour;
    const done = !!this.solved.fr_moon;
    const filled = !!this.filled;
    let body, btn = '';
    if (done) body = t('moonDone');
    else if (!filled) { body = t('moonDry'); btn = `<button class="btn" data-pour ${g.inv.count('water') < 1 ? 'disabled' : ''}>${esc(t('pourWater'))}</button>`; }
    else if (isNight(h)) body = t('moonShine');
    else { body = t('moonWait'); btn = `<button class="btn" data-wait>${esc(t('waitMoon'))}</button>`; }
    const m = ui.openModal('moon', ui.head(t('lm_fr_shrine')) + `<div class="pz"><p class="riddle">${esc(t('moonRiddle'))}</p><p>${esc(body)}</p>
      ${!done && !filled && g.inv.count('water') < 1 ? `<p class="muted">${esc(t('needWater'))}</p>` : ''}
      <div class="btnrow">${btn}<button class="btn alt" data-close>${esc(t('close'))}</button></div></div>`, true);
    m.querySelector('[data-close]').addEventListener('click', () => { ui.click(); ui.closeModal(); });
    const p = m.querySelector('[data-pour]');
    if (p) p.addEventListener('click', () => { if (g.inv.count('water') < 1) return; g.inv.remove('water', 1); this.filled = true; g.audio.play('splash'); this.openMoon(); });
    const w = m.querySelector('[data-wait]');
    if (w) w.addEventListener('click', () => { ui.click(); this.waitUntil(21); this.openMoon(); });
    if (!done && filled && isNight(h)) setTimeout(() => this.solve('fr_moon'), 600);
  }

  // ---------------------------------------------------------------- the star dials
  openStars() {
    const g = this.game, ui = g.ui;
    const m = ui.openModal('stars', ui.head(t('lm_an_observatory')) + '<div class="pz"></div>', true);
    const render = () => {
      const done = !!this.solved.an_stars;
      m.querySelector('.pz').innerHTML = `<p class="riddle">${esc(t('starRiddle'))}</p>
        <div class="dials three">${this.stars.map((v, i) => `<div class="dial"><small>${i + 1}</small>
          <div class="dv"><button class="btn small alt" data-s="${i}" data-d="-1" ${done ? 'disabled' : ''}>◀</button>
          <b>${esc(t('cst_' + STARS[v]))}</b>
          <button class="btn small alt" data-s="${i}" data-d="1" ${done ? 'disabled' : ''}>▶</button></div></div>`).join('')}</div>
        <p class="muted">${esc(t(done ? 'starsDone' : 'starHint'))}</p>
        ${done ? '' : `<button class="btn" data-align style="width:100%">${esc(t('alignStars'))}</button>`}`;
      m.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { ui.click(); const i = +b.dataset.s; this.stars[i] = (this.stars[i] + +b.dataset.d + STARS.length) % STARS.length; render(); }));
      const al = m.querySelector('[data-align]');
      if (al) al.addEventListener('click', () => {
        if (STAR_SOLUTION.every((s, i) => STARS[this.stars[i]] === s)) { this.solve('an_stars'); render(); }
        else { g.audio.play('error'); g.toast('starsWrong', null, 'bad'); }
      });
    };
    render();
  }
  // the drowned shrine (with the Tide Key) once the stars point to it
  mapDots(dot) {
    const g = this.game;
    if (!this.solved.an_stars || g.world.loc !== 'ancient' || this.sockets.tide_key || g.inv.count('tide_key') > 0) return;
    const d = g.diving && g.diving.spots.find(s => s.id === 'tidekey');
    if (d) dot(d.x, d.z, '#40e0ff', 5);
  }

  // ---------------------------------------------------------------- solving
  solve(pid) {
    const g = this.game;
    if (this.solved[pid]) return;
    this.solved[pid] = g.world.sky.day;
    const L = this.sites[PUZZLES[pid]] || this.sites[pid];
    if (L) { this.markSolved(L); g.fx.burst('sparkle', { x: L.x, y: g.world.getHeight(L.x, L.z) + 1.5, z: L.z }, 24); }
    g.audio.play('discover');
    if (pid === 'ds_sun') g.give('sun_key', 1);
    if (pid === 'fr_moon') g.give('moon_key', 1);
    for (const [id, n] of Object.entries(REWARDS[pid] || {})) g.give(id, n);
    if (g.research && g.research.addRp) g.research.addRp(15);
    g.ui.discover(t('pz_' + pid), t('pzs_' + pid));
    g.emit('puzzle', pid);
    g.ui.dirty = true;
    setTimeout(() => { if (g.state === 'playing') g.saveGame(false, true); }, 300);
  }

  // ---------------------------------------------------------------- the Gate
  openGate() {
    const g = this.game, ui = g.ui;
    const guardianDown = g.bosses && g.bosses.isDefeated('guardian');
    const rows = SOCKETS.map(id => {
      const placed = !!this.sockets[id], have = g.inv.count(id) > 0, key = KEYS.includes(id);
      const can = !placed && have && !this.gateOpen;
      return `<div class="row-card ${placed ? 'hl' : ''}"><img class="big" src="${ICONS[id] || ''}" alt=""><div class="rc-main"><b>${esc(t(id))}</b><small>${esc(t(placed ? 'socketSet' : have ? 'socketHave' : key ? 'socketKeyMissing' : 'socketCoreMissing'))}</small></div>
        <div class="btnrow">${can ? `<button class="btn small" data-set="${id}">${esc(t('setSocket'))}</button>` : ''}</div></div>`;
    }).join('');
    const keys = this.keysPlaced(), cores = this.coresPlaced();
    let status;
    if (this.restored) status = t('gateRestored');
    else if (guardianDown) status = t('gateHeart');
    else if (this.gateOpen) status = t('gateOpenFight');
    else status = t('gateStatus', { k: keys, c: cores, p: Math.round((1 - 0.15 * cores) * 100) });
    const anyToSet = !this.gateOpen && SOCKETS.some(id => !this.sockets[id] && g.inv.count(id) > 0);
    const m = ui.openModal('gate', ui.head(t('lm_an_gate')) + `<div class="pz"><p class="riddle">${esc(t('gateRiddle'))}</p><p>${esc(status)}</p>
      <div class="btnrow">${anyToSet ? `<button class="btn" data-all>${esc(t('setAll'))}</button>` : ''}${!this.gateOpen && keys === 3 ? `<button class="btn" data-open>${esc(t('openGate'))}</button>` : ''}<button class="btn alt" data-close>${esc(t('close'))}</button></div>
      <div class="plist">${rows}</div></div>`);
    m.querySelector('[data-close]').addEventListener('click', () => { ui.click(); ui.closeModal(); });
    m.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { this.setSocket(b.dataset.set); this.openGate(); }));
    const all = m.querySelector('[data-all]');
    if (all) all.addEventListener('click', () => { for (const id of SOCKETS) if (!this.sockets[id] && g.inv.count(id) > 0) this.setSocket(id); this.openGate(); });
    const op = m.querySelector('[data-open]');
    if (op) op.addEventListener('click', () => { ui.click(); ui.closeModal(); this.openTheGate(); });
  }
  setSocket(id) {
    const g = this.game;
    if (this.sockets[id] || this.gateOpen || g.inv.count(id) < 1) return false;
    g.inv.remove(id, 1);
    this.sockets[id] = 1;
    g.audio.play('chime');
    this.paintGate();
    g.emit('socket', id);
    return true;
  }
  openTheGate() {
    const g = this.game;
    if (this.gateOpen || this.keysPlaced() < 3) return false;
    this.gateOpen = true;
    this.paintGate();
    g.cam.shake = 0.6;
    g.audio.play('thunder');
    g.ui.discover(t('gateOpened'), t('gateOpenedSub'));
    g.emit('gateOpen');
    if (g.bosses) setTimeout(() => g.bosses.summonGuardian(), 1200);
    return true;
  }
  restoreHeart() {
    const g = this.game;
    if (!this.gateOpen || this.restored || g.inv.count('heart_core') < 1) return false;
    g.inv.remove('heart_core', 1);
    this.restored = true;
    g.flags.storyDone = true;
    this.paintGate();
    g.audio.play('levelUp');
    const L = this.sites.gate;
    if (L) g.fx.burst('sparkle', { x: L.x, y: g.world.getHeight(L.x, L.z) + 4, z: L.z - 5 }, 40);
    g.emit('heartRestored');
    if (g.weather && g.weather.cur === 'hurricane') g.weather.set('rain', true);
    setTimeout(() => this.showEnding(), 900);
    return true;
  }
  showEnding() {
    const g = this.game, ui = g.ui;
    const set = g.settlement ? g.settlement.list.length : 0;
    const skillLv = g.skills && g.skills.totalLevel ? g.skills.totalLevel() : 0;
    const stats = [
      ['endDays', g.world.sky.day], ['endBosses', g.bosses ? g.bosses.count : 0], ['endJournals', this.flagValue('journals')],
      ['endIslands', this.flagValue('islands')], ['endPuzzles', this.flagValue('puzzles')], ['endSettlers', set],
      ['endQuests', g.quests ? g.quests.completed : 0], ['endKills', g.record.kills || 0], ['endCoins', g.coins || 0],
    ];
    if (skillLv) stats.push(['endSkills', skillLv]);
    const m = ui.openModal('ending', ui.head(t('endTitle')) + `<div class="letter">${t('endText').split('\n').map(p => `<p>${esc(p)}</p>`).join('')}</div>
      <div class="endstats">${stats.map(([k, v]) => `<div><small>${esc(t(k))}</small><b>${esc(String(v))}</b></div>`).join('')}</div>
      <p class="muted">${esc(t('endAfter'))}</p>
      <button class="btn" data-go style="width:100%">${esc(t('endContinue'))}</button>`);
    m.querySelector('[data-go]').addEventListener('click', () => { ui.click(); ui.closeModal(); g.saveGame(false, true); });
  }
  onEvent(ev, a) {
    // a defeated Guardian while the gate stays open: point the way back
    if (ev === 'bossDefeated' && a === 'guardian') setTimeout(() => this.game.toast('heartHint', null, 'good'), 2500);
  }
  // ---------------------------------------------------------------- the Adventure journal tab
  journalTab() { return { id: 'adventure', label: t('tabAdventure'), render: el => this.renderTab(el) }; }
  renderTab(el) {
    const g = this.game, q = g.quests;
    const ch = q ? ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'].find(id => !q.done[id]) : null;
    const story = ch ? `<div class="row-card hl"><div class="rc-main"><b>${esc(t('q_' + ch))}</b><small>${esc(t('qd_' + ch))}</small></div></div>`
      : `<div class="row-card hl"><div class="rc-main"><b>${esc(t('storyComplete'))}</b><small>${esc(t('endAfter'))}</small></div></div>`;
    const mark = (ok, half) => (ok ? '✓' : half ? '●' : '○');
    const items = SOCKETS.map(id => {
      const set = !!this.sockets[id], have = this.owned(id) > 0;
      return `<div class="row-card ${set ? 'done' : ''}"><img class="big" src="${ICONS[id] || ''}" alt=""><div class="rc-main"><b>${mark(set, have)} ${esc(t(id))}</b><small>${esc(t(set ? 'socketSet' : have ? 'socketHave' : 'where_' + id))}</small></div></div>`;
    }).join('');
    const pz = Object.entries(PUZZLES).map(([pid, site]) => `<div class="row-card ${this.solved[pid] ? 'done' : ''}"><div class="rc-main"><b>${mark(this.solved[pid])} ${esc(t('lm_' + site))}</b><small>${esc(t('pzw_' + pid))}</small></div></div>`).join('');
    const bosses = g.bosses ? Object.entries(BOSS_SITES).map(([id, loc]) => `<div class="row-card ${g.bosses.isDefeated(id) ? 'done' : ''}"><div class="rc-main"><b>${mark(g.bosses.isDefeated(id))} ${esc(t('boss_' + id))}</b><small>${esc(t('loc_' + loc))}</small></div></div>`).join('') : '';
    const maps = g.discoveries ? `<p class="muted">${esc(g.discoveries.journalLine())}</p>` : '';
    el.innerHTML = `<div class="scroll">${story}<h3>${esc(t('advKeys'))}</h3>${items}<h3>${esc(t('advPuzzles'))}</h3>${pz}<h3>${esc(t('advBosses'))}</h3>${bosses}${maps}</div>`;
  }
  journalLine() {
    const g = this.game;
    return t('ancLine', { k: this.keysOwned(), c: this.coresOwned(), p: Object.keys(this.solved).length, b: g.bosses ? g.bosses.count : 0 });
  }
}
void ITEMS;

addStrings({
  dir_N: ['North', '北'], dir_E: ['East', '东'], dir_S: ['South', '南'], dir_W: ['West', '西'],
  rune_sun: ['Sun', '太阳'], rune_moon: ['Moon', '月亮'], rune_star: ['Star', '星辰'], rune_wave: ['Wave', '海浪'],
  turnRune: ['Turn the {d} stone ({x})', '转动{d}方石柱（{x}）'],
  readRunes: ['Read the basin', '查看石盆'],
  runeRiddle: ['Carved around the basin: "The star that never moves keeps watch where the cold wind blows. The sun is born where the day begins. The sea lies at our feet, and the moon goes to rest where the day ends."', '石盆边刻着：“永不移动的星守望寒风吹来的方向。太阳诞生于白昼开始之处。大海就在我们脚下，月亮在白昼结束之处安歇。”'],
  runeHint: ['Turn the four stones (here or at each stone) until they match the riddle.', '转动四根石柱（在这里或在每根石柱旁），让它们符合谜语。'],
  puzzleSolved: ['Solved. The stones glow gold.', '已解开。石柱发出金光。'],
  sundial: ['Examine the sundial door', '查看日晷之门'],
  sunRiddle: ['A great sundial is carved into the temple door. Under it: "I open only for the one who brings noon."', '神庙大门上刻着一座巨大的日晷。下方写着：“我只为带来正午的人开启。”'],
  sunShadow: ['The shadow points {x}. It is not in the keyhole yet.', '影子指向{x}，还没有落进锁孔。'],
  shadowWest: ['to the west', '西边'], shadowEast: ['to the east', '东边'],
  sunNight: ['It is dark. The dial has no shadow at all.', '天黑了，日晷上根本没有影子。'],
  sunNoon: ['The shadow falls straight into the keyhole. The door grinds open…', '影子正好落进锁孔。大门隆隆打开……'],
  sunDone: ['The door stands open. The Sun Key was inside.', '大门敞开着。太阳钥匙曾放在里面。'],
  waitNoon: ['Wait until noon', '等到正午'],
  moonBasin: ['Look into the moon basin', '查看月亮石盆'],
  moonRiddle: ['Around the dry basin: "Give me water, and I will hold the moon."', '干涸的石盆边写着：“给我水，我便为你盛住月亮。”'],
  moonDry: ['The basin is dry.', '石盆是干的。'],
  pourWater: ['Pour in water (1)', '倒入清水（1）'],
  needWater: ['You need a bottle of water.', '你需要一瓶水。'],
  moonWait: ['The water is still. There is no moon in the sky yet.', '水面平静。天上还没有月亮。'],
  waitMoon: ['Wait until moonrise', '等到月亮升起'],
  moonShine: ['The moon floats in the water… and something gleams beneath it.', '月亮倒映在水中……水底有东西在闪光。'],
  moonDone: ['The basin holds the moon. The Moon Key was hidden beneath it.', '石盆盛着月亮。月亮钥匙曾藏在下面。'],
  starDials: ['Use the star dials', '使用星盘'],
  starRiddle: ['Three bronze dials under the dome. A tablet reads: "First rises the one that carries its home on its back. Then the greatest of the deep. Last, the one that brings sailors home."', '圆顶下有三个铜质星盘。石板上写着：“最先升起的是背着家的那位，然后是深海中最庞大者，最后是带水手回家的那位。”'],
  starHint: ['Set the three dials, then align them.', '设定三个星盘，然后校准。'],
  alignStars: ['Align the dials', '校准星盘'],
  starsWrong: ['The dials grind, but the dome stays dark.', '星盘转动了，但圆顶依然黑暗。'],
  starsDone: ['The dome lights up and the stars point out to sea: the drowned shrine is marked on your map.', '圆顶亮了，星辰指向大海：淹没的神殿已标记在你的地图上。'],
  cst_turtle: ['Turtle', '海龟'], cst_whale: ['Whale', '鲸鱼'], cst_ship: ['Ship', '船'], cst_gull: ['Gull', '海鸥'],
  cst_shark: ['Shark', '鲨鱼'], cst_crab: ['Crab', '螃蟹'], cst_fish: ['Fish', '鱼'], cst_crown: ['Crown', '王冠'],
  pz_jg_obelisks: ['The rune stones answer', '符文石柱回应了'], pzs_jg_obelisks: ['A hidden niche opens: ancient treasure.', '一个隐藏的壁龛打开了：远古宝藏。'],
  pz_ds_sun: ['The Sun Key', '太阳钥匙'], pzs_ds_sun: ['The temple door opened at noon.', '神庙大门在正午打开了。'],
  pz_fr_moon: ['The Moon Key', '月亮钥匙'], pzs_fr_moon: ['The moon\'s reflection revealed the key.', '月亮的倒影揭示了钥匙。'],
  pz_an_stars: ['The stars align', '星辰对齐'], pzs_an_stars: ['The drowned shrine is marked on your map.', '淹没的神殿已标记在地图上。'],
  examineGate: ['Examine the Gate', '查看大门'],
  gateRiddle: ['Seven sockets run along the lintel: three for the keys of sun, moon and tide, four for the hearts of the isles\' guardians.', '门楣上有七个凹槽：三个放太阳、月亮和潮汐的钥匙，四个放群岛守护兽的核心。'],
  gateStatus: ['Keys set: {k}/3 · cores set: {c}/4. The Guardian will wake with {p}% of its strength. Cores can only be set before the Gate opens.', '已放入钥匙：{k}/3 · 核心：{c}/4。守卫者醒来时将拥有{p}%的力量。核心只能在开门前放入。'],
  gateOpenFight: ['The Gate is open. The Guardian stands in your way.', '大门已打开。守卫者挡在你面前。'],
  gateHeart: ['The Guardian has fallen. Bring the Heart of the Isles back to the Gate.', '守卫者倒下了。把群岛之心带回大门。'],
  gateRestored: ['The Heart beats in the Gate. The storms sleep.', '核心在大门中跳动。风暴已沉睡。'],
  socketSet: ['Set in its socket', '已放入凹槽'], socketHave: ['In your backpack', '在你的背包里'],
  socketKeyMissing: ['Not found yet', '尚未找到'], socketCoreMissing: ['Held by a boss of the isles (optional)', '在群岛首领身上（可选）'],
  setSocket: ['Set', '放入'], setAll: ['Set everything you carry', '放入身上所有的'],
  openGate: ['Open the Gate', '打开大门'],
  gateOpened: ['The Gate opens', '大门打开了'], gateOpenedSub: ['Something stirs behind it…', '门后有东西在动……'],
  restoreHeart: ['Restore the Heart of the Isles', '让群岛之心归位'],
  heartHint: ['The Guardian dropped the Heart of the Isles. Set it into the Gate.', '守卫者掉落了群岛之心。把它放进大门。'],
  endTitle: ['The Heart of the Isles', '群岛之心'],
  endText: ['You set the Heart into the Gate. Light runs along the old stones, from socket to socket, and out across the sea. On every island the stone circles hum at once.\nThe storms that wandered between the isles grow quiet. Ships can cross safely again: the Tide-keepers\' promise is kept.\nCaptain Hale\'s crew never made it home, but their journals did, and so did you. The islands are yours to share now: your settlement, Port Haven and every shore in between.', '你把核心放进了大门。光芒沿着古老的石头流动，从一个凹槽到另一个，一直延伸到海上。每座岛上的石圈同时嗡鸣起来。\n在群岛间游荡的风暴平息了。船只又能安全往来——潮汐守护者的承诺实现了。\n黑尔船长的船员没能回家，但他们的日志回来了，你也回来了。如今群岛属于大家：你的定居点、避风港，以及其间的每一片海岸。'],
  endAfter: ['The story is complete. Hurricanes no longer form and the sea is gentler on your boats. Keep building, trading and exploring as long as you like.', '故事完成了。飓风不再形成，大海对你的船也更温和。你可以继续建设、贸易和探索。'],
  endContinue: ['Continue playing', '继续游戏'],
  endDays: ['Days', '天数'], endBosses: ['Bosses defeated', '击败首领'], endJournals: ['Journals found', '找到日志'], endIslands: ['Islands visited', '到访岛屿'],
  endPuzzles: ['Puzzles solved', '解开谜题'], endSettlers: ['Settlers', '定居者'], endQuests: ['Quests done', '完成任务'], endKills: ['Animals defeated', '击败动物'],
  endCoins: ['Coins', '金币'], endSkills: ['Total skill level', '技能总等级'],
  tabAdventure: ['Adventure', '冒险'], storyComplete: ['The story is complete', '故事已完成'],
  advKeys: ['Keys and cores', '钥匙与核心'], advPuzzles: ['Tide-keeper puzzles', '潮汐守护者谜题'], advBosses: ['Bosses', '首领'],
  where_sun_key: ['Sunscorch Isle: the temple door opens at noon.', '烈日岛：神庙大门在正午打开。'],
  where_moon_key: ['Frostfang Isle: the moon shrine answers at night (bring water).', '霜牙岛：月亮神殿在夜里回应（带上水）。'],
  where_tide_key: ['A drowned shrine off the Isle of Echoes: dive with air.', '回声岛外海的淹没神殿：带上空气潜水。'],
  where_venom_core: ['Held by the Swamp Matriarch (optional: weakens the Guardian).', '在沼泽巨鳄母身上（可选：削弱守卫者）。'],
  where_sand_core: ['Held by the Scorpion King (optional: weakens the Guardian).', '在蝎子王身上（可选：削弱守卫者）。'],
  where_frost_core: ['Held by the Frost Bear (optional: weakens the Guardian).', '在霜熊身上（可选：削弱守卫者）。'],
  where_magma_core: ['Held by the Magma Golem (optional: weakens the Guardian).', '在熔岩魔像身上（可选：削弱守卫者）。'],
  pzw_jg_obelisks: ['Verdant Isle: four rune stones and a riddle.', '翠林岛：四根符文石柱和一个谜语。'],
  pzw_ds_sun: ['Sunscorch Isle: the sundial door.', '烈日岛：日晷之门。'],
  pzw_fr_moon: ['Frostfang Isle: the moon basin.', '霜牙岛：月亮石盆。'],
  pzw_an_stars: ['Isle of Echoes: the observatory\'s star dials.', '回声岛：天文台的星盘。'],
  ancLine: ['Keys {k}/3 · cores {c}/4 · puzzles {p}/4 · bosses {b}/6', '钥匙 {k}/3 · 核心 {c}/4 · 谜题 {p}/4 · 首领 {b}/6'],
});
