// Animal AI, implementing the design document rules for wolves, boars, dogs,
// goats and rabbits (including rabbit taming and carrot finding).
import * as THREE from 'three';
import { wolfModel, boarModel, dogModel, goatModel, rabbitModel, RABBIT_COLORS } from '../models/animals.js';
import { clamp, damp, dampAngle, angleDiff, RNG } from '../core/math.js';
import { FIRE_FEAR_RADIUS } from './buildings.js';
import { REGIONAL_MODELS } from '../models/bosses.js';
import { addStrings } from '../ui/i18n.js';

export const SPECIES = {
  wolf: { hp: 1, walk: 2.0, run: 6.0, radius: 0.42, hostile: true, bite: 0.5, biteCd: 1.3, meat: true, aggro: 17, gait: 2.3, style: 'stalk', flee: 0.5, snd: ['howl', 'growl', 'whimper'] },
  boar: { hp: 2, walk: 1.8, run: 5.4, radius: 0.5, hostile: true, bite: 0.5, biteCd: 1.3, meat: true, aggro: 15, gait: 3.0, style: 'charge', snd: ['snort', 'snort', 'whimper'] }, // = wolf + 1 heart
  // regional night predators of the wild islands. style: stalk = circles and
  // lunges like a wolf, charge = telegraphs and charges like a boar.
  panther: { hp: 2, walk: 2.2, run: 6.6, radius: 0.45, hostile: true, bite: 0.5, biteCd: 1.2, meat: true, aggro: 18, gait: 2.4, style: 'stalk', flee: 0.4, snd: ['growl', 'growl', 'whimper'], loot: [['hide', 0.6], ['bone', 0.4]], region: 'jungle' },
  croc: { hp: 3, walk: 1.2, run: 4.6, radius: 0.55, hostile: true, bite: 0.75, biteCd: 1.6, meat: true, aggro: 12, gait: 3.2, style: 'charge', charge: 7.0, snd: ['snort', 'growl', 'whimper'], loot: [['hide', 0.8], ['bone', 0.5]], region: 'swamp' },
  scorpion: { hp: 1.5, walk: 1.6, run: 5.2, radius: 0.42, hostile: true, bite: 0.5, biteCd: 1.4, aggro: 14, gait: 3.6, style: 'stalk', venom: 20, snd: ['snort', 'snort', 'poof'], loot: [['bone', 0.6], ['gold', 0.15]], region: 'desert' },
  bear: { hp: 4, walk: 1.6, run: 5.6, radius: 0.6, hostile: true, bite: 1, biteCd: 1.6, meat: 2, aggro: 15, gait: 2.4, style: 'charge', charge: 7.6, snd: ['snort', 'growl', 'whimper'], loot: [['hide', 1], ['hide', 0.6], ['bone', 0.5]], region: 'frozen' },
  lizard: { hp: 1.5, walk: 2.0, run: 6.2, radius: 0.38, hostile: true, bite: 0.5, biteCd: 1.2, meat: true, aggro: 16, gait: 4.0, style: 'stalk', flee: 0.34, snd: ['snort', 'snort', 'poof'], loot: [['sulfur', 0.5], ['obsidian', 0.15]], region: 'volcanic' },
  sentinel: { hp: 3, walk: 1.4, run: 4.4, radius: 0.5, hostile: true, bite: 0.75, biteCd: 1.6, aggro: 16, gait: 2.6, style: 'charge', charge: 6.8, snd: ['hover', 'stone', 'rockBreak'], loot: [['stone', 1], ['stone', 0.7], ['ancient_coin', 0.35], ['relic', 0.06]], region: 'ancient' },
  dog: { hp: 2, walk: 1.9, run: 6.6, radius: 0.32, gait: 3.4 },
  goat: { hp: 2, walk: 1.2, run: 4.4, radius: 0.4, meat: true, gait: 2.8 },
  rabbit: { hp: 0.5, walk: 1.3, run: 3.6, radius: 0.2, gait: 4.0 }, // not fast: can be chased
};
export const RABBIT_SEARCH_RANGE = 50;
export const RABBIT_ICON_RANGE = 20;
export const RABBIT_BUTTON_RANGE = 5;
export const RABBIT_RESPAWN = 30;
export const TAME_COUNT = 3;

// Player damage against each species (hearts), by weapon.
const PREDATOR_DMG = { sword: 1, iron_axe: 0.75, spear: 0.75, axe: 0.5, copper_axe: 0.6, steel_axe: 1, steel_sword: 1.5, relic_blade: 2.25, iron_sword: 1.25, relic_axe: 1.25 };
export function damageFor(weapon, species) {
  if (SPECIES[species] && SPECIES[species].hostile) return PREDATOR_DMG[weapon] ?? 0.25;
  return weapon && PREDATOR_DMG[weapon] ? 0.5 : 0.25;
}

let iconTex = null;
function carrotIconTexture() {
  if (iconTex) return iconTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.strokeStyle = 'rgba(0,0,0,0.25)';
  x.lineWidth = 6;
  x.beginPath(); x.arc(64, 56, 48, 0, Math.PI * 2); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(52, 100); x.lineTo(64, 124); x.lineTo(76, 100); x.fill();
  // carrot
  x.fillStyle = '#ff8a1c';
  x.beginPath(); x.moveTo(44, 40); x.lineTo(84, 52); x.lineTo(56, 92); x.closePath(); x.fill();
  x.fillStyle = '#4fb03a';
  x.beginPath(); x.moveTo(70, 44); x.lineTo(92, 22); x.lineTo(84, 48); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(66, 42); x.lineTo(72, 16); x.lineTo(78, 44); x.closePath(); x.fill();
  iconTex = new THREE.CanvasTexture(c);
  iconTex.colorSpace = THREE.SRGBColorSpace;
  return iconTex;
}

