// The settlement on Castaway Isle. Survivors met in Port Haven (or rescued at
// sea) move to your island once they trust you, you have a free bed in a hut
// and you bring what they ask for. Each settler has a specialty (one of ten
// roles) but can be given any job; they walk to their workplace in the
// morning, work through the day and go home at dusk. Every day their work
// lands in the settlement stockpile (collect it at any hut) or changes the
// island directly: farmers water and harvest, ranchers feed and milk,
// builders repair, guards keep predators away, medics patch you up, cooks
// turn ingredients into meals, scholars chart the archipelago. Settlers eat
// from the stockpile; fed, well-housed settlers are happy and work harder.
import { NPC, randomLook, portrait } from './npcs.js';
import { PEOPLE, ROLES } from '../data/people.js';
import { STRUCTURE_GEO } from '../models/structures.js';
import { ITEMS } from './inventory.js';
import { DISHES } from './cooking.js';
import { CROPS } from './farming.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH, iconSource } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { RNG } from '../core/math.js';

const BEDS = [0, 2, 3, 4];               // beds per hut level
const NEED = 1.5;                        // food (hunger points) per settler per day
const ROUTE_COST = 100, KEEP = 25;
const WORK_START = 7, WORK_END = 19, SLEEP = 22, WAKE = 6;
const CAST_NAMES = ['Ari', 'Bea', 'Cato', 'Dora', 'Emil', 'Fen', 'Gus', 'Hana', 'Ivo', 'Jade', 'Kit', 'Lio', 'Mina', 'Noor', 'Otto', 'Pia', 'Quinn', 'Rosa', 'Sami', 'Tess'];
const JOB_ANIM = { farmer: 'gather', rancher: 'feed', fisher: 'gather', woodcutter: 'chop', miner: 'mine', builder: 'build', cook: 'feed', medic: 'gather', guard: 'talk', scholar: 'talk' };

export class Settlement {
  constructor(game) {
    this.game = game;
    this.name = 'settlement';
    this.key = 'settle';
    this.reset();
    this.register();
  }
  reset() {
    this.list = [];       // { id, role, job, mor, cast?: { name, seed } }
    this.stock = {};      // the shared stockpile
    this.beds = 0;        // beds at home (cached for when we are away)
    this.rp = 0;          // research notes written by scholars
    this.report = [];     // what happened yesterday
    this.castN = 0;
    this.route = false; this.routeLog = null;
    this.views = [];
  }
  newGame() { this.reset(); this.locReady = true; }
  serialize() { return { list: this.list, stock: this.stock, beds: this.beds, rp: this.rp, report: this.report, castN: this.castN, route: this.route, routeLog: this.routeLog }; }
  restore(d) {
    this.reset();
    if (!d) return;
    this.list = (d.list || []).filter(s => s && s.id && ROLES.includes(s.role));
    for (const s of this.list) if (!ROLES.includes(s.job)) s.job = s.role;
    this.stock = d.stock || {}; this.beds = d.beds || 0; this.rp = d.rp || 0; this.report = d.report || []; this.castN = d.castN || 0; this.route = !!d.route; this.routeLog = d.routeLog || null;
    for (const s of this.list) if (s.cast) this.defineCastaway(s);
  }
  defineCastaway(s) {
    addStrings({ ['n_' + s.id]: [s.cast.name, s.cast.name] });
    const look = randomLook(new RNG(s.cast.seed));
    s.look = look;
    iconSource('npc_' + s.id, () => portrait(look), [0, 0.15, 1], 0);
    PEOPLE[s.id] = PEOPLE[s.id] || { recruit: s.role, look, likes: ['cooked_fish', 'bread'], castaway: true };
  }
  get(id) { return this.list.find(s => s.id === id); }
  has(job) { return this.list.some(s => s.job === job && s.mor > 0); }
  free() { return this.beds - this.list.length; }

  // ---------------------------------------------------------------- joining
  // a survivor from Port Haven
  canJoin(id) {
    const g = this.game, P = PEOPLE[id], miss = [];
    if (g.people.trust(id) < 10) miss.push(t('missTrust'));
    if (this.free() < 1) miss.push(t('missBed'));
    for (const [it, n] of Object.entries(P.ask || {})) if (g.inv.count(it) < n) miss.push(`${n} ${t(it)}`);
    return miss;
  }
  join(id) {
    const g = this.game, P = PEOPLE[id];
    if (this.canJoin(id).length) return false;
    if (P.ask) g.inv.pay(P.ask);
    g.people.r(id).joined = true;
    this.list.push({ id, role: P.recruit, job: P.recruit, mor: 70, day: g.world.sky.day });
    g.emit('recruit', id);
    g.audio.play('tame');
    g.toast('settlerJoins', { x: t('n_' + id) }, 'good');
    // they leave town for the island
    const n = g.people.npcs.find(q => q.id === id);
    if (n) { n.dispose(); g.people.npcs.splice(g.people.npcs.indexOf(n), 1); }
    if (g.world.loc === 'home') this.spawnPeople('home');
    return true;
  }
  // someone rescued at sea (sailing event)
  addCastaway() {
    const g = this.game;
    if (this.free() < 1) return false;
    this.castN++;
    const seed = 1000 + this.castN * 37 + Math.floor(Math.random() * 1000);
    const rng = new RNG(seed);
    const role = ROLES[Math.floor(rng.next() * ROLES.length)];
    const s = { id: 'cast' + this.castN, role, job: role, mor: 75, day: g.world.sky.day, cast: { name: CAST_NAMES[Math.floor(rng.next() * CAST_NAMES.length)], seed } };
    this.defineCastaway(s);
    this.list.push(s);
    g.emit('recruit', s.id);
    if (g.world.loc === 'home') this.spawnPeople('home');
    return true;
  }

