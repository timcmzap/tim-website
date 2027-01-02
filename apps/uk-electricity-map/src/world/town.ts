/**
 * The town. Every building is assembled from walls with real openings, so
 * windows have reveals and sills and roofs have eaves, gutters and chimneys.
 */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { box, type V3 } from './gfx';
import { ROADS, PADS, curve, ground, L33, L11 } from './plan';
import { rng } from './rng';
import { lampPost } from './subs';
import type { Vegetation } from './veg';

export type Open = { x: number; y: number; w: number; h: number; kind: 'win' | 'door' | 'shop' | 'garage' | 'roller' | 'hole'; tint?: string; lit?: boolean };
/** A wall in the plane z=0 facing +z, `w` wide about x=0, with holes cut out. */
export function wall(k: Kit, mat: THREE.Material, w: number, h: number, open: Open[] = [], o: { tint?: string; gable?: number; sill?: boolean; frame?: string; depth?: number } = {}) {
  const m = k.m, D = o.depth ?? 0.11, xs = new Set([-w / 2, w / 2]), ys = new Set([0, h]); for (const q of open) { xs.add(q.x - q.w / 2); xs.add(q.x + q.w / 2); ys.add(q.y); ys.add(q.y + q.h); }
  const X = [...xs].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), pos: number[] = [], uv: number[] = [], nor: number[] = []; const tri = (p: [number, number][]) => { for (const [x, y] of p) { pos.push(x, y, 0); uv.push(x, y); nor.push(0, 0, 1); } };
  for (let i = 0; i < X.length - 1; i++) { let s = -1; for (let j = 0; j <= Y.length - 1; j++) { const hole = j === Y.length - 1 || open.some((q) => X[i] >= q.x - q.w / 2 - 1e-4 && X[i + 1] <= q.x + q.w / 2 + 1e-4 && Y[j] >= q.y - 1e-4 && Y[j + 1] <= q.y + q.h + 1e-4); if (!hole && s < 0) s = Y[j]; if (hole && s >= 0) { const a = X[i], b = X[i + 1], c = s, d = Y[j]; if (d > c) tri([[a, c], [b, c], [b, d], [a, c], [b, d], [a, d]]); s = -1; } } }
  if (o.gable) tri([[-w / 2, h], [w / 2, h], [0, h + o.gable]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const T = o.tint ? col(o.tint) : undefined; k.B.add(mat, g, T);
  for (const q of open) {
    const a = q.x - q.w / 2, b = q.x + q.w / 2, c = q.y, d = q.y + q.h;
    k.B.add(mat, faces([[v(a, c, 0), v(a, c, -D), v(a, d, -D), v(a, d, 0)], [v(b, c, -D), v(b, c, 0), v(b, d, 0), v(b, d, -D)], [v(a, d, -D), v(b, d, -D), v(b, d, 0), v(a, d, 0)]]), T);
    if (q.kind === 'hole') continue;
    if (q.kind === 'win' || q.kind === 'shop') {
      const fr = o.frame ?? '#eeeeea', t = q.kind === 'shop' ? 0.07 : 0.06, z = -D; const bar = (x0: number, y0: number, x1: number, y1: number, dz = 0) => k.B.add(m.paint, box(x1 - x0, y1 - y0, 0.07, (x0 + x1) / 2, y0, z + 0.02 + dz), col(fr));
      k.B.add(q.lit ? m.windowLit : m.window, faces([[v(a, c, z), v(b, c, z), v(b, d, z), v(a, d, z)]])); bar(a, c, b, c + t); bar(a, d - t, b, d); bar(a, c, a + t, d); bar(b - t, c, b, d);
      const n = q.kind === 'shop' ? Math.max(1, Math.round(q.w / 1.7)) : q.w > 1.5 ? 3 : q.w > 0.85 ? 2 : 1; for (let i = 1; i < n; i++) { const x = a + (q.w * i) / n; bar(x - 0.035, c, x + 0.035, d); } if (q.kind === 'win' && q.h > 0.9) bar(a, d - q.h * 0.3, b, d - q.h * 0.3 + 0.05, 0.004);
      if (o.sill !== false && q.kind === 'win') { k.box(m.concrete, q.w + 0.16, 0.07, 0.16, q.x, c - 0.07, 0.0, '#e2ded4'); k.box(m.concrete, q.w + 0.3, 0.19, 0.03, q.x, d, 0.002, '#d8d2c4'); }
      if (!q.lit && q.kind === 'win' && q.w > 0.8) for (const e of [-1, 1]) k.B.add(m.render, box(q.w * 0.16, q.h - 0.1, 0.01, q.x + e * (q.w * 0.42), c + 0.05, z + 0.003), col('#8f8c84')); // curtains
    } else if (q.kind === 'door') { k.box(m.paint, q.w, q.h, 0.06, q.x, c, -D, q.tint ?? '#2d3f4f'); k.box(m.window, q.w * 0.5, q.h * 0.28, 0.02, q.x, c + q.h * 0.62, -D + 0.035); k.box(m.concrete, q.w + 0.2, 0.12, 0.34, q.x, c - 0.12, 0.1); }
    else k.box(q.kind === 'roller' ? m.roller : m.paint, q.w, q.h, 0.06, q.x, c, -D, q.tint ?? '#e8e8e4');
  }
}
/** Four walls of a box building around the current origin. */
export function shell(k: Kit, mat: THREE.Material, w: number, d: number, h: number, f: Open[], b: Open[], l: Open[], r: Open[], o: { tint?: string; gableX?: number; gableZ?: number; frame?: string; sill?: boolean; depth?: number } = {}) {
  const q = { tint: o.tint, frame: o.frame, sill: o.sill, depth: o.depth }; k.at(v(0, 0, d / 2), 0, () => wall(k, mat, w, h, f, { ...q, gable: o.gableZ })); k.at(v(0, 0, -d / 2), Math.PI, () => wall(k, mat, w, h, b, { ...q, gable: o.gableZ })); k.at(v(w / 2, 0, 0), Math.PI / 2, () => wall(k, mat, d, h, r, { ...q, gable: o.gableX })); k.at(v(-w / 2, 0, 0), -Math.PI / 2, () => wall(k, mat, d, h, l, { ...q, gable: o.gableX }));
}
/** Pitched roof with the ridge along x; `hip` pulls the ridge ends in. */
export function pitched(k: Kit, mat: THREE.Material, w: number, d: number, y: number, rise: number, over = 0.35, hip = 0, tint?: string) {
  const e = hip ? over : 0.08, a = w / 2 + e, b = d / 2 + over, t = 0.09, dy = -over * (rise / (d / 2)), r = w / 2 + e - hip, E = y + dy + t, R = y + rise + t; const F: V3[][] = [[v(-a, E, b), v(a, E, b), v(r, R, 0), v(-r, R, 0)], [v(a, E, -b), v(-a, E, -b), v(-r, R, 0), v(r, R, 0)]];
  if (hip) F.push([v(a, E, b), v(a, E, -b), v(r, R, 0)], [v(-a, E, -b), v(-a, E, b), v(-r, R, 0)]); k.B.add(mat, faces(F), tint ? col(tint) : undefined);
  for (const s of [-1, 1]) { k.box(k.m.paint, 2 * a, 0.17, 0.03, 0, E - 0.2, s * (b - 0.02), '#ecebe6'); k.box(k.m.black, 2 * a, 0.09, 0.11, 0, E - 0.1, s * (b + 0.05), '#26282a'); k.box(k.m.paint, 2 * a, 0.02, over, 0, E - 0.2, s * (b - over / 2), '#dddcd6'); }
  if (hip) for (const s of [-1, 1]) { k.box(k.m.paint, 0.03, 0.17, 2 * b, s * (a - 0.02), E - 0.2, 0, '#ecebe6'); k.box(k.m.black, 0.11, 0.09, 2 * b, s * (a + 0.05), E - 0.1, 0, '#26282a'); }
  else for (const s of [-1, 1]) for (const q of [-1, 1]) k.B.add(k.m.paint, faces([q * s > 0 ? [v(s * (a + 0.01), E - 0.18, q * b), v(s * (a + 0.01), R - 0.18, 0), v(s * (a + 0.01), R, 0), v(s * (a + 0.01), E, q * b)].reverse() : [v(s * (a + 0.01), E - 0.18, q * b), v(s * (a + 0.01), R - 0.18, 0), v(s * (a + 0.01), R, 0), v(s * (a + 0.01), E, q * b)]]), col('#e6e5df'));
  k.box(mat, 2 * r, 0.12, 0.22, 0, R - 0.05, 0, tint); if (hip) for (const s of [-1, 1]) for (const q of [-1, 1]) k.rod(mat, v(s * a, E, q * b), v(s * r, R, 0), 0.08, 5);
}
export function chimney(k: Kit, mat: THREE.Material, x: number, y: number, z: number, h: number, pots: number, tint?: string) { const w = 0.42 + pots * 0.26; k.box(mat, 0.58, h, w, x, y, z, tint); k.box(mat, 0.7, 0.16, w + 0.12, x, y + h - 0.34, z, tint); k.box(k.m.concrete, 0.66, 0.08, w + 0.08, x, y + h, z); for (let i = 0; i < pots; i++) k.cyl(k.m.tileRed, 0.1, 0.13, 0.42, x, y + h + 0.05, z + (i - (pots - 1) / 2) * 0.32, 10); }

const DOORS = ['#26394a', '#5c1f22', '#1f3d2e', '#22262a', '#7a8b93', '#c9c6bc', '#3a4a68', '#8a6a2f'];
export function car(k: Kit, x: number, z: number, rot: number, c: string, van = false) {
  k.cars.push({ m: k.matrix(v(x, 0, z), rot), c, van });
}
export const CARS = ['#c9cccd', '#8f9497', '#1d2023', '#e8e9e8', '#33475f', '#7c1f22', '#4e5558', '#2c4a3f', '#5e6a78', '#d8d5cc'];

type Kind = 'terrace' | 'semi' | 'detached' | 'shop';
export type Garden = { trees: [number, number, number, number][]; hedges: [number, number, number, number, number][]; /** Planted on a site that is otherwise kept clear. */ own?: boolean };

/** One plot, drawn with the street side at +z and the origin on the front wall. */
function plot(k: Kit, kind: Kind, W: number, seed: number, pal: { wall: THREE.Material; roof: THREE.Material; tint?: string }, front: number, end: [boolean, boolean], lift: (x: number, z: number) => number): void {
  const r = rng(seed), m = k.m, lit = () => r() < 0.42; const win = (x: number, y: number, w: number, h: number): Open => ({ x, y, w, h, kind: 'win', lit: lit() });
  const door = DOORS[Math.floor(r() * DOORS.length)]; const base = (w: number, d: number) => k.box(m.brickBrown, w + 0.06, 1.3, d + 0.06, 0, -1.15, -d / 2);
  if (kind === 'shop') { // three-storey parade
    // A real high street is a row of separate buildings of different ages.
    const own = r(); if (own < 0.55) pal = { wall: own < 0.24 ? m.render : own < 0.4 ? m.brickBuff : m.brickBrown, roof: [m.slate, m.tileBrown, m.tileRed][Math.floor(r() * 3)], tint: own < 0.24 ? ['#f3efe4', '#dfe4e4', '#e9d8b8', '#d7dccb', '#e6cfc4'][Math.floor(r() * 5)] : undefined };
    const d = 11, h = 8.6 + Math.floor(r() * 4) * 0.32; base(W, d); const sh = pal.tint; const paint = ['#23313d', '#4b1d22', '#1f3a30', '#d9d4c6', '#2b2b2e', '#6b5a35', '#35506b'][Math.floor(r() * 7)];
    k.at(v(0, 0, -d / 2), 0, () => { shell(k, pal.wall, W, d, h, [{ x: -W * 0.12, y: 0.5, w: W * 0.62, h: 2.2, kind: 'shop', lit: true }, { x: W * 0.35, y: 0.05, w: 1.0, h: 2.35, kind: 'door', tint: paint }, win(-W * 0.24, 4.3, 1.15, 1.7), win(W * 0.24, 4.3, 1.15, 1.7), win(-W * 0.24, 6.9, 1.05, 1.3), win(W * 0.24, 6.9, 1.05, 1.3)], [win(-W * 0.22, 4.2, 1.1, 1.3), win(W * 0.22, 6.8, 1.0, 1.2)], [], [], { tint: sh, gableX: 3.1 }); pitched(k, pal.roof, W, d, h, 3.1, 0.25, 0); if (end[0] || r() < 0.4) chimney(k, pal.wall, -W / 2 + 0.3, h + 1.5, 0, 2.9, 4, sh); });
    k.box(m.paint, W - 0.2, 0.62, 0.2, 0, 2.95, 0.06, paint); k.box(m.paint, W - 0.1, 0.08, 0.32, 0, 3.57, 0.1, paint); for (const s of [-1, 1]) k.box(m.paint, 0.24, 2.95, 0.16, s * (W / 2 - 0.16), 0, 0.05, paint); k.box(m.concrete, W, 0.12, 0.1, 0, 6.2, 0.04, '#d8d2c4'); if (r() < 0.35) k.B.add(m.render, faces([[v(-W * 0.4, 2.55, 1.5), v(W * 0.22, 2.55, 1.5), v(W * 0.22, 3.0, 0.15), v(-W * 0.4, 3.0, 0.15)]]), col(['#7a2b2b', '#2f5a46', '#c9b78a'][Math.floor(r() * 3)])); k.slab(m.paving, W, 1.2, 0, 0.06, 0.6); return;
  }
  const d = kind === 'terrace' ? 8.2 : kind === 'semi' ? 7.8 : 8.6, h = kind === 'terrace' ? 5.3 : 5.05, bw = kind === 'detached' ? W * 0.62 : kind === 'semi' ? W * 0.72 : W, rise = kind === 'terrace' ? 2.8 : 2.7; const ox = kind === 'semi' ? (end[0] ? (W - bw) / 2 : -(W - bw) / 2) : kind === 'detached' ? -W * 0.08 : 0;
  k.at(v(ox, 0, 0), 0, () => {
    base(bw, d); const s = kind === 'semi' ? (end[0] ? -1 : 1) : r() < 0.5 ? -1 : 1, dx = s * (bw / 2 - 1.0), wx = -s * bw * 0.2; const F: Open[] = [{ x: dx, y: 0.15, w: 0.95, h: 2.05, kind: 'door', tint: door }, win(-s * bw * 0.22, 3.15, kind === 'terrace' ? 1.2 : 1.75, 1.25), win(s * bw * 0.26, 3.15, kind === 'detached' ? 1.7 : 0.95, 1.25)]; const bay = kind !== 'terrace' ? r() < 0.75 : r() < 0.35;
    if (!bay) F.push(win(wx, 0.85, 1.75, 1.35)); if (kind === 'detached') F.push(win(0, 3.25, 0.7, 1.1));
    const B: Open[] = [win(-bw * 0.24, 0.9, 1.6, 1.2), { x: bw * 0.2, y: 0.1, w: 1.7, h: 2.1, kind: 'shop', lit: lit() }, win(-bw * 0.24, 3.15, 1.3, 1.15), win(bw * 0.24, 3.4, 0.7, 0.85)]; const side = win(0, 3.4, 0.6, 0.9);
    const hip = kind === 'semi' ? 0 : kind === 'detached' && r() < 0.35 ? 3 : 0; const rnd = r() < (kind === 'semi' ? 0.4 : 0.14);
    k.at(v(0, 0, -d / 2), 0, () => {
      shell(k, rnd ? m.render : pal.wall, bw, d, h, F, B, end[0] ? [side] : [], end[1] ? [side] : [], { tint: rnd ? ['#fbfaf4', '#ece4d0', '#dfe3e2', '#e9d9c8'][Math.floor(r() * 4)] : pal.tint, gableX: hip ? undefined : rise }); pitched(k, pal.roof, bw + (kind === 'terrace' ? 0 : 0.1), d, h, rise, 0.32, hip);
      const cx = kind === 'semi' ? (end[0] ? bw / 2 : -bw / 2) : kind === 'terrace' ? -bw / 2 : bw / 2 - 0.35; if (kind !== 'semi' || end[0]) chimney(k, pal.wall, cx, h + rise * 0.55, kind === 'terrace' ? 0.4 : -0.5, rise * 0.45 + 1.35, kind === 'detached' ? 2 : 4, pal.tint);
      if (r() < 0.13) k.at(v(0, h + 0.17, d / 2), 0, () => { const sl = Math.atan2(rise, d / 2), n = Math.max(3, Math.floor((bw - 1.6) / 1.16)); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const g = box(1.134, 0.035, 1.72); const uv = g.attributes.uv as THREE.BufferAttribute; for (let q = 8; q < 12; q++) uv.setXY(q, uv.getX(q), (uv.getY(q) / 1.72) * 2.278); g.rotateX(sl); const t = 0.75 + j * 1.76 + 0.86; g.translate((i - (n - 1) / 2) * 1.16, 0.1 + t * Math.sin(sl), -t * Math.cos(sl)); k.B.add(m.pv, g); } });
      else if (r() < 0.14) k.box(m.window, 0.8, 0.05, 1.1, bw * 0.15, h + rise * 0.5, d * 0.26);
      for (const q of [-1, 1]) if (kind !== 'terrace' || q > 0) k.rod(m.black, v(q * (bw / 2 - 0.12), 0, d / 2 + 0.08), v(q * (bw / 2 - 0.12), h - 0.2, d / 2 + 0.08), 0.035, 6, '#2a2c2e');
      if (r() < 0.3) { const y = h + rise + 1.7, x = cx; k.rod(m.galv, v(x, y - 1.2, 0), v(x, y + 0.4, 0), 0.02, 4); k.rod(m.galv, v(x - 0.5, y + 0.3, 0.2), v(x + 0.6, y + 0.3, -0.2), 0.012, 4); for (let q = 0; q < 6; q++) k.rod(m.galv, v(x - 0.45 + q * 0.19, y + 0.14, 0.16 - q * 0.07), v(x - 0.45 + q * 0.19, y + 0.46, 0.2 - q * 0.07), 0.007, 3); }
    });
    if (bay) k.at(v(wx, 0, 0), 0, () => { const w = 2.3, p = 0.75, H = 2.45; k.box(pal.wall, w, 0.8, p, 0, 0, p / 2, pal.tint); k.box(m.concrete, w + 0.12, 0.07, p + 0.1, 0, 0.8, p / 2, '#e2ded4'); k.box(lit() ? m.windowLit : m.window, w - 0.1, 1.45, p - 0.04, 0, 0.87, p / 2 - 0.03); for (const x of [-w / 2 + 0.05, -w / 6, w / 6, w / 2 - 0.05]) k.box(m.paint, 0.08, 1.45, 0.08, x, 0.87, p - 0.04, '#eeeeea'); for (const y of [0.87, 1.85, 2.26]) k.box(m.paint, w, 0.07, 0.08, 0, y, p - 0.04, '#eeeeea'); k.B.add(pal.roof, faces([[v(-w / 2 - 0.1, H - 0.1, p + 0.12), v(w / 2 + 0.1, H - 0.1, p + 0.12), v(w / 2 - 0.2, H + 0.5, 0), v(-w / 2 + 0.2, H + 0.5, 0)], [v(w / 2 + 0.1, H - 0.1, p + 0.12), v(w / 2 + 0.1, H - 0.1, 0), v(w / 2 - 0.2, H + 0.5, 0)], [v(-w / 2 - 0.1, H - 0.1, 0), v(-w / 2 - 0.1, H - 0.1, p + 0.12), v(-w / 2 + 0.2, H + 0.5, 0)]])); });
    else if (r() < 0.55) { k.box(m.tileBrown, 1.7, 0.08, 0.95, dx, 2.42, 0.45); for (const e of [-0.7, 0.7]) k.box(m.paint, 0.07, 0.5, 0.07, dx + e, 1.95, 0.1, '#eeeeea'); }
    if (r() < 0.6 && kind !== 'detached') { const w2 = bw * 0.52, d2 = 3 + r() * 2; k.at(v(-bw / 2 + w2 / 2 + 0.05, 0, -d - d2 / 2), 0, () => { shell(k, pal.wall, w2, d2, 2.6, [], [{ x: 0, y: 0.1, w: 1.8, h: 2.1, kind: 'shop', lit: lit() }], [], [], { tint: pal.tint }); k.B.add(pal.roof, faces([[v(-w2 / 2 - 0.1, 2.55, -d2 / 2 - 0.2), v(-w2 / 2 - 0.1, 3.5, d2 / 2), v(w2 / 2 + 0.1, 3.5, d2 / 2), v(w2 / 2 + 0.1, 2.55, -d2 / 2 - 0.2)]])); for (const e of [-1, 1]) k.B.add(pal.wall, faces([[v(e * w2 / 2, 2.6, e * d2 / 2), v(e * w2 / 2, 2.6, -e * d2 / 2), v(e * w2 / 2, 3.45, d2 / 2)]]), pal.tint ? col(pal.tint) : undefined); }); }
    else if (r() < 0.35) k.at(v(0, 0, -d - 1.8), 0, () => { k.box(m.brickBrown, 3.4, 0.5, 3.2, 0, 0, 0); k.box(m.window, 3.3, 1.7, 3.1, 0, 0.5, 0); for (const x of [-1.6, 0, 1.6]) for (const z of [-1.5, 1.5]) k.box(m.paint, 0.08, 1.7, 0.08, x, 0.5, z, '#eeeeea'); k.box(m.paint, 3.6, 0.12, 3.4, 0, 2.2, 0, '#eeeeea'); });
    // Path and bins.
    k.slab(m.paving, 1.1, front, dx, 0.06 + lift(ox + dx, front / 2) * 0.5, front / 2); if (r() < 0.6) for (let i = 0; i < 2; i++) { k.box(m.paint, 0.56, 1.0, 0.6, -s * (bw / 2 - 0.5 - i * 0.65), 0, 0.5, ['#2f3a33', '#26343f', '#4a3a2a'][Math.floor(r() * 3)]); k.box(m.paint, 0.6, 0.06, 0.68, -s * (bw / 2 - 0.5 - i * 0.65), 1.0, 0.52, '#2a2f2e'); }
  });
  if (kind !== 'terrace') { // drive, garage and a car
    const gx = kind === 'semi' ? (end[0] ? -W / 2 + 1.45 : W / 2 - 1.45) : W / 2 - 1.8; k.slab(r() < 0.5 ? m.asphalt : m.slab, 2.9, front + 3, gx, 0.05, (front - 3) / 2); if (r() < 0.75) k.at(v(gx, 0, -d * 0.62), 0, () => { shell(k, pal.wall, 2.8, 5.2, 2.3, [{ x: 0, y: 0.02, w: 2.2, h: 2.0, kind: 'garage', tint: r() < 0.6 ? '#e4e4df' : door }], [], [], [], { tint: pal.tint, gableZ: 1.0 }); k.at(v(), Math.PI / 2, () => pitched(k, pal.roof, 5.2, 2.8, 2.3, 1.0, 0.15)); });
    if (r() < 0.62 && front > 5.2) car(k, gx, front - 2.9, r() < 0.7 ? Math.PI : 0, CARS[Math.floor(r() * CARS.length)]);
  }
}

