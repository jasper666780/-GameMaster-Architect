'use strict';
// The story, in order. Each step has one goal, a marker, hints that get stronger, and a way past if you are stuck.
// This file is the village; the mountain is in firestory.js.
Object.assign(CAST, { floe: { name: 'Floe', c: '#3f5688', c2: '#ffffff', beak: '#ffae3d', wings: 1, tall: 1, foot: '#ffae3d', s: 1.05 }, cinder: { name: 'Cinder', c: '#f0703a', c2: '#ffd98a', frog: 1, tail: 1, shawl: '#5b8fd6', s: 1 } });
const say = (w, t) => G.ui.say(w === 'M' ? 'Mallow' : w === 'R' ? 'Marsh' : CAST[w] ? CAST[w].name : w, t);
const key = (a) => G.input.label(a), alone = () => G.sit === 'solo';
const LUMP_AT = [-8.5, -16.6];
const Steps = [
  { id: 'film', goal: () => '', hints: [], async start() { await Film.opening(); }, check: () => true },
  { id: 'wren', goal: () => `Use ${key('move')} to walk to Wren`, at: () => G.npc.wren.p, hints: ['Wren is by the well, in the middle of the village.'], check: () => G.near(G.npc.wren.p, 4.6), skip() { G.putAll(3, 0, 11, PI); },
    async end() { await G.cut(async () => {
      G.face('wren'); await say('wren', 'Mallow! Marsh! Are you all right? You’re in two halves again!'); await say('R', 'Hermit took the light that joins us together. We can’t turn into Dawn without it.'); await say('wren', 'Then be the best two halves ever! Mallow, you float and glow. Marsh, you dash and smash.');
      if (alone()) { G.save.done.wren = true; await say('wren', `You can be either of them! Try it: press ${key('swap')}.`); } else await say('wren', 'Stay close! If one of you falls over, the other one can stand next to them and help them up.'); G.npc.wren.act('hop', 1.6); await G.wait(0.8);
    }); } },
  { id: 'swap', goal: () => alone() ? G.me ? 'Now you’re Marsh! Press ' + key('jump') + ' to jump' : `Press ${key('swap')} to be Marsh` : 'Both of you: jump!', hints: ['Look for the button next to Roll.'], start() { this.set = new Set(); }, check() { for (const h of G.people) if (!h.ground && h.v.y > 2) this.set.add(h.i); return alone() ? this.set.has(1) : this.set.size > 1; }, skip() {},
    async end() { await G.cut(async () => { G.face('wren'); await say('wren', 'Good jumping! Higher than the bakery roof! Well, nearly.'); if (alone()) await say('wren', `Your friend follows you and helps you fight. Press ${key('wait')} if they should stay where they are, and press it again to call them.`); await say('wren', 'Wait, what’s that noise? Clack, clack, clack!'); }); } },
  { id: 'crabs', goal() { return `Free the little crabs with ${key('attack')} (${this.foes ? this.foes.filter((e) => !e.alive).length : 0} of 3)`; }, hints: ['Get close, then tap Hit a few times.', 'A crab wobbles just before it rushes at you. Step aside or roll, then hit it.'],
    async start() { this.foes = [G.foe('plain', -4, 24, { story: true, coins: 6 }), G.foe('plain', 3.5, 26, { story: true, coins: 6 }), G.foe('cup', -1, 30, { story: true, coins: 6 })]; this.foes.forEach((e) => { e.yaw = PI; e.t = -1; }); await G.cut(async () => { G.shot([5, 3.4, 15], [4, 2.8, 17], [-0.5, 0.8, 25], 5); Snd.play('clack'); await say('wren', 'Crabs! Hermit makes them carry big, heavy shells for him. They look so squashed and grumpy!'); await say('M', 'Then let’s knock those shells off!'); }); },
    target() { const e = this.foes && this.foes.find((x) => x.alive); return e ? e.p : null; }, check() { return this.foes.every((e) => !e.alive); }, skip() { this.foes.forEach((e) => e.alive && e.free()); },
    async end() { await G.wait(1); await G.cut(async () => { const e = this.foes[0].p; G.shot([e.x + 4, 2.4, e.z - 5], [e.x + 3, 1.9, e.z - 4], [e.x + 0.5, 0.7, e.z], 5); await say('', 'The little crabs dance. Without a shell on top, they grow flowers instead.'); await say('wren', 'They’re not bad at all! Elder Burr will know what to do about Hermit.'); }); } },
  { id: 'burr', goal: () => 'Talk to Elder Burr', at: () => G.npc.burr.p, hints: ['Elder Burr wears a green hat and stands by the straw dummies.'], talk: 'burr', skip() {},
    async end() { await G.cut(async () => {
      G.face('burr'); await say('burr', 'A thief as big as a hill! He is squashing pieces of every world together to make his own world bigger.'); await say('burr', 'He dropped one piece already. It fell through the old portal. But a lump of his shell is blocking the way!'); await say('burr', 'No single tail can break it. But two halves, all at once? Oh yes.'); G.npc.burr.act('spin', 1.2); Snd.play('swipe'); await G.wait(1);
      await say('burr', alone() ? `Stand close to your friend and press ${key('team')}. You’ll turn into one giant marshmallow ball!` : 'Stand close together and both press TEAM. You’ll turn into one giant marshmallow ball!');
    }); } },
  { id: 'smash', goal: () => alone() ? `Go to the lump and press ${key('team')}` : 'Go to the lump. Then both press TEAM', hints: ['The dark lump with crystals is on the north side of the village.', 'Stand close to the lump and close to your friend. Then the TEAM button appears.'], target: () => ({ x: LUMP_AT[0], y: 1, z: LUMP_AT[1] }), check: () => W.lump.off && !G.team, skip() { W.lump.open(true); },
    async end() { await G.wait(0.7); await G.cut(async () => { G.save.done.smash = true; G.openPortal(); Snd.play('portal'); G.shot([-3, 3.4, -9], [-4.5, 2.6, -11], [-8.5, 1.8, -18.5], 5); await say('burr', 'Marshmallow SMASH! And look, the portal is awake.'); await say('burr', 'Find that lost piece of world. Tansy’s shop is open too, if you have coins.'); }); } },
  { id: 'go', goal: () => 'Go through the portal', gate: true, to: 'frostfire', world: 'woods', target: () => ({ x: -8.5, y: 0, z: -18.5 }), hints: ['The portal is on the north side of the village.'], check: () => false },
];

