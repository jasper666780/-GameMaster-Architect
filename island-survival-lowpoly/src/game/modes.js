// Challenge modes and custom world settings. Normal mode is the game as it
// always was; the other modes are chosen from the title screen (Challenges)
// and change the rules through the usual hooks: game.modMul for hunger,
// danger, damage and prices, blockSail / blockBuild for the restrictions and
// onPlayerDeath for permadeath and "no death" runs. Each challenge has a goal
// shown on the HUD and in the journal; winning one is remembered in the
// profile (see achievements.js).
import { t, addStrings } from '../ui/i18n.js';
import { LOCATIONS } from '../world/biomes.js';
import { esc } from '../ui/ui.js';
import { GLYPH } from '../ui/icons.js';
import { ITEMS, BIG_SLOTS } from './inventory.js';
import { Chest } from './buildings.js';
import { BOAT_UPGRADES } from './sailing.js';
import { BOAT_SPECS } from '../models/boats.js';
import { PEOPLE } from '../data/people.js';
import { buildDreamBase, clearPlot } from './dreambase.js';

export const DEFAULT_OPTS = { hunger: 1, danger: 1, hurt: 1, prices: 1, kit: 'axe', chart: 'home', permadeath: false, crew: 'none', base: 'none' };
// fixed rules of each mode (custom takes the player's own options)
export const MODES = {
  normal: { opts: {} },
  headstart: { opts: { kit: 'best', crew: 'all' } },
  dreambase: { opts: { kit: 'none', base: 'dream' } },
  days100: { opts: {}, ramp: true, failOnDeath: true, goal: { t: 'days', n: 100 } },
  nodeath: { opts: {}, failOnDeath: true, goal: { t: 'story' } },
  oneisland: { opts: {}, noSail: true, goal: { t: 'island', n: 60, house: 3 } },
  nomad: { opts: { kit: 'tools', chart: 'all', boat: 1, coins: 40 }, noHouse: true, goal: { t: 'visit', n: 8 } },
  minimal: { opts: { kit: 'none', hunger: 1.2, prices: 1.5, sell: 0.75 }, goal: { t: 'days', n: 30 } },
  hardcore: { opts: { hurt: 1.4, danger: 1.5, hunger: 1.25, permadeath: true }, goal: { t: 'story' } },
  explorer: { opts: { hunger: 0.6, danger: 0.5, hurt: 0.7, chart: 'all', boat: 1, kit: 'tools' }, goal: { t: 'explore', n: 8, sites: 25 } },
  custom: { opts: {} },
};
export const MODE_IDS = Object.keys(MODES);
const KITS = {
  axe: [['axe', 1]],
  tools: [['axe', 1], ['pickaxe', 1], ['shovel', 1], ['torch', 1], ['rope', 4], ['water', 2]],
  none: [],
  // the best of everything: top-tier blade, axe, pick and armour, the lantern,
  // the fine rod, spyglass and compass (the Big Backpack comes with it)
  best: [['relic_blade', 1], ['relic_axe', 1], ['relic_pickaxe', 1], ['shovel', 1], ['lantern', 1], ['fine_rod', 1], ['spyglass', 1], ['compass', 1],
    ['relic_armor', 1], ['smoked_fish', 10], ['water', 5], ['medicine', 3]],
};
// …and the rest of the best gear waits in a chest by the camp
const BEST_CHEST = [['wool_coat', 1], ['sun_hat', 1], ['rain_cloak', 1], ['diving_mask', 1], ['air_tank', 1], ['fins', 1], ['deep_suit', 1], ['watering_can', 1], ['feast', 3], ['energy_tonic', 5]];
const SURVIVORS = () => Object.keys(PEOPLE).filter(id => PEOPLE[id].recruit && !PEOPLE[id].castaway).length;
// the custom-world choices: [value, label key]
export const CUSTOM_CHOICES = {
  hunger: [[0.6, 'optLow'], [1, 'optNormal'], [1.4, 'optHigh']],
  danger: [[0.5, 'optFew'], [1, 'optNormal'], [1.6, 'optMany']],
  hurt: [[0.6, 'optLow'], [1, 'optNormal'], [1.4, 'optHigh']],
  prices: [[0.85, 'optLow'], [1, 'optNormal'], [1.3, 'optHigh']],
  kit: [['none', 'kitNone'], ['axe', 'kitAxe'], ['tools', 'kitTools'], ['best', 'kitBest']],
  crew: [['none', 'crewNone'], ['all', 'crewAll']],
  base: [['none', 'baseNone'], ['dream', 'baseDream']],
  chart: [['home', 'chartHome'], ['all', 'chartAll']],
  permadeath: [[false, 'off'], [true, 'on']],
};

