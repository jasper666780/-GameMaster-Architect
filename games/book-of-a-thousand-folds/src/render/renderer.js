// WebGL2 renderer with one material: paper.
import { Mesh } from './mesh.js';
import { mat4, mul } from '../core/math.js';

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
layout(location=3) in vec2 aUv; layout(location=4) in vec4 aPaper; layout(location=5) in vec2 aPop;
uniform mat4 uVP, uModel; uniform float uPop, uTime, uWind;
out vec3 vNor; out vec3 vCol; out vec2 vUv; out vec4 vPaper; out vec3 vWorld;
void main(){
  vec3 p = aPos;
  // Pop-up: geometry rises out of the flat page, each piece after its delay, with a little overshoot.
  float f = clamp((uPop - aPop.x) * 2.2, 0.0, 1.0);
  float e = f < 1.0 ? 1.0 - pow(1.0 - f, 3.0) * (1.0 + 2.2 * f) + 0.0 : 1.0;
  e = clamp(e, 0.0, 1.12);
  p.y = aPop.y + (p.y - aPop.y) * e;
  vec4 w = uModel * vec4(p, 1.0);
  // Paper flutter for thin things (translucent sheets) in the wind.
  w.y += sin(uTime * 2.3 + w.x * 0.35 + w.z * 0.21) * aPaper.y * uWind * 0.08 * max(0.0, w.y - aPop.y);
  vWorld = w.xyz; vNor = mat3(uModel) * aNor; vCol = aCol; vUv = aUv; vPaper = aPaper;
  gl_Position = uVP * w;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vNor; in vec3 vCol; in vec2 vUv; in vec4 vPaper; in vec3 vWorld;
uniform vec3 uSun, uSunCol, uSky, uGround, uFog, uEye; uniform float uFogNear, uFogFar, uUnlit, uAlpha, uCrease; uniform vec3 uTint;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 N = normalize(vNor);
  if (!gl_FrontFacing) N = -N;
  vec3 base = vCol;
  if (uUnlit > 0.5) { o = vec4(base, uAlpha); return; }
  // Fibre grain: long thin fibres plus fine speckle, in world space so it does not swim.
  vec2 q = vWorld.xz * 2.0 + vWorld.y * 1.3;
  float fib = n2(q * vec2(9.0, 1.6)) * 0.6 + n2(q * 23.0) * 0.4;
  float near = 1.0 - smoothstep(25.0, 90.0, distance(uEye, vWorld)); // fade fine grain with distance (no moire)
  base *= 1.0 - vPaper.x * 0.12 * (fib - 0.5) * 2.0 * near;
  // Printed pattern ids: 1 crepe ridges, 2 newsprint lines, 3 corrugation, 4 papyrus weave, 5 marble, 6 chiyogami dots, 7 notebook lines.
  float pid = vPaper.w;
  if (pid > 0.5 && pid < 1.5) base *= 0.94 + 0.06 * sin(vWorld.y * 40.0 + vWorld.x * 6.0);
  else if (pid < 2.5 && pid > 1.5) base *= 0.9 + 0.1 * step(0.5, fract(vWorld.y * 6.0 + vWorld.x * 0.2));
  else if (pid < 3.5 && pid > 2.5) base *= 0.9 + 0.1 * abs(sin(vWorld.x * 18.0));
  else if (pid < 4.5 && pid > 3.5) base *= 0.9 + 0.1 * max(step(0.5, fract(vWorld.x * 3.0)), step(0.5, fract(vWorld.z * 3.0)));
  else if (pid < 5.5 && pid > 4.5) base *= 0.88 + 0.24 * n2(vWorld.xz * 0.6 + sin(vWorld.zx * 0.9));
  else if (pid < 6.5 && pid > 5.5) { vec2 g = fract(vWorld.xz * 1.5 + vWorld.y) - 0.5; base = mix(base, base * vec3(1.15, 1.05, 0.9), step(length(g), 0.18)); }
  else if (pid < 7.5 && pid > 6.5) base = mix(base, vec3(0.45, 0.55, 0.85), 0.35 * step(0.92, fract(vWorld.y * 4.0 + vWorld.z * 0.01)));
  // Light: soft wrapped lambert (paper scatters), sky/ground ambient, translucency glow when lit from behind.
  float d = dot(N, uSun);
  float wrap = clamp((d + 0.35) / 1.35, 0.0, 1.0);
  vec3 amb = mix(uGround, uSky, N.y * 0.5 + 0.5);
  vec3 V = normalize(uEye - vWorld);
  float back = clamp(-d, 0.0, 1.0) * vPaper.y * pow(clamp(dot(V, -uSun), 0.0, 1.0), 2.0);
  vec3 col = base * (amb * 0.62 + uSunCol * wrap * 0.75) + base * uSunCol * back * 0.6;
  // Creases and cut edges: darken along face edges, with a thin highlight just inside.
  float edge = min(min(vUv.x, vUv.y), min(1.0 - vUv.x, 1.0 - vUv.y));
  float fw = max(fwidth(edge) * 1.2, 0.012);
  float crease = (1.0 - smoothstep(0.0, fw * 2.0 + 0.02, edge)) * mix(0.35, 1.0, near);
  float hi = smoothstep(0.035, 0.06, edge) * (1.0 - smoothstep(0.06, 0.1, edge));
  col *= 1.0 - crease * (0.25 + vPaper.z * 0.35) * uCrease;
  col += hi * 0.04 * uCrease;
  // Hand-made unevenness: very low-frequency tone wobble.
  col *= 0.96 + 0.08 * n2(vWorld.xz * 0.05 + vWorld.y * 0.03);
  col = mix(col, col * uTint, 1.0);
  float fd = smoothstep(uFogNear, uFogFar, distance(uEye, vWorld));
  o = vec4(mix(col, uFog, fd), uAlpha);
}`;

export class GPUMesh {
  constructor(gl, mesh, dynamic = false) {
    this.gl = gl; this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); this.dynamic = dynamic; this.count = 0;
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    const S = Mesh.FLOATS * 4, sizes = [3, 3, 3, 2, 4, 2]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, S, off); off += n * 4; });
    gl.bindVertexArray(null);
    if (mesh) this.update(mesh);
  }
  update(mesh) {
    const gl = this.gl; const arr = mesh instanceof Float32Array ? mesh : mesh.toArray();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, arr, this.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    this.count = arr.length / Mesh.FLOATS;
  }
  dispose() { this.gl.deleteBuffer(this.vbo); this.gl.deleteVertexArray(this.vao); }
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl; this.canvas = canvas;
    this.prog = this.program(VS, FS); this.u = {};
    for (const n of ['uVP', 'uModel', 'uPop', 'uTime', 'uWind', 'uSun', 'uSunCol', 'uSky', 'uGround', 'uFog', 'uEye', 'uFogNear', 'uFogFar', 'uUnlit', 'uTint', 'uAlpha', 'uCrease'])
      this.u[n] = gl.getUniformLocation(this.prog, n);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    this.ident = mat4(); this.stats = { draws: 0, tris: 0 };
    this.env = { sun: [0.4, 0.8, 0.35], sunCol: [1, 0.97, 0.9], sky: [0.75, 0.85, 0.95], ground: [0.55, 0.5, 0.42], fog: [0.85, 0.88, 0.92], fogNear: 120, fogFar: 420 };
  }
  program(vs, fs) {
    const gl = this.gl;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  resize() {
    const c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr || 2);
    const w = Math.floor(c.clientWidth * dpr), h = Math.floor(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.gl.viewport(0, 0, w, h); return w / Math.max(1, h);
  }
  begin(vp, eye, time) {
    const gl = this.gl, u = this.u, e = this.env;
    gl.clearColor(e.fog[0], e.fog[1], e.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uTime, time);
    const s = e.sun, l = Math.hypot(...s); gl.uniform3f(u.uSun, s[0] / l, s[1] / l, s[2] / l);
    gl.uniform3fv(u.uSunCol, e.sunCol); gl.uniform3fv(u.uSky, e.sky); gl.uniform3fv(u.uGround, e.ground); gl.uniform3fv(u.uFog, e.fog);
    gl.uniform1f(u.uFogNear, e.fogNear); gl.uniform1f(u.uFogFar, e.fogFar);
    this.stats.draws = 0; this.stats.tris = 0;
  }
  draw(gm, { model = this.ident, pop = 99, unlit = false, tint = [1, 1, 1], alpha = 1, wind = 1, crease = 1 } = {}) {
    if (!gm || !gm.count) return;
    const gl = this.gl, u = this.u;
    gl.uniformMatrix4fv(u.uModel, false, model); gl.uniform1f(u.uPop, pop); gl.uniform1f(u.uUnlit, unlit ? 1 : 0);
    gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uAlpha, alpha); gl.uniform1f(u.uWind, wind); gl.uniform1f(u.uCrease, crease);
    if (alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    gl.bindVertexArray(gm.vao); gl.drawArrays(gl.TRIANGLES, 0, gm.count);
    if (alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
    this.stats.draws++; this.stats.tris += gm.count / 3;
  }
}
export { mul };