  // Head start: every storm survivor from Port Haven already lives here, in
  // finished huts (4 beds each) set around the camp, with a stocked store
  // and seeds for the first fields. Nobody is left to invite in town.
  seedAll() {
    const g = this.game, sp = this.home0();
    const ids = Object.keys(PEOPLE).filter(id => PEOPLE[id].recruit && !PEOPLE[id].castaway);
    // keep the beach where you wake (and the path to the pier) clear
    const clear = [{ x: sp.x, z: sp.z, r: 6 }];
    const d = g.world.dock;
    if (d && d.land) clear.push({ x: d.land.x, z: d.land.z, r: 7 });
    let beds = 0;
    while (beds < ids.length + 2) {
      const spot = g.findBuildSpot('hut', sp.x, sp.z, 9, 34, clear);
      if (!spot) break;
      g.structures.place('hut', spot.x, spot.z, spot.ry, spot.y, true, 3);
      clear.push({ x: spot.x, z: spot.z, r: 1.5 });
      beds += BEDS[3];
    }
    this.countBeds();
    const day = g.world.sky.day;
    for (const id of ids) {
      if (this.free() < 1) break;
      const r = g.people.r(id);
      r.joined = true; r.trust = Math.max(r.trust || 0, 30);
      this.list.push({ id, role: PEOPLE[id].recruit, job: PEOPLE[id].recruit, mor: 85, day });
    }
    for (const [id, n] of Object.entries({ smoked_fish: 60, jerky: 50, dried_fruit: 30, carrot_seed: 6, potato_seed: 6, wheat_seed: 6, herb: 6, cloth: 4 })) this.put(id, n);
    this.spawnPeople('home');
    return this.list.length;
  }

  // ---------------------------------------------------------------- housing
  homeHuts() {
    const g = this.game;
    if (g.world.loc === 'home') return g.structures.list.filter(s => s.kind === 'hut').map(s => ({ lv: s.level, s }));
    const st = g.locStates && g.locStates.home && g.locStates.home.st;
    return st ? (st.list || []).filter(o => o.k === 'hut').map(o => ({ lv: o.lv || 1 })) : [];
  }
  countBeds() { this.beds = this.homeHuts().reduce((a, h) => a + BEDS[Math.min(3, h.lv)], 0); return this.beds; }
  hutFor(i) {
    // settlers fill huts in order
    const huts = this.game.structures.list.filter(s => s.kind === 'hut');
    let k = i;
    for (const h of huts) { const b = BEDS[Math.min(3, h.level)]; if (k < b) return h; k -= b; }
    return huts[0] || null;
  }
  maxMorale() { const huts = this.homeHuts(); const best = huts.reduce((a, h) => Math.max(a, h.lv), 1); return 70 + best * 10; }

