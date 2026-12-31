'use strict';
// Two players on one screen: input for each half, two cameras that melt into one, the TEAM move, and the menus.
const $ = (id) => document.getElementById(id), NEAR = 9.5, FAR = 13, halves = [$('h0'), $('h1')], Snd = new Sound();
const G = window.G = {
  t: 0, mode: 'title', sit: 'side', merge: 1, together: true, secs: 0, frames: 0, clock: 0, level: 1, shakeV: 0,
  camYaw(h) { return this.sit === 'side' && this.merge > 0.5 ? this.yaw : h.cam.yaw; },
  shake(h, a) { this.shakeV = Math.max(this.shakeV, Prefs.calm ? 0 : a); },
  start(sit) {
    this.sit = sit; document.body.className = sit; $('title').hidden = $('panel').hidden = true; $('halves').hidden = false; Field.reset(); for (const h of this.heroes) h.reset(); this.team = null; this.secs = this.frames = this.clock = 0; this.yaw = 0; this.merge = sit === 'side' ? 1 : 0; this.together = sit === 'side'; this.mode = 'play'; clearInput(); Snd.start(); resize();
  },
  pause() { if (this.mode !== 'play') return; this.mode = 'pause'; clearInput(); menu('Resting', this.speedLine(), [['Keep playing', () => this.resume()], ['Sit the other way', () => this.flip()], [Prefs.music ? 'Sound off' : 'Sound on', () => { const on = !Prefs.music; Prefs.music = on ? 0.6 : 0; Prefs.sfx = on ? 0.8 : 0; Snd.volumes(); this.mode = 'play'; this.pause(); }], ['Start again', () => this.start(this.sit)]]); },
  resume() { $('panel').hidden = true; this.mode = 'play'; clearInput(); Snd.start(); },
  flip() { this.sit = this.sit === 'side' ? 'face' : 'side'; document.body.className = this.sit; this.resume(); this.together = false; this.merge = 0; resize(); },
  speedLine() { return this.clock > 2 ? `Speed: about ${Math.round(this.frames / this.clock)} pictures a second. 60 is best.` : ''; },
  win() { this.mode = 'won'; clearInput(); const [a, b] = this.heroes, m = Math.floor(this.secs / 60), s = Math.floor(this.secs % 60); Snd.play('memory'); menu('You did it together!', `Mallow found ${a.coins} coins and Marsh found ${b.coins}. It took ${m}:${String(s).padStart(2, '0')}. ${this.speedLine()}`, [['Play again', () => this.start(this.sit)], ['Try sitting the other way', () => this.start(this.sit === 'side' ? 'face' : 'side')], ['Keep running around', () => { this.resume(); this.over = true; }]]); },
};
function menu(h, text, list) { const b = $('box'), t = document.createElement('h2'), p = document.createElement('p'); t.textContent = h; p.textContent = text; b.replaceChildren(t, p, ...list.map(([l, f], i) => { const q = document.createElement('button'); q.textContent = l; if (i) q.className = 'quiet'; q.onclick = f; return q; })); $('panel').hidden = false; b.querySelector('button').focus({ preventScroll: true }); }

