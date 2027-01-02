/**
 * The lie of the land: the level ground under each site, the coast, and the
 * height of any point. No three.js in here, so another thread can work it out.
 */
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
  campus:    { id: 'campus',    x: 5175, z: 140,   w: 184, d: 112, y: 33, blend: 45 },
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
/** Lets another thread do the sums: see jobs.ts. */
export const setHeights = (a: Float32Array) => { H = a; };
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
