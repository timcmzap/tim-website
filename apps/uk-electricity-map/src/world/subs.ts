/**
 * Substations. Air-insulated yards built from the pieces you would actually
 * find in them: line gantries, busbars on post insulators, disconnectors,
 * live-tank breakers, current transformers, and supergrid transformers with
 * their coolers, conservators and bushings.
 */
import * as THREE from 'three';
import { detail } from './gfx';
import { Kit, v, col, faces } from './kit';
import { lathe, type V3 } from './gfx';
import { hangPoints, L6T, L4T, L4, insulator, bundleOffsets, type TowerSpec } from './steel';
import { PADS, L400, NORTH, NUC, L132, L33, ground } from './plan';
import { rng } from './rng';

/** Ribbed insulator column standing on `y`. */
export function stack(k: Kit, x: number, y: number, z: number, h: number, r: number, mat: THREE.Material = k.m.porcelain, seg = 9, pitch = 0.16) {
  if (h < 2 && pitch === 0.16) { seg = 7; pitch = 0.2; } if (detail.low) pitch *= 1.8;
  const n = Math.max(3, Math.round(h / pitch)), p: [number, number][] = [[r * 0.6, 0]];
  for (let i = 0; i < n; i++) { const q = (i / n) * h; p.push([r, q + 0.25 * (h / n)], [r * 0.58, q + 0.9 * (h / n)]); } p.push([r * 0.6, h], [0, h]);
  const g = lathe(p, seg); g.translate(x, y, z); k.B.add(mat, g); k.cyl(k.m.galv, r * 0.75, r * 0.75, 0.1, x, y + h, z, 10);
}
function support(k: Kit, x: number, z: number, h: number, w = 0.42) { // small lattice support column
  const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => v(x + (a * w) / 2, 0, z + (b * w) / 2));
  k.box(k.m.concrete, w + 0.4, 0.22, w + 0.4, x, 0, z); const n = Math.max(2, Math.round(h / (w * 1.5)));
  for (let i = 0; i < 4; i++) { k.M.angle(c[i], c[i].clone().setY(h), 0.07, v(c[i].x - x, 0, c[i].z - z)); for (let j = 0; j < n; j++) { const a = c[i].clone().setY((j * h) / n), b = c[(i + 1) % 4].clone().setY(((j + 1) * h) / n), a2 = c[(i + 1) % 4].clone().setY((j * h) / n), b2 = c[i].clone().setY(((j + 1) * h) / n); j % 2 ? k.M.angle(a, b, 0.04) : k.M.angle(a2, b2, 0.04); } }
  k.box(k.m.galv, w + 0.12, 0.05, w + 0.12, x, h, z);
}
export const post = (k: Kit, x: number, z: number, top: number, ins: number) => { support(k, x, z, top - ins - 0.1); stack(k, x, top - ins, z, ins, ins > 2 ? 0.17 : 0.12); };

/** Lattice portal: two columns and a beam that anchor the incoming wires. */
export function gantry(k: Kit, span: number, h: number, big = true) {
  const w = big ? 1.5 : 0.8, leg = big ? 0.13 : 0.08, br = big ? 0.065 : 0.045;
  for (const s of [-1, 1]) {
    const cx = (s * span) / 2, C = (y: number) => { const q = (w / 2) * (1 - 0.35 * (y / h)); return [v(cx + q, y, q), v(cx - q, y, q), v(cx - q, y, -q), v(cx + q, y, -q)]; }, H = h + (big ? 4 : 2), n = Math.round(H / (w * 1.05));
    for (let i = 0; i < n; i++) { const a = C((i * H) / n), b = C(((i + 1) * H) / n); for (let f = 0; f < 4; f++) { const o = v(a[f].x - cx, 0, a[f].z); k.M.angle(a[f], b[f], leg, o); k.M.angle(a[f], b[(f + 1) % 4], br); k.M.angle(a[(f + 1) % 4], b[f], br); if (i % 3 === 0) k.M.angle(a[f], a[(f + 1) % 4], br); } }
    for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) k.box(k.m.concrete, 0.7, 0.35, 0.7, cx + (a * w) / 2, 0, (b * w) / 2);
  }
  const n = Math.round(span / (w * 1.0)), q = w * 0.36, P = (i: number) => { const x = -span / 2 + (span * i) / n; return [v(x, h + q, q), v(x, h - q, q), v(x, h - q, -q), v(x, h + q, -q)]; };
  for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1); for (let f = 0; f < 4; f++) { k.M.angle(a[f], b[f], leg * 0.8); i % 2 ? k.M.angle(a[f], b[(f + 1) % 4], br) : k.M.angle(a[(f + 1) % 4], b[f], br); } }
}

