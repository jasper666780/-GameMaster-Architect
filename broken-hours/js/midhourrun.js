'use strict';
// Midnight Mode, world 7: the goals, hints and scenes of The Midnight Hour, and which half you are in.
Object.assign(MIDS[6], { id: 'mhour', name: 'The Midnight Hour', gold: 390, silver: 570, look: 'mwings', prize: 'Clock wings' });
const C14 = { x: HX, y: 0, z: -4.4 }; // the circle you step into. It moves to the island you are on
const Last14 = {
  list: [
    { goal: 'Step into the glowing circle when you’re ready', at: () => C14, hints: ['It’s all six bosses at once, but you only have to beat one at a time', 'Beat each one the way you did before. The goal at the top tells you how', 'When you beat a boss, you get a bit of health back'] },
    { goal: 'Step into the glowing circle for the second half', at: () => C14, hints: ['You can’t hurt it while something from its cloak is out. Beat that first', 'If you lose now, you only do the second half again'] },
  ],
  side() { // everything that is different in the second half
    const two = G.boss.now() === 2, z = two ? -90 : 0, R = G.R; C14.z = z - 4.4; R.mad = two ? 'm7_cloak' : 'm7_arena'; R.fight = { x: HOUR14.x, y: 0, z: two ? 9 : 2 }; R.refuge = two ? 'm7_mid' : 'mhour'; PLACES.m7_arena[2] = two ? 'The Cloak' : 'The Clock'; R.met = two ? 'metMid7b' : 'metMid7'; R.ready8 = two ? 'This is the second half. Something is hiding in its cloak. Are you ready?' : REALMS.mhour.ready8; if (Mid.disc && Mid.disc.parent === W.scene) Mid.disc.position.z = C14.z; const n = G.npc.littlenight; if (n) n.put(HX + 4.6, z - 2.2, 0); if (Hour14) Hour14.calm14(two ? 2 : 1);
  },
  async hello() { await G.cut(async () => { const x = HX; Snd.play('bell'); G.shot([x + 7, 5, 12], [x + 4, 4, 11], [x, 2.4, -7], 9); await say('M', 'Ooh. This one’s only a tiny island.'); await say('littlenight', 'This is The Midnight Hour. It’s the last number on my clock. There’s no road here. Just... everybody.'); await say('M', 'Everybody who?'); await say('littlenight', 'Everybody you ever fought. They’re all dreaming at the same time. I did tell them to take turns!'); await say('M', 'Did they listen?'); await say('littlenight', 'They’re TERRIBLE at listening.'); }); },
  async intro() {
    const A = HOUR14, two = G.boss.now() === 2; await G.cut(async () => {
      if (!two) { G.shot([A.x + 26, 19, A.z + 26], [A.x + 13, 15, A.z + 24], [A.x, 1, A.z - 3], 9); await say('', 'A clock as big as a village, floating in the stars. It’s cut into six slices, like a cake. There’s somebody in every slice.'); Snd.play('roar'); G.cam.shake = 0.8; await say('M', 'The Giant Murk! And Grumble! And... oh. Oh dear. ALL of them.'); G.shot([A.x + 3, 4, A.z + 6], [A.x - 1, 3, A.z + 6], [A.x, 2, A.z - 16], 7); await say('littlenight', 'Pick a slice, any slice! Beat each one the same way as before. And mind the others. They like to throw things.'); }
      else { Snd.play('hum'); G.shot([A.x + 9, 4, A.z + 14], [A.x + 4, 3, A.z + 11], [A.x, 9, A.z - 24], 9); await say('', 'Something huge stands up behind the clock. Its nightcap blots out the stars.'); await say('M', 'The Long Night! But... that’s YOU!'); await say('littlenight', 'It’s who I used to be. I dream about it sometimes. It’s very cross, and it’s hiding things in its cloak.'); Snd.play('roar'); G.cam.shake = 0.8; await say('The Long Night’s Dream', 'NOBODY. GOES. TO MORNING.'); await say('M', 'We’ll see about that.'); }
    });
  },
  async half() { // the clock is won. Now you never have to do it again
    const A = HOUR14, r = Mid.run; await G.cut(async () => {
      Snd.want = 'calm'; for (let i = 0; i < 6; i++) Hour14.lit[i] = 0.42; G.shot([A.x + 22, 20, A.z + 22], [A.x + 10, 24, A.z + 18], [A.x, 0, A.z], 7); Snd.play('bell'); await G.wait(0.9); Snd.play('bell'); await say('', 'All six slices are shining. The big clock goes DONG.'); await say('M', 'We did it! We beat EVERYBODY!'); await say('littlenight', 'You did! That’s... half of it.'); await say('M', 'HALF?!');
      await G.fade(() => { r.t = Math.max(r.t, 0); r.tb = null; G.clearShots(); G.boss.stop(); r.cp = 'm7_mid'; r.half = true; G.player.hp = G.player.max; G.travel('m7_mid'); this.side(); G.boss.reset(); G.setPlace(true); }); Snd.play('ready');
    }); G.ui.pop('Checkpoint! You never have to do the first half again in this run'); G.store();
  },
  async victory() {
    const A = HOUR14, B = G.boss, P = G.player; await G.cut(async () => {
      Snd.want = 'calm'; const k = innerWidth < innerHeight ? 1.5 : 1, N = B.N; await G.fade(() => { G.clearShots(); Coin.spill(A.x + 3, 0, A.z + 5, 25); B.t = 0; P.place(A.x, 0, A.z - 4.6, PI); P.ground = true; P.inv = 0; G.setPlace(true); G.shot([A.x + 9 * k, 4.4, A.z + 2], [A.x + 7 * k, 3.6, A.z], [A.x, 2, A.z - 10], 10); }); await say('', 'Moonlight falls through all the holes in its cloak. Inside it, it isn’t very big at all.');
      await say('The Long Night’s Dream', 'You’re going to wake up now. And when you do, I’ll be gone.'); await say('littlenight', 'Oh! I remember this bit. This is how it felt. Before somebody was nice to me.'); await say('M', 'You won’t be gone. You’re a dream! Dreams come back. You can have every single midnight.'); await say('The Long Night’s Dream', '...Every one? And you’ll come and play?'); await say('M', 'I will. You were REALLY hard, you know.'); await say('The Long Night’s Dream', '...Thank you. I tried my best.');
      Snd.play('memory'); await G.fade(() => { B.over = true; B.ng.visible = false; P.place(A.x, 0, A.z - 2, 0); for (let i = 0; i < 6; i++) Hour14.lit[i] = 0.42; Fx.burst(A.x, 3, A.z - 8, { n: 120, c: ['#ffe9a8', '#c9b8ff', '#ffffff', ...SIX14.map((q) => q.c)], speed: 9, up: 10, g: 1, life: 2 }); P.m.setLook('mwings'); G.shot([P.p.x + 2.6, 2, P.p.z - 3.6], [P.p.x + 1.8, 1.7, P.p.z - 3], [P.p.x, 0.8, P.p.z], 8); }); for (let i = 0; i < 3; i++) { Snd.play('bell'); await G.wait(0.5); } await say('littlenight', 'Good night, me.'); await say('', 'The clock strikes twelve. The Midnight Hour is over.'); await say('M', 'Wait. Are these... clock hands? On my BACK?'); await say('littlenight', 'It left them for you. So you’ll always be on time.'); void N;
    }); delete Mid.run.half; await Mid.won();
  },
};
REALMS.mhour = {
  id: 'mhour', mid: 7, name: 'The Midnight Hour', fierce: 1.2, make: (g) => new HourLand(g), boss: (g) => new MidHour(g), cast: ['littlenight'], home: { littlenight: [HX + 4.6, -2.2, -2.4] }, lights: [], first: 12000,
  rests: [['mhour', HX, 4.6, 0], ['m7_mid', HX, -85.4, 0]],
  ready: { x: HX, z: 0 }, circle: C14, hub: 'mhour', refuge: 'mhour', hubName: 'the last checkpoint', arena: 'm7_arena', fight: { x: HOUR14.x, y: 0, z: HOUR14.z + 2 }, mad: 'm7_arena', clear: 'm7_calm', madSong: 'mhour', called: 'm_', won: 'm_', met: 'metMid7', back: { x: HX, z: 4.6, yaw: PI },
  ready8: 'They’re all in there. All SIX. Are you ready?', helper: ['Little Night', 'It’s a lot of dreams at once. I could make them a bit softer. Then everything would hurt half as much. It’s fine to say no!'], doors: [], got: [], mem: [], exit: { x: HOUR14.x, y: 0, z: 9 },
  foes: [],
  hello: () => Last14.hello(), intro: () => Last14.intro(), victory: () => Last14.victory(), guide: () => { if (G.boss.active) return null; return { ...Mid.guide(Last14.list), skip: null }; }, chat: async (id) => { await G.cut(async () => { G.face(id); await say(id, G.boss.now() === 2 ? 'Be nice to me. I mean, to IT. Well... after you’ve won.' : 'I’ll wait here. I’ve seen enough bosses. I WAS one.'); }); return true; },
  setup() { const r = Mid.run; r.on = true; G.glowT = 0; G.boss.reset(); Last14.side(); }, settle() {},
  rescue: (s) => (G.boss.active ? G.boss.rescue() : s), tick(dt) { Mid.tick(dt); }, always: (dt) => Mid.always(dt), caught() {},
};
Object.assign(PLACES, { mhour: [HX, -4, 'The Midnight Hour', 'Midnight, number 7'], m7_mid: [HX, -90, 'Half Past Midnight', 'The Midnight Hour'], m7_arena: [HX + 400, 0, 'The Clock', 'The Midnight Hour'] });