export function town(k: Kit): Garden[] {
  const m = k.m, r = rng(909), P = PADS.town, used = new Map<number, 1>(), G: Garden = { trees: [], hedges: [] }; const key = (x: number, z: number) => Math.floor((x - P.x + 900) / 2) * 2000 + Math.floor((z - P.z + 900) / 2);
  // Reserve the carriageways and pavements.
  for (const rd of ROADS) for (const p of curve(rd.pts, 1.5)) { if (Math.abs(p.x - P.x) > 900 || Math.abs(p.y - P.z) > 800) continue; const R = rd.w / 2 + (rd.pave ? 2 : 0.6); for (let a = -R; a <= R; a += 1) for (let b = -R; b <= R; b += 1) used.set(key(p.x + a, p.y + b), 1); }
  const spot = (x: number, z: number, w: number, d: number) => { for (let i = x - w; i <= x + w; i += 2) for (let j = z - d; j <= z + d; j += 2) used.set(key(i, j), 1); };
  // Church and churchyard, and the green.
  const cx = 4500, cz = -72; spot(cx, cz, 36, 26); church(k, cx, cz); for (const [a, b] of [[-28, 16], [24, 18], [30, -16], [-26, -18]]) G.trees.push([cx + a, cz + b, 1, 0.8 + r() * 0.2]);
  const gx = 4745, gz = -70; spot(gx, gz, 46, 34); for (let i = 0; i < 9; i++) { const a = i * 0.7; G.trees.push([gx + Math.cos(a) * 38, gz + Math.sin(a) * 27, i % 3 ? 1 : 0, 0.75 + r() * 0.3]); }
  const streets = ROADS.filter((q) => q.kind === 'street' || ['north', 'south', 'main', 'main2'].includes(q.id)); let seed = 1;
  const PAL = [{ wall: m.brickRed, roof: m.slate }, { wall: m.brickRed, roof: m.tileRed }, { wall: m.brickBuff, roof: m.slate }, { wall: m.brickBrown, roof: m.tileBrown }, { wall: m.brickRed, roof: m.tileBrown }, { wall: m.brickBuff, roof: m.tileBrown, tint: '#efe6d8' }];
  for (const rd of streets) {
    const c = curve(rd.pts, 1), n = c.length; for (const side of [1, -1]) {
      let i = 4; const old = rd.id === 'high' || rd.id === 's3' || rd.id === 'mid'; while (i < n - 6) {
        const p0 = c[i]; if (p0.x < P.x - 445 || p0.x > P.x + 440 || p0.y < P.z - 300 || p0.y > P.z + 335 || (rd.id === 'estate' && p0.y > 60)) { i += 4; continue; }
        const core = Math.hypot(p0.x - 4560, p0.y + 170) < 170; const kind: Kind = rd.id === 'high' && core ? 'shop' : core && old ? 'terrace' : ({ s1: 'semi', s2: 'terrace', s4: 'semi', s5: 'detached', back: 'semi', n1: 'terrace', n2: 'semi', n3: 'detached', n4: 'semi', n5: 'terrace', estate: 'semi', north: 'detached', south: 'detached' } as Record<string, Kind>)[rd.id] ?? 'semi';
        const count = kind === 'shop' ? 5 : kind === 'terrace' ? 6 : kind === 'semi' ? 2 : 1, W = kind === 'shop' ? 6.4 : kind === 'terrace' ? 5.3 : kind === 'semi' ? 8.6 : 15, gap = kind === 'terrace' ? 3 : kind === 'shop' ? 4 : kind === 'semi' ? 1.2 : 1.5; const total = count * W, front = kind === 'shop' ? 0.2 : kind === 'terrace' ? 3.2 : kind === 'semi' ? 6.6 : 8.5, back = kind === 'shop' ? 13 : kind === 'terrace' ? 15 : 22;
        if (i + total > n - 5) break; const a = c[i], b = c[Math.min(n - 1, Math.round(i + total))], tx = (b.x - a.x), tz = b.y - a.y, L = Math.hypot(tx, tz), ux = tx / L, uz = tz / L, nx = -uz * side, nz = ux * side; const off = rd.w / 2 + (rd.pave ? 1.95 : 1) + front;
        const mx = (a.x + b.x) / 2, mz = (a.y + b.y) / 2, o = { x: mx + nx * off, z: mz + nz * off }; let ok = Math.abs(o.z - P.z) < 360 && !(o.x > 4960 && o.z > 60); const test = (f: (kk: number) => void) => { for (let s = -total / 2; s <= total / 2; s += 1.6) for (let t = -front + 2.6; t <= 12 + (kind === 'terrace' ? 6 : 9); t += 1.6) f(key(o.x + ux * s + nx * t, o.z + uz * s + nz * t)); }; test((q) => { if (used.has(q)) ok = false; });
        for (const l of [L33, L11]) for (const q of l) if (Math.hypot(q[0] - o.x, q[1] - o.z) < 28) ok = false;
        if (!ok) { i += 4; continue; } test((q) => used.set(q, 1));
        const pal = PAL[Math.floor(r() * (kind === 'terrace' || kind === 'shop' ? 3 : PAL.length))], rot = Math.atan2(-nx, -nz); const dirX = v(Math.cos(rot), 0, -Math.sin(rot));
        for (let u = 0; u < count; u++) {
          const s = (u - (count - 1) / 2) * W, x = o.x + dirX.x * s, z = o.z + dirX.z * s, y0 = Math.max(ground(x, z), ground(x + nx * 7, z + nz * 7), ground(x - nx * front, z - nz * front) - 0.1) + 0.02, dy = kind === 'semi' || kind === 'terrace' ? 0 : 0; const base = count > 1 && u % 2 && kind === 'semi' ? undefined : y0; void base; void dy;
          const yy = kind === 'semi' ? Math.max(ground(o.x, o.z), ground(o.x + nx * 7, o.z + nz * 7)) + 0.12 : y0;
          k.at(v(x, yy, z), rot, () => plot(k, kind, W, seed++, r() < 0.75 ? pal : PAL[Math.floor(r() * 3)], front, [u === 0, u === count - 1], (lx, lz) => { const w = k.world(v(lx, 0, lz)); return ground(w.x, w.z) - w.y; }));
          if (kind === 'shop') continue;
          // Front boundary and back-garden fences follow the ground.
          const pt = (sx: number, sz: number) => { const q = v(x + dirX.x * sx - nx * sz, 0, z + dirX.z * sx - nz * sz); q.y = ground(q.x, q.z); return q; }; const run = (A: V3, B: V3, h: number, mat: THREE.Material, t: number, tint?: string) => { const len = A.distanceTo(B), qn = Math.max(1, Math.round(len / 1.83)); for (let q = 0; q < qn; q++) { const e = A.clone().lerp(B, q / qn), f = A.clone().lerp(B, (q + 1) / qn), d0 = f.clone().sub(e), l = Math.hypot(d0.x, d0.z), y = Math.min(ground(e.x, e.z), ground(f.x, f.z)); k.at(v((e.x + f.x) / 2, y, (e.z + f.z) / 2), Math.atan2(-d0.z, d0.x), () => k.box(mat, l + 0.02, h, t, 0, 0, 0, tint)); } };
          const hb = r(); const gapW = kind === 'terrace' ? 1.3 : 3.2, sgn = kind === 'semi' ? (u === 0 ? -1 : 1) : 1, x0 = -W / 2, x1 = W / 2; const f0 = sgn > 0 ? x0 : x0 + gapW, f1 = sgn > 0 ? x1 - gapW : x1; if (hb < 0.5) run(pt(f0, front - 0.15), pt(f1, front - 0.15), 0.75, pal.wall, 0.22); else if (hb < 0.8 && kind !== 'terrace') { const A = pt(f0 + 0.3, front - 0.5), B = pt(f1 - 0.3, front - 0.5); G.hedges.push([A.x, A.z, B.x, B.z, 1.1 + r() * 0.5]); }
          const depth = -(kind === 'terrace' ? 18 : back), hd = -(kind === 'terrace' ? 8.4 : 8.8), tone = ['#c2a27c', '#a89a86', '#d0b48e', '#94897a'][Math.floor(r() * 4)]; run(pt(x0, hd), pt(x0, depth), 1.75, m.boards, 0.05, tone); if (u === count - 1) run(pt(x1, hd), pt(x1, depth), 1.75, m.boards, 0.05, tone); run(pt(x0, depth), pt(x1, depth), 1.75, m.boards, 0.05, tone);
          if (r() < 0.4) { const q = pt((r() - 0.5) * W * 0.5, depth + 2.2); k.at(q, rot + 0.1, () => { shell(k, m.boards, 2.4, 1.8, 1.85, [{ x: 0, y: 0.02, w: 0.8, h: 1.7, kind: 'garage', tint: '#6d5a43' }], [], [], [], { gableX: 0.55, tint: '#c0a684' }); pitched(k, m.felt, 2.4, 1.8, 1.85, 0.55, 0.12); }); }
          if (r() < 0.62) { const q = pt((r() - 0.5) * W * 0.6, depth + 3 + r() * 5); G.trees.push([q.x, q.z, r() < 0.55 ? 2 : r() < 0.6 ? 1 : 0, 0.42 + r() * 0.42]); } if (kind !== 'terrace' && r() < 0.3) { const q = pt((r() - 0.5) * W * 0.5 - 1, front - 2); G.trees.push([q.x, q.z, 2, 0.5 + r() * 0.35]); }
          if (kind !== 'terrace' && r() < 0.5) { const q = pt((r() - 0.5) * W * 0.6, -13); k.at(q, rot, () => k.slab(m.paving, 4 + r() * 2, 3, 0, 0.06, 3)); }
        }
        i += Math.round(total + gap);
      }
    }
    // Street lighting and kerbside parking.
    if (rd.kind === 'street') { const q = curve(rd.pts, 1); for (let i = 14; i < q.length - 8; i += 32) { const a = q[i - 1], b = q[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l, s = (i / 32) % 2 < 1 ? 1 : -1, x = q[i].x + nx * s * (rd.w / 2 + 1.6), z = q[i].y + nz * s * (rd.w / 2 + 1.6); k.at(v(x, ground(x, z) + 0.1, z), Math.atan2(-nx * s, -nz * s), () => lampPost(k, 0, 0, rd.id === 'high' ? 8 : 6)); }
      if (rd.id !== 'high') for (let i = 18; i < q.length - 14; i += 7) { if (r() > (rd.id === 's2' || rd.id === 'mid' || rd.id === 'n1' ? 0.42 : 0.12)) continue; const a = q[i - 1], b = q[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l, s = r() < 0.5 ? 1 : -1, x = q[i].x + nx * s * (rd.w / 2 - 1.05), z = q[i].y + nz * s * (rd.w / 2 - 1.05); if (z > 180) continue; k.at(v(x, ground(x, z) + 0.05, z), Math.atan2(b.x - a.x, b.y - a.y) + (s > 0 ? Math.PI : 0), () => car(k, 0, 0, 0, CARS[Math.floor(r() * CARS.length)], r() < 0.12)); } }
  }
  return [G];
}

function church(k: Kit, x: number, z: number) {
  const m = k.m, st = '#c3b99f'; k.at(v(x, ground(x, z) + 0.2, z), 0.12, () => {
    const N = (n: number, w: number): Open[] => Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * w, y: 1.8, w: 1.1, h: 2.9, kind: 'shop' as const })); k.box(m.concrete, 24, 1.6, 9, 0, -1.4, 0); shell(k, m.concrete, 24, 9, 6.2, N(5, 4.4), N(5, 4.4), [], [{ x: 0, y: 2, w: 2.6, h: 4, kind: 'shop' }], { tint: st, gableX: 5.2, frame: '#8d8672', depth: 0.3 }); pitched(k, m.slate, 24, 9, 6.2, 5.2, 0.2);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { k.box(m.concrete, 0.6, 4.6, 0.9, -11 + i * 4.4, 0, s * 4.9, st); k.box(m.concrete, 0.6, 1.0, 0.45, -11 + i * 4.4, 4.6, s * 4.7, st); }
    k.at(v(-14.6, 0, 0), 0, () => { const T: Open[] = [{ x: 0, y: 13.4, w: 1.5, h: 2.6, kind: 'shop' }, { x: 0, y: 6, w: 0.8, h: 1.8, kind: 'shop' }]; k.box(m.concrete, 6.2, 1.6, 6.2, 0, -1.4, 0); shell(k, m.concrete, 6, 6, 18, [...T], [...T], [T[0], { x: 0, y: 0.1, w: 1.7, h: 2.9, kind: 'garage', tint: '#3d2d20' }], [T[0]], { tint: st, frame: '#8d8672', depth: 0.3 }); for (const y of [5, 11.5, 17.4]) k.box(m.concrete, 6.3, 0.25, 6.3, 0, y, 0, st); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(m.concrete, 1.1, 15, 1.1, a * 3, 0, b * 3, st); k.B.add(m.concrete, new THREE.ConeGeometry(0.4, 1.8, 4).translate(a * 2.8, 20.1, b * 2.8), col(st)); k.box(m.concrete, 0.6, 1.4, 0.6, a * 2.8, 18, b * 2.8, st); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { k.box(m.concrete, 0.7, 0.8, 0.3, -2.2 + i * 1.1, 18, s * 2.85, st); k.box(m.concrete, 0.3, 0.8, 0.7, s * 2.85, 18, -2.2 + i * 1.1, st); } const sp = new THREE.ConeGeometry(2.7, 17, 8); k.B.add(m.slate, sp.translate(0, 26.5, 0), col('#b9bfc4')); k.rod(m.yellow, v(0, 34.8, 0), v(0, 36.4, 0), 0.05, 5); });
    const r = rng(4); for (let i = 0; i < 46; i++) { const a = (r() - 0.5) * 52, b = (r() < 0.5 ? 1 : -1) * (9 + r() * 12); if (Math.hypot(a, b) < 12) continue; k.at(v(a, -0.25, b), Math.PI / 2 + (r() - 0.5) * 0.1, () => k.box(m.concrete, 0.6, 0.8 + r() * 0.4, 0.1, 0, 0, 0, ['#a9a596', '#8d8c84', '#b7b2a2'][Math.floor(r() * 3)])); }
  });
}
export function dressGardens(veg: Vegetation, gs: Garden[]) { const r = rng(5); for (const g of gs) { for (const [x, z, kk, s] of g.trees) veg.add(x, z, kk, s, r, g.own); for (const [a, b, c, d, h] of g.hedges) { const L = Math.hypot(c - a, d - b); if (L > 1.6) veg.hedgeSegs.push({ a: [a, b], b: [c, d], L, H: h, W: 0.62 }); } } }
