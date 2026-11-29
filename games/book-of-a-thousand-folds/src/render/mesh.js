// CPU-side geometry builder. Every face is flat-shaded paper: it carries its colour, paper parameters
// (grain, translucency, cut-edge strength, printed pattern) and face UVs so the shader can draw creases
// along fold edges. Works in Node (tests) and the browser.
import { PAPER_TYPES } from './paper-types.js';
import { sub, cross, norm, rotY, add } from '../core/math.js';

const FLOATS = 17; // pos3 normal3 color3 uv2 paper4 pop2
export class Mesh {
  constructor() { this.data = []; this.count = 0; this.paper = PAPER_TYPES.washi; this.pop = [0, 0]; }
  setPaper(type) { this.paper = PAPER_TYPES[type] || PAPER_TYPES.washi; return this; }
  setPop(delay, baseY = 0) { this.pop = [delay, baseY]; return this; }
  vert(p, n, c, uv) {
    const P = this.paper;
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], uv[0], uv[1], P.grain, P.trans, P.edge, P.pattern, this.pop[0], this.pop[1]);
    this.count++;
  }
  tri(a, b, c, col, uvs = [[0, 0], [1, 0], [0, 1]]) {
    let n = norm(cross(sub(b, a), sub(c, a)));
    if (!isFinite(n[0])) n = [0, 1, 0];
    this.vert(a, n, col, uvs[0]); this.vert(b, n, col, uvs[1]); this.vert(c, n, col, uvs[2]);
  }
  // Quad a-b-c-d (counter-clockwise seen from outside). UVs span the quad so all four edges are creases.
  quad(a, b, c, d, col, col2) {
    this.tri(a, b, c, col, [[0, 0], [1, 0], [1, 1]]);
    this.tri(a, c, d, col2 || col, [[0, 0], [1, 1], [0, 1]]);
  }
  // Two-sided sheet (paper has a front and a back).
  sheet(a, b, c, d, front, back) { this.quad(a, b, c, d, front); this.quad(d, c, b, a, back || front); }
  // Folded box: a slightly hand-made cuboid (wobble jitters corners) centred at p with size s.
  box(p, s, col, { top, wobble = 0, rng, yaw = 0 } = {}) {
    const [hx, hy, hz] = [s[0] / 2, s[1] / 2, s[2] / 2];
    const j = () => (rng && wobble ? (rng.next() - 0.5) * wobble : 0);
    const c = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]
      .map((v) => add(rotY([v[0] + j(), v[1] + (v[1] > 0 ? j() : 0), v[2] + j()], yaw), p));
    const side = col, dark = col.map((x) => x * 0.86);
    this.quad(c[4], c[5], c[6], c[7], side); // +z
    this.quad(c[1], c[0], c[3], c[2], dark); // -z
    this.quad(c[5], c[1], c[2], c[6], dark); // +x
    this.quad(c[0], c[4], c[7], c[3], side); // -x
    this.quad(c[7], c[6], c[2], c[3], top || col); // top
    this.quad(c[0], c[1], c[5], c[4], dark); // bottom
  }
  // Faceted prism / folded tube: n sides between radius r0 at y0 and r1 at y1, centred at x,z.
  prism(x, z, y0, y1, r0, r1, n, col, { cap = true, yaw = 0, colTop } = {}) {
    for (let i = 0; i < n; i++) {
      const a0 = yaw + (i / n) * Math.PI * 2, a1 = yaw + ((i + 1) / n) * Math.PI * 2;
      const p00 = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], p10 = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0];
      const p01 = [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], p11 = [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1];
      const f = 0.84 + 0.16 * Math.abs(Math.cos(a0 * 1.0 + 0.6));
      this.quad(p10, p00, p01, p11, col.map((v) => v * f));
      if (cap && r1 > 0.001) this.tri([x, y1, z], p11, p01, colTop || col);
    }
  }
  // Pyramid / folded cone (r1 = 0 tip).
  cone(x, z, y0, y1, r, n, col, opts) { this.prism(x, z, y0, y1, r, 0.0001, n, col, { ...opts, cap: false }); }
  // Flat cut-out polygon (pts in xz around centre), extruded by thickness t, at height y.
  cutout(pts, y, t, col, side) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      this.tri([cx, y + t, cz], [b[0], y + t, b[1]], [a[0], y + t, a[1]], col);
      this.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + t, b[1]], [a[0], y + t, a[1]], side || col.map((v) => v * 0.8));
    }
  }
  append(other) { for (let i = 0; i < other.data.length; i++) this.data.push(other.data[i]); this.count += other.count; return this; }
  toArray() { return new Float32Array(this.data); }
}
Mesh.FLOATS = FLOATS;
