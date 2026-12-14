// Coins, shops and prices. Every shopkeeper has a daily stock (limited
// quantities that refill each morning), a rotating special offer, a wanted
// item they pay extra for, and goods they only sell to friends or once the
// town trusts you. Prices follow the item's base value, your friendship with
// the shopkeeper and your reputation in Port Haven.
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

// [item, daily stock, trust needed (0 = anyone), reputation needed]
export const SHOPS = {
  store: { buys: ['res', 'food', 'tool', 'gear', 'seed'], stock: [
    ['wood', 20], ['stone', 20], ['rope', 8], ['cloth', 5], ['plank', 12], ['fiber', 15], ['water', 6], ['bread', 4], ['jerky', 4],
    ['axe', 2], ['pickaxe', 2], ['shovel', 2], ['torch', 3], ['spear', 2], ['copper_axe', 1, 10], ['copper_pickaxe', 1, 10], ['iron_pickaxe', 1, 30],
    ['lantern', 1, 20], ['sun_hat', 1], ['rain_cloak', 1, 10], ['warm_coat', 1, 15], ['compass', 1, 25], ['steel_axe', 1, 60, 40],
  ], special: ['iron_pickaxe', 'lantern', 'rope', 'warm_coat', 'plank'], wanted: ['gold', 'amber', 'pearl', 'hide', 'coconut'] },
  market: { buys: ['food', 'seed', 'res'], stock: [
    ['carrot_seed', 10], ['potato_seed', 10], ['wheat_seed', 10], ['corn_seed', 8], ['tomato_seed', 8], ['pumpkin_seed', 5, 10], ['rice_seed', 6, 10],
    ['pepper_seed', 5, 20], ['cotton_seed', 6, 15], ['melon_seed', 5, 20], ['cocoa_seed', 3, 35], ['apple_sapling', 3], ['orange_sapling', 3, 10], ['mango_sapling', 2, 30],
    ['golden_seed', 1, 80, 60], ['hay', 20], ['compost', 15], ['egg', 6], ['milk', 4], ['apple', 6], ['orange', 6],
    ['chicken_crate', 3], ['goat_crate', 2, 10], ['sheep_crate', 2, 20], ['cow_crate', 1, 35],
  ], special: ['pumpkin_seed', 'apple_sapling', 'compost', 'melon_seed'], wanted: ['pumpkin', 'corn', 'wheat', 'tomato', 'melon', 'cocoa'] },
  inn: { buys: ['food'], stock: [
    ['cooked_fish', 6], ['stew', 4], ['bread', 6], ['corn_soup', 3], ['fruit_salad', 3, 10], ['hot_cocoa', 3, 10], ['omelette', 3, 15], ['spicy_stew', 2, 25],
    ['sushi', 2, 30], ['curry', 2, 40], ['pumpkin_pie', 1, 50], ['salt', 10], ['smoked_fish', 4],
  ], special: ['spicy_stew', 'pumpkin_pie', 'fruit_salad', 'curry'], wanted: ['raw_fish', 'fire_pepper', 'cocoa', 'mushroom', 'milk', 'egg'] },
  clinic: { buys: ['food'], stock: [
    ['bandage', 6], ['salve', 4], ['antidote', 3], ['medicine', 2, 15], ['energy_tonic', 2, 25],
  ], special: ['medicine', 'antidote'], wanted: ['herb', 'moonflower', 'snowberry'] },
  workshop: { buys: ['res', 'tool', 'gear'], stock: [
    ['scrap', 10], ['gears', 4], ['copper', 8], ['iron', 6], ['steel', 3, 20], ['glass', 6], ['sailcloth', 2, 15],
    ['fishing_rod', 2], ['watering_can', 2], ['diving_mask', 1], ['fins', 1, 15], ['air_tank', 1, 30], ['spyglass', 1, 25],
    ['chain_armor', 1, 20], ['steel_pickaxe', 1, 50, 30], ['steel_sword', 1, 50, 30], ['steel_armor', 1, 70, 50], ['deep_suit', 1, 60, 50],
  ], special: ['gears', 'steel', 'air_tank', 'fins'], wanted: ['scrap', 'copper', 'sulfur', 'charcoal', 'iron'] },
  institute: { buys: ['res'], stock: [
    ['glass', 4], ['crystal', 1, 40], ['spyglass', 1], ['energy_tonic', 2, 20],
  ], special: ['crystal'], wanted: ['crystal', 'relic', 'ancient_coin', 'coral', 'obsidian', 'pearl', 'amber'] },
  guild: { buys: ['res'], stock: [
    ['plank', 20], ['brick', 15], ['glass', 6], ['rope', 10], ['clay', 15], ['stone', 25], ['wood', 25], ['iron', 4], ['steel', 2, 30],
  ], special: ['brick', 'plank', 'glass'], wanted: ['wood', 'stone', 'clay', 'sand', 'resin'] },
  harbour: { buys: ['food', 'res'], stock: [
    ['rope', 10], ['sailcloth', 2, 10], ['cloth', 6], ['plank', 10], ['fishing_rod', 2], ['compass', 1], ['spyglass', 1, 20], ['water', 8], ['smoked_fish', 4],
  ], special: ['sailcloth', 'spyglass', 'rope'], wanted: ['raw_fish', 'smoked_fish', 'coral', 'seaweed'] },
};

