// Cooking. Stations: the campfire cooking pot (soups and stews), the oven
// (bread, pies, omelettes — burns fuel), the smoker (smoked fish and jerky,
// slow, never spoils) and the drying rack (dried fruit, hay; needs dry
// weather). Simple dishes are prepared at any station. Recipes are learnt by
// experimenting with ingredients, by tasting a dish (buy it at the inn), or
// from Lena at The Salty Gull. Dishes give buffs (see needs.js).
import { STRUCTURE_GEO } from '../models/structures.js';
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

// st: pot | oven | prep. known: from the start.
export const DISHES = [
  { id: 'stew', st: 'pot', from: { raw_meat: 1, carrot: 1, coconut: 1 }, known: true },
  { id: 'fish_stew', st: 'pot', from: { raw_fish: 1, banana: 1, berries: 1 }, known: true },
  { id: 'corn_soup', st: 'pot', from: { corn: 2, water: 1 } },
  { id: 'spicy_stew', st: 'pot', from: { raw_meat: 1, fire_pepper: 1, potato: 1 } },
  { id: 'curry', st: 'pot', from: { rice: 1, fire_pepper: 1, raw_meat: 1 } },
  { id: 'hot_cocoa', st: 'pot', from: { cocoa: 1, milk: 1 } },
  { id: 'berry_jam', st: 'pot', from: { berries: 3, water: 1 } },
  { id: 'bread', st: 'oven', from: { wheat: 2, water: 1 }, known: true },
  { id: 'baked_potato', st: 'oven', from: { potato: 1 }, known: true },
  { id: 'omelette', st: 'oven', from: { egg: 2, tomato: 1 } },
  { id: 'pumpkin_pie', st: 'oven', from: { pumpkin: 1, egg: 1, wheat: 1 } },
  { id: 'cheese', st: 'oven', from: { milk: 3, salt: 1 } },
  { id: 'feast', st: 'oven', from: { bread: 1, pumpkin_pie: 1, curry: 1, seafood_platter: 1 }, lv: 2 },
  { id: 'fruit_salad', st: 'prep', from: { apple: 1, orange: 1, berries: 2 } },
  { id: 'smoothie', st: 'prep', from: { melon: 1, milk: 1 } },
  { id: 'sushi', st: 'prep', from: { raw_fish: 1, rice: 1, seaweed: 1 } },
  { id: 'seafood_platter', st: 'prep', from: { sushi: 1, smoked_fish: 1, seaweed: 2 } },
];
const DISH = {}; for (const d of DISHES) DISH[d.id] = d;
// slow processes: input → output, game hours
const SMOKE = { raw_fish: 'smoked_fish', raw_meat: 'jerky' }, SMOKE_H = 6;
const DRY = { berries: 'dried_fruit', apple: 'dried_fruit', orange: 'dried_fruit', mango: 'dried_fruit', banana: 'dried_fruit', fiber: 'hay' }, DRY_H = 8;
const FUEL = { wood: 1, charcoal: 3 };
const HOUR = 20; // seconds per game hour

export class Cooking {
  constructor(game) {
    this.game = game;
    this.name = 'cooking';
    this.key = 'cook';
    this.known = {};
    this.cooked = 0;
    this.register();
  }
  serialize() { return { k: Object.keys(this.known), n: this.cooked }; }
  restore(d) { this.known = {}; for (const k of (d && d.k) || []) this.known[k] = true; this.cooked = (d && d.n) || 0; }
  newGame() { this.known = {}; this.cooked = 0; }
  isDish(id) { return !!DISH[id]; }
  isKnown(id) { return !!(DISH[id] && (DISH[id].known || this.known[id])); }
  learn(id, how) {
    if (!DISH[id] || this.isKnown(id)) return false;
    this.known[id] = true;
    const g = this.game;
    g.audio.play('discover');
    g.toast(how || 'recipeLearnt', { x: t(id) }, 'good');
    g.emit('recipe', id);
    return true;
  }
  stationName(st) { return t('st_' + st); }

