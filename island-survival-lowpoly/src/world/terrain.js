// Procedural low-poly island terrain.
// The heightfield is sampled on a regular grid; the mesh is built from exactly
// those triangles and getHeight() interpolates on the same triangles, so the
// player, animals and props always sit precisely on the visible ground.
import * as THREE from 'three';
import { Simplex, smoothstep, clamp, lerp, hash2 } from '../core/math.js';
import { setupProfile, finishProfile, trailDistIn, findDock, LOCATIONS } from './biomes.js';

export const WORLD = {
  half: 150,      // grid covers [-half, half]
  cells: 164,     // cells per side (~1.8 m triangles)
  seaLevel: 0,
};

// Points of interest. Positions were chosen on the generated island; the
// terrain flattens clearings for some of them and trails connect them.
export const LANDMARKS = [
  { id: 'ruins', x: -46, z: 10, r: 11, flat: 9 },
  { id: 'grove', x: 24, z: 32, r: 9 },
  { id: 'lookout', x: 34, z: -2, r: 8 },
  { id: 'stones', x: 30, z: -49, r: 9, flat: 7 },
  { id: 'quarry', x: 10, z: -43, r: 9, flat: 7 },
  { id: 'arch', x: 84, z: 1, r: 9 },
  { id: 'wreck', x: -22, z: 62, r: 10 },
  { id: 'isletE', x: 112, z: 58, r: 9 },
  { id: 'isletW', x: -118, z: -36, r: 10 },
  { id: 'isletN', x: 40, z: -122, r: 7 },
];
export const TRAILS = [
  [[0, 58], [6, 48], [16, 39], [24, 32], [30, 18], [34, 4], [34, -2], [33, -18], [31, -34], [30, -49], [20, -46], [10, -43]],
  [[-3, 57], [-14, 46], [-26, 32], [-38, 18], [-46, 10]],
  [[34, -2], [50, 0], [66, 1], [78, 1]],
  [[-46, 10], [-30, 6], [-14, 8], [2, 14], [16, 22], [24, 32]],
];

const COL = {
  deep: 0x1f6f80, shallowSand: 0xd8c690, wetSand: 0xdcc28a, sand: 0xf6e3ad, sand2: 0xefd79c, sand3: 0xfaeabf,
  dryGrass: 0xb9c766, meadow: 0x9fd35c, grass1: 0x8bcb55, grass2: 0x74bd4b, grass3: 0x5fab45, jungle: 0x438f3f, moss: 0x6aa846,
  dirt: 0xb48d5a, dirt2: 0xa07a4b, rock1: 0x9c958a, rock2: 0x8a8379, rock3: 0xb2aa9c, cliff: 0x7f7468, cliff2: 0x958676,
  basalt: 0x5f5853, ash: 0x77706a,
};
const _tc = new THREE.Color();
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
// the terrain that is currently loaded (one location at a time)
let current = null;
export function trailDist(x, z) {
  if (current && current.profile) return trailDistIn(current.trails, x, z);
  return homeTrailDist(x, z);
}
function homeTrailDist(x, z) {
  let d = 1e9;
  for (const tr of TRAILS) for (let i = 0; i < tr.length - 1; i++) {
    const a = tr[i], b = tr[i + 1];
    if (x < Math.min(a[0], b[0]) - 6 || x > Math.max(a[0], b[0]) + 6 || z < Math.min(a[1], b[1]) - 6 || z > Math.max(a[1], b[1]) + 6) continue;
    d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]));
  }
  return d;
}

export const terrainUniforms = { uTime: { value: 0 }, uCaustic: { value: 1 } };

