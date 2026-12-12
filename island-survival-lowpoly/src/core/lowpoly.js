// Low-poly modelling toolkit.
// Every model in the game is assembled from simple primitives into a single
// flat-shaded, vertex-coloured BufferGeometry. This keeps the art style
// perfectly consistent, needs no external asset files (nothing can fail to
// load) and makes instancing cheap.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash2 } from './math.js';

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

export function mat(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const m = new THREE.Matrix4();
  _e.set(r[0], r[1], r[2], 'YXZ');
  _q.setFromEuler(_e);
  if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  m.compose(_v.set(p[0], p[1], p[2]), _q, _s);
  return m;
}

function toLinear(color) {
  if (color instanceof THREE.Color) return color;
  return _c.set(color);
}

// Geometry accumulator.
export class LP {
  constructor(seed = 7) {
    this.pos = [];
    this.col = [];
    this.seed = seed;
    this.faceCounter = 0;
  }

  /**
   * Add a geometry.
   * @param {THREE.BufferGeometry} geo  source geometry (not modified)
   * @param {number|THREE.Color|Function} color  hex / Color / fn(center, normal, faceIndex) -> hex
   * @param {object} o  { m: Matrix4, p, r, s, jitter, shade, ao:[minY,maxY,dark] }
   */
  add(geo, color, o = {}) {
    let g = geo.clone();
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    if (o.jitter) {
      g = mergeVertices(g, 1e-4);
      const p = g.attributes.position;
      const j = o.jitter;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const hx = Math.round(x * 1000), hy = Math.round(y * 1000), hz = Math.round(z * 1000);
        p.setXYZ(i,
          x + (hash2(hx, hy + hz, this.seed) - 0.5) * j,
          y + (hash2(hy, hz + hx, this.seed + 1) - 0.5) * j * (o.jitterY ?? 1),
          z + (hash2(hz, hx + hy, this.seed + 2) - 0.5) * j);
      }
    }
    if (g.index) g = g.toNonIndexed();
    const m = o.m || mat(o.p, o.r, o.s ?? 1);
    g.applyMatrix4(m);
    const p = g.attributes.position;
    const shade = o.shade ?? 0.08;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const n = new THREE.Vector3(), ctr = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      ctr.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      n.subVectors(c, b).cross(_v.subVectors(a, b)).normalize();
      const hex = typeof color === 'function' ? color(ctr, n, i / 3) : color;
      toLinear(hex);
      let k = 1 + (hash2(this.faceCounter++, 17, this.seed) - 0.5) * 2 * shade;
      if (o.ao) {
        const [y0, y1, dark] = o.ao;
        const t = Math.min(1, Math.max(0, (ctr.y - y0) / (y1 - y0)));
        k *= dark + (1 - dark) * t;
      }
      const r = _c.r * k, gg = _c.g * k, bb = _c.b * k;
      for (let v = 0; v < 3; v++) {
        const vi = i + v;
        this.pos.push(p.getX(vi), p.getY(vi), p.getZ(vi));
        this.col.push(r, gg, bb);
      }
    }
    return this;
  }

  // Append raw triangles (array of [x,y,z] triples) in one colour.
  tris(points, color, shade = 0.06) {
    toLinear(color);
    for (let i = 0; i < points.length; i += 3) {
      const k = 1 + (hash2(this.faceCounter++, 31, this.seed) - 0.5) * 2 * shade;
      for (let v = 0; v < 3; v++) {
        const q = points[i + v];
        this.pos.push(q[0], q[1], q[2]);
        this.col.push(_c.r * k, _c.g * k, _c.b * k);
      }
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// ---- primitive shortcuts (all centred, y-up) ----
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg = 6, hs = 1) => new THREE.CylinderGeometry(rt, rb, h, seg, hs),
  cone: (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  dode: (r, d = 0) => new THREE.DodecahedronGeometry(r, d),
  octa: (r) => new THREE.OctahedronGeometry(r, 0),
  tetra: (r) => new THREE.TetrahedronGeometry(r, 0),
  sphere: (r, w = 6, h = 4) => new THREE.SphereGeometry(r, w, h),
  // Box with independent bottom (w0,d0) and top (w1,d1) sizes, base at y=0.
  taper(w0, d0, w1, d1, h, topOffsetZ = 0) {
    const x0 = w0 / 2, z0 = d0 / 2, x1 = w1 / 2, z1 = d1 / 2;
    const v = [
      -x0, 0, -z0, x0, 0, -z0, x0, 0, z0, -x0, 0, z0,
      -x1, h, -z1 + topOffsetZ, x1, h, -z1 + topOffsetZ, x1, h, z1 + topOffsetZ, -x1, h, z1 + topOffsetZ,
    ];
    const idx = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    return g;
  },
};

// Shared materials ---------------------------------------------------------
let _flat = null;
export function flatMaterial() {
  if (!_flat) {
    _flat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0.0 });
  }
  return _flat;
}

// Global wind uniforms shared by every swaying material.
export const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };

