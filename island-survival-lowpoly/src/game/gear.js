// Handheld gear with real uses: the fishing rod (cast, wait for a bite, reel
// in at the right moment), the spyglass (reveals distant places on the map)
// and the compass (bearing on the HUD, shorter and safer voyages).
import * as THREE from 'three';
import { ITEMS } from './inventory.js';
import { t, addStrings } from '../ui/i18n.js';
import { ICONS, GLYPH } from '../ui/icons.js';

// what bites, by location (weights). Rare catches sell well at the harbour.
const CATCH = {
  default: [['raw_fish', 60], ['seaweed', 12], ['scrap', 5], ['coral', 4], ['golden_fish', 3], ['pearl', 2]],
  home: [['raw_fish', 64], ['seaweed', 12], ['coconut', 4], ['scrap', 4], ['golden_fish', 3], ['pearl', 1]],
  city: [['raw_fish', 66], ['seaweed', 8], ['scrap', 10], ['golden_fish', 2]],
  frozen: [['raw_fish', 70], ['seaweed', 6], ['golden_fish', 4], ['scrap', 4]],
  volcanic: [['raw_fish', 55], ['seaweed', 8], ['obsidian', 6], ['sulfur', 6], ['golden_fish', 4]],
  swamp: [['raw_fish', 55], ['seaweed', 18], ['scrap', 6], ['pearl', 4], ['golden_fish', 3]],
  ancient: [['raw_fish', 55], ['seaweed', 10], ['ancient_coin', 6], ['relic', 1], ['golden_fish', 4]],
};
const BITE_WINDOW = 1.6;

export class Gear {
  constructor(game) {
    this.game = game;
    this.name = 'gear';
    this.line = null;        // active fishing line
    this.caught = 0;
  }
  serialize() { return { caught: this.caught }; }
  restore(d) { this.caught = (d && d.caught) || 0; }
  get key() { return 'gear'; }
  newGame() { this.stop(); this.caught = 0; }
  onWorld() { this.stop(); }

  hasCompass() { return this.game.inv.count('compass') > 0; }
  // voyages: a compass saves time (sailing.voyageHours reads this)
  voyageMul() { return this.hasCompass() ? 0.85 : 1; }

