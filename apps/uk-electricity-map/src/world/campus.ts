/**
 * The business park with Elexon's office on it.
 *
 * The main building is modelled on the real one: Elexon works on the fourth
 * floor of 350 Euston Road in London, seven storeys on the Regent's Place
 * campus, with full-height glass atria on its south and east sides and the
 * office floors set back behind them. The shape follows published descriptions.
 * Sizes, finishes and the neighbours are my own, and it has been moved out of
 * London to sit beside the rest of the map.
 */
import * as THREE from 'three';
import { Kit, v, faces } from './kit';
import { std } from './patch';
import { PADS } from './plan';
import { rng } from './rng';
import { lampPost } from './subs';
import { bays } from './estate';
import { fit, pod, plant, person } from './office';
import { instances } from './steel';
import { faraway, type Person } from './folk';
import { sign, words } from './brand';
import { detail } from './gfx';

const P = PADS.campus;
/** The main building: centre on the map, storey height, and the edges of its office floors. */
export const HQ = { x: P.x, z: 135, y: P.y, w: 48, d: 38, fh: 3.9, floors: 7, ex: 18, sz: 13 };
/** The part of the fourth floor that is built as a room you can go into, measured from the building's centre. */
export const FOURTH = { f: 4, x0: 4, x1: 18, z0: -1, z1: 13 };

/** Lights on when it gets dark. */
export const office = { floor: null as THREE.MeshStandardMaterial | null, ceil: null as THREE.MeshStandardMaterial | null, strip: null as THREE.MeshStandardMaterial | null, screen: null as THREE.MeshStandardMaterial | null };

