/**
 * Lattice steelwork and conductors.
 *
 * Towers are built member by member from L-section angle steel, bolted at
 * gusset plates — there are no square "sticks" here. Proportions of the 400 kV
 * tower follow the L6 suspension tower (49–51 m, longer middle crossarm,
 * quad conductor bundles); the 132 kV one follows the smaller L4 family.
 */
import * as THREE from 'three';
import { Batch, v, rod, box, cyl, lathe, col, type V3, weld, detail } from './gfx';
import type { Mats } from './materials';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ground } from './plan';

/** Accumulates angle-section members; every vertex knows its centre line. */
export class Members {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; off: number[] = []; color: number[] = [];
  tone = 1; mat: THREE.Matrix4 | null = null;
  /** Equal-angle bar from a to b, leg size `s`, corner pointing along `out`. */
  angle(a: V3, b: V3, s: number, out?: V3) {
    const t = Math.max(0.012, s * 0.11), k = s * 0.3;
    this.sweep(a, b, [[0, 0], [s, 0], [s, t], [t, t], [t, s], [0, s]].map(([x, y]) => [x - k, y - k]), out);
  }
  round(a: V3, b: V3, r: number, n = 6) { this.sweep(a, b, Array.from({ length: n }, (_, i) => { const q = (i / n) * Math.PI * 2; return [Math.cos(q) * r, Math.sin(q) * r]; })); }
  plate(a: V3, b: V3, w: number, t: number, out?: V3) { this.sweep(a, b, [[-w / 2, -t / 2], [w / 2, -t / 2], [w / 2, t / 2], [-w / 2, t / 2]], out); }
  private sweep(a: V3, b: V3, sec: number[][], out?: V3) {
    if (this.mat) { a = a.clone().applyMatrix4(this.mat); b = b.clone().applyMatrix4(this.mat); if (out) out = out.clone().transformDirection(this.mat); }
    const d = b.clone().sub(a), L = d.length(); if (L < 1e-4) return; d.divideScalar(L);
    let o = out ? out.clone().addScaledVector(d, -out.dot(d)) : new THREE.Vector3();
    if (o.lengthSq() < 1e-6) o = Math.abs(d.y) < 0.9 ? v(0, 1, 0).addScaledVector(d, -d.y) : v(1, 0, 0).addScaledVector(d, -d.x);
    o.normalize();
    // Section corner (its -x,-y side) faces outwards.
    const s = o.clone().cross(d), u = o.clone().add(s).multiplyScalar(-Math.SQRT1_2), w = o.clone().sub(s).multiplyScalar(-Math.SQRT1_2);
    const n = sec.length, shade = this.tone * (0.9 + 0.2 * ((Math.sin(a.x * 12.9 + a.y * 78.2 + b.z * 37.7) * 43758.5) % 1));
    const P = sec.map(([x, y]) => u.clone().multiplyScalar(x).addScaledVector(w, y));
    let run = 0;
    for (let i = 0; i < n; i++) {
      const p = P[i], q = P[(i + 1) % n], e = q.clone().sub(p), el = e.length(), nn = e.clone().cross(d).normalize();
      const quad: [V3, V3, number, number][] = [[a, p, run, 0], [a, q, run + el, 0], [b, q, run + el, L], [a, p, run, 0], [b, q, run + el, L], [b, p, run, L]];
      for (const [c, f, x, y] of quad) { this.pos.push(c.x + f.x, c.y + f.y, c.z + f.z); this.nor.push(nn.x, nn.y, nn.z); this.uv.push(x, y); this.off.push(f.x, f.y, f.z); this.color.push(shade, shade, shade); }
      run += el;
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('aOff', this.off, 3); f('color', this.color, 3);
    return weld(g);
  }
}

export type TowerSpec = {
  H: number; hw: [number, number][]; arms: { y: number; half: number; rise: number }[];
  low: number[]; leg: number; brace: number; bundle: number; string: number; tension?: boolean;
};
/** Half-width of the body at each height comes from a short profile table. */
const halfW = (t: [number, number][], y: number) => { for (let i = 1; i < t.length; i++) if (y <= t[i][0]) { const [y0, a] = t[i - 1], [y1, b] = t[i]; return a + ((b - a) * (y - y0)) / (y1 - y0); } return t[t.length - 1][1]; };

export const L6: TowerSpec = {
  H: 50.2, hw: [[0, 5.5], [23.2, 2.72], [41, 1.12], [44.2, 0.95], [50.2, 0.3]],
  arms: [{ y: 23.2, half: 8.7, rise: 2.7 }, { y: 32.2, half: 10.3, rise: 2.7 }, { y: 41, half: 7.1, rise: 2.4 }],
  low: [0, 8.4, 15.6, 20.2, 23.2], leg: 0.24, brace: 0.105, bundle: 4, string: 4.6,
};
export const L6T: TowerSpec = { ...L6, H: 48.6, hw: [[0, 7.4], [21.4, 3.7], [39.2, 1.55], [42.4, 1.3], [48.6, 0.35]], arms: [{ y: 21.4, half: 8.9, rise: 3 }, { y: 30.4, half: 10.5, rise: 3 }, { y: 39.2, half: 7.4, rise: 2.7 }], low: [0, 7.8, 14.4, 18.6, 21.4], leg: 0.3, brace: 0.13, tension: true };
export const L4: TowerSpec = {
  H: 26.4, hw: [[0, 2.7], [14.6, 1.05], [21.4, 0.62], [23, 0.52], [26.4, 0.2]],
  arms: [{ y: 14.6, half: 3.5, rise: 1.3 }, { y: 18, half: 4.1, rise: 1.3 }, { y: 21.4, half: 3.0, rise: 1.2 }],
  low: [0, 5, 9.3, 12.4, 14.6], leg: 0.13, brace: 0.06, bundle: 1, string: 2.0,
};
export const L4T: TowerSpec = { ...L4, hw: [[0, 3.6], [14.6, 1.45], [21.4, 0.8], [23, 0.65], [26.4, 0.2]], leg: 0.16, brace: 0.075, tension: true };

/** Where each phase hangs: conductor bundle centre, relative to the tower. */
export function hangPoints(s: TowerSpec) {
  const out: { x: number; y: number; arm: number }[] = [];
  s.arms.forEach((a, i) => [-1, 1].forEach((k) => out.push({ x: k * (a.half - 0.25), y: s.tension ? a.y - 0.25 : a.y - s.string - 0.55, arm: i })));
  return out;
}
export const bundleOffsets = (n: number): [number, number][] => n === 4 ? [[-0.25, 0.25], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]] : n === 2 ? [[-0.2, 0], [0.2, 0]] : [[0, 0]];

