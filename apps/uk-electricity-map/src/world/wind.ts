/**
 * Offshore wind. Turbines follow the 8 MW, 167 m-rotor direct-drive class used
 * at Hornsea 2: aerofoil blades with real twist and taper, a yellow transition
 * piece with boat landing, and a jacket-founded offshore substation.
 */
import * as THREE from 'three';
import { Batch, v, rod, box, cyl, lathe, col, faces, type V3 } from './gfx';
import type { Mats } from './materials';
import { instances, Members } from './steel';
import { rng } from './rng';

export const HUB = 112, R = 83.5, YAW = -2.25; // rotor faces the south-westerly wind

/** NACA-style section, blended to a circle at the root. */
function section(n: number, t: number, round: number): [number, number][] {
  const P: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = 0.5 + 0.5 * Math.cos(a), s = Math.sin(a) >= 0 ? 1 : -1;
    const y = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), camber = 0.035 * 4 * x * (1 - x);
    P.push([(x - 0.3) * (1 - round) + (Math.cos(a) * 0.5) * round, (s * y + camber) * (1 - round) + Math.sin(a) * 0.5 * round]);
  }
  return P;
}
export function blade(lite = false): THREE.BufferGeometry {
  let S = [ // r, chord, twist°, thickness, roundness
    [2.2, 4.2, 15, 1, 1], [5, 4.2, 15, 1, 1], [9, 4.6, 14.6, 0.75, 0.62], [13, 5.15, 13.8, 0.5, 0.2], [17.5, 5.45, 12, 0.39, 0.03], [23, 5.2, 9.6, 0.33, 0], [30, 4.55, 7.2, 0.28, 0], [38, 3.85, 5.1, 0.25, 0],
    [47, 3.2, 3.4, 0.23, 0], [56, 2.62, 2, 0.21, 0], [64, 2.12, 1, 0.2, 0], [71, 1.68, 0.2, 0.19, 0], [77, 1.25, -0.4, 0.18, 0], [80.8, 0.85, -0.7, 0.18, 0], [82.8, 0.45, -0.8, 0.18, 0], [83.5, 0.06, -0.8, 0.18, 0]];
  if (lite) S = S.filter((_, i) => !(i % 2) || i === S.length - 1); const n = lite ? 8 : 26, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  S.forEach(([r, c, tw, th, ro], j) => {
    const a = THREE.MathUtils.degToRad(tw + 2), pre = 3.4 * Math.pow(r / R, 2.4); // pre-bend, away from the tower
    section(n, th, ro).forEach(([x, y], i) => { const X = x * c, Y = y * c; pos.push(X * Math.cos(a) - Y * Math.sin(a), r, X * Math.sin(a) + Y * Math.cos(a) + pre); uv.push(i / n, r / 4); });
    if (j) for (let i = 0; i < n; i++) { const p = (j - 1) * n + i, q = (j - 1) * n + ((i + 1) % n); idx.push(p, p + n, q, q, p + n, q + n); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function railing(B: Batch, mat: THREE.Material, ring: V3[], closed = true, h = 1.1) {
  const n = ring.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = ring[i], b = ring[(i + 1) % n]; for (const y of [0.55, h]) B.add(mat, rod(a.clone().setY(a.y + y), b.clone().setY(b.y + y), 0.028, 5)); B.add(mat, rod(a, a.clone().setY(a.y + h), 0.03, 5)); }
}
export { railing };

/** `lite` leaves out everything that cannot be made out from half a kilometre. */
export function turbineParts(m: Mats, lite = false) {
  const few = (n: number) => (lite ? Math.max(8, n >> 2) : n);
  const B = new Batch(), ring = (r: number, y: number, n: number, a0 = 0) => Array.from({ length: n }, (_, i) => v(Math.cos(a0 + (i / n) * 6.2832) * r, y, Math.sin(a0 + (i / n) * 6.2832) * r));
  // Monopile and transition piece.
  B.add(m.darkSteel, cyl(3.3, 3.3, 9, few(32), 0, -8, 0), col('#6b6f5e')); B.add(m.yellow, cyl(3.35, 3.35, 18.2, few(40), 0, 1, 0));
  if (!lite) B.add(m.yellow, cyl(3.5, 3.5, 0.35, 40, 0, 1, 0)); B.add(m.black, cyl(3.38, 3.38, 1.1, few(40), 0, 0.05, 0), col('#4c5138'));
  // Working platform: grating, brackets, rail, davit crane.
  B.add(m.galv, cyl(6.1, 6.1, 0.18, few(40), 0, 19.1, 0)); if (!lite) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, c = Math.cos(a), s = Math.sin(a); B.add(m.yellow, rod(v(c * 5.8, 19.1, s * 5.8), v(c * 3.3, 16.8, s * 3.3), 0.11, 6)); }
  if (!lite) railing(B, m.yellow, ring(6, 19.25, 28)); B.add(m.yellow, rod(v(4.6, 19.2, 3.2), v(4.6, 23.6, 3.2), 0.16)); B.add(m.yellow, rod(v(4.6, 23.6, 3.2), v(7.7, 24.1, 5.2), 0.12)); B.add(m.paint, box(1.5, 1.7, 0.9, -4.3, 19.25, 2.4), col('#c9cdce'));
  // Boat landing: twin fenders with a ladder between, on two sides.
  if (!lite) for (const s of [1, -1]) {
    for (const x of [-0.95, 0.95]) { B.add(m.yellow, rod(v(x, -3, s * 4.55), v(x, 10.5, s * 4.55), 0.19, 10)); for (const y of [0.5, 5, 9.8]) B.add(m.yellow, rod(v(x, y, s * 4.55), v(x, y, s * 3.2), 0.13, 8)); }
    for (const x of [-0.24, 0.24]) B.add(m.yellow, rod(v(x, -2, s * 4.2), v(x, 20.2, s * 3.95), 0.035, 5)); for (let y = -1.8; y < 20; y += 0.3) B.add(m.yellow, rod(v(-0.24, y, s * (4.2 - 0.011 * (y + 2))), v(0.24, y, s * (4.2 - 0.011 * (y + 2))), 0.018, 4));
    B.add(m.galv, box(2.6, 0.1, 1.3, 0, 10.6, s * 4)); railing(B, m.yellow, [v(-1.3, 10.7, s * 3.4), v(-1.3, 10.7, s * 4.65), v(-0.4, 10.7, s * 4.65)], false); railing(B, m.yellow, [v(1.3, 10.7, s * 3.4), v(1.3, 10.7, s * 4.65), v(0.4, 10.7, s * 4.65)], false);
  }
  if (!lite) for (const a of [0.6, 1.0, 2.4]) B.add(m.yellow, rod(v(Math.cos(a) * 3.7, -6, Math.sin(a) * 3.7), v(Math.cos(a) * 3.55, 17, Math.sin(a) * 3.55), 0.16, 8)); // J-tubes for the array cables
  // Identification panel.
  B.add(m.paint, box(2.4, 1.3, 0.05, 0, 13.3, 3.42), col('#141617'));
  // Tower: four bolted cans, slight flanges, door.
  const T0 = 19.2, T1 = HUB - 2.6, rad = (y: number) => 3.15 + (2.05 - 3.15) * ((y - T0) / (T1 - T0)), cans = [T0, 40, 63, 87, T1];
  for (let i = 0; i < 4; i++) { B.add(m.white, cyl(rad(cans[i + 1]), rad(cans[i]), cans[i + 1] - cans[i], few(48), 0, cans[i], 0)); if (i && !lite) B.add(m.white, cyl(rad(cans[i]) + 0.035, rad(cans[i]) + 0.035, 0.22, 48, 0, cans[i] - 0.11, 0), col('#d3d8da')); }
  B.add(m.paint, box(1.0, 2.3, 0.2, 0, 19.7, -3.08), col('#b9bfc2')); B.add(m.galv, box(1.5, 0.12, 1.2, 0, 19.55, -3.5));
  // Nacelle, turned into the wind. +z is upwind in local space.
  const N = new Batch();
  N.at(v(0, HUB, 0), YAW, () => {
    const hull = lathe([[0, -9.2], [2.6, -9.15], [3.1, -8.7], [3.25, -7.5], [3.25, 1.6], [3.1, 2.1]], few(40)); hull.rotateX(Math.PI / 2); hull.scale(1, 1.02, 1); N.add(m.white, hull);
    const gen = lathe([[3.1, 1.9], [3.75, 2.05], [3.9, 2.4], [3.9, 4.5], [3.75, 4.85], [2.5, 5.0]], few(48)); gen.rotateX(Math.PI / 2); N.add(m.white, gen, col('#dde2e4'));
    if (!lite) for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; N.add(m.white, box(0.14, 2.0, 0.1, Math.cos(a) * 3.9, 0, Math.sin(a) * 3.9).rotateX(Math.PI / 2).translate(0, 0, 0).translate(0, 0, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 2.45)), col('#cfd5d7')); }
    N.add(m.white, cyl(2.15, 2.15, 1.4, few(40), 0, -4.0, -0.6));
    // Roof: passive cooler, heli-hoist platform, instruments.
    N.add(m.galv, box(4.6, 2.1, 0.45, 0, 3.35, -7.0)); for (const x of [-2.1, 0, 2.1]) N.add(m.white, box(0.14, 2.6, 0.7, x, 3.0, -7.0));
    N.add(m.galv, box(4.4, 0.12, 5.2, 0, 3.36, -3.4)); if (!lite) railing(N, m.red, [v(-2.2, 3.45, -0.8), v(-2.2, 3.45, -6), v(2.2, 3.45, -6), v(2.2, 3.45, -0.8)], true, 1.15);
    for (const x of [-1.4, 1.4]) { N.add(m.galv, rod(v(x, 5.4, -7), v(x, 7.2, -7), 0.03, 5)); } N.add(m.beacon, cyl(0.16, 0.16, 0.4, 10, 1.9, 4.6, -0.7)); N.add(m.beacon, cyl(0.16, 0.16, 0.4, 10, -1.9, 4.6, -0.7));
  });
  // Rotor: spinner, pitch bearings, three blades.
  const Rr = new Batch(), sp = lathe([[2.5, -1.9], [2.75, -1.4], [2.75, 1.2], [2.45, 2.3], [1.7, 3.1], [0.8, 3.55], [0, 3.7]], few(36)); sp.rotateX(Math.PI / 2); Rr.add(m.white, sp);
  for (let i = 0; i < 3; i++) { const q = (i * Math.PI * 2) / 3, b = blade(lite); b.rotateZ(q); Rr.add(m.white, b); const c = cyl(2.16, 2.2, 0.9, few(32), 0, 1.75, 0); c.rotateZ(q); Rr.add(m.white, c, col('#cfd4d6')); }
  return { fixed: [...B.geometries(), ...N.geometries()], rotor: Rr.geometries() };
}