export class Modes {
  constructor(game) {
    this.game = game;
    this.name = 'modes';
    this.key = 'mode';
    this.reset('normal');
  }
  reset(id, opts) {
    this.id = MODES[id] ? id : 'normal';
    this.opts = { ...DEFAULT_OPTS, ...MODES[this.id].opts, ...(this.id === 'custom' ? opts || {} : {}) };
    this.hint = null; this.base = null;
    this.won = false; this.failed = false; this.deaths = 0; this.visited = { home: 1 }; this.sites = {}; this.left = false;
  }
  get def() { return MODES[this.id]; }
  get isNormal() { return this.id === 'normal'; }
  newGame() { const s = this.game.pendingSetup; this.reset(s ? s.mode : 'normal', s && s.opts); }
  // after the castaway wakes with the usual kit: apply the mode's start
  afterNewGame() {
    const g = this.game, o = this.opts;
    if (o.kit !== 'axe') {
      if (o.kit === 'best') { g.perks.bigpack = true; g.inv.setSize(BIG_SLOTS); }
      g.inv.slots.fill(null);
      for (const [id, n] of KITS[o.kit] || []) g.inv.add(id, n);
      g.inv.changed();
      g.equip(0);
      // with nothing at all, the tide leaves just enough for a first axe by the camp
      if (o.kit === 'none' && o.base !== 'dream') {
        const sp = g.spawnPoint;
        for (const [id, n, dx] of [['wood', 2, 2.2], ['stone', 3, -2.2]]) { const x = sp.x + dx, z = sp.z + 2.5; g.drops.spawn(id, x, g.world.getHeight(x, z) + 0.5, z, { count: n, vx: 0, vz: 0, vy: 1 }); }
      }
    }
    if (o.kit === 'best') this.bestChest();
    // a finished base by the beach, laid out and stocked
    if (o.base === 'dream') {
      g.perks.bigpack = true; g.inv.setSize(BIG_SLOTS);
      const b = buildDreamBase(g);
      if (b) this.base = { x: b.x, z: b.z, ry: b.ry };
    }
    if (o.chart === 'all') for (const k of Object.keys(LOCATIONS)) g.known[k] = true;
    // the best kit comes with the finest ship, every upgrade fitted
    const tier = o.kit === 'best' ? BOAT_SPECS.length - 1 : o.boat;
    if (tier && g.sailing) {
      g.dockRepaired = true; g.applyDockState();
      const up = o.kit === 'best' ? Object.fromEntries(Object.keys(BOAT_UPGRADES).map(k => [k, 1])) : {};
      g.sailing.boat = { tier, hp: 1, up, hold: [] }; g.sailing.resizeHold([]); g.sailing.boat.hp = g.sailing.maxHp; g.sailing.placeAtMooring();
    }
    // every survivor already lives here, and they know the way back to Port Haven
    if (o.crew === 'all' && g.settlement) { g.settlement.seedAll(); g.known.city = true; }
    // once you are up: where to find it all
    this.hint = this.base ? 'baseHint' : o.crew === 'all' ? (o.kit === 'best' ? 'headStartHint' : 'crewHint') : o.kit === 'best' ? 'bestChestHint' : null;
    if (o.coins) g.coins = o.coins;
    g.pendingSetup = null;
  }
  // a chest by the camp with the gear that does not fit in the backpack
  bestChest() {
    const g = this.game, sp = g.spawnPoint;
    const spot = g.findBuildSpot('chest', sp.x, sp.z, 2.5, 8, [{ x: sp.x, z: sp.z, r: 2.2 }]);
    if (!spot) { for (const [id, n] of BEST_CHEST) g.inv.add(id, n); return; }
    const slots = BEST_CHEST.map(([id, n]) => ({ id, count: n, ...(ITEMS[id].dur ? { dur: ITEMS[id].dur } : {}), ...(ITEMS[id].spoil ? { age: 0 } : {}) }));
    g.chests.push(new Chest(g.scene, g.world.colliders, spot.x, spot.y, spot.z, spot.ry, slots));
  }
  serialize() { return { id: this.id, o: this.opts, ...(this.base ? { b: this.base } : {}), w: this.won ? 1 : 0, f: this.failed ? 1 : 0, d: this.deaths, v: this.visited, s: this.sites, l: this.left ? 1 : 0 }; }
  restore(d) {
    this.reset('normal');
    if (!d || !MODES[d.id]) return;
    this.id = d.id;
    this.opts = { ...DEFAULT_OPTS, ...(d.o || {}) };
    this.base = d.b && isFinite(d.b.x) ? { x: +d.b.x, z: +d.b.z, ry: +d.b.ry || 0 } : null;
    this.won = !!d.w; this.failed = !!d.f; this.deaths = d.d | 0; this.visited = d.v || { home: 1 }; this.sites = d.s || {}; this.left = !!d.l;
  }

