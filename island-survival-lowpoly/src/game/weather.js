// Seasons and weather. The year has four seasons of SEASON_DAYS days. The
// weather changes every few hours and depends on the season and the island's
// climate: clear, cloudy, rain, storm (lightning), hurricane, fog, heat wave,
// snow, rough seas — plus drought (several dry days) and floods (after heavy
// rain on low islands). Weather is felt everywhere: it wets and chills the
// player, waters crops, fills rain barrels, burns fires down, damages
// buildings and moored boats, changes sailing (rafts stay in port in storms)
// and voyage events.
import * as THREE from 'three';
import { windUniforms } from '../core/lowpoly.js';
import { RNG, clamp, damp } from '../core/math.js';
import { t, addStrings } from '../ui/i18n.js';
import { GLYPH } from '../ui/icons.js';

export const SEASON_DAYS = 6;
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
// weights per season; islands shift them
const TABLE = {
  spring: { clear: 4, cloudy: 3, rain: 4, storm: 1, fog: 2, rough: 1 },
  summer: { clear: 6, cloudy: 2, rain: 1.5, storm: 1.5, heat: 2.5, hurricane: 0.5, rough: 1 },
  autumn: { clear: 3, cloudy: 3, rain: 3, storm: 2, fog: 2, hurricane: 0.5, rough: 2 },
  winter: { clear: 3, cloudy: 3, rain: 2, storm: 1.5, fog: 1, snow: 2, rough: 2 },
};
const CLIMATE = {
  desert: { heat: 4, rain: 0.2, storm: 0.3, snow: 0, fog: 0.2 },
  frozen: { snow: 5, rain: 0, heat: 0, fog: 1.5 },
  swamp: { rain: 2, fog: 2, heat: 0.5, snow: 0 },
  jungle: { rain: 1.6, storm: 1.3, snow: 0 },
  volcanic: { heat: 2, snow: 0, rain: 0.6 },
  home: { snow: 0.15 }, city: { snow: 0.3 }, ancient: { fog: 1.6, snow: 0.2 },
};
// what each weather does: overcast (0..1), rain (0..1), wind, fog, temperature
export const WX = {
  clear: { over: 0, rain: 0, wind: 1, fog: 1, temp: 0, hours: [5, 10] },
  cloudy: { over: 0.45, rain: 0, wind: 1.3, fog: 0.85, temp: -0.2, hours: [3, 7] },
  rain: { over: 0.7, rain: 0.6, wind: 1.6, fog: 0.55, temp: -0.6, hours: [2, 5] },
  storm: { over: 0.9, rain: 1, wind: 2.6, fog: 0.4, temp: -1, hours: [2, 4], lightning: true },
  hurricane: { over: 1, rain: 1, wind: 3.6, fog: 0.3, temp: -1, hours: [3, 4], lightning: true },
  fog: { over: 0.35, rain: 0, wind: 0.6, fog: 0.12, temp: -0.3, hours: [2, 5] },
  heat: { over: 0, rain: 0, wind: 0.7, fog: 0.9, temp: 1.6, hours: [5, 9] },
  snow: { over: 0.6, rain: 0.5, wind: 1.4, fog: 0.45, temp: -1.4, hours: [3, 6], snow: true },
  rough: { over: 0.3, rain: 0, wind: 2.4, fog: 0.9, temp: -0.3, hours: [3, 6] },
};

export class Weather {
  constructor(game) {
    this.game = game;
    this.name = 'weather';
    this.key = 'wx';
    this.cur = 'clear'; this.left = 6 * 20; this.next = null;
    this.mix = { over: 0, rain: 0, wind: 1, fog: 1 };
    this.dryDays = 0; this.wetToday = 0; this.drought = false; this.flood = 0;
    this.flash = 0; this.boltT = 5;
    this.buildRain(game.scene);
  }
  buildRain(scene) {
    const N = 1400;
    const pos = new Float32Array(N * 6);
    this.drops = [];
    for (let i = 0; i < N; i++) this.drops.push({ x: (Math.random() - 0.5) * 44, y: Math.random() * 30, z: (Math.random() - 0.5) * 44, v: 18 + Math.random() * 8 });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainMat = new THREE.LineBasicMaterial({ color: 0xbfd8ee, transparent: true, opacity: 0.45, depthWrite: false });
    this.rain = new THREE.LineSegments(g, this.rainMat);
    this.rain.frustumCulled = false; this.rain.visible = false;
    scene.add(this.rain);
  }

