// Origami forms built from paper panels (quads). Pip's forms all use exactly SHEET_PANELS panels,
// so a transformation can unfold one form into a flat sheet and refold the same panels into another.
// A form function returns [{q:[p0,p1,p2,p3], c:[r,g,b]}...] in local space (feet at origin, facing +z).
import { rotX, rotY, rotZ, add, scale, mix } from '../core/math.js';
import { hex } from '../world/colours.js';

export const SHEET_PANELS = 48;
const CREAM = hex('#f4ecd8'), CREAM2 = hex('#e9dfc6'), INK = hex('#2a2630'), RED = hex('#c8352e'), RED2 = hex('#a52a24');

// ---- part helpers: quads of a box around a pivot, rotated by a bone (rx, ry, rz) then offset ----
function xf(p, bone) { let q = p; if (bone.rz) q = rotZ(q, bone.rz); if (bone.rx) q = rotX(q, bone.rx); if (bone.ry) q = rotY(q, bone.ry); return add(q, bone.at); }
function box(out, bone, c, size, off = [0, 0, 0], col, faces = 6, shadeSides = true) {
  const [hx, hy, hz] = size.map((s) => s / 2);
  const v = (x, y, z) => xf([x + off[0], y + off[1], z + off[2]], bone);
  const P = [v(-hx, -hy, -hz), v(hx, -hy, -hz), v(hx, hy, -hz), v(-hx, hy, -hz), v(-hx, -hy, hz), v(hx, -hy, hz), v(hx, hy, hz), v(-hx, hy, hz)];
  const d = (k) => (shadeSides ? col.map((x) => x * k) : col);
  const quads = [[P[4], P[5], P[6], P[7], col], [P[1], P[0], P[3], P[2], d(0.88)], [P[5], P[1], P[2], P[6], d(0.93)], [P[0], P[4], P[7], P[3], d(0.93)], [P[7], P[6], P[2], P[3], d(1.04)], [P[0], P[1], P[5], P[4], d(0.8)]];
  for (let i = 0; i < faces; i++) out.push({ q: quads[i].slice(0, 4), c: quads[i][4] });
}
function panel(out, bone, a, b, c2, d, col) { out.push({ q: [xf(a, bone), xf(b, bone), xf(c2, bone), xf(d, bone)], c: col }); }
function pad(out, n = SHEET_PANELS, at = [0, 1, 0]) {
  // Hidden panels folded flat inside the body, so every form has the same panel count.
  while (out.length < n) out.push({ q: [at, at, at, at], c: CREAM });
  if (out.length > n) out.length = n;
  return out;
}

