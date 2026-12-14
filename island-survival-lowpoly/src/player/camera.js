// Third-person orbit camera with terrain collision and smooth follow.
import * as THREE from 'three';
import { clamp, damp } from '../core/math.js';

export class OrbitCam {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.yaw = Math.PI;      // camera sits behind the player
    this.pitch = 0.32;       // radians above horizontal
    this.dist = 7;
    this.targetDist = 7;
    this.minDist = 2.6;
    this.maxDist = 16;
    this.target = new THREE.Vector3();
    this.smoothTarget = new THREE.Vector3();
    this.sens = 1;
    this.invertY = false;
    this.cinematic = null;   // {from, to, t, dur} for scripted shots
    this.shake = 0;
    this._v = new THREE.Vector3();
  }

  // Orientation vectors on the ground plane, used for camera-relative movement.
  forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  right() { return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }

  snapBehind(yawOfPlayer) { this.yaw = yawOfPlayer + Math.PI; }

  handleInput(look, zoom, touch) {
    const k = 0.0042 * this.sens * (touch ? 1.15 : 1);
    this.yaw -= look.x * k;
    this.pitch += (this.invertY ? -1 : 1) * look.y * k;
    this.pitch = clamp(this.pitch, -0.15, 1.25);
    if (zoom) this.targetDist = clamp(this.targetDist + zoom * 0.9, this.minDist, this.maxDist);
  }

  update(dt, focus, opts = {}) {
    this.target.copy(focus);
    if (this.smoothTarget.lengthSq() === 0) this.smoothTarget.copy(focus);
    this.smoothTarget.x = damp(this.smoothTarget.x, focus.x, 14, dt);
    this.smoothTarget.y = damp(this.smoothTarget.y, focus.y, 8, dt);
    this.smoothTarget.z = damp(this.smoothTarget.z, focus.z, 14, dt);
    const wantDist = opts.distOverride ?? this.targetDist;
    this.dist = damp(this.dist, wantDist, 6, dt);

    const T = this.smoothTarget;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dir = this._v.set(Math.sin(this.yaw) * cp, sp, Math.cos(this.yaw) * cp);
    // terrain collision: march toward the camera and stop before the ground
    let d = this.dist;
    for (let i = 1; i <= 14; i++) {
      const t = (i / 14) * this.dist;
      const x = T.x + dir.x * t, y = T.y + dir.y * t, z = T.z + dir.z * t;
      const g = this.world.getHeight(x, z) + 0.45;
      if (opts.underwater && y > -0.4) { d = Math.max(1.2, t - 0.3); break; }
      if (y < g || (opts.blocker && opts.blocker(x, y, z))) { d = Math.max(1.2, t - 0.3); break; }
    }
    const pos = this.camera.position;
    pos.set(T.x + dir.x * d, T.y + dir.y * d, T.z + dir.z * d);
    // keep clear of steep slopes beside the camera too (the near plane would cut into them)
    let gh = this.world.getHeight(pos.x, pos.z) + 0.4;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      gh = Math.max(gh, this.world.getHeight(pos.x + Math.cos(a) * 0.7, pos.z + Math.sin(a) * 0.7) + 0.25);
    }
    if (pos.y < gh) pos.y = gh;
    if (opts.underwater) { if (pos.y > -0.4) pos.y = -0.4; } // diving: stay under the surface
    else if (pos.y < 0.35) pos.y = 0.35; // stay above the water surface
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const s = this.shake * 0.25;
      pos.x += (Math.random() - 0.5) * s; pos.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(T.x, T.y + 0.1, T.z);
  }
}