  // ---------------------------------------------------------------- state
  season(day = this.game.world.sky.day) { return SEASONS[Math.floor((day - 1) / SEASON_DAYS) % 4]; }
  seasonDay(day = this.game.world.sky.day) { return ((day - 1) % SEASON_DAYS) + 1; }
  serialize() { return { cur: this.cur, left: Math.round(this.left), next: this.next, dry: this.dryDays, wet: this.wetToday, drought: this.drought, flood: this.flood }; }
  restore(d) {
    if (!d) { this.cur = 'clear'; this.left = 120; this.next = null; this.dryDays = 0; this.drought = false; this.flood = 0; return; }
    this.cur = WX[d.cur] ? d.cur : 'clear'; this.left = d.left || 120; this.next = d.next || null;
    this.dryDays = d.dry || 0; this.wetToday = d.wet || 0; this.drought = !!d.drought; this.flood = d.flood || 0;
    const W = WX[this.cur]; this.mix = { over: W.over, rain: W.rain, wind: W.wind, fog: W.fog };
  }
  newGame() { this.restore(null); this.cur = 'clear'; this.left = 8 * 20; }
  // the weather of a newly visited island
  onWorld() { if (this.game.state === 'playing') this.roll(true); }
  pick(rng) {
    const g = this.game, base = { ...TABLE[this.season()] }, cl = CLIMATE[g.world.loc] || {};
    for (const [k, m] of Object.entries(cl)) base[k] = (base[k] || 0.5) * m;
    if (g.world.loc !== 'frozen' && this.season() !== 'winter') delete base.snow;
    if (this.drought) { base.rain = (base.rain || 0) * 0.2; base.storm = (base.storm || 0) * 0.3; }
    // the very first days are gentle
    if (g.world.sky.day <= 2) { delete base.storm; delete base.hurricane; delete base.rough; }
    // once the Heart of the Isles is restored, hurricanes no longer form and storms are rarer
    if (g.flags && g.flags.storyDone) { delete base.hurricane; if (base.storm) base.storm *= 0.5; }
    let tot = 0; for (const v of Object.values(base)) tot += v;
    let r = rng() * tot;
    for (const [k, v] of Object.entries(base)) { r -= v; if (r <= 0) return k; }
    return 'clear';
  }
  roll(now) {
    const id = this.next || this.pick(Math.random);
    this.next = this.pick(Math.random);
    if (this.next === 'hurricane' && id === 'hurricane') this.next = 'rain';
    this.set(id, now);
  }
  set(id, now) {
    const g = this.game, W = WX[id], was = this.cur;
    this.cur = id;
    this.left = (W.hours[0] + Math.random() * (W.hours[1] - W.hours[0])) * 20;
    if (now) this.mix = { over: W.over, rain: W.rain, wind: W.wind, fog: W.fog };
    if (W.rain > 0.3) this.wetToday++;
    if (was !== id && g.state === 'playing') g.toast('wx_' + id + '_start', null, id === 'storm' || id === 'hurricane' ? 'bad' : null);
    if (this.next === 'hurricane' && g.state === 'playing') g.toast('hurricaneWarn', null, 'bad');
    if (id === 'hurricane') this.hurricaneHits();
    if (id === 'storm') this.stormHits();
    g.emit('weather', id);
    g.ui.dirty = true;
  }
  onDay(day) {
    // droughts build up over dry summer days; heavy rain can flood low islands
    if (this.wetToday === 0) this.dryDays++; else this.dryDays = 0;
    const wasDrought = this.drought;
    this.drought = this.dryDays >= 3 && (this.season(day) === 'summer' || this.game.world.loc === 'desert');
    if (this.drought && !wasDrought) this.game.toast('droughtStart', null, 'bad');
    if (!this.drought && wasDrought) this.game.toast('droughtEnd', null, 'good');
    const lowIsland = ['swamp', 'home', 'jungle'].includes(this.game.world.loc);
    this.flood = this.wetToday >= 3 && lowIsland ? 1 : 0;
    if (this.flood) { this.game.toast('floodStart', null, 'bad'); this.game.emit('flood'); }
    this.wetToday = 0;
    if (this.seasonDay(day) === 1) this.game.toast('seasonStart', { x: t('season_' + this.season(day)) }, 'good');
  }
  onTimeSkip(h) { this.left -= h * 20; if (this.left <= 0) this.roll(true); }

