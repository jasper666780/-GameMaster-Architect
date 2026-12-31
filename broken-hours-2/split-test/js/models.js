'use strict';
// Low-poly model kit: every model is built from flat-shaded parts with slightly varied facet colours.
const uTime = { value: 0 };
const raw = (g) => { const n = g.index ? g.toNonIndexed() : g; return n.attributes.position.array; };
const GEO = {
  ico: raw(new T.IcosahedronGeometry(1, 0)), ball: raw(new T.IcosahedronGeometry(1, 1)), round: raw(new T.IcosahedronGeometry(1, 2)), octa: raw(new T.OctahedronGeometry(1, 0)), rock: raw(new T.DodecahedronGeometry(1, 0)),
  box: raw(new T.BoxGeometry(1, 1, 1)), cyl: raw(new T.CylinderGeometry(1, 1, 1, 7)), drum: raw(new T.CylinderGeometry(1, 1, 1, 12)), taper: raw(new T.CylinderGeometry(0.65, 1, 1, 7)), cone: raw(new T.ConeGeometry(1, 1, 6)), spike: raw(new T.ConeGeometry(1, 1, 4)),
  cap: raw(new T.SphereGeometry(1, 10, 4, 0, TAU, 0, PI / 2)), ring: raw(new T.TorusGeometry(1, 0.14, 5, 14)), leaf: raw(new T.OctahedronGeometry(1, 0)),
};
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
class Builder {
  constructor(seed = 1) { this.p = []; this.c = []; this.w = []; this.r = rng(seed); this.sway = 0; }
  // geometry name, colour, position, scale (x, y, z), rotation (x, y, z), colour variation
  add(g, color, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, vary = 0.07) {
    const a = GEO[g]; _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); _c.set(color);
    const cr = _c.r, cg = _c.g, cb = _c.b;
    for (let i = 0; i < a.length; i += 9) {
      const k = 1 + (this.r() - 0.5) * 2 * vary;
      for (let j = 0; j < 9; j += 3) { _v.set(a[i + j], a[i + j + 1], a[i + j + 2]).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z); this.c.push(cr * k, cg * k, cb * k); this.w.push(this.sway); }
    }
    return this;
  }
  tri(a, b, c, col) { for (const q of [a, b, c]) this.p.push(q[0], q[1], q[2]); for (let i = 0; i < 3; i++) { this.c.push(col.r, col.g, col.b); this.w.push(0); } }
  geo() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('sway', new T.Float32BufferAttribute(this.w, 1));
    g.computeVertexNormals(); return g;
  }
  mesh(mat = MAT.solid, shadow = true) { const m = new T.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}
// Scenery between the camera and Mallow turns into a see-through pattern, so a tree can never hide the action.
const uGrey = { value: 0 }, uCut = { value: 0 }, uFeet = { value: 0 }, uAt = { value: new T.Vector3() };
function withSway(m, cut) {
  m.customProgramCacheKey = () => 'sway' + !!cut;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCut, uFeet, uAt, uGrey }); s.fragmentShader = 'uniform float uGrey;\n' + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3, .55, .15))), uGrey);'); // the Long Night takes the colours
    if (cut) s.fragmentShader = 'uniform float uCut, uFeet; uniform vec3 uAt; varying vec4 vCut;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vCut.z < uCut && vCut.w > uFeet) { float cd = length((vCut.xy / vCut.z - uAt.xy)); float pat = mod(floor(gl_FragCoord.x) + 2. * floor(gl_FragCoord.y), 4.) / 4. + .1; if (cd < .3 || (vCut.z < 3.4) || (cd < .42 && pat > (cd - .3) / .12)) discard; }`);
    s.uniforms.uT = uTime; s.vertexShader = 'varying vec4 vCut; uniform float uT; attribute float sway;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; transformed.x += sin(uT * 1.5 + wp.x * .35 + wp.z * .25) * sway * .16; transformed.z += cos(uT * 1.2 + wp.x * .3) * sway * .1;`).replace('#include <project_vertex>', `#include <project_vertex>
      vCut = vec4(mvPosition.xy, -mvPosition.z, wp.y);`);
  }; return m;
}
function wobble(m, amt, freq) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uTime; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wb = sin(uT * 3.1 + position.y * ${freq.toFixed(1)} + position.x * ${(freq * 0.8).toFixed(1)}) + sin(uT * 2.3 + position.z * ${(freq * 1.2).toFixed(1)}); transformed += normalize(position + vec3(.0001)) * wb * ${amt.toFixed(3)};`);
  }; m.customProgramCacheKey = () => 'wob' + amt + freq; return m;
}
const MAT = {
  solid: withSway(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
  cut: withSway(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), true), // only for scenery that can hide Mallow; it costs more to draw
  glow: new T.MeshBasicMaterial({ vertexColors: true }), glowCut: withSway(new T.MeshBasicMaterial({ vertexColors: true }), true),
  goo: wobble(new T.MeshPhongMaterial({ color: 0x24102f, specular: 0xb77cff, shininess: 60, flatShading: true, emissive: 0x12061c }), 0.05, 5),
  bossGoo: wobble(new T.MeshPhongMaterial({ color: 0x2a1238, specular: 0xb98cff, shininess: 45, flatShading: true, emissive: 0x16081f }), 0.022, 6),
  eye: new T.MeshBasicMaterial({ color: 0xffffff }), pupil: new T.MeshBasicMaterial({ color: 0x2a1626 }),
};
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
function halo(color, size, opacity = 0.7) { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.scale.setScalar(size); return s; }
function blob(r) { const m = new T.Mesh(new T.CircleGeometry(r, 14), new T.MeshBasicMaterial({ color: 0x1a1030, transparent: true, opacity: 0.32, depthWrite: false })); m.rotation.x = -PI / 2; m.renderOrder = 1; return m; }
const one = (g, c, ...a) => new Builder(3).add(g, c, ...a);

