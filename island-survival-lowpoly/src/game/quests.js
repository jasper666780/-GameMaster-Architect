// Quests: hand-written chains (the story, the Port Haven contact chain, town
// projects) plus requests that every townsperson generates from their job
// (deliver, gather, hunt, cook, craft, explore, rescue…), with objectives
// tracked from game events and a journal to follow them.
import { ITEMS } from './inventory.js';
import { LOCATIONS } from '../world/biomes.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { RNG } from '../core/math.js';
import { PEOPLE } from '../data/people.js';

const MAX_ACTIVE = 8;
// what each townsperson tends to ask for: [kind, pool]
const REQUESTS = {
  odile: [['have', ['raw_fish', 'smoked_fish', 'rope', 'plank', 'coral', 'seaweed']], ['ev:fish'], ['ev:crate'], ['ev:arrive'], ['ev:kill:wolf'], ['parcel']],
  mara: [['have', ['coconut', 'banana', 'hide', 'wood', 'stone', 'gold', 'amber', 'fiber', 'clay']], ['ev:sell'], ['parcel']],
  tomas: [['have', ['carrot', 'potato', 'wheat', 'corn', 'tomato', 'pumpkin', 'egg', 'milk', 'wool']], ['ev:harvest'], ['ev:plant']],
  lena: [['have', ['raw_fish', 'raw_meat', 'mushroom', 'fire_pepper', 'cocoa', 'egg', 'berries', 'salt', 'tomato']], ['ev:cook'], ['ev:fish']],
  ines: [['have', ['herb', 'moonflower', 'snowberry', 'bandage', 'salve', 'water', 'seaweed']], ['parcel']],
  rafi: [['have', ['scrap', 'copper', 'iron', 'gears', 'sulfur', 'charcoal', 'glass']], ['ev:mine'], ['ev:crate'], ['ev:craft']],
  okafor: [['have', ['crystal', 'ancient_coin', 'coral', 'obsidian', 'amber', 'feather', 'bone', 'pearl']], ['ev:discover'], ['ev:arrive'], ['ev:dive']],
  bruno: [['have', ['wood', 'stone', 'plank', 'brick', 'clay', 'rope', 'iron', 'glass']], ['ev:chop'], ['ev:build'], ['ev:craft']],
  sela: [['ev:kill:wolf'], ['ev:kill:boar'], ['ev:arrive'], ['ev:recruit'], ['have', ['pumpkin', 'feast', 'gold', 'pearl']], ['parcel']],
  rhea: [['have', ['salt', 'medicine', 'cooked_fish', 'rice']]],
};
const EV_TARGETS = {
  fish: () => null, crate: () => null, sell: () => null, plant: () => null, dive: () => null, build: () => null, recruit: () => null,
  harvest: r => r.pick([null, 'carrot', 'potato', 'wheat', 'corn', 'tomato']),
  cook: r => r.pick([null, 'cooked_fish', 'stew', 'bread', 'corn_soup', 'omelette', 'fruit_salad']),
  mine: r => r.pick([null, 'copper', 'iron', 'gold', 'sulfur']),
  chop: r => r.pick([null, 'palm', 'jungle', 'pine']),
  craft: r => r.pick([null, 'rope', 'plank', 'brick', 'iron_axe', 'chest', 'fishing_rod']),
  discover: () => null,
};
const EV_N = { fish: [3, 6], crate: [1, 3], sell: [40, 120], plant: [4, 10], harvest: [4, 10], cook: [2, 5], mine: [3, 8], chop: [3, 6], craft: [1, 3], discover: [2, 4], kill: [2, 5], dive: [1, 3], build: [1, 3], recruit: [1, 1] };

