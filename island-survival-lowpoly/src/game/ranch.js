// Ranching. Livestock (chickens, goats, sheep, cows) is bought in crates from
// Tomás at the Port Haven market and let into an animal pen on your island.
// The pen's trough is filled with feed (hay, grain, vegetables); each animal
// eats every morning. Fed, petted animals are happy; happy adults produce
// (eggs, milk, wool) and pairs breed when there is room. Hungry or unhappy
// animals can fall ill — treat them with herbs or medicine. Animals can be
// crated again to move them or sell them in the city. Everything carries on
// while you are away, so a full trough keeps the ranch running.
import * as THREE from 'three';
import { STRUCTURE_GEO } from '../models/structures.js';
import { goatModel, sheepModel, cowModel, chickenModel } from '../models/animals.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH, iconSource } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

export const LIVESTOCK = {
  chicken: { crate: 'chicken_crate', eat: 0.5, prod: 'egg', every: 1, n: 1, model: chickenModel, speed: 0.8, gait: 9, icon: [0.9, 0.5, 1.5] },
  goat: { crate: 'goat_crate', eat: 1, prod: 'milk', every: 1, n: 1, model: goatModel, speed: 0.6, gait: 2.8, icon: [1, 0.8, 1.6] },
  sheep: { crate: 'sheep_crate', eat: 1, prod: 'wool', every: 2, n: 2, model: sheepModel, speed: 0.5, gait: 2.8, icon: [1, 0.8, 1.6] },
  cow: { crate: 'cow_crate', eat: 2, prod: 'milk', every: 1, n: 2, model: cowModel, speed: 0.45, gait: 2.2, icon: [1.2, 0.9, 2.4] },
};
const CRATE_KIND = {}; for (const [k, L] of Object.entries(LIVESTOCK)) CRATE_KIND[L.crate] = k;
export const FEED = { hay: 1, wheat: 1, corn: 1, rice: 1, carrot: 0.5, potato: 0.5, pumpkin: 2 };
const NAMES = ['Bella', 'Pip', 'Daisy', 'Clover', 'Mango', 'Biscuit', 'Peaches', 'Nutmeg', 'Pebble', 'Maple', 'Ziggy', 'Rosie', 'Hazel', 'Cocoa', 'Tofu', 'Olive', 'Pepper', 'Juniper', 'Sunny', 'Willow'];
const penR = lv => 3 + (lv - 1) * 0.8;
const ADULT = 3;

export class Ranch {
  constructor(game) {
    this.game = game;
    this.name = 'ranch';
    this.key = 'ranch';
    this.born = 0;
    for (const [k, L] of Object.entries(LIVESTOCK)) iconSource(L.crate, () => { const m = L.model(); return m.root; }, L.icon, 0.7);
    this.register();
  }
  serialize() { return { born: this.born }; }
  restore(d) { this.born = (d && d.born) || 0; }
  newGame() { this.born = 0; }

  cap(s) { return 4 + (s.level - 1) * 2; }
  feedCap(s) { return s.level >= 3 ? 40 : 20; }
  newAnimal(kind, age = ADULT, taken = []) {
    const free = NAMES.filter(n => !taken.includes(n));
    const pool = free.length ? free : NAMES;
    return { k: kind, name: pool[Math.floor(Math.random() * pool.length)], age, hap: 70, hp: 100, t: 0, sick: false, pet: false, fed: true };
  }
  status(a) {
    if (a.sick) return t('stSick');
    if (!a.fed) return t('stHungry');
    if (a.age < ADULT) return t('stBaby', { n: ADULT - a.age });
    return a.hap >= 80 ? t('stHappy') : a.hap >= 50 ? t('stContent') : t('stSad');
  }
  readyText(s) { const r = s.data.ready || {}; return Object.entries(r).filter(([, n]) => n > 0).map(([id, n]) => `${t(id)} ×${n}`).join(', '); }