// ---------- Mallow: small, round and peach, with golden eyes, pointy ears and a fluffy tail ----------
const PEACH = '#f7ad85', CREAM = '#ffdcbf', DEEP = '#e08a62';
const DINO = '#6fbf73';
const TAILS = { base: [PEACH, CREAM], lilac: ['#b69cf0', '#efe4ff'] };
const DAWN = { fur: '#ffc65c', belly: '#fff2cf', paw: '#ee9f3a', tail: ['#ffc65c', '#fff6dc'], eyes: ['#59c8ff', '#ffc21f'], pupils: ['#0d2340', '#2a1626'], long: true };
function makeMallow(o = {}) {
  const PEACH = o.fur || '#f7ad85', CREAM = o.belly || '#ffdcbf', DEEP = o.paw || '#e08a62';
  const root = new T.Group(), body = new T.Group(); root.add(body); root.scale.setScalar(1.7);
  body.add(new Builder(5).add('ball', PEACH, 0, 0.3, 0, 0.27, 0.26, 0.25, 0, 0, 0, 0.04).add('ball', CREAM, 0, 0.23, 0.085, 0.18, 0.16, 0.18, 0, 0, 0, 0.02)
    .add('ico', '#ff8d86', -0.165, 0.27, 0.18, 0.045, 0.03, 0.03).add('ico', '#ff8d86', 0.165, 0.27, 0.18, 0.045, 0.03, 0.03).add('octa', '#7a3e2e', 0, 0.275, 0.262, 0.022, 0.014, 0.012).mesh());
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new T.Group(); e.position.set(s * 0.092, 0.36, 0.2); e.rotation.y = s * 0.24; body.add(e); eyes.push(e);
    e.add(new Builder(2).add('ball', o.eyes ? o.eyes[s > 0 ? 1 : 0] : '#ffc21f', 0, 0, 0, 0.066, 0.078, 0.04, 0, 0, 0, 0.05).add('ball', o.pupils ? o.pupils[s > 0 ? 1 : 0] : '#2a1626', 0, -0.004, 0.02, 0.038, 0.052, 0.03, 0, 0, 0, 0).add('ico', '#ffffff', 0.02, 0.026, 0.045, 0.015, 0.015, 0.012, 0, 0, 0, 0).mesh(MAT.glow, false));
  }
  const ears = [-1, 1].map((s) => { const e = new T.Group(); e.position.set(s * 0.14, 0.49, -0.01); e.rotation.z = -s * (o.long ? 0.24 : 0.3); if (o.long) e.add(new Builder(4).add('ball', PEACH, 0, 0.23, -0.02, 0.066, 0.29, 0.055, -0.1).add('ico', '#ffb0b8', 0, 0.23, 0.022, 0.036, 0.21, 0.03, -0.1).add('ico', CREAM, 0, 0.47, -0.045, 0.045, 0.07, 0.04).mesh()); else e.add(new Builder(4).add('cone', PEACH, 0, 0.1, 0, 0.078, 0.22, 0.06).add('cone', '#ff9f92', 0, 0.085, 0.024, 0.045, 0.14, 0.03).mesh()); body.add(e); return e; });
  const tail = new T.Group(); tail.position.set(0, 0.2, -0.2); body.add(tail);
  const setTail = (k) => { tail.clear(); const [a, b] = k === 'base' && o.tail ? o.tail : TAILS[k]; tail.add(new Builder(6).add('ico', a, 0, 0.04, -0.08, 0.1, 0.09, 0.11).add('ball', a, 0, 0.13, -0.17, 0.13, 0.12, 0.13).add('ball', a, 0, 0.25, -0.21, 0.14, 0.14, 0.13).add('ico', b, 0, 0.38, -0.18, 0.11, 0.13, 0.1).mesh()); const h = halo(0xffd25a, 1.1, 0); h.position.set(0, 0.24, -0.2); tail.add(h); tail.userData.halo = h; };
  setTail('base');
  const legs = [-1, 1].map((s) => { const l = new T.Group(); l.position.set(s * 0.11, 0.12, 0); l.add(new Builder(8).add('cyl', DEEP, 0, -0.04, 0, 0.055, 0.12, 0.055).add('ico', DEEP, 0, -0.09, 0.035, 0.075, 0.045, 0.1).mesh()); body.add(l); return l; });
  const arms = [-1, 1].map((s) => { const a = new T.Group(); a.position.set(s * 0.245, 0.3, 0.05); a.add(new Builder(9).add('ico', DEEP, 0, -0.06, 0, 0.05, 0.095, 0.05).mesh()); body.add(a); return a; });
  const wear = new T.Group(); body.add(wear);
  const setLook = (k) => {
    wear.clear(); setTail(TAILS[k] ? k : 'base'); if (k === 'mears' && !ears[0].userData.fire) for (const e of ears) { const y = o.long ? 0.47 : 0.24, f = e.userData.fire = new T.Group(), h = halo(0xff7a2a, 0.75, 0.75); h.position.set(0, y, 0); f.add(new Builder(7).add('ico', '#ff7a2a', 0, y - 0.07, -0.03, 0.075, 0.13, 0.065).add('octa', '#ffb347', 0, y + 0.05, -0.04, 0.06, 0.14, 0.05).add('octa', '#fff0a0', 0, y + 0.04, 0, 0.03, 0.09, 0.03).mesh(MAT.glow, false), h); e.add(f); } for (const e of ears) if (e.userData.fire) e.userData.fire.visible = k === 'mears';
    if (k === 'scarf') wear.add(new Builder(1).add('ring', '#e0455a', 0, 0.2, 0.0, 0.24, 0.23, 0.42, PI / 2).add('box', '#c93650', 0.12, 0.12, 0.23, 0.08, 0.17, 0.03, 0.1, 0, 0.2).mesh());
    if (k === 'cape') wear.add(new Builder(1).add('leaf', '#4fae4c', 0, 0.22, -0.21, 0.27, 0.26, 0.05, 0.25).add('leaf', '#93d84f', 0, 0.12, -0.25, 0.2, 0.2, 0.04, 0.3).add('ring', '#7a4d2c', 0, 0.36, 0, 0.21, 0.2, 0.2, PI / 2).mesh());
    if (k === 'dino') wear.add(new Builder(1).add('cap', DINO, 0, 0.47, -0.01, 0.2, 0.15, 0.2).add('box', DINO, 0, 0.49, 0.17, 0.2, 0.05, 0.14).add('spike', '#ffcf5a', 0, 0.66, 0.02, 0.05, 0.13, 0.07).add('spike', '#ffcf5a', 0, 0.6, -0.12, 0.05, 0.13, 0.07, -0.6).add('ico', '#2a1626', -0.09, 0.56, 0.13, 0.025).add('ico', '#2a1626', 0.09, 0.56, 0.13, 0.025).mesh());
    if (k === 'beanie') { wear.add(new Builder(1).add('cap', '#5b8fd6', 0, 0.48, -0.01, 0.2, 0.2, 0.2).add('ring', '#ffffff', 0, 0.49, -0.01, 0.19, 0.19, 0.42, PI / 2).add('ball', '#ffffff', 0, 0.71, -0.01, 0.075).mesh()); }
    if (k === 'pcape') wear.add(new Builder(1).add('leaf', '#2f3d66', 0, 0.24, -0.2, 0.27, 0.27, 0.06, 0.25).add('leaf', '#ffffff', 0, 0.17, -0.235, 0.15, 0.18, 0.04, 0.27).add('ring', '#ffa63d', 0, 0.36, 0, 0.21, 0.2, 0.24, PI / 2).mesh());
    if (k === 'dscarf') wear.add(new Builder(1).add('ring', '#e8713c', 0, 0.21, 0, 0.245, 0.235, 0.55, PI / 2).add('ring', '#ffd27a', 0, 0.25, 0, 0.225, 0.215, 0.22, PI / 2).add('leaf', '#e8713c', -0.14, 0.2, -0.25, 0.08, 0.05, 0.2, 0.5, 0.4).add('leaf', '#c9562a', -0.06, 0.17, -0.27, 0.07, 0.05, 0.22, 0.7, 0.1).mesh());
    if (k === 'explorer') wear.add(new Builder(1).add('drum', '#d9b377', 0, 0.485, 0, 0.27, 0.03, 0.27, 0.06).add('cap', '#e8c88c', 0, 0.5, 0, 0.185, 0.17, 0.185).add('drum', '#8a4b2c', 0, 0.515, 0, 0.192, 0.045, 0.192).add('ico', '#ffc531', 0, 0.55, 0.18, 0.035).mesh());
    if (k === 'ribbon') wear.add(new Builder(1).add('leaf', '#ff5fc4', -0.1, 0.62, 0.02, 0.12, 0.08, 0.04, 0, 0, 0.3).add('leaf', '#ff5fc4', 0.1, 0.62, 0.02, 0.12, 0.08, 0.04, 0, 0, -0.3).add('ico', '#5ff0ff', 0, 0.62, 0.04, 0.045).mesh(MAT.glow, false));
    if (k === 'astro') { wear.add(new Builder(1).add('ring', '#e6ecff', 0, 0.27, 0, 0.27, 0.27, 0.5, PI / 2).add('cyl', '#8f9ccc', 0.2, 0.72, -0.08, 0.015, 0.2, 0.015).add('ico', '#ff5f7a', 0.2, 0.83, -0.08, 0.035).mesh()); const s = new T.Mesh(new T.IcosahedronGeometry(0.37, 2), new T.MeshPhongMaterial({ color: 0xbfeaff, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.22, depthWrite: false })); s.position.set(0, 0.46, 0); s.renderOrder = 3; wear.add(s); }
    if (k === 'labcoat') wear.add(new Builder(1).add('taper', '#ffffff', 0, 0.13, -0.02, 0.27, 0.26, 0.26).add('ring', '#e4e8f0', 0, 0.27, 0, 0.225, 0.215, 0.5, PI / 2).add('ico', '#7a8aa0', 0, 0.2, 0.25, 0.02).add('ico', '#7a8aa0', 0, 0.1, 0.265, 0.02).add('cyl', '#59c8ff', 0.14, 0.22, 0.22, 0.012, 0.09, 0.012).add('cyl', '#ff6d63', 0.17, 0.22, 0.21, 0.012, 0.09, 0.012).mesh());
    if (k === 'goggles') { wear.add(new Builder(1).add('ring', '#7a4d2c', 0, 0.535, 0, 0.205, 0.2, 0.3, PI / 2 - 0.12).add('ring', '#c79a4b', -0.075, 0.565, 0.175, 0.06, 0.06, 0.5, -0.4).add('ring', '#c79a4b', 0.075, 0.565, 0.175, 0.06, 0.06, 0.5, -0.4).mesh(), new Builder(1).add('disc', '#7affc0', -0.075, 0.565, 0.178, 0.052, 0.02, 0.052, PI / 2 - 0.4).add('disc', '#7affc0', 0.075, 0.565, 0.178, 0.052, 0.02, 0.052, PI / 2 - 0.4).mesh(MAT.glow, false)); }
    if (k === 'nightcap') wear.add(new Builder(1).add('ring', '#ffffff', 0, 0.5, -0.01, 0.19, 0.19, 0.45, PI / 2).add('cone', '#5a68d8', 0.02, 0.66, -0.03, 0.19, 0.3, 0.19, -0.15, 0, -0.2).add('cone', '#4a56c0', 0.13, 0.76, -0.08, 0.09, 0.22, 0.09, 0, 0, -1.5).mesh(), new Builder(1).add('ball', '#ffe9a8', 0.25, 0.74, -0.08, 0.05).add('octa', '#ffe9a8', -0.08, 0.62, 0.14, 0.025).add('octa', '#ffe9a8', 0.07, 0.68, 0.11, 0.025).mesh(MAT.glow, false));
    if (k === 'wings') { const b = new Builder(1); for (const s of [-1, 1]) b.add('leaf', '#ffe9a0', s * 0.22, 0.34, -0.24, 0.2, 0.09, 0.03, 0, s * 0.4, s * 0.5).add('leaf', '#8fe9ff', s * 0.18, 0.2, -0.24, 0.14, 0.07, 0.03, 0, s * 0.4, s * -0.2).add('octa', '#ffd75e', s * 0.36, 0.45, -0.28, 0.035); wear.add(b.mesh(MAT.glow, false)); }
    if (k === 'mphones') { const b = new Builder(1), y = 0.5; for (let i = 0; i <= 8; i++) { const a = -PI / 2 + i * PI / 8; b.add('box', '#5a4fb0', Math.sin(a) * 0.25, y - 0.07 + Math.cos(a) * 0.23, -0.02, 0.1, 0.045, 0.08, 0, 0, -a); } const beat = new T.Group(); for (const s of [-1, 1]) { const c = s < 0 ? '#ff5fb0' : '#46d8ff'; b.add('drum', '#2a2560', s * 0.245, y - 0.09, 0, 0.115, 0.09, 0.115, 0, 0, PI / 2); const q = new T.Group(); q.position.set(s * 0.295, y - 0.09, 0); q.add(new Builder(2).add('ring', c, 0, 0, 0, 0.085, 0.085, 0.55, 0, PI / 2).add('disc', '#ffffff', 0, 0, 0, 0.035, 0.02, 0.035, 0, 0, PI / 2).mesh(MAT.glow, false), halo(new T.Color(c), 0.5, 0.45)); beat.add(q); } beat.children[0].children[0].onBeforeRender = () => { const u = G.t % (5 / 9) / (5 / 9); beat.children.forEach((q) => q.scale.setScalar(1 + 0.4 * Math.max(0, 1 - u * 2.4))); }; wear.add(b.mesh(), beat); } // boom, boom, boom
    if (k === 'mcoat') { const b = new Builder(1), n = 12, l = [[0.37, -0.1], [0.31, 0.08], [0.24, 0.24]], P = ([r, y], a, w) => [Math.sin(a) * r, y - w, Math.cos(a) * r - 0.01], c = ['#3a1c66', '#4a2580'].map((q) => new T.Color(q)); for (let j = 0; j < n; j++) { const a = 0.42 + j * (TAU - 0.84) / n, e = a + (TAU - 0.84) / n; for (let k = 0; k < 2; k++) { const w = k ? 0 : (j % 2) * 0.05, w2 = k ? 0 : ((j + 1) % 2) * 0.05; for (const s of [0, 1]) { const A = P(l[k], a, w), B = P(l[k], e, w2), C = P(l[k + 1], e, 0), D = P(l[k + 1], a, 0), q = s ? new T.Color('#c23f80') : c[j % 2]; if (s) { b.tri(A, C, B, q); b.tri(A, D, C, q); } else { b.tri(A, B, C, q); b.tri(A, C, D, q); } } } } b.add('ring', '#5a3398', 0, 0.255, -0.01, 0.235, 0.225, 0.6, PI / 2); wear.add(b.mesh(), new Builder(2).add('octa', '#ffe9a8', 0.21, 0.12, -0.22, 0.034).add('octa', '#9fffe0', -0.14, 0.18, -0.24, 0.03).add('octa', '#ffe9a8', -0.26, 0.02, -0.2, 0.028).add('octa', '#ffe9a8', 0.03, 0.02, -0.35, 0.034).add('octa', '#9fffe0', 0.31, 0.02, 0.08, 0.028).add('octa', '#ffe9a8', -0.31, 0.04, 0.08, 0.028).add('ball', '#ffd75e', 0, 0.24, 0.245, 0.045).mesh(MAT.glow, false)); } // it’s warm now
    if (k === 'mwings') { const b = new Builder(1), g = new Builder(2); g.add('drum', '#ffd75e', 0, 0.25, -0.24, 0.07, 0.05, 0.07, PI / 2); for (const s of [-1, 1]) for (const [a, l, w, c] of [[0.72, 0.74, 0.06, '#ffd75e'], [1.2, 0.62, 0.055, '#ff8ad0'], [1.7, 0.46, 0.05, '#8fd8ff']]) { const x = Math.sin(a) * s, y = Math.cos(a); g.add('box', c, x * l * 0.45, 0.25 + y * l * 0.45, -0.25, w, l * 0.86, 0.025, 0, 0, -a * s).add('spike', c, x * l * 0.98, 0.25 + y * l * 0.98, -0.25, w * 1.9, l * 0.3, 0.03, 0, 0, -a * s); } b.add('ring', '#c98f3a', 0, 0.25, -0.24, 0.09, 0.09, 0.5); const h = halo(0xffd25a, 0.9, 0.35); h.position.set(0, 0.28, -0.28); wear.add(b.mesh(), g.mesh(MAT.glow, false), h); }
    if (k === 'mcrown') { const y = 0.52, b = new Builder(1), g = new Builder(2), C = ['#a06bff', '#ff8a3a', '#6fd8ff', '#ffd23f', '#ff6fc0', '#7affa0', '#ffffff']; b.add('ring', '#3a2a9c', 0, y, -0.02, 0.19, 0.19, 0.62, PI / 2).add('ring', '#ffc531', 0, y + 0.045, -0.02, 0.195, 0.195, 0.26, PI / 2).add('ring', '#ffc531', 0, y - 0.035, -0.02, 0.195, 0.195, 0.26, PI / 2); for (let i = 0; i < 7; i++) { const a = i * TAU / 7, x = Math.sin(a) * 0.195, z = Math.cos(a) * 0.195 - 0.02, t = i ? 0.15 : 0.22; b.add('spike', '#ffd75e', x, y + 0.05 + t / 2, z, 0.05, t, 0.04, 0, a); g.add('octa', C[i], x * 1.02, y + 0.09 + t, z * 1.02, i ? 0.03 : 0.045, i ? 0.045 : 0.07, i ? 0.03 : 0.045); } const h = halo(0xc9a0ff, 1.1, 0.5); h.position.set(0, y + 0.18, 0); wear.add(b.mesh(), g.mesh(MAT.glow, false), h); }
    if (k === 'mkey') { const m = new T.Group(); wear.add(new Builder(1).add('drum', '#5a3f9c', 0, 0.5, -0.03, 0.12, 0.05, 0.12).add('drum', '#ffc531', 0, 0.535, -0.03, 0.07, 0.05, 0.07).mesh()); const q = new Builder(2).add('cyl', '#e0a030', 0, 0.07, 0, 0.028, 0.18, 0.028); for (const s of [-1, 1]) q.add('ring', '#ffc531', s * 0.115, 0.2, 0, 0.09, 0.075, 0.42, 0, 0, 0, 0.04); q.add('box', '#ffd75e', 0, 0.19, 0, 0.09, 0.08, 0.05).add('octa', '#c98bff', 0, 0.19, 0.03, 0.03).add('octa', '#c98bff', 0, 0.19, -0.03, 0.03); m.add(q.mesh()); m.position.set(0, 0.54, -0.03); m.children[0].onBeforeRender = () => { m.rotation.y = G.t * 2.4; }; wear.add(m); } // it goes round and round
    if (k === 'mbell') { const y = 0.2, h = halo(0x9fe0ff, 0.7, 0.5); h.position.set(0, y - 0.1, 0.25); wear.add(new Builder(1).add('ring', '#3f4ec4', 0, y, 0, 0.25, 0.24, 0.36, PI / 2 + 0.12).add('ico', '#6f7ff0', -0.07, y - 0.015, 0.235, 0.05, 0.034, 0.024).add('ico', '#6f7ff0', 0.07, y - 0.015, 0.235, 0.05, 0.034, 0.024).add('ball', '#f5b92e', 0, y - 0.085, 0.262, 0.07, 0.07, 0.062, 0, 0, 0, 0.04).add('ring', '#ffe08a', 0, y - 0.1, 0.262, 0.072, 0.066, 0.12, PI / 2).add('ico', '#4a2f1a', 0, y - 0.145, 0.275, 0.022).mesh(), new Builder(1).add('octa', '#e4fbff', 0, y - 0.075, 0.33, 0.026, 0.034, 0.008).add('octa', '#bff0ff', 0.17, y + 0.02, 0.17, 0.018).add('octa', '#bff0ff', -0.17, y + 0.02, 0.17, 0.018).mesh(MAT.glow, false), h); }
    if (k === 'mcape') wear.add(new Builder(1).add('leaf', '#2a1c6e', 0, 0.2, -0.21, 0.31, 0.31, 0.06, 0.28).add('leaf', '#5a3ab4', 0, 0.12, -0.26, 0.23, 0.24, 0.05, 0.34).add('ring', '#c9b8ff', 0, 0.37, 0, 0.215, 0.205, 0.32, PI / 2).mesh(), new Builder(1).add('octa', '#ffe9a8', 0, 0.36, 0.215, 0.045).add('octa', '#ffe9a8', -0.1, 0.24, -0.285, 0.028).add('octa', '#ffe9a8', 0.09, 0.15, -0.32, 0.032).add('octa', '#ffe9a8', 0.0, 0.05, -0.345, 0.024).add('octa', '#ffe9a8', 0.13, 0.3, -0.26, 0.02).mesh(MAT.glow, false));
    if (k === 'cheese') wear.add(new Builder(1).add('drum', '#ffd34f', 0, 0.56, 0, 0.2, 0.13, 0.2).add('ico', '#e8a92e', 0.08, 0.56, 0.17, 0.04).add('ico', '#e8a92e', -0.1, 0.59, 0.15, 0.03).add('ico', '#e8a92e', -0.03, 0.53, 0.185, 0.03).add('ico', '#e8a92e', 0.05, 0.63, 0.03, 0.045).add('ico', '#e8a92e', 0.17, 0.57, -0.06, 0.035).mesh());
    if (k === 'hat') wear.add(new Builder(1).add('cap', '#8a5a34', 0, 0.5, 0, 0.19, 0.13, 0.19).add('drum', '#6f4527', 0, 0.51, 0, 0.2, 0.035, 0.2).add('cyl', '#5a3820', 0.01, 0.66, 0, 0.022, 0.09, 0.022, 0, 0, 0.25).mesh());
  };
  const shadow = blob(0.42); // not a child of the body: it marks exactly where Mallow will land
  return { root, body, eyes, ears, tail, legs, arms, setLook, shadow };
}