// ---------------------------------------------------------------- hand-written quests
// objs: have (items handed in), ev (event counter), flag (game condition)
export const QUESTS = {
  // Port Haven contact chain
  c_contact: { giver: null, auto: g => g.known.city, objs: [{ t: 'ev', ev: 'arrive', arg: 'city', n: 1 }], reward: { coins: 20 }, next: 'c_trade' },
  c_trade: { giver: 'mara', objs: [{ t: 'ev', ev: 'sell', n: 25 }, { t: 'ev', ev: 'buy', n: 1 }], reward: { coins: 15, trust: 6, rep: 4 }, next: 'c_friends' },
  c_friends: { giver: 'sela', objs: [{ t: 'flag', f: 'friends3', n: 3 }], reward: { coins: 30, rep: 8, items: { cloth: 2 } }, next: 'c_neighbour' },
  c_neighbour: { giver: 'sela', sys: 'settlement', objs: [{ t: 'ev', ev: 'recruit', n: 1 }], reward: { coins: 40, rep: 10 }, next: 'c_supply' },
  c_supply: { giver: 'bruno', objs: [{ t: 'have', item: 'wood', n: 20 }, { t: 'have', item: 'stone', n: 15 }], reward: { coins: 60, trust: 10, rep: 6, items: { brick: 6 } }, next: 'c_lamp' },
  c_wen: { giver: 'odile', auto: g => g.people && g.people.trust('odile') >= 10, objs: [{ t: 'ev', ev: 'rescue', arg: 'wen', n: 1 }], reward: { coins: 50, trust: 15, rep: 10, items: { fishing_rod: 1 } } },
  c_lamp: { giver: 'sela', project: true, objs: [{ t: 'have', item: 'glass', n: 6 }, { t: 'have', item: 'copper', n: 6 }, { t: 'have', item: 'gears', n: 2 }], reward: { coins: 80, rep: 15, flag: 'lighthouse' }, next: 'c_harbour' },
  c_harbour: { giver: 'odile', project: true, objs: [{ t: 'have', item: 'plank', n: 30 }, { t: 'have', item: 'rope', n: 10 }, { t: 'have', item: 'iron', n: 10 }], reward: { coins: 120, rep: 15, flag: 'harbourCrane', items: { sailcloth: 4 } }, next: 'c_hero' },
  c_hero: { giver: 'sela', objs: [{ t: 'flag', f: 'rep', n: 100 }], reward: { coins: 200, items: { relic_armor: 1 }, flag: 'havenHero' } },
  // the main story, chapter by chapter (each one starts when the last is done)
  ch1: { giver: null, auto: () => true, objs: [{ t: 'flag', f: 'house', n: 1 }, { t: 'flag', f: 'bottleRead', n: 1 }, { t: 'flag', f: 'pier', n: 1 }], reward: { coins: 15 }, next: 'ch2' },
  ch2: { giver: null, objs: [{ t: 'flag', f: 'visitedCity', n: 1 }, { t: 'flag', f: 'islands', n: 1 }], reward: { coins: 30 }, next: 'ch3' },
  ch3: { giver: null, objs: [{ t: 'flag', f: 'journals', n: 5 }, { t: 'flag', f: 'islands', n: 4 }], reward: { coins: 60, items: { rope: 4, ancient_coin: 3 } }, next: 'ch4' },
  ch4: { giver: null, objs: [{ t: 'flag', f: 'keys', n: 3 }], reward: { coins: 80, items: { relic: 1 } }, next: 'ch5' },
  ch5: { giver: null, objs: [{ t: 'flag', f: 'gateOpen', n: 1 }, { t: 'flag', f: 'guardian', n: 1 }, { t: 'flag', f: 'heart', n: 1 }], reward: { coins: 250 } },
  // side stories
  s_wardens: { giver: null, auto: g => g.bosses && g.bosses.count >= 1, objs: [{ t: 'flag', f: 'wardens', n: 5 }], reward: { coins: 200, items: { relic: 2 } } },
  s_riddles: { giver: null, auto: g => g.ancients && Object.keys(g.ancients.solved).length >= 1, objs: [{ t: 'flag', f: 'puzzles', n: 4 }], reward: { coins: 100, items: { crystal: 3 } } },
  s_company: { giver: null, auto: g => g.empire && g.empire.hq >= 1, objs: [{ t: 'flag', f: 'outposts', n: 2 }, { t: 'flag', f: 'ships', n: 1 }, { t: 'flag', f: 'projects', n: 1 }], reward: { coins: 150, items: { gears: 2, sailcloth: 1 } } },
  s_legacy: { giver: null, auto: g => g.empire && Object.keys(g.empire.done).length >= 1, objs: [{ t: 'flag', f: 'hq', n: 3 }, { t: 'flag', f: 'outposts', n: 6 }, { t: 'flag', f: 'projects', n: 5 }], reward: { coins: 600, items: { relic: 2 } } },
};

export class Quests {
  constructor(game) {
    this.game = game;
    this.key = 'qst';
    this.name = 'quests';
    this.reset();
  }
  reset() {
    this.active = [];      // quest instances
    this.offers = {};      // npc -> offered request
    this.done = {};        // story quest id -> 1
    this.completed = 0;
    this.tracked = null;
    this.seq = 0;
  }
  newGame() { this.reset(); }
  serialize() { return { active: this.active, offers: this.offers, done: this.done, completed: this.completed, tracked: this.tracked, seq: this.seq }; }
  restore(d) {
    this.reset();
    if (!d) return;
    this.active = (d.active || []).filter(q => q && q.objs);
    this.offers = d.offers || {}; this.done = d.done || {}; this.completed = d.completed || 0; this.tracked = d.tracked || null; this.seq = d.seq || 0;
  }

