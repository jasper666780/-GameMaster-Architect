// Procedural audio: every sound effect, the island ambience (surf, wind,
// birds, crickets, crackling fires) and gentle generative music are
// synthesised with WebAudio — no audio files, nothing to fail to load.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, sfx: 0.9, music: 0.45, amb: 0.7 };
    this.listener = { x: 0, z: 0 };
    this.night = 0;
    this.started = false;
    this.lastPlay = {};
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (_) { this.ctx = null; return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.master);
    this.amb = c.createGain(); this.amb.connect(this.master);
    this.applyVolumes();
    // shared noise buffer
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // iOS needs a sound started inside the gesture
    const o = c.createOscillator(); const g = c.createGain(); g.gain.value = 0.0001;
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.05);
    this.startAmbience();
    this.started = true;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {});
    });
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05);
    this.music.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.05);
    this.amb.gain.setTargetAtTime(this.vol.amb, t, 0.05);
  }

  // ---- building blocks ----
  env(gainNode, t, a, peak, dcy, sustain = 0) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.exponentialRampToValueAtTime(Math.max(0.0001, sustain || 0.0001), t + a + dcy);
  }
  tone({ type = 'sine', f0, f1, dur = 0.2, vol = 0.3, at = 0, attack = 0.005, out, filter }) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    this.env(g, t, attack, vol, dur);
    let n = o;
    if (filter) { const fl = c.createBiquadFilter(); fl.type = filter.type; fl.frequency.value = filter.f; fl.Q.value = filter.q || 1; o.connect(fl); n = fl; }
    n.connect(g); g.connect(out || this.sfx);
    o.start(t); o.stop(t + attack + dur + 0.05);
    return o;
  }
  noiseBurst({ dur = 0.2, vol = 0.3, at = 0, type = 'bandpass', f = 1000, f1, q = 1, attack = 0.003, out }) {
    const c = this.ctx, t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noise;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    this.env(g, t, attack, vol, dur);
    s.connect(fl); fl.connect(g); g.connect(out || this.sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + attack + dur + 0.05);
  }

  // ---- sound effects ----
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    let v = opts.vol ?? 1;
    if (opts.at) {
      const d = Math.hypot(opts.at.x - this.listener.x, opts.at.z - this.listener.z);
      v *= Math.max(0, 1 - d / (opts.range || 32));
      if (v < 0.02) return;
    }
    // throttle identical sounds
    const now = this.ctx.currentTime;
    if (this.lastPlay[name] && now - this.lastPlay[name] < 0.04) return;
    this.lastPlay[name] = now;
    const R = Math.random;
    switch (name) {
      case 'step': this.noiseBurst({ dur: 0.07, vol: 0.06 * v, type: 'lowpass', f: 700 + R() * 300 }); break;
      case 'stepGrass': this.noiseBurst({ dur: 0.08, vol: 0.05 * v, type: 'bandpass', f: 2200 + R() * 800, q: 0.7 }); break;
      case 'stepWater': this.noiseBurst({ dur: 0.18, vol: 0.09 * v, type: 'bandpass', f: 1200, q: 0.8 }); break;
      case 'jump': this.noiseBurst({ dur: 0.1, vol: 0.06 * v, type: 'lowpass', f: 900 }); break;
      case 'land': this.tone({ f0: 110, f1: 60, dur: 0.12, vol: 0.2 * v }); this.noiseBurst({ dur: 0.1, vol: 0.08 * v, type: 'lowpass', f: 600 }); break;
      case 'swing': this.noiseBurst({ dur: 0.18, vol: 0.07 * v, type: 'bandpass', f: 600, f1: 2400, q: 1.5 }); break;
      case 'chop':
        this.tone({ f0: 180, f1: 90, dur: 0.14, vol: 0.4 * v });
        this.noiseBurst({ dur: 0.12, vol: 0.25 * v, type: 'bandpass', f: 1100, q: 1.2 });
        this.tone({ type: 'triangle', f0: 620, f1: 420, dur: 0.08, vol: 0.08 * v, at: 0.01 });
        break;
      case 'treeFall':
        this.noiseBurst({ dur: 0.35, vol: 0.25 * v, type: 'highpass', f: 1800 });
        this.noiseBurst({ dur: 1.2, vol: 0.12 * v, type: 'lowpass', f: 1400, at: 0.3 });
        this.tone({ f0: 80, f1: 38, dur: 0.6, vol: 0.55 * v, at: 1.25 });
        this.noiseBurst({ dur: 0.5, vol: 0.2 * v, type: 'lowpass', f: 400, at: 1.25 });
        break;
      case 'dig':
        this.noiseBurst({ dur: 0.22, vol: 0.28 * v, type: 'bandpass', f: 500, q: 0.8 });
        for (let i = 0; i < 3; i++) this.tone({ type: 'triangle', f0: 1400 + R() * 900, dur: 0.05, vol: 0.06 * v, at: 0.08 + i * 0.05 });
        break;
      case 'stone': this.tone({ type: 'triangle', f0: 1700, f1: 1200, dur: 0.06, vol: 0.12 * v }); this.tone({ type: 'triangle', f0: 1300, dur: 0.05, vol: 0.08 * v, at: 0.06 }); break;
      case 'pickup': this.tone({ f0: 620, f1: 990, dur: 0.1, vol: 0.18 * v }); this.tone({ f0: 990, f1: 1320, dur: 0.08, vol: 0.1 * v, at: 0.06 }); break;
      case 'craft':
        this.tone({ type: 'triangle', f0: 320, f1: 240, dur: 0.06, vol: 0.25 * v });
        this.tone({ type: 'triangle', f0: 340, f1: 250, dur: 0.06, vol: 0.25 * v, at: 0.14 });
        [880, 1109, 1319, 1760].forEach((f, i) => this.tone({ f0: f, dur: 0.25, vol: 0.09 * v, at: 0.3 + i * 0.06 }));
        break;
      case 'eat': for (let i = 0; i < 3; i++) this.noiseBurst({ dur: 0.06, vol: 0.16 * v, type: 'bandpass', f: 1800 + R() * 900, q: 1.5, at: i * 0.13 }); break;
      case 'hurt': this.tone({ f0: 160, f1: 70, dur: 0.22, vol: 0.45 * v }); this.noiseBurst({ dur: 0.12, vol: 0.15 * v, type: 'lowpass', f: 900 }); this.tone({ type: 'sawtooth', f0: 300, f1: 200, dur: 0.15, vol: 0.05 * v, filter: { type: 'lowpass', f: 900 } }); break;
      case 'growl': {
        const o = this.tone({ type: 'sawtooth', f0: 95, f1: 80, dur: 0.9, vol: 0.12 * v, attack: 0.15, filter: { type: 'lowpass', f: 380 } });
        this.noiseBurst({ dur: 0.8, vol: 0.06 * v, type: 'bandpass', f: 220, q: 2, attack: 0.15 });
        break;
      }
      case 'howl': {
        const c = this.ctx, t = c.currentTime;
        const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(560, t + 0.7); o.frequency.linearRampToValueAtTime(520, t + 1.8); o.frequency.linearRampToValueAtTime(380, t + 2.6);
        const vib = c.createOscillator(); vib.frequency.value = 5.5; const vg = c.createGain(); vg.gain.value = 9; vib.connect(vg); vg.connect(o.frequency);
        const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.7);
        o.connect(fl); fl.connect(g); g.connect(this.amb);
        o.start(t); vib.start(t); o.stop(t + 2.8); vib.stop(t + 2.8);
        break;
      }
      case 'bark': this.tone({ type: 'sawtooth', f0: 520, f1: 280, dur: 0.09, vol: 0.14 * v, filter: { type: 'lowpass', f: 1500 } }); this.tone({ type: 'sawtooth', f0: 480, f1: 260, dur: 0.09, vol: 0.12 * v, at: 0.16, filter: { type: 'lowpass', f: 1500 } }); break;
      case 'yelp': this.tone({ f0: 1000, f1: 620, dur: 0.16, vol: 0.14 * v }); break;
      case 'whimper': this.tone({ type: 'triangle', f0: 720, f1: 380, dur: 0.5, vol: 0.12 * v }); break;
      case 'bite': this.noiseBurst({ dur: 0.08, vol: 0.25 * v, type: 'bandpass', f: 1500 }); this.tone({ f0: 200, f1: 90, dur: 0.1, vol: 0.2 * v }); break;
      case 'goat': this.tone({ type: 'sawtooth', f0: 420, f1: 380, dur: 0.5, vol: 0.06 * v, attack: 0.05, filter: { type: 'bandpass', f: 900, q: 3 } }); break;
      case 'poof': this.noiseBurst({ dur: 0.3, vol: 0.15 * v, type: 'lowpass', f: 1200, f1: 300 }); break;
      case 'click': this.tone({ type: 'triangle', f0: 900, dur: 0.035, vol: 0.12 * v }); break;
      case 'coin': this.tone({ type: 'triangle', f0: 1568, dur: 0.12, vol: 0.1 * v }); this.tone({ type: 'triangle', f0: 2093, dur: 0.25, vol: 0.09 * v, at: 0.07 }); break;
      case 'talk': [0, 1, 2].forEach(i => this.tone({ type: 'triangle', f0: 300 + R() * 220, dur: 0.07, vol: 0.06 * v, at: i * 0.08 })); break;
      case 'quest': [659, 784, 988].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.28, vol: 0.12 * v, at: i * 0.09 })); break;
      case 'thunder': this.noiseBurst({ dur: 2.2, vol: 0.35 * v, type: 'lowpass', f: 300 }); break;
      case 'bubble': this.tone({ type: 'sine', f0: 500 + R() * 400, f1: 1200, dur: 0.12, vol: 0.06 * v }); break;
      case 'roar': this.noiseBurst({ dur: 1.0, vol: 0.3 * v, type: 'bandpass', f: 220, f1: 120, q: 1.2 }); this.tone({ type: 'sawtooth', f0: 110, f1: 70, dur: 0.9, vol: 0.08 * v, filter: { type: 'lowpass', f: 600 } }); break;
      case 'error': this.tone({ type: 'square', f0: 220, f1: 180, dur: 0.12, vol: 0.06 * v, filter: { type: 'lowpass', f: 1200 } }); break;
      case 'chime': this.tone({ f0: 1046, dur: 0.6, vol: 0.12 * v }); this.tone({ f0: 1318, dur: 0.6, vol: 0.08 * v, at: 0.08 }); break;
      case 'tame': [523, 659, 784, 1046].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.14 * v, at: i * 0.1 })); break;
      case 'levelUp': [392, 523, 659, 784, 1046].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.35, vol: 0.13 * v, at: i * 0.09 })); break;
      case 'death': [440, 392, 330, 262].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.45, vol: 0.14 * v, at: i * 0.25 })); break;
      case 'splash': this.noiseBurst({ dur: 0.3, vol: 0.18 * v, type: 'bandpass', f: 1300, q: 0.6 }); break;
      case 'place': this.tone({ f0: 140, f1: 70, dur: 0.2, vol: 0.35 * v }); this.noiseBurst({ dur: 0.2, vol: 0.12 * v, type: 'lowpass', f: 700 }); break;
      case 'fire': this.noiseBurst({ dur: 0.5, vol: 0.18 * v, type: 'bandpass', f: 400, f1: 2400, q: 0.7 }); break;
      case 'cook': this.noiseBurst({ dur: 0.8, vol: 0.12 * v, type: 'highpass', f: 3500 }); this.noiseBurst({ dur: 0.6, vol: 0.08 * v, type: 'highpass', f: 5000, at: 0.2 }); break;
      case 'crackle': this.noiseBurst({ dur: 0.02 + R() * 0.03, vol: (0.05 + R() * 0.08) * v, type: 'bandpass', f: 1500 + R() * 3000, q: 2, out: this.amb }); break;
      case 'chirp': {
        const base = 2200 + R() * 1600, n = 2 + Math.floor(R() * 4);
        for (let i = 0; i < n; i++) this.tone({ f0: base, f1: base * (1.2 + R() * 0.4), dur: 0.06, vol: 0.035 * v, at: i * 0.09, out: this.amb });
        break;
      }
      case 'cricket': for (let i = 0; i < 3; i++) this.tone({ f0: 4400 + R() * 200, dur: 0.035, vol: 0.02 * v, at: i * 0.06, out: this.amb }); break;
      // ---- added in the upgrade ----
      case 'mine':
        // pickaxe on rock: bright metallic ping + gritty crunch
        this.tone({ type: 'triangle', f0: 2100 + R() * 300, f1: 1500, dur: 0.12, vol: 0.16 * v });
        this.tone({ type: 'square', f0: 3300, f1: 2600, dur: 0.05, vol: 0.03 * v, filter: { type: 'bandpass', f: 3000, q: 4 } });
        this.noiseBurst({ dur: 0.16, vol: 0.22 * v, type: 'bandpass', f: 900, q: 0.9 });
        for (let i = 0; i < 3; i++) this.noiseBurst({ dur: 0.03, vol: 0.06 * v, type: 'highpass', f: 2500, at: 0.08 + i * 0.05 + R() * 0.03 });
        break;
      case 'rockBreak':
        this.tone({ f0: 120, f1: 50, dur: 0.4, vol: 0.4 * v });
        this.noiseBurst({ dur: 0.5, vol: 0.28 * v, type: 'lowpass', f: 1200, f1: 300 });
        for (let i = 0; i < 6; i++) this.tone({ type: 'triangle', f0: 900 + R() * 1400, dur: 0.04, vol: 0.05 * v, at: 0.15 + i * 0.07 + R() * 0.04 });
        break;
      case 'swim':
        this.noiseBurst({ dur: 0.32, vol: 0.12 * v, type: 'bandpass', f: 700 + R() * 300, f1: 1600, q: 0.7 });
        this.noiseBurst({ dur: 0.2, vol: 0.05 * v, type: 'highpass', f: 3500, at: 0.12 });
        break;
      case 'snort':
        this.noiseBurst({ dur: 0.14, vol: 0.2 * v, type: 'bandpass', f: 380, q: 1.8 });
        this.noiseBurst({ dur: 0.18, vol: 0.18 * v, type: 'bandpass', f: 320, q: 1.6, at: 0.2 });
        this.tone({ type: 'sawtooth', f0: 110, f1: 80, dur: 0.18, vol: 0.06 * v, at: 0.2, filter: { type: 'lowpass', f: 500 } });
        break;
      case 'squeal': this.tone({ type: 'sawtooth', f0: 900, f1: 1400, dur: 0.25, vol: 0.07 * v, filter: { type: 'bandpass', f: 1200, q: 2 } }); break;
      case 'chestOpen':
        // wooden creak + latch
        this.tone({ type: 'triangle', f0: 1800, dur: 0.03, vol: 0.12 * v });
        this.tone({ type: 'sawtooth', f0: 180, f1: 260, dur: 0.35, vol: 0.05 * v, at: 0.04, filter: { type: 'bandpass', f: 700, q: 6 } });
        this.noiseBurst({ dur: 0.25, vol: 0.05 * v, type: 'bandpass', f: 600, q: 3, at: 0.05 });
        break;
      case 'chestClose': this.tone({ f0: 160, f1: 90, dur: 0.12, vol: 0.22 * v }); this.noiseBurst({ dur: 0.08, vol: 0.1 * v, type: 'lowpass', f: 800 }); break;
      case 'discover':
        [523.3, 659.3, 784, 987.8, 1318.5].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.7 - i * 0.08, vol: 0.1 * v, at: i * 0.11 }));
        this.tone({ f0: 261.6, dur: 1.4, vol: 0.07 * v, attack: 0.1 });
        this.tone({ f0: 392, dur: 1.4, vol: 0.05 * v, attack: 0.1 });
        break;
      case 'gull': {
        const base = 1250 + R() * 400, n = 2 + Math.floor(R() * 3);
        for (let i = 0; i < n; i++) this.tone({ type: 'sawtooth', f0: base, f1: base * 0.62, dur: 0.16, vol: 0.022 * v, at: i * 0.2, attack: 0.02, out: this.amb, filter: { type: 'bandpass', f: base, q: 4 } });
        break;
      }
      case 'frog': {
        const base = 180 + R() * 80, n = 1 + Math.floor(R() * 3);
        for (let i = 0; i < n; i++) this.tone({ type: 'square', f0: base, f1: base * 0.8, dur: 0.07, vol: 0.025 * v, at: i * 0.16, out: this.amb, filter: { type: 'lowpass', f: 700 } });
        break;
      }
      case 'owl': this.tone({ f0: 420, f1: 380, dur: 0.35, vol: 0.04 * v, attack: 0.06, out: this.amb }); this.tone({ f0: 400, f1: 360, dur: 0.5, vol: 0.04 * v, at: 0.45, attack: 0.06, out: this.amb }); break;
      case 'leaves': this.noiseBurst({ dur: 0.6 + R() * 0.6, vol: 0.03 * v, type: 'highpass', f: 2800 + R() * 1500, attack: 0.2, out: this.amb }); break;
      case 'hover': this.tone({ type: 'triangle', f0: 1400, dur: 0.02, vol: 0.04 * v }); break;
      case 'open': this.tone({ type: 'triangle', f0: 600, f1: 900, dur: 0.07, vol: 0.08 * v }); break;
      case 'close': this.tone({ type: 'triangle', f0: 800, f1: 540, dur: 0.07, vol: 0.07 * v }); break;
      case 'equip': this.tone({ type: 'triangle', f0: 1200, f1: 1500, dur: 0.05, vol: 0.09 * v }); this.noiseBurst({ dur: 0.06, vol: 0.05 * v, type: 'highpass', f: 3000, at: 0.02 }); break;
      case 'heal': [659, 880, 1175].forEach((f, i) => this.tone({ f0: f, dur: 0.3, vol: 0.08 * v, at: i * 0.07 })); break;
      case 'save': this.tone({ type: 'triangle', f0: 880, dur: 0.1, vol: 0.08 * v }); this.tone({ type: 'triangle', f0: 1320, dur: 0.18, vol: 0.07 * v, at: 0.09 }); break;
      default: break;
    }
  }

  // ---- ambience & music ----
  startAmbience() {
    const c = this.ctx;
    // surf: looping noise through a lowpass, amplitude swelling like waves
    const surf = c.createBufferSource(); surf.buffer = this.noise; surf.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const sg = c.createGain(); sg.gain.value = 0.05;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.11;
    const lg = c.createGain(); lg.gain.value = 0.04;
    lfo.connect(lg); lg.connect(sg.gain);
    surf.connect(lp); lp.connect(sg); sg.connect(this.amb);
    this.surfLP = lp;
    surf.start(); lfo.start();
    this.surfGain = sg;
    // wind: band-passed noise with a slow filter sweep
    const wind = c.createBufferSource(); wind.buffer = this.noise; wind.loop = true; wind.playbackRate.value = 0.5;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.6;
    const wlfo = c.createOscillator(); wlfo.frequency.value = 0.05; const wlg = c.createGain(); wlg.gain.value = 180;
    wlfo.connect(wlg); wlg.connect(bp.frequency);
    const wg = c.createGain(); wg.gain.value = 0.025;
    wind.connect(bp); bp.connect(wg); wg.connect(this.amb);
    wind.start(); wlfo.start();
    this.windGain = wg;
    // underwater: everything (except music) passes through a lowpass that
    // closes while the player is swimming
    this.under = c.createBiquadFilter(); this.under.type = 'lowpass'; this.under.frequency.value = 20000;
    this.amb.disconnect(); this.sfx.disconnect();
    this.amb.connect(this.under); this.sfx.connect(this.under); this.under.connect(this.master);
    // rain: bright hiss whose level follows the weather
    const rain = c.createBufferSource(); rain.buffer = this.noise; rain.loop = true; rain.playbackRate.value = 1.3;
    const rhp = c.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 1800;
    const rg = c.createGain(); rg.gain.value = 0;
    rain.connect(rhp); rhp.connect(rg); rg.connect(this.amb); rain.start();
    this.rainGain = rg; this.rainLevel = 0; this.windBoost = 1;
    this.gullT = 3; this.frogT = 2; this.owlT = 20; this.leafT = 4;
    this.ambT = 0; this.musicT = 0; this.beat = 0; this.chordT = 0;
  }

  setRain(v, wind = 1) { this.rainLevel = v; this.windBoost = wind; }
  update(dt, { listener, night, nearFire, seaDist, height = 2, swimming = false, inside = false }) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.listener = listener;
    this.night = night;
    const now = this.ctx.currentTime;
    const coast = Math.max(0, 1 - seaDist / 45);
    // surf louder (and brighter) near the coast, softer indoors
    const surfVol = (0.02 + 0.07 * coast) * (inside ? 0.45 : 1) * (swimming ? 1.4 : 1);
    this.surfGain.gain.setTargetAtTime(surfVol, now, 0.5);
    this.surfLP.frequency.setTargetAtTime(420 + coast * 380, now, 0.6);
    // wind picks up on high ground and at night, drops indoors
    const windVol = (0.018 + Math.min(1, Math.max(0, (height - 4) / 18)) * 0.05 + night * 0.008) * (inside ? 0.3 : 1);
    this.windGain.gain.setTargetAtTime(windVol * (this.windBoost || 1), now, 0.8);
    if (this.rainGain) this.rainGain.gain.setTargetAtTime((this.rainLevel || 0) * 0.06 * (inside ? 0.5 : 1), now, 0.6);
    this.under.frequency.setTargetAtTime(swimming ? 650 : 20000, now, 0.12);
    this.ambT -= dt;
    if (this.ambT <= 0) {
      this.ambT = 0.4 + Math.random() * 1.6;
      const away = inside ? 0.4 : 1;
      if (night < 0.5) { if (Math.random() < 0.55 * (1 - coast * 0.6)) this.play('chirp', { vol: away }); }
      else if (Math.random() < 0.8) this.play('cricket', { vol: away });
    }
    this.gullT -= dt;
    if (this.gullT <= 0) { this.gullT = 4 + Math.random() * 9; if (night < 0.4 && coast > 0.25) this.play('gull', { vol: coast }); }
    this.frogT -= dt;
    if (this.frogT <= 0) { this.frogT = 1.2 + Math.random() * 3; if (night > 0.5 && coast < 0.85) this.play('frog', { vol: 0.8 }); }
    this.owlT -= dt;
    if (this.owlT <= 0) { this.owlT = 18 + Math.random() * 30; if (night > 0.6 && coast < 0.6) this.play('owl'); }
    this.leafT -= dt;
    if (this.leafT <= 0) { this.leafT = 3 + Math.random() * 6; if (!inside && !swimming) this.play('leaves', { vol: 0.8 + night * 0.4 }); }
    if (nearFire > 0 && Math.random() < dt * 9 * nearFire) this.play('crackle', { vol: nearFire });
    // generative music: soft marimba over a slow pad, pentatonic
    this.musicT -= dt;
    if (this.musicT <= 0 && this.vol.music > 0.01) {
      const tempo = night > 0.5 ? 0.62 : 0.42;
      this.musicT = tempo;
      this.beat++;
      const scale = night > 0.5 ? [220, 261.6, 293.7, 329.6, 392, 440, 523.3] : [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
      if (Math.random() < (night > 0.5 ? 0.3 : 0.42)) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        this.tone({ f0: f, dur: 0.9, vol: 0.11, out: this.music });
        this.tone({ f0: f * 4, dur: 0.18, vol: 0.02, out: this.music });
      }
      if (this.beat % 16 === 1) {
        const roots = night > 0.5 ? [110, 87.3, 98, 82.4] : [130.8, 110, 98, 116.5];
        const r = roots[Math.floor(this.beat / 16) % roots.length];
        [r, r * 1.5, r * 2].forEach(f => this.tone({ type: 'triangle', f0: f, dur: tempo * 14, vol: 0.025, attack: 1.2, out: this.music }));
      }
    }
  }
}