  // ---------------------------------------------------------------- rules
  mul(k) {
    const o = this.opts;
    if (k === 'hunger' || k === 'thirst') return o.hunger;
    if (k === 'hurt') return o.hurt;
    if (k === 'price') return o.prices;
    if (k === 'sell') return o.sell || 1;
    if (k === 'danger') return o.danger * (this.def.ramp ? 1 + Math.floor((this.game.world.sky.day - 1) / 20) * 0.2 : 1);
    return 1;
  }
  get permadeath() { return !!this.opts.permadeath; }
  // back on the home island (a load or a voyage home): keep the base plot clear
  restoreLoc() { if (this.base && this.game.world.loc === 'home') clearPlot(this.game, this.base); }
  blockSail() { return this.def.noSail ? 'modeNoSail' : null; }
  blockBuild(id) { return this.def.noHouse && (id === 'house' || id === 'houseUp') ? t('modeNoHouse') : null; }
  // a nomad has no house: at night, a burning campfire is a place to sleep till morning
  actions(add, P, mode) {
    if (mode !== 'land' || !this.def.noHouse) return;
    const g = this.game, h = g.world.sky.hour;
    if ((h >= 19 || h < 5) && g.nearestBurningFire(P.x, P.z, 3.5)) add('campSleep', t('campSleep'), { glyph: GLYPH.bed, pri: 9, run: () => g.sleepAt('camp') });
  }
  onPlayerDeath() {
    const g = this.game;
    this.deaths++;
    if (this.def.failOnDeath && !this.won && !this.failed) { this.failed = true; g.toast('challengeFailed', { x: t('mode_' + this.id) }, 'bad'); g.emit('challengeFailed', this.id); }
  }
  onEvent(ev, a, b) {
    if (ev === 'arrive') this.visited[a] = 1;
    if (ev === 'discover') this.sites[this.game.world.loc + ':' + a] = 1;
  }