export function breaker(k: Kit, x: number, z: number, kv: number) { // live-tank SF6 breaker, one phase
  const s = kv / 400; support(k, x, z, 2.5 * (0.6 + 0.4 * s), 0.5); const y = 2.6 * (0.6 + 0.4 * s), h = 3.5 * s + 0.3; stack(k, x, y, z, h, 0.2);
  k.cyl(k.m.galv, 0.24, 0.24, 0.5, x, y + h, z, 12); for (const e of kv > 200 ? [-1, 1] : [1]) { const a = v(x, y + h + 0.35, z), b = v(x, y + h + (kv > 200 ? 1.0 : 1.4), z + e * (kv > 200 ? 2.3 : 0)); insulator(k.B, k.m, a, b, 0.42, 0.17, k.m.porcelain, 9); k.B.add(k.m.alu, lathe([[0, 0], [0.24, 0.02], [0.24, 0.24], [0, 0.26]], 12).translate(b.x, b.y - 0.1, b.z)); }
  k.box(k.m.galv, 0.7, 1.0, 0.5, x + 0.6, 1.0, z, '#c4c9ca');
}
export function ct(k: Kit, x: number, z: number, kv: number) { const s = kv / 400; support(k, x, z, 2.2, 0.55); k.cyl(k.m.galv, 0.42, 0.42, 0.7, x, 2.3, z, 14, '#aab0b2'); stack(k, x, 3, z, 3.6 * s + 0.4, 0.27); k.cyl(k.m.galv, 0.4 * (0.6 + s * 0.4), 0.46 * (0.6 + s * 0.4), 0.95, x, 3.5 + 3.6 * s, z, 16, '#b7bcbd'); }
export function disconnector(k: Kit, x: number, z: number, kv: number, open = false) { // rotating-centre-post isolator along z
  const s = kv / 400, L = 2.7 * s + 0.5, h = 2.4 + 0, ins = 3.3 * s + 0.35; k.M.plate(v(x, h + 0.1, z - L - 0.2), v(x, h + 0.1, z + L + 0.2), 0.3, 0.2); support(k, x, z - L * 0.75, h, 0.4); support(k, x, z + L * 0.75, h, 0.4);
  for (const e of [-L, 0, L]) stack(k, x, h + 0.2, z + e, ins, 0.15); const y = h + 0.35 + ins, a = open ? 1.1 : 0; k.rod(k.m.alu, v(x - Math.sin(a) * L, y, z - Math.cos(a) * L), v(x + Math.sin(a) * L, y, z + Math.cos(a) * L), 0.055, 8);
}
export function busbar(k: Kit, x0: number, x1: number, z: number, y: number, ins: number, step: number) { k.rod(k.m.alu, v(x0, y, z), v(x1, y, z), 0.09, 10); const n = Math.round((x1 - x0) / step); for (let i = 0; i <= n; i++) post(k, x0 + 0.8 + ((x1 - x0 - 1.6) * i) / n, z, y - 0.1, ins); }

