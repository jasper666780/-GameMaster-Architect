// Skills: ten branches that grow with what you do. Chopping and mining train
// Gathering, fighting trains Combat, voyages train Seafaring, and so on. Each
// branch level gives a small automatic bonus and one skill point; points buy
// perks in the branch's tree (four perks, unlocked at branch levels 2/4/6/8).
// Every bonus goes through game.modMul / game.modAdd, so research and perks
// stack on the same hooks.
import { t, addStrings } from '../ui/i18n.js';
import { esc } from '../ui/ui.js';
import { RECIPES, ITEMS } from './inventory.js';
import { ORES } from '../world/resources.js';
import { SPECIES } from './animals.js';

export const BRANCHES = ['survival', 'gathering', 'combat', 'crafting', 'farming', 'ranching', 'cooking', 'seafaring', 'diving', 'trade'];
const MAX_LV = 10;
const PERK_LV = [2, 4, 6, 8];
const PERK_COST = [1, 1, 2, 2];
// total XP for level n: 25·n·(n+1) → 50, 150, 300, 500 … 2750
export const xpFor = n => 25 * n * (n + 1);
const BRANCH_ICON = { survival: '❤', gathering: '🪓', combat: '⚔', crafting: '🔨', farming: '🌱', ranching: '🐔', cooking: '🍲', seafaring: '⛵', diving: '🤿', trade: '🪙' };

// perk effects: mul = multipliers, add = additive bonuses (see modMul/modAdd)
export const PERKS = {
  survival: [
    { id: 'hardy', mul: { hunger: 0.85, thirst: 0.85 } },
    { id: 'tough', mul: { hurt: 0.9 } },
    { id: 'vigour', add: { maxHp: 0.5 } },
    { id: 'second_wind', add: { secondWind: 1 } },
  ],
  gathering: [
    { id: 'lumberjack', mul: { chop: 1.3 } },
    { id: 'prospector', add: { oreLuck: 0.25 } },
    { id: 'forager', add: { digLuck: 0.35 } },
    { id: 'careful', add: { wearSave: 0.3 } },
  ],
  combat: [
    { id: 'brawler', mul: { attack: 1.2 } },
    { id: 'hunter', add: { huntLoot: 0.5 } },
    { id: 'parry', add: { dodge: 0.15 } },
    { id: 'warrior', mul: { attack: 1.25 } },
  ],
  crafting: [
    { id: 'thrifty', add: { craftRefund: 0.2 } },
    { id: 'bulk', add: { craftExtra: 0.3 } },
    { id: 'mender', mul: { repairCost: 0.5 } },
    { id: 'artisan', add: { wearSave: 0.2, craftRefund: 0.1 } },
  ],
  farming: [
    { id: 'green_thumb', mul: { grow: 1.2 } },
    { id: 'bountiful', add: { harvestExtra: 0.3 } },
    { id: 'seed_saver', add: { seedBack: 0.5 } },
    { id: 'drought_hardy', add: { dryDays: 1 } },
  ],
  ranching: [
    { id: 'animal_friend', add: { happy: 5 } },
    { id: 'good_yield', add: { produceExtra: 0.25 } },
    { id: 'breeder', mul: { breed: 1.5 } },
    { id: 'vet', mul: { sick: 0.3 } },
  ],
  cooking: [
    { id: 'seasoned', mul: { buff: 1.3 } },
    { id: 'big_pot', add: { cookExtra: 0.25 } },
    { id: 'preserver', mul: { spoil: 0.7 } },
    { id: 'gourmet', add: { dishHeal: 0.25 } },
  ],
  seafaring: [
    { id: 'navigator', mul: { voyage: 0.8 } },
    { id: 'angler', add: { bite: 1 } },
    { id: 'shipwright', mul: { hull: 0.7 } },
    { id: 'sea_legs', add: { stormTier: 1 } },
  ],
  diving: [
    { id: 'deep_breath', add: { air: 10 } },
    { id: 'treasure_hunter', add: { diveLoot: 0.3 } },
    { id: 'swift_swimmer', mul: { swim: 1.2 } },
    { id: 'pressure', add: { air: 15 } },
  ],
  trade: [
    { id: 'haggler', mul: { price: 0.9 } },
    { id: 'merchant', mul: { sell: 1.1 } },
    { id: 'charming', mul: { trust: 1.25 } },
    { id: 'leader', mul: { settlerWork: 1.15 } },
  ],
};
// the small bonus every branch level gives
const LEVEL_BONUS = {
  survival: lv => ({ mul: { hunger: 1 - 0.02 * lv } }),
  gathering: lv => ({ mul: { chop: 1 + 0.03 * lv } }),
  combat: lv => ({ mul: { attack: 1 + 0.03 * lv } }),
  crafting: lv => ({ add: { wearSave: 0.02 * lv } }),
  farming: lv => ({ mul: { grow: 1 + 0.03 * lv } }),
  ranching: lv => ({ add: { produceExtra: 0.02 * lv } }),
  cooking: lv => ({ mul: { buff: 1 + 0.04 * lv } }),
  seafaring: lv => ({ mul: { voyage: 1 - 0.02 * lv } }),
  diving: lv => ({ add: { air: 1.5 * lv } }),
  trade: lv => ({ mul: { price: 1 - 0.01 * lv, sell: 1 + 0.01 * lv } }),
};
const CROP_IDS = new Set(['golden', 'carrot', 'potato', 'wheat', 'corn', 'tomato', 'pumpkin', 'rice', 'fire_pepper', 'pepper', 'cotton', 'melon', 'cocoa', 'moonflower', 'golden_pumpkin', 'apple', 'orange', 'mango']);
const ANIMAL_GOODS = new Set(['egg', 'milk', 'wool']);