const Story = {
  i: 0, time: 0, running: false,
  get step() { return Steps[this.i]; },
  get away() { return !!this.step && (this.step.world || 'woods') !== G.world; }, // the next step is in the other world
  goalText() {
    if (G.scene_ || G.mode === 'title') return ''; if (G.gang) return G.gang.goal(); if (G.boss.active) return G.boss.dead ? '' : G.boss.goal(); if (!this.step) return G.save.globes.length < 5 ? `World 1 is saved! Can you find all the snow globes? (${G.save.globes.length} of 5)` : 'World 1 is saved, and you found everything! The Sand Sea comes next'; if (this.away) return `Go through the portal to ${REALMS[this.step.world || 'woods'].name.replace('The', 'the')}`; return this.step.goal();
  },
  hintText() { const s = this.step; if (!s || this.away || !s.hints.length || this.time < 40 || G.gang || G.boss.active) return ''; return s.hints[this.time > 90 ? s.hints.length - 1 : 0]; },
  canSkip() { return !!(this.step && !this.away && this.step.skip && this.time > 150 && !G.busy() && !G.boss.active); },
  target() { const s = this.step; if (G.gang) return null; if (s && this.away) { const P = G.player.p, d = G.doors.filter((q) => q.g.visible && q.to === (s.world || 'woods')); return d.length ? d.reduce((a, b) => hyp(a.p.x - P.x, a.p.z - P.z) < hyp(b.p.x - P.x, b.p.z - P.z) ? a : b).p : null; } return !s || this.running ? null : s.target ? s.target() : s.at ? s.at() : null; },
  async begin() { this.i = Steps.findIndex((s) => !G.save.done[s.id]); if (this.i < 0) this.i = Steps.length; await this.enter(); }, // carry on from the first unfinished step
  async enter() { const s = this.step; this.time = 0; this.running = true; if (s && s.start && !this.away) await s.start(); this.running = false; },
  update(dt) { const s = this.step; if (!s || this.running || this.away || G.busy()) return; this.time += dt; if (s.check && s.check.call(s)) this.finish(); },
  async finish() { const s = this.step; if (!s || this.running) return; this.running = true; if (s.end) await s.end(); G.save.done[s.id] = true; this.i++; G.store(); await this.enter(); },
  skipStep() { const s = this.step; if (!s || this.running || this.away) return; if (s.skip) s.skip(); if (s.check && !s.stays) this.finish(); else if (s.talk) this.finish(); this.time = 0; },
  wantsTalk(id) { return this.step && !this.away && this.step.talk === id && !this.running; },
  async calling(first) {
    let go = 1; G.R.wake(); await G.cut(async () => { if (first) await FireStory.call(); G.skipping = false; go = await G.ui.ask(first ? 'Cinder' : 'The Boiling Lake', 'Something huge is waiting in the volcano. Are you ready?', ['We’re ready!', 'Not yet']); if (go === 1) { G.save.done[G.R.called] = true; await say(...G.R.notYet); await G.fade(() => G.travel(G.R.hub)); } });
    if (go === 0) { G.save.done[G.R.called] = true; G.after(() => G.enterBoss()); }
  },
  // ---------- chatting with anyone, any time ----------
  async chat(id) {
    if (Shop.keepers[id]) return Shop.open(id); const d = G.save.done; if (id === 'cinder') return FireStory.hint();
    if (id === 'burr' && d.burr) return void await G.cut(async () => { G.face('burr'); await say('burr', d.won1 ? 'One piece is back where it belongs, and a house came home! Five more pieces to go.' : `Practise on the dummies any time. Three quick taps of ${key('attack')}, or hold and let go.`); G.npc.burr.act('spin', 1); });
    if ((id === 'pip' || id === 'pom') && d.crabs) { let a; await G.cut(async () => { G.face(id); a = await G.ui.ask(CAST[id].name, 'Want to play tag again? Just like last time!', ['Yes!', 'Not now']); }); if (a === 0) G.tag.begin(5, true); return; }
    const lines = { wren: d.won1 ? 'You did it! The red house came flying back and landed right in its hole!' : d.smash ? 'Be careful on that mountain! And bring me a snowflake. A small one.' : 'Hermit just picked up the houses like apples!', burr: 'Good morning! Or it was, until somebody stole three houses.', pip: 'Hermit took our house! And our nut collection!', pom: 'My half of the nuts were better.', moss: 'Hello again, my dears. The mushrooms still bounce, if you fancy the coins up there.', hoo: 'Hoo! A crab the size of a hill. I must write a book about it. From far away.' };
    await G.cut(async () => { G.face(id); await say(id, lines[id]); });
  },
};

