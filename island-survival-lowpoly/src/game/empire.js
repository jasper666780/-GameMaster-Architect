// The endgame: an archipelago company run from a Headquarters on the home
// island. The headquarters unlocks outposts on the wild islands, which make
// that island's goods every day (whether or not you are there); cargo ships
// commissioned at the headquarters sail out on their own, load an outpost's
// goods and bring them back to the settlement stockpile. Grand projects are
// big material sinks with lasting bonuses, and each one shows up on the
// headquarters building.
import { STRUCTURE_GEO } from '../models/structures.js';
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

// what an outpost makes per day at level 1 (fractions are a daily chance)
export const OUTPOST_YIELD = {
  jungle: { wood: 3, banana: 1.5, herb: 0.6, cocoa: 0.5, feather: 0.3 },
  swamp: { fiber: 3, herb: 1.2, mushroom: 1, rice: 0.6 },
  desert: { sand: 3, salt: 1, cactus_fruit: 1, gold: 0.15 },
  frozen: { stone: 2, iron: 0.8, snowberry: 1.2, crystal: 0.1 },
  volcanic: { stone: 2, sulfur: 1, iron: 0.6, obsidian: 0.4 },
  ancient: { stone: 2, coral: 0.8, ancient_coin: 0.25, pearl: 0.1 },
};
const OUT_MUL = [1, 1.6, 2.2];          // by outpost level
const OUT_CAP = [40, 80, 120];
const HQ_FLEET = [1, 3, 5];             // ships allowed, by headquarters level
const HQ_BONUS = [1, 1.25, 1.5];        // outpost output, by headquarters level
const SHIP_CAP = 30;
const SHIP_COST = { plank: 16, rope: 6, sailcloth: 1 }, SHIP_COINS = 40;
const TRIP = { jungle: 2, swamp: 3, desert: 3, frozen: 3, volcanic: 4, ancient: 4 }; // days out and back
const SHIP_NAMES = ['gull', 'kestrel', 'dolphin', 'marlin', 'albatross'];

export const GRAND = [
  { id: 'market', hq: 1, cost: { plank: 30, brick: 20, cloth: 10, gold: 3 }, coins: 250, mul: { sell: 1.15, price: 0.93 } },
  { id: 'garden', hq: 1, cost: { glass: 12, plank: 20, compost: 15, herb: 10 }, coins: 0, mul: { grow: 1.2, golden: 1.5 } },
  { id: 'lighthouse', hq: 2, cost: { stone: 50, brick: 15, glass: 8, iron: 6 }, coins: 100, mul: { voyage: 0.85, storm: 0.7 } },
  { id: 'academy', hq: 2, cost: { brick: 30, plank: 20, cloth: 6, relic: 2, crystal: 2 }, coins: 200, mul: { rp: 1.3, settlerWork: 1.1 } },
  { id: 'monument', hq: 3, cost: { stone: 60, gold: 8, relic: 3, crystal: 4, ancient_coin: 8 }, coins: 500, all: true, mul: { trust: 1.25 }, add: { maxHp: 1 } },
];
const GR = {}; for (const p of GRAND) GR[p.id] = p;

export class Empire {
  constructor(game) {
    this.game = game;
    this.name = 'empire';
    this.key = 'emp';
    this.newGame();
    this.registerBuildings();
  }
  newGame() { this.hq = 0; this.outposts = {}; this.ships = []; this.proj = {}; this.done = {}; this.hauled = 0; this.day = 0; }
  serialize() { return { hq: this.hq, o: this.outposts, s: this.ships, p: this.proj, d: Object.keys(this.done), h: this.hauled, day: this.day }; }
  restore(d) {
    this.newGame();
    if (!d) return;
    this.hq = d.hq | 0;
    for (const [loc, o] of Object.entries(d.o || {})) if (OUTPOST_YIELD[loc]) this.outposts[loc] = { level: o.level || 1, store: o.store || {}, broken: !!o.broken };
    this.ships = (d.s || []).map(s => ({ name: s.name, st: s.st || 'port', loc: s.loc || null, days: s.days | 0, cargo: s.cargo || {}, auto: s.auto !== false }));
    this.proj = d.p || {};
    for (const id of d.d || []) if (GR[id]) this.done[id] = true;
    this.hauled = d.h | 0; this.day = d.day | 0;
  }
  afterLoad() { this.game.updateMaxHp && this.game.updateMaxHp(); }

