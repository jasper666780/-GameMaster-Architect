// Regional bosses: one in an arena on each of the five wild isles, and the
// Guardian behind the Gate on the Isle of Echoes. A boss sleeps until you step
// into its arena. Every attack is drawn on the ground in red before it lands,
// so you can step out of it. After each attack the boss pauses for a moment,
// which is the time to hit back. At half health it grows angry and quicker.
// Bosses are fought with the normal attack (tap it, or the action button).
// Walk out of the arena and it goes back to its lair and slowly heals.
// Defeated bosses stay defeated and drop their core.
import * as THREE from 'three';
import { t, addStrings } from '../ui/i18n.js';
import { damageFor } from './animals.js';
import { BOSS_MODELS } from '../models/bosses.js';
import { GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { clamp, dampAngle } from '../core/math.js';

export const BOSSES = {
  alpha_panther: { loc: 'jungle', site: 'jg_den', model: 'panther', hp: 10, speed: 5.0, radius: 1.0, scale: 1.7, attacks: ['swipe', 'pounce'], loot: { panther_fang: 1, hide: 4, ancient_coin: 5, crystal: 1 } },
  matriarch: { loc: 'swamp', site: 'sw_lair', model: 'croc', hp: 14, speed: 3.6, radius: 1.2, scale: 1.55, attacks: ['bite', 'sweep', 'charge'], loot: { venom_core: 1, hide: 5, ancient_coin: 6, pearl: 2 } },
  scorpion_king: { loc: 'desert', site: 'ds_pit', model: 'scorpion', hp: 16, speed: 3.8, radius: 1.25, scale: 1.7, attacks: ['pincer', 'sting', 'burrow'], loot: { sand_core: 1, gold: 3, ancient_coin: 8, obsidian: 2 } },
  frost_bear: { loc: 'frozen', site: 'fr_cave', model: 'bear', hp: 18, speed: 4.2, radius: 1.35, scale: 1.7, attacks: ['maul', 'slam', 'charge'], loot: { frost_core: 1, hide: 6, raw_meat: 5, ancient_coin: 8, crystal: 2 } },
  magma_golem: { loc: 'volcanic', site: 'vo_crater', model: 'golem', hp: 22, speed: 2.6, radius: 1.4, scale: 1.6, attacks: ['smash', 'slam', 'erupt'], loot: { magma_core: 1, obsidian: 4, iron: 4, gold: 3, ancient_coin: 10 } },
  guardian: { loc: 'ancient', site: 'an_gate', model: 'guardian', hp: 30, speed: 3.0, radius: 1.5, scale: 1.5, attacks: ['smash', 'beam', 'shock', 'orbs'], loot: { heart_core: 1, relic: 3, ancient_coin: 20, crystal: 4 }, gate: true },
};
// kinds: front (disc in front), ring (around the boss), leap (onto where you
// stood), line (a charge), beam (a line that does not move the boss),
// multi (several discs around you), burrow (digs under you and bursts up)
export const ATTACKS = {
  swipe: { kind: 'front', r: 1.7, dmg: 0.75, wind: 0.65, rec: 0.8, min: 0, max: 3.2 },
  pounce: { kind: 'leap', r: 1.9, dmg: 1, wind: 0.9, rec: 1.2, min: 4, max: 13 },
  bite: { kind: 'front', r: 1.9, dmg: 1, wind: 0.8, rec: 0.9, min: 0, max: 3.4 },
  sweep: { kind: 'ring', r: 3.6, dmg: 0.75, wind: 1.05, rec: 1.0, min: 0, max: 3.4 },
  charge: { kind: 'line', len: 11, w: 1.9, dmg: 1, wind: 1.0, rec: 1.4, min: 4, max: 14 },
  pincer: { kind: 'front', r: 1.9, dmg: 0.75, wind: 0.65, rec: 0.8, min: 0, max: 3.4 },
  sting: { kind: 'beam', len: 6.5, w: 1.3, dmg: 1, wind: 0.9, rec: 1.0, min: 0, max: 6 },
  burrow: { kind: 'burrow', r: 2.2, dmg: 1.25, wind: 1.9, rec: 1.5, min: 3, max: 16 },
  maul: { kind: 'front', r: 2.1, dmg: 1, wind: 0.8, rec: 0.9, min: 0, max: 3.6 },
  slam: { kind: 'ring', r: 4.2, dmg: 1, wind: 1.2, rec: 1.3, min: 0, max: 4 },
  smash: { kind: 'front', r: 2.3, dmg: 1, wind: 0.9, rec: 1.0, min: 0, max: 3.8 },
  erupt: { kind: 'multi', r: 2.0, n: 3, dmg: 1, wind: 1.35, rec: 1.1, min: 3, max: 18 },
  beam: { kind: 'beam', len: 15, w: 1.6, dmg: 1, wind: 1.05, rec: 1.0, min: 3, max: 15 },
  shock: { kind: 'ring', r: 5.2, dmg: 1, wind: 1.3, rec: 1.3, min: 0, max: 5 },
  orbs: { kind: 'multi', r: 1.8, n: 4, dmg: 0.75, wind: 1.25, rec: 1.0, min: 0, max: 20 },
};
const PLAYER_R = 0.35;
const LEASH = 12;          // metres beyond the arena before a boss gives up
const REGEN = 0.01;        // share of max health healed per second while resting
const STRIKE_T = { leap: 0.38, line: 0.5, burrow: 0.35 };

const fillMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.34, depthWrite: false });
const edgeMat = new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.9, depthWrite: false });
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.14, depthWrite: false });
const discGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const edgeGeo = new THREE.RingGeometry(0.92, 1, 32).rotateX(-Math.PI / 2);
const rectGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
for (const gg of [discGeo, edgeGeo, rectGeo]) gg.userData.shared = true;

