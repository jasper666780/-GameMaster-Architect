'use strict';
// Broken Hours 2: starts everything, keeps the save, and runs the clock.
const Snd = new Sound(); let Fx;
const G = window.G = {
  t: 0, mode: 'load', sit: 'solo', me: 0, scene: null, team: null, teamCool: 0, save: newState(), gotSet: new Set(), heroes: null, eye: new T.Vector3(),
  camYaw(h) { return this.sit === 'solo' ? View.solo.yaw : this.sit === 'side' && View.merge > 0.5 ? View.yaw : h.cam.yaw; },
  get solo() { return this.sit === 'solo'; }, shake(a) { if (!Prefs.calm) View.shake = Math.max(View.shake, a); },
  note(h, s, secs = 2.5) { h.noteS = s; h.noteT = this.t + secs; },
  pop(s) { for (const b of this.sit === 'face' ? document.querySelectorAll('.pops') : [$('pops')]) { const d = document.createElement('div'); d.textContent = s; b.replaceChildren(d); setTimeout(() => d.remove(), 3100); } },
  keep() { Save.write(this.save); }, done(k) { this.save.f[k] = 1; this.keep(); },
  volumes() { Prefs.music = Prefs.sound ? 0.6 : 0; Prefs.sfx = Prefs.sound ? 0.8 : 0; Snd.volumes(); },

  // ---------- starting ----------
  start(sit, fresh) {
    Snd.start(); this.volumes(); if (fresh) { this.save = newState(); } this.gotSet = new Set(this.save.got); this.setSit(sit); $('title').hidden = $('panel').hidden = true; $('halves').hidden = $('mid').hidden = false; this.team = null; Foes.reset(); W.load(this.save); Boss.reset(); Story.reset(); this.heroes.forEach((h, i) => { h.fresh(); h.wear(this.save.worn[i]); }); this.toFire(); clearInput(); this.mode = 'play'; View.mood('mountain');
    if (!this.save.f.intro) Story.intro(() => { this.toFire(); this.keep(); $('veil').className = ''; }); else this.keep();
  },
  setSit(s) { this.sit = s; document.body.className = s; for (const b of document.querySelectorAll('#pops, .pops')) b.replaceChildren(); hud.bb = hud.tk = undefined; if (this.heroes) { const y = this.solo ? this.heroes[this.me].cam.yaw : View.solo.yaw; for (const h of this.heroes) { h.wait = false; if (!this.solo) h.cam.yaw = y; h.cam.t.copy(h.p); } if (this.solo) { View.solo.yaw = y; View.solo.t.copy(this.heroes[this.me].p); } View.yaw = View.sh.yaw = y; } View.together = s === 'side'; View.merge = s === 'side' ? 1 : 0; View.size(); },
  toFire() { const f = W.fires.find((q) => q.id === this.save.place) || W.fires[0]; this.heroes.forEach((h, i) => { const dn = h.down; h.fresh(); h.down = false; h.place(f.x - 2 + i * -1.8, f.z + 1.4); h.cam.yaw = 0; h.wait = false; void dn; }); View.solo.yaw = View.yaw = View.sh.yaw = 0; View.solo.t.copy(this.heroes[this.me].p); View.solo.t.y += 1.2; View.sh.t.copy(View.solo.t); },
  fire(id, quiet) { if (this.save.place === id && !quiet) return; this.save.place = id; this.keep(); },

  // ---------- one player: two heroes ----------
  swap(auto) { const n = this.heroes[1 - this.me], old = this.heroes[this.me]; if (this.team) return; if (n.down) { if (!auto) this.note(old, `${n.name} needs help first!`); return; } this.me = n.i; for (const h of this.heroes) { h.in.pressed = {}; h.in.held = {}; } n.wait = false; n.stuck = 0; old.stuck = 0; Snd.play('ui'); Fx.burst(n.p.x, n.p.y + 1, n.p.z, { n: 10, c: n.i ? '#ffc531' : '#ff9fa8', up: 5 }); if (old.keepWait) { old.wait = true; old.keepWait = false; } },
  waitCome() { const o = this.heroes[1 - this.me]; o.wait = !o.wait; Snd.play(o.wait ? 'ui' : 'hum'); if (!o.wait && o.p.distanceTo(this.heroes[this.me].p) > 9 && !o.down) o.jumpTo(this.heroes[this.me]); this.note(this.heroes[this.me], o.wait ? `${o.name} waits here` : `${o.name} is coming!`, 1.8); },

  // ---------- fighting ----------
  strike(h, r, arc, n, how) {
    let any = Foes.strike(h, r, arc, n, how); any = Boss.strike(h, r, how, n) || any; const f = this.save.f, near = (x, z, q) => hyp(x - h.p.x, z - h.p.z) < r + q;
    if (!f.ice && Math.abs(h.p.x + 17) < r + 1.9 && h.p.z > 75 && h.p.z < 91 && how !== 'glow') { any = true; if (h.i && how === 'dash' && !h.ai) { this.done('ice'); W.load(this.save); Snd.play('shatter'); Snd.play('slam'); for (let i = 0; i < 6; i++) Fx.burst(-17, W.door.y + 1 + i * 0.6, 77 + i * 2.2, { n: 14, c: ['#8fdcff', '#ffffff', '#6fc4f5'], speed: 8, up: 7 }); this.pop('SMASH!'); } else { W.door.shake = 0.3; Snd.play('clang'); if (!h.ai) this.note(h, h.i ? 'Claws aren’t enough. Use Dash!' : 'Too thick! Marsh’s Dash can smash it', 3); } }
    if (!f.snow && W.ball.t < 0 && near(32.6, 92.6, 1.3) && h.p.y > 9 && !h.ai) { any = true; W.ball.t = 0; W.ball.s.off = true; this.done('snow'); this.pop('The snowball made steps for Marsh!'); }
    if (!f.lump && near(39.4, 91, 1.8) && h.p.y > 9 && how !== 'glow') { any = true; W.lump.shake = 0.5; Snd.play('clang'); if (!h.ai) this.note(h, 'Too hard for one! Press TEAM together', 3); } return any;
  },
  teamAim() { // what the TEAM ball would fly at
    const [a, b] = this.heroes, x = (a.p.x + b.p.x) / 2, z = (a.p.z + b.p.z) / 2, y = Math.max(a.p.y, b.p.y); if (!this.save.f.lump && y > 9.5 && hyp(39.4 - x, 91 - z) < 11) return { p: new T.Vector3(39.4, 13, 91), lump: true }; if (Boss.canHit() && Boss.armour <= 0 && hyp(Boss.p.x - x, Boss.p.z - z) < 13) return { p: new T.Vector3(Boss.p.x, Boss.p.y + 4.2, Boss.p.z), whale: true }; const f = Foes.near({ x, y, z }, 8); return f ? { p: f.p.clone(), foe: f } : null;
  },
  teamUp(dt) {
    const [a, b] = this.heroes, d = a.p.distanceTo(b.p), me = this.heroes[this.me], o = this.heroes[1 - this.me]; this.teamCool = Math.max(0, this.teamCool - dt); this.canTeam = !this.team && !this.teamCool && !a.down && !b.down && (this.solo ? d < 16 && !o.wait : d < 6.5); if (this.solo && this.canTeam && this.t - me.teamAt < 0.3) o.teamAt = me.teamAt;
    if (this.canTeam && this.t - a.teamAt < 1.6 && this.t - b.teamAt < 1.6) { const to = this.teamAim(); a.teamAt = b.teamAt = -9; if (to) { const mid = a.p.clone().lerp(b.p, 0.5); this.team = { t: 0, from: [a.p.clone(), b.p.clone()], mid, to, end: to.p }; Snd.play('whoosh'); for (const h of this.heroes) { h.rollT = h.dashT = h.atkT = h.bubT = 0; h.hot = 0; } } }
    const m = this.team; if (!m) return; m.t += dt; if (m.to.foe && m.t < 0.9) m.end.copy(m.to.foe.p); const u = clamp(m.t / 0.75, 0, 1), w = clamp((m.t - 0.75) / 0.3, 0, 1), top = Math.max(m.mid.y, m.end.y) + 6.5;
    this.heroes.forEach((h, i) => { const s = (i ? -1 : 1) * 0.35, j = smooth(u * 1.4), k = smooth(u) * 0.55 + w * 0.45; h.p.set(lerp(lerp(m.from[i].x, m.mid.x + s, j), m.end.x + s, k), w > 0 ? lerp(top, m.end.y, w * w) : lerp(m.from[i].y, top, Math.sin(u * PI / 2)), lerp(lerp(m.from[i].z, m.mid.z, j), m.end.z, k)); h.speed = 0; h.ground = false; }); Fx.burst(a.p.x, a.p.y, a.p.z, { n: 2, c: ['#ff9fa8', '#ffc531', '#fff5e1'], speed: 2 });
    if (w < 1) return; const e = m.end; this.team = null; this.teamCool = m.to.foe ? 5 : 1.5; W.ring(e.x, m.to.whale ? e.y : W.floor(e.x, e.z, e.y).y, e.z, 7, '#ff9fa8', 0.6); W.ring(e.x, m.to.whale ? e.y : W.floor(e.x, e.z, e.y).y, e.z, 5, '#ffc531', 0.45); Snd.play('slam'); this.shake(0.7);
    for (const h of this.heroes) { const s = h.i ? 1 : -1, c = this.camYaw(h); h.v.set(-Math.cos(c) * 5 * s, 7, Math.sin(c) * 5 * s); h.sq = 0.3; h.flung = true; h.inv = 0.8; } if (m.to.whale) { Boss.plug(); return; } Foes.strike({ p: e, yaw: 0, i: 1 }, 3.4, 9, 1, 'team');
    if (m.to.lump) { W.lump.done = W.lump.s.off = true; W.lump.m.visible = false; Snd.play('shatter'); Fx.burst(39.4, 12, 91, { n: 60, c: ['#3a2f52', '#8fdcff', '#d9a0ff'], speed: 9, up: 8 }); this.done('lump'); this.pop('Marshmallow SMASH!'); }
  },
  fell(h) { const o = this.heroes[1 - h.i]; if (o.down) { this.lose(); return; } this.pop(`${h.name} fell over!`); if (this.solo && h.i === this.me) this.swap(true); },
  lose() {
    const fight = Boss.active || Foes.fight, s = this.save; this.mode = 'lost'; clearInput(); Snd.play('lose'); if (!fight) { $('veil').className = 'on'; setTimeout(() => { this.toFire(); this.mode = 'play'; $('veil').className = ''; this.pop('You woke up by the campfire'); }, this.manual ? 0 : 700); return; }
    const cost = Math.min(100, s.coins), boss = Boss.active; s.coins -= cost; s.losses++; this.keep(); const again = (easy) => { if (easy) { s.easy = true; this.keep(); } $('panel').hidden = true; this.mode = 'play'; if (boss) this.bossGo(); else { Foes.stop(); this.heroes.forEach((h, i) => { h.fresh(); h.place(i ? 1.5 : -1.5, 131); }); View.solo.yaw = 0; Foes.start(); } }; W.shots = [];
    this.menu('Oh no! You both fell over', cost ? `You dropped ${cost} coins. You can do it!` : 'You can do it!', [['Try again', () => again(false)], ...(s.losses >= 5 && !s.easy ? [['Try again with half the hurt', () => again(true)]] : []), ['Back to the campfire', () => { if (boss) { Boss.reset(); } else Foes.stop(); this.save.place = boss ? 'gate' : 'top'; this.toFire(); $('panel').hidden = true; this.mode = 'play'; }]]);
  },
  bossGo() { this.heroes.forEach((h, i) => { h.fresh(); h.place(i ? 2 : -2, BOWL.z - 18); h.cam.yaw = 0; }); View.solo.yaw = View.yaw = 0; View.solo.t.copy(this.heroes[this.me].p); View.merge = this.sit === 'side' ? 1 : 0; View.together = this.sit === 'side'; this.team = null; this.teamCool = 0; this.mode = 'play'; W.shots = []; Boss.begin(); this.pop('The Volcano Whale!'); },
  bossWon() { this.save.f.whale = 1; this.save.coins += 100; this.save.easy = false; this.save.losses = 0; this.team = null; this.keep(); W.load(this.save); Snd.play('memory'); setTimeout(() => Story.won(), this.manual ? 0 : 900); this.mode = this.manual ? 'play' : 'pause'; },
  portal() { this.mode = 'pause'; clearInput(); this.heroes.forEach((h, i) => { h.place(i ? 1.5 : -1.5, 204); }); const s = this.save, m = Math.floor(s.secs / 60); this.menu('Frostfire Mountain is saved!', `World 1 of 6. You found ${s.globes.length} of 5 snow globes and have ${s.coins} coins. It took ${m} minute${m === 1 ? '' : 's'}. The next world is the Sand Sea, and it isn’t built yet!`, [['Keep exploring', () => this.resume()], ['Back to the title', () => this.title()]]); },

  // ---------- menus ----------
  menu(h, text, list, extra) { const b = $('box'), t = document.createElement('h2'), p = document.createElement('p'); t.textContent = h; p.textContent = text; b.replaceChildren(t, ...(text ? [p] : []), ...(extra ? [extra] : []), ...list.map(([l, f], i) => { const q = document.createElement('button'); q.textContent = l; if (i) q.className = 'quiet'; q.onclick = () => { Snd.play('ui'); f(); }; return q; })); $('panel').hidden = false; b.scrollTop = 0; b.querySelector('button:not(:disabled)').focus({ preventScroll: true }); },
  pause() { if (this.mode !== 'play') return; this.mode = 'pause'; clearInput(); const g = Story.goal(this.heroes[slotHero(0)]), sits = [['solo', 'Play alone'], ['side', 'Two players, side by side'], ['face', 'Two players, face to face']].filter((q) => q[0] !== this.sit); this.menu('Resting', this.clock > 2 ? `Speed: ${Math.round(this.frames / this.clock)} pictures a second. 60 is best.` : '', [['Keep playing', () => this.resume()], ...sits.map(([k, l]) => [l, () => { this.setSit(k); this.resume(); }]), ...(g && g.id && g.id !== 'whale' && !Foes.fight && !Boss.active ? [['Skip this part', () => { Story.skip(); this.resume(); }]] : Foes.fight ? [['Skip this part', () => { Foes.stop(); this.save.f.snip = 1; this.keep(); this.resume(); }]] : []), [Prefs.sound ? 'Sound off' : 'Sound on', () => { Prefs.sound = !Prefs.sound; Save.writePrefs({ sound: Prefs.sound }); this.volumes(); this.mode = 'play'; this.pause(); }], ['Back to the title', () => this.title()]]); },
  resume() { $('panel').hidden = true; this.mode = 'play'; clearInput(); Snd.start(); },
  shop() {
    this.mode = 'pause'; clearInput(); const s = this.save, g = document.createElement('div'); g.className = 'hats'; const wear = (i, k) => { s.worn[i] = s.worn[i] === k ? null : k; this.heroes[i].wear(s.worn[i]); this.keep(); Snd.play('ui'); this.shop(); };
    for (const [k, name, cost] of HATS) { const l = document.createElement('span'); l.textContent = name; g.append(l); if (s.hats.includes(k)) for (const i of [0, 1]) { const q = document.createElement('button'); q.textContent = ['Mallow', 'Marsh'][i]; q.className = (i ? 'w' : 'm') + (s.worn[i] === k ? ' sel' : ''); q.onclick = () => wear(i, k); g.append(q); } else { const q = document.createElement('button'), e = document.createElement('span'); q.textContent = `Buy: ${cost}`; q.disabled = s.coins < cost; q.onclick = () => { s.coins -= cost; s.hats.push(k); Snd.play('buy'); this.keep(); this.shop(); }; g.append(q, e); } } this.menu('Floe’s hats', `You have ${s.coins} coins. Both of you can wear the same hat!`, [['Done', () => this.resume()]], g);
  },
  title() {
    this.mode = 'title'; this.sit = 'solo'; document.body.className = 'solo'; hud.bb = hud.tk = undefined; this.scene = null; this.team = null; Boss.reset(); Foes.stop(); W.shots = []; $('panel').hidden = true; $('halves').hidden = $('mid').hidden = $('bossbar').hidden = true; for (const s of says) s.hidden = true; $('title').hidden = false; View.mood('mountain'); this.heroes.forEach((h, i) => { h.fresh(); h.place(i ? -1.3 : 1.3, 17); h.yaw = PI; }); View.solo.t.set(0, this.heroes[0].p.y + 0.35, 17); Snd.want = 'frostfire';
    const pics = { solo: '<rect x="8" y="4" width="44" height="28" fill="#2c1a3f"/><path d="M11 7h38v22H11z" fill="#ff9fa8"/><circle cx="30" cy="39" r="5" fill="#c97a10"/>', side: '<rect x="8" y="4" width="44" height="28" fill="#2c1a3f"/><path d="M11 7h18v22H11z" fill="#ffd3d6"/><path d="M31 7h18v22H31z" fill="#ffc531"/><circle cx="20" cy="39" r="5" fill="#b03a58"/><circle cx="40" cy="39" r="5" fill="#c97a10"/>', face: '<rect x="8" y="11" width="44" height="22" fill="#2c1a3f"/><path d="M11 23h38v7H11z" fill="#ff9fa8"/><path d="M11 14h38v7H11z" fill="#ffc531"/><circle cx="30" cy="39" r="5" fill="#b03a58"/><circle cx="30" cy="5" r="5" fill="#c97a10"/>' }, row = $('titlebtns'); row.innerHTML = [['solo', 'One player'], ['side', 'Two, side by side'], ['face', 'Two, face to face']].map(([k, l]) => `<button data-sit="${k}"><svg viewBox="0 0 60 44" aria-hidden="true">${pics[k]}</svg>${l}</button>`).join('');
    const has = Save.far(this.save) > 0; for (const b of row.children) b.onclick = () => this.start(b.dataset.sit); $('titlenote').textContent = has ? 'Your adventure is saved. Pick how to play and carry on!' : ''; let a = $('again'); if (!a) { a = document.createElement('button'); a.id = 'again'; $('title').append(a); } a.hidden = !has; a.textContent = 'Start again from the beginning'; a.onclick = () => this.menu('Start again?', 'Your old adventure will be replaced.', [['No, keep it', () => { $('panel').hidden = true; }], ['Yes, start again', () => { this.save = newState(); this.keep(); $('panel').hidden = true; this.title(); }]]);
  },
  frames: 0, clock: 0,
};
function step(dt) { if (G.mode === 'play' && document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); // so Space and Enter never press an old menu button
  // tests call this themselves
  if (G.mode === 'load') return; if (G.mode === 'pause' || G.mode === 'lost') { View.draw(); return; } G.t += dt; uTime.value = G.t; readInput(dt);
  if (G.mode === 'play') {
    G.save.secs += dt; for (let n = Math.ceil(dt / 0.021), i = 0; i < n; i++) for (const h of G.heroes) h.update(dt / n); G.teamUp(dt);
    for (const f of W.fires) for (const h of G.heroes) if (!h.down && !h.ai && hyp(h.p.x - f.x, h.p.z - f.z) < 2.6 && !Boss.active) { if (G.save.place !== f.id) { G.fire(f.id); G.pop('Saved! The fire makes you feel better'); Snd.play('bell'); } for (const q of G.heroes) if (!q.down) q.hp = Math.min(100, q.hp + dt * 40); }
  }
  if (G.mode !== 'lost' && G.mode !== 'pause') { Foes.update(dt); Boss.update(G.mode === 'play' || Story.film ? dt : 0); W.update(dt); Story.update(dt); Fx.update(dt); }
  for (const h of G.heroes) { if (G.mode !== 'play') { h.t += dt; h.speed = 0; } h.pose(dt); } View.cameras(dt); if (G.mode === 'play' || G.mode === 'talk') hud(); View.draw(); Snd.update();
}
let last = 0, slow = 0;
function loop(now) {
  requestAnimationFrame(loop); if (G.manual) return; const real = (now - last) / 1000; last = now; const dt = clamp(real, 0.001, 0.05); if (G.mode === 'play' && real < 0.5) { G.frames++; G.clock += real; slow = real > 0.021 ? slow + real : Math.max(0, slow - real * 0.6); if (slow > 2.5 && View.level > 0) { View.level--; slow = 0; View.size(); } } // too slow for a while: draw a little less sharply
  step(dt);
}
$('pausebtn').onclick = () => G.pause(); $('skipscene').onclick = () => { if (Story.film) { G.heroes.forEach((h) => { h.gone = false; }); $('veil').className = ''; Story.stopFilm(); } };
setTimeout(() => {
  View.setup(); W.build(View.scene); Fx = new Particles(View.scene); G.heroes = [new Hero(0, View.scene), new Hero(1, View.scene)]; Foes.build(View.scene); Boss.build(View.scene); Story.build(View.scene); G.save = Save.get(SAVE_KEY) || Save.best() || newState(); G.gotSet = new Set(G.save.got); W.load(G.save); Boss.reset(); G.title();
  Cloud.init(() => { const c = Cloud.save, mine = G.save; if (G.mode === 'title' && c && Save.far(c) > 0 && (Save.far(mine) <= 0 || (c.at || 0) > (mine.at || 0) + 1000)) { G.save = { ...newState(), ...c }; Save.put(SAVE_KEY, G.save); W.load(G.save); G.title(); } }); requestAnimationFrame(loop);
}, 30);
