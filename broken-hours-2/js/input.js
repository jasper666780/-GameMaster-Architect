'use strict';
// Touch for each half, keyboard for one or two, and up to two controllers.
const KEYS = [{ KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', Space: 'jump', KeyF: 'hit', KeyG: 'roll', KeyE: 'power', KeyC: 'power2', KeyQ: 'team', KeyR: 'swap', KeyT: 'wait', KeyX: 'ctx' }, { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', Enter: 'jump', KeyK: 'hit', KeyL: 'roll', KeyP: 'power', KeyI: 'power2', KeyO: 'team', KeyM: 'ctx' }];
const PADS = [[0, 'jump'], [1, 'roll'], [2, 'hit'], [3, 'team'], [5, 'power'], [7, 'power2'], [4, 'swap'], [6, 'wait'], [8, 'ctx']], touch = [], keys = {}, padOf = {}; let lastPad = {};
const setDev = (i, d) => { if (halves[i].dataset.dev !== d) halves[i].dataset.dev = d; };
function press(slot, a) { if (G.mode === 'talk' || G.scene) { if (a === 'jump' || a === 'hit' || a === 'ctx') Story.next(); return; } if (G.mode !== 'play') return; const h = G.heroes[slotHero(slot)]; if (a === 'swap') { G.swap(); return; } if (a === 'wait') { G.waitCome(); return; } if (a === 'ctx') { const c = G['ctx' + h.i]; if (c) c.go(); return; } h.in.held[a] = h.in.pressed[a] = true; }
const lift = (slot, a) => { for (const h of G.sit === 'solo' ? G.heroes : [G.heroes[slotHero(slot)]]) h.in.held[a] = false; };
function clearInput() { for (const k in keys) delete keys[k]; touch.forEach((t) => t.clear()); for (const h of G.heroes || []) { h.in.pressed = {}; h.in.held = {}; h.in.x = h.in.y = 0; } }
halves.forEach((el, i) => {
  const base = el.querySelector('.stick'), knob = base.firstElementChild, btn = {}, st = touch[i] = { x: 0, y: 0, cx: 0, cy: 0, clear() { sid = cid = null; st.x = st.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.cssText = ''; for (const k in btn) { btn[k].classList.remove('on'); delete btn[k]; } } }; let sid = null, cid = null, o, last;
  const at = (e) => { const r = el.getBoundingClientRect(), f = G.sit === 'face' && i; return { x: f ? r.right - e.clientX : e.clientX - r.left, y: f ? r.bottom - e.clientY : e.clientY - r.top, w: r.width }; }; // in this player's own directions
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.say')) { Story.next(); return; } if (G.mode !== 'play') return; e.preventDefault(); const b = e.target.closest('[data-act]'), q = at(e); if (e.pointerType === 'touch') setDev(i, 'touch'); try { el.setPointerCapture(e.pointerId); } catch { /* optional */ }
    if (b) { btn[e.pointerId] = b; b.classList.add('on'); press(i, b.dataset.act); return; }
    if (q.x < q.w * 0.5 && sid === null && e.pointerType === 'touch') { sid = e.pointerId; o = q; base.style.left = q.x - 62 + 'px'; base.style.top = q.y - 62 + 'px'; base.style.bottom = 'auto'; base.style.transform = 'none'; base.classList.add('on'); } else if (cid === null) { cid = e.pointerId; last = q; }
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== sid && e.pointerId !== cid) return; const q = at(e); if (e.pointerId === sid) { let x = (q.x - o.x) / 46, y = (q.y - o.y) / 46; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } st.x = x; st.y = -y; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; } else { st.cx += q.x - last.x; st.cy += q.y - last.y; last = q; } });
  const end = (e) => { const b = btn[e.pointerId]; if (b) { b.classList.remove('on'); lift(i, b.dataset.act); delete btn[e.pointerId]; } if (e.pointerId === sid) { sid = null; st.x = st.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.cssText = ''; } if (e.pointerId === cid) cid = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); setDev(i, matchMedia('(pointer: coarse)').matches ? 'touch' : 'key');
});
$('say').addEventListener('pointerdown', () => Story.next());
addEventListener('keydown', (e) => { if (G.mode !== 'play' && G.mode !== 'talk') return; if (e.code === 'Escape') { if (G.mode === 'play') G.pause(); return; } KEYS.forEach((K, i) => { const a = K[e.code]; if (!a) return; e.preventDefault(); if (e.repeat) return; const s = G.sit === 'solo' ? 0 : i; setDev(s, 'key'); keys[s + a] = true; if (a.length > 1) press(s, a); }); });
addEventListener('keyup', (e) => KEYS.forEach((K, i) => { const a = K[e.code]; if (a) { const s = G.sit === 'solo' ? 0 : i; keys[s + a] = false; if (a.length > 1) lift(s, a); } }));
addEventListener('blur', clearInput); document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') G.pause(); });
for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, (e) => { if (!e.target.closest('#panel, #title, #mid, .say, #skipscene')) e.preventDefault(); }, { passive: false }); // no zooming or scrolling while playing
for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault());
function readInput(dt) {
  // Alone, any controller plays. With two players the first one pressed plays Marsh and the second plays Mallow.
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [], ax = (v) => Math.abs(v || 0) < 0.18 ? 0 : v, now = {}, move = [{ x: 0, y: 0 }, { x: 0, y: 0 }], look = [[0, 0], [0, 0]], solo = G.sit === 'solo';
  for (const p of pads) {
    if (!solo && !(p.index in padOf) && p.buttons.some((b) => b.pressed)) padOf[p.index] = Object.values(padOf).includes(1) ? 0 : 1; const i = solo ? 0 : padOf[p.index]; if (i === undefined) continue; move[i].x += ax(p.axes[0]); move[i].y -= ax(p.axes[1]); look[i][0] += ax(p.axes[2]) * dt * 330; look[i][1] += ax(p.axes[3]) * dt * 230; if (move[i].x || move[i].y) setDev(i, 'pad');
    for (const [b, a] of PADS) { const k = p.index + ':' + b, on = !!(p.buttons[b] && p.buttons[b].pressed); now[k] = on; if (on && !lastPad[k]) { setDev(i, 'pad'); press(i, a); } if (!on && lastPad[k]) lift(i, a); } const k = p.index + ':9'; now[k] = !!(p.buttons[9] && p.buttons[9].pressed); if (now[k] && !lastPad[k] && G.mode === 'play') G.pause();
  } lastPad = now;
  for (const s of slots()) {
    const h = G.heroes[slotHero(s)], k = (a) => (keys[s + a] ? 1 : 0), q = touch[s]; let x = k('r') - k('l') + q.x + move[s].x, y = k('u') - k('d') + q.y + move[s].y; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } h.in.x = x; h.in.y = y; const c = solo ? View.solo : h.cam, cx = q.cx + look[s][0], cy = q.cy + look[s][1]; q.cx = q.cy = 0; if (cx || cy) { c.yaw -= cx * 0.0085; if (!solo && View.merge > 0.5) { View.yaw -= cx * 0.0085; View.idle = 0; } c.pitch = clamp(c.pitch + cy * 0.005, 0.06, 1.1); c.idle = 0; } else c.idle += dt;
  }
}
