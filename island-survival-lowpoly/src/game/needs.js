// Survival needs beyond hunger, tuned to be forgiving: thirst, body
// temperature, wetness, stamina and tiredness, ailments (food poisoning and
// venom, bleeding wounds that can turn into an infection), food buffs, sleep
// quality and food spoilage. Everything has a clear HUD hint and a cure.
import { STRUCTURE_GEO } from '../models/structures.js';
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { GLYPH } from '../ui/icons.js';
import { clamp } from '../core/math.js';

const THIRST_MAX = 10;
const THIRST_SEC = 150;           // one drop every 150 s (7.5 game hours) in mild weather: ~3 days from full
const THIRST_HURT_SEC = 8;        // at zero: −¼ heart every 8 s
const DAY_SEC = 24 * 20;          // one game day in seconds
const BUFF_SEC = 240;             // food buffs last 4 minutes (12 game hours)
// ambient temperature of each place (−3 freezing … +3 scorching)
const CLIMATE = { home: 0, city: 0, jungle: 0.6, swamp: 0.3, desert: 2.2, frozen: -2.4, volcanic: 1.6, ancient: 0 };
export const BUFFS = {
  warm: { glyph: 'thermo', col: '#ffb070' }, cool: { glyph: 'drop', col: '#9fe0ff' }, swift: { glyph: 'bolt', col: '#ffe070' },
  strong: { glyph: 'sword', col: '#ff9a7a' }, diver: { glyph: 'dive', col: '#7ad8ff' }, rested: { glyph: 'star', col: '#c8b8ff' },
  hero: { glyph: 'star', col: '#ffd34a' },
};
const dropSVG = f => `<svg viewBox="0 0 24 24"><defs><clipPath id="dc${Math.round(f * 100)}"><rect x="0" y="${24 - 24 * f}" width="24" height="24"/></clipPath></defs><path d="M12 2C9 7 5 10.5 5 14.5a7 7 0 0014 0C19 10.5 15 7 12 2z" fill="rgba(20,40,60,.55)" stroke="rgba(255,255,255,.5)" stroke-width="1"/><path clip-path="url(#dc${Math.round(f * 100)})" d="M12 2C9 7 5 10.5 5 14.5a7 7 0 0014 0C19 10.5 15 7 12 2z" fill="#4ab8ff"/></svg>`;

export class Needs {
  constructor(game) {
    this.game = game;
    this.name = 'needs';
    this.key = 'need';
    this.reset();
    if (game.structures) this.registerWater(game.structures);
  }
  // a well (endless clean water) and a rain barrel (fills when it rains)
  registerWater(S) {
    const g = this.game, N = this;
    const drinkAct = (add, s, src) => {
      add('drinkSt', t('drinkWater'), { glyph: GLYPH.drop, pri: 6, off: this.thirst >= THIRST_MAX - 0.2 || (src && s.data.w < 1), offMsg: src && s.data.w < 1 ? 'barrelEmpty' : 'notThirsty', run: () => { g.player.anim.play('gather'); if (src) s.data.w -= 1; this.drink(4); g.toast('drank', null, 'good'); } });
      const n = src ? Math.floor(s.data.w) : 99;
      if (g.inv.room('water') > 0 && n > 0) add('fillSt', t('fillBottles'), { img: '', glyph: GLYPH.drop, pri: 5, run: () => {
        g.player.anim.play('gather');
        const k = Math.min(src ? n : 3, g.inv.room('water'));
        g.give('water', k); if (src) s.data.w -= k;
      } });
    };
    S.register('well', {
      sys: 'needs', cost: { stone: 14, wood: 4, rope: 2 }, levels: [],
      place: { hw: 0.9, hd: 0.9 }, r: 0.85, round: true, range: 1.9,
      geo: lv => STRUCTURE_GEO.well(lv),
      actions: (s, add) => drinkAct(add, s, false),
      info: () => t('wellInfo'),
    });
    S.register('rain_collector', {
      sys: 'needs', cost: { wood: 6, cloth: 2 }, levels: [{ plank: 4, iron: 1 }],
      place: { hw: 0.75, hd: 0.75 }, r: 0.45, round: true, range: 2.0,
      geo: lv => STRUCTURE_GEO.rain_collector(lv),
      init: s => { s.data.w = 0; },
      actions: (s, add) => drinkAct(add, s, true),
      update: (s, dt) => { if (g.weather && g.weather.raining()) s.data.w = Math.min(N.barrelCap(s), s.data.w + dt / 20 * (g.weather.stormy() ? 2 : 1)); },
      onDay: (s, day, away) => { if (away) s.data.w = Math.min(N.barrelCap(s), s.data.w + 2); },
      info: s => t('barrelInfo', { n: Math.floor(s.data.w), m: N.barrelCap(s) }),
    });
  }
  barrelCap(s) { return s.level >= 2 ? 12 : 6; }
  reset() {
    this.thirst = THIRST_MAX;
    this.temp = 0;          // felt temperature (smoothed)
    this.wet = 0;           // 0..100
    this.stamina = 100;
    this.awake = 0;         // game hours since the last sleep
    this.ail = {};          // poison / bleed / infection → seconds left (infection: until cured)
    this.buffs = {};        // id → seconds left
    this.tT = 0; this.hurtT = 0; this.spoilT = 0;
  }
  newGame() { this.reset(); }
  serialize() { return { th: +this.thirst.toFixed(2), wet: Math.round(this.wet), st: Math.round(this.stamina), aw: +this.awake.toFixed(1), ail: this.ail, buffs: this.buffs }; }
  restore(d) {
    this.reset();
    if (!d) return;
    this.thirst = d.th ?? THIRST_MAX; this.wet = d.wet || 0; this.stamina = d.st ?? 100; this.awake = d.aw || 0;
    this.ail = d.ail || {}; this.buffs = d.buffs || {};
  }

