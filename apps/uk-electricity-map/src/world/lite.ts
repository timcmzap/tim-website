/**
 * Makes the world light enough for a phone.
 *
 * On a phone the limit is not pixels but triangles: three million a frame ran
 * at 15 to 25 frames a second whatever the resolution, and heated the handset
 * until it slowed down further. Nearly all of them were behind the camera or
 * smaller than a pixel. So once the world is built:
 *
 *  - big merged meshes are cut into tiles, and only tiles in view are drawn;
 *  - the triangles in a tile are sorted thickest first, so a distant tile can
 *    stop drawing where they become too thin to see;
 *  - repeated objects (cars, towers) are drawn only where they are in view.
 */
import * as THREE from 'three';

type Tile = { mesh: THREE.Mesh; c: THREE.Vector3; r: number; thick: Float32Array };
type Rep = { mesh: THREE.InstancedMesh; at: Float32Array; tint?: Float32Array; pos: Float32Array; r: number; size: number };

/** Steelwork and wires are widened in the shader instead, so they must never be dropped. */
const KEEP = new Set(['tower', 'wire']);
/** One great sheet each (or already in tiles), so there is nothing to gain by cutting. */
const WHOLE = new Set(['sea', 'horizon', 'hedges']);

export class Lite {
  private tiles: Tile[] = []; private reps: Rep[] = []; private last = new THREE.Matrix4(); private lastProj = new THREE.Matrix4(); private lastThrift = 0;
  /** Everything within this is worth drawing; a little wider than the view so nothing pops at the edge. */
  frustum = new THREE.Frustum();