export class Skills {
  constructor(game) {
    this.game = game;
    this.name = 'skills';
    this.key = 'skills';
    this.newGame();
  }
  newGame() {
    this.xp = Object.fromEntries(BRANCHES.map(b => [b, 0]));
    this.points = 0;
    this.perks = {};
    this.windDay = -1;
    this.cache = null;
  }
  serialize() { return { xp: this.xp, points: this.points, perks: Object.keys(this.perks), windDay: this.windDay }; }
  restore(d) {
    this.newGame();
    if (!d) return;
    for (const b of BRANCHES) this.xp[b] = Math.max(0, +(d.xp && d.xp[b]) || 0);
    this.points = Math.max(0, d.points | 0);
    for (const id of d.perks || []) if (this.perkDef(id)) this.perks[id] = true;
    this.windDay = d.windDay ?? -1;
  }

  // ---------------------------------------------------------------- levels and XP
  level(b) { let n = 0; while (n < MAX_LV && this.xp[b] >= xpFor(n + 1)) n++; return n; }
  gain(b, n) {
    if (!n || !(b in this.xp)) return;
    const g = this.game, before = this.level(b);
    this.xp[b] += Math.round(n);
    const after = this.level(b);
    if (after > before) {
      this.points += after - before;
      this.cache = null;
      g.toast('skillUp', { x: t('sk_' + b), n: after }, 'good');
      g.audio.play('quest');
      g.emit('skillUp', b, after);
      if (g.journal) g.journal.refresh();
    }
  }
  perkDef(id) { for (const b of BRANCHES) { const i = PERKS[b].findIndex(p => p.id === id); if (i >= 0) return { b, i, p: PERKS[b][i] }; } return null; }
  canLearn(id) {
    const d = this.perkDef(id);
    if (!d || this.perks[id]) return false;
    if (this.level(d.b) < PERK_LV[d.i]) return false;
    if (d.i > 0 && !this.perks[PERKS[d.b][d.i - 1].id]) return false;
    return this.points >= PERK_COST[d.i];
  }
  learn(id) {
    if (!this.canLearn(id)) return false;
    const g = this.game, d = this.perkDef(id);
    this.points -= PERK_COST[d.i];
    this.perks[id] = true;
    this.cache = null;
    g.toast('perkLearned', { x: t('pk_' + id) }, 'good');
    g.audio.play('chime');
    g.emit('perk', id);
    if (id === 'vigour') g.updateMaxHp();
    return true;
  }