// ---- Pip and paper humans ----
const BODY = { slim: [0.8, 1, 0.9], round: [1.2, 0.95, 1.1], tall: [0.9, 1.18, 0.9], stout: [1.15, 0.9, 1.1], small: [0.85, 0.82, 0.85], pip: [1, 1, 1] };
export function human(anim = {}, look = null) {
  const L = look || { body: 'pip', col: CREAM, acc: RED, hair: 'pip', face: 'pip' };
  const [bw, bh, bd] = BODY[L.body] || BODY.pip;
  const col = L.col || (L.colour ? hex(L.colour) : CREAM), acc = L.acc || (L.accent ? hex(L.accent) : RED);
  const t = anim.t || 0, sp = anim.speed || 0, ph = anim.phase || 0, air = anim.air || 0, wave = anim.wave || 0;
  const swing = Math.sin(ph) * Math.min(1, sp) * 0.9, bob = Math.abs(Math.sin(ph)) * 0.06 * Math.min(1, sp) + Math.sin(t * 2) * 0.015;
  const squash = anim.squash || 0;
  const out = [];
  const hipY = 0.9 * bh - squash * 0.15, torsoH = 0.75 * bh;
  const root = { at: [0, bob, 0], ry: 0 };
  // Legs (4 side panels each), swing from the hip.
  for (const s of [-1, 1]) {
    const leg = { at: [s * 0.17 * bw, hipY + bob, 0], rx: air ? -0.5 * s * 0.4 - 0.3 : swing * s };
    box(out, leg, null, [0.2 * bw, 0.9 * bh, 0.24 * bd], [0, -0.45 * bh, 0], mix(col, CREAM2, 0.5), 4);
  }
  // Torso: a folded tunic (6 faces) with a scarf.
  const torso = { at: [0, hipY + bob, 0], rx: sp > 1.2 ? 0.12 : 0.02 };
  box(out, torso, null, [0.55 * bw, torsoH, 0.36 * bd], [0, torsoH / 2, 0], col, 6);
  box(out, torso, null, [0.6 * bw, 0.13, 0.42 * bd], [0, torsoH - 0.06, 0], acc, 4); // scarf
  panel(out, torso, [0.12, torsoH - 0.1, 0.21 * bd], [0.26, torsoH - 0.5, 0.26 * bd], [0.18, torsoH - 0.52, 0.27 * bd], [0.04, torsoH - 0.12, 0.22 * bd], acc.map((x) => x * 0.85)); // scarf tail
  // Arms: swing opposite to legs; raise in the air; wave when greeting.
  for (const s of [-1, 1]) {
    const raise = air ? 2.3 : 0;
    const arm = { at: [s * 0.36 * bw, hipY + torsoH - 0.08 + bob, 0], rx: air ? 0 : -swing * s * 0.8, rz: s * (0.12 + raise * 0.3) + (s > 0 && wave ? 2.4 + Math.sin(t * 12) * 0.4 : 0) };
    box(out, arm, null, [0.15, 0.72 * bh, 0.17], [0, -0.36 * bh, 0], mix(col, CREAM2, 0.3), 4);
  }
  // Head: a folded box with a paper face on the front.
  const headY = hipY + torsoH + 0.3 + bob;
  const head = { at: [0, headY, 0], ry: anim.look || 0, rx: Math.sin(t * 1.3) * 0.03 };
  box(out, head, null, [0.5, 0.5, 0.46], [0, 0, 0], col, 6);
  const blink = (Math.sin(t * 0.9) > 0.985 || anim.blink) ? 0.15 : 1;
  for (const s of [-1, 1]) panel(out, head, [s * 0.12 - 0.04, 0.02 - 0.05 * blink, 0.235], [s * 0.12 + 0.04, 0.02 - 0.05 * blink, 0.235], [s * 0.12 + 0.04, 0.02 + 0.05 * blink, 0.235], [s * 0.12 - 0.04, 0.02 + 0.05 * blink, 0.235], INK);
  const smile = anim.happy ? 0.05 : 0.02;
  panel(out, head, [-0.08, -0.12, 0.236], [0.08, -0.12, 0.236], [0.06, -0.12 + smile, 0.236], [-0.06, -0.12 + smile, 0.236], INK.map((x) => x + 0.25));
  // Hair / hats / glasses (NPCs vary; Pip has a folded crest).
  const hc = L.hairCol || mix(acc, INK, 0.4);
  switch (L.hair) {
    case 'pip': panel(out, head, [-0.05, 0.25, 0.1], [0.05, 0.25, 0.1], [0.0, 0.48, -0.05], [0, 0.48, -0.05], RED); panel(out, head, [-0.25, 0.25, 0.23], [0.25, 0.25, 0.23], [0.2, 0.32, 0.0], [-0.2, 0.32, 0.0], CREAM2); break;
    case 'bun': box(out, head, null, [0.22, 0.2, 0.22], [0, 0.32, -0.1], hc, 5); break;
    case 'cap': box(out, head, null, [0.54, 0.12, 0.5], [0, 0.28, 0], hc, 5); panel(out, head, [-0.2, 0.24, 0.25], [0.2, 0.24, 0.25], [0.2, 0.24, 0.45], [-0.2, 0.24, 0.45], hc); break;
    case 'tophat': box(out, head, null, [0.36, 0.42, 0.36], [0, 0.46, 0], INK, 5); box(out, head, null, [0.6, 0.04, 0.6], [0, 0.26, 0], INK, 5); break;
    case 'braid': box(out, head, null, [0.52, 0.12, 0.48], [0, 0.28, -0.02], hc, 5); box(out, head, null, [0.1, 0.5, 0.1], [0.2, -0.2, -0.22], hc, 4); break;
    case 'spiky': for (let i = 0; i < 4; i++) panel(out, head, [-0.24 + i * 0.13, 0.25, 0], [-0.13 + i * 0.13, 0.25, 0], [-0.18 + i * 0.13, 0.5, -0.05], [-0.19 + i * 0.13, 0.5, -0.05], hc); break;
    case 'long': box(out, head, null, [0.56, 0.6, 0.2], [0, -0.05, -0.2], hc, 5); box(out, head, null, [0.54, 0.1, 0.5], [0, 0.28, 0], hc, 5); break;
    case 'beard': box(out, head, null, [0.44, 0.22, 0.1], [0, -0.2, 0.25], hex('#e8e8e8'), 5); box(out, head, null, [0.52, 0.1, 0.48], [0, 0.28, 0], hex('#d8d8d8'), 5); break;
    default: break;
  }
  if (L.face === 'glasses') { for (const s of [-1, 1]) { panel(out, head, [s * 0.12 - 0.08, -0.06, 0.24], [s * 0.12 + 0.08, -0.06, 0.24], [s * 0.12 + 0.08, 0.1, 0.24], [s * 0.12 - 0.08, 0.1, 0.24], INK.map((x) => x + 0.5)); } }
  return out.map((p) => ({ q: p.q.map((v) => xf(v, root)), c: p.c }));
}
export function pipHuman(anim) { return pad(human(anim, null)); }