function insulator(B: Batch, m: Mats, a: V3, b: V3, dia: number, pitch: number, mat: THREE.Material = m.porcelain, seg = 12) {
  if (detail.low) pitch *= 1.8; const L = a.distanceTo(b), n = Math.floor((L - 0.3) / pitch), r = dia / 2;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) { const y = 0.15 + i * pitch; pts.push([r * 0.28, y], [r * 0.95, y + pitch * 0.18], [r, y + pitch * 0.3], [r * 0.42, y + pitch * 0.58], [r * 0.28, y + pitch * 0.98]); }
  const g = lathe(pts, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z);
  B.add(mat, g); B.add(m.galv, rod(a, b, 0.03, 6));
  // Ball-and-socket end fittings, so a string never looks detached from its steelwork.
  const q = b.clone().sub(a).normalize(); for (const [o, e] of [[a, 1], [b, -1]] as const) B.add(m.tower, rod(o.clone().addScaledVector(q, -0.12 * e), o.clone().addScaledVector(q, 0.17 * e), 0.075, 6));
}
export { insulator };

function damper(M: Members, x: number, y: number, z: number) {
  M.round(v(x, y - 0.02, z), v(x, y - 0.13, z), 0.018, 4); M.round(v(x, y - 0.13, z - 0.24), v(x, y - 0.13, z + 0.24), 0.009, 4);
  for (const e of [-1, 1]) M.round(v(x, y - 0.13, z + e * 0.13), v(x, y - 0.13, z + e * 0.28), 0.032, 6);
}