// ---------- animals and villagers ----------
function makeCritter(o) {
  const root = new T.Group(), body = new T.Group(); root.add(body); const b = new Builder(o.seed || 11), c = o.c, d = o.c2 || '#fff1dc', S = [-1, 1];
  b.add('ball', c, 0, 0.42, 0, 0.42, 0.4, 0.42).add('ball', d, 0, 0.34, 0.14, 0.3, 0.28, 0.32, 0, 0, 0, 0.03);
  const hy = o.tall ? 0.98 : 0.86; b.add('ball', c, 0, hy, 0.06, 0.33, 0.31, 0.32);
  if (o.face) b.add('ball', o.face, 0, hy - 0.05, 0.14, 0.26, 0.22, 0.27, 0, 0, 0, 0.03);
  for (const s of S) {
    b.add('ico', '#2a1626', s * 0.13, hy + 0.04, 0.37, 0.05, 0.065, 0.035, 0, 0, 0, 0).add('ico', '#ffffff', s * 0.13 + 0.015, hy + 0.065, 0.4, 0.016, 0.016, 0.012, 0, 0, 0, 0);
    if (o.ears === 'point') b.add('cone', c, s * 0.2, hy + 0.34, 0.02, 0.09, 0.24, 0.07, 0, 0, -s * 0.25);
    if (o.ears === 'round') b.add('ico', d, s * 0.23, hy + 0.25, 0, 0.1);
    if (o.frog) b.add('ico', c, s * 0.15, hy + 0.26, 0.1, 0.12).add('ico', '#fff6c8', s * 0.15, hy + 0.28, 0.18, 0.07, 0.07, 0.06).add('ico', '#2a1626', s * 0.15, hy + 0.28, 0.23, 0.03);
    b.add('ico', o.foot || c, s * 0.17, 0.06, 0.12, 0.12, 0.07, 0.17);
  }
  if (o.beak) b.add('spike', o.beak, 0, hy - 0.05, 0.46, 0.09, 0.2, 0.06, PI / 2, PI / 4);
  if (o.bill) b.add('box', o.bill, 0, hy - 0.06, 0.44, 0.2, 0.06, 0.2);
  if (o.nose) b.add('ico', '#ff8fa8', 0, hy - 0.02, 0.42, 0.06);
  if (o.spikes) for (let i = 0; i < 22; i++) { const a = -PI * 0.9 + (i % 6) * 0.36 * PI, y = 0.35 + Math.floor(i / 6) * 0.22; b.add('spike', o.spikes, Math.sin(a + PI) * -0.33, y + 0.1, -0.22 - Math.cos(a * 0.5) * 0.12, 0.08, 0.34, 0.08, -1.1, 0, Math.sin(a) * 0.5); }
  if (o.bushy) b.add('ball', c, 0, 0.62, -0.46, 0.2, 0.36, 0.2, 0.25).add('ico', d, 0, 0.96, -0.5, 0.17, 0.2, 0.15);
  if (o.tail) b.add('spike', c, 0, 0.46, -0.46, 0.13, 0.36, 0.06, -1.9);
  if (o.shell) b.add('ball', o.shell, 0, 0.62, -0.18, 0.46, 0.46, 0.44, 0, 0, 0, 0.12).add('ball', '#f0c890', 0, 0.68, -0.34, 0.3, 0.32, 0.34, 0, 0, 0, 0.1);
  if (o.tuft) b.add('spike', c, 0, hy + 0.36, 0, 0.05, 0.2, 0.05, -0.4);
  if (o.brow) for (const s of S) b.add('spike', o.brow, s * 0.17, hy + 0.27, 0.12, 0.07, 0.26, 0.07, 0.3, 0, -s * 0.7);
  if (o.apron) b.add('box', o.apron, 0, 0.36, 0.42, 0.36, 0.34, 0.05, -0.12).add('cap', '#ffffff', 0, hy + 0.24, 0, 0.23, 0.26, 0.23);
  if (o.hat) b.add('drum', o.hat, 0, hy + 0.27, 0, 0.3, 0.04, 0.3).add('taper', o.hat, 0, hy + 0.42, 0, 0.19, 0.28, 0.19).add('drum', '#ffc928', 0, hy + 0.32, 0, 0.2, 0.06, 0.2);
  if (o.specs) for (const s of S) b.add('ring', '#c79a3b', s * 0.13, hy + 0.04, 0.4, 0.09, 0.09, 0.06);
  if (o.shawl) b.add('ring', o.shawl, 0, 0.63, 0, 0.34, 0.33, 0.6, PI / 2);
  body.add(b.mesh());
  const wings = o.wings ? S.map((s) => { const w = new T.Group(); w.position.set(s * 0.38, 0.52, -0.02); w.add(one('ico', c, s * 0.06, -0.06, 0, 0.1, 0.26, 0.22).mesh()); body.add(w); return w; }) : [];
  root.scale.setScalar(o.s || 1);
  return { root, body, wings };
}
const CAST = {
  wren: { name: 'Wren', c: '#c9824e', c2: '#ffe3bd', beak: '#ffae3d', tail: 1, wings: 1, tuft: 1, s: 0.8 },
  burr: { name: 'Elder Burr', c: '#b98d63', c2: '#f5dfc2', face: '#f5dfc2', spikes: '#74503a', nose: 1, s: 1.15, hat: '#466b4f' },
  tansy: { name: 'Tansy', c: '#6d5a72', c2: '#a58fa8', nose: 1, apron: '#fff4e4', s: 1.05 },
  pip: { name: 'Pip', c: '#cf6c37', c2: '#ffdfba', ears: 'point', bushy: 1, s: 0.85 },
  pom: { name: 'Pom', c: '#e39a4e', c2: '#fff0d4', ears: 'point', bushy: 1, s: 0.85, shawl: '#5b8fd6' },
  moss: { name: 'Mama Mossbell', c: '#66b86b', c2: '#f6f2b0', frog: 1, s: 1.25, shawl: '#b066c9' },
  hoo: { name: 'Professor Hoo', c: '#8f6b4c', c2: '#ecd3ad', face: '#f6e5c8', beak: '#f0a63a', wings: 1, brow: '#6d4e36', specs: 1, tall: 1, s: 1.2 },
};
const FREED = {
  puddle: { c: '#fff7e2', c2: '#ffffff', bill: '#ff9f33', foot: '#ff9f33', tail: 1, wings: 1, s: 0.75 },
  spitter: { c: '#7cc95a', c2: '#f3f5b5', frog: 1, s: 0.8 },
  shell: { c: '#e9c79c', c2: '#fff0d6', shell: '#c4688f', s: 0.95 },
};