  // ---------------------------------------------------------------- bonuses
  mul(k) { let m = 1; for (const id of Object.keys(this.done)) { const p = GR[id]; if (p.mul && p.mul[k]) m *= p.mul[k]; } return m; }
  add(k) { let a = 0; for (const id of Object.keys(this.done)) { const p = GR[id]; if (p.add && p.add[k]) a += p.add[k]; } return a; }
  flagValue(f) {
    if (f === 'hq') return this.hq;
    if (f === 'outposts') return Object.keys(this.outposts).length;
    if (f === 'ships') return this.ships.length;
    if (f === 'projects') return Object.keys(this.done).length;
    return null;
  }

  // ---------------------------------------------------------------- numbers
  fleetCap() { return this.hq ? HQ_FLEET[this.hq - 1] : 0; }
  outCap(o) { return OUT_CAP[o.level - 1]; }
  stored(store) { let n = 0; for (const k of Object.values(store)) n += k; return n; }
  daily(loc) {
    const o = this.outposts[loc], Y = OUTPOST_YIELD[loc];
    const m = OUT_MUL[o.level - 1] * (this.hq ? HQ_BONUS[this.hq - 1] : 1);
    const out = {}; for (const [id, r] of Object.entries(Y)) out[id] = r * m;
    return out;
  }
  tripDays(loc) { return Math.max(1, TRIP[loc] - (this.done.lighthouse ? 1 : 0)); }
  shipCap() { return SHIP_CAP + (this.hq >= 3 ? 15 : 0); }

  // ---------------------------------------------------------------- daily work
  onDay(day) {
    if (day === this.day) return;
    this.day = day;
    const g = this.game;
    // outposts produce
    for (const [loc, o] of Object.entries(this.outposts)) {
      if (o.broken) continue;
      const cap = this.outCap(o);
      for (const [id, r] of Object.entries(this.daily(loc))) {
        let n = Math.floor(r); if (Math.random() < r - n) n++;
        n = Math.min(n, cap - this.stored(o.store));
        if (n > 0) o.store[id] = (o.store[id] || 0) + n;
      }
    }
    // ships sail, unload and set out again
    const W = g.weather ? g.weather.cur : 'clear', rough = W === 'storm' || W === 'hurricane';
    for (const s of this.ships) {
      if (s.st === 'sea') {
        s.days--;
        if (s.days <= 0) this.unload(s);
      }
    }
    if (this.hq && !rough) for (const s of this.ships) if (s.st === 'port' && s.auto) this.dispatch(s);
  }
  // the outpost with the most waiting goods that no other ship is already fetching
  bestOutpost() {
    let best = null, bn = 5;
    for (const [loc, o] of Object.entries(this.outposts)) {
      if (this.ships.some(s => s.st === 'sea' && s.loc === loc)) continue;
      const n = this.stored(o.store);
      if (n > bn) { bn = n; best = loc; }
    }
    return best;
  }
  dispatch(s, loc = this.bestOutpost()) {
    if (!loc || !this.outposts[loc]) return false;
    const o = this.outposts[loc];
    let room = this.shipCap();
    s.cargo = {};
    for (const id of Object.keys(o.store).sort((a, b) => (ITEMS[b] ? ITEMS[b].value || 1 : 1) - (ITEMS[a] ? ITEMS[a].value || 1 : 1))) {
      const k = Math.min(room, o.store[id]);
      if (k <= 0) continue;
      s.cargo[id] = k; o.store[id] -= k; if (!o.store[id]) delete o.store[id]; room -= k;
    }
    s.st = 'sea'; s.loc = loc; s.days = this.tripDays(loc);
    return true;
  }
  unload(s) {
    const g = this.game;
    let n = 0;
    for (const [id, k] of Object.entries(s.cargo)) { if (g.settlement) g.settlement.put(id, k); n += k; }
    this.hauled += n;
    if (n && g.state === 'playing') g.toast('shipBack', { x: t('ship_' + s.name), n }, 'good');
    g.emit('fleetReturn', s.loc, n);
    s.st = 'port'; s.cargo = {}; s.days = 0; s.loc = null;
  }
  commission() {
    const g = this.game;
    if (this.ships.length >= this.fleetCap()) return false;
    if ((g.coins || 0) < SHIP_COINS || !g.inv.has(SHIP_COST)) { g.audio.play('error'); g.toast('notEnough', null, 'bad'); return false; }
    g.inv.pay(SHIP_COST); g.spendCoins(SHIP_COINS);
    const name = SHIP_NAMES.find(n => !this.ships.some(s => s.name === n)) || SHIP_NAMES[0];
    this.ships.push({ name, st: 'port', loc: null, days: 0, cargo: {}, auto: true });
    g.audio.play('levelUp');
    g.ui.discover(t('shipLaunched', { x: t('ship_' + name) }), t('shipLaunchedSub'));
    g.emit('ship', name);
    g.saveGame(false, true);
    return true;
  }

