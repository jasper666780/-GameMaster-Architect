// Buildings placed by the player that have a job: farm plots, pens,
// cooking stations, workshops, huts, the headquarters… Systems register
// their kinds with a definition; this system places them (through the build
// menu and the placer), saves them per island, shows their panel (level,
// upgrade, what it does, dismantle) and routes actions and daily ticks.
//
// def = { cost, levels: [costL2, costL3…], place: {hw, hd, floor}, r (collider radius, 0 = walkable),
//         range, sys, geo(level, s), build?(s, group), refresh?(s), actions?(s, add), panel?(s) → html,
//         bind?(s, el), onDay?(s, day), update?(s, dt), init?(s), info?(s) → short status }
import * as THREE from 'three';
import { flatMaterial } from '../core/lowpoly.js';
import { registerPlaceable } from './buildings.js';
import { RECIPES } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH, iconSource } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

export class Structures {
  constructor(game) {
    this.game = game;
    this.name = 'structures';
    this.key = 'st';
    this.defs = {};
    this.list = [];
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.uid = 1;
  }
  // ---------------------------------------------------------------- registry
  register(kind, def) {
    def.kind = kind;
    def.levels = def.levels || [];
    this.defs[kind] = def;
    iconSource(kind, () => new THREE.Mesh(def.geo(def.iconLevel || 1, null), flatMaterial()), [1, 0.85, 1.3], 0.6);
    const hw = (def.place && def.place.hw) || 1, hd = (def.place && def.place.hd) || 1;
    registerPlaceable(kind, { dist: Math.max(2.2, Math.max(hw, hd) + 1.6), hw, hd, slope: (def.place && def.place.slope) || 1.0, floor: def.place && def.place.floor, probeR: 0.5 }, () => [def.geo(1, null)]);
    if (!def.noRecipe && !RECIPES.some(r => r.id === kind)) RECIPES.push({ id: kind, cat: 'build', cost: def.cost, kind: 'place', sys: def.sys, need: def.need, where: def.where });
  }