/**
 * Material whose vertices sway in the wind; amplitude grows with local height.
 * @param {number} strength sway amount
 * @param {number} pivot  local y below which there is no motion
 */
// See-through fade: foliage between the camera and the player (or right in
// front of the lens) is dithered away so trees never hide the character.
export const fadeUniforms = { uFadeOn: { value: 0 }, uCamPos: { value: new THREE.Vector3() }, uFadeTarget: { value: new THREE.Vector3() } };

const FADE_VERT_HEAD = `varying vec3 vFadeW; varying vec3 vFadeO;`;
const FADE_VERT_BODY = `
  {
    vec4 fw = vec4(transformed, 1.0);
    vec4 fo = vec4(0.0, 0.0, 0.0, 1.0);
    #ifdef USE_INSTANCING
      fw = instanceMatrix * fw;
      fo = instanceMatrix * fo;
    #endif
    vFadeW = (modelMatrix * fw).xyz;
    vFadeO = (modelMatrix * fo).xyz;
  }`;
const FADE_FRAG_HEAD = `varying vec3 vFadeW; varying vec3 vFadeO; uniform float uFadeOn; uniform vec3 uCamPos; uniform vec3 uFadeTarget;
float fadeB2(vec2 a) { return mod(2.0 * a.x + 3.0 * a.y, 4.0); }
float fadeBayer(vec2 p) {
  // 4x4 ordered dither: 16 distinct thresholds
  vec2 q = mod(floor(p), 4.0);
  return (4.0 * fadeB2(mod(q, 2.0)) + fadeB2(floor(q * 0.5)) + 0.5) / 16.0;
}`;
const fadeFragBody = (radius) => `
  if (uFadeOn > 0.5) {
    vec3 seg = uFadeTarget - uCamPos;
    float L = max(length(seg), 0.001);
    vec3 dir = seg / L;
    vec3 rel = vFadeW - uCamPos;
    float t = dot(rel, dir);
    float keep = 1.0;
    // whole object: its base stands between camera and player (top-down view)
    vec2 s2 = uFadeTarget.xz - uCamPos.xz;
    float L2 = length(s2);
    if (L2 > 0.5) {
      vec2 d2 = s2 / L2;
      vec2 o2 = vFadeO.xz - uCamPos.xz;
      float t2 = dot(o2, d2);
      if (t2 > -0.5 && t2 < L2 - 0.7) keep = step(1.3, length(o2 - d2 * t2));
      // or it stands right by the camera (a high camera sits inside canopies)
      float nr = ${radius.toFixed(2)} + 0.1 * L2;
      keep = min(keep, step(nr, length(o2)));
    }
    // any fragment inside a cone around the line of sight
    if (t > 0.0 && t < L - 0.45) {
      float d = length(rel - dir * t);
      float r = mix(1.0, 1.9, clamp(t / L, 0.0, 1.0));
      keep = min(keep, smoothstep(r * 0.8, r, d));
    }
    // anything in the front part of the view, closer than ~45% of the way to
    // the player, is in the way (a pulled-back camera sits among canopies)
    float nearD = max(1.2, 0.45 * L);
    keep = min(keep, smoothstep(nearD, nearD + 0.8, t));
    if (keep < 0.999 && keep < fadeBayer(gl_FragCoord.xy)) discard;
  }`;

export function windMaterial(strength = 0.06, pivot = 0, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0, side: opts.side ?? THREE.FrontSide });
  const fade = !!opts.fade, fadeR = opts.fadeR ?? 1.6; // fadeR: object's canopy radius
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windUniforms.uTime;
    sh.uniforms.uWind = windUniforms.uWind;
    if (fade) {
      Object.assign(sh.uniforms, fadeUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${FADE_VERT_HEAD}`)
        .replace('#include <project_vertex>', `#include <project_vertex>${FADE_VERT_BODY}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${FADE_FRAG_HEAD}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${fadeFragBody(fadeR)}`);
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 wp = position;
          #ifdef USE_INSTANCING
            wp = (instanceMatrix * vec4(position, 1.0)).xyz;
          #endif
          float hh = max(position.y - ${pivot.toFixed(3)}, 0.0);
          float ph = wp.x * 0.21 + wp.z * 0.17;
          float sway = sin(uTime * 1.6 + ph) * 0.7 + sin(uTime * 2.7 + ph * 1.9) * 0.3;
          float amt = ${strength.toFixed(4)} * uWind * hh * hh;
          transformed.x += sway * amt;
          transformed.z += cos(uTime * 1.3 + ph) * amt * 0.6;
        }`);
  };
  m.customProgramCacheKey = () => `wind${strength}_${pivot}_${fade ? 'f' + fadeR : ''}`;
  return m;
}

// Build a Mesh from an LP builder with standard flags.
export function meshOf(lp, material = flatMaterial(), cast = true, receive = true) {
  const mesh = new THREE.Mesh(lp instanceof LP ? lp.build() : lp, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}
