// Paper animals: folded forms plus simple behaviours (wander, hop, flee, fly, swim).
import { hex } from '../world/colours.js';
import { mix } from '../core/math.js';

const INK = hex('#2a2630');
const P = (out, a, b, c, d, col) => out.push({ q: [a, b, c, d], c: col });
const tri = (out, a, b, c, col) => out.push({ q: [a, b, c, c], c: col });

const COLOURS = { rabbit: '#f2efe6', bird: '#7ab0e0', butterfly: '#f09040', fish: '#f08a50', frog: '#8cc860', deer: '#c8945a', cat: '#e8a860', dragon: '#c8352e' };
export function animalForm(kind, t, s = {}) {
  const base = hex(s.colour || COLOURS[kind] || '#e8e0d0'), dark = mix(base, INK, 0.25), out = [];
  switch (kind) {
    case 'rabbit': {
      const hop = Math.max(0, Math.sin(t * 8)) * (s.moving ? 0.35 : 0);
      const y = hop;
      P(out, [-0.25, y + 0.1, -0.35], [0.25, y + 0.1, -0.35], [0.2, y + 0.5, 0.05], [-0.2, y + 0.5, 0.05], base);
      P(out, [-0.25, y + 0.1, -0.35], [-0.2, y + 0.5, 0.05], [-0.2, y + 0.15, 0.3], [-0.25, y + 0.05, -0.1], dark);
      P(out, [0.25, y + 0.1, -0.35], [0.25, y + 0.05, -0.1], [0.2, y + 0.15, 0.3], [0.2, y + 0.5, 0.05], dark);
      P(out, [-0.15, y + 0.45, 0.1], [0.15, y + 0.45, 0.1], [0.12, y + 0.65, 0.35], [-0.12, y + 0.65, 0.35], base);
      for (const k of [-1, 1]) { P(out, [k * 0.06, y + 0.62, 0.15], [k * 0.14, y + 0.62, 0.15], [k * 0.16, y + 1.05, 0.05], [k * 0.08, y + 1.05, 0.05], mix(base, hex('#f0b4b8'), 0.4)); tri(out, [k * 0.1, y + 0.6, 0.33], [k * 0.12, y + 0.58, 0.34], [k * 0.1, y + 0.56, 0.34], INK); }
      tri(out, [0, y + 0.25, -0.35], [-0.08, y + 0.32, -0.45], [0.08, y + 0.32, -0.45], hex('#ffffff'));
      break;
    }
    case 'bird': {
      const flap = Math.sin(t * (s.flying ? 14 : 3)) * (s.flying ? 0.9 : 0.1);
      P(out, [0, 0.3, 0.4], [0.15, 0.2, 0], [0, 0.1, -0.4], [-0.15, 0.2, 0], base);
      P(out, [0, 0.3, 0.4], [-0.15, 0.2, 0], [0, 0.35, -0.3], [0.15, 0.2, 0], dark);
      for (const k of [-1, 1]) { const tip = [k * 0.7, 0.25 + flap * 0.5, -0.05]; P(out, [k * 0.1, 0.25, 0.15], tip, [k * 0.5, 0.25 + flap * 0.4, -0.25], [k * 0.1, 0.25, -0.15], mix(base, hex('#ffffff'), 0.2)); }
      tri(out, [0, 0.3, 0.4], [0.03, 0.28, 0.55], [-0.03, 0.28, 0.55], hex('#f2c94a'));
      tri(out, [0, 0.2, -0.35], [0.12, 0.3, -0.6], [-0.12, 0.3, -0.6], dark);
      break;
    }
    case 'butterfly': {
      const f = Math.sin(t * 9) * 0.9;
      for (const k of [-1, 1]) {
        const c = k > 0 ? base : mix(base, hex('#e8607a'), 0.4);
        P(out, [0, 0, 0.15], [k * 0.6 * Math.cos(f), 0.6 * Math.abs(Math.sin(f)) + 0.1, 0.45], [k * 0.7 * Math.cos(f), 0.7 * Math.abs(Math.sin(f)), -0.05], [0, 0, -0.05], c);
        P(out, [0, 0, -0.05], [k * 0.45 * Math.cos(f), 0.45 * Math.abs(Math.sin(f)), -0.1], [k * 0.4 * Math.cos(f), 0.4 * Math.abs(Math.sin(f)), -0.45], [0, 0, -0.25], mix(c, INK, 0.15));
      }
      P(out, [-0.03, 0, 0.2], [0.03, 0, 0.2], [0.03, 0, -0.3], [-0.03, 0, -0.3], INK);
      break;
    }
    case 'fish': {
      const w = Math.sin(t * 6) * 0.3;
      P(out, [0, 0.15, 0.4], [0, 0.3, 0], [0, 0.15, -0.3], [0, 0, 0], base);
      P(out, [0.02, 0.15, 0.4], [0.02, 0, 0], [0.02, 0.15, -0.3], [0.02, 0.3, 0], dark);
      P(out, [0, 0.15, -0.3], [w, 0.35, -0.6], [w, 0.15, -0.5], [w, -0.05, -0.6], mix(base, hex('#ffffff'), 0.3));
      tri(out, [0.03, 0.2, 0.3], [0.03, 0.22, 0.27], [0.03, 0.18, 0.27], INK);
      break;
    }
    case 'frog': {
      const j = Math.max(0, Math.sin(t * 4)) * (s.moving ? 0.3 : 0);
      P(out, [-0.25, j + 0.05, -0.25], [0.25, j + 0.05, -0.25], [0.2, j + 0.3, 0.2], [-0.2, j + 0.3, 0.2], base);
      P(out, [-0.25, j + 0.05, -0.25], [-0.2, j + 0.3, 0.2], [-0.25, j, 0.25], [-0.3, j, -0.2], dark);
      P(out, [0.25, j + 0.05, -0.25], [0.3, j, -0.2], [0.25, j, 0.25], [0.2, j + 0.3, 0.2], dark);
      for (const k of [-1, 1]) tri(out, [k * 0.1, j + 0.3, 0.15], [k * 0.18, j + 0.4, 0.15], [k * 0.14, j + 0.32, 0.22], INK);
      break;
    }
    case 'deer': case 'cat': default: {
      const big = kind === 'deer' ? 1.6 : kind === 'dragon' ? 2.4 : 0.8, g = Math.sin(t * 8) * (s.moving ? 0.35 : 0);
      const S = (v) => [v[0] * big, v[1] * big, v[2] * big];
      P(out, S([-0.25, 0.55, -0.5]), S([0.25, 0.55, -0.5]), S([0.25, 0.6, 0.45]), S([-0.25, 0.6, 0.45]), base);
      P(out, S([-0.25, 0.55, -0.5]), S([-0.25, 0.6, 0.45]), S([-0.2, 0.3, 0.4]), S([-0.2, 0.3, -0.45]), dark);
      P(out, S([0.25, 0.55, -0.5]), S([0.2, 0.3, -0.45]), S([0.2, 0.3, 0.4]), S([0.25, 0.6, 0.45]), dark);
      for (const [lx, lz, ph] of [[-0.18, 0.35, 0], [0.18, 0.35, Math.PI], [-0.18, -0.4, Math.PI], [0.18, -0.4, 0]]) {
        const sw = Math.sin(t * 8 + ph) * g * 0.4;
        P(out, S([lx - 0.04, 0.35, lz]), S([lx + 0.04, 0.35, lz]), S([lx + 0.04, 0, lz + sw]), S([lx - 0.04, 0, lz + sw]), dark);
      }
      P(out, S([-0.12, 0.6, 0.4]), S([0.12, 0.6, 0.4]), S([0.1, 0.95, 0.6]), S([-0.1, 0.95, 0.6]), base);
      P(out, S([-0.1, 0.95, 0.6]), S([0.1, 0.95, 0.6]), S([0.06, 0.85, 0.85]), S([-0.06, 0.85, 0.85]), mix(base, hex('#ffffff'), 0.15));
      for (const k of [-1, 1]) {
        tri(out, S([k * 0.06, 0.93, 0.75]), S([k * 0.09, 0.95, 0.74]), S([k * 0.07, 0.9, 0.76]), INK);
        if (kind === 'deer') tri(out, S([k * 0.05, 0.98, 0.6]), S([k * 0.2, 1.4, 0.5]), S([k * 0.1, 1.0, 0.58]), hex('#a07850'));
        else tri(out, S([k * 0.04, 0.95, 0.6]), S([k * 0.12, 1.12, 0.58]), S([k * 0.1, 0.95, 0.62]), dark);
      }
      tri(out, S([0, 0.6, -0.48]), S([0.04, 0.85, -0.75]), S([-0.04, 0.85, -0.75]), dark);
      break;
    }
  }
  return out;
}