  // ---------------------------------------------------------------- effects queried by other systems
  raining() { return this.mix.rain > 0.25 && !WX[this.cur].snow; }
  snowing() { return !!WX[this.cur].snow; }
  stormy() { return this.cur === 'storm' || this.cur === 'hurricane'; }
  tempMod() {
    const s = this.season();
    return WX[this.cur].temp + (s === 'winter' ? -1 : s === 'summer' ? 0.6 : s === 'autumn' ? -0.3 : 0);
  }
  // rafts stay in port in storms and rough seas; nothing sails in a hurricane
  blocksSailing(tier = 1) {
    tier += this.game.modAdd('stormTier');
    if (this.cur === 'hurricane') return true;
    if ((this.cur === 'storm' || this.cur === 'rough') && tier <= 1) return true;
    return false;
  }
  voyageRisk() { return this.cur === 'storm' ? 2 : this.cur === 'rough' ? 1.6 : this.cur === 'fog' ? 1.3 : 1; }
  cropWaterMul() { return this.cur === 'heat' || this.drought ? 2 : 1; }

  // storms and hurricanes damage what is outside
  stormHits() {
    const g = this.game;
    const s = g.sailing;
    if (s && s.boat && !s.aboard && g.world.loc !== 'city' && !g.flags.harbourCrane) { s.boat.hp = Math.max(5, s.boat.hp - 8 * g.modMul('hull')); }
  }
  hurricaneHits() {
    const g = this.game;
    const s = g.sailing;
    if (s && s.boat && !s.aboard) s.boat.hp = Math.max(5, s.boat.hp - (g.world.loc === 'city' || g.flags.harbourCrane ? 6 : 25) * g.modMul('hull'));
    let hit = 0;
    if (g.structures) for (const st of g.structures.list) {
      if (st.kind === 'greenhouse' || Math.random() < 0.5) continue;
      st.data.dmg = Math.min(100, (st.data.dmg || 0) + (30 + Math.random() * 30) * g.modMul('storm')); hit++;
      if (g.structures.defs[st.kind].refresh) g.structures.defs[st.kind].refresh(st);
    }
    if (hit) g.toast('hurricaneDamage', { n: hit }, 'bad');
    g.emit('hurricane');
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game, w = g.world, sky = w.sky;
    if (g.state === 'playing') {
      this.left -= dt;
      if (this.left <= 0) this.roll(false);
    }
    const W = WX[this.cur];
    // blend toward the current weather
    const k = Math.min(1, dt * 0.25);
    for (const p of ['over', 'rain', 'wind', 'fog']) this.mix[p] += (W[p] - this.mix[p]) * k;
    const m = this.mix;
    // sky and light
    const grey = this._grey || (this._grey = new THREE.Color(0x6a7480));
    sky.uniforms.uZenith.value.lerp(grey, m.over * 0.65);
    sky.uniforms.uHorizon.value.lerp(grey, m.over * 0.55);
    sky.sun.intensity *= 1 - m.over * 0.82;
    sky.hemi.intensity *= 1 - m.over * 0.35;
    if (sky.cloudMat) sky.cloudMat.color.lerp(grey, m.over * 0.6);
    const f = g.scene.fog;
    f.color.lerp(grey, m.over * 0.5);
    f.near = 90 * m.fog; f.far = 420 * Math.max(0.18, m.fog);
    if (this.cur === 'fog') { f.near = 6 + 84 * (m.fog - 0.12); f.far = 70 + 350 * (m.fog - 0.12); }
    windUniforms.uWind.value = m.wind;
    // lightning
    if (W.lightning && g.state === 'playing') {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.boltT = 4 + Math.random() * 9; this.bolt(); }
    }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 3); sky.hemi.intensity += this.flash * 4; }
    // rain / snow streaks around the camera
    const cam = g.camera.position;
    const vis = m.rain > 0.05 && !(g.diving && g.diving.diving && g.player.pos.y < -2);
    this.rain.visible = vis;
    if (vis) {
      const arr = this.rain.geometry.attributes.position.array, snow = !!W.snow;
      const n = Math.floor(this.drops.length * Math.min(1, m.rain * 1.2));
      const slant = (m.wind - 1) * 0.12;
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        d.y -= d.v * dt * (snow ? 0.12 : 1);
        if (snow) { d.x += Math.sin(g.elapsed + i) * dt * 0.6; }
        if (d.y < -2) { d.y = 26 + Math.random() * 6; d.x = (Math.random() - 0.5) * 44; d.z = (Math.random() - 0.5) * 44; }
        const o = i * 6;
        if (i >= n) { arr[o] = arr[o + 3] = 0; arr[o + 1] = arr[o + 4] = -999; arr[o + 2] = arr[o + 5] = 0; continue; }
        const x = cam.x + d.x, y = cam.y - 10 + d.y, z = cam.z + d.z;
        const len = snow ? 0.14 : 1.4;
        arr[o] = x; arr[o + 1] = y; arr[o + 2] = z;
        arr[o + 3] = x + slant * len; arr[o + 4] = y + len; arr[o + 5] = z;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.rainMat.color.set(snow ? 0xffffff : 0xdceaf8);
      this.rainMat.opacity = snow ? 0.95 : 0.4 + m.rain * 0.4;
    }
    if (g.audio.setRain) g.audio.setRain(this.raining() ? m.rain : 0, m.wind);
    // fires burn down faster in the rain
    if (this.raining()) for (const fi of g.fires) if (fi.fuel > 0 && !fi.eternal) fi.fuel = Math.max(0, fi.fuel - dt * m.rain * (this.stormy() ? 1.5 : 0.6));
    // floods: the sea creeps up a little
    const wl = w.water && w.water.mesh;
    if (wl) wl.position.y = damp(wl.position.y, this.flood && this.raining() ? 0.3 : 0, 0.3, dt);
  }
  bolt() {
    const g = this.game, P = g.player.pos;
    this.flash = 1;
    const a = Math.random() * 6.28, d = 25 + Math.random() * 50;
    const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
    setTimeout(() => g.audio.play('thunder'), 300 + d * 8);
    // a strike near buildings can damage one
    if (g.structures && Math.random() < 0.12) {
      const s = g.structures.list.find(s => Math.hypot(s.x - x, s.z - z) < 12 && s.kind !== 'greenhouse');
      if (s) { s.data.dmg = Math.min(100, (s.data.dmg || 0) + 25); g.toast('lightningHit', { x: t(s.kind) }, 'bad'); }
    }
    if (g.fx && g.world.getHeight(x, z) > 0) g.fx.burst('dust', { x, y: g.world.getHeight(x, z) + 0.5, z, spread: 1 }, 8);
  }
  hudChips() {
    const id = this.cur;
    const icon = id === 'clear' || id === 'heat' ? GLYPH.sun : id === 'storm' || id === 'hurricane' ? GLYPH.bolt : GLYPH.drop;
    const warn = id === 'storm' || id === 'hurricane' || this.drought || this.flood;
    return `<span class="chip ${warn ? 'warn' : ''}">${icon}${t('wx_' + id)} · ${t('season_' + this.season())} ${this.seasonDay()}/${SEASON_DAYS}${this.drought ? ' · ' + t('drought') : ''}${this.flood ? ' · ' + t('flood') : ''}</span>`;
  }
  forecast() { return this.next ? t('wx_' + this.next) : t('wx_clear'); }
}