/** One complete tower: steelwork, plates, insulators, fittings and footings. */
export function tower(s: TowerSpec, m: Mats): { mat: THREE.Material; geo: THREE.BufferGeometry }[] {
  const M = new Members(), B = new Batch(), W = (y: number) => halfW(s.hw, y);
  const C = (y: number) => { const h = W(y); return [v(h, y, h), v(-h, y, h), v(-h, y, -h), v(h, y, -h)]; };
  const up = v(0, 1, 0), br = s.brace, big = s.H > 40;
  const out = (p: V3) => v(p.x, 0, p.z);
  const mid = (a: V3, b: V3, t = 0.5) => a.clone().lerp(b, t);
  const gus = (p: V3, face: V3, w: number) => { const u = v(face.z, 0, -face.x).normalize(); M.plate(p.clone().addScaledVector(up, -w * 0.6).addScaledVector(face, 0.02), p.clone().addScaledVector(up, w * 0.6).addScaledVector(face, 0.02), w, 0.016, u); };

  // Panel levels: tall K panels low down, then square X panels to the peak.
  const top = s.arms[2].y + s.arms[2].rise, lv = [...s.low]; let y = lv[lv.length - 1];
  const arms = s.arms.flatMap((a) => [a.y, a.y + a.rise]);
  while (y < top - 0.05) { const w = W(y) * 2, want = y + w * (big ? 0.82 : 0.95), nextArm = arms.find((a) => a > y + 0.05) ?? top; const n = Math.max(1, Math.round((nextArm - y) / (want - y))); const st = (nextArm - y) / n; for (let i = 0; i < n; i++) { y += st; lv.push(y); } }
  const peak = [top, ...Array.from({ length: big ? 4 : 3 }, (_, i, ) => top + ((s.H - top) * (i + 1)) / (big ? 4 : 3))];

  const panel = (y0: number, y1: number, kind: 'K' | 'X', leg: number, b: number) => {
    const A = C(y0), T = C(y1);
    for (let c = 0; c < 4; c++) M.angle(A[c], T[c], leg, out(A[c]));
    for (let f = 0; f < 4; f++) {
      const a0 = A[f], a1 = A[(f + 1) % 4], b0 = T[f], b1 = T[(f + 1) % 4], face = mid(a0, a1); face.y = 0; face.normalize();
      if (kind === 'X') {
        M.angle(a0, b1, b, face); M.angle(a1, b0, b, face.clone().negate());
        if (arms.some((q) => Math.abs(q - y1) < 0.02)) M.angle(b0, b1, b * 1.15, face);
      } else {
        // K panel: main diagonals meet at the middle of the horizontal above,
        // with redundant members halving the unsupported leg lengths.
        const ap = mid(b0, b1); M.angle(b0, b1, b * 1.2, face); M.angle(a0, ap, b * 1.35, face); M.angle(a1, ap, b * 1.35, face);
        for (const [l0, l1, d0] of [[a0, b0, a0], [a1, b1, a1]] as const) {
          const q1 = mid(d0, ap, 1 / 3), q2 = mid(d0, ap, 2 / 3), p1 = mid(l0, l1, 1 / 3), p2 = mid(l0, l1, 2 / 3);
          M.angle(p1, q1, b * 0.75, face); M.angle(p2, q2, b * 0.75, face); M.angle(p2, q1, b * 0.75, face); M.angle(l1, q2, b * 0.75, face);
        }
        gus(ap, face, big ? 0.5 : 0.28); gus(b0.clone().addScaledVector(b1.clone().sub(b0).normalize(), 0.12), face, big ? 0.34 : 0.2); gus(b1.clone().addScaledVector(b0.clone().sub(b1).normalize(), 0.12), face, big ? 0.34 : 0.2);
      }
    }
  };
  for (let i = 0; i < lv.length - 1; i++) { const low = i < s.low.length - 2, k = 1 - 0.45 * (lv[i] / s.H); panel(lv[i], lv[i + 1], low ? 'K' : 'X', s.leg * k, br * (low ? 1 : 0.72)); }
  for (let i = 0; i < peak.length - 1; i++) panel(peak[i], peak[i + 1], 'X', s.leg * 0.42, br * 0.55);
  // Plan bracing stops the square body lozenging at each arm.
  for (const q of [s.low[1], s.low[2], ...arms]) { const c = C(q); M.angle(c[0], c[2], br * 0.7); M.angle(c[1], c[3], br * 0.7); }
  const pk = C(s.H); for (let f = 0; f < 4; f++) M.angle(pk[f], pk[(f + 1) % 4], br * 0.7);
  // Earthwire bracket.
  M.plate(v(0, s.H - 0.05, -0.5), v(0, s.H - 0.05, 0.5), 0.16, 0.02); M.round(v(0, s.H, 0), v(0, s.H - 0.4, 0), 0.03);

  // Crossarms: two level bottom chords converging on the tip, two top chords
  // raking down to it, laced on all three faces.
  for (const a of s.arms) for (const k of [-1, 1]) {
    const h = W(a.y), hu = W(a.y + a.rise), tw = big ? 0.32 : 0.16;
    const b0 = v(k * h, a.y, h), b1 = v(k * h, a.y, -h), u0 = v(k * hu, a.y + a.rise, hu), u1 = v(k * hu, a.y + a.rise, -hu);
    const t0 = v(k * a.half, a.y, tw), t1 = v(k * a.half, a.y, -tw), tt = v(k * a.half, a.y + 0.28, 0), dn = v(0, -1, 0);
    M.angle(b0, t0, s.leg * 0.55, dn); M.angle(b1, t1, s.leg * 0.55, dn); M.angle(u0, tt.clone().setZ(tw * 0.6), s.leg * 0.45, up); M.angle(u1, tt.clone().setZ(-tw * 0.6), s.leg * 0.45, up);
    const n = Math.max(3, Math.round((a.half - h) / (big ? 1.35 : 0.95))), z = br * 0.62;
    for (let i = 0; i < n; i++) {
      const f = i / n, g = (i + 1) / n;
      const p0 = mid(b0, t0, f), p1 = mid(b1, t1, f), n0 = mid(b0, t0, g), n1 = mid(b1, t1, g), q0 = mid(u0, tt, f), q1 = mid(u1, tt, f), m0 = mid(u0, tt, g), m1 = mid(u1, tt, g);
      if (i) { M.angle(p0, p1, z, dn); M.angle(p0, q0, z, v(0, 0, 1)); M.angle(p1, q1, z, v(0, 0, -1)); if (i % 2) M.angle(q0, q1, z * 0.8, up); }
      M.angle(i % 2 ? p0 : p1, i % 2 ? n1 : n0, z, dn);
      if (i < n - 1) { M.angle(q0, n0, z, v(0, 0, 1)); M.angle(q1, n1, z, v(0, 0, -1)); } void m0; void m1;
    }
    M.plate(v(k * (a.half - 0.25), a.y + 0.2, 0), v(k * (a.half - 0.25), a.y - 0.34, 0), 0.34, 0.025, v(1, 0, 0));
    M.angle(v(k * a.half, a.y, 0.75), v(k * a.half, a.y, -0.75), br * 0.6, up);

    // Insulators and bundle fittings (suspension towers only; tension sets
    // follow the line direction and are placed by the line builder).
    if (!s.tension) {
      const x = k * (a.half - 0.25), y0 = a.y - 0.3, y1 = a.y - s.string, d = big ? 0.28 : 0.255, bo = bundleOffsets(s.bundle), cy = y1 - 0.55;
      insulator(B, m, v(x, y1, 0), v(x, y0, 0), d, big ? 0.17 : 0.143);
      // Arcing horns: paired racket-shaped loops steering a flashover clear.
      for (const e of [-1, 1]) {
        const loop = (yy: number, dirY: number, L: number) => { const P: V3[] = []; for (let i = 0; i <= 10; i++) { const q = (i / 10) * Math.PI * 1.55 - 0.4; P.push(v(x + Math.sin(q) * 0.13, yy + dirY * (0.16 + (1 - Math.cos(q)) * 0.12), e * (L + Math.sin(q * 0.5) * 0.12))); } M.round(v(x, yy, 0), P[0], 0.014, 5); for (let i = 1; i < P.length; i++) M.round(P[i - 1], P[i], 0.014, 5); };
        loop(y0 - 0.12, -1, big ? 0.42 : 0.2); loop(y1 + 0.02, 1, big ? 0.5 : 0.24);
      }
      M.plate(v(x, y1 + 0.05, 0), v(x, y1 - 0.2, 0), 0.12, 0.03, v(0, 0, 1));
      if (s.bundle === 4) { // yoke plate and four suspension clamps
        M.plate(v(x - 0.27, y1 - 0.2, 0), v(x + 0.27, y1 - 0.2, 0), 0.17, 0.025, up);
        M.round(v(x - 0.25, y1 - 0.2, 0), v(x - 0.25, cy - 0.25, 0), 0.018, 5); M.round(v(x + 0.25, y1 - 0.2, 0), v(x + 0.25, cy - 0.25, 0), 0.018, 5);
      } else M.round(v(x, y1 - 0.1, 0), v(x, cy, 0), 0.02, 5);
      for (const [ox, oy] of bo) { M.round(v(x + ox, cy + oy, -0.17), v(x + ox, cy + oy, 0.17), 0.036, 7); for (const e of [-1, 1]) { M.round(v(x + ox, cy + oy, e * 0.17), v(x + ox, cy + oy, e * 0.85), 0.021, 6); damper(M, x + ox, cy + oy - 0.02, e * (1.35 + (oy > 0 ? 0.35 : 0))); } }
    }
    // Circuit identification plates on the body below each arm.
    const py = a.y - 0.75, px = k * (W(py) + 0.06); if (big) { B.add(m.paint, box(0.03, 0.32, 0.5, px, py, 0), col(k > 0 ? '#1d5b9e' : '#c9a21b')); B.add(m.paint, box(0.034, 0.1, 0.5, px, py + 0.11, 0), col('#f3f3ee')); }
  }

  // Step bolts, anti-climbing guard, warning plates, concrete muffs.
  for (const c of [0, 2]) for (let q = 3.4, i = 0; q < s.H - 1.5; q += 0.38, i++) { const p = C(q)[c], d = i % 2 ? v(Math.sign(p.x), 0, 0) : v(0, 0, Math.sign(p.z)); M.round(p, p.clone().addScaledVector(d, 0.19), 0.011, 4); }
  const gy = big ? 3.9 : 3.2, G = C(gy);
  for (let i = 0; i < 4; i++) {
    const p = G[i], o = out(p).normalize();
    for (let r = 0; r < 4; r++) { const e = 0.5 + r * 0.16, yy = gy - 0.1 + r * 0.13, q = [v(p.x + e, yy, p.z), v(p.x, yy, p.z + e), v(p.x - e, yy, p.z), v(p.x, yy, p.z - e)]; for (let j = 0; j < 4; j++) M.round(q[j], q[(j + 1) % 4], 0.007, 3); }
    for (const d of [v(1, 0, 0), v(0, 0, 1), v(-1, 0, 0), v(0, 0, -1)]) M.angle(p, p.clone().addScaledVector(d, 1.05).setY(gy + 0.42), 0.04, up); void o;
    const f = C(0)[i]; B.add(m.concrete, box(big ? 1.05 : 0.6, 1.4, big ? 1.05 : 0.6, f.x, -1.05, f.z)); B.add(m.concrete, cyl(big ? 0.3 : 0.18, big ? 0.46 : 0.28, 0.35, 12, f.x, 0.3, f.z));
  }
  const sy = 2.7, sw = W(sy); B.add(m.paint, box(0.38, 0.48, 0.02, sw * 0.96, sy, sw + 0.03), col('#e8b90c')); B.add(m.paint, box(0.44, 0.22, 0.02, sw * 0.96, sy - 0.3, sw + 0.03), col('#f2f2ee'));
  M.angle(v(-sw, sy + 0.05, sw), v(sw, sy + 0.05, sw), 0.05, v(0, 0, 1));

  return [{ mat: m.tower, geo: M.geometry() }, ...B.geometries()];
}

