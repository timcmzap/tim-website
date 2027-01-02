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

export { PADS, GRID, coast, ground, heights, setHeights, heightRaw, type Pad } from './relief';
import { PADS, ground } from './relief';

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
  { id: 'a-campus', w: 6, kind: 'access', pts: [[5185, 190], [5185, 212], [5185, 234]] },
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
  for (const p of Object.values(PADS)) if (!LATE.includes(p.id) && Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m) return true;
  return Math.abs(x - SOLAR.x) < SOLAR.w / 2 + m && Math.abs(z - SOLAR.z) < SOLAR.d / 2 + m;
}

/**
 * The digester plant and the business park were added after the countryside had
 * been planted. Every tree is drawn from one sequence of random numbers, so
 * treating these sites like the others would reshuffle the whole landscape.
 * They are cleared afterwards instead: same numbers, nothing standing here.
 */
export const LATE = ['ad', 'campus'];
export const cleared = (x: number, z: number, m = 0) => LATE.some((id) => { const p = PADS[id]; return Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m; }) || (x > PADS.ad.x && x < 4446 && Math.abs(z - 668) < 7 + m) || (z > PADS.campus.z && z < 232 && Math.abs(x - 5185) < 6 + m);