  // ---------------------------------------------------------------- creation
  instance(id) {
    const Q = QUESTS[id];
    return { id, uid: 'q' + (++this.seq), giver: Q.giver, story: true, project: !!Q.project, objs: Q.objs.map(o => ({ ...o, got: 0 })), reward: Q.reward, day: this.game.world.sky.day };
  }
  start(id, quiet) {
    if (this.done[id] || this.active.some(q => q.id === id)) return null;
    const q = this.instance(id);
    // nobody is left in town to invite (a head start): the neighbours are already here
    const g = this.game;
    if (id === 'c_neighbour' && g.settlement && g.settlement.list.length && Object.keys(PEOPLE).every(p => !PEOPLE[p].recruit || PEOPLE[p].castaway || g.people.r(p).joined)) for (const o of q.objs) o.got = o.n;
    this.active.push(q);
    if (!this.tracked) this.tracked = q.uid;
    if (!quiet) { this.game.toast('questNew', { x: this.title(q) }, 'good'); this.game.audio.play('quest'); }
    this.check();
    return q;
  }
  // a fresh request from a townsperson, scaled to how far the player has come
  makeRequest(npc) {
    const g = this.game, pool = REQUESTS[npc];
    if (!pool) return null;
    const rng = new RNG((g.world.sky.day * 977 + npc.length * 131 + this.seq * 17) | 0);
    const tier = 1 + Object.keys(g.known).length / 3 + (g.economy ? g.economy.repLevel() * 0.4 : 0);
    // only ask for what the player can actually get right now
    const EV_SYS = { harvest: 'farming', plant: 'farming', recruit: 'settlement', dive: 'diving' };
    const usable = pool.map(k => k[0] === 'have' ? [k[0], k[1].filter(id => ITEMS[id] && g.itemAvailable(id))] : k)
      .filter(k => (k[0] === 'have' ? k[1].length > 0 : !EV_SYS[k[0].split(':')[1]] || !!g[EV_SYS[k[0].split(':')[1]]]));
    if (!usable.length) return null;
    const kind = rng.pick(usable);
    const [k, a, b] = kind[0].split(':');
    let objs, value;
    if (k === 'have') {
      const item = rng.pick(kind[1].filter(id => ITEMS[id]));
      const v = ITEMS[item].value || 2;
      const n = Math.max(1, Math.min(20, Math.round((rng.range(18, 40) * tier) / v)));
      objs = [{ t: 'have', item, n, got: 0 }];
      value = v * n;
    } else if (k === 'ev') {
      const ev = a;
      const arg = b || (EV_TARGETS[ev] ? EV_TARGETS[ev](rng) : null);
      const [lo, hi] = EV_N[ev] || [1, 3];
      let n = Math.round(rng.range(lo, hi) * (ev === 'sell' ? tier : 1));
      if (ev === 'arrive') {
        const opts = Object.keys(LOCATIONS).filter(l => l !== 'city' && l !== 'home' && g.known[l]);
        if (!opts.length) return null;
        objs = [{ t: 'ev', ev, arg: rng.pick(opts), n: 1, got: 0 }];
        value = 40;
      } else {
        objs = [{ t: 'ev', ev, arg, n, got: 0 }];
        value = ev === 'sell' ? n * 0.4 : n * 8 + 10;
      }
    } else if (k === 'parcel') {
      const targets = ['rhea', 'odile', 'mara', 'tomas', 'lena', 'ines', 'rafi', 'okafor', 'bruno', 'sela'].filter(p => p !== npc && (p !== 'rhea' || g.known.swamp));
      const to = rng.pick(targets);
      objs = [{ t: 'parcel', to, n: 1, got: 0 }];
      value = to === 'rhea' ? 60 : 20;
    } else return null;
    const coins = Math.max(10, Math.round(value * 1.25 + 5));
    return { id: 'req', uid: 'r' + (++this.seq), giver: npc, story: false, objs, reward: { coins, trust: 8, rep: 2 + Math.round(tier) }, day: g.world.sky.day };
  }
  onDay(day) {
    // townspeople you know come up with new requests
    const g = this.game;
    for (const npc of Object.keys(REQUESTS)) {
      const o = this.offers[npc];
      if (o && day - o.day < 3) continue;
      if (!g.people || !g.people.r(npc).met) continue;
      if (this.active.some(q => q.giver === npc && !q.story)) continue;
      const q = this.makeRequest(npc);
      if (q) this.offers[npc] = q; else delete this.offers[npc];
    }
    this.check();
  }
  onEvent(ev, arg, n = 1) {
    const g = this.game;
    if (ev === 'meet' && !this.offers[arg] && REQUESTS[arg]) { const q = this.makeRequest(arg); if (q) this.offers[arg] = q; }
    let changed = false;
    for (const q of this.active) for (const o of q.objs) {
      if (o.t !== 'ev' || o.ev !== ev || o.got >= o.n) continue;
      if (o.arg && o.arg !== arg) continue;
      o.got = Math.min(o.n, o.got + (ev === 'sell' ? (arguments[3] || 0) : ev === 'buy' ? 1 : typeof n === 'number' ? n : 1));
      changed = true;
    }
    if (changed) { this.check(); g.ui.dirty = true; }
    this.autoStart();
  }
  autoStart() {
    const g = this.game;
    for (const [id, Q] of Object.entries(QUESTS)) if (Q.auto && !this.done[id] && !this.active.some(q => q.id === id) && Q.auto(g)) {
      if (Q.giver) { if (!this.offers['story_' + id]) this.offers['story_' + id] = { story: id, giver: Q.giver }; }
      else this.start(id);
    }
  }
  update(dt) { this.autoT = (this.autoT || 0) - dt; if (this.autoT <= 0) { this.autoT = 1; this.autoStart(); this.check(); } }