  // ---------------------------------------------------------------- goals
  progress() {
    const g = this.game, G = this.def.goal;
    if (!G) return null;
    const day = g.world.sky.day;
    switch (G.t) {
      case 'days': return { have: Math.min(day, G.n), need: G.n, text: t('goalDays', { n: Math.min(day, G.n), m: G.n }) };
      case 'story': return { have: g.flags.storyDone ? 1 : 0, need: 1, text: t('goalStory') };
      case 'island': { const h = g.house ? g.house.level : 0; return { have: Math.min(day, G.n) + Math.min(h, G.house), need: G.n + G.house, text: t('goalIsland', { n: Math.min(day, G.n), m: G.n, h, k: G.house }) }; }
      case 'visit': { const v = Object.keys(this.visited).length; return { have: v, need: G.n, text: t('goalVisit', { n: v, m: G.n }) }; }
      case 'explore': { const v = Object.keys(this.visited).length, s = Object.keys(this.sites).length; return { have: Math.min(v, G.n) + Math.min(s, G.sites), need: G.n + G.sites, text: t('goalExplore', { n: v, m: G.n, s, k: G.sites }) }; }
    }
    return null;
  }
  update(dt) {
    const g0 = this.game;
    if (this.hint && g0.state === 'playing' && g0.player.state === 'play') { g0.toast(this.hint, null, 'good'); this.hint = null; }
    this.checkT = (this.checkT || 0) - dt;
    if (this.checkT > 0 || this.won || this.failed || this.isNormal || this.id === 'custom') return;
    this.checkT = 1;
    const g = this.game;
    if (g.state !== 'playing') return;
    const p = this.progress();
    if (p && p.have >= p.need) this.win();
  }
  win() {
    const g = this.game;
    this.won = true;
    g.audio.play('levelUp');
    g.ui.discover(t('challengeWon'), t('mode_' + this.id));
    g.emit('challengeWon', this.id);
    g.saveGame(false, true);
  }
  hudChips() {
    if (this.isNormal) return '';
    const p = this.progress();
    const st = this.won ? ' ✓' : this.failed ? ' ✗' : '';
    return `<span class="chip ${this.failed ? 'warn' : ''}">⚑ ${esc(t('mode_' + this.id))}${p && !this.won && !this.failed ? ' · ' + esc(p.text) : ''}${st}</span>`;
  }
  // a short description of the rules, for the menu and the journal
  rulesText(id = this.id, opts = this.opts) {
    const o = { ...DEFAULT_OPTS, ...MODES[id].opts, ...(id === 'custom' ? opts : {}) }, out = [];
    const pct = v => (v > 1 ? '+' : '') + Math.round((v - 1) * 100) + '%';
    if (o.hunger !== 1) out.push(t('ruleHunger', { x: pct(o.hunger) }));
    if (o.danger !== 1) out.push(t('ruleDanger', { x: pct(o.danger) }));
    if (MODES[id].ramp) out.push(t('ruleRamp'));
    if (o.hurt !== 1) out.push(t('ruleHurt', { x: pct(o.hurt) }));
    if (o.prices !== 1) out.push(t('rulePrices', { x: pct(o.prices) }));
    if (o.sell) out.push(t('ruleSell', { x: pct(o.sell) }));
    if (o.kit !== 'axe') out.push(t(o.kit === 'none' && o.base === 'dream' ? 'ruleKitEmpty' : { none: 'ruleKitNone', tools: 'ruleKitTools', best: 'ruleKitBest' }[o.kit] || 'ruleKitTools'));
    if (o.crew === 'all') out.push(t('ruleCrew', { n: SURVIVORS() }));
    if (o.base === 'dream') out.push(t('ruleBase'));
    if (o.chart === 'all') out.push(t('ruleChart'));
    if (o.boat && o.kit !== 'best') out.push(t('ruleBoat'));
    if (MODES[id].noSail) out.push(t('ruleNoSail'));
    if (MODES[id].noHouse) out.push(t('ruleNoHouse'));
    if (MODES[id].failOnDeath) out.push(t('ruleNoDeath'));
    if (o.permadeath) out.push(t('rulePerma'));
    return out;
  }
  journalSection() {
    if (this.isNormal) return '';
    const p = this.progress();
    const status = this.won ? t('challengeWonShort') : this.failed ? t('challengeFailedShort') : p ? p.text : this.id === 'custom' ? t('customWorld') : t('playFree');
    return `<div class="row-card ${this.won ? 'done' : 'hl'}"><div class="rc-main"><b>⚑ ${esc(t('mode_' + this.id))}</b><small>${esc(t('modeGoal_' + this.id))}</small><small class="${this.failed ? 'bad' : 'good'}">${esc(status)}</small><small>${this.rulesText().map(esc).join(' · ')}</small></div></div>`;
  }
}

