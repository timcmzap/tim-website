/**
 * The plan: where everything stands, in metres.
 *
 * Sizes are real. Distances between sites are compressed — a wind farm like
 * this would really be tens of kilometres out, and the transmission line a
 * good deal longer — and the page says so.
 *
 *   x  increases inland (east)      z  increases to the south
 *   sea is x < 0; the customer is at the far right
 */
import * as THREE from 'three';
import { fbm, smooth, lerp } from './rng';

export type Pad = { id: string; x: number; z: number; w: number; d: number; rot?: number; y: number; blend?: number };

/** Levelled ground under each site. `w` runs along x, `d` along z. */
export const PADS: Record<string, Pad> = {
  nuclear:   { id: 'nuclear',   x: 330,  z: -1380, w: 420, d: 340, y: 9 },
  converter: { id: 'converter', x: 620,  z: 1130,  w: 300, d: 240, y: 13 },
  substation:{ id: 'substation',x: 840,  z: 40,    w: 330, d: 250, y: 14 },
  ccgt:      { id: 'ccgt',      x: 1150, z: -790,  w: 380, d: 280, y: 17 },
  gsp:       { id: 'gsp',       x: 3190, z: 120,   w: 260, d: 210, y: 27 },
  bess:      { id: 'bess',      x: 3170, z: 430,   w: 190, d: 110, y: 26 },
  bsp:       { id: 'bsp',       x: 3925, z: 330,   w: 110, d: 90,  y: 30 },
  primary:   { id: 'primary',   x: 4330, z: 285,   w: 54,  d: 44,  y: 31, blend: 40 },
  ad:        { id: 'ad',        x: 4285, z: 650,   w: 230, d: 170, y: 34.6, blend: 45 },
  estate:    { id: 'estate',    x: 5240, z: 330,   w: 420, d: 260, y: 33 },
  town:      { id: 'town',      x: 4600, z: -190,  w: 900, d: 620, y: 32, blend: 260 },
};

/** Coastline position for a given z. */
export const coast = (z: number) => 90 * Math.sin(z / 1150 + 0.4) + 55 * Math.sin(z / 430 + 1.3) + 18 * Math.sin(z / 130);

function wild(x: number, z: number): number {
  const c = x - coast(z);
  // Sea bed, beach, then a low dune ridge or crumbling cliff.
  const beach = lerp(-9, 1.6, smooth(-260, 0, c)) + smooth(0, 55, c) * 2.2;
  const cliff = smooth(-0.1, 0.5, Math.sin(z / 900 + 2.2));
  const dune = smooth(45, 85, c) * lerp(3.2, 11, cliff) + Math.exp(-Math.pow((c - 85) / 26, 2)) * 2.4 * fbm(x / 28, z / 40, 3, 3) * (1 - cliff);
  const inland = smooth(80, 900, c);
  const roll = (fbm(x / 1500 + 3.1, z / 1500 + 8.2, 4, 1) - 0.42) * 58 * inland;
  const swell = (fbm(x / 420 + 1.7, z / 420 + 5.5, 3, 2) - 0.5) * 11 * inland;
  const rise = smooth(300, 4500, c) * 20;
  const far = Math.max(smooth(6300, 12500, x), smooth(3300, 9000, Math.abs(z)) * smooth(200, 2500, c));
  const hills = far * (40 + 190 * Math.pow(fbm(x / 3800 + 2.2, z / 3800 + 1.1, 5, 6), 1.5));
  return beach + dune + roll + swell + rise + hills;
}

export function heightRaw(x: number, z: number): number {
  let h = wild(x, z);
  for (const p of Object.values(PADS)) {
    const b = p.blend ?? 70;
    const dx = Math.max(Math.abs(x - p.x) - p.w / 2, 0), dz = Math.max(Math.abs(z - p.z) - p.d / 2, 0);
    const d = Math.hypot(dx, dz);
    if (d < b) {
      const k = 1 - smooth(4, b, d);
      // The town follows the land; engineered sites are dead level.
      const base = p.id === 'town' ? p.y + (fbm(x / 420, z / 420, 2, 2) - 0.5) * 7 : p.y;
      h = lerp(h, base, k);
    }
  }
  return h;
}

/* ---- mesh-accurate height -------------------------------------------------
 * Objects stand on the terrain *mesh*, so sample the mesh, not the formula —
 * otherwise roads sink and fences float by a few centimetres on slopes.      */