  // ---------------------------------------------------------------- daily life
  day(s, away) {
    const g = this.game, d = s.data;
    const stormy = g.weather && g.weather.stormy && g.weather.stormy();
    for (const a of [...d.animals]) {
      const L = LIVESTOCK[a.k];
      a.age++;
      a.fed = d.feed >= L.eat;
      if (a.fed) { d.feed = Math.round((d.feed - L.eat) * 100) / 100; a.hap = Math.min(100, a.hap + 6 + (s.level >= 3 ? 4 : 0)); if (!a.sick) a.hp = Math.min(100, a.hp + 10); }
      else { a.hap = Math.max(0, a.hap - 20); a.hp = Math.max(0, a.hp - 8); }
      if (a.pet) a.hap = Math.min(100, a.hap + 8);
      if (a.fed) a.hap = Math.min(100, a.hap + g.modAdd('happy'));
      a.pet = false;
      if (!a.sick && (Math.random() < ((a.hap < 40 ? 0.2 : 0.02) + (stormy ? 0.03 : 0)) * g.modMul('sick'))) a.sick = true;
      if (a.sick) a.hp = Math.max(0, a.hp - 12);
      if (a.hp <= 0) { d.animals.splice(d.animals.indexOf(a), 1); if (!away) g.toast('animalDied', { x: a.name }, 'bad'); else d.lost = (d.lost || 0) + 1; continue; }
      if (a.age >= ADULT && a.fed && !a.sick) {
        a.t++;
        if (a.t >= L.every) {
          a.t = 0;
          const n = L.n + (a.hap >= 85 ? 1 : 0) + (Math.random() < g.modAdd('produceExtra') ? 1 : 0);
          d.ready[L.prod] = Math.min((d.ready[L.prod] || 0) + n, 12);
        }
      }
    }
    // breeding: two happy healthy adults of a kind and a free spot
    for (const k of Object.keys(LIVESTOCK)) {
      if (d.animals.length >= this.cap(s)) break;
      const pair = d.animals.filter(a => a.k === k && a.age >= ADULT && a.hap >= 70 && !a.sick);
      if (pair.length >= 2 && Math.random() < 0.3 * g.modMul('breed')) {
        const b = this.newAnimal(k, 0, d.animals.map(a => a.name)); b.hap = 80;
        d.animals.push(b);
        this.born++;
        g.emit('breed', k);
        if (!away) g.toast('animalBorn', { x: t('baby_' + k), n: b.name }, 'good');
      }
    }
  }

  // ---------------------------------------------------------------- player actions
  addFeed(s, id, all = true) {
    const g = this.game, d = s.data;
    const room = this.feedCap(s) - d.feed;
    if (room < FEED[id] - 0.01) { g.toast('troughFull'); return 0; }
    const n = Math.min(g.inv.count(id), Math.floor(room / FEED[id] + 0.001), all ? 99 : 1);
    if (n <= 0) return 0;
    g.inv.remove(id, n);
    d.feed = Math.min(this.feedCap(s), Math.round((d.feed + n * FEED[id] * g.modMul('feed')) * 100) / 100);
    g.audio.play('dig');
    return n;
  }
  fillTrough(s) {
    const g = this.game;
    let added = 0;
    for (const id of ['hay', 'wheat', 'corn', 'rice']) added += this.addFeed(s, id);
    if (added) { g.toast('troughFilled', { n: Math.floor(s.data.feed), m: this.feedCap(s) }, 'good'); if (!g.player.anim.busy) g.player.anim.play('feed'); }
  }
  collect(s) {
    const g = this.game, d = s.data, at = { x: s.x, y: s.y + 1, z: s.z };
    let any = 0;
    for (const [id, n] of Object.entries(d.ready)) if (n > 0) { g.give(id, n, at); g.emit('harvest', id, n); any += n; d.ready[id] = 0; }
    if (any) { g.audio.play('pickup'); if (!g.player.anim.busy) g.player.anim.play('gather'); }
  }
  pet(s) {
    const g = this.game;
    for (const a of s.data.animals) if (!a.pet) { a.pet = true; a.hap = Math.min(100, a.hap + 4); }
    g.toast('pettedAll', null, 'good');
    if (!g.player.anim.busy) g.player.anim.play('feed');
    for (const v of s.views || []) v.hop = 0.6;
  }
  treat(s, a) {
    const g = this.game;
    const med = ['medicine', 'herb', 'salve'].find(id => g.inv.count(id) > 0);
    if (!med) { g.toast('needHerbs', null, 'bad'); return false; }
    g.inv.remove(med, 1);
    a.sick = false; a.hp = Math.min(100, a.hp + (med === 'medicine' ? 60 : 30)); a.hap = Math.min(100, a.hap + 10);
    g.toast('animalTreated', { x: a.name }, 'good');
    return true;
  }
  letIn(s, crateId) {
    const g = this.game, k = CRATE_KIND[crateId];
    if (!k) return false;
    if (s.data.animals.length >= this.cap(s)) { g.toast('penFull', { n: this.cap(s) }, 'bad'); return false; }
    if (g.inv.count(crateId) < 1) return false;
    g.inv.remove(crateId, 1);
    const a = this.newAnimal(k, ADULT, s.data.animals.map(a => a.name));
    s.data.animals.push(a);
    this.sync(s);
    g.audio.play(k === 'goat' ? 'goat' : 'chirp');
    g.toast('animalArrived', { x: t('an_' + k), n: a.name }, 'good');
    g.emit('livestock', k);
    return true;
  }
  crate(s, a) {
    const g = this.game, L = LIVESTOCK[a.k];
    if (a.age < ADULT) { g.toast('tooYoung', null, 'bad'); return; }
    if (g.inv.add(L.crate, 1) > 0) { g.toast('backpackFull', null, 'bad'); return; }
    s.data.animals.splice(s.data.animals.indexOf(a), 1);
    this.sync(s);
    g.toast('crated', { x: a.name });
  }