const _v = new THREE.Vector3();

export class Animal {
  constructor(sys, species, x, z, opts = {}) {
    this.sys = sys;
    this.species = species;
    this.def = SPECIES[species];
    this.color = opts.color ?? (species === 'rabbit' ? RABBIT_COLORS[Math.floor(Math.random() * 3)] : null);
    this.m = species === 'wolf' ? wolfModel() : species === 'boar' ? boarModel() : species === 'dog' ? dogModel()
      : species === 'goat' ? goatModel() : REGIONAL_MODELS[species] ? REGIONAL_MODELS[species]() : rabbitModel(this.color);
    this.obj = this.m.root;
    this.obj.userData.animal = this;
    this.obj.traverse(o => { if (o.isMesh) o.userData.animal = this; });
    sys.group.add(this.obj);
    this.pos = new THREE.Vector3(x, sys.world.getHeight(x, z), z);
    this.yaw = opts.yaw ?? Math.random() * Math.PI * 2;
    this.hp = opts.hp ?? this.def.hp;
    this.maxHp = this.def.hp;
    this.state = 'idle';
    this.timer = Math.random() * 3;
    this.target = null;
    this.speed = 0;
    this.phase = Math.random() * 6;
    this.tamed = !!opts.tamed;
    this.fed = opts.fed ?? 0;
    this.biteT = 0;
    this.angryT = 0;
    this.fleeFrom = null;
    this.hidden = false;
    this.fade = 1;
    this.dead = false;
    this.deadT = 0;
    this.hitT = 0;
    this.mode = 'follow'; // tamed rabbit: follow | search | found | return
    this.atk = 'approach'; // wolves/boars: approach | stalk | lunge | recover | retreat | telegraph | charge | rest
    this.carrot = null;
    this.iconSeen = false;
    this.sleeping = false;
    this.leaving = false;
    this.attackTarget = null;
    this.stuckT = 0;
    this.detourT = 0; this.detourDir = 1;
    this.lastPos = this.pos.clone();
    this.t = Math.random() * 10;
    if (species === 'rabbit') {
      this.icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: carrotIconTexture(), depthTest: false, sizeAttenuation: false, transparent: true }));
      this.icon.scale.set(0.07, 0.07, 1);
      this.icon.position.set(0, 0.75, 0);
      this.icon.renderOrder = 20;
      this.icon.visible = false;
      this.obj.add(this.icon);
    }
    if (this.m.collar) this.m.collar.visible = this.tamed && species === 'dog';
    this.syncObj();
  }

  get alive() { return !this.dead; }
  get venom() { return this.def.venom || 0; } // read by the needs system when this animal bites
  dist2To(p) { return (p.x - this.pos.x) ** 2 + (p.z - this.pos.z) ** 2; }

  syncObj() {
    this.obj.position.copy(this.pos);
    this.obj.rotation.y = this.yaw;
  }

  remove() {
    this.sys.group.remove(this.obj);
    // free this animal's own GPU buffers (its body parts are built per animal;
    // shared pieces such as the eyes, materials and the carrot icon stay)
    this.obj.traverse(o => {
      if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.isSprite && o.material) o.material.dispose();
    });
  }

  // ---- movement helpers ----
  moveToward(tx, tz, speed, dt, stopDist = 0.3) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < stopDist) { this.speed = damp(this.speed, 0, 8, dt); return true; }
    let want = Math.atan2(dx, dz);
    // blocked by a rock / bush / building: commit to walking around it for a moment
    if (this.detourT > 0) { this.detourT -= dt; want += this.detourDir * 1.25; }
    this.yaw = dampAngle(this.yaw, want, 7, dt);
    const facing = Math.cos(angleDiff(this.yaw, want));
    this.speed = damp(this.speed, speed * clamp(facing, 0.2, 1), 6, dt);
    return false;
  }
  moveAway(fx, fz, speed, dt) {
    const dx = this.pos.x - fx, dz = this.pos.z - fz;
    const want = Math.atan2(dx, dz);
    this.yaw = dampAngle(this.yaw, want, 6, dt);
    this.speed = damp(this.speed, speed, 6, dt);
  }
  stop(dt) { this.speed = damp(this.speed, 0, 8, dt); }

  integrate(dt) {
    const w = this.sys.world;
    const prev = this.pos.clone();
    this.pos.x += Math.sin(this.yaw) * this.speed * dt;
    this.pos.z += Math.cos(this.yaw) * this.speed * dt;
    w.colliders.resolve(this.pos, this.def.radius);
    // stay on land (animals don't swim)
    const h = w.getHeight(this.pos.x, this.pos.z);
    if (h < 0.15 || Math.hypot(this.pos.x, this.pos.z) > 104) {
      this.pos.x = prev.x; this.pos.z = prev.z;
      this.yaw += Math.PI * (0.6 + Math.random() * 0.5);
      this.target = null;
    }
    this.pos.y = Math.max(w.getHeight(this.pos.x, this.pos.z), this.sys.game.floorAt(this.pos.x, this.pos.z, -99));
    // stuck detection
    const moved = Math.hypot(this.pos.x - prev.x, this.pos.z - prev.z);
    if (this.speed > 0.6 && moved < this.speed * dt * 0.25) {
      this.stuckT += dt;
      if (this.stuckT > 0.5) {
        // turn aside and keep going that way for a while (moveToward honours it)
        this.detourDir = this.detourT > 0 ? -this.detourDir : (Math.random() > 0.5 ? 1 : -1);
        this.detourT = 0.9;
        this.yaw += this.detourDir * 1.4; this.stuckT = 0; this.target = null;
      }
    } else this.stuckT = Math.max(0, this.stuckT - dt);
  }

  randomLandPoint(cx, cz, r) {
    const w = this.sys.world;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = r * (0.3 + Math.random() * 0.7);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const h = w.getHeight(x, z);
      if (h > 0.4 && h < 14 && Math.hypot(x, z) < 100 && w.terrain.getSlope(x, z) < 0.7) return { x, z };
    }
    return null;
  }

  wander(dt, speedMul = 1) {
    if (this.state !== 'walk') {
      this.stop(dt);
      this.timer -= dt;
      if (this.timer <= 0) {
        const p = this.randomLandPoint(this.pos.x, this.pos.z, 12);
        if (p) { this.target = p; this.state = 'walk'; this.timer = 10; }
        else this.timer = 1;
      }
    } else {
      this.timer -= dt;
      if (!this.target || this.moveToward(this.target.x, this.target.z, this.def.walk * speedMul, dt, 0.6) || this.timer <= 0) {
        this.state = 'idle';
        this.timer = 2 + Math.random() * 5;
      }
    }
  }

  // ---- damage ----
  takeDamage(amount, from) {
    if (this.dead) return;
    this.hp = Math.max(0, +(this.hp - amount).toFixed(3));
    this.hitT = 0.25;
    const g = this.sys.game;
    g.fx.burst('hit', { x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z }, 8);
    g.ui.floatText(`-${amount}`, this.pos.x, this.pos.y + 1.2, this.pos.z, '#ff6b6b');
    if (this.hp <= 0) { this.die(); return; }
    // knockback
    if (from) {
      const dx = this.pos.x - from.x, dz = this.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
      this.pos.x += dx / d * 0.35; this.pos.z += dz / d * 0.35;
    }
    if (this.species === 'goat') { this.angryT = 20; g.toast('goatAngry'); }
    else if (this.species === 'rabbit' || (this.species === 'dog' && !this.tamed)) { this.fleeFrom = from ? { x: from.x, z: from.z } : null; this.state = 'flee'; this.timer = 6; }
    else if (this.def.hostile) {
      this.attackTarget = 'player';
      if (this.def.flee && this.hp <= this.maxHp * this.def.flee) { this.state = 'hurtFlee'; this.timer = 3.5; this.atk = 'approach'; g.audio.play('yelp', { at: this.pos }); }
      else if (this.def.style === 'charge' && this.atk === 'charge') { this.atk = 'rest'; this.atkT = 1.6; }
    }
  }

  die() {
    this.dead = true;
    this.deadT = 0;
    this.speed = 0;
    if (this.icon) this.icon.visible = false;
    this.sys.onDeath(this);
  }

  // ---- per-frame ----
  update(dt) {
    this.t += dt;
    const g = this.sys.game;
    const player = g.player;
    if (this.dead) {
      this.deadT += dt;
      const k = clamp(this.deadT / 0.5, 0, 1);
      this.obj.rotation.z = k * Math.PI / 2;
      this.obj.position.y = this.pos.y + k * 0.05;
      if (this.deadT > 2.2) { const s = Math.max(0.001, 1 - (this.deadT - 2.2) / 0.5); this.obj.scale.setScalar(s); }
      return this.deadT > 2.7;
    }
    // fade in/out (day-only animals at night, hostiles leaving at dawn)
    const want = this.hidden ? 0 : 1;
    this.fade = damp(this.fade, want, 4, dt);
    this.obj.visible = this.fade > 0.02 && this.dist2To(player.pos) < 120 * 120;
    this.obj.scale.setScalar(Math.max(0.001, this.fade));
    if (this.hidden && this.fade < 0.03) return false;

    if (this.biteT > 0) this.biteT -= dt;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.angryT > 0) this.angryT -= dt;

    if (this.tamed) this.updateTamed(dt);
    else if (this.def.hostile) this.updateHostile(dt);
    else this.updateWild(dt);

    this.integrate(dt);
    this.animate(dt);
    this.syncObj();
    return false;
  }

  updateWild(dt) {
    const g = this.sys.game, p = g.player.pos;
    if (this.state === 'flee' && this.fleeFrom) {
      this.timer -= dt;
      this.moveAway(this.fleeFrom.x, this.fleeFrom.z, this.def.run, dt);
      if (this.timer <= 0) { this.state = 'idle'; this.timer = 1; }
      return;
    }
    if (this.species === 'goat' && this.angryT > 0 && g.player.alive) {
      const d2 = this.dist2To(p);
      if (d2 > 22 * 22) { this.angryT = 0; return; }
      if (this.moveToward(p.x, p.z, this.def.run, dt, 1.25)) {
        if (this.biteT <= 0 && !g.isPlayerSafe()) { this.biteT = 1.5; g.damagePlayer(0.5, this); this.lunge = 0.3; }
      }
      return;
    }
    this.wander(dt);
    // idle sounds
    if (Math.random() < dt * 0.05 && this.dist2To(p) < 20 * 20) {
      if (this.species === 'goat') g.audio.play('goat', { at: this.pos });
      else if (this.species === 'dog') { g.audio.play('bark', { at: this.pos }); this.barkT = 0.35; }
    }
  }

  updateHostile(dt) {
    const g = this.sys.game, player = g.player, p = player.pos;
    if (this.leaving) {
      // run away from the player and fade out
      this.moveAway(p.x, p.z, this.def.run * 0.8, dt);
      this.leaveT = (this.leaveT || 0) + dt;
      if (this.leaveT > 1.5) this.hidden = true;
      return;
    }
    // hurt wolves run off for a moment
    if (this.state === 'hurtFlee') {
      this.timer -= dt;
      this.moveAway(p.x, p.z, this.def.run, dt);
      if (this.timer <= 0) { this.state = 'idle'; this.timer = 0.5; }
      return;
    }
    // fear of fire: a burning campfire or tiki torch nearby, or the player standing by a fire
    const fear = g.fearAt(this.pos.x, this.pos.z);
    if (fear) { this.moveAway(fear.x, fear.z, this.def.run, dt); this.scared = 1.5; this.atk = 'approach'; return; }
    const pf = g.nearestBurningFire(p.x, p.z, FIRE_FEAR_RADIUS);
    if (pf && this.dist2To(pf) < (FIRE_FEAR_RADIUS + 7) ** 2) { this.moveAway(pf.x, pf.z, this.def.run * 0.8, dt); this.scared = 1.5; return; }
    if (this.scared > 0) { this.scared -= dt; this.wander(dt); return; }

    // choose target: the tamed dog if it's engaging us / closer, else the player
    let target = null, isDog = false;
    const dog = g.animals.tamedDog;
    if (dog && dog.alive && !dog.hidden) {
      const dd = this.dist2To(dog.pos);
      if (dd < 9 * 9 && (dog.attackTarget === this || dd < this.dist2To(p))) { target = dog.pos; isDog = true; }
    }
    const pd2 = this.dist2To(p);
    if (!target && player.alive && pd2 < this.def.aggro ** 2) target = p;
    if (!target && this.attackTarget === 'player' && pd2 < (this.def.aggro * 1.6) ** 2 && player.alive) target = p;

    if (target && !isDog && g.isPlayerInHouse()) {
      // can't reach the player: prowl around the house
      const h = g.house;
      this.circleA = (this.circleA ?? Math.atan2(this.pos.z - h.z, this.pos.x - h.x)) + dt * 0.35;
      const tx = h.x + Math.cos(this.circleA) * 7, tz = h.z + Math.sin(this.circleA) * 7;
      this.moveToward(tx, tz, this.def.walk * 1.3, dt, 0.5);
      this.atk = 'approach';
      return;
    }
    if (!target) {
      this.atk = 'approach';
      this.wander(dt, 1.2);
      if (Math.random() < dt * 0.02) g.audio.play(this.def.snd ? this.def.snd[0] : 'snort', { at: this.pos });
      return;
    }
    if (!this.growlT || this.growlT < 0) { this.growlT = 4 + Math.random() * 4; g.audio.play(this.def.snd ? this.def.snd[1] : 'snort', { at: this.pos }); }
    this.growlT -= dt;
    if (this.def.style === 'charge') this.boarAttack(dt, target, isDog, dog);
    else this.wolfAttack(dt, target, isDog, dog);
  }

  // Wolves stalk in a circle, then lunge in to bite and back off again.
  // A burning torch in the player's hand keeps them at a distance.
  wolfAttack(dt, target, isDog, dog) {
    const g = this.sys.game;
    const reach = this.def.radius + (isDog ? 0.32 : 0.35) + 0.75;
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    const torch = !isDog && g.playerTorchLit();
    this.atkT = (this.atkT || 0) - dt;
    if (!this.atk || this.atk === 'approach') {
      if (d < (torch ? 7 : 5.5)) { this.atk = 'stalk'; this.atkT = 0.8 + Math.random() * 1.6; this.circleDir = Math.random() < 0.5 ? 1 : -1; }
      else this.moveToward(target.x, target.z, this.def.run, dt, 0.5);
      return;
    }
    if (this.atk === 'stalk') {
      // circle around the target at ~4.5 m (6.5 m when a torch is held)
      const R = torch ? 6.5 : 4.5;
      const a = Math.atan2(this.pos.z - target.z, this.pos.x - target.x) + this.circleDir * 0.6;
      const tx = target.x + Math.cos(a) * R, tz = target.z + Math.sin(a) * R;
      this.moveToward(tx, tz, this.def.walk * 1.5, dt, 0.2);
      if (d > 9) this.atk = 'approach';
      if (this.atkT <= 0 && !torch) { this.atk = 'lunge'; this.atkT = 1.6; g.audio.play('growl', { at: this.pos }); }
      if (torch && this.atkT <= 0) { this.atkT = 1.5; if (Math.random() < 0.35) g.audio.play('growl', { at: this.pos }); }
      return;
    }
    if (this.atk === 'lunge') {
      if (this.moveToward(target.x, target.z, this.def.run * 1.15, dt, reach)) {
        this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 10, dt);
        if (this.biteT <= 0) {
          this.biteT = this.def.biteCd;
          this.lunge = 0.3;
          if (isDog) dog.takeDamageFrom(0.1, this);     // wolves deal 0.1 hearts to dogs
          else if (!g.isPlayerSafe()) g.damagePlayer(this.def.bite, this);
          // after a bite the wolf holds its ground for a moment: the player's window to strike back
          this.atk = 'recover'; this.atkT = 0.7;
        }
      }
      if (this.atkT <= 0) { this.atk = 'stalk'; this.atkT = 1; }
      return;
    }
    if (this.atk === 'recover') {
      this.stop(dt);
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
      if (this.atkT <= 0) { this.atk = 'retreat'; this.atkT = 0.7; }
      return;
    }
    if (this.atk === 'retreat') {
      this.moveAway(target.x, target.z, this.def.run * 0.7, dt);
      if (this.atkT <= 0) { this.atk = 'stalk'; this.atkT = 0.9 + Math.random() * 1.4; this.circleDir = -this.circleDir; }
    }
  }

  // Boars lower their head and paw the ground, then charge in a straight line.
  // Step aside and they thunder past; after a charge they stop to catch breath.
  boarAttack(dt, target, isDog, dog) {
    const g = this.sys.game;
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    this.atkT = (this.atkT || 0) - dt;
    if (!this.atk || this.atk === 'approach' || this.atk === 'stalk') {
      if (d < 8.5) { this.atk = 'telegraph'; this.atkT = 0.9; g.audio.play('snort', { at: this.pos }); }
      else this.moveToward(target.x, target.z, this.def.run * 0.8, dt, 0.5);
      return;
    }
    if (this.atk === 'telegraph') {
      this.stop(dt);
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
      if (Math.random() < dt * 8) g.fx.burst('dust', { x: this.pos.x - Math.sin(this.yaw) * 0.3, y: this.pos.y, z: this.pos.z - Math.cos(this.yaw) * 0.3, spread: 0.4, scale: 0.5, color: 0xb59a74 }, 2);
      if (this.atkT <= 0) { this.atk = 'charge'; this.atkT = 1.5; this.chargeYaw = Math.atan2(dx, dz); this.hitDone = false; }
      return;
    }
    if (this.atk === 'charge') {
      this.yaw = dampAngle(this.yaw, this.chargeYaw, 1.2, dt); // barely steers
      this.speed = damp(this.speed, this.def.charge || 8.2, 5, dt);
      if (!this.hitDone && d < this.def.radius + 0.85) {
        this.hitDone = true;
        this.lunge = 0.3;
        if (isDog) dog.takeDamageFrom(0.25, this);
        else if (!g.isPlayerSafe()) { g.damagePlayer(this.def.bite, this); g.knockPlayer(this.pos, 7); }
        this.atkT = Math.min(this.atkT, 0.25);
      }
      if (this.atkT <= 0 || this.stuckT > 0.3) { this.atk = 'rest'; this.atkT = 1.4; }
      return;
    }
    if (this.atk === 'rest') {
      this.stop(dt);
      if (this.atkT <= 0) this.atk = 'approach';
    }
  }

  // damage dealt by wolves/boars to the tamed dog
  takeDamageFrom(amount, src) {
    if (this.dead) return;
    this.hp = Math.max(0, +(this.hp - amount).toFixed(3));
    this.hitT = 0.25;
    const g = this.sys.game;
    g.fx.burst('hit', { x: this.pos.x, y: this.pos.y + 0.4, z: this.pos.z }, 5);
    g.audio.play('yelp', { at: this.pos });
    if (this.hp <= 0) { this.die(); g.toast('dogDied', null, 'bad'); }
    g.ui.dirty = true;
  }

  updateTamed(dt) {
    const g = this.sys.game, player = g.player, p = player.pos;
    const sky = g.world.sky;
    // teleport if left far behind
    if (this.dist2To(p) > 45 * 45 && !(this.species === 'rabbit' && (this.mode === 'search' || this.mode === 'found'))) {
      const b = player.forward.multiplyScalar(-2);
      this.pos.set(p.x + b.x, p.y, p.z + b.z);
    }
    const inHouse = g.house && g.house.isInside(this.pos.x, this.pos.z);
    const playerIn = g.isPlayerInHouse();

    if (this.species === 'dog') {
      // defend: attack nearby wolves / boars
      let foe = null, fd = 10 * 10;
      for (const a of this.sys.list) {
        if (!a.def.hostile || a.dead || a.hidden || a.leaving) continue;
        const d = this.dist2To(a.pos);
        if (d < fd && a.dist2To(p) < 25 * 25) { fd = d; foe = a; }
      }
      this.attackTarget = foe;
      if (foe) {
        if (this.moveToward(foe.pos.x, foe.pos.z, this.def.run, dt, this.def.radius + foe.def.radius + 0.6)) {
          if (this.biteT <= 0) { this.biteT = 1.0; this.lunge = 0.3; foe.takeDamage(0.25, this.pos); g.audio.play('bark', { at: this.pos }); }
        }
        return;
      }
      this.followPlayer(dt, playerIn, inHouse, 2.2);
      return;
    }

    // ---- tamed rabbit ----
    if (sky.isNight && inHouse && playerIn) {
      if (!this.sleeping) { this.sleeping = true; }
      this.stop(dt);
      return;
    }
    if (this.sleeping && !sky.isNight) this.sleeping = false;
    if (this.sleeping && !(inHouse && playerIn)) this.sleeping = false;

    if (this.mode === 'search') {
      if (!this.carrot || !this.carrot.active) this.carrot = this.sys.findCarrot(this.pos, RABBIT_SEARCH_RANGE);
      if (!this.carrot) {
        this.mode = 'follow';
        g.toast('rabbitNone');
        g.ui.dirty = true;
        return;
      }
      if (this.moveToward(this.carrot.x + 0.55, this.carrot.z + 0.2, this.def.run, dt, 0.35)) {
        this.mode = 'found';
        this.iconSeen = false;
        g.toast('rabbitFound');
        g.audio.play('chime');
        g.ui.dirty = true;
      }
      return;
    }
    if (this.mode === 'found') {
      this.stop(dt);
      if (this.carrot) this.yaw = dampAngle(this.yaw, Math.atan2(this.carrot.x - this.pos.x, this.carrot.z - this.pos.z), 5, dt);
      if (!this.carrot || !this.carrot.active) {
        // picked up: icon disappears and the rabbit keeps searching
        this.carrot = null;
        this.mode = 'search';
      }
      return;
    }
    if (this.mode === 'return') {
      if (this.moveToward(p.x, p.z, this.def.run, dt, 1.6)) { this.mode = 'follow'; g.ui.dirty = true; }
      return;
    }
    this.followPlayer(dt, playerIn, inHouse, 1.5);
  }

  followPlayer(dt, playerIn, selfIn, behind) {
    const g = this.sys.game, player = g.player, p = player.pos;
    let tx, tz;
    if (g.house && playerIn && !selfIn) {
      const outside = g.house.doorWorld(1.3);
      const inside = g.house.doorWorld(-1.6);
      const dOut = Math.hypot(outside.x - this.pos.x, outside.z - this.pos.z);
      const t = dOut > 1.0 && !g.house.onFootprint(this.pos.x, this.pos.z) ? outside : inside;
      tx = t.x; tz = t.z;
    } else if (g.house && !playerIn && selfIn) {
      const outside = g.house.doorWorld(1.8);
      tx = outside.x; tz = outside.z;
    } else {
      // mostly behind the player
      const f = player.forward;
      const side = this.species === 'dog' ? 0.9 : -0.5;
      tx = p.x - f.x * behind + f.z * side;
      tz = p.z - f.z * behind - f.x * side;
    }
    const d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    const spd = d > 6 ? this.def.run : this.def.walk * 1.4;
    this.moveToward(tx, tz, spd, dt, 0.5);
  }

  animate(dt) {
    const m = this.m, sp = this.speed, def = this.def;
    this.phase += dt * sp * def.gait;
    const running = sp > def.walk * 1.3;
    const amp = clamp(sp / def.walk, 0, 1) * 0.55 + (running ? 0.35 : 0);
    const s = Math.sin(this.phase);
    const [FL, FR, BL, BR] = m.legs;
    let bodyY = m.baseY, pitch = 0, headX = 0;
    if (this.species === 'rabbit') {
      const hop = sp > 0.2 ? Math.abs(Math.sin(this.phase * 0.5)) : 0;
      bodyY += hop * (running ? 0.16 : 0.1);
      pitch = sp > 0.2 ? -Math.cos(this.phase * 0.5) * 0.25 : 0;
      FL.rotation.x = FR.rotation.x = -hop * 0.8;
      BL.rotation.x = BR.rotation.x = hop * 0.9;
    } else if (running) {
      FL.rotation.x = Math.sin(this.phase) * amp; FR.rotation.x = Math.sin(this.phase + 0.5) * amp;
      BL.rotation.x = Math.sin(this.phase + Math.PI) * amp; BR.rotation.x = Math.sin(this.phase + Math.PI + 0.5) * amp;
      pitch = Math.sin(this.phase) * 0.07;
      bodyY += Math.abs(Math.cos(this.phase)) * 0.05;
    } else {
      FL.rotation.x = s * amp; BR.rotation.x = s * amp;
      FR.rotation.x = -s * amp; BL.rotation.x = -s * amp;
      bodyY += Math.abs(s) * 0.02 * amp;
    }
    // idle behaviours
    if (sp < 0.2) {
      if (this.species === 'goat' || (this.species === 'rabbit' && !this.tamed)) headX = 0.6 + Math.sin(this.t * 2) * 0.15; // grazing / sniffing
      else headX = Math.sin(this.t * 0.7) * 0.1;
    }
    // sleeping (rabbit in the house at night)
    if (this.sleeping) {
      bodyY = m.baseY - 0.08;
      for (const l of m.legs) l.rotation.x = 1.2;
      headX = 0.4;
      if (Math.random() < dt * 0.6) this.sys.game.fx.burst('zzz', { x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z });
    }
    // happy hops right after being tamed
    if (this.hopT > 0) { this.hopT -= dt; bodyY += Math.abs(Math.sin(this.hopT * 12)) * 0.22; }
    if (this.lunge > 0) { this.lunge -= dt; m.body.position.z = Math.sin((0.3 - this.lunge) / 0.3 * Math.PI) * 0.25; headX -= 0.3; }
    else m.body.position.z = 0;
    if (this.hitT > 0) { pitch -= 0.25 * (this.hitT / 0.25); }
    // attack poses: low head while stalking, pawing before a boar charge, panting after
    if (this.def.hostile) {
      if (this.atk === 'stalk') { headX += 0.28; bodyY -= 0.04; }
      else if (this.atk === 'telegraph') { headX += 0.5; pitch += 0.1; FR.rotation.x = Math.sin(this.t * 16) * 0.6; }
      else if (this.atk === 'rest') headX += 0.35 + Math.sin(this.t * 6) * 0.1;
      else if (this.state === 'hurtFlee') headX += 0.2;
    }
    // jaw opens to bite / bark / pant; ears twitch or flatten
    if (m.jaw) {
      const open = this.lunge > 0 ? 0.55 : this.def.hostile && (this.atk === 'rest' || this.atk === 'recover') ? 0.25 + Math.sin(this.t * 9) * 0.1 : (this.barkT > 0 ? 0.4 : 0.03);
      m.jaw.rotation.x = damp(m.jaw.rotation.x, open, 14, dt);
    }
    if (this.barkT > 0) this.barkT -= dt;
    if (m.ears.length) {
      this.earT = (this.earT ?? Math.random() * 3) - dt;
      let twitch = 0;
      if (this.earT < 0) { twitch = Math.sin(-this.earT * 30) * 0.4; if (this.earT < -0.2) this.earT = 1.5 + Math.random() * 4; }
      const flat = this.def.hostile && this.atk && this.atk !== 'approach' ? -0.7 : 0;
      m.ears[0].rotation.x = damp(m.ears[0].rotation.x, flat + twitch, 10, dt);
      m.ears[1].rotation.x = damp(m.ears[1].rotation.x, flat - twitch * 0.5, 10, dt);
    }
    // six-legged walkers copy the gait onto their middle pair; claws snap and the tail strikes on a lunge
    for (let i = 4; i < m.legs.length; i++) m.legs[i].rotation.x = -m.legs[i - 4].rotation.x;
    if (m.claws && m.claws.length) { const pinch = this.lunge > 0 ? 0.45 : this.atk === 'stalk' ? Math.sin(this.t * 7) * 0.15 : 0; m.claws[0].rotation.y = -pinch; m.claws[1].rotation.y = pinch; }
    if (m.kind === 'bug' && m.tail) m.tail.rotation.x = damp(m.tail.rotation.x, this.lunge > 0 ? 0.55 : 0, 12, dt);
    m.body.position.y = bodyY;
    m.body.rotation.x = pitch;
    m.head.rotation.x = damp(m.head.rotation.x, headX, 6, dt);
    if (m.tail) {
      if (this.species === 'dog') m.tail.rotation.y = Math.sin(this.t * (this.tamed ? 16 : 6)) * (this.tamed ? 0.7 : 0.3);
      else m.tail.rotation.y = Math.sin(this.t * 3) * 0.15;
      if (this.species === 'wolf') m.tail.rotation.x = damp(m.tail.rotation.x, this.atk === 'stalk' || this.atk === 'lunge' ? 0.5 : this.state === 'hurtFlee' ? 0.9 : 0, 6, dt);
    }
    if (this.icon) {
      const g = this.sys.game;
      if (this.mode === 'found' && this.tamed && this.carrot && this.carrot.active) {
        if (this.dist2To(g.player.pos) < RABBIT_ICON_RANGE ** 2) this.iconSeen = true;
        this.icon.visible = this.iconSeen;
        this.icon.position.y = 0.8 + Math.sin(this.t * 3) * 0.04;
      } else this.icon.visible = false;
    }
  }
}

