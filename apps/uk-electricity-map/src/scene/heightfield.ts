/**
 * Terrain height field.
 *
 * One deterministic function, shared by the mesh builder and by every object
 * that needs to sit on the ground (pylons, poles, buildings). If they used
 * different functions things would float or sink, so everything asks here.
 *
 * The landscape runs west to east: sea, coast, rolling farmland rising inland,
 * then flattening into the town and the customer's industrial estate so the
 * buildings have somewhere sensible to stand.
 */

export const COAST_X = -70;

/** The area the story happens in. Anchors and cameras live inside this. */
export const WORLD = { minX: -150, maxX: 110, minZ: -75, maxZ: 75 };

/**
 * The terrain mesh is built well beyond WORLD so the ground never ends inside
 * the fog — otherwise you can see the edge of the world against the sky from
 * the wider camera positions.
 */
export const TERRAIN_BOUNDS = { minX: -240, maxX: 220, minZ: -170, maxZ: 170 };

/** Cheap deterministic value noise — no dependency, no texture, no download. */
function hash(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, z: number): number {
  let total = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < 4; i++) {
    total += smoothNoise(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return total / norm;
}

/** Smoothstep between two edges. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Ground height at a world position. Sea level is 0; the sea floor is not
 * modelled because the water plane hides it.
 */
export function heightAt(x: number, z: number): number {
  // Below the coast line the ground is under water and simply flat.
  if (x < COAST_X - 6) return -1.5;

  // Rise out of the sea, then roll inland.
  const shore = smoothstep(COAST_X - 6, COAST_X + 14, x);

  // General inland rise, flattening again for the town and industrial estate.
  const inland = smoothstep(COAST_X, 10, x) * 7;
  const flatten = 1 - smoothstep(20, 46, x) * 0.72;

  const hills = (fbm(x * 0.017 + 10, z * 0.017 + 4) - 0.42) * 26 * flatten;
  const ridge = Math.sin(x * 0.021 + 1.2) * Math.cos(z * 0.026) * 3.4 * flatten;

  const h = (inland + hills + ridge) * shore;

  // The customer's estate is levelled ground, as real ones are.
  const pad = smoothstep(64, 76, x) * smoothstep(-34, -22, z) * (1 - smoothstep(24, 36, z));
  const target = 6.2;
  return h * (1 - pad) + target * pad;
}

/** Height clamped to at least sea level — for anything that must not sink. */
export function groundAt(x: number, z: number): number {
  return Math.max(0, heightAt(x, z));
}