export type Farm = { group: THREE.Group; update: (t: number) => void; positions: V3[]; pick: (eye: V3, seen: THREE.Frustum) => void };
export function windFarm(m: Mats, lite = false): Farm {
  const r = rng(5), P: V3[] = [];
  for (let row = 0; row < 6; row++) for (let i = 0; i < 6; i++) { const x = -1750 - row * 960 + (r() - 0.5) * 60, z = -2650 + i * 1010 + (row % 2) * 480 + (r() - 0.5) * 60; if (Math.hypot(x + 2230, z - 480) > 420) P.push(v(x, 0, z)); }
  const group = new THREE.Group(), q = new THREE.Quaternion(), face = P.map(() => (r() - 0.5) * 0.1), all = P.map((_, i) => i);
  const stand = P.map((p, i) => new THREE.Matrix4().compose(p, q.clone().setFromAxisAngle(v(0, 1, 0), face[i]), v(1, 1, 1)));
  // Full detail, and on phones a plain version for any turbine too far off to tell.
  const sets = (lite ? [false, true] : [false]).map((plain) => {
    const parts = turbineParts(m, plain), fixed = instances(parts.fixed, stand); group.add(fixed);
    const rot = parts.rotor.map(({ mat, geo }) => { const im = new THREE.InstancedMesh(geo, mat, P.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im); return im; });
    return { fixed: fixed.children as THREE.InstancedMesh[], rot, list: plain ? [] : all };
  });
  const base = P.map((p, i) => { const yaw = YAW + face[i]; const f = v(Math.sin(yaw), 0, Math.cos(yaw)); return new THREE.Matrix4().compose(p.clone().add(v(0, HUB + 0.55, 0)).addScaledVector(f, 7.1), new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -0.1)), v(1, 1, 1)); });
  const phase = P.map(() => r() * 6.28), rate = P.map(() => 0.86 + r() * 0.14), spin = new THREE.Matrix4(), out = new THREE.Matrix4();
  const update = (t: number) => { for (const { rot, list } of sets) { list.forEach((i, k) => { spin.makeRotationZ(-(phase[i] + t * rate[i])); out.multiplyMatrices(base[i], spin); for (const im of rot) im.setMatrixAt(k, out); }); for (const im of rot) { im.count = list.length; im.visible = list.length > 0; im.instanceMatrix.needsUpdate = true; } } };
  const ball = new THREE.Sphere(v(), 120);
  /** Phones only: which turbines are in view, and which of those deserve full detail. */
  const pick = (eye: V3, seen: THREE.Frustum) => {
    if (!lite) return; sets.forEach((s) => (s.list = []));
    for (const i of all) { ball.center.copy(P[i]).setY(95); if (seen.intersectsSphere(ball)) sets[eye.distanceTo(ball.center) < 480 ? 0 : 1].list.push(i); }
    for (const { fixed, list } of sets) for (const im of fixed) { list.forEach((i, k) => im.setMatrixAt(k, stand[i])); im.count = list.length; im.visible = list.length > 0; im.instanceMatrix.needsUpdate = true; }
  };
  update(0);
  return { group, update, positions: P, pick };
}