  // ---------------------------------------------------------------- visuals
  // animal models live in the pen's group; local coordinates inside the fence
  toWorld(s, lx, lz) { const c = Math.cos(s.ry), sn = Math.sin(s.ry); return [s.x + lx * c + lz * sn, s.z - lx * sn + lz * c]; }
  sync(s) {
    if (!s.root) return;
    s.views = s.views || [];
    const want = s.data.animals;
    for (const v of [...s.views]) if (!want.includes(v.a)) { v.m.root.removeFromParent(); v.m.root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); s.views.splice(s.views.indexOf(v), 1); }
    for (const a of want) {
      let v = s.views.find(v => v.a === a);
      if (!v) {
        const m = LIVESTOCK[a.k].model();
        const R = penR(s.level) - 0.9, ang = Math.random() * Math.PI * 2, r = Math.random() * R;
        v = { a, m, x: Math.cos(ang) * r, z: Math.sin(ang) * r * 0.7 + 0.4, tx: 0, tz: 0, wait: Math.random() * 3, ph: Math.random() * 6, yaw: Math.random() * 6, hop: 0 };
        v.tx = v.x; v.tz = v.z;
        m.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
        s.root.add(m.root);
        s.views.push(v);
      }
      v.m.root.scale.setScalar(a.age < ADULT ? 0.6 : 1);
    }
  }
  animate(s, dt) {
    if (!s.views || !s.views.length) return;
    const P = this.game.player.pos;
    if (Math.hypot(P.x - s.x, P.z - s.z) > 70) return;
    const R = penR(s.level) - 0.9, sh = s.level >= 1 ? [R - 0.5, -0.6] : null;
    for (const v of s.views) {
      const L = LIVESTOCK[v.a.k], m = v.m;
      const slow = v.a.sick ? 0.4 : 1;
      let sp = 0;
      if (v.wait > 0) v.wait -= dt;
      else {
        const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz);
        if (d < 0.1) {
          v.wait = 2 + Math.random() * 5;
          // pick a new spot inside the fence (away from the shelter)
          for (let i = 0; i < 6; i++) {
            const ang = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
            const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
            if (sh && Math.abs(x - sh[0]) < 1.3 && Math.abs(z - sh[1]) < 1.1) continue;
            v.tx = x; v.tz = z; break;
          }
        } else {
          sp = L.speed * slow;
          const st = Math.min(d, sp * dt);
          v.x += dx / d * st; v.z += dz / d * st;
          const want = Math.atan2(dx, dz);
          let dy = want - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          v.yaw += dy * Math.min(1, dt * 5);
        }
      }
      const [wx, wz] = this.toWorld(s, v.x, v.z);
      const y = this.game.world.getHeight(wx, wz) - s.y;
      m.root.position.set(v.x, y, v.z);
      m.root.rotation.y = v.yaw;
      v.ph += dt * (sp > 0 ? L.gait * Math.max(0.6, sp) : 0);
      const sw = sp > 0 ? Math.sin(v.ph) * 0.5 : 0;
      const [FL, FR, BL, BR] = m.legs;
      FL.rotation.x = BR.rotation.x = sw; FR.rotation.x = BL.rotation.x = -sw;
      let by = m.baseY + Math.abs(sw) * 0.02;
      if (v.hop > 0) { v.hop -= dt; by += Math.abs(Math.sin(v.hop * 10)) * 0.15; }
      m.body.position.y = by;
      // grazing / pecking while standing
      m.head.rotation.x = sp > 0 ? 0 : (v.a.k === 'chicken' ? Math.max(0, Math.sin(v.ph + v.wait * 4)) * 0.9 : 0.5 + Math.sin(v.wait * 1.3) * 0.2) + (v.a.sick ? 0.3 : 0);
    }
  }

  // ---------------------------------------------------------------- the pen
  register() {
    const g = this.game, S = g.structures, R = this;
    S.register('pen', {
      sys: 'ranch', cost: { wood: 16, rope: 4 }, levels: [{ wood: 12, rope: 4, stone: 6 }, { plank: 10, stone: 10, iron: 2 }],
      place: { hw: 3.3, hd: 3.3, slope: 0.9 }, r: 0, range: 4.2, iconLevel: 1,
      geo: lv => STRUCTURE_GEO.pen(lv),
      init: s => { s.data.animals = []; s.data.feed = 0; s.data.ready = {}; },
      build: (s, root) => {
        s.views = [];
        // fence colliders all round except the gate (local +Z)
        const Rr = penR(s.level), n = Math.ceil(Rr * Math.PI * 2 / 0.75);
        s.fence = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3) continue;
          const [wx, wz] = R.toWorld(s, Math.cos(a) * Rr, Math.sin(a) * Rr);
          s.fence.push(g.world.colliders.addCircle(wx, wz, 0.3));
        }
      },
      unload: s => { for (const c of s.fence || []) g.world.colliders.remove(c); s.fence = []; s.views = []; },
      refresh: s => R.sync(s),
      update: (s, dt) => R.animate(s, dt),
      onDay: (s, day, away) => R.day(s, away),
      beforeDismantle: s => { if (s.data.animals.length) { g.toast('penNotEmpty', null, 'bad'); return false; } },
      actions: (s, add) => {
        const d = s.data, rt = R.readyText(s);
        if (rt) add('collectProduce', t('collectX', { x: rt }), { img: ICONS[Object.keys(d.ready).find(k => d.ready[k] > 0)], pri: 10, run: () => R.collect(s) });
        const crate = Object.keys(CRATE_KIND).find(id => g.inv.count(id) > 0);
        if (crate) add('letIn', t('letIn', { x: t('an_' + CRATE_KIND[crate]) }), { img: ICONS[crate], pri: 9, off: d.animals.length >= R.cap(s), offMsg: 'penFullShort', run: () => R.letIn(s, crate) });
        const feed = ['hay', 'wheat', 'corn', 'rice'].some(id => g.inv.count(id) > 0);
        if (d.animals.length && d.feed < R.feedCap(s) - 0.5) add('fillTrough', t('fillTrough', { n: Math.floor(d.feed), m: R.feedCap(s) }), { img: ICONS.hay, pri: 8, off: !feed, offMsg: 'needFeed', run: () => R.fillTrough(s) });
        const sick = d.animals.find(a => a.sick);
        if (sick) add('treatAnimal', t('treatX', { x: sick.name }), { glyph: GLYPH.leaf, pri: 7, run: () => R.treat(s, sick) });
        if (d.animals.some(a => !a.pet)) add('petAnimals', t('petAnimals'), { glyph: GLYPH.star, pri: 5, run: () => R.pet(s) });
      },
      info: s => t('penInfo', { n: s.data.animals.length, m: R.cap(s), f: Math.floor(s.data.feed), c: R.feedCap(s) }),
      panel: s => {
        const d = s.data;
        const feeds = Object.keys(FEED).filter(id => g.inv.count(id) > 0);
        const bar = (v, cls) => `<span class="mbar ${cls}"><i style="width:${Math.round(v)}%"></i></span>`;
        const rows = d.animals.map((a, i) => `<div class="row-card ${a.sick ? 'hl' : ''}"><img class="big" src="${ICONS[LIVESTOCK[a.k].crate] || ''}" alt=""><div class="rc-main"><b>${esc(a.name)} · ${esc(t(a.age < ADULT ? 'baby_' + a.k : 'an_' + a.k))}</b>
          <small>${esc(t('happiness'))} ${bar(a.hap, 'hap')} ${esc(t('health'))} ${bar(a.hp, 'hp')}</small><small class="${a.sick || !a.fed ? 'bad' : 'good'}">${esc(R.status(a))} · ${esc(t('makes', { x: t(LIVESTOCK[a.k].prod) }))}</small></div>
          <div class="btnrow">${a.sick ? `<button class="btn small" data-treat="${i}">${esc(t('treatBtn'))}</button>` : ''}${a.age >= ADULT ? `<button class="btn small alt" data-crate="${i}">${esc(t('crateBtn'))}</button>` : ''}</div></div>`).join('');
        return `<div class="row-card"><img class="big" src="${ICONS.hay}" alt=""><div class="rc-main"><b>${esc(t('trough', { n: Math.floor(d.feed), m: R.feedCap(s) }))}</b><small>${esc(t('troughHelp'))}</small>
          <div class="btnrow wrap">${feeds.map(id => `<button class="btn small alt" data-feed="${id}"><img src="${ICONS[id]}" alt="" style="width:18px;vertical-align:middle"> ${esc(t(id))} ×${g.inv.count(id)}</button>`).join('') || `<small class="bad">${esc(t('needFeed'))}</small>`}</div></div></div>
          ${R.readyText(s) ? `<div class="btnrow"><button class="btn small" data-collect>${esc(t('collectX', { x: R.readyText(s) }))}</button></div>` : ''}
          <h3>${esc(t('animalsN', { n: d.animals.length, m: R.cap(s) }))}</h3>${rows || `<p class="muted">${esc(t('penEmpty'))}</p>`}
          ${d.lost ? `<p class="bad">${esc(t('lostAway', { n: d.lost }))}</p>` : ''}`;
      },
      bind: (s, el, render) => {
        const d = s.data;
        el.querySelectorAll('[data-feed]').forEach(b => b.addEventListener('click', () => { g.ui.click(); R.addFeed(s, b.dataset.feed); render(); }));
        el.querySelectorAll('[data-treat]').forEach(b => b.addEventListener('click', () => { g.ui.click(); R.treat(s, d.animals[+b.dataset.treat]); render(); }));
        el.querySelectorAll('[data-crate]').forEach(b => b.addEventListener('click', () => { g.ui.click(); R.crate(s, d.animals[+b.dataset.crate]); render(); }));
        const c = el.querySelector('[data-collect]'); if (c) c.addEventListener('click', () => { g.ui.click(); R.collect(s); render(); });
        d.lost = 0;
      },
    });
  }
  // crates are opened next to a pen
  useLabel(id) { return CRATE_KIND[id] ? t('letOut') : null; }
  useItem(slot) {
    const g = this.game, k = CRATE_KIND[slot.id];
    if (!k) return false;
    const s = g.structures.nearestOf('pen', 8);
    if (!s) { g.toast('needPenNear', null, 'bad'); return true; }
    this.letIn(s, slot.id);
    return true;
  }
  // a short ranch summary for the HUD when standing by a pen is not needed; the journal shows it
  totals() {
    const out = { animals: 0, ready: 0 };
    for (const s of this.game.structures.list) if (s.kind === 'pen') { out.animals += s.data.animals.length; for (const n of Object.values(s.data.ready)) out.ready += n; }
    return out;
  }
}

