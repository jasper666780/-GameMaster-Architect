// Player controller: camera-relative movement, gravity/jump, collisions,
// wading, step counting (hunger), and character animation state.
import * as THREE from 'three';
import { buildCharacter, setHeldTool } from '../models/character.js';
import { Animator, WAKE_DURATION } from './animator.js';
import { clamp, damp, dampAngle, angleDiff } from '../core/math.js';

export const WALK_SPEED = 3.3;
export const RUN_SPEED = 6.2;
export const STEP_LENGTH = 0.75;   // metres per "step" (design doc: hunger -1 every 120 steps)
const GRAVITY = 18;
const JUMP_V = 6.2;
const RADIUS = 0.35;
const MAX_WADE = 0.85;             // deeper than this is the open sea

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
    this.state = 'play';   // 'wake' | 'play' | 'dead' | 'sleep' | 'cutscene'
    this.wakeT = 0;
    this.wading = false;
    this.heldTool = null;
    this.blockedMsgCooldown = 0;
    this.moveLock = 0;
    this.faceTarget = null;
  }

  spawnAt(x, z, yaw) {
    this.pos.set(x, this.world.getHeight(x, z), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.object.position.copy(this.pos);
    this.object.rotation.y = yaw;
  }

  setTool(id) { this.heldTool = id; setHeldTool(this.char, id); }

  startWake() {
    this.state = 'wake';
    this.wakeT = 0;
    this.anim.setFull('wake');
  }

  // Returns a list of events: 'step', 'blocked', 'landed', 'hit'
  update(dt, input, cam, ctx) {
    const out = [];
    const a = this.anim;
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
    const busy = a.busy;
    let wish = new THREE.Vector3();
    if (move.x || move.y) {
      const f = cam.forward(), r = cam.right();
      wish.addScaledVector(r, move.x).addScaledVector(f, move.y);
      const m = Math.min(1, wish.length());
      if (m > 0) wish.normalize();
      let spd = (move.run ? RUN_SPEED : WALK_SPEED) * (move.run ? 1 : Math.max(0.35, m));
      if (this.wading) spd *= 0.6;
      if (ctx.hungerSlow) spd *= 0.85;
      if (busy) spd *= 0.25;
      // slow down on steep uphill slopes
      const ahead = this.world.getHeight(this.pos.x + wish.x * 0.6, this.pos.z + wish.z * 0.6) - this.world.getHeight(this.pos.x, this.pos.z);
      if (ahead > 0.25) spd *= clamp(1 - (ahead - 0.25) * 1.4, 0.3, 1);
      wish.multiplyScalar(spd);
      if (!busy) this.yaw = dampAngle(this.yaw, Math.atan2(wish.x, wish.z), 12, dt);
    } else if (this.faceTarget && this.state === 'play') {
      this.yaw = dampAngle(this.yaw, this.faceTarget, 14, dt);
    }
    const accel = this.grounded ? 14 : 4;
    this.vel.x = damp(this.vel.x, wish.x, accel, dt);
    this.vel.z = damp(this.vel.z, wish.z, accel, dt);

    // jump
    if (ctx.jump && this.grounded && this.state === 'play' && !busy) {
      this.vel.y = JUMP_V;
      this.grounded = false;
      out.push('jump');
    }
    this.vel.y -= GRAVITY * dt;

    // integrate horizontally with collision
    const prev = this.pos.clone();
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.world.colliders.resolve(this.pos, RADIUS);
    if (ctx.extraCollide) ctx.extraCollide(this.pos, RADIUS);
    // keep out of deep water
    const h = this.world.getHeight(this.pos.x, this.pos.z);
    if (h < -MAX_WADE) {
      this.pos.x = prev.x; this.pos.z = prev.z;
      this.vel.x *= -0.2; this.vel.z *= -0.2;
      if (this.blockedMsgCooldown <= 0) { out.push('deepWater'); this.blockedMsgCooldown = 3; }
    }
    const ground = this.world.getHeight(this.pos.x, this.pos.z);
    this.wading = ground < -0.15;
    // vertical
    this.pos.y += this.vel.y * dt;
    const floor = Math.max(ground, ctx.floorAt ? ctx.floorAt(this.pos.x, this.pos.z, ground) : ground);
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

    // speed & steps
    const moved = Math.hypot(this.pos.x - prev.x, this.pos.z - prev.z);
    this.speed = dt > 0 ? moved / dt : 0;
    if (this.grounded && this.state === 'play') {
      this.stepAccum += moved;
      while (this.stepAccum >= STEP_LENGTH) { this.stepAccum -= STEP_LENGTH; out.push('step'); }
    }

    // animation
    const hit = a.update(dt, { speed: this.state === 'play' ? this.speed : 0, grounded: this.grounded, wading: this.wading });
    if (hit) out.push('hit');
    this.object.position.copy(this.pos);
    this.object.rotation.y = this.yaw;
    return out;
  }

  get alive() { return this.state !== 'dead'; }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
}