  // ---------------------------------------------------------------- queries
  buff(id) { return (this.buffs[id] || 0) > 0 || (id !== 'hero' && (this.buffs.hero || 0) > 0); }
  addBuff(id, sec = BUFF_SEC) {
    if (!BUFFS[id]) return;
    const extra = this.game.skills && this.game.skills.buffMul ? this.game.skills.buffMul() : 1;
    this.buffs[id] = Math.max(this.buffs[id] || 0, sec * extra);
    this.game.toast('buffGot', { x: t('buff_' + id) }, 'good');
    this.game.ui.dirty = true;
  }
  ambient() {
    const g = this.game, sky = g.world.sky;
    let a = CLIMATE[g.world.loc] ?? 0;
    a -= sky.state.night * (g.world.loc === 'frozen' ? 1.4 : g.world.loc === 'desert' ? 1.8 : 0.7);
    if (g.weather) a += g.weather.tempMod();
    return a;
  }
  // what the player actually feels: shelter, fire, clothes, buffs, wetness
  felt() {
    const g = this.game, P = g.player.pos;
    let a = this.ambient();
    const cold = a < 0;
    if (g.isPlayerInHouse()) a = a * 0.4 + (cold ? 1 : 0);
    if (g.nearestBurningFire(P.x, P.z, 5)) a += 2.4;
    if (this.wet > 50) a -= 1;
    if (g.inv.count('wool_coat') && a < 0) a = Math.min(0, a + 3.4);
    else if (g.inv.count('warm_coat') && a < 0) a = Math.min(0, a + 2.2);
    if (g.inv.count('sun_hat') && a > 0) a = Math.max(0, a - 1.6);
    if (this.buff('warm') && a < 0) a = Math.min(0, a + 1.8);
    if (this.buff('cool') && a > 0) a = Math.max(0, a - 1.8);
    if (g.player.swimming && a > 0) a -= 1;
    return a;
  }
  tempState() { const v = this.temp; return v <= -2 ? 'freezing' : v <= -1 ? 'cold' : v >= 2 ? 'hot' : v >= 1 ? 'warm' : 'ok'; }
  tired() { return this.awake > 40; }
  maxStamina() { return this.tired() ? 60 : 100; }
  // movement speed: exhaustion, freezing, swift buff
  moveMul() {
    const P = this.game.player;
    let m = 1;
    if (this.stamina <= 0.5 && P.speed > 3.4) m *= 0.62;
    if (this.tempState() === 'freezing') m *= 0.88;
    if (this.buff('swift')) m *= 1.15;
    return m;
  }
  attackMul() { return this.buff('strong') ? 1.5 : 1; }
  chopMul() { return this.buff('strong') ? 1.5 : 1; }
  regenBlocked() { return this.ail.infection != null; }