class Boss {
  constructor(sys, id, L) {
    const D = BOSSES[id], g = sys.game;
    this.sys = sys; this.id = id; this.D = D; this.L = L;
    this.species = id;
    this.def = { radius: D.radius, hostile: true };
    this.m = BOSS_MODELS[D.model]();
    this.obj = this.m.root;
    this.obj.scale.setScalar(D.scale);
    this.obj.traverse(o => { o.userData.animal = this; if (o.isMesh) o.castShadow = true; });
    sys.group.add(this.obj);
    // the Guardian waits in front of the Gate; the others in the middle of the arena
    this.home = D.gate ? { x: L.x, z: L.z - 1.5 } : { x: L.x, z: L.z };
    this.R = Math.max(7, (L.flat || L.r * 0.8) - 1);
    this.pos = new THREE.Vector3(this.home.x, g.world.getHeight(this.home.x, this.home.z), this.home.z);
    this.yaw = D.gate ? 0 : (L.x * 7 + L.z) % 6.28;
    this.maxHp = sys.maxHpFor(id);
    this.hp = this.maxHp;
    this.state = D.gate ? 'roar' : 'sleep';
    this.timer = D.gate ? 1.6 : 0;
    this.cd = 1.5; this.att = null; this.enraged = false;
    this.dead = false; this.hidden = false; this.fade = 1; this.tamed = false;
    this.hitT = 0; this.ph = Math.random() * 6; this.gait = 0; this.away = 0;
    this.immune = false; this.sink = 0; this.lift = 0; this.moving = false; this.deadT = 0;
    this.tel = [];
    this.sync();
  }
  get name() { return t('boss_' + this.id); }
  speed() { return this.D.speed * (this.enraged ? 1.2 : 1); }
  ground(x, z) { return this.sys.game.world.getHeight(x, z); }
  awake() { return !this.dead && this.state !== 'sleep' && this.state !== 'return'; }

  wake() {
    if (this.dead || this.awake()) return;
    const g = this.sys.game;
    this.state = 'roar'; this.timer = 1.4; this.away = 0;
    g.audio.play('roar', { at: this.pos });
    g.cam.shake = 0.4;
    g.toast('bossWakes', { x: this.name }, 'bad');
    if (!this.sys.tipShown) { this.sys.tipShown = true; setTimeout(() => g.toast('bossTip', null), 1800); }
    g.emit('bossWake', this.id);
  }
  giveUp() {
    this.clearTel(); this.att = null; this.immune = false; this.sink = 0; this.lift = 0;
    this.state = 'return'; this.away = 0;
  }