addStrings({
  pen: ['Animal Pen', '畜栏'], d_pen: ['Keeps livestock. Fill the trough, pet them, collect eggs, milk and wool.', '饲养家畜。装满食槽、抚摸它们、收集鸡蛋、奶和羊毛。'],
  lvl_pen_2: ['Bigger pen: room for 6 animals.', '更大的畜栏：可容纳 6 只动物。'], lvl_pen_3: ['Room for 8, a 40-feed trough and happier animals.', '可容纳 8 只，食槽容量 40，动物更开心。'],
  penInfo: ['Animals {n}/{m} · Trough {f}/{c}', '动物 {n}/{m} · 食槽 {f}/{c}'],
  chicken_crate: ['Chicken (crate)', '鸡（板条箱）'], d_chicken_crate: ['Let it into an animal pen. Lays an egg every day.', '放进畜栏。每天下一个蛋。'],
  goat_crate: ['Goat (crate)', '山羊（板条箱）'], d_goat_crate: ['Let it into an animal pen. Gives milk every day.', '放进畜栏。每天产奶。'],
  sheep_crate: ['Sheep (crate)', '绵羊（板条箱）'], d_sheep_crate: ['Let it into an animal pen. Grows wool every 2 days.', '放进畜栏。每 2 天长一次羊毛。'],
  cow_crate: ['Cow (crate)', '奶牛（板条箱）'], d_cow_crate: ['Let it into an animal pen. Lots of milk, eats a lot.', '放进畜栏。产奶多，吃得也多。'],
  an_chicken: ['Chicken', '鸡'], an_goat: ['Goat', '山羊'], an_sheep: ['Sheep', '绵羊'], an_cow: ['Cow', '奶牛'],
  baby_chicken: ['Chick', '小鸡'], baby_goat: ['Kid', '小山羊'], baby_sheep: ['Lamb', '小羊羔'], baby_cow: ['Calf', '小牛犊'],
  stSick: ['Sick — treat with herbs or medicine', '生病了——用草药或药品治疗'], stHungry: ['Hungry — fill the trough', '饿了——装满食槽'], stBaby: ['Growing up ({n} days)', '成长中（{n} 天）'],
  stHappy: ['Very happy (bonus produce)', '非常开心（额外产出）'], stContent: ['Content', '满足'], stSad: ['Unhappy — feed and pet them', '不开心——喂食并抚摸'],
  happiness: ['Happy', '心情'], health: ['Health', '健康'], makes: ['makes {x}', '产出{x}'],
  trough: ['Trough: {n}/{m} feed', '食槽：{n}/{m} 份饲料'], troughHelp: ['Each animal eats every morning (chicken ½, cow 2). Hay, wheat, corn, rice = 1; carrot, potato = ½; pumpkin = 2.', '每只动物每天早上吃饲料（鸡 ½，牛 2）。干草、小麦、玉米、大米 = 1；胡萝卜、土豆 = ½；南瓜 = 2。'],
  animalsN: ['Animals {n}/{m}', '动物 {n}/{m}'], penEmpty: ['No animals yet. Buy livestock crates from Tomás at the Port Haven market.', '还没有动物。去港湾镇集市找托马斯买家畜。'],
  treatBtn: ['Treat', '治疗'], crateBtn: ['Crate', '装箱'], collectX: ['Collect {x}', '收集{x}'], letIn: ['Let the {x} in', '把{x}放进去'], letOut: ['Let into the pen', '放进畜栏'],
  fillTrough: ['Fill the trough ({n}/{m})', '装满食槽（{n}/{m}）'], troughFilled: ['Trough filled: {n}/{m}', '食槽已装：{n}/{m}'], troughFull: ['The trough is full.', '食槽满了。'],
  needFeed: ['You need hay or grain for the trough.', '需要干草或谷物来装食槽。'], petAnimals: ['Pet the animals', '抚摸动物'], pettedAll: ['The animals love it.', '动物们很开心。'],
  treatX: ['Treat {x}', '治疗{x}'], needHerbs: ['You need herbs, salve or medicine.', '需要草药、药膏或药品。'], animalTreated: ['{x} feels better.', '{x}好多了。'],
  animalDied: ['{x} died of illness. Keep animals fed and treat them when sick.', '{x}病死了。要喂饱动物，生病时及时治疗。'], lostAway: ['{n} animal(s) died while you were away.', '你不在时有 {n} 只动物死了。'],
  animalBorn: ['A {x} was born! Meet {n}.', '一只{x}出生了！它叫{n}。'], animalArrived: ['{n} the {x} has a new home.', '{x}{n}有了新家。'],
  penFull: ['The pen is full ({n}). Upgrade it for more room.', '畜栏满了（{n}）。升级可以容纳更多。'], penFullShort: ['The pen is full.', '畜栏满了。'],
  tooYoung: ['Too young to travel.', '太小了，不能运走。'], crated: ['{x} is in a crate.', '{x}装进了板条箱。'], penNotEmpty: ['Crate the animals first.', '先把动物装箱。'],
  needPenNear: ['Stand next to an animal pen to let it in.', '站在畜栏旁边才能放进去。'],
});