  // ---------------------------------------------------------------- daily work (after the island's day tick)
  eff(s) { return (s.job === s.role ? 1 : 0.6) * (s.mor >= 60 ? 1 : s.mor >= 30 ? 0.75 : s.mor > 0 ? 0.4 : 0) * this.game.modMul('settlerWork'); }
  put(id, n) { n = Math.floor(n); if (n > 0 && ITEMS[id]) this.stock[id] = (this.stock[id] || 0) + n; return n; }
  take(id, n) { const k = Math.min(n, this.stock[id] || 0); if (k > 0) { this.stock[id] -= k; if (!this.stock[id]) delete this.stock[id]; } return k; }
  afterStructuresDay(day, away) {
    const g = this.game;
    if (g.world.loc !== 'home') return;
    this.exportSurplus();
    if (!this.list.length) return;
    this.countBeds();
    this.report = [];
    // food first
    const cook = this.list.some(s => s.job === 'cook' && this.eff(s) > 0);
    for (const s of this.list) {
      const ate = this.eat(NEED * (cook ? 0.7 : 1));
      const max = this.maxMorale();
      s.mor = ate ? Math.min(max, s.mor + 6) : Math.max(0, s.mor - 15);
      if (!ate) this.report.push({ id: s.id, k: 'rp_hungry' });
    }
    for (const s of this.list) this.work(s, day, away);
    g.emit('settlementDay', this.list.length);
  }
  // eat the cheapest food in the stockpile
  eat(need) {
    let got = 0;
    const foods = Object.keys(this.stock).filter(id => ITEMS[id] && ITEMS[id].food && !ITEMS[id].med && (ITEMS[id].food.hunger || 0) > 0).sort((a, b) => (ITEMS[a].value || 1) - (ITEMS[b].value || 1));
    for (const id of foods) { while (got < need && this.take(id, 1)) got += ITEMS[id].food.hunger; if (got >= need) break; }
    return got >= need * 0.99;
  }
  work(s, day, away) {
    const g = this.game, e = this.eff(s), S = g.structures, R = (a, b) => a + Math.random() * (b - a);
    const rep = (k, p) => this.report.push({ id: s.id, k, p });
    if (e <= 0) { rep('rp_strike'); return; }
    switch (s.job) {
      case 'farmer': {
        let watered = 0, harvested = 0, planted = 0;
        const beds = [];
        for (const st of S.list) { if (st.kind === 'farm_plot') beds.push([st, st.data.bed]); if (st.kind === 'greenhouse') for (const b of st.data.beds) beds.push([st, b]); }
        for (const [st, b] of beds) {
          if (b.dead) { Object.assign(b, { crop: null, g: 0, dead: false }); continue; }
          if (g.farming && g.farming.ripe(b) && Math.random() < 0.6 + e * 0.4) {
            const C = CROPS[b.crop], [id, lo, hi] = C.give;
            harvested += this.put(id, R(lo, hi + 1));
            if ((b.crop === 'wheat' || b.crop === 'rice') && g.ranch) this.put('hay', 1);
            if (Math.random() < 0.5) this.put(C.seed, 1);
            b.last = C.fam; b.fert = Math.max(0, b.fert - 8);
            const seed = C.seed;
            Object.assign(b, { crop: null, g: 0, frost: 0 });
            if (this.take(seed, 1)) { Object.assign(b, { crop: Object.keys(CROPS).find(k => CROPS[k].seed === seed), g: 0, dry: 0 }); planted++; }
          }
          if (b.crop && !b.w) { b.w = true; watered++; }
        }
        if (!beds.length) { this.put('berries', 2 * e); this.put('herb', R(0, 2)); rep('rp_forage'); }
        else rep('rp_farmer', { a: watered, b: harvested, c: planted });
        for (const st of S.list) if ((st.kind === 'farm_plot' || st.kind === 'greenhouse') && S.defs[st.kind].refresh) S.defs[st.kind].refresh(st);
        break;
      }
      case 'rancher': {
        let got = 0, fed = 0;
        for (const st of S.list) if (st.kind === 'pen' && g.ranch) {
          const d = st.data;
          for (const [id, n] of Object.entries(d.ready)) if (n > 0) { got += this.put(id, n); d.ready[id] = 0; }
          for (const id of ['hay', 'wheat', 'corn', 'rice', 'carrot', 'potato', 'pumpkin']) {
            while ((this.stock[id] || 0) > 0 && d.feed + 1 <= g.ranch.feedCap(st)) { this.take(id, 1); d.feed += { hay: 1, wheat: 1, corn: 1, rice: 1, carrot: 0.5, potato: 0.5, pumpkin: 2 }[id]; fed++; }
          }
          for (const a of d.animals) { a.pet = true; if (a.sick && (this.take('herb', 1) || this.take('medicine', 1) || Math.random() < 0.3 * e)) { a.sick = false; a.hp = Math.min(100, a.hp + 30); } }
        }
        if (!S.list.some(st => st.kind === 'pen')) { this.put('hide', Math.random() < 0.3 ? 1 : 0); this.put('feather', R(0, 2) * e); rep('rp_trapper'); }
        else rep('rp_rancher', { a: got, b: fed });
        break;
      }
      case 'fisher': { const n = this.put('raw_fish', R(2, 5) * e); if (Math.random() < 0.2) this.put('seaweed', 2); if (Math.random() < 0.04 * e) this.put('pearl', 1); rep('rp_fisher', { a: n }); break; }
      case 'woodcutter': { const n = this.put('wood', R(5, 9) * e); this.put('fiber', R(1, 3)); if (Math.random() < 0.25) this.put('resin', 1); rep('rp_wood', { a: n }); break; }
      case 'miner': {
        const n = this.put('stone', R(3, 6) * e);
        const ores = [...new Set((g.world.resources.boulders || []).map(b => b.ore).filter(o => o && o !== 'stone'))];
        let o = null;
        if (ores.length && Math.random() < 0.5 * e) { o = ores[Math.floor(Math.random() * ores.length)]; this.put(o, 1 + (Math.random() < 0.3 ? 1 : 0)); }
        if (Math.random() < 0.3) this.put('clay', 1);
        rep('rp_miner', { a: n, x: o ? t(o) : '—' });
        break;
      }
      case 'builder': {
        let fixed = 0;
        for (const st of S.list) if ((st.data.dmg || 0) > 0) { st.data.dmg = Math.max(0, st.data.dmg - 40 * e); fixed++; if (S.defs[st.kind].refresh) S.defs[st.kind].refresh(st); }
        const b = g.sailing && g.sailing.boat;
        if (b && b.hp < g.sailing.spec.hp) { b.hp = Math.min(g.sailing.spec.hp, b.hp + 30 * e); fixed++; }
        if (!fixed) { this.put('plank', 2 * e); rep('rp_planks'); } else rep('rp_builder', { a: fixed });
        break;
      }
      case 'cook': {
        let made = 0;
        const known = DISHES.filter(r => g.cooking && g.cooking.isKnown(r.id)).sort((a, b) => (ITEMS[b.id].value || 0) - (ITEMS[a.id].value || 0));
        for (let k = 0; k < Math.max(1, Math.round(2 * e)); k++) {
          const r = known.find(r => Object.entries(r.from).every(([id, n]) => (this.stock[id] || 0) >= n));
          if (!r) break;
          for (const [id, n] of Object.entries(r.from)) this.take(id, n);
          this.put(r.id, 1); made++;
        }
        // nothing to cook: grill the catch
        while (made < 3 && (this.stock.raw_fish || 0) > 0) { this.take('raw_fish', 1); this.put('cooked_fish', 1); made++; }
        rep('rp_cook', { a: made });
        break;
      }
      case 'medic': {
        let n = 0;
        if (this.take('cloth', 1)) n += this.put('bandage', 2);
        else if ((this.stock.fiber || 0) >= 3) { this.take('fiber', 3); n += this.put('bandage', 1); }
        if ((this.stock.herb || 0) >= 2 && Math.random() < 0.5 * e) { this.take('herb', 2); n += this.put('salve', 1); }
        rep('rp_medic', { a: n });
        break;
      }
      case 'guard': rep('rp_guard'); break;
      case 'scholar': {
        if (g.research) g.research.addRp(Math.round(3 * e), true); else this.rp += Math.round(3 * e);
        const cand = ['jungle', 'swamp', 'desert', 'frozen', 'volcanic', 'ancient'].filter(l => g.known && !g.known[l]);
        if (cand.length && Math.random() < 0.25 * e) { const l = cand[Math.floor(Math.random() * cand.length)]; g.known[l] = true; if (g.rumours) delete g.rumours[l]; rep('rp_chart', { x: t('loc_' + l) }); g.emit('learnIsland', l); }
        else rep('rp_scholar', { a: Math.round(3 * e) });
        break;
      }
    }
  }
  // the guard keeps predators out of the settlement at night
  fearAt(x, z) {
    const g = this.game;
    if (g.world.loc !== 'home' || !this.has('guard')) return null;
    for (const v of this.views) if (v.s.job === 'guard' && (v.n.pos.x - x) ** 2 + (v.n.pos.z - z) ** 2 < 14 ** 2) return v.n.pos;
    for (const st of g.structures.list) if (st.kind === 'hut' && (st.x - x) ** 2 + (st.z - z) ** 2 < 16 ** 2) return st;
    return null;
  }
  // the medic looks after you when you sleep at home
  onSlept(where) {
    const g = this.game;
    if (g.world.loc !== 'home' || !this.has('medic') || where === 'inn') return;
    if (g.needs) { g.needs.ail = {}; }
    g.stats.hp = g.stats.maxHp;
    g.toast('medicCare', { x: t('n_' + this.list.find(s => s.job === 'medic').id) }, 'good');
  }