  // ---------------------------------------------------------------- damage
  weaponDamage(tool) { return damageFor(tool, 'wolf'); }
  takeDamage(amount, from) {
    if (this.dead) return;
    const g = this.sys.game;
    if (this.immune) { g.ui.floatText(t('bossImmune'), this.pos.x, this.pos.y + 2.2, this.pos.z, '#ffd27a'); return; }
    if (!this.awake()) this.wake();
    amount = +amount.toFixed(3);
    this.hp = Math.max(0, +(this.hp - amount).toFixed(3));
    this.hitT = 0.22;
    g.fx.burst('hit', { x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z }, 10);
    g.ui.floatText(`-${amount}`, this.pos.x, this.pos.y + 2.6, this.pos.z, '#ff6b6b');
    void from;
    if (this.hp <= 0) { this.die(); return; }
    if (!this.enraged && this.hp <= this.maxHp * 0.5) {
      this.enraged = true;
      g.toast('bossEnraged', { x: this.name }, 'bad');
      g.audio.play('roar', { at: this.pos });
      g.cam.shake = 0.35;
    }
  }
  die() {
    this.dead = true; this.deadT = 0; this.immune = false; this.sink = 0; this.lift = 0;
    this.clearTel(); this.att = null;
    this.sys.onDefeat(this);
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.sys.game, P = g.player.pos;
    this.ph += dt;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.dead) {
      this.deadT += dt;
      const k = clamp(this.deadT / 0.8, 0, 1);
      if (this.m.kind === 'quad' || this.m.kind === 'bug') this.obj.rotation.z = k * Math.PI / 2 * 0.9;
      else this.obj.position.y = this.pos.y - k * 1.2;
      if (this.deadT > 2.4) this.obj.scale.setScalar(Math.max(0.001, this.D.scale * (1 - (this.deadT - 2.4) / 0.6)));
      return this.deadT > 3;
    }
    const dx = P.x - this.pos.x, dz = P.z - this.pos.z, d = Math.hypot(dx, dz);
    const dHome = Math.hypot(P.x - this.home.x, P.z - this.home.z);
    const playerOk = g.state === 'playing' && g.player.state === 'play' && !g.player.swimming;
    this.moving = false;
    switch (this.state) {
      case 'sleep':
        if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, +(this.hp + this.maxHp * REGEN * dt).toFixed(3));
        if (this.enraged && this.hp > this.maxHp * 0.6) this.enraged = false;
        if (playerOk && dHome < this.R) this.wake();
        break;
      case 'roar':
        this.timer -= dt; this.face(dx, dz, dt, 6);
        if (this.timer <= 0) { this.state = 'fight'; this.cd = 0.5; }
        break;
      case 'fight': this.fight(dt, d, dx, dz, P); break;
      case 'wind': this.windup(dt, P); break;
      case 'strike': this.strike(dt, P); break;
      case 'rec':
        this.timer -= dt;
        if (this.timer <= 0) { this.state = 'fight'; this.cd = (0.5 + Math.random() * 0.9) * (this.enraged ? 0.7 : 1); }
        break;
      case 'return': {
        const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, hd = Math.hypot(hx, hz);
        if (hd < 0.6) { this.state = 'sleep'; break; }
        this.face(hx, hz, dt, 5);
        this.step(hx / hd, hz / hd, Math.min(hd, this.D.speed * 0.6 * dt));
        if (playerOk && dHome < this.R * 0.8) this.wake();
        break;
      }
      default: break;
    }
    // leash: the boss gives up when you leave the arena (or die, or sail off)
    if (this.awake() && this.state !== 'strike') {
      if (!playerOk || dHome > this.R + LEASH) { this.away += dt; if (this.away > 2.5) this.giveUp(); } else this.away = 0;
    }
    // you cannot walk through a boss
    if (playerOk && this.sink < 0.5) {
      const min = this.D.radius + PLAYER_R + 0.15;
      if (d < min && d > 1e-3) { P.x = this.pos.x + dx / d * min; P.z = this.pos.z + dz / d * min; }
    }
    this.animate(dt);
    this.sync();
    return false;
  }
  face(dx, dz, dt, rate) { if (dx * dx + dz * dz > 1e-4) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), rate, dt); }
  inArena(x, z, pad = 0) { return (x - this.home.x) ** 2 + (z - this.home.z) ** 2 <= (this.R + pad) ** 2; }
  step(nx, nz, s) {
    const x = this.pos.x + nx * s, z = this.pos.z + nz * s;
    // stay in the arena (but a boss that was pushed out may always walk back)
    const hd = (q, r) => (q - this.home.x) ** 2 + (r - this.home.z) ** 2;
    if ((!this.inArena(x, z, 1) && hd(x, z) >= hd(this.pos.x, this.pos.z)) || this.ground(x, z) < 0.15) return false;
    this.pos.x = x; this.pos.z = z; this.pos.y = this.ground(x, z);
    this.moving = s > 1e-4;
    return true;
  }
  fight(dt, d, dx, dz, P) {
    this.cd -= dt;
    this.face(dx, dz, dt, 5);
    const reach = this.D.radius + 1.3;
    if (d > reach) {
      this.step(dx / d, dz / d, this.speed() * dt);
      this.gait += dt * this.speed() * 1.7;
    }
    if (this.cd > 0) return;
    const opts = this.D.attacks.filter(a => d >= ATTACKS[a].min && d <= ATTACKS[a].max);
    if (opts.length) this.begin(opts[Math.floor(Math.random() * opts.length)], P);
  }

  // ---------------------------------------------------------------- attacks
  begin(aid, P) {
    const g = this.sys.game, A = ATTACKS[aid];
    const at = { id: aid, A, wind: A.wind * (this.enraged ? 0.8 : 1), spots: [], line: null, hit: false };
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), S = this.pos;
    switch (A.kind) {
      case 'front': { const off = this.D.radius * 0.6 + A.r * 0.55; at.spots.push({ x: S.x + fx * off, z: S.z + fz * off, r: A.r }); break; }
      case 'ring': at.spots.push({ x: S.x, z: S.z, r: A.r }); break;
      case 'leap': { const q = this.clampIn(P.x, P.z); at.spots.push({ x: q.x, z: q.z, r: A.r }); at.from = { x: S.x, z: S.z }; break; }
      case 'burrow': at.spots.push({ x: P.x, z: P.z, r: A.r }); break;
      case 'multi': {
        at.spots.push({ x: P.x, z: P.z, r: A.r });
        for (let i = 1; i < A.n; i++) { const a = Math.random() * Math.PI * 2, dd = 2.8 + Math.random() * 2.6; at.spots.push({ x: P.x + Math.cos(a) * dd, z: P.z + Math.sin(a) * dd, r: A.r }); }
        break;
      }
      case 'line': case 'beam': {
        const yaw = Math.atan2(P.x - S.x, P.z - S.z);
        this.yaw = yaw;
        let len = A.len;
        if (A.kind === 'line') while (len > 2 && !this.inArena(S.x + Math.sin(yaw) * len, S.z + Math.cos(yaw) * len)) len -= 0.5;
        at.line = { x: S.x, z: S.z, yaw, len, w: A.w };
        break;
      }
      default: break;
    }
    this.att = at;
    this.makeTel();
    this.state = 'wind'; this.timer = at.wind;
    if (A.kind === 'burrow') this.immune = true;
    g.audio.play('growl', { at: this.pos });
  }
  clampIn(x, z) {
    const dx = x - this.home.x, dz = z - this.home.z, d = Math.hypot(dx, dz), R = this.R;
    return d <= R ? { x, z } : { x: this.home.x + dx / d * R, z: this.home.z + dz / d * R };
  }
  windup(dt, P) {
    const at = this.att;
    this.timer -= dt;
    const k = clamp(1 - this.timer / at.wind, 0, 1);
    if (at.A.kind === 'burrow') {
      this.sink = clamp(k * 3, 0, 1);
      // the mound follows you, then stops: that is the moment to move away
      if (this.timer > 0.65) { const q = this.clampIn(P.x, P.z); at.spots[0].x = q.x; at.spots[0].z = q.z; }
    }
    this.updateTel(k);
    if (this.timer <= 0) {
      this.state = 'strike';
      this.timer = STRIKE_T[at.A.kind] || 0.25;
      const g = this.sys.game;
      if (at.A.kind === 'burrow') { const s = at.spots[0]; this.pos.set(s.x, this.ground(s.x, s.z), s.z); }
      if (at.A.kind !== 'leap' && at.A.kind !== 'line') this.resolve();
      g.audio.play(at.A.kind === 'beam' ? 'thunder' : 'place', { at: this.pos });
    }
  }
  strike(dt, P) {
    const at = this.att, A = at.A;
    const T = STRIKE_T[A.kind] || 0.25;
    this.timer -= dt;
    const k = clamp(1 - this.timer / T, 0, 1);
    if (A.kind === 'leap') {
      const s = at.spots[0];
      this.pos.x = at.from.x + (s.x - at.from.x) * k; this.pos.z = at.from.z + (s.z - at.from.z) * k;
      this.pos.y = this.ground(this.pos.x, this.pos.z);
      this.lift = Math.sin(k * Math.PI) * 1.6;
      if (this.timer <= 0) { this.lift = 0; this.resolve(); }
    } else if (A.kind === 'line') {
      const L = at.line;
      const x = L.x + Math.sin(L.yaw) * L.len * k, z = L.z + Math.cos(L.yaw) * L.len * k;
      this.pos.set(x, this.ground(x, z), z);
      this.gait += dt * 20;
      this.moving = true;
      if (!at.hit && Math.hypot(P.x - x, P.z - z) < this.D.radius + PLAYER_R + 0.4) { at.hit = true; this.hurtPlayer(A.dmg, 8); }
    } else if (A.kind === 'burrow') {
      this.sink = 1 - k;
    }
    if (this.timer <= 0) {
      this.clearTel();
      this.immune = false; this.sink = 0; this.lift = 0;
      this.state = 'rec'; this.timer = A.rec * (this.enraged ? 0.8 : 1);
      this.att = null;
    }
  }
  // does the attack land on the player?
  resolve() {
    const g = this.sys.game, at = this.att, A = at.A, P = g.player.pos;
    for (const s of at.spots) {
      g.fx.burst('dust', { x: s.x, y: this.ground(s.x, s.z) + 0.2, z: s.z, color: this.D.model === 'guardian' ? 0x9ff6ff : 0xc8b8a0 }, 12);
      g.fx.burst('stone', { x: s.x, y: this.ground(s.x, s.z) + 0.3, z: s.z }, 5);
    }
    if (this.sys.game.dist(this.pos.x, this.pos.z) < 18) g.cam.shake = Math.max(g.cam.shake || 0, 0.3);
    if (at.hit) return;
    let hit = false;
    if (at.line) {
      const L = at.line, rx = P.x - L.x, rz = P.z - L.z;
      const along = rx * Math.sin(L.yaw) + rz * Math.cos(L.yaw), perp = Math.abs(rx * Math.cos(L.yaw) - rz * Math.sin(L.yaw));
      hit = along >= -0.5 && along <= L.len + 0.3 && perp <= L.w / 2 + PLAYER_R;
    } else hit = at.spots.some(s => (P.x - s.x) ** 2 + (P.z - s.z) ** 2 < (s.r + PLAYER_R) ** 2);
    if (hit) { at.hit = true; this.hurtPlayer(A.dmg, A.kind === 'ring' || A.kind === 'front' ? 6 : 4); }
  }
  hurtPlayer(dmg, knock) {
    const g = this.sys.game;
    if (g.isPlayerSafe()) return;
    g.damagePlayer(dmg, this);
    if (g.state === 'playing' && g.player.state === 'play') g.knockPlayer(this.pos, knock);
    g.emit('bossHit', this.id);
  }

  // ---------------------------------------------------------------- telegraphs
  makeTel() {
    this.clearTel();
    const at = this.att, grp = this.sys.telGroup;
    const add = (geo, mat, x, z, sx, sz, yaw = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, this.ground(x, z) + 0.12, z);
      m.scale.set(sx, 1, sz); m.rotation.y = yaw; m.renderOrder = 6;
      grp.add(m); this.tel.push(m);
      return m;
    };
    if (at.line) {
      const L = at.line;
      at.ghost = add(rectGeo, ghostMat, L.x, L.z, L.w, L.len, L.yaw);
      at.fill = [add(rectGeo, fillMat, L.x, L.z, L.w, 0.01, L.yaw)];
      // a little end cap so the length reads clearly
      add(edgeGeo, edgeMat, L.x + Math.sin(L.yaw) * L.len, L.z + Math.cos(L.yaw) * L.len, L.w / 2, L.w / 2);
    } else {
      at.fill = [];
      at.edge = [];
      for (const s of at.spots) { at.edge.push(add(edgeGeo, edgeMat, s.x, s.z, s.r, s.r)); at.fill.push(add(discGeo, fillMat, s.x, s.z, 0.01, 0.01)); }
    }
  }
  updateTel(k) {
    const at = this.att;
    if (!at || !at.fill) return;
    if (at.line) { at.fill[0].scale.z = Math.max(0.01, at.line.len * k); return; }
    at.spots.forEach((s, i) => {
      const y = this.ground(s.x, s.z) + 0.12;
      at.fill[i].position.set(s.x, y, s.z); at.edge[i].position.set(s.x, y, s.z);
      at.fill[i].scale.set(Math.max(0.01, s.r * k), 1, Math.max(0.01, s.r * k));
    });
  }
  clearTel() { for (const m of this.tel) m.removeFromParent(); this.tel = []; }

  // ---------------------------------------------------------------- animation
  animate(dt) {
    const m = this.m, mv = this.moving ? 1 : 0;
    const k = this.state === 'wind' && this.att ? clamp(1 - this.timer / this.att.wind, 0, 1) : 0;
    const hit = this.state === 'strike' ? 1 : 0;
    const asleep = this.state === 'sleep' ? 1 : 0;
    const sw = Math.sin(this.gait);
    const breathe = Math.sin(this.ph * 2) * 0.02;
    m.body.rotation.x = -0.18 * k + 0.22 * hit + 0.05 * asleep;
    if (m.head) m.head.rotation.x = -0.35 * k + 0.3 * hit + 0.35 * asleep;
    if (m.jaw) m.jaw.rotation.x = 0.5 * Math.max(k, hit);
    if (m.kind === 'quad') {
      const off = [0, Math.PI, Math.PI, 0];
      m.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.gait + off[i]) * 0.6 * mv; });
      m.body.position.y = m.baseY * (1 - 0.25 * asleep) + Math.abs(sw) * 0.05 * mv + breathe;
      if (m.tail) m.tail.rotation.y = Math.sin(this.ph * (2 + 3 * k)) * 0.35;
    } else if (m.kind === 'bug') {
      m.legs.forEach((l, i) => { l.rotation.y = Math.sin(this.gait * 1.5 + i * 1.3) * 0.35 * mv; });
      m.claws.forEach((c, i) => { c.rotation.y = (i ? 1 : -1) * (0.25 * k - 0.35 * hit) + Math.sin(this.ph * 3 + i) * 0.06; });
      if (m.tail) m.tail.rotation.x = -0.4 * k + 0.6 * hit * (this.att && this.att.id === 'sting' ? 1 : 0.3);
      m.body.position.y = m.baseY * (1 - 0.3 * asleep) + breathe;
    } else if (m.kind === 'biped') {
      m.legs[0].rotation.x = sw * 0.5 * mv; m.legs[1].rotation.x = -sw * 0.5 * mv;
      for (const a of m.arms) a.rotation.x = -sw * 0.35 * mv * (a === m.arms[0] ? 1 : -1) - 2.4 * k + 0.4 * hit;
      m.body.position.y = m.baseY + Math.abs(sw) * 0.05 * mv + breathe - 0.15 * asleep;
    } else {
      m.body.position.y = m.baseY + Math.sin(this.ph * 1.5) * 0.15 - 0.6 * asleep;
      m.arms.forEach((a, i) => { a.position.y = 0.6 + Math.sin(this.ph * 2 + i * 2) * 0.12 + 1.2 * k - 0.6 * hit; a.rotation.y = this.ph * (i ? -0.5 : 0.5); });
      if (m.ring) m.ring.rotation.z += dt * (0.8 + 4 * k);
    }
    for (const gm of m.glow) gm.visible = !asleep || this.m.kind === 'quad' || Math.sin(this.ph * 1.2) > 0;
    const pulse = this.hitT > 0 ? 1.06 : 1;
    this.obj.scale.setScalar(this.D.scale * pulse * (this.enraged ? 1.05 : 1));
  }
  sync() {
    this.obj.position.set(this.pos.x, this.pos.y + this.lift - this.sink * this.D.scale * 2.2, this.pos.z);
    this.obj.rotation.y = this.yaw;
    this.obj.visible = this.sink < 0.98;
  }
  remove() { this.clearTel(); this.obj.removeFromParent(); }
}

