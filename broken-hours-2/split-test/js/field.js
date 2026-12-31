'use strict';
// The field: ground, trees, stumps to hop on, lumps, blobs, coins, sparks and rings.
const EDGE = 37, CELL = 2.5, HALF = 30;
const rawH = (x, z) => { const r = hyp(x, z); return noise(x * 0.07 + 9, z * 0.07 + 4) * 1.5 * smooth((r - 5) / 10) + smooth((r - 36) / 22) * 13 + (r > 38 ? noise(x * 0.12, z * 0.12) * 1.6 : 0); };
const Field = {
  hs: [], tops: [], solids: [], coins: [], blobs: [], lumps: [], pals: [],
  // The same triangles that are drawn, so feet always touch the grass.
  ground(x, z) {
    const a = clamp(x / CELL + HALF, 0, HALF * 2 - 0.001), b = clamp(z / CELL + HALF, 0, HALF * 2 - 0.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, n = HALF * 2 + 1, h = this.hs, k = i * n + j;
    return u + v < 1 ? h[k] + u * (h[k + n] - h[k]) + v * (h[k + 1] - h[k]) : h[k + n + 1] + (1 - u) * (h[k + 1] - h[k + n + 1]) + (1 - v) * (h[k + n] - h[k + n + 1]);
  },
  floor(x, z, y) { let f = this.ground(x, z), on = null; for (const t of this.tops) if (hyp(x - t.x, z - t.z) < t.r && y > t.y - 0.45 && t.y > f) { f = t.y; on = t; } return { y: f, on }; },
  push(p, r) {
    for (const s of this.solids) { if (s.gone || p.y > s.top) continue; const dx = p.x - s.x, dz = p.z - s.z, d = hyp(dx, dz) || 0.01, m = s.r + r; if (d < m) { p.x = s.x + dx / d * m; p.z = s.z + dz / d * m; } }
    for (const t of this.tops) { if (p.y > t.y - 0.45) continue; const dx = p.x - t.x, dz = p.z - t.z, d = hyp(dx, dz) || 0.01, m = t.r + r * 0.6; if (d < m) { p.x = t.x + dx / d * m; p.z = t.z + dz / d * m; } }
    const d = hyp(p.x, p.z); if (d > EDGE) { p.x *= EDGE / d; p.z *= EDGE / d; }
  },
  build(scene) {
    this.scene = scene; const n = HALF * 2 + 1, R = rng(77), at = (i) => (i - HALF) * CELL, C = (h) => new T.Color(h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) this.hs[i * n + j] = rawH(at(i), at(j));
    const g = new Builder(1), G1 = C('#7cc64e'), G2 = C('#a4d95a'), G3 = C('#5aa84a'), P = C('#e8cf94');
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) {
      const V = (a, b) => [at(i + a), this.hs[(i + a) * n + j + b], at(j + b)], col = (x, z) => { const r = hyp(x, z), c = G1.clone().lerp(noise(x * 0.1, z * 0.1) > 0 ? G2 : G3, Math.abs(noise(x * 0.1, z * 0.1)) * 0.8 + R() * 0.12); if (Math.abs(r - 17 - noise(x * 0.09, z * 0.09) * 3) < 1.3) c.lerp(P, 0.55); return c; };
      g.tri(V(0, 0), V(0, 1), V(1, 0), col(at(i) + 0.8, at(j) + 0.8)); g.tri(V(1, 1), V(1, 0), V(0, 1), col(at(i) + 1.7, at(j) + 1.7));
    }
    const m = g.mesh(); m.castShadow = false; scene.add(m);
    // Scenery is joined into sixteen pieces, so each camera can skip what is behind it.
    const bits = new Map(), bit = (x, z, k) => { const id = k + Math.floor(x / 22) + ',' + Math.floor(z / 22); if (!bits.has(id)) bits.set(id, { b: new Builder(bits.size + 3), k }); return bits.get(id).b; };
    const tree = (x, z, s) => {
      const y = this.ground(x, z) - 0.2, b = bit(x, z, 'cut'), a = R() * 6; b.sway = 0; b.add('taper', '#8a5a3c', x, y + 1.3 * s, z, 0.42 * s, 2.8 * s, 0.42 * s, 0, a); b.sway = 0.5;
      if (R() < 0.5) for (let i = 0; i < 3; i++) b.add('cone', ['#3f9a55', '#55b052', '#7cc64e'][i], x, y + (2.9 + i * 1.25) * s, z, (2 - i * 0.5) * s, 2 * s, (2 - i * 0.5) * s, 0, a + i, 0, 0.12);
      else b.add('ball', '#5fb54f', x, y + 3.6 * s, z, 1.75 * s, 1.5 * s, 1.75 * s, 0, a, 0, 0.12).add('ball', '#8fd05a', x + 0.8 * s, y + 4.4 * s, z + 0.3 * s, 1.15 * s, 1.05 * s, 1.15 * s, 0, a, 0, 0.12).add('ball', '#4aa352', x - 0.9 * s, y + 3.3 * s, z - 0.4 * s, 1.1 * s, 1 * s, 1.1 * s, 0, a, 0, 0.12);
      b.sway = 0; this.solids.push({ x, z, r: 0.5 * s, top: y + 2.6 * s });
    };
    const spots = [[24, 12], [-22, 17], [0, -26]], clear = (x, z) => hyp(x, z) > 11 && spots.every((q) => hyp(x - q[0], z - q[1]) > 6.5) && this.tops.every((t) => hyp(x - t.x, z - t.z) > t.r + 1.6);
    const top = (x, z, r, h, k = 'stump') => {
      const y = this.ground(x, z) + h, b = bit(x, z, 'solid');
      if (k === 'stump') b.add('drum', '#a06a44', x, y - h / 2 - 0.5, z, r * 0.94, h + 0.9, r * 0.94, 0, x).add('drum', '#f0cf98', x, y - 0.07, z, r, 0.16, r, 0, x).add('drum', '#d9a86c', x, y + 0.012, z, r * 0.55, 0.02, r * 0.55);
      else { b.add('taper', '#fff1dc', x, y - h / 2, z, 0.55, h, 0.55).add('cap', '#ff6d63', x, y - 0.55, z, r * 1.08, 0.62, r * 1.08); for (let i = 0; i < 6; i++) b.add('ico', '#fff5e1', x + Math.sin(i) * r * 0.65, y - 0.18, z + Math.cos(i) * r * 0.65, 0.2, 0.09, 0.2); }
      this.tops.push({ x, z, r, y, bouncy: k !== 'stump' }); return y;
    };
    top(-6, 7, 1.5, 0.9); top(-8.6, 9.4, 1.5, 1.8); top(-7, 12.8, 1.5, 2.7); top(-3, 14.2, 1.7, 3.6); top(8, -7, 1.5, 0.8, 'mushroom'); top(11.4, -9.6, 1.9, 3.9); top(15, -5.6, 1.6, 2.6); top(-14, -8, 1.5, 0.8, 'mushroom'); top(-17.4, -10.6, 1.9, 3.9);
    for (let i = 0, k = 0; i < 400 && k < 62; i++) { const a = R() * TAU, r = 11 + R() * 38, x = Math.sin(a) * r, z = Math.cos(a) * r; if (clear(x, z) && this.solids.every((s) => hyp(x - s.x, z - s.z) > 3.4)) { tree(x, z, 0.8 + R() * 0.55); k++; } }
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 12 + R() * 24, x = Math.sin(a) * r, z = Math.cos(a) * r, s = 0.4 + R() * 0.7; if (!clear(x, z)) continue; bit(x, z, 'solid').add('rock', '#a8a3b5', x, this.ground(x, z) + s * 0.3, z, s, s * 0.8, s, R(), R() * 6, 0, 0.14); if (s > 0.6) this.solids.push({ x, z, r: s * 0.8, top: this.ground(x, z) + s }); }
    for (let i = 0; i < 2600; i++) {
      const a = R() * TAU, r = 4 + Math.sqrt(R()) * 40, x = Math.sin(a) * r, z = Math.cos(a) * r, b = bit(x, z, 'grass'), y = this.ground(x, z); b.sway = 1;
      if (i % 9) for (let j = 0; j < 2; j++) b.add('spike', R() < 0.5 ? '#6fbe4a' : '#9cdc5c', x + R() * 0.3, y + 0.16, z + R() * 0.3, 0.06, 0.5 + R() * 0.3, 0.06, R() * 0.5 - 0.25, R() * 6, R() * 0.5 - 0.25, 0.1);
      else b.add('octa', ['#ff9fc0', '#fff5e1', '#ffd23f', '#a58bff'][i % 4], x, y + 0.42, z, 0.14, 0.1, 0.14, 0.3).add('spike', '#5aa84a', x, y + 0.18, z, 0.04, 0.5, 0.04);
    }
    for (const { b, k } of bits.values()) { const q = b.mesh(k === 'cut' ? MAT.cut : MAT.solid); if (k === 'grass') q.castShadow = false; scene.add(q); }
    // sky, sun and clouds
    const dome = new T.Mesh(new T.IcosahedronGeometry(320, 3), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying float y; void main() { y = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float y; void main() { gl_FragColor = vec4(mix(vec3(.80, .93, .98), vec3(.33, .66, .93), smoothstep(-.02, .55, y)), 1.); }' })); dome.renderOrder = -1; scene.add(dome);
    const c = new Builder(5); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + R() * 0.3, d = 150 + R() * 70, y = 50 + R() * 45, s = 8 + R() * 7; for (let j = 0; j < 4; j++) c.add('ball', '#ffffff', Math.sin(a) * d + (j - 1.5) * s * 0.8, y + R() * 3, Math.cos(a) * d, s * (0.7 + R() * 0.4), s * 0.45, s * 0.6, 0, R(), 0, 0.02); } const cm = c.mesh(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: 0x8fb4c8 }), false); scene.add(cm);
    // things that move or change
    spots.forEach(([x, z], i) => { const y = this.ground(x, z), r = new T.Group(), b = new Builder(9 + i); b.add('ball', '#3a1c50', 0, 1.3, 0, 2, 1.9, 2, 0, i, 0, 0.18); for (let k = 0; k < 9; k++) { const a = k * 2.4, h = 0.6 + k * 0.28, w = 2 * Math.sqrt(Math.max(0.1, 1 - ((h - 1.3) / 1.9) ** 2)); b.add('spike', '#5a2c78', Math.sin(a) * w, h, Math.cos(a) * w, 0.32, 1.1, 0.32, Math.cos(a) * 1.4, 0, -Math.sin(a) * 1.4, 0.1); } r.add(b.mesh()); const e = new Builder(2); for (let k = 0; k < 7; k++) { const a = k * 0.9 + i; e.add('octa', '#d9a0ff', Math.sin(a) * 1.93, 1 + (k % 3) * 0.6, Math.cos(a) * 1.93, 0.1, 0.45, 0.1, 0.4, a, 0.5); } r.add(e.mesh(MAT.glow, false)); const h = halo(0xa56cff, 7, 0.5); h.position.y = 1.4; r.add(h); r.position.set(x, y, z); scene.add(r); const s = { x, z, r: 1.9, top: y + 3.4 }; this.solids.push(s); const pal = makeCritter(CAST[['pip', 'pom', 'wren'][i]]); pal.root.position.set(x, y, z); pal.root.visible = false; scene.add(pal.root); this.lumps.push({ x, y, z, root: r, solid: s, pal, name: CAST[['pip', 'pom', 'wren'][i]].name, shake: 0 }); });
    for (let i = 0; i < 9; i++) { const q = makeMurk('puddle'); q.root.scale.setScalar(0.85); scene.add(q.root); this.blobs.push({ m: q, p: new T.Vector3(), home: [Math.sin(i * 0.7 + 0.4) * (13 + (i % 3) * 7), Math.cos(i * 0.7 + 0.4) * (13 + (i % 3) * 7)], yaw: 0, t: i, gone: 0, free: makeCritter(FREED.puddle) }); const f = this.blobs[i].free; f.root.visible = false; scene.add(f.root); }
    const cg = new Builder(1).add('drum', '#ffc531', 0, 0, 0, 0.3, 0.09, 0.3, PI / 2).add('octa', '#fff0a8', 0, 0, 0, 0.13, 0.16, 0.1).geo(); this.coinM = new T.InstancedMesh(cg, MAT.solid, 90); this.coinM.castShadow = true; this.coinM.frustumCulled = false; scene.add(this.coinM);
    this.sparkM = new T.InstancedMesh(new T.OctahedronGeometry(0.16, 0), new T.MeshBasicMaterial(), 220); this.sparkM.frustumCulled = false; this.sparks = Array.from({ length: 220 }, () => ({ p: new T.Vector3(), v: new T.Vector3(), l: 0 })); for (let i = 0; i < 220; i++) this.sparkM.setColorAt(i, C('#fff')); scene.add(this.sparkM); this.si = 0;
    this.rings = Array.from({ length: 6 }, () => { const q = new T.Mesh(new T.TorusGeometry(1, 0.07, 4, 28), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); q.rotation.x = -PI / 2; q.visible = false; scene.add(q); return { m: q, t: 1, r: 1 }; }); this.ri = 0;
    this.reset();
  },
  reset() {
    this.coins = []; const add = (x, z, h = 0) => this.coins.push({ x, z, y: this.floor(x, z, 99).y + 0.75 + h, got: false, t: 0 });
    for (const t of this.tops) if (t.y - this.ground(t.x, t.z) > 1.5) add(t.x, t.z); for (let i = 0; i < 14; i++) add(Math.sin(i / 14 * TAU) * 17, Math.cos(i / 14 * TAU) * 17); for (let i = 0; i < 6; i++) add(Math.sin(i / 6 * TAU) * 6.5, Math.cos(i / 6 * TAU) * 6.5); for (let i = 0; i < 12; i++) add(Math.sin(i * 0.52 + 0.2) * 30, Math.cos(i * 0.52 + 0.2) * 30);
    for (const l of this.lumps) { l.done = l.solid.gone = false; l.root.visible = true; l.pal.root.visible = false; } for (const b of this.blobs) { b.p.set(b.home[0], this.ground(...b.home), b.home[1]); b.gone = 0; b.free.root.visible = false; b.m.root.visible = true; }
  },
  burst(x, y, z, cols, n = 16, f = 6) { for (let i = 0; i < n; i++) { const k = this.si++ % 220, s = this.sparks[k], a = Math.random() * TAU, u = Math.random(); s.p.set(x, y, z); s.v.set(Math.sin(a) * f * u, f * (0.4 + Math.random() * 0.8), Math.cos(a) * f * u); s.l = 0.6 + Math.random() * 0.4; this.sparkM.setColorAt(k, _c.set(cols[i % cols.length])); } this.sparkM.instanceColor.needsUpdate = true; },
  ring(x, y, z, r, col, dur = 0.5) { const q = this.rings[this.ri++ % 6]; q.t = 0; q.r = r; q.dur = dur; q.m.position.set(x, y + 0.25, z); q.m.material.color.set(col); },
  pop(b, by) { if (b.gone) return; b.gone = 0.001; b.m.root.visible = false; b.free.root.visible = true; Snd.play('poof'); Snd.play('free'); this.burst(b.p.x, b.p.y + 0.6, b.p.z, ['#9a54e6', '#5a2c78', '#ffe9a8'], 14); by.pops++; },
  hitAround(h, r, arc = 9) { let any = false; for (const b of this.blobs) { const dx = b.p.x - h.p.x, dz = b.p.z - h.p.z; if (!b.gone && hyp(dx, dz) < r + 0.6 && Math.abs(b.p.y - h.p.y) < 2.4 && Math.abs(wrap(Math.atan2(dx, dz) - h.yaw)) < arc) { this.pop(b, h); any = true; } } for (const l of this.lumps) if (!l.done && hyp(l.x - h.p.x, l.z - h.p.z) < r + 1.7 && Math.abs(wrap(Math.atan2(l.x - h.p.x, l.z - h.p.z) - h.yaw)) < arc && !l.shake) { l.shake = 0.5; h.hard = 3; Snd.play('clang'); any = true; } return any; },
  smash(l) {
    l.done = l.solid.gone = true; l.root.visible = false; l.pal.root.visible = true; l.pal.root.position.y = l.y; Snd.play('shatter'); Snd.play('memory'); this.burst(l.x, l.y + 1.4, l.z, ['#5a2c78', '#d9a0ff', '#ffe9a8', '#ff9fc0'], 60, 11);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = l.x + Math.sin(a) * 3.2, z = l.z + Math.cos(a) * 3.2; this.coins.push({ x, z, y: this.ground(x, z) + 0.75, got: false, t: 0, wait: 0.5 }); }
  },
  update(dt, heroes) {
    const M = new T.Matrix4(); let k = 0;
    for (const c of this.coins) { if (c.wait > 0) c.wait -= dt; if (!c.got && !(c.wait > 0)) for (const h of heroes) { const dx = h.p.x - c.x, dz = h.p.z - c.z, dy = h.p.y + 0.6 - c.y, d = hyp(dx, dy, dz); if (d < 1.1) { c.got = true; h.coins++; Snd.play('coin'); this.burst(c.x, c.y, c.z, ['#ffc531', '#fff0a8'], 6, 3); break; } if (d < 2.3) { c.x += dx * dt * 6; c.y += dy * dt * 6; c.z += dz * dt * 6; } } if (!c.got && k < 90) { M.compose(_p.set(c.x, c.y + Math.sin(G.t * 2.5 + c.x) * 0.1, c.z), _q.setFromEuler(_e.set(0, G.t * 2.6 + c.z, 0)), _s.setScalar(c.wait > 0 ? 0.01 : 1.1)); this.coinM.setMatrixAt(k++, M); } }
    this.coinM.count = k; this.coinM.instanceMatrix.needsUpdate = true;
    this.sparks.forEach((s, i) => { if (s.l > 0) { s.l -= dt; s.v.y -= 16 * dt; s.p.addScaledVector(s.v, dt); } this.sparkM.setMatrixAt(i, M.compose(s.p, _q.setFromEuler(_e.set(i + G.t * 5, i, 0)), _s.setScalar(Math.max(0.0001, Math.min(1, s.l * 1.8))))); }); this.sparkM.instanceMatrix.needsUpdate = true;
    for (const q of this.rings) { q.t += dt / (q.dur || 1); q.m.visible = q.t < 1; const s = 0.3 + q.r * smooth(q.t); q.m.scale.set(s, s, s); q.m.material.opacity = 1 - q.t; }
    for (const l of this.lumps) { l.shake = Math.max(0, l.shake - dt); l.root.rotation.z = Math.sin(l.shake * 50) * l.shake * 0.12; l.root.children[2].material.opacity = 0.45 + Math.sin(G.t * 2.4) * 0.15; if (l.done) { l.pal.root.position.y = l.y + Math.abs(Math.sin(G.t * 6)) * 0.7; const n = heroes[0]; l.pal.root.rotation.y = Math.atan2(n.p.x - l.x, n.p.z - l.z); l.pal.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.abs(Math.sin(G.t * 12)); }); } }
    for (const b of this.blobs) {
      b.t += dt; if (b.gone) { b.gone += dt; b.free.root.position.set(b.p.x, b.p.y + Math.abs(Math.sin(b.t * 8)) * 0.6, b.p.z); b.free.root.rotation.y = b.t * 3; if (b.gone > 3) b.free.root.visible = false; if (b.gone > 14 && heroes.every((h) => hyp(h.p.x - b.home[0], h.p.z - b.home[1]) > 8)) { b.gone = 0; b.p.set(b.home[0], this.ground(...b.home), b.home[1]); b.m.root.visible = true; } continue; }
      let n = null, best = 7; for (const h of heroes) { const d = hyp(h.p.x - b.p.x, h.p.z - b.p.z); if (d < best && h.dizzy <= 0) { best = d; n = h; } }
      const w = n ? Math.atan2(n.p.x - b.p.x, n.p.z - b.p.z) : hyp(b.home[0] - b.p.x, b.home[1] - b.p.z) > 5 ? Math.atan2(b.home[0] - b.p.x, b.home[1] - b.p.z) : b.yaw + Math.sin(b.t * 0.7) * 0.6; b.yaw = turn(b.yaw, w, 1 - Math.exp(-3 * dt));
      const hop = Math.max(0, Math.sin(b.t * 5)), v = (n ? 2.9 : 1.2) * hop; b.p.x += Math.sin(b.yaw) * v * dt; b.p.z += Math.cos(b.yaw) * v * dt; this.push(b.p, 0.6); b.p.y = this.ground(b.p.x, b.p.z);
      b.m.root.position.copy(b.p); b.m.root.rotation.y = b.yaw; b.m.body.position.y = hop * 0.3; b.m.body.scale.set(1 + (0.5 - hop) * 0.14, 1 - (0.5 - hop) * 0.24, 1 + (0.5 - hop) * 0.14);
      for (const h of heroes) if (h.dizzy <= 0 && !G.team && hyp(h.p.x - b.p.x, h.p.y - b.p.y, h.p.z - b.p.z) < 1.25) { if (h.rollT > 0 || h.dashT > 0) this.pop(b, h); else h.bump(b.p); break; }
    }
  },
};
