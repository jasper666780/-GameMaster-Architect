// People: the characters of Port Haven and the islands. They walk around,
// keep shop hours, remember you (friendship 0–100), take gifts, share rumours
// about the archipelago, offer services and requests, and some of them can be
// persuaded to move to your island.
import * as THREE from 'three';
import { buildCharacter, setGear } from '../models/character.js';
import { Animator } from '../player/animator.js';
import { PEOPLE, TOWNSFOLK } from '../data/people.js';
import { CITY_WANDER } from '../world/citymap.js';
import { ITEMS } from './inventory.js';
import { iconSource, ICONS } from '../ui/icons.js';
import { t, addStrings } from '../ui/i18n.js';
import { esc } from '../ui/ui.js';
import { clamp, dampAngle, RNG } from '../core/math.js';

const OPEN = 6, CLOSE = 22;            // shop hours
const WALK = 1.35;
export const TRUST_LEVELS = [0, 10, 30, 60, 90];

// portraits: the head of each person, rendered on first use
for (const [id, P] of Object.entries(PEOPLE)) iconSource('npc_' + id, () => portrait(P.look), [0, 0.15, 1], 0);
iconSource('npc_townsfolk', () => portrait(randomLook(new RNG(5))), [0, 0.15, 1], 0);
export function portrait(look) {
  const ch = buildCharacter(look);
  const head = ch.J.head;
  head.parent.remove(head);
  head.position.set(0, 0, 0);
  const g = new THREE.Group(); g.add(head);
  return g;
}
const SHIRTS = [0xd8402a, 0x2f9bb8, 0x6a9a3a, 0xe8a020, 0x8a5aa8, 0xf0e8d8, 0x3a5a8a, 0xb05a3a];
const SKINS = [0xf4cfa8, 0xe8b48a, 0xc8946a, 0x9a6a4a, 0x6a4028];
const HAIRS = [0x1a1a1a, 0x3a2010, 0x8a5a2a, 0xe8c060, 0xd8d8d0];
export function randomLook(rng) {
  const s = rng.pick(SHIRTS), sk = rng.pick(SKINS);
  return { shirt: s, shirtD: s, shirtL: s, vest: rng.pick(SHIRTS), pants: rng.pick([0x3a3a40, 0x5a4a3a, 0x3a4a6a]), hair: rng.pick(HAIRS), skin: sk, skinD: sk, hatStyle: rng.pick(['none', 'none', 'cap', 'bun', 'hat']), hat: rng.pick([0xd8b77a, 0x2f6f9a, 0xe8a020]) };
}

