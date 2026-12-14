// Research and work stations. Research points (RP) come from studying at the
// research desk, analysing curiosities (old coins, relics, crystals, pearls)
// and from settler scholars. RP and some materials buy projects in nine
// fields; each project unlocks a station or recipes, or gives a lasting bonus
// through game.modMul / game.modAdd. The desk's level sets which tier of
// projects you can reach.
//
// The stations here also carry the equipment tiers: the workbench repairs
// tools and makes the fine fishing rod, the forge (after the Forge project)
// smelts without a campfire, repairs any tier and makes iron and ancient
// weapons, the loom weaves wool and makes the wool coat, and the watchtower
// (after the Watchtower project) keeps predators away from a wide area.
import { STRUCTURE_GEO } from '../models/structures.js';
import { ITEMS, RECIPES } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

export const FIELDS = ['agriculture', 'husbandry', 'cuisine', 'engineering', 'metallurgy', 'navigation', 'medicine', 'defense', 'archaeology'];
export const PROJECTS = [
  { id: 'crop_rotation', f: 'agriculture', tier: 1, rp: 15, cost: { carrot: 3 }, add: { rotation: 1 } },
  { id: 'hybrid_seeds', f: 'agriculture', tier: 2, rp: 35, cost: { compost: 4 }, mul: { golden: 2.5 } },
  { id: 'agronomy', f: 'agriculture', tier: 3, rp: 70, cost: { compost: 6, glass: 2 }, mul: { grow: 1.15 } },
  { id: 'better_feed', f: 'husbandry', tier: 1, rp: 15, cost: { hay: 6 }, mul: { feed: 1.5 } },
  { id: 'selective_breeding', f: 'husbandry', tier: 2, rp: 35, cost: { egg: 3, milk: 2 }, mul: { breed: 1.5 } },
  { id: 'veterinary', f: 'husbandry', tier: 3, rp: 70, cost: { herb: 6, salve: 2 }, mul: { sick: 0.4 } },
  { id: 'salt_curing', f: 'cuisine', tier: 1, rp: 15, cost: { salt: 3 }, mul: { spoil: 0.75 } },
  { id: 'spices', f: 'cuisine', tier: 2, rp: 35, cost: { fire_pepper: 2 }, mul: { buff: 1.25 } },
  { id: 'master_kitchen', f: 'cuisine', tier: 3, rp: 70, cost: { brick: 6, iron: 2 }, add: { cookExtra: 0.2 } },
  { id: 'reinforced', f: 'engineering', tier: 1, rp: 15, cost: { plank: 6, rope: 4 }, mul: { storm: 0.5 } },
  { id: 'efficient_tools', f: 'engineering', tier: 2, rp: 35, cost: { iron: 3, gears: 1 }, add: { wearSave: 0.2 } },
  { id: 'automation', f: 'engineering', tier: 3, rp: 70, cost: { gears: 4, steel: 2 }, mul: { settlerWork: 1.2 } },
  { id: 'forge', f: 'metallurgy', tier: 1, rp: 20, cost: { stone: 10, iron: 2 }, flag: 'forge' },
  { id: 'steelworks', f: 'metallurgy', tier: 2, rp: 40, cost: { charcoal: 6, iron: 4 }, flag: 'steelworks' },
  { id: 'tempering', f: 'metallurgy', tier: 3, rp: 75, cost: { steel: 3, sulfur: 2 }, mul: { attack: 1.2 } },
  { id: 'star_charts', f: 'navigation', tier: 1, rp: 15, cost: { cloth: 2, feather: 2 }, mul: { voyage: 0.85 } },
  { id: 'hull_plating', f: 'navigation', tier: 2, rp: 35, cost: { plank: 8, iron: 2 }, mul: { hull: 0.6 } },
  { id: 'storm_rigging', f: 'navigation', tier: 3, rp: 70, cost: { sailcloth: 3, steel: 2 }, add: { stormTier: 1 } },
  { id: 'herbalism', f: 'medicine', tier: 1, rp: 15, cost: { herb: 4 }, mul: { regen: 0.7 } },
  { id: 'field_medicine', f: 'medicine', tier: 2, rp: 35, cost: { bandage: 3 }, add: { medHeal: 0.5 } },
  { id: 'anatomy', f: 'medicine', tier: 3, rp: 70, cost: { medicine: 2, glass: 2 }, add: { maxHp: 0.5 } },
  { id: 'watchtower', f: 'defense', tier: 1, rp: 20, cost: { wood: 10, rope: 4 }, flag: 'watchtower' },
  { id: 'armour_smithing', f: 'defense', tier: 2, rp: 40, cost: { iron: 4, hide: 2 }, add: { armorBlock: 0.1 } },
  { id: 'tactics', f: 'defense', tier: 3, rp: 70, cost: { steel: 2, feather: 4 }, mul: { hurt: 0.85 } },
  { id: 'ancient_script', f: 'archaeology', tier: 1, rp: 20, cost: { ancient_coin: 1 }, add: { analyse: 0.5 } },
  { id: 'relic_lore', f: 'archaeology', tier: 2, rp: 40, cost: { pearl: 2 }, add: { diveLoot: 0.25 } },
  { id: 'relic_smithing', f: 'archaeology', tier: 3, rp: 80, cost: { relic: 2, crystal: 1 }, flag: 'relicSmith' },
];
const PROJ = {}; for (const p of PROJECTS) PROJ[p.id] = p;
// curiosities you can study for RP
export const ANALYSE = { ancient_coin: 6, relic: 10, crystal: 8, gold: 4, pearl: 4, obsidian: 3, coral: 2, feather: 1 };
const STUDY_H = 2;
const FIELD_IC = { agriculture: '🌾', husbandry: '🐄', cuisine: '🍳', engineering: '⚙', metallurgy: '⚒', navigation: '🧭', medicine: '⚕', defense: '🛡', archaeology: '🏺' };
// repairs: material by what the tool is made of; how much depends on wear
const REPAIR = [[/^relic_/, { relic: 1, steel: 1 }], [/^steel_/, { steel: 1 }], [/^(iron_|chain_armor$|sword$)/, { iron: 1 }], [/^(copper_|watering_can$|lantern$|spyglass$|compass$)/, { copper: 1 }], [/^armor$/, { hide: 1 }], [/./, { wood: 2, fiber: 2 }]];

