// Player movement for every fold. Abilities come from data/folds.json, so a new fold with a new
// combination of abilities needs no new controller code. Pure logic: unit-tested in Node.
import { clamp } from '../core/math.js';
import { Morph } from './morph.js';

export const GRAVITY = 26;
const RADIUS = 0.45, STEP = 0.6, HEIGHT = 1.9;

export class Player {
  constructor(folds) {
    this.folds = Object.fromEntries(folds.map((f) => [f.id, f]));
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.form = 'human'; this.onGround = false;
    this.coyote = 0; this.safe = [0, 0, 0]; this.safeTimer = 0; this.phase = 0; this.morph = null; this.squash = 0;
    this.gliding = false; this.floating = false; this.charge = 0; this.events = []; this.t = 0; this.climbing = 0; this.frozen = false;
  }
  get ab() { return this.folds[this.form]?.abilities || this.folds.human.abilities; }
  place(p, yaw = Math.PI / 2) { this.pos = [...p]; this.vel = [0, 0, 0]; this.safe = [...p]; this.yaw = yaw; this.onGround = true; }
  // Start a transformation; the form switches at the sheet mid-point.
  fold(to) {
    if (this.morph || to === this.form || !this.folds[to]) return false;
    this.morph = new Morph(this.form, to); this.events.push({ type: 'fold-start', from: this.form, to });
    return true;
  }
  update(dt, input, world, camYaw = 0) {
    this.t += dt; const ev = this.events;
    if (this.morph) {
      const wasFirst = this.morph.t < 0.5; this.morph.update(dt);
      if (wasFirst && this.morph.t >= 0.5) { this.form = this.morph.to; ev.push({ type: 'fold-switch', form: this.form }); }
      if (this.morph.done) { ev.push({ type: 'fold-end', form: this.form }); this.morph = null; }
    }
    const ab = this.ab;
    // Desired direction from input, relative to the camera.
    const [mx, my] = this.frozen ? [0, 0] : input.move;
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    let dx = -mx * c + my * s, dz = mx * s + my * c; // camera-relative: forward = (sin yaw, cos yaw)
    const water = world.waterAt(this.pos[0], this.pos[2]);
    const onWater = !!water && world.heightAt(this.pos[0], this.pos[2]) < world.waterLevel;
    this.floating = !!ab.float && onWater && this.pos[1] <= world.waterLevel + 0.3;
    let speed = ab.speed ?? 6;
    if (ab.run && input.isDown('run')) speed = ab.run;
    if (this.floating) speed = ab.waterSpeed ?? speed;
    if (this.gliding && ab.glide) speed = ab.glide.speed;
    if (this.morph) speed *= 0.25;
    const accel = this.onGround || this.floating ? 40 : this.gliding ? 26 : 14;
    const tvx = dx * speed, tvz = dz * speed;
    this.vel[0] += clamp(tvx - this.vel[0], -accel * dt, accel * dt);
    this.vel[2] += clamp(tvz - this.vel[2], -accel * dt, accel * dt);
    if (Math.hypot(dx, dz) > 0.1) { const target = Math.atan2(dx, dz); let d = target - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 12); }
    // Jumping (with a short coyote time after leaving a ledge).
    this.coyote = this.onGround || this.floating ? 0.12 : Math.max(0, this.coyote - dt);
    if (!this.frozen && input.pressed('jump') && this.coyote > 0 && !this.morph) {
      this.vel[1] = ab.jump ?? 9; this.onGround = false; this.coyote = 0; this.floating = false; ev.push({ type: 'jump', form: this.form });
    }
    // Gravity and gliding.
    const g = GRAVITY * (ab.gravity ?? 1);
    this.gliding = !!ab.glide && !this.onGround && !this.floating && input.isDown('jump') && this.vel[1] < 0;
    this.vel[1] -= g * dt;
    if (this.gliding) this.vel[1] = Math.max(this.vel[1], -ab.glide.fall);
    // Integrate and collide.
    const p = this.pos; const prevY = p[1];
    p[0] += this.vel[0] * dt; p[2] += this.vel[2] * dt; p[1] += this.vel[1] * dt;
    this.collide(world, prevY);
    // Ground.
    const ground = world.surfaceAt(p[0], p[2], Math.max(p[1], prevY) + STEP);
    const floor = this.floating || (ab.float && onWater) ? Math.max(ground, world.waterLevel) : ground;
    const wasGround = this.onGround;
    if (p[1] <= floor + 0.001 && this.vel[1] <= 0) {
      if (!wasGround && this.vel[1] < -10) { this.squash = 1; ev.push({ type: 'land', speed: -this.vel[1] }); }
      p[1] = floor; this.vel[1] = 0; this.onGround = true;
    } else if (p[1] > floor + 0.05) this.onGround = false;
    this.squash = Math.max(0, this.squash - dt * 4);
    // Deep water soaks a paper body that cannot float.
    const groundBelowWater = onWater && ground < world.waterLevel - 0.2;
    if (groundBelowWater && !ab.float && p[1] < world.waterLevel - 0.4) this.respawn('soggy');
    // Page bounds: the page edge is a raised paper rim you cannot pass.
    const b = world.bounds;
    p[0] = clamp(p[0], b.minX, b.maxX); p[2] = clamp(p[2], b.minZ, b.maxZ);
    if (p[1] < b.killY) this.respawn('fell');
    // Remember the last safe spot.
    this.safeTimer += dt;
    if (this.onGround && !onWater && this.safeTimer > 0.4) { this.safe = [...p]; this.safeTimer = 0; }
    const hs = Math.hypot(this.vel[0], this.vel[2]);
    this.phase += hs * dt * 1.6;
  }
  collide(world, prevY) {
    const p = this.pos;
    for (const c of world.colliders) {
      if (c.kind === 'box') {
        if (p[1] + HEIGHT < c.min[1] || p[1] >= c.max[1] - 0.01) continue;
        if (c.max[1] - p[1] <= STEP && this.vel[1] <= 0.1) continue; // small step: walk up it
        const cx = clamp(p[0], c.min[0], c.max[0]), cz = clamp(p[2], c.min[2], c.max[2]);
        const dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(dx, dz);
        if (d >= RADIUS) continue;
        if (d > 1e-6) { p[0] = cx + (dx / d) * RADIUS; p[2] = cz + (dz / d) * RADIUS; }
        else { // inside: push out the shortest way
          const opts = [[c.min[0] - RADIUS - p[0], 0], [c.max[0] + RADIUS - p[0], 0], [0, c.min[2] - RADIUS - p[2]], [0, c.max[2] + RADIUS - p[2]]];
          opts.sort((a, b2) => Math.abs(a[0] + a[1]) - Math.abs(b2[0] + b2[1])); p[0] += opts[0][0]; p[2] += opts[0][1];
        }
        this.tryClimb(c.max[1]);
      } else if (c.kind === 'cyl') {
        if (p[1] + HEIGHT < c.y0 || p[1] >= c.y1 - 0.01) continue;
        if (c.y1 - p[1] <= STEP && this.vel[1] <= 0.1) continue;
        const dx = p[0] - c.x, dz = p[2] - c.z, d = Math.hypot(dx, dz), m = c.r + RADIUS;
        if (d >= m || d < 1e-6) continue;
        p[0] = c.x + (dx / d) * m; p[2] = c.z + (dz / d) * m;
        this.tryClimb(c.y1);
      }
    }
  }
  // Human form climbs onto ledges up to its climb height when pushing against them.
  tryClimb(top) {
    const climb = this.ab.climb; if (!climb || this.morph) return;
    const rise = top - this.pos[1];
    if (rise > STEP && rise <= climb + 0.01 && Math.hypot(this.vel[0], this.vel[2]) > 1) {
      this.pos[1] = top + 0.02; this.vel[1] = 0; this.onGround = true; this.climbing = 0.3; this.events.push({ type: 'climb' });
    }
  }
  respawn(reason) { this.pos = [...this.safe]; this.vel = [0, 0, 0]; this.events.push({ type: 'respawn', reason }); }
  anim() {
    const hs = Math.hypot(this.vel[0], this.vel[2]);
    return { t: this.t, speed: hs / 6, phase: this.phase, air: !this.onGround && !this.floating, glide: this.gliding, squash: this.squash, charge: this.charge, happy: this.happy };
  }
}
export const PLAYER_RADIUS = RADIUS;