export class Bosses {
  constructor(game) {
    this.game = game;
    this.key = 'boss';
    this.name = 'bosses';
    this.group = new THREE.Group(); this.group.name = 'bosses';
    this.telGroup = new THREE.Group();
    game.scene.add(this.group); game.scene.add(this.telGroup);
    this.list = [];
    this.defeated = {};
    this.tipShown = false;
    const hud = document.getElementById('hud') || document.body;
    this.bar = document.createElement('div');
    this.bar.id = 'bossbar';
    this.bar.innerHTML = '<b></b><div class="bb"><i></i></div>';
    hud.appendChild(this.bar);
  }
  serialize() { return { d: this.defeated, tip: this.tipShown ? 1 : 0 }; }
  restore(d) { this.defeated = (d && d.d) || {}; this.tipShown = !!(d && d.tip); }
  newGame() { this.defeated = {}; this.tipShown = false; this.spawn(this.game.world); }
  afterLoad() { this.spawn(this.game.world); }
  onWorld(w) { this.spawn(w); }

  maxHpFor(id) {
    const D = BOSSES[id];
    if (!D.gate) return D.hp;
    const n = this.game.ancients ? this.game.ancients.coresPlaced() : 0;
    return +(D.hp * (1 - 0.15 * n)).toFixed(2);
  }
  isDefeated(id) { return !!this.defeated[id]; }
  get count() { return Object.keys(this.defeated).length; }