/** Supergrid or grid transformer. `s` = 1 for a 240 MVA 400/132 kV unit. */
export function transformer(k: Kit, s: number, hv: number, lv: number, walls = true) {
  const grey = '#7f8b8d', L = 9.2 * s, W = 3.6 * s, H = 4.4 * s, m = k.m;
  k.slab(m.concrete, L + 7 * s, W + 9 * s, 0, 0.06, 0.5 * s); k.box(m.concrete, L + 7.4 * s, 0.35, 0.25, 0, 0, W / 2 + 5 * s); k.box(m.concrete, L + 7.4 * s, 0.35, 0.25, 0, 0, -W / 2 - 4 * s); for (const e of [-1, 1]) k.box(m.concrete, 0.25, 0.35, W + 9 * s, e * (L / 2 + 3.6 * s), 0, 0.5 * s);
  k.slab(m.gravel, L + 6.6 * s, W + 8.4 * s, 0, 0.09, 0.5 * s);
  k.box(m.enamel, L, H, W, 0, 0.45 * s, 0, grey); for (let i = 0; i <= 8; i++) for (const e of [-1, 1]) k.box(m.enamel, 0.16 * s, H * 0.94, 0.2 * s, -L / 2 + (L * i) / 8, 0.5 * s, e * (W / 2 + 0.1 * s), grey);
  for (const y of [0.5 * s, 0.45 * s + H * 0.5, 0.45 * s + H - 0.15]) k.box(m.enamel, L + 0.24, 0.14 * s, W + 0.5 * s, 0, y, 0, grey); k.box(m.enamel, L + 0.3 * s, 0.12 * s, W + 0.3 * s, 0, 0.45 * s + H, 0, '#9aa4a5');
  const top = 0.57 * s + H;
  // Radiator banks with fans, fed by header pipes.
  for (const e of [-1, 1]) for (let i = 0; i < 16; i++) k.box(m.enamel, 1.9 * s, 3.3 * s, 0.05 * s, e * (L / 2 + 1.7 * s), 0.9 * s, -W * 0.62 + i * 0.29 * s, '#a3adae');
  for (const e of [-1, 1]) { for (const y of [1.0 * s, 4.1 * s]) k.rod(m.enamel, v(e * (L / 2 + 1.7 * s), y, -W * 0.66), v(e * (L / 2 + 1.7 * s), y, W * 0.66 + 0.6 * s), 0.13 * s, 8, grey); for (const z of [-W * 0.3, W * 0.4]) k.cyl(m.darkSteel, 0.5 * s, 0.5 * s, 0.18 * s, e * (L / 2 + 1.7 * s), 0.62 * s, z, 16); }
  // Conservator tank, Buchholz pipe, pressure relief, marshalling kiosk, ladder.
  const cons = lathe([[0, 0], [0.62 * s, 0.05], [0.68 * s, 0.2], [0.68 * s, 4.6 * s], [0.62 * s, 4.75 * s], [0, 4.8 * s]], 20); cons.rotateZ(-Math.PI / 2); cons.translate(-L * 0.05, top + 2.2 * s, -W * 0.72); k.B.add(m.enamel, cons, col(grey)); for (const x of [0.6, 3.8]) k.box(m.enamel, 0.16 * s, 1.7 * s, 0.5 * s, -L * 0.05 + x * s, top, -W * 0.6, grey); k.rod(m.enamel, v(1.2 * s, top, -W * 0.3), v(1.2 * s, top + 1.8 * s, -W * 0.72), 0.08 * s, 8, grey);
  k.box(m.enamel, 1.2 * s, 1.9 * s, 0.6 * s, L * 0.36, 0.5 * s, W / 2 + 0.6 * s, '#c5caca'); k.box(m.enamel, 1.6 * s, 2.3 * s, 0.9 * s, -L * 0.32, 0.4 * s, W / 2 + 0.8 * s, '#b7bdbd'); for (const x of [-0.2, 0.2]) k.rod(m.enamel, v(L * 0.1 + x, 0, W / 2 + 0.35 * s), v(L * 0.1 + x, top + 0.9, W / 2 + 0.35 * s), 0.025, 5);
  // Bushings: tall on the high-voltage side, short on the low.
  const hvT: V3[] = [], lvT: V3[] = [];
  for (let i = -1; i <= 1; i++) { const x = i * 3.0 * s, h = 1.1 + (hv / 400) * 3.7, a = v(x, top + 0.75 * s, W * 0.22), b = v(x + i * 0.35 * s, top + 0.75 * s + h, W * 0.22 + 0.7 * s); k.cyl(m.enamel, 0.32 * s, 0.42 * s, 0.8 * s, x, top, W * 0.22, 14, grey); insulator(k.B, m, a, b, 0.55 * (0.5 + hv / 800), 0.17, m.porcelainBrown, 10); k.rod(m.alu, b, b.clone().add(v(0, 0.35, 0)), 0.05, 8); hvT.push(b.clone().add(v(0, 0.35, 0)));
    const x2 = i * 2.1 * s, h2 = 0.6 + (lv / 400) * 3.7, a2 = v(x2, top + 0.45 * s, -W * 0.28), b2 = v(x2, top + 0.45 * s + h2, -W * 0.28 - 0.25 * s); k.cyl(m.enamel, 0.24 * s, 0.3 * s, 0.5 * s, x2, top, -W * 0.28, 12, grey); insulator(k.B, m, a2, b2, 0.34 * (0.6 + lv / 600), 0.15, m.porcelainBrown, 10); lvT.push(b2.clone()); }
  if (walls) for (const e of [-1, 1]) k.box(m.concrete, 0.4 * s, 7.4 * s, W + 9 * s, e * (L / 2 + 5 * s), 0, 0.5 * s); // blast walls
  return { hv: hvT, lv: lvT };
}