  // ---------------------------------------------------------------- grand projects
  projOpen(p) { return this.hq >= p.hq && (!p.all || GRAND.every(q => q.id === p.id || this.done[q.id])); }
  given(id) { return this.proj[id] || (this.proj[id] = {}); }
  contribute(id, item, from) {
    const g = this.game, p = GR[id];
    if (!p || this.done[id] || !this.projOpen(p)) return 0;
    const gv = this.given(id);
    let k = 0;
    if (item === 'coins') {
      k = Math.min(p.coins - (gv.coins || 0), g.coins || 0);
      if (k > 0) { g.spendCoins(k); gv.coins = (gv.coins || 0) + k; }
    } else {
      const need = p.cost[item] - (gv[item] || 0);
      if (need <= 0) return 0;
      if (from === 'stock') k = g.settlement ? g.settlement.take(item, need) : 0;
      else { k = Math.min(need, g.inv.count(item)); if (k > 0) g.inv.remove(item, k); }
      if (k > 0) gv[item] = (gv[item] || 0) + k;
    }
    if (k > 0) { g.audio.play('craft'); if (this.complete(p)) this.finish(p); }
    return k;
  }
  complete(p) { const gv = this.given(p.id); return Object.entries(p.cost).every(([id, n]) => (gv[id] || 0) >= n) && (gv.coins || 0) >= p.coins; }
  finish(p) {
    const g = this.game;
    this.done[p.id] = true;
    g.audio.play('levelUp');
    g.ui.discover(t('gp_' + p.id), t('projectDone'));
    if (g.updateMaxHp) g.updateMaxHp();
    // the headquarters shows it
    const S = g.structures, hq = S && S.list.find(s => s.kind === 'headquarters');
    if (hq) { S.rebuild(hq); g.fx.burst('sparkle', { x: hq.x, y: hq.y + 3, z: hq.z }, 30); }
    g.emit('grandProject', p.id);
    g.saveGame(false, true);
  }

