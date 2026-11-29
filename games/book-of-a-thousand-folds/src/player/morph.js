// Transformation animator: form A -> flat sheet -> form B using the same panels.
// Each panel unfolds with its own small delay and arcs outward as it turns, so the change reads as folding.
import { formBuilder, flatSheet, SHEET_PANELS } from './forms.js';
import { lerp, smooth, norm, sub } from '../core/math.js';

export const MORPH_TIME = 1.1; // seconds for the full unfold + refold
export class Morph {
  constructor(from, to, duration = MORPH_TIME) { this.from = from; this.to = to; this.t = 0; this.duration = duration; this.done = false; }
  update(dt) { this.t = Math.min(1, this.t + dt / this.duration); if (this.t >= 1) this.done = true; return this; }
  // Returns panels for this moment. animA / animB are the anim states for the two forms.
  sample(animA = {}, animB = {}) {
    const A = formBuilder(this.from)(animA), F = flatSheet(animA), Bf = formBuilder(this.to)(animB);
    const t = this.t, first = t < 0.5;
    const s = first ? t / 0.5 : (t - 0.5) / 0.5;
    const src = first ? A : F, dst = first ? F : Bf;
    const out = new Array(SHEET_PANELS);
    for (let i = 0; i < SHEET_PANELS; i++) {
      const delay = ((i * 37) % SHEET_PANELS) / SHEET_PANELS;
      const k = smooth(Math.min(1, Math.max(0, s * 1.6 - delay * 0.6)));
      const a = src[i], b = dst[i];
      const cen = a.q.reduce((acc, p) => [acc[0] + p[0] / 4, acc[1] + p[1] / 4, acc[2] + p[2] / 4], [0, 0, 0]);
      const dir = norm(sub(cen, [0, 1, 0]));
      const arc = Math.sin(Math.PI * k) * 0.35;
      const q = a.q.map((p, j) => [lerp(p[0], b.q[j][0], k) + dir[0] * arc, lerp(p[1], b.q[j][1], k) + dir[1] * arc, lerp(p[2], b.q[j][2], k) + dir[2] * arc]);
      out[i] = { q, c: [lerp(a.c[0], b.c[0], k), lerp(a.c[1], b.c[1], k), lerp(a.c[2], b.c[2], k)], k };
    }
    return out;
  }
  // 0..1: how flat the sheet is (1 at the mid-point). Used by tests and the camera.
  flatness() { return 1 - Math.abs(this.t - 0.5) * 2; }
}
