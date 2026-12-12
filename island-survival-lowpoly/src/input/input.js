// Unified input: keyboard + mouse on desktop, multi-touch on iPad.
// Touch layout: left part of the screen = floating joystick, right part =
// drag to orbit the camera, pinch to zoom, tap to interact with objects.
export class Input {
  constructor(surface, overlay) {
    this.surface = surface;   // element receiving world pointer events (canvas wrapper)
    this.overlay = overlay;   // element where joystick visuals live
    this.keys = new Set();
    this.events = [];         // discrete events: {type, ...}
    this.look = { x: 0, y: 0 };
    this.zoom = 0;
    this.joy = { id: null, cx: 0, cy: 0, x: 0, y: 0 };
    this.lookPtr = null;      // {id, x, y, sx, sy, t, moved, type}
    this.pinch = null;
    this.touches = new Map();
    this.enabled = true;
    this.touchMode = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    this.lastTouchTime = 0;
    this.sens = 1;
    this.tapMaxMs = 600;      // longer presses are camera drags, not taps
    this.invertY = false;
    this.buildJoystick();
    this.bind();
  }

  buildJoystick() {
    const base = document.createElement('div');
    base.className = 'joy-base';
    const knob = document.createElement('div');
    knob.className = 'joy-knob';
    base.appendChild(knob);
    this.overlay.appendChild(base);
    this.joyBase = base; this.joyKnob = knob;
    this.joyRadius = 56;
  }

