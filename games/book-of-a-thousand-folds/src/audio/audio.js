// Procedural paper audio (Web Audio): paper-rustle effects and a small music-box sequencer per page.
// No audio files are used. Captions are emitted for every sound cue (subtitles setting).
const SCALES = {
  'major pentatonic': [0, 2, 4, 7, 9], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  'phrygian dominant': [0, 1, 4, 5, 7, 8, 10], 'major (swing)': [0, 2, 4, 5, 7, 9, 11], 'whole-tone': [0, 2, 4, 6, 8, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
  'major with modulations': [0, 2, 4, 5, 7, 9, 11],
};
const CAPTIONS = { fold: '[paper folding]', jump: '[paper flap]', collect: '[soft chime]', turn: '[a giant page turns]', soggy: '[soggy squelch]', talk: '', step: '', land: '[paper thump]', unlock: '[bright chime]', fail: '[paper slides]', climb: '[paper scrape]' };

export class PaperAudio {
  constructor() { this.ctx = null; this.music = 0.6; this.sfx = 0.8; this.onCaption = null; this.seq = null; this.page = null; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.mBus = this.ctx.createGain(); this.mBus.gain.value = this.music * 0.35; this.mBus.connect(this.master);
    this.sBus = this.ctx.createGain(); this.sBus.gain.value = this.sfx; this.sBus.connect(this.master);
    const len = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (this.page) this.playPage(this.page);
  }
  setVolumes(music, sfx) { this.music = music; this.sfx = sfx; if (this.ctx) { this.mBus.gain.value = music * 0.35; this.sBus.gain.value = sfx; } }
  rustle(dur = 0.15, freq = 2500, gain = 0.3, when = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.6 + Math.random() * 0.8;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.sBus); src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  tone(freq, dur, type = 'triangle', gain = 0.2, when = 0, bus = this.sBus) {
    if (!this.ctx) return; const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  play(name) {
    if (this.onCaption && CAPTIONS[name]) this.onCaption(CAPTIONS[name]);
    switch (name) {
      case 'fold': for (let i = 0; i < 7; i++) this.rustle(0.07, 1800 + Math.random() * 3000, 0.25, i * 0.11); break;
      case 'jump': this.rustle(0.12, 1200, 0.25); break;
      case 'land': this.rustle(0.1, 600, 0.3); break;
      case 'step': this.rustle(0.05, 3200, 0.06); break;
      case 'climb': this.rustle(0.18, 1500, 0.2); break;
      case 'collect': [0, 4, 7, 12].forEach((s, i) => this.tone(880 * 2 ** (s / 12), 0.5, 'sine', 0.12, i * 0.07)); break;
      case 'unlock': [0, 7, 12, 16, 19].forEach((s, i) => this.tone(523 * 2 ** (s / 12), 0.8, 'triangle', 0.12, i * 0.09)); break;
      case 'talk': this.tone(500 + Math.random() * 300, 0.05, 'square', 0.03); break;
      case 'turn': for (let i = 0; i < 14; i++) this.rustle(0.5, 400 + i * 120, 0.18, i * 0.12); break;
      case 'soggy': this.tone(120, 0.4, 'sine', 0.3); this.rustle(0.3, 300, 0.2); break;
      case 'fail': this.rustle(0.6, 800, 0.3); this.tone(200, 0.5, 'triangle', 0.1); break;
      default: break;
    }
  }
  // Music: a gentle music-box pattern built from the page's scale and tempo.
  playPage(entry) {
    this.page = entry; if (!this.ctx) return;
    if (this.seq) clearInterval(this.seq);
    const sc = SCALES[entry.music?.scale] || SCALES['major pentatonic']; const bpm = entry.music?.tempo || 80;
    const root = 220 * 2 ** (((entry.page * 5) % 12) / 12); const step = 60 / bpm / 2;
    let beat = 0, next = this.ctx.currentTime + 0.1; let seed = entry.page * 7919;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const motif = Array.from({ length: 16 }, () => (rnd() < 0.7 ? Math.floor(rnd() * sc.length * 2) : -1));
    const wave = /flute|pipe|reed|whistle/.test((entry.music?.instruments || []).join()) ? 'sine' : 'triangle';
    this.seq = setInterval(() => {
      if (!this.ctx) return;
      while (next < this.ctx.currentTime + 0.3) {
        const n = motif[beat % 16]; const bar = Math.floor(beat / 16) % 4; const shift = [0, 3, 4, 2][bar];
        if (n >= 0) { const deg = (n + shift) % (sc.length * 2); const semi = sc[deg % sc.length] + 12 * Math.floor(deg / sc.length); this.tone(root * 2 ** (semi / 12), step * 3.2, wave, 0.18, next - this.ctx.currentTime, this.mBus); }
        if (beat % 8 === 0) this.tone(root / 2 * 2 ** (sc[shift % sc.length] / 12), step * 7, 'sine', 0.16, next - this.ctx.currentTime, this.mBus);
        if (beat % 4 === 2) this.rustle(0.04, 5000, 0.04, next - this.ctx.currentTime);
        next += step; beat++;
      }
    }, 100);
  }
}
