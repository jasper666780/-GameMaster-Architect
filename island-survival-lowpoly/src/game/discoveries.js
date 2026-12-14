// Procedural discoveries: treasure maps and finds that wash up on the beach.
//  - Treasure maps come from bosses, sunken chests, solved puzzles and the
//    beach. Each one marks an X near a landmark on one of the wild islands
//    (read the map from the backpack). Dig at the X with a shovel.
//  - Most mornings the sea leaves something on the shore of the island you
//    are on: driftwood, rope, coconuts, coral, now and then a pearl, an old
//    coin or a map in a bottle.
import { t, addStrings } from '../ui/i18n.js';
import { ICONS } from '../ui/icons.js';
import { esc } from '../ui/ui.js';
import { LOCATIONS } from '../world/biomes.js';

const MAP_LOCS = Object.keys(LOCATIONS).filter(l => LOCATIONS[l].kind === 'island' && LOCATIONS[l].sites);
const SKIP_SITE = new Set(['arena', 'gate']);
const BEACH = [['wood', 3, 30], ['rope', 1, 14], ['cloth', 1, 10], ['coconut', 2, 14], ['coral', 1, 8], ['seaweed', 2, 8], ['pearl', 1, 4], ['ancient_coin', 1, 5], ['glass', 1, 4], ['treasure_map', 1, 7]];
const TREASURE = [['ancient_coin', 4, 30], ['gold', 2, 22], ['pearl', 2, 18], ['crystal', 1, 14], ['relic', 1, 10], ['golden_seed', 1, 6]];
const FIND_CHANCE = 0.45;

function pickW(table, rnd = Math.random) {
  let tot = 0; for (const r of table) tot += r[2];
  let x = rnd() * tot;
  for (const r of table) { x -= r[2]; if (x <= 0) return r; }
  return table[0];
}

export class Discoveries {
  constructor(game) {
    this.game = game;
    this.key = 'disc';
    this.name = 'discoveries';
    this.reset();
  }
  reset() { this.maps = []; this.dug = 0; this.finds = 0; this.seq = 0; this.syncT = 0; }
  newGame() { this.reset(); }
  serialize() { return { m: this.maps, d: this.dug, f: this.finds, s: this.seq }; }
  restore(d) {
    this.reset();
    if (!d) return;
    this.maps = (d.m || []).filter(m => m && LOCATIONS[m.loc]);
    this.dug = d.d | 0; this.finds = d.f | 0; this.seq = d.s | 0;
  }
  afterLoad() { this.settle(this.game.world); }
  onWorld(w) { this.settle(w); }