export class Animals {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.group = new THREE.Group();
    this.group.name = 'animals';
    game.scene.add(this.group);
    this.list = [];
    this.respawns = []; // {species, t}
    this.rng = new RNG(31337);
    this.nightSpawned = false;
  }

  get tamedDog() { return this.list.find(a => a.tamed && a.species === 'dog' && !a.dead) || null; }
  get tamedRabbit() { return this.list.find(a => a.tamed && a.species === 'rabbit' && !a.dead) || null; }

  spawnPoint(minFromPlayer = 25, zones = ['grass', 'beach']) {
    const T = this.world.terrain, p = this.game.player.pos;
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.world.terrain.radius;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!zones.includes(T.zone(x, z))) continue;
      if (Math.hypot(x - p.x, z - p.z) < minFromPlayer) continue;
      if (this.game.house && Math.hypot(x - this.game.house.x, z - this.game.house.z) < 12) continue;
      if (!this.world.colliders.free(x, z, 0.6)) continue;
      return { x, z };
    }
    // nothing suitable (tiny or rocky island): any dry free spot will do
    for (let i = 0; i < 80; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.world.terrain.radius;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (T.getHeight(x, z) > 0.4 && Math.hypot(x - p.x, z - p.z) > minFromPlayer * 0.5 && this.world.colliders.free(x, z, 0.6)) return { x, z };
    }
    return { x: this.world.spawn.x, z: this.world.spawn.z };
  }
  // the loaded location's day animals and night predators
  get fauna() { const P = this.world.terrain.profile; return P ? P.fauna || {} : null; }
  get nightFauna() { const P = this.world.terrain.profile; return P ? P.night || {} : null; }

  add(species, x, z, opts) { const a = new Animal(this, species, x, z, opts); this.list.push(a); return a; }

  populate() {
    const F = this.fauna;
    if (F) {
      for (const [sp, n] of Object.entries(F)) {
        if (!SPECIES[sp]) continue;
        for (let i = 0; i < n; i++) { const p = this.spawnPoint(sp === 'rabbit' ? 12 : 20, ['grass', 'beach', 'rock', 'snow', 'sand']); this.add(sp, p.x, p.z); }
      }
      return;
    }
    // initial island population (design doc: 10 rabbits at start)
    for (let i = 0; i < 10; i++) { const p = this.spawnPoint(12, ['grass']); this.add('rabbit', p.x, p.z); }
    for (let i = 0; i < 5; i++) { const p = this.spawnPoint(25, ['grass']); this.add('goat', p.x, p.z); }
    for (let i = 0; i < 2; i++) { const p = this.spawnPoint(25, ['grass', 'beach']); this.add('dog', p.x, p.z); }
    // one friendly rabbit and goat close to the spawn so the island feels alive
    const sp = this.world.spawn;
    const r = this.list.find(a => a.species === 'rabbit');
    if (r) { r.pos.set(sp.x + 6, 0, sp.z - 14); r.pos.y = this.world.getHeight(r.pos.x, r.pos.z); }
  }

  onDeath(a) {
    const g = this.game;
    g.audio.play(a.def.snd ? a.def.snd[2] : 'poof', { at: a.pos });
    for (let i = 0; i < (a.def.meat === true ? 1 : a.def.meat || 0); i++) g.dropItem('raw_meat', a.pos.x - i * 0.3, a.pos.y + 0.4, a.pos.z);
    if (a.def.loot) a.def.loot.forEach(([id, p], i) => { if (Math.random() < p) g.dropItem(id, a.pos.x + 0.3 - i * 0.2, a.pos.y + 0.5, a.pos.z + 0.25); });
    if (a.species === 'goat' || a.species === 'boar' || (a.species === 'wolf' && Math.random() < 0.5)) g.dropItem('hide', a.pos.x + 0.3, a.pos.y + 0.5, a.pos.z);
    if (a.species === 'rabbit') {
      if (a.tamed) g.toast('rabbitDied', null, 'bad');
      else this.respawns.push({ species: 'rabbit', t: RABBIT_RESPAWN }); // wild rabbits return after 30 s
    }
    if (a.species === 'goat') this.respawns.push({ species: 'goat', t: 90 });
    if (a.species === 'dog') this.respawns.push({ species: 'dog', t: 120 });
    g.ui.dirty = true;
  }

  findCarrot(pos, range) {
    let best = null, bd = range * range;
    for (const c of this.world.resources.carrots) {
      if (!c.active) continue;
      // skip carrots another search already claimed
      const d = (c.x - pos.x) ** 2 + (c.z - pos.z) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // dusk / dawn transitions
  setNight(night, day) {
    for (const a of this.list) {
      if (a.tamed || a.dead) continue;
      if (a.species === 'rabbit' || a.species === 'dog') {
        if (night) a.hidden = true;
        else if (a.hidden) {
          const p = this.spawnPoint(20, ['grass']);
          a.pos.set(p.x, this.world.getHeight(p.x, p.z), p.z);
          a.hidden = false;
          if (a.species === 'rabbit') this.recolor(a);
        }
      }
      if (a.def.hostile && !night) a.leaving = true;
    }
    if (night && !this.nightSpawned) {
      this.nightSpawned = true;
      const NF = this.nightFauna;
      if (NF) {
        const mul = this.game.dangerMul ? this.game.dangerMul() : 1;
        for (const [sp, n] of Object.entries(NF)) {
          if (!SPECIES[sp]) continue;
          const k = Math.round(Math.min(n + Math.floor((day - 1) / 4), n * 2) * mul);
          for (let i = 0; i < k; i++) { const p = this.spawnPoint(35, ['grass', 'beach', 'rock', 'snow', 'sand']); this.add(sp, p.x, p.z); }
        }
      } else {
        const mul = this.game.dangerMul ? this.game.dangerMul() : 1;
        const wolves = Math.round(Math.min(3 + Math.floor((day - 1) / 2), 6) * mul);
        const boars = Math.round(Math.min(1 + Math.floor((day - 1) / 3), 3) * mul);
        for (let i = 0; i < wolves; i++) { const p = this.spawnPoint(35); this.add('wolf', p.x, p.z); }
        for (let i = 0; i < boars; i++) { const p = this.spawnPoint(35); this.add('boar', p.x, p.z); }
      }
    }
    if (!night) this.nightSpawned = false;
  }

  recolor(a) {
    // rabbits get a random colour each time they appear
    const col = RABBIT_COLORS[Math.floor(Math.random() * 3)];
    if (col === a.color) return;
    const fresh = new Animal(this, 'rabbit', a.pos.x, a.pos.z, { color: col });
    fresh.hidden = a.hidden; fresh.fade = a.fade;
    const i = this.list.indexOf(a);
    a.remove();
    this.list[i] = fresh;
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      const far = a.dist2To(this.game.player.pos) > 90 * 90;
      if (far && !a.tamed) {
        // distant animals tick slowly
        a.farT = (a.farT || 0) + dt;
        if (a.farT < 0.25) continue;
        const done = a.update(a.farT);
        a.farT = 0;
        if (done || (a.leaving && a.fade < 0.03)) { a.remove(); this.list.splice(i, 1); }
        continue;
      }
      const done = a.update(dt);
      if (done || (a.leaving && a.fade < 0.03)) { a.remove(); this.list.splice(i, 1); }
    }
    for (let i = this.respawns.length - 1; i >= 0; i--) {
      const r = this.respawns[i];
      r.t -= dt;
      if (r.t <= 0) {
        const night = this.world.sky.isNight;
        const p = this.spawnPoint(25, ['grass']);
        const a = this.add(r.species, p.x, p.z);
        if (night && (r.species === 'rabbit' || r.species === 'dog')) { a.hidden = true; a.fade = 0; }
        this.respawns.splice(i, 1);
      }
    }
  }

  nearestAnimal(pos, range, filter) {
    let best = null, bd = range * range;
    for (const a of this.list) {
      if (a.dead || a.hidden) continue;
      if (filter && !filter(a)) continue;
      const d = a.dist2To(pos);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  serialize() {
    return {
      list: this.list.filter(a => !a.dead && !a.def.hostile).map(a => ({
        s: a.species, x: +a.pos.x.toFixed(2), z: +a.pos.z.toFixed(2), hp: a.hp, t: a.tamed ? 1 : 0, c: a.color, f: a.fed,
      })),
      respawns: this.respawns.map(r => [r.species, +r.t.toFixed(1)]),
    };
  }
  restore(d) {
    for (const a of this.list) a.remove();
    this.list = [];
    this.respawns = (d.respawns || []).map(([species, t]) => ({ species, t }));
    for (const o of d.list || []) {
      if (!SPECIES[o.s] || SPECIES[o.s].hostile) continue;
      this.add(o.s, o.x, o.z, { hp: o.hp, tamed: !!o.t, color: o.c, fed: o.f });
    }
  }
}

addStrings({
  panther: ['Panther', '黑豹'], croc: ['Crocodile', '鳄鱼'], scorpion: ['Giant Scorpion', '巨蝎'],
  bear: ['Ice Bear', '冰熊'], lizard: ['Fire Lizard', '火蜥蜴'], sentinel: ['Stone Sentinel', '石哨兵'],
});
