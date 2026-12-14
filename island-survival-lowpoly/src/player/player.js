// Player controller: camera-relative movement, gravity/jump, collisions,
// wading and swimming, step counting (hunger), and character animation state.
import * as THREE from 'three';
import { buildCharacter, setHeldTool, setGear } from '../models/character.js';
import { Animator, WAKE_DURATION } from './animator.js';
import { clamp, damp, dampAngle, angleDiff } from '../core/math.js';

export const WALK_SPEED = 3.3;
export const RUN_SPEED = 6.2;
export const SWIM_SPEED = 2.3;
export const SWIM_FAST = 3.3;
export const STEP_LENGTH = 0.75;   // metres per "step" (hunger -1 every 400 steps)
const GRAVITY = 18;
const JUMP_V = 6.2;
const RADIUS = 0.35;
const SWIM_DEPTH = -0.9;           // deeper than this you swim
const SWIM_LIMIT = 138;            // open ocean beyond the islets
const STROKE_LEN = 1.3;

export class Player {
  constructor(world, scene) {
    this.world = world;
    this.char = buildCharacter();
    this.anim = new Animator(this.char.J);
    this.object = this.char.root;
    scene.add(this.object);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.grounded = true;
    this.speed = 0;
    this.stepAccum = 0;
    this.strokeAccum = 0;
    this.state = 'play';   // 'wake' | 'play' | 'dead' | 'sleep' | 'title'
    this.wakeT = 0;
    this.wading = false;
    this.swimming = false;
    this.swimY = -1.0;
    this.heldTool = null;
    this.blockedMsgCooldown = 0;
    this.moveLock = 0;
    this.faceTarget = null;
    this.t = 0;
  }

