'use strict';
// Maths and sound, taken from Broken Hours 1.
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

const Prefs = { music: 0.6, sfx: 0.8, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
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
SFX.poof = (a) => { a.noise(0.35, 900, 0.3); a.tone(500, 120, 0.3, 'triangle', 0.18); };
SFX.whoosh = (a) => { a.noise(1.1, 1600, 0.24); a.tone(200, 900, 0.9, 'sine', 0.1); };
SFX.zap = (a) => { a.tone(1900, 240, 0.2, 'sawtooth', 0.1); a.noise(0.12, 4200, 0.14); };
SFX.pulse = (a) => { a.tone(220, 1320, 0.45, 'sine', 0.22); a.noise(0.5, 3000, 0.12); [880, 1319, 1760].forEach((f, i) => a.tone(f, f, 0.6, 'sine', 0.08, 0.1 + i * 0.05)); };
const SONGS = {
  woods: { bpm: 88, chords: [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59]], tune: [76, 0, 79, 0, 84, 83, 79, 0, 76, 0, 72, 74, 76, 0, 0, 0, 77, 0, 81, 0, 84, 0, 81, 77, 79, 0, 74, 0, 71, 0, 0, 0], wave: 'triangle' },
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
