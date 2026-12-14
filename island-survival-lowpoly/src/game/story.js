// The story: a message in a bottle on day two points to Port Haven; the
// journals of the lost Meridian expedition and the Tide-keepers' tablets
// are scattered over the islands and tell what happened to the old
// civilisation (and how the three keys open the Gate on the Isle of Echoes).
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';
import { esc } from '../ui/ui.js';

export const JOURNALS = ['j_meridian1', 'j_meridian2', 'j_meridian3', 'j_meridian4', 'j_meridian5', 'j_meridian6', 'j_tide1', 'j_tide2', 'j_tide3'];
// where each journal is found (shown as a hint for missing pages)
const WHERE = { j_meridian1: 'home', j_meridian2: 'jungle', j_meridian3: 'swamp', j_meridian4: 'desert', j_meridian5: 'frozen', j_meridian6: 'volcanic', j_tide1: 'volcanic', j_tide2: 'ancient', j_tide3: 'ancient' };

export class Story {
  constructor(game) {
    this.game = game;
    this.key = 'story';
    this.name = 'story';
    this.read = {};
  }
  newGame() { this.read = {}; }
  serialize() { return { read: this.read }; }
  restore(d) { this.read = (d && d.read) || {}; }

  // ---------------------------------------------------------------- the bottle
  update() {
    const g = this.game;
    if (g.flags.bottle || g.world.loc !== 'home' || g.world.sky.day < 2 || g.player.state !== 'play') return;
    g.flags.bottle = true;
    // it washes up on the beach near where you woke
    const sp = g.world.spawn;
    let best = null;
    for (let k = 0; k < 40 && !best; k++) {
      const a = k / 40 * Math.PI * 2, r = 4 + (k % 4);
      const x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r, h = g.world.getHeight(x, z);
      if (h > 0.2 && h < 1.8) best = { x, z, h };
    }
    const p = best || { x: sp.x, z: sp.z, h: g.world.getHeight(sp.x, sp.z) };
    g.drops.spawn('bottle_msg', p.x, p.h + 0.5, p.z);
    g.toast('bottleWashed', null, 'good');
  }
  useItem(s) {
    if (s.id !== 'bottle_msg') return false;
    const g = this.game;
    g.known.city = true; g.known.jungle = true;
    g.flags.bottleRead = true;
    this.showText(t('bottleTitle'), t('bottleText'), () => {
      g.toast('newDestinations', null, 'good');
      if (!g.dockRepaired) g.toast('hintPier');
      g.emit('learnIsland', 'city');
    });
    return true;
  }
  showText(title, body, after) {
    const ui = this.game.ui;
    const m = ui.openModal('letter', ui.head(title) + `<div class="letter">${body.split('\n').map(p => `<p>${esc(p)}</p>`).join('')}</div><div style="margin-top:12px"><button class="btn" id="lt-ok" style="width:100%">${esc(t('close'))}</button></div>`, false, after);
    m.querySelector('#lt-ok').addEventListener('click', () => { ui.click(); ui.closeModal(); });
  }

  // ---------------------------------------------------------------- journals at the sites
  actions(add, P, mode) {
    if (mode !== 'land') return;
    const n = this.game.world.landmarks.nearestNote ? this.game.world.landmarks.nearestNote(P.x, P.z, 2.2) : null;
    if (n) add('readNote', t(this.read[n.id] ? 'reread' : 'readJournal'), { glyph: GLYPH.book, pri: 7, run: () => this.readNote(n) });
  }
  readNote(n) {
    const g = this.game;
    n.read = true;
    this.readJournal(n.id);
  }
  readJournal(id) {
    const g = this.game;
    const first = !this.read[id];
    this.read[id] = g.world.sky.day;
    g.player.anim.play('talk');
    this.showText(t(id), t(id + '_txt'), () => { if (first) { g.toast('journalFound', { n: Object.keys(this.read).length, m: JOURNALS.length }, 'good'); g.emit('journal', id); this.afterJournal(id); } });
    if (first) g.audio.play('discover');
  }
  // journals point you onward
  afterJournal(id) {
    const g = this.game;
    const reveal = { j_meridian1: ['jungle'], j_meridian2: ['swamp'], j_meridian3: ['desert'], j_meridian4: ['frozen'], j_meridian5: ['volcanic'], j_meridian6: ['ancient'] }[id] || [];
    for (const loc of reveal) if (!g.known[loc] && !g.rumours[loc]) { g.rumours[loc] = loc; g.toast('rumourHeard', { x: t('rumour_' + loc) }); }
    g.saveGame(false, true);
  }
  onCache(c) { if (c.id === 'wreck' && !this.read.j_meridian1) setTimeout(() => this.readJournal('j_meridian1'), 1600); }