  // ---------------------------------------------------------------- tick
  update(dt) {
    const g = this.game, p = g.player;
    // spoilage runs whenever the world runs
    this.spoilT -= dt;
    if (this.spoilT <= 0) { this.spoil(2 - this.spoilT); this.spoilT = 2; }
    if (g.state !== 'playing' || p.state === 'dead' || p.state === 'sleep') return;
    const sky = g.world.sky;
    this.awake += dt / 20;
    // buffs wear off
    for (const k of Object.keys(this.buffs)) { this.buffs[k] -= dt; if (this.buffs[k] <= 0) { delete this.buffs[k]; g.ui.dirty = true; } }
    // temperature
    const target = this.felt();
    this.temp += (target - this.temp) * Math.min(1, dt * 0.08);
    const ts = this.tempState();
    if (ts !== this.lastTs) { if (ts === 'freezing' || ts === 'hot') g.toast('temp_' + ts, null, 'bad'); this.lastTs = ts; g.ui.dirty = true; }
    // thirst: heat makes you thirsty
    const heat = ts === 'hot' ? 1.8 : ts === 'warm' ? 1.3 : 1;
    if (p.state === 'play' || p.state === 'boat') this.thirst = Math.max(0, this.thirst - dt / THIRST_SEC * heat * (g.diffMul ? g.diffMul('needs') : 1) * g.modMul('thirst'));
    // wetness
    if (p.swimming) this.wet = 100;
    else {
      const raining = g.weather && g.weather.raining() && !g.isPlayerInHouse();
      if (raining && !g.inv.count('rain_cloak')) this.wet = Math.min(100, this.wet + dt * (g.inv.count('wool_coat') ? 3 : 6));
      else this.wet = Math.max(0, this.wet - dt * (g.nearestBurningFire(p.pos.x, p.pos.z, 5) ? 8 : sky.state.night > 0.5 ? 1 : 2.5));
    }
    // stamina: sprinting and fast swimming tire you, resting restores
    const sprint = p.speed > 4.6 && (p.state === 'play');
    if (sprint) this.stamina = Math.max(0, this.stamina - dt * (p.swimming ? 9 : 7));
    else this.stamina = Math.min(this.maxStamina(), this.stamina + dt * (this.buff('rested') ? 22 : 14));
    if (this.stamina === 0 && !this.exhaustedMsg) { this.exhaustedMsg = true; g.toast('exhausted', null, 'bad'); }
    if (this.stamina > 30) this.exhaustedMsg = false;
    if (this.tired() && !this.tiredMsg) { this.tiredMsg = true; g.toast('tiredMsg', null, 'bad'); }
    // ailments
    for (const k of ['poison', 'bleed']) if (this.ail[k] != null) {
      this.ail[k] -= dt;
      if (this.ail[k] <= 0) {
        delete this.ail[k];
        // an untreated wound can get infected
        if (k === 'bleed' && Math.random() < 0.35) { this.ail.infection = 1; g.toast('infected', null, 'bad'); }
        g.ui.dirty = true;
      }
    }
    // harm over time — always gentle, never below half a heart from needs alone
    this.hurtT += dt;
    const every = this.thirst <= 0 ? THIRST_HURT_SEC : (ts === 'freezing' || this.ail.poison != null || this.ail.bleed != null) ? 8 : (ts === 'hot' && this.thirst < 2) ? 10 : 0;
    if (every && this.hurtT >= every) {
      this.hurtT = 0;
      const src = this.thirst <= 0 ? 'thirst' : ts === 'freezing' ? 'cold' : this.ail.poison != null ? 'poison' : this.ail.bleed != null ? 'bleed' : 'heat';
      if (g.stats.hp > 0.5 || src === 'thirst') g.damagePlayer(0.25, src);
    } else if (!every) this.hurtT = 0;
    if (this.thirst <= 2 && !this.thirstMsg) { this.thirstMsg = true; g.toast('thirsty', null, 'bad'); }
    if (this.thirst > 4) this.thirstMsg = false;
  }
  // food rots: raw food first; salt in the same container keeps meat and fish
  spoil(sec) {
    const g = this.game, days = sec / DAY_SEC * g.modMul('spoil');
    const tick = (slots) => {
      const salted = slots.some(s => s && s.id === 'salt');
      let changed = false;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s) continue;
        const def = ITEMS[s.id];
        if (!def || !def.spoil) continue;
        if (salted && /meat|fish/.test(s.id)) continue;
        s.age = (s.age || 0) + days;
        if (s.age >= def.spoil) { slots[i] = { id: 'spoiled', count: s.count }; changed = true; }
      }
      return changed;
    };
    if (tick(g.inv.slots)) { g.inv.changed(); g.toast('foodSpoiled', null, 'bad'); }
    for (const c of g.chests || []) if (c.slots) tick(c.slots);
  }

  // ---------------------------------------------------------------- hooks
  onEat(id, food) {
    const g = this.game;
    if (food.thirst) { this.thirst = Math.min(THIRST_MAX, this.thirst + food.thirst); g.ui.floatText(`+${food.thirst}💧`, g.player.pos.x - 0.3, g.player.pos.y + 2.0, g.player.pos.z, '#8ad8ff'); }
    if (food.stamina) this.stamina = Math.min(this.maxStamina(), this.stamina + food.stamina);
    if (food.buff) this.addBuff(food.buff);
    if (food.cure) for (const c of food.cure) if (this.ail[c] != null) { delete this.ail[c]; g.toast('cured_' + c, null, 'good'); }
    if (id === 'salve' && this.ail.bleed != null) { delete this.ail.bleed; g.toast('cured_bleed', null, 'good'); }
    // bad food
    if ((id === 'raw_meat' && Math.random() < 0.3) || id === 'mushroom' && Math.random() < 0.12) this.poison(40);
    g.ui.dirty = true;
  }
  poison(sec) { const g = this.game; if (this.ail.poison == null) g.toast('poisoned', null, 'bad'); this.ail.poison = Math.max(this.ail.poison || 0, sec); g.ui.dirty = true; }
  bleed(sec) { const g = this.game; if (this.ail.bleed == null) g.toast('bleeding', null, 'bad'); this.ail.bleed = Math.max(this.ail.bleed || 0, sec); g.ui.dirty = true; }
  onHurt(amount, src) {
    // hard hits can open a wound; venomous creatures poison
    if (src && src.venom) this.poison(src.venom);
    if (amount >= 0.5 && src && typeof src === 'object' && Math.random() < 0.25) this.bleed(45);
    return amount;
  }
  cureAll() { this.ail = {}; this.game.ui.dirty = true; }
  drink(n = 3) { this.thirst = Math.min(THIRST_MAX, this.thirst + n); this.game.audio.play('splash'); this.game.ui.dirty = true; }
  onSlept(where) {
    const g = this.game;
    this.awake = 0;
    this.stamina = 100;
    this.wet = 0;
    // sleep quality: a good bed and a warm room give the Rested buff
    const good = where === 'inn' || (where === 'house' && g.house && g.house.level >= 2) || where === 'hut';
    if (good) this.addBuff('rested', 300);
    this.thirst = Math.max(1, this.thirst - 1.5);
    if (this.ail.infection != null && good && Math.random() < 0.3) { delete this.ail.infection; g.toast('cured_infection', null, 'good'); }
  }
  onRespawn() { this.thirst = Math.max(this.thirst, 6); this.temp = 0; this.wet = 0; this.stamina = 100; this.ail = {}; }
  onTimeSkip(h) { this.thirst = Math.max(1, this.thirst - h / 6); this.awake = Math.max(0, this.awake - h * 0.5); }

  // drinking from springs, wells and rain barrels is offered by them; here: fresh water sources in the world
  actions(add, P, mode) {
    if (mode !== 'land') return;
    const g = this.game;
    const sp = (g.world.springs || []).find(s => Math.hypot(s.x - P.x, s.z - P.z) < (s.r || 2) + 1.4);
    if (sp) {
      add('drink', t('drinkWater'), { glyph: GLYPH.drop, pri: 3, off: this.thirst >= THIRST_MAX - 0.2, offMsg: 'notThirsty', run: () => { g.player.anim.play('gather'); this.drink(4); g.toast('drank', null, 'good'); } });
      if (g.inv.room('water') > 0) add('fillWater', t('fillBottle'), { img: '', glyph: GLYPH.drop, pri: 1, run: () => { g.player.anim.play('gather'); g.give('water', 1); } });
    }
  }

  // ---------------------------------------------------------------- HUD
  hudChips() {
    let h = '<div class="drops">';
    for (let i = 0; i < THIRST_MAX; i++) h += `<div class="drop">${dropSVG(clamp(this.thirst - i, 0, 1))}</div>`;
    h += '</div>';
    const ts = this.tempState();
    if (ts !== 'ok') h += `<span class="chip ${ts === 'freezing' || ts === 'hot' ? 'warn' : ''}">${GLYPH.thermo}${t('temp_' + ts)}</span>`;
    if (this.wet > 40) h += `<span class="chip">${GLYPH.drop}${t('wetChip')}</span>`;
    if (this.stamina < this.maxStamina() - 1) h += `<span class="chip ${this.stamina < 15 ? 'warn' : ''}">${GLYPH.bolt}${Math.round(this.stamina)}%</span>`;
    if (this.tired()) h += `<span class="chip warn">${GLYPH.bed}${t('tiredChip')}</span>`;
    for (const k of Object.keys(this.ail)) h += `<span class="chip warn">${GLYPH.flask}${t('ail_' + k)}</span>`;
    for (const k of Object.keys(this.buffs)) h += `<span class="chip good" style="color:${BUFFS[k].col}">${GLYPH[BUFFS[k].glyph]}${t('buff_' + k)} ${Math.ceil(this.buffs[k] / 60)}′</span>`;
    return h;
  }
}