export function kiosk(k: Kit, w: number, h: number, d: number, x: number, z: number, c = '#5d6e5c') { k.box(k.m.concrete, w + 0.5, 0.15, d + 0.5, x, 0, z); k.box(k.m.paint, w, h, d, x, 0.15, z, c); k.box(k.m.paint, w + 0.16, 0.12, d + 0.16, x, h + 0.15, z, c); for (const e of [-0.5, 0.5]) k.box(k.m.paint, w * 0.42, h * 0.82, 0.04, x + e * w * 0.46, 0.25, z + d / 2 + 0.02, c); k.box(k.m.paint, 0.3, 0.26, 0.02, x + w * 0.2, h * 0.6, z + d / 2 + 0.05, '#e8b90c'); }
export function lampPost(k: Kit, x: number, z: number, h = 8, rot = 0) { k.at(v(x, 0, z), rot, () => { k.cyl(k.m.galv, 0.05, 0.085, h, 0, 0, 0, 8); k.rod(k.m.galv, v(0, h, 0), v(0, h + 0.18, 1.1), 0.035, 6); k.box(k.m.darkSteel, 0.26, 0.09, 0.6, 0, h + 0.12, 1.3); k.box(k.m.lamp, 0.2, 0.02, 0.46, 0, h + 0.1, 1.3); }); }
/** Simple brick or clad service building with real openings. */
export function block(k: Kit, w: number, h: number, d: number, x: number, z: number, o: { wall?: THREE.Material; tint?: string; roof?: string; doors?: number; pitched?: boolean } = {}) {
  const wall = o.wall ?? k.m.brickBuff; k.box(wall, w, h, d, x, 0, z, o.tint); if (o.pitched) { const r = w > d ? d * 0.16 : w * 0.16, e = 0.4; if (w > d) k.B.add(k.m.clad, faces([[v(x - w / 2 - e, h, z + d / 2 + e), v(x + w / 2 + e, h, z + d / 2 + e), v(x + w / 2 + e, h + r, z), v(x - w / 2 - e, h + r, z)], [v(x + w / 2 + e, h, z - d / 2 - e), v(x - w / 2 - e, h, z - d / 2 - e), v(x - w / 2 - e, h + r, z), v(x + w / 2 + e, h + r, z)]]), col(o.roof ?? '#6f777a')); if (w > d) k.B.add(wall, faces([[v(x + w / 2, h, z + d / 2), v(x + w / 2, h, z - d / 2), v(x + w / 2, h + r * 0.93, z)], [v(x - w / 2, h, z - d / 2), v(x - w / 2, h, z + d / 2), v(x - w / 2, h + r * 0.93, z)]]), o.tint ? col(o.tint) : undefined); }
  else { k.box(k.m.felt, w - 0.5, 0.06, d - 0.5, x, h + 0.02, z); for (const [a, b, c, e] of [[w + 0.12, 0.3, 0, d / 2], [w + 0.12, 0.3, 0, -d / 2], [0.3, d + 0.12, w / 2, 0], [0.3, d + 0.12, -w / 2, 0]]) k.box(k.m.concrete, a, 0.45, b, x + c, h - 0.05, z + e); }
  for (let i = 0; i < (o.doors ?? 1); i++) { const q = x - w / 2 + (w * (i + 0.5)) / (o.doors ?? 1); k.box(k.m.paint, 1.9, 2.3, 0.08, q, 0.05, z + d / 2 + 0.02, '#3f5a52'); k.box(k.m.concrete, 2.2, 0.2, 0.14, q, 2.4, z + d / 2); }
}

