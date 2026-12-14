// Achievements and collections. Both are kept in the save; achievements and
// challenge wins are also copied into a small profile in local storage, so the
// Challenges menu can show what you have earned across all your games.
// Collections fill as you meet things: predators and wardens defeated,
// curiosities held, crops harvested, dishes cooked, fish caught and places
// visited. A finished collection pays a reward.
import { t, addStrings } from '../ui/i18n.js';
import { ICONS } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { BRANCHES } from './skills.js';
import { DISHES } from './cooking.js';
import { CROPS } from './farming.js';
import { RARE, NOTES } from './wildlife.js';

const PROFILE_KEY = 'island-survival-profile';
export function readProfile() { try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || { ach: {}, wins: {} }; } catch (e) { return { ach: {}, wins: {} }; } }
function writeProfile(p) { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) { /* private mode */ } }

const REGIONAL = ['panther', 'croc', 'scorpion', 'bear', 'lizard', 'sentinel'];
export const COLLECTIONS = {
  beasts: { kind: 'beast', list: ['wolf', 'boar', ...REGIONAL], reward: { coins: 80 } },
  wardens: { kind: 'boss', list: ['alpha_panther', 'matriarch', 'scorpion_king', 'frost_bear', 'magma_golem', 'guardian'], reward: { coins: 150 } },
  curios: { kind: 'item', list: ['pearl', 'coral', 'amber', 'relic', 'ancient_coin', 'crystal', 'gold', 'obsidian', 'golden_seed', 'golden_fish'], reward: { coins: 120 } },
  harvest: { kind: 'item', list: ['carrot', 'potato', 'wheat', 'corn', 'tomato', 'pumpkin', 'rice', 'fire_pepper', 'cotton', 'melon', 'cocoa', 'apple', 'orange', 'mango', 'egg', 'milk', 'wool'], reward: { coins: 100 } },
  dishes: { kind: 'item', list: ['cooked_meat', 'cooked_fish', ...DISHES.map(d => d.id), 'jerky', 'smoked_fish', 'dried_fruit'], reward: { coins: 120 } },
  sea: { kind: 'item', list: ['raw_fish', 'golden_fish', 'seaweed', 'coral', 'pearl', 'scrap'], reward: { coins: 60 } },
  places: { kind: 'place', list: ['home', 'city', 'jungle', 'swamp', 'desert', 'frozen', 'volcanic', 'ancient'], reward: { coins: 100 } },
  wild: { kind: 'beast', list: RARE, reward: { coins: 150 } },
};

// [id, test(g, A)] — checked on events and every couple of seconds
const ACH = [
  ['first_night', g => g.world.sky.day >= 2],
  ['fire', g => !!g.flags.fire],
  ['shelter', g => !!g.house],
  ['manor', g => !!g.house && g.house.level >= 5],
  ['best_friend', (g, A) => !!A.c.tameDog],
  ['carrot_finder', (g, A) => !!A.c.tameRabbit],
  ['hunter', (g, A) => (A.c.preds || 0) >= 10],
  ['apex', (g, A) => (A.c.preds || 0) >= 50],
  ['sailor', (g, A) => (A.c.voyages || 0) >= 1],
  ['city_lights', (g, A) => !!A.col.places.city],
  ['archipelago', (g, A) => A.done('places')],
  ['first_settler', g => !!g.settlement && g.settlement.list.length >= 1],
  ['village', g => !!g.settlement && g.settlement.list.length >= 5],
  ['green_thumb', (g, A) => (A.c.harvest || 0) >= 50],
  ['chef', (g, A) => A.have('dishes') >= 10],
  ['angler', (g, A) => (A.c.fish || 0) >= 25],
  ['golden_catch', (g, A) => !!A.col.curios.golden_fish],
  ['diver', (g, A) => (A.c.dives || 0) >= 10],
  ['treasure_hunter', g => !!g.discoveries && g.discoveries.dug >= 3],
  ['warden_slayer', g => !!g.bosses && g.bosses.count >= 1],
  ['all_wardens', (g, A) => A.done('wardens')],
  ['riddle_solver', g => !!g.ancients && Object.keys(g.ancients.solved).length >= 4],
  ['heart', g => !!g.flags.storyDone],
  ['scholar', g => !!g.research && Object.keys(g.research.done).length >= 10],
  ['master', g => !!g.skills && BRANCHES.reduce((n, b) => n + g.skills.level(b), 0) >= 25],
  ['merchant', (g, A) => (A.c.earned || 0) >= 1000],
  ['tycoon', g => !!g.empire && g.empire.hq >= 1],
  ['fleet', g => !!g.empire && g.empire.ships.length >= 5],
  ['legacy', g => !!g.empire && Object.keys(g.empire.done).length >= 5],
  ['centurion', g => g.world.sky.day >= 100],
  ['challenger', g => !!g.modes && g.modes.won],
  ['naturalist', g => !!g.wildlife && NOTES.filter(sp => g.wildlife.seen[sp]).length >= 12],
  ['rare_sight', (g, A) => A.have('wild') >= 1],
  ['shark_bane', g => !!g.wildlife && (g.wildlife.stats.driven + g.wildlife.stats.kills) >= 1],
  ['collector', (g, A) => Object.keys(COLLECTIONS).some(k => A.done(k))],
  ['curator', (g, A) => Object.keys(COLLECTIONS).every(k => A.done(k))],
];
export const ACH_IDS = ACH.map(a => a[0]);