const BUY_MARKUP = 1.35, SELL_RATE = 0.5, OTHER_RATE = 0.35, SPECIAL_OFF = 0.7, WANTED_BONUS = 1.6;

export function itemValue(id) { const d = ITEMS[id]; return d ? Math.max(1, d.value || 1) : 1; }

export class Economy {
  constructor(game) {
    this.game = game;
    this.key = 'econ';
    this.name = 'economy';
    this.reset();
  }
  reset() {
    this.rep = 0;          // standing in Port Haven (0–100)
    this.sold = {};        // shop -> item -> bought today
    this.day = 0;
    this.offers = {};      // shop -> { special, wanted }
    this.earned = 0; this.spent = 0;
  }
  newGame() { this.reset(); this.rollDay(1); }
  serialize() { return { rep: this.rep, sold: this.sold, day: this.day, offers: this.offers, earned: this.earned, spent: this.spent }; }
  restore(d) {
    this.reset();
    if (!d) { this.rollDay(this.game.world.sky.day); return; }
    Object.assign(this, { rep: d.rep || 0, sold: d.sold || {}, day: d.day || 0, offers: d.offers || {}, earned: d.earned || 0, spent: d.spent || 0 });
    if (!Object.keys(this.offers).length) this.rollDay(this.game.world.sky.day);
  }
  onDay(day) { this.rollDay(day); }
  // new morning: stock refills, new specials and wanted goods
  rollDay(day) {
    this.day = day;
    this.sold = {};
    for (const [id, S] of Object.entries(SHOPS)) {
      const g = this.game, ok = x => !g.itemAvailable || g.itemAvailable(x);
      const r = (k, arr) => { const l = arr.filter(ok); return l.length ? l[(day * 7 + k * 13 + id.length * 3) % l.length] : null; };
      this.offers[id] = { special: r(1, S.special), wanted: r(2, S.wanted) };
    }
  }
  addRep(n) {
    const before = this.rep;
    this.rep = Math.max(0, Math.min(100, this.rep + n));
    if (Math.floor(before / 25) < Math.floor(this.rep / 25)) this.game.toast('repUp', { n: t('repLvl' + Math.floor(this.rep / 25)) }, 'good');
    this.game.ui.dirty = true;
  }
  repLevel() { return Math.floor(this.rep / 25); }