  // ---------------------------------------------------------------- progress
  objDone(q, o) {
    const g = this.game;
    if (o.t === 'have') return g.inv.count(o.item) + (o.got || 0) >= o.n;
    if (o.t === 'flag') return this.flagValue(o.f) >= o.n;
    return o.got >= o.n;
  }
  flagValue(f) {
    const g = this.game;
    if (f === 'friends3') return g.people ? Object.keys(g.people.rel).filter(id => g.people.trust(id) >= 10).length : 0;
    if (f === 'rep') return g.economy ? g.economy.rep : 0;
    if (f === 'house') return g.house ? 1 : 0;
    if (f === 'pier') return g.dockRepaired ? 1 : 0;
    for (const sy of g.systems) if (sy !== this && sy.flagValue) { const v = sy.flagValue(f); if (v != null) return v; }
    return g.flags[f] ? 1 : 0;
  }
  ready(q) { return q.objs.every(o => this.objDone(q, o)); }
  // story quests without a giver complete by themselves
  check() {
    for (const q of [...this.active]) if (!q.giver && this.ready(q)) this.complete(q);
  }
  complete(q) {
    const g = this.game;
    // hand in items
    for (const o of q.objs) if (o.t === 'have') { const need = o.n - (o.got || 0); if (need > 0) g.inv.remove(o.item, need); }
    const i = this.active.indexOf(q);
    if (i < 0) return;
    this.active.splice(i, 1);
    // mark it done before rewards fire events (coins etc.), so it is not auto-started again
    if (q.story) this.done[q.id] = 1;
    if (this.tracked === q.uid) this.tracked = this.active[0] ? this.active[0].uid : null;
    const R = q.reward || {};
    if (R.coins) g.addCoins(R.coins);
    for (const [id, n] of Object.entries(R.items || {})) g.sailing.stow(id, n);
    if (R.trust && q.giver && g.people) g.people.addTrust(q.giver, R.trust);
    if (R.rep && g.economy) g.economy.addRep(R.rep);
    if (R.flag) g.flags[R.flag] = true;
    this.completed++;
    g.toast('questDone', { x: this.title(q) }, 'good');
    g.audio.play('levelUp');
    g.emit('questDone', q.id, q);
    const next = q.story && QUESTS[q.id].next;
    if (next) { const N = QUESTS[next]; if (N.giver) this.offers['story_' + next] = { story: next, giver: N.giver }; else this.start(next); }
    g.saveGame(false, true);
  }
  // deliver what you carry toward a project without finishing it
  contribute(q) {
    const g = this.game;
    for (const o of q.objs) if (o.t === 'have') {
      const need = o.n - (o.got || 0), have = g.inv.count(o.item), k = Math.min(need, have);
      if (k > 0) { g.inv.remove(o.item, k); o.got = (o.got || 0) + k; }
    }
    g.audio.play('craft');
  }

  // ---------------------------------------------------------------- text
  title(q) {
    if (q.story) return t('q_' + q.id);
    const o = q.objs[0];
    if (o.t === 'have') return t('rq_have', { n: o.n, x: t(o.item) });
    if (o.t === 'parcel') return t('rq_parcel', { x: t('n_' + o.to) });
    if (o.ev === 'arrive') return t('rq_arrive', { x: t('loc_' + o.arg) });
    if (o.ev === 'kill') return t('rq_kill', { n: o.n, x: t(o.arg) });
    if (o.ev === 'sell') return t('rq_sell', { n: o.n });
    return t('rq_' + o.ev, { n: o.n, x: o.arg ? t(o.arg) : t('any') });
  }
  desc(q) { return q.story ? t('qd_' + q.id) : t('rqd_' + q.giver); }
  objText(q, o) {
    const g = this.game;
    if (o.t === 'have') return `${t(o.item)} ${Math.min(o.n, g.inv.count(o.item) + (o.got || 0))}/${o.n}`;
    if (o.t === 'flag') return `${t('qf_' + o.f)} ${Math.min(o.n, this.flagValue(o.f))}/${o.n}`;
    if (o.t === 'parcel') return t('rq_parcel', { x: t('n_' + o.to) }) + (o.got ? ' ✓' : '');
    const label = o.ev === 'arrive' ? t('rq_arrive', { x: t('loc_' + o.arg) }) : o.ev === 'rescue' ? t('qf_rescue') : t('qe_' + o.ev, { x: o.arg ? t(o.arg) : t('any') });
    return `${label} ${o.got}/${o.n}`;
  }
  summary(q) { const o = q.objs.find(x => !this.objDone(q, x)); return `${this.title(q)} — ${o ? this.objText(q, o) : t('questReady', { x: q.giver ? t('n_' + q.giver) : '' })}`; }
  trackedQuest() { return this.active.find(q => q.uid === this.tracked) || null; }

