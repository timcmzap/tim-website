/** Cars and vans: smooth lofted bodies, drawn once and instanced. */
import * as THREE from 'three';
import { Batch, box, rod, v, col } from './gfx';
import type { Mats } from './materials';

type St = [z: number, w: number, bot: number, top: number];
/** Loft rounded sections along the length, with smooth shading. */
function loft(S: St[], shape: (w: number, b: number, t: number) => [number, number][]): THREE.BufferGeometry {
  const rings = S.map(([z, w, b, t]) => { const h = shape(w, b, t); return [...h.map(([x, y]) => [x, y, z]), ...[...h].reverse().slice(1).map(([x, y]) => [-x, y, z])]; }), n = rings[0].length, pos = rings.flat(2), idx: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  for (const [i, f] of [[0, 1], [rings.length - 1, 0]] as const) { const o = i * n; for (let j = 1; j < n - 2; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const dense = (S: St[], k = 2): St[] => { const c = (i: number) => new THREE.CatmullRomCurve3(S.map((s) => new THREE.Vector3(s[0], s[i], 0))); const out: St[] = [], n = (S.length - 1) * k, cs = [c(1), c(2), c(3)]; for (let i = 0; i <= n; i++) { const p = cs.map((q) => q.getPoint(i / n)); out.push([p[0].x, p[0].y, p[1].y, p[2].y]); } return out; };
const bodyShape = (w: number, b: number, t: number): [number, number][] => { const h = t - b; return [[0, b], [w * 0.86, b], [w * 0.97, b + h * 0.12], [w, b + h * 0.38], [w * 0.985, b + h * 0.66], [w * 0.955, b + h * 0.88], [w * 0.88, t - 0.01], [w * 0.6, t + 0.012], [0, t + 0.02]]; };
const glassShape = (w: number, b: number, t: number): [number, number][] => { const h = t - b, q = w * (1 - 0.23 * Math.min(1, h / 0.55)); return [[0, b], [w, b], [(w + q) / 2 + 0.012, b + h * 0.5], [q, b + h * 0.86], [q * 0.9, b + h * 0.97], [q * 0.5, t + 0.012], [0, t + 0.018]]; };

export function carModel(m: Mats, van: boolean) {
  const B = new Batch(), W = van ? 0.97 : 0.89, L = van ? 5.0 : 4.3;
  if (!van) {
    B.add(m.gloss, loft(dense([[-2.1, 0.7, 0.46, 0.84], [-2.02, 0.82, 0.34, 0.95], [-1.6, 0.885, 0.24, 0.99], [-0.8, 0.895, 0.2, 0.97], [0.2, 0.895, 0.2, 0.95], [0.95, 0.89, 0.2, 0.93], [1.5, 0.87, 0.22, 0.86], [1.95, 0.79, 0.28, 0.74], [2.12, 0.62, 0.36, 0.62]]), bodyShape));
    const G: St[] = [[-1.86, 0.74, 0.93, 0.98], [-1.55, 0.83, 0.93, 1.28], [-1.05, 0.845, 0.93, 1.45], [-0.35, 0.85, 0.93, 1.5], [0.2, 0.845, 0.93, 1.44], [0.7, 0.83, 0.91, 1.2], [1.12, 0.76, 0.9, 0.95]]; const D = dense(G); B.add(m.glass, loft(D, glassShape));
    // Painted roof skin and pillars laid over the glass.
    const roof = D.filter((s) => s[0] > -1.42 && s[0] < 0.28), up = (s: St): [number, number][] => { const g = glassShape(s[1], s[2], s[3]); return [[g[3][0] + 0.008, g[3][1]], [g[4][0] + 0.006, g[4][1] + 0.01], [g[5][0], g[5][1] + 0.012], [0, g[6][1] + 0.012]]; }; const pos: number[] = [], idx: number[] = []; roof.forEach((s, i) => { const h = up(s), r = [...h, ...[...h].reverse().slice(1).map(([x, y]) => [-x, y] as [number, number])]; r.forEach(([x, y]) => pos.push(x, y, s[0])); if (i) for (let j = 0; j < r.length - 1; j++) { const a = (i - 1) * r.length + j, b = a + 1, c = a + r.length, d = c + 1; idx.push(a, b, c, b, d, c); } }); const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals(); B.add(m.gloss, rg);
    const at = (z: number, f: number) => { let i = 0; while (i < D.length - 2 && D[i + 1][0] < z) i++; const s = D[i], g = glassShape(s[1], s[2], s[3]); return f ? v(g[3][0] + 0.004, g[3][1], z) : v(g[1][0] + 0.004, g[1][1], z); }; for (const s of [-1, 1]) for (const [a, b] of [[at(1.06, 0), at(0.24, 1)], [at(-0.42, 0), at(-0.42, 1)], [at(-1.72, 0), at(-1.36, 1)]]) B.add(m.gloss, rod(a.clone().multiply(v(s, 1, 1)), b.clone().multiply(v(s, 1, 1)), 0.032, 6));
  } else {
    B.add(m.gloss, loft(dense([[-2.5, 0.93, 0.4, 1.98], [-2.46, 0.965, 0.3, 2.02], [-1.5, 0.97, 0.24, 2.05], [0, 0.97, 0.24, 2.04], [0.75, 0.97, 0.24, 1.96]], 2), (w, b, t) => [[0, b], [w * 0.93, b], [w, b + 0.2], [w, b + 0.9], [w * 0.95, t - 0.25], [w * 0.88, t - 0.06], [w * 0.7, t], [0, t + 0.02]]));
    B.add(m.gloss, loft(dense([[0.7, 0.97, 0.24, 1.3], [1.5, 0.96, 0.24, 1.24], [2.0, 0.92, 0.26, 1.08], [2.35, 0.8, 0.32, 0.9], [2.5, 0.62, 0.4, 0.7]]), bodyShape)); B.add(m.glass, loft(dense([[0.6, 0.95, 1.2, 1.94], [0.95, 0.93, 1.2, 1.84], [1.35, 0.9, 1.2, 1.5], [1.72, 0.84, 1.12, 1.2]]), glassShape));
  }
  for (const s of [-1, 1]) {
    for (const z of [-L * 0.305, L * 0.312]) {
      const disc = (r: number, t: number, x: number, seg: number) => { const g = new THREE.CylinderGeometry(r, r, t, seg); g.rotateZ(Math.PI / 2); g.translate(s * x, 0.33, z); return g; };
      B.add(m.black, disc(0.385, 0.05, W - 0.018, 14)); B.add(m.black, disc(0.33, 0.2, W - 0.075, 16)); B.add(m.darkSteel, disc(0.225, 0.02, W + 0.022, 12)); for (let i = 0; i < 5; i++) { const g = box(0.012, 0.2, 0.06, 0, 0.02, 0); g.rotateX((i / 5) * 6.283); g.translate(s * (W + 0.034), 0.33, z); B.add(m.galv, g, col('#e4e7e8')); }
    }
    B.add(m.white, rod(v(s * W * 0.52, van ? 0.8 : 0.665, L / 2 - 0.09), v(s * W * 0.86, van ? 0.86 : 0.72, L / 2 - 0.3), 0.055, 8)); B.add(m.red, box(0.06, van ? 0.42 : 0.2, 0.06, s * W * 0.88, van ? 0.9 : 0.72, -L / 2 + (van ? 0.03 : 0.1))); B.add(m.black, box(0.17, 0.11, 0.09, s * (W + 0.05), van ? 1.28 : 0.98, van ? 1.32 : 0.78));
  }
  B.add(m.black, box(W * 1.1, 0.13, 0.04, 0, 0.36, L / 2 - (van ? 0.06 : 0.1))); B.add(m.white, box(0.5, 0.1, 0.02, 0, 0.42, L / 2 - 0.03)); B.add(m.yellow, box(0.46, 0.09, 0.02, 0, van ? 0.62 : 0.56, -L / 2 + (van ? -0.01 : 0.02)));
  return B.geometries();
}
export type Parked = { m: THREE.Matrix4; c: string; van: boolean };
export function parkCars(m: Mats, list: Parked[]): THREE.Group {
  const g = new THREE.Group(); for (const van of [false, true]) { const L = list.filter((q) => q.van === van); if (!L.length) continue; for (const { mat, geo } of carModel(m, van)) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((q, i) => { im.setMatrixAt(i, q.m); if (mat === m.gloss) im.setColorAt(i, col(q.c)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); } } return g;
}