// ---------- the fox-rabbit ----------
function makeFox(gold = 0.25) {
  const root = new T.Group(), body = new T.Group(); root.add(body); const b = new Builder(21), fur = new T.Color('#8f7fa6').lerp(new T.Color('#ffc95c'), gold), pale = new T.Color('#cfc3dd').lerp(new T.Color('#fff2cf'), gold), F = '#' + fur.getHexString(), P = '#' + pale.getHexString(), S = [-1, 1];
  b.add('ball', F, 0, 0.75, -0.1, 0.42, 0.42, 0.62, 0.2).add('ball', P, 0, 0.72, 0.25, 0.32, 0.36, 0.34).add('ball', F, 0, 1.32, 0.38, 0.38, 0.35, 0.36).add('ball', P, 0, 1.22, 0.62, 0.2, 0.15, 0.22).add('ico', '#3b2440', 0, 1.27, 0.84, 0.05);
  for (const s of S) {
    b.add('ico', P, s * 0.3, 1.2, 0.45, 0.15, 0.13, 0.15);
    b.add('ball', F, s * 0.2, 1.95, 0.22, 0.11, 0.5, 0.09, -0.25, 0, -s * 0.22).add('ico', '#e6a5c0', s * 0.2, 1.93, 0.29, 0.06, 0.36, 0.05, -0.25, 0, -s * 0.22);
    b.add('taper', F, s * 0.2, 0.3, 0.2, 0.1, 0.6, 0.1).add('taper', F, s * 0.25, 0.3, -0.45, 0.13, 0.6, 0.15);
    b.add('octa', '#2c1538', s * 0.3, 0.95, -0.15, 0.03, 0.24, 0.14, 0.5).add('octa', '#2c1538', s * 0.34, 0.62, -0.35, 0.03, 0.2, 0.08, -0.6);
  }
  b.add('octa', '#2c1538', 0.13, 1.6, 0.6, 0.03, 0.16, 0.04, 0.4, 0, 0.4);
  body.add(b.mesh());
  body.add(new Builder(2).add('ball', '#59c8ff', -0.17, 1.38, 0.68, 0.085, 0.1, 0.05).add('ball', '#0d2340', -0.17, 1.375, 0.72, 0.045, 0.06, 0.03).add('ico', '#ffffff', -0.15, 1.42, 0.745, 0.02).add('ball', '#1d0f2b', 0.17, 1.38, 0.68, 0.085, 0.1, 0.05).add('octa', '#fff3c2', 0.17, 1.38, 0.735, 0.025, 0.045, 0.01).add('octa', '#fff3c2', 0.17, 1.38, 0.735, 0.045, 0.02, 0.01).mesh(MAT.glow, false));
  const tail = new T.Group(); tail.position.set(0, 0.85, -0.65); tail.add(new Builder(4).add('ball', F, 0, 0.15, -0.3, 0.22, 0.24, 0.42, 0.5).add('ball', F, 0, 0.45, -0.68, 0.28, 0.32, 0.42, 0.8).add('ball', P, 0, 0.85, -0.9, 0.2, 0.36, 0.26, 0.4).mesh()); body.add(tail);
  const h = halo(0xffd890, 5, 0.35); h.position.y = 1; root.add(h);
  return { root, body, tail };
}