const Shop = {
  items: [
    { id: 'snack', name: 'Berry bun', text: () => 'Heals you. Carry up to three.', price: () => 30, can: () => G.save.snacks < 3, no: 'Full', buy() { G.save.snacks++; } },
    { id: 'atk', name: 'Brighter tails', text: () => ['You both hit harder.', 'You both hit much harder.', 'As bright as they get.'][G.save.atk], price: () => [150, 300, 0][G.save.atk], can: () => G.save.atk < 2, no: 'Done', buy() { G.save.atk++; } },
    { id: 'hp', name: 'Longer health lines', text: () => ['Longer health lines for both of you.', 'Even longer health lines.', 'As long as they get.'][G.save.hp], price: () => [200, 400, 0][G.save.hp], can: () => G.save.hp < 2, no: 'Done', buy() { G.save.hp++; for (const h of G.heroes) h.hp = h.max; } },
    ...[['scarf', 'Red scarf', 50, 'tansy'], ['cape', 'Leaf cape', 80, 'tansy'], ['hat', 'Acorn hat', 120, 'tansy'], ['beanie', 'Woolly hat', 90, 'floe'], ['pcape', 'Penguin cape', 130, 'floe'], ['goggles', 'Snow goggles', 160, 'floe'], ['explorer', 'Climber’s hat', 140, 'floe'], ['nightcap', 'Nightcap', 110, 'floe']].map(([id, name, p, at]) => ({ id, name, at, look: true, text: () => 'Just for fun. Both of you can wear it.', price: () => p })),
  ],
  keepers: { tansy: (d) => d.won1 ? 'One house back! I baked it a cake. Fresh buns, dears?' : 'Fresh buns! At least he didn’t steal the shop. What would you like, dears?', floe: (d) => d.won1 ? 'It’s snowing properly again! I sold a hat to a WHALE today.' : 'Hats for sale! I used to sell ice creams. Then the volcano came.' },
  open(who = 'tansy') { this.who = who; this.over = G.sit === 'face' && G.player.i === 1; this.draw(); },
  draw() {
    const s = G.save, row = (i) => { const own = i.look && s.looks.includes(i.id), can = i.look || i.can(), price = i.price(), btn = own ? `<span class="two">${[0, 1].map((h) => `<button class="${s.wear[h] === i.id ? 'on' + h : 'quiet'}" data-wear="${h}:${i.id}">${['Mallow', 'Marsh'][h]}</button>`).join('')}</span>` : `<button data-buy="${i.id}" ${!can || s.coins < price ? 'disabled' : ''}>${can ? `${price} coins` : i.no}</button>`; return `<div class="row"><span>${i.name}<small>${i.text()}</small></span>${btn}</div>`; };
    G.ui.open(`<h2>${CAST[this.who].name}’s shop</h2><p>“${this.keepers[this.who](G.save.done)}” You have <b>${s.coins} coins</b>.</p>${this.items.filter((i) => !i.at || i.at === this.who || s.looks.includes(i.id)).map(row).join('')}<div class="stack"><button class="quiet" data-close>Leave the shop</button></div>`, undefined, this.over);
    $('panelbox').querySelector('[data-close]').onclick = () => G.ui.close(); $('panelbox').querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => this.buy(b.dataset.buy); }); $('panelbox').querySelectorAll('[data-wear]').forEach((b) => { b.onclick = () => { const [h, id] = b.dataset.wear.split(':'); s.wear[h] = s.wear[h] === id ? null : id; Snd.play('ui'); this.done(`[data-wear="${b.dataset.wear}"]`); }; });
  },
  buy(id) { const i = this.items.find((x) => x.id === id), s = G.save, p = i.price(); if (s.coins < p || (i.can && !i.can())) return Snd.play('no'); s.coins -= p; if (i.look) { s.looks.push(id); s.wear[alone() ? G.me : this.over ? 1 : 0] = id; } else i.buy(); Snd.play('buy'); this.done(i.look ? `[data-wear="0:${id}"]` : `[data-buy="${id}"]`); },
  done(sel) { for (const h of G.heroes) h.m.setLook(G.save.wear[h.i]); G.store(); const top = $('panelbox').scrollTop; this.draw(); $('panelbox').scrollTop = top; const b = $('panelbox').querySelector(sel); b && !b.disabled && b.focus({ preventScroll: true }); },
};

