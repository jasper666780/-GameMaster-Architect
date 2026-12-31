'use strict';
// The picture. Alone there is one camera, just like in the first game. With two players there are two,
// and they melt into one big picture when the heroes are close together.
const NEAR = 11, FAR = 15, _a = new T.Vector3(), _b = new T.Vector3();
const View = {
  W: 1, H: 1, merge: 1, together: true, odd: 0, sh: { yaw: 0, pitch: 0.4, d: 9, t: new T.Vector3() },
  setup() {
    const r = G.renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); r.outputEncoding = T.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; if (r.useLegacyLights !== undefined) r.useLegacyLights = true;
    const sc = G.scene = new T.Scene(); this.cams = [0, 1].map(() => new T.PerspectiveCamera(58, 1, 0.15, 900)); this.full = new T.PerspectiveCamera(58, 1, 0.15, 900); G.camera = this.cams[0]; sc.fog = new T.Fog(0xffffff, 40, 230);
    G.sun = new T.DirectionalLight(0xffffff, 2); Object.assign(G.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 }); G.sun.shadow.bias = -0.0006; G.sun.shadow.normalBias = 0.04; G.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1); sc.add(G.sun, G.sun.target, G.hemi);
  },
  size() { this.W = innerWidth; this.H = innerHeight; G.renderer.setSize(this.W, this.H, false); },
  get two() { return G.sit !== 'solo'; },
  half(i) { const w = this.W, h = this.H; return G.sit === 'side' ? [i ? w / 2 : 0, 0, w / 2, h] : G.sit === 'face' ? [0, i ? h / 2 : 0, w, h / 2] : [0, 0, w, h]; }, // measured from the bottom left
  snap(yaw) { for (const h of G.heroes) G.as(h.i, () => h.cam.snap(yaw)); const [a, b] = G.heroes; this.sh.yaw = a.cam.yaw; this.sh.t.copy(a.cam.t).lerp(b.cam.t, 0.5); this.together = G.sit === 'side'; this.merge = this.together ? 1 : 0; },
  update(dt) { // move the cameras; in a film they stay where the film wants them
    if (G.film) { G.film.t += dt; return; } for (const h of G.people) G.as(h.i, () => h.cam.update(dt, G.input)); if (!this.two) return;
    const [a, b] = G.heroes, s = this.sh, d = hyp(a.p.x - b.p.x, a.p.y - b.p.y, a.p.z - b.p.z), more = G.boss.active ? 5 : 0; this.together = G.sit === 'side' && (this.together ? d < FAR + more : d < NEAR + more); this.merge = clamp(this.merge + (this.together ? 2 : -2) * dt, 0, 1);
    const mid = a.cam.yaw + wrap(b.cam.yaw - a.cam.yaw) / 2; if (this.together) for (const h of G.heroes) { h.cam.yaw = turn(h.cam.yaw, mid, 1 - Math.exp(-5 * dt)); h.cam.manual = Math.min(a.cam.manual, b.cam.manual); }
    s.yaw = this.merge < 0.05 ? mid : turn(s.yaw, mid, 1 - Math.exp(-9 * dt)); s.t.copy(a.cam.t).lerp(b.cam.t, 0.5); s.pitch = (a.cam.pitch + b.cam.pitch) / 2 + 0.06; const cp = Math.cos(s.pitch), x = Math.sin(s.yaw) * cp, y = Math.sin(s.pitch), z = Math.cos(s.yaw) * cp, far = 8.6 + d * 0.55 + more * 0.3, ok = a.cam.free(s.t, x, y, z, far); s.d = damp(s.d, ok, ok < s.d ? 16 : 3, dt); s.pos = (s.pos || new T.Vector3()).set(s.t.x + x * s.d, s.t.y + y * s.d, s.t.z + z * s.d);
  },
  aim() { // point the real cameras
    const w = this.W, h = this.H, side = G.sit === 'side', face = G.sit === 'face', f = G.film; if (G.mode === 'title') { this.look(this.cams[0], this.tp || _a.set(0, 10, 27), _b.set(0, 3, 0), w / h, w < h ? 72 : 58); return; }
    if (f) { const k = smooth(f.t / f.dur); _a.lerpVectors(f.a, f.b, k); if (G.quake > 0 && !Prefs.calm) { _a.x += (Math.random() - 0.5) * G.quake * 0.4; _a.y += (Math.random() - 0.5) * G.quake * 0.4; } const asp = face ? w / (h / 2) : w / h; for (const i of [0, 1]) this.look(this.cams[i], _a, f.l, asp, asp < 1 ? 72 : asp > 2.2 ? 44 : 58, face && i); return; }
    if (!this.two) { const c = G.heroes[G.me].cam; this.look(this.cams[0], c.pos, c.t, w / h, w < h ? 72 : 58); return; }
    const asp = side ? w / 2 / h : w / (h / 2), fov = clamp(2 * Math.atan(Math.tan(0.42) / asp) / PI * 180, side ? 58 : 46, 82), s = side ? smooth(this.merge) : 0;
    G.heroes.forEach((q, i) => { const p = q.cam.pos.clone(), t = q.cam.t.clone(), c = this.cams[i]; if (s > 0 && this.sh.pos) { p.lerp(this.sh.pos, s); t.lerp(this.sh.t, s); } this.look(c, p, t, side ? w / h : asp, lerp(fov, 58, s), face && i); if (side) { c.setViewOffset(w, h, i ? lerp(w / 4, w / 2, s) : lerp(w / 4, 0, s), 0, w / 2, h); c.updateMatrixWorld(); } });
  },
  look(c, p, t, asp, fov, over) { c.clearViewOffset(); c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); if (over) c.rotateZ(PI); c.fov = fov; c.aspect = asp; c.updateProjectionMatrix(); c.updateMatrixWorld(); },
  cut(c, at, feet) { if (G.film || G.mode === 'title') { uCut.value = 0; return; } _a.copy(at).applyMatrix4(c.matrixWorldInverse); uAt.value.set(_a.x / -_a.z, _a.y / -_a.z, 0); uCut.value = -_a.z - 1.4; uFeet.value = feet + 0.7; }, // trees in front of a hero turn see-through
  sun(p) { const t = G.sun.target.position; t.set(p.x, p.y, p.z); G.sun.position.set(p.x + 34, p.y + 52, p.z + 28); G.sun.target.updateMatrixWorld(); G.sun.updateMatrixWorld(); },
  draw() {
    this.aim(); const r = G.renderer, s = G.scene, [a, b] = G.heroes, w = this.W, h = this.H, every = Gfx.level < 2 ? 2 : 1, now = this.odd++ % every === 0, one = !this.two || G.mode === 'title' || (G.sit === 'side' && (G.film || this.merge >= 1)); r.setScissorTest(false); r.shadowMap.needsUpdate = now;
    const e = this.cams[0].position; G.sky.dome.position.set(e.x, 0, e.z); G.sky.clouds.position.set(e.x, 0, e.z); r.setViewport(0, 0, w, h);
    if (one) { let c = this.cams[0]; const m = G.heroes[G.me]; if (this.two && !G.film && G.mode !== 'title') { c = this.full; this.look(c, this.sh.pos || a.cam.pos, this.sh.t, w / h, 58); } if (now) this.sun(G.mode === 'title' ? { x: 0, y: 0, z: 0 } : G.film ? G.film.l : this.two ? this.sh.t : m.p); this.cut(c, c === this.full ? this.sh.t : m.cam.t, Math.min(...G.people.map((q) => q.p.y))); r.render(s, c); return; }
    const far = !G.film && hyp(a.p.x - b.p.x, a.p.z - b.p.z) > 24; if (!far && now) this.sun(G.film ? G.film.l : { x: (a.p.x + b.p.x) / 2, y: (a.p.y + b.p.y) / 2, z: (a.p.z + b.p.z) / 2 }); r.setScissorTest(true);
    G.heroes.forEach((q, i) => { const R = this.half(i); if (far) { this.sun(q.p); r.shadowMap.needsUpdate = true; } this.cut(this.cams[i], q.cam.t, q.p.y); r.setViewport(...R); r.setScissor(...R); r.render(s, this.cams[i]); }); r.setScissorTest(false);
  },
  project(i, x, y, z) { // where a place is in this player's half, in that half's own directions
    const c = this.cams[i], R = this.half(i), f = G.sit === 'face' && i ? -1 : 1; _a.set(x, y, z).applyMatrix4(c.matrixWorldInverse); const behind = _a.z > -0.2; if (behind) _a.z = -0.2; _a.applyMatrix4(c.projectionMatrix); return { x: (_a.x * f * 0.5 + 0.5) * R[2], y: (0.5 - _a.y * f * 0.5) * R[3], behind, W: R[2], H: R[3] };
  },
};
