// Wildlife: field notes, rare encounters and the creatures of the sea.
// - Field notes: every species you have seen up close gets an entry in the
//   Nature tab of the journal (where you met it, what it eats, when it is out,
//   how it behaves and how to deal with it).
// - Rare encounters: on some days an island holds something special — a golden
//   hare (offer it a carrot), the Elder Ram on the heights (greet it), a ghost
//   wolf on the hunt, a sea turtle laying her eggs on a moonlit beach (watch
//   quietly) or a whale breaching offshore. Each counts for the Rare wildlife
//   collection.
// - Sharks: swim long enough in deep water off the islands and a fin starts to
//   circle. It closes in, then charges. Strike it as it comes (any blade or
//   spear; a kick may do), or get to the shallows, or back into the boat.
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { damp, dampAngle } from '../core/math.js';
import { damageFor } from './animals.js';
import { sharkModel, turtleModel, whaleModel } from '../models/wildlife.js';

export const NOTES = ['rabbit', 'goat', 'dog', 'boar', 'wolf', 'panther', 'croc', 'scorpion', 'bear', 'lizard', 'sentinel', 'shark', 'golden_hare', 'elder_ram', 'ghost_wolf', 'sea_turtle', 'whale'];
export const RARE = ['golden_hare', 'elder_ram', 'ghost_wolf', 'sea_turtle', 'whale'];
const QUIET = ['rabbit', 'goat', 'dog']; // noted without a toast
const RARE_WHERE = {
  golden_hare: { locs: ['home', 'swamp', 'desert', 'frozen', 'ancient'], from: 7, to: 18 },
  elder_ram: { locs: ['home', 'jungle', 'swamp', 'desert', 'frozen'], from: 7, to: 17 },
  ghost_wolf: { locs: ['home', 'frozen'], from: 20, to: 29, night: true },
  sea_turtle: { locs: ['home', 'jungle', 'swamp', 'desert'], from: 20, to: 23 },
  whale: { locs: ['home', 'jungle', 'swamp', 'desert', 'frozen', 'volcanic', 'ancient'], from: 8, to: 16 },
};
export const ENCOUNTER_CHANCE = 0.3;
const WEAPONS = ['relic_blade', 'steel_sword', 'iron_sword', 'sword', 'spear', 'relic_axe', 'steel_axe', 'iron_axe', 'copper_axe', 'axe'];
const SHARK_HP = 3;

export class Wildlife {
  constructor(game) {
    this.game = game;
    this.name = 'wildlife';
    this.key = 'wild';
    this.shark = null; this.turtle = null; this.whale = null; this.cur = null;
    this.newGame();
  }
  newGame() {
    this.clearSea();
    this.seen = {}; this.rare = {}; this.enc = null; this.stats = { driven: 0, sharks: 0, kills: 0 };
    this.sharkCd = 0; this.deepT = 0; this.noteT = 0;
  }
  serialize() { return { s: this.seen, r: this.rare, e: this.enc, k: this.stats }; }
  restore(d) {
    this.newGame();
    if (!d) return;
    this.seen = d.s || {}; this.rare = d.r || {}; this.stats = { ...this.stats, ...(d.k || {}) };
    // an encounter under way when the game was saved starts again from its beginning
    this.enc = d.e && d.e.id ? { ...d.e, st: d.e.st === 'done' ? 'done' : 'wait' } : d.e || null;
  }
  afterLoad() { this.clearSea(); this.cur = null; }

  // ---------------------------------------------------------------- field notes
  note(sp) {
    if (!NOTES.includes(sp) || this.seen[sp]) return;
    const g = this.game;
    this.seen[sp] = g.world.loc;
    if (!QUIET.includes(sp)) g.toast('noteNew', { x: t(sp) }, 'good');
    g.emit('fieldNote', sp);
    g.ui.dirty = true;
  }
  rareDone(id) {
    const g = this.game;
    this.rare[id] = (this.rare[id] || 0) + 1;
    if (this.enc && this.enc.id === id) this.enc.st = 'done';
    if (g.achievements) g.achievements.mark('wild', id);
    g.emit('rareSeen', id);
    g.audio.play('discover');
  }