// Behaviour: each animal wanders near home, rabbits flee from Pip, birds fly up when approached.
export function stepAnimal(a, dt, playerPos, world) {
  a.t = (a.t || a.seed * 10) + dt;
  a.timer = (a.timer ?? a.seed * 3) - dt;
  const dx = a.pos[0] - playerPos[0], dz = a.pos[2] - playerPos[2], d = Math.hypot(dx, dz);
  const flier = a.kind === 'bird' || a.kind === 'butterfly';
  if (a.timer <= 0) { a.timer = 1.5 + Math.random() * 3; const ang = Math.random() * 6.28, r = Math.random() * 8; a.goal = [a.home[0] + Math.cos(ang) * r, a.home[1] + Math.sin(ang) * r]; }
  let speed = a.kind === 'deer' ? 3 : a.kind === 'butterfly' ? 1.6 : 1.8;
  if ((a.kind === 'rabbit' || a.kind === 'deer' || a.kind === 'bird') && d < 6) { a.goal = [a.pos[0] + dx / d * 6, a.pos[2] + dz / d * 6]; speed *= 2.4; if (a.kind === 'bird') a.flying = 2.5; }
  const g = a.goal || [a.pos[0], a.pos[2]]; const gx = g[0] - a.pos[0], gz = g[1] - a.pos[2], gl = Math.hypot(gx, gz);
  a.moving = gl > 0.3;
  if (a.moving) { const nx = a.pos[0] + gx / gl * speed * dt, nz = a.pos[2] + gz / gl * speed * dt; if (a.kind !== 'fish' || world.waterAt(nx, nz)) { if (a.kind === 'fish' || !world.waterAt(nx, nz)) { a.pos[0] = nx; a.pos[2] = nz; } } a.yaw = Math.atan2(gx, gz); }
  a.pos[0] = Math.max(world.bounds.minX, Math.min(world.bounds.maxX, a.pos[0])); a.pos[2] = Math.max(world.bounds.minZ, Math.min(world.bounds.maxZ, a.pos[2]));
  const ground = world.surfaceAt(a.pos[0], a.pos[2], 200);
  a.flying = Math.max(0, (a.flying || 0) - dt);
  if (a.kind === 'fish') a.pos[1] = world.waterLevel - 0.4 + Math.max(0, Math.sin(a.t * 0.7 + a.seed * 9)) ** 8 * 1.4; // leaps
  else if (a.kind === 'butterfly') a.pos[1] = ground + 1.5 + Math.sin(a.t * 1.3) * 0.6;
  else if (a.kind === 'bird') a.pos[1] = a.flying > 0 ? a.pos[1] + dt * 3 : Math.max(ground, a.pos[1] - dt * 4);
  else a.pos[1] = ground;
  return a;
}
