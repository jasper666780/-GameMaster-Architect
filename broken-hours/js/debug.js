'use strict';
// DEBUG TELEPORT, only for while the game is being made. To take it out: delete this file, its script tag in
// index.html and test/debug.js. Nothing else uses it.
const Debug = {
  // name, story step you carry on from, place to stand (none = straight into the boss fight)
  list: {
    woods: [['Little Acorn Village', 'hollow', 'village'], ['Mushroom Hollow', 'bounce', 'hollow'], ['Forgotten Temple', 'climb', 'temple'], ['Fight the Giant Murk', 'boss']],
    wilds: [['Fern Landing', 'w_dottie', 'ferns'], ['Treetop Nests', 'w_eggs', 'w_nests'], ['Sunken Lagoon', 'w_lagoon', 'w_lagoon'], ['Fight Mount Grumble', 'w_boss']],
    frozen: [['Snowdrop Village', 'f_zip', 'snowdrop'], ['Zip’s Hill', 'f_race', 'f_top'], ['The Frozen Lake', 'f_shells', 'f_lake'], ['The Clock Tower', 'f_climb', 'clock'], ['Fight the Midnight Whale', 'f_boss'], ['After the Midnight Whale', 'f_portal', 'snowdrop']],
    sands: [['The Buried Market', 's_humphrey', 'bazaar'], ['The Magic Carpet', 's_carpet', 'bazaar'], ['The Giant Hourglass', 's_glass', 's_glass'], ['The Mirror Pyramid', 's_mirrors', 's_pyramid'], ['Fight the Cog', 's_boss'], ['After the Cog', 's_portal', 'bazaar']],
    future: [['Lantern Station', 'u_bolt', 'lantern'], ['The Blinking City', 'u_light1', 'lantern'], ['The Runaway Train', 'u_train', 'u_stop'], ['The Hall of Ice Mirrors', 'u_hall', 'u_hall'], ['Fight the Shadow', 'u_boss'], ['After the Shadow', 'u_portal', 'lantern']],
    lab: [['The Front Hall', 'l_quill', 'l_hall'], ['The Potion Room', 'l_shrink', 'l_potA'], ['The Pipe Maze', 'l_dive', 'l_pipeA'], ['The Backwards Room', 'l_bridge', 'l_backA'], ['Fight for the fox-rabbit', 'l_boss'], ['Watch the ending', 'end']],
    sky: [['The piece of night in the village', 'n_portal', 'woods'], ['Practise with Nova', 'n_nova', 'skyhub'], ['Star Steps', 'n_light1', 'skyhub'], ['The Falling Castle', 'n_light2', 'skyhub'], ['The Frozen Storm', 'n_light3', 'skyhub'], ['Fight the Long Night', 'n_boss'], ['Watch the last ending', 'end2'], ['The midnight clock', 'mid', 'clock']],
    mwoods: [['The start', 'mid', 'mwoods'], ['The Swinging Bridge', 'mid', 'm1_bridge'], ['The Dead Tree', 'mid', 'm1_tree'], ['The Stone Teeth', 'mid', 'm1_teeth'], ['The Ring of Thorns', 'mid', 'm1_ring'], ['Over the Waterfall', 'mid', 'm1_last'], ['Fight the Midnight Murk', 'mid', 'boss']],
    mwilds: [['The start', 'mid', 'mwilds'], ['The Throat of the Volcano', 'mid', 'm2_throat'], ['Down from the Rim', 'mid', 'm2_rim'], ['The Long Hot Road', 'mid', 'm2_run'], ['The Ring of Hot Teeth', 'mid', 'm2_ring'], ['Above the Smoke', 'mid', 'm2_last'], ['Fight Midnight Grumble', 'mid', 'boss']],
    mfrozen: [['The start', 'mid', 'mfrozen'], ['Under the Ice', 'mid', 'm3_shore'], ['The Frozen Clock Tower', 'mid', 'm3_tower'], ['The top half of the tower', 'mid', 'm3_gears'], ['The Avalanche', 'mid', 'm3_slope'], ['The Ring of Icicles', 'mid', 'm3_ring'], ['The Top of the Iceberg', 'mid', 'm3_last'], ['Fight the Whale of Midnight', 'mid', 'boss']],
    msands: [['The start', 'mid', 'msands'], ['The Rolling Road', 'mid', 'm4_road'], ['The Hourglass That Flips', 'mid', 'm4_glass'], ['The top half of the hourglass', 'mid', 'm4_neck'], ['The Sandstorm', 'mid', 'm4_fly'], ['The Ring of Cactuses', 'mid', 'm4_ring'], ['The Edge of the Desert', 'mid', 'm4_last'], ['Fight the Cog of Midnight', 'mid', 'boss']],
    mfuture: [['The start', 'mid', 'mfuture'], ['Laser Avenue', 'mid', 'm5_ave'], ['The Night Train', 'mid', 'm5_train'], ['The Midnight Mirrors', 'mid', 'm5_hall'], ['The second room of mirrors', 'mid', 'm5_room'], ['The Ring of Neon', 'mid', 'm5_ring'], ['The Highest Roof', 'mid', 'm5_last'], ['Fight the Shadow of Midnight', 'mid', 'boss']],
    mlab: [['The start', 'mid', 'mlab'], ['The Falls That Fall Up', 'mid', 'm6_falls'], ['The Room of Two Seconds Ago', 'mid', 'm6_echo'], ['Up the Pipe', 'mid', 'm6_pipe'], ['The Ring of Test Tubes', 'mid', 'm6_ring'], ['The Top Shelf', 'mid', 'm6_last'], ['Fight the Empty Coat', 'mid', 'boss']],
    mhour: [['The first half', 'mid', 'mhour'], ['The second half', 'mid', 'm7_mid'], ['Fight all six bosses', 'mid', 'boss'], ['Fight the Long Night’s Dream', 'mid', 'boss2'], ['Win the whole of Midnight Mode', 'mid', 'crown']],
  },
  // Fill in everything you would have done by this step. It only ever adds, so going back to an old place loses nothing.
  fill(s, step) {
    const d = s.done, n = step === 'end2' || step === 'mid' ? Steps.length : step === 'end' ? Steps.findIndex((q) => q.id === 'n_portal') : Steps.findIndex((q) => q.id === step); for (const q of Steps.slice(0, n)) d[q.id] = true; if (d.flash) d.glow = true;
    if (d.boss) { d.won = s.tailSpin = s.metBoss = true; } if (d.portal && step !== 'w_dottie') s.seenWilds = true; if (d.w_eggs) s.eggs = [0, 1, 2]; if (d.w_lagoon) s.dive = true;
    if (d.w_boss) { d.won2 = s.deepDive = s.metBoss2 = true; } if (d.w_portal && step !== 'f_zip') s.seenFrozen = true; if (d.f_flame) s.lit = [0, 1, 2, 3]; if (d.f_shells) s.shells = [0, 1, 2]; if (d.f_boss) { d.won3 = s.belly = s.metBoss3 = true; } if (d.f_portal && step !== 's_humphrey') s.seenSands = true; if (d.s_chimes) s.chimes = 3; if (d.s_glass) { s.flips = 2; s.charm = true; } if (d.s_mirrors) s.suns = 3; if (d.s_boss) { d.won4 = s.burrow = s.metBoss4 = true; } if (d.s_portal && step !== 'u_bolt') s.seenFuture = true; if (d.u_lamps) s.bulbs = 7; if (d.u_train) s.tracks = 2; if (d.u_hall) s.panes = 3; if (d.u_boss) { d.won5 = s.pulse = s.metBoss5 = true; } if (d.u_portal && step !== 'l_quill') s.seenLab = true; if (d.l_mice) s.mice |= 7; if (d.l_water) s.rewinds = 2; if (d.l_boss) d.won6 = s.metBoss6 = s.dawn = true; if (d.n_portal) { s.skyFell = s.powerCard = true; if (step !== 'n_nova') s.seenSky = true; } if (d.n_light1) s.stars |= 31; if (d.n_boss) d.won7 = s.metBoss7 = true;
  },
  async go(world, step, place) {
    if (step === 'mid') return this.midnight(place, REALMS[world].mid);
    let s; if (G.mode === 'title') s = Save.read() || Save.best() || newState(); else { G.store(); s = G.save; } this.fill(s, step); if (place === 'woods') { world = 'woods'; place = 'village'; } s.world = world; s.place = place || REALMS[world].hub; $('title').hidden = true;
    if (G.tag) G.tag.on = false; await G.start(s); G.store(); if (step === 'end') return Ending.play(true); if (step === 'end2') return Encore.play(true); if (!place) await this.fight();
  },
  async midnight(place, n = 1) { // the clock, a checkpoint in a midnight world, or its boss
    let s; if (G.mode === 'title') s = Save.read() || Save.best() || newState(); else { G.store(); s = G.save; } this.fill(s, 'mid'); s.world = 'woods'; s.place = 'village'; s.mid ||= {}; if (place !== 'clock') s.mid.met = true; $('title').hidden = true; if (G.tag) G.tag.on = false; await G.start(s); if (place === 'clock') return Mid.back(); if (place === 'crown') { for (const m of MIDS) Mid.of(m.n).won = true; Mid.back(); return Mid.crown(); } const r = Mid.of(n); Object.assign(r, { on: true, t: r.on ? r.t : 0, cp: n === 7 ? (place === 'boss2' ? 'm7_mid' : place === 'boss' ? 'mhour' : place) : place === 'boss' ? `m${n}_last` : place, tb: null, skip: true, open: place === 'boss' }); await Mid.go(n, false); if (place === 'boss' || place === 'boss2') await G.enterBoss();
  },
  async fight() { // a boss you already beat can be fought again
    const R = G.R, d = G.save.done; if (!d[R.won]) return G.enterBoss(); await G.fade(() => { G.player.hp = G.player.max; delete d[R.won]; R.setup(d); d[R.won] = true; G.boss.reset(); G.toArena(); }); G.boss.begin();
  },
  open() {
    const title = G.mode === 'title'; if (!title && Story.running) return G.ui.pop('Wait a moment, then try again'); const rows = (w) => this.list[w].map(([n], i) => `<button class="quiet" data-w="${w}" data-i="${i}">${n}</button>`).join('');
    G.ui.open(`<h2>Debug teleport</h2><p>Jump anywhere. Everything before that place counts as done, and you never lose anything by going back.</p><div class="stack"><button data-c>Give me 500 coins</button></div>${Object.keys(this.list).map((w) => `<h3>${REALMS[w].name}</h3><div class="stack">${rows(w)}</div>`).join('')}<div class="stack" style="margin-top:22px"><button data-x>Close</button></div>`, () => { if (title) { G.mode = 'title'; $('title').hidden = false; titleButtons(); } });
    if (title) { G.mode = 'title'; $('title').hidden = true; } const box = $('panelbox');
    box.querySelector('[data-x]').onclick = () => G.ui.close(); box.querySelector('[data-c]').onclick = (e) => { if (title) { const s = Save.read() || Save.best() || newState(); s.coins += 500; Save.write(s); } else { G.save.coins += 500; G.store(); } Snd.play('buy'); e.target.textContent = 'Give me 500 more coins'; };
    box.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { const w = b.dataset.w, q = this.list[w][b.dataset.i]; G.ui.close(); if (title) G.mode = 'title'; this.go(w, q[1], q[2]); }; });
  },
};
{ // one button on the title screen, one in the pause menu
  const add = (box) => { const b = document.createElement('button'); b.className = 'quiet'; b.textContent = 'Debug teleport'; b.dataset.debug = ''; b.onclick = () => { Snd.start(); if (G.mode !== 'title') G.ui.close(); Debug.open(); }; box.append(b); };
  new MutationObserver(() => { const t = $('titlebtns'), m = $('panelbox').querySelector('[data-a=go]'); if (t.children.length && !t.querySelector('[data-debug]')) add(t); if (m && !m.parentNode.querySelector('[data-debug]')) add(m.parentNode); }).observe(document.body, { childList: true, subtree: true });
}