/** Clear glass that mirrors the sky at a glancing angle. */
export const clearGlass = (name: string, tint = '#22343a', base = 0.1) => { const m = std({ name, color: tint, roughness: 0.04, envMapIntensity: 1.5, transparent: true, depthWrite: false, side: THREE.DoubleSide }, 'clearGlass' + base, (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.a = mix(${base.toFixed(2)}, 0.92, pow(1.0 - min(abs(dot(normal, normalize(vViewPosition))), 1.0), 3.2));`); }); m.userData.noCast = true; return m; };

/** One solid face of a building: stone bands, ribbon windows, slim mullions and a metal shade over each row. Faces +z, `L` long. */
function ribbon(k: Kit, L: number, floors: number, fh: number, stone: string, r: () => number, o: { shade?: boolean; mat?: THREE.Material; bay?: number; from?: number } = {}) {
  const m = k.m, mat = o.mat ?? m.render, bay = o.bay ?? 1.5, n = Math.round(L / bay); k.box(m.felt, L - 0.1, floors * fh, 0.1, 0, 0, -0.3);
  for (let f = o.from ?? 0; f < floors; f++) {
    const y = f * fh; k.box(mat, L, 1.15, 0.3, 0, y - (f ? 0.3 : 0), 0, stone); k.box(m.alu, L, 0.05, 0.1, 0, y + 0.85, 0.16);
    for (let i = 0; i < n; i++) k.box(r() < 0.45 ? m.windowLit : m.window, L / n - 0.06, 2.72, 0.05, -L / 2 + (i + 0.5) * (L / n), y + 0.88, -0.1); for (let i = 0; i <= n; i++) k.box(m.paint, 0.06, 2.75, 0.14, -L / 2 + (i * L) / n, y + 0.86, -0.04, '#4a5256');
    if (o.shade) { k.box(m.alu, L, 0.05, 0.1, 0, y + 3.05, 0.72); for (let i = 0; i < 4; i++) k.box(m.alu, L, 0.03, 0.12, 0, y + 3.06, 0.18 + i * 0.15); for (let i = 0; i <= n / 2; i++) k.box(m.alu, 0.04, 0.05, 0.7, -L / 2 + (i * 2 * L) / n, y + 3.02, 0.42); }
  }
  k.box(mat, L, 0.9, 0.34, 0, floors * fh - 0.3, 0, stone);
}
/** A smaller neighbour: four faces of ribbon windows, a flat roof and some plant. */
function neighbour(k: Kit, x: number, z: number, rot: number, w: number, d: number, floors: number, stone: string, mat: THREE.Material, seed: number) {
  const r = rng(seed), m = k.m, fh = 3.7, H = floors * fh; k.at(v(x, HQ.y, z), rot, () => {
    for (const [X, Z, a, L] of [[0, d / 2, 0, w], [0, -d / 2, Math.PI, w], [w / 2, 0, Math.PI / 2, d], [-w / 2, 0, -Math.PI / 2, d]]) k.at(v(X, 0, Z), a, () => ribbon(k, L, floors, fh, stone, r, { mat, bay: 1.8, shade: L === w })); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(mat, 0.9, H + 0.6, 0.9, a * (w / 2 - 0.3), 0, b * (d / 2 - 0.3), stone);
    k.box(m.felt, w - 0.4, 0.2, d - 0.4, 0, H, 0); k.box(m.clad, w * 0.4, 2.3, d * 0.34, -w * 0.1, H + 0.2, -d * 0.08, '#8d9698'); for (let i = 0; i < 3; i++) k.box(m.galv, 1.9, 1.3, 1.5, w * 0.22 + (i % 2) * 2.6, H + 0.2, -d * 0.2 + i * 2.2, '#c4c9ca');
    k.box(m.paint, 5, 0.18, 2.4, 0, 3, d / 2 + 1.2, '#3c4549'); k.box(m.glass, 3, 2.6, 0.08, 0, 0.1, d / 2 + 0.2); for (const s of [-1, 1]) k.cyl(m.alu, 0.06, 0.06, 3, s * 2.2, 0, d / 2 + 2.1, 10);
  });
}

export function campus(k: Kit, low: boolean) {
  const m = k.m, W = HQ.w, D = HQ.d, FH = HQ.fh, N = HQ.floors, H = N * FH, EX = HQ.ex, SZ = HQ.sz, X0 = -W / 2, Z0 = -D / 2, r = rng(3504);
  const floor = (office.floor = std({ name: 'hqFloor', color: '#7f8886', roughness: 0.9, emissive: '#ffcf96', emissiveIntensity: 0 }));
  const glass = clearGlass('hqGlass', '#3d5a66', 0.2), ceil = (office.ceil = std({ name: 'hqCeil', color: '#e9ebe8', roughness: 0.9, emissive: '#ffe2b8', emissiveIntensity: 0 })), strip = (office.strip = std({ name: 'hqStrip', color: '#ffffff', emissive: '#fff1da', emissiveIntensity: 1 })), F = fit((name, p) => std({ name, ...p }), 'hq', 0.8); office.screen = F.screen;
  const stone = '#dcd6c9', frame = '#c9ced0', trees: [number, number, number, number][] = [], who: Person[] = [], put: THREE.Object3D[] = [];
  const pane = (a: THREE.Vector3, b: THREE.Vector3, y0: number, y1: number) => k.B.add(glass, faces([[v(a.x, y0, a.z), v(b.x, y0, b.z), v(b.x, y1, b.z), v(a.x, y1, a.z)]]));
  const at = v(HQ.x, HQ.y, HQ.z);

  k.at(at, 0, () => {
    /* ---- ground: paving, car park, entrance road ---- */
    k.slab(m.paving, 92, 42, 2, 0.05, 15, '#d9d5cb'); k.slab(m.asphalt, 150, 20, 4, 0.04, 47); k.slab(m.paving, 150, 2, 4, 0.14, 36.5, '#cfcabe');
    bays(k, -66, 41, 20, 1, 61, 0.62, 4); bays(k, 20, 41, 22, 1, 62, 0.6); bays(k, -66, 54.5, 24, -1, 63, 0.5); bays(k, 20, 54.5, 22, -1, 64, 0.55);
    /* ---- floors, columns, lift lobby ---- */
    const pw = EX - X0, pd = SZ - Z0, px = (EX + X0) / 2, pz = (SZ + Z0) / 2; k.box(floor, W - 0.4, 0.1, D - 0.4, 0, 0.02, 0, '#e8e2d4');
    for (let f = 1; f < N; f++) { const y = f * FH; k.box(floor, pw, 0.3, pd, px, y - 0.3, pz); k.box(m.paint, pw + 0.06, 0.36, 0.12, px, y - 0.34, SZ, '#f2f2ee'); k.box(m.paint, 0.12, 0.36, pd + 0.06, EX, y - 0.34, pz, '#f2f2ee'); }
    for (let f = 1; f <= N; f++) { const y = f * FH - 0.31; if (f !== FOURTH.f + 1) k.B.add(ceil, faces([[v(X0, y, Z0), v(EX, y, Z0), v(EX, y, SZ), v(X0, y, SZ)]])); else for (const [a, b, c, d] of [[X0, FOURTH.x0, Z0, SZ], [FOURTH.x0, EX, Z0, FOURTH.z0]]) k.B.add(ceil, faces([[v(a, y, c), v(b, y, c), v(b, y, d), v(a, y, d)]])); for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const X = X0 + 5 + i * 5.6, Z = SZ - 2.6 - j * 4.4; if (f === FOURTH.f + 1 && X > FOURTH.x0 && Z > FOURTH.z0) continue; k.box(strip, 0.14, 0.04, 2.4, X, y - 0.3, Z); } }
    for (const x of [-20, -11, -2, 7, 16.6]) for (const z of [11.6, 2.4, -8]) if (!(x > FOURTH.x0 && z > FOURTH.z0 && z < 11)) k.cyl(m.paint, 0.27, 0.27, H, x, 0, z, 18, '#f0f0ec'); k.box(m.render, 13, H, 8, -7, 0, -14.4, '#cfc9bc');
    /* ---- west and north: stone, windows and shades. South and east: glass ---- */
    k.at(v(X0, 0, (Z0 + SZ) / 2), -Math.PI / 2, () => ribbon(k, pd, N, FH, stone, r, { shade: true })); k.at(v((X0 + EX) / 2, 0, Z0), Math.PI, () => ribbon(k, pw, N, FH, stone, r, { shade: true })); k.box(m.render, 1.3, H + 1.1, 1.3, X0 + 0.35, 0, Z0 + 0.35, stone); k.box(m.render, 0.7, H + 1.1, 0.9, X0 + 0.05, 0, SZ + 0.1, stone); k.box(m.render, 0.9, H + 1.1, 0.7, EX + 0.1, 0, Z0 + 0.05, stone);
    const wall = (a: THREE.Vector3, b: THREE.Vector3, n: number, door?: [number, number]) => { const d = b.clone().sub(a), L = d.length(), u = d.divideScalar(L), ang = Math.atan2(-u.z, u.x); k.at(a, ang, () => { for (let i = 0; i <= n; i++) k.box(m.paint, 0.085, H, 0.26, (i * L) / n, 0, -0.06, frame); for (let q = 1; q < N; q++) k.box(m.paint, L, 0.16, 0.12, L / 2, q * FH - 0.2, 0.02, frame); k.box(m.paint, L, 0.25, 0.3, L / 2, 0, 0, '#7f8685'); }); if (door) { const p = (x: number) => a.clone().addScaledVector(u, x); pane(a, p(door[0]), 0, H); pane(p(door[0]), p(door[1]), 2.9, H); pane(p(door[1]), b, 0, H); } else pane(a, b, 0, H); };
    wall(v(X0, 0, D / 2), v(W / 2, 0, D / 2), 16, [18.5, 23.5]); wall(v(W / 2, 0, D / 2), v(W / 2, 0, Z0), 13); wall(v(X0, 0, SZ + 0.5), v(X0, 0, D / 2), 2); wall(v(W / 2, 0, Z0), v(EX + 0.5, 0, Z0), 2);
    // Steel behind the glass, tying it back to each floor.
    for (let f = 1; f < N; f++) { for (let i = 0; i <= 8; i += 2) k.rod(m.white, v(X0 + i * 6, f * FH - 0.2, D / 2 - 0.2), v(Math.min(X0 + i * 6, EX), f * FH - 0.2, SZ), 0.045, 6); for (let i = 0; i < 6; i += 2) k.rod(m.white, v(W / 2 - 0.2, f * FH - 0.2, Z0 + i * 6), v(EX, f * FH - 0.2, Z0 + i * 6), 0.045, 6); }
    /* ---- roof ---- */
    k.box(m.felt, W, 0.45, D, 0, H - 0.3, 0); for (const [w, d, x, z] of [[W + 0.5, 0.4, 0, D / 2], [W + 0.5, 0.4, 0, -D / 2], [0.4, D + 0.5, W / 2, 0], [0.4, D + 0.5, -W / 2, 0]]) k.box(m.paint, w, 1.5, d, x, H - 0.3, z, '#eceae3');
    for (const [x, z, w, d] of [[-7, -7, 25, 11]]) { for (let i = 0; i < 13; i++) k.box(m.alu, w, 0.12, d, x, H + 0.5 + i * 0.24, z, '#b9bfc1'); k.box(m.darkSteel, w - 0.5, 3.1, d - 0.5, x, H + 0.2, z); } for (let i = 0; i < 4; i++) { k.box(m.galv, 2.6, 1.7, 2, 11 + (i % 2) * 4, H + 0.2, -12 + (i >> 1) * 4.4, '#c9cecf'); k.cyl(m.darkSteel, 0.7, 0.7, 0.1, 11 + (i % 2) * 4, H + 1.9, -12 + (i >> 1) * 4.4, 18); } for (let i = 0; i < 12; i++) k.box(m.pv, 1.7, 0.05, 1.05, -19 + (i % 6) * 2, H + 0.45, 4 + (i > 5 ? 2 : 0));
    /* ---- entrance: revolving door, canopy ---- */
    k.at(v(-3, 0, D / 2), 0, () => { k.cyl(m.paint, 1.45, 1.45, 0.45, 0, 2.5, 0, 36, '#3c4549'); k.cyl(m.darkSteel, 1.45, 1.45, 0.05, 0, 0.05, 0, 36); for (let i = 0; i < 4; i++) { const a = 0.5 + (i * Math.PI) / 2; k.rod(m.alu, v(Math.cos(a) * 1.35, 0.1, Math.sin(a) * 1.35), v(Math.cos(a) * 1.35, 2.5, Math.sin(a) * 1.35), 0.03, 6); pane(v(0, 0, 0), v(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3), 0.1, 2.5); } for (const s of [-1, 1]) { k.box(m.paint, 0.1, 2.9, 0.16, s * 2.5, 0, 0, '#3c4549'); k.box(m.alu, 0.05, 1.1, 0.06, s * 1.95, 0.75, 0.1); } k.box(m.paint, 5, 0.3, 0.2, 0, 2.75, 0, '#3c4549'); k.box(m.paint, 13, 0.24, 4.6, 0, 3.35, 2.3, '#eceae3'); k.box(strip, 12, 0.02, 0.12, 0, 3.33, 3.6); for (const s of [-1, 1]) for (const z of [4.1]) k.cyl(m.white, 0.09, 0.09, 3.35, s * 5.7, 0, z, 14); });
    /* ---- plaza ---- */
    for (const [x, z, w, d] of [[-27, 28, 10, 3], [21, 28, 12, 3], [-40, 8, 3, 14], [40, 8, 3, 14]] as const) { k.box(m.render, w, 0.5, d, x, 0, z, '#c5bfb2'); k.box(m.silage, w - 0.4, 0.06, d - 0.4, x, 0.5, z, '#5d6a3c'); k.box(m.boards, w > d ? w : 0.5, 0.06, w > d ? 0.5 : d, x, 0.56, w > d ? z + d / 2 - 0.3 : z, '#b08a5c'); }
    for (const x of [-30, -24, 16, 21, 26]) trees.push([HQ.x + x, HQ.z + 28, x % 4 ? 1 : 2, 0.42]); for (const z of [3, 9, 14]) trees.push([HQ.x - 40, HQ.z + z, 1, 0.4], [HQ.x + 40, HQ.z + z, 1, 0.42]); for (let i = 0; i < 11; i++) if (i !== 5) trees.push([HQ.x - 72 + i * 15, HQ.z + 47.8, i % 3 ? 1 : 0, 0.34 + (i % 4) * 0.03]); for (let i = 0; i < 12; i++) trees.push([HQ.x - 78 + i * 14, HQ.z - 42 + (i % 3) * 3, i % 2, 0.55 + (i % 3) * 0.08]);
    for (const x of [-60, -24, 24, 62]) lampPost(k, x, 47, 7, x % 48 ? 0 : Math.PI); for (const x of [-15, 9]) for (const z of [26, 31]) { k.box(m.boards, 2.2, 0.07, 0.5, x, 0.44, z, '#b08a5c'); for (const s of [-1, 1]) k.box(m.darkSteel, 0.08, 0.44, 0.44, x + s * 0.8, 0, z); } for (let i = 0; i < 7; i++) { const x = 29 + i * 0.9; k.rod(m.alu, v(x, 0, 21), v(x, 0.8, 21), 0.025, 7); k.rod(m.alu, v(x, 0, 21.8), v(x, 0.8, 21.8), 0.025, 7); k.rod(m.alu, v(x, 0.8, 21), v(x, 0.8, 21.8), 0.025, 7); }
    k.box(m.paint, 1.5, 3.2, 0.28, -12, 0, 33, '#2b3436'); // name board
    // Bridges from the glass lifts to each floor.
    for (let f = 1; f < N; f++) { k.box(m.paint, 5.6, 0.28, 1.9, 20.6, f * FH - 0.28, 14.1, '#e4e4de'); k.box(m.paint, 1.9, 0.28, 2, 17, f * FH - 0.28, 14, '#e4e4de'); pane(v(18, 0, 15.05), v(18.9, 0, 15.05), f * FH, f * FH + 1.1); }
    for (const x of [20.1, 22.3]) { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(m.white, 0.1, H - 0.5, 0.1, x + a * 0.98, 0, 16.2 + b * 0.98); for (let f = 1; f <= N; f++) { k.box(m.white, 2.06, 0.1, 0.08, x, f * FH - 0.5, 15.22); k.box(m.white, 2.06, 0.1, 0.08, x, f * FH - 0.5, 17.18); } }
  });
  for (const [dx, dz, w, d, n, c, mat, a] of [[63, -6, 30, 22, 4, '#c9b79c', m.brickBuff, 0], [-63, -12, 34, 20, 3, '#e6e4dc', m.render, 0]] as const) neighbour(k, HQ.x + dx, HQ.z + dz, a, w, d, n, mat === m.brickBuff ? '#ffffff' : c, mat, 900 + n);

  /* ---- what you see through the glass: desks and people on every floor ---- */
  const inner = new Kit(m, k.W), pods: THREE.Matrix4[][] = [[], [], []], kinds = ['ana-type', 'alan-mouse', 'noor-type', 'luis-think', 'dan-type', 'ben-talk', 'kei-mouse', 'meg-type', 'jo-think', 'ana-mouse', 'ben-type']; const seats: THREE.Matrix4[] = [];
  { const a = new Kit(m, k.W); for (const s of [-1, 1]) for (const q of [0, 1]) a.at(v((q - 0.5) * 1.6 * -s, 0, s * 1.1), s > 0 ? Math.PI : 0, () => seats.push(a.matrix(v(0, 0, 0), 0))); }
  const fill = low ? 0.16 : 0.42; let n = 0; const place = (f: number, x: number, z: number, rot: number, busy: boolean) => { const M = new THREE.Matrix4().makeRotationY(rot).setPosition(HQ.x + x, HQ.y + f * FH + 0.01, HQ.z + z); pods[n++ % 3].push(M); if (busy) for (const s of seats) { const name = kinds[Math.floor(r() * kinds.length)]; if (r() < fill) who.push(person(name, M.clone().multiply(s))); } };
  for (let f = 1; f < N; f++) { for (const x of [-20.5, -15.5, -8, -2.8, 2.4, 11.6]) if (!(f === FOURTH.f && x > FOURTH.x0 - 3)) place(f, x, 9.6, 0, true); for (const z of [-3.5, -9, -14.6]) place(f, 14.6, z, Math.PI / 2, true); if (!low) for (const x of [-20.5, -14, 4]) if (!(f === FOURTH.f && x > FOURTH.x0 - 3)) place(f, x, 4.6, 0, false); }
  pods.forEach((list, i) => { const q = new Kit(m, k.W), was = detail.low; detail.low = true; pod(q, F, 2, [''], [], 31 + i, false); detail.low = was; put.push(instances(q.B.geometries(), list, !low)); });
  inner.at(at, 0, () => {
    // Reception.
    inner.box(F.matt, 5.4, 1.06, 0.7, -3, 0.1, 9.2, '#efeee9'); inner.box(F.matt, 5.5, 0.05, 0.85, -3, 1.16, 9.2, '#a77f55'); inner.box(F.matt, 9, 3.1, 0.2, -3, 0.1, 6.2, '#31473f'); for (const [x, z, a] of [[6, 12, 0.3], [9.5, 12.4, -0.3], [6.4, 15.6, 2.9], [9.3, 15.4, 3.4]]) inner.at(v(x, 0.1, z), a, () => { inner.box(F.soft, 1.7, 0.42, 0.85, 0, 0, 0, '#5f7f76'); inner.box(F.soft, 1.7, 0.42, 0.22, 0, 0.4, -0.32, '#5f7f76'); for (const s of [-1, 1]) inner.box(F.soft, 0.18, 0.6, 0.85, s * 0.85, 0, 0, '#567269'); });
    ([[-16, 16, 2.6], [-11, 15, 2.1], [3, 16.6, 2.8], [13, 16, 2.4], [21, -4, 2.8], [21, 4, 2.2], [21, -12, 2.6]] as const).forEach(([x, z, h], i) => plant(inner, F, x, z, h, 50 + i)); for (let f = 1; f < N; f++) for (const [x, z] of [[-11.6, 11.9], [16.9, 0.2]]) if (f !== FOURTH.f || x < 0) inner.at(v(0, f * FH, 0), 0, () => plant(inner, F, x, z, 1.3, f * 7 + (x > 0 ? 1 : 0)));
  });
  const there = (name: string, x: number, z: number, rot: number, f = 0, lift = 0.1) => who.push(person(name, new THREE.Matrix4().makeRotationY(rot).setPosition(HQ.x + x, HQ.y + f * FH + lift, HQ.z + z)));
  there('kate-stand', -3.6, 8.4, 0); there('dan-walk', 1.5, 15.2, 0.9); there('ben-tablet', 8, 13.9, 2); there('ruth-walk', -12, 17, 1.6); there('luis-walk', 9.5, 13.9, -2.3);
  for (const [p, x, z, a] of [['luis-walk', -3.6, 24, 3.2], ['ruth-walk', -2.2, 27, 0.1], ['dan-walk', -2.9, 27.2, 0.1], ['alan-stand', -13, 27.6, 1.9], ['jo-tablet', 10.5, 23.6, -0.6], ['kate-walk', 17, 33.6, 1.5], ['ruth-stand', -11.9, 27.2, -1.3], ['dan-walk', 33, 33.2, -1.6], ['kate-walk', -28, 33.4, 1.7]] as const) there(p, x, z, a, 0, 0.05);
  for (const [p, f, x, z, a] of [['kate-walk', 1, 20.4, 14, 1.6], ['dan-walk', 2, -5, 12.2, 1.5], ['ruth-walk', 3, 17, 3, 3], ['luis-walk', 5, 8, 12.3, -1.6], ['kate-walk', 6, 17.2, 6, 0], ['dan-walk', 2, 17, -6, 3.1]] as const) there(p, x, z, a, f, 0.01);
  const staff = faraway(who, F.soft, 'hqPeople'); put.push(inner.build());

  /* ---- lifts ---- */
  const cabs = [20.1, 22.3].map((x, i) => { const g = new THREE.Group(), c = new Kit(m, k.W); c.box(m.paint, 1.7, 0.12, 1.7, 0, 0, 0, '#3b4448'); c.box(m.paint, 1.7, 0.2, 1.7, 0, 2.35, 0, '#3b4448'); c.box(strip, 1.2, 0.02, 1.2, 0, 2.33, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) c.box(m.alu, 0.05, 2.3, 0.05, a * 0.82, 0.1, b * 0.82); g.add(c.build()); g.position.set(HQ.x + x, HQ.y + FH * (i ? 3 : 1), HQ.z + 16.2); put.push(g); return g; });
  const stops = [[0, 3, 1, 5, 2, 6], [4, 0, 2, 0, 5, 1]], ride = (t: number, s: number[]) => { const q = t / 9, i = Math.floor(q) % s.length, e = Math.min(1, (q % 1) * 1.7), a = s[i], b = s[(i + 1) % s.length]; return a + (b - a) * e * e * (3 - 2 * e); };

  /* ---- lettering ---- */
  const print = (ink: string, glow = 0) => (t: THREE.Texture) => std({ name: 'hqSign', map: t, transparent: true, depthWrite: false, roughness: 0.5, vertexColors: false, emissive: ink, emissiveMap: t, emissiveIntensity: glow }); const put2 = (w: number, h: number, ink: string, x: number, y: number, z: number, rot: number, s: string, px = 90) => { const o = sign(w, h, px, words(s, ink, 700, `${h * px * 0.12}px`), print(ink)); o.position.set(HQ.x + x, HQ.y + y, HQ.z + z); o.rotation.y = rot; o.castShadow = false; put.push(o); };
  put2(11, 1.3, '#26343a', -17.2, H + 0.46, D / 2 + 0.22, 0, 'ELEXON'); put2(11, 1.3, '#26343a', -W / 2 - 0.22, H + 0.46, -3, -Math.PI / 2, 'ELEXON'); put2(1.2, 0.2, '#f2f4f2', -12, 2.6, 33.15, 0, 'ELEXON', 300); put2(0.9, 0.1, '#c9d2ce', -12, 2.3, 33.15, 0, 'Reception', 300); put2(2.6, 0.42, '#f2f4f2', -3, 2.5, 6.32, 0, 'ELEXON', 160);
  const group = new THREE.Group(); group.add(...put); return { group, trees, staff, update(t: number) { cabs.forEach((c, i) => { c.position.y = HQ.y + FH * ride(t + i * 4, stops[i]) + 0.02; }); } };
}