  constructor(root: THREE.Group, skip: Set<THREE.Object3D>, sizes: Record<string, number>) {
    root.updateMatrixWorld(true);
    const flat: THREE.Mesh[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh || skip.has(o) || Array.isArray(m.material)) return;
      const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { if (im.count > 1 && im.frustumCulled) this.repeat(im, sizes[(m.material as THREE.Material).name] ?? 0); return; }
      const g = m.geometry; if ((g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry || !g.attributes.position) return;
      if (!WHOLE.has(m.name) && !WHOLE.has((m.material as THREE.Material).name)) flat.push(m);
    });
    flat.forEach((m) => this.cut(m));
  }

  private cut(m: THREE.Mesh) {
    const g = m.geometry, name = (m.material as THREE.Material).name, P = g.attributes.position.array as Float32Array, I = g.index?.array, ground = m.name === 'terrain';
    if (!g.boundingSphere) g.computeBoundingSphere(); const wide = g.boundingSphere!.radius, big = (I ? I.length : P.length / 3) > 24000, cell = !big ? 1e5 : ground ? 900 : wide > 1500 ? 1300 : Math.max(260, wide * 0.8);
    const full = ground ? (g.userData.full as number) : (I ? I.length : P.length / 3), all = I ? I.length : full, sort = !ground && !KEEP.has(name) && m.name !== 'hedges';
    const cells = new Map<number, number[]>(), low = new Map<number, number[]>(), at = (k: number) => (I ? I[k] : k);
    for (let t = 0; t < all; t += 3) { const a = at(t) * 3, b = at(t + 1) * 3, c = at(t + 2) * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, key = Math.floor((x + 40000) / cell) * 4096 + Math.floor((z + 40000) / cell), M = t < full ? cells : low, L = M.get(key); if (L) L.push(t); else M.set(key, [t]); }
    const thickness = (t: number) => {
      const a = at(t) * 3, b = at(t + 1) * 3, c = at(t + 2) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz, px = uy * vz - uz * vy, py = uz * vx - ux * vz, pz = ux * vy - uy * vx;
      return Math.sqrt((px * px + py * py + pz * pz) / Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz, 1e-9));
    };
    for (const [key, list] of cells) {
      const n = list.length; let order: ArrayLike<number> = list, thick = new Float32Array(0);
      if (sort) {
        // Thickest first, near enough: dropped into 512 bins by size, each marked with its thickest member, so nothing is ever let go too soon.
        const B = 512, bin = new Uint16Array(n), count = new Uint32Array(B + 1), most = new Float32Array(B), to = new Uint32Array(n); thick = new Float32Array(n);
        for (let i = 0; i < n; i++) { const h = thickness(list[i]), k = h < 1e-4 ? B - 1 : Math.min(B - 1, Math.max(0, Math.floor((6 - Math.log2(h)) * 26))); bin[i] = k; count[k + 1]++; if (h > most[k]) most[k] = h; }
        for (let k = 0; k < B; k++) count[k + 1] += count[k]; for (let i = 0; i < n; i++) { const j = count[bin[i]]++; to[j] = list[i]; thick[j] = most[bin[i]]; } order = to;
      }
      const extra = low.get(key) ?? [], idx = new Uint32Array((n + extra.length) * 3); let w = 0, x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (const L of [order, extra]) for (let e = 0; e < L.length; e++) for (let k = 0; k < 3; k++) { const i = at(L[e] + k), j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2]; idx[w++] = i; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
      const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(idx, 1)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      if (ground) { q.userData = { full: n * 3, half: extra.length * 3, low: false }; q.setDrawRange(0, n * 3); }
      const o = new THREE.Mesh(q, m.material); o.name = m.name; o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.renderOrder = m.renderOrder; o.matrixAutoUpdate = false; o.matrix.copy(m.matrix); m.parent!.add(o); o.updateMatrixWorld(true);
      if (sort) { const s = q.boundingSphere.clone().applyMatrix4(o.matrixWorld); this.tiles.push({ mesh: o, c: s.center, r: s.radius, thick }); }
    }
    m.removeFromParent();
  }

  private repeat(im: THREE.InstancedMesh, size: number) {
    const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere!, n = im.count, pos = new Float32Array(n * 3), M = new THREE.Matrix4(), p = new THREE.Vector3(); let k = 0;
    for (let i = 0; i < n; i++) { im.getMatrixAt(i, M); M.premultiply(im.matrixWorld); p.copy(s.center).applyMatrix4(M).toArray(pos, i * 3); k = Math.max(k, M.getMaxScaleOnAxis()); }
    this.reps.push({ mesh: im, at: (im.instanceMatrix.array as Float32Array).slice(), tint: im.instanceColor ? (im.instanceColor.array as Float32Array).slice() : undefined, pos, r: s.radius * k, size });
    // The shadow map is redrawn only when the subject changes, so it needs every copy, seen or not: those out of view are kept at the end of the list.
    im.onBeforeShadow = () => { im.userData.seen = im.count; im.count = n; }; im.onAfterShadow = () => { im.count = im.userData.seen; };
  }

  /** `unit` is how many metres one pixel covers at a distance of one metre. */
  update(cam: THREE.PerspectiveCamera, unit: number, thrift: number): boolean {
    cam.updateMatrixWorld(); if (this.last.equals(cam.matrixWorld) && this.lastProj.equals(cam.projectionMatrix) && thrift === this.lastThrift) return false; let back = false;
    // An empty draw still costs a phone time, so switch the object off. When one comes back its shadow has to be drawn again.
    const show = (o: THREE.Mesh, on: boolean) => { if (on && !o.userData.on) back = true; o.userData.on = on; if (o.userData.fine !== false) o.visible = on; };
    this.last.copy(cam.matrixWorld); this.lastProj.copy(cam.projectionMatrix); this.lastThrift = thrift;
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const e = cam.position, k = unit * thrift;
    for (const t of this.tiles) {
      const min = 0.3 * k * Math.max(e.distanceTo(t.c) - t.r, 1); let a = 0, b = t.thick.length; while (a < b) { const m = (a + b) >> 1; if (t.thick[m] >= min) a = m + 1; else b = m; }
      t.mesh.geometry.setDrawRange(0, a * 3); show(t.mesh, a > 0);
    }
    const s = new THREE.Sphere();
    for (const R of this.reps) {
      const n = R.pos.length / 3, M = R.mesh.instanceMatrix.array as Float32Array, C = R.mesh.instanceColor?.array as Float32Array | undefined; let head = 0, tail = n;
      for (let i = 0; i < n; i++) {
        s.center.fromArray(R.pos, i * 3); s.radius = R.r; const d = Math.max(e.distanceTo(s.center) - R.r, 1), big = R.r > d * k * 0.9 && (!R.size || R.size > d * k * 0.45), j = big && this.frustum.intersectsSphere(s) ? head++ : --tail;
        for (let q = 0; q < 16; q++) M[j * 16 + q] = R.at[i * 16 + q]; if (C && R.tint) for (let q = 0; q < 3; q++) C[j * 3 + q] = R.tint[i * 3 + q];
      }
      R.mesh.count = head; show(R.mesh, head > 0); R.mesh.instanceMatrix.needsUpdate = true; if (R.mesh.instanceColor) R.mesh.instanceColor.needsUpdate = true;
    }
    return back;
  }
}
