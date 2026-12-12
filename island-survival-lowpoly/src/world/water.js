// Stylised low-poly ocean: faceted vertex waves, depth-based colour, shoreline
// foam, fresnel sky reflection, sun glitter and an optional planar reflection
// of the island (rendered at reduced resolution).
import * as THREE from 'three';
import { WORLD } from './terrain.js';

const vert = /* glsl */`
  uniform float uTime;
  uniform mat4 uReflMatrix;
  varying vec3 vWorld;
  varying vec4 vReflUv;
  varying float vFogDepth;
  float wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
    return sin(dot(p, dir) * freq + uTime * speed) * amp;
  }
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float dist = length(wp.xz);
    float far = smoothstep(260.0, 520.0, dist);
    float h = 0.0;
    h += wave(wp.xz, normalize(vec2(1.0, 0.6)), 0.21, 1.10, 0.16);
    h += wave(wp.xz, normalize(vec2(-0.7, 1.0)), 0.33, 1.55, 0.09);
    h += wave(wp.xz, normalize(vec2(0.2, -1.0)), 0.57, 2.10, 0.05);
    wp.y += h * (1.0 - far);
    vWorld = wp.xyz;
    vReflUv = uReflMatrix * vec4(wp.xyz, 1.0);
    vec4 mv = viewMatrix * wp;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = /* glsl */`
  uniform float uTime;
  uniform sampler2D uDepth;
  uniform sampler2D uRefl;
  uniform float uReflOn;
  uniform float uWorldHalf;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uHorizon;
  uniform vec3 uAmbient;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uNight;
  varying vec3 vWorld;
  varying vec4 vReflUv;
  varying float vFogDepth;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }

  void main() {
    // flat-shaded facet normal from screen-space derivatives
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (n.y < 0.0) n = -n;
    vec3 V = normalize(cameraPosition - vWorld);

    vec2 duv = (vWorld.xz + uWorldHalf) / (2.0 * uWorldHalf);
    float inside = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
    float depth = mix(1.0, texture2D(uDepth, clamp(duv, 0.0, 1.0)).r, inside);

    // base colour by depth, with broad drifting patches out at sea
    vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 0.75, depth));
    float patches = vnoise(vWorld.xz * 0.018 + uTime * 0.01) * 0.6 + vnoise(vWorld.xz * 0.05 - uTime * 0.02) * 0.4;
    col *= mix(0.86, 1.14, patches * smoothstep(0.3, 0.8, depth));
    col = mix(col, uShallow * 0.9, (1.0 - smoothstep(0.0, 0.3, depth)) * 0.25 * (0.5 + 0.5 * sin(vWorld.x * 0.15 + vWorld.z * 0.1 + uTime * 0.6)));
    float diff = max(dot(n, uSunDir), 0.0);
    col *= uAmbient + uSunColor * (0.35 + 0.65 * diff);

    // fresnel reflection of the sky (and the island when planar reflections are on)
    float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    fres = clamp(0.08 + 0.78 * fres, 0.0, 1.0);
    vec3 R = reflect(-V, n);
    vec3 refl = mix(uHorizon, uSkyColor, clamp(R.y * 2.0, 0.0, 1.0));
    // the bright part of the sky around the sun shows up in the reflection
    refl += uSunColor * pow(max(dot(R, uSunDir), 0.0), 6.0) * 0.35;
    if (uReflOn > 0.5) {
      vec2 ruv = vReflUv.xy / vReflUv.w + n.xz * 0.035;
      vec4 r = texture2D(uRefl, ruv);
      refl = mix(refl, r.rgb, 0.85 * r.a);
      fres = max(fres, 0.32);
    }
    col = mix(col, refl, fres);

    // sun glitter
    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(n, H), 0.0), 180.0) * 2.2 + pow(max(dot(n, H), 0.0), 24.0) * 0.12;
    col += uSunColor * spec * (1.0 - uNight * 0.6);
    // glittering path of sun (or moon) light: tiny jittered micro-facets
    float fade = 1.0 - smoothstep(60.0, 260.0, vFogDepth);
    if (dot(n, H) > 0.86 && fade > 0.0) {
      vec2 gp = vWorld.xz * 2.2;
      vec3 mn = normalize(n + vec3(vnoise(gp + uTime * 1.3) - 0.5, 0.0, vnoise(gp.yx - uTime * 1.1) - 0.5) * 0.5);
      float glint = pow(max(dot(mn, H), 0.0), 600.0) * 9.0;
      col += mix(uSunColor, vec3(0.75, 0.85, 1.0) * 0.8, uNight) * glint * fade * (0.4 + 0.6 * smoothstep(0.1, 0.6, depth));
    }

    // shoreline foam: animated bands where the water is shallow
    float shore = 1.0 - smoothstep(0.0, 0.13, depth);
    float bands = sin(depth * 70.0 - uTime * 2.2 + vnoise(vWorld.xz * 0.35) * 5.0) * 0.5 + 0.5;
    float foamNoise = vnoise(vWorld.xz * 1.3 + uTime * 0.3);
    float foam = shore * smoothstep(0.55, 0.9, bands * 0.6 + foamNoise * 0.5);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.025, depth)) * 0.9);
    // whitecaps on wave crests out at sea
    foam += smoothstep(0.24, 0.3, vWorld.y) * 0.35 * smoothstep(0.3, 0.7, vnoise(vWorld.xz * 0.6 - uTime * 0.2));
    vec3 foamCol = vec3(0.95, 0.98, 1.0) * (uAmbient + uSunColor * 0.75);
    col = mix(col, foamCol, clamp(foam, 0.0, 1.0) * inside);

    // transparency in the shallows lets the sand show through
    float alpha = mix(0.55, 0.96, smoothstep(0.0, 0.35, depth));
    alpha = max(alpha, foam * 0.9);
    alpha = mix(alpha, 1.0, 1.0 - inside);

    float fogF = smoothstep(uFogNear, uFogFar, vFogDepth);
    col = mix(col, uFogColor, fogF);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Water {
  constructor(depthTex) {
    const geo = new THREE.PlaneGeometry(1400, 1400, 170, 170);
    geo.rotateX(-Math.PI / 2);
    // Concentrate detail near the island: squeeze vertices towards the centre.
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 1e-3) continue;
      const k = Math.pow(r / 700, 1.6) * 700 / r;
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    const geoNI = geo.toNonIndexed();
    this.uniforms = {
      uTime: { value: 0 },
      uDepth: { value: depthTex },
      uRefl: { value: null },
      uReflOn: { value: 0 },
      uReflMatrix: { value: new THREE.Matrix4() },
      uWorldHalf: { value: WORLD.half },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSkyColor: { value: new THREE.Color(0x5fb0ff) },
      uHorizon: { value: new THREE.Color(0xbfe6ff) },
      uAmbient: { value: new THREE.Color(0.4, 0.45, 0.5) },
      uShallow: { value: new THREE.Color(0x3fe0d0) },
      uDeep: { value: new THREE.Color(0x0b4f8a) },
      uFogColor: { value: new THREE.Color(0xbfe6ff) },
      uFogNear: { value: 120 },
      uFogFar: { value: 600 },
      uNight: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms: this.uniforms,
      transparent: true, depthWrite: true,
    });
    this.mesh = new THREE.Mesh(geoNI, this.material);
    this.mesh.name = 'water';
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;

    // planar reflection resources
    this.reflCam = new THREE.PerspectiveCamera();
    this.rt = null;
    this.reflScale = 0.4;
    this.enabled = false;
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.05);
  }

  setReflections(on, renderer) {
    this.enabled = on;
    this.uniforms.uReflOn.value = on ? 1 : 0;
    if (on && !this.rt) {
      const s = renderer.getDrawingBufferSize(new THREE.Vector2());
      this.rt = new THREE.WebGLRenderTarget(Math.max(64, Math.floor(s.x * this.reflScale)), Math.max(64, Math.floor(s.y * this.reflScale)), { type: THREE.UnsignedByteType });
      this.uniforms.uRefl.value = this.rt.texture;
    }
  }

  resize(renderer) {
    if (!this.rt) return;
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.rt.setSize(Math.max(64, Math.floor(s.x * this.reflScale)), Math.max(64, Math.floor(s.y * this.reflScale)));
  }

  // Render the mirrored scene into the reflection target.
  renderReflection(renderer, scene, camera) {
    if (!this.enabled || !this.rt) return;
    const rc = this.reflCam;
    rc.copy(camera);
    rc.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const target = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    target.y = -target.y;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    rc.up.set(up.x, -up.y, up.z);
    rc.lookAt(target);
    rc.updateMatrixWorld();
    rc.projectionMatrix.copy(camera.projectionMatrix);
    rc.layers.set(0);
    // uv = bias * P * V * world
    const m = this.uniforms.uReflMatrix.value;
    m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    m.multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);

    this.mesh.visible = false;
    const prevTarget = renderer.getRenderTarget();
    const prevClip = renderer.clippingPlanes;
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.clippingPlanes = [this.clipPlane];
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, rc);
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes = prevClip;
    renderer.shadowMap.autoUpdate = prevShadow;
    this.mesh.visible = true;
  }
}