  // ---------------------------------------------------------------- talking to people
  markFor(npc) {
    if (this.active.some(q => q.giver === npc && this.ready(q))) return 'turnin';
    if (this.active.some(q => q.objs.some(o => o.t === 'parcel' && o.to === npc && !o.got))) return 'turnin';
    if (this.offers[npc] || Object.values(this.offers).some(o => o.story && o.giver === npc && this.storyReady(o.story))) return 'offer';
    return '';
  }
  // a story step waits until the game system it needs exists
  storyReady(id) { const Q = QUESTS[id]; return !Q || !Q.sys || !!this.game[Q.sys]; }
  dialogOptions(npc, n) {
    const g = this.game, out = [];
    // hand in
    for (const q of this.active) {
      if (q.giver !== npc) continue;
      if (this.ready(q)) out.push({ label: '✔ ' + t('handIn', { x: this.title(q) }), run: () => { this.complete(q); g.people.openDialog(n, t('thanksQuest')); } });
      else if (q.project && q.objs.some(o => o.t === 'have' && g.inv.count(o.item) > 0 && (o.got || 0) < o.n)) out.push({ label: t('contribute', { x: this.title(q) }), run: () => { this.contribute(q); g.people.openDialog(n, t('thanksPart')); } });
    }
    // parcels addressed to this person
    for (const q of this.active) for (const o of q.objs) if (o.t === 'parcel' && o.to === npc && !o.got) {
      out.push({ label: '✔ ' + t('deliverParcel'), run: () => { o.got = 1; g.inv.remove('parcel', 1); g.people.addTrust(npc, 3); g.audio.play('chime'); g.people.openDialog(n, t('parcelThanks', { x: t('n_' + q.giver) })); } });
    }
    // story offers
    for (const [k, o] of Object.entries(this.offers)) if (o.story && o.giver === npc && this.storyReady(o.story)) out.push({ label: '! ' + t('q_' + o.story), run: () => this.showOffer(n, null, o.story, k) });
    // request
    const rq = this.offers[npc];
    if (rq && !rq.story) out.push({ label: '! ' + t('request') + ': ' + this.title(rq), run: () => this.showOffer(n, rq) });
    // the lost fisherman
    if (npc === 'wen' && !g.people.flags.wenRescued) out.push({ label: t('takeWenHome'), run: () => {
      g.people.flags.wenRescued = true;
      n.setVisible(false);
      g.ui.closeModal();
      g.toast('wenAboard', null, 'good');
      g.emit('rescue', 'wen');
    } });
    return out;
  }
  showOffer(n, rq, storyId, key) {
    const g = this.game, ui = g.ui;
    const q = rq || this.instance(storyId);
    const objs = q.objs.map(o => `<li>${esc(this.objText(q, o))}</li>`).join('');
    const R = q.reward || {};
    const rew = [R.coins ? `${R.coins}¢` : '', ...Object.entries(R.items || {}).map(([id, k]) => `${k} ${t(id)}`), R.trust ? `♥+${R.trust}` : '', R.rep ? `${t('rep')} +${R.rep}` : ''].filter(Boolean).join(' · ');
    const full = this.active.length >= MAX_ACTIVE;
    const m = ui.openModal('dialog', `<div class="dlg"><h2><span>${esc(this.title(q))}</span><button class="x">✕</button></h2><div class="say">${esc(this.desc(q))}</div>
      <h3>${esc(t('objectives'))}</h3><ul class="objs">${objs}</ul><p><b>${esc(t('reward'))}:</b> ${esc(rew)}</p>
      <div class="opts"><button class="btn small" id="q-ok" ${full ? 'disabled' : ''}>${esc(full ? t('tooManyQuests') : t('accept'))}</button><button class="btn small alt" id="q-no">${esc(t('notNow'))}</button></div></div>`, true, () => { n.talking = false; });
    m.querySelector('#q-ok').addEventListener('click', () => {
      ui.click();
      if (rq) {
        delete this.offers[n.id];
        rq.day = g.world.sky.day;
        this.active.push(rq);
        if (!this.tracked) this.tracked = rq.uid;
        for (const o of rq.objs) if (o.t === 'parcel') g.sailing.stow('parcel', 1);
        g.toast('questNew', { x: this.title(rq) }, 'good');
      } else { delete this.offers[key]; this.start(storyId, false); }
      g.audio.play('quest');
      g.emit('questAccept', q.id);
      g.people.openDialog(n, t('questAccepted'));
    });
    m.querySelector('#q-no').addEventListener('click', () => { ui.click(); g.people.openDialog(n, g.people.greeting(n)); });
  }
  abandon(uid) {
    const i = this.active.findIndex(q => q.uid === uid);
    if (i < 0) return;
    const q = this.active[i];
    if (q.story) return;
    this.active.splice(i, 1);
    if (this.tracked === uid) this.tracked = this.active[0] ? this.active[0].uid : null;
  }