/** Slack span from a terminal tower down to a gantry beam. */
function landing(k: Kit, towerAt: [number, number], rot: number, spec: TowerSpec, beam: V3[], pad: { x: number; y: number; z: number }) {
  const q = v(towerAt[0] - pad.x, ground(towerAt[0], towerAt[1]) - pad.y, towerAt[1] - pad.z), h = hangPoints(spec).map((p) => ({ ...p, w: v(p.x, p.y, 0).applyAxisAngle(v(0, 1, 0), rot).add(q) }));
  // Pair each arm tip with the beam position nearest to it, outside first.
  const L = h.filter((p) => p.x < 0), R = h.filter((p) => p.x > 0); const d = (a: V3, b: V3) => a.distanceTo(b); const half = [beam.slice(0, 3), beam.slice(3)]; const flip = d(L[1].w, half[0][0]) > d(R[1].w, half[0][0]); const sets = flip ? [R, L] : [L, R]; const S = spec.H > 40 ? 5.2 : 2.2;
  sets.forEach((set, i) => { const ord = [set[1], set[0], set[2]], bs = i ? [half[1][2], half[1][1], half[1][0]] : half[0]; ord.forEach((p, j) => { const a = p.w, b = bs[j], dir = b.clone().sub(a).normalize(), e = a.clone().addScaledVector(dir, S), f = b.clone().addScaledVector(dir, -S * 0.9); insulator(k.B, k.m, a, e, 0.28, 0.19, k.m.porcelain, 8); insulator(k.B, k.m, f, b, 0.28, 0.19, k.m.porcelain, 8); for (const [ox, oy] of bundleOffsets(spec.bundle > 1 ? 2 : 1)) k.W.span(e.clone().add(v(ox, oy, ox)), f.clone().add(v(ox, oy, ox)), a.distanceTo(b) * 0.035, 0.016, 14); }); });
}
const beamPts = (span: number, h: number) => [-0.42, -0.27, -0.12, 0.12, 0.27, 0.42].map((t) => v(t * span, h, 0));

/** One switch bay running along z from the busbars out to a gantry. */
function bay(k: Kit, x: number, z0: number, dir: 1 | -1, kv: number, busY: number, busZ: number[], pitch: number, open = false) {
  for (let i = -1; i <= 1; i++) { const X = x + i * pitch, at = (n: number) => z0 + dir * n, s = kv / 400, a = 8 * s + 2, b = 18 * s + 3, c = 26 * s + 4, e = 35 * s + 5, y = 2.95 + 3.65 * s;
    disconnector(k, X, at(a), kv, open); breaker(k, X, at(b), kv); ct(k, X, at(c), kv); disconnector(k, X, at(e), kv); const top = v(X, 0, 0);
    k.W.line([v(X, busY, busZ[i + 1]), v(X, busY * 0.5 + y * 0.5 + 0.3, (busZ[i + 1] + at(a - 3 * s)) / 2), v(X, y, at(a - 3 * s))], 0.02); k.W.span(v(X, y, at(a + 3 * s)), v(X, y + 0.6 * s, at(b - 2.2 * s)), 0.25, 0.02, 8); k.W.span(v(X, y + 0.6 * s, at(b + 2.2 * s)), v(X, y + 0.8 * s, at(c)), 0.25, 0.02, 8); k.W.span(v(X, y + 0.8 * s, at(c)), v(X, y, at(e - 3 * s)), 0.3, 0.02, 8); void top; }
  return z0 + dir * (38 * (kv / 400) + 6);
}