/** Place one merged object many times. */
export function instances(parts: { mat: THREE.Material; geo: THREE.BufferGeometry }[], at: THREE.Matrix4[], cast = true): THREE.Group {
  const g = new THREE.Group();
  for (const { mat, geo } of parts) {
    const im = new THREE.InstancedMesh(geo, mat, at.length);
    at.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = cast && !mat.userData.noCast; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox();
    g.add(im);
  }
  return g;
}

/* ---------------------------------------------------------------- lines --- */
export type Wire = THREE.Vector3[];
export class Wires {
  private M = new Members(); mat: THREE.Matrix4 | null = null;
  /** Hang a conductor between two points; `sag` is the dip at mid-span. */
  span(a: V3, b: V3, sag: number, r: number, seg = 26): Wire {
    const P: V3[] = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); P.push(p); }
    this.line(P, r); return P;
  }
  line(P: V3[], r: number, n = detail.low ? 3 : 5) {
    if (this.mat) P = P.map((p) => p.clone().applyMatrix4(this.mat!));
    const M = this.M; let prev: V3[] | null = null, len = 0;
    for (let i = 0; i < P.length; i++) {
      const d = (P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)])).normalize();
      const s = Math.abs(d.y) > 0.95 ? v(1, 0, 0) : v(0, 1, 0).cross(d).normalize(), u = d.clone().cross(s).normalize(), ring: V3[] = [];
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; ring.push(s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a))); }
      if (i && prev) { const L = P[i].distanceTo(P[i - 1]); for (let k = 0; k < n; k++) { const q = (k + 1) % n, A = prev[k], B2 = prev[q], C = ring[k], D = ring[q]; for (const [c, o, y] of [[P[i - 1], A, len], [P[i - 1], B2, len], [P[i], D, len + L], [P[i - 1], A, len], [P[i], D, len + L], [P[i], C, len + L]] as [V3, V3, number][]) { M.pos.push(c.x + o.x * r, c.y + o.y * r, c.z + o.z * r); M.nor.push(o.x, o.y, o.z); M.uv.push(0, y); M.off.push(o.x * r, o.y * r, o.z * r); M.color.push(1, 1, 1); } } len += L; }
      prev = ring;
    }
  }
  build(mat: THREE.Material) { const m = new THREE.Mesh(this.M.geometry(), mat); m.frustumCulled = false; m.renderOrder = 3; return m; }
}