  // ---------------------------------------------------------------- settlers on the island
  spawnPeople(loc) {
    const g = this.game;
    for (const v of this.views) { v.n.dispose(); const i = g.people.npcs.indexOf(v.n); if (i >= 0) g.people.npcs.splice(i, 1); }
    this.views = [];
    if (loc !== 'home' || !this.locReady) return;
    this.countBeds();
    this.list.forEach((s, i) => {
      const h = this.hutFor(i), sp = this.home0();
      const [x, z] = h ? this.door(h, i) : [sp.x + 3 + i, sp.z + 2];
      const def = PEOPLE[s.id] || { recruit: s.role, look: s.look };
      const n = new NPC(g.people, s.id, def, x, z, h ? h.ry : 0, s.look || def.look);
      n.kind = 'settler'; n.wander = 0;
      n.labelText = () => `<b>${esc(t('n_' + s.id))}</b><small>${esc(t('r_' + s.job))} · ${esc(this.moodWord(s))}</small>`;
      g.people.npcs.push(n);
      this.views.push({ s, n, i, spot: null, workT: Math.random() * 4 });
    });
  }
  home0() { const g = this.game; return g.spawnPoint || g.world.resources.spawnPoint || { x: 0, z: 0 }; }
  door(h, i) { const c = Math.cos(h.ry), sn = Math.sin(h.ry), lx = ((i % 2) - 0.5) * 1.2, lz = 2.2; return [h.x + lx * c + lz * sn, h.z - lx * sn + lz * c]; }
  awake(n) { const s = n && this.get(n.id); if (s && s.job === 'guard' && s.mor > 0) return true; const h = this.game.world.sky.hour; return h >= WAKE && h < SLEEP; }
  moodWord(s) { return s.mor >= 75 ? t('moodHappy') : s.mor >= 45 ? t('moodOk') : s.mor > 0 ? t('moodLow') : t('moodStrike'); }
  workSpot(v) {
    const g = this.game, S = g.structures, h = this.hutFor(v.i), home = h ? { x: h.x, z: h.z } : this.home0();
    const nearest = (list) => { let b = null, bd = 1e9; for (const o of list) { const d = (o.x - home.x) ** 2 + (o.z - home.z) ** 2; if (d < bd) { bd = d; b = o; } } return b; };
    const off = (o, r) => { const a = v.i * 2.1 + 0.6; return [o.x + Math.cos(a) * r, o.z + Math.sin(a) * r]; };
    let o = null, r = 2.2;
    switch (v.s.job) {
      case 'farmer': o = nearest(S.list.filter(s => s.kind === 'farm_plot' || s.kind === 'greenhouse')); r = o && o.kind === 'greenhouse' ? 3.4 : 1.8; break;
      case 'rancher': o = nearest(S.list.filter(s => s.kind === 'pen')); r = 1.2; break;
      case 'cook': o = nearest(S.list.filter(s => s.kind === 'oven' || s.kind === 'smoker')) || nearest(g.fires); r = 1.6; break;
      case 'builder': o = S.list.filter(s => (s.data.dmg || 0) > 0)[0] || (g.house ? { x: g.house.x, z: g.house.z } : null); r = 4; break;
      case 'woodcutter': o = nearest((g.world.resources.palms || []).filter(p => p.state === 'alive' || p.state === 'growing')); r = 1.3; break;
      case 'miner': o = nearest((g.world.resources.boulders || []).filter(b => b.state === 'whole')); r = 1.6; break;
      case 'fisher': { const d = g.world.dock; o = d && d.land ? d.land : null; r = 1.2; break; }
      case 'guard': o = h ? { x: h.x + Math.cos(g.world.sky.hour) * 6, z: h.z + Math.sin(g.world.sky.hour) * 6 } : null; r = 0.5; break;
      default: o = h; r = 2.6;
    }
    if (!o) return h ? this.door(h, v.i) : [home.x + 2, home.z + 2];
    return off(o, r);
  }
  update(dt) {
    const g = this.game;
    if (g.world.loc !== 'home' || !this.views.length) return;
    const hr = g.world.sky.hour, working = hr >= WORK_START && hr < WORK_END;
    for (const v of this.views) {
      const n = v.n;
      if (!n.visible || n.talking) continue;
      const guardNight = v.s.job === 'guard' && !working;
      const goal = (working && this.eff(v.s) > 0) || guardNight ? 'work' : 'home';
      if (v.goal !== goal || (goal === 'work' && v.s.job === 'guard' && !n.target && (v.workT -= dt) < 0)) {
        v.goal = goal; v.workT = 6;
        const h = this.hutFor(v.i);
        const [x, z] = goal === 'work' ? this.workSpot(v) : h ? this.door(h, v.i) : [this.home0().x, this.home0().z];
        n.walkTo(x, z);
      }
      if (goal === 'work' && !n.target && !n.anim.busy) {
        v.workT -= dt;
        if (v.workT < 0) { v.workT = 2.5 + Math.random() * 3; n.anim.play(JOB_ANIM[v.s.job] || 'gather'); }
      }
    }
  }
  catchUp() { this.countBeds(); }
  // the island's buildings are back: settlers go to their huts
  onWorld() { this.locReady = false; }
  restoreLoc() { this.locReady = true; if (this.game.world.loc === 'home') this.spawnPeople('home'); else this.views = []; }