export function coastalSubstation(k: Kit) {
  const P = PADS.substation, m = k.m; const lamps: V3[] = [];
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.gravel, 290, 196, 0, 0.03, 6); for (const z of [-11, 96]) k.slab(m.asphalt, 278, 5, 0, 0.05, z); for (const x of [-136, 137]) k.slab(m.asphalt, 5, 112, x, 0.05, 42);
    const busZ = [[-14, -9.5, -5], [4, 8.5, 13]], y = 8.6; for (const g of busZ) for (const z of g) busbar(k, -128, 122, z, y, 3.6, 25);
    // Three line bays to the north and one to the east, two transformer bays south.
    const N = NORTH[0], U = NUC[NUC.length - 1], E = L400[0]; const nx = N[0] - P.x, ux = U[0] - P.x;
    for (const [cx, t, route] of [[nx, N, NORTH], [ux, U, [...NUC].reverse()]] as const) { for (const e of [-12, 12]) bay(k, cx + e, -18, -1, 400, y, busZ[0], 4.6); k.at(v(cx, 0, -76), 0, () => gantry(k, 48, 13.5)); const beam = beamPts(48, 13.5).map((p) => p.add(v(cx, 0, -76))); landing(k, t as [number, number], Math.atan2(route[1][0] - route[0][0], route[1][1] - route[0][1]) , L6T, beam, P); beam.forEach((b, i) => { const X = cx + (i < 3 ? -12 : 12) + ((i % 3) - 1) * 4.6; k.W.line([b, v((b.x + X) / 2, 9.5, -69), v(X, 6.9, -60)], 0.02); stack(k, X, 2.2, -69.5, 3.5, 0.2); support(k, X, -69.5, 2.1); }); }
    { const cz = E[1] - P.z; k.at(v(140, 0, cz + 8), Math.PI / 2, () => gantry(k, 48, 13.5)); const beam = beamPts(48, 13.5).map((p) => v(140, p.y, cz + 8 - p.x)); landing(k, E, Math.atan2(L400[1][0] - E[0], L400[1][1] - E[1]), L6T, beam, P); const all = busZ.flat(); beam.forEach((b, i) => k.W.line([b, v(131, 10.2, (b.z + all[i]) / 2), v(122, y, all[i])], 0.02)); }
    for (const x of [-18, 100, -110]) { bay(k, x, -18, -1, 400, y, busZ[0], 4.6, x > 90); }
    for (const x of [-112, -80, -48, -16, 16]) { bay(k, x, 18, 1, 400, y, busZ[1], 4.6); k.at(v(x, 0, 74), 0, () => { const t = transformer(k, 1, 400, 220); t.hv.forEach((p, i) => k.W.line([v((i - 1) * 4.6, 6.6, -12), v((i - 1) * 4, 10.5, -4), p], 0.02)); }); }
    // Shunt reactors and harmonic filters, needed for the long export cable.
    for (const x of [52, 78]) { bay(k, x, 18, 1, 220, y, busZ[1], 4.0); k.at(v(x, 0, 62), 0, () => transformer(k, 0.72, 220, 33, false)); } for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const x = 104 + i * 8, z = 30 + j * 8; support(k, x, z, 2.2, 0.8); for (let q = 0; q < 4; q++) k.box(m.galv, 1.8, 0.32, 1.1, x, 3.2 + q * 0.62, z, '#a7aeae'); stack(k, x, 2.3, z, 0.85, 0.13); }
    block(k, 34, 5.2, 11, 112, 86, { doors: 3 }); block(k, 14, 4, 8, 78, 86, { wall: m.clad, tint: '#66756a', doors: 2 }); for (const x of [-64, -32, 0, 34]) kiosk(k, 3, 2.4, 2.4, x, 84); for (const z of [-46, 24, 40]) for (let x = -124; x < 128; x += 12) k.box(m.slab, 11.6, 0.09, 0.8, x, 0.02, z);
    k.fence([[-145, -93], [145, -93], [145, 105], [-145, 105]], 3); k.fence([[-143, -91], [143, -91], [143, 103], [-143, 103]], 3.4, m.mesh);
    for (const x of [-130, -45, 40, 130]) for (const z of [-86, 100]) { lampPost(k, x, z, 9, z > 0 ? Math.PI : 0); lamps.push(v(x, 9, z)); }
  });
}