export class Achievements {
  constructor(game) {
    this.game = game;
    this.name = 'achievements';
    this.key = 'ach';
    this.newGame();
  }
  newGame() {
    this.got = {}; this.c = {}; this.paid = {};
    this.col = {}; for (const k of Object.keys(COLLECTIONS)) this.col[k] = {};
    this.col.places.home = 1;
    this.checkT = 0;
  }
  serialize() { return { g: this.got, c: this.c, p: this.paid, col: this.col }; }
  restore(d) {
    this.newGame();
    if (!d) return;
    for (const id of Object.keys(d.g || {})) if (ACH_IDS.includes(id)) this.got[id] = d.g[id];
    this.c = d.c || {}; this.paid = d.p || {};
    for (const k of Object.keys(COLLECTIONS)) this.col[k] = (d.col && d.col[k]) || {};
    this.col.places.home = 1;
  }
  afterLoad() { this.syncBosses(); this.check(true); }

  // ---------------------------------------------------------------- tracking
  have(k) { const L = COLLECTIONS[k].list; return L.filter(id => this.col[k][id]).length; }
  done(k) { return this.have(k) >= COLLECTIONS[k].list.length; }
  mark(k, id) {
    if (!COLLECTIONS[k].list.includes(id) || this.col[k][id]) return;
    this.col[k][id] = 1;
    this.game.ui.dirty = true;
    if (this.done(k) && !this.paid[k]) {
      this.paid[k] = 1;
      const g = this.game, R = COLLECTIONS[k].reward;
      if (R.coins) g.addCoins(R.coins);
      g.audio.play('levelUp');
      g.ui.discover(t('colDone', { x: t('col_' + k) }), t('colReward', { n: R.coins }));
    }
  }
  markItem(id) { for (const k of ['curios', 'harvest', 'dishes', 'sea']) this.mark(k, id); }
  syncBosses() { const B = this.game.bosses; if (B) for (const id of Object.keys(B.defeated)) this.mark('wardens', id); }
  bump(k, n = 1) { this.c[k] = (this.c[k] || 0) + n; }
  onEvent(ev, a, b) {
    switch (ev) {
      case 'kill': this.mark('beasts', a); if (REGIONAL.includes(a) || a === 'wolf' || a === 'boar') this.bump('preds'); break;
      case 'bossDefeated': this.syncBosses(); break;
      case 'tame': if (a === 'dog') this.c.tameDog = 1; if (a === 'rabbit') this.c.tameRabbit = 1; break;
      case 'arrive': this.bump('voyages'); this.mark('places', a); break;
      case 'harvest': this.bump('harvest', b || 1); this.markItem(CROPS[a] ? CROPS[a].give[0] : a); break;
      case 'cook': this.markItem(a); break;
      case 'fish': this.bump('fish'); this.markItem(a); break;
      case 'dive': this.bump('dives'); break;
      case 'coins': if (a > 0) this.bump('earned', a); break;
    }
    this.checkT = Math.min(this.checkT, 0.2);
  }
  update(dt) {
    this.checkT -= dt;
    if (this.checkT > 0) return;
    this.checkT = 2;
    const g = this.game;
    if (g.state !== 'playing' && g.state !== 'sleeping') return;
    // anything held counts as found
    for (const s of g.inv.slots) if (s) this.markItem(s.id);
    if (g.sailing && g.sailing.boat) for (const s of g.sailing.boat.hold || []) if (s) this.markItem(s.id);
    this.col.places[g.world.loc] = 1;
    this.check(false);
  }
  check(quiet) {
    const g = this.game;
    for (const [id, test] of ACH) {
      if (this.got[id]) continue;
      let ok = false; try { ok = test(g, this); } catch (e) { ok = false; }
      if (ok) this.unlock(id, quiet);
    }
  }
  unlock(id, quiet) {
    const g = this.game;
    this.got[id] = g.world.sky.day;
    const P = readProfile(); P.ach[id] = 1; if (g.modes && g.modes.won) P.wins[g.modes.id] = 1; writeProfile(P);
    if (!quiet) { g.audio.play('chime'); g.toast('achUnlocked', { x: t('ach_' + id) }, 'good'); }
    g.emit('achievement', id);
    g.ui.dirty = true;
  }