  // ---------------------------------------------------------------- journal page
  journalTab() { return { id: 'quests', label: t('tabQuests'), render: el => this.renderJournal(el) }; }
  renderJournal(el) {
    const g = this.game;
    const rows = this.active.map(q => {
      const done = this.ready(q);
      const objs = q.objs.map(o => `<small class="${this.objDone(q, o) ? 'good' : ''}">${this.objDone(q, o) ? '✔' : '•'} ${esc(this.objText(q, o))}</small>`).join('');
      return `<div class="row-card ${q.uid === this.tracked ? 'hl' : ''}"><div class="rc-main"><b>${esc(this.title(q))}${q.project ? ` <span class="chip">${esc(t('project'))}</span>` : ''}</b>
        <small>${esc(q.giver ? t('from', { x: t('n_' + q.giver) }) : t('storyQuest'))}${done && q.giver ? ` · <span class="good">${esc(t('questReady', { x: t('n_' + q.giver) }))}</span>` : ''}</small>${objs}</div>
        <div class="btnrow"><button class="btn small alt" data-track="${q.uid}">${esc(q.uid === this.tracked ? t('tracked') : t('track'))}</button>${q.story ? '' : `<button class="btn small alt" data-ab="${q.uid}">${esc(t('abandon'))}</button>`}</div></div>`;
    }).join('') || `<p class="muted">${esc(t('noQuests'))}</p>`;
    const offers = Object.entries(this.offers).filter(([, o]) => !o.story || this.storyReady(o.story)).map(([k, o]) => `<small>• ${esc(o.story ? t('q_' + o.story) : this.title(o))} — ${esc(t('n_' + o.giver))}</small>`).join('');
    el.innerHTML = `<p class="muted">${esc(t('questsDone', { n: this.completed }))}</p><div class="scroll">${rows}</div>${offers ? `<h3>${esc(t('available'))}</h3><div class="scroll">${offers}</div>` : ''}`;
    el.querySelectorAll('[data-track]').forEach(b => b.addEventListener('click', () => { g.ui.click(); this.tracked = b.dataset.track; this.renderJournal(el); }));
    el.querySelectorAll('[data-ab]').forEach(b => b.addEventListener('click', () => { g.ui.click(); this.abandon(b.dataset.ab); this.renderJournal(el); }));
  }
}

