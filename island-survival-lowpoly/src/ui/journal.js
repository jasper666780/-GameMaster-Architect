// The journal: one book button in the HUD opening a tabbed panel. Every
// system that has something to show (quests, people, settlement, skills,
// research, collections, achievements…) contributes a tab via journalTab().
import { t, addStrings } from './i18n.js';
import { GLYPH } from './icons.js';
import { esc } from './ui.js';

export class Journal {
  constructor(game) {
    this.game = game;
    this.tab = 'quests';
    const col = game.ui.root.querySelector('#topright .iconcol');
    const b = document.createElement('button');
    b.className = 'iconbtn hit';
    b.id = 'b-book';
    b.setAttribute('aria-label', 'journal');
    b.innerHTML = GLYPH.book;
    b.addEventListener('click', () => { game.ui.click(); this.open(); });
    col.appendChild(b);
    this.btn = b;
  }
  tabs() {
    const out = [];
    for (const sy of this.game.systems) if (sy.journalTab) { const tb = sy.journalTab(); if (tb) out.push(tb); }
    return out;
  }
  open(tab) {
    const g = this.game, ui = g.ui;
    if (!g.canOpenPanels()) return;
    if (tab) this.tab = tab;
    const tabs = this.tabs();
    if (!tabs.find(x => x.id === this.tab)) this.tab = tabs[0] ? tabs[0].id : null;
    const m = ui.openModal('journal', ui.head(t('journal')) + `<div class="tabs wrap">${tabs.map(x => `<button data-t="${x.id}" class="${x.id === this.tab ? 'on' : ''}">${esc(x.label)}</button>`).join('')}</div><div class="jbody"></div>`);
    m.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { ui.click(); this.open(b.dataset.t); }));
    const cur = tabs.find(x => x.id === this.tab);
    if (cur) cur.render(m.querySelector('.jbody'));
  }
  refresh() { if (this.game.ui.modal === 'journal') this.open(); }
}

addStrings({ journal: ['Journal', '日志'] });