// ---------- input ----------
const KEYS = [{ KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', Space: 'jump', KeyF: 'hit', KeyG: 'roll', KeyE: 'power', KeyQ: 'team' }, { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', Enter: 'jump', KeyK: 'hit', KeyL: 'roll', KeyP: 'power', KeyO: 'team' }];
const PADS = [[0, 'jump'], [1, 'roll'], [2, 'hit'], [3, 'team'], [5, 'power'], [7, 'power']], touch = [], keys = {}, padOf = {}; let lastPad = {};
const setDev = (i, d) => { if (halves[i].dataset.dev !== d) halves[i].dataset.dev = d; };
function clearInput() { for (const k in keys) delete keys[k]; touch.forEach((t) => t.clear()); for (const h of G.heroes) { h.in.pressed = {}; h.in.held = {}; } }
halves.forEach((el, i) => {
  const base = el.querySelector('.stick'), knob = base.firstElementChild, st = touch[i] = { x: 0, y: 0, cx: 0, cy: 0, clear() { sid = cid = null; st.x = st.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.cssText = ''; for (const k in btn) { btn[k].classList.remove('on'); delete btn[k]; } } }, btn = {}; let sid = null, cid = null, o, last;
  const at = (e) => { const r = el.getBoundingClientRect(), f = G.sit === 'face' && i; return { x: f ? r.right - e.clientX : e.clientX - r.left, y: f ? r.bottom - e.clientY : e.clientY - r.top, w: r.width }; }; // in this player's own directions
  el.addEventListener('pointerdown', (e) => {
    if (G.mode !== 'play') return; e.preventDefault(); setDev(i, 'touch'); try { el.setPointerCapture(e.pointerId); } catch { /* optional */ } const b = e.target.closest('[data-act]'), q = at(e), I = G.heroes[i].in;
    if (b) { btn[e.pointerId] = b; b.classList.add('on'); I.held[b.dataset.act] = I.pressed[b.dataset.act] = true; return; }
    if (q.x < q.w * 0.5 && sid === null) { sid = e.pointerId; o = q; base.style.left = q.x - 62 + 'px'; base.style.top = q.y - 62 + 'px'; base.style.bottom = 'auto'; base.style.transform = 'none'; base.classList.add('on'); } else if (cid === null) { cid = e.pointerId; last = q; }
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== sid && e.pointerId !== cid) return; const q = at(e); if (e.pointerId === sid) { let x = (q.x - o.x) / 46, y = (q.y - o.y) / 46; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } st.x = x; st.y = -y; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; } else { st.cx += q.x - last.x; st.cy += q.y - last.y; last = q; } });
  const end = (e) => { const b = btn[e.pointerId]; if (b) { b.classList.remove('on'); G.heroes[i].in.held[b.dataset.act] = false; delete btn[e.pointerId]; } if (e.pointerId === sid) { sid = null; st.x = st.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.cssText = ''; } if (e.pointerId === cid) cid = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  setDev(i, matchMedia('(pointer: coarse)').matches ? 'touch' : 'key');
});
addEventListener('keydown', (e) => { if (e.code === 'Escape') { if (G.mode === 'play') G.pause(); else if (G.mode === 'pause') G.resume(); return; } if (G.mode !== 'play') return; KEYS.forEach((K, i) => { const a = K[e.code]; if (!a) return; e.preventDefault(); if (e.repeat) return; setDev(i, 'key'); keys[i + a] = true; const I = G.heroes[i].in; if (a.length > 1) I.held[a] = I.pressed[a] = true; }); });
addEventListener('keyup', (e) => KEYS.forEach((K, i) => { const a = K[e.code]; if (a) { keys[i + a] = false; if (a.length > 1) G.heroes[i].in.held[a] = false; } }));
addEventListener('blur', clearInput); document.addEventListener('visibilitychange', () => { if (document.hidden) G.pause(); });
for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, (e) => { if (G.mode === 'play' && !e.target.closest('#mid')) e.preventDefault(); }, { passive: false }); // no zooming or scrolling while playing
for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault());
function readInput(dt) {
  // The first controller that is pressed plays Marsh, the second one plays Mallow.
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [], ax = (v) => Math.abs(v || 0) < 0.18 ? 0 : v, now = {}, move = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  for (const p of pads) {
    if (!(p.index in padOf) && p.buttons.some((b) => b.pressed)) { const used = Object.values(padOf); padOf[p.index] = used.includes(1) ? 0 : 1; } const i = padOf[p.index]; if (i === undefined || G.mode !== 'play') continue; const h = G.heroes[i];
    move[i].x = ax(p.axes[0]); move[i].y = -ax(p.axes[1]); h.cam.dx = ax(p.axes[2]) * dt * 330; h.cam.dy = ax(p.axes[3]) * dt * 230; if (move[i].x || move[i].y) setDev(i, 'pad');
    for (const [b, a] of PADS) { const k = p.index + ':' + b, on = !!(p.buttons[b] && p.buttons[b].pressed); now[k] = on; if (on && !lastPad[k]) { setDev(i, 'pad'); h.in.held[a] = h.in.pressed[a] = true; } if (!on && lastPad[k]) h.in.held[a] = false; }
    const k = p.index + ':9'; now[k] = !!(p.buttons[9] && p.buttons[9].pressed); if (now[k] && !lastPad[k]) G.pause();
  } lastPad = now;
  G.heroes.forEach((h, i) => { const k = (a) => (keys[i + a] ? 1 : 0), s = touch[i]; let x = k('r') - k('l') + s.x + move[i].x, y = k('u') - k('d') + s.y + move[i].y; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } h.in.x = x; h.in.y = y; const cx = s.cx + (h.cam.dx || 0), cy = s.cy + (h.cam.dy || 0); s.cx = s.cy = h.cam.dx = h.cam.dy = 0; if (cx || cy) { h.cam.yaw -= cx * 0.0085; if (G.merge > 0.5) { G.yaw -= cx * 0.0085; } h.cam.pitch = clamp(h.cam.pitch + cy * 0.005, 0.08, 1.1); h.cam.idle = 0; } else h.cam.idle += dt; });
}

