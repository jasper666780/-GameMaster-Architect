// Sky dome (gradient, sun, moon, stars), low-poly clouds, and the day/night
// cycle that drives every light and colour in the scene.
import * as THREE from 'three';
import { LP, G, mat } from '../core/lowpoly.js';
import { RNG, clamp, lerp, smoothstep } from '../core/math.js';

const skyVert = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane
  }
`;
const skyFrag = /* glsl */`
  uniform vec3 uZenith, uHorizon, uSunColor, uSunDir, uMoonDir;
  uniform float uNight, uTime;
  varying vec3 vDir;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
  float vn(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float a = mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y);
    float b = mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y);
    return mix(a, b, f.z);
  }
  void main() {
    vec3 d = normalize(vDir);
    float e = d.y;
    float t = pow(clamp(e, 0.0, 1.0), 0.55);
    vec3 col = mix(uHorizon, uZenith, t);
    if (e < 0.0) col = mix(uHorizon, uHorizon * 0.75, clamp(-e * 4.0, 0.0, 1.0));
    float day = 1.0 - uNight;
    // sunrise / sunset: a warm band of light along the horizon, strongest towards the sun
    float low = (1.0 - smoothstep(0.02, 0.42, uSunDir.y)) * smoothstep(-0.32, -0.02, uSunDir.y);
    vec2 sh = normalize(uSunDir.xz + 1e-4);
    float az = dot(normalize(d.xz + 1e-4), sh) * 0.5 + 0.5;
    float band = exp(-max(e, 0.0) * 7.0) * (1.0 - smoothstep(0.0, 0.25, -e));
    vec3 warm = mix(vec3(1.0, 0.42, 0.22), vec3(1.0, 0.72, 0.36), az);
    col = mix(col, warm, clamp(low * band * pow(az, 2.2) * 0.75, 0.0, 0.85));
    col += vec3(0.55, 0.25, 0.4) * low * band * (1.0 - az) * 0.12;
    // sun: wide glow + tight halo + disc, more orange when low
    float sd = dot(d, uSunDir);
    vec3 sc = mix(uSunColor, vec3(1.0, 0.55, 0.25), low * 0.7);
    col += sc * pow(max(sd, 0.0), 8.0) * (0.3 + low * 0.35) * day;
    col += sc * pow(max(sd, 0.0), 120.0) * 0.6 * day;
    float disc = smoothstep(0.9986, 0.9990, sd);
    vec3 discCol = mix(vec3(1.0, 0.97, 0.88) * 1.6, vec3(1.0, 0.62, 0.32) * 1.5, low);
    col = mix(col, discCol, disc * day * step(-0.05, uSunDir.y));
    // moon: halo, disc with soft shading and a few maria
    float md = dot(d, uMoonDir);
    col += vec3(0.6, 0.72, 1.0) * pow(max(md, 0.0), 40.0) * 0.16 * uNight;
    col += vec3(0.75, 0.82, 1.0) * pow(max(md, 0.0), 400.0) * 0.25 * uNight;
    float moon = smoothstep(0.99925, 0.99945, md);
    vec3 mt = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
    vec3 mb = cross(mt, uMoonDir);
    vec2 mu = vec2(dot(d, mt), dot(d, mb)) * 30.0;
    float maria = smoothstep(0.55, 0.75, vn(vec3(mu * 1.8, 3.0)));
    float lit = 0.82 + 0.18 * smoothstep(-0.9, 0.9, mu.x);
    col = mix(col, vec3(0.93, 0.95, 1.0) * lit * (1.0 - maria * 0.18), moon * uNight);
    // stars: two sizes, a little colour, twinkling; a faint milky way band
    if (uNight > 0.01 && e > -0.02) {
      float fade = uNight * smoothstep(-0.02, 0.22, e);
      vec3 cell = floor(d * 170.0);
      float h = hash(cell);
      float star = step(0.9972, h) * (0.6 + 0.4 * sin(uTime * (2.0 + h * 4.0) + h * 100.0));
      vec3 cell2 = floor(d * 70.0);
      float h2 = hash(cell2 + 17.0);
      float big = step(0.9988, h2) * (0.8 + 0.2 * sin(uTime * 1.7 + h2 * 50.0));
      vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), fract(h * 37.0));
      col += tint * (star * 0.9 + big * 1.3) * fade;
      float mw = exp(-pow(dot(d, normalize(vec3(0.35, 0.25, 0.9))), 2.0) * 14.0);
      float cloud = vn(d * 9.0) * 0.6 + vn(d * 23.0) * 0.4;
      col += vec3(0.42, 0.45, 0.7) * mw * smoothstep(0.35, 0.85, cloud) * 0.22 * fade;
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Key frames by hour: zenith, horizon, sun/moon light colour+intensity, hemi sky, hemi ground, hemi intensity
const KEYS = [
  { h: 0, z: 0x0b1733, hz: 0x1d3157, lc: 0xa8bcff, li: 0.85, hs: 0x5d74b2, hg: 0x262d46, hi: 0.98 },
  { h: 4.5, z: 0x111d3d, hz: 0x2b3660, lc: 0xa8bcff, li: 0.75, hs: 0x5d74b2, hg: 0x262d46, hi: 0.95 },
  { h: 5.5, z: 0x2a3d73, hz: 0xb87a86, lc: 0xffa070, li: 0.25, hs: 0x7a86b8, hg: 0x4a3a40, hi: 0.7 },
  { h: 6.5, z: 0x5a92d6, hz: 0xffc48e, lc: 0xffb478, li: 1.6, hs: 0xb8c8ec, hg: 0x8a6c50, hi: 0.98 },
  { h: 8.5, z: 0x3f9bf0, hz: 0xbfe5ff, lc: 0xfff0d6, li: 2.6, hs: 0xc4e2ff, hg: 0x8f8060, hi: 1.0 },
  { h: 12, z: 0x3398f5, hz: 0xc6ecff, lc: 0xfffaf0, li: 2.9, hs: 0xc8e6ff, hg: 0x948463, hi: 1.05 },
  { h: 16.5, z: 0x4097ea, hz: 0xd4ecff, lc: 0xfff0d8, li: 2.6, hs: 0xc6e0ff, hg: 0x948060, hi: 1.0 },
  { h: 18.3, z: 0x5a7fc8, hz: 0xffbb80, lc: 0xffa860, li: 1.8, hs: 0xc4c0e4, hg: 0x9a7050, hi: 1.02 },
  { h: 19.3, z: 0x3c4c94, hz: 0xff8a66, lc: 0xff8050, li: 0.6, hs: 0x9a94cc, hg: 0x5e4450, hi: 0.86 },
  { h: 20.3, z: 0x16224a, hz: 0x4a3c6a, lc: 0xa8bcff, li: 0.5, hs: 0x5e70a8, hg: 0x2a2840, hi: 0.88 },
  { h: 21.5, z: 0x0b1733, hz: 0x1d3157, lc: 0xa8bcff, li: 0.85, hs: 0x5d74b2, hg: 0x262d46, hi: 0.98 },
  { h: 24, z: 0x0b1733, hz: 0x1d3157, lc: 0xa8bcff, li: 0.85, hs: 0x5d74b2, hg: 0x262d46, hi: 0.98 },
];