  clear() { for (const b of this.list) b.remove(); this.list = []; this.bar.style.display = 'none'; }
  spawn(w) {
    this.clear();
    if (!w || !w.landmarks) return;
    for (const [id, D] of Object.entries(BOSSES)) {
      if (D.loc !== w.loc || this.defeated[id]) continue;
      if (D.gate && !(this.game.ancients && this.game.ancients.gateOpen)) continue;
      const L = w.landmarks.list.find(l => l.id === D.site);
      if (L) this.list.push(new Boss(this, id, L));
    }
  }
  // the Gate opens: the Guardian steps out
  summonGuardian() {
    const w = this.game.world;
    if (this.defeated.guardian || this.list.some(b => b.id === 'guardian') || w.loc !== 'ancient') return null;
    const L = w.landmarks.list.find(l => l.id === BOSSES.guardian.site);
    if (!L) return null;
    const b = new Boss(this, 'guardian', L);
    this.list.push(b);
    this.game.audio.play('roar', { at: b.pos });
    this.game.toast('bossWakes', { x: b.name }, 'bad');
    return b;
  }
  onDefeat(b) {
    const g = this.game;
    this.defeated[b.id] = g.world.sky.day;
    for (const [id, n] of Object.entries(b.D.loot)) g.give(id, n, { x: b.pos.x, y: b.pos.y + 1, z: b.pos.z });
    g.fx.burst('sparkle', { x: b.pos.x, y: b.pos.y + 1.5, z: b.pos.z }, 30);
    g.audio.play('levelUp');
    g.ui.discover(t('bossDown', { x: b.name }), t('bossDownSub', { n: this.count, m: Object.keys(BOSSES).length }));
    g.emit('bossDefeated', b.id);
    this.bar.style.display = 'none';
    setTimeout(() => { if (g.state === 'playing') g.saveGame(false, true); }, 400);
  }