// ---------- the TEAM move: both become one ball, fly up and crash down ----------
function team(dt) {
  const [a, b] = G.heroes; G.teamCool = Math.max(0, (G.teamCool || 0) - dt); const d = a.p.distanceTo(b.p); G.canTeam = !G.team && !G.teamCool && d < 5.5 && a.dizzy <= 0 && b.dizzy <= 0;
  if (G.canTeam && G.t - a.teamAt < 1.6 && G.t - b.teamAt < 1.6) { let to = null, best = 11; const mid = a.p.clone().lerp(b.p, 0.5); for (const l of Field.lumps) { const q = hyp(l.x - mid.x, l.z - mid.z); if (!l.done && q < best) { best = q; to = l; } } G.team = { t: 0, from: [a.p.clone(), b.p.clone()], mid, to, end: to ? new T.Vector3(to.x, to.y + 1.2, to.z) : new T.Vector3(mid.x, Field.floor(mid.x, mid.z, mid.y + 1).y, mid.z) }; a.teamAt = b.teamAt = -9; Snd.play('whoosh'); }
  const m = G.team; if (!m) return; m.t += dt; const u = clamp(m.t / 0.75, 0, 1), w = clamp((m.t - 0.75) / 0.3, 0, 1), top = Math.max(m.mid.y, m.end.y) + 6.5;
  G.heroes.forEach((h, i) => { const s = (i ? -1 : 1) * 0.35, j = smooth(u * 1.4); h.p.set(lerp(lerp(m.from[i].x, m.mid.x + s, j), m.end.x + s, smooth(u) * 0.55 + w * 0.45), w > 0 ? lerp(top, m.end.y, w * w) : lerp(m.from[i].y, top, Math.sin(u * PI / 2)), lerp(lerp(m.from[i].z, m.mid.z, j), m.end.z, smooth(u) * 0.55 + w * 0.45)); h.speed = 0; h.ground = false; });
  Field.burst(a.p.x, a.p.y, a.p.z, ['#ff9fa8', '#ffc531', '#fff5e1'], 2, 2);
  if (w >= 1) { const e = m.end; if (m.to) Field.smash(m.to); G.team = null; G.teamCool = 1.2; Field.ring(e.x, Field.ground(e.x, e.z), e.z, 7, '#ff9fa8', 0.6); Field.ring(e.x, Field.ground(e.x, e.z), e.z, 5, '#ffc531', 0.45); Snd.play('slam'); G.shake(a, 0.6); for (const h of G.heroes) { Field.hitAround(h, 5); const s = h.i ? -1 : 1, c = G.camYaw(h); h.v.set(-Math.cos(c) * 5 * -s, 7, Math.sin(c) * 5 * -s); h.sq = 0.3; h.flung = true; h.inv = 0.01; } }
}