  journalTab() { return { id: 'journals', label: t('tabJournals'), render: el => this.renderTab(el) }; }
  renderTab(el) {
    const rows = JOURNALS.map(id => this.read[id]
      ? `<div class="row-card"><div class="rc-main"><b>${esc(t(id))}</b><small>${esc(t(id + '_txt').slice(0, 110))}…</small></div><button class="btn small alt" data-r="${id}">${esc(t('reread'))}</button></div>`
      : `<div class="row-card done"><div class="rc-main"><b>???</b><small>${esc(t('journalWhere', { x: t('loc_' + WHERE[id]) }))}</small></div></div>`).join('');
    el.innerHTML = `<p class="muted">${esc(t('journalCount', { n: Object.keys(this.read).length, m: JOURNALS.length }))}</p><div class="scroll">${rows}</div>`;
    el.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { this.game.ui.click(); const id = b.dataset.r; this.showText(t(id), t(id + '_txt'), () => this.game.journal.open('journals')); }));
  }
}

addStrings({
  bottleWashed: ['Something glints on the beach…', '海滩上有东西在闪光……'], newDestinations: ['New destinations on your sea chart!', '航海图上出现了新的目的地！'],
  hintPier: ['Repair the old pier to build a boat.', '修好旧码头就能造船。'], bottleTitle: ['A message in a bottle', '漂流瓶里的信'],
  bottleText: ['To whoever lit the fires on the little island —\nWe saw your smoke from the lighthouse. You are not alone out there! Port Haven lies a few hours east of you, past the reef. There are doctors, shops and work for willing hands.\nWest of your island is Verdant Isle: thick jungle, but the fishermen say there is copper and cocoa.\nFix up a raft and come and see us. The harbourmaster will be watching for your sail.\n— Odile, Port Haven harbour', '致在小岛上点火的人——\n我们在灯塔上看到了你的烟。你并不孤单！港湾城就在你东边几个小时航程处，越过礁石就是。那里有医生、商店，也有给勤劳双手的工作。\n你的岛西边是翠林岛：丛林茂密，但渔民说那里有铜矿和可可。\n修一只木筏来看看我们吧。港务长会留意你的帆。\n——奥黛尔，港湾城港口'],
  readJournal: ['Read journal', '阅读日志'], reread: ['Read again', '再读一遍'], journalFound: ['Journal found ({n}/{m})', '找到日志（{n}/{m}）'], tabJournals: ['Journals', '日志'],
  journalWhere: ['A missing page… perhaps on {x}.', '缺失的一页……也许在{x}。'], journalCount: ['Journals found: {n}/{m}', '已找到日志：{n}/{m}'], rumourHeard: ['New lead: {x}', '新线索：{x}'],
  j_meridian1: ['Meridian log I — The wreck', '子午线日志 I —— 沉船'],
  j_meridian1_txt: ['Expedition ship Meridian, Captain Hale. The storm drove us onto this reef. The ship is lost, but the crew made it ashore.\nWe came looking for the Tide-keepers — the people who built the stone circles on every island here. Their legends speak of a Gate that holds back the great storms.\nWe will split up and search the islands. I will head west to the jungle first.', '子午线号探险船，船长黑尔。风暴把我们推上了这片礁石。船没了，但船员都上了岸。\n我们是来寻找潮汐守护者的——就是在这里每座岛上建造石圈的人。他们的传说中提到一座能挡住大风暴的“大门”。\n我们将分头搜索各岛。我先去西边的丛林。'],
  j_meridian2: ['Meridian log II — Verdant Isle', '子午线日志 II —— 翠林岛'],
  j_meridian2_txt: ['The jungle is full of their ruins. Carvings show three keys: a sun, a moon and a wave. A big cat prowls the old den in the north — we keep our distance.\nSome of the crew went south-west to a swampy isle. I will follow.', '丛林里到处是他们的遗迹。雕刻上有三把钥匙：太阳、月亮和海浪。北边的旧巢穴里有一只大猫出没——我们离得远远的。\n部分船员往西南去了一座沼泽岛。我会跟上。'],
  j_meridian3: ['Meridian log III — Mire Isle', '子午线日志 III —— 泥沼岛'],
  j_meridian3_txt: ['An old woman, Rhea, lives in the mire. She says the sun key rests in a temple on the desert isle, and only opens for "the one who brings noon". The crocodile queen guards her lair here — do not wake her.', '泥沼里住着一位叫瑞娅的老妇人。她说太阳钥匙在沙漠岛的神庙里，只为“带来正午的人”开启。鳄鱼女王守着她的巢穴——别惊醒她。'],
  j_meridian4: ['Meridian log IV — Sunscorch Isle', '子午线日志 IV —— 烈日岛'],
  j_meridian4_txt: ['The temple door is a sundial. At noon the shadow points to the keyhole. Water is scarce; the oasis saved us. The scorpion king nests in the southern pit.\nNext: the frozen isle in the north, where the moon shrine is said to be.', '神庙的门是一座日晷。正午时影子指向锁孔。这里缺水，绿洲救了我们。蝎子王在南边的坑里筑巢。\n下一站：北方的冰岛，据说月亮神殿在那里。'],
  j_meridian5: ['Meridian log V — Frostfang Isle', '子午线日志 V —— 霜牙岛'],
  j_meridian5_txt: ['Bitter cold. The hot spring kept us alive. The moon shrine only answers at night, when the moon is up. A great white bear sleeps in the cave.\nThe crew is exhausted. Some sail east toward the smoking mountain to find the Tide-keepers\' forge.', '严寒刺骨。温泉救了我们的命。月亮神殿只在夜里月亮升起时回应。一只巨大的白熊在洞里沉睡。\n船员们精疲力竭。有些人向东航行去冒烟的山，寻找潮汐守护者的熔炉。'],
  j_meridian6: ['Meridian log VI — Emberpeak', '子午线日志 VI —— 余烬峰'],
  j_meridian6_txt: ['The forge is real. The Tide-keepers made the third key from the sea itself — it lies in a drowned shrine off the coast of their home isle, the Isle of Echoes. You need air to reach it.\nWith all three keys the Gate can be opened. Something guards it. I fear we will not make it home. If you read this — finish what we started.', '熔炉是真的。潮汐守护者用大海本身铸造了第三把钥匙——它在他们故乡回声岛外海的一座淹没神殿里。需要带上空气才能到达。\n集齐三把钥匙就能打开大门。有东西守护着它。恐怕我们回不了家了。如果你读到这些——请完成我们未竟的事业。'],
  j_tide1: ['Tide tablet I — The forge', '潮汐石板 I —— 熔炉'],
  j_tide1_txt: ['"We are the keepers of the tide. Our forge shaped the keys; our Gate calms the storms that wander between the isles. Should the Gate fall silent, the storms will grow."', '“我们是潮汐的守护者。我们的熔炉铸造了钥匙；我们的大门平息了游荡于群岛间的风暴。若大门沉寂，风暴将愈发猛烈。”'],
  j_tide2: ['Tide tablet II — The library', '潮汐石板 II —— 藏书阁'],
  j_tide2_txt: ['"The Guardian was made to protect the Heart. It will test whoever comes with the three keys. Be strong, and the Heart will answer."', '“守卫者被造来守护核心。它会考验带着三把钥匙前来的人。坚强起来，核心便会回应。”'],
  j_tide3: ['Tide tablet III — The stars', '潮汐石板 III —— 星辰'],
  j_tide3_txt: ['"When the Heart is restored, the storms will sleep and the sea will carry ships safely between all our isles again. Let the islands be one people."', '“当核心复原，风暴将会沉睡，大海将再次安全地载着船只往来于我们所有的岛屿。愿群岛成为一个民族。”'],
});
