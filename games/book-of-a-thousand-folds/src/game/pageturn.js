// Page-turn director: the signature transition.
// Phases: fold-down (the world folds flat into the page) -> curl (the page lifts from its outer edge;
// in a challenge turn Pip must run to the spine ahead of the curl and jump the paper hurdles) ->
// flip (the page swings over; the camera shows the whole book) -> unfold (the next world pops up) -> done.
import { smooth, clamp } from '../core/math.js';
import { HX } from '../world/builder.js';

export const SPINE_X = -HX - 2;
export const TURN = { foldDown: 1.1, curlChallenge: 12, curlCalm: 3.2, flip: 2.4, unfold: 2.2 };
export const HURDLES = [40, 18, -6, -30, -52];

export class PageTurn {
  constructor({ from, to, style = 'calm', reducedMotion = false }) {
    this.from = from; this.to = to; this.style = style; this.phase = 'foldDown'; this.t = 0; this.u = 0; this.theta = 0; this.pop = 1;
    this.reduced = reducedMotion; this.px = HX - 8; this.py = 0; this.vy = 0; this.failed = 0; this.done = false; this.events = []; this.stumble = 0;
  }
  get curlTime() { return this.style === 'challenge' ? TURN.curlChallenge : TURN.curlCalm; }
  // Front of the curl in page x (moves from the outer edge toward the spine).
  front() { return HX + 6 - this.u * (2 * HX + 10); }
  // How lifted a page point at x is (0 flat .. 1 fully lifted) and its rotation angle around the spine.
  lift(x) { return clamp((x - this.front()) / 26, 0, 1); }
  angle(x) { const l = smooth(this.lift(x)); return this.phase === 'flip' || this.phase === 'unfold' ? this.theta : l * Math.PI * 0.92 * Math.min(1, this.u * 1.6 + 0.2); }
  // Curl a page point (x, y, z) around the spine. Used for rendering and for Pip's footing.
  curl(p) {
    const a = this.angle(p[0]); if (a <= 0) return p;
    const rx = p[0] - SPINE_X, ry = p[1];
    return [SPINE_X + rx * Math.cos(a) - ry * Math.sin(a), rx * Math.sin(a) + ry * Math.cos(a), p[2]];
  }
  update(dt, input) {
    this.t += dt; const ev = this.events;
    switch (this.phase) {
      case 'foldDown':
        this.pop = 1 - smooth(this.t / TURN.foldDown);
        if (this.t >= TURN.foldDown) this.go('curl');
        break;
      case 'curl': {
        this.u = Math.min(1, this.t / this.curlTime);
        if (this.style === 'challenge') this.runner(dt, input);
        else this.px = Math.max(SPINE_X + 6, this.px - dt * 30); // calm: Pip runs along happily (scripted)
        if (this.style === 'challenge' && this.px <= SPINE_X + 8) { ev.push({ type: 'turn-success' }); this.go('flip'); }
        else if (this.style !== 'challenge' && this.u >= 1) this.go('flip');
        break;
      }
      case 'flip':
        this.theta = Math.PI * smooth(this.t / TURN.flip) * 0.999;
        if (this.t >= TURN.flip) { ev.push({ type: 'arrive-page', page: this.to }); this.go('unfold'); }
        break;
      case 'unfold':
        this.pop = smooth(this.t / TURN.unfold) * 1.05;
        if (this.t >= TURN.unfold) { this.pop = 99; this.done = true; ev.push({ type: 'turn-done', page: this.to }); this.phase = 'done'; }
        break;
      default: break;
    }
  }
  go(phase) { this.phase = phase; this.t = 0; this.events.push({ type: 'phase', phase }); }
  // Challenge: run toward the spine (screen-left), jump hurdles, stay ahead of the curl front.
  runner(dt, input) {
    const fwd = input ? Math.max(0, input.move[1]) + Math.max(0, -input.move[0]) : 0;
    const speed = (this.stumble > 0 ? 6 : 15) * Math.min(1, fwd);
    this.stumble = Math.max(0, this.stumble - dt);
    const old = this.px; this.px -= speed * dt;
    if (input?.pressed?.('jump') && this.py <= 0.001) { this.vy = 8.5; this.events.push({ type: 'jump' }); }
    this.vy -= 26 * dt; this.py = Math.max(0, this.py + this.vy * dt); if (this.py === 0) this.vy = Math.max(0, this.vy);
    for (const h of HURDLES) if (old > h && this.px <= h && this.py < 0.9) { this.px = h + 0.6; this.stumble = 0.6; this.events.push({ type: 'stumble', at: h }); }
    if (this.lift(this.px) > 0.18) { // the curl caught up: Pip slides back; restart the run
      this.failed++; this.events.push({ type: 'turn-fail', tries: this.failed });
      this.t = 0; this.u = 0; this.px = HX - 8; this.py = 0; this.vy = 0;
    }
  }
}