export class Research {
  constructor(game) {
    this.game = game;
    this.name = 'research';
    this.key = 'research';
    this.newGame();
    this.registerStations();
  }
  newGame() { this.rp = 0; this.done = {}; this.studied = 0; this.cache = null; }
  serialize() { return { rp: this.rp, done: Object.keys(this.done), studied: this.studied }; }
  restore(d) {
    this.newGame();
    if (!d) return;
    this.rp = Math.max(0, +d.rp || 0);
    for (const id of d.done || []) if (PROJ[id]) this.done[id] = true;
    this.studied = d.studied | 0;
  }
  afterLoad() {
    // notes scholars wrote before research existed
    const S = this.game.settlement;
    if (S && S.rp) { this.rp += S.rp; S.rp = 0; }
    this.game.updateMaxHp();
  }
  has(k) { if (this.done[k]) return true; for (const id of Object.keys(this.done)) if (PROJ[id].flag === k) return true; return false; }
  addRp(n, quiet) { if (n <= 0) return; n = Math.round(n * this.game.modMul('rp')); this.rp += n; if (!quiet) this.game.toast('rpGained', { n }, 'good'); this.game.ui.dirty = true; }

  // ---------------------------------------------------------------- bonuses
  table() {
    if (this.cache) return this.cache;
    const mul = {}, add = {};
    for (const id of Object.keys(this.done)) {
      const p = PROJ[id];
      for (const [k, v] of Object.entries(p.mul || {})) mul[k] = (mul[k] ?? 1) * v;
      for (const [k, v] of Object.entries(p.add || {})) add[k] = (add[k] || 0) + v;
    }
    return (this.cache = { mul, add });
  }
  mul(k) { return this.table().mul[k]; }
  add(k) { return this.table().add[k]; }
  onEat(id) {
    const g = this.game, extra = g.modAdd('medHeal');
    if (extra && ITEMS[id] && ITEMS[id].med) { g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + extra); g.ui.dirty = true; }
  }

  // ---------------------------------------------------------------- projects
  deskLevel() { const d = this.game.structures && this.game.structures.nearestOf('research_desk', 4); return d ? d.level : 0; }
  status(id, deskLv) {
    const g = this.game, p = PROJ[id];
    if (this.done[id]) return { ok: false, why: t('rsDone'), state: 'have' };
    const prev = PROJECTS.find(q => q.f === p.f && q.tier === p.tier - 1);
    if (prev && !this.done[prev.id]) return { ok: false, why: t('rsNeedPrev', { x: t('rs_' + prev.id) }), state: 'locked' };
    if (deskLv < p.tier) return { ok: false, why: deskLv ? t('rsNeedDesk', { n: p.tier }) : t('rsAtDesk'), state: 'wait' };
    if (this.rp < p.rp) return { ok: false, why: t('rsNeedRp', { n: p.rp }), state: 'wait' };
    if (!g.inv.has(p.cost)) return { ok: false, why: t('notEnough'), state: 'wait' };
    return { ok: true, state: 'can' };
  }
  start(id) {
    const g = this.game, p = PROJ[id], st = this.status(id, this.deskLevel());
    if (!st.ok) { g.audio.play('error'); g.ui.toast(st.why, 'bad'); return false; }
    this.rp -= p.rp;
    g.inv.pay(p.cost);
    this.done[id] = true;
    this.cache = null;
    g.toast('rsComplete', { x: t('rs_' + id) }, 'good');
    g.audio.play('levelUp');
    g.emit('research', id);
    if (p.add && p.add.maxHp) g.updateMaxHp();
    g.ui.dirty = true;
    return true;
  }
  async study(s) {
    const g = this.game;
    if (g.player.state !== 'play') return;
    const n = 3 + 2 * (s.level - 1);
    await g.ui.fade(true, 300);
    g.timeSkip(STUDY_H);
    this.studied++;
    this.addRp(n, true);
    await g.ui.fade(false, 300);
    g.toast('studied', { n, h: STUDY_H }, 'good');
    g.emit('study', n);
  }
  analyseValue(id) { return Math.round((ANALYSE[id] || 0) * (1 + this.game.modAdd('analyse'))); }
  analyse(id) {
    const g = this.game, v = this.analyseValue(id);
    if (!v || !g.inv.count(id)) return false;
    g.inv.remove(id, 1);
    this.addRp(v, true);
    g.toast('analysed', { x: t(id), n: v }, 'good');
    g.audio.play('chime');
    g.emit('analyse', id);
    return true;
  }

  // ---------------------------------------------------------------- the research page (desk panel and journal tab)
  treeHTML(deskLv, interactive) {
    const g = this.game;
    const fields = FIELDS.map(f => {
      const nodes = PROJECTS.filter(p => p.f === f).map(p => {
        const st = this.status(p.id, deskLv);
        const costs = Object.entries(p.cost).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${n}</span>`).join('');
        const btn = interactive && st.state !== 'have' ? `<button class="btn small" data-rs="${p.id}" ${st.ok ? '' : 'disabled'}>${esc(st.ok ? t('rsStart', { n: p.rp }) : st.why)}</button>` : `<i>${esc(st.state === 'have' ? t('rsDone') : t('rsCost', { n: p.rp }))}</i>`;
        return `<div class="perk ${st.state}"><b>${esc(t('rs_' + p.id))}</b><small>${esc(t('rsd_' + p.id))}</small><div class="costs">${costs}</div>${btn}</div>`;
      }).join('');
      return `<div class="skill"><div class="sk-head"><span class="sk-ic">${FIELD_IC[f]}</span><b>${esc(t('rf_' + f))}</b><span class="sk-lv">${PROJECTS.filter(p => p.f === f && this.done[p.id]).length}/3</span></div><div class="perks three">${nodes}</div></div>`;
    }).join('');
    return `<div class="skills">${fields}</div>`;
  }
  panelHTML(s) {
    const g = this.game;
    const an = Object.keys(ANALYSE).filter(id => g.inv.count(id)).map(id => `<button class="btn small alt" data-an="${id}"><img src="${ICONS[id] || ''}" alt="" style="width:22px;height:22px;vertical-align:middle"> ${esc(t(id))} +${this.analyseValue(id)}</button>`).join('');
    return `<div class="row-card hl"><div class="rc-main"><b>${esc(t('rpPool', { n: this.rp }))}</b><small>${esc(t('rsHelp'))}</small></div><div class="btnrow"><button class="btn small" data-study>${esc(t('studyBtn', { h: STUDY_H, n: 3 + 2 * (s.level - 1) }))}</button></div></div>
      ${an ? `<div class="row-card"><div class="rc-main"><b>${esc(t('analyseTitle'))}</b><div class="btnrow wrap">${an}</div></div></div>` : ''}
      ${this.treeHTML(s.level, true)}`;
  }
  bindPanel(s, el, render) {
    const g = this.game;
    el.querySelectorAll('[data-rs]').forEach(b => b.addEventListener('click', () => { g.ui.click(); if (this.start(b.dataset.rs)) render(); }));
    el.querySelectorAll('[data-an]').forEach(b => b.addEventListener('click', () => { g.ui.click(); if (this.analyse(b.dataset.an)) render(); }));
    const st = el.querySelector('[data-study]');
    if (st) st.addEventListener('click', async () => { g.ui.click(); g.ui.closeModal(); await this.study(s); });
  }
  journalTab() { return { id: 'research', label: t('tabResearch'), render: el => { el.innerHTML = `<p>${esc(t('rsIntro'))}</p><p class="good"><b>${esc(t('rpPool', { n: this.rp }))}</b></p>` + this.treeHTML(this.deskLevel(), false); } }; }

  // ---------------------------------------------------------------- repairs (workbench and forge)
  repairCost(slot) {
    const def = ITEMS[slot.id];
    if (!def || !def.dur || slot.dur >= def.dur || slot.id === 'torch') return null;
    const base = REPAIR.find(([re]) => re.test(slot.id))[1];
    const miss = 1 - slot.dur / def.dur, mul = this.game.modMul('repairCost');
    const out = {};
    for (const [id, n] of Object.entries(base)) out[id] = Math.max(1, Math.ceil(n * miss * 2 * mul));
    return out;
  }
  canRepair(slot, kind, lv) { const tier = ITEMS[slot.id].tier || 1; return kind === 'forge' || lv >= 2 || tier <= 3; }
  repair(i, kind, lv) {
    const g = this.game, s = g.inv.slots[i];
    if (!s || !this.canRepair(s, kind, lv)) return false;
    const c = this.repairCost(s);
    if (!c || !g.inv.has(c)) { g.audio.play('error'); return false; }
    g.inv.pay(c);
    s.dur = ITEMS[s.id].dur;
    g.inv.changed();
    g.audio.play('craft');
    g.toast('repairedX', { x: t(s.id) }, 'good');
    g.emit('repair', s.id);
    return true;
  }
  stationHTML(s) {
    const g = this.game, kind = s.kind;
    const SMELT = ['charcoal', 'brick', 'glass', 'steel'];
    const recipes = RECIPES.filter(r => (r.near === kind || (kind === 'forge' && r.near === 'fire' && SMELT.includes(r.out || r.id))) && g.recipeVisible(r)).map(r => {
      const oid = r.out || r.id, st = g.craftStatus(r.id);
      const costs = Object.entries(r.cost).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${g.inv.count(id)}/${n}</span>`).join('');
      return `<div class="row-card"><img class="big" src="${ICONS[oid] || ''}" alt=""><div class="rc-main"><b>${esc(t(oid))}${r.n > 1 ? ' ×' + r.n : ''}</b><small>${esc(t('d_' + oid))}</small><div class="costs">${costs}</div></div><div class="btnrow"><button class="btn small" data-mk="${r.id}" ${st.ok ? '' : 'disabled'}>${esc(st.ok ? t('craftBtn') : st.reason)}</button></div></div>`;
    }).join('');
    let rep = '';
    if (kind === 'workbench' || kind === 'forge') {
      const rows = [];
      g.inv.slots.forEach((q, i) => {
        if (!q) return;
        const c = this.repairCost(q);
        if (!c) return;
        const ok = this.canRepair(q, kind, s.level);
        const costs = Object.entries(c).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${g.inv.count(id)}/${n}</span>`).join('');
        rows.push(`<div class="row-card"><img class="big" src="${ICONS[q.id] || ''}" alt=""><div class="rc-main"><b>${esc(t(q.id))}</b><small>${esc(t('durability'))} ${q.dur}/${ITEMS[q.id].dur}</small><div class="costs">${costs}</div></div><div class="btnrow"><button class="btn small" data-fix="${i}" ${ok && g.inv.has(c) ? '' : 'disabled'}>${esc(ok ? t('repairBtn') : t('needForge'))}</button></div></div>`);
      });
      rep = `<h3>${esc(t('repairTools'))}</h3>${rows.join('') || `<p class="muted">${esc(t('nothingWorn'))}</p>`}`;
    }
    return (recipes ? `<h3>${esc(t('makeHere'))}</h3>${recipes}` : '') + rep;
  }
  bindStation(s, el, render) {
    const g = this.game;
    el.querySelectorAll('[data-mk]').forEach(b => b.addEventListener('click', () => { g.craft(b.dataset.mk); render(); }));
    el.querySelectorAll('[data-fix]').forEach(b => b.addEventListener('click', () => { g.ui.click(); if (this.repair(+b.dataset.fix, s.kind, s.level)) render(); }));
  }

  // ---------------------------------------------------------------- watchtower
  fearAt(x, z) {
    const S = this.game.structures;
    if (!S) return null;
    for (const s of S.list) if (s.kind === 'watchtower' && !S.broken(s)) { const r = 22 + (s.level - 1) * 8; const d = Math.hypot(x - s.x, z - s.z); if (d < r) return { x: s.x, z: s.z, r }; }
    return null;
  }

  registerStations() {
    const g = this.game, S = g.structures, R = this;
    const open = s => S.openPanel(s);
    S.register('research_desk', {
      cost: { wood: 12, plank: 4, cloth: 2 }, levels: [{ plank: 6, glass: 2, copper: 2 }, { brick: 8, gears: 2, glass: 2 }],
      place: { hw: 0.9, hd: 0.9 }, r: 0.9, range: 2.2,
      geo: lv => STRUCTURE_GEO.research_desk(lv),
      actions: (s, add) => {
        add('studyDesk', t('studyAct', { h: STUDY_H }), { glyph: GLYPH.book, pri: 8, run: () => R.study(s) });
        add('researchOpen', t('researchAct'), { glyph: GLYPH.book, pri: 9, run: () => open(s) });
      },
      info: s => t('deskInfo', { n: s.level, rp: R.rp }),
      panel: s => R.panelHTML(s),
      bind: (s, el, render) => R.bindPanel(s, el, render),
    });
    S.register('workbench', {
      cost: { wood: 10, stone: 4 }, levels: [{ plank: 6, iron: 2 }],
      place: { hw: 1.0, hd: 0.6 }, r: 0.9, range: 2.0,
      geo: lv => STRUCTURE_GEO.workbench(lv),
      actions: (s, add) => add('useBench', t('useStation', { x: t('workbench') }), { glyph: GLYPH.craft || GLYPH.book, pri: 8, run: () => open(s) }),
      info: s => t(s.level >= 2 ? 'benchInfo2' : 'benchInfo'),
      panel: s => R.stationHTML(s),
      bind: (s, el, render) => R.bindStation(s, el, render),
    });
    S.register('forge', {
      need: 'forge', cost: { stone: 16, clay: 6, iron: 2 }, levels: [{ brick: 12, steel: 2 }],
      place: { hw: 1.1, hd: 0.9 }, r: 1.0, range: 2.2,
      geo: lv => STRUCTURE_GEO.forge(lv),
      actions: (s, add) => add('useForge', t('useStation', { x: t('forge') }), { glyph: GLYPH.craft || GLYPH.book, pri: 8, run: () => open(s) }),
      info: () => t('forgeInfo'),
      panel: s => R.stationHTML(s),
      bind: (s, el, render) => R.bindStation(s, el, render),
    });
    S.register('loom', {
      cost: { wood: 8, rope: 4 }, levels: [{ plank: 6, gears: 1 }],
      place: { hw: 0.9, hd: 0.7 }, r: 0.8, range: 2.0,
      geo: lv => STRUCTURE_GEO.loom(lv),
      actions: (s, add) => add('useLoom', t('useStation', { x: t('loom') }), { glyph: GLYPH.craft || GLYPH.book, pri: 8, run: () => open(s) }),
      info: () => t('loomInfo'),
      panel: s => R.stationHTML(s),
      bind: (s, el, render) => R.bindStation(s, el, render),
    });
    S.register('watchtower', {
      need: 'watchtower', cost: { wood: 24, rope: 6, plank: 4 }, levels: [{ plank: 10, iron: 2, glass: 1 }],
      place: { hw: 1.3, hd: 1.3 }, r: 1.3, range: 2.6,
      geo: lv => STRUCTURE_GEO.watchtower(lv),
      info: s => t('towerInfo', { n: 22 + (s.level - 1) * 8 }),
    });
  }
}

addStrings({
  tabResearch: ['Research', '研究'],
  rsIntro: ['Research projects unlock stations, recipes and lasting bonuses. Study at a research desk, analyse curiosities there, or let a settler scholar write notes. A better desk reaches higher tiers.', '研究项目可以解锁工作站、配方和永久加成。在研究台学习、分析奇物，或让定居的学者写笔记。研究台等级越高，能研究的层级越高。'],
  rpPool: ['Research points: {n}', '研究点：{n}'], rpGained: ['+{n} research points', '+{n} 研究点'],
  rsHelp: ['Studying takes time; analysing a curiosity uses it up.', '学习需要时间；分析奇物会消耗它。'],
  studyBtn: ['Study ({h} h, +{n})', '学习（{h} 小时，+{n}）'], studyAct: ['Study ({h} h)', '学习（{h} 小时）'], researchAct: ['Research projects', '研究项目'],
  studied: ['You studied for {h} hours: +{n} research points.', '你学习了 {h} 小时：+{n} 研究点。'],
  analyseTitle: ['Analyse a curiosity', '分析奇物'], analysed: ['You analysed the {x}: +{n} research points.', '你分析了{x}：+{n} 研究点。'],
  rsStart: ['Research ({n} RP)', '研究（{n} 点）'], rsCost: ['{n} RP', '{n} 点'], rsDone: ['Done', '已完成'],
  rsNeedPrev: ['Needs {x}', '需要{x}'], rsNeedDesk: ['Needs desk level {n}', '需要研究台 {n} 级'], rsAtDesk: ['Research at a desk', '在研究台研究'], rsNeedRp: ['Needs {n} RP', '需要 {n} 点'],
  rsComplete: ['Research complete: {x}', '研究完成：{x}'],
  deskInfo: ['Level {n} desk · {rp} research points', '{n} 级研究台 · {rp} 研究点'],
  research_desk: ['Research Desk', '研究台'], d_research_desk: ['Study, analyse curiosities and run research projects. Higher levels reach higher tiers.', '学习、分析奇物并进行研究项目。等级越高能研究的层级越高。'],
  lvl_research_desk_2: ['Tier 2 projects; studying gives more.', '可研究第 2 层项目；学习收获更多。'], lvl_research_desk_3: ['Tier 3 projects; studying gives the most.', '可研究第 3 层项目；学习收获最多。'],
  workbench: ['Workbench', '工作台'], d_workbench: ['Repairs worn tools and armour, and makes the fine fishing rod.', '修理磨损的工具和护甲，并制作精制钓竿。'], lvl_workbench_2: ['Repairs every tier of tool.', '可以修理所有等级的工具。'],
  benchInfo: ['Repairs tools up to iron', '可修理铁及以下的工具'], benchInfo2: ['Repairs every tool', '可修理所有工具'],
  forge: ['Forge', '锻炉'], d_forge: ['A hot forge: smelts without a campfire, repairs any tool and makes iron and ancient weapons.', '高温锻炉：无需篝火即可冶炼，修理任何工具，制作铁制和远古武器。'], lvl_forge_2: ['A bigger hearth (same recipes, looks the part).', '更大的炉膛。'],
  forgeInfo: ['Counts as a fire for smelting', '冶炼时可以代替篝火'],
  loom: ['Loom', '织布机'], d_loom: ['Weaves wool and cotton into cloth, sailcloth and the wool coat.', '把羊毛和棉花织成布、帆布和羊毛大衣。'], lvl_loom_2: ['A sturdier frame.', '更结实的框架。'],
  loomInfo: ['Wool and cloth work', '羊毛和布料加工'],
  watchtower: ['Watchtower', '瞭望塔'], d_watchtower: ['Predators keep well away from the area around it.', '捕食者会远离它周围的区域。'], lvl_watchtower_2: ['Taller: covers a wider area.', '更高：覆盖范围更大。'],
  towerInfo: ['Keeps predators {n} m away', '让捕食者远离 {n} 米'],
  useStation: ['Use the {x}', '使用{x}'], makeHere: ['Make here', '在这里制作'], repairTools: ['Repair', '修理'], nothingWorn: ['Nothing in your backpack needs repairing.', '背包里没有需要修理的东西。'],
  needForge: ['Needs a forge or bench L2', '需要锻炉或 2 级工作台'], repairedX: ['{x} repaired', '{x}已修好'],
  needStation: ['Needs a {x} nearby', '需要附近有{x}'], atStation: ['at a {x}', '在{x}'],
  rf_agriculture: ['Agriculture', '农学'], rf_husbandry: ['Husbandry', '畜牧学'], rf_cuisine: ['Cuisine', '烹饪学'], rf_engineering: ['Engineering', '工程学'], rf_metallurgy: ['Metallurgy', '冶金学'],
  rf_navigation: ['Navigation', '航海学'], rf_medicine: ['Medicine', '医学'], rf_defense: ['Defence', '防御'], rf_archaeology: ['Archaeology', '考古学'],
  rs_crop_rotation: ['Crop Rotation', '轮作'], rsd_crop_rotation: ['Replanting the same family no longer drains the soil extra.', '同科作物连作不再额外消耗地力。'],
  rs_hybrid_seeds: ['Hybrid Seeds', '杂交种子'], rsd_hybrid_seeds: ['Golden seeds from cross-pollination are 2½× as likely.', '异花授粉得到金色种子的几率提高到 2.5 倍。'],
  rs_agronomy: ['Agronomy', '农艺学'], rsd_agronomy: ['All crops grow 15% faster.', '所有作物生长快 15%。'],
  rs_better_feed: ['Better Feed', '改良饲料'], rsd_better_feed: ['Feed fills the trough 50% further.', '饲料填充量 +50%。'],
  rs_selective_breeding: ['Selective Breeding', '选育'], rsd_selective_breeding: ['Animals breed 50% more often.', '动物繁殖几率 +50%。'],
  rs_veterinary: ['Veterinary Care', '兽医护理'], rsd_veterinary: ['Animals fall ill 60% less often.', '动物生病几率降低 60%。'],
  rs_salt_curing: ['Salt Curing', '盐腌'], rsd_salt_curing: ['All food spoils 25% slower.', '所有食物变质慢 25%。'],
  rs_spices: ['Spices', '香料'], rsd_spices: ['Food buffs last 25% longer.', '食物增益持续时间 +25%。'],
  rs_master_kitchen: ['Master Kitchen', '大厨房'], rsd_master_kitchen: ['20% chance of an extra portion when cooking.', '烹饪时 20% 几率多做一份。'],
  rs_reinforced: ['Reinforced Building', '加固建筑'], rsd_reinforced: ['Hurricanes do half as much damage to buildings.', '飓风对建筑的破坏减半。'],
  rs_efficient_tools: ['Efficient Tools', '高效工具'], rsd_efficient_tools: ['Tools wear out 20% slower.', '工具磨损慢 20%。'],
  rs_automation: ['Automation', '自动化'], rsd_automation: ['Settlers work 20% harder.', '定居者工作效率 +20%。'],
  rs_forge: ['The Forge', '锻炉'], rsd_forge: ['Unlocks the Forge: smelting without a campfire, repairs of any tool, iron and ancient weapons.', '解锁锻炉：无需篝火冶炼、修理任何工具、制作铁制和远古武器。'],
  rs_steelworks: ['Steelworks', '炼钢'], rsd_steelworks: ['A forge recipe that makes two steel ingots at once.', '锻炉配方：一次炼出两块钢锭。'],
  rs_tempering: ['Tempering', '淬火'], rsd_tempering: ['Weapons hit 20% harder.', '武器伤害 +20%。'],
  rs_star_charts: ['Star Charts', '星图'], rsd_star_charts: ['Voyages are 15% shorter.', '航行时间缩短 15%。'],
  rs_hull_plating: ['Hull Plating', '船体包板'], rsd_hull_plating: ['Your boat takes 40% less damage.', '船受到的伤害减少 40%。'],
  rs_storm_rigging: ['Storm Rigging', '风暴索具'], rsd_storm_rigging: ['Sail in weather one step rougher than your boat allows.', '可以在比船只允许更恶劣一级的天气中航行。'],
  rs_herbalism: ['Herbalism', '草药学'], rsd_herbalism: ['Natural healing is 30% faster.', '自然恢复快 30%。'],
  rs_field_medicine: ['Field Medicine', '野战医疗'], rsd_field_medicine: ['Bandages, salves and medicine heal ½ heart more.', '绷带、药膏和药品多恢复 ½ 颗心。'],
  rs_anatomy: ['Anatomy', '解剖学'], rsd_anatomy: ['+½ heart of maximum health.', '生命上限 +½ 颗心。'],
  rs_watchtower: ['Watchtower', '瞭望塔'], rsd_watchtower: ['Unlocks the Watchtower, which keeps predators away from a wide area.', '解锁瞭望塔，让捕食者远离大片区域。'],
  rs_armour_smithing: ['Armour Smithing', '护甲锻造'], rsd_armour_smithing: ['Armour blocks an extra 0.1 heart of every hit.', '护甲每次多抵挡 0.1 颗心。'],
  rs_tactics: ['Tactics', '战术'], rsd_tactics: ['Take 15% less damage.', '受到的伤害减少 15%。'],
  rs_ancient_script: ['Ancient Script', '古文字'], rsd_ancient_script: ['Analysing curiosities gives 50% more research points.', '分析奇物获得的研究点 +50%。'],
  rs_relic_lore: ['Relic Lore', '遗物学'], rsd_relic_lore: ['25% chance of extra loot on the seabed.', '海底收集时 25% 几率额外获得战利品。'],
  rs_relic_smithing: ['Relic Smithing', '遗物锻造'], rsd_relic_smithing: ['Forge ancient tools, blades and armour from relics.', '用遗物锻造远古工具、刀剑和铠甲。'],
  extraFind: ['A little extra: {x}', '额外收获：{x}'],
});
