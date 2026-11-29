// Paper interface: HUD, dialogue box, book map (all 500 pages), fold collection, settings, title, toasts, captions, touch controls.
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class UI {
  constructor(root) {
    this.root = root; this.handlers = {};
    root.innerHTML = `
      <div id="hud" class="hidden">
        <div class="paper tag" id="hud-page"></div>
        <div class="paper tag" id="hud-quest"></div>
        <div class="paper tag" id="hud-counts"></div>
        <div id="hud-folds"></div>
        <div id="hud-hint" class="paper tag hidden"></div>
        <button class="fold-btn small" id="hud-menu" aria-label="Menu">☰</button>
      </div>
      <div id="captions" aria-live="polite"></div>
      <div id="toasts" aria-live="polite"></div>
      <div id="letterbox" class="hidden"><div class="bar top"></div><div class="bar bottom"></div><div id="cine-text" class="paper"></div></div>
      <div id="dialogue" class="paper torn hidden" role="dialog" aria-live="polite"><div id="dlg-name"></div><div id="dlg-text"></div><div id="dlg-choices"></div><div id="dlg-more">▸</div></div>
      <div id="turn-hud" class="hidden"><div class="paper tag" id="turn-msg"></div><div id="turn-bar"><div id="turn-fill"></div><div id="turn-pip"></div></div></div>
      <div id="overlay" class="hidden"></div>
      <div id="touch" class="hidden">
        <div id="stick"><div id="nub"></div></div>
        <div id="tbtns"><button data-a="jump" class="fold-btn">Jump</button><button data-a="interact" class="fold-btn">Talk</button><button data-a="fold" class="fold-btn">Fold</button><button data-a="run" class="fold-btn">Run</button></div>
        <div id="lookpad"></div>
      </div>`;
    this.hud = { page: $('#hud-page'), quest: $('#hud-quest'), counts: $('#hud-counts'), folds: $('#hud-folds'), hint: $('#hud-hint') };
    $('#hud-menu').onclick = () => this.fire('menu');
    this.dlg = { box: $('#dialogue'), name: $('#dlg-name'), text: $('#dlg-text'), choices: $('#dlg-choices') };
    this.dlg.box.onclick = (e) => { if (!e.target.closest('button')) this.fire('dialogue-next'); };
  }
  on(name, fn) { this.handlers[name] = fn; }
  fire(name, arg) { this.handlers[name]?.(arg); }
  show(id, on = true) { $(`#${id}`).classList.toggle('hidden', !on); }
  setHud({ page, quest, counts, folds, current, selected }) {
    this.hud.page.textContent = page; this.hud.quest.textContent = quest || ''; this.hud.quest.classList.toggle('hidden', !quest);
    this.hud.counts.textContent = counts;
    const key = folds.join(',') + current;
    if (this._fk !== key) { this._fk = key; this.hud.folds.innerHTML = folds.map((f, i) => `<span class="fold-chip ${f.id === current ? 'on' : ''}" title="${esc(f.name)}">${i + 1}·${esc(f.name)}</span>`).join(''); }
  }
  hint(text) { this.hud.hint.textContent = text || ''; this.hud.hint.classList.toggle('hidden', !text); }
  toast(text, kind = '') { if ([...document.querySelectorAll('.toast:not(.out)')].some((x) => x.textContent === text)) return; const t = el('div', `paper toast ${kind}`, esc(text)); $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200); }
  caption(text) { if (!text || !this.subtitles) return; const c = el('div', 'caption', esc(text)); $('#captions').appendChild(c); setTimeout(() => c.remove(), 1600); }
  dialogue(node) {
    if (!node) { this.show('dialogue', false); return; }
    this.show('dialogue', true); this.dlg.name.textContent = node.speaker; this.dlg.text.textContent = node.text;
    this.dlg.choices.innerHTML = '';
    (node.choices || []).forEach((c, i) => { const b = el('button', 'fold-btn', `${i + 1}. ${esc(c.text)}`); b.onclick = () => this.fire('dialogue-choice', i); this.dlg.choices.appendChild(b); });
    $('#dlg-more').classList.toggle('hidden', !!node.choices);
  }
  cinematic(text) { this.show('letterbox', !!text); $('#cine-text').innerHTML = text || ''; }
  turnHud(on, msg, progress = 0, front = 0) {
    this.show('turn-hud', on); if (!on) return;
    $('#turn-msg').textContent = msg; $('#turn-pip').style.left = `${progress * 100}%`; $('#turn-fill').style.width = `${front * 100}%`;
  }
  // ---- overlays ----
  overlay(html) { const o = $('#overlay'); o.innerHTML = html; o.classList.toggle('hidden', !html); return o; }
  title({ hasSave }) {
    const o = this.overlay(`<div class="cover"><h1>The Book of<br>a Thousand Folds</h1><p class="sub">a paper adventure in 500 pages</p>
      <div class="menu">${hasSave ? '<button class="fold-btn" data-a="continue">Continue</button>' : ''}<button class="fold-btn" data-a="new">${hasSave ? 'New Book' : 'Open the Book'}</button><button class="fold-btn" data-a="settings">Settings</button></div>
      <p class="small-print">Move: WASD / stick · Jump: Space · Talk: E · Fold: Q or 1-4 · Map: M · Pause: Esc</p></div>`);
    o.querySelectorAll('button').forEach((b) => (b.onclick = () => this.fire(`title-${b.dataset.a}`)));
  }
  pause() {
    const o = this.overlay(`<div class="sheet"><h2>Paused</h2><div class="menu col">
      <button class="fold-btn" data-a="resume">Resume</button><button class="fold-btn" data-a="map">Book Map</button><button class="fold-btn" data-a="folds">Fold Collection</button>
      <button class="fold-btn" data-a="settings">Settings</button><button class="fold-btn" data-a="save">Save Now</button><button class="fold-btn" data-a="export">Export / Import Save</button><button class="fold-btn" data-a="title">Title</button></div></div>`);
    o.querySelectorAll('button').forEach((b) => (b.onclick = () => this.fire(`pause-${b.dataset.a}`)));
  }
  bookMap({ chapters, pages, unlocked, current, tracker, chapter }) {
    const ch = chapters.find((c) => c.n === chapter) || chapters[0];
    const list = pages.filter((p) => p.chapter === ch.n);
    const tabs = chapters.map((c) => `<button class="tab ${c.n === ch.n ? 'on' : ''}" data-ch="${c.n}" title="${esc(c.title)}">${c.n}</button>`).join('');
    const tiles = list.map((p) => {
      const un = unlocked.has(p.page), st = tracker?.[p.page] || 'Designed';
      return `<button class="page-tile ${un ? 'open' : 'locked'} ${p.page === current ? 'current' : ''} ${p.secretPage ? 'secret' : ''}" data-p="${p.page}" ${un ? '' : 'aria-disabled="true"'}
        title="${un ? esc(p.name) : (p.secretPage ? 'A secret page' : 'Locked')}: ${esc(st)}"><span class="num">${p.page}</span>${un ? `<span class="nm">${esc(p.name.replace(/^The /, ''))}</span>` : '<span class="seal" aria-label="sealed"></span>'}</button>`;
    }).join('');
    const o = this.overlay(`<div class="sheet wide"><h2>The Book · ${esc(ch.title)}</h2><p class="sub">${esc(ch.theme)} Pages ${list[0].page}–${list.at(-1).page}. ${[...unlocked].length} of 500 pages unlocked.</p>
      <div class="tabs">${tabs}</div><div class="page-grid">${tiles}</div><div id="map-info" class="paper tag">Choose an unlocked page to travel there.</div>
      <div class="menu"><button class="fold-btn" data-a="close">Close</button></div></div>`);
    o.querySelectorAll('.tab').forEach((b) => (b.onclick = () => this.fire('map-chapter', +b.dataset.ch)));
    o.querySelectorAll('.page-tile').forEach((b) => {
      b.onclick = () => this.fire('map-page', +b.dataset.p);
      b.onmouseenter = b.onfocus = () => { const p = pages[+b.dataset.p - 1]; $('#map-info').textContent = unlocked.has(p.page) ? `${p.page}. ${p.name}: ${p.brief} (${tracker?.[p.page] || 'Designed'})` : `${p.page}. ${p.secretPage ? 'A secret page. Find its hidden way in.' : 'Sealed. Reach it from the page before.'}`; };
    });
    o.querySelector('[data-a=close]').onclick = () => this.fire('map-close');
  }
  foldCollection(folds, owned) {
    const cards = folds.map((f) => owned.has(f.id) ? `<div class="card paper"><h3>${esc(f.name)}</h3><p>${esc(f.discovery)}</p><p class="small-print">${Object.entries(f.abilities).map(([k, v]) => `${esc(k)}${typeof v === 'object' ? '' : `: ${esc(v)}`}`).join(' · ')}</p><p class="small-print">Folds: ${f.animation.map(esc).join(' → ')}</p></div>`
      : `<div class="card paper locked"><h3>? ${f.rarity === 'legendary' ? '★' : ''}</h3><p>${f.unlock.page ? `Somewhere around page ${f.unlock.page}.` : 'Unknown.'}</p><p class="small-print">${esc(f.rarity)}${f.status === 'designed' ? ' · coming in a later chapter build' : ''}</p></div>`).join('');
    const o = this.overlay(`<div class="sheet wide"><h2>Fold Collection · ${owned.size} / ${folds.length}</h2><div class="cards">${cards}</div><div class="menu"><button class="fold-btn" data-a="close">Close</button></div></div>`);
    o.querySelector('[data-a=close]').onclick = () => this.fire('overlay-back');
  }
  settings(s, bindings) {
    const row = (label, html) => `<label class="row"><span>${label}</span>${html}</label>`;
    const rng = (k, min, max, step) => `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}">`;
    const chk = (k) => `<input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}>`;
    const keys = Object.entries(bindings).map(([a, codes]) => `<button class="fold-btn small" data-bind="${a}">${esc(a)}: ${esc(codes[0] || '—')}</button>`).join('');
    const o = this.overlay(`<div class="sheet"><h2>Settings</h2>
      ${row('Music volume', rng('musicVolume', 0, 1, 0.05))}${row('Effects volume', rng('sfxVolume', 0, 1, 0.05))}${row('Text size', rng('textSize', 0.8, 1.6, 0.1))}
      ${row('Subtitles and sound captions', chk('subtitles'))}${row('Reduced motion', chk('reducedMotion'))}${row('Ride challenge page turns (skip the run)', chk('skipChallengeTurns'))}
      ${row('Invert camera X', chk('invertX'))}${row('Invert camera Y', chk('invertY'))}${row('Camera sensitivity', rng('sensitivity', 0.3, 2.5, 0.1))}${row('High-contrast seals and text', chk('highContrast'))}
      ${row('Touch controls', `<select data-k="touchControls">${['auto', 'on', 'off'].map((v) => `<option ${s.touchControls === v ? 'selected' : ''}>${v}</option>`).join('')}</select>`)}
      <h3>Keys (click, then press a key)</h3><div class="keys">${keys}</div>
      <div class="menu"><button class="fold-btn" data-a="close">Back</button></div></div>`);
    o.querySelectorAll('[data-k]').forEach((i) => (i.oninput = i.onchange = () => this.fire('setting', { k: i.dataset.k, v: i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value })));
    o.querySelectorAll('[data-bind]').forEach((b) => (b.onclick = () => { b.textContent = `${b.dataset.bind}: press a key…`; const h = (e) => { e.preventDefault(); window.removeEventListener('keydown', h, true); this.fire('rebind', { action: b.dataset.bind, code: e.code }); }; window.addEventListener('keydown', h, true); }));
    o.querySelector('[data-a=close]').onclick = () => this.fire('overlay-back');
  }
  exportBox(code) {
    const o = this.overlay(`<div class="sheet"><h2>Export / Import</h2><p>Copy this code to keep your progress, or paste a code and press Import.</p><textarea id="savecode" rows="5">${esc(code)}</textarea>
      <div class="menu"><button class="fold-btn" data-a="import">Import</button><button class="fold-btn" data-a="close">Back</button></div></div>`);
    o.querySelector('[data-a=import]').onclick = () => this.fire('import', $('#savecode').value);
    o.querySelector('[data-a=close]').onclick = () => this.fire('overlay-back');
  }
  applySettings(s) {
    document.documentElement.style.setProperty('--text-scale', s.textSize);
    document.body.classList.toggle('high-contrast', !!s.highContrast); document.body.classList.toggle('reduced-motion', !!s.reducedMotion);
    this.subtitles = !!s.subtitles;
  }
  // ---- touch ----
  enableTouch(input, on) {
    this.show('touch', on); if (!on || this._touchReady) return; this._touchReady = true;
    const stick = $('#stick'), nub = $('#nub'); let id = null, c = [0, 0];
    stick.addEventListener('pointerdown', (e) => { id = e.pointerId; const r = stick.getBoundingClientRect(); c = [r.left + r.width / 2, r.top + r.height / 2]; stick.setPointerCapture(id); move(e); });
    const move = (e) => { if (e.pointerId !== id) return; let dx = (e.clientX - c[0]) / 50, dy = (e.clientY - c[1]) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } input.touchMove = [dx, -dy]; nub.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`; };
    stick.addEventListener('pointermove', move);
    const end = (e) => { if (e.pointerId !== id) return; id = null; input.touchMove = [0, 0]; nub.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    for (const b of document.querySelectorAll('#tbtns button')) {
      const a = b.dataset.a;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (a === 'run') input.hold('run', !input.virtual.run); else { input.tap(a); input.hold(a, true); } });
      b.addEventListener('pointerup', () => { if (a !== 'run') input.hold(a, false); });
      b.addEventListener('pointercancel', () => { if (a !== 'run') input.hold(a, false); });
    }
    const pad = $('#lookpad'); let lid = null, last = [0, 0];
    pad.addEventListener('pointerdown', (e) => { lid = e.pointerId; last = [e.clientX, e.clientY]; pad.setPointerCapture(lid); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId !== lid) return; input.lookDelta[0] += (e.clientX - last[0]) * 1.4; input.lookDelta[1] += (e.clientY - last[1]) * 1.4; last = [e.clientX, e.clientY]; });
    pad.addEventListener('pointerup', () => { lid = null; });
  }
}