/** Offshore substation: four-leg jacket, cellar deck, three-storey topside. */
export function offshoreSubstation(m: Mats): THREE.Group {
  const B = new Batch(), M = new Members(), L = [[-13, -9], [13, -9], [13, 9], [-13, 9]] as const;
  const leg = (i: number, y: number) => { const k = 1 + (22 - y) * 0.011; return v(L[i][0] * k, y, L[i][1] * k); };
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.add(m.yellow, rod(leg(i, -10), leg(i, 22), 0.95, 16)); for (const [a, b] of [[-8, 3], [3, 12.5], [12.5, 21.5]]) { B.add(m.yellow, rod(leg(i, a), leg(j, b), 0.42, 10)); B.add(m.yellow, rod(leg(j, a), leg(i, b), 0.42, 10)); } B.add(m.yellow, rod(leg(i, 3), leg(j, 3), 0.38, 10)); }
  const deck = (y: number, w: number, d: number) => { B.add(m.galv, box(w, 0.5, d, 0, y, 0), col('#a9adaf')); const r = [v(-w / 2, y + 0.5, -d / 2), v(0, y + 0.5, -d / 2), v(w / 2, y + 0.5, -d / 2), v(w / 2, y + 0.5, 0), v(w / 2, y + 0.5, d / 2), v(0, y + 0.5, d / 2), v(-w / 2, y + 0.5, d / 2), v(-w / 2, y + 0.5, 0)]; railing(B, m.yellow, r); };
  deck(22, 40, 27); deck(28, 40, 27); deck(34, 40, 27); deck(40, 36, 25);
  for (const x of [-19, -9.5, 0, 9.5, 19]) for (const z of [-12.6, 12.6]) B.add(m.yellow, rod(v(x, 22, z), v(x, 40, z), 0.24, 8));
  B.add(m.clad, box(33, 5.3, 20, 0, 22.5, 0), col('#dfe3e4')); B.add(m.clad, box(30, 5.3, 19, -1, 28.5, 0), col('#dfe3e4')); B.add(m.clad, box(24, 5.3, 18, 4, 34.5, 0), col('#d5dadc'));
  for (const x of [-10, 2]) { B.add(m.galv, box(8, 4.2, 5.4, x, 40.5, -6), col('#8d959a')); for (let i = 0; i < 9; i++) B.add(m.galv, box(0.12, 3.4, 5.8, x - 3.6 + i * 0.9, 40.9, 3.5)); }
  for (const x of [-15, 14]) for (let i = 0; i < 6; i++) B.add(m.galv, box(0.12, 3.2, 5, x + i * 0.5, 28.9, -11.4));
  // Pedestal crane and lattice mast.
  B.add(m.yellow, cyl(1.1, 1.3, 9, 18, 16, 40, 9)); B.add(m.yellow, box(3.6, 2.8, 3, 16, 48.6, 9)); for (const z of [-0.6, 0.6]) M.round(v(16, 50.4, 9 + z), v(-7, 57, 9 + z * 0.4), 0.16, 6); for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12; M.round(v(16 - 23 * a, 50.4 + 6.6 * a, 9 - 0.6 * (1 - a * 0.6)), v(16 - 23 * b, 50.4 + 6.6 * b, 9 + 0.6 * (1 - b * 0.6)), 0.06, 4); }
  for (const [x, z] of [[-15.4, -9.4], [-14.6, -9.4], [-15, -8.7]]) M.round(v(x, 40.5, z), v(-15 + (x + 15) * 0.3, 64, -9.1 + (z + 9.1) * 0.3), 0.07, 5); for (let i = 0; i < 14; i++) M.round(v(-15.4 + i * 0.02, 41 + i * 1.6, -9.4), v(-14.6 - i * 0.02, 42.6 + i * 1.6, -9.4), 0.03, 4);
  B.add(m.beacon, cyl(0.2, 0.2, 0.5, 10, -15, 64, -9.1));
  for (const x of [-1.2, 1.2]) B.add(m.yellow, rod(v(x, -4, 13.2), v(x, 14, 11.6), 0.25, 10));
  // Export cables drop down J-tubes on the landward side.
  for (const z of [-4, 0, 4]) B.add(m.yellow, rod(v(14.6, -9, z), v(13.2, 21.8, z), 0.28, 10));
  void faces;
  const g = B.build(); const s = new THREE.Mesh(M.geometry(), m.tower); s.castShadow = true; g.add(s); return g;
}