export function gridSupplyPoint(k: Kit) {
  const P = PADS.gsp, m = k.m;
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.gravel, 238, 186, 0, 0.03, 2); k.slab(m.asphalt, 226, 5, 0, 0.05, 88); for (const x of [-20, 113]) k.slab(m.asphalt, 5, 170, x, 0.05, 0);
    // 400 kV side, west.
    const E = L400[L400.length - 1], A = L400[L400.length - 2], cz = E[1] - P.z + 4; k.at(v(-112, 0, cz), Math.PI / 2, () => gantry(k, 46, 13.5)); const beam = beamPts(46, 13.5).map((p) => v(-112, p.y, cz - p.x)); landing(k, E, Math.atan2(E[0] - A[0], E[1] - A[1]), L6T, beam, P);
    const bx = [-92, -87.5, -83], y = 8.6; k.at(v(0, 0, 0), Math.PI / 2, () => { for (const x of bx) busbar(k, -70, 84, x, y, 3.6, 25); }); beam.forEach((b, i) => k.W.line([b, v(-102, 10.4, b.z), v(bx[i % 3], y, b.z)], 0.02));
    // Four 240 MVA supergrid transformers stepping 400 kV down to 132 kV.
    for (const z of [-66, -26, 14, 54]) { k.at(v(-80, 0, z), Math.PI / 2, () => { for (let i = -1; i <= 1; i++) { disconnector(k, i * 4.4, 8, 400); breaker(k, i * 4.4, 17, 400); k.W.line([v(i * 4.4, y, -3 - i), v(i * 4.4, 6.6, 5)], 0.02); k.W.span(v(i * 4.4, 6.6, 11), v(i * 4.4, 7.4, 15), 0.2, 0.02, 6); } }); k.at(v(-42, 0, z), -Math.PI / 2, () => { const t = transformer(k, 1, 400, 132); t.hv.forEach((p, i) => k.W.line([p, v((i - 1) * 4.2, 10.4, 9), v((i - 1) * 4.4, 7.4, 18)], 0.02)); }); }
    // 132 kV yard, east.
    const b2 = [4, 6.6, 9.2, 30, 32.6, 35.2], y2 = 6; k.at(v(0, 0, 0), Math.PI / 2, () => { for (const x of b2) busbar(k, -78, 78, x, y2, 1.5, 15.6); });
    for (let z = -72; z <= 73; z += 12) k.at(v(36, 0, z), Math.PI / 2, () => { bay(k, 0, 0, 1, 132, y2, [-0.8, -3.4, -6], 2.4); });
    for (const z of [-66, -26, 14, 54]) for (let i = -1; i <= 1; i++) k.W.line([v(-36.5, 7.6, z + i * 2.1), v(-18, 9, z + i * 2.2), v(6.6 + i * 2.6, y2, z + i * 2.2)], 0.016);
    for (const z of [-34, -10, 62]) k.at(v(84, 0, z), Math.PI / 2, () => transformer(k, 0.72, 132, 33));
    const F = L132[0], G = L132[1], fz = F[1] - P.z; k.at(v(104, 0, fz), Math.PI / 2, () => gantry(k, 24, 9.5, false)); landing(k, F, Math.atan2(G[0] - F[0], G[1] - F[1]), L4T, beamPts(24, 9.5).map((p) => v(104, p.y, fz - p.x)), P); beamPts(24, 9.5).forEach((p, i) => k.W.line([v(104, p.y, fz - p.x), v(76, 5.4, 22 + ((i % 3) - 1) * 2.4 + (i > 2 ? 22 : 0))], 0.014));
    block(k, 26, 5, 9, 94, -62, { doors: 3 }); block(k, 12, 3.6, 7, -96, 88, { wall: m.clad, tint: '#66756a' }); for (const z of [-46, -6, 34, 74]) kiosk(k, 3, 2.4, 2.4, -14, z);
    k.fence([[-119, -91], [119, -91], [119, 95], [-119, 95]], 3); k.fence([[-117, -89], [117, -89], [117, 93], [-117, 93]], 3.4, m.mesh);
    for (const x of [-100, -20, 60, 116]) for (const z of [-85, 90]) lampPost(k, x, z, 9, z > 0 ? Math.PI : 0);
  });
}