export const GRID = { x0: -600, z0: -3600, step: 14, nx: 572, nz: 516 };
let H: Float32Array | null = null;
export function heights(): Float32Array {
  if (H) return H;
  H = new Float32Array(GRID.nx * GRID.nz);
  for (let j = 0; j < GRID.nz; j++) for (let i = 0; i < GRID.nx; i++) H[j * GRID.nx + i] = heightRaw(GRID.x0 + i * GRID.step, GRID.z0 + j * GRID.step);
  return H;
}
export function ground(x: number, z: number): number {
  const h = heights(), gx = (x - GRID.x0) / GRID.step, gz = (z - GRID.z0) / GRID.step;
  const i = Math.floor(gx), j = Math.floor(gz);
  if (i < 0 || j < 0 || i >= GRID.nx - 1 || j >= GRID.nz - 1) return heightRaw(x, z);
  const fx = gx - i, fz = gz - j, n = GRID.nx;
  const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
  // Same diagonal as the mesh triangles.
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export const onGround = (x: number, z: number, lift = 0) => new THREE.Vector3(x, ground(x, z) + lift, z);

/* ---- roads ---------------------------------------------------------------- */
export type Road = { id: string; w: number; pts: [number, number][]; kind: 'b' | 'lane' | 'street' | 'access'; lines?: boolean; pave?: boolean };
export const ROADS: Road[] = [
  { id: 'coast', w: 7.3, kind: 'b', lines: true, pts: [[430, 2600], [470, 1900], [420, 1420], [430, 1000], [560, 640], [640, 360], [620, -60], [600, -520], [680, -900], [640, -1500], [560, -2200], [620, -3200]] },
  { id: 'main', w: 7.3, kind: 'b', lines: true, pts: [[628, 300], [900, 372], [1300, 470], [1750, 430], [2200, 300], [2620, 330], [2960, 318], [3300, 300], [3560, 190], [3800, 20], [4030, -70], [4170, -112]] },
  { id: 'main2', w: 7.3, kind: 'b', lines: true, pts: [[5060, -120], [5230, -60], [5420, 40], [5640, 60], [5980, -60], [6500, -40], [7200, 120]] },
  { id: 'north', w: 6, kind: 'lane', pts: [[4560, -470], [4540, -700], [4400, -1000], [4180, -1400], [4100, -1900], [3900, -2600], [3850, -3400]] },
  { id: 'south', w: 6, kind: 'lane', pts: [[4470, 110], [4500, 420], [4420, 800], [4550, 1250], [4400, 1800], [4300, 2600], [4400, 3400]] },
  { id: 'farm', w: 4.4, kind: 'lane', pts: [[1750, 430], [1820, 760], [1980, 1080], [1930, 1500], [2100, 2100], [2050, 2900]] },
  { id: 'farm2', w: 4.4, kind: 'lane', pts: [[2200, 300], [2160, -100], [2240, -520], [2120, -950], [2260, -1500], [2200, -2300], [2320, -3200]] },
  { id: 'a-nuc', w: 6.5, kind: 'access', pts: [[690, -1240], [620, -1290], [545, -1300]] },
  { id: 'a-ccgt', w: 6.5, kind: 'access', pts: [[610, -620], [760, -660], [900, -760], [962, -790]] },
  { id: 'a-sub', w: 6, kind: 'access', pts: [[632, 100], [660, 98], [678, 96]] },
  { id: 'a-conv', w: 6, kind: 'access', pts: [[432, 1010], [450, 1080], [472, 1120]] },
  { id: 'a-gsp', w: 5.5, kind: 'access', pts: [[3190, 306], [3190, 270], [3190, 224]] },
  { id: 'a-bess', w: 5, kind: 'access', pts: [[3205, 306], [3210, 340], [3210, 376]] },
  { id: 'a-solar', w: 4.4, kind: 'access', pts: [[2640, 330], [2650, 480], [2640, 590]] },
  { id: 'a-bsp', w: 5, kind: 'access', pts: [[3560, 190], [3700, 300], [3820, 332], [3870, 332]] },
  { id: 'a-ad', w: 5.5, kind: 'access', pts: [[4396, 669], [4418, 668], [4438, 667]] },
  // Town
  { id: 'high', w: 7.3, kind: 'street', lines: true, pave: true, pts: [[4170, -112], [4330, -150], [4560, -160], [4790, -178], [4940, -160], [5060, -120]] },
  { id: 's1', w: 5.6, kind: 'street', pave: true, pts: [[4300, -144], [4290, -250], [4310, -350], [4350, -440]] },
  { id: 's2', w: 5.6, kind: 'street', pave: true, pts: [[4420, -156], [4415, -260], [4430, -370], [4450, -455]] },
  { id: 's3', w: 6, kind: 'street', pave: true, pts: [[4560, -160], [4552, -260], [4562, -370], [4560, -470]] },
  { id: 's4', w: 5.6, kind: 'street', pave: true, pts: [[4690, -170], [4684, -270], [4680, -360], [4650, -452]] },
  { id: 's5', w: 5.6, kind: 'street', pave: true, pts: [[4830, -176], [4836, -270], [4810, -360], [4740, -440]] },
  { id: 'back', w: 5.6, kind: 'street', pave: true, pts: [[4350, -440], [4450, -455], [4560, -470], [4650, -452], [4740, -440]] },
  { id: 'mid', w: 5.6, kind: 'street', pave: true, pts: [[4292, -300], [4420, -306], [4555, -310], [4682, -315], [4826, -314], [4930, -290]] },
  { id: 'n1', w: 5.6, kind: 'street', pave: true, pts: [[4380, -154], [4384, -60], [4400, 20], [4470, 110]] },
  { id: 'n2', w: 5.6, kind: 'street', pave: true, pts: [[4640, -166], [4650, -70], [4640, 20], [4580, 90], [4470, 110]] },
  { id: 'n3', w: 5.6, kind: 'street', pave: true, pts: [[4860, -170], [4880, -80], [4860, 10], [4760, 60], [4640, 20]] },
  { id: 'n4', w: 5.6, kind: 'street', pave: true, pts: [[4397, 8], [4460, -10], [4540, -6], [4645, 0]] },
  { id: 'n5', w: 5.6, kind: 'street', pave: true, pts: [[4540, -6], [4530, 40], [4510, 100]] },
  { id: 'estate', w: 7.3, kind: 'street', pave: true, pts: [[4990, -146], [5010, -20], [5020, 110], [5060, 200], [5120, 236], [5400, 240], [5438, 262], [5442, 440]] },
];

/** Resample a control polyline as a smooth curve with a point every `step` m. */
export function curve(pts: [number, number][], step: number): THREE.Vector2[] {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const n = Math.max(2, Math.round(c.getLength() / step));
  return c.getSpacedPoints(n).map((p) => new THREE.Vector2(p.x, p.z));
}

/* ---- the electrical route -------------------------------------------------- */
/** 400 kV main line, tower positions. Spans of about 330–360 m, as built. */
export const L400: [number, number][] = [[1035, 30], [1370, -40], [1715, -95], [2060, -120], [2400, -100], [2735, -30], [3040, 62]];
/** 400 kV line heading north, over the constrained boundary. */
export const NORTH: [number, number][] = [[905, -120], [1000, -440], [1390, -1050], [1500, -1390], [1580, -1735], [1640, -2085], [1690, -2435], [1730, -2790], [1765, -3140], [1795, -3500], [1820, -3860]];
export const NUC: [number, number][] = [[555, -1330], [700, -1010], [745, -660], [760, -330], [780, -100]];
/** 132 kV line from the grid supply point to the bulk supply point. */
export const L132: [number, number][] = [[3335, 150], [3560, 235], [3790, 300], [3862, 318]];
export const L33: [number, number][] = [[3985, 330], [4070, 326], [4155, 318], [4240, 304], [4298, 290]];
export const L11: [number, number][] = [[4362, 296], [4440, 330], [4530, 352], [4620, 368], [4710, 380], [4800, 388], [4890, 392], [4970, 388], [5030, 372]];

export const SOLAR = { x: 2620, z: 890, w: 560, d: 520 };
export const CUSTOMER = new THREE.Vector3(5210, 33, 332);

/** Areas fields, hedges and trees must keep out of. */
export function reserved(x: number, z: number, m = 0): boolean {
  for (const p of Object.values(PADS)) if (p.id !== 'ad' && Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m) return true;
  return Math.abs(x - SOLAR.x) < SOLAR.w / 2 + m && Math.abs(z - SOLAR.z) < SOLAR.d / 2 + m;
}

/**
 * The digester plant was added after the countryside had been planted. Every
 * tree is drawn from one sequence of random numbers, so treating this site like
 * the others would reshuffle the whole landscape. It is cleared afterwards
 * instead: same numbers, nothing standing here.
 */
export const cleared = (x: number, z: number, m = 0) => { const p = PADS.ad; return (Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m) || (x > p.x && x < 4446 && Math.abs(z - 668) < 7 + m); };