  // ---------------------------------------------------------------- cooking
  canCook(r, s) {
    const g = this.game;
    if (!g.inv.has(r.from)) return { ok: false, why: t('needIngredients') };
    if (r.st === 'oven' && s && (s.data.fuel || 0) < 1) return { ok: false, why: t('needFuel') };
    if (r.lv && s && s.level < r.lv) return { ok: false, why: t('needOvenLv', { n: r.lv }) };
    if (g.inv.room(r.id) < 1 && !Object.keys(r.from).some(id => g.inv.count(id) === r.from[id])) return { ok: false, why: t('backpackFull') };
    return { ok: true };
  }
  cook(r, s, at) {
    const g = this.game, c = this.canCook(r, s);
    if (!c.ok) { g.audio.play('error'); g.ui.toast(c.why, 'bad'); return false; }
    g.inv.pay(r.from);
    if (r.st === 'oven' && s) s.data.fuel -= 1;
    const extra = Math.random() < g.modAdd('cookExtra') ? 1 : 0;
    g.give(r.id, 1 + extra, at);
    this.cooked++;
    if (!g.player.anim.busy) g.player.anim.play('feed');
    g.audio.play('cook');
    if (at) g.fx.burst('smoke', { x: at.x, y: at.y + 0.6, z: at.z, color: 0xffffff });
    g.toast('stewDone', { x: t(r.id) + (extra ? ' ×2' : '') }, 'good');
    g.emit('cook', r.id, 1 + extra);
    return true;
  }
  // try a combination of ingredients at a station
  experiment(st, chosen, s, at) {
    const g = this.game;
    const key = [...chosen].sort().join('+');
    const match = DISHES.find(r => (r.st === st || r.st === 'prep') && Object.keys(r.from).sort().join('+') === key);
    if (match) {
      const isNew = this.learn(match.id, 'recipeDiscovered');
      if (this.canCook(match, s).ok) this.cook(match, s, at);
      else if (!isNew) g.toast('needMoreOf', { x: t(match.id) }, 'bad');
      return match.id;
    }
    // no luck: a gentle hint about something unknown that uses one of them
    const hint = DISHES.find(r => !this.isKnown(r.id) && (r.st === st || r.st === 'prep') && chosen.some(id => r.from[id]));
    if (hint) { const other = Object.keys(hint.from).find(id => !chosen.includes(id)); g.toast('experimentHint', { x: t(chosen.find(id => hint.from[id])), y: t(other || chosen[0]) }); }
    else g.toast('experimentFail');
    g.audio.play('error');
    return null;
  }
  // tasting a dish teaches it
  onEat(id) { if (DISH[id] && !this.isKnown(id)) this.learn(id, 'recipeTasted'); }