  // price for one unit (buying from the shop)
  buyPrice(shop, id) {
    const g = this.game, owner = this.ownerOf(shop);
    let p = itemValue(id) * BUY_MARKUP;
    if (this.offers[shop] && this.offers[shop].special === id) p *= SPECIAL_OFF;
    p *= g.people ? g.people.discount(owner) : 1;
    p *= 1 - this.repLevel() * 0.03;
    if (g.skills) p *= g.skills.priceMul();
    return Math.max(1, Math.round(p));
  }
  sellPrice(shop, id) {
    const S = SHOPS[shop], def = ITEMS[id];
    if (!def || def.cat === 'quest' || id === 'spoiled') return 0;
    let p = itemValue(id) * (S.buys.includes(def.cat) ? SELL_RATE : OTHER_RATE);
    if (this.offers[shop] && this.offers[shop].wanted === id) p *= WANTED_BONUS;
    if (this.game.skills) p *= this.game.skills.sellMul();
    return Math.max(def.value ? 1 : 0, Math.round(p));
  }
  ownerOf(shop) { for (const [pid, P] of Object.entries(this.game.people ? this.game.people.defs : {})) if (P.shop === shop) return pid; return null; }
  stockLeft(shop, row) { return Math.max(0, row[1] - ((this.sold[shop] || {})[row[0]] || 0)); }
  locked(shop, row) {
    const g = this.game, owner = this.ownerOf(shop);
    if (row[2] && g.people && g.people.trust(owner) < row[2]) return t('needTrust', { n: row[2] });
    if (row[3] && this.rep < row[3]) return t('needRep', { n: row[3] });
    return null;
  }
  buy(shop, id, n = 1) {
    const g = this.game;
    const row = SHOPS[shop].stock.find(r => r[0] === id);
    if (!row || this.locked(shop, row)) return false;
    n = Math.min(n, this.stockLeft(shop, row));
    if (n <= 0) { g.toast('soldOut', null, 'bad'); return false; }
    const price = this.buyPrice(shop, id) * n;
    if (!g.spendCoins(price)) { g.audio.play('error'); g.toast('needCoins', null, 'bad'); return false; }
    (this.sold[shop] || (this.sold[shop] = {}))[id] = ((this.sold[shop] || {})[id] || 0) + n;
    this.spent += price;
    g.sailing.stow(id, n);
    g.audio.play('coin');
    g.emit('buy', id, n, price);
    return true;
  }
  sell(shop, slot, all) {
    const g = this.game, s = g.inv.slots[slot];
    if (!s) return false;
    const price = this.sellPrice(shop, s.id);
    if (!price) { g.toast('wontBuy', null, 'bad'); return false; }
    const n = all ? s.count : 1;
    if (s === g.eqRef && n >= s.count) g.equip(-1);
    const id = s.id;
    s.count -= n;
    if (s.count <= 0) g.inv.slots[slot] = null;
    g.inv.changed();
    const gain = price * n;
    this.earned += gain;
    g.addCoins(gain);
    g.audio.play('coin');
    g.emit('sell', id, n, gain);
    return true;
  }