  // ---------------------------------------------------------------- buildings
  registerBuildings() {
    const g = this.game, S = g.structures, E = this;
    S.register('headquarters', {
      cost: { plank: 24, stone: 30, brick: 12, glass: 4, rope: 8 },
      levels: [{ plank: 20, brick: 20, iron: 6, glass: 6 }, { brick: 30, steel: 6, glass: 10, gears: 4 }],
      place: { hw: 4.3, hd: 3.9, slope: 1.6 }, r: 3.6, range: 5.2,
      where: g => g.world.loc !== 'home' ? t('hqHomeOnly') : (E.hq || g.structures.count('headquarters')) ? t('hqOne') : g.settlement && !g.settlement.list.length ? t('hqNeedSettler') : null,
      geo: (lv, s) => STRUCTURE_GEO.headquarters(lv, s ? E.done : null),
      init: () => { E.hq = 1; g.flags.hq = 1; },
      actions: (s, add) => add('hqOpen', t('hqOpen'), { glyph: GLYPH.book, pri: 8, run: () => S.openPanel(s) }),
      info: s => t('hqInfo', { n: E.fleetCap(), b: Math.round((HQ_BONUS[s.level - 1] - 1) * 100) }),
      panel: () => E.panelHTML(true),
      bind: (s, el, render) => E.bindPanel(el, render),
      beforeDismantle: () => { if (Object.keys(E.outposts).length || E.ships.length) { g.audio.play('error'); g.toast('hqKeep', null, 'bad'); return false; } E.hq = 0; delete g.flags.hq; return true; },
    });
    S.register('outpost', {
      need: 'hq', cost: { plank: 12, rope: 6, stone: 10, cloth: 2 },
      levels: [{ plank: 12, brick: 8, rope: 4 }, { plank: 16, iron: 4, glass: 3 }],
      place: { hw: 1.8, hd: 1.6, slope: 1.3 }, r: 1.6, range: 3.4,
      where: g => !OUTPOST_YIELD[g.world.loc] ? t('outWildOnly') : (E.outposts[g.world.loc] || g.structures.count('outpost')) ? t('outOne') : null,
      geo: lv => STRUCTURE_GEO.outpost(lv),
      init: () => { E.outposts[g.world.loc] = { level: 1, store: {}, broken: false }; },
      refresh: s => { const o = E.outposts[g.world.loc]; if (o) { o.level = s.level; o.broken = S.broken(s); } },
      actions: (s, add) => {
        const o = E.outposts[g.world.loc]; if (!o) return;
        const n = E.stored(o.store);
        add('outTake', t('outTake', { n }), { glyph: GLYPH.bag, pri: 8, off: !n, offMsg: 'outEmpty', run: () => E.takeAll(o) });
        const h = g.world.sky.hour;
        if (h >= 19 || h < 5) add('outSleep', t('outSleep'), { glyph: GLYPH.bed, pri: 9, run: () => g.sleepAt('outpost') });
      },
      info: s => { const o = E.outposts[g.world.loc]; return o ? t('outInfo', { n: E.stored(o.store), m: E.outCap(o) }) : ''; },
      panel: () => E.outpostHTML(g.world.loc),
      bind: (s, el, render) => { const b = el.querySelector('[data-take]'); if (b) b.addEventListener('click', () => { g.ui.click(); E.takeAll(E.outposts[g.world.loc]); render(); }); },
      beforeDismantle: () => { const o = E.outposts[g.world.loc]; if (o) { E.takeAll(o); delete E.outposts[g.world.loc]; } return true; },
    });
  }
  // levels changed through the structure panel
  onEvent(ev, kind, lv) {
    const g = this.game;
    if (ev === 'upgrade' && kind === 'headquarters') this.hq = lv;
    if (ev === 'upgrade' && kind === 'outpost' && this.outposts[g.world.loc]) this.outposts[g.world.loc].level = lv;
  }
  // an outpost keeps predators at a distance, like a well-kept camp
  fearAt(x, z) {
    const o = this.outposts[this.game.world.loc];
    if (!o || o.broken) return null;
    for (const s of this.game.structures.list) if (s.kind === 'outpost') { const r = 8 + s.level * 3; if (Math.hypot(x - s.x, z - s.z) < r) return { x: s.x, z: s.z, r }; }
    return null;
  }
  takeAll(o) {
    const g = this.game;
    if (!o) return;
    let n = 0;
    const at = g.player.pos;
    for (const id of Object.keys(o.store)) { const k = o.store[id]; g.give(id, k, { x: at.x, y: at.y + 1, z: at.z }); n += k; delete o.store[id]; }
    if (n) { g.audio.play('pickup'); g.toast('outTook', { n }, 'good'); }
    g.ui.dirty = true;
  }