// ---------- pictures ----------
let ren, scene, sun, cams, full, W = 1, H = 1; const _a = new T.Vector3(), _b = new T.Vector3(), LV = [0.75, 1, 1.35, 1.75];
function setup() {
  ren = G.renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.info.autoReset = false; if (ren.useLegacyLights !== undefined) ren.useLegacyLights = true;
  scene = new T.Scene(); scene.fog = new T.Fog(0xcdeefa, 45, 190); sun = new T.DirectionalLight(0xffecc8, 1.55); sun.position.set(34, 52, 22); Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 140 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.castShadow = true; scene.add(sun, sun.target, new T.HemisphereLight(0xd8f0ff, 0x6f8a5a, 0.95));
  Field.build(scene); G.heroes = [new Hero(0, scene), new Hero(1, scene)]; G.yaw = 0; cams = [0, 1].map(() => new T.PerspectiveCamera(60, 1, 0.15, 700)); full = new T.PerspectiveCamera(60, 1, 0.15, 700); G.level = matchMedia('(pointer: coarse)').matches ? 2 : 3; resize(); addEventListener('resize', resize);
}
function resize() { W = innerWidth; H = innerHeight; ren.setPixelRatio(Math.min(devicePixelRatio || 1, LV[G.level])); ren.setSize(W, H, false); }
const eye = (out, look, c, d, t) => { out.set(t.x - Math.sin(c.yaw) * Math.cos(c.pitch) * d, t.y + Math.sin(c.pitch) * d, t.z - Math.cos(c.yaw) * Math.cos(c.pitch) * d); out.y = Math.max(out.y, Field.ground(clamp(out.x, -70, 70), clamp(out.z, -70, 70)) + 0.7); look.copy(t); };
const shared = { yaw: 0, pitch: 0.42, d: 9, t: new T.Vector3() };
function cameras(dt) {
  const [a, b] = G.heroes, d = a.p.distanceTo(b.p), side = G.sit === 'side'; G.together = side && (G.mode === 'title' || (G.together ? d < FAR : d < NEAR)); G.merge = clamp(G.merge + (G.together ? dt : -dt) * 2, 0, 1); G.shakeV = Math.max(0, G.shakeV - dt * 1.6);
  for (const h of G.heroes) { const c = h.cam; if (!G.together && c.idle > 1.2 && h.speed > 1 && h.rollT <= 0) c.yaw += Math.sin(wrap(h.yaw - c.yaw)) * clamp(h.speed / RUN, 0, 1) * 1.25 * dt; c.t.x = damp(c.t.x, h.p.x, 14, dt); c.t.z = damp(c.t.z, h.p.z, 14, dt); c.t.y = damp(c.t.y, h.p.y + 1.25, h.ground ? 7 : 4, dt); }
  if (G.together) { const mean = a.cam.yaw + wrap(b.cam.yaw - a.cam.yaw) / 2; if (G.merge < 0.5) G.yaw = mean; else for (const h of G.heroes) h.cam.yaw = turn(h.cam.yaw, G.yaw, 1 - Math.exp(-5 * dt)); if (G.merge < 1) shared.t.copy(a.cam.t).lerp(b.cam.t, 0.5); }
  shared.yaw = turn(shared.yaw, G.yaw, 1 - Math.exp(-9 * dt)); if (G.merge < 0.05) shared.yaw = G.yaw = a.cam.yaw + wrap(b.cam.yaw - a.cam.yaw) / 2; shared.t.copy(a.cam.t).lerp(b.cam.t, 0.5); shared.t.y -= 0.9; shared.pitch = (a.cam.pitch + b.cam.pitch) / 2 + 0.1; shared.d = damp(shared.d, 7.6 + d * 0.62, 4, dt);
  if (G.mode === 'title') { shared.yaw = G.yaw = G.t * 0.12 + 2.6; shared.pitch = 0.2; shared.d = 7; }
  const s = smooth(G.merge), asp = side ? W / 2 / H : W / (H / 2), fov = side ? clamp(2 * Math.atan(Math.tan(0.4) / asp) / PI * 180, 60, 84) : clamp(2 * Math.atan(Math.tan(0.4) / asp) / PI * 180, 48, 80);
  G.heroes.forEach((h, i) => {
    const c = cams[i]; eye(_a, _b, h.cam, side ? 7.4 : 7, h.cam.t); const p2 = c.position.copy(_a), l2 = _b.clone(); if (s > 0) { eye(_a, _b, shared, shared.d, shared.t); p2.lerp(_a, s); l2.lerp(_b, s); } if (G.shakeV) { p2.x += (Math.random() - 0.5) * G.shakeV * 0.5; p2.y += (Math.random() - 0.5) * G.shakeV * 0.5; }
    c.lookAt(l2); c.fov = fov; if (side) { c.aspect = W / H; c.setViewOffset(W, H, i ? lerp(W / 4, W / 2, s) : lerp(W / 4, 0, s), 0, W / 2, H); } else { c.clearViewOffset(); c.aspect = asp; if (i) c.rotateZ(PI); c.updateProjectionMatrix(); } c.updateMatrixWorld();
  });
}
// Trees between a camera and its hero turn see-through. It is set again for each half.
function cutFor(c, at) { _a.copy(at).applyMatrix4(c.matrixWorldInverse); uAt.value.set(_a.x / -_a.z, _a.y / -_a.z, 0); uCut.value = -_a.z - 1; uFeet.value = at.y - 0.4; }
let odd = 0;
function draw() {
  ren.info.reset(); ren.shadowMap.needsUpdate = !(odd++ % 2); ren.setScissorTest(false);
  if (G.sit === 'side' && G.merge >= 1) { full.position.copy(cams[0].position); full.quaternion.copy(cams[0].quaternion); full.fov = cams[0].fov; full.aspect = W / H; full.updateProjectionMatrix(); full.updateMatrixWorld(); cutFor(full, shared.t); ren.setViewport(0, 0, W, H); ren.render(scene, full); return; }
  ren.setScissorTest(true); G.heroes.forEach((h, i) => { const r = G.sit === 'side' ? [i ? W / 2 : 0, 0, W / 2, H] : [0, i ? H / 2 : 0, W, H / 2]; cutFor(cams[i], h.cam.t); ren.setViewport(...r); ren.setScissor(...r); ren.render(scene, cams[i]); });
}

