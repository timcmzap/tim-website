/**
 * Geometry helpers. Everything is in metres and every UV is in metres too, so
 * a brick is the same size on a cottage as on a turbine hall.
 */
import * as THREE from 'three';

export type V3 = THREE.Vector3;
export const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const white = new THREE.Color(1, 1, 1);
/** Set for phones: small round things get fewer sides. */
export const detail = { low: false };
const sides = (n: number, r: number) => (detail.low && r < 1.2 ? Math.max(5, Math.round(n * 0.6)) : n);

/** A growing pile of corners for one material. */
class Pile {
  n = 0; k = 0; p = new Float32Array(3 * 512); q = new Float32Array(3 * 512); t = new Float32Array(2 * 512); c = new Float32Array(3 * 512); i = new Uint32Array(0);
  room(n: number, k: number) {
    const up = (a: Float32Array, size: number) => { const b = new Float32Array(size); b.set(a); return b; };
    if ((this.n + n) * 3 > this.p.length) { const cap = Math.max(this.n + n, (this.p.length / 3) * 2); this.p = up(this.p, cap * 3); this.q = up(this.q, cap * 3); this.t = up(this.t, cap * 2); this.c = up(this.c, cap * 3); }
    if (k && this.k + k > this.i.length) { const b = new Uint32Array(Math.max(this.k + k, this.i.length * 2, 1024)); b.set(this.i); this.i = b; }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), set = (name: string, a: Float32Array, w: number) => g.setAttribute(name, new THREE.BufferAttribute(a.slice(0, this.n * w), w));
    set('position', this.p, 3); set('normal', this.q, 3); set('uv', this.t, 2); set('color', this.c, 3); if (this.k) g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.k), 1)); return g;
  }
}
let cube: THREE.BufferGeometry | undefined;

/**
 * Collects geometry per material and merges it into one draw call each. Corners
 * are moved into place as they arrive rather than kept as thousands of small
 * objects to merge later: the town alone is made of some thirty thousand.
 */
export class Batch {
  private parts = new Map<THREE.Material, Pile>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Run `fn` with everything it adds placed at this position and heading. */
  at(p: V3, rotY: number, fn: () => void, scale = 1) {
    const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), rotY), v(scale, scale, scale));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
  }

  private pile(mat: THREE.Material) { let P = this.parts.get(mat); if (!P) this.parts.set(mat, (P = new Pile())); return P; }

  add(mat: THREE.Material, geo: THREE.BufferGeometry, tint: THREE.Color = white) {
    // On phones corners stay shared, so the graphics chip works each one out once rather than up to six times.
    let g = geo; if (!g.attributes.normal) { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); }
    const A = g.attributes, I = g.index?.array, share = detail.low, n = I && !share ? I.length : A.position.count, P = this.pile(mat), e = this.stack[this.stack.length - 1].elements;
    P.room(n, share ? (I ? I.length : n) : 0);
    const pos = A.position.array, nor = A.normal.array, uv = A.uv?.array, c = A.color?.array, at = I && !share ? I : undefined; let o = P.n * 3, t = P.n * 2;
    for (let i = 0; i < n; i++, o += 3, t += 2) {
      const j = at ? at[i] : i, a = j * 3, x = pos[a], y = pos[a + 1], z = pos[a + 2], nx = nor[a], ny = nor[a + 1], nz = nor[a + 2];
      P.p[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P.p[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P.p[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const X = e[0] * nx + e[4] * ny + e[8] * nz, Y = e[1] * nx + e[5] * ny + e[9] * nz, Z = e[2] * nx + e[6] * ny + e[10] * nz, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); P.q[o] = X * l; P.q[o + 1] = Y * l; P.q[o + 2] = Z * l;
      if (uv) { P.t[t] = uv[j * 2]; P.t[t + 1] = uv[j * 2 + 1]; } if (c) { P.c[o] = c[a]; P.c[o + 1] = c[a + 1]; P.c[o + 2] = c[a + 2]; } else { P.c[o] = tint.r; P.c[o + 1] = tint.g; P.c[o + 2] = tint.b; }
    }
    if (share) { const k = I ? I.length : n; for (let i = 0; i < k; i++) P.i[P.k + i] = P.n + (I ? I[i] : i); P.k += k; }
    P.n += n; return this;
  }

  /** The same as adding `box(...)`, which is most of what gets built, without making one first. */
  box(mat: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, tint: THREE.Color = white) {
    cube ??= detail.low ? new THREE.BoxGeometry(1, 1, 1) : new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const A = cube.attributes, pos = A.position.array, nor = A.normal.array, uv = A.uv.array, I = cube.index?.array, n = A.position.count, f = n / 6, P = this.pile(mat), e = this.stack[this.stack.length - 1].elements, cy = y + h / 2;
    P.room(n, I ? I.length : 0); let o = P.n * 3, t = P.n * 2;
    for (let i = 0; i < n; i++, o += 3, t += 2) {
      const a = i * 3, X = pos[a] * w + x, Y = pos[a + 1] * h + cy, Z = pos[a + 2] * d + z, nx = nor[a], ny = nor[a + 1], nz = nor[a + 2], side = (i / f) | 0;
      P.p[o] = e[0] * X + e[4] * Y + e[8] * Z + e[12]; P.p[o + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; P.p[o + 2] = e[2] * X + e[6] * Y + e[10] * Z + e[14];
      const p = e[0] * nx + e[4] * ny + e[8] * nz, q = e[1] * nx + e[5] * ny + e[9] * nz, r = e[2] * nx + e[6] * ny + e[10] * nz, l = 1 / (Math.sqrt(p * p + q * q + r * r) || 1); P.q[o] = p * l; P.q[o + 1] = q * l; P.q[o + 2] = r * l;
      P.t[t] = uv[i * 2] * (side < 2 ? d : w); P.t[t + 1] = uv[i * 2 + 1] * (side === 2 || side === 3 ? d : h); P.c[o] = tint.r; P.c[o + 1] = tint.g; P.c[o + 2] = tint.b;
    }
    if (I) { for (let i = 0; i < I.length; i++) P.i[P.k + i] = P.n + I[i]; P.k += I.length; }
    P.n += n; return this;
  }

  /** Merged geometry per material, for instancing. */
  geometries(): { mat: THREE.Material; geo: THREE.BufferGeometry }[] { return [...this.parts].map(([mat, p]) => ({ mat, geo: p.geometry() })); }

  build(opts: { cast?: boolean; receive?: boolean } = {}): THREE.Group {
    const group = new THREE.Group();
    for (const { mat, geo } of this.geometries()) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = opts.cast ?? !(mat as THREE.MeshStandardMaterial).userData.noCast;
      m.receiveShadow = opts.receive ?? true;
      m.matrixAutoUpdate = false;
      group.add(m);
    }
    return group;
  }
}