/** 132/33 kV bulk supply point. */
export function bulkSupplyPoint(k: Kit) {
  const P = PADS.bsp, m = k.m;
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.gravel, 102, 82, 0, 0.03, 0); k.slab(m.asphalt, 96, 5, 0, 0.05, 28); const T = L132[L132.length - 1], S = L132[L132.length - 2], tz = T[1] - P.z;
    k.at(v(-42, 0, tz), Math.PI / 2, () => gantry(k, 22, 9.5, false)); landing(k, T, Math.atan2(T[0] - S[0], T[1] - S[1]), L4T, beamPts(22, 9.5).map((p) => v(-42, p.y, tz - p.x)), P);
    for (const z of [-22, 2]) { k.at(v(-38, 0, z), Math.PI / 2, () => { for (let i = -1; i <= 1; i++) { disconnector(k, i * 2.4, 5, 132); breaker(k, i * 2.4, 10, 132); ct(k, i * 2.4, 14, 132); k.W.line([v(i * 2.4, 9.3, -4), v(i * 2.4, 4.2, 4)], 0.014); k.W.span(v(i * 2.4, 4.2, 6), v(i * 2.4, 5.9, 10), 0.1, 0.014, 6); k.W.span(v(i * 2.4, 5.9, 10), v(i * 2.4, 5.7, 14), 0.1, 0.014, 6); } }); k.at(v(-8, 0, z), -Math.PI / 2, () => { const t = transformer(k, 0.72, 132, 33); t.hv.forEach((p, i) => k.W.line([p, v((i - 1) * 2.4, 6.4, 12), v((i - 1) * 2.4, 5.7, 16)], 0.014)); }); }
    block(k, 26, 4.8, 11, 28, -14, { doors: 4, wall: m.brickRed }); kiosk(k, 2.6, 2.2, 2, 30, 12); k.fence([[-51, -41], [51, -41], [51, 41], [-51, 41]], 2.4); for (const x of [-34, 34]) lampPost(k, x, 34, 7, Math.PI);
    // 33 kV cable riser to the outgoing wood-pole line.
    const p0 = L33[0]; void p0;
  });
}

/** 33/11 kV primary: the green-fenced compound at the edge of every town. */
export function primarySubstation(k: Kit) {
  const P = PADS.primary, m = k.m;
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.gravel, 48, 38, 0, 0.03, 0); k.slab(m.concrete, 44, 4.5, 0, 0.05, 14);
    for (const x of [-13, 3]) { k.at(v(x, 0, -4), 0, () => { transformer(k, 0.48, 33, 11); }); }
    block(k, 11, 3.8, 6.5, 16, -8, { wall: m.brickRed, doors: 2, pitched: true, roof: '#5b5f61' }); kiosk(k, 1.8, 1.9, 1.4, 17, 4); for (let i = -1; i <= 1; i++) { post(k, -19, -8 + i * 1.6, 5, 0.6); }
    k.fence([[-24, -19], [24, -19], [24, 19], [-24, 19]], 2.4); lampPost(k, 20, 15, 6, Math.PI);
  });
}
export { support, L4, rng };