  // ---------------------------------------------------------------- shop UI
  openShop(shop, owner, tab = 'buy') {
    const g = this.game, ui = g.ui;
    this.cur = { shop, owner, tab };
    const m = ui.openModal('shop', ui.head(`${t('n_' + owner)} — ${t('shop_' + shop)}`) + '<div class="shopbody"></div>');
    void m;
    this.renderShop();
  }
  renderShop() {
    const g = this.game, ui = g.ui, c = this.cur;
    const m = ui.modals.querySelector('#shop');
    if (!m || !c) return;
    const S = SHOPS[c.shop], off = this.offers[c.shop] || {};
    const head = `<div class="tabs wrap"><button data-tab="buy" class="${c.tab === 'buy' ? 'on' : ''}">${esc(t('buyTab'))}</button><button data-tab="sell" class="${c.tab === 'sell' ? 'on' : ''}">${esc(t('sellTab'))}</button>
      <span class="chip"><img src="${ICONS.coins}" alt="" style="width:20px;height:20px">${g.coins}</span>
      ${off.special ? `<span class="chip good">★ ${esc(t('specialOffer', { x: t(off.special) }))}</span>` : ''}${off.wanted ? `<span class="chip">⇧ ${esc(t('wantedItem', { x: t(off.wanted) }))}</span>` : ''}</div>`;
    let body = '';
    if (c.tab === 'buy') {
      body = S.stock.map(row => {
        const [id] = row;
        if (!ITEMS[id] || !g.itemAvailable(id)) return '';
        const lock = this.locked(c.shop, row), left = this.stockLeft(c.shop, row), price = this.buyPrice(c.shop, id);
        return `<div class="row-card ${lock || !left ? 'done' : ''} ${off.special === id ? 'hl' : ''}"><img class="big" src="${ICONS[id] || ''}" alt=""><div class="rc-main"><b>${esc(t(id))}</b><small>${esc(t('d_' + id))}</small>
          <small>${lock ? `<span class="bad">🔒 ${esc(lock)}</span>` : esc(t('inStock', { n: left }))}</small></div>
          <div class="btnrow"><button class="btn small" data-buy="${id}" data-n="1" ${lock || !left || g.coins < price ? 'disabled' : ''}>${price}¢</button>
          ${ITEMS[id].stack > 1 ? `<button class="btn small alt" data-buy="${id}" data-n="5" ${lock || left < 5 || g.coins < price * 5 ? 'disabled' : ''}>×5 ${price * 5}¢</button>` : ''}</div></div>`;
      }).join('');
    } else {
      body = g.inv.slots.map((s, i) => {
        if (!s) return '';
        const p = this.sellPrice(c.shop, s.id);
        return `<div class="row-card ${p ? '' : 'done'} ${off.wanted === s.id ? 'hl' : ''}"><img class="big" src="${ICONS[s.id] || ''}" alt=""><div class="rc-main"><b>${esc(t(s.id))} ×${s.count}</b><small>${p ? esc(t('pays', { n: p })) : esc(t('wontBuy'))}</small></div>
          <div class="btnrow"><button class="btn small" data-sell="${i}" ${p ? '' : 'disabled'}>${esc(t('sell1'))}</button>${s.count > 1 ? `<button class="btn small alt" data-sellall="${i}" ${p ? '' : 'disabled'}>${esc(t('sellAll'))} ${p * s.count}¢</button>` : ''}</div></div>`;
      }).join('') || `<p class="muted">${esc(t('nothingToSell'))}</p>`;
    }
    m.querySelector('.shopbody').innerHTML = head + `<div class="scroll">${body}</div>`;
    m.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { ui.click(); c.tab = b.dataset.tab; this.renderShop(); }));
    m.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { this.buy(c.shop, b.dataset.buy, +b.dataset.n); this.renderShop(); }));
    m.querySelectorAll('[data-sell]').forEach(b => b.addEventListener('click', () => { this.sell(c.shop, +b.dataset.sell, false); this.renderShop(); }));
    m.querySelectorAll('[data-sellall]').forEach(b => b.addEventListener('click', () => { this.sell(c.shop, +b.dataset.sellall, true); this.renderShop(); }));
  }
}

addStrings({
  shop_store: ['General Store', '杂货店'], shop_market: ['Market', '集市'], shop_inn: ['The Salty Gull', '海鸥餐馆'], shop_clinic: ['Clinic', '诊所'],
  shop_workshop: ['Workshop', '工坊'], shop_institute: ['Haven Institute', '港湾研究所'], shop_guild: ['Builders\' Guild', '建筑工会'], shop_harbour: ['Harbour Office', '港务处'],
  buyTab: ['Buy', '购买'], sellTab: ['Sell', '出售'], inStock: ['{n} in stock today', '今日库存{n}'], soldOut: ['Sold out for today.', '今天卖完了。'], wontBuy: ['Not interested.', '不收这个。'],
  pays: ['Pays {n}¢ each', '每个{n}金币'], sell1: ['Sell 1', '卖1个'], sellAll: ['Sell all', '全卖'], nothingToSell: ['Your backpack is empty.', '背包是空的。'],
  specialOffer: ['Special: {x} −30%', '特价：{x} −30%'], wantedItem: ['Wanted: {x} +60%', '求购：{x} +60%'], needTrust: ['Friendship {n}+', '友谊{n}+'], needRep: ['Reputation {n}+', '声望{n}+'],
  repUp: ['Port Haven now sees you as: {n}', '港湾城现在视你为：{n}'], repLvl0: ['Stranger', '陌生人'], repLvl1: ['Visitor', '访客'], repLvl2: ['Trusted trader', '可信商人'], repLvl3: ['Friend of Haven', '港湾之友'], repLvl4: ['Hero of Haven', '港湾英雄'],
});