// ---------- the Murk ----------
function makeMurk(kind) {
  const root = new T.Group(), body = new T.Group(); root.add(body); const parts = {};
  const g = (n, x, y, z, sx, sy, sz) => { const m = new T.Mesh(SHARED[n], MAT.goo); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; body.add(m); return m; };
  const eyes = (y, z, sp, s) => { const b = new Builder(1); for (const k of [-1, 1]) b.add('ball', '#e9d2ff', k * sp, y, z, 0.13 * s, 0.17 * s, 0.07 * s, 0, 0, k * 0.25, 0).add('ball', '#8a2be0', k * sp * 0.9, y - 0.01, z + 0.055 * s, 0.06 * s, 0.09 * s, 0.04 * s, 0, 0, 0, 0); const m = b.mesh(MAT.glow, false); body.add(m); return m; };
  if (kind === 'puddle') { g('round', 0, 0.42, 0, 0.72, 0.55, 0.72); g('round', 0, 0.1, 0, 1.0, 0.16, 1.0); eyes(0.62, 0.58, 0.22, 1.1); }
  if (kind === 'spitter') { g('round', 0, 0.6, 0, 0.75, 0.62, 0.72); g('round', 0, 0.1, 0, 0.95, 0.14, 0.95); parts.cheeks = [g('round', -0.5, 0.5, 0.35, 0.22, 0.22, 0.22), g('round', 0.5, 0.5, 0.35, 0.22, 0.22, 0.22)]; g('round', -0.3, 1.15, 0.1, 0.24, 0.24, 0.24); g('round', 0.3, 1.15, 0.1, 0.24, 0.24, 0.24); eyes(1.18, 0.3, 0.3, 1.2); }
  if (kind === 'shell') { g('round', 0, 0.35, 0.3, 0.6, 0.36, 0.8); g('round', 0, 0.62, 0.85, 0.32, 0.34, 0.32); parts.shell = new Builder(7).add('ball', '#8d4c79', 0, 0.85, -0.2, 0.85, 0.82, 0.85, 0, 0, 0, 0.16).add('ball', '#c97aa0', 0, 1.0, -0.42, 0.55, 0.6, 0.65, 0, 0, 0, 0.14).add('spike', '#5a2c55', 0, 1.75, -0.2, 0.16, 0.5, 0.16).add('spike', '#5a2c55', 0.6, 1.35, -0.3, 0.14, 0.45, 0.14, 0, 0, -0.9).add('spike', '#5a2c55', -0.6, 1.35, -0.3, 0.14, 0.45, 0.14, 0, 0, 0.9).mesh(); body.add(parts.shell); eyes(0.72, 1.14, 0.15, 0.9); }
  root.add(Object.assign(blob(0.95), {})); root.children[1].position.y = 0.04;
  return { root, body, parts };
}
const SHARED = { round: new T.IcosahedronGeometry(1, 2), big: new T.IcosahedronGeometry(1, 5), ball: new T.IcosahedronGeometry(1, 1) };
function makeBoss() {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const g = (n, x, y, z, sx, sy, sz, mat = MAT.bossGoo, p = body) => { const m = new T.Mesh(SHARED[n], mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; p.add(m); return m; };
  g('big', 0, 3.6, 0, 5.2, 4.8, 4.4); g('big', 0, 0.3, 0, 6.8, 0.9, 5.8); g('big', -3.6, 6.2, -1, 1.5, 1.9, 1.5); g('big', 3.4, 6.6, -1, 1.7, 2.2, 1.6); g('big', 0.3, 7.9, -0.8, 1.4, 1.8, 1.4);
  const arms = [-1, 1].map((s) => { const a = new T.Group(); a.position.set(s * 4.6, 3.6, 1); g('round', s * 0.9, -0.6, 0.6, 1.2, 1.6, 1.2, MAT.goo, a); g('round', s * 1.3, -2.1, 1.4, 1.4, 1.2, 1.5, MAT.goo, a); body.add(a); return a; });
  const cheeks = [-1, 1].map((s) => g('round', s * 2.5, 3.0, 3.1, 1.0, 0.9, 0.9, MAT.goo));
  const face = new T.Group(); body.add(face);
  const lids = [], eb = new Builder(1); for (const s of [-1, 1]) eb.add('ball', '#f0dcff', s * 1.65, 5.1, 3.95, 0.95, 1.15, 0.4, -0.3, s * 0.3, s * 0.2, 0.02).add('ball', '#8a2be0', s * 1.5, 5.0, 4.3, 0.46, 0.68, 0.25, -0.3, s * 0.3, 0, 0.05).add('ico', '#ffffff', s * 1.5 + 0.16, 5.3, 4.55, 0.14); const eyes = eb.mesh(MAT.glow, false); face.add(eyes);
  const dizzy = new Builder(1); for (const s of [-1, 1]) dizzy.add('box', '#f0dcff', s * 1.6, 5.05, 4.35, 1.6, 0.28, 0.14, -0.3, 0, 0.7).add('box', '#f0dcff', s * 1.6, 5.05, 4.35, 1.6, 0.28, 0.14, -0.3, 0, -0.7); const dz = dizzy.mesh(MAT.glow, false); dz.visible = false; face.add(dz);
  const mouth = new T.Group(); mouth.position.set(0, 2.9, 4.5); body.add(mouth);
  mouth.add(new Builder(1).add('drum', '#0a0310', 0, 0, 0, 1.5, 0.3, 1.0, PI / 2, 0, 0, 0).add('ball', '#4fc3ea', 0, -0.35, 0.05, 0.9, 0.35, 0.16, 0, 0, 0, 0.2).mesh(MAT.glow, false));
  const teeth = new Builder(2); for (let i = 0; i < 5; i++) teeth.add('spike', '#d8c6ee', (i - 2) * 0.52, 0.82 - Math.abs(i - 2) * 0.1, 0.2, 0.18, 0.42, 0.12, PI); mouth.add(teeth.mesh(MAT.solid, false));
  const cr = new Builder(9); [[-3.4, 3.8, 2.4], [3.7, 2.4, 2.4], [2.8, 6.9, 1.6], [-1.8, 7.6, 1.2], [-4.4, 1.9, 1.8], [4.4, 5, 1]].forEach(([x, y, z], i) => cr.add('octa', ['#7fe0ff', '#b9f1ff', '#6cc0ff'][i % 3], x, y, z, 0.35, 1.0, 0.35, 0.6, i, x * 0.16)); body.add(cr.mesh(MAT.glow, false));
  return { root, body, arms, cheeks, mouth, eyes, dizzy: dz };
}
function makeGem() { const g = new T.Group(); g.add(new Builder(3).add('octa', '#7ff0ff', 0, 0, 0, 0.42, 0.62, 0.42, 0, 0, 0, 0.25).add('octa', '#ffffff', 0, 0, 0, 0.28, 0.72, 0.28, 0, 0.78, 0, 0.1).mesh(MAT.glow, false)); g.add(halo(0x7fe8ff, 3.2, 0.8)); return g; }
function makeRock() { return new Builder(8).add('rock', '#a8a3b5', 0, 0, 0, 0.42, 0.38, 0.42, 0.4, 0.3, 0, 0.14).mesh(); }
function makeLight(i = 0) { const g = new T.Group(), c = ['#ffd75e', '#ffb8dc', '#8fe9ff'][i]; const core = new Builder(3).add('octa', c, 0, 0, 0, 0.34, 0.5, 0.34, 0, 0, 0, 0.2).add('octa', '#fffbe8', 0, 0, 0, 0.2, 0.62, 0.2, 0, 0.8, 0).mesh(MAT.glow, false); g.add(core, halo(new T.Color(c), 4.5, 0.85)); const r = one('ring', '#fff3c2', 0, 0, 0, 0.72, 0.72, 0.35).mesh(MAT.glow, false); g.add(r); g.userData = { core, ring: r }; return g; }