  // ---------------------------------------------------------------- stockpile, dialog and panels
  collect() {
    const g = this.game;
    let n = 0, left = 0;
    for (const id of Object.keys(this.stock)) {
      const k = this.stock[id], room = g.inv.room(id), give = Math.min(k, room);
      if (give > 0) { g.inv.add(id, give); this.take(id, give); n += give; g.ui.feed(id, give); }
      if (this.stock[id]) left += this.stock[id];
    }
    if (n) g.audio.play('pickup');
    g.toast(left ? 'stockPartly' : n ? 'stockTaken' : 'stockEmpty', { n, m: left }, left ? 'bad' : n ? 'good' : null);
  }
  deposit(id, n) { const g = this.game; const k = Math.min(n, g.inv.count(id)); if (k > 0) { g.inv.remove(id, k); this.put(id, k); } return k; }
  dialogOptions(id, n) {
    const g = this.game, P = PEOPLE[id];
    if (id === 'odile') return this.harbourOptions(n);
    if (!P || !P.recruit) return [];
    const s = this.get(id);
    if (!s) {
      if (g.world.loc !== 'city' || g.people.r(id).joined) return [];
      return [{ label: t('inviteX', { x: t('loc_home') }), run: () => {
        const miss = this.canJoin(id);
        if (miss.length) { g.people.openDialog(n, t('inviteMissing', { x: miss.join(', ') })); return; }
        this.join(id);
        g.people.openDialog(n, t('inviteYes'));
      } }];
    }
    return [
      { label: t('askMood'), run: () => g.people.openDialog(n, t(s.mor >= 75 ? 'saysHappy' : s.mor >= 45 ? 'saysOk' : s.mor > 0 ? 'saysLow' : 'saysStrike') + ' ' + this.lastWork(s)) },
      { label: t('changeJob'), run: () => this.openJobPicker(s, () => g.people.openDialog(n, t('jobOk', { x: t('r_' + s.job) }))) },
    ];
  }
  // ---------------------------------------------------------------- the harbour: shipping and the trade route
  harbourOptions(n) {
    const g = this.game, out = [];
    out.push({ label: t('optShip'), run: () => { if (this.countBeds() < 1) { g.people.openDialog(n, t('shipNeedHut')); return; } g.ui.closeModal(); this.openShipping(); } });
    if (!this.route) {
      const ok = g.people.trust('odile') >= 30;
      out.push({ label: t('optRoute', { n: ROUTE_COST }), run: () => {
        if (!ok) { g.people.openDialog(n, t('routeNeedTrust')); return; }
        if (this.countBeds() < 1) { g.people.openDialog(n, t('shipNeedHut')); return; }
        if (!g.spendCoins(ROUTE_COST)) { g.people.openDialog(n, t('recipeNoMoney')); return; }
        this.route = true; g.emit('tradeRoute'); g.audio.play('quest');
        g.people.openDialog(n, t('routeOpen', { n: KEEP }));
      } });
    } else out.push({ label: t('optRouteStop'), run: () => { this.route = false; g.people.openDialog(n, t('routeStopped')); } });
    return out;
  }
  shipCost(n) { return Math.max(5, Math.ceil(n / 5)); }
  openShipping() {
    const g = this.game, ui = g.ui;
    const render = () => {
      const m = ui.modals.querySelector('#ship');
      if (!m) return;
      const rows = [];
      g.inv.slots.forEach((q, i) => { if (q && !ITEMS[q.id].tool && ITEMS[q.id].cat !== 'quest') rows.push(`<div class="row-card"><img class="big" src="${ICONS[q.id] || ''}" alt=""><div class="rc-main"><b>${esc(t(q.id))} ×${q.count}</b><small>${esc(t('shipFee', { n: this.shipCost(q.count) }))}</small></div><div class="btnrow"><button class="btn small" data-ship="${i}" ${g.coins >= this.shipCost(q.count) ? '' : 'disabled'}>${esc(t('shipBtn'))}</button></div></div>`); });
      m.querySelector('.shbody').innerHTML = `<p class="muted">${esc(t('shipHelp'))}</p>${rows.join('') || `<p class="muted">${esc(t('shipNothing'))}</p>`}`;
      m.querySelectorAll('[data-ship]').forEach(b => b.addEventListener('click', () => {
        ui.click();
        const q = g.inv.slots[+b.dataset.ship];
        if (!q || !g.spendCoins(this.shipCost(q.count))) return;
        this.put(q.id, q.count); g.inv.slots[+b.dataset.ship] = null; g.inv.changed();
        g.audio.play('coin'); g.toast('shipped', { x: t(q.id), n: q.count }, 'good'); g.emit('ship', q.id, q.count);
        render();
      }));
    };
    ui.openModal('ship', ui.head(t('optShip')) + '<div class="shbody scroll"></div>');
    render();
  }
  // every morning the trade boat takes what the settlement has too much of
  exportSurplus() {
    const g = this.game;
    if (!this.route || !g.economy) return;
    let items = 0, coins = 0;
    for (const [id, n] of Object.entries(this.stock)) {
      const d = ITEMS[id];
      if (!d || n <= KEEP || d.cat === 'seed' || d.cat === 'quest') continue;
      const k = n - KEEP;
      const price = Math.max(g.economy.sellPrice('market', id), g.economy.sellPrice('store', id), g.economy.sellPrice('guild', id));
      if (price <= 0) continue;
      this.take(id, k); items += k; coins += Math.floor(k * price * 0.85);
    }
    this.routeLog = items ? { a: items, b: coins } : null;
    if (coins) { g.coins = (g.coins || 0) + coins; g.ui.dirty = true; g.emit('coins', coins); }
  }
  lastWork(s) { const r = this.report.find(r => r.id === s.id); return r ? t(r.k, r.p) : ''; }
  openJobPicker(s, after) {
    const g = this.game, ui = g.ui;
    const m = ui.openModal('jobs', ui.head(t('jobFor', { x: t('n_' + s.id) })) + `<div class="scroll">${ROLES.map(r => `<div class="row-card ${r === s.job ? 'hl' : ''}"><div class="rc-main"><b>${esc(t('r_' + r))}${r === s.role ? ' ★' : ''}</b><small>${esc(t('jd_' + r))}</small></div><div class="btnrow"><button class="btn small ${r === s.job ? '' : 'alt'}" data-job="${r}">${esc(r === s.job ? t('current') : t('assign'))}</button></div></div>`).join('')}</div><p class="muted">${esc(t('specialtyNote'))}</p>`, true);
    m.querySelectorAll('[data-job]').forEach(b => b.addEventListener('click', () => { ui.click(); s.job = b.dataset.job; const v = this.views.find(v => v.s === s); if (v) v.goal = null; ui.closeModal(); if (after) after(); }));
  }
  overviewHTML(withActions) {
    const g = this.game;
    const stock = Object.entries(this.stock).filter(([, n]) => n > 0);
    const food = Object.entries(this.stock).reduce((a, [id, n]) => a + (ITEMS[id] && ITEMS[id].food && !ITEMS[id].med ? (ITEMS[id].food.hunger || 0) * n : 0), 0);
    const days = this.list.length ? Math.floor(food / (NEED * this.list.length)) : 0;
    const rows = this.list.map(s => `<div class="row-card"><img class="big" src="${ICONS['npc_' + s.id] || ''}" alt=""><div class="rc-main"><b>${esc(t('n_' + s.id))} · ${esc(t('r_' + s.job))}${s.job !== s.role ? ` <small class="muted">(${esc(t('r_' + s.role))} ★)</small>` : ''}</b>
      <small>${esc(t('morale'))} <span class="mbar"><i style="width:${Math.round(s.mor)}%"></i></span> ${esc(this.moodWord(s))}</small><small class="muted">${esc(this.lastWork(s) || t('rp_new'))}</small></div>
      ${withActions ? `<div class="btnrow"><button class="btn small alt" data-jobfor="${s.id}">${esc(t('changeJob'))}</button></div>` : ''}</div>`).join('');
    return `<div class="row-card"><div class="rc-main"><b>${esc(t('settlersN', { n: this.list.length, m: this.beds }))}</b><small>${esc(t('foodDays', { n: days }))}</small>${this.route ? `<small class="good">${esc(this.routeLog ? t('routeLog', this.routeLog) : t('routeOn', { n: KEEP }))}</small>` : ''}</div></div>
      <h3>${esc(t('stockpile'))}</h3>
      <div class="costs">${stock.map(([id, n]) => `<span class="cost ok"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${n}</span>`).join('') || `<small class="muted">${esc(t('stockNone'))}</small>`}</div>
      ${withActions ? `<div class="btnrow">${stock.length ? `<button class="btn small" data-take>${esc(t('takeAll'))}</button>` : ''}</div>
      <h3>${esc(t('giveFood'))}</h3><div class="btnrow wrap">${Object.keys(ITEMS).filter(id => ITEMS[id].food && !ITEMS[id].med && g.inv.count(id) > 0).map(id => `<button class="btn small alt" data-dep="${id}"><img src="${ICONS[id]}" alt="" style="width:18px;vertical-align:middle"> ${esc(t(id))} ×${g.inv.count(id)}</button>`).join('') || `<small class="muted">${esc(t('noFoodToGive'))}</small>`}</div>` : ''}
      <h3>${esc(t('settlers'))}</h3>${rows || `<p class="muted">${esc(t('noSettlers'))}</p>`}`;
  }
  bindOverview(el, render) {
    const g = this.game;
    const tk = el.querySelector('[data-take]'); if (tk) tk.addEventListener('click', () => { g.ui.click(); this.collect(); render(); });
    el.querySelectorAll('[data-dep]').forEach(b => b.addEventListener('click', () => { g.ui.click(); this.deposit(b.dataset.dep, g.inv.count(b.dataset.dep)); render(); }));
    el.querySelectorAll('[data-jobfor]').forEach(b => b.addEventListener('click', () => { g.ui.click(); const s = this.get(b.dataset.jobfor); this.openJobPicker(s, () => { const h = g.structures.nearestOf('hut', 8); if (h) g.structures.openPanel(h); }); }));
  }
  journalTab() { return { id: 'settlement', label: t('tabSettlement'), render: el => { el.innerHTML = `<p>${esc(t('settleIntro'))}</p>` + this.overviewHTML(false); } }; }