  // ---------------------------------------------------------------- bonuses
  table() {
    if (this.cache) return this.cache;
    const mul = {}, add = {};
    const apply = e => {
      for (const [k, v] of Object.entries(e.mul || {})) mul[k] = (mul[k] ?? 1) * v;
      for (const [k, v] of Object.entries(e.add || {})) add[k] = (add[k] || 0) + v;
    };
    for (const b of BRANCHES) { const lv = this.level(b); if (lv) apply(LEVEL_BONUS[b](lv)); }
    for (const id of Object.keys(this.perks)) { const d = this.perkDef(id); if (d) apply(d.p); }
    this.cache = { mul, add };
    return this.cache;
  }
  mul(k) { return this.table().mul[k]; }
  add(k) { return this.table().add[k]; }
  // hooks the other systems already call
  growMul() { return this.game.modMul('grow'); }
  harvestBonus() { return Math.random() < this.game.modAdd('harvestExtra') ? 1 : 0; }
  priceMul() { return this.game.modMul('price'); }
  sellMul() { return this.game.modMul('sell'); }
  buffMul() { return this.game.modMul('buff'); }
  airBonus() { return this.game.modAdd('air'); }
  biteBonus() { return this.game.modAdd('bite'); }
  chopMul() { return this.game.modMul('chop'); }
  attackMul() { return this.game.modMul('attack'); }
  moveMul() { const g = this.game; return g.player && g.player.swimming ? g.modMul('swim') : 1; }
  onHurt(amount, src) {
    const g = this.game;
    amount *= g.modMul('hurt');
    // second wind: once a day a knock-out blow leaves you at half a heart
    if (g.modAdd('secondWind') > 0 && amount >= g.stats.hp && g.stats.hp > 0.5 && this.windDay !== g.world.sky.day) {
      this.windDay = g.world.sky.day;
      amount = Math.max(0, g.stats.hp - 0.5);
      g.toast('secondWind', null, 'good');
    }
    return Math.round(amount * 1000) / 1000;
  }
  onMine(b) {
    const g = this.game;
    if (Math.random() >= g.modAdd('oreLuck')) return;
    const ore = ORES[b.ore], rare = ore && ore.give ? ore.give : 'iron';
    g.give(Math.random() < 0.3 ? rare : 'stone', 1);
  }