  // ---------------------------------------------------------------- fishing
  rodSlot() { return this.game.inv.toolSlot('rod'); }
  // a spot of open water in front of the player (shore, pier or boat)
  castSpot() {
    const g = this.game, P = g.player.pos, f = g.player.forward;
    const deck = (x, z) => g.deckAtFn && g.deckAtFn(x, z) != null;
    for (const d of [6, 7.5, 5, 9, 4]) {
      const x = P.x + f.x * d, z = P.z + f.z * d;
      if (g.world.getHeight(x, z) < -0.7 && !deck(x, z) && !deck(x + f.z * 1.2, z - f.x * 1.2) && !deck(x - f.z * 1.2, z + f.x * 1.2) && !deck(x - f.x * 1.5, z - f.z * 1.5)) return { x, z };
    }
    return null;
  }
  actions(add, P, mode) {
    const g = this.game;
    if (mode === 'swim') return;
    if (this.line) {
      const L = this.line;
      add('reel', L.bite > 0 ? t('reelNow') : t('reelIn'), { img: ICONS.fishing_rod, pri: 12, run: () => this.reel() });
      return;
    }
    if (this.rodSlot() < 0) return;
    const spot = this.castSpot();
    if (!spot) return;
    add('cast', t('castLine'), { img: ICONS.fishing_rod, pri: 2, run: () => this.cast() });
  }
  cast() {
    const g = this.game, i = this.rodSlot();
    if (i < 0 || this.line) return;
    const spot = this.castSpot();
    if (!spot) return;
    g.faceToward(spot.x, spot.z);
    const ref = g.inv.slots[i];
    // the rod goes into the hand
    if (g.player.state === 'play' && g.equippedSlot() !== i) g.equip(i);
    const go = () => {
      this.line = { x: spot.x, z: spot.z, ref, wait: 2.5 + Math.random() * 4.5, bite: 0, from: { x: g.player.pos.x, z: g.player.pos.z } };
      this.makeBobber();
      g.audio.play('splash', { at: { x: spot.x, y: 0, z: spot.z } });
    };
    if (g.player.state === 'boat') go();
    else if (!g.startAction('cast', { type: 'sys', done: go })) return;
    g.audio.play('swing');
  }
  makeBobber() {
    const g = this.game;
    if (!this.bob) {
      const grp = new THREE.Group();
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe8402a }));
      const bot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf6f2ea }));
      grp.add(top, bot);
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      this.lineMesh = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
      this.lineMesh.frustumCulled = false;
      this.bob = grp;
    }
    g.scene.add(this.bob, this.lineMesh);
  }
  stop(msg) {
    if (this.bob) { this.bob.removeFromParent(); this.lineMesh.removeFromParent(); }
    if (this.line && msg) this.game.toast(msg);
    this.line = null;
  }
  reel() {
    const g = this.game, L = this.line;
    if (!L) return;
    const hit = L.bite > 0;
    this.stop();
    if (g.player.state === 'play') g.player.anim.play('gather');
    if (!hit) { g.toast('reelEmpty'); return; }
    const table = CATCH[g.world.loc] || CATCH.default;
    let tot = 0; for (const [, w] of table) tot += w;
    const roll = () => { let r = Math.random() * tot; for (const [k, w] of table) { r -= w; if (r <= 0) return k; } return 'raw_fish'; };
    let id = roll();
    // a fine rod gets a second chance at something rarer
    const fine = L.ref && (ITEMS[L.ref.id] || {}).tier >= 2;
    if (fine && id === 'raw_fish') id = roll();
    if (!ITEMS[id]) id = 'raw_fish';
    if (L.ref && g.inv.slots.includes(L.ref)) g.wearTool(L.ref);
    g.give(id, 1, { x: L.x, y: 0.6, z: L.z });
    this.caught++;
    g.toast(id === 'raw_fish' ? 'fishCaught' : 'rareCatch', { x: t(id) }, 'good');
    g.audio.play(id === 'golden_fish' || id === 'pearl' ? 'levelUp' : 'pickup');
    g.flags.fished = true;
    g.emit('fish', id);
  }
  update(dt) {
    const g = this.game, L = this.line;
    if (!L) return;
    const P = g.player.pos;
    if (g.state !== 'playing') return;
    // walked away, went swimming or put the rod away
    if (Math.hypot(P.x - L.from.x, P.z - L.from.z) > 3.5 && g.player.state !== 'boat') { this.stop('lineSnapped'); return; }
    if (g.player.swimming || !g.inv.slots.includes(L.ref)) { this.stop(); return; }
    if (L.bite > 0) {
      L.bite -= dt;
      if (L.bite <= 0) { g.toast('fishGotAway'); L.wait = 2 + Math.random() * 4; }
    } else {
      L.wait -= dt;
      if (L.wait <= 0) { L.bite = BITE_WINDOW + (L.ref && (ITEMS[L.ref.id] || {}).tier >= 2 ? 0.8 : 0) + (g.skills && g.skills.biteBonus ? g.skills.biteBonus() : 0); g.audio.play('splash', { at: { x: L.x, y: 0, z: L.z } }); g.toast('fishBite', null, 'good'); g.ui.dirty = true; }
    }
    // bobber and line
    const tm = g.elapsed;
    const dip = L.bite > 0 ? -0.12 + Math.sin(tm * 22) * 0.06 : Math.sin(tm * 2.4) * 0.03;
    const wy = g.world.water && g.world.water.heightAt ? g.world.water.heightAt(L.x, L.z) : 0;
    this.bob.position.set(L.x, wy + 0.02 + dip, L.z);
    const hand = new THREE.Vector3();
    const rod = g.player.char && g.player.char.tools && g.player.char.tools.fishing_rod;
    if (rod && rod.visible) { hand.set(0, 1.25, 0); rod.localToWorld(hand); } else hand.set(P.x, P.y + 1.6, P.z);
    const pos = this.lineMesh.geometry.attributes.position;
    pos.setXYZ(0, hand.x, hand.y, hand.z); pos.setXYZ(1, L.x, wy + 0.1 + dip, L.z); pos.needsUpdate = true;
  }

  // ---------------------------------------------------------------- spyglass & compass
  useItem(s) {
    const g = this.game;
    if (s.id !== 'spyglass') return false;
    if (g.player.swimming) return true;
    const P = g.player.pos, f = g.player.forward;
    const seen = [];
    for (let d = 20; d <= 130; d += 12) {
      const x = P.x + f.x * d, z = P.z + f.z * d;
      g.fogMark(x, z, 10 + d * 0.12);
    }
    for (const L of g.world.landmarks.list) {
      if (L.discovered) continue;
      const dx = L.x - P.x, dz = L.z - P.z, d = Math.hypot(dx, dz);
      if (d < 140 && (dx * f.x + dz * f.z) / (d || 1) > 0.82) { seen.push(t('lm_' + L.id)); g.fogMark(L.x, L.z, (L.r || 10) + 4); }
    }
    g.wearTool(s);
    g.audio.play('discover');
    if (g.player.state === 'play') g.player.anim.play('talk');
    g.toast(seen.length ? 'spySeen' : 'spyNothing', { x: seen.slice(0, 3).join(', ') }, seen.length ? 'good' : null);
    g.emit('spy', seen.length);
    g.ui.dirty = true;
    return true;
  }
  hudChips() {
    if (!this.hasCompass()) return '';
    const g = this.game, f = g.player.forward;
    // +Z is south on the map (north is up = −Z)
    const deg = (Math.atan2(f.x, -f.z) * 180 / Math.PI + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const name = dirs[Math.round(deg / 45) % 8];
    return `<span class="chip">${GLYPH.compass}${t('dir_' + name)}</span>`;
  }
}

addStrings({
  castLine: ['Cast line', '抛竿'], reelIn: ['Reel in', '收线'], reelNow: ['Reel in — a bite!', '收线——咬钩了！'],
  fishBite: ['A bite! Reel in!', '咬钩了！快收线！'], fishGotAway: ['It got away… wait for another bite.', '跑掉了……再等下一次咬钩。'],
  reelEmpty: ['Nothing on the hook.', '钩上什么也没有。'], lineSnapped: ['You walked off and the line came in.', '你走开了，鱼线收了回来。'],
  rareCatch: ['You caught: {x}!', '你钓到了：{x}！'],
  spySeen: ['Through the spyglass: {x}', '望远镜里看到：{x}'], spyNothing: ['You scan the horizon. The map fills in.', '你眺望远方，地图更清楚了。'],
  dir_N: ['North', '北'], dir_NE: ['North-east', '东北'], dir_E: ['East', '东'], dir_SE: ['South-east', '东南'],
  dir_S: ['South', '南'], dir_SW: ['South-west', '西南'], dir_W: ['West', '西'], dir_NW: ['North-west', '西北'],
  golden_fish: ['Golden Fish', '金鱼'], d_golden_fish: ['A rare, shimmering catch. Collectors in Port Haven pay well.', '稀有的闪光鱼。港湾城的收藏家出价很高。'],
});