// where things are in the Woods
const TX = TEMPLE.x, TY = TEMPLE.y, TZ = TEMPLE.z;
const RESTS = [['village', 4, 13], ['hollow', -10.5, -71], ['temple', 14.5, -147], ['terrace', TX + 6, TZ + 11, TY + 5], ['ledge', TX + 12.6, TZ - 11, TY + 8.2], ['high', TX - 12.4, TZ - 9.6, TY + 9.5]];
const WORLD_FOES = [['plain', -4, -46], ['cup', -17, -57], ['plain', -25, -84], ['cup', -33, -95], ['frost', -24, -110], ['cup', -7, -128], ['plain', 3, -139], ['ember', -12, -180], ['plain', 34, -176], ['plain', -54, -70], ['frost', 26, -190], ['cup', TX + 4, TZ + 6.8, { y: TY + 15 }]];
const HOME = { wren: [3, 7.4, 0], burr: [-6.4, 0.6, 1.2], tansy: [10, -4.5, 0], pip: [3.4, -17.5, 0], pom: [6, -18.6, -0.4], moss: [-12.6, -77.5, 0.5], hoo: [8.6, -153.4, 0.4] };
const REALMS = {
  woods: { id: 'woods', name: 'The Whispering Woods', make: (g) => new World(g), boss: () => NoBoss, cast: Object.keys(HOME), home: HOME, lights: [], got: [], rests: RESTS, foes: WORLD_FOES, hub: 'village', hubName: 'the village', back: { x: -8.5, z: -14.5, yaw: 0.5 }, first: 0, lift: { x: TX, z: TZ, y: TY + 3, r: 28, ids: ['terrace', 'ledge', 'high'], place: 'temple' },
    doors: [{ p: { x: -8.5, z: -18.5 }, to: 'frostfire', c: ['#ff7a33', '#bdeaff'], open: (d) => d.smash }],
    setup(d) { if (!W.lump) { const y = landHeight(...LUMP_AT), q = W.lump = Lump(LUMP_AT[0], y, LUMP_AT[1]); W.scene.add(q.m); q.s = W.cyl(LUMP_AT[0], LUMP_AT[1], 1.7, y - 1, y + 3.4, { thin: true }); q.smash = () => q.open(true); W.hits.push(q); } W.lump.open(!!d.smash); if (d.smash) W.lump.m.visible = false; for (const [id, h] of Object.entries(W.stolen)) h.take(!!d.film && !(id === 'red' && d.won1)); },
    settle() {}, tick(dt) { W.lump.tick(dt); } },
};