  // ---------------------------------------------------------------- XP from what you do
  onDay() { this.gain('survival', 25); }
  onSlept() { this.gain('survival', 5); }
  onEvent(ev, a, b, c) {
    const g = this.game;
    switch (ev) {
      case 'chop': this.gain('gathering', 6); break;
      case 'mine': this.gain('gathering', 6); break;
      case 'dig': this.gain('gathering', 3); if (a && ITEMS[a] && Math.random() < g.modAdd('digLuck')) g.give(a, 1); break;
      case 'bossDefeated': this.gain('combat', 120); break;
      case 'kill': {
        const hostile = !!(SPECIES[a] && SPECIES[a].hostile);
        this.gain('combat', hostile ? 20 + Math.max(0, SPECIES[a].hp - 2) * 8 : 10); // tougher predators teach more
        if (Math.random() < g.modAdd('huntLoot')) g.give(Math.random() < 0.5 ? 'raw_meat' : 'hide', 1);
        break;
      }
      case 'craft': {
        this.gain('crafting', Math.min(12, 4 * (b || 1)));
        const r = RECIPES.find(r => (r.out || r.id) === a && r.kind === 'item');
        if (r && Math.random() < g.modAdd('craftRefund')) {
          const ids = Object.keys(r.cost).filter(id => ITEMS[id]);
          const back = ids.sort((x, y) => (ITEMS[x].value || 1) - (ITEMS[y].value || 1))[0];
          if (back) { g.give(back, 1); g.toast('refund', { x: t(back) }, 'good'); }
        }
        if (r && r.cat === 'materials' && Math.random() < g.modAdd('craftExtra')) g.give(a, 1);
        break;
      }
      case 'build': this.gain('crafting', 15); break;
      case 'structure': this.gain('crafting', 10); break;
      case 'upgrade': this.gain('crafting', 20); break;
      case 'repair': this.gain('crafting', 5); break;
      case 'plant': this.gain('farming', 3); break;
      case 'water': this.gain('farming', 1); break;
      case 'harvest':
        if (CROP_IDS.has(a)) this.gain('farming', Math.min(16, 3 * (b || 1)));
        else if (ANIMAL_GOODS.has(a)) this.gain('ranching', Math.min(16, 3 * (b || 1)));
        break;
      case 'breed': this.gain('ranching', 15); break;
      case 'livestock': this.gain('ranching', 8); break;
      case 'tame': this.gain('ranching', 15); break;
      case 'cook': this.gain('cooking', Math.min(20, 4 * (b || 1))); break;
      case 'arrive': this.gain('seafaring', b ? 40 : 20); break;
      case 'voyageStart': this.gain('seafaring', 5); break;
      case 'fish': this.gain('seafaring', 6); break;
      case 'dive': this.gain('diving', 4); break;
      case 'dcollect': this.gain('diving', 5); break;
      case 'treasure': this.gain('diving', 25); break;
      case 'sell': this.gain('trade', Math.min(40, (c || 0) / 3)); break;
      case 'buy': this.gain('trade', Math.min(30, (c || 0) / 6)); break;
      case 'questDone': this.gain('trade', 20); break;
      case 'gift': this.gain('trade', 4); break;
      case 'recruit': this.gain('trade', 25); break;
    }
  }
  onEat(id, food) {
    this.gain('survival', 1);
    const g = this.game, extra = g.modAdd('dishHeal');
    if (extra && g.cooking && g.cooking.isDish && g.cooking.isDish(id)) { g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + extra); g.ui.dirty = true; }
  }

  // ---------------------------------------------------------------- the skills page
  journalTab() { return { id: 'skills', label: t('tabSkills'), render: el => this.render(el) }; }
  render(el) {
    const cards = BRANCHES.map(b => {
      const lv = this.level(b), x = this.xp[b], lo = xpFor(lv), hi = xpFor(lv + 1);
      const pct = lv >= MAX_LV ? 100 : Math.round((x - lo) / (hi - lo) * 100);
      const perks = PERKS[b].map((p, i) => {
        const have = !!this.perks[p.id], can = this.canLearn(p.id);
        const locked = lv < PERK_LV[i];
        const state = have ? 'have' : can ? 'can' : locked ? 'locked' : 'wait';
        const sub = have ? t('perkHave') : locked ? t('perkNeedLv', { n: PERK_LV[i] }) : t('perkCost', { n: PERK_COST[i] });
        return `<button class="perk ${state}" data-perk="${p.id}" ${can ? '' : 'disabled'} title="${esc(t('pd_' + p.id))}"><b>${esc(t('pk_' + p.id))}</b><small>${esc(t('pd_' + p.id))}</small><i>${esc(sub)}</i></button>`;
      }).join('');
      return `<div class="skill"><div class="sk-head"><span class="sk-ic">${BRANCH_ICON[b]}</span><b>${esc(t('sk_' + b))}</b><span class="sk-lv">${esc(t('level', { n: lv }))}</span></div>
        <div class="mbar"><i style="width:${pct}%"></i></div><small class="muted">${lv >= MAX_LV ? esc(t('maxLevel')) : esc(t('xpTo', { a: x - lo, b: hi - lo }))} · ${esc(t('skb_' + b))}</small>
        <div class="perks">${perks}</div></div>`;
    }).join('');
    el.innerHTML = `<p>${esc(t('skillsIntro'))}</p><p class="good"><b>${esc(t('skillPoints', { n: this.points }))}</b></p><div class="skills">${cards}</div>`;
    el.querySelectorAll('[data-perk]').forEach(btn => btn.addEventListener('click', () => { this.game.ui.click(); if (this.learn(btn.dataset.perk)) this.render(el); }));
  }
  hudChips() { return this.points ? `<span class="chip good" title="${esc(t('skillPoints', { n: this.points }))}">★ ${this.points}</span>` : ''; }
}