// one walking, talking character
export class NPC {
  constructor(sys, id, def, x, z, yaw, look) {
    this.sys = sys; this.id = id; this.def = def || {};
    const w = sys.game.world;
    this.char = buildCharacter(look || (def && def.look));
    setGear(this.char, { armor: false, bigpack: false });
    for (const m of this.char.gear.smallpack) m.visible = false;
    this.char.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.anim = new Animator(this.char.J);
    this.root = this.char.root;
    this.pos = new THREE.Vector3(x, w.getHeight(x, z), z);
    this.yaw = yaw || 0;
    this.post = { x, z, yaw: yaw || 0 };
    this.target = null; this.wait = 1 + Math.random() * 3; this.speed = 0;
    this.visible = true;
    this.tool = null;
    this.tap = { pos: this.pos, range: 2.6, interact: () => sys.talk(this), valid: () => this.visible };
    this.root.userData.sys = this.tap;
    sys.group.add(this.root);
    this.sync();
  }
  setVisible(v) { this.visible = v; this.root.visible = v; }
  walkTo(x, z) { this.target = { x, z }; this.detour = null; this.tries = 0; this.stuckT = 0; }
  update(dt, P) {
    if (!this.visible) return;
    const w = this.sys.game.world;
    let moving = false;
    if (this.target) {
      // a detour leads round whatever blocked the straight way
      if (this.detour && ((this.detour.t -= dt) <= 0 || Math.hypot(this.detour.x - this.pos.x, this.detour.z - this.pos.z) < 0.4)) this.detour = null;
      const tg = this.detour || this.target;
      const dx = tg.x - this.pos.x, dz = tg.z - this.pos.z, d = Math.hypot(dx, dz);
      if (!this.detour && (d < 0.35 || this.talking)) { if (d < 0.35) { this.target = null; this.tries = 0; } }
      else if (!this.talking) {
        const sp = (this.run ? 3.2 : WALK) * (this.slow || 1);
        this.pos.x += dx / d * sp * dt; this.pos.z += dz / d * sp * dt;
        this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
        const before = this.pos.clone();
        w.colliders.resolve(this.pos, 0.32);
        if (before.distanceToSquared(this.pos) > 1e-6) this.stuckT = (this.stuckT || 0) + dt; else this.stuckT = 0;
        if (this.stuckT > 0.6) this.stepAround(dx / d, dz / d);
        moving = true;
      }
    }
    const dP = Math.hypot(P.x - this.pos.x, P.z - this.pos.z);
    if (!moving && (dP < 3.5 || this.talking)) this.yaw = dampAngle(this.yaw, Math.atan2(P.x - this.pos.x, P.z - this.pos.z), 5, dt);
    else if (!moving && this.post && !this.wander) this.yaw = dampAngle(this.yaw, this.post.yaw, 2, dt);
    this.speed = moving ? WALK : 0;
    this.pos.y = w.getHeight(this.pos.x, this.pos.z);
    this.anim.update(dt, { speed: this.speed * (this.run ? 2.4 : 1), grounded: true, wading: false, swimming: false });
    this.sync();
    return moving;
  }
  // blocked (a hut, a tree, a rock): try a point to one side of the way
  // ahead, then the other; after a few tries, stop where you are
  stepAround(ux, uz) {
    const w = this.sys.game.world;
    this.stuckT = 0;
    this.tries = (this.tries || 0) + 1;
    this.detour = null;
    if (this.tries <= 6) {
      const first = this.tries % 2 ? 1 : -1;
      for (const s of [first, -first]) {
        for (const r of [2.4, 3.8]) {
          const x = this.pos.x - uz * s * r + ux * 0.8, z = this.pos.z + ux * s * r + uz * 0.8;
          if (w.getHeight(x, z) > 0.3 && w.colliders.free(x, z, 0.45)) { this.detour = { x, z, t: 3 }; break; }
        }
        if (this.detour) break;
      }
    }
    if (!this.detour) { this.target = null; this.tries = 0; }
  }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
  dispose() { this.sys.group.remove(this.root); this.root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
}

export class People {
  constructor(game) {
    this.game = game;
    this.key = 'ppl';
    this.name = 'people';
    this.defs = PEOPLE;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.npcs = [];
    this.rel = {};          // id -> { trust, met, chat (day), gift (day), asked, done }
    this.flags = {};        // wenRescued…
    this.labelBox = null;
  }
  newGame() { this.rel = {}; this.flags = {}; this.clearLoc(); }
  serialize() { return { rel: this.rel, flags: this.flags }; }
  restore(d) { this.rel = (d && d.rel) || {}; this.flags = (d && d.flags) || {}; }
  afterLoad() { this.spawnFor(this.game.world.loc); }
  onWorld(w) { this.spawnFor(w.loc); }
  clearLoc() { for (const n of this.npcs) n.dispose(); this.npcs = []; }
  r(id) { return this.rel[id] || (this.rel[id] = { trust: 0 }); }
  trust(id) { return id ? (this.rel[id] ? this.rel[id].trust : 0) : 0; }
  trustLevel(id) { const v = this.trust(id); let k = 0; TRUST_LEVELS.forEach((x, i) => { if (v >= x) k = i; }); return k; }
  addTrust(id, n, quiet) {
    const r = this.r(id), lv = this.trustLevel(id);
    r.trust = clamp(r.trust + (n > 0 ? n * this.game.modMul('trust') : n), 0, 100);
    const nl = this.trustLevel(id);
    if (nl > lv && !quiet) { this.game.toast('trustUp', { x: t('n_' + id), y: t('tl' + nl) }, 'good'); this.game.audio.play('tame'); this.game.emit('trust', id, nl); }
  }
  discount(id) { const v = this.trust(id); return v >= 60 ? 0.8 : v >= 30 ? 0.9 : 1; }