/** Box with its base at y=0 (or centred if `centre`), UVs in metres. */
export function box(w: number, h: number, d: number, x = 0, y = 0, z = 0, centre = false): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  g.translate(x, centre ? y : y + h / 2, z);
  return g;
}

export function cyl(rt: number, rb: number, h: number, seg = 16, x = 0, y = 0, z = 0, open = false): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rt, rb, h, (seg = sides(seg, Math.max(rt, rb))), 1, open);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const side = (seg + 1) * 2, c = Math.PI * 2 * Math.max(rt, rb);
  for (let i = 0; i < uv.count; i++) i < side ? uv.setXY(i, uv.getX(i) * c, uv.getY(i) * h) : uv.setXY(i, uv.getX(i) * rt * 2, uv.getY(i) * rt * 2);
  g.translate(x, y + h / 2, z);
  return g;
}

/** Cylinder running between two points. */
export function rod(a: V3, b: V3, r: number, seg = 8, r2 = r): THREE.BufferGeometry {
  const d = b.clone().sub(a), len = d.length();
  const g = cyl(r2, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}

/** Surface of revolution from [radius, height] pairs. */
export function lathe(pts: [number, number][], seg = 24): THREE.BufferGeometry {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), sides(seg, Math.max(...pts.map((p) => p[0]))));
}

/** Flat polygon faces from corner lists (counter-clockwise seen from outside). */
export function faces(polys: V3[][]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  for (const p of polys) {
    const u = p[1].clone().sub(p[0]).normalize();
    const n = u.clone().cross(p[2].clone().sub(p[0])).normalize();
    const w = n.clone().cross(u);
    // Keep texture "up" pointing up the slope so tiles and bricks course level.
    const flat = Math.abs(u.y) < 0.01;
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) {
      const r = q.clone().sub(p[0]);
      pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z);
      flat ? uv.push(r.dot(u), r.dot(w)) : uv.push(r.dot(w), r.dot(u));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Share identical corners. Nothing about the picture changes; only phones need it enough to be worth the wait. */
export function weld(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.index || !detail.low) return g; const A = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = g.attributes.position.count, bits = A.map(([, a]) => new Uint32Array((a.array as Float32Array).buffer, a.array.byteOffset, a.array.length)), w = A.map(([, a]) => a.itemSize);
  let cap = 1; while (cap < n * 2) cap <<= 1; const table = new Int32Array(cap).fill(-1), first = new Uint32Array(n), idx = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let a = 0; a < A.length; a++) for (let k = 0; k < w[a]; k++) h = Math.imul(h ^ bits[a][i * w[a] + k], 16777619); h ^= h >>> 15;
    let s = h & (cap - 1); for (;;) { const e = table[s]; if (e < 0) { table[s] = m; first[m] = i; idx[i] = m++; break; } const o = first[e]; let same = true; for (let a = 0; a < A.length && same; a++) for (let k = 0; k < w[a]; k++) if (bits[a][i * w[a] + k] !== bits[a][o * w[a] + k]) { same = false; break; } if (same) { idx[i] = e; break; } s = (s + 1) & (cap - 1); }
  }
  const out = new THREE.BufferGeometry(); A.forEach(([name, a], q) => { const src = a.array as Float32Array, to = new Float32Array(m * w[q]); for (let i = 0; i < m; i++) for (let k = 0; k < w[q]; k++) to[i * w[q] + k] = src[first[i] * w[q] + k]; out.setAttribute(name, new THREE.BufferAttribute(to, w[q])); });
  out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}

export const move = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
export const col = (hex: string) => new THREE.Color(hex);