  // ---------------------------------------------------------------- panels
  itemsLine(obj, round) {
    return Object.entries(obj).map(([id, n]) => `<span class="cost ok"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${round ? (+n.toFixed(1)) : n}</span>`).join('');
  }
  outpostHTML(loc) {
    const o = this.outposts[loc];
    if (!o) return '';
    const n = this.stored(o.store);
    return `<div class="row-card"><div class="rc-main"><b>${esc(t('outMakes'))}</b><div class="costs">${this.itemsLine(this.daily(loc), true)}</div>
      <b>${esc(t('outStored', { n, m: this.outCap(o) }))}</b><div class="pbar"><i style="width:${Math.round(100 * n / this.outCap(o))}%"></i></div>
      ${n ? `<div class="costs">${this.itemsLine(o.store)}</div>` : ''}<small>${esc(t(this.hq && this.ships.length ? 'outShipNote' : 'outNoShip'))}</small></div>
      <div class="btnrow"><button class="btn small" data-take ${n ? '' : 'disabled'}>${esc(t('takeAll'))}</button></div></div>`;
  }
  shipLine(s) {
    const st = s.st === 'sea' ? t('shipAway', { x: t('loc_' + s.loc), n: s.days, m: this.stored(s.cargo) }) : t('shipPort');
    return `<div class="row-card"><div class="rc-main"><b>⛵ ${esc(t('ship_' + s.name))}</b><small>${esc(st)}</small></div>`;
  }
  panelHTML(live) {
    const g = this.game;
    const parts = [];
    // outposts
    const locs = Object.keys(this.outposts);
    parts.push(`<h3>${esc(t('secOutposts'))}</h3>`);
    if (!locs.length) parts.push(`<p class="muted">${esc(t('noOutposts'))}</p>`);
    for (const loc of locs) {
      const o = this.outposts[loc], n = this.stored(o.store);
      parts.push(`<div class="row-card"><div class="rc-main"><b>${esc(t('loc_' + loc))} · ${esc(t('level', { n: o.level }))}${o.broken ? ' — ' + esc(t('brokenNote')) : ''}</b><small>${esc(t('outStored', { n, m: this.outCap(o) }))}</small><div class="pbar"><i style="width:${Math.round(100 * n / this.outCap(o))}%"></i></div><small>${esc(t('outMakes'))}</small><div class="costs">${this.itemsLine(this.daily(loc), true)}</div></div></div>`);
    }
    // fleet
    parts.push(`<h3>${esc(t('secFleet', { n: this.ships.length, m: this.fleetCap() }))}</h3>`);
    parts.push(`<p class="muted">${esc(t('fleetHelp', { n: this.hauled }))}</p>`);
    for (const s of this.ships) {
      parts.push(this.shipLine(s) + (live ? `<div class="btnrow"><button class="btn small ${s.auto ? '' : 'alt'}" data-auto="${s.name}">${esc(t(s.auto ? 'autoOn' : 'autoOff'))}</button>${s.st === 'port' ? `<button class="btn small" data-send="${s.name}" ${this.bestOutpost() ? '' : 'disabled'}>${esc(t('sendNow'))}</button>` : ''}</div>` : '') + '</div>');
    }
    if (live && this.ships.length < this.fleetCap()) {
      const costs = Object.entries(SHIP_COST).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${g.inv.count(id)}/${n}</span>`).join('') + `<span class="cost ${(g.coins || 0) >= SHIP_COINS ? 'ok' : 'no'}">🪙 ${g.coins || 0}/${SHIP_COINS}</span>`;
      parts.push(`<div class="row-card hl"><div class="rc-main"><b>${esc(t('newShip'))}</b><small>${esc(t('newShipSub', { n: this.shipCap() }))}</small><div class="costs">${costs}</div></div><div class="btnrow"><button class="btn small" data-ship ${g.inv.has(SHIP_COST) && (g.coins || 0) >= SHIP_COINS ? '' : 'disabled'}>${esc(t('commission'))}</button></div></div>`);
    }
    // grand projects
    parts.push(`<h3>${esc(t('secProjects'))}</h3>`);
    for (const p of GRAND) {
      const open = this.projOpen(p), gv = this.proj[p.id] || {}, done = !!this.done[p.id];
      const mats = done ? '' : Object.entries(p.cost).map(([id, n]) => {
        const have = gv[id] || 0, full = have >= n;
        const inv = g.inv.count(id), stock = g.settlement ? (g.settlement.stock[id] || 0) : 0;
        return `<div class="gpm"><span class="cost ${full ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${have}/${n}</span>${live && open && !full ? `<button class="btn tiny" data-give="${p.id}:${id}:inv" ${inv ? '' : 'disabled'}>${esc(t('giveBag', { n: inv }))}</button><button class="btn tiny alt" data-give="${p.id}:${id}:stock" ${stock ? '' : 'disabled'}>${esc(t('giveStock', { n: stock }))}</button>` : ''}</div>`;
      }).join('') + (p.coins ? `<div class="gpm"><span class="cost ${(gv.coins || 0) >= p.coins ? 'ok' : 'no'}">🪙 ${gv.coins || 0}/${p.coins}</span>${live && open && (gv.coins || 0) < p.coins ? `<button class="btn tiny" data-give="${p.id}:coins:inv" ${g.coins ? '' : 'disabled'}>${esc(t('giveCoins'))}</button>` : ''}</div>` : '');
      const lock = !open ? `<small class="bad">${esc(p.all && this.hq >= p.hq ? t('gpNeedAll') : t('gpNeedHq', { n: p.hq }))}</small>` : '';
      parts.push(`<div class="row-card gp ${done ? 'done' : ''}"><div class="rc-main"><b>${done ? '✓ ' : ''}${esc(t('gp_' + p.id))}</b><small>${esc(t('gpd_' + p.id))}</small>${lock}${mats ? `<div class="gpmats">${mats}</div>` : ''}</div></div>`);
    }
    return `<div class="emp">${parts.join('')}</div>`;
  }
  bindPanel(el, render) {
    const g = this.game;
    const sh = el.querySelector('[data-ship]'); if (sh) sh.addEventListener('click', () => { g.ui.click(); this.commission(); render(); });
    el.querySelectorAll('[data-auto]').forEach(b => b.addEventListener('click', () => { g.ui.click(); const s = this.ships.find(x => x.name === b.dataset.auto); if (s) s.auto = !s.auto; render(); }));
    el.querySelectorAll('[data-send]').forEach(b => b.addEventListener('click', () => { g.ui.click(); const s = this.ships.find(x => x.name === b.dataset.send); if (s && this.dispatch(s)) g.toast('shipSent', { x: t('ship_' + s.name), y: t('loc_' + s.loc) }, 'good'); render(); }));
    el.querySelectorAll('[data-give]').forEach(b => b.addEventListener('click', () => { g.ui.click(); const [p, id, from] = b.dataset.give.split(':'); this.contribute(p, id, from); render(); }));
  }
  journalTab() {
    if (!this.hq && !Object.keys(this.outposts).length) return { id: 'empire', label: t('tabEmpire'), render: el => { el.innerHTML = `<p class="muted">${esc(t('empIntro'))}</p>`; } };
    return { id: 'empire', label: t('tabEmpire'), render: el => { el.innerHTML = `<p class="muted">${esc(t('empSummary', { n: this.hq }))}</p>` + this.panelHTML(false); } };
  }
}

