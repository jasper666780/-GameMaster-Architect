// 2D collision world (XZ plane): static circles in a spatial hash plus
// axis-aligned boxes / segments for buildings. Characters are circles.
export class Colliders {
  constructor(cell = 6) {
    this.cell = cell;
    this.map = new Map();
    this.boxes = []; // {minX,maxX,minZ,maxZ,owner}
    this.nextId = 1;
  }
  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  addCircle(x, z, r, owner = null) {
    const c = { id: this.nextId++, x, z, r, owner, active: true };
    const ix0 = Math.floor((x - r) / this.cell), ix1 = Math.floor((x + r) / this.cell);
    const iz0 = Math.floor((z - r) / this.cell), iz1 = Math.floor((z + r) / this.cell);
    c.keys = [];
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const k = this._key(ix, iz);
      if (!this.map.has(k)) this.map.set(k, []);
      this.map.get(k).push(c);
      c.keys.push(k);
    }
    return c;
  }
  remove(c) {
    if (!c) return;
    c.active = false;
    if (c.keys) for (const k of c.keys) {
      const arr = this.map.get(k);
      if (arr) { const i = arr.indexOf(c); if (i >= 0) arr.splice(i, 1); }
    }
    const bi = this.boxes.indexOf(c);
    if (bi >= 0) this.boxes.splice(bi, 1);
  }
  addBox(minX, maxX, minZ, maxZ, owner = null) {
    const b = { id: this.nextId++, minX, maxX, minZ, maxZ, owner, active: true, box: true };
    this.boxes.push(b);
    return b;
  }
  near(x, z) {
    return this.map.get(this._key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || [];
  }
  // Push a circle (x,z,r) out of every collider. Returns true if it moved.
  resolve(p, r) {
    let moved = false;
    const ix = Math.floor(p.x / this.cell), iz = Math.floor(p.z / this.cell);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = this.map.get(this._key(ix + dx, iz + dz));
      if (!arr) continue;
      for (const c of arr) {
        if (!c.active) continue;
        const ox = p.x - c.x, oz = p.z - c.z;
        const d2 = ox * ox + oz * oz, rr = r + c.r;
        if (d2 < rr * rr && d2 > 1e-8) {
          const d = Math.sqrt(d2), push = rr - d;
          p.x += ox / d * push; p.z += oz / d * push; moved = true;
        }
      }
    }
    for (const b of this.boxes) {
      if (!b.active) continue;
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const ox = p.x - cx, oz = p.z - cz;
      const d2 = ox * ox + oz * oz;
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = r - d;
          p.x += ox / d * push; p.z += oz / d * push;
        } else {
          // centre inside the box: push out along the smallest axis
          const l = p.x - b.minX, rgt = b.maxX - p.x, t = p.z - b.minZ, btm = b.maxZ - p.z;
          const m = Math.min(l, rgt, t, btm);
          if (m === l) p.x = b.minX - r; else if (m === rgt) p.x = b.maxX + r;
          else if (m === t) p.z = b.minZ - r; else p.z = b.maxZ + r;
        }
        moved = true;
      }
    }
    return moved;
  }
  // Is a circle free of colliders?
  free(x, z, r) {
    const p = { x, z };
    const moved = this.resolve(p, r);
    return !moved;
  }
}