// ---- Crane: diamond body, long neck and tail, two wings that flap or spread to glide ----
export function crane(anim = {}) {
  const t = anim.t || 0, glide = anim.glide ? 1 : 0, sp = anim.speed || 0;
  const flap = glide ? Math.sin(t * 2) * 0.1 : Math.sin(t * (sp > 0.5 ? 9 : 3)) * (anim.air ? 0.8 : 0.25);
  const out = []; const B = { at: [0, 0.9 + (anim.air ? 0 : Math.abs(Math.sin(anim.phase || 0)) * 0.05), 0] };
  const C = CREAM, D = CREAM2;
  // Body: two folded diamond halves.
  panel(out, B, [0, 0.35, 0], [0.35, 0, 0], [0, -0.25, -0.1], [-0.35, 0, 0], C);
  panel(out, B, [0, 0.35, 0], [-0.35, 0, 0], [0, -0.25, 0.1], [0.35, 0, 0], D);
  panel(out, B, [0, 0.35, 0], [0, 0, 0.7], [0.35, 0, 0], [0.18, 0.2, 0.3], C);
  panel(out, B, [0, 0.35, 0], [-0.18, 0.2, 0.3], [-0.35, 0, 0], [0, 0, 0.7], D);
  panel(out, B, [0, 0.35, 0], [0.35, 0, 0], [0, 0, -0.7], [0.18, 0.2, -0.3], D);
  panel(out, B, [0, 0.35, 0], [0, 0, -0.7], [-0.35, 0, 0], [-0.18, 0.2, -0.3], C);
  // Wings: three panels each, hinged at the body.
  for (const s of [-1, 1]) {
    const W = { at: [s * 0.1, 1.15, 0], rz: s * (glide ? -0.1 : flap) };
    for (let k = 0; k < 3; k++) {
      const x0 = s * (0.05 + k * 0.6), x1 = s * (0.05 + (k + 1) * 0.6);
      const zf = 0.35 - k * 0.12, zb = -0.3 + k * 0.05;
      panel(out, W, [x0, 0, zf], [x1, -0.04 * k, zf - 0.12], [x1, -0.04 * k, zb + 0.1], [x0, 0, zb], k % 2 ? D : C);
      panel(out, W, [x0, -0.02, zb], [x1, -0.06 * k, zb + 0.1], [x1, -0.06 * k, zf - 0.12], [x0, -0.02, zf], D);
    }
  }
  // Neck and head (with the red thread tip), and tail.
  const N = { at: [0, 1.1, 0.55], rx: -0.9 + Math.sin(t * 1.5) * 0.05 };
  panel(out, N, [-0.06, 0, 0], [0.06, 0, 0], [0.03, 0.9, 0.05], [-0.03, 0.9, 0.05], C);
  panel(out, N, [0.06, 0, 0], [-0.06, 0, 0], [-0.03, 0.9, -0.03], [0.03, 0.9, -0.03], D);
  panel(out, { at: [0, 1.85, 1.15], rx: 0.6 }, [-0.04, 0, 0], [0.04, 0, 0], [0, 0.05, 0.3], [0, 0.05, 0.3], RED);
  const T = { at: [0, 1.1, -0.55], rx: 0.9 };
  panel(out, T, [-0.06, 0, 0], [0.06, 0, 0], [0.02, 0.8, -0.05], [-0.02, 0.8, -0.05], D);
  panel(out, T, [0.06, 0, 0], [-0.06, 0, 0], [-0.02, 0.8, 0.03], [0.02, 0.8, 0.03], C);
  // Eyes (ink dots on the head).
  for (const s of [-1, 1]) panel(out, { at: [s * 0.03, 1.9, 1.25] }, [0, 0, 0], [0, 0.04, 0], [0, 0.04, 0.04], [0, 0, 0.04], INK);
  return pad(out, SHEET_PANELS, [0, 1.1, 0]);
}