  update(dt) {
    if (!this.list.length) return;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if (b.update(dt)) { b.remove(); this.list.splice(i, 1); }
    }
    this.updateBar();
  }
  active() {
    const g = this.game;
    let best = null, bd = 60;
    for (const b of this.list) { if (!b.awake()) continue; const d = g.dist(b.pos.x, b.pos.z); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  updateBar() {
    const b = this.active();
    if (!b) { if (this.bar.style.display !== 'none') this.bar.style.display = 'none'; return; }
    this.bar.style.display = 'block';
    const label = `${b.name}${b.enraged ? ' — ' + t('enraged') : ''}`;
    const nm = this.bar.firstChild;
    if (nm.textContent !== label) nm.textContent = label;
    this.bar.querySelector('i').style.width = `${Math.max(0, b.hp / b.maxHp) * 100}%`;
    this.bar.classList.toggle('enraged', b.enraged);
  }
  nearest(P, range) {
    let best = null, bd = range;
    for (const b of this.list) { if (b.dead || b.sink > 0.5) continue; const d = Math.hypot(b.pos.x - P.x, b.pos.z - P.z) - b.D.radius; if (d < bd) { bd = d; best = b; } }
    return best;
  }
  actions(add, P, mode) {
    if (mode !== 'land' || !this.list.length) return;
    const b = this.nearest(P, 3.2);
    if (b) add('attackBoss', `${t('attack')} ${b.name}`, { img: this.game.weaponIcon(), glyph: GLYPH.fist, run: () => this.game.attack(b) });
  }
  pickables() { return [this.group]; }
  mapDots(dot) { for (const b of this.list) if (!b.dead) dot(b.pos.x, b.pos.z, b.awake() ? '#ff2a2a' : '#a02020', 5); }
  journalLine() { return t('bossCount', { n: this.count, m: Object.keys(BOSSES).length }); }
  onEvent(ev) { if (ev === 'died') for (const b of this.list) if (b.awake()) b.giveUp(); }
}
void esc;

addStrings({
  boss_alpha_panther: ['Alpha Panther', '黑豹首领'],
  boss_matriarch: ['Swamp Matriarch', '沼泽巨鳄母'],
  boss_scorpion_king: ['Scorpion King', '蝎子王'],
  boss_frost_bear: ['Frost Bear', '霜熊'],
  boss_magma_golem: ['Magma Golem', '熔岩魔像'],
  boss_guardian: ['The Guardian', '守卫者'],
  bossWakes: ['{x} wakes!', '{x}醒了！'],
  bossTip: ['Boss tip: every attack is marked in red on the ground first. Step out of it, then hit back while it recovers.', '首领提示：每次攻击前地面都会先出现红色标记。离开红圈，趁它恢复时反击。'],
  bossEnraged: ['{x} is enraged! Its attacks come faster.', '{x}被激怒了！攻击变快了。'],
  enraged: ['enraged', '狂怒'],
  bossImmune: ['Underground!', '在地下！'],
  bossDown: ['{x} defeated!', '击败了{x}！'],
  bossDownSub: ['Bosses defeated: {n}/{m}', '已击败首领：{n}/{m}'],
  bossCount: ['Bosses defeated: {n}/{m}', '已击败首领：{n}/{m}'],
  panther_fang: ['Panther Fang', '黑豹獠牙'], d_panther_fang: ['A trophy from the Alpha Panther of the jungle.', '丛林黑豹首领的战利品。'],
});