  // ---------------------------------------------------------------- instances
  // quiet: set up by the game itself (a head start), not built by the player
  place(kind, x, z, ry, y, quiet = false, level = 1) {
    const s = { uid: this.uid++, kind, x, z, y, ry, level, data: {} };
    const def = this.defs[kind];
    if (def.init) def.init(s);
    this.spawn(s);
    this.list.push(s);
    if (!quiet) this.game.emit('structure', kind);
    return s;
  }
  spawn(s) {
    const def = this.defs[s.kind], g = this.game;
    const root = new THREE.Group();
    root.position.set(s.x, s.y, s.z);
    root.rotation.y = s.ry;
    s.root = root;
    s.mesh = new THREE.Mesh(def.geo(s.level, s), flatMaterial());
    s.mesh.castShadow = true; s.mesh.receiveShadow = true;
    root.add(s.mesh);
    if (def.build) def.build(s, root);
    root.userData.sys = { pos: new THREE.Vector3(s.x, s.y, s.z), range: (def.range || 2.2) + 0.6, interact: () => this.interact(s), valid: () => this.list.includes(s) };
    s.mesh.userData.sys = root.userData.sys;
    this.group.add(root);
    if (def.r) {
      const hw = def.place.hw, hd = def.place.hd, c = Math.abs(Math.cos(s.ry)) > 0.5;
      const w = c ? hw : hd, d = c ? hd : hw;
      s.collider = def.round ? g.world.colliders.addCircle(s.x, s.z, def.r) : g.world.colliders.addBox(s.x - w * def.r, s.x + w * def.r, s.z - d * def.r, s.z + d * def.r);
    }
    if (def.refresh) def.refresh(s);
  }
  despawn(s) {
    if (s.collider) this.game.world.colliders.remove(s.collider);
    s.collider = null;
    if (s.root) {
      s.root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      s.root.removeFromParent();
    }
    if (this.defs[s.kind].unload) this.defs[s.kind].unload(s);
  }
  rebuild(s) { this.despawn(s); this.spawn(s); }
  remove(s) { this.despawn(s); this.list.splice(this.list.indexOf(s), 1); }
  overlaps(x, z, r) {
    for (const s of this.list) {
      const d = this.defs[s.kind], R = Math.max(d.place.hw, d.place.hd);
      if (Math.hypot(s.x - x, s.z - z) < R + r - 0.2) return true;
    }
    return false;
  }
  count(kind) { return this.list.filter(s => s.kind === kind).length; }
  near(kind, x, z, r) { return this.list.filter(s => s.kind === kind && Math.hypot(s.x - x, s.z - z) < r); }
  nearestOf(kind, r = 4) {
    const P = this.game.player.pos;
    let best = null, bd = r;
    for (const s of this.list) if (s.kind === kind) { const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  // ---------------------------------------------------------------- save
  serializeLoc() {
    return { day: this.game.world.sky.day, list: this.list.map(s => ({ k: s.kind, x: +s.x.toFixed(2), z: +s.z.toFixed(2), y: +s.y.toFixed(2), ry: +s.ry.toFixed(3), lv: s.level, d: s.data })) };
  }
  restoreLoc(d) {
    this.clearLoc();
    if (!d) return;
    for (const o of d.list || []) {
      if (!this.defs[o.k]) continue;
      const s = { uid: this.uid++, kind: o.k, x: o.x, z: o.z, y: o.y, ry: o.ry, level: o.lv || 1, data: o.d || {} };
      this.spawn(s);
      this.list.push(s);
    }
    // the days that passed while we were away
    const away = Math.min(30, Math.max(0, this.game.world.sky.day - (d.day || this.game.world.sky.day)));
    for (let k = 1; k <= away; k++) this.dayTick((d.day || 0) + k, true);
  }
  clearLoc() { for (const s of this.list) this.despawn(s); this.list = []; }
  newGame() { this.clearLoc(); }

  // ---------------------------------------------------------------- time
  onDay(day) { this.dayTick(day, false); }
  dayTick(day, away) {
    for (const s of this.list) { const d = this.defs[s.kind]; if (d.onDay) d.onDay(s, day, away); if (d.refresh) d.refresh(s); }
    for (const sy of this.game.systems) if (sy.afterStructuresDay) sy.afterStructuresDay(day, away);
  }
  update(dt) { for (const s of this.list) { const d = this.defs[s.kind]; if (d.update) d.update(s, dt); } }

  // ---------------------------------------------------------------- interaction
  nearest(P) {
    let best = null, bd = Infinity;
    for (const s of this.list) {
      const def = this.defs[s.kind];
      const d = Math.hypot(s.x - P.x, s.z - P.z) - (def.range || 2.2);
      if (d < 0 && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  actions(add, P, mode) {
    if (mode !== 'land' || this.game.placing) return;
    const s = this.nearest(P);
    if (!s) return;
    const def = this.defs[s.kind];
    if (this.broken(s)) add('repairSt', t('repairX', { x: t(s.kind) }), { glyph: GLYPH.craft, pri: 9, run: () => this.openPanel(s) });
    else if (def.actions) def.actions(s, add);
    add('manage', t('manageX', { x: t(s.kind) }), { img: ICONS[s.kind] || '', glyph: ICONS[s.kind] ? null : GLYPH.craft, pri: 1, run: () => this.openPanel(s) });
  }
  interact(s) {
    const def = this.defs[s.kind];
    const opts = [];
    if (def.actions) def.actions(s, (id, label, o) => opts.push({ id, ...o }));
    const first = opts.find(o => !o.off);
    if (first) first.run(); else this.openPanel(s);
  }
  // storms and lightning damage buildings; badly damaged ones stop working until repaired
  broken(s) { return (s.data.dmg || 0) >= 60; }
  repairCost(s) { const d = s.data.dmg || 0; return d > 0 ? { wood: Math.max(1, Math.ceil(d / 12)), ...(d >= 50 ? { stone: Math.ceil(d / 25) } : {}) } : null; }
  repair(s) {
    const g = this.game, cost = this.repairCost(s);
    if (!cost) return;
    if (!g.inv.pay(cost)) { g.audio.play('error'); g.toast('notEnough', null, 'bad'); return; }
    s.data.dmg = 0;
    if (this.defs[s.kind].refresh) this.defs[s.kind].refresh(s);
    g.audio.play('craft'); g.toast('repaired', { x: t(s.kind) }, 'good');
    g.emit('repair', s.kind);
  }
  upgradeCost(s) { return this.defs[s.kind].levels[s.level - 1] || null; }
  upgrade(s) {
    const g = this.game, cost = this.upgradeCost(s);
    if (!cost) return;
    if (!g.inv.pay(cost)) { g.audio.play('error'); g.toast('notEnough', null, 'bad'); return; }
    s.level++;
    this.rebuild(s);
    g.audio.play('levelUp');
    g.fx.burst('sparkle', { x: s.x, y: s.y + 1.5, z: s.z }, 20);
    g.toast('upgradedTo', { x: t(s.kind), n: s.level }, 'good');
    g.emit('upgrade', s.kind, s.level);
    g.saveGame(false, true);
  }
  dismantle(s) {
    const g = this.game, def = this.defs[s.kind];
    if (def.beforeDismantle && def.beforeDismantle(s) === false) return;
    for (const [id, n] of Object.entries(def.cost)) { const k = Math.floor(n / 2); if (k > 0) g.give(id, k); }
    this.remove(s);
    g.audio.play('chop');
    g.toast('dismantled', { x: t(s.kind) });
    g.saveGame(false, true);
  }
  openPanel(s) {
    const g = this.game, ui = g.ui, def = this.defs[s.kind];
    const render = () => {
      const m = ui.modals.querySelector('#structure');
      if (!m) return;
      const cost = this.upgradeCost(s), maxLv = def.levels.length + 1;
      const costs = cost ? Object.entries(cost).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${g.inv.count(id)}/${n}</span>`).join('') : '';
      m.querySelector('.stbody').innerHTML = `<div class="row-card"><img class="big" src="${ICONS[s.kind] || ''}" alt=""><div class="rc-main"><b>${esc(t(s.kind))} · ${esc(t('level', { n: s.level }))}${maxLv > 1 ? ' / ' + maxLv : ''}</b><small>${esc(t('d_' + s.kind))}</small>${def.info ? `<small class="good">${esc(def.info(s))}</small>` : ''}</div></div>
        ${s.data.dmg ? (() => { const rc = this.repairCost(s); return `<div class="row-card hl"><div class="rc-main"><b class="${this.broken(s) ? 'bad' : ''}">${esc(t('condition', { n: Math.round(100 - s.data.dmg) }))}${this.broken(s) ? ' — ' + esc(t('brokenNote')) : ''}</b><div class="costs">${Object.entries(rc).map(([id, n]) => `<span class="cost ${g.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${ICONS[id] || ''}" alt="">${esc(t(id))} ${g.inv.count(id)}/${n}</span>`).join('')}</div></div><div class="btnrow"><button class="btn small" data-rep ${g.inv.has(rc) ? '' : 'disabled'}>${esc(t('repairBtn'))}</button></div></div>`; })() : ''}
        ${def.panel ? `<div class="stcustom">${def.panel(s)}</div>` : ''}
        ${cost ? `<div class="row-card"><div class="rc-main"><b>${esc(t('upgradeTo', { n: s.level + 1 }))}</b><small>${esc(t('lvl_' + s.kind + '_' + (s.level + 1)))}</small><div class="costs">${costs}</div></div><div class="btnrow"><button class="btn small" data-up ${g.inv.has(cost) ? '' : 'disabled'}>${esc(t('upgradeBtn'))}</button></div></div>` : ''}
        <div class="btnrow"><button class="btn small alt" data-dis>${esc(t('dismantle'))}</button></div>`;
      const rp = m.querySelector('[data-rep]'); if (rp) rp.addEventListener('click', () => { ui.click(); this.repair(s); render(); });
      const up = m.querySelector('[data-up]'); if (up) up.addEventListener('click', () => { ui.click(); this.upgrade(s); render(); });
      m.querySelector('[data-dis]').addEventListener('click', () => { ui.click(); ui.confirm(t('dismantleQ', { x: t(s.kind) }), () => { ui.closeModal(); this.dismantle(s); }); });
      if (def.bind) def.bind(s, m.querySelector('.stcustom'), render);
    };
    ui.openModal('structure', ui.head(t(s.kind)) + '<div class="stbody scroll"></div>');
    render();
    this.panelRender = render;
  }
}

addStrings({
  upgradeBtn: ['Upgrade', '升级'], repairBtn: ['Repair', '修理'], repaired: ['{x} repaired.', '{x}修好了。'],
  repairX: ['Repair the {x}', '修理{x}'],
  condition: ['Condition {n}%', '完好度 {n}%'], brokenNote: ['too damaged to work', '损坏严重，无法工作'],
  manageX: ['{x}…', '{x}…'], upgradeTo: ['Upgrade to level {n}', '升级到{n}级'], upgradedTo: ['{x} upgraded to level {n}!', '{x}升到了{n}级！'],
  dismantle: ['Dismantle (half refund)', '拆除（返还一半）'], dismantleQ: ['Dismantle the {x}?', '拆除{x}？'], dismantled: ['{x} dismantled.', '已拆除{x}。'],
});