// ---- Boat: the classic folded paper boat with Pip's crest as a flag ----
export function boat(anim = {}) {
  const t = anim.t || 0, rock = Math.sin(t * 2.1) * 0.08, out = [];
  const B = { at: [0, 0.25 + Math.sin(t * 2.6) * 0.04, 0], rz: rock };
  const C = CREAM, D = CREAM2, L = 1.4, W = 0.55, H = 0.5;
  // Hull: sloped sides, flat bottom, pointed ends.
  panel(out, B, [-W, H, -L * 0.7], [-W, H, L * 0.7], [-W * 0.5, 0, L * 0.5], [-W * 0.5, 0, -L * 0.5], C);
  panel(out, B, [W, H, L * 0.7], [W, H, -L * 0.7], [W * 0.5, 0, -L * 0.5], [W * 0.5, 0, L * 0.5], C);
  panel(out, B, [-W * 0.5, 0, -L * 0.5], [-W * 0.5, 0, L * 0.5], [W * 0.5, 0, L * 0.5], [W * 0.5, 0, -L * 0.5], D);
  panel(out, B, [-W, H, L * 0.7], [0, H * 1.3, L * 1.2], [W * 0.5, 0, L * 0.5], [-W * 0.5, 0, L * 0.5], D);
  panel(out, B, [W, H, L * 0.7], [0, H * 1.3, L * 1.2], [-W * 0.5, 0, L * 0.5], [W * 0.5, 0, L * 0.5], C);
  panel(out, B, [-W, H, -L * 0.7], [0, H * 1.3, -L * 1.2], [W * 0.5, 0, -L * 0.5], [-W * 0.5, 0, -L * 0.5], D);
  panel(out, B, [W, H, -L * 0.7], [0, H * 1.3, -L * 1.2], [-W * 0.5, 0, -L * 0.5], [W * 0.5, 0, -L * 0.5], C);
  // The folded "hat" sail in the middle.
  panel(out, B, [0, H, -0.6], [0, H, 0.6], [0, H + 1.2, 0.1], [0, H + 1.2, -0.1], C);
  panel(out, B, [0, H, 0.6], [0, H, -0.6], [0.02, H + 1.2, -0.1], [0.02, H + 1.2, 0.1], D);
  panel(out, B, [0, H + 1.15, 0], [0, H + 1.15, 0.05], [0, H + 1.5, 0.35 + Math.sin(t * 6) * 0.05], [0, H + 1.45, 0.3], RED);
  for (const s of [-1, 1]) panel(out, B, [s * W * 0.98, H * 0.65, 0.9], [s * W * 0.98, H * 0.65, 1.0], [s * W * 0.98, H * 0.75, 1.0], [s * W * 0.98, H * 0.75, 0.9], INK);
  return pad(out, SHEET_PANELS, [0, 0.4, 0]);
}

// ---- Frog: a jumping frog with spring-loaded back legs ----
export function frog(anim = {}) {
  const t = anim.t || 0, charge = anim.charge || 0, air = anim.air ? 1 : 0, out = [];
  const B = { at: [0, 0.45 - charge * 0.2 + Math.sin(t * 3) * 0.01, 0], rx: air ? -0.35 : -0.1 + charge * 0.15 };
  const G1 = mix(CREAM, hex('#9ccf6a'), 0.15), G2 = mix(CREAM2, hex('#9ccf6a'), 0.15);
  box(out, B, null, [0.9, 0.45, 1.1], [0, 0.1, 0], G1, 6);
  box(out, B, null, [0.7, 0.35, 0.5], [0, 0.25, 0.65], G2, 5);
  for (const s of [-1, 1]) {
    box(out, B, null, [0.16, 0.16, 0.16], [s * 0.22, 0.5, 0.78], CREAM, 5);
    panel(out, B, [s * 0.22 - 0.05, 0.5, 0.87], [s * 0.22 + 0.05, 0.5, 0.87], [s * 0.22 + 0.05, 0.56, 0.87], [s * 0.22 - 0.05, 0.56, 0.87], INK);
    const BL = { at: [s * 0.45, 0.4 - charge * 0.2, -0.4], rx: air ? 1.2 : -0.6 - charge * 0.5, rz: s * 0.4 };
    box(out, BL, null, [0.22, 0.7, 0.24], [0, -0.3, 0.1], G2, 4);
    const FL = { at: [s * 0.35, 0.3, 0.45], rx: air ? -0.8 : 0.2 };
    box(out, FL, null, [0.14, 0.45, 0.14], [0, -0.2, 0], G1, 2);
  }
  return pad(out, SHEET_PANELS, [0, 0.5, 0]);
}

// The unfolded sheet: an 8x6 grid of panels standing in front of the player.
export function flatSheet(anim = {}) {
  const out = [], cols = 8, rows = 6, w = 2.4, h = 1.8, t = anim.t || 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x0 = -w / 2 + (i / cols) * w, x1 = x0 + w / cols, y0 = 0.4 + (j / rows) * h, y1 = y0 + h / rows;
    const z = Math.sin(t * 3 + i * 0.7 + j * 0.5) * 0.04;
    out.push({ q: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], c: (i + j) % 2 ? CREAM : CREAM2 });
  }
  return out;
}

export const FORM_BUILDERS = { human: pipHuman, crane, boat, frog, sheet: flatSheet };
export function formBuilder(id) { return FORM_BUILDERS[id] || flatSheet; }
