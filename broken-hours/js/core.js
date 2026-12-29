'use strict';
// Shared helpers: maths, save file, input (keyboard, mouse, gamepad, touch) and sound.
const T = window.THREE;
T.ColorManagement.legacyMode = false;
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hyp = Math.hypot;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (a, b, t) => a + wrap(b - a) * clamp(t, 0, 1);
function rng(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(x, z) { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v) * 2 - 1;
}
function segDist(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1, t = clamp(((px - x1) * dx + (pz - z1) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return hyp(px - x1 - dx * t, pz - z1 - dz * t);
}

// ---------- save ----------
const SAVE_KEY = 'broken-hours-2';
const newState = () => ({ v: 1, done: {}, coins: 0, got: [], atk: 0, hp: 0, snacks: 0, looks: [], look: null, losses: 0, tailSpin: false, chests: [], place: 'village', secs: 0, world: 'woods', dive: false, deepDive: false, eggs: [], seenWilds: false, lit: [], shells: [], seenFrozen: false, belly: false, seenSands: false, chimes: 0, flips: 0, suns: 0, charm: false, burrow: false, seenFuture: false, bulbs: 0, tracks: 0, panes: 0, pulse: false, seenLab: false, mice: 0, rewinds: 0, dawn: false, asMallow: false, clues: 0, kind: null, seenSky: false, skyFell: false, stars: 0, boulder: false, plates: false, mid: {} });
const Save = {
  get(k) { try { const s = JSON.parse(localStorage.getItem(k)); return s && s.v === 1 ? { ...newState(), ...s } : null; } catch { return null; } },
  put(k, s) { try { localStorage.setItem(k, JSON.stringify(s)); return true; } catch { return false; } },
  far(s) { return s ? Object.values(s.done).filter(Boolean).length : -1; }, // how far through the story a save is
  read() { return this.get(SAVE_KEY); },
  best() { const a = this.get(SAVE_KEY + '-best'), b = Cloud.best; return this.far(b) > this.far(a) ? { ...newState(), ...b } : a; }, // the save that got furthest, kept even if the other one is lost or started again
  write(s) { s.at = Date.now(); const ok = this.put(SAVE_KEY, s); if (this.far(s) >= this.far(this.best())) this.put(SAVE_KEY + '-best', s); Cloud.push(s); return ok; },
  prefs() { try { return JSON.parse(localStorage.getItem(SAVE_KEY + '-prefs')) || {}; } catch { return {}; } },
  writePrefs(p) { try { localStorage.setItem(SAVE_KEY + '-prefs', JSON.stringify(p)); } catch { /* private browsing */ } },
};
const Prefs = Object.assign({ music: 0.6, sfx: 0.8, look: 1, invert: false, quality: 'auto', calm: matchMedia('(prefers-reduced-motion: reduce)').matches }, Save.prefs());

// A second copy of the save, stored with the game's own page on claude.ai, in case the browser forgets. Without it the game plays just the same.
const Cloud = {
  doc: null, save: null, best: null, next: null, busy: false, last: 0,
  copy: (s) => JSON.parse(JSON.stringify(s)),
  async init(found) {
    try {
      const c = window.claude; if (!c || !c.use) return; const user = await c.use('user'), db = await c.use('db'), id = user && await user.id(); if (!db || !id) return;
      const doc = db.doc(`data/users/${id}/save`); let snap = await doc.get(); for (let i = 0; i < 5 && snap.metadata && snap.metadata.fromCache; i++) { await new Promise((r) => setTimeout(r, 2000)); snap = await doc.get(); } if (snap.metadata && snap.metadata.fromCache) return; // never write before knowing what is there
      const d = snap.exists ? this.copy(snap.data()) : {}; this.save = d.save || null; this.best = d.best || null; this.doc = doc; const mine = Save.read(); found(); if (this.next) this.flush(); else if (mine) this.push(mine);
    } catch (e) { console.warn('No backup save here', e && e.code); }
  },
  push(s) { this.next = this.copy(s); if (Date.now() - this.last > 20000) this.flush(); },
  async flush() { // one at a time, and only when something changed
    if (!this.doc || !this.next || this.busy) return; const s = this.next; this.next = null; this.busy = true; this.last = Date.now(); const b = Save.get(SAVE_KEY + '-best'), best = [this.best, b, s].reduce((x, y) => Save.far(y) >= Save.far(x) ? y : x, null);
    try { await this.doc.set({ save: s, best }); this.save = s; this.best = best; } catch (e) { this.next = this.next || s; console.warn('Backup save failed', e && e.code); } this.busy = false;
  },
};

// ---------- input ----------
const KEYS = { Space: 'jump', KeyJ: 'attack', KeyK: 'roll', ShiftLeft: 'roll', ShiftRight: 'roll', KeyL: 'dig', KeyQ: 'dig', KeyG: 'glow', KeyE: 'use', Enter: 'use', KeyH: 'snack', KeyF: 'dash', KeyT: 'stop', KeyR: 'light', KeyV: 'morph', KeyC: 'split', Escape: 'pause', KeyP: 'pause' };
const PAD = [[0, 'jump'], [1, 'roll'], [2, 'attack'], [3, 'use'], [4, 'snack'], [5, 'dig'], [7, 'glow'], [9, 'pause'], [6, 'light'], [11, 'dash'], [12, 'stop'], [14, 'morph'], [15, 'split']];
const LABELS = {
  key: { jump: 'Space', attack: 'J', roll: 'Shift', dig: 'L', glow: 'G', use: 'E', snack: 'H', dash: 'F', stop: 'T', light: 'R', morph: 'V', split: 'C', move: 'WASD', cam: 'the mouse' },
  pad: { jump: 'A', attack: 'X', roll: 'B', dig: 'RB', glow: 'RT', use: 'Y', snack: 'LB', dash: 'press the right stick', stop: 'up on the D-pad', light: 'LT', morph: 'left on the D-pad', split: 'right on the D-pad', move: 'the left stick', cam: 'the right stick' },
  touch: { jump: 'Jump', attack: 'Hit', roll: 'Roll', dig: 'Dig', glow: 'Glow', use: 'Use', snack: 'Snack', dash: 'Dash', stop: 'Stop', light: 'Light', morph: 'Morph', split: 'Split', move: 'the left side', cam: 'a swipe on the right' },
};
class Input {
  constructor(canvas) {
    this.held = {}; this.pressed = {}; this.keys = {}; this.stick = { x: 0, y: 0 }; this.cam = { x: 0, y: 0 }; this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'key';
    this.world = null; // tests steer in world space through this
    this.padHeld = {}; this.canvas = canvas; this.locked = false;
    addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input,select')) return;
      if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
      this.setDevice('key'); this.keys[e.code] = true;
      const a = KEYS[e.code]; if (a) { if (!(e.target.tagName === 'BUTTON' && (a === 'use' || a === 'jump'))) { this.press(a); e.preventDefault(); } }
      if (e.code.startsWith('Arrow') && !(e.target.closest && e.target.closest('.panel,.choices'))) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; const a = KEYS[e.code]; if (a) this.held[a] = false; });
    addEventListener('blur', () => { this.keys = {}; this.held = {}; this.stick = { x: 0, y: 0 }; });
    document.body.classList.toggle('touching', this.device === 'touch'); this.mouse(canvas); this.touch();
  }
  setDevice(d) { if (this.device !== d) { this.device = d; document.body.classList.toggle('touching', d === 'touch'); } }
  label(a) { return LABELS[this.device][a]; }
  press(a) { this.held[a] = true; this.pressed[a] = true; }
  tap(a) { this.pressed[a] = true; }
  mouse(c) {
    // Click to look with the mouse. If the browser refuses to capture it, dragging still turns the camera.
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      this.setDevice('key');
      if (this.locked) { this.press(e.button === 2 ? 'roll' : 'attack'); return; }
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
      if (window.G && G.mode === 'play' && c.requestPointerLock) { try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* dragging works instead */ } }
    });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') return; if (this.locked) { this.held.attack = false; this.held.roll = false; } drag = null; });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (this.locked) { this.cam.x += e.movementX * 0.0026; this.cam.y += e.movementY * 0.002; }
      else if (drag) { this.cam.x += (e.clientX - drag.x) * 0.006; this.cam.y += (e.clientY - drag.y) * 0.004; drag.x = e.clientX; drag.y = e.clientY; }
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === c; if (was && !this.locked && window.G && G.mode === 'play' && !G.busy()) G.pause(); });
  }
  release() { if (this.locked) { this.locked = false; document.exitPointerLock(); } }
  touch() {
    const root = document.getElementById('touch'), knob = document.getElementById('knob'), base = document.getElementById('stick');
    let sid = null, cid = null, o = null, last = null; const btn = {};
    addEventListener('touchstart', () => this.setDevice('touch'), { passive: true });
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault(); const b = e.target.closest('[data-act]');
      try { root.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
      if (b) { btn[e.pointerId] = b; b.classList.add('on'); this.press(b.dataset.act); return; }
      if (e.clientX < innerWidth * 0.45 && sid === null) { sid = e.pointerId; o = { x: e.clientX, y: e.clientY }; base.style.left = o.x - 60 + 'px'; base.style.top = o.y - 60 + 'px'; base.classList.add('on'); }
      else if (cid === null) { cid = e.pointerId; last = { x: e.clientX, y: e.clientY }; }
    });
    root.addEventListener('pointermove', (e) => {
      if (e.pointerId === sid) {
        let x = (e.clientX - o.x) / 50, y = (e.clientY - o.y) / 50; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; }
        this.stick = { x, y: -y }; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`;
      } else if (e.pointerId === cid) { this.cam.x += (e.clientX - last.x) * 0.008; this.cam.y += (e.clientY - last.y) * 0.005; last = { x: e.clientX, y: e.clientY }; }
    });
    const end = (e) => {
      const b = btn[e.pointerId]; if (b) { b.classList.remove('on'); this.held[b.dataset.act] = false; delete btn[e.pointerId]; }
      if (e.pointerId === sid) { sid = null; this.stick = { x: 0, y: 0 }; knob.style.transform = ''; base.classList.remove('on'); }
      if (e.pointerId === cid) cid = null;
    };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  }
  poll(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [], p = [...pads].find((x) => x && x.connected);
    this.pad = { x: 0, y: 0 };
    if (!p) return;
    const dz = (v) => Math.abs(v || 0) < 0.18 ? 0 : v;
    this.pad = { x: dz(p.axes[0]), y: -dz(p.axes[1]) };
    this.cam.x += dz(p.axes[2]) * dt * 2.8; this.cam.y += dz(p.axes[3]) * dt * 1.8;
    if (this.pad.x || this.pad.y) this.setDevice('pad');
    for (const [i, a] of PAD) { const d = !!(p.buttons[i] && p.buttons[i].pressed); if (d && !this.padHeld[a]) { this.setDevice('pad'); this.press(a); } if (!d && this.padHeld[a]) this.held[a] = false; this.padHeld[a] = d; }
  }
  move() {
    const k = this.keys;
    let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.stick.x + (this.pad ? this.pad.x : 0);
    let y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.stick.y + (this.pad ? this.pad.y : 0);
    const l = hyp(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }
}

// ---------- sound: everything is synthesised, nothing to download ----------
const SFX = {
  jump: (a) => a.tone(300, 620, 0.16, 'sine', 0.22), bounce: (a) => { a.tone(180, 760, 0.3, 'sine', 0.32); a.tone(360, 1200, 0.25, 'triangle', 0.1); },
  land: (a) => a.noise(0.08, 300, 0.14), step: (a) => a.noise(0.035, 900, 0.05), roll: (a) => a.noise(0.22, 1400, 0.16),
  swipe: (a) => { a.noise(0.13, 2600, 0.16); a.tone(520, 260, 0.13, 'triangle', 0.1); }, charge: (a) => { a.tone(200, 90, 0.35, 'sawtooth', 0.16); a.noise(0.3, 900, 0.25); a.tone(900, 1500, 0.3, 'sine', 0.12); },
  ready: (a) => a.tone(880, 1320, 0.15, 'sine', 0.14), hit: (a) => { a.tone(240, 70, 0.14, 'square', 0.13); a.noise(0.09, 1300, 0.2); }, clang: (a) => { a.tone(1300, 1240, 0.2, 'square', 0.06); a.tone(1870, 1800, 0.25, 'sine', 0.1); },
  hurt: (a) => { a.tone(420, 150, 0.28, 'sawtooth', 0.16); a.noise(0.12, 700, 0.2); }, perfect: (a) => [784, 1175, 1568].forEach((f, i) => a.tone(f, f, 0.22, 'sine', 0.13, i * 0.045)),
  coin: (a) => { a.tone(988, 988, 0.07, 'square', 0.05); a.tone(1319, 1319, 0.18, 'square', 0.05, 0.06); }, lose: (a) => [523, 440, 349, 262].forEach((f, i) => a.tone(f, f * 0.97, 0.26, 'triangle', 0.16, i * 0.13)),
  burst: (a) => { a.noise(0.35, 500, 0.35); a.tone(130, 620, 0.32, 'sine', 0.22); }, free: (a) => [523, 659, 784, 1047].forEach((f, i) => a.tone(f, f, 0.24, 'triangle', 0.13, i * 0.07)),
  bell: (a) => { a.tone(660, 658, 1.4, 'sine', 0.2); a.tone(1660, 1655, 0.9, 'sine', 0.08); }, grab: (a) => a.tone(420, 700, 0.1, 'triangle', 0.15), toss: (a) => a.noise(0.2, 1800, 0.15),
  spit: (a) => { a.tone(160, 420, 0.2, 'sawtooth', 0.12); a.noise(0.15, 600, 0.2); }, splash: (a) => a.noise(0.32, 850, 0.26), slam: (a) => { a.tone(110, 32, 0.6, 'sine', 0.5); a.noise(0.45, 260, 0.4); },
  roar: (a) => { a.tone(90, 48, 1, 'sawtooth', 0.22); a.tone(134, 60, 0.9, 'square', 0.1); a.noise(0.8, 420, 0.25); }, choke: (a) => [0, 0.16, 0.34].forEach((d) => { a.tone(230, 120, 0.12, 'square', 0.12, d); a.noise(0.08, 900, 0.16, d); }),
  gem: (a) => [1047, 1319, 1568, 2093].forEach((f, i) => a.tone(f, f, 0.35, 'sine', 0.09, i * 0.05)), shatter: (a) => { a.noise(0.25, 5000, 0.2); [2100, 1700, 1300].forEach((f, i) => a.tone(f, f * 0.8, 0.16, 'triangle', 0.08, i * 0.04)); },
  memory: (a) => [523, 659, 784, 988, 1175, 1568].forEach((f, i) => a.tone(f, f, 0.9, 'sine', 0.1, i * 0.13)), flash: (a) => { a.tone(200, 1800, 1.1, 'sine', 0.16); a.noise(1.1, 4200, 0.09); }, portal: (a) => { a.tone(120, 760, 1.2, 'triangle', 0.16); a.tone(180, 1140, 1.2, 'sine', 0.12); },
  talk: (a) => a.tone(420 + Math.random() * 260, 420 + Math.random() * 260, 0.045, 'triangle', 0.06), ui: (a) => a.tone(640, 820, 0.06, 'triangle', 0.09), buy: (a) => { SFX.coin(a); a.tone(784, 1568, 0.25, 'triangle', 0.1, 0.1); }, no: (a) => a.tone(220, 170, 0.16, 'square', 0.07),
  fox: (a) => { a.tone(740, 980, 0.28, 'sine', 0.14); a.tone(980, 610, 0.5, 'sine', 0.13, 0.26); }, water: (a) => a.noise(1.8, 1100, 0.3), crumble: (a) => a.noise(0.4, 420, 0.24), eat: (a) => { a.noise(0.06, 1900, 0.15); a.noise(0.06, 1700, 0.15, 0.12); a.tone(500, 900, 0.2, 'sine', 0.12, 0.2); },
};
SFX.chime0 = (a) => { a.tone(392, 391, 1.5, 'sine', 0.22); a.tone(988, 985, 0.8, 'sine', 0.07); }; SFX.chime1 = (a) => { a.tone(523, 522, 1.5, 'sine', 0.22); a.tone(1319, 1315, 0.8, 'sine', 0.07); }; SFX.chime2 = (a) => { a.tone(784, 782, 1.5, 'sine', 0.2); a.tone(1976, 1970, 0.8, 'sine', 0.06); };
SFX.sand = (a) => a.noise(1.1, 2600, 0.2); SFX.tick = (a) => { a.tone(1900, 1500, 0.03, 'square', 0.12); a.noise(0.03, 3200, 0.2); }; SFX.hum = (a) => { a.tone(330, 330, 0.7, 'sine', 0.13); a.tone(495, 495, 0.7, 'sine', 0.08); }; SFX.steam = (a) => a.noise(0.7, 3800, 0.13);
SFX.lion = (a) => { a.tone(120, 58, 0.9, 'sawtooth', 0.2); a.tone(64, 40, 1, 'square', 0.12); [0, 0.12, 0.24, 0.36].forEach((d) => a.noise(0.05, 2400, 0.16, d)); }; SFX.yawn = (a) => { a.tone(150, 330, 0.8, 'triangle', 0.2); a.tone(330, 90, 1.3, 'triangle', 0.2, 0.75); };
SFX.whirr = (a) => a.noise(0.12, 1500, 0.06); SFX.stroke = (a) => a.noise(0.18, 500, 0.08);
SFX.gone = (a) => { a.tone(700, 180, 0.12, 'triangle', 0.13); }; SFX.ding = (a) => { a.tone(1568, 1560, 0.3, 'sine', 0.16); a.tone(2093, 2085, 0.2, 'sine', 0.07); }; SFX.bzzt = (a) => [0, 0.09, 0.18].forEach((d) => a.tone(140, 110, 0.06, 'sawtooth', 0.12, d)); SFX.zap = (a) => { a.tone(1900, 240, 0.2, 'sawtooth', 0.1); a.noise(0.12, 4200, 0.14); };
SFX.rev = (a) => { a.tone(70, 260, 0.85, 'sawtooth', 0.12); a.noise(0.8, 700, 0.1); }; SFX.horn = (a) => { a.tone(311, 311, 0.6, 'square', 0.08); a.tone(370, 370, 0.6, 'square', 0.08); }; SFX.freeze = (a) => [1760, 2217, 2637].forEach((f, i) => a.tone(f, f, 0.3, 'sine', 0.06, i * 0.06)); SFX.pulse = (a) => { a.tone(220, 1320, 0.45, 'sine', 0.22); a.noise(0.5, 3000, 0.12); [880, 1319, 1760].forEach((f, i) => a.tone(f, f, 0.6, 'sine', 0.08, 0.1 + i * 0.05)); };
SFX.bubble = (a) => [0, 0.07, 0.15].forEach((d) => a.tone(300 + Math.random() * 300, 900, 0.09, 'sine', 0.1, d)); SFX.poof = (a) => { a.noise(0.35, 900, 0.3); a.tone(500, 120, 0.3, 'triangle', 0.18); }; SFX.whoosh = (a) => { a.noise(1.1, 1600, 0.24); a.tone(200, 900, 0.9, 'sine', 0.1); };
SFX.rewind = (a) => { a.tone(1400, 220, 0.5, 'sawtooth', 0.06); [0, 0.06, 0.12, 0.18, 0.24, 0.3].forEach((d) => a.tone(1700 - d * 3000, 1500 - d * 3000, 0.04, 'square', 0.07, d)); a.noise(0.5, 2600, 0.12); }; SFX.squeak = (a) => { a.tone(1900, 2500, 0.08, 'sine', 0.12); a.tone(2300, 1800, 0.1, 'sine', 0.1, 0.1); }; SFX.tock = (a) => { a.tone(120, 60, 0.4, 'sine', 0.5); a.tone(520, 480, 0.12, 'square', 0.1); a.noise(0.08, 1800, 0.3); }; SFX.lock = (a) => { a.tone(1200, 1200, 0.06, 'square', 0.07); a.tone(1600, 1600, 0.08, 'square', 0.07, 0.08); };
const SONGS = {
  lab: { bpm: 84, chords: [[45, 52, 60], [44, 51, 59], [41, 53, 56], [40, 52, 56]], tune: [72, 0, 0, 71, 0, 0, 68, 0, 72, 0, 76, 0, 75, 0, 0, 0, 71, 0, 0, 68, 0, 0, 65, 0, 64, 0, 68, 0, 71, 0, 0, 0], wave: 'triangle' },
  potion: { bpm: 108, chords: [[45, 52, 60], [47, 54, 62], [48, 55, 64], [44, 52, 59]], tune: [69, 0, 72, 0, 76, 0, 75, 76, 0, 0, 71, 0, 74, 0, 78, 0, 77, 78, 0, 0, 72, 0, 76, 0, 79, 0, 76, 0, 74, 72, 71, 68], wave: 'triangle' },
  pipes: { bpm: 120, chords: [[43, 55, 59], [40, 52, 59], [45, 52, 60], [50, 57, 62]], tune: [79, 0, 0, 83, 0, 86, 0, 0, 84, 0, 83, 0, 79, 0, 0, 0, 76, 0, 0, 79, 0, 84, 0, 0, 83, 0, 81, 0, 78, 0, 74, 0], wave: 'sine' },
  backwards: { bpm: 92, chords: [[41, 53, 60], [43, 55, 59], [45, 52, 60], [48, 55, 64]], tune: [0, 0, 0, 71, 0, 74, 0, 79, 0, 81, 77, 0, 84, 0, 81, 0, 0, 0, 77, 0, 74, 76, 0, 72, 0, 76, 74, 0, 76, 0, 79, 0], wave: 'triangle' },
  final: { bpm: 148, chords: [[38, 50, 57], [34, 50, 53], [41, 53, 57], [36, 52, 55]], tune: [74, 0, 0, 77, 0, 81, 0, 79, 77, 0, 76, 0, 74, 0, 0, 0, 82, 0, 0, 81, 0, 77, 0, 74, 76, 0, 79, 0, 76, 0, 73, 0], wave: 'square', drums: true },
  final2: { bpm: 156, chords: [[43, 55, 58], [39, 51, 58], [46, 53, 58], [41, 53, 57]], tune: [79, 0, 79, 82, 0, 86, 0, 84, 82, 0, 81, 0, 79, 0, 74, 0, 87, 0, 86, 84, 0, 82, 0, 79, 82, 0, 84, 0, 81, 0, 77, 0], wave: 'square', drums: true },
  reunion: { bpm: 60, chords: [[48, 55, 64], [45, 52, 60], [41, 53, 60], [43, 55, 62]], tune: [76, 0, 0, 0, 79, 0, 84, 0, 83, 0, 0, 0, 79, 0, 0, 0, 81, 0, 0, 0, 84, 0, 81, 0, 79, 0, 0, 0, 74, 0, 0, 0], wave: 'sine' },
  party: { bpm: 126, chords: [[48, 55, 64], [41, 53, 60], [43, 55, 62], [48, 55, 64]], tune: [72, 0, 76, 79, 0, 79, 81, 79, 77, 0, 81, 84, 0, 84, 81, 0, 79, 0, 83, 86, 0, 86, 83, 79, 84, 0, 79, 76, 72, 0, 0, 0], wave: 'triangle' },
  credits: { bpm: 96, chords: [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 55, 62]], tune: [84, 0, 83, 79, 0, 0, 76, 0, 81, 0, 79, 76, 0, 0, 72, 0, 77, 0, 81, 84, 0, 0, 81, 0, 83, 0, 79, 0, 74, 0, 79, 0], wave: 'triangle' },
  station: { bpm: 80, chords: [[45, 52, 60], [41, 53, 57], [48, 55, 64], [43, 55, 59]], tune: [76, 0, 0, 74, 72, 0, 0, 0, 69, 0, 72, 0, 0, 0, 0, 0, 76, 0, 0, 79, 76, 0, 0, 0, 74, 0, 71, 0, 0, 0, 0, 0], wave: 'triangle' },
  city: { bpm: 112, chords: [[45, 52, 57], [41, 53, 60], [43, 50, 59], [40, 52, 56]], tune: [81, 0, 0, 76, 0, 0, 81, 0, 84, 0, 83, 0, 81, 0, 76, 0, 77, 0, 0, 72, 0, 0, 77, 0, 80, 0, 0, 83, 0, 0, 76, 0], wave: 'triangle' },
  rails: { bpm: 160, chords: [[45, 52, 57], [43, 50, 59], [41, 53, 57], [40, 52, 56]], tune: [69, 0, 69, 72, 0, 76, 0, 72, 74, 0, 74, 71, 0, 67, 0, 71, 72, 0, 72, 69, 0, 65, 0, 69, 71, 0, 68, 0, 64, 0, 68, 71], wave: 'square', drums: true },
  glasshall: { bpm: 66, chords: [[45, 57, 60], [44, 56, 59], [43, 55, 58], [40, 52, 56]], tune: [88, 0, 0, 84, 0, 0, 81, 0, 0, 0, 0, 0, 87, 0, 83, 0, 86, 0, 0, 82, 0, 0, 79, 0, 0, 0, 80, 0, 0, 0, 0, 0], wave: 'sine' },
  shadow: { bpm: 140, chords: [[40, 52, 55], [41, 53, 56], [40, 52, 55], [39, 51, 54]], tune: [76, 0, 0, 79, 0, 77, 76, 0, 71, 0, 0, 72, 0, 0, 0, 0, 76, 0, 0, 79, 0, 82, 81, 0, 77, 0, 76, 0, 75, 0, 71, 0], wave: 'square', drums: true },
  bazaar: { bpm: 104, chords: [[50, 57, 62], [51, 58, 63], [50, 57, 62], [48, 55, 60]], tune: [74, 0, 75, 78, 0, 79, 78, 75, 74, 0, 0, 0, 81, 0, 79, 78, 75, 0, 78, 0, 79, 0, 82, 81, 79, 78, 75, 0, 74, 0, 0, 0], wave: 'triangle' },
  sifting: { bpm: 80, chords: [[50, 57, 65], [46, 53, 62], [51, 58, 67], [45, 52, 61]], tune: [86, 0, 81, 0, 77, 0, 74, 0, 82, 0, 77, 0, 74, 0, 0, 0, 87, 0, 82, 0, 79, 0, 75, 0, 85, 0, 81, 0, 76, 0, 73, 0], wave: 'sine' },
  tomb: { bpm: 60, chords: [[38, 50, 57], [39, 51, 58], [38, 50, 57], [36, 48, 55]], tune: [74, 0, 0, 0, 75, 0, 0, 0, 0, 0, 70, 0, 69, 0, 0, 0, 67, 0, 0, 0, 69, 0, 0, 70, 0, 0, 0, 0, 66, 0, 0, 0], wave: 'sine' },
  cog: { bpm: 144, chords: [[38, 50, 54], [39, 51, 55], [38, 50, 54], [36, 48, 51]], tune: [62, 0, 63, 66, 0, 67, 66, 63, 62, 0, 62, 0, 69, 0, 67, 66, 63, 0, 66, 67, 0, 70, 69, 67, 66, 63, 62, 0, 60, 62, 63, 66], wave: 'square', drums: true },
  snow: { bpm: 84, chords: [[41, 53, 60], [38, 53, 57], [46, 53, 62], [48, 52, 60]], tune: [84, 0, 81, 0, 79, 0, 77, 0, 0, 0, 76, 77, 0, 0, 72, 0, 74, 0, 77, 0, 82, 0, 81, 0, 79, 0, 0, 0, 76, 0, 0, 0], wave: 'sine' },
  race: { bpm: 152, chords: [[41, 53, 57], [46, 53, 58], [43, 50, 58], [48, 52, 60]], tune: [77, 0, 77, 79, 81, 0, 84, 0, 82, 0, 81, 79, 77, 0, 74, 0, 79, 0, 79, 81, 82, 0, 86, 0, 84, 0, 82, 81, 79, 0, 76, 0], wave: 'triangle', drums: true },
  tick: { bpm: 96, chords: [[45, 52, 60], [45, 52, 60], [41, 53, 57], [44, 52, 59]], tune: [81, 0, 76, 0, 81, 0, 76, 0, 80, 0, 76, 0, 80, 0, 76, 0, 77, 0, 72, 0, 77, 0, 81, 0, 80, 0, 0, 0, 76, 0, 0, 0], wave: 'triangle' },
  whale: { bpm: 132, chords: [[38, 50, 53], [38, 50, 53], [34, 50, 53], [33, 49, 52]], tune: [62, 0, 0, 65, 0, 69, 0, 0, 68, 0, 69, 0, 65, 0, 62, 0, 62, 0, 0, 65, 0, 70, 0, 0, 69, 0, 67, 0, 64, 0, 61, 0], wave: 'square', drums: true },
  wilds: { bpm: 100, chords: [[45, 52, 57], [48, 55, 60], [43, 50, 59], [45, 52, 57]], tune: [69, 0, 72, 74, 0, 76, 0, 74, 72, 0, 69, 0, 67, 0, 69, 0, 71, 0, 74, 76, 0, 79, 0, 76, 74, 0, 72, 0, 69, 0, 0, 0], wave: 'triangle' },
  lagoon: { bpm: 72, chords: [[50, 57, 66], [47, 54, 62], [43, 50, 59], [45, 52, 61]], tune: [78, 0, 0, 74, 0, 0, 81, 0, 0, 78, 0, 0, 76, 0, 74, 0, 71, 0, 0, 74, 0, 0, 79, 0, 78, 0, 0, 0, 73, 0, 0, 0], wave: 'sine' },
  grumble: { bpm: 150, chords: [[36, 48, 51], [36, 48, 51], [39, 51, 55], [35, 47, 50]], tune: [60, 0, 60, 63, 0, 67, 66, 0, 60, 0, 60, 63, 0, 70, 67, 0, 63, 0, 63, 67, 0, 70, 72, 0, 59, 62, 0, 65, 0, 67, 65, 62], wave: 'square', drums: true },
  woods: { bpm: 88, chords: [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59]], tune: [76, 0, 79, 0, 84, 83, 79, 0, 76, 0, 72, 74, 76, 0, 0, 0, 77, 0, 81, 0, 84, 0, 81, 77, 79, 0, 74, 0, 71, 0, 0, 0], wave: 'triangle' },
  hollow: { bpm: 76, chords: [[45, 52, 60], [41, 48, 57], [48, 55, 64], [40, 52, 55]], tune: [72, 0, 0, 76, 0, 0, 79, 0, 81, 0, 79, 0, 76, 0, 0, 0, 72, 0, 0, 74, 0, 76, 0, 0, 71, 0, 0, 0, 67, 0, 0, 0], wave: 'sine' },
  temple: { bpm: 82, chords: [[50, 57, 65], [46, 53, 62], [48, 55, 64], [45, 52, 61]], tune: [74, 0, 77, 0, 81, 0, 79, 77, 74, 0, 0, 70, 0, 74, 0, 0, 72, 0, 76, 0, 79, 0, 76, 0, 73, 0, 76, 0, 69, 0, 0, 0], wave: 'triangle' },
  boss: { bpm: 138, chords: [[38, 50, 53], [38, 50, 53], [34, 46, 50], [33, 45, 49]], tune: [62, 0, 65, 62, 0, 68, 67, 0, 62, 0, 65, 62, 70, 69, 65, 0, 58, 0, 62, 65, 0, 70, 69, 0, 57, 61, 64, 0, 69, 0, 67, 64], wave: 'square', drums: true },
  calm: { bpm: 66, chords: [[48, 55, 64], [43, 55, 59], [45, 52, 60], [41, 53, 57]], tune: [79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 71, 0, 0, 0, 0, 72, 0, 0, 0, 76, 0, 79, 0, 77, 0, 0, 0, 72, 0, 0, 0], wave: 'sine' },
};
class Sound {
  constructor() { this.song = null; this.want = 'woods'; this.pos = 0; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.fx = c.createGain(); this.mus = c.createGain(); this.fx.connect(c.destination);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; this.mus.connect(lp); lp.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = n;
    this.volumes(); this.next = c.currentTime + 0.1;
  }
  volumes() { if (!this.ctx) return; this.fx.gain.value = Prefs.sfx; this.mus.gain.value = Prefs.music * 0.5; }
  env(g, v, t, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  tone(f, f2, dur, type, v, delay = 0, out = this.fx, at) {
    const c = this.ctx, t = (at || c.currentTime) + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur); this.env(g, v, t, dur); o.connect(g); g.connect(out); o.onended = () => { o.disconnect(); g.disconnect(); }; o.start(t); o.stop(t + dur + 0.03); // let go of finished sounds, or they pile up and slow the game down
  }
  noise(dur, f, v, delay = 0, out = this.fx, at) {
    const c = this.ctx, t = (at || c.currentTime) + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 0.8; this.env(g, v, t, dur); s.connect(b); b.connect(g); g.connect(out); s.onended = () => { s.disconnect(); b.disconnect(); g.disconnect(); }; s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  play(n) { if (this.ctx && this.ctx.state === 'running') SFX[n](this); }
  update() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (this.song !== this.want) { this.song = this.want; this.pos = 0; this.next = c.currentTime + 0.15; }
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    const s = SONGS[this.song], beat = 60 / s.bpm / 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);
    while (this.next < c.currentTime + 0.25) {
      const p = this.pos % 32, t = this.next, ch = s.chords[(this.pos >> 3) % 4], n = s.tune[p];
      if (n && (s.drums || (this.pos >> 5) % 3 !== 2)) this.tone(hz(n), hz(n), beat * 2.4, s.wave, s.drums ? 0.05 : 0.13, 0, this.mus, t);
      if (s.drums) {
        this.tone(hz(ch[0] + (p % 2 ? 12 : 0)), hz(ch[0]), beat * 0.9, 'sawtooth', 0.13, 0, this.mus, t);
        if (p % 4 === 0) this.tone(130, 42, 0.18, 'sine', 0.5, 0, this.mus, t); if (p % 4 === 2) this.noise(0.12, 1900, 0.3, 0, this.mus, t); this.noise(0.03, 6500, 0.09, 0, this.mus, t);
      } else { const m = ch[p % 3]; this.tone(hz(m + 12), hz(m + 12), beat * 1.8, 'sine', 0.09, 0, this.mus, t); if (p % 8 === 0) ch.forEach((k) => this.tone(hz(k), hz(k), beat * 8, 'sine', 0.09, 0, this.mus, t)); }
      this.pos++; this.next += beat;
    }
  }
}