  // ---------------------------------------------------------------- huts
  register() {
    const g = this.game, S = g.structures, T = this;
    S.register('hut', {
      sys: 'settlement', cost: { wood: 20, plank: 6, rope: 4 }, levels: [{ plank: 8, cloth: 4, stone: 10 }, { brick: 10, glass: 2, iron: 2 }],
      place: { hw: 1.9, hd: 1.8, slope: 1.0 }, r: 1, range: 3.0,
      geo: lv => STRUCTURE_GEO.hut(lv),
      actions: (s, add) => {
        const n = Object.values(T.stock).reduce((a, b) => a + b, 0);
        if (n) add('takeStock', t('takeStockN', { n }), { glyph: GLYPH.chest, pri: 9, run: () => T.collect() });
        const hr = g.world.sky.hour;
        if (hr >= 20 || hr < 5) add('sleepHut', t('sleepHut'), { glyph: GLYPH.bed, pri: 7, run: () => g.sleepAt('hut') });
      },
      info: s => t('hutInfo', { n: BEDS[Math.min(3, s.level)], m: T.list.length, b: T.countBeds() }),
      panel: () => T.overviewHTML(true),
      bind: (s, el, render) => T.bindOverview(el, render),
    });
  }
  onEvent(ev, id) {
    if (ev === 'gift' && this.get(id)) { const s = this.get(id); s.mor = Math.min(100, s.mor + 10); }
    if (ev === 'structure' && id === 'hut') { this.countBeds(); if (this.game.world.loc === 'home') this.spawnPeople('home'); }
  }
}

