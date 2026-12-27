/** A builder that keeps solids, lattice steel and wires in one local frame. */
import * as THREE from 'three';
import { Batch, box, cyl, rod, v, col, faces, type V3 } from './gfx';
import { Members, Wires } from './steel';
import type { Mats } from './materials';
import type { Parked } from './cars';

export class Kit {
  /** Paved outlines, so the land painter can keep grass off them. */
  feet: { p: V3[]; hard: boolean }[] = [];
  cars: Parked[] = [];
  matrix(p: V3, rot: number) { return this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().makeRotationY(rot).setPosition(p)); }
  B = new Batch(); M = new Members(); private stack = [new THREE.Matrix4()];
  constructor(public m: Mats, public W: Wires) {}
  at(p: V3, rot: number, fn: () => void) {
    const t = this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), rot), v(1, 1, 1)));
    const pm = this.M.mat, pw = this.W.mat; this.stack.push(t); this.M.mat = t; this.W.mat = t;
    this.B.at(p, rot, fn); this.stack.pop(); this.M.mat = pm; this.W.mat = pw;
  }
  world(p: V3) { return p.clone().applyMatrix4(this.stack[this.stack.length - 1]); }
  box(mat: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, c?: string) { this.B.add(mat, box(w, h, d, x, y, z), c ? col(c) : undefined); }
  cyl(mat: THREE.Material, rt: number, rb: number, h: number, x = 0, y = 0, z = 0, seg = 16, c?: string) { this.B.add(mat, cyl(rt, rb, h, seg, x, y, z), c ? col(c) : undefined); }
  rod(mat: THREE.Material, a: V3, b: V3, r: number, seg = 8, c?: string) { this.B.add(mat, rod(a, b, r, seg), c ? col(c) : undefined); }
  slab(mat: THREE.Material, w: number, d: number, x = 0, y = 0.03, z = 0, c?: string) { if (mat === this.m.concrete && Math.min(w, d) > 20) mat = this.m.slab; if (Math.min(w, d) > 3) this.feet.push({ hard: mat !== this.m.gravel, p: [v(x - w / 2, 0, z - d / 2), v(x + w / 2, 0, z - d / 2), v(x + w / 2, 0, z + d / 2), v(x - w / 2, 0, z + d / 2)].map((q) => this.world(q)) }); this.B.add(mat, faces([[v(x - w / 2, y, z + d / 2), v(x + w / 2, y, z + d / 2), v(x + w / 2, y, z - d / 2), v(x - w / 2, y, z - d / 2)]]), c ? col(c) : undefined); }
  /** Fence along a closed or open run of points, with posts. */
  fence(pts: [number, number][], h = 2.4, mat: THREE.Material = this.m.palisade, y = 0, closed = true) {
    const n = pts.length, F: V3[][] = [];
    for (let i = 0; i < (closed ? n : n - 1); i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n]; F.push([v(ax, y, az), v(bx, y, bz), v(bx, y + h, bz), v(ax, y + h, az)]); const L = Math.hypot(bx - ax, bz - az), k = Math.round(L / 2.75); for (let q = 0; q < k; q++) this.box(this.m.galv, 0.07, h - 0.1, 0.07, ax + ((bx - ax) * q) / k, y, az + ((bz - az) * q) / k); }
    this.B.add(mat, faces(F));
  }
  build(): THREE.Group { const g = this.B.build(); if (this.M.pos.length) { const s = new THREE.Mesh(this.M.geometry(), this.m.tower); s.castShadow = s.receiveShadow = true; g.add(s); } return g; }
}
export { v, col, faces, box, cyl, rod };