addStrings({
  headquarters: ['Headquarters', '总部'],
  d_headquarters: ['The seat of your archipelago company: outposts, a cargo fleet and grand projects are run from here.', '你的群岛公司总部：在这里管理据点、货船队和宏伟工程。'],
  lvl_headquarters_2: ['A fleet of 3 ships; outposts make 25% more.', '可拥有3艘货船；据点产量+25%。'],
  lvl_headquarters_3: ['A fleet of 5 larger ships; outposts make 50% more.', '可拥有5艘更大的货船；据点产量+50%。'],
  hqInfo: ['Cargo ships allowed: {n} · outpost output +{b}%', '货船上限：{n} 艘 · 据点产量 +{b}%'],
  hqOpen: ['Run the company', '管理公司'],
  hqHomeOnly: ['The headquarters must stand on your home island.', '总部必须建在你的家园岛上。'],
  hqOne: ['You already have a headquarters.', '你已经有总部了。'],
  hqNeedSettler: ['Recruit at least one settler first.', '先招募至少一位定居者。'],
  hqKeep: ['Close your outposts and fleet before dismantling the headquarters.', '拆除总部前，请先关闭据点并解散船队。'],
  outpost: ['Outpost', '据点'],
  d_outpost: ['A small station that gathers this island\'s goods every day, even while you are away. Predators keep their distance from it, and you can sleep here.', '每天收集本岛物产的小站，你不在时也照常运作。捕食者不敢靠近，你也可以在这里睡觉。'],
  lvl_outpost_2: ['Makes 60% more and stores twice as much.', '产量+60%，储量翻倍。'],
  lvl_outpost_3: ['Makes more than twice as much and stores 120.', '产量翻倍以上，可储存120件。'],
  outWildOnly: ['Outposts go on the wild islands.', '据点只能建在野外岛屿上。'],
  outOne: ['This island already has an outpost.', '这个岛已经有据点了。'],
  outInfo: ['Stored {n}/{m}', '储存 {n}/{m}'],
  outTake: ['Collect goods ({n})', '收取物资（{n}）'], outEmpty: ['Nothing stored yet.', '还没有储存物资。'],
  outTook: ['You collect {n} goods from the outpost.', '你从据点收取了 {n} 件物资。'],
  outSleep: ['Sleep in the outpost', '在据点睡觉'],
  outMakes: ['Makes every day', '每天产出'], outStored: ['Stored {n}/{m}', '储存 {n}/{m}'],
  outShipNote: ['Your cargo ships call here to carry the goods home.', '你的货船会来这里把物资运回家。'],
  outNoShip: ['Collect the goods yourself, or commission a cargo ship at the headquarters.', '亲自收取物资，或在总部委托建造货船。'],
  takeAll: ['Take all', '全部拿走'],
  secOutposts: ['Outposts', '据点'], noOutposts: ['No outposts yet. Build one on a wild island (Build menu).', '还没有据点。在野外岛屿上建造一个（建造菜单）。'],
  secFleet: ['Cargo fleet {n}/{m}', '货船队 {n}/{m}'],
  fleetHelp: ['Ships set out each morning for the fullest outpost and bring its goods to the settlement stockpile. They wait out storms. Goods hauled so far: {n}.', '货船每天早上开往存货最多的据点，把物资运回定居点仓库。遇到风暴会留港等待。累计运回：{n} 件。'],
  shipPort: ['In port', '在港'], shipAway: ['Sailing to {x} · back in {n} days · {m} goods', '前往{x} · {n}天后返回 · {m}件物资'],
  autoOn: ['Auto: on', '自动：开'], autoOff: ['Auto: off', '自动：关'], sendNow: ['Send now', '立即出发'],
  shipSent: ['The {x} sets sail for {y}.', '{x}启航前往{y}。'],
  shipBack: ['The {x} is back with {n} goods for the stockpile.', '{x}回来了，为仓库运回 {n} 件物资。'],
  newShip: ['Commission a cargo ship', '委托建造货船'], newShipSub: ['Carries {n} goods a trip.', '每次运载 {n} 件物资。'], commission: ['Commission', '委托建造'],
  shipLaunched: ['The {x} is launched!', '{x}下水了！'], shipLaunchedSub: ['A new cargo ship joins your fleet.', '一艘新货船加入了你的船队。'],
  ship_gull: ['Gull', '海鸥号'], ship_kestrel: ['Kestrel', '红隼号'], ship_dolphin: ['Dolphin', '海豚号'], ship_marlin: ['Marlin', '马林鱼号'], ship_albatross: ['Albatross', '信天翁号'],
  secProjects: ['Grand projects', '宏伟工程'],
  giveBag: ['Bag ({n})', '背包（{n}）'], giveStock: ['Stock ({n})', '仓库（{n}）'], giveCoins: ['Pay', '支付'],
  gpNeedHq: ['Needs headquarters level {n}.', '需要总部{n}级。'], gpNeedAll: ['Finish the other four projects first.', '先完成其他四项工程。'],
  projectDone: ['Grand project complete!', '宏伟工程完成！'],
  gp_market: ['Great Market', '大集市'], gpd_market: ['City merchants trade with you directly: sell for 15% more and buy 7% cheaper.', '城里的商人直接与你交易：卖价+15%，买价-7%。'],
  gp_garden: ['Botanical Garden', '植物园'], gpd_garden: ['Crops grow 20% faster and golden seeds turn up more often.', '作物生长快20%，金色种子更常出现。'],
  gp_lighthouse: ['Great Lighthouse', '大灯塔'], gpd_lighthouse: ['Voyages are 15% shorter, storms do less damage and cargo trips take a day less.', '航行时间缩短15%，风暴造成的损坏更少，货运少一天。'],
  gp_academy: ['Academy', '学院'], gpd_academy: ['30% more research points, and settlers work 10% harder.', '研究点+30%，定居者工作效率+10%。'],
  gp_monument: ['Monument to the Castaway', '漂流者纪念碑'], gpd_monument: ['Your legend: +1 heart, and everyone trusts you faster.', '你的传奇：+1颗心，所有人更快信任你。'],
  tabEmpire: ['Company', '公司'],
  empIntro: ['Build a Headquarters on your home island (Build menu, after recruiting a settler) to found your archipelago company: outposts, a cargo fleet and grand projects.', '在家园岛上建造总部（建造菜单，需先招募一位定居者），成立你的群岛公司：据点、货船队和宏伟工程。'],
  empSummary: ['Headquarters level {n}. Visit it to commission ships and fund projects.', '总部{n}级。前往总部委托货船、资助工程。'],
});