  // ---------------------------------------------------------------- journal
  journalTab() { return { id: 'achievements', label: t('tabAch'), render: el => this.render(el) }; }
  render(el) {
    const g = this.game;
    const n = Object.keys(this.got).length;
    const ach = ACH.map(([id]) => {
      const on = !!this.got[id];
      return `<div class="ach ${on ? 'on' : ''}"><b>${on ? '★' : '☆'} ${esc(t('ach_' + id))}</b><small>${esc(t('achd_' + id))}</small></div>`;
    }).join('');
    const cols = Object.entries(COLLECTIONS).map(([k, C]) => {
      const items = C.list.map(id => {
        const on = !!this.col[k][id];
        const label = C.kind === 'beast' ? t(id) : C.kind === 'boss' ? t('boss_' + id) : C.kind === 'place' ? t('loc_' + id) : t(id);
        const img = C.kind === 'item' && ICONS[id] ? `<img src="${ICONS[id]}" alt="">` : '';
        return `<span class="cent ${on ? 'on' : ''}" title="${esc(on ? label : '?')}">${on ? img : ''}${esc(on ? label : '?')}</span>`;
      }).join('');
      return `<div class="row-card ${this.done(k) ? 'done' : ''}"><div class="rc-main"><b>${this.done(k) ? '✓ ' : ''}${esc(t('col_' + k))} · ${this.have(k)}/${C.list.length}</b><small>${esc(t('cold_' + k, { n: C.reward.coins }))}</small><div class="centries">${items}</div></div></div>`;
    }).join('');
    const P = readProfile();
    el.innerHTML = `<div class="scroll">${g.modes ? g.modes.journalSection() : ''}
      <h3>${esc(t('achTitle', { n, m: ACH.length }))}</h3><p class="muted">${esc(t('achProfile', { n: Object.keys(P.ach).length, w: Object.keys(P.wins).length }))}</p><div class="achgrid">${ach}</div>
      <h3>${esc(t('colTitle'))}</h3>${cols}</div>`;
  }
}