  // ---------------------------------------------------------------- rare encounters
  onDay() { this.roll(); }
  onEvent(ev, a) {
    if (ev === 'arrive') { this.clearSea(); this.cur = null; this.roll(); }
    if (ev === 'kill' && a === 'ghost_wolf') this.note('ghost_wolf');
  }
  // decide whether today holds a rare encounter on the island you are on
  roll(force) {
    const g = this.game, loc = g.world.loc, day = g.world.sky.day;
    if (!force && this.enc && this.enc.day === day && this.enc.loc === loc) return;
    const opts = RARE.filter(id => RARE_WHERE[id].locs.includes(loc));
    this.enc = { day, loc, id: null, st: 'none' };
    if (!opts.length || (!force && Math.random() > ENCOUNTER_CHANCE)) return;
    const fresh = opts.filter(id => !this.rare[id]);
    const pool = force && RARE_WHERE[force] ? [force] : fresh.length && Math.random() < 0.7 ? fresh : opts;
    const id = pool[Math.floor(Math.random() * pool.length)];
    const W = RARE_WHERE[id];
    this.enc = { day, loc, id, st: 'wait', at: W.from + Math.random() * Math.max(0.5, (W.to - W.from) * 0.4) };
  }
  // hours since midnight, counting the small hours as 24+
  clock() { const h = this.game.world.sky.hour; return h < 6 ? h + 24 : h; }
  startEncounter() {
    const g = this.game, E = this.enc, A = g.animals;
    E.st = 'on';
    this.rareGhost = false;
    switch (E.id) {
      case 'golden_hare': {
        const p = A.spawnPoint(30, ['grass', 'sand', 'snow', 'beach']);
        this.cur = A.add('golden_hare', p.x, p.z);
        break;
      }
      case 'elder_ram': {
        const p = this.highPoint();
        this.cur = A.add('elder_ram', p.x, p.z);
        break;
      }
      case 'ghost_wolf': {
        const p = A.spawnPoint(35, ['grass', 'beach', 'rock', 'snow', 'sand']);
        this.cur = A.add('ghost_wolf', p.x, p.z);
        break;
      }
      case 'sea_turtle': if (!this.startTurtle()) { E.st = 'none'; return; } break;
      case 'whale': if (!this.startWhale()) { E.st = 'none'; return; } break;
    }
    g.toast('rareIn_' + E.id, null, 'good');
  }
  // the highest open ground of the island, for the Elder Ram
  highPoint() {
    const w = this.game.world, T = w.terrain;
    let best = null, bh = -1;
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * T.radius * 0.85;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = w.getHeight(x, z);
      if (h > bh && T.getSlope(x, z) < 0.55 && w.colliders.free(x, z, 0.7)) { bh = h; best = { x, z }; }
    }
    return best || this.game.animals.spawnPoint(30);
  }
  feedHare(a) {
    const g = this.game;
    if (!g.inv.remove('carrot', 1)) { g.toast('needCarrot', null, 'bad'); return; }
    g.player.anim.play('gather');
    g.give('golden_seed', 1);
    g.fx.burst('sparkle', { x: a.pos.x, y: a.pos.y + 0.5, z: a.pos.z }, 16);
    g.toast('hareGift', null, 'good');
    a.leaving = true;
    this.note('golden_hare');
    this.rareDone('golden_hare');
  }
  greetRam(a) {
    const g = this.game;
    g.audio.play('goat', { at: a.pos });
    a.hopT = 0.5;
    g.give('wool', 3);
    if (g.needs) g.needs.addBuff('rested', 300);
    g.fx.burst('sparkle', { x: a.pos.x, y: a.pos.y + 1.2, z: a.pos.z }, 12);
    g.toast('ramGreeted', null, 'good');
    a.leaveIn = 8;
    this.note('elder_ram');
    this.rareDone('elder_ram');
  }

  // ---------------------------------------------------------------- the sea turtle
  startTurtle() {
    const g = this.game, w = g.world, T = w.terrain, P = g.player.pos;
    let best = null, bs = 1e9;
    for (let k = 0; k < 64; k++) {
      const a = k / 64 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      let shore = null;
      for (let r = T.radius * 1.1; r > 8; r -= 1) { if (w.getHeight(c * r, s * r) > 0.25) { shore = r; break; } }
      if (shore == null) continue;
      const nest = { x: c * (shore - 4), z: s * (shore - 4) }, sea = { x: c * (shore + 8), z: s * (shore + 8) };
      const hn = w.getHeight(nest.x, nest.z), hs = w.getHeight(sea.x, sea.z);
      if (hn < 0.3 || hn > 2.2 || hs > -0.5 || !w.colliders.free(nest.x, nest.z, 0.8) || T.zone(nest.x, nest.z) === 'grass') continue;
      const d = Math.hypot(nest.x - P.x, nest.z - P.z), sc = Math.abs(d - 26);
      if (sc < bs) { bs = sc; best = { nest, sea }; }
    }
    if (!best) return false;
    const m = turtleModel();
    g.scene.add(m.root);
    this.turtle = { m, st: 'up', t: 0, x: best.sea.x, z: best.sea.z, y: -0.3, yaw: Math.atan2(best.nest.x - best.sea.x, best.nest.z - best.sea.z), nest: best.nest, sea: best.sea, seen: false, rewarded: false };
    return true;
  }
  turtleUpdate(dt) {
    const g = this.game, T = this.turtle, w = g.world, P = g.player.pos;
    T.t += dt;
    const d = Math.hypot(T.x - P.x, T.z - P.z);
    if (d < 20) this.note('sea_turtle');
    const walk = (tx, tz, sp) => {
      const dx = tx - T.x, dz = tz - T.z, dd = Math.hypot(dx, dz);
      if (dd < 0.3) return true;
      T.yaw = dampAngle(T.yaw, Math.atan2(dx, dz), 3, dt);
      T.x += Math.sin(T.yaw) * sp * dt; T.z += Math.cos(T.yaw) * sp * dt;
      return false;
    };
    let moving = false;
    if (T.st === 'up') { moving = true; if (walk(T.nest.x, T.nest.z, 0.5)) { T.st = 'dig'; T.t = 0; } }
    else if (T.st === 'dig' || T.st === 'lay' || T.st === 'cover') {
      if (d < 14) T.seen = true;
      if (T.st === 'dig' && Math.random() < dt * 6) g.fx.burst('dust', { x: T.x, y: T.y + 0.1, z: T.z - Math.cos(T.yaw) * 0.6, spread: 0.5, scale: 0.6, color: 0xd9c38f }, 2);
      if (T.st === 'cover' && Math.random() < dt * 4) g.fx.burst('dust', { x: T.x, y: T.y + 0.1, z: T.z, spread: 0.6, scale: 0.5, color: 0xd9c38f }, 2);
      const dur = T.st === 'dig' ? 6 : T.st === 'lay' ? 16 : 5;
      // a castaway charging up frightens her back to the sea
      if (d < 3 && Math.hypot(g.player.vel.x, g.player.vel.z) > 4.4) { T.st = 'down'; T.scared = true; g.toast('turtleScared', null, 'bad'); }
      else if (T.t > dur) { T.t = 0; T.st = T.st === 'dig' ? 'lay' : T.st === 'lay' ? 'cover' : 'down'; }
      if (T.st === 'down' && T.seen && !T.scared && !T.rewarded) {
        T.rewarded = true;
        if (g.needs) g.needs.addBuff('rested', 300);
        if (g.skills) g.skills.gain('survival', 20);
        g.toast('turtleWitness', null, 'good');
        this.rareDone('sea_turtle');
      }
    } else if (T.st === 'down') { moving = true; if (walk(T.sea.x, T.sea.z, 0.6)) { T.st = 'gone'; T.t = 0; } }
    else if (T.st === 'gone') {
      T.y -= dt * 0.4;
      if (T.t > 3) { this.removeTurtle(); return; }
    }
    // dawn: she slips back into the sea
    if (!g.world.sky.isNight && T.st !== 'down' && T.st !== 'gone') T.st = 'down';
    if (T.st !== 'gone') T.y = Math.max(w.getHeight(T.x, T.z), -0.32);
    const m = T.m;
    m.root.position.set(T.x, T.y, T.z); m.root.rotation.y = T.yaw;
    const sw = moving ? Math.sin(T.t * 5) * 0.5 : T.st === 'dig' || T.st === 'cover' ? Math.sin(T.t * 9) * 0.35 : 0;
    m.flippers[0].rotation.y = sw; m.flippers[1].rotation.y = -sw; m.flippers[2].rotation.y = -sw * 0.8; m.flippers[3].rotation.y = sw * 0.8;
    m.head.rotation.x = T.st === 'lay' ? 0.15 + Math.sin(T.t * 0.8) * 0.06 : Math.sin(T.t * 1.5) * 0.05;
    m.body.rotation.z = moving ? Math.sin(T.t * 5) * 0.04 : 0;
  }
  removeTurtle() { if (this.turtle) { this.game.scene.remove(this.turtle.m.root); this.turtle = null; } }

  // ---------------------------------------------------------------- the whale
  startWhale() {
    const g = this.game, w = g.world, P = g.player.pos;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = 45 + Math.random() * 40, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      if (w.getHeight(x, z) > -5) continue;
      const m = whaleModel();
      m.root.visible = false;
      g.scene.add(m.root);
      this.whale = { m, x, z, yaw: Math.random() * Math.PI * 2, t: -3, n: 0, seen: false };
      return true;
    }
    return false;
  }
  whaleUpdate(dt) {
    const g = this.game, W = this.whale, m = W.m, P = g.player.pos;
    const prev = W.t; W.t += dt;
    if (W.t < 0) return;
    const u = W.t % 11, pu = prev % 11, D = 3.6;
    if (u < pu) { W.n++; W.x += Math.sin(W.yaw) * 6; W.z += Math.cos(W.yaw) * 6; }
    if (W.n >= 3) { g.scene.remove(m.root); this.whale = null; return; }
    if (u < D) {
      const k = u / D;
      m.root.visible = true;
      m.root.position.set(W.x + Math.sin(W.yaw) * (k - 0.5) * 6, -10 + Math.sin(k * Math.PI) * 13, W.z + Math.cos(W.yaw) * (k - 0.5) * 6);
      m.root.rotation.set(-1.0 + k * 1.9, W.yaw, Math.sin(k * Math.PI) * 0.5);
      m.tail.rotation.x = Math.sin(k * Math.PI * 2) * 0.3;
      const at = { x: m.root.position.x, y: 0.2, z: m.root.position.z };
      for (const edge of [0.2, 0.82]) if (pu % 11 < edge * D && u >= edge * D) {
        g.fx.burst('splash', { ...at, spread: 3.5, scale: 2.4 }, 26);
        g.audio.play('splash', { at });
      }
      if (!W.seen && k > 0.4 && Math.hypot(W.x - P.x, W.z - P.z) < 170) {
        W.seen = true;
        this.note('whale');
        g.toast('whaleSeen', null, 'good');
        if (g.skills) g.skills.gain('seafaring', 15);
        this.rareDone('whale');
      }
    } else m.root.visible = false;
  }

  // ---------------------------------------------------------------- the shark
  depth(x, z) { return -this.game.world.getHeight(x, z); }
  spawnShark(x, z) {
    const g = this.game, m = sharkModel();
    g.scene.add(m.root);
    this.shark = { m, x, z, y: -0.42, yaw: 0, speed: 0, st: 'circle', t: 0, circleDur: 7.5, R: 11, ang: Math.atan2(z - g.player.pos.z, x - g.player.pos.x), dir: Math.random() < 0.5 ? 1 : -1, hp: SHARK_HP, cd: 0, warned: false };
    this.stats.sharks++;
    g.audio.play('growl', { at: { x, y: 0, z } });
    g.toast('sharkFin', null, 'bad');
    this.note('shark');
  }
  removeShark(cd) { if (this.shark) { this.game.scene.remove(this.shark.m.root); this.shark = null; this.sharkCd = cd; } }
  sharkSwim(tx, tz, speed, dt) {
    const S = this.shark;
    const want = Math.atan2(tx - S.x, tz - S.z);
    S.yaw = dampAngle(S.yaw, want, 4, dt);
    S.speed = damp(S.speed, speed, 3, dt);
    const nx = S.x + Math.sin(S.yaw) * S.speed * dt, nz = S.z + Math.cos(S.yaw) * S.speed * dt;
    // sharks keep to deep water: the shallows are safe
    if (this.depth(nx, nz) > 1.4) { S.x = nx; S.z = nz; } else S.speed *= 0.5;
    return Math.hypot(tx - S.x, tz - S.z);
  }
  sharkUpdate(dt) {
    const g = this.game, p = g.player, P = p.pos;
    const swimming = p.swimming && p.state === 'play' && g.state === 'playing';
    if (!this.shark) {
      this.sharkCd = Math.max(0, this.sharkCd - dt);
      if (!swimming || g.world.loc === 'city' || this.depth(P.x, P.z) < 3) { this.deepT = Math.max(0, this.deepT - dt * 2); return; }
      this.deepT += dt;
      if (this.deepT < (g.world.loc === 'home' ? 24 : 12) || this.sharkCd > 0) return;
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2, x = P.x + Math.cos(a) * 17, z = P.z + Math.sin(a) * 17;
        if (this.depth(x, z) > 2.5) { this.spawnShark(x, z); return; }
      }
      this.sharkCd = 20;
      return;
    }
    const S = this.shark;
    S.t += dt; S.cd = Math.max(0, S.cd - dt);
    const d = Math.hypot(S.x - P.x, S.z - P.z);
    if (S.st !== 'flee' && S.st !== 'dead' && (!swimming || this.depth(P.x, P.z) < 1.8)) { S.st = 'flee'; S.t = 0; }
    if (S.st === 'circle') {
      S.R = damp(S.R, 5.5, 0.35, dt);
      S.ang += dt * 0.55 * S.dir;
      this.sharkSwim(P.x + Math.cos(S.ang) * S.R, P.z + Math.sin(S.ang) * S.R, 4.2, dt);
      if (!S.warned && S.t > S.circleDur - 1.6) { S.warned = true; g.audio.play('growl', { at: { x: S.x, y: 0, z: S.z } }); if (!this.chargeTip) { this.chargeTip = true; g.toast('sharkCharge', null, 'bad'); } }
      if (S.t > S.circleDur) { S.st = 'charge'; S.t = 0; }
    } else if (S.st === 'charge') {
      const dd = this.sharkSwim(P.x, P.z, 7.5, dt);
      if (dd < 1.5 && Math.abs(S.y - P.y) < 1.6) {
        if (!g.isPlayerSafe()) g.damagePlayer(0.5, { pos: { x: S.x, y: S.y, z: S.z } });
        S.st = 'retreat'; S.t = 0;
      } else if (S.t > 3.5) { S.st = 'retreat'; S.t = 0; }
    } else if (S.st === 'retreat') {
      this.sharkSwim(S.x + (S.x - P.x), S.z + (S.z - P.z), 5, dt);
      if (S.t > 2.4) { S.st = 'circle'; S.t = 0; S.circleDur = 4.5; S.R = Math.max(8, d); S.ang = Math.atan2(S.z - P.z, S.x - P.x); S.warned = false; }
    } else if (S.st === 'flee') {
      this.sharkSwim(S.x + (S.x - P.x) * 3, S.z + (S.z - P.z) * 3, 8, dt);
      S.y = damp(S.y, -1.6, 1, dt);
      if (S.t > 6 || d > 40) { this.removeShark(120); return; }
    } else if (S.st === 'dead') {
      S.y -= dt * 0.8; S.speed = damp(S.speed, 0, 2, dt);
      S.m.root.rotation.z = Math.min(Math.PI, S.t * 2);
      if (S.t > 3) { this.removeShark(240); return; }
    }
    // swim at the surface (fin showing), or down at the diver's depth
    if (S.st !== 'dead' && S.st !== 'flee') S.y = damp(S.y, P.y < -1.2 ? P.y + 0.3 : -0.42, 2, dt);
    const m = S.m;
    m.root.position.set(S.x, S.y, S.z);
    if (S.st !== 'dead') m.root.rotation.set(0, S.yaw, 0);
    m.tail.rotation.y = Math.sin(S.t * (4 + S.speed)) * 0.45;
    m.body.rotation.y = Math.sin(S.t * (4 + S.speed)) * 0.06;
    m.fin.rotation.z = S.st === 'circle' && S.warned ? Math.sin(S.t * 18) * 0.12 : 0;
    if (S.st !== 'dead' && S.y > -1 && Math.random() < dt * (S.speed > 5 ? 10 : 3)) g.fx.burst('splash', { x: S.x + Math.sin(S.yaw) * 0.6, y: 0.05, z: S.z + Math.cos(S.yaw) * 0.6, spread: 0.3, scale: 0.4 }, 2);
  }
  bestWeapon() { const inv = this.game.inv; return WEAPONS.find(id => inv.slots.some(s => s && s.id === id)) || null; }
  strikeShark(w) {
    const g = this.game, S = this.shark;
    if (!S || S.st === 'flee' || S.st === 'dead' || S.cd > 0) return;
    S.cd = 0.7;
    const at = { x: S.x, y: Math.max(S.y, -0.2) + 0.4, z: S.z };
    g.audio.play('swing');
    if (w) {
      const dmg = +(damageFor(w, 'wolf') * (S.st === 'charge' ? 1.5 : 1)).toFixed(2);
      S.hp = +(S.hp - dmg).toFixed(2);
      g.fx.burst('hit', at, 10);
      g.ui.floatText(`-${dmg}`, at.x, at.y + 0.8, at.z, '#ff6b6b');
      const slot = g.inv.slots.find(s => s && s.id === w);
      if (slot && g.wearTool) g.wearTool(slot);
      if (S.hp <= 0) {
        S.st = 'dead'; S.t = 0;
        this.stats.kills++;
        g.give('raw_fish', 2); g.give('bone', 1);
        g.toast('sharkKilled', null, 'good');
        if (g.skills) g.skills.gain('combat', 30);
        g.emit('sharkKilled');
        return;
      }
    } else {
      g.fx.burst('splash', { ...at, spread: 0.6, scale: 0.7 }, 8);
      if (Math.random() > (S.st === 'charge' ? 0.7 : 0.45)) { g.toast('sharkKickMiss', null, 'bad'); return; }
    }
    S.st = 'flee'; S.t = 0;
    this.stats.driven++;
    g.toast('sharkDriven', null, 'good');
    g.emit('sharkDriven');
  }

  clearSea() {
    if (!this.game.scene) return;
    this.removeShark(this.sharkCd || 0); this.removeTurtle();
    if (this.whale) { this.game.scene.remove(this.whale.m.root); this.whale = null; }
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game;
    if (g.state !== 'playing' && g.state !== 'sleeping') return;
    // rare encounters: start in their hour, end when their time is up
    const E = this.enc;
    if (E && E.st === 'wait' && E.loc === g.world.loc && E.day === g.world.sky.day && g.state === 'playing') {
      const W = RARE_WHERE[E.id], h = this.clock();
      if (W && h >= E.at && h < W.to) this.startEncounter();
    }
    const a = this.cur;
    if (a) {
      if (a.dead || !g.animals.list.includes(a)) this.cur = null;
      else {
        const W = RARE_WHERE[a.species], h = this.clock();
        if (!a.leaving && !a.def.hostile && (h >= W.to || h < W.from)) a.leaving = true;
        if (a.leaveIn != null && (a.leaveIn -= dt) <= 0) { a.leaveIn = null; a.leaving = true; }
        if (a.species === 'ghost_wolf' && !a.hidden && a.dist2To(g.player.pos) < 20 * 20 && !this.rareGhost) { this.rareGhost = true; this.rareDone('ghost_wolf'); }
      }
    }
    if (this.turtle) this.turtleUpdate(dt);
    if (this.whale) this.whaleUpdate(dt);
    this.sharkUpdate(dt);
    // field notes: animals seen up close
    this.noteT -= dt;
    if (this.noteT <= 0) {
      this.noteT = 1;
      for (const b of g.animals.list) if (!b.dead && !b.hidden && b.fade > 0.5 && b.dist2To(g.player.pos) < 18 * 18) this.note(b.species);
    }
  }

  // ---------------------------------------------------------------- actions, map
  actions(add, P, mode) {
    const g = this.game;
    if (mode === 'land') {
      const a = this.cur;
      if (a && !a.dead && !a.leaving && !a.hidden) {
        const d = Math.hypot(a.pos.x - P.x, a.pos.z - P.z);
        if (a.species === 'golden_hare' && d < 3) add('hareCarrot', t('hareCarrot'), { img: ICONS.carrot, pri: 10, off: g.inv.count('carrot') < 1, offMsg: 'needCarrot', run: () => this.feedHare(a) });
        if (a.species === 'elder_ram' && d < 3.6 && a.leaveIn == null) add('ramGreet', t('ramGreet'), { glyph: GLYPH.hand, pri: 10, run: () => this.greetRam(a) });
      }
    }
    if (mode === 'swim' && this.shark) {
      const S = this.shark;
      if (S.st !== 'flee' && S.st !== 'dead' && Math.hypot(S.x - P.x, S.z - P.z) < 4.5) {
        const w = this.bestWeapon();
        add('sharkHit', t(w ? 'sharkStrike' : 'sharkKick'), { glyph: GLYPH.sword, pri: 11, run: () => this.strikeShark(w) });
      }
    }
  }
  mapDots(dot) {
    const a = this.cur;
    if (a && !a.dead && !a.hidden && !a.def.hostile) dot(a.pos.x, a.pos.z, '#ffd54a', 3.5);
    if (this.turtle && this.turtle.st !== 'gone') dot(this.turtle.x, this.turtle.z, '#9be08a', 3.5);
    if (this.shark && this.shark.st !== 'dead') dot(this.shark.x, this.shark.z, '#ff4040', 3);
  }

  // ---------------------------------------------------------------- journal
  journalTab() { return { id: 'nature', label: t('tabNature'), render: el => this.render(el) }; }
  render(el) {
    const n = NOTES.filter(sp => this.seen[sp]).length;
    const rows = NOTES.map(sp => {
      const where = this.seen[sp];
      if (!where) return `<div class="row-card"><div class="rc-main"><b class="muted">? ? ?</b><small class="muted">${esc(t(RARE.includes(sp) ? 'noteRareUnseen' : 'noteUnseen'))}</small></div></div>`;
      const rare = RARE.includes(sp) ? ` <span class="chip">★ ${esc(t('rareTag'))}</span>` : '';
      return `<div class="row-card"><div class="rc-main"><b>${esc(t(sp))}${rare}</b><small>${esc(t('noteWhere', { x: t('loc_' + where) }))}</small><small>${esc(t('fn_' + sp))}</small></div></div>`;
    }).join('');
    el.innerHTML = `<h3>${esc(t('fieldNotes'))} ${n}/${NOTES.length}</h3><p class="muted">${esc(t('natureIntro'))}</p>
      <p class="muted">${esc(t('natureStats', { s: this.stats.sharks, d: this.stats.driven + this.stats.kills }))}</p>${rows}`;
  }
}