  // ---------------------------------------------------------------- spawning
  spawnFor(loc) {
    this.clearLoc();
    const g = this.game, w = g.world;
    if (loc === 'city' && w.city) {
      const city = w.city;
      for (const [id, P] of Object.entries(PEOPLE)) {
        if (P.lot) {
          const L = city.lot(P.lot);
          const n = new NPC(this, id, P, L.door.x, L.door.z, L.door.yaw);
          n.kind = 'keeper';
          this.npcs.push(n);
        } else if (P.recruit && !this.r(id).joined) {
          const [x, z] = P.spot;
          const n = new NPC(this, id, P, x, z, Math.random() * 6);
          n.kind = 'recruit'; n.wander = 4;
          this.npcs.push(n);
        }
      }
      if (this.flags.wenRescued) { const n = new NPC(this, 'wen', PEOPLE.wen, 3, 62, Math.PI); n.kind = 'keeper'; this.npcs.push(n); }
      const rng = new RNG(77);
      for (let i = 0; i < TOWNSFOLK; i++) {
        const p = rng.pick(CITY_WANDER);
        const n = new NPC(this, 'townsfolk', { job: 'townsfolk' }, p[0] + rng.range(-2, 2), p[1] + rng.range(-2, 2), 0, randomLook(rng));
        n.kind = 'walker'; n.wander = 99; n.line = i;
        this.npcs.push(n);
      }
    } else {
      // people out on the islands
      for (const [id, P] of Object.entries(PEOPLE)) {
        if (P.island !== loc) continue;
        if (id === 'wen' && this.flags.wenRescued) continue;
        const L = w.landmarks.list.find(l => l.id === P.site);
        if (!L) continue;
        const n = new NPC(this, id, P, L.x + 2.5, L.z + 1.5, 0);
        n.kind = 'island';
        this.npcs.push(n);
      }
    }
    for (const sy of g.systems) if (sy.spawnPeople && sy !== this) sy.spawnPeople(loc);
  }
  pickables() { return this.npcs.filter(n => n.visible).map(n => n.root); }
  collide(pos, r) {
    for (const n of this.npcs) {
      if (!n.visible) continue;
      const dx = pos.x - n.pos.x, dz = pos.z - n.pos.z, d = Math.hypot(dx, dz), m = r + 0.3;
      if (d < m && d > 1e-4) { pos.x = n.pos.x + dx / d * m; pos.z = n.pos.z + dz / d * m; }
    }
  }
  isOpen(n) {
    const h = this.game.world.sky.hour;
    if (n.kind === 'keeper') return n.def.lot === 'inn' || (h >= OPEN && h < CLOSE);
    if (n.kind === 'walker' || n.kind === 'recruit') return h >= 7 && h < 21;
    if (n.kind === 'settler') return !this.game.settlement || this.game.settlement.awake(n);
    return true;
  }

  update(dt) {
    const g = this.game, P = g.player.pos;
    for (const n of this.npcs) {
      const open = this.isOpen(n);
      if (open !== n.visible) n.setVisible(open);
      if (!n.visible) continue;
      if (n.wander && !n.target && !n.talking) {
        n.wait -= dt;
        if (n.wait <= 0) {
          n.wait = 3 + Math.random() * 7;
          if (n.kind === 'walker') { const p = CITY_WANDER[Math.floor(Math.random() * CITY_WANDER.length)]; n.walkTo(p[0] + (Math.random() - 0.5) * 4, p[1] + (Math.random() - 0.5) * 4); }
          else { const a = Math.random() * 6.28, r = Math.random() * n.wander; n.walkTo(n.post.x + Math.cos(a) * r, n.post.z + Math.sin(a) * r); }
        }
      }
      if (Math.hypot(n.pos.x - P.x, n.pos.z - P.z) < 70) n.update(dt, P);
    }
    this.updateLabels();
  }