  bind() {
    const s = this.surface;
    window.addEventListener('keydown', e => {
      if (e.repeat) { if (this.isGameKey(e.code)) e.preventDefault(); return; }
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      this.keys.add(e.code);
      if (this.isGameKey(e.code)) e.preventDefault();
      this.touchMode = false;
      this.events.push({ type: 'key', code: e.code, shift: e.shiftKey });
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.resetJoy(); this.lookPtr = null; });

    s.addEventListener('contextmenu', e => e.preventDefault());
    s.addEventListener('pointerdown', e => this.onDown(e));
    s.addEventListener('pointermove', e => this.onMove(e));
    s.addEventListener('pointerup', e => this.onUp(e));
    s.addEventListener('pointercancel', e => this.onUp(e, true));
    s.addEventListener('lostpointercapture', e => this.onUp(e, true));
    s.addEventListener('wheel', e => { e.preventDefault(); this.zoom += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60); }, { passive: false });
    // iOS Safari: block page gestures (pinch-zoom, rubber-banding, double-tap zoom)
    const block = e => { if (e.cancelable) e.preventDefault(); };
    document.addEventListener('gesturestart', block, { passive: false });
    document.addEventListener('gesturechange', block, { passive: false });
    document.addEventListener('dblclick', block, { passive: false });
    s.addEventListener('touchstart', block, { passive: false });
    s.addEventListener('touchmove', block, { passive: false });
  }

  isGameKey(code) {
    return ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code);
  }

  onDown(e) {
    if (!this.enabled) return;
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (isTouch) { this.touchMode = true; this.lastTouchTime = performance.now(); }
    try { this.surface.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    const w = window.innerWidth;
    if (isTouch) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.clientX < w * 0.42 && this.joy.id === null) {
        this.joy.id = e.pointerId;
        this.joy.cx = e.clientX; this.joy.cy = e.clientY;
        this.joy.x = 0; this.joy.y = 0;
        this.joyBase.style.left = (e.clientX - 70) + 'px';
        this.joyBase.style.top = (e.clientY - 70) + 'px';
        this.joyBase.classList.add('active');
        this.joyKnob.style.transform = 'translate(0px,0px)';
        return;
      }
      if (this.lookPtr && this.lookPtr.type === 'touch' && !this.pinch) {
        // second finger on the right side: pinch zoom
        const a = this.touches.get(this.lookPtr.id);
        if (a) this.pinch = { a: this.lookPtr.id, b: e.pointerId, d: Math.hypot(a.x - e.clientX, a.y - e.clientY) };
        this.lookPtr.moved = 99;
        return;
      }
    }
    if (!isTouch && e.button !== 0 && e.button !== 2) return;
    this.lookPtr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp || performance.now(), moved: 0, type: isTouch ? 'touch' : 'mouse', button: e.button };
  }

  onMove(e) {
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (isTouch && this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.joy.id === e.pointerId) {
      let dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
      const d = Math.hypot(dx, dy), R = this.joyRadius;
      if (d > R) {
        // drag the joystick centre along so it never "sticks"
        const k = (d - R) / d;
        this.joy.cx += dx * k; this.joy.cy += dy * k;
        dx = e.clientX - this.joy.cx; dy = e.clientY - this.joy.cy;
        this.joyBase.style.left = (this.joy.cx - 70) + 'px';
        this.joyBase.style.top = (this.joy.cy - 70) + 'px';
      }
      this.joy.x = dx / R; this.joy.y = dy / R;
      this.joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
      return;
    }
    if (this.pinch) {
      const a = this.touches.get(this.pinch.a), b = this.touches.get(this.pinch.b);
      if (a && b) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoom += (this.pinch.d - d) / 40;
        this.pinch.d = d;
      }
      return;
    }
    const L = this.lookPtr;
    if (L && L.id === e.pointerId) {
      const dx = e.clientX - L.x, dy = e.clientY - L.y;
      L.x = e.clientX; L.y = e.clientY;
      L.moved = Math.max(L.moved, Math.hypot(e.clientX - L.sx, e.clientY - L.sy));
      const k = L.type === 'touch' ? 1.25 : 1;
      if (L.moved > 4) { this.look.x += dx * k; this.look.y += dy * k; }
    } else if (!isTouch && e.buttons === 0) {
      this.hover = { x: e.clientX, y: e.clientY };
    }
  }

  onUp(e, cancelled = false) {
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (isTouch) this.touches.delete(e.pointerId);
    if (this.joy.id === e.pointerId) { this.resetJoy(); return; }
    if (this.pinch && (this.pinch.a === e.pointerId || this.pinch.b === e.pointerId)) {
      this.pinch = null;
      if (this.lookPtr && this.lookPtr.id === e.pointerId) this.lookPtr = null;
      return;
    }
    const L = this.lookPtr;
    if (L && L.id === e.pointerId) {
      // event timestamps measure the real press, even if a frame was slow
      const dt = (e.timeStamp || performance.now()) - L.t;
      if (!cancelled && L.moved < 10 && dt < this.tapMaxMs) {
        this.events.push({ type: 'tap', x: e.clientX, y: e.clientY, touch: L.type === 'touch', button: L.button });
      }
      this.lookPtr = null;
    }
  }

  resetJoy() {
    this.joy.id = null; this.joy.x = 0; this.joy.y = 0;
    this.joyBase.classList.remove('active');
    this.joyKnob.style.transform = 'translate(0px,0px)';
  }

  // Movement vector in local (x = right, y = forward), magnitude 0..1, plus run flag.
  getMove() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    let run = k.has('ShiftLeft') || k.has('ShiftRight');
    if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; }
    if (this.joy.id !== null) {
      const jx = this.joy.x, jy = -this.joy.y;
      const m = Math.min(1, Math.hypot(jx, jy));
      if (m > 0.12) {
        const n = (m - 0.12) / 0.88;
        x = jx / m * n; y = jy / m * n;
        run = run || m > 0.92;
      }
    }
    return { x, y, run };
  }

  consumeLook() { const l = { x: this.look.x, y: this.look.y }; this.look.x = 0; this.look.y = 0; return l; }
  consumeZoom() { const z = this.zoom; this.zoom = 0; return z; }
  consumeEvents() { const e = this.events; this.events = []; return e; }
  clear() { this.keys.clear(); this.resetJoy(); this.lookPtr = null; this.pinch = null; this.look.x = this.look.y = 0; this.events = []; }
}