  spawnAt(x, z, yaw) {
    this.pos.set(x, this.world.getHeight(x, z), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.swimming = false;
    this.object.position.copy(this.pos);
    this.object.rotation.y = yaw;
  }

  setTool(id) { this.heldTool = id; setHeldTool(this.char, this.swimming ? null : id); }
  setGear(g) { setGear(this.char, g); }

  startWake() {
    this.state = 'wake';
    this.wakeT = 0;
    this.anim.setFull('wake');
  }

  // Returns a list of events: 'step', 'stroke', 'landed', 'jump', 'hit', 'tooFar', 'swimStart', 'swimEnd', 'wakeDone'
  update(dt, input, cam, ctx) {
    const out = [];
    const a = this.anim;
    this.t += dt;
    if (this.state === 'boat') {
      // seated in a boat: the game moves us with the hull
      a.update(dt, { speed: 0, grounded: true, wading: false, swimming: false });
      this.object.position.copy(this.pos);
      this.object.rotation.y = this.yaw;
      return out;
    }
    let move = { x: 0, y: 0, run: false };
    if (this.state === 'play' && input && this.moveLock <= 0) move = input.getMove();
    if (this.moveLock > 0) this.moveLock -= dt;
    if (this.blockedMsgCooldown > 0) this.blockedMsgCooldown -= dt;

    if (this.state === 'wake') {
      this.wakeT += dt;
      if (this.wakeT > WAKE_DURATION) {
        // turn to face inland, then hand over control
        this.yaw = dampAngle(this.yaw, ctx.inlandYaw, 3, dt);
        if (Math.abs(angleDiff(this.yaw, ctx.inlandYaw)) < 0.03 || this.wakeT > WAKE_DURATION + 2.5) {
          this.yaw = ctx.inlandYaw;
          this.state = 'play';
          out.push('wakeDone');
        }
      }
    }

    // desired horizontal velocity
    const busy = a.busy && !this.swimming;
    const wish = new THREE.Vector3();
    if (move.x || move.y) {
      const f = cam.forward(), r = cam.right();
      wish.addScaledVector(r, move.x).addScaledVector(f, move.y);
      const m = Math.min(1, wish.length());
      if (m > 0) wish.normalize();
      let spd;
      if (this.swimming) spd = (move.run ? SWIM_FAST : SWIM_SPEED) * Math.max(0.45, m);
      else {
        spd = (move.run ? RUN_SPEED : WALK_SPEED) * (move.run ? 1 : Math.max(0.35, m));
        if (this.wading) spd *= 0.6;
        if (busy) spd *= 0.25;
        // slow down on steep uphill slopes
        const ahead = this.world.getHeight(this.pos.x + wish.x * 0.6, this.pos.z + wish.z * 0.6) - this.world.getHeight(this.pos.x, this.pos.z);
        if (ahead > 0.25) spd *= clamp(1 - (ahead - 0.25) * 1.4, 0.3, 1);
      }
      if (ctx.hungerSlow) spd *= 0.85;
      if (ctx.speedMul) spd *= ctx.speedMul;
      wish.multiplyScalar(spd);
      if (!busy) this.yaw = dampAngle(this.yaw, Math.atan2(wish.x, wish.z), this.swimming ? 6 : 12, dt);
    } else if (this.faceTarget && this.state === 'play') {
      this.yaw = dampAngle(this.yaw, this.faceTarget, 14, dt);
    }
    const accel = this.swimming ? 3.5 : this.grounded ? 14 : 4;
    this.vel.x = damp(this.vel.x, wish.x, accel, dt);
    this.vel.z = damp(this.vel.z, wish.z, accel, dt);

    // jump (not while swimming)
    if (ctx.jump && this.grounded && this.state === 'play' && !busy && !this.swimming) {
      this.vel.y = JUMP_V;
      this.grounded = false;
      out.push('jump');
    }
    if (!this.swimming) this.vel.y -= GRAVITY * dt;

    // integrate horizontally with collision
    const prev = this.pos.clone();
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.world.colliders.resolve(this.pos, RADIUS);
    if (ctx.extraCollide) ctx.extraCollide(this.pos, RADIUS);
    // the open ocean beyond the islets is too far to swim
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > SWIM_LIMIT) {
      this.pos.x *= SWIM_LIMIT / r; this.pos.z *= SWIM_LIMIT / r;
      this.vel.x *= -0.3; this.vel.z *= -0.3;
      if (this.blockedMsgCooldown <= 0) { out.push('tooFar'); this.blockedMsgCooldown = 4; }
    }
    const terr = this.world.getHeight(this.pos.x, this.pos.z);
    // piers count as ground (you can walk out over the water)
    const deck = ctx.deckAt ? ctx.deckAt(this.pos.x, this.pos.z) : null;
    const ground = deck != null ? Math.max(terr, deck) : terr;
    const wasSwim = this.swimming;
    this.swimming = ground < SWIM_DEPTH && this.state === 'play';
    this.wading = ground < -0.15 && !this.swimming;
    if (this.swimming !== wasSwim) {
      out.push(this.swimming ? 'swimStart' : 'swimEnd');
      setHeldTool(this.char, this.swimming ? null : this.heldTool);
    }

    if (this.swimming) {
      // float at the surface: lower while treading water, flatter while swimming
      const moving = Math.hypot(this.vel.x, this.vel.z) > 0.6;
      this.swimY = damp(this.swimY, moving ? -1.0 : -1.42, 3, dt);
      const bob = Math.sin(this.t * 2.2) * 0.04;
      // diving: the game sets how deep below the surface we are
      this.depth = damp(this.depth || 0, Math.max(0, ctx.dive || 0), 2.5, dt);
      this.pos.y = Math.max(ground + (this.depth > 0.3 ? 0.45 : 0), this.swimY + bob - this.depth);
      this.vel.y = 0;
      this.grounded = false;
    } else {
      // vertical
      this.pos.y += this.vel.y * dt;
      const floor = Math.max(ground, ctx.floorAt ? ctx.floorAt(this.pos.x, this.pos.z, ground) : ground);
      if (wasSwim) { this.pos.y = Math.max(this.pos.y, floor); this.vel.y = 0; this.grounded = true; }
      if (this.pos.y <= floor) {
        if (!this.grounded && this.vel.y < -4) out.push('landed');
        this.pos.y = floor;
        this.vel.y = 0;
        this.grounded = true;
      } else if (this.pos.y - floor > 0.25) {
        this.grounded = false;
      } else if (this.vel.y <= 0) {
        // stick to the ground when walking down slopes
        this.pos.y = floor; this.vel.y = 0; this.grounded = true;
      }
    }

    // speed & steps (swimming strokes count double for hunger)
    const moved = Math.hypot(this.pos.x - prev.x, this.pos.z - prev.z);
    this.speed = dt > 0 ? moved / dt : 0;
    if (this.state === 'play') {
      if (this.swimming) {
        this.stepAccum += moved * 2;
        this.strokeAccum += moved;
        while (this.strokeAccum >= STROKE_LEN) { this.strokeAccum -= STROKE_LEN; out.push('stroke'); }
      } else if (this.grounded) this.stepAccum += moved;
      while (this.stepAccum >= STEP_LENGTH) { this.stepAccum -= STEP_LENGTH; out.push(this.swimming ? 'swimStep' : 'step'); }
    }

    // torch flame flicker
    const fl = this.char.tools.torch.userData.flame;
    if (fl && this.char.tools.torch.visible) {
      const k = 1 + Math.sin(this.t * 17) * 0.12 + Math.sin(this.t * 31) * 0.07;
      fl.scale.set(1, k, 1);
      fl.rotation.y += dt * 3;
    }

    // animation
    const hit = a.update(dt, { speed: this.state === 'play' ? this.speed : 0, grounded: this.grounded, wading: this.wading, swimming: this.swimming });
    if (hit) out.push('hit');
    this.object.position.copy(this.pos);
    this.object.rotation.y = this.yaw;
    return out;
  }

  get alive() { return this.state !== 'dead'; }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
}
