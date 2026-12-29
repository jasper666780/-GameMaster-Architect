'use strict';
// On-screen parts: health lines, goal, marker, speech, choices, panels.
const $ = (id) => document.getElementById(id);
class UI {
  constructor() {
    this.lagHp = 1; this.pool = []; this.v = new T.Vector3(); this.sayT = null; this.pwb = {}; this.sel = 0; this.closeFn = null;
    for (let i = 0; i < 8; i++) { const d = document.createElement('div'); d.innerHTML = '<i></i><i></i>'; d.hidden = true; $('bars').append(d); this.pool.push(d); }
    $('say').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) this.advance(); });
    $('view').addEventListener('pointerdown', () => this.advance()); $('touch').addEventListener('pointerdown', () => this.advance());
    $('pausebtn').onclick = () => G.pause(); $('skipscene').onclick = () => G.skipScene(); $('skipstep').onclick = () => { Snd.play('ui'); Story.skipStep(); };
    addEventListener('keydown', (e) => this.key(e));
  }
  // ---------- small messages ----------
  pop(t, cls = '') { const last = $('pops').lastElementChild; if (last && last.textContent === t && performance.now() - last.at < 1400) return; const d = document.createElement('div'); d.textContent = t; d.className = cls; d.at = performance.now(); $('pops').append(d); while ($('pops').children.length > 2) $('pops').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
  place(name, sub) { const p = $('place'); p.textContent = name; const s = document.createElement('small'); s.textContent = sub; p.append(s); p.classList.add('on'); clearTimeout(this.pt); this.pt = setTimeout(() => p.classList.remove('on'), 2800); }
  hurt() { $('hurtveil').style.opacity = 1; setTimeout(() => { $('hurtveil').style.opacity = 0; }, 130); }
  // ---------- speech ----------
  say(who, text) { return new Promise((res) => { if (G.skipping) return res(); $('say').hidden = false; $('who').textContent = who; $('line').textContent = ''; $('choices').replaceChildren(); $('next').hidden = false; this.talk = { text, n: 0, at: G.t, res, who }; }); }
  advance() { const s = this.talk; if (!s || s.choice || G.t - s.at < 0.18) return; if (s.n < s.text.length) { s.n = s.text.length; $('line').textContent = s.text; s.at = G.t; } else { this.talk = null; $('say').hidden = true; Snd.play('ui'); s.res(); } }
  ask(who, text, opts) { return new Promise((res) => { Input_.release(); $('say').hidden = false; $('who').textContent = who; $('line').textContent = text; $('next').hidden = true; this.sel = 0; const done = (i) => { this.talk = null; $('say').hidden = true; $('choices').replaceChildren(); Snd.play('ui'); res(i); }; $('choices').replaceChildren(...opts.map((o, i) => { const b = document.createElement('button'); b.textContent = o; b.className = i ? 'quiet' : 'sel'; b.onclick = () => done(i); return b; })); this.talk = { choice: true, text, n: text.length, at: G.t, res: done }; }); }
  cutTalk() { const s = this.talk; if (s && !s.choice) { this.talk = null; $('say').hidden = true; s.res(); } }
  // ---------- panels ----------
  open(html, onClose) { Input_.release(); $('panelbox').innerHTML = html; $('panel').hidden = false; $('panelbox').scrollTop = 0; this.closeFn = onClose; this.sel = 0; G.mode = 'panel'; const b = this.focusables()[0]; b && b.focus({ preventScroll: true }); }
  close() { const f = this.closeFn; this.closeFn = null; $('panel').hidden = true; G.mode = 'play'; G.input.pressed = {}; $('view').focus && document.activeElement && document.activeElement.blur(); f && f(); }
  get panelOpen() { return !$('panel').hidden; }
  focusables() { const root = this.panelOpen ? $('panelbox') : this.talk && this.talk.choice ? $('choices') : G.mode === 'title' ? $('titlebtns') : null; return root ? [...root.querySelectorAll('button:not(:disabled),input,select')] : []; }
  nav(d) { const f = this.focusables(); if (!f.length) return; let i = f.indexOf(document.activeElement); i = i < 0 ? this.sel : i; this.sel = (i + d + f.length) % f.length; f.forEach((b, k) => b.classList.toggle('sel', k === this.sel)); f[this.sel].focus(); Snd.play('ui'); }
  pick() { const f = this.focusables(), b = f.includes(document.activeElement) ? document.activeElement : f[this.sel]; b && b.click(); }
  key(e) {
    if (e.repeat) return; const f = this.focusables(); if (!f.length) return; const inField = /INPUT|SELECT/.test(e.target.tagName);
    if (e.code === 'ArrowDown' || (e.code === 'ArrowRight' && !inField)) { this.nav(1); e.preventDefault(); } else if (e.code === 'ArrowUp' || (e.code === 'ArrowLeft' && !inField)) { this.nav(-1); e.preventDefault(); }
    else if (['Enter', 'Space', 'KeyE'].includes(e.code) && !inField && e.target.tagName !== 'BUTTON') { this.pick(); e.preventDefault(); } else if (e.code === 'Escape' && this.panelOpen && this.closeFn !== false) { e.preventDefault(); this.close(); }
  }
  pad(I) { if (I.device !== 'pad' || !this.focusables().length) return false; const y = I.pad.y || -I.pad.x; if (Math.abs(y) > 0.5 && !this.padMoved) { this.nav(y > 0 ? -1 : 1); this.padMoved = true; } if (Math.abs(y) < 0.3) this.padMoved = false; if (I.pressed.jump) this.pick(); else if ((I.pressed.roll || I.pressed.pause) && this.panelOpen && this.closeFn !== false) this.close(); return true; }
  // ---------- every frame ----------
  project(x, y, z) { const v = this.v.set(x, y, z).project(G.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind: v.z > 1 }; }
  set(k, v, f) { if (this[k] !== v) { this[k] = v; f(v); } }
  tick(dt) {
    const s = this.talk; if (s && !s.choice) { const n = Math.min(s.text.length, s.n + dt * 55); if (Math.floor(n) !== Math.floor(s.n)) { $('line').textContent = s.text.slice(0, Math.floor(n)); if (Math.floor(n) % 4 === 0) Snd.play('talk'); } s.n = n; const p = G.input.pressed; if (p.use || p.jump || p.attack) this.advance(); }
    if (G.mode === 'title') return;
    const P = G.player, k = clamp(P.hp / P.max, 0, 1); this.lagHp = k > this.lagHp ? k : damp(this.lagHp, k, 2, dt); this.set('_h1', k.toFixed(3), (v) => { $('hp').children[1].style.transform = `scaleX(${v})`; }); this.set('_h0', this.lagHp.toFixed(3), (v) => { $('hp').children[0].style.transform = `scaleX(${v})`; }); this.set('_low', k < 0.3 && k > 0, (v) => $('hp').classList.toggle('low', v)); this.set('_max', P.max, (v) => { $('hp').style.width = Math.min(100, v / 1.6 + 5) + '%'; });
    this.set('_c', G.save.coins, (v) => { $('coins').textContent = v; }); this.set('_s', G.save.snacks, (v) => { $('snacks').textContent = v; $('snackbox').hidden = !v; document.querySelector('[data-act=snack]').hidden = !v; });
    const B = G.boss, on = B.active && !B.dead; this.set('_b', on, (v) => { $('boss').hidden = !v; $('boss').firstElementChild.textContent = B.name; $('bosshp').setAttribute('aria-label', B.name + '’s health'); $('goal').classList.toggle('fight', v); }); if (on) { $('bosshp').children[1].style.transform = `scaleX(${B.hp / B.max})`; $('bosshp').children[0].style.transform = `scaleX(${Math.max(B.trail, B.hp / B.max)})`; }
    const wet = !!P.wet, low = wet && P.breath < 15.9; this.set('_air', low, (v) => { $('air').hidden = !v; }); if (low) $('air').firstElementChild.style.transform = `scaleX(${clamp(P.breath / 16, 0, 1)})`; this.set('_wet', wet, (v) => { document.querySelector('[data-act=roll]').textContent = v ? 'Dive' : 'Roll'; document.querySelector('[data-act=jump]').textContent = v ? 'Up' : 'Jump'; });
    const dig = P.canDig() && (P.ground || !!this._dig), show = dig && !G.busy(); this.set('_dig', dig, (v) => { document.querySelector('[data-act=dig]').hidden = !v; }); if (show && !G.save.digTip) { G.save.digTip = true; this.pop(`New! Hold ${G.input.label('dig')} to go under the ground. Let go to pop out`); }
    this.set('_glow', !!G.save.pulse, (v) => { document.querySelector('[data-act=glow]').hidden = !v; }); if (G.save.pulse) this.set('_gcd', P.glowCd > 0, (v) => { document.querySelector('[data-act=glow]').style.opacity = v ? 0.45 : 1; });
    const mine = Powers.on, S = Powers.shape, Q = Powers.split; for (const [k, n] of POWERS) { const show = mine || (k === 'morph' && !!S) || (k === 'split' && !!Q), b = this.pwb[k] ||= document.querySelector(`[data-act=${k}]`); this.set('_p' + k, show, (v) => { b.hidden = !v; }); if (!show) continue; this.set('_q' + k, Powers.cd[k] > 0, (v) => { b.style.opacity = v ? 0.42 : 1; }); if (k === 'morph') this.set('_mt', !!S, (v) => { b.textContent = v ? 'Back' : 'Morph'; }); if (k === 'split') this.set('_st', !!Q, (v) => { b.textContent = v ? 'Join' : 'Split'; }); void n; }
    const left = S ? S.t / 10 : Q ? Q.t / 20 : -1; this.set('_pl', S ? SHAPES[S.kind][0].replace(/^an? /, '') : Q ? 'Split' : '', (v) => { $('power').hidden = !v; $('power').firstElementChild.textContent = v; }); if (left >= 0) $('power').querySelector('.fill').style.transform = `scaleX(${clamp(left, 0, 1)})`;
    this.set('_run', Mid.clock(), (v) => { $('runtime').hidden = !v; $('runtime').textContent = v; }); const cut = G.scene_ > 0; this.set('_cut', cut, (v) => { $('skipscene').hidden = !v; $('pausebtn').hidden = v; $('goal').hidden = v; $('touch').classList.toggle('live', !v && G.mode === 'play'); });
    this.set('_goal', Story.goalText(), (v) => { $('goaltext').textContent = v; }); this.set('_hint', Story.hintText(), (v) => { $('hint').hidden = !v; $('hint').textContent = v; }); this.set('_skip', Story.canSkip(), (v) => { $('skipstep').hidden = !v; });
    const u = !G.busy() && G.usable(); this.set('_use', u ? u.label : '', (v) => { $('prompt').hidden = !v; if (v) $('prompt').lastElementChild.textContent = v; const b = document.querySelector('[data-act=use]'); b.hidden = !v; b.textContent = v ? (v === 'Put down' ? 'Drop' : v.split(' ')[0]) : 'Use'; }); this.set('_key', G.input.label('use'), (v) => { $('prompt').firstElementChild.textContent = v; });
    // thin purple lines over enemies that have been hit
    let i = 0; if (!cut) for (const e of G.enemies) { if (!e.alive || e.bar <= 0 || i >= this.pool.length) continue; const q = this.project(e.p.x, e.p.y + 2.1, e.p.z); if (q.behind) continue; const d = this.pool[i++]; d.hidden = false; d.style.transform = `translate(${q.x}px,${q.y}px)`; d.children[0].style.transform = `scaleX(${Math.max(e.trail, e.hp / e.max)})`; d.children[1].style.transform = `scaleX(${e.hp / e.max})`; } for (; i < this.pool.length; i++) this.pool[i].hidden = true;
    // marker to the next step, held at the screen edge when it is out of view
    const m = !G.busy() && !on && Story.target(), el = $('marker'); el.hidden = !m; if (m) { const q = this.project(m.x, m.y + 2.6, m.z), W2 = innerWidth / 2, H2 = innerHeight / 2; let x = q.x - W2, y = q.y - H2; if (q.behind) { x = -x; y = Math.abs(y) + H2; } const lx = W2 - 44, ty = H2 - 120, by = H2 - (G.input.device === 'touch' ? 240 : 70), kk = Math.min(1, lx / Math.abs(x || 1), (y < 0 ? ty : by) / Math.abs(y || 1)); el.style.transform = `translate(${W2 + x * kk}px,${H2 + y * kk}px)`; this.set('_dist', Math.round(hyp(m.x - P.p.x, m.z - P.p.z)), (v) => { el.lastElementChild.textContent = v > 5 ? v + ' steps' : ''; }); }
  }
}
