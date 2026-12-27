/**
 * Geometry helpers. Everything is in metres and every UV is in metres too, so
 * a brick is the same size on a cottage as on a turbine hall.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = THREE.Vector3;
export const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const white = new THREE.Color(1, 1, 1);
/** Set for phones: small round things get fewer sides. */
export const detail = { low: false };
const sides = (n: number, r: number) => (detail.low && r < 1.2 ? Math.max(5, Math.round(n * 0.6)) : n);

/** Give a geometry the exact attribute set the batcher needs. */
function normalise(g: THREE.BufferGeometry, tint: THREE.Color): THREE.BufferGeometry {
  // On phones corners stay shared, so the graphics chip works each one out once rather than up to six times.
  const o = g.index ? (detail.low && g.attributes.normal ? g.clone() : g.toNonIndexed()) : g;
  if (!o.attributes.normal) o.computeVertexNormals();
  const n = o.attributes.position.count;
  if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!o.attributes.color) {
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = tint.r; c[i * 3 + 1] = tint.g; c[i * 3 + 2] = tint.b; }
    o.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) o.deleteAttribute(k);
  if (detail.low && !o.index) { const i = new Uint32Array(n); for (let k = 0; k < n; k++) i[k] = k; o.setIndex(new THREE.BufferAttribute(i, 1)); }
  o.morphAttributes = {};
  return o;
}

/** Collects geometry per material and merges it into one draw call each. */
export class Batch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Run `fn` with everything it adds placed at this position and heading. */
  at(p: V3, rotY: number, fn: () => void, scale = 1) {
    const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), rotY), v(scale, scale, scale));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
  }

  add(mat: THREE.Material, geo: THREE.BufferGeometry, tint: THREE.Color = white) {
    const g = normalise(geo, tint);
    g.applyMatrix4(this.stack[this.stack.length - 1]);
    const list = this.parts.get(mat);
    if (list) list.push(g); else this.parts.set(mat, [g]);
    return this;
  }

  /** Merged geometry per material, for instancing. */
  geometries(): { mat: THREE.Material; geo: THREE.BufferGeometry }[] {
    return [...this.parts].map(([mat, gs]) => {
      const geo = mergeGeometries(gs, false)!;
      gs.forEach((g) => g.dispose());
      return { mat, geo };
    });
  }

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