  // ---------------------------------------------------------------- the station panel (pot, oven, prep)
  openKitchen(st, s, at) {
    const g = this.game, ui = g.ui;
    this.sel = [];
    const render = () => {
      const m = ui.modals.querySelector('#kitchen');
      if (!m) return;
      const list = DISHES.filter(r => r.st === st || r.st === 'prep');
      const known = list.filter(r => this.isKnown(r.id)), unknown = list.length - known.length;
      const cost = r => Object.entries(r.from).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${g.inv.count(id)}/${n}</span>`).join('');
      const rows = known.map(r => { const c = this.canCook(r, s); const f = ITEMS[r.id].food || {};
        return `<div class="row-card"><img class="big" src="${ICONS[r.id] || ''}" alt=""><div class="rc-main"><b>${esc(t(r.id))}${r.st === 'prep' ? ` <small class="muted">${esc(t('st_prep'))}</small>` : ''}</b><small>${esc(t('d_' + r.id))}${f.buff ? ' · ' + esc(t('buffLbl', { x: t('buff_' + f.buff) })) : ''}</small><div class="costs">${cost(r)}</div></div><div class="btnrow"><button class="btn small" data-cook="${r.id}" ${c.ok ? '' : 'disabled'} title="${esc(c.why || '')}">${esc(t('cookBtn'))}</button></div></div>`; }).join('');
      const ingr = [...new Set(list.flatMap(r => Object.keys(r.from)))].filter(id => g.inv.count(id) > 0);
      m.querySelector('.kbody').innerHTML = `${st === 'oven' && s ? `<div class="row-card"><div class="rc-main"><b>${esc(t('ovenFuel', { n: s.data.fuel || 0 }))}</b><small>${esc(t('ovenFuelHelp'))}</small></div><div class="btnrow">${Object.keys(FUEL).filter(id => g.inv.count(id) > 0).map(id => `<button class="btn small alt" data-fuel="${id}">+${esc(t(id))}</button>`).join('')}</div></div>` : ''}
        ${rows || `<p class="muted">${esc(t('noRecipesYet'))}</p>`}
        <h3>${esc(t('experiment'))} <small class="muted">${esc(t('toDiscover', { n: unknown }))}</small></h3>
        <p class="muted">${esc(t('experimentHelp'))}</p>
        <div class="btnrow wrap">${ingr.map(id => `<button class="btn small ${this.sel.includes(id) ? '' : 'alt'}" data-ing="${id}"><img src="${ICONS[id]}" alt="" style="width:18px;vertical-align:middle"> ${esc(t(id))}</button>`).join('') || `<small class="muted">${esc(t('noIngredients'))}</small>`}</div>
        <div class="btnrow"><button class="btn small" data-try ${this.sel.length ? '' : 'disabled'}>${esc(t('tryIt'))}</button></div>`;
      m.querySelectorAll('[data-cook]').forEach(b => b.addEventListener('click', () => { ui.click(); this.cook(DISH[b.dataset.cook], s, at); render(); }));
      m.querySelectorAll('[data-fuel]').forEach(b => b.addEventListener('click', () => { ui.click(); this.addFuel(s, b.dataset.fuel); render(); }));
      m.querySelectorAll('[data-ing]').forEach(b => b.addEventListener('click', () => { ui.click(); const id = b.dataset.ing; if (this.sel.includes(id)) this.sel.splice(this.sel.indexOf(id), 1); else if (this.sel.length < 4) this.sel.push(id); render(); }));
      const tr = m.querySelector('[data-try]'); if (tr) tr.addEventListener('click', () => { ui.click(); this.experiment(st, this.sel, s, at); this.sel = []; render(); });
    };
    ui.openModal('kitchen', ui.head(this.stationName(st)) + '<div class="kbody scroll"></div>');
    render();
    this.render = render;
  }
  addFuel(s, id) {
    const g = this.game, cap = s.kind === 'oven' ? 20 : 12;
    let n = 0;
    while (g.inv.count(id) > 0 && (s.data.fuel || 0) + FUEL[id] <= cap) { g.inv.remove(id, 1); s.data.fuel = (s.data.fuel || 0) + FUEL[id]; n++; if (id === 'wood' && n >= 10) break; }
    if (n) { g.audio.play('fire'); g.toast('fuelAdded', { n: s.data.fuel, m: cap }); } else g.toast('fuelFull');
  }

  // ---------------------------------------------------------------- slow processes (smoker, drying rack)
  loadRack(s, table) {
    const g = this.game, cap = 8 + (s.level - 1) * 4;
    let n = 0;
    for (const id of Object.keys(table)) {
      if (id === 'fiber' && g.inv.count('fiber') <= 6) continue; // keep some fiber for rope
      while (g.inv.count(id) > (id === 'fiber' ? 6 : 0) && s.data.q.length < cap) { g.inv.remove(id, 1); s.data.q.push({ id, h: 0 }); n++; }
    }
    if (n) { g.audio.play('place'); g.toast('loaded', { n, x: t(s.kind) }); } else g.toast(s.data.q.length >= cap ? 'rackFull' : 'nothingToLoad', null, 'bad');
  }
  // skip: a long stretch (sleep, days away) — the weather changed along the way, so rain only halves it
  progress(s, hours, skip = false) {
    const smoker = s.kind === 'smoker', H = smoker ? SMOKE_H : DRY_H, out = smoker ? SMOKE : DRY;
    if (!s.data.q.length || this.game.structures.broken(s)) return;
    let h = hours * (s.level >= 2 ? 1.5 : 1);
    if (!smoker && this.game.weather && this.game.weather.raining() && s.level < 2) { if (!skip) return; h *= 0.5; } // L2 has a roof
    if (smoker) { if ((s.data.fuel || 0) <= 0) return; const use = Math.min(h, s.data.fuel * 2); s.data.fuel = Math.max(0, s.data.fuel - use / 2); h = use; }
    for (const it of [...s.data.q]) {
      it.h += h;
      if (it.h >= H) { s.data.q.splice(s.data.q.indexOf(it), 1); const o = out[it.id]; s.data.done[o] = (s.data.done[o] || 0) + 1; }
    }
  }
  collectRack(s) {
    const g = this.game;
    let n = 0;
    for (const [id, k] of Object.entries(s.data.done)) if (k > 0) { g.give(id, k, { x: s.x, y: s.y + 1, z: s.z }); g.emit('cook', id, k); n += k; s.data.done[id] = 0; }
    if (n) { g.audio.play('pickup'); this.cooked += n; }
  }
  rackInfo(s) {
    const smoker = s.kind === 'smoker', H = smoker ? SMOKE_H : DRY_H;
    const q = s.data.q, cap = 8 + (s.level - 1) * 4;
    const left = q.length ? Math.max(0, Math.ceil((H - Math.max(...q.map(i => i.h))) / (s.level >= 2 ? 1.5 : 1))) : 0;
    let msg = t('rackInfo', { n: q.length, m: cap, h: left });
    if (smoker) msg += ' · ' + t('smokeFuel', { n: Math.round((s.data.fuel || 0) * 10) / 10 });
    if (!smoker && s.level < 2 && this.game.weather && this.game.weather.raining() && q.length) msg += ' · ' + t('rainPaused');
    return msg;
  }
  update(dt) {
    const g = this.game;
    if (!g.structures) return;
    for (const s of g.structures.list) if (s.kind === 'smoker' || s.kind === 'drying_rack') this.progress(s, dt / HOUR);
  }
  onTimeSkip(h) { for (const s of this.game.structures.list) if (s.kind === 'smoker' || s.kind === 'drying_rack') this.progress(s, h, true); }

  // ---------------------------------------------------------------- stations
  register() {
    const g = this.game, S = g.structures, C = this;
    const at = s => ({ x: s.x, y: s.y + 1, z: s.z });
    S.register('oven', {
      sys: 'cooking', cost: { stone: 12, clay: 6 }, levels: [{ brick: 10, iron: 2 }],
      place: { hw: 0.9, hd: 0.8 }, r: 0.8, range: 2.0,
      geo: lv => STRUCTURE_GEO.oven(lv),
      init: s => { s.data.fuel = 0; },
      actions: (s, add) => {
        add('bake', t('bakeX'), { img: ICONS.bread, pri: 9, run: () => C.openKitchen('oven', s, at(s)) });
        if ((s.data.fuel || 0) < 5 && (g.inv.count('wood') || g.inv.count('charcoal'))) add('ovenFuel', t('addFuel'), { img: ICONS.wood, pri: 6, run: () => C.addFuel(s, g.inv.count('charcoal') ? 'charcoal' : 'wood') });
      },
      info: s => t('ovenFuel', { n: s.data.fuel || 0 }),
    });
    for (const kind of ['smoker', 'drying_rack']) {
      const smoker = kind === 'smoker', table = smoker ? SMOKE : DRY;
      S.register(kind, {
        sys: 'cooking', cost: smoker ? { wood: 10, stone: 8 } : { wood: 6, rope: 2 }, levels: [smoker ? { brick: 6, iron: 1 } : { plank: 4, cloth: 2 }],
        place: { hw: 0.8, hd: 0.7 }, r: 0.7, range: 2.0,
        geo: lv => STRUCTURE_GEO[kind](lv),
        init: s => { s.data.q = []; s.data.done = {}; s.data.fuel = 0; },
        actions: (s, add) => {
          const done = Object.values(s.data.done).reduce((a, b) => a + b, 0);
          if (done) add('rackCollect', t('collectX', { x: Object.entries(s.data.done).filter(([, n]) => n).map(([id, n]) => `${t(id)} ×${n}`).join(', ') }), { img: ICONS[Object.keys(s.data.done).find(k => s.data.done[k])], pri: 10, run: () => C.collectRack(s) });
          const have = Object.keys(table).some(id => g.inv.count(id) > (id === 'fiber' ? 6 : 0));
          add('rackLoad', t(smoker ? 'loadSmoker' : 'loadRack'), { img: ICONS[smoker ? 'raw_fish' : 'berries'], pri: 8, off: !have, offMsg: smoker ? 'needRawFood' : 'needFruit', run: () => C.loadRack(s, table) });
          if (smoker && (s.data.fuel || 0) < 4 && (g.inv.count('wood') || g.inv.count('charcoal'))) add('smokeFuel', t('addFuel'), { img: ICONS.wood, pri: 7, run: () => C.addFuel(s, g.inv.count('charcoal') ? 'charcoal' : 'wood') });
        },
        info: s => C.rackInfo(s),
        // days away: everything in it finishes (if it could work)
        onDay: (s, day, away) => { if (away) C.progress(s, 24, true); },
      });
    }
  }
  // the campfire pot opens the kitchen too
  actions(add, P, mode) {
    const g = this.game;
    if (mode !== 'land' || g.placing) return;
    const f = g.nearestBurningFire && g.nearestBurningFire(P.x, P.z, 2.6);
    if (f && f.pot) add('potCook', t('cookPot'), { glyph: GLYPH.pot, pri: 4, run: () => this.openKitchen('pot', null, { x: f.x, y: f.y + 0.4, z: f.z }) });
  }
  // Lena teaches recipes
  dialogOptions(npc, n) {
    const g = this.game;
    if (npc !== 'lena') return [];
    const left = DISHES.filter(r => !this.isKnown(r.id));
    if (!left.length) return [];
    const price = Math.max(15, 40 - Math.floor(g.people.trust('lena') / 4));
    return [{ label: t('askRecipe', { n: price }), run: () => {
      if (!g.spendCoins(price)) { g.people.openDialog(n, t('recipeNoMoney')); return; }
      const r = left[Math.floor(Math.random() * left.length)];
      this.known[r.id] = true;
      g.audio.play('discover'); g.emit('recipe', r.id);
      g.people.addTrust('lena', 2);
      g.people.openDialog(n, t('lenaTeaches', { x: t(r.id), y: Object.entries(r.from).map(([id, k]) => `${k} ${t(id)}`).join(', '), s: this.stationName(r.st) }));
    } }];
  }
  journalTab() { return { id: 'cookbook', label: t('tabCookbook'), render: el => this.renderBook(el) }; }
  renderBook(el) {
    const by = st => DISHES.filter(r => r.st === st);
    const sec = st => `<h3>${esc(this.stationName(st))}</h3>` + by(st).map(r => this.isKnown(r.id)
      ? `<div class="row-card"><img class="big" src="${ICONS[r.id] || ''}" alt=""><div class="rc-main"><b>${esc(t(r.id))}</b><small>${Object.entries(r.from).map(([id, n]) => `${n} ${esc(t(id))}`).join(' + ')}</small></div></div>`
      : `<div class="row-card"><div class="rc-main"><b class="muted">???</b><small class="muted">${esc(t('undiscovered'))}</small></div></div>`).join('');
    const known = DISHES.filter(r => this.isKnown(r.id)).length;
    el.innerHTML = `<p>${esc(t('cookbookIntro', { n: known, m: DISHES.length }))}</p>${['pot', 'oven', 'prep'].map(sec).join('')}
      <h3>${esc(t('st_smoker'))} · ${esc(t('st_drying_rack'))}</h3><p class="muted">${esc(t('slowHelp'))}</p>`;
  }
}

addStrings({
  oven: ['Oven', '烤炉'], d_oven: ['Bakes bread, pies and omelettes. Burns wood or charcoal.', '烤面包、派和煎蛋卷。烧木头或木炭。'], lvl_oven_2: ['Brick oven: bakes the Feast.', '砖砌烤炉：可以做盛宴。'],
  smoker: ['Smoker', '熏制炉'], d_smoker: ['Smokes raw fish and meat over a few hours. Smoked food never spoils.', '几个小时熏制生鱼和生肉。熏制的食物不会变质。'], lvl_smoker_2: ['Brick smoker: faster and holds 12.', '砖砌熏制炉：更快，可放 12 份。'],
  drying_rack: ['Drying Rack', '晾晒架'], d_drying_rack: ['Dries fruit into dried fruit and fiber into hay. Rain pauses it.', '把水果晒成果干，把纤维晒成干草。下雨会暂停。'], lvl_drying_rack_2: ['Covered rack: works in the rain, faster, holds 12.', '带顶棚的晾晒架：下雨也能用，更快，可放 12 份。'],
  st_pot: ['Cooking Pot', '烹饪锅'], st_oven: ['Oven', '烤炉'], st_prep: ['no heat', '无需加热'], st_smoker: ['Smoker', '熏制炉'], st_drying_rack: ['Drying Rack', '晾晒架'],
  cookPot: ['Cook…', '烹饪…'], bakeX: ['Bake…', '烘焙…'], cookBtn: ['Cook', '烹饪'], addFuel: ['Add fuel', '添加燃料'],
  needFuel: ['The oven needs fuel (wood or charcoal).', '烤炉需要燃料（木头或木炭）。'], needOvenLv: ['Needs a level {n} oven.', '需要 {n} 级烤炉。'],
  ovenFuel: ['Fuel: {n}', '燃料：{n}'], ovenFuelHelp: ['Each dish uses 1. Wood = 1, charcoal = 3.', '每道菜消耗 1。木头 = 1，木炭 = 3。'], fuelAdded: ['Fuel {n}/{m}', '燃料 {n}/{m}'], fuelFull: ['It is full of fuel.', '燃料满了。'],
  experiment: ['Experiment', '尝试新菜'], toDiscover: ['{n} recipes to discover here', '这里还有 {n} 个食谱待发现'],
  experimentHelp: ['Pick 1–4 ingredients and try them together. A right combination teaches you the recipe.', '选 1–4 种食材一起尝试。组合正确就能学会食谱。'],
  tryIt: ['Try it', '试试看'], noIngredients: ['No useful ingredients in your backpack.', '背包里没有可用的食材。'], noRecipesYet: ['No recipes known here yet.', '这里还不会做任何菜。'],
  experimentHint: ['Not quite… {x} might go well with {y}.', '不太对……{x}也许和{y}很配。'], experimentFail: ['That doesn\'t make anything edible.', '这做不出能吃的东西。'],
  recipeLearnt: ['New recipe: {x}!', '新食谱：{x}！'], recipeDiscovered: ['You invented {x}!', '你发明了{x}！'], recipeTasted: ['You can taste what is in it — recipe learnt: {x}', '你尝出了里面的材料——学会了食谱：{x}'],
  needMoreOf: ['You know {x}, but need more ingredients.', '你会做{x}，但食材不够。'],
  loadSmoker: ['Load raw fish & meat', '放入生鱼和生肉'], loadRack: ['Hang fruit & fiber to dry', '挂上水果和纤维晾干'], loaded: ['{n} placed in the {x}.', '放了 {n} 份到{x}里。'],
  rackFull: ['It is full.', '已经满了。'], nothingToLoad: ['Nothing to put in.', '没有可放的东西。'], needRawFood: ['You need raw fish or meat.', '需要生鱼或生肉。'], needFruit: ['You need fruit, berries or spare fiber.', '需要水果、浆果或多余的纤维。'],
  rackInfo: ['{n}/{m} inside · next ready in ~{h} h', '里面 {n}/{m} · 约 {h} 小时后完成下一份'], smokeFuel: ['smoke fuel {n}', '烟熏燃料 {n}'], rainPaused: ['paused by rain', '因下雨暂停'],
  askRecipe: ['Teach me a recipe ({n}¢)', '教我一个食谱（{n}¢）'], recipeNoMoney: ['Recipes cost coins, love. Come back with a full purse!', '食谱要花钱的，亲爱的。钱包满了再来吧！'],
  lenaTeaches: ['Here\'s my {x}: {y} — at the {s}. Don\'t tell anyone!', '这是我的{x}：{y}——用{s}做。别告诉别人！'],
  tabCookbook: ['Cookbook', '食谱'], cookbookIntro: ['Recipes known: {n}/{m}. Experiment at a station, taste dishes from the inn, or ask Lena.', '已知食谱：{n}/{m}。在灶台尝试、品尝餐馆的菜，或请教莉娜。'],
  undiscovered: ['Not discovered yet', '尚未发现'], slowHelp: ['Smoker: raw fish → smoked fish, raw meat → jerky (6 h, needs fuel). Drying rack: fruit → dried fruit, fiber → hay (8 h, dry weather). Both keep working while you are away.', '熏制炉：生鱼 → 熏鱼，生肉 → 肉干（6 小时，需燃料）。晾晒架：水果 → 果干，纤维 → 干草（8 小时，需晴天）。你不在时也会继续工作。'],
  buffLbl: ['Buff: {x}', '效果：{x}'],
});