addStrings({
  any: ['any', '任意'], questNew: ['New quest: {x}', '新任务：{x}'], questDone: ['Quest complete: {x}', '任务完成：{x}'], questReady: ['Return to {x}', '回去找{x}'],
  handIn: ['Hand in: {x}', '交付：{x}'], contribute: ['Contribute to: {x}', '为“{x}”出份力'], thanksQuest: ['Wonderful, thank you! Here, this is for you.', '太好了，谢谢你！这是给你的。'],
  thanksPart: ['Every bit helps. Bring the rest when you can.', '每一点都有帮助。剩下的方便时再带来。'], deliverParcel: ['Deliver the parcel', '递送包裹'], parcelThanks: ['A parcel from {x}? How kind!', '来自{x}的包裹？真贴心！'],
  request: ['Request', '委托'], takeWenHome: ['"Come aboard — I\'ll take you home."', '“上船吧——我送你回家。”'], wenAboard: ['Wen climbs aboard. Tell Captain Odile!', '阿文上了船。告诉奥黛尔船长！'],
  objectives: ['Objectives', '目标'], reward: ['Reward', '奖励'], rep: ['Reputation', '声望'], accept: ['Accept', '接受'], notNow: ['Not now', '以后再说'], tooManyQuests: ['Too many active quests', '进行中的任务太多'],
  questAccepted: ['Thank you! I knew I could count on you.', '谢谢！我就知道能指望你。'], tabQuests: ['Quests', '任务'], project: ['Town project', '城镇工程'], from: ['From {x}', '委托人：{x}'],
  storyQuest: ['Story', '剧情'], tracked: ['Tracked', '追踪中'], track: ['Track', '追踪'], abandon: ['Abandon', '放弃'], noQuests: ['No active quests. Talk to people — look for the ! above their heads.', '没有进行中的任务。和人交谈——留意头顶的“!”。'],
  questsDone: ['Quests completed: {n}', '已完成任务：{n}'], available: ['Available', '可接任务'],
  rq_have: ['Bring {n} {x}', '带来{n}个{x}'], rq_parcel: ['Deliver a parcel to {x}', '把包裹送给{x}'], rq_arrive: ['Sail to {x}', '航行到{x}'], rq_kill: ['Defeat {n} {x}', '击败{n}只{x}'], rq_sell: ['Trade goods worth {n}¢', '交易价值{n}金币的货物'],
  rq_fish: ['Catch {n} fish', '捕{n}条鱼'], rq_crate: ['Recover {n} floating crates', '打捞{n}个漂浮木箱'], rq_plant: ['Plant {n} seeds', '种下{n}颗种子'], rq_harvest: ['Harvest {n} crops ({x})', '收获{n}份作物（{x}）'],
  rq_cook: ['Cook {n} dishes ({x})', '烹饪{n}道菜（{x}）'], rq_mine: ['Mine {n} ore ({x})', '开采{n}块矿石（{x}）'], rq_chop: ['Fell {n} trees ({x})', '砍倒{n}棵树（{x}）'], rq_craft: ['Craft {n} items ({x})', '制作{n}件物品（{x}）'],
  rq_discover: ['Discover {n} landmarks', '发现{n}处地标'], rq_dive: ['Dive {n} times to the sea floor', '潜到海底{n}次'], rq_build: ['Build {n} structures', '建造{n}座建筑'], rq_recruit: ['Bring a new settler to your island', '为你的岛带来一位新居民'],
  qe_fish: ['Fish caught ({x})', '捕到的鱼（{x}）'], qe_crate: ['Crates recovered', '打捞的木箱'], qe_sell: ['Coins earned', '赚到的金币'], qe_buy: ['Purchases', '购买次数'], qe_plant: ['Seeds planted', '种下的种子'], qe_harvest: ['Harvested ({x})', '已收获（{x}）'],
  qe_cook: ['Cooked ({x})', '已烹饪（{x}）'], qe_mine: ['Ore mined ({x})', '已开采（{x}）'], qe_chop: ['Trees felled ({x})', '已砍树（{x}）'], qe_craft: ['Crafted ({x})', '已制作（{x}）'], qe_discover: ['Landmarks found', '发现的地标'],
  qe_kill: ['Defeated ({x})', '已击败（{x}）'], qe_dive: ['Dives', '潜水次数'], qe_build: ['Built', '已建造'], qe_recruit: ['Settlers', '居民'], qe_arrive: ['Arrived', '已抵达'],
  qf_friends3: ['Friends in Port Haven', '港湾城的朋友'], qf_rep: ['Reputation', '声望'], qf_rescue: ['Rescue Wen', '营救阿文'],
  rqd_odile: ['The harbour always needs hands. Do this and I\'ll pay fair.', '港口总缺人手。帮我做这个，我会公平付钱。'], rqd_mara: ['A customer is waiting for these. Help me out?', '有位顾客在等这些。帮帮我？'],
  rqd_tomas: ['The market stall is nearly empty, friend.', '朋友，摊位快空了。'], rqd_lena: ['My kitchen is running low — the regulars will riot!', '厨房快没货了——老主顾要造反了！'],
  rqd_ines: ['The clinic needs supplies. People are counting on us.', '诊所需要补给。大家都指望着我们。'], rqd_rafi: ['I\'m building something big. Need parts!', '我在造一个大家伙。需要零件！'],
  rqd_okafor: ['For science! These samples could change everything.', '为了科学！这些样本可能改变一切。'], rqd_bruno: ['The guild has a job on. Materials, please.', '工会接了个活儿。请提供材料。'],
  rqd_sela: ['Port Haven would be grateful for your help.', '港湾城会感激你的帮助。'], rqd_rhea: ['Hmph. If you\'re here anyway, make yourself useful.', '哼。既然来了，就帮点忙吧。'],
  q_ch1: ['Chapter 1 — Castaway', '第一章 —— 漂流者'], qd_ch1: ['Survive the first days: build a shelter, read the message in the bottle that washes ashore and repair the old pier.', '熬过最初的日子：建一个住所，读一读冲上岸的漂流瓶，修好旧码头。'],
  q_ch2: ['Chapter 2 — Contact', '第二章 —— 接触'], qd_ch2: ['You are not alone out here. Sail to Port Haven and land on another island.', '你在这里并不孤单。航行到港湾城，并登上另一座岛。'],
  q_ch3: ['Chapter 3 — The Meridian\'s trail', '第三章 —— 子午线号的足迹'], qd_ch3: ['The lost expedition left journals on every island. Follow them across the archipelago.', '失踪的探险队在每座岛上都留下了日志。跟随它们穿越群岛。'],
  q_ch4: ['Chapter 4 — The three keys', '第四章 —— 三把钥匙'], qd_ch4: ['Find the Sun Key (desert temple, at noon), the Moon Key (frozen shrine, at night) and the Tide Key (a drowned shrine off the Isle of Echoes).', '找到太阳钥匙（沙漠神庙，正午）、月亮钥匙（冰冻神殿，夜晚）和潮汐钥匙（回声岛外海的淹没神殿）。'],
  q_ch5: ['Chapter 5 — The Gate', '第五章 —— 大门'], qd_ch5: ['Open the Gate on the Isle of Echoes, defeat its Guardian and restore the Heart of the Isles. Boss cores set in the Gate weaken the Guardian.', '打开回声岛上的大门，击败守卫者，让群岛之心归位。放入大门的首领核心会削弱守卫者。'],
  q_s_wardens: ['The wardens of the isles', '群岛的守护兽'], qd_s_wardens: ['A great beast guards an arena on each wild island. Defeat all five.', '每座荒岛的竞技场都有一只巨兽守护。击败全部五只。'],
  q_s_company: ['The archipelago company', '群岛公司'], qd_s_company: ['Your headquarters stands. Put outposts on two wild islands, commission a cargo ship and finish a grand project.', '总部落成了。在两座荒岛建立据点，委托建造一艘货船，并完成一项宏伟工程。'],
  q_s_legacy: ['A legacy in stone', '石铸的传奇'], qd_s_legacy: ['Raise the headquarters to level 3, hold an outpost on every wild island and finish all five grand projects.', '把总部升到3级，在每座荒岛建立据点，并完成全部五项宏伟工程。'],
  qf_hq: ['Headquarters level', '总部等级'], qf_outposts: ['Outposts', '据点'], qf_ships: ['Cargo ships', '货船'], qf_projects: ['Grand projects', '宏伟工程'],
  q_s_riddles: ['Riddles of the Tide-keepers', '潮汐守护者之谜'], qd_s_riddles: ['Solve the four puzzles of the Tide-keepers: the rune stones, the sundial, the moon basin and the star dials.', '解开潮汐守护者的四个谜题：符文石柱、日晷、月亮石盆和星盘。'],
  qf_house: ['Build a shelter', '建造住所'], qf_bottleRead: ['Read the message in the bottle', '阅读漂流瓶里的信'], qf_pier: ['Repair the pier', '修好码头'],
  qf_visitedCity: ['Visit Port Haven', '到访港湾城'], qf_islands: ['Wild islands visited', '到访的荒岛'], qf_journals: ['Journals found', '找到的日志'],
  qf_keys: ['Keys found', '找到的钥匙'], qf_gateOpen: ['Open the Gate', '打开大门'], qf_guardian: ['Defeat the Guardian', '击败守卫者'], qf_heart: ['Restore the Heart', '让核心归位'],
  qf_wardens: ['Wardens defeated', '击败的守护兽'], qf_puzzles: ['Puzzles solved', '解开的谜题'],
  q_c_contact: ['First contact', '初次接触'], qd_c_contact: ['Someone out there answered the bottle. Sail east to Port Haven.', '有人回应了漂流瓶。向东航行到港湾城。'],
  q_c_trade: ['Settling in', '安顿下来'], qd_c_trade: ['Mara says every castaway should learn the market: sell something and buy something.', '玛拉说每个漂流者都该了解市场：卖点东西，买点东西。'],
  q_c_friends: ['Making friends', '结交朋友'], qd_c_friends: ['Get to know at least three people in Port Haven.', '至少结识港湾城的三个人。'],
  q_c_neighbour: ['New neighbours', '新邻居'], qd_c_neighbour: ['Some of the storm survivors need a home. Invite one to your island.', '有些风暴幸存者需要一个家。邀请一位去你的岛。'],
  q_c_supply: ['Supply line', '补给线'], qd_c_supply: ['The guild needs raw materials from the islands.', '工会需要来自岛屿的原料。'],
  q_c_wen: ['The missing fisherman', '失踪的渔夫'], qd_c_wen: ['Wen sailed to Verdant Isle and never came back. Find him.', '阿文航行去了翠林岛，再也没回来。找到他。'],
  q_c_lamp: ['Light the lighthouse', '点亮灯塔'], qd_c_lamp: ['The lighthouse lamp broke in the storms. Glass, copper and gears will fix it.', '灯塔的灯在风暴中坏了。玻璃、铜和齿轮能修好它。'],
  q_c_harbour: ['Harbour expansion', '港口扩建'], qd_c_harbour: ['With a new crane, Haven could trade with every island.', '有了新起重机，港湾城就能和每座岛贸易。'],
  q_c_hero: ['Hero of Haven', '港湾英雄'], qd_c_hero: ['Earn the full trust of Port Haven.', '赢得港湾城的全部信任。'],
  parcel: ['Parcel', '包裹'], d_parcel: ['A wrapped parcel to deliver.', '一个需要递送的包裹。'],
});