export class Terrain {
  // profile: a generated location from biomes.js (null = the home island)
  constructor(seed = 1337, profile = null) {
    current = this;
    this.noise = new Simplex(profile ? profile.seed : seed);
    this.noise2 = new Simplex((profile ? profile.seed : seed) + 99);
    this.profile = null;
    this.lms = LANDMARKS;
    this.trails = TRAILS;
    this.trailW = 2.2;
    if (profile) setupProfile(this, profile);
    const n = WORLD.cells + 1;
    this.n = n;
    this.size = (WORLD.half * 2) / WORLD.cells;
    this.h = new Float32Array(n * n);
    this.inland = new Float32Array(n * n); // 0 at coast -> 1 inland
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = -WORLD.half + i * this.size, z = -WORLD.half + j * this.size;
        const r = this.profile ? this.genRaw(x, z) : this.rawHeight(x, z);
        this.h[j * n + i] = r.h;
        this.inland[j * n + i] = r.t;
      }
    }
    if (this.profile) finishProfile(this);
    else {
      this.spawn = this.findSpawn();
      this.dock = findDock(this, LOCATIONS.home.dockA);
    }
  }
  trailDist(x, z) { return this.profile ? trailDistIn(this.trails, x, z) : homeTrailDist(x, z); }

  coastRadius(theta) {
    const cx = Math.cos(theta), sz = Math.sin(theta);
    return 80 + 13 * this.noise.fbm(cx * 1.1 + 3, sz * 1.1 - 2, 3) + 6 * Math.sin(theta * 3 + 0.8)
      + 4 * Math.sin(theta * 5 + 2.1);
  }

  rawHeight(x, z) {
    const r = Math.hypot(x, z);
    const theta = Math.atan2(z, x);
    const R = this.coastRadius(theta);
    const d = r / R;
    // Beach width varies around the island; widest on the south (spawn) side.
    const south = Math.max(0, Math.sin(theta)); // z>0 is south in our convention
    const beachW = 0.13 + 0.09 * south + 0.04 * this.noise2.noise(Math.cos(theta) * 2, Math.sin(theta) * 2);
    const t = smoothstep(1.0, 1.0 - beachW - 0.12, d); // inland factor
    let h;
    if (d >= 1) {
      // Underwater shelf then drop-off.
      const u = d - 1;
      h = -(u * 18 + u * u * 60) - 0.05;
      h = Math.max(h, -14);
    } else {
      const beach = (1 - d) * 7.5;
      // inland rolling hills
      let inland = 2.4 + 1.8 * this.noise.fbm(x * 0.018, z * 0.018, 3) + 0.6 * this.noise2.noise(x * 0.07, z * 0.07);
      // main mountain (north-west), ridged
      const md = Math.hypot(x + 14, z + 24);
      const mt = Math.max(0, 1 - md / 48);
      const ridge = 1 - Math.abs(this.noise.noise(x * 0.045, z * 0.045));
      inland += 27 * Math.pow(mt, 1.55) * (0.78 + 0.4 * ridge);
      // secondary hill (east)
      const hd = Math.hypot(x - 34, z + 2);
      inland += 7 * Math.pow(Math.max(0, 1 - hd / 22), 2);
      // gentle valley near spawn so the opening view looks inland
      const vd = Math.hypot(x - 2, z - 40);
      inland -= 1.2 * Math.max(0, 1 - vd / 30);
      h = lerp(beach, Math.max(beach, inland), t);
      // flat clearings for landmarks
      for (const L of this.lms) {
        if (!L.flat) continue;
        const ld = Math.hypot(x - L.x, z - L.z);
        if (ld < L.flat * 1.8) {
          const k = smoothstep(L.flat * 1.8, L.flat * 0.8, ld);
          h = lerp(h, L.fh ?? (L.fh = this.baseHeightAt(L.x, L.z)), k);
        }
      }
    }
    // islets offshore
    h = Math.max(h, this.islet(x, z, 112, 58, 11, 3.2), this.islet(x, z, -118, -36, 13, 5.5), this.islet(x, z, 40, -122, 8, 2.2));
    // micro facets
    h += (hash2(Math.round(x * 3), Math.round(z * 3), 5) - 0.5) * 0.18 * (h > 0.6 ? 1 : 0.3);
    return { h, t: d >= 1 ? 0 : t };
  }

  // land height at a point ignoring clearings (used to level them)
  baseHeightAt(x, z) {
    const lms = this.lms;
    const saved = lms.map(L => L.flat);
    lms.forEach(L => { L.flat = 0; });
    const h = (this.profile ? this.genRaw(x, z) : this.rawHeight(x, z)).h;
    lms.forEach((L, i) => { L.flat = saved[i]; });
    return h;
  }

  islet(x, z, cx, cz, rad, height) {
    const d = Math.hypot(x - cx, z - cz) / rad;
    if (d > 1.6) return -99;
    const n = this.noise2.noise(x * 0.12, z * 0.12) * 0.25;
    const dd = d + n;
    if (dd > 1) return -(dd - 1) * 9;
    return height * Math.pow(1 - dd, 0.7) + (1 - dd) * 1.2;
  }

  // ---- queries ----
  _cell(x, z) {
    const fx = (x + WORLD.half) / this.size, fz = (z + WORLD.half) / this.size;
    const i = clamp(Math.floor(fx), 0, WORLD.cells - 1), j = clamp(Math.floor(fz), 0, WORLD.cells - 1);
    return { i, j, u: clamp(fx - i, 0, 1), v: clamp(fz - j, 0, 1) };
  }
  getHeight(x, z) {
    if (Math.abs(x) >= WORLD.half || Math.abs(z) >= WORLD.half) return -14;
    const { i, j, u, v } = this._cell(x, z);
    const n = this.n, H = this.h;
    const ha = H[j * n + i], hb = H[j * n + i + 1], hc = H[(j + 1) * n + i], hd = H[(j + 1) * n + i + 1];
    if (((i + j) & 1) === 0) {
      if (u + v <= 1) return ha + (hb - ha) * u + (hc - ha) * v;
      return hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
    }
    if (u >= v) return ha + (hb - ha) * u + (hd - hb) * v;
    return ha + (hc - ha) * v + (hd - hc) * u;
  }
  getInland(x, z) {
    const { i, j, u, v } = this._cell(x, z);
    const n = this.n, T = this.inland;
    const a = T[j * n + i], b = T[j * n + i + 1], c = T[(j + 1) * n + i], d = T[(j + 1) * n + i + 1];
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  getSlope(x, z) {
    const e = 0.8;
    const dx = this.getHeight(x + e, z) - this.getHeight(x - e, z);
    const dz = this.getHeight(x, z + e) - this.getHeight(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }
  // Zone used for placing things.
  zone(x, z) {
    const h = this.getHeight(x, z);
    const t = this.getInland(x, z);
    const s = this.getSlope(x, z);
    if (h < 0.15) return 'water';
    if (s > 0.75 || h > 15) return 'rock';
    if (t < 0.45 && h < 2.2) return 'beach';
    return 'grass';
  }
  isMainIsland(x, z) { return Math.hypot(x, z) < (this.profile ? this.profile.R * 1.25 : 105); }
  get radius() { return this.profile ? this.profile.R : 88; }

  findSpawn() {
    // Walk from inland toward the south coast and stop on dry sand.
    for (let z = 40; z < 120; z += 0.5) {
      const h = this.getHeight(0, z);
      if (h < 0.75) return { x: 0, z: z - 1.5, yaw: Math.PI };
    }
    return { x: 0, z: 60, yaw: Math.PI };
  }

  // ---- mesh ----
  buildMesh() {
    const n = this.n, N = WORLD.cells, S = this.size, H = this.h, T = this.inland;
    const pos = new Float32Array(N * N * 6 * 3);
    const col = new Float32Array(N * N * 6 * 3);
    const c = new THREE.Color();
    let k = 0;
    const vx = (i) => -WORLD.half + i * S;
    const put = (i, j, color) => {
      pos[k] = vx(i); pos[k + 1] = H[j * n + i]; pos[k + 2] = vx(j);
      col[k] = color.r; col[k + 1] = color.g; col[k + 2] = color.b;
      k += 3;
    };
    const tri = (a, b, cc) => {
      // face colour from centre attributes
      const cx = (vx(a[0]) + vx(b[0]) + vx(cc[0])) / 3, cz = (vx(a[1]) + vx(b[1]) + vx(cc[1])) / 3;
      const ha = H[a[1] * n + a[0]], hb = H[b[1] * n + b[0]], hc = H[cc[1] * n + cc[0]];
      const hh = (ha + hb + hc) / 3;
      const tt = (T[a[1] * n + a[0]] + T[b[1] * n + b[0]] + T[cc[1] * n + cc[0]]) / 3;
      // face normal y
      const ax = vx(a[0]), az = vx(a[1]), bx = vx(b[0]), bz = vx(b[1]), qx = vx(cc[0]), qz = vx(cc[1]);
      const e1x = bx - ax, e1y = hb - ha, e1z = bz - az, e2x = qx - ax, e2y = hc - ha, e2z = qz - az;
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      const ny1 = Math.abs(ny) / Math.hypot(nx, ny, nz);
      this.faceColor(c, cx, cz, hh, tt, ny1);
      put(a[0], a[1], c); put(b[0], b[1], c); put(cc[0], cc[1], c);
    };
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const A = [i, j], B = [i + 1, j], C = [i, j + 1], D = [i + 1, j + 1];
        // Counter-clockwise when viewed from above (+y).
        if (((i + j) & 1) === 0) { tri(A, C, B); tri(B, C, D); }
        else { tri(A, D, B); tri(A, C, D); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
    // animated caustics on the sea floor and a darker, glistening band of
    // wet sand where the waves wash up
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = terrainUniforms.uTime;
      sh.uniforms.uCaustic = terrainUniforms.uCaustic;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vTW;
          uniform float uTime, uCaustic;
          float causticAt(vec2 p, float t) {
            vec2 q = p * 0.42;
            float c = 0.0;
            for (int i = 0; i < 3; i++) {
              q += vec2(sin(q.y * 1.7 + t * 0.8 + float(i)), cos(q.x * 1.4 - t * 0.6 - float(i))) * 0.55;
              c += pow(0.5 + 0.5 * sin(q.x * 2.2 + q.y * 1.6 + t * 0.9), 7.0);
            }
            return c / 3.0;
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (vTW.y < 0.6 && vTW.y > -5.6) {
            float under = 1.0 - smoothstep(-0.35, 0.05, vTW.y);
            float deepFade = 1.0 - smoothstep(1.5, 5.5, -vTW.y);
            if (under * deepFade * uCaustic > 0.01) {
              float c = causticAt(vTW.xz, uTime);
              totalEmissiveRadiance += vec3(0.55, 0.85, 0.95) * c * under * deepFade * uCaustic * 0.55;
            }
            // wet band just above the waterline
            float wet = (1.0 - smoothstep(0.05, 0.55, vTW.y)) * smoothstep(-0.3, 0.0, vTW.y);
            diffuseColor.rgb *= 1.0 - wet * 0.22;
          }`);
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.name = 'terrain';
    return mesh;
  }

  faceColor(c, x, z, h, t, ny, forMap = false) {
    if (this.profile) { this.genColor(c, x, z, h, t, ny, forMap, _tc); return; }
    const n1 = this.noise2.noise(x * 0.04, z * 0.04);
    const n2 = this.noise.noise(x * 0.11 + 7, z * 0.11);
    const n3 = this.noise2.noise(x * 0.19 - 3, z * 0.19 + 5);
    const jitter = 1 + (hash2(Math.round(x * 7), Math.round(z * 7), 3) - 0.5) * 0.08;
    const L = (hex, k) => c.lerp(_tc.set(hex), k);
    if (h < -0.2) {
      // under water: pale sand with ripples fading into deep teal
      const dpt = clamp(-h / 9, 0, 1);
      c.set(n3 > 0.3 ? COL.sand3 : COL.shallowSand);
      L(COL.deep, dpt * 0.8);
    } else if (h < 0.4) {
      c.set(COL.wetSand);
      if (n2 > 0.35) L(0xc9ad78, 0.4);
    } else if ((t < 0.5 && h < 2.4) || (h < 1.15)) {
      c.set(n2 > 0.25 ? COL.sand2 : n3 > 0.45 ? COL.sand3 : COL.sand);
      if (h < 0.75) L(COL.wetSand, 0.35 * (1 - (h - 0.4) / 0.35));
      // soft, dry-grass edge where the beach meets the meadows
      if (t > 0.36 && h > 0.95) L(COL.dryGrass, clamp((t - 0.36) * 4, 0, 0.6));
    } else if (ny < 0.7 || h > 17.5) {
      // banded cliffs, dark volcanic rock near the summit
      const band = Math.sin(h * 1.9 + n2 * 1.5);
      c.set(ny < 0.5 ? (band > 0.2 ? COL.cliff2 : COL.cliff) : (n2 > 0 ? COL.rock1 : COL.rock2));
      if (h > 21) L(COL.basalt, clamp((h - 21) / 6, 0, 0.75));
      else if (h > 17.5) L(COL.ash, 0.35);
      if (ny > 0.62 && h < 14) L(COL.moss, 0.35);
    } else {
      if (n1 > 0.38) c.set(COL.jungle);
      else if (n1 > 0.1) c.set(COL.grass3);
      else if (n1 > -0.18) c.set(COL.grass2);
      else if (n1 > -0.42) c.set(COL.grass1);
      else c.set(COL.meadow);
      if (n3 > 0.55 && n1 < 0.2) L(COL.meadow, 0.5);
      if (h > 11) L(COL.rock1, clamp((h - 11) / 7, 0, 0.7));
      if (ny < 0.83) L(COL.dirt2, 0.3);
      // trails
      const td = trailDist(x, z);
      if (td < 2.2) {
        const k = td < 1.1 ? 1 : 1 - (td - 1.1) / 1.1;
        L(n2 > 0.2 ? COL.dirt2 : COL.dirt, 0.85 * k);
      }
      // bare earth in clearings
      for (const LM of this.lms) {
        if (!LM.flat) continue;
        const ld = Math.hypot(x - LM.x, z - LM.z);
        if (ld < LM.flat) L(LM.id === 'quarry' ? COL.rock2 : COL.dirt, (1 - ld / LM.flat) * (LM.id === 'quarry' ? 0.75 : 0.55) * (0.8 + n3 * 0.3));
      }
    }
    if (!forMap) c.multiplyScalar(jitter);
  }

  // Depth texture for the water shader (R = depth 0..1 over 0..8 m).
  buildDepthTexture(res = 256) {
    const data = new Uint8Array(res * res * 4);
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const x = -WORLD.half + (i + 0.5) / res * WORLD.half * 2;
        const z = -WORLD.half + (j + 0.5) / res * WORLD.half * 2;
        const h = this.getHeight(x, z);
        const d = clamp(-h / 8, 0, 1);
        const o = (j * res + i) * 4;
        data[o] = Math.round(d * 255);
        data[o + 1] = h > 0 ? 255 : 0;
        data[o + 2] = 0; data[o + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  // Top-down colour map for the minimap.
  buildMapCanvas(res = 256) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = res;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(res, res);
    const c = new THREE.Color();
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const x = -WORLD.half + (i + 0.5) / res * WORLD.half * 2;
        const z = -WORLD.half + (j + 0.5) / res * WORLD.half * 2;
        const h = this.getHeight(x, z);
        const t = this.getInland(x, z);
        const s = this.getSlope(x, z);
        if (h < 0) {
          const d = clamp(-h / 8, 0, 1);
          c.set(0x58d6d0).lerp(new THREE.Color(0x1f6fa0), d);
        } else this.faceColor(c, x, z, h, t, 1 / Math.sqrt(1 + s * s));
        // hill shading
        const hs = clamp(1 + (this.getHeight(x - 1, z - 1) - h) * 0.12, 0.75, 1.2);
        const o = (j * res + i) * 4;
        const srgb = c.clone().convertLinearToSRGB();
        img.data[o] = clamp(srgb.r * 255 * hs, 0, 255);
        img.data[o + 1] = clamp(srgb.g * 255 * hs, 0, 255);
        img.data[o + 2] = clamp(srgb.b * 255 * hs, 0, 255);
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}