addStrings({
  thirsty: ['You are very thirsty. Drink water or eat a coconut.', '你非常口渴。喝水或吃椰子。'], notThirsty: ['You are not thirsty.', '你不渴。'],
  drinkWater: ['Drink', '喝水'], fillBottle: ['Fill a water bottle', '装一瓶水'], drank: ['Fresh water. Much better.', '清凉的淡水，舒服多了。'],
  temp_freezing: ['Freezing', '冻僵了'], temp_cold: ['Cold', '寒冷'], temp_warm: ['Warm', '温暖'], temp_hot: ['Overheating', '过热'], temp_ok: ['Comfortable', '舒适'],
  wetChip: ['Wet', '湿透'], tiredChip: ['Tired', '疲惫'], exhausted: ['Out of breath — slow down.', '上气不接下气——慢一点。'],
  tiredMsg: ['You are tired. Sleep to recover your stamina.', '你累了。睡一觉恢复体力。'],
  ail_poison: ['Poisoned', '中毒'], ail_bleed: ['Bleeding', '流血'], ail_infection: ['Infected', '感染'],
  poisoned: ['You feel sick… food poisoning! An antidote helps.', '你感到恶心……食物中毒！解毒剂有用。'],
  bleeding: ['You are bleeding! Use a bandage or salve.', '你在流血！用绷带或药膏。'],
  infected: ['The wound got infected. Medicine or a doctor will help.', '伤口感染了。药或医生能治好。'],
  cured_poison: ['The poison is gone.', '毒解了。'], cured_bleed: ['The bleeding stops.', '血止住了。'], cured_infection: ['The infection clears up.', '感染好了。'],
  foodSpoiled: ['Some of your food has spoiled.', '有些食物腐烂了。'], buffGot: ['Buff: {x}', '增益：{x}'],
  well: ['Well', '水井'], d_well: ['Endless clean water: drink and fill bottles.', '源源不断的清水：可以喝水、装瓶。'], wellInfo: ['Clean water, always.', '永远有干净的水。'],
  rain_collector: ['Rain Barrel', '集雨桶'], d_rain_collector: ['Collects rain water. Fills faster in storms.', '收集雨水。暴风雨时装得更快。'], lvl_rain_collector_2: ['Bigger barrel: holds 12.', '更大的桶：能装 12 份。'],
  barrelInfo: ['Water {n}/{m}', '水 {n}/{m}'], barrelEmpty: ['The barrel is empty. Wait for rain.', '桶是空的。等下雨吧。'], fillBottles: ['Fill water bottles', '装满水瓶'],
  buff_warm: ['Warm', '暖身'], buff_cool: ['Cool', '清凉'], buff_swift: ['Swift', '迅捷'], buff_strong: ['Strong', '强壮'], buff_diver: ['Diver', '潜水员'], buff_rested: ['Rested', '精神饱满'], buff_hero: ['Hero', '英雄'],
  temp_freezingMsg: ['', ''],
});