addStrings({
  tabSkills: ['Skills', '技能'],
  skillsIntro: ['Skills grow with what you do. Each level gives a small bonus and a skill point. Spend points on perks: each branch has four, unlocked in order at levels 2, 4, 6 and 8.', '技能随你的行动成长。每升一级获得一个小加成和一个技能点。用技能点学习专长：每个分支有四个，依次在 2、4、6、8 级解锁。'],
  skillPoints: ['Skill points: {n}', '技能点：{n}'],
  skillUp: ['{x} reached level {n}! (+1 skill point)', '{x}达到 {n} 级！（+1 技能点）'],
  perkLearned: ['New perk: {x}', '新专长：{x}'],
  perkHave: ['Learned', '已学会'], perkNeedLv: ['Needs level {n}', '需要 {n} 级'], perkCost: ['Learn · {n} pt', '学习 · {n} 点'],
  xpTo: ['{a}/{b} XP', '{a}/{b} 经验'],
  secondWind: ['Second wind! You stay on your feet.', '重振旗鼓！你撑住了。'], dodged: ['Dodged!', '闪避！'],
  refund: ['Thrifty: saved one {x}', '节俭：省下一个{x}'],
  sk_survival: ['Survival', '生存'], sk_gathering: ['Gathering', '采集'], sk_combat: ['Combat', '战斗'], sk_crafting: ['Crafting', '制作'], sk_farming: ['Farming', '农业'],
  sk_ranching: ['Ranching', '畜牧'], sk_cooking: ['Cooking', '烹饪'], sk_seafaring: ['Seafaring', '航海'], sk_diving: ['Diving', '潜水'], sk_trade: ['Trade', '贸易'],
  skb_survival: ['each level: hunger −2%', '每级：饥饿 −2%'], skb_gathering: ['each level: chopping +3%', '每级：砍伐 +3%'], skb_combat: ['each level: damage +3%', '每级：伤害 +3%'],
  skb_crafting: ['each level: 2% less tool wear', '每级：工具磨损 −2%'], skb_farming: ['each level: crops grow 3% faster', '每级：作物生长 +3%'], skb_ranching: ['each level: +2% extra produce', '每级：额外产出 +2%'],
  skb_cooking: ['each level: buffs last 4% longer', '每级：增益持续 +4%'], skb_seafaring: ['each level: voyages 2% shorter', '每级：航行时间 −2%'], skb_diving: ['each level: +1.5 s air', '每级：氧气 +1.5 秒'],
  skb_trade: ['each level: prices 1% better', '每级：价格优惠 1%'],
  pk_hardy: ['Hardy', '耐劳'], pd_hardy: ['Hunger and thirst drop 15% slower.', '饥饿和口渴下降慢 15%。'],
  pk_tough: ['Tough Skin', '厚皮'], pd_tough: ['Take 10% less damage.', '受到的伤害减少 10%。'],
  pk_vigour: ['Vigour', '活力'], pd_vigour: ['+½ heart of maximum health.', '生命上限 +½ 颗心。'],
  pk_second_wind: ['Second Wind', '重振旗鼓'], pd_second_wind: ['Once a day, a blow that would knock you out leaves you at ½ heart.', '每天一次，致命一击会让你留下 ½ 颗心。'],
  pk_lumberjack: ['Lumberjack', '伐木工'], pd_lumberjack: ['Chop 30% harder.', '砍伐力度 +30%。'],
  pk_prospector: ['Prospector', '勘探者'], pd_prospector: ['25% chance of extra stone or iron when mining.', '采矿时 25% 几率额外获得石头或铁。'],
  pk_forager: ['Forager', '觅食者'], pd_forager: ['35% chance of a second find when digging.', '挖掘时 35% 几率多找到一个。'],
  pk_careful: ['Careful Hands', '小心使用'], pd_careful: ['Tools wear out 30% slower.', '工具磨损慢 30%。'],
  pk_brawler: ['Brawler', '斗士'], pd_brawler: ['Deal 20% more damage.', '伤害 +20%。'],
  pk_hunter: ['Hunter', '猎人'], pd_hunter: ['Kills drop extra meat or hide half the time.', '击杀时一半几率额外掉落肉或兽皮。'],
  pk_parry: ['Parry', '格挡'], pd_parry: ['15% chance to avoid an attack completely.', '15% 几率完全躲开攻击。'],
  pk_warrior: ['Warrior', '战士'], pd_warrior: ['Deal another 25% more damage.', '伤害再 +25%。'],
  pk_thrifty: ['Thrifty', '节俭'], pd_thrifty: ['20% chance to get one ingredient back when crafting.', '制作时 20% 几率返还一个材料。'],
  pk_bulk: ['Bulk Work', '批量生产'], pd_bulk: ['30% chance of one extra when making materials.', '制作材料时 30% 几率多得一个。'],
  pk_mender: ['Mender', '修理匠'], pd_mender: ['Repairs at the workbench and forge cost half.', '在工作台和锻炉修理只需一半材料。'],
  pk_artisan: ['Artisan', '工匠'], pd_artisan: ['Tools wear 20% slower and crafting refunds more often.', '工具磨损再慢 20%，制作返还更常见。'],
  pk_green_thumb: ['Green Thumb', '园艺高手'], pd_green_thumb: ['Crops grow 20% faster.', '作物生长快 20%。'],
  pk_bountiful: ['Bountiful', '丰收'], pd_bountiful: ['30% chance of one extra crop at harvest.', '收获时 30% 几率多收一个。'],
  pk_seed_saver: ['Seed Saver', '留种'], pd_seed_saver: ['Harvests almost always give a seed back.', '收获几乎总能留下种子。'],
  pk_drought_hardy: ['Drought Hardy', '耐旱'], pd_drought_hardy: ['Crops survive one more day without water.', '作物缺水时多活一天。'],
  pk_animal_friend: ['Animal Friend', '动物之友'], pd_animal_friend: ['Penned animals get happier every day.', '圈养的动物每天更开心。'],
  pk_good_yield: ['Good Yield', '高产'], pd_good_yield: ['25% chance of extra eggs, milk or wool.', '25% 几率额外产出蛋、奶或羊毛。'],
  pk_breeder: ['Breeder', '育种家'], pd_breeder: ['Animals breed 50% more often.', '动物繁殖几率 +50%。'],
  pk_vet: ['Vet', '兽医'], pd_vet: ['Animals fall ill far less often.', '动物生病的几率大大降低。'],
  pk_seasoned: ['Seasoned', '调味'], pd_seasoned: ['Food buffs last 30% longer.', '食物增益持续时间 +30%。'],
  pk_big_pot: ['Big Pot', '大锅'], pd_big_pot: ['25% chance of a second portion when cooking.', '烹饪时 25% 几率多做一份。'],
  pk_preserver: ['Preserver', '保鲜'], pd_preserver: ['Food spoils 30% slower.', '食物变质慢 30%。'],
  pk_gourmet: ['Gourmet', '美食家'], pd_gourmet: ['Eating a cooked dish also heals ¼ heart.', '吃烹饪菜肴额外恢复 ¼ 颗心。'],
  pk_navigator: ['Navigator', '领航员'], pd_navigator: ['Voyages are 20% shorter.', '航行时间缩短 20%。'],
  pk_angler: ['Angler', '钓手'], pd_angler: ['One more second to reel in a bite.', '咬钩后多一秒收线时间。'],
  pk_shipwright: ['Shipwright', '造船匠'], pd_shipwright: ['Your boat takes 30% less damage.', '船受到的伤害减少 30%。'],
  pk_sea_legs: ['Sea Legs', '海上老手'], pd_sea_legs: ['Sail in weather one step rougher than your boat allows.', '可以在比船只允许更恶劣一级的天气中航行。'],
  pk_deep_breath: ['Deep Breath', '深呼吸'], pd_deep_breath: ['+10 s of air when diving.', '潜水氧气 +10 秒。'],
  pk_treasure_hunter: ['Treasure Hunter', '寻宝者'], pd_treasure_hunter: ['30% chance of extra loot on the seabed.', '海底收集时 30% 几率额外获得战利品。'],
  pk_swift_swimmer: ['Swift Swimmer', '游泳健将'], pd_swift_swimmer: ['Swim 20% faster.', '游泳速度 +20%。'],
  pk_pressure: ['Pressure Training', '抗压训练'], pd_pressure: ['+15 s more air when diving.', '潜水氧气再 +15 秒。'],
  pk_haggler: ['Haggler', '砍价高手'], pd_haggler: ['Shop prices 10% lower.', '商店价格低 10%。'],
  pk_merchant: ['Merchant', '商人'], pd_merchant: ['Sell for 10% more.', '出售价格高 10%。'],
  pk_charming: ['Charming', '魅力'], pd_charming: ['Friendship grows 25% faster.', '友谊增长快 25%。'],
  pk_leader: ['Leader', '领袖'], pd_leader: ['Settlers work 15% harder.', '定居者工作效率 +15%。'],
});