// ---------- the words and arrows on each half ----------
const els = halves.map((e) => ({ n: e.querySelector('.n'), goal: e.querySelector('.goal'), pal: e.querySelector('.pal'), aim: e.querySelector('.aim'), team: e.querySelector('[data-act=team]'), power: e.querySelector('[data-act=power]') })), put = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; k === 'text' ? e.textContent = v : e[k] = v; } };
function mark(el, i, at, show) {
  put(el, 'hidden', !show); if (!show) return; const c = cams[i], w = G.sit === 'side' ? W / 2 : W, h = G.sit === 'side' ? H : H / 2, f = G.sit === 'face' && i ? -1 : 1; _a.copy(at).applyMatrix4(c.matrixWorldInverse); const back = _a.z > -0.5; _b.copy(_a); if (back) _b.z = -0.5; _b.applyMatrix4(c.projectionMatrix); let x = _b.x * f, y = _b.y * f, r = 180; // over the thing itself, pointing down
  if (back || Math.abs(x) > 0.88 || Math.abs(y) > 0.8) { if (back) y = -Math.abs(y) - 0.4; const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.5, 0.001); r = Math.atan2(x * w, y * h) / PI * 180; x /= k; y /= k; }
  if (y < -0.3 && r !== 180) y = -0.3; el.style.transform = `translate(${((x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - y * 0.5) * h).toFixed(1)}px)`; el.firstElementChild.style.transform = `rotate(${r.toFixed(0)}deg)`;
}
function hud() {
  const done = Field.lumps.filter((l) => l.done).length, apart = G.sit === 'side' ? 1 - smooth(G.merge) : 1; if (hud.ap !== apart) { hud.ap = apart; $('halves').style.setProperty('--apart', apart); }
  G.heroes.forEach((h, i) => {
    const e = els[i], o = G.heroes[1 - i], d = h.p.distanceTo(o.p); let l = null, best = 1e9; for (const q of Field.lumps) { const k = hyp(q.x - h.p.x, q.z - h.p.z); if (!q.done && k < best) { best = k; l = q; } }
    put(e.n, 'text', String(h.coins)); const wait = G.canTeam && G.t - h.teamAt < 1.6, asked = G.canTeam && G.t - o.teamAt < 1.6; let g = !l ? 'All the lumps are gone!' : `Find the dark lumps: ${done} of 3`, hot = false;
    if (l && best < 9) { hot = true; g = d < 5.5 ? 'Press TEAM, both of you!' : h.hard > 0 ? `Too hard for one! Call ${o.name}` : `A lump! Wait here for ${o.name}`; } if (wait) { hot = true; g = `Now ${o.name} has to press TEAM`; } if (asked) { hot = true; g = `${o.name} is ready. Press TEAM!`; }
    put(e.goal, 'text', g); put(e.goal, 'className', hot ? 'goal hot' : 'goal'); put(e.team, 'hidden', !(G.canTeam && (asked || wait || !l || best < 11))); e.team.classList.toggle('on', wait); e.power.classList.toggle('rest', h.cool > 0);
    mark(e.pal, i, _p.set(o.p.x, o.p.y + 2.5, o.p.z).clone(), !G.together); mark(e.aim, i, l ? _p.set(l.x, l.y + 4, l.z).clone() : h.p, !!l && best > 7);
  });
}
function step(dt) { // tests call this themselves
  if (G.mode === 'pause' || G.mode === 'won') { draw(); return; } G.t += dt; uTime.value = G.t; readInput(dt);
  if (G.mode === 'play') { G.secs += dt; for (let n = Math.ceil(dt / 0.021), i = 0; i < n; i++) for (const h of G.heroes) h.update(dt / n); team(dt); Field.update(dt, G.heroes); if (!G.over && !G.team && Field.lumps.every((l) => l.done)) { G.wonAt = G.wonAt || G.t; if (G.t - G.wonAt > 3) { G.wonAt = 0; G.win(); } } } else Field.update(dt, []);
  for (const h of G.heroes) { if (G.mode !== 'play') h.t += dt; h.pose(dt); } cameras(dt); if (G.mode === 'play') hud(); draw(); Snd.update();
}
let last = 0, slow = 0, tick = 0, cnt = 0;
function loop(now) {
  requestAnimationFrame(loop); if (G.manual) return; const real = (now - last) / 1000; last = now; const dt = clamp(real, 0.001, 0.05); if (G.mode === 'play' && real < 0.5) { G.frames++; G.clock += real; cnt++; tick += real; slow = real > 0.021 ? slow + real : Math.max(0, slow - real * 0.6); if (tick > 1) { $('speed').textContent = 'Speed ' + Math.round(cnt / tick); tick = cnt = 0; } if (slow > 2.5 && G.level > 0) { G.level--; slow = 0; resize(); } } // too slow for a while: draw a little less sharply
  step(dt);
}
document.querySelectorAll('[data-sit]').forEach((b) => { b.onclick = () => { G.over = false; G.start(b.dataset.sit); }; }); $('pausebtn').onclick = () => G.pause();
setup(); requestAnimationFrame(loop);