export const HOURS_PER_SECOND = 1 / 20; // 1 in-game hour = 20 real seconds (8 min per day)
export const NIGHT_START = 20, NIGHT_END = 5;

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.uniforms = {
      uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3() }, uNight: { value: 0 }, uTime: { value: 0 },
    };
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(450, 3), new THREE.ShaderMaterial({
      vertexShader: skyVert, fragmentShader: skyFrag, uniforms: this.uniforms,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    dome.name = 'sky';
    this.dome = dome;
    scene.add(dome);

    // Lights
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(this.hemi);

    scene.fog = new THREE.Fog(0xbfe6ff, 90, 420);

    this.clouds = this.buildClouds();
    scene.add(this.clouds);

    this.hour = 7;
    this.day = 1;
    this.state = {
      zenith: new THREE.Color(), horizon: new THREE.Color(), light: new THREE.Color(),
      hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
      sunDir: new THREE.Vector3(), moonDir: new THREE.Vector3(), lightDir: new THREE.Vector3(),
      intensity: 1, hemiI: 1, night: 0, daylight: 1,
    };
    this._a = new THREE.Color(); this._b = new THREE.Color();
  }

  buildClouds() {
    const rng = new RNG(4242);
    const group = new THREE.Group();
    const mat0 = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: 0xffffff, emissiveIntensity: 0.25 });
    this.cloudMat = mat0;
    for (let i = 0; i < 26; i++) {
      const lp = new LP(100 + i);
      const blobs = rng.int(3, 7);
      for (let b = 0; b < blobs; b++) {
        const r = rng.range(5, 10) * (1 - Math.abs(b - (blobs - 1) / 2) / blobs * 0.6);
        lp.add(G.ico(r, 0), 0xffffff, { p: [b * 7 - blobs * 3.5 + rng.range(-2, 2), rng.range(-0.5, 2.5), rng.range(-4, 4)], s: [1, 0.55, 0.8], jitter: 1.5, shade: 0.06 });
      }
      // flat grey-ish underside
      lp.add(G.box(blobs * 7, 1.2, 7), 0xdfe4ec, { p: [0, -1.4, 0], jitter: 1.2, shade: 0.04 });
      const m = new THREE.Mesh(lp.build(), mat0);
      const a = rng.range(0, Math.PI * 2), rad = i < 10 ? rng.range(260, 380) : rng.range(150, 320);
      m.position.set(Math.cos(a) * rad, i < 10 ? rng.range(32, 50) : rng.range(60, 95), Math.sin(a) * rad);
      m.rotation.y = rng.range(0, Math.PI);
      m.scale.setScalar(rng.range(0.8, 1.6));
      m.layers.set(1); // not mirrored in the water reflection
      group.add(m);
    }
    group.name = 'clouds';
    return group;
  }

  get isNight() { return this.hour >= NIGHT_START || this.hour < NIGHT_END; }

  advance(dt) {
    this.hour += dt * HOURS_PER_SECOND;
    if (this.hour >= 24) { this.hour -= 24; this.day += 1; }
  }

  sample(hour) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
    const k0 = KEYS[i], k1 = KEYS[i + 1];
    const t = clamp((hour - k0.h) / (k1.h - k0.h), 0, 1);
    const s = this.state;
    s.zenith.set(k0.z).lerp(this._a.set(k1.z), t);
    s.horizon.set(k0.hz).lerp(this._a.set(k1.hz), t);
    s.light.set(k0.lc).lerp(this._a.set(k1.lc), t);
    s.hemiSky.set(k0.hs).lerp(this._a.set(k1.hs), t);
    s.hemiGround.set(k0.hg).lerp(this._a.set(k1.hg), t);
    s.intensity = lerp(k0.li, k1.li, t);
    s.hemiI = lerp(k0.hi, k1.hi, t);
    // sun arc: rises 6:00 east (+x), sets 19:00 west
    const sa = (hour - 6) / 13 * Math.PI;
    s.sunDir.set(Math.cos(sa), Math.sin(sa) * 0.92, 0.38).normalize();
    // moon arc over the night (19:30 -> 5:30)
    let nh = hour < 12 ? hour + 24 : hour;
    const ma = (nh - 19.5) / 10 * Math.PI;
    s.moonDir.set(Math.cos(ma), Math.sin(ma) * 0.85 + 0.12, -0.45).normalize();
    s.night = 1 - smoothstep(4.8, 6.3, hour) + smoothstep(19.0, 20.6, hour);
    s.night = clamp(s.night, 0, 1);
    s.daylight = 1 - s.night;
    // the shadow-casting light follows the sun by day, the moon by night
    const useSun = hour > 5.6 && hour < 19.6;
    s.lightDir.copy(useSun ? s.sunDir : s.moonDir);
    // fade intensity near the swap so there is no pop
    const swapFade = useSun ? smoothstep(5.6, 6.1, hour) * (1 - smoothstep(19.1, 19.6, hour)) : smoothstep(19.6, 20.2, hour) + (1 - smoothstep(5.0, 5.6, hour)) * (hour < 12 ? 1 : 0);
    s.intensity *= clamp(swapFade, 0, 1);
    return s;
  }

  update(dt, camera, focus, elapsed) {
    const s = this.sample(this.hour);
    const u = this.uniforms;
    u.uZenith.value.copy(s.zenith); u.uHorizon.value.copy(s.horizon);
    u.uSunColor.value.copy(s.light).lerp(this._b.set(0xffe2b0), 0.3);
    u.uSunDir.value.copy(s.sunDir); u.uMoonDir.value.copy(s.moonDir);
    u.uNight.value = s.night; u.uTime.value = elapsed;
    this.dome.position.copy(camera.position);

    this.sun.color.copy(s.light);
    this.sun.intensity = s.intensity;
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiI;
    this.scene.fog.color.copy(s.horizon).lerp(s.zenith, 0.15);

    // shadow camera follows the focus point, snapped to texels to avoid shimmer
    const texel = 84 / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx + s.lightDir.x * 100, focus.y + Math.max(0.15, s.lightDir.y) * 100, fz + s.lightDir.z * 100);
    this.sun.target.updateMatrixWorld();

    // clouds drift and pick up sunset tints
    this.clouds.rotation.y += dt * 0.004;
    this.clouds.position.set(camera.position.x * 0.9, 0, camera.position.z * 0.9);
    const low = (1 - smoothstep(0.02, 0.42, s.sunDir.y)) * smoothstep(-0.32, -0.02, s.sunDir.y);
    this.cloudMat.color.copy(s.hemiSky).lerp(this._b.set(0xffffff), 0.45 * s.daylight + 0.1);
    this.cloudMat.emissive.copy(s.horizon).lerp(this._b.set(0xff9a6a), low * 0.5);
    this.cloudMat.emissiveIntensity = 0.35 + low * 0.25;
  }
}