addStrings({
  hut: ['Settler Hut', '定居者小屋'], d_hut: ['Beds for settlers (2, then 3 and 4 when upgraded). The settlement stockpile is collected here.', '供定居者居住（2 张床，升级后 3、4 张）。在这里领取定居点库存。'],
  lvl_hut_2: ['Plastered: 3 beds, happier settlers.', '抹灰墙：3 张床，定居者更开心。'], lvl_hut_3: ['Brick and glass: 4 beds, happiest settlers.', '砖墙玻璃窗：4 张床，定居者最开心。'],
  hutInfo: ['{n} beds here · settlers {m}/{b}', '这里 {n} 张床 · 定居者 {m}/{b}'],
  takeStockN: ['Collect settlement goods ({n})', '领取定居点物资（{n}）'], sleepHut: ['Sleep in the hut', '在小屋里睡觉'],
  stockTaken: ['Collected {n} items from the stockpile.', '从库存中领取了 {n} 件物品。'], stockPartly: ['Collected {n}; {m} left (backpack full).', '领取了 {n} 件；还剩 {m} 件（背包满了）。'], stockEmpty: ['The stockpile is empty.', '库存是空的。'],
  missTrust: ['more friendship (♥1)', '更多友谊（♥1）'], missBed: ['a free bed in a settler hut on your island', '岛上定居者小屋里的空床位'],
  inviteX: ['Invite to {x}', '邀请到{x}'], inviteMissing: ['I\'d love to come… but first I need: {x}.', '我很想去……但我需要：{x}。'],
  inviteYes: ['Really? Thank you! I\'ll take the next ferry over. See you on the island!', '真的吗？谢谢你！我搭下一班渡船过去。岛上见！'],
  settlerJoins: ['{x} is moving to your island!', '{x}要搬到你的岛上了！'], medicCare: ['{x} patched you up while you slept.', '{x}在你睡觉时为你治疗了。'],
  askMood: ['How are you doing?', '你过得怎么样？'], changeJob: ['Change job…', '换工作…'], jobFor: ['Job for {x}', '给{x}安排工作'], jobOk: ['Sure — {x} it is!', '好的——就做{x}！'],
  current: ['Current', '当前'], assign: ['Assign', '安排'], specialtyNote: ['★ is their specialty. Other jobs are done at 60% efficiency.', '★ 是他们的专长。其他工作效率为 60%。'],
  saysHappy: ['I love it here!', '我爱这里！'], saysOk: ['It\'s a good life.', '日子过得不错。'], saysLow: ['I\'m hungry and tired… is there any food in the stockpile?', '我又饿又累……库存里还有吃的吗？'], saysStrike: ['I can\'t work on an empty stomach. Please, food!', '饿着肚子没法干活。求你了，给点吃的！'],
  moodHappy: ['happy', '开心'], moodOk: ['content', '满足'], moodLow: ['unhappy', '不开心'], moodStrike: ['on strike', '罢工'],
  morale: ['Morale', '士气'], settlers: ['Settlers', '定居者'], settlersN: ['Settlers {n} · beds {m}', '定居者 {n} · 床位 {m}'], foodDays: ['Food in the stockpile: about {n} days. Settlers eat every morning.', '库存食物：约 {n} 天。定居者每天早上吃饭。'],
  stockpile: ['Stockpile', '库存'], stockNone: ['Empty.', '空的。'], takeAll: ['Take everything', '全部领取'], giveFood: ['Give food to the stockpile', '把食物放进库存'], noFoodToGive: ['No food in your backpack.', '背包里没有食物。'],
  noSettlers: ['Nobody lives here yet. Build a settler hut, then invite survivors you meet in Port Haven — or rescue castaways at sea.', '这里还没有人住。建一座定居者小屋，然后邀请你在港湾城遇到的幸存者——或在海上救起遇难者。'],
  tabSettlement: ['Settlement', '定居点'], settleIntro: ['Settlers work every day and put what they make in the stockpile. Collect it at any settler hut.', '定居者每天工作，把产出放进库存。在任意定居者小屋领取。'],
  rp_new: ['Just arrived.', '刚刚到达。'], rp_hungry: ['Went hungry — the stockpile has no food!', '挨饿了——库存里没有食物！'], rp_strike: ['Refused to work (too hungry).', '拒绝工作（太饿了）。'],
  rp_farmer: ['Watered {a}, harvested {b}, replanted {c}.', '浇了 {a} 块地，收获 {b}，补种 {c}。'], rp_forage: ['No fields yet — foraged berries and herbs.', '还没有田地——采了些浆果和草药。'],
  rp_rancher: ['Collected {a} produce, added {b} feed, petted the animals.', '收集了 {a} 份产品，添了 {b} 份饲料，抚摸了动物。'], rp_trapper: ['No pen yet — set snares for hides and feathers.', '还没有畜栏——设了陷阱捉兽皮和羽毛。'],
  rp_fisher: ['Caught {a} fish.', '钓到了 {a} 条鱼。'], rp_wood: ['Chopped {a} wood.', '砍了 {a} 块木头。'], rp_miner: ['Mined {a} stone (ore: {x}).', '采了 {a} 块石头（矿石：{x}）。'],
  rp_builder: ['Repaired {a} things.', '修好了 {a} 样东西。'], rp_planks: ['Nothing to repair — sawed planks.', '没有要修的——锯了些木板。'], rp_cook: ['Cooked {a} meals.', '做了 {a} 份饭。'],
  rp_medic: ['Made {a} bandages and salves.', '做了 {a} 份绷带和药膏。'], rp_guard: ['Kept watch. No beast came near the huts.', '站岗放哨。没有野兽靠近小屋。'],
  rp_scholar: ['Wrote {a} pages of research notes.', '写了 {a} 页研究笔记。'], rp_chart: ['Worked out where {x} is — it is on your sea chart now!', '推算出了{x}的位置——已标在你的海图上！'],
  optShip: ['Ship goods to my island', '把货物运到我的岛上'], shipNeedHut: ['Deliveries go to your settlement stockpile. Build a settler hut on your island first.', '货物会送到你的定居点库存。先在岛上建一座定居者小屋。'],
  shipHelp: ['The supply boat carries goods from your backpack to the settlement stockpile on Castaway Isle (1¢ per 5 items, at least 5¢). Collect them at any settler hut.', '补给船把你背包里的货物运到漂流岛的定居点库存（每 5 件 1¢，至少 5¢）。在任意定居者小屋领取。'],
  shipFee: ['Fee {n}¢', '运费 {n}¢'], shipBtn: ['Ship', '运送'], shipNothing: ['Nothing to ship.', '没有可运送的东西。'], shipped: ['{n} × {x} shipped to your island.', '{n} 个{x}已运往你的岛。'],
  optRoute: ['Start a trade route ({n}¢)', '开通贸易航线（{n}¢）'], routeNeedTrust: ['A trade route needs a captain who trusts you. Come back when we are good friends (♥2).', '贸易航线需要一个信任你的船长。等我们成了好朋友（♥2）再来吧。'],
  routeOpen: ['Done! Every morning my boat calls at your island and sells whatever your stockpile has more than {n} of. The coins come straight to you.', '成交！每天早上我的船会去你的岛，把库存中超过 {n} 个的东西卖掉。钱直接给你。'],
  optRouteStop: ['Stop the trade route', '停止贸易航线'], routeStopped: ['As you wish. Just say when you want it back.', '如你所愿。需要时再告诉我。'],
  routeOn: ['Trade route: surplus above {n} is sold every morning.', '贸易航线：每天早上卖掉超过 {n} 个的剩余物资。'], routeLog: ['Trade boat: sold {a} items for {b}¢ this morning.', '贸易船：今早卖掉 {a} 件物品，得 {b}¢。'],
  hi_settler: ['Morning! Thanks again for giving me a home here.', '早上好！再次感谢你给了我一个家。'],
  ch_settler_0: ['The sea breeze here beats the city smoke any day.', '这里的海风比城里的烟好多了。'], ch_settler_1: ['If the stockpile runs low, we all feel it. Keep it stocked, boss!', '库存一少，大家都能感觉到。记得补货啊，老大！'],
  ch_settler_2: ['I heard wolves last night — glad we have the huts.', '昨晚听到狼叫——还好有小屋。'],
  jd_farmer: ['Waters fields every day, harvests ripe crops and replants them from the stockpile.', '每天浇地，收获成熟的作物，并用库存的种子补种。'],
  jd_rancher: ['Collects eggs, milk and wool, fills troughs from the stockpile, pets and treats animals.', '收集蛋、奶和羊毛，用库存装满食槽，抚摸并治疗动物。'],
  jd_fisher: ['Catches fish every day (sometimes seaweed or a pearl).', '每天捕鱼（有时有海藻或珍珠）。'], jd_woodcutter: ['Chops wood and gathers fiber and resin.', '砍木头，收集纤维和树脂。'],
  jd_miner: ['Mines stone, the island\'s ores and clay.', '开采石头、岛上的矿石和黏土。'], jd_builder: ['Repairs storm damage to buildings and your boat; saws planks otherwise.', '修复建筑和船的风暴损伤；没事时锯木板。'],
  jd_cook: ['Cooks meals from the stockpile with the recipes you know. Settlers need less food.', '用你会的食谱和库存做饭。定居者吃得更少。'],
  jd_medic: ['Makes bandages and salves; heals you fully when you sleep at home.', '做绷带和药膏；你在家睡觉时为你完全治疗。'],
  jd_guard: ['Patrols the huts: wolves and boars keep away from the settlement.', '在小屋周围巡逻：狼和野猪不会靠近定居点。'], jd_scholar: ['Writes research notes and charts unknown islands.', '写研究笔记，推算未知岛屿的位置。'],
});
