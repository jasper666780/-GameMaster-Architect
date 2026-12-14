// Procedural pose animation for rigged low-poly characters.
// Locomotion (idle/walk/run/air) is blended by speed; actions (chop, dig,
// attack, eat, pickup…) overlay the upper body; full-body states (wake-up,
// sleep, death, hurt) override everything. All transitions are cross-faded.
import { clamp, lerp, smoothstep, easeInOut } from '../core/math.js';

export const JOINTS = ['hips', 'spine', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR', 'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
const UPPER = new Set(['spine', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR']);

function newPose() {
  const p = { y: 0 };
  for (const j of JOINTS) p[j] = [0, 0, 0];
  return p;
}
function copyPose(dst, src) { dst.y = src.y; for (const j of JOINTS) { dst[j][0] = src[j][0]; dst[j][1] = src[j][1]; dst[j][2] = src[j][2]; } }
function blendInto(dst, src, w, joints = JOINTS, withY = true) {
  if (w <= 0) return;
  if (withY) dst.y = lerp(dst.y, src.y, w);
  for (const j of joints) { const a = dst[j], b = src[j]; a[0] = lerp(a[0], b[0], w); a[1] = lerp(a[1], b[1], w); a[2] = lerp(a[2], b[2], w); }
}

// ---- keyframed full-body sequences ----
const LIE = { y: -0.76, hips: [-1.52, 0, 0], shoulderL: [0.1, 0, 0.35], shoulderR: [0.1, 0, -0.35], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0], head: [0.15, 0.25, 0], thighL: [0, 0, 0.08], thighR: [0, 0, -0.06], footL: [0.5, 0, 0], footR: [0.5, 0, 0] };
const SIT = { y: -0.76, hips: [0.12, 0, 0], spine: [0.15, 0, 0], shoulderL: [0.6, 0, 0.25], shoulderR: [0.6, 0, -0.25], elbowL: [-0.2, 0, 0], elbowR: [-0.2, 0, 0], head: [0.05, -0.3, 0], thighL: [-1.5, 0, 0.05], thighR: [-1.5, 0, -0.05], kneeL: [0.25, 0, 0], kneeR: [0.2, 0, 0], footL: [0.2, 0, 0], footR: [0.2, 0, 0] };
const KNEES = { y: -0.72, hips: [0.35, 0, 0], spine: [0.2, 0, 0], shoulderL: [-0.6, 0, 0.1], shoulderR: [-0.6, 0, -0.1], elbowL: [-0.6, 0, 0], elbowR: [-0.6, 0, 0], head: [0.1, 0, 0], thighL: [-1.95, 0, 0.1], thighR: [-1.9, 0, -0.1], kneeL: [2.3, 0, 0], kneeR: [2.3, 0, 0], footL: [-0.4, 0, 0], footR: [-0.4, 0, 0] };
const CROUCH = { y: -0.42, hips: [0.45, 0, 0], spine: [0.15, 0, 0], shoulderL: [-0.3, 0, 0.15], shoulderR: [-0.3, 0, -0.15], elbowL: [-0.5, 0, 0], elbowR: [-0.5, 0, 0], head: [-0.2, 0, 0], thighL: [-1.75, 0, 0.08], thighR: [-1.75, 0, -0.08], kneeL: [2.1, 0, 0], kneeR: [2.1, 0, 0], footL: [-0.35, 0, 0], footR: [-0.35, 0, 0] };
const STAND = { y: 0 };
const WAKE_SEQ = [[0, LIE], [1.8, LIE], [3.4, SIT], [4.3, SIT], [5.2, KNEES], [6.0, CROUCH], [7.0, STAND]];
export const WAKE_DURATION = 7.0;
const SLEEP = { y: -0.76, hips: [-1.52, 0, 0], shoulderL: [-0.4, 0, 0.1], shoulderR: [-0.4, 0, -0.1], elbowL: [-1.6, 0.4, 0], elbowR: [-1.6, -0.4, 0], head: [0.1, 0.5, 0], thighL: [0, 0, 0.05], thighR: [-0.1, 0, -0.05], kneeR: [0.2, 0, 0], footL: [0.5, 0, 0], footR: [0.5, 0, 0] };
const DEAD = { y: -0.76, hips: [-1.52, 0, 0.1], shoulderL: [-0.2, 0, 1.2], shoulderR: [-0.2, 0, -1.0], elbowL: [-0.4, 0, 0], elbowR: [-0.3, 0, 0], head: [0.2, -0.6, 0], thighL: [0, 0, 0.2], thighR: [0, 0, -0.15], footL: [0.5, 0, 0], footR: [0.5, 0, 0] };

function fill(p, def) {
  p.y = def.y ?? 0;
  for (const j of JOINTS) { const v = def[j]; p[j][0] = v ? v[0] : 0; p[j][1] = v ? v[1] : 0; p[j][2] = v ? v[2] : 0; }
}
const _ka = newPose(), _kb = newPose();
const newPoseCache = newPose();
function sampleSeq(out, seq, t) {
  let i = 0;
  while (i < seq.length - 2 && seq[i + 1][0] <= t) i++;
  const [t0, a] = seq[i], [t1, b] = seq[i + 1];
  const k = easeInOut(clamp((t - t0) / (t1 - t0), 0, 1));
  fill(_ka, a); fill(_kb, b);
  copyPose(out, _ka); blendInto(out, _kb, k);
}

// ---- action definitions: duration, hit time, pose fn(p, k[0..1], tool) ----
export const ACTIONS = {
  chop: { dur: 0.72, hit: 0.42, lock: true },
  dig: { dur: 0.8, hit: 0.48, lock: true },
  slash: { dur: 0.5, hit: 0.24, lock: true },
  punch: { dur: 0.42, hit: 0.18, lock: true },
  eat: { dur: 1.0, hit: 0.6, lock: false },
  pickup: { dur: 0.6, hit: 0.32, lock: true },
  feed: { dur: 0.8, hit: 0.45, lock: true },
  build: { dur: 0.9, hit: 0.5, lock: true },
  hurt: { dur: 0.35, hit: 0.0, lock: false },
  mine: { dur: 0.78, hit: 0.5, lock: true },
  thrust: { dur: 0.5, hit: 0.3, lock: true },
  gather: { dur: 0.6, hit: 0.4, lock: true },
  open: { dur: 0.9, hit: 0.55, lock: true },
  cheer: { dur: 1.1, hit: 0.5, lock: false },
  cast: { dur: 0.9, hit: 0.5, lock: true },
  talk: { dur: 1.2, hit: 0.3, lock: false },
};

function actionPose(p, name, k) {
  // k: normalised time 0..1
  const ss = (a, b) => smoothstep(a, b, k);
  switch (name) {
    case 'chop': {
      const up = ss(0.0, 0.5) - ss(0.5, 0.62) * 1.0;     // wind-up then strike
      const strike = ss(0.5, 0.6) * (1 - ss(0.75, 1.0));
      p.spine[0] = -0.15 * up + 0.35 * strike; p.spine[1] = 0.25 * up - 0.1 * strike;
      p.shoulderR[0] = -2.9 * up - 1.15 * strike; p.shoulderR[2] = -0.2 * up;
      p.elbowR[0] = -0.4 * up - 0.1 * strike; p.handR[0] = 0.5 * strike - 0.2 * up;
      p.shoulderL[0] = -2.3 * up - 0.95 * strike; p.shoulderL[2] = -0.35 * (up + strike);
      p.elbowL[0] = -0.5 * up - 0.3 * strike;
      p.head[0] = -0.2 * up + 0.15 * strike;
      break;
    }
    case 'dig': {
      const lift = ss(0.0, 0.35) * (1 - ss(0.35, 0.5));
      const push = ss(0.38, 0.5) * (1 - ss(0.7, 1.0));
      p.spine[0] = 0.15 * lift + 0.55 * push;
      p.shoulderR[0] = -1.4 * lift - 0.7 * push; p.elbowR[0] = -0.9 * lift - 0.2 * push; p.handR[0] = 0.6 * push + 1.4 * lift;
      p.shoulderL[0] = -1.2 * lift - 0.9 * push; p.elbowL[0] = -1.2 * lift - 0.5 * push; p.shoulderL[2] = -0.3;
      p.thighL[0] = -0.4 * push; p.kneeL[0] = 0.6 * push; p.thighR[0] = 0.15 * push; p.kneeR[0] = 0.3 * push;
      p.y = -0.08 * push;
      break;
    }
    case 'slash': {
      const wind = ss(0.0, 0.4) * (1 - ss(0.4, 0.5));
      const swing = ss(0.4, 0.55) * (1 - ss(0.7, 1.0));
      p.spine[1] = 0.7 * wind - 0.6 * swing;
      p.shoulderR[0] = -1.1 * wind - 1.4 * swing; p.shoulderR[2] = -1.2 * wind - 0.2 * swing;
      p.elbowR[0] = -1.2 * wind - 0.1 * swing; p.handR[0] = 0.2 * swing; p.handR[2] = 0.6 * swing;
      p.shoulderL[0] = 0.3 * wind - 0.4 * swing; p.shoulderL[2] = 0.5 * swing;
      p.thighL[0] = -0.35 * swing; p.kneeL[0] = 0.4 * swing;
      break;
    }
    case 'punch': {
      const out = ss(0.1, 0.4) * (1 - ss(0.5, 1.0));
      const wind = ss(0, 0.2) * (1 - ss(0.2, 0.4));
      p.spine[1] = 0.3 * wind - 0.4 * out;
      p.shoulderR[0] = -0.6 * wind - 1.5 * out; p.elbowR[0] = -1.8 * wind - 0.1 * out;
      p.shoulderL[0] = -0.8; p.elbowL[0] = -1.8;
      break;
    }
    case 'eat': {
      const m = ss(0.0, 0.3) * (1 - ss(0.8, 1.0));
      const chew = Math.sin(k * 40) * 0.08 * m;
      p.shoulderL[0] = -1.1 * m; p.shoulderL[2] = -0.25 * m; p.elbowL[0] = -2.1 * m;
      p.head[0] = 0.15 * m + chew;
      break;
    }
    case 'pickup': {
      const d = ss(0.0, 0.4) * (1 - ss(0.55, 1.0));
      p.spine[0] = 0.75 * d; p.hips[0] = 0.25 * d; p.head[0] = -0.3 * d;
      p.thighL[0] = -0.9 * d; p.kneeL[0] = 1.3 * d; p.footL[0] = -0.3 * d;
      p.thighR[0] = -0.5 * d; p.kneeR[0] = 1.0 * d; p.footR[0] = -0.3 * d;
      p.shoulderR[0] = -1.0 * d; p.elbowR[0] = -0.2 * d; p.shoulderL[0] = -0.3 * d;
      p.y = -0.3 * d;
      break;
    }
    case 'feed': {
      const d = ss(0.0, 0.4) * (1 - ss(0.65, 1.0));
      p.spine[0] = 0.5 * d; p.hips[0] = 0.15 * d;
      p.thighL[0] = -0.7 * d; p.kneeL[0] = 1.2 * d; p.thighR[0] = -0.4 * d; p.kneeR[0] = 1.0 * d;
      p.shoulderL[0] = -1.3 * d; p.elbowL[0] = -0.2 * d; p.y = -0.22 * d;
      break;
    }
    case 'build': {
      const up = ss(0.0, 0.45) * (1 - ss(0.45, 0.55));
      const hit = ss(0.5, 0.58) * (1 - ss(0.7, 1.0));
      p.spine[0] = 0.25 + 0.2 * hit; p.thighL[0] = -0.5; p.kneeL[0] = 0.8; p.y = -0.12;
      p.shoulderR[0] = -2.0 * up - 0.8 * hit; p.elbowR[0] = -0.8 * up; p.shoulderL[0] = -0.7; p.elbowL[0] = -0.6;
      break;
    }
    case 'mine': {
      // big overhead pickaxe swing down to the ground
      const up = ss(0.0, 0.48) * (1 - ss(0.5, 0.6));
      const down = ss(0.5, 0.62) * (1 - ss(0.78, 1.0));
      p.spine[0] = -0.25 * up + 0.6 * down; p.hips[0] = 0.15 * down;
      p.shoulderR[0] = -3.0 * up - 1.0 * down; p.shoulderL[0] = -2.7 * up - 0.9 * down;
      p.shoulderR[2] = -0.15 * up; p.shoulderL[2] = -0.4 * (up + down);
      p.elbowR[0] = -0.5 * up; p.elbowL[0] = -0.6 * up - 0.2 * down;
      p.handR[0] = 0.6 * down;
      p.thighL[0] = -0.45 * down; p.kneeL[0] = 0.55 * down; p.kneeR[0] = 0.3 * down;
      p.head[0] = -0.3 * up + 0.25 * down; p.y = -0.08 * down;
      break;
    }
    case 'cast': {
      const back = ss(0.0, 0.4) * (1 - ss(0.4, 0.55));
      const fw = ss(0.45, 0.6) * (1 - ss(0.85, 1.0));
      p.shoulderR[0] = -2.3 * back - 1.0 * fw; p.elbowR[0] = -0.7 * back - 0.2 * fw;
      p.spine[0] = -0.15 * back + 0.25 * fw; p.spine[1] = 0.2 * back;
      p.shoulderL[0] = -0.4; p.elbowL[0] = -0.8;
      break;
    }
    case 'talk': {
      const on = ss(0, 0.15) * (1 - ss(0.85, 1));
      const w = Math.sin(k * Math.PI * 5) * on;
      p.shoulderR[0] = -0.55 * on - 0.25 * w; p.elbowR[0] = -1.1 * on; p.handR[2] = 0.35 * w;
      p.head[1] = 0.1 * w; p.head[0] = -0.05 * on;
      break;
    }
    case 'thrust': {
      const back = ss(0.0, 0.35) * (1 - ss(0.35, 0.45));
      const jab = ss(0.38, 0.5) * (1 - ss(0.65, 1.0));
      p.spine[1] = 0.45 * back - 0.25 * jab; p.spine[0] = 0.25 * jab;
      p.shoulderR[0] = -0.6 * back - 1.55 * jab; p.elbowR[0] = -1.7 * back - 0.1 * jab; p.handR[0] = -0.6 * jab - 0.2;
      p.shoulderL[0] = -1.0 * back - 1.2 * jab; p.elbowL[0] = -1.0 + 0.6 * jab; p.shoulderL[2] = -0.3;
      p.thighL[0] = -0.55 * jab; p.kneeL[0] = 0.6 * jab; p.thighR[0] = 0.25 * jab;
      break;
    }
    case 'gather': {
      const d = ss(0.0, 0.35) * (1 - ss(0.6, 1.0));
      p.spine[0] = 0.4 * d; p.head[0] = -0.1 * d;
      p.shoulderR[0] = -1.3 * d; p.elbowR[0] = -0.3 * d; p.shoulderL[0] = -0.9 * d; p.elbowL[0] = -0.8 * d;
      p.thighL[0] = -0.3 * d; p.kneeL[0] = 0.5 * d; p.y = -0.08 * d;
      break;
    }
    case 'open': {
      const d = ss(0.0, 0.35) * (1 - ss(0.8, 1.0));
      const lift = ss(0.45, 0.65);
      p.spine[0] = 0.45 * d - 0.25 * lift * d; p.hips[0] = 0.15 * d;
      p.thighL[0] = -1.2 * d; p.kneeL[0] = 1.6 * d; p.thighR[0] = -0.5 * d; p.kneeR[0] = 1.8 * d; p.footR[0] = 0.5 * d;
      p.shoulderR[0] = (-1.0 - 0.9 * lift) * d; p.shoulderL[0] = (-1.0 - 0.9 * lift) * d; p.elbowR[0] = -0.3 * d; p.elbowL[0] = -0.3 * d;
      p.y = -0.38 * d;
      break;
    }
    case 'cheer': {
      const d = ss(0.0, 0.2) * (1 - ss(0.75, 1.0));
      const w = Math.sin(k * 26) * 0.25;
      p.shoulderR[0] = -2.8 * d; p.shoulderR[2] = (-0.3 + w) * d; p.elbowR[0] = -0.2 * d;
      p.shoulderL[0] = -0.3 * d; p.head[0] = -0.2 * d; p.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.08 * d;
      break;
    }
    case 'hurt': {
      const h = Math.sin(k * Math.PI);
      p.spine[0] = -0.3 * h; p.head[0] = -0.3 * h; p.shoulderL[2] = 0.4 * h; p.shoulderR[2] = -0.4 * h;
      break;
    }
    default: break;
  }
}

export class Animator {
  constructor(J) {
    this.J = J;
    this.pose = newPose();
    this.tmp = newPose();
    this.act = newPose();
    this.phase = 0;
    this.time = 0;
    this.speedW = 0;   // smoothed speed 0..1 (walk) .. 2 (run)
    this.airW = 0;
    this.action = null; // {name, t, dur, hitDone}
    this.full = null;   // {name, t}
    this.fullW = 0;
    this.prevFull = newPose();
    this.lookYaw = 0;
    this.swimW = 0;
    this.landT = 0;
    this.wasAir = false;
  }

  play(name) {
    const def = ACTIONS[name];
    if (!def) return null;
    this.action = { name, t: 0, dur: def.dur, hit: def.hit, hitDone: false, lock: def.lock };
    return this.action;
  }
  get busy() { return !!(this.action && this.action.lock); }
  setFull(name) {
    if (this.full && this.full.name === name) return;
    copyPose(this.prevFull, this.pose);
    this.full = name ? { name, t: 0 } : null;
  }

  // Returns true on the frame the current action reaches its hit time.
  update(dt, { speed = 0, grounded = true, wading = false, swimming = false }) {
    this.time += dt;
    this.swimW += ((swimming ? 1 : 0) - this.swimW) * (1 - Math.exp(-6 * dt));
    if (swimming) grounded = true;
    if (this.wasAir && grounded && !swimming) this.landT = 0.22;
    this.wasAir = !grounded;
    if (this.landT > 0) this.landT -= dt;
    const target = clamp(speed / 3.2, 0, 2);
    this.speedW += (target - this.speedW) * (1 - Math.exp(-10 * dt));
    this.airW += ((grounded ? 0 : 1) - this.airW) * (1 - Math.exp(-12 * dt));
    const stride = this.speedW > 1 ? 1.25 : 1.6;
    this.phase += dt * Math.max(speed, 0) * (Math.PI * 2) / (stride * (wading ? 1.15 : 1));

    const p = this.tmp;
    fill(p, STAND);
    const t = this.time;
    // idle
    const idleW = 1 - clamp(this.speedW, 0, 1);
    const walkW = clamp(this.speedW, 0, 1) * (1 - clamp(this.speedW - 1, 0, 1));
    const runW = clamp(this.speedW - 1, 0, 1);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const breathe = Math.sin(t * 1.8);
    // idle
    p.spine[0] += idleW * (0.02 * breathe);
    p.shoulderL[2] += idleW * (0.09 + 0.015 * breathe); p.shoulderR[2] -= idleW * (0.09 + 0.015 * breathe);
    p.elbowL[0] += idleW * -0.12; p.elbowR[0] += idleW * -0.12;
    p.head[1] += idleW * Math.sin(t * 0.35) * 0.18;
    p.y += idleW * 0.006 * breathe;
    // walk
    if (walkW > 0) {
      p.thighL[0] += walkW * -s * 0.55; p.thighR[0] += walkW * s * 0.55;
      p.kneeL[0] += walkW * Math.max(0, c) * 0.9 + walkW * 0.08; p.kneeR[0] += walkW * Math.max(0, -c) * 0.9 + walkW * 0.08;
      p.footL[0] += walkW * s * 0.25; p.footR[0] += walkW * -s * 0.25;
      p.shoulderL[0] += walkW * s * 0.5; p.shoulderR[0] += walkW * -s * 0.5;
      p.shoulderL[2] += walkW * 0.06; p.shoulderR[2] -= walkW * 0.06;
      p.elbowL[0] += walkW * (-0.25 - Math.max(0, -s) * 0.3); p.elbowR[0] += walkW * (-0.25 - Math.max(0, s) * 0.3);
      p.spine[1] += walkW * s * 0.08; p.spine[0] += walkW * 0.04;
      p.y += walkW * (Math.abs(c) * 0.035 - 0.02);
    }
    if (runW > 0) {
      p.thighL[0] += runW * (-s * 0.95 - 0.15); p.thighR[0] += runW * (s * 0.95 - 0.15);
      p.kneeL[0] += runW * (Math.max(0, c) * 1.5 + 0.25); p.kneeR[0] += runW * (Math.max(0, -c) * 1.5 + 0.25);
      p.footL[0] += runW * s * 0.3; p.footR[0] += runW * -s * 0.3;
      p.shoulderL[0] += runW * s * 0.85; p.shoulderR[0] += runW * -s * 0.85;
      p.elbowL[0] += runW * -1.35; p.elbowR[0] += runW * -1.35;
      p.shoulderL[2] += runW * 0.1; p.shoulderR[2] -= runW * 0.1;
      p.spine[0] += runW * 0.22; p.spine[1] += runW * s * 0.12; p.head[0] += runW * -0.12;
      p.y += runW * (Math.abs(c) * 0.07 - 0.05);
    }
    // airborne
    if (this.airW > 0.01) {
      const a = this.airW;
      p.thighL[0] = lerp(p.thighL[0], -0.7, a); p.kneeL[0] = lerp(p.kneeL[0], 1.1, a);
      p.thighR[0] = lerp(p.thighR[0], -0.15, a); p.kneeR[0] = lerp(p.kneeR[0], 0.5, a);
      p.shoulderL[2] = lerp(p.shoulderL[2], 0.6, a); p.shoulderR[2] = lerp(p.shoulderR[2], -0.6, a);
      p.shoulderL[0] = lerp(p.shoulderL[0], -0.4, a); p.shoulderR[0] = lerp(p.shoulderR[0], -0.4, a);
    }
    p.head[1] += this.lookYaw;
    // landing squash
    if (this.landT > 0) {
      const q = Math.sin((1 - this.landT / 0.22) * Math.PI);
      p.y -= 0.09 * q; p.thighL[0] -= 0.35 * q; p.thighR[0] -= 0.35 * q; p.kneeL[0] += 0.6 * q; p.kneeR[0] += 0.6 * q; p.spine[0] += 0.12 * q;
    }
    // swimming: front crawl when moving, treading water when still
    if (this.swimW > 0.01) {
      const w = this.swimW, mv = clamp(speed / 1.6, 0, 1);
      const sp2 = this.time * (mv > 0.2 ? 5.2 : 3.2);
      const sw = newPoseCache;
      fill(sw, STAND);
      const s1 = Math.sin(sp2), c1 = Math.cos(sp2);
      // crawl
      sw.hips[0] = 1.28 * mv + 0.12 * (1 - mv);
      sw.head[0] = -1.0 * mv + 0.1 * (1 - mv); sw.head[1] = 0.25 * s1 * mv;
      sw.spine[1] = 0.18 * s1 * mv;
      sw.shoulderL[0] = (-1.55 + 1.55 * s1) * mv + (-0.5 + 0.25 * s1) * (1 - mv);
      sw.shoulderR[0] = (-1.55 - 1.55 * s1) * mv + (-0.5 - 0.25 * s1) * (1 - mv);
      sw.shoulderL[2] = 0.25 * mv + (0.9 + 0.2 * c1) * (1 - mv);
      sw.shoulderR[2] = -0.25 * mv - (0.9 + 0.2 * c1) * (1 - mv);
      sw.elbowL[0] = -0.35 - 0.3 * Math.max(0, c1); sw.elbowR[0] = -0.35 - 0.3 * Math.max(0, -c1);
      sw.thighL[0] = 0.3 * Math.sin(sp2 * 2.2) * mv + (-0.6 + 0.4 * s1) * (1 - mv);
      sw.thighR[0] = -0.3 * Math.sin(sp2 * 2.2) * mv + (-0.6 - 0.4 * s1) * (1 - mv);
      sw.kneeL[0] = 0.2 * mv + (0.9 + 0.4 * c1) * (1 - mv); sw.kneeR[0] = 0.2 * mv + (0.9 - 0.4 * c1) * (1 - mv);
      sw.footL[0] = 0.6 * mv; sw.footR[0] = 0.6 * mv;
      blendInto(p, sw, w);
    }

    // action overlay
    let hitNow = false;
    if (this.action) {
      const A = this.action;
      A.t += dt;
      const k = clamp(A.t / A.dur, 0, 1);
      fill(this.act, STAND);
      actionPose(this.act, A.name, k);
      // actions add on top of locomotion for the upper body; lower body only for full-lock actions when idle
      const env = smoothstep(0, 0.08, A.t) * (1 - smoothstep(A.dur - 0.08, A.dur, A.t));
      for (const j of JOINTS) {
        const upper = UPPER.has(j);
        const w = upper ? env : env * (1 - clamp(this.speedW, 0, 1));
        p[j][0] += this.act[j][0] * w; p[j][1] += this.act[j][1] * w; p[j][2] += this.act[j][2] * w;
      }
      p.y += this.act.y * env * (1 - clamp(this.speedW, 0, 1));
      if (!A.hitDone && A.t >= A.dur * A.hit) { A.hitDone = true; hitNow = true; }
      if (A.t >= A.dur) this.action = null;
    }

    // full body override (cross-faded in)
    if (this.full) {
      const F = this.full;
      F.t += dt;
      const fp = this.act;
      if (F.name === 'wake') sampleSeq(fp, WAKE_SEQ, F.t);
      else if (F.name === 'lie') fill(fp, LIE);
      else if (F.name === 'sleep') { fill(fp, SLEEP); fp.spine[0] += 0.03 * Math.sin(t * 1.2); }
      else if (F.name === 'dead') fill(fp, DEAD);
      else if (F.name === 'sit') { fill(fp, SIT); fp.y = -0.5; fp.spine[0] += 0.02 * Math.sin(t * 1.5); }
      const w = F.name === 'wake' || F.name === 'lie' ? 1 : smoothstep(0, F.name === 'sit' ? 0.3 : 0.6, F.t);
      copyPose(this.pose, p);
      blendInto(this.pose, fp, w);
      if (F.name === 'wake' && F.t >= WAKE_DURATION) this.full = null;
    } else {
      copyPose(this.pose, p);
    }
    this.apply();
    return hitNow;
  }

  apply() {
    const P = this.pose, J = this.J;
    for (const j of JOINTS) { const g = J[j]; if (!g) continue; g.rotation.set(P[j][0], P[j][1], P[j][2]); }
    J.hips.position.y = 0.92 + P.y;
  }
}