addStrings({
  season_spring: ['Spring', '春'], season_summer: ['Summer', '夏'], season_autumn: ['Autumn', '秋'], season_winter: ['Winter', '冬'],
  seasonStart: ['A new season begins: {x}', '新的季节开始了：{x}'],
  wx_clear: ['Clear', '晴'], wx_cloudy: ['Cloudy', '多云'], wx_rain: ['Rain', '雨'], wx_storm: ['Storm', '暴风雨'], wx_hurricane: ['Hurricane', '飓风'],
  wx_fog: ['Fog', '雾'], wx_heat: ['Heat wave', '热浪'], wx_snow: ['Snow', '雪'], wx_rough: ['Rough seas', '风浪'],
  wx_clear_start: ['The sky clears.', '天放晴了。'], wx_cloudy_start: ['Clouds roll in.', '云层聚了过来。'], wx_rain_start: ['It starts to rain.', '下雨了。'],
  wx_storm_start: ['A storm breaks! Lightning and high waves — rafts stay in port.', '暴风雨来了！电闪雷鸣，浪很高——木筏无法出港。'],
  wx_hurricane_start: ['HURRICANE! Take shelter. Nothing can sail.', '飓风来袭！快找地方躲避，任何船都不能出海。'],
  wx_fog_start: ['A thick fog rolls in.', '浓雾弥漫。'], wx_heat_start: ['A heat wave. Drink plenty and stay in the shade.', '热浪来袭。多喝水，待在阴凉处。'],
  wx_snow_start: ['Snow begins to fall.', '开始下雪了。'], wx_rough_start: ['The wind whips up rough seas. Rafts stay in port.', '狂风掀起巨浪，木筏无法出港。'],
  hurricaneWarn: ['The barometer drops… a hurricane is coming!', '气压骤降……飓风要来了！'],
  hurricaneDamage: ['The hurricane damaged {n} buildings. Repair them in their panels.', '飓风损坏了{n}座建筑，在建筑面板中修理。'],
  lightningHit: ['Lightning struck your {x}!', '闪电击中了你的{x}！'],
  droughtStart: ['Drought! Crops need watering twice as often.', '干旱！庄稼需要加倍浇水。'], droughtEnd: ['The rain ends the drought.', '雨水结束了干旱。'],
  floodStart: ['Heavy rain floods the low ground.', '大雨淹没了低洼地带。'], drought: ['Drought', '干旱'], flood: ['Flood', '洪水'],
});