addStrings({
  tabNature: ['Nature', '自然'], fieldNotes: ['Field notes', '野外笔记'],
  natureIntro: ['Animals you have seen up close. They eat, drink, rest and hunt on their own; watch how they live. Rare animals turn up on some days.', '你近距离见过的动物。它们会自己觅食、喝水、休息和捕猎——留心观察它们的习性。稀有动物会在某些日子出现。'],
  natureStats: ['Sharks met: {s} · driven off or beaten: {d}', '遭遇鲨鱼：{s} · 击退或击败：{d}'],
  noteUnseen: ['Not seen yet.', '尚未见过。'], noteRareUnseen: ['A rare animal, not seen yet.', '一种稀有动物，尚未见过。'],
  noteWhere: ['First seen: {x}', '初见于：{x}'], rareTag: ['rare', '稀有'],
  noteNew: ['New field note: {x}', '新的野外笔记：{x}'],
  shark: ['Shark', '鲨鱼'], golden_hare: ['Golden Hare', '金兔'], elder_ram: ['Elder Ram', '长老公羊'], ghost_wolf: ['Ghost Wolf', '幽灵狼'],
  sea_turtle: ['Sea Turtle', '海龟'], whale: ['Whale', '鲸鱼'],
  fn_rabbit: ['Grazes on grass and clover from dawn to dusk and hides at night. Runs from wolves and from dogs giving chase. Tame one with carrots and it finds carrots for you.', '从黎明到黄昏啃食青草和三叶草，夜里躲起来。会躲避狼和追逐它的狗。用胡萝卜驯服后，它会帮你找胡萝卜。'],
  fn_goat: ['Lives in small herds around a home ground: grazes, walks to the water to drink, beds down at noon and at night. The ram guards the resting herd — back off when it stamps. A goat you hit fights back.', '以小群生活在固定的地盘：吃草、走到水边喝水，中午和夜里卧下休息。公羊守护休息的羊群——它跺蹄时请后退。被打的山羊会还击。'],
  fn_dog: ['Roams by day, chases rabbits for fun (it never catches them) and noses about for scraps. Tame one with meat: it fights predators at your side.', '白天四处游荡，追着兔子玩（从来追不上），到处嗅找食物残渣。用肉驯服后，它会在你身边与捕食者战斗。'],
  fn_boar: ['A night predator that paws the ground, then charges in a straight line. Step aside and strike while it catches its breath.', '夜间捕食者，先刨地，然后直线冲锋。闪到一旁，趁它喘气时攻击。'],
  fn_wolf: ['Hunts at night: circles, lunges and backs off. Takes goats and rabbits when you are not about, then stops to feed — strike a feeding wolf for double damage. Fears fire and torches; keeps clear of bears.', '夜间捕猎：绕圈、扑咬、后撤。你不在时会捕食山羊和兔子，然后停下进食——攻击正在进食的狼伤害加倍。怕火和火把；会避开熊。'],
  fn_panther: ['Verdant Isle by night. Stalks like a wolf but harder to drive off, and runs when badly hurt. Hunts goats.', '翠林岛的夜间猎手。像狼一样潜行但更难驱赶，重伤时会逃跑。捕食山羊。'],
  fn_croc: ['Mire Isle by night. Slow on land but charges hard; dodge the charge. Ambushes goats near the water.', '泥沼岛的夜间猎手。陆地上行动缓慢但冲锋凶猛；躲开冲锋。在水边伏击山羊。'],
  fn_scorpion: ['Sunscorch Isle by night. Its sting poisons; carry an antidote. Does not hunt other animals.', '烈日岛的夜间猎手。蛰刺有毒；随身带解毒剂。不捕食其他动物。'],
  fn_bear: ['Frostfang Isle by night. The toughest beast: four hearts and a heavy charge. Wolves give it room.', '霜牙岛的夜间猎手。最强壮的野兽：四颗心和沉重的冲锋。狼会给它让路。'],
  fn_lizard: ['Emberpeak by night. Small and quick, runs when hurt. Drops sulfur and sometimes obsidian.', '余烬峰的夜间猎手。小而迅速，受伤时会逃跑。掉落硫磺，有时掉落黑曜石。'],
  fn_sentinel: ['Isle of Echoes by night. A hound of carved stone; it neither eats nor sleeps. Charges like a boar.', '回声岛的夜间守卫。石雕猎犬，不吃也不睡。像野猪一样冲锋。'],
  fn_shark: ['Deep water off the islands. Circles, closes in, then charges. Strike its nose as it charges (blades and spears hit hardest then), kick it, or get to the shallows or into your boat.', '岛屿外的深水区。先绕圈，再靠近，然后冲锋。在它冲来时攻击它的鼻子（此时刀剑和长矛伤害最高），或者踢它，或者游到浅水区、回到船上。'],
  fn_golden_hare: ['A rare, shy hare that gleams like gold. It bolts if you come running; walk up slowly and offer it a carrot.', '一种稀有而胆小的兔子，闪着金光。你跑过去它就会逃走；慢慢走近，给它一根胡萝卜。'],
  fn_elder_ram: ['A rare old ram who keeps to the heights of an island. Climb up and greet him: he shares his wool and his calm.', '一只稀有的老公羊，待在岛上的高处。爬上去向它致意：它会分给你羊毛和平静。'],
  fn_ghost_wolf: ['A rare white wolf that hunts on a few nights. Faster and tougher than a wolf; its pelt and the pearls it carries are worth the fight.', '一种稀有的白狼，只在少数夜晚出没。比普通的狼更快更强；它的毛皮和身上的珍珠值得一战。'],
  fn_sea_turtle: ['On a few nights a sea turtle crawls up a beach to lay her eggs. Watch quietly from nearby; do not run at her.', '在少数夜晚，海龟会爬上沙滩产卵。在附近静静观看；不要冲向它。'],
  fn_whale: ['Now and then a whale breaches far offshore. Look out to sea when the call goes up.', '偶尔会有鲸鱼在远处海面跃出水面。听到消息时望向大海。'],
  rareIn_golden_hare: ['A golden hare has been seen nearby! Walk up slowly — it is shy.', '附近发现了一只金兔！慢慢走近——它很胆小。'],
  rareIn_elder_ram: ['High on the island an old white ram is watching. The Elder Ram!', '岛上高处有一只白色老公羊在眺望。是长老公羊！'],
  rareIn_ghost_wolf: ['A ghostly howl rolls across the island…', '一声幽灵般的嚎叫回荡在岛上……'],
  rareIn_sea_turtle: ['Something large is crawling up the beach in the moonlight…', '月光下，有个大家伙正爬上沙滩……'],
  rareIn_whale: ['Listen — a whale is blowing offshore. Look out to sea!', '听——远处有鲸鱼在喷水。望向大海！'],
  hareCarrot: ['Offer a carrot', '递上一根胡萝卜'], needCarrot: ['You need a carrot.', '你需要一根胡萝卜。'],
  hareGift: ['The golden hare nibbles the carrot, drops a golden seed at your feet and vanishes in a glitter.', '金兔啃了胡萝卜，在你脚边留下一颗金种子，随后在闪光中消失了。'],
  ramGreet: ['Greet the Elder Ram', '向长老公羊致意'],
  ramGreeted: ['The Elder Ram lowers his great horns to you and leaves you a tuft of wool. You feel rested.', '长老公羊向你低下巨大的角，留给你一簇羊毛。你感到精神饱满。'],
  turtleWitness: ['You watched a sea turtle lay her eggs and return to the sea. A quiet moment you will remember.', '你看着海龟产下卵后回到大海。一个难忘的宁静时刻。'],
  turtleScared: ['You frightened the turtle back into the sea.', '你把海龟吓回了海里。'],
  whaleSeen: ['A whale breaches offshore!', '一头鲸鱼跃出远处的海面！'],
  sharkFin: ['A shark fin! Get to shallow water, or be ready to strike when it charges.', '鲨鱼鳍！游到浅水区，或者准备在它冲来时反击。'],
  sharkCharge: ['The shark is about to charge — strike as it comes!', '鲨鱼要冲过来了——在它靠近时攻击！'],
  sharkStrike: ['Strike the shark', '攻击鲨鱼'], sharkKick: ['Kick the shark', '踢鲨鱼'],
  sharkDriven: ['The shark turns tail and disappears into the deep.', '鲨鱼掉头消失在深海里。'],
  sharkKickMiss: ['Your kick glances off the shark!', '你的踢击从鲨鱼身上滑开了！'],
  sharkKilled: ['You beat the shark!', '你击败了鲨鱼！'],
  ramWarn: ['The ram stamps its hoof: you are too close to its resting herd. Back off.', '公羊跺着蹄子：你离休息的羊群太近了。后退。'],
  caughtFeeding: ['Caught it feeding — a heavy blow!', '趁它进食时出手——重重一击！'],
});