addStrings({
  tabAch: ['Achievements', '成就'],
  achTitle: ['Achievements {n}/{m}', '成就 {n}/{m}'],
  achProfile: ['Across all your games: achievements {n} · challenges won {w}.', '你所有的游戏合计：成就 {n} 项 · 完成挑战 {w} 项。'],
  achUnlocked: ['Achievement: {x}', '成就达成：{x}'],
  colTitle: ['Collections', '收藏'], colDone: ['Collection complete: {x}', '收藏完成：{x}'], colReward: ['+{n} coins', '+{n} 金币'],
  col_beasts: ['Bestiary', '猛兽图鉴'], cold_beasts: ['Defeat every kind of predator. Reward: {n} coins.', '击败每一种捕食者。奖励：{n} 金币。'],
  col_wardens: ['Wardens', '守护兽'], cold_wardens: ['Defeat the five wardens and the Guardian. Reward: {n} coins.', '击败五只守护兽和守护者。奖励：{n} 金币。'],
  col_curios: ['Curiosities', '奇珍'], cold_curios: ['Hold each rare find at least once. Reward: {n} coins.', '每种稀有发现至少拥有一次。奖励：{n} 金币。'],
  col_harvest: ['Harvest', '收获'], cold_harvest: ['Harvest every crop, fruit and farm good. Reward: {n} coins.', '收获每种作物、水果和农产品。奖励：{n} 金币。'],
  col_dishes: ['Cookbook', '食谱'], cold_dishes: ['Cook every dish. Reward: {n} coins.', '烹饪每一道菜。奖励：{n} 金币。'],
  col_sea: ['Gifts of the sea', '海洋馈赠'], cold_sea: ['Fish up everything the sea offers. Reward: {n} coins.', '钓起大海馈赠的一切。奖励：{n} 金币。'],
  col_wild: ['Rare wildlife', '稀有野生动物'], cold_wild: ['Meet every rare animal: feed the golden hare, greet the Elder Ram, face the ghost wolf, watch the sea turtle, see the whale. Reward: {n} coins.', '遇见所有稀有动物：喂金兔、向长老公羊致意、直面幽灵狼、观看海龟产卵、看到鲸鱼。奖励：{n} 金币。'],
  col_places: ['Places', '地点'], cold_places: ['Set foot on every island and the city. Reward: {n} coins.', '踏足每座岛屿和城市。奖励：{n} 金币。'],
  ach_first_night: ['First night', '第一夜'], achd_first_night: ['Live to see day 2.', '活到第2天。'],
  ach_fire: ['Fire!', '生火！'], achd_fire: ['Light a campfire.', '点燃篝火。'],
  ach_shelter: ['A roof at last', '终于有了屋顶'], achd_shelter: ['Build your house.', '建造你的房屋。'],
  ach_manor: ['Island manor', '海岛庄园'], achd_manor: ['Raise your house to level 5.', '把房屋升到5级。'],
  ach_best_friend: ['Best friend', '最好的朋友'], achd_best_friend: ['Tame a dog.', '驯服一只狗。'],
  ach_carrot_finder: ['Carrot finder', '胡萝卜猎手'], achd_carrot_finder: ['Tame a rabbit.', '驯服一只兔子。'],
  ach_hunter: ['Hunter', '猎手'], achd_hunter: ['Defeat 10 predators.', '击败10只捕食者。'],
  ach_apex: ['Apex', '顶级掠食者'], achd_apex: ['Defeat 50 predators.', '击败50只捕食者。'],
  ach_sailor: ['Sailor', '水手'], achd_sailor: ['Make your first voyage.', '完成第一次航行。'],
  ach_city_lights: ['City lights', '城市灯火'], achd_city_lights: ['Reach Port Haven.', '抵达港湾城。'],
  ach_archipelago: ['The whole archipelago', '走遍群岛'], achd_archipelago: ['Set foot on all eight places.', '踏足全部八个地点。'],
  ach_first_settler: ['Neighbours', '邻居'], achd_first_settler: ['Recruit a settler.', '招募一位定居者。'],
  ach_village: ['A village', '村落'], achd_village: ['Have five settlers.', '拥有五位定居者。'],
  ach_green_thumb: ['Green thumb', '园艺高手'], achd_green_thumb: ['Harvest 50 crops.', '收获50份作物。'],
  ach_chef: ['Chef', '大厨'], achd_chef: ['Cook 10 different dishes.', '烹饪10种不同的菜。'],
  ach_angler: ['Angler', '钓鱼达人'], achd_angler: ['Catch 25 fish.', '钓到25条鱼。'],
  ach_golden_catch: ['Golden catch', '金色收获'], achd_golden_catch: ['Catch a golden fish.', '钓到一条金鱼。'],
  ach_diver: ['Deep diver', '深潜者'], achd_diver: ['Dive 10 times.', '潜水10次。'],
  ach_treasure_hunter: ['X marks the spot', 'X标记宝藏'], achd_treasure_hunter: ['Dig up 3 treasure maps.', '挖出3张藏宝图的宝藏。'],
  ach_warden_slayer: ['Warden slayer', '屠兽者'], achd_warden_slayer: ['Defeat a warden.', '击败一只守护兽。'],
  ach_all_wardens: ['Master of beasts', '百兽之王'], achd_all_wardens: ['Defeat all the wardens and the Guardian.', '击败所有守护兽和守护者。'],
  ach_riddle_solver: ['Riddle solver', '解谜者'], achd_riddle_solver: ['Solve the four Tide-keeper puzzles.', '解开潮汐守护者的四个谜题。'],
  ach_heart: ['Heart of the Isles', '群岛之心'], achd_heart: ['Restore the Heart and finish the story.', '修复群岛之心，完成故事。'],
  ach_scholar: ['Scholar', '学者'], achd_scholar: ['Finish 10 research projects.', '完成10项研究。'],
  ach_master: ['Jack of all trades', '多面手'], achd_master: ['Reach a total skill level of 25.', '技能总等级达到25。'],
  ach_merchant: ['Merchant', '商人'], achd_merchant: ['Earn 1000 coins.', '赚到1000金币。'],
  ach_tycoon: ['Tycoon', '大亨'], achd_tycoon: ['Found your archipelago company.', '成立你的群岛公司。'],
  ach_fleet: ['Admiral', '海军上将'], achd_fleet: ['Run a fleet of five cargo ships.', '拥有五艘货船的船队。'],
  ach_legacy: ['Legacy', '传奇'], achd_legacy: ['Finish all five grand projects.', '完成全部五项宏伟工程。'],
  ach_centurion: ['Centurion', '百日'], achd_centurion: ['Reach day 100.', '到达第100天。'],
  ach_challenger: ['Challenger', '挑战者'], achd_challenger: ['Win a challenge mode.', '赢得一项挑战模式。'],
  ach_naturalist: ['Naturalist', '博物学家'], achd_naturalist: ['Fill 12 field notes in the Nature tab.', '在自然页填写12条野外笔记。'],
  ach_rare_sight: ['A rare sight', '罕见一幕'], achd_rare_sight: ['Meet a rare animal.', '遇见一只稀有动物。'],
  ach_shark_bane: ['Shark bane', '鲨鱼克星'], achd_shark_bane: ['Drive off or beat a shark.', '击退或击败一条鲨鱼。'],
  ach_collector: ['Collector', '收藏家'], achd_collector: ['Complete a collection.', '完成一项收藏。'],
  ach_curator: ['Curator', '馆长'], achd_curator: ['Complete every collection.', '完成全部收藏。'],
});