addStrings({
  challenges: ['Challenges', '挑战'],
  modesIntro: ['Normal mode is the full game. Head Start gives you the best of everything from day one; Dream Base gives you a finished base and an empty backpack. A challenge changes the rules and gives you a goal; a custom world lets you set the rules yourself.', '普通模式就是完整的游戏。豪华开局让你从第一天起就拥有最好的一切；梦想基地给你一座建好的基地和一个空背包。挑战会改变规则并给你一个目标；自定义世界让你自己设定规则。'],
  mode_headstart: ['Head Start', '豪华开局'],
  modeGoal_headstart: ['Wake up with the best gear in the game, the finest ship at a mended pier and every storm survivor already living on your island. No goal: play as you like.', '醒来就拥有游戏中最好的装备、停在修好码头的最好的船，所有风暴幸存者都已住在你的岛上。没有目标：随心游玩。'],
  ruleKitBest: ['the best gear, a stocked chest and a fully upgraded clipper', '顶级装备、一箱补给和满级快帆船'],
  ruleCrew: ['all {n} survivors live on your island', '{n}位幸存者全都住在你的岛上'],
  headStartHint: ['Your settlers live in the huts around the camp. More gear waits in the chest by your camp.', '你的居民住在营地周围的小屋里。营地旁的箱子里还有更多装备。'],
  crewHint: ['Your settlers live in the huts around the camp.', '你的居民住在营地周围的小屋里。'],
  bestChestHint: ['More gear waits in the chest by your camp.', '营地旁的箱子里还有更多装备。'],
  playFree: ['No goal: play as you like.', '没有目标：随心游玩。'],
  mode_dreambase: ['Dream Base', '梦想基地'],
  modeGoal_dreambase: ['Wake up with an empty backpack beside a finished base: an island manor, six greenhouses full of ripe crops, every workshop, tiki torches, a campfire that never goes out and a treasure chest with the best of everything. No goal: play as you like.', '醒来时背包空空，身旁却是一座建好的基地：海岛庄园、六座种满成熟作物的温室、所有工坊、提基火把、永不熄灭的篝火，以及装满最好东西的宝箱。没有目标：随心游玩。'],
  ruleKitEmpty: ['an empty backpack (the Big Backpack)', '空背包（大背包）'],
  ruleBase: ['a finished base with six greenhouses, an everlasting campfire and a treasure chest', '建好的基地：六座温室、永不熄灭的篝火和宝箱'],
  baseHint: ['Your base is just up from the beach. The treasure chest by the everlasting campfire holds the best of everything.', '你的基地就在海滩上方。永不熄灭的篝火旁的宝箱里装着最好的一切。'],
  g_baseChest: ['Walk up to your base and open the treasure chest by the campfire', '走到你的基地，打开篝火旁的宝箱'],
  grandChest: ['Treasure chest', '宝箱'], openGrandChest: ['Open the treasure chest', '打开宝箱'],
  cBase: ['Base', '基地'], baseNone: ['None', '无'], baseDream: ['Dream base', '梦想基地'],
  kitBest: ['Best gear', '顶级装备'], cCrew: ['Survivors', '幸存者'], crewNone: ['Invite them', '自己邀请'], crewAll: ['All with you', '全部同行'],
  mode_normal: ['Normal', '普通'], mode_days100: ['100 Days', '百日求生'], mode_nodeath: ['No Death', '不死之身'],
  mode_oneisland: ['One Island', '孤岛一生'], mode_nomad: ['Nomad', '流浪者'], mode_minimal: ['Minimal Resources', '极简资源'],
  mode_hardcore: ['Hardcore', '硬核'], mode_explorer: ['Explorer', '探险家'], mode_custom: ['Custom world', '自定义世界'],
  modeGoal_days100: ['Survive 100 days. The nights get more dangerous every 20 days. Dying fails the challenge.', '生存100天。每过20天夜晚更危险。死亡即挑战失败。'],
  modeGoal_nodeath: ['Finish the story (restore the Heart of the Isles) without dying once.', '一次都不死，完成主线故事（修复群岛之心）。'],
  modeGoal_oneisland: ['You can never leave Castaway Isle. Live there for 60 days and build a house of level 3.', '你永远无法离开漂流岛。在岛上生活60天，并建造一座3级房屋。'],
  modeGoal_nomad: ['You never build a house: live from camp to camp. You start with a boat, tools and the sea chart. Set foot on all eight places.', '你永远不建房子：四处扎营为生。开局拥有船、工具和海图。踏足全部八个地点。'],
  modeGoal_minimal: ['You wake with nothing, food goes faster and trade is harsh. Survive 30 days.', '醒来时一无所有，饥饿更快，交易更苛刻。生存30天。'],
  modeGoal_hardcore: ['Hits hurt more, nights are crowded and death is final: the save is gone. Finish the story.', '伤害更高，夜晚更危险，死亡即终结：存档会被删除。完成主线故事。'],
  modeGoal_explorer: ['A gentle voyage: less hunger and danger, a boat, tools and the full chart. Visit all eight places and discover 25 landmarks.', '轻松的航行：更少的饥饿和危险，开局拥有船、工具和完整海图。造访全部八个地点并发现25处地标。'],
  modeGoal_custom: ['Your own rules. No goal: play as you like.', '你自己的规则。没有目标：随心游玩。'],
  goalDays: ['day {n}/{m}', '第{n}/{m}天'], goalStory: ['restore the Heart', '修复群岛之心'],
  goalIsland: ['day {n}/{m} · house {h}/{k}', '第{n}/{m}天 · 房屋{h}/{k}级'], goalVisit: ['places {n}/{m}', '地点 {n}/{m}'],
  goalExplore: ['places {n}/{m} · landmarks {s}/{k}', '地点 {n}/{m} · 地标 {s}/{k}'],
  challengeWon: ['Challenge complete!', '挑战完成！'], challengeWonShort: ['Complete!', '已完成！'], challengeFailedShort: ['Failed — you can keep playing.', '失败——你可以继续游玩。'],
  challengeFailed: ['Challenge failed: {x}. You can keep playing.', '挑战失败：{x}。你可以继续游玩。'],
  customWorld: ['Custom rules', '自定义规则'],
  startMode: ['Start', '开始'], customStart: ['Start custom world', '开始自定义世界'],
  g_axe: ['Pick up the driftwood and stones by your camp, then craft an axe', '捡起营地旁的浮木和石头，然后制作一把斧头'],
  modeNoSail: ['One Island: you can never leave this island.', '孤岛一生：你永远无法离开这座岛。'],
  campSleep: ['Sleep by the fire', '在火堆旁睡觉'],
  modeNoHouse: ['Nomad: you never build a house.', '流浪者：你永远不建房子。'],
  ruleHunger: ['hunger and thirst {x}', '饥饿和口渴 {x}'], ruleDanger: ['night predators {x}', '夜间捕食者 {x}'], ruleRamp: ['nights grow harder', '夜晚越来越危险'],
  ruleHurt: ['damage taken {x}', '受到伤害 {x}'], rulePrices: ['shop prices {x}', '商店价格 {x}'], ruleSell: ['selling {x}', '出售价格 {x}'],
  ruleKitNone: ['start with nothing (driftwood for an axe lies nearby)', '开局一无所有（附近有可做斧头的浮木）'], ruleKitTools: ['start with tools', '开局带工具'], ruleChart: ['full sea chart', '完整海图'], ruleBoat: ['a boat at a mended dock', '修好的码头和一艘船'],
  ruleNoSail: ['no sailing away', '无法出航'], ruleNoHouse: ['no house: sleep by a campfire', '不能建房：在火堆旁睡觉'], ruleNoDeath: ['dying fails it', '死亡即失败'], rulePerma: ['permadeath', '永久死亡'],
  optLow: ['Low', '低'], optNormal: ['Normal', '普通'], optHigh: ['High', '高'], optFew: ['Few', '少'], optMany: ['Many', '多'],
  kitNone: ['Nothing', '无'], kitAxe: ['Axe', '斧头'], kitTools: ['Tools', '工具'], chartHome: ['Home only', '仅家园'], chartAll: ['All islands', '全部岛屿'],
  cHunger: ['Hunger and thirst', '饥饿和口渴'], cDanger: ['Night predators', '夜间捕食者'], cHurt: ['Damage taken', '受到伤害'], cPrices: ['Shop prices', '商店价格'],
  cKit: ['Starting kit', '初始装备'], cChart: ['Sea chart', '海图'], cPerma: ['Permadeath', '永久死亡'],
  runOver: ['Your journey ends here', '你的旅程到此结束'], runOverSub: ['Permadeath: this save is gone. A new castaway may yet wash ashore.', '永久死亡：存档已删除。也许会有新的漂流者被冲上岸。'],
  backToTitle: ['Back to the title', '返回标题'],
});
