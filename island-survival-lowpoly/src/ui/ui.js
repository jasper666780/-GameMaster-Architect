// DOM user interface: loading, title, HUD, hotbar (the 10-slot backpack),
// context actions, minimap, toasts and every menu/panel.
import * as THREE from 'three';
import { t, getLang, setLang } from './i18n.js';
import { ICONS, GLYPH, heartSVG, foodSVG } from './icons.js';
import { ITEMS, RECIPES, SLOT_COUNT } from '../game/inventory.js';
import { WORLD } from '../world/terrain.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (root, sel) => root.querySelector(sel);

export class UI {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.dirty = true;
    this.floats = [];
    this.modal = null;
    this.actionSig = '';
    this.lastStats = '';
    this.fpsAcc = 0; this.fpsN = 0; this.fpsT = 0;
    this.mapImg = null;
    this.selSlot = -1;
    root.innerHTML = `
      <div id="hud" class="hidden">
        <div id="stats"><div class="row" id="hearts"></div><div class="row" id="hunger"></div>
          <div class="chip" id="timechip"></div><div id="pets"></div></div>
        <div id="goal" class="hidden"></div>
        <div id="topright">
          <div id="minimap" class="hit"><canvas width="264" height="264"></canvas></div>
          <div class="iconcol">
            <button class="iconbtn hit" id="b-menu" aria-label="menu">${GLYPH.menu}</button>
            <button class="iconbtn hit" id="b-craft" aria-label="craft">${GLYPH.craft}</button>
            <button class="iconbtn hit" id="b-bag" aria-label="backpack">${GLYPH.bag}</button>
          </div>
        </div>
        <div id="toasts"></div>
        <div id="hint"></div>
        <div id="actions"></div>
        <button id="jumpbtn" class="hit" aria-label="jump">${GLYPH.jump}</button>
        <div id="joyhint"></div>
        <div id="hotbar" class="hit"></div>
        <div id="placebar" class="hidden"></div>
        <div id="floats"></div>
        <div id="fps" class="hidden"></div>
      </div>
      <div id="vignette"></div>
      <div id="fade"></div>
      <div id="modals"></div>
      <div id="title" class="hidden"></div>
      <div id="loading"><div class="box"><div class="logo" id="ld-logo"></div><div class="bar"><i id="ld-bar"></i></div><p id="ld-text"></p></div></div>`;
    this.hud = $(root, '#hud');
    this.modals = $(root, '#modals');
    this.titleEl = $(root, '#title');
    this.minimap = $(root, '#minimap canvas');
    this.mctx = this.minimap.getContext('2d');
    $(root, '#b-menu').addEventListener('click', () => { this.click(); game.openPause(); });
    $(root, '#b-craft').addEventListener('click', () => { this.click(); this.openCraft(); });
    $(root, '#b-bag').addEventListener('click', () => { this.click(); this.openBag(); });
    $(root, '#minimap').addEventListener('click', () => { this.click(); this.openMap(); });
    const jump = $(root, '#jumpbtn');
    jump.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); game.jumpQueued = true; });
    // keep UI touches from reaching the 3D surface
    for (const ev of ['pointerdown', 'touchstart']) root.addEventListener(ev, e => { if (e.target.closest('.hit, .modal, #title, #loading')) e.stopPropagation(); }, { passive: true });
    this.renderStatic();
  }

  click() { this.game.audio.play('click'); }

  renderStatic() {
    $(this.root, '#ld-logo').innerHTML = `${esc(t('title'))}<small>${getLang() === 'zh' ? 'ISLAND SURVIVAL' : '荒岛求生'}</small>`;
    $(this.root, '#ld-text').textContent = t('loading');
    $(this.root, '#joyhint').textContent = getLang() === 'zh' ? '拖动移动' : 'Drag to move';
    this.dirty = true;
    this.actionSig = '';
    this.buildHotbar();
  }

  // ---------- loading & title ----------
  setLoading(p, text) {
    $(this.root, '#ld-bar').style.width = Math.round(p * 100) + '%';
    if (text) $(this.root, '#ld-text').textContent = text;
  }
  hideLoading() {
    const l = $(this.root, '#loading');
    l.style.opacity = '0';
    setTimeout(() => l.classList.add('hidden'), 650);
  }

  showTitle(saveInfo) {
    const el = this.titleEl;
    el.classList.remove('hidden');
    const has = !!saveInfo;
    el.innerHTML = `
      <div class="lang"><div class="seg hit"><button data-l="zh" class="${getLang() === 'zh' ? 'on' : ''}">中文</button><button data-l="en" class="${getLang() === 'en' ? 'on' : ''}">EN</button></div></div>
      <div class="logo">${esc(t('title'))}<small>${getLang() === 'zh' ? 'ISLAND SURVIVAL' : '荒岛求生'}</small></div>
      <div class="menu">
        ${has ? `<button class="btn" id="t-cont">${esc(t('continue'))}</button>` : ''}
        <button class="btn ${has ? 'alt' : ''}" id="t-new">${esc(t('newGame'))}</button>
        <button class="btn alt" id="t-set">${esc(t('settings'))}</button>
        <button class="btn alt" id="t-how">${esc(t('howTo'))}</button>
      </div>
      <div class="foot">${esc(t('subtitle'))}${has ? ' · ' + esc(t('savedAt', { t: saveInfo })) : ''}</div>`;
    el.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => {
      setLang(b.dataset.l); this.click(); this.renderStatic(); this.showTitle(saveInfo);
    }));
    if (has) $(el, '#t-cont').addEventListener('click', () => { this.click(); this.game.continueGame(); });
    $(el, '#t-new').addEventListener('click', () => {
      this.click();
      if (has) this.confirm(t('overwrite'), () => this.game.newGame());
      else this.game.newGame();
    });
    $(el, '#t-set').addEventListener('click', () => { this.click(); this.openSettings(); });
    $(el, '#t-how').addEventListener('click', () => { this.click(); this.openHow(); });
  }
  hideTitle() { this.titleEl.classList.add('hidden'); }

  showHUD(on) { this.hud.classList.toggle('hidden', !on); if (on) { this.dirty = true; this.buildHotbar(); } }
  setTouch(on) { document.body.classList.toggle('touch', on); }

  // ---------- HUD ----------
  buildHotbar() {
    const hb = $(this.root, '#hotbar');
    if (!hb) return;
    hb.innerHTML = '';
    for (let i = 0; i < SLOT_COUNT; i++) {
      const b = document.createElement('button');
      b.className = 'slot';
      b.dataset.i = i;
      b.setAttribute('aria-label', 'slot ' + (i + 1));
      let pressT = null, longFired = false;
      b.addEventListener('pointerdown', e => {
        e.stopPropagation();
        longFired = false;
        pressT = setTimeout(() => { longFired = true; this.openBag(i); }, 550);
      });
      const cancel = () => { clearTimeout(pressT); };
      b.addEventListener('pointerup', cancel); b.addEventListener('pointerleave', cancel); b.addEventListener('pointercancel', cancel);
      b.addEventListener('click', e => { e.stopPropagation(); if (longFired) return; this.game.useSlot(i); });
      b.addEventListener('contextmenu', e => { e.preventDefault(); this.openBag(i); });
      hb.appendChild(b);
    }
    this.refreshHotbar();
  }

  slotHTML(s, i, keys = true) {
    if (!s) return keys ? `<span class="k">${(i + 1) % 10}</span>` : '';
    const def = ITEMS[s.id];
    let h = `<img src="${ICONS[s.id] || ''}" alt="">`;
    if (keys) h += `<span class="k">${(i + 1) % 10}</span>`;
    if (def.stack > 1) h += `<span class="n">${s.count}</span>`;
    if (def.dur) h += `<span class="dur"><i style="width:${Math.max(3, s.dur / def.dur * 100)}%;background:${s.dur / def.dur < 0.25 ? '#ff6b6b' : '#66c25a'}"></i></span>`;
    return h;
  }

  refreshHotbar() {
    const hb = $(this.root, '#hotbar');
    if (!hb) return;
    const inv = this.game.inv;
    const eq = this.game.equippedSlot();
    hb.querySelectorAll('.slot').forEach((b, i) => {
      const s = inv.slots[i];
      b.innerHTML = this.slotHTML(s, i);
      b.classList.toggle('eq', i === eq);
      b.title = s ? t(s.id) : '';
    });
    if (this.modal === 'bag') this.renderBag();
    if (this.modal === 'craft') this.renderCraft();
  }
  flashSlot(i) {
    const b = this.root.querySelector(`#hotbar .slot[data-i="${i}"]`);
    if (b) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }
  }

  renderStats() {
    const g = this.game;
    const s = g.stats;
    const sky = g.world.sky;
    const hh = Math.floor(sky.hour), mm = Math.floor((sky.hour % 1) * 6) * 10;
    const dog = g.animals ? g.animals.tamedDog : null;
    const rab = g.animals ? g.animals.tamedRabbit : null;
    const sig = [s.hp, s.maxHp, s.hunger, sky.day, hh, mm, sky.isNight, dog && dog.hp, rab && rab.hp, rab && rab.mode, g.inside, getLang()].join('|');
    if (sig === this.lastStats && !this.dirty) return;
    this.lastStats = sig;
    let hearts = '';
    const n = Math.ceil(s.maxHp - 1e-6);
    for (let i = 0; i < n; i++) {
      const f = Math.max(0, Math.min(1, s.hp - i));
      const cap = Math.min(1, s.maxHp - i);
      hearts += `<div class="heart" style="${cap < 1 ? 'width:' + (26 * cap) + 'px;overflow:hidden' : ''}">${heartSVG(f)}</div>`;
    }
    $(this.root, '#hearts').innerHTML = hearts;
    let food = '';
    for (let i = 0; i < 10; i++) food += `<div class="food">${foodSVG(Math.max(0, Math.min(1, s.hunger - i)))}</div>`;
    $(this.root, '#hunger').innerHTML = food;
    $(this.root, '#timechip').innerHTML = `${sky.isNight ? GLYPH.moon : GLYPH.sun}<span>${esc(t('day', { n: sky.day }))} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</span>${g.inside ? ` · <span>${esc(t('inside'))}</span>` : ''}`;
    $(this.root, '#timechip').querySelector('svg').style.cssText = 'width:20px;height:20px';
    let pets = '';
    if (dog) pets += `<div class="pet"><img src="${ICONS.dog}" alt="">${esc(t('dog'))} ${[0, 1].map(i => `<div class="heart">${heartSVG(Math.max(0, Math.min(1, dog.hp - i)))}</div>`).join('')}</div>`;
    if (rab) pets += `<div class="pet"><img src="${ICONS.rabbit}" alt="">${esc(t('rabbit'))} <div class="heart">${heartSVG(rab.hp >= 0.5 ? 0.5 : 0)}</div>${rab.mode === 'search' || rab.mode === 'found' ? `<span class="srch">${GLYPH.search}</span>` : ''}</div>`;
    $(this.root, '#pets').innerHTML = pets;
    this.dirty = false;
  }

  setGoal(text, flash) {
    const el = $(this.root, '#goal');
    if (!text) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<b>${esc(t('goal'))}</b>${esc(text)}`;
    if (flash) { el.classList.remove('done'); void el.offsetWidth; el.classList.add('done'); }
  }

  setHint(text) {
    const el = $(this.root, '#hint');
    el.textContent = text || '';
    el.style.opacity = text ? '1' : '0';
  }

  toast(text, kind = '') {
    const box = $(this.root, '#toasts');
    // avoid duplicate spam
    const last = box.lastElementChild;
    if (last && last.dataset.txt === text && !last.classList.contains('out')) { last.dataset.n = (+last.dataset.n || 1) + 1; return; }
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = text;
    el.dataset.txt = text;
    box.appendChild(el);
    while (box.children.length > 4) box.firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 2600);
  }

  floatText(text, x, y, z, color = '#fff') {
    const el = document.createElement('div');
    el.className = 'float';
    el.textContent = text;
    el.style.color = color;
    $(this.root, '#floats').appendChild(el);
    // stack texts that pop up at the same spot so they never overlap
    const stacked = this.floats.filter(f => f.t < 0.7 && Math.abs(f.x - x) < 1 && Math.abs(f.z - z) < 1).length;
    this.floats.push({ el, x, y: y + stacked * 0.38, z, t: 0 });
  }

  hurtFlash() {
    const v = $(this.root, '#vignette');
    v.classList.add('hurt');
    clearTimeout(this._hurtT);
    this._hurtT = setTimeout(() => v.classList.remove('hurt'), 260);
  }

  fade(on, ms = 800) {
    const f = $(this.root, '#fade');
    f.style.transitionDuration = ms + 'ms';
    f.style.opacity = on ? '1' : '0';
    return new Promise(r => setTimeout(r, ms));
  }

  setActions(list) {
    const sig = getLang() + JSON.stringify(list.map(a => [a.id, a.label, a.off, a.primary, a.key, a.img ? a.img.length : 0]));
    if (sig === this.actionSig) return;
    this.actionSig = sig;
    // Buttons are kept and updated in place: rebuilding them while a finger is
    // down (an animal walks into range, a label changes) would swallow the tap.
    const box = $(this.root, '#actions');
    const btns = this.actionBtns || (this.actionBtns = []);
    list.forEach((a, i) => {
      let b = btns[i];
      if (!b) {
        b = btns[i] = document.createElement('button');
        b.addEventListener('pointerdown', e => e.stopPropagation());
        b.addEventListener('click', e => { e.stopPropagation(); if (b.dataset.id) this.game.doAction(b.dataset.id); });
        box.appendChild(b);
      }
      b.dataset.id = a.id;
      b.className = 'act hit' + (a.primary ? '' : ' sec') + (a.off ? ' off' : '');
      const icon = a.img ? `<img src="${a.img}" alt="">` : (a.glyph || '');
      const html = `<span class="ic">${icon}</span><span>${esc(a.label)}</span>${a.key ? `<kbd>${a.key}</kbd>` : ''}`;
      if (b._html !== html) { b.innerHTML = html; b._html = html; }
    });
    while (btns.length > list.length) btns.pop().remove();
  }

  setPlaceBar(on, valid) {
    const el = $(this.root, '#placebar');
    if (!on) { el.classList.add('hidden'); el.innerHTML = ''; this._pv = null; return; }
    el.classList.remove('hidden');
    if (this._pv === valid && el.innerHTML) return;
    this._pv = valid;
    el.innerHTML = `<button class="btn small hit" id="pl-ok" ${valid ? '' : 'disabled'}>${GLYPH.check}${esc(t('place'))}<span class="kh"> [E]</span></button>
      <span class="chip">${esc(valid ? t('placeHint') : t('cantPlace'))}</span>
      <button class="btn small alt hit" id="pl-no">${esc(t('cancel'))}<span class="kh"> [Esc]</span></button>`;
    $(el, '#pl-ok').addEventListener('click', e => { e.stopPropagation(); this.game.placeConfirm(); });
    $(el, '#pl-no').addEventListener('click', e => { e.stopPropagation(); this.game.placeCancel(); });
  }

  // ---------- per frame ----------
  update(dt, camera) {
    this.renderStats();
    // floating texts
    const w = window.innerWidth, h = window.innerHeight;
    const v = new THREE.Vector3();
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      if (f.t > 1.3) { f.el.remove(); this.floats.splice(i, 1); continue; }
      v.set(f.x, f.y + f.t * 0.8, f.z).project(camera);
      if (v.z > 1) { f.el.style.display = 'none'; continue; }
      f.el.style.display = '';
      f.el.style.left = ((v.x + 1) / 2 * w) + 'px';
      f.el.style.top = ((1 - v.y) / 2 * h) + 'px';
      f.el.style.opacity = String(Math.min(1, (1.3 - f.t) * 2));
    }
    this.drawMinimap();
    // fps
    if (this.game.settings.showFps) {
      this.fpsAcc += dt; this.fpsN++;
      if (this.fpsAcc > 0.5) {
        const el = $(this.root, '#fps');
        el.classList.remove('hidden');
        el.textContent = `${Math.round(this.fpsN / this.fpsAcc)} ${t('fps')}`;
        this.fpsAcc = 0; this.fpsN = 0;
      }
    } else $(this.root, '#fps').classList.add('hidden');
  }

  setMap(canvas) { this.mapImg = canvas; }

  drawMinimap() {
    const g = this.game;
    if (!this.mapImg || this.hud.classList.contains('hidden')) return;
    const c = this.mctx, S = 264, half = S / 2;
    const p = g.player.pos;
    const scale = this.mapImg.width / (WORLD.half * 2); // px per metre on the map image
    const zoom = 2.2; // minimap shows ~ 60 m radius
    c.save();
    c.clearRect(0, 0, S, S);
    c.fillStyle = '#1f6fa0'; c.fillRect(0, 0, S, S);
    c.translate(half, half);
    const fx = -Math.sin(g.cam.yaw), fz = -Math.cos(g.cam.yaw);
    const rot = -Math.PI / 2 - Math.atan2(fz, fx);
    c.rotate(rot);
    c.scale(zoom, zoom);
    c.drawImage(this.mapImg, -(p.x + WORLD.half) * scale, -(p.z + WORLD.half) * scale);
    const toMap = (x, z) => [(x - p.x) * scale, (z - p.z) * scale];
    const dot = (x, z, col, r = 3) => { const [mx, my] = toMap(x, z); c.beginPath(); c.arc(mx, my, r / zoom * 2, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 1 / zoom * 2; c.strokeStyle = 'rgba(0,0,0,.6)'; c.stroke(); };
    if (g.house) dot(g.house.x, g.house.z, '#ffe08a', 5);
    for (const f of g.fires) dot(f.x, f.z, f.burning ? '#ff8a1c' : '#777', 3.5);
    if (g.animals) {
      for (const a of g.animals.list) {
        if (a.dead || a.hidden) continue;
        if (a.tamed) dot(a.pos.x, a.pos.z, '#7df0ff', 3.5);
        else if (a.def.hostile && a.dist2To(p) < 32 * 32) dot(a.pos.x, a.pos.z, '#ff4d4d', 3);
      }
      const r = g.animals.tamedRabbit;
      if (r && r.mode === 'found' && r.carrot && r.carrot.active && r.iconSeen) dot(r.carrot.x, r.carrot.z, '#ff9a1c', 4.5);
    }
    c.restore();
    // player arrow (relative to camera heading)
    c.save();
    c.translate(half, half);
    c.rotate(-(g.player.yaw - (g.cam.yaw + Math.PI)));
    c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 10); c.lineTo(0, 5); c.lineTo(-10, 10); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a1a0a'; c.stroke();
    c.restore();
    // north marker
    c.save(); c.translate(half, half); c.rotate(rot);
    c.fillStyle = '#ff5a4a'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.translate(0, -half + 20); c.rotate(-rot); c.fillText('N', 0, 0);
    c.restore();
  }

  // ---------- modals ----------
  get modalOpen() { return !!this.modal; }
  openModal(name, html, narrow = false, onClose) {
    this.closeModal(true);
    this.modal = name;
    this.onClose = onClose;
    const m = document.createElement('div');
    m.className = 'modal';
    m.id = name;
    m.innerHTML = `<div class="panel ${narrow ? 'narrow' : ''}">${html}</div>`;
    m.addEventListener('pointerdown', e => { if (e.target === m && name !== 'death' && name !== 'confirm') { this.closeModal(); } });
    this.modals.appendChild(m);
    m.querySelectorAll('.x').forEach(b => b.addEventListener('click', () => { this.click(); this.closeModal(); }));
    this.game.onModal(true);
    return m;
  }
  closeModal(silent = false) {
    if (!this.modal) return;
    const cb = this.onClose;
    this.modals.innerHTML = '';
    this.modal = null;
    this.onClose = null;
    if (cb) cb();
    if (!silent || true) this.game.onModal(false);
  }

  head(title) { return `<h2><span>${esc(title)}</span><button class="x" aria-label="${esc(t('close'))}">✕</button></h2>`; }

  openCraft() {
    if (!this.game.canOpenPanels()) return;
    this.openModal('craft', this.head(t('craft')) + '<div class="recipes"></div>');
    this.renderCraft();
  }
  renderCraft() {
    const m = $(this.modals, '#craft');
    if (!m) return;
    const g = this.game, inv = g.inv;
    const box = $(m, '.recipes');
    box.innerHTML = RECIPES.map(r => {
      const status = g.craftStatus(r.id);
      const costs = Object.entries(r.cost).map(([id, n]) => {
        const have = inv.count(id);
        return `<span class="cost ${have >= n ? 'ok' : 'no'}"><img src="${ICONS[id]}" alt="">${esc(t(id))} ${have}/${n}</span>`;
      }).join('');
      const icon = ICONS[r.id === 'houseUp' ? 'house' : r.id] || '';
      return `<div class="recipe"><img src="${icon}" alt=""><div class="nm">${esc(t(r.id))}${r.id === 'houseUp' && g.house ? ' · ' + esc(t('level', { n: g.house.level })) : ''}</div>
        <div class="ds">${esc(t('d_' + r.id))}</div><div class="costs">${costs}</div>
        <button class="btn small" data-r="${r.id}" ${status.ok ? '' : 'disabled'}>${esc(status.ok ? (r.kind === 'item' ? t('craftBtn') : t('build')) : status.reason)}</button></div>`;
    }).join('');
    box.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { this.game.craft(b.dataset.r); }));
  }

  openBag(sel = -1) {
    if (!this.game.canOpenPanels()) return;
    this.selSlot = sel;
    this.openModal('bag', this.head(t('backpack')) + '<div class="bag"></div><div class="detail"></div>');
    this.renderBag();
  }
  renderBag() {
    const m = $(this.modals, '#bag');
    if (!m) return;
    const g = this.game, inv = g.inv;
    const eq = g.equippedSlot();
    const bag = $(m, '.bag');
    bag.innerHTML = inv.slots.map((s, i) => `<button class="slot ${i === this.selSlot ? 'sel' : ''} ${i === eq ? 'eq' : ''}" data-i="${i}">${this.slotHTML(s, i, false)}</button>`).join('');
    bag.querySelectorAll('.slot').forEach(b => b.addEventListener('click', () => { this.selSlot = +b.dataset.i; this.click(); this.renderBag(); }));
    const d = $(m, '.detail');
    const s = inv.slots[this.selSlot];
    if (!s) { d.innerHTML = `<div></div><p>${esc(this.selSlot >= 0 ? t('empty') : t('d_' + 'wood').slice(0, 0))}${this.selSlot < 0 ? esc(getLang() === 'zh' ? '点一个格子查看物品。' : 'Select a slot to see the item.') : ''}</p>`; return; }
    const def = ITEMS[s.id];
    const btns = [];
    if (def.food) btns.push(`<button class="btn small" data-a="use">${esc(t('eat'))}</button>`);
    if (def.tool) btns.push(`<button class="btn small" data-a="use">${esc(this.selSlot === eq ? t('unequip') : t('equip'))}</button>`);
    btns.push(`<button class="btn small alt" data-a="drop1">${esc(t('drop'))}${def.stack > 1 ? ' ×1' : ''}</button>`);
    if (def.stack > 1 && s.count > 1) btns.push(`<button class="btn small alt" data-a="dropAll">${esc(t('drop'))} ×${s.count}</button>`);
    d.innerHTML = `<img src="${ICONS[s.id]}" alt=""><div><div style="font-weight:900;font-size:18px">${esc(t(s.id))} ${def.stack > 1 ? '×' + s.count : ''}</div>
      <div style="font-size:13px;color:var(--ink2)">${esc(t('d_' + s.id))}${def.dur ? ` · ${esc(t('durability'))} ${s.dur}/${def.dur}` : ''}</div></div><div class="btns">${btns.join('')}</div>`;
    d.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.a, i = this.selSlot;
      if (a === 'use') this.game.useSlot(i);
      else this.game.dropSlot(i, a === 'dropAll');
      this.renderBag();
    }));
  }

  openPause() {
    const g = this.game;
    const m = this.openModal('pause', this.head(t('paused')) + `<div class="menu-list">
      <button class="btn" id="p-res">${esc(t('resume'))}</button>
      <button class="btn alt" id="p-save">${esc(t('save'))}</button>
      <button class="btn alt" id="p-load" ${g.saveInfo() ? '' : 'disabled'}>${esc(t('load'))}</button>
      <button class="btn alt" id="p-set">${esc(t('settings'))}</button>
      <button class="btn alt" id="p-how">${esc(t('howTo'))}</button>
      <button class="btn alt" id="p-quit">${esc(t('quit'))}</button></div>
      <p style="text-align:center;font-size:13px;margin-top:12px">${g.saveInfo() ? esc(t('savedAt', { t: g.saveInfo() })) : esc(t('noSave'))}</p>`, true);
    $(m, '#p-res').addEventListener('click', () => { this.click(); this.closeModal(); });
    $(m, '#p-save').addEventListener('click', () => { this.click(); g.saveGame(true); this.openPause(); });
    $(m, '#p-load').addEventListener('click', () => { this.click(); this.closeModal(); g.loadGame(); });
    $(m, '#p-set').addEventListener('click', () => { this.click(); this.openSettings(true); });
    $(m, '#p-how').addEventListener('click', () => { this.click(); this.openHow(true); });
    $(m, '#p-quit').addEventListener('click', () => { this.click(); g.saveGame(false); this.closeModal(); g.quitToTitle(); });
  }

  openSettings(fromPause = false) {
    const g = this.game, s = g.settings;
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
    const range = (key, min, max, step) => `<input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}">`;
    const m = this.openModal('settings', this.head(t('settings')) + `
      <div class="set"><label>${esc(t('language'))}</label><div class="seg" id="s-lang"><button data-v="zh" class="${getLang() === 'zh' ? 'on' : ''}">中文</button><button data-v="en" class="${getLang() === 'en' ? 'on' : ''}">English</button></div></div>
      <div class="set"><label>${esc(t('volume'))}</label>${range('master', 0, 1, 0.05)}</div>
      <div class="set"><label>${esc(t('music'))}</label>${range('music', 0, 1, 0.05)}</div>
      <div class="set"><label>${esc(t('sfx'))}</label>${range('sfx', 0, 1, 0.05)}</div>
      <div class="set"><label>${esc(t('ambience'))}</label>${range('amb', 0, 1, 0.05)}</div>
      <div class="set"><label>${esc(t('sensitivity'))}</label>${range('sens', 0.3, 2.5, 0.1)}</div>
      <div class="set"><label>${esc(t('invertY'))}</label>${seg('invertY', [[false, t('off')], [true, t('on')]])}</div>
      <div class="set"><label>${esc(t('quality'))}</label>${seg('quality', [['low', t('low')], ['medium', t('medium')], ['high', t('high')]])}</div>
      <div class="set"><label>${esc(t('showFps'))}</label>${seg('showFps', [[false, t('off')], [true, t('on')]])}</div>
      <div class="set"><label>${esc(t('fullscreen'))}</label><button class="btn small alt" id="s-fs">${esc(t('fullscreen'))}</button></div>
      <div style="margin-top:14px"><button class="btn" id="s-back" style="width:100%">${esc(t('back'))}</button></div>`, false, null);
    m.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => { s[r.dataset.k] = parseFloat(r.value); g.applySettings(); }));
    m.querySelectorAll('.seg[data-k] button').forEach(b => b.addEventListener('click', () => {
      const k = b.parentElement.dataset.k;
      let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false;
      s[k] = v; this.click(); g.applySettings();
      b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    }));
    $(m, '#s-lang').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      setLang(b.dataset.v); this.click(); this.renderStatic(); g.onLanguage();
      this.openSettings(fromPause);
    }));
    $(m, '#s-fs').addEventListener('click', () => { this.click(); g.toggleFullscreen(); });
    $(m, '#s-back').addEventListener('click', () => { this.click(); if (fromPause) this.openPause(); else this.closeModal(); });
  }

  openHow(fromPause = false) {
    const zh = getLang() === 'zh';
    const k = (key, d) => `<kbd>${key}</kbd><span>${esc(d)}</span>`;
    const keys = zh
      ? [['W A S D', '移动'], ['Shift', '奔跑'], ['空格', '跳跃'], ['鼠标拖动', '转动视角'], ['滚轮', '缩放镜头'], ['E', '主要操作（砍树、挖石、攻击、捡起…）'], ['左键点击物体', '走过去并交互'], ['F / G', '其他操作'], ['1 – 0', '使用背包格子（吃 / 装备）'], ['C', '制作'], ['B', '背包'], ['M', '地图'], ['Esc', '菜单']]
      : [['W A S D', 'Move'], ['Shift', 'Run'], ['Space', 'Jump'], ['Drag mouse', 'Look around'], ['Wheel', 'Zoom'], ['E', 'Main action (chop, dig, attack, pick up…)'], ['Left-click an object', 'Walk to it and interact'], ['F / G', 'Other actions'], ['1 – 0', 'Use a backpack slot (eat / equip)'], ['C', 'Craft'], ['B', 'Backpack'], ['M', 'Map'], ['Esc', 'Menu']];
    const m = this.openModal('how', this.head(t('howTo')) + `
      <h3>${esc(t('controls'))} — ${zh ? '电脑' : 'Desktop'}</h3><div class="keys">${keys.map(([a, b]) => k(a, b)).join('')}</div>
      <h3>${esc(t('controls'))} — iPad</h3><p>${esc(t('howTouch'))}</p>
      <h3>${esc(t('rules'))}</h3><p>${esc(t('howRules'))}</p>
      <p>${esc(zh ? '配方：斧头 = 3 石头 + 2 木头 · 铲子 = 2 石头 + 1 木头 · 剑 = 2 铁 + 1 木头 · 篝火 = 5 木头 · 房屋 = 10 石头 + 3 铁 + 10 木头 · 升级 = 5 石头 + 5 木头 + 1 铁' : 'Recipes: Axe = 3 stone + 2 wood · Shovel = 2 stone + 1 wood · Sword = 2 iron + 1 wood · Campfire = 5 wood · House = 10 stone + 3 iron + 10 wood · Upgrade = 5 stone + 5 wood + 1 iron')}</p>
      <p>${esc(zh ? '动物：狼和野猪晚上出现并攻击你；山羊被打会反击；用 3 个熟肉驯服狗，用 3 个胡萝卜驯服兔子——兔子能帮你找 50 米内的胡萝卜。' : 'Animals: wolves and boars come out at night and attack; goats fight back if hit; tame a dog with 3 cooked meat and a rabbit with 3 carrots — your rabbit can find carrots within 50 m.')}</p>
      <div style="margin-top:14px"><button class="btn" id="h-back" style="width:100%">${esc(t('back'))}</button></div>`);
    $(m, '#h-back').addEventListener('click', () => { this.click(); if (fromPause) this.openPause(); else this.closeModal(); });
  }

  openMap() {
    if (!this.game.canOpenPanels() || !this.mapImg) return;
    const m = this.openModal('bigmap', this.head(t('map')) + '<canvas width="512" height="512"></canvas>');
    const cv = $(m, 'canvas'), c = cv.getContext('2d');
    const g = this.game, S = 512, k = S / (WORLD.half * 2);
    c.drawImage(this.mapImg, 0, 0, S, S);
    const P = (x, z) => [(x + WORLD.half) * k, (z + WORLD.half) * k];
    const mark = (x, z, col, r) => { const [a, b] = P(x, z); c.beginPath(); c.arc(a, b, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = '#1a1a1a'; c.stroke(); };
    if (g.house) mark(g.house.x, g.house.z, '#ffe08a', 8);
    for (const f of g.fires) mark(f.x, f.z, f.burning ? '#ff8a1c' : '#888', 5);
    for (const a of g.animals.list) if (a.tamed && !a.dead) mark(a.pos.x, a.pos.z, '#7df0ff', 5);
    const [px, pz] = P(g.player.pos.x, g.player.pos.z);
    c.save(); c.translate(px, pz); c.rotate(Math.PI - g.player.yaw);
    c.beginPath(); c.moveTo(0, -12); c.lineTo(9, 9); c.lineTo(0, 4); c.lineTo(-9, 9); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a1a0a'; c.stroke(); c.restore();
    c.fillStyle = '#ff5a4a'; c.font = 'bold 22px sans-serif'; c.fillText('N', S / 2 - 7, 26);
  }

  confirm(text, onOk, onCancel) {
    const prev = this.modal;
    const m = this.openModal('confirm', `<div class="confirm"><p>${esc(text)}</p><div class="btns">
      <button class="btn alt" id="c-no">${esc(t('cancel'))}</button><button class="btn" id="c-yes">${esc(t('confirm'))}</button></div></div>`, true);
    $(m, '#c-no').addEventListener('click', () => { this.click(); this.closeModal(); if (onCancel) onCancel(); });
    $(m, '#c-yes').addEventListener('click', () => { this.click(); this.closeModal(); if (onOk) onOk(); });
    return prev;
  }

  showDeath(onRespawn) {
    const m = this.openModal('death', `<h2>${esc(t('youDied'))}</h2><p>${esc(t('keepItems'))}</p>
      <div style="margin-top:16px"><button class="btn" id="d-ok" style="width:100%">${esc(t('respawn'))}</button></div>`, true);
    $(m, '#d-ok').addEventListener('click', () => { this.click(); this.closeModal(); onRespawn(); });
  }
}