  // floating names over nearby people
  updateLabels() {
    const g = this.game, ui = g.ui;
    if (!this.labelBox) { this.labelBox = document.createElement('div'); this.labelBox.id = 'labels'; ui.hud.appendChild(this.labelBox); this.labelEls = []; }
    const P = g.player.pos, cam = g.camera, W = window.innerWidth, H = window.innerHeight, v = this._v || (this._v = new THREE.Vector3());
    const list = [];
    for (const n of this.npcs) {
      if (!n.visible) continue;
      const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z);
      if (d > 12) continue;
      list.push([n, d]);
    }
    for (const sy of g.systems) if (sy.labels) sy.labels(list, P);
    list.sort((a, b) => a[1] - b[1]);
    let k = 0;
    for (const [n] of list.slice(0, 8)) {
      v.set(n.pos.x, n.pos.y + (n.labelY || 2.25), n.pos.z).project(cam);
      if (v.z > 1) continue;
      let el = this.labelEls[k];
      if (!el) { el = document.createElement('div'); el.className = 'nlabel'; this.labelBox.appendChild(el); this.labelEls[k] = el; }
      const txt = n.labelText ? n.labelText() : this.labelFor(n);
      if (el._t !== txt) { el.innerHTML = txt; el._t = txt; }
      el.style.display = '';
      el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(0)}px, ${((1 - v.y) / 2 * H).toFixed(0)}px) translate(-50%, -100%)`;
      k++;
    }
    for (; k < this.labelEls.length; k++) this.labelEls[k].style.display = 'none';
  }
  labelFor(n) {
    const g = this.game;
    const mark = g.quests ? g.quests.markFor(n.id) : '';
    const job = n.def.recruit ? t('r_' + n.def.recruit) : t('j_' + (n.def.job || 'townsfolk'));
    return `${mark ? `<i class="qm ${mark}">${mark === 'turnin' ? '✔' : '!'}</i>` : ''}<b>${esc(t('n_' + n.id))}</b><small>${esc(job)}</small>`;
  }
  hideLabels() { if (this.labelEls) for (const el of this.labelEls) el.style.display = 'none'; }

  actions(add, P, mode) {
    if (mode !== 'land') return;
    let best = null, bd = 2.8;
    for (const n of this.npcs) { if (!n.visible) continue; const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z); if (d < bd) { bd = d; best = n; } }
    if (best) add('talk', t('talkTo', { x: t('n_' + best.id) }), { img: ICONS['npc_' + (best.id === 'townsfolk' ? 'townsfolk' : best.id)], pri: 8, run: () => this.talk(best) });
  }

  // ---------------------------------------------------------------- conversation
  talk(n) {
    const g = this.game;
    if (g.ui.modal) return;
    g.faceToward(n.pos.x, n.pos.z);
    n.talking = true;
    g.player.anim.play('talk');
    n.anim.play('talk');
    g.audio.play('talk');
    const r = n.id === 'townsfolk' ? null : this.r(n.id);
    let line;
    if (n.id === 'townsfolk') line = t('ch_townsfolk_' + (n.line % 4));
    else if (!r.met) {
      r.met = true;
      line = t(n.kind === 'settler' ? 'hi_settler' : n.def.recruit ? 'hi_recruit' : 'hi_' + n.id);
      this.addTrust(n.id, 2, true);
      g.emit('meet', n.id);
    } else line = this.greeting(n);
    this.openDialog(n, line);
  }
  greeting(n) {
    const lv = this.trustLevel(n.id);
    return t('greet' + Math.min(lv, 3), { x: t('n_' + n.id) });
  }
  openDialog(n, line) {
    const g = this.game, ui = g.ui;
    const id = n.id, def = n.def, opts = [];
    const day = g.world.sky.day;
    if (id !== 'townsfolk') {
      const r = this.r(id);
      opts.push({ label: t('optChat'), run: () => {
        const k = Math.floor(Math.random() * 3);
        const pool = n.kind === 'settler' ? 'ch_settler_' : def.recruit ? 'ch_recruit_' : 'ch_' + id + '_';
        if (r.chat !== day) { r.chat = day; this.addTrust(id, 3); }
        g.audio.play('talk');
        this.openDialog(n, t(pool + k));
      } });
      if (def.shop) opts.push({ label: t('optTrade'), run: () => { ui.closeModal(); g.economy.openShop(def.shop, id); } });
      // requests, deliveries and story from the quest system
      if (g.quests) for (const o of g.quests.dialogOptions(id, n)) opts.push(o);
      for (const sy of g.systems) if (sy.dialogOptions && sy !== g.quests) for (const o of sy.dialogOptions(id, n)) opts.push(o);
      for (const o of this.serviceOptions(n)) opts.push(o);
      if (def.rumour) opts.push({ label: t('optIslands'), run: () => this.openDialog(n, this.rumour(id)) });
      opts.push({ label: t('optGift'), off: r.gift === day, run: () => this.openGift(n) });
    }
    opts.push({ label: t('optBye'), alt: true, run: () => ui.closeModal() });
    const lv = id === 'townsfolk' ? 0 : this.trustLevel(id);
    const hearts = id === 'townsfolk' ? '' : `<span class="trust">${'♥'.repeat(lv)}${'♡'.repeat(4 - lv)}</span> ${esc(t('tl' + lv))} · ${this.trust(id)}`;
    const job = def.recruit ? t('r_' + def.recruit) : t('j_' + (def.job || 'townsfolk'));
    const m = ui.openModal('dialog', `<div class="dlg"><div class="who"><img src="${ICONS['npc_' + id] || ''}" alt=""><div class="rc-main"><b style="font-size:20px">${esc(t('n_' + id))}</b><small>${esc(job)}</small><small>${hearts}</small></div>
      <button class="x" aria-label="${esc(t('close'))}">✕</button></div><div class="say">${esc(line)}</div><div class="opts">${opts.map((o, i) => `<button class="btn small ${o.alt ? 'alt' : ''}" data-o="${i}" ${o.off ? 'disabled' : ''}>${esc(o.label)}</button>`).join('')}</div></div>`, true, () => { n.talking = false; });
    m.querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => { ui.click(); opts[+b.dataset.o].run(); }));
  }
  rumour(id) {
    const g = this.game, loc = this.defs[id].rumour;
    if (!loc) return t('noRumour');
    if (!g.known[loc]) {
      if (this.trust(id) >= 10) { g.known[loc] = true; delete g.rumours[loc]; g.toast('chartMarked', { x: t('loc_' + loc) }, 'good'); g.emit('learnIsland', loc); return t('rum_' + loc) + ' ' + t('markedOnChart'); }
      g.rumours[loc] = loc;
      return t('rum_' + loc) + ' ' + t('trustForChart');
    }
    return t('rum_' + loc);
  }
  openGift(n) {
    const g = this.game, ui = g.ui, likes = n.def.likes || [];
    const rows = g.inv.slots.map((s, i) => (s && ITEMS[s.id].cat !== 'quest' ? `<button class="slot" data-g="${i}">${ui.slotHTML(s, i, false)}${likes.includes(s.id) ? '<span class="like">♥</span>' : ''}</button>` : '')).join('');
    const m = ui.openModal('dialog', `<div class="dlg"><h2><span>${esc(t('giftTo', { x: t('n_' + n.id) }))}</span><button class="x">✕</button></h2><p class="muted">${esc(t('giftHint', { x: likes.map(l => t(l)).join(', ') }))}</p><div class="bag">${rows}</div>
      <div class="opts"><button class="btn small alt" id="gf-back">${esc(t('back'))}</button></div></div>`, true, () => { n.talking = false; });
    m.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => {
      const s = g.inv.slots[+b.dataset.g]; if (!s) return;
      const loved = likes.includes(s.id);
      if (s === g.eqRef && s.count <= 1) g.equip(-1);
      g.inv.removeAt ? g.inv.removeAt(+b.dataset.g, 1) : (s.count -= 1, s.count <= 0 && (g.inv.slots[+b.dataset.g] = null), g.inv.changed());
      this.r(n.id).gift = g.world.sky.day;
      this.addTrust(n.id, loved ? 10 : 3);
      g.audio.play(loved ? 'tame' : 'pickup');
      g.emit('gift', n.id, s.id);
      this.openDialog(n, t(loved ? 'giftLoved' : 'giftThanks'));
    }));
    m.querySelector('#gf-back').addEventListener('click', () => { ui.click(); this.openDialog(n, this.greeting(n)); });
  }
  // jobs that do something for you right now
  serviceOptions(n) {
    const g = this.game, out = [], id = n.id, h = g.world.sky.hour;
    if (id === 'ines') {
      const cost = 12;
      out.push({ label: t('optTreat', { n: cost }), off: g.coins < cost, run: () => {
        if (!g.spendCoins(cost)) return;
        g.stats.hp = g.stats.maxHp;
        if (g.needs) g.needs.cureAll();
        g.audio.play('heal'); g.fx.burst('sparkle', { x: g.player.pos.x, y: g.player.pos.y + 1.2, z: g.player.pos.z }, 14);
        g.ui.dirty = true;
        this.openDialog(n, t('treated'));
      } });
    }
    if (id === 'lena' && (h >= 19 || h < 6)) {
      const cost = 10;
      out.push({ label: t('optRoom', { n: cost }), off: g.coins < cost, run: () => { if (g.spendCoins(cost)) { g.ui.closeModal(); g.sleepAt('inn'); } } });
    }
    if (id === 'odile') {
      const unknown = Object.keys(g.rumours).filter(l => !g.known[l]);
      for (const loc of unknown.slice(0, 2)) {
        const cost = 30;
        out.push({ label: t('optChart', { x: t('loc_' + loc), n: cost }), off: g.coins < cost, run: () => {
          if (!g.spendCoins(cost)) return;
          g.known[loc] = true; delete g.rumours[loc];
          g.toast('chartMarked', { x: t('loc_' + loc) }, 'good'); g.emit('learnIsland', loc);
          this.openDialog(n, t('chartSold'));
        } });
      }
      if (!g.flags.ferry && this.trust('odile') >= 20) out.push({ label: t('optFerry'), run: () => { g.flags.ferry = true; this.openDialog(n, t('ferryOpen')); } });
    }
    return out;
  }
  onDay() {
    // friendships slowly fade if you never visit (never below the level reached)
    for (const [id, r] of Object.entries(this.rel)) if (r.met && r.trust > 0 && Math.random() < 0.15) { const floor = TRUST_LEVELS[this.trustLevel(id)]; r.trust = Math.max(floor, r.trust - 1); }
  }
}

addStrings({
  talkTo: ['Talk to {x}', '和{x}交谈'], optChat: ['Chat', '聊天'], optTrade: ['Trade', '交易'], optIslands: ['Ask about the islands', '打听岛屿'], optGift: ['Give a gift', '送礼物'], optBye: ['Goodbye', '再见'],
  greet0: ['Hello again, stranger.', '又见面了，陌生人。'], greet1: ['Good to see you!', '见到你真好！'], greet2: ['There\'s my favourite castaway!', '我最喜欢的漂流者来了！'], greet3: ['My friend! What can I do for you?', '我的朋友！我能为你做什么？'],
  tl0: ['Stranger', '陌生人'], tl1: ['Acquaintance', '相识'], tl2: ['Friend', '朋友'], tl3: ['Close friend', '好友'], tl4: ['Best friend', '挚友'],
  trustUp: ['{x} is now your {y}!', '{x}现在是你的{y}！'], giftTo: ['A gift for {x}', '送给{x}的礼物'], giftHint: ['Loves: {x}', '喜欢：{x}'], back: ['Back', '返回'],
  giftLoved: ['Oh! This is exactly what I wanted. Thank you!', '哦！这正是我想要的。谢谢你！'], giftThanks: ['That\'s kind of you. Thanks.', '你真好，谢谢。'],
  noRumour: ['I don\'t know much about the islands, sorry.', '我对那些岛了解不多，抱歉。'], markedOnChart: ['(Marked on your sea chart.)', '（已标在你的航海图上。）'],
  trustForChart: ['(Become better friends and they will mark it on your chart — or buy a chart at the harbour.)', '（关系更好时他们会帮你标在海图上——或在港务处买海图。）'],
  chartMarked: ['{x} added to your sea chart!', '{x}已加入航海图！'], optTreat: ['Treatment: full health, cure ailments ({n}¢)', '治疗：回满生命、治愈病症（{n}金币）'], treated: ['There. Rest a little and drink water.', '好了。休息一下，多喝水。'],
  optRoom: ['Rent a room for the night ({n}¢)', '租一晚房间（{n}金币）'], optChart: ['Buy chart: {x} ({n}¢)', '购买海图：{x}（{n}金币）'], chartSold: ['There you go. Fair winds.', '给你。一路顺风。'],
  optFerry: ['Could the ferry stop at my island?', '渡船能停靠我的岛吗？'], ferryOpen: ['For you? Sure. The ferry will call at your pier from now on.', '为了你？当然。从现在起渡船会停靠你的码头。'],
});