export type Line = { group: THREE.Group; phases: Wire[] };
/**
 * String a double-circuit line along a route. Straight-line positions get
 * suspension towers; anything turning more than a few degrees, and both ends,
 * gets a heavier tension tower with horizontal insulator sets and jumpers.
 */
export function buildLine(route: [number, number][], sus: TowerSpec, ten: TowerSpec, m: Mats, W: Wires, sagK: number, r: number): Line {
  const group = new THREE.Group(), n = route.length, sm: THREE.Matrix4[] = [], tm: THREE.Matrix4[] = [];
  const st: { p: V3; rot: number; ten: boolean }[] = route.map(([x, z], i) => {
    const a = route[Math.max(i - 1, 0)], b = route[Math.min(i + 1, n - 1)], din = Math.atan2(x - a[0], z - a[1]), dout = Math.atan2(b[0] - x, b[1] - z);
    let turn = dout - din; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); const end = i === 0 || i === n - 1, T = end || Math.abs(turn) > 0.13;
    const rot = i === 0 ? dout : i === n - 1 ? din : din + turn / 2;
    return { p: v(x, ground(x, z), z), rot, ten: T };
  });
  st.forEach((s) => (s.ten ? tm : sm).push(new THREE.Matrix4().compose(s.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), s.rot), v(1, 1, 1))));
  if (sm.length) group.add(instances(tower(sus, m), sm)); if (tm.length) group.add(instances(tower(ten, m), tm));
  const world = (s: (typeof st)[number], x: number, y: number, z = 0) => v(x, y, z).applyAxisAngle(v(0, 1, 0), s.rot).add(s.p);
  const phases: Wire[] = Array.from({ length: 6 }, () => []);
  const hs = hangPoints(sus), ht = hangPoints(ten), B = new Batch(), F = new Members(), S = new Members(), bo = bundleOffsets(sus.bundle), set = sus.H > 40 ? 6.2 : 2.6;
  for (let i = 0; i < n - 1; i++) {
    const A = st[i], Z = st[i + 1];
    for (let p = 0; p < 6; p++) {
      const ha = (A.ten ? ht : hs)[p], hz = (Z.ten ? ht : hs)[p];
      let a = world(A, ha.x, ha.y), b = world(Z, hz.x, hz.y); const L = a.distanceTo(b), sag = sagK * L * L, dir = b.clone().sub(a).normalize(), sl = (4 * sag) / L;
      const side = v(0, 1, 0).cross(dir).normalize();
      const string = (at: V3, d: V3): V3 => {
        const q = d.clone().setY(d.y - sl).normalize(), e = at.clone().addScaledVector(q, set);
        for (const k of sus.H > 40 ? [-0.24, 0.24] : [0]) insulator(B, m, at.clone().addScaledVector(q, 0.55).addScaledVector(side, k), e.clone().addScaledVector(q, -0.45).addScaledVector(side, k), sus.H > 40 ? 0.28 : 0.255, sus.H > 40 ? 0.19 : 0.15, m.porcelain, 8);
        for (const f of [0.5, set - 0.42]) F.plate(at.clone().addScaledVector(q, f).addScaledVector(side, -0.33), at.clone().addScaledVector(q, f).addScaledVector(side, 0.33), 0.16, 0.03, v(0, 1, 0));
        F.round(at, at.clone().addScaledVector(q, 0.5), 0.03);
        for (const [ox, oy] of bo) F.round(e.clone().addScaledVector(q, -0.4).addScaledVector(side, ox * 0.6), e.clone().addScaledVector(side, ox).add(v(0, oy, 0)), 0.022, 5);
        return e;
      };
      if (A.ten) a = string(a, dir); if (Z.ten) b = string(b, dir.clone().negate());
      const pts: V3[] = [];
      bo.forEach(([ox, oy], k) => { const P = W.span(a.clone().addScaledVector(side, ox).add(v(0, oy, 0)), b.clone().addScaledVector(side, ox).add(v(0, oy, 0)), sag, r); if (!k) for (const q of P) pts.push(q.clone().addScaledVector(side, -ox).add(v(0, -oy, 0))); });
      phases[p].push(...pts);
      // Bundle spacers roughly every 55 m.
      if (sus.bundle > 1) { const ns = Math.round(L / 55); for (let q = 1; q < ns; q++) { const t = (q + (q % 2 ? 0.08 : -0.06)) / ns, c = a.clone().lerp(b, t); c.y -= sag * 4 * t * (1 - t); const cs = bo.map(([ox, oy]) => c.clone().addScaledVector(side, ox).add(v(0, oy, 0))); S.plate(cs[0], cs[1], 0.05, 0.03); S.plate(cs[1], cs[3], 0.05, 0.03); S.plate(cs[3], cs[2], 0.05, 0.03); S.plate(cs[2], cs[0], 0.05, 0.03); cs.forEach((q2) => S.round(q2.clone().addScaledVector(dir, -0.07), q2.clone().addScaledVector(dir, 0.07), 0.034, 6)); } }
      // Jumper loops carry the current past a tension tower.
      if (Z.ten && i < n - 2) {
        const nz = st[i + 2], hn = (nz.ten ? ht : hs)[p], c0 = world(Z, hz.x, hz.y), d2 = world(nz, hn.x, hn.y).sub(c0).normalize(), L2 = 340, s2 = 4 * sagK * L2; d2.y -= s2; d2.normalize(); const e2 = c0.clone().addScaledVector(d2, set);
        for (const [ox, oy] of bo) { const o = v(ox, oy, 0).applyAxisAngle(v(0, 1, 0), Z.rot), P: V3[] = []; for (let q = 0; q <= 14; q++) { const t = q / 14, w = b.clone().lerp(e2, t); w.y -= Math.sin(t * Math.PI) * (sus.H > 40 ? 4.1 : 1.9); P.push(w.add(o)); } W.line(P, r); }
      }
    }
    // Earthwire, tighter than the conductors below it.
    const a = world(A, 0, (A.ten ? ten : sus).H - 0.35), b = world(Z, 0, (Z.ten ? ten : sus).H - 0.35), L = a.distanceTo(b); W.span(a, b, sagK * L * L * 0.78, r * 0.72);
  }
  group.add(B.build()); const fit = new THREE.Mesh(F.geometry(), m.tower); fit.castShadow = true; group.add(fit);
  if (sus.bundle > 1) { const sp = new THREE.Mesh(S.geometry(), m.wire); sp.renderOrder = 3; group.add(sp); }
  return { group, phases };
}

export const mergeAll = (g: THREE.BufferGeometry[]) => mergeGeometries(g, false)!;
