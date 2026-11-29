// Unified input: keyboard (remappable), mouse drag camera, gamepad, and touch (virtual stick + buttons + drag camera).
// Exposes actions, not keys, so the game reads input.move, input.look and input.pressed('jump').
export const DEFAULT_BINDINGS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], run: ['ShiftLeft', 'ShiftRight'], interact: ['KeyE', 'Enter'], fold: ['KeyQ'], foldNext: ['KeyR'],
  map: ['KeyM', 'Tab'], pause: ['Escape', 'KeyP'], camLeft: ['KeyJ'], camRight: ['KeyL'],
};
export class Input {
  constructor(target, bindings = DEFAULT_BINDINGS) {
    this.bindings = structuredClone(bindings); this.down = new Set(); this.edges = new Set(); this.virtual = {};
    this.move = [0, 0]; this.look = [0, 0]; this.touchMove = [0, 0]; this.lookDelta = [0, 0]; this.invertX = false; this.invertY = false; this.sensitivity = 1;
    this.onKey = (e) => {
      if (e.type === 'keydown') {
        if (!this.down.has(e.code)) this.edges.add(e.code);
        this.down.add(e.code);
        if (this.captures(e.code)) e.preventDefault();
      } else this.down.delete(e.code);
    };
    window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey);
    window.addEventListener('blur', () => this.down.clear());
    // Mouse drag to orbit the camera.
    let drag = null;
    target.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { drag = [e.clientX, e.clientY]; target.setPointerCapture(e.pointerId); } });
    target.addEventListener('pointermove', (e) => { if (drag && e.pointerType === 'mouse') { this.lookDelta[0] += e.clientX - drag[0]; this.lookDelta[1] += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; } });
    target.addEventListener('pointerup', () => { drag = null; });
  }
  captures(code) { return Object.values(this.bindings).some((list) => list.includes(code)); }
  isDown(action) { return (this.bindings[action] || []).some((c) => this.down.has(c)) || !!this.virtual[action]; }
  pressed(action) { return (this.bindings[action] || []).some((c) => this.edges.has(c)) || this.virtual[`${action}!`] === true; }
  tap(action) { this.virtual[`${action}!`] = true; }               // used by touch buttons and tests
  hold(action, on) { this.virtual[action] = on; }
  rebind(action, code) { for (const a of Object.keys(this.bindings)) this.bindings[a] = this.bindings[a].filter((c) => c !== code); this.bindings[action] = [code, ...(this.bindings[action] || []).slice(0, 1)]; }
  update() {
    let x = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
    let y = (this.isDown('forward') ? 1 : 0) - (this.isDown('back') ? 1 : 0);
    x += this.touchMove[0]; y += this.touchMove[1];
    let lx = this.lookDelta[0] * 0.005 + ((this.isDown('camRight') ? 1 : 0) - (this.isDown('camLeft') ? 1 : 0)) * 0.04;
    let ly = this.lookDelta[1] * 0.004;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) {
      if (!g) continue;
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
      x += dz(g.axes[0]); y -= dz(g.axes[1]); lx += dz(g.axes[2] || 0) * 0.05; ly += dz(g.axes[3] || 0) * 0.04;
      const map = { 0: 'jump', 1: 'fold', 2: 'interact', 3: 'foldNext', 9: 'pause', 8: 'map' };
      for (const [b, act] of Object.entries(map)) { const pr = g.buttons[b]?.pressed; if (pr && !this.virtual[`pad${b}`]) this.tap(act); this.virtual[`pad${b}`] = pr; }
      this.virtual.run = (g.buttons[6]?.value || 0) > 0.3 || (g.buttons[7]?.value || 0) > 0.3;
    }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.move = [x, y];
    this.look = [lx * this.sensitivity * (this.invertX ? -1 : 1), ly * this.sensitivity * (this.invertY ? -1 : 1)];
    this.lookDelta = [0, 0];
  }
  endFrame() { this.edges.clear(); for (const k of Object.keys(this.virtual)) if (k.endsWith('!')) delete this.virtual[k]; }
}