  // ---------------------------------------------------------------- maps
  open() { return this.maps.filter(m => !m.found); }
  owned() {
    const g = this.game, b = g.sailing && g.sailing.boat;
    return g.inv.count('treasure_map') + (b && b.hold ? b.hold.reduce((n, q) => n + (q && q.id === 'treasure_map' ? q.count : 0), 0) : 0);
  }
  // a new X somewhere on the wild islands (known ones first)
  newMap() {
    const g = this.game;
    const known = MAP_LOCS.filter(l => g.known && g.known[l]);
    const pool = known.length && Math.random() < 0.75 ? known : MAP_LOCS;
    const loc = pool[Math.floor(Math.random() * pool.length)];
    const P = LOCATIONS[loc];
    const sites = P.sites.filter(s => !SKIP_SITE.has(s.type) && !s.crater);
    const s = sites[Math.floor(Math.random() * sites.length)];
    const sx = Math.cos(s.a) * s.d * P.R, sz = Math.sin(s.a) * s.d * P.R;
    const a = Math.random() * Math.PI * 2, d = (s.flat || s.r * 0.7) + 3 + Math.random() * 3;
    const m = { id: ++this.seq, loc, site: s.id, x: +(sx + Math.cos(a) * d).toFixed(2), z: +(sz + Math.sin(a) * d).toFixed(2), sx, sz, found: false };
    this.maps.push(m);
    if (g.world.loc === loc) this.settle(g.world);
    return m;
  }
  // make sure an X on the loaded island is on dry land
  settle(w) {
    if (!w || !w.getHeight) return;
    for (const m of this.maps) {
      if (m.found || m.loc !== w.loc || m.ok) continue;
      let { x, z } = m;
      for (let k = 0; k < 30 && w.getHeight(x, z) < 0.5; k++) { x += (m.sx - x) * 0.15; z += (m.sz - z) * 0.15; }
      m.x = +x.toFixed(2); m.z = +z.toFixed(2); m.ok = 1;
    }
  }
  update(dt) {
    // every map in the backpack (or the hold) has an X: new ones get theirs here
    this.syncT -= dt;
    if (this.syncT > 0) return;
    this.syncT = 1;
    const n = this.owned(), open = this.open().length;
    for (let i = open; i < n; i++) { this.newMap(); if (i === open) this.game.toast('mapNew', null, 'good'); }
  }
  nearMap(P) { const loc = this.game.world.loc; return this.maps.find(m => !m.found && m.loc === loc && Math.hypot(P.x - m.x, P.z - m.z) < 2.4); }
  actions(add, P, mode) {
    if (mode !== 'land') return;
    const m = this.nearMap(P);
    if (!m) return;
    const g = this.game;
    add('digTreasure', t('digTreasure'), { img: ICONS.shovel, off: g.inv.toolSlot('shovel') < 0, offMsg: 'needShovel', run: () => this.dig(m) });
  }
  dig(m) {
    const g = this.game, slot = g.inv.toolSlot('shovel');
    if (slot < 0) { g.audio.play('error'); g.toast('needShovel', null, 'bad'); return; }
    if (g.player.anim.busy) return;
    g.equip(slot);
    g.faceToward(m.x, m.z);
    g.startAction('dig', { type: 'call', fn: () => this.finishDig(m), ref: g.inv.slots[slot] });
  }
  finishDig(m) {
    const g = this.game;
    if (m.found || Math.hypot(g.player.pos.x - m.x, g.player.pos.z - m.z) > 3) return;
    const y = g.world.getHeight(m.x, m.z);
    g.audio.play('dig', { at: { x: m.x, y, z: m.z } });
    g.fx.burst('dust', { x: m.x, y: y + 0.3, z: m.z, color: 0xc8b088 }, 14);
    m.found = true;
    this.dug++;
    if (g.inv.count('treasure_map') > 0) g.inv.remove('treasure_map', 1);
    g.audio.play('chestOpen');
    g.addCoins(40 + Math.floor(Math.random() * 50));
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const [id, k] = pickW(TREASURE); g.give(id, k, { x: m.x, y: y + 0.5, z: m.z }); }
    g.fx.burst('sparkle', { x: m.x, y: y + 0.8, z: m.z }, 20);
    g.ui.discover(t('treasureDug'), t('treasureDugSub', { n: this.dug }));
    g.emit('treasure', 'map');
    const slot = g.inv.toolSlot('shovel');
    if (slot >= 0) g.wearTool(g.inv.slots[slot]);
    g.ui.dirty = true;
  }

  // ---------------------------------------------------------------- reading a map
  useLabel(id) { return id === 'treasure_map' ? t('readMap') : null; }
  useItem(s) {
    if (s.id !== 'treasure_map') return false;
    this.update(1);
    this.showMaps();
    return true;
  }
  showMaps() {
    const g = this.game, ui = g.ui, list = this.open().slice().reverse();
    const m = ui.openModal('tmap', ui.head(t('treasure_map')) + `<div class="scroll">${list.length ? list.map(q => `<div class="tmap"><canvas width="600" height="440" data-m="${q.id}"></canvas>
      <p><b>${esc(t('loc_' + q.loc))}</b><br><small>${esc(t('mapNear', { x: t('lm_' + q.site) }))}${g.world.loc === q.loc ? ' · ' + esc(t('mapHere')) : ''}</small></p></div>`).join('') : `<p class="muted">${esc(t('noMaps'))}</p>`}</div>`);
    for (const c of m.querySelectorAll('canvas[data-m]')) this.drawMap(c, this.maps.find(q => q.id === +c.dataset.m));
  }
  // a hand-drawn sketch of the island: coast, landmarks and the X
  drawMap(c, q) {
    if (!q) return;
    const P = LOCATIONS[q.loc], ctx = c.getContext('2d'), W = 300, H = 220;
    ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    ctx.fillStyle = '#e8d6a8'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,90,50,.25)'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, 20 + i * 38); ctx.bezierCurveTo(W * 0.3, 10 + i * 38, W * 0.7, 34 + i * 38, W, 18 + i * 38); ctx.stroke(); }
    const S = (Math.min(W, H) * 0.42) / P.R, cx = W / 2, cy = H / 2;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * Math.PI * 2, r = P.R * (0.92 + 0.08 * Math.sin(a * 3 + P.seed) + 0.05 * Math.sin(a * 7 + P.seed * 0.3));
      const x = cx + Math.cos(a) * r * S, y = cy + Math.sin(a) * r * S;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.fillStyle = '#c8b27a'; ctx.fill(); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
    for (const s of P.sites) {
      const x = cx + Math.cos(s.a) * s.d * P.R * S, y = cy + Math.sin(s.a) * s.d * P.R * S;
      ctx.fillStyle = s.id === q.site ? '#5a2a10' : 'rgba(90,60,30,.55)';
      ctx.beginPath(); ctx.arc(x, y, s.id === q.site ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
      if (s.id === q.site) ctx.fillText(t('lm_' + s.id), x, y - 8);
    }
    const x = cx + q.x * S, y = cy + q.z * S;
    ctx.strokeStyle = '#c81e1e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke();
    ctx.fillStyle = '#5a3a1a'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('N', W - 18, 18);
    ctx.beginPath(); ctx.moveTo(W - 18, 22); ctx.lineTo(W - 22, 34); ctx.lineTo(W - 14, 34); ctx.closePath(); ctx.fill();
  }
  mapDots(dot) { const loc = this.game.world.loc; for (const m of this.maps) if (!m.found && m.loc === loc) dot(m.x, m.z, '#ff3030', 3.5); }

  // ---------------------------------------------------------------- the beach
  onDay() {
    const g = this.game;
    if (!g.world || LOCATIONS[g.world.loc].kind !== 'island' || Math.random() > FIND_CHANCE) return;
    this.washUp(1 + Math.floor(Math.random() * 3));
  }
  washUp(n) {
    const g = this.game, w = g.world;
    let put = 0;
    for (let i = 0; i < n; i++) {
      const p = this.beachSpot(w);
      if (!p) continue;
      const [id, k] = pickW(BEACH);
      g.drops.spawn(id, p.x, p.y + 0.4, p.z, { count: k, vx: 0, vy: 0.5, vz: 0 });
      put++;
    }
    if (put) { this.finds += put; if (g.state === 'playing') g.toast('washedUp', null, 'good'); g.emit('washedUp', put); }
    return put;
  }
  beachSpot(w) {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a);
      for (let r = 150; r > 8; r -= 1) {
        const h = w.getHeight(cx * r, sz * r);
        if (h >= 0.25) {
          if (h > 1.6) break;
          if (w.dock && Math.hypot(cx * r - w.dock.land.x, sz * r - w.dock.land.z) < 6) break;
          return { x: cx * r, z: sz * r, y: h };
        }
      }
    }
    return null;
  }
  onEvent(ev, a) {
    const g = this.game;
    if (ev === 'bossDefeated') g.give('treasure_map', 1);
    else if (ev === 'treasure' && a !== 'map' && Math.random() < 0.3) g.give('treasure_map', 1);
    else if (ev === 'puzzle') g.give('treasure_map', 1);
  }
  journalLine() { return t('mapsLine', { n: this.open().length, d: this.dug }); }
}

addStrings({
  readMap: ['Read the map', '查看地图'],
  mapNew: ['A treasure map! Read it from your backpack.', '一张藏宝图！在背包里查看它。'],
  mapNear: ['The X is near: {x}', 'X 标记在附近：{x}'],
  mapHere: ['You are on this island', '你就在这座岛上'],
  noMaps: ['You have no treasure maps.', '你没有藏宝图。'],
  digTreasure: ['Dig for treasure', '挖掘宝藏'],
  treasureDug: ['Buried treasure!', '埋藏的宝藏！'],
  treasureDugSub: ['Treasures dug up: {n}', '已挖出宝藏：{n}'],
  washedUp: ['Something has washed up on the beach.', '有东西被冲上了海滩。'],
  mapsLine: ['Treasure maps: {n} to dig · {d} dug up', '藏宝图：{n} 张待挖 · 已挖 {d} 处'],
  d_treasure_map: ['An old map with an X on it. Read it to see where to dig.', '一张画着 X 的旧地图。查看它就知道在哪里挖。'],
  treasure_map: ['Treasure Map', '藏宝图'],
});
